/* =====================================================
   QALB ARCHASI — app.js
   Firebase Realtime Database (REST + jonli oqim), 3 mavzu,
   Qalb Chirog'i (streak), test, Juftlik Ko'prigi, maktublar,
   Olam Reytingi, Qalb Pasporti, Telegram / Instagram Story
   ===================================================== */

/* ---------- Telegram ---------- */
const tg = window.Telegram && Telegram.WebApp;
if (tg) {
  tg.ready(); tg.expand();
  try { tg.setHeaderColor('#0b1030'); tg.setBackgroundColor('#0b1030'); } catch (e) {}
}
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const U = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) || { id: 'demo1', first_name: 'Mehmon' };
const me = {
  id: String(U.id),
  name: ((U.first_name || '') + ' ' + (U.last_name || '')).trim() || 'Mehmon',
  photo: U.photo_url || '',
  username: U.username || ''
};
const params = new URLSearchParams(location.search);
let cfg = {};
let zoom = 1;
let cur = null;          // hozir ko'rilayotgan archa
let meData = {};         // mening users/{id} yozuvim

/* ---------- Ma'lumotlar ---------- */
const QS = [
  { q: "Dam olish kuni sizga eng yoqimli nima?", o: ["Uyda kino va choy", "Sayohat", "Do'stlar davrasi", "Yolg'iz sukunat"] },
  { q: "Siz uchun eng qadrli narsa?", o: ["Oila", "Erkinlik", "Sadoqat", "Muvaffaqiyat"] },
  { q: "Xafa bo'lsangiz nima qilasiz?", o: ["Jim qolaman", "Gaplashib yengillashaman", "Musiqa tinglayman", "Uxlayman"] },
  { q: "Qaysi fasl qalbingizga yaqin?", o: ["Bahor", "Yoz", "Kuz", "Qish"] },
  { q: "Sevgida eng muhim narsa?", o: ["Ishonch", "Hurmat", "Iliq so'zlar", "Birga vaqt o'tkazish"] },
  { q: "Hayotdagi eng katta orzuingiz?", o: ["Baxtli oila", "Katta muvaffaqiyat", "Dunyo bo'ylab sayohat", "Tinch hayot"] },
  { q: "Do'stda eng yoqadigan sifat?", o: ["Samimiylik", "Hazil tuyg'usi", "Sirni saqlash", "Doim yonida bo'lish"] },
  { q: "Tunda ko'proq nima qilasiz?", o: ["Kitob o'qiyman", "Telefonda vaqt o'tkazaman", "Osmonga qarab o'ylayman", "Erta uxlayman"] },
  { q: "Qaysi so'z sizni ko'proq tasvirlaydi?", o: ["Mehribon", "Jasur", "Sirli", "Quvnoq"] },
  { q: "Sizni nima eng ko'p kuldiradi?", o: ["Do'stlar hazili", "Bolalik xotiralari", "Qiziq videolar", "Kichik quvonchlar"] }
];
// Har bir javob [Sadoqat, Sirli olam, Mehr] ballari (0..3) — Qalb Pasporti uchun
const QW = [
  [[1, 1, 2], [0, 2, 1], [2, 0, 3], [1, 3, 1]],
  [[3, 0, 3], [0, 3, 1], [3, 1, 2], [1, 2, 0]],
  [[1, 3, 0], [2, 0, 3], [1, 2, 2], [0, 2, 1]],
  [[2, 1, 3], [1, 0, 2], [1, 3, 1], [2, 2, 1]],
  [[3, 1, 1], [2, 1, 2], [1, 0, 3], [2, 0, 3]],
  [[3, 0, 3], [0, 2, 0], [0, 3, 1], [2, 2, 2]],
  [[2, 0, 3], [0, 1, 2], [2, 3, 1], [3, 0, 2]],
  [[1, 2, 1], [0, 1, 0], [1, 3, 2], [1, 0, 1]],
  [[2, 0, 3], [1, 1, 0], [0, 3, 0], [1, 0, 2]],
  [[2, 0, 2], [1, 2, 3], [0, 1, 1], [1, 1, 3]]
];
const FL = [null,
  { n: "Pastki shoxlar", r: "Yangi Tanish" },
  { n: "O'rta shoxlar", r: "Yaqin Do'st" },
  { n: "Yuqori shoxlar", r: "Sirdosh" },
  { n: "Oltin Yulduz", r: "Qalb Kaliti Egasi" }
];
const floorOf = s => s <= 30 ? 1 : s <= 60 ? 2 : s <= 85 ? 3 : 4;
const THEMES = ['night', 'sakura', 'neon'];
const THEME_NAMES = { night: 'Tungi Sehr', sakura: 'Sakura Bahori', neon: 'Kosmik Neon' };

/* ---------- Yordamchilar ---------- */
const D = {
  async g(p) {
    const r = await fetch(`${cfg.db}/${p}.json`);
    const j = await r.json();
    if (j && typeof j === 'object' && j.error) throw new Error(j.error);
    return j;
  },
  async p(p, v) { await fetch(`${cfg.db}/${p}.json`, { method: 'PUT', body: JSON.stringify(v) }); },
  async u(p, v) { await fetch(`${cfg.db}/${p}.json`, { method: 'PATCH', body: JSON.stringify(v) }); },
  async a(p, v) { const r = await fetch(`${cfg.db}/${p}.json`, { method: 'POST', body: JSON.stringify(v) }); return (await r.json()).name; }
};
const link = p => `https://t.me/${cfg.bot}?start=${p}`;
const shareLink = (url, text) => {
  const u = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  if (tg) tg.openTelegramLink(u); else window.open(u);
};
const notify = b => fetch('/api/notify', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ initData: tg ? tg.initData : '', ...b })
}).catch(() => {});
const haptic = (t = 'medium') => { try { tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred(t); } catch (e) {} };
const avInner = u => u && u.photo ? `<img src="${esc(u.photo)}" alt="">` : esc(((u && u.name) || '?')[0].toUpperCase());
const avEl = (u, s) => `<span class="av" style="width:${s}px;height:${s}px;font-size:${Math.round(s * .45)}px">${avInner(u)}</span>`;
const pad = n => String(n).padStart(2, '0');
function ymd(off = 0) {
  const d = new Date(); d.setDate(d.getDate() + off);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const effStreak = u => (u && u.lastLit && (u.lastLit === ymd() || u.lastLit === ymd(-1))) ? (u.streak || 0) : 0;
const glowOf = s => s >= 14 ? 3 : s >= 7 ? 2 : s >= 1 ? 1 : 0;

let toastTimer;
function toast(msg, long) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.toggle('long', !!long);
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), long ? 6500 : 2200);
}
function openModal(id) { $('#' + id).classList.remove('hidden'); }
function closeModals() { $$('.modal').forEach(m => m.classList.add('hidden')); }
function show(name) {
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));
  if (['home', 'rank', 'letters', 'passport'].includes(name)) {
    $$('.nav button').forEach(b => b.classList.toggle('on', b.dataset.go === name));
  }
  window.scrollTo(0, 0);
}
const isActive = n => { const e = $('#screen-' + n); return e && e.classList.contains('active'); };

