/* ===== 🍿 QALB KINOTEATRI — server moduli =====
   Yopiq kino kanali (CINEMA_CHANNEL_ID) ga video tashlab, caption'ga  #kino Serial nomi | 1-qism  deb yozing → bot avtomatik Kinoteatrga qo'shadi.
   Firebase (serverga ochiq xolos; rules.json o'zgarmaydi):
     cinema/{movieId}         = { title, slug, episode, fileId, fileSize, messageId, chatId, views, createdAt, duration, w, h, thumbId, desc, mode:'stream'|'chat', tgLink, pushed }
     cinemaSeen/{uid}/{mid}   = ko'rilgan (ko'rishlar sonini bir foydalanuvchi uchun bir marta oshiradi)
     cinemaUnlock/{uid}/{slug}= 30 ⭐ evaziga ochilgan serial
     watchRooms/{rid}         = "Birga ko'rish" xonasi (a'zolar, video holati)
   Jonli chat va uchib chiquvchi reaksiyalar — serverning xotirasida (tezkor, Firebase'ga yuk tushmaydi). */
module.exports = function mountCinema(ctx) {
  const { app, express, db, bot, esc, Markup, openBtn, archive } = ctx;
  const crypto = require('crypto');
  const TOKEN = ctx.token || process.env.BOT_TOKEN || '';
  const OWNER = String(ctx.ADMIN_ID || process.env.ADMIN_ID || '8613725938');
  const CH = () => String(process.env.CINEMA_CHANNEL_ID || '').trim();        // faqat #kino videolar kanali
  const OFFICIAL = () => String(process.env.OFFICIAL_CHANNEL_ID || '').trim();  // rasmiy ommaviy kanal (e'lonlar)
  const LIMIT = 19.5 * 1048576, COST = 30, REACTS = ['❤️', '😭', '😱', '🔥'];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const cleanId = v => String(v || '').replace(/[^\w-]/g, '').slice(0, 60);
  const okObj = o => (o && typeof o === 'object' && !o.error ? o : null);
  const hits = new Map();
  const rate = (k, max, ms) => { const now = Date.now(), a = (hits.get(k) || []).filter(t => now - t < ms); if (a.length >= max) { hits.set(k, a); return true; } a.push(now); hits.set(k, a); return false; };
  const sig = (uid, mid, exp) => crypto.createHmac('sha256', 'cinema:' + TOKEN).update(`${uid}.${mid}.${exp}`).digest('hex').slice(0, 32);
  const alog = (uid, title, verb, text, extra) => { try { archive && archive.log && archive.log(uid, 'KINO', title, `${verb} :: ${text || ''} :: ${extra || ''}`); } catch (e) {} };

  /* ===================== 1. Kanaldan #kino ni avtomatik qabul qilish ===================== */
  function parseCaption(cap) {
    const t = String(cap || ''); if (!/#kino\b/i.test(t)) return null;
    const lines = t.split(/\r?\n/).map(l => l.replace(/#kino\b/gi, '').trim());
    const headIdx = lines.findIndex(l => l); if (headIdx < 0) return { title: 'Nomsiz kino', ep: 1, desc: '' };
    const head = lines[headIdx]; const desc = lines.filter((l, i) => i !== headIdx && l).join('\n').slice(0, 300);
    let title = head, ep = 1; const parts = head.split('|');
    if (parts.length >= 2) { title = parts[0]; const m = parts.slice(1).join('|').match(/\d+/); ep = m ? +m[0] : 1; }
    else { const m = head.match(/^(.*?)[\s,.\-–]*(\d+)\s*[-\s]*(?:qism|seriya|ep|episode)\s*$/i); if (m) { title = m[1]; ep = +m[2]; } }
    title = title.replace(/[“”"«»]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Nomsiz kino';
    return { title, ep: Math.max(1, Math.min(999, ep || 1)), desc };
  }
  const slugOf = title => String(title).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 50) || 'kino';
  let mCache = { t: 0, v: {} };
  async function movies(fresh) { if (!fresh && Date.now() - mCache.t < 20000) return mCache.v; const v = okObj(await db('GET', 'cinema')) || {}; mCache = { t: Date.now(), v }; return v; }

  /* ===== muqova (cover) + chiroyli rasmli kartochka ===== */
  const covers = new Map();
  let botUser = '';
  async function botU() { if (!botUser) { try { botUser = (await bot.telegram.getMe()).username; } catch (e) {} } return botUser; }
  async function coverFileId(slug) {
    const c = await db('GET', 'cinemaCovers/' + slug);                 // 1) #poster rasmi
    if (typeof c === 'string' && c) return c;
    const M = await movies();                                          // 2) 1-qismning video thumbnail'i
    const f = Object.values(M).filter(x => x && x.slug === slug && x.thumbId).sort((a, b) => a.episode - b.episode)[0];
    return f ? f.thumbId : '';
  }
  const cardText = m => `💔 <b>${esc(m.title)} — ${m.episode}-qism chiqdi!</b>\n\n` + (m.episode > 1 ? 'Eng qiziq joyida to‘xtagan edi, davomini ko‘ring 👀👇' : 'Yangi serial! 1-qism hammaga bepul 🍿👇');
  async function sendRich(chatId, m, cover, extra) {
    const o = { parse_mode: 'HTML', ...extra };
    if (cover) { try { return await bot.telegram.sendPhoto(chatId, cover, { caption: cardText(m), ...o }); } catch (e) { if (e.response && e.response.error_code === 403) throw e; } }
    return bot.telegram.sendMessage(chatId, cardText(m), o);
  }
  async function sendCard(ctx, id, ref) {                              // do'st start=k_... havolasini ochganda
    try {
      id = cleanId(id); const m = okObj(await db('GET', 'cinema/' + id)); if (!m) return false;
      await sendRich(ctx.chat.id, m, await coverFileId(m.slug), openBtn('🍿 Hoziroq ko‘rish', '?' + (ref ? 'ref=' + cleanId(ref) + '&' : '') + 'tab=cinema&m=' + id));
      return true;
    } catch (e) { return false; }
  }

  async function ingest(m, v, P, edited) {
    const id = 'c' + m.message_id, old = okObj(await db('GET', 'cinema/' + id)) || null, size = v.file_size || 0;
    const chatIdAbs = String(m.chat.id).replace(/^-100/, '');
    const doc = { title: P.title, slug: slugOf(P.title), episode: P.ep, fileId: v.file_id, fileSize: size, messageId: m.message_id, chatId: m.chat.id, views: old ? old.views || 0 : 0, createdAt: old ? old.createdAt : Date.now(),
      duration: v.duration || 0, w: v.width || 0, h: v.height || 0, thumbId: (v.thumbnail || v.thumb || {}).file_id || '', desc: P.desc, mode: size && size <= LIMIT ? 'stream' : 'chat',
      tgLink: `https://t.me/c/${chatIdAbs}/${m.message_id}`, pushed: old ? !!old.pushed : false };
    await db('PUT', 'cinema/' + id, doc); mCache.t = 0;
    if (!old && !edited) {
      const mb = size ? (size / 1048576).toFixed(1) + ' MB' : '?';
      await bot.telegram.sendMessage(OWNER, `🎬 <b>Yangi kino Kinoteatrga qo‘shildi!</b>\n\n🍿 ${esc(doc.title)} · ${doc.episode}-qism\n📦 ${mb} · ${doc.mode === 'stream' ? 'ilova ichida ko‘rsatiladi' : '20 MB dan katta — bot chatiga yuboriladi'}\n\nBarchaga bildirishnoma yuboraymi?`,
        { parse_mode: 'HTML', ...Markup.inlineKeyboard([[Markup.button.callback('📢 Ha, yuborish', 'kpush:' + id)], [Markup.button.callback('🔕 Yuborilmasin', 'kskip:' + id)]]) }).catch(() => {});
    }
    return id;
  }
  async function broadcast(id) {
    const m = okObj(await db('GET', 'cinema/' + id)); if (!m) return { ok: false, error: 'Kino topilmadi' };
    if (m.pushed) return { ok: false, error: 'Bu kino uchun xabar allaqachon yuborilgan' };
    await db('PATCH', 'cinema/' + id, { pushed: true });                              // ikki marta bosilsa ham ikki marta ketmaydi
    const cover = await coverFileId(m.slug), off = OFFICIAL(), bu = await botU();
    if (off && bu) sendRich(off, m, cover, Markup.inlineKeyboard([[Markup.button.url('🍿 Kinoteatrda ko‘rish', `https://t.me/${bu}?start=k_${id}`)]])).catch(e => console.error('official kanal:', e.message));
    const r = await fetch(`${ctx.getDB()}/users.json?shallow=true${ctx.AUTHQ2}`).then(x => x.json()).catch(() => ({}));
    const banned = okObj(await db('GET', 'banned')) || {}, ids = Object.keys(r || {}).filter(u => /^\d+$/.test(u) && !banned[u]);
    let ok = 0, fail = 0;
    for (const u of ids) { try { await sendRich(u, m, cover, openBtn('🍿 Davomini ko‘rish', '?tab=cinema&m=' + id)); ok++; } catch (e) { fail++; } await sleep(45); }
    return { ok: true, sent: ok, failed: fail };
  }

  /* ===================== kirish huquqi (viral qulf) ===================== */
  let invCache = new Map();
  async function invitedCount(uid) {
    const c = invCache.get(uid); if (c && Date.now() - c.t < 60000) return c.n;
    let n = 0; try { const r = await fetch(`${ctx.getDB()}/users.json?orderBy=%22invitedBy%22&equalTo=%22${encodeURIComponent(uid)}%22&limitToFirst=3${ctx.AUTHQ2}`).then(x => x.json()); n = r && typeof r === 'object' && !r.error ? Object.keys(r).length : 0; } catch (e) {}
    invCache.set(uid, { n, t: Date.now() }); return n;
  }
  async function access(uid, m) {
    if (m.episode <= 1 || String(uid) === OWNER) return { ok: true };
    const [inv, un] = await Promise.all([invitedCount(uid), db('GET', `cinemaUnlock/${uid}/${m.slug}`)]);
    if (inv >= 1 || un) return { ok: true, via: inv >= 1 ? 'friend' : 'stars' };
    return { ok: false, invited: inv };
  }
  const names = new Map();
  async function nameOf(uid) { const c = names.get(uid); if (c && Date.now() - c.t < 300000) return c.n; let n = ''; try { n = await db('GET', `users/${uid}/name`); } catch (e) {} n = typeof n === 'string' && n ? n.split(' ')[0] : 'Mehmon'; names.set(uid, { n, t: Date.now() }); return n; }

  /* ===================== jonli chat / reaksiyalar (xotirada) ===================== */
  const live = new Map();
  function pushEv(key, e) { const L = live.get(key) || { ev: [], seq: 0, seen: {} }; e.id = ++L.seq; e.t = Date.now(); L.ev.push(e); if (L.ev.length > 80) L.ev.splice(0, L.ev.length - 80); L.last = Date.now(); live.set(key, L); return e; }
  setInterval(() => { const now = Date.now(); for (const [k, L] of live) if (now - (L.last || 0) > 3 * 3600e3) live.delete(k); for (const [k, R] of rooms) if (now - R.last > 12 * 3600e3) rooms.delete(k); }, 600e3);

  /* ===================== "Birga ko'rish" xonalari ===================== */
  const rooms = new Map();
  async function getRoom(rid) { let R = rooms.get(rid); if (R) return R; const d = okObj(await db('GET', 'watchRooms/' + rid)); if (!d) return null; R = { ...d, members: d.members || {}, last: Date.now() }; rooms.set(rid, R); return R; }
  const saveRoom = R => db('PUT', 'watchRooms/' + R.rid, { rid: R.rid, mid: R.mid, host: R.host, members: R.members, st: R.st, createdAt: R.createdAt }).catch(() => {});
  const eff = st => (st.playing ? st.time + (Date.now() - st.at) / 1000 : st.time);

  function playInfo(uid, m, M) {
    const exp = Date.now() + 3 * 3600e3, all = Object.entries(M).map(([id, x]) => ({ ...x, id })).filter(x => x.slug === m.slug).sort((a, b) => a.episode - b.episode), nx = all.find(x => x.episode > m.episode);
    const base = { ok: true, title: m.title, ep: m.episode, mid: m.id, dur: m.duration, poster: `/api/cinema/poster/${m.id}`, desc: m.desc || '', next: nx ? { id: nx.id, ep: nx.episode } : null };
    return m.mode === 'stream' ? { ...base, mode: 'stream', url: `/api/video/${m.id}?u=${uid}&e=${exp}&s=${sig(uid, m.id, exp)}` } : { ...base, mode: 'chat', tgLink: m.tgLink };
  }
  async function countView(uid, m) {
    const k = `cinemaSeen/${uid}/${m.id}`; if (await db('GET', k)) return;
    await db('PUT', k, Date.now()); const n = Number(await db('GET', `cinema/${m.id}/views`)) || 0; await db('PUT', `cinema/${m.id}/views`, n + 1); mCache.t = 0;
  }

  /* ===================== Marshrutlar ===================== */
  function routes(R) {
    const { needAuth, wrap, uidOf, limited } = R;
    const withId = (M, id) => { const m = M[id]; return m ? { ...m, id } : null; };

    // --- kanal postlari ---
    const handlePost = edited => async (c, next) => {
      try {
        const m = edited ? c.update.edited_channel_post : c.update.channel_post;
        if (!m || !CH() || String(m.chat.id) !== CH()) return next();
        if (m.photo && m.photo.length && /#poster\b/i.test(m.caption || '')) {          // rasm + "#poster Serial nomi"
          const t = String(m.caption).replace(/#poster\b/gi, '').replace(/[“”"«»]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
          if (t) { await db('PUT', 'cinemaCovers/' + slugOf(t), m.photo[m.photo.length - 1].file_id); covers.clear(); mCache.t = 0;
            bot.telegram.sendMessage(OWNER, `🖼 «${esc(t)}» muqovasi saqlandi ✅`, { parse_mode: 'HTML' }).catch(() => {}); }
          return next();
        }
        const v = m.video || (m.document && /^video\//.test(m.document.mime_type || '') ? m.document : null); if (!v) return next();
        const P = parseCaption(m.caption); if (!P) return next();
        await ingest(m, v, P, edited);
      } catch (e) { console.error('cinema ingest', e.message); }
      return next();
    };
    bot.on('channel_post', handlePost(false)); bot.on('edited_channel_post', handlePost(true));
    bot.action(/^kpush:(.+)$/, async c => {
      if (String(c.from.id) !== OWNER) return c.answerCbQuery('Ruxsat yo‘q');
      await c.answerCbQuery('Yuborilmoqda…').catch(() => {}); await c.editMessageReplyMarkup({ inline_keyboard: [] }).catch(() => {});
      const r = await broadcast(c.match[1]);
      await c.reply(r.ok ? `📢 Yuborildi: ${r.sent} ta ✅ · yetmadi: ${r.failed}` : '⚠️ ' + r.error).catch(() => {});
    });
    bot.action(/^kskip:(.+)$/, async c => { if (String(c.from.id) !== OWNER) return c.answerCbQuery('Ruxsat yo‘q'); await c.answerCbQuery('Bekor qilindi').catch(() => {}); await c.editMessageReplyMarkup({ inline_keyboard: [] }).catch(() => {}); });

    app.get('/api/cinema/cover/:slug', async (req, res) => {
      try {
        const slug = String(req.params.slug || '').slice(0, 50); if (!/^[\p{L}\p{N}_]+$/u.test(slug)) return res.status(404).end();
        let c = covers.get(slug);
        if (!c || Date.now() - c.t > 600e3) {
          const fid = await coverFileId(slug); if (!fid) return res.status(404).end();
          const r = await fetch(`https://api.telegram.org/file/bot${TOKEN}/${await filePath(fid)}`); if (!r.ok) return res.status(404).end();
          c = { b: Buffer.from(await r.arrayBuffer()), t: Date.now() }; if (covers.size > 100) covers.delete(covers.keys().next().value); covers.set(slug, c);
        }
        res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' }); res.send(c.b);
      } catch (e) { res.status(404).end(); }
    });
    // --- ro'yxat ---
    app.get('/api/cinema/list', needAuth, wrap(async (req, res) => {
      const M = await movies(true), uid = req.uid, [inv, un, u] = await Promise.all([invitedCount(uid), db('GET', 'cinemaUnlock/' + uid), db('GET', `users/${uid}`)]);
      const unl = okObj(un) || {}, owner = uid === OWNER, bySlug = {};
      Object.entries(M).forEach(([id, m]) => { if (!m || !m.title) return; const s = bySlug[m.slug] || (bySlug[m.slug] = { slug: m.slug, title: m.title, poster: '', eps: [], views: 0, desc: '', t: 0 });
        s.eps.push({ id, ep: m.episode, views: m.views || 0, dur: m.duration || 0, big: m.mode !== 'stream', locked: !(m.episode <= 1 || owner || inv >= 1 || unl[m.slug]) }); s.views += m.views || 0; s.t = Math.max(s.t, m.createdAt || 0); if (!s.desc && m.desc) s.desc = m.desc; });
      const series = Object.values(bySlug).map(s => { s.eps.sort((a, b) => a.ep - b.ep); s.poster = s.eps[0].id; s.cover = '/api/cinema/cover/' + encodeURIComponent(s.slug); return s; }).sort((a, b) => b.t - a.t);
      res.json({ ok: true, series, stars: (u && u.stars) || 0, invited: inv, owner, cost: COST });
    }));
    // --- ko'rishni boshlash ---
    app.post('/api/cinema/play', needAuth, wrap(async (req, res) => {
      const M = await movies(), m = withId(M, cleanId(req.body.m)); if (!m) return res.json({ ok: false, error: 'Kino topilmadi' });
      const a = await access(req.uid, m); if (!a.ok) return res.json({ ok: false, locked: true, cost: COST, invited: a.invited, title: m.title, ep: m.episode });
      countView(req.uid, m).catch(() => {}); alog(req.uid, m.title, 'ko‘rishni boshladi', `${m.episode}-qism`, '');
      res.json(playInfo(req.uid, m, M));
    }));
    app.post('/api/cinema/unlock', needAuth, wrap(async (req, res) => {
      const M = await movies(), m = withId(M, cleanId(req.body.m)); if (!m) return res.json({ ok: false, error: 'Kino topilmadi' });
      if (limited && limited('cu' + req.uid, 8, 3600e3)) return res.json({ ok: false, error: 'Birozdan keyin urinib ko‘ring' });
      const r = await (async () => { const lock = 'cu' + req.uid; if (R._busy && R._busy.has(lock)) return { ok: false, error: 'Bir lahza…' }; (R._busy = R._busy || new Set()).add(lock);
        try { const u = okObj(await db('GET', 'users/' + req.uid)) || {}, st = u.stars || 0; if (await db('GET', `cinemaUnlock/${req.uid}/${m.slug}`)) return { ok: true, stars: st, already: true };
          if (st < COST) return { ok: false, error: `Yulduz yetmaydi: ${st}/${COST} ⭐` };
          await db('PATCH', 'users/' + req.uid, { stars: st - COST }); await db('PUT', `cinemaUnlock/${req.uid}/${m.slug}`, Date.now()); return { ok: true, stars: st - COST }; } finally { R._busy.delete(lock); } })();
      if (r.ok && !r.already) alog(req.uid, m.title, 'serialni ochdi', `${COST} ⭐ evaziga`, '');
      res.json(r);
    }));
    app.post('/api/cinema/sendbot', needAuth, wrap(async (req, res) => {       // 20 MB dan katta videolar: bot chatiga file_id orqali yuboriladi
      const M = await movies(), m = withId(M, cleanId(req.body.m)); if (!m) return res.json({ ok: false, error: 'Kino topilmadi' });
      const a = await access(req.uid, m); if (!a.ok) return res.json({ ok: false, locked: true });
      if (rate('sb' + req.uid, 4, 600e3)) return res.json({ ok: false, error: 'Birozdan keyin urinib ko‘ring' });
      try { await bot.telegram.sendVideo(req.uid, m.fileId, { caption: `🍿 ${m.title} · ${m.episode}-qism`, supports_streaming: true, protect_content: true }); } catch (e) { return res.json({ ok: false, error: 'Botga yozilmagan bo‘lishi mumkin. Botni /start qiling' }); }
      countView(req.uid, m).catch(() => {}); alog(req.uid, m.title, 'botda ochdi', `${m.episode}-qism`, ''); res.json({ ok: true });
    }));

    // --- video oqimi (BOT_TOKEN yashirin; imzolangan vaqtinchalik havola; Range qo'llanadi) ---
    const fpCache = new Map();
    async function filePath(fileId, fresh) { const c = fpCache.get(fileId); if (c && !fresh && Date.now() - c.t < 45 * 60e3) return c.p; const f = await bot.telegram.getFile(fileId); fpCache.set(fileId, { p: f.file_path, t: Date.now() }); return f.file_path; }
    app.get('/api/video/:mid', async (req, res) => {
      try {
        const mid = cleanId(req.params.mid), { u, e, s } = req.query;
        if (!u || !e || Number(e) < Date.now() || sig(String(u), mid, String(e)) !== String(s)) return res.status(403).end();
        const m = okObj(await db('GET', 'cinema/' + mid)); if (!m || m.mode !== 'stream') return res.status(404).end();
        const range = req.headers.range;
        const get = async fresh => fetch(`https://api.telegram.org/file/bot${TOKEN}/${await filePath(m.fileId, fresh)}`, { headers: range ? { Range: range } : {} });
        let up = await get(false); if (up.status === 404 || up.status === 403) up = await get(true);
        if (!(up.status === 200 || up.status === 206)) return res.status(502).end();
        res.status(up.status); ['content-length', 'content-range'].forEach(h => { const v = up.headers.get(h); if (v) res.set(h, v); });
        res.set('Content-Type', 'video/mp4'); res.set('Accept-Ranges', up.status === 206 || !range ? 'bytes' : 'none'); res.set('Cache-Control', 'private, max-age=3600');
        const rs = require('stream').Readable.fromWeb(up.body); req.on('close', () => rs.destroy()); rs.on('error', () => res.end()); rs.pipe(res);
      } catch (err) { console.error('video', err.message); if (!res.headersSent) res.status(500).end(); }
    });
    const posters = new Map();
    app.get('/api/cinema/poster/:mid', async (req, res) => {
      try {
        const mid = cleanId(req.params.mid); let b = posters.get(mid);
        if (!b) { const m = okObj(await db('GET', 'cinema/' + mid)); if (!m || !m.thumbId) return res.status(404).end(); const r = await fetch(`https://api.telegram.org/file/bot${TOKEN}/${await filePath(m.thumbId)}`); if (!r.ok) return res.status(404).end(); b = Buffer.from(await r.arrayBuffer()); if (posters.size > 150) posters.delete(posters.keys().next().value); posters.set(mid, b); }
        res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' }); res.send(b);
      } catch (e) { res.status(404).end(); }
    });

    // --- jonli chat va reaksiyalar ---
    async function liveAllowed(uid, key) {
      if (key.startsWith('m_')) return !!okObj(await db('GET', 'cinema/' + key.slice(2)) );
      if (key.startsWith('r_')) { const r = await getRoom(key.slice(2)); return !!(r && r.members[uid]); }
      return false;
    }
    app.get('/api/cinema/live', needAuth, wrap(async (req, res) => {
      const key = String(req.query.k || '').replace(/[^\w-]/g, ''); if (!(await liveAllowed(req.uid, key))) return res.json({ ok: false });
      const L = live.get(key) || { ev: [], seq: 0, seen: {} }; L.seen = L.seen || {}; L.seen[req.uid] = Date.now(); live.set(key, L);
      const since = Number(req.query.since) || 0, ev = since ? L.ev.filter(e => e.id > since) : L.ev.slice(-30), now = Date.now();
      res.json({ ok: true, ev, last: L.seq, online: Object.values(L.seen).filter(t => now - t < 12000).length });
    }));
    app.post('/api/cinema/chat', needAuth, wrap(async (req, res) => {
      const key = String(req.body.k || '').replace(/[^\w-]/g, ''), text = String(req.body.text || '').replace(/\s+/g, ' ').trim().slice(0, 200);
      if (!text || !(await liveAllowed(req.uid, key))) return res.json({ ok: false });
      if (rate('kc' + req.uid, 1, 1200) || rate('kc2' + req.uid, 25, 60e3)) return res.json({ ok: false, error: 'Sekinroq 🙂' });
      const e = pushEv(key, { k: 'c', u: req.uid, n: await nameOf(req.uid), x: text }); res.json({ ok: true, id: e.id });
    }));
    app.post('/api/cinema/react', needAuth, wrap(async (req, res) => {
      const key = String(req.body.k || '').replace(/[^\w-]/g, ''), emo = String(req.body.e || '');
      if (!REACTS.includes(emo) || !(await liveAllowed(req.uid, key))) return res.json({ ok: false });
      if (rate('kr' + req.uid, 6, 3000)) return res.json({ ok: true, skipped: true });
      const e = pushEv(key, { k: 'r', u: req.uid, x: emo }); res.json({ ok: true, id: e.id });
    }));

    // --- 👩‍❤️‍👨 Birga ko'rish ---
    app.post('/api/watch/create', needAuth, wrap(async (req, res) => {
      const M = await movies(), m = withId(M, cleanId(req.body.m)); if (!m) return res.json({ ok: false, error: 'Kino topilmadi' });
      const a = await access(req.uid, m); if (!a.ok) return res.json({ ok: false, locked: true });
      if (rate('wc' + req.uid, 6, 3600e3)) return res.json({ ok: false, error: 'Birozdan keyin urinib ko‘ring' });
      const rid = crypto.randomBytes(5).toString('hex'), now = Date.now();
      const Rm = { rid, mid: m.id, host: req.uid, members: { [req.uid]: { n: await nameOf(req.uid), t: now } }, st: { playing: false, time: 0, at: now, v: 0, by: req.uid }, createdAt: now, last: now };
      rooms.set(rid, Rm); saveRoom(Rm); alog(req.uid, m.title, 'birga ko‘rish xonasini ochdi', `${m.episode}-qism`, `xona ${rid}`);
      res.json({ ok: true, rid });
    }));
    app.post('/api/watch/join', needAuth, wrap(async (req, res) => {
      const rid = cleanId(req.body.r), Rm = await getRoom(rid); if (!Rm) return res.json({ ok: false, error: 'Xona topilmadi yoki vaqti o‘tgan' });
      if (!Rm.members[req.uid]) { if (Object.keys(Rm.members).length >= 6) return res.json({ ok: false, error: 'Xona to‘lgan (6 kishi)' }); Rm.members[req.uid] = { n: await nameOf(req.uid), t: Date.now() }; saveRoom(Rm); pushEv('r_' + rid, { k: 's', u: req.uid, x: `${Rm.members[req.uid].n} qo‘shildi 👋` }); alog(req.uid, 'Birga ko‘rish', 'xonaga qo‘shildi', rid, ''); }
      Rm.last = Date.now(); const M = await movies(), m = withId(M, Rm.mid); if (!m) return res.json({ ok: false, error: 'Kino topilmadi' });
      res.json({ ...playInfo(req.uid, m, M), rid, host: Rm.host });      // xona a'zosi shu qismni (qulfdan qat'i nazar) xonada ko'ra oladi — do'st jalb qilish uchun
    }));
    app.get('/api/watch/state', needAuth, wrap(async (req, res) => {
      const rid = cleanId(req.query.r), Rm = await getRoom(rid); if (!Rm || !Rm.members[req.uid]) return res.json({ ok: false });
      Rm.last = Date.now(); const L = live.get('r_' + rid) || { ev: [], seq: 0, seen: {} }; L.seen = L.seen || {}; L.seen[req.uid] = Date.now(); live.set('r_' + rid, L);
      const since = Number(req.query.since) || 0, ev = since ? L.ev.filter(e => e.id > since) : L.ev.slice(-30), now = Date.now();
      res.json({ ok: true, now, st: Rm.st, pos: eff(Rm.st), members: Object.entries(Rm.members).map(([id, x]) => ({ id, n: x.n, on: now - ((L.seen || {})[id] || 0) < 12000 })), ev, last: L.seq });
    }));
    app.post('/api/watch/ctrl', needAuth, wrap(async (req, res) => {
      const rid = cleanId(req.body.r), Rm = await getRoom(rid), a = String(req.body.a || ''); if (!Rm || !Rm.members[req.uid] || !['play', 'pause', 'seek'].includes(a)) return res.json({ ok: false });
      if (rate('wk' + req.uid, 12, 5000)) return res.json({ ok: false, error: 'Sekinroq' });
      const t = Math.max(0, Math.min(36000, Number(req.body.time) || 0));
      Rm.st = { playing: a === 'play' ? true : a === 'pause' ? false : Rm.st.playing, time: t, at: Date.now(), v: (Rm.st.v || 0) + 1, by: req.uid }; Rm.last = Date.now(); saveRoom(Rm);
      res.json({ ok: true, st: Rm.st });
    }));
  }
  return { routes, parseCaption, ingest, broadcast, sendCard, _sig: sig };
};
