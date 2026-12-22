// Pixel: aus stetigem Licht wird eine Tabelle. Jedes Pixel sammelt Photonen auf seiner Fläche und rundet auf eine ganze Zahl
import { zufall, normal, klemm, fest } from '../rechnen.js';
import { sag } from '../sprache.js';

// Längen in nm, Ursprung in der Mitte zwischen den zwei Punkten, y nach vorn. Helligkeit 1 heißt: 1 Photon je ms auf 100 x 100 nm
const D = 320, S = 78, GRUND = 0.05, HELL = 0.9, BLASS = { x: 60, y: 540, s: 150, h: 0.2 }, FELD = { l: 600, r: 600, h: 580, v: 880 }, VERS = { x: 0, y: 150 }, SP = 6, ZE = 5;
const phi = (z) => { const a = Math.abs(z), t = 1 / (1 + 0.2316419 * a), q = Math.exp(-a * a / 2) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))) / Math.sqrt(2 * Math.PI); return z < 0 ? q : 1 - q; };
/** Mittel einer Glocke der Höhe 1 über die Strecke von a bis b, denn ein Pixel misst seine ganze Fläche */
const strecke = (a, b, m, s) => s * Math.sqrt(2 * Math.PI) * (phi((b - m) / s) - phi((a - m) / s)) / (b - a);
const licht = (x, y) => { const g = (u, v, s) => Math.exp(-(u * u + v * v) / (2 * s * s)); return GRUND + HELL * (g(x + D / 2, y, S) + g(x - D / 2, y, S)) + BLASS.h * g(x - BLASS.x, y - BLASS.y, BLASS.s); };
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
  abb: 'Links das Licht, zwei Punkte im Abstand 320 nm. In der Mitte zählt die Kamera, rechts stehen die Zahlen aus dem orangen Rahmen. Zieh am Rahmen.',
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
    { text: 'Links ist das Licht glatt. In der Mitte misst jedes Pixel einmal, rechts bleibt davon eine Tabelle übrig.', dauer: 6, p: { a: 80, t: 250, bit: 8 } },
    { text: 'Die Pixel wachsen. Sobald keine zwei mehr auf den Abstand passen, werden aus zwei Punkten einer.', dauer: 7, p: { a: 200 } },
    { text: 'Wieder feine Pixel, aber kaum Licht: Die Zählung schwankt, der blasse Fleck vorn geht unter.', dauer: 7, p: { a: 80, t: 14 }, kamera: { hoehe: 30, drehung: 8 } },
    { text: 'Viel Licht, aber nur 1 Bit: Es gibt nur noch 0 und 1. Der blasse Fleck wird zu 0, obwohl er gut belichtet war.', dauer: 7, p: { t: 2000, bit: 1 } },
  ],
  kamera: { hoehe: 34, drehung: -5, breite: 20.4, oben: 5.5 },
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
    abb: 'On the left the light, two spots 320 nm apart. In the middle the camera counts, on the right are the numbers from the orange frame. Drag the frame.',
    regler: { a: { name: 'Pixel size *a*' }, t: { name: 'Exposure' }, bit: { name: 'Bit depth *b*', einheit: 'bit' } },
    aufgabe: { text: 'Expose for 50 ms at most and still bring the dip between the spots above 3 : 1.', lob: 'Slightly larger pixels collect more photons. Too large ones swallow the dip. The best choice here is about three pixels per gap.' },
    demo: [
      'On the left the light is smooth. In the middle each pixel measures once, on the right a table is all that remains.',
      'The pixels grow. As soon as two of them no longer fit into the gap, two spots become one.',
      'Fine pixels again, but hardly any light: the count varies, and the faint spot in front drowns.',
      'Plenty of light, but only 1 bit: nothing but 0 and 1. The faint spot turns into 0 although it was well exposed.',
    ],
  },
  szene(k, p) {
    const M = 0.0054, H = 3.3, Z = -1.3, XL = -6.7, XP = 0.1, XT = 6.9, KIPP = 0.62, BT = 6, HT = BT * ZE / SP, B = (FELD.l + FELD.r) * M, T = (FELD.h + FELD.v) * M;
    // nm nach Bühne: die Mitte zwischen den Punkten liegt etwas links und hinten im Feld
    const nach = (x0, x, y) => [x0 + (x - VERS.x) * M, Z + (y - VERS.y) * M];
    // Papierfarbe statt Grau: das Licht ist noch keine Zahl. Kleine Werte, dafür große Höhe
    const berg = k.zeige(k.f.gebirge(B, T, H * 50, { marke: 0, nx: 88, nz: 104, linien: 22 })); berg.position.set(XL, 0.02, Z); berg.setze((x, z) => licht(x * B / 2 / M + VERS.x, z * T / 2 / M + VERS.y) / 50);
    const reliefs = new Map(); let jetzt = null;
    /** Je Pixelgröße ein eigenes Relief, gebaut beim ersten Gebrauch */
    const relief = (g) => {
      if (!reliefs.has(g)) {
        const l = Math.floor(FELD.l / g), r = Math.floor(FELD.r / g), h = Math.floor(FELD.h / g - 0.5), v = Math.floor(FELD.v / g - 0.5), nx = l + r, ny = h + v + 1, m = k.zeige(k.m.saeulen(nx, ny, { b: nx * g * M, t: ny * g * M, luecke: 0.03 }));
        const [x, z] = nach(XP, (r - l) / 2 * g, (v - h) / 2 * g); m.position.set(x, 0, z); m.i0 = -l; m.j0 = -h; m.seite = g; reliefs.set(g, m);
      }
      return reliefs.get(g);
    };
    let q = null, tafel = null; const hoch = (g) => g / q.stufen * q.voll / q.N;
    const karte = k.f.karte(BT, HT, (g, W, HO, stil) => {
      if (!q) return; const r = 9, c = (W - 2 * r) / SP; g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(r, r);
      for (let y = 0; y < ZE; y++) for (let x = 0; x < SP; x++) {
        const w = tafel[y * SP + x], v = klemm(hoch(w), 0, 1), s = Math.round(255 * v); g.fillStyle = `rgb(${s},${s},${s})`; g.fillRect(x * c, y * c, c, c);
        g.strokeStyle = 'rgba(128,128,128,.6)'; g.lineWidth = 2; g.strokeRect(x * c, y * c, c, c);
        g.fillStyle = v > 0.47 ? '#12141b' : '#f7f5ee'; g.font = `600 ${c * (w > 999 ? 0.37 : 0.46)}px "STIX Buch", serif`; g.fillText(String(w), (x + 0.5) * c, (y + 0.54) * c);
      }
      g.translate(-r, -r); g.strokeStyle = stil.marke('frage'); g.lineWidth = 10; g.strokeRect(5, 5, W - 10, HO - 10);
    });
    const brett = k.zeige(k.t.gruppe(k.t.quader(BT + 0.24, HT + 0.24, 0.16, { px: 1.8 }), karte)); karte.position.z = 0.1; brett.rotation.x = -KIPP; brett.position.set(XT, HT / 2 * Math.cos(KIPP) + 0.2, Z - 0.6);
    const ecke = (u, v) => [XT + u * BT / 2, brett.position.y + v * HT / 2 * Math.cos(KIPP) + 0.12 * Math.sin(KIPP), brett.position.z - v * HT / 2 * Math.sin(KIPP) + 0.12 * Math.cos(KIPP)];
    const leer = () => [0, 0, 0], rahmen = k.zeige(k.f.faden(Array.from({ length: 4 * (SP + ZE) + 1 }, leer), { marke: 'frage', px: 3.2 })), lupe = k.zeige(k.f.faeden([[leer(), leer()], [leer(), leer()]], { marke: 'frage', px: 1.8, alpha: 0.75 }));
    const [px, pz] = nach(XL, -D / 2, 0), [bx, bz] = nach(XL, BLASS.x, BLASS.y); let kante = [0, 0, 0];
    k.schild(sag('Licht', 'Light'), [px, H * 0.97, pz], { dx: -26, dy: -52 }); k.schild(sag('blasser Fleck', 'faint spot'), [bx, 0.6, bz], { dx: 0, dy: 58, handy: false });
    k.schild(sag('Kamera', 'Camera'), [XP - 2.2, 0.15, Z - T / 2 + 0.3], { dx: 0, dy: -48 }); k.schild(sag('Tabelle', 'Table'), ecke(0, 1), { dx: 0, dy: -34 });
    k.griff('a', () => kante, { richtung: [1, 0, 0], proEinheit: 1 / (3 * M) });
    return {
      neu() {
        q = rechne(p); const m = relief(q.a), a = q.a; if (jetzt && jetzt !== m) jetzt.visible = false; jetzt = m; m.visible = true;
        const w = new Float32Array(m.nx * m.ny); m.setze((x, y, i) => { w[i] = q.wert(x + m.i0, y + m.j0); const v = hoch(w[i]); return { h: 0.03 + Math.min(v, 2.2) * H, grau: klemm(v, 0, 1) }; });
        tafel = Array.from({ length: SP * ZE }, (_, i) => w[(Math.floor(i / SP) - 2 - m.j0) * m.nx + (i % SP) - 3 - m.i0]); karte.neu();
        // Der Rahmen legt sich als Zaun über die Säulen: je Randpixel eine Stufe auf der höheren der beiden Seiten
        const oben = (i, j) => { const x = i - m.i0, y = j - m.j0; return x < 0 || y < 0 || x >= m.nx || y >= m.ny ? 0 : m.hoehe(x, y); }, zug = [];
        const seite = (n, i, j, di, dj, ai, aj) => { for (let s = 0; s < n; s++) { const u = i + di * s, v = j + dj * s, h = Math.max(oben(u, v), oben(u + ai, v + aj)) + 0.06; for (const t of [0, 1]) { const [x, z] = nach(XP, (u + (ai ? (ai > 0 ? 1 : 0) : di > 0 ? t : 1 - t)) * a, (v - 0.5 + (aj ? (aj > 0 ? 1 : 0) : dj > 0 ? t : 1 - t)) * a); zug.push([x, h, z]); } } };
        seite(SP, -3, -2, 1, 0, 0, -1); seite(ZE, 2, -2, 0, 1, 1, 0); seite(SP, 2, 2, -1, 0, 0, 1); seite(ZE, -3, 2, 0, -1, -1, 0); rahmen.setze([...zug, zug[0]]);
        lupe.setze([[zug[2 * SP], ecke(-1, 1)], [zug[2 * (SP + ZE) - 1], ecke(-1, -1)]]); const [x, , z] = zug[2 * SP + ZE]; kante = [x + 0.5, zug[2 * SP + 2][1], z];
      },
    };
  },
};
