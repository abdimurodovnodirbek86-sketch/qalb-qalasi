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
bot.catch((err, ctx) => { console.error('🛡 Bot xatosi tutib qolindi (server ishlashda davom etadi):', err && err.message, '| update:', ctx && ctx.updateType); });  // Telegraf standart holatda bu xatoni qayta tashlab, butun serverni qulatadi
let BOT_USER = '';

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SECRET = process.env.FIREBASE_SECRET || '';
const AUTHQ = SECRET ? '?auth=' + encodeURIComponent(SECRET) : '';
const AUTHQ2 = SECRET ? '&auth=' + encodeURIComponent(SECRET) : '';
async function db(method, p, body) {
  const r = await fetch(`${DB}/${p}.json${AUTHQ}`, {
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
let groupApi = null;   // group-server.js o'rnatadi
const BANNER_URL = (process.env.BANNER_URL || '').trim();       // banner rasm havolasi (https://...)
const CHANNEL_URL = (process.env.CHANNEL_URL || '').trim();     // rasmiy kanal havolasi (https://t.me/kanal_nomi)
const BTN_RANK = '🏆 Reyting va Baraka';
const SHARE_MSG = "🎄 Qalb Archasi — sirli maktublar, kunlik yulduzli sovg'alar va chegirmali Modalar Do'koni! Kiring 👇";
const MAIN_CAPTION =
  "🎄 <b>Qalb Archasi</b>\n\n" +
  "💌 <b>Qalb Archasi</b> — sirli maktublar: do'stlaringiz sizni qanchalik taniydi?\n" +
  "🎁 <b>Kunlik Baraka Qutisi</b> — har kuni Oltin Yulduzlar yutib oling ⭐\n" +
  "👗 <b>Modalar Do'koni</b> — ayollar kiyimlari, yulduzlar evaziga chegirmalar ✨\n\n" +
  "Boshlash uchun pastdagi tugmani bosing 👇";

bot.start(async ctx => {
  const pl = ctx.startPayload || '';
  let q = '', text = '', mainBtn = '🎄 Archamni Ochish';
  const friend = () => { mainBtn = '🎄 Do‘stimning Archasiga Kirish'; };
  // --- eski mantiq o'zgarmagan: har bir payload o'z query'sini (?ref=, ?match= ...) beradi ---
  if (pl.startsWith('ref_')) {
    q = '?ref=' + pl.slice(4); friend();
    text = "💫 <b>Do'stingiz sizni o'z Archasiga taklif qildi!</b>\n\nArchasiga kirib, uni qanchalik taniysiz — sinab ko'ring 👇";
  } else if (pl.startsWith('match_')) {
    q = '?match=' + pl.slice(6).replace(/[^A-Za-z0-9]/g, '');
    text = "💞 Juftingiz sizni <b>moslik testiga</b> taklif qildi! Ochib, javob bering 👇";
  } else if (pl.startsWith('mys_')) {
    q = '?mys=' + pl.slice(4).replace(/[^A-Za-z0-9]/g, '');
    text = "🎭 Do'stingiz sizni <b>Sirli Mehmon</b> o'yiniga chaqirmoqda! 👇";
  } else if (pl.startsWith('race_')) {
    q = '?race=' + pl.slice(5).replace(/[^A-Za-z0-9]/g, '');
    text = "🐎 Do'stingiz sizni <b>Tulpor Poygasiga</b> chaqirmoqda! 👇";
  } else if (pl === 'grp_shop') {
    q = '?tab=shop';
    text = "🛍 <b>Do'kon</b> sizni kutmoqda! Yangi kolleksiya va chegirmalar 👇";
  } else if (/^p_[A-Za-z0-9_-]{6,40}$/.test(pl)) {
    q = '?tab=shop&pid=' + pl.slice(2);
    text = "👗 <b>Dugonangiz sizdan fikr so'rayapti!</b>\nLibosni ko'rib, sizga yarashishini ayting 👇";
  } else if (/^w_[a-f0-9]{6,16}$/.test(pl)) {
    q = '?tab=cinema&room=' + pl.slice(2);
    text = "🍿 <b>Sizni birga kino ko'rishga taklif qilishdi!</b>\nQalb Kinoteatrida bir xonada ko'rasiz 👇";
  } else if (/^mf_[A-Z0-9]{4,6}$/.test(pl)) {
    q = '?tab=mafia&room=' + pl.slice(3); text = "🎭 <b>Sizni Mafiya o‘yiniga chaqirishdi!</b>\nStol tayyor — kiring va o‘ynang 👇";
  } else if (/^k_c\d+(_\d+)?$/.test(pl)) {
    const mm = pl.match(/^k_(c\d+)(?:_(\d+))?$/);
    if (await cinema.sendCard(ctx, mm[1], mm[2])) return;
    q = '?tab=cinema&m=' + mm[1]; text = "🍿 <b>Qalb Kinoteatri</b> sizni kutmoqda 👇";
  } else if (/^dare_\d{4,15}$/.test(pl)) {
    q = '?tab=dare'; text = "🍾 <b>Jasorat yoki Haqiqat</b>ga taklif qilishdi! Qaltis savollar kutmoqda, kirib o‘ynang 👇";
  } else if (/^scan_\d{4,15}$/.test(pl)) {
    q = '?scanFrom=' + pl.slice(5); mainBtn = '🔮 Skanerni boshlash';
    text = "🔮 <b>Biometrik Qalb va Taqdir Skaneri</b>\n\nSizni o‘rtangizdagi haqiqiy rishtani aniqlashga taklif qilishdi. Boshlash uchun pastdagi tugmani bosing 👇";
  } else if (/^prank_\d{4,15}$/.test(pl)) {
    q = '?prank=' + pl.slice(6); mainBtn = '👀 Ismimni ko‘rish';
    text = "😳 <b>Voy, sening isming bu yerda turibdi...</b>\nKo‘rish uchun pastdagi tugmani bosing 👇";
    prank.notifySender(ctx, pl.slice(6));
  } else if (pl === 'grp_game') {
    text = "🎄 <b>Qalb Archasi</b>ga xush kelibsiz! Kirib, o'z archangizni va maktublaringizni ko'ring 👇";
  } else if (pl.startsWith('deal_')) {
    if (groupApi) return groupApi.claimDeal(ctx, pl.slice(5));
  } else if (pl.startsWith('u_')) {
    const rest = pl.slice(2), cut = rest.indexOf('_');
    const owner = rest.slice(0, cut), letter = rest.slice(cut + 1);
    q = `?ref=${owner}&unlock=${letter}`; friend();
    text = "💌 <b>Do'stingiz sizni Archasiga taklif qildi.</b> Kirib ko'ring 👇";
  }
  const caption = text || MAIN_CAPTION;
  const withTab = t => APP_URL + (q ? q + '&tab=' + t : '?tab=' + t);       // referalni yo'qotmaydi
  const shareLink = BOT_USER ? `https://t.me/${BOT_USER}?start=ref_${ctx.from.id}` : '';
  const kb = Markup.inlineKeyboard([
    [Markup.button.webApp(mainBtn, APP_URL + q)],
    [Markup.button.webApp('🍿 Qalb Kinoteatri', withTab('cinema'))],
    [Markup.button.webApp('👗 Modalar Do‘koni', withTab('shop')), Markup.button.webApp(BTN_RANK, withTab('rating'))],
    [
      shareLink && Markup.button.url('📤 Do‘stlarga ulashish', 'https://t.me/share/url?url=' + encodeURIComponent(shareLink) + '&text=' + encodeURIComponent(SHARE_MSG)),
      Markup.button.url('📢 Rasmiy Kanal', CHANNEL_URL || (BOT_USER ? 'https://t.me/' + BOT_USER : 'https://t.me'))
    ].filter(Boolean)
  ]);
  const extra = { parse_mode: 'HTML', ...kb };
  if (BANNER_URL) {
    try { return await ctx.replyWithPhoto(BANNER_URL, { caption, ...extra }); }
    catch (e) { console.error('banner yuborilmadi:', e.message); }               // rasm xato bo'lsa — matnli xabar
  }
  await ctx.reply(caption, extra);
});

// /shop — to'g'ridan-to'g'ri Modalar Do'koni
bot.command('shop', async ctx => {
  const txt = "👗 <b>Modalar Do'koni</b>\n\nZamonaviy ayollar kiyimlari: yangi kolleksiya, chegirmalar va ⭐ yulduzlar evaziga promokodlar. Ochish uchun tugmani bosing 👇";
  const priv = ctx.chat.type === 'private';                                       // guruhda Web App tugmasi ishlamaydi → havola
  const kb = Markup.inlineKeyboard([[priv
    ? Markup.button.webApp('🛍 Do‘konni ochish', APP_URL + '?tab=shop')
    : Markup.button.url('🛍 Do‘konni ochish', `https://t.me/${BOT_USER}?start=grp_shop`)]]);
  await ctx.reply(txt, { parse_mode: 'HTML', ...kb });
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
app.use(express.json({ limit: '10mb' }));  // 🔮 skaner kartochkasi (rasm) uchun kattalashtirildi
/* ===== Aqlli arxiv: mavjud endpointlar javobidan keyin harakatlarni arxivga yozadi (ularni o'zgartirmaydi) ===== */
const archive = require('./server-archive')({ app, db, bot, esc, getDB: () => DB, AUTHQ2, ADMIN_ID: process.env.ADMIN_ID, token: TOKEN });
app.use(archive.intercept);
app.use(bot.webhookCallback('/tg'));

const file = n => (req, res) => res.sendFile(path.join(__dirname, n));
app.get('/', file('index.html'));
app.get('/style.css', file('style.css'));
app.get('/app.js', file('app.js'));
app.get('/shop.js', file('shop.js'));
app.get('/shop.css', file('shop.css'));
app.get('/staff.js', file('staff.js'));
app.get('/staff.css', file('staff.css'));
app.get('/market.js', file('market.js'));
app.get('/market.css', file('market.css'));
app.get('/pet.js', file('pet.js'));
app.get('/pet.css', file('pet.css'));
app.get('/pet.png', file('pet.png'));
app.get('/pet3d.js', file('pet3d.js'));
app.get('/archive.js', file('archive.js'));
app.get('/archive.css', file('archive.css'));
app.get('/adapt.js', file('adapt.js'));
app.get('/adapt.css', file('adapt.css'));
app.get('/cinema.js', file('cinema.js'));
app.get('/cinema.css', file('cinema.css'));
app.get('/mafia.js', file('mafia.js'));
app.get('/mafia.css', file('mafia.css'));
app.get('/mafia-engine.js', file('mafia-engine.js'));
app.get('/prank.js', file('prank.js'));
app.get('/prank.css', file('prank.css'));
app.get('/scan.js', file('scan.js'));
app.get('/scan.css', file('scan.css'));
app.get('/scan-engine.js', file('scan-engine.js'));
app.get('/dare-engine.js', file('dare-engine.js'));
app.get('/dare.js', file('dare.js'));
app.get('/dare.css', file('dare.css'));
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
let staffGate = null;   // staff-server.js o'rnatadi: Ega + huquqli adminlar
const adminOnly = (req, res, next) => staffGate ? staffGate(req, res, next) : (isAdmin(req) ? next() : res.status(403).json({ error: "ruxsat yo'q" }));
const cleanId = v => String(v || '').replace(/[^\w-]/g, '').slice(0, 40);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Men kimman: admin yoki bloklanganmi (+ oxirgi kirish vaqti yoziladi)
app.get('/api/me', async (req, res) => {
  const id = uidOf(req);
  if (!id) return res.json({ admin: false, banned: false });
  try {
    await db('PATCH', 'users/' + id, { lastSeen: Date.now() });
    const tu = checkInit(req.get('X-Init-Data') || '');
    await db('PATCH', 'private/' + id, { username: (tu && tu.username) || '' });   // @username faqat private'da
    await db('DELETE', 'users/' + id + '/username');
  } catch (e) {}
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
    const [users, banned, priv] = await Promise.all([db('GET', 'users'), db('GET', 'banned'), db('GET', 'private')]);
    let list = Object.entries(users || {}).map(([id, u]) => ({
      id, name: u.name || '', username: ((priv || {})[id] || {}).username || u.username || '', power: u.power || 0,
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
      fetch(`${DB}/users.json?shallow=true${AUTHQ2}`).then(r => r.json()),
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
    logAct(`🏆 ${name.split(' ')[0]} ${String(owner.name || '').split(' ')[0]}ning archasida 1-o'rinni egalladi!`);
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

/* ===== RETENTION (server): muzlatish/eritish + jonli lenta ===== */
function logAct(text) { db('POST', 'activity', { text: String(text).slice(0, 120), time: Date.now() }).catch(() => {}); }

app.post('/api/freeze', async (req, res) => {
  try {
    const user = checkInit(req.get('X-Init-Data') || '');
    const tree = cleanId((req.body || {}).tree);
    if (!user || !tree || String(user.id) === tree) return res.json({ ok: false, error: "Noto'g'ri so'rov" });
    const id = String(user.id);
    const [me, owner, cur] = await Promise.all([db('GET', 'users/' + id), db('GET', 'users/' + tree), db('GET', 'frozen/' + tree)]);
    if (!owner) return res.json({ ok: false, error: 'Archa topilmadi' });
    const day = todayTk(), n = me && me.freezeDay === day ? (me.freezeN || 0) : 0;
    if (n >= 3) return res.json({ ok: false, error: 'Bugungi 3 ta limit tugadi', left: 0 });
    if (cur && cur.until > Date.now()) return res.json({ ok: false, error: 'Bu archa allaqachon muzlatilgan', left: 3 - n });
    const name = [user.first_name, user.last_name].filter(Boolean).join(' ') || 'Kimdir';
    await db('PUT', 'frozen/' + tree, { by: id, name, time: Date.now(), until: Date.now() + 3600e3 });
    await db('PATCH', 'users/' + id, { freezeDay: day, freezeN: n + 1 });
    bot.telegram.sendMessage(tree, `❄️ <b>${esc(name)}</b> sizning archangizni muzlatib qo'ydi! Eritish uchun kiring!`, { parse_mode: 'HTML', ...openBtn('🔥 Eritish uchun kirish') }).catch(() => {});
    logAct(`❄️ ${name.split(' ')[0]} ${String(owner.name || '').split(' ')[0]}ning archasini muzlatdi`);
    res.json({ ok: true, left: 2 - n });
  } catch (e) { res.json({ ok: false, error: 'Xatolik yuz berdi' }); }
});

app.post('/api/thaw', async (req, res) => {
  try {
    const user = checkInit(req.get('X-Init-Data') || '');
    if (!user) return res.json({ ok: false });
    await db('PUT', 'frozen/' + String(user.id), null);
    res.json({ ok: true });
  } catch (e) { res.json({ ok: false }); }
});

// Lentani toza tutish: har soatda 2 kundan eski yozuvlar o'chiriladi
setInterval(async () => {
  try {
    const r = await fetch(`${DB}/activity.json?orderBy=%22$key%22&limitToFirst=100${AUTHQ2}`);
    const j = await r.json();
    for (const [k, v] of Object.entries(j || {})) {
      if (v && Date.now() - (v.time || 0) > 48 * 3600e3) await db('DELETE', 'activity/' + k);
    }
  } catch (e) {}
}, 3600e3);

/* ===== SOCIAL (server): anonim chat, niqob, radar, taxmin ===== */
// Barcha chat ma'lumotlari faqat shu serverda (FIREBASE_SECRET orqali) o'qiladi/yoziladi.
const QW = [
  [[1, 1, 2], [0, 2, 1], [2, 0, 3], [1, 3, 1]], [[3, 0, 3], [0, 3, 1], [3, 1, 2], [1, 2, 0]],
  [[1, 3, 0], [2, 0, 3], [1, 2, 2], [0, 2, 1]], [[2, 1, 3], [1, 0, 2], [1, 3, 1], [2, 2, 1]],
  [[3, 1, 1], [2, 1, 2], [1, 0, 3], [2, 0, 3]], [[3, 0, 3], [0, 2, 0], [0, 3, 1], [2, 2, 2]],
  [[2, 0, 3], [0, 1, 2], [2, 3, 1], [3, 0, 2]], [[1, 2, 1], [0, 1, 0], [1, 3, 2], [1, 0, 1]],
  [[2, 0, 3], [1, 1, 0], [0, 3, 0], [1, 0, 2]], [[2, 0, 2], [1, 2, 3], [0, 1, 1], [1, 1, 3]]
];
const RADAR_MIN = 80;
function compat(a, b) {
  let s = 0, n = 0;
  for (let q = 0; q < QW.length; q++) {
    const x = QW[q][(a || [])[q]], y = QW[q][(b || [])[q]];
    if (!x || !y) continue;
    s += 1 - (Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2])) / 9;
    n++;
  }
  return n ? Math.round(s / n * 100) : 0;
}
const ALIAS_A = ['Sirli', 'Tungi', 'Oltin', 'Kumush', 'Jimjit', 'Yashirin', 'Shirin', 'Mehribon', 'Orzuvor', 'Sokin', 'Yorqin', "Mag'rur"];
const ALIAS_N = [['Yulduz', '⭐'], ['Shamol', '🌙'], ['Bulut', '☁️'], ['Olov', '🔥'], ['Gul', '🌸'], ['Dengiz', '🌊'], ['Qush', '🕊️'], ['Oy', '🌕'], ["Yomg'ir", '🌧️'], ['Sehr', '✨'], ['Tun', '🌌'], ['Chiroq', '🏮']];
const hashStr = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function aliasFor(uid, cid, avoid) {
  const h = hashStr(uid + cid);
  let n = ALIAS_N[(h >> 3) % ALIAS_N.length];
  let al = { name: `${ALIAS_A[h % ALIAS_A.length]} ${n[0]}`, emoji: n[1], hue: h % 360 };
  if (avoid && avoid.name === al.name) { n = ALIAS_N[((h >> 3) + 1) % ALIAS_N.length]; al = { name: `${ALIAS_A[h % ALIAS_A.length]} ${n[0]}`, emoji: n[1], hue: h % 360 }; }
  return al;
}
const pairKey = (a, b) => [a, b].sort().join('_');
const cleanText = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 400);
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const wrap = fn => async (req, res) => { try { await fn(req, res); } catch (e) { if (!res.headersSent) res.json({ ok: false, error: 'Xatolik yuz berdi' }); } };
const dbq = (p, qs) => fetch(`${DB}/${p}.json?${qs}${AUTHQ2}`).then(r => r.json());

async function needAuth(req, res, next) {
  try {
    if (!SECRET) return res.status(503).json({ ok: false, error: "Server sozlanmagan: Render'ga FIREBASE_SECRET qo'shing" });
    const u = checkInit(req.get('X-Init-Data') || '');
    if (!u) return res.status(401).json({ ok: false, error: 'Telegram orqali kiring' });
    req.uid = String(u.id); req.tg = u;
    if ((await db('GET', 'banned/' + req.uid)) === true) return res.status(403).json({ ok: false, error: 'Akkaunt bloklangan' });
    next();
  } catch (e) { res.status(500).json({ ok: false, error: 'Xatolik' }); }
}
async function inviteCredits(uid, p) {
  const j = await dbq('users', `orderBy=%22invitedBy%22&equalTo=%22${encodeURIComponent(uid)}%22`);
  const n = j && !j.error ? Object.keys(j).length : 0;
  return Math.max(0, n - ((p && p.invitesSpent) || 0));
}
async function loadChat(req, res) {
  const cid = cleanId((req.body && req.body.id) || req.query.id);
  const c = cid ? await db('GET', 'chats/' + cid) : null;
  if (!c || (c.a !== req.uid && c.b !== req.uid)) { res.json({ ok: false, error: 'Chat topilmadi' }); return null; }
  return { cid, c, peer: c.a === req.uid ? c.b : c.a };
}
async function peerInfo(c, uid) {
  const pid = c.a === uid ? c.b : c.a;
  if (!c.revealed && c.anon && c.anon[pid]) return { anon: true, name: c.anon[pid].name, emoji: c.anon[pid].emoji, hue: c.anon[pid].hue };
  const u = (await db('GET', 'users/' + pid)) || {};
  const o = { anon: false, name: u.name || 'Foydalanuvchi', photo: u.photo || '' };
  if (c.revealed) o.username = ((await db('GET', 'private/' + pid)) || {}).username || '';
  return o;
}
async function makeChat(kind, a, b, anonList, starter) {
  const cid = (await db('POST', 'chats', { kind, a, b, starter, createdAt: Date.now() })).name;
  const anon = {}; let prev = null;
  for (const u of anonList) { anon[u] = aliasFor(u, cid, prev); prev = anon[u]; }
  const now = Date.now();
  await Promise.all([
    db('PATCH', 'chats/' + cid, { anon }),
    db('PUT', 'pairIdx/' + pairKey(a, b), cid),
    db('PUT', `chatIdx/${a}/${cid}`, { ts: now, unread: 0 }),
    db('PUT', `chatIdx/${b}/${cid}`, { ts: now, unread: 0 })
  ]);
  return cid;
}
async function pushChat(to, text, cid, btn) {
  try { await bot.telegram.sendMessage(to, text, { parse_mode: 'HTML', ...openBtn(btn || '🎭 Chatni ochish', '?chat=' + cid) }); } catch (e) {}
}
async function blockedPair(a, b) {
  const [x, y] = await Promise.all([db('GET', `blocks/${a}/${b}`), db('GET', `blocks/${b}/${a}`)]);
  return !!(x || y);
}

/* --- profil sozlamalari va 18+ tasdiq --- */
app.get('/api/social/me', needAuth, wrap(async (req, res) => {
  const p = (await db('GET', 'private/' + req.uid)) || {};
  res.json({ ok: true, adult: p.adult === true, guessable: p.guessable !== false, credits: await inviteCredits(req.uid, p) });
}));
app.post('/api/social/adult', needAuth, wrap(async (req, res) => {
  await db('PATCH', 'private/' + req.uid, { adult: true, guessable: req.body.guessable !== false, username: req.tg.username || '' });
  res.json({ ok: true });
}));
app.post('/api/social/settings', needAuth, wrap(async (req, res) => {
  await db('PATCH', 'private/' + req.uid, { guessable: req.body.guessable !== false });
  res.json({ ok: true });
}));

/* --- anonim chat boshlash (birovning archasidan) --- */
app.post('/api/chat/start', needAuth, wrap(async (req, res) => {
  const uid = req.uid, to = cleanId(req.body.to);
  if (!to || to === uid) return res.json({ ok: false, error: "Noto'g'ri so'rov" });
  const [priv, toU, toBan] = await Promise.all([db('GET', 'private/' + uid), db('GET', 'users/' + to), db('GET', 'banned/' + to)]);
  if (!priv || priv.adult !== true) return res.json({ ok: false, error: 'adult_required' });
  if (!toU || toBan === true || (await blockedPair(uid, to))) return res.json({ ok: false, error: "Bu foydalanuvchiga yozib bo'lmaydi" });
  const ex = await db('GET', 'pairIdx/' + pairKey(uid, to));
  if (ex) {
    const c = await db('GET', 'chats/' + ex);
    if (c && !c.closed) return res.json({ ok: true, id: ex });
    return res.json({ ok: false, error: 'Chat yopilgan' });
  }
  if (limited('cstart' + uid, 15, 24 * 3600e3)) return res.json({ ok: false, error: 'Kunlik chat limiti tugadi' });
  res.json({ ok: true, id: await makeChat('tree', uid, to, [uid], uid) });   // faqat yozuvchi anonim
}));

/* --- Ruhiy Egizak Radari --- */
app.post('/api/radar', needAuth, wrap(async (req, res) => {
  const uid = req.uid;
  const priv = (await db('GET', 'private/' + uid)) || {};
  if (priv.adult !== true) return res.json({ ok: false, error: 'adult_required' });
  if (limited('radar' + uid, 6, 3600e3)) return res.json({ ok: false, error: "Soatiga 6 marta qidirish mumkin. Keyinroq urinib ko'ring" });
  const [castles, privAll, banned, pairs] = await Promise.all([db('GET', 'castles'), db('GET', 'private'), db('GET', 'banned'), db('GET', 'pairIdx')]);
  const mine = castles && castles[uid];
  if (!mine || !mine.answers) return res.json({ ok: false, error: 'Avval savollarga javob bering' });
  const scored = Object.entries(castles).filter(([id, c]) => id !== uid && c && c.answers &&
    privAll && privAll[id] && privAll[id].adult === true && !(banned && banned[id]) && !(pairs && pairs[pairKey(uid, id)]))
    .map(([id, c]) => ({ id, pct: compat(mine.answers, c.answers) })).sort((a, b) => b.pct - a.pct);
  const good = shuffle(scored.filter(s => s.pct >= RADAR_MIN));
  for (const s of good) {
    if (await blockedPair(uid, s.id)) continue;
    const cid = await makeChat('radar', uid, s.id, [uid, s.id], uid);   // ikkalasi ham anonim
    return res.json({ ok: true, found: true, id: cid, pct: s.pct });
  }
  res.json({ ok: true, found: false, best: scored[0] ? scored[0].pct : 0, pool: scored.length });
}));

/* --- chat ro'yxati, o'qish, yozish --- */
app.get('/api/chat/list', needAuth, wrap(async (req, res) => {
  const uid = req.uid, idx = (await db('GET', 'chatIdx/' + uid)) || {};
  const ids = Object.entries(idx).sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0)).slice(0, 40);
  const items = (await Promise.all(ids.map(async ([cid, ix]) => {
    const c = await db('GET', 'chats/' + cid);
    if (!c || !(c.last || c.starter === uid || c.kind === 'radar')) return null;
    return { id: cid, kind: c.kind, closed: !!c.closed, peer: await peerInfo(c, uid), unread: ix.unread || 0, last: c.last ? { t: c.last.t, mine: c.last.f === uid } : null };
  }))).filter(Boolean);
  res.json({ ok: true, chats: items, unreadTotal: items.reduce((n, c) => n + c.unread, 0) });
}));
app.get('/api/chat/unread', needAuth, wrap(async (req, res) => {
  const idx = (await db('GET', 'chatIdx/' + req.uid)) || {};
  res.json({ ok: true, unreadTotal: Object.values(idx).reduce((n, x) => n + (x.unread || 0), 0) });
}));
app.get('/api/chat/get', needAuth, wrap(async (req, res) => {
  const ch = await loadChat(req, res); if (!ch) return;
  const { cid, c, peer } = ch, uid = req.uid;
  const after = String(req.query.after || '').replace(/[^\w-]/g, '');
  const raw = await dbq('chatMsgs/' + cid, after ? `orderBy=%22$key%22&startAt=%22${after}%22&limitToFirst=100` : 'orderBy=%22$key%22&limitToLast=100');
  const msgs = Object.entries(raw && !raw.error ? raw : {}).sort((x, y) => x[0] < y[0] ? -1 : 1).map(([k, m]) => ({ k, mine: m.f === uid, t: m.t, ts: m.ts }));
  db('PATCH', `chatIdx/${uid}/${cid}`, { unread: 0 }).catch(() => {});
  const mp = (await db('GET', 'private/' + peer)) || {}, g = c.guess && c.guess[uid];
  let guessedPeer = null;
  if (g && g.solved) { const pu = (await db('GET', 'users/' + peer)) || {}; guessedPeer = { name: pu.name || '', photo: pu.photo || '' }; }
  res.json({
    ok: true, msgs,
    view: {
      id: cid, kind: c.kind, closed: !!c.closed, revealed: !!c.revealed, peer: await peerInfo(c, uid),
      me: { alias: c.anon && c.anon[uid] ? c.anon[uid] : null },
      unmask: { me: !!(c.unmask && c.unmask[uid]), peer: !!(c.unmask && c.unmask[peer]) },
      canGuess: !c.revealed && !c.closed && !!(c.anon && c.anon[peer]) && mp.guessable !== false && !(g && g.solved) && !(g && (g.tries || []).length >= 2),
      guessedPeer
    }
  });
}));
app.post('/api/chat/send', needAuth, wrap(async (req, res) => {
  const ch = await loadChat(req, res); if (!ch) return;
  const { cid, c, peer } = ch, uid = req.uid, text = cleanText(req.body.text);
  if (!text) return res.json({ ok: false, error: "Xabar bo'sh" });
  if (c.closed) return res.json({ ok: false, error: 'Chat yopilgan' });
  if (limited('msg' + uid, 25, 60e3)) return res.json({ ok: false, error: 'Juda tez yozyapsiz, biroz kuting' });
  const now = Date.now();
  await db('POST', 'chatMsgs/' + cid, { f: uid, t: text, ts: now });
  const ix = (await db('GET', `chatIdx/${peer}/${cid}`)) || {};
  const notified = c.notified && c.notified[peer] > now - 60e3;
  await Promise.all([
    db('PATCH', 'chats/' + cid, { last: { t: text.slice(0, 60), ts: now, f: uid }, ...(notified ? {} : { notified: { ...(c.notified || {}), [peer]: now } }) }),
    db('PUT', `chatIdx/${uid}/${cid}`, { ts: now, unread: 0 }),
    db('PUT', `chatIdx/${peer}/${cid}`, { ts: now, unread: (ix.unread || 0) + 1 })
  ]);
  if (!notified) {
    const al = !c.revealed && c.anon && c.anon[uid];
    const label = al ? `${al.name} ${al.emoji}` : String(((await db('GET', 'users/' + uid)) || {}).name || 'Kimdir').split(' ')[0];
    pushChat(peer, `🎭 <b>${esc(label)}</b> sizga yangi xabar yubordi! Javob berish uchun kiring 👇`, cid);
  }
  res.json({ ok: true });
}));

/* --- Niqobni yechish (ikkala tomon ham bossa) --- */
app.post('/api/chat/unmask', needAuth, wrap(async (req, res) => {
  const ch = await loadChat(req, res); if (!ch) return;
  const { cid, c, peer } = ch, uid = req.uid;
  if (c.closed) return res.json({ ok: false, error: 'Chat yopilgan' });
  const um = { ...(c.unmask || {}), [uid]: true };
  const both = !!(um[uid] && um[peer]);
  await db('PATCH', 'chats/' + cid, { unmask: um, ...(both ? { revealed: true } : {}) });
  if (both) {
    pushChat(peer, "🎉 <b>Niqob yechildi!</b> Endi bir-biringizni taniysiz. Chatni ochib tanishing 👇", cid);
    pushChat(uid, "🎉 <b>Niqob yechildi!</b> Endi bir-biringizni taniysiz. Chatni ochib tanishing 👇", cid);
  } else if (!(c.unmask && c.unmask[uid])) {
    pushChat(peer, "🤝 Suhbatdoshingiz niqobni yechishga tayyor! Siz ham tayyor bo'lsangiz, tanishasiz 👇", cid);
  }
  res.json({ ok: true, revealed: both });
}));

/* --- Bloklash va shikoyat --- */
app.post('/api/chat/block', needAuth, wrap(async (req, res) => {
  const ch = await loadChat(req, res); if (!ch) return;
  await Promise.all([db('PATCH', 'chats/' + ch.cid, { closed: true, closedBy: req.uid }), db('PUT', `blocks/${req.uid}/${ch.peer}`, true)]);
  res.json({ ok: true });
}));
app.post('/api/chat/report', needAuth, wrap(async (req, res) => {
  const ch = await loadChat(req, res); if (!ch) return;
  const raw = await dbq('chatMsgs/' + ch.cid, 'orderBy=%22$key%22&limitToLast=20');
  const lines = Object.values(raw && !raw.error ? raw : {}).map(m => `${m.f === req.uid ? 'SHIKOYATCHI' : 'AYBLANUVCHI'}: ${m.t}`);
  await db('POST', 'reports', { cid: ch.cid, by: req.uid, against: ch.peer, ts: Date.now(), lines });
  if (ADMIN_ID) bot.telegram.sendMessage(ADMIN_ID, `🚩 <b>Chat shikoyati</b>\n👤 Shikoyatchi: <code>${esc(req.uid)}</code>\n⚠️ Ayblanuvchi: <code>${esc(ch.peer)}</code>\n\n<pre>${esc(lines.join('\n').slice(0, 1500))}</pre>`, { parse_mode: 'HTML' }).catch(() => {});
  res.json({ ok: true });
}));

/* --- «3 ta variantdan topish» --- */
async function guessPayload(g) {
  const tried = g.tries || [];
  const opts = await Promise.all(g.opts.map(async id => { const u = (await db('GET', 'users/' + id)) || {}; return { id, name: u.name || 'Foydalanuvchi', photo: u.photo || '', tried: tried.includes(id) }; }));
  return { opts };
}
app.post('/api/chat/guess-start', needAuth, wrap(async (req, res) => {
  const ch = await loadChat(req, res); if (!ch) return;
  const { cid, c, peer } = ch, uid = req.uid;
  if (c.revealed || c.closed || !(c.anon && c.anon[peer])) return res.json({ ok: false, error: "Bu chatda taxmin qilib bo'lmaydi" });
  const pp = (await db('GET', 'private/' + peer)) || {}, me = (await db('GET', 'private/' + uid)) || {};
  if (pp.guessable === false) return res.json({ ok: false, error: "Suhbatdosh taxmin o'yinini o'chirgan" });
  let g = c.guess && c.guess[uid];
  if (g && g.solved) return res.json({ ok: false, error: 'Siz allaqachon topgansiz' });
  if (!g) {
    const [users, banned] = await Promise.all([db('GET', 'users'), db('GET', 'banned')]);
    const pool = shuffle(Object.entries(users || {}).filter(([id, u]) => id !== uid && id !== peer && u && u.name && !(banned && banned[id])).map(x => x[0])).slice(0, 2);
    if (pool.length < 2) return res.json({ ok: false, error: "Hozircha yetarli foydalanuvchi yo'q" });
    g = { opts: shuffle([peer, ...pool]), tries: [] };
    await db('PUT', `chats/${cid}/guess/${uid}`, { opts: g.opts });
  }
  const tries = g.tries || [];
  res.json({ ok: true, ...(await guessPayload(g)), state: tries.length >= 2 ? 'over' : tries.length === 1 ? 'retry' : 'play', credits: await inviteCredits(uid, me) });
}));
app.post('/api/chat/guess', needAuth, wrap(async (req, res) => {
  const ch = await loadChat(req, res); if (!ch) return;
  const { cid, c, peer } = ch, uid = req.uid, pick = cleanId(req.body.pick);
  const g = c.guess && c.guess[uid];
  if (!g || !g.opts) return res.json({ ok: false, error: "Avval o'yinni boshlang" });
  const tries = g.tries || [];
  if (g.solved) return res.json({ ok: false, error: 'Siz allaqachon topgansiz' });
  if (tries.length >= 2) return res.json({ ok: false, error: "O'yin tugadi" });
  if (!g.opts.includes(pick) || tries.includes(pick)) return res.json({ ok: false, error: "Noto'g'ri tanlov" });
  const me = (await db('GET', 'private/' + uid)) || {};
  if (tries.length >= 1) {     // 2-urinish: 2 ta yangi do'st taklif qilish shart
    const credits = await inviteCredits(uid, me);
    if (credits < 2) return res.json({ ok: false, error: 'need_invites', credits });
    await db('PATCH', 'private/' + uid, { invitesSpent: (me.invitesSpent || 0) + 2 });
  }
  if (pick === peer) {
    await db('PATCH', `chats/${cid}/guess/${uid}`, { solved: true });
    const pu = (await db('GET', 'users/' + peer)) || {};
    pushChat(peer, "👀 Kimdir sizni suhbatdosh deb topdi! Xohlasangiz, niqobni yechib tanishing 👇", cid);
    return res.json({ ok: true, correct: true, guessed: { name: pu.name || '', photo: pu.photo || '' } });   // @username faqat ikki tomonlama niqob yechilganda ochiladi
  }
  tries.push(pick);
  await db('PATCH', `chats/${cid}/guess/${uid}`, { tries });
  const left = await inviteCredits(uid, { ...me, invitesSpent: (me.invitesSpent || 0) + (tries.length >= 2 ? 2 : 0) });
  res.json({ ok: true, correct: false, ...(await guessPayload({ ...g, tries })), state: tries.length >= 2 ? 'over' : 'retry', credits: left });
}));

// Eski ochiq username'larni users'dan private'ga ko'chirish (server ishga tushganda bir marta)
setTimeout(async () => {
  try {
    if (!SECRET) return;
    const users = (await db('GET', 'users')) || {};
    for (const [id, u] of Object.entries(users)) {
      if (u && u.username !== undefined) {
        if (u.username) await db('PATCH', 'private/' + id, { username: u.username });
        await db('DELETE', `users/${id}/username`);
      }
    }
  } catch (e) {}
}, 8000);

/* ===== V3 (server): hadya, baraka, kapsula, moslik, o'yinlar ===== */
const UNLOCK_AT = Date.UTC(2026, 11, 31, 19, 0, 0);          // 2027-01-01 00:00 (Toshkent)
const GIFT_DEF = {
  doppi: { e: '🧢', n: "Oltin Do'ppi", c: 20 }, lamp: { e: '🪔', n: 'Sehrli Chiroq', c: 30 }, dove: { e: '🕊️', n: 'Oq Kabutar', c: 25 },
  samarkand: { e: '🌟', n: 'Samarqand Yulduzi', c: 50 }, heart: { e: '❤️', n: 'Qizil Yurak', c: 10 }
};
const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.randomBytes(6), b => CODE_CH[b % CODE_CH.length]).join('');
const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const tgName = u => [u.first_name, u.last_name].filter(Boolean).join(' ') || 'Foydalanuvchi';
const first1 = n => String(n || '').split(' ')[0];
const tell = (to, text, btn, q) => bot.telegram.sendMessage(to, text, { parse_mode: 'HTML', ...openBtn(btn || '🎄 Ochish', q) }).catch(() => {});

/* --- 1) Hadya yuborish (yulduz serverda yechiladi) --- */
app.post('/api/gift/send', needAuth, wrap(async (req, res) => {
  const uid = req.uid, to = cleanId(req.body.to), def = GIFT_DEF[req.body.type];
  if (!def || !to || to === uid) return res.json({ ok: false, error: "Noto'g'ri so'rov" });
  if (limited('gift' + uid, 12, 3600e3)) return res.json({ ok: false, error: 'Soatiga 12 ta hadya yuborish mumkin' });
  const [me, owner] = await Promise.all([db('GET', 'users/' + uid), db('GET', 'users/' + to)]);
  if (!owner) return res.json({ ok: false, error: 'Archa topilmadi' });
  const stars = (me && me.stars) || 0;
  if (stars < def.c) return res.json({ ok: false, error: `Yulduz yetmaydi: ${stars}/${def.c} ⭐` });
  const name = (me && me.name) || tgName(req.tg), note = cleanText(req.body.note).slice(0, 120), bonus = Math.floor(def.c / 2);
  await Promise.all([
    db('PATCH', 'users/' + uid, { stars: stars - def.c }),
    db('POST', 'gifts/' + to, { type: req.body.type, from: uid, fromName: name, note, time: Date.now() }),
    db('PATCH', 'users/' + to, { bonus: (owner.bonus || 0) + bonus, power: (owner.power || 0) + bonus })
  ]);
  tell(to, `🎁 <b>${esc(name)}</b> sizning archangizga ${def.e} <b>${esc(def.n)}</b> sovg'a qildi!${note ? `\n«${esc(note)}»` : ''}`, '🎄 Archamni ko\'rish');
  logAct(`${def.e} ${first1(name)} ${first1(owner.name)}ning archasiga sovg'a qildi`);
  res.json({ ok: true, stars: stars - def.c });
}));

/* --- 2) Kunlik Baraka Qutisi --- */
const WISDOM = [
  "Yaxshi so'z — jon ozig'i.", "Ilm — eng katta boylik.", "Birlashgan o'zar, bo'linganni bo'ri yer.", "Mehnat qilsang, mehr topasan.",
  "Do'st qiyinchilikda bilinadi.", "Sabr tagi — sariq oltin.", "Halol luqma — barakali.", "Ona duosi — olamga baraka.",
  "Yaxshilik qil, daryoga tashla.", "Tilak qalbdan bo'lsa, ijobat bo'lur.", "Bir kunlik mehmon — otangdek aziz.", "Qo'shni haqqi — Tangri haqqi.",
  "Bugungi tabassum — ertangi baxt urug'i.", "Oq yo'l, omad va salomatlik tilayman!"
];
const DECOR_IDS = { garland: 'Oltin girlyanda', bells: "Sehrli qo'ng'iroqlar" };
app.get('/api/baraka/status', needAuth, wrap(async (req, res) => {
  const log = (await db('GET', 'barakaLog/' + req.uid)) || {};
  res.json({ ok: true, canOpen: log.last !== todayTk() });
}));
app.post('/api/baraka/open', needAuth, wrap(async (req, res) => {
  const uid = req.uid, log = (await db('GET', 'barakaLog/' + uid)) || {};
  if (log.last === todayTk()) return res.json({ ok: false, error: 'Bugun allaqachon ochgansiz. Ertaga keling' });
  const u = (await db('GET', 'users/' + uid)) || {}, owned = u.decors || {}, free = Object.keys(DECOR_IDS).filter(k => !owned[k]);
  const roll = Math.random();
  let out;
  if (roll < .2 && free.length) {
    const d = free[Math.floor(Math.random() * free.length)];
    await db('PUT', `users/${uid}/decors/${d}`, true);
    out = { kind: 'decor', title: `Noyob bezak: ${DECOR_IDS[d]}!`, text: 'Archangizga qo\'shildi, uni hamma ko\'radi ✨' };
  } else if (roll < .5) {
    await db('PATCH', 'users/' + uid, { bonus: (u.bonus || 0) + 100, power: (u.power || 0) + 100 });
    out = { kind: 'points', title: '+100 ball!', text: "Baraka qutisi sizga 100 ball hadya qildi." };
  } else {
    out = { kind: 'wisdom', title: 'Bugungi hikmat', text: '«' + WISDOM[Math.floor(Math.random() * WISDOM.length)] + '»' };
  }
  await db('PUT', 'barakaLog/' + uid, { last: todayTk() });
  res.json({ ok: true, ...out });
}));

/* --- 3) 2027 Vaqt Kapsulasi (matnlar faqat sana kelgach ochiladi) --- */
app.get('/api/capsule/me', needAuth, wrap(async (req, res) => {
  const [cap, mail] = await Promise.all([db('GET', 'capsule/' + req.uid), db('GET', 'capsuleMail/' + req.uid)]);
  const open = Date.now() >= UNLOCK_AT;
  const items = await Promise.all(Object.values(mail || {}).sort((a, b) => (b.time || 0) - (a.time || 0)).map(async m => {
    let name = '';
    if (open && !m.anon) name = ((await db('GET', 'users/' + m.from)) || {}).name || '';
    return { anon: !!m.anon, name, locked: !open, text: open ? m.text : null };
  }));
  res.json({ ok: true, wish: cap ? cap.wish : '', locked: !open, mail: items });
}));
app.post('/api/capsule/save', needAuth, wrap(async (req, res) => {
  const text = cleanText(req.body.text).slice(0, 500);
  if (text.length < 3) return res.json({ ok: false, error: 'Niyatingizni yozing' });
  const old = (await db('GET', 'capsule/' + req.uid)) || {};
  await db('PUT', 'capsule/' + req.uid, { wish: text, unlockAt: UNLOCK_AT, createdAt: old.createdAt || Date.now() });
  res.json({ ok: true });
}));
app.post('/api/capsule/letter', needAuth, wrap(async (req, res) => {
  const uid = req.uid, to = cleanId(req.body.to), text = cleanText(req.body.text).slice(0, 500);
  if (!to || to === uid || text.length < 3) return res.json({ ok: false, error: "Noto'g'ri so'rov" });
  if (limited('capl' + uid, 10, 24 * 3600e3)) return res.json({ ok: false, error: 'Kunlik limit tugadi' });
  if (!(await db('GET', 'users/' + to))) return res.json({ ok: false, error: 'Foydalanuvchi topilmadi' });
  const mail = (await db('GET', 'capsuleMail/' + to)) || {};
  if (Object.values(mail).filter(m => m.from === uid).length >= 3) return res.json({ ok: false, error: "Bu kapsulaga 3 tadan ko'p maktub yozib bo'lmaydi" });
  await db('POST', 'capsuleMail/' + to, { from: uid, anon: !!req.body.anon, text, time: Date.now(), unlockAt: UNLOCK_AT });
  tell(to, "🔒 Kimdir sizning <b>2027 Vaqt Kapsulangizga</b> maktub qoldirdi! U yangi yilda ochiladi ⏳", '🎄 Kapsulamni ko\'rish');
  res.json({ ok: true });
}));

/* --- 4) Juftlik Mosligi (ikki tomonlama, javoblar faqat serverda) --- */
function dimsOf(a, b) {
  const s = [0, 0, 0]; let n = 0;
  for (let q = 0; q < QW.length; q++) {
    const x = QW[q][a[q]], y = QW[q][b[q]]; if (!x || !y) continue;
    for (let d = 0; d < 3; d++) s[d] += 1 - Math.abs(x[d] - y[d]) / 3;
    n++;
  }
  return s.map(v => Math.round(v / (n || 1) * 100));
}
function matchText(pct, dims) {
  const names = ['sadoqat', 'sirli olam', 'mehr'];
  const best = dims.indexOf(Math.max(...dims)), low = dims.indexOf(Math.min(...dims));
  const head = pct >= 90 ? "Siz ikkingiz — qalblari bir ohangda uradigan juftlik!" : pct >= 75 ? "Juda yaxshi moslik: bir-biringizni yaxshi tushunasiz." : pct >= 60 ? "Yaxshi asos bor: farqlaringiz bir-biringizni to'ldiradi." : "Siz turlichasiz, aynan shu sizni qiziq qiladi!";
  return `${head} Eng kuchli tomoningiz — ${names[best]} (${dims[best]}%).${best !== low ? ` ${names[low]} borasida ko'proq suhbatlashsangiz, yanada yaqinlashasiz.` : ''}`;
}
async function aiMatchText(pct, dims, fallback) {      // ANTHROPIC_API_KEY bo'lsa, Claude yozadi; bo'lmasa tayyor matn
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return fallback;
  try {
    const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 8000);
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ac.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: 'claude-haiku-5-5', max_tokens: 160,
        messages: [{ role: 'user', content: `Ikki kishining moslik natijasi: ${pct}%. Sadoqat ${dims[0]}%, sirli olam ${dims[1]}%, mehr ${dims[2]}%. O'zbek tilida, iliq va hurmatli ohangda, 2 ta qisqa gapdan iborat izoh yoz. Hech qanday sarlavha yoki emoji kerak emas.` }]
      })
    });
    clearTimeout(tm);
    const j = await r.json(), t = j && j.content && j.content[0] && j.content[0].text;
    return t ? String(t).trim().slice(0, 300) : fallback;
  } catch (e) { return fallback; }
}
async function matchView(uid, code) {
  const p = await db('GET', 'matchPairs/' + code);
  if (!p || (p.a !== uid && p.b !== uid)) return null;
  const other = p.a === uid ? p.b : p.a, mine = p.a === uid ? p.answersA : p.answersB, theirs = p.a === uid ? p.answersB : p.answersA;
  let partner = null;
  if (other) { const u = (await db('GET', 'users/' + other)) || {}; partner = { name: u.name || 'Juftingiz', photo: u.photo || '' }; }
  const state = !other ? 'wait_partner' : p.done ? 'done' : !mine ? 'wait_me' : !theirs ? 'wait_other' : 'wait_other';
  return { code, partner, state, pct: p.pct, ai: p.ai };
}
app.post('/api/match/create', needAuth, wrap(async (req, res) => {
  if (limited('mcreate' + req.uid, 10, 24 * 3600e3)) return res.json({ ok: false, error: 'Kunlik limit tugadi' });
  const code = newCode();
  await db('PUT', 'matchPairs/' + code, { a: req.uid, createdAt: Date.now() });
  await db('PUT', 'matchInvites/' + req.uid, code);
  res.json({ ok: true, code });
}));
app.post('/api/match/join', needAuth, wrap(async (req, res) => {
  const code = cleanCode(req.body.code), p = code ? await db('GET', 'matchPairs/' + code) : null;
  if (!p) return res.json({ ok: false, error: 'Havola eskirgan yoki noto\'g\'ri' });
  if (p.a === req.uid) { await db('PUT', 'matchInvites/' + req.uid, code); return res.json({ ok: true, code }); }
  if (p.b && p.b !== req.uid) return res.json({ ok: false, error: 'Bu havola allaqachon band' });
  if (!p.b) { await db('PATCH', 'matchPairs/' + code, { b: req.uid }); tell(p.a, "💞 Juftingiz moslik testiga qo'shildi! Endi javoblaringizni belgilang 👇", '💞 Testni ochish', '?match=' + code); }
  await db('PUT', 'matchInvites/' + req.uid, code);
  res.json({ ok: true, code });
}));
app.get('/api/match/mine', needAuth, wrap(async (req, res) => {
  const code = await db('GET', 'matchInvites/' + req.uid);
  res.json({ ok: true, pair: code ? await matchView(req.uid, code) : null });
}));
app.post('/api/match/answer', needAuth, wrap(async (req, res) => {
  const uid = req.uid, code = cleanCode(req.body.code), ans = req.body.answers;
  if (!Array.isArray(ans) || ans.length !== QW.length || !ans.every(v => Number.isInteger(v) && v >= 0 && v <= 3)) return res.json({ ok: false, error: "Javoblar noto'g'ri" });
  const p = await db('GET', 'matchPairs/' + code);
  if (!p || !p.b || (p.a !== uid && p.b !== uid)) return res.json({ ok: false, error: 'Juft hali qo\'shilmagan' });
  const key = p.a === uid ? 'answersA' : 'answersB';
  if (p[key]) return res.json({ ok: false, error: 'Siz allaqachon javob bergansiz' });
  p[key] = ans; await db('PATCH', 'matchPairs/' + code, { [key]: ans });
  if (p.answersA && p.answersB) {
    const pct = compat(p.answersA, p.answersB), dims = dimsOf(p.answersA, p.answersB), ai = await aiMatchText(pct, dims, matchText(pct, dims));
    await db('PATCH', 'matchPairs/' + code, { pct, ai, done: true });
    const other = p.a === uid ? p.b : p.a;
    tell(other, `💞 Moslik natijasi tayyor: <b>${pct}%</b>! Ko'rish uchun kiring 👇`, '💞 Natijani ko\'rish', '?match=' + code);
    logAct(`💞 Bir juftlik moslik testini tugatdi: ${pct}%`);
  }
  res.json({ ok: true });
}));

