/* ===== 🏪 KO'P SOTUVCHILI DO'KON (Multi-Vendor) — server moduli =====
   Firebase: sellers/{sellerId} → { shopName, sellerUsername, planType:'free'|'monthly'|'commission', expiresAt, commissionPercent, active, createdAt, createdBy }
             shop/products/{id}.sellerId  ('main' = Eganing o'z do'koni)    shop/orders/{id}.sellerId / commission
   sellerId = sotuvchining Telegram ID si. Hammasi faqat serverdan (FIREBASE_SECRET) o'qiladi/yoziladi → rules.json o'zgarmaydi. */
module.exports = function mountMarket(ctx) {
  const { app, express, db, dbq, needAuth, wrap, cleanId, cleanText, esc, bot, uidOf, openBtn, staff, holder } = ctx;
  const limited = ctx.limited || (() => false);
  const OWNER = String(staff.OWNER);
  const PLANS = ['free', 'monthly', 'commission'];
  const DAY = 86400e3;
  const fmt = n => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + " so'm";
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const tell = (to, html, btn, q) => bot.telegram.sendMessage(to, html, { parse_mode: 'HTML', disable_web_page_preview: true, ...(btn ? openBtn(btn, q) : {}) }).catch(() => {});
  const isLive = s => !!s && typeof s === 'object' && s.active !== false && (s.planType !== 'monthly' || (s.expiresAt || 0) > Date.now());
  const shape = (id, s) => ({ id, shopName: s.shopName, username: s.sellerUsername, planType: s.planType, expiresAt: s.expiresAt || 0, commissionPercent: s.commissionPercent || 0, active: s.active !== false, live: isLive(s), createdAt: s.createdAt || 0 });

  let cache = { t: 0, v: {} };
  async function allSellers(fresh) {
    if (!fresh && Date.now() - cache.t < 8000) return cache.v;
    const o = (await db('GET', 'sellers')) || {};
    const v = {}; for (const [id, s] of Object.entries(o)) if (s && typeof s === 'object' && s.shopName) v[id] = s;
    cache = { t: Date.now(), v }; return v;
  }
  const bust = () => { cache.t = 0; };
  async function activeSellers() { const a = await allSellers(), r = {}; for (const [id, s] of Object.entries(a)) if (isLive(s)) r[id] = s; return r; }

  /* --- server-shop.js ishlatadigan yordamchilar --- */
  async function orderInfo(p) {
    const sid = p.sellerId || 'main';
    if (sid === 'main') return { live: true, sellerId: 'main', shopName: holder.shop ? holder.shop.MAIN_NAME : 'Qalb Collection', pct: 0 };
    const s = (await allSellers())[sid];
    if (!isLive(s)) return { live: false };
    return { live: true, sellerId: sid, shopName: s.shopName, pct: s.planType === 'commission' ? (s.commissionPercent || 0) : 0 };
  }

  /* --- 🔔 Obunachilarga bildirish: yangi kiyim rasmi + narxi --- */
  let nBusy = false;
  async function notifyProduct(actor, id, p) {
    if (nBusy) return { ok: false, error: 'Oldingi bildirishnoma hali yuborilmoqda' };
    if (String(actor) !== OWNER && limited('nt' + actor, 3, 24 * 3600e3)) return { ok: false, error: "Kuniga 3 ta bildirishnoma yuborish mumkin" };
    const shopName = p.sellerId && p.sellerId !== 'main' ? ((await allSellers())[p.sellerId] || {}).shopName : 'Qalb Collection';
    const d = p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
    const cap = `🆕 <b>${esc(p.name)}</b>\n🏪 ${esc(shopName || '')}\n💰 <b>${fmt(p.price)}</b>${d ? `  <s>${fmt(p.oldPrice)}</s> (−${d}%)` : ''}\n\nIlovada ko'ring va buyurtma bering 👇`;
    const users = await fetch(`${ctx.DB}/users.json?shallow=true${ctx.AUTHQ2}`).then(r => r.json()).catch(() => ({}));
    const banned = (await db('GET', 'banned')) || {};
    const ids = Object.keys(users || {}).filter(u => /^\d+$/.test(u) && !banned[u]);
    nBusy = true;
    (async () => {
      let ok = 0, fail = 0;
      for (const u of ids) {
        try { await bot.telegram.sendPhoto(u, p.images[0], { caption: cap, parse_mode: 'HTML', ...openBtn("🛍 Do'konni ochish", '?tab=shop') }); ok++; }
        catch (e) { try { await bot.telegram.sendMessage(u, cap, { parse_mode: 'HTML', ...openBtn("🛍 Do'konni ochish", '?tab=shop') }); ok++; } catch (e2) { fail++; } }
        await sleep(50);
      }
      nBusy = false;
      tell(OWNER, `🔔 Yangi kiyim bildirishnomasi tugadi\n🆕 ${esc(p.name)}\n✅ ${ok}   ❌ ${fail}`);
      if (p.sellerId && p.sellerId !== 'main') tell(p.sellerId, `🔔 «${esc(p.name)}» haqida bildirishnoma yuborildi\n✅ Yetkazildi: ${ok}`);
    })();
    return { ok: true, started: ids.length };
  }

  /* ================= Sotuvchi kabineti ================= */
  const sellerAuth = live => async (req, res, next) => {
    try {
      const s = (await allSellers(true))[req.uid];
      if (!s) return res.json({ ok: false, error: "Sizda do'kon yo'q" });
      if (live && !isLive(s)) return res.json({ ok: false, error: "Do'koningiz faol emas (obuna tugagan yoki o'chirilgan). Ega bilan bog'laning" });
      req.seller = s; next();
    } catch (e) { res.json({ ok: false, error: 'Xatolik' }); }
  };
  const arr = o => (o ? Object.entries(o).map(([id, v]) => ({ id, ...v })) : []);

  app.get('/api/seller/me', needAuth, wrap(async (req, res) => {
    const s = (await allSellers(true))[req.uid];
    res.json({ ok: true, seller: s ? shape(req.uid, s) : null });
  }));
  app.get('/api/seller/products', needAuth, sellerAuth(false), wrap(async (req, res) => {
    const list = arr(await db('GET', 'shop/products')).filter(p => p.sellerId === req.uid).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .map(p => ({ ...p, shopName: req.seller.shopName, sellerUsername: req.seller.sellerUsername }));
    res.json({ ok: true, products: list, sellers: [] });
  }));
  app.post('/api/seller/product', needAuth, sellerAuth(true), wrap(async (req, res) => {
    const r = await holder.shop.saveProduct(req.body, req.uid);
    if (r.ok && req.body.notify) r.notified = await notifyProduct(req.uid, r.id, r.product);
    res.json(r);
  }));
  app.post('/api/seller/product-del', needAuth, sellerAuth(true), wrap(async (req, res) => {
    const id = cleanId(req.body.id);
    const p = id && (await db('GET', 'shop/products/' + id));
    if (!p || p.sellerId !== req.uid) return res.json({ ok: false, error: 'Bu kiyim sizniki emas' });
    await Promise.all([db('DELETE', 'shop/products/' + id), db('DELETE', 'shop/reviews/' + id)]);
    res.json({ ok: true });
  }));
  app.post('/api/seller/upload', needAuth, sellerAuth(true), express.raw({ type: 'application/octet-stream', limit: '8mb' }), wrap(async (req, res) => {
    res.json(await holder.shop.uploadImage(req.body));
  }));
  app.get('/api/seller/orders', needAuth, sellerAuth(false), wrap(async (req, res) => {
    const list = arr(await db('GET', 'shop/orders')).filter(o => o.sellerId === req.uid).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 100)
      .map(o => ({ id: o.id, short: o.id.slice(-6), pname: o.pname, size: o.size, color: o.color, total: o.total, promo: o.promo, commission: o.commission || 0, commissionPct: o.commissionPct || 0, name: o.name, phone: o.phone, address: o.address, status: o.status, ts: o.ts }));
    res.json({ ok: true, list });
  }));
  app.post('/api/seller/order-status', needAuth, sellerAuth(false), wrap(async (req, res) => {
    const id = cleanId(req.body.id), st = String(req.body.status || '');
    if (!['new', 'confirmed', 'done', 'cancelled'].includes(st)) return res.json({ ok: false, error: "Noto'g'ri holat" });
    const o = id && (await db('GET', 'shop/orders/' + id));
    if (!o || o.sellerId !== req.uid) return res.json({ ok: false, error: 'Buyurtma topilmadi' });
    await db('PATCH', 'shop/orders/' + id, { status: st });
    const msg = { confirmed: '✅ Buyurtmangiz tasdiqlandi', done: '📦 Buyurtmangiz yetkazildi. Xaridingiz uchun rahmat!', cancelled: '❌ Buyurtmangiz bekor qilindi' }[st];
    if (msg && o.uid) tell(o.uid, `${msg}\n\n👗 ${esc(o.pname)} · #${esc(id.slice(-6))}\n🏪 ${esc(o.shopName || '')}`);
    res.json({ ok: true });
  }));

  /* ================= Ega paneli: do'konlar va tariflar ================= */
  const ownerOnly = (req, res, next) => (uidOf(req) === OWNER ? next() : res.status(403).json({ ok: false, error: 'Faqat Ega uchun' }));

  app.get('/api/market/sellers', ownerOnly, wrap(async (req, res) => {
    const [sel, orders] = await Promise.all([allSellers(true), db('GET', 'shop/orders')]);
    const st = {};
    for (const o of Object.values(orders || {})) {
      if (!o || o.status === 'cancelled') continue;
      const k = o.sellerId || 'main'; const x = st[k] || (st[k] = { orders: 0, revenue: 0, commission: 0 });
      x.orders++; x.revenue += o.total || 0; x.commission += o.commission || 0;
    }
    const list = Object.entries(sel).map(([id, s]) => ({ ...shape(id, s), stats: st[id] || { orders: 0, revenue: 0, commission: 0 } })).sort((a, b) => b.createdAt - a.createdAt);
    res.json({ ok: true, list, main: st.main || { orders: 0, revenue: 0, commission: 0 }, totalCommission: Object.values(st).reduce((s, x) => s + x.commission, 0) });
  }));

  app.post('/api/market/seller-save', ownerOnly, wrap(async (req, res) => {
    const b = req.body || {};
    const id = cleanId(b.id), shopName = cleanText(b.shopName).slice(0, 40), username = String(b.username || '').replace(/^@/, '').trim();
    const plan = String(b.planType || ''), pct = Math.round(Number(b.commissionPercent));
    if (!/^\d{5,15}$/.test(id)) return res.json({ ok: false, error: "Telegram ID noto'g'ri" });
    if (shopName.length < 2) return res.json({ ok: false, error: "Do'kon nomini kiriting" });
    if (!/^[A-Za-z0-9_]{4,32}$/.test(username)) return res.json({ ok: false, error: "@username noto'g'ri (4-32 belgi, lotin harf/raqam/_)" });
    if (!PLANS.includes(plan)) return res.json({ ok: false, error: 'Tarifni tanlang' });
    if (plan === 'commission' && !(pct >= 1 && pct <= 90)) return res.json({ ok: false, error: "Komissiya 1–90% oralig'ida bo'lsin" });
    const u = await db('GET', 'users/' + id);
    if (!u || !u.name) return res.json({ ok: false, error: "Bu foydalanuvchi ilovaga hali kirmagan. Avval ilovani ochsin" });
    const old = await db('GET', 'sellers/' + id);
    const had = old && old.shopName;
    const now = Date.now();
    let expiresAt = 0;
    if (plan === 'monthly') {
      const keep = had && old.planType === 'monthly' && (old.expiresAt || 0) > now;
      expiresAt = b.renew && keep ? old.expiresAt + 30 * DAY : keep && !b.renew ? old.expiresAt : now + 30 * DAY;
    }
    const rec = { shopName, sellerUsername: username, planType: plan, expiresAt, commissionPercent: plan === 'commission' ? pct : 0, active: true, createdAt: (had && old.createdAt) || now, createdBy: OWNER };
    await db('PUT', 'sellers/' + id, rec);
    bust();
    const planTxt = plan === 'free' ? '🆓 Doimiy tekin' : plan === 'monthly' ? `⏳ 1 oylik (${new Date(expiresAt).toLocaleDateString('uz')} gacha)` : `📊 Sotuvdan ${pct}%`;
    tell(id, had ? `🔄 <b>«${esc(shopName)}»</b> do'koningiz tarifi yangilandi: ${planTxt}` : `🏪 <b>Tabriklaymiz! «${esc(shopName)}» do'koni ochildi.</b>\nTarif: ${planTxt}\n\nIlovada: Menyu → «🏪 Mening Do'konim»`, "🏪 Do'konimni ochish");
    res.json({ ok: true, seller: shape(id, rec) });
  }));

  app.post('/api/market/seller-toggle', ownerOnly, wrap(async (req, res) => {
    const id = cleanId(req.body.id), on = !!req.body.active;
    const s = (await allSellers(true))[id]; if (!s) return res.json({ ok: false, error: "Do'kon topilmadi" });
    if (on && s.planType === 'monthly' && (s.expiresAt || 0) <= Date.now()) return res.json({ ok: false, error: "Obuna muddati tugagan. Tarifni yangilang («+30 kun»)" });
    await db('PATCH', 'sellers/' + id, { active: on }); bust();
    tell(id, on ? `▶️ «${esc(s.shopName)}» do'koningiz qayta faollashtirildi` : `⏸ «${esc(s.shopName)}» do'koningiz vaqtincha o'chirildi. Ega bilan bog'laning`);
    res.json({ ok: true });
  }));

  app.post('/api/market/seller-del', ownerOnly, wrap(async (req, res) => {
    const id = cleanId(req.body.id);
    await db('DELETE', 'sellers/' + id); bust();
    res.json({ ok: true });
  }));

  /* ================= Obuna muddati: avto-nofaol qilish + 3 kun oldin ogohlantirish ================= */
  async function expiryJob() {
    try {
      const all = await allSellers(true), now = Date.now();
      for (const [id, s] of Object.entries(all)) {
        if (s.planType !== 'monthly' || s.active === false) continue;
        if ((s.expiresAt || 0) <= now) {
          await db('PATCH', 'sellers/' + id, { active: false }); bust();
          tell(id, `⏳ «${esc(s.shopName)}» do'koningiz obuna muddati tugadi va do'kon nofaol bo'ldi. Davom etish uchun Ega bilan bog'laning.`);
          tell(OWNER, `⏳ «${esc(s.shopName)}» (@${esc(s.sellerUsername)}, ${esc(id)}) obunasi tugadi — do'kon avtomatik nofaol qilindi.`);
        } else if (s.expiresAt - now < 3 * DAY && !s.warned) {
          await db('PATCH', 'sellers/' + id, { warned: true });
          tell(id, `⚠️ «${esc(s.shopName)}» obunasi ${new Date(s.expiresAt).toLocaleDateString('uz')} da tugaydi.`);
          tell(OWNER, `⚠️ «${esc(s.shopName)}» obunasi 3 kundan kam qoldi (${new Date(s.expiresAt).toLocaleDateString('uz')}).`);
        }
      }
    } catch (e) { console.error('expiryJob', e.message); }
  }
  setInterval(expiryJob, 30 * 60e3); setTimeout(expiryJob, 20e3);

  return { activeSellers, orderInfo, notifyProduct, isLive };
};
