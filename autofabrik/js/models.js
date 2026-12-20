'use strict';
// ===== Figuren (3rd-Person-Spieler, Arbeiter, Mechaniker) =====
function makeCharacter(o = {}) {
  const sm = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: col(c), roughness: r, metalness: m });
  const M = { skin: sm(o.skin || 0xe2b38f), suit: sm(o.suit || 0x2c4f86), shirt: sm(o.shirt || 0xe9e4d8), vest: sm(o.vest || 0xff7a1a, 0.6), shoe: sm(0x2a2420, 0.7), hat: sm(o.hat || 0xd23a2a, 0.45), eye: sm(0x111111, 0.3), hair: sm(o.hair || 0x4a3020), refl: sm(0xe8eef2, 0.2, 0.6), belt: sm(0x3a2b1e, 0.6) };
  const mesh = (g, m, x = 0, y = 0, z = 0, p) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.castShadow = true; k.receiveShadow = false; (p || root).add(k); return k; };
  const grp = (x, y, z, p) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
  const root = new THREE.Group();
  const hips = grp(0, 0.93, 0, root);
  mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.2, 12), M.suit, 0, 0, 0, hips).scale.z = 0.7;
  mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.06, 12), M.belt, 0, 0.09, 0, hips).scale.z = 0.72;
  const spine = grp(0, 0.1, 0, hips);
  const torso = mesh(new THREE.CylinderGeometry(0.23, 0.19, 0.55, 12), M.suit, 0, 0.27, 0, spine); torso.scale.z = 0.68;
  if (o.vest !== null) {
    const v = mesh(new THREE.CylinderGeometry(0.24, 0.205, 0.42, 12, 1, true), M.vest, 0, 0.3, 0, spine); v.scale.z = 0.7;
    const r1 = mesh(new THREE.CylinderGeometry(0.243, 0.235, 0.04, 12, 1, true), M.refl, 0, 0.22, 0, spine); r1.scale.z = 0.71;
    const r2 = mesh(new THREE.CylinderGeometry(0.245, 0.24, 0.04, 12, 1, true), M.refl, 0, 0.36, 0, spine); r2.scale.z = 0.71;
  }
  const chest = mesh(new THREE.SphereGeometry(0.22, 12, 8), M.suit, 0, 0.5, 0, spine); chest.scale.set(1.05, 0.5, 0.7);
  const neck = grp(0, 0.6, 0, spine);
  mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8), M.skin, 0, 0.03, 0, neck);
  const head = grp(0, 0.18, 0, neck);
  mesh(new THREE.SphereGeometry(0.15, 16, 12), M.skin, 0, 0, 0, head).scale.set(0.95, 1.08, 1);
  mesh(new THREE.SphereGeometry(0.022, 8, 6), M.eye, -0.055, 0.03, 0.135, head);
  mesh(new THREE.SphereGeometry(0.022, 8, 6), M.eye, 0.055, 0.03, 0.135, head);
  mesh(new THREE.SphereGeometry(0.028, 8, 6), M.skin, 0, -0.01, 0.15, head);
  mesh(new THREE.SphereGeometry(0.032, 8, 6), M.skin, -0.15, 0, 0, head);
  mesh(new THREE.SphereGeometry(0.032, 8, 6), M.skin, 0.15, 0, 0, head);
  if (o.beard) mesh(new THREE.SphereGeometry(0.13, 10, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), M.hair, 0, -0.02, 0.03, head);
  if (o.cap) {
    mesh(new THREE.SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), M.hat, 0, 0.04, 0, head);
    const brim = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 12, 1, false, -Math.PI / 2, Math.PI), M.hat, 0, 0.05, 0.12, head); brim.scale.set(1, 1, 0.9);
  } else {
    mesh(new THREE.SphereGeometry(0.175, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), M.hat, 0, 0.04, 0, head);
    mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 16), M.hat, 0, 0.05, 0.02, head);
    mesh(new THREE.BoxGeometry(0.03, 0.06, 0.32), M.hat, 0, 0.2, 0, head);
  }
  const mkArm = (s) => {
    const sh = grp(0.27 * s, 0.5, 0, spine);
    mesh(new THREE.SphereGeometry(0.08, 10, 8), M.suit, 0, 0, 0, sh);
    mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.3, 8), M.suit, 0, -0.15, 0, sh);
    const el = grp(0, -0.3, 0, sh);
    mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.27, 8), M.suit, 0, -0.13, 0, el);
    mesh(new THREE.SphereGeometry(0.06, 10, 8), M.skin, 0, -0.3, 0.01, el).scale.set(0.9, 1.1, 0.8);
    return { sh, el };
  };
  const mkLeg = (s) => {
    const hp = grp(0.1 * s, -0.04, 0, hips);
    mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.42, 8), M.suit, 0, -0.21, 0, hp);
    const kn = grp(0, -0.42, 0, hp);
    mesh(new THREE.CylinderGeometry(0.078, 0.065, 0.4, 8), M.suit, 0, -0.2, 0, kn);
    const ft = mesh(new THREE.BoxGeometry(0.13, 0.09, 0.27), M.shoe, 0, -0.43, 0.05, kn);
    return { hp, kn, ft };
  };
  const aL = mkArm(-1), aR = mkArm(1), lL = mkLeg(-1), lR = mkLeg(1);
  const carry = grp(0, 0.28, 0.42, spine);
  // Werkzeug (Schraubenschlüssel) in der rechten Hand
  const tool = new THREE.Group(); tool.position.set(0, -0.32, 0.03); aR.el.add(tool);
  const tm = sm(0x9aa4ad, 0.3, 0.8);
  mesh(new THREE.BoxGeometry(0.03, 0.03, 0.28), tm, 0, 0, 0.1, tool); mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 10), tm, 0, 0, 0.25, tool).rotation.x = Math.PI / 2;
  tool.visible = false;
  let phase = 0, t = 0;
  const C = {
    root, carry, tool, head,
    anim(dt, sp, carrying, working) {
      t += dt; const w = clamp(sp / 3.2, 0, 1.4);
      phase += dt * (2.2 + sp * 2.1);
      const s = Math.sin(phase), c = Math.cos(phase);
      lL.hp.rotation.x = -s * 0.65 * w; lR.hp.rotation.x = s * 0.65 * w;
      lL.kn.rotation.x = Math.max(0, c) * 1.0 * w + 0.05; lR.kn.rotation.x = Math.max(0, -c) * 1.0 * w + 0.05;
      hips.position.y = 0.93 + Math.abs(c) * 0.05 * w - (working ? 0.06 : 0);
      spine.rotation.x = w * 0.08 + (carrying ? -0.05 : 0) + (working ? 0.25 : 0);
      spine.rotation.y = s * 0.08 * w;
      const br = Math.sin(t * 2) * 0.015;
      spine.scale.set(1 + br * 0.5, 1 + br, 1);
      if (working) {
        const k = Math.sin(t * 11);
        aR.sh.rotation.set(-1.25 + k * 0.35, 0, -0.15); aR.el.rotation.x = -0.6 + k * 0.25;
        aL.sh.rotation.set(-0.9, 0, 0.25); aL.el.rotation.x = -0.9;
        head.rotation.x = 0.35; tool.visible = true;
        lL.hp.rotation.x = -0.35; lR.hp.rotation.x = -0.1; lL.kn.rotation.x = 0.6; lR.kn.rotation.x = 0.3;
      } else if (carrying) {
        aL.sh.rotation.set(-1.15 + s * 0.05 * w, 0, 0.18); aR.sh.rotation.set(-1.15 - s * 0.05 * w, 0, -0.18);
        aL.el.rotation.x = -0.45; aR.el.rotation.x = -0.45; head.rotation.x = -0.05; tool.visible = false;
      } else {
        aL.sh.rotation.set(s * 0.6 * w + br, 0, 0.08); aR.sh.rotation.set(-s * 0.6 * w - br, 0, -0.08);
        aL.el.rotation.x = -0.15 - Math.max(0, s) * 0.5 * w; aR.el.rotation.x = -0.15 - Math.max(0, -s) * 0.5 * w;
        head.rotation.x = 0; tool.visible = false;
      }
    }
  };
  return C;
}

