// Tuschezeichnung in 3D: Papierflächen mit Schraffur, Umrisse als vergrößerte Hülle, Kanten als Federstriche.
// Regel des Buchs: Dinge sind Tusche auf Papier, nur Entscheidungen haben Farbe (siehe farbe.js).
import * as THREE from 'three';

/* ---------- gemeinsame Größen ---------- */
const HELL = { papier: '#fcfcfa', tusche: '#12141b', glas: '#cfe0ea' };
const DUNKEL = { papier: '#1a1d26', tusche: '#ece9df', glas: '#33465a' };
const c = (h) => new THREE.Color(h);
/** Diese Farbobjekte teilen sich alle Materialien; setzeDunkel() ändert sie an Ort und Stelle */
export const FARBE = { papier: c(HELL.papier), tusche: c(HELL.tusche), glas: c(HELL.glas) };
const HF = { papier: c(HELL.papier), tusche: c(HELL.tusche), glas: c(HELL.glas) };
const DF = { papier: c(DUNKEL.papier), tusche: c(DUNKEL.tusche), glas: c(DUNKEL.glas) };
export const UNI = {
  uRes: { value: new THREE.Vector2(1280, 800) },
  uDunkel: { value: 0 },
  uZeit: { value: 0 },
  uTusche: { value: FARBE.tusche },
  uPapier: { value: FARBE.papier },
  uHebung: { value: 1 }, // 0: Zeichnung liegt flach, dann ohne Umrisshülle
};
export function setzeDunkel(d) {
  UNI.uDunkel.value = d;
  for (const k of Object.keys(FARBE)) FARBE[k].lerpColors(HF[k], DF[k], d);
}

/* ---------- Materialien ---------- */
const SCHRAFFUR_KOPF = /* glsl */`
  uniform float uDunkel; uniform vec3 uTusche; uniform float uSchraffur; varying vec3 vWelt;
  float strichlage(float s, float breite) {
    float f = fwidth(s) * 1.1; float d = abs(fract(s) - 0.5) * 2.0;
    float fein = 1.0 - smoothstep(0.35, 0.9, f);
    return (1.0 - smoothstep(breite - f, breite + f, d)) * fein;
  }`;
const SCHRAFFUR = /* glsl */`
  {
    float L = dot(outgoingLight, vec3(0.3333)) / max(dot(diffuseColor.rgb, vec3(0.3333)), 0.001);
    float s = (vWelt.x * 0.9 + vWelt.y * 1.1 - vWelt.z * 0.7);
    float s2 = (vWelt.x * 1.1 - vWelt.y * 0.9 + vWelt.z * 0.6);
    float schatten = strichlage(s * 2.6, 0.24) * smoothstep(0.80, 0.62, L) * 0.55
                   + strichlage(s2 * 2.6, 0.22) * smoothstep(0.58, 0.42, L) * 0.5;
    float licht = strichlage(s * 2.6, 0.18) * smoothstep(0.74, 0.96, L) * 0.22;
    outgoingLight = mix(outgoingLight, uTusche, clamp(mix(schatten, licht, uDunkel) * uSchraffur, 0.0, 1.0));
  }
  #include <opaque_fragment>`;

