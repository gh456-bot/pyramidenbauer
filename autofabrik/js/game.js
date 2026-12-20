'use strict';
// ===== Spielzustand (alles, was gespeichert wird) =====
const UPG = {
  carry: { name: 'Tragkraft', desc: 'Mehr Paletten auf einmal tragen', vals: [2, 3, 4, 6, 8], cost: [0, 450, 1600, 4500, 10000], fmt: v => v + ' Stück' },
  speed: { name: 'Sicherheitsschuhe', desc: 'Schneller laufen', vals: [1, 1.15, 1.3, 1.45], cost: [0, 600, 2200, 6000], fmt: v => Math.round(v * 100) + ' %' },
  tool: { name: 'Profi-Werkzeug', desc: 'Schneller reparieren', vals: [1, 1.35, 1.7, 2.1], cost: [0, 350, 1800, 5000], fmt: v => Math.round(v * 100) + ' %' },
  maint: { name: 'Maschinen-Wartung', desc: 'Alle Maschinen arbeiten schneller', vals: [1, 1.2, 1.4, 1.6, 1.85], cost: [0, 3000, 8000, 17000, 32000], fmt: v => Math.round(v * 100) + ' %', hall: 1 },
  truck: { name: 'Großer LKW', desc: 'Mehr Ware pro Lieferung', vals: [12, 20, 30], cost: [0, 2500, 8000], fmt: v => v + ' Paletten', hall: 1 },
  express: { name: 'Express-Abholung', desc: 'Versand wird öfter abgeholt', vals: [120, 80, 50, 30], cost: [0, 2000, 6000, 12000], fmt: v => 'alle ' + v + ' s', hall: 1 },
  rackcap: { name: 'Regal-Fachböden', desc: 'Regale fassen mehr', vals: [9, 12], cost: [0, 5000], fmt: v => v + ' Plätze', hall: 1 },
};
const TRADERS = [
  { id: 'stahlm', name: 'Stahl-Müller GmbH', desc: 'Stahl aus dem Ruhrpott', items: ['stahl', 'blech'], lvl: 3 },
  { id: 'gummi', name: 'Gummi-Gerd', desc: 'Kautschuk & Kunststoff', items: ['gummi', 'kunst'], lvl: 5 },
  { id: 'alunord', name: 'AluNord Metalle', desc: 'Leichtmetalle & Kupfer', items: ['alu', 'kupfer'], lvl: 8 },
];
const COMPANIES = ['Brummer Motors', 'Volta Automobile', 'Kobold Fahrzeugbau', 'Rasant Sportwagen', 'Nordwind Werke', 'Stadtfloh AG', 'Ostwerk Mobil'];
const HALL_PRICE = 3500, HALL_LVL = 3, EXPAND_PRICE = 40000, EXPAND_LVL = 8, RACK_PRICE = 350, DELIVERY_FEE = 40;
const WORKER = { hire: 1000, wage: 120, lvl: 5 }, MECH = { hire: 1500, wage: 160, lvl: 4 };
const FAULTS = [
  { id: 'reifen', name: 'Reifen wechseln', spot: ['wheelFL', 'wheelFR', 'wheelRL', 'wheelRR'], time: 3.2, pay: 80, part: 'reifen' },
  { id: 'bremse', name: 'Bremsen erneuern', spot: ['wheelFL', 'wheelFR', 'wheelRL', 'wheelRR'], time: 4, pay: 115, part: 'bremse' },
  { id: 'oel', name: 'Ölwechsel', spot: ['front'], time: 3.5, pay: 70 },
  { id: 'batt', name: 'Batterie tauschen', spot: ['front'], time: 2.5, pay: 60 },
  { id: 'licht', name: 'Scheinwerfer tauschen', spot: ['front'], time: 2.2, pay: 50 },
  { id: 'auspuff', name: 'Auspuff schweißen', spot: ['rear'], time: 4.5, pay: 110, part: 'auspuff', weld: true },
  { id: 'stoss', name: 'Stoßstange ersetzen', spot: ['rear'], time: 3, pay: 90, part: 'stoss' },
  { id: 'delle', name: 'Delle ausbeulen', spot: ['sideL', 'sideR'], time: 4, pay: 95, part: 'kotfl' },
  { id: 'diag', name: 'Fehlerspeicher auslesen', spot: ['sideL', 'sideR'], time: 2, pay: 45 },
];
const JOB_TYPES = {
  altreifen: { name: 'Altreifen entsorgen', desc: 'Bring die Altreifen vom Hof zum grünen Container.', item: 'altreifen', n: [3, 6], pay: 35 },
  paket: { name: 'Paket zustellen', desc: 'Bring die Pakete zum Briefkasten am Haus gegenüber.', item: 'paket', n: [1, 2], pay: 90 },
  oel: { name: 'Ölfässer einräumen', desc: 'Räume die Ölfässer vom Hof ins Werkstatt-Regal.', item: 'oel', n: [3, 5], pay: 40 },
};
function newState() {
  return {
    v: 1, money: 300, xp: 0, level: 1, day: 1, time: 7.5, play: 0, hall: 0,
    up: { carry: 0, speed: 0, tool: 0, maint: 0, truck: 0, express: 0, rackcap: 0 },
    inv: {}, workers: 0, mechs: 0, contracts: [], offers: [], jobOffers: [], job: null, obj: 0,
    prices: {}, market: {}, deliveries: [], vTimer: 120, cid: 1,
    stats: { earned: 0, repaired: 0, produced: 0, sold: 0, jobs: 0, contracts: 0, spent: 0 },
    seen: {},
  };
}
let S = newState();
const upv = k => UPG[k].vals[S.up[k]];
const xpNeed = l => Math.round(80 * Math.pow(l, 1.5));

// ===== Lager-Speicher (Zonen, Regale, Maschinentische, Haufen) =====
const STORES = {};
class Store {
  constructor(id, o) {
    this.id = id; this.items = []; this.cap = o.cap; this.accept = o.accept || (() => true);
    this.slots = o.slots || []; this.name = o.name || 'Lager'; this.access = o.access; this.rect = o.rect; this.r = o.r || 1.8;
    this.onAdd = o.onAdd; this.hidden = o.hidden; this.kind = o.kind || 'store'; this.npc = o.npc !== false;
    this.group = new THREE.Group(); if (o.pos) this.group.position.copy(o.pos); this.group.rotation.y = o.rotY || 0; scene.add(this.group);
    this.meshes = []; STORES[id] = this;
  }
  get n() { return this.items.length; }
  count(t) { let c = 0; for (const i of this.items) if (i === t) c++; return c; }
  types() { const m = {}; for (const i of this.items) m[i] = (m[i] || 0) + 1; return Object.keys(m).sort((a, b) => m[b] - m[a]); }
  free() { return this.cap - this.items.length; }
  canAccept(t) { return this.items.length < this.cap && this.accept(t, this); }
  add(t, n = 1, force = false) {
    let k = 0; while (k < n && this.items.length < this.cap && (force || this.accept(t, this))) { this.items.push(t); k++; }
    if (k) { this.items.sort(); this.refresh(); if (this.onAdd) this.onAdd(t, k, this); }
    return k;
  }
  take(t, n = 1) {
    let k = 0; for (let i = this.items.length - 1; i >= 0 && k < n; i--) if (this.items[i] === t) { this.items.splice(i, 1); k++; }
    if (k) this.refresh(); return k;
  }
  set(items) { this.items = items.filter(t => ITEMS[t]).slice(0, this.cap); this.items.sort(); this.refresh(); }
  refresh() {
    if (this.hidden) return;
    const colH = {};
    for (let i = 0; i < this.slots.length; i++) {
      const t = this.items[i], s = this.slots[i];
      let m = this.meshes[i];
      if (m && m.userData.t !== t) { this.group.remove(m); m = this.meshes[i] = null; }
      if (t && !m) { m = itemMesh(t); m.userData.t = t; m.rotation.y = s.r || 0; if (s.s) m.scale.setScalar(s.s); this.group.add(m); this.meshes[i] = m; }
      if (m) { const c = s.c === undefined ? i : s.c; m.position.set(s.x, s.y + (colH[c] || 0), s.z); colH[c] = (colH[c] || 0) + (s.c === undefined ? 0 : itemH(t)); }
    }
  }
  destroy() { scene.remove(this.group); delete STORES[this.id]; }
}
// Raster-Plätze: Spalten x Reihen x Lagen
function gridSlots(cols, rows, layers, dx, dz, y0 = 0) {
  const s = [];
  for (let l = 0; l < layers; l++) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) s.push({ x: (c - (cols - 1) / 2) * dx, y: y0, z: (r - (rows - 1) / 2) * dz, c: r * cols + c, r: 0 });
  return s;
}
function rectDist(p, r) { const dx = Math.max(r.x0 - p.x, 0, p.x - r.x1), dz = Math.max(r.z0 - p.z, 0, p.z - r.z1); return Math.hypot(dx, dz); }

