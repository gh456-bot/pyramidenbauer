// Synthetische Klänge mit WebAudio (keine Dateien)
window.SFX = (function () {
  let ac = null, sfx, amb, noiseBuf, waterNode = null, waterCount = 0, ambNodes = null;
  let vS = .7, vA = .5;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    sfx = ac.createGain(); sfx.gain.value = vS; sfx.connect(ac.destination);
    amb = ac.createGain(); amb.gain.value = vA * .5; amb.connect(ac.destination);
    const len = ac.sampleRate * 2; noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    startAmb();
  }
  function noise(t0, dur, f, q, vol, type = 'bandpass', fEnd, dest) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q;
    if (fEnd) fl.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + dur);
    s.connect(fl); fl.connect(g); g.connect(dest || sfx); s.start(t0, Math.random()); s.stop(t0 + dur + .05);
  }
  function tone(t0, dur, f, vol, type = 'sine', fEnd) {
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t0);
    if (fEnd) o.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .01); g.gain.exponentialRampToValueAtTime(.001, t0 + dur);
    o.connect(g); g.connect(sfx); o.start(t0); o.stop(t0 + dur + .05);
  }
  let lastShot = 0;
  const api = {
    init,
    setVol(s, a) { vS = s; vA = a; if (sfx) { sfx.gain.value = s; amb.gain.value = a * .5; } },
    shot(kind, dist = 0) {
      if (!ac) return; const t = ac.currentTime;
      if (t - lastShot < .025) return; lastShot = t;
      const v = Math.max(.08, 1 - dist / 90);
      if (kind === 'sek') { noise(t, .09, 2400, .7, .5 * v); tone(t, .06, 180, .25 * v, 'triangle', 60); }
      else if (kind === 'heli') { noise(t, .18, 1200, .6, .6 * v); tone(t, .12, 120, .35 * v, 'triangle', 45); }
      else { noise(t, .14, 1600, .8, .55 * v); tone(t, .09, 150, .3 * v, 'triangle', 50); }
    },
    swing() { if (!ac) return; const t = ac.currentTime; noise(t, .18, 900, 1.5, .25, 'bandpass', 2800); noise(t + .14, .08, 300, 1, .4, 'lowpass'); },
    gas() { if (!ac) return; const t = ac.currentTime; tone(t, .15, 110, .5, 'sine', 50); noise(t, .1, 700, 1, .3); },
    hiss() { if (!ac) return; const t = ac.currentTime; noise(t, 1.2, 4000, .5, .18, 'highpass'); },
    water(on) {
      if (!ac) return;
      waterCount = Math.max(0, waterCount + (on ? 1 : -1));
      if (waterCount > 0 && !waterNode) {
        const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = .4;
        const g = ac.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(.22, ac.currentTime + .15);
        s.connect(f); f.connect(g); g.connect(sfx); s.start(); waterNode = { s, g };
      } else if (waterCount === 0 && waterNode) {
        const w = waterNode; waterNode = null;
        w.g.gain.linearRampToValueAtTime(0, ac.currentTime + .2); w.s.stop(ac.currentTime + .25);
      }
    },
    stopWater() { waterCount = 1; api.water(false); },
    siren() {
      if (!ac) return; const t = ac.currentTime;
      const o = ac.createOscillator(); o.type = 'sawtooth';
      for (let i = 0; i < 6; i++) o.frequency.setValueAtTime(i % 2 ? 587 : 440, t + i * .42);
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200;
      const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .1); g.gain.setValueAtTime(.09, t + 2.3); g.gain.linearRampToValueAtTime(0, t + 2.6);
      o.connect(f); f.connect(g); g.connect(sfx); o.start(t); o.stop(t + 2.7);
    },
    arrest() { if (!ac) return; const t = ac.currentTime; tone(t, .05, 2400, .12, 'square'); tone(t + .07, .05, 2000, .1, 'square'); },
    coin() { if (!ac) return; const t = ac.currentTime; tone(t, .12, 1320, .12, 'triangle'); tone(t + .07, .2, 1760, .1, 'triangle'); },
    place() { if (!ac) return; const t = ac.currentTime; noise(t, .12, 300, 1, .5, 'lowpass'); tone(t, .12, 90, .4); },
    leak() { if (!ac) return; const t = ac.currentTime; tone(t, .35, 140, .35, 'sawtooth', 70); },
    click() { if (!ac) return; const t = ac.currentTime; tone(t, .04, 900, .08, 'square'); },
    throwF() { if (!ac) return; const t = ac.currentTime; noise(t, .6, 2500, .7, .15, 'highpass'); },
    win() { if (!ac) return; const t = ac.currentTime; [523, 659, 784, 1046].forEach((f, i) => tone(t + i * .14, .4, f, .15, 'triangle')); },
    lose() { if (!ac) return; const t = ac.currentTime; [392, 330, 262].forEach((f, i) => tone(t + i * .25, .5, f, .15, 'sawtooth')); },
    crowd(level) { if (ambNodes) ambNodes.target = level; }
  };
  function startAmb() {
    // Stadion-Rauschen + rhythmische Gesänge
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .6;
    const g = ac.createGain(); g.gain.value = .15;
    s.connect(f); f.connect(g); g.connect(amb); s.start();
    // Gesang: Akkord aus gefilterten Sägezähnen mit Puls
    const ch = ac.createGain(); ch.gain.value = 0; ch.connect(amb);
    const vf = ac.createBiquadFilter(); vf.type = 'bandpass'; vf.frequency.value = 900; vf.Q.value = 2; vf.connect(ch);
    const oscs = [196, 247, 294, 392].map((fr, i) => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = (i - 1.5) * 9; const og = ac.createGain(); og.gain.value = .05; o.connect(og); og.connect(vf); o.start(); return o; });
    ambNodes = { g, ch, oscs, target: .3 };
    const pattern = [1, 0, 1, 0, 1, 1, 1, 0];
    const notes = [[196, 247, 294, 392], [220, 277, 330, 440], [175, 220, 262, 349], [196, 247, 294, 392]];
    let step = 0;
    setInterval(() => {
      if (!ac || ac.state !== 'running') return;
      const t = ac.currentTime, lvl = ambNodes.target;
      g.gain.setTargetAtTime(.08 + lvl * .25, t, .5);
      const on = pattern[step % 8];
      const n = notes[Math.floor(step / 8) % 4];
      oscs.forEach((o, i) => o.frequency.setTargetAtTime(n[i], t, .05));
      ch.gain.setTargetAtTime(on ? .25 * lvl : .03 * lvl, t, .04);
      if (on && step % 2 === 0 && lvl > .2) noise(t, .07, 180, .8, .5 * lvl, 'lowpass', null, amb);
      step++;
    }, 260);
  }
  return api;
})();
