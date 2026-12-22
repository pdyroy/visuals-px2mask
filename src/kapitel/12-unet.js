// U-Net: echte Merkmalskarten aus zwei gelernten Netzen, eines mit und eines ohne Seitenverbindungen
import { anzahl, vergleich, instanzen, wende } from '../rechnen.js';
import { kerne } from '../bild.js';
import { entpacke, unet, lies, parameter, kanal } from '../netz.js';
import { NETZE } from '../gewichte.js';
import { sag } from '../sprache.js';

const GEWICHT = {}, gewicht = (n) => (GEWICHT[n] ||= entpacke(NETZE[n])), speicher = new Map();
/** Sechs Kerne: vier stehen fest, die zwei in der Mitte haben den Abstand d */
const zellen = (p) => kerne({ saat: 5, rauschen: p.rauschen, struktur: 0.12, liste: [
  { x: 31.5 - p.d / 2, y: 31, r: 8, hell: 0.62 }, { x: 31.5 + p.d / 2, y: 33, r: 7.6, hell: 0.56 },
  { x: 11, y: 11, r: 6.6, hell: 0.7 }, { x: 51, y: 11, r: 7, hell: 0.5 }, { x: 12, y: 53, r: 7, hell: 0.52 }, { x: 52, y: 53, r: 6.4, hell: 0.68 }] });
/** Netz laufen lassen; die letzten Ergebnisse bleiben liegen, denn Messwerte und Zeichnung fragen dasselbe */
function rechne(p) {
  const s = `${p.netz}|${p.d}|${p.rauschen}`; if (speicher.has(s)) return speicher.get(s);
  const z = zellen(p), n = unet(z.bild, gewicht(p.netz), { skip: p.netz === 'skip' }), l = lies(n.aus), i = instanzen(l.marken, z.wahr), v = vergleich(l.maske, z.wahr), r = { z, n, l, fehler: v.fp + v.fn, tp: i.tp };
  if (speicher.size > 40) speicher.delete(speicher.keys().next().value); speicher.set(s, r); return r;
}

