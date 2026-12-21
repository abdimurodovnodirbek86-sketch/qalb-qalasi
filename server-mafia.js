/* ===== 🎭 MAFIYA — server moduli =====
   Onlayn xona (ilova ichida) + Telegram guruh (/mafia). Xonalar server xotirasida (tezkor), mukofot va arxiv — Firebase'ga.
   Firebase:  mafiaDaily/{uid} = { d:'YYYY-MM-DD', n }   (kuniga 5 tagacha mukofotli o'yin)
   Mukofot:   g'olib jamoa a'zolariga +100 ⭐ (users/{uid}/stars) va +50 reyting (users/{uid}/bonus va power) */
module.exports = function mountMafia(ctx) {
  const { app, db, bot, esc, Markup, openBtn, archive } = ctx;
  const getBotUser = ctx.getBotUser || (() => '');
  const E = require('./mafia-engine');
  const T = Object.assign({ reveal: 9000, night: 25000, day: 45000 }, ctx.timing || {});
  const MIN = 4, MAX = 15, DAILY_CAP = 5, R_STARS = 100, R_RATING = 50;
  const rooms = new Map(), names = new Map(), hits = new Map();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const okObj = o => (o && typeof o === 'object' && !o.error ? o : null);
  const rate = (k, max, ms) => { const now = Date.now(), a = (hits.get(k) || []).filter(t => now - t < ms); if (a.length >= max) { hits.set(k, a); return true; } a.push(now); hits.set(k, a); return false; };
  const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newCode = () => { let c; do { c = ''; for (let i = 0; i < 5; i++) c += CODE_CH[Math.floor(Math.random() * CODE_CH.length)]; } while (rooms.has(c)); return c; };
  const cleanCode = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const alog = (uid, verb, text, extra) => { try { archive && archive.log && archive.log(uid, 'MAFIYA', 'Mafiya o‘yini', `${verb} :: ${text || ''} :: ${extra || ''}`); } catch (e) {} };

  async function nameOf(uid, fb) {
    const c = names.get(uid); if (c && Date.now() - c.t < 300000) return c.n;
    let n = ''; try { n = await db('GET', `users/${uid}/name`); } catch (e) {}
    n = (typeof n === 'string' && n.trim()) ? n.trim().split(/\s+/)[0] : String(fb || 'Mehmon');
    n = n.slice(0, 16) || 'Mehmon'; names.set(uid, { n, t: Date.now() }); return n;
  }

  /* ---------- xona va o'yinchilar ---------- */
  const byId = (R, id) => R.players.find(p => p.id === id);
  const snap = R => R.players.map(p => ({ id: p.id, name: p.n, role: p.role, alive: p.alive, selfHealed: p.selfHealed }));
  const activeRoomOf = uid => { for (const R of rooms.values()) if (R.phase !== 'over' && byId(R, uid) && !byId(R, uid).left) return R; return null; };
  function makeRoom(host, chatId) {
    const R = { code: newCode(), host, chatId: chatId || 0, msgId: 0, phase: 'lobby', players: [], round: 0, dur: 0, endsAt: 0, acts: {}, votes: {}, ev: [], seq: 0, notes: {}, created: Date.now(), last: Date.now(), winner: null, rewards: null, summary: '' };
    rooms.set(R.code, R); return R;
  }
  function addPlayer(R, uid, name) {
    if (byId(R, uid)) return 'exists';
    if (R.phase !== 'lobby') return 'O‘yin allaqachon boshlangan';
    if (R.players.length >= MAX) return `Stol to‘lgan (${MAX} kishi)`;
    R.players.push({ id: uid, n: name, alive: true, role: null, shown: false, selfHealed: false, left: false });
    pushEv(R, 'story', `👋 ${name} stolga qo‘shildi`); R.last = Date.now(); refreshLobby(R); return null;
  }
  function pushEv(R, ch, x, u, n) {
    const e = { id: ++R.seq, ch, x, u: u || '', n: n || '', t: Date.now() };
    R.ev.push(e); if (R.ev.length > 150) R.ev.splice(0, R.ev.length - 150); return e;
  }
  const targetsFor = (R, me) => {
    const def = E.ROLES[me.role], alive = R.players.filter(p => p.alive);
    if (!def || !def.act) return [];
    if (def.act === 'kill') return alive.filter(p => !E.isMafia(p.role));
    if (def.act === 'heal') return alive.filter(p => p.id !== me.id || !me.selfHealed);
    return alive.filter(p => p.id !== me.id);
  };
  const chatChannel = (R, me) => {
    if (R.phase === 'lobby' || R.phase === 'over') return 'all';
    if (!me.alive) return 'dead';
    if (R.phase === 'night') return E.isMafia(me.role) ? 'mafia' : null;
    return 'all';
  };

  /* ---------- Telegram guruh yordamchilari ---------- */
  const say = (R, html, extra) => { if (!R.chatId) return; bot.telegram.sendMessage(R.chatId, html, { parse_mode: 'HTML', ...(extra || {}) }).catch(() => {}); };
  const deep = R => { const b = getBotUser(); return b ? `https://t.me/${b}?start=mf_${R.code}` : ''; };
  const openKb = R => { const u = deep(R); return u ? { reply_markup: { inline_keyboard: [[{ text: '📲 O‘yinni ochish', url: u }]] } } : {}; };
  const lobbyText = R => `🎭 <b>MAFIYA</b> — stol ochildi!\n\n👥 O‘yinchilar (${R.players.length}/${MAX}):\n${R.players.map((p, i) => `${i + 1}. ${esc(p.n)}${p.id === R.host ? ' 👑' : ''}`).join('\n')}\n\nKamida ${MIN} kishi kerak. Qo‘shiling, so‘ng ilovada o‘ynaymiz 👇`;
  const lobbyKb = R => {
    const rows = [[{ text: '🎭 O‘yinga qo‘shilish', callback_data: 'mfj:' + R.code }]], u = deep(R);
    if (u) rows.push([{ text: '📲 O‘yinni ochish', url: u }]);
    rows.push([{ text: '▶️ Boshlash', callback_data: 'mfs:' + R.code }, { text: '❌ Bekor qilish', callback_data: 'mfx:' + R.code }]);
    return { reply_markup: { inline_keyboard: rows } };
  };
  function refreshLobby(R) {
    if (!R.chatId || !R.msgId || R._rf) return;
    R._rf = setTimeout(() => { R._rf = null; if (R.phase !== 'lobby') return;
      bot.telegram.editMessageText(R.chatId, R.msgId, undefined, lobbyText(R), { parse_mode: 'HTML', ...lobbyKb(R) }).catch(() => {}); }, 700);
  }
  const closeLobbyMsg = (R, text) => { if (R.chatId && R.msgId) bot.telegram.editMessageText(R.chatId, R.msgId, undefined, text, { parse_mode: 'HTML', ...openKb(R) }).catch(() => {}); };

  /* ---------- o'yin oqimi ---------- */
  function startGame(R) {
    if (R.phase !== 'lobby') return 'O‘yin allaqachon boshlangan';
    if (R.players.length < MIN) return `Kamida ${MIN} o‘yinchi kerak`;
    const roles = E.assignRoles(R.players.map(p => p.id));
    R.players.forEach(p => { p.role = roles[p.id]; p.alive = true; p.shown = false; p.selfHealed = false; });
    R.phase = 'reveal'; R.round = 0; R.dur = T.reveal; R.endsAt = Date.now() + T.reveal; R.summary = E.summary(R.players.length); R.last = Date.now();
    pushEv(R, 'story', `🎭 O‘yin boshlandi! Rollar: ${R.summary}. Rolingizni tekshiring — ${Math.round(T.reveal / 1000)} soniyadan keyin birinchi tun tushadi.`);
    closeLobbyMsg(R, `🎭 <b>MAFIYA boshlandi!</b>\n\n👥 ${R.players.map(p => esc(p.n)).join(', ')}\n\n🃏 Rollar: ${R.summary}\nHar kim o‘z rolini ilovada va bot chatida ko‘radi 🤫`);
    sendRoleDMs(R).catch(() => {});
    return null;
  }
  async function sendRoleDMs(R) {
    for (const p of R.players) {
      const def = E.ROLES[p.role]; let extra = '';
      if (E.isMafia(p.role)) { const mates = R.players.filter(x => x.id !== p.id && E.isMafia(x.role)).map(x => `${esc(x.n)} (${E.label(x.role)})`); extra = mates.length ? `\n\n🤝 Jamoadoshlaringiz: ${mates.join(', ')}` : '\n\n🤝 Mafiyada yolg‘iz Donsiz!'; }
      try { await bot.telegram.sendMessage(p.id, `🎭 <b>Mafiya · ${R.code}</b>\n\nSizning rolingiz: <b>${def.e} ${def.n}</b>\n\n${def.d}${extra}\n\n🤫 Hech kimga ko‘rsatmang!`, { parse_mode: 'HTML', ...openBtn('🎭 O‘yinga qaytish', '?tab=mafia&room=' + R.code) }); } catch (e) {}
      await sleep(50);
    }
  }
  function startNight(R) {
    R.round++; R.phase = 'night'; R.dur = T.night; R.endsAt = Date.now() + T.night; R.acts = {}; R.votes = {};
    pushEv(R, 'story', `🌙 ${R.round}-kecha tushdi. Shahar uxlaydi... Mafiya va maxsus rollar uyg‘onadi.`);
    say(R, `🌙 <b>${R.round}-kecha</b>\nShahar uxlaydi... Maxsus rollar ilovada harakat qilmoqda (${Math.round(T.night / 1000)} soniya) 🤫`, openKb(R));
  }
  function endNight(R) {
    const res = E.resolveNight(snap(R), R.acts);
    const doc = R.players.find(p => p.alive && p.role === 'shifokor'); if (res.selfHealUsed && doc) doc.selfHealed = true;
    res.deaths.forEach(d => { const p = byId(R, d.id); if (p) { p.alive = false; p.shown = true; } });
    Object.keys(res.notes).forEach(id => { R.notes[id] = (R.notes[id] || []).concat(res.notes[id].map(x => ({ r: R.round, x }))); });
    res.story.forEach(l => pushEv(R, 'story', l));
    say(R, `☀️ <b>${R.round}-tong otdi</b>\n\n${res.story.map(esc).join('\n')}`);
    const w = E.checkWin(snap(R)); if (w) return finish(R, w);
    startDay(R);
  }
  function startDay(R) {
    R.phase = 'day'; R.dur = T.day; R.endsAt = Date.now() + T.day; R.votes = {};
    pushEv(R, 'story', `☀️ ${R.round}-kun. Bahs boshlandi! ${Math.round(T.day / 1000)} soniyada kim mafiya ekanini aniqlang va ovoz bering.`);
    const alive = R.players.filter(p => p.alive);
    say(R, `🗣 <b>Bahs vaqti!</b> (${Math.round(T.day / 1000)} soniya)\n\n👥 Tirik o‘yinchilar (${alive.length}): ${alive.map(p => esc(p.n)).join(', ')}\n\nIlovada ovoz bering 🗳`, openKb(R));
  }
  function endDay(R) {
    const t = E.tally(snap(R), R.votes); let msg;
    if (t.out) { const p = byId(R, t.out); p.alive = false; p.shown = true; msg = `⚖️ Ovoz berish yakuni: ${p.n} (${t.counts[t.out]} ovoz) shahardan chiqarildi. U — ${E.label(p.role)} edi.`; }
    else msg = t.tie ? '⚖️ Ovozlar teng bo‘ldi — hech kim chiqarilmadi.' : '⚖️ Yetarli ovoz to‘planmadi — hech kim chiqarilmadi.';
    pushEv(R, 'story', msg); say(R, msg);
    const w = E.checkWin(snap(R)); if (w) return finish(R, w);
    startNight(R);
  }
  async function giveReward(R, p) {
    const key = 'mafiaDaily/' + p.id, today = new Date().toISOString().slice(0, 10);
    let d = okObj(await db('GET', key)); d = d && d.d === today ? d : { d: today, n: 0 };
    if (d.n >= DAILY_CAP) { R.rewards[p.id] = { capped: true }; return; }
    const u = okObj(await db('GET', 'users/' + p.id)) || {}, stars = (u.stars || 0) + R_STARS;
    await db('PATCH', 'users/' + p.id, { stars, bonus: (u.bonus || 0) + R_RATING, power: (u.power || 0) + R_RATING });
    await db('PUT', key, { d: today, n: d.n + 1 });
    R.rewards[p.id] = { stars: R_STARS, rating: R_RATING, total: stars };
  }
  async function finish(R, w) {
    R.phase = 'over'; R.winner = w; R.dur = 0; R.endsAt = 0; R.last = Date.now(); R.rewards = {};
    const team = E.TEAMS[w];
    pushEv(R, 'story', `🏁 O‘yin tugadi! G‘olib: ${team.e} ${team.n}`);
    const roster = R.players.map(p => `${p.alive ? '✅' : '☠️'} ${esc(p.n)} — ${E.label(p.role)}`).join('\n');
    const winners = R.players.filter(p => !p.left && E.teamOf(p.role) === w);
    for (const p of winners) { try { await giveReward(R, p); } catch (e) { console.error('mafia reward', e.message); } }
    for (const p of R.players) {
      if (p.left) continue; const won = winners.indexOf(p) >= 0, r = R.rewards[p.id];
      alog(p.id, won ? 'G‘OLIB bo‘ldi' : 'yutqazdi', `roli ${E.label(p.role)} · ${R.players.length} kishilik o‘yin, ${R.round} tun · g‘olib: ${team.n}`, r && r.stars ? `+${r.stars} ⭐ +${r.rating} reyting` : (r && r.capped ? 'kunlik mukofot limiti' : ''));
      if (won) { const msg = r && r.stars ? `\n\n🎁 Mukofot: +${r.stars} ⭐ Oltin Yulduz va +${r.rating} reyting bali!` : (r && r.capped ? '\n\nℹ️ Bugungi mukofot limiti to‘ldi (kuniga 5 o‘yin).' : '');
        bot.telegram.sendMessage(p.id, `🏆 <b>G‘alaba!</b> ${team.e} ${team.n} yutdi!${msg}`, { parse_mode: 'HTML', ...openBtn('🎄 Archamni ochish') }).catch(() => {}); }
    }
    say(R, `🏁 <b>O‘YIN YAKUNLANDI!</b>\n\n🏆 G‘olib: ${team.e} <b>${team.n}</b>\n\n${roster}\n\n🎁 G‘oliblarga +${R_STARS} ⭐ va +${R_RATING} reyting berildi!\nYana o‘ynash: /mafia`);
  }
  function removePlayer(R, uid) {
    const p = byId(R, uid); if (!p) return;
    if (R.phase === 'lobby') {
      R.players = R.players.filter(x => x.id !== uid);
      if (!R.players.length) { cancelRoom(R, '🎭 Stol yopildi (hamma chiqib ketdi).'); return; }
      if (R.host === uid) R.host = R.players[0].id;
      pushEv(R, 'story', `🚪 ${p.n} stoldan chiqdi`); refreshLobby(R); return;
    }
    p.left = true;
    if (R.phase !== 'over' && p.alive) {
      p.alive = false; p.shown = true; pushEv(R, 'story', `🚪 ${p.n} o‘yindan chiqib ketdi. U — ${E.label(p.role)} edi.`);
      const w = E.checkWin(snap(R)); if (w) { finish(R, w).catch(() => {}); return; }
    }
    if (R.players.every(x => x.left)) rooms.delete(R.code);
  }
  function cancelRoom(R, text) { if (R._rf) clearTimeout(R._rf); closeLobbyMsg(R, text || '❌ Stol bekor qilindi.'); rooms.delete(R.code); }

  function advance(R) {
    if (R.phase === 'reveal') startNight(R);
    else if (R.phase === 'night') endNight(R);
    else if (R.phase === 'day') endDay(R);
  }
  const tickMs = ctx.timing ? 40 : 500;
  const loop = setInterval(() => {
    const now = Date.now();
    rooms.forEach(R => {
      try {
        if (R.phase === 'lobby') { if (now - R.created > 30 * 60e3 || now - R.last > 20 * 60e3) cancelRoom(R, '⌛ Stol vaqti tugadi.'); }
        else if (R.phase === 'over') { if (now - R.last > 15 * 60e3) rooms.delete(R.code); }
        else if (now - R.last > 60 * 60e3) rooms.delete(R.code);
        else if (R.endsAt && now >= R.endsAt) { R.endsAt = 0; Promise.resolve(advance(R)).catch(e => console.error('mafia advance', e.message)); }
      } catch (e) { console.error('mafia tick', e.message); }
    });
  }, tickMs);
  if (loop.unref) loop.unref();

  /* ---------- har bir o'yinchi uchun shaxsiy ko'rinish ---------- */
  function view(R, uid, since) {
    const me = byId(R, uid), over = R.phase === 'over';
    const dead = !!me && !me.alive && R.phase !== 'lobby', mafia = !!(me && me.role && E.isMafia(me.role));
    const reveal = p => !!p.role && (over || p.shown || p.id === uid || dead || (mafia && E.isMafia(p.role)));
    const out = { ok: true, now: Date.now(), code: R.code, phase: R.phase, round: R.round, endsAt: R.endsAt, dur: R.dur, host: R.host, min: MIN, max: MAX, summary: R.summary, winner: R.winner, last: R.seq,
      players: R.players.map(p => ({ id: p.id, n: p.n, alive: p.alive, left: !!p.left, role: reveal(p) ? p.role : null })), votes: R.phase === 'day' ? R.votes : {} };
    if (me) {
      const def = me.role ? E.ROLES[me.role] : null;
      out.me = { id: me.id, role: me.role, alive: me.alive, act: def ? def.act : null, selfHealed: me.selfHealed, chatCh: chatChannel(R, me),
        targets: (R.phase === 'night' && me.alive && def && def.act) ? targetsFor(R, me).map(p => p.id) : [],
        chosen: R.phase === 'night' ? (R.acts[uid] || null) : null, reward: (R.rewards && R.rewards[uid]) || null };
      out.notes = R.notes[uid] || [];
      if (mafia) { out.picks = {}; R.players.forEach(p => { if (p.alive && E.isMafia(p.role) && R.acts[p.id]) out.picks[p.id] = R.acts[p.id]; }); }
    }
    const vis = e => e.ch === 'story' || e.ch === 'all' || (e.ch === 'mafia' && (mafia || dead)) || (e.ch === 'dead' && dead);
    out.ev = (since ? R.ev.filter(e => e.id > since) : R.ev.slice(-40)).filter(vis);
    return out;
  }

  /* ---------- Telegram: /mafia va tugmalar ---------- */
  bot.command(['mafia', 'mafiya'], async c => {
    try {
      if (c.chat.type === 'private') return c.reply('🎭 <b>MAFIYA</b>\n\nBu o‘yinni do‘stlar bilan o‘ynang: ilovada onlayn xona oching yoki guruhda <b>/mafia</b> yozing — bot stol ochadi 👇', { parse_mode: 'HTML', ...openBtn('🎭 Mafiya o‘ynash', '?tab=mafia') });
      const uid = String(c.from.id);
      const ex = [...rooms.values()].find(R => R.chatId === c.chat.id && R.phase !== 'over');
      if (ex) return c.reply(`🎭 Bu guruhda stol allaqachon ochilgan (kod: ${ex.code}). Yuqoridagi xabardan qo‘shiling.`);
      if (activeRoomOf(uid)) return c.reply('🎭 Siz boshqa Mafiya o‘yinidasiz. Avval uni tugating yoki ilovadan chiqing.');
      const R = makeRoom(uid, c.chat.id); R.players.push({ id: uid, n: await nameOf(uid, c.from.first_name), alive: true, role: null, shown: false, selfHealed: false, left: false });
      const m = await c.reply(lobbyText(R), { parse_mode: 'HTML', ...lobbyKb(R) }); R.msgId = m.message_id;
    } catch (e) { console.error('mafia cmd', e.message); }
  });
  bot.action(/^mfj:([A-Z0-9]+)$/, async c => {
    const R = rooms.get(c.match[1]); const ans = (t, alert) => c.answerCbQuery(t, { show_alert: !!alert }).catch(() => {});
    if (!R || R.phase !== 'lobby') return ans('Bu stol yopilgan');
    const uid = String(c.from.id), act = activeRoomOf(uid); if (act && act.code !== R.code) return ans('Siz boshqa Mafiya o‘yinidasiz', true);
    const err = addPlayer(R, uid, await nameOf(uid, c.from.first_name));
    if (err === 'exists') return ans('Siz allaqachon qo‘shilgansiz ✅');
    if (err) return ans(err, true);
    ans('✅ Qo‘shildingiz! Endi «📲 O‘yinni ochish» tugmasini bosing');
  });
  bot.action(/^mfs:([A-Z0-9]+)$/, async c => {
    const R = rooms.get(c.match[1]), ans = (t, alert) => c.answerCbQuery(t, { show_alert: !!alert }).catch(() => {});
    if (!R) return ans('Stol topilmadi'); if (String(c.from.id) !== R.host) return ans('Faqat boshlovchi (👑) boshlay oladi', true);
    const err = startGame(R); ans(err || '🎭 O‘yin boshlandi!', !!err);
  });
  bot.action(/^mfx:([A-Z0-9]+)$/, async c => {
    const R = rooms.get(c.match[1]), ans = (t, alert) => c.answerCbQuery(t, { show_alert: !!alert }).catch(() => {});
    if (!R || R.phase !== 'lobby') return ans('Stol topilmadi'); if (String(c.from.id) !== R.host) return ans('Faqat boshlovchi bekor qila oladi', true);
    cancelRoom(R, '❌ Stol bekor qilindi.'); ans('Bekor qilindi');
  });

  /* ---------- Marshrutlar (ilova) ---------- */
  function routes(R0) {
    const { needAuth, wrap, limited } = R0;
    const room = (req, res) => { const R = rooms.get(cleanCode(req.body && req.body.code || req.query && req.query.code)); if (!R) { res.json({ ok: false, gone: true, error: 'Xona topilmadi yoki vaqti o‘tgan' }); return null; } return R; };

    app.get('/api/mafia/my', needAuth, wrap(async (req, res) => { const R = activeRoomOf(req.uid); res.json({ ok: true, code: R ? R.code : '' }); }));
    app.post('/api/mafia/create', needAuth, wrap(async (req, res) => {
      const ex = activeRoomOf(req.uid); if (ex) return res.json({ ok: true, code: ex.code, resumed: true });
      if (limited && limited('mfc' + req.uid, 8, 3600e3)) return res.json({ ok: false, error: 'Birozdan keyin urinib ko‘ring' });
      const R = makeRoom(req.uid, 0); R.players.push({ id: req.uid, n: await nameOf(req.uid, req.tg && req.tg.first_name), alive: true, role: null, shown: false, selfHealed: false, left: false });
      res.json({ ok: true, code: R.code });
    }));
    app.post('/api/mafia/join', needAuth, wrap(async (req, res) => {
      const R = room(req, res); if (!R) return;
      const act = activeRoomOf(req.uid); if (act && act.code !== R.code) return res.json({ ok: false, error: 'Siz boshqa o‘yindasiz', code: act.code });
      if (!byId(R, req.uid)) { const err = addPlayer(R, req.uid, await nameOf(req.uid, req.tg && req.tg.first_name)); if (err && err !== 'exists') return res.json({ ok: false, error: err }); }
      else if (byId(R, req.uid).left) return res.json({ ok: false, error: 'Siz bu o‘yindan chiqib ketgansiz' });
      res.json({ ok: true, code: R.code });
    }));
    app.post('/api/mafia/leave', needAuth, wrap(async (req, res) => { const R = room(req, res); if (!R) return; removePlayer(R, req.uid); res.json({ ok: true }); }));
    app.post('/api/mafia/start', needAuth, wrap(async (req, res) => {
      const R = room(req, res); if (!R) return;
      if (R.host !== req.uid) return res.json({ ok: false, error: 'Faqat boshlovchi (👑) boshlay oladi' });
      const err = startGame(R); res.json(err ? { ok: false, error: err } : { ok: true });
    }));
    app.get('/api/mafia/state', needAuth, wrap(async (req, res) => {
      const R = room(req, res); if (!R) return;
      if (!byId(R, req.uid)) return res.json({ ok: false, gone: true, error: 'Siz bu xonada emassiz' });
      R.last = Date.now(); res.json(view(R, req.uid, Number(req.query.since) || 0));
    }));
    app.post('/api/mafia/act', needAuth, wrap(async (req, res) => {
      const R = room(req, res); if (!R) return; const me = byId(R, req.uid);
      if (!me || !me.alive || R.phase !== 'night') return res.json({ ok: false, error: 'Hozir harakat qilib bo‘lmaydi' });
      const target = String(req.body.target || ''), ok = targetsFor(R, me).some(p => p.id === target);
      if (!ok) return res.json({ ok: false, error: me.role === 'shifokor' && target === me.id ? 'O‘zingizni faqat 1 marta davolay olasiz' : 'Bu nishonni tanlab bo‘lmaydi' });
      R.acts[req.uid] = target; R.last = Date.now(); res.json({ ok: true });
    }));
    app.post('/api/mafia/vote', needAuth, wrap(async (req, res) => {
      const R = room(req, res); if (!R) return; const me = byId(R, req.uid);
      if (!me || !me.alive || R.phase !== 'day') return res.json({ ok: false, error: 'Hozir ovoz berib bo‘lmaydi' });
      const t = String(req.body.target || ''), tp = byId(R, t);
      if (t !== 'skip' && !(tp && tp.alive && t !== req.uid)) return res.json({ ok: false, error: 'Bu o‘yinchiga ovoz berib bo‘lmaydi' });
      R.votes[req.uid] = t; R.last = Date.now(); res.json({ ok: true });
    }));
    app.post('/api/mafia/chat', needAuth, wrap(async (req, res) => {
      const R = room(req, res); if (!R) return; const me = byId(R, req.uid); if (!me) return res.json({ ok: false });
      const ch = chatChannel(R, me), text = String(req.body.text || '').replace(/\s+/g, ' ').trim().slice(0, 160);
      if (!ch) return res.json({ ok: false, error: 'Kechasi faqat mafiya yoza oladi 🌙' });
      if (!text) return res.json({ ok: false });
      if (rate('mc' + req.uid, 1, 800) || rate('mc2' + req.uid, 30, 60e3)) return res.json({ ok: false, error: 'Sekinroq 🙂' });
      const e = pushEv(R, ch, text, req.uid, me.n); R.last = Date.now(); res.json({ ok: true, id: e.id });
    }));
  }
  return { routes, rooms, _startGame: startGame };
};
