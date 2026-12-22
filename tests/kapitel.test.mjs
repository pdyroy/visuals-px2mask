import test from 'node:test';
import assert from 'node:assert/strict';
import { KAPITEL } from '../src/kapitel/index.js';
import { klartext, zerlege } from '../src/satz.js';
import { fassung, setzeSprache } from '../src/sprache.js';
import { DEUTSCH, KOMMA } from './fremd.mjs';

const nur = process.env.KAPITEL?.split(',');
const alle = KAPITEL.slice(1).filter((k) => !k.platzhalter && (!nur || nur.includes(k.id)));
const texte = (k) => [k.titel, k.text, k.formel, k.formelText, ...k.begriffe.flat(), k.grenze, k.frage.text, ...k.frage.antworten.map((a) => a.t), k.frage.warum, k.abb, k.aufgabe.text, k.aufgabe.lob, ...k.demo.map((d) => d.text), ...k.regler.flatMap((r) => [r.name, ...(r.wahl || []).map((w) => w[1])])];
const start = (k) => Object.fromEntries(k.regler.map((r) => [r.id, r.wert]));
function* raster(k, n) {
  const w = k.regler.map((r) => (r.art === 'wahl' ? r.wahl.map((x) => x[0]) : Array.from({ length: n }, (_, i) => { const t = i / (n - 1), v = r.log ? r.min * (r.max / r.min) ** t : r.min + (r.max - r.min) * t; return Math.min(r.max, Number((Math.round((v - r.min) / r.schritt) * r.schritt + r.min).toFixed(9))); })));
  const z = w.map(() => 0);
  for (;;) { yield Object.fromEntries(k.regler.map((r, i) => [r.id, w[i][z[i]]])); let i = 0; while (i < z.length && ++z[i] >= w[i].length) z[i++] = 0; if (i >= z.length) return; }
}
const fremd = (t) => { assert.doesNotMatch(klartext(t), DEUTSCH, `Deutsch in: ${t}`); assert.doesNotMatch(klartext(t), KOMMA, `Dezimalkomma in: ${t}`); };
/** Jeder feste Text der Urfassung hat im Block en ein Gegenstück */
function uebersetzt(k) {
  const e = k.en; assert.ok(e, 'Block en fehlt');
  for (const f of ['titel', 'text', 'formelText', 'grenze', 'abb']) assert.ok(typeof e[f] === 'string' && e[f] !== k[f], `en.${f} fehlt`);
  assert.equal(e.begriffe.length, 3); assert.ok(e.frage.text && e.frage.warum); assert.equal(e.frage.antworten.length, 3); assert.ok(e.frage.antworten.every((a) => typeof a === 'string'));
  assert.ok(e.aufgabe.text && e.aufgabe.lob); assert.equal(e.demo.length, k.demo.length, 'en.demo: Zahl der Schritte'); assert.ok(e.demo.every((d) => typeof d === 'string'));
  for (const r of k.regler) { const q = e.regler?.[r.id]; assert.ok(q?.name, `en.regler.${r.id}.name fehlt`); for (const [v, t] of r.wahl || []) assert.ok(q.wahl?.[v] !== undefined || !/\p{L}{3}/u.test(klartext(t)), `en.regler.${r.id}.wahl.${v} fehlt`); }
  if (k.quellen.some((q) => DEUTSCH.test(q.titel))) assert.ok(e.quellen, 'en.quellen fehlt');
}
for (const sprache of ['de', 'en']) for (const ur of alle) test(`Kapitel ${ur.nr} ${ur.id} ${sprache}`, () => {
  setzeSprache(sprache); const k = fassung(ur), en = sprache === 'en';
  if (en) uebersetzt(ur);
  const max = (t, n, was) => assert.ok(klartext(t).length <= n, `${was}: ${klartext(t).length} statt höchstens ${n} Zeichen: ${t}`);
  max(k.titel, 26, 'titel'); max(k.text, 410, 'text'); max(k.formel, 60, 'formel'); max(k.formelText, 155, 'formelText'); max(k.grenze, 265, 'grenze'); max(k.abb, 155, 'abb');
  assert.equal(k.begriffe.length, 3); k.begriffe.forEach((b) => max(b.join(' '), 112, 'begriff'));
  max(k.frage.text, 130, 'frage'); max(k.frage.warum, 370, 'warum'); assert.equal(k.frage.antworten.length, 3); assert.equal(k.frage.antworten.filter((a) => a.richtig).length, 1); k.frage.antworten.forEach((a) => max(a.t, 62, 'antwort'));
  max(k.aufgabe.text, 112, 'aufgabe'); max(k.aufgabe.lob, 175, 'lob');
  assert.ok(k.demo.length >= 3 && k.demo.length <= 5, 'demo'); k.demo.forEach((d) => { max(d.text, 128, 'demo'); assert.ok(d.dauer >= 3 && d.dauer <= 9); });
  assert.ok(k.regler.length >= 1 && k.regler.length <= 4); k.regler.forEach((r) => max(r.name, 21, 'regler'));
  assert.ok(k.demo.every((d) => !d.kamera) && !k.kamera && !k.buchblick, 'Kamera gibt es nicht mehr'); assert.equal(typeof ur.szene, 'function', 'szene fehlt');
  assert.ok(k.quellen.length >= 1); k.quellen.forEach((q) => assert.match(q.url, /^https:\/\//));
  for (const t of texte(k)) {
    assert.doesNotMatch(t, /[–—]|--/, `Gedankenstrich in: ${t}`);
    assert.doesNotMatch(klartext(t), /[*_^]|\[\[|\]\]/, `offene Auszeichnung in: ${t}`);
    if (en) { fremd(t); } else assert.doesNotMatch(klartext(t), /\d\.\d(?!\d\d\b)/, `Dezimalpunkt in: ${t}`);
    zerlege(t);
  }
  const ids = new Map(k.regler.map((r) => [r.id, r]));
  for (const d of k.demo) for (const [id, v] of Object.entries(d.p || {})) { const r = ids.get(id); assert.ok(r, `demo: Regler ${id} fehlt`); if (r.art === 'wahl') assert.ok(r.wahl.some((w) => w[0] === v)); else assert.ok(v >= r.min && v <= r.max, `demo: ${id}=${v}`); }
  assert.ok(!k.aufgabe.geschafft(start(k)), 'Aufgabe ist schon am Anfang gelöst');
  let geloest = false;
  for (const p of raster(k, k.regler.filter((r) => r.art !== 'wahl').length > 2 ? 41 : 201)) if (k.aufgabe.geschafft(p)) { geloest = true; break; }
  assert.ok(geloest || k.aufgabe.brauchtSzene, 'Aufgabe ist mit den Reglern nicht lösbar');
  for (const r of k.regler) if (r.format) for (let i = 0; i <= 40; i++) { const t = r.format(r.log ? r.min * (r.max / r.min) ** (i / 40) : r.min + (r.max - r.min) * i / 40); max(t, 16, 'reglerwert'); if (en) fremd(t); }
  for (const p of raster(k, 7)) {
    const w = k.werte(p), r = k.rechnung(p); assert.ok(w.length >= 2 && w.length <= 3); assert.ok(r.length >= 1 && r.length <= 2);
    for (const q of w) { max(q.name, 19, 'wert'); if (en) fremd(`${q.name} ${q.wert} ${q.einheit || ''}`); assert.doesNotMatch(String(q.wert) + (q.einheit || ''), /NaN|undefined|Infinity|[–—]/, `${q.name}: ${q.wert} bei ${JSON.stringify(p)}`); assert.ok(klartext(String(q.wert)).length <= 14, `Wert zu lang: ${q.wert}`); }
    for (const z of r) { max(z, 78, 'rechnung'); if (en) fremd(z); assert.doesNotMatch(z, /NaN|undefined|Infinity|[–—]/, `${z} bei ${JSON.stringify(p)}`); }
  }
});
