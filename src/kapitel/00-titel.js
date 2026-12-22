// Titelbild: ein Mikroskopbild als Relief. Ein Zaun wandert darüber, hinter ihm hat jede Zelle ihre Farbe.
import { sag } from '../sprache.js';

export default {
  id: 'titel', titel: 'Vom Pixel zur Maske', abb: 'Jede Säule ist ein Pixel, ihre Höhe der Grauwert. Hinter dem Zaun gehört jedes Pixel zu einer Zelle. Tippe links auf ein Kapitel.',
  en: { titel: 'From Pixel to Mask', abb: 'Each column is a pixel, its height the grey value. Behind the fence every pixel belongs to a cell. Tap a chapter on the left.' },
  buchblick: { hoehe: 42 },
  kamera: { hoehe: 30, drehung: -16, breite: 17, oben: 5 },
  szene(k) {
    const N = 48, z = k.B.kerne({ b: N, h: N, n: 9, r: 6, paare: 4, saat: 12, rauschen: 0.03 }), B = 15.5, T = 11, H = 4.6;
    const s = k.zeige(k.m.saeulen(N, N, { b: B, t: T })), zaun = k.zeige(k.t.quader(0.09, H + 0.5, T + 0.6, { glas: true, px: 1.5 })); s.position.z = zaun.position.z = -1.2;
    k.schild(sag('Grauwerte', 'Grey values'), [B * 0.42, 3.4, -4], { dx: 40, dy: -60 }); k.schild(sag('Segmente', 'Segments'), [-B * 0.42, 3, -5], { dx: -30, dy: -50 });
    let alt = -1;
    return {
      bild(t) {
        const f = 0.5 - 0.42 * Math.cos(t * 0.35), x0 = Math.round(f * N); zaun.position.set((f - 0.5) * B, (H + 0.5) / 2, -1.2); if (x0 === alt) return; alt = x0;
        s.setze((x, y, i) => ({ h: 0.05 + z.bild.d[i] * H, grau: z.bild.d[i], marke: x < x0 ? z.wahr.d[i] : 0 }));
      },
    };
  },
};
