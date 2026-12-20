'use strict';
// ===== Hilfsfunktionen =====
const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const fmt = n => Math.round(n).toLocaleString('de-DE') + ' €';
const fmtN = n => Math.round(n).toLocaleString('de-DE');
function angLerp(a, b, t) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; }
function col(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function loadJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
function storeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }

// ===== Einstellungen =====
const DEFAULT_SETTINGS = { quality: 'hoch', shadows: true, fov: 62, sens: 1, invertY: false, volume: 0.6, music: 0.25, showFps: false, autosave: true, dayMin: 12, touch: 'auto' };
let SET = Object.assign({}, DEFAULT_SETTINGS, loadJSON('af_settings') || {});
const QUALITY = {
  niedrig: { pr: 0.7, shadow: 1024, aa: false },
  mittel: { pr: 1, shadow: 1536, aa: true },
  hoch: { pr: 1.5, shadow: 2048, aa: true },
  ultra: { pr: 2, shadow: 4096, aa: true }
};

// ===== Renderer & Szene =====
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(SET.fov, innerWidth / innerHeight, 0.1, 420);
const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();

// Himmel
const skyUniforms = { top: { value: new THREE.Color(0x3d7fd6) }, hor: { value: new THREE.Color(0xcfe3f2) }, sunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, sunCol: { value: new THREE.Color(1, 0.95, 0.8) } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform vec3 top,hor,sunDir,sunCol;varying vec3 vP;void main(){float h=max(vP.y,0.);vec3 c=mix(hor,top,pow(h,.55));if(vP.y<0.)c=hor*.82;float s=max(dot(vP,normalize(sunDir)),0.);c+=sunCol*(pow(s,600.)*3.+pow(s,8.)*.25);gl_FragColor=vec4(c,1.);}'
}));
sky.renderOrder = -1;
scene.add(sky);
scene.fog = new THREE.Fog(col(0xcfe3f2), 70, 300);

const hemi = new THREE.HemisphereLight(0xd8ecff, 0x6b5a48, 0.62);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d8, 1.55);
sun.castShadow = true;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
const SH = 34;
Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 160 });
scene.add(sun, sun.target);
const ambient = new THREE.AmbientLight(0xffffff, 0.08);
scene.add(ambient);

// Umgebungs-Reflexionen (für Metall und Lack)
function buildEnvMap(k = 1) {
  const pm = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  const sg = new THREE.SphereGeometry(50, 32, 16), cs = [], cA = new THREE.Color(0x3a3632).multiplyScalar(k), cB = new THREE.Color(0x8fa6c0).multiplyScalar(k), cc = new THREE.Color();
  const pa = sg.attributes.position;
  for (let i = 0; i < pa.count; i++) { const h = pa.getY(i) / 50; cc.copy(cA).lerp(cB, clamp((h + 0.2) / 0.8, 0, 1)); cs.push(cc.r, cc.g, cc.b); }
  sg.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
  const g = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
  s.add(g);
  const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xd8d8d8).multiplyScalar(Math.sqrt(k)) });
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(14, 1, 3), lm); b.position.set(-20 + i * 8, 30, (i % 2) * 10 - 5); s.add(b); }
  const rt = pm.fromScene(s, 0.04);
  pm.dispose();
  return rt.texture;
}
const ENV_DAY = buildEnvMap(1), ENV_NIGHT = buildEnvMap(0.1);
scene.environment = ENV_DAY;

