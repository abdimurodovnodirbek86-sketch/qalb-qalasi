/* ===== 🍾 JASORAT YOKI HAQIQAT — server moduli =====
   Guruhda /jasorat: navbat bilan o'yin, +50 ⭐ mukofot (kunlik chegara bilan), shaxsiy arxivga yozuv.
   Foydalanuvchi qo'shgan "sirli savollar" avval oddiy filtrdan, so'ng ADMIN_ID tasdig'idan o'tadi. */
module.exports = function mountDare(ctx) {
  const { app, db, bot, esc, Markup, openBtn, archive, ADMIN_ID } = ctx;
  const E = require('./dare-engine');
  const ROUND_MS = (ctx.timing && ctx.timing.round) || 45000, DAILY_CAP = 10, STAR_REWARD = 50;
  const rooms = new Map(), names = new Map(), hits = new Map();
  const okObj = o => (o && typeof o === 'object' && !o.error ? o : null);
  const rate = (k, max, ms) => { const now = Date.now(), a = (hits.get(k) || []).filter(t => now - t < ms); if (a.length >= max) { hits.set(k, a); return true; } a.push(now); hits.set(k, a); return false; };
  const alog = (uid, verb, text) => { try { archive && archive.log && archive.log(uid, 'JASORAT', 'Jasorat yoki Haqiqat', `${verb} :: ${text || ''}`); } catch (e) {} };
  let approvedCache = { t: 0, list: [] };

  async function nameOf(uid, fb) {
    const c = names.get(uid); if (c && Date.now() - c.t < 300000) return c.n;
    let n = ''; try { n = await db('GET', `users/${uid}/name`); } catch (e) {}
    n = (typeof n === 'string' && n.trim()) ? n.trim().split(/\s+/)[0] : String(fb || 'Mehmon');
    n = n.slice(0, 20) || 'Mehmon'; names.set(uid, { n, t: Date.now() }); return n;
  }
  async function approvedList() {
    if (Date.now() - approvedCache.t < 60000) return approvedCache.list;
    const o = okObj(await db('GET', 'dareCustomApproved')) || {};
    approvedCache = { t: Date.now(), list: Object.values(o).filter(x => x && x.cat && x.q) };
    return approvedCache.list;
  }
  async function giveReward(uid) {
    const key = 'jasoratDaily/' + uid, today = new Date().toISOString().slice(0, 10);
    let d = okObj(await db('GET', key)); d = d && d.d === today ? d : { d: today, n: 0 };
    if (d.n >= DAILY_CAP) return { capped: true };
    const u = okObj(await db('GET', 'users/' + uid)) || {}, stars = (u.stars || 0) + STAR_REWARD;
    await db('PATCH', 'users/' + uid, { stars });
    await db('PUT', key, { d: today, n: d.n + 1 });
    return { stars: STAR_REWARD, total: stars };
  }

  /* ---------- guruh xonasi (bitta chatga bitta faol o'yin) ---------- */
  const byId = (R, id) => R.players.find(p => p.id === id);
  function makeRoom(chatId, host) { const R = { chatId, host, msgId: 0, phase: 'lobby', players: [], cur: null, timer: null, used: new Set(), created: Date.now(), last: Date.now() }; rooms.set(chatId, R); return R; }
  const lobbyText = R => `🍾 <b>JASORAT YOKI HAQIQAT</b>\n\n👥 O‘yinchilar (${R.players.length}):\n${R.players.map((p, i) => `${i + 1}. ${esc(p.n)}${p.id === R.host ? ' 👑' : ''}`).join('\n') || '— hali hech kim yo‘q —'}\n\nKamida 2 kishi kerak. Qo‘shiling 👇`;
  const lobbyKb = R => ({ reply_markup: { inline_keyboard: [[{ text: '🍾 O‘yinga qo‘shilish', callback_data: 'jrj:' + R.chatId }], [{ text: `▶️ Boshlash (${R.players.length})`, callback_data: 'jrs:' + R.chatId }, { text: '❌ Bekor qilish', callback_data: 'jrx:' + R.chatId }]] } });
  function refreshLobby(R) { if (!R.msgId) return; bot.telegram.editMessageText(R.chatId, R.msgId, undefined, lobbyText(R), { parse_mode: 'HTML', ...lobbyKb(R) }).catch(() => {}); }

  function pickNext(R) {
    const pool = R.players.filter(p => p.id !== (R.cur && R.cur.playerId));
    const list = pool.length ? pool : R.players;
    return list[Math.floor(Math.random() * list.length)];
  }
  function startRound(R) {
    const p = pickNext(R); R.phase = 'round'; R.cur = { playerId: p.id, name: p.n, type: null };
    const txt = `🍾 <b>Galdagi o‘yinchi:</b> ${esc(p.n)}\n\n🤫 Haqiqat yoki 🔥 Jasorat?\n\n⏳ 45 soniya ichida tanlang, aks holda qochib ketgan hisoblanasiz 🐔`;
    bot.telegram.sendMessage(R.chatId, txt, { parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '🤫 Haqiqat', callback_data: 'jch:truth:' + R.chatId }, { text: '🔥 Jasorat', callback_data: 'jch:dare:' + R.chatId }]] } })
      .then(m => { R.roundMsgId = m.message_id; R.last = Date.now(); })
      .catch(() => {});
    clearTimeout(R.timer);
    R.timer = setTimeout(() => chickenOut(R, true), ROUND_MS);
  }
  function chickenOut(R, auto) {
    if (!R.cur || R.cur.type) return; const name = R.cur.name;
    const txt = `🐔 <b>${esc(name)}</b> savoldan qo‘rqib qochdi!\nGuruh a’zolari unga kulgili shart qo‘ysin 😏`;
    bot.telegram.sendMessage(R.chatId, txt, { parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '➡️ Keyingi o‘yinchi', callback_data: 'jnx:' + R.chatId }]] } }).catch(() => {});
    R.cur = null; R.phase = 'wait'; R.last = Date.now();
  }
  async function chooseType(R, type) {
    clearTimeout(R.timer); const approved = await approvedList();
    const it = E.pick(type, null, approved, R.used) || { cat: 'sirlar', t: type, q: 'Savol tugadi, yana boshidan boshlaymiz!' };
    R.used.add(it.cat + '|' + it.q); if (R.used.size > 200) R.used.clear();
    R.cur.type = type; R.cur.item = it;
    const head = type === 'truth' ? '🤫 <b>Haqiqat</b>' : '🔥 <b>Jasorat</b>';
    const txt = `${head} · ${E.catName(it.cat)}\n\n👤 <b>${esc(R.cur.name)}</b>:\n${esc(it.q)}`;
    bot.telegram.sendMessage(R.chatId, txt, { parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '✅ Bajardim (+50 ⭐)', callback_data: 'jdn:' + R.chatId }, { text: '🐔 Bosh tortish', callback_data: 'jck:' + R.chatId }]] } }).catch(() => {});
  }
  async function markDone(R) {
    if (!R.cur || !R.cur.type) return; const p = R.cur;
    const r = await giveReward(p.playerId);
    alog(p.playerId, `${p.type === 'truth' ? 'Haqiqat' : 'Jasorat'} bajardi (guruh)`, `${E.catName(p.item.cat)} :: ${p.item.q}`);
    const msg = r.capped ? `✅ <b>${esc(p.name)}</b> bajardi! (bugungi mukofot limiti to‘ldi)` : `✅ <b>${esc(p.name)}</b> bajardi! +${r.stars} ⭐ (jami: ${r.total})`;
    bot.telegram.sendMessage(R.chatId, msg, { parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '➡️ Keyingi o‘yinchi', callback_data: 'jnx:' + R.chatId }]] } }).catch(() => {});
    R.cur = null; R.phase = 'wait'; R.last = Date.now();
  }
  function cancelRoom(R, text) { clearTimeout(R.timer); if (R.msgId) bot.telegram.editMessageText(R.chatId, R.msgId, undefined, text || '❌ O‘yin bekor qilindi.', { parse_mode: 'HTML' }).catch(() => {}); rooms.delete(R.chatId); }
  const loop = setInterval(() => { const now = Date.now(); rooms.forEach(R => { if (now - R.last > 30 * 60e3) { clearTimeout(R.timer); rooms.delete(R.chatId); } }); }, 5 * 60e3);
  if (loop.unref) loop.unref();

  bot.command(['jasorat', 'jasurlik'], async c => {
    try {
      if (c.chat.type === 'private') return c.reply('🍾 <b>Jasorat yoki Haqiqat</b>\n\nBu o‘yinni guruhda o‘ynang — u yerda <b>/jasorat</b> deb yozing, bot navbat bilan boshqaradi. Ilovada esa 🎮 O‘yinlar bo‘limida 🍾 Shisha Aylantirish bilan o‘zingiz yoki davrada o‘ynashingiz mumkin.', { parse_mode: 'HTML', ...openBtn('🍾 Ilovada o‘ynash', '?tab=dare') });
      if (rooms.has(c.chat.id)) return c.reply('🍾 Bu guruhda o‘yin allaqachon ketyapti. Yuqoridagi xabardan qo‘shiling.');
      const R = makeRoom(c.chat.id, String(c.from.id));
      R.players.push({ id: String(c.from.id), n: await nameOf(String(c.from.id), c.from.first_name) });
      const m = await c.reply(lobbyText(R), { parse_mode: 'HTML', ...lobbyKb(R) }); R.msgId = m.message_id;
    } catch (e) { console.error('jasorat cmd', e.message); }
  });
  bot.action(/^jrj:(-?\d+)$/, async c => {
    const R = rooms.get(+c.match[1]), ans = (t, a) => c.answerCbQuery(t, { show_alert: !!a }).catch(() => {});
    if (!R || R.phase !== 'lobby') return ans('Stol yopilgan');
    const uid = String(c.from.id); if (byId(R, uid)) return ans('Siz allaqachon qo‘shilgansiz ✅');
    R.players.push({ id: uid, n: await nameOf(uid, c.from.first_name) }); R.last = Date.now(); refreshLobby(R); ans('✅ Qo‘shildingiz!');
  });
  bot.action(/^jrs:(-?\d+)$/, async c => {
    const R = rooms.get(+c.match[1]), ans = (t, a) => c.answerCbQuery(t, { show_alert: !!a }).catch(() => {});
    if (!R) return ans('Topilmadi'); if (String(c.from.id) !== R.host) return ans('Faqat boshlovchi (👑) boshlay oladi', true);
    if (R.players.length < 2) return ans('Kamida 2 o‘yinchi kerak', true);
    R.phase = 'wait'; if (R.msgId) bot.telegram.editMessageText(R.chatId, R.msgId, undefined, `🍾 O‘yin boshlandi! ${R.players.map(p => esc(p.n)).join(', ')}`, { parse_mode: 'HTML' }).catch(() => {});
    ans('🍾 Boshlandi!'); startRound(R);
  });
  bot.action(/^jrx:(-?\d+)$/, async c => {
    const R = rooms.get(+c.match[1]), ans = (t, a) => c.answerCbQuery(t, { show_alert: !!a }).catch(() => {});
    if (!R || R.phase !== 'lobby') return ans('Topilmadi'); if (String(c.from.id) !== R.host) return ans('Faqat boshlovchi bekor qila oladi', true);
    cancelRoom(R); ans('Bekor qilindi');
  });
  bot.action(/^jch:(truth|dare):(-?\d+)$/, async c => {
    const R = rooms.get(+c.match[2]), ans = (t, a) => c.answerCbQuery(t, { show_alert: !!a }).catch(() => {});
    if (!R || !R.cur) return ans('Hozir navbat yo‘q'); if (String(c.from.id) !== R.cur.playerId) return ans('Bu sizning navbatingiz emas 🙂', true);
    ans('🍾'); await chooseType(R, c.match[1]);
  });
  bot.action(/^jdn:(-?\d+)$/, async c => {
    const R = rooms.get(+c.match[1]), ans = (t, a) => c.answerCbQuery(t, { show_alert: !!a }).catch(() => {});
    if (!R || !R.cur) return ans('Bu raund allaqachon tugagan'); if (String(c.from.id) !== R.cur.playerId) return ans('Faqat ijrochining o‘zi bosadi', true);
    ans('✅'); await markDone(R);
  });
  bot.action(/^jck:(-?\d+)$/, async c => {
    const R = rooms.get(+c.match[1]), ans = (t, a) => c.answerCbQuery(t, { show_alert: !!a }).catch(() => {});
    if (!R || !R.cur) return ans('Bu raund allaqachon tugagan'); if (String(c.from.id) !== R.cur.playerId) return ans('Faqat ijrochining o‘zi bosadi', true);
    ans('🐔'); clearTimeout(R.timer); chickenOut(R, false);
  });
  bot.action(/^jnx:(-?\d+)$/, async c => {
    const R = rooms.get(+c.match[1]), ans = (t, a) => c.answerCbQuery(t, { show_alert: !!a }).catch(() => {});
    if (!R) return ans('O‘yin topilmadi'); if (R.phase === 'round') return ans('Hozirgi navbat hali tugamagan');
    ans('➡️'); startRound(R);
  });

  /* ---------- "sirli savol" moderatsiyasi (faqat ADMIN_ID tasdiqlaydi) ---------- */
  bot.action(/^dap:(approve|reject):([a-z0-9]+)$/, async c => {
    const ans = (t, a) => c.answerCbQuery(t, { show_alert: !!a }).catch(() => {});
    if (!ADMIN_ID || String(c.from.id) !== String(ADMIN_ID)) return ans('Bu tugma faqat egasi uchun', true);
    const id = c.match[2], p = okObj(await db('GET', 'dareCustomPending/' + id)); if (!p) return ans('Allaqachon ko‘rib chiqilgan');
    if (c.match[1] === 'approve') { await db('PUT', 'dareCustomApproved/' + id, p); approvedCache.t = 0; bot.telegram.sendMessage(p.byId, '✅ Taklif qilgan savolingiz tasdiqlandi — endi o‘yinda chiqishi mumkin! 🎉').catch(() => {}); }
    else bot.telegram.sendMessage(p.byId, '😔 Taklif qilgan savolingiz qabul qilinmadi.').catch(() => {});
    await db('PUT', 'dareCustomPending/' + id, null);
    try { await c.editMessageReplyMarkup(undefined); } catch (e) {}
    ans(c.match[1] === 'approve' ? '✅ Tasdiqlandi' : '🗑 Rad etildi');
  });

  /* ---------- Marshrutlar (ilova: shisha aylantirish) ---------- */
  function routes(R0) {
    const { needAuth, wrap, limited: lim } = R0;
    app.get('/api/dare/approved', needAuth, wrap(async (req, res) => { res.json({ ok: true, list: await approvedList() }); }));
    app.post('/api/dare/pick', needAuth, wrap(async (req, res) => {
      const b = req.body || {}, type = b.type === 'dare' ? 'dare' : b.type === 'truth' ? 'truth' : null;
      const cats = Array.isArray(b.cats) ? b.cats.filter(k => E.ORDER.indexOf(k) >= 0) : null;
      const it = E.pick(type, cats, await approvedList());
      if (!it) return res.json({ ok: false, error: 'Savol topilmadi' });
      res.json({ ok: true, item: it });
    }));
    app.post('/api/dare/log', needAuth, wrap(async (req, res) => {
      const b = req.body || {}, q = String(b.q || '').slice(0, 220), cat = E.ORDER.indexOf(b.cat) >= 0 ? b.cat : 'sirlar', type = b.type === 'dare' ? 'dare' : 'truth';
      if (!q) return res.json({ ok: false });
      alog(req.uid, `${type === 'truth' ? 'Haqiqat' : 'Jasorat'} bajardi (ilova)`, `${E.catName(cat)} :: ${q}`);
      res.json({ ok: true });
    }));
    app.post('/api/dare/suggest', needAuth, wrap(async (req, res) => {
      const b = req.body || {}, text = String(b.text || '').trim(), cat = E.ORDER.indexOf(b.cat) >= 0 ? b.cat : 'sirlar', type = b.type === 'dare' ? 'dare' : 'truth';
      if (lim && lim('dsug' + req.uid, 5, 3600e3)) return res.json({ ok: false, error: 'Birozdan keyin urinib ko‘ring' });
      if (!E.isSafeText(text)) return res.json({ ok: false, error: 'Matn juda qisqa/uzun yoki mos emas' });
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const byName = await nameOf(req.uid, req.tg && req.tg.first_name);
      await db('PUT', 'dareCustomPending/' + id, { cat, t: type, q: text, byId: req.uid, byName, at: Date.now() });
      if (ADMIN_ID) bot.telegram.sendMessage(ADMIN_ID, `💣 <b>Yangi sirli savol taklifi</b>\n👤 ${esc(byName)} (ID ${req.uid})\n${E.catName(cat)} · ${type === 'truth' ? 'Haqiqat' : 'Jasorat'}\n\n${esc(text)}`,
        { parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '✅ Tasdiqlash', callback_data: 'dap:approve:' + id }, { text: '🗑 Rad etish', callback_data: 'dap:reject:' + id }]] } }).catch(() => {});
      res.json({ ok: true });
    }));
  }
  return { routes };
};