function tier(rank, u) {
  if (rank >= 1 && rank <= 10) return { k: 'gold', n: "Oltin Yulduz · Oltin va Olmos qavat", i: '⭐' };
  if (u && Date.now() - (u.createdAt || 0) < 172800000) return { k: 'bronze', n: "Bronza / Shamchiroq qavati", i: '🕯️' };
  if (rank <= 100) return { k: 'ruby', n: "Yoqut qavat", i: '❤️' };
  if (rank <= 1000) return { k: 'emerald', n: "Zumrad qavat", i: '💚' };
  return { k: 'violet', n: "Binafsha qavat", i: '💜' };
}
async function updatePower(oid) {
  const [v, l, u] = await Promise.all([D.g('visits/' + oid), D.g('likes/' + oid), D.g('users/' + oid)]);
  const p = Object.values(v || {}).reduce((a, x) => a + (x.score || 0), 0) + Object.keys(l || {}).length * 10 + ((u && u.bonus) || 0);
  await D.u('users/' + oid, { power: p });
  return p;
}
const getQs = cs => {
  const a = QS.map((q, k) => ({ q: q.q, o: q.o, a: cs.answers[k] }));
  if (cs.custom) a.push({ q: cs.custom.q, o: cs.custom.o, a: cs.custom.a });
  return a;
};
// Ichki dunyo foizlari (javoblaringizdan)
function traits(answers) {
  const sum = [0, 0, 0];
  (answers || []).forEach((a, q) => { const w = QW[q] && QW[q][a]; if (w) { sum[0] += w[0]; sum[1] += w[1]; sum[2] += w[2]; } });
  return sum.map(v => Math.round(20 + (v / 30) * 80));
}

/* ---------- Jonli oqim (Firebase REST streaming) ---------- */
const LIVE = {};
function watch(key, path, cb) {
  if (typeof EventSource === 'undefined') return;
  if (LIVE[key] && LIVE[key].path === path) return;
  if (LIVE[key]) LIVE[key].es.close();
  let first = true, t;
  const es = new EventSource(`${cfg.db}/${path}.json`);
  const h = () => { if (first) { first = false; return; } clearTimeout(t); t = setTimeout(cb, 700); };
  es.addEventListener('put', h);
  es.addEventListener('patch', h);
  es.onerror = () => {};
  LIVE[key] = { es, path };
}

/* ---------- Mavzu va effektlar ---------- */
function getTheme() { try { return localStorage.getItem('qa_theme') || 'night'; } catch (e) { return 'night'; } }
function setTheme(t) {
  if (!THEMES.includes(t)) t = 'night';
  document.body.dataset.theme = t;
  try { localStorage.setItem('qa_theme', t); } catch (e) {}
  try { const c = { night: '#0b1030', sakura: '#4a2480', neon: '#04010d' }[t]; tg && tg.setHeaderColor(c); tg && tg.setBackgroundColor(c); } catch (e) {}
  buildFx();
  if (cur) renderTree(cur.vs);
  const pt = $('#ppTheme'); if (pt) pt.textContent = THEME_NAMES[t];
}
function buildFx() {
  const fx = $('#fx'); fx.innerHTML = '';
  const th = document.body.dataset.theme;
  for (let i = 0; i < 28; i++) {
    const p = document.createElement('i'); p.className = 'fx-p';
    const z = th === 'sakura' ? 9 + Math.random() * 9 : th === 'neon' ? 2 + Math.random() * 4 : 2 + Math.random() * 5;
    p.style.cssText = `left:${Math.random() * 100}%;width:${z}px;height:${th === 'sakura' ? z * .75 : z}px;animation-duration:${(th === 'sakura' ? 9 : 6) + Math.random() * 10}s;animation-delay:-${Math.random() * 14}s;opacity:${.45 + Math.random() * .5}`;
    fx.appendChild(p);
  }
}

/* ---------- Archa chizish ---------- */
const CONE = { ay: 100, by: 640, hb: 160 };
const hwAt = y => CONE.hb * (y - CONE.ay) / (CONE.by - CONE.ay);
const LAYERS = [[100, 185], [150, 245], [205, 305], [260, 365], [315, 425], [370, 485], [425, 545], [480, 605], [535, 652]];
const SLOTS = [
  { f: 4, y: 200, r: 16, xs: [178, 222] },
  { f: 3, y: 330, r: 15, xs: [145, 200, 255] },
  { f: 2, y: 440, r: 15, xs: [105, 152, 200, 248, 295] },
  { f: 1, y: 555, r: 15, xs: [85, 130, 175, 225, 270, 315] }
];
const BULB = {
  night: ['#ff4d6d', '#ffd36b', '#4dd2ff', '#b57bff', '#5dffa0', '#ff9f43'],
  sakura: ['#ffffff', '#ffe0ee', '#fff3b0', '#ff8fba', '#ffc2da'],
  neon: ['#18e6ff', '#ff3fb4', '#ffffff', '#7a5bff', '#5dffea']
};
const fillOf = (f, i) => f === 4 ? 'bGold' : f === 3 ? 'bRuby' : f === 2 ? (i % 2 ? 'bBlue' : 'bEmer') : (i % 2 ? 'bViolet' : 'bBronze');
const strokeOf = f => f >= 3 ? '#ffd36b' : '#dfe6ff';

