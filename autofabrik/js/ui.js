'use strict';
// ===== Benutzeroberfläche: HUD, Computer, Menüs =====
const UI = {
  modal: null, tab: 'start', cart: {}, open: false, menuOpen: false, lastHud: '',
  init() {
    this.m = $('#modal'); this.mb = $('#mbody');
    this.m.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) { AudioSys.play('click'); this.act(b.dataset, b); } });
    $('#menu').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) { AudioSys.init(); AudioSys.play('click'); this.act(b.dataset, b); } });
    $('#mclose').onclick = () => this.close();
  },
  isBlocking() { return this.open || this.menuOpen; },
  // ---------- HUD ----------
  hud() {
    const need = xpNeed(S.level);
    $('#money').textContent = fmt(S.money);
    $('#money').classList.toggle('neg', S.money < 0);
    $('#lvl').textContent = 'Level ' + S.level;
    $('#xpb').style.width = clamp(S.xp / need * 100, 0, 100) + '%';
    const h = Math.floor(S.time), mi = Math.floor((S.time - h) * 60 / 10) * 10;
    $('#clock').textContent = `Tag ${S.day} · ${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
    $('#objt').textContent = updateObjective();
    const c = R.player.carry;
    const ce = $('#carry');
    if (c.n) { ce.style.display = 'flex'; ce.innerHTML = `<b>${c.n} / ${carryCap()}</b> ${esc(ITEMS[c.type].name)} <span class="k">Q</span> ablegen`; } else ce.style.display = 'none';
    // Statuszeile für Lieferungen
    const bits = [];
    if (R.truck) bits.push(R.truck.phase === 'unload' ? 'LKW lädt ab' : 'LKW unterwegs');
    else if (S.deliveries.length && S.hall) bits.push('Lieferung wird vorbereitet');
    if (R.van) bits.push('Transporter holt ab');
    else if (S.hall && STORES.versand.n) bits.push('Abholung in ' + Math.ceil(S.vTimer) + ' s');
    if (S.contracts.length) bits.push(S.contracts.map(k => `${ITEMS[k.item].name} ${k.done}/${k.qty}`).join(' · '));
    if (S.job) bits.push(`Job: ${JOB_TYPES[S.job.k].name} ${S.job.done}/${S.job.n}`);
    const st = bits.join('  |  ');
    if (st !== this.lastHud) { this.lastHud = st; $('#status').textContent = st; $('#status').style.display = st ? 'block' : 'none'; }
  },
  prompt(p, prog) {
    const el = $('#prompt');
    if (!p) { el.style.display = 'none'; return; }
    el.style.display = 'flex'; el.classList.toggle('dim', !!p.dim);
    const k = p.hold ? 'E' : p.key;
    $('#pkey').textContent = k || '·'; $('#pkey').style.display = k ? '' : 'none';
    $('#ptext').textContent = p.text + (p.hold ? ' (halten)' : '');
    $('#palt').innerHTML = p.alt ? `<span class="k">${p.alt.key}</span>${esc(p.alt.text)}` : '';
    $('#pbar').style.display = p.hold ? 'block' : 'none';
    $('#pbari').style.width = (prog || 0) * 100 + '%';
    $('#tE').classList.toggle('lit', !!k);
  },
  toast(msg, type = 'info') {
    const d = document.createElement('div'); d.className = 'toast ' + type; d.textContent = msg;
    $('#toasts').prepend(d);
    while ($('#toasts').children.length > 4) $('#toasts').lastChild.remove();
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 500); }, 4200);
  },
  float(pos, text, color) {
    const d = document.createElement('div'); d.className = 'float'; d.textContent = text; d.style.color = color || '#fff';
    $('#floats').appendChild(d); R.floats.push({ d, pos: pos.clone(), t: 0 });
  },
  updateFloats(dt) {
    for (const f of R.floats.slice()) {
      f.t += dt; f.pos.y += dt * 0.8;
      const v = f.pos.clone().project(camera);
      if (v.z > 1 || f.t > 1.8) { f.d.remove(); R.floats.splice(R.floats.indexOf(f), 1); continue; }
      f.d.style.transform = `translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-50%)`;
      f.d.style.opacity = clamp(2 - f.t * 1.2, 0, 1);
    }
  },
  levelUp(l, un) {
    const b = $('#lvlup'); b.innerHTML = `<div class="big">Level ${l}!</div>${un.length ? '<div>Neu freigeschaltet: ' + un.map(esc).join(', ') + '</div>' : '<div>Weiter so!</div>'}`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  },
  // ---------- Fenster ----------
  show(title, html, cls = '') {
    this.open = true; this.m.className = 'screen show ' + cls; $('#mtitle').textContent = title; this.mb.innerHTML = html;
    if (document.pointerLockElement) document.exitPointerLock();
  },
  close() { this.open = false; this.m.className = 'screen'; this.view = null; if (this.backTo) { const f = this.backTo; this.backTo = null; f(); } },
  confirm(text, yes) {
    this.show('Bestätigen', `<p class="lead">${esc(text)}</p><div class="row end"><button class="btn ghost" data-a="close">Abbrechen</button><button class="btn" data-a="yes">Ja, machen</button></div>`, 'small');
    this._yes = yes;
  },
  // ---------- Computer ----------
  openPC(tab) { if (tab) this.tab = tab; this.view = 'pc'; this.renderPC(); },
  renderPC() {
    const tabs = [['start', 'Übersicht'], ['immo', 'Immobilien'], ['haendler', 'Händler'], ['masch', 'Maschinen'], ['auftr', 'Aufträge'], ['personal', 'Personal'], ['upg', 'Upgrades'], ['stat', 'Statistik']];
    const body = this['pc_' + this.tab]();
    this.show('TEILEWERK OS', `<div class="pc"><nav>${tabs.map(([k, n]) => `<button class="tab ${this.tab === k ? 'on' : ''}" data-a="tab" data-t="${k}">${n}</button>`).join('')}</nav><section><div class="pchead"><span>Kontostand <b>${fmt(S.money)}</b></span><span>Level ${S.level}</span><span>Tag ${S.day}</span></div>${body}</section></div>`, 'pcwin');
  },
  pc_start() {
    const o = updateObjective();
    return `<h2>Willkommen, Chef!</h2><p class="lead">${esc(o)}</p>
    <div class="cards">
      <div class="card"><h3>Werkstatt</h3><p>${S.stats.repaired} Autos repariert. ${S.mechs ? S.mechs + ' Mechaniker helfen dir.' : 'Mechaniker kannst du ab Level ' + MECH.lvl + ' einstellen.'}</p></div>
      <div class="card"><h3>Lagerhalle</h3><p>${S.hall ? (S.hall > 1 ? 'Ausgebaut – 10 Bauplätze.' : 'Gekauft – 4 Bauplätze, 4 Regalplätze.') : 'Noch nicht gekauft. Preis ' + fmt(HALL_PRICE) + ' (ab Level ' + HALL_LVL + ').'}</p></div>
      <div class="card"><h3>Produktion</h3><p>${R.machines.filter(Boolean).length} Maschinen, ${S.stats.produced} Teile gefertigt, ${S.workers} Lagerarbeiter.</p></div>
      <div class="card"><h3>Aufträge</h3><p>${S.contracts.length ? S.contracts.map(c => `${c.done}/${c.qty} ${esc(ITEMS[c.item].name)} für ${esc(c.company)}`).join('<br>') : 'Keine laufenden Aufträge.'}</p></div>
    </div>
    <h3>So funktioniert die Fabrik</h3>
    <ol class="steps"><li>Rohstoffe beim <b>Händler</b> bestellen – ein LKW liefert sie in die <b>Anlieferung</b>.</li><li>Paletten tragen und ins <b>Lagerregal</b> einlagern.</li><li>Material links in die <b>Maschine</b> legen, fertige Teile rechts abholen.</li><li>Teile in den <b>Versand</b> bringen – der Transporter holt ab und du bekommst Geld.</li></ol>`;
  },
  pc_immo() {
    const h = S.hall;
    return `<h2>Immobilien</h2>
    <div class="cards">
      <div class="card ${h ? 'owned' : ''}"><h3>Kleine Werkstatt</h3><p>Deine erste Werkstatt mit Hebebühne, PC und Auftragstafel.</p><div class="tag ok">Gehört dir</div></div>
      <div class="card ${h ? 'owned' : ''}"><h3>Lagerhalle (44 × 30 m)</h3><p>Große Halle mit Anlieferung, Versand, 4 Maschinenplätzen und 4 Regalplätzen. Schaltet Händler, Maschinen und Arbeiter frei.</p>
        ${h ? '<div class="tag ok">Gehört dir</div>' : `<div class="price">${fmt(HALL_PRICE)}</div>${S.level < HALL_LVL ? `<div class="tag lock">Ab Level ${HALL_LVL}</div>` : `<button class="btn" data-a="buyHall" ${S.money < HALL_PRICE ? 'disabled' : ''}>Halle kaufen</button>`}`}</div>
      <div class="card ${h > 1 ? 'owned' : ''}"><h3>Hallenausbau</h3><p>Alle 10 Maschinenplätze, 9 Regalplätze und bis zu 6 Lagerarbeiter.</p>
        ${h > 1 ? '<div class="tag ok">Ausgebaut</div>' : `<div class="price">${fmt(EXPAND_PRICE)}</div>${!h ? '<div class="tag lock">Erst Halle kaufen</div>' : S.level < EXPAND_LVL ? `<div class="tag lock">Ab Level ${EXPAND_LVL}</div>` : `<button class="btn" data-a="expand" ${S.money < EXPAND_PRICE ? 'disabled' : ''}>Ausbauen</button>`}`}</div>
    </div>`;
  },
  pc_haendler() {
    if (!S.hall) return `<h2>Händler</h2><p class="lead">Händler liefern nur an eine Lagerhalle. Kauf zuerst die Halle unter „Immobilien“.</p>`;
    const capT = upv('truck'), n = Object.values(this.cart).reduce((a, b) => a + b, 0);
    const cost = Object.entries(this.cart).reduce((a, [k, q]) => a + priceOf(k) * q, 0);
    const queued = S.deliveries.reduce((a, d) => a + Object.values(d.items).reduce((x, y) => x + y, 0), 0);
    const tr = TRADERS.map(t => {
      const lock = S.level < t.lvl;
      return `<div class="card trader ${lock ? 'locked' : ''}"><h3>${esc(t.name)}</h3><p>${esc(t.desc)}</p>${lock ? `<div class="tag lock">Ab Level ${t.lvl}</div>` : t.items.map(k => {
        const m = S.prices[k] || 1, tr2 = m < 0.95 ? '<span class="down">günstig</span>' : m > 1.08 ? '<span class="up">teuer</span>' : '<span>normal</span>';
        return `<div class="irow"><span class="iname">${esc(ITEMS[k].name)}<small>${fmt(priceOf(k))} / Palette · ${tr2}</small></span><span class="qty"><button class="btn sm ghost" data-a="q" data-k="${k}" data-d="-1">−</button><b>${this.cart[k] || 0}</b><button class="btn sm ghost" data-a="q" data-k="${k}" data-d="1">+</button><button class="btn sm ghost" data-a="q" data-k="${k}" data-d="5">+5</button></span></div>`;
      }).join('')}</div>`;
    }).join('');
    return `<h2>Händler</h2><p class="lead">Rohstoffe bestellen. Ein LKW bringt bis zu ${capT} Paletten pro Fahrt in die Anlieferung (Lieferpauschale ${fmt(DELIVERY_FEE)}). Preise ändern sich täglich.</p>
    <div class="cards">${tr}</div>
    <div class="cart"><span>Warenkorb: <b>${n} / ${capT}</b> Paletten · ${fmt(cost + (n ? DELIVERY_FEE : 0))}</span><span class="mute">Anlieferung frei: ${STORES.delivery.free()} · unterwegs: ${queued}</span><button class="btn ghost" data-a="cartClear">Leeren</button><button class="btn" data-a="order" ${!n ? 'disabled' : ''}>Bestellen</button></div>`;
  },
  pc_masch() {
    const rows = Object.entries(MACHINES).map(([k, d]) => {
      const lock = S.level < d.lvl, inv = S.inv[k] || 0;
      const rec = Object.entries(d.in).map(([t, q]) => q + '× ' + ITEMS[t].name).join(' + ') + ' → ' + Object.entries(d.out).map(([t, q]) => q + '× ' + ITEMS[t].name).join(' + ');
      return `<div class="card mach ${lock ? 'locked' : ''}"><h3>${esc(d.name)}</h3><p>${esc(d.desc)}</p><p class="rec">${esc(rec)} · ${d.time} s</p>
      ${lock ? `<div class="tag lock">Freischaltung ab Level ${d.lvl}</div>` : `<div class="row"><span class="price">${fmt(d.price)}</span>${inv ? `<span class="tag ok">${inv}× im Inventar</span>` : ''}<button class="btn" data-a="buyM" data-k="${k}" ${!S.hall || S.money < d.price ? 'disabled' : ''}>Kaufen</button></div>`}</div>`;
    }).join('');
    return `<h2>Maschinen</h2><p class="lead">${S.hall ? 'Gekaufte Maschinen stellst du in der Halle an einem gelben Bauplatz auf (E).' : 'Maschinen brauchen die Lagerhalle.'}</p><div class="cards">${rows}</div>`;
  },
  pc_auftr() {
    if (!S.hall) return `<h2>Kundenaufträge</h2><p class="lead">Autohersteller bestellen bei dir, sobald du eine Lagerhalle mit Produktion hast.</p>`;
    const cur = S.contracts.map(c => `<div class="card owned"><h3>${esc(c.company)}</h3><p>${c.qty}× ${esc(ITEMS[c.item].name)} · Frist: Ende Tag ${c.deadline}</p><div class="bar"><i style="width:${c.done / c.qty * 100}%"></i></div><p>${c.done} / ${c.qty} geliefert · Belohnung <b>${fmt(c.reward)}</b></p></div>`).join('') || '<p class="mute">Keine laufenden Aufträge.</p>';
    const off = S.offers.map(o => `<div class="card"><h3>${esc(o.company)}</h3><p>${o.qty}× ${esc(ITEMS[o.item].name)} in ${o.days} ${o.days > 1 ? 'Tagen' : 'Tag'}</p><p>Belohnung <b>${fmt(o.reward)}</b> (Marktwert ${fmt(marketOf(o.item) * o.qty)}) · +${o.xp} XP</p><button class="btn" data-a="offer" data-k="${o.id}" ${S.contracts.length >= 3 ? 'disabled' : ''}>Annehmen</button></div>`).join('') || '<p class="mute">Morgen gibt es neue Angebote.</p>';
    return `<h2>Kundenaufträge</h2><p class="lead">Teile für Aufträge bringst du in den Versand – der Transporter liefert sie zuerst an den Kunden.</p><h3>Laufend (${S.contracts.length}/3)</h3><div class="cards">${cur}</div><h3>Angebote</h3><div class="cards">${off}</div>
    <h3>Marktpreise heute</h3><div class="mkt">${Object.keys(ITEMS).filter(k => ITEMS[k].kind === 'prod').map(k => `<span>${esc(ITEMS[k].name)} <b>${fmt(marketOf(k))}</b></span>`).join('')}</div>`;
  },
  pc_personal() {
    const row = (kind, d, n, max, txt) => `<div class="card"><h3>${kind === 'mech' ? 'Mechaniker' : 'Lagerarbeiter'}</h3><p>${txt}</p><p>Einstellung ${fmt(d.hire)} · Lohn ${fmt(d.wage)} pro Tag</p><p>Angestellt: <b>${n} / ${max}</b> ${R.npcs.filter(x => x.kind === kind).map(x => esc(x.name)).join(', ')}</p>
      ${S.level < d.lvl ? `<div class="tag lock">Ab Level ${d.lvl}</div>` : `<div class="row"><button class="btn" data-a="hire" data-k="${kind}" ${n >= max || S.money < d.hire || (kind === 'work' && !S.hall) ? 'disabled' : ''}>Einstellen</button><button class="btn ghost" data-a="fire" data-k="${kind}" ${!n ? 'disabled' : ''}>Entlassen</button></div>`}</div>`;
    return `<h2>Personal</h2><p class="lead">Löhne werden jeden Morgen um 6 Uhr bezahlt.</p><div class="cards">
      ${row('mech', MECH, S.mechs, 2, 'Repariert Autos in der Werkstatt, während du in der Halle arbeitest.')}
      ${row('work', WORKER, S.workers, S.hall >= 2 ? 6 : 3, 'Lagert Lieferungen ein, versorgt Maschinen und bringt fertige Teile in den Versand.')}</div>`;
  },
  pc_upg() {
    const rows = Object.entries(UPG).map(([k, u]) => {
      const lv = S.up[k], maxed = lv >= u.vals.length - 1, cost = u.cost[lv + 1];
      const lock = u.hall && !S.hall;
      return `<div class="card"><h3>${esc(u.name)}</h3><p>${esc(u.desc)}</p><p>Jetzt: <b>${u.fmt(u.vals[lv])}</b>${maxed ? '' : ' → ' + u.fmt(u.vals[lv + 1])}</p><div class="pips">${u.vals.map((_, i) => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('')}</div>
      ${maxed ? '<div class="tag ok">Maximal</div>' : lock ? '<div class="tag lock">Braucht Halle</div>' : `<button class="btn" data-a="upg" data-k="${k}" ${S.money < cost ? 'disabled' : ''}>${fmt(cost)}</button>`}</div>`;
    }).join('');
    return `<h2>Upgrades</h2><div class="cards">${rows}</div>`;
  },
  pc_stat() {
    const s = S.stats, h = Math.floor(S.play / 3600), m = Math.floor(S.play / 60) % 60;
    const it = [['Verdient', fmt(s.earned)], ['Ausgegeben', fmt(s.spent)], ['Autos repariert', fmtN(s.repaired)], ['Teile produziert', fmtN(s.produced)], ['Teile verkauft', fmtN(s.sold)], ['Nebenjobs', fmtN(s.jobs)], ['Aufträge erfüllt', fmtN(s.contracts)], ['Spielzeit', `${h} h ${m} min`]];
    return `<h2>Statistik</h2><div class="stats">${it.map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join('')}</div>`;
  },
  // ---------- Auftragstafel ----------
  openJobs() {
    this.view = 'jobs';
    const cur = S.job ? `<div class="card owned"><h3>${esc(JOB_TYPES[S.job.k].name)}</h3><p>${esc(JOB_TYPES[S.job.k].desc)}</p><div class="bar"><i style="width:${S.job.done / S.job.n * 100}%"></i></div><p>${S.job.done} / ${S.job.n} erledigt · ${fmt(S.job.pay)} pro Stück + ${fmt(S.job.bonus)} Bonus</p></div>` : '';
    const offers = S.jobOffers.map((o, i) => `<div class="card"><h3>${esc(JOB_TYPES[o.k].name)}</h3><p>${esc(JOB_TYPES[o.k].desc)}</p><p>${o.n} Stück · ${fmt(o.pay)} pro Stück + <b>${fmt(o.bonus)}</b> Bonus</p><button class="btn" data-a="job" data-k="${i}" ${S.job ? 'disabled' : ''}>Annehmen</button></div>`).join('');
    this.show('Auftragstafel', `${cur ? '<h3>Aktueller Job</h3><div class="cards">' + cur + '</div>' : ''}<h3>Nebenjobs</h3><p class="lead">Kleine Aufträge für schnelles Geld. Die Ware liegt vor der Werkstatt.</p><div class="cards">${offers}</div>`);
  },
  // ---------- Bauplatz ----------
  openBuild(slot) {
    this.view = 'build'; this.slot = slot;
    const rows = Object.entries(MACHINES).map(([k, d]) => {
      const lock = S.level < d.lvl, inv = S.inv[k] || 0;
      const rec = Object.entries(d.in).map(([t, q]) => q + '× ' + ITEMS[t].name).join(' + ') + ' → ' + Object.entries(d.out).map(([t, q]) => q + '× ' + ITEMS[t].name).join(' + ');
      return `<div class="card mach ${lock ? 'locked' : ''}"><h3>${esc(d.name)}</h3><p class="rec">${esc(rec)}</p>${lock ? `<div class="tag lock">Ab Level ${d.lvl}</div>` : inv ? `<button class="btn" data-a="place" data-k="${k}">Aufstellen (${inv}× da)</button>` : `<button class="btn" data-a="buyPlace" data-k="${k}" ${S.money < d.price ? 'disabled' : ''}>Kaufen & aufstellen · ${fmt(d.price)}</button>`}</div>`;
    }).join('');
    this.show('Bauplatz ' + (slot + 1), `<p class="lead">Welche Maschine soll hier stehen?</p><div class="cards">${rows}</div>`);
  },
  openMachine(slot) {
    const m = R.machines[slot]; if (!m) return; this.view = 'mach'; this.slot = slot;
    const d = m.d, cost = Math.round(d.price * (m.lvl === 1 ? 0.6 : 1.2));
    const rec = Object.entries(d.in).map(([t, q]) => q + '× ' + ITEMS[t].name).join(' + ') + ' → ' + Object.entries(d.out).map(([t, q]) => q + '× ' + ITEMS[t].name).join(' + ');
    this.show(d.name, `<p class="lead">${esc(d.desc)}</p><div class="stats">
      <div><small>Rezept</small><b>${esc(rec)}</b></div><div><small>Dauer</small><b>${(d.time / m.speed()).toFixed(1)} s</b></div>
      <div><small>Stufe</small><b>${m.lvl} / 3</b></div><div><small>Gefertigt</small><b>${m.made}</b></div>
      <div><small>Eingang</small><b>${m.inS.n ? m.inS.types().map(t => m.inS.count(t) + '× ' + esc(ITEMS[t].name)).join(', ') : 'leer'}</b></div><div><small>Ausgang</small><b>${m.outS.n ? m.outS.types().map(t => m.outS.count(t) + '× ' + esc(ITEMS[t].name)).join(', ') : 'leer'}</b></div></div>
      <div class="row end">${m.lvl < 3 ? `<button class="btn" data-a="mUp" ${S.money < cost ? 'disabled' : ''}>Verbessern (+25 %) · ${fmt(cost)}</button>` : '<span class="tag ok">Maximale Stufe</span>'}<button class="btn ghost" data-a="mDel">Abbauen</button></div>`, 'small');
  },
  // ---------- Menüs ----------
  showMenu(mode) {
    this.menuOpen = true; this.menuMode = mode;
    const has = !!loadJSON('af_auto') || SLOTS.some(k => loadJSON(k));
    const main = mode === 'main';
    $('#menu').className = 'screen show ' + (main ? 'main' : 'pause');
    $('#menu').innerHTML = `<div class="mwrap">${main ? '<div class="logo"><div class="l1">TEILEWERK</div><div class="l2">Vom Schrauber zur Autoteile-Fabrik</div></div>' : '<div class="logo small"><div class="l1">Pause</div></div>'}
      <div class="mbtns">
        ${main ? `${has ? '<button class="btn big" data-a="continue">Weiterspielen</button>' : ''}<button class="btn big ${has ? 'ghost' : ''}" data-a="new">Neues Spiel</button>` : '<button class="btn big" data-a="resume">Weiterspielen</button><button class="btn big ghost" data-a="saves" data-m="save">Speichern</button>'}
        <button class="btn big ghost" data-a="saves" data-m="load">Laden</button>
        <button class="btn big ghost" data-a="settings">Einstellungen</button>
        <button class="btn big ghost" data-a="help">Steuerung & Hilfe</button>
        ${main ? '' : '<button class="btn big ghost" data-a="tomain">Hauptmenü</button>'}
      </div>${main ? '<p class="foot">Repariere Autos, kauf eine Lagerhalle, bestell Stahl und bau deine eigene Autoteile-Fabrik auf.</p>' : ''}</div>`;
    if (document.pointerLockElement) document.exitPointerLock();
  },
  hideMenu() { this.menuOpen = false; $('#menu').className = 'screen'; },
  openSaves(mode) {
    this.view = 'saves'; this.saveMode = mode;
    const fmtD = d => new Date(d).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const row = (k, name) => { const d = loadJSON(k); const info = d ? `Level ${d.S.level} · ${fmt(d.S.money)} · Tag ${d.S.day} · ${fmtD(d.date)}` : 'leer';
      return `<div class="slot"><div><b>${name}</b><small>${info}</small></div><div class="row">${mode === 'save' && k !== 'af_auto' ? `<button class="btn sm" data-a="doSave" data-k="${k}">Speichern</button>` : ''}${d ? `<button class="btn sm ${mode === 'save' ? 'ghost' : ''}" data-a="doLoad" data-k="${k}">Laden</button><button class="btn sm ghost" data-a="doDel" data-k="${k}">Löschen</button>` : ''}</div></div>`; };
    this.show(mode === 'save' ? 'Speichern' : 'Laden', `<div class="slots">${row('af_auto', 'Automatisch')}${SLOTS.map((k, i) => row(k, 'Spielstand ' + (i + 1))).join('')}</div>
      <h3>Spielstand-Code</h3><p class="mute">Zum Übertragen auf ein anderes Gerät: Code kopieren und dort einfügen.</p><textarea id="code" rows="3" placeholder="Code hier einfügen…"></textarea><div class="row end"><button class="btn ghost sm" data-a="codeCopy">Aktuellen Stand als Code</button><button class="btn sm" data-a="codeLoad">Code laden</button></div>`, 'small');
  },
  openSettings() {
    this.view = 'settings';
    const sel = (id, opts) => `<select id="s_${id}" data-set="${id}">${opts.map(([v, n]) => `<option value="${v}" ${String(SET[id]) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    const rng = (id, a, b, st) => `<input type="range" id="s_${id}" data-set="${id}" min="${a}" max="${b}" step="${st}" value="${SET[id]}"><output>${SET[id]}</output>`;
    const chk = (id) => `<input type="checkbox" id="s_${id}" data-set="${id}" ${SET[id] ? 'checked' : ''}>`;
    this.show('Einstellungen', `<div class="set">
      <label>Grafikqualität ${sel('quality', [['niedrig', 'Niedrig'], ['mittel', 'Mittel'], ['hoch', 'Hoch'], ['ultra', 'Ultra']])}</label>
      <label>Schatten ${chk('shadows')}</label>
      <label>Sichtfeld (FOV) ${rng('fov', 45, 90, 1)}</label>
      <label>Maus-Empfindlichkeit ${rng('sens', 0.3, 2.5, 0.1)}</label>
      <label>Kamera Y invertieren ${chk('invertY')}</label>
      <label>Lautstärke ${rng('volume', 0, 1, 0.05)}</label>
      <label>Musik ${rng('music', 0, 1, 0.05)}</label>
      <label>Länge eines Tages (Minuten) ${rng('dayMin', 6, 30, 1)}</label>
      <label>Touch-Steuerung ${sel('touch', [['auto', 'Automatisch'], ['an', 'Immer an'], ['aus', 'Aus']])}</label>
      <label>Automatisch speichern ${chk('autosave')}</label>
      <label>FPS anzeigen ${chk('showFps')}</label>
      </div><div class="row end"><button class="btn ghost" data-a="setReset">Zurücksetzen</button><button class="btn" data-a="close">Fertig</button></div>`, 'small');
    this.mb.querySelectorAll('[data-set]').forEach(el => el.addEventListener('input', () => {
      const k = el.dataset.set; let v = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
      SET[k] = v; if (el.nextElementSibling && el.nextElementSibling.tagName === 'OUTPUT') el.nextElementSibling.textContent = v;
      storeJSON('af_settings', SET); applySettings(); applyTouch();
    }));
  },
  openHelp() {
    this.view = 'help';
    this.show('Steuerung & Hilfe', `<div class="help"><div><h3>Tastatur & Maus</h3><ul>
      <li><b>W A S D</b> laufen · <b>Shift</b> rennen · <b>Leertaste</b> springen</li><li><b>Maus</b> Kamera drehen (ins Bild klicken) · <b>Mausrad</b> Zoom</li>
      <li><b>E</b> benutzen / nehmen / ablegen · bei Reparaturen <b>gedrückt halten</b></li><li><b>F</b> andere Ware wählen · <b>Q</b> Getragenes auf den Boden stellen</li><li><b>Tab</b> Computer öffnen (wenn du in der Nähe bist) · <b>Esc</b> Pause</li></ul></div>
      <div><h3>Controller & Touch</h3><ul><li>Linker Stick laufen, rechter Stick Kamera</li><li>A / ✕ benutzen · X / ▢ wechseln · B / ○ ablegen · Start Pause</li><li>Am Handy: links Stick, rechts wischen für Kamera, Knöpfe unten rechts</li></ul></div>
      <div><h3>Tipps</h3><ul><li>Bring eigene Teile (Reifen, Bremsscheiben, Auspuff …) mit zur Reparatur – das gibt einen dicken Bonus.</li><li>Kundenaufträge zahlen deutlich mehr als der Marktpreis.</li><li>Achte auf die Tagespreise beim Händler – manchmal ist Stahl im Angebot.</li><li>Lagerarbeiter versorgen Maschinen automatisch aus Regalen und der Anlieferung.</li><li>Am Maschinen-Info-Punkt kannst du Maschinen bis Stufe 3 verbessern.</li></ul></div></div>
      <div class="row end"><button class="btn" data-a="close">Alles klar</button></div>`);
  },
  // ---------- Aktionen ----------
  act(d, el) {
    const a = d.a, k = d.k;
    const re = () => { if (this.view === 'pc') this.renderPC(); else if (this.view === 'jobs') this.openJobs(); else if (this.view === 'build') this.close(); else if (this.view === 'mach') this.openMachine(this.slot); };
    switch (a) {
      case 'close': this.close(); break;
      case 'yes': { const f = this._yes; this._yes = null; this.backTo = null; this.close(); f && f(); break; }
      case 'tab': this.tab = d.t; this.renderPC(); break;
      case 'buyHall': buyHall(); re(); break;
      case 'expand': expandHall(); re(); break;
      case 'q': { const cap = upv('truck'), cur = Object.values(this.cart).reduce((x, y) => x + y, 0); let dd = +d.d; if (dd > 0) dd = Math.min(dd, cap - cur); this.cart[k] = Math.max(0, (this.cart[k] || 0) + dd); if (!this.cart[k]) delete this.cart[k]; re(); break; }
      case 'cartClear': this.cart = {}; re(); break;
      case 'order': if (orderGoods(this.cart)) this.cart = {}; re(); break;
      case 'buyM': buyMachine(k); re(); break;
      case 'offer': acceptOffer(+k); re(); break;
      case 'hire': hire(k); re(); break;
      case 'fire': fire(k); re(); break;
      case 'upg': { const u = UPG[k], c = u.cost[S.up[k] + 1]; if (c !== undefined && spend(c)) { S.up[k]++; AudioSys.play('level'); this.toast(u.name + ' verbessert!', 'good'); if (k === 'rackcap') rebuildRacksCap(); } re(); break; }
      case 'job': acceptJob(+k); this.close(); break;
      case 'place': placeMachine(this.slot, k); updateSlotMarkers(); this.close(); break;
      case 'buyPlace': { const before = S.inv[k] || 0; buyMachine(k); if ((S.inv[k] || 0) > before) { placeMachine(this.slot, k); updateSlotMarkers(); this.close(); } break; }
      case 'mUp': upgradeMachine(this.slot); re(); break;
      case 'mDel': { const s = this.slot; this.confirm('Maschine abbauen? Sie kommt zurück ins Inventar, Material wird auf den Boden gestellt.', () => { removeMachine(s); updateSlotMarkers(); }); break; }
      // Menü
      case 'new': {
        const go = () => { newGame(); this.hideMenu(); Game.start(); this.toast('Willkommen in deiner kleinen Werkstatt! Dein erster Kunde kommt gleich.', 'info'); };
        if (loadJSON('af_auto') && this.menuOpen) { this.backTo = () => this.showMenu('main'); this.hideMenu(); this.confirm('Neues Spiel starten? Der automatische Spielstand wird überschrieben (deine 3 Speicherplätze bleiben).', go); }
        else go();
        break;
      }
      case 'continue': { const d2 = loadJSON('af_auto') || SLOTS.map(loadJSON).filter(Boolean).sort((x, y) => y.date - x.date)[0]; if (d2) { applySave(d2); this.hideMenu(); Game.start(); } break; }
      case 'resume': this.hideMenu(); Game.resume(); break;
      case 'saves': { const back = this.menuMode; this.hideMenu(); this.backTo = () => this.showMenu(back); this.openSaves(d.m); break; }
      case 'settings': { if (this.menuOpen) { const back = this.menuMode; this.hideMenu(); this.backTo = () => this.showMenu(back); } this.openSettings(); break; }
      case 'help': { if (this.menuOpen) { const back = this.menuMode; this.hideMenu(); this.backTo = () => this.showMenu(back); } this.openHelp(); break; }
      case 'tomain': saveTo('af_auto', true); this.hideMenu(); Game.toMenu(); break;
      case 'doSave': saveTo(k); this.openSaves(this.saveMode); break;
      case 'doLoad': { this.backTo = null; if (loadFrom(k)) { this.close(); this.hideMenu(); Game.start(); } break; }
      case 'doDel': try { localStorage.removeItem(k); } catch (e) { } this.openSaves(this.saveMode); break;
      case 'codeCopy': { const code = btoa(unescape(encodeURIComponent(JSON.stringify(serialize())))); const ta = $('#code'); ta.value = code; ta.select(); try { navigator.clipboard.writeText(code).then(() => this.toast('Code kopiert.', 'good'), () => this.toast('Code steht im Feld – markieren und kopieren.', 'info')); } catch (e) { this.toast('Code steht im Feld – markieren und kopieren.', 'info'); } break; }
      case 'codeLoad': { try { const dd = JSON.parse(decodeURIComponent(escape(atob($('#code').value.trim())))); applySave(dd); this.backTo = null; this.close(); this.hideMenu(); Game.start(); this.toast('Spielstand aus Code geladen.', 'good'); } catch (e) { this.toast('Der Code ist ungültig.', 'bad'); } break; }
      case 'setReset': SET = Object.assign({}, DEFAULT_SETTINGS); storeJSON('af_settings', SET); applySettings(); applyTouch(); this.openSettings(); break;
    }
  },
};
