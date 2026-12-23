// Die Wahl: eine Karte aus Bilderzahl und Schwierigkeit, gefärbt nach dem schnellsten Verfahren. Dazu die Zeiten für den eigenen Fall und was eine Stichprobe beweist
import { klemm, fest, male } from '../rechnen.js';
import { sag } from '../sprache.js';

// Annahmen für das Rechenbeispiel, keine Messwerte. Zeiten in Minuten
const ZELLEN = 50, KLICK = 10 / 60, KORREKTUR = 15 / 60, BLICK = 1, LEICHT = 0.03;
/** fest: einmalige Einrichtung; schwer: Anteil der schwierigen Zellen, die das Verfahren falsch macht; marke: Farbe, schrift: Farbe der Schrift darauf */
const WEGE = [
  { name: ['Klicken', 'Clicking'], fest: 10, marke: 5, schrift: 'tinte' },
  { name: ['Regel', 'Rule'], fest: 30, schwer: 0.8, marke: 4, schrift: 'tinte' },
  { name: ['Zellmodell', 'Cell model'], fest: 60, schwer: 0.25, marke: 6, schrift: 'papier' },
  { name: ['Nachlernen', 'Fine-tuning'], fest: 170, schwer: 0.1, marke: 7, schrift: 'tinte' }, // 60 Einrichtung, 200 Zellen zu 15 s, 60 Lernen
];
/** Minuten je Bild: jede Zelle anklicken oder das Ergebnis ansehen und falsche Zellen verbessern. s: Anteil schwieriger Zellen 0 bis 1 */
const jeBild = (w, s) => (w.schwer === undefined ? ZELLEN * KLICK : BLICK + ZELLEN * KORREKTUR * (LEICHT * (1 - s) + w.schwer * s));
const zeit = (w, n, s) => w.fest + n * jeBild(w, s);
const beste = (n, s) => WEGE.reduce((a, b) => (zeit(b, n, s) < zeit(a, n, s) ? b : a));
/** Regler n läuft im Exponenten, die Zahl der Bilder ist ganz und bekommt höchstens zwei Stellen */
const bilder = (p) => Math.round(Number((10 ** p.n).toPrecision(2))), wieviel = (p) => Math.round(p.m);
/** Größte Fehlerrate, bei der m zufällige Bilder noch mit 5 % Wahrscheinlichkeit alle fehlerfrei sind */
const grenze = (m) => 1 - 0.05 ** (1 / m);
const karten = {};
/** Sieger für jede Reglerstellung: eine Zeile je Prozent (oben 100), sp Spalten je Schritt der Bilderzahl. Nummer 1 bis 4 wie in WEGE */
const karte = (sp) => (karten[sp] ??= male(61 * sp, 101, (x, y) => WEGE.indexOf(beste(bilder({ n: Math.floor(x / sp) * 0.05 }), (100 - y) / 100)) + 1, Uint8Array));
const dauer = (t) => (t < 90 ? `${fest(t, 0)} min` : `${fest(t / 60, t < 6000 ? 1 : 0)} h`);

