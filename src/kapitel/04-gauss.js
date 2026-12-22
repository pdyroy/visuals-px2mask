// Gaußfilter: eine Glocke aus Gewichten wandert über das verrauschte Bild. Daneben zum Vergleich Mittelwert und Median
import { wende, gauss, gauss1, median, trennbar, zufall, normal, klemm, summe, fest } from '../rechnen.js';
import { kerne } from '../bild.js';
import { sag } from '../sprache.js';

const NX = 30, NY = 27, ZEILE = 14, HEISS = { x: 17, y: ZEILE };
const KERNE = [{ x: 8, y: 13, r: 4.7, hell: 0.66 }, { x: 24.5, y: 9.5, r: 4, hell: 0.6 }, { x: 15, y: 5, r: 2.1, hell: 0.62 }, { x: 21, y: 21.5, r: 2.7, hell: 0.58 }, { x: 11.5, y: 22.5, r: 2, hell: 0.55 }];
let grund = null, merk = { s: '' };
/** Rauschfreies Bild und ein fester Wurf je Pixel. Der Regler streckt nur den Wurf, darum zittert nichts */
const basis = () => (grund ||= (() => { const r = zufall(7); return { wahr: kerne({ b: NX, h: NY, saat: 3, liste: KERNE, grund: 0.18, rauschen: 0, psf: 0.8, struktur: 0.1 }).sauber, wurf: Float32Array.from({ length: NX * NY }, () => normal(r)) }; })());
/** Kernelbreite: Glocke bis 3 Sigma, die Fenster von Mittelwert und Median so breit, dass sie etwa gleich weit streuen wie die Glocke */
const breite = (p) => (p.art === 'gauss' ? 2 * Math.max(1, Math.ceil(3 * p.sigma)) + 1 : Math.max(3, 2 * Math.round((Math.sqrt(12 * p.sigma * p.sigma + 1) - 1) / 2) + 1));
const abstand = (a, b) => Math.sqrt(summe(a.d.map((v, i) => (v - b.d[i]) ** 2)) / a.d.length);
function rechne(p) {
  const s = `${p.art}|${p.sigma}|${p.rauschen}`; if (merk.s === s) return merk; const { wahr, wurf } = basis(), n = breite(p);
  const ein = wende(wahr, (v, i) => klemm(v + p.rauschen * wurf[i], 0, 1)); ein.d[HEISS.y * NX + HEISS.x] = 1;
  const aus = p.art === 'gauss' ? gauss(ein, p.sigma) : p.art === 'mittel' ? trennbar(ein, new Float64Array(n).fill(1 / n)) : median(ein, n);
  return merk = { s, ein, aus, n, rest: p.art === 'gauss' ? summe(gauss1(p.sigma).map((v) => v * v)) : 1 / n, vorher: abstand(ein, wahr), nachher: abstand(aus, wahr) };
}

