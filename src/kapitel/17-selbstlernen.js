// Lernen ohne Etikett: das Netz maske ergänzt verdeckte Kacheln, danach vergleichen wir seine Merkmale mit dem Kosinus
import { fest, zahl, zufall } from '../rechnen.js';
import { kerne } from '../bild.js';
import { entpacke, autoencoder } from '../netz.js';
import { NETZE } from '../gewichte.js';
import { sag } from '../sprache.js';

const N = 8, T = N * N, D = 48, LEER = 0.1, TREFF = 0.4, kachel = (i) => (i >> 9) * N + ((i & 63) >> 3), speicher = new Map();
let merk = null;
/** Bild, Sorte jeder Kachel, Reihenfolge des Verdeckens und der Kosinus zwischen allen Kacheln. Merkmale kommen vom unverdeckten Bild, vom Mittel aller Kacheln aus gemessen */
function grund() {
  if (merk) return merk;
  const z = kerne({ saat: 4, struktur: 0.15, liste: [
    { x: 12, y: 12, r: 7.6, hell: 0.66 }, { x: 36, y: 10, r: 6.8, hell: 0.52 }, { x: 52, y: 20, r: 7.4, hell: 0.7 }, { x: 14, y: 36, r: 7.8, hell: 0.5 },
    { x: 33, y: 34, r: 7, hell: 0.62 }, { x: 45, y: 41, r: 7, hell: 0.56 }, { x: 20, y: 54, r: 7, hell: 0.72 }, { x: 53, y: 55, r: 7.2, hell: 0.6 }] });
  const w = entpacke(NETZE.maske), anteil = Array.from({ length: z.n + 1 }, () => new Float32Array(T)); z.wahr.d.forEach((v, i) => { anteil[v][kachel(i)] += 1 / 64; });
  // kern: mindestens ein Zehntel der Kachel liegt auf Kernen; sitz: Kacheln, die ein einzelner Kern zu mindestens 40 % füllt
  const kern = Array.from(anteil[0], (v) => 1 - v >= LEER), sitz = anteil.slice(1).map((a) => Array.from(a.keys()).filter((j) => a[j] >= TREFF)), rnd = zufall(12), folge = Array.from({ length: T }, (_, i) => i); for (let i = T - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [folge[i], folge[j]] = [folge[j], folge[i]]; }
  const f = autoencoder(z.bild, w).merkmale.slice(), mitte = new Float64Array(D); f.forEach((v, i) => { mitte[i % D] += v / T; });
  for (let i = 0; i < T; i++) { let l = 0; for (let q = 0; q < D; q++) l += (f[i * D + q] -= mitte[q]) ** 2; l = Math.sqrt(l); for (let q = 0; q < D; q++) f[i * D + q] /= l; }
  const c = Array.from({ length: T }, (_, i) => Float32Array.from({ length: T }, (_, j) => { let s = 0; for (let q = 0; q < D; q++) s += f[i * D + q] * f[j * D + q]; return s; }));
  return merk = { w, bild: z.bild, maske: z.maske, kern, sitz, folge, c, leer: kern.filter((k) => !k).length };
}
/** Ein Teil der Kacheln verdeckt, vom Netz ergänzt, mit Fehler auf den verdeckten Kacheln. Zum Vergleich: überall das mittlere Grau der sichtbaren */
function ergaenze(p) {
  const n = Math.round(p.anteil / 100 * T); if (speicher.has(n)) return speicher.get(n);
  const { w, bild, folge } = grund(), zu = new Array(T).fill(false); folge.slice(0, n).forEach((i) => { zu[i] = true; });
  const aus = autoencoder(bild, w, zu).aus; let grau = 0, e = 0, g = 0; bild.d.forEach((v, i) => { if (!zu[kachel(i)]) grau += v / (T - n) / 64; });
  bild.d.forEach((v, i) => { if (zu[kachel(i)]) { e += (aus.d[i] - v) ** 2; g += (grau - v) ** 2; } });
  const r = { n, zu, aus, fehler: Math.sqrt(e / n / 64), raten: Math.sqrt(g / n / 64) }; speicher.set(n, r); return r;
}
const nummer = (p) => (Math.round(p.y) - 1) * N + Math.round(p.x) - 1;
const kosinus = (i, j) => grund().c[i][j];
/** Kacheln über der Schwelle, getrennt nach gleicher und anderer Sorte, und wie viele Kerne darunter sind. Die Referenz zählt mit */
function zaehle(p) {
  const { kern, sitz, c } = grund(), r = nummer(p), z = c[r]; let gleich = 0, anders = 0, kerne = 0;
  for (let j = 0; j < T; j++) if (z[j] >= p.s) { if (kern[j] === kern[r]) gleich++; else anders++; }
  for (const l of sitz) if (l.some((j) => z[j] >= p.s)) kerne++;
  return { gleich, anders, kerne, kern: kern[r] };
}

