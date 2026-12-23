// Zeichenwerkzeug: flache Bilder auf einer Schneidematte.
// Grau = gemessen (Druck), farbiges Papier = entschieden, gestrichelt = hier wird geschnitten, gelb = worauf du zeigst.
// Alle Orte in Matteneinheiten (ein Kästchen = 1), y nach unten. Schriftgrößen und Strichstärken in Bildschirmpunkten.
import { klemm } from './rechnen.js';
import { zeile, absatz, klartext } from './satz.js';

/** Farbiges Papier. 1 bis 8 für Instanzen, dazu Namen mit fester Bedeutung. Auf Abstand gerechnet, auch bei Farbsehschwäche */
export const BUNT = ['#8d9691', '#c4321c', '#076fd8', '#1dad7d', '#f09ec6', '#3ebdf4', '#4f3499', '#93a813', '#5e3f2a'];
export const NAMEN = { objekt: 1, treffer: 3, falschpositiv: 1, falschnegativ: 2, grund: 0 };
export const FEST = { frage: '#ffc61a', tinte: '#15201c', blass: '#5c6863', papier: '#ffffff', karton: '#e8ece9', linie: '#c3cbc6' };
/** Farbe zu einer Nummer oder einem Namen; alles andere gilt als CSS-Farbe */
export function farbe(m) {
  if (typeof m === 'number') return BUNT[m <= 0 ? 0 : (Math.round(m) - 1) % (BUNT.length - 1) + 1];
  return FEST[m] ?? (m in NAMEN ? BUNT[NAMEN[m]] : m);
}
const grau = (v) => { const g = Math.round(22 + 230 * klemm(v, 0, 1)); return g; };

/* ---------- Umrisse ---------- */
const UMRISSE = new WeakMap();
/** Umrisse aller Marken als geschlossene Züge entlang der Pixelkanten: Map marke → [[x, y], ...][]. Gemerkt je Datenfeld, also für Änderungen ein neues Feld anlegen */
export function umrisse(m) {
  if (UMRISSE.has(m.d)) return UMRISSE.get(m.d);
  const { b, h, d } = m, von = new Map(), aus = new Map(), W = b + 1, hier = (x, y) => (x < 0 || y < 0 || x >= b || y >= h ? 0 : d[y * b + x]);
  const kante = (k, a, e) => { let q = von.get(k); if (!q) von.set(k, q = new Map()); const l = q.get(a); if (l) l.push(e); else q.set(a, [e]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) {
    const k = hier(x, y); if (!k) continue; const p = y * W + x;
    if (hier(x, y - 1) !== k) kante(k, p, p + 1); if (hier(x + 1, y) !== k) kante(k, p + 1, p + 1 + W);
    if (hier(x, y + 1) !== k) kante(k, p + 1 + W, p + W); if (hier(x - 1, y) !== k) kante(k, p + W, p);
  }
  for (const [k, q] of von) {
    const zuege = [];
    while (q.size) {
      const [a] = q.keys(), zug = [a]; let p = a, vor = 0;
      for (;;) {
        const l = q.get(p); if (!l) break; let i = 0;
        if (l.length > 1) { const rechts = { 1: W, [W]: -1, [-1]: -W, [-W]: 1 }[vor]; i = Math.max(0, l.findIndex((e) => e - p === rechts)); } // an Ecken bei derselben Fläche bleiben
        const e = l.splice(i, 1)[0]; if (!l.length) q.delete(p); vor = e - p; p = e; if (p === a) break; zug.push(p);
      }
      const o = zug.map((v) => [v % W, Math.floor(v / W)]), n = o.length;
      zuege.push(o.filter(([x, y], i) => { const [u, v] = o[(i + n - 1) % n], [s, t] = o[(i + 1) % n]; return !((u === x && s === x) || (v === y && t === y)); }));
    }
    aus.set(k, zuege);
  }
  UMRISSE.set(m.d, aus); return aus;
}
/** Höhenlinie als geschlossene Züge in Pixelmitten: alles innen ist >= niveau. Außerhalb des Bildes gilt aussen */
export function hoehenlinie(bild, niveau, aussen = -Infinity) {
  const { b, h, d } = bild, W = b + 2, H = h + 2, w = new Float64Array(W * H).fill(aussen - niveau), nach = new Map(), ort = new Map();
  for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) w[(y + 1) * W + x + 1] = d[y * b + x] - niveau;
  for (let i = 0; i < w.length; i++) if (!Number.isFinite(w[i])) w[i] = w[i] < 0 ? -1e6 : 1e6;
  const t = (a, c) => klemm(a / (a - c), 0.001, 0.999);
  // Jeder Punkt liegt auf einer Gitterkante, ihre Nummer ist der Schlüssel: gerade = waagrecht, ungerade = senkrecht
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const i = y * W + x, a = w[i], c = w[i + 1], e = w[i + W + 1], f = w[i + W], n = (a >= 0) | (c >= 0) << 1 | (e >= 0) << 2 | (f >= 0) << 3; if (n === 0 || n === 15) continue;
    for (const [von, zu] of FAELLE[n]) {
      const k = von === 'O' ? 2 * i : von === 'U' ? 2 * (i + W) : von === 'L' ? 2 * i + 1 : 2 * i + 3;
      ort.set(k, von === 'O' ? [x - 1 + t(a, c), y - 1] : von === 'U' ? [x - 1 + t(f, e), y] : von === 'L' ? [x - 1, y - 1 + t(a, f)] : [x, y - 1 + t(c, e)]);
      nach.set(k, zu === 'O' ? 2 * i : zu === 'U' ? 2 * (i + W) : zu === 'L' ? 2 * i + 1 : 2 * i + 3);
    }
  }
  const zuege = [];
  for (const a of nach.keys()) { const zug = []; let k = a; while (nach.has(k)) { const z = nach.get(k); nach.delete(k); zug.push(ort.get(k)); k = z; } if (zug.length > 2) zuege.push(zug); }
  return zuege;
}
const FAELLE = { 1: ['LO'], 2: ['OR'], 3: ['LR'], 4: ['RU'], 5: ['LO', 'RU'], 6: ['OU'], 7: ['LU'], 8: ['UL'], 9: ['UO'], 10: ['OR', 'UL'], 11: ['UR'], 12: ['RL'], 13: ['RO'], 14: ['OL'] };

