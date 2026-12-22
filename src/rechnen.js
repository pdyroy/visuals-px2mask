// Bildrechnung, die alle Kapitel benutzen. Ohne Browser testbar, kein three.js.
// Ein Bild ist {b, h, d}: Breite, Höhe und die Werte zeilenweise, Zeile 0 oben. Helligkeiten laufen von 0 bis 1.
import { sag, ort } from './sprache.js';

export const klemm = (x, a, b) => Math.min(b, Math.max(a, x));
export const mische = (a, b, t) => a + (b - a) * t;
export const rad = (g) => g * Math.PI / 180;
export const summe = (d) => { let s = 0; for (const v of d) s += v; return s; };

/* ---------- Zufall ---------- */
/** Zufallsgenerator mit festem Anfang (mulberry32): gleiche Saat, gleiches Bild */
export function zufall(saat = 1) {
  let a = (saat * 0x9e3779b9) >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Normalverteilte Zahl mit Mittelwert 0 und Streuung 1 (Box und Muller) */
export const normal = (rnd) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

/* ---------- Bilder ---------- */
export const leer = (b, h, Art = Float32Array) => ({ b, h, d: new Art(b * h) });
/** Neues Bild aus einer Funktion (x, y) => Wert */
export function male(b, h, fn, Art = Float32Array) { const o = leer(b, h, Art); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < b; x++, i++) o.d[i] = fn(x, y, i); return o; }
export function wende(bild, fn, Art = Float32Array) { const o = leer(bild.b, bild.h, Art); for (let i = 0; i < o.d.length; i++) o.d[i] = fn(bild.d[i], i); return o; }
export function spanne(bild) { let min = Infinity, max = -Infinity; for (const v of bild.d) { if (v < min) min = v; if (v > max) max = v; } return { min, max }; }
/** Zusatzpunkte am Rand: 'spiegel' (…2 1 | 0 1 2…, ohne Verdopplung), 'rand' (Randwert wiederholt) oder 'null'. Gibt -1 für null */
export function randIndex(i, n, art = 'spiegel') {
  if (i >= 0 && i < n) return i; if (art === 'null') return -1; if (art === 'rand' || n === 1) return klemm(i, 0, n - 1);
  const p = 2 * (n - 1); i = ((i % p) + p) % p; return i < n ? i : p - i;
}