function layerGeom(yt, yb) {
  const hwt = hwAt(yt), hwb = hwAt(yb) + 8;
  const n = Math.max(2, Math.round(hwb * 2 / 40)), sw = (2 * hwb) / n;
  let d = `M${(200 - hwt).toFixed(1)} ${yt} L${(200 + hwt).toFixed(1)} ${yt} L${(200 + hwb).toFixed(1)} ${yb - 6}`;
  const dots = [];
  for (let i = 0; i < n; i++) {
    const xs = 200 + hwb - sw * i, x1 = xs - sw, cx = xs - sw / 2;
    d += ` Q${cx.toFixed(1)} ${yb + 14} ${x1.toFixed(1)} ${yb - 6}`;
    [.25, .75].forEach(u => dots.push([
      (1 - u) * (1 - u) * xs + 2 * (1 - u) * u * cx + u * u * x1,
      (1 - u) * (1 - u) * (yb - 6) + 2 * (1 - u) * u * (yb + 14) + u * u * (yb - 6)
    ]));
  }
  return { d: d + ' Z', dots };
}
function ballsSVG(vs) {
  const fl = { 1: [], 2: [], 3: [], 4: [] };
  Object.entries(vs || {}).forEach(([k, v]) => fl[floorOf(v.score || 0)].push({ k, ...v }));
  Object.values(fl).forEach(a => a.sort((x, y) => (y.score || 0) - (x.score || 0)));
  let s = '', n = 0;
  const dy = [0, 8, -4, 8, 0, -4];
  SLOTS.forEach(t => {
    const list = fl[t.f], cap = t.xs.length, over = list.length > cap;
    const showList = over ? list.slice(0, cap - 1) : list;
    showList.forEach((v, i) => {
      n++;
      const cx = t.xs[i], cy = t.y + dy[i], r = t.r, nm = esc((v.name || '').split(' ')[0].slice(0, 9));
      s += `<g class="ball" data-k="${esc(v.k)}" style="animation-delay:${(n % 5) * .4}s">`;
      if (t.f === 4) s += `<text x="${cx}" y="${cy - r - 2}" text-anchor="middle" font-size="16">👑</text>`;
      else s += `<line x1="${cx}" y1="${cy - r - 8}" x2="${cx}" y2="${cy - r}" stroke="#ffd36b" stroke-width="1.8"/><rect x="${cx - 3.5}" y="${cy - r - 11}" width="7" height="5" rx="2" fill="#ffd36b"/>`;
      s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${fillOf(t.f, i)})" stroke="${strokeOf(t.f)}" stroke-width="2.6"/>`;
      s += `<clipPath id="cp${n}"><circle cx="${cx}" cy="${cy}" r="${r - 3.5}"/></clipPath>`;
      s += v.photo
        ? `<image href="${esc(v.photo)}" x="${cx - r + 3.5}" y="${cy - r + 3.5}" width="${2 * r - 7}" height="${2 * r - 7}" clip-path="url(#cp${n})" preserveAspectRatio="xMidYMid slice"/>`
        : `<text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="#fff" font-size="${r}" font-weight="700">${esc((v.name || '?')[0].toUpperCase())}</text>`;
      s += `<ellipse cx="${cx - r * .38}" cy="${cy - r * .5}" rx="${r * .32}" ry="${r * .17}" fill="#fff" opacity=".3"/>`;
      s += `<text class="ball-name" x="${cx}" y="${cy + r + 10}">${nm}</text></g>`;
    });
    if (over) {
      const i = cap - 1, cx = t.xs[i], cy = t.y + dy[i];
      s += `<circle cx="${cx}" cy="${cy}" r="${t.r}" fill="#1a2250" stroke="#ffd36b" stroke-width="2.2"/><text x="${cx}" y="${cy + 4.5}" text-anchor="middle" fill="#ffd36b" font-size="12" font-weight="700">+${list.length - cap + 1}</text>`;
    } else {
      for (let i = showList.length; i < cap; i++) s += `<circle class="slot-empty" cx="${t.xs[i]}" cy="${t.y + dy[i]}" r="5.5"/>`;
    }
  });
  return s;
}
function renderTree(vs) {
  const th = document.body.dataset.theme;
  const cols = BULB[th] || BULB.night;
  let L = '', B = '', F = '', S = '';
  for (let i = LAYERS.length - 1; i >= 0; i--) {
    const g = layerGeom(LAYERS[i][0], LAYERS[i][1]);
    L += `<path class="layer-shade" d="${g.d}" transform="translate(0,5)"/><path class="layer" d="${g.d}"/><path class="layer-hi" d="${g.d}"/>`;
    g.dots.forEach(([x, y], j) => {
      const c = cols[(i + j) % cols.length];
      B += `<circle class="bulb" cx="${x.toFixed(1)}" cy="${(y + 2).toFixed(1)}" r="3.4" fill="${c}" style="color:${c};animation-delay:${((j * .31 + i * .17) % 2).toFixed(2)}s"/>`;
    });
    if (th === 'sakura') {
      const yt = LAYERS[i][0], yb = LAYERS[i][1];
      for (let k = 0; k < 4; k++) {
        const y = yt + (yb - yt) * (.25 + k * .18), hw = hwAt(y) * .78;
        const x = 200 + (((i * 37 + k * 53) % 100) / 50 - 1) * hw;
        F += `<circle class="blossom" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${3 + ((i + k) % 3)}" style="animation-delay:${((i + k) * .37 % 3).toFixed(2)}s"/>`;
      }
    }
  }
  for (let i = 0; i < 16; i++) S += `<circle class="sparkle" cx="${(i * 97 + 30) % 390 + 5}" cy="${(i * 53 + 20) % 620}" r="1.6" style="animation-delay:${(i * .23).toFixed(2)}s"/>`;
  $('#layers').innerHTML = L;
  $('#bulbs').innerHTML = B;
  $('#blossoms').innerHTML = F;
  $('#sparkles').innerHTML = S;
  $('#ornaments').innerHTML = ballsSVG(vs);
}
function applyZoom() {
  const e = $('#treeSvg');
  e.style.width = (zoom * 100) + '%';
  e.style.height = (zoom * 100) + '%';
}
function setZoom(d) { zoom = Math.min(3, Math.max(1, zoom + d)); applyZoom(); }

/* ---------- Boshlash ---------- */
async function init() {
  show('loading');
  try {
    cfg = await (await fetch('/config.json')).json();
    $('#who').innerHTML = avEl(me, 26) + esc(me.name.split(' ')[0]);
    const u = await D.g('users/' + me.id);
    if (!u) await D.p('users/' + me.id, { name: me.name, photo: me.photo, username: me.username, createdAt: Date.now(), power: 0 });
    else await D.u('users/' + me.id, { name: me.name, photo: me.photo, username: me.username });
    await refreshMe();

    const ref = params.get('ref') || '';
    const unlock = params.get('unlock');
    if (ref && unlock && ref !== me.id) D.p(`letters/${ref}/${unlock}/opened/${me.id}`, true);

    watch('users', 'users', () => {
      if (isActive('rank')) renderRank();
      if (isActive('passport')) renderPassport();
    });

    if (ref && ref !== me.id && ref !== '0') await openTree(ref); else await openTree(me.id);
  } catch (e) {
    reportError(e, 'init');
    $('#errText').textContent = (e && e.message ? e.message : 'Noma\'lum xato') + ' · baza: ' + (cfg.db || "BO'SH");
    show('error');
  }
}
async function refreshMe() {
  meData = (await D.g('users/' + me.id)) || {};
  $('#streakN').textContent = effStreak(meData);
}

/* ---------- Archa ekrani ---------- */
async function openTree(oid, silent) {
  if (!silent) { show('home'); $('#banner').textContent = 'Yuklanmoqda…'; }
  const own = oid === me.id;
  const [cs, ow, vs, lk, all, lt] = await Promise.all([
    D.g('castles/' + oid), D.g('users/' + oid), D.g('visits/' + oid),
    D.g('likes/' + oid), D.g('users'), D.g('letters/' + oid)
  ]);
  if (!cs || !ow) {
    if (own) return startSetup();
    toast("Bu archa hali bezatilmagan");
    return openTree(me.id);
  }
  const sorted = Object.entries(all || {}).sort((a, b) => (b[1].power || 0) - (a[1].power || 0));
  const rank = sorted.findIndex(x => x[0] === oid) + 1;
  const t = tier(rank, ow);
  const likes = Object.keys(lk || {}).length;
  const mine = !own && vs && vs[me.id];
  cur = { oid, own, cs, ow, vs: vs || {}, lt: Object.values(lt || {}), likes, rank, tier: t };

  watch('visits', 'visits/' + oid, () => { if (isActive('home') && cur && cur.oid === oid) openTree(oid, true); });

  $('#banner').textContent = `${own ? me.name : ow.name}ning archasi`;
  $('#treeWrap').dataset.glow = glowOf(effStreak(ow));
  renderTree(cur.vs);
  applyZoom();
  $('#homeInfo').textContent = `${t.i} ${rank ? rank + "-o'rin · " : ''}${t.n} · ⚡ ${ow.power || 0} · 👥 ${Object.keys(cur.vs).length}`;
  $('#ownActions').hidden = !own;
  $('#visitActions').hidden = own;
  if (own) { meData = ow; $('#streakN').textContent = effStreak(ow); renderLantern(ow); }
  else {
    $('#lightN').textContent = likes;
    $('#btnTest').textContent = mine ? '🎯 Testni qayta yechish' : '🎯 Testni yechish';
    const mr = $('#mineResult');
    mr.hidden = !mine;
    if (mine) mr.textContent = `Sizning natijangiz: ${mine.score}% · ${FL[floorOf(mine.score)].r}`;
  }
  // Juftlik Ko'prigi
  const bc = $('#bridgeCard');
  bc.hidden = true;
  if (mine && mine.score >= 85) {
    const back = await D.g(`visits/${me.id}/${oid}`);
    if (back && back.score >= 85) {
      $('#bridgeMe').innerHTML = avInner(me);
      $('#bridgeThem').innerHTML = avInner(ow);
      bc.hidden = false;
    }
  }
}