/** Ein Bild auf der Matte: Lage und Umrechnung zwischen Pixeln und Matteneinheiten */
class Feld {
  constructor(x, y, s, nx, ny) { Object.assign(this, { x, y, s, nx, ny, b: nx * s, h: ny * s }); }
  /** Mitte des Pixels (px, py) */
  mitte(px, py) { return [this.x + (px + 0.5) * this.s, this.y + (py + 0.5) * this.s]; }
  /** Linke obere Ecke des Pixels */
  ecke(px, py) { return [this.x + px * this.s, this.y + py * this.s]; }
}

export class Papier {
  constructor(leinwand) { this.c = leinwand; this.g = leinwand.getContext('2d'); this.u = 28; this.dpr = 1; this.B = 30; this.H = 20; this.hoch = false; this.flaechen = []; this.griffe = []; this.puffer = document.createElement('canvas'); }
  /** Passt Bühne und Kästchengröße an. Quer 30 x 20 Kästchen, hochkant (schmale Fenster) 20 x 24 */
  groesse(w, h, dpr = 1) {
    this.hoch = w < 560 && h > w; [this.B, this.H] = this.hoch ? [20, 24] : [30, 20];
    this.dpr = dpr; this.u = Math.max(8, Math.floor(Math.min(w / this.B, h / this.H)));
    const b = this.B * this.u, t = this.H * this.u; this.c.width = b * dpr; this.c.height = t * dpr; this.c.style.width = `${b}px`; this.c.style.height = `${t}px`;
  }
  beginne() { const { g, dpr } = this; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, this.B * this.u, this.H * this.u); this.flaechen = []; this.griffe = []; }

  /* ---------- Papier und Schatten ---------- */
  _schatten(hebung = 0.1) { const k = hebung * this.u * this.dpr, g = this.g; g.shadowColor = `rgba(4,20,14,${klemm(0.42 - hebung * 0.1, 0.18, 0.42)})`; g.shadowOffsetX = k * 0.75; g.shadowOffsetY = k; g.shadowBlur = k * 1.1; }
  _flach() { this.g.shadowColor = 'transparent'; this.g.shadowBlur = this.g.shadowOffsetX = this.g.shadowOffsetY = 0; }
  /** Rechteckiges Blatt. hebung: wie hoch es über der Matte liegt */
  rechteck(x, y, b, h, { farbe: f = 'papier', hebung = 0.09, rand = null, px = 1.5, strich = false, deck = 1 } = {}) {
    const { g, u } = this; g.save(); g.globalAlpha *= deck; if (hebung) this._schatten(hebung);
    if (f !== null) { g.fillStyle = farbe(f); g.fillRect(x * u, y * u, b * u, h * u); } this._flach();
    if (rand) { g.strokeStyle = farbe(rand); g.lineWidth = px; if (strich) g.setLineDash([6, 5]); g.strokeRect(x * u, y * u, b * u, h * u); } g.restore();
  }
  kreis(x, y, r, { farbe: f = 'papier', hebung = 0, rand = null, px = 1.5, deck = 1 } = {}) {
    const { g, u } = this; g.save(); g.globalAlpha *= deck; if (hebung) this._schatten(hebung); g.beginPath(); g.arc(x * u, y * u, r * u, 0, 7); if (f !== null) { g.fillStyle = farbe(f); g.fill(); } this._flach(); if (rand) { g.strokeStyle = farbe(rand); g.lineWidth = px; g.stroke(); } g.restore();
  }
  /** Beliebiges Stück Papier aus Punkten */
  stueck(punkte, { farbe: f = 'papier', hebung = 0.09, rand = null, px = 1.5, deck = 1 } = {}) {
    const { g, u } = this; g.save(); g.globalAlpha *= deck; if (hebung) this._schatten(hebung); g.beginPath(); punkte.forEach(([x, y], i) => (i ? g.lineTo(x * u, y * u) : g.moveTo(x * u, y * u))); g.closePath(); if (f !== null) { g.fillStyle = farbe(f); g.fill(); } this._flach(); if (rand) { g.strokeStyle = farbe(rand); g.lineWidth = px; g.lineJoin = 'round'; g.stroke(); } g.restore();
  }
  _pfad(zuege, X, Y, S) { const p = new Path2D(); for (const z of zuege) { z.forEach(([x, y], i) => (i ? p.lineTo(X + x * S, Y + y * S) : p.moveTo(X + x * S, Y + y * S))); p.closePath(); } return p; }

  /* ---------- Bilder ---------- */
  /** Teilt den Platz so, dass jedes Pixel gleich viele Bildschirmpunkte bekommt. Das Bild sitzt mittig im Platz */
  feld(nx, ny, { x, y, b, h = b * ny / nx }) {
    const e = this.u * this.dpr, roh = Math.min(b / nx, h / ny), s = roh * e >= 1 ? Math.floor(roh * e + 1e-6) / e : roh, r = (v) => Math.round(v * e) / e;
    return new Feld(r(x + (b - nx * s) / 2), r(y + (h - ny * s) / 2), s, nx, ny);
  }
  /**
   * Grauer Druck eines Bildes auf weißem Papier. Gibt das Feld zurück.
   * o: {x, y, b, h?} Platz, min, max Wertebereich, titel über dem Bild, unten unter dem Bild, rand Papierrand,
   *    gitter true/false (sonst ab 9 Punkten je Pixel), ton(v, i) eigener Grauwert 0..1, hebung
   */
  druck(bild, o) {
    const { g, u } = this, f = this.feld(bild.b, bild.h, o), { min = 0, max = 1, rand = 0.18, hebung = 0.09, ton, deck = 1 } = o, sp = f.s * u, gitter = o.gitter ?? sp >= 9;
    g.save(); g.globalAlpha *= deck; if (rand || hebung) this.rechteck(f.x - rand, f.y - rand, f.b + 2 * rand, f.h + 2 * rand, { hebung });
    this._pixel(bild.b, bild.h, (i, q, n) => { const v = grau(ton ? ton(bild.d[i], i) : (bild.d[i] - min) / (max - min || 1)); q[n] = v - 2; q[n + 1] = v; q[n + 2] = v - 1; q[n + 3] = 255; }, f);
    if (gitter) this._gitter(f); g.restore(); this._titel(f, o, rand); return f;
  }
  _pixel(b, h, setze, f) {
    const p = this.puffer, { g, u } = this; if (p.width !== b || p.height !== h) { p.width = b; p.height = h; } const c = p.getContext('2d'), d = c.createImageData(b, h); for (let i = 0; i < b * h; i++) setze(i, d.data, i * 4); c.putImageData(d, 0, 0);
    g.imageSmoothingEnabled = f.s * u * this.dpr < 1; g.drawImage(p, f.x * u, f.y * u, f.b * u, f.h * u);
  }
  _gitter(f) { const { g, u, dpr } = this; g.save(); g.fillStyle = 'rgba(255,255,255,.55)'; const w = 1 / dpr; for (let i = 1; i < f.nx; i++) g.fillRect((f.x + i * f.s) * u, f.y * u, w, f.h * u); for (let i = 1; i < f.ny; i++) g.fillRect(f.x * u, (f.y + i * f.s) * u, f.b * u, w); g.restore(); }
  // Das Bild kann schmaler sein als sein Platz, der Titel darf den Platz trotzdem ausnutzen
  _titel(f, { titel, unten, x = f.x, b = f.b }, rand = 0.18) { const max = Math.max(f.b, x + b - f.x) + 2 * rand; if (titel) this.text(titel, f.x - rand, f.y - rand - 7 / this.u, { gewicht: 700, max }); if (unten) this.text(unten, f.x - rand, f.y + f.h + rand + 17 / this.u, { px: 13.5, deck: 0.86, max }); }
  /** Leeres Blatt in der Größe eines Bildes, als Unterlage für ausgeschnittene Stücke */
  leer(nx, ny, o) { const f = this.feld(nx, ny, o), rand = o.rand ?? 0.18; this.rechteck(f.x - rand, f.y - rand, f.b + 2 * rand, f.h + 2 * rand, { farbe: o.farbe ?? 'papier', hebung: o.hebung ?? 0.09 }); this._titel(f, o, rand); return f; }
  /**
   * Farbiges Papier, entlang der Pixelkanten ausgeschnitten. marken: {b, h, d}, 0 = nichts, 1.. = Nummer oder Name.
   * farbe(m): eigene Farbe je Marke; dx, dy: Versatz je Marke in Einheiten (Zahl oder Funktion); nur: nur diese Marke
   */
  marken(f, marken, { farbe: ton = farbe, deck = 1, hebung = 0.07, dx = 0, dy = 0, nur = null, rand = null, px = 1.5 } = {}) {
    const { g, u } = this, w = (v, m) => (typeof v === 'function' ? v(m) : v);
    for (const [m, zuege] of umrisse(marken)) {
      if (nur !== null && nur !== m) continue; const p = this._pfad(zuege, (f.x + w(dx, m)) * u, (f.y + w(dy, m)) * u, f.s * u), he = w(hebung, m);
      g.save(); g.globalAlpha *= w(deck, m); if (he) this._schatten(he); const c = typeof ton === 'function' ? ton(m) : ton; g.fillStyle = farbe(c); g.fill(p, 'evenodd'); this._flach(); if (rand) { g.strokeStyle = farbe(rand); g.lineWidth = px; g.stroke(p); } g.restore();
    }
  }
  /** Schnittlinie: gestrichelt um eine Maske oder um alle Marken. laufen: Versatz der Striche, etwa die Zeit */
  schnitt(f, maske, { farbe: c = 'tinte', px = 2, laufen = 0, voll = false, nur = null } = {}) {
    const { g, u } = this; for (const [m, zuege] of umrisse(maske)) { if (nur !== null && nur !== m) continue; const p = this._pfad(zuege, f.x * u, f.y * u, f.s * u); g.save(); g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = px + 2; g.stroke(p); g.strokeStyle = farbe(c); g.lineWidth = px; if (!voll) { g.setLineDash([6, 5]); g.lineDashOffset = -laufen * 12; } g.stroke(p); g.restore(); }
  }
  /** Loch im Druck: darunter sieht man die Matte */
  loch(f, maske, { nur = null } = {}) {
    const { g, u } = this; for (const [m, zuege] of umrisse(maske)) { if (nur !== null && nur !== m) continue; const p = this._pfad(zuege, f.x * u, f.y * u, f.s * u); g.save(); g.clip(p, 'evenodd'); g.clearRect(f.x * u, f.y * u, f.b * u, f.h * u); this._schatten(0.1); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(p); g.restore(); }
  }
  /** Farbfläche je Pixel, etwa für unsichere Entscheidungen. wert(i) gibt null oder [marke, deckkraft] */
  toene(f, wert) {
    this._pixel(f.nx, f.ny, (i, q, n) => { const w = wert(i); if (!w) return; const c = farbe(w[0]); q[n] = parseInt(c.slice(1, 3), 16); q[n + 1] = parseInt(c.slice(3, 5), 16); q[n + 2] = parseInt(c.slice(5, 7), 16); q[n + 3] = 255 * klemm(w[1], 0, 1); }, f);
  }
  /** Zahlen in die Pixel schreiben. text(v, i) gibt den Text; breite: höchster Anteil am Pixel */
  zahlen(f, bild, text, { px = klemm(f.s * this.u * 0.36, 9, 17), min = 0, max = 1, farbe: c = null, breite = 0.86 } = {}) { for (let i = 0; i < bild.d.length; i++) { const v = bild.d[i], [x, y] = f.mitte(i % bild.b, Math.floor(i / bild.b)); this.text(text(v, i), x, y + px * 0.35 / this.u, { px, an: 'mitte', farbe: c ?? ((v - min) / (max - min || 1) < 0.5 ? 'papier' : 'tinte'), gewicht: 600, max: f.s * breite }); } }
  /** Gelber Rahmen um n x m Pixel, Mitte im Pixel (px, py). Zeigt, worum es gerade geht */
  rahmen(f, px, py, n = 1, { m = n, farbe: c = 'frage', dick = 3.5, strich = false, aussen = 0 } = {}) {
    const { g, u } = this, x = (f.x + (px - (n - 1) / 2) * f.s - aussen) * u, y = (f.y + (py - (m - 1) / 2) * f.s - aussen) * u, b = (n * f.s + 2 * aussen) * u, h = (m * f.s + 2 * aussen) * u;
    g.save(); g.lineJoin = 'miter'; g.strokeStyle = FEST.tinte; g.lineWidth = dick + 2.5; g.strokeRect(x, y, b, h); g.strokeStyle = farbe(c); g.lineWidth = dick; if (strich) g.setLineDash([7, 5]); g.strokeRect(x, y, b, h); g.restore();
  }
  /** Stapel gleich großer Bilder, das erste liegt vorn. Der Platz umfasst den ganzen Stapel. Gibt die Felder zurück */
  stapel(bilder, { x, y, b, dx = 0.45, dy = -0.45, titel, unten, ...o }) {
    const n = bilder.length - 1, w = b - Math.abs(dx) * n, ox = dx < 0 ? -dx * n : 0, oy = dy < 0 ? -dy * n : 0, aus = [];
    for (let i = n; i >= 0; i--) aus[i] = this.druck(bilder[i], { rand: 0.1, hebung: 0.07, ...(typeof o.je === 'function' ? o.je(i) : {}), ...o, x: x + ox + i * dx, y: y + oy + i * dy, b: w });
    if (titel) this.text(titel, x, y - 7 / this.u, { gewicht: 700, max: b }); if (unten) this.text(unten, x + ox, aus[0].y + aus[0].h + 0.1 + 17 / this.u, { px: 13.5, deck: 0.86, max: b }); return aus;
  }
  /**
   * Höhen als Schichten aus Papier: jede Schicht ist alles ab einer Höhe. Gibt das Feld zurück.
   * stufen: Zahl der Schichten zwischen von und bis; ton(t): Grau je Höhe 0..1
   */
  schichten(bild, { stufen = 8, von = 0, bis = 1, ton = (t) => 0.3 + 0.66 * t, rand = 0.18, hebung = 0.09, ...o }) {
    const { g, u, dpr } = this, f = this.leer(bild.b, bild.h, { ...o, rand, hebung }), c = (t) => { const v = grau(ton(t)); return `rgb(${v - 2},${v},${v - 1})`; };
    let q = SCHICHTEN.get(bild.d); const schl = `${stufen}|${von}|${bis}`; if (q?.schl !== schl) { const w = vergroessert(bild); q = { schl, l: Array.from({ length: stufen - 1 }, (_, i) => hoehenlinie(w, von + (bis - von) * (i + 1) / stufen)) }; SCHICHTEN.set(bild.d, q); }
    // Schatten sind teuer: einmal auf ein eigenes Blatt zeichnen, danach nur noch auflegen
    const S = f.s * u * dpr, B = Math.max(1, Math.round(bild.b * S)), H = Math.max(1, Math.round(bild.h * S)), art = `${B}|${H}|${u * dpr}|${c(0)}|${c(0.5)}|${c(1)}`;
    if (q.art !== art) {
      const blatt = document.createElement('canvas'); blatt.width = B; blatt.height = H; const k = blatt.getContext('2d'); k.fillStyle = c(0); k.fillRect(0, 0, B, H);
      this.g = k; try { q.l.forEach((zuege, i) => { k.save(); this._schatten(0.07); k.fillStyle = c((i + 1) / (stufen - 1)); k.fill(this._pfad(zuege, -0.5 * S, -0.5 * S, S), 'evenodd'); k.restore(); }); } finally { this.g = g; }
      q.art = art; q.blatt = blatt;
    }
    g.drawImage(q.blatt, f.x * u, f.y * u, f.b * u, f.h * u); return f;
  }

  /* ---------- Linien und Text ---------- */
  linie(punkte, { farbe: c = 'papier', px = 2, strich = false, pfeil = false, deck = 1, saum = false, laufen = 0, glatt = false } = {}) {
    if (punkte.length < 2) return; const { g, u } = this, P = punkte.map(([x, y]) => [x * u, y * u]); g.save(); g.globalAlpha *= deck; g.lineJoin = g.lineCap = 'round';
    const zug = () => { g.beginPath(); g.moveTo(...P[0]); if (glatt && P.length > 2) { for (let i = 1; i < P.length - 1; i++) { const m = i === P.length - 2 ? P[i + 1] : [(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2]; g.quadraticCurveTo(...P[i], ...m); } } else for (const p of P.slice(1)) g.lineTo(...p); };
    const e = P[P.length - 1], v = P[P.length - 2], w = Math.atan2(e[1] - v[1], e[0] - v[0]), k = 5 + px * 1.8, spitze = () => { g.beginPath(); g.moveTo(e[0] + Math.cos(w) * px, e[1] + Math.sin(w) * px); g.lineTo(e[0] - k * Math.cos(w - 0.45), e[1] - k * Math.sin(w - 0.45)); g.lineTo(e[0] - k * Math.cos(w + 0.45), e[1] - k * Math.sin(w + 0.45)); g.closePath(); };
    if (saum) { g.strokeStyle = g.fillStyle = saum === true ? FEST.tinte : farbe(saum); g.lineWidth = px + 2.5; zug(); g.stroke(); if (pfeil) { spitze(); g.stroke(); } }
    g.strokeStyle = g.fillStyle = farbe(c); g.lineWidth = px; if (strich) { g.setLineDash([6, 5 + px]); g.lineDashOffset = -laufen * 14; } zug(); g.stroke(); if (pfeil) { g.setLineDash([]); spitze(); g.fill(); } g.restore();
  }
  pfeil(a, b, o = {}) { const m = o.bogen ? [(a[0] + b[0]) / 2 + (b[1] - a[1]) * o.bogen, (a[1] + b[1]) / 2 - (b[0] - a[0]) * o.bogen] : null; this.linie(m ? [a, ...[0.2, 0.4, 0.6, 0.8, 0.95].map((t) => [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * m[k] + t * t * b[k])), b] : [a, b], { pfeil: true, ...o }); }
  /** Text mit Auszeichnung wie im Kapiteltext. y ist die Grundlinie. farbe: auf der Matte weiß, auf Papier tinte. Gibt die Breite in Einheiten zurück */
  text(t, x, y, { px = 15, farbe: c = 'papier', an = 'links', gewicht = 0, max = 0, deck = 1 } = {}) {
    const { g, u } = this; g.save(); g.globalAlpha *= deck; g.fillStyle = farbe(c); g.textBaseline = 'alphabetic'; const w = zeile(g, String(t), x * u, y * u, px, { ausrichtung: an, gewicht, maxBreite: max * u }); g.restore(); return w / u;
  }
  /** Mehrzeiliger Text, bricht bei breite um. Gibt die letzte Grundlinie zurück */
  absatz(t, x, y, breite, { px = 15, farbe: c = 'papier', gewicht = 0 } = {}) { const { g, u } = this; g.save(); g.fillStyle = farbe(c); g.textBaseline = 'alphabetic'; const e = absatz(g, t, x * u, y * u, px, breite * u, { gewicht }); g.restore(); return e / u; }
  textbreite(t, px = 15, gewicht = 0) { const { g } = this; g.save(); g.globalAlpha = 0; const w = zeile(g, String(t), 0, -999, px, { gewicht }); g.restore(); return w / this.u; }
  /** Schild aus Papier mit Text, Mitte bei (x, y). zu: Punkt, auf den es zeigt */
  schild(t, x, y, { zu = null, px = 14, farbe: c = 'papier', schrift = null, gewicht = 600 } = {}) {
    const b = this.textbreite(t, px, gewicht) + 16 / this.u, h = (px + 11) / this.u; x = klemm(x, b / 2 + 0.1, this.B - b / 2 - 0.1); y = klemm(y, h / 2 + 0.1, this.H - h / 2 - 0.1);
    if (zu) { this.linie([[klemm(zu[0], x - b / 2 + 0.2, x + b / 2 - 0.2), y], zu], { farbe: 'papier', px: 2, saum: true }); this.kreis(...zu, 4 / this.u, { rand: 'tinte' }); }
    this.rechteck(x - b / 2, y - h / 2, b, h, { farbe: c, hebung: 0.07 }); this.text(t, x, y + px * 0.35 / this.u, { px, an: 'mitte', farbe: schrift ?? (c === 'papier' || c === 'frage' || c === 'karton' ? 'tinte' : 'papier'), gewicht });
  }

  /** Zeichenerklärung in einer Zeile: [[farbe, text], ...]. Rückt nach links, wenn sie sonst von der Matte liefe. Gibt die rechte Kante zurück */
  legende(liste, x, y, { px = 13.5, farbe: c = 'papier' } = {}) { const lang = liste.reduce((s, [, t]) => s + this.textbreite(t, px) + 37 / this.u, -18 / this.u); x = Math.max(0.1, Math.min(x, this.B - 0.1 - lang)); for (const [f, t] of liste) { const k = 12 / this.u; this.rechteck(x, y - k + 1 / this.u, k, k, { farbe: f, hebung: 0 }); x += k + 7 / this.u; x += this.text(t, x, y, { px, farbe: c }) + 18 / this.u; } return x; }

  /* ---------- Diagramme ---------- */
  /**
   * Diagramm auf einem Blatt. wx, wy: Wertebereiche; nx, ny: Achsennamen; mx, my: Marken [[wert, text], ...]; log: logarithmische x-Achse.
   * Gibt {X, Y, kurve, flaeche, balken, senkrecht, waagrecht, punkt, text} zurück, alle mit Werten statt Orten
   */
  diagramm({ x, y, b, h, titel, wx = [0, 1], wy = [0, 1], nx = '', ny = '', mx = [], my = [], log = false, hebung = 0.09 }) {
    const Z = this, u = this.u; this.rechteck(x, y, b, h, { hebung }); if (titel) this.text(titel, x, y - 7 / u, { gewicht: 700, max: b });
    const l = x + (my.length ? Math.max(...my.map(([, t]) => this.textbreite(t, 12.5))) + 14 / u : 12 / u), r = x + b - 14 / u, o = y + (ny ? 27 : 14) / u, un = y + h - ((mx.length ? 18 : 6) + (nx ? 17 : 0) + 4) / u, T = (v) => (log ? Math.log(v / wx[0]) / Math.log(wx[1] / wx[0]) : (v - wx[0]) / (wx[1] - wx[0]));
    const X = (v) => l + (r - l) * T(v), Y = (v) => un - (un - o) * (v - wy[0]) / (wy[1] - wy[0]), innen = (fn) => { const { g } = Z; g.save(); g.beginPath(); g.rect(l * u, (o - 0.1) * u, (r - l) * u + 1, (un - o + 0.2) * u); g.clip(); fn(); g.restore(); };
    for (const [v, t] of my) { this.linie([[l, Y(v)], [r, Y(v)]], { farbe: 'linie', px: 1 }); this.text(t, l - 5 / u, Y(v) + 4.5 / u, { px: 12.5, an: 'rechts', farbe: 'blass' }); }
    this.linie([[l, un], [r, un]], { farbe: 'tinte', px: 1.5 }); for (const [v, t] of mx) { this.linie([[X(v), un], [X(v), un + 5 / u]], { farbe: 'tinte', px: 1.5 }); this.text(t, X(v), un + 17 / u, { px: 12.5, an: 'mitte', farbe: 'blass' }); }
    if (nx) this.text(nx, r, y + h - 7 / u, { px: 13, an: 'rechts', farbe: 'tinte' }); if (ny) this.text(ny, x + 9 / u, y + 17 / u, { px: 13, farbe: 'tinte' });
    const P = (q) => (typeof q === 'function' ? Array.from({ length: 121 }, (_, i) => { const t = i / 120, v = log ? wx[0] * (wx[1] / wx[0]) ** t : wx[0] + (wx[1] - wx[0]) * t; return [v, q(v)]; }) : q).map(([a, c]) => [X(a), Y(c)]);
    return {
      X, Y, l, r, o, u: un, innen,
      kurve: (q, w = {}) => innen(() => Z.linie(P(q), { farbe: 'tinte', px: 2.2, ...w })),
      flaeche: (q, { fuss = wy[0], ...w } = {}) => innen(() => { const p = P(q); Z.stueck([[p[0][0], Y(fuss)], ...p, [p[p.length - 1][0], Y(fuss)]], { farbe: 'karton', hebung: 0, ...w }); }),
      /** Balken aus Werten, gleichmäßig über die x-Achse. ton(i): Farbe */
      balken: (w, { ton = () => 'blass', luecke = 0.12, fuss = 0 } = {}) => innen(() => { const s = (r - l) / w.length; Array.from(w).forEach((v, i) => { const a = Y(v), c = Y(fuss); if (Math.abs(a - c) * u > 0.3) Z.rechteck(l + (i + luecke / 2) * s, Math.min(a, c), s * (1 - luecke), Math.abs(a - c), { farbe: ton(i), hebung: 0 }); }); }),
      senkrecht: (v, { name, strich = true, farbe: c = 'tinte', px = 2.2 } = {}) => { Z.linie([[X(v), o - 0.1], [X(v), un]], { farbe: c, px, strich }); if (name) Z.text(name, klemm(X(v), l + Z.textbreite(name, 13, 700) / 2, r - Z.textbreite(name, 13, 700) / 2), o - 0.1 - 5 / u, { px: 13, an: 'mitte', farbe: 'tinte', gewicht: 700 }); },
      waagrecht: (v, { name, strich = true, farbe: c = 'tinte', px = 2.2 } = {}) => { Z.linie([[l, Y(v)], [r, Y(v)]], { farbe: c, px, strich }); if (name) Z.text(name, r, Y(v) - 6 / u, { px: 13, an: 'rechts', farbe: 'tinte', gewicht: 700 }); },
      punkt: (a, c, { farbe: f = 'frage', r: gr = 6, rand = 'tinte' } = {}) => Z.kreis(X(a), Y(c), gr / u, { farbe: f, rand, px: 1.8 }),
      text: (t, a, c, w = {}) => Z.text(t, X(a), Y(c), { px: 13, farbe: 'tinte', ...w }),
    };
  }

  /* ---------- Anfassen ---------- */
  /** Macht ein Feld anklickbar und ziehbar: fn(px, py, art) mit ganzen Pixeln, art 'start' oder 'zug' */
  zeig(f, fn, { name = '' } = {}) { this.flaechen.push({ x: f.x, y: f.y, b: f.b, h: f.h, fn: (x, y, art) => fn(klemm(Math.floor((x - f.x) / f.s), 0, f.nx - 1), klemm(Math.floor((y - f.y) / f.s), 0, f.ny - 1), art), name }); }
  /** Beliebige Fläche {x, y, b, h}: fn(x, y, art) mit Orten auf der Matte */
  zeigFrei(x, y, b, h, fn) { this.flaechen.push({ x, y, b, h, fn }); }
  /** Ziehgriff. ziehe(dx, dy) bekommt den Weg seit dem Anfassen in Einheiten; start() wird beim Anfassen gerufen und merkt den Anfangswert */
  griff(x, y, { richtung = 'x', start }) {
    const { g, u } = this, r = 13; this.griffe.push({ x, y, start }); this.kreis(x, y, r / u, { hebung: 0.1, rand: 'tinte', px: 2 }); g.save(); g.translate(x * u, y * u); if (richtung === 'y') g.rotate(Math.PI / 2); g.strokeStyle = FEST.tinte; g.lineWidth = 2; g.lineCap = g.lineJoin = 'round'; g.beginPath();
    const arme = richtung === 'xy' ? [0, 1, 2, 3] : [0, 2]; for (const a of arme) { const c = Math.cos(a * Math.PI / 2), s = Math.sin(a * Math.PI / 2), q = (i, j) => [i * c - j * s, i * s + j * c]; g.moveTo(...q(2, 0)); g.lineTo(...q(8, 0)); g.moveTo(...q(5, -3)); g.lineTo(...q(8, 0)); g.lineTo(...q(5, 3)); } g.stroke(); g.restore();
  }
  /** Was liegt unter dem Zeiger (Bildschirmpunkte in der Leinwand)? */
  unter(px, py) {
    const x = px / this.u, y = py / this.u; let best = null, weit = 24 / this.u; for (const q of this.griffe) { const w = Math.hypot(q.x - x, q.y - y); if (w < weit) { weit = w; best = q; } } if (best) return { griff: best, x, y };
    for (let i = this.flaechen.length - 1; i >= 0; i--) { const f = this.flaechen[i]; if (x >= f.x && y >= f.y && x <= f.x + f.b && y <= f.y + f.h) return { flaeche: f, x, y }; } return null;
  }
}
const SCHICHTEN = new WeakMap();
/** Ein Pixel Rand wiederholt, damit Schichten bis zur Bildkante reichen */
function vergroessert(bild) { const b = bild.b + 2, h = bild.h + 2, d = new Float32Array(b * h); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < b; x++, i++) d[i] = bild.d[klemm(y - 1, 0, bild.h - 1) * bild.b + klemm(x - 1, 0, bild.b - 1)]; return { b, h, d }; }
export { klartext };
