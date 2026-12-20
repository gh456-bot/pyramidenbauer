'use strict';
// Die Krone von Eschenfels – ein Open-World-Ritterspiel mit three.js (r128)
{
const $ = id => document.getElementById(id);
const rnd = Math.random, PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = b - a; while (d > PI) d -= TAU; while (d < -PI) d += TAU; return d; };
let seed = 20261220;
const srnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const pick = a => a[Math.floor(srnd() * a.length)];

// ================= Rauschen und Gelände =================
function hash(x, z) { const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < 5; i++) { s += a * vnoise(x * f, z * f); n += a; a *= .5; f *= 2.03; } return s / n; }

const W = 320, N = 160, CELL = 2 * W / N, WATER = -3, CAVEZ = 2000;
function rawH(x, z) {
  let h = (fbm(x * .007 + 3.1, z * .007 + 7.7) - .5) * 34 + (fbm(x * .025, z * .025) - .5) * 5;
  const m = sstep(-105, -205, z);
  if (m > 0) h += m * (22 + fbm(x * .018 + 9, z * .018) * 75);
  const d = Math.max(Math.abs(x), Math.abs(z));
  if (d > 232) h += sstep(232, 312, d) * (45 + fbm(x * .02, z * .02) * 50);
  const ld = Math.hypot(x - 150, z - 140);
  if (ld < 62) h = lerp(WATER - 5, h, sstep(18, 62, ld));
  return h;
}
const LOC = {
  eschen: { x: -60, z: 40, n: 'Burg Eschenfels', s: 'Sitz von Lord Konrad', r: 34 },
  dorf: { x: 40, z: 110, n: 'Dorf Lindental', s: 'Händler, Schmied und Taverne', r: 38 },
  hof: { x: -150, z: 140, n: 'Gretas Hof', s: 'Felder und Schafe', r: 24 },
  lager: { x: 195, z: -15, n: 'Dunkelwald', s: 'Hier lagern Banditen', r: 26 },
  ruine: { x: -190, z: -60, n: 'Burgruine Falkenhorst', s: 'Verfallen und verflucht', r: 28 },
  raben: { x: 150, z: -175, n: 'Burg Rabenstein', s: 'Festung des Raubritters', r: 38 },
  see: { x: 150, z: 140, n: 'Silbersee', s: '', r: 40 },
  klause: { x: -150, z: -45, n: 'Klause des Einsiedlers', s: '', r: 8 },
};
const FLATS = [[-60, 40, 34, 26], [40, 110, 40, 24], [-150, 140, 26, 18], [195, -15, 20, 16], [-190, -60, 28, 18], [150, -175, 34, 42, 16], [-150, -45, 7, 9],
  [-50, -146, 6, 9], [264, 60, 6, 9], [-240, -146, 6, 9]].map(([x, z, r, f, h]) => ({ x, z, r, f, h: h ?? Math.max(rawH(x, z), WATER + 1.5) }));
function flatH(x, z) {
  let h = rawH(x, z);
  for (const f of FLATS) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + f.f) h = lerp(f.h, h, sstep(f.r, f.r + f.f, d)); }
  return h;
}
const ROADS = [
  [[-60, 66], [-20, 85], [20, 104], [40, 110]],
  [[-60, 66], [-100, 100], [-150, 140]],
  [[40, 110], [100, 60], [120, 0], [135, -70], [150, -148]],
  [[-60, 66], [-62, 0], [-55, -80], [-50, -140]],
  [[-62, 0], [-130, -40], [-150, -37], [-188, -40]],
  [[120, 0], [170, -10], [190, -15]],
];
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const t = l ? clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
function roadDist(x, z) { let m = 1e9; for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) m = Math.min(m, segDist(x, z, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1])); return m; }

const G = new Float32Array((N + 1) * (N + 1));
function groundAt(x, z) {
  if (z > CAVEZ) return 0;
  const fx = (x + W) / CELL, fz = (z + W) / CELL;
  const ix = clamp(Math.floor(fx), 0, N - 1), iz = clamp(Math.floor(fz), 0, N - 1);
  const u = clamp(fx - ix, 0, 1), v = clamp(fz - iz, 0, 1), R = N + 1;
  const a = G[ix + iz * R], b = G[ix + (iz + 1) * R], c = G[ix + 1 + (iz + 1) * R], d = G[ix + 1 + iz * R];
  return u + v < 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
}

// ================= Renderer =================
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9cc8ef, 70, 320);
scene.background = new THREE.Color(0x9cc8ef);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 320);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const hemi = new THREE.HemisphereLight(0xd6ecff, 0x5a5a32, .75); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d0, .95);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 300 });
sun.shadow.bias = -0.0006;
scene.add(sun); scene.add(sun.target);
const torch = new THREE.PointLight(0xffa850, 0, 22, 1.6); scene.add(torch);
const caveLights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xff9a40, 0, 30, 1.4); scene.add(l); return l; });

const outdoor = new THREE.Group(); scene.add(outdoor);
const GB = new THREE.BoxGeometry(1, 1, 1);
const MC = {};
function mat(c) { return MC[c] || (MC[c] = new THREE.MeshLambertMaterial({ color: c })); }

// ================= Prozedurale Texturen (Steinquader, Fels, Pflaster, Gras) =================
function cnv(n) { const c = document.createElement('canvas'); c.width = c.height = n; return c; }
function toTex(c) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; }
function grain(ctx, n, amt) { const d = ctx.getImageData(0, 0, n, n), a = d.data; for (let i = 0; i < a.length; i += 4) { const v = (Math.random() - .5) * amt; a[i] += v; a[i + 1] += v; a[i + 2] += v; } ctx.putImageData(d, 0, 0); }
// Mauerwerk: Quader in Reihen, eingekerbte Mörtelfugen, Kanten hell/dunkel wie gemeißelt
function stoneTex() {
  const n = 512, c = cnv(n), x = c.getContext('2d'), rh = 64;
  x.fillStyle = 'rgb(70,68,64)'; x.fillRect(0, 0, n, n);
  for (let r = 0; r < n / rh; r++) {
    const ws = []; let sum = 0; while (sum < n - 60) { const w = 70 + Math.random() * 90; ws.push(w); sum += w; }
    const k = n / sum, off = Math.random() * n; let xx = 0;
    for (const w0 of ws) {
      const w = w0 * k, v = 150 + Math.random() * 60, y = r * rh;
      for (const sx of [xx + off - n, xx + off]) {
        const L = sx + 3, T = y + 3, W_ = w - 6, H_ = rh - 6;
        x.fillStyle = `rgb(${v},${v},${v - 4})`; x.fillRect(L, T, W_, H_);
        x.fillStyle = `rgba(255,255,250,.28)`; x.fillRect(L, T, W_, 4); x.fillRect(L, T, 3, H_);
        x.fillStyle = `rgba(0,0,0,.38)`; x.fillRect(L, T + H_ - 5, W_, 5); x.fillRect(L + W_ - 4, T, 4, H_);
        for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},.07)`; x.beginPath(); x.arc(L + Math.random() * W_, T + Math.random() * H_, 4 + Math.random() * 12, 0, TAU); x.fill(); }
        if (Math.random() < .35) { x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1.5; x.beginPath(); let px = L + Math.random() * W_, py = T + 2; x.moveTo(px, py); for (let i = 0; i < 4; i++) { px += (Math.random() - .5) * 18; py += H_ / 4; x.lineTo(px, py); } x.stroke(); }
      }
      xx += w;
    }
  }
  grain(x, n, 26); return toTex(c);
}
// Voronoi-Zellen, kachelbar: für Fels mit Rissen und für Kopfsteinpflaster
function voronoiTex(cells, crack, round) {
  const n = 256, c = cnv(n), x = c.getContext('2d'), img = x.createImageData(n, n), a = img.data;
  const P = []; for (let i = 0; i < cells; i++) P.push([Math.random() * n, Math.random() * n, 120 + Math.random() * 90]);
  for (let py = 0; py < n; py++) for (let px = 0; px < n; px++) {
    let d1 = 1e9, d2 = 1e9, sh = 0;
    for (const p of P) for (let ox = -n; ox <= n; ox += n) for (let oy = -n; oy <= n; oy += n) {
      const dx = px - p[0] - ox, dy = py - p[1] - oy, d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; sh = p[2]; } else if (d < d2) d2 = d;
    }
    const e = Math.sqrt(d2) - Math.sqrt(d1);
    let v = sh;
    if (round) v *= 1.15 - Math.min(1, Math.sqrt(d1) / (n / Math.sqrt(cells))) * .55;
    v *= e < crack ? .25 + .75 * e / crack : 1;
    const i = (py * n + px) * 4; a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = 255;
  }
  x.putImageData(img, 0, 0); grain(x, n, 30); return toTex(c);
}
function grassTex() {
  const n = 256, c = cnv(n), x = c.getContext('2d');
  x.fillStyle = 'rgb(175,175,175)'; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 900; i++) { const v = 120 + Math.random() * 110, px = Math.random() * n, py = Math.random() * n, r = 6 + Math.random() * 18; x.fillStyle = `rgba(${v},${v},${v},.18)`; for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) { x.beginPath(); x.arc(px + ox, py + oy, r, 0, TAU); x.fill(); } }
  for (let i = 0; i < 5000; i++) { const v = Math.random() < .5 ? 90 + Math.random() * 50 : 210 + Math.random() * 45, px = Math.random() * n, py = Math.random() * n, h = 3 + Math.random() * 6, lean = (Math.random() - .5) * 4; x.strokeStyle = `rgba(${v},${v},${v},.55)`; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + lean, py - h); x.stroke(); }
  grain(x, n, 20); return toTex(c);
}
const TX = { stone: stoneTex(), rock: voronoiTex(26, 3.5, false), cobble: voronoiTex(70, 2.8, true), grass: grassTex() };
// Triplanare Projektion in Weltkoordinaten: braucht keine UVs, funktioniert auch für zusammengefasste und instanzierte Meshes
const TRI_V = `#include <begin_vertex>
  vec4 tP = vec4(transformed, 1.0); vec3 tN = objectNormal;
  #ifdef USE_INSTANCING
  tP = instanceMatrix * tP; tN = mat3(instanceMatrix) * tN;
  #endif
  vWP = (modelMatrix * tP).xyz; vWN = normalize(mat3(modelMatrix) * tN);`;
const TRI_F = `vec3 tri(sampler2D t, float s) { vec3 b = pow(abs(normalize(vWN)), vec3(4.0)); b /= (b.x + b.y + b.z);
  return texture2D(t, vWP.zy * s).rgb * b.x + texture2D(t, vWP.xz * s).rgb * b.y + texture2D(t, vWP.xy * s).rgb * b.z; }`;
function triMat(c, tex, scale, str) {
  const m = new THREE.MeshLambertMaterial({ color: c });
  m.onBeforeCompile = sh => {
    sh.uniforms.tTex = { value: tex }; sh.uniforms.tScale = { value: scale }; sh.uniforms.tStr = { value: str };
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <begin_vertex>', TRI_V);
    sh.fragmentShader = 'uniform sampler2D tTex; uniform float tScale; uniform float tStr; varying vec3 vWP; varying vec3 vWN;\n' + TRI_F + '\n' +
      sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(1.0), tri(tTex, tScale) * 1.3, tStr);');
  };
  return m;
}
const stoneMat = c => MC['s' + c] || (MC['s' + c] = triMat(c, TX.stone, .25, .9));
const rockMat = c => MC['r' + c] || (MC['r' + c] = triMat(c, TX.rock, .22, .85));
const cobbleMat = c => MC['c' + c] || (MC['c' + c] = triMat(c, TX.cobble, .75, .6));
function bx(w, h, d, c, x, y, z, parent, cast = true) {
  const m = new THREE.Mesh(GB, typeof c === 'number' ? mat(c) : c);
  m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
  (parent || outdoor).add(m); return m;
}
function mesh(geo, c, x, y, z, parent, cast = true) {
  const m = new THREE.Mesh(geo, typeof c === 'number' ? mat(c) : c);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; (parent || outdoor).add(m); return m;
}
const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa030 });
const flameMat2 = new THREE.MeshBasicMaterial({ color: 0xffe080 });
const winMat = new THREE.MeshLambertMaterial({ color: 0x3a3226, emissive: 0x000000 });
const darkMat = new THREE.MeshBasicMaterial({ color: 0x050403 });
const FLAMES = [];
function flame(x, y, z, s, parent) {
  const g = new THREE.Group(); g.position.set(x, y, z); (parent || outdoor).add(g);
  const a = new THREE.Mesh(new THREE.ConeGeometry(.28 * s, .9 * s, 6), flameMat); a.position.y = .45 * s; g.add(a);
  const b = new THREE.Mesh(new THREE.ConeGeometry(.15 * s, .55 * s, 6), flameMat2); b.position.y = .3 * s; g.add(b);
  g.userData.ph = rnd() * 10; g.userData.dyn = true; FLAMES.push(g); return g;
}

// ================= Kollision =================
const CG = new Map(), CS = 16;
function addCol(c) {
  for (let i = Math.floor(c.minx / CS); i <= Math.floor(c.maxx / CS); i++)
    for (let j = Math.floor(c.minz / CS); j <= Math.floor(c.maxz / CS); j++) {
      const k = i + ',' + j; let l = CG.get(k); if (!l) CG.set(k, l = []); l.push(c);
    }
  return c;
}
const colBox = (x, z, w, d, top = 999) => addCol({ t: 0, minx: x - w / 2, maxx: x + w / 2, minz: z - d / 2, maxz: z + d / 2, top });
const colCirc = (x, z, r) => addCol({ t: 1, x, z, r, minx: x - r, maxx: x + r, minz: z - r, maxz: z + r, top: 999 });
function resolve(p, r) {
  const ci = Math.floor(p.x / CS), cj = Math.floor(p.z / CS);
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    const l = CG.get(i + ',' + j); if (!l) continue;
    for (const c of l) {
      if (c.off) continue;
      if (c.t === 1) {
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = r + c.r;
        if (d < m && d > 1e-5) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; }
      } else {
        if (p.x < c.minx - r || p.x > c.maxx + r || p.z < c.minz - r || p.z > c.maxz + r) continue;
        const cx = clamp(p.x, c.minx, c.maxx), cz = clamp(p.z, c.minz, c.maxz);
        const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
          else {
            const a = p.x - c.minx, b = c.maxx - p.x, e = p.z - c.minz, f = c.maxz - p.z, m = Math.min(a, b, e, f);
            if (m === a) p.x = c.minx - r; else if (m === b) p.x = c.maxx + r; else if (m === e) p.z = c.minz - r; else p.z = c.maxz + r;
          }
        }
      }
    }
  }
}
function blockedAt(x, y, z) {
  const l = CG.get(Math.floor(x / CS) + ',' + Math.floor(z / CS)); if (!l) return false;
  for (const c of l) if (!c.off && c.t === 0 && y < c.top && x > c.minx && x < c.maxx && z > c.minz && z < c.maxz) return true;
  return false;
}

// ================= Gelände bauen =================
const vcol = new THREE.Color();
const C_GRASS1 = new THREE.Color(0x5b8a36), C_GRASS2 = new THREE.Color(0x86a845), C_DRY = new THREE.Color(0xa3a457), C_SAND = new THREE.Color(0xcdb884),
  C_ROCK = new THREE.Color(0x7f7b74), C_SNOW = new THREE.Color(0xf1f4f7), C_ROAD = new THREE.Color(0x9b7c54), C_COURT = new THREE.Color(0x8d8777), C_FOREST = new THREE.Color(0x3f6a2a);
let terrainColors;
function buildTerrain() {
  const geo = new THREE.PlaneGeometry(2 * W, 2 * W, N, N); geo.rotateX(-PI / 2);
  const pos = geo.attributes.position, R = N + 1;
  for (let i = 0; i < pos.count; i++) { const h = flatH(pos.getX(i), pos.getZ(i)); pos.setY(i, h); G[i] = h; }
  const cols = new Float32Array(pos.count * 3);
  terrainColors = new Uint8ClampedArray(pos.count * 4); const roadM = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = G[i], ix = i % R, iz = (i / R) | 0;
    const hx = G[Math.min(ix + 1, N) + iz * R] - G[Math.max(ix - 1, 0) + iz * R], hz = G[ix + Math.min(iz + 1, N) * R] - G[ix + Math.max(iz - 1, 0) * R];
    const slope = Math.hypot(hx, hz) / (2 * CELL);
    const n = fbm(x * .02 + 40, z * .02);
    vcol.copy(C_GRASS1).lerp(C_GRASS2, clamp(n * 1.6 - .3, 0, 1));
    if (fbm(x * .006 - 9, z * .006) > .58) vcol.lerp(C_DRY, .5);
    if (fbm(x * .01 + 5, z * .01 + 2) < .4) vcol.lerp(C_FOREST, .45);
    if (h < WATER + 1.4) vcol.lerp(C_SAND, clamp((WATER + 1.4 - h) / 1.2, 0, 1));
    const rock = clamp((slope - .55) * 2.2, 0, 1) + clamp((h - 38) / 14, 0, 1);
    vcol.lerp(C_ROCK, clamp(rock, 0, 1));
    if (h > 70) vcol.lerp(C_SNOW, clamp((h - 70) / 8, 0, 1));
    const rd = roadDist(x, z); if (rd < 4) vcol.lerp(C_ROAD, clamp((4 - rd) / 2.2, 0, .9));
    roadM[i] = Math.max(clamp((4.2 - rd) / 2.5, 0, 1), clamp((16 - Math.hypot(x - LOC.dorf.x, z - LOC.dorf.z)) / 4, 0, 1));
    for (const k of ['eschen', 'raben', 'ruine']) { const L = LOC[k], hs = k === 'raben' ? 26 : k === 'ruine' ? 20 : 24; if (Math.abs(x - L.x) < hs && Math.abs(z - L.z) < hs) vcol.lerp(C_COURT, .8); }
    if (Math.hypot(x - LOC.dorf.x, z - LOC.dorf.z) < 30) vcol.lerp(C_ROAD, .25);
    vcol.offsetHSL(0, 0, (hash(ix, iz) - .5) * .035);
    cols[i * 3] = vcol.r; cols[i * 3 + 1] = vcol.g; cols[i * 3 + 2] = vcol.b;
    terrainColors[i * 4] = vcol.r * 255; terrainColors[i * 4 + 1] = vcol.g * 255; terrainColors[i * 4 + 2] = vcol.b * 255; terrainColors[i * 4 + 3] = 255;
    if (h < WATER - .2) { const t = clamp((WATER - h) / 5, .35, 1); terrainColors[i * 4] = lerp(vcol.r * 255, 50, t); terrainColors[i * 4 + 1] = lerp(vcol.g * 255, 110, t); terrainColors[i * 4 + 2] = lerp(vcol.b * 255, 160, t); }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.setAttribute('aRoad', new THREE.BufferAttribute(roadM, 1));
  geo.computeVertexNormals();
  const tm = new THREE.MeshLambertMaterial({ vertexColors: true });
  tm.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tGrass: { value: TX.grass }, tRock: { value: TX.rock }, tCob: { value: TX.cobble } });
    sh.vertexShader = 'attribute float aRoad; varying float vRoad; varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <begin_vertex>', TRI_V + '\n vRoad = aRoad;');
    sh.fragmentShader = 'uniform sampler2D tGrass; uniform sampler2D tRock; uniform sampler2D tCob; varying float vRoad; varying vec3 vWP; varying vec3 vWN;\n' + TRI_F + '\n' +
      sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float slope = 1.0 - smoothstep(.62, .86, normalize(vWN).y);
      vec3 g = texture2D(tGrass, vWP.xz * .23).rgb * (.75 + .5 * texture2D(tGrass, vWP.xz * .021).r);
      vec3 det = mix(g, tri(tRock, .1), slope);
      det = mix(det, mix(vec3(.72), mix(texture2D(tCob, vWP.xz * .6).rgb, texture2D(tRock, vWP.xz * .9).rgb, .5), .6), vRoad);
      diffuseColor.rgb *= det * 1.35;`);
  };
  const m = new THREE.Mesh(geo, tm);
  m.receiveShadow = true; m.userData.dyn = true; outdoor.add(m);
  const wgeo = new THREE.PlaneGeometry(2 * W + 400, 2 * W + 400, 1, 1); wgeo.rotateX(-PI / 2);
  const water = new THREE.Mesh(wgeo, new THREE.MeshPhongMaterial({ color: 0x3b7fae, transparent: true, opacity: .8, shininess: 90, specular: 0x9fc8e8 }));
  water.position.y = WATER; water.receiveShadow = true; water.userData.dyn = true; outdoor.add(water);
}

// ================= Instanzen (Zinnen, Bäume, Felsen) =================
const MERL = [];
function merlons(x1, z1, x2, z2, y, t, c) {
  const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.floor(len / 1.8));
  for (let i = 0; i <= n; i += 1) {
    if (i % 2) continue;
    const k = n ? i / n : 0; MERL.push([lerp(x1, x2, k), y + .55, lerp(z1, z2, k), x1 === x2 ? t + .1 : .95, 1.1, x1 === x2 ? .95 : t + .1, c]);
  }
}
// Instanzen werden in 64er-Kacheln aufgeteilt, damit nur sichtbare Kacheln gezeichnet werden (auch im Schattenpass)
const CHUNK = 112;
const LODS = [];
function buildInstanced(list, geo, colorFn, mt, maxD = 9999) {
  const material = mt || new THREE.MeshLambertMaterial({ color: 0xffffff }), grp = new THREE.Group(), chunks = new Map();
  for (const a of list) { const k = Math.floor(a.x / CHUNK) + ',' + Math.floor(a.z / CHUNK); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(a); }
  geo.computeBoundingSphere(); const gr = geo.boundingSphere.radius + geo.boundingSphere.center.length();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  for (const arr of chunks.values()) {
    let cx = 0, cy = 0, cz = 0; for (const a of arr) { cx += a.x; cy += a.y; cz += a.z; } cx /= arr.length; cy /= arr.length; cz /= arr.length;
    let rad = 0; for (const a of arr) rad = Math.max(rad, Math.hypot(a.x - cx, a.y - cy, a.z - cz) + gr * Math.max(a.sx, a.sy, a.sz));
    const g2 = geo.clone(); g2.boundingSphere = new THREE.Sphere(new THREE.Vector3(), rad);
    const im = new THREE.InstancedMesh(g2, material, arr.length); im.position.set(cx, cy, cz);
    arr.forEach((a, i) => { e.set(a.rx || 0, a.ry || 0, a.rz || 0); q.setFromEuler(e); p.set(a.x - cx, a.y - cy, a.z - cz); s.set(a.sx, a.sy, a.sz); m4.compose(p, q, s); im.setMatrixAt(i, m4); c.setHex(colorFn(a)); im.setColorAt(i, c); });
    im.castShadow = true; im.receiveShadow = true; im.userData.lod = { x: cx, z: cz, r: rad, d: maxD }; if (maxD < 9999) LODS.push(im); grp.add(im);
  }
  outdoor.add(grp); return grp;
}

