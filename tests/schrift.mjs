// Prüft die Schrift auf der Matte in allen Größen: mindestens 12 Punkte, nichts außerhalb, nichts übereinander.
// node tests/schrift.mjs [id ...] [--gross|--breit|--handy|--quer|--mittel]   ohne Größe laufen alle, je Kapitel Start, Reglerenden und jeder Vorführschritt, deutsch und englisch
import { diene, ladePlaywright, GROESSEN } from './bild.mjs';
const o = process.argv.slice(2), ids = o.filter((x) => !x.startsWith('--')), arten = Object.keys(GROESSEN).filter((a) => o.includes('--' + a));
const { s, url } = await diene(), b = await ladePlaywright().chromium.launch(); let schlecht = 0;
for (const art of arten.length ? arten : Object.keys(GROESSEN)) for (const lang of ['de', 'en']) {
  const c = await b.newContext({ viewport: GROESSEN[art], deviceScaleFactor: art === 'handy' || art === 'quer' ? 2 : 1, reducedMotion: 'reduce' }), p = await c.newPage(); p.on('pageerror', (e) => { schlecht++; console.log('SEITENFEHLER', e.message); });
  await p.goto(url + `?lang=${lang}`); await p.waitForFunction(() => window.werk?.bereit, null, { timeout: 20000 });
  const l = await p.evaluate((ids) => {
    const f = window.werk, z = f.papier, P = Object.getPrototypeOf(z), alt = P.text, aus = []; let T = [], uhr = 1e7;
    P.text = function (t, x, y, w = {}) { const e = alt.call(this, t, x, y, w); if (this.g === z.g) { const voll = this.textbreite(t, w.px ?? 15, w.gewicht ?? 0), px = (w.px ?? 15) * (voll ? e / voll : 1); T.push({ t: String(t), x: w.an === 'mitte' ? x - e / 2 : w.an === 'rechts' ? x - e : x, y: y - 0.72 * px / this.u, b: e, h: 0.95 * px / this.u, px }); } return e; };
    const pruefe = (id, wo) => {
      f.schritt(0.05, uhr += 1e4); T = []; f.male(); const l = T.filter((q) => q.b > 0 && q.t.trim()), e = 1 / z.u, sag = (x) => aus.push(`${id} ${wo}: ${x}`);
      for (const q of l) { if (q.px < 11.5) sag(`klein ${q.px.toFixed(1)} "${q.t}"`); if (q.x < -e || q.y < -e || q.x + q.b > z.B + e || q.y + q.h > z.H + e) sag(`außerhalb "${q.t}"`); }
      l.forEach((a, i) => l.slice(i + 1).forEach((c) => { if (a.t !== c.t && a.x + e < c.x + c.b && c.x + e < a.x + a.b && a.y + e < c.y + c.h && c.y + e < a.y + a.h) sag(`übereinander "${a.t}" und "${c.t}"`); }));
    };
    f.KAPITEL.forEach((k, nr) => {
      if (ids.length && !ids.includes(k.id)) return; f.gehe(nr); const R = k.regler || [], grund = () => R.forEach((r) => f.setze(r.id, r.wert)); grund(); pruefe(k.id, 'Start');
      for (const r of R) for (const v of r.art === 'wahl' ? r.wahl.map((w) => w[0]) : [r.min, r.max]) { grund(); f.setze(r.id, v); pruefe(k.id, `${r.id}=${v}`); }
      grund(); (k.demo || []).forEach((d, i) => { for (const [a, v] of Object.entries(d.p || {})) f.setze(a, v); pruefe(k.id, `Schritt ${i + 1}`); }); f.setze && grund();
    }); return [...new Set(aus)];
  }, ids);
  schlecht += l.length; console.log(`${l.length ? 'FEHL' : 'ok  '} ${art} ${lang}`); for (const x of l) console.log('     ' + x); await c.close();
}
await b.close(); s.close(); process.exit(schlecht ? 1 : 0);