export default {
  id: 'selbstlernen', titel: 'Lernen ohne Etikett',
  text: 'Etiketten sind teuer, Bilder gibt es genug. Also stellt man dem Netz eine Aufgabe, deren Lösung im Bild selbst steckt: Man verdeckt Kacheln und lässt sie *ergänzen*. Das gelingt nur, wenn das Netz lernt, wie Kerne und Grund aussehen. Danach beschreibt es jede Kachel mit 48 Zahlen, und ähnliche Kacheln bekommen ähnliche Zahlen.',
  formel: 'cos(*i*, *j*) = [[*f_i_* · *f_j_* | |*f_i_*| · |*f_j_*|]]',
  formelText: '*f_i_* Merkmale der Kachel *i* minus Mittel aller Kacheln, |*f_i_*| ihre Länge; 1 heißt gleiche Richtung, 0 nichts gemeinsam',
  begriffe: [
    ['Selbstüberwachung', 'Lernen an Aufgaben, deren Lösung im Bild steckt. Niemand malt Masken.'],
    ['Merkmalsvektor', 'Liste von Zahlen, die beschreibt, was an einer Stelle zu sehen ist.'],
    ['Selbstdestillation', 'So lernt DINO: Ein Schüler ahmt einen Lehrer nach, das laufende Mittel seiner selbst.'],
  ],
  grenze: 'Dieses Netz ist winzig. Seine Ergänzung bleibt unscharf, schlägt aber einheitliches Grau. Kern und Grund könnte hier auch die Helligkeit trennen. Und Merkmale trennen Sorten, keine einzelnen Zellen: Berühren sich zwei Kerne, bleiben sie ein Fleck.',
  frage: {
    text: 'DINOv3 hat an 1,7 Milliarden Bildern ohne Etikett gelernt. Was gibt es für dein Mikroskopbild aus?',
    antworten: [{ t: 'Eine Maske je Zelle, nur ohne Namen' }, { t: 'Eine Karte, wie wahrscheinlich Vordergrund ist' }, { t: 'Für jede Kachel einen Vektor, noch keine Maske', richtig: true }],
    warum: '**Für jede Kachel einen Vektor.** Selbstüberwacht heißt nicht, dass ein Modell von allein segmentiert. Es kennt weder Zellen noch Klassen. Erst ein weiterer Schritt macht aus den Vektoren eine Maske: ein kleiner Aufsatz, der mit wenigen Etiketten lernt, oder wie hier eine Referenz und eine Schwelle.',
  },
  abb: 'Oben füllt das Netz Löcher, unten schneidet die Schwelle aus, was der gelben Kachel ähnelt. Kern heißt: ab 10 % Kernfläche. Zeig auf eine Kachel.',
  regler: [
    { id: 'anteil', name: 'Verdeckt', min: 10, max: 90, schritt: 5, wert: 50, einheit: '%' },
    { id: 'x', name: 'Referenz, Spalte', min: 1, max: N, schritt: 1, wert: 2 },
    { id: 'y', name: 'Referenz, Zeile', min: 1, max: N, schritt: 1, wert: 2 },
    { id: 's', name: 'Schwelle', min: 0, max: 0.95, schritt: 0.05, wert: 0.4, stellen: 2 },
  ],
  werte: (p) => { const e = ergaenze(p), q = zaehle(p); return [
    { name: sag('Fehler des Netzes', 'Error, network'), wert: fest(e.fehler, 3) },
    { name: sag('Fehler mit Grau', 'Error, plain grey'), wert: fest(e.raten, 3) },
    q.kern ? { name: sag('Kerne gefunden', 'Nuclei found'), wert: `${q.kerne} / ${grund().sitz.length}` } : { name: sag('Leere Kacheln', 'Empty patches'), wert: `${q.gleich} / ${grund().leer}` },
  ]; },
  rechnung: (p) => { const e = ergaenze(p), q = zaehle(p); return [
    `${sag('Fehler = √Mittel((Netz − Bild)²)', 'Error = √mean((network − image)²)')} = ${fest(e.fehler, 3)}, ${e.n} ${sag('Kacheln', 'patches')}`,
    `${sag('Kacheln über', 'Patches above')} ${fest(p.s, 2)}: ${q.kern ? q.gleich : q.anders} ${sag('mit Kern', 'with nucleus')}, ${q.kern ? q.anders : q.gleich} ${sag('leer', 'empty')}`,
  ]; },
  aufgabe: { text: 'Such eine andere Referenz, die auch alle acht Kerne findet und keine leere Kachel ausschneidet.', geschafft: (p) => { const q = zaehle(p); return nummer(p) !== 9 && q.kern && q.kerne === 8 && !q.anders; }, lob: 'Ein Beispiel und eine Schwelle genügen für alle acht Kerne. Das Netz hat nie eine Maske gesehen, nur Bilder mit verdeckten Kacheln.' },
  demo: [
    { text: 'Die Hälfte der Kacheln ist verdeckt. Das Netz sieht nur den Rest und ergänzt, was dort liegen könnte.', dauer: 6, p: { anteil: 50, x: 2, y: 2, s: 0.4 } },
    { text: 'Je mehr verdeckt ist, desto mehr muss es raten. Wo kein Nachbar etwas verrät, bleibt es beim Grau.', dauer: 7, p: { anteil: 85 } },
    { text: 'Nun vergleichen wir Merkmale. Liegt die gelbe Referenz auf einem Kern, sind ihr die meisten anderen Kerne ähnlich.', dauer: 6, p: { anteil: 50, x: 5, y: 5 } },
    { text: 'Auf dem Grund kehrt es sich um: Nun sind die meisten leeren Kacheln ähnlich. Erst Referenz und Schwelle machen eine Maske.', dauer: 6, p: { x: 8, y: 6 } },
  ],
  quellen: [
    { titel: 'He et al. 2021: Masked Autoencoders Are Scalable Vision Learners', url: 'https://arxiv.org/abs/2111.06377' },
    { titel: 'DINOv3: Model Card', url: 'https://github.com/facebookresearch/dinov3/blob/main/MODEL_CARD.md' },
    { titel: 'DINO: main\\_dino.py', url: 'https://github.com/facebookresearch/dino/blob/main/main_dino.py' },
  ],
  en: {
    titel: 'Learning without labels',
    text: 'Labels are expensive, images are plentiful. So you give the network a task whose answer lies in the image itself: hide some patches and let it *fill them in*. That only works if the network learns what nuclei and background look like. Afterwards it describes each patch with 48 numbers, and similar patches get similar numbers.',
    formelText: '*f_i_* features of patch *i* minus the mean of all patches, |*f_i_*| their length; 1 means same direction, 0 nothing in common',
    begriffe: [
      ['Self-supervision', 'Learning from tasks whose answer lies in the image. Nobody paints masks.'],
      ['Feature vector', 'A list of numbers that describes what can be seen at one position.'],
      ['Self-distillation', 'How DINO learns: a student imitates a teacher that is its own running average.'],
    ],
    grenze: 'This network is tiny. What it fills in stays blurred, but beats uniform grey. Here brightness alone could also separate nuclei from background. And features separate kinds, not single cells: two touching nuclei remain one blob.',
    frage: {
      text: 'DINOv3 learned from 1.7 billion images without labels. What does it return for your microscope image?',
      antworten: ['One mask per cell, just without names', 'A map of how likely each pixel is foreground', 'A vector for each patch, but no mask yet'],
      warum: '**A vector for each patch.** Self-supervised does not mean that a model segments on its own. It knows neither cells nor classes. Only a further step turns the vectors into a mask: a small head that learns from a few labels, or, as here, a reference and a threshold.',
    },
    abb: 'Top: the network fills holes. Bottom: the threshold cuts out what is like the yellow patch. Nucleus means 10 % nucleus area or more. Point at a patch.',
    regler: { anteil: { name: 'Hidden' }, x: { name: 'Reference, column' }, y: { name: 'Reference, row' }, s: { name: 'Threshold' } },
    aufgabe: { text: 'Find another reference that also finds all eight nuclei and cuts out no empty patch.', lob: 'One example and one threshold are enough for all eight nuclei. The network has never seen a mask, only images with hidden patches.' },
    demo: [
      'Half of the patches are hidden. The network sees only the rest and fills in what could be there.',
      'The more is hidden, the more it has to guess. Where no neighbour gives a hint, it settles for grey.',
      'Now we compare features. With the yellow reference on a nucleus, most other nuclei are similar to it.',
      'On the background it flips: now most empty patches are similar. It takes a reference and a threshold to make a mask.',
    ],
  },
  szene(k, p) {
    const { bild, maske, kern, c } = grund(), hell = Math.max(...bild.d), setze = (x, y) => { k.setze('x', x + 1); k.setze('y', y + 1); };
    /** Dasselbe Feld in Kacheln statt Pixeln */
    const grob = (f) => ({ x: f.x, y: f.y, b: f.b, h: f.h, s: 8 * f.s, nx: N, ny: N });
    return {
      male(z) {
        const h = z.hoch, klein = z.u < 20 && !h, e = ergaenze(p), r = nummer(p), l = c[r], loecher = { b: N, h: N, d: Uint8Array.from(e.zu) }, stark = { px: 3 };
        const b = z.feld(64, 64, { x: 0, y: 0, b: h ? 5.9 : 8.1 }).b, y1 = h ? 1.2 : klein ? 1.3 : 1.4, xs = h ? [0.7, 10 - b / 2, 19.3 - b] : [0.9, 15 - b / 2, 29.1 - b];
        // Oben: verdecken und ergänzen
        const ein = z.druck(bild, { x: xs[0], y: y1, b, titel: 'Original' }), zu = z.druck(bild, { x: xs[1], y: y1, b, titel: sag(`${zahl(p.anteil)} % verdeckt`, `${zahl(p.anteil)} % hidden`) }), aus = z.druck({ b: 64, h: 64, d: bild.d.map((v, i) => (e.zu[kachel(i)] ? e.aus.d[i] : v)) }, { x: xs[2], y: y1, b, titel: sag('Vom Netz ergänzt', 'Filled in') });
        z.loch(grob(zu), loecher); z.marken(grob(aus), loecher, { farbe: 'transparent', hebung: 0, rand: 'papier', px: 1 });
        for (const [u, v] of [[ein, zu], [zu, aus]]) z.pfeil([u.x + u.b + 0.35, y1 + b / 2], [v.x - 0.35, y1 + b / 2], stark);
        // Unten: Ähnlichkeit zur Referenz, sortiert, an der Schwelle geschnitten
        const g = h ? z.feld(64, 64, { x: 0, y: 0, b: 8.6 }).b : b, y2 = h ? y1 + b + 1.75 : Math.min((klein ? 19 : 18.6) - g, y1 + b + 2.6), xl = h ? 0.7 : 0.9, xr = (h ? 19.3 : 29.1) - g;
        const nah = z.druck({ b: N, h: N, d: l }, { x: xl, y: y2, b: g, min: -1, titel: klein ? sag('Ähnlichkeit', 'Similarity') : sag('Ähnlichkeit zur Referenz', 'Similarity to reference') }), blatt = z.druck(maske, { x: xr, y: y2, b: g, gitter: false, ton: (v) => (v ? 0.86 : 1), titel: sag('Ausgeschnitten', 'Cut out') });
        const wahl = { b: N, h: N, d: Uint8Array.from(l, (v, j) => (v < p.s ? 0 : kern[j] === kern[r] ? 1 : 2)) }, ton = (m) => ['blass', 'treffer', 'falschpositiv'][m]; z.marken(grob(blatt), wahl, { farbe: ton }); z.toene(blatt, (i) => (wahl.d[kachel(i)] ? ['papier', 0.6 * bild.d[i] / hell] : null));
        const folge = Array.from(l.keys()).sort((i, j) => l[j] - l[i]), dx = h ? 0.52 : nah.x + g + 1.5, dy = h ? y2 + g + 1.6 : y2 - 0.18, d = z.diagramm({ x: dx, y: dy, b: h ? 18.96 : xr - 1.5 - dx, h: h ? 23.5 - dy : g + 0.36, titel: sag('Alle 64 Kacheln, sortiert', 'All 64 patches, sorted'), wx: [0, T], wy: [-1, 1], ny: sag('Kosinus', 'Cosine'), my: [[-1, '−1'], [0, '0'], [1, '1']] });
        d.balken(folge.map((j) => l[j]), { ton: (i) => ton(wahl.d[folge[i]]), luecke: 0.2 }); d.waagrecht(p.s);
        // Der Name der Schwelle steht nur, wo kein Balken über sie ragt
        const name = sag('Schwelle', 'Threshold'), rechts = d.r - 20 / z.u, n = l.reduce((q, v) => q + (v >= p.s), 0); if (d.X(n) + 6 / z.u < rechts - z.textbreite(name, 13, 700)) z.text(name, rechts, d.Y(p.s) - 6 / z.u, { px: 13, an: 'rechts', farbe: 'tinte', gewicht: 700 });
        const sorten = [['treffer', sag('gleiche Sorte', 'same kind')], ['falschpositiv', sag('andere Sorte', 'other kind')]], alle = [['#dadcdb', sag('Kerne', 'nuclei')], ...sorten], breit = alle.reduce((q, [, t]) => q + z.textbreite(t, 13.5) + 37 / z.u, -18 / z.u); // helles Grau wie im Blatt
        if (h) sorten.forEach((q, i) => z.legende([q], d.l + 0.3, d.Y(0) + (i + 1) * (d.Y(-1) - d.Y(0) - 3 / z.u) / 2, { farbe: 'tinte', px: 12.5 })); else z.legende(alle, xr + g + 0.18 - breit, y2 + g + (klein ? 0.83 : 1.05));
        if (!h) { const oben = y1 + b + 0.4, unten = y2 - 0.7 - 15 / z.u; if (unten - oben > 0.5) z.pfeil([ein.x + b / 2, oben], [ein.x + b / 2, unten], stark); z.pfeil([nah.x + g + 0.35, y2 + g / 2], [dx - 0.15, y2 + g / 2], stark); z.pfeil([xr - 1.35, y2 + g / 2], [xr - 0.35, y2 + g / 2], stark); }
        for (const f of [grob(ein), nah, grob(blatt)]) { z.rahmen(f, r & 7, r >> 3, 1, f.s * z.u < 18 ? { dick: 2.2, aussen: 1.5 / z.u } : {}); z.zeig(f, setze); } // um kleine Kacheln schmaler, damit man den Inhalt sieht
        k.griff('s', d.r, d.Y(p.s), { richtung: 'y', proEinheit: 2 / (d.Y(1) - d.Y(-1)) });
      },
    };
  },
};
