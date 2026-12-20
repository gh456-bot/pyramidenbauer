'use strict';
// ===== Eingabe, Kamera, Spielschleife =====
const CAM = { yaw: 0.5, pitch: 0.42, dist: 7, cur: new THREE.Vector3(-10, 12, 20), t: 0 };
const KEYS = {};
const INP = { mx: 0, mz: 0, run: false, eHeld: false, ePress: false, fPress: false, qPress: false, jump: false, touchRun: false, tE: false, gpE: false, joy: { x: 0, y: 0 } };
const Game = {
  state: 'menu', pausedAt: 0,
  start() { this.state = 'playing'; document.body.classList.add('playing'); AudioSys.init(); CAM.cur.copy(R.player.pos).add(new THREE.Vector3(3, 4, 6)); },
  resume() { this.state = 'playing'; document.body.classList.add('playing'); },
  pause() { if (this.state !== 'playing') return; this.state = 'paused'; this.pausedAt = performance.now(); if (SET.autosave) saveTo('af_auto', true); UI.showMenu('pause'); },
  toMenu() { this.state = 'menu'; document.body.classList.remove('playing'); UI.showMenu('main'); },
};
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') { if (e.code === 'Escape') e.target.blur(); return; }
  KEYS[e.code] = true;
  if (e.code === 'Escape') {
    if (UI.open) UI.close();
    else if (Game.state === 'playing') Game.pause();
    else if (Game.state === 'paused' && performance.now() - Game.pausedAt > 300) { UI.hideMenu(); Game.resume(); }
    return;
  }
  if (Game.state !== 'playing' || UI.isBlocking()) return;
  if (e.repeat) return;
  if (e.code === 'KeyE') INP.ePress = true;
  if (e.code === 'KeyF') INP.fPress = true;
  if (e.code === 'KeyQ') INP.qPress = true;
  if (e.code === 'Space') { INP.jump = true; e.preventDefault(); }
  if (e.code === 'Tab') e.preventDefault();
});
addEventListener('keyup', e => { KEYS[e.code] = false; });
addEventListener('blur', () => { for (const k in KEYS) KEYS[k] = false; });
// Maus
let drag = null;
canvas.addEventListener('mousedown', e => {
  if (Game.state !== 'playing' || UI.isBlocking()) return;
  AudioSys.init();
  if (!document.pointerLockElement) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (err) { } }
  drag = { x: e.clientX, y: e.clientY };
});
addEventListener('mouseup', () => drag = null);
addEventListener('mousemove', e => {
  if (Game.state !== 'playing' || UI.isBlocking()) return;
  let dx = 0, dy = 0;
  if (document.pointerLockElement === canvas) { dx = e.movementX; dy = e.movementY; }
  else if (drag) { dx = e.clientX - drag.x; dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY }; }
  rotateCam(dx, dy);
});
function rotateCam(dx, dy) {
  CAM.yaw -= dx * 0.0028 * SET.sens;
  CAM.pitch = clamp(CAM.pitch + dy * 0.0028 * SET.sens * (SET.invertY ? -1 : 1), -0.15, 1.25);
}
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && Game.state === 'playing' && !UI.isBlocking()) Game.pause();
});
canvas.addEventListener('wheel', e => { if (Game.state === 'playing') { CAM.dist = clamp(CAM.dist + Math.sign(e.deltaY) * 0.8, 3, 14); e.preventDefault(); } }, { passive: false });

