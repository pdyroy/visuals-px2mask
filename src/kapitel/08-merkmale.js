// Merkmale: gemalte Pixel werden Punkte in einem Raum aus drei Filterantworten, ein kleiner Random Forest zerschneidet ihn in Quader. Zwei Schnitte durch diesen Raum zeigen, warum ein Pixel seine Farbe bekommt. Alles wird live gelernt
import { zufall, normal, gauss, sobel, wende, male, klemm, spanne, vergleich, fest } from '../rechnen.js';
import { kerne } from '../bild.js';
import { sag } from '../sprache.js';

const NX = 64, NY = 32, N = NX * NY;
const ZELLEN = [{ x: 13, y: 12, r: 8.6, ex: 1.25, w: 0.3 }, { x: 37, y: 19, r: 8.6, ex: 1.2, w: 1.4 }, { x: 55.5, y: 9, r: 6.4, ex: 1.1, w: 2 }];
const NUKLEUS = [[13.5, 12.5, 3.6], [36.5, 19, 3.8], [55.5, 9, 2.8]], TROPFEN = [[25.5, 5, 2.8, 0.4], [54, 25.5, 3.3, 0.42], [14, 27.5, 2.2, 0.4]];
const WAHR = kerne({ b: NX, h: NY, saat: 3, rauschen: 0, liste: ZELLEN }).maske;
/** Körnige Zellen mit dunklem Kern auf gleich hellem Grund, dazu helle Tropfen: Eine Schwelle findet sie nicht */
const BILD = (() => {
  const r = zufall(9), korn = gauss(male(NX, NY, () => normal(r)), 0.55), streu = Math.sqrt(korn.d.reduce((s, v) => s + v * v, 0) / N), weich = (x, y, a, b, q, w) => 1 / (1 + Math.exp((Math.hypot(x - a, y - b) - q) / w));
  const rein = male(NX, NY, (x, y, i) => { let v = 0.46 + (WAHR.d[i] ? 0.02 + 0.16 * korn.d[i] / streu : 0); for (const [a, b, q] of NUKLEUS) { const w = weich(x, y, a, b, q, 0.35); v = v * (1 - w) + 0.24 * w; } for (const [a, b, q, h] of TROPFEN) v += h * weich(x, y, a, b, q, 0.45); return v; });
  return wende(gauss(rein, 0.35), (v) => klemm(v + 0.025 * normal(r), 0, 1));
})();
// Pinselstriche in der Reihenfolge, in der gemalt wird: [Klasse, von x, y, bis x, y]. 1 Zelle, 2 Grund
const GEMALT = (() => {
  const l = [], da = new Set(), striche = [[1, 7, 8, 8, 16], [2, 22, 14, 24, 24], [1, 34, 13, 41, 14], [1, 11, 12, 16, 13], [2, 23, 5, 29, 5], [2, 44, 26, 48, 20], [1, 52, 5, 58, 13], [2, 50, 26, 58, 26], [1, 34, 19, 39, 19], [2, 3, 24, 6, 29], [2, 40, 4, 46, 6], [1, 32, 22, 38, 26], [2, 60, 18, 62, 24], [2, 14, 25, 14, 30]];
  for (const [k, a, b, c, d] of striche) { const n = Math.max(Math.abs(c - a), Math.abs(d - b)), steil = Math.abs(d - b) > Math.abs(c - a); for (let i = 0; i <= n; i++) for (const w of [0, 1]) { const q = (Math.round(b + (d - b) * i / n) + (steil ? 0 : w)) * NX + Math.round(a + (c - a) * i / n) + (steil ? w : 0); if (!da.has(q) && (WAHR.d[q] ? 1 : 2) === k) { da.add(q); l.push([q, k]); } } }
  return l;
})();
// Beispiele in der Reihenfolge, in der sie zählen: Die ersten n gelten. Eigene Striche des Lesers liegen ab Platz erstes, der Regler nimmt sie also zuerst wieder weg
const MAX = GEMALT.length, EIGENE = 140; let folge = [...GEMALT], erstes = Infinity, stand = 0;
/** Malt ein Pixel mit seiner wahren Klasse als Beispiel Nummer n. Ist der Regler voll, weicht ein altes. Gibt false zurück, wenn es schon gemalt ist */
function beispiel(q, n) {
  const da = folge.findIndex((e) => e[0] === q); if (da >= 0 && da < n) return false; if (da >= 0) folge.splice(da, 1); erstes = Math.min(erstes, n);
  if (n >= MAX) { if (MAX - erstes < EIGENE) erstes--; folge.splice(erstes, 1); n--; } folge.splice(n, 0, [q, WAHR.d[q] ? 1 : 2]); stand++; return true;
}
/** Läuft die Vorführung? Dann zählen nur die vorgegebenen Striche, sonst passt ihr Text nicht zum Bild. Eigene Striche bleiben liegen und gelten danach wieder */
const vorfuehrung = () => globalThis.document?.getElementById('bDemo')?.getAttribute('aria-pressed') === 'true';
/** Sind alle eigenen Striche zurückgenommen, gilt wieder die vorgegebene Reihenfolge */
const vergiss = (n) => { if (n <= erstes && erstes < Infinity) { folge = [...GEMALT]; erstes = Infinity; stand++; } };
/** Was die beste einzelne Schwelle schafft, erst beim ersten Gebrauch gerechnet */
let besteSchwelle = 0; const nurSchwelle = () => (besteSchwelle ||= (() => { let best = 0; for (let t = 0.02; t < 1; t += 0.02) for (const v of [1, -1]) best = Math.max(best, vergleich(wende(BILD, (w) => (v * (w - t) > 0 ? 1 : 0)), WAHR).iou); return best; })());

