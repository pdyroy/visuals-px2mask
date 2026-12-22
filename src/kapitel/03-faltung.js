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
const z = (v) => fest(Math.abs(v) < 0.005 ? 0 : v, 2);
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
  abb: 'Links das Bild, rechts das Ergebnis, Höhe ist Grauwert. Dazwischen der Kernel: helle Felder zählen positiv, dunkle negativ. Zieh ihn über das Bild.',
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
  aufgabe: { text: 'Finde mit dem Kantenkernel eine der Stellen mit dem stärksten Ausschlag.', geschafft: (p) => p.kernel === 'kante' && Math.abs(lies(p).aus) > 0.93 * HOCH, lob: 'Gefunden, am Rand einer Zelle. In gleichmäßigen Flächen heben sich die Gewichte auf, nur an senkrechten Kanten bleibt etwas übrig.' },
  demo: [
    { text: 'Neun Pixel hinein, einer heraus. Der Mittelwertkernel zählt alle Nachbarn gleich.', dauer: 5, p: { kernel: 'mittel', x: 3, y: 5 } },
    { text: 'Der Kernel wandert, jede Lage liefert ein Pixel. Das Rauschen wird schwächer, Kanten werden weich.', dauer: 6, p: { x: 10 }, kamera: { hoehe: 34, drehung: -14 } },
    { text: 'Andere Gewichte, andere Wirkung: links negativ, rechts positiv. Flächen werden null, Kanten schlagen aus.', dauer: 6, p: { kernel: 'kante', x: 3 }, kamera: { hoehe: 26, drehung: 10 } },
    { text: 'Beim Schärfen zählt die Mitte fünffach und die vier Nachbarn gehen ab. Auch das Rauschen wächst.', dauer: 6, p: { kernel: 'scharf', x: 8, y: 6 } },
  ],
  kamera: { hoehe: 32, drehung: -6, breite: 20.6, oben: 8 },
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
    abb: 'The image on the left, the result on the right, height is grey value. In between the kernel: light cells count positive, dark ones negative. Drag it.',
    regler: { kernel: { name: 'Kernel', wahl: { mittel: 'Mean', scharf: 'Sharpen', kante: 'Edge' } }, x: { name: 'Column *x*' }, y: { name: 'Row *y*' } },
    aufgabe: { text: 'Use the edge kernel to find one of the spots with the strongest response.', lob: 'Found it, at the rim of a cell. In even areas the weights cancel out, only vertical edges leave something behind.' },
    demo: [
      'Nine pixels in, one out. The mean kernel counts all neighbours equally.',
      'The kernel moves, each position gives one pixel. Noise fades, edges turn soft.',
      'Different weights, different effect: negative left, positive right. Flat areas give zero, edges respond.',
      'For sharpening the centre counts five times and the four neighbours are subtracted. Noise grows too.',
    ],
  },
  szene(k, p) {
    const S = 8.2, F = S / N, H = 3.1, Z = -1.1, XE = -5.5, XA = 5.5, NULL = 1.5;
    const ein = k.zeige(k.m.saeulen(N, N, { b: S, t: S })), aus = k.zeige(k.m.saeulen(N, N, { b: S, t: S })); ein.position.set(XE, 0, Z); aus.position.set(XA, NULL, Z);
    ein.setze((x, y, i) => ({ h: 0.04 + BILD.d[i] * H, grau: BILD.d[i] }));
    // Nullebene des Ergebnisses: negative Werte hängen darunter
    const eben = k.zeige(k.t.quader(S + 0.3, 0.06, S + 0.3, { glas: true, px: 1.3 })); eben.position.set(XA, NULL, Z); const bein = k.t.striche([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [[XA + u * S / 2, 0, Z + v * S / 2], [XA + u * S / 2, NULL, Z + v * S / 2]]), { px: 1.3 }); k.zeige(bein);
    const g = k.zeige(k.t.gruppe()), KH = 5.6, feld = k.m.saeulen(3, 3, { b: 3 * F, t: 3 * F, luecke: 0.1 }), rahmen = k.t.quader(3 * F + 0.12, 0.05, 3 * F + 0.12, { glas: true, px: 1.6 }); feld.position.y = 0.05; g.add(rahmen, feld);
    const faeden = k.zeige(k.t.striche(Array.from({ length: 9 }, () => [[0, 0, 0], [0, 0, 0]]), { px: 1.1, alpha: 0.7 })), hin = k.zeige(k.f.faden(Array.from({ length: 17 }, (_, i) => [i, 0, 0]), { marke: 'frage', px: 3, fluss: 4 }));
    const fenster = k.zeige(k.f.faden(Array.from({ length: 5 }, () => [0, 0, 0]), { marke: 'frage', px: 3 })), ziel = k.zeige(k.f.faden(Array.from({ length: 5 }, () => [0, 0, 0]), { marke: 'frage', px: 3 }));
    // Steht der Kernel links, weicht das Schild in die rechte Ecke aus
    k.schild(sag('Bild', 'Image'), () => [XE + (p.x > 6 ? -S / 2 : S / 2 - 0.4), 1.2, Z - S / 2], { dx: 0, dy: -52 }); k.schild(sag('Ergebnis', 'Result'), [XA + S / 2, NULL, Z - S / 2], { dx: 0, dy: -70 }); k.schild('Kernel', () => [g.position.x, KH + 0.5, g.position.z], { dx: 0, dy: -44 });
    k.griff('x', () => [g.position.x + 1.6 * F + 0.5, KH, g.position.z], { richtung: [1, 0, 0], proEinheit: 1 / F });
    k.griff('y', () => [g.position.x, KH, g.position.z + 1.6 * F + 0.5], { richtung: [0, 0, 1], proEinheit: 1 / F });
    let letzte = '';
    const um = (r, x, y, n, h, ox, oy) => { const q = r.fenster(x, y, n, h).map(([a, b, c]) => [a + ox, b + oy, c + Z]); return [...q, q[0]]; };
    return {
      neu() {
        const { x, y, i, aus: wert } = lies(p), kr = KERNEL[p.kernel], er = ERGEBNIS[p.kernel];
        if (letzte !== p.kernel) { letzte = p.kernel; const m = Math.max(...kr.d.map(Math.abs)); feld.setze((u, v, q) => ({ h: kr.d[q] / m * (p.kernel === 'mittel' ? 0.35 : 0.85), grau: kr.d[q] < 0 ? 0.18 : kr.d[q] === 0 ? 0.62 : 0.98 })); }
        aus.setze((u, v, q) => ({ h: er.d[q] * H * 0.8, grau: p.kernel === 'kante' ? 0.5 + 0.7 * er.d[q] : klemm(er.d[q], 0, 1), marke: q === i ? 'frage' : 0, deck: 0.9 }));
        const [gx, , gz] = ein.ort(x, y, 0); g.position.set(gx + XE, KH, gz + Z);
        const oben = Math.max(...lies(p).teile.map((q) => BILD.d[klemm(q.y, 0, N - 1) * N + klemm(q.x, 0, N - 1)])) * H + 0.12;
        fenster.setze(um(ein, x, y, 3, oben, XE, 0)); ziel.setze(um(aus, x, y, 1, Math.max(wert * H * 0.8, 0) + 0.06, XA, NULL));
        faeden.setze(Array.from({ length: 9 }, (_, q) => { const u = q % 3 - 1, v = Math.floor(q / 3) - 1, a = klemm(x + u, 0, N - 1), b = klemm(y + v, 0, N - 1); const [px, , pz] = ein.ort(a, b, 0); return [[px + XE, 0.06 + BILD.d[b * N + a] * H, pz + Z], [g.position.x + u * F, KH, g.position.z + v * F]]; }));
        const [ax, , az] = aus.ort(x, y, 0), e = [ax + XA, NULL + Math.max(wert * H * 0.8, 0) + 0.1, az + Z]; const a0 = [g.position.x, KH + 0.3, g.position.z], m = [(a0[0] + e[0]) / 2, 8.6, (a0[2] + e[2]) / 2]; hin.setze(Array.from({ length: 17 }, (_, q) => { const f = q / 16; return a0.map((v, w) => v * (1 - f) ** 2 + 2 * m[w] * f * (1 - f) + e[w] * f * f); }));
      },
    };
  },
};
