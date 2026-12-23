// Wasserscheide: Abstand zum Rand, umgedreht, wird zum Gelände. Wasser steigt aus den Quellen, wo zwei Seen sich treffen, steht ein Damm
import { male, distanz, gipfel, wasserscheide, leer, wende, fest, klemm } from '../rechnen.js';
import { sag } from '../sprache.js';

const NX = 48, NY = 30, R = 10, MITTE = 15, VOLL = 11;
// Verrauschte Maske: gewellter Rand und je drei Löcher von einem Pixel, fest gewählt, damit das Bild immer gleich bleibt
const WELLE = [[0.035, 5, 1.1, 0.028, 8, 4], [0.03, 5, 3.9, 0.035, 8, 0.6]], LOCH = [[[5, 0], [-6, 4], [-5, -3]], [[-5, -2], [3, -6], [6, 4]]];
const drin = (u, v, i, rauschen) => { if (!rauschen) return Math.hypot(u, v) <= R; const w = Math.atan2(v, u), [a, m, f, b, n, g] = WELLE[i]; return Math.hypot(u, v) <= R * (1 + a * Math.sin(m * w + f) + b * Math.sin(n * w + g)); };
let form = { s: '' }, merk = { s: '' };
/** Maske und Gelände: Sie hängen nur an Abstand und Maske, nicht an der Mindesttiefe */
function gelaendeform(p) {
  const s = `${p.d}|${p.maske}`; if (form.s === s) return form;
  const x0 = NX / 2 - 0.5, rauschen = p.maske === 'rauschen', mitten = [x0 - p.d / 2, x0 + p.d / 2].map((m) => (rauschen ? Math.round(m) : m));
  const maske = male(NX, NY, (x, y) => (mitten.some((m, i) => drin(x - m, y - MITTE, i, rauschen)) && !(rauschen && mitten.some((m, i) => LOCH[i].some(([u, v]) => x - m === u && y - MITTE === v))) ? 1 : 0), Uint8Array);
  const D = distanz(maske); return form = { s, maske, mitten, L: wende(D, (v) => VOLL - v), alle: gipfel(D, maske) };
}
/** Dazu Quellen und Gebiete; der Wasserstand ändert daran nichts */
function rechne(p) {
  const s = `${p.d}|${p.h}|${p.maske}`; if (merk.s === s) return merk;
  const { maske, mitten, L, alle } = gelaendeform(p), quellen = alle.filter((q) => q.prominenz >= p.h && q.prominenz > 0.01).sort((a, b) => a.x - b.x || a.y - b.y);
  const start = leer(NX, NY, Int32Array); quellen.forEach((q, i) => { start.d[q.y * NX + q.x] = i + 1; });
  const w = wasserscheide(L, start, maske), damm = male(NX, NY, (x, y, i) => { const m = w.marken.d[i]; return m && [[1, 0], [0, 1]].some(([u, v]) => { const n = x + u < NX && y + v < NY ? w.marken.d[(y + v) * NX + x + u] : 0; return n && n !== m; }) ? 1 : 0; }, Uint8Array);
  let flaeche = 0; for (const v of maske.d) flaeche += v;
  return merk = { s, maske, L, quellen, tiefe: alle.map((q) => q.prominenz).sort((a, b) => b - a)[1] ?? 0, gebiet: w.marken, pegel: w.pegel, damm, flaeche, mitten };
}
const pegelstand = (p) => p.stand / 100 * VOLL;
const nass = (p) => { const g = rechne(p), s = pegelstand(p); let n = 0; for (const v of g.pegel) if (v <= s) n++; return n / g.flaeche; };
/** Mehr als acht Quellen gibt es nur bei der verrauschten Maske. Nummer 9 und 10 bekommen eigenes Papier, sonst sähe 9 aus wie 1 */
const ton = (m) => (m <= 8 ? m : m === 9 ? '#8a1f6a' : '#d9b48a');
let lager = {};
/** Das Gelände ändert sich nur mit der Maske. Es liegt fertig gezeichnet bereit, denn die Schatten der Schichten kosten viel Zeit */
function gelaende(z, L, o) {
  const s = [z.u, z.dpr, z.B, ...Object.values(o)].join('|');
  if (lager.L !== L || lager.s !== s) {
    const c = lager.c ?? document.createElement('canvas'), g = z.g; c.width = z.B * z.u * z.dpr; c.height = z.H * z.u * z.dpr;
    z.g = c.getContext('2d'); z.g.setTransform(z.dpr, 0, 0, z.dpr, 0, 0);
    try { lager = { L, s, c, f: z.schichten(L, { ...o, ton: (t) => 0.2 + 0.74 * t }) }; } finally { z.g = g; }
  }
  z.g.drawImage(lager.c, 0, 0, z.B * z.u, z.H * z.u); return lager.f;
}
const FORMEL = (d) => (d >= 2 * R ? R : R - Math.sqrt(R * R - d * d / 4));

