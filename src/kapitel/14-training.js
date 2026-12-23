// Training und Test: das gelernte Netz läuft auf Bildern, die von den Lernbildern abweichen. Karte: gemessener Dice-Wert über Kerngröße und Helligkeit, für jedes Rauschen eine
import { zufall, vergleich, wende, fest, klemm } from '../rechnen.js';
import { kerne } from '../bild.js';
import { entpacke, unet, lies, softmax } from '../netz.js';
import { NETZE } from '../gewichte.js';
import { sag } from '../sprache.js';

// Felder der Karte: Helligkeit 0,2 bis 1 nach rechts, Kernradius 12 bis 2 nach unten
const N = 48, NH = 9, NR = 11, HELL = (i) => (i % NH + 2) / 10, RADIUS = (i) => 12 - Math.floor(i / NH);
let gewicht = null; const lauf = (bild) => unet(bild, gewicht ||= entpacke(NETZE.skip)).aus;
const stelle = (p) => [Math.round(p.r), Math.round(p.hell * 10) / 10, Math.round(p.rau * 20) / 20];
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
/** Nur der Dice-Wert, für ein Feld der Karte */
function dice(r, hell, rau) {
  const s = name(r, hell, rau); if (MASS.has(s)) return MASS.get(s).dice;
  const z = testbild(r, hell, rau), g = softmax(lauf(z.bild), 0, 3).d; return vergleich({ d: Uint8Array.from(g.subarray(0, N * N), (v) => (v < 0.5 ? 1 : 0)) }, z.wahr).dice;
}
/** Eine ganze Karte messen, je Feld ein Bild. Zahl = Dice in Hundertsteln, zwei Ziffern zur Basis 36 */
export const messeKarte = (rau) => Array.from({ length: NH * NR }, (_, i) => Math.round(100 * dice(RADIUS(i), HELL(i), rau)).toString(36).padStart(2, '0')).join('');
// Vorab mit messeKarte gemessen, für Rauschen 0 bis 0,35 in Schritten von 0,05: Live dauert eine Karte mehrere Sekunden. Nach neuem Lernen der Netze neu erzeugen
export const GEMESSEN = [
  '2q2s2s2s2s2s2s2s2s202q2r2r2r2s2s2s2s2q2r2r2s2s2s2s2s2s2j2r2s2s2s2s2s2s2s2i2r2r2r2r2s2s2s2s262q2r2r2r2s2s2s2r1u2q2r2r2r2r2r2r2r1m2p2q2r2r2r2r2r2r1c2k2p2q2q2q2q2q2q0h292l2l2m2m2m2n2m001f272e2f2e2f2e2e',
  '2q2r2r2s2s2s2s2s2s212q2r2r2r2r2s2s2r2p2r2r2r2s2s2s2s2s2h2q2r2r2r2s2s2r2s2h2q2r2r2r2s2s2s2r262p2q2r2r2r2r2r2r1w2o2q2q2q2r2r2r2r1o2m2p2q2q2q2q2q2q1g2i2o2p2p2p2q2q2p0n272j2k2k2l2l2l2l011h252b2a2c2c2b2b',
  '2n2p2q2r2r2r2r2r2r212o2q2q2r2r2r2r2r2n2q2q2r2r2r2r2s2s2d2p2q2q2q2r2r2r2q2b2o2p2q2q2r2r2r2r242n2p2p2p2p2p2q2q1r2m2o2p2p2q2q2r2r1i2g2n2o2p2p2p2p2p1i2e2m2m2n2o2o2o2o0q232e2g2h2i2j2j2j0d1i21282626272828',
  '2h2n2o2p2p2q2r2r2r1w2j2o2p2q2q2q2r2r2g2p2p2q2q2r2r2r2r262m2p2p2q2q2q2q2q222l2n2o2p2q2q2q2q1w2j2m2n2o2p2p2p2p1l2i2m2n2o2o2p2q2q1e2b2l2m2n2o2o2o2o1f262k2l2m2m2n2n2m0r1x2b2d2f2h2h2i2i0e1i1v222222232525',
  '292k2m2n2o2o2p2q2q1t2d2m2o2p2p2q2q2q252m2o2p2q2q2q2q2q232h2m2n2o2p2p2p2p1x2h2l2m2n2n2o2p2p1s2g2j2k2m2n2n2n2o1i2e2j2l2m2n2o2o2p1a262h2k2l2m2n2n2n1c202h2j2k2k2l2l2l0u1r24292c2f2f2f2g0m1d1m1u1x1w1y2020',
  '232g2i2k2m2n2o2o2p1t272i2m2n2o2p2p2q1x2i2l2m2n2p2p2p2p202c2h2l2m2m2n2n2n1t2a2h2j2k2l2m2m2n1p2a2f2h2j2k2l2l2l1j2a2g2j2k2m2n2n2o181y2a2g2j2k2l2m2m191y2d2g2h2j2k2k2k0x1o1z25282a2d2d2e0p181f1n1q1r1s1t1u',
  '1x2a2e2g2i2k2l2m2n1n232b2h2k2l2m2n2o1q2c2h2j2k2m2m2n2n1w272c2g2j2j2k2l2l1o242b2f2h2h2i2j2k1j232a2d2g2g2h2i2j1g232c2f2i2k2l2m2n161r232b2g2i2j2k2k181t282d2f2h2i2j2i101k1w20242527292a0o11181e1h1j1k1l1m',
  '1s24282b2e2g2i2i2j1i1y252c2g2i2j2k2l1l252b2e2f2h2j2j2j1p21282b2e2g2h2i2j1i1y242b2d2e2f2g2h1g1x242a2c2e2f2f2g1e1y252a2e2h2j2k2l151m1x242c2f2f2g2g171p222a2c2e2f2g2g101g1p1v1x202325250m0v11171a1c1c1d1f',
];
/** Die 3200 Lernbilder: dieselben Zufallszahlen wie in lernen/daten.mjs, ohne die Bilder zu malen */
let gelernt = null;
const lernbilder = () => (gelernt ||= Array.from({ length: 3200 }, (_, i) => {
  const saat = (i < 1600 ? 1000 : 1400) + i, z = zufall(saat + 77777), u = (a, b) => a + (b - a) * z();
  return { saat, n: Math.round(u(5, 12)), r: u(5.2, 8.6), paare: Math.round(u(1, 5)), hell: u(0.4, 0.8), streu: u(0.04, 0.18), grund: u(0.05, 0.22), gefaelle: u(-0.16, 0.16), psf: u(0.6, 1.3), rauschen: u(0.01, 0.09), struktur: u(0.05, 0.25) };
}));
/** Wie viele Lernbilder in dieses Feld fallen: Radius ± 0,5, Helligkeit ± 0,05, Rauschen ± 0,025 */
const imFeld = (l, r, hell, rau) => Math.abs(l.r - r) <= 0.5 && Math.abs(l.hell - hell) <= 0.05 && Math.abs(l.rauschen - rau) <= 0.025;
const nahe = (p) => { const s = stelle(p); let n = 0; for (const l of lernbilder()) if (imFeld(l, ...s)) n++; return n; };
/** Drei echte Lernbilder und der Dice-Verlust darauf */
let lernverlust = null, drei = null;
const dreiBilder = () => (drei ||= lernbilder().slice(0, 3).map((l) => kerne(l)));
const verlustLernen = () => (lernverlust ??= dreiBilder().reduce((s, z) => s + (1 - vergleich(lies(lauf(z.bild)).maske, z.wahr).dice) / 3, 0));

