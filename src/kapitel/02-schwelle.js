// Schwellwert: eine Glasscheibe in der Höhe der Schwelle schneidet das Relief, alles darüber gilt als Objekt
import { wende, histogramm, otsu, schwelle, komponenten, vergleich, trennbar, spanne, klemm, fest } from '../rechnen.js';
import { kerne } from '../bild.js';
import { sag } from '../sprache.js';

const NX = 58, NY = 19, FENSTER = 15, PLUS = 0.05, FACH = 40;
const KERNE = [{ x: 6.5, y: 6, r: 3.9, hell: 0.44 }, { x: 15.5, y: 12.5, r: 4, hell: 0.5 }, { x: 26, y: 7.5, r: 4.1, hell: 0.46 }, { x: 32.6, y: 10.4, r: 3.9, hell: 0.42 }, { x: 41.5, y: 5.2, r: 3.5, hell: 0.48 }, { x: 43.5, y: 14, r: 3.4, hell: 0.41 }, { x: 52, y: 9.5, r: 4.1, hell: 0.46 }];
/** Eine Farbe je Kern. Das helle Orange fehlt, es gehört dem Zeiger */
const FARBE = [1, 2, 3, 4, 6, 7, 8];
let zellen = null; const probe = () => (zellen ||= kerne({ b: NX, h: NY, saat: 4, liste: KERNE, grund: 0.1, rauschen: 0.03, psf: 0.7, struktur: 0.12 }));
let merkB = { g: -1 }, merkA = { s: '' };
/** Bild mit Gefälle: Ein Untergrund wächst von links nach rechts und addiert sich */
function bild(g) {
  if (merkB.g === g) return merkB; const b = wende(probe().bild, (v, i) => klemm(v + g * (i % NX) / (NX - 1), 0, 1)), o = otsu(histogramm(b, 256)), m = trennbar(b, new Float64Array(FENSTER).fill(1 / FENSTER));
  const z = histogramm(b, FACH), lokal = wende(m, (v) => v + PLUS); return merkB = { g, b, z, otsu: o.schwelle, kurve: o.kurve, lokal, breit: spanne(lokal) };
}
/** Maske, Flecken und Fehler zu einer Einstellung */
function rechne(p) {
  const s = `${p.t}|${p.g}|${p.art}`; if (merkA.s === s) return merkA; const q = bild(p.g), t = p.art === 'otsu' ? q.otsu : p.t, wahr = probe().wahr;
  const m = p.art === 'lokal' ? wende(q.b, (v, i) => (v >= q.lokal.d[i] ? 1 : 0), Uint8Array) : schwelle(q.b, t), k = komponenten(m);
  // Jeder Fleck bekommt die Farbe des Kerns, den er am meisten bedeckt. So springt beim Schieben keine Farbe
  const zahl = Array.from({ length: k.n + 1 }, () => new Uint16Array(KERNE.length + 1)), erstes = []; m.d.forEach((v, i) => { const n = k.marken.d[i]; if (!n) return; erstes[n] ??= i; if (wahr.d[i]) zahl[n][wahr.d[i]]++; });
  const farbe = zahl.map((l, n) => { const kern = l.reduce((b, v, i) => (v > l[b] ? i : b), 0); return FARBE[kern ? kern - 1 : (erstes[n] || 0) % 7]; }), fleck = (nr) => { const e = KERNE[nr]; return k.marken.d[Math.round(e.y) * NX + Math.round(e.x)]; };
  let n0 = 0, s0 = 0, s1 = 0; for (const v of q.b.d) if (v < t) { n0++; s0 += v; } else s1 += v; const N = NX * NY, w0 = n0 / N, m0 = n0 ? s0 / n0 : 0, m1 = n0 < N ? s1 / (N - n0) : 0;
  return merkA = { s, q, t, m, k, farbe, eins: fleck(2) > 0 && fleck(2) === fleck(3), falsch: 1 - vergleich(m, wahr).genau, w0, m0, m1, varianz: w0 * (1 - w0) * (m1 - m0) ** 2 };
}

