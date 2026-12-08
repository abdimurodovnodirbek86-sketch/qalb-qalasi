/* ===== 👑 EGA + ADMINLAR + 📩 SUPPORT DESK — server moduli =====
   server.js da (shop moduldan OLDIN) ulanadi — pastdagi "o'rnatish" qismiga qarang.
   Firebase tugunlari (hammasi faqat serverdan, FIREBASE_SECRET bilan; rules.json o'zgarmaydi):
     admins/{userId}  → { name, assignedAt, assignedBy, canManageShop, canReplySupport, canBan, canBroadcast }
     tickets/{id}     → { uid, name, username, text, ref, ts, status:'open'|'answered'|'closed', reply:{text,by,byName,ts} }
     ticketIdx/{uid}/{id} → ts
   Ega: 8613725938 (ADMIN_ID env, bo'sh bo'lsa shu raqam). U admins/ da saqlanmaydi — o'chirib bo'lmaydi. */
module.exports = function mountStaff(ctx) {
  const { app, db, wrap, needAuth, cleanId, esc, bot, ADMIN_ID, uidOf, dbq, openBtn } = ctx;
  const limited = ctx.limited || (() => false);
  const OWNER = String(ADMIN_ID || '8613725938');
  const PERMS = ['canManageShop', 'canReplySupport', 'canBan', 'canBroadcast'];
  const pick = o => { const r = {}; PERMS.forEach(k => { r[k] = !!(o && o[k] === true); }); return r; };
  const ALL = pick(Object.fromEntries(PERMS.map(k => [k, true])));
  const cache = new Map();
  const text = (v, n) => String(v == null ? '' : v).replace(/\r/g, '').trim().slice(0, n);

  async function getStaff(uid) {
    if (!uid) return null;
    if (uid === OWNER) return { owner: true, name: 'Ega', ...ALL };
    const c = cache.get(uid);
    if (c && Date.now() - c.t < 8000) return c.v;
    const a = await db('GET', 'admins/' + uid);
    const v = a && typeof a === 'object' && !a.error ? { owner: false, name: a.name || '', ...pick(a) } : null;
    cache.set(uid, { t: Date.now(), v });
    return v;
  }

  /* --- adminOnly o'rniga: yo'l bo'yicha ruxsat (server.js dagi eski /api/admin/* va /api/shop/admin/* yo'llariga ham ta'sir qiladi) --- */
  const NEED = [
    ['/api/shop/admin/', s => s.canManageShop],
    ['/api/admin/ban', s => s.canBan],
    ['/api/admin/broadcast', s => s.canBroadcast],
    ['/api/admin/users', s => s.canBan || s.canBroadcast],
    ['/api/admin/stats', s => s.canBan || s.canBroadcast]
  ];
  async function gate(req, res, next) {
    const deny = () => res.status(403).json({ ok: false, error: "ruxsat yo'q" });
    try {
      const uid = uidOf(req), s = await getStaff(uid);
      if (!s) return deny();
      if (s.owner) return next();
      const rule = NEED.find(([pre]) => req.path.startsWith(pre));
      if (!rule || !rule[1](s)) return deny();           // qolgan hamma narsa (masalan /api/admin/power) — faqat Ega
      if (req.path === '/api/admin/ban') {                // admin boshqa adminni bloklay olmasin
        const t = cleanId(req.body && req.body.id);
        if (t && (await getStaff(t))) return res.status(403).json({ ok: false, error: "Adminni faqat Ega bloklay oladi" });
      }
      next();
    } catch (e) { res.status(500).json({ ok: false, error: 'Xatolik' }); }
  }
  const staffAuth = perm => async (req, res, next) => {
    try {
      const uid = uidOf(req), s = await getStaff(uid);
      if (!s || !(s.owner || s[perm])) return res.status(403).json({ ok: false, error: "ruxsat yo'q" });
      req.uid = uid; req.staff = s; next();
    } catch (e) { res.status(500).json({ ok: false, error: 'Xatolik' }); }
  };
  const ownerOnly = async (req, res, next) => (uidOf(req) === OWNER ? next() : res.status(403).json({ ok: false, error: 'Faqat Ega uchun' }));
  const tell = (to, html, btn) => bot.telegram.sendMessage(to, html, { parse_mode: 'HTML', ...(btn ? openBtn(btn) : {}) }).catch(() => {});

  /* ================= 1. EGA PANELI: adminlarni boshqarish ================= */
  app.get('/api/staff/me', wrap(async (req, res) => {
    const s = await getStaff(uidOf(req));
    if (!s) return res.json({ ok: true, staff: false });
    res.json({ ok: true, staff: true, owner: !!s.owner, name: s.name, perms: pick(s), ownerId: s.owner ? OWNER : undefined });
  }));

  app.get('/api/staff/list', ownerOnly, wrap(async (req, res) => {
    const a = (await db('GET', 'admins')) || {};
    const list = Object.entries(a).filter(([, v]) => v && typeof v === 'object').map(([id, v]) => ({ id, name: v.name || '', assignedAt: v.assignedAt || 0, perms: pick(v) }))
      .sort((x, y) => y.assignedAt - x.assignedAt);
    res.json({ ok: true, owner: { id: OWNER }, list });
  }));

  // Qidiruv: ism, @username yoki ID bo'yicha (tayinlash uchun)
  app.get('/api/staff/search', ownerOnly, wrap(async (req, res) => {
    const q = String(req.query.q || '').toLowerCase().trim().replace(/^@/, '');
    if (q.length < 2) return res.json({ ok: true, list: [] });
    const [users, priv, adm] = await Promise.all([db('GET', 'users'), db('GET', 'private'), db('GET', 'admins')]);
    const list = Object.entries(users || {}).map(([id, u]) => ({ id, name: (u && u.name) || '', username: ((priv || {})[id] || {}).username || '' }))
      .filter(u => u.id !== OWNER && (u.id.includes(q) || u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)))
      .slice(0, 12).map(u => ({ ...u, isAdmin: !!(adm && adm[u.id]) }));
    res.json({ ok: true, list });
  }));

  app.post('/api/staff/add', ownerOnly, wrap(async (req, res) => {
    const id = cleanId(req.body.id), perms = pick(req.body.perms);
    if (!/^\d{5,15}$/.test(id)) return res.json({ ok: false, error: "Telegram ID noto'g'ri" });
    if (id === OWNER) return res.json({ ok: false, error: 'Ega allaqachon barcha huquqlarga ega' });
    if (!PERMS.some(k => perms[k])) return res.json({ ok: false, error: 'Kamida bitta huquq tanlang' });
    const u = await db('GET', 'users/' + id);
    if (!u || !u.name) return res.json({ ok: false, error: "Bu foydalanuvchi ilovaga hali kirmagan. Avval ilovani ochsin" });
    const old = await db('GET', 'admins/' + id);
    await db('PUT', 'admins/' + id, { name: u.name, assignedAt: (old && old.assignedAt) || Date.now(), assignedBy: OWNER, ...perms });
    cache.delete(id);
    if (!old) tell(id, "👮‍♂️ <b>Siz Qalb Archasida admin etib tayinlandingiz!</b>\n\nIlovani oching: Menyu → «👮‍♂️ Boshqaruv Paneli».", "👮‍♂️ Ilovani ochish");
    res.json({ ok: true });
  }));

  app.post('/api/staff/update', ownerOnly, wrap(async (req, res) => {
    const id = cleanId(req.body.id);
    if (id === OWNER) return res.json({ ok: false, error: "Eganing huquqlarini o'zgartirib bo'lmaydi" });
    if (!(await db('GET', 'admins/' + id + '/name'))) return res.json({ ok: false, error: 'Admin topilmadi' });
    await db('PATCH', 'admins/' + id, pick(req.body.perms));
    cache.delete(id);
    res.json({ ok: true });
  }));

  app.post('/api/staff/remove', ownerOnly, wrap(async (req, res) => {
    const id = cleanId(req.body.id);
    if (!id || id === OWNER) return res.json({ ok: false, error: "Egani o'chirib bo'lmaydi" });
    const old = await db('GET', 'admins/' + id);
    await db('DELETE', 'admins/' + id);
    cache.delete(id);
    if (old) tell(id, "ℹ️ Sizning admin huquqlaringiz bekor qilindi.");
    res.json({ ok: true });
  }));

  /* ================= 3. SUPPORT DESK ================= */
  // Mijoz savol yozadi
  app.post('/api/support/ask', needAuth, wrap(async (req, res) => {
    const t = text(req.body.text, 800), ref = text(req.body.ref, 80);
    if (t.length < 3) return res.json({ ok: false, error: 'Savolingizni yozing' });
    if (limited('tk' + req.uid, 6, 3600e3)) return res.json({ ok: false, error: "Soatiga 6 ta savol yuborish mumkin" });
    const [u, p] = await Promise.all([db('GET', 'users/' + req.uid), db('GET', 'private/' + req.uid)]);
    const name = (u && u.name) || 'Mijoz', username = (p && p.username) || '', ts = Date.now();
    const id = (await db('POST', 'tickets', { uid: req.uid, name, username, text: t, ref, ts, status: 'open' })).name;
    await db('PUT', `ticketIdx/${req.uid}/${id}`, ts);
    // Ega va "javob bera oladigan" adminlarga push
    const adm = (await db('GET', 'admins')) || {};
    const to = [OWNER, ...Object.entries(adm).filter(([, v]) => v && v.canReplySupport === true).map(([k]) => k)];
    const msg = `📩 <b>Yangi savol</b>\n👤 ${esc(name)}${username ? ' (@' + esc(username) + ')' : ''}${ref ? '\n🛍 ' + esc(ref) : ''}\n\n${esc(t)}\n\n<i>Javob: Menyu → Boshqaruv Paneli → Savol-javoblar</i>`;
    to.forEach(a => tell(a, msg, '📩 Ilovani ochish'));
    res.json({ ok: true, id });
  }));

  // Mijoz o'z savollarini va javoblarni ko'radi
  app.get('/api/support/mine', needAuth, wrap(async (req, res) => {
    const idx = (await db('GET', 'ticketIdx/' + req.uid)) || {};
    const ids = Object.keys(idx).sort().reverse().slice(0, 20);
    const list = (await Promise.all(ids.map(async id => { const t = await db('GET', 'tickets/' + id); return t && t.text ? { id, text: t.text, ref: t.ref || '', ts: t.ts, status: t.status, reply: t.reply ? { text: t.reply.text, byName: t.reply.byName, ts: t.reply.ts } : null } : null; }))).filter(Boolean);
    res.json({ ok: true, list });
  }));

  // Admin / Ega: savollar ro'yxati
  app.get('/api/support/list', staffAuth('canReplySupport'), wrap(async (req, res) => {
    const j = await dbq('tickets', 'orderBy=%22%24key%22&limitToLast=100');
    const list = j && !j.error ? Object.entries(j).map(([id, t]) => ({ id, ...t })).sort((a, b) => (b.ts || 0) - (a.ts || 0)) : [];
    res.json({ ok: true, list });
  }));

  // Admin / Ega: javob yozish → mijozning Telegramiga bot nomidan xabar
  app.post('/api/support/reply', staffAuth('canReplySupport'), wrap(async (req, res) => {
    const id = cleanId(req.body.id), t = text(req.body.text, 1000);
    if (!id || !t) return res.json({ ok: false, error: 'Javob matnini yozing' });
    const tk = await db('GET', 'tickets/' + id);
    if (!tk || !tk.uid) return res.json({ ok: false, error: 'Savol topilmadi' });
    await db('PATCH', 'tickets/' + id, { status: 'answered', reply: { text: t, by: req.uid, byName: req.staff.owner ? 'Ega' : req.staff.name, ts: Date.now() } });
    let delivered = false;
    try { await bot.telegram.sendMessage(tk.uid, `💬 <b>Do'kon boshqaruvchisi javobi:</b>\n${esc(t)}`, { parse_mode: 'HTML', ...openBtn("❓ Savollarimni ochish") }); delivered = true; } catch (e) {}
    res.json({ ok: true, delivered });
  }));

  app.post('/api/support/close', staffAuth('canReplySupport'), wrap(async (req, res) => {
    const id = cleanId(req.body.id);
    if (!id || !(await db('GET', 'tickets/' + id + '/uid'))) return res.json({ ok: false, error: 'Savol topilmadi' });
    await db('PATCH', 'tickets/' + id, { status: 'closed' });
    res.json({ ok: true });
  }));

  return { gate, getStaff, OWNER };
};
