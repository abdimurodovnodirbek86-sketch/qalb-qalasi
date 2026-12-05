const express = require('express');
const crypto = require('crypto');
const path = require('path');
const sharp = require('sharp');
const { Telegraf, Markup } = require('telegraf');

const TOKEN = process.env.BOT_TOKEN;
const APP_URL = (process.env.APP_URL || '').replace(/\/$/, '');
let DB = (process.env.DATABASE_URL || '').trim().replace(/\/+$/, '');
if (DB && !/^https?:\/\//i.test(DB)) DB = 'https://' + DB;
const PORT = process.env.PORT || 3000;
if (!TOKEN) { console.error("BOT_TOKEN yo'q!"); process.exit(1); }

const bot = new Telegraf(TOKEN);
let BOT_USER = '';

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function db(method, p, body) {
  const r = await fetch(`${DB}/${p}.json`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return r.json();
}

function checkInit(initData) {
  try {
    const p = new URLSearchParams(initData);
    const hash = p.get('hash');
    p.delete('hash');
    const str = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
    const key = crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest();
    const h = crypto.createHmac('sha256', key).update(str).digest('hex');
    if (h !== hash) return null;
    return JSON.parse(p.get('user'));
  } catch (e) { return null; }
}

const openBtn = (text, query) => Markup.inlineKeyboard([Markup.button.webApp(text, APP_URL + (query || ''))]);

/* ---------- BOT ---------- */
bot.start(async ctx => {
  const pl = ctx.startPayload || '';
  let q = '';
  let text = "🏰 <b>Qalb Qal'asi</b>ga xush kelibsiz!\n\nO'z qal'angizni quring, do'stlaringiz sizni qanchalik taniydi — bilib oling. Har bir do'st o'z ballariga qarab qal'aning 4 qavatidan biriga joylashadi ✨";
  if (pl.startsWith('ref_')) {
    q = '?ref=' + pl.slice(4);
    text = "💫 Do'stingiz sizni o'z qal'asiga taklif qildi!\n\nQal'aga kirib, uni qanchalik taniysiz — sinab ko'ring 👇";
  } else if (pl.startsWith('u_')) {
    const rest = pl.slice(2), cut = rest.indexOf('_');
    const owner = rest.slice(0, cut), letter = rest.slice(cut + 1);
    q = `?ref=${owner}&unlock=${letter}`;
    text = "💌 Do'stingiz sizni qal'asiga taklif qildi. Kirib ko'ring 👇";
  }
  await ctx.reply(text, { parse_mode: 'HTML', ...openBtn("🏰 Qal'amga kirish", q) });
});

bot.help(ctx => ctx.reply("🏰 Qalb Qal'asi\n\n/start — ilovani ochish\n/qala — guruhda viktorina\n/archa — guruhda Archa viktorinasi"));

const QUIZ = [
  ["Qaysi fasl odatda eng uzun tunga ega?", ["Qish", "Yoz", "Bahor", "Kuz"], 0],
  ["Dunyodagi eng katta okean qaysi?", ["Atlantika", "Tinch", "Hind", "Shimoliy Muz"], 1],
  ["Navoiy qaysi asrda yashagan?", ["XII", "XIII", "XV", "XVIII"], 2],
  ["Samarqand qaysi mashhur maydon bilan mashhur?", ["Registon", "Minor", "Ichan qala", "Gur Amir"], 0],
  ["Quyosh tizimidagi eng katta sayyora?", ["Saturn", "Yupiter", "Mars", "Neptun"], 1],
  ["1 soatda necha daqiqa bor?", ["30", "45", "60", "100"], 2],
  ["Qaysi hayvon 'cho'l kemasi' deyiladi?", ["Ot", "Tuya", "Eshak", "Fil"], 1],
  ["Eng yengil gaz qaysi?", ["Kislorod", "Azot", "Vodorod", "Geliy"], 2],
  ["O'zbekiston poytaxti?", ["Toshkent", "Buxoro", "Xiva", "Nukus"], 0],
  ["Oyda havo bormi?", ["Ha, juda ko'p", "Deyarli yo'q", "Faqat kechasi", "Faqat kunduzi"], 1]
];

bot.command('qala', async ctx => {
  if (ctx.chat.type === 'private') {
    return ctx.reply("Bu buyruq guruhlarda ishlaydi. Meni guruhga qo'shing va /qala yozing 🏰");
  }
  const [q, opts, ans] = QUIZ[Math.floor(Math.random() * QUIZ.length)];
  try {
    await ctx.replyWithQuiz(`🏰 Qal'a viktorinasi\n\n${q}`, opts, { correct_option_id: ans, is_anonymous: false });
    if (BOT_USER) await ctx.reply("O'z qal'angizni ham quring 👇", Markup.inlineKeyboard([Markup.button.url("🏰 Qal'amni qurish", `https://t.me/${BOT_USER}?start=ref_0`)]));
  } catch (e) { console.error(e.message); }
});

/* ---------- WEB ---------- */
const app = express();
app.use(express.json());
app.use(bot.webhookCallback('/tg'));

const file = n => (req, res) => res.sendFile(path.join(__dirname, n));
app.get('/', file('index.html'));
app.get('/style.css', file('style.css'));
app.get('/app.js', file('app.js'));
app.get('/config.json', (req, res) => res.json({ bot: BOT_USER, db: DB }));

app.post('/api/notify', async (req, res) => {
  try {
    const { initData, ownerId, type, score } = req.body || {};
    const user = checkInit(initData);
    if (!user || !ownerId || String(ownerId) === String(user.id)) return res.json({ ok: false });
    const name = esc([user.first_name, user.last_name].filter(Boolean).join(' '));
    let text;
    if (type === 'test') text = `🏰 <b>${name}</b> qal'angizdagi testni yechdi!\nNatija: <b>${Number(score) || 0}%</b> ✨`;
    else if (type === 'letter') text = `💌 Sizga yangi <b>Qalb Maktubi</b> keldi! Ilovada o'qing.`;
    else if (type === 'light') text = `✨ <b>${name}</b> qal'angizga Nur yoqdi!`;
    else if (type === 'fx') text = `${({ fireworks: '🎆', snow: '❄️', hearts: '❤️' })[(req.body || {}).fx] || '🎉'} <b>${name}</b> sizning archangizga effekt yubordi!`;
    else if (type === 'unlock') text = `🔓 <b>3 do'stingiz</b> havolangiz orqali kirdi: anonim maktub muallifi ochildi! Maktublar bo'limiga kiring.`;
    else return res.json({ ok: false });
    await bot.telegram.sendMessage(ownerId, text, { parse_mode: 'HTML', ...openBtn("🏰 Qal'amni ochish") });
    res.json({ ok: true });
  } catch (e) { res.json({ ok: false }); }
});

app.get('/story/:id.png', async (req, res) => {
  try {
    const id = req.params.id.replace(/[^\w-]/g, '');
    const u = (await db('GET', 'users/' + id)) || {};
    const name = esc((u.name || "Do'stim").slice(0, 24));
    let stars = '';
    for (let i = 0; i < 130; i++) {
      stars += `<circle cx="${Math.random() * 1080 | 0}" cy="${Math.random() * 1300 | 0}" r="${(Math.random() * 2.4 + 0.6).toFixed(1)}" fill="#fff" opacity="${(Math.random() * 0.7 + 0.3).toFixed(2)}"/>`;
    }
    const TR = [[560, 880, 230], [760, 1100, 330], [960, 1320, 430], [1160, 1540, 520]];
    const cl = ['#ff4d6d', '#ffd36b', '#4dd2ff', '#b57bff', '#5dffa0'];
    let castle = '';
    for (let i = 3; i >= 0; i--) {
      const [a, b, w] = TR[i];
      let d = `M540 ${a} L${540 + w} ${b}`;
      for (let k = 1; k <= 4; k++) d += ` Q${540 + w - (w / 2) * (k - 0.5)} ${b + 60} ${540 + w - (w / 2) * k} ${b}`;
      castle += `<path d="${d} Z" fill="#1b8a4c" stroke="#0b3d24" stroke-width="6"/>`;
      for (let j = 0; j < 9; j++) {
        const u = j / 8;
        castle += `<circle cx="${(540 - w * 0.5 + u * w).toFixed(0)}" cy="${(b - 90 + Math.sin(u * Math.PI) * 50).toFixed(0)}" r="11" fill="${cl[(i + j) % 5]}"/>`;
      }
    }
    let sp = '';
    for (let i = 0; i < 10; i++) { const an = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 36 : 80; sp += `${(540 + rr * Math.cos(an)).toFixed(0)},${(540 + rr * Math.sin(an)).toFixed(0)} `; }
    castle += `<polygon points="${sp}" fill="#ffd36b"/><rect x="400" y="1585" width="280" height="80" rx="20" fill="#b3122a" stroke="#ffd36b" stroke-width="5"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05071a"/><stop offset=".6" stop-color="#151a4a"/><stop offset="1" stop-color="#2b1b5a"/></linearGradient></defs>
<rect width="1080" height="1920" fill="url(#g)"/>${stars}
<circle cx="900" cy="200" r="70" fill="#fff6d6" opacity="0.9"/>
${castle}
<g font-family="DejaVu Sans, Arial, sans-serif" text-anchor="middle">
<text x="540" y="330" font-size="96" font-weight="700" fill="#ffd36b">Mening Archam</text>
<text x="540" y="430" font-size="60" fill="#ffffff">${name}</text>
<text x="540" y="1760" font-size="46" fill="#ffffff">Mening archamda o'z joyingni egalla!</text>
<text x="540" y="1840" font-size="40" fill="#ffd36b">Kim meni eng yaxshi biladi?</text>
</g></svg>`;
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    res.set('Content-Type', 'image/png').set('Cache-Control', 'public, max-age=300').send(png);
  } catch (e) { res.status(500).send('xato'); }
});

/* ---- Story rasmini vaqtincha saqlash (Telegram Story uchun ochiq URL) ---- */
const stories = new Map();
app.post('/api/story', express.raw({ type: 'application/octet-stream', limit: '6mb' }), (req, res) => {
  const user = checkInit(req.get('X-Init-Data') || '');
  if (!user || !Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({});
  const id = crypto.randomBytes(8).toString('hex');
  stories.set(id, req.body);
  if (stories.size > 200) stories.delete(stories.keys().next().value);
  setTimeout(() => stories.delete(id), 15 * 60 * 1000);
  res.json({ url: `${APP_URL}/s/${id}.png` });
});
app.get('/s/:id.png', (req, res) => {
  const b = stories.get(req.params.id);
  if (!b) return res.status(404).end();
  res.set('Content-Type', 'image/png').set('Cache-Control', 'public, max-age=600').send(b);
});

/* ===== ADMIN + BUG TRACKER (server) ===== */
const ADMIN_ID = String(process.env.ADMIN_ID || '').trim();
const uidOf = req => { const u = checkInit(req.get('X-Init-Data') || ''); return u ? String(u.id) : null; };
const isAdmin = req => !!ADMIN_ID && uidOf(req) === ADMIN_ID;
const adminOnly = (req, res, next) => isAdmin(req) ? next() : res.status(403).json({ error: "ruxsat yo'q" });
const cleanId = v => String(v || '').replace(/[^\w-]/g, '').slice(0, 40);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Men kimman: admin yoki bloklanganmi (+ oxirgi kirish vaqti yoziladi)
app.get('/api/me', async (req, res) => {
  const id = uidOf(req);
  if (!id) return res.json({ admin: false, banned: false });
  try { await db('PATCH', 'users/' + id, { lastSeen: Date.now() }); } catch (e) {}
  let banned = false;
  try { banned = (await db('GET', 'banned/' + id)) === true; } catch (e) {}
  res.json({ admin: id === ADMIN_ID, banned });
});

// Statistika
app.get('/api/admin/stats', adminOnly, async (req, res) => {
  try {
    const [users, visits, banned] = await Promise.all([db('GET', 'users'), db('GET', 'visits'), db('GET', 'banned')]);
    const startOfDay = Date.now() - ((Date.now() + 5 * 3600e3) % 86400e3); // Toshkent vaqti (UTC+5)
    const ids = Object.keys(users || {});
    res.json({
      users: ids.length,
      today: ids.filter(k => (users[k].lastSeen || 0) >= startOfDay).length,
      tests: Object.values(visits || {}).reduce((a, o) => a + Object.keys(o || {}).length, 0),
      banned: Object.keys(banned || {}).length
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Foydalanuvchilar ro'yxati + qidiruv
app.get('/api/admin/users', adminOnly, async (req, res) => {
  try {
    const q = String(req.query.q || '').toLowerCase().trim();
    const [users, banned] = await Promise.all([db('GET', 'users'), db('GET', 'banned')]);
    let list = Object.entries(users || {}).map(([id, u]) => ({
      id, name: u.name || '', username: u.username || '', power: u.power || 0,
      streak: u.streak || 0, lastSeen: u.lastSeen || 0, banned: !!(banned && banned[id])
    }));
    if (q) list = list.filter(u => u.id.includes(q) || u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q));
    list.sort((a, b) => (b.lastSeen - a.lastSeen) || (b.power - a.power));
    res.json({ total: list.length, list: list.slice(0, 50) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Ballni o'zgartirish
app.post('/api/admin/power', adminOnly, async (req, res) => {
  try {
    const id = cleanId(req.body.id), val = Math.round(Number(req.body.power));
    if (!id || !Number.isFinite(val)) return res.status(400).json({ error: "noto'g'ri qiymat" });
    const u = (await db('GET', 'users/' + id)) || {};
    await db('PATCH', 'users/' + id, { power: val, bonus: (u.bonus || 0) + (val - (u.power || 0)) });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Ban / Unban
app.post('/api/admin/ban', adminOnly, async (req, res) => {
  try {
    const id = cleanId(req.body.id), ban = !!req.body.ban;
    if (!id || id === ADMIN_ID) return res.status(400).json({ error: "bu akkauntni bloklab bo'lmaydi" });
    await db('PUT', 'banned/' + id, ban ? true : null);
    await db('PATCH', 'users/' + id, { banned: ban });
    if (ban) { try { await bot.telegram.sendMessage(id, "🚫 Qoidabuzarlik tufayli akkauntingiz bloklandi."); } catch (e) {} }
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Ommaviy xabar (Broadcast) — fonda yuboriladi, tugagach sizga hisobot keladi
let bcBusy = false;
app.post('/api/admin/broadcast', adminOnly, async (req, res) => {
  const text = String(req.body.text || '').trim().slice(0, 3500);
  if (!text) return res.status(400).json({ error: "xabar bo'sh" });
  if (bcBusy) return res.status(429).json({ error: "oldingi xabar hali yuborilmoqda" });
  try {
    const [users, banned] = await Promise.all([
      fetch(`${DB}/users.json?shallow=true`).then(r => r.json()),
      db('GET', 'banned')
    ]);
    const ids = Object.keys(users || {}).filter(id => /^\d+$/.test(id) && !(banned && banned[id]));
    res.json({ started: ids.length });
    bcBusy = true;
    let ok = 0, fail = 0;
    for (const id of ids) {
      try { await bot.telegram.sendMessage(id, text, { ...openBtn("🎄 Archamni ochish") }); ok++; } catch (e) { fail++; }
      await sleep(45);
    }
    bcBusy = false;
    try { await bot.telegram.sendMessage(ADMIN_ID, `📣 Broadcast tugadi\n✅ Yetkazildi: ${ok}\n❌ Yetmadi: ${fail}`); } catch (e) {}
  } catch (e) { bcBusy = false; if (!res.headersSent) res.status(500).json({ error: e.message }); }
});

// Bug tracker: xatolik va foydalanuvchi shikoyatlari -> sizning shaxsiy chatingizga
const rateMap = new Map(), seenErr = new Map();
const limited = (key, max, ms) => {
  const now = Date.now(), a = (rateMap.get(key) || []).filter(t => now - t < ms);
  if (a.length >= max) { rateMap.set(key, a); return true; }
  a.push(now); rateMap.set(key, a); return false;
};
app.post('/api/report', async (req, res) => {
  try {
    if (!ADMIN_ID) return res.json({ ok: false });
    const b = req.body || {};
    const user = checkInit(b.initData || '');
    const key = user ? String(user.id) : (req.ip || 'x');
    if (limited(key, 15, 3600e3)) return res.json({ ok: false });
    const kind = b.type === 'user' ? 'user' : 'error';
    if (kind === 'error') {
      const sig = key + '|' + String(b.msg || '').slice(0, 120), last = seenErr.get(sig);
      if (last && Date.now() - last < 300e3) return res.json({ ok: true, dup: true });
      seenErr.set(sig, Date.now());
      if (seenErr.size > 500) seenErr.delete(seenErr.keys().next().value);
    }
    const cut = (v, n) => esc(String(v == null ? '' : v).slice(0, n));
    const who = user
      ? `${cut([user.first_name, user.last_name].filter(Boolean).join(' '), 60)}${user.username ? ' @' + cut(user.username, 40) : ''} (<code>${cut(user.id, 20)}</code>)`
      : "noma'lum foydalanuvchi";
    const dev = `${cut(b.platform, 30)}${b.tgVersion ? ' · TG ' + cut(b.tgVersion, 10) : ''}`;
    const text = kind === 'user'
      ? `🐞 <b>Muammo haqida xabar</b>\n👤 ${who}\n📱 ${dev}\n📍 Ekran: ${cut(b.screen, 30)}\n\n${cut(b.msg, 1500)}`
      : `🚨 <b>Xatolik (bug)</b>\n👤 ${who}\n📱 ${dev}\n🧩 Funksiya: <code>${cut(b.fn, 60)}</code>\n📍 Ekran: ${cut(b.screen, 30)} · mavzu: ${cut(b.theme, 10)}\n❗ ${cut(b.msg, 500)}\n📄 ${cut(b.src, 100)} ${b.line ? cut(b.line, 8) + ':' + cut(b.col, 8) : ''}\n\n<pre>${cut(b.stack, 1200)}</pre>`;
    await bot.telegram.sendMessage(ADMIN_ID, text, { parse_mode: 'HTML', disable_web_page_preview: true });
    res.json({ ok: true });
  } catch (e) { res.json({ ok: false }); }
});

/* ===== VIRAL MEXANIZMLAR (server) ===== */
const todayTk = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);

// 2) Tepa o'rin uchun kurash: yangi yetakchi eski yetakchini tushirsa, bot xabar yuboradi
const dethroneSeen = new Map();
app.post('/api/top-check', async (req, res) => {
  try {
    const user = checkInit(req.get('X-Init-Data') || '');
    const tree = cleanId(req.body.tree), prev = cleanId(req.body.prev);
    if (!user || !tree || !prev) return res.json({ ok: false });
    const meId = String(user.id);
    if (prev === meId || prev === tree) return res.json({ ok: false });
    const visits = (await db('GET', 'visits/' + tree)) || {};
    const ranked = Object.entries(visits).sort((a, b) => (b[1].score || 0) - (a[1].score || 0) || (a[1].time || 0) - (b[1].time || 0));
    if (!ranked.length || ranked[0][0] !== meId) return res.json({ ok: false });   // men 1-o'rinda emasman
    const pv = visits[prev];
    if (!pv || (ranked[0][1].score || 0) <= (pv.score || 0)) return res.json({ ok: false });
    const key = tree + '|' + prev;
    if (Date.now() - (dethroneSeen.get(key) || 0) < 10 * 60e3) return res.json({ ok: false });
    dethroneSeen.set(key, Date.now());
    if (dethroneSeen.size > 500) dethroneSeen.delete(dethroneSeen.keys().next().value);
    const owner = (await db('GET', 'users/' + tree)) || {};
    const name = [user.first_name, user.last_name].filter(Boolean).join(' ') || 'Kimdir';
    await bot.telegram.sendMessage(
      prev,
      `⚠️ <b>Diqqat!</b> <b>${esc(name)}</b> sizni <b>${esc(owner.name || "do'stingiz")}</b>ning archasida 1-o'rindan tushirib yubordi!\n\nO'rningizni qaytarib olish va o'z archangizni bezash uchun kiring 👇`,
      { parse_mode: 'HTML', ...openBtn('🎄 Archaga kirish', '?ref=' + tree) }
    );
    res.json({ ok: true });
  } catch (e) { res.json({ ok: false }); }
});

// 3a) Guruhga tashlash bonusi: inline rejim orqali guruhga yuborilganini bot tasdiqlaydi
bot.on('inline_query', async ctx => {
  try {
    const uid = ctx.from.id;
    await ctx.answerInlineQuery([{
      type: 'article',
      id: `share_${uid}_${Date.now()}`,
      title: '🎄 Mening Qalb Archam',
      description: "Guruhga yuboring: do'stlaringiz o'z joyini egallasin",
      input_message_content: {
        message_text: "🎄 <b>Mening Qalb Archam</b>\n\nMening archamda o'z joyingni egalla! Kim meni eng yaxshi biladi? 👀",
        parse_mode: 'HTML'
      },
      reply_markup: { inline_keyboard: [[{ text: '🎄 Archamga kirish', url: `https://t.me/${BOT_USER}?start=ref_${uid}` }]] }
    }], { cache_time: 0, is_personal: true });
  } catch (e) {}
});
bot.on('chosen_inline_result', async ctx => {
  try {
    const r = ctx.chosenInlineResult;
    if (!String(r.result_id).startsWith('share_')) return;
    const id = String(r.from.id), u = await db('GET', 'users/' + id);
    if (!u) return;
    const today = todayTk();
    if (u.lastShareBonus === today) return;                 // kuniga 1 marta
    await db('PATCH', 'users/' + id, {
      lastShareBonus: today,
      bonus: (u.bonus || 0) + 100, power: (u.power || 0) + 100,
      stars: (u.stars || 0) + 25, goldStars: (u.goldStars || 0) + 1
    });
    await bot.telegram.sendMessage(id, "🌟 <b>Rahmat!</b> Archangizni guruhga ulashdingiz:\n+100 reyting bali va +25 ⭐ Oltin Yulduz hisobingizga qo'shildi!", { parse_mode: 'HTML', ...openBtn('🎄 Archamni ochish') });
  } catch (e) {}
});

// 3b) Guruhda /archa viktorinasi: g'olib e'lon qilinadi va viral tugma chiqadi
const archaGames = new Map(), pollToChat = new Map();
bot.command('archa', async ctx => {
  if (ctx.chat.type === 'private') return ctx.reply("Bu o'yin guruhlarda ishlaydi. Meni guruhga qo'shing va /archa deb yozing 🎄");
  const chatId = ctx.chat.id;
  if (archaGames.has(chatId)) return ctx.reply("O'yin allaqachon davom etmoqda 🎄");
  const qs = [...QUIZ].sort(() => Math.random() - 0.5).slice(0, 3);
  const g = { scores: new Map(), polls: new Map() };
  archaGames.set(chatId, g);
  await ctx.reply("🎄 <b>Archa viktorinasi</b> boshlandi!\n3 ta savol, har biriga 15 soniya. Eng ko'p to'g'ri topgan g'olib bo'ladi!", { parse_mode: 'HTML' });
  runArcha(chatId, g, qs).catch(() => archaGames.delete(chatId));   // fonda ishlaydi
});
async function runArcha(chatId, g, qs) {
  for (let i = 0; i < qs.length; i++) {
    const [q, opts, ans] = qs[i];
    const m = await bot.telegram.sendPoll(chatId, `🎄 ${i + 1}/${qs.length} · ${q}`, opts.map(o => ({ text: o })), {
      type: 'quiz', correct_option_id: ans, is_anonymous: false, open_period: 15
    });
    g.polls.set(m.poll.id, ans); pollToChat.set(m.poll.id, chatId);
    await sleep(16500);
  }
  const list = [...g.scores.values()].sort((a, b) => b.n - a.n);
  let text;
  if (!list.length || list[0].n === 0) text = "🎄 Viktorina tugadi. Bu safar hech kim to'g'ri topa olmadi!";
  else {
    const medals = ['🥇', '🥈', '🥉'];
    text = `🏆 <b>Archa viktorinasi g'olibi:</b> ${esc(list[0].name)} — ${list[0].n}/${qs.length} ✅\n\n` +
      list.filter(p => p.n > 0).slice(0, 3).map((p, i) => `${medals[i]} ${esc(p.name)} — ${p.n}/${qs.length}`).join('\n');
  }
  await bot.telegram.sendMessage(chatId, text, {
    parse_mode: 'HTML',
    ...Markup.inlineKeyboard([Markup.button.url("🎄 O'z shaxsiy archangni yarat va do'stlaring senga nima deb yozishini bilib ol!", `https://t.me/${BOT_USER}?start=new`)])
  });
  for (const pid of g.polls.keys()) pollToChat.delete(pid);
  archaGames.delete(chatId);
}
bot.on('poll_answer', ctx => {
  try {
    const a = ctx.pollAnswer, chatId = pollToChat.get(a.poll_id), g = chatId && archaGames.get(chatId);
    if (!g) return;
    const key = String(a.user.id);
    const p = g.scores.get(key) || { n: 0, name: [a.user.first_name, a.user.last_name].filter(Boolean).join(' ') || 'Ishtirokchi' };
    if (a.option_ids && a.option_ids[0] === g.polls.get(a.poll_id)) p.n++;
    g.scores.set(key, p);
  } catch (e) {}
});

/* ===== UXLAB QOLMASLIK (keep-alive) ===== */
app.get('/health', (req, res) => res.send('ok'));
if (APP_URL) setInterval(() => { fetch(APP_URL + '/health').catch(() => {}); }, 9 * 60 * 1000);

app.listen(PORT, async () => {
  try {
    const me = await bot.telegram.getMe();
    BOT_USER = me.username;
    if (APP_URL) await bot.telegram.setWebhook(APP_URL + '/tg');
    console.log('Bot ishga tushdi: @' + BOT_USER);
  } catch (e) { console.error('Bot xatosi:', e.message); }
});