// ===== Fahrzeuge =====
function profileShape(pts) { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); return s; }
// Auto-Silhouette mit Radkästen (Länge entlang x), wird seitlich extrudiert
function carProfile(L, H, wb, r, roofF, roofB, hoodH, kind) {
  const p = []; const hl = L / 2;
  const fw = wb / 2, rr = r + 0.06;
  const bottom = 0.26;
  p.push([-hl, bottom + 0.05]);
  // Unterkante mit Radkästen
  const arch = (cx) => { for (let i = 0; i <= 10; i++) { const a = Math.PI - i / 10 * Math.PI; p.push([cx + Math.cos(a) * rr, r + Math.sin(a) * rr * 0.95]); } };
  p.push([-fw - rr, bottom]); arch(-fw); p.push([fw - rr, bottom]); arch(fw); p.push([fw + rr, bottom]);
  p.push([hl, bottom + 0.05]);
  p.push([hl + 0.02, hoodH - 0.12]);
  p.push([hl - 0.12, hoodH]);
  p.push([roofF + 0.55, hoodH + 0.05]);
  p.push([roofF, H]);
  p.push([roofB, H]);
  if (kind === 'kombi') { p.push([-hl + 0.08, H - 0.05]); p.push([-hl, hoodH - 0.05]); }
  else { p.push([-hl + 0.35, hoodH + 0.02]); p.push([-hl, hoodH - 0.05]); }
  return { shape: profileShape(p), pts: p };
}
function extrudeProfile(shape, width, bevel = 0.06) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}
function makeWheel(r, w, rimCol = 0xc8ccd2) {
  const g = new THREE.Group();
  const b = new Builder();
  b.use('vcRubber').add(new THREE.CylinderGeometry(r, r, w, 20), 0x1a1a1a, 0, 0, 0, 0, 0, Math.PI / 2);
  b.use('vcRubber').add(new THREE.TorusGeometry(r * 0.86, r * 0.15, 6, 20), 0x222222, w / 2, 0, 0, 0, Math.PI / 2, 0);
  b.use('vcRubber').add(new THREE.TorusGeometry(r * 0.86, r * 0.15, 6, 20), 0x222222, -w / 2, 0, 0, 0, Math.PI / 2, 0);
  b.use('vcMetal').add(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.02, 14), rimCol, 0, 0, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; b.box(0.03, r * 0.5, 0.06, 0x555a60, w / 2 + 0.015, Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32, a, 0, 0); }
  b.cyl(0.06, 0.06, w + 0.05, 8, 0x77797d, 0, 0, 0, 0, 0, Math.PI / 2);
  const m = b.build(); g.add(m);
  return g;
}
const CAR_COLORS = [0xc0392b, 0x2e6fbf, 0xf1f1ef, 0x1d1f22, 0x8a8f96, 0x2e8b57, 0xf0b429, 0x6b3fa0, 0x8b1e2e, 0x3fa7b5, 0xe5732a];
const CAR_NAMES = ['Brummer Kompakt', 'Volta Limo', 'Kobold Kombi', 'Rasant GT', 'Stadtfloh', 'Nordwind Touring'];
function makeCar(colorHex, kind) {
  kind = kind || pick(['limo', 'kombi', 'kompakt']);
  const dims = { limo: [4.4, 1.45, 2.7, 1.8], kombi: [4.6, 1.5, 2.8, 1.82], kompakt: [3.8, 1.5, 2.4, 1.72] }[kind];
  const [L, H, wb, W] = dims, r = 0.34;
  const grp = new THREE.Group();
  const roofF = kind === 'kompakt' ? 0.35 : 0.45, roofB = kind === 'kombi' ? -L / 2 + 0.25 : kind === 'kompakt' ? -L / 2 + 0.45 : -0.9;
  const hoodH = 0.95;
  const pr = carProfile(L, H, wb, r, roofF, roofB, hoodH, kind === 'kombi' ? 'kombi' : 'x');
  const paint = new THREE.MeshStandardMaterial({ color: col(colorHex), roughness: 0.22, metalness: 0.45, envMapIntensity: 1.4 });
  const body = new THREE.Mesh(extrudeProfile(pr.shape, W), paint); body.castShadow = true; body.receiveShadow = true; grp.add(body);
  // Fensterband
  const wp = [[roofF + 0.5, hoodH + 0.08], [roofF - 0.02, H - 0.06], [roofB + 0.05, H - 0.06], [kind === 'kombi' ? -L / 2 + 0.15 : roofB - 0.25, hoodH + 0.08]];
  const wg = extrudeProfile(profileShape(wp), W + 0.03, 0.01);
  const win = new THREE.Mesh(wg, MAT.glass); grp.add(win);
  // Front- und Heckscheibe: schräge Glasflächen knapp über der Karosserie
  const slopeGlass = (A, B, w) => {
    const dy = B[1] - A[1], dz = B[0] - A[0], len = Math.hypot(dy, dz);
    let ny = -dz, nz = dy; if (ny < 0) { ny = -ny; nz = -nz; }
    const nl = Math.hypot(ny, nz); ny /= nl; nz /= nl;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len * 0.9), MAT.glass);
    const mid = new THREE.Vector3(0, (A[1] + B[1]) / 2 + ny * 0.055, (A[0] + B[0]) / 2 + nz * 0.055);
    m.position.copy(mid); m.lookAt(mid.x, mid.y + ny, mid.z + nz);
    grp.add(m); return m;
  };
  slopeGlass([roofF + 0.55, hoodH + 0.05], [roofF, H], W - 0.22);
  if (kind === 'kombi') slopeGlass([-L / 2 + 0.08, H - 0.05], [-L / 2, hoodH - 0.05], W - 0.3);
  else slopeGlass([roofB, H], [-L / 2 + 0.35, hoodH + 0.02], W - 0.3);
  // Anbauteile
  const b = new Builder();
  const hl = L / 2;
  b.use('vcRubber').box(W - 0.05, 0.2, 0.16, 0x222326, 0, 0.42, hl + 0.02).box(W - 0.05, 0.2, 0.16, 0x222326, 0, 0.42, -hl - 0.02);
  b.use('vcGlow').box(0.36, 0.1, 0.05, 0xfff8e0, -W / 2 + 0.3, hoodH - 0.17, hl + 0.025).box(0.36, 0.1, 0.05, 0xfff8e0, W / 2 - 0.3, hoodH - 0.17, hl + 0.025);
  b.box(0.34, 0.12, 0.05, 0xd01010, -W / 2 + 0.3, hoodH - 0.2, -hl - 0.025).box(0.34, 0.12, 0.05, 0xd01010, W / 2 - 0.3, hoodH - 0.2, -hl - 0.025);
  b.use('vcMetal').box(0.7, 0.14, 0.04, 0x2a2c30, 0, hoodH - 0.24, hl + 0.03).box(0.4, 0.1, 0.02, 0xdddddd, 0, 0.6, -hl - 0.05);
  b.use('vcPaint').box(0.08, 0.1, 0.18, colorHex, -W / 2 - 0.04, hoodH + 0.12, roofF + 0.4).box(0.08, 0.1, 0.18, colorHex, W / 2 + 0.04, hoodH + 0.12, roofF + 0.4);
  b.use('vcMetal').box(0.02, 0.03, 0.18, 0xcccccc, -W / 2 - 0.005, 0.85, 0.3).box(0.02, 0.03, 0.18, 0xcccccc, W / 2 + 0.005, 0.85, 0.3).box(0.02, 0.03, 0.18, 0xcccccc, -W / 2 - 0.005, 0.85, -0.7).box(0.02, 0.03, 0.18, 0xcccccc, W / 2 + 0.005, 0.85, -0.7);
  grp.add(b.build());
  const wheels = [];
  for (const [x, z] of [[-W / 2 + 0.12, wb / 2], [W / 2 - 0.12, wb / 2], [-W / 2 + 0.12, -wb / 2], [W / 2 - 0.12, -wb / 2]]) {
    const w = makeWheel(r, 0.24); w.position.set(x, r, z); grp.add(w); wheels.push(w);
  }
  // Interaktionspunkte (lokal)
  const spots = {
    front: new THREE.Vector3(0, 0.9, hl + 0.55), rear: new THREE.Vector3(0, 0.9, -hl - 0.55),
    wheelFL: new THREE.Vector3(-W / 2 - 0.5, 0.6, wb / 2), wheelFR: new THREE.Vector3(W / 2 + 0.5, 0.6, wb / 2),
    wheelRL: new THREE.Vector3(-W / 2 - 0.5, 0.6, -wb / 2), wheelRR: new THREE.Vector3(W / 2 + 0.5, 0.6, -wb / 2),
    sideL: new THREE.Vector3(-W / 2 - 0.5, 0.9, -0.2), sideR: new THREE.Vector3(W / 2 + 0.5, 0.9, -0.2)
  };
  return { group: grp, wheels, r, L, W, spots, kind, paint };
}
function makeTruck(logo = 'STAHL-MÜLLER') {
  const grp = new THREE.Group();
  const b = new Builder();
  const cabCol = 0x1f5fa8;
  // Fahrerhaus (vorn = +z)
  b.use('vcPaint').box(2.5, 2.4, 2.2, cabCol, 0, 2.05, 4.9).box(2.5, 0.7, 0.5, cabCol, 0, 1.0, 6.05);
  b.use('vcPaint').box(2.52, 0.5, 2.22, 0xf2f2f2, 0, 3.0, 4.9);
  b.use('vcMetal').box(2.3, 0.6, 0.05, 0x30343a, 0, 1.5, 6.02).box(2.6, 0.3, 0.4, 0x2a2c30, 0, 0.6, 6.0);
  b.use('vcGlow').box(0.4, 0.2, 0.05, 0xfff8e0, -0.95, 1.05, 6.31).box(0.4, 0.2, 0.05, 0xfff8e0, 0.95, 1.05, 6.31);
  b.use('vcMetal').box(2.0, 0.35, 7.6, 0x2b2d31, 0, 0.75, 0.0);
  b.use('vcMetal').box(0.1, 0.9, 0.1, 0x444444, 1.35, 2.4, 5.8).box(0.1, 0.9, 0.1, 0x444444, -1.35, 2.4, 5.8);
  b.use('vcMetal').box(0.6, 0.6, 1.2, 0x9aa0a6, 1.2, 0.9, 3.3);
  // Auflieger
  b.use('vcMetal').box(2.55, 2.8, 8.6, 0xe9ecef, 0, 2.55, -0.6);
  b.use('vcMetal').box(2.6, 0.18, 8.7, 0x1f5fa8, 0, 1.18, -0.6).box(2.6, 0.12, 8.7, 0x9aa0a6, 0, 3.98, -0.6);
  b.use('vcRubber').box(2.6, 0.4, 0.2, 0x222222, 0, 0.7, -4.9);
  b.use('vcGlow').box(0.3, 0.15, 0.05, 0xff2010, -1.0, 0.95, -4.99).box(0.3, 0.15, 0.05, 0xff2010, 1.0, 0.95, -4.99);
  const m = b.build(); grp.add(m);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.0), MAT.glass); win.position.set(0, 2.55, 6.011); grp.add(win);
  for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), MAT.glass); sw.position.set(s * 1.26, 2.5, 5.3); sw.rotation.y = s * Math.PI / 2; grp.add(sw); }
  for (const s of [-1, 1]) { const lg = signMesh([logo, 'Lieferservice'], 6.5, 1.6, { bg: '#e9ecef', fg: '#1f5fa8' }); lg.position.set(s * 1.29, 2.6, -0.6); lg.rotation.y = s * Math.PI / 2; grp.add(lg); }
  // Hecktüren (aufklappbar)
  const doors = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * 1.27, 2.55, -4.92); grp.add(piv);
    const d = new THREE.Mesh(new THREE.BoxGeometry(1.26, 2.7, 0.05), new THREE.MeshStandardMaterial({ color: col(0xd8dce0), roughness: 0.4, metalness: 0.5 }));
    d.position.set(-s * 0.63, 0, 0); d.castShadow = true; piv.add(d); doors.push({ piv, s });
  }
  const wheels = [];
  for (const z of [5.1, -2.6, -3.9]) for (const s of [-1, 1]) { const w = makeWheel(0.52, 0.5, 0xb8bcc2); w.position.set(s * 1.05, 0.52, z); grp.add(w); wheels.push(w); }
  return { group: grp, wheels, r: 0.52, doors, L: 11.3, W: 2.6, front: 6.3, back: -4.95 };
}
function makeVan() {
  const grp = new THREE.Group();
  const p = [[-2.6, 0.45], [2.4, 0.45], [2.55, 1.05], [2.45, 1.25], [1.6, 1.45], [1.0, 2.4], [-2.6, 2.45]];
  const paint = new THREE.MeshStandardMaterial({ color: col(0xf4f4f2), roughness: 0.3, metalness: 0.3 });
  const body = new THREE.Mesh(extrudeProfile(profileShape(p), 2.0, 0.07), paint); body.castShadow = true; grp.add(body);
  const w = extrudeProfile(profileShape([[1.55, 1.5], [1.02, 2.3], [0.55, 2.3], [0.55, 1.5]]), 2.03, 0.01); grp.add(new THREE.Mesh(w, MAT.glass));
  const fs = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.1), MAT.glass); fs.position.set(0, 1.95, 1.32); fs.rotation.x = -0.55; grp.add(fs);
  const b = new Builder();
  b.use('vcPaint').box(2.04, 0.3, 4.6, 0xffc21a, 0, 1.15, -0.2);
  b.use('vcRubber').box(2.0, 0.22, 0.18, 0x222222, 0, 0.55, 2.55).box(2.0, 0.22, 0.18, 0x222222, 0, 0.55, -2.65);
  b.use('vcGlow').box(0.35, 0.15, 0.05, 0xfff8e0, -0.7, 1.0, 2.58).box(0.35, 0.15, 0.05, 0xfff8e0, 0.7, 1.0, 2.58).box(0.2, 0.3, 0.05, 0xff2010, -0.9, 1.3, -2.68).box(0.2, 0.3, 0.05, 0xff2010, 0.9, 1.3, -2.68);
  grp.add(b.build());
  for (const s of [-1, 1]) { const lg = signMesh(['TEILE-EXPRESS', 'Abholung & Versand'], 3.0, 0.7, { bg: '#f4f4f2', fg: '#1a1d22' }); lg.position.set(s * 1.045, 1.75, -0.6); lg.rotation.y = s * Math.PI / 2; grp.add(lg); }
  const wheels = [];
  for (const z of [1.6, -1.7]) for (const s of [-1, 1]) { const wh = makeWheel(0.38, 0.26); wh.position.set(s * 0.86, 0.38, z); grp.add(wh); wheels.push(wh); }
  return { group: grp, wheels, r: 0.38, L: 5.3, W: 2.1, front: 2.6, back: -2.7, doors: [] };
}

