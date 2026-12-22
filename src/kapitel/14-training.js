// Training und Test: das gelernte Netz läuft auf Bildern, die von den Lernbildern abweichen. Höhe der Landschaft ist der gemessene Dice-Wert
import { zufall, vergleich, wende, fest, klemm } from '../rechnen.js';
import { kerne } from '../bild.js';
import { entpacke, unet, lies, softmax } from '../netz.js';
import { NETZE } from '../gewichte.js';
import { sag } from '../sprache.js';

const N = 48, NH = 9, NR = 8, HELL = (i) => 0.2 + 0.1 * i, RAU = (j) => 0.05 * j;
let gewicht = null; const lauf = (bild) => unet(bild, gewicht ||= entpacke(NETZE.skip)).aus;
// Die Vorführung fährt stufenlos, gemessen wird in ganzen Pixeln und Hundertsteln
const rund = (p) => Math.round(p.r), stelle = (p) => [rund(p), Math.round(p.hell * 100) / 100, Math.round(p.rau * 100) / 100];
/** Testbild: gleicher Bedeckungsgrad wie beim Lernen, deshalb weniger Kerne, wenn sie größer sind */
const testbild = (r, hell, rauschen) => { const n = Math.round(klemm(N * N * 0.27 / (Math.PI * r * r), 2, 12)); return kerne({ b: N, h: N, n, r, paare: Math.min(2, Math.floor(n / 3)), saat: 4, hell, rauschen, streu: 0.06 }); };
const MASS = new Map(), ERGEBNIS = new Map(), platz = (m, s, v, max) => { if (m.size >= max) m.delete(m.keys().next().value); m.set(s, v); return v; };
const name = (r, hell, rau) => `${r}|${hell.toFixed(3)}|${rau.toFixed(3)}`;
/** Bild, Maske und Dice an einer Stelle; die letzten Bilder bleiben liegen */
function rechne(p) {
  const [r, hell, rau] = stelle(p), s = name(r, hell, rau); if (ERGEBNIS.has(s)) return ERGEBNIS.get(s);
  const z = testbild(r, hell, rau), l = lies(lauf(z.bild)), v = vergleich(l.maske, z.wahr), m = { dice: v.dice, n: l.n, wahr: z.n };
  platz(MASS, s, m, 20000); return platz(ERGEBNIS, s, { ...m, bild: z.bild, art: wende(l.maske, (a, i) => (a && z.wahr.d[i] ? 3 : a ? 1 : z.wahr.d[i] ? 2 : 0), Uint8Array) }, 40);
}
const zahlen = (p) => MASS.get(name(...stelle(p))) || rechne(p);
/** Nur der Dice-Wert, für eine Säule der Landschaft */
function dice(r, hell, rau) {
  const s = name(r, hell, rau); if (MASS.has(s)) return MASS.get(s).dice;
  const z = testbild(r, hell, rau), g = softmax(lauf(z.bild), 0, 3).d; return vergleich({ d: Uint8Array.from(g.subarray(0, N * N), (v) => (v < 0.5 ? 1 : 0)) }, z.wahr).dice;
}
/** Die 3200 Lernbilder: dieselben Zufallszahlen wie in lernen/daten.mjs, ohne die Bilder zu malen */
let gelernt = null;
const lernbilder = () => (gelernt ||= Array.from({ length: 3200 }, (_, i) => {
  const saat = (i < 1600 ? 1000 : 1400) + i, z = zufall(saat + 77777), u = (a, b) => a + (b - a) * z();
  return { saat, n: Math.round(u(5, 12)), r: u(5.2, 8.6), paare: Math.round(u(1, 5)), hell: u(0.4, 0.8), streu: u(0.04, 0.18), grund: u(0.05, 0.22), gefaelle: u(-0.16, 0.16), psf: u(0.6, 1.3), rauschen: u(0.01, 0.09), struktur: u(0.05, 0.25) };
}));
const nahe = (p) => { let n = 0; for (const l of lernbilder()) if (Math.abs(l.r - rund(p)) <= 0.5 && Math.abs(l.hell - p.hell) <= 0.05 && Math.abs(l.rauschen - p.rau) <= 0.01) n++; return n; };
/** Dice-Verlust auf drei echten Lernbildern */
let lernverlust = null;
const verlustLernen = () => (lernverlust ??= lernbilder().slice(0, 3).reduce((s, l) => { const z = kerne(l); return s + (1 - vergleich(lies(lauf(z.bild)).maske, z.wahr).dice) / 3; }, 0));

