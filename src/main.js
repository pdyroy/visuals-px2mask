// Ablauf: Laden, Kapitelwechsel, Regler, Vorführung, Zeigen und Ziehen auf der Matte.
import * as R from './rechnen.js';
import * as B from './bild.js';
import * as N from './netz.js';
import { Papier } from './papier.js';
import { html, klartext } from './satz.js';
import { $, baueRegler, zeigeWerte, bogenHtml, titelHtml, beschrifteOberflaeche } from './ui.js';
import { wort, sprache, setzeSprache, fassung } from './sprache.js';
import { KAPITEL, VORBILD_URL } from './kapitel/index.js';

const nennung = () => `${html(wort('vorbild'))} <a href="${VORBILD_URL}">${wort('zurVorlage')}</a>. ${html(wort('lizenz'))}`;
const fehler = [];
addEventListener('error', (e) => fehler.push(String(e.message)));
addEventListener('unhandledrejection', (e) => fehler.push(String(e.reason?.stack || e.reason)));

const speicher = { lies(k, sonst) { try { return JSON.parse(localStorage.getItem('segmentation-3d:' + k)) ?? sonst; } catch { return sonst; } }, schreib(k, v) { try { localStorage.setItem('segmentation-3d:' + k, JSON.stringify(v)); } catch { /* ohne Speicher geht es auch */ } } };
const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const z = { nr: -1, demo: null, je: {}, schwarz: null, still: ruhig.matches };
let papier, szene = null, p = {}, nachRegler = () => {}, neuRechnen = true, neuMalen = true, uhr = 0, weiche = new Map();

const kap = () => fassung(KAPITEL[z.nr]), liste = () => KAPITEL.slice(1).map(fassung);
const merk = (nr = z.nr) => (z.je[nr] ||= { p: Object.fromEntries((KAPITEL[nr].regler || []).map((r) => [r.id, r.wert])), wahl: -1, geschafft: speicher.lies('geschafft', []).includes(KAPITEL[nr].id) });

/* ---------- Szene ---------- */
function baueSzene() {
  const k = kap(); p = merk().p; uhr = 0; weiche = new Map();
  const kit = {
    R, B, N, zufall: R.zufall(k.nr + 1),
    /** setze: der Leser hat etwas verstellt (Zeigen, Ziehen). stelle: die Szene führt einen Regler nach, ohne die Vorführung zu stören */
    setze: (id, v) => setze(id, v, true), stelle: (id, v) => setze(id, v),
    /** Wert, der seinem Ziel weich folgt (0,2 bis 0,5 s). Beim ersten Aufruf und ohne Bewegung sofort am Ziel */
    weich: (name, ziel, dauer = 0.35) => { let w = weiche.get(name); if (!w || z.still) { weiche.set(name, w = { v: ziel, ziel, tempo: 3 / dauer }); return ziel; } w.ziel = ziel; w.tempo = 3 / dauer; return w.v; },
    /** Ziehgriff für einen Regler; proEinheit: Änderung des Werts je Matteneinheit entlang der Richtung */
    griff: (id, x, y, { richtung = 'x', proEinheit = 1 } = {}) => papier.griff(x, y, { richtung, start: () => { const v = p[id]; return (dx, dy) => setze(id, v + (richtung === 'y' ? dy : dx) * proEinheit, true); } }),
    neuMalen: () => { neuMalen = true; },
  };
  szene = k.szene?.(kit, p) || {}; szene.neu?.(p, null); neuRechnen = neuMalen = true;
}
/** Setzt einen Regler. nutzer: kommt von Hand, bricht eine Vorführung ab */
function setze(id, v, nutzer = false) {
  const r = (kap().regler || []).find((q) => q.id === id); if (!r) return;
  if (nutzer) { merk().beruehrt = true; if (z.demo) endeDemo(false); }
  if (r.art !== 'wahl') v = Number(R.klemm(Math.round((R.klemm(Number(v), r.min, r.max) - r.min) / r.schritt) * r.schritt + r.min, r.min, r.max).toFixed(9));
  if (p[id] === v) return;
  p[id] = v; nachRegler(id); szene.neu?.(p, id); neuRechnen = neuMalen = true;
}
function male() {
  papier.beginne(); const t = z.still ? 0 : uhr;
  if (szene?.male) szene.male(papier, t, p); else papier.text(wort('imBau'), papier.B / 2, papier.H / 2, { an: 'mitte', px: 18 });
}
let zuletzt = -1e9;
function nachfuehren(jetzt) {
  if (!neuRechnen || jetzt - zuletzt < 60) return; zuletzt = jetzt; neuRechnen = false; const k = kap(); if (!k.nr) return;
  zeigeWerte(k.werte(p, szene)); const r = $('bogen').querySelector('.rechnung'); if (r) r.innerHTML = k.rechnung(p, szene).map((q) => `<p>${html(q)}</p>`).join('');
  const m = merk(); if (!m.geschafft && !z.demo && m.beruehrt && k.aufgabe.geschafft(p, szene)) { m.geschafft = true; speicher.schreib('geschafft', [...new Set([...speicher.lies('geschafft', []), k.id])]); lineal(); }
  if (!z.demo) zeigeAufgabe();
}
function zeigeAufgabe() {
  const k = kap(), m = merk(), a = $('aufgabe'); a.className = m.geschafft ? 'geschafft' : '';
  const t = html(m.geschafft ? k.aufgabe.lob : `**${wort('aufgabe')}:** ${k.aufgabe.text}`); if (a.innerHTML !== t) a.innerHTML = t;
}