// Touch-Steuerung
function applyTouch() {
  const on = SET.touch === 'an' || (SET.touch === 'auto' && matchMedia('(pointer: coarse)').matches);
  document.body.classList.toggle('touch', on);
}
(function setupTouch() {
  const joy = $('#joy'), knob = $('#knob'); let jid = null, jc = null;
  joy.addEventListener('pointerdown', e => { jid = e.pointerId; const r = joy.getBoundingClientRect(); jc = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; joy.setPointerCapture(jid); move(e); AudioSys.init(); });
  const move = e => { if (e.pointerId !== jid) return; let dx = e.clientX - jc.x, dy = e.clientY - jc.y; const d = Math.hypot(dx, dy), m = 50; if (d > m) { dx *= m / d; dy *= m / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; INP.joy.x = dx / m; INP.joy.y = -dy / m; };
  joy.addEventListener('pointermove', move);
  const end = e => { if (e.pointerId !== jid) return; jid = null; INP.joy.x = INP.joy.y = 0; knob.style.transform = ''; };
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);
  let cid = null, cp = null;
  canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || Game.state !== 'playing') return; cid = e.pointerId; cp = { x: e.clientX, y: e.clientY }; AudioSys.init(); });
  canvas.addEventListener('pointermove', e => { if (e.pointerId !== cid) return; rotateCam((e.clientX - cp.x) * 1.4, (e.clientY - cp.y) * 1.4); cp = { x: e.clientX, y: e.clientY }; });
  const cend = e => { if (e.pointerId === cid) cid = null; };
  canvas.addEventListener('pointerup', cend); canvas.addEventListener('pointercancel', cend);
  const btn = (id, down, up) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); AudioSys.init(); down(); b.classList.add('down'); }); const u = () => { b.classList.remove('down'); up && up(); }; b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('pointerleave', u); };
  btn('#tE', () => { INP.ePress = true; INP.tE = true; }, () => INP.tE = false);
  btn('#tF', () => INP.fPress = true);
  btn('#tQ', () => INP.qPress = true);
  btn('#tJ', () => INP.jump = true);
  btn('#tRun', () => { INP.touchRun = !INP.touchRun; $('#tRun').classList.toggle('on', INP.touchRun); });
  btn('#tMenu', () => Game.pause());
  btn('#tZoom', () => { CAM.dist = CAM.dist > 9 ? 4.5 : CAM.dist + 2.5; });
})();
// Controller
const GP = { prev: [] };
function pollGamepad(dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; const g = pads && [...pads].find(p => p && p.connected);
  if (!g) { INP.gp = null; return; }
  const dz = v => Math.abs(v) < 0.18 ? 0 : v;
  INP.gp = { x: dz(g.axes[0]), y: -dz(g.axes[1]) };
  const rx = dz(g.axes[2] || 0), ry = dz(g.axes[3] || 0); if (rx || ry) rotateCam(rx * 900 * dt, ry * 600 * dt);
  const b = i => g.buttons[i] && g.buttons[i].pressed, edge = i => b(i) && !GP.prev[i];
  if (Game.state === 'playing' && !UI.isBlocking()) {
    if (edge(0)) INP.ePress = true; INP.gpE = b(0);
    if (edge(2)) INP.fPress = true; if (edge(1)) INP.qPress = true; if (edge(3)) INP.jump = true;
    INP.gpRun = b(10) || b(7) || b(6);
    if (edge(12)) CAM.dist = clamp(CAM.dist - 1.5, 3, 14); if (edge(13)) CAM.dist = clamp(CAM.dist + 1.5, 3, 14);
  } else if (UI.open && edge(1)) UI.close();
  if (edge(9)) { if (Game.state === 'playing') Game.pause(); else if (Game.state === 'paused') { UI.hideMenu(); Game.resume(); } }
  GP.prev = g.buttons.map(x => x.pressed);
}

