// Bedienoberfläche: Schilder an der Zeichnung, Ziehgriffe, Regler, Messwerte, Textfassung, Inhalt.
import * as THREE from 'three';
import { html, klartext } from './satz.js';
import { klemm, fest } from './rechnen.js';
import { wort, sprache } from './sprache.js';

export const $ = (id) => document.getElementById(id);
const el = (name, attr = {}, inhalt = '') => { const e = document.createElement(name); for (const [k, v] of Object.entries(attr)) if (v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); if (inhalt) e.innerHTML = inhalt; return e; };

/* ---------- Schilder und Griffe ---------- */
export class Beschriftung {
  constructor(buch) { this.buch = buch; this.liste = []; this.griffe = []; this.z = new THREE.Vector3(); this.v = new THREE.Vector3(); }
  leere() { $('schilder').replaceChildren(); $('linien').replaceChildren(); $('griffe').replaceChildren(); this.liste = []; this.griffe = []; }
  /** Beschriftung mit Bezugslinie. ort: [x,y,z] auf der Bühne, Object3D oder Funktion. dx, dy: Versatz in Bildschirmpunkten */
  schild(text, ort, { dx = 0, dy = -34, klein = false, linie = true, handy = true } = {}) {
    const e = el('span', { class: klein ? 'klein' : '' }, html(text)); $('schilder').append(e);
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); $('linien').append(l);
    let t = text, an = true;
    const s = { e, l, ort, dx, dy, linie, handy, b: 0, h: 0, get text() { return t; }, set text(n) { if (n !== t) { t = n; e.innerHTML = html(n); s.b = 0; } }, get sichtbar() { return an; }, set sichtbar(x) { an = !!x; } };
    this.liste.push(s); return s;
  }
  griff(ort, { richtung = [1, 0, 0], ziehe }) {
    const b = el('button', { tabindex: -1 }, '<svg viewBox="0 0 24 24"><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/></svg>'); $('griffe').append(b);
    const g = { b, ort, richtung: new THREE.Vector3(...richtung), an: true }; this.griffe.push(g);
    b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); b.setPointerCapture(ev.pointerId);
      const start = { x: ev.clientX, y: ev.clientY }, a = this._welt(g.ort).clone(), e = a.clone().add(g.richtung), z = this.z;
      const pa = { ...this.buch.punkt(a, z) }, pe = { ...this.buch.punkt(e, z) }, dx = pe.x - pa.x, dy = pe.y - pa.y, q = dx * dx + dy * dy; if (q < 1) return;
      const f = ziehe(); const mv = (m) => f(((m.clientX - start.x) * dx + (m.clientY - start.y) * dy) / q);
      const up = () => { b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up); };
      b.addEventListener('pointermove', mv); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    return g;
  }
  _welt(ort) {
    if (typeof ort === 'function') ort = ort();
    if (ort.isObject3D) return ort.getWorldPosition(this.v);
    return (ort.isVector3 ? this.v.copy(ort) : this.v.set(ort[0], ort[1], ort[2])).applyMatrix4(this.buch.buehne.matrix);
  }
  bild() {
    const an = klemm((this.buch.hebung - 0.75) / 0.25, 0, 1) * (this.buch.modus === 'lesen' ? 0 : 1), f = this.buch.frei, schmal = this.buch.gr.x < 640;
    $('schilder').style.opacity = $('linien').style.opacity = $('griffe').style.opacity = an; $('griffe').style.visibility = an > 0.5 ? '' : 'hidden';
    if (an === 0) return;
    const da = [];
    for (const s of this.liste) {
      const p = this.buch.punkt(this._welt(s.ort), this.z); s.an = s.sichtbar && p.davor && !(schmal && !s.handy) && p.x > -40 && p.x < this.buch.gr.x + 40;
      s.e.style.visibility = s.l.style.visibility = s.an ? '' : 'hidden'; if (!s.an) continue;
      if (!s.b) { s.b = s.e.offsetWidth; s.h = s.e.offsetHeight; }
      const k = schmal ? 0.6 : 1; s.px = p.x; s.py = p.y;
      s.x = klemm(p.x + s.dx * k - s.b / 2, f.x, Math.max(f.x, f.x + f.b - s.b)); s.y = klemm(p.y + s.dy * k - s.h / 2, f.y, f.y + f.h - s.h); da.push(s);
    }
    for (let r = 0; r < 5; r++) for (let i = 0; i < da.length; i++) for (let j = i + 1; j < da.length; j++) {
      const a = da[i], b = da[j], ox = Math.min(a.x + a.b, b.x + b.b) - Math.max(a.x, b.x) + 3, oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + 2;
      if (ox <= 0 || oy <= 0) continue; const v = (a.y + a.h / 2 <= b.y + b.h / 2 ? 1 : -1) * oy / 2; a.y -= v; b.y += v;
    }
    for (const s of da) {
      s.e.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`;
      const x = klemm(s.px, s.x + 4, s.x + s.b - 4), y = klemm(s.py, s.y, s.y + s.h), weit = Math.hypot(x - s.px, y - s.py) > 7 && s.linie;
      s.l.style.visibility = weit ? '' : 'hidden'; if (weit) { s.l.setAttribute('x1', x); s.l.setAttribute('y1', y); s.l.setAttribute('x2', s.px); s.l.setAttribute('y2', s.py); }
    }
    for (const g of this.griffe) {
      const w = this._welt(g.ort), a = { ...this.buch.punkt(w, this.z) }, b = this.buch.punkt(w.add(g.richtung), this.z);
      g.b.style.visibility = g.an && a.davor ? '' : 'hidden'; g.b.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px)`; g.b.style.setProperty('--w', `${Math.atan2(b.y - a.y, b.x - a.x)}rad`);
    }
  }
}

