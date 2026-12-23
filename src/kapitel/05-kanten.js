// Kanten: glätten, Steigung messen, Kammlinien behalten. Die gelbe Zeile steht unter dem Bild als drei Kurven mit derselben x-Achse, das Ergebnis ist farbiges Papier
import { gauss, canny, distanz, wende, male, randIndex, fest, klemm } from '../rechnen.js';
import { kerne } from '../bild.js';
import { sag } from '../sprache.js';

const NX = 48, NY = 20, TIEF = 0.4, N = NX * NY;
const Z = kerne({ b: NX, h: NY, saat: 2, rauschen: 0.09, struktur: 0.1, psf: 1, liste: [{ x: 9.6, y: 9.6, r: 6.7, hell: 0.8 }, { x: 25.2, y: 10, r: 5.5, hell: 0.33 }, { x: 38.6, y: 9.4, r: 6.3, hell: 0.58 }] });
// Wahrer Rand der drei Kerne und Abstand jedes Pixels dazu: damit lässt sich zählen, was gefunden und was erfunden ist
const RAND = male(NX, NY, (x, y, i) => ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => { const a = x + u, b = y + v; return a >= 0 && b >= 0 && a < NX && b < NY && (Z.wahr.d[b * NX + a] > 0) !== (Z.wahr.d[i] > 0); }) ? 1 : 0), Uint8Array);
const invers = (m) => wende(m, (v) => (v ? 0 : 1), Uint8Array), ZUM_RAND = distanz(invers(RAND)), RANDPIXEL = RAND.d.reduce((s, v) => s + v, 0);
let merk = { s: '' };
/** Alles zu einer Einstellung: geglättetes Bild, Steigung, zweite Ableitung quer zur Kante, Kanten und die Zählung gegen den wahren Rand. papier färbt genau die gezählten Pixel */
function rechne(p) {
  const s = `${p.sigma}|${p.t}`; if (merk.s === s) return merk;
  const c = canny(Z.bild, p.sigma, TIEF * p.t, p.t), I = gauss(Z.bild, p.sigma), an = (x, y) => I.d[randIndex(y, NY) * NX + randIndex(x, NX)];
  const g = (x, y) => [(an(x + 1, y - 1) + 2 * an(x + 1, y) + an(x + 1, y + 1) - an(x - 1, y - 1) - 2 * an(x - 1, y) - an(x - 1, y + 1)) / 8, (an(x - 1, y + 1) + 2 * an(x, y + 1) + an(x + 1, y + 1) - an(x - 1, y - 1) - 2 * an(x, y - 1) - an(x + 1, y - 1)) / 8];
  /** Zweite Ableitung in Richtung des Gradienten: null auf der Kante */
  const zweite = (x, y) => { const [u, v] = g(x, y), q = u * u + v * v || 1, m = 2 * an(x, y), xy = (an(x + 1, y + 1) - an(x + 1, y - 1) - an(x - 1, y + 1) + an(x - 1, y - 1)) / 4; return (u * u * (an(x + 1, y) + an(x - 1, y) - m) + 2 * u * v * xy + v * v * (an(x, y + 1) + an(x, y - 1) - m)) / q; };
  const zurKante = distanz(invers(c.kanten)); let da = 0, falsch = 0; for (let i = 0; i < N; i++) { if (RAND.d[i] && zurKante.d[i] <= 2) da++; if (c.kanten.d[i] && ZUM_RAND.d[i] > 2) falsch++; }
  const papier = { b: NX, h: NY, d: Array.from(c.kanten.d, (v, i) => (v ? (ZUM_RAND.d[i] > 2 ? 'falschpositiv' : 'treffer') : RAND.d[i] && zurKante.d[i] > 2 ? 'falschnegativ' : 0)) };
  return merk = { s, I, ...c, g, zweite, papier, gefunden: da / RANDPIXEL, falsch };
}
/** Was an der gewählten Stelle los ist */
const lies = (p) => { const r = rechne(p), x = Math.round(p.x) - 1, y = Math.round(p.y) - 1, i = y * NX + x, [gx, gy] = r.g(x, y); return { r, x, y, i, gx, gy, m: r.betrag.d[i], duenn: r.duenn.d[i] > 0, kante: !!r.kanten.d[i] }; };
const urteil = (p) => {
  const q = lies(p), z = (v) => fest(v, 3);
  if (q.m < TIEF * p.t) return `${z(q.m)} < ${z(TIEF * p.t)}: ${sag('zu flach, keine Kante', 'too flat, no edge')}`;
  if (!q.duenn) return sag('Nebenan ist es steiler: keine Kante', 'It is steeper next door: no edge');
  if (q.m >= p.t) return `${z(q.m)} ≥ ${z(p.t)}: ${sag('starke Kante', 'strong edge')}`;
  return `${z(q.m)} < ${z(p.t)}: ${q.kante ? sag('schwach, hängt aber an einer starken', 'weak, but linked to a strong one') : sag('schwach und ohne Anschluss, fällt weg', 'weak and not linked, dropped')}`;
};

