// Verlust und Maß: zwei Masken übereinander. Treffer, zu viel und fehlt sind drei Papiere, dieselben Stücke liegen als Streifen auf einem Maßstab von 0 bis 1
import { male, leer, distanz, wende, vergleich, fest, zahl, klemm } from '../rechnen.js';
import { sag } from '../sprache.js';

// Mitten auf den Ecken zwischen den Pixeln: Eine Scheibe mit Radius 10 ist genau 20 Pixel breit
const N = 56, CX = 20.5, CY = 27.5, N2 = N * N;
const scheibe = (x0, r) => male(N, N, (x, y) => (Math.hypot(x - x0, y - CY) <= r ? 1 : 0), Uint8Array);
/** Größter Weg von a zum nächsten Pixel von b: {weg, von, nach}. Bei Gleichstand nahe der Mittelzeile und rechts */
function weit(a, b) {
  const D = distanz(wende(b, (v) => 1 - v, Uint8Array)); let von = -1, weg = -1;
  for (let i = 0; i < N2; i++) if (a.d[i] && D.d[i] > weg + 1e-6 || (a.d[i] && D.d[i] > weg - 1e-6 && Math.abs(Math.floor(i / N) - CY) <= Math.abs(Math.floor(von / N) - CY))) { weg = D.d[i]; von = i; }
  let nach = von, best = Infinity; for (let i = 0; i < N2; i++) if (b.d[i]) { const q = Math.hypot(i % N - von % N, Math.floor(i / N) - Math.floor(von / N)); if (q < best) { best = q; nach = i; } }
  return { weg, von, nach };
}
let merk = { s: '' };
function rechne(p) {
  const s = `${p.s}|${p.rp}|${p.r}`; if (merk.s === s) return merk;
  const wahr = scheibe(CX, p.r), da = scheibe(CX + p.s, p.rp), hin = weit(da, wahr), her = weit(wahr, da);
  const stuecke = wende(da, (v, i) => (v ? (wahr.d[i] ? 3 : 1) : wahr.d[i] ? 2 : 0), Uint8Array);
  return merk = { s, wahr, da, stuecke, ...vergleich(da, wahr), hd: hin.weg >= her.weg ? hin : her };
}

