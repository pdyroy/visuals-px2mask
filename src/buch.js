// Das Buch: Schneidematte, Einband, Seiten, Umblättern, Klappe, Bühne und Kamera. 1 Einheit = 1 cm.
import * as THREE from 'three';
import { UNI, FARBE, setzeDunkel } from './tusche.js';
import { klemm, mische, zufall } from './rechnen.js';
import { PALETTE } from './farbe.js';
import { SEITE, KLAPPE, RECHNUNG, leinwand, maleLinks, maleRechts, maleInhalt, maleRechnung, maleKlappe } from './seite.js';
import { TITELSCHRIFT, TEXTSCHRIFT } from './satz.js';
import { wort } from './sprache.js';

const B = SEITE.b, H = SEITE.h, DICKE = 1.5;
const falz = (u) => -1.0 * Math.exp(-u / 0.75);
export const sanft = (t) => t * t * (3 - 2 * t);
const aus = (t) => 1 - (1 - t) ** 3;

/* Papier mit Druckbild aus maskierter Textur */
function seitenMaterial(tex, seite = THREE.FrontSide) {
  const m = new THREE.MeshLambertMaterial({ map: tex, side: seite });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPapier = UNI.uPapier; sh.uniforms.uTusche = UNI.uTusche; sh.uniforms.uDunkel = UNI.uDunkel;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uPapier; uniform vec3 uTusche; uniform float uDunkel; float vInk;')
      .replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv); vInk = tx.r; diffuseColor.rgb = mix(uPapier, uTusche, tx.b * mix(0.12, 0.03, uDunkel));')
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uTusche, vInk);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'seite';
  return m;
}
function textur(cv) {
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
/** Seitenfläche mit Wölbung am Falz. vz = +1 rechte, -1 linke Seite. Lokal 0..B in x ab dem Falz */
function seitenGeometrie(vz) {
  const g = new THREE.PlaneGeometry(B, H, 60, 1); g.rotateX(-Math.PI / 2); g.translate(vz * B / 2, 0, 0);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, falz(Math.abs(p.getX(i))));
  g.computeVertexNormals(); return g;
}

