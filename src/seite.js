// Druckbild der Buchseiten. Rotkanal = Tusche, Blaukanal = heller Ton; die Farben setzt der Shader (hell und dunkel).
import { zeile, absatz, TITELSCHRIFT } from './satz.js';
import { wort } from './sprache.js';

export const SEITE = { b: 24, h: 18, px: 86 };
export const KLAPPE = { x: 14.2, y: 12.75, b: 8.3, h: 4.5 };
export const RECHNUNG = { x: 1.7, y: 10.62, b: 12.6, h: 1.8 };
const TINTE = '#ff0000', TON = '#0000ff';

export function leinwand(b = SEITE.b, h = SEITE.h, px = SEITE.px) {
  const cv = document.createElement('canvas'); cv.width = Math.round(b * px); cv.height = Math.round(h * px);
  return cv;
}
function start(cv, px = SEITE.px) {
  const g = cv.getContext('2d');
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; // sonst löscht das Schwarz beim zweiten Malen nichts
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(px, 0, 0, px, 0, 0); g.fillStyle = g.strokeStyle = TINTE; g.lineWidth = 0.035; g.textBaseline = 'alphabetic';
  g.globalCompositeOperation = 'lighter';
  return g;
}
const linie = (g, x1, y, x2, w = 0.03) => g.fillRect(x1, y - w / 2, x2 - x1, w);
function ton(g, x, y, b, h, a = 0.5) { g.save(); g.globalAlpha = a; g.fillStyle = TON; g.fillRect(x, y, b, h); g.restore(); }

/** Linke Seite eines Kapitels. wahl: Index der angekreuzten Antwort oder -1. Gibt klickbare Felder zurück */
export function maleLinks(cv, kap, wahl = -1) {
  const g = start(cv), felder = [];
  zeile(g, `${kap.seite}     ${kap.teil}`, 1.7, 1.25, 0.44);
  zeile(g, `${kap.nr}`, 22.4, 2.95, 1.6, { familie: TITELSCHRIFT, ausrichtung: 'rechts' });
  zeile(g, `**${kap.titel}**`, 1.7, 2.95, 1.45, { familie: TITELSCHRIFT, maxBreite: 18.6 });
  linie(g, 1.7, 3.55, 22.4, 0.05);
  // Haupttext
  let px = 0.62, ende;
  do { ende = absatz(g, kap.text, 1.7, 4.65, px, 12.6, { nurMessen: true, zeilenhoehe: 1.34 }); px -= 0.01; } while (ende > 7.55 && px > 0.45);
  px += 0.01; absatz(g, kap.text, 1.7, 4.65, px, 12.6, { zeilenhoehe: 1.34 });
  // Formel
  ton(g, 1.7, 8.02, 12.6, 2.5, 0.42);
  const bruch = kap.formel.includes('[['); // ein Nenner braucht Platz nach unten
  zeile(g, kap.formel, 2.05, bruch ? 8.84 : 8.97, bruch ? 0.7 : 0.92, { maxBreite: 11.9 });
  let kp = 0.46; while (absatz(g, kap.formelText, 2.05, 9.9, kp, 11.9, { nurMessen: true, zeilenhoehe: 1.18 }) > 10.42 && kp > 0.34) kp -= 0.01;
  absatz(g, kap.formelText, 2.05, 9.9, kp, 11.9, { zeilenhoehe: 1.18 });
  // rechte Spalte
  let y = 4.65; const x = 15.5, b = 6.9;
  zeile(g, `**${wort('begriffe')}**`, x, y, 0.52); y += 0.74;
  const liste = (q, nurMessen) => { let h = y; for (const [wort, erkl] of kap.begriffe) h = absatz(g, `**${wort}**  ${erkl}`, x, h, q, b, { zeilenhoehe: 1.28, nurMessen }) + q * 1.62; return h; };
  let bp = 0.56; while (liste(bp, true) > 12.9 && bp > 0.4) bp -= 0.01; liste(bp, false);
  // Frage
  linie(g, 1.7, 12.62, 13.4);
  let fp = 0.58; const mass = (q) => kap.frage.antworten.reduce((h, a) => absatz(g, a.t, 2.75, h, q * 0.96, 10.7, { nurMessen: true, zeilenhoehe: 1.22 }) + 0.92, absatz(g, `**${kap.frage.text}**`, 1.7, 13.42, q, 11.7, { nurMessen: true, zeilenhoehe: 1.28 }) + 0.98) - 0.92;
  while (mass(fp) > 17.45 && fp > 0.42) fp -= 0.01;
  y = absatz(g, `**${kap.frage.text}**`, 1.7, 13.42, fp, 11.7, { zeilenhoehe: 1.28 }) + 0.98;
  kap.frage.antworten.forEach((a, i) => {
    const s = 0.5; g.strokeRect(1.78, y - 0.42, s, s);
    if (wahl === i) { g.save(); g.lineWidth = 0.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(1.86, y - 0.2); g.lineTo(2.02, y - 0.02); g.lineTo(2.42, y - 0.56); g.stroke(); g.restore(); }
    const letzte = absatz(g, a.t, 2.75, y, fp * 0.96, 10.7, { zeilenhoehe: 1.22, gewicht: wahl === i ? 600 : 0 });
    felder.push({ id: `antwort:${i}`, x: 1.5, y: y - 0.62, b: 12, h: letzte - y + 0.92 });
    y = letzte + 0.92;
  });
  // Auflösung unter der Klappe
  const K = KLAPPE;
  ton(g, K.x, K.y, K.b, K.h, 0.3);
  let w = 0.5; while (absatz(g, kap.frage.warum, K.x + 0.35, K.y + 0.72, w, K.b - 0.7, { nurMessen: true, zeilenhoehe: 1.27 }) > K.y + K.h - 0.25 && w > 0.36) w -= 0.01;
  absatz(g, kap.frage.warum, K.x + 0.35, K.y + 0.72, w, K.b - 0.7, { zeilenhoehe: 1.27 });
  felder.push({ id: 'klappe', ...K });
  return felder;
}

