// Morphologie: eine Schablone fährt über die Maske. Ob sie ganz aufliegt oder nur berührt, entscheidet über das Pixel. Links vorher, rechts nachher
import { male, element, erodiere, dilatiere, oeffne, schliesse, komponenten, fest } from '../rechnen.js';
import { sag } from '../sprache.js';

const NX = 40, NY = 36, N = NX * NY, KERN = [[10.2, 14.3, 8.4], [29.6, 20.2, 7.9]];
const LOCH = [[9, 12], [10, 12], [9, 13], [10, 13], [31, 19], [32, 19], [31, 20], [32, 20]], KRUME = [[22, 3], [23, 3], [32, 5], [33, 5], [32, 6], [33, 6], [34, 6], [5, 29], [4, 30], [5, 30], [6, 30], [5, 31], [18, 30], [16, 31], [17, 31], [18, 31], [19, 31], [18, 32], [17, 32], [33, 32]];
/** Falsche Brücke zwischen den Kernen, drei Pixel breit */
const steg = (x, y) => { const [[a, b], [c, d]] = KERN, l = Math.hypot(c - a, d - b), t = ((x - a) * (c - a) + (y - b) * (d - b)) / l; return t > 0 && t < l && Math.abs((x - a) * (d - b) - (y - b) * (c - a)) / l < 1.45; };
const hat = (l, x, y) => l.some(([u, v]) => u === x && v === y);
const A = male(NX, NY, (x, y) => (!hat(LOCH, x, y) && (KERN.some(([u, v, r]) => Math.hypot(x - u, y - v) <= r) || steg(x, y) || hat(KRUME, x, y)) ? 1 : 0), Uint8Array);
const zaehle = (m) => m.d.reduce((s, v) => s + v, 0), FLAECHE = zaehle(A), OBJEKTE = komponenten(A).n;
const TUT = { schrumpfen: erodiere, wachsen: dilatiere, oeffnen: oeffne, schliessen: schliesse }, FARBEN = [2, 3, 7, 4, 6, 8, 1];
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
  if (p.op === 'schrumpfen') return da === n ? sag('Alle: Sie passt, das Pixel bleibt', 'All: it fits, the pixel stays') : sag('Nicht alle: Das Pixel fällt weg', 'Not all: the pixel is dropped');
  if (p.op === 'wachsen') return da ? sag('Mindestens eines: Das Pixel gehört dazu', 'At least one: the pixel belongs') : sag('Keines: Das Pixel bleibt leer', 'None: the pixel stays empty');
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
  abb: 'Links die Maske; die Schablone ist orange, wo sie aufliegt. Rechts das Ergebnis: je Objekt eine Farbe, dunkelgrau fiel weg, blass kam dazu.',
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
  aufgabe: { text: 'Am Ende sollen genau zwei Objekte übrig sein, mit höchstens 10 % weniger Fläche.', geschafft: (p) => { const r = rechne(p); return r.k.n === 2 && Math.abs(r.flaeche / FLAECHE - 1) <= 0.1; }, lob: 'Öffnen räumt Krümel und Brücke weg und gibt den Kernen ihre Größe zurück. Was beim Schrumpfen ganz verschwand, kommt nicht wieder.' },
  demo: [
    { text: 'Schrumpfen: Ein Pixel bleibt nur, wenn die Schablone dort ganz aufliegt. Am Rand hängt sie über.', dauer: 7, p: { op: 'schrumpfen', r: 2, weg: N - 1 } },
    { text: 'Öffnen lässt danach wieder wachsen. Krümel und Brücke sind weg, die Kerne haben fast ihre alte Form.', dauer: 6, p: { op: 'oeffnen' }, kamera: { hoehe: 40, drehung: 8 } },
    { text: 'Schließen prüft den Hintergrund. In die Löcher passt die Schablone nicht hinein, also werden sie gefüllt.', dauer: 7, p: { op: 'schliessen', weg: 15 * NX + 11 } },
    { text: 'Wachsen mit großem Radius: Auch die Krümel wachsen, und alles verschmilzt zu einem Objekt.', dauer: 7, p: { op: 'wachsen', r: 4, weg: N - 1 }, kamera: { hoehe: 34, drehung: -8 } },
  ],
  kamera: { hoehe: 38, drehung: -5, breite: 20.6, oben: 5.2 },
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
    abb: 'Left the mask; the template is orange where it rests on it. Right the result: one colour per object, dark grey was dropped, pale was added.',
    regler: { op: { name: 'Step', wahl: { schrumpfen: 'Shrink', wachsen: 'Grow', oeffnen: 'Open', schliessen: 'Close' } }, r: { name: 'Template radius' }, weg: { name: 'Template path' } },
    aufgabe: { text: 'Exactly two objects should be left at the end, with at most 10 % less area.', lob: 'Opening clears away crumbs and bridge and gives the nuclei their size back. What vanished completely while shrinking does not return.' },
    demo: [
      'Shrinking: a pixel only stays if the template rests on the mask entirely. At the edge it hangs over.',
      'Opening lets things grow again afterwards. Crumbs and bridge are gone, the nuclei almost have their old shape.',
      'Closing tests the background. The template does not fit into the holes, so they are filled.',
      'Growing with a large radius: the crumbs grow too, and everything merges into one object.',
    ],
    quellen: ['OpenCV: Morphological Transformations', 'scikit-image: footprints (source code)', 'ImageJ: MorphoLibJ'],
  },
  szene(k, p) {
    const F = 0.234, B = NX * F, T = NY * F, H = 0.3, X = 5.05, Z = -0.75, D = 0.3;
    const vor = k.zeige(k.m.saeulen(NX, NY, { b: B, t: T, luecke: 0 })), nach = k.zeige(k.m.saeulen(NX, NY, { b: B, t: T, luecke: 0 })); vor.position.set(-X, 0, Z); nach.position.set(X, 0, Z);
    vor.setze((x, y, i) => ({ h: A.d[i] ? H : 0.03, grau: A.d[i] ? 0.62 : 0.97 }));
    const M = 11, muenze = k.zeige(k.m.saeulen(M, M, { b: M * F, t: M * F, luecke: 0 })), reif = k.zeige(k.t.strich(Array.from({ length: 90 }, (_, i) => [i, 0, 0]), { px: 2.6 }));
    const ort = (s, x, y, h) => [(x + 0.5 - NX / 2) * F + s * X, h, (y + 0.5 - NY / 2) * F + Z], stelle = () => [p.weg % NX, Math.floor(p.weg / NX)];
    /** Umriss einer Menge von Pixeln als geschlossene Folge von Ecken, relativ zur Mitte */
    const umriss = (e) => { const drin = new Set(e.map(([u, v]) => `${u},${v}`)), da = (u, v) => drin.has(`${u},${v}`), kante = new Map(); for (const [u, v] of e) { if (!da(u, v - 1)) kante.set(`${u},${v}`, [u + 1, v]); if (!da(u + 1, v)) kante.set(`${u + 1},${v}`, [u + 1, v + 1]); if (!da(u, v + 1)) kante.set(`${u + 1},${v + 1}`, [u, v + 1]); if (!da(u - 1, v)) kante.set(`${u},${v + 1}`, [u, v]); } const s = [...kante.keys()][0].split(',').map(Number), l = [s]; for (let q = kante.get(s.join()); q.join() !== s.join() && l.length < 88; q = kante.get(q.join())) l.push(q); return [...l, s]; };
    const ziel = k.zeige(k.f.faden(Array.from({ length: 90 }, () => [0, 0, 0]), { marke: 'frage', px: 3.4 })), hin = k.zeige(k.f.faden(Array.from({ length: 21 }, (_, i) => [i, 0, 0]), { marke: 'frage', px: 3, fluss: 4 }));
    k.schild(sag('Maske *A*', 'Mask *A*'), ort(-1, 4, 0, 0.1), { dx: 0, dy: -34 }); k.schild(sag('Ergebnis', 'Result'), ort(1, NX - 5, 0, 0.1), { dx: 0, dy: -34 });
    k.schild(sag('Schablone *B*', 'Template *B*'), () => { const [x, y] = stelle(); return ort(-1, x, y, H + D + 0.2); }, { dx: -54, dy: -62 });
    k.griff('weg', () => { const [x, y] = stelle(); return ort(-1, x + p.r + 2.6, y, H); }, { richtung: [1, 0, 0], proEinheit: 1 / F });
    k.griff('weg', () => { const [x, y] = stelle(); return ort(-1, x, y + p.r + 3, H); }, { richtung: [0, 0, 1], proEinheit: NX / F });
    return {
      neu() {
        const r = rechne(p), [x0, y0] = stelle(), rand = umriss(r.e), drin = new Set(r.e.map(([u, v]) => `${u},${v}`));
        muenze.position.set(...ort(-1, x0, y0, H + 0.02));
        muenze.setze((u, v) => { const a = u - (M - 1) / 2, b = v - (M - 1) / 2, x = x0 + a, y = y0 + b; if (!drin.has(`${a},${b}`)) return { weg: true }; const auf = x >= 0 && y >= 0 && x < NX && y < NY && A.d[y * NX + x]; return { h: a || b ? D : D + 0.3, grau: 1, marke: auf ? 'frage' : 0, deck: 0.95 }; });
        const ring = (s, l, h) => l.map(([u, v]) => ort(s, x0 + u - 0.5, y0 + v - 0.5, h)); reif.setze(ring(-1, rand, H + D + 0.04));
        nach.setze((x, y, i) => {
          const alt = A.d[i], neu = r.aus.d[i]; if (r.zeit[i] > p.weg) return { h: 0.03, grau: 0.97 };
          if (neu) return { h: H, grau: 1, marke: r.farbe[r.k.marken.d[i]], deck: alt ? 1 : 0.5 };
          return alt ? { h: 0.1, grau: 0.42 } : { h: 0.03, grau: 0.86 };
        });
        const punkt = p.op === 'schrumpfen' || p.op === 'wachsen', hoch = (r.zeit[p.weg] <= p.weg && r.aus.d[p.weg] ? H : 0.12) + 0.05; ziel.setze(ring(1, punkt ? [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]] : rand, hoch));
        const a = ort(-1, x0, y0, H + D + 0.35), e = ort(1, x0, y0, hoch), m = [(a[0] + e[0]) / 2, 7.4, (a[2] + e[2]) / 2]; hin.setze(Array.from({ length: 21 }, (_, q) => { const f = q / 20; return a.map((v, w) => v * (1 - f) ** 2 + 2 * m[w] * f * (1 - f) + e[w] * f * f); }));
      },
    };
  },
};