/* --- 5) Mini-o'yinlar: xonalar server xotirasida (2-3 soatdan keyin o'chadi) --- */
const MYS_Q = [
  { q: "Dam olish kuni nima qilasiz?", o: ["Uxlayman", "Do'stlar bilan chiqaman", "Kino ko'raman", "Sayr qilaman"] },
  { q: "Eng sevimli taomingiz?", o: ["Palov", "Manti", "Lag'mon", "Somsa"] },
  { q: "Qaysi fasl yoqadi?", o: ["Bahor", "Yoz", "Kuz", "Qish"] },
  { q: "Kechikish haqida nima deysiz?", o: ["Doim vaqtida", "Ba'zan kechikaman", "Tez-tez kechikaman", "Hech qachon vaqtida emas"] },
  { q: "Eng katta orzuyingiz?", o: ["Sayohat", "Katta oila", "Biznes", "Mashhurlik"] },
  { q: "Qaysi hayvon sizga o'xshaydi?", o: ["Mushuk", "Ot", "Burgut", "Ayiq"] },
  { q: "Telefon qancha vaqt qo'lingizda?", o: ["1-2 soat", "3-5 soat", "6+ soat", "Hisobsiz"] },
  { q: "Sevimli kunlik odatingiz?", o: ["Ertalabki choy", "Kechki sayr", "Musiqa tinglash", "Kitob o'qish"] }
];
const mysRooms = new Map(), raceRooms = new Map(), roomOf = new Map();
const freshCode = m => { let c; do { c = newCode(); } while (m.has(c)); return c; };
function leaveRoom(uid) {
  const k = roomOf.get(uid); if (!k) return; roomOf.delete(uid);
  const room = (k[0] === 'm' ? mysRooms : raceRooms).get(k.slice(1)); if (!room) return;
  room.players.delete(uid);
  if (!room.players.size) (k[0] === 'm' ? mysRooms : raceRooms).delete(room.code);
  else if (room.host === uid) room.host = room.players.keys().next().value;
}
function joinRoom(kind, room, req) {
  leaveRoom(req.uid);
  room.players.set(req.uid, { name: tgName(req.tg), photo: req.tg.photo_url || '', pos: 0 });
  roomOf.set(req.uid, (kind === 'mys' ? 'm' : 'r') + room.code);
}
const playersOf = (room, uid) => [...room.players.entries()].map(([id, p]) => ({ id, name: p.name, photo: p.photo, me: id === uid, pos: p.pos || 0 }));

