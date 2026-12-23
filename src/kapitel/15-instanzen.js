// Instanzen: das gelernte Pfeilfeld schiebt jedes Pixel zur Mitte seines Kerns. Zum Vergleich Strahlen und Kästen
import { leer, wende, komponenten, summe, klemm, fest } from '../rechnen.js';
import { kerne } from '../bild.js';
import { entpacke, unet, lies, kanal } from '../netz.js';
import { NETZE } from '../gewichte.js';
import { sag } from '../sprache.js';

const NX = 72, NY = 36, NN = NX * NY, SMAX = 20, STRAHLEN = 32, ZEILE = 18, FARBE = [0, 2, 4, 3, 1, 7, 6, 8, 8];
/** Sechs Kerne: vier stehen fest, die zwei in der Mitte haben den Abstand d */
const zellen = (d) => kerne({ b: NX, h: NY, saat: 5, rauschen: 0.05, struktur: 0.12, liste: [
  { x: 35.5 - d / 2, y: 17.5, r: 7.6, hell: 0.62 }, { x: 35.5 + d / 2, y: 18.5, r: 7.2, hell: 0.56 },
  { x: 10, y: 9.5, r: 6.6, hell: 0.7 }, { x: 12, y: 27, r: 6.2, hell: 0.52 }, { x: 60, y: 26, r: 6.8, hell: 0.5 }, { x: 61, y: 9, r: 6, hell: 0.66 }] });