export default {
  id: 'wasserscheide', titel: 'Die Wasserscheide',
  text: 'Zwei Kerne berühren sich, die Maske zeigt nur einen Fleck. Man misst für jedes Pixel den Abstand zum Rand und dreht das Ergebnis um: Jede Zelle wird zur *Mulde*. Dann steigt Wasser aus Quellen am Grund. Wo zwei Seen sich treffen, wächst ein Damm, meist an der Einschnürung. Jede Quelle ergibt genau ein Gebiet.',
  formel: '*D*(*p*) = min |*p* − *q*|    *t* = *r* − √(*r*² − *d*² / 4)',
  formelText: '*D* Abstand von Pixel *p* zum nächsten Hintergrund *q*; *t* Tiefe der Mulden am Sattel für zwei Kreise mit Radius *r* und Mittenabstand *d*, im Pixelraster weniger',
  begriffe: [
    ['Quelle', 'Startpunkt mit einer Nummer, auch Marker genannt. Jede Quelle wird ein Objekt.'],
    ['Mindesttiefe', 'Eine Mulde bekommt nur dann eine Quelle, wenn sie mindestens *h* tief ist.'],
    ['Übersegmentierung', 'Raue Ränder und Rauschen graben viele Mulden: eine Zelle zerfällt.'],
  ],
  grenze: 'Der Damm folgt nur der Form der Maske, er ist keine gemessene Membran. Lange oder verzweigte Zellen haben mehrere Mulden und zerfallen, stark überlappende haben nur eine und verschmelzen.',
  frage: {
    text: 'Im Bild liegen 10 Zellen, du startest die Wasserscheide aber mit 12 Quellen. Wie viele Gebiete kommen heraus?',
    antworten: [{ t: '10, überzählige Seen fließen zusammen' }, { t: '12, je Quelle eines', richtig: true }, { t: 'Das hängt von der Tiefe der Mulden ab' }],
    warum: '**12, je Quelle eines.** Die Wasserscheide teilt nur auf, sie zählt nicht. Die Zahl der Zellen steckt schon in den Quellen. Die Tiefe der Mulden spielt vorher eine Rolle, wenn man entscheidet, welche Mulde eine Quelle bekommt. Falsche Quellen geben falsche Zellen, egal wie sauber die Linien aussehen.',
  },
  abb: 'Oben das Gelände als Schichten aus Papier, darunter der Schnitt durch beide Zellen. Radius 10 Pixel. Zieh am Wasser und an der Maske.',
  regler: [
    { id: 'd', name: 'Mittenabstand *d*', min: 4, max: 24, schritt: 1, wert: 16, einheit: 'px' },
    { id: 'stand', name: 'Wasserstand', min: 0, max: 100, schritt: 1, wert: 62, einheit: '%' },
    { id: 'h', name: 'Mindesttiefe *h*', min: 0, max: 5, schritt: 0.1, wert: 0.2, einheit: 'px', stellen: 1 },
    { id: 'maske', name: 'Maske', art: 'wahl', wahl: [['sauber', 'sauber'], ['rauschen', 'verrauscht']], wert: 'sauber' },
  ],
  werte: (p) => { const g = rechne(p); return [
    { name: sag('Quellen', 'Sources'), wert: String(g.quellen.length) },
    { name: sag('Tiefe der 2. Mulde', 'Second basin depth'), wert: Number.isFinite(g.tiefe) ? `${fest(g.tiefe, 1)} px` : sag('getrennt', 'separate') },
    { name: sag('Überflutet', 'Flooded'), wert: `${fest(100 * nass(p), 0)} %` },
  ]; },
  rechnung: (p) => { const m = rechne(p).tiefe; return [
    p.d >= 2 * R ? sag('*d* ≥ 2*r*: Die Kreise überlappen nicht mehr', '*d* ≥ 2*r*: the circles no longer overlap') : `*t* = 10 − √(100 − ${fest(p.d * p.d / 4, p.d % 2 ? 2 : 0)}) = ${fest(FORMEL(p.d), 1)} px`,
    !m ? sag('Im Pixelraster gibt es keine zweite Mulde: eine Quelle', 'On the pixel grid there is no second basin: one source') : Number.isFinite(m) ? `${sag('Im Pixelraster, zweite Mulde:', 'On the pixel grid, second basin:')} ${fest(m, 1)} px ${m >= p.h ? '≥' : '<'} *h* = ${fest(p.h, 1)} px` : sag('Zwei getrennte Flecken, jeder hat mindestens eine Quelle', 'Two separate blobs, each has at least one source'),
  ]; },
  aufgabe: { text: 'Nimm die verrauschte Maske, finde ein *h*, das genau zwei Gebiete liefert, und fülle bis 100 %.', geschafft: (p) => p.maske === 'rauschen' && p.stand >= 99 && p.d < 2 * R && rechne(p).quellen.length === 2, lob: 'Zwei Zellen, zwei Gebiete. Bei zu kleinem *h* zerfallen sie, bei zu großem verschmelzen sie. Einen Wert für alle Bilder gibt es nicht.' },
  demo: [
    { text: 'Der Abstand zum Rand, umgedreht: Jede Zelle wird zur Mulde. Am tiefsten Punkt sitzt die Quelle.', dauer: 6, p: { d: 16, stand: 0, h: 1, maske: 'sauber' } },
    { text: 'Das Wasser steigt. Jeder See trägt die Farbe seiner Quelle. Am Sattel treffen sie sich, dort steht der Damm.', dauer: 8, p: { stand: 100 } },
    { text: 'Rücken die Zellen zusammen, wird der Sattel flach. Irgendwann ist die zweite Mulde zu flach für eine Quelle.', dauer: 7, p: { d: 6 } },
    { text: 'Rauschen macht Löcher und einen welligen Rand. Ohne Mindesttiefe bekommt jede kleine Mulde eine Quelle.', dauer: 7, p: { d: 16, maske: 'rauschen', h: 0 } },
  ],
  quellen: [
    { titel: 'Vincent & Soille 1991: Watersheds in digital spaces', url: 'https://doi.org/10.1109/34.87344' },
    { titel: 'ImageJ: Watershed Separation', url: 'https://imagej.net/imaging/watershed' },
    { titel: 'scikit-image: watershed (Quelltext)', url: 'https://github.com/scikit-image/scikit-image/blob/v0.26.0/src/skimage/segmentation/_watershed.py' },
  ],
  en: {
    titel: 'The watershed',
    text: 'Two nuclei touch, and the mask shows a single blob. For each pixel you measure the distance to the edge and turn the result upside down: every cell becomes a *basin*. Then water rises from sources at the bottom. Where two lakes meet a dam grows, mostly at the constriction. Each source gives exactly one region.',
    formelText: '*D* distance from pixel *p* to the nearest background *q*; *t* basin depth at the saddle for two circles of radius *r*, centres *d* apart, less on the pixel grid',
    begriffe: [
      ['Source', 'Numbered starting point, also called marker or seed. Each source becomes one object.'],
      ['Minimum depth', 'A basin only gets a source if it is at least *h* deep.'],
      ['Over-segmentation', 'Rough edges and noise dig many basins: one cell falls apart.'],
    ],
    grenze: 'The dam only follows the shape of the mask, it is not a measured membrane. Long or branched cells have several basins and fall apart, strongly overlapping ones have only one and merge.',
    frage: {
      text: 'There are 10 cells in the image, but you start the watershed with 12 sources. How many regions do you get?',
      antworten: ['10, surplus lakes run together', '12, one for each source', 'That depends on the depth of the basins'],
      warum: '**12, one for each source.** The watershed only divides, it does not count. The number of cells is already in the sources. Depth matters earlier, when you decide which basin gets a source. Wrong sources give wrong cells, no matter how clean the lines look.',
    },
    abb: 'Top, the terrain as layers of paper, below it the section through both cells. Radius 10 pixels. Drag the water and the mask.',
    regler: { d: { name: 'Centre distance *d*' }, stand: { name: 'Water level' }, h: { name: 'Minimum depth *h*' }, maske: { name: 'Mask', wahl: { sauber: 'clean', rauschen: 'noisy' } } },
    aufgabe: { text: 'Take the noisy mask, find an *h* that gives exactly two regions, and fill to 100 %.', lob: 'Two cells, two regions. If *h* is too small they fall apart, if it is too large they merge. There is no single value for all images.' },
    demo: [
      'The distance to the edge, upside down: every cell becomes a basin. The source sits at the deepest point.',
      'The water rises. Each lake has the colour of its source. They meet at the saddle, and there stands the dam.',
      'As the cells move together the saddle gets shallow. At some point the second basin is too shallow for a source.',
      'Noise leaves holes and a wavy edge. Without a minimum depth every small basin gets a source.',
    ],
  },
  szene(k, p) {
    return {
      male(z) {
        const g = rechne(p), s = pegelstand(p), h = z.hoch, eng = !h && z.u < 20, naß = wende(g.gebiet, (m, i) => (m && g.pegel[i] <= s && !g.damm.d[i] ? m : 0), Int32Array), damm = wende(g.damm, (v, i) => (v && g.pegel[i] <= s ? 1 : 0), Uint8Array);
        const b = h ? 19 : 19.4, x0 = 0.6, f = gelaende(z, g.L, { x: x0, y: 1.3, b, stufen: 9, von: 0, bis: VOLL, titel: sag('Gelände von oben, Schichten je 1,2 Pixel', 'Terrain from above, layers of 1.2 pixels') });
        z.marken(f, naß, { farbe: ton, hebung: 0.05, deck: 0.94 }); z.marken(f, damm, { farbe: 'tinte', hebung: 0.05 }); g.quellen.forEach((q, i) => z.kreis(...f.mitte(q.x, q.y), 0.26, { farbe: ton(i + 1), rand: 'papier', px: 2.5 }));
        // Schnitt durch die Mitte beider Zellen, genau unter dem Gelände
        const y1 = f.y + f.h + 1.3, hoehe = h ? 3.5 : 5, boden = y1 + hoehe, H = (v) => boden - 0.25 - (hoehe - 0.7) * v / VOLL, wert = (x) => g.L.d[MITTE * NX + x], X = (x) => f.x + x * f.s;
        const [, ly] = f.mitte(0, MITTE); z.linie([[f.x - 0.4, ly], [f.x + f.b + 0.4, ly]], { farbe: 'tinte', px: 2, strich: true, saum: 'papier' });
        z.rechteck(f.x - 0.18, y1, f.b + 0.36, hoehe); z.text(sag('Schnitt entlang der Linie', 'Section along the line'), f.x - 0.18, y1 - 0.28, { gewicht: 700 });
        for (let x = 0; x < NX; x++) { const m = naß.d[MITTE * NX + x], d = damm.d[MITTE * NX + x]; if (m) z.rechteck(X(x), H(s), f.s + 0.02, H(wert(x)) - H(s), { farbe: ton(m), hebung: 0 }); if (d) z.rechteck(X(x), H(Math.min(VOLL, s + 1)), f.s, H(wert(x)) - H(Math.min(VOLL, s + 1)), { farbe: 'tinte', hebung: 0 }); }
        z.stueck([[f.x, boden], ...Array.from({ length: NX }, (_, x) => [[X(x), H(wert(x))], [X(x + 1), H(wert(x))]]).flat(), [f.x + f.b, boden]], { farbe: '#8d9691', hebung: 0 });
        z.linie([[f.x, H(s)], [f.x + f.b, H(s)]], { farbe: 'tinte', px: 1.5, strich: true });
        if (p.maske === 'sauber' && p.d < 2 * R && g.tiefe > 0) z.schild(sag('Sattel', 'Saddle'), X(NX / 2) + 0.4 + 36 / z.u, y1 + 0.15 + 13 / z.u, { zu: [X(NX / 2), H(wert(NX / 2 - 1))] });
        k.griff('stand', f.x + f.b - 0.9, H(s), { richtung: 'y', proEinheit: -100 / (hoehe - 0.7) });
        // Eingang und Ergebnis
        const e = z.druck(g.maske, h ? { x: 0.6, y: boden + 1.1, b: 7, titel: sag('Maske', 'Mask') } : { x: 21.4, y: 1.3, b: 8, titel: sag('Maske', 'Mask') });
        const a = z.leer(NX, NY, h ? { x: 12.4, y: boden + 1.1, b: 7, titel: sag('Ergebnis', 'Result') } : { x: 21.4, y: f.y + f.h + 1.3 - (8 * NY / NX - hoehe) - 1.2, b: 8, titel: sag('Ergebnis', 'Result') }); z.marken(a, naß, { farbe: ton });
        if (h) z.pfeil([8.5, boden + 3.3], [11.6, boden + 3.3], { px: 3 });
        else { const ende = z.absatz(sag('Ein Fleck oder zwei Zellen?', 'One blob or two cells?'), e.x - 0.18, e.y + e.h + 0.18 + 17 / z.u, eng ? 7 : 8.4, { px: 13.5 }); z.pfeil([25.4, ende + 12 / z.u], [25.4, a.y - 0.33 - 22 / z.u], { px: 3 }); }
        k.griff('d', ...e.mitte(g.mitten[1], MITTE), { proEinheit: 2 / e.s });
      },
    };
  },
};
