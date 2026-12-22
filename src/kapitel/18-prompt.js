// Segmentieren per Klick: das Netz klick kodiert das Bild einmal, danach wird jeder Klick zu drei Masken mit geschätzter Güte
import { fest, klemm, komponenten, summe, vergleich, wende } from '../rechnen.js';
import { kerne } from '../bild.js';
import { entpacke, kodiere, dekodiere } from '../netz.js';
import { NETZE } from '../gewichte.js';
import { sag } from '../sprache.js';

const N = 64, NN = N * N, STUFE = ['kern', 'gruppe', 'alle'], NAME = [['Kern', 'Nucleus'], ['Gruppe', 'Group'], ['Alle', 'All']], speicher = new Map();
let merk = null;
/** Einmal je Bild: acht Kerne, drei davon berühren sich, und die 16 Merkmale je Pixel */
function einmal() {
  if (merk) return merk;
  const z = kerne({ saat: 7, struktur: 0.14, liste: [
    { x: 12, y: 13, r: 7.4, hell: 0.6 }, { x: 33, y: 28, r: 7.6, hell: 0.62 }, { x: 45.5, y: 33, r: 7.2, hell: 0.52 }, { x: 35, y: 41, r: 6.8, hell: 0.7 },
    { x: 54, y: 11, r: 6.4, hell: 0.68 }, { x: 12, y: 48, r: 7.2, hell: 0.5 }, { x: 55, y: 54, r: 6.8, hell: 0.6 }, { x: 33, y: 8, r: 5.6, hell: 0.56 }] });
  const w = entpacke(NETZE.klick); return merk = { ...z, w, gruppen: komponenten(z.maske, 8).marken, merkmale: kodiere(z.bild, w) };
}
/** Je Klick: drei Logitkarten, drei Schätzungen des Netzes und zum Vergleich die gemessene IoU. Auf dem Grund gibt es für Kern und Gruppe keine Wahrheit */
function klicke(p) {
  const x = Math.round(p.x) - 1, y = Math.round(p.y) - 1, q = y * N + x; if (speicher.has(q)) return speicher.get(q);
  const e = einmal(), { masken, guete } = dekodiere(e.merkmale, e.w, x, y), kern = e.wahr.d[q], soll = [[e.wahr, kern], [e.gruppen, e.gruppen.d[q]], [e.maske, 1]];
  const r = { x, y, kern, teile: STUFE.map((_, s) => {
    const logit = masken.d.subarray(s * NN, (s + 1) * NN), maske = { b: N, h: N, d: Uint8Array.from(logit, (v) => (v > 0 ? 1 : 0)) }, [w, nr] = soll[s];
    return { logit, maske, guete: guete[s], ...(nr ? vergleich(maske, wende(w, (v) => (v === nr ? 1 : 0), Uint8Array)) : { iou: null }) };
  }) };
  if (speicher.size > 60) speicher.delete(speicher.keys().next().value); speicher.set(q, r); return r;
}
/** Liegt der Klick auf einem der drei Kerne, die sich berühren? Sie stehen in der Liste an Stelle 2 bis 4 */
const inGruppe = (p) => { const nr = einmal().wahr.d[(Math.round(p.y) - 1) * N + Math.round(p.x) - 1]; return nr >= 2 && nr <= 4; };
const teil = (p) => klicke(p).teile[STUFE.indexOf(p.maske)];