/** Beschriftet alle Elemente mit data-w in der jetzigen Sprache */
export function beschrifteOberflaeche() {
  document.documentElement.lang = sprache();
  for (const e of document.querySelectorAll('[data-w]')) {
    const t = wort(e.dataset.w); if (!e.hasAttribute('aria-label')) { e.textContent = t; continue; }
    e.setAttribute('aria-label', t); if (e.title) e.title = t;
  }
  const de = sprache() === 'de', b = $('bSprache'); b.textContent = de ? 'EN' : 'DE'; b.title = de ? 'Switch to English' : 'Auf Deutsch umschalten'; b.setAttribute('aria-label', `${b.textContent}: ${b.title}`);
  $('bSprache2').textContent = de ? 'English' : 'Deutsch'; for (const e of document.querySelectorAll('.sprachknopf')) e.lang = de ? 'en' : 'de';
}

/* ---------- Regler ---------- */
/** Einheit mit geschütztem Leerzeichen, das Gradzeichen direkt an der Zahl */
const einheit = (e) => (e ? (e === '°' ? '' : '\u00a0') + e : '');
export const reglerText = (r, v) => (r.format ? r.format(v) : `${fest(v, r.stellen ?? (r.schritt >= 1 ? 0 : r.schritt >= 0.1 ? 1 : 2))}${einheit(r.einheit)}`);
const klaenge = (r) => r.wahl.reduce((n, [, t]) => n + klartext(t).length, 0) + (r.wahl.length > 3 ? 4 : 0);
/** Baut die Regler. Gibt eine Funktion zurück, die Anzeigen nachführt */
export function baueRegler(kap, p, setze) {
  const ziel = $('regler'); ziel.replaceChildren(); const nach = {};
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

/* ---------- Textfassung ---------- */
export function kapitelHtml(k, { wahl = -1, offen = false, zeilen = [], statisch = false } = {}) {
  const antworten = k.frage.antworten.map((a, i) => (statisch ? `<li>${html(a.t)}</li>` : `<button class="antwort" data-antwort="${i}" aria-pressed="${wahl === i}">${html(a.t)}</button>`)).join('');
  return `<p class="teil">${html(k.teil)}, ${wort('kapitel')} ${k.nr}</p><h2>${html(k.titel)}</h2><p>${html(k.text)}</p>
  <div class="formel">${k.formel.split(/ {2,}/).map((f) => `<b>${html(f)}</b>`).join('')}<small>${html(k.formelText)}</small></div>
  ${zeilen.length ? `<h3>${wort('werte')}</h3><div class="rechnung">${zeilen.map((z) => `<p>${html(z)}</p>`).join('')}</div>` : ''}
  <h3>${wort('begriffe')}</h3><dl>${k.begriffe.map(([w, e]) => `<dt>${html(w)}</dt><dd>${html(e)}</dd>`).join('')}</dl>
  <h3>${html(k.frage.text)}</h3>${statisch ? `<ul>${antworten}</ul>` : antworten}
  <details${offen || statisch ? ' open' : ''}><summary>${wort('warum')}</summary><p>${html(k.frage.warum)}</p></details>
  <h3>${wort('abbildung')}</h3><p>${html(k.abb)}</p>
  <h3>${wort('grenze')}</h3><p>${html(k.grenze)}</p>
  <h3>${wort('aufgabe')}</h3><p>${html(k.aufgabe.text)}</p>
  <h3>${wort('quellen')}</h3><ul>${k.quellen.map((q) => `<li><a href="${q.url}">${html(q.titel)}</a></li>`).join('')}</ul>`;
}