/* ---------- Kernel ---------- */
/** Kernel ist {b, h, d} mit ungerader Seitenlänge */
export const kern = (zeilen) => ({ b: zeilen[0].length, h: zeilen.length, d: Float64Array.from(zeilen.flat()) });
/** Kernel liegt unverändert auf dem Bild: Summe aus Gewicht mal Pixel. So rechnen auch CNN-Bibliotheken */
export function korreliere(bild, k, rand = 'spiegel') {
  const { b, h, d } = bild, rx = (k.b - 1) / 2, ry = (k.h - 1) / 2, o = leer(b, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) {
    let s = 0;
    for (let j = 0; j < k.h; j++) { const v = randIndex(y + j - ry, h, rand); if (v < 0) continue; for (let i = 0; i < k.b; i++) { const u = randIndex(x + i - rx, b, rand); if (u >= 0) s += k.d[j * k.b + i] * d[v * b + u]; } }
    o.d[y * b + x] = s;
  }
  return o;
}
/** Faltung im mathematischen Sinn: Kernel vorher um 180 Grad drehen */
export const falte = (bild, k, rand) => korreliere(bild, { b: k.b, h: k.h, d: Float64Array.from(k.d).reverse() }, rand);
/** Summanden an einer Stelle, zum Vorrechnen: [{gewicht, wert, x, y}] */
export function summanden(bild, k, x, y, rand = 'spiegel') {
  const rx = (k.b - 1) / 2, ry = (k.h - 1) / 2, aus = [];
  for (let j = 0; j < k.h; j++) for (let i = 0; i < k.b; i++) { const u = randIndex(x + i - rx, bild.b, rand), v = randIndex(y + j - ry, bild.h, rand); aus.push({ gewicht: k.d[j * k.b + i], wert: u < 0 || v < 0 ? 0 : bild.d[v * bild.b + u], x: x + i - rx, y: y + j - ry }); }
  return aus;
}
export const mittelKern = (n) => ({ b: n, h: n, d: new Float64Array(n * n).fill(1 / (n * n)) });
/** Eindimensionale Gaußglocke, abgetastet und auf Summe 1 gebracht. radius: halbe Länge, Standard 3 Sigma aufgerundet */
export function gauss1(sigma, radius = Math.max(1, Math.ceil(3 * sigma))) {
  const d = new Float64Array(2 * radius + 1); if (sigma <= 0) { d[radius] = 1; return d; }
  for (let i = -radius; i <= radius; i++) d[i + radius] = Math.exp(-i * i / (2 * sigma * sigma));
  const s = summe(d); return d.map((v) => v / s);
}
export function gaussKern(sigma, radius) { const g = gauss1(sigma, radius), n = g.length; return { b: n, h: n, d: Float64Array.from({ length: n * n }, (_, i) => g[Math.floor(i / n)] * g[i % n]) }; }
/** Zuerst entlang der Zeilen, dann entlang der Spalten */
export function trennbar(bild, zeile, spalte = zeile, rand = 'spiegel') { return korreliere(korreliere(bild, { b: zeile.length, h: 1, d: zeile }, rand), { b: 1, h: spalte.length, d: spalte }, rand); }
export const gauss = (bild, sigma, rand) => (sigma <= 0 ? wende(bild, (v) => v) : trennbar(bild, gauss1(sigma), undefined, rand));
export function median(bild, n = 3, rand = 'spiegel') {
  const { b, h, d } = bild, r = (n - 1) / 2, f = new Float32Array(n * n);
  return male(b, h, (x, y) => { let k = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const u = randIndex(x + i, b, rand), v = randIndex(y + j, h, rand); f[k++] = u < 0 || v < 0 ? 0 : d[v * b + u]; } f.sort(); return f[(n * n - 1) / 2]; });
}

/* ---------- Kanten ---------- */
export const SOBEL_X = kern([[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]]), SOBEL_Y = kern([[-1, -2, -1], [0, 0, 0], [1, 2, 1]]), LAPLACE = kern([[0, 1, 0], [1, -4, 1], [0, 1, 0]]);
/** Steigung in x und y, Betrag und Richtung (Bogenmaß, y nach unten). geteilt durch 8: Grauwert je Pixel */
export function sobel(bild) {
  const x = wende(korreliere(bild, SOBEL_X), (v) => v / 8), y = wende(korreliere(bild, SOBEL_Y), (v) => v / 8);
  return { x, y, betrag: wende(x, (v, i) => Math.hypot(v, y.d[i])), richtung: wende(x, (v, i) => Math.atan2(y.d[i], v)) };
}
/** Canny: glätten, Steigung, nur Kammlinien behalten, zwei Schwellen mit Verfolgung */
export function canny(bild, sigma, tief, hoch) {
  const { betrag: m, richtung: w } = sobel(gauss(bild, sigma)), { b, h } = bild, duenn = leer(b, h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < b - 1; x++) {
    const i = y * b + x, g = ((w.d[i] * 180 / Math.PI) + 180) % 180, [dx, dy] = g < 22.5 || g >= 157.5 ? [1, 0] : g < 67.5 ? [1, 1] : g < 112.5 ? [0, 1] : [-1, 1];
    if (m.d[i] >= m.d[i + dy * b + dx] && m.d[i] > m.d[i - dy * b - dx]) duenn.d[i] = m.d[i];
  }
  const aus = leer(b, h, Uint8Array), stapel = [];
  for (let i = 0; i < duenn.d.length; i++) if (duenn.d[i] >= hoch) { aus.d[i] = 1; stapel.push(i); }
  while (stapel.length) { const i = stapel.pop(), x = i % b, y = (i - x) / b; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const u = x + k, v = y + j, q = v * b + u; if (u < 0 || v < 0 || u >= b || v >= h || aus.d[q] || duenn.d[q] < tief || duenn.d[q] === 0) continue; aus.d[q] = 1; stapel.push(q); } }
  return { kanten: aus, duenn, betrag: m };
}