// ===== Laufzeit-Objekte =====
const R = {
  player: null, machines: [], racks: [], piles: [], vehicles: [], npcs: [], car: null, truck: null, van: null,
  dyn: [], markers: [], target: null, holdT: 0, sel: 0, floats: [],
};
function setupStores() {
  const dz = W.zones.delivery, vz = W.zones.versand;
  new Store('delivery', { name: 'Anlieferung', cap: 30, pos: new THREE.Vector3((dz.x0 + dz.x1) / 2, 0.03, (dz.z0 + dz.z1) / 2), slots: gridSlots(5, 3, 2, 1.65, 1.6), rect: dz, access: new THREE.Vector3(17, 0, 2.6), r: 1.0, kind: 'zone' });
  new Store('versand', { name: 'Versand', cap: 30, pos: new THREE.Vector3((vz.x0 + vz.x1) / 2, 0.03, (vz.z0 + vz.z1) / 2), slots: gridSlots(5, 3, 2, 1.65, 1.6), rect: vz, access: new THREE.Vector3(-3, 0, 2.6), r: 1.0, kind: 'versand', accept: t => ITEMS[t].kind === 'prod' || ITEMS[t].kind === 'mat' });
  // Werkstatt-Regal (Ölfass-Job)
  const sh = []; for (const y of [0.13, 1.03]) for (const z of [-0.85, 0, 0.85]) sh.push({ x: 0, y, z, r: 0 });
  new Store('shelf', { name: 'Werkstatt-Regal', cap: 6, pos: new THREE.Vector3(-29.3, 0, 2.9), slots: sh, access: new THREE.Vector3(-28.2, 0, 2.9), accept: t => t === 'oel', onAdd: (t, k) => jobDeliver(t, k), npc: false });
  new Store('dump', { name: 'Altreifen-Container', cap: 999, pos: new THREE.Vector3(-34, 0, 8.5), access: new THREE.Vector3(-34, 0, 10), hidden: true, accept: t => t === 'altreifen', onAdd: (t, k, s) => { s.items.length = 0; jobDeliver(t, k); }, npc: false, r: 2.2 });
  new Store('mailbox', { name: 'Briefkasten', cap: 999, pos: W.MAILBOX.clone(), access: W.MAILBOX.clone(), hidden: true, accept: t => t === 'paket', onAdd: (t, k, s) => { s.items.length = 0; jobDeliver(t, k); }, npc: false, r: 1.6 });
  new Store('jobpile', { name: 'Hof', cap: 8, pos: new THREE.Vector3(-23, 0.03, 12), slots: gridSlots(4, 2, 1, 1.2, 1.2), access: new THREE.Vector3(-23, 0, 10.5), accept: t => ITEMS[t].kind === 'job', npc: false, r: 1.8, rect: { x0: -25.4, x1: -20.6, z0: 11, z1: 13 } });
}
function allStores() { return Object.values(STORES); }

// ===== Spieler =====
function makePlayer() {
  const ch = makeCharacter({ suit: 0x2c4f86, vest: 0xff7a1a, hat: 0xd23a2a, cap: true });
  scene.add(ch.root);
  ch.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { ch, pos: new THREE.Vector3(-22, 0, 4), vy: 0, rot: Math.PI, speed: 0, carry: { type: null, n: 0 }, carryGrp: new THREE.Group(), working: false };
}
function refreshCarry(who) {
  const g = who.carryGrp || (who.carryGrp = new THREE.Group());
  if (!g.parent) who.ch.carry.add(g);
  while (g.children.length) g.remove(g.children[0]);
  const c = who.carry; let y = -0.3;
  for (let i = 0; i < c.n; i++) { const m = itemMesh(c.type); m.scale.setScalar(0.5); m.position.set(0, y, 0); g.add(m); y += itemH(c.type) * 0.5; }
}
function carryCap() { return upv('carry'); }

// ===== Kollision =====
function collide(p, r) {
  const list = W.colliders;
  for (let pass = 0; pass < 2; pass++) {
    for (const c of list) if (c.on) pushOut(p, r, c);
    for (const c of R.dyn) pushOut(p, r, c);
  }
  p.x = clamp(p.x, -70, 70); p.z = clamp(p.z, -30, 46);
}
function pushOut(p, r, c) {
  const cx = clamp(p.x, c.minX, c.maxX), cz = clamp(p.z, c.minZ, c.maxZ);
  const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
  if (d2 < r * r) {
    if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
    else { const l = p.x - c.minX, rr = c.maxX - p.x, t = p.z - c.minZ, b = c.maxZ - p.z, m = Math.min(l, rr, t, b); if (m === l) p.x = c.minX - r; else if (m === rr) p.x = c.maxX + r; else if (m === t) p.z = c.minZ - r; else p.z = c.maxZ + r; }
  }
}
function inBuilding(p) { for (const b of [W.garage, W.hall]) if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1) return b; return null; }

// ===== Fahrzeuge auf Pfaden =====
function samplePath(segs) {
  const pts = [], rev = [], stops = [];
  for (const sg of segs) {
    const P = sg.p; let arr = [];
    if (sg.bez) { for (let i = 0; i <= 24; i++) { const t = i / 24, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t; arr.push(new THREE.Vector2(a * P[0][0] + b * P[1][0] + c * P[2][0], a * P[0][1] + b * P[1][1] + c * P[2][1])); } }
    else { const A = new THREE.Vector2(...P[0]), B = new THREE.Vector2(...P[1]), n = Math.max(2, Math.ceil(A.distanceTo(B) / 2)); for (let i = 0; i <= n; i++) arr.push(A.clone().lerp(B, i / n)); }
    if (pts.length) arr.shift();
    for (const a of arr) { pts.push(a); rev.push(!!sg.rev); }
    stops.push(pts.length - 1);
  }
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1]));
  return { pts, rev, L, stops: stops.map(i => L[i]), total: L[L.length - 1] };
}
class Vehicle {
  constructor(model, segs, o = {}) {
    this.m = model; this.path = samplePath(segs); this.s = 0; this.v = 0; this.vmax = o.vmax || 9; this.acc = o.acc || 4; this.pause = 0; this.done = false;
    this.cl = { minX: 0, maxX: 0, minZ: 0, maxZ: 0, on: true }; R.dyn.push(this.cl);
    scene.add(model.group); this.place(); R.vehicles.push(this);
  }
  setPath(segs) { this.path = samplePath(segs); this.s = 0; this.v = 0; this.done = false; }
  place() {
    const P = this.path, s = clamp(this.s, 0, P.total);
    let i = 1; while (i < P.L.length - 1 && P.L[i] < s) i++;
    const a = P.pts[i - 1], b = P.pts[i], t = (s - P.L[i - 1]) / Math.max(1e-6, P.L[i] - P.L[i - 1]);
    const x = lerp(a.x, b.x, t), z = lerp(a.y, b.y, t);
    let dx = b.x - a.x, dz = b.y - a.y; if (P.rev[i]) { dx = -dx; dz = -dz; }
    const g = this.m.group; g.position.set(x, 0, z);
    const h = Math.atan2(dx, dz); g.rotation.y = this.s === 0 && !this.started ? h : angLerp(g.rotation.y, h, 0.35); this.started = true;
    // Kollisionsbox
    const L = this.m.L || 4.4, Wd = this.m.W || 1.8, c = Math.abs(Math.cos(g.rotation.y)), sn = Math.abs(Math.sin(g.rotation.y));
    const off = ((this.m.front || L / 2) + (this.m.back || -L / 2)) / 2;
    const cx = x + Math.sin(g.rotation.y) * off, cz = z + Math.cos(g.rotation.y) * off;
    const hx = (sn * L + c * Wd) / 2, hz = (c * L + sn * Wd) / 2;
    Object.assign(this.cl, { minX: cx - hx, maxX: cx + hx, minZ: cz - hz, maxZ: cz + hz });
  }
  update(dt) {
    if (this.done) return;
    if (this.pause > 0) { this.pause -= dt; return; }
    const P = this.path; let next = P.total; for (const st of P.stops) if (st > this.s + 0.01) { next = st; break; }
    const rem = next - this.s, vt = Math.min(this.vmax, Math.sqrt(2 * this.acc * Math.max(0, rem)) + 0.4);
    this.v = this.v < vt ? Math.min(vt, this.v + this.acc * dt) : vt;
    const ds = Math.min(this.v * dt, rem); this.s += ds;
    for (const w of this.m.wheels) w.rotation.x += (P.rev[Math.min(P.L.length - 1, this.idx(this.s))] ? -1 : 1) * ds / this.m.r;
    if (rem - ds < 0.005) { this.s = next; this.v = 0; this.pause = 0.5; if (next >= P.total - 0.001) { this.done = true; this.onDone && this.onDone(); } }
    this.place();
  }
  idx(s) { const L = this.path.L; let i = 1; while (i < L.length - 1 && L[i] < s) i++; return i; }
  remove() { scene.remove(this.m.group); R.dyn.splice(R.dyn.indexOf(this.cl), 1); R.vehicles.splice(R.vehicles.indexOf(this), 1); }
}
const PATHS = {
  carIn: [{ p: [[45, 26], [-12, 26]] }, { bez: 1, p: [[-12, 26], [-23, 26], [-23, 14]] }, { p: [[-23, 14], [-23, W.LIFT.z]] }],
  carOut: [{ p: [[-23, W.LIFT.z], [-23, 14]], rev: 1 }, { bez: 1, rev: 1, p: [[-23, 14], [-23, 22], [-32, 22]] }, { p: [[-32, 22], [130, 22]] }],
  truckIn: [{ p: [[-95, 22], [30, 22]] }, { bez: 1, rev: 1, p: [[30, 22], [17, 22], [17, 16.6]] }],
  truckOut: [{ bez: 1, p: [[17, 16.6], [17, 26], [5, 26]] }, { p: [[5, 26], [-135, 26]] }],
  vanIn: [{ p: [[-90, 22], [8, 22]] }, { bez: 1, rev: 1, p: [[8, 22], [-3, 22], [-3, 13.4]] }],
  vanOut: [{ bez: 1, p: [[-3, 13.4], [-3, 26], [-15, 26]] }, { p: [[-15, 26], [-135, 26]] }],
};

