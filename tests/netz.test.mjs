// Rechnen die Netze im Browser dasselbe wie beim Lernen in JAX, und taugen sie etwas?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NETZE } from '../src/gewichte.js';
import { messeKarte, GEMESSEN } from '../src/kapitel/14-training.js';
import { entpacke, unet, kodiere, dekodiere, autoencoder } from '../src/netz.js';

const { bild, proben } = JSON.parse(readFileSync(new URL('./netzproben.json', import.meta.url))), X = { b: 64, h: 64, d: Float32Array.from(Buffer.from(bild, 'base64'), (v) => v / 255) };
const gleich = (d, soll) => { const ist = Array.from(d).filter((_, i) => i % 37 === 0); assert.equal(ist.length, soll.length); let m = 0; ist.forEach((v, i) => { m = Math.max(m, Math.abs(v - soll[i])); }); assert.ok(m < 5e-3, `größte Abweichung ${m}`); };

for (const n of ['skip', 'ohne']) test(`U-Net ${n} rechnet wie in JAX`, { skip: !NETZE[n] }, () => gleich(unet(X, entpacke(NETZE[n]), { skip: n === 'skip' }).aus.d, proben[n].aus));
test('Klicknetz rechnet wie in JAX', { skip: !NETZE.klick }, () => { const w = entpacke(NETZE.klick); gleich(dekodiere(kodiere(X, w), w, 20, 30).masken.d, proben.klick.aus); });
test('Autoencoder rechnet wie in JAX', { skip: !NETZE.maske }, () => gleich(autoencoder(X, entpacke(NETZE.maske), proben.maske.zu).roh, proben.maske.aus));
test('Vorab gemessene Karte im Kapitel Training passt zu den jetzigen Gewichten', () => assert.equal(GEMESSEN[1], messeKarte(0.05)));
