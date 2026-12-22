// Ablauf: Laden, Blättern, Regler, Vorführung, Eingaben.
import * as THREE from 'three';
import * as P from './rechnen.js';
import { Buch } from './buch.js';
import { Tusche, raeumeAuf, UNI } from './tusche.js';
import { Farbe } from './farbe.js';
import { Bildtafel } from './bildtafel.js';
import * as B from './bild.js';
import * as N from './netz.js';
import { html, klartext } from './satz.js';
import { $, Beschriftung, baueRegler, zeigeWerte, kapitelHtml, beschrifteOberflaeche } from './ui.js';
import { wort, sprache, setzeSprache, fassung } from './sprache.js';
import { KAPITEL, VORBILD_URL } from './kapitel/index.js';

const vorbild = () => `${html(wort('vorbild'))} <a href="${VORBILD_URL}">${wort('zurVorlage')}</a><br>${html(wort('lizenz'))}`;
const fehler = [];
addEventListener('error', (e) => fehler.push(String(e.message)));
addEventListener('unhandledrejection', (e) => fehler.push(String(e.reason?.stack || e.reason)));

const speicher = { lies(k, sonst) { try { return JSON.parse(localStorage.getItem('segmentation-3d:' + k)) ?? sonst; } catch { return sonst; } }, schreib(k, v) { try { localStorage.setItem('segmentation-3d:' + k, JSON.stringify(v)); } catch { /* ohne Speicher geht es auch */ } } };
const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const z = { nr: 0, beschaeftigt: false, halt: false, licht: null, demo: null, blatt: false, je: {} };
let buch, texte, szene = null, kit = null, p = {}, nachRegler = () => {}, schmutzig = true, uhr = 0;

const kap = () => fassung(KAPITEL[z.nr]), liste = () => KAPITEL.slice(1).map(fassung);
const merk = (nr = z.nr) => (z.je[nr] ||= { p: Object.fromEntries((KAPITEL[nr].regler || []).map((r) => [r.id, r.wert])), wahl: -1, offen: false, geschafft: speicher.lies('geschafft', []).includes(KAPITEL[nr].id) });
const breit = () => innerWidth >= 1000;
/** Handy quer: Bedienfeld und Text stehen rechts neben der Figur, gleiche Bedingung wie in buch.css */
const quer = () => matchMedia('(min-width:560px) and (max-width:999px) and (max-height:520px)').matches;

/* ---------- Bühne ---------- */
function baueSzene() {
  if (kit) { raeumeAuf(buch.buehne); texte.leere(); }
  const k = kap(), wurzel = new THREE.Group(); buch.buehne.add(wurzel);
  const t = new Tusche(wurzel), f = new Farbe(wurzel), m = new Bildtafel(t);
  p = merk().p;
  kit = {
    THREE, R: P, B, N, t, f, m, wurzel, zeige: (...o) => { wurzel.add(...o); return o[0]; }, zufall: P.zufall(k.nr + 1), handy: innerWidth < 640,
    schild: (text, ort, o) => texte.schild(text, ort, o),
    /** Ziehgriff für einen Regler. proEinheit: Änderung des Werts je Einheit Weg entlang richtung */
    griff: (id, ort, { richtung = [1, 0, 0], proEinheit = 1 } = {}) => texte.griff(ort, { richtung, ziehe: () => { const v = p[id]; return (weg) => setze(id, v + weg * proEinheit, true); } }),
    setze: (id, v) => setze(id, v),
  };
  t.toene = []; uhr = 0;
  szene = k.szene(kit, p) || {};
  szene.neu?.(p, null);
  if (buch.still) vorlauf(60); else szene.bild?.(0, 0, p);
}
function vorlauf(n) { for (let i = 0; i < n; i++) { uhr += 0.1; szene.bild?.(uhr, 0.1, p); } }