/* ---------- Kapitel ---------- */
function lineal() {
  const fertig = speicher.lies('geschafft', []); let teil = '';
  $('lineal').innerHTML = KAPITEL.map(fassung).map((k) => { const neu = k.nr && k.teil !== teil; if (k.nr) teil = k.teil; const n = k.nr ? klartext(k.titel) : wort('titel'); return `<a href="#${k.id}" class="${neu ? 'teil' : ''}${fertig.includes(k.id) ? ' fertig' : ''}" title="${n}" aria-label="${k.nr} ${n}${fertig.includes(k.id) ? `, ${wort('geloest')}` : ''}"${k.nr === z.nr ? ' aria-current="page"' : ''}>${k.nr}</a>`; }).join('');
}
function fuelleBogen() {
  const k = kap(), n = KAPITEL[z.nr + 1];
  $('bogen').innerHTML = k.nr ? bogenHtml(k, { wahl: merk().wahl, zeilen: k.rechnung(p, szene), naechstes: n && fassung(n) }) : titelHtml(k, fassung(KAPITEL[1]), nennung());
}
function oberflaeche() {
  const k = kap(), t = !k.nr; $('leiste').hidden = t; $('teil').innerHTML = t ? wort('untertitel') : `${html(k.teil)}, ${wort('kapitel')} ${k.nr}`; $('titel').innerHTML = t ? wort('titel') : html(k.titel); $('ort').innerHTML = t ? '' : `${k.nr} / ${KAPITEL.length - 1}`;
  $('bZurueck').disabled = t; $('bWeiter').disabled = z.nr === KAPITEL.length - 1; $('c').setAttribute('aria-label', klartext(t ? wort('titel') : k.titel));
  lineal(); fuelleBogen(); if (!t) { nachRegler = baueRegler(k, p, (id, v, n) => setze(id, v, n)); zeigeAufgabe(); } neuRechnen = true; zuletzt = -1e9;
  document.title = t ? wort('titel') : `${klartext(k.titel)} · ${wort('titel')}`; document.querySelector('meta[name=description]').content = wort('beschreibung');
}
function gehe(nr) {
  nr = R.klemm(nr, 0, KAPITEL.length - 1); if (nr === z.nr) return; if (z.demo) endeDemo(false); z.nr = nr; const k = KAPITEL[nr];
  try { if (location.hash.slice(1) !== k.id) history[location.hash ? 'pushState' : 'replaceState'](null, '', '#' + k.id); } catch { /* im Rahmen nicht erlaubt */ }
  baueSzene(); oberflaeche(); groesse(); $('bogen').scrollTop = 0; scrollTo(0, 0);
}
function groesse() {
  const platz = $('platz'), schmal = innerWidth < 1000, quer = schmal && innerHeight <= 520 && innerWidth >= 560, w = platz.clientWidth;
  // Untereinander bestimmt die Breite die Größe, höchstens drei Viertel der Fensterhöhe
  const h = !schmal || quer ? platz.clientHeight : Math.max(300, innerHeight * 0.74);
  papier.groesse(w, h, Math.min(devicePixelRatio || 1, 2.5)); const s = document.documentElement.style; s.setProperty('--u', `${papier.u}px`); s.setProperty('--hoehe', papier.H);
  const r = $('c').getBoundingClientRect(); s.setProperty('--gx', `${Math.round(r.left + scrollX)}px`); s.setProperty('--gy', `${Math.round(r.top + scrollY)}px`); neuMalen = true;
}
function matte() {
  const d = document.documentElement, s = z.schwarz ?? (d.dataset.theme === 'dark' || (!d.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches)); d.dataset.matte = s ? 'schwarz' : 'gruen'; $('bMatte').setAttribute('aria-pressed', s); neuMalen = true;
}
function waehle(i) { const m = merk(); m.wahl = m.wahl === i ? -1 : i; const o = $('bogen').scrollTop; fuelleBogen(); $('bogen').scrollTop = o; $('bogen').querySelector(`[data-antwort="${i}"]`).focus({ preventScroll: true }); }
function verzeichnis(an) {
  $('inhalt').hidden = !an; if (!an) { $('bInhalt').focus(); return; }
  const fertig = speicher.lies('geschafft', []), alle = liste(), teile = [...new Set(alle.map((k) => k.teil))];
  $('verzeichnis').innerHTML = teile.map((t) => `<section><h3>${html(t)}</h3>${alle.filter((k) => k.teil === t).map((k) => `<button data-nr="${k.nr}"${k.nr === z.nr ? ' aria-current="page"' : ''}><span>${k.nr}</span><span>${html(k.titel)}</span>${fertig.includes(k.id) ? `<span class="ok" title="${wort('geloest')}"><span class="sr">${wort('geloest')}</span></span>` : ''}</button>`).join('')}</section>`).join('');
  const woerter = alle.flatMap((k) => k.begriffe.map(([w]) => [klartext(w), w, k])).sort((a, b) => a[0].localeCompare(b[0], sprache()));
  $('woerter').innerHTML = woerter.map(([, w, k]) => `<button data-nr="${k.nr}" title="${klartext(k.titel)}"><span>${html(w)}</span><span>${k.nr}</span></button>`).join('');
  $('vorbild').innerHTML = nennung(); $('verzeichnis').querySelector('[aria-current],button').focus();
}
/** Schaltet um, ohne Kapitel, Regler und Antworten zu verlieren */
function wechsleSprache(s = sprache() === 'de' ? 'en' : 'de') {
  if (s === sprache()) return; if (z.demo) endeDemo(false); setzeSprache(s); speicher.schreib('sprache', s); beschrifteOberflaeche();
  try { const u = new URL(location.href); u.searchParams.set('lang', s); history.replaceState(null, '', u.search + u.hash); } catch { /* im Rahmen nicht erlaubt */ }
  baueSzene(); oberflaeche(); groesse(); if (!$('inhalt').hidden) verzeichnis(true);
}

