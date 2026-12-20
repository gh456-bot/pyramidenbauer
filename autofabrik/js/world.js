'use strict';
// ===== Spielwelt: Werkstatt, Lagerhalle, Straße, Umgebung =====
const W = {
  colliders: [], doors: {}, roofs: [], lamps: [], night: [],
  garage: { x0: -30, x1: -16, z0: -6, z1: 6, h: 4.6 },
  hall: { x0: -10, x1: 34, z0: -20, z1: 10, h: 8 },
  LIFT: new THREE.Vector3(-23, 0, -0.6),
  PC: new THREE.Vector3(-28.4, 0, -3.4),
  HALLPC: new THREE.Vector3(32.6, 0, 6.2),
  BOARD: new THREE.Vector3(-19.5, 0, -5.0),
  zones: {
    delivery: { x0: 12.6, x1: 21.4, z0: 3.4, z1: 8.6 },
    versand: { x0: -7.4, x1: 1.4, z0: 3.4, z1: 8.6 },
  },
  machineSlots: [], rackSlots: [],
};
function addCollider(x0, z0, x1, z1, tag) { const c = { minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1), tag, on: true }; W.colliders.push(c); return c; }
function boxUV(w, h, d, s) {
  const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / s, uv.getY(k) * dims[f][1] / s); }
  return g;
}
function texMat(tex, o = {}) { return new THREE.MeshStandardMaterial(Object.assign({ map: tex, roughness: 0.85, metalness: 0.05 }, o)); }
const WMAT = {};
function mk(geo, mat, x, y, z, cast = true, recv = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv; scene.add(m); return m; }

