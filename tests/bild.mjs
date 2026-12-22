// Bildschirmfotos eines Kapitels: node tests/bild.mjs <id[,id ...]> <zielordner> [--gross|--breit|--handy|--quer|--mittel] [--schwarz] [--setze=id:wert,id:wert] [--demo=sekunden] [--antwort=0] [--ganz] [--en] [--zeit=sekunden] [--name=zusatz] [--scharf]
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { execSync } from 'node:child_process';
const wurzel = new URL('..', import.meta.url).pathname;
export function diene() {
  const art = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
  return new Promise((r) => { const s = createServer(async (q, a) => { try { const p = normalize(decodeURIComponent(q.url.split('?')[0])); const d = await readFile(join(wurzel, p === '/' ? 'index.html' : p)); a.writeHead(200, { 'content-type': art[extname(p)] || (p === '/' ? 'text/html' : 'application/octet-stream') }); a.end(d); } catch { a.writeHead(404); a.end(); } }).listen(0, '127.0.0.1', () => r({ s, url: `http://127.0.0.1:${s.address().port}/` })); });
}
export function ladePlaywright() { const r = createRequire(import.meta.url); try { return r('playwright'); } catch { return createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); } }
export const STARTE = {};
export const GROESSEN = { handy: { width: 390, height: 844 }, quer: { width: 844, height: 390 }, mittel: { width: 760, height: 900 }, breit: { width: 1680, height: 950 }, gross: { width: 1280, height: 800 } };
if (import.meta.url === `file://${process.argv[1]}`) {
  const [ids, ziel, ...o] = process.argv.slice(2), hat = (n) => o.includes('--' + n), wert = (n) => o.find((x) => x.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
  await mkdir(ziel, { recursive: true }); const { s, url } = await diene(), { chromium } = ladePlaywright(), b = await chromium.launch(STARTE), art = Object.keys(GROESSEN).find(hat) || 'gross';
  const c = await b.newContext({ viewport: GROESSEN[art], deviceScaleFactor: hat('scharf') || art === 'handy' || art === 'quer' ? 2 : 1, colorScheme: 'light', reducedMotion: 'reduce', locale: 'de-DE' }), p = await c.newPage(); let meld = [];
  p.on('pageerror', (e) => meld.push('SEITENFEHLER ' + e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) meld.push(m.type() + ' ' + m.text().slice(0, 600)); });
  await p.goto(url + (hat('en') ? '?lang=en' : '') + '#' + ids.split(',')[0]); await p.waitForFunction(() => window.werk?.bereit, null, { timeout: 12000 }).catch((e) => meld.push('NICHT BEREIT ' + e.message));
  for (const id of ids.split(',')) {
    await p.evaluate(({ id, schwarz, setze, demo, antwort, zeit }) => {
      const f = window.werk; f.gehe(f.KAPITEL.findIndex((k) => k.id === id)); f.wende(schwarz);
      if (setze) for (const q of setze.split(',')) { const [i, v] = q.split(':'); f.setze(i, typeof f.p[i] === 'string' || isNaN(Number(v)) ? v : Number(v)); }
      if (antwort !== undefined) f.waehle(Number(antwort)); if (demo) { f.starteDemo(); for (let i = 0; i < demo * 20; i++) f.schritt(0.05, performance.now() + i * 100); }
      if (zeit) { f.z.still = false; for (let i = 0; i < zeit * 20; i++) f.schritt(0.05, performance.now() + i * 100); f.z.still = true; }
    }, { id, schwarz: hat('schwarz'), setze: wert('setze'), demo: Number(wert('demo') || 0), antwort: wert('antwort'), zeit: Number(wert('zeit') || 0) });
    await p.waitForTimeout(200); const datei = join(ziel, [id, art, hat('schwarz') && 'schwarz', hat('en') && 'en', wert('name')].filter(Boolean).join('-') + '.png'); await p.screenshot({ path: datei, fullPage: hat('ganz') });
    const f = await p.evaluate(() => ({ fehler: window.werk?.fehler, werte: document.getElementById('werte')?.innerText.replace(/\n+/g, ' '), kaestchen: window.werk.papier.u, zuBreit: document.documentElement.scrollWidth > innerWidth }));
    console.log(datei, JSON.stringify(f), meld.join('\n')); meld = [];
  }
  await b.close(); s.close();
}
