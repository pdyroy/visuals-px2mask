// Pooling: zwei Zellen mit schmaler Fuge, dreimal halbiert. Die Farbe zeigt, ob die Karte noch zwei Zellen kennt oder nur noch eine
import { male, wende, komponenten, zufall, normal, fest, klemm } from '../rechnen.js';
import { sag } from '../sprache.js';

const N = 32, STUFEN = [1, 2, 4, 8], FARBEN = [2, 4], HELL = 0.8, DUNKEL = 0.1, GRENZE = 0.5;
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
  const zellen = karten.map((k) => { const c = komponenten(wende(k, (v) => (v >= GRENZE ? 1 : 0), Uint8Array), 4), links = Array(c.n + 1).fill(N); c.marken.d.forEach((m, i) => { links[m] = Math.min(links[m], i % k.b); }); const folge = links.map((_, m) => m).slice(1).sort((a, b) => links[a] - links[b]); return { n: c.n, d: c.marken.d.map((m) => (m ? FARBEN[folge.indexOf(m)] ?? 7 : 0)) }; });
  return merk = { s, g, x0, karten, zellen };
}
/** Anteil der Lagen, in denen eine Fuge der Breite g nach Verkleinerung um S sichtbar bleibt: alle Lagen im Block abzählen */
function anteil(g, S, art) {
  if (art === 'dehnung') return g >= 1 ? 1 : 0; let n = 0;
  for (let o = 0; o < S; o++) { let da = false; for (let b = 0; b * S < o + g && !da; b++) { const dunkel = Math.max(0, Math.min(o + g, (b + 1) * S) - Math.max(o, b * S)) / S; da = art === 'max' ? dunkel === 1 : HELL - (HELL - DUNKEL) * dunkel < GRENZE; } if (da) n++; }
  return n / S;
}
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
  abb: 'Jede Stufe halbiert die Karte, nur Dehnung nicht. Farbe zählt Zellen, Orange ist ein 3 × 3 Kernel. Tafel: wie oft die Fuge übersteht, alle Lagen gezählt.',
  regler: [
    { id: 'art', name: 'Verfahren', art: 'wahl', wahl: [['max', 'Maximum'], ['mittel', 'Mittelwert'], ['dehnung', 'Dehnung']], wert: 'max' },
    { id: 'g', name: 'Breite der Fuge *g*', min: 0, max: 10, schritt: 1, wert: 2, einheit: 'px' },
    { id: 'x', name: 'Fuge ab Spalte', min: 10, max: 18, schritt: 1, wert: 14 },
  ],
  werte: (p) => { const q = rechne(p); return [
    { name: sag('Zellen je Stufe', 'Cells per level'), wert: q.zellen.map((z) => z.n).join(', ') },
    { name: sag('Kernel sieht oben', 'Kernel sees at top'), wert: `${sieht(8, p.art)} px` },
    { name: sag('Werte oben', 'Values at top'), wert: fest(p.art === 'dehnung' ? N * N : N * N / 64, 0) },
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
    { text: 'Nur ein Pixel weiter liegt die Fuge auf zwei Blöcken. Schon nach der ersten Stufe ist es eine Zelle.', dauer: 6, p: { x: 15 }, kamera: { drehung: -12 } },
    { text: 'Der Mittelwert macht die Fuge erst grau, dann verblasst sie auch.', dauer: 6, p: { art: 'mittel' } },
    { text: 'Dehnung lässt die Karte, wie sie ist, und spreizt nur den Kernel. Die Fuge bleibt, die Rechnung wird teuer.', dauer: 7, p: { art: 'dehnung' }, kamera: { drehung: -2 } },
  ],
  kamera: { hoehe: 34, drehung: -6, breite: 21, oben: 6.4 },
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
    abb: 'Each step halves the map, except with dilation. Colour counts cells, orange is a 3 × 3 kernel. Card: how often the gap survives over all positions.',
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
  szene(k, p) {
    // Treppe: jede Stufe ein Sockel, darauf die Karte in Originalgröße
    const G = 4.75, F = G / N, H = 1.5, ORTE = STUFEN.map((_, i) => ({ x: -7.5 + i * 5, y: 0.45 + i * 0.7, z: 0.65 - i * 1.1 }));
    ORTE.forEach((o) => { const s = k.zeige(k.t.quader(G + 0.16, o.y, G + 0.16, { px: 1.6 })); s.position.set(o.x, o.y / 2, o.z); });
    const relief = (n, i) => { const r = k.zeige(k.m.saeulen(n, n, { b: G, t: G, luecke: n > 16 ? 0 : 0.03 })); r.position.set(ORTE[i].x, ORTE[i].y, ORTE[i].z); return r; };
    const grob = STUFEN.map((S, i) => relief(N / S, i)), fein = STUFEN.map((_, i) => (i ? relief(N, i) : grob[0]));
    const rahmen = STUFEN.map(() => k.zeige(k.f.faden(Array.from({ length: 5 }, () => [0, 0, 0]), { marke: 'frage', px: 3 }))), spitzen = k.zeige(k.f.punkte(36, { px: 5 }));
    for (const m of [...rahmen, spitzen]) m.material.uniforms.uDunkel = { value: 0 }; // bleibt auch im dunklen Raum deckend orange, sonst überstrahlt es auf hellen Flächen zu Weiß
    const KB = 7.4, KH = 3.5, karte = k.zeige(k.f.karte(KB, KH, (g, B, HH, stil) => {
      const L = B * 0.13, R = B * 0.73, U = HH * 0.76, O = HH * 0.27, gross = B / 16, X = (v) => L + (R - L) * v / 16, Y = (v) => U - (U - O) * v;
      g.font = `${gross}px "STIX Buch", serif`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(sag('Fuge übersteht, in % der Lagen', 'Gap survives, in % of positions'), B * 0.03, HH * 0.11);
      g.lineWidth = 2; g.beginPath(); g.moveTo(L, O - 6); g.lineTo(L, U); g.lineTo(R, U); g.stroke(); g.textAlign = 'right'; g.fillText('100', L - 8, O); g.fillText('0', L - 8, U);
      g.textAlign = 'center'; g.textBaseline = 'top'; for (const v of [0, 4, 8, 12, 16]) { g.fillText(v === 16 ? '16 px' : String(v), X(v) + (v === 16 ? gross * 0.6 : 0), U + 8); g.fillRect(X(v) - 1, U, 2, 6); }
      const jetzt = Math.round(p.g); g.strokeStyle = stil.marke('frage'); g.lineWidth = 4; g.beginPath(); g.moveTo(X(jetzt), O - 6); g.lineTo(X(jetzt), U); g.stroke(); g.strokeStyle = stil.tusche; g.textBaseline = 'middle';
      for (const S of p.art === 'dehnung' ? [8] : [2, 4, 8]) {
        g.lineWidth = S === 2 ? 2.5 : S === 4 ? 4 : 6; g.beginPath(); for (let v = 0; v <= 16; v++) g.lineTo(X(v), Y(anteil(v, S, p.art))); g.stroke();
        if (p.art !== 'dehnung') { const y = O + (S === 2 ? 0 : S === 4 ? 1 : 2) * gross * 1.15 + 4; g.beginPath(); g.moveTo(B * 0.76, y); g.lineTo(B * 0.805, y); g.stroke(); g.textAlign = 'left'; g.fillText(`S = ${S}`, B * 0.82, y); }
        g.fillStyle = stil.marke('frage'); g.beginPath(); g.arc(X(jetzt), Y(anteil(jetzt, S, p.art)), 8, 0, 7); g.fill(); g.fillStyle = stil.tusche;
      }
    })); karte.rotation.x = -0.4; karte.position.set(-6.2, KH / 2 * Math.cos(0.4) + 1.2, -4.9);
    const schilder = STUFEN.map((S, i) => k.schild('', [ORTE[i].x + G * 0.3, ORTE[i].y * 0.5 - 0.1, ORTE[i].z + G / 2 + 0.1], { dx: 0, dy: 0, linie: false }));
        k.griff('x', () => { const r = grob[0].ort(p.x + p.g / 2 - 0.5, 0, 0), o = ORTE[0]; return [r[0] + o.x, o.y + HELL * H, r[2] + o.z]; }, { richtung: [1, 0, 0], proEinheit: 1 / F });
    return {
      neu() {
        const q = rechne(p), weit = p.art === 'dehnung', [mx, my] = [q.x0 + q.g / 2 - 0.5, 15.5];
        STUFEN.forEach((S, i) => {
          const r = weit ? fein[i] : grob[i], o = ORTE[i]; grob[i].visible = !weit || !i; fein[i].visible = weit || !i;
          const { d } = q.karten[i], m = q.zellen[i].d; r.setze((x, y, j) => ({ h: 0.03 + d[j] * H, grau: klemm(d[j] * 1.1, 0, 1), marke: m[j], deck: 0.85 }));
          const n = weit ? N : N / S, cx = weit ? Math.round(mx) : Math.floor(mx / S), cy = weit ? 16 : Math.floor(my / S), e = weit ? 2 * S + 1 : 3; let hoch = 0; for (let j = 0; j < 9; j++) hoch = Math.max(hoch, d[klemm(cy + Math.floor(j / 3) - 1, 0, n - 1) * n + klemm(cx + j % 3 - 1, 0, n - 1)]); const oben = o.y + (weit ? HELL : hoch) * H + 0.2;
          const f = r.fenster(cx, cy, e, oben).map(([a, b, c]) => [klemm(a, -G / 2, G / 2) + o.x, b, klemm(c, -G / 2, G / 2) + o.z]); rahmen[i].setze([...f, f[0]]);
          for (let j = 0; j < 9; j++) { const u = cx + (j % 3 - 1) * S, v = cy + (Math.floor(j / 3) - 1) * S; if (!weit || u < 0 || v < 0 || u >= n || v >= n) { spitzen.setze(i * 9 + j, 0, -50, 0, { a: 0 }); continue; } const [a, , c] = r.ort(u, v, 0); spitzen.setze(i * 9 + j, a + o.x, oben, c + o.z, { marke: 5, gr: 4 + 2 * i }); }
          schilder[i].text = weit ? sag(`Abstand ${S}`, `spacing ${S}`) : `${N / S} × ${N / S}`;
        });
        spitzen.fertig(); karte.neu();
      },
    };
  },
};
