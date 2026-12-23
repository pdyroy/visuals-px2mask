// Kernel: ein kleines Gitter aus Gewichten wandert über das Bild, jede Lage ergibt ein Ergebnispixel
import { korreliere, summanden, kern, klemm, fest, summe, wende } from '../rechnen.js';
import { kerne } from '../bild.js';
import { sag } from '../sprache.js';

// Auf zwei Stellen gerundet, damit die Rechnung im Blatt mit den gezeigten Zahlen aufgeht
const N = 12, BILD = wende(kerne({ b: N, h: N, n: 2, r: 2.7, paare: 0, saat: 6, rauschen: 0.045, psf: 0.7, hell: 0.72 }).bild, (v) => Math.round(v * 100) / 100);
const mal = (z, f) => { const k = kern(z); k.d = k.d.map((v) => v * f); return k; };
const KERNEL = { mittel: mal([[1, 1, 1], [1, 1, 1], [1, 1, 1]], 1 / 9), kante: mal([[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]], 1 / 4), scharf: kern([[0, -1, 0], [-1, 5, -1], [0, -1, 0]]) };
const ERGEBNIS = Object.fromEntries(Object.entries(KERNEL).map(([n, k]) => [n, korreliere(BILD, k)]));
const HOCH = Math.max(...ERGEBNIS.kante.d.map(Math.abs));
const lies = (p) => { const x = Math.round(p.x) - 1, y = Math.round(p.y) - 1; return { x, y, i: y * N + x, aus: ERGEBNIS[p.kernel].d[y * N + x], teile: summanden(BILD, KERNEL[p.kernel], x, y) }; };
/** Zwei Stellen, ohne negative Null */
const z2 = (v) => fest(Math.abs(v) < 0.005 ? 0 : v, 2);
const z = z2;
/** Rechenweg: erst addieren, dann teilen, so wie man es im Kopf macht */
const weg = (p) => {
  const { teile, aus, i } = lies(p), s = (l) => summe(l.map((q) => q.wert));
  if (p.kernel === 'mittel') return `(${z(teile[0].wert)} + ${z(teile[1].wert)} + … + ${z(teile[8].wert)}) / 9 = ${z(s(teile))} / 9 = ${z(aus)}`;
  if (p.kernel === 'kante') { const r = summe(teile.filter((q) => q.gewicht > 0).map((q) => q.gewicht * q.wert)); return `(${sag('rechts', 'right')} ${z(4 * r)} − ${sag('links', 'left')} ${z(4 * (r - aus))}) / 4 = ${z(aus)}`; }
  return `5 · ${z(BILD.d[i])} − ${z(5 * BILD.d[i] - aus)} = ${z(aus)}`;
};