// ===== Waren & Produkte =====
const ITEMS = {
  stahl: { name: 'Stahlstreben', kind: 'mat', price: 40, short: 'Stahl' },
  blech: { name: 'Stahlblech', kind: 'mat', price: 55, short: 'Blech' },
  alu: { name: 'Aluminiumbarren', kind: 'mat', price: 70, short: 'Alu' },
  gummi: { name: 'Gummiballen', kind: 'mat', price: 32, short: 'Gummi' },
  kunst: { name: 'Kunststoff-Granulat', kind: 'mat', price: 26, short: 'Kunststoff' },
  kupfer: { name: 'Kupferdraht', kind: 'mat', price: 85, short: 'Kupfer' },
  bremse: { name: 'Bremsscheiben', kind: 'prod', value: 115 },
  auspuff: { name: 'Auspuff', kind: 'prod', value: 160 },
  kotfl: { name: 'Kotflügel', kind: 'prod', value: 175 },
  reifen: { name: 'Reifen', kind: 'prod', value: 95 },
  stoss: { name: 'Stoßstange', kind: 'prod', value: 140 },
  felge: { name: 'Alufelgen', kind: 'prod', value: 200 },
  kabel: { name: 'Kabelbaum', kind: 'prod', value: 290 },
  motorb: { name: 'Motorblock', kind: 'prod', value: 430 },
  rad: { name: 'Komplettrad', kind: 'prod', value: 420 },
  motor: { name: 'Motor komplett', kind: 'prod', value: 1350 },
  altreifen: { name: 'Altreifen', kind: 'job' },
  paket: { name: 'Paket', kind: 'job' },
  oel: { name: 'Ölfass', kind: 'job' },
};
const ITEM_GEO = {};
function pallet(b) {
  b.use('vc');
  for (const x of [-0.42, 0, 0.42]) b.box(0.12, 0.08, 0.8, 0x9c7445, x, 0.04, 0);
  for (const z of [-0.33, 0, 0.33]) b.box(1.0, 0.03, 0.14, 0xb88d57, 0, 0.095, z);
  return 0.11;
}
function buildItemGeos() {
  const mk = (k, f) => { const b = new Builder(); f(b); const geos = Object.keys(b.g).map(m => [m, b.geo(m)]); ITEM_GEO[k] = geos; };
  mk('stahl', b => { const y = pallet(b); b.use('vcMetal'); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = -0.28 + i * 0.28, yy = y + 0.07 + j * 0.15; b.box(0.2, 0.025, 1.05, 0x7f8a95, x, yy - 0.06, 0).box(0.2, 0.025, 1.05, 0x7f8a95, x, yy + 0.06, 0).box(0.025, 0.12, 1.05, 0x6f7a85, x, yy, 0); } b.use('vc').box(0.92, 0.32, 0.04, 0xd23a2a, 0, y + 0.16, 0.3).box(0.92, 0.32, 0.04, 0xd23a2a, 0, y + 0.16, -0.3); });
  mk('blech', b => { const y = pallet(b); b.use('vcMetal'); for (let i = 0; i < 8; i++) b.box(0.95, 0.025, 0.75, i % 2 ? 0xb9c3cc : 0xa8b2bb, 0, y + 0.015 + i * 0.03, 0); b.use('vc').box(0.04, 0.27, 0.77, 0x2b5aa0, 0.2, y + 0.12, 0); });
  mk('alu', b => { const y = pallet(b); b.use('vcMetal'); for (let l = 0; l < 3; l++) for (let i = 0; i < 4 - l; i++) for (let j = 0; j < 2; j++) b.box(0.2, 0.09, 0.65, 0xdfe4ea, -0.33 + i * 0.22 + l * 0.11, y + 0.05 + l * 0.095, -0.17 + j * 0.34); });
  mk('gummi', b => { const y = pallet(b); b.use('vcRubber'); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) b.box(0.44, 0.34, 0.36, 0x1c1c1c, -0.23 + i * 0.46, y + 0.17, -0.19 + j * 0.38); b.use('vc').box(0.95, 0.05, 0.04, 0xf2c21b, 0, y + 0.2, 0.39); });
  mk('kunst', b => { const y = pallet(b); b.use('vc'); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) b.sph(0.25, 0x2f72c9, -0.23 + i * 0.46, y + 0.13, -0.18 + j * 0.36, 0.95, 0.55, 0.75); b.sph(0.25, 0x3a7fd5, 0, y + 0.32, 0, 1, 0.5, 0.8); });
  mk('kupfer', b => { const y = pallet(b); b.use('vcMetal'); b.add(new THREE.TorusGeometry(0.28, 0.12, 10, 24), 0xc8763a, 0, y + 0.12, 0, Math.PI / 2, 0, 0); b.add(new THREE.TorusGeometry(0.26, 0.11, 10, 24), 0xb86a30, 0, y + 0.33, 0, Math.PI / 2, 0, 0); });
  // Produkte in Gitterboxen
  const crate = (b, h = 0.4) => { const y = pallet(b); b.use('vcMetal'); for (const x of [-0.47, 0.47]) for (const z of [-0.37, 0.37]) b.box(0.04, h, 0.04, 0x6d7278, x, y + h / 2, z); b.box(0.98, 0.03, 0.03, 0x8a9096, 0, y + h, 0.37).box(0.98, 0.03, 0.03, 0x8a9096, 0, y + h, -0.37).box(0.03, 0.03, 0.78, 0x8a9096, 0.47, y + h, 0).box(0.03, 0.03, 0.78, 0x8a9096, -0.47, y + h, 0); return y; };
  mk('bremse', b => { const y = crate(b); b.use('vcMetal'); for (let i = 0; i < 2; i++) for (let l = 0; l < 3; l++) { b.cyl(0.19, 0.19, 0.05, 18, 0x8d939a, -0.22 + i * 0.44, y + 0.04 + l * 0.08, 0); b.cyl(0.08, 0.08, 0.06, 10, 0x5a5e63, -0.22 + i * 0.44, y + 0.045 + l * 0.08, 0); } });
  mk('auspuff', b => { const y = crate(b); b.use('vcMetal'); for (let i = 0; i < 3; i++) { b.cyl(0.05, 0.05, 0.9, 10, 0xa9aeb3, -0.25 + i * 0.25, y + 0.07, 0, Math.PI / 2, 0, 0); b.add(new THREE.CylinderGeometry(0.11, 0.11, 0.35, 12), 0x8f959b, -0.25 + i * 0.25, y + 0.1, 0.15, Math.PI / 2, 0, 0, 1, 1, 0.75); } });
  mk('kotfl', b => { const y = crate(b, 0.45); b.use('vcPaint'); for (let i = 0; i < 3; i++) b.add(new THREE.CylinderGeometry(0.35, 0.35, 0.8, 16, 1, true, 0, Math.PI), 0x9da5ac, 0, y + 0.08 + i * 0.07, 0, 0, 0, Math.PI / 2, 1, 1, 0.9); });
  mk('reifen', b => { b.use('vcRubber'); for (let i = 0; i < 4; i++) b.add(new THREE.TorusGeometry(0.28, 0.12, 10, 22), 0x1d1d1d, 0, 0.12 + i * 0.2, 0, Math.PI / 2, 0, 0); });
  mk('stoss', b => { const y = crate(b); b.use('vcRubber'); for (let i = 0; i < 3; i++) b.box(0.92, 0.12, 0.2, 0x26282c, 0, y + 0.07 + i * 0.13, -0.15 + (i % 2) * 0.3); });
  mk('felge', b => { b.use('vcMetal'); for (let i = 0; i < 3; i++) { b.cyl(0.3, 0.3, 0.18, 20, 0xd5dade, 0, 0.1 + i * 0.2, 0); b.cyl(0.25, 0.25, 0.19, 5, 0x5c6168, 0, 0.1 + i * 0.2, 0); } });
  mk('kabel', b => { const y = crate(b); b.use('vc'); const cs = [0xd23a2a, 0x2b5aa0, 0xf2c21b, 0x2e8b57]; for (let i = 0; i < 4; i++) b.add(new THREE.TorusGeometry(0.2, 0.05, 8, 20), cs[i], -0.2 + (i % 2) * 0.4, y + 0.06 + Math.floor(i / 2) * 0.1, -0.15 + Math.floor(i / 2) * 0.3, Math.PI / 2, 0, 0); });
  mk('motorb', b => { const y = pallet(b); b.use('vcMetal'); b.box(0.75, 0.42, 0.55, 0x7c8288, 0, y + 0.21, 0); for (let i = 0; i < 4; i++) b.cyl(0.07, 0.07, 0.05, 12, 0x2a2c30, -0.27 + i * 0.18, y + 0.44, 0); b.box(0.75, 0.06, 0.3, 0x5e6368, 0, y + 0.03, 0.3); });
  mk('rad', b => { b.use('vcRubber'); for (let i = 0; i < 2; i++) b.add(new THREE.TorusGeometry(0.3, 0.13, 10, 22), 0x1b1b1b, 0, 0.13 + i * 0.27, 0, Math.PI / 2, 0, 0); b.use('vcMetal'); for (let i = 0; i < 2; i++) b.cyl(0.24, 0.24, 0.2, 16, 0xd5dade, 0, 0.13 + i * 0.27, 0); });
  mk('motor', b => { const y = pallet(b); b.use('vcMetal'); b.box(0.75, 0.45, 0.55, 0x6e747a, 0, y + 0.22, 0); b.use('vcPaint'); b.box(0.7, 0.12, 0.5, 0xc0392b, 0, y + 0.5, 0); b.use('vcMetal'); b.cyl(0.12, 0.12, 0.08, 14, 0x2a2c30, 0.42, y + 0.25, 0, 0, 0, Math.PI / 2); b.use('vc'); b.box(0.2, 0.18, 0.2, 0xf2c21b, -0.25, y + 0.62, 0.1); b.cyl(0.03, 0.03, 0.6, 8, 0x2b5aa0, 0.2, y + 0.58, 0, Math.PI / 2, 0, 0); });
  mk('altreifen', b => { b.use('vcRubber'); b.add(new THREE.TorusGeometry(0.28, 0.12, 10, 22), 0x262422, 0, 0.12, 0, Math.PI / 2, 0, 0); b.add(new THREE.TorusGeometry(0.28, 0.12, 10, 22), 0x2c2925, 0.04, 0.33, 0.02, Math.PI / 2, 0, 0); });
  mk('paket', b => { b.use('vc'); b.box(0.6, 0.45, 0.5, 0xc49a62, 0, 0.225, 0).box(0.61, 0.08, 0.51, 0xd9c79b, 0, 0.3, 0).box(0.1, 0.46, 0.51, 0xd9c79b, 0, 0.225, 0); });
  mk('oel', b => { b.use('vcPaint'); b.cyl(0.29, 0.29, 0.86, 18, 0x2b5aa0, 0, 0.43, 0); b.use('vcMetal'); b.tor(0.29, 0.02, 0x1e3f73, 0, 0.3, 0, Math.PI / 2, 0, 0); b.tor(0.29, 0.02, 0x1e3f73, 0, 0.58, 0, Math.PI / 2, 0, 0); });
}
const ITEM_MATS = { vc: MAT.item, vcMetal: MAT.vcMetal, vcRubber: MAT.vcRubber, vcPaint: MAT.vcPaint };
function itemMesh(type) {
  const g = new THREE.Group();
  for (const [m, geo] of ITEM_GEO[type] || []) { const k = new THREE.Mesh(geo, ITEM_MATS[m] || MAT.item); k.castShadow = true; k.receiveShadow = true; g.add(k); }
  return g;
}
const ITEM_H = { reifen: 0.85, felge: 0.62, rad: 0.62, altreifen: 0.48, paket: 0.46, oel: 0.88, motor: 0.8, motorb: 0.6 };
const itemH = t => ITEM_H[t] || 0.55;

