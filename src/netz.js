// Kleine neuronale Netze, die im Browser rechnen. Ein Tensor ist {k, b, h, d}: k Kanäle, jeder b x h, Werte Kanal für Kanal.
// Die Gewichte in gewichte.js wurden mit lernen/lerne.py auf gerechneten Zellbildern gelernt.
export const tensor = (k, b, h, d = new Float32Array(k * b * h)) => ({ k, b, h, d });
export const ausBild = (bild) => tensor(1, bild.b, bild.h, Float32Array.from(bild.d));
/** Ein Kanal als Bild {b, h, d} */
export const kanal = (t, i) => ({ b: t.b, h: t.h, d: t.d.subarray(i * t.b * t.h, (i + 1) * t.b * t.h) });

/** Faltungsschicht mit Rand aus Nullen. g: Gewichte [aus][ein][kern][kern] hintereinander, v: Bias je Ausgang; schaltet wie jede CNN-Bibliothek den Kernel nicht um */
export function faltung(t, g, v, { kern = 3, dehnung = 1 } = {}) {
  const { k, b, h, d } = t, n = v.length, r = (kern - 1) / 2, o = tensor(n, b, h);
  for (let a = 0; a < n; a++) {
    const ziel = o.d.subarray(a * b * h, (a + 1) * b * h); ziel.fill(v[a]);
    for (let e = 0; e < k; e++) for (let j = 0; j < kern; j++) for (let i = 0; i < kern; i++) {
      const w = g[((a * k + e) * kern + j) * kern + i]; if (!w) continue;
      const dy = (j - r) * dehnung, dx = (i - r) * dehnung, y0 = Math.max(0, -dy), y1 = Math.min(h, h - dy), x0 = Math.max(0, -dx), x1 = Math.min(b, b - dx), q0 = e * b * h;
      for (let y = y0; y < y1; y++) { const z = y * b, q = q0 + (y + dy) * b + dx; for (let x = x0; x < x1; x++) ziel[z + x] += w * d[q + x]; }
    }
  }
  return o;
}
export function relu(t) { const d = t.d; for (let i = 0; i < d.length; i++) if (d[i] < 0) d[i] = 0; return t; }
/** Größter Wert aus je 2 x 2 Pixeln */
export function pool(t) {
  const { k, b, h, d } = t, B = b >> 1, H = h >> 1, o = tensor(k, B, H);
  for (let a = 0, i = 0; a < k; a++) for (let y = 0; y < H; y++) for (let x = 0; x < B; x++, i++) { const q = a * b * h + 2 * y * b + 2 * x; o.d[i] = Math.max(d[q], d[q + 1], d[q + b], d[q + b + 1]); }
  return o;
}
/** Doppelte Auflösung durch Wiederholen */
export function hoch(t) { const { k, b, h, d } = t, o = tensor(k, 2 * b, 2 * h); for (let a = 0, i = 0; a < k; a++) for (let y = 0; y < 2 * h; y++) for (let x = 0; x < 2 * b; x++, i++) o.d[i] = d[a * b * h + (y >> 1) * b + (x >> 1)]; return o; }
export function haenge(...t) { const o = tensor(t.reduce((s, q) => s + q.k, 0), t[0].b, t[0].h); let i = 0; for (const q of t) { o.d.set(q.d, i); i += q.d.length; } return o; }
/** Wahrscheinlichkeiten über die Kanäle von..bis */
export function softmax(t, von = 0, bis = t.k) {
  const n = t.b * t.h, o = tensor(bis - von, t.b, t.h);
  for (let i = 0; i < n; i++) { let m = -Infinity, s = 0; for (let a = von; a < bis; a++) m = Math.max(m, t.d[a * n + i]); for (let a = von; a < bis; a++) s += o.d[(a - von) * n + i] = Math.exp(t.d[a * n + i] - m); for (let a = 0; a < bis - von; a++) o.d[a * n + i] /= s; }
  return o;
}
export const sigmoid = (x) => 1 / (1 + Math.exp(-x));

/* ---------- Gewichte ---------- */
/** Gewichte liegen als Bytes in base64: je Feld eigener Maßstab. Gibt {name: Float32Array} zurück */
export function entpacke({ felder, daten }) {
  const roh = Uint8Array.from(atob(daten), (c) => c.charCodeAt(0)), w = new Int8Array(roh.buffer), aus = {}; let i = 0;
  for (const [name, n, s] of felder) { aus[name] = Float32Array.from(w.subarray(i, i + n), (v) => v * s); i += n; }
  return aus;
}
export const parameter = ({ felder }) => felder.reduce((s, [, n]) => s + n, 0);

/* ---------- U-Net ---------- */
/**
 * U-Net mit drei Stufen (8, 16, 32 Kanäle) für Bilder mit durch 4 teilbarer Seite.
 * skip: Seitenverbindungen benutzen (nur mit den passenden Gewichten sinnvoll).
 * Gibt alle Zwischenschritte zurück: a (volle Auflösung), b (halb), c (viertel), d, e und aus
 */
export function unet(bild, w, { skip = true } = {}) {
  const z = (t, n) => relu(faltung(relu(faltung(t, w[n + '1'], w[n + '1b'])), w[n + '2'], w[n + '2b'])), x = ausBild(bild);
  for (let i = 0; i < x.d.length; i++) x.d[i] = (x.d[i] - 0.3) * 4;
  const a = z(x, 'a'), b = z(pool(a), 'b'), c = z(pool(b), 'c'), hc = hoch(c), d = z(skip ? haenge(hc, b) : hc, 'd'), hd = hoch(d), e = z(skip ? haenge(hd, a) : hd, 'e');
  return { ein: x, a, b, c, d, e, aus: faltung(e, w.f, w.fb, { kern: 1 }) };
}