function applySettings() {
  const q = QUALITY[SET.quality] || QUALITY.hoch;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.pr));
  renderer.shadowMap.enabled = !!SET.shadows;
  sun.castShadow = !!SET.shadows;
  if (sun.shadow.mapSize.x !== q.shadow) {
    sun.shadow.mapSize.set(q.shadow, q.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  scene.traverse(o => { if (o.material && o.material.needsUpdate !== undefined && o.isMesh) o.material.needsUpdate = true; });
  camera.fov = SET.fov; camera.updateProjectionMatrix();
  if (typeof AudioSys !== 'undefined') AudioSys.setVolumes();
  const f = $('#fps'); if (f) f.style.display = SET.showFps ? 'block' : 'none';
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ===== Prozedurale Texturen =====
function canvasTex(w, h, draw, rx = 1, ry = 1, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.anisotropy = Math.min(8, MAX_ANISO);
  if (srgb) t.encoding = THREE.sRGBEncoding;
  return t;
}
function noise(g, w, h, n, a, b, alpha = 0.08, size = 2) {
  for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < 0.5 ? a : b; g.globalAlpha = Math.random() * alpha; const s = Math.random() * size + 0.5; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
  g.globalAlpha = 1;
}
const TEX = {};
TEX.grass = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#5c8a3a'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 9000, '#3f6b25', '#8bb352', 0.5, 2.5);
  for (let i = 0; i < 1600; i++) { g.strokeStyle = Math.random() < .5 ? '#4b7a2e' : '#7aa848'; g.globalAlpha = .5; const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-2, 2), y - rand(2, 6)); g.stroke(); }
  g.globalAlpha = 1;
}, 60, 60);
TEX.asphalt = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#3c3e42'; g.fillRect(0, 0, w, h); noise(g, w, h, 14000, '#222326', '#64676c', 0.6, 2);
}, 40, 2);
TEX.concrete = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#9a9a96'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 20000, '#7d7d79', '#b5b5b0', 0.35, 3);
  for (let i = 0; i < 10; i++) { const x = rand(0, w), y = rand(0, h), gr = g.createRadialGradient(x, y, 0, x, y, rand(30, 90)); gr.addColorStop(0, 'rgba(70,70,65,.07)'); gr.addColorStop(1, 'rgba(70,70,65,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  g.strokeStyle = 'rgba(60,60,58,.55)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
}, 1, 1);
TEX.epoxy = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#7d8a86'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 16000, '#6a7672', '#94a19d', 0.3, 2);
  for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(40,40,40,.03)'; g.beginPath(); g.ellipse(rand(0, w), rand(0, h), rand(10, 60), rand(5, 30), rand(0, 3), 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(50,55,53,.5)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
}, 1, 1);
TEX.corrugated = canvasTex(256, 256, (g, w, h) => {
  for (let x = 0; x < w; x++) { const v = 0.5 + 0.5 * Math.sin(x / w * Math.PI * 16); const c = Math.floor(150 + v * 70); g.fillStyle = `rgb(${c},${c + 4},${c + 8})`; g.fillRect(x, 0, 1, h); }
  noise(g, w, h, 3000, '#666', '#fff', 0.08, 2);
  g.fillStyle = 'rgba(90,70,40,.12)'; g.fillRect(0, h - 26, w, 26);
}, 1, 1);
TEX.brick = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#d8d2c6'; g.fillRect(0, 0, w, h);
  const bh = 16, bw = 48;
  for (let y = 0; y < h; y += bh) for (let x = -(y / bh % 2) * bw / 2; x < w; x += bw) {
    const r = randi(150, 185); g.fillStyle = `rgb(${r},${Math.floor(r * 0.48)},${Math.floor(r * 0.36)})`; g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
  }
  noise(g, w, h, 5000, '#5a2a1a', '#e8b090', 0.15, 2);
}, 1, 1);
TEX.wood = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#b98a52'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { g.strokeStyle = Math.random() < .5 ? 'rgba(120,80,40,.4)' : 'rgba(220,180,120,.3)'; g.beginPath(); const y = rand(0, h); g.moveTo(0, y); g.bezierCurveTo(w / 3, y + rand(-4, 4), w * 2 / 3, y + rand(-4, 4), w, y); g.stroke(); }
}, 1, 1);
TEX.stripes = canvasTex(128, 32, (g, w, h) => {
  g.fillStyle = '#f2c21b'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c1c1c';
  for (let x = -h; x < w; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, 0); g.lineTo(x + 32, 0); g.lineTo(x + 16, h); g.fill(); }
}, 1, 1);
TEX.roof = canvasTex(256, 256, (g, w, h) => {
  for (let x = 0; x < w; x++) { const v = 0.5 + 0.5 * Math.sin(x / w * Math.PI * 12); const c = Math.floor(125 + v * 50); g.fillStyle = `rgb(${c},${c + 3},${c + 6})`; g.fillRect(x, 0, 1, h); }
  noise(g, w, h, 4000, '#333', '#ccc', 0.12, 2);
}, 1, 1);
TEX.soft = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, 1, 1);