// ===== Lagerregal =====
function makeRack() {
  const b = new Builder();
  b.use('vcMetal');
  for (const x of [-1.8, 1.8]) for (const z of [-0.55, 0.55]) b.box(0.09, 3.3, 0.09, 0x1f4f9a, x, 1.65, z);
  for (const x of [-1.8, 1.8]) for (let y = 0.4; y < 3.3; y += 0.6) b.box(0.04, 0.04, 1.1, 0x1f4f9a, x, y, 0, 0.5, 0, 0);
  for (const y of [0.08, 1.18, 2.28]) { b.box(3.65, 0.1, 0.07, 0xe8701a, 0, y, 0.55).box(3.65, 0.1, 0.07, 0xe8701a, 0, y, -0.55); if (y > 0.1) for (let x = -1.6; x < 1.7; x += 0.4) b.box(0.03, 0.03, 1.1, 0x9aa0a6, x, y + 0.05, 0); }
  b.box(3.65, 0.1, 0.07, 0xe8701a, 0, 3.3, 0.55).box(3.65, 0.1, 0.07, 0xe8701a, 0, 3.3, -0.55);
  b.use('vc').box(0.1, 0.25, 0.12, 0xf2c21b, -1.8, 0.125, 0.62).box(0.1, 0.25, 0.12, 0xf2c21b, 1.8, 0.125, 0.62);
  return b.build();
}
function rackSlots() { const s = []; for (const y of [0.13, 1.28, 2.38]) for (const x of [-1.2, 0, 1.2]) s.push(new THREE.Vector3(x, y, 0)); return s; }

