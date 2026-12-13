/* ===== 🗄 AQLLI ARXIV · RUXSATLAR TEKSHIRUVI · KUNLIK ZAXIRA — server moduli =====
   Muhit o'zgaruvchilari (Render → Environment):
     LOG_CHANNEL_ID = yopiq kanal ID si (masalan -1001234567890). Bot shu kanalda ADMIN bo'lishi kerak:
                      "Post Messages", "Edit Messages", "Delete Messages" ruxsatlari yoqilgan.
     ADMIN_ID       = 8613725938 (Ega)
   Firebase (hammasi serverdan, rules.json o'zgarmaydi):
     archives/{uid}         = { fullLog, channelMessageId, part, parts, partLogs, name, username, firstAt, lines, updatedAt }
     archivePending/{uid}   = kelgan, hali faylga qo'shilmagan qatorlar (chidamli navbat — server o'chib qolsa ham yo'qolmaydi)
     meta/lastBackupDay, meta/archiveWarn
   Qator formati:  [SANA VAQT] | [KATEGORIYA] | [KIM BILAN] | [TAFSILOT]   (Toshkent vaqti, UTC+5) */
module.exports = function mountArchive(ctx) {
  const { app, db, bot, esc, getDB, AUTHQ2 } = ctx;
  const TOKEN = ctx.token || process.env.BOT_TOKEN || '';
  const OWNER = String(ctx.ADMIN_ID || process.env.ADMIN_ID || '8613725938');
  const CH = () => String(process.env.LOG_CHANNEL_ID || '').trim();
  const TZ = 5 * 3600e3, FLUSH_MS = 15000, MAX_PART = 1200000;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pad = n => String(n).padStart(2, '0');
  const stamp = t => new Date((t || Date.now()) + TZ).toISOString().slice(0, 16).replace('T', ' ');
  const stampS = t => new Date((t || Date.now()) + TZ).toISOString().slice(0, 19).replace('T', ' ');   // soniyagacha
  const dayTk = () => new Date(Date.now() + TZ).toISOString().slice(0, 10);
  const clean = s => String(s == null ? '' : s).replace(/\s*[\r\n]+\s*/g, ' ⏎ ').replace(/\|/g, '¦').trim().slice(0, 4000);
  const line = (cat, who, detail, t) => `[${stampS(t)}] | ${cat} | ${clean(who) || '—'} | ${clean(detail) || '—'}`;
  // TAFSILOT tuzilmasi:  <yo'nalish> <harakat> :: <to'liq matn> :: <qo'shimcha>     (➡️ chiqdi · ⬅️ keldi)
  const det = (dir, verb, text, extra) => `${dir === 'out' ? '➡️ ' : dir === 'in' ? '⬅️ ' : ''}${verb} :: ${text || ''} :: ${extra || ''}`;
  const fmtSize = n => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
  const hits = new Map();
  const rate = (k, max, ms) => { const now = Date.now(), a = (hits.get(k) || []).filter(t => now - t < ms); if (a.length >= max) { hits.set(k, a); return true; } a.push(now); hits.set(k, a); return false; };
  const cleanId = v => String(v || '').replace(/[^\w-]/g, '').slice(0, 40);
  /* Telegraf'ning fayl yuklashi ba'zi muhitlarda "socket hang up" beradi — shuning uchun fayllar Node'ning o'z fetch/FormData i bilan yuboriladi */
  const tgCall = async fn => {                                           // 429 kutiladi; tarmoq uzilishi (socket hang up) 2 martagacha qayta uriniladi
    for (let i = 0; ; i++) {
      try { return await fn(); } catch (e) {
        const ra = e && e.response && e.response.parameters && e.response.parameters.retry_after;
        if (ra && ra <= 30 && i < 2) { await sleep((ra + 1) * 1000); continue; }
        if (!(e && e.description) && i < 2) { await sleep(1500 * (i + 1)); continue; }
        throw e;
      }
    }
  };
  async function tgApi(method, form) {
    const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, { method: 'POST', body: form });
    let j; try { j = await r.json(); } catch (e) { throw new Error(`Telegram ${method}: HTTP ${r.status}`); }
    if (!j.ok) { const e = new Error(j.description || 'Telegram xatosi'); e.description = j.description || 'xato'; e.response = { error_code: j.error_code, parameters: j.parameters || {} }; throw e; }
    return j.result;
  }
  const mkForm = (fields, field, buf, filename) => {
    const f = new FormData(); Object.entries(fields).forEach(([k, v]) => { if (v !== undefined && v !== null) f.append(k, String(v)); });
    f.append(field, new Blob([buf], { type: 'application/octet-stream' }), filename); return f;
  };
  const sendDoc = (chatId, buf, filename, caption) => tgCall(() => tgApi('sendDocument', mkForm({ chat_id: chatId, caption }, 'document', buf, filename)));
  const editDoc = (chatId, mid, buf, filename, caption) => tgCall(() => tgApi('editMessageMedia', mkForm({ chat_id: chatId, message_id: mid, media: JSON.stringify({ type: 'document', media: 'attach://file', caption }) }, 'file', buf, filename)));
  const names = new Map();
  async function who(id) {                                               // "Ism (ID)"
    id = String(id || ''); if (!id) return '—';
    const c = names.get(id); if (c && Date.now() - c.t < 300000) return `${c.n} (${id})`;
    let n = ''; try { n = await db('GET', `users/${id}/name`); } catch (e) {}
    n = typeof n === 'string' && n ? n : 'Foydalanuvchi'; names.set(id, { n, t: Date.now() }); return `${n} (${id})`;
  }

  /* ===================== 2. updateUserArchive: har bir foydalanuvchi uchun BITTA yangilanadigan fayl ===================== */
  let hooks = {};                                                        // server-adapt.js (xarakter tahlili) shu yerga ulanadi
  const seen = new Set(), pendingUsers = new Set(), retries = new Map();
  let timer = null, pumping = false;

  async function log(uid, cat, whoStr, detail, t) {                       // tashqaridan chaqiriladigan asosiy funksiya
    try {
      uid = String(uid); if (!/^\d{3,15}$/.test(uid)) return;
      try { hooks.onLog && hooks.onLog(uid, cat, whoStr, String(detail || '')); } catch (e) {}
      await db('POST', 'archivePending/' + uid, { l: line(cat, whoStr, detail, t), t: t || Date.now() });
      let urgent = false;
      if (!seen.has(uid)) { const m = await db('GET', `archives/${uid}/channelMessageId`); seen.add(uid); urgent = !m || typeof m === 'object'; }   // yangi foydalanuvchi → fayl DARHOL yaratiladi
      schedule(uid, urgent);
    } catch (e) { console.error('archive.log', e.message); }
  }
  function schedule(uid, urgent) {
    pendingUsers.add(uid);
    if (!timer) timer = setTimeout(pump, urgent ? 400 : FLUSH_MS);
    else if (urgent) { clearTimeout(timer); timer = setTimeout(pump, 400); }
  }
  async function pump() {
    timer = null; if (pumping) return; pumping = true;
    try {
      while (pendingUsers.size) {
        const batch = [...pendingUsers]; pendingUsers.clear();
        for (const uid of batch) {
          try { await flushUser(uid); retries.delete(uid); }
          catch (e) { const n = (retries.get(uid) || 0) + 1; retries.set(uid, n); console.error('archive flush', uid, e.message); if (n < 6) setTimeout(() => schedule(uid), 30000 * n); }
          await sleep(1100);                                              // kanalga yozish tezligi: ~1 amal/soniya
        }
      }
    } finally { pumping = false; }
  }

  const fileName = (uid, part) => part > 1 ? `user_${uid}_p${part}.txt` : `user_${uid}.txt`;
  const ICON = { MAKTUB: '💌', CHAT: '💬', REAKSIYA: '❤️', "SOVG'A": '🎁', MEHMON: '🚪', LAYK: '👍', SHAM: '🕯️', VAZIFA: '🎯', TEST: '🧩', SANDIQ: '📦', YUTUQ: '🏆', "DO'KON": '🛍️', YULDUZ: '⭐', QAHRAMON: '⛄', SAVOL: '❓', "O'YIN": '🎮', KAPSULA: '⏳', KINO: '🎬', PROFIL: '📱' };
  const DAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
  const LINE_RE = /^\[(\d{4}-\d\d-\d\d) (\d\d:\d\d(?::\d\d)?)\] \| ([^|]*?) \| ([^|]*?) \| ([\s\S]*)$/;
  const unwrap = t => String(t || '').split(' ⏎ ');
  function buildFile(uid, meta, text, part) {                            // har bir harakat — alohida "karta": vaqt (soniyagacha), kim → kimga, to'liq matn, qo'shimcha
    const bar = '━'.repeat(30);
    const rows = String(text || '').split('\n').filter(Boolean).map(l => {
      const m = l.match(LINE_RE); if (!m) return { d: null, raw: l, cat: '', who: '', detail: l, t: '' };
      return { d: m[1], t: m[2].length === 5 ? m[2] + ':00' : m[2], cat: m[3].trim(), who: m[4].trim(), detail: m[5], raw: l };
    });
    const stats = {}, people = {};
    rows.forEach(r => { if (r.cat) stats[r.cat] = (stats[r.cat] || 0) + 1; if (r.who && r.who !== '—' && /\(\d{3,15}\)$/.test(r.who)) people[r.who] = (people[r.who] || 0) + 1; });
    const lastRow = [...rows].reverse().find(r => r.d), last = lastRow ? `${lastRow.d} ${lastRow.t}` : '—';
    const out = ['🎄 QALB ARCHASI', '📁 FOYDALANUVCHI ARXIVI' + (part > 1 ? ` · ${part}-qism` : ''), bar, '',
      `👤 Ism: ${meta.name || '—'}`, `🆔 ID: ${uid}`, `🔗 Username: ${meta.username ? '@' + meta.username : '—'}`,
      `🕐 Birinchi harakat: ${meta.firstAt ? stampS(meta.firstAt) : '—'}`, `🕑 Oxirgi harakat: ${last}`, `📊 Jami harakat: ${meta.lines || rows.length} ta`];
    const keys = Object.keys(stats).sort((a, b) => stats[b] - stats[a]);
    if (keys.length) { out.push('', '📈 STATISTIKA' + (part > 1 ? ' (shu qism)' : '')); keys.forEach(k => out.push(`   ${ICON[k] || '📝'} ${k} — ${stats[k]} ta`)); }
    const top = Object.keys(people).sort((a, b) => people[b] - people[a]).slice(0, 5);
    if (top.length) { out.push('', '👥 ENG KO‘P MULOQOT'); top.forEach((k, i) => out.push(`   ${i + 1}. ${k} — ${people[k]} ta harakat`)); }
    out.push('', bar, '📖 HARAKATLAR TARIXI (vaqt Toshkent bo‘yicha, soniyagacha)');
    if (!rows.length) out.push('', '(hozircha yozuv yo‘q)');
    let day = null;
    rows.forEach(r => {
      if (r.d && r.d !== day) { day = r.d; out.push('', '', `━━ 📅 ${day} · ${DAYS[new Date(day + 'T00:00:00Z').getUTCDay()]} ━━`); }
      const parts = r.detail.split(' :: '), structured = parts.length >= 2;
      let head = (structured ? parts[0] : '').trim(), body = structured ? (parts[1] || '').trim() : r.detail.trim(), extra = structured ? (parts[2] || '').trim() : '';
      const dir = head.startsWith('➡️') ? 'out' : head.startsWith('⬅️') ? 'in' : '';
      const verb = head.replace(/^(➡️|⬅️)\s*/, '');
      out.push('', `🕒 ${r.t || '—'} · ${ICON[r.cat] || '📝'} ${r.cat || 'HARAKAT'}${dir === 'out' ? ' · ➡️ CHIQQAN' : dir === 'in' ? ' · ⬅️ KELGAN' : ''}`);
      if (verb) out.push(`   🔸 Harakat: ${verb}`);
      if (r.who && r.who !== '—') out.push(`   👥 ${dir === 'out' ? 'Kimga' : dir === 'in' ? 'Kimdan' : 'Kim bilan'}: ${r.who}`);
      if (body) { const bl = unwrap(body); if (bl.length === 1) out.push(`   📝 Matn: ${bl[0]}`); else { out.push('   📝 Matn:'); bl.forEach(x => out.push(`        ${x}`)); } }
      if (extra) out.push(`   ℹ️ ${extra}`);
    });
    out.push('', '', bar, `🕒 Yangilandi: ${stamp()} (Toshkent vaqti)`, '🔒 Maxfiy — faqat Ega uchun');
    return Buffer.from(out.join('\n') + '\n', 'utf8');
  }
  const caption = (uid, meta, lines) => `👤 ${meta.name || '—'} · ${uid}${meta.username ? ' · @' + meta.username : ''}\n🕒 ${stamp()} · ${lines} qator`;

  async function pushToChannel(uid, A, text, part) {                     // yopiq kanalda faylni yangilash (xato bo'lsa — yangi fayl, ID almashtiriladi)
    const ch = CH(); if (!ch) return A.channelMessageId || null;
    const buf = buildFile(uid, A, text, part), fn = fileName(uid, part), cap = caption(uid, A, A.lines || 0);
    if (A.channelMessageId) {
      try {
        await editDoc(ch, Number(A.channelMessageId), buf, fn, cap);
        return A.channelMessageId;
      } catch (e) {
        if (/message is not modified/i.test(e.description || e.message || '')) return A.channelMessageId;
        console.error('editMessageMedia xato → yangi fayl yuboriladi:', e.description || e.message);
      }
    }
    const m = await sendDoc(ch, buf, fn, cap);
    if (A.channelMessageId) bot.telegram.deleteMessage(ch, Number(A.channelMessageId)).catch(() => {});   // eskisini tozalash (iloji bo'lsa)
    return m.message_id;
  }

  async function flushUser(uid) {
    const [A0, pend, u, pv] = await Promise.all([db('GET', 'archives/' + uid), db('GET', 'archivePending/' + uid), db('GET', 'users/' + uid), db('GET', 'private/' + uid)]);
    const A = (A0 && typeof A0 === 'object' && !A0.error) ? A0 : {};
    const items = Object.entries(pend && typeof pend === 'object' && !pend.error ? pend : {}).filter(([, v]) => v && v.l).sort((a, b) => (a[1].t || 0) - (b[1].t || 0));
    if (!items.length && (A.channelMessageId || !A.fullLog)) return;
    const name = (u && u.name) || A.name || '', username = (pv && pv.username) || A.username || '';
    let full = A.fullLog || '', part = A.part || 1, parts = A.parts || {}, mid = A.channelMessageId || null;
    if (full.length > MAX_PART) {                                         // juda kattalashsa — keyingi qismga o'tadi (hech narsa yo'qolmaydi)
      await db('PUT', `archives/${uid}/partLogs/${part}`, full);
      parts = { ...parts, [part]: { m: mid, lines: A.lines || 0 } }; part += 1; full = ''; mid = null;
    }
    const add = items.map(([, v]) => v.l);
    full += (full && !full.endsWith('\n') ? '\n' : '') + add.join('\n') + (add.length ? '\n' : '');
    const lines = (A.lines || 0) + add.length, firstAt = A.firstAt || (items[0] && items[0][1].t) || Date.now();
    const meta = { name, username, firstAt, lines, updatedAt: Date.now(), part, parts, fullLog: full, channelMessageId: mid };
    await db('PATCH', 'archives/' + uid, meta);                           // 1) avval bazaga (ma'lumot xavfsiz)
    if (items.length) { const del = {}; items.forEach(([k]) => { del[k] = null; }); await db('PATCH', 'archivePending/' + uid, del); }   // 2) faqat o'qilgan qatorlar o'chiriladi
    const newMid = await pushToChannel(uid, { ...A, ...meta }, full, part);   // 3) kanaldagi fayl yangilanadi
    if (newMid && newMid !== mid) await db('PATCH', 'archives/' + uid, { channelMessageId: newMid });
  }

  /* ===================== 3. Arxivni Egaga yuborish ===================== */
  async function sendUserArchive(uid, chatId) {
    const A = await db('GET', 'archives/' + uid);
    if (!A || A.error || !A.fullLog) return { ok: false, error: 'Bu foydalanuvchining arxivi hali yo\'q' };
    await flushUser(uid).catch(() => {});                                  // eng oxirgi qatorlarni ham qo'shib yuboradi
    const B = (await db('GET', 'archives/' + uid)) || A, part = B.part || 1;
    for (let n = 1; n < part; n++) {
      const t = await db('GET', `archives/${uid}/partLogs/${n}`);
      if (typeof t === 'string') await sendDoc(chatId, buildFile(uid, B, t, n), fileName(uid, n), `📄 ${B.name || uid} · ${n}-qism`);
    }
    await sendDoc(chatId, buildFile(uid, B, B.fullLog, part), fileName(uid, part), `📄 ${B.name || uid} · ${uid}${B.username ? ' · @' + B.username : ''}\n${B.lines || 0} qator · ${stamp()}`);
    return { ok: true, parts: part };
  }

  /* ===================== 1. checkChannelPermissions ===================== */
  const WARN = {
    nochannel: "⚠️ Diqqat! LOG_CHANNEL_ID sozlanmagan — arxiv va zaxira yopiq kanalga yuborilmaydi. Render → Environment ga qo‘shing.",
    notadmin: "⚠️ Diqqat! Bot yopiq kanalda admin emas! Iltimos, kanal adminlari bo‘limiga botni qo‘shing.",
    post: "⚠️ Diqqat! Yopiq kanalda xabar yuborish (Post Messages) ruxsati yoqilmagan! Iltimos, kanal adminlari bo‘limidan yoqib qo‘ying",
    edit: "⚠️ Diqqat! Yopiq kanalda fayllarni tahrirlash (Edit Messages) ruxsati yoqilmagan! Iltimos, kanal adminlari bo‘limidan yoqib qo‘ying",
    delete: "⚠️ Diqqat! Yopiq kanalda xabarlarni o‘chirish (Delete Messages) ruxsati yoqilmagan! Iltimos, kanal adminlari bo‘limidan yoqib qo‘ying"
  };
  async function checkChannelPermissions(opts) {
    opts = opts || {};
    const r = { ok: false, missing: [], perms: { post: false, edit: false, delete: false }, ms: {} };
    const ch = CH();
    if (!ch) { r.missing = ['nochannel']; r.error = 'LOG_CHANNEL_ID sozlanmagan'; }
    else {
      try {
        const me = await bot.telegram.getMe(); r.bot = { id: me.id, username: me.username };
        const [chat, mem] = await Promise.all([bot.telegram.getChat(ch), bot.telegram.getChatMember(ch, me.id)]);
        r.channel = { id: String(chat.id), title: chat.title || '', type: chat.type }; r.status = mem.status;
        if (mem.status === 'creator') r.perms = { post: true, edit: true, delete: true };
        else if (mem.status === 'administrator') r.perms = { post: mem.can_post_messages === true, edit: mem.can_edit_messages === true, delete: mem.can_delete_messages === true };
        else r.missing.push('notadmin');
        if (mem.status === 'creator' || mem.status === 'administrator') ['post', 'edit', 'delete'].forEach(k => { if (!r.perms[k]) r.missing.push(k); });
        if (opts.speed && !r.missing.length) {                           // yozish tezligi: yuborish → tahrirlash → o'chirish
          const t0 = Date.now(); const m = await bot.telegram.sendMessage(ch, '🔧 Ulanish tekshiruvi…'); r.ms.send = Date.now() - t0;
          const t1 = Date.now(); await bot.telegram.editMessageText(ch, m.message_id, undefined, '🔧 Ulanish tekshiruvi ✅'); r.ms.edit = Date.now() - t1;
          const t2 = Date.now(); await bot.telegram.deleteMessage(ch, m.message_id); r.ms.delete = Date.now() - t2;
        }
        r.ok = !r.missing.length;
      } catch (e) { r.error = e.description || e.message; r.missing = r.missing.length ? r.missing : ['notadmin']; }
    }
    if (opts.warn && r.missing.length) {                                 // Egaga shaxsiy ogohlantirish (bir xil xabar 12 soatda bir martadan ko'p yuborilmaydi)
      const key = r.missing.join(',') + '|' + ch;
      const last = await db('GET', 'meta/archiveWarn').catch(() => null);
      if (!last || last.key !== key || Date.now() - (last.ts || 0) > 12 * 3600e3 || opts.force) {
        for (const k of r.missing) await bot.telegram.sendMessage(OWNER, WARN[k] || ('⚠️ ' + (r.error || 'Kanal xatosi'))).catch(() => {});
        await db('PUT', 'meta/archiveWarn', { key, ts: Date.now() });
      }
    } else if (opts.warn && r.ok) await db('PUT', 'meta/archiveWarn', null).catch(() => {});
    return r;
  }

  /* ===================== 4. Har kecha 00:00 (Toshkent) da to'liq baza zaxirasi ===================== */
  let backingUp = false, lastDay = null, nextTry = 0, failCount = 0, lastFailMsg = 0;
  async function runBackup(opts) {
    opts = opts || {}; if (backingUp) return { ok: false, error: 'Zaxira allaqachon olinmoqda' };
    backingUp = true;
    try {
      const base = String(getDB() || ''), q = AUTHQ2 ? '?' + AUTHQ2.slice(1) : '';
      const resp = await fetch(`${base}/.json${q}`); if (!resp.ok) throw new Error('Baza o\'qilmadi: HTTP ' + resp.status);
      let buf = Buffer.from(await resp.arrayBuffer()), name = `backup_${dayTk()}.json`;
      if (buf.length > 48 * 1048576) { buf = require('zlib').gzipSync(buf); name += '.gz'; }          // Telegram limiti ~50 MB
      if (buf.length > 49 * 1048576) throw new Error('Zaxira juda katta: ' + fmtSize(buf.length));
      const to = opts.to || CH() || OWNER;
      const cap = `${opts.manual ? '#baza_backup_hozir' : '#kunlik_baza_backup'}\n📅 ${stamp()} (Toshkent)\n📦 ${fmtSize(buf.length)}`;
      try { await sendDoc(to, buf, name, cap); }
      catch (e) { if (String(to) === OWNER) throw e; await sendDoc(OWNER, buf, name, cap + '\n⚠️ Kanalga yuborilmadi: ' + (e.description || e.message)); }
      return { ok: true, name, size: buf.length };
    } catch (e) {
      console.error('backup', e.message);
      if (opts.manual || Date.now() - lastFailMsg > 3600e3) { lastFailMsg = Date.now(); bot.telegram.sendMessage(OWNER, '⚠️ Baza zaxirasi olinmadi: ' + (e.description || e.message)).catch(() => {}); }   // avtomatik xatolar soatiga 1 martadan ko'p yozilmaydi
      return { ok: false, error: e.description || e.message };
    }
    finally { backingUp = false; }
  }
  async function backupTick() {                                          // 30 soniyada bir tekshiradi: kun almashgan bo'lsa (00:00 dan keyin) — zaxira oladi
    if (lastDay === null) return;
    const d = dayTk(); if (d === lastDay || Date.now() < nextTry) return;
    const r = await runBackup({});
    if (r.ok) { lastDay = d; failCount = 0; await db('PUT', 'meta/lastBackupDay', d).catch(() => {}); }
    else { failCount++; nextTry = Date.now() + Math.min(60, 5 * failCount) * 60e3; }          // xato bo'lsa 5, 10, 15… (ko'pi bilan 60) daqiqadan keyin qayta uriniladi — xabar yog'dirmaydi
  }

  /* ===================== Ilova harakatlarini qatorga aylantirish ===================== */
  const ROUTE_RE = /^\/api\/(chat\/send|gift\/send|baraka\/open|capsule\/letter|shop\/order|shop\/review|shop\/promo\/redeem|support\/ask|pet\/greet|pet\/feed|match\/(create|join|answer)|mys\/(create|join|guess)|race\/(create|join|answer))$/;
  function intercept(req, res, next) {                                    // mavjud endpointlarni O'ZGARTIRMASDAN, muvaffaqiyatli javobdan keyin arxivga yozadi
    if (req.method === 'POST' && ROUTE_RE.test(req.path)) {
      const oj = res.json.bind(res);
      res.json = function (b) { try { if (b && b.ok !== false && !b.error && req.uid) setImmediate(() => fromRoute(req, b).catch(e => console.error('fromRoute xato:', e.message))); } catch (e) {} return oj(b); };
    }
    next();
  }
  const okId = v => /^\d{3,15}$/.test(String(v || ''));
  async function both(uid, peer, cat, o) {                                // kim → kimga: yuboruvchining ham, qabul qiluvchining ham arxiviga yoziladi
    const ex = o.extra || '';
    await log(uid, cat, peer ? await who(peer) : (o.who || '—'), det('out', o.outVerb, o.text, ex));
    if (okId(peer) && String(peer) !== String(uid)) await log(peer, cat, await who(uid), det('in', o.inVerb, o.text, ex));
  }
  async function fromRoute(req, b) {
    const uid = req.uid, p = req.path.slice(5), body = req.body || {};
    try { hooks.onRoute && hooks.onRoute(uid, p, body, b); } catch (e) {}
    if (p === 'chat/send') {
      const cid = cleanId(body.id), c = await db('GET', 'chats/' + cid); if (!c || c.error) return;
      const peer = c.a === uid ? c.b : c.a;
      return both(uid, peer, 'CHAT', { outVerb: 'xabar yubordi', inVerb: 'sizga xabar yozdi', text: body.text, extra: [c.anon && !c.revealed ? 'anonim chat' : '', 'chat #' + cid].filter(Boolean).join(' · ') });
    }
    if (p === 'gift/send') return both(uid, cleanId(body.to), "SOVG'A", { outVerb: "sovg'a yubordi", inVerb: "sovg'a oldi", text: String(body.type || ''), extra: body.note ? `izoh: ${body.note}` : '' });
    if (p === 'baraka/open') return log(uid, 'YUTUQ', 'Baraka Qutisi', det('', 'qutini ochdi', `${b.title || ''} ${b.text || ''}`.trim(), ''));
    if (p === 'capsule/letter') return both(uid, cleanId(body.to), 'KAPSULA', { outVerb: '2027 kapsulasiga maktub yozdi', inVerb: 'sizga kapsula maktubi qoldirdi', text: body.text, extra: '' });
    if (p === 'shop/order') {
      const pr = await db('GET', 'shop/products/' + cleanId(body.pid));
      return log(uid, "DO'KON", (pr && pr.name) || cleanId(body.pid), det('', 'buyurtma berdi', `o'lcham ${body.size || '—'}, rang ${body.color || '—'}, jami ${b.total || '?'} so'm`, `buyurtma #${b.id || ''}${body.promo ? ` · promokod ${body.promo}` : ''}${pr && pr.shopName ? ` · do'kon: ${pr.shopName}` : ''}`));
    }
    if (p === 'shop/review') return log(uid, "DO'KON", cleanId(body.pid), det('', 'sharh qoldirdi', body.text, `baho: ${body.rating}★`));
    if (p === 'shop/promo/redeem') return log(uid, 'YULDUZ', 'Promokod', det('', 'yulduzni promokodga almashtirdi', `${b.code || ''} (−${b.pct || ''}%)`, `${body.cost} ⭐ sarflandi`));
    if (p === 'support/ask') return log(uid, 'SAVOL', 'Sotuvchi/Yordam', det('', 'savol yubordi', body.text, ''));
    if (p === 'pet/greet') return both(uid, cleanId(body.to), 'QAHRAMON', { outVerb: 'qahramon orqali tabrik yubordi', inVerb: 'qahramon orqali tabrik oldi', text: '', extra: '' });
    if (p === 'pet/feed') return log(uid, 'QAHRAMON', 'Ovqatlantirish', det('', 'qahramonga ovqat berdi', String(body.food || ''), b.reward ? `+${b.reward} reyting bali` : ''));
    const g = p.match(/^(match|mys|race)\/(\w+)$/); if (g) return log(uid, "O'YIN", g[1], det('', g[2], '', cleanId(body.id || body.code || body.room || '')));
  }
  async function fromClient(uid, b) {                                     // ilova to'g'ridan-to'g'ri Firebase'ga yozgan harakatlar (archive.js yuboradi)
    const p = String(b.p || ''), v = b.v && typeof b.v === 'object' ? b.v : {}; let m;
    try { hooks.onClient && hooks.onClient(uid, b); } catch (e) {}
    if (b.kind === 'wish' && b.on) { if (rate('wi' + uid + b.pid, 1, 600e3)) return; const pr = await db('GET', 'shop/products/' + cleanId(b.pid)); return log(uid, "DO'KON", (pr && pr.name) || cleanId(b.pid), det('', "sevimlilarga qo'shdi", '', '')); }
    if (b.kind === 'shop_share') { const pr = await db('GET', 'shop/products/' + cleanId(b.pid)); return log(uid, "DO'KON", (pr && pr.name) || cleanId(b.pid), det('', "kiyimni do'stiga yubordi (fikr so'rash uchun)", '', '')); }
    if ((m = p.match(/^letters\/(\w+)$/))) return both(uid, m[1], 'MAKTUB', { outVerb: 'maktub yozdi', inVerb: 'sizga maktub yozdi', text: v.text, extra: [v.kind === 'wish' ? 'tilak maktubi' : '', v.anon ? 'anonim yuborilgan (qabul qiluvchiga ismi ko‘rinmagan)' : 'ochiq yuborilgan'].filter(Boolean).join(' · ') });
    if ((m = p.match(/^reactions\/(\w+)$/))) return both(uid, m[1], 'REAKSIYA', { outVerb: 'reaksiya tashladi', inVerb: 'sizning archangizga reaksiya tashladi', text: String(v.type || ''), extra: '' });
    if ((m = p.match(/^chests\/(\w+)$/))) { const o = m[1].split('_').find(x => x !== uid) || ''; return both(uid, o, 'SANDIQ', { outVerb: 'sandiqqa xabar yozdi', inVerb: 'sandiqda sizga xabar qoldirdi', text: v.text, extra: '' }); }
    if ((m = p.match(/^visits\/(\w+)\/(\w+)$/))) { if (m[1] === uid || rate('v' + uid + m[1], 1, 1800e3)) return; return both(uid, m[1], 'MEHMON', { outVerb: 'archasiga mehmon bo‘lib kirdi', inVerb: 'sizning archangizga mehmon bo‘lib kirdi', text: '', extra: '' }); }
    if ((m = p.match(/^likes\/(\w+)\/(\w+)$/))) { if (m[1] === uid) return; const off = b.v === null || b.v === false; return both(uid, m[1], 'LAYK', { outVerb: off ? 'laykni olib tashladi' : 'layk bosdi', inVerb: off ? 'laykini olib tashladi' : 'sizning archangizga layk bosdi', text: '', extra: '' }); }
    if (/^users\/\w+\/lit\/[\d-]+$/.test(p)) return log(uid, 'SHAM', 'O‘z archasi', det('', 'sham yoqdi', '', ''));
    if (/^quests\/\w+\/[\d-]+$/.test(p)) return log(uid, 'VAZIFA', 'Kunlik vazifalar', det('', 'vazifa holati yangilandi', '', ''));
    if ((m = p.match(/^castles\/\w+\/catAns\/(\w+)$/))) return log(uid, 'TEST', 'Savollar', det('', 'savolga javob berdi', '', `bo'lim: ${m[1]}`));
    if (b.kind === 'shop_view') { if (rate('sv' + uid + b.pid, 1, 600e3)) return; const pr = await db('GET', 'shop/products/' + cleanId(b.pid)); return log(uid, "DO'KON", (pr && pr.name) || cleanId(b.pid), det('', "kiyimni ko'rdi", '', pr && pr.shopName ? `do'kon: ${pr.shopName}` : '')); }
    if (b.kind === 'cinema') return log(uid, 'KINO', clean(b.title).slice(0, 80), det('', "ko'rdi", '', ''));
  }

  /* ===================== Marshrutlar (server.js oxirida chaqiriladi) ===================== */
  function routes(R) {
    const { needAuth, wrap, uidOf } = R;
    const ownerOnly = (req, res, next) => (uidOf(req) === OWNER ? next() : res.status(403).json({ ok: false, error: 'Faqat Ega uchun' }));
    app.post('/api/archive/event', needAuth, wrap(async (req, res) => {
      if (rate('ev' + req.uid, 120, 60e3)) return res.json({ ok: true });
      await fromClient(req.uid, req.body || {}); res.json({ ok: true });
    }));
    app.get('/api/archive/channel-check', ownerOnly, wrap(async (req, res) => { res.json({ ...(await checkChannelPermissions({ speed: true, warn: true, force: true })), ch: CH() ? true : false }); }));
    app.post('/api/archive/send-me', ownerOnly, wrap(async (req, res) => { res.json(await sendUserArchive(cleanId(req.body.uid), OWNER)); }));
    app.post('/api/archive/backup-now', ownerOnly, wrap(async (req, res) => { res.json(await runBackup({ to: OWNER, manual: true })); }));
    // Bot kanalga admin qilib qo'shilganda yoki ruxsatlari o'zgarganda — avtomatik tekshiradi (next() — guruh modulining ishiga halaqit bermaydi)
    bot.on('my_chat_member', async (c, next) => {
      try { const u = c.update.my_chat_member; if (CH() && String(u.chat.id) === CH()) await checkChannelPermissions({ warn: true }); } catch (e) {}
      return next();
    });
  }
  async function start() {
    setTimeout(() => checkChannelPermissions({ warn: true }).catch(e => console.error('checkChannelPermissions', e.message)), 10000);   // bot ishga tushganda
    try {                                                                 // oldin yetib bormagan (pending) qatorlarni tiklash
      const base = String(getDB() || ''), r = await fetch(`${base}/archivePending.json?shallow=true${AUTHQ2}`); const j = await r.json();
      if (j && typeof j === 'object' && !j.error) Object.keys(j).forEach(u => schedule(u));
    } catch (e) {}
    const d = await db('GET', 'meta/lastBackupDay').catch(() => null);
    lastDay = typeof d === 'string' ? d : (CH() ? '' : dayTk());          // birinchi marta: darhol boshlang'ich zaxira olinadi
    setInterval(() => backupTick().catch(() => {}), 30000); setTimeout(() => backupTick().catch(() => {}), 20000);
  }

  return { intercept, routes, start, log, checkChannelPermissions, runBackup, sendUserArchive, buildFile, sendDoc, setHooks: h => { hooks = h || {}; } };
};