/** Setzt einen Regler. nutzer: kommt von Hand, bricht eine Vorführung ab */
function setze(id, v, nutzer = false) {
  const r = (kap().regler || []).find((q) => q.id === id); if (!r) return;
  if (nutzer && z.demo) endeDemo(false);
  if (r.art !== 'wahl') { v = P.klemm(Number(v), r.min, r.max); if (nutzer) v = P.klemm(Math.round((v - r.min) / r.schritt) * r.schritt + r.min, r.min, r.max); }
  if (p[id] === v) return;
  p[id] = v; nachRegler(id); szene.neu?.(p, id); schmutzig = true;
  if (buch.still) vorlauf(12);
}
let zuletztGerechnet = 0;
function nachfuehren(jetzt) {
  if (!schmutzig || jetzt - zuletztGerechnet < 60) return; zuletztGerechnet = jetzt; schmutzig = false;
  const k = kap(); if (!k.nr) return;
  zeigeWerte(k.werte(p, szene)); buch.rechnung(k.rechnung(p, szene));
  const r = $('artikel').querySelector('.rechnung'); if (z.blatt && r) r.innerHTML = k.rechnung(p, szene).map((q) => `<p>${html(q)}</p>`).join('');
  const m = merk();
  if (!m.geschafft && !z.demo && m.beruehrt && k.aufgabe.geschafft(p, szene)) { m.geschafft = true; speicher.schreib('geschafft', [...new Set([...speicher.lies('geschafft', []), k.id])]); }
  if (!z.demo) zeigeAufgabe();
}
function zeigeAufgabe() {
  const k = kap(), a = $('aufgabe'), m = merk(); a.className = m.geschafft ? 'geschafft' : '';
  const t = html(m.geschafft ? k.aufgabe.lob : `**${wort('aufgabe')}:** ${k.aufgabe.text}`); if (a.innerHTML !== `<span>${t}</span>`) a.innerHTML = `<span>${t}</span>`;
}

/* ---------- Seiten ---------- */
function oberflaeche() {
  const k = kap(), titel = !k.nr;
  $('tafel').classList.toggle('leer', titel); $('ort').innerHTML = titel ? wort('titel') : `${k.nr}  ${html(k.titel)}`;
  $('bZurueck').disabled = titel; $('bWeiter').disabled = z.nr === KAPITEL.length - 1; $('bDemo').hidden = titel; $('bText').hidden = titel;
  if (!titel) { nachRegler = baueRegler(k, p, (id, v, n) => { merk().beruehrt = true; setze(id, v, n); }); schmutzig = true; zuletztGerechnet = 0; zeigeAufgabe(); }
  if (titel && z.blatt) text(false); else if (z.blatt) fuelleText();
  document.title = titel ? wort('titel') : `${klartext(k.titel)} · ${wort('titel')}`; document.querySelector('meta[name=description]').content = wort('beschreibung');
}
function raum(sofort) {
  const wunsch = z.licht ?? (kap().raum === 'dunkel' || document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches));
  document.documentElement.dataset.raum = wunsch ? 'dunkel' : 'hell'; $('bLicht').setAttribute('aria-pressed', wunsch); buch.setzeLicht(wunsch, sofort);
  const t = wort(wunsch ? 'lichtAn' : 'lichtAus'); $('bLicht').title = t; $('bLicht').setAttribute('aria-label', t);
}
async function gehe(nr, { sofort = false } = {}) {
  nr = P.klemm(nr, 0, KAPITEL.length - 1); if (z.beschaeftigt || (nr === z.nr && szene)) return;
  z.beschaeftigt = true; endeDemo(false); const vor = nr > z.nr, still = buch.still; if (sofort) buch.still = true;
  z.nr = nr; const m = merk(); p = m.p; const k = kap();
  try { if (location.hash.slice(1) !== k.id) history.replaceState(null, '', '#' + k.id); } catch { /* im Rahmen nicht erlaubt */ }
  oberflaeche(); raum(sofort); messe();
  const modus = buch.modus === 'lesen' ? standard() : buch.modus === 'einband' ? standard() : buch.modus; buch.rahme(modus, blick(modus), sofort ? 0 : 1.1);
  await buch.blaettere(k, liste(), m.wahl, vor, () => { buch.still = still; baueSzene(); buch.klappeSofort(m.offen); });
  buch.still = still; schmutzig = true; zuletztGerechnet = 0; await buch.hebe(); z.beschaeftigt = false;
  if (z.wartet !== undefined) { const w = z.wartet; z.wartet = undefined; gehe(w); }
}
const standard = () => (breit() && !z.blatt ? 'buch' : 'figur');
function messe() {
  const d = $('dock').getBoundingClientRect(), W = innerWidth, H = innerHeight, f = { x: 10, y: 10, b: W - 20, h: Math.max(160, d.top - 18) };
  if (quer()) { f.b = (z.blatt ? $('blatt').getBoundingClientRect().left : d.left) - 20; f.h = H - 20; }
  else if (z.blatt && W >= 900) { f.x = 494; f.b = W - 506; } else if (z.blatt) f.h = Math.max(140, H * 0.38 - 16);
  buch.frei = f;
}
const blick = (modus) => (modus === 'figur' ? kap().kamera : modus === 'buch' ? kap().buchblick : null) || {};
function ansicht(modus, dauer) { messe(); buch.rahme(modus, blick(modus), dauer); }

