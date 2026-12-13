/* ===== 🛍 DO'KON — klient moduli (app.js dan KEYIN yuklanadi) =====
   Ishlatadi: tg, esc, apiX, toast, show, $, $$, me, meData, setStarsUI, NAV_OF, window.__admin */
(function () {
  'use strict';
  // Do'kon admini: Ega yoki canManageShop huquqi bor admin
  const shopAdm = () => !!(S.mode === 'seller' || window.__admin || (window.__staff && (window.__staff.owner || (window.__staff.perms && window.__staff.perms.canManageShop))));
  const CATS = [['all', 'Barchasi'], ['wish', 'Sevimlilar'], ['dress', "Ko'ylaklar"], ['outer', 'Ustki kiyim'], ['shoes', 'Oyoq kiyim'], ['acc', 'Aksessuarlar'], ['sale', 'Chegirmalar']];
  const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  const S = { active: false, view: 'list', cat: 'all', pid: null, products: null, cfg: { seller: '', tiers: { 100: 5, 300: 10, 500: 15 }, upload: false }, promo: null, size: '', color: '', form: null, up: 0, rv: 5, modal: null, prevHeader: null, mode: 'staff', sellers: [], seller: 'all', mainName: 'Qalb Collection', tab: 'items' };
  try { const pr = JSON.parse(sessionStorage.getItem('sh_promo') || 'null'); if (pr && pr.code) S.promo = pr; } catch (e) {}

  /* ----- 💰 Narx formati: 230000 -> "230 000 so‘m" ----- */
  const spaced = v => String(v == null ? '' : v).replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const formatPrice = n => spaced(Math.round(n || 0)).replace(/ /g, '\u00A0') + '\u00A0so‘m';
  const fmt = formatPrice;
  window.formatPrice = formatPrice;
  const priceHint = f => {
    const w = [];
    [['price', 'Yangi'], ['oldPrice', 'Eski']].forEach(([k, nm]) => { const n = +f[k]; if (n > 0 && n < 1000) w.push(`⚠️ ${spaced(n)} so‘m — ${nm} narx juda kichik. <button class="sh-fix" data-a="x1000" data-k="${k}">${spaced(n * 1000)} so‘m qilish</button>`); });
    return w.length ? w.join('<br>') : 'Masalan: 250 000 — narxni so‘mda, to‘liq yozing';
  };
  /* ----- 🎨 Rang nomi -> haqiqiy rang ----- */
  const COLOR_NAMES = { oq: '#FFFFFF', qora: '#1B1B1B', pushti: '#F4A6C0', bej: '#E3CFAE', qizil: '#D7263D', yashil: '#2E8B57', kok: '#2F6FD0', sariq: '#F6D44B', kulrang: '#A7A7A7', binafsha: '#8E5BB5', jigarrang: '#7B4B2A', moviy: '#7EC8F2', krem: '#F5EBD7', oltin: '#C5A059', kumush: '#C9CCD1', zangori: '#3AA6B9', olovrang: '#F2933B', xaki: '#8A8F5B', sholi: '#7A1F3D', ravshan: '#FF6FA5' };
  const COLOR_PRESETS = ['Oq', 'Qora', 'Pushti', 'Bej', 'Qizil', 'Yashil', 'Ko‘k', 'Sariq'];
  const mix = (hex, to, k) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(v + (to - v) * k)); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };
  function nameHex(name) {
    const n = String(name || '').toLowerCase().replace(/[‘’ʻʼ'`´]/g, '');
    const key = Object.keys(COLOR_NAMES).find(k => n.includes(k)); if (!key) return '';
    const h = COLOR_NAMES[key];
    return /\b(toq|tund)/.test(n) ? mix(h, 0, 0.3) : /\b(och|ochiq|nozik)/.test(n) ? mix(h, 255, 0.45) : h;
  }
  const colorHex = c => nameHex(c && c.n) || (c && c.h) || '#cccccc';
  /* ----- ❤️ Sevimlilar (localStorage + Firebase) ----- */
  const HEART = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
  const WK = 'sh_wish';
  const loadWish = () => { try { return new Set(JSON.parse(localStorage.getItem(WK) || '[]')); } catch (e) { return new Set(); } };
  S.wish = loadWish();
  const saveWish = () => { try { localStorage.setItem(WK, JSON.stringify([...S.wish])); } catch (e) {} };
  const wishCount = () => (S.products || []).filter(p => S.wish.has(p.id)).length;
  const disc = p => (p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0);
  const promoFor = p => (S.promo && (!S.promo.pid || S.promo.pid === (p && p.id)) ? S.promo : null);   // guruh promokodlari faqat o'z kiyimiga
  const final = p => Math.round(p.price * (100 - (promoFor(p) ? S.promo.pct : 0)) / 100);
  const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
  const root = () => $('#shopRoot');
  const prod = id => (S.products || []).find(p => p.id === id);
  const catName = k => (CATS.find(c => c[0] === k) || [0, ''])[1];
  function refreshWishUI() {
    $$('.sh-heart').forEach(b => b.classList.toggle('on', S.wish.has(b.dataset.id)));
    $$('.sh-wcount').forEach(b => { b.textContent = wishCount(); });
    $$('.sh-chip[data-k="wish"]').forEach(b => { b.textContent = `❤️ Sevimlilar (${wishCount()})`; });
  }
  function toggleWish(id) {
    const on = !S.wish.has(id);
    on ? S.wish.add(id) : S.wish.delete(id);
    saveWish(); hap();
    apiX('/api/shop/wishlist', 'POST', { pid: id, on }).catch(() => {});
    adEvent({ kind: 'wish', pid: id, on }); if (on && S.view === 'product' && S.pid === id) nudge(id, 'wish');
    if (S.view === 'list' && S.cat === 'wish' && !on) return render();
    refreshWishUI();
  }
  async function syncWish() {
    try {
      const r = await apiX('/api/shop/wishlist'); if (!r || !r.ok) return;
      let synced = false; try { synced = localStorage.getItem('sh_wish_synced') === '1'; } catch (e) {}
      if (!synced && !(r.ids || []).length && S.wish.size) [...S.wish].forEach(id => apiX('/api/shop/wishlist', 'POST', { pid: id, on: true }).catch(() => {}));   // birinchi marta: mahalliy ro'yxatni serverga ko'chirish
      else S.wish = new Set(r.ids || []);
      try { localStorage.setItem('sh_wish_synced', '1'); } catch (e) {}
      saveWish();
      (S.view === 'list' && S.cat === 'wish') ? render() : refreshWishUI();
    } catch (e) {}
  }
  const hap = () => { try { tg.HapticFeedback.impactOccurred('light'); } catch (e) {} };

  async function api(path, method, body) {
    try { const r = await apiX(path, method || 'GET', body); if (!r.ok && r.error) toast(r.error); return r; }
    catch (e) { toast("Internet bilan muammo. Qayta urinib ko'ring"); return { ok: false }; }
  }
  function savePromo() { try { S.promo ? sessionStorage.setItem('sh_promo', JSON.stringify(S.promo)) : sessionStorage.removeItem('sh_promo'); } catch (e) {} }
  function ask(msg) { return new Promise(res => { try { if (tg && tg.showConfirm) return tg.showConfirm(msg, res); } catch (e) {} res(confirm(msg)); }); }

  /* ---------- ochish / yopish ---------- */
  function headerColor(on) {
    try {
      if (!tg || !tg.setHeaderColor) return;
      if (on) { if (S.prevHeader === null) S.prevHeader = tg.headerColor || '#0b1030'; tg.setHeaderColor('#FFFDFB'); }
      else if (S.prevHeader !== null) { tg.setHeaderColor(S.prevHeader); S.prevHeader = null; }
    } catch (e) {}
  }
  function backBtn() { try { if (!tg || !tg.BackButton) return; (S.active && S.view !== 'list') ? tg.BackButton.show() : tg.BackButton.hide(); } catch (e) {} }
  const _show = show;
  show = function (n) {
    const on = n === 'shop';
    document.body.classList.toggle('shop-on', on);
    S.active = on;
    if (!on) closeModal();
    headerColor(on);
    const r = _show(n);
    backBtn();
    return r;
  };
  if (typeof NAV_OF === 'object') NAV_OF.shop = 'shop';
  try { tg && tg.BackButton && tg.BackButton.onClick(() => { if (S.active) goBack(); }); } catch (e) {}

  async function shopOpen(view, pid) {
    S.mode = view === 'seller' ? 'seller' : 'staff';
    S.view = 'list';
    show('shop');
    root().innerHTML = '<div class="sh-spin"></div>';
    const sm = S.mode === 'seller';
    const [pr, cf] = await Promise.all([api(sm ? '/api/seller/products' : '/api/shop/products'), api('/api/shop/config')]);
    if (!pr.ok) { root().innerHTML = '<div class="sh-empty">Do\'kon yuklanmadi 😔<br><br><button class="sh-btn dark" data-a="retry">Qayta urinish</button></div>'; return; }
    S.products = pr.products || []; S.sellers = pr.sellers || []; S.seller = 'all';
    if (!sm) syncWish();
    if (pr.mainName) S.mainName = pr.mainName;
    if (cf.ok) S.cfg = { seller: cf.seller || '', tiers: cf.tiers || S.cfg.tiers, upload: !!cf.upload };
    if (sm) { S.tab = 'items'; return go('admin'); }
    if (view === 'admin' && shopAdm()) return go('admin');
    go('list');
    if (pid && prod(pid)) go('product', pid);
  }
  /* ---------- 🧠 Adaptiv AI: oldindan taxmin (ikkilanish) va shaxsiy stilist ---------- */
  const adEvent = b => { try { window.__arch && window.__arch.event && window.__arch.event(b); } catch (e) {} };
  function clearNudge() { clearTimeout(S.dwellT); const n = $('#shNudge'); if (n) n.remove(); }
  function nudge(pid, why) {
    S.nudged = S.nudged || new Set(); if (S.nudged.has(pid) || S.view !== 'product' || S.pid !== pid || $('#shNudge')) return; S.nudged.add(pid);
    const d = document.createElement('div'); d.id = 'shNudge'; d.className = 'sh-nudge';
    d.innerHTML = `<span class="ic">⛄</span><div class="tx">🤔 Ikkilanyapsanmi? Eng yaqin dugonangga yubor, senga yarashishini aytsin!</div><button class="go" data-a="nudgeGo" data-id="${esc(pid)}">📤 Dugonamga yuborish</button><button class="x" data-a="nudgeX" aria-label="Yopish">✕</button>`;
    (root() || document.body).appendChild(d); hap();
  }
  async function shareFriend(pid) {                                          // dugonaga "fikr so'rash" havolasi (ochiq, bot orqali mini-ilovada aynan shu kiyim ochiladi)
    let bot = (window.__adapt && window.__adapt.bot) || ''; if (!bot) { try { bot = (await (await fetch('/config.json')).json()).bot || ''; } catch (e) {} }
    if (!bot) return toast('Bot topilmadi');
    const p = prod(pid), link = `https://t.me/${bot}?start=p_${pid}`, text = `Dugonam, bu libos menga yarashadimi? 👗${p ? ' ' + p.name : ''} Fikringni ayt!`;
    adEvent({ kind: 'shop_share', pid });
    const url = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text);
    try { if (tg && tg.openTelegramLink) return tg.openTelegramLink(url); } catch (e) {} window.open(url, '_blank');
  }
  function foryou() {
    const a = window.__adapt && window.__adapt.data, sg = a && a.suggestion; if (S.cat !== 'all' || S.seller !== 'all' || !sg || !prod(sg.pid)) return '';
    return `<button class="sh-foryou" data-a="foryou" data-id="${esc(sg.pid)}"><span class="ic">🧵</span><div><b>Siz uchun</b><span>${sg.size ? esc(sg.size) + ' o‘lchamda yangi libos: ' : 'Yangi libos: '}«${esc(sg.name)}»</span></div></button>`;
  }
  function go(v, arg) {
    S.view = v; clearNudge();
    if (v === 'product') { try { window.__arch && window.__arch.shopView(arg); } catch (e) {} const pid0 = arg; S.dwellT = setTimeout(() => { if (S.view === 'product' && S.pid === pid0) { adEvent({ kind: 'shop_dwell', pid: pid0, ms: 10000 }); nudge(pid0, 'dwell'); } }, 10000); S.pid = arg; S.size = ''; S.color = ''; S.rv = 5; const p = prod(arg); if (p && (p.colors || []).length === 1) S.color = p.colors[0].n; }
    render();
    window.scrollTo(0, 0);
    backBtn();
  }
  function goBack() {
    if (S.modal) return closeModal();
    if (S.view === 'adminForm' || S.view === 'adminReviews') return go('admin');
    if (S.mode === 'seller') return menuView();
    go('list');
  }

  /* ---------- umumiy render ---------- */
  function render() {
    const r = root(); if (!r) return;
    const v = S.view;
    r.innerHTML = v === 'list' ? vList() : v === 'product' ? vProduct() : v === 'admin' ? vAdmin() : v === 'adminForm' ? vForm() : vAdminReviews();
    if (v === 'product') { loadReviews(); bindGallery(); }
    if (v === 'adminReviews') loadAdminReviews();
    if (v === 'admin' && S.mode === 'seller' && S.tab === 'orders') loadOrders();
  }

  /* ===================== 1. RO'YXAT ===================== */
  function vList() {
    const items = (S.products || []).filter(p => S.cat === 'all' ? true : S.cat === 'wish' ? S.wish.has(p.id) : S.cat === 'sale' ? p.oldPrice > p.price : p.cat === S.cat).filter(p => S.seller === 'all' || (p.sellerId || 'main') === S.seller);
    const bal = meData.stars || 0;
    return `
    <div class="sh-head">
      <h2 class="sh-title">Do'kon<small>QALB COLLECTION</small></h2>
      <div class="sh-hbtns"><button class="sh-iconbtn sh-wbtn${S.cat === 'wish' ? ' on' : ''}" data-a="cat" data-k="${S.cat === 'wish' ? 'all' : 'wish'}" aria-label="Sevimlilar">${HEART}<b class="sh-wcount">${wishCount()}</b></button>
      ${shopAdm() ? '<button class="sh-iconbtn" data-a="admin" aria-label="Boshqarish">⚙️</button>' : ''}</div>
    </div>
    ${stories()}
    ${foryou()}
    <div class="sh-cats">${CATS.map(c => `<button class="sh-chip${S.cat === c[0] ? ' on' : ''}" data-a="cat" data-k="${c[0]}">${esc(c[0] === 'wish' ? `❤️ Sevimlilar (${wishCount()})` : c[1])}</button>`).join('')}</div>
    <button class="sh-star-banner" data-a="promoModal"><div><b>⭐ Yulduzlar bilan chegirma olish</b><span>${Object.entries(S.cfg.tiers).map(([c, p]) => `${c}⭐ = ${p}%`).join(' · ')} · sizda ${bal} ⭐</span></div><i>🎟</i></button>
    ${S.promo ? `<div class="sh-promo-on"><span>🎟 ${esc(S.promo.code)} · −${S.promo.pct}% faol</span><button data-a="promoOff">Bekor</button></div>` : ''}
    ${items.length ? `<div class="sh-grid">${items.map(card).join('')}</div>` : (S.cat === 'wish' ? '<div class="sh-empty">❤️ Hali sevimli kiyim yo\'q<br><small>Yoqqan kiyimingizdagi yurakchani bosing</small></div>' : '<div class="sh-empty">Bu bo\'limda hozircha kiyim yo\'q ✨</div>')}`;
  }
  function stories() {
    const list = [{ id: 'all', name: 'Barchasi' }, ...(S.sellers.length ? [{ id: 'main', name: S.mainName }] : []), ...S.sellers.map(x => ({ id: x.id, name: x.shopName }))];
    if (list.length < 3) return '';
    return `<div class="sh-stories">${list.map(x => `<button class="sh-story${S.seller === x.id ? ' on' : ''}" data-a="seller" data-id="${esc(x.id)}"><span class="ring"><span class="av">${x.id === 'all' ? '🛍' : esc((x.name || '?').trim().charAt(0).toUpperCase())}</span></span><small>${esc(x.name)}</small></button>`).join('')}</div>`;
  }
  function card(p) {
    const d = disc(p), rt = p.rating && p.rating.cnt ? `<div class="sh-rate">★ ${p.rating.avg} (${p.rating.cnt})</div>` : '';
    return `<div class="sh-card" data-a="open" data-id="${esc(p.id)}">
      <div class="sh-img">${d ? `<span class="sh-badge">-${d}%</span>` : ''}<button class="sh-heart${S.wish.has(p.id) ? ' on' : ''}" data-a="heart" data-id="${esc(p.id)}" aria-label="Sevimlilarga">${HEART}</button><img loading="lazy" src="${esc((p.images || [])[0] || '')}" alt=""></div>
      <div class="sh-info"><div class="sh-name">${esc(p.name)}</div>${S.sellers.length ? `<div class="sh-shoplbl">🏪 ${esc(p.shopName || '')}</div>` : ''}
        <div class="sh-prices"><span class="sh-new${d ? ' sale' : ''}">${fmt(p.price)}</span>${d ? `<span class="sh-old">${fmt(p.oldPrice)}</span>` : ''}</div>${rt}</div></div>`;
  }

  /* ===================== 1b. MAHSULOT SAHIFASI ===================== */
  function vProduct() {
    const p = prod(S.pid); if (!p) return '<div class="sh-empty">Mahsulot topilmadi</div>';
    const d = disc(p), imgs = p.images || [];
    return `
    <button class="sh-back" data-a="back">← Do'kon</button>
    <div class="sh-gal">${d ? `<span class="sh-badge" style="top:14px;left:14px">-${d}%</span>` : ''}<button class="sh-heart big${S.wish.has(p.id) ? ' on' : ''}" data-a="heart" data-id="${esc(p.id)}" aria-label="Sevimlilarga">${HEART}</button>${imgs.length > 1 ? `<span class="sh-count" id="shCount">1/${imgs.length}</span>` : ''}
      <div class="sh-gal-track" id="shTrack">${imgs.map(u => `<img src="${esc(u)}" alt="">`).join('')}</div>
      ${imgs.length > 1 ? `<div class="sh-dots" id="shDots">${imgs.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}</div>
    ${imgs.length > 1 ? `<div class="sh-thumbs" id="shThumbs">${imgs.map((u, i) => `<img src="${esc(u)}" data-a="thumb" data-i="${i}" class="${i ? '' : 'on'}" alt="">`).join('')}</div>` : ''}
    <h2 class="sh-pname">${esc(p.name)}</h2>
    ${p.shopName ? `<div class="sh-shoplbl" style="margin:-2px 0 6px">🏪 ${esc(p.shopName)}</div>` : ''}
    <div class="sh-prices"><span class="sh-ptotal${d ? ' sale' : ''}" style="${d ? 'color:#C0394F' : ''}">${fmt(p.price)}</span>${d ? `<span class="sh-old" style="font-size:15px">${fmt(p.oldPrice)}</span>` : ''}</div>
    ${p.rating && p.rating.cnt ? `<div class="sh-rate" style="font-size:13px">★ ${p.rating.avg} · ${p.rating.cnt} ta sharh</div>` : ''}
    ${(p.colors || []).length ? `<div class="sh-sec">Rang: <span class="sh-selname" id="shColName">${esc(S.color || 'tanlang')}</span></div>
      <div class="sh-colors">${p.colors.map(c => `<button class="sh-color${S.color === c.n ? ' on' : ''}" style="background:${esc(colorHex(c))}" data-a="color" data-n="${esc(c.n)}" aria-label="${esc(c.n)}"></button>`).join('')}</div>` : ''}
    ${(p.sizes || []).length ? `<div class="sh-sec">O'lcham</div>
      <div class="sh-sizes">${p.sizes.map(s => `<button class="sh-size${S.size === s ? ' on' : ''}" data-a="size" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}
    <div class="sh-box" id="shPrice">${priceBox(p)}</div>
    <button class="sh-btn gold" data-a="promoModal">⭐ Yulduzlar bilan chegirma olish</button>
    <button class="sh-btn dark" data-a="order">🛍 Tezkor buyurtma berish</button>
    <button class="sh-btn line" data-a="tglink">💬 Telegram orqali sotuvchiga yozish</button>
    <button class="sh-btn ghost" data-a="ask">❓ Sotuvchiga savol berish</button>
    ${p.material || p.desc ? `<div class="sh-sec">Tavsif va mato</div>${p.material ? `<div class="sh-mat">🧵 ${esc(p.material)}</div>` : ''}${p.desc ? `<div class="sh-text" style="margin-top:6px">${esc(p.desc)}</div>` : ''}` : ''}
    <div class="sh-sec">Mijozlar sharhlari</div>
    <div id="rvBox"><div class="sh-spin" style="margin:14px auto"></div></div>`;
  }
  function priceBox(p) {
    const d = disc(p);
    return `<div class="sh-row"><span>Narx</span><span>${d ? `<s class="sh-old">${fmt(p.oldPrice)}</s> ` : ''}<b>${fmt(p.price)}</b></span></div>
      ${promoFor(p) ? `<div class="sh-row" style="color:#6b5320"><span>🎟 ${esc(S.promo.code)}</span><b>−${S.promo.pct}%</b></div>` : ''}
      <div class="sh-row tot"><span>Yakuniy narx</span><span>${fmt(final(p))}</span></div>
      ${promoFor(p) ? '<div style="text-align:right"><button class="sh-btn sm ghost" data-a="promoOff" style="margin-top:6px">Promokodni olib tashlash</button></div>'
        : `<div class="sh-promo-in"><input id="shPromoIn" type="text" placeholder="Promokod (QALB-123)" autocapitalize="characters"><button class="sh-btn sm dark" data-a="promoApply">Qo'llash</button></div>`}`;
  }
  function refreshPrice() { const p = prod(S.pid), b = $('#shPrice'); if (p && b) b.innerHTML = priceBox(p); }
  function bindGallery() {
    const t = $('#shTrack'); if (!t) return;
    t.addEventListener('scroll', () => {
      const i = Math.round(t.scrollLeft / t.clientWidth);
      const cn = $('#shCount'); if (cn) cn.textContent = (i + 1) + '/' + t.children.length;
      $$('#shDots i').forEach((d, k) => d.classList.toggle('on', k === i));
      $$('#shThumbs img').forEach((d, k) => d.classList.toggle('on', k === i));
    }, { passive: true });
  }

  /* ----- sharhlar ----- */
  async function loadReviews() {
    const pid = S.pid, r = await api('/api/shop/reviews?pid=' + encodeURIComponent(pid));
    const box = $('#rvBox'); if (!box || S.pid !== pid) return;
    const list = r.reviews || [], mine = list.find(x => x.mine);
    if (mine) S.rv = mine.rating;
    box.innerHTML = `${list.length ? list.map(x => rvItem(x, pid)).join('') : '<div class="sh-empty" style="padding:14px">Hozircha sharh yo\'q. Birinchi bo\'ling!</div>'}
      <div class="sh-box"><b style="font-size:14px">${mine ? '✏️ Sharhingizni yangilang' : '✍️ Sharh qoldiring'}</b>
        <div class="sh-stars-pick" id="rvStars">${[1, 2, 3, 4, 5].map(i => `<button data-a="rvStar" data-i="${i}" class="${i <= S.rv ? 'on' : ''}">★</button>`).join('')}</div>
        <textarea id="rvText" maxlength="300" placeholder="Sifat, o'lcham, mato haqida fikringiz...">${esc(mine ? mine.text : '')}</textarea>
        <button class="sh-btn dark" data-a="rvSend">Yuborish</button></div>`;
  }
  function rvItem(x, pid, adminMode) {
    const dt = x.time ? new Date(x.time).toLocaleDateString('uz') : '';
    const acts = adminMode ? `<button data-a="rvAdmEdit" data-pid="${esc(pid)}" data-rid="${esc(x.id)}" data-r="${x.rating}" data-t="${esc(x.text)}">Tahrirlash</button><button data-a="rvAdmDel" data-pid="${esc(pid)}" data-rid="${esc(x.id)}">O'chirish</button>`
      : x.mine ? '<button data-a="rvDel">O\'chirish</button>'
      : shopAdm() ? `<button data-a="rvAdmEdit" data-pid="${esc(pid)}" data-rid="${esc(x.id)}" data-r="${x.rating}" data-t="${esc(x.text)}">Tahrirlash</button><button data-a="rvAdmDel" data-pid="${esc(pid)}" data-rid="${esc(x.id)}">O'chirish</button>` : '';
    return `<div class="sh-rv"><div class="sh-rv-h"><span>${esc(x.name || 'Xaridor')}</span><span class="sh-rv-s">${stars(x.rating || 0)}</span></div>
      <div class="sh-rv-t">${esc(x.text)}</div><div class="sh-rv-d"><span>${esc(dt)}</span>${acts}</div></div>`;
  }
  const EP = () => S.mode === 'seller' ? { save: '/api/seller/product', del: '/api/seller/product-del', up: '/api/seller/upload', list: '/api/seller/products' } : { save: '/api/shop/admin/product', del: '/api/shop/admin/product-del', up: '/api/shop/admin/upload', list: '/api/shop/products' };
  async function reloadProducts() { const r = await api(EP().list); if (r.ok) { S.products = r.products || []; if (S.mode !== 'seller') S.sellers = r.sellers || S.sellers; } }

  /* ===================== 3. YULDUZ → PROMOKOD ===================== */
  async function promoModal() {
    const m = modal('<div class="sh-spin"></div>', mAct);
    const r = await api('/api/shop/promo/mine');
    drawPromo(m, r.promos || []);
  }
  function drawPromo(m, mine) {
    const bal = meData.stars || 0;
    m.firstChild.innerHTML = `<h3>⭐ Yulduzlar bilan chegirma</h3><p>Hisobingizda: <b>${bal} ⭐</b>. Yulduzlarni shaxsiy promokodga almashtiring.</p>
      ${Object.entries(S.cfg.tiers).map(([c, p]) => `<div class="sh-tier"><div><b>${p}% chegirma</b><span>${c} ⭐ evaziga</span></div>
        <button class="sh-btn sm ${bal >= c ? 'dark' : 'ghost'}" data-m="redeem" data-c="${c}" ${bal >= c ? '' : 'disabled'}>${bal >= c ? 'Almashtirish' : `${c - bal} ⭐ kam`}</button></div>`).join('')}
      ${mine.length ? `<label>Mening promokodlarim</label>${mine.map(x => `<div class="sh-mycode"><span>${esc(x.code)} <small>−${x.pct}%${x.pid ? ' · faqat bitta kiyimga' : ''}</small></span><button class="sh-btn sm gold" data-m="use" data-code="${esc(x.code)}" data-pct="${x.pct}" data-pid="${esc(x.pid || '')}">Qo'llash</button></div>`).join('')}` : ''}
      <button class="sh-btn ghost" data-m="close">Yopish</button>`;
  }
  async function mAct(a, b, m) {
    if (a === 'close') return closeModal();
    if (a === 'use') { S.promo = { code: b.dataset.code, pct: +b.dataset.pct, pid: b.dataset.pid || '' }; savePromo(); toast(`🎟 ${S.promo.code} qo'llandi: −${S.promo.pct}%`); closeModal(); return render(); }
    if (a === 'redeem') {
      b.disabled = true;
      const r = await api('/api/shop/promo/redeem', 'POST', { cost: +b.dataset.c });
      if (!r.ok) { b.disabled = false; return; }
      meData.stars = r.stars; try { setStarsUI(); } catch (e) {}
      hap();
      m.firstChild.innerHTML = `<div class="sh-ok"><div class="big">🎟</div><h3>Promokod tayyor!</h3><div class="sh-code">${esc(r.code)}</div>
        <p>−${r.pct}% chegirma · qolgan: ${r.stars} ⭐</p>
        <button class="sh-btn gold" data-m="use" data-code="${esc(r.code)}" data-pct="${r.pct}">Hozir qo'llash</button>
        <button class="sh-btn ghost" data-m="close">Keyinroq</button></div>`;
    }
    if (a === 'order') return sendOrder(b, m);
    if (a === 'rvSave') return saveRvAdmin(b);
    if (a === 'rvPick') { m.dataset.r = b.dataset.i; $$('#rvmStars button').forEach((x, i) => x.classList.toggle('on', i < +b.dataset.i)); }
  }

  /* ===================== 2. BUYURTMA + TELEGRAM ===================== */
  function needChoice(p) {
    if ((p.colors || []).length && !S.color) { toast('Rangni tanlang'); return true; }
    if ((p.sizes || []).length && !S.size) { toast("O'lchamni tanlang"); return true; }
    return false;
  }
  async function tgLink() {
    const p = prod(S.pid); if (!p || needChoice(p)) return;
    const sellerUser = p.sellerUsername || S.cfg.seller;
    if (!sellerUser) return toast("Sotuvchi hali ulanmagan (SELLER_USERNAME)");
    let note = '';
    if (promoFor(p)) {
      const c = await api('/api/shop/promo/check', 'POST', { code: S.promo.code, pid: p.id });
      if (!c.ok) { S.promo = null; savePromo(); refreshPrice(); return; }
      S.promo.pct = c.pct;
      note = `🎟 Promokod: ${S.promo.code} (−${S.promo.pct}%) ✅ tasdiqlangan\n`;
    }
    const msg = `Assalomu alaykum! Buyurtma bermoqchiman:\n\n👗 ${p.name}\n` + (S.size ? `📏 O'lcham: ${S.size}\n` : '') + (S.color ? `🎨 Rang: ${S.color}\n` : '') +
      `💰 Narx: ${fmt(p.price)}\n${note}✅ Yakuniy narx: ${fmt(final(p))}\n🆔 Mahsulot: #${p.id.slice(-6)}`;
    const url = 'https://t.me/' + sellerUser + '?text=' + encodeURIComponent(msg);
    try { if (tg && tg.openTelegramLink) return tg.openTelegramLink(url); } catch (e) {}
    window.open(url, '_blank');
  }
  function orderModal() {
    const p = prod(S.pid); if (!p || needChoice(p)) return;
    modal(`<h3>🛍 Tezkor buyurtma</h3>
      <p><b>${esc(p.name)}</b>${S.size ? ' · ' + esc(S.size) : ''}${S.color ? ' · ' + esc(S.color) : ''}<br>Yakuniy narx: <b>${fmt(final(p))}</b>${promoFor(p) ? ` (🎟 ${esc(S.promo.code)} −${S.promo.pct}%)` : ''}</p>
      <label>Ismingiz</label><input id="ordName" type="text" maxlength="60" value="${esc((typeof me !== 'undefined' && me && me.name) || '')}">
      <label>Telefon raqamingiz</label><input id="ordPhone" type="tel" maxlength="16" placeholder="+998 90 123 45 67">
      <label>Yetkazib berish manzili</label><textarea id="ordAddr" maxlength="200" placeholder="Viloyat, tuman, ko'cha, uy"></textarea>
      <button class="sh-btn dark" data-m="order">✅ Buyurtmani tasdiqlash</button><button class="sh-btn ghost" data-m="close">Bekor qilish</button>`, mAct);
  }
  async function sendOrder(b, m) {
    const p = prod(S.pid); if (!p) return;
    const name = $('#ordName').value.trim(), phone = $('#ordPhone').value.trim(), address = $('#ordAddr').value.trim();
    if (name.length < 2) return toast('Ismingizni kiriting');
    if (phone.replace(/\D/g, '').length < 9) return toast("Telefon raqamini to'g'ri kiriting");
    if (address.length < 5) return toast('Manzilni kiriting');
    b.disabled = true; b.textContent = 'Yuborilmoqda...';
    const r = await api('/api/shop/order', 'POST', { pid: p.id, size: S.size, color: S.color, name, phone, address, promo: promoFor(p) ? S.promo.code : '' });
    if (!r.ok) { b.disabled = false; b.textContent = '✅ Buyurtmani tasdiqlash'; return; }
    if (promoFor(p)) { S.promo = null; savePromo(); refreshPrice(); }
    hap();
    m.firstChild.innerHTML = `<div class="sh-ok"><div class="big">🎉</div><h3>Buyurtma qabul qilindi!</h3><p>Buyurtma raqami: <b>#${esc(r.id)}</b><br>Jami: <b>${fmt(r.total)}</b><br>Tez orada siz bilan bog'lanamiz.</p>
      <button class="sh-btn dark" data-m="close">Yopish</button></div>`;
  }

  /* ===================== 4. ADMIN BOSHQARUVI ===================== */
  const ordStatus = st => ({ new: '🆕 Yangi', confirmed: '✅ Tasdiqlangan', done: '📦 Yetkazildi', cancelled: '❌ Bekor' }[st] || st);
  function sellerInfo() {
    const x = window.__seller; if (!x) return '';
    const plan = x.planType === 'free' ? '🆓 Doimiy tekin' : x.planType === 'monthly' ? `⏳ 1 oylik · ${new Date(x.expiresAt).toLocaleDateString('uz')} gacha` : `📊 Sotuvdan ${x.commissionPercent}% komissiya`;
    return `<div class="sh-promo-on" style="display:block${x.live ? '' : ';background:#fde8e6;border-color:#d9534f;color:#8a1f17'}">${x.live ? '' : '⛔ Do\'kon faol emas. '}${esc(x.shopName)} · ${plan}</div>`;
  }
  function vAdmin() {
    const sm = S.mode === 'seller';
    const tabs = sm ? `<div class="sh-cats"><button class="sh-chip${S.tab === 'items' ? ' on' : ''}" data-a="tab" data-k="items">👗 Kiyimlarim</button><button class="sh-chip${S.tab === 'orders' ? ' on' : ''}" data-a="tab" data-k="orders">📦 Buyurtmalar</button></div>` : '';
    const head = `<button class="sh-back" data-a="back">← ${sm ? 'Menyu' : "Do'kon"}</button>
      <h2 class="sh-title" style="margin-bottom:12px">${sm ? '🏪 Mening Do\'konim' : "👗 Do'konni boshqarish"}</h2>${sm ? sellerInfo() : ''}${tabs}`;
    if (sm && S.tab === 'orders') return head + '<div id="ordBox"><div class="sh-spin"></div></div>';
    return `${head}
      ${S.cfg.upload ? '' : '<div class="sh-promo-on" style="display:block">⚠️ Rasm yuklash uchun Render\'ga <b>IMGBB_API_KEY</b> qo\'shing (api.imgbb.com).</div>'}
      <button class="sh-btn gold" data-a="newItem" style="margin:0 0 12px">➕ Yangi kiyim qo'shish</button>
      ${(S.products || []).length ? S.products.map(p => `<div class="sh-adm-row"><img src="${esc((p.images || [])[0] || '')}" alt="">
        <div class="nm">${esc(p.name)}<small>${esc(catName(p.cat))} · ${fmt(p.price)}${disc(p) ? ` · -${disc(p)}%` : ''}${p.rating && p.rating.cnt ? ` · ★${p.rating.avg}(${p.rating.cnt})` : ''}${!sm && p.shopName ? ` · 🏪 ${esc(p.shopName)}` : ''}</small></div>
        <div class="ac"><button class="sh-btn sm dark" data-a="edit" data-id="${esc(p.id)}">✏️ Tahrir</button>
        ${sm ? '' : `<button class="sh-btn sm line" data-a="admRv" data-id="${esc(p.id)}">💬 Izohlar</button>`}
        <button class="sh-btn sm ghost" data-a="del" data-id="${esc(p.id)}">🗑 O'chirish</button></div></div>`).join('') : '<div class="sh-empty">Hali kiyim qo\'shilmagan</div>'}`;
  }
  async function loadOrders() {
    const r = await api('/api/seller/orders'), b = $('#ordBox'); if (!b) return;
    const l = r.list || [];
    b.innerHTML = l.length ? l.map(o => `<div class="sh-rv"><div class="sh-rv-h"><span>#${esc(o.short)} · ${esc(o.pname)}</span><span style="font-size:12px">${esc(ordStatus(o.status))}</span></div>
      <div class="sh-rv-t">${esc(o.size || '—')} · ${esc(o.color || '—')} · <b>${fmt(o.total)}</b>${o.promo ? ' · 🎟 ' + esc(o.promo) : ''}${o.commission ? `<br>💼 Ega ulushi (${o.commissionPct}%): ${fmt(o.commission)}` : ''}<br>👤 ${esc(o.name)} · <a href="tel:${esc(o.phone)}">${esc(o.phone)}</a><br>📍 ${esc(o.address)}</div>
      <div class="sh-rv-d"><span>${o.ts ? new Date(o.ts).toLocaleString('uz') : ''}</span>${['confirmed', 'done', 'cancelled'].filter(x => x !== o.status).map(x => `<button data-a="ordSt" data-id="${esc(o.id)}" data-st="${x}">${esc(ordStatus(x))}</button>`).join('')}</div></div>`).join('') : '<div class="sh-empty">Hali buyurtma yo\'q</div>';
  }
  function blankForm() { return { id: '', name: '', cat: 'dress', oldPrice: '', price: '', images: [], sizes: ['S', 'M', 'L'], colors: [], material: '', desc: '', notify: false }; }
  function vForm() {
    const f = S.form;
    return `<button class="sh-back" data-a="admin">← Orqaga</button>
      <h2 class="sh-title" style="margin-bottom:10px">${f.id ? '✏️ Tahrirlash' : '➕ Yangi kiyim'}</h2>
      <div class="sh-box" style="margin-top:0">
        <label class="sh-sec" style="margin-top:0">Rasmlar (telefon galereyasidan)</label>
        <label class="sh-upbtn" for="shFile"><span class="ic">📸</span><b>Galereyadan libos rasmlarini tanlash</b><small>Bir nechta rasmni birdan tanlash mumkin</small></label>
        <input id="shFile" class="sh-file" type="file" accept="image/*" multiple>
        <div class="sh-up-grid" id="upGrid">${upGrid()}</div>
        <label class="sh-sec">Nomi</label><input data-f="name" type="text" maxlength="80" value="${esc(f.name)}" placeholder="Masalan: Ipak midi ko'ylak">
        <label class="sh-sec">Kategoriya</label><select data-f="cat">${CATS.filter(c => !['all', 'sale', 'wish'].includes(c[0])).map(c => `<option value="${c[0]}"${f.cat === c[0] ? ' selected' : ''}>${esc(c[1])}</option>`).join('')}</select>
        <div class="sh-two"><div><label class="sh-sec">Eski narx (so'm)</label><input data-f="oldPrice" type="text" inputmode="numeric" value="${esc(spaced(f.oldPrice))}" placeholder="Masalan: 350 000"></div>
        <div><label class="sh-sec">Yangi narx (so'm)</label><input data-f="price" type="text" inputmode="numeric" value="${esc(spaced(f.price))}" placeholder="Masalan: 250 000"></div></div>
        <div class="mut" id="shDiscHint" style="font-size:12px;margin-top:4px">${discHint(f)}</div>
        <div class="sh-hint" id="shPriceHint">${priceHint(f)}</div>
        <label class="sh-sec">Mavjud o'lchamlar</label>
        <div class="sh-pickers" id="szPick">${sizePick(f)}</div>
        <div class="sh-addcolor"><input id="szCustom" type="text" maxlength="8" placeholder="Boshqa (masalan 38)"><button class="sh-btn sm dark" data-a="szAdd">+</button></div>
        <label class="sh-sec">Ranglar</label>
        <div class="sh-presets">${COLOR_PRESETS.map(n => `<button class="sh-preset" data-a="clPreset" data-n="${esc(n)}"><i style="background:${esc(nameHex(n))}"></i>${esc(n)}</button>`).join('')}</div>
        <div id="clList">${colorChips(f)}</div>
        <div class="sh-addcolor"><input id="clHex" type="color" value="#111111"><input id="clName" type="text" maxlength="30" placeholder="Rang nomi (Qora)"><button class="sh-btn sm dark" data-a="clAdd">+</button></div>
        <label class="sh-sec">Mato</label><input data-f="material" type="text" maxlength="200" value="${esc(f.material)}" placeholder="Masalan: 95% ipak, 5% elastan">
        <label class="sh-sec">Batafsil tavsif</label><textarea data-f="desc" maxlength="1500" placeholder="Kesim, uzunlik, parvarish...">${esc(f.desc)}</textarea>
        <label class="sh-chk"><input type="checkbox" data-f="notify" ${f.notify ? 'checked' : ''}><span>🔔 Obunachilarga bildirish<br><small>Rasm va narx bilan hamma foydalanuvchilarga xabar yuboriladi</small></span></label>
      </div>
      <button class="sh-btn dark" data-a="save" id="shSave">💾 Saqlash</button>`;
  }
  const upGrid = () => { const f = S.form; return f.images.map((u, i) => `<div class="sh-up"><img src="${esc(u)}" alt=""><button data-a="imgDel" data-i="${i}">×</button></div>`).join('') + (S.up ? `<div class="sh-up"><div class="pg">${S.up} ta...</div></div>` : ''); };
  const sizePick = f => [...new Set([...SIZES, ...f.sizes])].map(s => `<button class="sh-pick${f.sizes.includes(s) ? ' on' : ''}" data-a="szTog" data-s="${esc(s)}">${esc(s)}</button>`).join('');
  const colorChips = f => f.colors.map((c, i) => `<span class="sh-cchip"><i style="background:${esc(colorHex(c))}"></i>${esc(c.n)}<button data-a="clDel" data-i="${i}">×</button></span>`).join('') || '<span style="font-size:12px;color:#8a8173">Hali rang qo\'shilmagan</span>';
  const discHint = f => { const o = +f.oldPrice, n = +f.price; return o > n && n > 0 ? `Chegirma yorlig'i: -${Math.round((1 - n / o) * 100)}%` : "Eski narx bo'sh bo'lsa, chegirma yorlig'i chiqmaydi"; };

  function compress(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? res(b) : rej(new Error('Rasm tayyorlanmadi')), 'image/jpeg', 0.85);
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Rasmni o'qib bo'lmadi")); };
      im.src = url;
    });
  }
  async function uploadFiles(files) {
    const f = S.form;
    const list = [...files].slice(0, Math.max(0, 8 - f.images.length));
    if (!list.length) return toast('Ko\'pi bilan 8 ta rasm');
    S.up = list.length; $('#upGrid').innerHTML = upGrid();
    for (const file of list) {
      try {
        const blob = await compress(file);
        const r = await fetch(EP().up, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Init-Data': tg ? tg.initData : '' }, body: blob });
        const j = await r.json();
        if (j.ok && j.url) f.images.push(j.url); else toast(j.error || 'Yuklanmadi', true);
      } catch (e) { toast((e && e.message) || 'Yuklashda xato', true); }
      S.up--; if ($('#upGrid')) $('#upGrid').innerHTML = upGrid();
    }
    S.up = 0; if ($('#upGrid')) $('#upGrid').innerHTML = upGrid();
    const fi = $('#shFile'); if (fi) fi.value = '';
  }
  async function saveItem() {
    const f = S.form;
    if (S.up) return toast('Rasmlar yuklanmoqda, kuting...');
    if (!f.images.length) return toast('Kamida 1 ta rasm yuklang');
    if (f.name.trim().length < 2) return toast('Nomini yozing');
    if (!(+f.price > 0)) return toast('Yangi narxni kiriting');
    if (f.oldPrice && +f.oldPrice <= +f.price) return toast("Eski narx yangisidan katta bo'lsin");
    const b = $('#shSave'); b.disabled = true;
    const r = await api(EP().save, 'POST', { notify: !!f.notify, id: f.id, name: f.name, cat: f.cat, oldPrice: +f.oldPrice || 0, price: +f.price, images: f.images, sizes: f.sizes, colors: f.colors, material: f.material, desc: f.desc });
    b.disabled = false;
    if (!r.ok) return;
    toast(f.id ? '✅ Yangilandi' : "✅ Qo'shildi");
    if (r.notified) toast(r.notified.ok ? `🔔 Bildirishnoma ${r.notified.started} kishiga yuborilmoqda` : (r.notified.error || 'Bildirishnoma yuborilmadi'), true);
    await reloadProducts(); go('admin');
  }

  /* admin: izohlar */
  function vAdminReviews() { const p = prod(S.pid); return `<button class="sh-back" data-a="admin">← Orqaga</button><h2 class="sh-title" style="font-size:17px;margin-bottom:10px">💬 ${esc(p ? p.name : '')}</h2><div id="admRvBox"><div class="sh-spin"></div></div>`; }
  async function loadAdminReviews() {
    const pid = S.pid, r = await api('/api/shop/reviews?pid=' + encodeURIComponent(pid));
    const b = $('#admRvBox'); if (!b || S.pid !== pid) return;
    b.innerHTML = (r.reviews || []).length ? r.reviews.map(x => rvItem(x, pid, true)).join('') : '<div class="sh-empty">Izoh yo\'q</div>';
  }
  function editRvModal(b) {
    const m = modal(`<h3>✏️ Izohni tahrirlash</h3><div class="sh-stars-pick" id="rvmStars">${[1, 2, 3, 4, 5].map(i => `<button data-m="rvPick" data-i="${i}" class="${i <= +b.dataset.r ? 'on' : ''}">★</button>`).join('')}</div>
      <textarea id="rvmText" maxlength="300">${esc(b.dataset.t)}</textarea>
      <button class="sh-btn dark" data-m="rvSave" data-pid="${esc(b.dataset.pid)}" data-rid="${esc(b.dataset.rid)}">Saqlash</button><button class="sh-btn ghost" data-m="close">Bekor qilish</button>`, mAct);
    m.dataset.r = b.dataset.r;
  }
  async function saveRvAdmin(b) {
    const m = S.modal, text = $('#rvmText').value.trim();
    const r = await api('/api/shop/admin/review-edit', 'POST', { pid: b.dataset.pid, rid: b.dataset.rid, rating: +m.dataset.r, text });
    if (!r.ok) return;
    closeModal(); toast('✅ Saqlandi'); await reloadProducts(); S.view === 'adminReviews' ? loadAdminReviews() : loadReviews();
  }

  /* ---------- modal yordamchisi ---------- */
  function modal(html, handler) {
    closeModal();
    const m = document.createElement('div'); m.className = 'sh-modal';
    m.innerHTML = '<div class="sh-sheet">' + html + '</div>';
    m.addEventListener('click', e => {
      if (e.target === m) return closeModal();
      const b = e.target.closest('[data-m]');
      if (b && handler) handler(b.dataset.m, b, m);
    });
    document.body.appendChild(m); S.modal = m;
    return m;
  }
  function closeModal() { if (S.modal) { S.modal.remove(); S.modal = null; } }

  /* ---------- asosiy hodisalar ---------- */
  async function act(a, b) {
    const id = b.dataset.id;
    if (a === 'heart') return toggleWish(id);
    if (a === 'retry') return shopOpen();
    if (a === 'nudgeGo') return shareFriend(b.dataset.id);
    if (a === 'nudgeX') return clearNudge();
    if (a === 'foryou') return go('product', b.dataset.id);
    if (a === 'back') return S.mode === 'seller' ? menuView() : go('list');
    if (a === 'seller') { S.seller = id; return render(); }
    if (a === 'cat') { S.cat = b.dataset.k; return render(); }
    if (a === 'open') return go('product', id);
    if (a === 'thumb') { const t = $('#shTrack'); return t.scrollTo({ left: t.clientWidth * +b.dataset.i, behavior: 'smooth' }); }
    if (a === 'color') { S.color = b.dataset.n; $$('.sh-color').forEach(x => x.classList.toggle('on', x === b)); $('#shColName').textContent = S.color; adEvent({ kind: 'shop_pick', pid: S.pid, color: S.color, size: S.size }); return; }
    if (a === 'size') { S.size = b.dataset.s; $$('.sh-size').forEach(x => x.classList.toggle('on', x === b)); adEvent({ kind: 'shop_pick', pid: S.pid, color: S.color, size: S.size }); return; }
    if (a === 'promoModal') return promoModal();
    if (a === 'promoOff') { S.promo = null; savePromo(); return render(); }
    if (a === 'promoApply') {
      const code = ($('#shPromoIn').value || '').trim().toUpperCase(); if (!code) return toast('Promokodni kiriting');
      const r = await api('/api/shop/promo/check', 'POST', { code, pid: S.pid }); if (!r.ok) return;
      S.promo = { code: r.code, pct: r.pct, pid: r.pid || '' }; savePromo(); toast(`🎟 −${r.pct}% qo'llandi`); return render();
    }
    if (a === 'order') return orderModal();
    if (a === 'tglink') return tgLink();
    if (a === 'ask') { const p = prod(S.pid); return window.helpOpen && window.helpOpen(p ? p.name : ''); }
    if (a === 'rvStar') { S.rv = +b.dataset.i; return $$('#rvStars button').forEach((x, i) => x.classList.toggle('on', i < S.rv)); }
    if (a === 'rvSend') {
      const text = ($('#rvText').value || '').trim(); if (text.length < 2) return toast('Izoh yozing');
      const r = await api('/api/shop/review', 'POST', { pid: S.pid, rating: S.rv, text }); if (!r.ok) return;
      toast('✅ Rahmat! Sharhingiz saqlandi'); await reloadProducts(); return loadReviews();
    }
    if (a === 'rvDel') { if (!(await ask("Sharhingiz o'chirilsinmi?"))) return; await api('/api/shop/review-del', 'POST', { pid: S.pid }); await reloadProducts(); return loadReviews(); }
    /* admin */
    if (!shopAdm()) return;
    if (a === 'admin') return go('admin');
    if (a === 'x1000') { const k = b.dataset.k, f = S.form; f[k] = String((+f[k] || 0) * 1000); const inp = $(`[data-f="${k}"]`); if (inp) inp.value = spaced(f[k]); const h = $('#shDiscHint'); if (h) h.textContent = discHint(f); const ph = $('#shPriceHint'); if (ph) ph.innerHTML = priceHint(f); return; }
    if (a === 'clPreset') { const n = b.dataset.n; if (!S.form.colors.some(c => c.n === n)) S.form.colors.push({ n, h: nameHex(n) }); return ($('#clList').innerHTML = colorChips(S.form)); }
    if (a === 'tab') { S.tab = b.dataset.k; return render(); }
    if (a === 'ordSt') { const r = await api('/api/seller/order-status', 'POST', { id, status: b.dataset.st }); if (r.ok) { toast('✅ Holat yangilandi'); loadOrders(); } return; }
    if (a === 'newItem') { S.form = blankForm(); return go('adminForm'); }
    if (a === 'edit') { const p = prod(id); S.form = { id: p.id, name: p.name, cat: p.cat, oldPrice: p.oldPrice || '', price: p.price, images: [...(p.images || [])], sizes: [...(p.sizes || [])], colors: (p.colors || []).map(c => ({ ...c })), material: p.material || '', desc: p.desc || '', notify: false }; return go('adminForm'); }
    if (a === 'del') { if (!(await ask("Bu kiyim o'chirilsinmi? (sharhlari ham o'chadi)"))) return; const r = await api(EP().del, 'POST', { id }); if (r.ok) { toast("🗑 O'chirildi"); await reloadProducts(); render(); } return; }
    if (a === 'admRv') { S.pid = id; return go('adminReviews'); }
    if (a === 'imgDel') { S.form.images.splice(+b.dataset.i, 1); return ($('#upGrid').innerHTML = upGrid()); }
    if (a === 'szTog') { const f = S.form, s = b.dataset.s, i = f.sizes.indexOf(s); i < 0 ? f.sizes.push(s) : f.sizes.splice(i, 1); return ($('#szPick').innerHTML = sizePick(f)); }
    if (a === 'szAdd') { const v = ($('#szCustom').value || '').trim().toUpperCase().slice(0, 8); if (!v) return; if (!S.form.sizes.includes(v)) S.form.sizes.push(v); $('#szCustom').value = ''; return ($('#szPick').innerHTML = sizePick(S.form)); }
    if (a === 'clAdd') { const n = ($('#clName').value || '').trim(); if (!n) return toast('Rang nomini yozing'); S.form.colors.push({ n, h: nameHex(n) || $('#clHex').value }); $('#clName').value = ''; return ($('#clList').innerHTML = colorChips(S.form)); }
    if (a === 'clDel') { S.form.colors.splice(+b.dataset.i, 1); return ($('#clList').innerHTML = colorChips(S.form)); }
    if (a === 'save') return saveItem();
    if (a === 'rvAdmEdit') return editRvModal(b);
    if (a === 'rvAdmDel') { if (!(await ask("Izoh o'chirilsinmi?"))) return; const r = await api('/api/shop/admin/review-del', 'POST', { pid: b.dataset.pid, rid: b.dataset.rid }); if (r.ok) { toast("🗑 O'chirildi"); await reloadProducts(); S.view === 'adminReviews' ? loadAdminReviews() : loadReviews(); } }
  }
  document.addEventListener('click', e => {
    const r = root(); if (!r || !r.contains(e.target)) return;
    const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a, b);
  });
  document.addEventListener('input', e => {
    const t = e.target; if (!t.dataset || !t.dataset.f || !S.form) return;
    let v = t.type === 'checkbox' ? t.checked : t.value; if (t.dataset.f === 'price' || t.dataset.f === 'oldPrice') { v = v.replace(/\D/g, '').slice(0, 10); t.value = spaced(v); }
    S.form[t.dataset.f] = v;
    if (t.dataset.f === 'price' || t.dataset.f === 'oldPrice') { const h = $('#shDiscHint'); if (h) h.textContent = discHint(S.form); const ph = $('#shPriceHint'); if (ph) ph.innerHTML = priceHint(S.form); }
  });
  document.addEventListener('input', e => { if (e.target.id === 'clName') { const h = nameHex(e.target.value), p = $('#clHex'); if (h && p) p.value = h; } });
  document.addEventListener('change', e => {
    if (e.target.id === 'shFile' && e.target.files && e.target.files.length) uploadFiles(e.target.files);
    else if (e.target.dataset && e.target.dataset.f === 'cat' && S.form) S.form.cat = e.target.value;
  });

  /* ---------- ulash: pastki menyu va admin panel ---------- */
  const nav = $('#nav'); if (nav) nav.classList.add('nav6');
  const nb = $('.nav button[data-go="shop"]'); if (nb) nb.onclick = () => shopOpen();
  const ab = $('#admShop'); if (ab) ab.onclick = () => shopOpen('admin');
  try {                                   // ?tab=shop&pid=... (guruh posti, bildirishnoma) → do'kon/kiyim ochiladi
    const q = new URLSearchParams(location.search);
    if (q.get('tab') === 'shop') { window.__deepShop = true; let n = 0; const iv = setInterval(() => { if ($('#screen-home.active') || ++n > 40) { clearInterval(iv); if (n <= 40) shopOpen('', q.get('pid') || ''); } }, 400); }
  } catch (e) {}
  window.shopOpen = shopOpen;
})();