export default {
  id: 'gauss', titel: 'Der Gaußfilter',
  text: 'Ein Gaußfilter ersetzt jedes Pixel durch ein gewichtetes Mittel seiner Umgebung. Die Gewichte bilden eine Glocke, *σ* ist ihre Breite. Rauschen hebt sich dabei auf, aber auch Kanten und kleine Kerne werden flacher. Die Glocke lässt sich zerlegen: erst alle Zeilen, dann alle Spalten. Das spart viel Arbeit.',
  formel: '*G*(*x*, *y*) = *g*(*x*) · *g*(*y*)    *g*(*x*) ∝ e^−*x*² / 2*σ*²^',
  formelText: '*x*, *y* Abstand von der Mitte in Pixeln, *g* Glocke in einer Richtung, alle Gewichte zusammen 1; Fehler: quadratisches Mittel der Abweichung vom sauberen Bild',
  begriffe: [
    ['Sigma', 'Breite der Glocke. Die Quadrate addieren sich: Erst 3, dann 4 wirkt wie 5.'],
    ['Trennbar', 'Der Kernel zerfällt in Zeile mal Spalte. Bei Gauß und Mittelwert geht das.'],
    ['Median', 'Sortiert das Fenster und nimmt den mittleren Wert. Ausreißer fallen heraus.'],
  ],
  grenze: 'Der Filter kennt nur Größe: Kleine Kerne verschwinden wie Rauschen. Miss Helligkeiten am Rohbild. Den Fehler kennt man hier nur, weil das Bild gerechnet ist. Die Glocke ist gestaucht gezeichnet, die anderen Fenster sind ähnlich breit gewählt.',
  frage: {
    text: 'Eine gerade Nervenfaser ist im Bild genau 1 Pixel breit. Was macht ein 3 × 3 Median mit ihr?',
    antworten: [{ t: 'Er lässt sie stehen, der Median erhält ja Kanten' }, { t: 'Er macht sie 3 Pixel breit und blasser' }, { t: 'Er löscht sie vollständig', richtig: true }],
    warum: '**Er löscht sie.** In jedem 3 × 3 Fenster liegen höchstens 3 von 9 Pixeln auf der Faser, der mittlere der sortierten Werte gehört also zum Hintergrund. Aus demselben Grund entfernt er heiße Pixel: Was weniger als die Hälfte des Fensters füllt, fällt heraus. Ein Gaußfilter mit *σ* = 1 ließe rund 40 % der Höhe stehen.',
  },
  abb: 'Links das verrauschte Bild mit einem heißen Pixel, darüber die Glocke der Gewichte, rechts das Ergebnis. Zieh die Glocke und wechsle den Filter.',
  regler: [
    { id: 'art', name: 'Filter', art: 'wahl', wahl: [['gauss', 'Gauß'], ['mittel', 'Mittelwert'], ['median', 'Median']], wert: 'gauss' },
    { id: 'sigma', name: 'Sigma *σ*', min: 0.5, max: 3, schritt: 0.1, wert: 1.8, einheit: 'px', stellen: 1 },
    { id: 'rauschen', name: 'Rauschen', min: 0, max: 0.2, schritt: 0.01, wert: 0.12, stellen: 2 },
    { id: 'x', name: 'Spalte *x*', min: 1, max: NX, schritt: 1, wert: 9 },
  ],
  werte: (p) => { const r = rechne(p); return [
    { name: sag('Fehler vorher', 'Error before'), wert: fest(r.vorher, 3) },
    { name: sag('Fehler nachher', 'Error after'), wert: fest(r.nachher, 3) },
    { name: sag('Schritte je Pixel', 'Steps per pixel'), wert: p.art === 'median' ? `${r.n * r.n} ${sag('sortieren', 'to sort')}` : `${2 * r.n}${sag(' statt', ', not')} ${r.n * r.n}` },
  ]; },
  rechnung: (p) => { const { n, rest } = rechne(p), s = fest(p.rauschen, 2); return p.art === 'median'
    ? [`${n} × ${n} = ${n * n} ${sag('Werte sortieren, zerlegen geht nicht', 'values to sort, splitting is not possible')}`, sag('Es bleibt etwa 1,2-mal so viel Rauschen wie beim Mittelwert', 'About 1.2 times as much noise is left as with the mean')]
    : [`${n} × ${n} = ${n * n} ${sag('gegen', 'against')} ${n} + ${n} = ${2 * n} ${p.art === 'gauss' ? sag('Multiplikationen', 'multiplications') : sag('Summanden', 'additions')}`, `${sag('Rauschen in Flächen', 'Noise in flat areas')}: ${s} · ${fest(rest, 2)} = ${fest(p.rauschen * rest, 3)}`]; },
  aufgabe: { text: 'Stell das Rauschen auf mindestens 0,15 und bring den Fehler nachher trotzdem unter 0,055.', geschafft: (p) => p.rauschen >= 0.149 && rechne(p).nachher < 0.055, lob: 'Zu schmal lässt Rauschen stehen, zu breit verwischt die Kerne. Das beste *σ* liegt dazwischen und hängt vom Rauschen und von der Größe der Kerne ab.' },
  demo: [
    { text: 'Die Glocke wandert. Nahe Pixel zählen viel, ferne wenig. Heraus kommt jeweils ein Pixel rechts.', dauer: 6, p: { art: 'gauss', sigma: 1.2, x: 25 } },
    { text: 'Eine breitere Glocke löscht das Rauschen, aber die Kerne zerfließen und der Fehler steigt wieder.', dauer: 7, p: { sigma: 3 }, kamera: { hoehe: 28, drehung: 8 } },
    { text: 'Das heiße Pixel ist ein einzelner Turm. Der Gaußfilter verteilt ihn nur, es bleibt ein Hügel.', dauer: 7, p: { sigma: 1, rauschen: 0.03, x: HEISS.x + 1 } },
    { text: 'Der Median sortiert und nimmt den mittleren Wert. Der Turm verschwindet spurlos.', dauer: 6, p: { art: 'median' } },
  ],
  kamera: { hoehe: 32, drehung: -6, breite: 20.4, oben: 6.5 },
  quellen: [
    { titel: 'SciPy: gaussian_filter', url: 'https://docs.scipy.org/doc/scipy/reference/generated/scipy.ndimage.gaussian_filter.html' },
    { titel: 'OpenCV: Image Filtering', url: 'https://docs.opencv.org/5.0/main_modules/imgproc_filter.html' },
    { titel: 'Arias-Castro & Donoho 2009: Does median filtering truly preserve edges better than linear filtering?', url: 'https://arxiv.org/abs/math/0612422' },
  ],
  en: {
    titel: 'The Gaussian filter',
    text: 'A Gaussian filter replaces each pixel by a weighted mean of its surroundings. The weights form a bell, and *σ* is its width. Noise averages out, but edges and small nuclei get flatter too. The bell can be split: first all rows, then all columns. That saves a lot of work.',
    formelText: '*x*, *y* distance from the centre in pixels, *g* bell in one direction, all weights add up to 1; error: RMS deviation from the clean image',
    begriffe: [
      ['Sigma', 'Width of the bell. The squares add up: first 3, then 4 acts like 5.'],
      ['Separable', 'The kernel splits into row times column. This works for Gaussian and mean.'],
      ['Median', 'Sorts the window and takes the middle value. Outliers drop out.'],
    ],
    grenze: 'The filter only knows size: small nuclei vanish just like noise. Measure brightness on the raw image. The error is known here only because the image was computed. The bell is drawn compressed, the other windows are chosen about as wide.',
    frage: {
      text: 'A straight nerve fibre is exactly 1 pixel wide in the image. What does a 3 × 3 median do to it?',
      antworten: ['It leaves it alone, the median preserves edges', 'It makes it 3 pixels wide and paler', 'It erases it completely'],
      warum: '**It erases it.** In each 3 × 3 window at most 3 of 9 pixels lie on the fibre, so the middle one of the sorted values belongs to the background. For the same reason it removes hot pixels: whatever fills less than half of the window drops out. A Gaussian filter with *σ* = 1 would leave about 40 % of the height.',
    },
    abb: 'On the left the noisy image with one hot pixel, above it the bell of weights, on the right the result. Drag the bell and change the filter.',
    regler: { art: { name: 'Filter', wahl: { gauss: 'Gaussian', mittel: 'Mean', median: 'Median' } }, sigma: { name: 'Sigma *σ*' }, rauschen: { name: 'Noise' }, x: { name: 'Column *x*' } },
    aufgabe: { text: 'Set the noise to at least 0.15 and still bring the error after filtering below 0.055.', lob: 'Too narrow leaves noise behind, too wide blurs the nuclei. The best *σ* lies in between and depends on the noise and on the size of the nuclei.' },
    demo: [
      'The bell moves. Near pixels count a lot, distant ones little. Each position gives one pixel on the right.',
      'A wider bell removes the noise, but the nuclei melt away and the error rises again.',
      'The hot pixel is a single tower. The Gaussian filter only spreads it out, a hill remains.',
      'The median sorts and takes the middle value. The tower vanishes without a trace.',
    ],
    quellen: ['SciPy: gaussian_filter', 'OpenCV: Image Filtering', 'Arias-Castro & Donoho 2009: Does median filtering truly preserve edges better than linear filtering?'],
  },
  szene(k, p) {
    const F = 0.305, B = NX * F, T = NY * F, H = 2.9, Z = -1.3, XE = -5.15, XA = 5.15, KH = 3.25;
    const ein = k.zeige(k.m.saeulen(NX, NY, { b: B, t: T, luecke: 0.02 })), aus = k.zeige(k.m.saeulen(NX, NY, { b: B, t: T, luecke: 0.02 })); ein.position.set(XE, 0, Z); aus.position.set(XA, 0, Z);
    // Glocke für Sigma 1, danach nur gestreckt: Glaskörper, dazu die beiden Kurven g(x) und g(y), aus denen sie besteht. Für gleiche Gewichte ein Kasten
    const hoeheBei = (q) => Math.exp(-q * q / 2), kurve = Array.from({ length: 37 }, (_, i) => (i - 18) / 6), strich = (l, o) => k.t.strich(l, { hand: 0, ...o }), rund = (q) => Array.from({ length: 49 }, (_, i) => { const w = i / 24 * Math.PI; return [q * Math.cos(w), hoeheBei(q), q * Math.sin(w)]; });
    const glocke = k.zeige(k.t.gruppe(k.t.drehkoerper(Array.from({ length: 25 }, (_, i) => { const q = 3 * (1 - i / 24); return [q, hoeheBei(q)]; }), { glas: true, umriss: false, kante: 0, alpha: 0.5, schatten: false }), strich(kurve.map((v) => [v, hoeheBei(v) + 0.004, 0]), { px: 2.6 }), strich(kurve.map((v) => [0, hoeheBei(v) + 0.004, v]), { px: 2.6 }), strich(rund(1), { px: 1.4 }), strich(rund(2), { px: 1.1, alpha: 0.7 }), strich(rund(3), { px: 1.8 })));
    const kasten = k.zeige(k.t.quader(1, 1, 1, { glas: true, px: 1.8, alpha: 0.5 }));
    const kreuz = k.zeige(k.t.striche(Array.from({ length: 4 }, () => [[0, 0, 0], [0, 0, 0]]), { px: 1.8 })), beine = k.zeige(k.t.striche(Array.from({ length: 4 }, () => [[0, 0, 0], [0, 0, 0]]), { px: 1.1, alpha: 0.6 }));
    const leer = (n) => Array.from({ length: n }, () => [0, 0, 0]), rahmen = k.zeige(k.f.faden(leer(5), { marke: 'frage', px: 3 })), ziel = k.zeige(k.f.faden(leer(5), { marke: 'frage', px: 3 })), hin = k.zeige(k.f.faden(Array.from({ length: 17 }, (_, i) => [i, 0, 0]), { marke: 'frage', px: 3, fluss: 4 }));
    let spitze = [0, KH, 0], halb = 1, hoch = 1; const heiss = ein.ort(HEISS.x, HEISS.y, 0), mitte = () => { const [x, , z] = ein.ort(p.x - 1, ZEILE, 0); return [x + XE, z + Z]; };
    // Steht die Glocke rechts, weicht das Schild nach links aus
    k.schild(sag('Verrauscht', 'Noisy'), () => [XE + (p.x > 15 ? 0.6 - B / 2 : B / 2 - 0.5), 0.8, Z - T / 2 + 0.2], { dx: 0, dy: -40, handy: false }); k.schild(sag('Gefiltert', 'Filtered'), [XA + B / 2 - 2.6, 0.7, Z - T / 2 + 0.2], { dx: 0, dy: -46 });
    k.schild(sag('heißes Pixel', 'hot pixel'), [heiss[0] + XE, H + 0.1, heiss[2] + Z], { dx: 34, dy: 74, handy: false }); const name = k.schild(sag('Glocke', 'Bell'), () => spitze, { dx: 0, dy: -44 });
    k.griff('x', () => [mitte()[0] + halb + 0.45, KH, mitte()[1]], { richtung: [1, 0, 0], proEinheit: 1 / F });
    let letzte = '';
    return {
      neu() {
        const r = rechne(p), xi = Math.round(p.x) - 1, i0 = ZEILE * NX + xi, [mx, mz] = mitte(), neu = letzte !== r.s; letzte = r.s;
        if (neu) ein.setze((x, y, i) => ({ h: 0.03 + r.ein.d[i] * H, grau: r.ein.d[i] }));
        aus.setze((x, y, i) => ({ h: 0.03 + r.aus.d[i] * H, grau: klemm(r.aus.d[i], 0, 1), marke: i === i0 ? 'frage' : 0, deck: 0.95 }));
        const g = p.art === 'gauss', s = p.sigma * F; halb = r.n * F / 2; hoch = g ? 2.1 * p.sigma ** -0.45 : 2.4 * r.n ** -0.45; // breiter heißt flacher, aber gestaucht
        glocke.visible = g; kasten.visible = !g; glocke.scale.set(s, hoch, s); glocke.position.set(mx, KH, mz); kasten.scale.set(2 * halb, hoch, 2 * halb); kasten.position.set(mx, KH + hoch / 2, mz);
        spitze = [mx, KH + hoch, mz];
        const ecken = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [mx + u * halb, KH, mz + v * halb]); rahmen.setze([...ecken, ecken[0]]);
        beine.setze(ecken.map(([x, y, z]) => { const u = klemm(x, XE - B / 2, XE + B / 2), v = klemm(z, Z - T / 2, Z + T / 2); return [[x, y, z], [x, u === x && v === z ? 0.3 : 0.02, z]]; }));
        // Beim Kasten zeigen zwei Streifen auf dem Deckel, dass Zeile und Spalte nacheinander genügen. Der Median hat sie nicht
        kreuz.visible = p.art === 'mittel'; const f = F / 2, y = KH + hoch + 0.01, a = halb; kreuz.setze([[[-a, y, -f], [a, y, -f]], [[-a, y, f], [a, y, f]], [[-f, y, -a], [-f, y, a]], [[f, y, -a], [f, y, a]]].map((l) => l.map(([u, h, v]) => [mx + u, h, mz + v])));
        const [ax, , az] = aus.ort(xi, ZEILE, 0), e = [ax + XA, r.aus.d[i0] * H + 0.1, az + Z], q = [(spitze[0] + e[0]) / 2, KH + hoch + 2.2, (spitze[2] + e[2]) / 2];
        ziel.setze([...aus.fenster(xi, ZEILE, 1, e[1]), aus.fenster(xi, ZEILE, 1, e[1])[0]].map(([x, h, z]) => [x + XA, h, z + Z]));
        hin.setze(Array.from({ length: 17 }, (_, j) => { const t = j / 16; return spitze.map((v, w) => v * (1 - t) ** 2 + 2 * q[w] * t * (1 - t) + e[w] * t * t); }));
        name.text = g ? sag('Glocke', 'Bell') : `${r.n} × ${r.n}`;
      },
    };
  },
};