/* ---------- Frage, Klappe, Text ---------- */
function waehle(i) { const m = merk(); m.wahl = m.wahl === i ? -1 : i; buch.linksNeu(kap(), m.wahl); if (z.blatt) fuelleText(); if (m.wahl >= 0 && !m.offen) klappe(true); }
function klappe(offen = !merk().offen) { merk().offen = offen; buch.klappe(offen); const d = $('artikel').querySelector('details'); if (d) d.open = offen; }
function fuelleText() { const m = merk(), k = kap(), a = $('artikel'); a.innerHTML = kapitelHtml(k, { wahl: m.wahl, offen: m.offen, zeilen: k.rechnung(p, szene) }); a.querySelector('details').addEventListener('toggle', (e) => { if (e.target.open !== merk().offen) klappe(e.target.open); }); }
function text(an = !z.blatt) {
  z.blatt = an; $('blatt').hidden = !an; for (const a of ['aria-pressed', 'aria-expanded']) $('bText').setAttribute(a, an);
  if (an) { fuelleText(); $('blatt').scrollTop = 0; $('blatt').querySelector('.zu').focus({ preventScroll: true }); }
  $('dock').style.cssText = an && innerWidth >= 900 && !quer() ? 'left:auto;right:12px;translate:none;width:calc(100% - 506px)' : ''; ansicht(standard());
}
function verzeichnis(an) {
  $('inhalt').hidden = !an; if (!an) { $('bInhalt').focus(); return; }
  const fertig = speicher.lies('geschafft', []), alle = liste(), teile = [...new Set(alle.map((k) => k.teil))];
  $('verzeichnis').innerHTML = teile.map((t) => `<section><h3>${html(t)}</h3>${alle.filter((k) => k.teil === t).map((k) => `<button data-nr="${k.nr}"${k.nr === z.nr ? ' aria-current="page"' : ''}><span>${k.nr}</span><span>${html(k.titel)}</span>${fertig.includes(k.id) ? `<span title="${wort('geloest')}"><svg viewBox="0 0 24 24"><path d="M5 13l5 5L20 7"/></svg><span class="sr">${wort('geloest')}</span></span>` : ''}</button>`).join('')}</section>`).join('');
  const woerter = alle.flatMap((k) => k.begriffe.map(([w]) => [klartext(w), w, k])).sort((a, b) => a[0].localeCompare(b[0], sprache()));
  $('woerter').innerHTML = woerter.map(([, w, k]) => `<button data-nr="${k.nr}" title="${klartext(k.titel)}"><span>${html(w)}</span><span>${k.nr}</span></button>`).join('');
  $('vorbild').innerHTML = vorbild(); $('verzeichnis').querySelector('[aria-current],button').focus();
}

/* ---------- Sprache ---------- */
/** Schaltet um, ohne Kapitel, Regler, Antworten und Blick zu verlieren */
function wechsleSprache(s = sprache() === 'de' ? 'en' : 'de') {
  if (z.beschaeftigt) { clearTimeout(z.spaeter); z.spaeter = setTimeout(() => wechsleSprache(s), 150); return; }
  if (s === sprache()) return;
  endeDemo(false); setzeSprache(s); speicher.schreib('sprache', s); beschrifteOberflaeche();
  try { const u = new URL(location.href); u.searchParams.set('lang', s); history.replaceState(null, '', u.search + u.hash); } catch { /* im Rahmen nicht erlaubt */ }
  oberflaeche(); raum(true); buch.schrifteNeu(); buch.setze(kap(), liste(), merk().wahl); baueSzene(); messe(); ansicht(buch.modus, 0);
  if (!$('inhalt').hidden) { verzeichnis(true); $('bSprache2').focus(); }
}

