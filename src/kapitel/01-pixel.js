// Pixel: aus stetigem Licht wird eine Tabelle. Jedes Pixel sammelt Photonen auf seiner Fläche und rundet auf eine ganze Zahl
import { zufall, normal, male, klemm, fest } from '../rechnen.js';
import { sag } from '../sprache.js';

// Längen in nm, Ursprung in der Mitte zwischen den zwei Punkten, y nach unten. Helligkeit 1 heißt: 1 Photon je ms auf 100 x 100 nm
const D = 320, S = 78, GRUND = 0.05, HELL = 0.9, BLASS = { x: 60, y: 540, s: 150, h: 0.2 }, FELD = { x: -600, y: -500, s: 1200 }, SP = 6;
const phi = (z) => { const a = Math.abs(z), t = 1 / (1 + 0.2316419 * a), q = Math.exp(-a * a / 2) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))) / Math.sqrt(2 * Math.PI); return z < 0 ? q : 1 - q; };
/** Mittel einer Glocke der Höhe 1 über die Strecke von a bis b, denn ein Pixel misst seine ganze Fläche */
const strecke = (a, b, m, s) => s * Math.sqrt(2 * Math.PI) * (phi((b - m) / s) - phi((a - m) / s)) / (b - a);
const licht = (x, y) => { const g = (u, v, s) => Math.exp(-(u * u + v * v) / (2 * s * s)); return GRUND + HELL * (g(x + D / 2, y, S) + g(x - D / 2, y, S)) + BLASS.h * g(x - BLASS.x, y - BLASS.y, BLASS.s); };
/** Das Licht als feiner Druck aus n × n Pixeln, je Größe einmal gerechnet */
const DRUCKE = new Map(), lichtbild = (n) => { if (!DRUCKE.has(n)) { const s = FELD.s / n; DRUCKE.set(n, male(n, n, (x, y) => licht(FELD.x + (x + 0.5) * s, FELD.y + (y + 0.5) * s))); } return DRUCKE.get(n); };
/** Grauton wie bei z.druck. Die Kamera braucht krumme Pixelgrößen, damit sie genau auf dem Licht liegt */
const druckgrau = (v) => { const g = Math.round(22 + 230 * klemm(v, 0, 1)); return `#${[g - 2, g, g - 1].map((q) => q.toString(16).padStart(2, '0')).join('')}`; };
/** Mittlere Helligkeit im Pixel (i, j) mit Seite a. Die Grenze zwischen i = -1 und i = 0 liegt genau zwischen den Punkten */
const mittel = (i, j, a) => { const x = i * a, y = (j - 0.5) * a; return GRUND + HELL * (strecke(x, x + a, -D / 2, S) + strecke(x, x + a, D / 2, S)) * strecke(y, y + a, 0, S) + BLASS.h * strecke(x, x + a, BLASS.x, BLASS.s) * strecke(y, y + a, BLASS.y, BLASS.s); };
/** Zufall je Pixel, einmal gezogen: Beim Schieben der Regler zittert nichts von allein */
const rnd = zufall(23), WURF = Float32Array.from({ length: 64 * 64 }, () => normal(rnd)), wurf = (i, j) => WURF[(j + 32) * 64 + i + 32];
/** Photonenzahl mit Erwartung n: unter 30 exakt nach Poisson, darüber genügt die Normalverteilung */
function zaehle(n, z) { if (n >= 30) return Math.max(0, Math.round(n + Math.sqrt(n) * z)); const u = phi(z); let k = 0, q = Math.exp(-n), s = q; while (s < u && k < 200) { q *= n / ++k; s += q; } return k; }
/** Alles, was aus den Reglern folgt: Punkt P, Tal T, Vollausschlag und Rauschen am Punkt, in Photonen */
function rechne(p) {
  const a = Math.round(p.a / 10) * 10, N = p.t * (a / 100) ** 2, T = N * mittel(0, 0, a), P = N * Math.max(...[1, 2, 3, 4, 5].map((i) => mittel(i, 0, a))), spitze = Math.max(P, T), voll = spitze + 4 * Math.sqrt(spitze), stufen = 2 ** Math.round(p.bit) - 1, schritt = voll / stufen;
  const sigma = Math.sqrt(spitze + schritt * schritt / 12); return { a, N, P, T, spitze, voll, stufen, sigma, tal: (P - T) / sigma, wert: (i, j) => klemm(Math.round(zaehle(N * mittel(i, j, a), wurf(i, j)) / schritt), 0, stufen) };
}