// ================= Burgen =================
const BANNERS = [], GATES = {};
function castle(o) {
  const { x, z, hs } = o, H = o.h, T = 2.4, y0 = groundAt(x, z), st = stoneMat(o.stone);
  const g = new THREE.Group(); outdoor.add(g);
  const wall = (cx, cz, w, d, hh) => { bx(w, hh + 6, d, st, cx, y0 + hh / 2 - 3, cz, g); colBox(cx, cz, w, d, y0 + hh); if (!o.ruin) merlons(cx - (w > d ? w / 2 : 0), cz - (w > d ? 0 : d / 2), cx + (w > d ? w / 2 : 0), cz + (w > d ? 0 : d / 2), y0 + hh, T, o.stone); if (!o.ruin) slits(cx, cz, w, d, hh); };
  // Schießscharten: schmale Kerben in der Außenseite der Mauer
  const slits = (cx, cz, w, d, hh) => {
    const along = w > d, L = along ? w : d, n = Math.floor(L / 5.5), out = along ? Math.sign(cz - z) : Math.sign(cx - x);
    for (let i = 0; i < n; i++) {
      const k = (i + .5) / n - .5, px = along ? cx + k * L : cx + out * (w / 2 + .01), pz = along ? cz + out * (d / 2 + .01) : cz + k * L;
      bx(along ? .26 : .12, 1.5, along ? .12 : .26, darkMat, px, y0 + hh * .62, pz, g, false);
      bx(along ? .7 : .12, .22, along ? .12 : .7, darkMat, px, y0 + hh * .62, pz, g, false);
    }
  };
  const segs = [];
  segs.push([x, z - hs, 2 * hs, T]); segs.push([x - hs, z, T, 2 * hs]); segs.push([x + hs, z, T, 2 * hs]);
  const gw = 4.5; segs.push([x - (hs + gw) / 2, z + hs, hs - gw, T]); segs.push([x + (hs + gw) / 2, z + hs, hs - gw, T]);
  for (const [cx, cz, w, d] of segs) {
    if (o.ruin) {
      const along = w > d, L = along ? w : d, n = Math.ceil(L / 5);
      for (let i = 0; i < n; i++) {
        const k = (i + .5) / n - .5, hh = srnd() < .25 ? 0 : 2 + srnd() * (H - 2);
        if (hh === 0) { if (srnd() < .7) { const rx = along ? cx + k * L : cx, rz = along ? cz : cz + k * L; mesh(new THREE.DodecahedronGeometry(1 + srnd()), st, rx, y0 + .3, rz, g); colCirc(rx, rz, 1.2); } continue; }
        along ? wall(cx + k * L, cz, L / n + .05, d, hh) : wall(cx, cz + k * L, w, L / n + .05, hh);
      }
    } else wall(cx, cz, w, d, H);
  }
  const tower = (tx, tz, r, th) => {
    const tw = mesh(new THREE.CylinderGeometry(r, r * 1.08, th + 6, 12), st, tx, y0 + th / 2 - 3, tz, g); colCirc(tx, tz, r);
    if (o.ruin) return;
    const ring = new THREE.CylinderGeometry(r + .3, r + .3, .5, 12); mesh(ring, st, tx, y0 + th + .2, tz, g);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, sl = bx(.28, 1.5, .3, darkMat, tx + Math.sin(a) * (r + .02), y0 + th * (i % 2 ? .45 : .72), tz + Math.cos(a) * (r + .02), g, false); sl.rotation.y = a; }
    const roof = mesh(new THREE.ConeGeometry(r + .7, r * 2.2, 12), o.roof, tx, y0 + th + .45 + r * 1.1, tz, g);
    if (o.banner) banner(tx, y0 + th + r * 2.2 + .5, tz, o.banner, o.emblem, .8);
  };
  const th = o.ruin ? H * .7 : H + 4;
  tower(x - hs, z - hs, 3.4, th); tower(x + hs, z - hs, 3.4, th); tower(x - hs, z + hs, 3.4, th); tower(x + hs, z + hs, 3.4, th);
  tower(x - gw / 2 - 2.6, z + hs + .6, 2.5, H + 2); tower(x + gw / 2 + 2.6, z + hs + .6, 2.5, H + 2);
  if (!o.ruin) {
    bx(gw + 1, 2.6, T + .6, st, x, y0 + H - 1.2, z + hs, g);
    flame(x - gw / 2 - .3, y0 + 3.2, z + hs + 1.6, .8, g); flame(x + gw / 2 + .3, y0 + 3.2, z + hs + 1.6, .8, g);
    bx(.15, .8, .15, 0x3a2a1a, x - gw / 2 - .3, y0 + 2.8, z + hs + 1.6, g); bx(.15, .8, .15, 0x3a2a1a, x + gw / 2 + .3, y0 + 2.8, z + hs + 1.6, g);
  }
  // Bergfried
  const kh = o.ruin ? H * .9 : H + 9, kz = z - hs + 8, kw = o.keepW || 12;
  bx(kw, kh + 4, 11, st, x, y0 + kh / 2 - 2, kz, g); colBox(x, kz, kw, 11, y0 + kh);
  if (!o.ruin) {
    merlons(x - kw / 2, kz - 5.5, x + kw / 2, kz - 5.5, y0 + kh, 1, o.stone); merlons(x - kw / 2, kz + 5.5, x + kw / 2, kz + 5.5, y0 + kh, 1, o.stone);
    merlons(x - kw / 2, kz - 5.5, x - kw / 2, kz + 5.5, y0 + kh, 1, o.stone); merlons(x + kw / 2, kz - 5.5, x + kw / 2, kz + 5.5, y0 + kh, 1, o.stone);
    bx(2.4, 3.6, .3, 0x3a2414, x, y0 + 1.8, kz + 5.55, g);
    for (const wx of [-3, 3]) for (const wy of [6, 11]) bx(.9, 1.4, .2, winMat, x + wx, y0 + wy, kz + 5.55, g, false);
    bx(.2, 6, .2, 0x4a3a2a, x, y0 + kh + 3, kz, g);
    if (o.banner) banner(x, y0 + kh + 5.6, kz, o.banner, o.emblem, 1.4);
    for (const s of [-1, 1]) { const b = banner(x + s * 4, y0 + kh - 2, kz + 5.7, o.banner, o.emblem, 1.2, true); b.rotation.y = 0; }
  } else {
    for (let i = 0; i < 8; i++) { const rx = x + (srnd() - .5) * 2 * hs * .8, rz = z + (srnd() - .2) * hs; mesh(new THREE.DodecahedronGeometry(.6 + srnd() * .9), st, rx, y0 + .3, rz, g); }
  }
  const floor = bx(2 * hs - 2, .2, 2 * hs - 2, cobbleMat(o.floor || 0x8a8476), x, y0 + .02, z, g, false);
  return { g, y0 };
}
function banner(x, y, z, c, emb, s, hang) {
  const geo = new THREE.PlaneGeometry(1.3 * s, 2.2 * s, 6, 1);
  geo.translate(hang ? 0 : .65 * s, -1.1 * s, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.castShadow = true; outdoor.add(m);
  if (emb) { const e = new THREE.Mesh(new THREE.PlaneGeometry(.5 * s, .5 * s), new THREE.MeshLambertMaterial({ color: emb, side: THREE.DoubleSide })); e.position.set(hang ? 0 : .65 * s, -.9 * s, .02); m.add(e); }
  m.userData = { base: Float32Array.from(geo.attributes.position.array), ph: rnd() * 6, hang, s, dyn: true };
  BANNERS.push(m); return m;
}

// ================= Häuser und Dorf =================
const SMOKE = [];
function roofGeo(w, d, rh) {
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, rh); sh.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g;
}
function house(x, z, w, d, h, rot, o = {}) {
  const y = groundAt(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot * PI / 2; outdoor.add(g);
  const wc = o.wall ?? pick([0xe8dcc0, 0xe2d2b0, 0xdcd6c8]), beam = 0x4a3222, rc = o.roof ?? pick([0x8f3f25, 0x7a3a2a, 0xb39150, 0x6e4b33]);
  if (o.stone) bx(w + .1, 1.2, d + .1, stoneMat(0x9a9180), 0, .1, 0, g);
  bx(w, h + 1, d, wc, 0, (h - 1) / 2, 0, g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(.3, h, .3, beam, sx * w / 2, h / 2, sz * d / 2, g);
  for (const yy of [h * .5, h - .1]) {
    bx(w + .1, .22, .12, beam, 0, yy, d / 2 + .04, g); bx(w + .1, .22, .12, beam, 0, yy, -d / 2 - .04, g);
    bx(.12, .22, d + .1, beam, w / 2 + .04, yy, 0, g); bx(.12, .22, d + .1, beam, -w / 2 - .04, yy, 0, g);
  }
  for (const s of [-1, 1]) { const b = bx(.16, h * .62, .1, beam, s * w * .3, h * .25, d / 2 + .05, g, false); b.rotation.z = s * .65; }
  bx(1.2, 2.1, .14, 0x3d2616, 0, 1.05, d / 2 + .07, g);
  for (const s of [-1, 1]) { bx(.75, .65, .1, winMat, s * w * .32, h * .76, d / 2 + .08, g, false); bx(.1, .65, .75, winMat, s * (w / 2 + .06), h * .76, 0, g, false); }
  const rh = h * .65, roof = mesh(roofGeo(w + 1.2, d + 1.2, rh), rc, 0, h, 0, g);
  if (o.chimney !== false && srnd() < .7) { bx(.7, 2.4, .7, 0x7a6a5a, w * .25, h + rh * .55, -d * .2, g); const wp = new THREE.Vector3(w * .25, h + rh * .55 + 1.3, -d * .2); g.updateMatrixWorld(); wp.applyMatrix4(g.matrixWorld); SMOKE.push({ x: wp.x, y: wp.y, z: wp.z, t: rnd() * 3, parts: [] }); }
  if (o.sign) { bx(.1, .1, 1.4, beam, w / 2 - .5, h * .7, d / 2 + .75, g); const sg = bx(1.1, .7, .08, o.sign, w / 2 - .5, h * .7 - .5, d / 2 + 1.3, g); }
  rot % 2 ? colBox(x, z, d, w, y + h + rh) : colBox(x, z, w, d, y + h + rh);
  return g;
}
let windmill;
function buildVillage() {
  const L = LOC.dorf, X = L.x, Z = L.z;
  const H = [[-20, -18, 7, 6, 4, 0], [-6, -22, 6, 5, 3.6, 0], [-28, 2, 6, 7, 3.8, 1], [26, 4, 6, 6, 3.8, 3], [-16, 22, 7, 6, 4, 2], [6, 24, 6, 5, 3.6, 2], [22, 20, 6, 6, 3.8, 2], [30, -10, 6, 6, 3.8, 3], [-30, 16, 6, 6, 3.6, 1]];
  for (const [x, z, w, d, h, r] of H) house(X + x, Z + z, w, d, h, r);
  house(X + 14, Z - 24, 11, 7, 5, 0, { sign: 0xb08a3a, roof: 0x7a3a2a, stone: true });
  // Brunnen
  const y = groundAt(X, Z);
  mesh(new THREE.CylinderGeometry(1.5, 1.6, 1, 14), stoneMat(0x9a9180), X, y + .5, Z); colCirc(X, Z, 1.6);
  mesh(new THREE.CylinderGeometry(1.2, 1.2, .1, 14), 0x2e5a7a, X, y + .95, Z, null, false);
  for (const s of [-1, 1]) bx(.2, 2.6, .2, 0x4a3222, X + s * 1.3, y + 1.8, Z);
  mesh(roofGeo(3.4, 2.2, 1), 0x7a3a2a, X, y + 3, Z).rotation.y = PI / 2;
  // Marktstand
  const mx = X + 7, mz = Z + 2, my = groundAt(mx, mz);
  for (const sx of [-1.6, 1.6]) for (const sz of [-1, 1]) bx(.15, 2.6, .15, 0x4a3222, mx + sx, my + 1.3, mz + sz);
  for (let i = 0; i < 5; i++) bx(.72, .1, 2.4, i % 2 ? 0xf0e8d8 : 0xb52a22, mx - 1.45 + i * .72, my + 2.65, mz);
  bx(3.2, .9, 1.2, 0x6b4a2b, mx, my + .45, mz + .3); colBox(mx, mz, 3.4, 2.2, my + 3);
  [0xd24a2a, 0xe8c040, 0x6aa040, 0x8a5a2a].forEach((c, i) => bx(.4, .3, .4, c, mx - 1.1 + i * .72, my + 1.05, mz + .3));
  // Schmiede
  const sx = X - 13, sz = Z + 6, sy = groundAt(sx, sz);
  for (const a of [-2.5, 2.5]) for (const b of [-2, 2]) bx(.25, 3.2, .25, 0x4a3222, sx + a, sy + 1.6, sz + b);
  mesh(roofGeo(6.2, 5, 1.4), 0x5a4a3a, sx, sy + 3.2, sz).rotation.y = PI / 2;
  bx(1.8, 1.2, 1.6, stoneMat(0x7a7470), sx - 1.5, sy + .6, sz - .8); flame(sx - 1.5, sy + 1.2, sz - .8, 1.1);
  bx(.9, .5, .45, 0x2a2a2e, sx + 1, sy + .9, sz + .4); bx(.4, .6, .3, 0x3a3a3e, sx + 1, sy + .35, sz + .4);
  colBox(sx - 1.5, sz - .8, 1.8, 1.6, sy + 2); colBox(sx + 1, sz + .4, .9, .5, sy + 1);
  // Windmühle
  const wx = X + 46, wz = Z - 24, wy = groundAt(wx, wz);
  mesh(new THREE.CylinderGeometry(2, 3, 10, 10), 0xdcd2bc, wx, wy + 5, wz); colCirc(wx, wz, 3);
  mesh(new THREE.ConeGeometry(2.6, 2.6, 10), 0x7a3a2a, wx, wy + 11.3, wz);
  windmill = new THREE.Group(); windmill.userData.dyn = true; windmill.position.set(wx, wy + 9.5, wz + 2.5); outdoor.add(windmill);
  for (let i = 0; i < 4; i++) { const arm = new THREE.Group(); arm.rotation.z = i * PI / 2; windmill.add(arm); bx(.25, 7, .15, 0x4a3222, 0, 3.6, 0, arm); bx(1.3, 5.4, .05, 0xe8e0cc, .75, 4.2, 0, arm); }
  bx(.5, .5, 1, 0x4a3222, 0, 0, -.4, windmill);
  // Zäune und Fässer
  for (let i = 0; i < 6; i++) { const a = srnd() * TAU, r = 10 + srnd() * 14; const fx = X + Math.cos(a) * r, fz = Z + Math.sin(a) * r; if (roadDist(fx, fz) < 3) continue; mesh(new THREE.CylinderGeometry(.45, .45, 1.1, 10), 0x7a5230, fx, groundAt(fx, fz) + .55, fz); colCirc(fx, fz, .5); }
}
function buildFarm() {
  const X = LOC.hof.x, Z = LOC.hof.z;
  house(X - 8, Z - 8, 7, 6, 3.8, 0, { roof: 0xb39150 });
  // Scheune
  const bx0 = X + 9, bz0 = Z - 9, by = groundAt(bx0, bz0);
  bx(10, 6, 7, 0x8a3a2a, bx0, by + 2.5, bz0); mesh(roofGeo(11, 8, 3.4), 0x4a3a2e, bx0, by + 5.5, bz0); colBox(bx0, bz0, 10, 7, by + 9);
  bx(3, 4, .2, 0x5a2a1a, bx0, by + 2, bz0 + 3.55);
  // Feld
  for (let i = 0; i < 9; i++) { const fz = Z + 8 + i * 1.6; for (let k = -1; k <= 1; k++) { const fx = X - 6 + k * 7; bx(6.6, .3, .8, i % 2 ? 0x6b4a2b : 0x7aa040, fx, groundAt(fx, fz) + .1, fz, null, false); } }
  for (let i = 0; i < 4; i++) { const hx = X + 10 + i * 2.6, hz = Z + 4 + (i % 2) * 2; mesh(new THREE.CylinderGeometry(.9, 1, 1.4, 10), 0xd8b860, hx, groundAt(hx, hz) + .7, hz); colCirc(hx, hz, 1); }
  // Zaun
  for (let a = 0; a < TAU; a += .12) { const fx = X - 14 + Math.cos(a) * 9, fz = Z + 14 + Math.sin(a) * 6; if (Math.abs(a - 0) < .3) continue; bx(.15, 1.1, .15, 0x6b4a2b, fx, groundAt(fx, fz) + .55, fz, null, false); }
}
function buildCamp() {
  const X = LOC.lager.x, Z = LOC.lager.z, y = groundAt(X, Z);
  for (let a = 0; a < TAU; a += .085) {
    if (Math.abs(angDiff(a, PI)) < .35) continue;
    const r = 17, px = X + Math.cos(a) * r, pz = Z + Math.sin(a) * r, py = groundAt(px, pz);
    const s = mesh(new THREE.CylinderGeometry(.28, .32, 4 + srnd(), 6), 0x5a4026, px, py + 1.8, pz); colCirc(px, pz, .45);
    mesh(new THREE.ConeGeometry(.3, .7, 6), 0x5a4026, px, py + 4.2, pz);
  }
  [[-6, -6, 0xa08868], [6, -7, 0x7a6a5a], [-7, 6, 0x8a7458], [7, 6, 0x6a5a48], [0, -11, 0x5a2a2a]].forEach(([dx, dz, c], i) => {
    const tx = X + dx, tz = Z + dz, ty = groundAt(tx, tz);
    const t = mesh(new THREE.ConeGeometry(i === 4 ? 3.6 : 2.6, i === 4 ? 4.2 : 3.4, 4), c, tx, ty + (i === 4 ? 2.1 : 1.7), tz); t.rotation.y = PI / 4; colCirc(tx, tz, i === 4 ? 2.6 : 2);
  });
  for (let i = 0; i < 5; i++) { const l = bx(.3, .3, 1.4, 0x4a3222, X, y + .15, Z, null, false); l.rotation.y = i * PI / 5; }
  flame(X, y + .1, Z, 1.6); colCirc(X, Z, .9);
  for (let i = 0; i < 6; i++) { const cx = X + 9 + (i % 3) * 1.2, cz = Z + 2 + Math.floor(i / 3) * 1.2; bx(1, 1, 1, 0x7a5a30, cx, groundAt(cx, cz) + .5, cz); colBox(cx, cz, 1, 1, 9); }
  banner(X - 3, y + 6, Z - 11, 0x2a1a1a, 0x8a1010, 1);
  bx(.2, 6, .2, 0x4a3a2a, X - 3, y + 3, Z - 11);
}
function buildHermit() {
  const X = LOC.klause.x, Z = LOC.klause.z;
  house(X, Z - 3, 5, 4.5, 3, 0, { roof: 0x6a5a3a, wall: 0xb8a888 });
  flame(X + 3, groundAt(X + 3, Z + 2) + .1, Z + 2, 1);
}

// ================= Höhlen =================
const CAVES = [
  { name: 'Grauberg-Höhle', ox: 0, oz: 3000, ent: { x: -50, z: -146, yaw: 0 }, map: [
    '######################',
    '#E..L####......S...C##',
    '#....####.####.#######',
    '##..S....L.###.....S.#',
    '####.###...###.####..#',
    '####.###S..###.####.##',
    '#C...######....####.##',
    '###.#######.######..##',
    '###.....S...######.L##',
    '#######.###.......S..#',
    '#######.###.####.###.#',
    '#C...S..###.####.###.#',
    '####.######......#M..#',
    '######################'] },
  { name: 'Kristallhöhle', ox: 400, oz: 3000, ent: { x: 264, z: 60, yaw: -PI / 2 }, map: [
    '########################',
    '#E...K###########K...C##',
    '#.....P.#####......P..##',
    '##..L.....###..#####..##',
    '####.###..K....#####.O##',
    '####.#####.###.....L..##',
    '##O..#####P###.###.#####',
    '##.K.....#.###.###...K##',
    '######.P.#.....###.P..##',
    '######...#####.#####.###',
    '#C.O....L.....T....O..##',
    '##K.......K###....K..C##',
    '########################'] },
  { name: 'Schmugglergrotte', ox: 800, oz: 3000, ent: { x: -240, z: -146, yaw: 0 }, map: [
    '####################',
    '#E...##########.C.##',
    '#..L..B.......B...##',
    '###.######.#####.###',
    '###.#C..##.#####.###',
    '###.##B.##...B##.###',
    '###......L.####..###',
    '#########.#####.####',
    '#C..B.....##..L..F.#',
    '######.......B.....#',
    '####################'] },
];
const CC = 5;
const cellPos = (cv, c, r) => ({ x: cv.ox + c * CC + CC / 2, z: cv.oz + r * CC + CC / 2 });
function caveCell(cv, x, z) { const c = Math.floor((x - cv.ox) / CC), r = Math.floor((z - cv.oz) / CC); return (cv.map[r] || '')[c] || '#'; }
function buildCave(cv, ci) {
  const g = new THREE.Group(); g.visible = false; scene.add(g); cv.g = g; cv.lights = [];
  const rows = cv.map.length, cols = Math.max(...cv.map.map(r => r.length));
  const at = (c, r) => (cv.map[r] || '')[c] || '#';
  const walls = [], rocks = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const ch = at(c, r), p = cellPos(cv, c, r);
    if (ch === '#') {
      let adj = false; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (at(c + i, r + j) !== '#') adj = true;
      if (!adj) continue;
      walls.push({ x: p.x, y: 3.5, z: p.z, sx: CC, sy: 9 + srnd() * 2, sz: CC });
      colBox(p.x, p.z, CC, CC, 999);
      for (let k = 0; k < 2; k++) rocks.push({ x: p.x + (srnd() - .5) * CC, y: srnd() * 6, z: p.z + (srnd() - .5) * CC, sx: 1.5 + srnd() * 1.5, sy: 1.5 + srnd() * 1.5, sz: 1.5 + srnd() * 1.5, ry: srnd() * 6 });
    } else {
      if (ch === 'L') cv.lights.push({ x: p.x, z: p.z });
      if (ch === '.' && srnd() < .18) { const s = mesh(new THREE.ConeGeometry(.3 + srnd() * .4, 1 + srnd() * 2, 6), 0x5a5048, p.x + (srnd() - .5) * 3, .5, p.z + (srnd() - .5) * 3, g); }
      if (ch === '.' && srnd() < .2) { const s = mesh(new THREE.ConeGeometry(.3 + srnd() * .3, 1.5 + srnd() * 2, 6), 0x4a4038, p.x + (srnd() - .5) * 3, 7.2, p.z + (srnd() - .5) * 3, g, false); s.rotation.x = PI; }
    }
  }
  const im = buildInstanced(walls, GB, () => pick([0x5a5248, 0x645a4e, 0x564e45]), triMat(0xffffff, TX.rock, .32, .9));
  outdoor.remove(im); g.add(im);
  const ir = buildInstanced(rocks, new THREE.DodecahedronGeometry(1), () => pick([0x5a5248, 0x4f4740]), triMat(0xffffff, TX.rock, .3, .9));
  outdoor.remove(ir); g.add(ir);
  const fw = cols * CC, fh = rows * CC;
  const fl = mesh(new THREE.PlaneGeometry(fw, fh), rockMat(0x6a5e4e), cv.ox + fw / 2, 0, cv.oz + fh / 2, g, false); fl.rotation.x = -PI / 2;
  const ce = mesh(new THREE.PlaneGeometry(fw, fh), 0x1e1a16, cv.ox + fw / 2, 8, cv.oz + fh / 2, g, false); ce.rotation.x = PI / 2;
  for (const l of cv.lights) { mesh(new THREE.CylinderGeometry(.5, .3, 1, 8), 0x3a3a3a, l.x, .5, l.z, g); flame(l.x, 1, l.z, 1.2, g); colCirc(l.x, l.z, .5); }
  // Eingang innen
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (at(c, r) === 'E') {
    const p = cellPos(cv, c, r); cv.exit = p;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 8, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: .14, depthWrite: false }));
    beam.position.set(p.x, 4, p.z); g.add(beam);
  }
  cv.cols = cols; cv.rows = rows;
}