// Wand mit Öffnungen. Läuft entweder entlang x (axis 'x') oder z.
function wall(axis, fixed, a0, a1, h, thick, mat, openings = [], uvS = 3, plinth = null) {
  const segs = []; let cur = a0;
  const ops = openings.slice().sort((p, q) => p.a - q.a);
  for (const o of ops) { if (o.a > cur) segs.push([cur, o.a, 0, h]); if (o.h < h) segs.push([o.a, o.b, o.h, h]); cur = o.b; }
  if (cur < a1) segs.push([cur, a1, 0, h]);
  for (const [s0, s1, y0, y1] of segs) {
    const len = s1 - s0, hh = y1 - y0, c = (s0 + s1) / 2, cy = (y0 + y1) / 2;
    const g = axis === 'x' ? boxUV(len, hh, thick, uvS) : boxUV(thick, hh, len, uvS);
    const m = axis === 'x' ? mk(g, mat, c, cy, fixed) : mk(g, mat, fixed, cy, c);
    if (y0 === 0) {
      if (axis === 'x') addCollider(s0, fixed - thick / 2, s1, fixed + thick / 2, 'wall'); else addCollider(fixed - thick / 2, s0, fixed + thick / 2, s1, 'wall');
      if (plinth) { const pg = axis === 'x' ? boxUV(len, 1, thick + 0.06, 2) : boxUV(thick + 0.06, 1, len, 2); axis === 'x' ? mk(pg, plinth, c, 0.5, fixed) : mk(pg, plinth, fixed, 0.5, c); }
    }
  }
}
function floorDecal(tex, w, h, x, z, rot = 0, y = 0.021, transparent = true) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m;
}
function lineRect(x0, z0, x1, z1, color = 0xf2c21b, w = 0.12) {
  const mat = new THREE.MeshStandardMaterial({ color: col(color), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  const L = (cx, cz, sx, sz) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), mat); m.rotation.x = -Math.PI / 2; m.position.set(cx, 0.02, cz); m.receiveShadow = true; scene.add(m); };
  L((x0 + x1) / 2, z0, x1 - x0, w); L((x0 + x1) / 2, z1, x1 - x0, w); L(x0, (z0 + z1) / 2, w, z1 - z0); L(x1, (z0 + z1) / 2, w, z1 - z0);
}
function floorText(text, w, h, x, z, rot = 0, color = '#f2c21b') {
  const t = canvasTex(512, Math.round(512 * h / w), (g, cw, ch) => { g.clearRect(0, 0, cw, ch); g.fillStyle = color; g.font = `800 ${Math.floor(ch * 0.7)}px "Barlow Condensed", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cw / 2, ch / 2 + 4); });
  return floorDecal(t, w, h, x, z, rot);
}

// Rolltor: Panel fährt nach oben. Kollision, solange geschlossen.
function rollDoor(axis, fixed, a0, a1, h, name) {
  const len = a1 - a0, c = (a0 + a1) / 2;
  const mat = texMat(TEX.corrugated, { color: col(0xc9d2da), metalness: 0.4, roughness: 0.5 });
  const g = axis === 'x' ? boxUV(len, h, 0.12, 2) : boxUV(0.12, h, len, 2);
  if (axis !== 'x') { /* Streifen horizontal lassen */ }
  const m = axis === 'x' ? mk(g, mat, c, h / 2, fixed) : mk(g, mat, fixed, h / 2, c);
  const box = axis === 'x' ? mk(new THREE.BoxGeometry(len + 0.3, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: col(0x5e656c), metalness: 0.5, roughness: 0.4 }), c, h + 0.25, fixed - 0.15) : mk(new THREE.BoxGeometry(0.5, 0.5, len + 0.3), new THREE.MeshStandardMaterial({ color: col(0x5e656c) }), fixed, h + 0.25, c);
  const stripes = axis === 'x' ? mk(new THREE.BoxGeometry(len, 0.2, 0.14), texMat(TEX.stripes), c, 0.1, fixed) : null;
  if (stripes) { stripes.material.map = TEX.stripes.clone(); stripes.material.map.needsUpdate = true; stripes.material.map.repeat.set(len / 1.2, 1); m.add(stripes); stripes.position.set(0, -h / 2 + 0.1, 0); }
  const cl = axis === 'x' ? addCollider(a0, fixed - 0.2, a1, fixed + 0.2, 'door') : addCollider(fixed - 0.2, a0, fixed + 0.2, a1, 'door');
  const d = { mesh: m, h, open: 0, target: 0, cl, baseY: h / 2 };
  W.doors[name] = d; return d;
}

function buildWorld() {
  // Boden
  const ground = mk(new THREE.PlaneGeometry(600, 600), texMat(TEX.grass, { roughness: 0.95 }), 0, 0, 0, false, true); ground.rotation.x = -Math.PI / 2;
  TEX.grass.repeat.set(120, 120);
  // Straße
  const roadT = TEX.asphalt.clone(); roadT.needsUpdate = true; roadT.repeat.set(65, 2);
  const road = mk(new THREE.PlaneGeometry(260, 8), texMat(roadT, { roughness: 0.9 }), 0, 0.012, 24, false); road.rotation.x = -Math.PI / 2;
  const dash = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.6 });
  for (let x = -128; x < 128; x += 6) { const m = mk(new THREE.PlaneGeometry(3, 0.18), dash, x, 0.02, 24, false); m.rotation.x = -Math.PI / 2; }
  for (const z of [20.15, 27.85]) { const m = mk(new THREE.PlaneGeometry(260, 0.15), dash, 0, 0.02, z, false); m.rotation.x = -Math.PI / 2; }
  const walk = texMat(TEX.concrete, { roughness: 0.9 }); TEX.concrete.repeat.set(1, 1);
  const sw = (x0, x1, z0, z1, y = 0.06, mat = walk) => { const g = boxUV(x1 - x0, 0.12, z1 - z0, mat === walk ? 2.5 : 7); mk(g, mat, (x0 + x1) / 2, y - 0.06 + 0.001, (z0 + z1) / 2, false, true); };
  // Gelände (Beton-Hof)
  const yardM = texMat(TEX.concrete.clone(), { roughness: 0.92, color: col(0xd8d8d2) }); yardM.map.needsUpdate = true;
  yardM.map.repeat.set(1, 1);
  sw(-34, 38, 10, 19.9, 0.03, yardM);
  sw(-34, -10, -9, 10, 0.03, yardM);
  sw(-10, 38, -24, -20, 0.03, yardM);
  sw(34, 38, -24, 10, 0.03, yardM);
  for (const z of [19.5, 28.5]) sw(-130, 130, z - 0.5, z + 0.5, 0.08);

  // ===== Werkstatt (klein) =====
  const G = W.garage;
  const brick = texMat(TEX.brick, { roughness: 0.9 });
  const plaster = texMat(TEX.concrete, { color: col(0xe8e2d4), roughness: 0.95 });
  wall('x', G.z1, G.x0, G.x1, G.h, 0.3, brick, [{ a: -26.5, b: -19.5, h: 3.6 }], 2.5);
  wall('x', G.z0, G.x0, G.x1, G.h, 0.3, brick, [], 2.5);
  wall('z', G.x0, G.z0, G.z1, G.h, 0.3, brick, [], 2.5);
  wall('z', G.x1, G.z0, G.z1, G.h, 0.3, brick, [{ a: -1.2, b: 1.2, h: 2.3 }], 2.5);
  // Innenwände heller
  const inner = new THREE.MeshStandardMaterial({ color: col(0xe9e6de), roughness: 0.95 });
  mk(new THREE.BoxGeometry(13.4, 2.8, 0.05), inner, -23, 3.2, -5.82, false);
  const gFloor = texMat(TEX.epoxy.clone(), { color: col(0xb8bcb4), roughness: 0.45, metalness: 0.05 }); gFloor.map.needsUpdate = true; gFloor.map.repeat.set(4, 3);
  const gf = mk(new THREE.PlaneGeometry(14, 12), gFloor, -23, 0.035, 0, false, true); gf.rotation.x = -Math.PI / 2;
  const groof = mk(new THREE.BoxGeometry(14.6, 0.3, 12.6), texMat(TEX.roof, { color: col(0x7a7f85) }), -23, G.h + 0.15, 0); W.roofs.push({ mesh: groof, b: G });
  const gs = signMesh(['WERKSTATT', 'Reparatur · Service · Teile'], 6, 1.3, { bg: '#1a1d22', fg: '#ffc21a', glow: true }); gs.position.set(-23, 4.1, 6.17); scene.add(gs);
  rollDoorOpenStatic(-23, 6.0, 7, 3.6);
  // Hebebühne
  const lb = new Builder();
  for (const x of [-24.7, -21.3]) { lb.use('vcPaint').box(0.4, 3.0, 0.4, 0xd23a2a, x, 1.5, -0.6).box(0.6, 0.1, 0.6, 0x30343a, x, 0.05, -0.6); lb.use('vcMetal').box(0.12, 0.12, 1.6, 0x50565c, x + (x < -23 ? 0.45 : -0.45), 0.3, -0.6); }
  lb.use('vc').box(3.8, 0.04, 6.2, 0xf2c21b, -23, 0.04, -0.6);
  lb.use('vc').box(3.6, 0.045, 6.0, 0x3a3d42, -23, 0.045, -0.6);
  scene.add(lb.build());
  addCollider(-24.95, -0.85, -24.45, -0.35, 'lift'); addCollider(-21.55, -0.85, -21.05, -0.35, 'lift');
  // PC-Schreibtisch
  const db = new Builder();
  db.use('vc').box(0.8, 0.06, 1.8, 0x8a6a48, -29.3, 0.78, -3.4);
  for (const z of [-4.2, -2.6]) db.box(0.7, 0.75, 0.05, 0x5a5e63, -29.3, 0.38, z);
  db.use('vc').box(0.08, 0.5, 0.75, 0x1a1c20, -29.55, 1.2, -3.4).box(0.25, 0.05, 0.25, 0x1a1c20, -29.5, 0.83, -3.4).box(0.05, 0.2, 0.05, 0x1a1c20, -29.5, 0.92, -3.4);
  db.box(0.2, 0.03, 0.5, 0x2a2c30, -29.05, 0.82, -3.4).box(0.12, 0.03, 0.08, 0x2a2c30, -29.05, 0.82, -2.95);
  db.box(0.45, 0.5, 0.25, 0x23262b, -29.4, 1.06, -4.0);
  // Stuhl
  db.use('vc').box(0.5, 0.08, 0.5, 0x2a2c30, -28.5, 0.5, -3.4).box(0.08, 0.6, 0.5, 0x2a2c30, -28.25, 0.85, -3.4).cyl(0.04, 0.04, 0.45, 6, 0x777777, -28.5, 0.25, -3.4);
  scene.add(db.build());
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.42), new THREE.MeshBasicMaterial({ map: textTex(['TEILEWERK OS', 'Händler · Immobilien · Aufträge'], { bg: '#0c2340', fg: '#7fd3ff', w: 512, h: 300 }) }));
  scr.position.set(-29.505, 1.22, -3.4); scr.rotation.y = Math.PI / 2; scene.add(scr);
  addCollider(-29.75, -4.35, -28.85, -2.45, 'desk');
  // Werkbank & Werkzeugschrank
  const wb = new Builder();
  wb.use('vc').box(0.8, 0.08, 3.2, 0x7a5a3a, -16.6, 0.9, -3.2);
  for (const z of [-4.6, -1.8]) wb.box(0.7, 0.88, 0.08, 0x3a3d42, -16.6, 0.44, z);
  wb.use('vcPaint').box(0.6, 1.2, 1.1, 0xd23a2a, -16.55, 0.6, 3.8);
  for (let i = 0; i < 5; i++) wb.use('vcMetal').box(0.03, 0.02, 0.5, 0xcccccc, -16.9, 0.25 + i * 0.22, 3.8);
  wb.use('vc').box(0.05, 1.6, 3.0, 0x6a7078, -16.2, 2.0, -3.2);
  for (let i = 0; i < 8; i++) wb.use('vcMetal').box(0.05, 0.35, 0.05, 0xaab0b6, -16.25, 2.1, -4.4 + i * 0.32);
  wb.use('vcPaint').box(0.25, 0.6, 0.25, 0xd23a2a, -16.5, 0.3, 1.8).box(0.15, 0.15, 0.15, 0x30343a, -16.5, 0.67, 1.8);
  wb.use('vcRubber'); for (let i = 0; i < 4; i++) wb.add(new THREE.TorusGeometry(0.3, 0.12, 8, 18), 0x1d1d1d, -29.2, 0.12 + i * 0.24, 4.9, Math.PI / 2, 0, 0);
  scene.add(wb.build());
  addCollider(-17.0, -4.8, -16, -1.6, 'bench'); addCollider(-16.9, 3.2, -16.1, 4.4, 'cab');
  // Auftragstafel
  const board = signMesh(['AUFTRAGSTAFEL', 'Jobs · Nebenaufträge'], 2.4, 1.4, { bg: '#2b3a2a', fg: '#ffffff', border: '#8a6a48' }); board.position.set(-19.5, 1.8, -5.82); scene.add(board);
  // Garage-Regal (für Ölfass-Job)
  const gr = new Builder(); gr.use('vcMetal');
  for (const z of [1.6, 4.2]) for (const x of [-29.7, -28.9]) gr.box(0.06, 2.0, 0.06, 0x1f4f9a, x, 1.0, z);
  for (const y of [0.1, 1.0, 1.9]) gr.box(0.85, 0.06, 2.7, 0xe8701a, -29.3, y, 2.9);
  scene.add(gr.build());
  addCollider(-29.85, 1.5, -28.8, 4.3, 'shelf');
  // Deckenlampen Werkstatt
  for (const [x, z] of [[-26, -2], [-20, -2], [-26, 3], [-20, 3]]) { const l = mk(new THREE.BoxGeometry(1.4, 0.08, 0.2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e0, emissiveIntensity: 1.2 }), x, G.h - 0.2, z, false, false); W.lamps.push(l); }
  const gl = new THREE.PointLight(0xfff2dd, 0.7, 22, 1.6); gl.position.set(-23, 3.8, 0); scene.add(gl); W.garageLight = gl;

  // ===== Lagerhalle (groß) =====
  const H = W.hall;
  const corr = texMat(TEX.corrugated, { color: col(0xd6dde3), metalness: 0.35, roughness: 0.55 });
  const corrBlue = texMat(TEX.corrugated.clone(), { color: col(0x6f93bf), metalness: 0.35, roughness: 0.55 }); corrBlue.map.needsUpdate = true;
  const plinthM = texMat(TEX.concrete, { color: col(0xa9a9a3) });
  wall('x', H.z1, H.x0, H.x1, H.h, 0.3, corr, [{ a: -7, b: 1, h: 5 }, { a: 13, b: 21, h: 5.4 }], 3, plinthM);
  wall('x', H.z0, H.x0, H.x1, H.h, 0.3, corr, [], 3, plinthM);
  wall('z', H.x0, H.z0, H.z1, H.h, 0.3, corr, [{ a: -1.3, b: 1.3, h: 2.5 }], 3, plinthM);
  wall('z', H.x1, H.z0, H.z1, H.h, 0.3, corr, [], 3, plinthM);
  // blaues Band oben
  for (const z of [H.z1 + 0.17, H.z0 - 0.17]) mk(new THREE.BoxGeometry(44.2, 1.2, 0.05), corrBlue, 12, 7.3, z, false);
  for (const x of [H.x0 - 0.17, H.x1 + 0.17]) mk(new THREE.BoxGeometry(0.05, 1.2, 30.2), corrBlue, x, 7.3, -5, false);
  // Giebel & Dach
  const gable = new THREE.Shape(); gable.moveTo(H.z0, 0); gable.lineTo(H.z1, 0); gable.lineTo(-5, 2.4); gable.lineTo(H.z0, 0);
  for (const x of [H.x0, H.x1]) { const g = new THREE.ShapeGeometry(gable); const m = mk(g, new THREE.MeshStandardMaterial({ color: col(0xc5ccd3), side: THREE.DoubleSide, roughness: 0.6, metalness: 0.3 }), x, H.h, 0); m.rotation.y = -Math.PI / 2; }
  const roofMat = texMat(TEX.roof.clone(), { color: col(0x8e969e), metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide }); roofMat.map.needsUpdate = true; roofMat.map.repeat.set(14, 1);
  const slope = Math.atan2(2.4, 15), rl = Math.hypot(15, 2.4) + 0.6;
  for (const s of [-1, 1]) {
    const r = mk(new THREE.BoxGeometry(45, 0.12, rl), roofMat, 12, H.h + 1.2, -5 + s * 7.5, true, true);
    r.rotation.x = s * slope; W.roofs.push({ mesh: r, b: H });
  }
  // Oberlichter
  for (let x = -4; x < 32; x += 8) for (const s of [-1, 1]) { const sl = mk(new THREE.PlaneGeometry(3, 4), new THREE.MeshStandardMaterial({ color: 0xdff0ff, emissive: 0xcfe6ff, emissiveIntensity: 0.5, side: THREE.DoubleSide }), x, H.h + 1.24, -5 + s * 7, false, false); sl.rotation.x = -Math.PI / 2 + s * slope; sl.position.y = H.h + 2.4 * (8 / 15) + 0.09; W.roofs.push({ mesh: sl, b: H }); }
  // Stahlstützen & Binder
  const st = new Builder(); st.use('vcMetal');
  for (let x = -10; x <= 34; x += 6) {
    for (const z of [H.z0 + 0.3, H.z1 - 0.3]) { const cx = Math.min(33.7, Math.max(-9.7, x)); if (z > 0 && ((cx > -7.3 && cx < 1.3) || (cx > 12.7 && cx < 21.3))) continue; st.box(0.3, H.h, 0.3, 0x2f5f9f, cx, H.h / 2, z); }
    const xx = Math.min(33.7, Math.max(-9.7, x));
    st.box(0.2, 0.25, 30, 0x2f5f9f, xx, H.h - 0.15, -5);
    for (const s of [-1, 1]) st.box(0.18, 0.18, 15.3, 0x2f5f9f, xx, H.h + 1.05, -5 + s * 7.5, s * slope, 0, 0);
    for (let k = -12; k <= 12; k += 3) st.box(0.06, Math.max(0.2, 2.3 - Math.abs(k) * 0.16), 0.06, 0x2f5f9f, xx, H.h + Math.max(0.2, 2.3 - Math.abs(k) * 0.16) / 2, -5 + k);
  }
  scene.add(st.build());
  for (let x = -10; x <= 34; x += 6) for (const z of [H.z0 + 0.3, H.z1 - 0.3]) { const xx = Math.min(33.7, Math.max(-9.7, x)); if (Math.abs(z - H.z1 + 0.3) < 0.01 && ((xx > -7.3 && xx < 1.3) || (xx > 12.7 && xx < 21.3))) continue; addCollider(xx - 0.2, z - 0.2, xx + 0.2, z + 0.2, 'col'); }
  // Hallenboden
  const hf = texMat(TEX.epoxy, { roughness: 0.6, metalness: 0.05, color: col(0xb4bcb8) }); TEX.epoxy.repeat.set(1, 1);
  const hfT = TEX.epoxy.clone(); hfT.needsUpdate = true; hfT.repeat.set(11, 7.5); hf.map = hfT;
  const hfl = mk(new THREE.PlaneGeometry(44, 30), hf, 12, 0.03, -5, false, true); hfl.rotation.x = -Math.PI / 2;
  // Laufwege & Zonen
  lineRect(-9.6, 0.6, 33.6, 2.6, 0x2fa04a, 0.1);
  lineRect(W.zones.delivery.x0, W.zones.delivery.z0, W.zones.delivery.x1, W.zones.delivery.z1, 0xf2c21b, 0.14);
  lineRect(W.zones.versand.x0, W.zones.versand.z0, W.zones.versand.x1, W.zones.versand.z1, 0x2f8fd0, 0.14);
  floorText('ANLIEFERUNG', 6, 1, 17, 9.3, Math.PI); floorText('VERSAND', 6, 1, -3, 9.3, Math.PI, '#5fb8ff');
  // Hallen-Beleuchtung
  for (let x = -4; x <= 30; x += 8.5) for (const z of [-14, -5, 4]) { const l = mk(new THREE.BoxGeometry(2.2, 0.12, 0.4), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e0, emissiveIntensity: 0.15 }), x, H.h - 0.5, z, false, false); W.lamps.push(l); l.userData.hall = true; }
  const hl1 = new THREE.PointLight(0xfff0dd, 0, 60, 1); hl1.position.set(3, 7.6, -6); scene.add(hl1);
  const hl2 = new THREE.PointLight(0xfff0dd, 0, 60, 1); hl2.position.set(23, 7.6, -6); scene.add(hl2);
  W.hallLights = [hl1, hl2];
  // Tore
  rollDoor('x', H.z1, -7, 1, 5, 'versand');
  rollDoor('x', H.z1, 13, 21, 5.4, 'delivery');
  // Personentür West
  const pdM = new THREE.MeshStandardMaterial({ color: col(0x2f5f9f), roughness: 0.5, metalness: 0.3 });
  const piv = new THREE.Group(); piv.position.set(H.x0, 0, -1.3); scene.add(piv);
  const pd = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 2.6), pdM); pd.position.set(0, 1.25, 1.3); pd.castShadow = true; piv.add(pd);
  W.doors.person = { piv, open: 0, target: 0, cl: addCollider(H.x0 - 0.2, -1.3, H.x0 + 0.2, 1.3, 'door'), swing: true };
  const hs = signMesh(['LAGERHALLE', 'Autoteile-Produktion'], 9, 1.6, { bg: '#1a1d22', fg: '#ffc21a', glow: true }); hs.position.set(6.5, 6.4, H.z1 + 0.2); scene.add(hs);
  W.saleSign = new THREE.Group();
  const ss = signMesh(['ZU VERKAUFEN', 'Am PC in der Werkstatt kaufen'], 4.6, 2.0, { bg: '#c0392b', fg: '#ffffff', border: '#ffffff' }); ss.position.set(0, 2.4, 0); W.saleSign.add(ss);
  const sp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 0.12), new THREE.MeshStandardMaterial({ color: 0x555555 })); sp.position.set(-1.8, 1.2, -0.05); W.saleSign.add(sp); const sp2 = sp.clone(); sp2.position.x = 1.8; W.saleSign.add(sp2);
  W.saleSign.position.set(-12.2, 0, 3.5); W.saleSign.rotation.y = -0.6; scene.add(W.saleSign);
  addCollider(-14.5, 2.3, -10.3, 4.4, 'sign').tag = 'sign'; W.saleCl = W.colliders[W.colliders.length - 1];
  // Hallen-Terminal (aktiv nach Kauf)
  const tb = new Builder(); tb.use('vcPaint').box(0.6, 1.1, 0.5, 0x2f5f9f, 32.9, 0.55, 6.2); tb.use('vc').box(0.1, 0.55, 0.75, 0x1a1c20, 33.0, 1.45, 6.2).box(0.4, 0.06, 0.6, 0x30343a, 32.8, 1.12, 6.2);
  scene.add(tb.build()); addCollider(33.2, 5.8, 32.55, 6.6, 'term');
  const tsc = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.46), new THREE.MeshBasicMaterial({ map: textTex(['TERMINAL', 'Händler · Aufträge'], { bg: '#0c2340', fg: '#7fd3ff', w: 512, h: 360 }) })); tsc.position.set(32.94, 1.45, 6.2); tsc.rotation.y = -Math.PI / 2; scene.add(tsc);
  // Gabelstapler (Deko) & Feuerlöscher
  const fl = makeForklift(); fl.position.set(30.5, 0, -1.5); fl.rotation.y = -Math.PI / 2 + 0.3; scene.add(fl); addCollider(29.3, -2.6, 31.7, -0.4, 'fork');
  const fx = new Builder();
  for (const [x, z] of [[-9.7, -8], [33.7, -12], [-9.7, 6], [33.7, 2]]) fx.use('vcPaint').cyl(0.1, 0.1, 0.55, 10, 0xd01010, x, 1.0, z);
  scene.add(fx.build());
  // Poster
  const pp = signMesh(['SICHERHEIT ZUERST', 'Helm tragen · Wege freihalten'], 3, 1.5, { bg: '#f2c21b', fg: '#1a1d22' }); pp.position.set(-9.82, 2.8, -10); pp.rotation.y = Math.PI / 2; scene.add(pp);
  const pp2 = signMesh(['UNFALLFREIE TAGE: 127'], 3.4, 0.8, { bg: '#2e8b57', fg: '#ffffff' }); pp2.position.set(12, 4.0, H.z0 + 0.17); scene.add(pp2);

  // Maschinen-Bauplätze (2 Reihen à 5)
  const xs = [-3, 5, 13, 21, 29];
  for (const z of [-2, -11]) xs.forEach((x, i) => W.machineSlots.push({ x, z, tier: (z === -2 && i < 3) || (z === -11 && i < 1) ? 1 : 2, idx: W.machineSlots.length }));
  [-6.5, -2, 2.5, 7, 11.5, 16, 20.5, 25, 29.5].forEach((x, i) => W.rackSlots.push({ x, z: -18.5, tier: i < 4 ? 1 : 2, idx: i }));

  // ===== Außenbereich =====
  // Müllcontainer
  const dc = new Builder(); dc.use('vcPaint').box(2.6, 1.3, 1.6, 0x2e8b57, -34, 0.75, 8.5).box(2.7, 0.08, 1.7, 0x22663f, -34, 1.42, 8.5); dc.use('vcRubber').cyl(0.12, 0.12, 0.1, 8, 0x111111, -35, 0.12, 9.2, Math.PI / 2, 0, 0).cyl(0.12, 0.12, 0.1, 8, 0x111111, -33, 0.12, 9.2, Math.PI / 2, 0, 0);
  scene.add(dc.build()); addCollider(-35.3, 7.7, -32.7, 9.3, 'dump');
  const dsg = signMesh(['ALTREIFEN'], 1.6, 0.4, { bg: '#ffffff', fg: '#2e8b57' }); dsg.position.set(-34, 0.9, 9.31); scene.add(dsg);
  // Wohnhaus gegenüber (Paket-Job)
  const hb = new Builder();
  hb.use('vc').box(8, 5, 7, 0xe8dcc0, -42, 2.5, 37.5).box(1.2, 2.2, 0.1, 0x6b4a2e, -42, 1.1, 33.98);
  for (const x of [-45, -39]) hb.box(1.4, 1.2, 0.1, 0x8ab4d8, x, 2.6, 33.98).box(1.4, 1.2, 0.1, 0x8ab4d8, x, 0.0 + 2.6, 33.98);
  hb.use('vcPaint').box(0.4, 0.4, 0.5, 0xffc21a, -40, 1.1, 31.2).box(0.08, 0.9, 0.08, 0x333333, -40, 0.45, 31.2);
  scene.add(hb.build());
  const hroof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.6, 4), new THREE.MeshStandardMaterial({ color: col(0x9a3b2a), roughness: 0.8 })); hroof.position.set(-42, 6.3, 37.5); hroof.rotation.y = Math.PI / 4; hroof.scale.set(1, 1, 0.85); hroof.castShadow = true; scene.add(hroof);
  addCollider(-46, 34, -38, 41, 'house');
  W.MAILBOX = new THREE.Vector3(-40, 0, 30.6);
  // Zaun
  const fb = new Builder(); fb.use('vcMetal');
  const fence = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 2.5); const ang = Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i <= n; i++) { const t = i / n; fb.box(0.07, 1.8, 0.07, 0x4a6a4a, lerp(x0, x1, t), 0.9, lerp(z0, z1, t)); } fb.box(len, 0.05, 0.05, 0x4a6a4a, (x0 + x1) / 2, 1.75, (z0 + z1) / 2, 0, -ang, 0).box(len, 0.05, 0.05, 0x4a6a4a, (x0 + x1) / 2, 0.2, (z0 + z1) / 2, 0, -ang, 0); const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.55), new THREE.MeshStandardMaterial({ color: 0x5a7a5a, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })); m.position.set((x0 + x1) / 2, 0.97, (z0 + z1) / 2); m.rotation.y = -ang; scene.add(m); if (Math.abs(x1 - x0) > Math.abs(z1 - z0)) addCollider(x0, z0 - 0.1, x1, z0 + 0.1, 'fence'); else addCollider(x0 - 0.1, z0, x0 + 0.1, z1, 'fence'); };
  fence(-37, -24.5, 40, -24.5); fence(-37, -24.5, -37, 18.5); fence(40, -24.5, 40, 18.5);
  for (const [x0, x1] of [[-37, -28], [-18, -9], [3, 11], [23, 40]]) fence(x0, 18.5, x1, 18.5);
  scene.add(fb.build());
  // Straßenlaternen
  for (let x = -60; x <= 60; x += 20) {
    const lb2 = new Builder(); lb2.use('vcMetal').cyl(0.08, 0.12, 6, 8, 0x50565c, x, 3, 19.2).box(1.2, 0.08, 0.08, 0x50565c, x, 5.95, 19.8);
    scene.add(lb2.build());
    const bulb = mk(new THREE.BoxGeometry(0.5, 0.1, 0.3), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd9a0, emissiveIntensity: 0.1 }), x, 5.88, 20.3, false, false); W.night.push(bulb);
  }
  // Bäume & Hügel
  const tb2 = new Builder(); tb2.use('vc');
  const treeAt = (x, z, s) => { const t = makeTree(s); for (const k in t.g) for (const p of t.g[k]) { p.m.premultiply(new THREE.Matrix4().makeTranslation(x, 0, z)); (tb2.g[k] = tb2.g[k] || []).push(p); } };
  for (let i = 0; i < 60; i++) { const a = Math.random() * Math.PI * 2, r = rand(55, 120); const x = Math.cos(a) * r + 5, z = Math.sin(a) * r - 5; if (z > 17 && z < 31) continue; treeAt(x, z, rand(0.9, 1.6)); }
  for (const [x, z] of [[-36, -16], [-33, -20], [-38, -6], [-38, 2], [44, -10], [45, 0], [44, 10], [10, 33], [20, 34], [-10, 35], [0, 40], [30, 36], [-25, 34], [-55, 33], [-60, 12], [-50, -2], [-50, 18], [60, 14], [55, -20], [5, -32], [20, -30], [-15, -30]]) treeAt(x, z, rand(0.9, 1.4));
  const tg = tb2.build(); scene.add(tg);
  for (const [x, z] of [[-36, -16], [-38, -6], [-38, 2], [44, -10], [45, 0], [44, 10]]) addCollider(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 'tree');
  const hm = new THREE.MeshStandardMaterial({ color: col(0x5f8a45), roughness: 1, flatShading: true });
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = rand(190, 240); const h = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(30, 60), 1), hm); h.position.set(Math.cos(a) * r, -rand(8, 18), Math.sin(a) * r); h.scale.y = rand(0.35, 0.6); scene.add(h); }
  // Andere Fabriken in der Ferne
  const far = new Builder(); far.use('vc');
  for (const [x, z, w, h, d] of [[90, -60, 30, 12, 20], [-90, -70, 26, 10, 24], [120, 10, 20, 18, 20], [-120, -10, 24, 9, 30]]) { far.box(w, h, d, 0x9aa4ae, x, h / 2, z); far.cyl(1.2, 1.5, h * 2, 10, 0x8a6a5a, x + w / 3, h, z); }
  scene.add(far.build());
  // Geparkte Autos (Deko)
  for (const [x, z, r, c] of [[-35.5, 0.5, 0, 0x8a8f96], [-35.5, -4, 0, 0x2e6fbf], [36.6, 14, Math.PI / 2, 0xf1f1ef]]) { const c2 = makeCar(c); c2.group.position.set(x, 0, z); c2.group.rotation.y = r; scene.add(c2.group); addCollider(x - (r ? 2.3 : 1), z - (r ? 1 : 2.3), x + (r ? 2.3 : 1), z + (r ? 1 : 2.3), 'parked'); }
  // Parkplatz-Markierungen
  for (const z of [-6.5, -2, 2.5]) { const m = mk(new THREE.PlaneGeometry(2.6, 0.12), dash, -35.5, 0.04, z, false); m.rotation.x = -Math.PI / 2; }
  buildNav();
}
function rollDoorOpenStatic(x, z, w, h) {
  const m = mk(new THREE.CylinderGeometry(0.3, 0.3, w, 14), new THREE.MeshStandardMaterial({ color: col(0x9aa0a6), metalness: 0.5, roughness: 0.4 }), x, h + 0.3, z - 0.2);
  m.rotation.z = Math.PI / 2;
}

// ===== Navigation (A*-Gitter für Arbeiter) =====
const NAV = { x0: -40, z0: -26, cs: 0.5, nx: 168, nz: 116, grid: null };
function buildNav() {
  NAV.grid = new Uint8Array(NAV.nx * NAV.nz);
  const r = 0.38;
  for (const c of W.colliders) {
    if (!c.on) continue;
    const i0 = Math.floor((c.minX - r - NAV.x0) / NAV.cs), i1 = Math.floor((c.maxX + r - NAV.x0) / NAV.cs);
    const j0 = Math.floor((c.minZ - r - NAV.z0) / NAV.cs), j1 = Math.floor((c.maxZ + r - NAV.z0) / NAV.cs);
    for (let i = Math.max(0, i0); i <= Math.min(NAV.nx - 1, i1); i++) for (let j = Math.max(0, j0); j <= Math.min(NAV.nz - 1, j1); j++) NAV.grid[j * NAV.nx + i] = 1;
  }
}
const navCell = (x, z) => [Math.floor((x - NAV.x0) / NAV.cs), Math.floor((z - NAV.z0) / NAV.cs)];
const navFree = (i, j) => i >= 0 && j >= 0 && i < NAV.nx && j < NAV.nz && !NAV.grid[j * NAV.nx + i];
function nearestFree(i, j) {
  if (navFree(i, j)) return [i, j];
  for (let r = 1; r < 8; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) if (Math.max(Math.abs(di), Math.abs(dj)) === r && navFree(i + di, j + dj)) return [i + di, j + dj];
  return [i, j];
}
function lineFree(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / (NAV.cs * 0.5));
  for (let k = 1; k < n; k++) { const t = k / n; const [i, j] = navCell(lerp(ax, bx, t), lerp(az, bz, t)); if (!navFree(i, j)) return false; }
  return true;
}
function findPath(ax, az, bx, bz) {
  let [si, sj] = nearestFree(...navCell(ax, az)); let [gi, gj] = nearestFree(...navCell(bx, bz));
  const N = NAV.nx * NAV.nz, start = sj * NAV.nx + si, goal = gj * NAV.nx + gi;
  const gS = new Float32Array(N).fill(1e9), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const open = [start]; gS[start] = 0;
  const h = (k) => { const i = k % NAV.nx, j = (k / NAV.nx) | 0; const dx = Math.abs(i - gi), dz = Math.abs(j - gj); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
  const fS = new Float32Array(N).fill(1e9); fS[start] = h(start);
  let it = 0;
  while (open.length && it++ < 20000) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (fS[open[k]] < fS[open[bi]]) bi = k;
    const cur = open[bi]; open[bi] = open[open.length - 1]; open.pop();
    if (cur === goal) break;
    if (closed[cur]) continue; closed[cur] = 1;
    const ci = cur % NAV.nx, cj = (cur / NAV.nx) | 0;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue; const ni = ci + di, nj = cj + dj; if (!navFree(ni, nj)) continue;
      if (di && dj && (!navFree(ci + di, cj) || !navFree(ci, cj + dj))) continue;
      const nk = nj * NAV.nx + ni; if (closed[nk]) continue;
      const g = gS[cur] + (di && dj ? 1.414 : 1);
      if (g < gS[nk]) { gS[nk] = g; came[nk] = cur; fS[nk] = g + h(nk); open.push(nk); }
    }
  }
  if (came[goal] < 0 && goal !== start) return [new THREE.Vector3(bx, 0, bz)];
  const cells = []; let k = goal; while (k !== -1 && k !== start) { cells.push(k); k = came[k]; } cells.reverse();
  const pts = cells.map(k => new THREE.Vector3(NAV.x0 + (k % NAV.nx + 0.5) * NAV.cs, 0, NAV.z0 + (((k / NAV.nx) | 0) + 0.5) * NAV.cs));
  pts.push(new THREE.Vector3(bx, 0, bz));
  // Pfad glätten
  const out = []; let a = new THREE.Vector3(ax, 0, az), i = 0;
  while (i < pts.length) { let j = pts.length - 1; while (j > i && !lineFree(a.x, a.z, pts[j].x, pts[j].z)) j--; out.push(pts[j]); a = pts[j]; i = j + 1; }
  return out;
}