/* ---------- Qalb Chirog'i (streak) ---------- */
function renderLantern(u) {
  const s = effStreak(u), today = ymd(), lit = u.lastLit === today;
  $('#lanternTitle').textContent = `Qalb Chirog'i · ${s} kun`;
  $('#lanternSub').textContent = lit ? "Bugun yoqildi. Ertaga yana keling!" : "Har kuni yoqing: archa porlaydi, +50 ball.";
  const b = $('#btnLantern');
  b.classList.toggle('done', lit);
  b.textContent = lit ? "✅ Bugun yoqildi" : "🔥 Qalb Chirog'ini Yoqish";
  let w = '';
  for (let i = 6; i >= 0; i--) {
    const d = ymd(-i), on = (u.lit && u.lit[d]) || (i === 0 && lit);
    w += `<span class="wd${on ? ' on' : ''}${i === 0 ? ' today' : ''}"></span>`;
  }
  $('#weekDots').innerHTML = w;
}
async function lightLantern() {
  const u = (await D.g('users/' + me.id)) || {};
  const today = ymd();
  if (u.lastLit === today) { toast("Bugun chiroq allaqachon yoqilgan 🔥"); return; }
  const streak = u.lastLit === ymd(-1) ? (u.streak || 0) + 1 : 1;
  await D.u('users/' + me.id, { streak, lastLit: today, bestStreak: Math.max(u.bestStreak || 0, streak), bonus: (u.bonus || 0) + 50 });
  await D.p(`users/${me.id}/lit/${today}`, true);
  await updatePower(me.id);
  haptic('heavy');
  const burst = $('#lanternBurst');
  $('#burstTxt').textContent = `+50 · ${streak} kun`;
  burst.hidden = false;
  burst.style.animation = 'none'; void burst.offsetWidth; burst.style.animation = '';
  setTimeout(() => { burst.hidden = true; }, 1900);
  if (cur && cur.own) await openTree(me.id, true); else await refreshMe();
}

/* ---------- Sharcha oynasi ---------- */
function showBall(k) {
  const v = cur && cur.vs[k];
  if (!v) return;
  const f = floorOf(v.score || 0);
  $('#ballAv').innerHTML = avInner(v);
  $('#ballName').textContent = v.name || '';
  $('#ballScore').textContent = (v.score || 0) + '%';
  $('#ballBadge').textContent = `${FL[f].n} · ${FL[f].r}`;
  const lt = cur.lt.filter(l => l.fromId === k && !l.anon).sort((a, b) => b.time - a.time)[0];
  $('#ballLetter').innerHTML = lt
    ? `<div class="glass letter"><div class="mut">💌 Qalb Maktubi</div><p>${esc(lt.text)}</p></div>`
    : `<p class="mut center">Ochiq maktub qoldirilmagan.</p>`;
  const bv = $('#ballVisit');
  bv.hidden = k === me.id;
  bv.dataset.k = k;
  openModal('m-ball');
}

/* ---------- Savollarni belgilash ---------- */
let SA = [];
function startSetup() {
  SA = [];
  show('setup');
  $('#setupMain').hidden = false; $('#setupCustom').hidden = true;
  renderSetup(0);
}
function renderSetup(i) {
  if (i >= QS.length) { $('#setupMain').hidden = true; $('#setupCustom').hidden = false; window.scrollTo(0, 0); return; }
  const q = QS[i];
  $('#setupStep').textContent = `Savol ${i + 1} / ${QS.length}`;
  $('#setupBar').style.width = ((i / QS.length) * 100) + '%';
  $('#setupQ').textContent = q.q;
  $('#setupOpts').innerHTML = q.o.map((o, k) => `<button class="opt${SA[i] === k ? ' sel' : ''}" data-k="${k}">${esc(o)}</button>`).join('');
  const back = $('#setupBack');
  back.hidden = i === 0 && !(cur && cur.cs) && !meData.hasCastle;
  back.textContent = i === 0 ? 'Bekor qilish' : '← Orqaga';
  back.dataset.i = i;
  $('#setupOpts').onclick = e => {
    const b = e.target.closest('.opt'); if (!b) return;
    SA[i] = parseInt(b.dataset.k, 10);
    renderSetup(i + 1);
  };
}
async function saveTree() {
  const cq = $('#cq').value.trim();
  const o = [$('#co0').value.trim(), $('#co1').value.trim(), $('#co2').value.trim()].filter(Boolean);
  const cs = { answers: SA, createdAt: Date.now() };
  if (cq && o.length >= 2) cs.custom = { q: cq, o, a: Math.min(parseInt($('#ca').value, 10), o.length - 1) };
  show('loading');
  await D.p('castles/' + me.id, cs);
  await D.u('users/' + me.id, { hasCastle: true });
  toast("Archangiz tayyor! 🎄");
  openTree(me.id);
}

/* ---------- Test ---------- */
let T = null;
async function startTest(oid) {
  const cs = await D.g('castles/' + oid);
  if (!cs) return toast("Archa topilmadi");
  T = { oid, qs: getQs(cs), i: 0, ok: 0 };
  show('test');
  renderTest();
}
function renderTest() {
  const { qs, i } = T, q = qs[i];
  $('#testStep').textContent = `Savol ${i + 1} / ${qs.length}`;
  $('#testBar').style.width = ((i / qs.length) * 100) + '%';
  $('#testQ').textContent = q.q;
  $('#testOpts').innerHTML = q.o.map((o, k) => `<button class="opt" data-k="${k}">${esc(o)}</button>`).join('');
  $('#testOpts').onclick = e => { const b = e.target.closest('.opt'); if (b) answer(parseInt(b.dataset.k, 10)); };
}
async function answer(k) {
  if (k === T.qs[T.i].a) T.ok++;
  T.i++;
  if (T.i < T.qs.length) return renderTest();
  const score = Math.round((T.ok / T.qs.length) * 100), oid = T.oid;
  show('loading');
  const prev = await D.g(`visits/${oid}/${me.id}`);
  const best = Math.max(prev ? prev.score || 0 : 0, score);
  await D.p(`visits/${oid}/${me.id}`, { name: me.name, photo: me.photo, score: best, time: Date.now() });
  await updatePower(oid);
  notify({ ownerId: oid, type: 'test', score });
  const f = floorOf(best);
  $('#resScore').textContent = score + '%';
  $('#resFloor').textContent = `🎄 ${FL[f].n}`;
  $('#resText').innerHTML = `Siz bu archada <b>«${FL[f].r}»</b> bo'ldingiz!`;
  $('#btnResLetter').dataset.oid = oid;
  $('#btnResBack').dataset.oid = oid;
  show('result');
  haptic('light');
}
async function lightTree(oid) {
  await D.p(`likes/${oid}/${me.id}`, true);
  await updatePower(oid);
  notify({ ownerId: oid, type: 'light' });
  toast('✨ Nur yoqildi!');
  openTree(oid, true);
}