/* ---------- Vorführung ---------- */
function starteDemo() {
  const k = kap(); if (!k.demo?.length || z.beschaeftigt) return; if (z.blatt && innerWidth < 900) text(false);
  z.demo = { i: -1, t: 0, anfang: { ...p }, modus: buch.modus }; $('bDemo').setAttribute('aria-pressed', 'true'); $('bDemo').querySelector('span').textContent = wort('beenden'); naechster();
}
function naechster() {
  const d = z.demo, k = kap(); d.i++; const s = k.demo[d.i]; if (!s) return endeDemo(true);
  d.t = 0; d.von = { ...p }; $('aufgabe').className = 'demo'; $('aufgabe').innerHTML = `<span>${html(s.text)}</span>`; messe();
  buch.rahme('figur', { ...(k.kamera || {}), ...(s.kamera || {}) }, 1.6);
}
const istWahl = (id) => kap().regler.find((r) => r.id === id)?.art === 'wahl';
function bildDemo(dt) {
  const d = z.demo, s = kap().demo[d.i]; d.t += dt; const t = P.klemm(d.t / Math.max(s.dauer * 0.75, 0.1), 0, 1), q = buch.still ? 1 : t * t * (3 - 2 * t);
  for (const [id, ziel] of Object.entries(s.p || {})) setze(id, typeof ziel === 'number' && q < 1 && !istWahl(id) ? P.mische(d.von[id], ziel, q) : ziel);
  if (d.t >= s.dauer) naechster();
}
function endeDemo(zurueck) {
  const d = z.demo; if (!d) return; z.demo = null; $('bDemo').setAttribute('aria-pressed', 'false'); $('bDemo').querySelector('span').textContent = wort('vorfuehren');
  if (zurueck) for (const [id, v] of Object.entries(d.anfang)) setze(id, v);
  if (kap().nr) zeigeAufgabe(); messe(); if (zurueck) ansicht(d.modus === 'lesen' ? standard() : d.modus);
}