// ================= Figuren =================
function weapon(w, type) {
  const W_ = WEAP[type] || WEAP.kurz;
  if (W_.axe) {
    bx(.07, 1.2, .07, 0x5a3a1e, 0, .4, 0, w); bx(.05, .42, .4, 0x9aa0a8, 0, .9, .2, w); bx(.06, .2, .1, 0x9aa0a8, 0, .92, -.06, w);
  } else if (W_.club) {
    mesh(new THREE.CylinderGeometry(.22, .08, 1.6, 7), 0x5a4026, 0, .7, 0, w);
  } else {
    bx(.07, .26, .07, 0x4a2e1a, 0, 0, 0, w); bx(.36, .06, .08, 0xb08a3a, 0, .14, 0, w); bx(.09, .09, .09, 0xb08a3a, 0, -.15, 0, w);
    const bm = W_.glow ? new THREE.MeshLambertMaterial({ color: W_.c, emissive: 0x1a7a9a }) : mat(W_.c);
    bx(.085, W_.len, .025, bm, 0, .17 + W_.len / 2, 0, w);
  }
}
function makeHuman(o = {}) {
  const g = new THREE.Group(), root = new THREE.Group(); g.add(root); root.scale.setScalar(o.scale || 1);
  const P = { g, root, kind: 'h', ph: 0 };
  const cloth = o.cloth ?? 0x3355aa, skin = o.skin ?? 0xe0b08a, body = o.metal ?? cloth, legc = o.legs ?? 0x4a3a2a, boot = o.boot ?? 0x2b1d12;
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(.17 * s, 1.0, 0); root.add(hip);
    if (!o.skirt) bx(.24, .92, .26, legc, 0, -.46, 0, hip);
    bx(.27, .22, .36, boot, 0, -.9, .05, hip);
    if (s < 0) P.legR = hip; else P.legL = hip;
  }
  if (o.skirt) bx(.62, .85, .5, o.skirt, 0, .55, 0, root);
  const torso = new THREE.Group(); torso.position.y = 1.0; root.add(torso); P.torso = torso;
  bx(.68, .82, .42, body, 0, .45, 0, torso);
  if (o.tabard) { bx(.5, .98, .46, o.tabard, 0, .36, 0, torso); if (o.emb) bx(.2, .26, .47, o.emb, 0, .55, 0, torso); }
  bx(.7, .1, .45, 0x3a2a1a, 0, .06, 0, torso);
  if (o.metal) for (const s of [-1, 1]) bx(.3, .14, .46, o.metal, s * .38, .86, 0, torso);
  const head = new THREE.Group(); head.position.y = .92; torso.add(head); P.head = head;
  bx(.38, .4, .38, skin, 0, .2, 0, head);
  const eye = o.head === 'skull' ? 0x0a0a0a : 0x1a1a1a, es = o.head === 'skull' ? .1 : .06;
  for (const s of [-1, 1]) bx(es, es, .02, o.eye ? new THREE.MeshBasicMaterial({ color: o.eye }) : eye, s * .09, .24, .195, head, false);
  const hc = o.helmC ?? 0x9aa3ad;
  switch (o.head) {
    case 'knight': bx(.46, .48, .46, hc, 0, .22, 0, head); bx(.32, .05, .02, 0x111111, 0, .25, .235, head, false); bx(.04, .2, .02, 0x111111, 0, .14, .235, head, false); if (o.plume) bx(.07, .2, .36, o.plume, 0, .54, -.04, head); break;
    case 'horned': bx(.46, .48, .46, hc, 0, .22, 0, head); bx(.32, .05, .02, 0xaa1010, 0, .25, .235, head, false);
      for (const s of [-1, 1]) { const h = mesh(new THREE.ConeGeometry(.07, .4, 6), 0xd8d0c0, s * .3, .44, 0, head); h.rotation.z = -s * 1.0; } break;
    case 'kettle': bx(.42, .18, .42, hc, 0, .38, 0, head); bx(.64, .04, .64, hc, 0, .3, 0, head); break;
    case 'hood': bx(.46, .5, .3, hc, 0, .22, -.1, head); bx(.46, .1, .44, hc, 0, .47, 0, head); bx(.08, .4, .4, hc, .22, .2, 0, head); bx(.08, .4, .4, hc, -.22, .2, 0, head); break;
    case 'crown': bx(.41, .12, .41, 0x9a9a9a, 0, .42, 0, head); bx(.43, .1, .43, 0xe0b030, 0, .5, 0, head); for (const s of [-1, 1]) for (const t of [-1, 1]) bx(.07, .12, .07, 0xe0b030, s * .18, .6, t * .18, head); break;
    case 'hair': bx(.41, .12, .41, hc, 0, .42, 0, head); bx(.41, o.long ? .5 : .3, .08, hc, 0, o.long ? .15 : .25, -.18, head); break;
    case 'hat': bx(.6, .05, .6, hc, 0, .41, 0, head); bx(.4, .22, .4, hc, 0, .53, 0, head); break;
    case 'kerchief': bx(.42, .16, .42, hc, 0, .42, 0, head); bx(.42, .26, .1, hc, 0, .3, -.17, head); break;
    case 'skull': bx(.3, .1, .05, 0x2a2420, 0, .06, .19, head, false); break;
  }
  if (o.beard) bx(.36, .2, .08, o.beard, 0, .03, .2, head);
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(.46 * s, .78, 0); torso.add(sh);
    bx(.2, .72, .22, o.sleeve ?? body, 0, -.33, 0, sh); bx(.17, .17, .17, o.glove ?? skin, 0, -.72, 0, sh);
    if (s < 0) {
      P.armR = sh;
      if (o.weapon) { const w = new THREE.Group(); w.position.set(0, -.72, .03); w.rotation.x = PI / 2; sh.add(w); weapon(w, o.weapon); P.wpn = w; }
    } else {
      P.armL = sh;
      if (o.shield) { const sg = new THREE.Group(); sg.position.set(.1, -.45, .14); sh.add(sg); bx(.62, .76, .07, o.shield, 0, 0, 0, sg); bx(.66, .08, .08, 0xb08a3a, 0, .37, 0, sg); if (o.semb) bx(.2, .42, .02, o.semb, 0, .02, .045, sg, false); P.shield = sg; }
    }
  }
  if (o.cape) { const cp = new THREE.Group(); cp.position.set(0, .85, -.23); torso.add(cp); bx(.64, 1.3, .05, o.cape, 0, -.65, 0, cp); P.cape = cp; }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return P;
}
function makeQuad(kind, c) {
  const g = new THREE.Group(), root = new THREE.Group(); g.add(root);
  const P = { g, root, kind, ph: 0, legs: [] };
  if (kind === 'wolf') {
    const body = new THREE.Group(); body.position.y = .82; root.add(body); P.body = body;
    bx(.52, .52, 1.25, c, 0, 0, 0, body); bx(.6, .6, .5, c, 0, .05, .35, body);
    const h = new THREE.Group(); h.position.set(0, .22, .72); body.add(h); P.head = h;
    bx(.42, .38, .42, c, 0, 0, .12, h); bx(.22, .2, .34, 0xb8aa98, 0, -.07, .42, h); bx(.09, .07, .05, 0x111111, 0, -.0, .6, h, false);
    for (const s of [-1, 1]) { bx(.1, .17, .06, c, s * .13, .26, .05, h); bx(.05, .05, .02, new THREE.MeshBasicMaterial({ color: 0xffd040 }), s * .1, .07, .335, h, false); }
    const tail = new THREE.Group(); tail.position.set(0, .12, -.62); tail.rotation.x = -.6; body.add(tail); bx(.14, .14, .62, c, 0, 0, -.3, tail); P.tail = tail;
    for (const [lx, lz] of [[-.18, .45], [.18, .45], [-.18, -.45], [.18, -.45]]) { const l = new THREE.Group(); l.position.set(lx, -.2, lz); body.add(l); bx(.14, .64, .14, c, 0, -.32, 0, l); P.legs.push(l); }
  } else if (kind === 'horse') {
    const body = new THREE.Group(); body.position.y = 1.65; root.add(body); P.body = body;
    bx(.95, .95, 2.1, c, 0, 0, 0, body);
    const neck = new THREE.Group(); neck.position.set(0, .3, .85); neck.rotation.x = .55; body.add(neck); P.head = neck;
    bx(.46, 1.15, .55, c, 0, .5, 0, neck); bx(.12, 1.0, .35, 0x2a1a10, 0, .55, -.25, neck);
    const hd = new THREE.Group(); hd.position.set(0, 1.05, .15); hd.rotation.x = .9; neck.add(hd); bx(.4, .42, .9, c, 0, 0, .3, hd); bx(.1, .2, .1, c, .13, .25, 0, hd); bx(.1, .2, .1, c, -.13, .25, 0, hd);
    const tail = new THREE.Group(); tail.position.set(0, .3, -1.05); tail.rotation.x = -.4; body.add(tail); bx(.18, .18, .9, 0x2a1a10, 0, -.1, -.4, tail); P.tail = tail;
    bx(1.0, .5, .95, 0x2c4f8a, 0, .3, -.05, body); bx(.75, .2, .75, 0x5a2e14, 0, .58, -.05, body); bx(1.04, .1, .3, 0xe0c060, 0, .1, -.05, body);
    for (const [lx, lz] of [[-.32, .78], [.32, .78], [-.32, -.78], [.32, -.78]]) { const l = new THREE.Group(); l.position.set(lx, -.4, lz); body.add(l); bx(.22, 1.1, .24, c, 0, -.55, 0, l); bx(.25, .15, .27, 0x2a2a2a, 0, -1.12, 0, l); P.legs.push(l); }
  } else if (kind === 'sheep') {
    const body = new THREE.Group(); body.position.y = .72; root.add(body); P.body = body;
    bx(.8, .65, 1.1, 0xf0ece2, 0, 0, 0, body);
    const h = new THREE.Group(); h.position.set(0, .15, .62); body.add(h); P.head = h; bx(.3, .32, .36, 0x2a2420, 0, 0, .1, h);
    for (const [lx, lz] of [[-.25, .35], [.25, .35], [-.25, -.35], [.25, -.35]]) { const l = new THREE.Group(); l.position.set(lx, -.3, lz); body.add(l); bx(.12, .45, .12, 0x2a2420, 0, -.22, 0, l); P.legs.push(l); }
  } else if (kind === 'spider') {
    const body = new THREE.Group(); body.position.y = .55; root.add(body); P.body = body;
    mesh(new THREE.SphereGeometry(.35, 10, 8), c, 0, 0, .25, body); const ab = mesh(new THREE.SphereGeometry(.55, 10, 8), c, 0, .1, -.5, body); ab.scale.set(1, .8, 1.2);
    for (const s of [-1, 1]) bx(.08, .08, .04, new THREE.MeshBasicMaterial({ color: 0xff3020 }), s * .1, .1, .58, body, false);
    P.head = body;
    for (let i = 0; i < 8; i++) {
      const s = i < 4 ? -1 : 1, k = i % 4, l = new THREE.Group(); l.position.set(s * .25, 0, .4 - k * .25); l.rotation.y = s * (PI / 2) + s * (k - 1.5) * -.35; body.add(l);
      const up = bx(.6, .07, .07, c, .3, .12, 0, l); up.rotation.z = .5; const dn = bx(.07, .7, .07, c, .6, -.12, 0, l); P.legs.push(l); l.userData.s = s;
    }
  }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return P;
}
function animHuman(P, dt, a, atk, block, sit) {
  P.ph += dt * (3 + 7 * Math.min(a, 1.4)) * (a > .05 ? 1 : 0);
  const sw = Math.sin(P.ph) * Math.min(a, 1.2), k = Math.min(1, dt * 16);
  let rx = -sw * .6, rz = 0, lx = sw * .6, lz = 0, ty = 0;
  if (sit) { P.legL.rotation.set(-.6, 0, .4); P.legR.rotation.set(-.6, 0, -.4); P.root.position.y = 0; }
  else { P.legL.rotation.x = sw * .8; P.legR.rotation.x = -sw * .8; P.legL.rotation.z = P.legR.rotation.z = 0; P.root.position.y = Math.abs(Math.cos(P.ph)) * .07 * Math.min(a, 1); }
  if (block) { lx = -1.15; lz = -.55; }
  if (atk >= 0) {
    if (atk < .38) { const e = atk / .38; rx = lerp(0, -2.9, e * e * (3 - 2 * e)); rz = lerp(0, .45, e); ty = .35 * e; }
    else { const e = Math.min(1, (atk - .38) / .3), q = 1 - (1 - e) * (1 - e); rx = lerp(-2.9, -.45, q); rz = lerp(.45, -.6, q); ty = lerp(.35, -.5, q); }
    P.armR.rotation.x = rx; P.armR.rotation.z = rz;
  } else { P.armR.rotation.x += (rx - P.armR.rotation.x) * k; P.armR.rotation.z += (rz - P.armR.rotation.z) * k; }
  P.armL.rotation.x += (lx - P.armL.rotation.x) * k; P.armL.rotation.z += (lz - P.armL.rotation.z) * k;
  P.torso.rotation.y += (ty - P.torso.rotation.y) * Math.min(1, dt * 20);
  P.torso.rotation.x = Math.sin(TIME * 2 + P.ph) * .02 + (a > 1.1 ? .12 : 0);
  if (P.cape) P.cape.rotation.x = .12 + Math.min(a, 1.6) * .35 + Math.sin(TIME * 5) * .04 * (1 + a);
}
function animQuad(P, dt, a, atk) {
  P.ph += dt * (4 + 8 * Math.min(a, 1.6)) * (a > .05 ? 1 : 0);
  const amp = Math.min(a, 1.2) * .7, s = Math.sin(P.ph);
  if (P.kind === 'spider') { P.legs.forEach((l, i) => { l.rotation.x = Math.sin(P.ph + i * 1.6) * .3 * Math.min(a, 1); }); }
  else { const [fl, fr, bl, br] = P.legs; fl.rotation.x = s * amp; br.rotation.x = s * amp; fr.rotation.x = -s * amp; bl.rotation.x = -s * amp; }
  P.body.position.y += ((P.kind === 'horse' ? 1.65 : P.kind === 'sheep' ? .72 : P.kind === 'spider' ? .55 : .82) + Math.abs(Math.cos(P.ph)) * .08 * Math.min(a, 1) - P.body.position.y) * .5;
  if (P.tail) P.tail.rotation.y = Math.sin(TIME * 3 + P.ph) * .3;
  if (atk >= 0) { const l = Math.sin(clamp(atk, 0, 1) * PI); P.body.position.z = l * .7; if (P.kind !== 'spider') P.head.rotation.x = l * .5; }
  else { P.body.position.z *= .8; if (P.kind === 'wolf' || P.kind === 'sheep') P.head.rotation.x = Math.sin(TIME * 1.3 + P.ph) * .08; }
}

// ================= Daten =================
const WEAP = {
  kurz: { n: 'Kurzschwert', d: 12, len: .9, c: 0xc8ccd2 },
  lang: { n: 'Langschwert', d: 18, len: 1.25, c: 0xd8dce2, p: 120 },
  axt: { n: 'Streitaxt', d: 24, axe: 1 },
  falk: { n: 'Falkenklinge', d: 29, len: 1.15, c: 0xa8d4ff },
  rune: { n: 'Runenklinge', d: 38, len: 1.35, c: 0x8ff0ff, glow: 1 },
  rost: { n: 'Rostiges Schwert', d: 10, len: 1, c: 0x8a6a50 }, dunkel: { n: 'Schwarze Klinge', d: 20, len: 1.3, c: 0x3a3a42 }, keule: { n: 'Keule', d: 20, club: 1 },
};
const ARM = {
  wams: { n: 'Wams', r: 0, c: 0x6b4a2b }, leder: { n: 'Lederrüstung', r: .15, c: 0x7a5230 },
  kette: { n: 'Kettenhemd', r: .3, c: 0x8c949c, p: 150 }, platte: { n: 'Plattenrüstung', r: .45, c: 0xc4ccd4, helm: 1 },
};
const TRE = { kelch: { n: 'Silberkelch', v: 25 }, gkette: { n: 'Goldkette', v: 40 }, rubin: { n: 'Rubin', v: 60 }, saphir: { n: 'Saphir', v: 50 }, krist: { n: 'Kristallsplitter', v: 20 }, ring: { n: 'Siegelring', v: 35 }, kreuz: { n: 'Goldenes Kreuz', v: 70 } };
const ED = {
  wolf: { hp: 30, dmg: 7, spd: 7.8, rng: 2.0, ag: 20, xp: 15, g: [0, 0], dur: .75, n: 'Wolf', rad: .7 },
  spider: { hp: 26, dmg: 6, spd: 6.5, rng: 1.9, ag: 16, xp: 14, g: [0, 4], dur: .7, n: 'Höhlenspinne', rad: .8 },
  bandit: { hp: 45, dmg: 9, spd: 5.2, rng: 2.3, ag: 18, xp: 25, g: [4, 14], dur: .95, n: 'Bandit', rad: .5 },
  grimbart: { hp: 150, dmg: 15, spd: 5.4, rng: 2.6, ag: 22, xp: 120, g: [40, 60], dur: 1, n: 'Hauptmann Grimbart', boss: 1, rad: .6 },
  skel: { hp: 40, dmg: 10, spd: 4.4, rng: 2.3, ag: 16, xp: 25, g: [2, 10], dur: 1, n: 'Skelett', rad: .5 },
  knochen: { hp: 180, dmg: 17, spd: 4.8, rng: 2.7, ag: 20, xp: 150, g: [50, 80], dur: 1.05, n: 'Der Knochenritter', boss: 1, rad: .7 },
  troll: { hp: 240, dmg: 22, spd: 4.2, rng: 3.6, ag: 18, xp: 180, g: [60, 100], dur: 1.3, n: 'Höhlentroll', boss: 1, rad: 1.1 },
  guard: { hp: 70, dmg: 13, spd: 5.2, rng: 2.4, ag: 20, xp: 40, g: [8, 20], dur: .95, n: 'Rabensteiner Wache', rad: .5 },
  baron: { hp: 340, dmg: 21, spd: 5.6, rng: 2.8, ag: 26, xp: 400, g: [150, 150], dur: 1, n: 'Baron von Rabenstein', boss: 1, rad: .7 },
};
function enemyModel(t) {
  switch (t) {
    case 'wolf': return makeQuad('wolf', pick([0x6e6a66, 0x5a5048, 0x7a7068, 0x4a4440]));
    case 'spider': return makeQuad('spider', 0x2a2228);
    case 'bandit': return makeHuman({ cloth: pick([0x5a4a3a, 0x4a4a3a, 0x6a5040]), tabard: 0x6b2020, head: 'hood', helmC: pick([0x3a3226, 0x2a2a2a, 0x4a3a2a]), weapon: 'rost', shield: srnd() < .4 ? 0x5a3a20 : 0, legs: 0x3a3028 });
    case 'grimbart': return makeHuman({ scale: 1.15, cloth: 0x4a3a2a, metal: 0x6a6a6a, tabard: 0x7a1010, head: 'kettle', helmC: 0x5a5a5a, beard: 0x5a2a10, weapon: 'axt', cape: 0x3a1a10 });
    case 'skel': return makeHuman({ cloth: 0xd8d2c0, skin: 0xe8e2d0, legs: 0xd8d2c0, boot: 0xc8c2b0, head: 'skull', eye: 0xff5020, weapon: 'rost', shield: srnd() < .5 ? 0x4a3a2a : 0, sleeve: 0xd8d2c0 });
    case 'knochen': return makeHuman({ scale: 1.25, cloth: 0xd8d2c0, metal: 0x6a6058, skin: 0xe8e2d0, legs: 0xd8d2c0, head: 'knight', helmC: 0x5a5048, eye: 0x50d0ff, weapon: 'lang', shield: 0x3a3a4a, semb: 0x8a8a8a, cape: 0x3a3a4a });
    case 'troll': return makeHuman({ scale: 1.8, cloth: 0x5a4630, skin: 0x6f8f4f, legs: 0x5a4630, sleeve: 0x6f8f4f, head: 'bald', eye: 0xffd040, weapon: 'keule', beard: 0x3a4a2a });
    case 'guard': return makeHuman({ cloth: 0x2a2a2e, metal: 0x55595f, tabard: 0x8a1010, emb: 0x111111, head: 'kettle', helmC: 0x4a4e54, weapon: 'lang', shield: 0x8a1010, semb: 0x111111 });
    case 'baron': return makeHuman({ scale: 1.3, cloth: 0x1a1a1e, metal: 0x2a2a30, tabard: 0x8a1010, emb: 0x111111, head: 'horned', helmC: 0x222226, weapon: 'dunkel', shield: 0x111111, semb: 0x8a1010, cape: 0x7a0a0a });
  }
}

// ================= Spielzustand =================
const DEF = () => ({ v: 1, pos: [-60, 0, 50], yaw: 0, hp: 100, maxhp: 100, st: 100, gold: 25, xp: 0, lvl: 1, pot: 2, weap: ['kurz'], w: 'kurz', arm: ['wams'], a: 'wams', tre: {}, stage: 0, wolf: 0,
  flags: {}, side: { erz: 0, ruin: 0, ritt: 0, band: 0, kraut: 0, ueb: 0, reli: 0 }, sq: { band: 0, dummy: 0 }, herbs: [], horseLvl: 0, bonus: 0, best: 0, ore: [], opened: [], dead: [], time: 9, cave: -1, mounted: false, horse: [-76, 44], gate: false, title: 'Knappe', kills: 0, music: true, shadows: true, seen: [] });
let S = DEF();
let TIME = 0, mode = 'title', curCave = -1;
const PL = { x: -60, y: 0, z: 50, vx: 0, vz: 0, vy: 0, yaw: PI, ground: true, atk: -1, hit: false, swim: false, dead: false, combat: 99, P: null };
let camYaw = 0, camPitch = .3, camDist = 6.5;

// ================= Welt aufbauen =================
const DUMMIES = [], HERBS = [], RIDERS = [];
const HERBPOS = [[-118, 62], [-30, 160], [95, 156], [205, 118], [-205, 22], [12, -32], [-108, -78], [228, -58], [-250, 120]];
const WCHEST = [[-202, -70, 'leder'], [205, -24], [150, -186, 'kreuz'], [-30, -138], [240, 170], [-255, 70], [100, -100], [10, -60], [182, 98], [-122, 205], [62, 205], [-72, 26], [-268, -40], [-200, 180], [120, -250]];
const ENEMIES = [], NPCS = {}, NPCLIST = [], CHESTS = [], ORES = [], INTER = [], SHEEP = [], BIRDS = [], CLOUDS = [];
let horse, portcullis, stars, sunDisc, moonDisc, worldImg;