// ===== Geld, Erfahrung, Meldungen =====
function earn(n, pos, why) {
  S.money += n; S.stats.earned += n;
  if (pos) UI.float(pos, '+' + fmt(n), '#7dff9a'); AudioSys.play('cash');
}
function spend(n) { if (S.money < n) { UI.toast('Nicht genug Geld! Dir fehlen ' + fmt(n - S.money) + '.', 'bad'); AudioSys.play('error'); return false; } S.money -= n; S.stats.spent += n; return true; }
function addXP(n) {
  S.xp += n;
  while (S.xp >= xpNeed(S.level)) {
    S.xp -= xpNeed(S.level); S.level++;
    AudioSys.play('level');
    const un = Object.entries(MACHINES).filter(([k, d]) => d.lvl === S.level).map(([k, d]) => d.name);
    TRADERS.filter(t => t.lvl === S.level).forEach(t => un.push('Händler ' + t.name));
    if (S.level === HALL_LVL) un.push('Lagerhalle kaufbar');
    if (S.level === MECH.lvl) un.push('Mechaniker einstellen');
    if (S.level === WORKER.lvl) un.push('Lagerarbeiter einstellen');
    if (S.level === EXPAND_LVL) un.push('Hallenausbau');
    UI.levelUp(S.level, un);
  }
}

// ===== Reparatur-Kunden =====
function spawnCustomer() {
  const m = makeCar(pick(CAR_COLORS));
  const n = S.level < 2 ? randi(1, 2) : S.level < 5 ? randi(2, 3) : randi(2, 4);
  const used = new Set(), faults = [];
  const pool = FAULTS.slice().sort(() => Math.random() - 0.5);
  for (const f of pool) { if (faults.length >= n) break; const sp = f.spot.filter(s => !used.has(s)); if (!sp.length) continue; const s = pick(sp); used.add(s); faults.push({ f, spot: s, prog: 0, done: false, by: null }); }
  const v = new Vehicle(m, PATHS.carIn, { vmax: 11, acc: 5 });
  R.car = { v, m, faults, phase: 'in', t: 0, name: pick(CAR_NAMES) };
  v.onDone = () => { R.car.phase = 'wait'; R.car.t = 0; AudioSys.play('horn'); makeMarkers(); };
}
function makeMarkers() {
  clearMarkers();
  for (const fa of R.car.faults) {
    const sp = makeLabel(fa.f.name, { scale: 2.5, sub: fa.f.part ? 'Bonus mit eigenem Teil' : 'E gedrückt halten', color: '#ff8a1a', depthTest: false });
    sp.renderOrder = 10; scene.add(sp); fa.label = sp; R.markers.push(sp);
  }
}
function clearMarkers() { for (const m of R.markers) scene.remove(m); R.markers = []; }
function faultWorld(fa) { const v = R.car.m.spots[fa.spot].clone(); return R.car.m.group.localToWorld(v); }
function finishFault(fa, who) {
  fa.done = true; if (fa.label) { scene.remove(fa.label); fa.label = null; }
  const pos = faultWorld(fa);
  let pay = Math.round(fa.f.pay * (1 + (S.level - 1) * 0.06));
  if (who === R.player && fa.f.part && R.player.carry.type === fa.f.part) {
    R.player.carry.n--; if (!R.player.carry.n) R.player.carry.type = null; refreshCarry(R.player);
    pay += ITEMS[fa.f.part].value + 60; UI.toast('Eigenes Teil verbaut: +' + fmt(ITEMS[fa.f.part].value + 60) + ' Bonus!', 'good');
  }
  earn(pay, pos); addXP(8); AudioSys.play('done');
  if (R.car.faults.every(f => f.done)) {
    const tip = Math.round(rand(20, 70) * (R.car.t < 60 ? 1.6 : 1));
    setTimeout(() => { earn(tip, R.car ? R.car.m.group.position.clone().add(new THREE.Vector3(0, 2.2, 0)) : null); UI.toast(`Auto fertig! Trinkgeld ${fmt(tip)}${R.car && R.car.t < 60 ? ' (Schnell-Bonus)' : ''}`, 'good'); }, 400);
    S.stats.repaired++; addXP(12);
    R.car.phase = 'out';
    setTimeout(() => { if (!R.car) return; R.car.v.setPath(PATHS.carOut); R.car.v.onDone = () => { R.car.v.remove(); R.car = null; R.nextCar = rand(3, 7); }; }, 1200);
  }
}
function updateCustomers(dt) {
  if (!R.car) { R.nextCar = (R.nextCar === undefined ? 2 : R.nextCar) - dt; if (R.nextCar <= 0) spawnCustomer(); return; }
  const c = R.car; c.t += dt;
  if (c.phase === 'wait') {
    for (const fa of c.faults) if (fa.label) { const p = faultWorld(fa); fa.label.position.set(p.x, 1.9 + Math.sin(performance.now() / 300 + p.x) * 0.08, p.z); }
  }
}

// ===== Nebenjobs (Auftragstafel) =====
function genJobOffers() {
  const ks = Object.keys(JOB_TYPES);
  S.jobOffers = [0, 1, 2].map(() => { const k = pick(ks), d = JOB_TYPES[k]; const n = randi(d.n[0], d.n[1]); return { k, n, pay: Math.round(d.pay * (1 + S.level * 0.05)), bonus: Math.round(n * d.pay * 0.6) }; });
}
function acceptJob(i) {
  if (S.job) { UI.toast('Du hast schon einen Job. Erst fertig machen!', 'bad'); return; }
  const o = S.jobOffers[i]; if (!o) return;
  S.job = { k: o.k, n: o.n, done: 0, pay: o.pay, bonus: o.bonus };
  STORES.jobpile.set(Array(o.n).fill(JOB_TYPES[o.k].item));
  S.jobOffers.splice(i, 1); if (S.jobOffers.length < 2) genJobOffers();
  UI.toast('Job angenommen: ' + JOB_TYPES[o.k].name + ' – die Ware liegt vor der Werkstatt.', 'info');
  S.seen.job = 1;
}
function jobDeliver(t, k) {
  const j = S.job; if (!j || JOB_TYPES[j.k].item !== t) return;
  j.done += k; earn(j.pay * k, R.player.pos.clone().add(new THREE.Vector3(0, 2, 0))); addXP(3 * k);
  if (j.done >= j.n) {
    earn(j.bonus); addXP(15); S.stats.jobs++; UI.toast(`Job erledigt! Bonus ${fmt(j.bonus)}`, 'good'); S.job = null;
    if (t === 'oel') setTimeout(() => STORES.shelf.set([]), 20000);
  }
}

