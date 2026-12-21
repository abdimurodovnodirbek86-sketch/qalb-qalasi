/* ===== 😂 SUPER-PRANK LINK — server moduli =====
   1) /api/prank/info?from=ID      — hazilni yuborgan do'stning ismi (ilovadagi yakuniy oyna uchun)
   2) notifySender(ctx, fromId)    — ?start=prank_ID orqali kirganda hazil egasiga "tuzoqqa tushdi" xabari
   3) autoBroadcast()              — server yangilanishi bilan BIR MARTA hamma foydalanuvchilarga e'lon (system/prankBroadcastSent)
   4) /prank buyrug'i              — hazilni o'zida sinab ko'rish va do'stga yuborish tugmalari */
module.exports = function mountPrank(ctx) {
  const { app, db, bot, esc, Markup, openBtn, ADMIN_ID, APP_URL, getDB, AUTHQ2 } = ctx;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const FLAG = 'system/prankBroadcastSent', CLAIM = 'system/prankBroadcastClaim', STATS = 'system/prankBroadcastStats';
  const seen = new Map();
  const okObj = o => (o && typeof o === 'object' && !o.error ? o : null);
  const digits = v => String(v || '').replace(/\D/g, '').slice(0, 15);

  const BROADCAST_TEXT =
    '😂 <b>YANGI HAZIL LINKI CHIQDI!</b> Do‘stingizni qo‘rqitib ko‘ring! 😈🔥\n\n' +
    'Endi bitta sirli link orqali do‘stingizning telefonini ekrani darz ketgandek yoki 10 mln yutib tugma barmog‘idan qochadigan qilib kulgili tuzoqqa tushirishingiz mumkin! 👇';

  /* ---------- hazil egasining ismi (ilova uchun) ---------- */
  function routes(R) {
    const { needAuth, wrap } = R;
    app.get('/api/prank/info', needAuth, wrap(async (req, res) => {
      const from = digits(req.query.from); let name = '';
      if (from) { try { const n = await db('GET', `users/${from}/name`); if (typeof n === 'string' && n.trim()) name = n.trim().split(/\s+/)[0].slice(0, 20); } catch (e) {} }
      res.json({ ok: true, name });
    }));
  }

  /* ---------- ?start=prank_ID: hazil egasiga push-xabar ---------- */
  async function notifySender(c, fromRaw) {
    try {
      const from = digits(fromRaw), victim = String(c.from.id);
      if (!from || from === victim) return false;                       // o'zini o'zi qo'rqitsa — xabar yo'q
      const key = from + ':' + victim, now = Date.now();
      if (seen.get(key) && now - seen.get(key) < 3600e3) return false;  // 1 soatda bir xil odam uchun bir marta
      seen.set(key, now); if (seen.size > 5000) seen.clear();
      const nm = esc(String(c.from.first_name || 'Do‘stingiz').slice(0, 30));
      await bot.telegram.sendMessage(from, `😂 <b>${nm}</b> sizning hazil tuzog‘ingizga tushdi!`, { parse_mode: 'HTML', ...openBtn('😈 Yana birini qo‘rqitish', '?tab=prankshare') });
      return true;
    } catch (e) { return false; }
  }

  /* ---------- /prank: o'zida sinab ko'rish + do'stni qo'rqitish ---------- */
  bot.command('prank', async c => {
    try {
      const id = c.from.id, base = APP_URL || '';
      await c.reply('😈 <b>Super-Prank Link</b>\n\nDo‘stingizga sirli link yuboring — u kulgili tuzoqqa tushadi! Avval o‘zingizda sinab ko‘rishingiz mumkin 👇',
        { parse_mode: 'HTML', ...Markup.inlineKeyboard([[Markup.button.webApp('📤 Do‘stimni Qo‘rqitish', base + '?tab=prankshare')], [Markup.button.webApp('👀 O‘zimda sinab ko‘rish', base + '?prank=' + id)]]) });
    } catch (e) { console.error('prank cmd', e.message); }
  });

  /* ---------- BIR MARTALIK avtomatik broadcast ---------- */
  async function autoBroadcast() {
    if ((await db('GET', FLAG)) === true) return { skipped: 'allaqachon yuborilgan' };
    const token = Date.now() + '-' + Math.random().toString(36).slice(2);
    await db('PUT', CLAIM, token);                                      // ikki nusxa bir vaqtda ishga tushsa ham — faqat bittasi yuboradi
    await sleep(1500);
    if ((await db('GET', CLAIM)) !== token) return { skipped: 'boshqa nusxa yubormoqda' };
    await db('PUT', FLAG, true);                                        // DARHOL belgilanadi — qayta-qayta yuborilmaydi
    const r = await fetch(`${getDB()}/users.json?shallow=true${AUTHQ2}`).then(x => x.json()).catch(() => ({}));
    const banned = okObj(await db('GET', 'banned')) || {};
    const ids = Object.keys(r || {}).filter(u => /^\d+$/.test(u) && !banned[u]);
    console.log(`😂 Prank broadcast boshlandi: ${ids.length} ta foydalanuvchi`);
    const kb = openBtn('😈 Do‘stimni Qo‘rqitish', '?tab=prankshare');
    let sent = 0, failed = 0;
    for (const u of ids) {
      try { await bot.telegram.sendMessage(u, BROADCAST_TEXT, { parse_mode: 'HTML', ...kb }); sent++; } catch (e) { failed++; }
      await sleep(50);                                                  // Telegram bloklamasligi uchun
    }
    try { await db('PUT', STATS, { sent, failed, total: ids.length, at: Date.now() }); } catch (e) {}
    console.log(`😂 Prank broadcast tugadi: ${sent} yuborildi, ${failed} yetib bormadi`);
    if (ADMIN_ID) bot.telegram.sendMessage(ADMIN_ID, `😂 <b>Prank broadcast tugadi</b>\n\n✅ Yuborildi: ${sent}\n❌ Yetib bormadi (botni bloklagan): ${failed}\n👥 Jami: ${ids.length}`, { parse_mode: 'HTML' }).catch(() => {});
    return { sent, failed, total: ids.length };
  }
  return { routes, notifySender, autoBroadcast, BROADCAST_TEXT };
};
