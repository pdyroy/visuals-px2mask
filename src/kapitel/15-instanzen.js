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
  abb: 'Jeder Punkt ist ein Pixel und folgt den Pfeilen des Netzes. Säulen zählen, wie viele an einer Stelle liegen. Zwei Bahnen: Nachbarn mit zwei Zielen.',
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
    { text: 'Jedes Pixel der Maske bekommt vom Netz einen Pfeil. An der Grenze zeigen Nachbarn in verschiedene Richtungen.', dauer: 6, p: { art: 'fluss', s: 0, d: 13 }, kamera: { hoehe: 44, drehung: 0 } },
    { text: 'Schritt für Schritt wandern die Pixel zur Mitte und stapeln sich. Jeder Haufen ist ein Kern.', dauer: 7, p: { s: 20 }, kamera: { hoehe: 26, drehung: -14 } },
    { text: 'Strahlen: von der Mitte 32 Abstände bis zum Rand. Das passt gut zu runden Kernen.', dauer: 6, p: { art: 'stern' }, kamera: { hoehe: 40, drehung: -6 } },
    { text: 'Ein Kasten braucht nur vier Zahlen. In seinen Ecken liegt Hintergrund, erst die Maske darin gibt die Form.', dauer: 7, p: { art: 'kasten', d: 11 }, kamera: { hoehe: 34, drehung: 10 } },
  ],
  kamera: { hoehe: 36, drehung: -8, breite: 20.4, oben: 4 },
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
    abb: 'Each dot is a pixel and follows the arrows of the network. Columns count how many lie in one place. Two tracks: neighbours with two targets.',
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
    const F = 0.262, B = NX * F, T = NY * F, Z = -1.3, PUNKTE = 1000, X = (x) => (x + 0.5) * F - B / 2, Y = (y) => Z + (y + 0.5) * F - T / 2;
    const boden = k.zeige(k.m.tafel(B, T, { nx: NX, ny: NY, dicke: 0.1, px: 1.8 })); boden.rotation.x = -Math.PI / 2; boden.position.set(0, 0.06, Z);
    const O = 0.14, pfeile = k.zeige(k.t.striche(Array.from({ length: 900 }, () => [[0, -9, 0], [0, -9, 0]]), { px: 1.5, hand: 0 }));
    const punkte = k.zeige(k.f.punkte(PUNKTE, { px: k.handy ? 4.5 : 8 })), wege = [0, 1].map(() => k.zeige(k.f.faden(Array.from({ length: SMAX + 1 }, (_, i) => [i, 0, 0]), { marke: 'frage', px: 4 })));
    // Wo viele Pixel im selben Feld ankommen, steht statt der Punkte eine Säule: Höhe gleich Zahl der Pixel
    const HOCH = 0.021, VIEL = 6, turm = k.zeige(k.m.saeulen(NX, NY, { b: B, t: T, luecke: -1.1 })); turm.position.set(0, O - 0.02, Z); let spitze = 0.4;
    const N8 = [1, 2, 3, 4, 5, 6, 7, 8], linien = (menge, px) => N8.map((n) => k.zeige(k.f.faeden(Array.from({ length: menge }, () => [[0, 0, 0], [1, 0, 0]]), { marke: FARBE[n], px }))), strahlen = linien(STRAHLEN, 1.6), umrisse = linien(STRAHLEN, 3.2), kaesten = linien(4, 4);
    const zeile = k.schild('', () => { const f = rechne(p).formen[3]; return f ? [X(f.m[0]), p.art === 'fluss' ? spitze : 0.3, Y(p.art === 'kasten' ? f.y0 - 0.5 : f.m[1])] : [0, 0, 0]; }, { dx: 10, dy: -62 });
    const grenze = k.schild(sag('zwei Nachbarn', 'two neighbours'), () => { const g = lauf(stand(p).d), [a] = g.paar; return a < 0 ? [0, 0, Z] : [X(g.bahn[0][2 * a] + 0.5), 0.3, Y(ZEILE)]; }, { dx: 0, dy: -130 });
    k.griff('d', () => [X(35.5 + stand(p).d / 2), 0.2, Y(29)], { richtung: [1, 0, 0], proEinheit: 2 / F });
    // Das Bild ist immer dunkel, deshalb bleiben die Farben auf der dunklen Seite dieselben. Leuchtend würden sie sich dort zu Weiß addieren
    for (const m of [punkte, ...wege, ...strahlen, ...umrisse, ...kaesten]) m.material.uniforms.uDunkel = { value: 0 };
    let zeit = p.s, gemalt = null;
    /** Punkte an ihren Ort zwischen zwei Schritten setzen und zählen, wie viele in jedem Feld liegen */
    const male = () => {
      gemalt = zeit; const da = p.art === 'fluss'; punkte.visible = turm.visible = da; if (!da) return;
      const g = lauf(stand(p).d), s = klemm(zeit, 0, SMAX), a = g.bahn[Math.floor(s)], b = g.bahn[Math.min(SMAX, Math.floor(s) + 1)], t = s - Math.floor(s), n = g.start.length, voll = new Uint16Array(NN), wem = new Uint8Array(NN), feld = new Int32Array(n), ort = new Float32Array(2 * n);
      for (let i = 0; i < n; i++) { const x = ort[2 * i] = a[2 * i] + (b[2 * i] - a[2 * i]) * t, y = ort[2 * i + 1] = a[2 * i + 1] + (b[2 * i + 1] - a[2 * i + 1]) * t, q = feld[i] = Math.round(y) * NX + Math.round(x); voll[q]++; wem[q] ||= g.marken.d[g.start[i]]; }
      for (let i = 0; i < PUNKTE; i++) if (i < n && voll[feld[i]] < VIEL) punkte.setze(i, X(ort[2 * i]), O + 0.08, Y(ort[2 * i + 1]), { marke: FARBE[g.marken.d[g.start[i]]] }); else punkte.setze(i, 0, -50, 0, { a: 0 });
      punkte.fertig(); turm.setze((x, y, i) => (voll[i] < VIEL ? { weg: true } : { h: voll[i] * HOCH, marke: FARBE[wem[i]] || 0, grau: 0.85, deck: 0.95 }));
      spitze = 0.4; voll.forEach((v, i) => { if (wem[i] === 3 && v >= VIEL) spitze = Math.max(spitze, O + v * HOCH); });
    };
    return {
      neu(_, id) {
        const q = rechne(p), g = q.g, s = q.s, fluss = p.art === 'fluss', farbig = wende(q.marken, (n) => FARBE[n], Uint8Array);
        if (s > 0) boden.marken(g.z.bild, farbig, { deck: fluss ? 0 : 0.35, rand: fluss }); else boden.grau(g.z.bild);
        pfeile.visible = fluss; if (fluss) { const l = []; for (const i of g.start) { const x = i % NX, y = Math.floor(i / NX); if (x % 2 || y % 2) continue; const a = g.u[i], b = g.v[i], e = [x + 1.5 * a, y + 1.5 * b]; l.push([[X(x), O, Y(y)], [X(e[0]), O, Y(e[1])]]); for (const w of [1, -1]) l.push([[X(e[0]), O, Y(e[1])], [X(e[0] - 0.55 * a + w * 0.35 * b), O, Y(e[1] - 0.55 * b - w * 0.35 * a)]]); } pfeile.setze(l.slice(0, 900)); }
        wege.forEach((f, j) => { const i = g.paar[j]; f.visible = fluss && i >= 0; if (f.visible) f.setze(g.bahn.map((b) => [X(b[2 * i]), O + 0.16, Y(b[2 * i + 1])])); });
        N8.forEach((n, j) => {
          const f = q.formen[n], stern = !!f && p.art === 'stern', kasten = !!f && p.art === 'kasten'; strahlen[j].visible = umrisse[j].visible = stern; kaesten[j].visible = kasten;
          if (stern) { const e = ecken(f).map(([x, y]) => [X(x), 0.2, Y(y)]), m = [X(f.m[0]), 0.2, Y(f.m[1])]; strahlen[j].setze(e.map((v) => [m, v])); umrisse[j].setze(e.map((v, i) => [v, e[(i + 1) % STRAHLEN]])); }
          if (kasten) { const r = [[f.x0, f.y0], [f.x1, f.y0], [f.x1, f.y1], [f.x0, f.y1]].map(([x, y]) => [X(x), 0.2, Y(y)]); kaesten[j].setze(r.map((v, i) => [v, r[(i + 1) % 4]])); }
        });
        const f3 = q.formen[3]; zeile.sichtbar = !!f3; zeile.text = fluss ? sag(`${f3?.flaeche} Pixel`, `${f3?.flaeche} pixels`) : p.art === 'stern' ? sag('32 Abstände', '32 distances') : sag('4 Zahlen', '4 numbers'); grenze.sichtbar = fluss && g.paar[0] >= 0 && g.start[g.paar[1]] - g.start[g.paar[0]] === 1; // nur solange sich die beiden Pixel wirklich berühren
        if (id === null) zeit = p.s; if (id !== 's') male();
      },
      bild(t, dt) { const ziel = klemm(p.s, 0, SMAX); if (Math.abs(ziel - zeit) > 0.01) zeit += (ziel - zeit) * (1 - Math.exp(-dt * 5)); else zeit = ziel; if (zeit !== gemalt) male(); },
    };
  },
};