// ===== Spieler & Kamera =====
function updatePlayer(dt) {
  const p = R.player;
  let mx = 0, mz = 0;
  if (!UI.isBlocking()) {
    if (KEYS.KeyW || KEYS.ArrowUp) mz += 1; if (KEYS.KeyS || KEYS.ArrowDown) mz -= 1;
    if (KEYS.KeyA || KEYS.ArrowLeft) mx -= 1; if (KEYS.KeyD || KEYS.ArrowRight) mx += 1;
    mx += INP.joy.x; mz += INP.joy.y; if (INP.gp) { mx += INP.gp.x; mz += INP.gp.y; }
  }
  const len = Math.hypot(mx, mz); if (len > 1) { mx /= len; mz /= len; }
  const run = KEYS.ShiftLeft || KEYS.ShiftRight || INP.touchRun || INP.gpRun;
  const fx = -Math.sin(CAM.yaw), fz = -Math.cos(CAM.yaw), rx = Math.cos(CAM.yaw), rz = -Math.sin(CAM.yaw);
  const vx = fx * mz + rx * mx, vz = fz * mz + rz * mx;
  const sp = 4.3 * upv('speed') * (run ? 1.65 : 1) * (p.carry.n ? 0.92 : 1);
  const ox = p.pos.x, oz = p.pos.z;
  if (!p.working) { p.pos.x += vx * sp * dt; p.pos.z += vz * sp * dt; }
  collide(p.pos, 0.36);
  const moved = Math.hypot(p.pos.x - ox, p.pos.z - oz) / Math.max(dt, 1e-4);
  p.speed = lerp(p.speed, moved, 1 - Math.exp(-dt * 12));
  if (Math.hypot(vx, vz) > 0.1 && !p.working) p.rot = angLerp(p.rot, Math.atan2(vx, vz), 1 - Math.exp(-dt * 14));
  if (INP.jump && !p.y && !p.working) p.vy = 5.2; INP.jump = false;
  p.vy = (p.vy || 0) - 16 * dt; p.y = Math.max(0, (p.y || 0) + p.vy * dt); if (!p.y) p.vy = 0;
  p.ch.root.position.set(p.pos.x, p.y, p.pos.z); p.ch.root.rotation.y = p.rot;
  p.ch.anim(dt, p.y ? 0.5 : p.speed, p.carry.n > 0, p.working);
}
const _tgt = new THREE.Vector3(), _des = new THREE.Vector3(), _tmp = new THREE.Vector3();
function insideAny(v) { for (const b of [W.garage, W.hall]) if (v.x > b.x0 - 0.3 && v.x < b.x1 + 0.3 && v.z > b.z0 - 0.3 && v.z < b.z1 + 0.3 && v.y < b.h + 2.6) return true; return false; }
function updateCamera(dt) {
  const p = R.player;
  _tgt.set(p.pos.x, 1.55 + (p.y || 0) * 0.5, p.pos.z);
  const cp = Math.cos(CAM.pitch);
  _des.set(_tgt.x + Math.sin(CAM.yaw) * cp * CAM.dist, _tgt.y + Math.sin(CAM.pitch) * CAM.dist, _tgt.z + Math.cos(CAM.yaw) * cp * CAM.dist);
  const b = inBuilding(p.pos);
  if (b) {
    // Kamera bleibt in der Halle: an Wände und Decke klemmen
    const m = 0.45;
    const t0 = new THREE.Vector3().copy(_des);
    let k = 1;
    const lim = (v, a, c) => { if (v < a) return a; if (v > c) return c; return v; };
    for (let i = 0; i < 12; i++) { _tmp.lerpVectors(_tgt, t0, k); if (_tmp.x > b.x0 + m && _tmp.x < b.x1 - m && _tmp.z > b.z0 + m && _tmp.z < b.z1 - m && _tmp.y < b.h - 0.5) break; k -= 0.08; }
    _des.lerpVectors(_tgt, t0, Math.max(0.25, k));
    _des.x = lim(_des.x, b.x0 + m, b.x1 - m); _des.z = lim(_des.z, b.z0 + m, b.z1 - m); _des.y = Math.min(_des.y, b.h - 0.5);
  } else if (insideAny(_des)) {
    const t0 = _des.clone(); let k = 1;
    while (k > 0.1) { _tmp.lerpVectors(_tgt, t0, k); if (!insideAny(_tmp)) break; k -= 0.05; }
    _des.lerpVectors(_tgt, t0, k);
  }
  _des.y = Math.max(0.4, _des.y);
  CAM.cur.lerp(_des, 1 - Math.exp(-dt * 14));
  camera.position.copy(CAM.cur); camera.lookAt(_tgt);
}
function menuCamera(dt) {
  CAM.t += dt * 0.05;
  camera.position.set(Math.cos(CAM.t) * 48 - 2, 20 + Math.sin(CAM.t * 0.7) * 4, Math.sin(CAM.t) * 40 + 4);
  camera.lookAt(-2, 2, -3);
}
function updateDoors(dt) {
  for (const k in W.doors) {
    const d = W.doors[k]; const prev = d.open; d.open = lerp(d.open, d.target, 1 - Math.exp(-dt * 1.2)); if (Math.abs(d.open - d.target) < 0.002) d.open = d.target;
    if (d.swing) d.piv.rotation.y = -d.open * 1.7;
    else { const o = d.open * 0.94; d.mesh.scale.y = 1 - o; d.mesh.position.y = o * d.h + d.h * (1 - o) / 2; }
    d.cl.on = d.open < 0.6;
    if ((prev < 0.6) !== (d.open < 0.6)) buildNav();
  }
}