app.post('/api/mys/create', needAuth, wrap(async (req, res) => {
  if (limited('mysc' + req.uid, 10, 3600e3)) return res.json({ ok: false, error: "Soatiga 10 ta xona ochish mumkin" });
  const room = { code: freshCode(mysRooms), host: req.uid, players: new Map(), state: 'lobby', mystery: null, qs: [], i: 0, feed: [], guesses: new Map(), t: Date.now() };
  mysRooms.set(room.code, room); joinRoom('mys', room, req);
  res.json({ ok: true, code: room.code });
}));
app.post('/api/mys/join', needAuth, wrap(async (req, res) => {
  const room = mysRooms.get(cleanCode(req.body.code));
  if (!room) return res.json({ ok: false, error: 'Xona topilmadi' });
  if (!room.players.has(req.uid)) {
    if (room.state !== 'lobby') return res.json({ ok: false, error: "O'yin allaqachon boshlangan" });
    if (room.players.size >= 12) return res.json({ ok: false, error: "Xona to'lgan" });
    joinRoom('mys', room, req);
  }
  res.json({ ok: true, code: room.code });
}));
app.post('/api/mys/start', needAuth, wrap(async (req, res) => {
  const room = mysRooms.get(cleanCode(req.body.code));
  if (!room || room.host !== req.uid || room.state !== 'lobby') return res.json({ ok: false, error: "Boshlab bo'lmaydi" });
  if (room.players.size < 3) return res.json({ ok: false, error: 'Kamida 3 o\'yinchi kerak' });
  const ids = [...room.players.keys()];
  room.mystery = ids[Math.floor(Math.random() * ids.length)];
  room.qs = shuffle(MYS_Q).slice(0, 5); room.i = 0; room.feed = []; room.state = 'ask';
  res.json({ ok: true });
}));
app.post('/api/mys/answer', needAuth, wrap(async (req, res) => {
  const room = mysRooms.get(cleanCode(req.body.code));
  if (!room || room.state !== 'ask' || room.mystery !== req.uid) return res.json({ ok: false, error: 'Hozir javob berib bo\'lmaydi' });
  const q = room.qs[room.i], pick = parseInt(req.body.pick, 10);
  if (!q || !(pick >= 0 && pick < q.o.length)) return res.json({ ok: false, error: "Noto'g'ri tanlov" });
  room.feed.push({ q: q.q, a: q.o[pick] }); room.i++;
  if (room.i >= room.qs.length) { room.state = 'guess'; room.tGuess = Date.now(); }
  res.json({ ok: true });
}));
function mysFinish(room) {
  const winners = [...room.guesses.entries()].filter(([, p]) => p === room.mystery).map(([id]) => room.players.get(id) ? room.players.get(id).name : '');
  room.state = 'end'; room.result = { mystery: { name: room.players.get(room.mystery) ? room.players.get(room.mystery).name : 'Mehmon' }, winners };
}
app.post('/api/mys/guess', needAuth, wrap(async (req, res) => {
  const room = mysRooms.get(cleanCode(req.body.code)), pick = cleanId(req.body.pick);
  if (!room || room.state !== 'guess' || room.mystery === req.uid || room.guesses.has(req.uid) || !room.players.has(pick)) return res.json({ ok: false, error: "Taxmin qabul qilinmadi" });
  room.guesses.set(req.uid, pick);
  if (room.guesses.size >= room.players.size - 1) mysFinish(room);
  res.json({ ok: true });
}));
app.get('/api/mys/get', needAuth, wrap(async (req, res) => {
  const room = mysRooms.get(cleanCode(req.query.code));
  if (!room || !room.players.has(req.uid)) return res.json({ ok: false, error: 'Xona topilmadi' });
  if (room.state === 'guess' && Date.now() - room.tGuess > 60000) mysFinish(room);   // 60 soniyadan keyin avtomatik tugaydi
  const isM = room.mystery === req.uid, q = room.qs[room.i];
  res.json({
    ok: true, code: room.code, state: room.state, host: room.host === req.uid, players: playersOf(room, req.uid),
    me: { role: room.state === 'lobby' ? null : isM ? 'mystery' : 'seeker' }, feed: room.feed,
    round: room.state === 'ask' && isM && q ? { i: room.i, total: room.qs.length, q: { q: q.q, o: q.o }, answered: false } : null,
    guessed: room.guesses.has(req.uid), result: room.state === 'end' ? room.result : undefined
  });
}));
app.post('/api/mys/leave', needAuth, wrap(async (req, res) => { leaveRoom(req.uid); res.json({ ok: true }); }));