/* ---------- Eingaben ---------- */
function eingaben() {
  const c = $('c'), finger = new Map(); let weg = 0, abstand = 0;
  c.addEventListener('pointerdown', (e) => { finger.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); weg = finger.size > 1 ? 99 : 0; abstand = 0; });
  c.addEventListener('pointermove', (e) => {
    const v = finger.get(e.pointerId);
    if (!v) { const t = buch.treffer(e.clientX, e.clientY); c.classList.toggle('klick', !!t && t.id !== 'rechts'); return; }
    const dx = e.clientX - v[0], dy = e.clientY - v[1]; v[0] = e.clientX; v[1] = e.clientY;
    if (finger.size === 2) { // zwei Finger schieben und zoomen
      buch.zug.x = P.klemm(buch.zug.x + dx / 2, -innerWidth, innerWidth); buch.zug.y = P.klemm(buch.zug.y + dy / 2, -innerHeight, innerHeight);
      const [a, b] = [...finger.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (abstand) buch.zug.zoom = P.klemm(buch.zug.zoom * n / abstand, 0.7, 5); abstand = n; return; }
    weg += Math.hypot(dx, dy); if (weg < 6) return; c.classList.add('zieht');
    buch.zug.drehung = P.klemm(buch.zug.drehung - dx * 0.28, -85, 85); buch.zug.hoehe = P.klemm(buch.zug.hoehe + dy * 0.22, 8 - buch.blick.hoehe, 87 - buch.blick.hoehe);
  });
  const los = (e) => {
    finger.delete(e.pointerId); c.classList.remove('zieht'); if (weg >= 6 || e.type !== 'pointerup' || z.beschaeftigt) return;
    const t = buch.treffer(e.clientX, e.clientY); if (!t) return;
    const [art, n] = t.id.split(':');
    if (art === 'kapitel') gehe(Number(n)); else if (art === 'antwort') waehle(Number(n)); else if (art === 'klappe') klappe(); else if (art === 'links') { if (kap().nr) ansicht(buch.modus === 'lesen' ? standard() : 'lesen'); } else if (art === 'rechts' && buch.modus !== 'figur') ansicht('figur');
  };
  c.addEventListener('pointerup', los); c.addEventListener('pointercancel', los); c.addEventListener('dblclick', () => ansicht(buch.modus));
  c.addEventListener('wheel', (e) => { e.preventDefault(); buch.zug.zoom = P.klemm(buch.zug.zoom * Math.exp(-e.deltaY * 0.0012), 0.7, 5); }, { passive: false });
  const blaettern = (d) => { if (z.beschaeftigt) z.wartet = P.klemm((z.wartet ?? z.nr) + d, 0, KAPITEL.length - 1); else gehe(z.nr + d); };
  $('bWeiter').onclick = () => blaettern(1); $('bZurueck').onclick = () => blaettern(-1);
  $('bInhalt').onclick = () => verzeichnis(true); $('inhalt').querySelector('.zu').onclick = () => verzeichnis(false);
  $('inhalt').addEventListener('click', (e) => { const b = e.target.closest('[data-nr]'); if (b) { verzeichnis(false); gehe(Number(b.dataset.nr)); } else if (e.target === $('inhalt')) verzeichnis(false); });
  $('bDemo').onclick = () => (z.demo ? endeDemo(true) : starteDemo()); $('bText').onclick = () => text(); $('blatt').querySelector('.zu').onclick = () => { text(false); $('bText').focus(); };
  $('bAnsicht').onclick = () => { const f = ['buch', 'figur', 'lesen']; ansicht(f[(f.indexOf(buch.modus) + 1) % 3]); };
  $('bLicht').onclick = () => { z.licht = document.documentElement.dataset.raum !== 'dunkel'; raum(); };
  for (const e of document.querySelectorAll('.sprachknopf')) e.onclick = () => wechsleSprache();
  $('bHalt').onclick = () => { z.halt = !z.halt; $('bHalt').setAttribute('aria-pressed', z.halt); };
  $('artikel').addEventListener('click', (e) => { const b = e.target.closest('[data-antwort]'); if (b) { waehle(Number(b.dataset.antwort)); $('artikel').querySelector(`[data-antwort="${b.dataset.antwort}"]`).focus(); } });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!$('inhalt').hidden) verzeichnis(false); else if (z.demo) endeDemo(true); else if (z.blatt) text(false); return; }
    if (!$('inhalt').hidden) { if (e.key === 'Tab') { const b = [...$('inhalt').querySelectorAll('button,summary,a')].filter((x) => x.checkVisibility()), i = b.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === b.length - 1) { e.preventDefault(); b[e.shiftKey ? b.length - 1 : 0].focus(); } } return; }
    if (e.target.matches?.('input,textarea,select') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') blaettern(1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') blaettern(-1);
  });
  addEventListener('hashchange', () => { const i = KAPITEL.findIndex((k) => k.id === location.hash.slice(1)); if (i >= 0 && i !== z.nr) gehe(i); });
  let warte, schmal = innerWidth < 900; addEventListener('resize', () => { groesse(); clearTimeout(warte); warte = setTimeout(() => { if (schmal !== (schmal = innerWidth < 900) && !z.beschaeftigt) buch.setze(kap(), liste(), merk().wahl); ansicht(standard(), 0); }, 60); });
  new MutationObserver(() => raum()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => raum()); ruhig.addEventListener('change', () => { buch.still = ruhig.matches; });
}
let dpr = Math.min(devicePixelRatio || 1, 2);
function groesse() { buch.groesse(innerWidth, innerHeight, dpr); messe(); }

/* ---------- Schleife ---------- */
let letzte = 0, langsam = 0;
function takt(jetzt) {
  requestAnimationFrame(takt); if (document.hidden) { letzte = jetzt; return; }
  const roh = (jetzt - letzte) / 1000, dt = P.klemm(roh, 0, 0.05); letzte = jetzt;
  if (roh > 0.034 && roh < 0.5) langsam++; else langsam = Math.max(0, langsam - 0.5);
  if (langsam > 45 && dpr > 1) { dpr = Math.max(1, dpr - 0.5); langsam = 0; buch.groesse(innerWidth, innerHeight, dpr); }
  schritt(dt, jetzt);
}
function schritt(dt, jetzt) {
  const alt = buch.dunkel > 0.5; if (z.demo) bildDemo(dt);
  const ruhe = z.halt || buch.still; const zeit = UNI.uZeit.value; buch.bild(dt); if (ruhe) UNI.uZeit.value = zeit;
  if (alt !== buch.dunkel > 0.5) buch.buehne.traverse((o) => o.istKarte && o.neu());
  if (szene?.bild && !ruhe) { uhr += dt; szene.bild(uhr, dt, p); if (szene.laufend) schmutzig = true; }
  nachfuehren(jetzt); buch.zeichne(); texte.bild();
}