/* ---------- Maktublar ---------- */
let letterTarget = null;
function writeLetter(oid) {
  letterTarget = oid;
  $('#lt').value = ''; $('#anon').checked = false;
  openModal('m-letter');
}
async function sendLetter() {
  const text = $('#lt').value.trim();
  if (!text) return toast("Maktub bo'sh");
  await D.a(`letters/${letterTarget}`, { fromId: me.id, name: me.name, photo: me.photo, anon: $('#anon').checked, text, time: Date.now() });
  notify({ ownerId: letterTarget, type: 'letter' });
  closeModals(); toast('Maktub yuborildi 💌');
}
async function lettersView() {
  show('letters');
  const box = $('#letterList');
  box.innerHTML = '<div class="load"><div class="spinner"></div></div>';
  const L = await D.g('letters/' + me.id);
  const list = Object.entries(L || {}).sort((a, b) => b[1].time - a[1].time);
  if (!list.length) { box.innerHTML = `<div class="card glass center"><p>Hozircha maktub yo'q.</p><p class="mut">Archangizni ulashing, do'stlaringiz yozadi!</p><button class="btn gold" data-act="share">Ulashish</button></div>`; return; }
  box.innerHTML = list.map(([k, l]) => {
    const n = Object.keys(l.opened || {}).length, hidden = l.anon && n < 2;
    return `<div class="glass letter"><div class="letter-head">${hidden ? '<span class="av">?</span>' : avEl(l, 38)}<b>${hidden ? 'Anonim muallif 🔒' : esc(l.name) + (l.anon ? ' (anonim edi)' : '')}</b></div><p>${esc(l.text)}</p>${hidden ? `<div class="mut">Muallifni ochish: ${n}/2 do'st archangizga kirdi</div><button class="btn" data-unlock="${esc(k)}">🔓 2 ta do'stga ulashish</button>` : ''}</div>`;
  }).join('');
}

/* ---------- Juftlik sandig'i ---------- */
async function openChest() {
  const pair = [me.id, cur.oid].sort().join('_');
  const C = await D.g('chests/' + pair);
  const list = Object.values(C || {}).sort((a, b) => b.time - a.time);
  $('#chestList').innerHTML = list.map(c => `<div class="glass letter"><b>${esc(c.name)}</b><p>${esc(c.text)}</p></div>`).join('') || '<p class="mut">Sandiq hali bo\'sh.</p>';
  $('#chestText').value = '';
  openModal('m-chest');
}
async function addMemory() {
  const text = $('#chestText').value.trim();
  if (!text) return;
  await D.a('chests/' + [me.id, cur.oid].sort().join('_'), { name: me.name, text, time: Date.now() });
  openChest();
}

/* ---------- Olam Reytingi ---------- */
async function rankView() { show('rank'); await renderRank(); }
async function renderRank() {
  const all = await D.g('users');
  const sorted = Object.entries(all || {}).sort((a, b) => (b[1].power || 0) - (a[1].power || 0));
  let html = '', last = '';
  sorted.slice(0, 100).forEach(([id, u], i) => {
    const t = tier(i + 1, u);
    if (t.k !== last) { html += `<div class="tierh t-${t.k}">${t.i} ${t.n}</div>`; last = t.k; }
    html += `<div class="glass row ${t.k}" data-oid="${esc(id)}"><span class="rk">${i + 1}</span>${avEl(u, 40)}<span class="nm">${esc(u.name)}${i < 10 ? ` <span class="badge">${i % 2 ? 'Qalblar Qirolichasi' : 'Qalblar Qiroli'}</span>` : ''}</span><b class="t-${t.k}">${u.power || 0}</b></div>`;
  });
  $('#rankList').innerHTML = html || '<p class="mut center">Hozircha hech kim yo\'q.</p>';
  const mi = sorted.findIndex(x => x[0] === me.id);
  const mt = mi >= 0 ? tier(mi + 1, sorted[mi][1]) : null;
  $('#myRank').innerHTML = mi >= 0
    ? `${avEl(me, 46)}<div style="flex:1"><b>${esc(me.name)}</b><br><span class="badge t-${mt.k}">${mt.i} ${mi + 1}-o'rin · ${mt.n}</span></div><b class="t-${mt.k}">${sorted[mi][1].power || 0}</b>`
    : '';
  $('#myRank').onclick = () => openTree(me.id);
}

/* ---------- Qalb Pasporti ---------- */
async function passportView() { show('passport'); await renderPassport(); }
async function passportData() {
  const [cs, u, vs, all] = await Promise.all([D.g('castles/' + me.id), D.g('users/' + me.id), D.g('visits/' + me.id), D.g('users')]);
  const t3 = traits(cs && cs.answers);
  const scores = Object.values(vs || {}).map(v => v.score || 0);
  const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  const pct = [Math.round(scores.length ? t3[0] * .7 + avg * .3 : t3[0]), t3[1], t3[2]].map(v => Math.max(0, Math.min(100, v)));
  const sorted = Object.entries(all || {}).sort((a, b) => (b[1].power || 0) - (a[1].power || 0));
  const rank = sorted.findIndex(x => x[0] === me.id) + 1;
  return { has: !!cs, name: me.name, pct, streak: effStreak(u), power: (u && u.power) || 0, rank, friends: scores.length, tier: tier(rank, u || {}), user: u };
}
async function renderPassport() {
  const d = await passportData();
  $('#ppAvatar').innerHTML = avInner(me);
  $('#ppName').textContent = me.name;
  $('#ppTier').textContent = d.rank ? `${d.tier.i} ${d.tier.n}` : 'Yangi sayohatchi';
  const set = (id, v) => { $('#' + id).textContent = v + '%'; $('#' + id + 'Bar').style.width = v + '%'; };
  set('ppLoyalty', d.pct[0]); set('ppMystery', d.pct[1]); set('ppKind', d.pct[2]);
  $('#ppStreak').textContent = d.streak;
  $('#ppPower').textContent = d.power;
  $('#ppRank').textContent = d.rank || '—';
  $('#ppFriends').textContent = d.friends;
  $('#ppTheme').textContent = THEME_NAMES[document.body.dataset.theme];
  if (!d.has) toast("Avval savollarga javob bering — Pasport to'ladi");
}