/** Wert zwischen den Pixeln, aus den vier Nachbarn gemischt */
const zwischen = (f, x, y) => { const a = Math.min(NX - 2, Math.floor(x)), b = Math.min(NY - 2, Math.floor(y)), u = x - a, v = y - b, q = b * NX + a; return (f[q] * (1 - u) + f[q + 1] * u) * (1 - v) + (f[q + NX] * (1 - u) + f[q + NX + 1] * u) * v; };
/** Haufen finden wie Cellpose: zählen, wie viele Pixel wo ankommen, und die Spitzen dieser Karte nehmen */
function haufen(ort) {
  const z = new Float32Array(NN), s = new Float32Array(NN), aus = []; for (let i = 0; i < ort.length; i += 2) z[Math.round(ort[i + 1]) * NX + Math.round(ort[i])]++;
  const um = (x, y, r, fn) => { for (let j = Math.max(0, y - r); j <= Math.min(NY - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= Math.min(NX - 1, x + r); i++) fn(j * NX + i); };
  for (let y = 0, i = 0; y < NY; y++) for (let x = 0; x < NX; x++, i++) um(x, y, 1, (q) => { s[i] += z[q]; });
  for (let y = 0, i = 0; y < NY; y++) for (let x = 0; x < NX; x++, i++) { if (s[i] < 25) continue; let da = true; um(x, y, 3, (q) => { if (s[q] > s[i] || (s[q] === s[i] && q < i)) da = false; }); if (da) aus.push([x, y]); }
  return aus;
}
/** Jedes Pixel gehört zu dem Haufen, bei dem es angekommen ist, höchstens 4 Pixel daneben */
const teile = (start, ort, h) => { const m = leer(NX, NY, Uint8Array); start.forEach((i, k) => { let best = 4, n = 0; h.forEach(([x, y], q) => { const e = Math.hypot(ort[2 * k] - x, ort[2 * k + 1] - y); if (e < best) { best = e; n = q + 1; } }); m.d[i] = n; }); return m; };
/**
 * Instanzen nach s Schritten: Haufen suchen, jedes Pixel seinem Haufen geben und nummerieren wie der wahre Kern, damit jede Farbe bei ihrem Kern bleibt.
 * Aus den fertigen Flächen folgen Kasten und 32 Abstände zum Rand
 */
function teileAuf(g, s) {
  if (g.nach[s]) return g.nach[s];
  const mitte = haufen(g.bahn[s]), roh = teile(g.start, g.bahn[s], mitte), frei = [7, 8], nr = mitte.map((_, h) => { const n = new Map(); roh.d.forEach((q, i) => { if (q === h + 1) n.set(g.z.wahr.d[i], (n.get(g.z.wahr.d[i]) || 0) + 1); }); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] || 0; });
  nr.forEach((n, i) => { if (!n || nr.indexOf(n) < i) nr[i] = frei.shift() ?? 8; });
  const marken = wende(roh, (q) => (q ? nr[q - 1] : 0), Uint8Array), zentrum = []; mitte.forEach((m, i) => { zentrum[nr[i]] = m; });
  const formen = Array.from({ length: 9 }, (_, n) => {
    const m = zentrum[n], px = m ? [...marken.d.keys()].filter((i) => marken.d[i] === n) : []; if (!px.length) return null; const xs = px.map((i) => i % NX), ys = px.map((i) => Math.floor(i / NX));
    const r = Array.from({ length: STRAHLEN }, (_, k) => { const w = k / STRAHLEN * 2 * Math.PI; let t = 0; for (;;) { const x = Math.round(m[0] + (t + 0.25) * Math.cos(w)), y = Math.round(m[1] + (t + 0.25) * Math.sin(w)); if (x < 0 || y < 0 || x >= NX || y >= NY || marken.d[y * NX + x] !== n) return t; t += 0.25; } });
    return { m, r, flaeche: px.length, x0: Math.min(...xs) - 0.5, x1: Math.max(...xs) + 0.5, y0: Math.min(...ys) - 0.5, y1: Math.max(...ys) + 0.5 };
  });
  return g.nach[s] = { marken, formen };
}
const speicher = new Map(), stand = (p) => ({ s: Math.round(klemm(p.s, 0, SMAX)), d: Math.round(p.d * 2) / 2 });
/** Netz laufen lassen und jedes Pixel der Maske SMAX Schritte weit den Pfeilen nach schieben */
function lauf(d) {
  if (speicher.has(d)) return speicher.get(d);
  const z = zellen(d), aus = unet(z.bild, lauf.w ||= entpacke(NETZE.skip)).aus, maske = lies(aus).maske, u = kanal(aus, 3).d, v = kanal(aus, 4).d, start = [...maske.d.keys()].filter((i) => maske.d[i]), bahn = [Float32Array.from(start.flatMap((i) => [i % NX, Math.floor(i / NX)]))];
  for (let s = 0; s < SMAX; s++) { const a = bahn[s], b = new Float32Array(a.length); for (let i = 0; i < a.length; i += 2) { b[i] = klemm(a[i] + zwischen(u, a[i], a[i + 1]), 0, NX - 1); b[i + 1] = klemm(a[i + 1] + zwischen(v, a[i], a[i + 1]), 0, NY - 1); } bahn.push(b); }
  const g = { z, maske, u, v, start, bahn, nach: [], flecken: komponenten(maske, 4).n, gross: [0, 1, 2, 3, 4, 5, 6].map((n) => summe(z.wahr.d.map((w) => (w === n ? 1 : 0)))) }, { marken } = teileAuf(g, SMAX); g.marken = marken;
  // Zwei Nachbarn an der Grenze der mittleren Kerne: der letzte Pixel des linken und der erste des rechten
  const reihe = Array.from({ length: NX }, (_, x) => ZEILE * NX + x), l = reihe.filter((i) => marken.d[i] === 1).at(-1), r = reihe.find((i) => marken.d[i] === 2), paar = [l, r].map((i) => start.indexOf(i)); g.paar = paar;
  if (speicher.size > 34) speicher.delete(speicher.keys().next().value); speicher.set(d, g); return g;
}
const ecken = (f) => f.r.map((r, k) => { const w = k / STRAHLEN * 2 * Math.PI; return [f.m[0] + r * Math.cos(w), f.m[1] + r * Math.sin(w)]; });
const imVieleck = (e, x, y) => { let da = false; for (let i = 0, j = e.length - 1; i < e.length; j = i++) if (e[i][1] > y !== e[j][1] > y && x < (e[j][0] - e[i][0]) * (y - e[i][1]) / (e[j][1] - e[i][1]) + e[i][0]) da = !da; return da; };
let merk = { k: '' };
/** Flächen der gewählten Darstellung nach s Schritten, verglichen mit der Wahrheit */
function rechne(p) {
  const { s, d } = stand(p), key = `${p.art}|${s}|${d}`; if (merk.k === key) return merk;
  const g = lauf(d), W = g.z.wahr.d, { marken, formen } = teileAuf(g, s), iou = new Array(7).fill(0);
  formen.forEach((f, n) => {
    if (!f) return; const c = new Array(7).fill(0), e = p.art === 'stern' ? ecken(f) : null;
    if (p.art === 'fluss') marken.d.forEach((q, i) => { if (q === n) c[W[i]]++; });
    else for (let y = Math.ceil(f.y0); y <= f.y1; y++) for (let x = Math.ceil(f.x0); x <= f.x1; x++) if (!e || imVieleck(e, x, y)) c[W[y * NX + x]]++;
    const ganz = summe(c); for (let w = 1; w <= 6; w++) iou[w] = Math.max(iou[w], c[w] / (ganz + g.gross[w] - c[w]));
  });
  return merk = { k: key, g, s, marken, formen, tp: iou.filter((v) => v >= 0.5).length, iou: summe(iou) / 6 };
}

