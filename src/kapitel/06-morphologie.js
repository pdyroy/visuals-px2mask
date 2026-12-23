// Morphologie: eine Schablone fährt über die Maske. Ob sie ganz aufliegt oder nur berührt, entscheidet über das Pixel. Maske, Schablone vergrößert, Ergebnis
import { male, wende, element, erodiere, dilatiere, oeffne, schliesse, komponenten, fest } from '../rechnen.js';
import { sag } from '../sprache.js';

const NX = 40, NY = 36, N = NX * NY, KERN = [[10.2, 14.3, 8.4], [29.6, 20.2, 7.9]];
const LOCH = [[9, 12], [10, 12], [9, 13], [10, 13], [31, 19], [32, 19], [31, 20], [32, 20]], KRUME = [[22, 3], [23, 3], [32, 5], [33, 5], [32, 6], [33, 6], [34, 6], [5, 29], [4, 30], [5, 30], [6, 30], [5, 31], [18, 30], [16, 31], [17, 31], [18, 31], [19, 31], [18, 32], [17, 32], [33, 32]];
/** Falsche Brücke zwischen den Kernen, drei Pixel breit */
const steg = (x, y) => { const [[a, b], [c, d]] = KERN, l = Math.hypot(c - a, d - b), t = ((x - a) * (c - a) + (y - b) * (d - b)) / l; return t > 0 && t < l && Math.abs((x - a) * (d - b) - (y - b) * (c - a)) / l < 1.45; };
const hat = (l, x, y) => l.some(([u, v]) => u === x && v === y);
const A = male(NX, NY, (x, y) => (!hat(LOCH, x, y) && (KERN.some(([u, v, r]) => Math.hypot(x - u, y - v) <= r) || steg(x, y) || hat(KRUME, x, y)) ? 1 : 0), Uint8Array);
const zaehle = (m) => m.d.reduce((s, v) => s + v, 0), FLAECHE = zaehle(A), OBJEKTE = komponenten(A).n;
const TUT = { schrumpfen: erodiere, wachsen: dilatiere, oeffnen: oeffne, schliessen: schliesse }, FARBEN = [2, 1, 3, 7, 4, 6, 8, 5];
let merk = { s: '' };
/** Ergebnis und für jedes Pixel der Augenblick auf dem Weg der Schablone, an dem es entschieden ist */
function rechne(p) {
  const s = `${p.op}|${p.r}`; if (merk.s === s) return merk;
  const e = element(p.r), aus = TUT[p.op](A, e), k = komponenten(aus), folge = k.groesse.map((g, i) => [g, i]).slice(1).sort((a, b) => b[0] - a[0]), farbe = [0]; folge.forEach(([, i], n) => { farbe[i] = FARBEN[n % FARBEN.length]; });
  const felder = (i) => { let da = 0, n = 0; const x = i % NX, y = (i - x) / NX; for (const [u, v] of e) { const a = x + u, b = y + v; if (a < 0 || b < 0 || a >= NX || b >= NY) continue; n++; da += A.d[b * NX + a]; } return { da, n }; };
  // Schrumpfen und Wachsen entscheiden über die Mitte. Beim Öffnen und Schließen zählt die ganze Fläche einer Lage, die passt
  const zeit = new Int32Array(N); if (p.op === 'schrumpfen' || p.op === 'wachsen') zeit.forEach((_, i) => { zeit[i] = i; }); else {
    const passt = Uint8Array.from({ length: N }, (_, i) => { const f = felder(i); return (p.op === 'oeffnen' ? f.da === f.n : f.da === 0) ? 1 : 0; });
    for (let y = 0, i = 0; y < NY; y++) for (let x = 0; x < NX; x++, i++) { let erst = N, letzt = 0; for (const [u, v] of e) { const a = x + u, b = y + v, q = b * NX + a; if (a < 0 || b < 0 || a >= NX || b >= NY) continue; if (q > letzt) letzt = q; if (passt[q] && q < erst) erst = q; } zeit[i] = erst < N ? erst : letzt; }
  }
  return merk = { s, e, aus, k, farbe, felder, zeit, flaeche: zaehle(aus) };
}
const urteil = (p) => {
  const { da, n } = rechne(p).felder(p.weg);
  if (p.op === 'schrumpfen') return da === n ? sag('Alle: Sie passt, das Pixel bleibt', 'All: it fits, the pixel stays') : A.d[p.weg] ? sag('Nicht alle: Das Pixel fällt weg', 'Not all: the pixel is dropped') : sag('Nicht alle: Das Pixel bleibt leer', 'Not all: the pixel stays empty');
  if (p.op === 'wachsen') return da ? sag('Mindestens eines: Das Pixel gehört dazu', 'At least one: the pixel belongs to it') : sag('Keines: Das Pixel bleibt leer', 'None: the pixel stays empty');
  if (p.op === 'oeffnen') return da === n ? sag('Alle: Sie passt, ihre ganze Fläche bleibt', 'All: it fits, its whole area stays') : sag('Nicht alle: Diese Lage zählt nicht', 'Not all: this position does not count');
  return da ? sag('Sie berührt die Maske: Diese Lage zählt nicht', 'It touches the mask: this position does not count') : sag('Keines: Ihre ganze Fläche bleibt Hintergrund', 'None: its whole area stays background');
};