/* ---------- Vorführung ---------- */
function starteDemo() {
  const k = kap(); if (!k.demo?.length) return; z.demo = { i: -1, t: 0, anfang: { ...p } }; $('bDemo').setAttribute('aria-pressed', 'true'); $('bDemo').querySelector('span').textContent = wort('beenden');
  if (innerWidth < 1000) $('figur').scrollIntoView({ block: 'start' }); naechster();
}
function naechster() { const d = z.demo, s = kap().demo[++d.i]; if (!s) return endeDemo(true); d.t = 0; d.von = { ...p }; $('aufgabe').className = 'demo'; $('aufgabe').innerHTML = html(s.text); }
function bildDemo(dt) {
  const d = z.demo, k = kap(), s = k.demo[d.i]; d.t += dt; const t = R.klemm(d.t / Math.max(s.dauer * 0.75, 0.1), 0, 1), q = z.still ? 1 : t * t * (3 - 2 * t);
  for (const [id, ziel] of Object.entries(s.p || {})) { const r = k.regler.find((x) => x.id === id); setze(id, r.art === 'wahl' || q === 1 ? ziel : R.mische(d.von[id], ziel, q)); }
  if (d.t >= s.dauer) naechster();
}
function endeDemo(zurueck) {
  const d = z.demo; if (!d) return; z.demo = null; $('bDemo').setAttribute('aria-pressed', 'false'); $('bDemo').querySelector('span').textContent = wort('vorfuehren');
  if (zurueck) for (const [id, v] of Object.entries(d.anfang)) setze(id, v); if (kap().nr) zeigeAufgabe();
}