// ===== Händler & LKW-Lieferung =====
function priceOf(t) { return Math.round(ITEMS[t].price * (S.prices[t] || 1)); }
function marketOf(t) { return Math.round(ITEMS[t].value * (S.market[t] || 1)); }
function rollMarket() {
  for (const k in ITEMS) { if (ITEMS[k].kind === 'mat') S.prices[k] = +(rand(0.8, 1.25)).toFixed(2); if (ITEMS[k].kind === 'prod') S.market[k] = +(rand(0.85, 1.2)).toFixed(2); }
  const cheap = Object.keys(S.prices).filter(k => S.prices[k] < 0.87);
  if (S.hall && cheap.length) UI.toast('Marktnachricht: ' + cheap.map(k => ITEMS[k].name).join(', ') + ' heute besonders günstig!', 'info');
}
function orderGoods(cart) {
  const n = Object.values(cart).reduce((a, b) => a + b, 0); if (!n) return false;
  const cost = Object.entries(cart).reduce((a, [k, q]) => a + priceOf(k) * q, 0) + DELIVERY_FEE;
  if (!spend(cost)) return false;
  S.deliveries.push({ items: Object.assign({}, cart) });
  UI.toast(`Bestellt: ${n} Paletten für ${fmt(cost)}. Der LKW ist unterwegs!`, 'good'); AudioSys.play('cash');
  S.seen.order = 1; return true;
}
function updateTrucks(dt) {
  if (!R.truck && S.deliveries.length && S.hall) {
    const d = S.deliveries[0];
    const tr = makeTruck(pick(['STAHL-MÜLLER', 'ALUNORD', 'GUMMI-GERD', 'SPEDITION FIX']));
    const v = new Vehicle(tr, PATHS.truckIn, { vmax: 11, acc: 3.5 });
    R.truck = { v, tr, phase: 'in', d, t: 0 };
    v.onDone = () => { R.truck.phase = 'unload'; R.truck.t = 0; AudioSys.play('horn'); UI.toast('Der LKW ist da und lädt ab!', 'info'); };
  }
  const T = R.truck; if (!T) return;
  T.t += dt;
  const open = T.phase === 'unload' ? 1 : 0;
  for (const d of T.tr.doors) d.piv.rotation.y = lerp(d.piv.rotation.y, d.s * open * 1.9 * -1, dt * 3);
  if (T.phase === 'unload' && T.t > 1) {
    T.acc = (T.acc || 0) + dt;
    if (T.acc > 0.35) {
      T.acc = 0;
      const k = Object.keys(T.d.items).find(k => T.d.items[k] > 0);
      if (!k) { S.deliveries.shift(); T.phase = 'out'; T.v.setPath(PATHS.truckOut); T.v.onDone = () => { T.v.remove(); R.truck = null; }; return; }
      if (STORES.delivery.add(k, 1, true)) { T.d.items[k]--; AudioSys.play('drop'); }
      else if (!T.warned) { T.warned = true; UI.toast('Die Anlieferung ist voll! Räum Paletten ins Regal.', 'bad'); }
    }
  }
}
// Versand-Abholung
function callPickup() {
  if (R.van) { UI.toast('Der Transporter ist schon unterwegs.', 'info'); return; }
  if (!STORES.versand.n) { UI.toast('Im Versand liegt noch nichts.', 'bad'); return; }
  const v = new Vehicle(makeVan(), PATHS.vanIn, { vmax: 10 });
  R.van = { v, phase: 'in', acc: 0, sum: 0 }; S.vTimer = upv('express');
  v.onDone = () => { R.van.phase = 'load'; AudioSys.play('horn'); };
  UI.toast('Abholung bestellt.', 'info');
}
function sellItem(t) {
  const c = S.contracts.find(c => c.item === t && c.done < c.qty);
  if (c) { c.done++; addXP(1); if (c.done >= c.qty) { earn(c.reward); addXP(c.xp); S.stats.contracts++; UI.toast(`Auftrag von ${c.company} erfüllt: +${fmt(c.reward)}`, 'good'); S.contracts.splice(S.contracts.indexOf(c), 1); } return 0; }
  const v = ITEMS[t].kind === 'prod' ? marketOf(t) : Math.round(ITEMS[t].price * 0.6);
  S.money += v; S.stats.earned += v; S.stats.sold++; addXP(1); return v;
}
function updateVan(dt) {
  if (S.hall && STORES.versand.n && !R.van) { S.vTimer -= dt; if (S.vTimer <= 0) callPickup(); }
  const V = R.van; if (!V) return;
  if (V.phase === 'load') {
    V.acc += dt;
    if (V.acc > 0.25) {
      V.acc = 0; const t = STORES.versand.items[STORES.versand.items.length - 1];
      if (t) { STORES.versand.take(t, 1); V.sum += sellItem(t); }
      else {
        V.phase = 'out'; if (V.sum) { UI.float(V.v.m.group.position.clone().add(new THREE.Vector3(0, 3, 0)), '+' + fmt(V.sum), '#7dff9a'); AudioSys.play('cash'); UI.toast('Ware abgeholt: ' + fmt(V.sum) + ' verdient.', 'good'); }
        V.v.setPath(PATHS.vanOut); V.v.onDone = () => { V.v.remove(); R.van = null; };
      }
    }
  }
}

// ===== Kundenaufträge =====
function genOffers() {
  const prods = new Set(); for (const [k, d] of Object.entries(MACHINES)) if (d.lvl <= S.level + 1) Object.keys(d.out).forEach(p => prods.add(p));
  const arr = [...prods]; if (!arr.length) arr.push('bremse');
  S.offers = [0, 1, 2].map(() => { const t = pick(arr), q = randi(4, 10 + S.level); const days = randi(1, 3); return { id: S.cid++, company: pick(COMPANIES), item: t, qty: q, done: 0, reward: Math.round(ITEMS[t].value * q * rand(1.3, 1.6) / 10) * 10, days, xp: q * 4 }; });
}
function acceptOffer(id) {
  if (S.contracts.length >= 3) { UI.toast('Maximal 3 Aufträge gleichzeitig.', 'bad'); return; }
  const i = S.offers.findIndex(o => o.id === id); if (i < 0) return;
  const o = S.offers.splice(i, 1)[0]; o.deadline = S.day + o.days; S.contracts.push(o);
  UI.toast(`Auftrag angenommen: ${o.qty}× ${ITEMS[o.item].name} für ${o.company}. Bring die Ware in den Versand.`, 'good');
  S.seen.contract = 1;
}

// ===== Maschinen =====
class Machine {
  constructor(slot, type, sv) {
    this.slot = slot; this.type = type; this.d = MACHINES[type];
    const mm = makeMachineModel(type); this.group = mm.group; this.anim = mm.anim;
    const sl = W.machineSlots[slot]; this.group.position.set(sl.x, 0.03, sl.z); scene.add(this.group);
    const base = new THREE.Vector3(sl.x, 0, sl.z);
    const ins = Object.keys(this.d.in);
    this.inS = new Store('m' + slot + 'in', { name: this.d.name + ' – Eingang', cap: ins.length * 4, pos: base.clone().add(new THREE.Vector3(-2.75, 0.73, 0.2)), slots: [], access: base.clone().add(new THREE.Vector3(-2.75, 0, 1.6)), accept: t => !!this.d.in[t] && this.inS.count(t) < 4 * this.d.in[t], kind: 'min' });
    this.outS = new Store('m' + slot + 'out', { name: this.d.name + ' – Ausgang', cap: 8, pos: base.clone().add(new THREE.Vector3(2.75, 0.73, 0.2)), access: base.clone().add(new THREE.Vector3(2.75, 0, 1.6)), accept: () => false, kind: 'mout' });
    this.inS.machine = this.outS.machine = this;
    this.prog = 0; this.running = false; this.lvl = 1; this.made = 0;
    if (sv) { this.inS.set(sv.in || []); this.outS.set(sv.out || []); this.prog = sv.prog || 0; this.running = !!sv.running; this.lvl = sv.lvl || 1; this.made = sv.made || 0; }
    this.label = makeLabel(this.d.name, { scale: 3, sub: 'Bereit' }); this.label.position.set(sl.x, 4.6, sl.z); scene.add(this.label);
    this.cl = addCollider(sl.x - 3.45, sl.z - 1.4, sl.x + 3.45, sl.z + 0.9, 'machine');
    this.status = ''; buildNav();
  }
  speed() { return upv('maint') * (1 + (this.lvl - 1) * 0.25); }
  canStart() { for (const [t, q] of Object.entries(this.d.in)) if (this.inS.count(t) < q) return false; const outN = Object.values(this.d.out).reduce((a, b) => a + b, 0); return this.outS.free() >= outN; }
  update(dt) {
    if (!this.running && this.canStart()) { for (const [t, q] of Object.entries(this.d.in)) this.inS.take(t, q); this.running = true; this.prog = 0; }
    if (this.running) {
      this.prog += dt * this.speed() / this.d.time;
      if (this.prog >= 1) { for (const [t, q] of Object.entries(this.d.out)) this.outS.add(t, q, true); this.running = false; this.prog = 0; const n = Object.values(this.d.out).reduce((a, b) => a + b, 0); S.stats.produced += n; this.made += n; addXP(2); S.seen.produced = 1; }
    }
    const outN = Object.values(this.d.out).reduce((a, b) => a + b, 0);
    const st = this.running ? 'Läuft' : this.outS.free() < outN ? 'Ausgang voll!' : 'Wartet auf ' + Object.keys(this.d.in).filter(t => this.inS.count(t) < this.d.in[t]).map(t => ITEMS[t].short || ITEMS[t].name).join(' + ');
    const sub = (this.running ? st + ' ' + Math.floor(this.prog * 10) * 10 + ' %' : st) + `  ·  ${this.inS.n} ▸ ${this.outS.n}`;
    if (sub !== this.status) { this.status = sub; this.label.userData.set(this.d.name + (this.lvl > 1 ? ' ★' + this.lvl : ''), sub, this.running ? '#22c55e' : st.startsWith('Ausgang') ? '#ef4444' : '#f2c21b'); }
    const L = this.anim.lights; L[0].emissiveIntensity = this.running ? 2.5 : 0.05; L[1].emissiveIntensity = !this.running && !st.startsWith('Ausgang') ? 2.5 : 0.05; L[2].emissiveIntensity = st.startsWith('Ausgang') ? 2.5 + Math.sin(performance.now() / 120) : 0.05;
    this.near = R.player && R.player.pos.distanceTo(this.group.position) < 12;
    this.label.visible = camera.position.distanceTo(this.label.position) > 7;
    animateMachine(this, dt, this.running, this.prog);
  }
  refreshTables() {
    for (const s of [this.inS, this.outS]) { while (s.group.children.length) s.group.remove(s.group.children[0]); s.meshes = []; const tps = s.types(); tps.slice(0, 2).forEach((t, i) => { const m = itemMesh(t); m.scale.setScalar(0.85); m.position.set(0, 0, 0); if (tps.length > 1) { m.scale.setScalar(0.55); m.position.x = i ? 0.3 : -0.3; } s.group.add(m); if (s.count(t) > 1) { const m2 = itemMesh(t); m2.scale.copy(m.scale); m2.position.copy(m.position); m2.position.y = itemH(t) * m.scale.y; s.group.add(m2); } }); }
  }
  destroy() { this.inS.destroy(); this.outS.destroy(); scene.remove(this.group); scene.remove(this.label); W.colliders.splice(W.colliders.indexOf(this.cl), 1); buildNav(); }
  save() { return { type: this.type, in: this.inS.items.slice(), out: this.outS.items.slice(), prog: this.prog, running: this.running, lvl: this.lvl, made: this.made }; }
}
// Maschinentische zeigen Ware kompakter an
Store.prototype._refresh = Store.prototype.refresh;
Store.prototype.refresh = function () { if (this.machine) return this.machine.refreshTables(); return this._refresh(); };