export default {
  id: 'schwelle', titel: 'Der Schwellwert',
  text: 'Der einfachste Weg zur Maske: Alles, was heller ist als eine Schwelle *t*, gehört zum Objekt. Otsus Verfahren wählt *t* aus dem Histogramm, sodass jede der beiden Gruppen in sich möglichst einheitlich ist. Wo ein Pixel liegt, zählt dabei nicht. Deshalb scheitert die eine Zahl, sobald der Untergrund stark ansteigt.',
  formel: '*σ*_B_²(*t*) = *ω*_0_ · *ω*_1_ · (*μ*_1_ − *μ*_0_)²',
  formelText: '*ω*_0_, *ω*_1_ Anteile der Pixel unter und über *t*, *μ*_0_, *μ*_1_ ihre mittleren Grauwerte; Otsu nimmt das größte *σ*_B_², dann streuen die Gruppen in sich am wenigsten',
  begriffe: [
    ['Histogramm', 'Zählt, wie oft jeder Grauwert vorkommt. Wo die Pixel liegen, geht verloren.'],
    ['Lokale Schwelle', 'Jedes Pixel bekommt eine eigene Grenze aus dem Mittel seiner Umgebung.'],
    ['Fleck', 'Zusammenhängende Pixel über der Schwelle, englisch connected component.'],
  ],
  grenze: 'Hier addiert sich das Gefälle wie Streulicht. Eine ungleiche Lampe multipliziert, dagegen hilft Teilen durch ein Leerbild. Berührende Kerne trennt keine Schwelle, das übernimmt später die Wasserscheide.',
  frage: {
    text: 'Du gibst Otsus Verfahren ein leeres Bild, das nur Rauschen enthält. Was kommt heraus?',
    antworten: [{ t: 'Rund die Hälfte aller Pixel gilt als Objekt', richtig: true }, { t: 'Die Maske bleibt leer, es gibt ja kein Objekt' }, { t: 'Das Verfahren meldet, dass es nur eine Gruppe gibt' }],
    warum: '**Rund die Hälfte gilt als Objekt.** Otsu fragt nicht, ob es zwei Gruppen gibt. Es sucht nur die beste Teilung und findet immer eine, hier mitten im Rauschberg. Auch das Trennmaß warnt kaum: Ein einzelner Gaußberg erreicht schon 64 % des möglichen Werts. Prüfe deshalb leere Bilder und Kontrollen immer von Hand.',
  },
  abb: 'Vorn das Bild als Relief, die Glasscheibe liegt auf Höhe der Schwelle. Hinten das Histogramm in derselben Höhe. Hebe die Scheibe, kippe den Grund.',
  regler: [
    { id: 't', name: 'Schwelle *t*', min: 0.05, max: 1, schritt: 0.01, wert: 0.32, stellen: 2 },
    { id: 'g', name: 'Helligkeitsgefälle', min: 0, max: 0.5, schritt: 0.01, wert: 0.16, stellen: 2 },
    { id: 'art', name: 'Wer wählt *t*?', art: 'wahl', wahl: [['fest', 'du'], ['otsu', 'Otsu'], ['lokal', 'lokal']], wert: 'fest' },
  ],
  werte: (p) => { const r = rechne(p); return [
    { name: sag('Schwelle', 'Threshold'), wert: p.art === 'lokal' ? `${fest(r.q.breit.min, 2)} ${sag('bis', 'to')} ${fest(r.q.breit.max, 2)}` : fest(r.t, 2) },
    { name: sag('Flecken, 7 Kerne', 'Blobs, 7 nuclei'), wert: String(r.k.n) },
    { name: sag('Falsche Pixel', 'Wrong pixels'), wert: `${fest(100 * r.falsch, 1)} %` },
  ]; },
  rechnung: (p) => { const r = rechne(p); return p.art === 'lokal'
    ? [`*t*(*x*, *y*) = ${sag('Mittel über', 'mean over')} ${FENSTER} × ${FENSTER} ${sag('Pixel', 'pixels')} + ${fest(PLUS, 2)}`, sag('Fenster 15 Pixel breit, ein Kern etwa 8', 'Window 15 pixels wide, a nucleus about 8')]
    : [r.w0 === 0 || r.w0 === 1 ? sag('Alle Pixel liegen auf einer Seite: *σ*_B_² = 0', 'All pixels lie on one side: *σ*_B_² = 0') : `*σ*_B_² = ${fest(r.w0, 2)} · ${fest(1 - r.w0, 2)} · (${fest(r.m1, 2)} − ${fest(r.m0, 2)})² = ${fest(r.varianz, 4)}`, `${sag('Otsus Wahl', "Otsu's choice")}: *t* = ${fest(r.q.otsu, 2)}`]; },
  aufgabe: { text: 'Stell das Gefälle auf mindestens 0,40 und bring die falschen Pixel trotzdem unter 2 %.', geschafft: (p) => p.g >= 0.4 && rechne(p).falsch < 0.02, lob: 'Eine Zahl für das ganze Bild reicht hier nicht, auch nicht die beste. Die lokale Schwelle steigt mit dem Untergrund mit.' },
  demo: [
    { text: 'Die Scheibe sinkt. Was herausragt, wird Objekt. Zu tief, und auch der Untergrund taucht auf.', dauer: 7, p: { art: 'fest', g: 0, t: 0.1 } },
    { text: 'Otsu wählt aus dem Histogramm. Ohne Gefälle passt das fast genau, nur das Paar in der Mitte bleibt ein Fleck.', dauer: 6, p: { art: 'otsu', g: 0 } },
    { text: 'Der Untergrund steigt nach rechts. Links schrumpfen die Kerne, rechts gilt fast alles als Zelle.', dauer: 8, p: { g: 0.45 }, kamera: { hoehe: 26, drehung: 8 } },
    { text: 'Eine lokale Schwelle rechnet für jedes Pixel mit seiner Umgebung. Die Scheibe steigt mit.', dauer: 7, p: { art: 'lokal' }, kamera: { hoehe: 26, drehung: 8 } },
  ],
  kamera: { hoehe: 32, drehung: -6, breite: 20.2, oben: 5.5 },
  quellen: [
    { titel: 'Otsu 1979: Threshold Selection from Gray-Level Histograms', url: 'https://cw.fel.cvut.cz/b191/_media/courses/a6m33bio/otsu.pdf' },
    { titel: 'scikit-image: skimage.filters', url: 'https://scikit-image.org/docs/stable/api/skimage.filters.html' },
    { titel: 'Bankhead: Introduction to Bioimage Analysis, Thresholding', url: 'https://bioimagebook.github.io/chapters/2-processing/3-thresholding/thresholding.html' },
  ],
  en: {
    titel: 'The threshold',
    text: 'The simplest way to a mask: everything brighter than a threshold *t* belongs to the object. Otsu\'s method picks *t* from the histogram so that each of the two groups is as uniform as possible. Where a pixel lies does not count. That is why a single number fails once the background rises strongly.',
    formelText: '*ω*_0_, *ω*_1_ shares of pixels below and above *t*, *μ*_0_, *μ*_1_ their mean grey values; Otsu takes the largest *σ*_B_², which makes the groups most uniform',
    begriffe: [
      ['Histogram', 'Counts how often each grey value occurs. Where the pixels lie is lost.'],
      ['Local threshold', 'Each pixel gets its own limit from the mean of its surroundings.'],
      ['Blob', 'Connected pixels above the threshold, also called a connected component.'],
    ],
    grenze: 'Here the slope adds up like stray light. An uneven lamp multiplies, and dividing by a blank image helps against that. No threshold separates touching nuclei, the watershed does that later.',
    frage: {
      text: 'You give Otsu\'s method an empty image that contains only noise. What comes out?',
      antworten: ['About half of all pixels count as object', 'The mask stays empty, there is no object after all', 'The method reports that there is only one group'],
      warum: '**About half of them count as object.** Otsu does not ask whether there are two groups. It only looks for the best split and always finds one, here right through the hill of noise. The separation measure hardly warns you: a single Gaussian hill already reaches 64 % of the possible value. So always check empty images and controls by eye.',
    },
    abb: 'The image as a relief, the glass sheet lies at the height of the threshold. At the back the histogram at the same height. Raise the sheet, tilt the ground.',
    regler: { t: { name: 'Threshold *t*' }, g: { name: 'Brightness slope' }, art: { name: 'Who picks *t*?', wahl: { fest: 'you', otsu: 'Otsu', lokal: 'local' } } },
    aufgabe: { text: 'Set the slope to at least 0.40 and still bring the wrong pixels below 2 %.', lob: 'One number for the whole image is not enough here, not even the best one. The local threshold rises along with the background.' },
    demo: [
      'The sheet sinks. Whatever sticks out becomes object. Too low, and the background surfaces as well.',
      'Otsu picks from the histogram. Without a slope this fits almost exactly, only the pair in the middle stays one blob.',
      'The background rises to the right. On the left the nuclei shrink, on the right almost everything counts as cell.',
      'A local threshold uses the surroundings of each pixel. The sheet rises along.',
    ],
  },
  szene(k, p) {
    const B = 19.4, F = B / NX, T = NY * F, H = 3.5, Z = 0.15, ZK = -4.1, KIPP = 0.3, HK = 1.04 * H / Math.cos(KIPP), V = Z + T / 2;
    const relief = k.zeige(k.m.saeulen(NX, NY, { b: B, t: T, luecke: 0.03 })); relief.position.z = Z;
    // Glas als Fläche mit eigenen Höhen: eben bei einer Zahl, gewölbt bei der lokalen Schwelle
    const U = NX / 2, W = 12, geo = new k.THREE.PlaneGeometry(1, 1, U, W), glas = k.zeige(k.t.koerper(geo, { glas: true, umriss: false, kante: 0, zweiseitig: true, schatten: false })); glas.traverse((o) => { o.frustumCulled = false; });
    const leer = (n) => Array.from({ length: n }, () => [[0, 0, 0], [0, 0, 0]]), netz = k.zeige(k.t.striche(leer(5 * U + 10 * W), { px: 0.9, alpha: 0.4, hand: 0 })), rand = k.zeige(k.t.striche(leer(2 * U + 2 * W), { px: 2.4, hand: 0 }));
    let r = null, punkte = [], selbst = false;
    const karte = k.zeige(k.f.karte(B, HK, (g, BB, HH, stil) => {
      if (!r) return; const { q } = r, yv = (v) => HH * (1 - v / 1.04), unten = yv(0), max = Math.max(...q.z), lang = BB * (p.art === 'otsu' ? 0.62 : 0.72), h = HH / 1.04 / FACH;
      for (let i = 0; i < FACH; i++) { const v = (i + 0.5) / FACH; g.fillStyle = stil.tusche; g.globalAlpha = p.art === 'lokal' ? 0.45 : v < r.t ? 0.4 : 0.9; g.fillRect(6, yv((i + 1) / FACH) + 1, q.z[i] / max * lang, h - 2); }
      const gr = HH * (k.handy ? 0.2 : 0.125); g.globalAlpha = 1; g.font = `italic ${gr}px "STIX Buch", serif`; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
      g.fillText(k.handy ? sag('Zahl der Pixel', 'pixel count') : sag('Länge: Zahl der Pixel', 'length: number of pixels'), BB - 24, gr * 1.35); if (!k.handy) g.fillText(sag('Höhe: Grauwert', 'height: grey value'), BB - 24, gr * 2.6);
      // Otsus Maß zu jeder denkbaren Schwelle: Der größte Ausschlag nach rechts gewinnt
      if (p.art === 'otsu') { const m = Math.max(...q.kurve), x = (v) => BB * (0.66 + 0.24 * v / m); g.beginPath(); q.kurve.forEach((v, i) => { const y = yv((i + 1) / q.kurve.length); if (i) g.lineTo(x(v), y); else g.moveTo(x(v), y); }); g.lineWidth = 6; g.setLineDash([16, 12]); g.stroke(); g.setLineDash([]); g.fillText('σ²', BB * 0.965, yv(q.otsu) - 14); }
      if (p.art !== 'lokal') { g.lineWidth = 7; g.beginPath(); g.moveTo(0, yv(r.t)); g.lineTo(BB, yv(r.t)); g.stroke(); }
    })); karte.rotation.x = -KIPP; karte.position.set(0, HK / 2 * Math.cos(KIPP), ZK - HK / 2 * Math.sin(KIPP));
    k.schild(sag('Histogramm', 'Histogram'), [-B / 2 + 2.4, HK * Math.cos(KIPP), ZK - HK * Math.sin(KIPP)], { dx: 0, dy: -30 });
    const hoehe = (i, j) => punkte[j * (U + 1) + i] || [0, 0, 0], schild = k.schild(sag('Schwelle', 'Threshold'), () => hoehe(U, Math.round(W * 0.55)), { dx: 26, dy: -58 });
    const paar = k.schild(sag('zwei Kerne, ein Fleck', 'two nuclei, one blob'), () => [(29.4 + 0.5 - NX / 2) * F, 0.45 * H + p.g * H / 2, Z + 3.2 * F], { dx: 0, dy: -84, handy: false });
    k.griff('t', () => hoehe(0, W), { richtung: [0, 1, 0], proEinheit: 1 / H });
    return {
      neu(_, id) {
        if (selbst) return; selbst = true; if (id === 't' && p.art !== 'fest') k.setze('art', 'fest'); // Wer selbst schiebt, wählt selbst
        r = rechne(p); if (p.art === 'otsu' && p.t !== r.t) { k.setze('t', r.t); r = rechne(p); } selbst = false;
        const { q, m, k: ko, farbe } = r; relief.setze((x, y, i) => ({ h: 0.02 + q.b.d[i] * H, grau: klemm(q.b.d[i], 0, 1), marke: m.d[i] ? farbe[ko.marken.d[i]] : 0, deck: 0.92 }));
        const lokal = p.art === 'lokal', zk = (y) => ZK - y * Math.tan(KIPP) + 0.03; punkte = [];
        for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) {
          const x = klemm(Math.round(i / U * (NX - 1)), 0, NX - 1), y = klemm(Math.round((j - 2) / (W - 2) * (NY - 1)), 0, NY - 1), h = 0.02 + (lokal ? q.lokal.d[y * NX + x] : r.t) * H, vorn = Z - T / 2 + (j - 2) / (W - 2) * T;
          punkte.push([(i / U - 0.5) * B, h, j === 0 ? zk(h) : j === 1 ? (zk(h) + vorn) / 2 : vorn]);
        }
        const a = geo.attributes.position; punkte.forEach((v, i) => a.setXYZ(i, ...v)); a.needsUpdate = true;
        const laengs = (j) => Array.from({ length: U }, (_, i) => [hoehe(i, j), hoehe(i + 1, j)]), quer = (i) => Array.from({ length: W }, (_, j) => [hoehe(i, j), hoehe(i, j + 1)]);
        netz.setze([...[2, 4, 6, 8, 10].flatMap(laengs), ...Array.from({ length: 10 }, (_, i) => quer(Math.round((i + 0.5) * U / 10))).flat()]); rand.setze([...laengs(0), ...laengs(W), ...quer(0), ...quer(U)]);
        karte.neu(); paar.sichtbar = r.eins && r.falsch < 0.12; schild.text = lokal ? sag('lokale Schwelle', 'local threshold') : p.art === 'otsu' ? sag('Otsus Schwelle', "Otsu's threshold") : sag('Schwelle', 'Threshold');
      },
    };
  },
};
