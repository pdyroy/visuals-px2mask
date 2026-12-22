// Kleine neuronale Netze, die im Browser rechnen. Ein Tensor ist {k, b, h, d}: k Kanäle, jeder b x h, Werte Kanal für Kanal.
// Die Gewichte in gewichte.js wurden mit lernen/lerne.py auf gerechneten Zellbildern gelernt.
import { wende, komponenten, wasserscheide } from './rechnen.js';
export const tensor = (k, b, h, d = new Float32Array(k * b * h)) => ({ k, b, h, d });
export const ausBild = (bild) => tensor(1, bild.b, bild.h, Float32Array.from(bild.d));
/** Ein Kanal als Bild {b, h, d} */
export const kanal = (t, i) => ({ b: t.b, h: t.h, d: t.d.subarray(i * t.b * t.h, (i + 1) * t.b * t.h) });

/** Faltungsschicht mit Rand aus Nullen. g: Gewichte [aus][ein][kern][kern] hintereinander, v: Bias je Ausgang; schaltet wie jede CNN-Bibliothek den Kernel nicht um */
export function faltung(t, g, v, { kern = 3, dehnung = 1 } = {}) {
  const { k, b, h } = t, n = v.length, r = (kern - 1) / 2 * dehnung, o = tensor(n, b, h), B = b + 2 * r, q = t.d;
  // Eingabe mit Nullrand, dann läuft die innere Schleife ohne Abfragen
  let d = q; if (r) { d = new Float32Array(k * B * (h + 2 * r)); for (let e = 0; e < k; e++) for (let y = 0; y < h; y++) d.set(q.subarray((e * h + y) * b, (e * h + y + 1) * b), (e * (h + 2 * r) + y + r) * B + r); }
  for (let a = 0; a < n; a++) {
    const ziel = o.d.subarray(a * b * h, (a + 1) * b * h); ziel.fill(v[a]);
    for (let e = 0; e < k; e++) {
      const w = (a * k + e) * kern * kern, start = e * (h + 2 * r) * B;
      if (kern === 1) { const f = g[w]; for (let i = 0; i < b * h; i++) ziel[i] += f * d[start + i]; continue; }
      if (kern !== 3) throw new Error('nur 1 x 1 und 3 x 3');
      const g0 = g[w], g1 = g[w + 1], g2 = g[w + 2], g3 = g[w + 3], g4 = g[w + 4], g5 = g[w + 5], g6 = g[w + 6], g7 = g[w + 7], g8 = g[w + 8], s1 = dehnung, s2 = 2 * dehnung;
      for (let y = 0; y < h; y++) {
        const z = y * b, p = start + y * B, m = p + s1 * B, u = p + s2 * B;
        for (let x = 0; x < b; x++) ziel[z + x] += g0 * d[p + x] + g1 * d[p + x + s1] + g2 * d[p + x + s2] + g3 * d[m + x] + g4 * d[m + x + s1] + g5 * d[m + x + s2] + g6 * d[u + x] + g7 * d[u + x + s1] + g8 * d[u + x + s2];
      }
    }
  }
  return o;
}
export function relu(t) { const d = t.d; for (let i = 0; i < d.length; i++) if (d[i] < 0) d[i] = 0; return t; }
/** Größter Wert aus je 2 x 2 Pixeln */
export function pool(t) {
  const { k, b, h, d } = t, B = b >> 1, H = h >> 1, o = tensor(k, B, H);
  for (let a = 0, i = 0; a < k; a++) for (let y = 0; y < H; y++) for (let x = 0; x < B; x++, i++) { const q = a * b * h + 2 * y * b + 2 * x; o.d[i] = Math.max(d[q], d[q + 1], d[q + b], d[q + b + 1]); }
  return o;
}
/** Doppelte Auflösung durch Wiederholen */
export function hoch(t) { const { k, b, h, d } = t, o = tensor(k, 2 * b, 2 * h); for (let a = 0, i = 0; a < k; a++) for (let y = 0; y < 2 * h; y++) for (let x = 0; x < 2 * b; x++, i++) o.d[i] = d[a * b * h + (y >> 1) * b + (x >> 1)]; return o; }
export function haenge(...t) { const o = tensor(t.reduce((s, q) => s + q.k, 0), t[0].b, t[0].h); let i = 0; for (const q of t) { o.d.set(q.d, i); i += q.d.length; } return o; }
/** Wahrscheinlichkeiten über die Kanäle von..bis */
export function softmax(t, von = 0, bis = t.k) {
  const n = t.b * t.h, o = tensor(bis - von, t.b, t.h);
  for (let i = 0; i < n; i++) { let m = -Infinity, s = 0; for (let a = von; a < bis; a++) m = Math.max(m, t.d[a * n + i]); for (let a = von; a < bis; a++) s += o.d[(a - von) * n + i] = Math.exp(t.d[a * n + i] - m); for (let a = 0; a < bis - von; a++) o.d[a * n + i] /= s; }
  return o;
}
export const sigmoid = (x) => 1 / (1 + Math.exp(-x));