export default {
  id: 'training', titel: 'Training und Test',
  text: 'Gut auf den eigenen Lernbildern zu sein beweist nichts. Es zählt, was das Netz auf *neuen* Präparaten leistet: anderes Licht, anderes Rauschen, andere Zellen. Kacheln aus einem Präparat ähneln sich so sehr, dass sie auf dieser Karte fast an derselben Stelle liegen. Deshalb trennt man Training und Test nach Präparat, nie nach Kachel.',
  formel: 'Δ = *L*(Test) − *L*(Training)',
  formelText: 'Δ Lücke, *L* mittlerer Verlust; Δ sagt nur dann etwas, wenn kein Präparat, Tier oder Patient in beiden Teilen steckt',
  begriffe: [
    ['Überanpassung', 'Das Netz merkt sich Zufälle der Lernbilder, auf neuen Bildern wird es schlechter.'],
    ['Datenleck', 'Etwas aus dem Testteil steckt schon im Training, das Ergebnis sieht zu gut aus.'],
    ['Augmentation', 'Lernbilder drehen, spiegeln, aufhellen, verrauschen: Das weitet den Lernbereich.'],
  ],
  grenze: 'Die Karte ist vorab mit demselben Netz gemessen, je Feld an nur einem gerechneten Bild. Echte Präparate unterscheiden sich in viel mehr als Licht, Rauschen und Größe. Größere Kerne als gelernt stören dieses kleine Netz kaum, sehr kleine schon.',
  frage: {
    text: 'Du hast 40 Gewebeschnitte und schneidest aus jedem 25 Kacheln. Wie bildest du den Testsatz?',
    antworten: [{ t: 'Alle 1000 Kacheln mischen, 200 davon zurücklegen' }, { t: 'Erst 8 ganze Schnitte zurücklegen, dann kacheln', richtig: true }, { t: 'Aus jedem Schnitt 5 der 25 Kacheln zurücklegen' }],
    warum: '**Erst ganze Schnitte zurücklegen.** Kacheln aus einem Schnitt teilen Färbung, Licht und Rauschen. Wer sie mischt, prüft, ob das Netz den Schnitt wiedererkennt. In einer Studie mit Hirnbildern und ausgewürfelten Etiketten ergab das rund 96 % Genauigkeit. Nach Personen getrennt blieben 50 %, also Raten.',
  },
  abb: 'Jedes Feld der Karte ist ein neues Bild, je heller, desto besser trifft das Netz. Gestrichelt: Dort liegen Lernbilder. Zeig auf ein Feld.',
  regler: [
    { id: 'r', name: 'Kernradius', min: 2, max: 12, schritt: 1, wert: 3, einheit: 'px' },
    { id: 'hell', name: 'Helligkeit', min: 0.2, max: 1, schritt: 0.1, wert: 0.3, stellen: 1 },
    { id: 'rau', name: 'Rauschen', min: 0, max: 0.35, schritt: 0.05, wert: 0.05, stellen: 2 },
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
    { text: 'Ein schlechtes Präparat: wenig Licht, viel Rauschen. Solche Bilder hat das Netz nie gesehen, die ganze Karte wird dunkler.', dauer: 8, p: { hell: 0.3, rau: 0.3 } },
    { text: 'Viel heller als gelernt geht gut. Verlassen kannst du dich darauf erst, wenn du es gemessen hast.', dauer: 6, p: { hell: 1, rau: 0.05 } },
    { text: 'Sehr kleine Kerne kommen in keinem Lernbild vor. Ganz unten auf der Karte sinkt der Dice-Wert.', dauer: 7, p: { r: 2, hell: 0.6 } },
  ],
  quellen: [
    { titel: 'Yagis et al. 2021: Data leakage in brain MRI', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8604922' },
    { titel: 'scikit-learn: GroupKFold', url: 'https://pypi.org/project/scikit-learn/1.10.0/' },
  ],
  en: {
    titel: 'Training and test',
    text: 'Being good on your own training images proves nothing. What counts is how the network does on *new* specimens: different light, different noise, different cells. Tiles from one specimen are so alike that on this map they lie almost in one place. That is why you split training and test by specimen, never by tile.',
    formel: 'Δ = *L*(test) − *L*(training)',
    formelText: 'Δ gap, *L* mean loss; Δ only means something if no specimen, animal or patient is in both parts',
    begriffe: [
      ['Overfitting', 'The network memorises quirks of the training images and gets worse on new ones.'],
      ['Data leakage', 'Something from the test part is already in training, so the result looks too good.'],
      ['Augmentation', 'Rotate, flip, brighten or add noise to training images: this widens what is learned.'],
    ],
    grenze: 'The map was measured in advance with the same network, each field on just one computed image. Real specimens differ in much more than light, noise and size. Nuclei larger than in training hardly bother this small network, very small ones do.',
    frage: {
      text: 'You have 40 tissue sections and cut 25 tiles from each. How do you build the test set?',
      antworten: ['Shuffle all 1000 tiles and set 200 of them aside', 'First set 8 whole sections aside, then cut tiles', 'Set 5 of the 25 tiles aside from every section'],
      warum: '**Set whole sections aside first.** Tiles from one section share stain, light and noise. If you mix them, you test whether the network recognises the section. In a study with brain images and random labels this gave about 96 % accuracy. Split by person, 50 % remained, which is guessing.',
    },
    abb: 'Each field of the map is a new image, the brighter, the better the network does. Dashed: training images lie there. Point at a field.',
    regler: { r: { name: 'Nucleus radius' }, hell: { name: 'Brightness' }, rau: { name: 'Noise' } },
    aufgabe: { text: 'Make the nuclei brighter than in training, above 0.8, and still keep the Dice score above 0.95.', lob: 'Outside the training images things can go well. You only know once you measure on such images, not on tiles from training.' },
    demo: [
      'In the middle of the training images the network gets almost every pixel right. A test only here says nothing about the rest.',
      'A poor specimen: little light, much noise. The network has never seen such images, and the whole map darkens.',
      'Much brighter than in training goes well. You can rely on that only once you have measured it.',
      'No training image contains nuclei this small. At the very bottom of the map the Dice score drops.',
    ],
  },
  szene(k, p) {
    const KARTEN = new Map(), ton = (v) => klemm((v - 0.4) / 0.6, 0.03, 1);
    /** Karte zu einem Rauschen und die Felder, in die Lernbilder fallen */
    const karte = (rau) => { if (!KARTEN.has(rau)) KARTEN.set(rau, { b: NH, h: NR, d: Float32Array.from(GEMESSEN[Math.round(rau * 20)].match(/../g), (s) => parseInt(s, 36) / 100), lern: { b: NH, h: NR, d: Uint8Array.from({ length: NH * NR }, (_, i) => (lernbilder().some((l) => imFeld(l, RADIUS(i), HELL(i), rau)) ? 1 : 0)) } }); return KARTEN.get(rau); };
    return {
      male(z) {
        const h = z.hoch, u = z.u, [r, hell, rau] = stelle(p), q = rechne(p), m = karte(rau);
        // Lernbilder, darunter das neue Bild und was das Netz daraus macht
        const b = z.feld(N, N, { x: 0, y: 0, b: h ? 8.9 : 7.2 }).b, y1 = h ? 1.5 : 10.4, sx = h ? 10.6 : 0.8, st = z.stapel(dreiBilder().map((l) => l.bild), { x: sx, y: h ? 13 : 1.52, b: h ? 8.7 : b + 4.4, dx: h ? 0.95 : 2.2, dy: 0, titel: h ? sag('3 von 3200 Lernbildern', '3 training images of 3200') : sag('3 von 3200 Lernbildern', '3 of 3200 training images') })[0];
        const tx = h ? sx : st.x + b + 4.95, ty = h ? st.y + st.h + 1.1 : st.y + st.h / 2 - 0.2, wort = sag('Darauf im Mittel', 'Mean on these'), dl = `Dice ${fest(1 - verlustLernen(), 2)}`;
        if (!h && u < 21) z.text(`${wort} **${dl}**`, st.x - 0.1, st.y + st.h + 0.1 + 16 / u, { px: 13 }); else { z.text(wort, tx, ty, { px: 13.5, deck: 0.86 }); z.text(dl, tx, ty + (h ? 1 : 0.95), { px: 19, gewicht: 700 }); }
        const ein = z.druck(q.bild, { x: h ? 0.7 : 0.8, y: y1, b, titel: sag('Neues Bild', 'New image') }), aus = z.leer(N, N, { x: h ? 10.4 : 16.3 - b, y: y1, b, titel: `${h || u > 21 ? `${sag('Ergebnis', 'Result')}: ` : ''}Dice ${fest(q.dice, 2)}` }), my = h ? y1 - 0.75 : ein.y + ein.h / 2; z.marken(aus, q.art, { hebung: 0.03 });
        z.rechteck(ein.x - 0.09, ein.y - 0.09, ein.b + 0.18, ein.h + 0.18, { farbe: null, hebung: 0, rand: 'tinte', px: 6.5 }); z.rechteck(ein.x - 0.09, ein.y - 0.09, ein.b + 0.18, ein.h + 0.18, { farbe: null, hebung: 0, rand: 'frage', px: 4 });
        z.pfeil([h ? 5.8 : ein.x + ein.b + 0.4, my], [aus.x - (h ? 0.7 : 0.4), my], { px: 3 });
        const leg = [['treffer', sag('Treffer', 'hit')], ['falschpositiv', sag('zu viel', 'too much')], ['falschnegativ', sag('fehlt', 'missing')]]; z.legende(leg, aus.x + aus.b + 0.18 - leg.reduce((s, [, w]) => s + z.textbreite(w, 13.5) + 37 / u, -18 / u), aus.y + aus.h + 1); // rechtsbündig unter dem Ergebnis
        // Karte: ein Feld je Testbild, grau ist der gemessene Dice-Wert
        const f = z.druck(m, { x: h ? 2.4 : 18.2, y: h ? 13 : 1.6, b: h ? 7 : 11.1, titel: sag(`Dice bei Rauschen ${fest(rau, 2)}`, `Dice at noise ${fest(rau, 2)}`), ton }), ax = { px: h ? 12 : 12.5, an: 'mitte' }, yu = f.y + f.h + 0.18;
        for (let i = 0; i < NH; i += 2) z.text(fest(HELL(i), 1), f.mitte(i, 0)[0], yu + 15 / u, ax); for (let j = 0; j < NR; j += 2) z.text(String(12 - j), f.x - 0.18 - 6 / u, f.mitte(0, j)[1] + 4.5 / u, { ...ax, an: 'rechts' });
        z.text(sag('Radius', 'Radius'), f.x - 0.18 - 6 / u, f.y - 0.18 - 7 / u, { px: h ? 12 : 13, an: 'rechts' }); z.text(sag('Helligkeit der Kerne', 'Brightness of nuclei'), f.x + f.b / 2, yu + (h ? 31 : 33) / u, { px: h ? 12.5 : 13.5, an: 'mitte' });
        const stufen = u < 21 ? [0.4, 0.6, 0.8, 1] : [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], yk = yu + Math.max(1.9, 38 / u), hk = Math.max(0.6, 14 / u);
        const gibt = m.lern.d.some(Boolean); if (gibt) z.text(sag('Lernbilder', 'Training'), f.mitte(4, 3)[0], f.ecke(0, 4)[1] + 4 / u, { px: h ? 12 : 14, an: 'mitte', farbe: 'tinte', gewicht: 700, max: 4.5 * f.s });
        else z.text(h ? sag('So rauscht kein Lernbild', 'No training image so noisy') : sag('Kein Lernbild ist so verrauscht', 'No training image is this noisy'), h ? sx : f.x - 0.18, h ? ty + 2.1 : Math.max(yu + 3.9, yk + hk + 15 / u), { px: 13.5, gewicht: 700, max: h ? 8.8 : 11 });
        if (!h) z.rechteck(f.x - 0.06, yk - 0.06, f.b + 0.12, hk + 0.12, { hebung: 0.05 }), stufen.forEach((v, i) => { const w = f.b / stufen.length; z.rechteck(f.x + i * w, yk, w, hk, { farbe: `rgb(${Array(3).fill(Math.round(22 + 230 * ton(v))).join()})`, hebung: 0 }); z.text(`${i ? '' : '≤ '}${fest(v, 1)}`, f.x + (i + 0.5) * w, yk + hk / 2 + 4.5 / u, { px: 12, an: 'mitte', farbe: v < 0.65 ? 'papier' : 'tinte' }); });
        z.schnitt(f, m.lern); z.rahmen(f, Math.round(hell * 10) - 2, 12 - r); z.zeig(f, (x, y) => { k.setze('hell', (x + 2) / 10); k.setze('r', 12 - y); });
      },
    };
  },
};
