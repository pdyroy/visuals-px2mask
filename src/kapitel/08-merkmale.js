// Merkmale: gemalte Pixel werden Punkte in einem Raum aus drei Filterantworten, ein kleiner Random Forest zerschneidet ihn in Quader. Alles wird live gelernt
import { zufall, normal, gauss, sobel, wende, male, klemm, spanne, vergleich, fest } from '../rechnen.js';
import { kerne } from '../bild.js';
import { sag } from '../sprache.js';

const NX = 64, NY = 32, N = NX * NY, ZEILE = 12;
const ZELLEN = [{ x: 13, y: 12, r: 8.6, ex: 1.25, w: 0.3 }, { x: 37, y: 19, r: 8.6, ex: 1.2, w: 1.4 }, { x: 55.5, y: 9, r: 6.4, ex: 1.1, w: 2 }];
const NUKLEUS = [[13.5, 12.5, 3.6], [36.5, 19, 3.8], [55.5, 9, 2.8]], TROPFEN = [[25.5, 5, 2.8, 0.4], [54, 25.5, 3.3, 0.42], [14, 27.5, 2.2, 0.4]];
const WAHR = kerne({ b: NX, h: NY, saat: 3, rauschen: 0, liste: ZELLEN }).maske;
/** Körnige Zellen mit dunklem Kern auf gleich hellem Grund, dazu helle Tropfen: Eine Schwelle findet sie nicht */
const BILD = (() => {
  const r = zufall(9), korn = gauss(male(NX, NY, () => normal(r)), 0.55), streu = Math.sqrt(korn.d.reduce((s, v) => s + v * v, 0) / N), weich = (x, y, a, b, q, w) => 1 / (1 + Math.exp((Math.hypot(x - a, y - b) - q) / w));
  const rein = male(NX, NY, (x, y, i) => { let v = 0.46 + (WAHR.d[i] ? 0.02 + 0.16 * korn.d[i] / streu : 0); for (const [a, b, q] of NUKLEUS) { const w = weich(x, y, a, b, q, 0.35); v = v * (1 - w) + 0.24 * w; } for (const [a, b, q, h] of TROPFEN) v += h * weich(x, y, a, b, q, 0.45); return v; });
  return wende(gauss(rein, 0.35), (v) => klemm(v + 0.025 * normal(r), 0, 1));
})();
// Pinselstriche in der Reihenfolge, in der gemalt wird: [Klasse, von x, y, bis x, y]. 1 Zelle, 2 Grund
const GEMALT = (() => {
  const l = [], da = new Set(), striche = [[1, 7, 8, 8, 16], [2, 22, 14, 24, 24], [1, 34, 13, 41, 14], [1, 11, 12, 16, 13], [2, 23, 5, 29, 5], [2, 44, 26, 48, 20], [1, 52, 5, 58, 13], [2, 50, 26, 58, 26], [1, 34, 19, 39, 19], [2, 3, 24, 6, 29], [2, 40, 4, 46, 6], [1, 32, 22, 38, 26], [2, 60, 18, 62, 24], [2, 14, 25, 14, 30]];
  for (const [k, a, b, c, d] of striche) { const n = Math.max(Math.abs(c - a), Math.abs(d - b)), steil = Math.abs(d - b) > Math.abs(c - a); for (let i = 0; i <= n; i++) for (const w of [0, 1]) { const q = (Math.round(b + (d - b) * i / n) + (steil ? 0 : w)) * NX + Math.round(a + (c - a) * i / n) + (steil ? w : 0); if (!da.has(q) && (WAHR.d[q] ? 1 : 2) === k) { da.add(q); l.push([q, k]); } } }
  return l;
})();
/** Was die beste einzelne Schwelle schafft, erst beim ersten Gebrauch gerechnet */
let besteSchwelle = 0; const nurSchwelle = () => (besteSchwelle ||= (() => { let best = 0; for (let t = 0.02; t < 1; t += 0.02) for (const v of [1, -1]) best = Math.max(best, vergleich(wende(BILD, (w) => (v * (w - t) > 0 ? 1 : 0)), WAHR).iou); return best; })());

