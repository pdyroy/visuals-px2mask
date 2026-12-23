// Aufmerksamkeit: 64 Kacheln, jede verteilt ihren Blick auf alle. Die Gewichte kommen aus dem gelernten Netz maske, nichts ist verdeckt
import { fest, klemm } from '../rechnen.js';
import { kerne } from '../bild.js';
import { entpacke, autoencoder } from '../netz.js';
import { NETZE } from '../gewichte.js';
import { sag } from '../sprache.js';

const N = 8, T = N * N;
let merk = null;
/** Bild, Anteil der Kernfläche je Kachel und die zwölf Tabellen. Das Netz läuft nur einmal, denn das Bild bleibt gleich */
function rechne() {
  if (merk) return merk;
  const z = kerne({ saat: 4, struktur: 0.15, liste: [
    { x: 12, y: 12, r: 7.6, hell: 0.66 }, { x: 36, y: 10, r: 6.8, hell: 0.52 }, { x: 52, y: 20, r: 7.4, hell: 0.7 }, { x: 14, y: 36, r: 7.8, hell: 0.5 },
    { x: 33, y: 34, r: 7, hell: 0.62 }, { x: 45, y: 41, r: 7, hell: 0.56 }, { x: 20, y: 54, r: 7, hell: 0.72 }, { x: 53, y: 55, r: 7.2, hell: 0.6 }] });
  const anteil = new Float32Array(T); z.maske.d.forEach((v, i) => { anteil[(i >> 9) * N + ((i & 63) >> 3)] += v / 64; });
  return merk = { bild: z.bild, anteil, kernflaeche: anteil.reduce((s, v) => s + v / T, 0), blick: autoencoder(z.bild, entpacke(NETZE.maske)).blick };
}
const nummer = (p) => (Math.round(p.y) - 1) * N + Math.round(p.x) - 1;
/** Eine Tabelle 64 x 64, Zeile i sagt, wohin Kachel i schaut */
const tabelle = (p) => { const a = (Number(p.kopf) - 1) * T * T; return rechne().blick[Number(p.block) - 1].subarray(a, a + T * T); };
const zeile = (p, i = nummer(p)) => tabelle(p).subarray(i * T, (i + 1) * T);
/** Anteil des Blicks auf Kernfläche (jede Kachel zählt so weit, wie Kerne sie füllen) und auf die 3 x 3 Kacheln rings um die gewählte, sie selbst eingeschlossen */
const aufKerne = (p) => { const { anteil } = rechne(); return zeile(p).reduce((s, v, j) => s + v * anteil[j], 0); };
const nah = (p) => { const i = nummer(p); return zeile(p).reduce((s, v, j) => s + (Math.abs((j & 7) - (i & 7)) < 2 && Math.abs((j >> 3) - (i >> 3)) < 2 ? v : 0), 0); };
/** Größtes Gewicht im ganzen Kopf: Maßstab für Grau und Dicke */
const GROSS = {}, groesster = (p) => (GROSS[p.block + p.kopf] ??= Math.max(...tabelle(p)));
const spitze = (p) => Math.max(...zeile(p));

