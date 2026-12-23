// Modelle für Zellen: ein Netz mit Lerngröße. Oben Bild und Masken, darunter jede Maske als Balken so hoch wie ihre IoU, die Schwelle schneidet durch
import { male, instanzen, klemm, fest } from '../rechnen.js';
import { kerne } from '../bild.js';
import { entpacke, unet, lies } from '../netz.js';
import { NETZE } from '../gewichte.js';
import { sag } from '../sprache.js';

const LERN = 14, M = 64; // mittlerer Durchmesser der Lernkerne (lernen/daten.mjs: Radius 5,2 bis 8,6) und Seite des Bildes, in dem die Kerne so groß sind
let muster, gewicht; const bilder = new Map(), netze = new Map();
const merke = (karte, s, f) => { if (!karte.has(s)) { if (karte.size > 60) karte.delete(karte.keys().next().value); karte.set(s, f()); } return karte.get(s); };
/** Immer dieselben zwölf Kerne; d Pixel Durchmesser im Mittel, also ein Bild mit mehr oder weniger Pixeln */
function probe(d) {
  return merke(bilder, d, () => {
    muster ||= kerne({ saat: 9, n: 12, r: 6.6, paare: 4, rauschen: 0 }).kerne;
    const n = Math.round(M * d / LERN), f = n / M, g = LERN / (2 * muster.reduce((s, k) => s + k.r, 0) / muster.length);
    return { ...kerne({ b: n, h: n, saat: 9, rauschen: 0.04, liste: muster.map((k) => ({ ...k, x: (k.x + 0.5) * f - 0.5, y: (k.y + 0.5) * f - 0.5, r: k.r * f * g, partner: null })) }), n };
  });
}
/** Bild auf m x m Pixel bringen: beim Verkleinern mitteln, beim Vergrößern linear dazwischen */
function bringe(bild, m) {
  const n = bild.b, f = n / m, q = Math.max(1, Math.ceil(f)), an = (u, v) => { const a = Math.floor(u), b = Math.floor(v), c = Math.min(a + 1, n - 1), e = Math.min(b + 1, n - 1), s = u - a, t = v - b, d = bild.d; return (d[b * n + a] * (1 - s) + d[b * n + c] * s) * (1 - t) + (d[e * n + a] * (1 - s) + d[e * n + c] * s) * t; };
  return male(m, m, (x, y) => { let s = 0; for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) s += an(klemm((x + (i + 0.5) / q) * f - 0.5, 0, n - 1), klemm((y + (j + 0.5) / q) * f - 0.5, 0, n - 1)); return s / (q * q); });
}
/** Netz auf ein quadratisches Bild anwenden; die Seite wird auf ein Vielfaches von 4 aufgefüllt */
function segmentiere(bild) {
  const n = bild.b, b = Math.ceil(n / 4) * 4, voll = b === n ? bild : male(b, b, (x, y) => bild.d[Math.min(y, n - 1) * n + Math.min(x, n - 1)]), m = lies(unet(voll, gewicht ||= entpacke(NETZE.skip)).aus).marken;
  return male(n, n, (x, y) => m.d[y * b + x], Uint8Array);
}
/** Umgebendes Rechteck je Marke: Map marke → [x0, y0, x1, y1] */
function kaesten({ b, d }) { const aus = new Map(); d.forEach((m, i) => { if (!m) return; const x = i % b, y = (i - x) / b, q = aus.get(m); if (!q) aus.set(m, [x, y, x + 1, y + 1]); else { q[0] = Math.min(q[0], x); q[2] = Math.max(q[2], x + 1); q[3] = y + 1; } }); return aus; }
/** Masken in den Pixeln der Aufnahme (marken) und des Netzbildes (netzmarken). balken: jede Maske mit ihrem Kern w (0 = keiner) und ihrer IoU, beste zuerst */
function rechne(p) {
  const d = Math.round(p.d);
  return merke(netze, `${d}|${p.ein}`, () => {
    const { n, bild, wahr } = probe(d), sicht = p.ein === 'gross' ? bringe(bild, M) : bild, m = segmentiere(sicht), s = m.b;
    const marken = s === n ? m : male(n, n, (x, y) => m.d[Math.min(s - 1, Math.floor((y + 0.5) * s / n)) * s + Math.min(s - 1, Math.floor((x + 0.5) * s / n))], Uint8Array);
    const { treffer: paare, gefunden, wahr: alle } = instanzen(marken, wahr, 1e-6), um = kaesten(marken), kern = kaesten(wahr);
    const balken = [...paare, ...[...um.keys()].filter((q) => !paare.some((e) => e.p === q)).map((q) => ({ p: q, w: 0, iou: 0 }))], groesste = Math.max(...[...um.values(), ...kern.values()].map(([a, c, e, f]) => Math.max(e - a, f - c)));
    return { n, wahr, sicht, marken, netzmarken: m, paare, balken, gefunden, alle, um, kern, groesste };
  });
}
const zaehle = (p) => { const r = rechne(p), tp = r.paare.filter((q) => q.iou >= p.tau).length, fp = r.gefunden - tp, fn = r.alle - tp; return { tp, fp, fn, ap: tp / (tp + fp + fn), f1: 2 * tp / (2 * tp + fp + fn) }; };
/** IoU mit zwei Stellen, abgerundet: 0,928 ist bei τ = 0,93 kein Treffer und darf nicht wie 0,93 aussehen */
const genau = (iou) => fest(Math.floor(iou * 100 + 1e-9) / 100, 2);
const imNetz = (p) => (p.ein === 'gross' ? LERN : Math.round(p.d));