export default {
  id: 'kanten', titel: 'Kanten',
  text: 'Eine Kante ist eine Stelle, an der sich die Helligkeit schnell ändert. Der *Gradient* zeigt dort bergauf, quer zur Kante, seine Länge ist die Steigung. Ableiten verstärkt aber auch das Rauschen, deshalb wird vorher geglättet. Canny behält nur den Kamm der Steigung und prüft ihn mit zwei Schwellen. Übrig bleiben dünne Linien.',
  formel: '*g* = ∇(*G*_σ_ ∗ *I*)    |*g*| = √(*g*_x_² + *g*_y_²)',
  formelText: '*I* Bild, *G*_σ_ Gaußglocke mit Breite σ, ∗ Faltung, ∇ Ableitung nach *x* und *y*; |*g*| Steigung in Helligkeit je Pixel',
  begriffe: [
    ['Gradient', 'Pfeil zum steilsten Anstieg, von dunkel nach hell. Er steht quer auf der Kante.'],
    ['Kamm', 'Ein Pixel bleibt nur, wenn es quer zur Kante keinen steileren Nachbarn hat.'],
    ['Hysterese', 'Ab *T* gilt eine Kante sofort, ab 0,4 *T* nur, wenn sie an einer starken hängt.'],
  ],
  grenze: 'Canny liefert Linien, keine Flächen: Sie haben Lücken, und keine weiß, zu welcher Zelle sie gehört. Reine Musterunterschiede sieht er nicht, starkes Glätten verschiebt gekrümmte Ränder. Beim Zählen gelten hier bis zu 2 Pixel Abstand als getroffen.',
  frage: {
    text: 'Eine Zellmembran leuchtet als dünne helle Linie auf dunklem Grund. Was zeichnet Canny?',
    antworten: [{ t: 'Eine Linie, genau auf der Membran' }, { t: 'Nichts, denn eine Linie ist keine Kante' }, { t: 'Zwei Linien, links und rechts der Membran', richtig: true }],
    warum: '**Zwei Linien.** Auf der einen Flanke wird es heller, auf der anderen wieder dunkler. Beide sind steil, dazwischen auf der Membran selbst ist die Steigung null. Eine 3 Pixel breite Linie ergibt hier zwei Kanten im Abstand von 4 Pixeln. Wer die Membran selbst sucht, nimmt einen Filter für Linien, etwa die zweite Ableitung.',
  },
  abb: 'Unter dem Bild die gelbe Zeile als Kurven. Farbe zeigt, ob Canny den wahren Rand trifft. Zeig auf das Bild, zieh an der Schwelle *T*.',
  regler: [
    { id: 'sigma', name: 'Glättung σ', min: 0, max: 4, schritt: 0.25, wert: 1, einheit: 'px', stellen: 2 },
    { id: 't', name: 'Schwelle *T*', min: 0.02, max: 0.16, schritt: 0.005, wert: 0.08, stellen: 3 },
    { id: 'x', name: 'Spalte *x*', min: 1, max: NX, schritt: 1, wert: 3 },
    { id: 'y', name: 'Zeile *y*', min: 3, max: NY - 2, schritt: 1, wert: 11 },
  ],
  werte: (p) => { const q = lies(p); return [
    { name: sag('Steigung |g|', 'Slope |g|'), wert: fest(q.m, 3) },
    { name: sag('Rand gefunden', 'Outline found'), wert: `${fest(100 * q.r.gefunden, 0)} %` },
    { name: sag('Falsche Kanten', 'False edges'), wert: `${q.r.falsch} px` },
  ]; },
  rechnung: (p) => { const q = lies(p), z = (v) => fest(v, 3), b = (v) => (v < -0.0005 ? `(${z(v)})` : z(Math.abs(v))); return [`|*g*| = √(${b(q.gx)}² + ${b(q.gy)}²) = ${z(q.m)}`, urteil(p)]; },
  aufgabe: { text: 'Finde mindestens 95 % des Randes aller drei Kerne, ohne eine einzige falsche Kante.', geschafft: (p) => { const r = rechne(p); return r.gefunden >= 0.95 && r.falsch === 0; }, lob: 'Geschafft. Weniger Glättung holt das Rauschen zurück, mehr Glättung drückt den schwachen Kern unter die Schwelle.' },
  demo: [
    { text: 'Der Pfeil zeigt von dunkel nach hell. Je steiler, desto länger. Auf der Kante hat die Kurve der Steigung ihren Gipfel.', dauer: 6, p: { sigma: 1, t: 0.08, x: 17, y: 11 } },
    { text: 'Ohne Glätten sieht jedes Rauschkorn wie eine Kante aus. Überall im Grund entstehen falsche Linien.', dauer: 6, p: { sigma: 0 } },
    { text: 'Zu viel Glätten verflacht auch die echten Kanten. Bei gleicher Schwelle gehen sie verloren.', dauer: 6, p: { sigma: 3 } },
    { text: 'Wer σ ändert, muss die Schwelle mitziehen. Jetzt ist auch der schwache Kern in der Mitte umrandet.', dauer: 6, p: { sigma: 1.25, t: 0.045, x: 21 } },
  ],
  quellen: [
    { titel: 'Canny 1986: A Computational Approach to Edge Detection', url: 'https://doi.org/10.1109/TPAMI.1986.4767851' },
    { titel: 'OpenCV: Canny Edge Detector (Anleitung)', url: 'https://github.com/opencv/opencv/blob/4.x/doc/tutorials/imgproc/imgtrans/canny_detector/canny_detector.markdown' },
    { titel: 'scikit-image: canny (Quelltext)', url: 'https://github.com/scikit-image/scikit-image/blob/v0.26.0/src/skimage/feature/_canny.py' },
  ],
  en: {
    titel: 'Edges',
    text: 'An edge is a place where brightness changes quickly. The *gradient* points uphill there, across the edge, and its length is the slope. But taking derivatives also amplifies noise, so the image is smoothed first. Canny keeps only the ridge of the slope and tests it with two thresholds. What remains are thin lines.',
    formelText: '*I* image, *G*_σ_ Gaussian of width σ, ∗ convolution, ∇ derivative along *x* and *y*; |*g*| slope in brightness per pixel',
    begriffe: [
      ['Gradient', 'Arrow to the steepest rise, from dark to bright. It stands across the edge.'],
      ['Ridge', 'A pixel only stays if it has no steeper neighbour across the edge.'],
      ['Hysteresis', 'From *T* an edge counts at once, from 0.4 *T* only if it is linked to a strong one.'],
    ],
    grenze: 'Canny gives lines, not areas: they have gaps, and no line knows which cell it belongs to. It misses areas that differ only in pattern, and strong smoothing shifts curved outlines. The count here accepts a distance of up to 2 pixels as a match.',
    frage: {
      text: 'A cell membrane glows as a thin bright line on a dark background. What does Canny draw?',
      antworten: ['One line, exactly on the membrane', 'Nothing, because a line is not an edge', 'Two lines, left and right of the membrane'],
      warum: '**Two lines.** On one flank it gets brighter, on the other it gets darker again. Both are steep, and in between, on the membrane itself, the slope is zero. A line 3 pixels wide gives two edges 4 pixels apart here. If you want the membrane itself, use a filter for lines, for example the second derivative.',
    },
    abb: 'Below the image, the yellow row as curves. Colour shows whether Canny hits the true outline. Point at the image, drag the threshold *T*.',
    regler: { sigma: { name: 'Smoothing σ' }, t: { name: 'Threshold *T*' }, x: { name: 'Column *x*' }, y: { name: 'Row *y*' } },
    aufgabe: { text: 'Find at least 95 % of the outline of all three nuclei without a single false edge.', lob: 'Done. Less smoothing brings back the noise, more smoothing pushes the faint nucleus below the threshold.' },
    demo: [
      'The arrow points from dark to bright. The steeper, the longer. On the edge the slope curve has its peak.',
      'Without smoothing every grain of noise looks like an edge. False lines appear all over the background.',
      'Too much smoothing also flattens the real edges. With the same threshold they are lost.',
      'If you change σ, the threshold has to follow. Now the faint nucleus in the middle has an outline too.',
    ],
    quellen: ['Canny 1986: A Computational Approach to Edge Detection', 'OpenCV: Canny Edge Detector (tutorial)', 'scikit-image: canny (source code)'],
  },
  szene(k, p) {
    const G = 0.24, C = 0.12, L = 0.18, setze = (x, y) => { k.setze('x', x + 1); k.setze('y', y + 1); };
    return {
      male(z) {
        const { r, x, y, gx, gy, m } = lies(p), h = z.hoch, u = z.u, eng = !h && u < 20, b = h ? 15.2 : 13.5, x0 = h ? 0.4 : 0.6, x1 = h ? x0 : 16;
        const ein = z.druck(Z.bild, { x: x0, y: h ? 1.25 : 1.5, b, titel: sag('Bild', 'Image'), gitter: false }), ende = ein.x + ein.b, X = (i) => ein.x + (i + 0.5) * ein.s, reihe = (fn) => Array.from({ length: NX }, (_, i) => fn(y * NX + i, i));
        // Drei Streifen unter dem Bild: Jede Spalte des Bildes steht genau über ihren Werten
        const hs = h ? 2.45 : eng ? 2.6 : 2.9, ab = h ? 0.28 : eng ? 1.48 : 1.12, y0 = ein.y + ein.h + (h ? 0.5 : eng ? 1.5 : 1.35);
        const streif = (n, lang, kurz, von, bis, werte, tief = 1) => {
          const oben = y0 + n * (hs + ab), Y = (v) => oben + hs - 0.2 - (hs - 0.4) * (klemm(v, von, bis) - von) / (bis - von); z.rechteck(ein.x - L, oben, ein.b + 2 * L, hs);
          if (h) kurz.forEach((t, i) => z.text(t, ende + 0.5, oben + tief + i * 0.85, { px: 13, gewicht: 700 })); else z.text(lang, ein.x - L, oben - 7 / u, { gewicht: 700, max: ein.b + 2 * L });
          z.linie([[ein.x, Y(0)], [ende, Y(0)]], { farbe: 'linie', px: 1.5 }); z.linie([[X(x), oben], [X(x), oben + hs]], { farbe: 'frage', px: 3, saum: true }); return { oben, Y, punkte: werte.map((v, i) => [X(i), Y(v)]) };
        };
        const streifen = [
          streif(0, sag('Helligkeit nach dem Glätten', 'Brightness after smoothing'), [sag('Helligkeit', 'Brightness')], 0, 1, reihe((i) => r.I.d[i])),
          streif(1, eng ? sag(`Steigung mit *T* und ${fest(TIEF, 1)} *T*`, `Slope with *T* and ${fest(TIEF, 1)} *T*`) : sag(`Steigung |*g*| mit den Schwellen *T* und ${fest(TIEF, 1)} *T*`, `Slope |*g*| with thresholds *T* and ${fest(TIEF, 1)} *T*`), [sag('Steigung', 'Slope')], 0, G, reihe((i) => r.betrag.d[i]), p.t > 0.105 ? hs + 0.1 : 0.45),
          streif(2, p.sigma < 0.75 ? (eng ? sag('2. Ableitung: fast nur Rauschen', '2nd derivative: mostly noise') : sag('Zweite Ableitung: fast nur Rauschen', 'Second derivative: almost only noise')) : eng ? sag('2. Ableitung: Kante bei null', '2nd derivative: zero at edges') : sag('Zweite Ableitung: an der Kante durch null', 'Second derivative: crosses zero at the edge'), sag(['zweite', 'Ableitung'], ['second', 'derivative']), -C, C, reihe((_, i) => r.zweite(i, y)))];
        const yT = streifen[1].Y(p.t), yt = streifen[1].Y(TIEF * p.t), xT = h ? ende + 3.15 : ende + 0.75; z.linie([[ein.x, yT], [ende, yT]], { farbe: 'tinte', px: 2, strich: true }); z.linie([[ein.x, yt], [ende, yt]], { farbe: 'tinte', px: 1.4, strich: true }); z.linie([[ende + L, yT], [xT, yT]], { px: 2, strich: true });
        for (const q of streifen) { z.linie(q.punkte, { px: 2.4, farbe: 'tinte' }); reihe((i, a) => { if (r.kanten.d[i]) z.kreis(...q.punkte[a], 5 / u, { farbe: r.papier.d[i], rand: 'papier', px: 1.5 }); }); }
        k.griff('t', xT, yT, { richtung: 'y', proEinheit: -G / (hs - 0.4) }); z.zeigFrei(ein.x, y0, ein.b, 3 * hs + 2 * ab, (a) => k.setze('x', Math.floor((a - ein.x) / ein.s) + 1));
        // Vom Bild zur Entscheidung: Steigung überall, davon bleibt der Kamm
        const steil = h ? null : z.druck(r.betrag, { x: x1, y: 1.5, b, max: G, titel: sag('Steigung |*g*|: hell ist steil', 'Slope |*g*|: bright is steep'), gitter: false }), unten = y0 + 3 * hs + 2 * ab;
        const aus = z.druck(Z.wahr, { x: x1, y: h ? unten + 1.25 : unten - 7.5, b, ton: (v) => (v ? 0.86 : 1), gitter: false, titel: sag('Kanten, grau die wahren Kerne', 'Edges, true nuclei in grey') }); z.marken(aus, r.papier, { hebung: 0.03 });
        const zeichen = [['treffer', sag('richtig', 'correct')], ['falschpositiv', sag('falsch', 'false')], ['falschnegativ', sag('fehlt', 'missing')]];
        if (h) zeichen.forEach((q, i) => z.legende([q], ende + 0.5, aus.y + 1 + i * 1.1, { px: 13 })); else {
          z.legende(zeichen, aus.x - L, aus.y + aus.h + L + 19 / u); const ya = steil.y + steil.h + 0.6; z.pfeil([aus.x + 0.6, ya], [aus.x + 0.6, aus.y - 0.33 - 22 / u], { px: 3 });
          [eng ? sag(`Nur der Kamm, ab *T* = ${fest(p.t, 3)}`, `Ridge only, from *T* = ${fest(p.t, 3)}`) : sag(`Nur der Kamm zählt, ab *T* = ${fest(p.t, 3)}`, `Only the ridge counts, from *T* = ${fest(p.t, 3)}`), sag(`oder ab ${fest(TIEF * p.t, 3)} mit Anschluss`, `or from ${fest(TIEF * p.t, 3)} if linked`)].forEach((t, i) => z.text(t, aus.x + 1.5, ya + (13 + i * 20) / u, { max: aus.b - 1.5 }));
        }
        // Die gewählte Zeile: im Bild als gelber Streifen, in den anderen beiden nur das gewählte Pixel
        for (const f of [ein, steil, aus]) if (f) { z.zeig(f, setze); if (f === ein) z.rahmen(f, (NX - 1) / 2, y, NX, { m: 1, dick: 1.6, aussen: 0.11 }); else z.rahmen(f, x, y, 1, { dick: 2.5, aussen: 0.1 }); }
        const a = ein.mitte(x, y), l = 20 * m; if (l > 0.35) z.pfeil(a, [a[0] + gx / m * l, a[1] + gy / m * l], { farbe: 'frage', px: 4, saum: true }); z.kreis(...a, 4 / u, { farbe: 'frage', rand: 'tinte' });
      },
    };
  },
};