export class Buch {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.szene = new THREE.Scene(); this.szene.background = new THREE.Color('#c3c7cc'); this.szene.fog = new THREE.Fog('#c3c7cc', 62, 135);
    this.kamera = new THREE.PerspectiveCamera(28, 1.6, 4, 420);
    this.bew = []; // laufende Bewegungen
    this.still = false; this.dunkelZiel = 0; this.dunkel = 0;
    this.blick = { ziel: new THREE.Vector3(), abstand: 80, hoehe: 58, drehung: 0, ox: 0, oy: 0 };
    this.zug = { drehung: 0, hoehe: 0, zoom: 1, x: 0, y: 0 };
    this.frei = { x: 0, y: 0, b: 1280, h: 800 };
    this.modus = 'buch'; this.phi = Math.PI; // Einband: 0 zu, pi offen
    this._licht(); this._tisch(); this._einband(); this._seiten();
    this.buehne = new THREE.Group(); this.buehne.matrixAutoUpdate = false; this.szene.add(this.buehne);
    this.hebung = 0; this._heben(0);
  }

  _licht() {
    this.himmel = new THREE.HemisphereLight('#ffffff', '#dfe3ea', 1.8); this.szene.add(this.himmel);
    const s = this.sonne = new THREE.DirectionalLight('#ffffff', 1.6); s.position.set(-22, 46, 16); s.target.position.set(4, 0, 0);
    s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.radius = 5; s.shadow.bias = -0.0006; s.shadow.normalBias = 0.03;
    Object.assign(s.shadow.camera, { left: -34, right: 34, top: 26, bottom: -26, near: 5, far: 110 });
    this.szene.add(s, s.target);
  }
  _tisch() {
    // Schneidematte mit Pixelraster: feine Linien je Zentimeter, kräftige alle vier
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d'), rnd = zufall(7);
    g.fillStyle = '#c7ccc8'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '60,78,72'},${rnd() * 0.07})`; g.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 5, 2 + rnd() * 5); }
    for (let i = 0; i < 8; i++) { const w = i % 4 ? 1.5 : 4; g.fillStyle = i % 4 ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.8)'; g.fillRect(i * 64 + 32 - w / 2, 0, w, 512); g.fillRect(0, i * 64 + 32 - w / 2, 512, w); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 40); t.anisotropy = 16;
    this.tisch = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), new THREE.MeshLambertMaterial({ map: t })); this.tisch.rotation.x = -Math.PI / 2; this.tisch.position.y = -DICKE - 0.26; this.tisch.receiveShadow = true;
    this.szene.add(this.tisch);
  }
  _stoff(b, h, aussen) {
    const px = 52, cv = document.createElement('canvas'); cv.width = b * px; cv.height = h * px; const g = cv.getContext('2d');
    g.fillStyle = '#17463f'; g.fillRect(0, 0, cv.width, cv.height);
    let z = 11; const rnd = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '150,215,200' : '3,24,20'},${rnd() * 0.12})`; const q = rnd() < 0.5; g.fillRect(rnd() * cv.width, rnd() * cv.height, q ? 26 : 1.5, q ? 1.5 : 26); }
    if (aussen) {
      const silber = '#eef1f6'; g.scale(px, px); g.strokeStyle = g.fillStyle = silber; g.textAlign = 'center'; g.lineWidth = 0.05;
      g.strokeRect(1, 1, b - 2, h - 2); g.lineWidth = 0.02; g.strokeRect(1.2, 1.2, b - 2.4, h - 2.4);
      g.font = `700 3.3px ${TITELSCHRIFT}`; { const t = wort('titel'), mass = g.measureText(t).width; g.save(); g.translate(b / 2, 5.4); g.scale(Math.min(1, (b - 4) / mass), Math.min(1, (b - 4) / mass)); g.fillText(t, 0, 0); g.restore(); }
      g.font = `italic 0.86px ${TEXTSCHRIFT}`; g.fillText(wort('einband'), b / 2, 6.9);
      // Prägung: links ein Bild aus Pixeln, rechts dieselben Zellen als farbige Segmente
      const zellen = [[2.6, 2.4, 1.75, 1.5], [6.1, 1.9, 1.55, 1.7], [4.5, 5.1, 1.9, 1.5], [8.1, 4.9, 1.4, 1.6]], s0 = 0.5, ox = b / 2 - 5, oy = 8.9, drin = (x, y) => zellen.findIndex(([u, v, r, q]) => ((x - u) / r) ** 2 + ((y - v) / q) ** 2 < 1);
      for (let j = 0; j < 14; j++) for (let i = 0; i < 20; i++) { const x = i * s0 + s0 / 2, y = j * s0 + s0 / 2, k = drin(x, y), links = i < 10, q = s0 * (k < 0 ? 0.16 : links ? 0.62 : 0.9); g.fillStyle = k < 0 || links ? silber : '#' + new THREE.Color(PALETTE[[1, 5, 6, 4][k]]).lerp(new THREE.Color('#fff'), 0.15).getHexString(); g.fillRect(ox + x - q / 2, oy + y - q / 2, q, q); }
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
    if (aussen) { t.center.set(0.5, 0.5); t.rotation = Math.PI; } // Unterseite: steht richtig herum, wenn das Buch zu ist
    return t;
  }
  _einband() {
    const bd = B + 0.55, hd = H + 0.8, stoff = new THREE.MeshLambertMaterial({ map: this._stoff(12, 9, false) });
    const deckel = new THREE.MeshLambertMaterial({ map: this._stoff(bd, hd, true) });
    this.schnitte = [];
    // Buchblock mit Farbschnitt: Segmente in den Farben des Buchs
    const schnitt = (von, bis) => {
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 64; const g = cv.getContext('2d'), rnd = zufall(von + 3);
      for (let x = 0, i = 0; x < 1024; i++) { const b = bis - von < 5 ? 1024 : 26 + rnd() * 150; g.fillStyle = PALETTE[[1, 5, 3, 6, 2, 4, 7][(i + von) % 7]]; g.fillRect(x, 0, b, 64); x += b; }
      for (let y = 0; y < 64; y += 3) { g.fillStyle = `rgba(${y % 2 ? '255,255,255' : '10,12,20'},.16)`; g.fillRect(0, y, 1024, 1.4); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; const m = new THREE.MeshLambertMaterial({ map: t }); this.schnitte.push(m); return m;
    };
    const weiss = new THREE.MeshLambertMaterial(); weiss.color = FARBE.papier; const weg = new THREE.MeshBasicMaterial({ visible: false });
    const block = (vz) => {
      const g = new THREE.Group(), m = vz > 0 ? schnitt(550, 700) : schnitt(400, 550), ende = vz > 0 ? schnitt(698, 700) : schnitt(400, 402);
      const k = new THREE.Mesh(new THREE.BoxGeometry(B - 0.02, DICKE, H - 0.02), [vz > 0 ? ende : weg, vz > 0 ? weg : ende, weg, weiss, weg, weg]);
      k.position.set(vz * B / 2, -DICKE / 2 - 0.02, 0); k.castShadow = k.receiveShadow = true; g.add(k);
      // Schnittflächen vorn und hinten folgen der Wölbung am Falz
      const f = new THREE.PlaneGeometry(B - 0.02, DICKE, 60, 1), fp = f.attributes.position;
      for (let i = 0; i < fp.count; i++) if (fp.getY(i) > 0) fp.setY(i, DICKE / 2 + falz(vz > 0 ? fp.getX(i) + B / 2 : B / 2 - fp.getX(i)));
      m.side = THREE.DoubleSide; for (const z of [1, -1]) { const q = new THREE.Mesh(f, m); q.position.set(vz * B / 2, -DICKE / 2 - 0.02, z * (H / 2 - 0.01)); g.add(q); }
      const d = new THREE.Mesh(new THREE.BoxGeometry(bd, 0.24, hd), [stoff, stoff, stoff, deckel, stoff, stoff]); d.position.set(vz * bd / 2, -DICKE - 0.14, 0); d.castShadow = d.receiveShadow = true; g.add(d); g.userData.deckel = d;
      return g;
    };
    this.rechts = block(1); this.links = block(-1); this.szene.add(this.rechts, this.links);
    this.ruecken = new THREE.Mesh(new THREE.BoxGeometry(2 * DICKE + 0.5, 0.22, hd), stoff); this.ruecken.castShadow = true; this.szene.add(this.ruecken);
    this._klappeEinband(Math.PI);
  }
  _klappeEinband(phi) {
    this.phi = phi; const q = phi / Math.PI;
    this.links.rotation.z = -(Math.PI - phi);
    this.ruecken.position.set(mische(-0.22, 0, q), mische(0, -DICKE - 0.15, q), 0); this.ruecken.rotation.z = mische(Math.PI / 2, 0, q);
  }
  _seiten() {
    const neu = () => { const cv = leinwand(), tex = textur(cv); return { cv, tex }; };
    this.dL = neu(); this.dR = neu(); this.dL2 = neu(); this.dR2 = neu();
    this.mL = new THREE.Mesh(seitenGeometrie(-1), seitenMaterial(this.dL.tex)); this.mR = new THREE.Mesh(seitenGeometrie(1), seitenMaterial(this.dR.tex));
    for (const m of [this.mL, this.mR]) m.receiveShadow = true;
    this.links.add(this.mL); this.szene.add(this.mR);
    // Umblätterndes Blatt: zwei Seiten einer verformten Fläche
    const N = 40, pos = new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3), uv1 = [], uv2 = [], idx = [];
    for (let i = 0; i <= N; i++) { const u = i / N; uv1.push(u, 1, u, 0); uv2.push(1 - u, 1, 1 - u, 0); }
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = (uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; };
    this.blatt = { N, pos, vorn: new THREE.Mesh(geo(uv1), seitenMaterial(this.dR2.tex, THREE.FrontSide)), hinten: new THREE.Mesh(geo(uv2), seitenMaterial(this.dL2.tex, THREE.BackSide)) };
    for (const m of [this.blatt.vorn, this.blatt.hinten]) { m.visible = false; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.szene.add(m); }
    // Rechnung und Klappe liegen auf der linken Seite
    const flach = (r, px) => { const cv = leinwand(r.b, r.h, px), tex = textur(cv), g = new THREE.PlaneGeometry(r.b, r.h); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, seitenMaterial(tex)); m.receiveShadow = true; return { cv, tex, m, px }; };
    this.rech = flach(RECHNUNG, 86); this.rech.m.position.set(-B + RECHNUNG.x + RECHNUNG.b / 2, 0.012, -H / 2 + RECHNUNG.y + RECHNUNG.h / 2); this.links.add(this.rech.m);
    const k = this.kl = { gr: new THREE.Group(), a: flach(KLAPPE, 60), b: flach(KLAPPE, 20), offen: 0 };
    maleKlappe(k.a.cv, 60, false); maleKlappe(k.b.cv, 20, true);
    k.a.m.position.set(0, 0.03, -KLAPPE.h / 2); k.a.m.castShadow = true; k.b.m.position.copy(k.a.m.position); k.b.m.material.side = THREE.BackSide;
    k.gr.add(k.a.m, k.b.m); k.gr.position.set(-B + KLAPPE.x + KLAPPE.b / 2, 0, -H / 2 + KLAPPE.y + KLAPPE.h); this.links.add(k.gr);
    this.felder = [];
  }
  _heben(s) {
    // s = 0: die Zeichnung liegt flach auf dem Papier. s = 1: sie steht im Raum
    this.hebung = s; UNI.uHebung.value = s; const w = s * Math.PI / 2, e = 0.012;
    const m = this.buehne.matrix; const cy = Math.max(Math.sin(w), e), cz = -Math.cos(w);
    m.set(1, 0, 0, B / 2, 0, cy, e * (1 - s), 0.02, 0, cz, 1, mische(5.2, 1.4, s), 0, 0, 0, 1);
    this.buehne.matrixWorldNeedsUpdate = true;
  }

  /* ---------- Inhalt ---------- */
  schrifteNeu() { // nach dem Laden der Schriften und nach einem Sprachwechsel
    maleKlappe(this.kl.a.cv, this.kl.a.px, false); this.kl.a.tex.needsUpdate = true;
    const d = this.links.userData.deckel.material[3]; d.map.dispose(); d.map = this._stoff(B + 0.55, H + 0.8, true); d.needsUpdate = true;
  }
  _druck(cvL, cvR, kap, liste, wahl) {
    const f = kap.nr ? maleLinks(cvL, kap, wahl) : maleInhalt(cvL, liste);
    maleRechts(cvR, kap, !!kap.nr && this.gr.x < 900); return f;
  }
  /** Zeigt eine Doppelseite ohne Bewegung */
  setze(kap, liste, wahl = -1) {
    this.felder = this._druck(this.dL.cv, this.dR.cv, kap, liste, wahl); this.dL.tex.needsUpdate = this.dR.tex.needsUpdate = true;
    this.rech.m.visible = this.kl.gr.visible = !!kap.nr;
  }
  linksNeu(kap, wahl) { this.felder = maleLinks(this.dL.cv, kap, wahl); this.dL.tex.needsUpdate = true; }
  rechnung(zeilen) { maleRechnung(this.rech.cv, zeilen, this.rech.px); this.rech.tex.needsUpdate = true; }
  klappe(offen) { const von = this.kl.offen, nach = offen ? 1 : 0; this.lauf('klappe', 0.8, (t) => { this.kl.offen = mische(von, nach, sanft(t)); this.kl.gr.rotation.x = this.kl.offen * 3.02; }); }
  klappeSofort(offen) { this.kl.offen = offen ? 1 : 0; this.kl.gr.rotation.x = this.kl.offen * 3.02; }

  /** Blättert zur neuen Doppelseite. mitte() läuft, wenn das Blatt die Bühne verdeckt. Löst auf, wenn es liegt */
  async blaettere(kap, liste, wahl, vor, mitte) {
    if (this.still) { this._heben(0); mitte?.(); this.setze(kap, liste, wahl); return; }
    await this.lauf('heben', 0.32, (t) => this._heben(this.h0 * (1 - sanft(t))), () => { this.h0 = this.hebung; });
    const bl = this.blatt;
    const tausch = (a, b) => { const x = a.tex; const y = a.cv; a.tex = b.tex; a.cv = b.cv; b.tex = x; b.cv = y; };
    const f = this._druck(this.dL2.cv, this.dR2.cv, kap, liste, wahl); this.dL2.tex.needsUpdate = this.dR2.tex.needsUpdate = true;
    // vor: Blatt trägt vorn die alte rechte, hinten die neue linke Seite
    bl.vorn.material.map = vor ? this.dR.tex : this.dR2.tex; bl.hinten.material.map = vor ? this.dL2.tex : this.dL.tex;
    if (vor) this.mR.material.map = this.dR2.tex; else this.mL.material.map = this.dL2.tex;
    this.rech.m.visible = this.kl.gr.visible = false;
    this._biege(vor ? 0.001 : Math.PI); bl.vorn.visible = bl.hinten.visible = true;
    mitte?.();
    await this.lauf('blatt', 0.95, (t) => this._biege(Math.PI * (vor ? sanft(t) : 1 - sanft(t))));
    tausch(this.dL, this.dL2); tausch(this.dR, this.dR2);
    this.mL.material.map = this.dL.tex; this.mR.material.map = this.dR.tex; this.felder = f;
    bl.vorn.visible = bl.hinten.visible = false; this.rech.m.visible = this.kl.gr.visible = !!kap.nr;
  }
  _biege(phi) {
    const { N, pos } = this.blatt, ds = B / N; let x = 0, y = 0;
    for (let i = 0; i <= N; i++) {
      const u = i / N, w = phi - 0.85 * Math.sin(phi) * u ** 1.4 * (1 - 0.35 * u);
      const yy = y + falz(u * B) * Math.abs(Math.cos(phi)) ** 2 + 0.02 + 0.03 * Math.sin(phi);
      pos.setXYZ(i * 2, x, yy, -H / 2); pos.setXYZ(i * 2 + 1, x, yy, H / 2);
      x += Math.cos(w) * ds; y += Math.sin(w) * ds;
    }
    pos.needsUpdate = true; this.blatt.vorn.geometry.computeVertexNormals();
    const n = this.blatt.vorn.geometry.attributes.normal; this.blatt.hinten.geometry.setAttribute('normal', n);
  }
  hebe() { if (this.still) { this._heben(1); return Promise.resolve(); } return this.lauf('heben', 1.15, (t) => { const q = aus(t); this._heben(q); }); }
  oeffne() {
    if (this.still) { this._klappeEinband(Math.PI); return Promise.resolve(); }
    return this.lauf('einband', 1.7, (t) => this._klappeEinband(Math.PI * sanft(t)));
  }
  schliesse() { this._klappeEinband(0.0001); this._heben(0); }

  /* ---------- Bewegungen ---------- */
  lauf(name, dauer, fn, vorher) {
    this.bew = this.bew.filter((b) => b.name !== name || (b.fertig(), false));
    vorher?.();
    if (this.still || dauer <= 0) { fn(1); return Promise.resolve(); }
    return new Promise((fertig) => this.bew.push({ name, dauer, fn, t: 0, fertig }));
  }

  /* ---------- Kamera ---------- */
  static KAEFIGE = {
    buch: { ecken: [[-24.2, 0, -9.4], [-24.2, 0, 9.4], [24.2, 0, -9.4], [24.2, 0, 9.4], [3, 8.2, -2], [21, 8.2, -2]], hoehe: 53 },
    figur: { ecken: [[1.8, 0, -3.5], [1.8, 0, 6], [22.4, 0, -3.5], [22.4, 0, 6], [2.4, 8.8, 0], [21.6, 8.8, 0]], hoehe: 30 },
    lesen: { ecken: [[-23.6, 0, -8.8], [-23.6, 0, 8.8], [-0.6, 0, -8.8], [-0.6, 0, 8.8]], hoehe: 74 },
    einband: { ecken: [[-1, 2, -9.4], [-1, 2, 9.4], [24.6, 2, -9.4], [24.6, 2, 9.4], [0, -1.7, 9.4], [24.6, -1.7, 9.4]], hoehe: 52 },
  };
  /** Passt die Kamera so ein, dass der Käfig in die freie Fläche (CSS-Pixel) passt. zusatz: {hoehe, drehung, zoom, ecken} */
  rahme(modus = this.modus, zusatz = {}, dauer = 0.9) {
    this.modus = modus; const k = { ...Buch.KAEFIGE[modus], ...zusatz };
    if (modus === 'figur') { const b = (k.breite || 20.6) / 2 * (this.gr.x < 640 ? 0.92 : 1), o = k.oben || 8.8, m = B / 2 + (k.mitte || 0); k.ecken = [[m - b, 0, -2.5], [m - b, 0, 5], [m + b, 0, -2.5], [m + b, 0, 5], [m - b, o, 1.4], [m + b, o, 1.4]]; }
    const neu = this._berechne(k), alt = { ...this.blick, ziel: this.blick.ziel.clone() };
    this.zug.drehung = 0; this.zug.hoehe = 0; this.zug.zoom = 1; this.zug.x = this.zug.y = 0;
    if (dauer <= 0) { Object.assign(this.blick, neu); return Promise.resolve(); }
    return this.lauf('kamera', dauer, (t) => {
      const q = sanft(t); this.blick.ziel.lerpVectors(alt.ziel, neu.ziel, q);
      for (const e of ['abstand', 'hoehe', 'drehung', 'ox', 'oy']) this.blick[e] = mische(alt[e], neu[e], q);
    });
  }
  _stelle(kam, b, zug = { drehung: 0, hoehe: 0, zoom: 1 }) {
    const el = THREE.MathUtils.degToRad(klemm(b.hoehe + zug.hoehe, 6, 88)), az = THREE.MathUtils.degToRad(b.drehung + zug.drehung), d = b.abstand / zug.zoom;
    kam.position.set(b.ziel.x + d * Math.cos(el) * Math.sin(az), b.ziel.y + d * Math.sin(el), b.ziel.z + d * Math.cos(el) * Math.cos(az)); kam.lookAt(b.ziel);
  }
  _berechne(k) {
    const { x: W, y: Hh } = this.gr, f = this.frei, kam = this._pk ||= new THREE.PerspectiveCamera(); kam.fov = this.kamera.fov; kam.aspect = W / Hh; kam.updateProjectionMatrix();
    const e = k.ecken.map((p) => new THREE.Vector3(...p)), ziel = k.ziel ? new THREE.Vector3(...k.ziel) : new THREE.Box3().setFromPoints(e).getCenter(new THREE.Vector3());
    const b = { ziel, hoehe: k.hoehe, drehung: k.drehung || 0 }; let lo = 10, hi = 400, m; const v = new THREE.Vector3();
    const mass = (d) => { this._stelle(kam, { ...b, abstand: d }); kam.updateMatrixWorld(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of e) { v.copy(p).project(kam); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * Hh; if (v.z > 1) return { b: 1e9, h: 1e9 }; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { b: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }; };
    for (let i = 0; i < 26; i++) { const d = (lo + hi) / 2; m = mass(d); if (m.b > f.b || m.h > f.h) lo = d; else hi = d; }
    m = mass(hi);
    return { ...b, abstand: hi / (k.zoom || 1), ox: m.cx - (f.x + f.b / 2), oy: m.cy - (f.y + f.h / 2) };
  }
  groesse(W, Hh, dpr) {
    this.gr = { x: W, y: Hh }; this.dpr = dpr; this.r.setPixelRatio(dpr); this.r.setSize(W, Hh, false); this.kamera.aspect = W / Hh;
    UNI.uRes.value.set(W, Hh);
  }
  /** Bildschirmpunkt (CSS-Pixel) eines Punkts der Welt */
  punkt(v, z) { z.copy(v).project(this.kamera); return { x: (z.x + 1) / 2 * this.gr.x, y: (1 - z.y) / 2 * this.gr.y, davor: z.z < 1 }; }
  /** Klickbares Feld der linken Seite unter dem Bildschirmpunkt, sonst 'links', 'rechts' oder null */
  treffer(x, y) {
    const s = this._strahl ||= new THREE.Raycaster(); s.setFromCamera(new THREE.Vector2(x / this.gr.x * 2 - 1, 1 - y / this.gr.y * 2), this.kamera);
    const o = s.ray.origin, d = s.ray.direction, t = -o.y / d.y; if (t < 0) return null;
    const px = o.x + d.x * t + B, py = o.z + d.z * t + H / 2; if (py < 0 || py > H || px < 0 || px > 2 * B) return null;
    if (px > B) return { id: 'rechts' };
    for (const f of [...this.felder].reverse()) if (px >= f.x && px <= f.x + f.b && py >= f.y && py <= f.y + f.h) return f;
    return { id: 'links' };
  }

  setzeLicht(dunkel, sofort) { this.dunkelZiel = dunkel ? 1 : 0; if (sofort || this.still) this._dunkel(this.dunkelZiel); }
  _dunkel(d) {
    this.dunkel = d; setzeDunkel(d);
    this.himmel.intensity = mische(1.8, 1.7, d); this.sonne.intensity = mische(1.6, 1.1, d);
    this.tisch.material.color.setScalar(mische(1, 0.055, d)); for (const m of this.schnitte) m.color.setScalar(mische(1, 0.4, d));
    for (const g of [this.links, this.rechts]) for (const m of g.userData.deckel.material) m.color.setScalar(mische(1, 0.3, d));
    this.ruecken.material.color.setScalar(mische(1, 0.3, d));
    this.szene.background.lerpColors(this._bh ||= new THREE.Color('#c3c7cc'), this._bd ||= new THREE.Color('#0a0c11'), d); this.szene.fog.color.copy(this.szene.background);
    this.beiDunkel?.(d);
  }
  bild(dt) {
    UNI.uZeit.value += dt;
    if (this.dunkel !== this.dunkelZiel) { const s = Math.sign(this.dunkelZiel - this.dunkel) * dt / 0.7; let d = this.dunkel + s; if ((this.dunkelZiel - d) * s <= 0) d = this.dunkelZiel; this._dunkel(d); }
    for (const b of [...this.bew]) { b.t = Math.min(1, b.t + dt / b.dauer); b.fn(b.t); if (b.t >= 1) { this.bew.splice(this.bew.indexOf(b), 1); b.fertig(); } }
    this._stelle(this.kamera, this.blick, this.zug);
    const weit = Math.max(1, this.blick.abstand / 80); this.szene.fog.near = 62 * weit; this.szene.fog.far = 135 * weit; // auf dem Handy steht die Kamera weiter weg
    const { x: W, y: Hh } = this.gr; this.kamera.setViewOffset(W, Hh, this.blick.ox - this.zug.x, this.blick.oy - this.zug.y, W, Hh); this.kamera.updateMatrixWorld();
  }
  zeichne() { this.r.render(this.szene, this.kamera); }
}
