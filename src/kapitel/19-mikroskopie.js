// Modelle für Zellen: ein Netz mit Lerngröße. Jede Maske steht so hoch, wie sie stimmt (IoU), eine Glasebene ist die Schwelle
import { male, instanzen, klemm, fest } from '../rechnen.js';
import { kerne } from '../bild.js';
import { entpacke, unet, lies, parameter } from '../netz.js';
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
/** Masken in den Pixeln der Aufnahme und die Paare aus Vorhersage und Wahrheit, beste IoU zuerst */
function rechne(p) {
  const d = Math.round(p.d);
  return merke(netze, `${d}|${p.ein}`, () => {
    const { n, bild, wahr } = probe(d), sicht = p.ein === 'gross' ? bringe(bild, M) : bild, m = segmentiere(sicht), s = m.b;
    const marken = s === n ? m : male(n, n, (x, y) => m.d[Math.min(s - 1, Math.floor((y + 0.5) * s / n)) * s + Math.min(s - 1, Math.floor((x + 0.5) * s / n))], Uint8Array);
    const { treffer: paare, gefunden, wahr: alle } = instanzen(marken, wahr, 1e-6); return { n, bild, wahr, sicht, marken, paare, gefunden, alle };
  });
}
const zaehle = (p) => { const r = rechne(p), tp = r.paare.filter((q) => q.iou >= p.tau).length, fp = r.gefunden - tp, fn = r.alle - tp; return { tp, fp, fn, ap: tp / (tp + fp + fn), f1: 2 * tp / (2 * tp + fp + fn) }; };
/** Der Kern, um den der Ring liegt: hinten rechts im Bild, dort verdeckt der Ring wenig */
const eigen = (p) => { const { n, kerne: l } = probe(Math.round(p.d)), weit = (k) => Math.hypot(k.x / n - 0.7, k.y / n - 0.35); return l.reduce((a, b) => (weit(b) < weit(a) ? b : a)); };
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
  abb: 'Links das Bild für das Netz, der Ring ist seine Lerngröße. Rechts steht jede Maske so hoch, wie sie stimmt (IoU). Was die Glasebene überragt, trifft.',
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
    { text: 'Dasselbe Bild, auf Lerngröße gebracht. Die Masken steigen durch die Ebene, am Netz hat sich nichts geändert.', dauer: 7, p: { ein: 'gross' }, kamera: { hoehe: 28, drehung: 10 } },
    { text: 'Eine strenge Schwelle verlangt genaue Ränder. Eine Maske darunter zählt doppelt: als Fehlalarm und als übersehener Kern.', dauer: 7, p: { tau: 0.92 } },
    { text: 'Bei 5 px reicht auch das nicht. Was die Aufnahme nie enthielt, holt kein Vergrößern zurück.', dauer: 6, p: { d: 5, tau: 0.5 } },
  ],
  kamera: { hoehe: 34, drehung: -5, breite: 20, oben: 4.6 },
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
    abb: 'Left: the network’s input, the ring is its training size. Right: each mask stands as high as its IoU. What rises above the glass is a match.',
    regler: { ein: { name: 'Image size', wahl: { roh: 'original', gross: 'rescaled' } }, d: { name: 'Nucleus diameter' }, tau: { name: 'IoU threshold τ' } },
    aufgabe: { text: 'Nuclei of 8 px or less: reach AP ≥ 0.7 with a threshold of at least 0.6.', lob: 'The same network, but now the input fits what it has learned. In Cellpose you set this with the diameter parameter.' },
    demo: [
      'Twelve nuclei, only 7 px wide on average. The network lays one mask over several neighbours, about half are lost.',
      'The same image, rescaled to training size. The masks rise through the plane, nothing in the network has changed.',
      'A strict threshold demands exact outlines. A mask below it counts twice: as a false alarm and as a missed nucleus.',
      'At 5 px even that is not enough. Enlarging cannot bring back what was never recorded.',
    ],
    quellen: ['Cellpose: models and training sizes', 'Segment Anything for Microscopy 2 (preprint 2026)', 'Archit & Pape 2026: Foundation models for cell instance segmentation'],
  },
  szene(k, p) {
    const S = 8.1, H = 3, XB = -5.45, XR = 4.75, Z = -1.95, ZR = 3.05, KL = 0.74, NK = 26;
    const tafeln = new Map(), reliefs = new Map();
    /** Tafel und Relief gibt es je Pixelzahl einmal, gezeigt wird immer nur eines */
    const hole = (karte, n, bau) => { if (!karte.has(n)) karte.set(n, k.zeige(bau(n))); for (const [m, g] of karte) g.visible = m === n; return karte.get(n); };
    const tafel = (n) => hole(tafeln, n, () => { const g = k.m.tafel(S, S, { nx: n, ny: n, dicke: 0.12 }); g.rotation.x = -Math.PI / 2; g.position.set(XB, 0.08, Z); return g; });
    const relief = (n) => hole(reliefs, n, () => { const g = k.m.saeulen(n, n, { b: S, t: S, luecke: 0 }); g.position.set(XR, 0, Z); return g; });
    const ring = k.zeige(k.t.ring(1, 0.055, { px: 1.6 })), ebene = k.zeige(k.t.quader(S + 0.5, 0.05, S + 0.5, { glas: true, px: 1.8, alpha: 0.26 })); ebene.position.set(XR, 1, Z);
    k.zeige(k.t.striche([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const x = XR + u * (S / 2 + 0.25), z = Z + v * (S / 2 + 0.25); return [[x, 0, z], [x, H, z]]; }), { px: 1.4 }));
    const leer = Array.from({ length: 2200 }, () => [[0, -9, 0], [0, -9, 0]]), umriss = k.zeige(k.t.striche(leer, { px: 1.9, hand: 0 })), fehlt = k.zeige(k.t.striche(leer, { px: 4, hand: 0 }));
    const probefaden = k.f.faden([[0, 0, 0], [0, 0, 1]], { marke: 'falschnegativ' }); fehlt.material.uniforms.uTusche = { value: probefaden.material.uniforms.uHell.value }; probefaden.geometry.dispose(); probefaden.material.dispose(); fehlt.renderOrder = 7; // deckend in der Farbe der Marke; ein leuchtender Faden würde im Dunkeln auf dem Grün weiß
    const reihe = k.zeige(k.m.saeulen(NK, 1, { b: NK * KL, t: KL, luecke: 0.12 })); reihe.position.z = ZR;
    k.schild(sag('Bild für das Netz', 'Image for the network'), [XB - S / 2 + 1.6, 0.2, Z - S / 2], { dx: 0, dy: -30, handy: false });
    k.schild(sag('Lerngröße 14 px', 'Training size 14 px'), () => [ring.position.x + ring.scale.x * 0.72, 0.3, ring.position.z - ring.scale.x * 0.72], { dx: 2, dy: -44 });
    const st = k.schild('', () => [XR + S / 2 - 1.2, p.tau * H, Z - S / 2 - 0.25], { dx: 0, dy: -44 });
    k.schild('IoU 1', [XR + S / 2 + 0.25, H, Z + S / 2 + 0.25], { dx: 14, dy: -18, klein: true, handy: false });
    const wahrer = k.schild(sag('wahrer Umriss', 'true outline'), () => lage?.zeig || [XR, 0, Z], { dx: -40, dy: -62, handy: false });
    let summe = 0; const zahlen = k.schild('', () => [(summe / 2 - NK / 2) * KL, 0.05, ZR + KL / 2], { dy: k.handy ? 27 : 14, linie: false });
    k.griff('tau', () => [XR - S / 2 - 0.25, p.tau * H, Z + S / 2 + 0.25], { richtung: [0, 1, 0], proEinheit: 1 / H });
    let n = 0, ist = null, ziel = null, lage = null, ruhe = true;
    /** Umrisse der wahren Kerne folgen den Kanten der Pixel und liegen auf dem Relief */
    const kanten = () => {
      const { wahr } = lage.r, F = S / n, alle = [], blau = [], w = (x, y) => (x < 0 || y < 0 || x >= n || y >= n ? 0 : wahr.d[y * n + x]), h = (x, y) => (x < 0 || y < 0 || x >= n || y >= n ? 0 : ist[y * n + x]);
      const zieh = (a, b, x0, y0, x1, y1, ho) => { if (a === b) return; const s = [[XR - S / 2 + x0 * F, ho + 0.03, Z - S / 2 + y0 * F], [XR - S / 2 + x1 * F, ho + 0.03, Z - S / 2 + y1 * F]]; (lage.uebersehen.has(a) || lage.uebersehen.has(b) ? blau : alle).push(s); };
      for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) { if (y < n) zieh(w(x - 1, y), w(x, y), x, y, x, y + 1, Math.max(h(x - 1, y), h(x, y))); if (x < n) zieh(w(x, y - 1), w(x, y), x, y, x + 1, y, Math.max(h(x, y - 1), h(x, y))); }
      umriss.setze(alle); fehlt.setze(blau);
      let best = 1e9; lage.zeig = null; for (const [a] of alle) { const v = a[2] + 0.8 * Math.abs(a[0] - XR + 1.6); if (a[1] > 0.4 && v < best) { best = v; lage.zeig = a; } } wahrer.sichtbar = !!lage.zeig;
    };
    const male3 = () => {
      const { r, trifft, uebersehen } = lage;
      relief(n).setze((x, y, i) => { const m = r.marken.d[i], w = r.wahr.d[i]; return m ? { h: ist[i], marke: trifft.has(m) ? 'treffer' : 'falschpositiv', deck: 0.92 } : uebersehen.has(w) ? { h: ist[i], marke: 'falschnegativ', deck: 0.55 } : { weg: true }; }); // der leere Grund bleibt Papier
      kanten();
    };
    return {
      neu(q, id) {
        const r = rechne(p), gut = r.paare.filter((e) => e.iou >= p.tau), trifft = new Set(gut.map((e) => e.p)), da = new Set(gut.map((e) => e.w)), uebersehen = new Set(Array.from({ length: r.alle }, (_, i) => i + 1).filter((w) => !da.has(w)));
        lage = { r, trifft, uebersehen }; const hoch = new Map(r.paare.map((e) => [e.p, e.iou * H])), neuZiel = Float32Array.from(r.marken.d, (m, i) => (m ? hoch.get(m) ?? 0.08 : r.wahr.d[i] ? 0.08 : 0.03));
        if (n !== r.n || !ist) { const alt = ist, m = n; n = r.n; ist = alt ? Float32Array.from(neuZiel, (_, i) => { const x = i % n, y = (i - x) / n; return alt[Math.floor((y + 0.5) * m / n) * m + Math.floor((x + 0.5) * m / n)]; }) : Float32Array.from(neuZiel); }
        ziel = neuZiel; ruhe = id === null; if (id === null) ist.set(ziel);
        const t = tafel(r.sicht.b); t.grau(r.sicht); const e = r.sicht.b / S, mk = eigen(p), f = r.sicht.b / r.n, [rx, ry] = t.ort((mk.x + 0.5) * f - 0.5, (mk.y + 0.5) * f - 0.5);
        ring.position.set(XB + rx, 0.24, Z - ry); ring.scale.set(LERN / 2 / e, 1, LERN / 2 / e); ebene.position.y = p.tau * H;
        const z = zaehle(p); summe = z.tp + z.fp + z.fn;
        zahlen.text = `${z.tp} ${sag('Treffer', z.tp === 1 ? 'match' : 'matches')}, ${z.fp} ${sag(z.fp === 1 ? 'Fehlalarm' : 'Fehlalarme', z.fp === 1 ? 'false alarm' : 'false alarms')}, ${z.fn} ${sag('übersehen', 'missed')}`; st.text = `${sag('Schwelle', 'Threshold')} τ = ${fest(p.tau, 2)}`;
        reihe.setze((x) => (x < summe ? { h: 0.5, marke: x < z.tp ? 'treffer' : x < z.tp + z.fp ? 'falschpositiv' : 'falschnegativ', deck: 0.92 } : { weg: true }));
        male3();
      },
      bild(t, dt) {
        if (ruhe || !dt) return; const f = 1 - Math.exp(-dt * 6); let rest = 0;
        for (let i = 0; i < ist.length; i++) { const u = ziel[i] - ist[i]; rest = Math.max(rest, Math.abs(u)); ist[i] += u * f; }
        if (rest < 0.01) { ist.set(ziel); ruhe = true; } male3();
      },
    };
  },
};
