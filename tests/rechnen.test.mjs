import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/rechnen.js';
import { kerne } from '../src/bild.js';
const nah = (a, b, e = 1e-6, t = '') => assert.ok(Math.abs(a - b) <= e, `${t} ${a} statt ${b}`);
const bild = (z) => ({ b: z[0].length, h: z.length, d: Float32Array.from(z.flat()) }), rnd = R.zufall(5), rausch = R.male(23, 17, () => rnd());

test('Korrelation und Faltung unterscheiden sich um die Drehung des Kernels', () => {
  const k = R.kern([[1, 2, 3], [4, 5, 6], [7, 8, 9]]), punkt = R.male(5, 5, (x, y) => (x === 2 && y === 2 ? 1 : 0));
  assert.deepEqual([...R.falte(punkt, k, 'null').d].filter(Boolean), [1, 2, 3, 4, 5, 6, 7, 8, 9]); // Faltung druckt den Kernel ab
  assert.deepEqual([...R.korreliere(punkt, k, 'null').d].filter(Boolean), [9, 8, 7, 6, 5, 4, 3, 2, 1]);
  const s = R.summanden(rausch, k, 0, 3); nah(R.summe(s.map((e) => e.gewicht * e.wert)), R.korreliere(rausch, k).d[3 * 23], 1e-5);
});
test('Rand: gespiegelt ohne Verdopplung, wiederholt, null', () => {
  assert.deepEqual([-2, -1, 0, 4, 5, 6].map((i) => R.randIndex(i, 5)), [2, 1, 0, 4, 3, 2]); assert.equal(R.randIndex(-3, 5, 'rand'), 0); assert.equal(R.randIndex(5, 5, 'null'), -1);
});
test('Gauß: Summe 1, trennbar, zwei Durchgänge addieren die Varianz', () => {
  nah(R.summe(R.gaussKern(1.7).d), 1, 1e-12); const a = R.gauss(rausch, 1.4), b = R.korreliere(rausch, R.gaussKern(1.4)); a.d.forEach((v, i) => nah(v, b.d[i], 1e-5));
  const groß = R.male(81, 81, (x, y) => (x === 40 && y === 40 ? 1 : 0)), z = R.gauss(R.gauss(groß, 3), 4), e = R.gauss(groß, 5); nah(z.d[40 * 81 + 40], e.d[40 * 81 + 40], 2e-4); let v = 0; for (let x = 0; x < 81; x++) for (let y = 0; y < 81; y++) v += z.d[y * 81 + x] * (x - 40) ** 2; nah(v, 25, 0.8);
  let s = 0; const n = R.male(200, 200, () => R.normal(rnd)), g = R.gauss(n, 2); for (const w of g.d) s += w * w; nah(Math.sqrt(s / g.d.length), 1 / (2 * Math.sqrt(Math.PI) * 2), 0.012, 'Rauschen nach Gauß'); // 1 / (2 sqrt(pi) sigma)
});
test('Median entfernt einzelne Ausreißer, Mittelwert verschmiert sie', () => { const p = R.male(9, 9, (x, y) => (x === 4 && y === 4 ? 1 : 0)); assert.equal(R.summe(R.median(p).d), 0); nah(R.korreliere(p, R.mittelKern(3)).d[40], 1 / 9); });
test('Sobel misst die Steigung einer Rampe in Grauwert je Pixel', () => { const s = R.sobel(R.male(9, 9, (x, y) => 0.1 * x - 0.05 * y)); nah(s.x.d[40], 0.1); nah(s.y.d[40], -0.05); nah(s.betrag.d[40], Math.hypot(0.1, 0.05)); });
test('Canny findet eine Stufe als eine Pixelreihe', () => { const c = R.canny(R.male(21, 21, (x) => (x < 10 ? 0.2 : 0.8)), 1, 0.05, 0.1).kanten; for (let y = 3; y < 18; y++) assert.equal(R.summe(c.d.slice(y * 21, y * 21 + 21)), 1); });
test('Otsu trennt zwei Berge und stimmt mit der vollen Suche überein', () => {
  const b = R.male(100, 100, (x) => R.klemm((x < 70 ? 0.25 : 0.7) + 0.05 * R.normal(rnd), 0, 0.999)), z = R.histogramm(b), o = R.otsu(z); assert.ok(o.schwelle > 0.36 && o.schwelle < 0.6, String(o.schwelle));
  let best = 0; for (let t = 1; t < 256; t++) { const l = [...b.d].filter((v) => v < t / 256), r = [...b.d].filter((v) => v >= t / 256); if (!l.length || !r.length) continue; const q = (a) => R.summe(a.map((v) => (Math.floor(v * 256)) / 256)) / a.length; best = Math.max(best, l.length * r.length / 1e8 * (q(l) - q(r)) ** 2); } nah(o.varianz, best, 1e-9);
});
test('Morphologie: Öffnen entfernt Kleines, Schließen füllt Löcher, beide sind idempotent', () => {
  const m = R.male(30, 20, (x, y) => ((x - 12) ** 2 + (y - 10) ** 2 < 49 && !(x === 12 && y === 10)) || (x === 26 && y === 4) ? 1 : 0, Uint8Array), e = R.element(1.5);
  assert.equal(e.length, 9); assert.equal(R.element(1).length, 5); const s = R.schliesse(m, e), o = R.oeffne(s, e); assert.equal(s.d[10 * 30 + 12], 1); assert.equal(o.d[4 * 30 + 26], 0); assert.deepEqual(R.oeffne(o, e).d, o.d); assert.deepEqual(R.schliesse(s, e).d, s.d);
});
test('Komponenten: Diagonale zählt nur bei 8 Nachbarn', () => { const m = bild([[1, 0, 0], [0, 1, 0], [0, 0, 0]]); assert.equal(R.komponenten(m, 8).n, 1); assert.equal(R.komponenten(m, 4).n, 2); });
test('Distanz stimmt mit der direkten Suche überein', () => {
  const m = R.wende(rausch, (v) => (v > 0.12 ? 1 : 0), Uint8Array), d = R.distanz(m); for (let y = 0; y < 17; y++) for (let x = 0; x < 23; x++) { let best = Infinity; for (let v = 0; v < 17; v++) for (let u = 0; u < 23; u++) if (!m.d[v * 23 + u]) best = Math.min(best, Math.hypot(u - x, v - y)); nah(d.d[y * 23 + x], best, 1e-5); }
});
test('Wasserscheide trennt zwei berührende Scheiben an der Engstelle', () => {
  const m = R.male(40, 24, (x, y) => (Math.hypot(x - 13, y - 12) < 8 || Math.hypot(x - 26, y - 12) < 8 ? 1 : 0), Uint8Array), d = R.distanz(m), g = R.gipfel(d, m, 1); assert.equal(R.komponenten(m).n, 1); assert.equal(g.length, 2);
  const s = R.leer(40, 24, Int32Array); g.forEach((q, i) => { s.d[q.y * 40 + q.x] = i + 1; }); const w = R.wasserscheide(R.wende(d, (v) => -v), s, m).marken; assert.notEqual(w.d[12 * 40 + 10], w.d[12 * 40 + 29]); assert.equal(w.d.filter((v, i) => m.d[i] && !v).length, 0); const l = w.d[12 * 40 + 17], r = w.d[12 * 40 + 22]; assert.ok(l === w.d[12 * 40 + 10] && r === w.d[12 * 40 + 29]);
});
test('IoU und Dice: Dice = 2 IoU / (1 + IoU); Instanzen werden zugeordnet', () => {
  const a = bild([[1, 1, 1, 0]]), w = bild([[0, 1, 1, 1]]), v = R.vergleich(a, w); nah(v.iou, 0.5); nah(v.dice, 2 / 3); nah(v.dice, 2 * v.iou / (1 + v.iou));
  const i = R.instanzen(bild([[1, 1, 0, 2, 2, 3]]), bild([[7, 7, 0, 8, 0, 0]]), 0.5); assert.deepEqual([i.tp, i.fp, i.fn], [2, 1, 0]); nah(i.ap, 2 / 3); assert.equal(R.instanzen(bild([[1, 1, 0, 2, 2, 3]]), bild([[7, 7, 0, 8, 0, 0]]), 0.75).tp, 1);
});
test('Kernbilder: gewünschte Zahl, berührende Paare, Wahrheit passt zur Helligkeit', () => {
  for (const saat of [1, 2, 3, 4, 5, 6]) { const k = kerne({ saat }); assert.equal(k.n, 9, `Saat ${saat}: ${k.n}`); const z = R.komponenten(k.maske).n; assert.ok(z < k.n && z >= 5, `Saat ${saat}: ${z} Flächen`); const o = R.vergleich(R.schwelle(R.gauss(k.bild, 1), R.otsu(R.histogramm(R.gauss(k.bild, 1))).schwelle), k.maske); assert.ok(o.dice > 0.9, `Saat ${saat}: Dice ${o.dice}`); }
});