export default {
  id: 'verlust', titel: 'Verlust und Maß',
  text: 'Beim Lernen braucht das Netz eine Zahl, die sinkt, wenn die Maske besser wird: den *Verlust*. Danach brauchst du ein *Maß* für die Güte. Beide vergleichen Vorhersage und Wahrheit. IoU teilt die gemeinsame Fläche durch die gesamte, Dice zählt die gemeinsame doppelt. Die Genauigkeit zählt alle richtigen Pixel und misst bei kleinen Objekten fast nur den Hintergrund.',
  formel: '*L* = 1 − *D*   *D* = [[2 Σ *p* · *g*|Σ *p* + Σ *g*]]   IoU = [[*D*|2 − *D*]]',
  formelText: '*L* Dice-Verlust, *D* Dice-Wert, *p* Vorhersage und *g* Wahrheit je Pixel, beide von 0 bis 1; Σ läuft über alle Pixel',
  begriffe: [
    ['IoU', 'Schnitt geteilt durch Vereinigung, auch Jaccard-Index. Nie größer als Dice.'],
    ['Kreuzentropie', 'Verlust je Pixel, über alle gemittelt. Bei kleinen Objekten bestimmt der Hintergrund.'],
    ['Hausdorff-Abstand', 'Der weiteste Weg von einem Pixel der einen Maske zur anderen Maske.'],
  ],
  grenze: 'Kein Maß genügt allein. Dice sieht weder Form noch Anzahl, und der Hausdorff-Abstand hängt an einem einzigen Pixel. Beim Lernen ist *p* eine Wahrscheinlichkeit, hier nur 0 oder 1. Jedes Maß ist nur so gut wie die von Hand gezeichnete Wahrheit.',
  frage: {
    text: 'In deinen Bildern gehört 1 % der Pixel zu Kernen. Ein Netz meldet 99 % richtige Pixel. Was folgt daraus?',
    antworten: [{ t: 'Fast nichts, eine leere Maske schafft das auch', richtig: true }, { t: 'Es findet 99 % der Kerne, nur Ränder sind ungenau' }, { t: 'Der Dice-Wert liegt dann ebenfalls bei etwa 0,99' }],
    warum: '**Fast nichts.** Eine leere Maske hat alle 99 % Hintergrund richtig und keinen einzigen Kern gefunden. Ihr Dice-Wert ist 0. Die Genauigkeit zählt jedes Pixel gleich, also entscheidet die häufige Klasse. IoU und Dice lassen den richtig erkannten Hintergrund weg und zeigen den Fehler sofort.',
  },
  abb: 'Zwei Masken und dieselben Stücke als Streifen: Links liegt der Zähler, der ganze Streifen ist der Nenner. Zieh an der Vorhersage.',
  regler: [
    { id: 's', name: 'Verschiebung', min: 0, max: 19, schritt: 1, wert: 6, einheit: 'px' },
    { id: 'rp', name: 'Radius Vorhersage', min: 3, max: 16, schritt: 1, wert: 10, einheit: 'px' },
    { id: 'r', name: 'Radius Objekt', min: 3, max: 16, schritt: 1, wert: 10, einheit: 'px' },
  ],
  werte: (p) => { const q = rechne(p); return [
    { name: sag('Dice-Verlust', 'Dice loss'), wert: fest(1 - q.dice, 2) },
    { name: sag('Genauigkeit', 'Pixel accuracy'), wert: `${fest(100 * q.genau, 1)} %` },
    { name: sag('Hausdorff-Abstand', 'Hausdorff distance'), wert: `${fest(q.hd.weg, 1)} px` },
  ]; },
  rechnung: (p) => { const { tp, fp, fn, iou, dice } = rechne(p); return [
    `IoU = ${tp} / (${tp} + ${fp} + ${fn}) = ${fest(iou, 2)}`,
    `*D* = 2 · ${tp} / (2 · ${tp} + ${fp} + ${fn}) = ${fest(dice, 2)}`,
  ]; },
  aufgabe: { text: 'Verfehle das Objekt ganz und erreiche trotzdem mehr als 97 % Genauigkeit.', geschafft: (p) => { const q = rechne(p); return q.tp === 0 && q.genau > 0.97; }, lob: 'Kein einziger Treffer, und doch sind über 97 % der Pixel richtig: Fast alles ist Hintergrund. IoU und Dice stehen auf 0.' },
  demo: [
    { text: 'Vorhersage und Wahrheit decken sich. Jedes Pixel des Objekts ist ein Treffer, IoU und Dice sind 1.', dauer: 6, p: { s: 0, rp: 12, r: 12 } },
    { text: 'Verrutscht die Vorhersage, gehen Treffer verloren. Dice zählt sie doppelt und sinkt langsamer als IoU.', dauer: 7, p: { s: 9 } },
    { text: 'Ein kleines Objekt, ganz verfehlt. Die Genauigkeit liegt trotzdem bei 98 %, denn fast alles ist Hintergrund.', dauer: 7, p: { s: 8, rp: 3, r: 3 } },
    { text: 'Zu groß gemalt: Kein Pixel des Objekts fehlt, trotzdem sinken IoU und Dice durch die falschen Pixel.', dauer: 7, p: { s: 0, rp: 16, r: 10 } },
  ],
  quellen: [
    { titel: 'Maier-Hein, Reinke et al. 2024: Metrics Reloaded', url: 'https://www.nature.com/articles/s41592-023-02151-z' },
    { titel: 'MONAI: DiceLoss', url: 'https://pypi.org/project/monai/1.6.2/' },
  ],
  en: {
    titel: 'Loss and metric',
    text: 'To learn, the network needs a number that falls as the mask gets better: the *loss*. Afterwards you need a *metric* that says how good it is. Both compare prediction and truth. IoU divides the shared area by the total area, Dice counts the shared area twice. Accuracy counts all correct pixels, and with small objects it measures little but background.',
    formelText: '*L* Dice loss, *D* Dice score, *p* prediction and *g* truth per pixel, both from 0 to 1; Σ runs over all pixels',
    begriffe: [
      ['IoU', 'Intersection divided by union, also called Jaccard index. Never larger than Dice.'],
      ['Cross-entropy', 'Loss per pixel, averaged over all. With small objects the background dominates.'],
      ['Hausdorff distance', 'The farthest that any pixel of one mask lies from the other mask.'],
    ],
    grenze: 'No metric is enough on its own. Dice sees neither shape nor number, and the Hausdorff distance depends on a single pixel. In training *p* is a probability, here it is only 0 or 1. Every metric is only as good as the truth drawn by hand.',
    frage: {
      text: 'In your images 1 % of the pixels belong to nuclei. A network reports 99 % correct pixels. What follows?',
      antworten: ['Almost nothing, an empty mask does that too', 'It finds 99 % of the nuclei, only edges are off', 'The Dice score is then about 0.99 as well'],
      warum: '**Almost nothing.** An empty mask gets the full 99 % of background right and has not found a single nucleus. Its Dice score is 0. Accuracy counts every pixel the same, so the more common class decides. IoU and Dice leave out the correctly recognised background and show the error at once.',
    },
    abb: 'Two masks and the same pieces as strips: the numerator lies on the left, the whole strip is the denominator. Drag the prediction.',
    regler: { s: { name: 'Shift' }, rp: { name: 'Prediction radius' }, r: { name: 'Object radius' } },
    aufgabe: { text: 'Miss the object completely and still reach more than 97 % accuracy.', lob: 'Not a single hit, and yet more than 97 % of the pixels are correct: almost everything is background. IoU and Dice are at 0.' },
    demo: [
      'Prediction and truth coincide. Every pixel of the object is a hit, IoU and Dice are 1.',
      'If the prediction slips, hits are lost. Dice counts them twice and falls more slowly than IoU.',
      'A small object, missed completely. Accuracy is still 98 %, because almost everything is background.',
      'Painted too large: no pixel of the object is missing, yet IoU and Dice drop because of the wrong pixels.',
    ],
  },
  szene(k, p) {
    const BODEN = leer(N, N), GRUND = '#dadcdb'; let anfang = [0, 0];
    return {
      male(z) {
        const h = z.hoch, u = z.u, q = rechne(p), { tp, fp, fn, tn } = q, px = h ? 13 : 14, klein = u < 21;
        // Beide Masken übereinander, in drei Stücke zerlegt
        const f = z.druck(BODEN, { x: 0.8, y: 1.6, b: z.feld(N, N, { x: 0, y: 0, b: h ? 12.2 : 16.7 }).b, titel: sag('Zwei Masken übereinander', 'Two masks on top of each other'), ton: () => 0.865, gitter: true });
        z.marken(f, q.stuecke, { hebung: 0.05 }); z.schnitt(f, q.wahr, { voll: true, px: 1.6 }); z.schnitt(f, q.da, { px: 1.6 });
        const [mx, my] = f.mitte(CX, CY), vx = mx + p.s * f.s, rand = (x, r, a) => [x + a * 0.71 * r * f.s, my + a * 0.71 * r * f.s], w = rand(mx, p.r, -1), v = rand(vx, p.rp, 1);
        if (q.hd.weg > 0.5) {
          const [a, b] = [q.hd.von, q.hd.nach].map((i) => f.mitte(i % N, Math.floor(i / N))), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], t = `Hausdorff ${fest(q.hd.weg, 1)} px`, tb = z.textbreite(t, px, 600) / 2 + 0.3, links = m[0] < mx;
          // Liegt der weiteste Weg links, steht das Schild unten links, sonst oben rechts: dort ist neben den Griffen Platz
          const x = links ? Math.max(f.x + tb, Math.min(m[0], vx - 0.8 - tb)) : Math.min(f.x + f.b - tb, Math.max(m[0], mx + 0.8 + tb)), y = my + (links ? 1 : -1) * (Math.max(p.r, p.rp) * f.s + 1.1);
          z.linie([m, [klemm(m[0], x - tb + 0.3, x + tb - 0.3), y]], { farbe: 'frage', px: 2, saum: true }); z.linie([a, b], { farbe: 'frage', px: 4, saum: true }); for (const c of [a, b]) z.kreis(...c, 4.5 / u, { farbe: 'frage', rand: 'tinte' }); z.schild(t, x, y, { farbe: 'frage', px });
        }
        // Schilder neben die Griffe, notfalls darunter
        const wt = sag('Wahrheit', 'Truth'), vt = sag('Vorhersage', 'Prediction'), [wb, vb] = [wt, vt].map((q) => z.textbreite(q, px, 600) / 2 + 0.3), g = 14 / u, gy = my + p.rp * f.s + 1.1, x1 = Math.min(f.x + f.b - vb, Math.max(v[0] + 1.9, vx + g + 0.2 + vb));
        z.schild(wt, Math.max(f.x + wb, Math.min(w[0] - 1.6, mx - g - 0.2 - wb)), w[1] - 1.4, { zu: w, px }); z.schild(vt, x1, x1 - vb < vx + g ? gy + g + 0.7 : v[1] + 1.4, { zu: v, px });
        // Die Vorhersage liegt lose: Man fasst sie irgendwo im Bild an und schiebt
        z.zeigFrei(f.x, f.y, f.b, f.h, (x, y, art) => { if (art === 'start') anfang = [x, p.s]; else k.setze('s', anfang[1] + (x - anfang[0]) / f.s); });
        // Dieselben Stücke als Streifen: links der Zähler, der ganze Streifen ist der Nenner
        const P = [['treffer', tp, sag('Treffer', 'hit')], ['falschpositiv', fp, sag('zu viel', 'too much')], ['falschnegativ', fn, sag('fehlt', 'missing')], [GRUND, tn, sag('Hintergrund', 'background')]], [T, F, W, H] = P;
        const reihen = [['IoU', sag('gemeinsam durch gesamt', 'shared over total'), [T], q.iou], ['Dice', sag('gemeinsam zählt doppelt', 'shared counts twice'), [T, T], q.dice], [sag('Genauigkeit', 'Accuracy'), klein && !h ? sag('richtig / alle', 'correct / all') : sag('richtig durch alle Pixel', 'correct over all pixels'), [T, H], q.genau]];
        const x0 = h ? 0.62 : f.x + f.b + 1.1, y0 = h ? f.y + f.h + 0.9 : f.y - 0.18, b = 30 - 0.6 - x0 - (h ? 10 : 0), hoch = h ? 23.6 - y0 : f.h + 0.36, l = x0 + 0.5, br = b - 1, je = (hoch - (h ? 1 : 1.3)) / 3, dick = h ? 1.15 : klein ? 1.9 : 2.7;
        z.rechteck(x0, y0, b, hoch); if (!h) z.text(sag('Dieselben Stücke als Streifen', 'The same pieces as strips'), x0, y0 - 7 / u, { gewicht: 700, max: b });
        reihen.forEach(([name, sinn, zaehler, wert], j) => {
          const y = y0 + (h ? 0.15 : 0.2) + j * je, ys = y + (h ? 0.95 : klein ? 1.15 : 1.1), yu = ys + dick + 0.22, alle = [...zaehler, F, W], ganz = alle.reduce((s, e) => s + e[1], 0), e = z.text(name, l, ys - 6 / u, { farbe: 'tinte', gewicht: 700, px: klein ? 15 : 17 }); let x = l;
          z.text(sinn, l + e + 0.4, ys - 6 / u, { farbe: 'blass', px: klein ? 12.5 : 13.5, max: br - e - (h ? 3.4 : 0.35) });
          for (const [c, n] of alle) { const s = n / ganz * br; if (s * u > 0.3) z.rechteck(x, ys, s, dick, { farbe: c, hebung: 0.05, rand: s * u > 5 ? 'papier' : null, px: 1 }); if (z.textbreite(String(n), 13, 600) < s - 0.2) z.text(String(n), x + s / 2, ys + dick / 2 + 4.5 / u, { px: 13, an: 'mitte', gewicht: 600, farbe: c === 'falschpositiv' || c === 'falschnegativ' ? 'papier' : 'tinte' }); x += s; }
          // Maßstab von 0 bis 1, dick bis dahin, wo der Zähler aufhört
          const xv = l + wert * br, t = j < 2 ? fest(wert, 2) : `${fest(100 * wert, 1)} %`, tb = z.textbreite(t, 17, 700) / 2; z.linie([[l, yu], [l + br, yu]], { farbe: 'blass', px: 1 }); for (const m of [0, 0.25, 0.5, 0.75, 1]) z.linie([[l + m * br, yu], [l + m * br, yu + 5 / u]], { farbe: 'blass', px: 1 });
          if (wert > 0) z.linie([[l, yu], [xv, yu]], { farbe: 'tinte', px: 3.5 }); z.linie([[xv, ys + dick + 0.05], [xv, yu + 0.16]], { farbe: 'tinte', px: 3.5 });
          if (h) z.text(t, l + br, ys - 6 / u, { px: 16, gewicht: 700, an: 'rechts', farbe: 'tinte' }); else z.text(t, Math.max(l + tb, Math.min(l + br - tb, xv)), yu + 0.25 + 14 / u, { px: klein ? 15 : 17, gewicht: 700, an: 'mitte', farbe: 'tinte' });
        });
        for (const m of [0, 0.25, 0.5, 0.75, 1]) z.text(zahl(m, 2), l + m * br, y0 + hoch - 0.3, { px: 12.5, an: m === 0 ? 'links' : m === 1 ? 'rechts' : 'mitte', farbe: 'blass' });
        // Zeichenerklärung mit den Pixelzahlen, die auch in der Rechnung stehen
        if (h) P.forEach(([c, n, t], i) => { const y = 2.4 + i * 2.2; z.rechteck(14.1, y - 0.6, 0.7, 0.7, { farbe: c, hebung: 0 }); z.text(t, 15.1, y, { px: 13, max: 4.3 }); z.text(`${n} px`, 15.1, y + 0.85, { px: 13, gewicht: 700 }); });
        else z.legende(P.map(([c, n, t]) => [c, `${t} ${n}`]), f.x - 0.18, f.y + f.h + 0.36 + 15 / u);
        // Griffe zuletzt, damit das Blatt sie bei großer Verschiebung nicht verdeckt
        const gx = Math.min(f.x + f.b + 0.55, vx + p.rp * f.s + 1.1); k.griff('s', gx, my + Math.min(1.5, 2.4 * (vx + p.rp * f.s + 1.1 - gx)), { proEinheit: 1 / f.s }); k.griff('rp', vx, gy, { richtung: 'y', proEinheit: 1 / f.s }); if (!klein) k.griff('r', mx, my - p.r * f.s - 1.1, { richtung: 'y', proEinheit: -1 / f.s });
      },
    };
  },
};