/* ---------- Der Wald ---------- */
const G = 32, NAMEN = [['Helligkeit', 'Brightness'], ['Kante', 'Edge'], ['Textur', 'Texture']], schon = new Map();
/** Drei Merkmale je Pixel bei Filtergröße s, jedes in G Stufen zwischen kleinstem und größtem Wert */
function merkmale(s) {
  if (schon.has(s)) return schon.get(s);
  const hell = gauss(BILD, s), glatt = gauss(BILD, 0.8), fein = wende(BILD, (v, i) => (v - glatt.d[i]) ** 2);
  const f = [hell, sobel(hell).betrag, wende(gauss(fein, s), Math.sqrt)].map((m) => { const { min, max } = spanne(m); return { min, max, d: Uint8Array.from(m.d, (v) => Math.min(G - 1, Math.floor((v - min) / (max - min) * G))) }; });
  schon.set(s, f); return f;
}
/** Ein Baum: eigene Stichprobe mit Zurücklegen, je Knoten zwei zufällige Merkmale, Schnitt mit dem kleinsten Gini */
function baum(F, proben, saat) {
  const r = zufall(saat * 7 + 1), n = proben.length;
  const bau = (x, tiefe) => {
    let a = 0; for (const e of x) if (e[1] === 1) a++; const b = x.length - a, kl = a > b ? 1 : 2; if (!a || !b || tiefe >= 6) return { kl };
    let best = null; const ohne = Math.floor(r() * 3);
    for (let m = 0; m < 3; m++) {
      if (m === ohne) continue; const za = new Uint16Array(G), zb = new Uint16Array(G), f = F[m].d; for (const [i, k] of x) (k === 1 ? za : zb)[f[i]]++;
      let la = 0, lb = 0, seit = -1;
      for (let q = 0; q < G; q++) { if (!za[q] && !zb[q]) continue; if (seit >= 0) { const nl = la + lb, nr = x.length - nl, gini = nl - (la * la + lb * lb) / nl + nr - ((a - la) ** 2 + (b - lb) ** 2) / nr; if (!best || gini < best.gini - 1e-9) best = { gini, m, t: Math.ceil((seit + q) / 2) }; } seit = q; la += za[q]; lb += zb[q]; }
    }
    if (!best) return { kl }; const f = F[best.m].d, { m, t } = best; return { m, t, l: bau(x.filter((e) => f[e[0]] < t), tiefe + 1), r: bau(x.filter((e) => f[e[0]] >= t), tiefe + 1) };
  };
  return bau(Array.from({ length: n }, () => proben[Math.floor(r() * n)]), 0);
}
let merk = { s: '' };
function rechne(p) {
  const s = `${p.b}|${p.n}|${p.sigma}`; if (merk.s === s) return merk;
  const F = merkmale(p.sigma), proben = GEMALT.slice(0, p.n), [h, e, t] = F.map((f) => f.d), stimmen = new Uint8Array(N), raum = new Uint8Array(G * G * G), baeume = [];
  const fuelle = (q, u, o) => { if (q.kl === undefined) { const o2 = [...o], u2 = [...u]; o2[q.m] = Math.min(o[q.m], q.t); u2[q.m] = Math.max(u[q.m], q.t); fuelle(q.l, u, o2); fuelle(q.r, u2, o); } else if (q.kl === 1) for (let z = u[1]; z < o[1]; z++) for (let y = u[2]; y < o[2]; y++) for (let x = u[0]; x < o[0]; x++) raum[(z * G + y) * G + x]++; };
  for (let b = 0; b < p.b; b++) { const q = baum(F, proben, b + 1); baeume.push(q); fuelle(q, [0, 0, 0], [G, G, G]); }
  for (let i = 0; i < N; i++) stimmen[i] = raum[(e[i] * G + t[i]) * G + h[i]];
  const zelle = wende(WAHR, (_, i) => (2 * stimmen[i] > p.b ? 1 : 0), Uint8Array); return merk = { s, F, proben, stimmen, raum, baeume, zelle, iou: vergleich(zelle, WAHR).iou };
}
/** Weg des ersten Baums für ein Pixel, in Worten */
const regel = (r, i) => { let q = r.baeume[0]; const l = []; while (q.kl === undefined) { const f = r.F[q.m], links = f.d[i] < q.t; l.push(`${sag(...NAMEN[q.m])} ${links ? '<' : '≥'} ${fest(f.min + q.t / G * (f.max - f.min), 2)}`); q = links ? q.l : q.r; } return [l.slice(0, 2).join(', ') + (l.length > 2 ? ', …' : ''), q.kl === 1 ? sag('Zelle', 'cell') : sag('Grund', 'background')]; };
const probe = (p) => ZEILE * NX + Math.round(p.x) - 1;