// ===== Interaktion =====
let ratchetT = 0;
function handleInteract(dt) {
  const p = R.player;
  if (UI.isBlocking()) { UI.prompt(null); p.working = false; return; }
  let res = null;
  for (const it of interactables()) { const r = it.fn(); if (r) { res = r; break; } }
  R.target = res;
  const held = KEYS.KeyE || INP.tE || INP.gpE;
  p.working = false;
  if (res && res.hold) {
    const fa = res.hold;
    if (held && R.car && R.car.phase === 'wait') {
      R.holdFault = fa; p.working = true;
      const c = R.car.m.group.position; p.rot = angLerp(p.rot, Math.atan2(c.x - p.pos.x, c.z - p.pos.z), dt * 10);
      fa.prog += dt * upv('tool') / fa.f.time;
      ratchetT -= dt; if (ratchetT <= 0) { ratchetT = fa.f.weld ? 0.25 : 0.45; AudioSys.play(fa.f.weld ? 'weld' : 'ratchet'); }
      if (fa.f.weld) Particles.sparks(faultWorld(fa).setY(0.7), 3, 0xbfe4ff, 2.4);
      else if (Math.random() < dt * 6) Particles.sparks(faultWorld(fa).setY(0.7), 1, 0xffd070, 1);
      if (fa.prog >= 1) { R.holdFault = null; finishFault(fa, p); }
    } else R.holdFault = null;
    UI.prompt(res, fa.prog);
  } else {
    R.holdFault = null; UI.prompt(res);
    if (res && INP.ePress && res.act) res.act();
    if (res && res.alt && INP.fPress) res.alt.act();
  }
  if (INP.qPress && p.carry.n) dropCarry();
  INP.ePress = INP.fPress = INP.qPress = false;
}

// ===== Spielschleife =====
let last = performance.now(), hudT = 0, autoT = 0, fpsT = 0, fpsN = 0, cleanT = 0;
function tick(dt) {
  S.play += dt;
  updateDay(dt);
  updatePlayer(dt);
  handleInteract(dt);
  updateCustomers(dt); updateTrucks(dt); updateVan(dt);
  for (const v of R.vehicles.slice()) v.update(dt);
  for (const m of R.machines) if (m) m.update(dt);
  for (const n of R.npcs) n.update(dt);
  updateDoors(dt);
  updateCamera(dt);
  UI.updateFloats(dt);
  hudT -= dt; if (hudT <= 0) { hudT = 0.2; UI.hud(); }
  cleanT -= dt; if (cleanT <= 0) { cleanT = 1; cleanupPiles(); }
  autoT += dt; if (SET.autosave && autoT > 60) { autoT = 0; saveTo('af_auto', true); }
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  pollGamepad(dt);
  if (Game.state === 'playing') { tick(dt);
  } else if (Game.state === 'menu') {
    updateDay(dt * 0.3); menuCamera(dt);
    for (const m of R.machines) if (m) animateMachine(m, dt, true, 0);
  }
  AudioSys.musicTick(dt);
  Particles.update(dt);
  // Sonne folgt der Kamera für scharfe Schatten
  const f = Game.state === 'playing' ? R.player.pos : _tmp.set(0, 0, 0);
  sun.position.set(f.x + _sunDir.x * 70, _sunDir.y * 70, f.z + _sunDir.z * 70); sun.target.position.set(f.x, 0, f.z);
  sun.shadow.camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  fpsN++; fpsT += dt; if (fpsT > 0.5) { if (SET.showFps) $('#fps').textContent = Math.round(fpsN / fpsT) + ' FPS'; fpsN = 0; fpsT = 0; }
}
addEventListener('visibilitychange', () => { if (document.hidden && Game.state !== 'menu' && SET.autosave) saveTo('af_auto', true); });
addEventListener('beforeunload', () => { if (Game.state !== 'menu' && SET.autosave) saveTo('af_auto', true); });

// ===== Start =====
function boot() {
  buildItemGeos();
  buildWorld();
  setupStores();
  R.player = makePlayer();
  newGame();
  UI.init();
  resize(); applySettings(); applyTouch();
  UI.showMenu('main');
  const hot = window.claude && window.claude.hot;
  if (hot) {
    try {
      hot.snapshot(() => Game.state !== 'menu' ? { save: serialize() } : {});
      const go = d => { if (d && d.save) { applySave(d.save); UI.hideMenu(); Game.start(); } };
      if (hot.ready) hot.ready(go); else go(hot.data);
    } catch (e) { }
  }
  $('#loading').remove();
  requestAnimationFrame(t => { last = t; frame(t); });
}
document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]).then(boot) : boot();
