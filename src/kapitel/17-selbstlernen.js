// Lernen ohne Etikett: das Netz maske ergänzt verdeckte Kacheln, danach vergleichen wir seine Merkmale mit dem Kosinus
import { fest, zufall, klemm } from '../rechnen.js';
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
  return merk = { w, bild: z.bild, kern, sitz, folge, c, leer: kern.filter((k) => !k).length };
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
  abb: 'Erst verdeckt, dann ergänzt. Rechts das Original: Höhe ist Ähnlichkeit zur Referenz, grün die gleiche Sorte. Als Kern zählt ab 10 % Kernfläche.',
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
  aufgabe: { text: 'Such eine andere Referenz, die auch alle acht Kerne findet und keine leere Kachel hebt.', geschafft: (p) => { const q = zaehle(p); return nummer(p) !== 9 && q.kern && q.kerne === 8 && !q.anders; }, lob: 'Ein Beispiel und eine Schwelle genügen für alle acht Kerne. Das Netz hat nie eine Maske gesehen, nur Bilder mit verdeckten Kacheln.' },
  demo: [
    { text: 'Die Hälfte der Kacheln ist verdeckt. Das Netz sieht nur den Rest und ergänzt, was dort liegen könnte.', dauer: 6, p: { anteil: 50, x: 2, y: 2, s: 0.4 } },
    { text: 'Je mehr verdeckt ist, desto mehr muss es raten. Wo kein Nachbar etwas verrät, bleibt es beim Grau.', dauer: 7, p: { anteil: 85 }, kamera: { hoehe: 42, drehung: 8 } },
    { text: 'Rechts vergleichen wir Merkmale. Steht die Referenz auf einem Kern, wachsen die meisten anderen Kerne mit.', dauer: 6, p: { anteil: 50, x: 5, y: 5 }, kamera: { hoehe: 34, drehung: -6 } },
    { text: 'Auf dem Grund kehrt es sich um: Nun steigen die meisten leeren Kacheln. Erst Referenz und Schwelle machen eine Maske.', dauer: 6, p: { x: 8, y: 6 } },
  ],
  kamera: { hoehe: 40, drehung: 0, breite: 20.8, oben: 5 },
  quellen: [
    { titel: 'He et al. 2021: Masked Autoencoders Are Scalable Vision Learners', url: 'https://arxiv.org/abs/2111.06377' },
    { titel: 'DINOv3: Model Card', url: 'https://github.com/facebookresearch/dinov3/blob/main/MODEL_CARD.md' },
    { titel: 'DINO: main_dino.py', url: 'https://github.com/facebookresearch/dino/blob/main/main_dino.py' },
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
    abb: 'First hidden, then filled in. Right: the original. Height is similarity to the reference, green the same kind. Nucleus means at least 10 % nucleus area.',
    regler: { anteil: { name: 'Hidden' }, x: { name: 'Reference, column' }, y: { name: 'Reference, row' }, s: { name: 'Threshold' } },
    aufgabe: { text: 'Find another reference that also picks up all eight nuclei and raises no empty patch.', lob: 'One example and one threshold are enough for all eight nuclei. The network has never seen a mask, only images with hidden patches.' },
    demo: [
      'Half of the patches are hidden. The network sees only the rest and fills in what could be there.',
      'The more is hidden, the more it has to guess. Where no neighbour gives a hint, it settles for grey.',
      'On the right we compare features. With the reference on a nucleus, most other nuclei rise with it.',
      'On the background it flips: now most empty patches rise. It takes a reference and a threshold to make a mask.',
    ],
  },
  szene(k, p) {
    const { bild, kern } = grund(), SB = 4.9, KIPP = 0.42, ZB = 2.5, S = 8.3, Z = -1.2, P = 9 * N - 1, XR = 5.75, H0 = 0.08, HOCH = 3;
    /** Bild aus Kacheln auf Papier; wert(i) gibt das Grau, null bleibt Papier mit Schraffur */
    const blatt = (x, wert) => { const q = k.zeige(k.f.karte(SB, SB, (g, B, H, stil) => {
      const e = B / P; for (let i = 0; i < 4096; i++) { const v = wert(i); if (v === null) continue; const u = i & 63, w = i >> 6, c = Math.round(255 * klemm(v, 0, 1)); g.fillStyle = `rgb(${c},${c},${c})`; g.fillRect(Math.floor((u + (u >> 3)) * e), Math.floor((w + (w >> 3)) * e), Math.ceil(e), Math.ceil(e)); }
      g.strokeStyle = stil.blass; g.lineWidth = e * 0.35; for (let j = 0; j < T; j++) if (wert((j >> 3) * 512 + (j & 7) * 8) === null) { const a = (j & 7) * 9 * e, b = (j >> 3) * 9 * e, s = 8 * e; g.beginPath(); for (let l = 1; l < 8; l++) { g.moveTo(a + Math.max(0, l * 2 - 8) * e, b + Math.min(8, l * 2) * e); g.lineTo(a + Math.min(8, l * 2) * e, b + Math.max(0, l * 2 - 8) * e); } g.rect(a, b, s, s); g.stroke(); }
    }, { dichte: P * 8 / SB })); q.rotation.x = -KIPP; q.position.set(x, SB / 2 * Math.cos(KIPP) + 0.05, ZB - SB / 2 * Math.sin(KIPP)); return q; }, lage = (x, v) => [x, SB / 2 * Math.cos(KIPP) * (1 + v) + 0.05, ZB - SB / 2 * Math.sin(KIPP) * (1 + v)];
    const links = blatt(-7.4, (i) => { const e = ergaenze(p); return e.zu[kachel(i)] ? null : bild.d[i]; }), mitte = blatt(-1.95, (i) => { const e = ergaenze(p); return e.zu[kachel(i)] ? e.aus.d[i] : bild.d[i]; });
    k.zeige(k.t.pfeil(lage(-4.9, 0), lage(-4.46, 0), { px: 2.2, spitze: 0.22 }));
    const relief = k.zeige(k.m.saeulen(P, P, { b: S, t: S, luecke: 0, linie: 0 })); relief.position.set(XR, 0, Z);
    const eben = k.zeige(k.t.quader(S + 0.2, 0.05, S + 0.2, { glas: true, px: 1.4 })); eben.position.set(XR, 0, Z);
    const hoch = (j) => H0 + Math.max(0, kosinus(nummer(p), j)) * HOCH, oben = (i, h) => { const [a, , c] = relief.ort((i % N) * 9 + 3.5, Math.floor(i / N) * 9 + 3.5, 0); return [a + XR, h, c + Z]; };
    k.schild(sag('verdeckt', 'hidden'), lage(-7.4, 1), { dx: 0, dy: -30 });
    k.schild(sag('vom Netz ergänzt', 'filled in'), lage(-1.95, 1), { dx: -12, dy: -30 });
    const zettel = k.schild(sag('Referenz', 'reference'), () => oben(nummer(p), H0 + HOCH), { dx: -74, dy: -10 });
    k.griff('s', () => [XR - S / 2 - 0.15, eben.position.y, Z + S / 2 + 0.1], { richtung: [0, 1, 0], proEinheit: 1 / HOCH });
    k.griff('x', () => { const [a, b, c] = oben(nummer(p), H0 + HOCH); return [a + (p.x > 6 ? -1.1 : 1.1), b, c]; }, { richtung: [1, 0, 0], proEinheit: P / S / 9 });
    k.griff('y', () => { const [a, b, c] = oben(nummer(p), H0 + HOCH); return [a, b, c - 1.1]; }, { richtung: [0, 0, 1], proEinheit: P / S / 9 });
    const E = S / P * 4.3, rahmen = k.zeige(k.f.faden(Array.from({ length: 5 }, () => [0, 0, 0]), { marke: 'frage', px: 5 })); let stand = '', n = -1;
    rahmen.material.uniforms.uDunkel = { value: 0 }; // auch im Dunkeln orange, nicht weiß
    return {
      neu() {
        const e = ergaenze(p); if (e.n !== n) { n = e.n; links.neu(); mitte.neu(); }
        const r = nummer(p), s = `${r}|${p.s}`; if (s === stand) return; stand = s; zettel.dx = p.x > 6 ? 0 : -74; zettel.dy = p.x > 6 ? 62 : -10; eben.position.y = H0 + p.s * HOCH;
        const h = Array.from({ length: T }, (_, j) => hoch(j)), m = h.map((v, j) => (kosinus(r, j) < p.s ? 0 : kern[j] === kern[r] ? 'treffer' : 'falschpositiv'));
        relief.setze((x, y) => { if (x % 9 === 8 || y % 9 === 8) return { weg: true }; const u = Math.floor(x / 9), v = Math.floor(y / 9), j = v * N + u; return { h: h[j], grau: bild.d[(y - v) * 64 + x - u], marke: m[j], deck: 0.72 }; });
        const [mx, my, mz] = oben(r, H0 + HOCH + 0.04); rahmen.setze([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([u, v]) => [mx + u * E, my, mz + v * E]));
      },
    };
  },
};
