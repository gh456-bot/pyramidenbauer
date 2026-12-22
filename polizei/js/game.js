// Spielkern: Szene, Kamera, Level, Einheiten, Gegner, Effekte
window.GAME = (function () {
  const U = DATA.UNITS, E = DATA.ENEMIES;
  const PI = Math.PI, V3 = THREE.Vector3;
  const tmp = new V3(), tmp2 = new V3(), tmp3 = new V3();
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  TEX.setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, .5, 900);

  // ---------- Licht ----------
  const hemi = new THREE.HemisphereLight('#bcd4ef', '#6b6157', .55); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3e0', 2.2);
  sun.castShadow = true;
  sun.shadow.camera.left = -75; sun.shadow.camera.right = 75; sun.shadow.camera.top = 60; sun.shadow.camera.bottom = -60;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 320; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  scene.add(sun); scene.add(sun.target);
  const lampLights = [], flashLights = [];
  for (let i = 0; i < 5; i++) { const l = new THREE.PointLight('#ffcf8a', 0, 20, 1.6); scene.add(l); lampLights.push(l); }
  for (let i = 0; i < 2; i++) { const l = new THREE.PointLight('#ffc070', 0, 9, 2); scene.add(l); flashLights.push(l); }
  let flashIdx = 0;

  // Himmel
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new V3(0, 1, 0) }, sunCol: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,hor,sunCol,sunDir;varying vec3 vP;void main(){float h=max(vP.y,0.);vec3 c=mix(hor,top,pow(h,.55));float s=max(dot(vP,normalize(sunDir)),0.);c+=sunCol*(pow(s,600.)*4.+pow(s,8.)*.25);if(vP.y<0.)c=mix(hor,hor*.6,min(-vP.y*4.,1.));gl_FragColor=linearToOutputTexel(vec4(c,1.));}',
    side: THREE.BackSide, depthWrite: false, fog: false
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMat); scene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;

  const TIMES = {
    day: { top: '#3f7fc8', hor: '#d4e3ef', sun: '#fff1dc', si: 2.0, dir: [40, 62, 28], hs: '#bcd4ef', hg: '#6b6157', hi: .45, fog: '#c9d8e5', fn: 110, ff: 420, exp: .82, night: false },
    dusk: { top: '#26396b', hor: '#f2a066', sun: '#ffa868', si: 1.8, dir: [70, 22, -34], hs: '#8a9ac8', hg: '#4a3a30', hi: .4, fog: '#c59a86', fn: 90, ff: 380, exp: .9, night: false },
    overcast: { top: '#7f8b98', hor: '#c6cbcf', sun: '#eef2f6', si: 1.05, dir: [30, 70, 40], hs: '#c9d0d8', hg: '#62605c', hi: .75, fog: '#b6bdc3', fn: 70, ff: 320, exp: .88, night: false },
    night: { top: '#03060f', hor: '#16213b', sun: '#7f96cc', si: .42, dir: [-30, 60, 40], hs: '#30406e', hg: '#121212', hi: .32, fog: '#0b1222', fn: 60, ff: 300, exp: 1.25, night: true }
  };
  let TIME = TIMES.day;
  function applyTime(name) {
    const t = TIME = TIMES[name];
    skyMat.uniforms.top.value.set(t.top); skyMat.uniforms.hor.value.set(t.hor); skyMat.uniforms.sunCol.value.set(t.night ? '#9fb3e0' : t.sun);
    skyMat.uniforms.sunDir.value.set(...t.dir).normalize();
    sun.color.set(t.sun); sun.intensity = t.si;
    hemi.color.set(t.hs); hemi.groundColor.set(t.hg); hemi.intensity = t.hi;
    scene.fog = new THREE.Fog(t.fog, t.fn, t.ff);
    renderer.toneMappingExposure = t.exp;
    // Umgebungslicht für Reflexionen
    const es = new THREE.Scene(); const sk = sky.clone(); es.add(sk);
    const lowSky = sky.geometry; void lowSky;
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(es, .04);
    scene.environment = envRT.texture;
  }

  // ---------- Einstellungen ----------
  let SET = { quality: 2, shadows: 1, sfx: 70, amb: 50, cam: 100, inv: 0, nums: 1, fps: 0 };
  function applySettings(s) {
    SET = Object.assign(SET, s);
    const dpr = window.devicePixelRatio || 1;
    renderer.setPixelRatio([.7, 1, Math.min(dpr, 1.5), Math.min(dpr, 2)][SET.quality]);
    const sh = +SET.shadows === 1;
    if (renderer.shadowMap.enabled !== sh) { renderer.shadowMap.enabled = sh; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); }
    const ms = [1024, 1024, 2048, 4096][SET.quality];
    if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    SFX.setVol(SET.sfx / 100, SET.amb / 100);
    resize();
  }
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  // ---------- Kamera ----------
  const cam = { tx: 0, tz: 0, yaw: .5, pitch: .95, dist: 70, cx: 0, cz: 0, cyaw: .5, cpitch: .95, cdist: 70, orbit: false };
  const BOUNDS = { x0: -52, x1: 62, z0: -38, z1: 38 };
  function updateCamera(dt) {
    const k = 1 - Math.exp(-dt * 9);
    if (cam.orbit) cam.yaw += dt * .05;
    cam.tx = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, cam.tx)); cam.tz = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, cam.tz));
    cam.dist = Math.max(10, Math.min(120, cam.dist)); cam.pitch = Math.max(.28, Math.min(1.45, cam.pitch));
    cam.cx += (cam.tx - cam.cx) * k; cam.cz += (cam.tz - cam.cz) * k;
    cam.cyaw += (cam.yaw - cam.cyaw) * k; cam.cpitch += (cam.pitch - cam.cpitch) * k; cam.cdist += (cam.dist - cam.cdist) * k;
    const cp = Math.cos(cam.cpitch);
    camera.position.set(cam.cx + Math.sin(cam.cyaw) * cp * cam.cdist, Math.sin(cam.cpitch) * cam.cdist, cam.cz + Math.cos(cam.cyaw) * cp * cam.cdist);
    camera.lookAt(cam.cx, 0, cam.cz);
    sky.position.copy(camera.position);
  }

  // ---------- Hilfsfunktionen ----------
  const levelGroup = new THREE.Group(); scene.add(levelGroup);
  const fxGroup = new THREE.Group(); scene.add(fxGroup);
  let disposables = [];
  function track(o) { disposables.push(o); return o; }
  function disposeLevel() {
    while (levelGroup.children.length) levelGroup.remove(levelGroup.children[0]);
    disposables.forEach(d => d.dispose && d.dispose()); disposables = [];
  }
  function ribbon(pts, width, offset, y, vLen) {
    const pos = [], uv = [], idx = [];
    let acc = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let d1x = p[0] - a[0], d1z = p[1] - a[1], d2x = b[0] - p[0], d2z = b[1] - p[1];
      let l1 = Math.hypot(d1x, d1z) || 1, l2 = Math.hypot(d2x, d2z) || 1;
      if (i === 0) { d1x = d2x; d1z = d2z; l1 = l2; }
      if (i === pts.length - 1) { d2x = d1x; d2z = d1z; l2 = l1; }
      const n1x = -d1z / l1, n1z = d1x / l1, n2x = -d2z / l2, n2z = d2x / l2;
      let nx = n1x + n2x, nz = n1z + n2z; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
      const mit = 1 / Math.max(.3, nx * n1x + nz * n1z);
      const o1 = (offset + width / 2) * mit, o2 = (offset - width / 2) * mit;
      pos.push(p[0] + nx * o1, y, p[1] + nz * o1, p[0] + nx * o2, y, p[1] + nz * o2);
      uv.push(0, acc / vLen, 1, acc / vLen);
      if (i < pts.length - 1) { acc += Math.hypot(b[0] - p[0], b[1] - p[1]); const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return track(g);
  }
  function distToSeg(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - ax - dx * t, pz - az - dz * t);
  }

  // ---------- Pfade ----------
  let PATHS = [];
  function buildPaths(lv) {
    PATHS = lv.paths.map(pts => {
      const segs = []; let len = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az);
        segs.push({ ax, az, bx, bz, l, s: len, dx: (bx - ax) / l, dz: (bz - az) / l }); len += l;
      }
      return { pts, segs, len, join: null, joinD: 0 };
    });
    for (let i = 1; i < PATHS.length; i++) {
      const end = PATHS[i].pts[PATHS[i].pts.length - 1];
      const p0 = PATHS[0]; let best = 1e9, bd = 0;
      for (const s of p0.segs) {
        const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz;
        const t = Math.max(0, Math.min(1, ((end[0] - s.ax) * dx + (end[1] - s.az) * dz) / l2));
        const d = Math.hypot(end[0] - s.ax - dx * t, end[1] - s.az - dz * t);
        if (d < best) { best = d; bd = s.s + s.l * t; }
      }
      PATHS[i].join = 0; PATHS[i].joinD = bd;
    }
  }
  function pathPos(p, d, out) {
    const segs = p.segs; let s = segs[segs.length - 1];
    for (let i = 0; i < segs.length; i++) if (d <= segs[i].s + segs[i].l) { s = segs[i]; break; }
    const t = Math.max(0, Math.min(s.l, d - s.s));
    out.x = s.ax + s.dx * t; out.z = s.az + s.dz * t; out.dx = s.dx; out.dz = s.dz;
    // weiche Kurven: Richtung zum nächsten Segment überblenden
    const rem = s.l - t, idx = segs.indexOf(s);
    if (rem < 2 && idx < segs.length - 1) { const n = segs[idx + 1], k = (2 - rem) / 4; out.dx = s.dx * (1 - k) + n.dx * k; out.dz = s.dz * (1 - k) + n.dz * k; }
    if (t < 2 && idx > 0) { const n = segs[idx - 1], k = (2 - t) / 4; out.dx = s.dx * (1 - k) + n.dx * k; out.dz = s.dz * (1 - k) + n.dz * k; }
    const l = Math.hypot(out.dx, out.dz); out.dx /= l; out.dz /= l;
    return out;
  }
  function onPath(x, z, margin) {
    for (const p of PATHS) for (const s of p.segs) if (distToSeg(x, z, s.ax, s.az, s.bx, s.bz) < margin) return true;
    return false;
  }
  function pathDist(x, z) {
    let m = 1e9;
    for (const p of PATHS) for (const s of p.segs) m = Math.min(m, distToSeg(x, z, s.ax, s.az, s.bx, s.bz));
    return m;
  }

  // ---------- Level aufbauen ----------
  let obstacles = [], sirenMats = [], LV = null, levelIdx = 0, goalPos = new V3();
  function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  function buildLevel(idx) {
    disposeLevel(); obstacles = []; sirenMats = [];
    const lv = LV = DATA.LEVELS[idx]; levelIdx = idx;
    applyTime(lv.time);
    buildPaths(lv);
    const night = TIME.night;
    const R = seeded(1234 + idx * 777);
    // Boden
    const gt = lv.ground === 'grass' ? TEX.grass(4) : lv.ground === 'cobble' ? TEX.cobble(2) : lv.ground === 'asphalt' ? TEX.paving(3, '#8d8b88') : TEX.paving(1, '#a49d92');
    const gtex = track(TEX.tex(gt, 60, 50));
    const ground = new THREE.Mesh(track(new THREE.PlaneGeometry(420, 340)), track(new THREE.MeshStandardMaterial({ map: gtex, roughness: .92, color: night ? '#9aa0ad' : '#ffffff' })));
    ground.rotation.x = -PI / 2; ground.receiveShadow = true; levelGroup.add(ground);
    // Straßen
    const roadT = track(TEX.tex(TEX.road(), 1, 1));
    const roadM = track(new THREE.MeshStandardMaterial({ map: roadT, roughness: .75, metalness: .05, side: THREE.DoubleSide }));
    const curbM = track(new THREE.MeshStandardMaterial({ map: track(TEX.tex(TEX.curb(), 1, 1)), roughness: .7, side: THREE.DoubleSide }));
    const walkM = track(new THREE.MeshStandardMaterial({ map: track(TEX.tex(TEX.paving(5, '#b3ada4'), 1, 1)), roughness: .85, side: THREE.DoubleSide }));
    lv.paths.forEach((pts, i) => {
      const ext = pts.slice();
      if (i === 0) { const l = pts[pts.length - 1]; ext.push([lv.goal.x - (lv.goal.type === 'stadium' ? 15 : 5), l[1]]); }
      const pre = [[pts[0][0] - 20, pts[0][1]], ...ext];
      const y = .025 + i * .004;
      if (lv.ground !== 'paving') { const w = new THREE.Mesh(ribbon(pre, 7.4, 0, y - .006, 8), walkM); w.receiveShadow = true; levelGroup.add(w); }
      const r = new THREE.Mesh(ribbon(pre, 4, 0, y, 8), roadM); r.receiveShadow = true; levelGroup.add(r);
      for (const sd of [-1, 1]) { const c = new THREE.Mesh(ribbon(pre, .32, sd * 2.15, y + .03, 3), curbM); c.receiveShadow = true; levelGroup.add(c); }
    });
    // Ziel
    const G = lv.goal; goalPos.set(G.x, 0, G.z);
    if (G.type === 'stadium') {
      const st = MODELS.stadium(lv.club, night); st.position.set(G.x, 0, G.z); levelGroup.add(st);
      const sg = st.userData.sign; sg.position.set(-16.7, 6.5, 0); sg.rotation.y = -PI / 2; sg.scale.set(.9, .9, .9);
      obstacles.push({ x: G.x, z: G.z, r: 18 });
      if (night) { lampLights[4].position.set(G.x, 24, G.z); lampLights[4].intensity = 2.2; lampLights[4].distance = 70; lampLights[4].color.set('#eaf2ff'); }
    } else {
      const b = MODELS.goalBuilding(G.name, night); b.position.set(G.x, 0, G.z); b.rotation.y = G.rot || 0; levelGroup.add(b);
      obstacles.push({ x: G.x, z: G.z, r: 10 });
    }
    // Polizei-Absperrung am Ziel
    const endP = lv.paths[0][lv.paths[0].length - 1];
    for (const sd of [-1, 1]) {
      const pc = MODELS.policeCar(); pc.position.set(endP[0] + 2, 0, endP[1] + sd * 4.6); pc.rotation.y = sd * .5 + PI / 2; levelGroup.add(pc);
      sirenMats.push(...pc.userData.lights); obstacles.push({ x: pc.position.x, z: pc.position.z, r: 2.4 });
      const f = MODELS.fence(6.6); f.position.set(endP[0] - 1.5, 0, endP[1] + sd * 3.4); levelGroup.add(f);
    }
    // Fanbusse am Start
    lv.paths.forEach((pts, i) => {
      const b = MODELS.bus(lv.club); b.position.set(pts[0][0] - 6, 0, pts[0][1] + 4.5); b.rotation.y = PI / 2; levelGroup.add(b);
      const b2 = MODELS.bus(lv.club); b2.position.set(pts[0][0] - 19, 0, pts[0][1] - 4.5); b2.rotation.y = PI / 2; levelGroup.add(b2);
    });
    // Gebäude
    const blds = [];
    const tryB = (x, z, w, d) => {
      const r = Math.hypot(w, d) / 2;
      if (pathDist(x, z) < r + (Math.abs(x) < 46 && Math.abs(z) < 31 ? 9 : 4)) return false;
      if (Math.hypot(x - G.x, z - G.z) < r + (G.type === 'stadium' ? 19 : 12)) return false;
      for (const b of blds) if (Math.abs(b.x - x) < (b.w + w) / 2 + 1.5 && Math.abs(b.z - z) < (b.d + d) / 2 + 1.5) return false;
      blds.push({ x, z, w, d }); return true;
    };
    for (let i = 0; i < 260 && blds.length < 46; i++) {
      const x = -90 + R() * 190, z = -70 + R() * 140;
      const w = 8 + R() * 10, d = 7 + R() * 8;
      if (tryB(x, z, w, d)) {
        const h = lv.style === 'old' ? 8 + R() * 7 : 9 + R() * 22;
        const b = MODELS.building(w, d, h, lv.style, (R() * 50) | 0, night);
        b.position.set(x, 0, z); levelGroup.add(b);
        obstacles.push({ x, z, r: Math.hypot(w, d) / 2 });
      }
    }
    // Requisiten an der Straße
    const placed = [];
    const freeSpot = (x, z, r) => {
      if (Math.abs(x) > 50 || Math.abs(z) > 36) return false;
      for (const o of obstacles) if (Math.hypot(o.x - x, o.z - z) < o.r + r) return false;
      return true;
    };
    lv.paths.forEach(pts => {
      const p = PATHS[lv.paths.indexOf(pts)];
      for (let d = 6; d < p.len; d += 13) {
        const q = pathPos(p, d, {});
        const sd = (Math.floor(d / 13) % 2) ? 1 : -1;
        const x = q.x - q.dz * sd * 3.1, z = q.z + q.dx * sd * 3.1;
        if (!freeSpot(x, z, .8) || onPath(x, z, 2.6)) continue;
        const l = MODELS.lamp(night); l.position.set(x, 0, z); l.rotation.y = Math.atan2(q.dz * sd, -q.dx * sd); levelGroup.add(l);
        obstacles.push({ x, z, r: .5 }); placed.push(l);
      }
    });
    if (night) {
      const pick = placed.filter((_, i) => i % Math.max(1, Math.floor(placed.length / 4)) === 0).slice(0, 4);
      lampLights.forEach((L, i) => { if (i < 4) { const lp = pick[i]; if (lp) { lp.updateMatrixWorld(); L.position.copy(lp.localToWorld(lp.userData.bulb.clone())); L.intensity = 1.6; L.distance = 22; L.color.set('#ffcf8a'); } else L.intensity = 0; } });
    } else lampLights.forEach(L => L.intensity = 0);
    // Bäume, Autos, Bänke
    const nTrees = lv.ground === 'grass' ? 70 : 26;
    for (let i = 0, n = 0; i < 600 && n < nTrees; i++) {
      const x = -60 + R() * 125, z = -45 + R() * 90;
      if (pathDist(x, z) < 4.5) continue;
      if (!freeSpot(x, z, 1.4) && Math.abs(x) < 50 && Math.abs(z) < 36) continue;
      let ok = true; for (const o of obstacles) if (Math.hypot(o.x - x, o.z - z) < o.r + 1.4) { ok = false; break; }
      if (!ok) continue;
      // Bäume nicht mitten ins Baufeld setzen
      if (pathDist(x, z) < 9 && R() < .75) continue;
      const t = MODELS.tree(.8 + R() * .6); t.position.set(x, 0, z); t.rotation.y = R() * 6; levelGroup.add(t);
      obstacles.push({ x, z, r: 1.3 }); n++;
    }
    for (let i = 0, n = 0; i < 300 && n < 14; i++) {
      const x = -50 + R() * 100, z = -36 + R() * 72;
      const pd = pathDist(x, z); if (pd < 10 || pd > 16) continue;
      let ok = true; for (const o of obstacles) if (Math.hypot(o.x - x, o.z - z) < o.r + 2.6) { ok = false; break; }
      if (!ok) continue;
      const c = MODELS.car(); c.position.set(x, 0, z); c.rotation.y = R() < .5 ? 0 : PI / 2; levelGroup.add(c);
      obstacles.push({ x, z, r: 2.4 }); n++;
    }
    for (let i = 0, n = 0; i < 200 && n < 10; i++) {
      const x = -46 + R() * 92, z = -32 + R() * 64;
      const pd = pathDist(x, z); if (pd < 3.6 || pd > 5) continue;
      if (!freeSpot(x, z, 1)) continue;
      const b = R() < .6 ? MODELS.bench() : MODELS.bin(); b.position.set(x, 0, z); b.rotation.y = R() * 6; levelGroup.add(b);
      obstacles.push({ x, z, r: .9 }); n++;
    }
    // Sonne & Schattenbereich
    sun.position.set(...TIME.dir).normalize().multiplyScalar(150).add(new V3(5, 0, 0)); sun.target.position.set(5, 0, 0);
    sun.shadow.camera.updateProjectionMatrix();
  }

  // ---------- Partikel ----------
  const spritePools = {};
  function makeKind(k) {
    const defs = {
      flash: { map: TEX.flash(), add: true }, glow: { map: TEX.glow(), add: true }, red: { map: TEX.glow('255,70,30'), add: true },
      smoke: { map: TEX.smoke(), add: false }, water: { map: TEX.glow('220,235,255'), add: false }, spark: { map: TEX.glow('255,230,170'), add: true }
    };
    const d = defs[k]; d.tex = TEX.tex(d.map); return d;
  }
  const particles = [];
  function sprite(kind) {
    const pool = spritePools[kind] || (spritePools[kind] = { def: makeKind(kind), free: [] });
    let s = pool.free.pop();
    if (!s) {
      s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pool.def.tex, transparent: true, depthWrite: false, blending: pool.def.add ? THREE.AdditiveBlending : THREE.NormalBlending }));
      s.userData.kind = kind;
    }
    s.visible = true; fxGroup.add(s);
    return s;
  }
  function emit(kind, pos, o) {
    const s = sprite(kind);
    s.position.copy(pos); s.material.color.set(o.color || '#ffffff'); s.material.opacity = o.op != null ? o.op : 1; s.material.rotation = Math.random() * 6;
    s.scale.setScalar(o.size || 1);
    particles.push({ s, v: o.v ? o.v.clone() : new V3(), life: o.life || .3, t: 0, grow: o.grow || 0, g: o.g || 0, op: s.material.opacity, size: o.size || 1, drag: o.drag || 0, spin: o.spin || 0 });
  }
  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.t += dt;
      if (p.t >= p.life) { fxGroup.remove(p.s); spritePools[p.s.userData.kind].free.push(p.s); particles.splice(i, 1); continue; }
      p.v.y -= p.g * dt; if (p.drag) p.v.multiplyScalar(1 - p.drag * dt);
      p.s.position.addScaledVector(p.v, dt);
      const k = p.t / p.life;
      p.s.scale.setScalar(p.size * (1 + p.grow * k));
      p.s.material.opacity = p.op * (1 - k * k);
      p.s.material.rotation += p.spin * dt;
    }
  }
  // Leuchtspur
  const tracerGeo = new THREE.BoxGeometry(.035, .035, 1); tracerGeo.translate(0, 0, .5);
  const tracerMat = new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const tracers = [], tracerFree = [];
  function tracer(a, b) {
    const m = tracerFree.pop() || new THREE.Mesh(tracerGeo, tracerMat);
    m.position.copy(a); m.lookAt(b); m.scale.set(1, 1, a.distanceTo(b)); fxGroup.add(m);
    tracers.push({ m, t: 0 });
  }
  function flashLight(pos, col) {
    const L = flashLights[flashIdx = (flashIdx + 1) % flashLights.length];
    L.position.copy(pos); L.color.set(col || '#ffc070'); L.intensity = TIME.night ? 3 : 1.6;
  }

  // ---------- Schwebende Texte ----------
  const fxLayer = document.getElementById('fx');
  const texts = [], textFree = [];
  function floatText(pos, str, cls) {
    if (texts.length > 40) return;
    const el = textFree.pop() || document.createElement('div');
    el.className = 'ft ' + (cls || ''); el.textContent = str; fxLayer.appendChild(el);
    texts.push({ el, p: pos.clone(), t: 0 });
  }
  function updateTexts(dt) {
    const w = innerWidth / 2, h = innerHeight / 2;
    for (let i = texts.length - 1; i >= 0; i--) {
      const T = texts[i]; T.t += dt; T.p.y += dt * 1.2;
      if (T.t > 1.1) { T.el.remove(); textFree.push(T.el); texts.splice(i, 1); continue; }
      tmp.copy(T.p).project(camera);
      if (tmp.z > 1) { T.el.style.opacity = 0; continue; }
      T.el.style.opacity = Math.min(1, (1.1 - T.t) * 3);
      T.el.style.transform = `translate(${(tmp.x * w + w).toFixed(1)}px,${(-tmp.y * h + h).toFixed(1)}px) translate(-50%,-50%)`;
    }
  }

  // ---------- Lebensbalken ----------
  const barGeo = new THREE.PlaneGeometry(1, .12);
  const barBg = new THREE.MeshBasicMaterial({ color: '#111', transparent: true, opacity: .75, depthTest: false, fog: false });
  const barCols = ['#3ddc84', '#ffd43b', '#ff4d4d'].map(c => new THREE.MeshBasicMaterial({ color: c, depthTest: false, fog: false }));
  const barBoss = new THREE.MeshBasicMaterial({ color: '#ff3cac', depthTest: false, fog: false });
  function makeBar(w) {
    const g = new THREE.Group();
    const bg = new THREE.Mesh(barGeo, barBg); bg.scale.x = w + .06; bg.scale.y = 1.4; bg.renderOrder = 10; g.add(bg);
    const f = new THREE.Mesh(barGeo, barCols[0]); f.scale.x = w; f.renderOrder = 11; f.position.z = .001; g.add(f);
    g.userData = { f, w }; g.visible = false;
    return g;
  }

  // ---------- Menschen "backen" (weniger Draw-Calls) ----------
  const bakedMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: .02, map: TEX.tex(TEX.fabric(), 2, 2, false) });
  function bake(h) {
    const groups = ['hips', 'torso', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR'];
    h.geos = [];
    for (const k of groups) {
      const bone = h.p[k];
      const list = bone.children.filter(c => c.isMesh && MODELS.bakeable(c.material));
      if (list.length < 1) continue;
      let nv = 0, ni = 0;
      for (const m of list) { nv += m.geometry.attributes.position.count; ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count; }
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), UVA = new Float32Array(nv * 2), C = new Float32Array(nv * 3), I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
      let vo = 0, io = 0;
      for (const m of list) {
        m.updateMatrix();
        const g = m.geometry, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
        const nm = new THREE.Matrix3().getNormalMatrix(m.matrix);
        const col = m.material.color;
        for (let i = 0; i < pa.count; i++) {
          tmp.fromBufferAttribute(pa, i).applyMatrix4(m.matrix); P.set([tmp.x, tmp.y, tmp.z], (vo + i) * 3);
          tmp.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); N.set([tmp.x, tmp.y, tmp.z], (vo + i) * 3);
          if (ua) { UVA[(vo + i) * 2] = ua.getX(i); UVA[(vo + i) * 2 + 1] = ua.getY(i); }
          C[(vo + i) * 3] = col.r; C[(vo + i) * 3 + 1] = col.g; C[(vo + i) * 3 + 2] = col.b;
        }
        if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i++) I[io + i] = ix[i] + vo; io += ix.length; }
        else { for (let i = 0; i < pa.count; i++) I[io + i] = vo + i; io += pa.count; }
        vo += pa.count;
        bone.remove(m);
      }
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.BufferAttribute(P, 3)); bg.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      bg.setAttribute('uv', new THREE.BufferAttribute(UVA, 2)); bg.setAttribute('color', new THREE.BufferAttribute(C, 3));
      bg.setIndex(new THREE.BufferAttribute(I, 1));
      const mm = new THREE.Mesh(bg, bakedMat); mm.castShadow = true; bone.add(mm); h.geos.push(bg);
    }
    return h;
  }

  // ---------- Zustand ----------
  const S = {
    mode: 'none', demo: false, paused: false, speed: 1, money: 0, lives: 0, wave: 0, waves: [], spawnQ: [], spawnT: 0, waveActive: false,
    countdown: -1, enemies: [], towers: [], shots: [], clouds: [], flares: [], placing: null, selected: null, hover: null,
    stats: { arrests: 0, leaks: 0, earned: 0, spent: 0, dmg: 0 }, over: false, time: 0, prog: null
  };
  const hooks = { hud() {}, toast() {}, select() {}, end() {}, banner() {} };

  function gear(id) { return (S.prog && S.prog.gear && S.prog.gear[id]) || 0; }
  function stat(t) {
    const d = U[t.type], l = t.lvl - 1;
    return {
      dmg: d.dmg * (1 + .4 * l) * (1 + .08 * gear('ausr')),
      range: d.range * (1 + .1 * l) * (1 + .06 * gear('funk')),
      rate: d.rate * (1 + .15 * l),
      splash: (d.splash || 0) * (1 + .1 * l), slow: d.slow ? Math.min(.8, d.slow + .05 * l) : 0, stun: (d.stun || 0) * (1 + .15 * l)
    };
  }
  function upCost(t) { return Math.round(U[t.type].cost * (.65 + .3 * (t.lvl - 1)) * (1 - .08 * gear('train')) / 5) * 5; }

  // ---------- Gegner ----------
  function spawnEnemy(type, hpM, rewM, pathIdx) {
    const def = E[type];
    const h = bake(MODELS.hooligan(type, LV.club));
    const p = PATHS[pathIdx];
    const e = { type, def, h, hp: def.hp * hpM, maxHp: def.hp * hpM, speed: def.speed * (.9 + Math.random() * .2), path: p, pi: pathIdx, d: 0, lat: (Math.random() - .5) * 2.2, slowT: 0, slowV: 0, stunT: 0, state: 'walk', reward: Math.round(def.reward * rewM * (1 + .1 * gear('zug'))), throwCD: 3 + Math.random() * 3, pos: new V3(), yaw: 0, arrT: 0, act: 0, boost: 0 };
    e.bar = makeBar(def.boss ? 1.6 : .9); if (def.boss) e.bar.userData.f.material = barBoss;
    e.h.root.add(e.bar); e.bar.position.y = (def.boss ? 2.35 : 2.15); e.bar.scale.setScalar(1 / (e.h.root.scale.x));
    const q = pathPos(p, 0, {});
    e.pos.set(q.x, 0, q.z); e.h.root.position.copy(e.pos);
    if (!(SET.quality >= 2)) e.h.root.traverse(o => { if (o.isMesh) o.castShadow = false; });
    scene.add(e.h.root); S.enemies.push(e);
    return e;
  }
  function removeEnemy(e) {
    scene.remove(e.h.root); e.h.geos.forEach(g => g.dispose());
    const i = S.enemies.indexOf(e); if (i >= 0) S.enemies.splice(i, 1);
  }
  function remaining(e) { return (e.path.len - e.d) + (e.path.join != null ? PATHS[0].len - e.path.joinD : 0); }
  function hit(e, dmg, t, silent) {
    if (e.state !== 'walk') return;
    const d = dmg * (1 - (e.def.armor || 0));
    e.hp -= d; S.stats.dmg += d; if (t) t.dealt = (t.dealt || 0) + d;
    if (!silent && SET.nums && !S.demo && Math.random() < .5) floatText(tmp3.copy(e.pos).setY(2.1 * e.h.root.scale.x), Math.round(d) + '', '');
    if (e.hp <= 0) arrest(e);
  }
  function arrest(e) {
    e.state = 'arrest'; e.h.st.mode = 'arrest'; e.h.st.speed = 0; e.bar.visible = false;
    if (e.h.flareSprite) e.h.flareSprite.visible = false;
    if (S.demo) return;
    S.money += e.reward; S.stats.earned += e.reward; S.stats.arrests++;
    floatText(tmp3.copy(e.pos).setY(2.4), '+' + e.reward + ' €', 'g');
    if (e.def.boss) { floatText(tmp3.copy(e.pos).setY(3), 'Anführer festgenommen!', 'a'); SFX.coin(); }
    SFX.arrest(); hooks.hud();
  }
  function slow(e, v, t) { if (e.slowT <= 0 || v >= e.slowV) e.slowV = v; e.slowT = Math.max(e.slowT, t); }
  const pq = {};
  function updateEnemies(dt) {
    for (let i = S.enemies.length - 1; i >= 0; i--) {
      const e = S.enemies[i], h = e.h;
      if (e.state === 'arrest') {
        e.arrT += dt; h.st.arrest = e.arrT;
        if (e.arrT > 2.4) h.root.position.y = -(e.arrT - 2.4) * 1.2;
        if (e.arrT > 3.6) removeEnemy(e);
        MODELS.animate(h, dt); continue;
      }
      e.slowT -= dt; e.stunT -= dt;
      let sp = e.speed * (e.slowT > 0 ? 1 - e.slowV : 1) * (e.boost > 0 ? 1.25 : 1);
      e.boost -= dt;
      if (e.stunT > 0) sp = 0;
      if (e.act > 0) sp *= .25;
      e.d += sp * dt;
      if (e.d >= e.path.len) {
        if (e.path.join != null) { e.d = e.path.joinD + (e.d - e.path.len); e.path = PATHS[0]; }
        else { leak(e); continue; }
      }
      pathPos(e.path, e.d, pq);
      const tx = pq.x - pq.dz * e.lat, tz = pq.z + pq.dx * e.lat;
      e.pos.x += (tx - e.pos.x) * Math.min(1, dt * 8); e.pos.z += (tz - e.pos.z) * Math.min(1, dt * 8);
      const yaw = Math.atan2(pq.dx, pq.dz);
      let dy = yaw - e.yaw; while (dy > PI) dy -= 2 * PI; while (dy < -PI) dy += 2 * PI;
      e.yaw += dy * Math.min(1, dt * 7);
      h.root.position.set(e.pos.x, 0, e.pos.z); h.root.rotation.y = e.yaw;
      h.st.speed = sp;
      // Aktionen
      if (e.act > 0) { e.act -= dt; h.st.k = 1 - e.act / .7; if (e.act <= .28 && !e.thrown) { e.thrown = true; throwFlare(e); } if (e.act <= 0) h.st.mode = 'idle'; }
      else if (e.stunT > 0) h.st.mode = 'stun';
      else if (e.type === 'boss') h.st.mode = 'cheer';
      else if (h.st.mode === 'stun') h.st.mode = 'idle';
      if (e.def.throws && !S.demo) {
        e.throwCD -= dt;
        if (e.throwCD <= 0 && e.stunT <= 0) {
          let best = null, bd = 8.5;
          for (const t of S.towers) { if (U[t.type].air || t.stunT > 0) continue; const d = Math.hypot(t.x - e.pos.x, t.z - e.pos.z); if (d < bd) { bd = d; best = t; } }
          if (best) { e.target = best; e.act = .7; e.thrown = false; h.st.mode = 'throw'; e.throwCD = 6 + Math.random() * 2; }
          else e.throwCD = .5;
        }
      }
      if (e.type === 'boss') for (const o of S.enemies) if (o !== e && Math.abs(o.pos.x - e.pos.x) < 5 && Math.abs(o.pos.z - e.pos.z) < 5) o.boost = .3;
      if (h.flareSprite) h.flareSprite.material.opacity = .7 + Math.random() * .3;
      if (e.hp < e.maxHp) {
        e.bar.visible = true; const r = Math.max(0, e.hp / e.maxHp), f = e.bar.userData.f, w = e.bar.userData.w;
        f.scale.x = w * r; f.position.x = -w * (1 - r) / 2;
        if (!e.def.boss) f.material = barCols[r > .6 ? 0 : r > .3 ? 1 : 2];
        e.bar.quaternion.copy(h.root.quaternion).invert().multiply(camera.quaternion);
      }
      MODELS.animate(h, dt);
    }
  }
  function leak(e) {
    removeEnemy(e);
    if (S.demo) return;
    S.lives -= e.def.lives; S.stats.leaks++;
    SFX.leak(); hooks.toast(e.def.boss ? 'Der Anführer ist durchgebrochen!' : 'Hooligans durchgebrochen! −' + e.def.lives + ' Ordnung', true);
    if (S.lives <= 0 && !S.over) { S.lives = 0; finish(false); }
    hooks.hud();
  }
  function throwFlare(e) {
    const t = e.target; if (!t || S.towers.indexOf(t) < 0) return;
    e.h.p.handR.getWorldPosition(tmp);
    S.flares.push({ a: tmp.clone(), b: new V3(t.x + (Math.random() - .5), .2, t.z + (Math.random() - .5)), t: 0, T: .9, tower: t });
    SFX.throwF();
  }

  // ---------- Einheiten ----------
  function canPlace(type, x, z) {
    const big = U[type].big;
    if (x < -45 || x > 45 || z < -31 || z > 31) return false;
    if (onPath(x, z, big ? 3.6 : 2.6)) return false;
    for (const o of obstacles) if (Math.hypot(o.x - x, o.z - z) < o.r + (big ? 1.6 : .9)) return false;
    for (const t of S.towers) { const r = (U[t.type].big ? 1.9 : 1) + (big ? 1.9 : 1); if (Math.hypot(t.x - x, t.z - z) < r - .05) return false; }
    return true;
  }
  function makeTower(type, x, z, lvl) {
    const d = U[type];
    const t = { type, x, z, lvl: lvl || 1, cd: Math.random() * .5, mode: 'first', stunT: 0, yaw: 0, spent: d.cost, dealt: 0, swingT: 0 };
    const root = new THREE.Group(); root.position.set(x, 0, z); t.root = root;
    if (!d.big && !d.air) { const pd = MODELS.pad(); root.add(pd); t.pad = pd; }
    if (type === 'wawe') { const v = MODELS.waterCannon(); v.rotation.y = roadYaw(x, z); root.add(v); t.veh = v; sirenMats.push(...v.userData.lights); t.muzzle = v.userData.muzzle; }
    else if (type === 'heli') {
      const pd = MODELS.pad(); pd.scale.setScalar(1.3); root.add(pd); t.pad = pd;
      const hm = new THREE.Mesh(new THREE.CircleGeometry(.8, 24), new THREE.MeshBasicMaterial({ color: '#e8c52a', transparent: true, opacity: .8 })); hm.rotation.x = -PI / 2; hm.position.y = .13; root.add(hm);
      const v = MODELS.helicopter(); v.position.y = 9; root.add(v); t.veh = v; t.muzzle = v.userData.muzzle;
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(.15, 2.2, 9, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: TIME.night ? .12 : .035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      cone.geometry.translate(0, -4.5, 0); v.add(cone); cone.position.set(0, -.75, 1.05); t.cone = cone;
    } else {
      const h = bake(MODELS.police(type)); h.root.position.y = .12; root.add(h.root); t.h = h; t.muzzle = h.muzzle;
    }
    scene.add(root);
    setTowerLevelLook(t);
    return t;
  }
  function setTowerLevelLook(t) {
    if (!t.pad) return;
    const cols = ['#e8c52a', '#f08a1a', '#e33b3b', '#b04cff'];
    const ring = t.pad.userData.ring;
    ring.material = MODELS.mat('ringlv' + t.lvl, { color: cols[t.lvl - 1], emissive: cols[t.lvl - 1], emissiveIntensity: .25, roughness: .4 });
    // Rangabzeichen (Sterne) auf der Platte
    if (t.badge) t.root.remove(t.badge);
    const g = new THREE.Group();
    for (let i = 0; i < t.lvl - 1; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(.11, 0), MODELS.mat('rankstar', { color: '#ffd43b', metalness: .8, roughness: .3, emissive: '#553300' }));
      s.position.set(-.18 * (t.lvl - 2) / 1 + i * .36 - 0, .16, -.85); s.scale.y = .4; g.add(s);
    }
    t.badge = g; t.root.add(g);
  }
  function placeTower(type, x, z) {
    const d = U[type];
    if (S.money < d.cost || !canPlace(type, x, z)) return false;
    S.money -= d.cost; S.stats.spent += d.cost;
    const t = makeTower(type, x, z); S.towers.push(t);
    for (let i = 0; i < 10; i++) emit('smoke', tmp.set(x + (Math.random() - .5) * 2, .3, z + (Math.random() - .5) * 2), { size: 1.4, grow: 1.5, life: .8, op: .35, color: '#d8d2c8', v: new V3((Math.random() - .5) * 2, .8, (Math.random() - .5) * 2) });
    SFX.place(); hooks.hud();
    return t;
  }
  function removeTower(t) {
    scene.remove(t.root); if (t.h) t.h.geos.forEach(g => g.dispose());
    if (t.veh && t.veh.userData.lights) sirenMats = sirenMats.filter(m => t.veh.userData.lights.indexOf(m) < 0);
    if (t.watering) { SFX.water(false); t.watering = false; }
    const i = S.towers.indexOf(t); if (i >= 0) S.towers.splice(i, 1);
  }
  function findTarget(t, range) {
    let best = null, bv = 1e9;
    for (const e of S.enemies) {
      if (e.state !== 'walk') continue;
      const d = Math.hypot(e.pos.x - t.x, e.pos.z - t.z);
      if (d > range) continue;
      const v = t.mode === 'first' ? remaining(e) : t.mode === 'strong' ? -e.hp : d;
      if (v < bv) { bv = v; best = e; }
    }
    return best;
  }
  function turnTo(t, obj, x, z, dt, rate = 10) {
    const want = Math.atan2(x - t.x, z - t.z);
    let d = want - t.yaw; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI;
    t.yaw += d * Math.min(1, dt * rate); obj.rotation.y = t.yaw;
    return Math.abs(d) < .25;
  }
  function chest(e) { return tmp2.set(e.pos.x, 1.25 * e.h.root.scale.x, e.pos.z); }
  function updateTowers(dt) {
    for (const t of S.towers) {
      const d = U[t.type], st = stat(t);
      t.cd -= dt; t.stunT -= dt;
      if (t.h) t.h.st.speed = 0;
      if (t.stunT > 0) {
        if (t.h) { t.h.st.mode = 'stun'; MODELS.animate(t.h, dt); }
        if (Math.random() < dt * 6) emit('smoke', tmp.set(t.x + (Math.random() - .5), .4 + Math.random() * 1.6, t.z + (Math.random() - .5)), { size: 1, grow: 2, life: 1, op: .5, color: '#ff8a70', v: new V3(0, .8, 0) });
        if (t.watering) { t.watering = false; SFX.water(false); }
        continue;
      }
      const tg = findTarget(t, st.range);
      if (t.type === 'heli') updateHeli(t, tg, st, dt);
      else if (t.type === 'wawe') updateWater(t, tg, st, dt);
      else {
        const h = t.h;
        if (tg) {
          const ok = turnTo(t, h.root, tg.pos.x, tg.pos.z, dt);
          if (d.type === 'melee') {
            if (t.swingT > 0) {
              t.swingT -= dt; h.st.mode = 'swing'; h.st.k = 1 - t.swingT / .55;
              if (!t.hitDone && h.st.k > .62) { t.hitDone = true; meleeHit(t, tg, st); }
            } else if (t.cd <= 0 && ok) { t.swingT = .55; t.hitDone = false; t.cd = 1 / st.rate; SFX.swing(); }
            else h.st.mode = 'idle';
          } else {
            h.st.mode = h.aimMode;
            if (t.cd <= 0 && ok) {
              t.cd = 1 / st.rate;
              if (d.type === 'gas') fireGas(t, tg, st); else fireGun(t, tg, st);
            }
          }
        } else { h.st.mode = d.type === 'melee' ? 'idle' : 'idle'; if (t.swingT > 0) { t.swingT -= dt; h.st.mode = 'swing'; h.st.k = 1 - t.swingT / .55; } }
        MODELS.animate(h, dt);
        if (h.launcher) h.launcher.rotation.x = -.25;
      }
    }
  }
  function muzzlePos(t, out) { t.muzzle.getWorldPosition(out); return out; }
  function fireGun(t, e, st) {
    const m = muzzlePos(t, new V3()), c = chest(e).clone();
    c.x += (Math.random() - .5) * .3; c.y += (Math.random() - .5) * .3; c.z += (Math.random() - .5) * .3;
    tracer(m, c);
    emit('flash', m, { size: t.type === 'heli' ? 1.1 : .75, life: .06 });
    emit('smoke', m, { size: .35, grow: 2.5, life: .5, op: .3, color: '#cccccc', v: new V3(0, .6, 0) });
    emit('spark', c, { size: .45, life: .12 });
    flashLight(m);
    if (t.h) t.h.st.recoil = 1;
    hit(e, st.dmg, t);
    SFX.shot(t.type, camera.position.distanceTo(m));
  }
  function meleeHit(t, e, st) {
    const hitPos = chest(e).clone();
    emit('spark', hitPos, { size: .9, life: .15 });
    for (const o of S.enemies) {
      if (o.state !== 'walk') continue;
      const dd = Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z);
      if (o === e || dd < st.splash) { hit(o, o === e ? st.dmg : st.dmg * .6, t); o.stunT = Math.max(o.stunT, st.stun); o.d = Math.max(0, o.d - .5); }
    }
  }
  function fireGas(t, e, st) {
    const m = muzzlePos(t, new V3());
    const T = .95;
    // Vorhalt: wo ist der Gegner in T Sekunden?
    const q = pathPos(e.path, Math.min(e.path.len, e.d + e.speed * T * (e.slowT > 0 ? 1 - e.slowV : 1)), {});
    const b = new V3(q.x, .1, q.z);
    const can = new THREE.Mesh(gasGeo, gasMat); can.position.copy(m); fxGroup.add(can);
    S.shots.push({ kind: 'gas', a: m, b, t: 0, T, mesh: can, st, tower: t });
    emit('flash', m, { size: .9, life: .08, color: '#ffe0b0' });
    emit('smoke', m, { size: .6, grow: 3, life: .7, op: .4, color: '#dddddd', v: new V3(0, .5, 0) });
    t.h.st.recoil = 1;
    SFX.gas();
  }
  const gasGeo = new THREE.CylinderGeometry(.06, .06, .2, 8);
  const gasMat = new THREE.MeshStandardMaterial({ color: '#555c44', metalness: .5, roughness: .4 });
  function updateHeli(t, tg, st, dt) {
    const v = t.veh;
    t.bob = (t.bob || Math.random() * 9) + dt;
    v.position.y = 9 + Math.sin(t.bob * 1.3) * .35;
    v.userData.rotor.rotation.y += dt * 38; v.userData.tailRotor.rotation.x += dt * 50;
    v.userData.beacon.emissiveIntensity = (Math.sin(t.bob * 8) > .6) ? 2 : .1;
    v.rotation.z = Math.sin(t.bob * .9) * .05;
    if (tg) {
      const ok = turnTo(t, v, tg.pos.x, tg.pos.z, dt, 3);
      v.rotation.x = .12;
      if (t.cone) { tmp.set(tg.pos.x, 0, tg.pos.z); v.updateMatrixWorld(); v.worldToLocal(tmp); tmp.sub(t.cone.position); const L = tmp.length(); t.cone.quaternion.setFromUnitVectors(DOWN, tmp.normalize()); t.cone.scale.set(1, L / 9, 1); }
      if (t.cd <= 0 && ok) { t.cd = 1 / st.rate; fireGun(t, tg, st); }
    } else { v.rotation.x *= .95; t.yaw += dt * .3; v.rotation.y = t.yaw; if (t.cone) { t.cone.rotation.set(.3, 0, 0); t.cone.scale.set(1, 1.2, 1); } }
  }
  const DOWN = new V3(0, -1, 0);
  function roadYaw(x, z) { let best = 1e9, q = { dx: 0, dz: 1 }; for (const p of PATHS) for (const s of p.segs) { const dd = distToSeg(x, z, s.ax, s.az, s.bx, s.bz); if (dd < best) { best = dd; q = s; } } return Math.atan2(q.dx, q.dz); }
  function updateWater(t, tg, st, dt) {
    const v = t.veh, tur = v.userData.turret, pit = v.userData.pitch;
    if (tg) {
      const want = Math.atan2(tg.pos.x - t.x, tg.pos.z - t.z) - v.rotation.y;
      let d = want - tur.rotation.y; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI;
      tur.rotation.y += d * Math.min(1, dt * 5);
      const dist = Math.hypot(tg.pos.x - t.x, tg.pos.z - t.z);
      pit.rotation.x = -(.05 + dist * .012);
      if (Math.abs(d) < .3) {
        if (!t.watering) { t.watering = true; SFX.water(true); }
        const m = muzzlePos(t, new V3()), target = chest(tg).clone(); target.y = 1;
        const T = Math.max(.15, m.distanceTo(target) / 22);
        for (let i = 0; i < 3; i++) {
          const vel = new V3().subVectors(target, m).divideScalar(T); vel.y += 9.8 * .5 * T;
          vel.x += (Math.random() - .5) * 1.2; vel.y += (Math.random() - .5) * 1.2; vel.z += (Math.random() - .5) * 1.2;
          emit('water', m, { size: .35 + Math.random() * .3, grow: 2.2, life: T, g: 9.8, v: vel, op: .7, color: '#dbe9ff' });
        }
        if (Math.random() < .5) emit('water', tmp.copy(target).add(new V3((Math.random() - .5), (Math.random() - .5), (Math.random() - .5))), { size: .8, grow: 2, life: .4, op: .5, color: '#ffffff', v: new V3((Math.random() - .5) * 3, 2, (Math.random() - .5) * 3), g: 6 });
        for (const o of S.enemies) {
          if (o.state !== 'walk') continue;
          if (o === tg || Math.hypot(o.pos.x - tg.pos.x, o.pos.z - tg.pos.z) < 1.6) {
            hit(o, st.dmg * dt * (o === tg ? 1 : .5), t, true); slow(o, st.slow, .5); o.d = Math.max(0, o.d - .45 * dt);
          }
        }
        if (SET.nums && Math.random() < dt * 3) floatText(tmp3.copy(tg.pos).setY(2.2), 'Wasser!', '');
        return;
      }
    }
    if (t.watering) { t.watering = false; SFX.water(false); }
  }
  function updateShots(dt) {
    for (let i = S.shots.length - 1; i >= 0; i--) {
      const s = S.shots[i]; s.t += dt;
      const k = Math.min(1, s.t / s.T);
      s.mesh.position.lerpVectors(s.a, s.b, k); s.mesh.position.y += Math.sin(k * PI) * (2 + s.a.distanceTo(s.b) * .15);
      s.mesh.rotation.x += dt * 14;
      if (Math.random() < .6) emit('smoke', s.mesh.position, { size: .3, grow: 1.5, life: .5, op: .3, color: '#eeeeee' });
      if (k >= 1) {
        fxGroup.remove(s.mesh); S.shots.splice(i, 1);
        S.clouds.push({ x: s.b.x, z: s.b.z, r: s.st.splash, t: U.gas.dur + (s.tower.lvl - 1) * .5, dps: s.st.dmg, slow: s.st.slow, tower: s.tower, puff: 0 });
        SFX.hiss();
        for (let j = 0; j < 14; j++) {
          const a = Math.random() * 6.3, r = Math.random() * s.st.splash * .7;
          emit('smoke', tmp.set(s.b.x + Math.cos(a) * r, .4 + Math.random(), s.b.z + Math.sin(a) * r), { size: 2.4, grow: 1.4, life: 1.8 + Math.random(), op: .5, color: '#e9edd9', v: new V3(Math.cos(a) * 1.5, .3, Math.sin(a) * 1.5), drag: 1.5, spin: .4 });
        }
      }
    }
    for (let i = S.clouds.length - 1; i >= 0; i--) {
      const c = S.clouds[i]; c.t -= dt; c.puff -= dt;
      if (c.puff <= 0) {
        c.puff = .18;
        const a = Math.random() * 6.3, r = Math.random() * c.r * .85;
        emit('smoke', tmp.set(c.x + Math.cos(a) * r, .3 + Math.random() * .8, c.z + Math.sin(a) * r), { size: 2.2 + Math.random(), grow: 1, life: 2.2, op: .38, color: '#e3e8cf', v: new V3((Math.random() - .5) * .6, .25, (Math.random() - .5) * .6), spin: .3 });
      }
      for (const e of S.enemies) {
        if (e.state !== 'walk') continue;
        if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < c.r) { hit(e, c.dps * dt, c.tower, true); slow(e, c.slow, .3); }
      }
      if (c.t <= 0) S.clouds.splice(i, 1);
    }
    for (let i = S.flares.length - 1; i >= 0; i--) {
      const f = S.flares[i]; f.t += dt;
      const k = Math.min(1, f.t / f.T);
      tmp.lerpVectors(f.a, f.b, k); tmp.y += Math.sin(k * PI) * 3;
      emit('red', tmp, { size: .9, life: .15 });
      if (Math.random() < .5) emit('smoke', tmp, { size: .4, grow: 2, life: .6, op: .4, color: '#ff9a80' });
      if (k >= 1) {
        S.flares.splice(i, 1);
        if (S.towers.indexOf(f.tower) >= 0) { f.tower.stunT = 2.2; floatText(tmp3.set(f.tower.x, 2.4, f.tower.z), 'Geblendet!', ''); }
        for (let j = 0; j < 8; j++) emit('red', tmp3.copy(f.b).add(new V3((Math.random() - .5) * .6, .2, (Math.random() - .5) * .6)), { size: 1.4, life: 1.2 + Math.random(), op: .9 });
        flashLight(f.b, '#ff5020');
      }
    }
    for (let i = tracers.length - 1; i >= 0; i--) { const T = tracers[i]; T.t += dt; if (T.t > .05) { fxGroup.remove(T.m); tracerFree.push(T.m); tracers.splice(i, 1); } }
    for (const L of flashLights) L.intensity = Math.max(0, L.intensity - dt * 30);
  }

  // ---------- Wellen ----------
  function startWave() {
    if (S.over || S.wave >= S.waves.length) return;
    if (S.waveActive && S.spawnQ.length) return;
    if (S.waveActive && !S.demo) { const b = 20 + S.wave * 4; S.money += b; floatText(tmp3.set(cam.tx, 3, cam.tz), 'Früh-Bonus +' + b + ' €', 'g'); }
    const w = S.waves[S.wave];
    let tq = 0, k = 0; const q = [];
    w.groups.forEach(g => { const t0 = g.delay || 0; for (let i = 0; i < g.count; i++) q.push({ t: t0 + i * g.gap, type: g.type, p: (k++) % PATHS.length }); });
    q.sort((a, b) => a.t - b.t);
    S.spawnQ = q; S.spawnT = 0; S.curWave = w; S.waveActive = true; S.countdown = -1;
    S.wave++;
    if (!S.demo) {
      SFX.siren();
      const boss = w.groups.some(g => g.type === 'boss');
      hooks.banner('Welle ' + S.wave, boss ? 'Achtung: Anführer im Anmarsch!' : w.groups.map(g => g.count + '× ' + E[g.type].name).join(' · '));
    }
    hooks.hud(); void tq;
  }
  function updateWaves(dt) {
    if (S.waveActive) {
      S.spawnT += dt;
      while (S.spawnQ.length && S.spawnQ[0].t <= S.spawnT) { const s = S.spawnQ.shift(); spawnEnemy(s.type, S.curWave.hpM, S.curWave.rewM, s.p); }
      if (!S.spawnQ.length && !S.enemies.some(e => e.state === 'walk')) {
        S.waveActive = false;
        if (!S.demo) {
          S.money += S.curWave.bonus; floatText(tmp3.set(cam.tx, 3, cam.tz), 'Welle geschafft +' + S.curWave.bonus + ' €', 'g'); SFX.coin();
          if (S.wave >= S.waves.length) { finish(true); return; }
          S.countdown = 20;
        } else S.countdown = 3;
        hooks.hud();
      }
    } else if (S.countdown > 0) {
      S.countdown -= dt;
      if (S.countdown <= 0) { if (S.demo && S.wave >= S.waves.length) S.wave = 0; startWave(); }
    }
  }
  function finish(win) {
    S.over = true; S.waveActive = false; SFX.stopWater();
    const ratio = S.lives / S.maxLives;
    const stars = win ? (ratio >= .9 ? 3 : ratio >= .5 ? 2 : 1) : 0;
    if (win) SFX.win(); else SFX.lose();
    setTimeout(() => hooks.end(win, stars, Object.assign({ level: levelIdx, wave: S.wave, lives: S.lives }, S.stats)), 1200);
  }

  // ---------- Auswahl / Platzierung ----------
  const ghost = new THREE.Group(); scene.add(ghost); ghost.visible = false;
  const ghostPad = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .1, 24), new THREE.MeshBasicMaterial({ color: '#3ddc84', transparent: true, opacity: .45, depthWrite: false })); ghostPad.position.y = .08; ghost.add(ghostPad);
  const rangeMat = new THREE.MeshBasicMaterial({ map: TEX.tex(TEX.ring()), color: '#7fb0ff', transparent: true, opacity: .9, depthWrite: false });
  const rangeMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), rangeMat); rangeMesh.rotation.x = -PI / 2; rangeMesh.position.y = .09; rangeMesh.visible = false; scene.add(rangeMesh);
  const cellMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .25, depthWrite: false })); cellMesh.rotation.x = -PI / 2; cellMesh.position.y = .07; ghost.add(cellMesh);
  let ghostModel = null;
  function setPlacing(type) {
    if (S.placing === type) type = null;
    S.placing = type; S.selected = null; hooks.select(null);
    if (ghostModel) { ghost.remove(ghostModel); ghostModel = null; }
    if (type) {
      const d = U[type];
      if (d.big) ghostModel = MODELS.waterCannon(); else if (d.air) { ghostModel = MODELS.helicopter(); ghostModel.position.y = 9; } else ghostModel = MODELS.police(type).root;
      ghostModel.traverse(o => { if (o.isMesh) { o.material = ghostMat; o.castShadow = false; } });
      ghost.add(ghostModel);
    }
    ghost.visible = false; rangeMesh.visible = false;
    hooks.hud();
  }
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#9fd0ff', transparent: true, opacity: .45, depthWrite: false });
  function snap(v) { return Math.round((v - 1) / 2) * 2 + 1; }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function groundAt(cx, cy) {
    ndc.set(cx / innerWidth * 2 - 1, -cy / innerHeight * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    if (Math.abs(d.y) < 1e-4) return null;
    const t = -o.y / d.y; if (t < 0) return null;
    return new V3(o.x + d.x * t, 0, o.z + d.z * t);
  }
  function hover(cx, cy) {
    if (!S.placing) { ghost.visible = false; return; }
    const g = groundAt(cx, cy); if (!g) return;
    const x = snap(g.x), z = snap(g.z);
    const ok = canPlace(S.placing, x, z) && S.money >= U[S.placing].cost;
    ghost.visible = true; ghost.position.set(x, 0, z);
    ghostPad.material.color.set(ok ? '#3ddc84' : '#ff4d4d'); ghostMat.color.set(ok ? '#9fd0ff' : '#ff8080');
    ghostPad.scale.setScalar(U[S.placing].big ? 1.9 : 1);
    if (ghostModel && U[S.placing].big) ghostModel.rotation.y = roadYaw(x, z);
    const r = stat({ type: S.placing, lvl: 1 }).range;
    rangeMesh.visible = true; rangeMesh.position.set(x, .09, z); rangeMesh.scale.set(r, r, 1); rangeMat.color.set(ok ? '#7fb0ff' : '#ff6b6b');
  }
  function click(cx, cy) {
    if (S.demo || S.over) return;
    const g = groundAt(cx, cy); if (!g) return;
    if (S.placing) {
      const x = snap(g.x), z = snap(g.z), type = S.placing;
      if (S.money < U[type].cost) { hooks.toast('Nicht genug Einsatzmittel'); return; }
      if (!canPlace(type, x, z)) { hooks.toast('Hier kann keine Einheit stehen'); return; }
      placeTower(type, x, z);
      if (S.money < U[type].cost) setPlacing(null);
      else hover(cx, cy);
      return;
    }
    let best = null, bd = 1e9;
    for (const t of S.towers) { const d = Math.hypot(t.x - g.x, t.z - g.z); const r = U[t.type].big ? 2.6 : 1.4; if (d < r && d < bd) { bd = d; best = t; } }
    select(best);
  }
  function select(t) {
    S.selected = t;
    if (t) { const r = stat(t).range; rangeMesh.visible = true; rangeMesh.position.set(t.x, .09, t.z); rangeMesh.scale.set(r, r, 1); rangeMat.color.set('#7fb0ff'); SFX.click(); }
    else rangeMesh.visible = false;
    hooks.select(t);
  }
  function upgrade(t) {
    if (!t || t.lvl >= 4) return;
    const c = upCost(t); if (S.money < c) { hooks.toast('Nicht genug Einsatzmittel'); return; }
    S.money -= c; t.spent += c; S.stats.spent += c; t.lvl++;
    setTowerLevelLook(t); SFX.coin();
    for (let i = 0; i < 16; i++) emit('spark', tmp.set(t.x + (Math.random() - .5) * 1.5, Math.random() * 2, t.z + (Math.random() - .5) * 1.5), { size: .4, life: .7, v: new V3(0, 2.5, 0) });
    floatText(tmp3.set(t.x, 2.6, t.z), 'Stufe ' + t.lvl, 'a');
    select(t); hooks.hud();
  }
  function sell(t) {
    if (!t) return;
    const v = Math.round(t.spent * .65);
    S.money += v; removeTower(t); select(null);
    floatText(tmp3.set(t.x, 2, t.z), '+' + v + ' €', 'g'); SFX.coin(); hooks.hud();
  }

  // ---------- Eingabe ----------
  const ptrs = new Map(); let drag = null, pinch = null;
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    SFX.init();
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      drag = null; return;
    }
    drag = { btn: e.pointerType === 'mouse' ? e.button : 0, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
  });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; }
    const sens = SET.cam / 100, inv = SET.inv ? -1 : 1;
    if (pinch && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
      cam.dist *= pinch.d / d; cam.yaw += (ang - pinch.ang) * inv;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      cam.pitch += (my - pinch.my) * .004 * sens;
      pinch.d = d; pinch.ang = ang; pinch.mx = mx; pinch.my = my;
      return;
    }
    if (!drag) { if (e.pointerType === 'mouse') hover(e.clientX, e.clientY); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 7) drag.moved = true;
    drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.moved) return;
    if (drag.btn === 2 || drag.btn === 1) { cam.yaw -= dx * .006 * sens * inv; cam.pitch += dy * .004 * sens * inv; }
    else {
      const k = cam.dist * .0016 * sens;
      const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
      cam.tx -= (dx * cy + dy * sy) * k * inv; cam.tz -= (-dx * sy + dy * cy) * k * inv;
      cam.orbit = false;
    }
    if (S.placing) hover(e.clientX, e.clientY);
  });
  const up = e => {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (drag && !drag.moved && drag.btn === 0) { if (e.pointerType !== 'mouse' && S.placing) hover(e.clientX, e.clientY); click(e.clientX, e.clientY); }
    if (drag && !drag.moved && drag.btn === 2 && S.placing) setPlacing(null);
    drag = null;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist *= Math.pow(1.0015, e.deltaY); }, { passive: false });
  const keys = {};
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return; keys[e.code] = true; });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  function keyCam(dt) {
    const sens = SET.cam / 100, sp = cam.dist * .9 * dt * sens;
    let fx = 0, fz = 0;
    if (keys.KeyW || keys.ArrowUp) fz -= 1; if (keys.KeyS || keys.ArrowDown) fz += 1;
    if (keys.KeyA || keys.ArrowLeft) fx -= 1; if (keys.KeyD || keys.ArrowRight) fx += 1;
    if (fx || fz) { const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw); cam.tx += (fx * cy + fz * sy) * sp; cam.tz += (-fx * sy + fz * cy) * sp; cam.orbit = false; }
    if (keys.KeyQ) cam.yaw += dt * 1.6 * sens; if (keys.KeyE) cam.yaw -= dt * 1.6 * sens;
    if (keys.KeyR) cam.pitch += dt * .9; if (keys.KeyF) cam.pitch -= dt * .9;
    if (keys.KeyZ || keys.Equal || keys.NumpadAdd) cam.dist *= 1 - dt * 1.2; if (keys.KeyX || keys.Minus || keys.NumpadSubtract) cam.dist *= 1 + dt * 1.2;
  }

  // ---------- Start / Ende ----------
  function clearEntities() {
    [...S.enemies].forEach(removeEnemy); [...S.towers].forEach(removeTower);
    S.shots.forEach(s => fxGroup.remove(s.mesh)); S.shots = []; S.clouds = []; S.flares = [];
    particles.forEach(p => { fxGroup.remove(p.s); spritePools[p.s.userData.kind].free.push(p.s); }); particles.length = 0;
    texts.forEach(t => t.el.remove()); texts.length = 0;
    SFX.stopWater();
    setPlacing(null); select(null);
  }
  function startLevel(idx, run) {
    clearEntities();
    buildLevel(idx);
    S.demo = false; S.mode = 'play'; S.over = false; S.paused = false; S.speed = 1;
    S.waves = DATA.waves(idx); S.wave = 0; S.waveActive = false; S.spawnQ = []; S.countdown = -1;
    S.money = DATA.LEVELS[idx].money + 60 * gear('etat');
    S.maxLives = S.lives = DATA.LEVELS[idx].lives + 3 * gear('ord');
    S.stats = { arrests: 0, leaks: 0, earned: 0, spent: 0, dmg: 0 };
    if (run) {
      S.money = run.money; S.lives = run.lives; S.wave = run.wave; S.maxLives = run.maxLives || S.maxLives; if (run.stats) S.stats = run.stats;
      run.towers.forEach(r => { const t = makeTower(r.type, r.x, r.z, r.lvl); t.mode = r.mode || 'first'; t.spent = r.spent || U[r.type].cost; S.towers.push(t); });
    }
    const p0 = DATA.LEVELS[idx].paths[0];
    cam.tx = cam.cx = -4; cam.tz = cam.cz = 0; cam.dist = cam.cdist = innerWidth < 700 ? 80 : 62; cam.pitch = cam.cpitch = .9; cam.yaw = cam.cyaw = .35; cam.orbit = false; void p0;
    hooks.hud();
    hooks.banner(DATA.LEVELS[idx].name, DATA.LEVELS[idx].sub);
    SFX.crowd(.35);
  }
  function startDemo(idx = 0) {
    clearEntities();
    buildLevel(idx);
    S.demo = true; S.mode = 'demo'; S.over = false; S.paused = false; S.speed = 1;
    S.waves = DATA.waves(0).slice(0, 4).map(w => Object.assign({}, w, { hpM: 2.4 }));
    S.wave = 0; S.waveActive = false; S.countdown = 1.5; S.money = 0; S.lives = 99; S.maxLives = 99;
    const spots = [['streife', -19, -13], ['bereitschaft', -25, -3], ['sek', -17, 5], ['streife', 1, 5], ['gas', 9, -3], ['bereitschaft', 7, -15], ['wawe', 20, -6], ['streife', 29, -9], ['heli', 13, 3], ['sek', 21, 9], ['bereitschaft', -9, 13], ['streife', 27, 1]];
    spots.forEach(([t, x, z]) => { if (canPlace(t, x, z)) S.towers.push(makeTower(t, x, z, 1 + ((x * 7 + z) & 1))); });
    cam.tx = cam.cx = 2; cam.tz = cam.cz = -2; cam.dist = cam.cdist = 52; cam.pitch = cam.cpitch = .62; cam.yaw = cam.cyaw = .9; cam.orbit = true;
    SFX.crowd(.5);
  }
  function serializeRun() {
    if (S.mode !== 'play' || S.over) return null;
    const wave = S.waveActive ? S.wave - 1 : S.wave;
    return { level: levelIdx, wave, money: Math.round(S.money), lives: S.lives, maxLives: S.maxLives, stats: S.stats, towers: S.towers.map(t => ({ type: t.type, x: t.x, z: t.z, lvl: t.lvl, mode: t.mode, spent: t.spent })) };
  }

  // ---------- Vorschaubilder ----------
  function thumbnails() {
    const out = {};
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(256, 256); r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .9;
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight('#dfe9ff', '#555', .45));
    const dl = new THREE.DirectionalLight('#ffffff', 1.5); dl.position.set(3, 5, 4); sc.add(dl);
    const dl2 = new THREE.DirectionalLight('#9fc0ff', .6); dl2.position.set(-4, 2, -3); sc.add(dl2);
    sc.environment = envRT ? envRT.texture : null;
    const c = new THREE.PerspectiveCamera(30, 1, .1, 100);
    for (const k of DATA.ORDER) {
      let o, h = 1.9, dist = 4.6;
      if (k === 'wawe') { o = MODELS.waterCannon(); h = 2.4; dist = 9; }
      else if (k === 'heli') { o = MODELS.helicopter(); h = .2; dist = 10; }
      else { const hm = MODELS.police(k); hm.st.mode = hm.aimMode === 'swing' ? 'swing' : hm.aimMode; hm.st.k = .35; MODELS.animate(hm, .016); o = hm.root; h = 1.15; dist = 4.4; }
      o.rotation.y = .6; sc.add(o);
      c.position.set(dist * .55, h + dist * .25, dist * .85); c.lookAt(0, h * (k === 'heli' ? 1 : .78), 0);
      r.render(sc, c); out[k] = r.domElement.toDataURL('image/png');
      sc.remove(o);
    }
    for (const k of ['hool', 'ultra', 'brute', 'pyro', 'block', 'boss']) {
      const hm = MODELS.hooligan(k, DATA.CLUBS[0]); hm.st.speed = 2; hm.st.phase = 1; if (k === 'boss') hm.st.mode = 'cheer'; MODELS.animate(hm, .016);
      hm.root.rotation.y = .5; sc.add(hm.root);
      const s = hm.root.scale.x;
      c.position.set(2.6 * s, 1.6 * s, 4 * s); c.lookAt(0, 1 * s, 0);
      r.render(sc, c); out['e_' + k] = r.domElement.toDataURL('image/png');
      sc.remove(hm.root);
    }
    r.dispose(); r.forceContextLoss && r.forceContextLoss();
    return out;
  }

  // ---------- Schleife ----------
  let last = performance.now(), fpsT = 0, fpsN = 0;
  const fpsEl = document.getElementById('fps');
  let sirenT = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = Math.min(.05, (now - last) / 1000); last = now;
    keyCam(dt);
    updateCamera(dt);
    const gdt = S.paused || S.mode === 'none' ? 0 : dt * S.speed;
    if (gdt > 0) {
      const steps = S.speed > 2 ? 2 : 1, sdt = gdt / steps;
      for (let i = 0; i < steps; i++) {
        S.time += sdt;
        updateWaves(sdt); updateEnemies(sdt); updateTowers(sdt); updateShots(sdt);
      }
      updateParticles(gdt);
    }
    sirenT += dt;
    const ph = Math.floor(sirenT * 6) % 4;
    sirenMats.forEach((m, i) => { const on = (i % 2 === 0) ? (ph === 0 || ph === 2) : (ph === 1 || ph === 3); m.emissiveIntensity = on ? 4 : .15; });
    if (S.selected && S.selected.type === 'heli') rangeMesh.position.set(S.selected.x, .09, S.selected.z);
    renderer.render(scene, camera);
    updateTexts(dt);
    if (SET.fps) { fpsN++; fpsT += dt; if (fpsT > .5) { fpsEl.textContent = Math.round(fpsN / fpsT) + ' FPS · ' + renderer.info.render.calls + ' Draws'; fpsN = 0; fpsT = 0; } }
    if (S.mode === 'play' && !S.paused) {
      const walk = S.enemies.filter(e => e.state === 'walk').length;
      SFX.crowd(Math.min(1, .25 + walk / 30));
    }
    hudTick += dt; if (hudTick > .25) { hudTick = 0; hooks.hud(true); }
  }
  let hudTick = 0;

  function init() {
    applySettings({});
    applyTime('day');
    requestAnimationFrame(loop);
  }

  return {
    init, applySettings, place: placeTower, startLevel, startDemo, serializeRun, thumbnails, setPlacing, upgrade, sell, select, startWave, upCost, stat,
    S, hooks, cam, keys, canvas,
    setProg(p) { S.prog = p; },
    _sim(sec, cb) { const dt = 1 / 30; for (let t = 0; t < sec && !S.over; t += dt) { updateWaves(dt); updateEnemies(dt); updateTowers(dt); updateShots(dt); updateParticles(dt); if (cb) cb(); } },
    canPlace,
    setSpeed(v) { S.speed = v; },
    pause(v) { S.paused = v; if (v) SFX.stopWater(); else S.towers.forEach(t => { if (t.watering) { t.watering = false; } }); },
    stop() { clearEntities(); S.mode = 'none'; },
    get settings() { return SET; }
  };
})();