/* ---------- Der Wald ---------- */
const G = 32, NAMEN = [['Helligkeit', 'Brightness'], ['Kante', 'Edge'], ['Textur', 'Texture']], schon = new Map();
/** Drei Merkmale je Pixel bei Filtergröße s, jedes in G Stufen zwischen kleinstem und größtem Wert */
function merkmale(s) {
  if (schon.has(s)) return schon.get(s);
  const hell = gauss(BILD, s), glatt = gauss(BILD, 0.8), fein = wende(BILD, (v, i) => (v - glatt.d[i]) ** 2);
  const f = [hell, sobel(hell).betrag, wende(gauss(fein, s), Math.sqrt)].map((m) => { const { min, max } = spanne(m); return { min, max, d: Uint8Array.from(m.d, (v) => Math.min(G - 1, Math.floor((v - min) / (max - min) * G))) }; });
  schon.set(s, f); return f;
}
/** Ein Baum: eigene Stichprobe mit Zurücklegen, je Knoten zwei zufällige Merkmale, Schnitt mit dem kleinsten Gini */
function baum(F, proben, saat) {
  const r = zufall(saat * 7 + 1), n = proben.length;
  const bau = (x, tiefe) => {
    let a = 0; for (const e of x) if (e[1] === 1) a++; const b = x.length - a, kl = a > b ? 1 : 2; if (!a || !b || tiefe >= 6) return { kl };
    let best = null; const ohne = Math.floor(r() * 3);
    for (let m = 0; m < 3; m++) {
      if (m === ohne) continue; const za = new Uint16Array(G), zb = new Uint16Array(G), f = F[m].d; for (const [i, k] of x) (k === 1 ? za : zb)[f[i]]++;
      let la = 0, lb = 0, seit = -1;
      for (let q = 0; q < G; q++) { if (!za[q] && !zb[q]) continue; if (seit >= 0) { const nl = la + lb, nr = x.length - nl, gini = nl - (la * la + lb * lb) / nl + nr - ((a - la) ** 2 + (b - lb) ** 2) / nr; if (!best || gini < best.gini - 1e-9) best = { gini, m, t: Math.ceil((seit + q) / 2) }; } seit = q; la += za[q]; lb += zb[q]; }
    }
    if (!best) return { kl }; const f = F[best.m].d, { m, t } = best; return { m, t, l: bau(x.filter((e) => f[e[0]] < t), tiefe + 1), r: bau(x.filter((e) => f[e[0]] >= t), tiefe + 1) };
  };
  return bau(Array.from({ length: n }, () => proben[Math.floor(r() * n)]), 0);
}
let merk = { s: '' };
function rechne(p) {
  const demo = vorfuehrung(), s = `${p.b}|${p.n}|${p.sigma}|${demo ? 'demo' : stand}`; if (merk.s === s) return merk;
  const F = merkmale(p.sigma), proben = (demo ? GEMALT : folge).slice(0, p.n), [h, e, t] = F.map((f) => f.d), stimmen = new Uint8Array(N), raum = new Uint8Array(G * G * G), baeume = [];
  const fuelle = (q, u, o) => { if (q.kl === undefined) { const o2 = [...o], u2 = [...u]; o2[q.m] = Math.min(o[q.m], q.t); u2[q.m] = Math.max(u[q.m], q.t); fuelle(q.l, u, o2); fuelle(q.r, u2, o); } else if (q.kl === 1) for (let z = u[1]; z < o[1]; z++) for (let y = u[2]; y < o[2]; y++) for (let x = u[0]; x < o[0]; x++) raum[(z * G + y) * G + x]++; };
  for (let b = 0; b < p.b; b++) { const q = baum(F, proben, b + 1); baeume.push(q); fuelle(q, [0, 0, 0], [G, G, G]); }
  for (let i = 0; i < N; i++) stimmen[i] = raum[(e[i] * G + t[i]) * G + h[i]];
  const zelle = wende(WAHR, (_, i) => (2 * stimmen[i] > p.b ? 1 : 0), Uint8Array); return merk = { s, F, proben, stimmen, raum, baeume, zelle, iou: vergleich(zelle, WAHR).iou };
}
/** Weg des ersten Baums für ein Pixel, in Worten */
const regel = (r, i) => { let q = r.baeume[0]; const l = []; while (q.kl === undefined) { const f = r.F[q.m], links = f.d[i] < q.t; l.push(`${sag(...NAMEN[q.m])} ${links ? '<' : '≥'} ${fest(f.min + q.t / G * (f.max - f.min), 2)}`); q = links ? q.l : q.r; } return [l.slice(0, 2).join(', ') + (l.length > 2 ? ', …' : ''), q.kl === 1 ? sag('Zelle', 'cell') : sag('Grund', 'background')]; };
const probe = (p) => Math.round(p.x);

