// Bildschirmfotos eines Kapitels: node tests/bild.mjs <kapitel-id> <zielordner> [--gross|--handy|--quer|--mittel] [--dunkel] [--modus=buch|figur|lesen] [--setze=id:wert,id:wert] [--demo=sekunden] [--text] [--klappe] [--en] [--zeit=sekunden]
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
export const STARTE = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
if (import.meta.url === `file://${process.argv[1]}`) {
  const [id, ziel, ...o] = process.argv.slice(2), hat = (n) => o.includes('--' + n), wert = (n) => o.find((x) => x.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
  await mkdir(ziel, { recursive: true });
  const { s, url } = await diene(), { chromium } = ladePlaywright(), b = await chromium.launch(STARTE);
  const gr = hat('handy') ? { width: 390, height: 780 } : hat('quer') ? { width: 844, height: 390 } : hat('mittel') ? { width: 720, height: 860 } : { width: 1280, height: 800 }, name = [id, hat('handy') ? 'handy' : hat('quer') ? 'quer' : hat('mittel') ? 'mittel' : 'gross', hat('dunkel') && 'dunkel', wert('modus'), hat('en') && 'en', hat('text') && 'text', wert('name')].filter(Boolean).join('-');
  const c = await b.newContext({ viewport: gr, colorScheme: 'light', reducedMotion: 'reduce', locale: 'de-DE' }), p = await c.newPage(), meld = [];
  p.on('pageerror', (e) => meld.push('SEITENFEHLER ' + e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) meld.push(m.type() + ' ' + m.text().slice(0, 600)); });
  await p.goto(url + (hat('en') ? '?lang=en#' : '#') + id); await p.waitForFunction(() => window.buch3d?.bereit, null, { timeout: 45000 }).catch((e) => meld.push('NICHT BEREIT ' + e.message));
  await p.evaluate(async ({ dunkel, modus, setze, demo, text, klappe, zeit }) => {
    const f = window.buch3d; f.z.halt = true; f.licht(dunkel);
    if (setze) for (const q of setze.split(',')) { const [i, v] = q.split(':'); f.setze(i, typeof f.p[i] === 'string' || isNaN(Number(v)) ? v : Number(v)); }
    if (modus) f.ansicht(modus, 0); if (text) f.text(true); if (klappe) f.klappe(true);
    if (demo) { const male = f.buch.zeichne; f.buch.zeichne = () => {}; f.starteDemo(); for (let i = 0; i < demo * 20; i++) f.schritt(0.05, performance.now() + i * 100); f.buch.zeichne = male; f.buch.zeichne(); }
    if (zeit) for (let i = 0; i < zeit * 20; i++) f.szene.bild?.(20 + i * 0.05, 0.05, f.p);
    f.buch.buehne.traverse((x) => x.istKarte && x.neu());
  }, { dunkel: hat('dunkel'), modus: wert('modus'), setze: wert('setze'), demo: Number(wert('demo') || 0), text: hat('text'), klappe: hat('klappe'), zeit: Number(wert('zeit') || 0) });
  await p.waitForTimeout(500); const datei = join(ziel, name + '.png'); await p.screenshot({ path: datei, timeout: 80000 });
  const f = await p.evaluate(() => ({ fehler: window.buch3d?.fehler, werte: document.getElementById('werte')?.innerText.replace(/\n+/g, ' '), draws: window.buch3d?.buch?.r.info.render.calls, dreiecke: window.buch3d?.buch?.r.info.render.triangles, quer: document.documentElement.scrollWidth > innerWidth }));
  console.log(datei, JSON.stringify(f), meld.join('\n')); await b.close(); s.close();
}