export default {
  id: 'pixel', titel: 'Das Bild als Tabelle',
  text: 'Für den Rechner ist ein Bild eine Tabelle. Jedes Pixel zählt die Photonen, die auf seine Fläche fallen, und merkt sich *eine* gerundete Zahl. Was feiner ist als zwei Pixel, was im Zufall der Photonen untergeht oder zwischen zwei Stufen fällt, steht nicht in der Tabelle. Keine spätere Rechnung holt es zurück.',
  formel: '*g* = rund((2^*b*^ − 1) · *n* / *n*_voll_)    *n* ~ Poisson(*N*)',
  formelText: '*g* Zahl in der Tabelle, *b* Bittiefe, *n* gezählte Photonen, *n*_voll_ Vollausschlag, hier an die Belichtung angepasst; *N* Photonen im Mittel, Streuung √*N*',
  begriffe: [
    ['Abtastung', 'Messen nur auf einem Gitter. Zwei Pixel je kleinstem Abstand sind das Minimum.'],
    ['Photonenrauschen', 'Bei *N* Photonen im Mittel schwankt die Zählung um √*N*, auch bei perfekter Kamera.'],
    ['Bittiefe', '*b* Bit geben 2^*b*^ Stufen: 256 bei 8 Bit, 4096 bei 12 Bit.'],
  ],
  grenze: 'Das Gitter liegt hier ungünstig, eine Pixelgrenze fällt genau zwischen die Punkte. Bei anderer Lage trennen manchmal auch etwas gröbere Pixel. Eine echte Kamera addiert Ausleserauschen, und ihre Pixel sind nicht alle gleich.',
  frage: {
    text: 'Deine Pixel sind schon viel feiner als die Optik. Du halbierst ihre Seite bei gleicher Belichtung. Was bringt das?',
    antworten: [{ t: 'Doppelt so viel Detail bei gleichem Rauschen' }, { t: 'Doppelt so viel Detail, halb so viele Photonen je Pixel' }, { t: 'Kein neues Detail, ein Viertel der Photonen je Pixel', richtig: true }],
    warum: '**Kein neues Detail.** Wie fein ein Mikroskop auflöst, bestimmt die Optik, nicht die Kamera. Kleinere Pixel helfen nur, bis zwei oder drei auf den kleinsten Abstand passen. Halbe Seite heißt ein Viertel der Fläche, also ein Viertel der Photonen. Solange das Photonenrauschen überwiegt, halbiert sich das Verhältnis von Signal zu Rauschen.',
  },
  abb: 'Zwei Punkte im Licht, 320 nm auseinander, und was die Kamera zählt. Die Tabelle zeigt die Zahlen aus dem gelben Rahmen. Zieh an seiner Ecke.',
  regler: [
    { id: 'a', name: 'Pixelgröße *a*', min: 40, max: 200, schritt: 10, wert: 80, einheit: 'nm' },
    { id: 't', name: 'Belichtung', min: 10, max: 2000, schritt: 1, wert: 250, einheit: 'ms', log: true },
    { id: 'bit', name: 'Bittiefe *b*', min: 1, max: 12, schritt: 1, wert: 8, einheit: 'Bit' },
  ],
  werte: (p) => { const r = rechne(p); return [
    { name: sag('Pixel je Abstand', 'Pixels per gap'), wert: fest(D / r.a, 1) },
    { name: sag('Photonen am Punkt', 'Photons at a spot'), wert: fest(r.spitze, r.spitze < 10 ? 1 : 0) },
    { name: sag('Tal gegen Rauschen', 'Dip against noise'), wert: r.tal > 0.05 ? `${fest(r.tal, 1)} : 1` : sag('kein Tal', 'no dip') },
  ]; },
  rechnung: (p) => { const r = rechne(p), z = (v) => fest(v, v < 200 ? 1 : 0), q = D / r.a; return [
    `320 / ${r.a} = ${fest(q, 1)} ${q > 2 ? '>' : '≤'} 2: ${q > 2 ? sag('ein dunkleres Pixel passt dazwischen', 'a darker pixel fits in between') : sag('kein dunkleres Pixel dazwischen', 'no darker pixel in between')}`,
    r.tal > 0.05 ? `${sag('Tal', 'Dip')} (${z(r.P)} − ${z(r.T)}) / ${sag('Rauschen', 'noise')} ${z(r.sigma)} = ${fest(r.tal, 1)}` : `√${z(r.spitze)} = ${z(Math.sqrt(r.spitze))} ${sag('Photonen Rauschen', 'photons of noise')}`,
  ]; },
  aufgabe: { text: 'Belichte höchstens 50 ms und bring das Tal zwischen den Punkten trotzdem über 3 : 1.', geschafft: (p) => p.t <= 50 && rechne(p).tal >= 3, lob: 'Etwas größere Pixel sammeln mehr Photonen. Zu große verschlucken das Tal. Am besten liegen hier etwa drei Pixel auf dem Abstand.' },
  demo: [
    { text: 'Das Licht ist glatt. In der Kamera zählt jedes Pixel einmal, und übrig bleibt eine Tabelle aus Zahlen.', dauer: 6, p: { a: 80, t: 250, bit: 8 } },
    { text: 'Die Pixel wachsen. Sobald keine zwei mehr auf den Abstand passen, werden aus zwei Punkten einer.', dauer: 7, p: { a: 200 } },
    { text: 'Wieder feine Pixel, aber kaum Licht: Die Zählung schwankt, der blasse Fleck geht darin unter.', dauer: 7, p: { a: 80, t: 14 } },
    { text: 'Viel Licht, aber nur 1 Bit: Es gibt nur noch 0 und 1. Der blasse Fleck wird zu 0, obwohl er gut belichtet war.', dauer: 7, p: { t: 2000, bit: 1 } },
  ],
  quellen: [
    { titel: 'Bankhead: Introduction to Bioimage Analysis, Noise', url: 'https://bioimagebook.github.io/chapters/3-fluorescence/3-formation_noise/formation_noise.html' },
    { titel: 'Bankhead: Types & bit-depths', url: 'https://bioimagebook.github.io/chapters/1-concepts/3-bit_depths/bit_depths.html' },
    { titel: 'Smith 1995: A Pixel Is Not A Little Square', url: 'https://www.alvyray.com/Memos/CG/Microsoft/6_pixel.pdf' },
  ],
  en: {
    titel: 'The image as a table',
    text: 'To the computer an image is a table. Each pixel counts the photons that fall on its area and keeps *one* rounded number. Whatever is finer than two pixels, drowns in the randomness of the photons or falls between two levels is not in the table. No later calculation brings it back.',
    formel: '*g* = round((2^*b*^ − 1) · *n* / *n*_full_)    *n* ~ Poisson(*N*)',
    formelText: '*g* number in the table, *b* bit depth, *n* counted photons, *n*_full_ full scale, here matched to the exposure; *N* photons on average, spread √*N*',
    begriffe: [
      ['Sampling', 'Measuring on a grid only. Two pixels per smallest distance are the minimum.'],
      ['Photon noise', 'With *N* photons on average the count varies by √*N*, even in a perfect camera.'],
      ['Bit depth', '*b* bits give 2^*b*^ levels: 256 with 8 bits, 4096 with 12 bits.'],
    ],
    grenze: 'The grid is placed unfavourably here, a pixel border lies exactly between the spots. In other positions slightly coarser pixels sometimes still separate them. A real camera adds read noise, and its pixels are not all alike.',
    frage: {
      text: 'Your pixels are already much finer than the optics. You halve their side at the same exposure. What do you gain?',
      antworten: ['Twice the detail at the same noise', 'Twice the detail, half the photons per pixel', 'No new detail, a quarter of the photons per pixel'],
      warum: '**No new detail.** It is the optics, not the camera, that set how finely a microscope resolves. Smaller pixels only help until two or three of them fit into the smallest distance. Half the side means a quarter of the area, so a quarter of the photons. As long as photon noise dominates, the signal-to-noise ratio is halved.',
    },
    abb: 'Two spots of light, 320 nm apart, and what the camera counts. The table shows the numbers from the yellow frame. Drag its corner.',
    regler: { a: { name: 'Pixel size *a*' }, t: { name: 'Exposure' }, bit: { name: 'Bit depth *b*', einheit: 'bit' } },
    aufgabe: { text: 'Expose for 50 ms at most and still bring the dip between the spots above 3 : 1.', lob: 'Slightly larger pixels collect more photons. Too large ones swallow the dip. The best choice here is about three pixels per gap.' },
    demo: [
      'The light is smooth. In the camera each pixel counts once, and all that remains is a table of numbers.',
      'The pixels grow. As soon as two of them no longer fit into the gap, two spots become one.',
      'Fine pixels again, but hardly any light: the count varies, and the faint spot drowns in it.',
      'Plenty of light, but only 1 bit: nothing but 0 and 1. The faint spot turns into 0 although it was well exposed.',
    ],
  },
  szene(k, p) {
    return {
      male(z) {
        const h = z.hoch, eng = !h && z.u < 20, r = rechne(p), { a, stufen } = r, b = h ? 9.1 : eng ? 7.6 : 9.2, y0 = 1.5, e = z.u * z.dpr, q = Math.ceil(b * e / 200), n = Math.floor(b * e / q + 1e-6);
        const f = z.druck(lichtbild(n), { x: h || eng ? 0.6 : 0.8, y: y0, b, titel: sag('Das Licht', 'The light'), gitter: false }), c = z.leer(n, n, { x: h ? 10.3 : eng ? 9 : 11, y: y0, b, titel: sag('Die Kamera', 'The camera') });
        // nm nach Matte, für beide Bilder gleich: Was zum selben Ort gehört, liegt auf gleicher Höhe
        const m = f.b / FELD.s, X = (g, v) => g.x + (v - FELD.x) * m, Y = (v) => f.y + (v - FELD.y) * m;
        // Kamera: Randpixel schneidet der Ausschnitt ab
        const i0 = Math.floor(FELD.x / a), j0 = Math.floor(FELD.y / a + 0.5), nx = Math.ceil((FELD.x + FELD.s) / a) - i0, ny = Math.ceil((FELD.y + FELD.s) / a + 0.5) - j0, s = a * m, g = { x: X(c, i0 * a), y: Y((j0 - 0.5) * a), s, nx, ny, b: nx * s, h: ny * s };
        const wert = Array.from({ length: nx * ny }, (_, i) => r.wert(i % nx + i0, Math.floor(i / nx) + j0)), hier = (i, j) => wert[(j - j0) * nx + i - i0], ganz = (v) => Math.round(v * e) / e, { g: stift, u } = z;
        stift.save(); stift.beginPath(); stift.rect(c.x * u, c.y * u, c.b * u, c.h * u); stift.clip(); z.toene(g, (i) => [druckgrau(wert[i] / stufen), 1]);
        for (let i = 1; i < nx; i++) z.rechteck(ganz(g.x + i * s), c.y, 1 / e, c.h, { hebung: 0, deck: 0.5 }); for (let j = 1; j < ny; j++) z.rechteck(c.x, ganz(g.y + j * s), c.b, 1 / e, { hebung: 0, deck: 0.5 }); stift.restore();
        // Maß und blasser Fleck im Licht
        const my = Y(-250); z.linie([[X(f, -D / 2), my], [X(f, D / 2), my]], { px: 1.5 }); for (const x of [-D / 2, D / 2]) z.linie([[X(f, x), my - 0.25], [X(f, x), my + 0.25]], { px: 1.5 }); z.text(`${D} nm`, X(f, 0), my - 0.4, { px: 13.5, an: 'mitte', gewicht: 600 });
        z.text(sag('blasser Fleck', 'faint spot'), X(f, -570), Y(BLASS.y) + 5 / u, { px: 13.5, max: 5 });
        // Schnitt durch beide Punkte, genau unter jedem Bild: links glatt, rechts als Treppe
        const yS = f.y + f.h + (h ? 1.55 : 1.7), hS = h ? 4.1 : eng ? 8.4 : 6.4, kopf = Math.max(1, r.N / r.voll), H = (v) => yS + hS - 0.18 - (hS - 0.36) * v / kopf; // 1 = Vollausschlag, das Licht selbst kann darüber liegen
        for (const g2 of [f, c]) { for (const [x, v] of [[g2.x, -1], [g2.x + g2.b, 1]]) z.linie([[x + 0.18 * v, Y(0)], [x - 1.1 * v, Y(0)]], { farbe: 'tinte', strich: true, saum: 'papier' }); z.rechteck(g2.x - 0.18, yS, g2.b + 0.36, hS); }
        z.text(eng ? sag('Der Schnitt', 'The section') : sag('Schnitt durch beide Punkte', 'Section through both spots'), f.x - 0.18, yS - 7 / u, { gewicht: 700, max: f.b }); z.text(eng ? sag('Gezählt', 'Counted') : sag('Derselbe Schnitt, gezählt', 'The same section, counted'), c.x - 0.18, yS - 7 / u, { gewicht: 700, max: c.b });
        for (let v = 1; v <= stufen; v++) if (stufen < 16 || v === stufen) z.linie([[c.x, H(v / stufen)], [c.x + c.b, H(v / stufen)]], { farbe: 'linie', px: 1 });
        const treppe = [], rand = (x) => klemm(x, c.x, c.x + c.b); for (let i = 0; i < nx; i++) for (const t of [i, i + 1]) treppe.push([rand(g.x + t * s), H(hier(i + i0, 0) / stufen)]); z.stueck([[c.x, H(0)], ...treppe, [c.x + c.b, H(0)]], { farbe: '#8d9691', hebung: 0 });
        const profil = (g2, w) => Array.from({ length: 121 }, (_, i) => { const x = FELD.x + FELD.s * i / 120; return [X(g2, x), H(w(licht(x, 0)))]; });
        z.linie(profil(f, (v) => v * kopf / 1.15), { farbe: 'tinte', px: 2.4 }); z.linie(profil(c, (v) => v * r.N / r.voll), { farbe: 'tinte', px: 2.4 });
        // Die Tabelle: 6 x 5 Pixel aus dem gelben Rahmen, auf kleinen Fenstern nur 3 Zeilen, damit die Zahlen groß genug bleiben
        const ZE = h || eng ? 3 : 5, tb = h ? 10.6 : eng ? 11.8 : 7.8, tx = h ? 8.9 : eng ? 17.8 : 21.6, tafel = { b: SP, h: ZE, d: Array.from({ length: SP * ZE }, (_, i) => hier(i % SP - 3, Math.floor(i / SP) - (ZE - 1) / 2)) };
        let ty = h ? 18 : y0, t = z.feld(SP, ZE, { x: tx, y: ty, b: tb }); if (!h) { ty += f.y - t.y; t = z.feld(SP, ZE, { x: tx, y: ty, b: tb }); }
        if (!h) for (const v of [-1, 1]) z.linie([[X(c, 3 * a), Y(ZE / 2 * a * v)], [t.x, v < 0 ? t.y : t.y + t.h]], { farbe: 'frage', px: 2, saum: true });
        z.rahmen(g, -0.5 - i0, -j0, SP, { m: ZE }); z.druck(tafel, { x: tx, y: ty, b: tb, max: stufen, titel: sag('Die Tabelle', 'The table') }); tafel.d.forEach((v, i) => { const [x, y] = t.mitte(i % SP, Math.floor(i / SP)), px = klemm(t.s * u * 0.42, 9, 17); z.text(String(v), x, y + px * 0.35 / u, { px, an: 'mitte', gewicht: 600, max: t.s * 0.95, farbe: v / stufen < 0.5 ? 'papier' : 'tinte' }); }); z.rahmen(t, 2.5, (ZE - 1) / 2, SP, { m: ZE });
        // Graustufen auf derselben Höhenachse wie der Schnitt. Jede reicht so weit, wie auf sie gerundet wird, über dem Vollausschlag bleibt es weiß
        const xg = h ? 0.6 : tx, og = h ? t.y : yS + 0.18, hg = h ? t.h : hS - 0.36, bg = 2.6, L = (v) => og + hg * (1 - v / stufen / kopf), feld = Math.min(stufen, 63), halb = stufen / feld / 2; z.rechteck(xg - 0.18, og - 0.18, bg + 0.36, hg + 0.36);
        for (let i = 0; i <= feld; i++) { const w = i / feld * stufen, o = i === feld ? og : L(w + halb), un = L(Math.max(0, w - halb)); z.rechteck(xg, ganz(o), bg, ganz(un) - ganz(o), { farbe: druckgrau(w / stufen), hebung: 0 }); if (stufen < 8) z.text(String(i), xg + bg / 2, (o + un) / 2 + 5 / u, { an: 'mitte', gewicht: 700, farbe: w / stufen < 0.5 ? 'papier' : 'tinte' }); }
        z.text(sag(`${stufen + 1} Stufen`, `${stufen + 1} levels`), xg - 0.18, og - 0.18 - 7 / u, { gewicht: 700 });
        for (const [v, y] of [[stufen, Math.min(L(stufen) + 12 / u, og + hg - 56 / u)], [0, og + hg - 18 / u]]) { if (stufen >= 8) z.text(String(v), xg + bg + 0.45, y, { gewicht: 700 }); z.text(`${fest(v ? r.voll : 0, 0)} ${sag('Photonen', 'photons')}`, xg + bg + 0.45, y + 18 / u, { px: 13.5, deck: 0.86 }); }
        // Der Griff hängt knapp unter der Ecke, sonst verdeckt er bei kleinen Pixeln den halben Rahmen
        k.griff('a', Math.min(X(c, 3 * a), z.B - 15 / u), Y(ZE / 2 * a) + 11 / u, { proEinheit: 1 / (3 * m) });
      },
    };
  },
};