/* --- Tulpor Poygasi --- */
const RACE_FINISH = 7, RACE_DUR = 12000;
function raceAdvance(room) {
  const now = Date.now();
  while (room.state === 'play' && now >= room.qEnd) {
    room.qi++;
    if (room.qi >= room.qs.length) { raceEnd(room); break; }
    room.qEnd += RACE_DUR; if (room.qEnd < now) room.qEnd = now + RACE_DUR; room.answers = new Map();
  }
}
function raceEnd(room) {
  room.state = 'end';
  if (!room.winner) { const best = [...room.players.entries()].sort((a, b) => b[1].pos - a[1].pos)[0]; room.winner = best ? { id: best[0], name: best[1].name } : null; }
}
app.post('/api/race/create', needAuth, wrap(async (req, res) => {
  if (limited('racec' + req.uid, 10, 3600e3)) return res.json({ ok: false, error: "Soatiga 10 ta poyga ochish mumkin" });
  const max = Math.min(6, Math.max(2, parseInt(req.body.max, 10) || 4));
  const room = { code: freshCode(raceRooms), host: req.uid, max, players: new Map(), state: 'lobby', qs: [], qi: 0, qEnd: 0, answers: new Map(), winner: null, t: Date.now() };
  raceRooms.set(room.code, room); joinRoom('race', room, req);
  res.json({ ok: true, code: room.code });
}));
app.post('/api/race/join', needAuth, wrap(async (req, res) => {
  const room = raceRooms.get(cleanCode(req.body.code));
  if (!room) return res.json({ ok: false, error: 'Poyga topilmadi' });
  if (!room.players.has(req.uid)) {
    if (room.state !== 'lobby') return res.json({ ok: false, error: 'Poyga allaqachon boshlangan' });
    if (room.players.size >= room.max) return res.json({ ok: false, error: "Poyga to'lgan" });
    joinRoom('race', room, req);
  }
  res.json({ ok: true, code: room.code });
}));
app.post('/api/race/start', needAuth, wrap(async (req, res) => {
  const room = raceRooms.get(cleanCode(req.body.code));
  if (!room || room.host !== req.uid || room.state !== 'lobby' || room.players.size < 2) return res.json({ ok: false, error: "Boshlab bo'lmaydi" });
  room.qs = shuffle(QUIZ).slice(0, 10).map(([text, opts, correct]) => ({ text, opts, correct }));
  room.qi = 0; room.qEnd = Date.now() + RACE_DUR; room.answers = new Map(); room.state = 'play';
  room.players.forEach(p => { p.pos = 0; });
  res.json({ ok: true });
}));
app.post('/api/race/answer', needAuth, wrap(async (req, res) => {
  const room = raceRooms.get(cleanCode(req.body.code));
  if (!room || !room.players.has(req.uid)) return res.json({ ok: false, error: 'Poyga topilmadi' });
  raceAdvance(room);
  const q = room.qs[room.qi], pick = parseInt(req.body.pick, 10);
  if (room.state !== 'play' || !q || parseInt(req.body.q, 10) !== room.qi || room.answers.has(req.uid) || !(pick >= 0 && pick < q.opts.length)) return res.json({ ok: false, error: 'Javob qabul qilinmadi' });
  room.answers.set(req.uid, pick);
  const p = room.players.get(req.uid);
  if (pick === q.correct) { p.pos++; if (p.pos >= RACE_FINISH && !room.winner) { room.winner = { id: req.uid, name: p.name }; raceEnd(room); } }
  if (room.state === 'play' && room.answers.size >= room.players.size) room.qEnd = Date.now();   // hamma javob berdi: keyingi savol
  res.json({ ok: true });
}));
app.get('/api/race/get', needAuth, wrap(async (req, res) => {
  const room = raceRooms.get(cleanCode(req.query.code));
  if (!room || !room.players.has(req.uid)) return res.json({ ok: false, error: 'Poyga topilmadi' });
  raceAdvance(room);
  const q = room.qs[room.qi], mine = room.answers.get(req.uid), over = Date.now() >= room.qEnd;
  res.json({
    ok: true, now: Date.now(), code: room.code, state: room.state, host: room.host === req.uid, max: room.max, finish: RACE_FINISH,
    players: playersOf(room, req.uid), winner: room.winner,
    q: room.state === 'play' && q ? { i: room.qi, total: room.qs.length, text: q.text, opts: q.opts, endsAt: room.qEnd, dur: RACE_DUR, answered: mine === undefined ? null : mine, correct: (mine !== undefined || over) ? q.correct : undefined } : null
  });
}));
app.post('/api/race/leave', needAuth, wrap(async (req, res) => { leaveRoom(req.uid); res.json({ ok: true }); }));

