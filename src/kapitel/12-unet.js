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
  abb: 'Echte Merkmalskarten: Fläche ist Bildgröße, Dicke ist Kanalzahl. Von jeder Stufe steht ein Kanal vorn. Zieh die mittleren Kerne zusammen.',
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
    { text: 'Links das Bild. Zwei Faltungen, verkleinern, wieder zwei Faltungen: Es geht hinunter bis 16 × 16 Pixel.', dauer: 7, p: { netz: 'skip', d: 16, rauschen: 0.05 }, kamera: { drehung: -14 } },
    { text: 'Rechts geht es wieder hinauf. Die Brücken bringen die feinen Karten vom Hinweg mit.', dauer: 6, kamera: { drehung: 12 } },
    { text: 'Ein Netz ohne Brücken, genauso lange gelernt. Es findet alle Kerne, macht am Rand aber rund doppelt so viele Fehler.', dauer: 7, p: { netz: 'ohne' } },
    { text: 'Gelernt wurde nur bis Rauschen 0,09. Darüber raten beide Netze, und der Vorsprung der Brücken schwindet.', dauer: 6, p: { netz: 'skip', rauschen: 0.18 } },
  ],
  kamera: { hoehe: 34, drehung: 0, breite: 21, oben: 6 },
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
    abb: 'Real feature maps: area is image size, thickness is the number of channels. One channel per level is shown. Push the two central nuclei together.',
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
    const KIPP = 0.42, E = 3.5 / 64, platten = {}, schau = { skip: {}, ohne: {} };
    /** Platte mit n x n Pixeln, Mitte unten bei (x, z); Dicke nach Kanalzahl */
    const platte = (name, n, kan, x, z, h = n * E) => {
      const d = 0.1 + kan * 0.032, g = k.zeige(k.m.tafel(h, h, { nx: n, ny: n, dicke: d, px: 1.6 })), y = h / 2 * Math.cos(KIPP) + d / 2 * Math.sin(KIPP) + 0.04;
      g.rotation.x = -KIPP; g.position.set(x, y, z); platten[name] = g; g.halb = h / 2; g.d = d; return g;
    };
    const auf = (g, u, v, w = 0) => { const z = g.d / 2 + w; return [g.position.x + u, g.position.y + v * Math.cos(KIPP) + z * Math.sin(KIPP), g.position.z - v * Math.sin(KIPP) + z * Math.cos(KIPP)]; };
    const ein = platte('ein', 64, 1, -8.3, -3.4), a = platte('a', 64, 8, -4.35, -3.4), b = platte('b', 32, 16, -1.75, -0.2), c = platte('c', 16, 32, 0, 2.1), d = platte('d', 32, 16, 1.75, -0.2), e = platte('e', 64, 8, 4.35, -3.4), aus = platte('aus', 64, 1, 8.3, -3.4), irr = platte('irr', 64, 1, 8, 1.3, 2.6);
    // Brücken aus Glas auf halber Höhe der Platten
    const bruecke = (l, r) => { const lang = r.position.x - l.position.x - l.halb - r.halb - 0.16, q = k.zeige(k.t.quader(lang, l.halb * 0.5, 0.16, { glas: true, px: 1.5 })); q.position.set(0, l.position.y, l.position.z); q.rotation.x = -KIPP; return q; };
    const stege = [bruecke(a, e), bruecke(b, d)];
    const rand = (g, s) => auf(g, s * g.halb, 0), unten = (g, s) => auf(g, s * g.halb * 0.5, -g.halb), oben = (g, s) => auf(g, s * g.halb * 0.5, g.halb);
    const wege = [[rand(ein, 1), rand(a, -1)], [unten(a, 1), oben(b, 0)], [unten(b, 1), rand(c, -1)], [rand(c, 1), unten(d, -1)], [oben(d, 0), unten(e, -1)], [rand(e, 1), rand(aus, -1)]];
    k.zeige(k.t.striche(wege, { px: 1.6 }));
    const lauf = wege.flat(), kugeln = Array.from({ length: 4 }, () => k.zeige(k.t.kugel(0.13, { ton: 0.9 }))), quer = [[rand(a, 1), rand(e, -1)], [rand(b, 1), rand(d, -1)]], boten = quer.map(() => k.zeige(k.t.kugel(0.13, { ton: 0.9 })));
    const punkt = (l, f) => { const n = l.length - 1, q = Math.min(n - 1e-6, Math.max(0, f) * n), i = Math.floor(q), t = q - i; return l[i].map((v, w) => v + (l[i + 1][w] - v) * t); };
    k.schild(sag('Bild', 'Image'), () => auf(ein, -ein.halb * 0.6, ein.halb), { dx: -6, dy: -40 }); k.schild(sag('Maske', 'Mask'), () => auf(aus, aus.halb * 0.6, aus.halb), { dx: 8, dy: -40 });
    k.schild(sag('16 × 16, 32 Kanäle', '16 × 16, 32 channels'), () => auf(c, 0, -c.halb), { dx: 0, dy: 34 });
    k.schild(sag('Falsche Pixel', 'Wrong pixels'), () => auf(irr, -irr.halb, 0), { dx: -64, dy: 8 });
    const steg = k.schild(sag('Brücke', 'Bridge'), () => [0, a.position.y + 0.5, a.position.z], { dx: 0, dy: -58 });
    const s = platten.ein; k.griff('d', () => { const [u, v] = s.ort(31.5 + p.d / 2, 33); return auf(ein, u, v, 0.1); }, { richtung: [1, 0, 0], proEinheit: 2 / E });
    /** Der Kanal mit der größten Streuung zeigt am meisten. Einmal gewählt, bleibt er je Netz stehen */
    const waehle = (netz, name, t) => (schau[netz][name] ??= Array.from({ length: t.k }, (_, i) => { const w = kanal(t, i).d; let m = 0, q = 0; for (const v of w) { m += v; q += v * v; } m /= w.length; return q / w.length - m * m; }).reduce((best, v, i, l) => (v > l[best] ? i : best), 0));
    return {
      neu() {
        const { z, n, l } = rechne(p); ein.grau(z.bild); aus.marken(z.bild, l.marken, { deck: 0.75 });
        irr.marken(wende(z.wahr, (v) => (v ? 0.78 : 0.97)), { b: 64, h: 64, d: Array.from(l.maske.d, (m, i) => (m && !z.wahr.d[i] ? 'falschpositiv' : !m && z.wahr.d[i] ? 'falschnegativ' : 0)) }, { deck: 1, rand: false });
        for (const name of ['a', 'b', 'c', 'd', 'e']) { const w = kanal(n[name], waehle(p.netz, name, n[name])); let m = 0; for (const v of w.d) m = Math.max(m, v); platten[name].grau(w, { max: m || 1 }); }
        const mit = p.netz === 'skip'; stege.forEach((q) => { q.visible = mit; }); steg.sichtbar = mit;
      },
      bild(t) {
        kugeln.forEach((q, i) => { q.position.set(...punkt(lauf, (t * 0.09 + i / 4) % 1)); });
        boten.forEach((q, i) => { q.visible = p.netz === 'skip'; q.position.set(...punkt(quer[i], (t * 0.32 + i * 0.4) % 1)); });
      },
    };
  },
};
