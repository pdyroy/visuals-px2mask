// Gerechnete Mikroskopbilder mit bekannter Wahrheit. Jede Zelle ist gezeichnet, also weiß man bei jedem Pixel, wozu es gehört.
import { zufall, normal, leer, gauss, klemm, wende } from './rechnen.js';

/**
 * Fluoreszenzbild mit Zellkernen. Gibt {bild, wahr, maske, sauber, kerne} zurück; wahr trägt die Nummern 1..n.
 * n: Zahl der Kerne; r: mittlerer Radius in Pixeln; paare: so viele Kerne berühren ihren Vorgänger;
 * liste: eigene Kerne [{x, y, r, ex?, w?, hell?}] statt zufälliger, zum Beispiel für zwei Kerne mit einstellbarem Abstand;
 * hell: Helligkeit der Kerne; grund: Untergrund; gefaelle: Helligkeitsunterschied links nach rechts; psf: Unschärfe Sigma; rauschen: Streuung
 */
export function kerne({ b = 64, h = 64, n = 9, r = 7, paare = 3, saat = 1, hell = 0.62, streu = 0.16, grund = 0.12, gefaelle = 0, psf = 0.9, rauschen = 0.04, struktur = 0.18, liste: eigene = null } = {}) {
  const rnd = zufall(saat), liste = (eigene || []).map((k, i) => ({ ex: 1.1, w: 0.6 + i, hell, f: [i * 1.7, i * 2.3 + 1, i * 0.9 + 2], partner: null, ...k })), wahr = leer(b, h, Uint8Array), sauber = leer(b, h);
  const passt = (k, partner) => k.x > k.r * 0.7 && k.y > k.r * 0.7 && k.x < b - k.r * 0.7 && k.y < h - k.r * 0.7 && liste.every((q) => { const a = Math.hypot(q.x - k.x, q.y - k.y); return q === partner ? a > (q.r + k.r) * 0.78 : a > (q.r + k.r) * 1.16 + 1.5; });
  for (let versuch = 0; !eigene && liste.length < n && versuch < 4000; versuch++) {
    const q = r * (0.8 + 0.4 * rnd()), k = { r: q, ex: 1 + 0.32 * rnd(), w: rnd() * Math.PI, hell: hell + streu * (rnd() * 2 - 1), f: [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28], partner: null };
    if (liste.length && liste.filter((e) => e.partner !== null).length < paare && versuch % 3) { const i = Math.floor(rnd() * liste.length), p = liste[i], w = rnd() * 2 * Math.PI, a = (p.r + q) * 0.84; if (p.partner !== null || liste.some((e) => e.partner === i)) continue; k.x = p.x + Math.cos(w) * a; k.y = p.y + Math.sin(w) * a; k.partner = i; if (passt(k, p)) liste.push(k); } else { k.x = rnd() * b; k.y = rnd() * h; if (passt(k)) liste.push(k); }
  }
  const innen = (k, x, y) => { const dx = x - k.x, dy = y - k.y, c = Math.cos(k.w), s = Math.sin(k.w), u = (dx * c + dy * s) / Math.sqrt(k.ex), v = (-dx * s + dy * c) * Math.sqrt(k.ex), w = Math.atan2(v, u); return Math.hypot(u, v) / (k.r * (1 + 0.05 * Math.sin(3 * w + k.f[0]) + 0.04 * Math.sin(5 * w + k.f[1]))); };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < b; x++, i++) {
    let best = 1, nr = 0; liste.forEach((k, q) => { const a = innen(k, x, y); if (a < best) { best = a; nr = q + 1; } });
    wahr.d[i] = nr; const k = liste[nr - 1]; sauber.d[i] = grund + (nr ? (k.hell - grund) * (1 + struktur * (Math.sin(x * 0.9 + k.f[0]) * Math.sin(y * 0.8 + k.f[1]) + 0.5 * Math.sin((x + y) * 0.55 + k.f[2]))) * (0.86 + 0.14 * Math.sqrt(Math.max(0, 1 - best * best))) : 0) + gefaelle * (x / (b - 1) - 0.5);
  }
  const unscharf = gauss(sauber, psf), bild = wende(unscharf, (v) => klemm(v + rauschen * Math.sqrt(0.35 + v) * normal(rnd), 0, 1));
  return { bild, sauber: unscharf, wahr, maske: wende(wahr, (v) => (v ? 1 : 0), Uint8Array), kerne: liste, n: liste.length };
}
