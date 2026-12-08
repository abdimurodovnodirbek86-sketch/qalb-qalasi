/* ===== 🏪 MARKETPLEYS + 📢 XABAR SHABLONLARI + 🤝 GURUH TAKLIFI — klient (staff.js dan KEYIN yuklanadi) =====
   Ishlatadi: tg, esc, apiX, toast, show, $, $$, NAV_OF, menuView; window.__staff (staff.js), window.shopOpen (shop.js), window.staffOpen */
(function () {
  'use strict';
  const MK = { list: [], main: {}, total: 0, form: null, found: [], tpl: -1, text: '', botUser: '' };
  const PLAN = { free: ['🆓', 'Doimiy tekin', 'Cheksiz, muddatsiz faol'], monthly: ['⏳', '1 oylik obuna', "30 kun · muddat tugasa avtomatik nofaol"], commission: ['📊', 'Sotuvdan % (komissiya)', "Ega ulushi har savdodan hisoblanadi"] };
  const fmt = n => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + " so'm";
  const dstr = t => (t ? new Date(t).toLocaleDateString('uz') : '');
  const root = () => $('#staffRoot');
  async function api(path, method, body) {
    try { const r = await apiX(path, method || 'GET', body); if (r && r.ok === false && r.error) toast(r.error); return r || { ok: false }; }
    catch (e) { toast('Internet bilan muammo'); return { ok: false }; }
  }
  function ask(msg) { return new Promise(res => { try { if (tg && tg.showConfirm) return tg.showConfirm(msg, res); } catch (e) {} res(confirm(msg)); }); }
  const S = () => window.__staff || null;
  const isOwner = () => !!(S() && S().owner);
  const canBc = () => !!(S() && (S().owner || (S().perms && S().perms.canBroadcast)));
  const back = () => (window.staffOpen ? window.staffOpen('home') : menuView());

  /* ---------- Boshqaruv paneli bosh sahifasiga qo'shimcha tugmalar (staff.js vHome chaqiradi) ---------- */
  window.__extraTiles = () => [
    isOwner() ? `<button class="st-tile own" data-x="sellers"><i>🏪</i><div>Do'konlar va tariflar<small>Sotuvchi qo'shish, tarif, komissiya</small></div></button>` : '',
    canBc() ? `<button class="st-tile" data-x="bcast"><i>📢</i><div>Yangilanish haqida xabar berish<small>5 ta tayyor shablon · 1 bosishda</small></div></button>` : '',
    canBc() ? `<button class="st-tile" data-x="grp"><i>🤝</i><div>Guruh adminlari uchun taklif matni<small>Tayyor matn · nusxalash</small></div></button>` : ''
  ].join('');

  /* ===================== 1. EGA: DO'KONLAR VA TARIFLAR ===================== */
  async function vSellers() {
    root().innerHTML = '<div class="st-empty">⏳</div>';
    const r = await api('/api/market/sellers'); if (!r.ok) return;
    MK.list = r.list || []; MK.main = r.main || {}; MK.total = r.totalCommission || 0;
    drawSellers();
  }
  const planLine = s => s.planType === 'free' ? '🆓 Doimiy tekin' : s.planType === 'monthly' ? `⏳ 1 oylik · ${dstr(s.expiresAt)} gacha` : `📊 Sotuvdan ${s.commissionPercent}%`;
  function drawSellers() {
    root().innerHTML = `<button class="st-back" data-x="home">← Panel</button>
      <div class="st-head"><div><h2 class="st-title">🏪 Do'konlar va tariflar</h2><div class="st-sub">Jami Ega ulushi (komissiya): ${fmt(MK.total)}</div></div></div>
      <button class="st-b gold" data-x="newSeller" style="margin:0 0 12px">➕ Yangi do'kon ochish</button>
      <div class="st-card"><div class="st-name">👑 Qalb Collection (asosiy do'kon)</div><div class="st-meta">Eganing o'z do'koni · doimiy</div>
        <div class="mk-stats"><div>Buyurtma<b>${MK.main.orders || 0}</b></div><div>Savdo<b>${fmt(MK.main.revenue)}</b></div><div>Ulush<b>—</b></div></div></div>
      ${MK.list.length ? MK.list.map(sellerCard).join('') : '<div class="st-empty">Hali sotuvchi do\'koni yo\'q</div>'}`;
  }
  const sellerCard = s => `<div class="st-card"><div class="st-row"><div><div class="st-name">🏪 ${esc(s.shopName)}</div><div class="st-meta">@${esc(s.username)} · ID ${esc(s.id)}</div></div>
      <span class="mk-tag ${s.live ? 'on' : 'off'}">${s.live ? 'Faol' : (s.planType === 'monthly' && s.expiresAt <= Date.now() ? 'Muddat tugagan' : 'Nofaol')}</span></div>
    <div class="st-meta" style="margin-top:6px;font-weight:800">${planLine(s)}</div>
    <div class="mk-stats"><div>Buyurtma<b>${s.stats.orders}</b></div><div>Savdo<b>${fmt(s.stats.revenue)}</b></div><div>Ega ulushi<b>${fmt(s.stats.commission)}</b></div></div>
    <div class="mk-btns"><button class="st-b line sm" data-x="editSeller" data-id="${esc(s.id)}">✏️ Tarif / tahrir</button>
      ${s.planType === 'monthly' ? `<button class="st-b line sm" data-x="renew" data-id="${esc(s.id)}">➕ 30 kun</button>` : ''}
      <button class="st-b line sm" data-x="toggle" data-id="${esc(s.id)}" data-on="${s.active ? 0 : 1}">${s.active ? '⏸ Nofaol qilish' : '▶️ Faollashtirish'}</button>
      <button class="st-b red sm" data-x="delSeller" data-id="${esc(s.id)}">🗑 O'chirish</button></div></div>`;

  function sellerForm() {
    const f = MK.form;
    root().innerHTML = `<button class="st-back" data-x="sellers">← Do'konlar</button>
      <div class="st-head"><h2 class="st-title">${f.edit ? '✏️ Do\'konni tahrirlash' : "➕ Yangi do'kon ochish"}</h2></div>
      <div class="st-card">
        ${f.edit ? '' : `<label class="st-lbl">Qidirish (ism, @username yoki ID)</label><input id="mkSearch" class="st-in" type="text" placeholder="Masalan: Diyora" autocomplete="off"><div id="mkFound"></div>`}
        <label class="st-lbl">Do'kon egasining Telegram ID si</label><input class="st-in" data-f="id" type="text" inputmode="numeric" maxlength="15" value="${esc(f.id)}" ${f.edit ? 'disabled' : ''} placeholder="Telegram ID">
        <label class="st-lbl">Do'kon nomi</label><input class="st-in" data-f="shopName" type="text" maxlength="40" value="${esc(f.shopName)}" placeholder="Masalan: Diyoram Collection">
        <label class="st-lbl">Sotuvchi @username (mijozlar yozadigan)</label><input class="st-in" data-f="username" type="text" maxlength="33" value="${esc(f.username)}" placeholder="@diyoram_shop">
        <label class="st-lbl">Tarif</label>
        <div class="mk-plans">${Object.entries(PLAN).map(([k, v]) => `<button class="mk-plan${f.planType === k ? ' on' : ''}" data-x="plan" data-k="${k}"><span style="font-size:22px">${v[0]}</span><span>${v[1]}<small>${v[2]}</small></span></button>`).join('')}</div>
        ${f.planType === 'commission' ? `<label class="st-lbl">Komissiya foizi (Ega ulushi, 1–90)</label><input class="st-in" data-f="commissionPercent" type="text" inputmode="numeric" maxlength="2" value="${esc(f.commissionPercent)}" placeholder="10">` : ''}
        ${f.planType === 'monthly' ? `<div class="st-meta" style="margin-top:8px">${f.edit && f.keepExpiry ? `Joriy muddat: ${dstr(f.expiresAt)} gacha (saqlanadi). "+30 kun" tugmasi ro'yxatda.` : "Saqlangan paytdan boshlab 30 kun faol bo'ladi."}</div>` : ''}
        <button class="st-b gold" data-x="saveSeller">💾 ${f.edit ? 'Saqlash' : "Do'kon ochish"}</button>
      </div>`;
    drawFound();
  }
  function drawFound() {
    const b = $('#mkFound'); if (!b) return;
    b.innerHTML = MK.found.map(u => `<div class="st-found${MK.form.id === u.id ? ' sel' : ''}" data-x="pickUser" data-id="${esc(u.id)}" data-n="${esc(u.name)}" data-u="${esc(u.username)}"><div>${esc(u.name || 'Foydalanuvchi')}<small>${u.username ? '@' + esc(u.username) + ' · ' : ''}ID ${esc(u.id)}</small></div><span>Tanlash</span></div>`).join('');
  }
  let searchT;
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'mkSearch') {
      clearTimeout(searchT); const q = t.value.trim();
      searchT = setTimeout(async () => {
        if (q.length < 2) { MK.found = []; return drawFound(); }
        const r = await apiX('/api/staff/search?q=' + encodeURIComponent(q)).catch(() => null);
        MK.found = (r && r.list) || []; drawFound();
      }, 400);
      return;
    }
    if (t.dataset && t.dataset.f && MK.form && root() && root().contains(t)) {
      let v = t.value; if (t.dataset.f === 'id' || t.dataset.f === 'commissionPercent') { v = v.replace(/\D/g, ''); t.value = v; }
      MK.form[t.dataset.f] = v;
    }
  });
  async function saveSeller() {
    const f = MK.form;
    const r = await api('/api/market/seller-save', 'POST', { id: f.id, shopName: f.shopName, username: f.username, planType: f.planType, commissionPercent: +f.commissionPercent || 0 });
    if (!r.ok) return;
    toast(f.edit ? '✅ Saqlandi' : "✅ Do'kon ochildi. Egasiga xabar yuborildi"); vSellers();
  }

  /* ===================== 2. 📢 YANGILANISH HAQIDA XABAR (5 ta shablon) ===================== */
  const TPL = [
    ['🎮 Yangi o\'yin qo\'shilganda', '🔥 Yangi o‘yin qo‘shildi! Do‘stlaringiz allaqachon ball yig‘ishni boshladi — siz ham kiring va 1-o‘rinni egallang! 👇'],
    ['👗 Yangi kiyim kolleksiyasi', '👗 Yangi kolleksiya sotuvda! Eng chiroyli ko‘ylaklar soni cheklangan — ulgurib qoling va Yulduzli chegirmangizni ishlating! ✨👇'],
    ['⏳ Maxsus chegirma (FOMO)', '⏳ Diqqat! Faqat bugun barcha kiyimlarga -25% maxfiy chegirma ochildi! 3 soatdan keyin narxlar o‘z joyiga qaytadi 👇', "Yuborishdan oldin haqiqatan ham narxlarga -25% chegirma qo'ying — xabar va do'kon bir-biriga mos bo'lsin."],
    ['💌 Yashirin maktub / Intriga', '💌 Ilovada yangi funksiya ishga tushdi va sizning archangizda 1 ta yangi sirli harakat bor! Hoziroq kirib tekshiring 👀👇'],
    ['🏆 Guruhlar musobaqasi', '🏆 Guruhingizni 1-o‘ringa olib chiqing! Botni guruhingizga qo‘shing va darhol +500 Oltin Yulduz bonus oling! 🎁👇', "Bonus shartlari: guruhda kamida 5 a'zo, bonus faqat guruh adminiga, har kishiga ko'pi bilan 3 ta guruh uchun."]
  ];
  function vBcast() {
    root().innerHTML = `<button class="st-back" data-x="home">← Panel</button>
      <div class="st-head"><div><h2 class="st-title">📢 Yangilanish haqida xabar</h2><div class="st-sub">Shablonni tanlang → kerak bo'lsa tahrirlang → yuboring</div></div></div>
      ${TPL.map((t, i) => `<button class="mk-tpl${MK.tpl === i ? ' on' : ''}" data-x="tpl" data-i="${i}"><b>${i + 1}. ${esc(t[0])}</b>${esc(t[1])}</button>`).join('')}
      <label class="st-lbl">Xabar matni</label><textarea id="bcText" class="st-in" maxlength="3500" placeholder="Yuqoridagi shablonlardan birini tanlang yoki o'zingiz yozing...">${esc(MK.text)}</textarea>
      <div class="mk-warn" id="bcWarn">${MK.tpl >= 0 && TPL[MK.tpl][2] ? '⚠️ ' + esc(TPL[MK.tpl][2]) : ''}</div>
      <div class="st-meta" style="margin-top:6px">Xabar tagida «🎄 Archamni ochish» tugmasi avtomatik qo'shiladi.</div>
      <button class="st-b gold" data-x="bcSend">📤 Hammaga yuborish</button>`;
  }
  async function bcSend() {
    const text = ($('#bcText').value || '').trim(); if (!text) return toast('Xabar matnini yozing yoki shablon tanlang');
    if (!(await ask('Xabar barcha foydalanuvchilarga yuborilsinmi?'))) return;
    const r = await api('/api/admin/broadcast', 'POST', { text });
    if (r && r.started) { toast(`📤 ${r.started} kishiga yuborilmoqda...`); MK.tpl = -1; MK.text = ''; } else if (r && r.error) toast(r.error);
  }

  /* ===================== 3. 🤝 GURUH ADMINLARI UCHUN TAKLIF MATNI ===================== */
  async function botUser() {
    if (MK.botUser) return MK.botUser;
    try { MK.botUser = (await (await fetch('/config.json')).json()).bot || ''; } catch (e) {}
    return MK.botUser;
  }
  const offer = b => `Assalomu alaykum! 👋\n\nSizga «Qalb Archasi» botini guruhingizga qo'shishni taklif qilaman:\n${b ? 'https://t.me/' + b + '?startgroup=true' : '(botni guruhga qo\'shing)'}\n\n🎁 Botni guruhga qo'shgan guruh admini +500 ⭐ Oltin Yulduz bonus oladi (guruhda kamida 5 a'zo bo'lsa; har kishiga 3 ta guruhgacha).\n🎮 Guruhda viktorina va o'yinlar: /archa, /qala\n🛍 Guruh a'zolari uchun do'kondan maxsus chegirma: admin /reklama yozadi, birinchi 5 kishi shaxsiy promokod oladi\n💌 Yashirin maktublar va guruh musobaqalari\n\nQo'shish 10 soniya oladi. Rahmat! 🎄`;
  async function vGrp() {
    root().innerHTML = '<div class="st-empty">⏳</div>';
    const b = await botUser();
    root().innerHTML = `<button class="st-back" data-x="home">← Panel</button>
      <div class="st-head"><div><h2 class="st-title">🤝 Guruh adminlari uchun taklif</h2><div class="st-sub">Nusxalab, guruh adminiga yuboring</div></div></div>
      <div class="mk-offer" id="offerTxt">${esc(offer(b))}</div>
      <button class="st-b gold" data-x="copy">📋 Nusxalash (Copy)</button>`;
  }
  async function copyText(t) {
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(t); return true; } } catch (e) {}
    try { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;top:-999px'; document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } catch (e) { return false; }
  }

  /* ---------- hodisalar ---------- */
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-x]'); if (!b || !root() || !root().contains(b)) return;
    const a = b.dataset.x, id = b.dataset.id;
    if (a === 'home') return back();
    if (a === 'sellers') return vSellers();
    if (a === 'bcast') return vBcast();
    if (a === 'grp') return vGrp();
    if (a === 'tpl') { MK.tpl = +b.dataset.i; MK.text = TPL[MK.tpl][1]; return vBcast(); }
    if (a === 'bcSend') return bcSend();
    if (a === 'copy') { const ok = await copyText($('#offerTxt').textContent); return toast(ok ? '✅ Nusxalandi' : 'Nusxalab bo\'lmadi — matnni bosib turib belgilang'); }
    if (!isOwner()) return;
    if (a === 'newSeller') { MK.form = { edit: false, id: '', shopName: '', username: '', planType: 'free', commissionPercent: '10' }; MK.found = []; return sellerForm(); }
    if (a === 'editSeller') { const s = MK.list.find(x => x.id === id); MK.form = { edit: true, id: s.id, shopName: s.shopName, username: s.username, planType: s.planType, commissionPercent: String(s.commissionPercent || 10), expiresAt: s.expiresAt, keepExpiry: s.planType === 'monthly' }; return sellerForm(); }
    if (a === 'plan') { MK.form.planType = b.dataset.k; if (MK.form.edit && MK.form.planType !== 'monthly') MK.form.keepExpiry = false; return sellerForm(); }
    if (a === 'pickUser') { MK.form.id = id; if (!MK.form.shopName) MK.form.shopName = ''; if (b.dataset.u && !MK.form.username) MK.form.username = b.dataset.u; return sellerForm(); }
    if (a === 'saveSeller') return saveSeller();
    if (a === 'renew') { const s = MK.list.find(x => x.id === id); const r = await api('/api/market/seller-save', 'POST', { id: s.id, shopName: s.shopName, username: s.username, planType: 'monthly', renew: true }); if (r.ok) { toast('✅ Obuna +30 kunga uzaytirildi'); vSellers(); } return; }
    if (a === 'toggle') { const r = await api('/api/market/seller-toggle', 'POST', { id, active: b.dataset.on === '1' }); if (r.ok) { toast('✅ Yangilandi'); vSellers(); } return; }
    if (a === 'delSeller') { const s = MK.list.find(x => x.id === id); if (!(await ask(`«${s ? s.shopName : id}» do'koni o'chirilsinmi? Kiyimlari ko'rinmay qoladi.`))) return; const r = await api('/api/market/seller-del', 'POST', { id }); if (r.ok) { toast("🗑 O'chirildi"); vSellers(); } }
  });
  document.addEventListener('input', e => { if (e.target.id === 'bcText') { MK.text = e.target.value; } });

  /* ---------- 🏪 Mening Do'konim (sotuvchi) menyu tugmasi ---------- */
  async function loadSeller() {
    let r; try { r = await apiX('/api/seller/me'); } catch (e) { return; }
    window.__seller = r && r.seller ? r.seller : null;
    const b = $('#menuSeller'); if (b) b.hidden = !window.__seller;
  }
  (function mkBtn() {
    const ref = $('#menuStaff') || $('#menuHelp'); if (!ref || $('#menuSeller')) return;
    const b = document.createElement('button'); b.id = 'menuSeller'; b.hidden = true;
    b.innerHTML = "<i>🏪</i><span>Mening Do'konim</span>";
    b.onclick = () => (window.shopOpen ? window.shopOpen('seller') : null);
    ref.parentNode.insertBefore(b, ref.nextSibling);
  })();
  const _show = show;
  show = function (n) { const r = _show(n); if (n === 'menu') loadSeller(); return r; };
  loadSeller();
})();
