// Segmentieren per Klick: das Netz klick kodiert das Bild einmal, danach wird jeder Klick zu drei Masken mit geschätzter Güte
import { fest, komponenten, summe, vergleich, wende } from '../rechnen.js';
import { kerne } from '../bild.js';
import { entpacke, kodiere, dekodiere } from '../netz.js';
import { NETZE } from '../gewichte.js';
import { sag } from '../sprache.js';

const N = 64, NN = N * N, STUFE = ['kern', 'gruppe', 'alle'], NAME = [['Kern', 'Nucleus'], ['Gruppe', 'Group'], ['Alle', 'All']], FARBE = [null, 'treffer', 'falschpositiv', 'falschnegativ', 'grund'], speicher = new Map();
let merk = null;
/** Einmal je Bild: acht Kerne, drei davon berühren sich, und die 16 Merkmale je Pixel */
function einmal() {
  if (merk) return merk;
  const z = kerne({ saat: 7, struktur: 0.14, liste: [
    { x: 12, y: 13, r: 7.4, hell: 0.6 }, { x: 33, y: 28, r: 7.6, hell: 0.62 }, { x: 45.5, y: 33, r: 7.2, hell: 0.52 }, { x: 35, y: 41, r: 6.8, hell: 0.7 },
    { x: 54, y: 11, r: 6.4, hell: 0.68 }, { x: 12, y: 48, r: 7.2, hell: 0.5 }, { x: 55, y: 54, r: 6.8, hell: 0.6 }, { x: 33, y: 8, r: 5.6, hell: 0.56 }] });
  const w = entpacke(NETZE.klick); return merk = { ...z, w, gruppen: komponenten(z.maske, 8).marken, merkmale: kodiere(z.bild, w) };
}
/** Je Klick: drei Logitkarten, drei Schätzungen des Netzes und zum Vergleich die gemessene IoU. Auf dem Grund gibt es für Kern und Gruppe keine Wahrheit. papier: je Pixel richtig, zu viel oder fehlt, siehe FARBE */
function klicke(p) {
  const x = Math.round(p.x) - 1, y = Math.round(p.y) - 1, q = y * N + x; if (speicher.has(q)) return speicher.get(q);
  const e = einmal(), { masken, guete } = dekodiere(e.merkmale, e.w, x, y), kern = e.wahr.d[q], soll = [[e.wahr, kern], [e.gruppen, e.gruppen.d[q]], [e.maske, 1]];
  const r = { x, y, kern, teile: STUFE.map((_, s) => {
    const logit = masken.d.subarray(s * NN, (s + 1) * NN), maske = { b: N, h: N, d: Uint8Array.from(logit, (v) => (v > 0 ? 1 : 0)) }, [w, nr] = soll[s];
    const papier = { b: N, h: N, d: maske.d.map((v, i) => (!nr ? 4 * v : v ? (w.d[i] === nr ? 1 : 2) : w.d[i] === nr ? 3 : 0)) };
    return { logit, maske, papier, guete: guete[s], ...(nr ? vergleich(maske, wende(w, (v) => (v === nr ? 1 : 0), Uint8Array)) : { iou: null }) };
  }) };
  if (speicher.size > 200) speicher.delete(speicher.keys().next().value); speicher.set(q, r); return r;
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
  abb: 'Logits als Papierschichten in Schritten von 4, von −20 bis 16. An der gestrichelten Null wird geschnitten. Unten alle drei Masken. Zieh die Nadel.',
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
    { text: 'Ein Klick, und jedes Pixel bekommt einen Logit. Innerhalb der gestrichelten Null wird ausgeschnitten, hier der ganze Kern.', dauer: 6, p: { x: 13, y: 14, maske: 'kern' } },
    { text: 'Die Nadel wandert. Das Bild wird nicht neu gelesen, nur der Dekodierer rechnet für jede Stelle noch einmal.', dauer: 7, p: { x: 34, y: 29 } },
    { text: 'Derselbe Klick, eine andere Deutung: Gemeint sein kann auch die Gruppe aus drei Kernen.', dauer: 6, p: { maske: 'gruppe' } },
    { text: 'Oder alle Kerne im Bild. Welche der drei Antworten du wolltest, weiß das Netz nicht.', dauer: 5, p: { maske: 'alle' } },
  ],
  quellen: [
    { titel: 'Kirillov et al. 2023: Segment Anything', url: 'https://arxiv.org/abs/2304.02643' },
    { titel: 'Segment Anything: mask\\_decoder.py', url: 'https://github.com/facebookresearch/segment-anything/blob/main/segment_anything/modeling/mask_decoder.py' },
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
    abb: 'Logits as layers of paper in steps of 4, from −20 to 16. The cut runs along the dashed zero line. Below: all three masks. Drag the pin.',
    regler: { x: { name: 'Click, column' }, y: { name: 'Click, row' }, maske: { name: 'Mask', wahl: { kern: 'Nucleus', gruppe: 'Group', alle: 'All' } } },
    aufgabe: { text: 'Take the Nucleus mask. Find a click in the group of three where the network overrates itself by over 0.2.', lob: 'Found it. The estimate is the network’s opinion, not a measurement. Even a high estimate is no substitute for a check against a true mask.' },
    demo: [
      'One click, and each pixel gets a logit. Everything inside the dashed zero line is cut out, here the whole nucleus.',
      'The pin moves. The image is not read again, only the decoder runs anew for each position.',
      'The same click, read differently: you might also mean the group of three nuclei.',
      'Or all nuclei in the image. The network does not know which of the three answers you wanted.',
    ],
  },
  szene(k, p) {
    const { bild } = einmal(), hell = Math.max(...bild.d), ton = (m) => FARBE[m], setze = (x, y) => { k.setze('x', x + 1); k.setze('y', y + 1); };
    return {
      male(z) {
        const h = z.hoch, r = klicke(p), t = teil(p), wahl = STUFE.indexOf(p.maske), name = sag(...NAME[wahl]), amKlick = `${sag('Am Klick', 'At the click')}: ${fest(t.logit[r.y * N + r.x], 1).replace('-', '−')}`, logit = { b: N, h: N, d: t.logit }, w = { px: 3 };
        const b = z.feld(N, N, { x: 0, y: 0, b: h ? 8.6 : 8.1 }).b, y1 = h ? 1.2 : 1.4, xr = (h ? 19.3 : 29.1) - b, x1 = h ? 0.7 : 0.9, x2 = h ? xr : 15 - b / 2, y3 = h ? y1 + b + 2.9 : y1;
        // Klick, Logits, Ausschnitt an der Null
        const ein = z.druck(bild, { x: x1, y: y1, b, titel: sag('Bild und Klick', 'Image and click') }), hoehen = z.schichten(logit, { x: x2, y: y1, b, von: -24, bis: 20, stufen: 11, ton: (v) => 0.08 + 0.88 * v, titel: `Logits: ${name}`, unten: amKlick }), aus = z.leer(N, N, { x: xr, y: y3, b, titel: sag('Ausgeschnitten', 'Cut out') });
        z.schnitt(hoehen, t.maske, { px: h ? 1.6 : 2 });
        z.marken(aus, t.papier, { farbe: ton, nur: 3, hebung: 0 }); z.marken(aus, t.maske, { farbe: 'papier' }); z.marken(aus, t.papier, { farbe: ton, hebung: 0 }); z.toene(aus, (i) => (t.maske.d[i] ? ['papier', 0.3 * bild.d[i] / hell] : null));
        if (!t.maske.d.includes(1)) z.text(sag('Kein Pixel über null', 'No pixel above zero'), xr + b / 2, y3 + b / 2, { px: 13, an: 'mitte', farbe: 'blass' });
        z.pfeil([ein.x + b + 0.35, y1 + b / 2], [hoehen.x - 0.35, y1 + b / 2], w); if (h) z.pfeil([xr + b - 0.8, y1 + b + 0.5], [xr + b - 0.8, y3 - 0.5], w); else z.pfeil([hoehen.x + b + 0.35, y1 + b / 2], [xr - 0.35, y1 + b / 2], w);
        // Nadel: der Kopf weicht am Rand aus, die Spitze sitzt genau auf dem Pixel
        const [nx, ny] = ein.mitte(r.x, r.y), kx = nx + (r.x > 56 ? -0.7 : 0.7), ky = ny + (r.y < 8 ? 1.1 : -1.1); z.linie([[nx, ny], [kx, ky]], { farbe: 'papier', px: 2.5, saum: true }); z.kreis(kx, ky, 0.4, { farbe: 'frage', rand: 'tinte', px: 2, hebung: 0.14 }); for (const f of [ein, hoehen]) { z.kreis(...f.mitte(r.x, r.y), 4 / z.u, { farbe: 'frage', rand: 'tinte', px: 1.5 }); z.zeig(f, setze); }
        const sorten = t.iou === null ? [['grund', sag('kein Kern, keine Wahrheit', 'no nucleus, no truth')]] : [['treffer', sag('richtig', 'correct')], ['falschpositiv', sag('zu viel', 'too much')], ['falschnegativ', sag('fehlt', 'missing')]], yl = y3 + b + 0.18 + 17 / z.u;
        if (h) { z.legende(sorten.slice(0, 2), xr - 0.1, yl, { px: 13 }); z.legende(sorten.slice(2), xr - 0.1, yl + 1, { px: 13 }); } else {
          const xl = xr + b + 0.18 - sorten.reduce((q, [, u]) => q + z.textbreite(u, 13) + 37 / z.u, -18 / z.u), frei = x2 + z.textbreite(amKlick, 13.5) + 0.8 < xl; z.legende(sorten, xl, yl + (frei ? 0 : 18 / z.u), { px: 13 });
        }
        // Alle drei Antworten: Maske, geschätzte und wahre IoU auf derselben Skala von 0 bis 1
        const m = z.feld(N, N, { x: 0, y: 0, b: h ? 3.4 : 5.4 }).b, bk = h ? 8.8 : 9.2, hk = Math.max(m + 0.5, h ? 0 : 86 / z.u), eng = hk * z.u < 95, ym = (hk - m) / 2, luecke = h ? 0.25 : (28.56 - 3 * bk) / 2, y2 = h ? 23.6 - 3 * hk - 2 * luecke : Math.min(19.4 - hk, y1 + b + 4.2);
        z.text(h ? sag('Drei Antworten', 'Three answers') : sag('Drei Antworten auf einen Klick', 'Three answers to one click'), x1 - 0.18, y2 - 0.35, { gewicht: 700 });
        r.teile.forEach((q, i) => {
          const x = x1 - 0.18 + (h ? 0 : i * (bk + luecke)), y = y2 + (h ? i * (hk + luecke) : 0), l = x + m + 0.65, br = bk - m - (eng ? 1.1 : 0.9), schmal = !h && br * z.u < 84, px = schmal || h ? 12 : 13, zl = (px + 3) / z.u;
          z.rechteck(x, y, bk, hk); z.marken({ x: x + 0.25, y: y + ym, s: m / N }, q.papier, { farbe: ton, hebung: 0 }); z.rechteck(x + 0.25, y + ym, m, m, { farbe: null, hebung: 0, rand: 'linie', px: 1 });
          z.text(sag(...NAME[i]), l, y + (eng ? 16 : 20) / z.u, { px: 15, farbe: 'tinte', gewicht: 700 }); const oben = y + (eng ? 18 : 28) / z.u, zh = Math.min((y + hk - 0.15 - oben) / 2, 44 / z.u), dick = (eng ? 5 : 7) / z.u;
          // Balken unter Name und Zahl. In schmalen Karten steht die Zahl rechts neben dem Balken, sonst wäre die Schrift zu klein
          [[sag('geschätzt', 'estimated'), q.guete, 'blass'], [sag('wahr', 'true'), q.iou, 'tinte']].forEach(([u, v, c], j) => {
            const o = oben + j * zh, yz = o + zl + (schmal && v !== null ? 13 / z.u : 0), lang = schmal ? br - 30 / z.u : br, yb = schmal ? yz - dick - 1.5 / z.u : yz + (eng ? 3 : 4) / z.u;
            z.text(u, l, o + zl, { px, farbe: 'tinte', max: schmal ? 0 : br - 27 / z.u }); z.text(v === null ? sag('keine', 'none') : fest(v, 2), l + br, yz, { px, an: 'rechts', farbe: 'tinte', gewicht: 700 }); if (v === null) return;
            z.rechteck(l, yb, lang, dick, { farbe: 'karton', hebung: 0 }); z.rechteck(l, yb, lang * v, dick, { farbe: c, hebung: 0 });
          });
          if (i === wahl) z.rahmen({ x, y, s: 1 }, (bk - 1) / 2, (hk - 1) / 2, bk, { m: hk }); z.zeigFrei(x, y, bk, hk, () => k.setze('maske', STUFE[i]));
        });
      },
    };
  },
};
