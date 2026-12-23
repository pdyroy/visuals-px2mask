// CNN: sechs echte Schichten des gelernten U-Nets, gleich groß gezeichnet. Von einem Wert der letzten Karte läuft das Blickfeld als gelber Rahmen zurück bis ins Bild
import { fest, klemm } from '../rechnen.js';
import { kerne } from '../bild.js';
import { entpacke, ausBild, faltung, relu, pool, tensor, kanal } from '../netz.js';
import { NETZE } from '../gewichte.js';
import { sag } from '../sprache.js';

const SEITE = 64;
/** Hinweg des U-Nets: s ist der Gesamtschritt vor der Schicht, halb: davor wird die Karte halbiert */
const SCHICHT = [{ n: 'a1', s: 1, ein: 1, aus: 8 }, { n: 'a2', s: 1, ein: 8, aus: 8 }, { n: 'b1', s: 2, ein: 8, aus: 16, halb: true }, { n: 'b2', s: 2, ein: 16, aus: 16 }, { n: 'c1', s: 4, ein: 16, aus: 32, halb: true }, { n: 'c2', s: 4, ein: 32, aus: 32 }];
let netz = null;
/** Alle Schichten einmal rechnen. roh: vor der ReLU, aus: danach, rang: Kanäle nach Kontrast, rueck: Gewichte für den Rückweg */
function rechne() {
  if (netz) return netz;
  const w = entpacke(NETZE.skip), z = kerne({ saat: 5, rauschen: 0.05, struktur: 0.12, liste: [
    { x: 23.5, y: 31, r: 8, hell: 0.62 }, { x: 39.5, y: 33, r: 7.6, hell: 0.56 }, { x: 11, y: 11, r: 6.6, hell: 0.7 }, { x: 51, y: 11, r: 7, hell: 0.5 }, { x: 12, y: 53, r: 7, hell: 0.52 }, { x: 52, y: 53, r: 6.4, hell: 0.68 }] });
  let t = ausBild(z.bild); for (let i = 0; i < t.d.length; i++) t.d[i] = (t.d[i] - 0.3) * 4;
  const lagen = SCHICHT.map((q) => {
    const vor = t, roh = faltung(q.halb ? pool(t) : t, w[q.n], w[q.n + 'b']), aus = relu(tensor(roh.k, roh.b, roh.h, roh.d.slice())); t = aus;
    const streu = Array.from({ length: q.aus }, (_, i) => { let m = 0, s = 0; const d = kanal(aus, i).d; for (const v of d) { m += v; s += v * v; } return s / d.length - (m / d.length) ** 2; });
    const g = w[q.n], rueck = new Float32Array(g.length); for (let a = 0; a < q.aus; a++) for (let e = 0; e < q.ein; e++) for (let i = 0; i < 9; i++) rueck[(e * q.aus + a) * 9 + i] = g[(a * q.ein + e) * 9 + 8 - i];
    return { vor, roh, aus, rueck, rang: streu.map((_, i) => i).sort((a, b) => streu[b] - streu[a]) };
  });
  return netz = { z, lagen };
}
/** Fenster je Schicht, das der Wert (ux, uy) der letzten Schicht n sieht: [x0, x1, y0, y1] in Kartenpixeln, Index -1 ist das Bild */
function fenster(roh) {
  const p = ganz(roh), n = p.schichten - 1, s = SCHICHT[n].s, ux = Math.floor((p.x - 1) / s), uy = Math.floor((p.y - 1) / s), aus = { [n]: [ux, ux, uy, uy] };
  for (let l = n; l >= 0; l--) { const f = aus[l].map((v, i) => v + (i % 2 ? 1 : -1)); aus[l - 1] = SCHICHT[l].halb ? f.map((v, i) => 2 * v + (i % 2)) : f; }
  return aus;
}
let merk = { s: '' };
/** Wie stark jedes Bildpixel den gewählten Wert ändert: Ableitung rückwärts durch alle Schichten, nur im Blickfeld gerechnet */
function einfluss(p) {
  const schluessel = `${p.schichten}|${Math.round(p.x)}|${Math.round(p.y)}|${p.kanal}`; if (merk.s === schluessel) return merk;
  const { lagen } = rechne(), n = p.schichten - 1, f = fenster(p); let g = tensor(SCHICHT[n].aus, 3, 3); g.d[lagen[n].rang[Math.round(p.kanal) - 1] * 9 + 4] = 1; let x0 = f[n][0] - 1, y0 = f[n][2] - 1;
  for (let l = n; l >= 0; l--) {
    // g liegt mit einem Pixel Rand vor, damit die umgekehrte Faltung nach außen wachsen kann
    const q = SCHICHT[l], vor = lagen[l].vor, r = q.halb ? 2 : 1; g = faltung(g, lagen[l].rueck, new Float32Array(q.ein));
    const B = g.b * r + 2, o = tensor(q.ein, B, B), X = x0 * r - 1, Y = y0 * r - 1, davor = l ? lagen[l - 1].roh : null, da = (x, y) => x >= 0 && y >= 0 && x < vor.b && y < vor.h;
    for (let a = 0, i = 0; a < q.ein; a++) for (let y = 0; y < g.h; y++) for (let x = 0; x < g.b; x++, i++) {
      let u = x0 + x, v = y0 + y; if (!da(u * r, v * r)) continue;
      if (q.halb) { let m = -Infinity, k = 0; for (let e = 0; e < 4; e++) { const w = vor.d[(a * vor.h + 2 * v + (e >> 1)) * vor.b + 2 * u + (e & 1)]; if (w > m) { m = w; k = e; } } u = 2 * u + (k & 1); v = 2 * v + (k >> 1); }
      if (davor && davor.d[(a * vor.h + v) * vor.b + u] <= 0) continue; o.d[(a * B + v - Y) * B + u - X] = g.d[i];
    }
    g = o; x0 = X; y0 = Y;
  }
  const d = new Float32Array(SEITE * SEITE); let max = 0, alles = 0; for (let y = 0; y < g.h; y++) for (let x = 0; x < g.b; x++) { const u = x0 + x, v = y0 + y; if (u < 0 || v < 0 || u >= SEITE || v >= SEITE) continue; const w = Math.abs(g.d[y * g.b + x]); d[v * SEITE + u] = w; alles += w; max = Math.max(max, w); }
  // Kleinstes Quadrat um die Mitte des Blickfelds, in dem 90 % des Einflusses liegen
  const [a, b, c, e] = f[-1], mx = (a + b) / 2, my = (c + e) / 2, halb = (b - a) / 2, ring = new Float64Array(Math.round(halb + 0.5) + 1); for (let i = 0; i < d.length; i++) if (d[i]) ring[Math.round(Math.max(Math.abs(i % SEITE - mx), Math.abs(Math.floor(i / SEITE) - my)) + 0.4)] += d[i];
  let r = 0, s = 0; while (r < ring.length - 1 && s + ring[r] < 0.9 * alles) s += ring[r++];
  return merk = { s: schluessel, d, max, breit: alles ? Math.min(b - a + 1, (b - a) % 2 ? 2 * r : 2 * r + 1) : 0 };
}
const blick = (p) => { const f = fenster(p)[-1]; return f[1] - f[0] + 1; };
const gewichte = (q) => 9 * q.ein * q.aus + q.aus, bisher = (p) => SCHICHT.slice(0, p.schichten).reduce((s, q) => s + gewichte(q), 0);
/** Liegt der Kern unter dem Punkt ganz im Blickfeld? null, wenn dort kein Kern ist */
function gefasst(p) {
  const w = rechne().z.wahr, nr = w.d[(Math.round(p.y) - 1) * SEITE + Math.round(p.x) - 1]; if (!nr) return null; const [a, b, c, e] = fenster(p)[-1];
  return w.d.every((v, i) => { const x = i % SEITE, y = (i - x) / SEITE; return v !== nr || (x >= a && x <= b && y >= c && y <= e); });
}