/* ---------- Gewichte ---------- */
/** Gewichte liegen als Bytes in base64: je Feld eigener Maßstab. Gibt {name: Float32Array} zurück */
export function entpacke({ felder, daten }) {
  const roh = Uint8Array.from(atob(daten), (c) => c.charCodeAt(0)), w = new Int8Array(roh.buffer), aus = {}; let i = 0;
  for (const [name, n, s] of felder) { aus[name] = Float32Array.from(w.subarray(i, i + n), (v) => v * s); i += n; }
  return aus;
}
export const parameter = ({ felder }) => felder.reduce((s, [, n]) => s + n, 0);

/* ---------- U-Net ---------- */
/**
 * U-Net mit drei Stufen (8, 16, 32 Kanäle) für Bilder mit durch 4 teilbarer Seite.
 * skip: Seitenverbindungen benutzen (nur mit den passenden Gewichten sinnvoll).
 * Gibt alle Zwischenschritte zurück: a (volle Auflösung), b (halb), c (viertel), d, e und aus
 */
export function unet(bild, w, { skip = true } = {}) {
  const z = (t, n) => relu(faltung(relu(faltung(t, w[n + '1'], w[n + '1b'])), w[n + '2'], w[n + '2b'])), x = ausBild(bild);
  for (let i = 0; i < x.d.length; i++) x.d[i] = (x.d[i] - 0.3) * 4;
  const a = z(x, 'a'), b = z(pool(a), 'b'), c = z(pool(b), 'c'), hc = hoch(c), d = z(skip ? haenge(hc, b) : hc, 'd'), hd = hoch(d), e = z(skip ? haenge(hd, a) : hd, 'e');
  return { ein: x, a, b, c, d, e, aus: faltung(e, w.f, w.fb, { kern: 1 }) };
}

/* ---------- Segmentieren per Klick ---------- */
/** Bild einmal kodieren: 16 Merkmale je Pixel. Danach kostet jeder Klick nur noch dekodiere() */
export const kodiere = (bild, w) => unet(bild, w).aus;
/**
 * Klick (kx, ky) -> drei Masken: 0 der Kern, 1 die zusammenhängende Gruppe, 2 alle Kerne.
 * masken: Tensor mit Logits (über 0 heißt drin), guete: vom Netz selbst geschätzter IoU je Maske
 */
export function dekodiere(m, w, kx, ky) {
  const { b, h, k } = m, n = b * h, z = tensor(k + 2, b, h), q = ky * b + kx;
  for (let a = 0; a < k; a++) { const f = m.d[a * n + q]; for (let i = 0; i < n; i++) z.d[a * n + i] = m.d[a * n + i] * f; }
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < b; x++, i++) { const r = (x - kx) ** 2 + (y - ky) ** 2; z.d[k * n + i] = Math.exp(-r / 18); z.d[(k + 1) * n + i] = Math.exp(-r / 200); }
  let t = relu(faltung(z, w.g1, w.g1b)); t = relu(faltung(t, w.g2, w.g2b, { dehnung: 2 })); t = relu(faltung(t, w.g3, w.g3b, { dehnung: 4 }));
  const masken = faltung(t, w.g4, w.g4b, { kern: 1 }), guete = [];
  for (let s = 0; s < 3; s++) {
    let flaeche = 1, summe = 0; const p = new Float32Array(n);
    for (let i = 0; i < n; i++) flaeche += p[i] = sigmoid(masken.d[s * n + i]);
    for (let a = 0; a < t.k; a++) { let u = 0; for (let i = 0; i < n; i++) u += t.d[a * n + i] * p[i]; summe += u / flaeche * w.s[s * t.k + a]; }
    guete.push(sigmoid(summe + w.sb[s]));
  }
  return { masken, guete };
}