export default {
  id: 'prompt', titel: 'Segmentieren per Klick',
  text: 'Ein Modell wie SAM liest das Bild *einmal* und merkt sich zu jeder Stelle eine Liste von Merkmalen. Dein Klick ist der *Prompt*. Ein kleiner Dekodierer verrechnet ihn mit den Merkmalen und gibt jedem Pixel einen *Logit*: Über null gehört es dazu. Ein Klick kann Verschiedenes meinen, deshalb kommen drei Masken heraus, jede mit geschätzter Güte.',
  formel: '*M_k_* = {*x* : *m_k_*(*x*) > 0}    IoU = [[*M* ∩ *W*|*M* ∪ *W*]]',
  formelText: '*m_k_*(*x*) Logit der Maske *k* = 1, 2, 3 am Pixel *x*; *W* wahre Maske; ∩ zählt gemeinsame Pixel, ∪ alle aus beiden zusammen',
  begriffe: [
    ['Prompt', 'Eingabe, die sagt, was gemeint ist: Punkt, Kasten, grobe Maske, bei SAM 3 ein Begriff.'],
    ['Logit', 'Rohwert des Netzes. Positiv heißt eher drin, negativ eher draußen.'],
    ['Geschätzte Güte', 'Die IoU, die das Netz selbst erwartet. Es kennt die Wahrheit nicht.'],
  ],
  grenze: 'Dieses Netz hat rund 37 000 Gewichte und kennt nur gerechnete Kerne. SAM von 2023 hat in der größten Fassung 641 Millionen, gelernt an Fotos statt Mikroskopbildern. Auf den Grund wurde beim Lernen nie geklickt, trotzdem kommt auch dort eine Antwort.',
  frage: {
    text: 'Du klickst mit SAM auf einen Fleck. Das Modell schätzt die IoU seiner Maske auf 0,95. Was weißt du jetzt?',
    antworten: [{ t: 'Der Fleck ist zu 95 % ein Zellkern' }, { t: 'Das Modell hält seinen Umriss für gut, mehr nicht', richtig: true }, { t: '95 % der Maske stimmen, das wurde gemessen' }],
    warum: '**Das Modell hält seinen Umriss für gut.** Der Wert ist eine Selbsteinschätzung, gemessen hat niemand. Dafür bräuchte man die wahre Maske. Und SAM sagt nicht, *was* es umrandet: Ob Kern, Blase oder Staub, macht für das Modell keinen Unterschied. Vergleiche hier geschätzt und wahr, vor allem dort, wo Kerne sich berühren.',
  },
  abb: 'Höhe ist der Logit, gekappt bei −8 und 20. Was über die Glasebene bei null ragt, ist die gewählte Maske. Rechts alle drei. Zieh die Nadel.',
  regler: [
    { id: 'x', name: 'Klick, Spalte', min: 1, max: N, schritt: 1, wert: 34 },
    { id: 'y', name: 'Klick, Zeile', min: 1, max: N, schritt: 1, wert: 29 },
    { id: 'maske', name: 'Maske', art: 'wahl', wahl: [['kern', 'Kern'], ['gruppe', 'Gruppe'], ['alle', 'Alle']], wert: 'kern' },
  ],
  werte: (p) => { const t = teil(p); return [
    { name: sag('Vom Netz geschätzt', 'Network estimate'), wert: fest(t.guete, 2) },
    { name: sag('Wahre IoU', 'True IoU'), wert: t.iou === null ? sag('kein Kern', 'no nucleus') : fest(t.iou, 2) },
    { name: sag('Pixel in der Maske', 'Pixels in the mask'), wert: fest(summe(t.maske.d), 0) },
  ]; },
  rechnung: (p) => { const t = teil(p); return [t.iou === null ? sag('Hier liegt kein Kern, also gibt es keine wahre Maske', 'There is no nucleus here, so there is no true mask') : `IoU = ${t.tp} / (${t.tp} + ${t.fp} + ${t.fn}) = ${fest(t.iou, 2)}`]; },
  aufgabe: { text: 'Nimm die Maske Kern. Finde in der Dreiergruppe einen Klick, bei dem sich das Netz um über 0,2 überschätzt.', geschafft: (p) => { if (p.maske !== 'kern' || !inGruppe(p)) return false; const t = teil(p); return t.guete - t.iou > 0.2; }, lob: 'Gefunden. Die Schätzung ist eine Meinung des Netzes, keine Messung. Auch eine hohe geschätzte Güte ersetzt keine Prüfung an einer wahren Maske.' },
  demo: [
    { text: 'Ein Klick, eine Landschaft: Was über die Glasebene ragt, gehört zur Maske. Hier ist es der ganze Kern.', dauer: 6, p: { x: 13, y: 14, maske: 'kern' } },
    { text: 'Die Nadel wandert. Das Bild wird nicht neu gelesen, nur der Dekodierer rechnet für jede Stelle noch einmal.', dauer: 7, p: { x: 34, y: 29 }, kamera: { hoehe: 30, drehung: -14 } },
    { text: 'Derselbe Klick, eine andere Deutung: Gemeint sein kann auch die Gruppe aus drei Kernen.', dauer: 6, p: { maske: 'gruppe' }, kamera: { hoehe: 30, drehung: 8 } },
    { text: 'Oder alle Kerne im Bild. Welche der drei Antworten du wolltest, weiß das Netz nicht.', dauer: 5, p: { maske: 'alle' } },
  ],
  kamera: { hoehe: 40, drehung: 0, breite: 20.8, oben: 6 },
  quellen: [
    { titel: 'Kirillov et al. 2023: Segment Anything', url: 'https://arxiv.org/abs/2304.02643' },
    { titel: 'Segment Anything: mask_decoder.py', url: 'https://github.com/facebookresearch/segment-anything/blob/main/segment_anything/modeling/mask_decoder.py' },
    { titel: 'SAM 3', url: 'https://github.com/facebookresearch/sam3' },
  ],
  en: {
    titel: 'Segmenting with a click',
    text: 'A model like SAM reads the image *once* and keeps a list of features for each position. Your click is the *prompt*. A small decoder combines it with the features and gives each pixel a *logit*: above zero means inside. One click can mean different things, so three masks come out, each with an estimated quality.',
    formelText: '*m_k_*(*x*) logit of mask *k* = 1, 2, 3 at pixel *x*; *W* true mask; ∩ counts shared pixels, ∪ all pixels from both together',
    begriffe: [
      ['Prompt', 'Input that says what is meant: point, box, rough mask, for SAM 3 also a phrase.'],
      ['Logit', 'Raw value of the network. Positive means probably inside, negative probably outside.'],
      ['Estimated quality', 'The IoU the network itself expects. It does not know the truth.'],
    ],
    grenze: 'This network has about 37,000 weights and only knows computed nuclei. SAM from 2023 has 641 million in its largest version, trained on photos rather than microscope images. During training nobody ever clicked on the background, yet you get an answer there too.',
    frage: {
      text: 'You click on a spot with SAM. The model estimates the IoU of its mask at 0.95. What do you know now?',
      antworten: ['The spot is a nucleus with 95 % certainty', 'The model thinks its outline is good, nothing more', '95 % of the mask is correct, that was measured'],
      warum: '**The model thinks its outline is good.** The value is a self-assessment, nobody has measured anything. That would take the true mask. And SAM does not say *what* it outlines: nucleus, bubble or dust makes no difference to the model. Compare estimate and truth here, above all where nuclei touch.',
    },
    abb: 'Height is the logit, capped at −8 and 20. What rises above the glass plane at zero is the chosen mask. Right: all three. Drag the needle.',
    regler: { x: { name: 'Click, column' }, y: { name: 'Click, row' }, maske: { name: 'Mask', wahl: { kern: 'Nucleus', gruppe: 'Group', alle: 'All' } } },
    aufgabe: { text: 'Take the Nucleus mask. Find a click in the group of three where the network overrates itself by over 0.2.', lob: 'Found it. The estimate is the network’s opinion, not a measurement. Even a high estimate is no substitute for a check against a true mask.' },
    demo: [
      'One click, one landscape: what rises above the glass plane belongs to the mask. Here it is the whole nucleus.',
      'The needle moves. The image is not read again, only the decoder runs anew for each position.',
      'The same click, read differently: you might also mean the group of three nuclei.',
      'Or all nuclei in the image. The network does not know which of the three answers you wanted.',
    ],
  },
  szene(k, p) {
    const { bild } = einmal(), S = 9.2, X = -5.2, Z = -1.2, TIEF = 8, HOCH = 20, M = 0.17, NULL = 0.06 + TIEF * M, F = 2.24, REIHE = 2.4, XF = 1.45, BLAU = 2;
    const relief = k.zeige(k.m.saeulen(N, N, { b: S, t: S, luecke: 0, linie: 0.8 })); relief.position.set(X, 0, Z);
    const eben = k.zeige(k.t.quader(S + 0.24, 0.04, S + 0.24, { glas: true, px: 1.5, alpha: 0.2 })); eben.position.set(X, NULL, Z);
    const hoehe = (v) => NULL + klemm(v, -TIEF, HOCH) * M, ort = (x, y, h) => { const [a, , c] = relief.ort(x, y, 0); return [a + X, h, c + Z]; };
    const nadel = k.zeige(k.f.faden([[0, 0, 0], [0, 1, 0]], { marke: 'frage', px: 4 })), kopf = k.zeige(k.f.punkte(1, { px: 17 }));
    for (const q of [nadel, kopf]) q.material.uniforms.uDunkel = { value: 0 }; // auch im Dunkeln orange, nicht weiß
    let spitze = [0, 0, 0];
    // Tafel mit den drei Antworten untereinander, daneben geschätzte und wahre IoU als Balken
    const KIPP = 0.42, tafel = k.zeige(k.t.gruppe()), bilder = STUFE.map((_, s) => { const g = k.m.tafel(F, F, { nx: N, ny: N, px: 1.2 }); g.position.set(XF, (1 - s) * REIHE, 0); tafel.add(g); return g; });
    const KB = 6.1, KH = 3 * REIHE - 0.16, karte = k.f.karte(KB, KH, (g, B, H, stil) => {
      const { teile } = klicke(p), e = B / KB, zeig = STUFE.indexOf(p.maske);
      for (let s = 0; s < 3; s++) {
        const o = s * REIHE * e, t = teile[s], an = s === zeig, links = 2.82 * e, breit = 1.72 * e, schrift = (gr, fett) => { g.font = `${fett ? 'bold ' : ''}${gr * e}px "STIX Buch", serif`; };
        if (s) { g.strokeStyle = stil.blass; g.lineWidth = 0.03 * e; g.beginPath(); g.moveTo(0, o - 0.08 * e); g.lineTo(B, o - 0.08 * e); g.stroke(); }
        if (an) { g.strokeStyle = stil.tusche; g.lineWidth = 0.14 * e; g.strokeRect(0.07 * e, o + (s ? -0.01 : 0.07) * e, B - 0.14 * e, (REIHE - (s === 1 ? 0.14 : 0.22)) * e); }
        g.fillStyle = stil.tusche; schrift(0.62, an); g.textAlign = 'left'; g.fillText(sag(...NAME[s]), 0.35 * e, o + 0.72 * e); schrift(0.5); g.textAlign = 'right'; g.fillText('IoU', B - 0.35 * e, o + 0.72 * e);
        [[1.36, sag('geschätzt', 'estimated'), t.guete], [2.0, sag('wahr', 'true'), t.iou]].forEach(([y, name, v], voll) => {
          schrift(0.56); g.textAlign = 'left'; g.fillText(name, 0.35 * e, o + y * e); g.textAlign = 'right'; g.fillText(v === null ? sag('gibt es nicht', 'none') : fest(v, 2), B - 0.35 * e, o + y * e); if (v === null) return;
          const oben = o + (y - 0.32) * e; g.lineWidth = 0.045 * e; g.strokeStyle = stil.blass; g.strokeRect(links, oben, breit, 0.28 * e);
          if (voll) g.fillRect(links, oben, breit * v, 0.28 * e); else { g.strokeStyle = stil.tusche; g.lineWidth = 0.07 * e; g.strokeRect(links, oben, breit * v, 0.28 * e); }
        });
      }
    }, { dichte: 72 }); karte.position.x = XF + F / 2 + 0.2 + KB / 2; tafel.add(karte); tafel.rotation.x = -KIPP; tafel.position.set(0, KH / 2 * Math.cos(KIPP) + 0.05, 3.2 - KH / 2 * Math.sin(KIPP));
    k.schild(sag('Klick', 'click'), () => spitze, { dx: -58, dy: -8 });
    k.schild(sag('Logit 0', 'logit 0'), [X - S / 2, NULL, Z - S / 2], { dx: 6, dy: -34 });
    k.griff('x', () => [spitze[0] + 1.1, spitze[1], spitze[2]], { richtung: [1, 0, 0], proEinheit: N / S });
    k.griff('y', () => [spitze[0], spitze[1], spitze[2] - 1], { richtung: [0, 0, 1], proEinheit: N / S });
    let stand = '';
    return {
      neu() {
        const r = klicke(p), s = `${r.x}|${r.y}|${p.maske}`; if (s === stand) return; stand = s; const t = teil(p);
        relief.setze((x, y, i) => ({ h: hoehe(t.logit[i]), grau: bild.d[i], marke: t.logit[i] > 0 ? BLAU : 0, deck: 0.78 }));
        const fuss = hoehe(t.logit[r.y * N + r.x]); spitze = ort(r.x, r.y, Math.max(fuss, NULL) + 1.9); nadel.setze([ort(r.x, r.y, fuss), spitze]); kopf.setze(0, ...spitze, { marke: 5 }); kopf.fertig();
        bilder.forEach((g, q) => { const m = r.teile[q].maske; g.marken(bild, { b: N, h: N, d: Array.from(m.d, (v, i) => (Math.hypot(i % N - r.x, (i >> 6) - r.y) < 2.2 ? 'frage' : v ? BLAU : 0)) }, { deck: 0.75, rand: false }); }); karte.neu();
      },
    };
  },
};
