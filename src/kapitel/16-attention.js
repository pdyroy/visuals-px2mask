// Aufmerksamkeit: 64 Kacheln, jede verteilt ihren Blick auf alle. Die Gewichte kommen aus dem gelernten Netz maske, nichts ist verdeckt
import { fest } from '../rechnen.js';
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
/** Größtes Gewicht im ganzen Kopf: Maßstab für Grau, Höhe und Dicke */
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
  abb: 'Links Bögen ab Gewicht 1/64, rechts die Tabelle des Kopfes, je Kachel eine Zeile. Dicke, Höhe und Grau zeigen das Gewicht, Maßstab je Kopf.',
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
    { text: 'Erster Block, zweiter Kopf: Er liest die Nachbarn rechts. In der Tabelle wird daraus eine Linie an der Diagonale.', dauer: 7, p: { x: 4, y: 3, block: '1', kopf: '2' }, kamera: { hoehe: 40, drehung: 8 } },
    { text: 'Der dritte Kopf liest nach unten, der vierte nach oben. Zusammen lesen sie rundum, fast wie ein Kernel.', dauer: 6, p: { kopf: '3' } },
    { text: 'Die farbige Zeile rechts ist der Blick der gewählten Kachel. Ihre Säulen sind genauso hoch wie die Bögen.', dauer: 6, p: { x: 7, y: 7, block: '3', kopf: '2' }, kamera: { hoehe: 30, drehung: -12 } },
  ],
  kamera: { hoehe: 42, drehung: 0, breite: 20.8, oben: 5 },
  quellen: [
    { titel: 'Vaswani et al. 2017: Attention Is All You Need', url: 'https://arxiv.org/abs/1706.03762' },
    { titel: 'Dosovitskiy et al. 2021: An Image is Worth 16x16 Words', url: 'https://arxiv.org/abs/2010.11929' },
    { titel: 'Segment Anything: build_sam.py', url: 'https://github.com/facebookresearch/segment-anything/blob/main/segment_anything/build_sam.py' },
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
    abb: 'Left: arcs from weight 1/64 upwards. Right: the table of this head, one row per patch. Thickness, height and grey show the weight, scaled per head.',
    regler: { x: { name: 'Patch, column' }, y: { name: 'Patch, row' }, block: { name: 'Block' }, kopf: { name: 'Head' } },
    aufgabe: { text: 'Find a patch and a head where over 40 % of the attention falls on a single patch.', lob: 'Found it. Here only early heads focus this sharply, mostly on the patch itself or a neighbour. Nobody told them to, the network learned it.' },
    demo: [
      'Last block: from this nucleus the attention spans the whole image and lands mainly on other nuclei.',
      'First block, second head: it reads the neighbours on the right. In the table this shows up as a line along the diagonal.',
      'The third head reads downwards, the fourth upwards. Together they read all around, much like a kernel.',
      'The coloured row on the right is the attention of the chosen patch. Its bars are exactly as tall as the arcs.',
    ],
  },
  szene(k, p) {
    const { bild } = rechne(), S = 9.3, X = -5.1, XT = 5.1, Z = -1.2, P = 9 * N - 1, H0 = 0.07, MASS = 3.3, hoch = (w) => 0.12 + w / groesster(p) * MASS;
    // Bild aus Kacheln: jede neunte Spalte und Zeile bleibt leer
    const brett = k.zeige(k.m.saeulen(P, P, { b: S, t: S, luecke: 0, linie: 0 })); brett.position.set(X, 0, Z);
    brett.setze((x, y) => (x % 9 === 8 || y % 9 === 8 ? { weg: true } : { h: H0, grau: bild.d[(y - Math.floor(y / 9)) * 64 + x - Math.floor(x / 9)] }));
    const mitte = (i, h = H0) => { const [a, , c] = brett.ort((i % N) * 9 + 3.5, Math.floor(i / N) * 9 + 3.5, 0); return [a + X, h, c + Z]; };
    // Tabelle liegt flach; nur die Zeile der gewählten Kachel steht auf, so hoch wie die Bögen
    const tafel = k.zeige(k.m.tafel(S, S, { nx: T, ny: T, px: 1.4 })), reihe = k.zeige(k.m.saeulen(T, 1, { b: S, t: S / T * 1.6, luecke: 0 })); tafel.rotation.x = -Math.PI / 2; tafel.position.set(XT, 0.02, Z); reihe.position.x = XT;
    const E = S / P * 4.4, rahmen = k.zeige(k.f.faden(Array.from({ length: 5 }, () => [0, 0, 0]), { marke: 'frage', px: 5 }));
    // Bögen in acht Stärken, jede Stärke ein Objekt; Dicke und Höhe wachsen gerade mit dem Gewicht. Was unter dem gleichmäßigen Blick 1/64 liegt, bleibt weg
    const PUNKTE = 17, STUFEN = [0.5, 1.2, 2.2, 3.4, 5, 7, 9.5, 13], leer = Array.from({ length: T }, () => Array.from({ length: PUNKTE }, () => [0, -50, 0]));
    const boegen = STUFEN.map((px, s) => k.zeige(k.f.faeden(leer, { marke: 'frage', px, alpha: s < 1 ? 0.6 : 0.92, fluss: s < 2 ? 0 : 1.6, abstand: 1.8 })));
    for (const q of [...boegen, rahmen]) q.material.uniforms.uDunkel = { value: 0 }; // auch im Dunkeln deckend orange wie die Säulen rechts, nicht weiß
    const reiheZ = () => Z + ((nummer(p) + 0.5) / T - 0.5) * S;
    k.schild(sag('Bild, 64 Kacheln', 'image, 64 patches'), [X - S / 2 + 1.6, H0, Z - S / 2], { dx: 0, dy: -34 });
    k.schild(sag('Tabelle 64 × 64', 'table 64 × 64'), [XT + S / 2 - 1.6, 0.1, Z - S / 2], { dx: 0, dy: -34 });
    const zettel = k.schild(sag('Blick der Kachel', 'chosen patch'), () => [XT - S / 2 + 2, 0.2, reiheZ()], { dx: 10, dy: 52 });
    k.griff('x', () => { const [a, b, c] = mitte(nummer(p)); return [a + 1.15, b, c]; }, { richtung: [1, 0, 0], proEinheit: P / S / 9 });
    k.griff('y', () => { const [a, b, c] = mitte(nummer(p)); return [a, b, c + (p.y > 7 ? -1.15 : 1.15)]; }, { richtung: [0, 0, 1], proEinheit: P / S / 9 });
    let wuchs = 1, stand = '';
    /** Bögen vom Ziel zur gewählten Kachel, denn dorthin fließt der Inhalt. Das eigene Gewicht ist eine Schleife. f: wie weit sie schon gewachsen sind */
    const spanne = (f) => {
      const i = nummer(p), z = zeile(p), a = mitte(i, H0 + 0.05), fach = STUFEN.map(() => []);
      for (let j = 0; j < T; j++) {
        if (z[j] < 1 / T) continue;
        const dicke = z[j] / groesster(p) * 14; let s = 0; while (s < STUFEN.length - 1 && dicke > (STUFEN[s] + STUFEN[s + 1]) / 2) s++;
        const e = mitte(j, H0 + 0.05), h = hoch(z[j]), weit = j === i ? 0.42 : 0;
        fach[s].push(Array.from({ length: PUNKTE }, (_, q) => { const t = (1 - q / (PUNKTE - 1)) * f; return [a[0] + (e[0] - a[0]) * t + weit * Math.sin(2 * Math.PI * t), a[1] + h * 4 * t * (1 - t), a[2] + (e[2] - a[2]) * t]; }));
      }
      boegen.forEach((b, s) => { b.visible = fach[s].length > 0; if (fach[s].length) b.setze(fach[s]); });
    };
    return {
      neu() {
        const i = nummer(p), s = `${i}|${p.block}|${p.kopf}`; if (s === stand) return; stand = s; zettel.dy = i < 44 ? 52 : -84;
        const a = tabelle(p), z = zeile(p), gr = groesster(p), [mx, , mz] = mitte(i), h = H0 + 0.04;
        rahmen.setze([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([u, v]) => [mx + u * E, h, mz + v * E]));
        tafel.grau({ d: a.map((w) => 1 - w / gr) }); reihe.position.z = reiheZ(); reihe.setze((x) => ({ h: hoch(z[x]), marke: 'frage', deck: 0.95 }));
        wuchs = 0; spanne(1);
      },
      bild(t, dt) { if (dt && wuchs < 1) { wuchs = Math.min(1, wuchs + dt * 1.8); spanne(1 - (1 - wuchs) ** 2); } },
    };
  },
};
