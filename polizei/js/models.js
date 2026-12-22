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
  // Anatomische Körperformen per Drehprofil (Lathe): [Radius, Höhe]
  function lathe(key, pts, zs = 1, seg = 20, caps = false) {
    return geo('L' + key + zs + caps, () => {
      let a = pts.slice().sort((p, q) => p[1] - q[1]);
      if (caps) {
        // runde Enden (Gelenke) statt flacher Deckel: keine Lücken, kein Flimmern
        const [r0, y0] = a[0], [r1, y1] = a[a.length - 1], lo = [], hi = [];
        for (const t of [.95, .8, .6, .35]) { lo.push([r0 * Math.sin(t * PI / 2), y0 - r0 * .85 * Math.cos(t * PI / 2)]); hi.push([r1 * Math.sin(t * PI / 2), y1 + r1 * .85 * Math.cos(t * PI / 2)]); }
        a = [...lo.reverse(), ...a, ...hi];
      }
      const v = [new THREE.Vector2(0, a[0][1] - (caps ? a[0][0] * .3 : 0))];
      a.forEach(p => v.push(new THREE.Vector2(p[0], p[1])));
      v.push(new THREE.Vector2(0, a[a.length - 1][1] + (caps ? a[a.length - 1][0] * .3 : 0)));
      const g = new THREE.LatheGeometry(v, seg);
      g.scale(1, 1, zs);
      return g;
    });
  }
  function noseGeo() {
    return geo('noseW', () => {
      const g = new THREE.BoxGeometry(.028, .05, .03, 2, 3, 2), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const t = (y + .025) / .05; // 0 unten, 1 oben (Nasenwurzel)
        x *= 1 - .6 * t; if (z > 0) z = z * (1 - .55 * t) + .006 * (1 - t); else z *= .5;
        if (y < -.02 && z > 0) z -= .004;
        p.setXYZ(i, x, y, z);
      }
      g.computeVertexNormals(); return g;
    });
  }
  const sc2 = (pts, b) => pts.map(([r, y]) => [r * b, y]);
  // Kopfform: Hinterkopf, schmaler Kiefer, flaches Gesicht, Kinn
  function deformHead(g, r) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ny = y / r;
      let sx = .8, sz = 1;
      if (ny < 0) { const k = Math.min(1, -ny); sx *= 1 - .3 * k * k; sz *= 1 - .1 * k; }
      if (z < 0 && ny > -.2) sz *= 1.05;
      x *= sx; z *= sz; y *= 1.12;
      const f = r * .6;
      if (z > f) z = f + (z - f) * .55;
      if (ny < -.45 && z > 0) z += r * .1 * (-ny - .45);
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
  }
  const HR = .104;
  const headG = (key, r, a, b, c, d, rx = 0) => geo('hd' + key, () => { const g = new THREE.SphereGeometry(r, 28, 20, a, b, c, d); if (rx) g.rotateX(rx); return deformHead(g, r); });
  const faceMats = {};
  function faceMat(skin, brow, beard, eye, kind) {
    const k = [skin, brow, beard, eye, kind].join('|');
    if (faceMats[k]) return faceMats[k];
    return faceMats[k] = new THREE.MeshStandardMaterial({ map: TEX.tex(TEX.face(skin, brow, beard, eye, kind), 1, 1), roughness: kind === 'bala' ? .95 : .55 });
  }

  function human(o) {
    const sc = o.scale || 1, b = o.bulk || 1;
    const skin = skinM(o.skin || SKIN[0]);
    const top = cloth(o.shirt || '#335', o.shirtKind);
    const pants = cloth(o.pants || '#223', o.pantsKind || 'fabric');
    const dark = c => cloth(TEX.shade(c, -22).replace(/rgb\((\d+),(\d+),(\d+)\)/, (m, r, g, bb) => '#' + [r, g, bb].map(v => (+v).toString(16).padStart(2, '0')).join('')));
    const shoeM = mat('shoe' + (o.shoes || '#111'), { color: o.shoes || '#111', roughness: .55 });
    const soleM = mat('sole' + (o.boots ? 'b' : 'w'), { color: o.boots ? '#151515' : '#e9e6df', roughness: .7 });
    const glove = o.gloves ? mat('glove' + o.gloves, { color: o.gloves, roughness: .6 }) : skin;
    const hairM = cloth(o.hairColor || '#222');
    const root = new THREE.Group();
    const p = {};
    const add = (par, g, m, x = 0, y = 0, z = 0, sh = true) => { const q = mesh(g, m, sh); q.position.set(x, y, z); par.add(q); return q; };

    // Becken
    const hips = p.hips = new THREE.Group(); hips.position.y = .95; root.add(hips);
    add(hips, lathe('pel' + b, sc2([[.1, -.1], [.15, -.055], [.158, 0], [.152, .08], [.14, .13]], b), .66), pants);
    // Gürtel
    add(hips, lathe('belt' + b, sc2([[.143, .045], [.147, .065], [.147, .085], [.143, .1]], b), .67), mat('belt', { color: '#1a1714', roughness: .5 }));
    if (!o.vest) add(hips, box(.04, .03, .01), mat('buckle', { color: '#9a9a9a', metalness: .3, roughness: .4 }), 0, .072, .1 * b);

    // Oberkörper
    const torso = p.torso = new THREE.Group(); hips.add(torso);
    const tp = [[.142, .04], [.137, .13], [.142, .2], [.16, .3], [.175, .4], [.177, .46], [.168, .51], [.13, .565], [.075, .6], [.06, .615]];
    add(torso, lathe('torso' + b, sc2(tp, b), .62), top);
    p.chest = torso.children[0];
    if (o.jacketLong) add(torso, lathe('coat' + b, sc2([[.18, -.25], [.172, -.1], [.158, .04], [.15, .1]], b), .68), top);
    // Saum der Jacke
    add(torso, lathe('hem' + b, sc2([[.148, .02], [.157, .03], [.157, .058], [.146, .068]], b), .66), dark(o.shirt || '#335'));
    // Hals & Kragen
    add(torso, lathe('neck', [[.052, .55], [.047, .62], [.049, .7]], 1, 12), skin);
    const kind = o.top || (o.shirtKind === 'leather' ? 'leather' : o.shortSleeves ? 'tshirt' : 'jacket');
    if (kind === 'jacket' || kind === 'leather') {
      add(torso, lathe('collar' + b, [[.07 * b, .555], [.068 * b, .6], [.062 * b, .625]], .85, 14), top);
      const zip = add(torso, box(.007, .5, .006), mat('zip', { color: '#2a2a2a', metalness: .2, roughness: .4 }), 0, .3, .113 * b, false); zip.rotation.x = -.05;
      if (kind === 'jacket') for (const sx of [-1, 1]) add(torso, box(.075, .045, .008), dark(o.shirt || '#335'), sx * .08 * b, .17, .1 * b, false);
    } else if (kind === 'hoodie') {
      add(torso, box(.2 * b, .1, .01), dark(o.shirt || '#335'), 0, .16, .095 * b, false);
      for (const sx of [-1, 1]) add(torso, cyl(.004, .004, .14, 4), mat('string', { color: '#ddd' }), sx * .03, .5, .11 * b, false);
    } else if (kind === 'tshirt') {
      add(torso, lathe('tneck', [[.058, .57], [.062, .6]], .9, 14), dark(o.shirt || '#335'));
    }

    // Kopf
    const head = p.head = new THREE.Group(); head.position.y = .64; torso.add(head);
    const beard = o.beard != null ? o.beard : (o.mask ? 0 : Math.random() < .45 ? (Math.random() < .5 ? 2 : 1) : 0);
    const fk = o.mask === 'balaclava' ? 'bala' : 'face';
    const face = mesh(headG('skull', HR, 0, PI * 2, 0, PI), faceMat(o.skin || SKIN[0], o.hairColor || '#2a2018', beard, o.eye || '#4a3524', fk));
    face.position.y = .12; head.add(face);
    const headSkin = o.mask === 'balaclava' ? cloth('#141416') : skin;
    // Nase & Ohren (Silhouette)
    if (o.mask !== 'balaclava' && o.mask !== 'gasmask') {
      const nose = add(head, noseGeo(), skin, 0, .108, .083, false); nose.rotation.x = -.12;
    }
    for (const sx of [-1, 1]) { const ear = add(head, sph(.024, 10, 8), headSkin, sx * .081, .122, -.006, false); ear.scale.set(.42, 1, .75); }
    // Haare / Bart
    const hw = o.head === 'hair' ? 'short' : (o.head || 'short');
    if (hw === 'short' || hw === 'buzz' || hw === 'long') {
      const off = hw === 'buzz' ? .004 : hw === 'long' ? .013 : .009;
      const hr = mesh(headG('hair' + hw, HR + off, 0, PI * 2, 0, PI * (hw === 'long' ? .7 : .55), hw === 'long' ? -.68 : -.45), hairM);
      hr.position.set(0, .12, -.003); if (hw !== 'buzz') hr.scale.set(1, 1.03, 1); head.add(hr);
    }
        if (hw === 'police') {
      const cm = mat('pcap', { color: '#1d2a44', roughness: .7 });
      const crown = add(head, lathe('pcrown', [[.112, 0], [.114, .035], [.135, .075], [.128, .086], [.0, .088]], 1, 20), cm, 0, .185, -.01); crown.rotation.x = -.08;
      const band = add(head, cyl(.115, .115, .034, 20), mat('pband', { map: TEX.tex(TEX.checker('#1d2a44', '#e8edf5'), 6, 1), roughness: .6 }), 0, .2, -.008);
      band.rotation.x = -.08;
      const visor = add(head, geo('visor2', () => new THREE.CylinderGeometry(.112, .112, .008, 16, 1, false, -PI / 2, PI)), mat('brim', { color: '#0c0f16', roughness: .25 }), 0, .186, .02);
      visor.scale.set(1, 1, .85); visor.rotation.x = .28;
      add(head, sph(.017, 8, 6), mat('star', { color: '#d6b45a', metalness: .9, roughness: .3 }), 0, .235, .118, false);
    }
    if (hw === 'helmet' || hw === 'sekhelmet') {
      const sek = hw === 'sekhelmet';
      const hcM = mat('helm' + hw, { color: sek ? '#2a2e2a' : '#152238', roughness: .35, metalness: .15 });
      const hm2 = add(head, geo('helm2', () => new THREE.SphereGeometry(.142, 22, 14, 0, PI * 2, 0, PI * .58)), hcM, 0, .125, -.008); hm2.scale.set(.92, 1, 1.05);
      if (!sek) {
        add(head, geo('visor3', () => new THREE.CylinderGeometry(.148, .148, .15, 18, 1, true, -PI * .45, PI * .9)), mat('visor', { color: '#9fc2e6', transparent: true, opacity: .3, roughness: .05, metalness: .3, side: THREE.DoubleSide }), 0, .11, .002, false).scale.set(.92, 1, 1);
        add(head, lathe('nguard', [[.12, -.02], [.13, .05], [.12, .09]], 1, 16), hcM, 0, .04, -.025).scale.set(.95, 1, .9);
      } else {
        for (const sx of [-1, 1]) { const ec = add(head, cyl(.04, .04, .03, 12), hcM, sx * .088, .115, -.005); ec.rotation.z = PI / 2; }
        add(head, box(.03, .015, .05), mat('rail', { color: '#111', metalness: .5 }), 0, .27, .05);
      }
    }
    if (hw === 'hood') {
      const hd = mesh(headG('hood4', HR + .022, PI * .5 + .85, PI * 2 - 1.7, 0, PI * .82, -.2), top);
      hd.position.set(0, .125, -.01); hd.material = mat('hoodside' + (o.shirt || '#335'), { color: o.shirt || '#335', map: fabricT, roughness: .92, side: THREE.DoubleSide }); head.add(hd);
    }
    if (hw === 'beanie' || hw === 'cap') {
      const bc = cloth(o.hatColor || '#222');
      const bn = mesh(headG('beanie2', HR + .014, 0, PI * 2, 0, PI * .5, -.25), bc); bn.position.set(0, .13, -.004); head.add(bn);
      if (hw === 'cap') { const br = add(head, geo('cbrim', () => new THREE.CylinderGeometry(.085, .085, .008, 14, 1, false, -PI / 2, PI)), bc, 0, .2, .07); br.scale.set(1, 1, 1.15); br.rotation.x = .12; }
      else add(head, lathe('bfold', [[.098, -.02], [.1, .02]], .95, 16), bc, 0, .17, -.006).rotation.x = -.25;
    }
    if (o.mask === 'gasmask') {
      const gm = mat('gmask', { color: '#1a1c1e', roughness: .5 });
      const f = add(head, sph(.078, 14, 10), gm, 0, .09, .055); f.scale.set(1, 1.05, .75);
      const fl = add(head, cyl(.034, .03, .06, 12), gm, 0, .05, .115); fl.rotation.x = PI / 2.4;
      for (const sx of [-1, 1]) { const ln = add(head, sph(.027, 10, 8), mat('lens', { color: '#3c5a6e', roughness: .1, metalness: .5 }), sx * .033, .135, .085, false); ln.scale.z = .4; }
    }
    if (o.mask === 'scarfmask') add(head, lathe('smask', [[.083, .0], [.09, .05], [.082, .1]], .95, 16), cloth(o.scarf ? o.scarf[0] : '#222'), 0, .02, .01);

    // Uniform / Schutzausrüstung
    const zf = .62 * b;
    if (o.vest === 'police') {
      const refl = mat('refl', { color: '#d9dee5', roughness: .25, metalness: .6, emissive: '#2a2a2a' });
      for (const y of [.25, .31]) add(torso, lathe('rb' + b + y, sc2([[.164, y], [.166, y + .018]], b), .63), refl, 0, 0, 0, false);
      for (const sx of [-1, 1]) { const ep = add(torso, box(.06, .012, .13), top, sx * .13 * b, .535, 0); ep.rotation.z = sx * -.35; }
      add(torso, box(.045, .07, .03), mat('radio', { color: '#111', roughness: .4 }), .08 * b, .42, .105 * b);
      add(torso, cyl(.004, .004, .08, 4), mat('radio', { color: '#111' }), .095 * b, .49, .105 * b, false);
      add(torso, box(.05, .015, .004), mat('ntag', { color: '#c9d3e2', metalness: .4 }), -.08 * b, .43, .109 * b, false);
    }
    if (o.vest === 'riot' || o.vest === 'gas') {
      const am = mat('armor', { color: '#0e1524', roughness: .42, metalness: .1 });
      add(torso, lathe('chplate' + b, sc2([[.15, .18], [.178, .3], [.188, .42], [.175, .5], [.14, .54]], b), .7), am);
      add(hips, lathe('tasset' + b, sc2([[.17, -.04], [.168, .06]], b), .7), am);
    }
    if (o.vest === 'sek') {
      const pc = mat('pcarrier', { color: '#3a3f33', map: fabricT, roughness: .85 });
      add(torso, box(.3 * b, .3, .05), pc, 0, .34, .1 * b);
      add(torso, box(.3 * b, .3, .05), pc, 0, .34, -.1 * b);
      for (const sx of [-1, 0, 1]) add(torso, box(.075, .1, .04), pc, sx * .085 * b, .26, .14 * b);
      for (const sx of [-1, 1]) add(torso, box(.05, .02, .22), pc, sx * .1 * b, .5, 0);
    }
    if (o.vest) {
      const txt = mesh(geo('vtxt', () => new THREE.PlaneGeometry(.3, .075)), mat('vtxt' + o.vest, { map: TEX.tex(TEX.text('POLIZEI', { w: 256, h: 64, color: o.vest === 'sek' ? '#cfd3c8' : '#f2f5fa' })), transparent: true, roughness: .5 }), false);
      txt.position.set(0, .42, -(o.vest === 'sek' ? .128 : o.vest === 'police' ? .112 : .135) * b); txt.rotation.y = PI; torso.add(txt);
      if (o.vest === 'police') { const t2 = txt.clone(); t2.scale.set(.55, .55, 1); t2.position.set(-.02, .355, .112 * b); t2.rotation.y = 0; torso.add(t2); }
    }
    if (o.scarf) {
      const sm = mat('scf' + o.scarf, { map: TEX.tex(TEX.scarf(o.scarf[0], o.scarf[1]), 4, 1), roughness: .95 });
      const tor = add(torso, geo('scarfT2', () => new THREE.TorusGeometry(.068, .026, 8, 18)), sm, 0, .585, .005); tor.rotation.x = PI / 2; tor.scale.set(1.05, .9, 1);
      const end = add(torso, box(.065, .32, .018), sm, .05, .41, .118 * b); end.rotation.z = .08;
    }

    // Arme
    function arm(side) {
      const a = new THREE.Group(); a.rotation.order = 'YXZ';
      a.position.set(side * .178 * b, .5, 0);
      const sleeve = o.shortSleeves ? skin : top;
      add(a, lathe('uarm' + b + !!o.shortSleeves, sc2([[.054, .0], [.055, -.06], [.051, -.15], [.044, -.24], [.04, -.29]], b), .95, 20, true), o.shortSleeves ? skin : top);
      add(a, sph(.06 * b, 18, 12), top, 0, .005, 0).scale.set(1, .9, .92);
      if (o.shortSleeves) add(a, lathe('sleeve' + b, sc2([[.065, .02], [.064, -.08], [.062, -.13]], b), .97), top);
      if (o.vest === 'police') add(a, lathe('arb' + b, sc2([[.054, -.1], [.054, -.085]], b), .96), mat('refl', {}), 0, 0, 0, false);
      if (o.vest === 'riot' || o.vest === 'gas') { const sp = add(a, geo('spad', () => new THREE.SphereGeometry(.075, 14, 10, 0, PI * 2, 0, PI * .55)), mat('armor', {}), 0, .015, 0); sp.scale.set(b, 1.1, b); add(a, lathe('uguard' + b, sc2([[.058, -.06], [.06, -.2]], b), 1), mat('armor', {})); }
      const f = new THREE.Group(); f.position.y = -.29; a.add(f);
      add(f, lathe('farm' + b, sc2([[.041, .0], [.045, -.05], [.039, -.15], [.031, -.23], [.028, -.25]], b), .9, 20, true), o.shortSleeves ? skin : top);
      if (!o.shortSleeves) add(f, lathe('cuff' + b, sc2([[.037, -.195], [.04, -.205], [.038, -.245]], b), .92), dark(o.shirt || '#335'));
      if (o.vest === 'riot' || o.vest === 'gas') add(f, lathe('fguard' + b, sc2([[.052, -.04], [.046, -.2]], b), 1), mat('armor', {}));
      const hnd = new THREE.Group(); hnd.position.y = -.255; f.add(hnd);
      // Hand mit Fingern und Daumen
      add(hnd, box(.07, .08, .03), glove, side * .002, -.042, 0).rotation.z = side * .05;
      for (let i = 0; i < 4; i++) {
        const fg = add(hnd, hang(.0095, .008, i === 0 || i === 3 ? .055 : .065, 5), glove, side * (-.025 + i * .0167) * -1, -.08, .003, false);
        fg.rotation.x = -.35;
      }
      const th = add(hnd, hang(.011, .009, .05, 5), glove, side * -.035, -.03, .015, false); th.rotation.set(-.6, 0, side * -.6);
      torso.add(a);
      return [a, f, hnd];
    }
    [p.armL, p.foreL, p.handL] = arm(1);
    [p.armR, p.foreR, p.handR] = arm(-1);
    // Beine
    function leg(side) {
      const l = new THREE.Group(); l.position.set(side * .088 * b, -.04, 0);
      add(l, lathe('thigh' + b, sc2([[.086, .03], [.087, -.04], [.078, -.18], [.064, -.34], [.054, -.43]], b), .95, 20, true), pants);
      if (o.vest === 'sek') add(l, box(.05, .14, .05), mat('pcarrier', {}), side * -.06, -.12, 0);
      const s = new THREE.Group(); s.position.y = -.44; l.add(s);
      add(s, lathe('shin' + b, sc2([[.053, .0], [.06, -.1], [.052, -.22], [.039, -.36], [.036, -.41]], b), .95, 20, true), pants);
      if (!o.boots) add(s, lathe('hemP' + b, sc2([[.043, -.35], [.05, -.36], [.05, -.415]], b), .95), dark(o.pants || '#223'));
      if (o.vest === 'riot' || o.vest === 'gas' || o.vest === 'sek') { const kp = add(s, sph(.05, 10, 8), mat('armor', { color: '#0e1524' }), 0, -.02, .04); kp.scale.set(1, 1, .7); }
      if (o.vest === 'riot' || o.vest === 'gas') add(s, lathe('sguard', [[.058, -.05], [.064, -.15], [.05, -.34]], .95), mat('armor', {}), 0, 0, .012);
      const ft = new THREE.Group(); ft.position.y = -.42; s.add(ft);
      if (o.boots) add(ft, lathe('boot', [[.042, -.03], [.044, .07]], 1, 12), shoeM);
      const up = add(ft, sph(.052, 14, 10), shoeM, 0, -.022, .045); up.scale.set(.95, .75, 2.2);
      add(ft, box(.1, .025, .265), soleM, 0, -.058, .045);
      add(ft, box(.088, .045, .06), shoeM, 0, -.03, -.05);
      hips.add(l);
      return [l, s, ft];
    }
    [p.legL, p.shinL, p.footL] = leg(1);
    [p.legR, p.shinR, p.footR] = leg(-1);
    root.scale.setScalar(sc);
    const h = { root, p, hipY: .95, face, st: { phase: Math.random() * 6, speed: 0, mode: 'idle', k: 0, recoil: 0, time: Math.random() * 9, arrest: 0, gait: .92 + Math.random() * .16, swing: .85 + Math.random() * .3 } };
    return h;
  }

  // ---------- Animation ----------
  function lerp(a, b, t) { return a + (b - a) * t; }
  function animate(h, dt) {
    const s = h.st, P = h.p;
    s.time += dt;
    const sp = s.speed;
    s.phase += dt * (sp > .05 ? (2.6 + sp * 1.75) * s.gait : 0);
    const w = Math.min(1, sp / 1.4), sw = Math.sin(s.phase), cw = Math.cos(s.phase);
    const run = Math.min(1, Math.max(0, (sp - 2.6) / 1.3));
    const amp = (.38 + .14 * Math.min(sp, 3)) * w;
    // Beine: Schwungbein beugt das Knie, Standbein streckt sich
    const lL = -sw * amp, lR = sw * amp;
    const kL = w * (.08 + (.75 + .7 * run) * Math.max(0, cw) * Math.max(0, cw) + .1 * Math.max(0, -sw));
    const kR = w * (.08 + (.75 + .7 * run) * Math.max(0, -cw) * Math.max(0, -cw) + .1 * Math.max(0, sw));
    P.legL.rotation.set(lL, 0, .02); P.legR.rotation.set(lR, 0, -.02);
    P.shinL.rotation.x = kL; P.shinR.rotation.x = kR;
    // Füße bleiben flach, rollen beim Abdrücken ab
    P.footL.rotation.x = -(lL + kL) * .9 + Math.max(0, lL) * .5 * w - Math.max(0, -lL) * .15 * w;
    P.footR.rotation.x = -(lR + kR) * .9 + Math.max(0, lR) * .5 * w - Math.max(0, -lR) * .15 * w;
    // Becken: Auf und Ab, Kippen, Drehen
    P.hips.position.y = h.hipY - .015 * w - .03 * run + Math.abs(cw) * (.035 + .03 * run) * w;
    P.hips.rotation.set(0, sw * .1 * w, -cw * .045 * w);
    const breathe = Math.sin(s.time * 1.7) * .012;
    P.torso.rotation.set((.04 + .18 * run) * w + breathe * .5, -sw * .16 * w, cw * .04 * w);
    P.head.rotation.set(-(.04 + .14 * run) * w + Math.sin(s.phase * 2) * .02 * w, sw * .1 * w, -cw * .02 * w);
    // Arme pendeln gegengleich
    const aa = (.32 + .18 * Math.min(sp, 3) + .4 * run) * w * s.swing;
    P.armL.rotation.set(sw * aa + breathe, 0, .12 + breathe);
    P.armR.rotation.set(-sw * aa - breathe, 0, -.12 - breathe);
    P.foreL.rotation.x = -.18 - (.22 + .9 * run) * w - Math.max(0, -sw) * .25 * w;
    P.foreR.rotation.x = -.18 - (.22 + .9 * run) * w - Math.max(0, sw) * .25 * w;
    if (w < .1) {
      // Stehen: leichtes Gewichtverlagern
      const ws = Math.sin(s.time * .7 + s.gait * 9);
      P.hips.rotation.z = ws * .025; P.hips.position.x = ws * .015;
      P.shinL.rotation.x = .06 + Math.max(0, ws) * .12; P.legL.rotation.x = -Math.max(0, ws) * .06;
      P.shinR.rotation.x = .06 + Math.max(0, -ws) * .12; P.legR.rotation.x = -Math.max(0, -ws) * .06;
      P.footL.rotation.x = -(P.legL.rotation.x + P.shinL.rotation.x); P.footR.rotation.x = -(P.legR.rotation.x + P.shinR.rotation.x);
      P.torso.rotation.z = -ws * .02;
    } else P.hips.position.x = 0;
    s.recoil = Math.max(0, s.recoil - dt * 6);
    const r = s.recoil;
    switch (s.mode) {
      case 'aim':
        P.armR.rotation.set(-PI / 2 - .05 - r * .5, .36, 0); P.foreR.rotation.x = -.05 - r * .3;
        P.armL.rotation.set(-PI / 2 + .05 - r * .4, -.6, 0); P.foreL.rotation.x = -.35;
        P.torso.rotation.x = -r * .06; P.head.rotation.set(.08, 0, 0);
        if (w < .1) { P.legL.rotation.x = -.2; P.shinL.rotation.x = .25; P.footL.rotation.x = -.05; P.legR.rotation.x = .15; P.shinR.rotation.x = .1; P.footR.rotation.x = -.25; }
        break;
      case 'rifle':
        P.armR.rotation.set(-1.05 - r * .2, .5, 0); P.foreR.rotation.x = -1.25;
        P.armL.rotation.set(-1.45 - r * .2, -.8, 0); P.foreL.rotation.x = -.45;
        P.torso.rotation.set(.06 - r * .05, 0, 0); P.head.rotation.set(.12, .1, 0);
        if (w < .1) { P.legL.rotation.x = -.25; P.shinL.rotation.x = .3; P.footL.rotation.x = -.05; P.legR.rotation.x = .2; P.shinR.rotation.x = .15; P.footR.rotation.x = -.35; }
        break;
      case 'launcher':
        P.armR.rotation.set(-.9, .5, 0); P.foreR.rotation.x = -1.1;
        P.armL.rotation.set(-1.25 - r * .6, -.65, 0); P.foreL.rotation.x = -.6;
        P.torso.rotation.x = -.15 - r * .25; break;
      case 'swing': {
        const k = s.k;
        const up = k < .45 ? k / .45 : 1 - (k - .45) / .55;
        P.armR.rotation.set(lerp(-.4, -2.9, k > .45 ? Math.pow(up, .4) : up), .2, -.2); P.foreR.rotation.x = -.6 * up;
        P.armL.rotation.set(-1.2, -.3, 0); P.foreL.rotation.x = -1.2;
        P.torso.rotation.y = lerp(-.3, .25, up); P.torso.rotation.x = k > .45 ? .18 : 0;
        P.legL.rotation.x = -.3; P.shinL.rotation.x = .35; P.footL.rotation.x = -.05; P.legR.rotation.x = .2; P.shinR.rotation.x = .1; P.footR.rotation.x = -.3;
        break;
      }
      case 'throw': {
        const k = s.k;
        const a = k < .5 ? lerp(-.2, -2.9, k / .5) : lerp(-2.9, -1.0, (k - .5) / .5);
        P.armR.rotation.set(a, .2, -.25); P.foreR.rotation.x = k < .5 ? -1.2 : -.2;
        P.torso.rotation.y = k < .5 ? -.35 : .2; P.torso.rotation.x = k < .5 ? -.1 : .2; break;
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
        P.hips.position.y = lerp(h.hipY, .52, k); P.hips.position.x = 0;
        P.legL.rotation.x = lerp(0, -1.45, k); P.shinL.rotation.x = lerp(0, 1.55, k); P.footL.rotation.x = lerp(0, -.1, k);
        P.legR.rotation.x = lerp(0, .1, k); P.shinR.rotation.x = lerp(0, 1.95, k); P.footR.rotation.x = lerp(0, .9, k);
        P.hips.rotation.set(0, 0, 0); P.torso.rotation.set(lerp(0, .12, k), 0, 0);
        P.armL.rotation.set(lerp(0, -2.75, k), 0, .5 * k); P.foreL.rotation.x = -2.2 * k;
        P.armR.rotation.set(lerp(0, -2.75, k), 0, -.5 * k); P.foreR.rotation.x = -2.2 * k;
        P.head.rotation.set(.35 * k, 0, 0);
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
      h = human({ skin, shirt: '#1f2d4a', pants: '#1a243a', shoes: '#0b0b0b', boots: true, head: 'police', vest: 'police', hairColor: HAIR[(Math.random() * 6) | 0], beard: Math.random() < .25 ? 1 : 0 });
      const g = pistol(); h.p.handR.add(g); h.muzzle = g.userData.muzzle; h.aimMode = 'aim';
      const bm = mat('hol', { color: '#111', roughness: .45 });
      const hol = mesh(box(.05, .15, .07), bm); hol.position.set(-.165, -.02, .02); h.p.hips.add(hol);
      for (const x of [.06, .12, -.08]) { const pu = mesh(box(.045, .055, .035), bm); pu.position.set(x, .06, .1); pu.rotation.y = x * 2; h.p.hips.add(pu); }
      const cuffs = mesh(box(.06, .04, .03), bm); cuffs.position.set(.04, .065, -.12); h.p.hips.add(cuffs);
    } else if (kind === 'bereitschaft') {
      h = human({ skin, shirt: '#15203a', pants: '#121a2c', shoes: '#050505', boots: true, head: 'helmet', vest: 'riot', bulk: 1.12, gloves: '#0b0b0b', beard: Math.random() < .3 ? 1 : 0 });
      const b = baton(); h.p.handR.add(b); h.baton = b;
      const s = shield(); s.position.set(.12, .25, .42); s.rotation.y = -.15; h.p.torso.add(s); h.aimMode = 'swing';
    } else if (kind === 'sek') {
      h = human({ skin, shirt: '#2a2d2b', pants: '#2c302a', shoes: '#111', boots: true, head: 'sekhelmet', mask: 'balaclava', vest: 'sek', bulk: 1.06, gloves: '#151515' });
      const r = rifle(); r.position.set(-.13, .48, .28); h.p.torso.add(r); h.muzzle = r.userData.muzzle; h.aimMode = 'rifle';
      const gogg = mesh(box(.16, .045, .04), mat('gog', { color: '#0a0a0a', roughness: .1, metalness: .6 })); gogg.position.set(0, .145, .085); h.p.head.add(gogg);
    } else if (kind === 'gas') {
      h = human({ skin, shirt: '#15203a', pants: '#121a2c', shoes: '#050505', boots: true, head: 'helmet', mask: 'gasmask', vest: 'gas', bulk: 1.1, gloves: '#0b0b0b' });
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
    o.scale = .94 + Math.random() * .12; o.bulk = .95 + Math.random() * .17;
    if (o.head === 'hood' || Math.random() < .25) o.top = 'hoodie';
    if (Math.random() < .35) o.head = o.head === 'short' ? pick(['buzz', 'long', 'short']) : o.head;
    if (Math.random() < .3) o.mask = 'scarfmask';
    if (type === 'ultra') { o.shirt = club[0]; o.head = pick(['short', 'cap', 'buzz', 'long']); o.hatColor = club[1]; o.shortSleeves = Math.random() < .5; if (o.shortSleeves) o.top = 'tshirt'; }
    if (type === 'brute') { o.bulk = 1.32; o.scale = 1.1; o.head = 'buzz'; o.beard = 2; o.top = 'leather'; o.shirt = pick(['#151515', '#2a2a2a', '#3a2a1a']); o.shirtKind = 'leather'; o.mask = Math.random() < .5 ? 'balaclava' : undefined; }
    if (type === 'pyro') { o.mask = 'balaclava'; o.head = 'hood'; o.top = 'hoodie'; o.shirt = '#111'; }
    if (type === 'block') { o.mask = 'balaclava'; o.head = 'hood'; o.top = 'hoodie'; o.shirt = '#0d0d0d'; o.pants = '#111'; o.bulk = 1.08; }
    if (type === 'boss') { o.bulk = 1.38; o.scale = 1.28; o.shirt = '#8a1010'; o.shirtKind = 'leather'; o.top = 'leather'; o.head = 'buzz'; o.beard = 2; o.jacketLong = true; o.scarf = club; o.mask = undefined; }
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
    if (m.transparent || m.side === THREE.DoubleSide || (m.metalness || 0) >= .5) return false;
    if (m.emissive && m.emissive.getHex() > 0) return false;
    if (m.map && m.map !== fabricT && m.map !== denimT) return false;
    return true;
  }
  return { bakeable, human, animate, police, waterCannon, helicopter, hooligan, building, tree, lamp, car, policeCar, bus, fence, bench, bin, stadium, goalBuilding, cone, pad, mat, SKIN };
})();