/* ---------- Schwellwert ---------- */
/** Zählt Werte von 0 bis 1 in n gleich breiten Fächern */
export function histogramm(bild, n = 256) { const z = new Float64Array(n); for (const v of bild.d) z[klemm(Math.floor(v * n), 0, n - 1)]++; return z; }
/** Otsu 1979: Schwelle mit der größten Varianz zwischen den Klassen. Gibt auch die Kurve zurück */
export function otsu(z) {
  const n = z.length, N = summe(z), kurve = new Float64Array(n); let mG = 0; for (let i = 0; i < n; i++) mG += i * z[i];
  let w0 = 0, s0 = 0, best = 0, von = 0, bis = 0;
  for (let t = 0; t < n - 1; t++) {
    w0 += z[t]; s0 += t * z[t]; const w1 = N - w0; if (!w0 || !w1) continue; const d = s0 / w0 - (mG - s0) / w1;
    const v = w0 * w1 / (N * N) * d * d; kurve[t] = v / (n * n); if (v > best * (1 + 1e-12)) { best = v; von = bis = t; } else if (v >= best * (1 - 1e-12) && bis === t - 1) bis = t;
  }
  return { schwelle: ((von + bis) / 2 + 1) / n, kurve, varianz: best / (n * n) };
}
export const schwelle = (bild, t) => wende(bild, (v) => (v >= t ? 1 : 0), Uint8Array);

/* ---------- Formen ---------- */
/** Versätze eines Strukturelements. art: 'scheibe' (Radius r) oder 'quadrat' (Seite 2r + 1) */
export function element(r, art = 'scheibe') { const e = [], q = Math.floor(r); for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) if (art === 'quadrat' || i * i + j * j <= r * r + 1e-9) e.push([i, j]); return e; }
/** Außerhalb des Bildes zählt beim Schrumpfen nicht als Lücke */
export function erodiere(m, e) { const { b, h, d } = m; return male(b, h, (x, y) => { for (const [i, j] of e) { const u = x + i, v = y + j; if (u >= 0 && v >= 0 && u < b && v < h && !d[v * b + u]) return 0; } return 1; }, Uint8Array); }
export function dilatiere(m, e) { const { b, h, d } = m; return male(b, h, (x, y) => { for (const [i, j] of e) { const u = x - i, v = y - j; if (u >= 0 && v >= 0 && u < b && v < h && d[v * b + u]) return 1; } return 0; }, Uint8Array); }
export const oeffne = (m, e) => dilatiere(erodiere(m, e), e);
export const schliesse = (m, e) => erodiere(dilatiere(m, e), e);
/** Zusammenhängende Flächen nummerieren. nachbarn: 4 oder 8 */
export function komponenten(m, nachbarn = 8) {
  const { b, h } = m, o = leer(b, h, Int32Array), groesse = [0], stapel = []; let n = 0;
  for (let s = 0; s < m.d.length; s++) {
    if (!m.d[s] || o.d[s]) continue; o.d[s] = ++n; groesse[n] = 0; stapel.push(s);
    while (stapel.length) { const i = stapel.pop(), x = i % b, y = (i - x) / b; groesse[n]++; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { if ((!j && !k) || (nachbarn === 4 && j && k)) continue; const u = x + k, v = y + j; if (u < 0 || v < 0 || u >= b || v >= h) continue; const q = v * b + u; if (m.d[q] && !o.d[q]) { o.d[q] = n; stapel.push(q); } } }
  }
  return { marken: o, n, groesse };
}
/** Abstand jedes Vordergrundpunkts zum nächsten Hintergrundpunkt, exakt (Felzenszwalb und Huttenlocher 2012) */
export function distanz(m) {
  const { b, h } = m, INF = 1e12, f = Float64Array.from(m.d, (v) => (v ? INF : 0));
  const eins = (n, lies, schreib) => {
    const v = new Int32Array(n), z = new Float64Array(n + 1), q = Float64Array.from({ length: n }, (_, i) => lies(i)); let k = 0; z[0] = -INF; z[1] = INF;
    for (let i = 1; i < n; i++) { let s; for (;;) { const p = v[k]; s = ((q[i] + i * i) - (q[p] + p * p)) / (2 * i - 2 * p); if (s <= z[k] && k > 0) k--; else break; } if (s <= z[k]) { v[k] = i; z[k + 1] = INF; } else { k++; v[k] = i; z[k] = s; z[k + 1] = INF; } }
    k = 0; for (let i = 0; i < n; i++) { while (z[k + 1] < i) k++; schreib(i, (i - v[k]) ** 2 + q[v[k]]); }
  };
  for (let x = 0; x < b; x++) eins(h, (i) => f[i * b + x], (i, w) => { f[i * b + x] = w; });
  for (let y = 0; y < h; y++) eins(b, (i) => f[y * b + i], (i, w) => { f[y * b + i] = w; });
  return { b, h, d: Float32Array.from(f, (v) => Math.sqrt(Math.min(v, b * b + h * h))) };
}
/**
 * Gipfel einer Karte mit ihrer Prominenz: wie tief man absteigen muss, um einen höheren Gipfel zu erreichen.
 * Gibt [{x, y, wert, prominenz}] zurück, höchste zuerst; der höchste jeder Insel hat unendliche Prominenz
 */