function buyMachine(type) {
  const d = MACHINES[type];
  if (!S.hall) { UI.toast('Du brauchst zuerst die Lagerhalle.', 'bad'); return; }
  if (S.level < d.lvl) { UI.toast(`${d.name} wird erst ab Level ${d.lvl} freigeschaltet.`, 'bad'); return; }
  if (!spend(d.price)) return;
  S.inv[type] = (S.inv[type] || 0) + 1; AudioSys.play('cash');
  UI.toast(`${d.name} gekauft! Geh in der Halle zu einem Bauplatz und drück E.`, 'good'); S.seen.buyM = 1;
}
function placeMachine(slot, type) {
  if (!S.inv[type]) return;
  S.inv[type]--; if (!S.inv[type]) delete S.inv[type];
  R.machines[slot] = new Machine(slot, type); AudioSys.play('build');
  Particles.puff(new THREE.Vector3(W.machineSlots[slot].x, 1, W.machineSlots[slot].z), 3, 0xbbbbbb);
  UI.toast(MACHINES[type].name + ' aufgestellt! Links Material rein, rechts Teile raus.', 'good'); S.seen.placeM = 1;
}
function removeMachine(slot) {
  const m = R.machines[slot]; if (!m) return;
  const items = m.inS.items.concat(m.outS.items);
  m.destroy(); R.machines[slot] = null;
  S.inv[m.type] = (S.inv[m.type] || 0) + 1;
  if (items.length) { const p = dropPile(new THREE.Vector3(W.machineSlots[slot].x, 0, W.machineSlots[slot].z + 2.4)); p.set(items); }
  UI.toast(MACHINES[m.type].name + ' abgebaut – sie liegt wieder im Inventar.', 'info');
}
function upgradeMachine(slot) {
  const m = R.machines[slot]; if (!m || m.lvl >= 3) return;
  const c = Math.round(m.d.price * (m.lvl === 1 ? 0.6 : 1.2));
  if (!spend(c)) return; m.lvl++; m.status = ''; AudioSys.play('build'); UI.toast(`${m.d.name} auf Stufe ${m.lvl} verbessert (+25 % Tempo).`, 'good');
}
// ===== Regale =====
function buildRack(i, items) {
  const sl = W.rackSlots[i];
  const g = makeRack(); g.position.set(sl.x, 0.03, sl.z); scene.add(g);
  const st = new Store('rack' + i, { name: 'Regal ' + (i + 1), cap: upv('rackcap'), pos: new THREE.Vector3(sl.x, 0.03, sl.z), slots: rackSlots().map(v => ({ x: v.x, y: v.y, z: v.z, r: 0 })), access: new THREE.Vector3(sl.x, 0, sl.z + 1.6), kind: 'rack' });
  if (st.cap > 9) { st.slots = []; for (const y of [0.13, 1.28, 2.38]) for (const x of [-1.35, -0.45, 0.45, 1.35]) st.slots.push({ x, y, z: 0, r: 0, s: 0.8 }); }
  const cl = addCollider(sl.x - 1.9, sl.z - 0.65, sl.x + 1.9, sl.z + 0.65, 'rack');
  R.racks[i] = { g, st, cl };
  if (items) st.set(items);
  buildNav();
}
function buyRack(i) {
  if (!spend(RACK_PRICE)) return;
  buildRack(i); AudioSys.play('build'); UI.toast('Lagerregal gebaut! Hier passen ' + upv('rackcap') + ' Paletten rein.', 'good'); S.seen.rack = 1;
}
function rebuildRacksCap() { R.racks.forEach((r, i) => { if (!r) return; const items = r.st.items.slice(); scene.remove(r.g); r.st.destroy(); W.colliders.splice(W.colliders.indexOf(r.cl), 1); R.racks[i] = null; buildRack(i, items); }); }
// Haufen auf dem Boden
let pileId = 0;
function dropPile(pos) {
  const st = new Store('pile' + (pileId++), { name: 'Stapel', cap: 8, pos: new THREE.Vector3(pos.x, 0.03, pos.z), slots: gridSlots(2, 2, 2, 1.1, 0.95), access: new THREE.Vector3(pos.x, 0, pos.z), kind: 'pile', r: 1.6 });
  R.piles.push(st); return st;
}

// ===== Halle kaufen / ausbauen =====
function setHall(tier, instant) {
  S.hall = tier;
  if (tier >= 1) {
    for (const k of ['versand', 'delivery', 'person']) { W.doors[k].target = 1; if (instant) W.doors[k].open = 1; }
    W.saleSign.visible = false; W.saleCl.on = false;
    W.hallLights.forEach(l => l.intensity = 0.3);
    W.lamps.forEach(l => { if (l.userData.hall) l.material.emissiveIntensity = 1.3; });
  }
  updateSlotMarkers(); buildNav();
}
function buyHall() {
  if (S.hall) return;
  if (S.level < HALL_LVL) { UI.toast(`Die Lagerhalle kannst du ab Level ${HALL_LVL} kaufen.`, 'bad'); return; }
  if (!spend(HALL_PRICE)) return;
  setHall(1); AudioSys.play('level'); AudioSys.play('door');
  UI.toast('Glückwunsch! Die Lagerhalle gehört dir. Die Tore öffnen sich…', 'good');
  if (!S.offers.length) genOffers();
}
function expandHall() {
  if (S.hall !== 1) return;
  if (S.level < EXPAND_LVL) { UI.toast(`Hallenausbau ab Level ${EXPAND_LVL}.`, 'bad'); return; }
  if (!spend(EXPAND_PRICE)) return;
  setHall(2); AudioSys.play('build'); UI.toast('Halle ausgebaut: alle 10 Bauplätze und 9 Regalplätze frei!', 'good');
}
// Bodenmarkierungen für Bauplätze
const slotMarks = [];
function updateSlotMarkers() {
  for (const m of slotMarks) scene.remove(m); slotMarks.length = 0;
  const mkTex = (txt, sub, c) => canvasTex(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = c; g.lineWidth = 10; g.setLineDash([28, 18]); g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = c; g.textAlign = 'center'; g.font = '800 64px "Barlow Condensed", Arial'; g.fillText(txt, w / 2, h / 2 + 4); g.font = '600 34px "Barlow Condensed", Arial'; g.fillText(sub, w / 2, h / 2 + 52); });
  const free = mkTex('BAUPLATZ', 'Maschine aufstellen (E)', '#f2c21b'), lock = mkTex('GESPERRT', 'Hallenausbau nötig', '#d23a2a');
  const rf = mkTex('REGALPLATZ', 'Regal bauen (E)', '#2f8fd0'), rl = mkTex('GESPERRT', 'Hallenausbau', '#d23a2a');
  if (!S.hall) return;
  W.machineSlots.forEach((s, i) => { if (R.machines[i]) return; slotMarks.push(floorDecal(s.tier <= S.hall ? free : lock, 7, 3.2, s.x, s.z - 0.2, 0, 0.025)); });
  W.rackSlots.forEach((s, i) => { if (R.racks[i]) return; slotMarks.push(floorDecal(s.tier <= S.hall ? rf : rl, 3.8, 1.4, s.x, s.z, 0, 0.025)); });
}