export default {
  id: 'faltung', titel: 'Der Kernel',
  text: 'Ein Kernel ist ein kleines Gitter aus Gewichten. Man legt ihn auf das Bild, multipliziert jedes Gewicht mit dem Pixel darunter und addiert alles. Heraus kommt *ein* Pixel des neuen Bildes. Dann rückt der Kernel weiter. Überall gelten dieselben Gewichte, und sie allein entscheiden, ob das Ergebnis glättet, schärft oder Kanten zeigt.',
  formel: '*g*(*x*, *y*) = Σ *k*(*i*, *j*) · *f*(*x* + *i*, *y* + *j*)',
  formelText: '*f* Bild, *k* Kernel, *g* Ergebnis; *i* und *j* laufen über alle Felder des Kernels, die Mitte ist (0, 0)',
  begriffe: [
    ['Kernel', 'Kleines Gitter aus Gewichten, meist 3 × 3 oder 5 × 5.'],
    ['Faltung', 'Streng genommen dreht sie den Kernel vorher um 180°. CNNs lassen das weg.'],
    ['Rand', 'Außerhalb des Bildes fehlen Pixel. Man spiegelt, wiederholt oder nimmt null.'],
  ],
  grenze: 'Hier wird am Rand gespiegelt. Andere Programme wiederholen den Randpixel oder nehmen null, dann weichen die Ergebnisse am Rand ab. Ein Kernel sieht nur seine Nachbarschaft: Ob ein Pixel zu einer Zelle gehört, kann er allein nicht wissen.',
  frage: {
    text: 'Ein Bild hat überall den Wert 100, außerhalb gilt null. Was macht ein 3 × 3 Mittelwertfilter aus dem Eckpixel?',
    antworten: [{ t: 'Es bleibt 100, das Bild ist ja überall gleich' }, { t: 'Es sinkt auf etwa 44', richtig: true }, { t: 'Es sinkt auf etwa 89' }],
    warum: '**Es sinkt auf etwa 44.** In der Ecke liegen nur vier der neun Felder auf dem Bild, die anderen fünf treffen auf null: 4 · 100 / 9 = 44,4. An den Kanten sind es sechs von neun, also 66,7. Ein Schwellwert würde dort Zellen abschneiden. Deshalb gehört die Randbehandlung in jeden Methodenteil.',
  },
  abb: 'Oben links das Bild, rechts das Ergebnis. Unten die Rechnung für ein Pixel. Zieh den gelben Rahmen über das Bild.',
  regler: [
    { id: 'kernel', name: 'Kernel', art: 'wahl', wahl: [['mittel', 'Mittelwert'], ['scharf', 'Schärfen'], ['kante', 'Kante']], wert: 'mittel' },
    { id: 'x', name: 'Spalte *x*', min: 1, max: N, schritt: 1, wert: 4 },
    { id: 'y', name: 'Zeile *y*', min: 1, max: N, schritt: 1, wert: 6 },
  ],
  werte: (p) => { const q = lies(p); return [
    { name: sag('Pixel vorher', 'Pixel before'), wert: z(BILD.d[q.i]) },
    { name: sag('Pixel nachher', 'Pixel after'), wert: z(q.aus) },
    { name: sag('Summe der Gewichte', 'Sum of weights'), wert: fest(summe(KERNEL[p.kernel].d), 0) },
  ]; },
  rechnung: (p) => [weg(p)],
  aufgabe: { text: 'Finde mit dem Kantenkernel eine der Stellen mit dem stärksten Ausschlag.', geschafft: (p) => p.kernel === 'kante' && Math.abs(lies(p).aus) > 0.93 * HOCH, lob: 'Gefunden, am Rand einer Zelle. In gleichmäßigen Flächen heben sich die Gewichte auf, an senkrechten Kanten nicht.' },
  demo: [
    { text: 'Neun Pixel hinein, einer heraus. Der Mittelwertkernel zählt alle Nachbarn gleich.', dauer: 5, p: { kernel: 'mittel', x: 3, y: 5 } },
    { text: 'Der Kernel wandert, jede Lage liefert ein Pixel. Das Rauschen wird schwächer, Kanten werden weich.', dauer: 6, p: { x: 10 } },
    { text: 'Andere Gewichte, andere Wirkung: links negativ, rechts positiv. Flächen werden null, Kanten schlagen aus.', dauer: 6, p: { kernel: 'kante', x: 3 } },
    { text: 'Beim Schärfen zählt die Mitte fünffach und die vier Nachbarn gehen ab. Auch das Rauschen wächst.', dauer: 6, p: { kernel: 'scharf', x: 8, y: 6 } },
  ],
  quellen: [
    { titel: 'PyTorch: Conv2d', url: 'https://pytorch.org/docs/stable/generated/torch.nn.Conv2d' },
    { titel: 'OpenCV: Image Filtering', url: 'https://docs.opencv.org/5.0/main_modules/imgproc_filter.html' },
  ],
  en: {
    titel: 'The kernel',
    text: 'A kernel is a small grid of weights. Lay it on the image, multiply each weight by the pixel below and add everything up. The result is *one* pixel of the new image. Then the kernel moves on. The same weights apply everywhere, and they alone decide whether the result is smoothed, sharpened or shows edges.',
    formelText: '*f* image, *k* kernel, *g* result; *i* and *j* run over all cells of the kernel, the centre is (0, 0)',
    begriffe: [
      ['Kernel', 'Small grid of weights, mostly 3 × 3 or 5 × 5.'],
      ['Convolution', 'Strictly speaking it first turns the kernel by 180°. CNNs skip that.'],
      ['Border', 'Outside the image there are no pixels. You mirror, repeat or use zero.'],
    ],
    grenze: 'Here the border is mirrored. Other programs repeat the border pixel or use zero, so results differ near the border. A kernel only sees its neighbourhood: on its own it cannot know whether a pixel belongs to a cell.',
    frage: {
      text: 'An image has the value 100 everywhere, outside it is zero. What does a 3 × 3 mean filter do to the corner pixel?',
      antworten: ['It stays 100, the image is the same everywhere', 'It drops to about 44', 'It drops to about 89'],
      warum: '**It drops to about 44.** In the corner only four of the nine cells lie on the image, the other five hit zero: 4 · 100 / 9 = 44.4. Along the edges it is six out of nine, so 66.7. A threshold would cut off cells there. That is why border handling belongs in every methods section.',
    },
    abb: 'Image at the top left, result at the top right. Below, the sum for one pixel. Drag the yellow frame across the image.',
    regler: { kernel: { name: 'Kernel', wahl: { mittel: 'Mean', scharf: 'Sharpen', kante: 'Edge' } }, x: { name: 'Column *x*' }, y: { name: 'Row *y*' } },
    aufgabe: { text: 'Use the edge kernel to find one of the spots with the strongest response.', lob: 'Found it, at the rim of a cell. In even areas the weights cancel out, at vertical edges they do not.' },
    demo: [
      'Nine pixels in, one out. The mean kernel counts all neighbours equally.',
      'The kernel moves, each position gives one pixel. Noise fades, edges turn soft.',
      'Different weights, different effect: negative left, positive right. Flat areas give zero, edges respond.',
      'For sharpening the centre counts five times and the four neighbours are subtracted. Noise grows too.',
    ],
  },
  szene(k, p) {
    const drei = (l) => ({ b: 3, h: 3, d: Float32Array.from(l) }), g = { mittel: () => '1/9', kante: (v) => (v ? `${v < 0 ? '−' : ''}${Math.abs(v) > 0.3 ? '1/2' : '1/4'}` : '0'), scharf: (v) => (v < 0 ? `−${-v}` : String(v)) };
    return {
      male(z) {
        const { x, y, i, aus, teile } = lies(p), h = z.hoch, eng = !h && z.u < 20, kr = KERNEL[p.kernel], kante = p.kernel === 'kante', w = Math.max(...kr.d.map(Math.abs)), setze = (u, v) => { k.setze('x', u + 1); k.setze('y', v + 1); };
        const ein = z.druck(BILD, { x: h ? 0.5 : 1, y: 1.5, b: h ? 9 : eng ? 9.2 : 11.5, titel: sag('Bild', 'Image') }), raus = z.druck(ERGEBNIS[p.kernel], { x: h ? 10.5 : 17.5, y: 1.5, b: h ? 9 : eng ? 9.2 : 11.5, titel: sag('Ergebnis', 'Result'), min: kante ? -HOCH : 0, max: kante ? HOCH : 1 });
        // Auf kleinen Fenstern bekommen die Tabellen mehr Platz, damit die Zahlen lesbar bleiben
        const b = h ? 5.6 : eng ? 6.4 : 4.6, yr = h ? 13.2 : eng ? 13.2 : 14.9, xs = h ? [0.6, 7.2, 13.8] : eng ? [0.6, 8.7, 16.8] : [1.8, 8.8, 15.8], ym = yr + b / 2 + 0.3, summeX = h ? 15.4 : eng ? 25.6 : 25.2, summeY = h ? 20.5 : yr + b / 2 - 1.3, px = h || eng ? 13 : 15;
        // Fenster am Rand abgeschnitten: Was außerhalb läge, wird gespiegelt
        const li = Math.max(0, x - 1), re = Math.min(N - 1, x + 1), ob = Math.max(0, y - 1), un = Math.min(N - 1, y + 1), n = re - li + 1, m = un - ob + 1;
        // Weg der Zahlen: Fenster, Ausschnitt, Gewichte, Produkte, Summe, Ergebnispixel
        const [fx] = ein.mitte(x, y), [ax, ay] = raus.mitte(x, y);
        z.pfeil([fx, ein.y + (un + 1) * ein.s], [xs[0] + b / 2, yr - 0.33 - 22 / z.u], { farbe: 'frage', px: 3, saum: true, bogen: 0.06 });
        const a = z.druck(drei(teile.map((q) => q.wert)), { x: xs[0], y: yr, b, titel: sag('Ausschnitt', 'Window') }), c = z.druck(drei(kr.d), { x: xs[1], y: yr, b, titel: sag('Gewichte', 'Weights'), min: -w, max: w }), e = z.druck(drei(teile.map((q) => q.wert * q.gewicht)), { x: xs[2], y: yr, b, titel: sag('Produkte', 'Products'), min: kante ? -0.5 : p.kernel === 'mittel' ? 0 : -1, max: kante ? 0.5 : p.kernel === 'mittel' ? 0.16 : 4 });
        // Wie z.zahlen, nur bis fast an den Rand des Feldes: Sonst schrumpft jede Zahl mit Minuszeichen unter 12 Punkte
        const zahlen = (f, l, text, min, max) => l.forEach((v, j) => { const [u, o] = f.mitte(j % 3, Math.floor(j / 3)); z.text(text(v), u, o + px * 0.35 / z.u, { px, an: 'mitte', gewicht: 600, max: f.s * 0.97, farbe: (v - min) / (max - min) < 0.5 ? 'papier' : 'tinte' }); });
        zahlen(a, teile.map((q) => q.wert), z2, 0, 1); zahlen(c, Array.from(kr.d), g[p.kernel], -w, w); zahlen(e, teile.map((q) => q.wert * q.gewicht), z2, kante ? -0.5 : p.kernel === 'mittel' ? 0 : -1, kante ? 0.5 : p.kernel === 'mittel' ? 0.16 : 4);
        if (n < 3 || m < 3) { const t = sag('Am Rand wird gespiegelt.', 'Mirrored at the border.'); if (h) z.text(t, xs[0] - 0.18, yr + b + 0.18 + 18 / z.u, { px: 13.5 }); else z.absatz(t, ein.x + ein.b + 0.8, 2.3, raus.x - ein.x - ein.b - 1.4); }
        z.text('×', (xs[0] + b + xs[1]) / 2, ym, { px: h ? 24 : 30, an: 'mitte', gewicht: 700 }); z.text('=', (xs[1] + b + xs[2]) / 2, ym, { px: h ? 24 : 30, an: 'mitte', gewicht: 700 });
        if (h) z.pfeil([summeX + 1.3, yr + b + 0.35], [summeX + 1.3, summeY - 0.45], { px: 3 }); else z.pfeil([summeX + 1.3, summeY - 0.2], [ax, ay + 0.5 * raus.s + 0.1], { farbe: 'frage', px: 3, saum: true, bogen: -0.04 });
        const s = z.druck({ b: 1, h: 1, d: [aus] }, { x: summeX, y: summeY, b: 2.6, unten: h ? '' : sag('Summe', 'Sum'), min: kante ? -HOCH : 0, max: kante ? HOCH : 1, rand: 0.12 }); z.zahlen(s, { b: 1, h: 1, d: [aus] }, (v) => z2(v), { px: 16, min: kante ? -HOCH : 0, max: kante ? HOCH : 1 });
        if (h) z.text(sag('Summe, ein Pixel im Ergebnis', 'Sum, one pixel of the result'), summeX - 0.7, summeY + 1.5, { an: 'rechts', gewicht: 700 }); else z.text('=', (xs[2] + b + summeX) / 2, ym, { px: h ? 24 : 30, an: 'mitte', gewicht: 700 }); z.rahmen(s, 0, 0, 1);
        z.rahmen(ein, (li + re) / 2, (ob + un) / 2, n, { m }); z.rahmen(a, 1, 1, 3); z.rahmen(raus, x, y, 1); z.zeig(ein, setze); z.zeig(raus, setze);
      },
    };
  },
};