export default {
  id: 'mikroskopie', titel: 'Modelle für Zellen',
  text: 'SAM und DINO haben vor allem Fotos gesehen, kaum Zellen. Zellmodelle übernehmen einen solchen Kodierer und lernen mit sehr vielen Zellen weiter. In einem Vergleich von 2026 lagen sie auf Lichtmikroskopie vor SAM 3. Auch sie haben eine *Lerngröße*. Gezählt wird je Zelle: Deckt eine Maske die wahre Form gut genug, ist sie ein Treffer, sonst ein Fehlalarm.',
  formel: '*AP*_τ_ = [[*TP*|*TP* + *FP* + *FN*]]',
  formelText: '*TP* Treffer, *FP* Fehlalarme, *FN* Übersehene. Ein Treffer ist ein Paar, dessen IoU mindestens τ beträgt. Die AP aus COCO ist etwas anderes',
  begriffe: [
    ['Cellpose-SAM', 'Kodierer von SAM, sagt je Pixel die Richtung zur Zellmitte voraus. Juni 2026 neu trainiert.'],
    ['µSAM', 'Behält die Klicks von SAM, findet Zellen auch allein. Seit November 2026 auf Basis von SAM 2.'],
    ['CellSAM', 'Ein Detektor zeichnet Kästen um die Zellen, SAM macht aus jedem Kasten eine Maske.'],
  ],
  grenze: 'Das Netz hier hat rund 30 000 Gewichte, kennt nur gerechnete Kerne um 14 px und ist keines der genannten Modelle. Cellpose-SAM lernte an 7,5 bis 120 px, im Mittel 30. Was im Training fehlt, bleibt auch dort unsicher. Stand Dezember 2026.',
  frage: {
    text: 'Ein Netz zeichnet jeden Rand ein Pixel zu weit. Kern A hat Radius 10, Kern B Radius 2. Was zählt bei τ = 0,5?',
    antworten: [{ t: 'A ist ein Treffer, B zählt als zwei Fehler', richtig: true }, { t: 'Beide sind Treffer, der Fehler ist ja gleich klein' }, { t: 'Beide sind Fehler, kein Rand stimmt genau' }],
    warum: '**A trifft, B nicht.** Die IoU ist hier wahre durch vorhergesagte Fläche: bei A 10² / 11² = 0,83, bei B nur 2² / 3² = 0,44. B zählt als Fehlalarm und zugleich als übersehen. Derselbe Randfehler wiegt bei kleinen Zellen viel schwerer. AP-Werte sagen deshalb wenig, solange Zellgröße und Schwelle fehlen.',
  },
  abb: 'Links das Bild für das Netz, rechts seine Masken. Unten jede Maske als Balken: Was über die Linie reicht, trifft. Zieh die Linie, tippe auf Kerne.',
  regler: [
    { id: 'ein', name: 'Bildgröße', art: 'wahl', wahl: [['roh', 'original'], ['gross', 'angepasst']], wert: 'roh' },
    { id: 'd', name: 'Kerndurchmesser', min: 5, max: 20, schritt: 1, wert: 7, einheit: 'px' },
    { id: 'tau', name: 'IoU-Schwelle τ', min: 0.3, max: 0.95, schritt: 0.01, wert: 0.5, stellen: 2 },
  ],
  werte: (p) => { const z = zaehle(p); return [
    { name: sag('Kerne getroffen', 'Nuclei matched'), wert: `${z.tp} / ${z.tp + z.fn}` },
    { name: 'AP', wert: fest(z.ap, 2) },
    { name: sag('Größe im Netzbild', 'Size in net input'), wert: `${imNetz(p)} px` },
  ]; },
  rechnung: (p) => { const { tp, fp, fn, ap, f1 } = zaehle(p); return [
    `*AP* = ${tp} / (${tp} + ${fp} + ${fn}) = ${fest(ap, 2)}`,
    `${sag('Dieselben Masken als F1:', 'The same masks as F1:')} 2 · ${tp} / (2 · ${tp} + ${fp} + ${fn}) = ${fest(f1, 2)}`,
  ]; },
  aufgabe: { text: 'Kerne mit höchstens 8 px: Erreiche AP ≥ 0,7 bei einer Schwelle von mindestens 0,6.', geschafft: (p) => p.d <= 8 && p.tau >= 0.6 && zaehle(p).ap >= 0.7, lob: 'Dasselbe Netz, nur passt die Eingabe jetzt zu dem, was es gelernt hat. Bei Cellpose stellst du das mit dem Parameter diameter ein.' },
  demo: [
    { text: 'Zwölf Kerne, im Mittel nur 7 px breit. Das Netz legt eine Maske über mehrere Nachbarn, etwa die Hälfte geht verloren.', dauer: 7, p: { ein: 'roh', d: 7, tau: 0.5 } },
    { text: 'Dasselbe Bild, auf Lerngröße gebracht. Aus 7 Masken werden 11, alle über der Linie. Am Netz hat sich nichts geändert.', dauer: 7, p: { ein: 'gross' } },
    { text: 'Eine strenge Schwelle verlangt genaue Ränder. Eine Maske darunter zählt doppelt: als Fehlalarm und als übersehener Kern.', dauer: 7, p: { tau: 0.92 } },
    { text: 'Bei 5 px reicht auch das nicht. Was die Aufnahme nie enthielt, holt kein Vergrößern zurück.', dauer: 6, p: { d: 5, tau: 0.5 } },
  ],
  quellen: [
    { titel: 'Cellpose: Modelle und Lerngrößen', url: 'https://github.com/MouseLand/cellpose/blob/main/docs/models.rst' },
    { titel: 'Segment Anything for Microscopy 2 (Vorabdruck 2026)', url: 'https://www.biorxiv.org/content/10.64898/2026.11.12.766082v1' },
    { titel: 'Archit & Pape 2026: Foundation models for cell instance segmentation', url: 'https://arxiv.org/abs/2603.17845' },
  ],
  en: {
    titel: 'Models for cells',
    text: 'SAM and DINO have mostly seen photographs, hardly any cells. Cell models adopt such an encoder and continue training on a great many cells. In a 2026 comparison on light microscopy they were ahead of SAM 3. They too have a *training size*. Scoring is per cell: if a mask covers the true shape well enough, it is a match, otherwise a false alarm.',
    formelText: '*TP* matches, *FP* false alarms, *FN* missed cells. A match is a pair whose IoU is at least τ. The AP used by COCO is a different measure',
    begriffe: [
      ['Cellpose-SAM', 'Encoder from SAM, predicts for each pixel the direction to the cell centre. Retrained in June 2026.'],
      ['µSAM', 'Keeps the clicks of SAM, also finds cells on its own. Based on SAM 2 since November 2026.'],
      ['CellSAM', 'A detector draws boxes around the cells, SAM turns each box into a mask.'],
    ],
    grenze: 'The network here has about 30,000 weights, knows only computed nuclei of about 14 px and is none of the models named. Cellpose-SAM was trained on 7.5 to 120 px, 30 on average. Whatever was missing in training stays uncertain there too. As of December 2026.',
    frage: {
      text: 'A network draws every outline one pixel too far out. Nucleus A has radius 10, B has radius 2. What counts at τ = 0.5?',
      antworten: ['A is a match, B counts as two errors', 'Both are matches, the error is just as small', 'Both are errors, neither outline is exact'],
      warum: '**A matches, B does not.** Here IoU is the true area over the predicted area: 10² / 11² = 0.83 for A, but only 2² / 3² = 0.44 for B. B counts as a false alarm and as missed at the same time. The same outline error weighs far more in small cells. So AP values say little without cell size and threshold.',
    },
    abb: 'Left the network’s input, right its masks. Below, each mask as a bar: above the line it is a match. Drag the line, tap on nuclei.',
    regler: { ein: { name: 'Image size', wahl: { roh: 'original', gross: 'rescaled' } }, d: { name: 'Nucleus diameter' }, tau: { name: 'IoU threshold τ' } },
    aufgabe: { text: 'Nuclei of 8 px or less: reach AP ≥ 0.7 with a threshold of at least 0.6.', lob: 'The same network, but now the input fits what it has learned. In Cellpose you set this with the diameter parameter.' },
    demo: [
      'Twelve nuclei, only 7 px wide on average. The network lays one mask over several neighbours, about half are lost.',
      'The same image, rescaled to training size. The 7 masks become 11, all above the line. The network has not changed.',
      'A strict threshold demands exact outlines. A mask below it counts twice: as a false alarm and as a missed nucleus.',
      'At 5 px even that is not enough. Enlarging cannot bring back what was never recorded.',
    ],
    quellen: ['Cellpose: models and training sizes', 'Segment Anything for Microscopy 2 (preprint 2026)', 'Archit & Pape 2026: Foundation models for cell instance segmentation'],
  },
  szene(k, p) {
    let zeigt = 8; // Kern, auf den man zeigt. Am Anfang einer, dessen Maske knapp unter der Schwelle liegt
    /** Kern an der Stelle (u, v) mit 0 bis 1 über das Bild, sonst der nächste */
    const waehle = (u, v) => { const { n, kerne: l } = probe(Math.round(p.d)); let weit = Infinity; l.forEach((q, i) => { const w = Math.hypot(q.x / n - u, q.y / n - v) - q.r / n; if (w < weit) { weit = w; zeigt = i + 1; } }); };
    /** Das Netz braucht je Kerndurchmesser rund 0,1 s. In Ruhepausen werden die nächstgelegenen vorgerechnet, dann läuft der Regler flüssig */
    let pause = 0; const vorrat = () => { clearTimeout(pause); const { ein } = p, fehlen = Array.from({ length: 16 }, (_, i) => i + 5).filter((d) => !netze.has(`${d}|${ein}`)).sort((a, b) => Math.abs(a - p.d) - Math.abs(b - p.d)); if (fehlen.length) pause = setTimeout(() => { rechne({ ein, d: fehlen[0] }); vorrat(); }, 250); };
    return {
      male(z) {
        const r = rechne(p), { tp, fp, fn, ap } = zaehle(p), h = z.hoch, trifft = (e) => e.iou >= p.tau, da = new Set(r.paare.filter(trifft).map((e) => e.w)), gut = new Set(r.paare.filter(trifft).map((e) => e.p)), weg = [...r.kern.keys()].filter((w) => !da.has(w)).sort((a, b) => a - b), ton = (m) => (gut.has(m) ? 'treffer' : 'falschpositiv');
        // Oben: was das Netz bekommt und wo es schneidet, daneben die Masken gegen die Wahrheit
        const xe = h ? 10.4 : 12.8, klein = !h && z.u < 20, platz = h ? 9.15 : Math.min(10.5, 12.3 - 42 / z.u), e = z.u * z.dpr, m = r.sicht.b, b = Math.min(Math.round((platz - 0.4) * e / m), Math.floor(platz * e / m)) * m / e; // ganze Bildschirmpunkte je Pixel, möglichst gleich groß bei jeder Pixelzahl
        const ein = z.druck(r.sicht, { x: h ? 0.5 : 0.8, y: 1.4, b, gitter: false, titel: `${klein ? sag('Netzbild', 'Net input') : sag('Bild für das Netz', 'Network input')}, ${r.sicht.b} × ${r.sicht.b}`, unten: klein || h ? sag(`Ring: Lerngröße ${LERN} px`, `Ring: training size ${LERN} px`) : sag(`Gelber Ring: Lerngröße ${LERN} px`, `Yellow ring: training size ${LERN} px`) });
        z.schnitt(ein, r.netzmarken, { px: 1.8 }); const kern = probe(Math.round(p.d)).kerne[zeigt - 1], ring = LERN / 2 * ein.s, um1 = (v) => klemm((v + 0.5) / r.n * ein.b, ring, ein.b - ring); // der Ring bleibt im Bild
        for (const [rand, px] of [['tinte', 6], ['frage', 3.5]]) z.kreis(ein.x + um1(kern.x), ein.y + um1(kern.y), ring, { farbe: null, rand, px });
        const blatt = z.leer(m, m, { x: xe, y: 1.4, b, titel: sag('Masken des Netzes', 'Masks of the network'), unten: klein ? sag('Linie: wahrer Umriss', 'Line: true outline') : sag('Dünne Linie: wahrer Umriss', 'Thin line: true outline') }), aus = { x: blatt.x, y: blatt.y, s: blatt.b / r.n };
        z.marken(aus, r.marken, { farbe: ton }); for (const w of weg) z.marken(aus, r.wahr, { nur: w, farbe: 'falschnegativ', hebung: 0 }); z.schnitt(aus, r.wahr, { voll: true, px: 1.3 }); for (const e of r.balken) if (!trifft(e)) z.schnitt(aus, r.marken, { nur: e.p, voll: true, farbe: 'falschpositiv', px: 3 });
        if (!h) z.pfeil([ein.x + b + 0.35, 6.4], [aus.x - 0.35, 6.4], { px: 3 });
        const paar = r.balken.findIndex((e) => e.w === zeigt), um = [r.kern.get(zeigt), paar >= 0 && r.um.get(r.balken[paar].p)].filter(Boolean), x0 = Math.min(...um.map((q) => q[0])), y0 = Math.min(...um.map((q) => q[1])), x1 = Math.max(...um.map((q) => q[2])), y1 = Math.max(...um.map((q) => q[3]));
        z.rahmen(aus, (x0 + x1 - 1) / 2, (y0 + y1 - 1) / 2, x1 - x0, { m: y1 - y0, aussen: 0.14 });
        // Zählung nach der Formel
        const zahl = [['treffer', tp, sag('Treffer', tp === 1 ? 'match' : 'matches')], ['falschpositiv', fp, sag(fp === 1 ? 'Fehlalarm' : 'Fehlalarme', fp === 1 ? 'false alarm' : 'false alarms')], ['falschnegativ', fn, sag('übersehen', 'missed')]];
        if (h) z.legende(zahl.map(([c, n, t]) => [c, `${n} ${t}`]), 0.5, 12.65);
        else {
          const eng = z.u < 22; zahl.forEach(([c, n, t], i) => { const y = eng ? 2.3 + i * 2.5 : 2.4 + i * 1.7, q = 0.8; z.rechteck(24, y - q, q, q, { farbe: c, hebung: 0.05 }); const w = z.text(String(n), 25.2, y, { px: 21, gewicht: 700 }); z.text(t, eng ? 25.2 : 25.5 + w, eng ? y + 15 / z.u : y, { px: eng ? 13 : 15, max: 4.3 }); }); // am liegenden Handy steht das Wort unter der Zahl
          z.text(`*AP* = [[${tp}|${tp} + ${fp} + ${fn}]]`, 24, eng ? 10 : 8.9, { px: 20, gewicht: 600, max: 5.4 }); z.text(`= ${fest(ap, 2)}`, 24 + z.textbreite('*AP* ', 20, 600), eng ? 11.9 : 10.8, { px: 20, gewicht: 700, max: 3.6 });
        }
        // Unten: jede Maske als Balken über ihrem ausgeschnittenen Stück, quer daneben die Kerne ohne Treffer. Alle Stücke im selben Maßstab
        const bx = h ? 0.32 : 0.62, by = h ? 14.1 : 14, bb = h ? 19.36 : 22.8, bh = h ? 9.4 : 5.6, fuss = h ? 1.9 : 1.75; z.rechteck(bx, by, bb, bh);
        const d = z.diagramm({ x: bx + 0.04, y: by + 0.04, b: bb - 0.08, h: bh - fuss, titel: sag('IoU jeder Maske, beste zuerst', 'IoU of each mask, best first'), wx: [0, 14.1], my: [[0, '0'], [0.5, sag('0,5', '0.5')], [1, '1']], hebung: 0 }), fach = d.X(1) - d.X(0), breit = fach * z.u > 36, sp = Math.min(fach * 0.9, fuss - 0.3) / r.groesste, yf = by + bh - fuss / 2;
        const stueck = (x, y, [a, c, e, f], m, w, c1) => { const o = { x: x - (a + e) / 2 * sp, y: y - (c + f) / 2 * sp, s: sp }; if (m) z.marken(o, r.marken, { nur: m, farbe: c1, hebung: 0 }); else z.marken(o, r.wahr, { nur: w, farbe: c1, hebung: 0 }); if (m && w) z.schnitt(o, r.wahr, { nur: w, voll: true, px: 1.2 }); };
        r.balken.forEach((e, i) => { z.rechteck(d.X(i + 0.12), d.Y(e.iou), fach * 0.76, Math.max(d.Y(0) - d.Y(e.iou), 2 / z.u), { farbe: ton(e.p), hebung: 0 }); if (breit) z.text(genau(e.iou), d.X(i + 0.5), d.Y(0) - 6 / z.u, { px: 13, an: 'mitte', gewicht: 700, farbe: trifft(e) ? 'tinte' : 'papier', max: fach * 0.72 }); stueck(d.X(i + 0.5), yf, r.um.get(e.p), e.p, e.w, ton(e.p)); });
        // Die gezeigte Zelle noch einmal: ihr Balken und, wenn sie verfehlt ist, ihr Platz bei den übersehenen
        const kasten = (x, y, u, v) => z.rahmen({ x, y, s: 1 }, u / 2 - 0.5, v / 2 - 0.5, u, { m: v });
        if (paar >= 0) { const q = r.balken[paar], yo = d.Y(q.iou); kasten(d.X(paar) + 0.05, yo - 0.08, fach - 0.1, by + bh - 0.1 - yo + 0.08); if (!breit) z.text(`IoU ${genau(q.iou)}`, bx + bb, by - 7 / z.u, { an: 'rechts', farbe: 'frage', gewicht: 700 }); } // in schmalen Balken ist kein Platz für Zahlen
        if (!h) {
          const kx = 23.9, fb = 5.6 / 3, fh = bh / 4, fehlt = weg.indexOf(zeigt), ort = (i) => [kx + i % 3 * fb, by + Math.floor(i / 3) * fh]; z.rechteck(kx, by, 5.6, bh); z.text(klein ? sag('Ohne Treffer', 'No match') : sag('Kerne ohne Treffer', 'Nuclei, no match'), kx, by - 7 / z.u, { gewicht: 700, max: 5.6 }); if (!fn) z.text(sag('keiner', 'none'), kx + 2.8, by + bh / 2, { an: 'mitte', farbe: 'blass' });
          weg.forEach((w, i) => { const [x, y] = ort(i); stueck(x + fb / 2, y + fh / 2, r.kern.get(w), 0, w, 'falschnegativ'); }); if (fehlt >= 0) { const [x, y] = ort(fehlt); kasten(x + 0.1, y + 0.1, fb - 0.2, fh - 0.2); }
          z.zeigFrei(kx, by, 5.6, bh, (x, y) => { zeigt = weg[klemm(Math.floor((y - by) / fh), 0, 3) * 3 + klemm(Math.floor((x - kx) / fb), 0, 2)] || zeigt; });
        }
        d.waagrecht(p.tau); const gx = d.X(13.4), gy = d.Y(p.tau); const tx = `τ = ${fest(p.tau, 2)}`, tb = z.textbreite(tx, 13, 700) + 8 / z.u, ty = gy + (p.tau > 0.7 ? 27 : -19) / z.u; z.rechteck(d.r - tb + 4 / z.u, ty - 11 / z.u, tb, 14 / z.u, { hebung: 0 }); z.text(tx, d.r, ty, { px: 13, an: 'rechts', farbe: 'tinte', gewicht: 700 }); k.griff('tau', gx, gy, { richtung: 'y', proEinheit: 1 / (d.Y(1) - d.Y(0)) });
        for (const f of [ein, blatt]) z.zeig(f, (x, y) => waehle((x + 0.5) / f.nx, (y + 0.5) / f.ny));
        z.zeigFrei(d.l, by, d.X(12) - d.l, bh, (x) => { zeigt = r.balken[klemm(Math.floor((x - d.l) / fach), 0, r.balken.length - 1)].w || zeigt; }); vorrat();
      },
    };
  },
};
