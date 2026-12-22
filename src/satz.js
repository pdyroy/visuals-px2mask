// Kleiner Schriftsatz für Text und Formeln, gleich für Buchseite (Canvas) und HTML.
// Auszeichnung: *kursiv*  **fett**  tief_gestellt_  hoch^gestellt^  Bruch [[Zähler|Nenner]]

import { sag } from './sprache.js';

// Zahl und Einheit sowie Gleichheitszeichen und Zahl bleiben auf einer Zeile (geschütztes Leerzeichen)
const EINHEIT = /([\d^)]) (?=(?:[µmnpfkMG]?(?:m|s|W|J|g|L|Hz|K)|eV|%|AE|AU|GM|e⁻|°C|km\/s|mol|Bit|bit)(?![\p{L}\d]))/gu;
export const binde = (t) => t.replace(EINHEIT, '$1\u00a0').replace(/([=≈<>≤≥]) (?=[−+]?\d)/g, '$1\u00a0').replace(/(\d) (?=[·×] ?\d)/g, '$1\u00a0').replace(/([·×]) (?=10\^)/g, '$1\u00a0');

/** Zerlegt Auszeichnung in Stücke: {t, i, b, h} oder {bruch:[zähler, nenner]} */
export function zerlege(text) {
  const aus = []; text = binde(String(text));
  let i = false, b = false, h = null, puffer = '';
  const ab = () => { if (puffer) { aus.push({ t: puffer, i, b, h }); puffer = ''; } };
  for (let k = 0; k < text.length; k++) {
    const c = text[k];
    if (c === '\\' && k + 1 < text.length) { puffer += text[++k]; continue; }
    if (c === '[' && text[k + 1] === '[') {
      let tiefe = 0, ende = -1, mitte = -1;
      for (let j = k; j < text.length - 1; j++) {
        if (text[j] === '[' && text[j + 1] === '[') { tiefe++; j++; }
        else if (text[j] === ']' && text[j + 1] === ']') { tiefe--; if (tiefe === 0) { ende = j; break; } j++; }
        else if (text[j] === '|' && tiefe === 1 && mitte < 0) mitte = j;
      }
      if (ende > 0 && mitte > 0) {
        ab();
        aus.push({ bruch: [zerlege(text.slice(k + 2, mitte)), zerlege(text.slice(mitte + 1, ende))] });
        k = ende + 1; continue;
      }
    }
    if (c === '*') { ab(); if (text[k + 1] === '*') { b = !b; k++; } else i = !i; continue; }
    if (c === '_') { ab(); h = h === 'tief' ? null : 'tief'; continue; }
    if (c === '^') { ab(); h = h === 'hoch' ? null : 'hoch'; continue; }
    puffer += c;
  }
  ab();
  return aus;
}

const schutz = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Auszeichnung nach HTML; der Text wird maskiert */
export function html(text) { return htmlStuecke(zerlege(text)); }
function htmlStuecke(liste) {
  return liste.map((s) => {
    if (s.bruch) return `<span class="bruch"><span>${htmlStuecke(s.bruch[0])}</span><span class="sr">${sag('geteilt durch', 'divided by')}</span><span>${htmlStuecke(s.bruch[1])}</span></span>`;
    let t = schutz(s.t);
    if (s.i) t = `<i>${t}</i>`;
    if (s.b) t = `<b>${t}</b>`;
    if (s.h) t = s.h === 'tief' ? `<sub>${t}</sub>` : `<sup>${t}</sup>`;
    return t;
  }).join('');
}
/** Reiner Text ohne Auszeichnung */
export function klartext(text) {
  const f = (l) => l.map((s) => (s.bruch ? `(${f(s.bruch[0])})/(${f(s.bruch[1])})` : s.t)).join('');
  return f(zerlege(text));
}

