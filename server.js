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
    const [, owner, letter] = pl.split('_');
    q = `?ref=${owner}&unlock=${letter}`;
    text = "💌 Do'stingiz sizni qal'asiga taklif qildi. Kirib ko'ring 👇";
  }
  await ctx.reply(text, { parse_mode: 'HTML', ...openBtn("🏰 Qal'amga kirish", q) });
});

bot.help(ctx => ctx.reply("🏰 Qalb Qal'asi\n\n/start — ilovani ochish\n/qala — guruhda viktorina o'ynash"));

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
    const floors = [[1300, 800], [1100, 640], [900, 480], [700, 320]];
    let castle = '';
    floors.forEach(([y, w]) => {
      const x = 540 - w / 2;
      castle += `<rect x="${x}" y="${y}" width="${w}" height="200" rx="14" fill="#232a6b" stroke="#ffd36b" stroke-width="5"/>`;
      for (let k = 1; k <= 3; k++) castle += `<rect x="${x + (w * k) / 4 - 22}" y="${y + 50}" width="44" height="70" rx="22" fill="#ffd36b" opacity="0.9"/>`;
    });
    castle += `<polygon points="440,700 460,610 500,660 540,580 580,660 620,610 640,700" fill="#ffd36b"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05071a"/><stop offset=".6" stop-color="#151a4a"/><stop offset="1" stop-color="#2b1b5a"/></linearGradient></defs>
<rect width="1080" height="1920" fill="url(#g)"/>${stars}
<circle cx="900" cy="200" r="70" fill="#fff6d6" opacity="0.9"/>
${castle}
<g font-family="DejaVu Sans, Arial, sans-serif" text-anchor="middle">
<text x="540" y="330" font-size="96" font-weight="700" fill="#ffd36b">Mening Qal'am</text>
<text x="540" y="430" font-size="60" fill="#ffffff">${name}</text>
<text x="540" y="1650" font-size="46" fill="#ffffff">Meni qanchalik taniysan?</text>
<text x="540" y="1730" font-size="40" fill="#ffd36b">Qal'amga kir va sinab ko'r</text>
</g></svg>`;
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    res.set('Content-Type', 'image/png').set('Cache-Control', 'public, max-age=300').send(png);
  } catch (e) { res.status(500).send('xato'); }
});

app.listen(PORT, async () => {
  try {
    const me = await bot.telegram.getMe();
    BOT_USER = me.username;
    if (APP_URL) await bot.telegram.setWebhook(APP_URL + '/tg');
    console.log('Bot ishga tushdi: @' + BOT_USER);
  } catch (e) { console.error('Bot xatosi:', e.message); }
});