function spawnEnemy(t, x, z, o = {}) {
  const P = enemyModel(t), D = ED[t];
  const e = { t, D, P, x, z, y: groundAt(x, z), hx: x, hz: z, wr: o.wr ?? 6, yaw: rnd() * TAU, hp: D.hp, vx: 0, vz: 0, kx: 0, kz: 0, st: 'idle', atk: -1, cd: 0, dead: false, dt: 0, uid: o.uid, wt: 0, tx: x, tz: z, cave: o.cave ?? -1, hd: false, group: o.group };
  P.g.position.set(x, e.y, z); P.g.rotation.y = e.yaw; scene.add(P.g); ENEMIES.push(e); return e;
}
function buildWorld() {
  buildTerrain();
  castle({ x: -60, z: 40, hs: 24, h: 9, stone: 0xb7ad9a, roof: 0x2c4f8a, banner: 0x2456a6, emblem: 0xf0e8d0 });
  const rb = castle({ x: 150, z: -175, hs: 26, h: 11, stone: 0x5a5a60, roof: 0x3a1d1d, banner: 0x8a1010, emblem: 0x111111, keepW: 14, floor: 0x6a6660 });
  castle({ x: -190, z: -60, hs: 20, h: 8, stone: 0x9a9488, roof: 0, ruin: true, floor: 0x8a8470 });
  // Fallgatter Rabenstein
  portcullis = new THREE.Group(); portcullis.userData.dyn = true; portcullis.position.set(150, rb.y0, -149); outdoor.add(portcullis);
  for (let i = -2; i <= 2; i++) bx(.18, 7, .18, 0x2a2a2a, i * .95, 3.5, 0, portcullis);
  for (let j = 0; j < 5; j++) bx(4.6, .16, .16, 0x2a2a2a, 0, .8 + j * 1.5, 0, portcullis);
  portcullis.userData.col = colBox(150, -149, 4.6, 1.2, rb.y0 + 20);
  // Stall in Eschenfels
  const ey = groundAt(-60, 40);
  for (const a of [0, 8]) for (const b of [-3, 3]) bx(.25, 3.4, .25, 0x4a3222, -80 + b + 3, ey + 1.7, 36 + a);
  bx(8, .25, 10, 0x6e4b33, -77, ey + 3.5, 40);
  bx(.2, 1.1, 8, 0x5a3a1e, -80.5, ey + .6, 40, null, false);
  for (let i = 0; i < 4; i++) { const hx = -73 + i * .3, hz = 30 + i * 1.3; mesh(new THREE.CylinderGeometry(.45, .45, 1.1, 10), 0x7a5230, -48 + i * 1.1, ey + .55, 52); colCirc(-48 + i * 1.1, 52, .5); }
  for (const dx of [-8, 8]) {
    const tx = -60 + dx, tz = 50, dg = new THREE.Group(); dg.userData.dyn = true; dg.position.set(tx, ey, tz); outdoor.add(dg);
    bx(.2, 2, .2, 0x5a3a1e, 0, 1, 0, dg); bx(1.2, .2, .2, 0x5a3a1e, 0, 1.6, 0, dg); bx(.5, .7, .4, 0xc8b080, 0, 1.5, 0, dg); bx(.32, .32, .32, 0xc8b080, 0, 2.05, 0, dg);
    colCirc(tx, tz, .4); DUMMIES.push({ x: tx, z: tz, g: dg, w: 0 });
  }
  // Küche und Kapelle im Burghof
  house(-44, 26, 6, 5, 3.6, 3, { roof: 0x7a3a2a });
  house(-74, 56, 6, 7, 4.5, 1, { wall: 0xd8d0c0, roof: 0x4a4a6a, stone: true, chimney: false });
  bx(.25, 1.6, .25, 0xe0b030, -74, ey + 8.4, 56); bx(.25, .25, 1, 0xe0b030, -74, ey + 8.8, 56);
  buildVillage(); buildFarm(); buildCamp(); buildHermit();
  // Höhleneingänge
  CAVES.forEach((cv, i) => {
    const e = cv.ent, y = groundAt(e.x, e.z), g = new THREE.Group(); g.position.set(e.x, y, e.z); g.rotation.y = e.yaw; outdoor.add(g);
    mesh(new THREE.DodecahedronGeometry(7), rockMat(0x7a756e), 0, 1, -6, g).scale.set(1.4, 1, 1);
    for (const s of [-1, 1]) { mesh(new THREE.DodecahedronGeometry(1.8), rockMat(0x8a857c), s * 2.8, 1.4, -1, g).scale.set(1, 1.8, 1); }
    mesh(new THREE.DodecahedronGeometry(2), rockMat(0x85807a), 0, 4.4, -1.2, g).scale.set(2, .7, 1);
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(4, 4.4), darkMat); hole.position.set(0, 2, -.5); g.add(hole);
    flame(-2.4, 2.8, .4, .7, g); flame(2.4, 2.8, .4, .7, g);
    const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
    for (const s of [-1, 1]) colCirc(e.x + fz * s * 3, e.z - fx * s * 3, 1.6);
    cv.front = { x: e.x + fx * 2.2, z: e.z + fz * 2.2 }; cv.out = { x: e.x + fx * 5, z: e.z + fz * 5 };
    colCirc(e.x - fx * 3, e.z - fz * 3, 2.4);
    buildCave(cv, i);
    INTER.push({ x: cv.front.x, z: cv.front.z, r: 3, cave: -1, label: () => 'Betreten: ' + cv.name, act: () => enterCave(i) });
    INTER.push({ x: cv.exit.x, z: cv.exit.z, r: 3, cave: i, label: () => 'Höhle verlassen', act: () => leaveCave() });
  });
  // Bäume, Felsen, Blumen
  const trunks = [], cones = [], leafs = [], rocks = [], flowers = [], bushes = [];
  const nearFlat = (x, z, pad) => FLATS.some(f => Math.hypot(x - f.x, z - f.z) < f.r + pad);
  for (let i = 0; i < 16000 && trunks.length < 2300; i++) {
    const x = (srnd() - .5) * 2 * 300, z = (srnd() - .5) * 2 * 300, h = groundAt(x, z);
    if (h < WATER + .8 || h > 58 || nearFlat(x, z, 3) || roadDist(x, z) < 4.5 || WCHEST.some(c => Math.hypot(c[0] - x, c[1] - z) < 3) || HERBPOS.some(c => Math.hypot(c[0] - x, c[1] - z) < 3)) continue;
    const forest = fbm(x * .01 + 5, z * .01 + 2), dark = Math.hypot(x - 195, z + 15) < 70;
    if (forest > .47 && !dark && srnd() > .08) continue;
    const con = h > 18 || dark || srnd() < .35, s = .8 + srnd() * .7;
    trunks.push({ x, y: h + 1.2 * s, z, sx: s, sy: s, sz: s });
    if (con) { cones.push({ x, y: h + 4.2 * s, z, sx: s, sy: s, sz: s, ry: srnd() }); cones.push({ x, y: h + 6 * s, z, sx: s * .7, sy: s * .75, sz: s * .7, ry: srnd() }); }
    else leafs.push({ x, y: h + 4 * s, z, sx: s * (1 + srnd() * .3), sy: s * (.9 + srnd() * .3), sz: s * (1 + srnd() * .3), ry: srnd() * 6, c: 1 });
    colCirc(x, z, .5 * s);
  }
  for (let i = 0; i < 700; i++) {
    const x = (srnd() - .5) * 600, z = (srnd() - .5) * 600, h = groundAt(x, z);
    if (h < WATER || nearFlat(x, z, 2) || roadDist(x, z) < 4) continue;
    const s = .5 + srnd() * (h > 30 ? 3 : 1.4);
    rocks.push({ x, y: h + s * .2, z, sx: s, sy: s * .7, sz: s * (.8 + srnd() * .4), ry: srnd() * 6, rx: srnd() });
    if (s > 1.2) colCirc(x, z, s * .8);
  }
  for (let i = 0; i < 2600; i++) {
    const x = (srnd() - .5) * 560, z = (srnd() - .5) * 560, h = groundAt(x, z);
    if (h < WATER + 1 || h > 30 || roadDist(x, z) < 3 || nearFlat(x, z, -6)) continue;
    if (srnd() < .3) bushes.push({ x, y: h + .3, z, sx: .8 + srnd() * .6, sy: .6 + srnd() * .4, sz: .8 + srnd() * .6, ry: srnd() * 6 });
    else flowers.push({ x, y: h + .15, z, sx: .18, sy: .3, sz: .18, c: pick([0xd8402a, 0xf0d040, 0xf4f0e8, 0x9a5ad0, 0xe87aa8]) });
  }
  buildInstanced(trunks, new THREE.CylinderGeometry(.22, .32, 2.4, 5, 1, true), () => pick([0x5a3d24, 0x4e3420, 0x664630]), null, 1);
  buildInstanced(cones, new THREE.ConeGeometry(1.9, 4.4, 6, 1, true), () => pick([0x2f5a2c, 0x2a5030, 0x355f30, 0x264a28]), null, 1);
  buildInstanced(leafs, new THREE.IcosahedronGeometry(2.2, 0), () => pick([0x4f8a32, 0x5d9a38, 0x6aa040, 0x7aa83a, 0x8aa83a]), null, 1);
  buildInstanced(rocks, new THREE.DodecahedronGeometry(1, 0), () => pick([0x8a857c, 0x7a766e, 0x969088]), triMat(0xffffff, TX.rock, .3, .8), 170);
  buildInstanced(bushes, new THREE.IcosahedronGeometry(1, 0), () => pick([0x3f7a2a, 0x4a8a30, 0x568f34]), null, 110);
  const fl = buildInstanced(flowers, GB, a => a.c, null, 70); fl.traverse(m => m.castShadow = false);
  const mi = buildInstanced(MERL.map(m => ({ x: m[0], y: m[1], z: m[2], sx: m[3], sy: m[4], sz: m[5], c: m[6] })), GB, a => a.c, triMat(0xffffff, TX.stone, .25, .9));
  // Wolken, Sterne, Sonne, Vögel
  const cg = new THREE.IcosahedronGeometry(1, 1), cm = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x777777, flatShading: true });
  for (let i = 0; i < 26; i++) {
    const g = new THREE.Group(); g.position.set((srnd() - .5) * 900, 120 + srnd() * 40, (srnd() - .5) * 900); scene.add(g);
    for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(cg, cm); m.position.set((srnd() - .5) * 26, srnd() * 4, (srnd() - .5) * 12); m.scale.set(8 + srnd() * 8, 4 + srnd() * 3, 6 + srnd() * 5); g.add(m); }
    CLOUDS.push(g);
  }
  const sp = []; for (let i = 0; i < 900; i++) { const a = srnd() * TAU, b = srnd() * .5 * PI + .05; sp.push(Math.cos(a) * Math.cos(b) * 380, Math.sin(b) * 380, Math.sin(a) * Math.cos(b) * 380); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); scene.add(stars);
  sunDisc = new THREE.Mesh(new THREE.CircleGeometry(13, 24), new THREE.MeshBasicMaterial({ color: 0xfff4c8, fog: false })); scene.add(sunDisc);
  moonDisc = new THREE.Mesh(new THREE.CircleGeometry(7, 24), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, fog: false })); scene.add(moonDisc);
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group(), w1 = new THREE.Group(), w2 = new THREE.Group(); g.add(w1, w2);
    bx(.25, .2, .6, 0x2a2a2a, 0, 0, 0, g, false); bx(1.2, .05, .4, 0x2a2a2a, .6, 0, 0, w1, false); bx(1.2, .05, .4, 0x2a2a2a, -.6, 0, 0, w2, false);
    g.userData.dyn = true; outdoor.add(g); BIRDS.push({ g, w1, w2, cx: (srnd() - .5) * 400, cz: (srnd() - .5) * 400, r: 20 + srnd() * 30, h: 45 + srnd() * 25, a: srnd() * TAU, s: .3 + srnd() * .3 });
  }
  // Schafe
  for (let i = 0; i < 8; i++) { const P = makeQuad('sheep'); scene.add(P.g); const x = -165 + srnd() * 10, z = 150 + srnd() * 8; SHEEP.push({ P, x, z, tx: x, tz: z, yaw: srnd() * 6, wt: 0 }); }
  buildNPCs(); buildCastleLife(); buildEnemies(); buildChests();
  // Pferd
  const HP = makeQuad('horse', 0x8a5a32); scene.add(HP.g); horse = { P: HP, x: -76, z: 44, y: 0, yaw: PI / 2, vx: 0, vz: 0, spd: 0 };
  INTER.push({ get x() { return horse.x; }, get z() { return horse.z; }, r: 3, cave: -1, label: () => S.mounted ? null : 'Aufsitzen: Falbe', act: mount });
  // Tor
  INTER.push({ x: 150, z: -146.5, r: 3.2, cave: -1, label: () => S.gate ? null : S.flags.key ? 'Tor mit dem Schlüssel öffnen' : 'Das Tor ist verschlossen', act: openGate });
  makeWorldImage();
  mergeStatic(outdoor); CAVES.forEach(cv => mergeStatic(cv.g));
}
// Statische Meshes je Material zusammenfassen (weniger Draw-Calls)
function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const B = new Map(), dead = [];
  (function walk(o) {
    if (o.userData.dyn) return;
    for (const c of o.children.slice()) walk(c);
    if (o.isMesh && !o.isInstancedMesh && !o.material.transparent && !o.material.vertexColors) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      const e = o.matrixWorld.elements, k = o.material.uuid + '|' + Math.floor(e[12] / CHUNK) + ',' + Math.floor(e[14] / CHUNK);
      if (!B.has(k)) B.set(k, { m: o.material, list: [] }); B.get(k).list.push(g); dead.push(o);
    }
  })(root);
  for (const o of dead) o.parent.remove(o);
  for (const { m, list } of B.values()) {
    let n = 0; for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let off = 0;
    for (const g of list) { pos.set(g.attributes.position.array, off * 3); nor.set(g.attributes.normal.array, off * 3); off += g.attributes.position.count; g.dispose(); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); bg.computeBoundingSphere();
    const me = new THREE.Mesh(bg, m); me.castShadow = true; me.receiveShadow = true; root.add(me);
  }
}

// ================= NPCs =================
function addNPC(id, name, x, z, yaw, model, talk, o = {}) {
  const P = makeHuman(model); scene.add(P.g);
  const n = { id, name, P, x, z, y: groundAt(x, z), yaw, home: yaw, talk, wander: o.wander, wt: 0, tx: x, tz: z, path: o.path, pi: 0, drill: o.drill, atk: -1, at: 2 };
  const mk = new THREE.Mesh(MARKGEO, MARKMAT.offer); mk.position.y = 2.75; mk.visible = false; P.g.add(mk); n.mk = mk;
  NPCS[id] = n; NPCLIST.push(n);
  INTER.push({ get x() { return n.x; }, get z() { return n.z; }, r: 3, cave: -1, label: () => 'Sprechen: ' + name, act: () => { n.talking = true; talk(n); } });
  P.g.position.set(x, n.y, z); P.g.rotation.y = yaw; return n;
}
function buildNPCs() {
  addNPC('lord', 'Lord Konrad', -60, 34, 0, { cloth: 0x2c4f8a, tabard: 0x2456a6, emb: 0xf0e8d0, head: 'crown', beard: 0x9a9a9a, cape: 0x8a1d2a, legs: 0x2a2a3a }, talkLord);
  addNPC('w1', 'Torwache Udo', -68, 68.5, 0, { cloth: 0x2a2a3a, metal: 0x8c949c, tabard: 0x2456a6, emb: 0xf0e8d0, head: 'kettle', weapon: 'lang', shield: 0x2456a6, semb: 0xf0e8d0 }, talkGuard);
  addNPC('w2', 'Torwache Lutz', -52, 68.5, 0, { cloth: 0x2a2a3a, metal: 0x8c949c, tabard: 0x2456a6, emb: 0xf0e8d0, head: 'kettle', weapon: 'lang', shield: 0x2456a6, semb: 0xf0e8d0 }, talkGuard);
  addNPC('greta', 'Bäuerin Greta', -146, 146, PI * .8, { cloth: 0x8a6a4a, skirt: 0x6a4a3a, head: 'kerchief', helmC: 0xd8c8a0, sleeve: 0xe8dcc0 }, talkGreta);
  const D = LOC.dorf;
  addNPC('ulrich', 'Händler Ulrich', D.x + 7, D.z + 4.6, 0, { cloth: 0x6a3a7a, head: 'hat', helmC: 0x4a2a5a, beard: 0x5a3a2a }, talkUlrich);
  addNPC('hartmut', 'Schmied Hartmut', D.x - 11, D.z + 7, PI * .3, { cloth: 0x4a3a2a, tabard: 0x2a2420, head: 'bald', beard: 0x3a2a1a, sleeve: 0xe0b08a, weapon: 'axt' }, talkHartmut);
  addNPC('hilde', 'Wirtin Hilde', D.x + 14, D.z - 19, 0, { cloth: 0x3a6a3a, skirt: 0x2a4a2a, head: 'hair', long: 1, helmC: 0xc89a40, sleeve: 0xe8dcc0 }, talkHilde);
  addNPC('bruno', 'Einsiedler Bruno', LOC.klause.x, LOC.klause.z + 1.5, 0, { cloth: 0x6a5a40, skirt: 0x6a5a40, head: 'hood', helmC: 0x5a4a30, beard: 0xd8d8d8 }, talkBruno);
  const lines = [
    'Man sagt, in der Kristallhöhle im Osten leuchten die Wände wie Sterne. Aber dort haust ein Troll!',
    'Hast du schon dein Pferd gerufen? Pfeif einfach – mit H kommt es angetrabt.',
    'Die Schmuggler sollen ihr Gold in einer Grotte im Nordwesten verstecken.',
    'Nachts sind die Wölfe besonders mutig. Nimm eine Fackel mit … oder ein scharfes Schwert.',
    'In der alten Ruine Falkenhorst spukt es. Der Einsiedler davor weiß mehr.',
    'Händler Ulrich kauft alles, was glänzt. Kelche, Edelsteine, Ketten …'];
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU, x = D.x + Math.cos(a) * 12, z = D.z + Math.sin(a) * 12;
    addNPC('v' + i, pick(['Bauer Anselm', 'Magd Liesel', 'Bürger Konrad', 'Fischer Jost', 'Magd Gerlinde', 'Knecht Hans']), x, z, 0,
      i % 2 ? { cloth: pick([0x8a3a2a, 0x5a7a3a, 0x3a5a8a]), skirt: pick([0x5a3a2a, 0x3a3a5a]), head: 'kerchief', helmC: 0xe8dcc0 } : { cloth: pick([0x7a5a3a, 0x5a6a4a, 0x6a4a3a]), head: pick(['hair', 'hat', 'bald']), helmC: pick([0x4a3020, 0x6a5030, 0x2a2a2a]), beard: srnd() < .5 ? 0x5a3a2a : undefined },
      n => say(n.name, lines[(i + Math.floor(TIME / 20)) % lines.length]), { wander: 14 });
  }
}
function buildEnemies() {
  const pack = (t, x, z, n, r, o = {}) => { for (let i = 0; i < n; i++) spawnEnemy(t, x + (srnd() - .5) * r * 2, z + (srnd() - .5) * r * 2, { wr: r, ...o }); };
  pack('wolf', -165, 100, 5, 10); pack('wolf', 60, -40, 3, 8); pack('wolf', -110, -110, 3, 8); pack('wolf', 230, 160, 3, 8); pack('wolf', -250, 40, 3, 8);
  pack('bandit', 105, 35, 2, 4); pack('bandit', 195, -15, 5, 9);
  spawnEnemy('grimbart', 188, -20, { uid: 'grimbart', wr: 3 });
  pack('skel', -190, -50, 4, 10); spawnEnemy('knochen', -190, -58, { uid: 'knochen', wr: 3 });
  pack('guard', 150, -141, 2, 3); pack('guard', 150, -168, 5, 12);
  spawnEnemy('baron', 150, -180, { uid: 'baron', wr: 3 });
  CAVES.forEach((cv, ci) => cv.map.forEach((row, r) => [...row].forEach((ch, c) => {
    const p = cellPos(cv, c, r), t = { S: 'skel', P: 'spider', T: 'troll', B: 'bandit' }[ch];
    if (t) spawnEnemy(t, p.x, p.z, { wr: 3, cave: ci, uid: t === 'troll' ? 'troll' : undefined });
  })));
}

// ================= Truhen und Erz =================
function makeChest(x, z, y, yaw, parent) {
  const g = new THREE.Group(); g.userData.dyn = true; g.position.set(x, y, z); g.rotation.y = yaw; (parent || outdoor).add(g);
  bx(1.1, .6, .7, 0x6b4423, 0, .3, 0, g); bx(1.14, .1, .74, 0xc9a23a, 0, .5, 0, g);
  const lid = new THREE.Group(); lid.position.set(0, .6, -.35); g.add(lid);
  bx(1.1, .3, .7, 0x7a4f2a, 0, .15, .35, lid); bx(.12, .32, .72, 0xc9a23a, 0, .15, .35, lid); bx(.16, .18, .06, 0xd8b440, 0, .55, .37, g);
  return { g, lid };
}
function buildChests() {
  WCHEST.forEach(([x, z, fix], i) => {
    const y = groundAt(x, z); if (y < WATER) return;
    addChest('w' + i, x, z, y, rnd() * TAU, 1, fix, -1);
  });
  CAVES.forEach((cv, ci) => cv.map.forEach((row, r) => [...row].forEach((ch, c) => {
    const p = cellPos(cv, c, r);
    if (ch === 'C' || ch === 'M' || ch === 'F') addChest('c' + ci + '_' + c + '_' + r, p.x, p.z, 0, rnd() * TAU, 2, ch === 'M' ? 'karte' : ch === 'F' ? 'falk' : null, ci);
    if (ch === 'O') {
      const id = 'o' + c + '_' + r, m = mesh(new THREE.DodecahedronGeometry(1.1), 0x4a3a34, p.x, .6, p.z, cv.g); m.userData.dyn = true;
      for (let k = 0; k < 4; k++) bx(.25, .25, .25, new THREE.MeshLambertMaterial({ color: 0xd08040, emissive: 0x402010 }), p.x + (rnd() - .5) * 1.4, .5 + rnd() * .8, p.z + (rnd() - .5) * 1.4, cv.g, false);
      const o = { id, x: p.x, z: p.z, m, cave: ci }; ORES.push(o); colCirc(p.x, p.z, 1);
      INTER.push({ x: p.x, z: p.z, r: 2.8, cave: ci, label: () => S.ore.includes(id) ? null : 'Eisenerz abbauen', act: () => mineOre(o) });
    }
    if (ch === 'K') for (let k = 0; k < 5; k++) { const cr = mesh(new THREE.ConeGeometry(.25 + rnd() * .3, 1 + rnd() * 2.2, 5), new THREE.MeshLambertMaterial({ color: 0x80e0ff, emissive: 0x2a7aa0 }), p.x + (rnd() - .5) * 3, .6, p.z + (rnd() - .5) * 3, cv.g, false); cr.rotation.set((rnd() - .5) * .8, 0, (rnd() - .5) * .8); }
  })));
}
function addChest(id, x, z, y, yaw, tier, fix, cave) {
  const m = makeChest(x, z, y, yaw, cave >= 0 ? CAVES[cave].g : outdoor);
  const c = { id, x, z, tier, fix, cave, ...m, open: false };
  CHESTS.push(c); colCirc(x, z, .6);
  INTER.push({ x, z, r: 2.6, cave, label: () => c.open ? null : fix === 'karte' ? 'Alte Kiste untersuchen' : 'Truhe öffnen', act: () => openChest(c) });
}

// ================= Audio =================
let AC = null, master = null, musicOn = true, nextNote = 0;
function initAudio() {
  if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .5; master.connect(AC.destination); } catch (e) { AC = null; }
}
function tone(f, d, type = 'sine', v = .2, t0 = 0, slide) {
  if (!AC) return; const t = AC.currentTime + t0, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .02);
}
function noise(d, v, f = 1200, t0 = 0) {
  if (!AC) return; const t = AC.currentTime + t0, len = Math.floor(AC.sampleRate * d), b = AC.createBuffer(1, len, AC.sampleRate), ch = b.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; g.gain.value = v;
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t);
}
function snd(k) {
  if (!AC) return;
  switch (k) {
    case 'swing': noise(.18, .35, 900); break;
    case 'hit': noise(.12, .6, 400); tone(110, .15, 'square', .12, 0, 60); break;
    case 'block': tone(1400, .15, 'triangle', .15); tone(2100, .1, 'sine', .08); noise(.05, .3, 3000); break;
    case 'hurt': tone(180, .25, 'sawtooth', .15, 0, 90); break;
    case 'coin': tone(988, .1, 'square', .07); tone(1318, .2, 'square', .07, .08); break;
    case 'chest': noise(.3, .2, 300); tone(523, .15, 'triangle', .12, .2); tone(659, .15, 'triangle', .12, .3); tone(784, .3, 'triangle', .12, .4); break;
    case 'quest': [523, 659, 784, 1046].forEach((f, i) => tone(f, .4, 'triangle', .14, i * .12)); break;
    case 'level': [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, .5, 'square', .06, i * .09)); break;
    case 'drink': tone(300, .2, 'sine', .15, 0, 600); tone(500, .2, 'sine', .1, .15, 800); break;
    case 'die': tone(200, .5, 'sawtooth', .12, 0, 50); break;
    case 'gate': noise(1.2, .3, 200); tone(80, 1.2, 'square', .06); break;
  }
}
const SCALE = [146.8, 164.8, 174.6, 196, 220, 246.9, 261.6, 293.7, 329.6, 349.2, 392];
let mstep = 4;
function music() {
  if (!AC || !S.music || mode === 'title') return;
  if (AC.currentTime < nextNote) return;
  mstep = clamp(mstep + Math.floor(rnd() * 5) - 2, 0, SCALE.length - 1);
  const f = SCALE[mstep] * (curCave >= 0 ? .5 : 1), d = rnd() < .3 ? .9 : .45;
  tone(f, d * 1.8, 'triangle', .035); if (rnd() < .3) tone(f / 2, d * 2.4, 'sine', .03);
  nextNote = AC.currentTime + d + (rnd() < .1 ? 1.5 : 0);
}

// ================= UI-Helfer =================
function toast(t, ms = 3200) { const d = document.createElement('div'); d.textContent = t; $('toast').appendChild(d); setTimeout(() => d.remove(), ms); while ($('toast').children.length > 4) $('toast').firstChild.remove(); }
let locT = 0;
function showLoc(n, s) { const e = $('loc'); e.innerHTML = ''; e.append(n); if (s) { const sm = document.createElement('small'); sm.textContent = s; e.append(sm); } e.style.opacity = 1; locT = 3.5; }
const FT = [];
function floatText(x, y, z, t, cls) { const d = document.createElement('div'); d.className = 'ft ' + (cls || ''); d.textContent = t; $('floats').appendChild(d); FT.push({ d, x, y, z, life: 1.1 }); }
const V3 = new THREE.Vector3();
function proj(x, y, z) { V3.set(x, y, z).project(camera); if (V3.z > 1 || Math.abs(V3.x) > 1.2 || Math.abs(V3.y) > 1.2) return null; return { x: (V3.x * .5 + .5) * innerWidth, y: (-V3.y * .5 + .5) * innerHeight }; }

let dlgChoices = [], dlgSel = 0;
function say(name, text, choices) {
  mode = 'ui'; releaseLock();
  $('dlgN').textContent = name; $('dlgT').textContent = text;
  dlgChoices = choices && choices.length ? choices : [{ t: 'Weiter', f: null }];
  dlgSel = 0; renderChoices(); $('dlg').classList.remove('hide');
}
function renderChoices() {
  const c = $('dlgC'); c.innerHTML = '';
  dlgChoices.forEach((ch, i) => { const b = document.createElement('button'); b.textContent = (i + 1) + '. ' + ch.t; if (ch.dis) b.disabled = true; if (i === dlgSel) b.classList.add('sel'); b.onclick = () => choose(i); c.appendChild(b); });
}
function choose(i) {
  const ch = dlgChoices[i]; if (!ch || ch.dis) return;
  closeDlg(); if (ch.f) ch.f();
}
function closeDlg() { $('dlg').classList.add('hide'); NPCLIST.forEach(n => n.talking = false); if (mode === 'ui') mode = 'play'; }
function anyPanel() { return !$('dlg').classList.contains('hide') || !$('inv').classList.contains('hide') || !$('menu').classList.contains('hide') || !$('map').classList.contains('hide'); }