export default {
  id: 'cnn', titel: 'Schicht auf Schicht',
  text: 'Eine Schicht wendet viele gelernte Kernel zugleich an, jeder ergibt eine Karte. Die nächste Schicht rechnet nicht auf dem Bild, sondern auf *allen* Karten der vorigen. So verbindet sie kleine Muster zu größeren. Jeder Wert einer späteren Schicht hängt von mehr Bildpixeln ab: Sein **Blickfeld** wächst, obwohl jeder Kernel nur 3 × 3 groß ist.',
  formel: '*r* = 1 + Σ (*k* − 1) · *S*    *P* = *k*² · *ein* · *aus* + *aus*',
  formelText: '*r* Breite des Blickfelds, *k* Fenster je Schritt (Faltung 3, Verkleinern 2), *S* Verkleinerung bis dahin; *P* Gewichte aus Kanälen *ein* und *aus*',
  begriffe: [
    ['Merkmalskarte', 'Das Ergebnis eines Kernels: hell, wo sein Muster vorkommt.'],
    ['Blickfeld', 'Alle Pixel, von denen ein Wert abhängen kann. Fachwort: rezeptives Feld.'],
    ['Geteilte Gewichte', 'Ein Kernel gilt überall. Größere Bilder brauchen nicht mehr Gewichte.'],
  ],
  grenze: 'Das Blickfeld sagt nur, was ein Wert sehen *kann*. Wie viel ein Pixel wirklich zählt, zeigt das Gelb: meist die Mitte mehr als der Rand. Dieses Netz ist winzig, bekannte Bildnetze haben Millionen Gewichte. Gedrehte Zellen muss es eigens an Beispielen lernen.',
  frage: {
    text: 'Zwei 3 × 3 Faltungen folgen direkt aufeinander, ohne ReLU dazwischen. Was kann das Paar mehr als eine einzige 5 × 5 Faltung?',
    antworten: [{ t: 'Nichts, zusammen sind sie wieder eine Faltung', richtig: true }, { t: 'Es kann auch gekrümmte Grenzen zwischen Klassen lernen' }, { t: 'Es erkennt doppelt so viele Merkmale' }],
    warum: '**Nichts.** Eine Faltung ist linear, und zwei lineare Schritte lassen sich zu einem zusammenfassen: hier zu einem Kernel mit 5 × 5 Feldern. Das gilt für beliebig viele Faltungen hintereinander. Erst die ReLU dazwischen setzt Negatives auf null und macht aus der zweiten Schicht etwas Neues. Deshalb steht sie nach fast jeder Faltung.',
  },
  abb: 'Das Bild und je Schicht ein Kanal, vor 3 und 5 halbiert. Gelb: was ein Wert der letzten Karte sieht. Zeig auf eine Stelle oder zieh.',
  regler: [
    { id: 'schichten', name: 'Schichten', min: 1, max: 6, schritt: 1, wert: 6 },
    { id: 'x', name: 'Spalte *x*', min: 1, max: SEITE, schritt: 1, wert: 33 },
    { id: 'y', name: 'Zeile *y*', min: 1, max: SEITE, schritt: 1, wert: 30 },
    { id: 'kanal', name: 'Kanal', min: 1, max: 8, schritt: 1, wert: 1 },
  ],
  werte: (p) => { const q = ganz(p); return [
    { name: sag('Blickfeld', 'Receptive field'), wert: `${blick(q)} px` },
    { name: sag('90 % des Einflusses', '90 % of influence'), wert: `${einfluss(q).breit} px` },
    { name: sag('Gewichte bis hier', 'Weights so far'), wert: fest(bisher(q), 0) },
  ]; },
  rechnung: (p) => { const q = ganz(p), l = SCHICHT[q.schichten - 1], t = []; for (const v of SCHICHT.slice(0, q.schichten)) { if (v.halb) t.push(`${v.s / 2}`); t.push(`${2 * v.s}`); } return [`*r* = 1 + ${t.join(' + ')} = ${blick(q)} px`, `${sag('Schicht', 'Layer')} ${q.schichten}: 9 · ${l.ein} · ${l.aus} + ${l.aus} = ${fest(gewichte(l), 0)} ${sag('Gewichte', 'weights')}`]; },
  aufgabe: { text: 'Setz den Punkt so auf einen Kern, dass fünf Schichten reichen, um ihn ganz zu sehen.', geschafft: (p) => { const q = ganz(p); return q.schichten <= 5 && gefasst(q) === true; }, lob: 'Fünf Schichten sehen 24 × 24 Pixel, das reicht für einen Kern mit etwas Umgebung. Vier sehen nur 14 × 14, da passt kaum einer ganz hinein.' },
  demo: [
    { text: 'Eine Schicht: Jeder Wert der Karte hängt von 3 × 3 Pixeln ab. Mehr als eine Kante sieht er nicht.', dauer: 6, p: { schichten: 1, x: 33, y: 30, kanal: 1 } },
    { text: 'Jede weitere Schicht rechnet auf den Karten davor. Von der letzten Karte zurück zum Bild öffnet sich das Blickfeld.', dauer: 8, p: { schichten: 6 } },
    { text: 'Das Blickfeld wandert mit dem Punkt. Dieselben Gewichte gelten an jeder Stelle des Bildes.', dauer: 6, p: { x: 12, y: 12 } },
    { text: 'Andere Kanäle achten auf anderes. Welche Muster sie suchen, hat niemand vorgegeben.', dauer: 7, p: { x: 33, y: 30, kanal: 8 } },
  ],
  quellen: [
    { titel: 'CS231n (Stanford): Convolutional Networks', url: 'https://github.com/cs231n/cs231n.github.io/blob/master/convolutional-networks.md' },
    { titel: 'Araujo, Norris & Sim 2019: Receptive fields (Rechenprogramm)', url: 'https://github.com/google-research/receptive_field' },
  ],
  en: {
    titel: 'Layer upon layer',
    text: 'One layer applies many learned kernels at once, each gives one map. The next layer does not work on the image but on *all* maps of the layer before. This way it joins small patterns into larger ones. Each value in a later layer depends on more image pixels: its **receptive field** grows, although every kernel is only 3 × 3 in size.',
    formel: '*r* = 1 + Σ (*k* − 1) · *S*    *P* = *k*² · *in* · *out* + *out*',
    formelText: '*r* width of the receptive field, *k* window per step (convolution 3, shrinking 2), *S* shrinking so far; *P* weights from channels *in* and *out*',
    begriffe: [
      ['Feature map', 'The result of one kernel: bright where its pattern occurs.'],
      ['Receptive field', 'All pixels that a value can depend on.'],
      ['Shared weights', 'One kernel serves every position. Larger images need no more weights.'],
    ],
    grenze: 'The receptive field only says what a value *can* see. Yellow shows how much a pixel really counts: mostly the centre more than the rim. This network is tiny, well-known image networks have millions of weights. It has to learn rotated cells separately from examples.',
    frage: {
      text: 'Two 3 × 3 convolutions in a row, without ReLU in between. What can the pair do that a single 5 × 5 convolution cannot?',
      antworten: ['Nothing, together they are one convolution again', 'It can also learn curved borders between classes', 'It recognises twice as many features'],
      warum: '**Nothing.** A convolution is linear, and two linear steps can be merged into one: here into a kernel with 5 × 5 cells. The same holds for any number of convolutions in a row. Only the ReLU in between sets negative values to zero and makes the second layer something new. That is why it follows almost every convolution.',
    },
    abb: 'The image and one channel per layer, halved before 3 and 5. Yellow: what one value of the last map sees. Point at a spot or drag.',
    regler: { schichten: { name: 'Layers' }, x: { name: 'Column *x*' }, y: { name: 'Row *y*' }, kanal: { name: 'Channel' } },
    aufgabe: { text: 'Put the point on a nucleus so that five layers are enough to see all of it.', lob: 'Five layers see 24 × 24 pixels, enough for a nucleus with some surroundings. Four see only 14 × 14, hardly any nucleus fits in there.' },
    demo: [
      'One layer: each value of the map depends on 3 × 3 pixels. It sees no more than an edge.',
      'Each further layer works on the maps before it. From the last map back to the image the receptive field opens up.',
      'The receptive field moves with the point. The same weights apply at every position of the image.',
      'Other channels respond to other things. Nobody told them which patterns to look for.',
    ],
    quellen: ['CS231n (Stanford): Convolutional Networks', 'Araujo, Norris & Sim 2019: Receptive fields (code)'],
  },
  szene(k) {
    return {
      male(z, t, p) {
        const q = ganz(p), n = q.schichten, h = z.hoch, u = z.u, { z: zelle, lagen } = rechne(), f = fenster(q), e = einfluss(q), [x0, x1, y0, y1] = f[-1];
        // Bild: außerhalb des Blickfelds dunkler, darin gelb nach Einfluss
        const bild = z.druck(zelle.bild, { ...(h ? { x: 0.6, y: 1.2, b: 10.3 } : { x: 0.7, y: 1.35, b: 14.6 }), titel: sag('Bild', 'Image'), gitter: false, ton: (v, i) => { const x = i % SEITE, y = (i - x) / SEITE; return Math.min(1, v * 1.25) * (x < x0 || x > x1 || y < y0 || y > y1 ? 0.5 : 1); } });
        z.toene(bild, (i) => (e.d[i] && e.max ? ['frage', 0.9 * Math.sqrt(e.d[i] / e.max)] : null));
        // Sechs Plätze in gleicher Größe, in einer Schlange: jede Karte liegt neben ihrer Vorgängerin. Quer drei Zeilen, hochkant drei Spalten
        const b = z.feld(SEITE, SEITE, { x: 0, y: 0, b: h ? 5.1 : 5.34 }).b, platz = (l) => { const paar = l >> 1, zwei = paar % 2 ? 1 - l % 2 : l % 2; return h ? { x: [0.7, 7.45, 14.2][paar], y: [12.6, 18.75][zwei] } : { x: [17.4, 24][zwei], y: [1.35, 7.65, 13.95][paar] }; }, felder = { [-1]: bild };
        SCHICHT.forEach((s, l) => {
          const o = platz(l), m = SEITE / s.s; if (l >= n) { z.rechteck(o.x, o.y, b, b, { farbe: null, hebung: 0, rand: 'papier', px: 1, deck: 0.3 }); return; }
          const c = kanal(lagen[l].aus, lagen[l].rang[q.kanal - 1]); let max = 0; for (const v of c.d) max = Math.max(max, v);
          felder[l] = z.druck(c, { ...o, b, max: max || 1, rand: 0.12, gitter: false });
        });
        // Vom Wert in der letzten Karte zurück: Rahmen je Schicht, dazwischen die beiden äußeren Kanten
        const kasten = (l) => { const g = felder[l], m = g.nx, r = f[l].map((v) => klemm(v, 0, m - 1)), dick = Math.max(0, (9 / u - (r[1] - r[0] + 1) * g.s) / 2); return { r, dick, e: [[r[0], r[2], -1, -1], [r[1] + 1, r[2], 1, -1], [r[1] + 1, r[3] + 1, 1, 1], [r[0], r[3] + 1, -1, 1]].map(([x, y, i, j]) => { const [X, Y] = g.ecke(x, y); return [X + i * dick, Y + j * dick]; }) }; };
        const k0 = {}; for (let l = -1; l < n; l++) k0[l] = kasten(l);
        for (let l = n - 1; l >= 0; l--) { const A = k0[l].e, B = k0[l - 1].e, alle = [...A, ...B]; A.forEach((a, i) => { const c = B[i], s = alle.map(([x, y]) => (c[0] - a[0]) * (y - a[1]) - (c[1] - a[1]) * (x - a[0])); if (s.every((v) => v <= 1e-6) || s.every((v) => v >= -1e-6)) z.linie([a, c], { farbe: 'frage', px: 1.6, saum: true, deck: 0.9 }); }); }
        for (let l = n - 1; l >= -1; l--) { const { r, dick } = k0[l]; z.rahmen(felder[l], (r[0] + r[1]) / 2, (r[2] + r[3]) / 2, r[1] - r[0] + 1, { m: r[3] - r[2] + 1, dick: l < 0 ? 3.5 : 2.5, aussen: dick }); }
        for (let l = 0; l < n; l++) reiter(z, felder[l], `${l + 1}: ${felder[l].nx} × ${felder[l].nx}`, sag('Schicht', 'Layer'));
        const r = `${blick(q)}\u00a0×\u00a0${blick(q)}`, satz = [sag(`Schicht ${n} sieht ${r} Pixel`, `Layer ${n} sees ${r} pixels`), x0 < 0 || y0 < 0 || x1 >= SEITE || y1 >= SEITE ? sag('Ein Teil davon liegt außerhalb des Bildes.', 'Part of that lies outside the image.') : u < 20 && !h ? sag('Kräftiges Gelb zählt viel.', 'Strong yellow counts a lot.') : sag('Je kräftiger das Gelb, desto mehr zählt das Pixel.', 'The stronger the yellow, the more a pixel counts.')];
        if (h) z.absatz(satz[1], 11.7, z.absatz(satz[0], 11.7, 2, 7.8, { px: 17, gewicht: 700 }) + 1.6, 7.8, { px: 14 }); else { const y = bild.y + bild.h + 0.4 + 26 / u; z.text(satz[0], bild.x - 0.18, y, { px: 18, gewicht: 700 }); z.text(satz[1], bild.x - 0.18, y + 24 / u, { px: 13.5, deck: 0.9, max: 14.6 }); }
        for (let l = -1; l < n; l++) { const g = SEITE / felder[l].nx, stelle = (v) => Math.floor((v + 0.5) * g) + 1; z.zeig(felder[l], (u, v) => { k.setze('x', stelle(u)); k.setze('y', stelle(v)); }); }
      },
    };
  },
};
/** Reiter aus Papier an der oberen Kante einer Karte. Er liegt über den Fäden, damit die Schrift frei bleibt */
function reiter(z, f, kurz, wort) {
  const u = z.u, platz = f.b + 0.24 - 10 / u, lang = `${wort} ${kurz}`, t = z.textbreite(lang, 13, 700) < platz ? lang : kurz, px = Math.min(13, 13 * platz / z.textbreite(t, 13, 700)), x = f.x - 0.12, y = f.y - 0.12;
  z.rechteck(x, y - 17 / u, z.textbreite(t, px, 700) + 10 / u, 20 / u, { hebung: 0.05 }); z.text(t, x + 5 / u, y - 2.5 / u, { px, farbe: 'tinte', gewicht: 700 });
}
/** In der Vorführung sind Reglerwerte gebrochen, das Netz kennt nur ganze */
function ganz(p) { return { schichten: Math.round(p.schichten), x: Math.round(p.x), y: Math.round(p.y), kanal: Math.round(p.kanal) }; }