export function gipfel(karte, maske, mindestens = 0) {
  const { b, h, d } = karte, folge = Array.from(d.keys()).filter((i) => maske.d[i]).sort((p, q) => d[q] - d[p] || p - q);
  const vater = new Int32Array(d.length).fill(-1), top = new Int32Array(d.length), prom = new Map();
  const finde = (i) => { while (vater[i] !== i) { vater[i] = vater[vater[i]]; i = vater[i]; } return i; };
  for (const i of folge) {
    const x = i % b, y = (i - x) / b; vater[i] = i; top[i] = i; prom.set(i, Infinity);
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const u = x + k, v = y + j; if ((!j && !k) || u < 0 || v < 0 || u >= b || v >= h || vater[v * b + u] < 0) continue;
      let p = finde(i), o = finde(v * b + u); if (p === o) continue; if (d[top[p]] < d[top[o]] || (d[top[p]] === d[top[o]] && top[p] > top[o])) [p, o] = [o, p];
      const pr = d[top[o]] - d[i]; if (pr <= 0) prom.delete(top[o]); else prom.set(top[o], pr); vater[o] = p; // o ist der niedrigere Gipfel und endet an diesem Sattel
    }
  }
  return [...prom].filter(([, p]) => p >= mindestens).map(([i, p]) => ({ x: i % b, y: Math.floor(i / b), wert: d[i], prominenz: p }));
}
/**
 * Wasserscheide durch Fluten: Von den Markern aus steigt das Wasser in der Landschaft (kleine Werte zuerst).
 * marken: {b, h, d} mit Nummern ab 1. folge[i] sagt, als wievieltes Pixel i geflutet wurde, pegel[i], bei welchem Wasserstand
 */
export function wasserscheide(landschaft, marken, maske) {
  const { b, h, d } = landschaft, o = wende(marken, (v) => v, Int32Array), folge = new Int32Array(d.length).fill(-1), pegel = new Float32Array(d.length).fill(Infinity), haufen = []; let n = 0, stand = 0;
  const kleiner = (p, q) => p[0] < q[0] || (p[0] === q[0] && p[1] < q[1]);
  const rein = (e) => { let i = haufen.push(e) - 1; while (i > 0) { const v = (i - 1) >> 1; if (!kleiner(haufen[i], haufen[v])) break; [haufen[i], haufen[v]] = [haufen[v], haufen[i]]; i = v; } };
  const raus = () => { const e = haufen[0], l = haufen.pop(); if (haufen.length) { haufen[0] = l; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= haufen.length) break; if (k + 1 < haufen.length && kleiner(haufen[k + 1], haufen[k])) k++; if (!kleiner(haufen[k], haufen[i])) break; [haufen[i], haufen[k]] = [haufen[k], haufen[i]]; i = k; } } return e; };
  for (let i = 0; i < d.length; i++) if (o.d[i]) { folge[i] = 0; pegel[i] = d[i]; rein([d[i], stand++, i]); }
  while (haufen.length) {
    const [w, , i] = raus(), x = i % b, y = (i - x) / b;
    for (const [k, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + k, v = y + j, q = v * b + u; if (u < 0 || v < 0 || u >= b || v >= h || o.d[q] || (maske && !maske.d[q])) continue; o.d[q] = o.d[i]; folge[q] = ++n; pegel[q] = Math.max(w, d[q]); rein([pegel[q], stand++, q]); }
  }
  return { marken: o, folge, pegel, schritte: n };
}