export default {
  id: 'wahl', titel: 'Was nehme ich?',
  text: 'Kein Verfahren ist überall das beste. Nimm das einfachste, dessen Fehler du kennst und verträgst. Wenige Bilder klickst du an, viele einfache erledigt eine Regel, bei schwierigen hilft ein Zellmodell, bei vielen schwierigen lohnt das Nachlernen. Prüfe danach zufällig gezogene Bilder. Netze können still irren: glatte Masken, wo keine Zelle ist.',
  formel: '*T* = *T*_0_ + *n* · *t*     *p*_max_ = 1 − 0,05^1/*m*^ ≈ 3 / *m*',
  formelText: '*T*_0_ Einrichtung, *t* Zeit je Bild, *n* Bilder; *p*_max_ höchste Fehlerrate, die zu *m* fehlerfreien Stichproben passt (95 % Sicherheit)',
  begriffe: [
    ['Stiller Fehler', 'Falsch, aber glatt und plausibel. Auch das Netz selbst warnt nicht verlässlich davor.'],
    ['Nachlernen', 'Ein fertiges Modell lernt mit wenigen eigenen Zellen weiter, englisch fine-tuning.'],
    ['Wiederholbarkeit', 'Modell, Version und Einstellungen notieren. Updates ändern Voreinstellungen.'],
  ],
  grenze: 'Das alles sind Annahmen: 50 Zellen je Bild, 10 s je Klick, 15 s je Korrektur, 1 min je Durchsicht, Einrichtung 10 bis 170 min. Falsch sind 3 % der einfachen, 10 bis 80 % der schwierigen Zellen. Und 30 Bilder aus einer Schale sind keine 30 unabhängigen.',
  frage: {
    text: 'Du willst zu 95 % sicher sein, dass unter 1 % deiner Bilder falsch sind. Wie viele prüfst du, alle ohne Fehler?',
    antworten: [{ t: '100, denn 1 % ist eines von 100' }, { t: 'Rund 300', richtig: true }, { t: '30, ab da greift die Statistik' }],
    warum: '**Rund 300.** Wäre genau 1 % der Bilder falsch, fändest du unter 100 zufälligen in 37 von 100 Fällen trotzdem keinen Fehler: 0,99^100^ = 0,37. Erst bei 299 Bildern sinkt diese Wahrscheinlichkeit unter 5 %. Die Faustregel 3 / *m* liefert dasselbe im Kopf. Sie gilt nur für zufällig gezogene, unabhängige Bilder.',
  },
  abb: 'Die Karte zeigt das schnellste Verfahren je Fall. Zieh den gelben Punkt zu deinem. Dazu alle vier Zeiten und was die Stichprobe noch zulässt.',
  regler: [
    { id: 'n', name: 'Zahl der Bilder *n*', min: 0, max: 3, schritt: 0.05, wert: 2, format: (v) => fest(bilder({ n: v }), 0) },
    { id: 's', name: 'Schwierige Zellen', min: 0, max: 100, schritt: 1, wert: 40, einheit: '%' },
    { id: 'm', name: 'Fehlerfrei geprüft *m*', min: 5, max: 500, schritt: 1, wert: 30, log: true },
  ],
  werte: (p) => { const n = bilder(p), w = beste(n, p.s / 100); return [
    { name: sag('Am schnellsten', 'Quickest'), wert: sag(...w.name) },
    { name: sag('Arbeitszeit', 'Working time'), wert: dauer(zeit(w, n, p.s / 100)) },
    { name: sag('Fehlerrate unter', 'Error rate below'), wert: `${fest(100 * grenze(wieviel(p)), 1)} %` },
  ]; },
  rechnung: (p) => { const n = bilder(p), s = p.s / 100, w = beste(n, s), m = wieviel(p); return [
    `${sag(...w.name)}: ${w.fest} min + ${fest(n, 0)} · ${fest(jeBild(w, s), 2)} min = ${dauer(zeit(w, n, s))}`,
    `*p*_max_ = 1 − ${sag('0,05', '0.05')}^1/${m}^ = ${fest(100 * grenze(m), 1)} %, ${sag('Faustregel', 'rule of thumb')} 3/${m} = ${fest(300 / m, 1)} %`,
  ]; },
  aufgabe: { text: 'Finde einen Fall, in dem Nachlernen gewinnt, und prüfe so viel, dass die Fehlerrate unter 2 % liegt.', geschafft: (p) => beste(bilder(p), p.s / 100) === WEGE[3] && grenze(wieviel(p)) < 0.02, lob: 'Viele und schwierige Bilder tragen die Einrichtung. Und ab 149 fehlerfreien Stichproben liegt die Fehlerrate mit 95 % Sicherheit unter 2 %.' },
  demo: [
    { text: 'Drei Bilder: Anklicken geht am schnellsten. Jede Einrichtung würde länger dauern als die Arbeit selbst.', dauer: 6, p: { n: 0.5, s: 40, m: 30 } },
    { text: 'Mehr Bilder verteilen die Einrichtung. Sind sie einfach, gewinnt die Regel mit Schwelle und Wasserscheide.', dauer: 7, p: { n: 1.5, s: 4 } },
    { text: 'Mit der Schwierigkeit wächst die Zeit für Korrekturen. Erst gewinnt das Zellmodell, dann das Nachlernen.', dauer: 7, p: { n: 2.4, s: 85 } },
    { text: 'Dann die Stichprobe: Kein Fehler in 30 Bildern lässt noch bis zu 9,5 % falsche zu. Für unter 1 % brauchst du 299.', dauer: 7, p: { m: 300 } },
  ],
  quellen: [
    { titel: 'Pachitariu & Stringer 2022: Cellpose 2.0', url: 'https://www.nature.com/articles/s41592-022-01663-4' },
    { titel: 'Bungert et al. 2023: Understanding Silent Failures', url: 'https://arxiv.org/abs/2307.14729' },
    { titel: 'PyTorch: Reproducibility', url: 'https://github.com/pytorch/pytorch/blob/main/docs/source/notes/randomness.md' },
  ],
  en: {
    titel: 'What should I use?',
    text: 'No method is best everywhere. Take the simplest one whose errors you know and can live with. A few images you can click by hand, a rule handles many easy ones, a cell model helps with hard ones, and fine-tuning pays off when there are many of those. Then check images drawn at random. Networks can fail silently: smooth masks where there is no cell.',
    formel: '*T* = *T*_0_ + *n* · *t*     *p*_max_ = 1 − 0.05^1/*m*^ ≈ 3 / *m*',
    formelText: '*T*_0_ setup, *t* time per image, *n* images; *p*_max_ highest error rate compatible with *m* error-free samples (95 % confidence)',
    begriffe: [
      ['Silent failure', 'Wrong, but smooth and plausible. The network itself gives no reliable warning either.'],
      ['Fine-tuning', 'A pretrained model continues training on a few cells of your own.'],
      ['Reproducibility', 'Record model, version and settings. Updates change the defaults.'],
    ],
    grenze: 'These are all assumptions: 50 cells per image, 10 s per click, 15 s per correction, 1 min per inspection, 10 to 170 min setup. 3 % of the easy and 10 to 80 % of the hard cells come out wrong. And 30 images from one dish are not 30 independent ones.',
    frage: {
      text: 'You want to be 95 % sure that under 1 % of your images are wrong. How many must you check, all without error?',
      antworten: ['100, because 1 % is one in 100', 'About 300', '30, that is where statistics kicks in'],
      warum: '**About 300.** If exactly 1 % of the images were wrong, you would still find no error among 100 random ones in 37 out of 100 cases: 0.99^100^ = 0.37. Only at 299 images does this probability drop below 5 %. The rule of thumb 3 / *m* gets you there in your head. It holds only for independent images drawn at random.',
    },
    abb: 'The map shows the quickest method for each case. Drag the yellow dot to yours. Plus all four times and what the sample still allows.',
    regler: { n: { name: 'Number of images *n*' }, s: { name: 'Hard cells' }, m: { name: 'Checked, no error *m*' } },
    aufgabe: { text: 'Find a case in which fine-tuning wins, and check enough images to get the error rate below 2 %.', lob: 'With many hard images the setup pays off. And from 149 error-free samples on, the error rate is below 2 % with 95 % confidence.' },
    demo: [
      'Three images: clicking is quickest. Any setup would take longer than the work itself.',
      'More images spread the setup. If they are easy, the rule with threshold and watershed wins.',
      'The harder the images, the more time goes into corrections. First the cell model wins, then fine-tuning.',
      'Then the sample: no error in 30 images still allows up to 9.5 % wrong ones. To get below 1 % you need 299.',
    ],
  },
  szene(k, p) {
    return {
      male(z) {
        const h = z.hoch, u = z.u, n = bilder(p), s = p.s / 100, m = wieviel(p), sieger = beste(n, s), eng = !h && u < 22, sp = h ? 3 : 2, plan = karte(sp);
        // Karte: jede mögliche Reglerstellung ist eine Zelle, ihr Papier das schnellste Verfahren
        const x0 = h ? 0.4 : 0.6, y0 = 1.4, b0 = h ? 19.2 : eng ? 18.4 : 20.4, l = 46 / u, fs = (b0 - l - 0.5) / plan.b, f = { x: x0 + l, y: y0 + 0.4, s: fs, nx: plan.b, ny: plan.h, b: plan.b * fs, h: plan.h * fs }, unten = f.y + f.h, h0 = unten + 43 / u - y0;
        z.rechteck(x0, y0, b0, h0); z.text(sag('Das schnellste Verfahren', 'The quickest method'), x0, y0 - 7 / u, { gewicht: 700 });
        z.marken(f, plan, { farbe: (i) => WEGE[i - 1].marke, hebung: 0, rand: 'papier', px: 1.4 }); // ohne Schatten: über so große Flächen kostet er 20 ms
        const X = (lg) => f.x + (lg / 0.05 + 0.5) * sp * fs, Y = (a) => f.y + (100 * (1 - a) + 0.5) * fs, px = X(Math.round(p.n / 0.05) * 0.05), py = Y(s);
        for (const lg of [0, 1, 2, 3]) { z.linie([[X(lg), unten], [X(lg), unten + 5 / u]], { farbe: 'tinte', px: 1.5 }); z.text(fest(10 ** lg, 0), Math.min(X(lg), x0 + b0 - 20 / u), unten + 18 / u, { px: 12.5, an: 'mitte', farbe: 'blass' }); }
        for (const a of [0, 0.5, 1]) z.text(`${100 * a} %`, f.x - 5 / u, klemm(Y(a) + 4.5 / u, f.y + 10 / u, unten), { px: 12.5, an: 'rechts', farbe: 'blass' });
        z.text(sag('Zahl der Bilder', 'Number of images'), f.x + f.b, unten + 36 / u, { px: 13, an: 'rechts', farbe: 'tinte' }); z.text(sag('↑ schwierige Zellen', '↑ hard cells'), x0 + 9 / u, unten + 36 / u, { px: 13, farbe: 'tinte' });
        z.linie([[f.x, py], [px, py], [px, unten]], { farbe: 'frage', px: 3, saum: true });
        const gr = h ? 15 : eng ? 13 : 18; for (const [i, lg, a] of [[0, 0.47, 0.62], [1, 0.95, 0.11], [2, 1.46, 0.72], [3, 2.5, 0.72]]) { // hinter den Namen setzt die gelbe Linie aus
          const w = WEGE[i], t = sag(...w.name), breit = z.textbreite(t, gr, 700) + 4 / u, y = Y(a); z.rechteck(X(lg) - breit / 2, y - gr * 0.55 / u, breit, gr * 1.1 / u, { farbe: w.marke, hebung: 0 }); z.text(t, X(lg), y + gr * 0.35 / u, { px: gr, an: 'mitte', gewicht: 700, farbe: w.schrift });
        }
        z.kreis(px, py, 10 / u, { farbe: 'frage', rand: 'tinte', px: 2.5, hebung: 0.08 });
        z.zeig(f, (a, c) => { k.setze('n', Math.floor(a / sp) * 0.05); k.setze('s', 100 - c); });
        // Der eigene Fall: Einrichtung und Arbeit an den Bildern, alle Balken im selben Maßstab
        const bx = h ? 0.4 : eng ? 19.8 : 21.8, by = h ? y0 + h0 + 1.3 : y0, bb = h ? 9.3 : 29.5 - bx, bh = h ? 23.6 - by : 9, lang = Math.max(...WEGE.map((w) => zeit(w, n, s))), sch = eng ? 12 : 14, zh = (bh - 28 / u) / 4, xb = bx + 10 / u, voll = bb - 20 / u;
        z.rechteck(bx, by, bb, bh); z.text(sag(`Arbeitszeit, ${fest(n, 0)} ${n === 1 ? 'Bild' : 'Bilder'}`, `Working time, ${fest(n, 0)} ${n === 1 ? 'image' : 'images'}`), bx, by - 7 / u, { gewicht: 700, max: bb });
        WEGE.forEach((w, i) => {
          const y = by + 3 / u + i * zh, yb = y + (sch + 6) / u, dick = zh - (sch + 13) / u, t = zeit(w, n, s), a = w.fest / lang * voll, c = t / lang * voll, g = w === sieger ? 700 : 0;
          z.text(sag(...w.name), xb, y + (sch + 2) / u, { px: sch, farbe: 'tinte', gewicht: g }); z.text(dauer(t), xb + voll, y + (sch + 2) / u, { px: sch, an: 'rechts', farbe: 'tinte', gewicht: g });
          z.rechteck(xb, yb, c, dick, { farbe: w.marke, hebung: 0 }); z.rechteck(xb, yb, a, dick, { farbe: 'linie', hebung: 0 });
          if (w === sieger) z.rahmen({ x: bx, y, s: 1 }, bb / 2 - 0.5, zh / 2 - 0.5, bb, { m: zh });
        });
        z.legende([['linie', sag('Einrichtung', 'setup')]], xb, by + bh - 7 / u, { px: 12.5, farbe: 'tinte' });
        // Stichprobe: welche Fehlerraten nach m fehlerfreien Bildern noch möglich sind. Beide Achsen logarithmisch
        const cx = h ? 10.3 : bx, cy = h ? by : by + bh + 1.2, cb = bb, ch = (h ? 23.6 : eng ? 19.5 : y0 + h0) - cy, lg = Math.log10, rate = 100 * grenze(m);
        const d = z.diagramm({ x: cx, y: cy, b: cb, h: ch, titel: sag('Mögliche Fehlerrate', 'Possible error rate'), wx: [5, 500], wy: [lg(0.4), lg(60)], log: true, mx: [[10, '10'], [100, '100'], [500, '500']], my: [[0, '1 %'], [1, '10 %']], nx: sag('fehlerfrei geprüft *m*', 'checked, no error *m*') });
        const kurve = (v) => lg(100 * grenze(v)); d.flaeche(kurve); d.kurve(kurve, { px: 2.6 }); d.innen(() => z.linie([[d.X(m), d.u], [d.X(m), d.Y(lg(rate))], [d.l, d.Y(lg(rate))]], { farbe: 'frage', px: 3, saum: true }));
        d.punkt(m, lg(rate), { r: 9 });
        const wort = sag(`bis ${fest(rate, 1)} %`, `up to ${fest(rate, 1)} %`), halb = z.textbreite(wort, 13, 600) / 2 + 8 / u; z.schild(wort, Math.min(d.X(m) + halb + 11 / u, d.r + 6 / u - halb), Math.max(d.Y(lg(rate)) - 26 / u, cy + 15 / u), { farbe: 'frage', px: 13 });
        z.zeigFrei(d.l, cy, d.r - d.l, ch, (x) => k.setze('m', 5 * 100 ** klemm((x - d.l) / (d.r - d.l), 0, 1)));
      },
    };
  },
};
