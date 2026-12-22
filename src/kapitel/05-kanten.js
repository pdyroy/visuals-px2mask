// Kanten: glätten, Steigung messen, Kammlinien behalten. Das Bild als Relief, aufgeschnitten in der gewählten Zeile, dahinter erste und zweite Ableitung mit derselben x-Achse
import { gauss, canny, distanz, wende, male, randIndex, fest, klemm } from '../rechnen.js';
import { kerne } from '../bild.js';
import { sag } from '../sprache.js';
import { zeile } from '../satz.js';

const NX = 48, NY = 20, TIEF = 0.4, N = NX * NY;
const Z = kerne({ b: NX, h: NY, saat: 2, rauschen: 0.09, struktur: 0.1, psf: 1, liste: [{ x: 9.6, y: 9.6, r: 6.7, hell: 0.8 }, { x: 25.2, y: 10, r: 5.5, hell: 0.33 }, { x: 38.6, y: 9.4, r: 6.3, hell: 0.58 }] });
// Wahrer Rand der drei Kerne und Abstand jedes Pixels dazu: damit lässt sich zählen, was gefunden und was erfunden ist
const RAND = male(NX, NY, (x, y, i) => ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => { const a = x + u, b = y + v; return a >= 0 && b >= 0 && a < NX && b < NY && (Z.wahr.d[b * NX + a] > 0) !== (Z.wahr.d[i] > 0); }) ? 1 : 0), Uint8Array);
const invers = (m) => wende(m, (v) => (v ? 0 : 1), Uint8Array), ZUM_RAND = distanz(invers(RAND)), RANDPIXEL = RAND.d.reduce((s, v) => s + v, 0);
let merk = { s: '' };
/** Alles zu einer Einstellung: geglättetes Bild, Steigung, zweite Ableitung quer zur Kante, Kanten und die Zählung gegen den wahren Rand */
function rechne(p) {
  const s = `${p.sigma}|${p.t}`; if (merk.s === s) return merk;
  const c = canny(Z.bild, p.sigma, TIEF * p.t, p.t), I = gauss(Z.bild, p.sigma), an = (x, y) => I.d[randIndex(y, NY) * NX + randIndex(x, NX)];
  const g = (x, y) => [(an(x + 1, y - 1) + 2 * an(x + 1, y) + an(x + 1, y + 1) - an(x - 1, y - 1) - 2 * an(x - 1, y) - an(x - 1, y + 1)) / 8, (an(x - 1, y + 1) + 2 * an(x, y + 1) + an(x + 1, y + 1) - an(x - 1, y - 1) - 2 * an(x, y - 1) - an(x + 1, y - 1)) / 8];
  /** Zweite Ableitung in Richtung des Gradienten: null auf der Kante */
  const zweite = (x, y) => { const [u, v] = g(x, y), q = u * u + v * v || 1, m = 2 * an(x, y), xy = (an(x + 1, y + 1) - an(x + 1, y - 1) - an(x - 1, y + 1) + an(x - 1, y - 1)) / 4; return (u * u * (an(x + 1, y) + an(x - 1, y) - m) + 2 * u * v * xy + v * v * (an(x, y + 1) + an(x, y - 1) - m)) / q; };
  const zurKante = distanz(invers(c.kanten)); let da = 0, falsch = 0; for (let i = 0; i < N; i++) { if (RAND.d[i] && zurKante.d[i] <= 2) da++; if (c.kanten.d[i] && ZUM_RAND.d[i] > 2) falsch++; }
  return merk = { s, I, ...c, g, zweite, gefunden: da / RANDPIXEL, falsch };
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
  abb: 'Relief der Helligkeit, in Zeile *y* aufgeschnitten, vorn flach. Blau sind Cannys Kanten. Die Karte dahinter zeigt die Ableitungen entlang des Schnitts.',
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
  aufgabe: { text: 'Finde mindestens 95 % des Randes aller drei Kerne, ohne eine einzige falsche Kante.', geschafft: (p) => { const r = rechne(p); return r.gefunden >= 0.95 && r.falsch === 0; }, lob: 'Geschafft. Weniger Glättung holt das Rauschen zurück, mehr Glättung macht den schwachen Kern so flach, dass er unter die Schwelle rutscht.' },
  demo: [
    { text: 'Der Pfeil zeigt bergauf. Je steiler das Relief, desto länger ist er. Auf der Kante hat die Steigung ihren Gipfel.', dauer: 6, p: { sigma: 1, t: 0.08, x: 17, y: 11 } },
    { text: 'Ohne Glätten sieht jedes Rauschkorn wie eine Kante aus. Überall im Grund entstehen falsche Linien.', dauer: 6, p: { sigma: 0 }, kamera: { hoehe: 38, drehung: 6, oben: 11 } },
    { text: 'Zu viel Glätten verflacht auch die echten Kanten. Bei gleicher Schwelle gehen sie verloren.', dauer: 6, p: { sigma: 3 } },
    { text: 'Wer σ ändert, muss die Schwelle mitziehen. Jetzt ist auch der schwache Kern in der Mitte umrandet.', dauer: 6, p: { sigma: 1.25, t: 0.045, x: 21 }, kamera: { hoehe: 34, drehung: -8 } },
  ],
  kamera: { hoehe: 36, drehung: -6, breite: 20.4, oben: 9 },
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
    abb: 'Relief of brightness, cut open at row *y*, flat in front. Canny’s edges are blue. The card behind shows the derivatives along the cut.',
    regler: { sigma: { name: 'Smoothing σ' }, t: { name: 'Threshold *T*' }, x: { name: 'Column *x*' }, y: { name: 'Row *y*' } },
    aufgabe: { text: 'Find at least 95 % of the outline of all three nuclei without a single false edge.', lob: 'Done. Less smoothing brings back the noise, more smoothing makes the faint nucleus so flat that it slips below the threshold.' },
    demo: [
      'The arrow points uphill. The steeper the relief, the longer it is. The slope peaks right on the edge.',
      'Without smoothing every grain of noise looks like an edge. False lines appear all over the background.',
      'Too much smoothing also flattens the real edges. With the same threshold they are lost.',
      'If you change σ, the threshold has to follow. Now the faint nucleus in the middle has an outline too.',
    ],
    quellen: ['Canny 1986: A Computational Approach to Edge Detection', 'OpenCV: Canny Edge Detector (tutorial)', 'scikit-image: canny (source code)'],
  },
  szene(k, p) {
    const F = 0.385, B = NX * F, T = NY * F, H = 2.7, ZV = -0.45, KH = 4.9;
    const land = k.zeige(k.m.saeulen(NX, NY, { b: B, t: T, luecke: 0 })); land.position.z = ZV;
    const cut = () => Math.round(p.y) - 1, hoch = (r, x, y) => (y <= cut() ? 0.05 + r.I.d[y * NX + x] * H : 0.05), ort = (x, y, h) => { const [a, , c] = land.ort(x, y, 0); return [a, h, c + ZV]; };
    const profil = k.zeige(k.t.strich(Array.from({ length: NX }, (_, x) => [x, 0, 0]), { px: 2.8 }));
    // Pfeil als Körper: Als Lichtfaden verschwände er im Dunkeln auf dem hellen Kern
    const { THREE } = k.t, muster = k.f.blatt(1, 1, 1, { marke: 'frage' }), stoff = new THREE.MeshLambertMaterial({ color: muster.material.uniforms.uHell.value }), teil = (geo) => k.zeige(new THREE.Mesh(geo, stoff)); muster.geometry.dispose(); muster.material.dispose();
    const schaft = teil(new THREE.CylinderGeometry(0.075, 0.075, 1, 12)), spitz = teil(new THREE.ConeGeometry(0.21, 0.55, 16)), punkt = teil(new THREE.SphereGeometry(0.17, 18, 12)), OBEN = new THREE.Vector3(0, 1, 0), richtung = new THREE.Vector3(), lot = k.zeige(k.f.faden([[0, 0, 0], [0, 1, 0]], { marke: 'frage', px: 2 }));
    // Karte mit derselben x-Achse wie das Relief: oben die Steigung mit beiden Schwellen, unten die zweite Ableitung
    const karte = k.zeige(k.f.karte(B, KH, (g, W, HH, stil) => {
      const { r, x: x0, y } = lies(p), px = (x) => (x + 0.5) / NX * W, s = W / 25, kopf = s * 1.25, frei = HH - 2 * kopf - 10, f1 = frei * 0.56, f2 = frei * 0.44, G = 0.2, C = 0.12, y1 = kopf + f1, y2 = 2 * kopf + f1 + f2 / 2;
      const linie = (fn, dick, farbe) => { g.strokeStyle = farbe; g.lineWidth = dick; g.beginPath(); for (let x = 0; x < NX; x++) g[x ? 'lineTo' : 'moveTo'](px(x), fn(x)); g.stroke(); };
      const st = (x) => y1 - klemm(r.betrag.d[y * NX + x] / G, 0, 1) * (f1 - 8), kr = (x) => y2 - klemm(r.zweite(x, y) / C, -1, 1) * (f2 / 2 - 4);
      const quer = (h, strich, farbe) => { g.strokeStyle = farbe; g.lineWidth = 3; g.setLineDash(strich); g.beginPath(); g.moveTo(4, h); g.lineTo(W - 4, h); g.stroke(); g.setLineDash([]); };
      quer(y1, [], stil.blass); quer(y1 - p.t / G * (f1 - 8), [18, 12], stil.tusche); quer(y1 - TIEF * p.t / G * (f1 - 8), [5, 11], stil.tusche); quer(y2, [], stil.blass);
      g.strokeStyle = stil.marke('frage'); g.lineWidth = 6; g.beginPath(); g.moveTo(px(x0), kopf); g.lineTo(px(x0), HH - 4); g.stroke();
      for (let x = 0; x < NX; x++) if (r.kanten.d[y * NX + x]) { g.strokeStyle = stil.marke(2); g.lineWidth = 4; g.beginPath(); g.moveTo(px(x), st(x)); g.lineTo(px(x), y2); g.stroke(); }
      linie(st, 6, stil.tusche); linie(kr, 6, stil.tusche);
      g.fillStyle = stil.marke(2); for (let x = 0; x < NX; x++) if (r.kanten.d[y * NX + x]) for (const h of [st(x), y2]) { g.beginPath(); g.arc(px(x), h, 11, 0, 7); g.fill(); }
      g.fillStyle = stil.papier; g.fillRect(s * 0.3, kopf + f1 + 6, W - s * 0.6, s * 1.24); g.fillStyle = stil.tusche; zeile(g, sag('Steigung |*g*| mit beiden Schwellen', 'Slope |*g*| with both thresholds'), s * 0.4, s, s); zeile(g, sag('Zweite Ableitung: null auf der Kante', 'Second derivative: zero on the edge'), s * 0.4, kopf + f1 + s * 1.02, s);
    }));
    karte.rotation.x = -0.35; karte.position.set(0, 1.1 + KH / 2 * Math.cos(0.35), -5.15);
    k.schild(sag('Gradient', 'Gradient'), () => spitze, { dx: 62, dy: 6 });
    const schwach = k.schild(sag('schwacher Kern', 'faint nucleus'), () => ort(25.2, NY - 3, 0.05), { dx: 0, dy: 0, linie: false, handy: false });
    k.griff('x', () => ort(lies(p).x, Math.min(cut() + 3.4, NY), 0.25), { richtung: [1, 0, 0], proEinheit: 1 / F });
    k.griff('y', () => ort(-1.2, cut() + 0.5, 0.25), { richtung: [0, 0, 1], proEinheit: 1 / F });
    let spitze = [0, 0, 0];
    return {
      neu() {
        const q = lies(p), { r } = q, c = cut(), kante = (i) => r.kanten.d[i];
        land.setze((x, y, i) => ({ h: hoch(r, x, y) + (kante(i) && y <= c ? 0.1 : 0), grau: klemm(0.06 + r.I.d[i] * 1.1, 0, 1), marke: kante(i) ? 2 : 0, deck: 1 }));
        profil.setze(Array.from({ length: NX }, (_, x) => { const [a, h, z] = ort(x, c, hoch(r, x, c)); return [a, h + 0.03, z + F / 2 + 0.02]; }));
        // Bergauf entlang der Fläche, Länge im Raum proportional zur Steigung
        const a = ort(q.x, q.y, hoch(r, q.x, q.y) + 0.14), l = 15 * q.m, w = Math.min(0.55, l * 0.6); richtung.set(q.gx, q.m * q.m * H / F, q.gy).normalize(); const an = (t) => a.map((v, i) => v + richtung.getComponent(i) * t);
        punkt.position.set(...a); schaft.visible = spitz.visible = l > 0.05; schaft.scale.set(1, Math.max(l - w, 0.01), 1); schaft.position.set(...an((l - w) / 2)); spitz.scale.setScalar(w / 0.55); spitz.position.set(...an(l - w / 2)); for (const m of [schaft, spitz]) m.quaternion.setFromUnitVectors(OBEN, richtung);
        spitze = an(l * 0.62); lot.setze([a, [a[0], 0.06, a[2] + F]]);
        schwach.sichtbar = c < 14; karte.neu();
      },
    };
  },
};