/* ---------- Messen ---------- */
/** Vergleicht zwei Masken: Treffer, falsch positiv, falsch negativ, IoU und Dice */
export function vergleich(a, wahr) {
  let tp = 0, fp = 0, fn = 0, tn = 0; for (let i = 0; i < a.d.length; i++) { const p = a.d[i] > 0, w = wahr.d[i] > 0; if (p && w) tp++; else if (p) fp++; else if (w) fn++; else tn++; }
  const n = tp + fp + fn; return { tp, fp, fn, tn, iou: n ? tp / n : 1, dice: n ? 2 * tp / (2 * tp + fp + fn) : 1, genau: (tp + tn) / a.d.length };
}
/** Ordnet Instanzen einander zu (höchste IoU zuerst) und zählt Treffer ab einer IoU-Schwelle. ap = TP / (TP + FP + FN) */
export function instanzen(a, wahr, grenze = 0.5) {
  const paar = new Map(), na = new Map(), nw = new Map();
  for (let i = 0; i < a.d.length; i++) { const p = a.d[i], w = wahr.d[i]; if (p) na.set(p, (na.get(p) || 0) + 1); if (w) nw.set(w, (nw.get(w) || 0) + 1); if (p && w) { const k = `${p},${w}`; paar.set(k, (paar.get(k) || 0) + 1); } }
  const l = [...paar].map(([k, s]) => { const [p, w] = k.split(',').map(Number); return { p, w, iou: s / (na.get(p) + nw.get(w) - s) }; }).sort((x, y) => y.iou - x.iou), fp = new Set(), fw = new Set(), treffer = [];
  for (const e of l) if (e.iou >= grenze && !fp.has(e.p) && !fw.has(e.w)) { fp.add(e.p); fw.add(e.w); treffer.push(e); }
  const tp = treffer.length, n = na.size + nw.size - tp; return { tp, fp: na.size - tp, fn: nw.size - tp, ap: n ? tp / n : 1, treffer, gefunden: na.size, wahr: nw.size };
}

/* ---------- Zahlen in der Sprache des Buchs ---------- */
/** Tausender trennt im Deutschen ein schmales geschütztes Leerzeichen, im Englischen ein Komma */
const lies = (x, o) => { const t = x.toLocaleString(ort(), { useGrouping: 'min2', ...o }).replace('-', '−'); return sag(t.replace(/\./g, '\u202f'), t); };
/** Zahl mit fester Zahl von Nachkommastellen */
export const fest = (x, n = 1) => (Number.isFinite(x) ? lies(x, { minimumFractionDigits: n, maximumFractionDigits: n }) : zahl(x));
/** Zahl mit sinnvollen Stellen; stellen = signifikante Stellen */
export function zahl(x, stellen = 3) {
  if (x === Infinity) return '∞'; if (x === -Infinity) return '−∞'; if (!Number.isFinite(x)) return sag('nicht definiert', 'undefined'); if (x === 0) return '0';
  return lies(x, { maximumSignificantDigits: Math.max(stellen, Math.abs(x) >= 1000 ? 4 : 0) });
}
/** Große Anzahl kurz: 31 Mio., 1,1 Mrd. */
export function anzahl(x) {
  if (x < 1e4) return fest(x, 0); if (x < 1e6) return `${zahl(x / 1e3, 3)}${sag('\u00a0Tsd.', 'k')}`; if (x < 1e9) return `${zahl(x / 1e6, 3)}\u00a0${sag('Mio.', 'million')}`; return `${zahl(x / 1e9, 3)}\u00a0${sag('Mrd.', 'billion')}`;
}