/** Rechte Seite: Seitenzahl und Bildunterschrift, darüber steht die Zeichnung. ohneText: am Handy, dort steht beides in der Textfassung */
export function maleRechts(cv, kap, ohneText = false) {
  const g = start(cv);
  if (kap.nr) zeile(g, String(kap.seite + 1), 22.4, 1.25, 0.44, { ausrichtung: 'rechts' }); // kein Kolumnentitel: er schaute als Wortrest hinter der Zeichnung hervor
  if (ohneText) return;
  const passt = (t, x, b, px) => { while (absatz(g, t, x, 15.2, px, b, { nurMessen: true, zeilenhoehe: 1.27 }) > 17.4 && px > 0.36) px -= 0.01; absatz(g, t, x, 15.2, px, b, { zeilenhoehe: 1.27 }); };
  if (kap.nr) { passt(`**${wort('abb')} ${kap.nr}**  ${kap.abb}`, 1.7, 8.9, 0.5); passt(`**${wort('grenze')}**  ${kap.grenze}`, 11.6, 10.8, 0.5); } else passt(kap.abb, 1.7, 20, 0.54);
}

/** Titelseite mit Inhaltsverzeichnis */
export function maleInhalt(cv, kapitel) {
  const g = start(cv), felder = [];
  zeile(g, `**${wort('titel')}**`, 1.7, 3.7, 2.7, { familie: TITELSCHRIFT, maxBreite: 20.7 });
  zeile(g, wort('untertitel'), 1.75, 4.95, 0.66, { maxBreite: 20.4 });
  linie(g, 1.7, 5.6, 22.4, 0.05);
  const teile = [...new Set(kapitel.map((k) => k.teil))], sp = [[1.7, 6.9], [9.6, 5.9], [16, 6.4]];
  teile.forEach((t, i) => {
    const [x, b] = sp[i]; let y = 6.75;
    zeile(g, `**${t}**`, x, y, 0.56, { maxBreite: b }); y += 1.05;
    for (const k of kapitel.filter((q) => q.teil === t)) {
      zeile(g, String(k.nr), x + 0.55, y, 0.54, { ausrichtung: 'rechts' });
      zeile(g, k.titel, x + 0.95, y, 0.54, { maxBreite: b - 1 });
      felder.push({ id: `kapitel:${k.nr}`, x: x - 0.1, y: y - 0.6, b, h: 0.86 }); y += 0.88;
    }
  });
  linie(g, 9.6, 14.75, 22.4); absatz(g, `${wort('vorbild')} ${wort('lizenz')}`, 9.6, 15.5, 0.46, 12.8, { zeilenhoehe: 1.3 });
  return felder;
}

export function maleRechnung(cv, zeilen, px) {
  const g = start(cv, px); let y = 0.52;
  zeile(g, wort('werte'), 0.05, y, 0.42); y += zeilen.length > 1 ? 0.55 : 0.75;
  for (const z of zeilen.slice(0, 2)) { zeile(g, z, 0.05, y, 0.54, { maxBreite: RECHNUNG.b - 0.1 }); y += 0.62; }
}
export function maleKlappe(cv, px, offen) {
  const g = start(cv, px), { b, h } = KLAPPE;
  ton(g, 0, 0, b, h, 0.75); g.lineWidth = 0.03; g.strokeRect(0.18, 0.18, b - 0.36, h - 0.36);
  if (!offen) {
    zeile(g, `**${wort('warum')}**`, 0.7, 1.35, 0.95, { familie: TITELSCHRIFT });
    absatz(g, wort('vermuten'), 0.7, 2.3, 0.54, b - 1.4);
    g.lineWidth = 0.05; g.lineCap = 'round'; g.beginPath(); g.moveTo(b - 1.4, 1.1); g.quadraticCurveTo(b - 0.75, 2, b - 1.2, 3.3); g.moveTo(b - 1.55, 2.95); g.lineTo(b - 1.2, 3.35); g.lineTo(b - 0.85, 3.02); g.stroke();
  }
}
export { start as startSeite };