// ===== Arbeiter (NPCs) =====
const NAMES = ['Kalle', 'Jens', 'Ayşe', 'Mia', 'Olli', 'Svenja', 'Tarek', 'Bruno', 'Lena', 'Piotr', 'Nils', 'Emre'];
class NPC {
  constructor(kind, i) {
    this.kind = kind; this.name = NAMES[(i * 2 + (kind === 'mech' ? 1 : 0)) % NAMES.length];
    this.ch = makeCharacter(kind === 'mech' ? { suit: 0x55606b, vest: null, hat: 0x2b5aa0, cap: true, skin: pick([0xe2b38f, 0xc68a62, 0x8d5a3b, 0xf0c8a8]) } : { suit: 0x3a4a3a, vest: 0xf2e21b, hat: 0xf2c21b, skin: pick([0xe2b38f, 0xc68a62, 0x8d5a3b, 0xf0c8a8]) });
    scene.add(this.ch.root);
    this.pos = kind === 'mech' ? new THREE.Vector3(-18 - i, 0, 2) : new THREE.Vector3(6 + i * 1.5, 0, 1.5);
    this.rot = 0; this.path = []; this.task = null; this.wait = 0; this.carry = { type: null, n: 0 }; this.speed = 0; this.working = false;
    this.tag = makeLabel(this.name, { scale: 1.3, sub: kind === 'mech' ? 'Mechaniker' : 'Lagerarbeiter', color: kind === 'mech' ? '#2b5aa0' : '#f2c21b' }); this.tag.position.y = 2.35; this.ch.root.add(this.tag);
  }
  goTo(p) { this.path = findPath(this.pos.x, this.pos.z, p.x, p.z); }
  move(dt) {
    if (!this.path.length) { this.speed = 0; return true; }
    const t = this.path[0], dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
    const sp = 3.2 * (this.carry.n ? 0.9 : 1);
    if (d < 0.15) { this.path.shift(); return !this.path.length; }
    const st = Math.min(d, sp * dt); this.pos.x += dx / d * st; this.pos.z += dz / d * st; this.speed = sp;
    this.rot = angLerp(this.rot, Math.atan2(dx, dz), dt * 10);
    return false;
  }
  update(dt) {
    if (this.kind === 'mech') this.updMech(dt); else this.updWorker(dt);
    this.ch.root.position.copy(this.pos); this.ch.root.rotation.y = this.rot;
    this.ch.anim(dt, this.speed, this.carry.n > 0, this.working);
  }
  updMech(dt) {
    this.working = false;
    const c = R.car;
    if (!c || c.phase !== 'wait') { if (this.fa) this.fa.by = null; this.fa = null; if (!this.path.length && Math.random() < dt * 0.3) this.goTo(new THREE.Vector3(rand(-20, -17.5), 0, rand(-1, 4))); this.move(dt); return; }
    if (!this.fa || this.fa.done) {
      this.fa = c.faults.find(f => !f.done && !f.by && R.holdFault !== f);
      if (this.fa) { this.fa.by = this; const p = faultWorld(this.fa); this.path = [new THREE.Vector3(p.x, 0, p.z)]; }
    }
    if (this.fa) {
      if (this.move(dt)) {
        this.working = true; const p = c.m.group.position; this.rot = angLerp(this.rot, Math.atan2(p.x - this.pos.x, p.z - this.pos.z), dt * 8);
        this.fa.prog += dt * 0.55 * upv('tool') / this.fa.f.time;
        if (this.fa.f.weld && Math.random() < dt * 20) Particles.sparks(faultWorld(this.fa), 2, 0xbfe4ff, 2);
        if (this.fa.prog >= 1) { const f = this.fa; this.fa = null; f.by = null; finishFault(f, this); }
      }
    }
  }
  findTask() {
    const ms = R.machines.filter(Boolean), racks = R.racks.filter(Boolean).map(r => r.st);
    const busy = new Set(R.npcs.filter(n => n !== this && n.task).map(n => n.task.key));
    const sources = [STORES.delivery, ...racks, ...R.piles];
    // 0) Anlieferung fast voll: zuerst einlagern
    if (STORES.delivery.free() < 8) for (const t of STORES.delivery.types()) { const key = 'del:' + t; if (busy.has(key) && STORES.delivery.count(t) < 3) continue; const r = racks.find(r => r.canAccept(t)); if (r) return { from: STORES.delivery, to: r, t, key }; }
    // 1) Fertige Teile abholen
    for (const m of ms) for (const t of m.outS.types()) {
      const key = m.outS.id + ':' + t; if (busy.has(key)) continue;
      const next = ms.find(o => o !== m && o.inS.canAccept(t));
      const to = next ? next.inS : STORES.versand.canAccept(t) ? STORES.versand : racks.find(r => r.canAccept(t));
      if (to) return { from: m.outS, to, t, key };
    }
    // 2) Maschinen mit Material versorgen
    for (const m of ms) for (const t of Object.keys(m.d.in)) {
      if (m.inS.count(t) >= 2 * m.d.in[t]) continue;
      const key = m.inS.id + ':' + t; if (busy.has(key)) continue;
      const src = sources.find(s => s.count(t) > 0 && s !== m.inS);
      if (src) return { from: src, to: m.inS, t, key };
    }
    // 3) Anlieferung einlagern
    for (const t of STORES.delivery.types()) { const key = 'del:' + t; if (busy.has(key) && STORES.delivery.count(t) < 3) continue; const r = racks.find(r => r.canAccept(t)); if (r) return { from: STORES.delivery, to: r, t, key }; }
    return null;
  }
  updWorker(dt) {
    this.working = false;
    if (!S.hall) { this.move(dt); return; }
    if (!this.task) {
      this.wait -= dt; if (this.wait > 0) { this.move(dt); return; }
      this.wait = 0.6; this.task = this.findTask();
      if (this.task) { this.task.step = 0; this.goTo(this.task.from.access); this.tag.userData.set(this.name, 'holt ' + ITEMS[this.task.t].name, '#f2c21b'); }
      else if (!this.path.length && Math.random() < 0.15) { this.goTo(new THREE.Vector3(rand(-6, 30), 0, rand(0.8, 2.4))); this.tag.userData.set(this.name, 'Pause', '#888'); }
      this.move(dt); return;
    }
    const T = this.task;
    if (!this.move(dt)) return;
    if (T.step === 0) {
      if (!STORES[T.from.id]) { this.task = null; return; }
      const n = T.from.take(T.t, Math.min(2, T.from.count(T.t)));
      if (!n) { this.task = null; return; }
      this.carry = { type: T.t, n }; refreshCarry(this); T.step = 1; this.goTo(T.to.access); this.tag.userData.set(this.name, 'bringt ' + ITEMS[T.t].name, '#22c55e');
    } else {
      let left = this.carry.n;
      if (STORES[T.to.id]) left -= T.to.add(T.t, left);
      if (left > 0) { const alt = STORES.versand.canAccept(T.t) ? STORES.versand : R.racks.filter(Boolean).map(r => r.st).find(r => r.canAccept(T.t)); if (alt && alt !== T.to) { this.carry.n = left; T.to = alt; this.goTo(alt.access); return; } dropPile(this.pos).add(T.t, left, true); }
      this.carry = { type: null, n: 0 }; refreshCarry(this); this.task = null; this.wait = 0.3;
    }
  }
  destroy() { scene.remove(this.ch.root); }
}
function syncNPCs() {
  const want = { work: S.workers, mech: S.mechs };
  for (const k of ['work', 'mech']) {
    let have = R.npcs.filter(n => n.kind === k);
    while (have.length < want[k]) { const n = new NPC(k, have.length); R.npcs.push(n); have.push(n); }
    while (have.length > want[k]) { const n = have.pop(); n.destroy(); R.npcs.splice(R.npcs.indexOf(n), 1); }
  }
}
function hire(kind) {
  const d = kind === 'mech' ? MECH : WORKER;
  if (S.level < d.lvl) { UI.toast('Ab Level ' + d.lvl + ' möglich.', 'bad'); return; }
  if (kind === 'work' && !S.hall) { UI.toast('Lagerarbeiter brauchen eine Halle.', 'bad'); return; }
  const max = kind === 'mech' ? 2 : S.hall >= 2 ? 6 : 3;
  if ((kind === 'mech' ? S.mechs : S.workers) >= max) { UI.toast('Mehr Personal passt gerade nicht' + (kind === 'work' && S.hall < 2 ? ' – bau die Halle aus.' : '.'), 'bad'); return; }
  if (!spend(d.hire)) return;
  if (kind === 'mech') S.mechs++; else S.workers++;
  syncNPCs(); UI.toast((kind === 'mech' ? 'Mechaniker' : 'Lagerarbeiter') + ' eingestellt: ' + R.npcs[R.npcs.length - 1].name + '!', 'good'); S.seen.hire = 1;
}
function fire(kind) { if (kind === 'mech' && S.mechs) S.mechs--; else if (kind === 'work' && S.workers) S.workers--; syncNPCs(); }