/* ---------- Maskierter Autoencoder ---------- */
/** Matrix a [n][m] mal g [m][o] plus Bias */
function mal(a, n, m, g, v) {
  const o = v.length, aus = new Float32Array(n * o);
  for (let i = 0; i < n; i++) { const z = aus.subarray(i * o, (i + 1) * o); z.set(v); for (let j = 0; j < m; j++) { const f = a[i * m + j]; if (f) for (let l = 0; l < o; l++) z[l] += f * g[j * o + l]; } }
  return aus;
}
/** Jede Zeile auf Mittel 0 und Streuung 1, dann mit gelernten Zahlen strecken und schieben */
function norm(a, n, m, g, v) {
  const aus = new Float32Array(n * m);
  for (let i = 0; i < n; i++) { let s = 0, q = 0; for (let j = 0; j < m; j++) s += a[i * m + j]; s /= m; for (let j = 0; j < m; j++) q += (a[i * m + j] - s) ** 2; q = Math.sqrt(q / m + 1e-5); for (let j = 0; j < m; j++) aus[i * m + j] = (a[i * m + j] - s) / q * g[j] + v[j]; }
  return aus;
}
/**
 * Transformer über 64 Kacheln zu 8 x 8 eines 64 x 64 Bildes. zu[i] wahr: Kachel i ist verdeckt und wird ergänzt.
 * aus: Bild aus den Vorhersagen aller Kacheln, merkmale: 64 x 48 Zahlen (eine Zeile je Kachel),
 * blick: je Block die Aufmerksamkeit [4 Köpfe][64][64], Zeile i sagt, wohin Kachel i schaut
 */
export function autoencoder(bild, w, zu = []) {
  const D = 48, K = 4, T = 64, d = D / K, x = new Float32Array(T * 64), blick = [];
  for (let i = 0; i < T; i++) for (let q = 0; q < 64; q++) x[i * 64 + q] = (bild.d[((i >> 3) * 8 + (q >> 3)) * 64 + (i & 7) * 8 + (q & 7)] - 0.3) * 4;
  let t = mal(x, T, 64, w.ein, w.einb);
  for (let i = 0; i < T; i++) for (let j = 0; j < D; j++) t[i * D + j] = (zu[i] ? w.leer[j] : t[i * D + j]) + w.ort[i * D + j];
  for (let l = 0; l < 3; l++) {
    const q = mal(norm(t, T, D, w[l + 'n'], w[l + 'nb']), T, D, w[l + 'q'], w[l + 'qb']), a = new Float32Array(K * T * T), o = new Float32Array(T * D);
    for (let k = 0; k < K; k++) for (let i = 0; i < T; i++) {
      const z = a.subarray((k * T + i) * T, (k * T + i + 1) * T); let m = -Infinity, s = 0;
      for (let j = 0; j < T; j++) { let f = 0; for (let e = 0; e < d; e++) f += q[i * 3 * D + k * d + e] * q[j * 3 * D + D + k * d + e]; z[j] = l < 2 && zu[j] ? -Infinity : f / Math.sqrt(d); m = Math.max(m, z[j]); }
      for (let j = 0; j < T; j++) s += z[j] = Math.exp(z[j] - m);
      for (let j = 0; j < T; j++) { z[j] /= s; if (z[j]) for (let e = 0; e < d; e++) o[i * D + k * d + e] += z[j] * q[j * 3 * D + 2 * D + k * d + e]; }
    }
    blick.push(a); const r = mal(o, T, D, w[l + 'o'], w[l + 'ob']); for (let i = 0; i < t.length; i++) t[i] += r[i];
    const u = mal(norm(t, T, D, w[l + 'm'], w[l + 'mb']), T, D, w[l + 'u'], w[l + 'ub']); for (let i = 0; i < u.length; i++) if (u[i] < 0) u[i] = 0;
    const v = mal(u, T, 2 * D, w[l + 'v'], w[l + 'vb']); for (let i = 0; i < t.length; i++) t[i] += v[i];
  }
  const merkmale = norm(t, T, D, w.n, w.nb), roh = mal(merkmale, T, D, w.aus, w.ausb), aus = { b: 64, h: 64, d: new Float32Array(4096) };
  for (let i = 0; i < T; i++) for (let q = 0; q < 64; q++) aus.d[((i >> 3) * 8 + (q >> 3)) * 64 + (i & 7) * 8 + (q & 7)] = roh[i * 64 + q] / 4 + 0.3;
  return { aus, roh, merkmale, blick };
}

/* ---------- Vom Netz zur Maske ---------- */
/**
 * Liest die Ausgabe von skip oder ohne: Kern dort, wo der Grund weniger als halb wahrscheinlich ist, und jede Insel sicherer Kernpixel
 * (Klasse 1 über 0,5) wird Quelle einer Wasserscheide. Gibt {maske, marken, n, grund, grenze} zurück
 */
export function lies(aus) {
  const p = softmax(aus, 0, 3), { b, h } = aus, grund = kanal(p, 0), innen = kanal(p, 1), maske = wende(grund, (v) => (v < 0.5 ? 1 : 0), Uint8Array);
  const quellen = komponenten(wende(innen, (v) => (v > 0.5 ? 1 : 0), Uint8Array), 4), m = wasserscheide(wende(innen, (v) => 1 - v), quellen.marken, maske);
  return { maske, marken: { b, h, d: m.marken.d }, n: quellen.n, grund, grenze: kanal(p, 2) };
}