// ================= Dialoge und Missionen =================
const MAIN = [
  { t: 'Der Ruf des Lords', d: () => 'Sprich mit Lord Konrad im Hof von Burg Eschenfels.' },
  { t: 'Wölfe am Hof', d: () => `Töte die Wölfe im Wald nördlich von Gretas Hof (${S.wolf}/5).` },
  { t: 'Zurück zu Greta', d: () => 'Berichte Bäuerin Greta auf ihrem Hof.' },
  { t: 'Die Höhle im Grauberg', d: () => 'Finde die alte Bergmannskarte in der Grauberg-Höhle am Fuß der Berge im Norden.' },
  { t: 'Bericht an den Lord', d: () => 'Bring die Karte zu Lord Konrad nach Eschenfels.' },
  { t: 'Das Banditenlager', d: () => 'Besiege Hauptmann Grimbart im Dunkelwald im Osten und nimm ihm den Torschlüssel ab.' },
  { t: 'Der Ritterschlag', d: () => 'Kehre mit dem Torschlüssel zu Lord Konrad zurück.' },
  { t: 'Sturm auf Rabenstein', d: () => S.gate ? 'Besiege den Baron von Rabenstein in seinem Burghof.' : 'Reite nach Norden und öffne das Tor von Burg Rabenstein.' },
  { t: 'Die Krone kehrt heim', d: () => 'Bring die Krone zu Lord Konrad zurück.' },
  { t: 'Freies Spiel', d: () => `Erkunde das Land und plündere alle Truhen (${S.opened.length}/${CHESTS.length}).` },
];
function setStage(n, msg) {
  S.stage = n; snd('quest'); if (msg !== false) toast('Neue Aufgabe: ' + MAIN[n].t); checkQuest(); save();
}
function checkQuest() {
  if (S.stage === 3 && S.flags.map) setStage(4);
  if (S.stage === 5 && S.flags.key) setStage(6);
  if (S.stage === 7 && S.flags.crown) setStage(8);
  if (S.stage === 1 && S.wolf >= 5) setStage(2);
}
function gainItem(kind, id) {
  if (kind === 'w' && !S.weap.includes(id)) { S.weap.push(id); toast('Neue Waffe: ' + WEAP[id].n + ' (Schaden ' + WEAP[id].d + ')'); if (WEAP[id].d > WEAP[S.w].d) { S.w = id; setPlayerModel(); } }
  if (kind === 'a' && !S.arm.includes(id)) { S.arm.push(id); toast('Neue Rüstung: ' + ARM[id].n); if (ARM[id].r > ARM[S.a].r) { S.a = id; setPlayerModel(); } }
}
function addGold(n) { S.gold += n; snd('coin'); }
function talkLord(n) {
  const s = S.stage;
  if (s === 0) say(n.name, 'Knappe! Gut, dass du kommst. In der Sturmnacht hat Baron von Rabenstein die Krone von Eschenfels geraubt. Ohne sie wird der Herzog uns die Herrschaft absprechen – und Krieg bringt er gleich mit.', [{ t: 'Was soll ich tun, Herr?', f: () => say(n.name, 'Rabenstein ist eine Festung im Norden, hinter den Bergen. Bevor ich dich dorthin schicke, musst du dich beweisen. Bäuerin Greta im Westen wird von Wölfen bedrängt. Hilf ihr! Und nimm Falbe aus dem Stall – zu Pferd ist das Land kleiner.', [{ t: 'Ich breche sofort auf.', f: () => setStage(1) }]) }]);
  else if (s < 3) say(n.name, 'Greta wartet auf deine Hilfe. Ihr Hof liegt im Westen, die Straße entlang.');
  else if (s === 3) say(n.name, 'Eine Karte der alten Bergleute? Die Grauberg-Höhle liegt im Norden, am Fuß der Berge. Nimm genug Heiltränke mit – dort unten liegen nicht nur Steine.');
  else if (s === 4) say(n.name, 'Die Bergmannskarte! Sieh her: Mitten im Dunkelwald im Osten ist ein Lager eingezeichnet. Das ist Rabensteins Versteck. Dort sitzt Hauptmann Grimbart, die rechte Hand des Barons – und er trägt den Schlüssel zum Tor von Rabenstein.', [{ t: 'Ich hole mir den Schlüssel.', f: () => setStage(5) }]);
  else if (s === 5) say(n.name, 'Grimbarts Lager liegt tief im Dunkelwald, östlich der Nordstraße. Sei vorsichtig, er führt eine schwere Axt.');
  else if (s === 6) say(n.name, 'Der Torschlüssel von Rabenstein! Du hast mehr Mut bewiesen als mancher Ritter an meiner Tafel. Knie nieder.', [{ t: 'Niederknien', f: () => {
    S.title = 'Ritter'; gainItem('a', 'kette'); addGold(100); S.pot += 3;
    say(n.name, 'Im Namen von Eschenfels und bei der Ehre meines Hauses schlage ich dich zum Ritter. Erhebe dich, Ritter! Nimm dieses Kettenhemd, 100 Gold und drei Heiltränke. Nun reite nach Rabenstein und hol uns die Krone zurück.', [{ t: 'Für Eschenfels!', f: () => setStage(7) }]);
  } }]);
  else if (s === 7) say(n.name, 'Reite nach Norden, die Straße hinauf zur Burg Rabenstein. Öffne das Tor mit dem Schlüssel und stelle den Baron!');
  else if (s === 8) say(n.name, 'Die Krone … Du hast sie wirklich zurückgebracht! Das Land ist gerettet, und der Herzog wird sich vor Eschenfels verneigen.', [{ t: 'Die Krone übergeben', f: () => {
    gainItem('w', 'rune'); addGold(500); S.title = 'Ritter von Eschenfels'; setStage(9, false);
    $('endT').textContent = 'Lord Konrad setzt die Krone auf und ruft dich zum Ritter von Eschenfels aus. Du erhältst die Runenklinge der Vorväter und 500 Gold. Die Geschichte ist erzählt – doch in den Höhlen und Wäldern warten noch Schätze und Gefahren.';
    $('ending').classList.remove('hide'); mode = 'ui'; releaseLock();
  } }]);
  else say(n.name, 'Ritter, das Land ist frei. Doch man sagt, in den Höhlen schlummern noch Schätze. ' + (S.opened.length < CHESTS.length ? `Du hast ${S.opened.length} von ${CHESTS.length} Truhen gefunden.` : 'Du hast wahrhaftig jede Truhe im Land gefunden!'));
}
function talkGuard(n) {
  say(n.name, S.stage >= 7 ? 'Ehre dem Ritter! Möge Gott Euer Schwert führen.' : S.stage === 0 ? 'Halt! Ach, du bist es, Knappe. Der Lord erwartet dich im Hof vor dem Bergfried.' : pick(['Im Burghof gibt es immer Arbeit: Frag Gunther im Stall, Hauptmann Ortwin, Köchin Martha, Ritter Wolfram oder den Kaplan.', 'Die Straße nach Norden führt zur Grauberg-Höhle und weiter zu den Bergen.', 'Im Dorf Lindental gibt es Heiltränke beim Händler Ulrich.', 'Pass auf dich auf. Draußen streunen Wölfe und Banditen.']));
}
function talkGreta(n) {
  const s = S.stage;
  if (s < 1) say(n.name, 'Die Wölfe heulen jede Nacht im Wald nördlich vom Hof. Zwei Schafe haben sie schon geholt! Der Lord sollte davon erfahren.');
  else if (s === 1) say(n.name, `Die Wölfe sind im Wald nördlich vom Hof! Bitte erledigt fünf von ihnen. (${S.wolf}/5)`);
  else if (s === 2) {
    addGold(40); S.pot += 2;
    say(n.name, 'Ihr habt es geschafft! Hier, 40 Gold und zwei Heiltränke – mehr habe ich nicht. Und hört: Mein Junge hat in der Grauberg-Höhle ein Licht gesehen. Die alten Bergleute haben dort eine Karte versteckt, auf der eingezeichnet ist, wo Rabensteins Männer lagern.', [{ t: 'Ich finde die Karte.', f: () => setStage(3) }]);
  } else say(n.name, pick(['Danke noch einmal, Herr! Die Schafe sind wieder ruhig.', 'Wenn Ihr Hunger habt, kommt vorbei. Es gibt immer Brot und Käse.']));
}
function treasureValue() { return Object.entries(S.tre).reduce((s, [k, n]) => s + TRE[k].v * n, 0); }
function talkUlrich(n) {
  const tv = treasureValue();
  say(n.name, 'Willkommen, Reisender! Waren aus aller Herren Länder – und ich kaufe alles, was glänzt.', [
    { t: 'Heiltrank kaufen (20 Gold)', dis: S.gold < 20, f: () => { S.gold -= 20; S.pot++; snd('coin'); toast('Heiltrank gekauft'); talkUlrich(n); } },
    ...(S.arm.includes('kette') ? [] : [{ t: 'Kettenhemd kaufen (150 Gold)', dis: S.gold < 150, f: () => { S.gold -= 150; gainItem('a', 'kette'); snd('coin'); talkUlrich(n); } }]),
    ...(tv ? [{ t: `Alle Schätze verkaufen (${tv} Gold)`, f: () => { S.tre = {}; addGold(tv); toast(`Schätze für ${tv} Gold verkauft`); talkUlrich(n); } }] : []),
    { t: 'Auf Wiedersehen', f: null }]);
}
function talkHartmut(n) {
  const e = S.side.erz, have = S.ore.length;
  const shop = S.weap.includes('lang') ? [] : [{ t: 'Langschwert kaufen (120 Gold)', dis: S.gold < 120, f: () => { S.gold -= 120; gainItem('w', 'lang'); snd('coin'); } }];
  if (e === 0) say(n.name, 'Mein Eisen geht zur Neige, und Rabenstein lässt keine Händler mehr durch. In der Kristallhöhle ganz im Osten gibt es noch Erz. Bringst du mir drei Brocken, schmiede ich dir die beste Streitaxt im Land.', [{ t: 'Ich bringe dir das Erz.', f: () => { S.side.erz = 1; snd('quest'); toast('Neuer Auftrag: Eisen für den Schmied'); } }, ...shop, { t: 'Später vielleicht.', f: null }]);
  else if (e === 1 && have >= 3) say(n.name, 'Drei Brocken bestes Erz! Gib her … *klong, klong* … Hier, deine Streitaxt. Sie spaltet Schilde wie Brennholz.', [{ t: 'Danke, Meister!', f: () => { S.side.erz = 2; gainItem('w', 'axt'); addGold(30); snd('quest'); save(); } }]);
  else if (e === 1) say(n.name, `Noch ${3 - have} Brocken Erz fehlen. Die Kristallhöhle liegt am Ostrand des Landes, in den Felsen.`, [...shop, { t: 'Bis bald.', f: null }]);
  else say(n.name, 'Wie schlägt sich die Axt? Wenn du ein Langschwert willst, sag Bescheid.', [...shop, { t: 'Bis bald.', f: null }]);
}
function talkHilde(n) {
  say(n.name, 'Willkommen im Goldenen Hirsch! Ein warmes Bett für die Nacht kostet 10 Gold – und du wachst erholt bei Sonnenaufgang auf.', [
    { t: 'Übernachten (10 Gold)', dis: S.gold < 10, f: () => { S.gold -= 10; fade(() => { S.time = 7; S.hp = S.maxhp; PL.st = 100; toast('Du hast gut geschlafen. Gesundheit voll.'); save(); }); } },
    { t: 'Was gibt es Neues?', f: () => say(n.name, pick(['Die Wachen von Rabenstein tragen rote Wappenröcke. Halt dich fern, solange du allein bist!', 'Im Silbersee sollen Ritter früher ihre Schwerter gewaschen haben. Am Ufer liegt bestimmt noch etwas.', 'Der Baron hat einen Troll in die Kristallhöhle gelockt, damit niemand an das Erz kommt. Sagt man.'])) },
    { t: 'Auf Wiedersehen', f: null }]);
}
function talkBruno(n) {
  const r = S.side.ruin;
  if (r === 0) say(n.name, 'Falkenhorst … einst die stolzeste Burg des Westens. Ihr Herr, Ritter Adalbert, fiel im Verrat und geht nun als Knochenritter um. Erlöse ihn, und ich gebe dir seine Plattenrüstung, die ich hier seit Jahren verwahre.', [{ t: 'Ich werde ihn erlösen.', f: () => { S.side.ruin = S.dead.includes('knochen') ? 2 : 1; snd('quest'); toast('Neuer Auftrag: Der Knochenritter'); } }, { t: 'Nicht jetzt.', f: null }]);
  else if (r === 1) say(n.name, 'Der Knochenritter wandert im Hof der Ruine, westlich von hier. Gott sei mit dir.');
  else if (r === 2) say(n.name, 'Ich habe es gespürt – Adalberts Seele ist frei. Nimm seine Rüstung. Sie hat ihm in vielen Schlachten gedient.', [{ t: 'Rüstung annehmen', f: () => { S.side.ruin = 3; gainItem('a', 'platte'); snd('quest'); save(); } }]);
  else say(n.name, 'Möge Adalberts Rüstung dich besser schützen als ihn.');
}
function sideList() {
  const l = [];
  if (S.side.erz === 1) l.push({ t: 'Eisen für den Schmied', d: S.ore.length >= 3 ? 'Bring das Erz zu Schmied Hartmut in Lindental.' : `Baue Eisenerz in der Kristallhöhle ab (${S.ore.length}/3).` });
  if (S.side.ruin === 1) l.push({ t: 'Der Knochenritter', d: 'Erlöse den Knochenritter in der Burgruine Falkenhorst.' });
  if (S.side.ruin === 2) l.push({ t: 'Der Knochenritter', d: 'Kehre zu Einsiedler Bruno zurück.' });
  for (const k in SQ) if (S.side[k] === 1 && (k !== 'ritt' || RIDE.on)) l.unshift({ t: SQ[k].t, d: SQ[k].d() });
  return l;
}
const P2 = o => o ? { x: o.x, z: o.z, cave: o.cave ?? -1 } : null;
function enemyBy(uid) { return ENEMIES.find(e => e.uid === uid && !e.dead); }
function mainTarget() {
  switch (S.stage) {
    case 0: case 4: case 6: case 8: return P2(NPCS.lord);
    case 1: return { x: -165, z: 100, cave: -1 };
    case 2: return P2(NPCS.greta);
    case 3: { const c = CHESTS.find(c => c.fix === 'karte'); return P2(c); }
    case 5: return P2(enemyBy('grimbart')) || { x: LOC.lager.x, z: LOC.lager.z, cave: -1 };
    case 7: return S.gate ? (P2(enemyBy('baron')) || { x: 150, z: -175, cave: -1 }) : { x: 150, z: -146, cave: -1 };
  }
  return null;
}
function sideTargets() {
  const l = [];
  if (S.side.erz === 1) { if (S.ore.length >= 3) l.push(P2(NPCS.hartmut)); else { const o = ORES.find(o => !S.ore.includes(o.id)); if (o) l.push(P2(o)); } }
  if (S.side.ruin === 1) { const e = enemyBy('knochen'); l.push(e ? P2(e) : { x: -190, z: -65, cave: -1 }); }
  if (S.side.ruin === 2) l.push(P2(NPCS.bruno));
  for (const k in SQ) if (S.side[k] === 1 && (k !== 'ritt' || RIDE.on)) { const t = SQ[k].tgt(); if (t) l.unshift(t); }
  return l;
}
function resolveTarget(t) {
  if (!t) return null;
  if (t.cave === curCave) return t;
  if (curCave >= 0) return { x: CAVES[curCave].exit.x, z: CAVES[curCave].exit.z, cave: curCave, via: 1 };
  const cv = CAVES[t.cave]; return { x: cv.front.x, z: cv.front.z, cave: -1, via: 1 };
}

// ================= Burgleben, Reiter und neue Aufträge =================
const MARKGEO = new THREE.OctahedronGeometry(.24);
const MARKMAT = { offer: new THREE.MeshBasicMaterial({ color: 0xffc83a }), turn: new THREE.MeshBasicMaterial({ color: 0x7fd0ff }) };
const SQ = {
  ritt: { giver: 'gunther', t: 'Der Botenritt', done: () => false,
    d: () => RIDE.on ? (RIDE.go ? `Reite zu Pferd durch die Wegmarken (${RIDE.i}/${RIDE.pts.length}) – noch ${Math.ceil(RIDE.t)} s.` : 'Reite zu Pferd durch die erste Wegmarke vor dem Burgtor. Dann läuft die Zeit.') : 'Sprich mit Stallmeister Gunther, um den Ritt zu starten.',
    tgt: () => RIDE.on ? { x: RIDE.pts[RIDE.i].x, z: RIDE.pts[RIDE.i].z, cave: -1 } : P2(NPCS.gunther) },
  band: { giver: 'ortwin', t: 'Straßenräuber', done: () => S.sq.band >= 6,
    d: () => S.sq.band >= 6 ? 'Melde dich bei Hauptmann Ortwin in Eschenfels.' : `Besiege Banditen an der Straße, im Dunkelwald oder in der Schmugglergrotte (${S.sq.band}/6).`,
    tgt: () => { if (S.sq.band >= 6) return P2(NPCS.ortwin); let b = null, bd = 1e9; for (const e of ENEMIES) if (!e.dead && e.t === 'bandit' && e.cave < 0) { const d = Math.hypot(e.x - PL.x, e.z - PL.z); if (d < bd) { bd = d; b = e; } } return P2(b); } },
  kraut: { giver: 'martha', t: 'Silberblatt für die Küche', done: () => S.herbs.length >= 5,
    d: () => S.herbs.length >= 5 ? 'Bring die Kräuter zu Köchin Martha in Eschenfels.' : `Pflücke Silberblatt (${S.herbs.length}/5). Es schimmert an Waldrändern und Ufern.`,
    tgt: () => { if (S.herbs.length >= 5) return P2(NPCS.martha); let b = null, bd = 1e9; for (const h of HERBS) if (!S.herbs.includes(h.id)) { const d = Math.hypot(h.x - PL.x, h.z - PL.z); if (d < bd) { bd = d; b = h; } } return P2(b); } },
  ueb: { giver: 'wolfram', t: 'Waffenübung', done: () => S.sq.dummy >= 12,
    d: () => S.sq.dummy >= 12 ? 'Sprich mit Ritter Wolfram im Burghof.' : `Triff die Übungspuppen im Burghof von Eschenfels (${S.sq.dummy}/12).`,
    tgt: () => S.sq.dummy >= 12 ? P2(NPCS.wolfram) : P2(DUMMIES[1]) },
  reli: { giver: 'anselm', t: 'Das goldene Kreuz', done: () => !!S.flags.kreuz,
    d: () => S.flags.kreuz ? 'Bring das goldene Kreuz zu Kaplan Anselm in die Burgkapelle.' : 'Finde das goldene Kreuz. Rabenstein hat es geraubt – es liegt in einer Truhe vor seinem Bergfried.',
    tgt: () => S.flags.kreuz ? P2(NPCS.anselm) : P2(CHESTS.find(c => c.fix === 'kreuz')) },
};
function markState(n) {
  switch (n.id) {
    case 'lord': return [0, 4, 6, 8].includes(S.stage) ? 'turn' : null;
    case 'greta': return S.stage === 2 ? 'turn' : null;
    case 'hartmut': return S.side.erz === 0 ? 'offer' : S.side.erz === 1 && S.ore.length >= 3 ? 'turn' : null;
    case 'bruno': return S.side.ruin === 0 ? 'offer' : S.side.ruin === 2 ? 'turn' : null;
  }
  for (const k in SQ) if (SQ[k].giver === n.id) { const st = S.side[k]; return st === 0 ? 'offer' : st === 1 && SQ[k].done() ? 'turn' : null; }
  return null;
}
function updateMarks() { for (const n of NPCLIST) { const m = markState(n); n.mark = m; n.mk.visible = !!m; if (m) n.mk.material = MARKMAT[m]; } }
function acceptSQ(k) { S.side[k] = 1; snd('quest'); toast('Neuer Auftrag: ' + SQ[k].t); save(); }
function finishSQ(k) { S.side[k] = 2; snd('quest'); toast('Auftrag erfüllt: ' + SQ[k].t); save(); }

// Botenritt: Wegmarken auf der Straße von Eschenfels nach Norden
const RIDE = { on: false, go: false, i: 0, t: 0, lim: 34, pts: [-60, 76, -20, 86, 20, 104, 62, 92, 100, 60, 120, 0, 132, -55].reduce((a, v, i, l) => (i % 2 ? a : a.concat([{ x: v, z: l[i + 1] }])), []) };
function buildRide() {
  const tg = new THREE.TorusGeometry(3.4, .3, 8, 28);
  RIDE.pts.forEach((p, i) => {
    const n = RIDE.pts[Math.min(i + 1, RIDE.pts.length - 1)], pv = RIDE.pts[Math.max(i - 1, 0)];
    const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: i === RIDE.pts.length - 1 ? 0xff6040 : 0xffd040, transparent: true, opacity: .9 }));
    m.position.set(p.x, groundAt(p.x, p.z) + 3.6, p.z); m.rotation.y = Math.atan2(n.x - pv.x, n.z - pv.z); m.visible = false; m.userData.dyn = true; outdoor.add(m); p.m = m;
  });
}
function startRide() {
  RIDE.on = true; RIDE.go = false; RIDE.i = 0; RIDE.t = RIDE.lim;
  toast(S.mounted ? 'Reite durch die Wegmarke vor dem Burgtor – dann läuft die Zeit!' : 'Hol Falbe (E am Pferd oder H zum Rufen) und reite durch die Wegmarke vor dem Burgtor!', 5000);
}
function updateRide(dt) {
  RIDE.pts.forEach((p, i) => { p.m.visible = RIDE.on && (i === RIDE.i || i === RIDE.i + 1); p.m.material.opacity = i === RIDE.i ? .95 : .3; p.m.scale.setScalar(i === RIDE.i ? 1 + Math.sin(TIME * 5) * .05 : .8); });
  const el = $('ride');
  if (!RIDE.on) { el.classList.add('hide'); return; }
  el.classList.remove('hide'); el.textContent = `Botenritt · ${RIDE.go ? RIDE.t.toFixed(1) + ' s' : 'bereit'} · Wegmarke ${RIDE.i}/${RIDE.pts.length}`;
  if (RIDE.go) { RIDE.t -= dt; if (RIDE.t <= 0) { RIDE.on = false; snd('die'); toast('Zu langsam! Sprich erneut mit Stallmeister Gunther.', 4000); return; } }
  const p = RIDE.pts[RIDE.i];
  if (curCave < 0 && Math.hypot(p.x - PL.x, p.z - PL.z) < 6) {
    if (!S.mounted) { if (!RIDE.warn) { toast('Nur zu Pferd zählt die Wegmarke!'); RIDE.warn = 1; setTimeout(() => RIDE.warn = 0, 3000); } return; }
    RIDE.i++; tone(880 + RIDE.i * 60, .2, 'triangle', .14); RIDE.go = true;
    if (RIDE.i >= RIDE.pts.length) {
      RIDE.on = false; const time = +(RIDE.lim - RIDE.t).toFixed(1);
      if (S.side.ritt === 1) { S.horseLvl = 1; addGold(80); finishSQ('ritt'); toast(`Geschafft in ${time} s! Falbe bekommt neue Hufeisen: schneller und ausdauernder. Dazu 80 Gold.`, 6000); }
      else if (!S.best || time < S.best) { addGold(30); toast(`Neue Bestzeit: ${time} s! 30 Gold.`, 5000); snd('quest'); }
      else toast(`Ziel erreicht in ${time} s. Bestzeit: ${S.best} s.`, 4000);
      if (!S.best || time < S.best) S.best = time; save();
    }
  }
}
// Silberblatt-Kräuter
function buildHerbs() {
  const lm = new THREE.MeshBasicMaterial({ color: 0xd8f4ff }), sm = mat(0x4a7a3a);
  HERBPOS.forEach(([x, z], i) => {
    const y = groundAt(x, z); if (y < WATER + .4) return;
    const g = new THREE.Group(); g.position.set(x, y, z); g.userData.dyn = true; outdoor.add(g);
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; const l = bx(.12, .5, .04, lm, Math.sin(a) * .18, .3, Math.cos(a) * .18, g, false); l.rotation.set(Math.cos(a) * .6, a, -Math.sin(a) * .6); }
    bx(.06, .4, .06, sm, 0, .2, 0, g, false);
    const h = { id: 'h' + i, x, z, g }; HERBS.push(h);
    INTER.push({ x, z, r: 2.6, cave: -1, label: () => S.herbs.includes(h.id) ? null : 'Silberblatt pflücken', act: () => { S.herbs.push(h.id); g.visible = false; tone(1200, .2, 'sine', .1); tone(1600, .3, 'sine', .08, .1); toast(`Silberblatt gepflückt (${S.herbs.length})`); if (S.side.kraut === 0 && S.herbs.length === 1) toast('Köchin Martha in Eschenfels kann Silberblatt gebrauchen.'); save(); } });
  });
}
// Reiter, die auf den Straßen patrouillieren
function addRider(name, pts, color, lines) {
  const H = makeQuad('horse', color), M = makeHuman({ cloth: 0x2a2a3a, metal: 0x8c949c, tabard: 0x2456a6, emb: 0xf0e8d0, head: 'knight', helmC: 0xa8b0b8, plume: 0x2456a6, weapon: 'lang', shield: 0x2456a6, semb: 0xf0e8d0, cape: 0x2456a6 });
  scene.add(H.g, M.g);
  const r = { name, H, M, pts, i: 1, dir: 1, x: pts[0][0], z: pts[0][1], yaw: 0, spd: 0, wait: 0 };
  RIDERS.push(r);
  INTER.push({ get x() { return r.x; }, get z() { return r.z; }, r: 3.6, cave: -1, label: () => 'Sprechen: ' + name, act: () => { r.wait = 8; say(name, pick(lines)); } });
}
function updateRiders(dt) {
  for (const r of RIDERS) {
    const d = Math.hypot(PL.x - r.x, PL.z - r.z);
    r.H.g.visible = r.M.g.visible = curCave < 0 && d < 170;
    let sp = 0;
    if (r.wait > 0) { r.wait -= dt; r.yaw += angDiff(r.yaw, Math.atan2(PL.x - r.x, PL.z - r.z)) * Math.min(1, dt * 3); }
    else {
      const [tx0, tz0] = r.pts[r.i], tx = tx0 - r.x, tz = tz0 - r.z, td = Math.hypot(tx, tz);
      if (td < 1.5) { r.i += r.dir; if (r.i < 0 || r.i >= r.pts.length) { r.dir *= -1; r.i += 2 * r.dir; r.wait = 3; } }
      else if (d > 4.5) { sp = 6.5; r.x += tx / td * sp * dt; r.z += tz / td * sp * dt; r.yaw += angDiff(r.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * 3); }
    }
    r.spd = lerp(r.spd, sp, Math.min(1, dt * 3));
    if (!r.H.g.visible) continue;
    const y = groundAt(r.x, r.z);
    r.H.g.position.set(r.x, y, r.z); r.H.g.rotation.y = r.yaw; animQuad(r.H, dt, r.spd / 9, -1);
    r.M.g.position.set(r.x - Math.sin(r.yaw) * .1, y + 1.35 + r.H.body.position.y - 1.65, r.z - Math.cos(r.yaw) * .1); r.M.g.rotation.y = r.yaw;
    animHuman(r.M, dt, 0, -1, false, true);
  }
}
function buildCastleLife() {
  const serf = (cl, sk) => ({ cloth: cl, skirt: sk, head: sk ? 'kerchief' : 'hair', helmC: sk ? 0xe8dcc0 : 0x5a3a20, sleeve: 0xe8dcc0 });
  const guard = { cloth: 0x2a2a3a, metal: 0x8c949c, tabard: 0x2456a6, emb: 0xf0e8d0, head: 'kettle', weapon: 'lang', shield: 0x2456a6, semb: 0xf0e8d0 };
  addNPC('gunther', 'Stallmeister Gunther', -72, 40, -PI / 2, { cloth: 0x6a4a2a, tabard: 0x3a2a1a, head: 'hat', helmC: 0x4a3a2a, beard: 0x7a5a3a }, talkGunther, { path: [[-72, 38], [-72, 46], [-70, 42]] });
  addNPC('ortwin', 'Hauptmann Ortwin', -46, 58, 0, { ...guard, head: 'knight', helmC: 0xa8b0b8, plume: 0xc8372d, cape: 0x2456a6 }, talkOrtwin, { path: [[-46, 58], [-46, 34], [-70, 33], [-64, 60]] });
  addNPC('martha', 'Köchin Martha', -48, 26, -PI / 2, { cloth: 0x8a5a3a, skirt: 0xe8dcc0, head: 'kerchief', helmC: 0xf0f0e8, sleeve: 0xe8dcc0 }, talkMartha, { path: [[-48.5, 26], [-52, 36], [-50, 46], [-52, 36]] });
  addNPC('wolfram', 'Ritter Wolfram', -68, 53, PI, { ...guard, head: 'knight', helmC: 0xb8c0c8, plume: 0xe6b54a, shield: 0x8a1d2a, tabard: 0x8a1d2a }, talkWolfram, { drill: 1 });
  addNPC('anselm', 'Kaplan Anselm', -69, 56, PI / 2, { cloth: 0x2a2a2a, skirt: 0x2a2a2a, head: 'bald', sleeve: 0x2a2a2a, tabard: 0xe8e0d0 }, talkAnselm, { path: [[-69, 56], [-64, 57], [-66, 52]] });
  const ln = ['Lord Konrad hat seit dem Raub kaum geschlafen. Bring ihm die Krone zurück!', 'Stallmeister Gunther sucht immer schnelle Reiter.', 'Hauptmann Ortwin zahlt guten Sold für jeden Straßenräuber.', 'Köchin Martha schimpft, weil ihr das Silberblatt ausgeht.', 'Ritter Wolfram übt jeden Tag an den Puppen. Frag ihn nach einem Kniff!', 'Der Kaplan betet jede Nacht für das goldene Kreuz.'];
  [['berta', 'Magd Berta', serf(0x8a3a3a, 0x5a3a2a), [[-50, 44], [-56, 58], [-64, 46], [-55, 53]]], ['paul', 'Knecht Paul', serf(0x6a5a3a), [[-72, 49], [-49, 54]]],
   ['hugo', 'Wache Hugo', guard, [[-80, 60], [-40, 60]]], ['lene', 'Magd Lene', serf(0x3a5a7a, 0x2a3a4a), [[-47, 40], [-60, 46], [-58, 32]]]].forEach(([id, n, m, path], i) =>
    addNPC(id, n, path[0][0], path[0][1], 0, m, nn => say(nn.name, ln[(i + Math.floor(TIME / 15)) % ln.length]), { path }));
  const rl = ['Die Straße ist ruhig – dank Rittern wie dir.', 'Reite mit uns! Gunther im Stall weiß, wie man Falbe schneller macht.', 'Wir halten die Straßen frei von Gesindel. Ortwin sucht noch Helfer.', 'Halt dich vom Norden fern, dort stehen Rabensteins Wachen.'];
  addRider('Reiter Dietrich', [[-60, 72], [-20, 86], [20, 104], [30, 106]], 0x5a3a22, rl);
  addRider('Reiterin Adelheid', [[-60, 72], [-62, 0], [-55, -80], [-50, -128]], 0xd8d0c0, rl);
  buildRide(); buildHerbs();
}
function talkGunther(n) {
  const st = S.side.ritt;
  if (st === 0) say(n.name, 'Ich bin Gunther, Stallmeister von Eschenfels. Falbe ist ein gutes Pferd – aber ist sie auch schnell? Reite den Botenweg vom Burgtor über Lindental bis zur Nordstraße: sieben Wegmarken in ' + RIDE.lim + ' Sekunden. Schaffst du es, bekommt Falbe neue Hufeisen – und du 80 Gold.', [{ t: 'Ich reite!', f: () => { acceptSQ('ritt'); startRide(); } }, { t: 'Später.', f: null }]);
  else if (RIDE.on) say(n.name, 'Worauf wartest du? Die Wegmarken leuchten – reite, reite!');
  else if (st === 1) say(n.name, 'Das war knapp daneben. Noch ein Versuch? Galoppiere mit Shift, aber lass Falbe zwischendurch verschnaufen.', [{ t: 'Neuer Versuch', f: startRide }, { t: 'Später.', f: null }]);
  else say(n.name, `Falbe läuft wie der Wind! Deine Bestzeit: ${S.best} s. Für jede neue Bestzeit gibt es 30 Gold.`, [{ t: 'Ritt starten', f: startRide }, { t: 'Danke, Gunther.', f: null }]);
}
function talkOrtwin(n) {
  const st = S.side.band;
  if (st === 0) say(n.name, 'Hauptmann Ortwin, Wache von Eschenfels. Räuber lauern unseren Händlern auf – an der Straße nach Lindental, im Dunkelwald und in der Schmugglergrotte. Besiege sechs von ihnen, dann ist dir der Sold sicher.', [{ t: 'Ich räume die Straßen auf.', f: () => acceptSQ('band') }, { t: 'Nicht jetzt.', f: null }]);
  else if (st === 1 && S.sq.band < 6) say(n.name, `Noch ${6 - S.sq.band} Räuber. Wer an der Straße lauert, ist meist nicht allein.`);
  else if (st === 1) say(n.name, 'Sechs Räuber weniger! Die Händler danken es dir. Hier ist dein Sold: 70 Gold und drei Heiltränke.' + (S.weap.includes('lang') ? '' : ' Und nimm dieses Langschwert aus der Waffenkammer.'), [{ t: 'Danke, Hauptmann.', f: () => { addGold(70); S.pot += 3; gainItem('w', 'lang'); finishSQ('band'); } }]);
  else say(n.name, pick(['Die Straßen sind sicherer seit du da bist.', 'Wenn du Wachdienst suchst, Hugo patrouilliert den Hof.']));
}
function talkMartha(n) {
  const st = S.side.kraut, have = S.herbs.length;
  if (st === 0) say(n.name, 'Ach, ein hungriger Ritter? Später! Die Vorräte sind knapp, und der Lord hustet. Silberblatt hilft – es wächst an Waldrändern und am Wasser und schimmert silbern. Bring mir fünf Blätter, dann braue ich dir Heiltränke.' + (have ? ` Oh, du hast ja schon ${have}!` : ''), [{ t: 'Ich suche Silberblatt.', f: () => acceptSQ('kraut') }, { t: 'Später.', f: null }]);
  else if (st === 1 && have < 5) say(n.name, `Noch ${5 - have} Blätter, mein Lieber. Folge dem hellen Zeichen auf deinem Kompass.`);
  else if (st === 1) say(n.name, 'Wunderbar frisch! Hier, vier Heiltränke – und 20 Gold vom Lord für deine Mühe.', [{ t: 'Danke, Martha!', f: () => { S.pot += 4; addGold(20); finishSQ('kraut'); } }]);
  else say(n.name, pick(['Heute gibt es Eintopf mit Silberblatt. Der Lord hustet schon weniger!', 'Wenn du noch Silberblatt findest, bring es ruhig vorbei.']));
}
function talkWolfram(n) {
  const st = S.side.ueb;
  if (st === 0) say(n.name, 'Ein Ritter, der nicht übt, ist bald ein toter Ritter. Schlag zwölfmal auf die Übungspuppen hier im Hof – mit Wucht! Dann zeige ich dir einen Kniff.', [{ t: 'Ich übe.', f: () => { S.sq.dummy = 0; acceptSQ('ueb'); } }, { t: 'Später.', f: null }]);
  else if (st === 1 && S.sq.dummy < 12) say(n.name, `${S.sq.dummy} von 12 Treffern. Weiter, nicht träumen!`);
  else if (st === 1) say(n.name, 'Gute Schläge! Hier der Kniff: Dreh die Hüfte mit – deine Hiebe treffen jetzt härter (+3 Schaden). Und vergiss nicht: Mit dem Schild fängst du fast jeden Hieb ab.', [{ t: 'Danke, Herr Wolfram.', f: () => { S.bonus = (S.bonus || 0) + 3; gainXP(60); finishSQ('ueb'); } }]);
  else say(n.name, pick(['Ein Schlag aus dem Galopp trifft weiter als zu Fuß.', 'Blocke, wenn der Gegner ausholt, und schlag zurück, wenn er sich verausgabt hat.']));
}
function talkAnselm(n) {
  const st = S.side.reli;
  if (st === 0) say(n.name, 'Friede sei mit dir. Rabensteins Männer haben auch das goldene Kreuz unserer Kapelle geraubt. Es soll in seiner Burg liegen, in einer Truhe vor dem Bergfried. Bringst du es zurück, sollst du gesegnet sein.' + (S.flags.kreuz ? ' … Aber du trägst es ja bei dir!' : ''), [{ t: 'Ich bringe es zurück.', f: () => acceptSQ('reli') }, { t: 'Später, Vater.', f: null }]);
  else if (st === 1 && !S.flags.kreuz) say(n.name, 'Das Kreuz liegt hinter Rabensteins Tor. Möge Gott dir den Weg öffnen.');
  else if (st === 1) say(n.name, 'Das Kreuz! Endlich wieder an seinem Platz. Empfange den Segen der Kapelle: Deine Lebenskraft wächst. Und nimm 120 Gold aus dem Opferstock.', [{ t: 'Amen.', f: () => { S.maxhp += 20; S.hp = S.maxhp; addGold(120); finishSQ('reli'); } }]);
  else say(n.name, 'Gott segne dich, Ritter. Die Kapelle steht dir immer offen.');
}

