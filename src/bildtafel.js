// Bilder als Gegenstände: Tafeln mit einzelnen Pixeln und Säulen, deren Höhe der Grauwert ist.
// Regel des Buchs: Bilder und Dinge sind Tusche und Grau, nur eine Entscheidung (Marke, Segment) hat Farbe.
import * as THREE from 'three';
import { UNI } from './tusche.js';
import { rgb } from './farbe.js';
import { klemm } from './rechnen.js';

/** Rand zwischen verschiedenen Marken: true, wenn ein Nachbar eine andere Nummer trägt */
const amRand = (m, x, y) => { const { b, h, d } = m, v = d[y * b + x]; return (x > 0 && d[y * b + x - 1] !== v) || (x < b - 1 && d[y * b + x + 1] !== v) || (y > 0 && d[(y - 1) * b + x] !== v) || (y < h - 1 && d[(y + 1) * b + x] !== v); };

export class Bildtafel {
  constructor(tusche) { this.t = tusche; }

  /**
   * Tafel b x h aus nx x ny Pixeln, steht in der xy-Ebene, Mitte im Ursprung, Zeile 0 oben.
   * grau(bild, {min, max}) zeigt Werte, marken(bild, nummern, {deck, rand}) legt Farbe auf das Graubild, farben((x, y, i) => [r, g, b]) setzt alles selbst.
   * ort(x, y) gibt die Lage eines Pixels auf der Tafel; glatt: weich vergrößern statt Pixel zeigen; rahmen: Tuscherand
   */
  tafel(b, h, { nx = 64, ny = 64, glatt = false, rahmen = true, px = 1.8, dicke = 0.08, alpha = 1 } = {}) {
    const daten = new Uint8Array(nx * ny * 4).fill(255), tex = new THREE.DataTexture(daten, nx, ny, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = glatt ? THREE.LinearFilter : THREE.NearestFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const g = new THREE.Group(), flaeche = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ map: tex, fog: false, side: THREE.DoubleSide, transparent: alpha < 1, opacity: alpha, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    flaeche.position.z = dicke / 2 + 0.004; g.add(flaeche); g.flaeche = flaeche; g.nx = nx; g.ny = ny;
    if (rahmen) g.add(this.t.quader(b + 0.12, h + 0.12, dicke, { px, kantePx: 1 }));
    const setze = (i, r, gr, bl) => { const x = i % nx, y = (i - x) / nx, q = ((ny - 1 - y) * nx + x) * 4; daten[q] = klemm(r, 0, 1) * 255; daten[q + 1] = klemm(gr, 0, 1) * 255; daten[q + 2] = klemm(bl, 0, 1) * 255; };
    g.farben = (fn) => { for (let y = 0, i = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) { const [r, gr, bl] = fn(x, y, i); setze(i, r, gr, bl); } tex.needsUpdate = true; return g; };
    g.grau = (bild, { min = 0, max = 1, gamma = 1 } = {}) => g.farben((x, y, i) => { const v = klemm((bild.d[i] - min) / (max - min || 1), 0, 1) ** gamma; return [v, v, v]; });
    g.marken = (bild, m, { deck = 0.62, rand = true, min = 0, max = 1, sichtbar = () => true } = {}) => g.farben((x, y, i) => {
      const v = bild ? klemm((bild.d[i] - min) / (max - min || 1), 0, 1) : 0.94, n = m.d[i]; if (!n || !sichtbar(n, i)) return [v, v, v];
      const f = rgb(n), a = rand && amRand(m, x, y) ? 1 : deck; return f.map((w) => w * a + (bild ? 0.25 + 0.75 * v : 1) * (1 - a) * (bild ? v : 1));
    });
    g.ort = (x, y, z = 0.06) => [((x + 0.5) / nx - 0.5) * b, (0.5 - (y + 0.5) / ny) * h, z];
    return g;
  }

  /**
   * Relief aus nx x ny Säulen auf der Grundfläche b x t (xz-Ebene, Mitte im Ursprung), Zeile 0 hinten.
   * setze((x, y, i) => ({h, grau, marke, deck, fuss, weg})): h in Einheiten, auch negativ; grau 0 bis 1; marke färbt die Säule (0 = keine);
   * fuss: Höhe, auf der die Säule steht (Wasser auf Gelände); weg: true lässt die Säule aus.
   * ort(x, y, hoehe) gibt den Punkt über einer Säule
   */
  saeulen(nx, ny, { b = 8, t = 8, luecke = 0.06, linie = 1.1 } = {}) {
    const n = nx * ny, geo = new THREE.InstancedBufferGeometry(), wuerfel = new THREE.BoxGeometry(1, 1, 1); wuerfel.translate(0, 0.5, 0);
    for (const k of ['position', 'normal', 'uv']) geo.setAttribute(k, wuerfel.attributes[k]); geo.setIndex(wuerfel.index); geo.instanceCount = n;
    const lage = new Float32Array(n * 3), stand = new Float32Array(n), farbe = new Float32Array(n * 3), sx = b / nx, sz = t / ny;
    for (let y = 0, i = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) { lage[i * 3] = (x + 0.5 - nx / 2) * sx; lage[i * 3 + 1] = 0.02; lage[i * 3 + 2] = (y + 0.5 - ny / 2) * sz; }
    geo.setAttribute('aL', new THREE.InstancedBufferAttribute(lage, 3)); geo.setAttribute('aF', new THREE.InstancedBufferAttribute(farbe, 3)); geo.setAttribute('aS', new THREE.InstancedBufferAttribute(stand, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTusche: UNI.uTusche, uDunkel: UNI.uDunkel, uM: { value: new THREE.Vector2(sx * (1 - luecke), sz * (1 - luecke)) }, uLinie: { value: linie } },
      vertexShader: /* glsl */`attribute vec3 aL; attribute vec3 aF; attribute float aS; uniform vec2 uM; varying vec3 vF; varying vec3 vN; varying vec2 vU; varying vec2 vG;
        void main() {
          float hoch = aL.y; vec3 p = hoch == 0.0 ? vec3(0.0) : vec3(position.x * uM.x + aL.x, aS + position.y * hoch, position.z * uM.y + aL.z);
          vF = pow(aF, vec3(2.2)); vN = normal * (hoch < 0.0 ? vec3(1.0, -1.0, 1.0) : vec3(1.0)); vU = uv;
          vG = abs(normal.y) > 0.5 ? uM : vec2(abs(normal.x) > 0.5 ? uM.y : uM.x, abs(hoch));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */`uniform vec3 uTusche; uniform float uDunkel; uniform float uLinie; varying vec3 vF; varying vec3 vN; varying vec2 vU; varying vec2 vG;
        void main() {
          float n = vN.y > 0.5 ? 1.0 : vN.y < -0.5 ? 0.5 : abs(vN.z) > 0.5 ? 0.80 : 0.62;
          vec3 f = vF * n; vec2 w = fwidth(vU); vec2 d = min(vU, 1.0 - vU) / max(w, vec2(1e-6));
          float fein = smoothstep(3.0, 11.0, 1.0 / max(max(w.x, w.y), 1e-6)); float l = 1.0 - smoothstep(uLinie * 0.5, uLinie * 0.5 + 0.9, min(d.x, d.y));
          vec3 k = uDunkel > 0.5 ? f * 0.28 : dot(f, vec3(0.3333)) < 0.05 ? vec3(0.22) : uTusche; // im Dunkeln wären helle Kanten lauter als das Bild
          gl_FragColor = vec4(mix(f, k, l * fein * 0.85), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.nx = nx; m.ny = ny;
    m.setze = (fn) => {
      for (let y = 0, i = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) {
        const { h = 0.02, grau = 1, marke = 0, deck = 0.8, fuss = 0, weg = false } = fn(x, y, i) || {}; stand[i] = fuss; lage[i * 3 + 1] = weg ? 0 : Math.abs(h) < 0.02 ? 0.02 : h;
        if (marke) { const f = rgb(marke), s = 0.55 + 0.45 * grau; for (let k = 0; k < 3; k++) farbe[i * 3 + k] = f[k] * deck * s + grau * (1 - deck); } else farbe[i * 3] = farbe[i * 3 + 1] = farbe[i * 3 + 2] = grau;
      }
      geo.attributes.aL.needsUpdate = geo.attributes.aF.needsUpdate = geo.attributes.aS.needsUpdate = true; return m;
    };
    m.hoehe = (x, y) => stand[y * nx + x] + lage[(y * nx + x) * 3 + 1];
    m.ort = (x, y, hoch = m.hoehe(klemm(Math.round(x), 0, nx - 1), klemm(Math.round(y), 0, ny - 1))) => [(x + 0.5 - nx / 2) * sx, hoch, (y + 0.5 - ny / 2) * sz];
    /** Eckpunkte eines Fensters von n x n Pixeln um (x, y) in Höhe hoch, für einen Rahmen aus Tusche */
    m.fenster = (x, y, n2, hoch) => { const r = n2 / 2; return [[-r, -r], [r, -r], [r, r], [-r, r]].map(([u, v]) => [(x + 0.5 + u - nx / 2) * sx, hoch, (y + 0.5 + v - ny / 2) * sz]); };
    return m;
  }
}
