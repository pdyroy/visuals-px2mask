// Titelblatt: ein Mikroskopbild, aus dem man die Zellen herausziehen kann. Die Umrisse sind live gerechnet

/** Nur die Marken behalten, für die behalte(m) gilt. Gemerkt, solange sich die Auswahl nicht ändert */
const merk = new Map();
function wendeNur(marken, behalte) { const d = marken.d.map((m) => (m && behalte(m) ? m : 0)), s = [...new Set(d)].sort((a, b) => a - b).join(); if (!merk.has(s)) merk.set(s, { b: marken.b, h: marken.h, d }); return merk.get(s); }

export default {
  id: 'titel', titel: 'Vom Pixel zur Maske', abb: 'Zieh die Zellen aus dem Bild. Die gestrichelten Umrisse hat der Rechner eben gefunden: glätten, Schwelle, Wasserscheide.',
  en: { titel: 'From Pixel to Mask', abb: 'Pull the cells out of the image. The computer has just found the dashed outlines: smoothing, threshold, watershed.' },
  szene(k) {
    // Wirklich gerechnet: glätten, Otsu, Abstand, Wasserscheide. Jede Zelle ist danach ein Stück Papier zum Verschieben
    const { gauss, otsu, histogramm, schwelle, distanz, gipfel, wasserscheide, wende, leer } = k.R, N = 96, bild = k.B.kerne({ b: N, h: N, n: 13, r: 10, paare: 5, saat: 23, rauschen: 0.05, psf: 1.1 }).bild;
    const glatt = gauss(bild, 1.4), maske = schwelle(glatt, otsu(histogramm(glatt)).schwelle), D = gauss(distanz(maske), 1), marken = leer(N, N, Int32Array); gipfel(D, maske, 0.8).forEach((q, i) => { marken.d[q.y * N + q.x] = i + 1; });
    const zellen = wasserscheide(wende(D, (v) => -v), marken, maske).marken, mitte = new Map(); zellen.d.forEach((m, i) => { if (m) { const q = mitte.get(m) || [0, 0, 0]; q[0] += i % N; q[1] += Math.floor(i / N); q[2]++; mitte.set(m, q); } });
    const lage = new Map(); let faellt = null, griffAb = null, fertig = false;
    return {
      laufend: true,
      male(z, t) {
        const f = z.druck(bild, z.hoch ? { x: 0.6, y: 1, b: 18.8 } : { x: 0.6, y: 0.8, b: 18.4 });
        // Zu Beginn liegen ein paar Zellen schon neben dem Bild
        if (!fertig) { fertig = true; const orte = z.hoch ? [[4, 21.6], [10, 22], [16, 21.6]] : [[22.6, 3.2], [26.8, 6.6], [22.4, 10.2], [27, 13.6], [22.8, 17]]; [...mitte].map(([m, q]) => [m, f.mitte(q[0] / q[2], q[1] / q[2])]).sort((a, b) => b[1][0] - a[1][0]).filter((_, i) => i % 2 === 0).slice(0, orte.length).sort((a, b) => a[1][1] - b[1][1]).forEach(([m, [x, y]], i) => lage.set(m, [orte[i][0] - x, orte[i][1] - y])); }
        z.loch(f, wendeNur(zellen, (m) => lage.has(m))); z.schnitt(f, wendeNur(zellen, (m) => !lage.has(m)), { laufen: t });
        z.marken(f, wendeNur(zellen, (m) => lage.has(m)), { dx: (m) => lage.get(m)[0], dy: (m) => lage.get(m)[1], hebung: (m) => (faellt === m ? 0.32 : 0.12) });
        z.zeigFrei(0, 0, z.B, z.H, (x, y, art) => {
          if (art === 'start') {
            faellt = null; for (const m of [...lage.keys(), ...mitte.keys()].reverse()) { const [dx, dy] = lage.get(m) || [0, 0], px = Math.floor((x - dx - f.x) / f.s), py = Math.floor((y - dy - f.y) / f.s); if (px >= 0 && py >= 0 && px < N && py < N && zellen.d[py * N + px] === m) { faellt = m; griffAb = [x - dx, y - dy]; lage.delete(m); lage.set(m, [dx, dy]); break; } }
          } else if (faellt) lage.set(faellt, [x - griffAb[0], y - griffAb[1]]);
        });
      },
      los() { if (faellt) { const [dx, dy] = lage.get(faellt); if (Math.hypot(dx, dy) < 0.7) lage.delete(faellt); faellt = null; } },
    };
  },
};