export default {
  id: 'unet', titel: 'Das U-Net',
  text: 'Der absteigende Ast faltet und verkleinert: Die Karten werden gröber, dafür sieht jeder Wert mehr Umgebung. Unten weiß das Netz, *was* zu sehen ist, aber nur noch ungefähr, *wo*. Der aufsteigende Ast vergrößert wieder. Auf jeder Stufe legt eine Brücke die feine Karte vom Hinweg daneben, und die nächste Faltung verrechnet beides.',
  formel: '*e* = Faltung([↑*d* | *a*])',
  formelText: '*a* feine Karten vom Hinweg, ↑*d* grobe Karten auf doppelte Größe gebracht, | nebeneinandergelegt als zusätzliche Kanäle, *e* neue Karten',
  begriffe: [
    ['Kanal', 'Eine Karte je Filter. Beim Verkleinern verdoppelt das U-Net ihre Zahl.'],
    ['Seitenverbindung', 'Brücke zwischen Hinweg und Rückweg auf gleicher Stufe, englisch skip connection.'],
    ['Grenzklasse', 'Pixel zwischen zwei Kernen sind eine eigene Klasse und zählen beim Lernen fünffach.'],
  ],
  grenze: 'Dieses Netz hat drei Stufen und rund 30 000 Gewichte, gelernt an gerechneten Bildern. Das Original von 2015 hat fünf Stufen und rund 31 Millionen. Ohne Brücken zu lernen ist möglich, doch am Rand gibt es mehr Fehler.',
  frage: {
    text: 'Das U-Net von 2015 macht aus 572 × 572 Pixeln eine Maske mit 388 × 388. Warum ist sie kleiner?',
    antworten: [{ t: 'Weil das Pooling drei von vier Werten verwirft' }, { t: 'Weil die Brücken den Rand abschneiden' }, { t: 'Weil jede Faltung ohne Rand außen Pixel verliert', richtig: true }],
    warum: '**Wegen der Faltungen ohne Rand.** Jede 3 × 3 Faltung verliert ringsum ein Pixel, und auf den groben Stufen zählt jedes davon bis zu 16-fach: zusammen 184. Das Pooling gleicht der Rückweg wieder aus. Heute füllt man den Rand meist auf, dann sind beide Bilder gleich groß. So auch hier.',
  },
  abb: 'Echte Merkmalskarten. Von jeder Stufe liegen vier bis sechs Kanäle übereinander. Zieh am Griff im Bild die mittleren Kerne zusammen.',
  regler: [
    { id: 'netz', name: 'Brücken', art: 'wahl', wahl: [['skip', 'mit'], ['ohne', 'ohne']], wert: 'skip' },
    { id: 'd', name: 'Abstand der Kerne', min: 9, max: 22, schritt: 0.5, wert: 16, einheit: 'px', stellen: 1 },
    { id: 'rauschen', name: 'Rauschen', min: 0.01, max: 0.2, schritt: 0.01, wert: 0.05, stellen: 2 },
  ],
  werte: (p) => { const r = rechne(p); return [
    { name: sag('Kerne getroffen', 'Nuclei matched'), wert: `${r.tp} / 6` },
    { name: sag('Falsche Pixel', 'Wrong pixels'), wert: String(r.fehler) },
    { name: sag('Gewichte', 'Weights'), wert: anzahl(parameter(NETZE[p.netz])) },
  ]; },
  rechnung: (p) => [
    `${sag('Seite', 'Side')} 64 → 32 → 16 → 32 → 64 px`,
    p.netz === 'skip' ? sag('Eingang rechts oben: 16 + 8 = 24 Kanäle', 'Input top right: 16 + 8 = 24 channels') : sag('Eingang rechts oben: nur 16 Kanäle', 'Input top right: only 16 channels'),
  ],
  aufgabe: { text: 'Schieb die Kerne auf höchstens 12,5 px zusammen, sodass das Netz trotzdem alle sechs trifft.', geschafft: (p) => p.d <= 12.5 && rechne(p).tp === 6, lob: 'Sechs von sechs, obwohl sich zwei Kerne deutlich überlappen. Gelernt ist das aus Beispielen, eine Regel dafür hat niemand geschrieben.' },
  demo: [
    { text: 'Links das Bild. Zwei Faltungen, verkleinern, wieder zwei Faltungen: Es geht hinunter bis 16 × 16 Pixel.', dauer: 7, p: { netz: 'skip', d: 16, rauschen: 0.05 } },
    { text: 'Rechts geht es wieder hinauf. Die Brücken bringen die feinen Karten vom Hinweg mit.', dauer: 6 },
    { text: 'Ein Netz ohne Brücken, genauso lange gelernt. Es findet alle Kerne, macht am Rand aber rund doppelt so viele Fehler.', dauer: 7, p: { netz: 'ohne' } },
    { text: 'Gelernt wurde nur bis Rauschen 0,09. Darüber raten beide Netze, und der Vorsprung der Brücken schwindet.', dauer: 6, p: { netz: 'skip', rauschen: 0.18 } },
  ],
  quellen: [
    { titel: 'Ronneberger, Fischer & Brox 2015: U-Net', url: 'https://arxiv.org/abs/1505.04597' },
    { titel: 'nnU-Net (Quelltext und Anleitung)', url: 'https://github.com/MIC-DKFZ/nnUNet' },
  ],
  en: {
    titel: 'The U-Net',
    text: 'The descending arm convolves and shrinks: the maps get coarser, but each value sees more of its surroundings. At the bottom the network knows *what* is there, but only roughly *where*. The ascending arm enlarges again. On each level a bridge puts the fine map from the way down next to it, and the next convolution combines both.',
    formel: '*e* = conv([↑*d* | *a*])',
    formelText: '*a* fine maps from the way down, ↑*d* coarse maps brought to double size, | placed side by side as extra channels, *e* new maps',
    begriffe: [
      ['Channel', 'One map per filter. The U-Net doubles their number each time it shrinks the image.'],
      ['Skip connection', 'Bridge between the way down and the way up on the same level.'],
      ['Border class', 'Pixels between two nuclei are a class of their own and count five times in training.'],
    ],
    grenze: 'This network has three levels and about 30,000 weights, trained on computed images. The original from 2015 has five levels and about 31 million. Training without bridges is possible, but there are more errors at the edges.',
    frage: {
      text: 'The 2015 U-Net turns 572 × 572 pixels into a mask of 388 × 388. Why is it smaller?',
      antworten: ['Because pooling throws away three of four values', 'Because the bridges cut off the border', 'Because each convolution without padding loses pixels'],
      warum: '**Because of convolutions without padding.** Each 3 × 3 convolution loses one pixel all around, and on the coarse levels each of them counts up to 16 times: 184 in total. The way up makes up for the pooling. Today the border is mostly padded, and both images have the same size. This one does so too.',
    },
    abb: 'Real feature maps. Each level shows a pile of four to six of its channels. Drag the handle in the image to push the middle nuclei together.',
    regler: { netz: { name: 'Bridges', wahl: { skip: 'with', ohne: 'without' } }, d: { name: 'Distance of nuclei' }, rauschen: { name: 'Noise' } },
    aufgabe: { text: 'Push the nuclei together to 12.5 px or less so that the network still matches all six.', lob: 'Six out of six, although two nuclei clearly overlap. This was learned from examples, nobody wrote a rule for it.' },
    demo: [
      'The image is on the left. Two convolutions, shrink, two more convolutions: down it goes to 16 × 16 pixels.',
      'On the right it goes up again. The bridges bring along the fine maps from the way down.',
      'A network without bridges, trained for just as long. It finds every nucleus but makes about twice as many errors at the edges.',
      'Training only went up to noise 0.09. Beyond that both networks guess, and the lead of the bridges fades.',
    ],
    quellen: ['Ronneberger, Fischer & Brox 2015: U-Net', 'nnU-Net (source code and documentation)'],
  },
  szene(k, p) {
    const schau = { skip: {}, ohne: {} };
    /** Die n Kanäle mit der größten Streuung zeigen am meisten. Einmal gewählt, bleiben sie je Netz stehen */
    const waehle = (netz, name, t, n) => (schau[netz][name] ??= Array.from({ length: t.k }, (_, i) => { const w = kanal(t, i).d; let m = 0, q = 0; for (const v of w) { m += v; q += v * v; } m /= w.length; return [i, q / w.length - m * m]; }).sort((a, b) => b[1] - a[1]).map(([i]) => i)).slice(0, n);
    return {
      male(z) {
        const { z: zelle, n, l } = rechne(p), h = z.hoch, mit = p.netz === 'skip', karten = {};
        const stapel = (name, x, y, b, zahl) => { const t = n[name], q = waehle(p.netz, name, t, zahl).map((i) => kanal(t, i)), m = Math.max(...q.map((w) => w.d.reduce((s, v) => Math.max(s, v), 0)), 1e-6); const f = z.stapel(q, { x, y, b, dx: 0.34, dy: -0.34, max: m, gitter: false }); karten[name] = { x, y: f[zahl - 1].y - 0.1, b, h: f[0].y + f[0].h - f[zahl - 1].y + 0.2 }; z.text(`${t.b} × ${t.h}, ${t.k} ${sag('Kanäle', 'channels')}`, f[0].x - 0.1, f[0].y + f[0].h + 0.1 + 17 / z.u, { px: h ? 12 : 13.5, deck: 0.9 }); };
        if (h) { stapel('a', 0.6, 0.8, 6.2, 4); stapel('b', 0.6, 8.7, 4.8, 5); stapel('c', 7.7, 12.4, 4.6, 6); stapel('d', 14.4, 8.7, 4.8, 5); stapel('e', 13.2, 0.8, 6.2, 4); }
        else { stapel('a', 6.7, 0.9, 6.2, 4); stapel('b', 7.6, 8.5, 5, 5); stapel('c', 12.7, 13.9, 4.7, 6); stapel('d', 17.6, 8.5, 5, 5); stapel('e', 17.1, 0.9, 6.2, 4); }
        const { a, b, c, d, e } = karten, y = (q) => q.y + q.h / 2, w = { px: 3 }, luft = 1.1;
        // Brücken: gestrichelt ist nichts, was fehlt, ist weg
        if (mit) for (const [q, r, t] of [[a, e, true], [b, d, false]]) { z.pfeil([q.x + q.b + 0.25, y(q)], [r.x - 0.25, y(r)], { farbe: 'papier', px: 7 }); if (t) z.text(sag('Brücke', 'Bridge'), (q.x + q.b + r.x) / 2, y(q) - 0.45, { an: 'mitte', gewicht: 700 }); }
        const runter = (q, r) => z.pfeil([q.x + q.b - 0.8, q.y + q.h - 0.6], [q.x + q.b - 0.8, r.y - 0.15], w), hoch = (q, r) => z.pfeil([r.x + r.b - 0.8, q.y - 0.15], [r.x + r.b - 0.8, r.y + r.h - 0.6], w);
        if (h) { runter(a, b); hoch(d, e); z.pfeil([b.x + b.b + 0.2, b.y + b.h - 0.9], [c.x + 0.6, c.y + 1], w); z.pfeil([c.x + c.b + 0.2, c.y + 1], [d.x - 0.2, d.y + d.h - 0.9], w); }
        else { runter(a, b); hoch(d, e); z.pfeil([b.x + b.b * 0.6, b.y + b.h + luft], [c.x - 0.2, c.y + 1.7], w); z.pfeil([c.x + c.b + 0.2, c.y + 1.7], [d.x + d.b * 0.45, d.y + d.h + luft], w); }
        // Bild hinein, Maske heraus, darunter was daran falsch ist
        const u = h ? 4.4 : 5.2, yu = h ? 19.4 : 1.8, ein = z.druck(zelle.bild, { x: h ? 0.6 : 0.5, y: yu, b: u, titel: sag('Bild', 'Image') }), aus = z.leer(64, 64, { x: h ? 7.8 : 24.3, y: yu, b: u, titel: sag('Maske', 'Mask') }); z.marken(aus, l.marken);
        const irr = z.druck(zelle.wahr, { x: h ? 15 : 22.6, y: h ? yu : 10.4, b: h ? u : 6.9, titel: sag('Falsche Pixel', 'Wrong pixels'), ton: (v) => (v ? 0.66 : 1), gitter: false }), falsch = { b: 64, h: 64, d: Array.from(l.maske.d, (m, i) => (m && !zelle.wahr.d[i] ? 'falschpositiv' : !m && zelle.wahr.d[i] ? 'falschnegativ' : 0)) }; z.marken(irr, falsch, { hebung: 0 });
        if (!h) { z.pfeil([ein.x + ein.b + 0.3, y(a)], [a.x - 0.15, y(a)], w); z.pfeil([e.x + e.b + 0.15, y(e)], [aus.x - 0.3, y(e)], w); const yl = irr.y + irr.h + 1; z.legende([['falschpositiv', sag('zu viel', 'too much')], ['falschnegativ', sag('fehlt', 'missing')]], irr.x - 0.18, yl); }
        k.griff('d', ...ein.mitte(33 + p.d / 2 + 12, 33), { proEinheit: 2 / ein.s });
      },
    };
  },
};
