// Pooling: zwei Zellen mit schmaler Fuge, dreimal halbiert und gleich groß gezeichnet. Die Farbe zeigt, ob die Karte noch zwei Zellen kennt, die Lupe darunter, welcher Wert aus einem Block übrig bleibt
import { male, wende, komponenten, zufall, normal, fest, klemm } from '../rechnen.js';
import { sag } from '../sprache.js';

const N = 32, STUFEN = [1, 2, 4, 8], FARBEN = [1, 2], HELL = 0.8, DUNKEL = 0.1, GRENZE = 0.5;
const rnd = zufall(4), RAUSCHEN = Array.from({ length: N * N }, () => 0.025 * normal(rnd));
const BLOCK = { max: (l) => Math.max(...l), mittel: (l) => l.reduce((a, b) => a + b, 0) / l.length };
/** Ein Oval, das eine dunkle Fuge von g Pixeln ab Spalte x in zwei Zellen teilt */
const zeichne = (g, x0) => male(N, N, (x, y, i) => klemm((((x - 15.5) / 14.9) ** 2 + ((y - 15.5) / 13) ** 2 <= 1 && !(x >= x0 && x < x0 + g) ? HELL : DUNKEL) + RAUSCHEN[i], 0, 1));
const halbiere = (b, art) => male(b.b / 2, b.h / 2, (x, y) => BLOCK[art]([0, 1, 2, 3].map((q) => b.d[(2 * y + (q >> 1)) * b.b + 2 * x + (q & 1)])));
let merk = { s: '' };
/** Vier Karten, dazu je Karte die Zellen: heller als die Grenze und zusammenhängend, von links nach rechts nummeriert */
function rechne(p) {
  const g = Math.round(p.g), x0 = Math.round(p.x), s = `${g}|${x0}|${p.art}`; if (merk.s === s) return merk;
  const bild = zeichne(g, x0), karten = [bild]; for (let i = 1; i < 4; i++) karten.push(p.art === 'dehnung' ? bild : halbiere(karten[i - 1], p.art));
  const zellen = karten.map((k) => { const c = komponenten(wende(k, (v) => (v >= GRENZE ? 1 : 0), Uint8Array), 4), links = Array(c.n + 1).fill(N); c.marken.d.forEach((m, i) => { links[m] = Math.min(links[m], i % k.b); }); const folge = links.map((_, m) => m).slice(1).sort((a, b) => links[a] - links[b]); return { b: k.b, h: k.h, n: c.n, d: c.marken.d.map((m) => (m ? FARBEN[folge.indexOf(m)] ?? 7 : 0)) }; });
  return merk = { s, g, x0, karten, zellen };
}
/** Alle Lagen einer g Pixel breiten Fuge im Block der Seite S: true, wo sie nach dem Verkleinern noch sichtbar ist */
const lagen = (g, S, art) => Array.from({ length: S }, (_, o) => {
  if (art === 'dehnung') return g >= 1;
  for (let b = 0; b * S < o + g; b++) { const dunkel = Math.max(0, Math.min(o + g, (b + 1) * S) - Math.max(o, b * S)) / S; if (art === 'max' ? dunkel === 1 : HELL - (HELL - DUNKEL) * dunkel < GRENZE) return true; } return false;
});
const sieht = (S, art) => (art === 'dehnung' ? 2 * S + 1 : 3 * S), getrennt = (p) => rechne(p).zellen.filter((z) => z.n === 2).length;