// ===== Maschinen =====
const MACHINES = {
  drehbank: { name: 'Drehbank', price: 1500, lvl: 3, in: { stahl: 1 }, out: { bremse: 2 }, time: 8, style: 'lathe', color: 0x2f6fb5, desc: 'Dreht Bremsscheiben aus Stahlstreben.' },
  rohr: { name: 'Rohrbiegemaschine', price: 3000, lvl: 4, in: { stahl: 1 }, out: { auspuff: 1 }, time: 8, style: 'robot', color: 0x2e8b57, desc: 'Biegt und schweißt Auspuffanlagen.' },
  reifenp: { name: 'Reifenpresse', price: 4200, lvl: 5, in: { gummi: 1 }, out: { reifen: 1 }, time: 7, style: 'press', color: 0x3a3d42, desc: 'Vulkanisiert Gummi zu Reifen.' },
  presse: { name: 'Blechpresse', price: 5500, lvl: 6, in: { blech: 1 }, out: { kotfl: 1 }, time: 9, style: 'press', color: 0xc0392b, desc: 'Presst Kotflügel aus Stahlblech.' },
  spritz: { name: 'Spritzgussmaschine', price: 7000, lvl: 7, in: { kunst: 2 }, out: { stoss: 1 }, time: 9, style: 'cnc', color: 0x7a4fb5, desc: 'Spritzt Stoßstangen aus Kunststoff.' },
  cnc: { name: 'CNC-Fräse', price: 9000, lvl: 8, in: { alu: 1 }, out: { felge: 1 }, time: 10, style: 'cnc', color: 0x2f8fb5, desc: 'Fräst Alufelgen aus Aluminiumbarren.' },
  kabelm: { name: 'Kabelmaschine', price: 11000, lvl: 9, in: { kupfer: 1, kunst: 1 }, out: { kabel: 1 }, time: 11, style: 'spool', color: 0xe08a1e, desc: 'Fertigt Kabelbäume aus Kupfer und Kunststoff.' },
  giess: { name: 'Alu-Gießerei', price: 14000, lvl: 10, in: { alu: 2 }, out: { motorb: 1 }, time: 14, style: 'foundry', color: 0x6b4a3a, desc: 'Gießt Motorblöcke aus Aluminium.' },
  radmont: { name: 'Rad-Montage', price: 18000, lvl: 11, in: { felge: 1, reifen: 1 }, out: { rad: 1 }, time: 8, style: 'robot', color: 0xf2a01b, desc: 'Montiert Reifen auf Felgen zu Komplett­rädern.' },
  motormont: { name: 'Motor-Montage', price: 30000, lvl: 13, in: { motorb: 1, auspuff: 1, kabel: 1 }, out: { motor: 1 }, time: 16, style: 'robot', color: 0xd23a2a, desc: 'Baut komplette Motoren – das Top-Produkt.' },
};
function makeMachineModel(type) {
  const d = MACHINES[type], c = d.color;
  const g = new THREE.Group();
  const b = new Builder();
  const dark = 0x2a2d32, steel = 0x9aa1a8;
  // Fundament & Tische
  b.use('vc').box(4.0, 0.12, 2.8, 0x555a5f, 0, 0.06, 0);
  b.use('vcRubber').add(new THREE.BoxGeometry(4.05, 0.02, 0.12), 0x111111, 0, 0.125, 1.4);
  b.use('vc').box(4.0, 0.02, 0.14, 0xf2c21b, 0, 0.13, 1.47);
  for (const s of [-1, 1]) {
    const x = s * 2.75;
    b.use('vcMetal').box(1.3, 0.06, 1.3, 0x5d646b, x, 0.7, 0.2);
    for (const dx of [-0.58, 0.58]) for (const dz of [-0.58, 0.58]) b.box(0.06, 0.7, 0.06, 0x3c4146, x + dx, 0.35, 0.2 + dz);
    b.use('vc').box(1.32, 0.05, 0.08, s < 0 ? 0x2e8b57 : 0x2f6fb5, x, 0.75, 0.86);
  }
  const anim = { parts: {}, style: d.style };
  const P = anim.parts;
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = true; g.add(mesh); return mesh; };
  const stdM = (cc, r = 0.4, m = 0.6) => new THREE.MeshStandardMaterial({ color: col(cc), roughness: r, metalness: m });
  if (d.style === 'lathe') {
    b.use('vcPaint').box(3.2, 0.9, 1.0, c, 0, 0.57, -0.2).box(0.9, 1.0, 1.1, c, -1.2, 1.45, -0.2).box(0.5, 0.6, 0.8, c, 1.35, 1.25, -0.2);
    b.use('vcMetal').box(3.0, 0.08, 0.35, steel, 0, 1.06, 0.05).box(3.0, 0.08, 0.35, steel, 0, 1.06, -0.45);
    const chuck = new THREE.Group(); const cb = new Builder(); cb.use('vcMetal').cyl(0.32, 0.32, 0.22, 16, 0x7c838a, 0, 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 3; i++) cb.box(0.24, 0.08, 0.08, 0x30343a, 0.05, Math.cos(i * 2.09) * 0.22, Math.sin(i * 2.09) * 0.22, i * 2.09, 0, 0); cb.cyl(0.08, 0.08, 1.3, 12, 0xb9c0c6, 0.75, 0, 0, 0, 0, Math.PI / 2); chuck.add(cb.build());
    P.spin = add(chuck, -0.62, 1.45, -0.2);
    const car = new THREE.Group(); const kb = new Builder(); kb.use('vcPaint').box(0.45, 0.25, 0.7, 0x4a5058, 0, 0, 0).box(0.2, 0.25, 0.2, 0x30343a, 0, 0.22, 0.12); car.add(kb.build());
    P.slide = add(car, 0.2, 1.2, -0.05); P.slideAxis = 'x'; P.slideRange = [-0.3, 0.9];
    P.sparkAt = new THREE.Vector3(0, 1.45, -0.1);
  } else if (d.style === 'press') {
    b.use('vcPaint').box(2.8, 0.6, 1.8, c, 0, 0.42, -0.2).box(0.5, 3.0, 1.2, c, -1.15, 2.0, -0.2).box(0.5, 3.0, 1.2, c, 1.15, 2.0, -0.2).box(2.8, 0.8, 1.6, c, 0, 3.6, -0.2);
    b.use('vcMetal').box(1.6, 0.2, 1.1, 0x50565c, 0, 0.82, -0.2).cyl(0.22, 0.22, 0.6, 14, steel, 0, 3.0, -0.2);
    b.use('vc').box(2.85, 0.15, 0.02, 0xf2c21b, 0, 3.3, 0.61);
    const ram = new THREE.Group(); const rb = new Builder(); rb.use('vcMetal').box(1.7, 0.45, 1.15, 0x6b737b, 0, 0, 0).cyl(0.16, 0.16, 0.8, 12, 0xd8dde2, 0, 0.55, 0); ram.add(rb.build());
    P.ram = add(ram, 0, 2.2, -0.2); P.ramRange = [1.2, 2.4];
    P.sparkAt = new THREE.Vector3(0, 1.0, 0.3);
  } else if (d.style === 'cnc') {
    b.use('vcPaint').box(3.0, 2.3, 1.9, c, 0, 1.27, -0.3).box(3.05, 0.3, 1.95, 0xe9ecef, 0, 2.5, -0.3);
    b.use('vcPaint').box(0.7, 2.0, 0.4, 0xe9ecef, 1.75, 1.12, 0.3);
    b.use('vcGlow').box(0.5, 0.35, 0.03, 0x3fd0ff, 1.75, 1.6, 0.52);
    b.use('vc').box(0.12, 0.12, 0.03, 0x22c55e, 1.6, 1.25, 0.52).box(0.12, 0.12, 0.03, 0xef4444, 1.9, 1.25, 0.52);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), MAT.winGlass); add(win, -0.15, 1.45, 0.66);
    const sp = new THREE.Group(); const sb = new Builder(); sb.use('vcMetal').box(0.3, 0.5, 0.3, 0x50565c, 0, 0.2, 0).cyl(0.04, 0.02, 0.35, 8, 0xe0e4e8, 0, -0.18, 0); sp.add(sb.build());
    P.spindle = add(sp, 0, 1.45, -0.2);
    b.use('vcMetal').box(1.6, 0.1, 0.8, 0x7c838a, -0.15, 0.95, -0.3);
    P.sparkAt = new THREE.Vector3(0, 1.1, -0.2); P.sparkCol = 0x9fd8ff;
  } else if (d.style === 'foundry') {
    b.use('vcPaint').cyl(1.0, 1.1, 2.2, 20, 0x5a4a40, -0.6, 1.2, -0.3).cyl(0.35, 0.4, 2.4, 12, 0x4a4a4a, -0.6, 3.5, -0.3);
    b.use('vcMetal').tor(1.02, 0.06, 0x2e2e2e, -0.6, 0.8, -0.3, Math.PI / 2, 0, 0).tor(1.02, 0.06, 0x2e2e2e, -0.6, 1.7, -0.3, Math.PI / 2, 0, 0);
    b.use('vcMetal').box(1.6, 0.5, 1.2, 0x6c737a, 1.1, 0.4, -0.2);
    for (let i = 0; i < 3; i++) b.box(0.4, 0.15, 0.6, 0x3c4146, 0.6 + i * 0.5, 0.72, -0.2);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), new THREE.MeshStandardMaterial({ color: 0x331100, emissive: 0xff6a10, emissiveIntensity: 1.5 }));
    P.glow = add(glow, -0.6, 1.3, 0.79);
    const ladle = new THREE.Group(); const lb = new Builder(); lb.use('vcMetal').cyl(0.3, 0.22, 0.4, 14, 0x3a3a3a, 0, 0, 0).box(0.06, 0.06, 0.9, 0x555555, 0, 0.15, 0.5); ladle.add(lb.build());
    const melt = new THREE.Mesh(new THREE.CircleGeometry(0.27, 14), new THREE.MeshStandardMaterial({ color: 0x331100, emissive: 0xffa030, emissiveIntensity: 2 })); melt.rotation.x = -Math.PI / 2; melt.position.y = 0.19; ladle.add(melt);
    P.ladle = add(ladle, 0.8, 1.6, -0.2);
    P.smokeAt = new THREE.Vector3(-0.6, 4.8, -0.3);
    P.sparkAt = new THREE.Vector3(0.8, 1.1, -0.2); P.sparkCol = 0xff7020;
  } else if (d.style === 'robot') {
    b.use('vcMetal').box(3.2, 0.25, 0.8, 0x3c4146, 0, 0.8, 0.1);
    for (let x = -1.4; x <= 1.4; x += 0.35) b.cyl(0.06, 0.06, 0.82, 8, 0x8a9096, x, 0.95, 0.1, Math.PI / 2, 0, 0);
    b.use('vcMetal').box(0.08, 0.8, 0.08, 0x30343a, -1.5, 0.4, 0.45).box(0.08, 0.8, 0.08, 0x30343a, 1.5, 0.4, 0.45).box(0.08, 0.8, 0.08, 0x30343a, -1.5, 0.4, -0.25).box(0.08, 0.8, 0.08, 0x30343a, 1.5, 0.4, -0.25);
    b.use('vcPaint').cyl(0.4, 0.5, 0.4, 16, 0x30343a, 0, 0.32, -0.95);
    // Schutzgitter
    b.use('vc').box(0.05, 1.6, 0.05, 0xf2c21b, -1.9, 0.92, -1.3).box(0.05, 1.6, 0.05, 0xf2c21b, 1.9, 0.92, -1.3).box(3.8, 0.05, 0.05, 0xf2c21b, 0, 1.7, -1.3).box(3.8, 0.05, 0.05, 0xf2c21b, 0, 1.0, -1.3);
    const base = new THREE.Group(); base.position.set(0, 0.55, -0.95);
    const bm = new Builder(); bm.use('vcPaint').cyl(0.32, 0.36, 0.35, 14, c, 0, 0.15, 0).box(0.35, 0.5, 0.35, c, 0, 0.5, 0); base.add(bm.build());
    const a1 = new THREE.Group(); a1.position.set(0, 0.7, 0); base.add(a1);
    const am = new Builder(); am.use('vcPaint').box(0.2, 1.1, 0.24, c, 0, 0.55, 0).cyl(0.16, 0.16, 0.3, 12, 0x30343a, 0, 0, 0, 0, 0, Math.PI / 2); a1.add(am.build());
    const a2 = new THREE.Group(); a2.position.set(0, 1.1, 0); a1.add(a2);
    const am2 = new Builder(); am2.use('vcPaint').box(0.16, 0.16, 0.95, c, 0, 0, 0.45).cyl(0.13, 0.13, 0.26, 12, 0x30343a, 0, 0, 0, 0, 0, Math.PI / 2); am2.use('vcMetal').cyl(0.05, 0.03, 0.25, 8, 0xd0d4d8, 0, -0.1, 0.92); a2.add(am2.build());
    base.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.add(base); P.robot = { base, a1, a2 };
    P.sparkAt = new THREE.Vector3(0, 1.1, 0.0); P.sparkCol = 0xbfe4ff;
  } else if (d.style === 'spool') {
    b.use('vcPaint').box(3.0, 1.0, 1.4, c, 0, 0.62, -0.3).box(0.6, 1.5, 1.2, 0xe9ecef, 1.3, 1.85, -0.3);
    b.use('vcGlow').box(0.4, 0.3, 0.03, 0x3fd0ff, 1.3, 2.0, 0.31);
    const sps = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Group(); const sb = new Builder();
      sb.use('vcMetal').cyl(0.4, 0.4, 0.06, 16, 0x50565c, 0, 0, -0.25, Math.PI / 2, 0, 0).cyl(0.4, 0.4, 0.06, 16, 0x50565c, 0, 0, 0.25, Math.PI / 2, 0, 0);
      sb.use('vcMetal').cyl(0.3, 0.3, 0.45, 16, [0xc8763a, 0xd23a2a, 0x2b5aa0][i], 0, 0, 0, Math.PI / 2, 0, 0);
      s.add(sb.build()); sps.push(add(s, -1.0 + i * 0.75, 1.55, -0.3));
    }
    P.spools = sps;
    P.sparkAt = null;
  }
  // Signalsäule
  b.use('vcMetal').cyl(0.03, 0.03, 0.6, 8, 0x30343a, -1.7, 2.9, -1.2);
  g.add(b.build());
  const lightMats = [0x22c55e, 0xf2c21b, 0xef4444].map(cc => new THREE.MeshStandardMaterial({ color: col(cc), emissive: col(cc), emissiveIntensity: 0.1, roughness: 0.3 }));
  lightMats.forEach((m, i) => { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 12), m); k.position.set(-1.7, 3.25 + (2 - i) * 0.15, -1.2); g.add(k); });
  anim.lights = lightMats;
  // Typenschild
  const plate = signMesh([d.name], 1.6, 0.32, { bg: '#1a1d22', fg: '#ffc21a' }); plate.position.set(d.style === 'cnc' ? -0.15 : 0, d.style === 'press' ? 3.6 : d.style === 'cnc' ? 2.2 : 0.55, d.style === 'press' ? 0.62 : d.style === 'cnc' ? 0.67 : 0.31 + (d.style === 'lathe' ? 0 : d.style === 'robot' ? 0.0 : 0.11));
  if (d.style === 'robot') plate.position.set(0, 0.45, 0.51);
  if (d.style === 'spool') plate.position.set(-0.5, 0.75, 0.41);
  if (d.style === 'foundry') plate.position.set(1.1, 0.4, 0.41);
  if (d.style === 'lathe') plate.position.set(0.3, 0.6, 0.31);
  g.add(plate);
  return { group: g, anim };
}
let _mt = 0;
function animateMachine(m, dt, running, prog) {
  const P = m.anim.parts, st = m.anim.style;
  m.t = (m.t || 0) + dt * (running ? 1 : 0);
  const t = m.t;
  const sparkW = m.group.localToWorld.bind(m.group);
  if (st === 'lathe') {
    if (running) P.spin.rotation.x += dt * 25;
    P.slide.position.x = lerp(P.slideRange[0], P.slideRange[1], running ? 0.5 + 0.5 * Math.sin(t * 1.3) : 0.3);
    if (running && Math.random() < dt * 25) { P.sparkAt.x = P.slide.position.x - 0.25; Particles.sparks(sparkW(P.sparkAt.clone()), 2, 0xffb040, 2.2); }
  } else if (st === 'press') {
    const k = running ? Math.pow(0.5 + 0.5 * Math.sin(t * 2.6), 3) : 1;
    P.ram.position.y = lerp(P.ramRange[0], P.ramRange[1], k);
    if (running) { const hit = k < 0.03; if (hit && !m.hit) { m.hit = true; if (m.near) AudioSys.play('press'); Particles.sparks(sparkW(P.sparkAt.clone()), 6, 0xffd070, 2); } if (!hit) m.hit = false; }
  } else if (st === 'cnc') {
    if (running) { P.spindle.position.x = Math.sin(t * 1.1) * 0.6 - 0.15; P.spindle.position.z = -0.2 + Math.cos(t * 0.7) * 0.3; P.spindle.rotation.y += dt * 30; if (Math.random() < dt * 18) { const p = P.spindle.position.clone(); p.y = 1.05; Particles.sparks(sparkW(p), 1, P.sparkCol, 1.2); } }
  } else if (st === 'foundry') {
    P.glow.material.emissiveIntensity = (running ? 1.6 : 0.5) + Math.sin(performance.now() / 180) * 0.25;
    P.ladle.rotation.z = running ? Math.max(0, Math.sin(t * 0.9)) * 0.9 : 0;
    if (running && Math.random() < dt * 1.5) Particles.puff(sparkW(P.smokeAt.clone()), 1.6, 0x777777);
    if (running && P.ladle.rotation.z > 0.6 && Math.random() < dt * 30) Particles.sparks(sparkW(P.sparkAt.clone()), 2, P.sparkCol, 1.5);
  } else if (st === 'robot') {
    const R = P.robot;
    if (running) { R.base.rotation.y = Math.sin(t * 0.8) * 1.2 + Math.PI; R.a1.rotation.x = 0.4 + Math.sin(t * 1.6) * 0.25; R.a2.rotation.x = 0.9 + Math.sin(t * 2.1) * 0.35; }
    else { R.base.rotation.y = angLerp(R.base.rotation.y, Math.PI, dt * 2); R.a1.rotation.x = lerp(R.a1.rotation.x, 0.1, dt * 2); R.a2.rotation.x = lerp(R.a2.rotation.x, 1.2, dt * 2); }
    if (running && Math.random() < dt * 14) { const tip = new THREE.Vector3(0, -0.2, 0.95); R.a2.localToWorld(tip); Particles.sparks(tip, 3, P.sparkCol, 2.5); }
  } else if (st === 'spool') {
    if (running) P.spools.forEach((s, i) => s.rotation.z += dt * (4 + i * 1.5));
  }
}