export default {
  id: 'attention', titel: 'Aufmerksamkeit',
  text: 'Eine Faltung sieht nur ihre Nachbarn. Bei der Aufmerksamkeit darf jede Kachel jede andere ansehen: Sie stellt eine *Frage*, alle bieten einen *Schlüssel* an. Je besser beide passen, desto mehr vom *Inhalt* fließt herüber. Wohin der Blick geht, lernt das Netz selbst. Hier lesen die meisten frühen Köpfe Nachbarn, die späten das ganze Bild.',
  formel: '*A* = softmax(*Q* · *K*^T^ / √*d*)    *Y* = *A* · *V*',
  formelText: '*Q* Fragen, *K* Schlüssel, *V* Inhalte, je eine Zeile pro Kachel; *d* Länge eines Schlüssels, hier 12; *A* Gewichte, jede Zeile hat die Summe 1',
  begriffe: [
    ['Token', 'Eine Kachel als Liste von Zahlen, hier 48. Damit rechnet ein Transformer.'],
    ['Kopf', 'Ein eigener Satz Fragen, Schlüssel und Inhalte. Hier arbeiten vier je Block.'],
    ['Ortskodierung', 'Die Formel kennt keine Reihenfolge. Ein Zusatz sagt jedem Token, wo es liegt.'],
  ],
  grenze: 'Dieses Netz hat 64 Kacheln und drei Blöcke. SAM rechnet mit 4096 Kacheln und schaut deshalb in den meisten Schichten nur in Fenster von 14 × 14. Ein Kopf ist auch keine Begründung: Das Ergebnis entsteht aus allen Köpfen und Blöcken zusammen.',
  frage: {
    text: 'Du verkleinerst die Kacheln von 16 × 16 auf 8 × 8 Pixel. Wie wächst die Tabelle der Gewichte?',
    antworten: [{ t: 'Auf das 16-Fache', richtig: true }, { t: 'Auf das 4-Fache, es gibt ja 4-mal so viele Kacheln' }, { t: 'Auf das 2-Fache, die Kante ist ja halb so lang' }],
    warum: '**Auf das 16-Fache.** Halbe Kante heißt viermal so viele Kacheln. In der Tabelle trifft aber jede auf jede, also wachsen Zeilen *und* Spalten auf das Vierfache: 4 · 4 = 16. Ein Bild mit 1024 × 1024 Pixeln hat bei Kacheln von 16 Pixeln 4096 Token und 16,8 Millionen Gewichte je Kopf. Darum rechnet man oft in Fenstern oder zerlegt das Bild vorher in Stücke.',
  },
  abb: 'Je dicker oder heller, desto mehr Gewicht, Maßstab je Kopf, Linien ab 1/64. Die Tabelle hat je Kachel eine Zeile. Zeig auf eine andere Kachel.',
  regler: [
    { id: 'x', name: 'Kachel, Spalte', min: 1, max: N, schritt: 1, wert: 5 },
    { id: 'y', name: 'Kachel, Zeile', min: 1, max: N, schritt: 1, wert: 5 },
    { id: 'block', name: 'Block', art: 'wahl', wahl: [['1', '1'], ['2', '2'], ['3', '3']], wert: '3' },
    { id: 'kopf', name: 'Kopf', art: 'wahl', wahl: [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']], wert: '2' },
  ],
  werte: (p) => [
    { name: sag('Nachbarn und selbst', 'Neighbours and self'), wert: `${fest(100 * nah(p), 0)} %` },
    { name: sag('Blick auf Kerne', 'Attention on nuclei'), wert: `${fest(100 * aufKerne(p), 0)} %` },
    { name: sag('Größtes Gewicht', 'Largest weight'), wert: fest(spitze(p), 2) },
  ],
  rechnung: (p) => [
    `${sag('Größtes Gewicht', 'Largest weight')} ${fest(spitze(p), 3)} = ${fest(spitze(p) * T, 1)} · 1/${T}`,
    `${sag('Kerne füllen', 'Nuclei fill')} ${fest(100 * rechne().kernflaeche, 0)} % ${sag('des Bildes, bekommen', 'of the image, get')} ${fest(100 * aufKerne(p), 0)} % ${sag('des Blicks', 'of the attention')}`,
  ],
  aufgabe: { text: 'Finde Kachel und Kopf, bei denen über 40 % des Blicks auf eine einzige Kachel fallen.', geschafft: (p) => spitze(p) > 0.4, lob: 'Gefunden. So scharf schauen hier nur frühe Köpfe, meist auf sich selbst oder eine Nachbarkachel. Vorgegeben hat das niemand, das Netz hat es so gelernt.' },
  demo: [
    { text: 'Letzter Block: Von diesem Kern geht der Blick durch das ganze Bild und landet vor allem auf anderen Kernen.', dauer: 6, p: { x: 5, y: 5, block: '3', kopf: '2' } },
    { text: 'Erster Block, zweiter Kopf: Er liest die Nachbarn rechts. In der Tabelle wird daraus eine Linie an der Diagonale.', dauer: 7, p: { x: 4, y: 3, block: '1', kopf: '2' } },
    { text: 'Der dritte Kopf liest nach unten, der vierte nach oben. Zusammen lesen sie rundum, fast wie ein Kernel.', dauer: 6, p: { kopf: '3' } },
    { text: 'Die gelbe Zeile der Tabelle ist der Blick der gelben Kachel. In acht Stücke geschnitten und gestapelt wird sie zur Karte.', dauer: 6, p: { x: 7, y: 7, block: '3', kopf: '2' } },
  ],
  quellen: [
    { titel: 'Vaswani et al. 2017: Attention Is All You Need', url: 'https://arxiv.org/abs/1706.03762' },
    { titel: 'Dosovitskiy et al. 2021: An Image is Worth 16x16 Words', url: 'https://arxiv.org/abs/2010.11929' },
    { titel: 'Segment Anything: build\\_sam.py', url: 'https://github.com/facebookresearch/segment-anything/blob/main/segment_anything/build_sam.py' },
  ],
  en: {
    titel: 'Attention',
    text: 'A convolution only sees its neighbours. With attention, each patch may look at every other patch: it sends out a *query*, and every patch offers a *key*. The better the two match, the more of the *value* flows across. The network learns for itself where to look. Here most early heads read neighbours, the late ones the whole image.',
    formelText: '*Q* queries, *K* keys, *V* values, one row per patch; *d* length of a key, here 12; *A* weights, each row adds up to 1',
    begriffe: [
      ['Token', 'A patch as a list of numbers, here 48. This is what a transformer works with.'],
      ['Head', 'Its own set of queries, keys and values. Here four of them work in each block.'],
      ['Position embedding', 'The formula knows no order. An extra term tells each token where it sits.'],
    ],
    grenze: 'This network has 64 patches and three blocks. SAM works with 4096 patches, so most of its layers only look inside windows of 14 × 14. Nor is a head an explanation: the result comes from all heads and blocks together.',
    frage: {
      text: 'You shrink the patches from 16 × 16 to 8 × 8 pixels. How much does the table of weights grow?',
      antworten: ['To 16 times the size', 'To 4 times the size, as there are 4 times as many patches', 'To twice the size, as the side is half as long'],
      warum: '**To 16 times the size.** Half the side means four times as many patches. But the table pairs every patch with every other, so rows *and* columns grow fourfold: 4 · 4 = 16. An image of 1024 × 1024 pixels with patches of 16 pixels has 4096 tokens and 16.8 million weights per head. That is why models often work in windows, or the image is cut into tiles first.',
    },
    abb: 'The thicker or brighter, the more weight, scaled per head, lines from 1/64 up. The table has one row per patch. Point at another patch.',
    regler: { x: { name: 'Patch, column' }, y: { name: 'Patch, row' }, block: { name: 'Block' }, kopf: { name: 'Head' } },
    aufgabe: { text: 'Find a patch and a head where over 40 % of the attention falls on a single patch.', lob: 'Found it. Here only early heads focus this sharply, mostly on the patch itself or a neighbour. Nobody told them to, the network learned it.' },
    demo: [
      'Last block: from this nucleus the attention spans the whole image and lands mainly on other nuclei.',
      'First block, second head: it reads the neighbours on the right. In the table this shows up as a line along the diagonal.',
      'The third head reads downwards, the fourth upwards. Together they read all around, much like a kernel.',
      'The yellow row of the table is the attention of the yellow patch. Cut into eight pieces and stacked, it becomes a map.',
    ],
  },
  szene(k, p) {
    const { bild } = rechne(), waehle = (x, y) => { k.setze('x', x + 1); k.setze('y', y + 1); };
    return {
      male(z) {
        const h = z.hoch, i = nummer(p), w = zeile(p), gr = groesster(p);
        const breit = (n, b) => z.feld(n, n, { x: 0, y: 0, b }).b; // Seite, die mit ganzen Bildschirmpunkten je Pixel aufgeht
        const f = z.druck(bild, { x: h ? 4 : 0.8, y: h ? 1.2 : 1.4, b: breit(64, h ? 12 : 17.3), gitter: false, titel: sag('Wohin die gelbe Kachel schaut', 'Where the yellow patch looks') });
        for (let n = 1; n < N; n++) { const l = n * 8 * f.s; z.linie([[f.x + l, f.y], [f.x + l, f.y + f.h]], { px: 1, deck: 0.75 }); z.linie([[f.x, f.y + l], [f.x + f.b, f.y + l]], { px: 1, deck: 0.75 }); }
        // Tabelle, darunter in gleicher Breite die gelbe Zeile, größer. In acht Stücke geschnitten und gestapelt ist sie der Blick
        const eng = !h && z.u < 20, a = z.druck({ b: T, h: T, d: tabelle(p) }, { x: h ? 1.1 : 21.5, y: h ? 14.7 : 1.4, b: breit(T, h ? 6.9 : 8.1), max: gr, gitter: false, titel: sag('Tabelle 64 × 64', 'Table 64 × 64') }), ys = a.y + a.h + (eng ? 0.5 : 0.7), hs = eng ? 0.65 : 0.85, ragt = eng ? 0.18 : 0.3;
        z.rechteck(a.x - 0.18, ys - 0.18, a.b + 0.36, hs + 0.36); w.forEach((q, j) => { const g = Math.round(22 + 230 * q / gr); z.rechteck(a.x + j * a.s, ys, a.s, hs, { farbe: `rgb(${g - 2},${g},${g - 1})`, hebung: 0 }); });
        for (let n = 1; n < N; n++) { const x = a.x + n * 8 * a.s; z.linie([[x, ys - ragt], [x, ys + hs + ragt]], { px: 1.5, strich: true }); }
        const blick = { b: N, h: N, d: w }, yv = ys + hs + 1.5, bv = h ? 8.6 : Math.min(a.b, 19.55 - yv), v = z.druck(blick, { x: h ? 10.8 : a.x, y: h ? 14.7 : yv, b: bv, max: gr, titel: eng ? sag('Blick in %', 'Attention in %') : sag('Gestapelt: Blick in %', 'Stacked: attention in %') });
        z.rahmen(v, i & 7, i >> 3, 1, eng ? { dick: 2, aussen: 0.1 } : {}); const gp = klemm(v.s * z.u * 0.5, 12, 14);
        w.forEach((q, j) => { if (q >= 1 / T) { const [x, y] = v.mitte(j & 7, j >> 3); z.text(fest(100 * q, 0), x, y + gp * 0.35 / z.u, { px: gp, an: 'mitte', gewicht: 600, farbe: q / gr < 0.5 ? 'papier' : 'tinte' }); } });
        // Eine Linie je Gewicht ab 1/64, vom Rand der gelben Kachel zur Mitte der anderen. Das eigene Gewicht ist ein Ring
        const ort = (j) => f.mitte((j & 7) * 8 + 3.5, (j >> 3) * 8 + 3.5), [mx, my] = ort(i), s = 8 * f.s, dick = (j) => 1.2 + 0.44 * z.u * w[j] / gr, ziele = Array.from(w.keys()).filter((j) => w[j] >= 1 / T && j !== i).sort((j, q) => w[j] - w[q]);
        for (const j of ziele) { const [x, y] = ort(j), t = 0.5 * s / Math.max(Math.abs(x - mx), Math.abs(y - my)); z.linie([[mx + (x - mx) * t, my + (y - my) * t], [x, y]], { farbe: 'frage', px: dick(j), saum: true }); }
        for (const j of ziele) z.kreis(...ort(j), (dick(j) / 2 + 2.5) / z.u, { farbe: 'frage', rand: 'tinte', px: 1.2 });
        if (w[i] >= 1 / T) for (const [rand, mehr] of [['tinte', 2.5], ['frage', 0]]) z.kreis(mx, my, 0.22 * s, { farbe: null, rand, px: dick(i) + mehr });
        z.rahmen(f, (i & 7) * 8 + 3.5, (i >> 3) * 8 + 3.5, 8); z.rahmen(a, 31.5, i, T, { m: 1, dick: 2, aussen: 0.08 }); z.rahmen({ x: a.x, y: ys, s: 1 }, (a.b - 1) / 2, (hs - 1) / 2, a.b, { m: hs, dick: 2.5, aussen: 0.08 });
        const l = a.x - 0.75, yz = a.y + (i + 0.5) * a.s; z.linie([[a.x - 0.2, yz], [l, yz], [l, ys + hs / 2], [a.x - 0.3, ys + hs / 2]], { farbe: 'frage', px: 2.5, saum: true, pfeil: true });
        if (!h) z.text(`${sag('Zeile', 'Row')} ${i + 1}`, l - 0.4, ys + 0.65, { an: 'rechts', gewicht: 700, max: l - f.x - f.b - 0.9 });
        z.zeig(f, (x, y) => waehle(x >> 3, y >> 3)); z.zeig(v, waehle); z.zeig(a, (_, y) => waehle(y & 7, y >> 3));
      },
    };
  },
};
