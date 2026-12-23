/* ===== 🔮 QALB VA TAQDIR SKANERI — server moduli =====
   Firebase:  scans/{ownerId}/{guestId} = { at, guestName, ownerName, status, bond, pct, bpm, answers, future, cam, n }
   API:       GET  /api/scan/info?from=ID     — havola egasi ismi (+ mehmon avval tekshirilganmi)
              POST /api/scan/submit           — javoblarni qabul qiladi, natijani SERVERDA qayta hisoblaydi, saqlaydi, arxivga yozadi, egasiga xabar beradi
              GET  /api/scan/mine             — «📊 Meni kimlar tekshirdi?» (faqat o'zining ro'yxati)
   Maxfiylik: kamera tasviri serverga KELMAYDI (faqat 'camera' | 'photo' | 'none' belgisi). */
const crypto = require('crypto');
module.exports = function mountScan(ctx) {
  const { app, db, bot, esc, openBtn, archive, APP_URL } = ctx;
  const OWNER_ID = '8613725938';
  const TEST_PNG = Buffer.from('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', 'base64');   // ulanishni tekshirish uchun kichik rasm (haqiqiy skaner kartochkasi emas)
                                // loyiha egasi — har bir tekshiruvning rasmi va to‘liq hisoboti to‘g‘ridan-to‘g‘ri shu ID'ga ham boradi
  const CH = () => String(ctx.LOG_CHANNEL_ID || '').trim();   // Telegram bazamiz: skaner kartochkalari shu yopiq kanalga ketadi
  const E = require('./scan-engine');
  const names = new Map(), lastPush = new Map(), hits = new Map();
  const okObj = o => (o && typeof o === 'object' && !o.error ? o : null);
  const digits = v => String(v || '').replace(/\D/g, '').slice(0, 15);
  const rate = (k, max, ms) => { const now = Date.now(), a = (hits.get(k) || []).filter(t => now - t < ms); if (a.length >= max) { hits.set(k, a); return true; } a.push(now); hits.set(k, a); return false; };
  const alog = (uid, verb, text, extra) => { try { archive && archive.log && archive.log(uid, 'SKANER', 'Qalb va Taqdir Skaneri', `${verb} :: ${text || ''} :: ${extra || ''}`); } catch (e) {} };

  async function nameOf(uid, fb) {
    const c = names.get(uid); if (c && Date.now() - c.t < 300000) return c.n;
    let n = ''; try { n = await db('GET', `users/${uid}/name`); } catch (e) {}
    n = (typeof n === 'string' && n.trim()) ? n.trim().split(/\s+/)[0] : String(fb || 'Mehmon');
    n = n.slice(0, 20) || 'Mehmon'; names.set(uid, { n, t: Date.now() }); return n;
  }
  const userExists = async uid => !!okObj(await db('GET', 'users/' + uid));

  /* ---------- tarmoq uzilsa ham bot osilib qolmasligi uchun: har so'rovga 15 soniyalik ichki chegara ---------- */
  function withTimeout(fn, ms, label) {
    let timer;
    const guard = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error((label || 'so‘rov') + ' ' + ((ms || 10000) / 1000) + ' soniyada javob bermadi')), ms || 10000); });
    return Promise.race([fn(), guard]).finally(() => clearTimeout(timer));
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  /* Render bepul tarifida instance uyg'ongach tashqi tarmoq 1-2 daqiqa beqaror bo'lishi mumkin ("socket hang up") —
     shu sababli har bir Telegram so'rovini bir marta qayta urinamiz (jami vaqt baribir 90 soniyadan ancha kam qoladi) */
  async function withRetry(fn, label) {
    try { return await withTimeout(fn, 10000, label); }
    catch (e) { console.error(label + ' (1-urinish)', e.message); await sleep(500); return withTimeout(fn, 10000, label); }
  }


  /* ---------- rasm (Story kartochka) -> Telegram bazamiz (LOG_CHANNEL_ID) ---------- */
  function decodeDataUrl(s) {
    const m = /^data:image\/(png|jpe?g|webp);base64,([a-z0-9+/=]+)$/i.exec(String(s || '').trim());
    if (!m) return null; const buf = Buffer.from(m[2], 'base64'); return buf.length && buf.length <= 9 * 1024 * 1024 ? { buf, ext: m[1].toLowerCase() === 'jpg' ? 'jpeg' : m[1].toLowerCase() } : null;
  }
  const tmpImgs = new Map();   // rasmni vaqtincha saqlab, Telegram'ga HAVOLA beramiz: multipart (ko'p qismli) yuklash Render'ning ba'zi tariflarida
  function stashImage(buf, ext) {                              // doimiy "socket hang up" bilan tiqilib qolyapti, URL esa oddiy so'rov kabi ishlaydi
    const id = crypto.randomBytes(10).toString('hex');
    tmpImgs.set(id, buf); if (tmpImgs.size > 300) tmpImgs.delete(tmpImgs.keys().next().value);
    setTimeout(() => tmpImgs.delete(id), 15 * 60 * 1000);
    return `${APP_URL}/api/scan/tmpimg/${id}.${ext === 'jpeg' ? 'jpg' : ext}`;
  }
  async function pushCardToChannel(buf, ext, caption, adminCaption) {
    let ok = false;
    const url = APP_URL ? stashImage(buf, ext) : null;                                 // APP_URL bo'lsa — havola orqali (ishonchli), bo'lmasa — eski usul (buffer)
    const send = (chatId, cap) => url
      ? bot.telegram.sendPhoto(chatId, { url }, { caption: cap, parse_mode: 'HTML' })
      : bot.telegram.sendPhoto(chatId, { source: buf, filename: 'qalb-skaner.' + ext }, { caption: cap, parse_mode: 'HTML' });
    const jobs = [];                                                                   // kanal va egasiga BARAVAR (parallel) yuboriladi; bu funksiya endi ORQA FONDA chaqiriladi,
    const LONG = 65000;                                                                 // shuning uchun Render bepul tarifi uyg'onishi (50+ soniya) uchun yetarli vaqt beramiz
    if (CH()) jobs.push(withTimeout(() => send(CH(), caption), LONG, 'kanalga rasm').then(() => { ok = true; }).catch(e => console.error('scan card -> kanal', e.message)));
    if (OWNER_ID) jobs.push(withTimeout(() => send(OWNER_ID, adminCaption || caption), LONG, 'egasiga rasm').then(() => { ok = true; }).catch(e => console.error('scan card -> egasi', e.message)));
    await Promise.all(jobs);
    return ok;
  }

  /* ---------- batafsil natija: savol-javoblar, foizlar, bashorat (egasiga to'liq ma'lumot) ---------- */
  function fullReportText(guestName, ownerName, answers, v, forAdmin) {
    const qa = E.describe(answers).map((x, i) => `${i + 1}) <b>${esc(x.t)}</b>\n    ${esc(x.q)}\n    ↳ ${esc(x.a)}`).join('\n');
    const P = v.pct;
    return `🔮 <b>${esc(guestName)}</b> Biometrik Skanerdan o‘tdi!\n\n` +
      `Natija: ${v.e} <b>${esc(v.n)}</b>\n` +
      (forAdmin ? `<b>${esc(ownerName)}</b> bilan <b>${v.bond}%</b> mos ekan 🎯\n\n` : `Siz bilan <b>${v.bond}%</b> mos ekan! 🎯\n\n`) +
      `<b>📋 Savollar va javoblari:</b>\n${qa}\n\n` +
      `<b>📊 Ko‘rsatkichlar:</b>\n` +
      `• Qalb yaqinligi: ${P.qalb}%\n• Yuz o‘xshashligi: ${P.yuz}%\n• Aura: ${P.aura}%\n• Sadoqat: ${P.sadoqat}%\n• Ishonch: ${P.ishonch}%\n• Puls: ${v.bpm} urish/daq\n\n` +
      `<b>🔭 Kelajak bashorati:</b>\n${esc(v.future)}`;
  }



  /* ---------- /skaner — ilova egasi uchun: barcha tekshiruvlarni maqomlar bo'yicha qayta ko'rish ---------- */
  const ALIAS = { sevishgan: 'sevishgan', sevgi: 'sevishgan', dost: 'dost', qadrdon: 'qadrdon', qarindosh: 'qadrdon', raqib: 'raqib', dushman: 'raqib', begona: 'begona' };
  const when = t => new Date(t + 5 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');           // Toshkent vaqti
  bot.command('skaner', async c => {
    try {
      if (!OWNER_ID || String(c.from.id) !== OWNER_ID) return;
      const arg = String((c.message && c.message.text) || '').split(/\s+/)[1] || '', want = ALIAS[arg.toLowerCase()] || '';
      if (/^(sinov|test)$/i.test(arg)) {
        const cap = `🧪 <b>ULANISH SINOVI</b>\n\nAgar bu rasmni shu yerda (shaxsiy chat) VA bazaviy kanalda (agar LOG_CHANNEL_ID sozlangan bo‘lsa) ko‘rayotgan bo‘lsangiz — tizim to‘g‘ri ishlayapti ✅\n\nBu — haqiqiy skaner kartochkasi emas, faqat ulanishni tekshirish uchun.`;
        withRetry(() => c.reply('⏳ Sinov boshlandi… Render bepul tarifida instance endigina uyg‘ongan bo‘lsa, rasm kelishi 30–60 soniya vaqt olishi mumkin. Natijani shu yerga alohida xabar bilan yuboraman, kuting 🙏'), 'javob').catch(() => {});
        pushCardToChannel(TEST_PNG, 'png', cap, cap)                                      // ORQA FONDA: buyruq darhol tugaydi, bot "osilib" qolmaydi
          .then(sent => withRetry(() => c.reply(sent ? '✅ Sinov rasmi yuborildi. Shaxsiy chatingizni va bazaviy kanalni tekshiring.' : '⚠️ 65 soniyadan keyin ham yuborib bo‘lmadi. LOG_CHANNEL_ID sozlanganini, botning kanalda admin ekanini va APP_URL to‘g‘ri ekanini tekshiring.'), 'javob'))
          .catch(e => { console.error('skaner sinov bg', e.message); c.reply('⚠️ Kutilmagan xatolik: ' + e.message).catch(() => {}); });
        return;
      }
      const log = okObj(await db('GET', 'scanLog')) || {};
      const rows = Object.keys(log).sort().map(k => log[k]).filter(r => r && E.STATUSES[r.status]);
      const line = r => `${E.STATUSES[r.status].e} <b>${esc(r.ownerName)}</b> (${r.owner}) ← <b>${esc(r.guestName)}</b> (${r.guest}) · ${r.bond}% · ${when(r.at)}`;
      const out = [];
      if (!want) {
        out.push(`📊 <b>SKANER HISOBOTI</b>\n\nJami tekshiruv: <b>${rows.length}</b>\n`);
        Object.keys(E.STATUSES).forEach(k => { const rs = rows.filter(r => r.status === k), avg = rs.length ? Math.round(rs.reduce((a, r) => a + (r.bond || 0), 0) / rs.length) : 0; out.push(`${E.STATUSES[k].e} ${esc(E.STATUSES[k].n)}: <b>${rs.length}</b>${rs.length ? ` · o‘rtacha ${avg}%` : ''}`); });
        out.push('\n🕒 <b>So‘nggi 10 ta:</b>'); rows.slice(-10).reverse().forEach(r => out.push(line(r)));
        out.push('\nBatafsil: /skaner sevishgan · dost · qadrdon · raqib · begona');
      } else {
        const rs = rows.filter(r => r.status === want).reverse();
        out.push(`${E.STATUSES[want].e} <b>${esc(E.STATUSES[want].n)}</b> — jami ${rs.length} ta (so‘nggi 30):\n`); rs.slice(0, 30).forEach(r => out.push(line(r))); if (!rs.length) out.push('Hali yo‘q.');
      }
      let chunk = ''; for (const l of out) { if ((chunk + l).length > 3800) { await withRetry(() => c.reply(chunk, { parse_mode: 'HTML' }), 'javob'); chunk = ''; } chunk += l + '\n'; }
      if (chunk) await withRetry(() => c.reply(chunk, { parse_mode: 'HTML' }), 'javob');
    } catch (e) { console.error('skaner cmd', e.message); }
  });

  function routes(R) {
    const { needAuth, wrap, limited } = R;

    app.get('/api/scan/tmpimg/:file', (req, res) => {
      const id = String(req.params.file || '').split('.')[0];
      const buf = tmpImgs.get(id); if (!buf) return res.status(404).end();
      res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=900' }); res.send(buf);
    });
    app.get('/api/scan/info', needAuth, wrap(async (req, res) => {
      const from = digits(req.query.from); if (!from) return res.json({ ok: false, error: 'Havola noto‘g‘ri' });
      if (!(await userExists(from))) return res.json({ ok: false, error: 'Havola egasi topilmadi' });
      const prev = okObj(await db('GET', `scans/${from}/${req.uid}`));
      res.json({ ok: true, ownerName: await nameOf(from), self: from === String(req.uid), prev: prev ? { status: prev.status, at: prev.at } : null });
    }));

    app.post('/api/scan/submit', needAuth, wrap(async (req, res) => {
      const b = req.body || {}, owner = digits(b.owner), guest = String(req.uid), answers = b.answers, nonce = String(b.nonce || '').replace(/[^a-z0-9]/gi, '').slice(0, 24);
      const cam = ['camera', 'photo', 'none'].indexOf(b.cam) >= 0 ? b.cam : 'none';
      if (!owner || !E.validAnswers(answers) || !nonce) return res.json({ ok: false, error: 'Ma’lumotlar to‘liq emas' });
      if (limited && limited('scs' + guest, 12, 3600e3)) return res.json({ ok: false, error: 'Birozdan keyin urinib ko‘ring' });
      if (!(await userExists(owner))) return res.json({ ok: false, error: 'Havola egasi topilmadi' });
      const ownerName = await nameOf(owner), guestName = await nameOf(guest, req.tg && req.tg.first_name);
      const v = E.compute(answers, E.bio(owner, guest, nonce), `${owner}|${guest}|${nonce}`);
      const verdict = { status: v.status, e: v.e, n: v.n, line: v.line, pct: v.pct, bond: v.bond, bpm: v.bpm, future: v.future };
      if (owner === guest) return res.json({ ok: true, test: true, ownerName, guestName, verdict });          // o'zini sinash: saqlanmaydi

      const prev = okObj(await db('GET', `scans/${owner}/${guest}`)) || {};
      await db('PUT', `scans/${owner}/${guest}`, { at: Date.now(), guestName, ownerName, status: v.status, bond: v.bond, pct: v.pct, bpm: v.bpm, answers, future: v.future, cam, n: (prev.n || 0) + 1 });

      const st = `${v.e} ${v.n}`, P = v.pct;
      const ans = E.describe(answers).map(x => `${x.t}: ${x.a}`).join(' | ');
      const stats = `Qalb ${P.qalb}% · Yuz ${P.yuz}% · Aura ${P.aura}% · Sadoqat ${P.sadoqat}% · Ishonch ${P.ishonch}%`;
      alog(owner, `${guestName} skanerdan o‘tdi`, `Maqom: ${st} · ${stats} · Puls ${v.bpm}`, `Javoblar: ${ans} | Kelajak: ${v.future}`);
      alog(guest, `Siz ${ownerName} havolasi bilan skanerdan o‘tdingiz`, `Maqom: ${st} · ${stats} · Puls ${v.bpm} · Tasvir: ${cam}`, `Javoblar: ${ans} | Kelajak: ${v.future}`);

      const at = Date.now();                                                                                       // umumiy jurnal: barcha maqomlar bir joyda (ilova egasi /skaner orqali ko'radi)
      db('PUT', `scanLog/${at}_${owner}_${guest}`, { at, owner, guest, ownerName, guestName, status: v.status, bond: v.bond }).catch(() => {});
      if (OWNER_ID && owner !== OWNER_ID) withRetry(() => bot.telegram.sendMessage(OWNER_ID, `🛡 <b>Skaner nazorati</b>\n👤 Havola egasi: <b>${esc(ownerName)}</b> (ID ${owner})\n🧑 Tekshirgan: <b>${esc(guestName)}</b> (ID ${guest})\n\n` + fullReportText(guestName, ownerName, answers, v, true), { parse_mode: 'HTML' }), 'egasiga nusxa').catch(e => console.error('scan owner copy', e.message));
      const key = owner + ':' + guest, now = Date.now();                                                     // bir juftlikka 10 daqiqada 1 ta push
      if (!lastPush.get(key) || now - lastPush.get(key) > 600e3) {
        lastPush.set(key, now); if (lastPush.size > 5000) lastPush.clear();
        withRetry(() => bot.telegram.sendMessage(owner, fullReportText(guestName, ownerName, answers, v), { parse_mode: 'HTML', ...openBtn('📊 Natijani ko‘rish', '?tab=scanlist') }), 'havola egasiga push').catch(e => console.error('scan owner push', e.message));
      }
      res.json({ ok: true, ownerName, guestName, verdict });
    }));

    app.post('/api/scan/card', needAuth, wrap(async (req, res) => {
      const b = req.body || {}, role = b.role === 'owner' ? 'owner' : 'guest', peer = digits(b.peer);
      const owner = role === 'owner' ? String(req.uid) : peer, guest = role === 'owner' ? peer : String(req.uid);
      if (!peer) return res.json({ ok: false });
      if (limited && limited('scc' + req.uid, 10, 3600e3)) return res.json({ ok: false, error: 'Birozdan keyin urinib ko‘ring' });
      const rec = okObj(await db('GET', `scans/${owner}/${guest}`)); if (!rec) return res.json({ ok: false, error: 'Tekshiruv topilmadi' });
      const img = decodeDataUrl(b.image); if (!img) return res.json({ ok: false });
      const v = E.STATUSES[rec.status] ? { e: E.STATUSES[rec.status].e, n: E.STATUSES[rec.status].n } : { e: '🔮', n: rec.status };
      const caption = `🔮 <b>${esc(rec.ownerName || '')}</b> ✦ <b>${esc(rec.guestName || '')}</b>\n${v.e} ${esc(v.n)} · ${rec.bond}% mos`;
      res.json({ ok: true, queued: true });                                            // darhol javob: client javobni kutmaydi, rasm orqa fonda ketadi
      pushCardToChannel(img.buf, img.ext, caption, caption + `\n🛡 ID: ${owner} ← ${guest}`).catch(e => console.error('scan card bg', e.message));
    }));
    app.get('/api/scan/mine', needAuth, wrap(async (req, res) => {
      const all = okObj(await db('GET', 'scans/' + req.uid)) || {};
      const list = Object.keys(all).map(g => { const s = all[g]; return s && s.status ? { guestId: g, guestName: s.guestName || 'Mehmon', at: s.at || 0, status: s.status, bond: s.bond, pct: s.pct, bpm: s.bpm, future: s.future, cam: s.cam, n: s.n || 1,
        st: E.STATUSES[s.status] ? { e: E.STATUSES[s.status].e, n: E.STATUSES[s.status].n } : { e: '🔮', n: s.status }, answers: Array.isArray(s.answers) && E.validAnswers(s.answers) ? E.describe(s.answers) : [] } : null; })
        .filter(Boolean).sort((a, b) => b.at - a.at).slice(0, 100);
      res.json({ ok: true, list });
    }));
  }
  return { routes };
};