// ================= Aktionen =================
function openChest(c) {
  if (c.open) return; c.open = true; if (!S.opened.includes(c.id)) S.opened.push(c.id);
  snd('chest'); const got = [];
  if (c.fix === 'karte') { S.flags.map = true; got.push('die alte Bergmannskarte'); }
  else if (c.fix === 'kreuz') { S.flags.kreuz = true; got.push('das goldene Kreuz der Kapelle von Eschenfels'); }
  else {
    const g = c.tier === 1 ? 10 + Math.floor(rnd() * 35) : 30 + Math.floor(rnd() * 70); S.gold += g; got.push(g + ' Gold');
    if (rnd() < .55) { S.pot++; got.push('einen Heiltrank'); }
    if (WEAP[c.fix]) { gainItem('w', c.fix); got.push(WEAP[c.fix].n); }
    else if (ARM[c.fix]) { gainItem('a', c.fix); got.push(ARM[c.fix].n); }
    else if (TRE[c.fix]) { S.tre[c.fix] = (S.tre[c.fix] || 0) + 1; got.push(TRE[c.fix].n); }
    if (rnd() < (c.tier === 1 ? .45 : .8)) { const k = pick(c.cave === 1 ? ['krist', 'saphir', 'krist', 'rubin'] : ['kelch', 'gkette', 'rubin', 'saphir', 'ring']); S.tre[k] = (S.tre[k] || 0) + 1; got.push(TRE[k].n); }
  }
  toast('Gefunden: ' + got.join(', '), 4200);
  if (c.fix === 'karte' && S.stage < 3) toast('Die Karte zeigt ein Lager im Dunkelwald. Lord Konrad sollte sie sehen.', 5000);
  checkQuest(); save();
}
function mineOre(o) {
  if (S.ore.includes(o.id)) return; S.ore.push(o.id); snd('block'); noise(.2, .4, 600, .1);
  o.m.scale.setScalar(.5); toast(`Eisenerz abgebaut (${S.ore.length})`);
  if (S.side.erz === 0) toast('Schmied Hartmut in Lindental kann damit sicher etwas anfangen.');
  save();
}
function openGate() {
  if (S.gate) return;
  if (!S.flags.key) { toast('Das Fallgatter rührt sich nicht. Du brauchst den Torschlüssel.'); return; }
  S.gate = true; snd('gate'); toast('Das Fallgatter von Rabenstein hebt sich!'); portcullis.userData.col.off = true; save();
}
function usePotion() {
  if (S.pot <= 0) { toast('Keine Heiltränke mehr'); return; }
  if (S.hp >= S.maxhp) { toast('Du bist bereits gesund'); return; }
  S.pot--; S.hp = Math.min(S.maxhp, S.hp + 50); snd('drink'); floatText(PL.x, PL.y + 2.4, PL.z, '+50', 'gold');
}
function mount() {
  if (curCave >= 0 || S.mounted) return;
  if (Math.hypot(horse.x - PL.x, horse.z - PL.z) > 4) return;
  S.mounted = true; PL.x = horse.x; PL.z = horse.z; PL.yaw = horse.yaw; toast('Du sitzt auf. E zum Absitzen, Shift zum Galoppieren.');
}
function dismount() {
  if (!S.mounted) return; S.mounted = false;
  const rx = Math.cos(PL.yaw), rz = -Math.sin(PL.yaw); horse.x = PL.x; horse.z = PL.z; horse.yaw = PL.yaw;
  PL.x += rx * 1.6; PL.z += rz * 1.6; resolve(PL, .45);
}
function whistle() {
  if (curCave >= 0) { toast('In der Höhle hört dich dein Pferd nicht.'); return; }
  if (S.mounted) return;
  tone(1800, .15, 'sine', .15, 0, 2400); tone(1600, .3, 'sine', .15, .2, 2600);
  const a = camYaw + PI * .7; let x = PL.x + Math.sin(a) * 4, z = PL.z + Math.cos(a) * 4;
  const p = { x, z }; resolve(p, 1); horse.x = p.x; horse.z = p.z; horse.yaw = Math.atan2(PL.x - p.x, PL.z - p.z);
  toast('Falbe kommt angetrabt.');
}
function fade(fn) { const f = $('fade'); f.style.opacity = 1; setTimeout(() => { fn(); f.style.opacity = 0; }, 380); }
function enterCave(i) {
  if (S.mounted) dismount();
  fade(() => { const cv = CAVES[i]; const p = cv.exit; PL.x = p.x + CC; PL.z = p.z; for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (caveCell(cv, p.x + dx * CC, p.z + dz * CC) !== '#') { PL.x = p.x + dx * CC; PL.z = p.z + dz * CC; camYaw = Math.atan2(-dx, -dz); break; } PL.y = 0; setCave(i); showLoc(cv.name, ''); });
}
function leaveCave() {
  const cv = CAVES[curCave];
  fade(() => { PL.x = cv.out.x; PL.z = cv.out.z; PL.y = groundAt(PL.x, PL.z); camYaw = cv.ent.yaw + PI; setCave(-1); });
}
function setCave(i) {
  curCave = i; S.cave = i;
  outdoor.visible = i < 0; CAVES.forEach((cv, k) => cv.g.visible = k === i);
  if (i >= 0) CAVES[i].lights.slice(0, 3).forEach((l, k) => caveLights[k].position.set(l.x, 3.5, l.z));
  caveLights.forEach((l, k) => l.intensity = i >= 0 && CAVES[i].lights[k] ? 1.4 : 0);
  sun.castShadow = i < 0 && S.shadows;
  camera.far = i < 0 ? 320 : 90; camera.updateProjectionMatrix();
}

// ================= Kampf =================
function playerDmg() { return WEAP[S.w].d + (S.lvl - 1) * 2 + (S.bonus || 0); }
function playerHit() {
  const fx = Math.sin(PL.yaw), fz = Math.cos(PL.yaw), range = (S.mounted ? 3.6 : 2.7) + (WEAP[S.w].len > 1.1 ? .3 : 0);
  let any = false;
  for (const e of ENEMIES) {
    if (e.dead || e.cave !== curCave) continue;
    const dx = e.x - PL.x, dz = e.z - PL.z, d = Math.hypot(dx, dz);
    if (d > range + e.D.rad || Math.abs(e.y - PL.y) > 3) continue;
    if (d > .3 && (dx * fx + dz * fz) / d < .2) continue;
    let dmg = playerDmg() * (.85 + rnd() * .3); const crit = rnd() < .12; if (crit) dmg *= 1.8; dmg = Math.round(dmg);
    e.hp -= dmg; any = true; e.st = 'chase';
    const kb = e.D.boss ? 2 : 6; e.kx = dx / (d || 1) * kb; e.kz = dz / (d || 1) * kb;
    if (!e.D.boss && e.atk >= 0 && e.atk < .45) { e.atk = -1; e.cd = .6; }
    floatText(e.x, e.y + 2.2 * (e.P.root.scale.x || 1), e.z, dmg, crit ? 'crit' : '');
    sparks(e.x, e.y + 1.2, e.z, crit ? 14 : 8, 0xffe0a0);
    if (e.hp <= 0) killEnemy(e);
  }
  if (curCave < 0) for (const d of DUMMIES) {
    const dx = d.x - PL.x, dz = d.z - PL.z, dd = Math.hypot(dx, dz);
    if (dd > range + .4 || (dx * fx + dz * fz) / (dd || 1) < .2) continue;
    any = true; d.w = 1; sparks(d.x, PL.y + 1.5, d.z, 6, 0xd8c090);
    if (S.side.ueb === 1 && S.sq.dummy < 12) { S.sq.dummy++; floatText(d.x, PL.y + 2.4, d.z, S.sq.dummy + '/12', 'gold'); }
  }
  if (any) snd('hit');
}
function killEnemy(e) {
  e.dead = true; e.dt = 0; e.atk = -1; S.kills++;
  if (e.uid && !S.dead.includes(e.uid)) S.dead.push(e.uid);
  const g = e.D.g[0] + Math.floor(rnd() * (e.D.g[1] - e.D.g[0] + 1));
  if (g > 0) { S.gold += g; floatText(e.x, e.y + 1.5, e.z, '+' + g + ' Gold', 'gold'); snd('coin'); }
  gainXP(e.D.xp);
  if ((e.t === 'bandit' || e.t === 'grimbart') && S.side.band === 1 && S.sq.band < 6) { S.sq.band++; toast(`Straßenräuber: ${S.sq.band}/6`, 1800); }
  if (e.t === 'wolf' && S.stage === 1) { S.wolf++; toast(`Wölfe: ${Math.min(S.wolf, 5)}/5`, 1800); }
  if (e.uid === 'grimbart') { S.flags.key = true; toast('Grimbart ist besiegt! Du nimmst ihm den Torschlüssel von Rabenstein ab.', 5000); }
  if (e.uid === 'knochen') { if (S.side.ruin === 1) S.side.ruin = 2; toast('Der Knochenritter zerfällt zu Staub. Seine Seele ist frei.', 4500); }
  if (e.uid === 'baron') { S.flags.crown = true; toast('Der Baron fällt! Du nimmst die Krone von Eschenfels an dich.', 5000); }
  if (e.uid === 'troll') { S.tre.rubin = (S.tre.rubin || 0) + 2; toast('Der Troll ist besiegt. In seinem Beutel: zwei Rubine!', 4500); }
  checkQuest(); save();
}
function gainXP(n) {
  S.xp += n; let need = xpNeed();
  while (S.xp >= need) { S.xp -= need; S.lvl++; S.maxhp += 15; S.hp = S.maxhp; snd('level'); toast(`Stufe ${S.lvl} erreicht! Mehr Leben und Schaden.`); need = xpNeed(); }
}
const xpNeed = () => 80 + S.lvl * 60;
function hurtPlayer(dmg, e) {
  if (PL.dead) return;
  const dx = e.x - PL.x, dz = e.z - PL.z, d = Math.hypot(dx, dz) || 1, facing = (dx * Math.sin(PL.yaw) + dz * Math.cos(PL.yaw)) / d;
  if (IN.block && !S.mounted && facing > .2 && PL.st > 0) { PL.st = Math.max(0, PL.st - dmg * 1.3); dmg *= .15; snd('block'); sparks(PL.x + dx / d * .7, PL.y + 1.4, PL.z + dz / d * .7, 8, 0xbfe0ff); floatText(PL.x, PL.y + 2.3, PL.z, 'Geblockt', 'blk'); }
  else { dmg *= 1 - ARM[S.a].r; snd('hurt'); $('hurt').style.opacity = 1; setTimeout(() => $('hurt').style.opacity = 0, 150); PL.vx -= dx / d * 5; PL.vz -= dz / d * 5; }
  dmg = Math.round(dmg); if (dmg > 0) floatText(PL.x, PL.y + 2, PL.z, '-' + dmg, 'me');
  S.hp -= dmg; PL.combat = 0;
  if (S.hp <= 0) die();
}
function die() {
  S.hp = 0; PL.dead = true; snd('die'); if (S.mounted) dismount();
  setTimeout(() => { $('dead').classList.remove('hide'); mode = 'ui'; releaseLock(); }, 1400);
}
function revive() {
  $('dead').classList.add('hide');
  fade(() => {
    S.gold = Math.floor(S.gold * .9); S.hp = S.maxhp; PL.st = 100; PL.dead = false; setCave(-1);
    PL.x = -60; PL.z = 48; PL.y = groundAt(-60, 48); camYaw = 0; PL.P.g.rotation.set(0, 0, 0);
    ENEMIES.forEach(e => { if (!e.dead) { e.hp = e.D.hp; e.st = 'idle'; e.x = e.hx; e.z = e.hz; e.atk = -1; } });
    mode = 'play'; save();
  });
}
const SPARK = [];
const sparkGeo = new THREE.BoxGeometry(.08, .08, .08);
function sparks(x, y, z, n, c) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); scene.add(m);
    SPARK.push({ m, vx: (rnd() - .5) * 8, vy: rnd() * 6, vz: (rnd() - .5) * 8, life: .4 + rnd() * .3 });
  }
}

// ================= Spieler =================
function setPlayerModel() {
  const old = PL.P; if (old) scene.remove(old.g);
  const A = ARM[S.a];
  PL.P = makeHuman({ cloth: A.c, metal: S.a === 'kette' || S.a === 'platte' ? A.c : undefined, tabard: 0x2456a6, emb: 0xf0e8d0, head: A.helm ? 'knight' : S.a === 'kette' ? 'kettle' : 'hair', helmC: A.helm ? 0xb8c0c8 : S.a === 'kette' ? 0x8c949c : 0x5a3a1e, plume: 0x2456a6, weapon: S.w, shield: 0x2456a6, semb: 0xf0e8d0, cape: S.title !== 'Knappe' ? 0x2456a6 : undefined, legs: S.a === 'platte' ? 0xa8b0b8 : 0x4a3a2a });
  scene.add(PL.P.g);
}
const IN = { atk: false, block: false, jump: false, sprint: false, pot: false, use: false, jx: 0, jy: 0, cx: 0, cy: 0, run: false };
const K = {};
function updatePlayer(dt) {
  if (PL.dead) { PL.P.g.rotation.x = lerp(PL.P.g.rotation.x, -PI / 2, dt * 3); return; }
  let mx = 0, mz = 0;
  if (K.KeyW || K.ArrowUp) mz += 1; if (K.KeyS || K.ArrowDown) mz -= 1; if (K.KeyA) mx -= 1; if (K.KeyD) mx += 1;
  if (K.ArrowLeft) camYaw += dt * 2.2; if (K.ArrowRight) camYaw -= dt * 2.2;
  mx += IN.jx; mz += IN.jy;
  camYaw -= IN.cx * dt * 2.6; camPitch = clamp(camPitch + IN.cy * dt * 1.8, -.35, 1.2);
  const len = Math.hypot(mx, mz); if (len > 1) { mx /= len; mz /= len; }
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  const dx = fx * mz + rx * mx, dz = fz * mz + rz * mx, mag = Math.min(1, Math.hypot(dx, dz));
  const M = S.mounted, blocking = IN.block && !M && !PL.swim;
  const sprint = (IN.sprint || IN.run) && mag > .1 && PL.st > 1;
  const hl = S.horseLvl || 0; let sp = M ? (sprint ? 24 + hl * 5 : 13 + hl * 2) : (sprint ? 9.5 : 5.8);
  if (blocking) sp = 2.4; if (PL.atk >= 0 && !M) sp *= .35; if (PL.swim) sp = M ? 7 : 3.4;
  if (sprint) PL.st -= dt * (M ? 7 - hl * 3 : 17);
  else if (!blocking) PL.st = Math.min(100, PL.st + dt * (PL.atk >= 0 ? 6 : 24));
  PL.st = Math.max(0, PL.st);
  const acc = Math.min(1, dt * (M ? 3.5 : 10));
  PL.vx += (dx * sp - PL.vx) * acc; PL.vz += (dz * sp - PL.vz) * acc;
  PL.x += PL.vx * dt; PL.z += PL.vz * dt;
  resolve(PL, M ? 1.0 : .45);
  if (curCave < 0) { PL.x = clamp(PL.x, -305, 305); PL.z = clamp(PL.z, -305, 305); }
  const spd = Math.hypot(PL.vx, PL.vz);
  if (spd > .6 && PL.atk < 0) PL.yaw += angDiff(PL.yaw, Math.atan2(PL.vx, PL.vz)) * Math.min(1, dt * (M ? 5 : 12));
  const gy = groundAt(PL.x, PL.z);
  PL.swim = curCave < 0 && gy < WATER - 1.2;
  if (PL.swim) { PL.y = lerp(PL.y, WATER - (M ? .9 : 1.25), Math.min(1, dt * 6)); PL.vy = 0; PL.ground = true; IN.jump = false; }
  else {
    if (IN.jump && PL.ground) { PL.vy = M ? 9 : 8.5; PL.ground = false; }
    IN.jump = false;
    PL.vy -= 26 * dt; PL.y += PL.vy * dt;
    if (PL.y <= gy || (PL.ground && PL.y - gy < .8 && PL.vy <= 0)) { PL.y = gy; PL.vy = 0; PL.ground = true; } else PL.ground = false;
  }
  if (IN.atk) {
    IN.atk = false;
    if (PL.atk < 0 && PL.st >= 8 && !PL.swim) {
      PL.atk = 0; PL.hit = false; PL.st -= 8; snd('swing');
      let best = null, bd = 5;
      for (const e of ENEMIES) { if (e.dead || e.cave !== curCave) continue; const d = Math.hypot(e.x - PL.x, e.z - PL.z); if (d < bd) { const a = Math.abs(angDiff(PL.yaw, Math.atan2(e.x - PL.x, e.z - PL.z))); if (a < 1.6) { bd = d; best = e; } } }
      if (best) PL.yaw = Math.atan2(best.x - PL.x, best.z - PL.z);
    }
  }
  if (PL.atk >= 0) { PL.atk += dt / .5; if (!PL.hit && PL.atk >= .5) { PL.hit = true; playerHit(); } if (PL.atk >= 1) PL.atk = -1; }
  if (IN.pot) { IN.pot = false; usePotion(); }
  PL.combat += dt; if (PL.combat > 7 && S.hp < S.maxhp) S.hp = Math.min(S.maxhp, S.hp + dt * 1.5);
  // Modell
  const g = PL.P.g;
  if (M) {
    horse.x = PL.x; horse.z = PL.z; horse.yaw = PL.yaw; horse.y = PL.y; horse.spd = spd;
    g.position.set(PL.x - Math.sin(PL.yaw) * .1, PL.y + 1.35 + horse.P.body.position.y - 1.65, PL.z - Math.cos(PL.yaw) * .1);
  } else g.position.set(PL.x, PL.y + (PL.swim ? 0 : 0), PL.z);
  g.rotation.y = PL.yaw;
  animHuman(PL.P, dt, M ? 0 : spd / 5.8, PL.atk, blocking, M);
  if (M && spd > 3) { const st = Math.floor(horse.P.ph / PI); if (st !== horse.step) { horse.step = st; noise(.06, .22 + Math.min(.2, spd / 100), 160); } }
  const fov = 62 + (M ? clamp((spd - 12) / 14, 0, 1) * 10 : 0);
  if (Math.abs(camera.fov - fov) > .05) { camera.fov = lerp(camera.fov, fov, Math.min(1, dt * 3)); camera.updateProjectionMatrix(); }
  updateRide(dt);
}
function updateHorse(dt) {
  if (!S.mounted) {
    horse.y = groundAt(horse.x, horse.z); horse.spd *= .9;
    if (horse.y < WATER - 1) horse.y = WATER - .9;
  }
  const g = horse.P.g; g.position.set(horse.x, horse.y, horse.z); g.rotation.y = horse.yaw;
  g.visible = curCave < 0;
  animQuad(horse.P, dt, horse.spd / 9, -1);
}
function updateCamera(dt) {
  const M = S.mounted, hy = PL.y + (M ? 3.0 : 1.75);
  const want = curCave >= 0 ? 4.6 : M ? 8.5 : 6.2;
  camDist = lerp(camDist, want, Math.min(1, dt * 3));
  const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
  let d = camDist;
  for (let t = .6; t <= camDist; t += .3) {
    const x = PL.x + Math.sin(camYaw) * cp * t, y = hy + sp * t, z = PL.z + Math.cos(camYaw) * cp * t;
    if (blockedAt(x, y, z) || y < groundAt(x, z) + .35 || (curCave >= 0 && y > 7.4)) { d = Math.max(.6, t - .35); break; }
  }
  const x = PL.x + Math.sin(camYaw) * cp * d, z = PL.z + Math.cos(camYaw) * cp * d;
  let y = hy + sp * d; y = Math.max(y, groundAt(x, z) + .35);
  camera.position.set(x, y, z);
  camera.lookAt(PL.x, hy - .1, PL.z);
}