export default {
  id: 'instanzen', titel: 'Jede Zelle einzeln',
  text: 'Eine Maske sagt, *was* ein Pixel ist, nicht *wem* es gehört. Berühren sich zwei Kerne, bleibt ein Fleck. Deshalb lernt das Netz mehr als eine Klasse: Cellpose je Pixel einen Pfeil zur Mitte, StarDist 32 Abstände zum Rand, Mask R-CNN einen Kasten mit einer Maske darin. Nachbarn an der Grenze zeigen dann auf verschiedene Ziele.',
  formel: '*x*_s+1_ = *x*_s_ + *v*(*x*_s_)',
  formelText: '*x*_s_ Ort eines Pixels nach *s* Schritten, *v* gelernter Pfeil zur Mitte des eigenen Kerns, etwa 1 Pixel lang, nahe der Mitte kürzer',
  begriffe: [
    ['Instanz', 'Ein einzelnes Objekt mit eigener Nummer, auch wenn alle dieselbe Klasse haben.'],
    ['Flussfeld', 'Ein Pfeil je Pixel, also zwei Zahlen: Anteil nach rechts und Anteil nach unten.'],
    ['NMS', 'Non-Maximum-Suppression: Von stark überlappenden Kandidaten bleibt nur der beste.'],
  ],
  grenze: 'Hier zeigen die Pfeile gerade zur Mitte. Cellpose leitet sie aus Wärme ab, die sich in der Zelle ausbreitet, das hilft bei gebogenen Formen. Strahlen und Kästen folgen hier aus den Pfeilen, StarDist und Mask R-CNN sagen sie direkt voraus.',
  frage: {
    text: 'Zwei gleiche Zellen, in der Maske durch 10 Pixel verbunden, sonst fehlerfrei. Wie viele gelten ab IoU 0,5 als gefunden?',
    antworten: [{ t: 'Beide, denn fast alle Pixel stimmen' }, { t: 'Eine, die andere geht im Klumpen verloren' }, { t: 'Keine, der Klumpen passt zu keiner von beiden', richtig: true }],
    warum: '**Keine.** Zwei Scheiben mit je 317 Pixeln und der Steg ergeben einen Klumpen aus 644 Pixeln. Seine IoU mit jeder Zelle ist 317 / 644 = 0,49, also zu wenig. Der Dice-Wert der ganzen Maske liegt dabei über 0,99. Er zählt Pixel und keine Zellen, deshalb merkt er nichts.',
  },
  abb: 'Jedes Quadrat ist ein Pixel der Maske und folgt den Pfeilen des Netzes. Der gelbe Ausschnitt zeigt groß, worum es in der Rechnung geht.',
  regler: [
    { id: 'art', name: 'Darstellung', art: 'wahl', wahl: [['fluss', 'Pfeile'], ['stern', 'Strahlen'], ['kasten', 'Kasten']], wert: 'fluss' },
    { id: 's', name: 'Schritte *s*', min: 0, max: SMAX, schritt: 1, wert: 4 },
    { id: 'd', name: 'Kernabstand', min: 9, max: 24, schritt: 0.5, wert: 13, einheit: 'px', stellen: 1 },
  ],
  werte: (p) => { const q = rechne(p); return [
    { name: sag('Flecken der Maske', 'Blobs in the mask'), wert: String(q.g.flecken) },
    { name: sag('Kerne getroffen', 'Nuclei matched'), wert: `${q.tp} / 6` },
    { name: sag('Mittlere IoU', 'Mean IoU'), wert: fest(q.iou, 2) },
  ]; },
  rechnung: (p) => {
    const { g, formen } = rechne(p), f = formen[3], z = (v) => fest(Math.round(v * 10) / 10 + 0, 1);
    if (p.art === 'fluss') return g.paar.map((k) => { if (k < 0) return sag('Kein Nachbar an der Grenze', 'No neighbour at the border'); const a = g.bahn[0], b = g.bahn[1], x = a[2 * k], y = a[2 * k + 1], X = b[2 * k], Y = b[2 * k + 1]; return `(${fest(x, 0)} | ${fest(y, 0)}) + (${z(X - x)} | ${z(Y - y)}) = (${z(X)} | ${z(Y)})`; });
    if (!f) return [sag('Kern links oben nicht gefunden', 'Top left nucleus not found')];
    if (p.art === 'stern') return [sag(`Kern links oben: 32 Abstände, ${z(Math.min(...f.r))} bis ${z(Math.max(...f.r))} px`, `Top left nucleus: 32 distances, ${z(Math.min(...f.r))} to ${z(Math.max(...f.r))} px`)];
    return [sag(`Kern links oben: Kasten ${f.x1 - f.x0} · ${f.y1 - f.y0} = ${(f.x1 - f.x0) * (f.y1 - f.y0)} px`, `Top left nucleus: box ${f.x1 - f.x0} · ${f.y1 - f.y0} = ${(f.x1 - f.x0) * (f.y1 - f.y0)} px`), sag(`Davon gehören ${f.flaeche} px zum Kern`, `Of these, ${f.flaeche} px belong to the nucleus`)];
  },
  aufgabe: { text: 'Schieb die Kerne auf höchstens 11 px zusammen und triff trotzdem alle sechs, mit höchstens 3 Schritten.', geschafft: (p) => p.d <= 11 && p.s <= 3 && rechne(p).tp === 6, lob: 'Sechs Kerne nach so wenigen Schritten, dabei zeigt die Maske nur fünf Flecken. Die Pixel an der Grenze sind Nachbarn, haben aber verschiedene Ziele.' },
  demo: [
    { text: 'Jedes Pixel der Maske bekommt vom Netz einen Pfeil. An der Grenze zeigen Nachbarn in verschiedene Richtungen.', dauer: 6, p: { art: 'fluss', s: 0, d: 13 } },
    { text: 'Schritt für Schritt wandern die Pixel zur Mitte und stapeln sich. Jeder Haufen ist ein Kern.', dauer: 7, p: { s: 20 } },
    { text: 'Strahlen: von der Mitte 32 Abstände bis zum Rand. Das passt gut zu runden Kernen.', dauer: 6, p: { art: 'stern' } },
    { text: 'Ein Kasten braucht nur vier Zahlen. In seinen Ecken liegt Hintergrund, erst die Maske darin gibt die Form.', dauer: 7, p: { art: 'kasten', d: 11 } },
  ],
  quellen: [
    { titel: 'Cellpose (Quelltext und Anleitung)', url: 'https://pypi.org/project/cellpose/4.3/' },
    { titel: 'StarDist (Quelltext und Anleitung)', url: 'https://pypi.org/project/stardist/0.9.2/' },
    { titel: 'He et al. 2017: Mask R-CNN', url: 'https://arxiv.org/abs/1703.06870' },
  ],
  en: {
    titel: 'Each cell on its own',
    text: 'A mask says *what* a pixel is, not *whose* it is. If two nuclei touch, one blob remains. So the network learns more than a class: Cellpose an arrow to the centre for each pixel, StarDist 32 distances to the edge, Mask R-CNN a box with a mask inside. Neighbours at the border then point to different targets.',
    formelText: '*x*_s_ position of a pixel after *s* steps, *v* learned arrow to the centre of its own nucleus, about 1 pixel long, shorter near the centre',
    begriffe: [
      ['Instance', 'A single object with its own number, even if all share the same class.'],
      ['Flow field', 'One arrow per pixel, so two numbers: the part to the right and the part downwards.'],
      ['NMS', 'Non-maximum suppression: of strongly overlapping candidates only the best is kept.'],
    ],
    grenze: 'Here the arrows point straight to the centre. Cellpose derives them from heat spreading inside the cell, which helps with bent shapes. Rays and boxes follow from the arrows here, StarDist and Mask R-CNN predict them directly.',
    frage: {
      text: 'Two equal cells, joined by 10 pixels in the mask, otherwise flawless. How many count as found at IoU 0.5 or more?',
      antworten: ['Both, because almost all pixels are right', 'One, the other is lost in the clump', 'None, the clump matches neither of them'],
      warum: '**None.** Two discs of 317 pixels each plus the bridge give one clump of 644 pixels. Its IoU with each cell is 317 / 644 = 0.49, which is too little. The Dice score of the whole mask is above 0.99 all the while. It counts pixels, not cells, so it does not notice.',
    },
    abb: 'Each square is a pixel of the mask and follows the arrows of the network. The yellow window enlarges what the calculation is about.',
    regler: { art: { name: 'Representation', wahl: { fluss: 'Arrows', stern: 'Rays', kasten: 'Box' } }, s: { name: 'Steps *s*' }, d: { name: 'Distance' } },
    aufgabe: { text: 'Push the nuclei together to 11 px or less and still match all six, with 3 steps at most.', lob: 'Six nuclei after so few steps, while the mask shows only five blobs. The pixels at the border are neighbours but have different targets.' },
    demo: [
      'Every pixel of the mask gets an arrow from the network. At the border, neighbours point in different directions.',
      'Step by step the pixels move to the centre and stack up. Each pile is a nucleus.',
      'Rays: 32 distances from the centre to the edge. That suits round nuclei well.',
      'A box needs only four numbers. Its corners contain background, only the mask inside gives the shape.',
    ],
    quellen: ['Cellpose (source code and documentation)', 'StarDist (source code and documentation)', 'He et al. 2017: Mask R-CNN'],
  },
  szene(k, p) {
    /** Ausschnitt n x n ab (x0, y0), außerhalb 0; je Datenfeld gemerkt, damit die Umrisse nicht jedes Mal neu entstehen */
    const STUECK = new WeakMap(), ausschnitt = (bild, x0, y0, n) => { let m = STUECK.get(bild.d); if (!m) STUECK.set(bild.d, m = new Map()); const s = `${x0}|${y0}|${n}`; if (!m.has(s)) m.set(s, { b: n, h: n, d: Float32Array.from({ length: n * n }, (_, i) => { const x = x0 + i % n, y = y0 + Math.floor(i / n); return x < 0 || y < 0 || x >= NX || y >= NY ? 0 : bild.d[y * NX + x]; }) }); return m.get(s); };
    const zu = (l) => [...l, l[0]], kasten = (f) => [[f.x0, f.y0], [f.x1, f.y0], [f.x1, f.y1], [f.x0, f.y1]], strich = { farbe: 'tinte', strich: true, saum: 'papier', px: 2 };
    return {
      male(z) {
        const h = z.hoch, u = z.u, q = rechne(p), { g, s, marken, formen } = q, art = p.art, fluss = art === 'fluss', zeit = k.weich('s', s, 0.5), farbig = (n) => FARBE[n], e = formen[3];
        // Bild mit den Pixeln der Maske: Sie wandern Schritt für Schritt den Pfeilen nach
        const B = z.feld(NX, NY, { x: 0, y: 0, b: 18.8 }).b, f = z.druck(g.z.bild, { x: h ? (20 - B) / 2 : 0.8, y: h ? 1.4 : 1.6, b: B, gitter: false, titel: fluss ? sag(`Pixel nach ${s} ${s === 1 ? 'Schritt' : 'Schritten'}`, `Pixels after ${s} ${s === 1 ? 'step' : 'steps'}`) : art === 'stern' ? sag('32 Strahlen je Kern', '32 rays per nucleus') : sag('Ein Kasten je Kern', 'One box per nucleus') }), O = ([x, y]) => f.mitte(x, y);
        if (fluss) {
          const a = g.bahn[Math.floor(zeit)], b = g.bahn[Math.min(SMAX, Math.floor(zeit) + 1)], w = zeit - Math.floor(zeit), ort = (i) => O([a[2 * i] + (b[2 * i] - a[2 * i]) * w, a[2 * i + 1] + (b[2 * i + 1] - a[2 * i + 1]) * w]), gr = f.s * 0.72;
          for (const i of g.start) { const x = i % NX, y = Math.floor(i / NX); if (x % 3 || y % 3) continue; z.pfeil(O([x - g.u[i], y - g.v[i]]), O([x + 1.2 * g.u[i], y + 1.2 * g.v[i]]), { px: 1, deck: 0.75 }); }
          g.start.forEach((i, j) => { const [x, y] = ort(j), n = marken.d[i]; z.rechteck(x - gr / 2, y - gr / 2, gr, gr, { farbe: n ? FARBE[n] : 'papier', hebung: 0 }); });
          for (const j of g.paar) if (j >= 0) { const bahn = g.bahn.slice(0, Math.floor(zeit) + 1).map((l) => O([l[2 * j], l[2 * j + 1]])); z.linie([...bahn, ort(j)], { farbe: 'frage', px: 2.5, saum: true }); z.kreis(...ort(j), 4 / u, { farbe: 'frage', rand: 'tinte' }); }
        } else {
          z.marken(f, marken, { farbe: farbig, deck: 0.5, hebung: 0 });
          formen.forEach((e, n) => { if (!e) return; if (art === 'stern') { for (const c of ecken(e)) z.linie([O(e.m), O(c)], { px: 1 }); z.linie(zu(ecken(e)).map(O), strich); } else z.linie(zu(kasten(e)).map(O), strich); });
        }
        // Gelber Ausschnitt: die beiden Nachbarn an der Grenze oder der Kern links oben, um die es in der Rechnung geht
        const [l, r] = g.paar.map((j) => g.start[j]), n = fluss ? 12 : 17, x0 = fluss ? (l >= 0 && r >= 0 ? Math.floor((l % NX + r % NX) / 2) : 35) - 5 : 2, y0 = fluss ? ZEILE - 6 : 1;
        const m = z.druck(ausschnitt(g.z.bild, x0, y0, n), { x: h ? 0.8 : 20.5, y: h ? 11.7 : 1.6, b: h ? 8.4 : 8.9, gitter: fluss, titel: fluss ? (!h && u < 21 ? sag('Pfeile dazwischen', 'Arrows between') : sag('Pfeile zwischen zwei Kernen', 'Arrows between two nuclei')) : !e ? sag('Kern links oben fehlt', 'Top left nucleus missing') : art === 'stern' ? sag('32 Abstände zum Rand', '32 distances to the edge') : sag('4 Zahlen je Kasten', '4 numbers per box') }), M = ([x, y]) => m.mitte(x - x0, y - y0);
        z.marken(m, ausschnitt(marken, x0, y0, n), { farbe: farbig, deck: 0.6, hebung: 0 }); for (const [c, px] of [['tinte', 6.5], ['frage', 4]]) z.rechteck(m.x - 0.09, m.y - 0.09, m.b + 0.18, m.h + 0.18, { farbe: null, hebung: 0, rand: c, px });
        if (fluss) for (const i of g.start) {
          const x = i % NX, y = Math.floor(i / NX); if (x < x0 || y < y0 || x >= x0 + n || y >= y0 + n) continue; const gelb = i === l || i === r, a = 0.42 / Math.max(0.6, Math.hypot(g.u[i], g.v[i])), [dx, dy] = [g.u[i] * a, g.v[i] * a];
          if (gelb) z.rechteck(...m.ecke(x - x0, y - y0), m.s, m.s, { farbe: 'frage', hebung: 0, rand: 'tinte', px: 1.5 }); z.pfeil(M([x - dx, y - dy]), M([x + dx, y + dy]), gelb ? { farbe: 'tinte', px: 1.6 } : { px: 1.4 });
        } else if (e && art === 'stern') { for (const c of ecken(e)) z.linie([M(e.m), M(c)], { px: 1.6 }); z.linie(zu(ecken(e)).map(M), strich); z.kreis(...M(e.m), 4 / u, { rand: 'tinte' }); }
        else if (e) { z.linie(zu(kasten(e)).map(M), strich); const c = M([e.x0, e.y0]); z.schild(`(${e.x0 + 0.5} | ${e.y0 + 0.5})`, c[0] + (h ? 2 : 1.6), c[1] + (h ? 1.4 : 1.1), { zu: c, px: 13 }); z.schild(`${e.x1 - e.x0} px`, M([(e.x0 + e.x1) / 2, 0])[0], M([0, e.y1])[1] - (u < 21 ? 0.3 : 0), { px: 13 }); z.schild(`${e.y1 - e.y0} px`, M([e.x1, 0])[0] - (u < 21 ? 0.6 : 0), M([0, (e.y0 + e.y1) / 2])[1], { px: 13 }); }
        z.rahmen(f, x0 + (n - 1) / 2, y0 + (n - 1) / 2, n, { dick: 3 });
        // Sind die Pixel aufeinander gerutscht, steht am Haufen, wie viele dort liegen. Die zwei in der Mitte weichen einander aus
        if (fluss && zeit > 9) formen.forEach((q, i) => { if (!q) return; const [x, y] = O(q.m), v = i === 1 ? -1 : i === 2 ? 1 : 0; z.schild(i === 3 ? sag(`${q.flaeche} Pixel`, `${q.flaeche} pixels`) : String(q.flaeche), x + v * 0.9, y + (v || -1), { px: 13, farbe: FARBE[i], schrift: [1, 2, 6, 8].includes(FARBE[i]) ? 'papier' : 'tinte' }); });
        if (h) z.pfeil(fluss ? [f.ecke(x0 + 3, 0)[0], f.ecke(0, y0 + n)[1] + 0.1] : [f.ecke(4, 0)[0], f.ecke(0, y0 + n)[1] + 0.1], fluss ? [6.5, m.y - 1.5] : [f.ecke(4, 0)[0], m.y - 1.5], { farbe: 'frage', px: 3, saum: true });
        else { const y = f.ecke(0, fluss ? 17.6 : 1.8)[1]; z.pfeil([f.ecke(x0 + n, 0)[0] + 0.15, y], [m.x - 0.5, y], { farbe: 'frage', px: 3, saum: true }); }
        k.griff('d', ...f.ecke(36 + stand(p).d / 2, u < 21 ? 31 : 30), { proEinheit: 2 / f.s });
        // Ohne Pfeile nur Flecken, mit Pfeilen einzelne Stücke
        const L = z.feld(NX, NY, { x: 0, y: 0, b: 13.5 }).b, pl = h ? [{ x: 9.9, y: 11.7, b: 9.6, h: 4.8 }, { x: 9.9, y: 18.3, b: 9.6, h: 4.8 }] : [{ x: 0.8, y: 12.6, b: L }, { x: 29.2 - L, y: 12.6, b: L }], A = z.druck(g.maske, { ...pl[0], gitter: false, titel: sag(`Maske: ${g.flecken} Flecken`, `Mask: ${g.flecken} blobs`) });
        const C = z.leer(NX, NY, { ...pl[1], titel: sag(`Stücke: ${q.tp} von 6 Kernen`, `Pieces: ${q.tp} of 6 nuclei`) }), weg = (i, c) => (n) => (n === 1 || n === 2 ? (i ? 0 : (n === 1 ? -1 : 1) * klemm((17 - stand(p).d) / 2, -2.5, 2.5)) : formen[n] ? 0.05 * (formen[n].m[i] - c) : 0) * C.s, dx = weg(0, 35.5), dy = weg(1, 17.5), V = (n) => ([x, y]) => { const [a, b] = C.mitte(x, y); return [a + dx(n), b + dy(n)]; };
        if (art !== 'fluss') formen.forEach((e, n) => { if (e) z.stueck((art === 'stern' ? ecken(e) : kasten(e)).map(V(n)), { farbe: FARBE[n], deck: art === 'stern' ? 1 : 0.35, hebung: art === 'stern' ? 0.07 : 0 }); });
        if (art !== 'stern') z.marken(C, marken, { farbe: farbig, dx, dy });
        if (!formen.some(Boolean)) z.text(sag('Noch kein Haufen gefunden', 'No pile found yet'), C.x + C.b / 2, C.y + C.h / 2 + 5 / u, { an: 'mitte', farbe: 'blass', px: h ? 13 : 15, max: C.b - 1 });
        if (h) z.pfeil([19.1, A.y + A.h + 0.35], [19.1, C.y - 0.4], { px: 3 }); else z.pfeil([A.x + A.b + 0.45, A.y + A.h / 2], [C.x - 0.45, A.y + A.h / 2], { px: 3 });
      },
    };
  },
};