export function papierMaterial({ farbe = FARBE.papier, schraffur = 1, seite = THREE.FrontSide, alpha = 1 } = {}) {
  const m = new THREE.MeshLambertMaterial({ side: seite, transparent: alpha < 1, opacity: alpha, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  m.color = farbe; // gemeinsames Objekt, folgt hell und dunkel
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDunkel = UNI.uDunkel; sh.uniforms.uTusche = UNI.uTusche; sh.uniforms.uSchraffur = { value: schraffur };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWelt;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWelt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${SCHRAFFUR_KOPF}`)
      .replace('#include <opaque_fragment>', SCHRAFFUR);
  };
  m.customProgramCacheKey = () => 'papier';
  return m;
}

function umrissMaterial(px, durchsichtig) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: durchsichtig,
    uniforms: { uRes: UNI.uRes, uTusche: UNI.uTusche, uHebung: UNI.uHebung, uPx: { value: px } },
    vertexShader: /* glsl */`
      attribute vec3 aN; uniform vec2 uRes; uniform float uPx; uniform float uHebung;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalMatrix * aN;
        vec4 p = projectionMatrix * mv;
        vec2 d = vec2(projectionMatrix[0][0] * n.x, projectionMatrix[1][1] * n.y) * uRes;
        d = d / max(length(d), 1e-5);
        float w = uPx * smoothstep(0.1, 0.45, uHebung) * (0.86 + 0.28 * sin(dot(position, vec3(2.1, 1.7, 2.6))));
        p.xy += d * w * 2.0 / uRes * p.w;
        gl_Position = uHebung < 0.12 ? vec4(2.0, 2.0, 2.0, 1.0) : p;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTusche;
      void main() {
        gl_FragColor = vec4(uTusche, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/* ---------- Striche ---------- */
const STRICH_GEO = (() => {
  const N = 4, pos = [], idx = [];
  for (let i = 0; i <= N; i++) pos.push(i / N, -1, 0, i / N, 1, 0);
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return { pos: new Float32Array(pos), idx };
})();
/** Vertexteil für Striche mit fester Breite in Bildschirmpunkten. Auch farbe.js benutzt ihn */
export const STRICH_VERTEX = /* glsl */`
  attribute vec3 aA; attribute vec3 aB; attribute vec2 aWeg;
  uniform vec2 uRes; uniform float uPx; uniform float uHand; uniform float uVor;
  varying float vQuer; varying float vHalb; varying float vWeg; varying float vT;
  float rausch(float x) { return sin(x * 1.7) * 0.5 + sin(x * 3.1 + 1.3) * 0.3 + sin(x * 7.3 + 4.0) * 0.2; }
  void main() {
    vec4 ma = modelViewMatrix * vec4(aA, 1.0), mb = modelViewMatrix * vec4(aB, 1.0);
    ma.xyz *= 1.0 - uVor / max(length(ma.xyz), 0.1); mb.xyz *= 1.0 - uVor / max(length(mb.xyz), 0.1);
    float nah = -0.2;
    if (ma.z > nah && mb.z < nah) ma = mix(mb, ma, (nah - mb.z) / (ma.z - mb.z));
    if (mb.z > nah && ma.z < nah) mb = mix(ma, mb, (nah - ma.z) / (mb.z - ma.z));
    vec4 a = projectionMatrix * ma, b = projectionMatrix * mb;
    vec2 sa = a.xy / a.w * uRes * 0.5, sb = b.xy / b.w * uRes * 0.5;
    vec2 d = sb - sa; float len = length(d); d = len > 0.001 ? d / len : vec2(1.0, 0.0);
    vec2 n = vec2(-d.y, d.x);
    float t = position.x, seite = position.y;
    float saat = dot(aA, vec3(3.1, 5.7, 2.3)) + t * len * 0.018;
    float w = uPx * (1.0 + 0.32 * uHand * rausch(saat));
    float ende = uPx * 0.3 + uHand * 0.8;
    vec2 p = mix(sa - d * ende, sb + d * ende, t);
    vHalb = w * 0.5; vQuer = seite * (w * 0.5 + 1.0);
    p += n * (vQuer + uHand * 0.35 * rausch(saat * 1.3 + 9.0) * min(len * 0.02, 1.0));
    vT = t; vWeg = mix(aWeg.x, aWeg.y, t);
    gl_Position = vec4(p / (uRes * 0.5), mix(a.z / a.w, b.z / b.w, t), 1.0);
    if (ma.z > nah && mb.z > nah) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;

/** Instanzierte Strichgeometrie aus Punktpaaren [ax,ay,az,bx,by,bz, ...] */
export function strichGeometrie(paare) {
  const n = paare.length / 6;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(STRICH_GEO.pos, 3));
  g.setIndex(STRICH_GEO.idx);
  const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(Math.max(n, 1) * 8), 8, 1);
  g.setAttribute('aA', new THREE.InterleavedBufferAttribute(buf, 3, 0));
  g.setAttribute('aB', new THREE.InterleavedBufferAttribute(buf, 3, 3));
  g.setAttribute('aWeg', new THREE.InterleavedBufferAttribute(buf, 2, 6));
  g.userData.buf = buf; g.userData.platz = Math.max(n, 1);
  fuelleStriche(g, paare);
  return g;
}
export function fuelleStriche(g, paare) {
  const n = Math.min(paare.length / 6, g.userData.platz), a = g.userData.buf.array;
  let weg = 0;
  for (let i = 0; i < n; i++) {
    const p = i * 6, q = i * 8;
    for (let k = 0; k < 6; k++) a[q + k] = paare[p + k];
    const l = Math.hypot(paare[p + 3] - paare[p], paare[p + 4] - paare[p + 1], paare[p + 5] - paare[p + 2]);
    a[q + 6] = weg; weg += l; a[q + 7] = weg;
  }
  g.userData.buf.needsUpdate = true;
  g.instanceCount = n;
  g.userData.weg = weg;
}
export function strichMaterial({ px = 1.4, hand = 1, alpha = 1, vor = 0.05, strich = 0 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uRes: UNI.uRes, uTusche: UNI.uTusche, uPx: { value: px }, uHand: { value: hand }, uAlpha: { value: alpha }, uVor: { value: vor }, uStrich: { value: strich } },
    vertexShader: STRICH_VERTEX,
    fragmentShader: /* glsl */`
      uniform vec3 uTusche; uniform float uAlpha; uniform float uStrich; varying float vQuer; varying float vHalb; varying float vWeg;
      void main() {
        float a = 1.0 - smoothstep(vHalb - 0.5, vHalb + 0.7, abs(vQuer));
        if (uStrich > 0.0 && fract(vWeg / uStrich) > 0.55) a = 0.0;
        if (a * uAlpha < 0.01) discard;
        gl_FragColor = vec4(uTusche, a * uAlpha);
        #include <colorspace_fragment>
      }`,
  });
}

/* ---------- Geometriehilfen ---------- */
/** Gemittelte Normalen über Punkte gleicher Lage, damit die Umrisshülle an Ecken geschlossen bleibt */
function huellNormalen(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, karte = new Map();
  const schluessel = (x, y, z) => `${Math.round(x * 500)},${Math.round(y * 500)},${Math.round(z * 500)}`;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2);
    n.crossVectors(e1.subVectors(b, a), e2.subVectors(d, a));
    if (n.lengthSq() < 1e-14) continue;
    n.normalize();
    for (const v of [a, b, d]) {
      const k = schluessel(v.x, v.y, v.z);
      let s = karte.get(k);
      if (!s) karte.set(k, (s = []));
      if (!s.some((m) => m.dot(n) > 0.995)) s.push(n.clone());
    }
  }
  const q = geo.attributes.position, aus = new Float32Array(q.count * 3);
  for (let i = 0; i < q.count; i++) {
    const s = karte.get(schluessel(q.getX(i), q.getY(i), q.getZ(i)));
    n.set(0, 0, 0);
    if (s) for (const m of s) n.add(m);
    if (n.lengthSq() < 1e-8) n.set(0, 1, 0);
    n.normalize();
    aus[i * 3] = n.x; aus[i * 3 + 1] = n.y; aus[i * 3 + 2] = n.z;
  }
  geo.setAttribute('aN', new THREE.BufferAttribute(aus, 3));
}
function kantenPaare(geo, winkel) {
  const e = new THREE.EdgesGeometry(geo, winkel);
  const p = e.attributes.position.array, a = []; e.dispose();
  for (let i = 0; i < p.length; i += 6) if (Math.hypot(p[i] - p[i + 3], p[i + 1] - p[i + 4], p[i + 2] - p[i + 5]) > 0.003) a.push(...p.subarray(i, i + 6)); // ohne die Winzlinge an Drehachsen
  return a;
}
export function richteAus(obj, achse) {
  if (achse === 'x') obj.rotation.z = -Math.PI / 2; // +y zeigt danach nach +x
  if (achse === 'z') obj.rotation.x = Math.PI / 2;  // +y zeigt danach nach +z
  return obj;
}
const V = (p) => (p instanceof THREE.Vector3 ? p : new THREE.Vector3(...p));

/* ---------- Der Zeichenkasten ---------- */
export class Tusche {
  constructor(wurzel) { this.wurzel = wurzel; this.THREE = THREE; }
  /** Fügt Objekte zur Bühne hinzu und gibt das erste zurück */
  zeige(...obj) { this.wurzel.add(...obj); return obj[0]; }
  gruppe(...kinder) { const g = new THREE.Group(); if (kinder.length) g.add(...kinder); return g; }

  /**
   * Körper aus beliebiger Geometrie.
   * glas: durchsichtig; px: Umrissbreite; kante: Winkel ab dem Kanten gezeichnet werden (0 = keine);
   * umriss: Hülle zeichnen; schatten: wirft Schatten; ton: 0..1 mischt Tusche in die Fläche (dunkle Teile)
   */
  koerper(geo, { glas = false, px = 1.7, kante = 32, kantePx = 1.15, umriss = true, schatten = true, ton = 0, schraffur = 1, zweiseitig = false, alpha = 0.34 } = {}) {
    const g = new THREE.Group();
    let mat;
    if (glas) {
      mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: alpha, depthWrite: false, side: zweiseitig ? THREE.DoubleSide : THREE.FrontSide });
      mat.color = FARBE.glas;
      const tiefe = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }));
      tiefe.renderOrder = 20; g.add(tiefe);
    } else {
      let farbe = FARBE.papier;
      if (ton > 0) { farbe = new THREE.Color(); this.toene ||= []; this.toene.push([farbe, ton]); farbe.lerpColors(FARBE.papier, FARBE.tusche, ton); }
      mat = papierMaterial({ farbe, schraffur, seite: zweiseitig ? THREE.DoubleSide : THREE.FrontSide });
    }
    const flaeche = new THREE.Mesh(geo, mat);
    flaeche.castShadow = schatten && !glas; flaeche.receiveShadow = !glas;
    if (glas) flaeche.renderOrder = 22;
    g.add(flaeche);
    g.userData.flaeche = flaeche;
    if (umriss && px > 0) {
      if (!geo.attributes.aN) huellNormalen(geo);
      const h = new THREE.Mesh(geo, umrissMaterial(px, glas));
      if (glas) h.renderOrder = 21;
      g.add(h); g.userData.huelle = h;
    }
    if (kante > 0) {
      const paare = kantenPaare(geo, kante);
      if (paare.length) {
        const s = new THREE.Mesh(strichGeometrie(paare), strichMaterial({ px: kantePx, hand: 1 }));
        s.frustumCulled = false; s.renderOrder = glas ? 23 : 5; g.add(s); g.userData.kanten = s;
      }
    }
    return g;
  }
  /** Wird bei hell/dunkel aufgerufen */
  toeneNeu() { for (const [f, t] of this.toene || []) f.lerpColors(FARBE.papier, FARBE.tusche, t); }

  quader(b, h, t, o = {}) { return this.koerper(new THREE.BoxGeometry(b, h, t), o); }
  /** Zylinder entlang achse (y, x oder z). rOben und rUnten in Richtung der Achse */
  zylinder(rUnten, rOben, h, { achse = 'y', teile = 40, offen = false, ...o } = {}) {
    return richteAus(this.koerper(new THREE.CylinderGeometry(rOben, rUnten, h, teile, 1, offen), { kante: 40, zweiseitig: offen, ...o }), achse);
  }
  kugel(r, o = {}) { return this.koerper(new THREE.SphereGeometry(r, 32, 20), { kante: 0, ...o }); }
  ring(r, dicke, { achse = 'y', ...o } = {}) {
    const geo = new THREE.TorusGeometry(r, dicke, 12, 56); geo.rotateX(Math.PI / 2);
    return richteAus(this.koerper(geo, { kante: 0, ...o }), achse);
  }
  /**
   * Drehkörper aus Profil [[radius, hoehe], ...]. bogen < 360 schneidet ihn auf und zeigt die Schnittflächen.
   * offen: Winkel in Grad, in dessen Richtung (um y, 0 = +z, zum Betrachter) der Ausschnitt zeigt
   */
  drehkoerper(profil, { achse = 'y', bogen = 360, offen = 0, teile = 48, ...o } = {}) {
    const punkte = profil.map(([r, h]) => new THREE.Vector2(Math.max(r, 0.0001), h));
    if (bogen >= 360) return richteAus(this.koerper(new THREE.LatheGeometry(punkte, teile), { kante: 38, zweiseitig: true, ...o }), achse);
    const start = THREE.MathUtils.degToRad(offen + (360 - bogen) / 2), laenge = THREE.MathUtils.degToRad(bogen);
    const mantel = new THREE.LatheGeometry(punkte, Math.max(8, Math.round(teile * bogen / 360)), start, laenge);
    const g = this.gruppe(this.koerper(mantel, { kante: 38, zweiseitig: true, ...o }));
    const form = new THREE.Shape(punkte);
    for (const w of [start, start + laenge]) {
      const f = new THREE.ShapeGeometry(form); f.rotateY(w - Math.PI / 2);
      g.add(this.koerper(f, { zweiseitig: true, umriss: false, kante: 1, kantePx: 1.5, schraffur: 0, ton: o.ton || 0.0, schatten: false }));
    }
    return richteAus(g, achse);
  }
  /** Flache Form [[x,y],...] mit Dicke, steht aufrecht in der xy-Ebene */
  platte(form, dicke, { loecher = [], ...o } = {}) {
    const s = form instanceof THREE.Shape ? form : new THREE.Shape(form.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const l of loecher) s.holes.push(l instanceof THREE.Path ? l : new THREE.Path(l.map(([x, y]) => new THREE.Vector2(x, y))));
    const geo = new THREE.ExtrudeGeometry(s, { depth: dicke, bevelEnabled: false, curveSegments: 24 });
    geo.translate(0, 0, -dicke / 2);
    return this.koerper(geo, o);
  }
  /**
   * Linse. Durchmesser d, Krümmungsradien r1 und r2 (positiv = nach außen gewölbt, Infinity = plan), randdicke.
   * Optische Achse ist achse (Standard x). r1 zeigt in negative, r2 in positive Achsenrichtung
   */
  linse(d, r1, r2, { randdicke = 0.12, achse = 'x', ...o } = {}) {
    const R = d / 2, N = 14, prof = [];
    const pfeil = (r, y) => (Number.isFinite(r) ? Math.sign(r) * (Math.sqrt(Math.max(r * r - y * y, 0)) - Math.sqrt(Math.max(r * r - R * R, 0))) : 0);
    for (let i = 0; i <= N; i++) { const y = R * i / N; prof.push([y, -randdicke / 2 - pfeil(r1, y)]); }
    for (let i = N; i >= 0; i--) { const y = R * i / N; prof.push([y, randdicke / 2 + pfeil(r2, y)]); }
    return this.drehkoerper(prof, { achse, glas: true, px: 1.8, zweiseitig: false, ...o });
  }
  /** Federstrich durch Punkte. geschlossen verbindet das Ende mit dem Anfang; strich: Strichelung in Einheiten */
  strich(punkte, { px = 1.4, hand = 1, alpha = 1, geschlossen = false, strich = 0, vor = 0.05 } = {}) {
    const m = new THREE.Mesh(strichGeometrie(paareAus(punkte, geschlossen)), strichMaterial({ px, hand, alpha, strich, vor }));
    m.frustumCulled = false; m.renderOrder = 6;
    /** Neue Punkte; nicht mehr als beim Anlegen */
    m.setze = (p) => fuelleStriche(m.geometry, paareAus(p, geschlossen));
    return m;
  }
  /** Mehrere einzelne Striche in einem Zug: [[a,b],[a,b],...] */
  striche(paare, { px = 1.2, hand = 1, alpha = 1, vor = 0.05, strich = 0 } = {}) {
    const flach = (l) => l.flatMap(([a, b]) => [...V(a).toArray(), ...V(b).toArray()]);
    const m = new THREE.Mesh(strichGeometrie(flach(paare)), strichMaterial({ px, hand, alpha, vor, strich }));
    m.frustumCulled = false; m.renderOrder = 6;
    m.setze = (l) => fuelleStriche(m.geometry, flach(l));
    return m;
  }
  kreis(r, { achse = 'y', teile = 56, ...o } = {}) {
    const p = Array.from({ length: teile }, (_, i) => { const w = i / teile * Math.PI * 2; return [Math.cos(w) * r, 0, Math.sin(w) * r]; });
    return richteAus(this.strich(p, { geschlossen: true, ...o }), achse);
  }
  /** Pfeil mit gezeichneter Spitze; doppelt: Spitze an beiden Enden (Maßpfeil) */
  pfeil(von, nach, { px = 1.6, spitze = 0.35, doppelt = false, ...o } = {}) {
    const bau = (a, b) => {
      a = V(a); b = V(b);
      const d = b.clone().sub(a).normalize(), q = new THREE.Vector3(0, 1, 0);
      if (Math.abs(d.y) > 0.9) q.set(1, 0, 0);
      const s = new THREE.Vector3().crossVectors(d, q).normalize(), t = new THREE.Vector3().crossVectors(d, s);
      const l = [[a, b]];
      for (const k of [s, t]) for (const vz of [1, -1]) {
        l.push([b, b.clone().addScaledVector(d, -spitze).addScaledVector(k, vz * spitze * 0.42)]);
        if (doppelt) l.push([a, a.clone().addScaledVector(d, spitze).addScaledVector(k, vz * spitze * 0.42)]);
      }
      return l;
    };
    const m = this.striche(bau(von, nach), { px, hand: 0.6, ...o });
    const alt = m.setze; m.setze = (a, b) => alt(bau(a, b));
    return m;
  }
}
function paareAus(punkte, geschlossen) {
  const p = punkte.map(V), aus = [];
  const n = geschlossen ? p.length : p.length - 1;
  for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % p.length]; aus.push(a.x, a.y, a.z, b.x, b.y, b.z); }
  return aus;
}

/** Gibt alle Grafikressourcen unter einem Objekt frei */
export function raeumeAuf(obj) {
  obj.traverse((o) => {
    o.geometry?.dispose?.();
    for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
      m.map?.dispose?.();
      for (const u of Object.values(m.uniforms || {})) if (u.value?.isTexture) u.value.dispose();
      m.dispose();
    }
  });
  obj.clear();
}
