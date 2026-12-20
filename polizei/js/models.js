// 3D-Modelle: Menschen mit Gelenken, Fahrzeuge, Gebäude, Requisiten
window.MODELS = (function () {
  const G = {}, M = {};
  const PI = Math.PI;
  function geo(k, f) { return G[k] || (G[k] = f()); }
  function mat(k, o) {
    if (M[k]) return M[k];
    const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: .8, metalness: 0 }, o));
    return M[k] = m;
  }
  let fabricT, denimT;
  function cloth(col, kind) {
    fabricT = fabricT || TEX.tex(TEX.fabric(), 2, 2, false);
    denimT = denimT || TEX.tex(TEX.denim(), 3, 3, false);
    const t = kind === 'denim' ? denimT : fabricT;
    return mat('cl' + col + kind, { color: col, map: t, roughness: kind === 'leather' ? .45 : .92, metalness: 0 });
  }
  function skinM(col) { return mat('sk' + col, { color: col, roughness: .62 }); }
  function mesh(g, m, sh = true) { const o = new THREE.Mesh(g, m); o.castShadow = sh; o.receiveShadow = false; return o; }
  const cyl = (rt, rb, h, s = 12) => geo(`c${rt}_${rb}_${h}_${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
  const hang = (rt, rb, h, s = 10) => geo(`h${rt}_${rb}_${h}_${s}`, () => { const c = new THREE.CylinderGeometry(rt, rb, h, s); c.translate(0, -h / 2, 0); return c; });
  const sph = (r, w = 14, h = 10) => geo(`s${r}_${w}`, () => new THREE.SphereGeometry(r, w, h));
  const box = (x, y, z) => geo(`b${x}_${y}_${z}`, () => new THREE.BoxGeometry(x, y, z));
  const capS = (r) => geo('cap' + r, () => new THREE.SphereGeometry(r, 16, 8, 0, PI * 2, 0, PI * .55));

  const SKIN = ['#e9c2a0', '#d8a982', '#c58d64', '#a8744e', '#8a5a3a', '#f0cdb0', '#6e4a32'];
  const HAIR = ['#1b1510', '#3a2716', '#5a3b1f', '#8b6a3c', '#c9a36a', '#2a2a2a', '#6b6b6b'];

  // ---------- Mensch ----------
  function human(o) {
    const sc = o.scale || 1, bulk = o.bulk || 1;
    const skin = skinM(o.skin || SKIN[0]);
    const shirt = cloth(o.shirt || '#335', o.shirtKind);
    const pants = cloth(o.pants || '#223', o.pantsKind || 'fabric');
    const shoe = mat('shoe' + (o.shoes || '#111'), { color: o.shoes || '#111', roughness: .5 });
    const glove = o.gloves ? mat('glove' + o.gloves, { color: o.gloves, roughness: .6 }) : skin;
    const root = new THREE.Group();
    const p = {};
    const hips = p.hips = new THREE.Group(); hips.position.y = .95; root.add(hips);
    { const pel = mesh(box(.32 * bulk, .16, .2 * bulk), pants); pel.position.y = -.02; hips.add(pel); }
    const torso = p.torso = new THREE.Group(); hips.add(torso);
    const ab = mesh(cyl(.165 * bulk, .16 * bulk, .22), shirt); ab.position.y = .13; ab.scale.z = .66; torso.add(ab);
    const ch = mesh(cyl(.205 * bulk, .17 * bulk, .34), shirt); ch.position.y = .38; ch.scale.z = .62; torso.add(ch);
    const sh = mesh(sph(.205 * bulk, 14, 8), shirt); sh.position.y = .53; sh.scale.set(1, .38, .62); torso.add(sh);
    p.chest = ch;
    if (o.jacketLong) { const j = mesh(cyl(.21 * bulk, .22 * bulk, .3), shirt); j.position.y = -.05; j.scale.z = .66; torso.add(j); }
    // Hals & Kopf
    const neck = mesh(cyl(.055, .06, .1, 8), skin); neck.position.y = .6; torso.add(neck);
    const head = p.head = new THREE.Group(); head.position.y = .64; torso.add(head);
    const hm = o.mask === 'balaclava' ? mat('bala', { color: '#141416', map: TEX.tex(TEX.fabric(), 1, 1, false), roughness: .95 }) : skin;
    const sk = mesh(sph(.112), hm); sk.position.y = .12; sk.scale.set(.9, 1.08, 1); head.add(sk);
    const jaw = mesh(sph(.085, 10, 8), hm); jaw.position.set(0, .06, .025); jaw.scale.set(.95, .8, 1); head.add(jaw);
    // Gesicht
    const eyeM = mat('eye', { color: '#111', roughness: .2 });
    const whiteM = mat('eyew', { color: '#e8e4dc', roughness: .3 });
    for (const sx of [-1, 1]) {
      const w = mesh(sph(.018, 8, 6), o.mask === 'balaclava' ? skin : whiteM, false); w.position.set(sx * .038, .135, .092); w.scale.z = .5; head.add(w);
      const e = mesh(sph(.01, 6, 5), eyeM, false); e.position.set(sx * .038, .135, .1); head.add(e);
      if (o.mask !== 'balaclava') {
        const br = mesh(box(.04, .009, .01), mat('brow' + (o.hairColor || '#222'), { color: o.hairColor || '#222' }), false); br.position.set(sx * .038, .163, .1); br.rotation.z = -sx * .12; head.add(br);
        const ear = mesh(sph(.025, 8, 6), skin, false); ear.position.set(sx * .1, .12, 0); ear.scale.set(.5, 1, .8); head.add(ear);
      }
    }
    if (o.mask === 'balaclava') { const sl = mesh(box(.12, .04, .02), skin, false); sl.position.set(0, .135, .09); head.add(sl); }
    else {
      const nose = mesh(geo('nose', () => new THREE.ConeGeometry(.018, .05, 6)), skin, false); nose.position.set(0, .11, .108); nose.rotation.x = PI / 2.4; head.add(nose);
      const mouth = mesh(box(.04, .007, .01), mat('mouth', { color: '#6a3a32' }), false); mouth.position.set(0, .065, .1); head.add(mouth);
    }
    // Haare / Kopfbedeckung
    const hc = o.hairColor || '#222';
    const hw = o.head || 'hair';
    if (hw === 'hair' || hw === 'short') { const hr = mesh(capS(.118), mat('hair' + hc, { color: hc, roughness: .9 })); hr.position.y = .13; hr.rotation.x = -.25; hr.scale.set(.93, hw === 'short' ? .85 : 1, 1.04); head.add(hr); }
    if (hw === 'police') {
      const cm = mat('pcap', { color: '#1d2a44', roughness: .7 });
      const c1 = mesh(cyl(.13, .118, .07, 16), cm); c1.position.set(0, .225, -.005); head.add(c1);
      const band = mesh(cyl(.119, .119, .03, 16), mat('pband', { map: TEX.tex(TEX.checker('#1d2a44', '#e8edf5'), 6, 1), roughness: .6 })); band.position.set(0, .2, -.005); head.add(band);
      const brim = mesh(cyl(.09, .09, .012, 12), mat('brim', { color: '#0c0f16', roughness: .3 })); brim.position.set(0, .19, .09); brim.scale.z = .7; brim.rotation.x = .2; head.add(brim);
      const star = mesh(sph(.016, 6, 4), mat('star', { color: '#d6b45a', metalness: .9, roughness: .3 }), false); star.position.set(0, .23, .12); head.add(star);
    }
    if (hw === 'helmet' || hw === 'sekhelmet') {
      const hcM = mat('helm' + hw, { color: hw === 'sekhelmet' ? '#202421' : '#152238', roughness: .35, metalness: .2 });
      const hm2 = mesh(geo('helm', () => new THREE.SphereGeometry(.15, 16, 10, 0, PI * 2, 0, PI * .6)), hcM); hm2.position.y = .14; head.add(hm2);
      if (hw === 'helmet') {
        const vis = mesh(geo('visor', () => new THREE.CylinderGeometry(.155, .155, .14, 16, 1, true, -PI * .45, PI * .9)), mat('visor', { color: '#9fc2e6', transparent: true, opacity: .32, roughness: .05, metalness: .3, side: THREE.DoubleSide }), false);
        vis.position.set(0, .12, .0); head.add(vis);
        const nk = mesh(cyl(.13, .14, .08, 12), hcM); nk.position.set(0, .04, -.03); head.add(nk);
      }
    }
    if (hw === 'hood') { const hd = mesh(geo('hood', () => new THREE.SphereGeometry(.14, 14, 10, PI * .15, PI * 1.7, 0, PI * .7)), shirt); hd.position.set(0, .12, -.01); hd.rotation.y = PI; head.add(hd); }
    if (hw === 'beanie' || hw === 'cap') {
      const bc = o.hatColor || '#222';
      const b = mesh(capS(.122), cloth(bc)); b.position.y = .14; b.rotation.x = -.15; head.add(b);
      if (hw === 'cap') { const br = mesh(box(.15, .012, .1), cloth(bc)); br.position.set(0, .19, .12); br.rotation.x = .15; head.add(br); }
    }
    if (o.mask === 'gasmask') {
      const gm = mat('gmask', { color: '#1a1c1e', roughness: .5 });
      const f = mesh(sph(.08, 10, 8), gm); f.position.set(0, .09, .07); f.scale.set(1, 1, .7); head.add(f);
      const fl = mesh(cyl(.035, .035, .06, 10), gm); fl.rotation.x = PI / 2; fl.position.set(0, .06, .14); head.add(fl);
      for (const sx of [-1, 1]) { const ln = mesh(sph(.03, 8, 6), mat('lens', { color: '#3c5a6e', roughness: .1, metalness: .5 }), false); ln.position.set(sx * .04, .14, .1); ln.scale.z = .4; head.add(ln); }
    }
    if (o.mask === 'scarfmask') { const sm = mesh(cyl(.1, .095, .08, 12), cloth(o.scarf ? o.scarf[0] : '#222')); sm.position.set(0, .06, .015); head.add(sm); }
    // Weste
    if (o.vest) {
      const vc = { police: '#1c2b48', riot: '#121a2a', sek: '#26292a', gas: '#121a2a' }[o.vest];
      const vm = cloth(vc);
      const v = mesh(cyl(.218 * bulk, .19 * bulk, .4), vm); v.position.y = .33; v.scale.z = .7; torso.add(v);
      if (o.vest === 'riot' || o.vest === 'gas') {
        for (const sx of [-1, 1]) { const pad = mesh(sph(.1, 10, 8), mat('pad', { color: '#0d1320', roughness: .4 })); pad.position.set(sx * .24 * bulk, .52, 0); pad.scale.set(1, .8, 1); torso.add(pad); }
      }
      const txt = mesh(geo('vtxt', () => new THREE.PlaneGeometry(.3, .075)), mat('vtxt' + o.vest, { map: TEX.tex(TEX.text(o.vest === 'sek' ? 'POLIZEI' : 'POLIZEI', { w: 256, h: 64, color: o.vest === 'sek' ? '#cfd3c8' : '#f2f5fa' })), transparent: true, roughness: .5 }), false);
      txt.position.set(0, .42, -.142 * bulk); txt.rotation.y = PI; torso.add(txt);
      if (o.vest === 'police') {
        const st = mesh(cyl(.221 * bulk, .214 * bulk, .03), mat('refl', { color: '#d9dee5', roughness: .25, metalness: .6, emissive: '#222' }), false); st.position.y = .24; st.scale.z = .71; torso.add(st);
        const t2 = txt.clone(); t2.scale.set(.6, .6, 1); t2.position.set(0, .44, .145 * bulk); t2.rotation.y = 0; torso.add(t2);
      }
    }
    if (o.scarf) {
      const sm = mat('scf' + o.scarf, { map: TEX.tex(TEX.scarf(o.scarf[0], o.scarf[1]), 4, 1), roughness: .95 });
      const tor = mesh(geo('scarfT', () => new THREE.TorusGeometry(.075, .03, 6, 14)), sm); tor.rotation.x = PI / 2; tor.position.y = .585; torso.add(tor);
      const end = mesh(box(.07, .3, .02), sm); end.position.set(.06, .42, .15); end.rotation.z = .1; torso.add(end);
    }
    // Arme
    function arm(side) {
      const a = new THREE.Group(); a.rotation.order = 'YXZ';
      a.position.set(side * .235 * bulk, .52, 0);
      a.add(mesh(sph(.065 * bulk, 10, 8), shirt));
      a.add(mesh(hang(.06 * bulk, .05 * bulk, .29), shirt));
      const f = new THREE.Group(); f.position.y = -.29; a.add(f);
      f.add(mesh(sph(.05 * bulk, 8, 6), o.shortSleeves ? skin : shirt));
      f.add(mesh(hang(.05 * bulk, .04, .26), o.shortSleeves ? skin : shirt));
      const h = new THREE.Group(); h.position.y = -.27; f.add(h);
      const hm3 = mesh(sph(.045, 8, 6), glove); hm3.scale.set(.9, 1.2, .7); hm3.position.y = -.03; h.add(hm3);
      torso.add(a);
      return [a, f, h];
    }
    [p.armL, p.foreL, p.handL] = arm(1);
    [p.armR, p.foreR, p.handR] = arm(-1);
    function leg(side) {
      const l = new THREE.Group(); l.position.set(side * .095 * bulk, -.03, 0);
      l.add(mesh(hang(.085 * bulk, .065, .44), pants));
      const s = new THREE.Group(); s.position.y = -.44; l.add(s);
      s.add(mesh(sph(.065, 8, 6), pants));
      s.add(mesh(hang(.064, .05, .43), pants));
      const ft = mesh(box(.1, .08, .25), shoe); ft.position.set(0, -.44, .05); s.add(ft);
      hips.add(l);
      return [l, s];
    }
    [p.legL, p.shinL] = leg(1);
    [p.legR, p.shinR] = leg(-1);
    root.scale.setScalar(sc);
    const h = { root, p, hipY: .95, st: { phase: Math.random() * 6, speed: 0, mode: 'idle', k: 0, recoil: 0, time: Math.random() * 9, arrest: 0 } };
    return h;
  }

  // ---------- Animation ----------
  function lerp(a, b, t) { return a + (b - a) * t; }
  function animate(h, dt) {
    const s = h.st, P = h.p;
    s.time += dt;
    const sp = s.speed;
    s.phase += dt * (sp * 3.1 + (sp > 0 ? .5 : 0));
    const w = Math.min(1, sp / 1.6), sw = Math.sin(s.phase), cw = Math.cos(s.phase);
    const run = Math.min(1, Math.max(0, (sp - 2.4) / 1.5));
    P.legL.rotation.x = -sw * (.55 + .3 * run) * w;
    P.legR.rotation.x = sw * (.55 + .3 * run) * w;
    P.shinL.rotation.x = w * (.12 + (.7 + .6 * run) * Math.max(0, cw));
    P.shinR.rotation.x = w * (.12 + (.7 + .6 * run) * Math.max(0, -cw));
    P.hips.position.y = h.hipY + (Math.abs(cw) * .05 - .03) * w;
    P.hips.rotation.y = sw * .08 * w;
    P.torso.rotation.y = -sw * .12 * w;
    P.torso.rotation.x = (.06 + .14 * run) * w;
    P.torso.rotation.z = 0;
    const breathe = Math.sin(s.time * 1.8) * .015;
    P.armL.rotation.set(sw * (.45 + .5 * run) * w + breathe, 0, .1 + breathe);
    P.armR.rotation.set(-sw * (.45 + .5 * run) * w - breathe, 0, -.1 - breathe);
    P.foreL.rotation.x = -.15 - (.35 + .8 * run) * w;
    P.foreR.rotation.x = -.15 - (.35 + .8 * run) * w;
    P.head.rotation.set(0, 0, 0);
    s.recoil = Math.max(0, s.recoil - dt * 6);
    const r = s.recoil;
    switch (s.mode) {
      case 'aim':
        P.armR.rotation.set(-PI / 2 - .05 - r * .5, .32, 0); P.foreR.rotation.x = -.05 - r * .3;
        P.armL.rotation.set(-PI / 2 + .05 - r * .4, -.55, 0); P.foreL.rotation.x = -.35;
        P.torso.rotation.x = -r * .06; P.head.rotation.x = .08; break;
      case 'rifle':
        P.armR.rotation.set(-1.05 - r * .2, .45, 0); P.foreR.rotation.x = -1.25;
        P.armL.rotation.set(-1.45 - r * .2, -.75, 0); P.foreL.rotation.x = -.45;
        P.torso.rotation.x = -r * .05; P.head.rotation.set(.12, .1, 0); break;
      case 'launcher':
        P.armR.rotation.set(-.9, .45, 0); P.foreR.rotation.x = -1.1;
        P.armL.rotation.set(-1.25 - r * .6, -.6, 0); P.foreL.rotation.x = -.6;
        P.torso.rotation.x = -.15 - r * .25; break;
      case 'swing': {
        const k = s.k; // 0..1
        const up = k < .45 ? k / .45 : 1 - (k - .45) / .55;
        P.armR.rotation.set(lerp(-.4, -2.9, up < 1 && k > .45 ? Math.pow(up, .4) : up), .2, -.2); P.foreR.rotation.x = -.6 * up;
        P.armL.rotation.set(-1.2, -.3, 0); P.foreL.rotation.x = -1.2;
        P.torso.rotation.y = lerp(-.3, .25, up); P.torso.rotation.x = k > .45 ? .18 : 0; break;
      }
      case 'throw': {
        const k = s.k;
        const a = k < .5 ? lerp(-.2, -2.9, k / .5) : lerp(-2.9, -1.0, (k - .5) / .5);
        P.armR.rotation.set(a, .2, -.25); P.foreR.rotation.x = k < .5 ? -1.2 : -.2;
        P.torso.rotation.y = k < .5 ? -.35 : .2; break;
      }
      case 'cheer': {
        const t = s.time * 7;
        P.armR.rotation.set(-2.7 + Math.sin(t) * .25, .1, -.2); P.foreR.rotation.x = -.4 - Math.sin(t) * .3;
        if (!h.flag) { P.armL.rotation.set(-2.7 + Math.cos(t) * .25, -.1, .2); P.foreL.rotation.x = -.4; }
        break;
      }
      case 'stun': {
        P.armL.rotation.set(-2.2, -.6, 0); P.foreL.rotation.x = -1.9;
        P.armR.rotation.set(-2.2, .6, 0); P.foreR.rotation.x = -1.9;
        P.head.rotation.set(.3, Math.sin(s.time * 9) * .3, 0); P.torso.rotation.x = .35; break;
      }
      case 'arrest': {
        const k = Math.min(1, s.arrest * 2.2);
        P.hips.position.y = lerp(h.hipY, .5, k);
        P.legL.rotation.x = lerp(0, -1.45, k); P.shinL.rotation.x = lerp(0, 2.6, k);
        P.legR.rotation.x = lerp(0, -.1, k); P.shinR.rotation.x = lerp(0, 2.0, k);
        P.hips.rotation.y = 0; P.torso.rotation.set(lerp(0, .15, k), 0, 0);
        P.armL.rotation.set(lerp(0, -2.75, k), 0, .5 * k); P.foreL.rotation.x = -2.2 * k;
        P.armR.rotation.set(lerp(0, -2.75, k), 0, -.5 * k); P.foreR.rotation.x = -2.2 * k;
        P.head.rotation.x = .35 * k;
        break;
      }
    }
    if (h.flag) {
      P.armL.rotation.set(-2.6 + Math.sin(s.time * 3) * .15, -.1, .15); P.foreL.rotation.x = -.3;
      h.flag.rotation.y = Math.sin(s.time * 4) * .35;
      if (h.flagCloth) h.flagCloth.rotation.y = Math.sin(s.time * 6) * .25;
    }
  }

  // ---------- Waffen & Ausrüstung ----------
  const metalD = () => mat('gun', { color: '#1a1b1d', roughness: .4, metalness: .7 });
  function pistol() {
    const g = new THREE.Group();
    const sl = mesh(box(.032, .04, .18), metalD()); sl.position.z = .05; g.add(sl);
    const gr = mesh(box(.028, .1, .04), mat('grip', { color: '#121212', roughness: .7 })); gr.position.set(0, -.05, -.01); gr.rotation.x = -.25; g.add(gr);
    const mz = new THREE.Object3D(); mz.position.set(0, .005, .15); g.add(mz); g.userData.muzzle = mz;
    g.rotation.x = PI / 2; g.position.set(0, -.04, .02);
    return g;
  }
  function rifle(len = .75, col = '#232524') {
    const g = new THREE.Group();
    const m = mat('rifle' + col, { color: col, roughness: .45, metalness: .5 });
    const body = mesh(box(.055, .08, len * .55), m); g.add(body);
    const bar = mesh(cyl(.016, .016, len * .45, 8), metalD()); bar.rotation.x = PI / 2; bar.position.z = len * .48; g.add(bar);
    const mag = mesh(box(.04, .14, .06), metalD()); mag.position.set(0, -.1, .06); mag.rotation.x = .2; g.add(mag);
    const stock = mesh(box(.045, .1, .22), m); stock.position.set(0, -.02, -len * .36); g.add(stock);
    const sc = mesh(cyl(.025, .025, .14, 8), metalD()); sc.rotation.x = PI / 2; sc.position.set(0, .07, .02); g.add(sc);
    const mz = new THREE.Object3D(); mz.position.set(0, 0, len * .72); g.add(mz); g.userData.muzzle = mz;
    return g;
  }
  function launcher() {
    const g = new THREE.Group();
    const m = mat('launch', { color: '#2b3a2b', roughness: .55, metalness: .3 });
    const t = mesh(cyl(.06, .06, .55, 12), m); t.rotation.x = PI / 2; t.position.z = .18; g.add(t);
    const dr = mesh(cyl(.1, .1, .14, 12), metalD()); dr.rotation.x = PI / 2; dr.position.z = -.02; g.add(dr);
    const st = mesh(box(.05, .1, .25), m); st.position.set(0, -.03, -.22); g.add(st);
    const mz = new THREE.Object3D(); mz.position.set(0, 0, .48); g.add(mz); g.userData.muzzle = mz;
    return g;
  }
  function baton() {
    const g = new THREE.Group();
    const b = mesh(hang(.018, .022, .6, 8), mat('baton', { color: '#111', roughness: .5 })); b.rotation.x = -PI / 2 + .3; g.add(b);
    return g;
  }
  function shield() {
    const g = new THREE.Group();
    const s = mesh(box(.55, .9, .02), mat('shield', { color: '#c7dcf2', transparent: true, opacity: .38, roughness: .05, metalness: .2, depthWrite: false }), false);
    g.add(s);
    const fr = mat('shf', { color: '#1a1a1a' });
    for (const y of [-.45, .45]) { const e = mesh(box(.56, .03, .03), fr); e.position.y = y; g.add(e); }
    const t = mesh(geo('shtxt', () => new THREE.PlaneGeometry(.45, .11)), mat('shtxt', { map: TEX.tex(TEX.text('POLIZEI', { color: '#fff' })), transparent: true }), false);
    t.position.set(0, .2, .012); g.add(t);
    return g;
  }

  // ---------- Polizeieinheiten ----------
  function police(kind) {
    const skin = SKIN[(Math.random() * 6) | 0];
    let h;
    if (kind === 'streife') {
      h = human({ skin, shirt: '#22314f', pants: '#1a243a', shoes: '#0b0b0b', head: 'police', vest: 'police', hairColor: HAIR[(Math.random() * 6) | 0] });
      const g = pistol(); h.p.handR.add(g); h.muzzle = g.userData.muzzle; h.aimMode = 'aim';
      const hol = mesh(box(.06, .12, .08), mat('hol', { color: '#111' })); hol.position.set(-.19, -.05, 0); h.p.hips.add(hol);
    } else if (kind === 'bereitschaft') {
      h = human({ skin, shirt: '#15203a', pants: '#121a2c', shoes: '#050505', head: 'helmet', vest: 'riot', bulk: 1.15, gloves: '#0b0b0b' });
      const b = baton(); h.p.handR.add(b); h.baton = b;
      const s = shield(); s.position.set(.12, .25, .42); s.rotation.y = -.15; h.p.torso.add(s); h.aimMode = 'swing';
      for (const side of [1, -1]) { const sg = mesh(cyl(.075, .07, .3, 10), mat('shin', { color: '#0d1320', roughness: .4 })); sg.position.set(0, -.2, .03); h.p[side > 0 ? 'shinL' : 'shinR'].add(sg); }
    } else if (kind === 'sek') {
      h = human({ skin, shirt: '#2a2d2b', pants: '#262927', shoes: '#111', head: 'sekhelmet', mask: 'balaclava', vest: 'sek', bulk: 1.08, gloves: '#151515' });
      const r = rifle(); r.position.set(-.13, .48, .28); h.p.torso.add(r); h.muzzle = r.userData.muzzle; h.aimMode = 'rifle';
      const gogg = mesh(box(.16, .045, .04), mat('gog', { color: '#0a0a0a', roughness: .1, metalness: .6 })); gogg.position.set(0, .14, .1); h.p.head.add(gogg);
    } else if (kind === 'gas') {
      h = human({ skin, shirt: '#15203a', pants: '#121a2c', shoes: '#050505', head: 'helmet', mask: 'gasmask', vest: 'gas', bulk: 1.1, gloves: '#0b0b0b' });
      const l = launcher(); l.position.set(-.12, .44, .25); h.p.torso.add(l); h.muzzle = l.userData.muzzle; h.aimMode = 'launcher'; h.launcher = l;
      const bag = mesh(box(.22, .26, .12), cloth('#2b3a2b')); bag.position.set(0, .35, -.2); h.p.torso.add(bag);
    }
    h.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return h;
  }

  function lightsBar(w) {
    const g = new THREE.Group();
    const bm = mat('lbar', { color: '#333', roughness: .4 });
    g.add(mesh(box(w, .06, .18), bm));
    const L = [];
    for (const sx of [-1, 1]) {
      const m = new THREE.MeshStandardMaterial({ color: '#1b4fff', emissive: '#0a2bff', emissiveIntensity: .2, transparent: true, opacity: .9, roughness: .2 });
      const l = mesh(box(w * .38, .09, .16), m, false); l.position.set(sx * w * .27, .06, 0); g.add(l); L.push(m);
    }
    g.userData.lights = L;
    return g;
  }

  function waterCannon() {
    const g = new THREE.Group();
    const silver = mat('wsil', { color: '#d8dde2', roughness: .35, metalness: .55 });
    const blue = mat('wblue', { color: '#1a49a8', roughness: .4, metalness: .3 });
    const dark = mat('wdark', { color: '#1c1f22', roughness: .6 });
    const glass = mat('wglass', { color: '#1b2633', roughness: .05, metalness: .8 });
    const chassis = mesh(box(2.3, .4, 5.4), dark); chassis.position.y = .75; g.add(chassis);
    const cab = mesh(box(2.3, 1.55, 1.6), silver); cab.position.set(0, 1.65, 1.85); g.add(cab);
    const ws = mesh(box(2.1, .7, .05), glass); ws.position.set(0, 1.95, 2.66); ws.rotation.x = -.15; g.add(ws);
    for (const sx of [-1, 1]) { const sw = mesh(box(.05, .6, .9), glass); sw.position.set(sx * 1.16, 1.95, 1.95); g.add(sw); }
    const tank = mesh(box(2.4, 1.9, 3.6), silver); tank.position.set(0, 1.9, -.85); g.add(tank);
    const strip = mesh(box(2.42, .35, 5.3), blue); strip.position.set(0, 1.35, .05); g.add(strip);
    for (const sx of [-1, 1]) {
      const t = mesh(geo('wtxt', () => new THREE.PlaneGeometry(2.4, .5)), mat('wtxtm', { map: TEX.tex(TEX.text('POLIZEI', { w: 512, h: 96, color: '#fff' })), transparent: true }), false);
      t.position.set(sx * 1.215, 2.2, -.85); t.rotation.y = sx * PI / 2; g.add(t);
    }
    const grill = mesh(box(2.0, .5, .05), dark); grill.position.set(0, 1.1, 2.66); g.add(grill);
    for (const sx of [-1, 1]) { const hl = mesh(box(.35, .18, .04), mat('hl', { color: '#fff', emissive: '#fff7d0', emissiveIntensity: .8 }), false); hl.position.set(sx * .8, 1.1, 2.69); g.add(hl); }
    const wg = cyl(.5, .5, .4, 18), wm = mat('tire', { color: '#151515', roughness: .9 }), rim = mat('rim', { color: '#888', metalness: .7, roughness: .3 });
    for (const z of [1.8, -.6, -1.9]) for (const sx of [-1, 1]) {
      const w = mesh(wg, wm); w.rotation.z = PI / 2; w.position.set(sx * 1.05, .5, z); g.add(w);
      const r = mesh(cyl(.28, .28, .42, 12), rim); r.rotation.z = PI / 2; r.position.copy(w.position); g.add(r);
    }
    const lb = lightsBar(1.6); lb.position.set(0, 2.47, 1.85); g.add(lb); g.userData.lights = lb.userData.lights;
    // Werfer-Turm
    const tur = new THREE.Group(); tur.position.set(0, 2.85, -.2); g.add(tur);
    tur.add(mesh(cyl(.45, .55, .35, 16), silver));
    const pit = new THREE.Group(); pit.position.y = .25; tur.add(pit);
    const noz = mesh(cyl(.07, .12, 1.4, 12), dark); noz.rotation.x = PI / 2; noz.position.z = .7; pit.add(noz);
    pit.add(mesh(sph(.22, 12, 8), dark));
    const mz = new THREE.Object3D(); mz.position.z = 1.45; pit.add(mz);
    g.userData.turret = tur; g.userData.pitch = pit; g.userData.muzzle = mz;
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.scale.setScalar(.72);
    return g;
  }

  function helicopter() {
    const g = new THREE.Group();
    const body = mat('hbody', { color: '#e8ecf0', roughness: .3, metalness: .4 });
    const blue = mat('hblue', { color: '#1a49a8', roughness: .3, metalness: .4 });
    const glass = mat('hglass', { color: '#18222e', roughness: .05, metalness: .9 });
    const dark = mat('hdark', { color: '#222', roughness: .5 });
    const b = mesh(sph(1, 18, 14), body); b.scale.set(.85, .8, 1.5); g.add(b);
    const bb = mesh(sph(1, 18, 14), blue); bb.scale.set(.87, .25, 1.52); bb.position.y = -.25; g.add(bb);
    const cock = mesh(geo('hcock', () => new THREE.SphereGeometry(.8, 16, 12, -PI * .5, PI, 0, PI * .6)), glass); cock.position.set(0, .15, .65); cock.scale.set(.95, .9, 1.1); g.add(cock);
    const tail = mesh(cyl(.12, .32, 3, 10), body); tail.rotation.x = PI / 2; tail.position.set(0, .2, -2.6); g.add(tail);
    const fin = mesh(box(.08, .9, .6), blue); fin.position.set(0, .55, -3.9); g.add(fin);
    const tr = new THREE.Group(); tr.position.set(.12, .55, -3.95); g.add(tr);
    for (let i = 0; i < 2; i++) { const bl = mesh(box(.03, .9, .1), dark); bl.rotation.x = i * PI / 2; tr.add(bl); }
    const mast = mesh(cyl(.1, .14, .4, 10), dark); mast.position.y = .95; g.add(mast);
    const rot = new THREE.Group(); rot.position.y = 1.15; g.add(rot);
    for (let i = 0; i < 4; i++) { const bl = mesh(box(.22, .03, 4.2), dark); bl.rotation.y = i * PI / 4 * 2 + PI / 4; bl.position.y = 0; rot.add(bl); }
    const disc = new THREE.Mesh(geo('rdisc', () => new THREE.CircleGeometry(4.2, 32)), new THREE.MeshBasicMaterial({ color: '#333', transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide }));
    disc.rotation.x = -PI / 2; rot.add(disc);
    for (const sx of [-1, 1]) {
      const sk = mesh(cyl(.05, .05, 2.4, 8), dark); sk.rotation.x = PI / 2; sk.position.set(sx * .7, -1.05, 0); g.add(sk);
      for (const z of [-.5, .5]) { const st = mesh(cyl(.04, .04, .4, 6), dark); st.position.set(sx * .6, -.85, z); st.rotation.z = sx * .4; g.add(st); }
      const t = mesh(geo('htxt', () => new THREE.PlaneGeometry(1.6, .32)), mat('htxtm', { map: TEX.tex(TEX.text('POLIZEI', { w: 512, h: 96, color: '#fff' })), transparent: true }), false);
      t.position.set(sx * .88, -.25, -.1); t.rotation.y = sx * PI / 2; g.add(t);
    }
    const spot = mesh(cyl(.15, .12, .2, 10), dark); spot.position.set(0, -.75, 1.05); g.add(spot);
    const mz = new THREE.Object3D(); mz.position.set(.6, -.4, 1.2); g.add(mz);
    const beacon = new THREE.MeshStandardMaterial({ color: '#ff2020', emissive: '#ff0000', emissiveIntensity: 1 });
    const bc = mesh(sph(.08, 8, 6), beacon, false); bc.position.set(0, -.8, -.3); g.add(bc);
    g.userData = { rotor: rot, tailRotor: tr, muzzle: mz, beacon, spot };
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.scale.setScalar(.8);
    return g;
  }

  // ---------- Hooligans ----------
  const JACKETS = ['#2b2b2b', '#1f2a1f', '#3b3b45', '#4a3a28', '#101318', '#5a1a1a', '#2c3a52', '#6b6b6b', '#1a1a1a', '#3d2f4f'];
  const PANTS = ['#2b3b5c', '#1e2a44', '#3a4a6a', '#262626', '#4a4a4a', '#5a5048'];
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function hooligan(type, club) {
    const skin = pick(SKIN);
    const hairColor = pick(HAIR);
    const o = { skin, hairColor, shirt: pick(JACKETS), pants: pick(PANTS), pantsKind: Math.random() < .7 ? 'denim' : 'fabric', shoes: pick(['#111', '#eee', '#333', '#7a1a1a']), scarf: Math.random() < .75 ? club : null };
    o.head = pick(['hair', 'short', 'cap', 'beanie', 'hood', 'short']);
    o.hatColor = pick([club[0], '#222', '#333', club[1]]);
    if (Math.random() < .3) o.mask = 'scarfmask';
    if (type === 'ultra') { o.shirt = club[0]; o.head = pick(['short', 'cap', 'hair']); o.hatColor = club[1]; o.shortSleeves = Math.random() < .5; }
    if (type === 'brute') { o.bulk = 1.35; o.scale = 1.12; o.head = 'short'; o.shirt = pick(['#151515', '#2a2a2a', '#3a2a1a']); o.shirtKind = 'leather'; o.mask = Math.random() < .5 ? 'balaclava' : undefined; }
    if (type === 'pyro') { o.mask = 'balaclava'; o.head = 'hood'; o.shirt = '#111'; }
    if (type === 'block') { o.mask = 'balaclava'; o.head = 'hood'; o.shirt = '#0d0d0d'; o.pants = '#111'; o.bulk = 1.1; }
    if (type === 'boss') { o.bulk = 1.4; o.scale = 1.3; o.shirt = '#8a1010'; o.shirtKind = 'leather'; o.head = 'short'; o.jacketLong = true; o.scarf = club; o.mask = undefined; }
    const h = human(o);
    if (type === 'ultra' && Math.random() < .55) {
      const fl = new THREE.Group(); h.p.handL.add(fl); fl.rotation.x = PI;
      const pole = mesh(cyl(.015, .015, 1.6, 6), mat('pole', { color: '#cfcfcf', metalness: .6, roughness: .3 })); pole.position.y = .6; fl.add(pole);
      const cloth2 = mesh(geo('flagP', () => { const p = new THREE.PlaneGeometry(.8, .5, 6, 2); p.translate(.4, 0, 0); return p; }), mat('flag' + club, { map: TEX.tex(TEX.flagTex(club[0], club[1], club[2])), side: THREE.DoubleSide, roughness: .9 }));
      cloth2.position.set(0, 1.15, 0); fl.add(cloth2);
      h.flag = fl; h.flagCloth = cloth2;
    }
    if (type === 'pyro') {
      const fl = mesh(cyl(.025, .025, .22, 8), mat('flare', { color: '#d01010', emissive: '#ff3010', emissiveIntensity: .8 })); fl.position.y = -.08; h.p.handR.add(fl);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.tex(TEX.glow('255,80,30')), color: '#ff5a20', blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.scale.setScalar(.7); sp.position.y = -.22; h.p.handR.add(sp); h.flareSprite = sp;
    }
    if (type === 'block') {
      const sh = new THREE.Group();
      const bn = mesh(box(.9, .6, .03), mat('banner' + club, { map: TEX.tex(TEX.text(club[2], { w: 256, h: 128, bg: club[0], color: club[1] })), roughness: .9 }));
      sh.add(bn); sh.position.set(0, .45, .4); h.p.torso.add(sh);
      h.p.armL.userData.fixed = true;
    }
    if (type === 'boss') {
      const mg = new THREE.Group();
      const cone = mesh(geo('mega', () => new THREE.CylinderGeometry(.12, .04, .3, 12, 1, true)), mat('megam', { color: '#e8e8e8', side: THREE.DoubleSide, roughness: .4 }));
      cone.rotation.x = -PI / 2; cone.position.z = .15; mg.add(cone); mg.rotation.x = PI / 2; mg.position.y = -.05; h.p.handL.add(mg);
      const chain = mesh(geo('chain', () => new THREE.TorusGeometry(.11, .012, 6, 18)), mat('gold', { color: '#d9b44a', metalness: 1, roughness: .25 })); chain.rotation.x = PI / 2.3; chain.position.set(0, .52, .05); h.p.torso.add(chain);
    }
    h.root.traverse(m => { if (m.isMesh) m.castShadow = true; });
    return h;
  }

  // ---------- Umgebung ----------
  function building(w, d, hgt, style, seed, night) {
    const g = new THREE.Group();
    const ft = TEX.facade(style, seed, night);
    const t1 = TEX.tex(ft, Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(hgt / 8)));
    const t2 = TEX.tex(ft, Math.max(1, Math.round(d / 4)), Math.max(1, Math.round(hgt / 8)));
    const mW = new THREE.MeshStandardMaterial({ map: t1, roughness: .85 });
    const mD = new THREE.MeshStandardMaterial({ map: t2, roughness: .85 });
    if (night && ft.lit) { const e1 = TEX.tex(ft.lit, t1.repeat.x, t1.repeat.y), e2 = TEX.tex(ft.lit, t2.repeat.x, t2.repeat.y); for (const [m, e] of [[mW, e1], [mD, e2]]) { m.emissive = new THREE.Color('#ffffff'); m.emissiveMap = e; m.emissiveIntensity = 1.1; } }
    const top = mat('rooftop', { color: '#4a4a4c', roughness: .9 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), [mD, mD, top, top, mW, mW]);
    b.position.y = hgt / 2; b.castShadow = true; b.receiveShadow = true; g.add(b);
    if (style === 'old') {
      const rt = TEX.tex(TEX.roof(seed), w / 2, 2);
      const r = new THREE.Mesh(geo('prism', () => new THREE.CylinderGeometry(1, 1, 1, 3)), new THREE.MeshStandardMaterial({ map: rt, roughness: .8 }));
      r.rotation.z = PI / 2; r.rotation.y = 0; r.scale.set(d * .38, w, d * .58); r.rotation.order = 'ZYX';
      r.position.y = hgt + d * .18; r.castShadow = true; g.add(r);
    } else {
      const ledge = mesh(box(w + .3, .3, d + .3), mat('ledge', { color: '#6a6c70', roughness: .7 })); ledge.position.y = hgt; g.add(ledge);
      if (seed % 3 === 0) { const ac = mesh(box(1.4, .8, 1), mat('ac', { color: '#9aa', metalness: .5, roughness: .4 })); ac.position.set(w * .2, hgt + .5, 0); g.add(ac); }
    }
    return g;
  }
  function tree(s = 1) {
    const g = new THREE.Group();
    const tr = mesh(cyl(.12 * s, .2 * s, 2.4 * s, 8), mat('bark', { color: '#4a3524', roughness: 1 })); tr.position.y = 1.2 * s; g.add(tr);
    const cols = ['#2f5a24', '#3b6b2a', '#4a7a30', '#2a4d22'];
    for (let i = 0; i < 6; i++) {
      const r = (.9 + Math.random() * .7) * s;
      const l = mesh(geo('leaf', () => new THREE.IcosahedronGeometry(1, 1)), mat('leaf' + i % 4, { color: cols[i % 4], roughness: .9, flatShading: true }));
      l.scale.setScalar(r); l.position.set((Math.random() - .5) * 1.6 * s, (2.6 + Math.random() * 1.4) * s, (Math.random() - .5) * 1.6 * s); g.add(l);
    }
    return g;
  }
  function lamp(night) {
    const g = new THREE.Group();
    const m = mat('lampP', { color: '#3a3f44', metalness: .6, roughness: .4 });
    const p = mesh(cyl(.07, .1, 5, 8), m); p.position.y = 2.5; g.add(p);
    const a = mesh(box(.08, .08, 1.2), m); a.position.set(0, 4.95, .55); g.add(a);
    const hd = mesh(box(.35, .12, .6), m); hd.position.set(0, 4.9, 1.1); g.add(hd);
    const bm = new THREE.MeshStandardMaterial({ color: '#fff', emissive: night ? '#ffd9a0' : '#444', emissiveIntensity: night ? 2 : .2 });
    const bl = mesh(box(.28, .03, .5), bm, false); bl.position.set(0, 4.83, 1.1); g.add(bl);
    if (night) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.tex(TEX.glow('255,210,150')), blending: THREE.AdditiveBlending, depthWrite: false, opacity: .8 }));
      sp.scale.setScalar(2.4); sp.position.set(0, 4.75, 1.1); g.add(sp);
    }
    g.userData.bulb = new THREE.Vector3(0, 4.7, 1.1);
    return g;
  }
  const CARCOL = ['#b8bcc2', '#1f2a3a', '#7a0e12', '#f2f2f2', '#222', '#2f4f6f', '#5a5f3a', '#c7a33a'];
  function car(col) {
    const g = new THREE.Group();
    const cc = col || pick(CARCOL); const pm = mat('car' + cc, { color: cc, roughness: .25, metalness: .6 });
    const glass = mat('cglass', { color: '#111820', roughness: .05, metalness: .9 });
    const b = mesh(box(1.8, .6, 4.2), pm); b.position.y = .6; g.add(b);
    const c = mesh(box(1.6, .55, 2.2), glass); c.position.set(0, 1.15, -.2); g.add(c);
    const rf = mesh(box(1.62, .06, 2), pm); rf.position.set(0, 1.44, -.25); g.add(rf);
    const wm = mat('tire', { color: '#151515', roughness: .9 });
    for (const z of [1.35, -1.35]) for (const sx of [-1, 1]) { const w = mesh(cyl(.34, .34, .25, 14), wm); w.rotation.z = PI / 2; w.position.set(sx * .85, .34, z); g.add(w); }
    for (const sx of [-1, 1]) { const hl = mesh(box(.3, .12, .05), mat('hl2', { color: '#fff', emissive: '#ddd', emissiveIntensity: .3 }), false); hl.position.set(sx * .6, .7, 2.11); g.add(hl); const tl = mesh(box(.3, .12, .05), mat('tl', { color: '#a00', emissive: '#600' }), false); tl.position.set(sx * .6, .7, -2.11); g.add(tl); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  function policeCar() {
    const g = car('#e9edf1');
    const blue = mat('pcblue', { color: '#1a49a8', roughness: .3, metalness: .5 });
    for (const sx of [-1, 1]) { const s = mesh(box(.02, .22, 4.1), blue); s.position.set(sx * .91, .6, 0); g.add(s); }
    const lb = lightsBar(1.1); lb.position.set(0, 1.5, -.2); g.add(lb); g.userData.lights = lb.userData.lights;
    return g;
  }
  function bus(club) {
    const g = new THREE.Group();
    const m = mat('bus' + club[0], { color: club[0], roughness: .35, metalness: .4 });
    const glass = mat('cglass', { color: '#111820', roughness: .05, metalness: .9 });
    const b = mesh(box(2.5, 2.8, 11), m); b.position.y = 1.8; g.add(b);
    for (const sx of [-1, 1]) { const w = mesh(box(.04, .9, 9.5), glass); w.position.set(sx * 1.26, 2.4, -.2); g.add(w); }
    const f = mesh(box(2.3, 1.2, .05), glass); f.position.set(0, 2.4, 5.51); g.add(f);
    const t = mesh(geo('btxt', () => new THREE.PlaneGeometry(4, .6)), mat('bt' + club[2], { map: TEX.tex(TEX.text('FANBUS ' + club[2], { w: 512, h: 80, color: club[1] })), transparent: true }), false);
    t.position.set(1.27, 1.35, 0); t.rotation.y = PI / 2; g.add(t);
    const wm = mat('tire', { color: '#151515', roughness: .9 });
    for (const z of [3.5, -3.5]) for (const sx of [-1, 1]) { const w = mesh(cyl(.5, .5, .3, 14), wm); w.rotation.z = PI / 2; w.position.set(sx * 1.15, .5, z); g.add(w); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  function fence(len) {
    const g = new THREE.Group();
    const m = mat('fence', { color: '#9aa0a6', metalness: .8, roughness: .35 });
    const n = Math.max(1, Math.round(len / 2.2));
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 2.2;
      const f = new THREE.Group(); f.position.x = x;
      for (const y of [.12, 1.05]) { const r = mesh(cyl(.02, .02, 2.1, 6), m); r.rotation.z = PI / 2; r.position.y = y; f.add(r); }
      for (let k = 0; k < 9; k++) { const v = mesh(cyl(.01, .01, .93, 4), m, false); v.position.set(-1 + k * .25, .58, 0); f.add(v); }
      for (const sx of [-1, 1]) { const ft = mesh(box(.06, .06, .6), m); ft.position.set(sx * 1.02, .03, 0); f.add(ft); }
      g.add(f);
    }
    return g;
  }
  function bench() {
    const g = new THREE.Group();
    const wd = mat('wood', { color: '#7a5434', roughness: .8 }), ir = mat('iron', { color: '#2a2a2a', metalness: .6, roughness: .5 });
    for (let i = 0; i < 3; i++) { const s = mesh(box(1.8, .05, .12), wd); s.position.set(0, .45, -.15 + i * .14); g.add(s); }
    const bk = mesh(box(1.8, .3, .05), wd); bk.position.set(0, .75, -.25); g.add(bk);
    for (const sx of [-1, 1]) { const l = mesh(box(.06, .45, .45), ir); l.position.set(sx * .8, .22, -.05); g.add(l); }
    return g;
  }
  function bin() {
    const g = new THREE.Group();
    const b = mesh(cyl(.25, .22, .8, 12), mat('bin', { color: '#c45a12', roughness: .5 })); b.position.y = .4; g.add(b);
    return g;
  }
  function stadium(club, night) {
    const g = new THREE.Group();
    const R = 16, H = 9;
    const wallT = TEX.tex(TEX.facade('new', 3, night), 10, 1);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R + .6, H, 48, 1, true), new THREE.MeshStandardMaterial({ map: wallT, color: '#cfd4da', roughness: .7, side: THREE.DoubleSide }));
    if (night) { const wf = TEX.facade('new', 3, night); if (wf.lit) { wall.material.emissive = new THREE.Color('#ffffff'); wall.material.emissiveMap = TEX.tex(wf.lit, 10, 1); wall.material.emissiveIntensity = 1; } }
    wall.position.y = H / 2; wall.castShadow = true; wall.receiveShadow = true; g.add(wall);
    const band = mesh(new THREE.CylinderGeometry(R + .05, R + .05, 1.2, 48, 1, true), mat('stband' + club[0], { color: club[0], roughness: .5 })); band.position.y = H - 1.5; g.add(band);
    const seatT = TEX.tex(TEX.seats(club[0], club[1]), 12, 3);
    const stands = new THREE.Mesh(new THREE.CylinderGeometry(R - .5, R - 9, H - 1, 48, 1, true), new THREE.MeshStandardMaterial({ map: seatT, roughness: .9, side: THREE.BackSide }));
    stands.position.y = H / 2 - .2; g.add(stands);
    const pitch = new THREE.Mesh(new THREE.CircleGeometry(R - 8.5, 40), new THREE.MeshStandardMaterial({ map: TEX.tex(TEX.grass(9), 6, 6), roughness: .9 }));
    pitch.rotation.x = -PI / 2; pitch.position.y = .3; pitch.receiveShadow = true; g.add(pitch);
    const roof = new THREE.Mesh(new THREE.RingGeometry(R - 5, R + 1.2, 48, 1), new THREE.MeshStandardMaterial({ color: '#e8ecef', roughness: .4, metalness: .3, side: THREE.DoubleSide, transparent: true, opacity: .92 }));
    roof.rotation.x = -PI / 2; roof.position.y = H + .4; roof.castShadow = true; g.add(roof);
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2 + PI / 4;
      const mast = new THREE.Group(); mast.position.set(Math.cos(a) * (R + 2.5), 0, Math.sin(a) * (R + 2.5)); g.add(mast);
      const p = mesh(cyl(.25, .45, 22, 8), mat('mast', { color: '#8a9096', metalness: .7, roughness: .4 })); p.position.y = 11; mast.add(p);
      const pan = mesh(box(3.2, 2, .4), mat('mpan', { color: '#333' })); pan.position.y = 22.5; pan.lookAt(0, 0, 0); mast.add(pan);
      const lm = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#f4f8ff', emissiveIntensity: night ? 3 : .4 });
      const lp = mesh(box(3, 1.8, .1), lm, false); lp.position.set(0, 22.5, 0); lp.lookAt(-mast.position.x, 0, -mast.position.z); lp.translateZ(.22); mast.add(lp);
      if (night) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.tex(TEX.glow('230,240,255')), blending: THREE.AdditiveBlending, depthWrite: false })); sp.scale.setScalar(9); sp.position.set(0, 22.5, 0); mast.add(sp); }
    }
    const sign = mesh(new THREE.PlaneGeometry(10, 1.6), mat('stsign' + club[2], { map: TEX.tex(TEX.text(club[3] || 'ARENA', { w: 1024, h: 160, color: '#fff', bg: club[0] })), roughness: .5 }), false);
    g.userData.sign = sign; g.add(sign);
    return g;
  }
  function goalBuilding(name, night) {
    const g = new THREE.Group();
    const b = building(18, 10, 12, 'old', 7, night); g.add(b);
    const tw = building(4, 4, 20, 'old', 8, night); tw.position.set(0, 0, -2); g.add(tw);
    const clock = mesh(cyl(1.2, 1.2, .2, 24), mat('clock', { color: '#f4f0e6', emissive: night ? '#fff2c0' : '#000', emissiveIntensity: .6 })); clock.rotation.x = PI / 2; clock.position.set(0, 16, .05); g.add(clock);
    const sign = mesh(new THREE.PlaneGeometry(12, 1.4), mat('gsign' + name, { map: TEX.tex(TEX.text(name, { w: 1024, h: 128, color: '#fff', bg: '#173a73' })) }), false);
    sign.position.set(0, 8, 5.06); g.add(sign);
    return g;
  }
  function crowdBarrier() { return fence(4.4); }
  function cone() {
    const g = new THREE.Group();
    const c = mesh(geo('tcone', () => new THREE.ConeGeometry(.2, .6, 12)), mat('tcone', { color: '#ff5a10', roughness: .5 })); c.position.y = .3; g.add(c);
    const s = mesh(cyl(.13, .155, .08, 12), mat('tcw', { color: '#fff', roughness: .3 })); s.position.y = .3; g.add(s);
    return g;
  }

  // Basisplatte unter einer Einheit
  function pad() {
    const g = new THREE.Group();
    const p = new THREE.Mesh(geo('padg', () => new THREE.CylinderGeometry(.95, 1.05, .12, 24)), mat('padm', { color: '#2d3440', roughness: .6, metalness: .2 }));
    p.position.y = .06; p.receiveShadow = true; g.add(p);
    const r = new THREE.Mesh(geo('padr', () => new THREE.TorusGeometry(.98, .035, 6, 32)), mat('padring', { color: '#e8c52a', emissive: '#3a2a00', roughness: .4 }));
    r.rotation.x = -PI / 2; r.position.y = .12; g.add(r);
    g.userData.ring = r;
    return g;
  }

  function bakeable(m) {
    if (m.transparent || (m.metalness || 0) >= .5) return false;
    if (m.emissive && m.emissive.getHex() > 0) return false;
    if (m.map && m.map !== fabricT && m.map !== denimT) return false;
    return true;
  }
  return { bakeable, human, animate, police, waterCannon, helicopter, hooligan, building, tree, lamp, car, policeCar, bus, fence, bench, bin, stadium, goalBuilding, cone, pad, mat, SKIN };
})();