// ===== Kleinkram & Deko =====
function makeForklift() {
  const b = new Builder();
  b.use('vcPaint').box(1.2, 0.7, 2.0, 0xf2a01b, 0, 0.6, 0).box(1.1, 0.5, 0.6, 0xf2a01b, 0, 1.15, -0.65);
  b.use('vcMetal').box(0.06, 2.2, 0.06, 0x30343a, -0.5, 2.0, 0.9).box(0.06, 2.2, 0.06, 0x30343a, 0.5, 2.0, 0.9).box(0.06, 2.2, 0.06, 0x30343a, -0.55, 1.3, -0.3).box(0.06, 2.2, 0.06, 0x30343a, 0.55, 1.3, -0.3).box(1.2, 0.06, 1.3, 0x30343a, 0, 2.4, 0.3);
  b.box(0.1, 2.5, 0.1, 0x50565c, -0.35, 1.3, 1.1).box(0.1, 2.5, 0.1, 0x50565c, 0.35, 1.3, 1.1).box(0.12, 0.05, 1.1, 0x50565c, -0.3, 0.12, 1.65).box(0.12, 0.05, 1.1, 0x50565c, 0.3, 0.12, 1.65);
  b.use('vcRubber').cyl(0.3, 0.3, 0.25, 14, 0x1a1a1a, -0.62, 0.3, 0.55, 0, 0, Math.PI / 2).cyl(0.3, 0.3, 0.25, 14, 0x1a1a1a, 0.62, 0.3, 0.55, 0, 0, Math.PI / 2).cyl(0.24, 0.24, 0.22, 14, 0x1a1a1a, -0.6, 0.24, -0.7, 0, 0, Math.PI / 2).cyl(0.24, 0.24, 0.22, 14, 0x1a1a1a, 0.6, 0.24, -0.7, 0, 0, Math.PI / 2);
  b.use('vc').box(0.4, 0.15, 0.4, 0x222222, 0, 1.5, -0.2);
  return b.build();
}
function makeTree(s = 1) {
  const b = new Builder();
  b.use('vc').cyl(0.15 * s, 0.22 * s, 2.2 * s, 7, 0x6b4a2e, 0, 1.1 * s, 0);
  const gc = [0x3f7d2e, 0x4b8c34, 0x356b27];
  b.add(new THREE.IcosahedronGeometry(1.5 * s, 0), pick(gc), 0, 3.0 * s, 0);
  b.add(new THREE.IcosahedronGeometry(1.1 * s, 0), pick(gc), 0.5 * s, 3.8 * s, 0.3 * s);
  b.add(new THREE.IcosahedronGeometry(1.0 * s, 0), pick(gc), -0.6 * s, 3.5 * s, -0.4 * s);
  return b;
}
