/* ===== 🛍 DO'KON — server moduli =====
   server.js ichida: require('./server-shop')({ app, express, db, needAuth, adminOnly, wrap, cleanId, cleanText, esc, bot, ADMIN_ID, limited });
   Muhit o'zgaruvchilari (Render → Environment):
     ADMIN_ID          — admin Telegram ID (8613725938)
     SELLER_USERNAME   — sotuvchi @username (@ belgisiz). Bo'lmasa adminning username'i olinadi
     IMGBB_API_KEY     — https://api.imgbb.com/ dan bepul kalit (telefondan rasm yuklash uchun)
   Ma'lumotlar Firebase'da: shop/products, shop/reviews/{pid}, shop/promos, shop/userPromos, shop/orders
   (rules.json ga o'zgartirish SHART EMAS: hammasi serverdan FIREBASE_SECRET bilan yoziladi/o'qiladi) */
module.exports = function mountShop(ctx) {
  const { app, express, db, needAuth, adminOnly, wrap, cleanId, cleanText, esc, bot, ADMIN_ID } = ctx;
  const mk = ctx.market || null;                       // market-server.js (ko'p sotuvchili rejim)
  const uidOf = ctx.uidOf || (() => null);
  const MAIN_NAME = 'Qalb Collection';
  const limited = ctx.limited || (() => false);

  const CATS = ['dress', 'outer', 'shoes', 'acc'];
  const TIERS = { 100: 5, 300: 10, 500: 15 };           // yulduz → chegirma %
  const IMGBB_KEY = process.env.IMGBB_API_KEY || '';
  const locks = new Set();
  const int = (v, min, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= min && n <= max ? n : null; };
  const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + " so'm";
  const okUrl = u => /^https:\/\/[^\s"'<>]{4,500}$/i.test(String(u || ''));
  const arr = o => (o ? Object.entries(o).map(([id, v]) => ({ id, ...v })) : []);

  async function sellerName() {
    const s = String(process.env.SELLER_USERNAME || '').replace('@', '').trim();
    if (s) return s;
    try { return ((await db('GET', 'private/' + ADMIN_ID)) || {}).username || ''; } catch (e) { return ''; }
  }

  /* ---------- Ommaviy (kirgan foydalanuvchi uchun) ---------- */
  app.get('/api/shop/config', needAuth, wrap(async (req, res) => {
    res.json({ ok: true, seller: await sellerName(), tiers: TIERS, upload: !!IMGBB_KEY });
  }));

  app.get('/api/shop/products', needAuth, wrap(async (req, res) => {
    const sel = mk ? await mk.activeSellers() : {};
    const list = arr(await db('GET', 'shop/products'))
      .filter(p => !p.sellerId || p.sellerId === 'main' || sel[p.sellerId])            // nofaol do'konlar yashiriladi
      .map(p => { const sl = sel[p.sellerId]; return { ...p, sellerId: p.sellerId || 'main', shopName: sl ? sl.shopName : MAIN_NAME, sellerUsername: sl ? sl.sellerUsername : '' }; })
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    res.json({ ok: true, products: list, sellers: Object.entries(sel).map(([id, sl]) => ({ id, shopName: sl.shopName, username: sl.sellerUsername })), mainName: MAIN_NAME });
  }));

  /* ---------- Izohlar ---------- */
  async function recalcRating(pid) {
    const rv = arr(await db('GET', 'shop/reviews/' + pid));
    const cnt = rv.length;
    const avg = cnt ? Math.round(rv.reduce((s, r) => s + (r.rating || 0), 0) / cnt * 10) / 10 : 0;
    if (await db('GET', 'shop/products/' + pid + '/name')) await db('PATCH', 'shop/products/' + pid, { rating: { avg, cnt } });
  }

  app.get('/api/shop/reviews', needAuth, wrap(async (req, res) => {
    const pid = cleanId(req.query.pid);
    const list = arr(await db('GET', 'shop/reviews/' + pid)).sort((a, b) => (b.time || 0) - (a.time || 0)).slice(0, 60)
      .map(r => ({ id: r.id, name: r.name, rating: r.rating, text: r.text, time: r.time, mine: r.id === req.uid }));
    res.json({ ok: true, reviews: list });
  }));

  app.post('/api/shop/review', needAuth, wrap(async (req, res) => {
    const pid = cleanId(req.body.pid), rating = int(req.body.rating, 1, 5);
    const text = cleanText(req.body.text).slice(0, 300);
    if (!pid || !rating || text.length < 2) return res.json({ ok: false, error: "Baho va izoh yozing" });
    if (limited('rv' + req.uid, 10, 3600e3)) return res.json({ ok: false, error: "Birozdan keyin urinib ko'ring" });
    if (!(await db('GET', 'shop/products/' + pid + '/name'))) return res.json({ ok: false, error: 'Mahsulot topilmadi' });
    const u = (await db('GET', 'users/' + req.uid)) || {};
    await db('PUT', `shop/reviews/${pid}/${req.uid}`, { name: u.name || 'Xaridor', rating, text, time: Date.now() });
    await recalcRating(pid);
    res.json({ ok: true });
  }));

  app.post('/api/shop/review-del', needAuth, wrap(async (req, res) => {
    const pid = cleanId(req.body.pid);
    await db('DELETE', `shop/reviews/${pid}/${req.uid}`);
    await recalcRating(pid);
    res.json({ ok: true });
  }));

  /* ---------- Yulduz → promokod ---------- */
  app.post('/api/shop/promo/redeem', needAuth, wrap(async (req, res) => {
    const cost = int(req.body.cost, 1, 100000), pct = TIERS[cost];
    if (!pct) return res.json({ ok: false, error: "Noto'g'ri tarif" });
    if (locks.has(req.uid)) return res.json({ ok: false, error: 'Bir lahza...' });
    locks.add(req.uid);
    try {
      const me = (await db('GET', 'users/' + req.uid)) || {};
      const stars = me.stars || 0;
      if (stars < cost) return res.json({ ok: false, error: `Yulduz yetmaydi: ${stars}/${cost} ⭐` });
      let code = '';
      for (let i = 0; i < 30 && !code; i++) {
        const c = 'QALB-' + (i < 20 ? 100 + Math.floor(Math.random() * 900) : 1000 + Math.floor(Math.random() * 9000));
        if (!(await db('GET', 'shop/promos/' + c))) code = c;
      }
      if (!code) return res.json({ ok: false, error: 'Kod yaratib bo\'lmadi, qayta urinib ko\'ring' });
      const ts = Date.now();
      await Promise.all([
        db('PATCH', 'users/' + req.uid, { stars: stars - cost }),
        db('PUT', 'shop/promos/' + code, { uid: req.uid, pct, cost, used: false, ts }),
        db('PUT', `shop/userPromos/${req.uid}/${code}`, { pct, used: false, ts })
      ]);
      res.json({ ok: true, code, pct, stars: stars - cost });
    } finally { locks.delete(req.uid); }
  }));

  app.get('/api/shop/promo/mine', needAuth, wrap(async (req, res) => {
    const list = arr(await db('GET', 'shop/userPromos/' + req.uid)).filter(p => !p.used).sort((a, b) => b.ts - a.ts)
      .map(p => ({ code: p.id, pct: p.pct, pid: p.pid || '' }));
    res.json({ ok: true, promos: list });
  }));

  async function checkPromo(uid, code, pid) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
    if (!code) return null;
    const p = await db('GET', 'shop/promos/' + code);
    if (!p || p.uid !== uid || p.used) return null;
    if (p.pid && pid && p.pid !== pid) return null;           // guruh taklifi: faqat o'sha kiyimga
    return { code, pct: p.pct, pid: p.pid || '' };
  }
  app.post('/api/shop/promo/check', needAuth, wrap(async (req, res) => {
    const p = await checkPromo(req.uid, req.body.code, cleanId(req.body.pid));
    res.json(p ? { ok: true, ...p } : { ok: false, error: "Promokod topilmadi, ishlatilgan yoki bu kiyimga tegishli emas" });
  }));

  /* ---------- Buyurtma ---------- */
  app.post('/api/shop/order', needAuth, wrap(async (req, res) => {
    const b = req.body || {}, pid = cleanId(b.pid);
    const name = cleanText(b.name).slice(0, 60), address = cleanText(b.address).slice(0, 200);
    const phone = String(b.phone || '').replace(/[^\d+]/g, '').slice(0, 16);
    if (name.length < 2 || address.length < 5 || phone.replace(/\D/g, '').length < 9) return res.json({ ok: false, error: "Ism, telefon va manzilni to'liq kiriting" });
    if (limited('ord' + req.uid, 6, 3600e3)) return res.json({ ok: false, error: "Birozdan keyin urinib ko'ring" });
    const p = await db('GET', 'shop/products/' + pid);
    if (!p || !p.name) return res.json({ ok: false, error: 'Mahsulot topilmadi' });
    const size = cleanText(b.size).slice(0, 8), color = cleanText(b.color).slice(0, 30);
    if ((p.sizes || []).length && !(p.sizes || []).includes(size)) return res.json({ ok: false, error: "O'lchamni tanlang" });
    if ((p.colors || []).length && !(p.colors || []).some(c => c.n === color)) return res.json({ ok: false, error: 'Rangni tanlang' });
    const promo = b.promo ? await checkPromo(req.uid, b.promo, pid) : null;
    if (b.promo && !promo) return res.json({ ok: false, error: "Promokod yaroqsiz" });
    const total = Math.round(p.price * (100 - (promo ? promo.pct : 0)) / 100);
    const oi = mk ? await mk.orderInfo(p) : { live: true, sellerId: 'main', shopName: MAIN_NAME, pct: 0 };
    if (!oi.live) return res.json({ ok: false, error: "Bu do'kon hozircha yopiq" });
    const commission = Math.round(total * (oi.pct || 0) / 100);
    const ts = Date.now();
    const o = { uid: req.uid, pid, pname: p.name, size, color, price: p.price, promo: promo ? promo.code : '', pct: promo ? promo.pct : 0, total, name, phone, address, status: 'new', ts, sellerId: oi.sellerId, shopName: oi.shopName, commissionPct: oi.pct || 0, commission };
    const id = (await db('POST', 'shop/orders', o)).name;
    if (promo) await Promise.all([db('PATCH', 'shop/promos/' + promo.code, { used: true, orderId: id }), db('PATCH', `shop/userPromos/${req.uid}/${promo.code}`, { used: true })]);
    const un = ((await db('GET', 'private/' + req.uid)) || {}).username;
    const text = `🛍 <b>Yangi buyurtma</b> #${esc(id.slice(-6))}\n🏪 ${esc(oi.shopName || MAIN_NAME)}\n\n👗 <b>${esc(p.name)}</b>\n📏 O'lcham: ${esc(size || '—')}\n🎨 Rang: ${esc(color || '—')}\n💰 Narx: ${fmt(p.price)}\n` +
      (promo ? `🎟 Promokod: <code>${esc(promo.code)}</code> (−${promo.pct}%) ✅ tasdiqlangan\n` : '') +
      `✅ <b>Yakuniy: ${fmt(total)}</b>\n` + (commission ? `💼 Ega ulushi (${oi.pct}%): <b>${fmt(commission)}</b>\n` : '') +
      `\n👤 ${esc(name)}\n📞 ${esc(phone)}\n📍 ${esc(address)}\n🔗 ${un ? '@' + esc(un) : `<a href="tg://user?id=${esc(req.uid)}">profil</a>`} (${esc(req.uid)})`;
    const to = new Set([String(ADMIN_ID || '')].filter(Boolean));
    if (oi.sellerId && oi.sellerId !== 'main') to.add(String(oi.sellerId));           // sotuvchiga ham, Egaga ham
    to.forEach(t => bot.telegram.sendMessage(t, text, { parse_mode: 'HTML', disable_web_page_preview: true }).catch(() => {}));
    res.json({ ok: true, id: id.slice(-6), total });
  }));

  /* ---------- ADMIN: mahsulotlar ---------- */
  async function saveProduct(b, restrictSeller) {
    b = b || {};
    const name = cleanText(b.name).slice(0, 80), cat = String(b.cat || '');
    const price = int(b.price, 1, 1e9), oldPrice = b.oldPrice ? int(b.oldPrice, 0, 1e9) : 0;
    if (name.length < 2 || !CATS.includes(cat) || !price || oldPrice === null) return { ok: false, error: "Nomi, kategoriya va narxni to'g'ri kiriting" };
    if (oldPrice && oldPrice <= price) return { ok: false, error: "Eski narx yangisidan katta bo'lishi kerak" };
    const images = (Array.isArray(b.images) ? b.images : []).filter(okUrl).slice(0, 8);
    if (!images.length) return { ok: false, error: 'Kamida 1 ta rasm yuklang' };
    const sizes = [...new Set((Array.isArray(b.sizes) ? b.sizes : []).map(s => cleanText(s).slice(0, 8)).filter(Boolean))].slice(0, 14);
    const colors = (Array.isArray(b.colors) ? b.colors : []).map(c => ({ n: cleanText(c && c.n).slice(0, 30), h: /^#[0-9a-f]{6}$/i.test(c && c.h) ? c.h : '#cccccc' })).filter(c => c.n).slice(0, 12);
    const p = { name, cat, price, oldPrice, images, sizes, colors, material: cleanText(b.material).slice(0, 200), desc: String(b.desc || '').replace(/\r/g, '').trim().slice(0, 1500) };
    const id = cleanId(b.id);
    const old = id ? await db('GET', 'shop/products/' + id) : null;
    if (id && old && old.name) {
      if (restrictSeller && old.sellerId !== restrictSeller) return { ok: false, error: 'Bu kiyim sizniki emas' };
      await db('PATCH', 'shop/products/' + id, p);
      return { ok: true, id, product: { ...old, ...p } };
    }
    const sellerId = restrictSeller || 'main';
    const nid = (await db('POST', 'shop/products', { ...p, sellerId, createdAt: Date.now(), rating: { avg: 0, cnt: 0 } })).name;
    return { ok: true, id: nid, created: true, product: { ...p, sellerId } };
  }

  app.post('/api/shop/admin/product', adminOnly, wrap(async (req, res) => {
    const r = await saveProduct(req.body);
    if (r.ok && req.body.notify && mk) r.notified = await mk.notifyProduct(uidOf(req), r.id, r.product);
    res.json(r);
  }));

  app.post('/api/shop/admin/product-del', adminOnly, wrap(async (req, res) => {
    const id = cleanId(req.body.id);
    if (!id) return res.json({ ok: false });
    await Promise.all([db('DELETE', 'shop/products/' + id), db('DELETE', 'shop/reviews/' + id)]);
    res.json({ ok: true });
  }));

  /* ---------- ADMIN: izohlar ---------- */
  app.post('/api/shop/admin/review-edit', adminOnly, wrap(async (req, res) => {
    const pid = cleanId(req.body.pid), rid = cleanId(req.body.rid), rating = int(req.body.rating, 1, 5);
    const text = cleanText(req.body.text).slice(0, 300);
    if (!pid || !rid || !rating || text.length < 2) return res.json({ ok: false, error: "Ma'lumot to'liq emas" });
    await db('PATCH', `shop/reviews/${pid}/${rid}`, { text, rating });
    await recalcRating(pid);
    res.json({ ok: true });
  }));
  app.post('/api/shop/admin/review-del', adminOnly, wrap(async (req, res) => {
    const pid = cleanId(req.body.pid), rid = cleanId(req.body.rid);
    await db('DELETE', `shop/reviews/${pid}/${rid}`);
    await recalcRating(pid);
    res.json({ ok: true });
  }));

  /* ---------- ❤️ Sevimlilar (wishlist) ---------- */
  app.get('/api/shop/wishlist', needAuth, wrap(async (req, res) => {
    res.json({ ok: true, ids: Object.keys((await db('GET', 'shop/wishlist/' + req.uid)) || {}) });
  }));
  app.post('/api/shop/wishlist', needAuth, wrap(async (req, res) => {
    const pid = cleanId(req.body.pid);
    if (!pid) return res.json({ ok: false });
    const path = `shop/wishlist/${req.uid}/${pid}`;
    if (!req.body.on) { await db('DELETE', path); return res.json({ ok: true }); }
    if (!(await db('GET', 'shop/products/' + pid + '/name'))) return res.json({ ok: false, error: 'Kiyim topilmadi' });
    const cur = (await db('GET', 'shop/wishlist/' + req.uid)) || {};
    if (!cur[pid] && Object.keys(cur).length >= 200) return res.json({ ok: false, error: 'Sevimlilar soni chegaraga yetdi' });
    await db('PUT', path, Date.now());
    res.json({ ok: true });
  }));

  /* ---------- Rasm yuklash (ImgBB) — Ega/admin va sotuvchilar uchun umumiy ---------- */
  async function uploadImage(buf) {
    if (!IMGBB_KEY) return { ok: false, error: "Server sozlanmagan: Render'ga IMGBB_API_KEY qo'shing" };
    if (!Buffer.isBuffer(buf) || buf.length < 100) return { ok: false, error: "Rasm bo'sh" };
    const r = await fetch('https://api.imgbb.com/1/upload?key=' + encodeURIComponent(IMGBB_KEY), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ image: buf.toString('base64') }).toString()
    });
    const j = await r.json().catch(() => ({}));
    const url = j && j.data && (j.data.display_url || j.data.url);
    return url ? { ok: true, url } : { ok: false, error: 'ImgBB: ' + ((j && j.error && j.error.message) || 'yuklanmadi') };
  }
  app.post('/api/shop/admin/upload', adminOnly, express.raw({ type: 'application/octet-stream', limit: '8mb' }), wrap(async (req, res) => {
    res.json(await uploadImage(req.body));
  }));

  return { saveProduct, uploadImage, fmt, MAIN_NAME };
};
