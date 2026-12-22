// Prozedurale Texturen (Canvas) – kein Bild-Download nötig
// Farbangaben wie '#1d2a44' sind sRGB: in den linearen Farbraum umrechnen, damit Farben satt und korrekt wirken
(function () { const ss = THREE.Color.prototype.setStyle; THREE.Color.prototype.setStyle = function (s) { ss.call(this, s); return this.convertSRGBToLinear(); }; })();
window.TEX = (function () {
  const cache = {};
  let maxAniso = 4;
  function rnd(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c, rx, ry, srgb = true) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = maxAniso;
    if (srgb) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function speckle(g, w, h, n, cols, r, a, R) {
    for (let i = 0; i < n; i++) {
      g.globalAlpha = a * (0.4 + R() * 0.6);
      g.fillStyle = cols[(R() * cols.length) | 0];
      const s = r * (0.3 + R());
      g.fillRect(R() * w, R() * h, s, s);
    }
    g.globalAlpha = 1;
  }
  function blotch(g, w, h, n, col, rmax, a, R) {
    for (let i = 0; i < n; i++) {
      const x = R() * w, y = R() * h, r = rmax * (0.3 + R());
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, col.replace('A', a * R()));
      gr.addColorStop(1, col.replace('A', 0));
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  const T = {
    setAniso(a) { maxAniso = a; },
    asphalt() {
      if (cache.asphalt) return cache.asphalt;
      const w = 512, c = cv(w, w), g = c.getContext('2d'), R = rnd(7);
      g.fillStyle = '#3a3c40'; g.fillRect(0, 0, w, w);
      blotch(g, w, w, 40, 'rgba(20,20,22,A)', 90, 0.5, R);
      blotch(g, w, w, 30, 'rgba(90,90,92,A)', 70, 0.25, R);
      speckle(g, w, w, 26000, ['#222', '#555', '#666', '#2c2c2c', '#777'], 2.2, 0.55, R);
      g.strokeStyle = 'rgba(15,15,15,.6)'; g.lineWidth = 1.2;
      for (let i = 0; i < 9; i++) { g.beginPath(); let x = R() * w, y = R() * w; g.moveTo(x, y); for (let j = 0; j < 8; j++) { x += (R() - .5) * 40; y += (R() - .5) * 40; g.lineTo(x, y); } g.stroke(); }
      return cache.asphalt = c;
    },
    road(len) {
      // Fahrbahn mit Mittellinie & Randlinien; u = quer, v = längs
      const key = 'road';
      if (cache[key]) return cache[key];
      const w = 256, h = 512, c = cv(w, h), g = c.getContext('2d');
      g.drawImage(T.asphalt(), 0, 0, w, h);
      g.fillStyle = 'rgba(235,235,225,.85)';
      g.fillRect(10, 0, 7, h); g.fillRect(w - 17, 0, 7, h);
      for (let y = 0; y < h; y += 128) g.fillRect(w / 2 - 4, y + 20, 8, 70);
      const R = rnd(3); g.globalAlpha = .35; speckle(g, w, h, 3000, ['#333', '#111'], 2, .6, R);
      return cache[key] = c;
    },
    paving(seed = 1, base = '#9c968c') {
      const key = 'pav' + seed + base; if (cache[key]) return cache[key];
      const w = 512, c = cv(w, w), g = c.getContext('2d'), R = rnd(seed);
      g.fillStyle = '#5d5a55'; g.fillRect(0, 0, w, w);
      const s = 64;
      for (let y = 0; y < w; y += s / 2) for (let x = 0; x < w; x += s) {
        const off = ((y / (s / 2)) % 2) * s / 2;
        const v = (R() - .5) * 26;
        g.fillStyle = shade(base, v);
        g.fillRect(x + off + 2, y + 2, s - 4, s / 2 - 4);
        g.fillRect(x + off + 2 - w, y + 2, s - 4, s / 2 - 4);
      }
      speckle(g, w, w, 14000, ['#000', '#fff', '#777'], 1.6, .12, R);
      blotch(g, w, w, 25, 'rgba(40,35,30,A)', 60, .35, R);
      return cache[key] = c;
    },
    cobble(seed = 2) {
      const key = 'cob' + seed; if (cache[key]) return cache[key];
      const w = 512, c = cv(w, w), g = c.getContext('2d'), R = rnd(seed);
      g.fillStyle = '#2d2a27'; g.fillRect(0, 0, w, w);
      const s = 32;
      for (let y = 0; y < w; y += s) for (let x = -s; x < w; x += s) {
        const ox = (y / s) % 2 ? s / 2 : 0;
        const cx = x + ox + s / 2 + (R() - .5) * 4, cy = y + s / 2 + (R() - .5) * 4;
        const rr = s * .44;
        const gr = g.createRadialGradient(cx - 4, cy - 5, 2, cx, cy, rr);
        const b = 95 + R() * 50;
        gr.addColorStop(0, `rgb(${b + 30},${b + 25},${b + 18})`);
        gr.addColorStop(1, `rgb(${b - 30},${b - 34},${b - 38})`);
        g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, rr, rr * .9, R(), 0, 7); g.fill();
      }
      speckle(g, w, w, 8000, ['#000', '#ccc'], 1.5, .15, R);
      return cache[key] = c;
    },
    grass(seed = 4) {
      const key = 'grass' + seed; if (cache[key]) return cache[key];
      const w = 512, c = cv(w, w), g = c.getContext('2d'), R = rnd(seed);
      g.fillStyle = '#3c5a26'; g.fillRect(0, 0, w, w);
      blotch(g, w, w, 50, 'rgba(90,110,40,A)', 80, .5, R);
      blotch(g, w, w, 40, 'rgba(25,45,15,A)', 70, .5, R);
      for (let i = 0; i < 30000; i++) {
        const x = R() * w, y = R() * w, l = 2 + R() * 5;
        g.strokeStyle = `hsl(${80 + R() * 30},${40 + R() * 25}%,${18 + R() * 25}%)`;
        g.globalAlpha = .7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - .5) * 2, y - l); g.stroke();
      }
      g.globalAlpha = 1;
      return cache[key] = c;
    },
    curb() {
      if (cache.curb) return cache.curb;
      const w = 256, c = cv(w, 64), g = c.getContext('2d'), R = rnd(11);
      g.fillStyle = '#a9a69f'; g.fillRect(0, 0, w, 64);
      for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 0, 2, 64); }
      speckle(g, w, 64, 3000, ['#555', '#ddd'], 1.5, .3, R);
      return cache.curb = c;
    },
    facade(style, seed, night) {
      const key = 'fac' + style + seed + (night ? 'n' : ''); if (cache[key]) return cache[key];
      const w = 256, h = 512, c = cv(w, h), g = c.getContext('2d'), R = rnd(seed + 99);
      const walls = style === 'old' ? ['#c9b48f', '#b98e6a', '#d8cbb0', '#a9755a', '#c7a88a', '#e1d3b7'] : ['#a3a7ad', '#c6c2b9', '#8d9399', '#b9b0a3', '#d2d4d6', '#7f8790'];
      const wall = walls[seed % walls.length];
      g.fillStyle = wall; g.fillRect(0, 0, w, h);
      speckle(g, w, h, 9000, ['#000', '#fff'], 1.6, .08, R);
      blotch(g, w, h, 12, 'rgba(40,35,30,A)', 90, .18, R);
      const cols = 4, rows = 8, cw = w / cols, rh = h / rows;
      let c2 = null, g2 = null;
      if (night) { c2 = cv(w, h); g2 = c2.getContext('2d'); g2.fillStyle = '#000'; g2.fillRect(0, 0, w, h); c.lit = c2; }
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
        const x = k * cw + cw * .2, y = r * rh + rh * .22, ww = cw * .6, hh = rh * .56;
        if (style === 'old') { g.fillStyle = shade(wall, -35); g.fillRect(x - 4, y - 4, ww + 8, hh + 8); }
        else { g.fillStyle = 'rgba(40,45,50,.6)'; g.fillRect(x - 2, y - 2, ww + 4, hh + 4); }
        const lit = night ? R() < .35 : false;
        const gr = g.createLinearGradient(x, y, x + ww, y + hh);
        if (lit) { gr.addColorStop(0, '#ffd88a'); gr.addColorStop(1, '#e09a3a'); }
        else { gr.addColorStop(0, night ? '#1a2433' : '#8fa6bd'); gr.addColorStop(.5, night ? '#0d131c' : '#3e5367'); gr.addColorStop(1, night ? '#141c27' : '#6d8398'); }
        g.fillStyle = gr; g.fillRect(x, y, ww, hh);
        if (lit && g2) { g2.fillStyle = R() < .5 ? '#ffc070' : '#ffe0a0'; g2.fillRect(x, y, ww, hh); }
        g.fillStyle = style === 'old' ? '#efe8da' : 'rgba(200,205,210,.8)';
        g.fillRect(x + ww / 2 - 1.5, y, 3, hh); g.fillRect(x, y + hh * .4, ww, 3);
        if (style === 'old') { g.fillStyle = shade(wall, -50); g.fillRect(x - 6, y + hh + 4, ww + 12, 5); }
      }
      g.fillStyle = shade(wall, -45); g.fillRect(0, h - rh * .9, w, rh * .9);
      return cache[key] = c;
    },
    roof(seed) {
      const key = 'roof' + seed; if (cache[key]) return cache[key];
      const w = 256, c = cv(w, w), g = c.getContext('2d'), R = rnd(seed);
      g.fillStyle = '#7a3a2a'; g.fillRect(0, 0, w, w);
      for (let y = 0; y < w; y += 16) for (let x = 0; x < w; x += 20) {
        g.fillStyle = shade('#8a4533', (R() - .5) * 40);
        g.fillRect(x + ((y / 16) % 2) * 10, y, 18, 14);
      }
      return cache[key] = c;
    },
    flat(color, seed) {
      const key = 'flat' + color + seed; if (cache[key]) return cache[key];
      const w = 128, c = cv(w, w), g = c.getContext('2d'), R = rnd(seed || 5);
      g.fillStyle = color; g.fillRect(0, 0, w, w);
      speckle(g, w, w, 3000, ['#000', '#fff'], 1.4, .1, R);
      return cache[key] = c;
    },
    denim() {
      if (cache.denim) return cache.denim;
      const w = 128, c = cv(w, w), g = c.getContext('2d'), R = rnd(21);
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, w);
      for (let i = 0; i < w; i += 2) { g.fillStyle = `rgba(0,0,0,${.08 + R() * .1})`; g.fillRect(0, i, w, 1); g.fillRect(i, 0, 1, w); }
      speckle(g, w, w, 2000, ['#000', '#fff'], 1.2, .2, R);
      return cache.denim = c;
    },
    fabric() {
      if (cache.fabric) return cache.fabric;
      const w = 128, c = cv(w, w), g = c.getContext('2d'), R = rnd(22);
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, w);
      speckle(g, w, w, 5000, ['#000', '#888'], 1.3, .08, R);
      for (let i = 0; i < w; i += 3) { g.fillStyle = 'rgba(0,0,0,.04)'; g.fillRect(0, i, w, 1); }
      return cache.fabric = c;
    },
    text(txt, opt = {}) {
      const key = 'txt' + txt + JSON.stringify(opt); if (cache[key]) return cache[key];
      const w = opt.w || 256, h = opt.h || 64, c = cv(w, h), g = c.getContext('2d');
      g.fillStyle = opt.bg || 'rgba(0,0,0,0)'; g.fillRect(0, 0, w, h);
      if (opt.stripe) { g.fillStyle = opt.stripe; g.fillRect(0, h * .78, w, h * .12); }
      g.fillStyle = opt.color || '#fff';
      g.font = `${opt.weight || 800} ${opt.size || h * .62}px "Barlow Condensed", Arial, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(txt, w / 2, h / 2 + (opt.dy || 0));
      return cache[key] = c;
    },
    scarf(a, b) {
      const key = 'scarf' + a + b; if (cache[key]) return cache[key];
      const w = 64, c = cv(w, 64), g = c.getContext('2d');
      for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 16, 0, 16, 64); }
      return cache[key] = c;
    },
    checker(a, b) {
      const key = 'chk' + a + b; if (cache[key]) return cache[key];
      const w = 64, c = cv(w, 16), g = c.getContext('2d');
      for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * 8, j * 8, 8, 8); }
      return cache[key] = c;
    },
    flagTex(a, b, name) {
      const key = 'flag' + a + b + name; if (cache[key]) return cache[key];
      const w = 256, h = 160, c = cv(w, h), g = c.getContext('2d');
      g.fillStyle = a; g.fillRect(0, 0, w, h);
      g.fillStyle = b; g.fillRect(0, h * .35, w, h * .3);
      g.fillStyle = a === '#ffffff' ? '#111' : '#fff'; g.font = '800 46px "Barlow Condensed",Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(name, w / 2, h / 2 + 2);
      return cache[key] = c;
    },
    glow(col = '255,220,140') {
      const key = 'glow' + col; if (cache[key]) return cache[key];
      const s = 128, c = cv(s, s), g = c.getContext('2d');
      const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(.25, `rgba(${col},.6)`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      return cache[key] = c;
    },
    flash() {
      if (cache.flash) return cache.flash;
      const s = 128, c = cv(s, s), g = c.getContext('2d');
      g.translate(s / 2, s / 2);
      for (let i = 0; i < 7; i++) {
        g.rotate(Math.PI * 2 / 7 + Math.random() * .3);
        const gr = g.createLinearGradient(0, 0, s / 2, 0);
        gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(1, 'rgba(255,160,40,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(0, -5); g.lineTo(s / 2, 0); g.lineTo(0, 5); g.fill();
      }
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, s / 4);
      gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(1, 'rgba(255,190,80,0)');
      g.fillStyle = gr; g.fillRect(-s / 2, -s / 2, s, s);
      return cache.flash = c;
    },
    smoke() {
      if (cache.smoke) return cache.smoke;
      const s = 128, c = cv(s, s), g = c.getContext('2d'), R = rnd(31);
      for (let i = 0; i < 26; i++) {
        const x = s / 2 + (R() - .5) * s * .45, y = s / 2 + (R() - .5) * s * .45, r = s * (.12 + R() * .22);
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, s, s);
      }
      return cache.smoke = c;
    },
    ring() {
      if (cache.ring) return cache.ring;
      const s = 256, c = cv(s, s), g = c.getContext('2d');
      const gr = g.createRadialGradient(s / 2, s / 2, s * .3, s / 2, s / 2, s / 2);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.85, 'rgba(255,255,255,.18)'); gr.addColorStop(.97, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      return cache.ring = c;
    },
    blob() {
      if (cache.blob) return cache.blob;
      const s = 64, c = cv(s, s), g = c.getContext('2d');
      const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      return cache.blob = c;
    },
    seats(a, b) {
      const key = 'seat' + a + b; if (cache[key]) return cache[key];
      const w = 256, h = 256, c = cv(w, h), g = c.getContext('2d'), R = rnd(41);
      g.fillStyle = '#555'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) {
        g.fillStyle = '#8a8a8a'; g.fillRect(0, y + 12, w, 4);
        for (let x = 0; x < w; x += 8) {
          // Zuschauer
          if (R() < .8) { g.fillStyle = R() < .5 ? a : b; g.fillRect(x + 1, y + 2, 6, 9); g.fillStyle = `hsl(25,${30 + R() * 30}%,${35 + R() * 35}%)`; g.fillRect(x + 2, y, 4, 4); }
        }
      }
      return cache[key] = c;
    },
    face(skin, brow, beard, eye, kind) {
      // Gesicht als Kugel-Abwicklung: Mitte vorne bei u = 0,25 (x = 128), Augenhöhe am Äquator
      const key = 'face' + skin + brow + beard + eye + kind; if (cache[key]) return cache[key];
      const W = 512, H = 256, c = cv(W, H), g = c.getContext('2d'), R = rnd(skin.length * 7 + beard * 13 + brow.charCodeAt(2));
      const X = 128, ell = (x, y, rx, ry, col, a = 1) => { g.globalAlpha = a; g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.globalAlpha = 1; };
      const soft = (x, y, r, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
      if (kind === 'bala') {
        g.fillStyle = '#161618'; g.fillRect(0, 0, W, H);
        for (let y = 0; y < H; y += 3) { g.fillStyle = 'rgba(255,255,255,.035)'; g.fillRect(0, y, W, 1); }
        speckle(g, W, H, 9000, ['#000', '#333'], 1.6, .5, R);
        g.fillStyle = skin; g.beginPath(); g.ellipse(X, 124, 50, 14, 0, 0, 7); g.fill();
        soft(X, 124, 50, 'rgba(0,0,0,A)', .35);
      } else {
        g.fillStyle = skin; g.fillRect(0, 0, W, H);
        speckle(g, W, H, 7000, [shade(skin, -18), shade(skin, 12)], 1.4, .18, R);
        // Wangen, Augenhöhlen, Stirn, Kinn
        for (const s of [-1, 1]) { soft(X + s * 40, 150, 26, 'rgba(200,80,70,A)', .12); soft(X + s * 34, 124, 18, 'rgba(60,35,25,A)', .22); soft(X + s * 70, 135, 30, 'rgba(60,35,25,A)', .12); }
        soft(X, 96, 40, 'rgba(255,240,225,A)', .1);
        // Nase
        g.globalAlpha = .18; g.fillStyle = shade(skin, -40); g.fillRect(X - 9, 126, 4, 20); g.fillRect(X + 5, 126, 4, 20); g.globalAlpha = 1;
        ell(X - 7, 150, 3.4, 2, shade(skin, -70), .7); ell(X + 7, 150, 3.4, 2, shade(skin, -70), .7);
        soft(X, 149, 12, 'rgba(70,40,30,A)', .2);
        // Bart / Stoppeln
        if (beard) {
          const bc = brow;
          for (let i = 0; i < (beard === 2 ? 9000 : 4500); i++) {
            const a = R() * Math.PI, rr = R();
            const x = X + Math.cos(a) * 58 * (0.35 + .65 * rr), y = 146 + Math.sin(a) * 58 * (.2 + .8 * rr);
            if (Math.abs(x - X) < 14 && Math.abs(y - 167) < 6) continue;
            g.globalAlpha = beard === 2 ? .55 : .22; g.fillStyle = bc; g.fillRect(x, y, 1.5, 1.5);
          }
          g.globalAlpha = 1;
        }
        // Lippen
        ell(X, 168, 15, 4.6, shade(skin, -38), .85);
        ell(X, 170, 12, 3, shade(skin, -22), .7);
        g.strokeStyle = shade(skin, -85); g.lineWidth = 1.6; g.beginPath(); g.moveTo(X - 15, 168); g.quadraticCurveTo(X, 170, X + 15, 168); g.stroke();
        soft(X, 182, 10, 'rgba(70,40,30,A)', .15);
        // Brauen
        g.strokeStyle = brow; g.lineCap = 'round';
        for (const s of [-1, 1]) {
          g.lineWidth = 4.5; g.beginPath(); g.moveTo(X + s * 14, 110); g.quadraticCurveTo(X + s * 30, 104, X + s * 46, 110); g.stroke();
        }
      }
      // Augen
      for (const s of [-1, 1]) {
        const ex = X + s * 32, ey = 124;
        ell(ex, ey, 10, 4.6, '#f1ece4');
        ell(ex, ey, 4.4, 4.4, eye); ell(ex, ey, 2, 2, '#080808'); ell(ex - 1.3, ey - 1.4, 1, 1, '#ffffff', .9);
        g.strokeStyle = kind === 'bala' ? '#0b0b0b' : '#2a1a12'; g.lineWidth = 2.2; g.beginPath(); g.ellipse(ex, ey + 1, 10.5, 5.6, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
        if (kind !== 'bala') { g.strokeStyle = shade(skin, -30); g.lineWidth = 1.2; g.beginPath(); g.ellipse(ex, ey - 1, 11, 7.5, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      }
      return cache[key] = c;
    },
    tex
  };
  function shade(hex, v) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (n >> 16) + v)), g = Math.max(0, Math.min(255, ((n >> 8) & 255) + v)), b = Math.max(0, Math.min(255, (n & 255) + v));
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }
  T.shade = shade;
  return T;
})();