setInterval(() => {                                     // eski xonalarni tozalash
  const now = Date.now();
  for (const [c, r] of mysRooms) if (now - r.t > 3 * 3600e3) { r.players.forEach((_, id) => roomOf.delete(id)); mysRooms.delete(c); }
  for (const [c, r] of raceRooms) if (now - r.t > 2 * 3600e3) { r.players.forEach((_, id) => roomOf.delete(id)); raceRooms.delete(c); }
}, 600e3);

/* ===== UXLAB QOLMASLIK (keep-alive) ===== */
/* ===== Ega + Adminlar + Support moduli (Do'kondan OLDIN) ===== */
const staffApi = require('./staff-server')({ app, db, wrap, needAuth, cleanId, esc, bot, ADMIN_ID, uidOf, dbq, openBtn, limited });
staffGate = staffApi.gate;

/* ===== Do'kon + Ko'p sotuvchi (Marketpleys) + Guruh reklamasi ===== */
const shopHolder = {};
const market = require('./server-market')({ app, express, db, dbq, needAuth, wrap, cleanId, cleanText, esc, bot, uidOf, openBtn, limited, staff: staffApi, holder: shopHolder, DB, AUTHQ2 });
shopHolder.shop = require('./server-shop')({ app, express, db, needAuth, adminOnly, wrap, cleanId, cleanText, esc, bot, ADMIN_ID, limited, uidOf, market });
require('./server-pet')({ app, db, needAuth, wrap, cleanId, esc, bot, openBtn, uidOf, limited, staff: staffApi });
archive.routes({ needAuth, wrap, uidOf });   // my_chat_member (kanal ruxsatlari) guruh modulidan OLDIN ro'yxatdan o'tadi
archive.start();
/* ===== Adaptiv AI: xarakter tahlili · taxmin · Qalb Pasporti · telefon · haftalik hisobot ===== */
const adapt = require('./server-adapt')({ app, express, db, dbq, bot, Markup, esc, market, archive, ADMIN_ID, APP_URL });
archive.setHooks(adapt.hooks);
adapt.routes({ needAuth, wrap, uidOf, limited });
adapt.start();
/* ===== 🍿 Qalb Kinoteatri ===== */
const cinema = require('./server-cinema')({ app, express, db, bot, esc, Markup, openBtn, archive, token: TOKEN, ADMIN_ID, getDB: () => DB, AUTHQ2 });
cinema.routes({ needAuth, wrap, uidOf, limited });