export default {
  id: 'merkmale', titel: 'Beispiele statt Regeln',
  text: 'Statt eine Regel zu schreiben, malst du Beispiele. Feste Filter machen aus jedem Pixel drei Zahlen, seine *Merkmale*: Helligkeit, Kante und Textur. Damit ist es ein Punkt in einem Raum. Ein **Entscheidungsbaum** zerschneidet diesen Raum mit einfachen Fragen in Quader. Viele zufällig verschiedene Bäume stimmen ab: Das ist ein **Random Forest**.',
  formel: '*P*(Zelle) = [[1|*B*]] Σ *h*_b_(*f*_1_, *f*_2_, *f*_3_)',
  formelText: '*B* Zahl der Bäume; *h*_b_ Stimme von Baum *b*: 1 für Zelle, 0 für Grund; *f* Merkmale des Pixels. Über *P* = 0,5 gilt es als Zelle',
  begriffe: [
    ['Merkmal', 'Antwort eines Filters an einem Pixel. Die Größe σ sagt, wie weit er schaut.'],
    ['Textur', 'Hier: wie stark benachbarte Pixel schwanken, gemittelt über die Filtergröße.'],
    ['Random Forest', 'Jeder Baum lernt an einer Zufallsauswahl der Beispiele. Die Mehrheit gilt.'],
  ],
  grenze: 'Dieser Wald kennt drei Merkmale bei einer Filtergröße, ilastik bietet sechs bei sieben Größen und nimmt 100 Bäume. Die Schnitte passen nur zu Bildern mit gleicher Helligkeit und Vergrößerung. Und er benennt Pixel, er zählt keine Zellen.',
  frage: {
    text: 'Dein Wald färbt zwei berührende Kerne fehlerfrei als Klasse Kern. Gezählt wird trotzdem nur ein Objekt. Warum?',
    antworten: [{ t: 'Der Wald hat zu wenige Bäume für die Grenze' }, { t: 'Er vergibt Klassen je Pixel, keine Nummern je Kern', richtig: true }, { t: 'Es fehlen gemalte Beispiele an der Berührung' }],
    warum: '**Klassen, keine Nummern.** Der Wald sagt zu jedem Pixel, *was* es ist, nicht *welchem* Kern es gehört. Beide Flächen tragen dieselbe Klasse und hängen zusammen, also zählt man eine. Zum Trennen braucht es einen weiteren Schritt, etwa eine Wasserscheide, oder eine eigene Klasse für die Grenze, die man mitmalt.',
  },
  abb: 'Hinten das Bild mit deinen Strichen, vorn die Vorhersage mit wahrem Rand. Rechts jedes gemalte Pixel als Punkt, graue Wände trennen Zelle und Grund.',
  regler: [
    { id: 'n', name: 'Gemalte Pixel', min: 20, max: GEMALT.length, schritt: 1, wert: 60 },
    { id: 'b', name: 'Bäume *B*', min: 1, max: 60, schritt: 1, wert: 25 },
    { id: 'sigma', name: 'Filtergröße σ', min: 0.5, max: 4, schritt: 0.25, wert: 1, einheit: 'px', stellen: 2 },
    { id: 'x', name: 'Prüfpixel, Spalte', min: 1, max: NX, schritt: 1, wert: 13 },
  ],
  werte: (p) => { const r = rechne(p); return [
    { name: sag('Überdeckung IoU', 'Overlap IoU'), wert: fest(r.iou, 2) },
    { name: sag('IoU nur Schwelle', 'IoU threshold only'), wert: fest(nurSchwelle(), 2) },
    { name: sag('Stimmen für Zelle', 'Votes for cell'), wert: `${r.stimmen[probe(p)]} / ${p.b}` },
  ]; },
  rechnung: (p) => { const r = rechne(p), i = probe(p), v = r.stimmen[i], [w, k] = regel(r, i); return [`*P* = ${v} / ${p.b} = ${fest(v / p.b, 2)} ${2 * v > p.b ? `> ${fest(0.5, 1)}: ${sag('Zelle', 'cell')}` : `≤ ${fest(0.5, 1)}: ${sag('Grund', 'background')}`}`, `${sag('Baum 1:', 'Tree 1:')} ${w ? `${w} → ` : ''}${k}`]; },
  aufgabe: { text: 'Die hellen Tropfen gelten als Zelle. Bring die Überdeckung auf mindestens 0,75.', geschafft: (p) => rechne(p).iou >= 0.75, lob: 'Ein paar Striche auf die Tropfen, und der Raum wird neu geschnitten. Beispiele dort, wo der Wald irrt, helfen mehr als viele gleiche.' },
  demo: [
    { text: 'Jedes gemalte Pixel wird ein Punkt im Raum der Merkmale. Ein einzelner Baum schneidet ihn in Quader.', dauer: 6, p: { n: 60, b: 1, sigma: 1, x: 8 } },
    { text: 'Viele Bäume, jeder mit anderer Auswahl der Beispiele, stimmen ab. Aus glatten Schnitten werden Stufen.', dauer: 6, p: { b: 40 }, kamera: { hoehe: 28, drehung: -16 } },
    { text: 'Der Wald irrt bei den Tropfen, die hat er nie gesehen. Also malst du dort weiter.', dauer: 7, p: { n: GEMALT.length }, kamera: { hoehe: 44, drehung: 4 } },
    { text: 'Ein großer Filter sieht mehr Umgebung, aber die Ränder verschwimmen.', dauer: 6, p: { sigma: 4 } },
  ],
  kamera: { hoehe: 34, drehung: -8, breite: 20.4, oben: 7.6 },
  quellen: [
    { titel: 'ilastik: Pixel Classification', url: 'https://github.com/ilastik/ilastik.github.io/blob/master/documentation/pixelclassification/pixelclassification.md' },
    { titel: 'ImageJ: Trainable Weka Segmentation', url: 'https://github.com/imagej/imagej.github.io/blob/main/_pages/plugins/tws/index.md' },
    { titel: 'Breiman 2001: Random Forests', url: 'https://www.stat.berkeley.edu/~breiman/randomforest2001.pdf' },
  ],
  en: {
    titel: 'Examples, not rules',
    text: 'Instead of writing a rule you paint examples. Fixed filters turn every pixel into three numbers, its *features*: brightness, edge and texture. That makes it a point in a space. A **decision tree** cuts this space into boxes with simple questions. Many randomly different trees take a vote: this is a **random forest**.',
    formel: '*P*(cell) = [[1|*B*]] Σ *h*_b_(*f*_1_, *f*_2_, *f*_3_)',
    formelText: '*B* number of trees; *h*_b_ vote of tree *b*: 1 for cell, 0 for background; *f* features of the pixel. Above *P* = 0.5 it counts as cell',
    begriffe: [
      ['Feature', 'Response of a filter at one pixel. The size σ says how far it looks.'],
      ['Texture', 'Here: how much neighbouring pixels vary, averaged over the filter size.'],
      ['Random forest', 'Each tree learns from a random selection of the examples. The majority counts.'],
    ],
    grenze: 'This forest knows three features at one filter size, ilastik offers six at seven sizes and uses 100 trees. The cuts only fit images with the same brightness and magnification. And it names pixels, it does not count cells.',
    frage: {
      text: 'Your forest colours two touching nuclei as class nucleus without error. Yet only one object is counted. Why?',
      antworten: ['The forest has too few trees to see the border', 'It gives classes per pixel, not numbers per nucleus', 'Painted examples are missing where they touch'],
      warum: '**Classes, not numbers.** For every pixel the forest says *what* it is, not *which* nucleus it belongs to. Both areas carry the same class and are connected, so you count one. To separate them you need another step, such as a watershed, or a class of its own for the border that you paint as well.',
    },
    abb: 'At the back the image with your strokes, in front the prediction with the true outline. Right: painted pixels as points, grey walls split cell and ground.',
    regler: { n: { name: 'Painted pixels' }, b: { name: 'Trees *B*' }, sigma: { name: 'Filter size σ' }, x: { name: 'Test pixel, column' } },
    aufgabe: { text: 'The bright droplets count as cells. Bring the overlap to at least 0.75.', lob: 'A few strokes on the droplets, and the space is cut anew. Examples where the forest is wrong help more than many similar ones.' },
    demo: [
      'Every painted pixel becomes a point in feature space. A single tree cuts it into boxes.',
      'Many trees, each with a different selection of examples, take a vote. Smooth cuts turn into steps.',
      'The forest is wrong about the droplets, it has never seen them. So you paint there next.',
      'A large filter sees more of the surroundings, but the edges blur.',
    ],
  },
  szene(k, p) {
    const F = 8.8 / NX, XB = -5.3, ZH = -3.7, ZV = 1.3, B = 7.9, H = 5, T = 7, X0 = 1.35, Z0 = 2.9, Y0 = 0.05, { THREE } = k.t;
    const bildtafel = (z) => { const g = k.zeige(k.m.tafel(NX * F, NY * F, { nx: NX, ny: NY, dicke: 0.1 })); g.rotation.x = -Math.PI / 2; g.position.set(XB, 0.06, z); return g; }, oben = bildtafel(ZH), unten = bildtafel(ZV);
    const auf = (z, x, y, h = 0.16) => [XB + (x + 0.5 - NX / 2) * F, h, z + (y + 0.5 - NY / 2) * F];
    const rand = []; for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const v = WAHR.d[y * NX + x]; if (x < NX - 1 && WAHR.d[y * NX + x + 1] !== v) rand.push([auf(ZV, x + 0.5, y - 0.5), auf(ZV, x + 0.5, y + 0.5)]); if (y < NY - 1 && WAHR.d[(y + 1) * NX + x] !== v) rand.push([auf(ZV, x - 0.5, y + 0.5), auf(ZV, x + 0.5, y + 0.5)]); }
    k.zeige(k.t.striche(rand, { px: 2, hand: 0 }));
    // Raum der Merkmale: Helligkeit nach rechts, Kante nach hinten, Textur nach oben
    const im = (h, e, t) => [X0 + h / G * B, Y0 + t / G * H, Z0 - e / G * T], kasten = k.zeige(k.t.quader(B, H, T, { glas: true, px: 1.2, alpha: 0.1 })); kasten.position.set(X0 + B / 2, Y0 + H / 2, Z0 - T / 2);
    // Gitter am Boden: Ohne es kippt der Kasten im Auge, und oben und hinten sind nicht zu unterscheiden
    k.zeige(k.t.striche([0, 1, 2, 3, 4].flatMap((q) => [[im(0, q * G / 4, 0), im(G, q * G / 4, 0)], [im(q * G / 4, 0, 0), im(q * G / 4, G, 0)]]), { px: 1, hand: 0, alpha: 0.35 }));
    for (const [von, bis, i, dx, dy] of [[[0, 0, 0], [G * 1.06, 0, 0], 0, -24, 22], [[0, 0, 0], [0, G * 1.08, 0], 1, -14, -18], [[G, 0, 0], [G, 0, G * 1.1], 2, 14, -18]]) { k.zeige(k.t.pfeil(im(...von), im(...bis), { px: 2.4 })); k.schild(sag(...NAMEN[i]), im(...bis), { dx, dy, linie: false }); }
    // Wände zwischen den Bereichen, in denen die Mehrheit für Zelle oder für Grund stimmt, in Zeilen zusammengefasst
    const MAX = 9000, geo = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(MAX * 12), 3), idx = new Uint32Array(MAX * 6); for (let i = 0; i < MAX; i++) idx.set([0, 1, 2, 0, 2, 3].map((v) => i * 4 + v), i * 6);
    geo.setAttribute('position', pos); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(MAX * 8).fill(0.5), 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const koerper = k.zeige(k.f.blatt(1, 1, 1, { marke: 0, alpha: 0.85 })); koerper.geometry.dispose(); koerper.geometry = geo; koerper.frustumCulled = false;
    const kanten = k.zeige(k.t.striche(Array.from({ length: 5000 }, () => [[0, 0, 0], [0, 0, 0]]), { px: 1.4, hand: 0, alpha: 0.7 }));
    // Eine Kugel je gemaltem Pixel in der Farbe seiner Klasse, die letzte ist das Prüfpixel
    const wolke = k.zeige(new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 14, 10), new THREE.MeshLambertMaterial(), GEMALT.length + 1)), lage = new THREE.Matrix4(), ton = [1, 2, 5].map((m) => { const q = k.f.blatt(1, 1, 1, { marke: m }), c = q.material.uniforms.uHell.value.clone(); q.geometry.dispose(); q.material.dispose(); return c; });
    wolke.frustumCulled = false; const kugel = (i, o, t, gr) => { wolke.setMatrixAt(i, lage.makeScale(gr, gr, gr).setPosition(...o)); wolke.setColorAt(i, ton[t]); };
    const ziel = k.zeige(k.f.faden(Array.from({ length: 5 }, () => [0, 0, 0]), { marke: 'frage', px: 3.4 })), hin = k.zeige(k.f.faden(Array.from({ length: 21 }, (_, i) => [i, 0, 0]), { marke: 'frage', px: 2.8, fluss: 4 })), lot = k.zeige(k.f.faden([[0, 0, 0], [0, 1, 0]], { marke: 'frage', px: 2 }));
    k.schild(sag('Gemalt', 'Painted'), auf(ZH, 3, 0), { dx: 4, dy: -28, handy: false }); k.schild(sag('Vorhersage', 'Prediction'), auf(ZV, 6, -2.6), { dx: 0, dy: 0, linie: false, handy: false });
    k.griff('x', () => auf(ZV, p.x - 1, ZEILE + 7), { richtung: [1, 0, 0], proEinheit: 1 / F });
    const SPRUNG = [1, G * G, G], trenne = (voll) => {
      let n = 0; const strecken = [], a = [0, 0, 0], ecke = (u, v, w, i, j, l) => { a[u] = i; a[v] = j; a[w] = l; return im(...a); };
      // Flächen quer zu u, zusammengefasst in Läufen entlang w; danach die Kanten entlang w
      for (const [u, v, w] of [[0, 1, 2], [1, 2, 0], [2, 1, 0]]) for (let i = 1; i < G; i++) for (let j = 0; j < G; j++) for (let l = 0, seit = -1, o = i * SPRUNG[u] + j * SPRUNG[v]; l <= G; l++, o += SPRUNG[w]) {
        if (l < G && voll[o] !== voll[o - SPRUNG[u]]) { if (seit < 0) seit = l; } else if (seit >= 0) { if (n < MAX) { pos.array.set([...ecke(u, v, w, i, j, seit), ...ecke(u, v, w, i, j + 1, seit), ...ecke(u, v, w, i, j + 1, l), ...ecke(u, v, w, i, j, l)], n * 12); n++; } seit = -1; }
      }
      for (const [u, v, w] of [[0, 1, 2], [1, 2, 0], [0, 2, 1]]) for (let i = 1; i < G; i++) for (let j = 1; j < G; j++) for (let l = 0, seit = -1, o = i * SPRUNG[u] + j * SPRUNG[v]; l <= G; l++, o += SPRUNG[w]) {
        let da = false; if (l < G) { const c = voll[o - SPRUNG[u] - SPRUNG[v]], f = voll[o], sum = c + f + voll[o - SPRUNG[v]] + voll[o - SPRUNG[u]]; da = sum === 1 || sum === 3 || (sum === 2 && c === f); }
        if (da) { if (seit < 0) seit = l; } else if (seit >= 0) { if (strecken.length < 5000) strecken.push([ecke(u, v, w, i, j, seit), ecke(u, v, w, i, j, l)]); seit = -1; }
      }
      pos.needsUpdate = true; geo.setDrawRange(0, n * 6); kanten.setze(strecken);
    };
    let letzte = '';
    return {
      neu() {
        const r = rechne(p), [h, e, t] = r.F.map((f) => f.d), platz = (i) => im(h[i] + 0.5, e[i] + 0.5, t[i] + 0.5);
        if (letzte !== r.s) {
          letzte = r.s; const l = new Uint8Array(N); r.proben.forEach(([i, kl]) => { l[i] = kl; }); oben.marken(BILD, { b: NX, h: NY, d: l }, { deck: 1, rand: false }); unten.marken(BILD, r.zelle, { deck: 0.72, rand: false });
          trenne(r.raum.map((v) => (2 * v > p.b ? 1 : 0)));
          GEMALT.forEach(([i, kl], j) => kugel(j, platz(i), kl - 1, j < p.n ? 1 : 0));
        }
        const i = probe(p), x = i % NX, c = platz(i); kugel(GEMALT.length, c, 2, 1.9); wolke.instanceMatrix.needsUpdate = wolke.instanceColor.needsUpdate = true; lot.setze([c, [c[0], Y0, c[2]]]);
        ziel.setze([[-1, -1], [2, -1], [2, 2], [-1, 2], [-1, -1]].map(([u, v]) => auf(ZV, x + u - 0.5, ZEILE + v - 0.5, 0.2)));
        const a = auf(ZV, x, ZEILE, 0.25), m = [(a[0] + c[0]) / 2, 8, (a[2] + c[2]) / 2]; hin.setze(Array.from({ length: 21 }, (_, q) => { const f = q / 20; return a.map((v, w) => v * (1 - f) ** 2 + 2 * m[w] * f * (1 - f) + c[w] * f * f); }));
      },
    };
  },
};