function textTex(lines, o = {}) {
  const w = o.w || 512, h = o.h || 128;
  return canvasTex(w, h, (g) => {
    g.fillStyle = o.bg || '#1d2a3a'; g.fillRect(0, 0, w, h);
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); }
    g.fillStyle = o.fg || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const arr = Array.isArray(lines) ? lines : [lines];
    const fs = o.size || Math.floor(h * 0.55 / arr.length);
    arr.forEach((l, i) => { g.font = `${i === 0 ? 800 : 600} ${i === 0 ? fs : Math.floor(fs * 0.62)}px "Barlow Condensed", Arial, sans-serif`; g.fillText(l, w / 2, h / (arr.length + 1) * (i + 1) + (arr.length > 1 && i === 0 ? -4 : 0)); });
  }, 1, 1);
}
function signMesh(lines, w, h, o = {}) {
  const t = textTex(lines, Object.assign({ w: 512, h: Math.round(512 * h / w) }, o));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: o.glow ? 0xffffff : 0x000000, emissiveMap: o.glow ? t : null, emissiveIntensity: o.glow ? 0.35 : 0 }));
  return m;
}
// Schwebendes Text-Schild (Sprite), dessen Text man ändern kann
function makeLabel(text, o = {}) {
  const c = document.createElement('canvas'); c.width = o.w || 384; c.height = o.h || 96;
  const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: o.depthTest !== false, fog: false }));
  const sc = o.scale || 2.4; sp.scale.set(sc, sc * c.height / c.width, 1);
  sp.userData.set = (txt, sub, color) => {
    const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
    const r = 22; g.fillStyle = o.bg || 'rgba(18,22,28,.82)';
    g.beginPath(); g.moveTo(r, 4); g.arcTo(c.width - 4, 4, c.width - 4, c.height - 4, r); g.arcTo(c.width - 4, c.height - 4, 4, c.height - 4, r); g.arcTo(4, c.height - 4, 4, 4, r); g.arcTo(4, 4, c.width - 4, 4, r); g.fill();
    g.fillStyle = color || '#ffc21a'; g.fillRect(4, c.height - 12, c.width - 8, 8);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    g.font = `800 ${sub ? 34 : 42}px "Barlow Condensed", Arial, sans-serif`;
    g.fillText(txt, c.width / 2, sub ? c.height * 0.33 : c.height * 0.46);
    if (sub) { g.font = '600 27px "Barlow Condensed", Arial, sans-serif'; g.fillStyle = '#d6dde6'; g.fillText(sub, c.width / 2, c.height * 0.68); }
    tex.needsUpdate = true;
  };
  sp.userData.set(text, o.sub, o.color);
  return sp;
}

// ===== Materialien =====
const MAT = {
  vc: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.05 }),
  vcMetal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.65 }),
  vcPaint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.35, envMapIntensity: 1.2 }),
  vcRubber: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }),
  vcGlow: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0.9 }),
  glass: new THREE.MeshStandardMaterial({ color: col(0x1d2b38), roughness: 0.05, metalness: 0.6, envMapIntensity: 1.6 }),
  winGlass: new THREE.MeshStandardMaterial({ color: col(0x9cc4dc), roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.35, depthWrite: false }),
  item: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 }),
};