export default {
  id: 'pooling', titel: 'Das Pooling',
  text: 'Ein 3 × 3 Kernel sieht wenig. Halbiert man die Karte, sieht derselbe Kernel doppelt so weit, und die Rechnung wird billiger. **Max-Pooling** behält dafür aus je 2 × 2 Werten nur den größten. Der Preis: Schmale dunkle Fugen verschwinden, zwei Zellen verschmelzen. Vergrößern bringt die Bildgröße zurück, die Fuge nicht.',
  formel: '*P* = (*g* − *S* + 1) / *S*',
  formelText: '*P* Anteil der Lagen, in denen eine *g* Pixel breite Fuge das Max-Pooling übersteht (mindestens 0, höchstens 1), *S* Verkleinerung',
  begriffe: [
    ['Max-Pooling', 'Je 2 × 2 Werte bleibt der größte. Drei Viertel der Werte sind weg.'],
    ['Mittelwert-Pooling', 'Der Durchschnitt bleibt. Schmale Fugen werden grau, dann verblassen sie.'],
    ['Dehnung', 'Kernel mit Lücken, englisch dilation. Sieht weit, die Karte bleibt groß.'],
  ],
  grenze: 'Hier steht eine einzige Karte. Ein Netz hat viele Kanäle und kann lernen, dass einer gerade auf dunkle Fugen hell antwortet. Dann übersteht die Nachricht das Pooling, ihre genaue Stelle nicht. Dafür gibt es im U-Net die Brücken.',
  frage: {
    text: 'Zwei helle Zellen trennt eine 1 Pixel breite dunkle Fuge. Was ist nach einem 2 × 2 Max-Pooling davon übrig?',
    antworten: [{ t: 'Eine graue Fuge, halb so dunkel' }, { t: 'Nichts, sie verschwindet immer', richtig: true }, { t: 'Es kommt auf ihre Spalte an' }],
    warum: '**Nichts.** In jedem 2 × 2 Block liegt neben der Fuge mindestens ein heller Pixel, und der gewinnt. Grau würde sie beim Mittelwert. Auf die Spalte kommt es erst bei 2 Pixeln Breite an: Füllt die Fuge genau einen Block, bleibt sie, liegt sie auf zwei Blöcken, ist sie weg. Sicher ist sie ab 3 Pixeln.',
  },
  abb: 'Jede Stufe halbiert die Karte, nur Dehnung nicht. Jede Farbe ist eine gefundene Zelle. Unten die Werte im gelben Rahmen. Zieh an der Fuge.',
  regler: [
    { id: 'art', name: 'Verfahren', art: 'wahl', wahl: [['max', 'Maximum'], ['mittel', 'Mittelwert'], ['dehnung', 'Dehnung']], wert: 'max' },
    { id: 'g', name: 'Breite der Fuge *g*', min: 0, max: 10, schritt: 1, wert: 2, einheit: 'px' },
    { id: 'x', name: 'Fuge ab Spalte', min: 10, max: 18, schritt: 1, wert: 14 },
  ],
  werte: (p) => { const q = rechne(p); return [
    { name: sag('Zellen je Stufe', 'Cells per level'), wert: q.zellen.map((z) => z.n).join(', ') },
    { name: sag('Reichweite zuletzt', 'Reach in last map'), wert: `${sieht(8, p.art)} px` },
    { name: sag('Werte zuletzt', 'Values in last map'), wert: fest(p.art === 'dehnung' ? N * N : N * N / 64, 0) },
  ]; },
  rechnung: (p) => {
    const g = Math.round(p.g), z = (v) => fest(v, 2), pro = (v) => `${fest(100 * v, 0)} %`;
    if (p.art === 'max') return [2, 4].map((S) => { const v = (g - S + 1) / S; return `*S* = ${S}: *P* = (${g} − ${S} + 1) / ${S} ${v < 0 ? sag('< 0, also 0 %', '< 0, so 0 %') : v > 1 ? sag('> 1, also 100 %', '> 1, so 100 %') : `= ${pro(v)}`}`; });
    if (p.art === 'mittel') return [2, 4].map((S) => { const x0 = Math.round(p.x), d = Math.max(...Array.from({ length: N / S }, (_, b) => Math.min(x0 + g, (b + 1) * S) - Math.max(x0, b * S)), 0), v = HELL - (HELL - DUNKEL) * d / S; return `*S* = ${S}: ${d}/${S} · ${z(DUNKEL)} + ${S - d}/${S} · ${z(HELL)} = ${z(v)} ${v < GRENZE ? sag('< 0,5, Fuge', '< 0.5, gap') : sag('≥ 0,5, Zelle', '≥ 0.5, cell')}`; });
    return [`1 + 2 · 8 = 17 px ${sag('mit 9 Gewichten', 'with 9 weights')}`, sag('Preis: 1024 statt 16 Werte je Karte', 'Cost: 1024 values per map instead of 16')];
  },
  aufgabe: { text: 'Nimm das Maximum und halte die beiden Zellen auf allen vier Stufen getrennt.', geschafft: (p) => p.art === 'max' && getrennt(p) === 4, lob: 'Die Fuge füllt jetzt einen ganzen Block von 8 Pixeln Breite. In jeder Lage sicher wäre sie erst ab 15 Pixeln, nach den vier Stufen des U-Net von 2015 erst ab 31.' },
  demo: [
    { text: 'Zwei Zellen, dazwischen eine Fuge von 2 Pixeln. Jede Stufe behält aus vier Werten den größten.', dauer: 6, p: { art: 'max', g: 2, x: 14 } },
    { text: 'Nur ein Pixel weiter liegt die Fuge auf zwei Blöcken. Schon nach der ersten Stufe ist es eine Zelle.', dauer: 6, p: { x: 15 } },
    { text: 'Der Mittelwert macht die Fuge erst grau, dann verblasst sie auch.', dauer: 6, p: { art: 'mittel' } },
    { text: 'Dehnung lässt die Karte, wie sie ist, und spreizt nur den Kernel. Die Fuge bleibt, die Rechnung wird teuer.', dauer: 7, p: { art: 'dehnung' } },
  ],
  quellen: [
    { titel: 'CS231n (Stanford): Pooling Layer', url: 'https://github.com/cs231n/cs231n.github.io/blob/master/convolutional-networks.md' },
    { titel: 'Yu & Koltun 2016: Dilated Convolutions', url: 'https://arxiv.org/abs/1511.07122' },
  ],
  en: {
    titel: 'Pooling',
    text: 'A 3 × 3 kernel sees little. Halve the map, and the same kernel sees twice as far, while the computation gets cheaper. **Max pooling** keeps only the largest of each 2 × 2 values. The price: narrow dark gaps vanish and two cells merge. Enlarging brings back the image size, but not the gap.',
    formelText: '*P* share of positions in which a gap *g* pixels wide survives max pooling (at least 0, at most 1), *S* shrinking factor',
    begriffe: [
      ['Max pooling', 'Of each 2 × 2 values the largest stays. Three quarters of the values are gone.'],
      ['Average pooling', 'The mean stays. Narrow gaps turn grey, then they fade.'],
      ['Dilation', 'A kernel with holes. It sees far, and the map stays large.'],
    ],
    grenze: 'This is a single map. A network has many channels and can learn that one of them responds brightly to dark gaps. Then the message survives pooling, but not its exact place. That is what the bridges in the U-Net are for.',
    frage: {
      text: 'Two bright cells are separated by a dark gap 1 pixel wide. What is left of it after a 2 × 2 max pooling?',
      antworten: ['A grey gap, half as dark', 'Nothing, it always vanishes', 'It depends on its column'],
      warum: '**Nothing.** In each 2 × 2 block there is at least one bright pixel next to the gap, and it wins. Averaging would turn the gap grey. The column only matters at a width of 2 pixels: if the gap fills exactly one block it stays, if it lies across two blocks it is gone. From 3 pixels on it is safe.',
    },
    abb: 'Each step halves the map, except with dilation. Each colour is one cell found. Below, the values in the yellow frame. Drag the gap.',
    regler: { art: { name: 'Method', wahl: { max: 'Maximum', mittel: 'Average', dehnung: 'Dilation' } }, g: { name: 'Gap width *g*' }, x: { name: 'Gap from column' } },
    aufgabe: { text: 'Use the maximum and keep the two cells separate on all four levels.', lob: 'The gap now fills a whole block 8 pixels wide. To be safe in every position it needs 15 pixels, after the four halvings of the 2015 U-Net even 31.' },
    demo: [
      'Two cells with a gap of 2 pixels in between. Each step keeps the largest of four values.',
      'Just one pixel further on, the gap lies across two blocks. After the first step it is already a single cell.',
      'The average turns the gap grey first, then it fades as well.',
      'Dilation leaves the map as it is and only spreads the kernel. The gap stays, the computation gets expensive.',
    ],
    quellen: ['CS231n (Stanford): Pooling Layer', 'Yu & Koltun 2016: Dilated Convolutions'],
  },
  szene(k) {
    return {
      male(z, t, p) {
        const q = rechne(p), h = z.hoch, u = z.u, weit = p.art === 'dehnung', b = z.feld(N, N, { x: 0, y: 0, b: h ? 6.9 : 6.45 }).b, schritt = h ? 9.6 : (28.44 - b) / 3, ort = (i) => (h ? [0.8 + (i % 2) * schritt, 1.9 + (i >> 1) * 9.1] : [0.78 + i * schritt, Math.max(2.4, 0.8 + 37 / u)]);
        const mitte = Math.round(q.x0 + q.g / 2 - 0.5), weg = spur(q), eng = u < 20, zb = h ? 3.85 : weit && eng ? 4.9 : 4.2, yb = h ? 19.6 : 10.5, klein = { px: eng ? 12.5 : 13.5, deck: 0.9 }, lupen = [];
        const felder = STUFEN.map((S, i) => {
          const karte = q.karten[i], n = karte.b, [x, y] = ort(i), c = q.zellen[i].n, sicht = sieht(S, p.art), f = z.druck(karte, { x, y, b }), links = f.x - 0.18; z.marken(f, q.zellen[i], { hebung: 0.05, deck: 0.92 });
          // Der Kernel als Maßstab über der Karte: drei Felder breit, bei Dehnung drei Pixel mit Lücken
          const drei = [-1, 0, 1].map((j) => (weit ? mitte + j * S : klemm(weg[i][0], 1, n - 2) + j)), yk = f.y - 0.62, X = (v) => f.ecke(v, 0)[0]; if (weit) z.linie([[X(drei[0]), yk + 0.14], [X(drei[2] + 1), yk + 0.14]], { px: 1.5 }); for (const v of drei) z.rechteck(X(v) + 0.02, yk, f.s - 0.04, 0.28, { hebung: 0 });
          z.text(`${n} × ${n}, ${c} ${c === 1 ? sag('Zelle', 'cell') : sag('Zellen', 'cells')}`, links, f.y - (h ? 0.95 : 0.62 + 26 / u), { gewicht: 700, px: eng && !h ? 13 : 15, max: h ? 9 : b + 1 }); const blick = sag(`Kernel sieht ${sicht}\u00a0px`, `Kernel sees ${sicht}\u00a0px`), l = lagen(q.g, S, p.art), ja = l.filter(Boolean).length;
          if (!h) z.text(blick, links, f.y - 0.62 - 7 / u, klein); else { const x = f.x + f.b + 0.3, y = z.absatz(blick, x, f.y + 0.6, 2.4, { px: 12 }); if (i) z.absatz(sag(`Fuge bleibt: ${ja}\u00a0von\u00a0${S} Lagen`, `Gap stays: ${ja}\u00a0of\u00a0${S} places`), x, y + 1.3, 2.4, { px: 12 }); }
          return f;
        });
        // Lupe: die vier Werte eines Blocks, am Ende der eine Wert, der übrig ist; bei Dehnung die neun Werte unter dem Kernel
        STUFEN.forEach((S, i) => {
          const f = felder[i], karte = q.karten[i], [u0, v0] = weg[i], [a, e, m, s] = weit ? [mitte - S, 16 - S, 3, S] : i < 3 ? [u0 & ~1, v0 & ~1, 2, 1] : [u0, v0, 1, 1], w = { b: m, h: m, d: Array.from({ length: m * m }, (_, j) => karte.d[(e + Math.floor(j / m) * s) * karte.b + a + (j % m) * s]) }, lb = m === 1 ? zb / 2 : zb;
          const l = z.druck(w, { x: h ? 0.8 + i * 4.86 + (weit ? 0 : 0.3 * i) : f.x + (b - lb) / 2, y: yb + (zb - lb) / 2, b: lb }), breit = (m - 1) * s + 1, mx = a + (breit - 1) / 2, my = e + (breit - 1) / 2;
          if (!h) faden(z, { x: f.x + a * f.s, y: f.y + e * f.s, b: breit * f.s, h: breit * f.s }, l);
          if (weit && i) for (let j = 0; j < 9; j++) z.rahmen(f, a + (j % 3) * s, e + Math.floor(j / 3) * s, 1, { dick: 2 }); else z.rahmen(f, mx, my, breit, { dick: 2.5 });
          z.zahlen(l, w, (v) => fest(v, weit && eng ? 1 : 2), { px: klemm(l.s * u * 0.33, 12, 15) }); z.rahmen(l, (m - 1) / 2, (m - 1) / 2, m, { dick: 2.5, aussen: 0.09 }); if (!weit && i && i < 3) z.rahmen(l, u0 - a, v0 - e, 1, { dick: 2, aussen: -(eng ? 1 : 3.5) / u }); lupen.push(l);
          if (!weit && i) { const v = lupen[i - 1], y = l.y + l.h / 2, x0 = v.x + v.b + 0.35, x1 = l.x - 0.4; z.pfeil([x0, y], [x1, y], { px: 3 }); if (!h) z.text(p.art === 'max' ? (eng ? 'Max.' : 'Maximum') : eng ? sag('Mittel', 'Mean') : sag('Mittelwert', 'Average'), (x0 + x1) / 2, y - 0.4, { px: eng ? 12.5 : 13.5, an: 'mitte', max: schritt - zb - 0.8 }); }
        });
        // Alle Lagen der Fuge im Block, ausgefüllt, wo sie übersteht; gelb die jetzige
        if (!h) {
          const y = 17.4; z.text(sag('Fuge bleibt', 'Gap survives'), felder[0].x - 0.18, y - 0.5, { gewicht: 700 }); if (eng) z.text(sag('gelb: jetzige Lage', 'yellow: current'), felder[0].x - 0.18, y + 0.6, { ...klein, max: b }); else z.absatz(sag('Jedes Kästchen ist eine Lage im Block, gelb die jetzige.', 'Each box is one position in the block, yellow the current one.'), felder[0].x - 0.18, y + 0.45, b + 0.9, { px: 13.5 });
          STUFEN.slice(1).forEach((S, i) => {
            const f = felder[i + 1], l = lagen(q.g, S, p.art), s = Math.min(f.b / 8, 0.8), n = l.filter(Boolean).length, kasten = (o, w) => z.rechteck(f.x + o * s, y, s - 0.12, s - 0.12, { hebung: 0, ...w });
            z.text(sag(`in ${n} von ${S} Lagen`, `in ${n} of ${S} positions`), f.x - 0.18, y - 0.5, { gewicht: 700, max: b + 0.5 }); l.forEach((ja, o) => kasten(o, { farbe: ja ? 'papier' : null, rand: 'papier' })); kasten(q.x0 % S, { farbe: null, rand: 'frage', px: 3 });
          });
        }
        // Ganz außen kann die Fuge bleiben und trotzdem die rechte Zelle verschwinden, weil sie zu schmal für einen Block ist
        const schmal = STUFEN.some((S, i) => i && q.g && q.zellen[i].n < 2 && lagen(q.g, S, p.art)[q.x0 % S]) && sag('Rechts bleibt zu wenig Zelle für einen Block.', 'Too little cell is left on the right for a block.'); if (h) z.text(schmal || (weit ? sag('Die gelben Pixel, vergrößert', 'The yellow pixels, enlarged') : sag('Der gelbe Rahmen, vergrößert', 'The yellow frame, enlarged')), 0.62, yb - 0.6, { gewicht: 700, max: 18.6 }); else if (schmal) z.text(schmal, 29.2, 19.3, { ...klein, an: 'rechts' });
        const f = felder[0]; z.zeig(f, (x) => k.setze('x', x - Math.floor((q.g - 1) / 2))); k.griff('x', f.x + (q.x0 + q.g / 2) * f.s, f.y + f.h, { proEinheit: 1 / f.s });
      },
    };
  },
};
/** Zwei Fäden vom Rahmen im Bild zur Lupe darunter */
function faden(z, a, l) { for (const r of [0, 1]) z.linie([[a.x + r * a.b, a.y + a.h], [l.x + r * l.b, l.y]], { farbe: 'frage', px: 1.6, saum: true, deck: 0.9 }); }
/** Ein Pixel der Fuge von Stufe zu Stufe: die Spalte, in der die Fuge am längsten dunkel bleibt, in Zeile 16. [Spalte, Zeile] je Karte */
function spur({ g, x0, karten }) {
  let best = null, lang = -1; for (let j = 0; j < Math.max(1, g); j++) { const l = STUFEN.map((S, i) => [Math.min(karten[i].b - 1, Math.floor((x0 + j) / S)), 16 / S]); let n = 0; while (n < 4 && karten[n].d[l[n][1] * karten[n].b + l[n][0]] < GRENZE) n++; if (n > lang) { lang = n; best = l; } }
  return best;
}
