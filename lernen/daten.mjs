// Schreibt gerechnete Zellbilder zum Lernen: node lernen/daten.mjs <ziel.bin> <erste Saat> <Anzahl>
// Je Bild 4096 Byte Grauwert (0 bis 255), danach 4096 Byte Nummer des Kerns
import { writeFileSync } from 'node:fs';
import { kerne } from '../src/bild.js';
import { zufall } from '../src/rechnen.js';
const [ziel, von, n] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4])], aus = new Uint8Array(n * 8192);
/** Streubreite der Lernbilder. Was außerhalb liegt, hat das Netz nie gesehen */
export function lernbild(saat) {
  const z = zufall(saat + 77777), u = (a, b) => a + (b - a) * z();
  return kerne({ saat, n: Math.round(u(5, 12)), r: u(5.2, 8.6), paare: Math.round(u(1, 5)), hell: u(0.4, 0.8), streu: u(0.04, 0.18), grund: u(0.05, 0.22), gefaelle: u(-0.16, 0.16), psf: u(0.6, 1.3), rauschen: u(0.01, 0.09), struktur: u(0.05, 0.25) });
}
for (let i = 0; i < n; i++) { const k = lernbild(von + i); for (let j = 0; j < 4096; j++) { aus[i * 8192 + j] = Math.round(k.bild.d[j] * 255); aus[i * 8192 + 4096 + j] = k.wahr.d[j]; } }
writeFileSync(ziel, aus);