/* ---------- Eingaben ---------- */
function eingaben() {
  const c = $('c'); let zug = null; const ort = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  c.addEventListener('pointerdown', (e) => {
    const [x, y] = ort(e), t = papier.unter(x, y); if (!t) return;
    if (t.griff) { const f = t.griff.start(); zug = (u, v) => f((u - x) / papier.u, (v - y) / papier.u); } else { const f = t.flaeche.fn; f(t.x, t.y, 'start'); neuMalen = true; zug = (u, v) => { f(u / papier.u, v / papier.u, 'zug'); neuMalen = true; }; }
    c.setPointerCapture(e.pointerId); c.classList.add('zieht'); e.preventDefault();
  });
  c.addEventListener('pointermove', (e) => { const [x, y] = ort(e); if (zug) return zug(x, y); const t = papier.unter(x, y); c.classList.toggle('hand', !!t?.griff); c.classList.toggle('kreuz', !!t?.flaeche); });
  const los = () => { if (zug) { szene.los?.(); neuMalen = true; } zug = null; c.classList.remove('zieht'); }; c.addEventListener('pointerup', los); c.addEventListener('pointercancel', los);
  // Auf dem Handy darf ein Griff oder Bild den Finger behalten, daneben scrollt die Seite
  c.addEventListener('touchstart', (e) => { const r = c.getBoundingClientRect(), q = e.touches[0]; if (e.touches.length === 1 && papier.unter(q.clientX - r.left, q.clientY - r.top)) e.preventDefault(); }, { passive: false });
  $('bWeiter').onclick = () => gehe(z.nr + 1); $('bZurueck').onclick = () => gehe(z.nr - 1); $('bDemo').onclick = () => (z.demo ? endeDemo(true) : starteDemo());
  $('bInhalt').onclick = () => verzeichnis(true); $('inhalt').querySelector('.zu').onclick = () => verzeichnis(false);
  $('inhalt').addEventListener('click', (e) => { const b = e.target.closest('[data-nr]'); if (b) { verzeichnis(false); gehe(Number(b.dataset.nr)); } else if (e.target === $('inhalt')) verzeichnis(false); });
  $('bMatte').onclick = () => { z.schwarz = document.documentElement.dataset.matte !== 'schwarz'; matte(); }; $('bSprache').onclick = () => wechsleSprache();
  $('bogen').addEventListener('click', (e) => { const b = e.target.closest('[data-antwort]'); if (b) waehle(Number(b.dataset.antwort)); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!$('inhalt').hidden) verzeichnis(false); else if (z.demo) endeDemo(true); return; }
    if (!$('inhalt').hidden) { if (e.key === 'Tab') { const b = [...$('inhalt').querySelectorAll('button,summary,a')].filter((x) => x.checkVisibility()), i = b.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === b.length - 1) { e.preventDefault(); b[e.shiftKey ? b.length - 1 : 0].focus(); } } return; }
    if (e.target.matches?.('input,textarea,select') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === 'ArrowRight') gehe(z.nr + 1); else if (e.key === 'ArrowLeft') gehe(z.nr - 1);
  });
  const ausAdresse = () => gehe(Math.max(0, KAPITEL.findIndex((k) => k.id === location.hash.slice(1)))); addEventListener('hashchange', ausAdresse); addEventListener('popstate', ausAdresse);
  new ResizeObserver(groesse).observe($('platz')); addEventListener('resize', groesse);
  new MutationObserver(matte).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', matte); ruhig.addEventListener('change', () => { z.still = ruhig.matches; });
}