// ===== Tag & Nacht, Löhne, Fristen =====
const _sunDir = new THREE.Vector3(), _c1 = new THREE.Color();
function updateDay(dt) {
  const hrs = dt * 24 / (SET.dayMin * 60);
  const prev = S.time; S.time += hrs;
  if (prev < 6 && S.time >= 6) newDay();
  if (S.time >= 24) { S.time -= 24; S.day++; }
  const t = S.time, dayK = clamp(Math.sin((t - 6) / 16 * Math.PI) * 1.3, 0, 1);
  const a = (t - 6) / 16 * Math.PI;
  _sunDir.set(Math.cos(a) * 0.8, Math.max(0.15, Math.sin(a)), 0.45).normalize();
  const night = 1 - dayK;
  sun.intensity = 0.08 + dayK * 1.5; hemi.intensity = 0.1 + dayK * 0.57;
  hemi.color.setRGB(0.85 - night * 0.45, 0.92 - night * 0.4, 1);
  const warm = clamp(1 - Math.sin(a) * 1.6, 0, 1) * dayK;
  sun.color.setRGB(1, 0.94 - warm * 0.25, 0.85 - warm * 0.45);
  skyUniforms.top.value.set(0x3d7fd6).lerp(_c1.set(0x0a1430), night);
  skyUniforms.hor.value.set(0xcfe3f2).lerp(_c1.set(0xf0a070), warm * 0.7).lerp(_c1.set(0x1a2440), night);
  skyUniforms.sunDir.value.copy(_sunDir);
  scene.fog.color.copy(skyUniforms.hor.value).convertSRGBToLinear();
  renderer.toneMappingExposure = 1.05 - night * 0.3;
  scene.environment = night > 0.5 ? ENV_NIGHT : ENV_DAY;
  for (const b of W.night) b.material.emissiveIntensity = night > 0.4 ? 2 : 0.05;
  W.garageLight.intensity = 0.5 + night * 0.6;
  if (S.hall) W.hallLights.forEach(l => l.intensity = 0.25 + night * 0.4);
}
function newDay() {
  const wages = S.workers * WORKER.wage + S.mechs * MECH.wage;
  if (wages) { S.money -= wages; UI.toast(`Neuer Tag ${S.day}: Löhne bezahlt (${fmt(wages)}).`, 'info'); } else UI.toast(`Tag ${S.day} beginnt. Guten Morgen!`, 'info');
  rollMarket(); genJobOffers(); if (S.hall) genOffers();
  for (const c of S.contracts.slice()) if (S.day > c.deadline) { S.contracts.splice(S.contracts.indexOf(c), 1); UI.toast(`Auftrag von ${c.company} verpasst. Kein Geld dafür.`, 'bad'); }
}

// ===== Ziele (Einführung) =====
const OBJECTIVES = [
  { t: 'Repariere das Auto in der Werkstatt: geh zu den orangen Schildern und halte E gedrückt.', ok: () => S.stats.repaired >= 1 },
  { t: 'Nimm an der Auftragstafel (Wand hinten rechts) einen Nebenjob an.', ok: () => S.seen.job },
  { t: () => `Spar für die Lagerhalle: ${fmt(Math.min(S.money, HALL_PRICE))} von ${fmt(HALL_PRICE)}, Level ${Math.min(S.level, HALL_LVL)} von ${HALL_LVL}.`, ok: () => S.hall || (S.money >= HALL_PRICE && S.level >= HALL_LVL) },
  { t: 'Geh an den PC (Schreibtisch links) und kauf die Lagerhalle.', ok: () => S.hall },
  { t: 'Kauf am PC unter „Maschinen“ eine Drehbank.', ok: () => S.seen.buyM || R.machines.some(Boolean) },
  { t: 'Stell die Drehbank in der Halle auf einen gelben Bauplatz (E drücken).', ok: () => S.seen.placeM || R.machines.some(Boolean) },
  { t: 'Bestell am PC unter „Händler“ Stahlstreben. Ein LKW bringt sie.', ok: () => S.seen.order },
  { t: 'Bau ein Lagerregal an der Rückwand (blauer Regalplatz, E drücken).', ok: () => S.seen.rack || R.racks.some(Boolean) },
  { t: 'Lager die Stahlstreben aus der Anlieferung ins Regal ein.', ok: () => R.racks.some(r => r && r.st.n > 0) || S.seen.produced },
  { t: 'Bring Stahlstreben zur Drehbank (Tisch links) und warte, bis sie fertig ist.', ok: () => S.seen.produced },
  { t: 'Bring die Bremsscheiben (Tisch rechts) in den blauen Versand-Bereich.', ok: () => STORES.versand.n > 0 || S.stats.sold > 0 || S.stats.contracts > 0 },
  { t: 'Ruf am Versand die Abholung (E) oder warte auf den Transporter.', ok: () => S.stats.sold > 0 || S.stats.contracts > 0 },
  { t: 'Nimm am PC einen Kundenauftrag an – das bringt viel mehr Geld.', ok: () => S.seen.contract },
  { t: () => `Stell einen Lagerarbeiter ein (ab Level ${WORKER.lvl}). Er räumt dann alles für dich.`, ok: () => S.seen.hire && S.workers > 0 },
  { t: () => `Bau die Halle aus (Level ${EXPAND_LVL}, ${fmt(EXPAND_PRICE)}).`, ok: () => S.hall >= 2 },
  { t: 'Bau die Motor-Montage auf und stell komplette Motoren her.', ok: () => R.machines.some(m => m && m.type === 'motormont') },
  { t: () => `Werde Autoteile-Millionär: ${fmt(Math.min(S.stats.earned, 1e6))} von 1.000.000 € verdient.`, ok: () => S.stats.earned >= 1e6 },
];
function updateObjective() {
  while (S.obj < OBJECTIVES.length && OBJECTIVES[S.obj].ok()) { S.obj++; if (S.obj > 1) AudioSys.play('done'); }
  const o = OBJECTIVES[Math.min(S.obj, OBJECTIVES.length - 1)];
  return S.obj >= OBJECTIVES.length ? 'Alles geschafft! Du bist ein Autoteile-Tycoon.' : (typeof o.t === 'function' ? o.t() : o.t);
}