export default {
  id: 'morphologie', titel: 'Formen putzen',
  text: 'Nach dem Schwellwert hat die Maske Krümel, Löcher und falsche Brücken. Eine kleine *Schablone* fährt über jedes Pixel. **Schrumpfen** behält es nur, wenn sie dort ganz auf dem Objekt liegt, **Wachsen** schon, wenn sie es berührt. Erst schrumpfen, dann wachsen heißt **Öffnen**: Zu schmale Teile verschwinden. Umgekehrt heißt es **Schließen** und füllt schmale Lücken.',
  formel: 'schrumpfen {*p* : *B*_p_ ⊆ *A*}    wachsen {*p* : *B*_p_ ∩ *A* ≠ ∅}',
  formelText: '*A* Maske, *B*_p_ Schablone mit ihrer Mitte auf Pixel *p*; ⊆ liegt ganz darin, ∩ gemeinsame Pixel, ∅ leer: Es gibt keine',
  begriffe: [
    ['Strukturelement', 'Die Schablone. Ihre Größe und Form legen fest, was als klein gilt.'],
    ['Erosion, Dilatation', 'Die Fachwörter für Schrumpfen und Wachsen.'],
    ['Komponente', 'Pixel, die sich berühren, bilden ein Objekt und bekommen eine Nummer.'],
  ],
  grenze: 'Die Schablone kennt nur Form in Pixeln, keine Bedeutung. Was Krümel entfernt, löscht auch kleine Zellen und dünne Fortsätze. Und jeder Schritt am Rand ändert die Messung: Schrumpfen um 1 Pixel kostet einen Kern mit Radius 10 schon rund 18 % seiner Fläche.',
  frage: {
    text: 'Zwei runde Kerne überlappen deutlich. Du öffnest die Maske mit einer kleineren Scheibe. Was passiert?',
    antworten: [{ t: 'Sie bleiben ein Objekt, fast unverändert', richtig: true }, { t: 'Sie werden an der Einschnürung getrennt' }, { t: 'Beide schrumpfen um den Radius der Scheibe' }],
    warum: '**Sie bleiben ein Objekt.** Öffnen behält alles, was die Scheibe von innen erreicht, und in runde Kerne passt sie fast überall hinein. Das Schrumpfen allein kann die beiden trennen, doch das Wachsen klebt sie danach wieder zusammen. Öffnen löst nur schmale Brücken. Für überlappende Kerne gibt es die Wasserscheide im nächsten Kapitel.',
  },
  abb: 'Die Schablone ist satt gelb, wo sie auf der Maske liegt, und blass, wo nicht. Im Ergebnis hat jedes Objekt eine Farbe. Zeig auf die Maske.',
  regler: [
    { id: 'op', name: 'Schritt', art: 'wahl', wahl: [['schrumpfen', 'Schrumpfen'], ['wachsen', 'Wachsen'], ['oeffnen', 'Öffnen'], ['schliessen', 'Schließen']], wert: 'schrumpfen' },
    { id: 'r', name: 'Radius der Schablone', min: 1, max: 5, schritt: 1, wert: 2, einheit: 'px' },
    { id: 'weg', name: 'Weg der Schablone', min: 0, max: N - 1, schritt: 1, wert: 24 * NX + 26, format: (v) => `${fest(100 * v / (N - 1), 0)} %` },
  ],
  werte: (p) => { const r = rechne(p), f = r.felder(p.weg), a = 100 * (r.flaeche / FLAECHE - 1); return [
    { name: sag('Objekte am Ende', 'Objects at the end'), wert: `${OBJEKTE} → ${r.k.n}` },
    { name: sag('Fläche am Ende', 'Area at the end'), wert: `${a > 0 ? '+' : ''}${fest(a, 0)} %` },
    { name: sag('Felder auf Maske', 'Cells on mask'), wert: `${f.da} / ${f.n}` },
  ]; },
  rechnung: (p) => { const { da, n } = rechne(p).felder(p.weg); return [`${da} ${sag('von', 'of')} ${n} ${sag('Feldern der Schablone liegen auf der Maske', 'cells of the template lie on the mask')}`, urteil(p)]; },
  aufgabe: { text: 'Am Ende sollen genau zwei Objekte übrig sein, mit höchstens 10 % weniger Fläche.', geschafft: (p) => { const r = rechne(p); return r.k.n === 2 && Math.abs(r.flaeche / FLAECHE - 1) <= 0.1; }, lob: 'Öffnen räumt Krümel und Brücke weg, die Kerne bekommen ihre Größe zurück. Was ganz verschwand, kommt nicht wieder.' },
  demo: [
    { text: 'Schrumpfen: Ein Pixel bleibt nur, wenn die Schablone dort ganz aufliegt. Am Rand hängt sie über.', dauer: 7, p: { op: 'schrumpfen', r: 2, weg: N - 1 } },
    { text: 'Öffnen lässt danach wieder wachsen. Krümel und Brücke sind weg, die Kerne haben fast ihre alte Form.', dauer: 6, p: { op: 'oeffnen' } },
    { text: 'Schließen prüft den Hintergrund. In die Löcher passt die Schablone nicht hinein, also werden sie gefüllt.', dauer: 7, p: { op: 'schliessen', weg: 15 * NX + 11 } },
    { text: 'Wachsen mit großem Radius: Auch die Krümel wachsen, und alles verschmilzt zu einem Objekt.', dauer: 7, p: { op: 'wachsen', r: 4, weg: N - 1 } },
  ],
  quellen: [
    { titel: 'OpenCV: Morphological Transformations', url: 'https://github.com/opencv/opencv/blob/4.x/doc/py_tutorials/py_imgproc/py_morphological_ops/py_morphological_ops.markdown' },
    { titel: 'scikit-image: footprints (Quelltext)', url: 'https://github.com/scikit-image/scikit-image/blob/v0.26.0/src/skimage/morphology/footprints.py' },
    { titel: 'ImageJ: MorphoLibJ', url: 'https://github.com/imagej/imagej.github.io/blob/main/_pages/plugins/morpholibj.md' },
  ],
  en: {
    titel: 'Cleaning up shapes',
    text: 'After thresholding, the mask has crumbs, holes and false bridges. A small *template* visits every pixel. **Shrinking** keeps the pixel only if the template lies entirely on the object there, **growing** as soon as it touches it. Shrinking and then growing is called **opening**: parts that are too narrow vanish. The reverse is called **closing** and fills narrow gaps.',
    formel: 'shrink {*p* : *B*_p_ ⊆ *A*}    grow {*p* : *B*_p_ ∩ *A* ≠ ∅}',
    formelText: '*A* mask, *B*_p_ template with its centre on pixel *p*; ⊆ lies entirely inside, ∩ shared pixels, ∅ empty: there are none',
    begriffe: [
      ['Structuring element', 'The template. Its size and shape decide what counts as small.'],
      ['Erosion, dilation', 'The technical terms for shrinking and growing.'],
      ['Component', 'Pixels that touch each other form one object and get a number.'],
    ],
    grenze: 'The template only knows shape in pixels, not meaning. What removes crumbs also deletes small cells and thin processes. And every step at the edge changes the measurement: shrinking by 1 pixel costs a nucleus of radius 10 about 18 % of its area.',
    frage: {
      text: 'Two round nuclei clearly overlap. You open the mask with a smaller disc. What happens?',
      antworten: ['They stay one object, almost unchanged', 'They are separated at the constriction', 'Both shrink by the radius of the disc'],
      warum: '**They stay one object.** Opening keeps everything the disc can reach from inside, and in round nuclei it fits almost everywhere. Shrinking alone can separate the two, but growing glues them together again. Opening only breaks narrow bridges. For overlapping nuclei there is the watershed in the next chapter.',
    },
    abb: 'The template is bright yellow where it rests on the mask and pale where it does not. In the result each object has a colour. Point at the mask.',
    regler: { op: { name: 'Step', wahl: { schrumpfen: 'Shrink', wachsen: 'Grow', oeffnen: 'Open', schliessen: 'Close' } }, r: { name: 'Template radius' }, weg: { name: 'Template path' } },
    aufgabe: { text: 'Exactly two objects should be left at the end, with at most 10 % less area.', lob: 'Opening clears away crumbs and bridge, the nuclei get their size back. What vanished completely does not return.' },
    demo: [
      'Shrinking: a pixel only stays if the template rests on the mask entirely. At the edge it hangs over.',
      'Opening lets things grow again afterwards. Crumbs and bridge are gone, the nuclei almost have their old shape.',
      'Closing tests the background. The template does not fit into the holes, so they are filled.',
      'Growing with a large radius: the crumbs grow too, and everything merges into one object.',
    ],
    quellen: ['OpenCV: Morphological Transformations', 'scikit-image: footprints (source code)', 'ImageJ: MorphoLibJ'],
  },
  szene(k, p) {
    const zeige = (x, y) => k.setze('weg', y * NX + x);
    return {
      male(z) {
        const r = rechne(p), h = z.hoch, u = z.u, x0 = p.weg % NX, y0 = Math.floor(p.weg / NX), { da, n } = r.felder(p.weg), punkt = p.op === 'schrumpfen' || p.op === 'wachsen', b = h ? 11.8 : 13.6, GRAU = 0.62, OFFEN = 0.88;
        const drin = new Set(r.e.map(([a, c]) => `${a},${c}`)), auf = (x, y) => x >= 0 && y >= 0 && x < NX && y < NY && A.d[y * NX + x] > 0, form = male(NX, NY, (x, y) => (drin.has(`${x - x0},${y - y0}`) ? 1 : 0), Uint8Array);
        const vor = z.druck(A, { x: h ? 0.4 : 0.8, y: h ? 1.15 : 1.5, b, titel: sag('Maske *A*', 'Mask *A*'), ton: (v) => (v ? GRAU : 1), gitter: false }), titel = { schrumpfen: ['Ergebnis: geschrumpft', 'Result: shrunk'], wachsen: ['Ergebnis: gewachsen', 'Result: grown'], oeffnen: ['Ergebnis: geöffnet', 'Result: opened'], schliessen: ['Ergebnis: geschlossen', 'Result: closed'] }[p.op];
        // Ergebnis: grau fiel weg, farbig bleibt, blass kam dazu, der Rest ist noch nicht geprüft
        const nach = z.druck(A, { x: h ? 0.4 : 15.6, y: h ? vor.y + vor.h + 1.35 : 1.5, b, titel: sag(...titel), ton: (v, i) => (r.zeit[i] > p.weg ? OFFEN : v && !r.aus.d[i] ? GRAU : 1), gitter: false }), fertig = (i) => r.zeit[i] <= p.weg && r.aus.d[i], neu = (fn) => ({ b: NX, h: NY, d: Array.from(A.d, fn) });
        z.marken(nach, neu((_, i) => (fertig(i) ? r.farbe[r.k.marken.d[i]] : 0)), { hebung: 0.05 }); z.marken(nach, neu((v, i) => (fertig(i) && !v ? 1 : 0)), { farbe: 'papier', deck: 0.5, hebung: 0 });
        // Schablone: sattes Gelb, wo sie aufliegt, blasses, wo sie übersteht
        z.marken(vor, form, { farbe: '#ffe9a8', hebung: 0.05 }); z.marken(vor, wende(form, (v, i) => (v && A.d[i] ? 1 : 0), Uint8Array), { farbe: 'frage', hebung: 0 }); z.marken(vor, form, { farbe: 'transparent', hebung: 0, rand: 'tinte', px: 2 });
        if (punkt) z.rahmen(nach, x0, y0, 1, { dick: 3, aussen: 0.06 }); else for (const [rand, px] of [['tinte', 5.5], ['frage', 3]]) z.marken(nach, form, { farbe: 'transparent', hebung: 0, rand, px });
        // Dieselbe Stelle vergrößert, ein Zettel je Feld der Schablone. Außerhalb des Bildes liegt die Matte
        const w = 2 * p.r + 3, q = p.r + 1, ort = (i) => [x0 + i % w - q, y0 + Math.floor(i / w) - q], raus = ([x, y]) => x < 0 || y < 0 || x >= NX || y >= NY;
        const gross = z.druck(male(w, w, (x, y, i) => (auf(...ort(i)) ? GRAU : 1)), { ...(h ? { x: 13.3, y: 2.6, b: 6.2, titel: sag('Schablone *B*', 'Template *B*') } : { x: 3, y: 15, b: 4.6 }) }); z.loch(gross, male(w, w, (x, y, i) => (raus(ort(i)) ? 1 : 0), Uint8Array));
        for (const [a, c] of r.e) { if (raus([x0 + a, y0 + c])) continue; const [x, y] = gross.ecke(a + q, c + q), s = gross.s, l = 1.5 / u; z.rechteck(x + l, y + l, s - 2 * l, s - 2 * l, { farbe: auf(x0 + a, y0 + c) ? 'frage' : '#ffe9a8', hebung: 0.03, rand: 'tinte', px: 1 }); } z.kreis(...gross.mitte(q, q), 4 / u, { farbe: 'tinte' });
        const [ax, ay] = vor.mitte(x0, y0), [ex, ey] = nach.mitte(x0, y0), rs = (p.r + 0.5) * vor.s, zug = { farbe: 'frage', px: 3, saum: true };
        if (h) z.pfeil([Math.min(ax + rs, vor.x + vor.b), ay], [gross.x - 0.4, gross.y + gross.h / 2], zug); else z.pfeil([ax, Math.min(ay + rs, vor.y + vor.h)], [gross.x + gross.b / 2, gross.y - 0.35], zug);
        // Urteil an dieser Stelle. Lagen, die nicht zählen, haben keinen Pfeil ins Ergebnis
        const passt = da === n, frei = da === 0, voll = A.d[p.weg] > 0, leer = sag('Das Pixel bleibt leer.', 'the pixel stays empty.'), bleibt = sag('Das Pixel bleibt.', 'the pixel stays.'), liegt = passt ? sag('Sie liegt ganz auf:', 'It fits completely:') : frei ? sag('Sie liegt daneben:', 'It misses the mask:') : sag('Sie steht über:', 'It hangs over:'), trifft = frei ? sag('Sie berührt nichts:', 'It touches nothing:') : sag('Sie berührt die Maske:', 'It touches the mask:'), nichts = sag('Die Lage zählt nicht.', 'it does not count.');
        const [zaehlt, ...satz] = { schrumpfen: [true, liegt, passt ? bleibt : voll ? sag('Das Pixel fällt weg.', 'the pixel is dropped.') : leer], wachsen: [true, trifft, frei ? leer : voll ? bleibt : sag('Das Pixel kommt dazu.', 'the pixel is added.')], oeffnen: [passt, liegt, passt ? sag('Ihre Fläche bleibt.', 'its area stays.') : nichts], schliessen: [frei, trifft, frei ? sag('Ihre Fläche bleibt leer.', 'its area stays empty.') : nichts] }[p.op];
        const tx = h ? 13.1 : gross.x + gross.b + 1, ty = h ? gross.y + gross.h + 1.7 : Math.min(gross.y + 1, 19.75 - 59 / u), max = h ? 6.7 : 9, kopf = sag(`${da} von ${n} Feldern`, `${da} of ${n} cells`), px = h ? 17 : 22; z.text(kopf, tx, ty, { px, gewicht: 700, max }); [h ? sag('liegen auf.', 'are on the mask.') : sag('der Schablone liegen auf.', 'of the template are on it.'), ...satz].forEach((t, i) => z.text(t, tx, ty + (h ? 23 + i * 20 : 21 + i * 19) / u, { gewicht: i ? 700 : 0, max }));
        if (zaehlt) { const rn = (punkt ? 0.5 : p.r + 0.5) * nach.s + 0.1; if (h) z.pfeil([15.4, ty + 4.1], [Math.min(ex + rn, nach.x + nach.b), ey], { ...zug, bogen: 0.1 }); else z.pfeil([tx + z.textbreite(kopf, px, 700) + 0.5, ty - 0.25], [ex, Math.min(ey + rn, nach.y + nach.h)], { ...zug, bogen: -0.02 }); }
        const kleiner = p.op === 'schrumpfen' || p.op === 'oeffnen'; [kleiner ? ['#9d9f9e', sag('fiel weg', 'dropped')] : ['#83b7eb', sag('blass: kam dazu', 'pale: added')], ['#dedfde', sag('noch offen', 'still open')]].forEach((e, i) => z.legende([e], h ? 13.1 : 22.6, (h ? nach.y + nach.h : 19.4) - 1.1 + i * 1.1, { px: 13 }));
        z.zeig(vor, zeige); z.zeig(nach, zeige);
      },
    };
  },
};
