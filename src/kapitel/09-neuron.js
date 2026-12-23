// Ein Kernel lernt: der Verlust über zwei Zahlen als Papierschichten von oben, darauf der Weg der Lernschritte, daneben Kernel und Antwort im selben Schritt
import { korreliere, kern, male, fest, zahl, klemm, mische } from '../rechnen.js';
import { kerne } from '../bild.js';
import { sag } from '../sprache.js';

const N = 32, BILD = kerne({ b: N, h: N, n: 3, r: 6, paare: 0, saat: 6, rauschen: 0.04, psf: 0.8, hell: 0.7 }).bild;
const mal = (z, f) => { const k = kern(z); k.d = k.d.map((v) => v * f); return k; };
const KANTE = mal([[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]], 1 / 4), GLATT = mal([[1, 2, 1], [2, 4, 2], [1, 2, 1]], 1 / 16);
// Antwort = a · U + b · V, denn eine Faltung ist linear. Das Ziel ist U, also a = 1 und b = 0
const U = korreliere(BILD, KANTE).d, V = korreliere(BILD, GLATT).d;
const H = { aa: 0, ab: 0, bb: 0 }; for (let i = 0; i < U.length; i++) { H.aa += 2 * U[i] * U[i] / U.length; H.ab += 2 * U[i] * V[i] / U.length; H.bb += 2 * V[i] * V[i] / U.length; }
const verlust = (a, b) => (H.aa * (a - 1) ** 2 + 2 * H.ab * (a - 1) * b + H.bb * b * b) / 2;
const steigung = (a, b) => [H.aa * (a - 1) + H.ab * b, H.ab * (a - 1) + H.bb * b];
/** Größte Lernrate, bei der der Fehler noch schrumpft: 2 durch die stärkste Krümmung */
const GRENZE = 2 / ((H.aa + H.bb) / 2 + Math.hypot((H.aa - H.bb) / 2, H.ab)), B0 = 0.9, MAX = 30;
let merk = { s: '' };
/** Alle Schritte vom Start aus. Hängt nur an Lernrate und Start */
function lauf(p) {
  const s = `${p.rate}|${p.a0}`; if (merk.s === s) return merk.l;
  const l = [[p.a0, B0]]; for (let i = 0; i < MAX; i++) { const [a, b] = l[i], [ga, gb] = steigung(a, b); l.push([a - p.rate * ga, b - p.rate * gb]); }
  merk = { s, l }; return l;
}
/** Stand nach p.schritt Schritten. In der Vorführung ist der Schritt gebrochen, dann liegt der Punkt zwischen zweien */
const stand = (p) => { const l = lauf(p), i = Math.min(MAX - 1, Math.floor(p.schritt)), t = p.schritt - i; return l[i].map((v, k) => mische(v, l[i + 1][k], t)); };
/** Ausschnitt der Karte und die Wurzel des Verlusts an jeder Stelle, einmal gerechnet */
const A = [-1.3, 3.1], B = [-1.2, 1.6], RASTER = 0.1, KARTE = male(44, 28, (x, y) => Math.sqrt(verlust(A[0] + (x + 0.5) * RASTER, B[1] - (y + 0.5) * RASTER)));
/** Punkte des Wegs, solange er auf der Karte liegt; der letzte Punkt sitzt sonst auf dem Rand. raus: Schritt, der die Karte verlässt */
function spur(p) {
  const l = [...lauf(p).slice(0, Math.floor(p.schritt) + 1), stand(p)], drin = ([a, b]) => a >= A[0] && a <= A[1] && b >= B[0] && b <= B[1], i = l.findIndex((q) => !drin(q)); if (i < 1) return { punkte: l, raus: 0 };
  const [v, w] = [l[i - 1], l[i]], t = Math.min(...[A, B].flatMap((r, j) => (w[j] < r[0] ? [(r[0] - v[j]) / (w[j] - v[j])] : w[j] > r[1] ? [(r[1] - v[j]) / (w[j] - v[j])] : []))); return { punkte: [...l.slice(0, i), v.map((c, j) => mische(c, w[j], t))], raus: i };
}
const kurz = (v) => (Math.abs(v) < 99.5 ? fest(Math.round(v * 1000) / 1000 + 0, 3) : zahl(v, 3)), wieviel = (v) => (v < 0.00005 ? `< ${fest(0.0001, 4)}` : v < 1 ? fest(v, 4) : v < 100 ? fest(v, 2) : zahl(v, 3));