export default {
  id: 'training', titel: 'Training und Test',
  text: 'Gut auf den eigenen Lernbildern zu sein beweist nichts. Es zählt, was das Netz auf *neuen* Präparaten leistet: anderes Licht, anderes Rauschen, andere Zellen. Kacheln aus einem Präparat ähneln sich so sehr, dass sie in dieser Landschaft fast an derselben Stelle liegen. Deshalb trennt man Training und Test nach Präparat, nie nach Kachel.',
  formel: 'Δ = *L*(Test) − *L*(Training)',
  formelText: 'Δ Lücke, *L* mittlerer Verlust; Δ sagt nur dann etwas, wenn kein Präparat, Tier oder Patient in beiden Teilen steckt',
  begriffe: [
    ['Überanpassung', 'Das Netz merkt sich Zufälle der Lernbilder, auf neuen Bildern wird es schlechter.'],
    ['Datenleck', 'Etwas aus dem Testteil steckt schon im Training, das Ergebnis sieht zu gut aus.'],
    ['Augmentation', 'Lernbilder drehen, spiegeln, aufhellen, verrauschen: Das weitet den Lernbereich.'],
  ],
  grenze: 'Jede Säule misst nur ein gerechnetes Bild. Echte Präparate unterscheiden sich in viel mehr als Licht, Rauschen und Größe. Größere Kerne als gelernt stören dieses kleine Netz kaum, sehr kleine schon. Das zeigt erst die Messung.',
  frage: {
    text: 'Du hast 40 Gewebeschnitte und schneidest aus jedem 25 Kacheln. Wie bildest du den Testsatz?',
    antworten: [{ t: 'Alle 1000 Kacheln mischen, 200 davon zurücklegen' }, { t: 'Erst 8 ganze Schnitte zurücklegen, dann kacheln', richtig: true }, { t: 'Aus jedem Schnitt 5 der 25 Kacheln zurücklegen' }],
    warum: '**Erst ganze Schnitte zurücklegen.** Kacheln aus einem Schnitt teilen Färbung, Licht und Rauschen. Wer sie mischt, prüft, ob das Netz den Schnitt wiedererkennt. In einer Studie mit Hirnbildern und ausgewürfelten Etiketten ergab das rund 96 % Genauigkeit. Nach Personen getrennt blieben 50 %, also Raten.',
  },
  abb: 'Höhe ist der Dice-Wert des Netzes, jede Säule ein Testbild. Nadeln: 80 der 3200 Lernbilder. Links: grün getroffen, orange erfunden, blau übersehen.',
  regler: [
    { id: 'r', name: 'Kernradius', min: 2, max: 12, schritt: 1, wert: 7, einheit: 'px' },
    { id: 'hell', name: 'Helligkeit', min: 0.2, max: 1, schritt: 0.02, wert: 0.3, stellen: 2 },
    { id: 'rau', name: 'Rauschen', min: 0, max: 0.35, schritt: 0.01, wert: 0.25, stellen: 2 },
  ],
  werte: (p) => { const q = zahlen(p); return [
    { name: sag('Dice-Wert', 'Dice score'), wert: fest(q.dice, 2) },
    { name: sag('Gezählt / wahr', 'Counted / true'), wert: `${q.n} / ${q.wahr}` },
    { name: sag('Lernbilder nahebei', 'Nearby examples'), wert: fest(nahe(p), 0) },
  ]; },
  rechnung: (p) => { const l = 1 - zahlen(p).dice, g = verlustLernen(), z = (v) => fest(v, 2), r = (v) => Math.round(v * 100) / 100; return [
    sag(`Dice-Verlust hier: 1 − ${z(1 - r(l))} = ${z(r(l))}`, `Dice loss here: 1 − ${z(1 - r(l))} = ${z(r(l))}`),
    sag(`Δ = ${z(r(l))} − ${z(r(g))} = ${z(r(r(l) - r(g)) + 0)}   (drei Lernbilder)`, `Δ = ${z(r(l))} − ${z(r(g))} = ${z(r(r(l) - r(g)) + 0)}   (three training images)`),
  ]; },
  aufgabe: { text: 'Mach die Kerne heller als gelernt, also über 0,8, und halte den Dice-Wert trotzdem über 0,95.', geschafft: (p) => p.hell > 0.81 && zahlen(p).dice > 0.95, lob: 'Außerhalb der Lernbilder kann es gut gehen. Wissen kannst du es erst, wenn du an solchen Bildern misst, nicht an Kacheln aus dem Training.' },
  demo: [
    { text: 'Mitten zwischen den Lernbildern: Das Netz trifft fast jedes Pixel. Ein Test nur hier sagt über den Rest nichts.', dauer: 7, p: { r: 7, hell: 0.6, rau: 0.05 } },
    { text: 'Ein schlechtes Präparat: wenig Licht, viel Rauschen. Solche Bilder hat das Netz nie gesehen, die Fläche fällt ab.', dauer: 7, p: { hell: 0.26, rau: 0.3 }, kamera: { hoehe: 28, drehung: -20 } },
    { text: 'Viel heller als gelernt geht gut. Verlassen kannst du dich darauf erst, wenn du es gemessen hast.', dauer: 6, p: { hell: 1, rau: 0.05 }, kamera: { hoehe: 38, drehung: 6 } },
    { text: 'Sehr kleine Kerne kommen in keinem Lernbild vor. Die Nadeln sind weg, die ganze Landschaft sinkt.', dauer: 8, p: { r: 2, hell: 0.6 } },
  ],
  kamera: { hoehe: 34, drehung: -8, breite: 21, oben: 7 },
  quellen: [
    { titel: 'Yagis et al. 2021: Data leakage in brain MRI', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8604922' },
    { titel: 'scikit-learn: GroupKFold', url: 'https://pypi.org/project/scikit-learn/1.10.0/' },
  ],
  en: {
    titel: 'Training and test',
    text: 'Being good on your own training images proves nothing. What counts is how the network does on *new* specimens: different light, different noise, different cells. Tiles from one specimen are so alike that in this landscape they lie almost in one place. That is why you split training and test by specimen, never by tile.',
    formel: 'Δ = *L*(test) − *L*(training)',
    formelText: 'Δ gap, *L* mean loss; Δ only means something if no specimen, animal or patient is in both parts',
    begriffe: [
      ['Overfitting', 'The network memorises quirks of the training images and gets worse on new ones.'],
      ['Data leakage', 'Something from the test part is already in training, so the result looks too good.'],
      ['Augmentation', 'Rotate, flip, brighten or add noise to training images: this widens what is learned.'],
    ],
    grenze: 'Each column measures only one computed image. Real specimens differ in much more than light, noise and size. Nuclei larger than in training hardly bother this small network, very small ones do. Only the measurement shows that.',
    frage: {
      text: 'You have 40 tissue sections and cut 25 tiles from each. How do you build the test set?',
      antworten: ['Shuffle all 1000 tiles and set 200 of them aside', 'First set 8 whole sections aside, then cut tiles', 'Set 5 of the 25 tiles aside from every section'],
      warum: '**Set whole sections aside first.** Tiles from one section share stain, light and noise. If you mix them, you test whether the network recognises the section. In a study with brain images and random labels this gave about 96 % accuracy. Split by person, 50 % remained, which is guessing.',
    },
    abb: 'Height is the Dice score of the network, each column a test image. Pins: 80 of the 3200 training images. Left: green is hit, orange invented, blue missed.',
    regler: { r: { name: 'Nucleus radius' }, hell: { name: 'Brightness' }, rau: { name: 'Noise' } },
    aufgabe: { text: 'Make the nuclei brighter than in training, above 0.8, and still keep the Dice score above 0.95.', lob: 'Outside the training images things can go well. You only know once you measure on such images, not on tiles from training.' },
    demo: [
      'In the middle of the training images the network gets almost every pixel right. A test only here says nothing about the rest.',
      'A poor specimen: little light, much noise. The network has never seen such images, and the surface falls away.',
      'Much brighter than in training goes well. You can rely on that only once you have measured it.',
      'No training image contains nuclei this small. The pins are gone, the whole landscape sinks.',
    ],
  },
  szene(k, p) {
    const B = 9.9, T = 7.2, X = 4.3, Z = -2, H = 3.6, S = 4.5, NADELN = 80;
    const land = k.zeige(k.m.saeulen(NH, NR, { b: B, t: T, luecke: 0.05 })); land.position.set(X, 0, Z);
    const lage = (hell, rau) => [X + ((hell - 0.2) / 0.1 + 0.5 - NH / 2) * B / NH, Z + (rau / 0.05 + 0.5 - NR / 2) * T / NR];
    const zelle = (hell, rau) => [Math.round(klemm((hell - 0.2) / 0.1, 0, NH - 1)), Math.round(klemm(rau / 0.05, 0, NR - 1))];
    // Messwerte je Radius; was noch fehlt, wird Bild für Bild nachgemessen, vom gewählten Ort nach außen
    const FELDER = new Map(), hoehen = new Float32Array(NH * NR).fill(0), frisch = new Uint8Array(NH * NR); let feld = null, reihe = [];
    const nadeln = k.zeige(k.t.striche(Array.from({ length: NADELN }, () => [[0, -9, 0], [0, -9, 0]]), { px: 1.8, hand: 0 })), ort = k.zeige(k.f.faden([[0, 0, 0], [0, 1, 0]], { marke: 'frage', px: 4 })), kopf = k.zeige(k.f.punkte(1, { px: 17 }));
    const KIPP = 0.86, HUB = 1.6, tafeln = [-3.75, 1.5].map((z, i) => { const g = k.zeige(k.m.tafel(S, S, { nx: N, ny: N, px: 1.8 })); g.rotation.x = -KIPP; g.position.set(-7.2, S / 2 * Math.cos(KIPP) + 0.08 + (i ? 0 : HUB), z); return g; });
    k.zeige(k.t.striche([-1, 1].map((s) => [[-7.2 + s * S / 2, 0.02, -3.75 + S / 2 * Math.sin(KIPP)], [-7.2 + s * S / 2, 0.08 + HUB, -3.75 + S / 2 * Math.sin(KIPP)]]), { px: 1.6 })); // hinten steht das Bild auf zwei Beinen, damit das Ergebnis es nicht verdeckt
    const auf = (g, u, v) => [g.position.x + u, g.position.y + v * Math.cos(KIPP), g.position.z - v * Math.sin(KIPP)];
    const band = k.zeige(k.f.faden(Array.from({ length: 25 }, (_, i) => [i, 0, 0]), { marke: 'frage', px: 2.4, fluss: 3 }));
    for (const m of [ort, kopf, band]) m.material.uniforms.uDunkel = { value: 0 }; // Orange bleibt auch auf der dunklen Seite orange, sonst überstrahlt es zu Weiß
    let nacht = false; // im Dunkeln sind die Nadeln hell, dann brauchen die Säulen einen dunkleren Ton
    // Achsen als Streifen auf dem Papier
    const streifen = (b, titel, von, bis, stellen) => k.f.karte(b, 0.95, (g, W, Hk, stil) => { if (nacht !== stil.dunkel) { nacht = stil.dunkel; if (feld) maleLand(); } g.font = `${Hk * 0.52}px serif`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(fest(von, stellen), Hk * 0.25, Hk * 0.54); g.textAlign = 'right'; g.fillText(fest(bis, stellen), W - Hk * 0.25, Hk * 0.54); g.textAlign = 'center'; g.font = `italic ${Hk * 0.6}px serif`; g.fillText(titel, W / 2, Hk * 0.54); });
    const ax = k.zeige(streifen(B, sag('Helligkeit der Kerne', 'brightness of nuclei'), 0.2, 1, 1)); ax.rotation.x = -Math.PI / 2; ax.position.set(X, 0.04, Z + T / 2 + 0.65);
    const az = k.zeige(streifen(T, sag('Rauschen', 'noise'), 0, 0.35, 2)); az.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); az.position.set(X - B / 2 - 0.65, 0.04, Z);
    k.schild(sag('Bild', 'Image'), () => auf(tafeln[0], -S * 0.3, S / 2), { dx: -4, dy: -34 }); k.schild(sag('Ergebnis', 'Result'), () => auf(tafeln[1], S / 2, -S * 0.1), { dx: 44, dy: 34 });
    const wert = k.schild('', () => [...lage(p.hell, p.rau).slice(0, 1), oben(), lage(p.hell, p.rau)[1]], { dx: -4, dy: -48 });
    const lern = k.schild(sag('Lernbilder', 'Training images'), () => [lage(0.66, 0)[0], H + 0.45, lage(0, 0.05)[1]], { dx: 30, dy: -62 });
    const oben = () => zahlen(p).dice * H + 0.95;
    k.griff('hell', () => [lage(p.hell, 0)[0], 0.3, Z + T / 2 + 0.1], { richtung: [1, 0, 0], proEinheit: 0.1 * NH / B });
    k.griff('rau', () => [X + B / 2 + 0.3, 0.3, lage(0, p.rau)[1]], { richtung: [0, 0, 1], proEinheit: 0.05 * NR / T });
    const maleLand = () => {
      const [a, b] = zelle(p.hell, p.rau);
      land.setze((x, y, i) => ({ h: Math.max(0.03, hoehen[i] * H), grau: frisch[i] ? klemm(1.5 * hoehen[i] - 0.62, 0.16, 0.86) * (nacht ? 0.55 : 1) : nacht ? 0.62 : 0.97, marke: x === a && y === b && frisch[i] ? 'frage' : 0, deck: 0.75 }));
      const l = lernbilder().filter((q) => Math.abs(q.r - rund(p)) <= 0.5).slice(0, NADELN); lern.sichtbar = l.length > 0;
      nadeln.setze(l.length ? l.map((q) => { const [x, z] = lage(q.hell, q.rauschen), [u, v] = zelle(q.hell, q.rauschen), y = hoehen[v * NH + u] * H; return [[x, y, z], [x, y + 0.34, z]]; }) : [[[0, -9, 0], [0, -9, 0]]]);
    };
    const messe = () => { const i = reihe.shift(); if (i === undefined) return false; hoehen[i] = feld[i] = dice(rund(p), HELL(i % NH), RAU(Math.floor(i / NH))); frisch[i] = 1; return true; };
    return {
      neu() {
        const r = rund(p), q = rechne(p), [a, b] = zelle(p.hell, p.rau); if (!FELDER.has(r)) FELDER.set(r, new Float32Array(NH * NR).fill(NaN));
        if (feld !== FELDER.get(r)) { feld = FELDER.get(r); for (let i = 0; i < feld.length; i++) { frisch[i] = Number.isNaN(feld[i]) ? 0 : 1; if (frisch[i]) hoehen[i] = feld[i]; } }
        reihe = [...feld.keys()].filter((i) => Number.isNaN(feld[i])).sort((i, j) => Math.hypot(i % NH - a, Math.floor(i / NH) - b) - Math.hypot(j % NH - a, Math.floor(j / NH) - b));
        tafeln[0].grau(q.bild); tafeln[1].marken(q.bild, q.art, { deck: 0.72, rand: false });
        const [x, z] = lage(p.hell, p.rau), y = q.dice * H; ort.setze([[x, y, z], [x, oben(), z]]); kopf.setze(0, x, oben(), z, { marke: 5 }); kopf.fertig(); wert.text = `Dice ${fest(q.dice, 2)}`;
        const e = auf(tafeln[0], S / 2 + 0.1, S * 0.2), s = [x, oben(), z], m = [(e[0] + s[0]) / 2, Math.max(e[1], s[1]) + 1.6, (e[2] + s[2]) / 2]; band.setze(Array.from({ length: 25 }, (_, i) => { const f = i / 24; return s.map((v, w) => v * (1 - f) ** 2 + 2 * m[w] * f * (1 - f) + e[w] * f * f); }));
        maleLand();
      },
      bild(t, dt) { if (!reihe.length) return; for (let i = dt >= 0.1 ? 6 : 1; i > 0; i--) messe(); maleLand(); },
    };
  },
};