// ===== Geometrie-Baukasten: viele Teile -> wenige Zeichenaufrufe =====
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function mergeParts(parts) {
  let total = 0; const arr = [];
  for (const p of parts) {
    let g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    g.applyMatrix4(p.m); arr.push([g, p.c]); total += g.attributes.position.count;
  }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), cl = new Float32Array(total * 3);
  let o = 0;
  for (const [g, c] of arr) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    for (let i = 0; i < n; i++) { cl[(o + i) * 3] = c.r; cl[(o + i) * 3 + 1] = c.g; cl[(o + i) * 3 + 2] = c.b; }
    o += n; g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(cl, 3));
  geo.computeBoundingSphere(); geo.computeBoundingBox();
  return geo;
}
class Builder {
  constructor() { this.g = {}; this.cur = 'vc'; }
  use(m) { this.cur = m; return this; }
  add(geo, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    _m4.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
    (this.g[this.cur] = this.g[this.cur] || []).push({ geo, c: col(c), m: _m4.clone() });
    return this;
  }
  box(w, h, d, c, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  cyl(rt, rb, h, seg, c, x, y, z, rx, ry, rz) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, rx, ry, rz); }
  sph(r, c, x, y, z, sx = 1, sy = 1, sz = 1) { return this.add(new THREE.SphereGeometry(r, 14, 10), c, x, y, z, 0, 0, 0, sx, sy, sz); }
  tor(r, t, c, x, y, z, rx, ry, rz, seg = 20) { return this.add(new THREE.TorusGeometry(r, t, 8, seg), c, x, y, z, rx, ry, rz); }
  geo(m) { return this.g[m] ? mergeParts(this.g[m]) : null; }
  build(shadow = true) {
    const grp = new THREE.Group();
    for (const k in this.g) { const m = new THREE.Mesh(mergeParts(this.g[k]), MAT[k]); m.castShadow = shadow; m.receiveShadow = true; grp.add(m); }
    return grp;
  }
}

