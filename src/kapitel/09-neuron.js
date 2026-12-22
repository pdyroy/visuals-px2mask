// Ein Kernel lernt: Gradientenabstieg auf der echten Verlustmulde über zwei Zahlen, daneben Kernel und Antwort im selben Schritt
import { korreliere, kern, fest, zahl, klemm, mische } from '../rechnen.js';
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
  abb: 'Rechts die Mulde: Höhe ist der Verlust für jedes Paar *a*, *b*. Jeder Knick ist ein Lernschritt. Links Kernel und Antwort zum selben Schritt.',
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
    { text: 'Größere Lernrate: Die Schritte springen über das Tal und kommen trotzdem unten an.', dauer: 7, p: { rate: 9, schritt: 14 }, kamera: { drehung: 12 } },
    { text: 'Über der Grenze landet jeder Schritt höher als der vorige. Der Punkt fliegt aus der Mulde.', dauer: 7, p: { rate: 11.4, schritt: 9 }, kamera: { drehung: 12 } },
  ],
  kamera: { hoehe: 40, drehung: -6, breite: 21.4, oben: 5 },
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
    abb: 'On the right, the basin: height is the loss for each pair *a*, *b*. Each corner is one learning step. On the left, kernel and answer at that step.',
    regler: { rate: { name: 'Learning rate *η*' }, schritt: { name: 'Learning steps' }, a0: { name: 'Start at *a*' } },
    aufgabe: { text: 'Start at *a* = −1 and push the loss below 0.002 in 8 steps or fewer.', lob: 'Done, with a learning rate just below the limit. Smaller ones crawl along the valley, larger ones swing between the slopes.' },
    demo: [
      'At the start the answer is a blurred image with wrong edges. The loss is high.',
      'Small learning rate: first down the steep slope, then slowly along the flat valley. The kernel becomes an edge filter.',
      'Larger learning rate: the steps jump across the valley and still arrive at the bottom.',
      'Above the limit each step lands higher than the one before. The point flies out of the basin.',
    ],
    quellen: ['CS231n (Stanford): Neural Networks Part 3', 'Rumelhart, Hinton & Williams 1986: Back-propagating errors'],
  },
  szene(k, p) {
    // Mulde: a von −1,3 bis 3,1 nach rechts, b von 1,6 (hinten) bis −1,2 (vorn)
    const F = 2.4, A = [-1.3, 3.1], B = [-1.2, 1.6], MX = 4.2, B0Z = -0.9, HOCH = 9.6, SB = (A[1] - A[0]) * F, ST = (B[1] - B[0]) * F, MZ = B0Z - (B[0] + B[1]) / 2 * F, FUSS = 0.12;
    const ort = (a, b, h = verlust(a, b)) => [MX + (a - (A[0] + A[1]) / 2) * F, FUSS + h * HOCH, B0Z - b * F];
    const mulde = k.zeige(k.f.gebirge(SB, ST, HOCH * 0.42, { marke: 0, linien: 1 })); mulde.position.set(MX, FUSS, MZ);
    mulde.setze((x, z) => verlust((A[0] + A[1]) / 2 + x * (A[1] - A[0]) / 2, (B[0] + B[1]) / 2 - z * (B[1] - B[0]) / 2) / 0.42);
    // Rand der Mulde und Höhenlinien: gleicher Verlust auf jeder Linie
    const saum = (von, bis) => Array.from({ length: 25 }, (_, i) => ort(mische(von[0], bis[0], i / 24), mische(von[1], bis[1], i / 24))), ecken = [[A[0], B[1]], [A[1], B[1]], [A[1], B[0]], [A[0], B[0]]];
    k.zeige(k.t.strich(ecken.flatMap((e, i) => saum(e, ecken[(i + 1) % 4])), { px: 2 })); k.zeige(k.t.striche(ecken.map((e) => [ort(...e, -FUSS / HOCH), ort(...e)]), { px: 1.6 }));
    const linien = []; for (const l of [0.0015, 0.006, 0.0135, 0.024, 0.054, 0.096, 0.15, 0.216]) for (let i = 0; i < 120; i++) { const q = [i, i + 1].map((j) => { const w = j / 60 * Math.PI, r = Math.sqrt(2 * l); return [1 + r * Math.cos(w) / Math.sqrt(H.aa), r * Math.sin(w) / Math.sqrt(H.bb)]; }); if (q.every(([a, b]) => a >= A[0] && a <= A[1] && b >= B[0] && b <= B[1])) linien.push(q.map(([a, b]) => { const o = ort(a, b); o[1] += 0.02; return o; })); }
    k.zeige(k.t.striche(linien, { px: 1.5, alpha: 0.75 }));
    // Verlässt der Punkt die Mulde, endet die Spur dort: hinten über dem Rand, vorn davor
    const raus = ([, b]) => b < B[0] || b > B[1], wo = ([a, b]) => { const x = klemm(a, A[0], A[1]), o = ort(x, klemm(b, B[0] - 0.5, B[1] + 0.25)); if (b < B[0]) o[1] = 0.9; if (b > B[1]) o[1] = 3.4; o[1] += 0.08; return o; };
    const spur = k.zeige(k.f.faden(Array.from({ length: MAX + 2 }, () => [0, 0, 0]), { marke: 'frage', px: 3 })), ecke = k.zeige(k.f.punkte(MAX + 2, { px: 8 })), ball = k.zeige(k.t.kugel(0.26, { ton: 0.9 }));
    for (const m of [spur, ecke]) m.material.uniforms.uDunkel = { value: 0 }; // bleibt auch im dunklen Raum deckend orange, sonst überstrahlt es auf der hellen Mulde zu Weiß
    // Kernel: neun Säulen auf einer Nullebene, negative hängen darunter
    const KX = -6.1, KZ = 1.05, KY = 1.25, KB = 4.3, feld = k.zeige(k.m.saeulen(3, 3, { b: KB, t: KB, luecke: 0.12 })), eben = k.zeige(k.t.quader(KB + 0.3, 0.06, KB + 0.3, { glas: true, px: 1.4 })); feld.position.set(KX, KY, KZ); eben.position.set(KX, KY, KZ);
    k.zeige(k.t.striche([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [[KX + u * KB / 2, 0, KZ + v * KB / 2], [KX + u * KB / 2, KY, KZ + v * KB / 2]]), { px: 1.3 }));
    const TB = 3.8, KIPP = 0.35, tafel = (x) => { const g = k.zeige(k.m.tafel(TB, TB, { nx: N, ny: N })); g.rotation.x = -KIPP; g.position.set(x, TB / 2 * Math.cos(KIPP) + 0.06, -4); return g; };
    const antwort = tafel(-8.05), ziel = tafel(-3.75), zeig = (g, d) => g.farben((x, y, i) => { const v = klemm(0.5 + d(i) * 0.95, 0, 1); return [v, v, v]; }); zeig(ziel, (i) => U[i]);
    k.schild(sag('Antwort *y*', 'Answer *y*'), [-8.05, TB * 0.97, -4.6], { dx: 0, dy: -28 }); k.schild(sag('Vorgabe *t*', 'Target *t*'), [-3.75, TB * 0.97, -4.6], { dx: 0, dy: -28 });
    k.schild('Kernel', [KX - KB / 2, KY, KZ + 0.6], { dx: -34, dy: -40, handy: false });
    k.schild(sag('Verlust', 'Loss'), ort(1, B[1]), { dx: 0, dy: -30 });
    // Achse am Boden vor der Mulde, die andere läuft am rechten Rand nach hinten
    const vorn = B0Z - B[0] * F + 0.45; k.zeige(k.t.pfeil([MX - SB / 2 + 0.6, 0.03, vorn], [MX + SB / 2 - 1, 0.03, vorn], { px: 1.5 }));
    k.schild(sag('*a* Kante', '*a* edge'), [MX + 0.4, 0.03, vorn], { dx: 0, dy: 16, linie: false, klein: true }); k.schild(sag('*b* Glättung', '*b* smoothing'), ort(A[1], 0.2), { dx: 44, dy: 0, klein: true, handy: false });
    k.griff('a0', () => { const o = wo([p.a0, B0]); return [o[0], o[1] + 0.1, o[2] - 0.75]; }, { richtung: [1, 0, 0], proEinheit: 1 / F });
    return {
      neu() {
        const l = lauf(p), hier = stand(p), [a, b] = hier, weg = [...l.slice(0, Math.floor(p.schritt) + 1), hier], ende = weg.findIndex(raus), punkte = (ende < 0 ? weg : weg.slice(0, ende + 1)).map(wo), n = punkte.length - 1;
        spur.setze(Array.from({ length: MAX + 2 }, (_, i) => punkte[Math.min(i, punkte.length - 1)]));
        for (let i = 0; i < MAX + 2; i++) { const q = i <= n ? punkte[i] : null; if (q) ecke.setze(i, ...q, { marke: 5 }); else ecke.setze(i, 0, -50, 0, { a: 0 }); } ecke.fertig();
        const o = punkte.at(-1); ball.position.set(o[0], o[1] + 0.16, o[2]);
        feld.setze((x, y, i) => { const w = a * KANTE.d[i] + b * GLATT.d[i]; return { h: klemm(w * 2.3, -KY + 0.06, 3), grau: w < 0 ? 0.3 : 0.97 }; });
        zeig(antwort, (i) => a * U[i] + b * V[i]);
      },
    };
  },
};