// ===== Speichern & Laden =====
function serialize() {
  const p = R.player;
  const dl = S.deliveries.map(d => ({ items: Object.assign({}, d.items) }));
  return {
    v: 1, S: JSON.parse(JSON.stringify(Object.assign({}, S, { deliveries: dl }))),
    p: { x: p.pos.x, z: p.pos.z, rot: p.rot, carry: Object.assign({}, p.carry) },
    st: { delivery: STORES.delivery.items.slice(), versand: STORES.versand.items.slice(), shelf: STORES.shelf.items.slice(), jobpile: STORES.jobpile.items.slice() },
    m: R.machines.map(m => m ? m.save() : null), r: R.racks.map(r => r ? r.st.items.slice() : null),
    piles: R.piles.filter(p => STORES[p.id] && p.n).map(p => ({ x: p.group.position.x, z: p.group.position.z, items: p.items.slice() })),
    date: Date.now(),
  };
}
function clearWorld() {
  R.machines.forEach(m => m && m.destroy()); R.machines = [];
  R.racks.forEach(r => { if (!r) return; scene.remove(r.g); r.st.destroy(); W.colliders.splice(W.colliders.indexOf(r.cl), 1); }); R.racks = [];
  R.piles.forEach(p => p.destroy()); R.piles = [];
  R.vehicles.slice().forEach(v => v.remove()); R.car = R.truck = R.van = null; R.nextCar = 2; clearMarkers();
  for (const k of ['delivery', 'versand', 'shelf', 'jobpile']) STORES[k].set([]);
  S.workers = 0; S.mechs = 0; syncNPCs();
  for (const k of ['versand', 'delivery', 'person']) { W.doors[k].target = W.doors[k].open = 0; }
  W.saleSign.visible = true; W.saleCl.on = true; W.hallLights.forEach(l => l.intensity = 0);
  W.lamps.forEach(l => { if (l.userData.hall) l.material.emissiveIntensity = 0.15; });
}
function applySave(d) {
  clearWorld();
  S = Object.assign(newState(), d.S || {}); S.up = Object.assign(newState().up, S.up || {}); S.stats = Object.assign(newState().stats, S.stats || {});
  const p = R.player; p.pos.set(d.p ? d.p.x : -22, 0, d.p ? d.p.z : 4); p.rot = d.p ? d.p.rot : Math.PI;
  p.carry = d.p && d.p.carry && ITEMS[d.p.carry.type] ? d.p.carry : { type: null, n: 0 }; refreshCarry(p);
  if (d.st) for (const k in d.st) if (STORES[k]) STORES[k].set(d.st[k] || []);
  (d.r || []).forEach((it, i) => { if (it) buildRack(i, it); });
  (d.m || []).forEach((m, i) => { if (m && MACHINES[m.type]) R.machines[i] = new Machine(i, m.type, m); });
  (d.piles || []).forEach(pl => { const st = dropPile(new THREE.Vector3(pl.x, 0, pl.z)); st.set(pl.items); });
  setHall(S.hall, true);
  const w = S.workers, m = S.mechs; S.workers = w; S.mechs = m; syncNPCs();
  if (!S.jobOffers.length) genJobOffers(); if (!Object.keys(S.prices).length) rollMarket();
  if (S.hall && !S.offers.length) genOffers();
}
function newGame() {
  clearWorld(); S = newState(); rollMarket(); genJobOffers();
  R.player.pos.set(-22, 0, 4); R.player.rot = Math.PI; R.player.carry = { type: null, n: 0 }; refreshCarry(R.player);
  setHall(0, true); syncNPCs(); R.nextCar = 1.5;
  CAM.yaw = 0.5; CAM.pitch = 0.42; CAM.dist = 7;
}
const SLOTS = ['af_save_1', 'af_save_2', 'af_save_3'];
function saveTo(key, silent) { const ok = storeJSON(key, serialize()); if (!silent) UI.toast(ok ? 'Spiel gespeichert.' : 'Speichern fehlgeschlagen (Browser-Speicher nicht verfügbar).', ok ? 'good' : 'bad'); return ok; }
function loadFrom(key) { const d = loadJSON(key); if (!d) { UI.toast('Kein Spielstand gefunden.', 'bad'); return false; } applySave(d); UI.toast('Spielstand geladen.', 'good'); return true; }

// ===== Interaktionen =====
function storeInteract(st, label) {
  const c = R.player.carry;
  if (c.n) {
    if (st.canAccept(c.type)) return { text: `${label || st.name}: ${ITEMS[c.type].name} ablegen`, key: 'E', act: () => { const k = st.add(c.type, c.n); c.n -= k; if (!c.n) c.type = null; refreshCarry(R.player); AudioSys.play('drop'); } };
    if (st.types().includes(c.type) && c.n < carryCap()) return takeAction(st, label);
    return { text: `${label || st.name}: ${st.n >= st.cap ? 'voll' : 'nimmt ' + ITEMS[c.type].name + ' nicht an'}`, key: '', dim: true };
  }
  return takeAction(st, label);
}
function takeAction(st, label) {
  const tps = st.types(); if (!tps.length) return { text: `${label || st.name}: leer`, key: '', dim: true };
  const c = R.player.carry;
  if (c.n && c.type) { if (!tps.includes(c.type)) return null; }
  const t = c.n ? c.type : tps[R.sel % tps.length];
  const res = { text: `${label || st.name}: ${ITEMS[t].name} nehmen (${st.count(t)} da)`, key: 'E', act: () => { const k = st.take(t, carryCap() - c.n); if (k) { c.type = t; c.n += k; refreshCarry(R.player); AudioSys.play('pick'); } } };
  if (tps.length > 1 && !c.n) { res.alt = { key: 'F', text: 'andere Ware', act: () => { R.sel++; } }; }
  return res;
}
function interactables() {
  const L = [], p = R.player.pos, c = R.player.carry;
  const add = (pos, r, fn) => { const d = pos.rect ? rectDist(p, pos.rect) : Math.hypot(p.x - pos.x, p.z - pos.z); if (d < r) L.push({ d, fn, pos }); };
  add(W.PC, 1.5, () => ({ text: 'Computer benutzen', key: 'E', act: () => UI.openPC() }));
  if (S.hall) add(W.HALLPC, 1.6, () => ({ text: 'Hallen-Terminal benutzen', key: 'E', act: () => UI.openPC() }));
  add(W.BOARD, 1.6, () => ({ text: 'Auftragstafel ansehen', key: 'E', act: () => UI.openJobs() }));
  if (R.car && R.car.phase === 'wait') for (const fa of R.car.faults) if (!fa.done && fa.by === null) { const fp = faultWorld(fa); add(fp, 1.3, () => ({ text: fa.f.name + (fa.f.part && c.type === fa.f.part ? ' (mit eigenem Teil!)' : ''), key: 'E', hold: fa })); }
  for (const st of allStores()) {
    if (st.kind === 'min' || st.kind === 'mout' || st.kind === 'rack') continue;
    if (!S.hall && (st.id === 'delivery' || st.id === 'versand')) continue;
    const pos = st.rect ? { rect: st.rect, x: st.access.x, z: st.access.z } : st.access;
    if (st.id === 'versand') {
      add(pos, st.r, () => { if (c.n) return storeInteract(st); return st.n ? { text: `Versand: ${st.n} ${st.n === 1 ? 'Palette' : 'Paletten'} bereit – Abholung rufen`, key: 'E', act: callPickup } : { text: 'Versand: Fertige Teile hier abstellen', key: '', dim: true }; });
      continue;
    }
    if (st.hidden) { if (c.n && st.accept(c.type)) add(pos, st.r, () => storeInteract(st)); continue; }
    if ((st.kind === 'pile' || st.id === 'jobpile') && !st.n) continue;
    add(pos, st.r, () => storeInteract(st));
  }
  if (S.hall) {
    W.machineSlots.forEach((s, i) => {
      const m = R.machines[i];
      if (!m) { add(new THREE.Vector3(s.x, 0, s.z + 0.6), 2.4, () => s.tier > S.hall ? { text: 'Gesperrt: Erst die Halle ausbauen', key: '', dim: true } : { text: 'Bauplatz: Maschine aufstellen', key: 'E', act: () => UI.openBuild(i) }); return; }
      add(m.inS.access, 1.3, () => storeInteract(m.inS, 'Eingang ' + m.d.name));
      add(m.outS.access, 1.3, () => storeInteract(m.outS, 'Ausgang ' + m.d.name));
      add(new THREE.Vector3(s.x, 0, s.z + 1.5), 1.2, () => ({ text: m.d.name + ': Info & Verbessern', key: 'E', act: () => UI.openMachine(i) }));
    });
    W.rackSlots.forEach((s, i) => {
      const r = R.racks[i];
      if (!r) add(new THREE.Vector3(s.x, 0, s.z + 1.3), 1.9, () => s.tier > S.hall ? { text: 'Regalplatz gesperrt: Halle ausbauen', key: '', dim: true } : { text: `Lagerregal bauen (${fmt(RACK_PRICE)})`, key: 'E', act: () => UI.confirm(`Lagerregal für ${fmt(RACK_PRICE)} bauen?`, () => buyRack(i)) });
      else add(r.st.access, 1.9, () => storeInteract(r.st));
    });
  }
  L.sort((a, b) => a.d - b.d);
  return L;
}
function dropCarry() {
  const p = R.player, c = p.carry; if (!c.n) return;
  const f = new THREE.Vector3(Math.sin(p.rot), 0, Math.cos(p.rot)).multiplyScalar(1.1).add(p.pos);
  let pile = R.piles.find(s => STORES[s.id] && s.group.position.distanceTo(new THREE.Vector3(f.x, 0.03, f.z)) < 1.6 && s.canAccept(c.type));
  if (!pile) pile = dropPile(f);
  const k = pile.add(c.type, c.n, true); c.n -= k; if (!c.n) c.type = null; refreshCarry(p); AudioSys.play('drop');
}
function cleanupPiles() { for (const p of R.piles.slice()) if (!p.n && STORES[p.id]) { p.destroy(); R.piles.splice(R.piles.indexOf(p), 1); } }