// ================= Gegner, NPCs, Tiere =================
function updateEnemies(dt) {
  const act = [];
  for (const e of ENEMIES) {
    const g = e.P.g;
    if (e.dead) {
      e.dt += dt;
      if (e.dt < 3) { if (e.P.kind === 'h') g.rotation.x = lerp(g.rotation.x, -PI / 2, Math.min(1, dt * 6)); else g.rotation.z = lerp(g.rotation.z, PI / 2, Math.min(1, dt * 6)); }
      else if (e.dt < 5) g.position.y -= dt * .6;
      else g.visible = false;
      if (!e.uid && e.dt > 200 && Math.hypot(PL.x - e.hx, PL.z - e.hz) > 60) { e.dead = false; e.hp = e.D.hp; e.x = e.hx; e.z = e.hz; e.st = 'idle'; g.visible = true; g.rotation.set(0, 0, 0); }
      continue;
    }
    const dpx = PL.x - e.x, dpz = PL.z - e.z, dp = Math.hypot(dpx, dpz);
    g.visible = e.cave === curCave && dp < 160;
    if (e.cave !== curCave || dp > 95) continue;
    act.push(e);
    const D = e.D; e.cd -= dt;
    const dh = Math.hypot(e.x - e.hx, e.z - e.hz);
    let mvx = 0, mvz = 0, sp = 0;
    const visible = !PL.dead && Math.abs(PL.y - e.y) < 10;
    if (PL.dead && e.st === 'chase') e.st = 'home';
    if (e.st === 'idle') {
      e.wt -= dt; if (e.wt < 0) { e.wt = 2 + rnd() * 5; const a = rnd() * TAU, r = rnd() * e.wr; e.tx = e.hx + Math.cos(a) * r; e.tz = e.hz + Math.sin(a) * r; }
      const tx = e.tx - e.x, tz = e.tz - e.z, td = Math.hypot(tx, tz);
      if (td > .6) { mvx = tx / td; mvz = tz / td; sp = D.spd * .28; }
      if (visible && dp < D.ag * (IN.sprint || S.mounted ? 1.2 : 1)) { e.st = 'chase'; for (const o of ENEMIES) if (!o.dead && o !== e && o.st === 'idle' && Math.hypot(o.x - e.x, o.z - e.z) < 14) o.st = 'chase'; }
    } else if (e.st === 'chase') {
      if (dh > 55 || dp > D.ag * 2.4 || !visible) e.st = 'home';
      else if (dp > D.rng * .8 && e.atk < 0) { mvx = dpx / dp; mvz = dpz / dp; sp = D.spd; }
      else if (e.cd <= 0 && e.atk < 0) { e.atk = 0; e.hd = false; }
    } else {
      const tx = e.hx - e.x, tz = e.hz - e.z, td = Math.hypot(tx, tz);
      if (td > 1) { mvx = tx / td; mvz = tz / td; sp = D.spd; }
      e.hp = Math.min(D.hp, e.hp + dt * 25);
      if (td < 2) e.st = 'idle'; if (visible && dp < D.ag * .6 && dh < 35) e.st = 'chase';
    }
    if (e.atk >= 0) {
      sp = 0; e.atk += dt / D.dur;
      if (!e.hd && e.atk >= .55) { e.hd = true; const f = (dpx * Math.sin(e.yaw) + dpz * Math.cos(e.yaw)) / (dp || 1); if (dp < D.rng + .7 + (S.mounted ? .6 : 0) && f > .25) hurtPlayer(D.dmg * (.85 + rnd() * .3), e); }
      if (e.atk >= 1) { e.atk = -1; e.cd = .5 + rnd() * (D.boss ? .7 : 1.3); }
    }
    if (e.st === 'chase' || e.atk >= 0) e.yaw += angDiff(e.yaw, Math.atan2(dpx, dpz)) * Math.min(1, dt * 8);
    else if (sp > 0) e.yaw += angDiff(e.yaw, Math.atan2(mvx, mvz)) * Math.min(1, dt * 5);
    const a = Math.min(1, dt * 8); e.vx += (mvx * sp - e.vx) * a; e.vz += (mvz * sp - e.vz) * a;
    const ox = e.x, oz = e.z;
    e.x += (e.vx + e.kx) * dt; e.z += (e.vz + e.kz) * dt; e.kx *= .85; e.kz *= .85;
    resolve(e, D.rad);
    if (e.cave < 0 && groundAt(e.x, e.z) < WATER - .8) { e.x = ox; e.z = oz; }
    e.y = groundAt(e.x, e.z);
    g.position.set(e.x, e.y, e.z); g.rotation.y = e.yaw;
    const mv = Math.hypot(e.vx, e.vz) / 5;
    if (e.P.kind === 'h') animHuman(e.P, dt, mv, e.atk >= 0 ? e.atk : -1, false, false); else animQuad(e.P, dt, mv, e.atk);
  }
  for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) {
    const a = act[i], b = act[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = a.D.rad + b.D.rad + .2;
    if (d < m && d > 1e-4) { const p = (m - d) / 2 / d; a.x -= dx * p; a.z -= dz * p; b.x += dx * p; b.z += dz * p; }
  }
  // Abstand zum Spieler
  for (const e of act) { const dx = e.x - PL.x, dz = e.z - PL.z, d = Math.hypot(dx, dz), m = e.D.rad + (S.mounted ? 1 : .45); if (d < m && d > 1e-4) { e.x = PL.x + dx / d * m; e.z = PL.z + dz / d * m; } }
  return act;
}
function updateNPCs(dt) {
  for (const n of NPCLIST) {
    const d = Math.hypot(PL.x - n.x, PL.z - n.z), g = n.P.g;
    g.visible = curCave < 0 && d < 170;
    if (curCave >= 0 || d > 110) continue;
    let sp = 0;
    if (d < 5 || n.talking) n.yaw += angDiff(n.yaw, Math.atan2(PL.x - n.x, PL.z - n.z)) * Math.min(1, dt * 4);
    else if (n.path) {
      if (n.wt > 0) n.wt -= dt;
      else {
        const [tx0, tz0] = n.path[n.pi], tx = tx0 - n.x, tz = tz0 - n.z, td = Math.hypot(tx, tz);
        if (td < .6) { n.pi = (n.pi + 1) % n.path.length; n.wt = 2 + rnd() * 5; }
        else { sp = n.spd || 1.5; n.x += tx / td * sp * dt; n.z += tz / td * sp * dt; n.yaw += angDiff(n.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * 4); }
      }
    } else if (n.wander) {
      n.wt -= dt;
      if (n.wt < 0) { n.wt = 4 + rnd() * 8; const L = LOC.dorf, a = rnd() * TAU, r = 6 + rnd() * n.wander; n.tx = L.x + Math.cos(a) * r; n.tz = L.z + Math.sin(a) * r; }
      const tx = n.tx - n.x, tz = n.tz - n.z, td = Math.hypot(tx, tz);
      if (td > .8) { sp = 1.6; n.x += tx / td * sp * dt; n.z += tz / td * sp * dt; n.yaw += angDiff(n.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * 4); resolve(n, .4); }
    } else n.yaw += angDiff(n.yaw, n.home) * Math.min(1, dt);
    n.y = groundAt(n.x, n.z);
    g.position.set(n.x, n.y, n.z); g.rotation.y = n.yaw;
    if (n.drill && d >= 5 && !n.talking) { n.yaw += angDiff(n.yaw, n.home) * Math.min(1, dt * 4); n.at -= dt; if (n.at < 0 && n.atk < 0) { n.atk = 0; n.at = 1 + rnd() * 1.5; } }
    if (n.atk >= 0) { n.atk += dt / .55; if (n.atk >= .5 && !n.hitd) { n.hitd = true; const dm = DUMMIES[0]; if (dm && Math.hypot(dm.x - n.x, dm.z - n.z) < 4) { dm.w = .7; if (d < 40) noise(.08, .15, 500); } } if (n.atk >= 1) { n.atk = -1; n.hitd = false; } }
    animHuman(n.P, dt, sp / 5, n.atk, false, false);
    n.mk.rotation.y += dt * 2; n.mk.position.y = 2.75 + Math.sin(TIME * 3) * .12;
  }
  updateRiders(dt);
  for (const s of SHEEP) {
    s.wt -= dt; if (s.wt < 0) { s.wt = 3 + rnd() * 6; s.tx = -165 + rnd() * 14; s.tz = 148 + rnd() * 10; }
    const tx = s.tx - s.x, tz = s.tz - s.z, td = Math.hypot(tx, tz); let sp = 0;
    if (td > .5) { sp = .9; s.x += tx / td * sp * dt; s.z += tz / td * sp * dt; s.yaw += angDiff(s.yaw, Math.atan2(tx, tz)) * Math.min(1, dt * 3); }
    s.P.g.position.set(s.x, groundAt(s.x, s.z), s.z); s.P.g.rotation.y = s.yaw; s.P.g.visible = curCave < 0;
    animQuad(s.P, dt, sp, -1);
  }
}

// ================= Welt-Animation, Tageszeit =================
const cDay = new THREE.Color(0x9cc8ef), cDusk = new THREE.Color(0xe9a070), cNight = new THREE.Color(0x0d1630), cCave = new THREE.Color(0x07080b), skyC = new THREE.Color();
let night = 0, lodT = 0;
function updateWorld(dt) {
  if (mode === 'play') S.time = (S.time + dt / 30) % 24;
  const a = (S.time - 6) / 12 * PI, sh = Math.sin(a);
  if (sh > .3) skyC.copy(cDay); else if (sh > 0) skyC.copy(cDusk).lerp(cDay, sh / .3); else if (sh > -.22) skyC.copy(cNight).lerp(cDusk, (sh + .22) / .22); else skyC.copy(cNight);
  night = clamp(-sh * 4 + .2, 0, 1);
  const cx = PL.x, cz = PL.z;
  if (curCave >= 0) {
    scene.background.copy(cCave); scene.fog.color.copy(cCave); scene.fog.near = 4; scene.fog.far = 48;
    hemi.intensity = .5; hemi.color.setHex(0x9aa8c8); hemi.groundColor.setHex(0x4a3c30); sun.intensity = 0; torch.intensity = 1.7; torch.distance = 30; stars.visible = sunDisc.visible = moonDisc.visible = false;
  } else {
    scene.background.copy(skyC); scene.fog.color.copy(skyC); scene.fog.near = 70; scene.fog.far = lerp(290, 190, night);
    stars.visible = sunDisc.visible = moonDisc.visible = true; hemi.color.setHex(0xd6ecff); hemi.groundColor.setHex(0x5a5a32);
    const day = sh > -.05;
    const sx = Math.cos(a), sy = Math.sin(a);
    const lx = day ? sx : -sx, ly = day ? Math.max(sy, .12) : Math.max(-sy, .2);
    sun.position.set(cx + lx * 110, ly * 140, cz + 50); sun.target.position.set(cx, 0, cz);
    sun.intensity = day ? .25 + .75 * clamp(sh * 2.5, 0, 1) : .28;
    sun.color.setHex(day ? (sh < .25 ? 0xffc890 : 0xfff0d0) : 0x9ab0e0);
    hemi.intensity = .3 + .5 * clamp(sh * 2 + .3, 0, 1);
    sunDisc.position.set(camera.position.x + sx * 340, sy * 340, camera.position.z + 150); sunDisc.lookAt(camera.position);
    moonDisc.position.set(camera.position.x - sx * 340, -sy * 340, camera.position.z + 150); moonDisc.lookAt(camera.position);
    stars.position.set(camera.position.x, 0, camera.position.z); stars.material.opacity = clamp(-sh * 3, 0, 1);
    torch.intensity = night * 1.1; torch.distance = 22;
  }
  torch.position.set(PL.x, PL.y + 3.2, PL.z);
  winMat.emissive.setRGB(night * .9, night * .6, night * .25);
  for (const f of FLAMES) { if (!f.parent.visible && f.parent !== outdoor) continue; const k = 1 + Math.sin(TIME * 13 + f.userData.ph) * .12 + Math.sin(TIME * 7.3 + f.userData.ph) * .08; f.scale.set(k, 1 + (k - 1) * 2.5, k); }
  caveLights.forEach((l, i) => { if (l.intensity > 0) l.intensity = 1.3 + Math.sin(TIME * 11 + i * 3) * .12; });
  lodT -= dt;
  if (lodT < 0 && curCave < 0) {
    lodT = .25; const cx0 = camera.position.x, cz0 = camera.position.z, ff = scene.fog.far + 15;
    for (const m of LODS) { const L = m.userData.lod; m.visible = Math.hypot(L.x - cx0, L.z - cz0) - L.r < (L.d === 1 ? ff : L.d); }
  }
  if (curCave < 0) {
    for (const b of BANNERS) {
      const p = b.geometry.attributes.position, base = b.userData.base, s = b.userData.s;
      for (let i = 0; i < p.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], u = b.userData.hang ? (-y / (2.2 * s)) : (x / (1.3 * s)); p.setZ(i, Math.sin(TIME * 4 + b.userData.ph - x * 2.5 - y) * .22 * s * u); }
      p.needsUpdate = true;
    }
    windmill.rotation.z += dt * .7;
    for (const c of CLOUDS) { c.position.x += dt * 2.5; if (c.position.x > cx + 500) c.position.x = cx - 500; if (c.position.x < cx - 500) c.position.x = cx + 500; if (c.position.z > cz + 500) c.position.z -= 1000; if (c.position.z < cz - 500) c.position.z += 1000; }
    for (const b of BIRDS) { b.a += dt * b.s; b.g.position.set(b.cx + Math.cos(b.a) * b.r, b.h + Math.sin(b.a * 2) * 2, b.cz + Math.sin(b.a) * b.r); b.g.rotation.y = -b.a; const f = Math.sin(TIME * 9 + b.cx) * .5; b.w1.rotation.z = f; b.w2.rotation.z = -f; }
    for (const s of SMOKE) {
      if (Math.hypot(s.x - cx, s.z - cz) > 120) continue;
      s.t -= dt; if (s.t < 0 && s.parts.length < 6) { s.t = .6; const m = new THREE.Mesh(sparkGeo, new THREE.MeshLambertMaterial({ color: 0xbbbbbb, transparent: true, opacity: .55, depthWrite: false })); m.castShadow = false; m.position.set(s.x, s.y, s.z); outdoor.add(m); s.parts.push({ m, l: 0 }); }
      for (let i = s.parts.length - 1; i >= 0; i--) { const q = s.parts[i]; q.l += dt; q.m.position.y += dt * 1.4; q.m.position.x += dt * .6; const sc = 4 + q.l * 8; q.m.scale.setScalar(sc); q.m.material.opacity = .5 * (1 - q.l / 3.6); if (q.l > 3.6) { outdoor.remove(q.m); s.parts.splice(i, 1); } }
    }
  }
  // Fallgatter
  const py = S.gate ? 6.5 : 0; portcullis.position.y = lerp(portcullis.position.y, groundAt(150, -175) + py, Math.min(1, dt * .8));
  for (const d of DUMMIES) { d.w *= Math.pow(.04, dt); d.g.rotation.z = Math.sin(TIME * 22) * d.w * .35; }
  for (const c of CHESTS) if (c.open && c.lid.rotation.x > -1.9) c.lid.rotation.x = Math.max(-1.9, c.lid.rotation.x - dt * 4);
  for (let i = SPARK.length - 1; i >= 0; i--) { const s = SPARK[i]; s.life -= dt; s.vy -= 18 * dt; s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += s.vz * dt; if (s.life < 0) { scene.remove(s.m); s.m.material.dispose(); SPARK.splice(i, 1); } }
}

// ================= Interaktion =================
let curInter = null;
function updateInteract() {
  curInter = null; let bd = 1e9;
  for (const it of INTER) {
    if (it.cave !== curCave) continue;
    const d = Math.hypot(it.x - PL.x, it.z - PL.z); if (d > it.r + (S.mounted ? 1 : 0) || d >= bd) continue;
    const l = it.label(); if (!l) continue; bd = d; curInter = { it, l };
  }
  const pr = $('prompt');
  if (curInter && !PL.dead) { pr.classList.remove('hide'); pr.innerHTML = '<kbd>' + (touchMode ? 'Aktion' : padOn ? '□' : 'E') + '</kbd>'; pr.append(curInter.l); }
  else if (S.mounted && !PL.dead) { pr.classList.remove('hide'); pr.innerHTML = '<kbd>' + (touchMode ? 'Aktion' : padOn ? '□' : 'E') + '</kbd>Absitzen'; }
  else pr.classList.add('hide');
  if (touchMode) {
    const l = curInter ? curInter.l : S.mounted ? 'Absitzen' : '', b = $('tUse');
    const w = !l ? 'Aktion' : l.startsWith('Sprechen') ? 'Reden' : l.startsWith('Betreten') ? 'Betreten' : l.startsWith('Höhle') ? 'Raus' : /Truhe|Kiste/.test(l) ? 'Öffnen' : l.startsWith('Aufsitzen') ? 'Reiten' : l.startsWith('Absitzen') ? 'Absitzen' : l.startsWith('Eisenerz') ? 'Abbauen' : l.startsWith('Silberblatt') ? 'Pflücken' : 'Aktion';
    if (b.textContent !== w) b.textContent = w; b.classList.toggle('ready', !!l);
    const hb = $('tHorse'), hw = S.mounted ? 'Absitzen' : Math.hypot(horse.x - PL.x, horse.z - PL.z) < 4 ? 'Aufsitzen' : 'Pferd rufen'; if (hb.textContent !== hw) hb.textContent = hw;
  }
}
function horseBtn() { if (S.mounted) dismount(); else if (Math.hypot(horse.x - PL.x, horse.z - PL.z) < 4) mount(); else whistle(); }
function doUse() {
  if (mode !== 'play' || PL.dead) return;
  if (curInter) { curInter.it.act(); return; }
  if (S.mounted) dismount();
}

