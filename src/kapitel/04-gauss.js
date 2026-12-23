// Gaußfilter: eine Glocke aus Gewichten wandert über das verrauschte Bild. Daneben zum Vergleich Mittelwert und Median
import { wende, gauss, gauss1, median, trennbar, summanden, zufall, normal, klemm, summe, fest } from '../rechnen.js';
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
/** Grauton wie bei z.druck, für einzelne Pixel verschiedener Größe */
const druckgrau = (v) => { const g = Math.round(22 + 230 * klemm(v, 0, 1)); return `rgb(${g - 2},${g},${g - 1})`; };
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
  grenze: 'Der Filter kennt nur Größe: Kleine Kerne verschwinden wie Rauschen. Miss Helligkeiten am Rohbild. Den Fehler kennt man hier nur, weil das Bild gerechnet ist. Alle Glocken sind gleich hoch gezeichnet, die anderen Fenster ähnlich breit gewählt.',
  frage: {
    text: 'Eine gerade Nervenfaser ist im Bild genau 1 Pixel breit. Was macht ein 3 × 3 Median mit ihr?',
    antworten: [{ t: 'Er lässt sie stehen, der Median erhält ja Kanten' }, { t: 'Er macht sie 3 Pixel breit und blasser' }, { t: 'Er löscht sie vollständig', richtig: true }],
    warum: '**Er löscht sie.** In jedem 3 × 3 Fenster liegen höchstens 3 von 9 Pixeln auf der Faser, der mittlere der sortierten Werte gehört also zum Hintergrund. Aus demselben Grund entfernt er heiße Pixel: Was weniger als die Hälfte des Fensters füllt, fällt heraus. Ein Gaußfilter mit *σ* = 1 ließe rund 40 % der Höhe stehen.',
  },
  abb: 'Das gelbe Fenster groß: Die Fläche jedes Pixels ist sein Gewicht. Heraus kommt ein Pixel des Ergebnisses. Zieh das Fenster über das Bild.',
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
  aufgabe: { text: 'Stell das Rauschen auf mindestens 0,15 und bring den Fehler nachher trotzdem unter 0,055.', geschafft: (p) => p.rauschen >= 0.149 && rechne(p).nachher < 0.055, lob: 'Zu schmal lässt Rauschen stehen, zu breit verwischt die Kerne. Das beste *σ* hängt vom Rauschen und der Kerngröße ab.' },
  demo: [
    { text: 'Das Fenster wandert. Nahe Pixel zählen viel, ferne wenig. Heraus kommt jeweils ein Pixel im Ergebnis.', dauer: 6, p: { art: 'gauss', sigma: 1.2, x: 25 } },
    { text: 'Eine breitere Glocke löscht das Rauschen, aber die Kerne zerfließen und der Fehler steigt wieder.', dauer: 7, p: { sigma: 3 } },
    { text: 'Das heiße Pixel ragt als Turm aus der Zeile. Der Gaußfilter verteilt es nur, es bleibt ein Hügel.', dauer: 7, p: { sigma: 1, rauschen: 0.03, x: HEISS.x + 1 } },
    { text: 'Der Median sortiert und nimmt den mittleren Wert. Der Turm verschwindet spurlos.', dauer: 6, p: { art: 'median' } },
  ],
  quellen: [
    { titel: 'SciPy: gaussian\\_filter', url: 'https://docs.scipy.org/doc/scipy/reference/generated/scipy.ndimage.gaussian_filter.html' },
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
    grenze: 'The filter only knows size: small nuclei vanish just like noise. Measure brightness on the raw image. The error is known here only because the image was computed. All bells are drawn equally high, the other windows are chosen about as wide.',
    frage: {
      text: 'A straight nerve fibre is exactly 1 pixel wide in the image. What does a 3 × 3 median do to it?',
      antworten: ['It leaves it alone, the median preserves edges', 'It makes it 3 pixels wide and paler', 'It erases it completely'],
      warum: '**It erases it.** In each 3 × 3 window at most 3 of 9 pixels lie on the fibre, so the middle one of the sorted values belongs to the background. For the same reason it removes hot pixels: whatever fills less than half of the window drops out. A Gaussian filter with *σ* = 1 would leave about 40 % of the height.',
    },
    abb: 'The yellow window enlarged: the area of each pixel is its weight. Out comes one pixel of the result. Drag the window across the image.',
    regler: { art: { name: 'Filter', wahl: { gauss: 'Gaussian', mittel: 'Mean', median: 'Median' } }, sigma: { name: 'Sigma *σ*' }, rauschen: { name: 'Noise' }, x: { name: 'Column *x*' } },
    aufgabe: { text: 'Set the noise to at least 0.15 and still bring the error after filtering below 0.055.', lob: 'Too narrow leaves noise behind, too wide blurs the nuclei. The best *σ* depends on the noise and the size of the nuclei.' },
    demo: [
      'The window moves. Near pixels count a lot, distant ones little. Each position gives one pixel of the result.',
      'A wider bell removes the noise, but the nuclei melt away and the error rises again.',
      'The hot pixel sticks out of the row like a tower. The Gaussian filter only spreads it out, a hill remains.',
      'The median sorts and takes the middle value. The tower vanishes without a trace.',
    ],
    quellen: ['SciPy: gaussian\\_filter', 'OpenCV: Image Filtering', 'Arias-Castro & Donoho 2009: Does median filtering truly preserve edges better than linear filtering?'],
  },
  szene(k, p) {
    return {
      male(z) {
        const r = rechne(p), { n } = r, h = z.hoch, u = z.u, eng = h || u < 20, xi = Math.round(p.x) - 1, i0 = ZEILE * NX + xi, rad = (n - 1) / 2, y0 = 1.35, bf = z.feld(NX, NY, { x: 0, y: 0, b: h ? 9.2 : 9.4 }).b, xl = h ? 0.7 : 0.8;
        const ein = z.druck(r.ein, { x: xl, y: y0, b: bf, titel: sag('Verrauscht', 'Noisy'), gitter: false }), aus = z.druck(r.aus, { x: z.B - xl - bf, y: y0, b: bf, titel: sag('Gefiltert', 'Filtered'), gitter: false });
        // Unter jedem Bild dieselbe Zeile als Höhen, die Linie ist das rauschfreie Bild: der Abstand dazwischen ist der Fehler
        const yS = ein.y + ein.h + (eng && !h ? 1.6 : 1.35), hS = h ? 4 : 19.3 - yS, H = (v) => yS + hS - 0.12 - (hS - 0.3 - 18 / u) * v, zug = (f, d) => Array.from({ length: 2 * NX }, (_, i) => [f.x + (i + 1 >> 1) * f.s, H(d[ZEILE * NX + (i >> 1)])]), wahr = basis().wahr.d;
        for (const [f, d, t] of [[ein, r.ein.d, eng ? sag('Linie: ohne Rauschen', 'Line: without noise') : sag(`Zeile ${ZEILE + 1}. Linie: ohne Rauschen`, `Row ${ZEILE + 1}. Line: without noise`)], [aus, r.aus.d, sag('Dieselbe Zeile, gefiltert', 'The same row, filtered')]]) {
          z.rechteck(f.x - 0.18, yS, f.b + 0.36, hS); z.text(t, f.x - 0.18, yS - 7 / u, { gewicht: 700, max: f.b + 0.36 }); z.stueck([[f.x, H(0)], ...zug(f, d), [f.x + f.b, H(0)]], { farbe: '#8d9691', hebung: 0 });
          if (f === aus) z.rechteck(f.x + xi * f.s, H(d[i0]), f.s, H(0) - H(d[i0]), { farbe: 'frage', rand: 'tinte', hebung: 0 }); z.linie(zug(f, wahr), { farbe: 'tinte', px: 2 });
        }
        z.text(sag('heißes Pixel', 'hot pixel'), ein.mitte(HEISS.x, 0)[0], H(1) - 5 / u, { px: 13, farbe: 'tinte', an: 'mitte' });
        // Fenster im Bild, am Rand abgeschnitten: Dort spiegelt der Filter. Der Pfeil beginnt oben, in der Zeile selbst liefe er über das heiße Pixel
        const li = Math.max(0, xi - rad), re = Math.min(NX - 1, xi + rad), [ex, ey] = ein.mitte(re + 0.5, ZEILE - rad + 0.5); z.rechteck(ein.x + li * ein.s, H(1), (re - li + 1) * ein.s, H(0) - H(1), { farbe: null, rand: 'frage', px: 2.5, hebung: 0 });
        // Das Fenster groß. Fläche je Pixel = Gewicht, oben und links die zwei Glocken. Beim Median: sortiert, das mittlere Pixel gewinnt
        const med = p.art === 'median', glocke = p.art === 'gauss', g = glocke ? gauss1(p.sigma) : new Float64Array(n).fill(1), gm = Math.max(...g), hg = 1.2;
        const werte = Float32Array.from(summanden(r.ein, { b: n, h: n, d: new Float64Array(n * n) }, xi, ZEILE), (q) => q.wert), w = { b: n, h: n, d: med ? werte.sort() : werte };
        const xm = h ? 2.4 : ein.x + ein.b + 0.95 + hg + 0.28, f = z.druck(w, { x: xm, y: h ? yS + hS + 1.45 + hg : y0 + hg + 0.3, b: h ? 6.2 : aus.x - 1.3 - xm, ton: glocke ? () => 0 : null, gitter: glocke ? false : undefined });
        if (glocke) w.d.forEach((v, i) => { const s = f.s * Math.sqrt(g[i % n] * g[Math.floor(i / n)]) / gm; if (s * u < 0.7) return; const [x, y] = f.mitte(i % n, Math.floor(i / n)); z.rechteck(x - s / 2, y - s / 2, s, s, { farbe: druckgrau(v), hebung: 0 }); });
        else if (f.s * u >= 36) z.zahlen(f, w, (v) => fest(v, 2), { px: 13 });
        z.text(med ? !h && eng ? sag(`${n} × ${n} sortiert`, `${n} × ${n} sorted`) : sag(`${n} × ${n} Werte, sortiert`, `${n} × ${n} values, sorted`) : sag('Fläche = Gewicht', 'Area = weight'), f.x - 0.18, (med ? f.y - 0.18 : h ? f.y - 0.38 - hg : ein.y - 0.18) - 7 / u, { gewicht: 700, max: h ? f.b + 0.6 : aus.x - f.x - 0.4 });
        if (!med) {
          const oben = f.y - 0.28, links = f.x - 0.28, c = glocke ? 'papier' : 'tinte', stufe = (i) => (i + 1 >> 1) * f.s, hoch = (i) => hg * g[i >> 1] / gm, reihe = Array.from({ length: 2 * n }, (_, i) => i);
          z.stueck([[f.x, oben], ...reihe.map((i) => [f.x + stufe(i), oben - hoch(i)]), [f.x + f.b, oben]]); z.stueck([[links, f.y], ...reihe.map((i) => [links - hoch(i), f.y + stufe(i)]), [links, f.y + f.h]]);
          const px = eng ? 12.5 : 15; z.text('*g*(*x*)', f.x + 0.15, oben - hg + 16 / u, { px, farbe: c }); z.text('*g*(*y*)', links - (glocke ? 0.12 : hg / 2), f.y + 16 / u, { px, farbe: c, an: glocke ? 'rechts' : 'mitte' });
        }
        // Heraus kommt ein Pixel
        const wert = { b: 1, h: 1, d: [r.aus.d[i0]] }, s = z.druck(wert, { x: h ? 13.6 : f.x + f.b - 2.6, y: h ? f.y + 0.9 : yS + 1.5, b: 2.6 }), gelb = { farbe: 'frage', px: 3, saum: true }, sm = s.x + s.b / 2; z.zahlen(s, wert, (v) => fest(v, 2), { px: 17 });
        const satz = med ? sag(`Platz ${(n * n + 1) / 2} von ${n * n}`, `rank ${(n * n + 1) / 2} of ${n * n}`) : glocke ? sag('gewichtetes Mittel', 'weighted mean') : sag(`Mittel aus ${n * n}`, `mean of ${n * n}`); z.text(satz, h ? sm : s.x + s.b + 0.18, s.y + s.h + 0.3 + 17 / u, { an: h ? 'mitte' : 'rechts', gewicht: 700, max: h ? 8 : s.x + s.b - ein.x - ein.b - 0.4 });
        if (re - li + 1 < n) z.text(sag('am Rand gespiegelt', 'mirrored at the border'), h ? sm : s.x + s.b + 0.18, s.y + s.h + 0.3 + 36 / u, { px: 13.5, an: h ? 'mitte' : 'rechts', max: h ? 8 : s.x + s.b - ein.x - ein.b - 0.4 });
        if (h) z.pfeil([f.x + f.b + 0.35, s.y + s.h / 2], [s.x - 0.35, s.y + s.h / 2], gelb);
        else { z.pfeil([ex, ey], [f.x - (med ? 0.4 : 0.55 + hg), f.y + f.h * 0.3], gelb); z.pfeil([sm, f.y + f.h + 0.1], [sm, s.y - 0.35], gelb); const [ax, ay] = aus.mitte(xi, ZEILE); z.linie([[s.x + s.b + 0.15, s.y + 0.6], [aus.x - 0.85, aus.y + aus.h * 0.72], [ax - 0.15, ay + aus.s / 2 + 0.25]], { ...gelb, glatt: true, pfeil: true }); }
        z.rahmen(ein, (li + re) / 2, ZEILE, re - li + 1, { m: n }); z.rahmen(f, rad, rad, n); if (med) z.rahmen(f, rad, rad, 1, { dick: 2.5 }); z.rahmen(s, 0, 0, 1); z.rahmen(aus, xi, ZEILE, 1, { dick: 2.5, aussen: 0.1 });
        for (const q of [ein, aus]) z.zeig(q, (x) => k.setze('x', x + 1));
      },
    };
  },
};