/* ---------- Story rasmi (1080x1920 canvas) ---------- */
const PAL = {
  night: { sky: ['#05071a', '#151a4a', '#2b1b5a'], tree: ['#38b86b', '#0f5a35'], edge: '#0b3d24', star: '#ffd36b', acc: '#ffd36b', bulbs: ['#ff4d6d', '#ffd36b', '#4dd2ff', '#b57bff', '#5dffa0'], pot: '#b3122a', glow: 'rgba(255,233,160,.9)', panel: 'rgba(255,255,255,.12)' },
  sakura: { sky: ['#4a2480', '#a24a9a', '#ffbcd6'], tree: ['#ffc2da', '#e0568f'], edge: '#a8326a', star: '#fff0f6', acc: '#ffe3a6', bulbs: ['#ffffff', '#ffe0ee', '#fff3b0', '#ff8fba'], pot: '#f08ab0', glow: 'rgba(255,208,228,.9)', panel: 'rgba(255,255,255,.2)' },
  neon: { sky: ['#04010d', '#12043a', '#2a0a5e'], tree: ['#18e6ff', '#ff3fb4'], edge: '#bff6ff', star: '#a8f4ff', acc: '#18e6ff', bulbs: ['#18e6ff', '#ff3fb4', '#ffffff', '#7a5bff'], pot: '#5a1fa8', glow: 'rgba(24,230,255,.9)', panel: 'rgba(120,90,255,.18)' }
};
function rr(x, X, Y, W, H, R) {
  x.beginPath();
  x.moveTo(X + R, Y); x.lineTo(X + W - R, Y); x.quadraticCurveTo(X + W, Y, X + W, Y + R);
  x.lineTo(X + W, Y + H - R); x.quadraticCurveTo(X + W, Y + H, X + W - R, Y + H);
  x.lineTo(X + R, Y + H); x.quadraticCurveTo(X, Y + H, X, Y + H - R);
  x.lineTo(X, Y + R); x.quadraticCurveTo(X, Y, X + R, Y); x.closePath();
}
function drawBackground(x, P, th) {
  const g = x.createLinearGradient(0, 0, 0, 1920);
  g.addColorStop(0, P.sky[0]); g.addColorStop(.55, P.sky[1]); g.addColorStop(1, P.sky[2]);
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
  for (let i = 0; i < 170; i++) {
    x.globalAlpha = Math.random() * .7 + .15;
    if (th === 'sakura') {
      x.fillStyle = '#ffe0ee'; x.beginPath();
      x.ellipse(Math.random() * 1080, Math.random() * 1700, Math.random() * 9 + 4, Math.random() * 6 + 3, Math.random() * 3, 0, 7); x.fill();
    } else {
      x.fillStyle = th === 'neon' && i % 3 === 0 ? '#18e6ff' : '#fff';
      x.beginPath(); x.arc(Math.random() * 1080, Math.random() * 1700, Math.random() * 2.6 + .6, 0, 7); x.fill();
    }
  }
  x.globalAlpha = 1;
  x.fillStyle = th === 'neon' ? '#7a2cff' : '#fff6d6'; x.shadowColor = P.glow; x.shadowBlur = 60;
  x.beginPath(); x.arc(920, 190, 64, 0, 7); x.fill(); x.shadowBlur = 0;
}
function drawTreeShape(x, P, th) {
  const TR = [[560, 880, 230], [760, 1100, 330], [960, 1320, 430], [1160, 1540, 520]];
  for (let i = TR.length - 1; i >= 0; i--) {
    const [a, b, w] = TR[i];
    const gr = x.createLinearGradient(0, a, 0, b);
    gr.addColorStop(0, P.tree[0]); gr.addColorStop(1, P.tree[1]);
    x.fillStyle = gr; x.strokeStyle = P.edge; x.lineWidth = 6;
    x.shadowColor = th === 'neon' ? P.tree[0] : 'rgba(0,0,0,.5)'; x.shadowBlur = th === 'neon' ? 34 : 30;
    x.globalAlpha = th === 'neon' ? .78 : 1;
    x.beginPath(); x.moveTo(540, a); x.lineTo(540 + w, b);
    for (let k = 1; k <= 4; k++) x.quadraticCurveTo(540 + w - (w / 2) * (k - .5), b + 60, 540 + w - (w / 2) * k, b);
    x.closePath(); x.fill(); x.stroke(); x.shadowBlur = 0; x.globalAlpha = 1;
    for (let j = 0; j < 9; j++) {
      const u = j / 8, bx = 540 - w * .5 + u * w, by = b - 90 + Math.sin(u * Math.PI) * 50;
      x.fillStyle = P.bulbs[(i + j) % P.bulbs.length]; x.shadowColor = x.fillStyle; x.shadowBlur = 18;
      x.beginPath(); x.arc(bx, by, 11, 0, 7); x.fill();
    }
    x.shadowBlur = 0;
  }
  x.fillStyle = P.star; x.shadowColor = P.glow; x.shadowBlur = 60; x.beginPath();
  for (let i = 0; i < 10; i++) {
    const an = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 36 : 80;
    x[i ? 'lineTo' : 'moveTo'](540 + r * Math.cos(an), 540 + r * Math.sin(an));
  }
  x.closePath(); x.fill(); x.shadowBlur = 0;
  x.fillStyle = P.pot; x.strokeStyle = P.acc; x.lineWidth = 5;
  rr(x, 400, 1585, 280, 80, 20); x.fill(); x.stroke();
}
function bottomTexts(x, P, l1, l2) {
  x.textAlign = 'center';
  x.fillStyle = '#fff'; x.font = '700 52px sans-serif'; x.fillText(l1, 540, 1760);
  x.fillStyle = P.acc; x.font = '600 42px sans-serif'; x.fillText(l2, 540, 1830);
  x.fillStyle = 'rgba(255,255,255,.75)'; x.font = '34px sans-serif'; x.fillText('t.me/' + (cfg.bot || ''), 540, 1890);
}
async function makeCard(kind) {
  const th = document.body.dataset.theme, P = PAL[th];
  const c = $('#storyCanvas'), x = c.getContext('2d');
  x.clearRect(0, 0, 1080, 1920);
  drawBackground(x, P, th);
  x.textAlign = 'center';
  if (kind === 'passport') {
    const d = await passportData();
    x.fillStyle = P.acc; x.font = '800 88px sans-serif'; x.fillText('Qalb Pasporti', 540, 260);
    x.fillStyle = P.panel; x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 3;
    rr(x, 70, 340, 940, 1230, 56); x.fill(); x.stroke();
    x.fillStyle = '#1a2250'; x.strokeStyle = P.acc; x.lineWidth = 6;
    x.beginPath(); x.arc(200, 480, 80, 0, 7); x.fill(); x.stroke();
    x.fillStyle = P.acc; x.font = '800 80px sans-serif'; x.fillText((me.name[0] || '?').toUpperCase(), 200, 508);
    x.textAlign = 'left';
    x.fillStyle = '#fff'; x.font = '800 58px sans-serif'; x.fillText(me.name.slice(0, 20), 310, 470);
    x.fillStyle = P.acc; x.font = '600 36px sans-serif'; x.fillText(d.rank ? `${d.tier.i} ${d.rank}-o'rin` : 'Yangi sayohatchi', 310, 528);
    const rows = [['💎 Sadoqat', d.pct[0], 690], ['🌙 Sirli olam', d.pct[1], 860], ['💗 Mehr', d.pct[2], 1030]];
    rows.forEach(([lab, v, y]) => {
      x.fillStyle = '#fff'; x.font = '700 46px sans-serif'; x.textAlign = 'left'; x.fillText(lab, 130, y);
      x.textAlign = 'right'; x.fillStyle = P.acc; x.font = '800 50px sans-serif'; x.fillText(v + '%', 950, y);
      x.fillStyle = 'rgba(255,255,255,.22)'; rr(x, 130, y + 28, 820, 26, 13); x.fill();
      const gr = x.createLinearGradient(130, 0, 950, 0); gr.addColorStop(0, P.acc); gr.addColorStop(1, P.tree[1]);
      x.fillStyle = gr; rr(x, 130, y + 28, Math.max(26, 820 * v / 100), 26, 13); x.fill();
    });
    const st = [[d.streak, '🔥 Kun'], [d.power, '⚡ Quvvat'], [d.rank || '—', '👑 O\'rin'], [d.friends, '👥 Do\'st']];
    st.forEach(([v, l], i) => {
      const bx = 110 + i * 215;
      x.fillStyle = 'rgba(255,255,255,.14)'; rr(x, bx, 1190, 190, 190, 30); x.fill();
      x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '800 62px sans-serif'; x.fillText(String(v), bx + 95, 1285);
      x.font = '30px sans-serif'; x.fillStyle = 'rgba(255,255,255,.85)'; x.fillText(l, bx + 95, 1345);
    });
    x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.75)'; x.font = '34px sans-serif';
    x.fillText(`🎄 Qalb Archasi · ${THEME_NAMES[th]}`, 540, 1480);
    bottomTexts(x, P, 'Sening ichki dunyong qanday?', "Pasportingni ham yarat");
  } else {
    x.fillStyle = P.acc; x.font = '800 96px sans-serif'; x.fillText('Mening Archam', 540, 300);
    x.fillStyle = '#fff'; x.font = '600 56px sans-serif'; x.fillText(me.name.slice(0, 24), 540, 395);
    drawTreeShape(x, P, th);
    bottomTexts(x, P, 'Meni qanchalik taniysan?', "Archamga kir va sinab ko'r");
  }
  return new Promise(r => c.toBlob(r, 'image/png'));
}
async function uploadStory(blob) {
  const r = await fetch('/api/story', {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream', 'X-Init-Data': tg ? tg.initData : '' },
    body: blob
  });
  const j = await r.json();
  if (!j.url) throw new Error('upload');
  return j.url.startsWith('http') ? j.url : location.origin + j.url;
}

