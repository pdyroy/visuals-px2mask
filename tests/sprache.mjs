// Sammelt alle Schilder, Kartentexte und Bedientexte der englischen Fassung und meldet deutsche Reste.
// node tests/sprache.mjs [id ...]
import { diene, ladePlaywright, STARTE } from './bild.mjs';
import { DEUTSCH, KOMMA } from './fremd.mjs';
const nur = process.argv.slice(2), { s, url } = await diene(), b = await ladePlaywright().chromium.launch(STARTE);
const p = await (await b.newContext({ viewport: { width: 640, height: 420 }, reducedMotion: 'reduce', locale: 'de-DE' })).newPage(); let fehler = 0;
p.on('pageerror', (e) => { fehler++; console.log('SEITENFEHLER', e.message); });
await p.addInitScript(() => { window.gemalt = new Set(); const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...r) { window.gemalt.add(String(t)); return f.call(this, t, ...r); }; });
await p.goto(url + '?lang=en'); await p.waitForFunction(() => window.buch3d?.bereit, null, { timeout: 45000 });
const ids = await p.evaluate(() => { const f = window.buch3d; f.buch.zeichne = () => {}; return f.KAPITEL.map((k) => k.id); });
for (const id of ids) {
  if (nur.length && !nur.includes(id)) continue;
  const texte = await p.evaluate(async (id) => {
    const f = window.buch3d, aus = new Set(), k = f.KAPITEL.find((q) => q.id === id); if (k.nr) window.gemalt.clear(); await f.gehe(k.nr, { sofort: true });
    const lies = () => { f.schritt(0.05, performance.now() + 1e6 * Math.random()); for (const e of document.querySelectorAll('#schilder span,#dock :is(button,label,legend,dt,dd,output,#aufgabe,.kopf)')) aus.add(e.textContent.trim()); };
    lies(); if (k.nr) { f.text(true); for (const e of document.querySelectorAll('#artikel :is(p,h2,h3,dt,dd,button,a,b,small,summary)')) aus.add(e.textContent.trim()); f.text(false); }
    for (const r of k.regler || []) { const anfang = f.p[r.id]; for (const v of r.art === 'wahl' ? r.wahl.map((w) => w[0]) : [r.min, r.min + (r.max - r.min) * 0.3, r.min + (r.max - r.min) * 0.6, r.max]) { f.setze(r.id, v); lies(); } f.setze(r.id, anfang); }
    f.buch.buehne.traverse((x) => x.istKarte && x.neu()); return [...aus, ...window.gemalt].filter(Boolean);
  }, id);
  const rest = texte.filter((t) => DEUTSCH.test(t.replace('Deutsch', '')) || KOMMA.test(t));
  console.log(rest.length ? 'FEHLT' : 'ok', id, texte.length, 'Texte', rest.map((t) => JSON.stringify(t.slice(0, 90))).join('  ')); if (rest.length) fehler++;
}
await b.close(); s.close(); process.exit(fehler ? 1 : 0);
