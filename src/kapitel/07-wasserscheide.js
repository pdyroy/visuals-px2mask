// Wasserscheide: Abstand zum Rand, umgedreht, wird zum Gelände. Wasser steigt aus den Quellen, wo zwei Seen sich treffen, steht ein Damm
import { male, distanz, gipfel, wasserscheide, leer, wende, fest, klemm } from '../rechnen.js';
import { sag } from '../sprache.js';

const NX = 48, NY = 30, R = 10, MITTE = 15, VOLL = 11;
// Verrauschte Maske: gewellter Rand und je drei Löcher von einem Pixel, fest gewählt, damit das Bild immer gleich bleibt
const WELLE = [[0.035, 5, 1.1, 0.028, 8, 4], [0.03, 5, 3.9, 0.035, 8, 0.6]], LOCH = [[[5, 0], [-6, 4], [-5, -3]], [[-5, -2], [3, -6], [6, 4]]];
const drin = (u, v, i, rauschen) => { if (!rauschen) return Math.hypot(u, v) <= R; const w = Math.atan2(v, u), [a, m, f, b, n, g] = WELLE[i]; return Math.hypot(u, v) <= R * (1 + a * Math.sin(m * w + f) + b * Math.sin(n * w + g)); };
let merk = { s: '' };
/** Maske, Gelände, Quellen und Gebiete zu einer Einstellung; der Wasserstand ändert daran nichts */
function rechne(p) {
  const s = `${p.d}|${p.h}|${p.maske}`; if (merk.s === s) return merk;
  const x0 = NX / 2 - 0.5, rauschen = p.maske === 'rauschen', mitten = [x0 - p.d / 2, x0 + p.d / 2].map((m) => (rauschen ? Math.round(m) : m));
  const maske = male(NX, NY, (x, y) => (mitten.some((m, i) => drin(x - m, y - MITTE, i, rauschen)) && !(rauschen && mitten.some((m, i) => LOCH[i].some(([u, v]) => x - m === u && y - MITTE === v))) ? 1 : 0), Uint8Array);
  const D = distanz(maske), L = wende(D, (v) => VOLL - v), alle = gipfel(D, maske), quellen = alle.filter((q) => q.prominenz >= p.h && q.prominenz > 0.01).sort((a, b) => a.x - b.x || a.y - b.y);
  const start = leer(NX, NY, Int32Array); quellen.forEach((q, i) => { start.d[q.y * NX + q.x] = i + 1; });
  const w = wasserscheide(L, start, maske), damm = male(NX, NY, (x, y, i) => { const m = w.marken.d[i]; return m && [[1, 0], [0, 1]].some(([u, v]) => { const n = x + u < NX && y + v < NY ? w.marken.d[(y + v) * NX + x + u] : 0; return n && n !== m; }) ? 1 : 0; }, Uint8Array);
  let flaeche = 0; for (const v of maske.d) flaeche += v;
  return merk = { s, maske, L, quellen, tiefe: alle.map((q) => q.prominenz).sort((a, b) => b - a)[1] ?? 0, gebiet: w.marken, pegel: w.pegel, damm, flaeche, mitten };
}
const pegelstand = (p) => p.stand / 100 * VOLL;
const nass = (p) => { const g = rechne(p), s = pegelstand(p); let n = 0; for (const v of g.pegel) if (v <= s) n++; return n / g.flaeche; };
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
  abb: 'Hinten das Gelände, in der Mitte aufgeschnitten, vorn dieselbe Maske von oben. Radius 10 Pixel. Zieh die Zellen auseinander und hebe das Wasser.',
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
    { text: 'Rücken die Zellen zusammen, wird der Sattel flach. Irgendwann ist die zweite Mulde zu flach für eine Quelle.', dauer: 7, p: { d: 6 }, kamera: { hoehe: 40, drehung: 10 } },
    { text: 'Rauschen macht Löcher und einen welligen Rand. Ohne Mindesttiefe bekommt jede kleine Mulde eine Quelle.', dauer: 7, p: { d: 16, maske: 'rauschen', h: 0 } },
  ],
  kamera: { hoehe: 36, drehung: -8, breite: 18.6, oben: 6.8 },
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
    abb: 'At the back the terrain, cut open in the middle, in front the same mask from above. Radius 10 pixels. Pull the cells apart and raise the water.',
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
    const F = 0.3, B = NX * F, T = NY * F, S = 0.3, Z = -1.3, HD = VOLL * S;
    const land = k.zeige(k.m.saeulen(NX, NY, { b: B, t: T, luecke: 0 })), wasser = k.zeige(k.m.saeulen(NX, NY, { b: B, t: T, luecke: 0 })); land.position.z = wasser.position.z = Z;
    const nadeln = k.zeige(k.f.punkte(60, { px: 13 })), hinten = (y) => y <= MITTE, ort = (x, y, h) => { const [a, , c] = land.ort(x, y, 0); return [a, h, c + Z]; };
    const profil = k.zeige(k.t.strich(Array.from({ length: NX }, (_, x) => [x, 0, 0]), { px: 2.6 }));
    k.schild(sag('Gelände', 'Terrain'), [-B / 2 + 1.2, HD, Z - T / 2 + 0.6], { dx: -12, dy: -46 });
    k.schild(sag('Maske von oben', 'Mask from above'), [B / 2 - 0.5, 0.05, Z + T / 2 - 1.6], { dx: 52, dy: -30 });
    const sattel = k.schild(sag('Sattel', 'Saddle'), () => ort(NX / 2 - 0.5, MITTE, (VOLL - (p.d < 2 * R ? R - FORMEL(p.d) : 0)) * S + 0.1), { dx: 6, dy: -86 });
    k.griff('d', () => ort(rechne(p).mitten[1] + 0.5, MITTE + 6.5, 0.35), { richtung: [1, 0, 0], proEinheit: 2 / F });
    k.griff('stand', () => ort(0, MITTE, Math.max(0.2, pegelstand(p) * S)), { richtung: [0, 1, 0], proEinheit: 100 / HD });
    return {
      neu() {
        const g = rechne(p), s = pegelstand(p), da = (i) => g.pegel[i] <= s;
        land.setze((x, y, i) => {
          const m = g.maske.d[i]; if (hinten(y)) return { h: g.L.d[i] * S, grau: m ? 0.42 + 0.5 * klemm(g.L.d[i] / VOLL, 0, 1) : 0.97 };
          return { h: 0.03, grau: da(i) && g.damm.d[i] ? 0.08 : m ? 0.7 : 0.97, marke: da(i) && !g.damm.d[i] ? g.gebiet.d[i] : 0 };
        });
        wasser.setze((x, y, i) => (hinten(y) && da(i) ? { fuss: g.L.d[i] * S, h: Math.max(0.03, (s - g.L.d[i]) * S + (g.damm.d[i] ? 0.22 : 0)), grau: g.damm.d[i] ? 0.08 : 1, marke: g.damm.d[i] ? 0 : g.gebiet.d[i] } : { weg: true }));
        profil.setze(Array.from({ length: NX }, (_, x) => { const [a, h, c] = ort(x, MITTE, g.L.d[MITTE * NX + x] * S); return [a, h + 0.02, c + F / 2 + 0.02]; }));
        for (let i = 0; i < 60; i++) { const q = g.quellen[i]; if (!q) nadeln.setze(i, 0, -50, 0, { a: 0 }); else nadeln.setze(i, ...ort(q.x, q.y, hinten(q.y) ? Math.max(g.L.d[q.y * NX + q.x], p.stand ? s : 0) * S + 0.14 : 0.14), { marke: i + 1 }); }
        nadeln.fertig(); sattel.sichtbar = p.d < 2 * R && p.maske === 'sauber' && g.tiefe > 0;
      },
    };
  },
};
