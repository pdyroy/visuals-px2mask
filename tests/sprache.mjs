// Sammelt alle gezeichneten Texte und Bedientexte der englischen Fassung und meldet deutsche Reste und Seitenfehler.
// node tests/sprache.mjs [id ...]
import { diene, ladePlaywright, STARTE } from './bild.mjs';
import { DEUTSCH, KOMMA } from './fremd.mjs';
const nur = process.argv.slice(2), { s, url } = await diene(), b = await ladePlaywright().chromium.launch(STARTE);
const p = await (await b.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', locale: 'de-DE' })).newPage(); let fehler = 0;
p.on('pageerror', (e) => { fehler++; console.log('SEITENFEHLER', e.message); });
// zeile() malt Stück für Stück, deshalb wird der ganze Text an der Quelle mitgeschrieben
await p.goto(url + '?lang=en'); await p.waitForFunction(() => window.werk?.bereit, null, { timeout: 12000 });
await p.evaluate(() => { window.gemalt = new Set(); const f = Object.getPrototypeOf(window.werk.papier); for (const n of ['text', 'absatz']) { const alt = f[n]; f[n] = function (t, ...r) { window.gemalt.add(String(t)); return alt.call(this, t, ...r); }; } });
const ids = await p.evaluate(() => window.werk.KAPITEL.map((k) => k.id));
for (const id of ids) {
  if (nur.length && !nur.includes(id)) continue;
  const texte = await p.evaluate((id) => {
    const f = window.werk, aus = new Set(), k = f.KAPITEL.find((q) => q.id === id); window.gemalt.clear(); f.gehe(k.nr); if (k.nr) f.waehle(0);
    const lies = () => { f.schritt(0.05, performance.now() + 1e6 * Math.random()); for (const e of document.querySelectorAll('#leiste :is(legend,dt,dd,output,span,p)')) aus.add(e.textContent.trim()); };
    lies(); for (const e of document.querySelectorAll('#kopf [title],#bogen :is(p,h2,dt,dd,button,a,b,small,li),#ueber *')) { aus.add(e.textContent.trim()); if (e.title && !e.classList.contains('sprachknopf')) aus.add(e.title); }
    for (const r of k.regler || []) { const anfang = f.p[r.id]; for (const v of r.art === 'wahl' ? r.wahl.map((w) => w[0]) : [r.min, r.min + (r.max - r.min) * 0.3, r.min + (r.max - r.min) * 0.6, r.max]) { f.setze(r.id, v); lies(); } f.setze(r.id, anfang); }
    return [...aus, ...window.gemalt].filter(Boolean);
  }, id);
  const rest = texte.filter((t) => DEUTSCH.test(t.replaceAll('Deutsch', '')) || KOMMA.test(t));
  console.log(rest.length ? 'FEHLT' : 'ok', id, texte.length, 'Texte', rest.map((t) => JSON.stringify(t.slice(0, 90))).join('  ')); if (rest.length) fehler++;
}
await b.close(); s.close(); process.exit(fehler ? 1 : 0);
