// Prüft Bedienung mit laufender Animation, wie eine Leserin sie erlebt: node tests/bewegung.mjs
import { diene, ladePlaywright, STARTE } from './bild.mjs';
const { s, url } = await diene(), b = await ladePlaywright().chromium.launch(STARTE), meld = [];
const p = await (await b.newContext({ locale: 'de-DE', viewport: { width: 1280, height: 800 } })).newPage();
p.on('pageerror', (e) => meld.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') meld.push(m.text().slice(0, 300)); });
await p.goto(url); await p.waitForFunction(() => window.werk?.bereit, null, { timeout: 12000 }); const warte = (ms) => p.waitForTimeout(ms);
const pruefe = async (name, fn, arg) => { const r = await p.evaluate(fn, arg).catch((e) => { meld.push(String(e)); return false; }); console.log(r ? 'ok  ' : 'FEHL', name); if (!r) process.exitCode = 1; };
/** Bildschirmort eines Punkts in Matteneinheiten */
const ort = (x, y) => p.evaluate(([x, y]) => { const r = document.getElementById('c').getBoundingClientRect(), u = window.werk.papier.u; return [r.x + x * u, r.y + y * u]; }, [x, y]);
const ziehe = async (von, nach) => { await p.mouse.move(...von); await p.mouse.down(); await p.mouse.move(...nach, { steps: 5 }); await p.mouse.up(); await warte(120); };
// Titelblatt: eine Zelle aus dem Bild ziehen, das Bild ändert sich
const vorher = await p.evaluate(() => document.getElementById('c').toDataURL().length); await ziehe(await ort(4, 3), await ort(12, 17)); await warte(150); await pruefe('Titel: Stück gezogen', (v) => document.getElementById('c').toDataURL().length !== v, vorher);
await p.click('#bWeiter'); await warte(150); await pruefe('Weiter führt zu Kapitel 1', () => window.werk.z.nr === 1 && location.hash.length > 1);
await p.click('#lineal a:nth-child(8)'); await warte(200); await pruefe('Lineal springt zu Kapitel 7', () => window.werk.z.nr === 7 && location.hash === '#wasserscheide');
await p.fill('#r-stand', '1000'); await p.fill('#r-h', '300'); await warte(100); await pruefe('Regler wirken', () => window.werk.p.stand === 100 && window.werk.p.h > 1);
await p.click('#r-maske-rauschen', { force: true }); await warte(250); await pruefe('Aufgabe gelöst, Lineal merkt es', () => document.getElementById('aufgabe').className === 'geschafft' && document.querySelectorAll('#lineal .fertig').length === 1);
await p.goBack(); await warte(200); await pruefe('Zurück im Browser', () => window.werk.z.nr === 1); await p.goForward(); await warte(200);
await p.click('#bDemo'); await warte(1200); await pruefe('Vorführung läuft', () => !!window.werk.z.demo); await p.keyboard.press('Escape'); await warte(150); await pruefe('Vorführung beendet, Werte zurück', () => !window.werk.z.demo && window.werk.p.stand === 100);
await p.click('.antwort'); await warte(80); await pruefe('Antwort zeigt Begründung', () => !!document.querySelector('.warum') && document.querySelectorAll('.antwort.richtig').length === 1);
await p.click('#bInhalt'); await pruefe('Inhalt offen', () => !document.getElementById('inhalt').hidden); await p.click('#verzeichnis [data-nr="3"]'); await warte(200); await pruefe('Inhalt springt', () => window.werk.z.nr === 3 && document.getElementById('inhalt').hidden);
const f = await p.evaluate(() => window.werk.papier.flaechen[0]); await p.mouse.click(...await ort(f.x + f.b * 0.87, f.y + f.h * 0.29)); await warte(120); await pruefe('Zeigen auf das Bild setzt Spalte und Zeile', () => window.werk.p.x === 11 && window.werk.p.y === 4);
await p.click('#lineal a:nth-child(13)'); await warte(250); const g = await p.evaluate(() => { const q = window.werk.papier.griffe[0]; return { x: q.x, y: q.y, d: window.werk.p.d }; }); await ziehe(await ort(g.x, g.y), await ort(g.x + 0.4, g.y)); await pruefe('Ziehgriff ändert den Regler', (d) => window.werk.p.d > d, g.d);
await p.keyboard.press('ArrowRight'); await warte(150); await pruefe('Pfeiltaste blättert', () => window.werk.z.nr === 13); await p.focus('#regler input[type=range]'); await p.keyboard.press('ArrowRight'); await pruefe('Pfeiltaste im Regler blättert nicht', () => window.werk.z.nr === 13);
await p.click('#bMatte'); await pruefe('Matte gewendet', () => document.documentElement.dataset.matte === 'schwarz');
await p.click('#bSprache'); await warte(150); await pruefe('Englisch', () => document.documentElement.lang === 'en' && location.search === '?lang=en' && document.getElementById('bDemo').innerText.trim() === 'Watch'); await p.click('#bSprache'); await warte(120); await pruefe('Zurück auf Deutsch', () => document.documentElement.lang === 'de' && document.getElementById('bDemo').innerText.trim() === 'Vorführen');
await pruefe('keine Fehler', () => window.werk.fehler.length === 0); if (meld.length) { console.log(meld.join('\n')); process.exitCode = 1; } await b.close(); s.close();