/* ---------- Telegram Story ---------- */
async function shareToTelegramStory(kind) {
  if (!(tg && typeof tg.shareToStory === 'function')) return toast('Telegramni yangilang');
  toast('Story tayyorlanmoqda…');
  let url;
  try { url = await uploadStory(await makeCard(kind)); }
  catch (e) {
    url = `${location.origin}/story/${me.id}.png`;                 // zaxira: serverdagi tayyor rasm
    try { await fetch(url, { method: 'HEAD' }); } catch (e2) {}
  }
  tg.shareToStory(url, {
    text: kind === 'passport' ? "Mening Qalb Pasportim 🪪 Seniki qanday?" : "Mening Archam 🎄 Meni qanchalik taniysan?",
    widget_link: { url: link('ref_' + me.id), name: "🎄 Archamga kirish" }
  });
}

/* ---------- Instagram Story ---------- */
async function shareToInstagramStory(kind) {
  const myLink = link('ref_' + me.id);
  try {
    try { await navigator.clipboard.writeText(myLink); }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = myLink; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
    }
    toast("✅ Havola nusxalandi! Instagram Story ochilganda Stikerlar bo'limidan «HAVOLA / LINK» ni tanlab joylang", true);
    const blob = await makeCard(kind);
    const f = new File([blob], 'qalb-archasi.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      await navigator.share({ files: [f] });
    } else if (tg && typeof tg.downloadFile === 'function') {
      let url;
      try { url = await uploadStory(blob); } catch (e) { url = `${location.origin}/story/${me.id}.png`; }
      tg.downloadFile({ url, file_name: 'qalb-archasi.png' });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'qalb-archasi.png';
      document.body.appendChild(a); a.click(); a.remove();
    }
  } catch (e) { toast('Bekor qilindi'); }
}

/* ---------- Tugmalarni ulash ---------- */
const SHARE_TXT = "Archamga kir — meni qanchalik taniysan? 🎄";
function bind() {
  $$('.nav button').forEach(b => b.onclick = () => {
    const t = b.dataset.go;
    if (t === 'home') openTree(me.id);
    else if (t === 'rank') rankView();
    else if (t === 'letters') lettersView();
    else passportView();
  });
  $('#btnRetry').onclick = init;
  $('#zoomIn').onclick = () => setZoom(.5);
  $('#zoomOut').onclick = () => setZoom(-.5);
  $('#btnLegend').onclick = () => openModal('m-legend');
  $$('[data-close]').forEach(b => b.onclick = closeModals);
  $$('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m) closeModals(); }));
  $('#btnTheme').onclick = () => openModal('m-theme');
  $$('[data-theme-pick]').forEach(b => b.onclick = () => { setTheme(b.dataset.themePick); closeModals(); haptic('light'); });
  $('#streakPill').onclick = () => {
    const s = effStreak(meData);
    toast(s ? `🔥 ${s} kunlik Qalb Chirog'i!` : "Chiroqni yoqing — ketma-ket kunlarni to'plang");
  };
  $('#ornaments').addEventListener('click', e => { const g = e.target.closest('.ball'); if (g) showBall(g.dataset.k); });

  $('#btnLantern').onclick = lightLantern;
  $('#btnShareFriends').onclick = () => shareLink(link('ref_' + me.id), SHARE_TXT);
  $('#btnIG').onclick = () => shareToInstagramStory('tree');
  $('#btnTG').onclick = () => shareToTelegramStory('tree');
  $('#btnEdit').onclick = startSetup;
  $('#btnTest').onclick = () => startTest(cur.oid);
  $('#btnLight').onclick = () => lightTree(cur.oid);
  $('#btnLetter').onclick = () => writeLetter(cur.oid);
  $('#btnBackMine').onclick = () => openTree(me.id);
  $('#btnChest').onclick = openChest;
  $('#btnAddMemory').onclick = addMemory;
  $('#btnSendLetter').onclick = sendLetter;
  $('#ballVisit').onclick = () => { const k = $('#ballVisit').dataset.k; closeModals(); openTree(k); };

  $('#setupBack').onclick = () => {
    const i = parseInt($('#setupBack').dataset.i, 10);
    if (i === 0) openTree(me.id); else { SA.pop(); renderSetup(i - 1); }
  };
  $('#customBack').onclick = () => { $('#setupCustom').hidden = true; $('#setupMain').hidden = false; SA.pop(); renderSetup(QS.length - 1); };
  $('#btnSaveTree').onclick = saveTree;
  $('#testCancel').onclick = () => openTree(T.oid);
  $('#btnResLetter').onclick = () => writeLetter($('#btnResLetter').dataset.oid);
  $('#btnResBack').onclick = () => openTree($('#btnResBack').dataset.oid);

  $('#btnPpTG').onclick = () => shareToTelegramStory('passport');
  $('#btnPpIG').onclick = () => shareToInstagramStory('passport');
  $('#btnPpShare').onclick = () => shareLink(link('ref_' + me.id), SHARE_TXT);

  $('#rankList').onclick = e => { const r = e.target.closest('.row'); if (r) openTree(r.dataset.oid); };
  $('#letterList').onclick = e => {
    const u = e.target.closest('[data-unlock]');
    if (u) shareLink(link(`u_${me.id}_${u.dataset.unlock}`), SHARE_TXT);
    if (e.target.closest('[data-act="share"]')) shareLink(link('ref_' + me.id), SHARE_TXT);
  };
}

/* ===== ADMIN + BUG TRACKER (client) ===== */
const OS = (() => {
  const u = navigator.userAgent;
  return /iPhone|iPad|iPod/i.test(u) ? 'iOS' : /Android/i.test(u) ? 'Android' : /Windows/i.test(u) ? 'Windows' : /Mac/i.test(u) ? 'macOS' : /Linux/i.test(u) ? 'Linux' : "noma'lum";
})();
const apiX = async (path, method = 'GET', body) => {
  const r = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Init-Data': tg ? tg.initData : '' },
    body: body ? JSON.stringify(body) : undefined
  });
  return r.json();
};
const curScreen = () => ((([...$$('.screen')].find(s => s.classList.contains('active'))) || {}).id || '').replace('screen-', '');