// ================= HUD =================
const mini = $('mini'), mctx = mini.getContext('2d');
function makeWorldImage() {
  const c = document.createElement('canvas'); c.width = c.height = N + 1; const x = c.getContext('2d');
  const id = x.createImageData(N + 1, N + 1); id.data.set(terrainColors); x.putImageData(id, 0, 0);
  worldImg = c;
}
const WICON = [['eschen', 0x2456a6], ['raben', 0x8a1010], ['ruine', 0x9a9488], ['dorf', 0xb08a3a], ['hof', 0xb39150], ['lager', 0x5a2a2a], ['klause', 0x6a5a3a]];
function hex(c) { return '#' + c.toString(16).padStart(6, '0'); }
function drawMap(ctx, size, cx, cz, scale, rot, labels) {
  // scale: Pixel pro Welteinheit
  ctx.save(); ctx.fillStyle = '#0b0a08'; ctx.fillRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2); ctx.rotate(rot); ctx.scale(scale, scale); ctx.translate(-cx, -cz);
  if (curCave >= 0 && !labels) {
    const cv = CAVES[curCave]; ctx.fillStyle = '#6a5a48';
    cv.map.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '#') ctx.fillRect(cv.ox + c * CC, cv.oz + r * CC, CC + .3, CC + .3); }));
    ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(cv.exit.x, cv.exit.z, 2.2, 0, TAU); ctx.fill();
  } else {
    ctx.imageSmoothingEnabled = true; ctx.drawImage(worldImg, -W, -W, 2 * W, 2 * W);
    for (const [k, c] of WICON) { const L = LOC[k]; ctx.fillStyle = hex(c); ctx.strokeStyle = '#000'; ctx.lineWidth = 1 / scale; const s = k === 'klause' ? 3 : 7; ctx.fillRect(L.x - s, L.z - s, 2 * s, 2 * s); ctx.strokeRect(L.x - s, L.z - s, 2 * s, 2 * s); }
    for (const cv of CAVES) { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cv.ent.x, cv.ent.z, 4, 0, TAU); ctx.fill(); ctx.strokeStyle = '#e6b54a'; ctx.lineWidth = 1.2 / scale; ctx.stroke(); }
    if (labels) {
      ctx.font = `${14 / scale}px Cinzel, serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3 / scale;
      for (const k in LOC) { const L = LOC[k]; ctx.strokeText(L.n, L.x, L.z - 10); ctx.fillText(L.n, L.x, L.z - 10); }
      for (const cv of CAVES) { ctx.strokeText(cv.name, cv.ent.x, cv.ent.z + 14); ctx.fillText(cv.name, cv.ent.x, cv.ent.z + 14); }
      for (const c of CHESTS) if (c.open && c.cave < 0) { ctx.fillStyle = '#e6b54a'; ctx.fillRect(c.x - 1.5, c.z - 1.5, 3, 3); }
    }
  }
  if (curCave < 0) for (const n of NPCLIST) if (n.mark) { ctx.fillStyle = n.mark === 'offer' ? '#ffc83a' : '#7fd0ff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1 / scale; const q = (labels ? 5 : 3.5) / scale * (labels ? 1 : 1.6); ctx.beginPath(); ctx.moveTo(n.x, n.z - q); ctx.lineTo(n.x + q * .7, n.z); ctx.lineTo(n.x, n.z + q); ctx.lineTo(n.x - q * .7, n.z); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  const tg = [resolveTarget(mainTarget()), ...sideTargets().map(resolveTarget)];
  tg.forEach((t, i) => { if (!t) return; ctx.fillStyle = i ? '#cfd8e6' : '#e6b54a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5 / scale; ctx.beginPath(); ctx.arc(t.x, t.z, (labels ? 6 : 3.5) / scale * (labels ? 1 : 2), 0, TAU); ctx.fill(); ctx.stroke(); });
  if (curCave < 0 || !labels) {
    if (!S.mounted && curCave < 0) { ctx.fillStyle = '#c08a4a'; ctx.beginPath(); ctx.arc(horse.x, horse.z, 2.5 / scale * 2, 0, TAU); ctx.fill(); }
    ctx.translate(PL.x, PL.z); ctx.rotate(-PL.yaw + PI); const s = (labels ? 9 : 7) / scale;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5 / scale; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * .7, s * .8); ctx.lineTo(0, s * .4); ctx.lineTo(-s * .7, s * .8); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
function drawMini() {
  const s = mini.width; mctx.save(); mctx.beginPath(); mctx.arc(s / 2, s / 2, s / 2, 0, TAU); mctx.clip();
  drawMap(mctx, s, PL.x, PL.z, curCave >= 0 ? 2.4 : 1.25, camYaw, false);
  mctx.restore();
  mctx.fillStyle = '#e6b54a'; mctx.font = 'bold 15px Cinzel, serif'; mctx.textAlign = 'center';
  const nx = s / 2 + Math.sin(camYaw) * (s / 2 - 12) * -1, ny = s / 2 - Math.cos(camYaw) * (s / 2 - 12);
  mctx.fillText('N', s / 2 - Math.sin(-camYaw) * (s / 2 - 11), s / 2 - Math.cos(-camYaw) * (s / 2 - 11) + 5);
}
function drawBigMap() {
  const c = $('mapC'), ctx = c.getContext('2d'), s = c.width;
  if (curCave >= 0) { const cv = CAVES[curCave]; drawMap(ctx, s, cv.ox + cv.cols * CC / 2, cv.oz + cv.rows * CC / 2, s / (Math.max(cv.cols, cv.rows) * CC + 20), 0, false); return; }
  drawMap(ctx, s, 0, 0, s / (2 * W), 0, true);
}
function updateCompass() {
  const el = $('compass'), w = el.clientWidth, fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  let h = '';
  const put = (dx, dz, html, cls) => { const a = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz); if (Math.abs(a) > 1.4) return; h += `<div class="${cls}" style="left:${(w / 2 + a / 1.4 * w / 2).toFixed(1)}px">${html}</div>`; };
  [['N', 0, -1], ['NO', .7, -.7], ['O', 1, 0], ['SO', .7, .7], ['S', 0, 1], ['SW', -.7, .7], ['W', -1, 0], ['NW', -.7, -.7]].forEach(([n, x, z]) => put(x, z, n, n.length > 1 ? 'tick' : ''));
  const t = resolveTarget(mainTarget()); if (t) put(t.x - PL.x, t.z - PL.z, '◆ ' + Math.round(Math.hypot(t.x - PL.x, t.z - PL.z)) + ' m', 'q');
  sideTargets().forEach(t0 => { const t = resolveTarget(t0); if (t) put(t.x - PL.x, t.z - PL.z, '◇ ' + Math.round(Math.hypot(t.x - PL.x, t.z - PL.z)) + ' m', 'q q2'); });
  el.innerHTML = h;
}
let hudT = 0, lastLoc = '';
function updateHUD(dt, act) {
  $('hpB').style.width = (S.hp / S.maxhp * 100) + '%'; $('hpT').textContent = Math.ceil(S.hp) + ' / ' + S.maxhp;
  $('stB').style.width = PL.st + '%';
  // schwebende Texte
  for (let i = FT.length - 1; i >= 0; i--) { const f = FT[i]; f.life -= dt; f.y += dt * 1.2; const p = proj(f.x, f.y, f.z); if (p) { f.d.style.left = p.x + 'px'; f.d.style.top = p.y + 'px'; f.d.style.opacity = Math.min(1, f.life * 2); f.d.style.display = ''; } else f.d.style.display = 'none'; if (f.life <= 0) { f.d.remove(); FT.splice(i, 1); } }
  // Gegnerleisten
  let boss = null;
  for (const e of ENEMIES) {
    const show = !e.dead && e.cave === curCave && (e.st === 'chase' || e.hp < e.D.hp) && Math.hypot(e.x - PL.x, e.z - PL.z) < 30;
    if (show && e.D.boss && e.st === 'chase') boss = e;
    if (!show || e.D.boss) { if (e.bar) e.bar.style.display = 'none'; continue; }
    if (!e.bar) { e.bar = document.createElement('div'); e.bar.className = 'eb'; e.bar.innerHTML = '<i></i>'; $('floats').appendChild(e.bar); }
    const p = proj(e.x, e.y + (e.P.kind === 'h' ? 2.5 : 1.6) * e.P.root.scale.x, e.z);
    if (!p) { e.bar.style.display = 'none'; continue; }
    e.bar.style.display = ''; e.bar.style.left = p.x + 'px'; e.bar.style.top = p.y + 'px'; e.bar.firstChild.style.width = (e.hp / e.D.hp * 100) + '%';
  }
  if (boss) { $('boss').classList.remove('hide'); $('bossN').textContent = boss.D.n; $('bossB').style.width = (boss.hp / boss.D.hp * 100) + '%'; } else $('boss').classList.add('hide');
  if (locT > 0) { locT -= dt; if (locT <= 0) $('loc').style.opacity = 0; }
  hudT -= dt; if (hudT > 0) return; hudT = .12;
  $('lvl').innerHTML = ''; const b = document.createElement('b'); b.textContent = S.title; $('lvl').append(b, ` · Stufe ${S.lvl} · ${S.xp}/${xpNeed()} EP`);
  $('xpB').style.width = (S.xp / xpNeed() * 100) + '%';
  const h = String(Math.floor(S.time)).padStart(2, '0') + ':' + String(Math.floor(S.time % 1 * 60)).padStart(2, '0');
  $('stats').innerHTML = `<b>${S.gold}</b> Gold · <b>${S.pot}</b> Heiltränke<br>${WEAP[S.w].n} (${playerDmg()}) · ${ARM[S.a].n}<br>${h} Uhr`;
  const q = $('quests'); q.innerHTML = '';
  const add = (t, d, side) => { const e = document.createElement('div'); if (side) e.className = 'side'; const bb = document.createElement('b'); bb.textContent = t; e.append(bb, d); q.appendChild(e); };
  updateMarks(); add(MAIN[S.stage].t, MAIN[S.stage].d()); sideList().slice(0, innerHeight < 560 ? 1 : 3).forEach(s => add(s.t, s.d, 1));
  updateCompass(); drawMini();
  if (curCave < 0) {
    let here = ''; for (const k in LOC) { const L = LOC[k]; if (Math.hypot(PL.x - L.x, PL.z - L.z) < L.r) { here = k; break; } }
    if (here && here !== lastLoc) { showLoc(LOC[here].n, LOC[here].s); if (!S.seen.includes(here)) { S.seen.push(here); gainXP(10); } }
    lastLoc = here;
  } else lastLoc = '';
}

// ================= Panels =================
function openInv() {
  if (mode !== 'play') return; mode = 'ui'; releaseLock();
  const el = $('inv'); el.innerHTML = '';
  const h = document.createElement('h2'); h.textContent = S.title + ' – Inventar'; el.appendChild(h);
  const info = document.createElement('div'); info.textContent = `Stufe ${S.lvl} · Leben ${Math.ceil(S.hp)}/${S.maxhp} · Schaden ${playerDmg()} · Schutz ${Math.round(ARM[S.a].r * 100)} % · ${S.gold} Gold · ${S.pot} Heiltränke · ${S.kills} Gegner besiegt · Truhen ${S.opened.length}/${CHESTS.length}`; el.appendChild(info);
  const sec = (t, items) => {
    const hh = document.createElement('h3'); hh.textContent = t; el.appendChild(hh); const g = document.createElement('div'); g.className = 'grid'; el.appendChild(g);
    if (!items.length) { const e = document.createElement('div'); e.className = 'item'; e.textContent = 'Nichts'; g.appendChild(e); }
    items.forEach(([name, sub, on, f]) => { const it = document.createElement('div'); it.className = 'item' + (on ? ' on' : ''); const tx = document.createElement('div'); tx.append(name); const sm = document.createElement('small'); sm.textContent = sub; tx.appendChild(sm); it.appendChild(tx); if (f && !on) { const b = document.createElement('button'); b.textContent = 'Anlegen'; b.onclick = () => { f(); setPlayerModel(); closePanels(); openInv(); }; it.appendChild(b); } else if (on && f) { const s = document.createElement('small'); s.textContent = 'angelegt'; it.appendChild(s); } g.appendChild(it); });
  };
  sec('Waffen', S.weap.map(w => [WEAP[w].n, 'Schaden ' + WEAP[w].d, S.w === w, () => S.w = w]));
  sec('Rüstungen', S.arm.map(a => [ARM[a].n, 'Schutz ' + Math.round(ARM[a].r * 100) + ' %', S.a === a, () => S.a = a]));
  sec('Schätze', Object.entries(S.tre).filter(([, n]) => n > 0).map(([k, n]) => [n + '× ' + TRE[k].n, 'Wert ' + TRE[k].v + ' Gold – bei Händler Ulrich verkaufen']));
  const qi = []; if (S.flags.map) qi.push(['Alte Bergmannskarte', 'Zeigt ein Lager im Dunkelwald']); if (S.flags.key) qi.push(['Torschlüssel von Rabenstein', 'Öffnet das Fallgatter']); if (S.flags.crown && S.stage < 9) qi.push(['Krone von Eschenfels', 'Gehört Lord Konrad']); if (S.ore.length && S.side.erz < 2) qi.push([S.ore.length + '× Eisenerz', 'Für Schmied Hartmut']);
  sec('Besondere Gegenstände', qi);
  const row = document.createElement('div'); row.className = 'row'; const b = document.createElement('button'); b.textContent = 'Schließen (I)'; b.onclick = closePanels; row.appendChild(b); el.appendChild(row);
  el.classList.remove('hide');
}
function openMap() { if (mode !== 'play') return; mode = 'ui'; releaseLock(); $('map').classList.remove('hide'); drawBigMap(); }
function openMenu() {
  if (mode !== 'play') return; mode = 'ui'; releaseLock();
  const el = $('menu'); el.innerHTML = '<h2>Pause</h2>';
  const row = document.createElement('div'); row.className = 'grid';
  const btn = (t, f, cls) => { const b = document.createElement('button'); b.textContent = t; if (cls) b.className = cls; b.onclick = f; row.appendChild(b); return b; };
  btn('Weiterspielen', closePanels, 'gold');
  btn('Musik: ' + (S.music ? 'an' : 'aus'), () => { S.music = !S.music; closePanels(); openMenu(); });
  btn('Schatten: ' + (S.shadows ? 'an' : 'aus'), () => { S.shadows = !S.shadows; sun.castShadow = S.shadows && curCave < 0; closePanels(); openMenu(); });
  btn('Spiel speichern', () => { save(); toast('Gespeichert'); });
  btn('Neues Spiel', () => { el.innerHTML = '<h2>Wirklich neu beginnen?</h2><p>Dein Fortschritt geht verloren.</p>'; const r = document.createElement('div'); r.className = 'row'; const y = document.createElement('button'); y.textContent = 'Ja, neu beginnen'; y.className = 'gold'; y.onclick = () => { try { localStorage.removeItem(SKEY); } catch (e) {} newGame(); closePanels(); }; const n = document.createElement('button'); n.textContent = 'Abbrechen'; n.onclick = () => { closePanels(); openMenu(); }; r.append(y, n); el.appendChild(r); });
  el.appendChild(row);
  const k = document.createElement('p'); k.style.cssText = 'color:var(--mute);font-size:14px;line-height:1.7;margin-top:14px';
  k.textContent = 'Steuerung: WASD laufen · Maus umsehen · Linksklick Schlag · Rechtsklick Block · Shift rennen bzw. galoppieren · Leertaste springen · E sprechen, öffnen, auf- und absitzen · Q Heiltrank · H Pferd rufen · M Karte · I Inventar · Esc Menü. Controller: linker Stick laufen, rechter Stick Kamera, R1/R2 Schlag, L1/L2 Block, Kreuz springen, Viereck Aktion, Dreieck Trank, L3 rennen, Kreis Pferd rufen oder aufsitzen, Options Menü, Touchpad/Share Karte.';
  el.appendChild(k); el.classList.remove('hide');
}
function closePanels() { ['inv', 'menu', 'map'].forEach(i => $(i).classList.add('hide')); if (!$('dlg').classList.contains('hide')) closeDlg(); if (mode === 'ui' && $('dead').classList.contains('hide') && $('ending').classList.contains('hide')) mode = 'play'; }

// ================= Speichern =================
const SKEY = 'eschenfels-save-v1';
function snapshot() {
  S.pos = [PL.x, PL.y, PL.z]; S.yaw = camYaw; S.st = PL.st; S.horse = [horse.x, horse.z]; S.cave = curCave;
  return JSON.parse(JSON.stringify(S));
}
function save() { if (mode === 'title') return; try { localStorage.setItem(SKEY, JSON.stringify(snapshot())); } catch (e) {} }
function loadSaved() { try { const s = localStorage.getItem(SKEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function applyState(d) {
  S = Object.assign(DEF(), d || {}); S.flags = S.flags || {}; S.side = Object.assign(DEF().side, S.side || {}); S.sq = Object.assign(DEF().sq, S.sq || {}); RIDE.on = false;
  PL.x = S.pos[0]; PL.z = S.pos[2]; camYaw = S.yaw || 0; PL.st = S.st ?? 100; PL.dead = false; PL.atk = -1; PL.vx = PL.vz = 0;
  if (PL.P) PL.P.g.rotation.set(0, 0, 0);
  horse.x = S.horse[0]; horse.z = S.horse[1];
  for (const c of CHESTS) { c.open = S.opened.includes(c.id); c.lid.rotation.x = c.open ? -1.9 : 0; }
  for (const o of ORES) o.m.scale.setScalar(S.ore.includes(o.id) ? .5 : 1);
  for (const h of HERBS) h.g.visible = !S.herbs.includes(h.id);
  for (const e of ENEMIES) { if (e.uid && S.dead.includes(e.uid)) { e.dead = true; e.dt = 99; e.P.g.visible = false; } else { e.dead = false; e.hp = e.D.hp; e.x = e.hx; e.z = e.hz; e.st = 'idle'; e.P.g.visible = true; e.P.g.rotation.set(0, 0, 0); } }
  portcullis.userData.col.off = !!S.gate;
  setCave(S.cave >= 0 && S.cave < CAVES.length ? S.cave : -1);
  PL.y = groundAt(PL.x, PL.z);
  setPlayerModel(); sun.castShadow = S.shadows && curCave < 0;
}
function newGame() { applyState(DEF()); PL.yaw = PI; mode = 'play'; showLoc('Burg Eschenfels', 'Sprich mit Lord Konrad'); save(); }
window.claude?.hot?.snapshot?.(() => ({ S: mode === 'title' ? null : snapshot() }));

// ================= Eingabe =================
let locked = false, noLock = false, touchMode = false, padOn = false;
function releaseLock() { if (document.pointerLockElement) try { document.exitPointerLock(); } catch (e) {} }
function requestLock() { if (noLock || touchMode) return; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => noLock = true); } catch (e) { noLock = true; } }
let lockLost = 0;
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (was && !locked) { lockLost = performance.now(); if (mode === 'play') openMenu(); } });
document.addEventListener('pointerlockerror', () => { noLock = true; });
let drag = null;
canvas.addEventListener('mousedown', e => {
  if (mode !== 'play' || touchMode) return; initAudio();
  if (!locked && !noLock) { requestLock(); if (!noLock) { } }
  if (e.button === 0) { if (locked) IN.atk = true; else drag = { x: e.clientX, y: e.clientY, moved: 0 }; }
  if (e.button === 2) { IN.block = true; if (!locked) drag = drag || { x: e.clientX, y: e.clientY, moved: 0, right: 1 }; }
});
addEventListener('mouseup', e => {
  if (e.button === 2) IN.block = false;
  if (e.button === 0 && drag && !drag.right && drag.moved < 6 && mode === 'play') IN.atk = true;
  if (!(e.buttons & 1) && !(e.buttons & 2)) drag = null;
});
addEventListener('mousemove', e => {
  if (mode !== 'play') return;
  if (locked) { camYaw -= e.movementX * .0026; camPitch = clamp(camPitch + e.movementY * .0022, -.35, 1.2); }
  else if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; camYaw -= dx * .006; camPitch = clamp(camPitch + dy * .004, -.35, 1.2); }
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (mode === 'play') camPitch = clamp(camPitch + e.deltaY * .0006, -.35, 1.2); }, { passive: true });
addEventListener('keydown', e => {
  K[e.code] = true; initAudio();
  if (mode === 'title') return;
  if (!$('dlg').classList.contains('hide')) {
    const n = parseInt(e.key); if (n >= 1 && n <= dlgChoices.length) choose(n - 1);
    if (e.code === 'ArrowDown') { dlgSel = (dlgSel + 1) % dlgChoices.length; renderChoices(); }
    if (e.code === 'ArrowUp') { dlgSel = (dlgSel - 1 + dlgChoices.length) % dlgChoices.length; renderChoices(); }
    if (e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Space') { e.preventDefault(); choose(dlgSel); }
    if (e.code === 'Escape') closeDlg();
    return;
  }
  if (e.code === 'Escape') { if (performance.now() - lockLost < 400) return; if (anyPanel()) closePanels(); else if (mode === 'play') openMenu(); return; }
  if (e.code === 'KeyM') { if (!$('map').classList.contains('hide')) closePanels(); else openMap(); }
  if (e.code === 'KeyI' || e.code === 'Tab') { e.preventDefault(); if (!$('inv').classList.contains('hide')) closePanels(); else openInv(); }
  if (e.code === 'KeyP') { if (!$('menu').classList.contains('hide')) closePanels(); else openMenu(); }
  if (mode !== 'play') return;
  if (e.code === 'Space') { e.preventDefault(); IN.jump = true; }
  if (e.code === 'KeyE' || e.code === 'KeyF') doUse();
  if (e.code === 'KeyQ' || e.code === 'KeyR') IN.pot = true;
  if (e.code === 'KeyH') whistle();
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') IN.sprint = true;
  if (e.code === 'KeyJ' || e.code === 'KeyK') IN.atk = true;
});
addEventListener('keyup', e => { K[e.code] = false; if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') IN.sprint = false; });
addEventListener('blur', () => { for (const k in K) K[k] = false; IN.block = IN.sprint = false; });
$('bMap').onclick = () => openMap(); $('bInv').onclick = () => openInv(); $('bMenu').onclick = () => openMenu(); $('mapX').onclick = closePanels;
$('revive').onclick = revive;
$('endB').onclick = () => { $('ending').classList.add('hide'); mode = 'play'; };
// Touch
const joy = $('joy');
let jt = null, ct = null;
function enableTouch() { if (touchMode) return; touchMode = true; document.body.classList.add('touch'); $('touch').classList.remove('hide'); layoutTouch(); sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } PRMAX = Math.min(PRMAX, 1.3); setPR(Math.min(curPR, PRMAX)); }
addEventListener('touchstart', () => enableTouch(), { passive: true, once: true });
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch' || mode !== 'play') return; enableTouch(); initAudio();
  if (e.clientX < innerWidth * .45 && !jt) { jt = { id: e.pointerId, x: e.clientX, y: e.clientY }; joy.style.display = 'block'; joy.classList.remove('idle'); joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px'; }
  else if (!ct) ct = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointermove', e => {
  if (jt && e.pointerId === jt.id) { let dx = e.clientX - jt.x, dy = e.clientY - jt.y; const l = Math.hypot(dx, dy), m = 50; if (l > m) { dx *= m / l; dy *= m / l; } joy.firstChild.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; IN.jx = dx / m; IN.jy = -dy / m; }
  if (ct && e.pointerId === ct.id) { camYaw -= (e.clientX - ct.x) * .008; camPitch = clamp(camPitch + (e.clientY - ct.y) * .005, -.35, 1.2); ct.x = e.clientX; ct.y = e.clientY; }
});
const endPtr = e => { if (jt && e.pointerId === jt.id) { jt = null; IN.jx = IN.jy = 0; joyHome(); joy.firstChild.style.transform = ''; } if (ct && e.pointerId === ct.id) ct = null; };
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
document.querySelectorAll('#tbtns button').forEach(b => {
  const k = b.dataset.b;
  b.addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); b.classList.add('pressed'); if (k === 'atk') IN.atk = true; if (k === 'block') IN.block = true; if (k === 'jump') IN.jump = true; if (k === 'use') doUse(); if (k === 'pot') IN.pot = true; if (k === 'horse') horseBtn(); if (k === 'run') { IN.run = !IN.run; b.classList.toggle('on', IN.run); } });
  const up = () => { b.classList.remove('pressed'); if (k === 'block') IN.block = false; };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
});
function joyHome() { joy.style.display = 'block'; joy.style.left = Math.max(90, innerWidth * .1) + 'px'; joy.style.top = (innerHeight - Math.max(110, innerHeight * .2)) + 'px'; joy.classList.add('idle'); }
// Knöpfe im Bogen um den Schlag-Knopf, damit der rechte Daumen alles erreicht
function layoutTouch() {
  const k = clamp(Math.min(innerWidth, innerHeight) / 420, .8, 1.2), big = 78 * k;
  document.querySelectorAll('#tbtns button').forEach(b => {
    const a = +b.dataset.a, outer = b.classList.contains('sm'), sz = (b.classList.contains('big') ? 78 : outer ? 48 : 58) * k;
    b.style.width = b.style.height = sz + 'px';
    if (isNaN(a)) { b.style.right = b.style.bottom = '0px'; return; }
    const rr = (outer ? 172 : 104) * k, ra = a * PI / 180;
    b.style.right = (big / 2 + Math.cos(ra) * rr - sz / 2) + 'px'; b.style.bottom = (big / 2 + Math.sin(ra) * rr - sz / 2) + 'px';
  });
  if (!jt) joyHome();
}
addEventListener('resize', () => { if (touchMode) layoutTouch(); });
// Controller
let padPrev = [];
function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; let p = null; for (const q of pads) if (q && q.connected) { p = q; break; }
  if (!p) { if (padOn) { IN.cx = IN.cy = 0; if (!jt) IN.jx = IN.jy = 0; } return; }
  const B = p.buttons.map(b => b.pressed), pr = i => B[i] && !padPrev[i], dz = v => Math.abs(v) < .15 ? 0 : v;
  if (B.some(Boolean) || p.axes.some(a => Math.abs(a) > .3)) { if (!padOn) { padOn = true; } initAudio(); }
  if (!padOn) return;
  if (mode === 'title') { if (pr(0) || pr(9)) $('startBtns').querySelector('button')?.click(); padPrev = B; return; }
  if (!$('dlg').classList.contains('hide')) {
    if (pr(13)) { dlgSel = (dlgSel + 1) % dlgChoices.length; renderChoices(); } if (pr(12)) { dlgSel = (dlgSel - 1 + dlgChoices.length) % dlgChoices.length; renderChoices(); }
    if (pr(0) || pr(2)) choose(dlgSel); if (pr(1)) closeDlg(); padPrev = B; return;
  }
  if (!$('dead').classList.contains('hide')) { if (pr(0)) revive(); padPrev = B; return; }
  if (!$('ending').classList.contains('hide')) { if (pr(0)) $('endB').click(); padPrev = B; return; }
  if (pr(9)) { if (anyPanel()) closePanels(); else openMenu(); }
  if (pr(8) || pr(17)) { if (!$('map').classList.contains('hide')) closePanels(); else openMap(); }
  if (anyPanel()) { if (pr(1)) closePanels(); padPrev = B; return; }
  if (!jt) { IN.jx = dz(p.axes[0]); IN.jy = -dz(p.axes[1]); }
  IN.cx = dz(p.axes[2] || 0); IN.cy = dz(p.axes[3] || 0);
  if (pr(5) || pr(7)) IN.atk = true;
  IN.block = B[4] || B[6] || false;
  if (pr(0)) IN.jump = true; if (pr(2)) doUse(); if (pr(3)) IN.pot = true; if (pr(1)) horseBtn();
  if (pr(10)) IN.run = !IN.run;
  padPrev = B;
}

// ================= Hauptschleife =================
let last = performance.now(), miniT = 0;
let PRMAX = Math.min(window.devicePixelRatio || 1, 1.6), curPR = PRMAX, fAcc = 0, fN = 0;
function setPR(v) { curPR = v; renderer.setPixelRatio(v); resize(); }
function adapt(dt) {
  if (mode === 'title') return; fAcc += dt; fN++;
  if (fAcc < 2) return; const avg = fAcc / fN; fAcc = fN = 0;
  if (avg > 1 / 42 && curPR > .6) setPR(Math.max(.6, +(curPR - .15).toFixed(2)));
  else if (avg < 1 / 57 && curPR < PRMAX) setPR(Math.min(PRMAX, +(curPR + .1).toFixed(2)));
}
function loop(t) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (t - last) / 1000); last = t; TIME += dt;
  pollPad(); adapt(dt);
  if (mode === 'title') {
    const a = TIME * .05; camera.position.set(-60 + Math.sin(a) * 70, groundAt(-60, 40) + 26, 40 + Math.cos(a) * 70); camera.lookAt(-60, groundAt(-60, 40) + 6, 40);
    PL.x = -60; PL.z = 40; updateNPCs(dt); updateHorse(dt);
  } else {
    if (mode === 'play') { updatePlayer(dt); updateEnemies(dt); updateNPCs(dt); updateInteract(); }
    updateHorse(dt); updateCamera(dt); updateHUD(dt);
    music();
  }
  updateWorld(dt);
  renderer.render(scene, camera);
}
let autosave = setInterval(save, 15000);
addEventListener('pagehide', save);

// ================= Start =================
function start(hotData) {
  buildWorld();
  setPlayerModel(); PL.P.g.visible = false;
  $('loading').remove();
  const saved = hotData?.S || loadSaved();
  const sb = $('startBtns');
  const go = d => { initAudio(); $('start').classList.add('hide'); $('hud').classList.remove('hide'); if (touchMode) $('touch').classList.remove('hide'); if (d) { applyState(d); mode = 'play'; showLoc(curCave >= 0 ? CAVES[curCave].name : 'Willkommen zurück', MAIN[S.stage].t); } else newGame(); };
  if (saved) { const b = document.createElement('button'); b.className = 'gold'; b.textContent = 'Fortsetzen'; b.onclick = () => go(saved); sb.appendChild(b); }
  const n = document.createElement('button'); n.textContent = 'Neues Spiel'; if (!saved) n.className = 'gold'; n.onclick = () => go(null); sb.appendChild(n);
  if (hotData?.S) go(hotData.S);
  requestAnimationFrame(loop);
}
setTimeout(() => { const h = window.claude?.hot; h?.ready ? h.ready(d => start(d)) : start(h?.data ?? {}); }, 30);
}
