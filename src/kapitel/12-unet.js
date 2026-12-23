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
/** Jedes Stück bekommt die Nummer des Kerns, auf dem es am meisten liegt, damit jede Farbe bei ihrem Kern bleibt. Krümel und doppelte Stücke: 7 und 8 */
function nummern(marken, wahr) {
  const paar = new Map(); marken.d.forEach((m, i) => { if (m) { const k = m * 100 + wahr.d[i]; paar.set(k, (paar.get(k) || 0) + 1); } });
  const nr = new Map(), weg = new Set(); for (const [k] of [...paar].sort((a, b) => b[1] - a[1])) { const m = Math.floor(k / 100), w = k % 100; if (nr.has(m)) continue; if (w && !weg.has(w)) { nr.set(m, w); weg.add(w); } else nr.set(m, 7 + m % 2); }
  return nr;
}
/** Netz laufen lassen; die letzten Ergebnisse bleiben liegen, denn Messwerte und Zeichnung fragen dasselbe */
function rechne(p) {
  const s = `${p.netz}|${p.d}|${p.rauschen}`; if (speicher.has(s)) return speicher.get(s);
  const z = zellen(p), n = unet(z.bild, gewicht(p.netz), { skip: p.netz === 'skip' }), l = lies(n.aus), i = instanzen(l.marken, z.wahr), v = vergleich(l.maske, z.wahr), r = { z, n, l, fehler: v.fp + v.fn, tp: i.tp, nummer: nummern(l.marken, z.wahr) };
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
  abb: 'Echte Merkmalskarten. Von jeder Stufe liegen einige Kanäle übereinander. Zieh am Griff im Bild die mittleren Kerne zusammen.',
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
    { text: 'Gelernt wurde nur bis Rauschen 0,09. Darüber irren sich beide Netze oft, und der Vorsprung der Brücken ist weg.', dauer: 6, p: { netz: 'skip', rauschen: 0.18 } },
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
    abb: 'Real feature maps. Each level shows a pile of some of its channels. Drag the handle in the image to push the middle nuclei together.',
    regler: { netz: { name: 'Bridges', wahl: { skip: 'with', ohne: 'without' } }, d: { name: 'Distance of nuclei' }, rauschen: { name: 'Noise' } },
    aufgabe: { text: 'Push the nuclei together to 12.5 px or less so that the network still matches all six.', lob: 'Six out of six, although two nuclei clearly overlap. This was learned from examples, nobody wrote a rule for it.' },
    demo: [
      'The image is on the left. Two convolutions, shrink, two more convolutions: down it goes to 16 × 16 pixels.',
      'On the right it goes up again. The bridges bring along the fine maps from the way down.',
      'A network without bridges, trained for just as long. It finds every nucleus but makes about twice as many errors at the edges.',
      'Training only went up to noise 0.09. Beyond that both networks err often, and the lead of the bridges is gone.',
    ],
    quellen: ['Ronneberger, Fischer & Brox 2015: U-Net', 'nnU-Net (source code and documentation)'],
  },
  szene(k, p) {
    const schau = { skip: {}, ohne: {} };
    /** Die n Kanäle mit der größten Streuung zeigen am meisten. Einmal gewählt, bleiben sie je Netz stehen */
    const waehle = (netz, name, t, n) => (schau[netz][name] ??= Array.from({ length: t.k }, (_, i) => { const w = kanal(t, i).d; let m = 0, q = 0; for (const v of w) { m += v; q += v * v; } m /= w.length; return [i, q / w.length - m * m]; }).sort((a, b) => b[1] - a[1]).map(([i]) => i)).slice(0, n);
    return {
      male(z) {
        const { z: zelle, n, l, nummer } = rechne(p), h = z.hoch, u = z.u, mit = p.netz === 'skip', eng = u < 20, karten = {};
        // Stapel aus den ersten zahl Kanälen. Gemerkt wird, wo er wirklich liegt: x und y der Hülle, unten die vordere Karte
        const stapel = (name, x, y, b, zahl, versatz = 0.34) => {
          const t = n[name], q = waehle(p.netz, name, t, zahl).map((i) => kanal(t, i)), m = Math.max(...q.map((w) => w.d.reduce((s, v) => Math.max(s, v), 0)), 1e-6), f = z.stapel(q, { x, y, b, dx: versatz, dy: -versatz, max: m, gitter: false }), a = f[0], e = f[zahl - 1];
          karten[name] = { x: a.x - 0.1, y: e.y - 0.1, b: e.x + e.b - a.x + 0.2, h: a.y + a.h - e.y + 0.2, vorn: a.x + a.b }; const wort = `${eng && !h ? '' : h ? `${t.b} px, ` : `${t.b} × ${t.h}, `}${t.k} ${sag('Kanäle', 'channels')}`, px = h ? 12 : 13.5; z.text(wort, Math.min(a.x - 0.1, z.B - 0.4 - z.textbreite(wort, px)), a.y + a.h + 0.1 + 17 / u, { px, deck: 0.9 });
        };
        if (h) { stapel('a', 0.7, 7.6, 5.6, 3, 0.26); stapel('b', 2, 14.4, 4.3, 4, 0.3); stapel('c', 8.5, 18.2, 4.3, 4, 0.3); stapel('d', 15.1, 14.4, 4.3, 4, 0.3); stapel('e', 13.8, 7.6, 5.6, 3, 0.26); }
        else { stapel('a', 6.9, 0.9, 6.4, 4); stapel('b', 6.9, 8.6, 5.4, 5); stapel('c', 11.05, 13.4, 5.1, 6); stapel('d', 16.5, 8.6, 5.4, 5); stapel('e', eng ? 16.2 : 16.8, 0.9, 6.4, 4); }
        const { a, b, c, d, e } = karten, y = (q) => q.y + q.h / 2, w = { px: 3 }, [x1, x2] = eng ? [a.x + a.b - 0.25, e.x + e.b - 0.25] : [Math.min(a.vorn, b.x + b.b) - 0.4, Math.min(e.vorn, d.x + d.b) - 0.4];
        // Brücken: Fehlen sie, fehlt auch der Pfeil
        if (mit) for (const [q, r, t] of [[a, e, true], [b, d, false]]) { z.pfeil([q.x + q.b + 0.25, y(q)], [r.x - 0.25, y(r)], { farbe: 'papier', px: 7 }); if (t) z.text(sag('Brücke', 'Bridge'), (q.x + q.b + r.x) / 2, y(q) - 0.45, { an: 'mitte', gewicht: 700 }); }
        const ab = eng ? -0.35 : 0.15; z.pfeil([x1, a.y + a.h + ab], [x1, b.y - 0.2], w); z.pfeil([x2, d.y - 0.1], [x2, e.y + e.h + ab + 0.15], w);
        const yb = b.y + b.h + (h ? -0.5 : 0.3 + 17 / u), yc = c.y + c.h * 0.55; z.pfeil(h ? [b.x + b.b + 0.3, yb] : [b.x + b.b * 0.45, yb], [c.x - 0.25, yc], w); z.pfeil([c.x + c.b + 0.25, h ? yc - 0.6 : yc], h ? [d.x - 0.3, yb] : [d.x + d.b * 0.4, yb], w);
        // Bild hinein, Maske heraus, daneben oder darunter, was daran falsch ist. Hochkant liegen alle drei in der oberen Zeile
        const by = h ? 1.3 : 1.55, ein = z.druck(zelle.bild, { x: h ? 0.75 : 0.6, y: by, b: h ? 5.1 : eng ? 6 : 5.4, titel: sag('Bild', 'Image') }), aus = z.leer(64, 64, { x: h ? 14.2 : eng ? 23.35 : 24, y: by, b: h ? 5.1 : eng ? 6 : 5.4, titel: sag('Maske', 'Mask') }); z.marken(aus, l.marken, { farbe: (m) => nummer.get(m) });
        const irr = z.druck(zelle.wahr, { x: h ? 7.6 : 22.15, y: h ? by : 10.2, b: h ? 5.1 : 7.35, titel: sag('Falsche Pixel', 'Wrong pixels'), ton: (v) => (v ? 0.66 : 1), gitter: false }), falsch = { b: 64, h: 64, d: Array.from(l.maske.d, (m, i) => (m && !zelle.wahr.d[i] ? 'falschpositiv' : !m && zelle.wahr.d[i] ? 'falschnegativ' : 0)) }; z.marken(irr, falsch, { hebung: 0 });
        const zeichen = [['falschpositiv', sag('zu viel', 'too much')], ['falschnegativ', sag('fehlt', 'missing')]], px = eng ? 12 : 13.5, lang = zeichen.reduce((s, [, t]) => s + z.textbreite(t, px) + 37 / u, -18 / u); z.legende(zeichen, Math.min(irr.x - 0.18, (h ? e.x - 0.3 : z.B - 0.4) - lang), irr.y + irr.h + (h ? 0.18 : 0.3) + 15 / u, { px });
        if (h) { z.pfeil([2, ein.y + ein.h + 0.35], [2, a.y - 0.05], w); z.pfeil([17.4, e.y - 0.1], [17.4, aus.y + aus.h + 0.4], w); z.pfeil([aus.x - 0.4, y(aus)], [irr.x + irr.b + 0.4, y(aus)], { px: 2 }); }
        else {
          const yp = eng ? ein.y + 0.2 * ein.h : y(a); z.pfeil([ein.x + ein.b + 0.35, yp], [a.x - 0.15, yp], w); z.pfeil([e.x + e.b + 0.15, y(e)], [aus.x - 0.35, y(e)], w); // quer am Handy über dem Griff vorbei
          const o = { px: eng ? 12.5 : 14 }, yt = z.absatz(sag('**Hinunter:** halb so groß, jeder Wert sieht mehr.', '**Down:** half the size, each value sees more.'), 0.6, eng ? 9.8 : 10.6, 5.5, o);
          z.absatz(mit ? sag('**Hinauf:** wieder größer, Brücken bringen feine Ränder.', '**Up:** large again, bridges bring fine edges.') : sag('**Hinauf:** wieder größer, aber die feinen Ränder fehlen.', '**Up:** large again, but the fine edges are missing.'), 0.6, yt + 30 / u, 5.5, o);
        }
        // Griff rechts neben dem mittleren Paar, so weit weg, dass er keinen Kern verdeckt
        const r = 13 / (ein.s * u); z.linie([ein.mitte(31.5 + p.d / 2, 33), ein.mitte(40.5 + p.d / 2 + r, 33)], { px: 2, saum: true }); k.griff('d', ...ein.mitte(40.5 + p.d / 2 + r, 33), { proEinheit: 2 / ein.s });
      },
    };
  },
};
