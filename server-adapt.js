/* ===== 🧠 ADAPTIV AI: RAQAMLI XARAKTER PASPORTI · TAXMIN · QALB PASPORTI · TELEFON · HAFTALIK HISOBOT — server moduli =====
   Firebase (hammasi faqat serverdan; rules.json o'zgarmaydi — bu bo'limlar mijozlarga yopiq):
     userDNA/{uid}               = { s:{ROMANTIC,FASHIONISTA,COMPETITOR}, type, shop:{views,dwell,wish,orders,cat,color,size}, m:{milestones}, upd }
     private/{uid}               = { phone, phoneAt, phoneRewarded, ... }      (⚠️ telefon users/ ga YOZILMAYDI: users/ hamma uchun ochiq o'qiladi!)
     users/{uid}.hasPhone, .vip  = faqat belgilar (telefon raqamining o'zi emas)
     shopStats/days/{YYYY-MM-DD}/{pid} = kunlik ko'rishlar soni
     meta/lastWeeklyDue, meta/dnaSnap  = haftalik hisobot holati
   Muhit: ADMIN_ID=8613725938 · APP_URL · ixtiyoriy: ANTHROPIC_API_KEY (+ REPORT_MODEL) — haftalik tavsiyani AI yozishi uchun */
module.exports = function mountAdapt(ctx) {
  const { app, express, db, dbq, bot, Markup, esc, market, archive } = ctx;
  const OWNER = String(ctx.ADMIN_ID || process.env.ADMIN_ID || '8613725938');
  const APP_URL = String(ctx.APP_URL || process.env.APP_URL || '').replace(/\/$/, '');
  const TZ = 5 * 3600e3, DAY = 864e5;
  const TYPES = ['ROMANTIC', 'FASHIONISTA', 'COMPETITOR'];
  const LABEL = { ROMANTIC: 'Sirdosh (hissiy)', FASHIONISTA: 'Moda ishqibozi', COMPETITOR: 'G‘olib (reyting sevuvchi)' };
  const SHORT = { ROMANTIC: 'Sirdoshlar', FASHIONISTA: 'Xaridorlar (moda)', COMPETITOR: 'O‘yinchilar' };
  const ymd = off => new Date(Date.now() + TZ + (off || 0) * DAY).toISOString().slice(0, 10);
  const cleanId = v => String(v || '').replace(/[^\w-]/g, '').slice(0, 60);
  const pad = n => String(n).padStart(2, '0');
  const REGIONS = { 'tashkent-city': 'Toshkent shahri', tashkent: 'Toshkent viloyati', andijan: 'Andijon', bukhara: 'Buxoro', fergana: "Farg'ona", jizzakh: 'Jizzax', khorezm: 'Xorazm', namangan: 'Namangan', navoi: 'Navoiy', kashkadarya: 'Qashqadaryo', karakalpakstan: "Qoraqalpog'iston", samarkand: 'Samarqand', syrdarya: 'Sirdaryo', surkhandarya: 'Surxondaryo' };
  const locks = new Map();
  const withLock = (k, fn) => { const prev = locks.get(k) || Promise.resolve(); const run = prev.then(fn, fn); const tail = run.catch(() => {}); locks.set(k, tail); tail.then(() => { if (locks.get(k) === tail) locks.delete(k); }); return run; };
  const okObj = o => (o && typeof o === 'object' && !o.error ? o : null);

  /* ===================== 1. userDNA: xarakter tipini harakatlardan aniqlash ===================== */
  const blank = () => ({ s: { ROMANTIC: 0, FASHIONISTA: 0, COMPETITOR: 0 }, type: '', shop: { views: 0, dwell: 0, wish: 0, orders: 0, cat: {}, color: {}, size: {} }, m: {}, upd: 0 });
  async function getDNA(uid) { const d = okObj(await db('GET', 'userDNA/' + uid)) || {}; const b = blank(); return { ...b, ...d, s: { ...b.s, ...(d.s || {}) }, shop: { ...b.shop, ...(d.shop || {}), cat: (d.shop && d.shop.cat) || {}, color: (d.shop && d.shop.color) || {}, size: (d.shop && d.shop.size) || {} }, m: d.m || {} }; }
  const decide = d => { const t = TYPES.reduce((a, k) => a + (d.s[k] || 0), 0); if (t < 5) return ''; let best = d.type || '', bv = d.type ? d.s[d.type] : -1; TYPES.forEach(k => { if (d.s[k] > bv) { best = k; bv = d.s[k]; } }); return best; };
  const bump = (uid, fn) => withLock('dna' + uid, async () => { const d = await getDNA(uid); fn(d); d.type = decide(d); d.upd = Date.now(); await db('PUT', 'userDNA/' + uid, d); return d; });
  const inc = (o, k, n) => { if (k) o[k] = (o[k] || 0) + (n || 1); };
  const W = { MAKTUB: ['ROMANTIC', 3], CHAT: ['ROMANTIC', 2], SANDIQ: ['ROMANTIC', 3], KAPSULA: ['ROMANTIC', 2], REAKSIYA: ['ROMANTIC', 1], LAYK: ['ROMANTIC', 1], MEHMON: ['ROMANTIC', 1], "O'YIN": ['COMPETITOR', 3], YUTUQ: ['COMPETITOR', 2] };

  let prodCache = { t: 0, v: {} };
  async function products() { if (Date.now() - prodCache.t < 60000) return prodCache.v; const v = okObj(await db('GET', 'shop/products')) || {}; prodCache = { t: Date.now(), v }; return v; }
  let statLock = Promise.resolve();
  const incStat = pid => { statLock = statLock.then(async () => { const k = `shopStats/days/${ymd()}/${pid}`; const n = Number(await db('GET', k)) || 0; await db('PUT', k, n + 1); }).catch(() => {}); };

  const hooks = {
    onLog(uid, cat, who, detail) {                                        // archive.log dan: chat, maktub, o'yin, yutuq...
      const w = W[cat]; if (!w || !/^\d{3,15}$/.test(String(uid))) return;
      const incoming = String(detail || '').startsWith('⬅️'); if (incoming && w[0] === 'COMPETITOR') return;
      bump(uid, d => inc(d.s, w[0], incoming ? Math.min(1, w[1]) : w[1])).catch(() => {});
    },
    onRoute(uid, p, body, resp) {                                         // buyurtma: o'lcham va rang — eng kuchli signal
      if (p !== 'shop/order') return;
      products().then(P => { const pr = P[cleanId(body.pid)] || {}; return bump(uid, d => { d.shop.orders++; inc(d.s, 'FASHIONISTA', 6); inc(d.shop.size, body.size, 3); inc(d.shop.color, body.color, 3); inc(d.shop.cat, pr.cat, 2); }); }).catch(() => {});
    },
    onClient(uid, b) {                                                    // ilovadan: ko'rish, tanlash, ikkilanish, sevimli
      const k = b && b.kind; if (!k || !/^\d{3,15}$/.test(String(uid))) return;
      if (k === 'rank_view') return void bump(uid, d => inc(d.s, 'COMPETITOR', 1)).catch(() => {});
      const pid = cleanId(b.pid); if (!pid) return;
      products().then(P => {
        const pr = P[pid] || {};
        if (k === 'shop_view') { incStat(pid); return bump(uid, d => { d.shop.views++; inc(d.s, 'FASHIONISTA', 1); inc(d.shop.cat, pr.cat); }); }
        if (k === 'shop_pick') return bump(uid, d => { inc(d.s, 'FASHIONISTA', 2); inc(d.shop.size, String(b.size || '').slice(0, 8)); inc(d.shop.color, String(b.color || '').slice(0, 30)); });
        if (k === 'shop_dwell' && Number(b.ms) >= 10000) return bump(uid, d => { d.shop.dwell++; inc(d.s, 'FASHIONISTA', 2); });
        if (k === 'wish' && b.on) return bump(uid, d => { d.shop.wish++; inc(d.s, 'FASHIONISTA', 3); inc(d.shop.cat, pr.cat); });
      }).catch(() => {});
    }
  };
  const top1 = (o, min) => { const e = Object.entries(o || {}).sort((a, b) => b[1] - a[1])[0]; return e && e[1] >= (min || 2) ? e[0] : ''; };

  /* ===== foydalanuvchilar keshi (reyting va foiz hisoblari uchun) ===== */
  let uCache = { t: 0, v: {} };
  const bustUsers = () => { uCache.t = 0; };
  async function usersAll() { if (Date.now() - uCache.t < 120000) return uCache.v; const v = okObj(await db('GET', 'users')) || {}; uCache = { t: Date.now(), v }; return v; }
  const effStreak = u => (u && u.lastLit && (u.lastLit === ymd() || u.lastLit === ymd(-1)) ? (u.streak || 0) : 0);
  async function topPower() { try { const r = await dbq('users', 'orderBy="power"&limitToLast=1'); const e = Object.entries(r || {})[0]; return e ? { id: e[0], name: e[1].name || '', power: e[1].power || 0 } : null; } catch (e) { return null; } }

  /* ===================== 1b. Oldindan taxmin: shaxsiy stilist ===================== */
  async function suggestion(d) {
    if (d.shop.views < 3) return null;
    const size = top1(d.shop.size), cat = top1(d.shop.cat), color = top1(d.shop.color);
    const P = await products(), sel = market ? await market.activeSellers() : {};
    const fresh = Object.entries(P).map(([id, p]) => ({ id, ...p })).filter(p => p.name && (!p.sellerId || p.sellerId === 'main' || sel[p.sellerId]) && Date.now() - (p.createdAt || 0) < 21 * DAY)
      .map(p => ({ p, sc: (size && (p.sizes || []).includes(size) ? 3 : 0) + (cat && p.cat === cat ? 2 : 0) + (color && (p.colors || []).some(c => c.n === color) ? 1 : 0) }))
      .filter(x => x.sc >= 3).sort((a, b) => b.sc - a.sc || (b.p.createdAt || 0) - (a.p.createdAt || 0));
    return fresh[0] ? { pid: fresh[0].p.id, name: fresh[0].p.name, size, cat, color } : null;
  }

  /* ===================== 2. Qalb Pasporti (haqiqiy ma'lumotlar asosida) ===================== */
  async function passportData(uid) {
    const [d, all] = await Promise.all([getDNA(uid), usersAll()]);
    const me = all[uid] || {}, N = Math.max(1, Object.keys(all).length), streak = effStreak(me);
    const invited = Object.values(all).filter(u => u && u.invitedBy === uid).length;
    const invCount = {}; Object.values(all).forEach(u => { if (u && u.invitedBy) invCount[u.invitedBy] = (invCount[u.invitedBy] || 0) + 1; });
    const sTop = Math.max(1, Math.ceil((Object.values(all).filter(u => effStreak(u) > streak).length + 1) / N * 100));
    const iTop = Math.max(1, Math.ceil((Object.values(invCount).filter(n => n > invited).length + 1) / N * 100));
    const typeLine = { ROMANTIC: 'Nozik qalbli, iliq so‘zli sirdosh inson', FASHIONISTA: 'Nozik didli, o‘z uslubiga ega inson', COMPETITOR: 'Irodali, g‘alabaga intiluvchi inson' }[d.type] || 'Qalb Archasining sadoqatli a’zosi';
    const lines = [typeLine];
    if (streak >= 3) lines.push(sTop <= 10 ? `🔥 Ketma-ket kirish bo‘yicha foydalanuvchilarning eng yaxshi ${sTop}% qatoridasiz` : `🔥 ${streak} kun ketma-ket kirdingiz`);
    if (invited >= 5) lines.push(iTop <= 10 ? `👥 Do‘st yig‘ish bo‘yicha eng yaxshi ${iTop}% qatoridasiz` : `👥 ${invited} ta do‘stni Archaga olib keldingiz`);
    const due = []; if (streak >= 3 && !d.m.streak3) due.push('streak3'); if (invited >= 5 && !d.m.friends5) due.push('friends5');
    return { ok: true, name: me.name || '', type: d.type, label: LABEL[d.type] || '', streak, invited, power: me.power || 0, days: Math.max(1, Math.round((Date.now() - (me.createdAt || Date.now())) / DAY)), topPct: { streak: sTop, invited: iTop }, lines, badge: (streak >= 3 && sTop <= 10) || (invited >= 5 && iTop <= 10) ? '👑' : '✨', due };
  }
  const imgs = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of imgs) if (now - v.ts > 2 * 3600e3) imgs.delete(k); }, 600e3);

  /* ===================== 3. Telefon raqami (faqat o'z raqami, ixtiyoriy, +500 ⭐ bir marta) ===================== */
  const normPhone = s => { const d = String(s || '').replace(/\D/g, ''); return d.length >= 9 && d.length <= 15 ? '+' + d : ''; };
  async function grantPhone(uid, phone, tgUser) {
    return withLock('stars' + uid, async () => {
      const pv = okObj(await db('GET', 'private/' + uid)) || {}, u = okObj(await db('GET', 'users/' + uid)) || {};
      const first = !pv.phoneRewarded;
      await db('PATCH', 'private/' + uid, { phone, phoneAt: Date.now(), phoneRewarded: true, ...(tgUser && tgUser.username ? { username: tgUser.username } : {}) });
      const upd = { hasPhone: true, vip: true }; if (first) upd.stars = (u.stars || 0) + 500;
      await db('PATCH', 'users/' + uid, upd);
      return { first, stars: upd.stars != null ? upd.stars : u.stars || 0 };
    });
  }

  /* ===================== 4. Haftalik hisobot (har yakshanba 20:00, Toshkent) ===================== */
  function lastDue() {
    const t = new Date(Date.now() + TZ);
    let due = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), 20, 0, 0) - t.getUTCDay() * DAY;
    if (due > t.getTime()) due -= 7 * DAY;
    return due - TZ;
  }
  const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  async function weeklyStats(due) {
    const from = due - 7 * DAY, fromYmd = new Date(from + TZ).toISOString().slice(0, 10);
    const [users, priv, dna, orders, P] = await Promise.all([usersAll(), db('GET', 'private'), db('GET', 'userDNA'), db('GET', 'shop/orders'), products()]);
    const S = { from, due, total: Object.keys(users).length };
    S.newUsers = Object.values(users).filter(u => u && u.createdAt >= from && u.createdAt <= due).length;
    const pv = okObj(priv) || {};
    S.phonesWeek = Object.values(pv).filter(x => x && x.phoneAt >= from && x.phoneAt <= due).length; S.phonesTotal = Object.values(pv).filter(x => x && x.phone).length;
    const cnt = { ROMANTIC: 0, FASHIONISTA: 0, COMPETITOR: 0 }; Object.values(okObj(dna) || {}).forEach(x => { if (x && cnt[x.type] != null) cnt[x.type]++; });
    const snap = okObj(await db('GET', 'meta/dnaSnap')) || null; S.types = cnt; S.typeDelta = {}; TYPES.forEach(k => { S.typeDelta[k] = snap ? cnt[k] - (snap[k] || 0) : null; });
    const views = {}; for (let i = 0; i < 7; i++) { const day = new Date(due - i * DAY + TZ).toISOString().slice(0, 10); const o = okObj(await db('GET', 'shopStats/days/' + day)) || {}; Object.entries(o).forEach(([pid, n]) => { views[pid] = (views[pid] || 0) + (Number(n) || 0); }); }
    const nameOf = pid => (P[pid] && P[pid].name) || pid;
    S.topViewed = Object.entries(views).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([pid, n]) => ({ pid, name: nameOf(pid), n }));
    const sold = {}; Object.values(okObj(orders) || {}).forEach(o => { if (o && o.ts >= from && o.ts <= due && o.status !== 'cancelled') { const x = sold[o.pid] || (sold[o.pid] = { n: 0, sum: 0 }); x.n++; x.sum += o.total || 0; } });
    S.topSold = Object.entries(sold).sort((a, b) => b[1].n - a[1].n || b[1].sum - a[1].sum).slice(0, 3).map(([pid, x]) => ({ pid, name: nameOf(pid) || (P[pid] && P[pid].name) || pid, n: x.n, sum: x.sum }));
    S.orders = Object.values(sold).reduce((a, x) => a + x.n, 0); S.revenue = Object.values(sold).reduce((a, x) => a + x.sum, 0);
    const reg = {}; Object.values(users).forEach(u => { if (u && u.region && ((u.lastLit && u.lastLit >= fromYmd) || u.createdAt >= from)) reg[u.region] = (reg[u.region] || 0) + 1; });
    const tr = Object.entries(reg).sort((a, b) => b[1] - a[1])[0]; S.region = tr ? { code: tr[0], name: REGIONS[tr[0]] || tr[0], n: tr[1] } : null;
    S.snap = cnt; return S;
  }
  function ruleAdvice(S) {
    const a = []; const g = TYPES.slice().sort((x, y) => (S.typeDelta[y] || 0) - (S.typeDelta[x] || 0))[0];
    if (S.typeDelta[g] > 0) a.push(g === 'FASHIONISTA' ? 'Xaridorlar ko‘paymoqda — yangi kolleksiya va yulduz-chegirma aksiyasini e’lon qiling.' : g === 'COMPETITOR' ? 'O‘yinchilar ko‘paymoqda — haftalik reyting musobaqasi va Baraka sovg‘alarini oshiring.' : 'Sirdoshlar ko‘paymoqda — maktub va sandiq bilan bog‘liq yangi imkoniyat/tilak kampaniyasini sinab ko‘ring.');
    const nv = S.topViewed.find(v => !S.topSold.some(s => s.pid === v.pid));
    if (nv) a.push(`«${nv.name}» ko‘p ko‘rilgan, lekin sotilmagan — narx, o‘lcham mavjudligi yoki chegirmani tekshiring.`);
    if (!S.orders) a.push('Bu hafta buyurtma bo‘lmadi — do‘kon bo‘limini asosiy ekranda ko‘rsating va promokod bonusini eslatib turing.');
    if (S.newUsers && S.phonesWeek / S.newUsers < 0.15) a.push('Telefon ulashganlar ulushi past — «VIP maqom +500 ⭐» tugmasi foydasini tushuntiruvchi xabar yuboring.');
    if (S.region) a.push(`Eng faol hudud — ${S.region.name}: shu hududga maxsus aksiya/yetkazib berish imkoniyatini sinab ko‘ring.`);
    return a.length ? a.slice(0, 4).map(x => '• ' + x).join('\n') : '• Ko‘rsatkichlar barqaror — yangi mahsulot qo‘shib, kuzatuvni davom ettiring.';
  }
  async function llmAdvice(S) {
    const key = process.env.ANTHROPIC_API_KEY; if (!key) return null;
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 20000);
      const sum = { yangiFoydalanuvchi: S.newUsers, telefonHafta: S.phonesWeek, tiplar: S.types, tipOzgarishi: S.typeDelta, kopKorilgan: S.topViewed.map(x => `${x.name}(${x.n})`), kopSotilgan: S.topSold.map(x => `${x.name}(${x.n})`), buyurtma: S.orders, faolHudud: S.region && S.region.name };
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: process.env.REPORT_MODEL || 'claude-haiku-5-5', max_tokens: 500, messages: [{ role: 'user', content: 'Sen ayollar kiyimlari do‘koni bor Telegram mini-ilovasining tahlilchisisan. Quyidagi HAFTALIK UMUMIY raqamlarga qarab kelasi hafta uchun 3-4 ta aniq, amaliy tavsiyani o‘zbek tilida qisqa punktlar bilan yoz. Faqat berilgan raqamlarga tayan, o‘ylab topma.\n' + JSON.stringify(sum) }] }) });
      clearTimeout(to); const j = await r.json(); const t = j && j.content && j.content[0] && j.content[0].text; return t ? String(t).trim().slice(0, 900) : null;
    } catch (e) { return null; }
  }
  const dl = n => (n == null ? '' : n > 0 ? ` (+${n})` : n < 0 ? ` (${n})` : ' (±0)');
  async function buildReport(due) {
    const S = await weeklyStats(due), ai = await llmAdvice(S), fd = t => new Date(t + TZ).toISOString().slice(5, 10).replace('-', '.');
    const lines = [`📊 <b>HAFTALIK HISOBOT</b>`, `🗓 ${fd(S.from)} — ${fd(S.due)} (Toshkent vaqti)`, '',
      `👥 <b>Foydalanuvchilar:</b> jami ${S.total}`, `   🆕 Bu hafta qo‘shilgan: <b>${S.newUsers}</b>`, `   📱 Telefon ulashganlar: <b>${S.phonesWeek}</b> (jami ${S.phonesTotal})`, '',
      `🧬 <b>Xarakter tiplari</b> (hozir${S.typeDelta.ROMANTIC == null ? '' : ' · o‘tgan hisobotga nisbatan'}):`, ...TYPES.map(k => `   ${k === 'FASHIONISTA' ? '🛍' : k === 'COMPETITOR' ? '🏆' : '💌'} ${SHORT[k]}: <b>${S.types[k]}</b>${dl(S.typeDelta[k])}`), '',
      `👗 <b>Eng ko‘p ko‘rilgan Top-3:</b>`, ...(S.topViewed.length ? S.topViewed.map((x, i) => `   ${i + 1}. ${esc(x.name)} — ${x.n} marta`) : ['   (ma’lumot yo‘q)']), '',
      `💰 <b>Eng ko‘p sotilgan Top-3:</b>`, ...(S.topSold.length ? S.topSold.map((x, i) => `   ${i + 1}. ${esc(x.name)} — ${x.n} dona · ${fmt(x.sum)} so‘m`) : ['   (bu hafta sotuv bo‘lmadi)']),
      `   Jami: ${S.orders} buyurtma · ${fmt(S.revenue)} so‘m`, '',
      `📍 <b>Eng faol hudud:</b> ${S.region ? `${esc(S.region.name)} (${S.region.n} faol)` : 'hududlar hali tanlanmagan'}`, '',
      `🤖 <b>Kelasi hafta uchun tavsiya</b> ${ai ? '(AI)' : '(qoidalar asosida)'}:`, esc(ai || ruleAdvice(S)), '', '<i>Kinoteatr bo‘limi ilovada yo‘qligi uchun hisobotga kiritilmadi.</i>'];
    return { text: lines.join('\n'), snap: S.snap };
  }
  async function sendWeekly(due, manual) {
    const r = await buildReport(due);
    await bot.telegram.sendMessage(OWNER, r.text.slice(0, 4000), { parse_mode: 'HTML', disable_web_page_preview: true });
    await db('PUT', 'meta/dnaSnap', r.snap); if (!manual) await db('PUT', 'meta/lastWeeklyDue', due);
    return { ok: true };
  }
  let lastWeekly = null, sending = false;
  async function weeklyTick() {
    if (lastWeekly === null || sending) return;
    const due = lastDue(); if (lastWeekly >= due || Date.now() < due) return;
    sending = true; try { await sendWeekly(due, false); lastWeekly = due; } catch (e) { console.error('weekly', e.message); } finally { sending = false; }
  }

  /* ===================== Marshrutlar ===================== */
  function routes(R) {
    const { needAuth, wrap, uidOf, limited } = R;
    const ownerOnly = (req, res, next) => (uidOf(req) === OWNER ? next() : res.status(403).json({ ok: false, error: 'Faqat Ega uchun' }));
    app.get('/api/adapt/me', needAuth, wrap(async (req, res) => {
      const d = await getDNA(req.uid), [sg, tp] = await Promise.all([suggestion(d), topPower()]);
      res.json({ ok: true, type: d.type, label: LABEL[d.type] || '', scores: d.s, prefs: { cat: top1(d.shop.cat), color: top1(d.shop.color), size: top1(d.shop.size) }, suggestion: sg, top: tp ? { name: tp.name, power: tp.power, mine: tp.id === req.uid } : null });
    }));
    app.get('/api/adapt/passport', needAuth, wrap(async (req, res) => { res.json(await passportData(req.uid)); }));
    app.post('/api/adapt/passport/done', needAuth, wrap(async (req, res) => { const m = String(req.body.m || ''); if (!['streak3', 'friends5'].includes(m)) return res.json({ ok: false }); await bump(req.uid, d => { d.m[m] = Date.now(); }); res.json({ ok: true }); }));
    app.post('/api/adapt/passport/img', needAuth, express.raw({ type: 'application/octet-stream', limit: '4mb' }), wrap(async (req, res) => {
      if (!Buffer.isBuffer(req.body) || req.body.length < 1000) return res.json({ ok: false, error: 'Rasm bo‘sh' });
      if (limited && limited('ppi' + req.uid, 10, 3600e3)) return res.json({ ok: false, error: 'Birozdan keyin urinib ko‘ring' });
      if (imgs.size > 150) imgs.delete(imgs.keys().next().value);
      const token = require('crypto').randomBytes(16).toString('hex'); imgs.set(token, { buf: req.body, ts: Date.now() });
      res.json({ ok: true, url: `${APP_URL}/pp/${token}.jpg` });
    }));
    app.get('/pp/:t.jpg', (req, res) => { const x = imgs.get(String(req.params.t).replace(/[^a-f0-9]/g, '')); if (!x) return res.status(404).end(); res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=7200' }); res.send(x.buf); });

    app.post('/api/phone/start', needAuth, wrap(async (req, res) => {
      if (limited && limited('ph' + req.uid, 4, 3600e3)) return res.json({ ok: false, error: 'Birozdan keyin urinib ko‘ring' });
      const pv = okObj(await db('GET', 'private/' + req.uid)) || {}; if (pv.phoneRewarded) return res.json({ ok: false, error: 'Siz allaqachon VIP maqomga ega bo‘lgansiz ✅' });
      await bot.telegram.sendMessage(req.uid, '📱 <b>VIP maqom va +500 ⭐ Oltin Yulduz</b>\n\nPastdagi tugma orqali telefon raqamingizni ulashing. Bu <b>ixtiyoriy</b>: raqam faqat Ega ko‘ra oladigan yopiq bazada saqlanadi, boshqa foydalanuvchilarga va uchinchi shaxslarga berilmaydi. Bonus bir marta beriladi.', { parse_mode: 'HTML', ...Markup.keyboard([[Markup.button.contactRequest('📱 Raqamimni ulashish')]]).oneTime().resize() });
      res.json({ ok: true });
    }));
    bot.on('contact', async (c, next) => {                                // Telegram rasmiy "kontakt ulashish" tugmasi
      try {
        const m = c.message, ct = m && m.contact; if (!ct) return next();
        if (!m.from || ct.user_id !== m.from.id) return c.reply('Iltimos, faqat o‘zingizning raqamingizni ulashing (pastdagi tugma orqali).');   // boshqaning raqami qabul qilinmaydi
        const phone = normPhone(ct.phone_number); if (!phone) return c.reply('Raqam noto‘g‘ri ko‘rinadi. Qayta urinib ko‘ring.');
        const uid = String(m.from.id), u = okObj(await db('GET', 'users/' + uid));
        if (!u) return c.reply('Avval ilovani bir marta oching, keyin raqamni ulashing 👇', { ...Markup.removeKeyboard() });
        const r = await grantPhone(uid, phone, m.from);
        if (archive && archive.log) archive.log(uid, 'PROFIL', 'Telefon', `telefon raqamini ulashdi :: ${phone} :: ${r.first ? 'VIP maqom + 500 ⭐ berildi' : 'raqam yangilandi'}`);
        await c.reply(r.first ? '✅ Rahmat! VIP maqomingiz faol, hisobingizga <b>+500 ⭐ Oltin Yulduz</b> qo‘shildi 👑' : '✅ Raqamingiz yangilandi.', { parse_mode: 'HTML', ...Markup.removeKeyboard() });
      } catch (e) { console.error('contact', e.message); }
    });
    app.get('/api/phone/export', ownerOnly, wrap(async (req, res) => {    // Ega uchun CSV (Excel ochadi)
      const [priv, users, dna] = await Promise.all([db('GET', 'private'), usersAll(), db('GET', 'userDNA')]);
      const q = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`, rows = [['ID', 'Ism', 'Username', 'Telefon', 'Sana', 'Xarakter', 'Hudud'].join(',')];
      Object.entries(okObj(priv) || {}).forEach(([id, x]) => { if (x && x.phone) rows.push([id, (users[id] || {}).name, x.username ? '@' + x.username : '', x.phone, new Date(x.phoneAt + TZ).toISOString().slice(0, 16).replace('T', ' '), ((okObj(dna) || {})[id] || {}).type || '', REGIONS[(users[id] || {}).region] || ''].map(q).join(',')); });
      if (rows.length < 2) return res.json({ ok: false, error: 'Hali telefon raqami yig‘ilmagan' });
      const buf = Buffer.from('\ufeff' + rows.join('\r\n'), 'utf8');
      if (archive && archive.sendDoc) await archive.sendDoc(OWNER, buf, `telefonlar_${ymd()}.csv`, `📱 Telefon raqamlar · ${rows.length - 1} ta`);
      res.json({ ok: true, count: rows.length - 1 });
    }));
    app.post('/api/adapt/weekly-now', ownerOnly, wrap(async (req, res) => { res.json(await sendWeekly(lastDue(), true)); }));
  }
  async function start() {
    const v = await db('GET', 'meta/lastWeeklyDue').catch(() => null); lastWeekly = typeof v === 'number' ? v : lastDue();   // birinchi ishga tushishda o'tmishga hisobot yubormaydi
    if (typeof v !== 'number') await db('PUT', 'meta/lastWeeklyDue', lastWeekly).catch(() => {});
    setInterval(() => weeklyTick().catch(() => {}), 60000); setTimeout(() => weeklyTick().catch(() => {}), 25000);
  }
  return { hooks, routes, start, getDNA, passportData, buildReport, lastDue, weeklyTick, _normPhone: normPhone, _bustUsers: bustUsers };
};
