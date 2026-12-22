// Verlust und Maß: zwei Masken übereinander. Höhe heißt, wie viele Masken ein Pixel decken, daraus wachsen IoU, Dice und Genauigkeit
import { male, distanz, wende, vergleich, fest } from '../rechnen.js';
import { sag } from '../sprache.js';

const N = 56, CX = 20, CY = 28, N2 = N * N;
const scheibe = (x0, r) => male(N, N, (x, y) => (Math.hypot(x - x0, y - CY) <= r ? 1 : 0), Uint8Array);
/** Größter Weg von a zum nächsten Pixel von b: {weg, von, nach} */
function weit(a, b) {
  const D = distanz(wende(b, (v) => 1 - v, Uint8Array)); let von = -1, weg = -1;
  for (let i = 0; i < N2; i++) if (a.d[i] && D.d[i] > weg + 1e-6 || (a.d[i] && D.d[i] > weg - 1e-6 && Math.abs(Math.floor(i / N) - CY) < Math.abs(Math.floor(von / N) - CY))) { weg = D.d[i]; von = i; }
  let nach = von, best = Infinity; for (let i = 0; i < N2; i++) if (b.d[i]) { const q = Math.hypot(i % N - von % N, Math.floor(i / N) - Math.floor(von / N)); if (q < best) { best = q; nach = i; } }
  return { weg, von, nach };
}
let merk = { s: '' };
function rechne(p) {
  const s = `${p.s}|${p.rp}|${p.r}`; if (merk.s === s) return merk;
  const wahr = scheibe(CX, p.r), da = scheibe(CX + p.s, p.rp), hin = weit(da, wahr), her = weit(wahr, da);
  return merk = { s, wahr, da, ...vergleich(da, wahr), hd: hin.weg >= her.weg ? hin : her };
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
  abb: 'Höhe heißt: so viele Masken decken das Pixel. IoU vergleicht Grundflächen, Dice Volumen, Genauigkeit alle Pixel. Verschieb die Vorhersage.',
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
    { text: 'Verrutscht die Vorhersage, gehen Treffer verloren. Dice zählt sie doppelt und sinkt langsamer als IoU.', dauer: 7, p: { s: 9 }, kamera: { hoehe: 40, drehung: -14 } },
    { text: 'Ein kleines Objekt, ganz verfehlt. Die Genauigkeit bleibt über 98 %, denn fast alles ist Hintergrund.', dauer: 7, p: { s: 8, rp: 3, r: 3 }, kamera: { hoehe: 30, drehung: 12 } },
    { text: 'Zu groß gemalt: Kein Pixel des Objekts fehlt, trotzdem sinken IoU und Dice durch die falschen Pixel.', dauer: 7, p: { s: 0, rp: 16, r: 10 } },
  ],
  kamera: { hoehe: 33, drehung: -6, breite: 20.4, oben: 8.2 },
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
    abb: 'Height means: this many masks cover the pixel. IoU compares base areas, Dice volumes, accuracy all pixels. Move the prediction.',
    regler: { s: { name: 'Shift' }, rp: { name: 'Prediction radius' }, r: { name: 'Object radius' } },
    aufgabe: { text: 'Miss the object completely and still reach more than 97 % accuracy.', lob: 'Not a single hit, and yet more than 97 % of the pixels are correct: almost everything is background. IoU and Dice are at 0.' },
    demo: [
      'Prediction and truth coincide. Every pixel of the object is a hit, IoU and Dice are 1.',
      'If the prediction slips, hits are lost. Dice counts them twice and falls more slowly than IoU.',
      'A small object, missed completely. Accuracy stays above 98 %, because almost everything is background.',
      'Painted too large: no pixel of the object is missing, yet IoU and Dice drop because of the wrong pixels.',
    ],
  },
  szene(k, p) {
    const S = 9.2, F = S / N, X = -5.3, Z = -1.25, LAGE = 0.66, H = 5, XS = [2, 5.2, 8.4], ZS = -3.3, W = 2.1;
    const feld = k.zeige(k.m.saeulen(N, N, { b: S, t: S })); feld.position.set(X, 0, Z);
    const ort = (x, y, h) => { const [a, , c] = feld.ort(x, y, 0); return [a + X, h, c + Z]; };
    // Drei Säulen gleicher Höhe, gestapelt aus vier Anteilen: Treffer, richtiger Hintergrund, falsch positiv, falsch negativ
    const teile = Array.from({ length: 4 }, () => { const q = k.zeige(k.m.saeulen(3, 1, { b: 9.6, t: 3.2, luecke: 1 - W / 3.2 })); q.position.set(XS[1], 0, ZS); return q; });
    let nacht = false; const ART = [{ marke: 'treffer' }, { grau: 0.84 }, { marke: 'falschpositiv' }, { marke: 'falschnegativ' }]; // im Dunkeln wird der Hintergrund dunkler, sonst sieht man die hellen Linien davor nicht
    const marke = XS.map(() => k.zeige(k.t.strich(Array.from({ length: 5 }, () => [0, 0, 0]), { px: 3 })));
    const NAME = ['IoU', 'Dice', sag('Genauigkeit', 'Accuracy')], zahlen = () => { const q = rechne(p); return [q.iou, q.dice, q.genau]; };
    const karten = XS.map((x, i) => { const c = k.zeige(k.f.karte(3, 2.4, (g, B, Hk, stil) => {
      if (nacht !== stil.dunkel) { nacht = stil.dunkel; ART[1].grau = nacht ? 0.4 : 0.84; zeichneFeld(); }
      g.textAlign = 'center'; g.font = `italic ${B * 0.15}px serif`; g.fillText(NAME[i], B / 2, Hk * 0.34); g.font = `700 ${B * 0.27}px serif`; g.fillText(i < 2 ? fest(zahlen()[i], 2) : `${fest(100 * zahlen()[i], 1)} %`, B / 2, Hk * 0.83);
    })); c.rotation.x = -Math.PI / 2; c.position.set(x, 0.05, 0.9); return c; });
    // Hausdorff-Abstand als Stab zwischen zwei Pfosten
    const stab = k.zeige(k.t.pfeil([0, 0, 0], [1, 0, 0], { px: 2.4, doppelt: true, spitze: 0.26 })), pfosten = k.zeige(k.t.striche([[[0, 0, 0], [0, 1, 0]], [[0, 0, 0], [0, 1, 0]]], { px: 1.6 }));
    const enden = () => { const { von, nach } = rechne(p).hd, o = (i) => ort(i % N, Math.floor(i / N), 2 * LAGE + 0.75); return [o(von), o(nach)]; };
    const mitte = (wahl) => { // das Pixel dieser Sorte, das am tiefsten in seiner Fläche liegt, bei Gleichstand das vordere
      const { wahr, da } = rechne(p), D = distanz(wende(da, (v, i) => (wahl(v, wahr.d[i]) ? 1 : 0), Uint8Array)); let best = 0.5, wo = null;
      for (let i = 0; i < N2; i++) { const w = D.d[i] + 0.012 * Math.floor(i / N); if (D.d[i] > 0.5 && w > best) { best = w; wo = i; } } return wo;
    };
    const wo = {}, zeigt = (n, h) => () => { const i = wo[n] ?? CY * N + CX; return ort(i % N, Math.floor(i / N), h * LAGE); };
    const s1 = k.schild(sag('Treffer', 'hit'), zeigt('tp', 2), { dx: -8, dy: -84 }), s2 = k.schild(sag('nur Vorhersage', 'prediction only'), zeigt('fp', 1), { dx: k.handy ? 58 : 100, dy: 56 }), s3 = k.schild(sag('nur Wahrheit', 'truth only'), zeigt('fn', 1), { dx: -40, dy: 66 });
    const s4 = k.schild('Hausdorff', () => { const [a, b] = enden(); return a.map((v, i) => (v + b[i]) / 2); }, { dx: 62, dy: -52 });
    const s5 = k.schild(sag('Dice-Verlust', 'Dice loss'), () => [XS[1], H * (1 + rechne(p).dice) / 2, ZS + W / 2], { dx: 4, dy: -96, handy: false });
    k.schild(sag('Hintergrund', 'background'), () => [XS[2] + W / 2, H * 0.45, ZS], { dx: 56, dy: 6, handy: false });
    k.griff('s', () => ort(CX + p.s + p.rp + 3, CY, 0.2), { richtung: [1, 0, 0], proEinheit: 1 / F });
    if (!k.handy) k.griff('rp', () => ort(CX + p.s, CY + p.rp + 3, 0.2), { richtung: [0, 0, 1], proEinheit: 1 / F });
    /** Pixelfeld und die drei Säulen */
    function zeichneFeld() {
      const { wahr, da, tp, fp, fn, tn } = rechne(p), n = tp + fp + fn;
      feld.setze((x, y, i) => { const a = da.d[i], b = wahr.d[i]; return a || b ? { h: (a + b) * LAGE, marke: a && b ? 'treffer' : a ? 'falschpositiv' : 'falschnegativ', deck: 0.9 } : { h: 0.04, ...ART[1] }; });
      const anteil = [[tp / n, 0, fp / n, fn / n], [2 * tp / (n + tp), 0, fp / (n + tp), fn / (n + tp)], [tp / N2, tn / N2, fp / N2, fn / N2]], fuss = anteil.map(() => 0);
      teile.forEach((t, j) => t.setze((x) => { const h = anteil[x][j] * H, f = fuss[x]; fuss[x] += h; return h < 1e-4 ? { weg: true } : { h, fuss: f, ...ART[j], deck: 0.9 }; }));
    }
    return {
      neu() {
        const q = rechne(p); zeichneFeld();
        [q.iou, q.dice, q.genau].forEach((v, i) => { const w = W / 2 + 0.05; marke[i].setze([[-w, -w], [w, -w], [w, w], [-w, w], [-w, -w]].map(([a, c]) => [XS[i] + a, v * H + 0.02, ZS + c])); });
        karten.forEach((c) => c.neu());
        wo.tp = mitte((a, b) => a && b); wo.fp = mitte((a, b) => a && !b); wo.fn = mitte((a, b) => !a && b); s1.sichtbar = wo.tp !== null; s2.sichtbar = wo.fp !== null; s3.sichtbar = wo.fn !== null; s5.sichtbar = q.dice < 0.97;
        const [a, b] = enden(), hat = q.hd.weg > 0.5; stab.visible = pfosten.visible = hat; s4.sichtbar = hat;
        if (hat) { stab.setze(a, b); pfosten.setze([a, b].map((o) => [[o[0], 0.1, o[2]], [o[0], o[1] + 0.2, o[2]]])); }
      },
    };
  },
};