export const TEXTSCHRIFT = '"Atkinson Matte", "Atkinson Hyperlegible Next", "STIX Buch", system-ui, sans-serif';
export const FORMELSCHRIFT = '"STIX Buch", "STIX Two Text", "Times New Roman", serif';
/** Formelzeichen stehen kursiv in der Formelschrift, alles andere in der Textschrift */
const schrift = (s, px, familie) => (s.i ? `italic ${s.b || s.g > 500 ? 650 : 400} ${px * 1.06}px ${FORMELSCHRIFT}` : `${s.b ? 700 : s.g || 450} ${px}px ${familie}`);

function miss(g, s, px, familie) {
  if (s.bruch) {
    const a = breite(g, s.bruch[0], px * 0.82, familie), b = breite(g, s.bruch[1], px * 0.82, familie);
    return Math.max(a, b) + px * 0.36;
  }
  g.font = schrift(s, s.h ? px * 0.66 : px, familie);
  return g.measureText(s.t).width;
}
function breite(g, liste, px, familie) { return liste.reduce((w, s) => w + miss(g, s, px, familie), 0); }

function male(g, s, x, y, px, familie) {
  if (s.bruch) {
    const w = miss(g, s, px, familie), k = px * 0.82;
    const a = breite(g, s.bruch[0], k, familie), b = breite(g, s.bruch[1], k, familie);
    maleZeile(g, s.bruch[0], x + (w - a) / 2, y - px * 0.52, k, familie);
    maleZeile(g, s.bruch[1], x + (w - b) / 2, y + px * 0.62, k, familie);
    g.fillRect(x + px * 0.08, y - px * 0.31, w - px * 0.16, px * 0.05);
    return w;
  }
  g.font = schrift(s, s.h ? px * 0.66 : px, familie);
  g.fillText(s.t, x, y + (s.h === 'tief' ? px * 0.2 : s.h === 'hoch' ? -px * 0.36 : 0));
  return g.measureText(s.t).width;
}
function maleZeile(g, liste, x, y, px, familie) { for (const s of liste) x += male(g, s, x, y, px, familie); return x; }

/** Eine Zeile ohne Umbruch; ausrichtung links, mitte oder rechts. Gibt die Breite zurück */
export function zeile(g, text, x, y, px, { familie = TEXTSCHRIFT, ausrichtung = 'links', maxBreite = 0, gewicht = 0 } = {}) {
  const liste = zerlege(text);
  if (gewicht) for (const s of liste) s.g = gewicht;
  let w = breite(g, liste, px, familie);
  if (maxBreite && w > maxBreite) { px *= maxBreite / w; w = maxBreite; }
  maleZeile(g, liste, ausrichtung === 'mitte' ? x - w / 2 : ausrichtung === 'rechts' ? x - w : x, y, px, familie);
  return w;
}

/** Absatz mit Umbruch. Gibt die Grundlinie der letzten Zeile zurück. nurMessen: nichts zeichnen */
export function absatz(g, text, x, y, px, maxBreite, { familie = TEXTSCHRIFT, zeilenhoehe = 1.36, nurMessen = false, gewicht = 0 } = {}) {
  const woerter = [];
  let offen = null;
  for (const s of zerlege(text)) {
    if (gewicht) s.g = gewicht;
    if (s.bruch) { (offen ||= neu()).teile.push(s); continue; }
    const stuecke = s.t.split(' ');
    stuecke.forEach((w, k) => {
      if (k > 0) { offen = null; }
      if (w) (offen ||= neu()).teile.push({ ...s, t: w });
    });
  }
  function neu() { const w = { teile: [] }; woerter.push(w); return w; }
  g.font = schrift({}, px, familie);
  const leer = g.measureText(' ').width;
  let cx = 0, cy = y;
  for (const w of woerter) {
    const b = breite(g, w.teile, px, familie);
    if (cx > 0 && cx + leer + b > maxBreite) { cx = 0; cy += px * zeilenhoehe; }
    if (cx > 0) cx += leer;
    if (!nurMessen) maleZeile(g, w.teile, x + cx, cy, px, familie);
    cx += b;
  }
  return cy;
}