/* ---------- Schleife ---------- */
let letzte = 0;
function takt(jetzt) { requestAnimationFrame(takt); if (document.hidden) { letzte = jetzt; return; } const dt = R.klemm((jetzt - letzte) / 1000, 0, 0.05); letzte = jetzt; schritt(dt, jetzt); }
function schritt(dt, jetzt) {
  if (z.demo) bildDemo(dt);
  for (const w of weiche.values()) if (w.v !== w.ziel) { w.v += (w.ziel - w.v) * (1 - Math.exp(-w.tempo * dt)); if (Math.abs(w.v - w.ziel) < 1e-3 * Math.max(1, Math.abs(w.ziel))) w.v = w.ziel; neuMalen = true; }
  if (szene?.laufend && !z.still) { uhr += dt; neuMalen = true; if (szene.laufend === 'rechnet') neuRechnen = true; }
  nachfuehren(jetzt); if (neuMalen) { neuMalen = false; male(); }
}

/* ---------- Start ---------- */
/** Übernimmt Reglerstände nach einem Neuladen der Seite, nur bekannte und gültige Werte */
function uebernimm(d) {
  for (const [nr, m] of Object.entries(d?.je || {})) { const k = KAPITEL[nr]; if (!k) continue; const ziel = merk(nr); ziel.wahl = [0, 1, 2].includes(m.wahl) ? m.wahl : -1; ziel.beruehrt = !!m.beruehrt; for (const r of k.regler || []) { const v = m.p?.[r.id]; if (r.art === 'wahl' ? r.wahl.some((w) => w[0] === v) : typeof v === 'number' && v >= r.min && v <= r.max) ziel.p[r.id] = v; } }
  if (typeof d?.schwarz === 'boolean') z.schwarz = d.schwarz;
}
async function start(daten = {}) {
  setzeSprache(daten.sprache || document.documentElement.lang); beschrifteOberflaeche(); uebernimm(daten); papier = new Papier($('c'));
  await Promise.race([Promise.all(['450 20px "Atkinson Matte"', '700 20px "Atkinson Matte"', '900 20px "Londrina Matte"', '400 20px "STIX Buch"', 'italic 400 20px "STIX Buch"'].map((s) => document.fonts.load(s, 'Aäλ≈'))), new Promise((r) => setTimeout(r, 3000))]);
  eingaben(); matte(); gehe(Math.max(0, KAPITEL.findIndex((k) => k.id === location.hash.slice(1)))); schritt(0, performance.now()); $('laden').classList.add('weg'); setTimeout(() => $('laden').remove(), 400);
  requestAnimationFrame((t) => { letzte = t; takt(t); }); window.werk.bereit = true;
}
window.werk = { fehler, KAPITEL, z, gehe, wechsleSprache, setze: (id, v) => { merk().beruehrt = true; setze(id, v); }, starteDemo, waehle, wende: (s) => { z.schwarz = s; matte(); }, get p() { return p; }, get papier() { return papier; }, get szene() { return szene; }, schritt, male, klartext, bereit: false };
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ je: z.je, schwarz: z.schwarz, sprache: sprache() }));
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
