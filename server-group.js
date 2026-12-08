/* ===== 📣 GURUH VA KANALLARDA REKLAMA + GURUH ADMINIGA BONUS — bot moduli =====
   server.js da ulanadi (pastdagi o'rnatish qismi). Firebase: groups/{chatId}, groupRewards/{uid}/{chatId}, deals/{chatId}
   Buyruqlar (guruhda, faqat GURUH ADMINLARI uchun, har biri chatda 30 daqiqada 1 marta): /reklama, /oyin, /bonus
   Muhit o'zgaruvchilari: GROUP_BONUS (default 500), GROUP_MIN_MEMBERS (default 5), GROUP_MAX_REWARDS (default 3), GROUP_DEAL_PCT (default 30) */
module.exports = function mountGroup(ctx) {
  const { bot, db, esc, openBtn, Markup, getBotUser, ADMIN_ID, market } = ctx;
  const BONUS = +process.env.GROUP_BONUS || 500, MIN_MEMBERS = +process.env.GROUP_MIN_MEMBERS || 5;
  const MAX_REWARDS = +process.env.GROUP_MAX_REWARDS || 3, DEAL_PCT = +process.env.GROUP_DEAL_PCT || 30, DEAL_SLOTS = 5;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const cool = new Map(), locks = new Set();
  const botUser = () => getBotUser() || '';
  const tryTell = (to, text, extra) => bot.telegram.sendMessage(to, text, { parse_mode: 'HTML', ...(extra || {}) }).catch(() => null);

  /* ---- Post matnlari (xohlasangiz shu yerda o'zgartiring) ---- */
  const CLOTHES_TEXT = name => `🔥 <b>Diqqat!</b> Faqat ushbu guruh a’zolari uchun maxfiy chegirma ochildi! Atigi ${DEAL_SLOTS} kishiga <b>${esc(name)}</b> −${DEAL_PCT}% arzonroq! Ulgurib qoling 👇`;
  const GAME_TEXT = '👀 Shu guruhdagi 1 kishi sizga yashirin qalb maktubi yozdi! Kimligini bilish uchun kirib tekshiring 👇';

  const link = payload => `https://t.me/${botUser()}?start=${payload}`;
  const isGroup = c => c.chat && ['group', 'supergroup'].includes(c.chat.type);
  async function isGroupAdmin(chatId, uid) {
    if (String(uid) === String(ADMIN_ID)) return true;
    try { const m = await bot.telegram.getChatMember(chatId, uid); return ['creator', 'administrator'].includes(m.status); } catch (e) { return false; }
  }
  const onCooldown = (chatId, k) => { const key = chatId + k, t = cool.get(key) || 0; if (Date.now() - t < 30 * 60e3) return true; cool.set(key, Date.now()); return false; };

  /* ---- Reklama postlari ---- */
  async function pickProduct() {
    const sel = market ? await market.activeSellers() : {};
    const all = Object.entries((await db('GET', 'shop/products')) || {}).map(([id, p]) => ({ id, ...p })).filter(p => p.name && (!p.sellerId || p.sellerId === 'main' || sel[p.sellerId]));
    if (!all.length) return null;
    return all[Math.floor(Math.random() * all.length)];
  }
  async function postClothes(chatId) {
    const p = await pickProduct();
    if (!p) return tryTell(chatId, "🛍 Do'konimizda yangi kiyimlar tez orada! Hozircha ilovani ko'rib chiqing 👇", Markup.inlineKeyboard([[Markup.button.url("🛍 Do'konni ochish", link('grp_shop'))]]));
    // Haqiqiy taklif: guruhning birinchi 5 a'zosi shaxsiy promokod oladi (−DEAL_PCT%, faqat shu kiyimga)
    await db('PUT', 'deals/' + chatId, { pid: p.id, pname: p.name, pct: DEAL_PCT, left: DEAL_SLOTS, ts: Date.now(), claimed: null });
    const kb = Markup.inlineKeyboard([[Markup.button.url(`🎟 −${DEAL_PCT}% olish (${DEAL_SLOTS} kishiga)`, link('deal_' + chatId))], [Markup.button.url("🛍 Do'konni ochish", link('grp_shop'))]]);
    if (p.images && p.images[0]) { const m = await bot.telegram.sendPhoto(chatId, p.images[0], { caption: CLOTHES_TEXT(p.name), parse_mode: 'HTML', ...kb }).catch(() => null); if (m) return m; }
    return tryTell(chatId, CLOTHES_TEXT(p.name), kb);
  }
  const postGame = chatId => tryTell(chatId, GAME_TEXT, Markup.inlineKeyboard([[Markup.button.url('💌 Ilovani ochish', link('grp_game'))]]));

  /* ---- Mijoz "chegirma olish" tugmasi bosganda (/start deal_<chatId>) ---- */
  async function claimDeal(c, chatId) {
    const uid = String(c.from.id), key = 'deal' + chatId;
    if (locks.has(key)) return c.reply('Bir lahza, qayta bosing 🙂');
    locks.add(key);
    try {
      const d = await db('GET', 'deals/' + chatId);
      if (!d || !d.pid) return c.reply("Bu taklif topilmadi yoki muddati o'tgan.");
      if (d.claimed && d.claimed[uid]) return c.reply(`Siz bu taklifni allaqachon olgansiz. Promokodingizni ilovada «⭐ Yulduzlar bilan chegirma» → «Mening promokodlarim» bo'limida topasiz.`);
      if ((d.left || 0) <= 0) return c.reply("😔 Afsus, bu taklifning 5 ta o'rni band bo'lib bo'ldi.");
      let st = 'left'; try { st = (await bot.telegram.getChatMember(chatId, c.from.id)).status; } catch (e) {}
      if (['left', 'kicked'].includes(st)) return c.reply("Bu taklif faqat o'sha guruh a'zolari uchun.");
      const u = await db('GET', 'users/' + uid);
      if (!u || !u.name) return c.reply("Avval ilovani bir marta oching, keyin shu tugmani qayta bosing 👇", { ...openBtn("🎄 Ilovani ochish") });
      let code = '';
      for (let i = 0; i < 30 && !code; i++) { const k = 'GRP-' + (i < 20 ? 100 + Math.floor(Math.random() * 900) : 1000 + Math.floor(Math.random() * 9000)); if (!(await db('GET', 'shop/promos/' + k))) code = k; }
      if (!code) return c.reply('Kod yaratib bo\'lmadi, qayta urinib ko\'ring');
      const ts = Date.now();
      await Promise.all([
        db('PATCH', 'deals/' + chatId, { left: d.left - 1 }), db('PUT', `deals/${chatId}/claimed/${uid}`, ts),
        db('PUT', 'shop/promos/' + code, { uid, pct: d.pct, pid: d.pid, used: false, ts, deal: String(chatId) }),
        db('PUT', `shop/userPromos/${uid}/${code}`, { pct: d.pct, pid: d.pid, used: false, ts })
      ]);
      return c.reply(`🎟 <b>Promokodingiz:</b> <code>${esc(code)}</code>\n«${esc(d.pname)}» uchun −${d.pct}% (faqat shu kiyimga, bir marta).\nQolgan o'rinlar: ${d.left - 1}/${DEAL_SLOTS} 👇`, { parse_mode: 'HTML', ...openBtn("🛍 Kiyimni ochish", `?tab=shop&pid=${encodeURIComponent(d.pid)}`) });
    } finally { locks.delete(key); }
  }

  /* ---- Guruh adminiga +BONUS ⭐ ---- */
  async function giveBonus(chat, uid, silent) {
    const g = (await db('GET', 'groups/' + chat.id)) || {};
    if (g.rewarded) return { ok: false, why: 'already' };
    if (!(await isGroupAdmin(chat.id, uid))) return { ok: false, why: 'notadmin' };
    let n = 0; try { n = await bot.telegram.getChatMembersCount(chat.id); } catch (e) {}
    if (n < MIN_MEMBERS) return { ok: false, why: 'small', n };
    const u = await db('GET', 'users/' + uid);
    if (!u || !u.name) return { ok: false, why: 'nouser' };
    const done = (await db('GET', 'groupRewards/' + uid)) || {};
    if (Object.keys(done).length >= MAX_REWARDS) return { ok: false, why: 'cap' };
    const ts = Date.now();
    await Promise.all([
      db('PATCH', 'users/' + uid, { stars: (u.stars || 0) + BONUS }),
      db('PATCH', 'groups/' + chat.id, { title: chat.title || '', addedBy: String(uid), rewarded: true, rewardedAt: ts }),
      db('PUT', `groupRewards/${uid}/${chat.id}`, ts)
    ]);
    if (!silent) tryTell(uid, `🎁 <b>+${BONUS} ⭐ Oltin Yulduz!</b>\nBotni «${esc(chat.title || 'guruh')}» guruhiga qo'shganingiz uchun bonus hisobingizga tushdi. Ilovada ishlating 👇`, openBtn("🎄 Ilovani ochish"));
    return { ok: true };
  }
  const WHY = {
    small: n => `Guruhda kamida ${MIN_MEMBERS} a'zo bo'lsa (hozir ${n}) +${BONUS} ⭐ bonus beriladi. A'zolar yig'ilgach guruhda /bonus yozing.`,
    nouser: () => `Bonus olish uchun avval ilovani bir marta oching, keyin guruhda /bonus yozing.`,
    cap: () => `Bir kishi ko'pi bilan ${MAX_REWARDS} ta guruh uchun bonus oladi.`,
    notadmin: () => `Bonus faqat guruh adminiga beriladi.`, already: () => `Bu guruh uchun bonus allaqachon berilgan.`
  };

  /* ================= Hodisalar ================= */
  // Bot guruhga qo'shilganda
  bot.on('my_chat_member', async c => {
    try {
      const u = c.update.my_chat_member, chat = u.chat;
      if (!['group', 'supergroup'].includes(chat.type)) return;
      const joined = ['left', 'kicked'].includes(u.old_chat_member.status) && ['member', 'administrator'].includes(u.new_chat_member.status);
      if (!joined || !u.from || u.from.is_bot) return;
      const g = await db('GET', 'groups/' + chat.id);
      if (!g) await db('PUT', 'groups/' + chat.id, { title: chat.title || '', addedBy: String(u.from.id), ts: Date.now(), rewarded: false });
      if (!g || !g.welcomed) {
        await db('PATCH', 'groups/' + chat.id, { welcomed: true });
        await tryTell(chat.id, "🎄 <b>Qalb Archasi</b> guruhga qo'shildi!\nGuruh adminlari uchun buyruqlar:\n/reklama — maxsus chegirma posti\n/oyin — o'yinga taklif posti\n/archa va /qala — guruh viktorinalari", { ...Markup.inlineKeyboard([[Markup.button.url("🎄 Ilovani ochish", link('grp_game'))]]) });
        await sleep(1500); await postClothes(chat.id); await sleep(1500); await postGame(chat.id);
      }
      const r = await giveBonus(chat, u.from.id);
      if (!r.ok && WHY[r.why] && r.why !== 'already') tryTell(u.from.id, '🎁 ' + WHY[r.why](r.n));
    } catch (e) { console.error('my_chat_member', e.message); }
  });

  const adminCmd = (name, fn) => bot.command(name, async c => {
    if (!isGroup(c)) return c.reply("Bu buyruq guruhlarda ishlaydi. Meni guruhga qo'shing 🎄");
    if (!(await isGroupAdmin(c.chat.id, c.from.id))) return c.reply('Bu buyruq faqat guruh adminlari uchun.');
    if (onCooldown(c.chat.id, name)) return c.reply("Bu buyruqni guruhda 30 daqiqada 1 marta ishlatish mumkin ⏳");
    await fn(c);
  });
  adminCmd('reklama', c => postClothes(c.chat.id));
  adminCmd('oyin', c => postGame(c.chat.id));
  bot.command('bonus', async c => {
    if (!isGroup(c)) return c.reply("Bu buyruq guruhda ishlaydi.");
    const r = await giveBonus(c.chat, c.from.id, true);
    if (r.ok) return c.reply(`🎁 +${BONUS} ⭐ hisobingizga tushdi!`);
    return c.reply(WHY[r.why] ? WHY[r.why](r.n) : 'Bonus berib bo\'lmadi');
  });

  return { claimDeal };
};
