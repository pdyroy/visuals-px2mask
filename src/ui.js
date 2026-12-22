// Bedienoberfläche: Regler, Messwerte, Textbogen.
import { html, klartext } from './satz.js';
import { klemm, fest } from './rechnen.js';
import { wort, sprache } from './sprache.js';

export const $ = (id) => document.getElementById(id);
const el = (name, attr = {}, inhalt = '') => { const e = document.createElement(name); for (const [k, v] of Object.entries(attr)) if (v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); if (inhalt) e.innerHTML = inhalt; return e; };

/** Beschriftet alle Elemente mit data-w in der jetzigen Sprache */
export function beschrifteOberflaeche() {
  document.documentElement.lang = sprache();
  for (const e of document.querySelectorAll('[data-w]')) {
    const t = wort(e.dataset.w); if (!e.hasAttribute('aria-label')) { e.textContent = t; continue; }
    e.setAttribute('aria-label', t); if (e.title) e.title = t;
  }
  const de = sprache() === 'de', b = $('bSprache'); b.textContent = de ? 'EN' : 'DE'; b.title = de ? 'Switch to English' : 'Auf Deutsch umschalten'; b.setAttribute('aria-label', `${b.textContent}: ${b.title}`); b.lang = de ? 'en' : 'de';
}

/* ---------- Regler ---------- */
/** Einheit mit geschütztem Leerzeichen, das Gradzeichen direkt an der Zahl */
const einheit = (e) => (e ? (e === '°' ? '' : '\u00a0') + e : '');
export const reglerText = (r, v) => (r.format ? r.format(v) : `${fest(v, r.stellen ?? (r.schritt >= 1 ? 0 : r.schritt >= 0.1 ? 1 : 2))}${einheit(r.einheit)}`);
const klaenge = (r) => r.wahl.reduce((n, [, t]) => n + klartext(t).length, 0) + (r.wahl.length > 3 ? 4 : 0);
/** Baut die Regler. Gibt eine Funktion zurück, die Anzeigen nachführt */
export function baueRegler(kap, p, setze) {
  const ziel = $('regler'); ziel.replaceChildren(); ziel.style.setProperty('--n', (kap.regler || []).reduce((n, r) => n + (r.art === 'wahl' && klaenge(r) > 13 ? 2 : 1), 0)); const nach = {};
  for (const r of kap.regler || []) {
    if (r.art === 'wahl') {
      const f = el('fieldset', { class: klaenge(r) > 13 ? 'lang' : '' }, `<legend class="sr">${klartext(r.name)}</legend><div class="kopf" aria-hidden="true"><span>${html(r.name)}</span></div><div class="wahl">${r.wahl.map(([w, t]) => `<label><input type="radio" name="r-${r.id}" id="r-${r.id}-${w}" value="${w}"><span>${html(t)}</span></label>`).join('')}</div>`);
      f.addEventListener('change', (e) => { const w = r.wahl.find(([v]) => String(v) === e.target.value); setze(r.id, w[0], true); }); ziel.append(f);
      nach[r.id] = (v) => { const i = $(`r-${r.id}-${v}`); if (i) i.checked = true; };
    } else {
      const l = el('label', { for: `r-${r.id}` }, `<span class="kopf"><span>${html(r.name)}</span><output></output></span>`), i = el('input', { type: 'range', id: `r-${r.id}`, min: 0, max: 1000, step: 1 });
      const log = r.log ? { zu: (v) => Math.log(v / r.min) / Math.log(r.max / r.min), von: (t) => r.min * (r.max / r.min) ** t } : { zu: (v) => (v - r.min) / (r.max - r.min), von: (t) => r.min + (r.max - r.min) * t };
      const rund = (v) => klemm(Math.round((v - r.min) / r.schritt) * r.schritt + r.min, r.min, r.max);
      i.addEventListener('input', () => setze(r.id, rund(log.von(i.value / 1000)), true));
      i.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); setze(r.id, rund(p[r.id] + d * r.schritt * (r.log ? Math.max(1, Math.round(p[r.id] * 0.02 / r.schritt)) : 1)), true); });
      l.append(i); ziel.append(l); const o = l.querySelector('output');
      nach[r.id] = (v) => { i.value = log.zu(v) * 1000; const t = reglerText(r, v); o.innerHTML = html(t); i.setAttribute('aria-valuetext', klartext(t)); };
    }
    nach[r.id](p[r.id]);
  }
  return (id) => nach[id]?.(p[id]);
}
export function zeigeWerte(liste) {
  const d = $('werte');
  if (d.children.length !== liste.length) d.replaceChildren(...liste.map(() => el('div', {}, '<dt></dt><dd></dd>')));
  liste.forEach((w, i) => { const [dt, dd] = d.children[i].children, a = html(w.name), b = `${html(String(w.wert))}${w.einheit ? `${w.einheit === '°' ? '' : '\u00a0'}<small>${html(w.einheit)}</small>` : ''}`; if (dt.innerHTML !== a) dt.innerHTML = a; if (d.children[i].dataset.b !== b) { dd.innerHTML = b; d.children[i].dataset.b = b; } });
}

/* ---------- Textbogen ---------- */
/** Text eines Kapitels. wahl: gewählte Antwort oder -1, zeilen: Rechnung mit den jetzigen Reglerwerten, naechstes: Kapitel danach */
export function bogenHtml(k, { wahl = -1, zeilen = [], naechstes = null } = {}) {
  const offen = wahl >= 0, antworten = k.frage.antworten.map((a, i) => `<button class="antwort${offen && a.richtig ? ' richtig' : ''}" data-antwort="${i}" aria-pressed="${wahl === i}">${html(a.t)}${offen && a.richtig ? `<span>${wort('stimmt')}</span>` : ''}</button>`).join('');
  return `<p>${html(k.text)}</p>
  <div class="formel">${k.formel.split(/ {2,}/).map((f) => `<b>${html(f)}</b>`).join('')}<small>${html(k.formelText)}</small></div>
  <div class="rechnung">${zeilen.map((z) => `<p>${html(z)}</p>`).join('')}</div>
  <p class="abb" id="abb">${html(k.abb)}</p>
  <h2>${wort('frage')}</h2><p>${html(k.frage.text)}</p><div>${antworten}</div>${offen ? `<p class="warum">${html(k.frage.warum)}</p>` : ''}
  <h2>${wort('begriffe')}</h2><dl>${k.begriffe.map(([w, e]) => `<dt>${html(w)}</dt><dd>${html(e)}</dd>`).join('')}</dl>
  <h2>${wort('grenze')}</h2><p>${html(k.grenze)}</p>
  <h2>${wort('quellen')}</h2><ul class="quellen">${k.quellen.map((q) => `<li><a href="${q.url}">${html(q.titel)}</a></li>`).join('')}</ul>
  ${naechstes ? `<a class="weiter" href="#${naechstes.id}">${html(naechstes.titel)}${PFEIL}</a>` : ''}`;
}
const PFEIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
/** Titelblatt: Einleitung, Zeichenerklärung, Nennung */
export const titelHtml = (k, erstes, nennung) => `<p>${html(wort('einleitung'))}</p><p id="abb">${html(k.abb)}</p><h2>${wort('legende')}</h2><ul class="legende">${[['grau', 'lGrau'], ['bunt', 'lBunt'], ['schnitt', 'lSchnitt'], ['frage', 'lFrage']].map(([c, w]) => `<li><span class="l-${c}"></span><span>${html(wort(w))}</span></li>`).join('')}</ul><a class="weiter" href="#${erstes.id}">${wort('los')}${PFEIL}</a><p class="klein">${nennung}</p>`;
