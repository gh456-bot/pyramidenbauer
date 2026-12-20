// Menüs, Speicherstände, Einstellungen, HUD und Laptop-Shop
(function () {
  const $ = id => document.getElementById(id);
  const U = DATA.UNITS, ORDER = DATA.ORDER, LEVELS = DATA.LEVELS;
  const KEY = 'einsatzzone_derby_v1', SKEY = 'einsatzzone_derby_settings_v1';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Math.round(n).toLocaleString('de-DE');

  // ---------- Speicher ----------
  function load(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  const newProg = () => ({ unlocked: 0, stars: [0, 0, 0, 0, 0], budget: 0, units: { streife: true, bereitschaft: true }, gear: {}, stats: { arrests: 0, leaks: 0, wins: 0, losses: 0, earned: 0, played: 0 } });
  let store = load(KEY, null) || { active: -1, slots: [null, null, null] };
  if (!Array.isArray(store.slots) || store.slots.length !== 3) store = { active: -1, slots: [null, null, null] };
  const slot = () => store.slots[store.active] || null;
  const prog = () => slot() ? slot().prog : null;
  function persist() { if (slot()) slot().saved = Date.now(); save(KEY, store); updateMenu(); }
  function ensureSlot() {
    if (slot()) return;
    let i = store.slots.findIndex(s => !s); if (i < 0) i = 0;
    store.slots[i] = { name: 'Einsatzleitung ' + (i + 1), created: Date.now(), saved: Date.now(), prog: newProg(), run: null };
    store.active = i; persist();
  }
  if (store.active < 0 || !slot()) { const i = store.slots.findIndex(s => s); store.active = i; }

  let SET = Object.assign({ quality: innerWidth < 800 ? 1 : 2, shadows: 1, sfx: 70, amb: 45, cam: 100, inv: 0, nums: 1, fps: 0 }, load(SKEY, {}));

  // ---------- Bildschirme ----------
  const screens = ['menu', 'levels', 'slots', 'settings', 'help', 'pause', 'result', 'dialog'];
  let backTo = 'menu', inGame = false, levelNow = 0;
  function show(id) {
    screens.forEach(s => $(s).classList.toggle('hidden', s !== id));
    const playing = !id;
    $('hud').classList.toggle('hidden', !inGame);
    $('tray').classList.toggle('hidden', !inGame || !playing);
    if (!playing || !inGame) $('selPanel').classList.add('hidden');
  }
  document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => { SFX.click(); show(backTo); }));

  // ---------- Dialog ----------
  let dlgCb = null;
  function dialog(title, text, opts = {}) {
    $('dTitle').textContent = title; $('dText').textContent = text;
    const inp = $('dInput'); inp.classList.toggle('hidden', !opts.input); if (opts.input) inp.value = opts.value || '';
    $('dCancel').classList.toggle('hidden', !opts.cancel); $('dCancel').textContent = opts.cancelText || 'Abbrechen';
    $('dOk').textContent = opts.ok || 'OK';
    const prev = [...screens].find(s => !$(s).classList.contains('hidden'));
    dlgCb = v => { show(opts.back || prev || null); opts.cb && opts.cb(v); };
    show('dialog'); if (opts.input) setTimeout(() => inp.focus(), 50);
  }
  $('dOk').onclick = () => { const v = $('dInput').classList.contains('hidden') ? true : $('dInput').value.trim(); const c = dlgCb; dlgCb = null; c && c(v); };
  $('dCancel').onclick = () => { const c = dlgCb; dlgCb = null; if (c) { const cb = c; cb(null); } };
  $('dInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('dOk').click(); });

  // ---------- Hauptmenü ----------
  function updateMenu() {
    const s = slot();
    const c = $('mContinue');
    if (!s) { c.textContent = 'Neues Spiel'; $('slotLine').textContent = 'Kein Speicherstand aktiv'; }
    else {
      const lv = Math.min(s.prog.unlocked, LEVELS.length - 1);
      c.textContent = s.run ? 'Einsatz fortsetzen · ' + LEVELS[s.run.level].name + ', Welle ' + (s.run.wave + 1) : 'Weiterspielen · ' + LEVELS[lv].name;
      $('slotLine').textContent = s.name + ' · Etat ' + fmt(s.prog.budget) + ' € · ' + s.prog.stars.reduce((a, b) => a + b, 0) + ' von 15 Sternen';
    }
  }
  $('mContinue').onclick = () => {
    SFX.init(); SFX.click();
    ensureSlot();
    const s = slot();
    if (s.run) { play(s.run.level, s.run); }
    else play(Math.min(s.prog.unlocked, LEVELS.length - 1));
  };
  $('mPlay').onclick = () => { SFX.init(); SFX.click(); ensureSlot(); renderLevels(); backTo = 'menu'; show('levels'); };
  $('mShop').onclick = () => { SFX.init(); SFX.click(); ensureSlot(); openLaptop('menu'); };
  $('mSlots').onclick = () => { SFX.init(); SFX.click(); renderSlots(); backTo = 'menu'; show('slots'); };
  $('mSettings').onclick = () => { SFX.init(); SFX.click(); backTo = 'menu'; show('settings'); };
  $('mHelp').onclick = () => { SFX.init(); SFX.click(); backTo = 'menu'; show('help'); };

  // ---------- Level-Auswahl ----------
  const TIMECOL = { day: ['#8fb4d9', '#cfd8de'], dusk: ['#3b4a7a', '#e59a6a'], overcast: ['#8e98a3', '#c5cacd'], night: ['#050a18', '#1d2a4a'] };
  const GROUNDCOL = { paving: '#9b958b', cobble: '#7a6f62', asphalt: '#6f6f70', grass: '#4a6b2e' };
  function mapSvg(lv) {
    const [a, b] = TIMECOL[lv.time];
    const paths = lv.paths.map(p => `<polyline points="${p.map(q => (q[0] + 50) * 2 + ',' + (q[1] + 34) * 2).join(' ')}" fill="none" stroke="#2b2c2f" stroke-width="9" stroke-linejoin="round"/><polyline points="${p.map(q => (q[0] + 50) * 2 + ',' + (q[1] + 34) * 2).join(' ')}" fill="none" stroke="#f2f2f2" stroke-width="1" stroke-dasharray="4 5"/>`).join('');
    const g = lv.goal, gx = (Math.min(g.x, 58) + 50) * 2, gz = (g.z + 34) * 2;
    const goal = g.type === 'stadium' ? `<circle cx="${gx}" cy="${gz}" r="22" fill="${lv.club[0]}" stroke="#eee" stroke-width="3"/><circle cx="${gx}" cy="${gz}" r="12" fill="#3f7a2c"/>` : `<rect x="${gx - 16}" y="${gz - 22}" width="26" height="44" fill="#173a73" stroke="#eee" stroke-width="2"/>`;
    const night = lv.time === 'night' ? '<rect width="244" height="136" fill="#000" opacity=".35"/>' : '';
    return `<svg viewBox="0 0 244 136" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%;display:block"><defs><linearGradient id="g${lv.name.length}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="244" height="136" fill="${GROUNDCOL[lv.ground]}"/><rect width="244" height="136" fill="url(#g${lv.name.length})" opacity=".35"/>${paths}${goal}${night}</svg>`;
  }
  function renderLevels() {
    const p = prog();
    $('levelGrid').innerHTML = LEVELS.map((lv, i) => {
      const lock = i > p.unlocked;
      const st = p.stars[i] || 0;
      return `<button class="lcard ${lock ? 'locked' : ''}" data-l="${i}" ${lock ? 'aria-disabled="true"' : ''}>
        <div class="lim">${mapSvg(lv)}</div>
        <div class="lt"><b>${i + 1}. ${esc(lv.name)}</b><small>${esc(lv.sub)} · ${lv.waves} Wellen</small><span class="st">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span>${lock ? '<small>Gesperrt: vorheriges Level schaffen</small>' : ''}</div></button>`;
    }).join('');
    $('levelGrid').querySelectorAll('.lcard').forEach(b => b.onclick = () => {
      const i = +b.dataset.l; if (i > prog().unlocked) { SFX.click(); return; }
      if (slot().run && slot().run.level !== i) {
        dialog('Laufenden Einsatz verwerfen?', 'Im Speicherstand liegt ein unterbrochener Einsatz in ' + LEVELS[slot().run.level].name + '. Wenn du ein anderes Level startest, wird er verworfen.', { cancel: true, ok: 'Starten', cb: v => { if (v) { slot().run = null; persist(); play(i); } } });
      } else play(i, slot().run && slot().run.level === i ? slot().run : null);
    });
  }

  // ---------- Speicherstände ----------
  function renderSlots() {
    $('slotList').innerHTML = store.slots.map((s, i) => {
      if (!s) return `<div class="slot"><div class="si"><b>Platz ${i + 1} · leer</b><small>Noch kein Spielstand</small></div><button class="p" data-new="${i}">Neues Spiel</button></div>`;
      const stars = s.prog.stars.reduce((a, b) => a + b, 0);
      const d = new Date(s.saved || s.created);
      const when = d.toLocaleDateString('de-DE') + ' ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
      return `<div class="slot ${i === store.active ? 'on' : ''}"><div class="si"><b>${esc(s.name)}</b><small>Level ${Math.min(s.prog.unlocked + 1, 5)} von 5 · ${stars} Sterne · Etat ${fmt(s.prog.budget)} €${s.run ? ' · Einsatz unterbrochen' : ''}<br>Gespeichert: ${when}</small></div>
        ${i === store.active ? '<button disabled>Aktiv</button>' : `<button class="p" data-load="${i}">Laden</button>`}
        <button data-ren="${i}" aria-label="Umbenennen">Name</button><button data-del="${i}" aria-label="Löschen">Löschen</button></div>`;
    }).join('');
    const L = $('slotList');
    L.querySelectorAll('[data-new]').forEach(b => b.onclick = () => {
      const i = +b.dataset.new;
      dialog('Neues Spiel', 'Wie heißt deine Einsatzleitung?', { input: true, value: 'Einsatzleitung ' + (i + 1), cancel: true, ok: 'Anlegen', back: 'slots', cb: v => { if (v === null) return; store.slots[i] = { name: v || 'Einsatzleitung ' + (i + 1), created: Date.now(), saved: Date.now(), prog: newProg(), run: null }; store.active = i; persist(); renderSlots(); toast('Speicherstand angelegt'); } });
    });
    L.querySelectorAll('[data-load]').forEach(b => b.onclick = () => { store.active = +b.dataset.load; persist(); renderSlots(); toast('Speicherstand geladen: ' + slot().name); });
    L.querySelectorAll('[data-ren]').forEach(b => b.onclick = () => {
      const i = +b.dataset.ren;
      dialog('Umbenennen', 'Neuer Name für den Speicherstand:', { input: true, value: store.slots[i].name, cancel: true, back: 'slots', cb: v => { if (v) { store.slots[i].name = v; save(KEY, store); renderSlots(); updateMenu(); } } });
    });
    L.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      const i = +b.dataset.del;
      dialog('Speicherstand löschen?', '„' + store.slots[i].name + '“ wird mit allem Fortschritt gelöscht.', { cancel: true, ok: 'Löschen', back: 'slots', cb: v => { if (v) { store.slots[i] = null; if (store.active === i) store.active = store.slots.findIndex(s => s); save(KEY, store); renderSlots(); updateMenu(); } } });
    });
  }

  // ---------- Einstellungen ----------
  const setIds = { quality: 'sQuality', shadows: 'sShadows', sfx: 'sSfx', amb: 'sAmb', cam: 'sCam', inv: 'sInv', nums: 'sNums', fps: 'sFps' };
  for (const k in setIds) {
    const el = $(setIds[k]); el.value = SET[k];
    el.addEventListener('input', () => { SET[k] = +el.value; save(SKEY, SET); GAME.applySettings(SET); $('fps').classList.toggle('hidden', !SET.fps); });
  }

  // ---------- Spiel starten ----------
  function play(i, run) {
    SFX.init();
    const p = prog();
    GAME.setProg(p);
    inGame = true;
    show(null);
    $('loading').classList.remove('hidden'); $('ldt').textContent = 'Lade ' + LEVELS[i].name + ' …'; $('ldb').style.width = '60%';
    setTimeout(() => {
      GAME.startLevel(i, run || null);
      $('loading').classList.add('hidden');
      GAME.S.paused = false;
      renderTray(); hud();
      p.stats.played++; persist();
    }, 30);
  }
  function toMenu() {
    inGame = false; GAME.select(null); GAME.setPlacing(null);
    GAME.startDemo(Math.floor(Math.random() * 5));
    show('menu'); updateMenu();
  }

  // ---------- HUD ----------
  const S = GAME.S;
  let lastTray = '';
  function hud(tick) {
    if (!inGame) return;
    $('hMoney').textContent = fmt(S.money);
    $('hLives').textContent = S.lives;
    $('hLives').style.color = S.lives <= 5 ? 'var(--red)' : '';
    $('hWave').textContent = S.wave + '/' + S.waves.length;
    $('hLevel').textContent = LEVELS[levelNow].name;
    const nb = $('bNext');
    if (S.over) { nb.textContent = 'Einsatz beendet'; nb.disabled = true; nb.classList.add('run'); }
    else if (S.wave === 0 && !S.waveActive) { nb.textContent = 'Einsatz beginnen'; nb.disabled = false; nb.classList.remove('run'); }
    else if (S.waveActive && S.spawnQ.length) { nb.textContent = 'Welle läuft …'; nb.disabled = true; nb.classList.add('run'); }
    else if (S.wave >= S.waves.length) { nb.textContent = 'Letzte Welle'; nb.disabled = true; nb.classList.add('run'); }
    else { nb.textContent = S.waveActive ? 'Nächste Welle (+Bonus)' : 'Nächste Welle' + (S.countdown > 0 ? ' · ' + Math.ceil(S.countdown) + ' s' : ''); nb.disabled = false; nb.classList.remove('run'); }
    $('bSpeed').textContent = S.speed + '×';
    // Vorschau der nächsten Welle
    const nw = S.waves[S.wave];
    const info = nw && !S.over ? '<span>Nächste Welle:</span>' + nw.groups.map(g => `<span>${g.count}× ${DATA.ENEMIES[g.type].name}</span>`).join('') : '';
    if ($('waveInfo').dataset.v !== info) { $('waveInfo').innerHTML = info; $('waveInfo').dataset.v = info; }
    // Truppen-Leiste
    const key = ORDER.map(k => (S.money >= U[k].cost ? 1 : 0) + (prog().units[k] ? 'u' : 'l') + (S.placing === k ? 'p' : '')).join('');
    if (key !== lastTray) { lastTray = key; updateTray(); }
    if (S.selected && !tick) renderSel();
    else if (S.selected && tick) updateSelCosts();
  }
  function renderTray() {
    $('tray').innerHTML = ORDER.map((k, i) => `<button class="unit" data-u="${k}" title="${esc(U[k].name)}: ${esc(U[k].desc)}"><span class="k">${i + 1}</span><img alt="" src="${THUMBS[k] || ''}"><b>${esc(U[k].short)}</b><span class="c">${U[k].cost} €</span></button>`).join('');
    $('tray').querySelectorAll('.unit').forEach(b => b.onclick = () => pickUnit(b.dataset.u));
    lastTray = ''; hud();
  }
  function updateTray() {
    $('tray').querySelectorAll('.unit').forEach(b => {
      const k = b.dataset.u, un = prog().units[k];
      b.classList.toggle('locked', !un); b.classList.toggle('poor', un && S.money < U[k].cost); b.classList.toggle('on', S.placing === k);
      b.querySelector('.c').textContent = un ? U[k].cost + ' €' : 'Shop';
    });
  }
  function pickUnit(k) {
    SFX.init();
    if (!prog().units[k]) { openLaptop(null, k); return; }
    if (S.money < U[k].cost && S.placing !== k) { toast('Nicht genug Einsatzmittel für ' + U[k].name); return; }
    SFX.click(); GAME.setPlacing(k);
    if (S.placing) toast('Klicke auf ein freies Feld neben der Straße · Rechtsklick oder Esc bricht ab');
  }
  $('bNext').onclick = () => { SFX.init(); GAME.startWave(); hud(); };
  $('bSpeed').onclick = () => { SFX.click(); GAME.setSpeed(S.speed === 1 ? 2 : S.speed === 2 ? 3 : 1); hud(); };
  $('bPause').onclick = () => openPause();
  $('bLaptop').onclick = () => openLaptop(null);

  // ---------- Auswahl-Panel ----------
  const MODES = [['first', 'Vorderster'], ['strong', 'Stärkster'], ['near', 'Nächster']];
  function renderSel() {
    const t = S.selected, P = $('selPanel');
    if (!t || !inGame) { P.classList.add('hidden'); return; }
    const d = U[t.type], st = GAME.stat(t), nx = t.lvl < 4 ? GAME.stat({ type: t.type, lvl: t.lvl + 1 }) : null;
    const row = (l, v, n) => `<div class="sr"><span>${l}</span><b>${v}${n ? ` <i>→ ${n}</i>` : ''}</b></div>`;
    const f1 = v => (Math.round(v * 10) / 10).toLocaleString('de-DE');
    let rows = '';
    if (d.type === 'water') rows += row('Wasserdruck', f1(st.dmg) + '/s', nx && f1(nx.dmg)) + row('Bremswirkung', Math.round(st.slow * 100) + ' %', nx && Math.round(nx.slow * 100) + ' %');
    else if (d.type === 'gas') rows += row('Reizgas', f1(st.dmg) + '/s', nx && f1(nx.dmg)) + row('Wolke', f1(st.splash) + ' m', nx && f1(nx.splash)) + row('Bremswirkung', Math.round(st.slow * 100) + ' %', nx && Math.round(nx.slow * 100) + ' %');
    else rows += row('Durchsetzung', f1(st.dmg), nx && f1(nx.dmg)) + row('Tempo', f1(st.rate) + '/s', nx && f1(nx.rate));
    if (d.type === 'melee') rows += row('Aufhalten', f1(st.stun) + ' s', nx && f1(nx.stun));
    rows += row('Reichweite', f1(st.range) + ' m', nx && f1(nx.range));
    rows += row('Bisher bewirkt', fmt(t.dealt || 0));
    const c = t.lvl < 4 ? GAME.upCost(t) : 0;
    P.innerHTML = `<h3>${esc(d.name)}</h3><div class="lv">Stufe ${t.lvl} von 4</div>${rows}
      <div class="modes">${MODES.map(([m, l]) => `<button data-m="${m}" class="${t.mode === m ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="bt"><button class="up" id="selUp" ${t.lvl >= 4 || S.money < c ? 'disabled' : ''}>${t.lvl >= 4 ? 'Voll ausgebildet' : 'Ausbilden · ' + c + ' €'}</button>
      <button id="selSell">Abziehen +${fmt(t.spent * .65)} €</button><button id="selClose">Schließen</button></div>`;
    P.classList.remove('hidden');
    P.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { t.mode = b.dataset.m; SFX.click(); renderSel(); });
    $('selUp').onclick = () => GAME.upgrade(t);
    $('selSell').onclick = () => GAME.sell(t);
    $('selClose').onclick = () => GAME.select(null);
  }
  function updateSelCosts() { const t = S.selected, b = $('selUp'); if (b && t && t.lvl < 4) b.disabled = S.money < GAME.upCost(t); }

  // ---------- Hinweise ----------
  function toast(msg, bad) {
    const d = document.createElement('div'); d.textContent = msg; if (bad) d.style.borderColor = 'var(--red)';
    $('toast').appendChild(d); while ($('toast').children.length > 3) $('toast').firstChild.remove();
    setTimeout(() => d.remove(), 2600);
  }
  let banT = 0;
  function banner(t, sub) {
    const b = $('banner'); b.innerHTML = esc(t) + (sub ? '<small>' + esc(sub) + '</small>' : ''); b.classList.add('on');
    clearTimeout(banT); banT = setTimeout(() => b.classList.remove('on'), 2600);
  }

  // ---------- Pause ----------
  function openPause() {
    if (!inGame || S.over) return;
    SFX.click(); GAME.pause(true); GAME.setPlacing(null); backTo = 'pause'; show('pause');
  }
  $('pResume').onclick = () => { SFX.click(); GAME.pause(false); show(null); };
  $('pSave').onclick = () => {
    const r = GAME.serializeRun(); if (!r) return;
    slot().run = r; persist();
    toast('Einsatz gespeichert · Welle ' + (r.wave + 1) + ' wird beim Laden neu gestartet');
  };
  $('pSettings').onclick = () => { SFX.click(); backTo = 'pause'; show('settings'); };
  $('pRestart').onclick = () => dialog('Level neu starten?', 'Der aktuelle Fortschritt in diesem Level geht verloren.', { cancel: true, ok: 'Neu starten', back: 'pause', cb: v => { if (v) { slot().run = null; persist(); play(levelNow); } } });
  $('pQuit').onclick = () => dialog('Zum Hauptmenü?', 'Möchtest du den Einsatz vorher speichern? Beim Laden geht es mit der aktuellen Welle weiter.', { cancel: true, cancelText: 'Ohne Speichern', ok: 'Speichern & beenden', back: 'pause', cb: v => {
    if (v) { const r = GAME.serializeRun(); if (r) { slot().run = r; persist(); } }
    toMenu();
  } });

  // ---------- Ergebnis ----------
  GAME.hooks.end = (win, stars, st) => {
    const p = prog(), L = st.level;
    let reward;
    if (win) {
      const first = p.stars[L] === 0;
      reward = Math.round((150 + L * 90 + stars * 60) * (first ? 1 : .55));
      p.stars[L] = Math.max(p.stars[L], stars);
      p.unlocked = Math.max(p.unlocked, Math.min(LEVELS.length - 1, L + 1));
      if (L === LEVELS.length - 1) p.unlocked = LEVELS.length - 1;
      p.stats.wins++;
    } else { reward = 12 * st.wave + 20; p.stats.losses++; }
    p.budget += reward; p.stats.arrests += st.arrests; p.stats.leaks += st.leaks; p.stats.earned += reward;
    slot().run = null; persist();
    $('rTitle').textContent = win ? 'Einsatz erfolgreich!' : 'Einsatz gescheitert';
    $('rStars').innerHTML = [0, 1, 2].map(i => `<span class="${i < stars ? 'on' : ''}">★</span>`).join('');
    $('rText').textContent = (win ? 'Die Lage ist unter Kontrolle. ' : 'Die Hooligans haben die Absperrung durchbrochen (Welle ' + st.wave + '). ') +
      st.arrests + ' Festnahmen · ' + st.leaks + ' Durchbrüche · Etat +' + fmt(reward) + ' € (jetzt ' + fmt(p.budget) + ' €)';
    $('rNext').classList.toggle('hidden', !win || L >= LEVELS.length - 1);
    $('rNext').onclick = () => play(L + 1);
    $('rRetry').onclick = () => play(L);
    $('rShop').onclick = () => openLaptop('result');
    $('rMenu').onclick = () => toMenu();
    backTo = 'result';
    show('result');
  };
  GAME.hooks.hud = hud;
  GAME.hooks.toast = toast;
  GAME.hooks.banner = banner;
  GAME.hooks.select = t => { if (t) renderSel(); else $('selPanel').classList.add('hidden'); };

  // ---------- Laptop ----------
  let lapReturn = null, lapTab = 'units', lapFocus = null;
  (function keyboard() {
    const rows = [15, 15, 15, 15];
    let h = '';
    rows.forEach((n, r) => { for (let i = 0; i < n; i++) h += '<i></i>'; });
    h += '<i class="w2"></i><i></i><i></i><i class="w6"></i><i></i><i></i><i></i><i class="w2"></i>';
    $('kb').innerHTML = h;
  })();
  function openLaptop(ret, focus) {
    SFX.init(); SFX.click();
    lapReturn = ret; lapFocus = focus || null;
    if (inGame && !S.over) GAME.pause(true);
    if (focus) lapTab = 'units';
    screens.forEach(s => $(s).classList.add('hidden'));
    $('tray').classList.add('hidden'); $('selPanel').classList.add('hidden');
    $('laptopWrap').classList.remove('hidden');
    renderShop(); tickClock();
    if (focus) setTimeout(() => { const el = $('shopGrid').querySelector('[data-id="' + focus + '"]'); el && el.scrollIntoView({ block: 'center' }); el && (el.style.outline = '3px solid #f2c500'); }, 80);
  }
  function closeLaptop() {
    SFX.click();
    $('laptopWrap').classList.add('hidden');
    if (lapReturn) show(lapReturn);
    else { show(null); if (inGame) { GAME.pause(false); renderTray(); } }
  }
  $('lapClose').onclick = closeLaptop;
  function tickClock() { const d = new Date(); $('clock').textContent = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }
  setInterval(tickClock, 15000);
  $('shopNav').querySelectorAll('button').forEach(b => b.onclick = () => { lapTab = b.dataset.tab; SFX.click(); renderShop(); });
  function bars(k) {
    const d = U[k], dps = d.type === 'water' ? d.dmg : d.type === 'gas' ? d.dmg * 2.5 : d.dmg * d.rate * (d.splash ? 1.6 : 1);
    const v = [['Wirkung', Math.min(1, dps / 60)], ['Reichweite', d.range / 21], ['Kontrolle', d.slow ? d.slow : d.stun ? .45 : .1]];
    return '<div class="bars">' + v.map(([l, x]) => `${l}<span><i style="width:${Math.round(x * 100)}%"></i></span>`).join('') + '</div>';
  }
  const GEARICON = { helm: 'M12 3a8 8 0 00-8 8v3h16v-3a8 8 0 00-8-8zM3 15h18v3H3z', radio: 'M8 2h2v5h6a2 2 0 012 2v11a2 2 0 01-2 2H8a2 2 0 01-2-2V9a2 2 0 012-2zm1 9v2h6v-2zm0 4v2h6v-2z', euro: 'M15 5a7 7 0 00-6.7 5H6v2h2v1H6v2h2.3A7 7 0 0015 20v-2a5 5 0 01-4.6-3H14v-2h-4v-1h4v-2h-3.6A5 5 0 0115 7z', fence: 'M3 6h2v13H3zm16 0h2v13h-2zM5 8h14v2H5zm0 6h14v2H5zM8 10h1v4H8zm4 0h1v4h-1zm4 0h1v4h-1z', star: 'M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 18l-6.3 3.5 1.6-7.2L2 9.6 9 9z', coin: 'M12 3a9 9 0 100 18 9 9 0 000-18zm1 4v1.1c1.6.3 2.7 1.4 2.8 2.9h-2a1.2 1.2 0 00-1.3-1c-.9 0-1.4.4-1.4 1 0 .7.7.9 2 1.2 1.9.4 3 1.2 3 2.8 0 1.5-1.1 2.6-2.9 2.9V17h-2v-1.1c-1.8-.3-3-1.5-3-3.1h2c.1.8.7 1.3 1.8 1.3 1 0 1.5-.4 1.5-1 0-.7-.6-.9-2-1.3-1.8-.4-2.9-1.1-2.9-2.7 0-1.4 1-2.5 2.6-2.8V7z' };
  function renderShop() {
    const p = prog();
    $('shopBudget').textContent = fmt(p.budget) + ' €';
    $('shopNav').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === lapTab));
    const G = $('shopGrid');
    if (lapTab === 'units') {
      G.innerHTML = ORDER.map(k => {
        const d = U[k], own = p.units[k];
        return `<div class="item" data-id="${k}"><img alt="${esc(d.name)}" src="${THUMBS[k] || ''}"><div class="ib"><b>${esc(d.name)}</b><p>${esc(d.desc)}</p>${bars(k)}
          <div class="buy"><span class="pr">${own ? 'Im Einsatz: ' + d.cost + ' €' : fmt(d.unlock) + ' €'}</span>${own ? '<span class="own">✓ freigeschaltet</span>' : `<button data-buy="${k}" ${p.budget < d.unlock ? 'disabled' : ''}>Kaufen</button>`}</div></div></div>`;
      }).join('');
    } else if (lapTab === 'gear') {
      G.innerHTML = DATA.GEAR.map(g => {
        const l = p.gear[g.id] || 0, c = g.cost(l), max = l >= g.max;
        return `<div class="item" data-id="${g.id}"><img alt="" src="${gearImg(g)}"><div class="ib"><b>${esc(g.name)}</b><p>${esc(g.desc)}</p>
          <div class="lvd">${Array.from({ length: g.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div>
          <div class="buy"><span class="pr">${max ? 'Maximum' : fmt(c) + ' €'}</span>${max ? '<span class="own">✓</span>' : `<button data-gear="${g.id}" ${p.budget < c ? 'disabled' : ''}>Kaufen</button>`}</div></div></div>`;
      }).join('');
    } else {
      const s = p.stats, stars = p.stars.reduce((a, b) => a + b, 0);
      const en = ['hool', 'ultra', 'brute', 'pyro', 'block', 'boss'];
      G.innerHTML = `<div class="akte"><table>
        <tr><td>Einsatzleitung</td><td>${esc(slot().name)}</td></tr>
        <tr><td>Sterne</td><td>${stars} / 15</td></tr>
        <tr><td>Erfolgreiche Einsätze</td><td>${s.wins}</td></tr>
        <tr><td>Gescheiterte Einsätze</td><td>${s.losses}</td></tr>
        <tr><td>Festnahmen gesamt</td><td>${fmt(s.arrests)}</td></tr>
        <tr><td>Durchbrüche gesamt</td><td>${fmt(s.leaks)}</td></tr>
        <tr><td>Etat erhalten</td><td>${fmt(s.earned)} €</td></tr></table></div>` +
        en.map(k => { const e = DATA.ENEMIES[k]; return `<div class="item"><img alt="" src="${THUMBS['e_' + k] || ''}"><div class="ib"><b>${esc(e.name)}</b><p>${{ hool: 'Standard-Randalierer im Fanmarsch.', ultra: 'Schnell, mit Fahnen und Gesängen.', brute: 'Kräftig und zäh, zählt doppelt.', pyro: 'Wirft Bengalos und blendet deine Einheiten.', block: 'Vermummt mit Transparent, steckt 35 % weg.', boss: 'Treibt seine Leute mit dem Megafon an.' }[k]}</p><div class="bars">Widerstand<span><i style="width:${Math.min(100, e.hp / 9.5)}%"></i></span>Tempo<span><i style="width:${e.speed / 3.6 * 100}%"></i></span></div></div></div>`; }).join('');
    }
    G.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
      const k = b.dataset.buy, c = U[k].unlock;
      if (p.budget < c) return;
      p.budget -= c; p.units[k] = true; persist(); SFX.coin(); toast(U[k].name + ' freigeschaltet!'); renderShop(); lastTray = '';
    });
    G.querySelectorAll('[data-gear]').forEach(b => b.onclick = () => {
      const g = DATA.GEAR.find(x => x.id === b.dataset.gear), l = p.gear[g.id] || 0, c = g.cost(l);
      if (p.budget < c || l >= g.max) return;
      p.budget -= c; p.gear[g.id] = l + 1; persist(); SFX.coin(); toast(g.name + ' Stufe ' + (l + 1)); renderShop();
    });
  }
  const gearCache = {};
  function gearImg(g) {
    if (gearCache[g.id]) return gearCache[g.id];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d4f9e"/><stop offset="1" stop-color="#0a2350"/></linearGradient></defs><rect width="120" height="90" fill="url(#a)"/><circle cx="60" cy="45" r="30" fill="#fff" opacity=".1"/><g transform="translate(36 21) scale(2)"><path d="${GEARICON[g.icon]}" fill="#f4f6fb"/></g></svg>`;
    return gearCache[g.id] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  // ---------- Tasten ----------
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    if (!$('laptopWrap').classList.contains('hidden')) { if (e.key === 'Escape' || e.code === 'KeyL') closeLaptop(); return; }
    if (!inGame) return;
    const playing = $('pause').classList.contains('hidden') && $('result').classList.contains('hidden') && $('dialog').classList.contains('hidden') && $('settings').classList.contains('hidden');
    if (e.key === 'Escape') {
      if (!playing) { if (!$('pause').classList.contains('hidden')) $('pResume').click(); else if (!$('settings').classList.contains('hidden')) show('pause'); return; }
      if (S.placing) { GAME.setPlacing(null); return; }
      if (S.selected) { GAME.select(null); return; }
      openPause(); return;
    }
    if (!playing) return;
    if (e.code === 'Space') { e.preventDefault(); $('bNext').click(); }
    else if (e.code === 'KeyT') $('bSpeed').click();
    else if (e.code === 'KeyL') openLaptop(null);
    else if (e.code === 'KeyP') openPause();
    else if (/^Digit[1-6]$/.test(e.code)) pickUnit(ORDER[+e.code.slice(5) - 1]);
    else if (e.code === 'KeyU' && S.selected) GAME.upgrade(S.selected);
    else if ((e.code === 'Delete' || e.code === 'Backspace') && S.selected) GAME.sell(S.selected);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && inGame && !S.over && !S.paused) openPause(); });

  // Level-Index merken
  const _start = GAME.startLevel;
  GAME.startLevel = (i, run) => { levelNow = i; GAME.S.levelIdx = i; return _start(i, run); };

  // ---------- Hot-Reload-Zustand ----------
  window.claude?.hot?.snapshot?.(() => ({ store, run: inGame ? GAME.serializeRun() : null }));

  // ---------- Start ----------
  let THUMBS = {};
  function boot(data) {
    const steps = [['Baue Szene …', 20], ['Erzeuge Texturen …', 45], ['Rüste Einheiten aus …', 75], ['Bereit', 100]];
    let i = 0;
    const next = () => {
      const [t, p] = steps[i]; $('ldt').textContent = t; $('ldb').style.width = p + '%';
      setTimeout(() => {
        try {
          if (i === 0) { GAME.init(); GAME.applySettings(SET); $('fps').classList.toggle('hidden', !SET.fps); }
          if (i === 1) GAME.startDemo(0);
          if (i === 2) THUMBS = GAME.thumbnails();
        } catch (err) { $('ldt').textContent = 'Fehler beim Laden: ' + err.message; console.error(err); return; }
        i++;
        if (i < steps.length) next();
        else {
          $('loading').classList.add('hidden'); show('menu'); updateMenu();
          if (data && data.store && data.store.slots) { store = data.store; save(KEY, store); updateMenu(); if (data.run && slot()) { slot().run = data.run; play(data.run.level, data.run); } }
        }
      }, 30);
    };
    next();
  }
  if (!window.THREE) { $('ldt').textContent = '3D-Engine konnte nicht geladen werden. Bitte Internetverbindung prüfen.'; return; }
  const H = window.claude?.hot;
  if (H?.ready) H.ready(boot); else boot(H?.data ?? null);
})();
