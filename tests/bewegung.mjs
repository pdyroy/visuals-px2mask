// Prüft Bewegung und Bedienung mit laufender Animation: node tests/bewegung.mjs <zielordner> <bilder|bedienung>
// Gezeichnet wird nur für Fotos, das hält den Test auch ohne Grafikkarte kurz
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { diene, ladePlaywright, STARTE } from './bild.mjs';
const ziel = process.argv[2], teil = process.argv[3] || 'bedienung'; await mkdir(ziel, { recursive: true });
const { s, url } = await diene(), { chromium } = ladePlaywright(), b = await chromium.launch(STARTE), meld = [];
const p = await (await b.newContext({ locale: 'de-DE', viewport: { width: 900, height: 600 } })).newPage();
p.on('pageerror', (e) => meld.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') meld.push(m.text().slice(0, 300)); });
// Eigene Uhr: Bilder werden von Hand weitergeschaltet, damit das Ergebnis nicht von der Rechnerlast abhängt
await p.addInitScript(() => { const r = []; window.requestAnimationFrame = (f) => r.push(f); let t = 1000; const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => (ms === 1500 ? st(f, 0, ...a) : st(f, ms, ...a)); window.__takt = async (n, ms = 40) => { for (let i = 0; i < n; i++) { t += ms; const q = r.splice(0); for (const f of q) f(t); await Promise.resolve(); await new Promise((g) => st(g, 0)); } }; });
const foto = async (n) => { if (teil !== 'bilder') return; await p.evaluate(() => { const b = window.buch3d.buch; Object.getPrototypeOf(b).zeichne.call(b); }); await p.waitForTimeout(150); await p.screenshot({ path: join(ziel, n + '.png') }); }, takt = (n) => p.evaluate((k) => window.__takt(k), n);
await p.goto(url); await p.waitForFunction(() => window.buch3d?.buch && !document.getElementById('laden')?.matches(':not(.weg)') || window.buch3d?.buch?.gr, null, { timeout: 20000 }); await p.waitForTimeout(400); await p.evaluate(() => { window.buch3d.buch.zeichne = () => {}; });
await takt(2); await foto('1-einband'); await takt(16); await foto('2-oeffnen'); await takt(30); await foto('3-aufrichten'); await takt(50); await foto('4-titel');
const pruefe = async (name, fn, arg) => { const r = await p.evaluate(fn, arg); console.log(r ? 'ok  ' : 'FEHL', name); if (!r) process.exitCode = 1; };
await pruefe('Buch ist bereit', () => window.buch3d.bereit);
await p.click('#bWeiter'); await takt(20); await foto('5-blaettern'); await takt(90); await pruefe('Kapitel 1 nach Weiter', () => window.buch3d.z.nr === 1 && !window.buch3d.z.beschaeftigt && location.hash.length > 1);
if (teil === 'bedienung') {
await p.evaluate(() => { const f = window.buch3d; f.gehe(7); }); await takt(120); await pruefe('Sprung zu Kapitel 7', () => window.buch3d.z.nr === 7 && !window.buch3d.z.beschaeftigt);
await p.fill('#r-stand', '1000'); await p.fill('#r-h', '300'); await takt(4); await pruefe('Regler wirkt', () => window.buch3d.p.stand === 100 && window.buch3d.p.h > 1);
await p.click('#r-maske-rauschen', { force: true }); await takt(8); await pruefe('Aufgabe gelöst', () => document.getElementById('aufgabe').className === 'geschafft');
await p.click('#bZurueck'); await takt(20); await takt(100); await pruefe('Zurückblättern', () => window.buch3d.z.nr === 6); await p.click('#bWeiter'); await takt(120);
await p.click('#bDemo'); await takt(40); await pruefe('Vorführung läuft', () => window.buch3d.z.demo || false); await p.keyboard.press('Escape'); await takt(30); await pruefe('Vorführung beendet', () => !window.buch3d.z.demo);
await p.click('#bText'); await takt(30); await p.click('.antwort'); await takt(40); await pruefe('Antwort öffnet Klappe', () => window.buch3d.buch.kl.offen === 1 && document.querySelector('#artikel details').open);
await p.click('#blatt .zu'); await p.click('#bInhalt'); await pruefe('Inhalt offen', () => !document.getElementById('inhalt').hidden); await p.click('[data-nr="3"]'); await takt(120); await pruefe('Inhalt springt', () => window.buch3d.z.nr === 3);
await p.click('#bLicht'); await takt(30); await pruefe('Dunkelraum', () => window.buch3d.buch.dunkel === 1);
const g = await p.evaluate(() => { const r = document.querySelector('#griffe button').getBoundingClientRect(); return { x: r.x + 22, y: r.y + 22, v: window.buch3d.p.x }; });
await p.mouse.move(g.x, g.y); await p.mouse.down(); await p.mouse.move(g.x + 60, g.y, { steps: 4 }); await p.mouse.up(); await takt(3); await pruefe('Ziehgriff ändert den Regler', (v) => window.buch3d.p.x > v, g.v);
await p.keyboard.press('ArrowRight'); await takt(120); await pruefe('Pfeiltaste blättert', () => window.buch3d.z.nr === 4);
await p.click('#bSprache'); await takt(4); await pruefe('Umschalten auf Englisch', () => document.documentElement.lang === 'en' && location.search === '?lang=en' && location.hash === '#gauss' && document.getElementById('bDemo').innerText.trim() === 'Watch');
await p.click('#bSprache'); await takt(4); await pruefe('Zurück auf Deutsch', () => document.documentElement.lang === 'de' && document.getElementById('bDemo').innerText.trim() === 'Vorführen');
}
await pruefe('keine Fehler', () => window.buch3d.fehler.length === 0); console.log(meld.join('\n')); await b.close(); s.close();