// ===== Partikel (Funken, Rauch) =====
const Particles = (() => {
  const N = 600;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), colr = new Float32Array(N * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  const mat = new THREE.PointsMaterial({ size: 0.09, vertexColors: true, map: TEX.soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  const P = []; for (let i = 0; i < N; i++) P.push({ life: 0, v: new THREE.Vector3(), p: new THREE.Vector3(), c: new THREE.Color() });
  let idx = 0;
  // Rauch als Sprites
  const smokeMat = new THREE.SpriteMaterial({ map: TEX.soft, color: 0x8a8a8a, transparent: true, opacity: 0.35, depthWrite: false });
  const smoke = []; for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(smokeMat.clone()); s.visible = false; scene.add(s); smoke.push({ s, life: 0, v: new THREE.Vector3() }); }
  let si = 0;
  return {
    sparks(p, n = 8, color = 0xffb040, speed = 3) {
      for (let i = 0; i < n; i++) { const q = P[idx = (idx + 1) % N]; q.life = rand(0.3, 0.7); q.p.copy(p); q.v.set(rand(-1, 1), rand(0.4, 1.6), rand(-1, 1)).multiplyScalar(speed); q.c.set(color); }
    },
    puff(p, scale = 1, color = 0x8a8a8a) {
      const q = smoke[si = (si + 1) % smoke.length]; q.life = 1; q.s.visible = true; q.s.position.copy(p); q.s.material.color.set(color); q.s.userData.sc = scale; q.v.set(rand(-0.2, 0.2), rand(0.6, 1.1), rand(-0.2, 0.2));
    },
    update(dt) {
      for (let i = 0; i < N; i++) {
        const q = P[i];
        if (q.life > 0) { q.life -= dt; q.v.y -= 9 * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < 0.02) { q.p.y = 0.02; q.v.y *= -0.3; q.v.x *= 0.6; q.v.z *= 0.6; } }
        pos[i * 3] = q.p.x; pos[i * 3 + 1] = q.life > 0 ? q.p.y : -50; pos[i * 3 + 2] = q.p.z;
        const k = clamp(q.life * 2, 0, 1); colr[i * 3] = q.c.r * k; colr[i * 3 + 1] = q.c.g * k; colr[i * 3 + 2] = q.c.b * k;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
      for (const q of smoke) {
        if (q.life <= 0) continue;
        q.life -= dt * 0.35; q.s.position.addScaledVector(q.v, dt);
        const sc = (1.6 - q.life) * 1.6 * q.s.userData.sc; q.s.scale.set(sc, sc, 1); q.s.material.opacity = Math.max(0, q.life) * 0.35;
        if (q.life <= 0) q.s.visible = false;
      }
    }
  };
})();

// ===== Ton (alles synthetisch per WebAudio) =====
const AudioSys = {
  ctx: null, master: null, sfxG: null, musG: null, musT: 0, step: 0,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
      this.sfxG = this.ctx.createGain(); this.sfxG.connect(this.master);
      this.musG = this.ctx.createGain(); this.musG.connect(this.master);
      this.setVolumes();
    } catch (e) { this.ctx = null; }
  },
  setVolumes() { if (!this.ctx) return; this.master.gain.value = SET.volume; this.musG.gain.value = SET.music * 0.5; },
  tone(f, d, type = 'sine', v = 0.2, slide = 0, delay = 0, dest) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(dest || this.sfxG); o.start(t); o.stop(t + d + 0.05);
  },
  noise(d, v = 0.2, freq = 1200, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, n = Math.floor(this.ctx.sampleRate * d), b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource(); s.buffer = b; const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; const g = this.ctx.createGain(); g.gain.value = v;
    s.connect(f); f.connect(g); g.connect(this.sfxG); s.start(t);
  },
  play(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'click': this.tone(900, 0.05, 'square', 0.05); break;
      case 'pick': this.tone(320, 0.12, 'triangle', 0.15, 200); break;
      case 'drop': this.tone(260, 0.14, 'triangle', 0.15, -120); this.noise(0.08, 0.1, 400); break;
      case 'cash': this.tone(1320, 0.09, 'square', 0.06); this.tone(1760, 0.25, 'square', 0.06, 0, 0.08); this.noise(0.1, 0.05, 5000, 0.02); break;
      case 'level': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.14, 0, i * 0.1)); break;
      case 'error': this.tone(180, 0.2, 'sawtooth', 0.08); break;
      case 'horn': this.tone(311, 0.45, 'sawtooth', 0.07); this.tone(370, 0.45, 'sawtooth', 0.06); break;
      case 'ratchet': for (let i = 0; i < 3; i++) this.noise(0.03, 0.18, 3000, i * 0.06); break;
      case 'weld': this.noise(0.15, 0.12, 6000); break;
      case 'build': this.noise(0.2, 0.25, 300); this.tone(140, 0.3, 'square', 0.08, -60, 0.05); this.noise(0.15, 0.2, 800, 0.25); break;
      case 'done': this.tone(784, 0.12, 'triangle', 0.12); this.tone(1175, 0.2, 'triangle', 0.12, 0, 0.1); break;
      case 'press': this.noise(0.12, 0.25, 200); this.tone(90, 0.15, 'sine', 0.2, -40); break;
      case 'door': this.noise(1.2, 0.08, 500); break;
    }
  },
  // Ruhige Hintergrundmusik: einfache Akkordfolge
  musicTick(dt) {
    if (!this.ctx || SET.music <= 0) return;
    this.musT -= dt; if (this.musT > 0) return;
    this.musT = 0.5;
    const chords = [[220, 277, 330], [196, 247, 294], [175, 220, 262], [196, 247, 330]];
    const c = chords[Math.floor(this.step / 8) % 4];
    if (this.step % 8 === 0) c.forEach(f => this.tone(f / 2, 4, 'sine', 0.05, 0, 0, this.musG));
    const arp = [0, 1, 2, 1, 2, 0, 1, 2];
    if (Math.random() < 0.8) this.tone(c[arp[this.step % 8]] * 2, 0.4, 'triangle', 0.025, 0, 0, this.musG);
    if (this.step % 2 === 0) { const t = this.ctx.currentTime; this.tone(60, 0.12, 'sine', 0.05, -20, 0, this.musG); }
    this.step++;
  }
};
