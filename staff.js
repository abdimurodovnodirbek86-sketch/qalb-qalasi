/* ===== 👑 Adminlar + 👮‍♂️ Boshqaruv paneli + ❓ Yordam oynasi — klient (shop.js dan KEYIN yuklanadi) =====
   Ishlatadi: tg, esc, apiX, toast, show, $, $$, NAV_OF, menuView, adminView, openTree, me */
(function () {
  'use strict';
  const PERM_LBL = { canManageShop: "👗 Do'kon", canReplySupport: '📩 Savol-javob', canBan: '🚫 Bloklash', canBroadcast: '📣 Xabar yuborish' };
  const PERMS = Object.keys(PERM_LBL);
  const ST = { me: null, view: 'home', filter: 'open', tickets: [], admins: [], owner: '', pick: null, found: [], modal: null };

  const ago = t => { if (!t) return ''; const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'hozir' : m < 60 ? m + ' daq oldin' : m < 1440 ? Math.round(m / 60) + ' soat oldin' : Math.round(m / 1440) + ' kun oldin'; };
  const day = t => (t ? new Date(t).toLocaleDateString('uz') : '');
  async function api(path, method, body) {
    try { const r = await apiX(path, method || 'GET', body); if (r && r.ok === false && r.error) toast(r.error); else if (r && r.error && r.ok === undefined) toast(r.error); return r || { ok: false }; }
    catch (e) { toast("Internet bilan muammo"); return { ok: false }; }
  }
  function ask(msg) { return new Promise(res => { try { if (tg && tg.showConfirm) return tg.showConfirm(msg, res); } catch (e) {} res(confirm(msg)); }); }
  const isOwner = () => !!(ST.me && ST.me.owner);
  const can = k => !!(ST.me && (ST.me.owner || (ST.me.perms && ST.me.perms[k])));

  /* ---------- ruxsatlarni yuklash ---------- */
  async function loadStaff() {
    let r; try { r = await apiX('/api/staff/me'); } catch (e) { return; }
    if (!r || !r.staff) { ST.me = null; window.__staff = null; applyBody(); return; }
    ST.me = { owner: !!r.owner, name: r.name, perms: r.perms || {} };
    window.__staff = ST.me;
    applyBody();
  }
  function applyBody() {
    const m = ST.me, b = document.body;
    b.classList.toggle('is-owner', !!(m && m.owner));
    b.classList.toggle('staff-lim', !!(m && !m.owner));
    b.classList.toggle('no-shop', !!m && !can('canManageShop'));
    b.classList.toggle('no-ban', !!m && !can('canBan'));
    b.classList.toggle('no-bc', !!m && !can('canBroadcast'));
    const mb = $('#menuStaff'); if (mb) mb.hidden = !m;
  }

  /* ---------- ekran almashtirish ---------- */
  const _show = show;
  show = function (n) {
    const r = _show(n);
    if (n === 'menu') loadStaff();
    return r;
  };
  if (typeof NAV_OF === 'object') { NAV_OF.staff = 'menu'; NAV_OF.help = 'menu'; }
  function bb() { try { if (!tg || !tg.BackButton) return; const s = curScreen(); (s === 'staff' && ST.view !== 'home') || s === 'help' ? tg.BackButton.show() : tg.BackButton.hide(); } catch (e) {} }
  try { tg && tg.BackButton && tg.BackButton.onClick(() => { const s = curScreen(); if (s === 'help') return menuView(); if (s === 'staff') { if (ST.modal) return closeModal(); if (ST.view !== 'home') return view('home'); menuView(); } }); } catch (e) {}

  async function staffOpen(v) {
    if (!ST.me) await loadStaff();
    if (!ST.me) return toast("Sizda admin huquqi yo'q");
    show('staff');
    await view(v || 'home');
  }
  async function view(v) {
    ST.view = v;
    const r = $('#staffRoot');
    if (v === 'home') r.innerHTML = vHome();
    else if (v === 'tickets') { r.innerHTML = '<div class="st-empty">⏳</div>'; await loadTickets(); }
    else if (v === 'admins') { if (!isOwner()) return view('home'); r.innerHTML = '<div class="st-empty">⏳</div>'; await loadAdmins(); }
    window.scrollTo(0, 0); bb();
    if (v === 'home') refreshBadge();
  }

  /* ===================== 2. BOSHQARUV PANELI ===================== */
  function vHome() {
    const m = ST.me;
    return `<div class="st-head"><div><h2 class="st-title">${m.owner ? '👑 Ega paneli' : '👮‍♂️ Boshqaruv Paneli'}</h2><div class="st-sub">${m.owner ? "Barcha huquqlar doimiy" : esc(m.name || 'Admin')}</div></div></div>
    <div class="st-menu">
      ${can('canManageShop') ? `<button class="st-tile" data-s="shop"><i>👗</i><div>Do'konni boshqarish<small>Yangi kiyim, narx, o'lcham, sharhlar</small></div></button>` : ''}
      ${can('canReplySupport') ? `<button class="st-tile" data-s="tickets"><i>📩</i><div>Savol-javoblar<small>Mijozlar savollariga javob berish</small></div><span class="bd" id="tkBadge" hidden></span></button>` : ''}
      ${can('canBan') || can('canBroadcast') ? `<button class="st-tile" data-s="users"><i>${can('canBan') ? '🚫' : '📣'}</i><div>${can('canBan') && can('canBroadcast') ? 'Foydalanuvchilar va xabar' : can('canBan') ? 'Foydalanuvchilarni bloklash' : 'Ommaviy xabar'}<small>${[can('canBan') ? 'ban / unban' : '', can('canBroadcast') ? 'broadcast' : ''].filter(Boolean).join(' · ')}</small></div></button>` : ''}
      ${m.owner ? `<button class="st-tile own" data-s="admins"><i>👑</i><div>Ish boshqaruvchilar (Adminlar)<small>Tayinlash, huquqlar, olib tashlash</small></div></button>` : ''}
      ${window.__extraTiles ? window.__extraTiles() : ''}
    </div>
    <button class="st-back" data-s="menu" style="margin-top:14px">← Menyu</button>`;
  }
  async function refreshBadge() {
    if (!can('canReplySupport')) return;
    const r = await apiX('/api/support/list').catch(() => null); const b = $('#tkBadge');
    if (!r || !r.list || !b) return;
    const n = r.list.filter(t => t.status === 'open').length;
    b.hidden = !n; b.textContent = n;
  }

  /* ===================== 3. SAVOL-JAVOBLAR (admin tomoni) ===================== */
  async function loadTickets() {
    const r = await api('/api/support/list');
    ST.tickets = r.list || [];
    drawTickets();
  }
  function drawTickets() {
    const f = ST.filter, all = ST.tickets;
    const list = all.filter(t => f === 'all' ? true : t.status === f);
    const cnt = s => all.filter(t => t.status === s).length;
    $('#staffRoot').innerHTML = `<button class="st-back" data-s="home">← Panel</button>
      <div class="st-head"><h2 class="st-title">📩 Savol-javoblar</h2><button class="st-b line sm" data-s="reload">🔄</button></div>
      <div class="st-chips">${[['open', 'Ochiq'], ['answered', 'Javob berilgan'], ['closed', 'Yopilgan'], ['all', 'Hammasi']].map(([k, l]) => `<button class="st-chip${f === k ? ' on' : ''}" data-s="filter" data-k="${k}">${l}${k !== 'all' ? ' ' + cnt(k) : ''}</button>`).join('')}</div>
      ${list.length ? list.map(tk).join('') : '<div class="st-empty">Bu yerda hozircha savol yo\'q ✨</div>'}`;
  }
  const tk = t => `<div class="st-tk"><div class="st-row"><div><span class="st-name">${esc(t.name || 'Mijoz')}</span> <span class="st-meta">${t.username ? '@' + esc(t.username) : 'ID ' + esc(t.uid)} · ${ago(t.ts)}</span></div><span class="st-st ${esc(t.status)}">${t.status === 'open' ? 'Ochiq' : t.status === 'answered' ? 'Javob berilgan' : 'Yopilgan'}</span></div>
    ${t.ref ? `<div class="st-ref">🛍 ${esc(t.ref)}</div>` : ''}<div class="tx">${esc(t.text)}</div>
    ${t.reply ? `<div class="rp"><b>${esc(t.reply.byName || 'Admin')} · ${ago(t.reply.ts)}</b>${esc(t.reply.text)}</div>` : ''}
    <div style="display:flex;gap:8px;margin-top:10px"><button class="st-b gold sm" style="width:auto" data-s="reply" data-id="${esc(t.id)}">✍️ Javob yozish</button>${t.status !== 'closed' ? `<button class="st-b line sm" data-s="close" data-id="${esc(t.id)}">✅ Yopish</button>` : ''}</div></div>`;
  function replyModal(id) {
    const t = ST.tickets.find(x => x.id === id); if (!t) return;
    const m = modal(`<h3>✍️ Javob yozish</h3><div class="q"><b>${esc(t.name || 'Mijoz')}:</b> ${esc(t.text)}</div>
      <textarea id="rpText" class="st-in" maxlength="1000" placeholder="Mijozga yuboriladigan javob...">${esc(t.reply ? t.reply.text : '')}</textarea>
      <div class="st-meta" style="margin-top:6px">Mijozga bot nomidan darhol yuboriladi: «💬 Do'kon boshqaruvchisi javobi: ...»</div>
      <button class="st-b gold" id="rpSend">📨 Yuborish</button><button class="st-b line" style="width:100%" id="rpCancel">Bekor qilish</button>`);
    m.querySelector('#rpCancel').onclick = closeModal;
    m.querySelector('#rpSend').onclick = async e => {
      const text = $('#rpText').value.trim(); if (!text) return toast('Javob matnini yozing');
      e.target.disabled = true;
      const r = await api('/api/support/reply', 'POST', { id, text });
      if (!r.ok) { e.target.disabled = false; return; }
      closeModal(); toast(r.delivered ? '✅ Javob mijozga yuborildi' : "Javob saqlandi, lekin mijozga Telegram orqali yetmadi", !r.delivered);
      await loadTickets();
    };
  }

  /* ===================== 1. EGA: ADMINLARNI BOSHQARISH ===================== */
  async function loadAdmins() {
    const r = await api('/api/staff/list');
    ST.admins = r.list || []; ST.owner = (r.owner && r.owner.id) || '';
    if (!ST.pick) ST.pick = { id: '', name: '', perms: { canManageShop: true, canReplySupport: true, canBan: false, canBroadcast: false } };
    drawAdmins();
  }
  const permBtns = (perms, attrs) => `<div class="st-perms">${PERMS.map(k => `<button class="st-perm${perms[k] ? ' on' : ''}" ${attrs} data-p="${k}">${perms[k] ? '✓ ' : ''}${PERM_LBL[k]}</button>`).join('')}</div>`;
  function drawAdmins() {
    const p = ST.pick;
    $('#staffRoot').innerHTML = `<button class="st-back" data-s="home">← Panel</button>
      <div class="st-head"><h2 class="st-title">👑 Ish boshqaruvchilar</h2></div>
      <div class="st-card"><div class="st-row"><div><div class="st-name">👑 Ega (siz)</div><div class="st-meta">ID ${esc(ST.owner)} · doimiy, o'chirib bo'lmaydi</div></div></div></div>
      <div class="st-card"><div class="st-name">➕ Yangi admin tayinlash</div>
        <label class="st-lbl">Qidirish (ism, @username yoki ID)</label><input id="adSearch" class="st-in" type="text" placeholder="Masalan: Dilnoza yoki 123456789" autocomplete="off">
        <div id="adFound"></div>
        <label class="st-lbl">Telegram ID</label><input id="adId" class="st-in" type="text" inputmode="numeric" maxlength="15" placeholder="Telegram ID raqami" value="${esc(p.id)}">
        <label class="st-lbl">Huquqlar</label>${permBtns(p.perms, 'data-s="newperm"')}
        <button class="st-b gold" data-s="addAdmin">➕ Admin qilib tayinlash</button></div>
      <div class="st-lbl" style="margin:14px 2px 6px">Tayinlangan adminlar (${ST.admins.length})</div>
      ${ST.admins.length ? ST.admins.map(a => `<div class="st-card"><div class="st-row"><div><div class="st-name">👮‍♂️ ${esc(a.name || 'Admin')}</div><div class="st-meta">ID ${esc(a.id)} · ${day(a.assignedAt)}</div></div>
        <button class="st-b red sm" data-s="rmAdmin" data-id="${esc(a.id)}">🗑 Adminlikdan olish</button></div>${permBtns(a.perms, `data-s="admperm" data-id="${esc(a.id)}"`)}</div>`).join('') : '<div class="st-empty">Hali admin tayinlanmagan</div>'}`;
    drawFound();
  }
  function drawFound() {
    const b = $('#adFound'); if (!b) return;
    b.innerHTML = ST.found.map(u => `<div class="st-found${ST.pick.id === u.id ? ' sel' : ''}" data-s="pickUser" data-id="${esc(u.id)}" data-n="${esc(u.name)}"><div>${esc(u.name || 'Foydalanuvchi')}<small>${u.username ? '@' + esc(u.username) + ' · ' : ''}ID ${esc(u.id)}</small></div><span>${u.isAdmin ? '✅ admin' : 'Tanlash'}</span></div>`).join('');
  }
  let searchT;
  document.addEventListener('input', e => {
    if (e.target.id === 'adId') { ST.pick.id = e.target.value.replace(/\D/g, ''); e.target.value = ST.pick.id; return; }
    if (e.target.id !== 'adSearch') return;
    clearTimeout(searchT);
    const q = e.target.value.trim();
    searchT = setTimeout(async () => {
      if (q.length < 2) { ST.found = []; return drawFound(); }
      const r = await apiX('/api/staff/search?q=' + encodeURIComponent(q)).catch(() => null);
      ST.found = (r && r.list) || []; drawFound();
    }, 400);
  });
  async function addAdmin() {
    const p = ST.pick;
    if (!/^\d{5,15}$/.test(p.id)) return toast("Telegram ID ni kiriting yoki qidiruvdan tanlang");
    if (!PERMS.some(k => p.perms[k])) return toast('Kamida bitta huquq tanlang');
    const r = await api('/api/staff/add', 'POST', { id: p.id, perms: p.perms }); if (!r.ok) return;
    toast("✅ Admin tayinlandi"); ST.pick = null; ST.found = []; await loadAdmins();
  }

  /* ===================== 3b. MIJOZ: SOTUVCHIGA SAVOL / YORDAM ===================== */
  async function helpOpen(ref) {
    show('help'); bb();
    const r = $('#helpRoot');
    r.innerHTML = `<div class="st-head"><div><h2 class="st-title">❓ Sotuvchiga savol / Yordam</h2><div class="st-sub">Savolingizga do'kon boshqaruvchisi javob beradi</div></div></div>
      <div class="st-card">${ref ? `<div class="st-ref" style="margin:0 0 8px">🛍 ${esc(ref)}</div>` : ''}<textarea id="hqText" class="st-in" maxlength="800" placeholder="Savolingizni yozing: o'lcham, mato, yetkazib berish..."></textarea>
        <button class="st-b gold" id="hqSend">📨 Yuborish</button></div>
      <div class="st-lbl" style="margin:12px 2px 6px">Mening savollarim</div><div id="hqList"><div class="st-empty">⏳</div></div>
      <button class="st-back" id="hqBack" style="margin-top:6px">← Menyu</button>`;
    $('#hqBack').onclick = () => menuView();
    $('#hqSend').onclick = async e => {
      const text = $('#hqText').value.trim(); if (text.length < 3) return toast('Savolingizni yozing');
      e.target.disabled = true;
      const x = await api('/api/support/ask', 'POST', { text, ref: ref || '' });
      e.target.disabled = false; if (!x.ok) return;
      $('#hqText').value = ''; toast("✅ Savolingiz yuborildi. Javob Telegram'ga keladi", true); loadMine();
    };
    loadMine();
  }
  async function loadMine() {
    const r = await apiX('/api/support/mine').catch(() => null), b = $('#hqList'); if (!b) return;
    const list = (r && r.list) || [];
    b.innerHTML = list.length ? list.map(t => `<div class="st-tk"><div class="st-row"><span class="st-meta">${ago(t.ts)}</span><span class="st-st ${esc(t.status)}">${t.status === 'open' ? 'Kutilmoqda' : t.status === 'answered' ? 'Javob berildi' : 'Yopilgan'}</span></div>
      ${t.ref ? `<div class="st-ref">🛍 ${esc(t.ref)}</div>` : ''}<div class="tx">${esc(t.text)}</div>${t.reply ? `<div class="rp"><b>💬 Do'kon boshqaruvchisi · ${ago(t.reply.ts)}</b>${esc(t.reply.text)}</div>` : ''}</div>`).join('')
      : '<div class="st-empty">Hali savol yozmagansiz</div>';
  }

  /* ---------- modal ---------- */
  function modal(html) {
    closeModal();
    const m = document.createElement('div'); m.className = 'st-modal';
    m.innerHTML = '<div class="st-sheet">' + html + '</div>';
    m.addEventListener('click', e => { if (e.target === m) closeModal(); });
    document.body.appendChild(m); ST.modal = m; return m;
  }
  function closeModal() { if (ST.modal) { ST.modal.remove(); ST.modal = null; } }

  /* ---------- hodisalar ---------- */
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-s]'); if (!b || !(b.closest('#staffRoot'))) return;
    const a = b.dataset.s, id = b.dataset.id;
    if (a === 'home') return view('home');
    if (a === 'menu') return menuView();
    if (a === 'shop') return window.shopOpen && window.shopOpen('admin');
    if (a === 'users') return adminView();
    if (a === 'tickets') { ST.filter = 'open'; return view('tickets'); }
    if (a === 'admins') return view('admins');
    if (a === 'reload') return loadTickets();
    if (a === 'filter') { ST.filter = b.dataset.k; return drawTickets(); }
    if (a === 'reply') return replyModal(id);
    if (a === 'close') { const r = await api('/api/support/close', 'POST', { id }); if (r.ok) { toast('✅ Yopildi'); loadTickets(); } return; }
    if (!isOwner()) return;
    if (a === 'pickUser') { ST.pick.id = id; ST.pick.name = b.dataset.n; $('#adId').value = id; return drawFound(); }
    if (a === 'newperm') { const k = b.dataset.p; ST.pick.perms[k] = !ST.pick.perms[k]; b.classList.toggle('on', ST.pick.perms[k]); b.textContent = (ST.pick.perms[k] ? '✓ ' : '') + PERM_LBL[k]; return; }
    if (a === 'addAdmin') return addAdmin();
    if (a === 'admperm') {
      const ad = ST.admins.find(x => x.id === id), k = b.dataset.p; if (!ad) return;
      const perms = { ...ad.perms, [k]: !ad.perms[k] };
      const r = await api('/api/staff/update', 'POST', { id, perms }); if (!r.ok) return;
      ad.perms = perms; b.classList.toggle('on', perms[k]); b.textContent = (perms[k] ? '✓ ' : '') + PERM_LBL[k]; return toast('✅ Huquq yangilandi');
    }
    if (a === 'rmAdmin') {
      const ad = ST.admins.find(x => x.id === id);
      if (!(await ask(`${ad ? ad.name : id} adminlikdan olinsinmi?`))) return;
      const r = await api('/api/staff/remove', 'POST', { id }); if (r.ok) { toast('🗑 Adminlikdan olindi'); loadAdmins(); }
    }
  });

  /* ---------- ulash: menyu va admin panel tugmalari ---------- */
  const ms = $('#menuStaff'); if (ms) ms.onclick = () => staffOpen('home');
  const mh = $('#menuHelp'); if (mh) mh.onclick = () => helpOpen();
  const as = $('#admStaff'); if (as) as.onclick = () => staffOpen('admins');
  window.staffOpen = staffOpen; window.helpOpen = helpOpen;
  loadStaff();
})();