export default {
  id: 'neuron', titel: 'Ein Kernel lernt',
  text: 'Bisher hat ein Mensch jeden Kernel vorgegeben. Ein Netz fängt mit zufälligen Gewichten an und vergleicht seine Antwort mit der Vorgabe. Der **Verlust** fasst den Fehler in einer Zahl zusammen. Seine Ableitung sagt für jedes Gewicht, in welche Richtung es bergab geht. Ein Schritt dorthin, neu rechnen, der nächste Schritt: So stellt sich der Kernel selbst ein.',
  formel: '*w* ← *w* − *η* · ∂*L*/∂*w*    *L* = Mittel((*y* − *t*)²)',
  formelText: '*w* Gewicht, *η* Lernrate, *L* Verlust über alle Pixel; *y* Antwort des Kernels, *t* Vorgabe; ∂*L*/∂*w* Steigung des Verlusts',
  begriffe: [
    ['Neuron', 'Kernel plus eine Zahl, der Bias. ReLU setzt danach Negatives auf null.'],
    ['Gradient', 'Alle Ableitungen zusammen. Er zeigt bergauf, deshalb zieht man ihn ab.'],
    ['Lernrate', 'Faktor für die Schrittweite. Zu klein dauert es lange, zu groß läuft es davon.'],
  ],
  grenze: 'Hier lernen nur zwei Zahlen: *a* für Kante, *b* für Glättung. Ohne ReLU ist die Mulde glatt und hat einen einzigen Grund. Echte Netze suchen in Millionen Richtungen auf unebenem Gelände, und ihr Gradient rauscht, weil er aus wenigen Bildern stammt.',
  frage: {
    text: 'Beim Training springt der Verlust hin und her und wird mit jedem Schritt größer. Woran liegt das am ehesten?',
    antworten: [{ t: 'Das Netz steckt in einem lokalen Minimum' }, { t: 'Es gibt zu wenige Bilder, das Netz lernt auswendig' }, { t: 'Die Lernrate ist zu groß', richtig: true }],
    warum: '**Die Lernrate ist zu groß.** Jeder Schritt springt weiter über den Grund hinaus, als er vorher davon entfernt war. In einem lokalen Minimum bliebe der Verlust stehen. Auswendiglernen senkt den Verlust beim Training sogar, es fällt erst an neuen Bildern auf. Abhilfe: Lernrate etwa durch 3 teilen und neu starten.',
  },
  abb: 'Die Karte zeigt den Verlust als Schichten, dunkel ist tief. Jeder Knick ist ein Lernschritt, der Kernel gehört zum gelben Punkt. Zieh am Start.',
  regler: [
    { id: 'rate', name: 'Lernrate *η*', min: 0.5, max: 12, schritt: 0.1, wert: 9, stellen: 1 },
    { id: 'schritt', name: 'Lernschritte', min: 0, max: MAX, schritt: 1, wert: 10 },
    { id: 'a0', name: 'Start bei *a*', min: -1, max: 2.8, schritt: 0.1, wert: -1, stellen: 1 },
  ],
  werte: (p) => { const [a, b] = stand(p); return [
    { name: sag('Verlust', 'Loss'), wert: wieviel(verlust(a, b)) },
    { name: sag('Verlust am Start', 'Loss at the start'), wert: wieviel(verlust(p.a0, B0)) },
    { name: sag('Lernrate höchstens', 'Learning rate limit'), wert: fest(GRENZE, 1) },
  ]; },
  rechnung: (p) => { const [a, b] = stand(p), [ga, gb] = steigung(a, b), z = (n, v, g) => { const f = fest(Math.abs(g), 4); return `*${n}*: ${kurz(v)} ${g < 0 ? '+' : '−'} ${fest(p.rate, 1)} · ${Math.abs(g) > 99 ? zahl(Math.abs(g), 3) : f} = ${kurz(v - p.rate * g)}`; }; return [`${sag('Nächster Schritt', 'Next step')} ${z('a', a, ga)}`, z('b', b, gb)]; },
  aufgabe: { text: 'Starte bei *a* = −1 und drücke den Verlust in höchstens 8 Schritten unter 0,002.', geschafft: (p) => p.a0 < -0.95 && p.schritt <= 8 && verlust(...stand(p)) < 0.002, lob: 'Geschafft, mit einer Lernrate knapp unter der Grenze. Kleiner kriecht der Punkt durchs Tal, größer pendelt er zwischen den Hängen.' },
  demo: [
    { text: 'Am Start ist die Antwort ein verwischtes Bild mit falschen Kanten. Der Verlust ist hoch.', dauer: 5, p: { rate: 3, schritt: 0, a0: -1 } },
    { text: 'Kleine Lernrate: erst den steilen Hang hinab, dann langsam durchs flache Tal. Der Kernel wird zum Kantenfilter.', dauer: 8, p: { schritt: 30 } },
    { text: 'Größere Lernrate: Die Schritte springen über das Tal und kommen trotzdem unten an.', dauer: 7, p: { rate: 9, schritt: 14 } },
    { text: 'Über der Grenze landet jeder Schritt höher als der vorige. Der Punkt verlässt die Karte.', dauer: 7, p: { rate: 11.4, schritt: 9 } },
  ],
  quellen: [
    { titel: 'CS231n (Stanford): Neural Networks Part 3', url: 'https://github.com/cs231n/cs231n.github.io/blob/master/neural-networks-3.md' },
    { titel: 'Rumelhart, Hinton & Williams 1986: Back-propagating errors', url: 'https://doi.org/10.1038/323533a0' },
  ],
  en: {
    titel: 'A kernel learns',
    text: 'So far a human has set every kernel. A network starts with random weights and compares its answer with the target. The **loss** sums up the error in one number. Its derivative tells each weight which way is downhill. Take a step that way, compute again, take the next step: this is how the kernel adjusts itself.',
    formel: '*w* ← *w* − *η* · ∂*L*/∂*w*    *L* = mean((*y* − *t*)²)',
    formelText: '*w* weight, *η* learning rate, *L* loss over all pixels; *y* answer of the kernel, *t* target; ∂*L*/∂*w* slope of the loss',
    begriffe: [
      ['Neuron', 'A kernel plus one number, the bias. Then ReLU sets negative values to zero.'],
      ['Gradient', 'All derivatives together. It points uphill, so you subtract it.'],
      ['Learning rate', 'Factor for the step size. Too small is slow, too large runs away.'],
    ],
    grenze: 'Only two numbers learn here: *a* for edge, *b* for smoothing. Without ReLU the basin is smooth and has a single bottom. Real networks search in millions of directions on uneven ground, and their gradient is noisy because it comes from a few images.',
    frage: {
      text: 'During training the loss jumps back and forth and grows with every step. What is the most likely reason?',
      antworten: ['The network is stuck in a local minimum', 'There are too few images, the network memorises them', 'The learning rate is too large'],
      warum: '**The learning rate is too large.** Each step overshoots the bottom and lands further away than it was before. In a local minimum the loss would stand still. Memorising even lowers the training loss and only shows up on new images. Remedy: divide the learning rate by about 3 and start again.',
    },
    abb: 'The map shows the loss as layers, dark is deep. Each corner is one learning step, the kernel belongs to the yellow point. Drag the start.',
    regler: { rate: { name: 'Learning rate *η*' }, schritt: { name: 'Learning steps' }, a0: { name: 'Start at *a*' } },
    aufgabe: { text: 'Start at *a* = −1 and push the loss below 0.002 in 8 steps or fewer.', lob: 'Done, with a learning rate just below the limit. Smaller ones crawl along the valley, larger ones swing between the slopes.' },
    demo: [
      'At the start the answer is a blurred image with wrong edges. The loss is high.',
      'Small learning rate: first down the steep slope, then slowly along the flat valley. The kernel becomes an edge filter.',
      'Larger learning rate: the steps jump across the valley and still arrive at the bottom.',
      'Above the limit each step lands higher than the one before. The point leaves the map.',
    ],
    quellen: ['CS231n (Stanford): Neural Networks Part 3', 'Rumelhart, Hinton & Williams 1986: Back-propagating errors'],
  },
  szene(k, p) {
    const drei = (d) => ({ b: 3, h: 3, d });
    return {
      male(z) {
        const h = z.hoch, u = z.u, eng = u < 20, [a, b] = stand(p), kernel = drei(KANTE.d.map((v, i) => a * v + b * GLATT.d[i])), hin = { px: 3 };
        // Karte des Verlusts von oben: a nach rechts, b nach oben, je tiefer die Schicht, desto dunkler
        const f = z.schichten(KARTE, { x: 1.6, y: h ? 1.35 : 1.5, b: h ? 13 : 13.8, stufen: 9, von: 0, bis: 0.6, ton: (t) => 0.34 + 0.58 * t, titel: eng && !h ? sag('Verlust, *a* → und *b* ↑', 'Loss, *a* → and *b* ↑') : sag('Verlust für jedes Paar *a*, *b*', 'Loss for each pair *a*, *b*') });
        const ort = ([v, w]) => [f.x + (v - A[0]) / RASTER * f.s, f.y + (B[1] - w) / RASTER * f.s], unten = f.y + f.h + 0.18 + 16 / u, eins = (v) => (v < 0 ? `−${-v}` : String(v));
        for (const v of [-1, 0, 1, 2, 3]) z.text(eins(v), ort([v, 0])[0], unten, { px: 13.5, an: 'mitte' }); for (const v of [-1, 0, 1]) z.text(eins(v), f.x - 0.18 - 7 / u, ort([0, v])[1] + 5 / u, { px: 13.5, an: 'rechts' });
        if (h || !eng) z.text(sag('→ *a* Anteil Kante    ↑ *b* Anteil Glättung', '→ *a* share of edge    ↑ *b* share of smoothing'), f.x - 0.18, unten + 19 / u, { px: 13.5, deck: 0.9, max: f.b + 0.36 });
        // Weg des Punkts, ein Knick je Lernschritt. Verlässt er die Karte, endet die Linie am Rand mit einer Spitze
        const { punkte, raus } = spur(p), weg = punkte.map(ort), start = weg[0], rechts = p.a0 > 2; if (raus) { const [v, w] = weg.slice(-2), n = Math.hypot(w[0] - v[0], w[1] - v[1]) || 1; weg[weg.length - 1] = [0, 1].map((i) => w[i] + (w[i] - v[i]) / n * 0.3); }
        if (raus) z.kreis(...ort([1, 0]), 4 / u, { rand: 'tinte' }); else z.schild(sag('kleinster Verlust', 'smallest loss'), ...ort([1.15, -0.88]), { zu: ort([1, 0]), px: 13 });
        z.linie(weg, { farbe: 'frage', px: 3, saum: true, pfeil: raus }); weg.slice(1, -1).forEach((q) => z.kreis(...q, 4 / u, { farbe: 'frage', rand: 'tinte' }));
        z.linie([start, [start[0], start[1] - 1.15]], { farbe: 'papier', px: 2, saum: true }); z.kreis(...start, 5 / u, { rand: 'tinte' }); if (weg.slice(1).every(([, y]) => y > start[1] - 0.4)) z.text('Start', start[0] + (rechts ? -18 : 18) / u, start[1] - 1.15 + 5 / u, { px: 13, farbe: 'tinte', gewicht: 700, an: rechts ? 'rechts' : 'links' }); // läuft der Weg darüber, bleibt nur der Griff
        if (raus) { const t = sag(`hinaus bei Schritt ${raus}`, `out at step ${raus}`), halb = z.textbreite(t, 13, 600) / 2 + 8 / u + 0.15; z.schild(t, klemm(weg.at(-1)[0] + 1, f.x + halb, f.x + f.b - halb), weg.at(-1)[1] < f.y ? f.y + 1.2 : f.y + f.h - 1.2, { farbe: 'frage', px: 13 }); } else z.kreis(...weg.at(-1), 8 / u, { farbe: 'frage', rand: 'tinte', px: 2 });
        z.zeig(f, (x) => k.setze('a0', A[0] + (x + 0.5) * RASTER)); k.griff('a0', start[0], start[1] - 1.15, { proEinheit: RASTER / f.s });
        // Derselbe Punkt als Kernel, darunter seine Antwort neben der Vorgabe
        const bb = z.feld(N, N, { x: 0, y: 0, b: h ? 5.4 : 5.95 }).b, by = h ? 12.95 : 13.4, kx = h ? 0.8 : 17, ax = h ? 7.95 : kx, tx = h ? 13.95 : 23.5, m = { min: -0.6, max: 0.6 }, q = z.druck(kernel, { x: kx, y: h ? by : f.y, b: h ? 5.7 : f.h, ...m }); z.text(eng ? 'Kernel' : sag('Kernel = *a* · Kante + *b* · Glättung', 'Kernel = *a* · edge + *b* · smoothing'), q.x - 0.18, q.y - 0.18 - 7 / u, { gewicht: 700, max: h ? 5 : 12.2 });
        const zpx = klemm(q.s * u * 0.3, 12, 22); kernel.d.forEach((v, i) => { const [x, y] = q.mitte(i % 3, Math.floor(i / 3)); z.text(fest(Math.abs(v) < 0.005 ? 0 : v, Math.abs(v) < 9.95 ? 2 : 0), x, y + zpx * 0.35 / u, { px: zpx, an: 'mitte', farbe: v < -0.1 ? 'papier' : 'tinte', gewicht: 600, max: q.s * 0.94 }); });
        const bild = (d, x, titel) => z.druck({ b: N, h: N, d }, { x, y: by, b: bb, titel, min: -0.53, max: 0.53, gitter: false }), ant = bild(U.map((v, i) => a * v + b * V[i]), ax, sag('Antwort *y*', 'Answer *y*')); bild(U, tx, sag('Vorgabe *t*', 'Target *t*'));
        if (h) z.pfeil([q.x + q.b + 0.35, q.y + q.h / 2], [ant.x - 0.35, q.y + q.h / 2], hin); else { const y = q.y + q.h + 0.45; z.pfeil([f.x + f.b + 0.4, q.y + q.h / 2], [q.x - 0.4, q.y + q.h / 2], hin); z.pfeil([q.x + 1, y], [q.x + 1, ant.y - (eng ? 1.6 : 1.2)], hin); z.text(eng ? sag('über das Bild', 'across the image') : sag('über das Bild geführt', 'moved across the image'), q.x + 1.5, y + 1, { px: 13.5, deck: 0.9 }); }
        // Woraus der Kernel gemischt ist: a mal Kante plus b mal Glättung
        const [ix, iy, ib] = h ? [16, f.y + 0.5, 2.6] : [26.3, f.y + 0.6, 2.5]; for (const [c, w, d, name, y] of [['a', a, KANTE.d, sag('Kante', 'edge'), iy], ['b', b, GLATT.d, sag('Glättung', 'smoothing'), iy + ib + 54 / u]]) {
          const g = z.druck(drei(d), { x: ix, y, b: ib, min: -0.5, max: 0.5, rand: 0.1, gitter: true }); z.text(name, g.x - 0.1, g.y - 0.1 - 6 / u, { px: 13.5, deck: 0.9, max: z.B - g.x }); z.text(`*${c}* ${eng && !h && Math.abs(w) > 999 ? (w > 0 ? '> 999' : '< −999') : `= ${Math.abs(w) < 9.95 ? fest(Math.abs(w) < 0.005 ? 0 : w, 2) : fest(w, 0)}`}`, g.x - 0.1, g.y + g.h + 0.1 + 17 / u, { gewicht: 700, px: eng && !h ? 13 : 15, max: z.B - 0.2 - g.x });
        }
        // Verlust über die Schritte, senkrecht gleiche Abstände je Faktor zehn
        const ex = (v) => Math.log10(Math.max(v, 1e-12)), n = Math.floor(p.schritt), l = lauf(p), reihe = [...l.slice(0, n + 1).map((q, i) => [i, ex(verlust(...q))]), [p.schritt, ex(verlust(a, b))]];
        const d = z.diagramm({ ...(h ? { x: 0.6, y: 19.8, b: 18.8, h: 3.8 } : { x: 0.6, y: by - 0.18, b: f.x + f.b + 0.18 - 0.6, h: bb + 0.36 }), titel: sag('Verlust nach jedem Schritt', 'Loss after each step'), wx: [-0.8, MAX + 0.4], wy: [-4.2, 1], mx: [0, 5, 10, 15, 20, 25, 30].map((v) => [v, String(v)]), my: (eng ? [0, -2, -4] : [1, 0, -1, -2, -3, -4]).map((v) => [v, fest(10 ** v, Math.max(0, -v))]) });
        d.kurve(reihe); d.innen(() => reihe.forEach(([x, y]) => d.punkt(x, y, { farbe: 'tinte', r: 2.5, rand: null })));
        // Über der Skala zeigt ein Pfeil nach oben
        const [x, w] = [p.schritt, reihe.at(-1)[1]], y = klemm(w, -4.2, 1); if (w > 1) z.pfeil([d.X(x), d.Y(1) + 0.95], [d.X(x), d.Y(1) - 0.15], { farbe: 'frage', px: 3, saum: true }); else d.punkt(x, y); if (!eng) z.text(wieviel(verlust(a, b)), d.X(x) + (w > 1 ? (x > 25 ? -14 : 14) : x > 25 ? 4 : 12) / u, d.Y(y) + (y > 0.8 ? 20 : x > 25 ? -15 : -7) / u, { px: 13.5, farbe: 'tinte', gewicht: 700, an: x > 25 ? 'rechts' : 'links' });
      },
    };
  },
};