/* ===== 🎭 Qalb Mafiyasi ===== */
const mafia = require('./server-mafia')({ app, db, bot, esc, Markup, openBtn, archive, ADMIN_ID, getBotUser: () => BOT_USER });
mafia.routes({ needAuth, wrap, limited });
/* ===== 😂 Super-Prank Link ===== */
const prank = require('./server-prank')({ app, db, bot, esc, Markup, openBtn, ADMIN_ID, APP_URL, getDB: () => DB, AUTHQ2 });
prank.routes({ needAuth, wrap });
/* ===== 🔮 Qalb va Taqdir Skaneri ===== */
const scan = require('./server-scan')({ app, db, bot, esc, openBtn, archive, APP_URL, LOG_CHANNEL_ID: process.env.LOG_CHANNEL_ID });
/* ===== 🍾 Jasorat yoki Haqiqat ===== */
const dare = require('./server-dare')({ app, db, bot, esc, Markup, openBtn, archive, ADMIN_ID });
dare.routes({ needAuth, wrap, limited });
scan.routes({ needAuth, wrap, limited });
groupApi = require('./server-group')({ bot, db, esc, openBtn, Markup, getBotUser: () => BOT_USER, ADMIN_ID, market });

app.get('/health', (req, res) => res.send('ok'));
if (APP_URL) setInterval(() => { fetch(APP_URL + '/health').catch(() => {}); }, 9 * 60 * 1000);

app.listen(PORT, async () => {
  try {
    const me = await bot.telegram.getMe();
    BOT_USER = me.username;
    if (APP_URL) await bot.telegram.setWebhook(APP_URL + '/tg', { allowed_updates: ['message', 'edited_message', 'callback_query', 'inline_query', 'chosen_inline_result', 'poll_answer', 'my_chat_member', 'channel_post', 'edited_channel_post'] });
    console.log('Bot ishga tushdi: @' + BOT_USER);
    setTimeout(() => prank.autoBroadcast().then(r => r && r.skipped ? console.log('Prank broadcast o‘tkazib yuborildi:', r.skipped) : 0).catch(e => console.error('Prank broadcast xatosi:', e.message)), 8000);
  } catch (e) { console.error('Bot xatosi:', e.message); }
});
