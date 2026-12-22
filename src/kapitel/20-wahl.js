// Die Wahl: Arbeitszeit als Landschaft über Bilderzahl und Schwierigkeit, gefärbt nach dem schnellsten Verfahren. Daneben, was eine Stichprobe beweist
import { klemm, fest, zahl } from '../rechnen.js';
import { sag } from '../sprache.js';

// Annahmen für das Rechenbeispiel, keine Messwerte. Zeiten in Minuten
const ZELLEN = 50, KLICK = 10 / 60, KORREKTUR = 15 / 60, BLICK = 1, LEICHT = 0.03;
/** fest: einmalige Einrichtung; schwer: Anteil der schwierigen Zellen, die das Verfahren falsch macht; marke: Farbe */
const WEGE = [
  { name: ['Klicken', 'Clicking'], fest: 10, marke: 6 },
  { name: ['Regel', 'Rule'], fest: 30, schwer: 0.8, marke: 8 },
  { name: ['Zellmodell', 'Cell model'], fest: 60, schwer: 0.25, marke: 3 },
  { name: ['Nachlernen', 'Fine-tuning'], fest: 170, schwer: 0.1, marke: 7 }, // 60 Einrichtung, 200 Zellen zu 15 s, 60 Lernen
];
/** Minuten je Bild: jede Zelle anklicken oder das Ergebnis ansehen und falsche Zellen verbessern. s: Anteil schwieriger Zellen 0 bis 1 */
const jeBild = (w, s) => (w.schwer === undefined ? ZELLEN * KLICK : BLICK + ZELLEN * KORREKTUR * (LEICHT * (1 - s) + w.schwer * s));
const zeit = (w, n, s) => w.fest + n * jeBild(w, s);
const beste = (n, s) => WEGE.reduce((a, b) => (zeit(b, n, s) < zeit(a, n, s) ? b : a));
/** Regler n läuft im Exponenten, die Zahl der Bilder ist ganz und bekommt höchstens zwei Stellen */
const bilder = (p) => Math.round(Number((10 ** p.n).toPrecision(2))), wieviel = (p) => Math.round(p.m);
/** Größte Fehlerrate, bei der m zufällige Bilder noch mit 5 % Wahrscheinlichkeit alle fehlerfrei sind */
const grenze = (m) => 1 - 0.05 ** (1 / m);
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
  abb: 'Höhe ist Arbeitszeit, Farbe das schnellste Verfahren. Am Schnitt alle vier für deinen Fall. Rechts 1000 Bilder: farbig, was falsch sein kann.',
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
    { text: 'Mehr Bilder verteilen die Einrichtung. Sind sie einfach, gewinnt die Regel mit Schwelle und Wasserscheide.', dauer: 7, p: { n: 1.5, s: 4 }, kamera: { drehung: 10 } },
    { text: 'Mit der Schwierigkeit wächst die Zeit für Korrekturen. Erst gewinnt das Zellmodell, dann das Nachlernen.', dauer: 7, p: { n: 2.4, s: 85 }, kamera: { hoehe: 26, drehung: -14 } },
    { text: 'Dann die Stichprobe: Kein Fehler in 30 Bildern lässt noch bis zu 9,5 % falsche zu. Für unter 1 % brauchst du 299.', dauer: 7, p: { m: 300 } },
  ],
  kamera: { hoehe: 34, drehung: -5, breite: 20, oben: 6.6 },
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
    abb: 'Height is working time, colour the quickest method. At the cut: all four for your case. Right: 1000 images, coloured those that may be wrong.',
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
    const NX = 48, NY = 26, B = 12.2, T = 7.6, XL = -2.75, Z = -1.95, HD = 1.62, hoch = (t) => (Math.log10(t) - 1) * HD, xn = (lg) => XL + (lg / 3 - 0.5) * B, zs = (s) => Z + (0.5 - s) * T;
    // Landschaft: das Minimum der vier Flächen, Farbe des Siegers. Mitte einer Säule zählt
    const land = k.zeige(k.m.saeulen(NX, NY, { b: B, t: T, luecke: 0 })); land.position.set(XL, 0, Z);
    const lgs = (x) => (x + 0.5) / NX * 3, ss = (y) => 1 - (y + 0.5) / NY;
    // Rückwand mit Zeitmarken, vorn und links die Achsen
    const LINIEN = [[60, ['1 Stunde', '1 hour']], [480, ['1 Arbeitstag', '1 working day']], [2400, ['1 Arbeitswoche', '1 working week']]], HW = 4.75;
    const wand = k.zeige(k.f.karte(B, HW, (g, W, H, stil) => {
      g.font = `italic ${W / 23}px "STIX Buch", serif`; g.textBaseline = 'bottom'; g.setLineDash([W / 90, W / 90]); g.lineWidth = W / 500;
      for (const [t, name] of LINIEN) { const y = H - hoch(t) / HW * H; g.strokeStyle = stil.blass; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.fillStyle = stil.tusche; g.fillText(sag(...name), W / 60, y - 3); }
    })); wand.position.set(XL, HW / 2, Z - T / 2 - 0.12);
    const vorn = k.zeige(k.f.karte(B, 0.95, (g, W, H, stil) => {
      g.font = `${H * 0.6}px "STIX Buch", serif`; g.textBaseline = 'middle'; g.fillStyle = stil.tusche;
      [0, 1, 2, 3].forEach((q) => { const x = W * q / 3; g.textAlign = q === 0 ? 'left' : q === 3 ? 'right' : 'center'; g.fillText(q === 3 ? `${fest(1000, 0)} ${sag('Bilder', 'images')}` : fest(10 ** q, 0), x + (q === 0 ? H * 0.2 : q === 3 ? -H * 0.2 : 0), H * 0.55); g.fillRect(klemm(x, 2, W - 5), 0, 3, H * 0.18); });
    })); vorn.rotation.x = -Math.PI / 2; vorn.position.set(XL, 0.09, Z + T / 2 + 0.55);
    const seite = k.zeige(k.f.karte(T, 0.95, (g, W, H, stil) => { g.font = `${H * 0.6}px "STIX Buch", serif`; g.textBaseline = 'middle'; g.fillStyle = stil.tusche; g.fillText(sag('einfach', 'easy'), H * 0.25, H * 0.52); g.textAlign = 'right'; g.fillText(sag('schwierig', 'hard'), W - H * 0.25, H * 0.52); }));
    seite.rotation.set(-Math.PI / 2, 0, Math.PI / 2); seite.position.set(XL - B / 2 - 0.55, 0.09, Z);
    // Eigener Fall: Hier ist die Landschaft aufgeschnitten, auf der Schnittfläche die Zeiten aller vier Verfahren, orange die Nadel
    // Deckende Striche statt leuchtender Fäden, sonst werden sie im Dunkeln vor den hellen Flächen weiß. Dunkler Saum, damit kein Faden auf seiner eigenen Farbe verschwindet
    const farbe = (marke) => { const q = k.f.faden([[0, 0, 0], [0, 0, 1]], { marke }), c = q.material.uniforms.uHell.value; q.geometry.dispose(); q.material.dispose(); return c; };
    const linie = (n, px, c, folge) => { const q = k.zeige(k.t.strich(Array.from({ length: n + 1 }, (_, i) => [i, 0, 0]), { px, hand: 0 })); q.material.uniforms.uTusche = { value: c }; q.renderOrder = folge; return q; };
    const N = 60, saum = WEGE.map((_, i) => linie(N, 5.4, new k.THREE.Color('#12141b'), 7 + 2 * i)), faeden = WEGE.map((w, i) => linie(N, 3.2, farbe(w.marke), 8 + 2 * i)), nadelsaum = linie(1, 7, new k.THREE.Color('#12141b'), 16), nadel = linie(1, 4.5, farbe('frage'), 17);
    const reihe = () => klemm(Math.floor((1 - p.s / 100) * NY), 0, NY - 1), schnitt = () => Z + ((reihe() + 1) / NY - 0.5) * T + 0.03;
    // Stichprobe: Stapel der geprüften Bilder und 1000 ungeprüfte, gefärbt ist die höchste noch mögliche Zahl falscher
    const BX = 25, BY = 40, XF = 6.95, FB = 5.1, FT = 6.5, ZF = 0.0, feld = k.zeige(k.m.saeulen(BX, BY, { b: FB, t: FT, luecke: 0.14 })); feld.position.set(XF, 0, ZF);
    const rang = Array.from({ length: BX * BY }, (_, i) => i); for (let i = rang.length - 1; i > 0; i--) { const j = Math.floor(k.zufall() * (i + 1)); [rang[i], rang[j]] = [rang[j], rang[i]]; }
    const BLATT = 0.0068, ZS = -4.75, SB = 2, stapel = k.zeige(k.t.quader(SB, 1, SB, { px: 1.6 })), foto = k.zeige(k.m.tafel(SB - 0.14, SB - 0.14, { nx: 48, ny: 48, rahmen: false, dicke: 0 })), lagen = k.zeige(k.t.striche(Array.from({ length: 100 }, () => [[0, -9, 0], [0, -9, 0]]), { px: 0.9, alpha: 0.6 }));
    foto.grau(k.B.kerne({ b: 48, h: 48, n: 7, r: 6, paare: 2, saat: 4 }).bild); foto.rotation.x = -Math.PI / 2;
    // Namen liegen wie auf einer Landkarte im Gebiet
    for (const [i, lg, s] of [[0, 0.45, 0.62], [1, 1.12, 0.07], [2, 1.42, 0.72], [3, 2.55, 0.8]]) k.schild(sag(...WEGE[i].name), () => [xn(lg), zs(s) < schnitt() ? hoch(zeit(WEGE[i], 10 ** lg, s)) : 0.05, zs(s)], { dy: 0, linie: false });
    const text = k.schild('', [XF, 0.02, ZF + FT / 2], { dy: 13, linie: false, handy: false }), geprueft = k.schild('', () => [XF + SB / 2 - 0.2, p.m * BLATT, ZS - SB / 2 + 0.3], { dx: 6, dy: -34, handy: false });
    let spitze = 1; k.griff('n', () => [xn(Math.log10(bilder(p))), Math.min(spitze, 4.2), schnitt()], { richtung: [1, 0, 0], proEinheit: 3 / B });
    k.griff('s', () => [XL + B / 2 + 0.45, 0.1, zs(p.s / 100)], { richtung: [0, 0, -1], proEinheit: 100 / T });
    k.griff('m', () => [XF - SB / 2, p.m * BLATT + 0.05, ZS + SB / 2], { richtung: [0, 1, 0], proEinheit: 1 / BLATT });
    return {
      neu(q, id) {
        const n = bilder(p), s = p.s / 100, lg = Math.log10(n), m = wieviel(p);
        if (id !== 'm') {
          const ix = klemm(Math.floor(lg / 3 * NX), 0, NX - 1), iy = reihe(), z = schnitt();
          land.setze((x, y) => { const a = 10 ** lgs(x), b = ss(y), w = beste(a, b); return { h: y > iy ? 0.04 : hoch(zeit(w, a, b)), marke: x === ix && y === iy ? 'frage' : w.marke, deck: 0.86 }; });
          faeden.forEach((f, i) => { const l = Array.from({ length: N + 1 }, (_, j) => [xn(j / N * 3), hoch(zeit(WEGE[i], 10 ** (j / N * 3), s)), z]); f.setze(l); saum[i].setze(l); });
          spitze = Math.max(...WEGE.map((w) => hoch(zeit(w, n, s)))) + 1.1; for (const q of [nadelsaum, nadel]) q.setze([[xn(lg), 0.05, z + 0.02], [xn(lg), spitze, z + 0.02]]);
        }
        if (id === null || id === 'm') {
          const falsch = Math.round(grenze(m) * 1000), h = m * BLATT; feld.setze((x, y, i) => (rang[i] < falsch ? { h: 0.22, marke: 'falschpositiv', deck: 0.95 } : { h: 0.05, grau: 0.9 }));
          stapel.scale.y = h; stapel.position.set(XF, h / 2, ZS); foto.position.set(XF, h + 0.015, ZS);
          const l = []; for (let i = 10; i < m; i += 10) { const y = i * BLATT, a = XF - SB / 2, b = XF + SB / 2, c = ZS + SB / 2; l.push([[a, y, c], [b, y, c]]); if (l.length < 100) l.push([[a, y, c], [a, y, c - SB]]); } lagen.setze(l.slice(0, 100));
          text.text = sag(`bis zu ${falsch} von 1000 falsch`, `up to ${falsch} of 1000 wrong`); geprueft.text = sag(`${m} fehlerfrei geprüft`, `${m} checked, no error`);
        }
      },
    };
  },
};