/* --- Bug tracker --- */
let _errCount = 0;
const _errSeen = new Set();
function fnFromStack(stack) {
  for (const l of String(stack || '').split('\n')) {
    if (!/app\.js/.test(l)) continue;
    const m = l.match(/at\s+(?:async\s+)?([^\s(]+)\s+\(/) || l.match(/^\s*([^@\s]+)@/);
    if (m && m[1] && !/^(Object|Promise|eval|Array|HTMLElement|HTMLButtonElement)/.test(m[1])) return m[1];
  }
  return "noma'lum";
}
function sendReport(payload) {
  try {
    return fetch('/api/report', {
      method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        initData: tg ? tg.initData : '',
        platform: `${tg && tg.platform ? tg.platform : 'web'}/${OS}`,
        tgVersion: tg ? tg.version : '',
        screen: curScreen(), theme: document.body.dataset.theme,
        ...payload
      })
    });
  } catch (e) {}
}
function reportError(err, fn, src, line, col) {
  try {
    const msg = err && err.message ? err.message : String(err);
    if (_errCount >= 5 || _errSeen.has(msg.slice(0, 80))) return;
    _errSeen.add(msg.slice(0, 80)); _errCount++;
    const stack = (err && err.stack) || '';
    sendReport({ type: 'error', msg, stack, fn: fn || fnFromStack(stack), src: src || '', line: line || '', col: col || '' });
  } catch (e) {}
}
window.onerror = (msg, src, line, col, err) => {
  if (/^Script error/i.test(String(msg)) && !err) return false;
  reportError(err || new Error(String(msg)), null, String(src || '').split('/').pop(), line, col);
  return false;
};
window.addEventListener('unhandledrejection', e => {
  const r = e.reason;
  reportError(r instanceof Error ? r : new Error(typeof r === 'string' ? r : JSON.stringify(r)));
});

/* --- Foydalanuvchi shikoyati --- */
function openReport() { $('#rpText').value = ''; openModal('m-report'); }
async function sendUserReport() {
  const t = $('#rpText').value.trim();
  if (t.length < 5) return toast('Muammoni batafsilroq yozing');
  await sendReport({ type: 'user', msg: t });
  closeModals();
  toast("Rahmat! Xabaringiz adminga yuborildi 🙏");
}

/* --- Admin --- */
async function afterInit() {
  try {
    const r = await apiX('/api/me');
    if (r.banned) return blockBanned();
    if (r.admin) $$('.js-admin').forEach(b => { b.hidden = false; });
  } catch (e) {}
}
function blockBanned() {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;z-index:999;background:#0b1030;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:30px';
  d.innerHTML = '<div style="font-size:64px">🚫</div><h2>Kirish cheklangan</h2><p style="opacity:.7">Qoidabuzarlik tufayli akkauntingiz bloklangan.</p>';
  document.body.appendChild(d);
}
const seenFmt = t => {
  if (!t) return 'kirmagan';
  const m = Math.round((Date.now() - t) / 60000);
  return m < 2 ? 'hozir' : m < 60 ? m + ' daq oldin' : m < 1440 ? Math.round(m / 60) + ' soat oldin' : Math.round(m / 1440) + ' kun oldin';
};
async function adminView() {
  show('admin');
  $('#admSearch').value = '';
  loadAdminStats();
  loadAdminUsers('');
}
async function loadAdminStats() {
  try {
    const s = await apiX('/api/admin/stats');
    $('#admUsers').textContent = s.users; $('#admToday').textContent = s.today;
    $('#admTests').textContent = s.tests; $('#admBanned').textContent = s.banned;
  } catch (e) { toast('Statistika yuklanmadi'); }
}
async function loadAdminUsers(q) {
  const box = $('#admList');
  try {
    const r = await apiX('/api/admin/users?q=' + encodeURIComponent(q));
    $('#admCount').textContent = `${r.total} ta natija${r.total > 50 ? ' (50 tasi ko\'rsatilgan)' : ''}`;
    box.innerHTML = r.list.map(u => `<div class="glass urow" data-id="${esc(u.id)}">
      <div class="urow-top">${avEl({ name: u.name }, 38)}<div class="urow-id"><b>${esc(u.name || '—')}</b><span class="mut">${u.username ? '@' + esc(u.username) + ' · ' : ''}${esc(u.id)} · 🔥${u.streak} · ${seenFmt(u.lastSeen)}</span></div>${u.banned ? '<span class="badge ban">BAN</span>' : ''}</div>
      <div class="urow-act"><input type="number" class="adm-pow" value="${u.power}" inputmode="numeric"><button class="mini" data-a="power">💾 Ball</button><button class="mini ${u.banned ? 'ok' : 'danger'}" data-a="ban" data-b="${u.banned ? 0 : 1}">${u.banned ? '✅ Ochish' : '🚫 Ban'}</button></div></div>`).join('') || '<p class="mut center">Hech kim topilmadi.</p>';
  } catch (e) { box.innerHTML = '<p class="mut center">Yuklanmadi: ' + esc(e.message) + '</p>'; }
}
async function sendBroadcast() {
  const btn = $('#bcSend'), t = $('#bcText').value.trim();
  if (!t) return toast("Xabar bo'sh");
  if (btn.dataset.sure !== '1') { btn.dataset.sure = '1'; btn.textContent = 'Ishonchingiz komilmi? Yana bosing'; setTimeout(() => { btn.dataset.sure = ''; btn.textContent = '📣 Hammaga yuborish'; }, 4000); return; }
  btn.dataset.sure = ''; btn.textContent = 'Yuborilmoqda…';
  try {
    const r = await apiX('/api/admin/broadcast', 'POST', { text: t });
    if (r.error) toast(r.error); else { toast(`📣 ${r.started} kishiga yuborilmoqda. Tugagach hisobot keladi`, true); closeModals(); }
  } catch (e) { toast('Xato: ' + e.message); }
  btn.textContent = '📣 Hammaga yuborish';
}
function bindAdmin() {
  $$('.js-report').forEach(b => b.onclick = openReport);
  $('#rpSend').onclick = sendUserReport;
  $$('.js-admin').forEach(b => b.onclick = adminView);
  $('#admBack').onclick = () => openTree(me.id);
  $('#admBroadcast').onclick = () => { $('#bcText').value = ''; openModal('m-broadcast'); };
  $('#bcSend').onclick = sendBroadcast;
  let st;
  $('#admSearch').oninput = e => { clearTimeout(st); st = setTimeout(() => loadAdminUsers(e.target.value.trim()), 350); };
  $('#admList').onclick = async e => {
    const b = e.target.closest('.mini'); if (!b) return;
    const row = b.closest('.urow'), id = row.dataset.id;
    try {
      if (b.dataset.a === 'power') {
        await apiX('/api/admin/power', 'POST', { id, power: row.querySelector('.adm-pow').value });
        toast('Ball saqlandi ✅');
      } else {
        await apiX('/api/admin/ban', 'POST', { id, ban: b.dataset.b === '1' });
        toast(b.dataset.b === '1' ? '🚫 Bloklandi' : '✅ Blok olindi');
        loadAdminUsers($('#admSearch').value.trim()); loadAdminStats();
      }
    } catch (err) { toast('Xato: ' + err.message); }
  };
}

bind();
bindAdmin();
setTheme(getTheme());
init().then(afterInit);
