/* ===== 🐾 TIRIK QAHRAMON (Pet) — server moduli =====
   Firebase: pets/{uid} = { type, outfit:{crown,scarf,glasses}, owned:{}, energy, energyAt, feedDay, feedRewards, pokeDay, pokeStars, greets:{day:{to:ts}} }
             config/petPng = admin kiritgan shaffof PNG havolasi (yoki Render'dagi CUSTOM_PET_PNG_URL)
   Hammasi faqat serverdan (FIREBASE_SECRET) yoziladi → rules.json o'zgarmaydi. */
module.exports = function mountPet(ctx) {
  const { app, db, needAuth, wrap, cleanId, esc, bot, openBtn, uidOf, staff } = ctx;
  const limited = ctx.limited || (() => false);
  const OWNER = String(staff.OWNER);
  const TYPES = ['snowman', 'deer', 'cat', 'fairy', 'custom'];
  const EMOJI = { snowman: '⛄', deer: '🦌', cat: '🐱', fairy: '🧚‍♀️', custom: '🎁' };
  const FOODS = {                       // yulduz narxi → energiya
    icecream: { name: 'Muzqaymoq', icon: '🍦', cost: 10, gain: 25 },
    candy: { name: 'Konfet', icon: '🍬', cost: 5, gain: 12 },
    tea: { name: 'Issiq choy', icon: '☕', cost: 8, gain: 18 }
  };
  const ACC = { crown: { name: 'Oltin Toj', price: 0 }, scarf: { name: 'Qizil Sharf', price: 0 }, glasses: { name: "Quyosh Ko'zoynagi", price: 0 } };   // price > 0 qilsangiz — yulduz evaziga ochiladi
  const FEED_REWARD = 20, FEED_REWARD_PER_DAY = 3;                      // +20 reyting, kuniga 3 martagacha
  const POKE_CHANCE = 0.12, POKE_STARS = 5, POKE_PER_DAY = 3;           // bosganda ba'zan +5 ⭐ (kuniga 3 marta)
  const DECAY_MIN = 20;                                                 // har 20 daqiqada −1% energiya
  const day = () => new Date().toISOString().slice(0, 10);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const energyNow = p => clamp((p.energy == null ? 70 : p.energy) - Math.floor((Date.now() - (p.energyAt || Date.now())) / (DECAY_MIN * 60e3)), 0, 100);
  const owned = p => { const o = { ...(p.owned || {}) }; for (const [k, v] of Object.entries(ACC)) if (!v.price) o[k] = true; return o; };
  const view = p => ({ type: TYPES.includes(p.type) ? p.type : 'snowman', outfit: { crown: !!(p.outfit && p.outfit.crown), scarf: !!(p.outfit && p.outfit.scarf), glasses: !!(p.outfit && p.outfit.glasses) }, energy: energyNow(p), owned: owned(p) });
  const getPng = async () => { const c = await db('GET', 'config/petPng'); return (typeof c === 'string' && c) || String(process.env.CUSTOM_PET_PNG_URL || '').trim(); };
  const locks = new Set();

  app.get('/api/pet/me', needAuth, wrap(async (req, res) => {
    const [p, u, png] = await Promise.all([db('GET', 'pets/' + req.uid), db('GET', 'users/' + req.uid), getPng()]);
    const pet = view(p || {});
    if (pet.type === 'custom' && !png) pet.type = 'snowman';
    res.json({ ok: true, pet, customPng: png, stars: (u && u.stars) || 0, foods: FOODS, acc: ACC, rewardLeft: Math.max(0, FEED_REWARD_PER_DAY - (p && p.feedDay === day() ? (p.feedRewards || 0) : 0)) });
  }));

  // Do'stning qahramoni (mehmonga borganda ko'rinadi)
  app.get('/api/pet/of', needAuth, wrap(async (req, res) => {
    const id = cleanId(req.query.uid);
    const [p, png] = await Promise.all([db('GET', 'pets/' + id), getPng()]);
    const pet = view(p || {}); if (pet.type === 'custom' && !png) pet.type = 'snowman';
    delete pet.owned;
    res.json({ ok: true, pet, customPng: png });
  }));

  app.post('/api/pet/set', needAuth, wrap(async (req, res) => {
    const b = req.body || {}, p = (await db('GET', 'pets/' + req.uid)) || {}, patch = {};
    if (b.type !== undefined) {
      if (!TYPES.includes(b.type)) return res.json({ ok: false, error: "Noto'g'ri qahramon" });
      if (b.type === 'custom' && !(await getPng())) return res.json({ ok: false, error: "Maxsus rasm hali qo'yilmagan" });
      patch.type = b.type;
    }
    if (b.item !== undefined) {
      const it = String(b.item), a = ACC[it]; if (!a) return res.json({ ok: false, error: "Noto'g'ri aksessuar" });
      const on = !!b.on, outfit = { ...(p.outfit || {}) };
      if (on && !owned(p)[it]) {                                            // pullik bo'lsa — yulduz evaziga ochiladi
        const u = (await db('GET', 'users/' + req.uid)) || {};
        if ((u.stars || 0) < a.price) return res.json({ ok: false, error: `Yulduz yetmaydi: ${u.stars || 0}/${a.price} ⭐` });
        await db('PATCH', 'users/' + req.uid, { stars: (u.stars || 0) - a.price });
        patch.owned = { ...(p.owned || {}), [it]: true };
      }
      outfit[it] = on; patch.outfit = outfit;
    }
    if (!Object.keys(patch).length) return res.json({ ok: false, error: "O'zgarish yo'q" });
    await db('PATCH', 'pets/' + req.uid, patch);
    res.json({ ok: true, pet: view({ ...p, ...patch }) });
  }));

  // 🍪 Shirinlik berish
  app.post('/api/pet/feed', needAuth, wrap(async (req, res) => {
    const f = FOODS[String(req.body.food || '')]; if (!f) return res.json({ ok: false, error: "Noto'g'ri taom" });
    if (locks.has(req.uid)) return res.json({ ok: false, error: 'Bir lahza...' });
    locks.add(req.uid);
    try {
      const [p0, u] = await Promise.all([db('GET', 'pets/' + req.uid), db('GET', 'users/' + req.uid)]);
      const p = p0 || {}, stars = (u && u.stars) || 0;
      if (stars < f.cost) return res.json({ ok: false, error: `Yulduz yetmaydi: ${stars}/${f.cost} ⭐` });
      const energy = clamp(energyNow(p) + f.gain, 0, 100), d = day();
      const used = p.feedDay === d ? (p.feedRewards || 0) : 0;
      const reward = used < FEED_REWARD_PER_DAY ? FEED_REWARD : 0;
      const upd = { stars: stars - f.cost };
      if (reward) { upd.bonus = (u.bonus || 0) + reward; upd.power = (u.power || 0) + reward; }
      await Promise.all([
        db('PATCH', 'users/' + req.uid, upd),
        db('PATCH', 'pets/' + req.uid, { energy, energyAt: Date.now(), feedDay: d, feedRewards: used + (reward ? 1 : 0), feeds: (p.feeds || 0) + 1 })
      ]);
      res.json({ ok: true, energy, stars: upd.stars, reward, power: (u.power || 0) + reward, rewardLeft: Math.max(0, FEED_REWARD_PER_DAY - used - (reward ? 1 : 0)), food: { name: f.name, icon: f.icon } });
    } finally { locks.delete(req.uid); }
  }));

  // Ustiga bosilganda: ba'zan haqiqiy +5 ⭐ topib beradi
  const lastPoke = new Map();
  app.post('/api/pet/poke', needAuth, wrap(async (req, res) => {
    const now = Date.now(); if (now - (lastPoke.get(req.uid) || 0) < 2500) return res.json({ ok: true, granted: 0 });
    lastPoke.set(req.uid, now);
    if (Math.random() >= POKE_CHANCE) return res.json({ ok: true, granted: 0 });
    const [p0, u] = await Promise.all([db('GET', 'pets/' + req.uid), db('GET', 'users/' + req.uid)]);
    const p = p0 || {}, d = day(), n = p.pokeDay === d ? (p.pokeStars || 0) : 0;
    if (!u || n >= POKE_PER_DAY) return res.json({ ok: true, granted: 0 });
    await Promise.all([db('PATCH', 'users/' + req.uid, { stars: (u.stars || 0) + POKE_STARS }), db('PATCH', 'pets/' + req.uid, { pokeDay: d, pokeStars: n + 1 })]);
    res.json({ ok: true, granted: POKE_STARS, stars: (u.stars || 0) + POKE_STARS });
  }));

  // 🎁 Qahramon orqali tabrik yuborish → do'stga bot xabari
  app.post('/api/pet/greet', needAuth, wrap(async (req, res) => {
    const to = cleanId(req.body.to);
    if (!to || to === req.uid) return res.json({ ok: false, error: "Bu do'stingiz emas" });
    const [target, sender, p0] = await Promise.all([db('GET', 'users/' + to), db('GET', 'users/' + req.uid), db('GET', 'pets/' + req.uid)]);
    if (!target || !target.name) return res.json({ ok: false, error: 'Foydalanuvchi topilmadi' });
    const p = p0 || {}, d = day(), today = (p.greets && p.greets[d]) || {};
    if (today[to]) return res.json({ ok: false, error: "Bugun bu do'stingizga tabrik yuborgansiz. Ertaga yana urinib ko'ring 🎄" });
    if (Object.keys(today).length >= 10) return res.json({ ok: false, error: "Kuniga 10 tagacha tabrik yuborish mumkin" });
    if (limited('pg' + req.uid, 12, 3600e3)) return res.json({ ok: false, error: "Birozdan keyin urinib ko'ring" });
    await db('PUT', `pets/${req.uid}/greets/${d}`, { ...today, [to]: Date.now() });
    const type = view(p).type, name = (sender && sender.name) || 'Do\'stingiz';
    let delivered = true;
    try { await bot.telegram.sendMessage(to, `${EMOJI[type] || '⛄'} <b>${esc(name)}</b>ning qahramoni sizning archangizga mehmonga keldi va sizga tabrik qoldirdi! ✨`, { parse_mode: 'HTML', ...openBtn('🎄 Archamni ochish') }); }
    catch (e) { delivered = false; }
    res.json({ ok: true, delivered });
  }));

  // 👑 Admin: maxsus shaffof PNG qahramon (faqat Ega)
  app.post('/api/pet/admin/png', needAuth, wrap(async (req, res) => {
    if (uidOf(req) !== OWNER && req.uid !== OWNER) return res.status(403).json({ ok: false, error: 'Faqat Ega uchun' });
    const url = String(req.body.url || '').trim();
    if (url && !/^https:\/\/[^\s"'<>]{6,500}$/i.test(url)) return res.json({ ok: false, error: "Havola https:// bilan boshlansin" });
    await db('PUT', 'config/petPng', url || null);
    res.json({ ok: true, url });
  }));
};