export default {
  id: 'merkmale', titel: 'Beispiele statt Regeln',
  text: 'Statt eine Regel zu schreiben, malst du Beispiele. Feste Filter machen aus jedem Pixel drei Zahlen, seine *Merkmale*: Helligkeit, Kante und Textur. Damit ist es ein Punkt in einem Raum. Ein **Entscheidungsbaum** zerschneidet diesen Raum mit einfachen Fragen in Quader. Viele zufällig verschiedene Bäume stimmen ab: Das ist ein **Random Forest**.',
  formel: '*P*(Zelle) = [[1|*B*]] Σ *h*_b_(*f*_1_, *f*_2_, *f*_3_)',
  formelText: '*B* Zahl der Bäume; *h*_b_ Stimme von Baum *b*: 1 für Zelle, 0 für Grund; *f* Merkmale des Pixels. Über *P* = 0,5 gilt es als Zelle',
  begriffe: [
    ['Merkmal', 'Antwort eines Filters an einem Pixel. Die Größe σ sagt, wie weit er schaut.'],
    ['Textur', 'Hier: wie stark benachbarte Pixel schwanken, gemittelt über die Filtergröße.'],
    ['Random Forest', 'Jeder Baum lernt an einer Zufallsauswahl der Beispiele. Die Mehrheit gilt.'],
  ],
  grenze: 'Dieser Wald kennt drei Merkmale bei einer Filtergröße, ilastik bietet sechs bei sieben Größen und nimmt 100 Bäume. Die Schnitte passen nur zu Bildern mit gleicher Helligkeit und Vergrößerung. Und er benennt Pixel, er zählt keine Zellen.',
  frage: {
    text: 'Dein Wald färbt zwei berührende Kerne fehlerfrei als Klasse Kern. Gezählt wird trotzdem nur ein Objekt. Warum?',
    antworten: [{ t: 'Der Wald hat zu wenige Bäume für die Grenze' }, { t: 'Er vergibt Klassen je Pixel, keine Nummern je Kern', richtig: true }, { t: 'Es fehlen gemalte Beispiele an der Berührung' }],
    warum: '**Klassen, keine Nummern.** Der Wald sagt zu jedem Pixel, *was* es ist, nicht *welchem* Kern es gehört. Beide Flächen tragen dieselbe Klasse und hängen zusammen, also zählt man eine. Zum Trennen braucht es einen weiteren Schritt, etwa eine Wasserscheide, oder eine eigene Klasse für die Grenze, die man mitmalt.',
  },
  abb: 'Zieh über das Bild: Du malst Beispiele, ihre Klasse kommt aus der Wahrheit. Zeig auf die Maske: Du siehst, wie der Wald dort abstimmt.',
  regler: [
    { id: 'n', name: 'Gemalte Pixel', min: 20, max: MAX, schritt: 1, wert: 60 },
    { id: 'b', name: 'Bäume *B*', min: 1, max: 60, schritt: 1, wert: 25 },
    { id: 'sigma', name: 'Filtergröße σ', min: 0.5, max: 4, schritt: 0.25, wert: 1, einheit: 'px', stellen: 2 },
    { id: 'x', name: 'Gefragtes Pixel', min: 0, max: N - 1, schritt: 1, wert: 5 * NX + 16, format: (v) => `${Math.round(v) % NX + 1} | ${Math.floor(Math.round(v) / NX) + 1}` },
  ],
  werte: (p) => { const r = rechne(p); return [
    { name: sag('Überdeckung IoU', 'Overlap IoU'), wert: fest(r.iou, 2) },
    { name: sag('IoU nur Schwelle', 'IoU threshold only'), wert: fest(nurSchwelle(), 2) },
    { name: sag('Stimmen für Zelle', 'Votes for cell'), wert: `${r.stimmen[probe(p)]} / ${p.b}` },
  ]; },
  rechnung: (p) => { const r = rechne(p), i = probe(p), v = r.stimmen[i], [w, k] = regel(r, i); return [`*P* = ${v} / ${p.b} = ${fest(v / p.b, 2)} ${2 * v > p.b ? `> ${fest(0.5, 1)}: ${sag('Zelle', 'cell')}` : `≤ ${fest(0.5, 1)}: ${sag('Grund', 'background')}`}`, `${sag('Baum 1:', 'Tree 1:')} ${w ? `${w} → ` : ''}${k}`]; },
  aufgabe: { text: 'Die hellen Tropfen gelten als Zelle. Bring die Überdeckung auf mindestens 0,75.', geschafft: (p) => rechne(p).iou >= 0.75, lob: 'Ein paar Striche auf die Tropfen genügen. Beispiele helfen dort am meisten, wo der Wald irrt.' },
  demo: [
    { text: 'Jedes gemalte Pixel wird ein Punkt in beiden Diagrammen. Ein einzelner Baum teilt sie mit wenigen geraden Schnitten.', dauer: 6, p: { n: 60, b: 1, sigma: 1, x: 5 * NX + 31 } },
    { text: 'Viele Bäume, jeder mit anderer Auswahl der Beispiele, stimmen ab. Beim hellen Tropfen irren sich die meisten.', dauer: 6, p: { b: 40, x: 5 * NX + 25 } },
    { text: 'Tropfen hat der Wald nie gesehen. Also malst du dort weitere Beispiele, und er stimmt anders ab.', dauer: 7, p: { n: MAX } },
    { text: 'Ein großer Filter sieht mehr Umgebung, aber die Ränder verschwimmen.', dauer: 6, p: { sigma: 4 } },
  ],
  quellen: [
    { titel: 'ilastik: Pixel Classification', url: 'https://github.com/ilastik/ilastik.github.io/blob/master/documentation/pixelclassification/pixelclassification.md' },
    { titel: 'ImageJ: Trainable Weka Segmentation', url: 'https://github.com/imagej/imagej.github.io/blob/main/_pages/plugins/tws/index.md' },
    { titel: 'Breiman 2001: Random Forests', url: 'https://www.stat.berkeley.edu/~breiman/randomforest2001.pdf' },
  ],
  en: {
    titel: 'Examples, not rules',
    text: 'Instead of writing a rule you paint examples. Fixed filters turn every pixel into three numbers, its *features*: brightness, edge and texture. That makes it a point in a space. A **decision tree** cuts this space into boxes with simple questions. Many randomly different trees take a vote: this is a **random forest**.',
    formel: '*P*(cell) = [[1|*B*]] Σ *h*_b_(*f*_1_, *f*_2_, *f*_3_)',
    formelText: '*B* number of trees; *h*_b_ vote of tree *b*: 1 for cell, 0 for background; *f* features of the pixel. Above *P* = 0.5 it counts as cell',
    begriffe: [
      ['Feature', 'Response of a filter at one pixel. The size σ says how far it looks.'],
      ['Texture', 'Here: how much neighbouring pixels vary, averaged over the filter size.'],
      ['Random forest', 'Each tree learns from a random selection of the examples. The majority counts.'],
    ],
    grenze: 'This forest knows three features at one filter size, ilastik offers six at seven sizes and uses 100 trees. The cuts only fit images with the same brightness and magnification. And it names pixels, it does not count cells.',
    frage: {
      text: 'Your forest colours two touching nuclei as class nucleus without error. Yet only one object is counted. Why?',
      antworten: ['The forest has too few trees to see the border', 'It gives classes per pixel, not numbers per nucleus', 'Painted examples are missing where they touch'],
      warum: '**Classes, not numbers.** For every pixel the forest says *what* it is, not *which* nucleus it belongs to. Both areas carry the same class and are connected, so you count one. To separate them you need another step, such as a watershed, or a class of its own for the border that you paint as well.',
    },
    abb: 'Drag across the image: you paint examples, their class comes from the ground truth. Point at the mask: you see how the forest votes there.',
    regler: { n: { name: 'Painted pixels' }, b: { name: 'Trees *B*' }, sigma: { name: 'Filter size σ' }, x: { name: 'Pixel in question' } },
    aufgabe: { text: 'The bright droplets count as cells. Bring the overlap to at least 0.75.', lob: 'A few strokes on the droplets are enough. Examples help most where the forest is wrong.' },
    demo: [
      'Every painted pixel becomes a point in both plots. A single tree divides them with a few straight cuts.',
      'Many trees, each with a different selection of examples, take a vote. At the bright droplet most of them are wrong.',
      'The forest has never seen droplets. So you paint more examples there, and it votes differently.',
      'A large filter sees more of the surroundings, but the edges blur.',
    ],
  },
  szene(k, p) {
    // Ziehen auf dem Bild malt Beispiele mit einem Pinsel von 2 x 2 Pixeln, auch zwischen zwei Meldungen des Zeigers
    let letzter = null, malt = false; const pinsel = (x, y, art) => {
      const [a, b] = art === 'start' || !letzter ? [x, y] : letzter, n = Math.max(Math.abs(x - a), Math.abs(y - b), 1); letzter = [x, y]; let dazu = 0;
      for (let i = 0; i <= n; i++) for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const c = Math.round(a + (x - a) * i / n) + u, d = Math.round(b + (y - b) * i / n) + v; if (c < NX && d < NY && beispiel(d * NX + c, p.n + dazu)) dazu++; }
      malt = true; if (dazu) { if (p.n + dazu > MAX) k.setze('n', MAX - dazu); k.setze('n', p.n + dazu); } malt = false; // Ist der Regler voll, erst zurück, damit alles neu gerechnet wird
    };
    /** Schnittlinien zwischen Zelle und Grund: waagrechte und senkrechte Läufe, wie die Bäume schneiden */
    const linien = (z, f, da) => { for (const quer of [false, true]) for (let a = 1; a < G; a++) for (let b = 0, seit = -1; b <= G; b++) { const o = quer ? b * G + a : a * G + b, grenze = b < G && da[o] !== da[o - (quer ? 1 : G)]; if (grenze && seit < 0) seit = b; else if (!grenze && seit >= 0) { z.linie(quer ? [f.ecke(a, seit), f.ecke(a, b)] : [f.ecke(seit, a), f.ecke(b, a)], { farbe: 'tinte', px: 2, strich: true, saum: 'papier' }); seit = -1; } } };
    return {
      neu(p) { if (!malt && !vorfuehrung()) vergiss(p.n); },
      male(z) {
        const r = rechne(p), h = z.hoch, u = z.u, i = probe(p), xi = i % NX, yi = Math.floor(i / NX), [H, E, T] = r.F.map((f) => f.d), wert = (m) => { const f = r.F[m]; return fest(f.min + (f.d[i] + 0.5) / G * (f.max - f.min), 2); }, b = h ? 13.6 : 13.8;
        const ein = z.druck(BILD, { x: h ? 0.4 : 0.7, y: h ? 1.25 : 1.5, b, titel: sag('Bild mit gemalten Beispielen', 'Image with painted examples'), gitter: false }), gemalt = new Uint8Array(N); r.proben.forEach(([q, kl]) => { gemalt[q] = kl; }); z.marken(ein, { b: NX, h: NY, d: gemalt }, { hebung: 0.04 });
        const aus = z.leer(NX, NY, { x: h ? 0.4 : 15.5, y: h ? 17.05 : 1.5, b, titel: sag('Maske, Linie: wahrer Rand', 'Mask, line: true outline') }); z.marken(aus, r.zelle, { hebung: 0.05 }); z.schnitt(aus, WAHR, { voll: true, px: 1.6 });
        // Zwei Schnitte durch den Merkmalsraum, beide durch das gelbe Pixel. Je einiger der Wald, desto satter der Grund. Punkte nah am Schnitt sind satt, die anderen blass
        const y1 = h ? 8.6 : 9.6, schnitt = (x, m, q, stimmen) => {
          const f = z.leer(G, G, { x, y: y1, b: h ? 6.2 : 8 }), v = male(G, G, (a, c) => stimmen(a, G - 1 - c), Uint8Array), Y = r.F[m].d, Q = r.F[q].d, unten = f.y + f.h + 0.18, hoch = `↑ ${sag(...NAMEN[m])}`, weiter = `${h ? sag('hell', 'bright') : sag(...NAMEN[0])} →`, px = 13 * Math.min(1, (f.b + 0.36) / (z.textbreite(hoch, 13, 700) + z.textbreite(weiter, 13, 700) + (h ? 6 : 12) / u));
          z.toene(f, (j) => { const s = 2 * v.d[j] / p.b - 1; return [s > 0 ? 1 : 2, 0.14 + 0.3 * Math.abs(s)]; }); linien(z, f, v.d.map((s) => (2 * s > p.b ? 1 : 0)));
          for (const nah of [false, true]) for (const [j, kl] of r.proben) if ((Math.abs(Q[j] - Q[i]) <= 4) === nah) z.kreis(...f.mitte(H[j], G - 1 - Y[j]), Math.max(3.4 / u, 0.45 * f.s), { farbe: kl, rand: 'papier', px: 1, deck: nah ? 1 : 0.3 });
          z.text(hoch, f.x - 0.18, unten + 15 / u, { px, gewicht: 700 }); z.text(weiter, f.x + f.b + 0.18, unten + 15 / u, { px, gewicht: 700, an: 'rechts' }); if (!h) z.text(sag(`Schnitt bei ${NAMEN[q][0]} ${wert(q)}`, `Section at ${NAMEN[q][1].toLowerCase()} ${wert(q)}`), f.x - 0.18, unten + 33 / u, { px: 13, deck: 0.86 });
          return f.mitte(H[i], G - 1 - Y[i]);
        };
        const punkte = [schnitt(h ? 0.4 : 0.7, 2, 1, (x, y) => r.raum[(E[i] * G + y) * G + x]), schnitt(h ? 7.6 : 9.9, 1, 2, (x, y) => r.raum[(y * G + T[i]) * G + x])], zug = { farbe: 'frage', px: 2.5, saum: true };
        for (const q of punkte) { z.pfeil([ein.mitte(xi, yi)[0], ein.y + (yi + 1) * ein.s], [q[0], q[1] - 0.3], zug); z.kreis(...q, 6 / u, { farbe: 'frage', rand: 'tinte', px: 2 }); }
        // Abstimmung: eine Karte je Baum, zuerst die Stimmen für Zelle
        const ja = r.stimmen[i], spalten = h ? 6 : 10, reihen = Math.ceil(p.b / spalten), s = h ? Math.min(0.86, 5.6 / reihen) : 0.92, vx = h ? 14.4 : 19.8, vy = h ? y1 : y1 + 0.4;
        for (let q = 0; q < p.b; q++) z.rechteck(vx + (q % spalten) * s, vy + Math.floor(q / spalten) * s, s - 0.14, s - 0.14, { farbe: q < ja ? 1 : 2, hebung: 0.05 });
        const ty = vy + reihen * s + 0.75; z.text(h ? `${ja} / ${p.b}` : u < 20 ? sag(`${ja} von ${p.b} für Zelle`, `${ja} of ${p.b} for cell`) : p.b < 2 ? (ja ? sag('Der Baum stimmt für Zelle', 'The tree votes for cell') : sag('Der Baum stimmt für Grund', 'The tree votes for background')) : sag(`${ja} von ${p.b} Bäumen stimmen für Zelle`, `${ja} of ${p.b} trees vote for cell`), vx, ty, { gewicht: 700, max: 9.6 });
        const [mx, my] = aus.mitte(xi, yi); if (!h) z.pfeil([vx + 4.5 * s, vy - 0.3], [mx, my + 0.35], zug); for (const f of [ein, aus]) z.rahmen(f, xi, yi, 1, { dick: 2.5, aussen: 0.1 });
        const farben = [[1, sag('Zelle', 'Cell')], [2, sag('Grund', 'Background')]]; if (h) farben.forEach((q, j) => z.legende([q], 14.4, 18 + j * 1.1, { px: 13 })); else z.legende(farben, vx, 19, { px: 13 });
        z.zeig(ein, pinsel); z.zeig(aus, (x, y) => k.setze('x', y * NX + x));
      },
    };
  },
};