/* ---------- Start ---------- */
function ohneGrafik() {
  document.documentElement.classList.add('ohne3d'); $('laden').remove(); const m = $('ohne3d'); m.hidden = false;
  m.innerHTML = `<h1>${wort('titel')}</h1><p>${wort('ohne3d')}</p><p>${vorbild()}</p>${liste().map((k) => `<article id="t-${k.id}">${kapitelHtml(k, { statisch: true })}</article>`).join('')}`;
}
/** Übernimmt Reglerstände nach einem Neuladen der Seite, nur bekannte und gültige Werte */
function uebernimm(d) {
  for (const [nr, m] of Object.entries(d?.je || {})) {
    const k = KAPITEL[nr]; if (!k) continue; const ziel = merk(nr); ziel.wahl = [0, 1, 2].includes(m.wahl) ? m.wahl : -1; ziel.offen = !!m.offen; ziel.beruehrt = !!m.beruehrt;
    for (const r of k.regler || []) { const v = m.p?.[r.id]; if (r.art === 'wahl' ? r.wahl.some((w) => w[0] === v) : typeof v === 'number' && v >= r.min && v <= r.max) ziel.p[r.id] = v; }
  }
  if (typeof d?.licht === 'boolean') z.licht = d.licht;
}
async function start(daten = {}) {
  setzeSprache(daten.sprache || document.documentElement.lang); beschrifteOberflaeche(); uebernimm(daten);
  const f = (v) => { $('fortschritt').value = v; }; f(30);
  try { buch = new Buch($('c')); } catch (e) { fehler.push(String(e)); return ohneGrafik(); }
  buch.still = ruhig.matches; texte = new Beschriftung(buch); buch.beiDunkel = () => kit?.t.toeneNeu();
  await Promise.race([Promise.all(['400 20px "STIX Buch"', 'italic 400 20px "STIX Buch"', '650 20px "STIX Buch"', '700 20px "Altstandard"', 'italic 20px "Altstandard"'].map((s) => document.fonts.load(s, 'Aäλ≈'))), new Promise((r) => setTimeout(r, 4000))]); f(70);
  buch.schrifteNeu(); eingaben();
  const i = Math.max(0, KAPITEL.findIndex((k) => k.id === location.hash.slice(1))); z.nr = i; p = merk().p; oberflaeche(); groesse(); raum(true);
  buch.setze(kap(), liste(), merk().wahl); buch.klappeSofort(merk().offen); baueSzene(); f(100);
  if (i > 0 || buch.still) { buch.rahme(standard(), blick(standard()), 0); buch._heben(buch.still ? 1 : 0); }
  else { buch.schliesse(); buch.rahme('einband', {}, 0); }
  requestAnimationFrame((t) => { letzte = t; schritt(0, t); $('laden').classList.add('weg'); setTimeout(() => $('laden').remove(), 700); requestAnimationFrame(takt); });
  if (i === 0 && !buch.still) { z.beschaeftigt = true; await new Promise((r) => setTimeout(r, 1500)); ansicht(standard(), 1.9); await buch.oeffne(); }
  await buch.hebe(); z.beschaeftigt = false; window.buch3d.bereit = true;
}
window.buch3d = { fehler, KAPITEL, z, gehe, wechsleSprache, setze: (id, v) => { merk().beruehrt = true; setze(id, v); }, ansicht, text, starteDemo, klappe, waehle, licht: (d) => { z.licht = d; raum(true); }, get p() { return p; }, get buch() { return buch; }, get szene() { return szene; }, get texte() { return texte; }, schritt, klartext, bereit: false };
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ je: z.je, licht: z.licht, sprache: sprache() }));
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
