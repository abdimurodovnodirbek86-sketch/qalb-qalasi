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
// Taymaut bilan fetch: baza javob bermasa, abadiy "yuklanmoqda" emas, xato ekrani chiqadi
function ft(url, opt, ms) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms || 20000);
  return fetch(url, { ...(opt || {}), signal: ac.signal })
    .catch(e => { throw (e && e.name === 'AbortError') ? new Error("Baza javob bermadi (taymaut). Internet yoki DATABASE_URL ni tekshiring") : e; })
    .finally(() => clearTimeout(t));
}
const D = {
  async g(p) {
    let r;
    try { r = await ft(`${cfg.db}/${p}.json`); }
    catch (e) { r = await ft(`${cfg.db}/${p}.json`); }   // sekin tarmoqda 1 marta qayta urinadi
    const j = await r.json();
    if (j && typeof j === 'object' && j.error) throw new Error(j.error);
    return j;
  },
  async p(p, v) { await ft(`${cfg.db}/${p}.json`, { method: 'PUT', body: JSON.stringify(v) }); },
  async u(p, v) { await ft(`${cfg.db}/${p}.json`, { method: 'PATCH', body: JSON.stringify(v) }); },
  async a(p, v) { const r = await ft(`${cfg.db}/${p}.json`, { method: 'POST', body: JSON.stringify(v) }); return (await r.json()).name; }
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
  const ca = cs.cat && cs.catAns && cs.catAns[cs.cat];
  if (ca && CATQ[cs.cat]) CATQ[cs.cat].forEach((q, i) => { if (ca[i] !== undefined) a.push({ q: q.q, o: q.o, a: ca[i] }); });
  (cs.customs || []).forEach(c => a.push({ q: c.q, o: c.o, a: c.a }));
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
// EventSource o'rniga navbatma-navbat so'rov (polling): Android WebView bir hostga 6 ta ulanish ochadi,
// 8+ ochiq oqim qolgan so'rovlarni to'sib qo'yib, "baza javob bermadi"ga olib kelardi.
let _pollBusy = false;
function watch(key, path, cb) {
  if (LIVE[key] && LIVE[key].path === path) { LIVE[key].cb = cb; return; }
  LIVE[key] = { path, cb, last: null };
}
async function pollLive() {
  if (_pollBusy || document.hidden || !cfg.db) return;
  _pollBusy = true;
  try {
    for (const k of Object.keys(LIVE)) {
      const w = LIVE[k];
      if (!w) continue;
      try {
        const txt = await (await ft(`${cfg.db}/${w.path}.json`, null, 10000)).text();
        if (w.last !== null && txt !== w.last) setTimeout(() => { try { w.cb(); } catch (e) {} }, 300);
        w.last = txt;
      } catch (e) {}
    }
  } finally { _pollBusy = false; }
}
setInterval(pollLive, 8000);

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
  const placed = [];
  Object.entries(vs || {}).forEach(([k, v]) => {
    if (typeof PL !== 'undefined' && PL && cur && PL.oid === cur.oid && k === me.id) return;
    if (typeof v.x === 'number' && typeof v.y === 'number') { placed.push({ k, ...v }); return; }
    fl[floorOf(v.score || 0)].push({ k, ...v });
  });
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
  placed.forEach((v, i) => { s += shapeBall(v, v.k, v.x / 100 * 400, v.y / 100 * 724, 15, v.shape || 'classic', v.color || 'gold', 'p' + i); });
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
  window.__appStarted = true;
  show('loading');
  try {
    cfg = await (await ft('/config.json', null, 15000)).json();
    if (!cfg.db) throw new Error("Serverda DATABASE_URL sozlanmagan");
    $('#who').innerHTML = avEl(me, 26) + esc(me.name.split(' ')[0]);
    const u = await D.g('users/' + me.id);
    if (!u) await D.p('users/' + me.id, { name: me.name, photo: me.photo, createdAt: Date.now(), power: 0 });
    else await D.u('users/' + me.id, { name: me.name, photo: me.photo });
    await refreshMe();

    const ref = params.get('ref') || '';
    const unlock = params.get('unlock');
    viralLanding(ref, unlock);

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
  if (cur && cur.own && cur.cs && cur.cs.customs) cs.customs = cur.cs.customs;
  if (cur && cur.own && cur.cs && cur.cs.cat) { cs.cat = cur.cs.cat; if (cur.cs.catAns) cs.catAns = cur.cs.catAns; }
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
  const prevLeader = await leaderOf(oid);
  const best = Math.max(prev ? prev.score || 0 : 0, score);
  await D.u(`visits/${oid}/${me.id}`, { name: me.name, photo: me.photo, score: best, time: Date.now() });
  await updatePower(oid);
  topCheck(oid, prevLeader);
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
  await D.a(`letters/${letterTarget}`, { fromId: me.id, name: me.name, photo: me.photo, anon: $('#anon').checked || ltKind === 'wish', kind: ltKind, text, time: Date.now() });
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
    const n = Object.keys(l.opened || {}).length, hidden = l.anon && n < VIRAL_NEED && !l.revealed;
    const tag = l.kind === 'wish' ? '<span class="badge">💭 Sirli tilak</span>' : '';
    return `<div class="glass letter"><div class="letter-head">${hidden ? `<span class="blurwrap">${avEl(l, 38)}</span>` : avEl(l, 38)}<b class="${hidden ? 'blur-name' : ''}">${esc(l.name || '—')}${!hidden && l.anon ? ' (anonim edi)' : ''}</b>${hidden ? '<span class="lock">🔒</span>' : ''}${tag}</div><p>${esc(l.text)}</p>${hidden ? `<div class="mut">🔓 Muallifni ochish: <b>${n}/${VIRAL_NEED}</b> yangi do'st kirdi</div><div class="bar"><i style="width:${Math.min(100, n / VIRAL_NEED * 100)}%"></i></div><button class="btn gold" data-unlock="${esc(k)}">🔓 ${VIRAL_NEED} ta do'stga ulashib ochish</button>` : ''}</div>`;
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
    viralBottom(x, P);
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
    text: kind === 'passport' ? "Mening Qalb Pasportim 🪪 Seniki qanday?" : "Mening archamda o'z joyingni egalla! Kim meni eng yaxshi biladi? 👀🎄",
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
const SHARE_TXT = "Mening archamda o'z joyingni egalla! Kim meni eng yaxshi biladi? 👀🎄";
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
    if (r.admin) { window.__admin = true; $$('.js-admin').forEach(b => { b.hidden = false; }); }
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

/* =====================================================
   NEXT-GEN BLOKLAR
   1) Erkin joylashtirish (drag & drop)   2) Jonli effektlar
   3) Yulduz tutish + do'kon               4) Savollar konstruktori
   ===================================================== */

/* ---------- 1) ERKIN JOYLASHTIRISH: shakl, rang, surib qo'yish ---------- */
const SHAPES = ['classic', 'heart', 'star', 'diamond'];
const COLORS = [
  { id: 'gold', a: '#fff3b0', b: '#d89a1a' }, { id: 'ruby', a: '#ff8fa0', b: '#b3122a' },
  { id: 'emerald', a: '#8dffc4', b: '#0a8f55' }, { id: 'sapphire', a: '#a5e4ff', b: '#1a6fc4' },
  { id: 'violet', a: '#d6b8ff', b: '#6a2fc4' }, { id: 'pink', a: '#ffc2da', b: '#e0568f' },
  { id: 'cyan', a: '#b8fcff', b: '#12a8c8' }, { id: 'silver', a: '#ffffff', b: '#8a93b0' }
];
let PL = null; // joylashtirish rejimi: { oid, shape, color, x, y }  (x, y — foizda)

function ensureDefs() {
  const defs = $('#treeSvg defs');
  if (!defs || $('#cg_gold')) return;
  defs.insertAdjacentHTML('beforeend', COLORS.map(c =>
    `<radialGradient id="cg_${c.id}" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="${c.a}"/><stop offset="1" stop-color="${c.b}"/></radialGradient>`).join(''));
}
function shapeD(shape, cx, cy, r) {
  if (shape === 'heart') {
    return `M${cx} ${cy + r * 1.05} C${cx - r * 1.7} ${cy - r * .05} ${cx - r * .95} ${cy - r * 1.45} ${cx} ${cy - r * .5} C${cx + r * .95} ${cy - r * 1.45} ${cx + r * 1.7} ${cy - r * .05} ${cx} ${cy + r * 1.05}Z`;
  }
  if (shape === 'star') {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .6 : r * 1.35;
      d += `${i ? 'L' : 'M'}${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`;
    }
    return d + 'Z';
  }
  if (shape === 'diamond') return `M${cx} ${cy - r * 1.3}L${cx + r * 1.05} ${cy}L${cx} ${cy + r * 1.3}L${cx - r * 1.05} ${cy}Z`;
  return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}
function shapeBall(v, k, cx, cy, r, shape, colorId, uid, cls) {
  const c = COLORS.find(x => x.id === colorId) || COLORS[0];
  const nm = esc((v.name || '').split(' ')[0].slice(0, 9));
  let s = `<g class="${cls || 'ball'}" data-k="${esc(k)}" style="animation-delay:${((uid.length * 7) % 20) / 10}s">`;
  s += `<line x1="${cx}" y1="${cy - r * 1.5}" x2="${cx}" y2="${cy - r * 1.1}" stroke="#ffd36b" stroke-width="1.8"/><rect x="${cx - 3.5}" y="${cy - r * 1.5 - 4}" width="7" height="5" rx="2" fill="#ffd36b"/>`;
  s += `<path d="${shapeD(shape, cx, cy, r)}" fill="url(#cg_${c.id})" stroke="#ffe9a0" stroke-width="2.4" stroke-linejoin="round"/>`;
  s += `<clipPath id="cc${uid}"><path d="${shapeD(shape, cx, cy, r * .66)}"/></clipPath>`;
  s += v.photo
    ? `<image href="${esc(v.photo)}" x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" clip-path="url(#cc${uid})" preserveAspectRatio="xMidYMid slice"/>`
    : `<text x="${cx}" y="${cy + r * .3}" text-anchor="middle" fill="#fff" font-size="${r}" font-weight="700">${esc((v.name || '?')[0].toUpperCase())}</text>`;
  s += `<ellipse cx="${cx - r * .38}" cy="${cy - r * .5}" rx="${r * .3}" ry="${r * .15}" fill="#fff" opacity=".3"/>`;
  if ((v.score || 0) >= 86) s += `<text x="${cx + r * .95}" y="${cy - r * .9}" text-anchor="middle" font-size="13">👑</text>`;
  s += `<text class="ball-name" x="${cx}" y="${cy + r * 1.3 + 9}">${nm}</text></g>`;
  return s;
}
function svgPt(e) {
  const s = $('#treeSvg'), p = s.createSVGPoint();
  p.x = e.clientX; p.y = e.clientY;
  return p.matrixTransform(s.getScreenCTM().inverse());
}
function drawGhost() {
  const old = $('#ghost'); if (old) old.remove();
  const mv = (cur && cur.vs && cur.vs[me.id]) || {};
  const v = { name: me.name, photo: me.photo, score: mv.score || 0 };
  const cx = PL.x / 100 * 400, cy = PL.y / 100 * 724;
  $('#treeSvg').insertAdjacentHTML('beforeend',
    `<g id="ghost"><circle class="ghost-ring" cx="${cx}" cy="${cy}" r="30"/>${shapeBall(v, me.id, cx, cy, 17, PL.shape, PL.color, 'gh', 'ghost-b')}</g>`);
}
function moveGhost(e) {
  const p = svgPt(e);
  const y = Math.max(130, Math.min(630, p.y));
  const hw = Math.max(18, hwAt(y) - 14);
  const x = Math.max(200 - hw, Math.min(200 + hw, p.x));
  PL.x = x / 400 * 100; PL.y = y / 724 * 100;
  drawGhost();
}
function buildPlacePanel() {
  $$('#shapeRow button').forEach(b => {
    b.classList.toggle('on', b.dataset.shape === PL.shape);
    b.onclick = () => { PL.shape = b.dataset.shape; buildPlacePanel(); drawGhost(); };
  });
  $('#colorRow').innerHTML = COLORS.map(c => `<button class="sw${c.id === PL.color ? ' on' : ''}" data-c="${c.id}" style="background:radial-gradient(circle at 35% 30%,${c.a},${c.b})" aria-label="${c.id}"></button>`).join('');
  $$('#colorRow .sw').forEach(b => b.onclick = () => { PL.color = b.dataset.c; buildPlacePanel(); drawGhost(); });
}
async function startPlace(oid) {
  await openTree(oid);
  const v = cur && cur.vs && cur.vs[me.id];
  if (!v) return toast('Avval testni yeching');
  zoom = 1; applyZoom();
  PL = { oid, shape: v.shape || 'classic', color: v.color || 'gold', x: typeof v.x === 'number' ? v.x : 50, y: typeof v.y === 'number' ? v.y : 62 };
  renderTree(cur.vs);
  $('#treeSvg').classList.add('placing'); $('#treeWrap').classList.add('placing');
  afterTree(); buildPlacePanel(); drawGhost();
  toast("Sharchani barmog'ingiz bilan surib, xohlagan shoxga qo'ying");
}
function cancelPlace(silent) {
  PL = null;
  $('#treeSvg').classList.remove('placing'); $('#treeWrap').classList.remove('placing');
  const g = $('#ghost'); if (g) g.remove();
  $('#placePanel').hidden = true;
  if (!silent && cur) openTree(cur.oid);
}
async function savePlace() {
  const { oid, shape, color, x, y } = PL;
  await D.u(`visits/${oid}/${me.id}`, { shape, color, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
  PL = null; cancelPlace(true);
  toast('Sharchangiz archaga osildi 🎄');
  haptic('medium');
  openTree(oid);
}
function bindPlaceDrag() {
  const svg = $('#treeSvg');
  let drag = false;
  svg.addEventListener('pointerdown', e => {
    if (!PL) return;
    drag = true;
    try { svg.setPointerCapture(e.pointerId); } catch (err) {}
    moveGhost(e); e.preventDefault();
  });
  svg.addEventListener('pointermove', e => { if (drag && PL) moveGhost(e); });
  const up = () => { drag = false; };
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
}

/* ---------- 2) JONLI EFFEKTLAR (mushakbozlik, qor, yuraklar) ---------- */
const FXN = { fireworks: ['🎆', 'mushakbozlik'], snow: ['❄️', "qor yog'dirish"], hearts: ['❤️', "yuraklar yomg'iri"] };
let lastFx = 0, rxBusy = false;

function playFx(type, label) {
  return new Promise(resolve => {
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    const c = document.createElement('canvas');
    c.className = 'fx-canvas'; c.width = W * dpr; c.height = H * dpr;
    document.body.appendChild(c);
    const x = c.getContext('2d'); x.scale(dpr, dpr);
    let ban = null;
    if (label) { ban = document.createElement('div'); ban.className = 'fx-banner'; ban.textContent = label; document.body.appendChild(ban); }
    const rnd = (a, b) => a + Math.random() * (b - a);
    const parts = [], start = performance.now(), DUR = 5600;
    let last = 0;
    if (type === 'snow') for (let i = 0; i < 150; i++) parts.push({ x: rnd(0, W), y: rnd(-H, 0), vy: rnd(.8, 2.6), ph: rnd(0, 6), r: rnd(1.5, 5), a: rnd(.5, 1) });
    const burst = () => {
      const cx = rnd(W * .15, W * .85), cy = rnd(H * .12, H * .5), hue = rnd(0, 360);
      for (let i = 0; i < 46; i++) {
        const a = Math.PI * 2 * i / 46 + rnd(-.1, .1), sp = rnd(1.5, 5.2);
        parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, hue: hue + rnd(-20, 20), r: rnd(1.6, 3) });
      }
    };
    const heart = (cx, cy, s) => {
      x.beginPath(); x.moveTo(cx, cy + s * .9);
      x.bezierCurveTo(cx - s * 1.5, cy - s * .1, cx - s * .9, cy - s * 1.3, cx, cy - s * .45);
      x.bezierCurveTo(cx + s * .9, cy - s * 1.3, cx + s * 1.5, cy - s * .1, cx, cy + s * .9);
      x.fill();
    };
    function frame(now) {
      const t = now - start;
      if (t > DUR) { c.remove(); if (ban) ban.remove(); return resolve(); }
      if (type === 'fireworks') {
        x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0, 0, W, H);
        x.globalCompositeOperation = 'lighter';
        if (t < 4200 && now - last > 420) { burst(); last = now; }
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i];
          p.x += p.vx; p.y += p.vy; p.vy += .045; p.vx *= .992; p.life -= .012;
          if (p.life <= 0) { parts.splice(i, 1); continue; }
          x.fillStyle = `hsla(${p.hue},100%,60%,${p.life})`;
          x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill();
        }
      } else if (type === 'snow') {
        x.clearRect(0, 0, W, H);
        x.globalAlpha = t > DUR - 900 ? Math.max(0, (DUR - t) / 900) : 1;
        parts.forEach(p => {
          p.y += p.vy; p.x += Math.sin(t / 700 + p.ph) * .7;
          if (p.y > H + 10) { p.y = -10; p.x = rnd(0, W); }
          x.fillStyle = `rgba(255,255,255,${p.a})`; x.shadowColor = '#cfe8ff'; x.shadowBlur = 8;
          x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill();
        });
        x.shadowBlur = 0; x.globalAlpha = 1;
      } else {
        x.clearRect(0, 0, W, H);
        if (t < 4200 && now - last > 90) { last = now; parts.push({ x: rnd(0, W), y: H + 30, vy: rnd(1.4, 3.2), ph: rnd(0, 6), s: rnd(8, 20), life: 1 }); }
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i];
          p.y -= p.vy; p.x += Math.sin(t / 500 + p.ph) * .9; p.life = Math.min(1, Math.max(0, p.y / (H * .35)));
          if (p.y < -40) { parts.splice(i, 1); continue; }
          x.globalAlpha = Math.max(.25, p.life);
          x.fillStyle = i % 2 ? '#ff4d6d' : '#ff8fba'; x.shadowColor = '#ff4d6d'; x.shadowBlur = 12;
          heart(p.x, p.y, p.s);
        }
        x.shadowBlur = 0; x.globalAlpha = 1;
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}
async function sendFx(kind) {
  if (!cur || cur.own || !FXN[kind]) return;
  if (Date.now() - lastFx < 15000) return toast('Biroz kuting ⏳');
  lastFx = Date.now();
  await D.a(`reactions/${cur.oid}`, { from: me.id, name: me.name, type: kind, time: Date.now(), seen: false });
  notify({ ownerId: cur.oid, type: 'fx', fx: kind });
  haptic('light');
  toast(`${FXN[kind][0]} Yuborildi!`);
  playFx(kind, `${FXN[kind][0]} Siz ${FXN[kind][1]} yubordingiz`);
}
async function checkReactions() {
  if (rxBusy || document.hidden || PL) return;
  rxBusy = true;
  try {
    const R = await D.g('reactions/' + me.id);
    const list = Object.entries(R || {}).filter(([k, r]) => !r.seen).sort((a, b) => a[1].time - b[1].time);
    for (const [k, r] of list.slice(0, 3)) {
      await D.u(`reactions/${me.id}/${k}`, { seen: true });
      const f = FXN[r.type];
      if (f) await playFx(r.type, `${f[0]} ${r.name} sizga ${f[1]} yubordi!`);
    }
    for (const [k] of list.slice(3)) await D.u(`reactions/${me.id}/${k}`, { seen: true });
  } catch (e) {}
  rxBusy = false;
}

/* ---------- 3) YULDUZ TUTISH + DO'KON ---------- */
const COST_REVEAL = 30;
const THEME_COST = { sakura: 100, neon: 200 };
let starSave;
const themeOk = t => t === 'night' || !!window.__admin || !!(meData.unlocked && meData.unlocked[t]);
function setStarsUI() { const e = $('#starN'); if (e) e.textContent = meData.stars || 0; }
function addStars(n) {
  meData.stars = (meData.stars || 0) + n;
  setStarsUI();
  clearTimeout(starSave);
  starSave = setTimeout(() => { D.u('users/' + me.id, { stars: meData.stars }).catch(() => {}); }, 800);
}
function maybeSpawnStar() {
  if (document.hidden || !isActive('home') || PL || document.querySelector('.modal:not(.hidden)')) return;
  if (document.querySelector('.gold-star')) return;
  const b = document.createElement('button');
  b.className = 'gold-star'; b.textContent = '🌟'; b.setAttribute('aria-label', 'Oltin yulduz');
  b.style.top = (18 + Math.random() * 30) + 'vh';
  b.onclick = () => {
    b.remove(); addStars(10); haptic('medium');
    toast('+10 ⭐ Yulduz tutdingiz!');
  };
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 6700);
}
function refreshThemeLocks() {
  $$('[data-theme-pick]').forEach(b => {
    const t = b.dataset.themePick, lk = !themeOk(t);
    b.classList.toggle('locked', lk);
    b.dataset.price = lk ? `🔒 ${THEME_COST[t]} ⭐` : '';
  });
}
async function spendStars(cost) {
  const fresh = (await D.g('users/' + me.id)) || {};
  const st = fresh.stars || 0;
  if (st < cost) { toast(`Yulduz yetmaydi: ${st}/${cost} ⭐`); return false; }
  meData.stars = st - cost; setStarsUI();
  await D.u('users/' + me.id, { stars: meData.stars });
  return true;
}
async function buyTheme(t) {
  if (!(await spendStars(THEME_COST[t]))) return;
  await D.p(`users/${me.id}/unlocked/${t}`, true);
  meData.unlocked = { ...(meData.unlocked || {}), [t]: true };
  refreshThemeLocks(); setTheme(t); closeModals();
  toast(`🎨 ${THEME_NAMES[t]} ochildi!`);
}
async function revealLetter(key) {
  if (!(await spendStars(COST_REVEAL))) return;
  await D.u(`letters/${me.id}/${key}`, { revealed: true });
  toast('🔓 Muallif ochildi!');
  lettersView();
}
function openShop() { renderShop(); openModal('m-shop'); }
function renderShop() {
  $('#shopBody').innerHTML = `<div class="center"><div class="big">${meData.stars || 0} ⭐</div><p class="mut">Archa atrofida uchib o'tgan 🌟 ni tuting: har biri +10 ⭐</p></div>
  <div class="glass letter"><b>🔓 Anonim maktub muallifi</b><p class="mut small">«Maktublar» bo'limida ${COST_REVEAL} ⭐ evaziga ochiladi.</p></div>
  ${['sakura', 'neon'].map(t => `<div class="glass letter shop-row"><div><b>🎨 ${THEME_NAMES[t]}</b><div class="mut small">${themeOk(t) ? '✅ Ochiq' : THEME_COST[t] + ' ⭐'}</div></div>${themeOk(t) ? `<button class="mini ok" data-use="${t}">Qo'llash</button>` : `<button class="mini" data-buy="${t}">Ochish</button>`}</div>`).join('')}`;
}

/* ---------- 4) SAVOLLAR KONSTRUKTORI ---------- */
async function myCastle() { return (cur && cur.own && cur.cs) ? cur.cs : await D.g('castles/' + me.id); }
function renderQB(list) {
  $('#qbList').innerHTML = list.map((c, i) => `<div class="glass letter"><div class="letter-head"><b style="flex:1">${i + 1}. ${esc(c.q)}</b><button class="mini danger" data-del="${i}">🗑</button></div><div class="mut small">${c.o.map((o, k) => (k === c.a ? '✅ ' : '• ') + esc(o)).join('<br>')}</div></div>`).join('') || `<p class="mut">Hozircha o'z savolingiz yo'q.</p>`;
  $('#qbAdd').disabled = list.length >= 5;
  const q = $('#qbCount'); if (q) q.textContent = list.length;
}
async function openQBuilder() {
  const cs = await myCastle();
  if (!cs) return toast('Avval savollarga javob bering');
  renderQB(cs.customs || []);
  ['qbQ', 'qbO0', 'qbO1', 'qbO2', 'qbO3'].forEach(i => { $('#' + i).value = ''; });
  openModal('m-qbuilder');
}
async function saveCustoms(list) {
  await D.p('castles/' + me.id + '/customs', list.length ? list : null);
  if (cur && cur.own && cur.cs) cur.cs.customs = list;
  renderQB(list);
}
async function addCustomQ() {
  const cs = await myCastle(), list = ((cs && cs.customs) || []).slice();
  if (list.length >= 5) return toast("Eng ko'pi bilan 5 ta");
  const q = $('#qbQ').value.trim(), o = [0, 1, 2, 3].map(i => $('#qbO' + i).value.trim());
  if (!q || o.some(v => !v)) return toast("Savol va 4 ta variantni to'ldiring");
  if (new Set(o.map(v => v.toLowerCase())).size < 4) return toast("Variantlar har xil bo'lsin");
  list.push({ q, o, a: parseInt($('#qbA').value, 10) });
  await saveCustoms(list);
  ['qbQ', 'qbO0', 'qbO1', 'qbO2', 'qbO3'].forEach(i => { $('#' + i).value = ''; });
  toast("Savol qo'shildi ✅");
}
async function delCustomQ(i) {
  const cs = await myCastle(), list = ((cs && cs.customs) || []).slice();
  list.splice(i, 1);
  await saveCustoms(list);
}

/* ---------- Mavjud funksiyalarga ulanish (o'rab olish) ---------- */
const _openTree = openTree;
openTree = async function (oid, silent) {
  const r = await _openTree(oid, silent);
  try { afterTree(); } catch (e) {}
  return r;
};
const _show = show;
show = function (n) { if (PL && n !== 'home') cancelPlace(true); return _show(n); };
const _showBall = showBall;
showBall = function (k) { if (PL) return; return _showBall(k); };
const _lettersView = lettersView;
lettersView = async function () {
  await _lettersView();
  $$('#letterList [data-unlock]').forEach(b => b.insertAdjacentHTML('afterend', `<button class="btn ig" data-reveal="${esc(b.dataset.unlock)}">⭐ ${COST_REVEAL} yulduz bilan ochish</button>`));
};
function afterTree() {
  if (!cur) return;
  if (PL && PL.oid !== cur.oid) cancelPlace(true);
  if (cur.own) { renderQB(cur.cs.customs || []); setStarsUI(); }
  else $('#btnPlace').hidden = !(cur.vs && cur.vs[me.id]);
  if (PL) {
    $('#ownActions').hidden = true; $('#visitActions').hidden = true; $('#bridgeCard').hidden = true;
    $('#placePanel').hidden = false;
  }
}

function bindNextgen() {
  $('#starPill').onclick = openShop;
  $('#shopBody').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.buy) buyTheme(b.dataset.buy);
    if (b.dataset.use) { setTheme(b.dataset.use); closeModals(); }
  };
  $('#m-theme').addEventListener('click', e => {
    const b = e.target.closest('[data-theme-pick]'); if (!b) return;
    const t = b.dataset.themePick;
    if (themeOk(t)) return;
    e.stopPropagation(); e.preventDefault();
    buyTheme(t);
  }, true);
  $$('.fxb').forEach(b => b.onclick = () => sendFx(b.dataset.fx));
  $('#btnPlace').onclick = () => startPlace(cur.oid);
  $('#btnResPlace').onclick = () => startPlace($('#btnResBack').dataset.oid);
  $('#placeCancel').onclick = () => cancelPlace(false);
  $('#placeSave').onclick = savePlace;
  $('#btnQBuilder').onclick = openQBuilder;
  $('#qbAdd').onclick = addCustomQ;
  $('#qbList').onclick = e => { const b = e.target.closest('[data-del]'); if (b) delCustomQ(parseInt(b.dataset.del, 10)); };
  $('#letterList').addEventListener('click', e => { const r = e.target.closest('[data-reveal]'); if (r) revealLetter(r.dataset.reveal); });
  bindPlaceDrag();
}
function nextgenInit() {
  ensureDefs(); setStarsUI(); refreshThemeLocks();
  if (!themeOk(document.body.dataset.theme)) setTheme('night');
  watch('rx', 'reactions/' + me.id, checkReactions);
  checkReactions();
  setInterval(maybeSpawnStar, 15000);
}

/* =====================================================
   VIRAL MEXANIZMLAR
   1) Sirli maktub qopqoni (3 do'st)   2) Tepa o'rin uchun kurash
   3) Guruhga tashlash bonusi          4) «Navbat senda» story matni
   ===================================================== */
const VIRAL_NEED = 3;        // sirli maktubni ochish uchun kerak yangi do'stlar soni
const VIRAL_NEW_HOURS = 48;  // «yangi odam» = akkaunti shu soatdan yosh (0 = har kim sanaladi)
let ltKind = 'letter';

/* ---------- 1) Sirli maktub qopqoni ---------- */
// Do'st referal havola orqali kirganda ishga tushadi (init ichidan chaqiriladi)
async function viralLanding(ref, unlock) {
  try {
    if (!ref || ref === me.id || ref === '0') return;
    const fresh = VIRAL_NEW_HOURS === 0 || Date.now() - (meData.createdAt || 0) < VIRAL_NEW_HOURS * 3600e3;
    if (fresh && !meData.invitedBy) D.u('users/' + me.id, { invitedBy: ref });
    if (!unlock || !fresh) return;
    const key = `letters/${ref}/${unlock}/opened/${me.id}`;
    if (await D.g(key)) return;                       // bu odam allaqachon sanalgan
    await D.p(key, true);
    const all = await D.g(`letters/${ref}/${unlock}/opened`);
    if (Object.keys(all || {}).length === VIRAL_NEED) notify({ ownerId: ref, type: 'unlock' });
  } catch (e) {}
}
function setKind(k) {
  ltKind = k;
  $$('.kind').forEach(b => b.classList.toggle('on', b.dataset.kind === k));
}
const _writeLetter = writeLetter;
writeLetter = function (oid) { setKind('letter'); _writeLetter(oid); };

/* ---------- 2) Tepa o'rin uchun kurash ---------- */
async function leaderOf(oid) {
  try {
    const vs = (await D.g('visits/' + oid)) || {};
    const r = Object.entries(vs).sort((a, b) => (b[1].score || 0) - (a[1].score || 0) || (a[1].time || 0) - (b[1].time || 0))[0];
    return r ? r[0] : '';
  } catch (e) { return ''; }
}
function topCheck(oid, prevLeader) {
  if (!prevLeader || prevLeader === me.id) return;
  fetch('/api/top-check', {
    method: 'POST', keepalive: true,
    headers: { 'Content-Type': 'application/json', 'X-Init-Data': tg ? tg.initData : '' },
    body: JSON.stringify({ tree: oid, prev: prevLeader })
  }).catch(() => {});
}

/* ---------- 3) Guruhga tashlash bonusi ---------- */
function shareToGroup() {
  if (tg && typeof tg.switchInlineQuery === 'function') {
    try {
      tg.switchInlineQuery('archa', ['groups', 'supergroups']);
      toast("Guruhni tanlab yuboring: +100 ball va +25 ⭐ olasiz", true);
      return;
    } catch (e) {}
  }
  shareLink(link('ref_' + me.id), SHARE_TXT);   // zaxira yo'l (bonussiz)
}

/* ---------- 4) «Navbat senda» story pastki qismi ---------- */
function viralBottom(x, P) {
  x.textAlign = 'center';
  const g = x.createLinearGradient(190, 0, 890, 0);
  g.addColorStop(0, P.acc); g.addColorStop(1, P.tree[1]);
  x.fillStyle = g; x.shadowColor = P.glow; x.shadowBlur = 30;
  rr(x, 190, 1692, 700, 74, 37); x.fill(); x.shadowBlur = 0;
  x.fillStyle = '#1a0a2e'; x.font = '800 38px sans-serif'; x.fillText('👆 ARCHAGA KIRISH', 540, 1741);
  x.fillStyle = '#fff'; x.font = '800 46px sans-serif'; x.fillText("Mening archamda o'z joyingni egalla!", 540, 1830);
  x.fillStyle = P.acc; x.font = '700 44px sans-serif'; x.fillText('Kim meni eng yaxshi biladi? 👀🎄', 540, 1892);
}

function bindViral() {
  $('#btnShareFriends').onclick = shareToGroup;
  $$('.kind').forEach(b => b.onclick = () => setKind(b.dataset.kind));
}
function viralInit() {
  // guruh bonusi yoki boshqa joydan yulduz qo'shilsa, hisob jonli yangilanadi
  watch('meStars', 'users/' + me.id + '/stars', async () => { await refreshMe(); setStarsUI(); });
  // do'stlar havolaga kirganda maktublardagi hisoblagich (1/3, 2/3, 3/3) jonli yangilanadi
  watch('ltw', 'letters/' + me.id, () => { if (isActive('letters')) lettersView(); });
}

/* =====================================================
   RETENTION BLOKLARI
   1) Archani muzlatish / eritish   2) Kunlik vazifalar + Sehrli Sandiq
   3) Jonli harakatlar lentasi
   ===================================================== */
const tkDay = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
const firstOf = n => String(n || '').split(' ')[0];
const FREEZE_MAX = 3;

/* ---------- 1) MUZLATISH VA ERITISH ---------- */
let frozenNow = null;   // {by, name, time, until} yoki null
const freezeLeft = () => meData.freezeDay === tkDay() ? Math.max(0, FREEZE_MAX - (meData.freezeN || 0)) : FREEZE_MAX;
function ensureFrostEl() {
  let f = $('#frost');
  if (!f) { $('.stage').insertAdjacentHTML('beforeend', '<div id="frost" class="frost" hidden><div class="frost-label"></div></div>'); f = $('#frost'); }
  return f;
}
async function refreshFrost() {
  if (!cur) return;
  const oid = cur.oid;
  let f = null;
  try { f = await D.g('frozen/' + oid); } catch (e) {}
  if (!cur || cur.oid !== oid) return;
  frozenNow = f && f.until > Date.now() ? f : null;
  const el = ensureFrostEl();
  el.hidden = !frozenNow;
  $('#treeWrap').classList.toggle('frozen', !!frozenNow);
  if (frozenNow) el.querySelector('.frost-label').textContent = cur.own
    ? `❄️ ${frozenNow.name || 'Kimdir'} archangizni muzlatdi`
    : `❄️ Muzlatilgan${frozenNow.name ? ' · ' + frozenNow.name : ''}`;
  $('#btnThaw').hidden = !(cur.own && frozenNow);
  if (!cur.own) {
    const fb = $('#btnFreeze');
    fb.disabled = !!frozenNow || freezeLeft() <= 0;
    fb.textContent = frozenNow ? '❄️ Allaqachon muzlatilgan' : `❄️ Muzlatish (${freezeLeft()}/${FREEZE_MAX})`;
  }
}
async function freezeTree() {
  if (!cur || cur.own) return;
  try {
    const r = await apiX('/api/freeze', 'POST', { tree: cur.oid });
    if (r.left !== undefined) { meData.freezeDay = tkDay(); meData.freezeN = FREEZE_MAX - r.left; }
    if (!r.ok) { toast(r.error || 'Muzlatib bo\'lmadi'); return refreshFrost(); }
    haptic('heavy');
    toast('❄️ Archa muzlatildi!');
    playFx('snow', '❄️ Siz archani muzlatdingiz');
    refreshFrost();
  } catch (e) { toast('Xato: ' + e.message); }
}
async function thawTree() {
  try {
    const r = await apiX('/api/thaw', 'POST', {});
    if (r.ok) { haptic('medium'); toast('🔥 Muz erib ketdi!'); playFx('fireworks', '🔥 Archangiz eridi!'); }
    refreshFrost();
  } catch (e) { toast('Xato: ' + e.message); }
}

/* ---------- 2) KUNLIK VAZIFALAR + SEHRLI SANDIQ ---------- */
let QST = { visit: false, letter: false, stars: 0, claimed: false };
let qSave;
const qDone = () => (QST.visit ? 1 : 0) + (QST.letter ? 1 : 0) + (QST.stars >= 3 ? 1 : 0);
function qPersist() { clearTimeout(qSave); qSave = setTimeout(() => { D.p(`quests/${me.id}/${ymd()}`, QST).catch(() => {}); }, 600); }
function qUI() { const e = $('#qCount'); if (e) e.textContent = qDone(); }
function questProgress(kind) {
  if (QST.claimed) return;
  const before = qDone();
  if (kind === 'visit') QST.visit = true;
  else if (kind === 'letter') QST.letter = true;
  else if (kind === 'stars') QST.stars = Math.min(3, QST.stars + 1);
  qPersist(); qUI();
  const after = qDone();
  if (after > before) toast(after === 3 ? '🎁 3/3! Sehrli Sandiqni ochishingiz mumkin!' : `🎁 Vazifa bajarildi: ${after}/3`);
}
async function questInit() {
  try {
    const q = await D.g(`quests/${me.id}/${ymd()}`);
    if (q) QST = { visit: !!q.visit, letter: !!q.letter, stars: q.stars || 0, claimed: !!q.claimed };
  } catch (e) {}
  qUI();
}
function renderQuests() {
  const rows = [
    ['👀', "Do'stingizning archasiga kiring", QST.visit, QST.visit ? '✓' : '0/1'],
    ['💌', 'Maktub yozing', QST.letter, QST.letter ? '✓' : '0/1'],
    ['🌟', '3 ta uchayotgan yulduzni tuting', QST.stars >= 3, `${Math.min(3, QST.stars)}/3`]
  ];
  const d = qDone();
  $('#questBody').innerHTML = `<div class="bar"><i style="width:${d / 3 * 100}%"></i></div>` +
    rows.map(r => `<div class="glass quest-row${r[2] ? ' ok' : ''}"><span class="q-ico">${r[0]}</span><span class="q-txt">${r[1]}</span><b>${r[3]}</b></div>`).join('') +
    `<button id="claimChest" class="btn gold" ${QST.claimed || d < 3 ? 'disabled' : ''}>${QST.claimed ? '✅ Sandiq ochilgan' : d < 3 ? `🔒 Sehrli Sandiq (${d}/3)` : '🎁 Sehrli Sandiqni ochish'}</button>
     <p class="mut small center">Mukofot: +150 ball va archa uchun 👑 Oltin Toj bezagi. Vazifalar har kuni yangilanadi.</p>`;
}
function openQuests() { renderQuests(); openModal('m-quests'); }
async function claimChest() {
  if (QST.claimed || qDone() < 3) return;
  QST.claimed = true; qPersist();
  const u = (await D.g('users/' + me.id)) || {};
  await D.u('users/' + me.id, { bonus: (u.bonus || 0) + 150, power: (u.power || 0) + 150, goldCrown: true });
  meData.goldCrown = true; meData.bonus = (u.bonus || 0) + 150; meData.power = (u.power || 0) + 150;
  closeModals(); haptic('heavy');
  const b = $('#lanternBurst');
  $('#burstTxt').textContent = '+150 · 👑 Oltin Toj';
  b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  setTimeout(() => { b.hidden = true; }, 1900);
  playFx('fireworks', '🎁 Sehrli Sandiq ochildi: +150 ball va Oltin Toj!');
  if (cur && cur.own) openTree(me.id, true);
}
function drawGoldCrown() {
  const old = $('#goldCrown'); if (old) old.remove();
  if (!(cur && cur.ow && cur.ow.goldCrown)) return;
  $('#treeSvg').insertAdjacentHTML('beforeend',
    `<g id="goldCrown" class="gold-crown"><circle cx="200" cy="18" r="30" fill="url(#glowGold)"/><path d="M168 34 L174 8 L187 21 L200 2 L213 21 L226 8 L232 34 Z" fill="url(#gGold)" stroke="#a66b00" stroke-width="1.5" stroke-linejoin="round"/><circle cx="200" cy="22" r="3" fill="#ff4d6d"/><circle cx="184" cy="26" r="2.4" fill="#4dd2ff"/><circle cx="216" cy="26" r="2.4" fill="#5dffa0"/></g>`);
}

/* ---------- 3) JONLI HARAKATLAR LENTASI ---------- */
const TICK_URL = () => `${cfg.db}/activity.json?orderBy=%22$key%22&limitToLast=12`;
async function logAct(text) {
  try { await D.a('activity', { text: String(text).slice(0, 120), time: Date.now() }); } catch (e) {}
}
async function loadTicker() {
  try {
    const j = await (await fetch(TICK_URL())).json();
    if (!j || j.error) return;
    const list = Object.values(j).filter(a => a && a.text && Date.now() - (a.time || 0) < 864e5).sort((a, b) => b.time - a.time).slice(0, 10);
    renderTicker(list);
  } catch (e) {}
}
function renderTicker(list) {
  const t = $('#ticker');
  if (!list.length) { t.hidden = true; document.body.classList.remove('has-ticker'); return; }
  t.hidden = false; document.body.classList.add('has-ticker');
  const html = list.map(a => `<span class="tk">${esc(a.text)}</span>`).join('<i class="tk-sep">✦</i>');
  const tr = $('#tickerTrack');
  tr.innerHTML = html + '<i class="tk-sep">✦</i>' + html + '<i class="tk-sep">✦</i>';
  const chars = list.reduce((n, a) => n + a.text.length + 3, 0);
  tr.style.animationDuration = Math.max(18, chars * 0.28) + 's';
}
function tickerInit() {
  loadTicker();
  setInterval(loadTicker, 30000);
  if (!meData.joinLogged && Date.now() - (meData.createdAt || 0) < 3600e3) {
    logAct(`🎉 ${firstOf(me.name)} Qalb Archasiga qo'shildi`);
    D.u('users/' + me.id, { joinLogged: true }).catch(() => {});
  }
}

/* ---------- Mavjud funksiyalarga ulanish ---------- */
const _openTree2 = openTree;
openTree = async function (oid, silent) {
  const r = await _openTree2(oid, silent);
  try {
    if (cur && cur.oid === oid) {
      drawGoldCrown();
      refreshFrost();
      watch('fz', 'frozen/' + oid, () => { if (isActive('home') && cur && cur.oid === oid) refreshFrost(); });
      if (!silent && oid !== me.id) questProgress('visit');
    }
  } catch (e) {}
  return r;
};
const _sendLetter2 = sendLetter;
sendLetter = async function () {
  const target = letterTarget;
  await _sendLetter2();
  if ($('#m-letter').classList.contains('hidden')) {
    questProgress('letter');
    if (cur && cur.oid === target && cur.ow && cur.ow.name) logAct(`🔥 ${firstOf(cur.ow.name)} yangi maktub oldi`);
  }
};
const _answer2 = answer;
answer = async function (k) {
  const oid = T && T.oid;
  await _answer2(k);
  if (isActive('result') && cur && cur.oid === oid && cur.ow) logAct(`🎯 ${firstOf(me.name)}: ${firstOf(cur.ow.name)}ning archasida ${$('#resScore').textContent}`);
};
const _addStars2 = addStars;
addStars = function (n) { _addStars2(n); if (n === 10) questProgress('stars'); };
let lanternLogged = '';
const _lightLantern2 = lightLantern;
lightLantern = async function () {
  await _lightLantern2();
  const s = effStreak(meData), key = ymd() + '-' + s;
  if ([3, 7, 14, 30, 50, 100].includes(s) && meData.lastLit === ymd() && lanternLogged !== key) {
    lanternLogged = key;
    logAct(`🔥 ${firstOf(me.name)} Qalb Chirog'ini ${s} kun ketma-ket yoqdi!`);
  }
};

function bindRetention() {
  $('#btnFreeze').onclick = freezeTree;
  $('#btnThaw').onclick = thawTree;
  $('#btnQuests').onclick = openQuests;
  $('#questBody').onclick = e => { if (e.target.closest('#claimChest')) claimChest(); };
}
function retentionInit() { questInit(); tickerInit(); }

/* =====================================================
   SOCIAL: anonim chat, niqobni yechish, radar, taxmin
   ===================================================== */
const cApi = (p, body) => apiX(p, body ? 'POST' : 'GET', body);
let CH = { id: null, last: '', msgs: [], view: null, timer: null, arm: '', guess: null };
const hhmm = ts => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const chAv = (p, s) => p && p.anon
  ? `<span class="anon-av" style="width:${s}px;height:${s}px;--h:${p.hue || 0}"><i style="font-size:${Math.round(s * .5)}px">${esc(p.emoji || '🎭')}</i></span>`
  : avEl(p || {}, s);
const setNavChats = () => $$('.nav button').forEach(b => b.classList.toggle('on', b.dataset.go === 'chats'));
function setBadge(n) { const b = $('[data-go="chats"] .nbadge'); if (b) { b.hidden = !n; b.textContent = n > 9 ? '9+' : n; } }

/* ---- 18+ tasdiq (anonim funksiyalar uchun) ---- */
async function ensureAdult() {
  if (window.__adultOk) return true;
  try { const r = await cApi('/api/social/me'); if (r && r.adult) { window.__adultOk = true; return true; } } catch (e) {}
  return new Promise(resolve => { window.__adultResolve = resolve; $('#adultOk').checked = false; $('#adultGo').disabled = true; openModal('m-adult'); });
}
async function acceptAdult() {
  const r = await cApi('/api/social/adult', { guessable: $('#adultGuess').checked });
  if (!r.ok) return toast(r.error || 'Xato');
  window.__adultOk = true; closeModals();
  if (window.__adultResolve) { window.__adultResolve(true); window.__adultResolve = null; }
}

/* ---- Anonim yozish (birovning archasidan) ---- */
async function startAnon(oid) {
  if (!(await ensureAdult())) return;
  const r = await cApi('/api/chat/start', { to: oid });
  if (!r.ok) return toast(r.error || 'Xato');
  openChat(r.id);
}

/* ---- Radar ---- */
async function runRadar() {
  if (!(await ensureAdult())) return;
  const b = $('#btnRadar');
  b.disabled = true; b.textContent = '🧲 Qidirilmoqda…';
  try {
    const r = await cApi('/api/radar', {});
    if (!r.ok) return toast(r.error || 'Xato');
    if (r.found) { haptic('heavy'); toast(`🧲 ${r.pct}% mos inson topildi!`); openChat(r.id); }
    else toast(`80%+ mos inson hozircha yo'q (eng yaqini ${r.best}%). Do'stlaringizni taklif qiling!`, true);
  } finally { b.disabled = false; b.textContent = '🧲 Menga mos insonni top'; }
}

/* ---- Chatlar ro'yxati ---- */
async function chatsView() {
  show('chats'); setNavChats();
  const box = $('#chatList');
  box.innerHTML = '<div class="load"><div class="spinner"></div></div>';
  try {
    const [r, s] = await Promise.all([cApi('/api/chat/list'), cApi('/api/social/me')]);
    if (!r.ok) { box.innerHTML = `<p class="mut center">${esc(r.error || 'Yuklanmadi')}</p>`; return; }
    if (s && s.ok) $('#optGuess').checked = s.guessable !== false;
    box.innerHTML = r.chats.map(c => `<div class="glass row chat-item" data-id="${esc(c.id)}">${chAv(c.peer, 44)}<span class="nm"><b>${esc(c.peer.name)}</b><br><span class="mut small">${c.closed ? '🚫 Chat yopilgan' : c.last ? (c.last.mine ? 'Siz: ' : '') + esc(c.last.t) : 'Yangi chat'}</span></span>${c.unread ? `<b class="unread">${c.unread}</b>` : ''}</div>`).join('')
      || `<div class="card glass center"><p>Hozircha chat yo'q.</p><p class="mut">Birovning archasida «🎭 Anonim yozish» ni bosing yoki «🧲 Menga mos insonni top» dan foydalaning.</p></div>`;
    setBadge(r.unreadTotal || 0);
  } catch (e) { box.innerHTML = '<p class="mut center">Yuklanmadi</p>'; }
}

/* ---- Suhbat ---- */
async function openChat(id) {
  clearInterval(CH.timer);
  CH = { id, last: '', msgs: [], view: null, timer: null, arm: '', guess: null };
  show('chat'); setNavChats();
  $('#msgList').innerHTML = '<div class="load"><div class="spinner"></div></div>';
  if (!(await pollChat(true))) return chatsView();
  CH.timer = setInterval(() => { if (isActive('chat') && !document.hidden) pollChat(); }, 3000);
}
async function pollChat(scroll) {
  try {
    const r = await cApi(`/api/chat/get?id=${encodeURIComponent(CH.id)}&after=${encodeURIComponent(CH.last)}`);
    if (!r.ok) { toast(r.error || 'Xato'); return false; }
    CH.view = r.view;
    const fresh = r.msgs.filter(m => m.k !== CH.last);
    if (fresh.length) { CH.msgs.push(...fresh); CH.last = fresh[fresh.length - 1].k; }
    renderChat(scroll || fresh.length > 0);
    return true;
  } catch (e) { return false; }
}
function renderChat(scroll) {
  const v = CH.view; if (!v) return;
  const sub = v.revealed ? '✅ Tanishgansiz' : v.peer.anon ? '🎭 Anonim suhbatdosh' : `🎭 Siz anonimsiz${v.me.alias ? ': ' + esc(v.me.alias.name) + ' ' + esc(v.me.alias.emoji) : ''}`;
  $('#chatWho').innerHTML = `${chAv(v.peer, 44)}<div class="chat-id"><b>${esc(v.peer.name)}</b><span class="mut small">${sub}</span></div>`;
  let a = '';
  if (!v.closed) {
    if (!v.revealed) a += `<button class="mini ${v.unmask.me ? '' : 'ok'}" data-act="unmask">${v.unmask.me ? '⏳ Javob kutilmoqda' : v.unmask.peer ? '🤝 Sherigingiz tayyor! Niqobni yeching' : '🤝 Niqobni yechish (Tanishish)'}</button>`;
    if (v.canGuess) a += '<button class="mini" data-act="guess">🎯 Kimligini top</button>';
    a += '<button class="mini danger" data-act="block">🚫 Bloklash</button><button class="mini" data-act="report">🚩 Shikoyat</button>';
  }
  $('#chatActs').innerHTML = a;
  const rv = $('#chatReveal');
  if (v.revealed) {
    rv.hidden = false;
    rv.innerHTML = `${avEl(v.peer, 56)}<div><b>${esc(v.peer.name)}</b><br>${v.peer.username ? `<a class="tglink" data-user="${esc(v.peer.username)}">@${esc(v.peer.username)}</a>` : '<span class="mut small">Username yo\'q</span>'}</div>`;
  } else if (v.guessedPeer) {
    rv.hidden = false;
    rv.innerHTML = `${avEl(v.guessedPeer, 44)}<div>🎉 Siz topdingiz: <b>${esc(v.guessedPeer.name)}</b><br><span class="mut small">@username niqob ikki tomonlama yechilgach ochiladi</span></div>`;
  } else rv.hidden = true;
  $('#msgList').innerHTML = CH.msgs.map(m => `<div class="msg ${m.mine ? 'me' : 'them'}"><span>${esc(m.t)}</span><i>${hhmm(m.ts)}</i></div>`).join('') || '<p class="mut center">Birinchi xabarni yozing 👋</p>';
  $('#msgInput').disabled = $('#msgSend').disabled = !!v.closed;
  $('#msgInput').placeholder = v.closed ? 'Chat yopilgan' : 'Xabar yozing…';
  if (scroll) window.scrollTo(0, document.body.scrollHeight);
}
async function sendMsg() {
  const inp = $('#msgInput'), t = inp.value.trim();
  if (!t || !CH.id) return;
  inp.value = '';
  const r = await cApi('/api/chat/send', { id: CH.id, text: t });
  if (!r.ok) { toast(r.error || 'Yuborilmadi'); inp.value = t; return; }
  pollChat(true);
}
function arm(name, msg) {
  if (CH.arm === name) { CH.arm = ''; return true; }
  CH.arm = name; toast(msg);
  setTimeout(() => { if (CH.arm === name) CH.arm = ''; }, 4000);
  return false;
}
async function chatAct(e) {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act;
  if (act === 'unmask') {
    if (!arm('unmask', "Aniqmi? Ikkala tomon bossa, ism, rasm va @username ochiladi. Yana bosing")) return;
    const r = await cApi('/api/chat/unmask', { id: CH.id });
    if (!r.ok) return toast(r.error || 'Xato');
    toast(r.revealed ? '🎉 Niqob yechildi!' : '⏳ Sherigingiz javobini kutamiz'); haptic('medium'); pollChat(true);
  } else if (act === 'guess') openGuess();
  else if (act === 'block') {
    if (!arm('block', 'Bloklansa chat yopiladi. Yana bosing')) return;
    await cApi('/api/chat/block', { id: CH.id }); toast('🚫 Bloklandi'); chatsView();
  } else if (act === 'report') {
    if (!arm('report', 'Shikoyat adminga yuboriladi. Yana bosing')) return;
    const r = await cApi('/api/chat/report', { id: CH.id }); toast(r.ok ? '🚩 Shikoyat yuborildi. Rahmat!' : 'Xato');
  }
}

/* ---- «3 ta variantdan topish» ---- */
function renderGuess(r) {
  CH.guess = r;
  const over = r.state === 'over';
  $('#guessBody').innerHTML = `<p class="mut">Suhbatdoshingiz shu 3 kishidan biri. Kim deb o'ylaysiz?</p>` +
    r.opts.map(o => `<button class="opt gopt" data-pick="${esc(o.id)}" ${o.tried || over ? 'disabled' : ''}>${avEl(o, 40)}<b>${esc(o.name)}</b>${o.tried ? ' ❌' : ''}</button>`).join('') +
    (r.state === 'retry' ? `<div class="glass letter"><b>🔒 Keyingi urinish</b><p class="mut small">Yana urinish uchun 2 ta yangi do'stingiz havolangiz orqali kirishi kerak. Hozir: <b>${r.credits || 0}/2</b></p><button class="btn gold" id="guessInvite">📨 Do'stlarni taklif qilish</button></div>` : '') +
    (over ? `<p class="center">O'yin tugadi. Niqobni yechib tanishishingiz mumkin 🤝</p>` : '');
}
async function openGuess() {
  const r = await cApi('/api/chat/guess-start', { id: CH.id });
  if (!r.ok) return toast(r.error || 'Xato');
  renderGuess(r); openModal('m-guess');
}
async function guessClick(e) {
  if (e.target.closest('#guessInvite')) return shareLink(link('ref_' + me.id), SHARE_TXT);
  const b = e.target.closest('[data-pick]'); if (!b || b.disabled) return;
  const r = await cApi('/api/chat/guess', { id: CH.id, pick: b.dataset.pick });
  if (r.error === 'need_invites') { renderGuess({ ...CH.guess, state: 'retry', credits: r.credits }); return toast("2 ta yangi do'stni taklif qiling"); }
  if (!r.ok) return toast(r.error || 'Xato');
  if (r.correct) {
    haptic('heavy');
    $('#guessBody').innerHTML = `<div class="center"><div class="big">🎉</div><h2>To'g'ri topdingiz!</h2>${avEl(r.guessed, 72)}<h2>${esc(r.guessed.name)}</h2><p class="mut">Suhbatdoshingizga xabar yuborildi. @username ikkala tomon niqobni yechgach ochiladi.</p></div>`;
    pollChat(true);
  } else { haptic('light'); toast("❌ Noto'g'ri"); renderGuess(r); }
}

/* ---- Ulanish ---- */
const _show3 = show;
show = function (n) { if (n !== 'chat' && CH.timer) { clearInterval(CH.timer); CH.timer = null; } return _show3(n); };

function bindSocial() {
  $('[data-go="chats"]').onclick = chatsView;
  $('#btnAnon').onclick = () => startAnon(cur.oid);
  $('#btnRadar').onclick = runRadar;
  $('#optGuess').onchange = e => cApi('/api/social/settings', { guessable: e.target.checked });
  $('#chatList').onclick = e => { const r = e.target.closest('.chat-item'); if (r) openChat(r.dataset.id); };
  $('#chatBack').onclick = chatsView;
  $('#msgSend').onclick = sendMsg;
  $('#msgInput').onkeydown = e => { if (e.key === 'Enter') sendMsg(); };
  $('#chatActs').onclick = chatAct;
  $('#chatReveal').onclick = e => { const a = e.target.closest('[data-user]'); if (a) { const u = 'https://t.me/' + a.dataset.user; if (tg) tg.openTelegramLink(u); else window.open(u); } };
  $('#adultOk').onchange = e => { $('#adultGo').disabled = !e.target.checked; };
  $('#adultGo').onclick = acceptAdult;
  $('#guessBody').onclick = guessClick;
}
async function socialInit() {
  const poll = async () => { if (document.hidden) return; try { const r = await cApi('/api/chat/unread'); if (r.ok) setBadge(r.unreadTotal || 0); } catch (e) {} };
  poll(); setInterval(poll, 40000);
  const cid = params.get('chat');
  if (cid) openChat(cid);
}

/* =====================================================
   V3 BLOKI: kategoriyalar, juftlik mosligi, hadya, baraka,
   kapsula, viloyatlar, o'yinlar, musiqa, til tizimi
   ===================================================== */
const sleepMs = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 0) Til tizimi (i18n) ---------- */
// Rus va ingliz tilini shu tuzilmada qo'shish mumkin: LOCALES.ru = { 'nav.home': 'Моё дерево', ... }
const LOCALES = { uz: {} };
const getLang = () => { try { return localStorage.getItem('qa_lang') || 'uz'; } catch (e) { return 'uz'; } };
const t = (key, fb) => ((LOCALES[getLang()] || {})[key]) || fb || key;
function applyI18n(lang) {
  const d = LOCALES[lang] || {};
  document.documentElement.dataset.lang = lang; document.documentElement.lang = lang;
  $$('[data-i18n]').forEach(el => { if (d[el.dataset.i18n] !== undefined) el.textContent = d[el.dataset.i18n]; });
  $$('[data-i18n-aria]').forEach(el => { if (d[el.dataset.i18nAria] !== undefined) el.setAttribute('aria-label', d[el.dataset.i18nAria]); });
}

/* ---------- 1) Fon musiqasi (Web Audio: fayl ham, litsenziya ham kerak emas) ---------- */
const MUSIC_SCALES = {
  night: { chords: [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]], bell: [523.25, 587.33, 659.25, 783.99, 880], wave: 'sine', dur: 4.2 },
  sakura: { chords: [[293.66, 329.63, 440], [246.94, 293.66, 369.99], [220, 293.66, 329.63], [329.63, 440, 493.88]], bell: [587.33, 659.25, 739.99, 880, 987.77], wave: 'triangle', dur: 4.6 },
  neon: { chords: [[196, 246.94, 293.66], [220, 277.18, 329.63], [174.61, 220, 277.18], [185, 233.08, 277.18]], bell: [392, 466.16, 554.37, 698.46, 783.99], wave: 'sawtooth', dur: 3.6 }
};
const Music = {
  ctx: null, master: null, on: false, vol: .4, timer: null, step: 0,
  init() {
    try { this.vol = parseFloat(localStorage.getItem('qa_vol') || '.4'); this.on = localStorage.getItem('qa_music') === '1'; } catch (e) {}
    const wasOn = this.on; this.on = false; this.ui();
    if (wasOn) { const go = () => { this.start(); window.removeEventListener('pointerdown', go); }; window.addEventListener('pointerdown', go); }
  },
  ui() { const b = $('#btnMusic'); if (b) b.classList.toggle('on', this.on); const o = $('#optMusic'); if (o) o.checked = this.on; const v = $('#musicVol'); if (v) v.value = Math.round(this.vol * 100); },
  start() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return toast("Brauzer musiqani qo'llamaydi");
      this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.vol * .35;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
      const dl = this.ctx.createDelay(1); dl.delayTime.value = .38;
      const fb = this.ctx.createGain(); fb.gain.value = .35;
      dl.connect(fb); fb.connect(dl);
      this.master.connect(lp); lp.connect(this.ctx.destination); lp.connect(dl); dl.connect(this.ctx.destination);
    }
    this.ctx.resume(); this.on = true; this.save(); this.ui();
    clearTimeout(this.timer); this.step = 0; this.tick();
  },
  tick() {
    if (!this.on) return;
    const sc = MUSIC_SCALES[document.body.dataset.theme] || MUSIC_SCALES.night;
    const now = this.ctx.currentTime, ch = sc.chords[this.step++ % sc.chords.length];
    ch.forEach((f, i) => this.note(f, now + i * .08, sc.dur * 1.05, sc.wave, .5));
    for (let k = 0; k < 3; k++) if (Math.random() < .7) this.note(sc.bell[Math.floor(Math.random() * sc.bell.length)], now + .6 + k * (sc.dur / 3) + Math.random() * .4, 2.2, 'sine', .22);
    this.timer = setTimeout(() => this.tick(), sc.dur * 1000);
  },
  note(f, at, dur, wave, amp) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = wave; o.frequency.value = f;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(amp * .3, at + Math.min(1.2, dur * .3));
    g.gain.exponentialRampToValueAtTime(.0001, at + dur);
    o.connect(g); g.connect(this.master); o.start(at); o.stop(at + dur + .1);
  },
  stop() { clearTimeout(this.timer); this.on = false; if (this.ctx) this.ctx.suspend(); this.save(); this.ui(); },
  toggle() { if (this.on) this.stop(); else this.start(); },
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v * .35; try { localStorage.setItem('qa_vol', String(v)); } catch (e) {} },
  save() { try { localStorage.setItem('qa_music', this.on ? '1' : '0'); } catch (e) {} }
};
document.addEventListener('visibilitychange', () => { if (Music.ctx && Music.on) { if (document.hidden) Music.ctx.suspend(); else Music.ctx.resume(); } });

/* ---------- 2) Test kategoriyalari ---------- */
const CATS = {
  lovers: ['❤️', 'Juftliklar uchun'], match: ['💞', 'Juftlik Mosligi'], family: ['🏡', 'Oila'], friends: ['🤝', "Chin do'stlar"],
  girls: ['👯‍♀️', 'Dugonalar siri'], classmates: ['🎓', 'Sinfdosh va kursdoshlar'], secret: ['🤫', 'Maxfiy savollar'], funny: ['😂', 'Kulgili test']
};
// Har bir kategoriya: 10 ta asosiy savoldan keyin qo'shiladigan 5 ta mavzuli savol
const CATQ = {
  lovers: [
    { q: "Sevgilingiz bilan eng yoqimli lahza qaysi?", o: ["Birga choy ichish", "Sayr qilish", "Telefonda gaplashish", "Kutilmagan sovg'a"] },
    { q: "Sadoqat sizningcha nima?", o: ["Har doim rost gapirish", "Qiyin damda yonida bo'lish", "Boshqalarga qaramaslik", "Va'daga vafo"] },
    { q: "Janjaldan keyin kim birinchi yarashadi?", o: ["Men", "U", "Ikkalamiz", "Vaqt hal qiladi"] },
    { q: "Sevgini qanday ko'rsatasiz?", o: ["So'z bilan", "Sovg'a bilan", "G'amxo'rlik bilan", "Vaqt ajratib"] },
    { q: "Kelajakdagi orzuyingiz?", o: ["Katta to'y", "Tinch oila", "Birga sayohatlar", "Ko'p farzand"] }
  ],
  family: [
    { q: "Oilada eng ko'p kim bilan gaplashasiz?", o: ["Onam", "Otam", "Aka-uka", "Opa-singil"] },
    { q: "Oila dasturxonida eng sevimli taom?", o: ["Palov", "Manti", "Sho'rva", "Somsa"] },
    { q: "Bayramda eng yoqimli narsa?", o: ["Hamma yig'ilishi", "Sovg'alar", "Mazali taomlar", "Kattalar duosi"] },
    { q: "Oilangizning eng katta qadriyati?", o: ["Hurmat", "Mehr-oqibat", "Halollik", "Birdamlik"] },
    { q: "Bolaligingizda qaysi o'yin sevimli edi?", o: ["Yashirinmachoq", "Oshiq", "Futbol", "Qo'g'irchoq yoki mashinalar"] }
  ],
  friends: [
    { q: "Do'stingizga qanday yordam berasiz?", o: ["Doim tinglayman", "Pul bilan", "Maslahat bilan", "Birga ishlashib"] },
    { q: "Do'st sifatida kuchli tomoningiz?", o: ["Sodiqlik", "Hazilkashlik", "Sir saqlash", "Doim yonida bo'lish"] },
    { q: "Do'stlar bilan eng yaxshi dam olish?", o: ["Choyxona", "Tabiat", "Kino", "O'yin kechasi"] },
    { q: "Do'st xato qilsa nima qilasiz?", o: ["Ochiq aytaman", "Kechiraman", "Tushuntiraman", "Jim turaman"] },
    { q: "Eng esda qolgan do'stlik xotirasi?", o: ["Sayohat", "Maktab yillari", "Qiyin kun", "Bayram"] }
  ],
  girls: [
    { q: "Dugonalar bilan nima haqida ko'p gaplashasiz?", o: ["Orzular", "Kulgili voqealar", "Sirlar", "Moda va go'zallik"] },
    { q: "Dugonangizning siri sizda qanchalik xavfsiz?", o: ["Qabrgacha", "Ishonchli", "Ba'zan aytib qo'yaman", "Aytmayman, lekin kulib yuboraman"] },
    { q: "Birga qaysi joyga borishni xohlaysiz?", o: ["Kafe", "Park", "Do'kon", "Sayohat"] },
    { q: "Dugonangiz sizga eng ko'p nima deydi?", o: ["«Sen eng yaxshisan»", "«Ehtiyot bo'l»", "«Hammasini aytib ber»", "«Kulgi qilma»"] },
    { q: "Eng yaxshi dugonalik fazilati?", o: ["Samimiylik", "Rashk qilmaslik", "Sir saqlash", "Doim qo'llab-quvvatlash"] }
  ],
  classmates: [
    { q: "Maktab yoki universitetda eng yoqqan fan?", o: ["Matematika", "Adabiyot", "Tarix", "Sport"] },
    { q: "Eng esda qolgan dars lahzasi?", o: ["Dars qoldirish", "Imtihon", "Tanaffus", "Sinf sayohati"] },
    { q: "Sinfdoshlar orasida siz kim edingiz?", o: ["Faol", "Sokin", "Hazilkash", "A'lochi"] },
    { q: "O'qituvchining qaysi gapi esingizda?", o: ["Maqtovi", "Tanbehi", "Maslahati", "Hazili"] },
    { q: "Sinfdoshlar bilan qayta uchrashsangiz?", o: ["Hammasini quchoqlayman", "Eski xotiralarni eslayman", "Suratga tushamiz", "Choyxonaga boramiz"] }
  ],
  secret: [
    { q: "Hech kimga aytmagan orzuyingiz?", o: ["Mashhur bo'lish", "Juda boy bo'lish", "Dunyo bo'ylab yurish", "Yangi hayot boshlash"] },
    { q: "Eng katta qo'rquvingiz?", o: ["Yolg'izlik", "Muvaffaqiyatsizlik", "Yaqinlarni yo'qotish", "Balandlik"] },
    { q: "Hech kim bilmaydigan odatingiz?", o: ["Tunda kech uxlash", "O'zim bilan gaplashish", "Eski xabarlarni o'qish", "Ichimda qo'shiq aytish"] },
    { q: "Kimgadir aytolmagan gapingiz?", o: ["Rahmat", "Kechirasiz", "Sizni sevaman", "Sizni sog'indim"] },
    { q: "Agar vaqtni ortga qaytara olsangiz?", o: ["Bolalikka", "Maktabga", "Bir qarorni o'zgartirardim", "Hech narsani o'zgartirmayman"] }
  ],
  funny: [
    { q: "Eng kulgili holat qaysi?", o: ["Ko'chada yiqilish", "Noto'g'ri odamga salom berish", "Telefonni qidirib, qo'lida topish", "Jiddiy joyda kulib yuborish"] },
    { q: "Agar hayvon bo'lsangiz?", o: ["Mushuk", "Ot", "Qush", "Ayiq"] },
    { q: "Sizning «superkuchingiz»?", o: ["Uxlash", "Ovqatlanish", "Kechikish", "Hazil qilish"] },
    { q: "Ertalab birinchi nima qilasiz?", o: ["Telefonga qarayman", "Choy ichaman", "Yana uxlayman", "Ko'zguga qarayman"] },
    { q: "Eng qiziq «bahonangiz»?", o: ["Internet yo'q edi", "Telefon o'chib qoldi", "Yo'lda tirbandlik", "Eslolmayman"] }
  ]
};

// Umumiy savol-javob oynasi (test ekranidan foydalanadi): javoblar massivi yoki bekor qilinsa null qaytaradi
const QA = { active: false, cancel: null };
const TEST_HINT = "Archa egasi nima deb javob bergan deb o'ylaysiz?";
function runQA(qs, prefix, hint) {
  return new Promise(resolve => {
    let i = 0; const ans = [];
    QA.active = true;
    const hintEl = $('#screen-test p.mut'); if (hintEl) hintEl.textContent = hint;
    const finish = v => { QA.active = false; if (hintEl) hintEl.textContent = TEST_HINT; resolve(v); };
    QA.cancel = () => finish(null);
    const render = () => {
      $('#testStep').textContent = `${prefix} ${i + 1} / ${qs.length}`;
      $('#testBar').style.width = ((i / qs.length) * 100) + '%';
      $('#testQ').textContent = qs[i].q;
      $('#testOpts').innerHTML = qs[i].o.map((o, k) => `<button class="opt" data-k="${k}">${esc(o)}</button>`).join('');
      $('#testOpts').onclick = e => {
        const b = e.target.closest('.opt'); if (!b) return;
        ans[i] = parseInt(b.dataset.k, 10); i++;
        if (i < qs.length) render(); else finish(ans);
      };
    };
    show('test'); render();
  });
}
function catsView() {
  show('cats');
  const cur0 = meData.cat || '';
  $$('#catGrid .cat-card').forEach(c => c.classList.toggle('on', c.dataset.cat === cur0));
}
async function selectCat(cat) {
  if (cat === 'match') return matchView();
  const cs = await D.g('castles/' + me.id);
  if (!cs) { toast("Avval 10 ta asosiy savolga javob bering"); return startSetup(); }
  let ans = cs.catAns && cs.catAns[cat];
  if (!ans) {
    ans = await runQA(CATQ[cat], 'Mavzu savoli', "Siz haqingizda to'g'ri javobni tanlang. Do'stlaringiz topishga urinadi.");
    if (!ans) return catsView();
    await D.p(`castles/${me.id}/catAns/${cat}`, ans);
  }
  await D.u('castles/' + me.id, { cat });
  await D.u('users/' + me.id, { cat });
  meData.cat = cat;
  toast(`${CATS[cat][0]} «${CATS[cat][1]}» tanlandi`);
  openTree(me.id);
}

/* ---------- 3) Archa darajasi, kategoriya belgisi ---------- */
const LEVEL_NAMES = { oddiy: '🎄 Oddiy archa', kumush: '🥈 Kumush archa', oltin: '🥇 Oltin archa', olmos: '💎 Olmos archa' };
const levelOf = n => n >= 30 ? 'olmos' : n >= 15 ? 'oltin' : n >= 5 ? 'kumush' : 'oddiy';
function applyLevel() {
  const lv = levelOf(Object.keys(cur.vs || {}).length);
  const el = $('#treeLevel'); el.removeAttribute('data-i18n'); el.dataset.level = lv; el.textContent = LEVEL_NAMES[lv];
  $('#treeWrap').dataset.level = lv;
  const cb = $('#catBadge'), c = cur.cs && cur.cs.cat && CATS[cur.cs.cat];
  cb.hidden = !c; if (c) cb.textContent = `${c[0]} ${c[1]}`;
}

/* ---------- 4) Hadyalar ---------- */
const GIFTS = {
  doppi: { e: '🧢', n: "Oltin Do'ppi", c: 20 }, lamp: { e: '🪔', n: 'Sehrli Chiroq', c: 30 }, dove: { e: '🕊️', n: 'Oq Kabutar', c: 25 },
  samarkand: { e: '🌟', n: 'Samarqand Yulduzi', c: 50 }, heart: { e: '❤️', n: 'Qizil Yurak', c: 10 }
};
const DECORS = { garland: "✨ Oltin girlyanda", bells: '🔔 Sehrli qo\'ng\'iroqlar' };
let giftSel = '', GIFTS_CUR = {};
const hashLite = s => { let h = 7; for (const ch of String(s)) h = (h * 33 + ch.charCodeAt(0)) >>> 0; return h; };
function openGift() {
  giftSel = ''; $('#giftNote').value = ''; $('#giftSend').disabled = true;
  $$('#giftGrid .gift').forEach(g => { g.classList.remove('sel'); g.disabled = (meData.stars || 0) < GIFTS[g.dataset.gift].c; });
  openModal('m-gift');
}
async function sendGift() {
  if (!giftSel || !cur || cur.own) return;
  const r = await apiX('/api/gift/send', 'POST', { to: cur.oid, type: giftSel, note: $('#giftNote').value.trim() });
  if (!r.ok) return toast(r.error || 'Hadya yuborilmadi');
  meData.stars = r.stars; setStarsUI(); closeModals(); haptic('heavy');
  toast(`${GIFTS[giftSel].e} ${GIFTS[giftSel].n} archaga ilindi!`);
  playFx('hearts', `${GIFTS[giftSel].e} Hadya yuborildi`);
  loadGifts(true);
}
async function loadGifts(fresh) {
  if (!cur) return;
  const oid = cur.oid;
  let g = {}; try { g = (await D.g('gifts/' + oid)) || {}; } catch (e) {}
  if (!cur || cur.oid !== oid) return;
  GIFTS_CUR = g; drawGifts(fresh);
}
function drawGifts(fresh) {
  const box = $('#gifts'); if (!box) return;
  let s = '';
  const decors = (cur && cur.ow && cur.ow.decors) || {};
  if (decors.garland) [230, 330, 440, 550].forEach((y, r) => { const hw = hwAt(y) * .82; for (let x = -hw; x <= hw; x += 20) s += `<circle class="bulb" cx="${(200 + x).toFixed(1)}" cy="${(y + Math.abs(x) * .06).toFixed(1)}" r="2.6" fill="#ffd36b" style="animation-delay:${((x + r * 7) % 2 / 2 + 1) % 2}s"/>`; });
  if (decors.bells) [[150, 190], [250, 255], [120, 420], [280, 400], [200, 520]].forEach(([x, y]) => { s += `<text class="gift-item" x="${x}" y="${y}" text-anchor="middle" font-size="15">🔔</text>`; });
  Object.entries(GIFTS_CUR).sort((a, b) => (b[1].time || 0) - (a[1].time || 0)).slice(0, 18).forEach(([id, g]) => {
    const def = GIFTS[g.type]; if (!def) return;
    const h = hashLite(id), y = 170 + (h % 430), hw = Math.max(10, hwAt(y) - 18), x = 200 + (((h >> 5) % 1000) / 500 - 1) * hw;
    const isNew = fresh && Date.now() - (g.time || 0) < 30000;
    s += `<g class="gift-item${isNew ? ' new' : ''}" data-gid="${esc(id)}"><line x1="${x.toFixed(1)}" y1="${y - 14}" x2="${x.toFixed(1)}" y2="${y - 8}" stroke="#ffd36b" stroke-width="1.4"/><text x="${x.toFixed(1)}" y="${y + 6}" text-anchor="middle" font-size="19">${def.e}</text></g>`;
  });
  box.innerHTML = s;
}
function showGift(id) {
  const g = GIFTS_CUR[id], def = g && GIFTS[g.type]; if (!def) return;
  $('#genericBody').innerHTML = `<div class="center"><div style="font-size:64px">${def.e}</div><h2>${esc(def.n)}</h2><p class="mut">${esc(g.fromName || 'Kimdir')} sovg'a qildi</p>${g.note ? `<div class="glass letter"><p>«${esc(g.note)}»</p></div>` : ''}</div>`;
  openModal('m-generic');
}

/* ---------- 5) Kunlik Baraka Qutisi ---------- */
async function openBaraka() {
  const box = $('#barakaBox'), btn = $('#barakaOpen');
  box.className = 'baraka-box'; $('#barakaResult').hidden = true;
  btn.disabled = false; btn.textContent = t('baraka.open', '✨ Qutini ochish');
  openModal('m-baraka');
  try {
    const r = await apiX('/api/baraka/status');
    if (r.ok && !r.canOpen) { btn.disabled = true; btn.textContent = '✅ Bugun ochilgan. Ertaga keling'; }
  } catch (e) {}
}
async function openBarakaBox() {
  const box = $('#barakaBox'), btn = $('#barakaOpen');
  btn.disabled = true; box.classList.add('shake'); haptic('medium');
  let r; try { r = await apiX('/api/baraka/open', 'POST', {}); } catch (e) { r = { ok: false, error: e.message }; }
  await sleepMs(650);
  box.className = 'baraka-box open';
  if (!r.ok) { toast(r.error || 'Xato'); btn.disabled = false; return; }
  const res = $('#barakaResult');
  const icon = r.kind === 'points' ? '💰' : r.kind === 'decor' ? '🎀' : '📜';
  res.hidden = false;
  res.innerHTML = `<div style="font-size:38px">${icon}</div><b>${esc(r.title || '')}</b><p class="wisdom">${esc(r.text || '')}</p>`;
  btn.textContent = '✅ Bugun ochilgan';
  haptic('heavy'); playFx('fireworks', '🎁 Baraka qutisi ochildi!');
  await refreshMe(); setStarsUI();
  if (cur && cur.own) openTree(me.id, true);
}

/* ---------- 6) Juftlik Mosligi (ikki tomonlama) ---------- */
let MT = { code: null, timer: null };
async function matchView() {
  show('match');
  $('#mAvMe').innerHTML = avInner(me); $('#mAvPartner').innerHTML = '?';
  await refreshMatch();
  clearInterval(MT.timer);
  MT.timer = setInterval(() => { if (isActive('match') && !document.hidden) refreshMatch(); else if (!isActive('match')) { clearInterval(MT.timer); MT.timer = null; } }, 4000);
}
async function refreshMatch() {
  try {
    const r = await apiX('/api/match/mine');
    if (!r.ok) { $('#matchStatus').textContent = r.error || 'Xato'; return; }
    renderMatch(r.pair);
  } catch (e) { $('#matchStatus').textContent = 'Yuklanmadi'; }
}
function renderMatch(p) {
  const st = $('#matchStatus'), inv = $('#btnMatchInvite'), go = $('#btnMatchStart'), res = $('#matchResult');
  MT.code = p ? p.code : null; MT.pair = p;
  res.hidden = true; go.hidden = true; inv.hidden = false;
  if (!p) { st.textContent = "Juftingizni taklif qiling: ikkalangiz alohida javob berasiz, keyin moslik foizi chiqadi 💞"; inv.textContent = '📨 Juftimni taklif qilish'; return; }
  $('#mAvPartner').innerHTML = p.partner ? avInner(p.partner) : '?';
  if (p.state === 'wait_partner') { st.textContent = "Juftingiz havolani ochishini kutyapmiz…"; inv.textContent = '📨 Havolani qayta yuborish'; }
  else if (p.state === 'wait_me') { st.textContent = `${esc(p.partner ? p.partner.name : 'Juftingiz')} tayyor! Endi siz javob bering.`; inv.hidden = true; go.hidden = false; }
  else if (p.state === 'wait_other') { st.textContent = "Siz javob berdingiz. Juftingiz javobini kutamiz ⏳"; inv.hidden = true; }
  else if (p.state === 'done') {
    st.textContent = ''; inv.hidden = true; res.hidden = false;
    $('#matchPct').textContent = p.pct + '%'; $('#matchAi').textContent = p.ai || '';
  }
}
async function matchInvite() {
  let code = MT.code;
  if (!code) { const r = await apiX('/api/match/create', 'POST', {}); if (!r.ok) return toast(r.error || 'Xato'); code = r.code; MT.code = code; }
  shareLink(link('match_' + code), "💞 Juftlik moslik testini birga ishlaymiz! Havolani oching:");
}
async function matchStart() {
  if (!MT.code) return;
  const ans = await runQA(QS, 'Savol', "O'zingiz haqingizda to'g'ri javobni tanlang. Juftingiz javoblarini ko'rmaydi.");
  if (!ans) return matchView();
  const r = await apiX('/api/match/answer', 'POST', { code: MT.code, answers: ans });
  if (!r.ok) toast(r.error || 'Xato');
  matchView();
}
async function joinMatch(code) {
  const r = await apiX('/api/match/join', 'POST', { code });
  if (!r.ok) { toast(r.error || "Havola eskirgan"); return; }
  matchView();
}
async function makeMatchCard() {
  const th = document.body.dataset.theme, P = PAL[th], c = $('#storyCanvas'), x = c.getContext('2d');
  const p = MT.pair || {};
  x.clearRect(0, 0, 1080, 1920); drawBackground(x, P, th); x.textAlign = 'center';
  x.fillStyle = P.acc; x.font = '800 84px sans-serif'; x.fillText('Juftlik Mosligi', 540, 280);
  [[330, me.name], [750, (p.partner && p.partner.name) || 'Juftim']].forEach(([cx, nm], i) => {
    x.fillStyle = '#1a2250'; x.strokeStyle = P.acc; x.lineWidth = 8; x.beginPath(); x.arc(cx, 560, 120, 0, 7); x.fill(); x.stroke();
    x.fillStyle = P.acc; x.font = '800 110px sans-serif'; x.fillText(String(nm)[0].toUpperCase(), cx, 598);
    x.fillStyle = '#fff'; x.font = '600 44px sans-serif'; x.fillText(String(nm).split(' ')[0].slice(0, 12), cx, 740);
  });
  x.font = '120px sans-serif'; x.fillText('💞', 540, 590);
  x.fillStyle = P.acc; x.shadowColor = P.glow; x.shadowBlur = 50; x.font = '900 360px sans-serif'; x.fillText((p.pct || 0) + '%', 540, 1130); x.shadowBlur = 0;
  x.fillStyle = '#fff'; x.font = '700 50px sans-serif';
  const words = String(p.ai || 'Qalblaringiz bir-biriga yaqin').split(' '); let line = '', y = 1290;
  words.forEach(w => { if ((line + w).length > 30) { x.fillText(line, 540, y); y += 64; line = ''; } line += w + ' '; });
  x.fillText(line, 540, y);
  bottomTexts(x, P, 'Bizning moslikimiz qancha?', "Sen ham juftingni taklif qil");
  return new Promise(r => c.toBlob(r, 'image/png'));
}
const _makeCard3 = makeCard;
makeCard = async function (kind) { return kind === 'match' ? makeMatchCard() : _makeCard3(kind); };
function shareMatch() { if (tg && typeof tg.shareToStory === 'function') shareToTelegramStory('match'); else shareToInstagramStory('match'); }

/* ---------- 7) 2027 Vaqt Kapsulasi ---------- */
const CAP_UNLOCK = Date.UTC(2026, 11, 31, 19, 0, 0);   // 2027-01-01 00:00 (Toshkent)
async function capsuleView() {
  show('capsule');
  const left = Math.ceil((CAP_UNLOCK - Date.now()) / 864e5);
  $('#capLeft').textContent = left > 0 ? `(${left} kun qoldi)` : '(ochilgan)';
  try {
    const r = await apiX('/api/capsule/me');
    if (!r.ok) return toast(r.error || 'Xato');
    $('#capText').value = r.wish || '';
    $('#capMail').innerHTML = (r.mail || []).map(m => `<div class="cap-item${m.locked ? ' locked' : ''}"><span class="lock">${m.locked ? '🔒' : '💌'}</span><div><div class="cap-meta">${esc(m.anon ? 'Anonim' : (m.name || ''))}</div><p>${esc(m.text || 'Bu maktub sana kelganda ochiladi')}</p></div></div>`).join('') || '<p class="mut small">Hozircha maktub yo\'q.</p>';
  } catch (e) { toast('Yuklanmadi'); }
}
async function saveCapsule() {
  const text = $('#capText').value.trim();
  if (text.length < 3) return toast('Niyatingizni yozing');
  const r = await apiX('/api/capsule/save', 'POST', { text });
  toast(r.ok ? '🔐 Kapsulaga solindi!' : (r.error || 'Xato'));
}
async function sendCapLetter() {
  const text = $('#capLetterText').value.trim();
  if (text.length < 3 || !cur || cur.own) return toast('Maktubni yozing');
  const r = await apiX('/api/capsule/letter', 'POST', { to: cur.oid, text, anon: $('#capLetterAnon').checked });
  if (r.ok) { closeModals(); $('#capLetterText').value = ''; toast('🔐 Maktub kapsulaga qulflandi'); } else toast(r.error || 'Xato');
}

/* ---------- 8) Viloyatlar Archasi ---------- */
const REGIONS = {
  'tashkent-city': 'Toshkent shahri', tashkent: 'Toshkent viloyati', andijan: 'Andijon', bukhara: 'Buxoro', fergana: "Farg'ona", jizzakh: 'Jizzax',
  khorezm: 'Xorazm', namangan: 'Namangan', navoi: 'Navoiy', kashkadarya: 'Qashqadaryo', karakalpakstan: "Qoraqalpog'iston", samarkand: 'Samarqand',
  syrdarya: 'Sirdaryo', surkhandarya: 'Surxondaryo'
};
async function regionsView() {
  show('regions');
  $('#regionSel').value = meData.region || '';
  await renderRegions();
}
async function renderRegions() {
  const all = (await D.g('users')) || {}, agg = {};
  Object.keys(REGIONS).forEach(c => { agg[c] = { code: c, name: REGIONS[c], lanterns: 0, members: 0, power: 0 }; });
  Object.values(all).forEach(u => { if (u && agg[u.region]) { const a = agg[u.region]; a.members++; a.power += u.power || 0; a.lanterns += effStreak(u); } });
  const list = Object.values(agg).sort((a, b) => b.lanterns - a.lanterns || b.power - a.power);
  const colors = [['#fff3b0', '#d89a1a'], ['#ff8fa0', '#b3122a'], ['#ff8fa0', '#b3122a'], ['#8dffc4', '#0a8f55'], ['#8dffc4', '#0a8f55'], ['#8dffc4', '#0a8f55'], ['#a5e4ff', '#1a6fc4']];
  let i = 0, html = '';
  [1, 2, 3, 4, 4].forEach(n => {
    html += '<div class="rt-row">';
    for (let k = 0; k < n && i < list.length; k++, i++) {
      const r = list[i], c = colors[Math.min(Math.floor(i / 2), 6)] || colors[6];
      html += `<span class="rt-ball${i === 0 ? ' top' : ''}" style="--b1:${i === 0 ? '#fff3b0' : c[0]};--b2:${i === 0 ? '#d89a1a' : c[1]}">${esc(r.name)}<br>🔥${r.lanterns}</span>`;
    }
    html += '</div>';
  });
  $('#regionTree').innerHTML = html;
  const max = Math.max(1, ...list.map(r => r.lanterns));
  $('#regionList').innerHTML = list.map((r, k) => `<div class="glass region-row${r.code === meData.region ? ' mine' : ''}"><span class="rk">${k + 1}</span><span class="nm">${esc(r.name)}<small>👥 ${r.members} · ⚡ ${r.power}</small></span><div class="bar"><i style="width:${Math.round(r.lanterns / max * 100)}%"></i></div><b class="pw">🔥${r.lanterns}</b></div>`).join('');
}
async function setRegion(code) {
  await D.u('users/' + me.id, { region: code });
  meData.region = code;
  toast(code ? `📍 ${REGIONS[code]} tanlandi` : 'Hudud olib tashlandi');
  renderRegions();
}

/* ---------- 9) Mini-o'yinlar (server bilan so'rov orqali) ---------- */
const GM = { kind: '', code: '', timer: null, tick: null, off: 0, last: null };
function stopGames(n) {
  if (n !== 'mystery' && n !== 'race' && (GM.timer || GM.tick)) { clearInterval(GM.timer); clearInterval(GM.tick); GM.timer = GM.tick = null; }
  if (n !== 'match' && MT.timer) { clearInterval(MT.timer); MT.timer = null; }
}
function gamesView() { show('games'); }
function menuView() { show('menu'); }
function gameLink(kind, code) { return link(kind + '_' + code); }
function leaveGame() {
  clearInterval(GM.timer); clearInterval(GM.tick); GM.timer = GM.tick = null;
  if (GM.kind && GM.code) apiX(`/api/${GM.kind}/leave`, 'POST', { code: GM.code }).catch(() => {});
  GM.kind = ''; GM.code = '';
}

/* --- Sirli Mehmon --- */
function mysteryView() {
  show('mystery');
  if (GM.kind === 'mys' && GM.code) return pollMys();
  $('#mysLobby').hidden = false; $('#mysRoom').hidden = true;
}
async function mysEnter(code) {
  GM.kind = 'mys'; GM.code = code; GM.last = null;
  show('mystery'); await pollMys();
  clearInterval(GM.timer); GM.timer = setInterval(() => { if (isActive('mystery') && !document.hidden) pollMys(); }, 2500);
}
async function mysCreate() { const r = await apiX('/api/mys/create', 'POST', {}); if (!r.ok) return toast(r.error || 'Xato'); mysEnter(r.code); }
async function mysJoin(code) {
  code = String(code || '').trim().toUpperCase(); if (!code) return toast('Xona kodini yozing');
  const r = await apiX('/api/mys/join', 'POST', { code }); if (!r.ok) return toast(r.error || 'Xona topilmadi'); mysEnter(r.code || code);
}
async function pollMys() {
  try {
    const r = await apiX('/api/mys/get?code=' + encodeURIComponent(GM.code));
    if (!r.ok) { toast(r.error || 'Xato'); leaveGame(); return mysteryView(); }
    renderMys(r);
  } catch (e) {}
}
function renderMys(r) {
  $('#mysLobby').hidden = true; $('#mysRoom').hidden = false;
  $('#mysRoomCode').textContent = r.code; $('#mysCount').textContent = r.players.length;
  const role = $('#mysRole'), qs = $('#mysQuestions'), gl = $('#mysGuessList'), st = $('#mysStart');
  st.hidden = !(r.host && r.state === 'lobby' && r.players.length >= 3);
  qs.innerHTML = ''; gl.innerHTML = '';
  if (r.state === 'lobby') role.textContent = r.players.length < 3 ? "Kamida 3 o'yinchi kerak. Do'stlarni chaqiring!" : (r.host ? "Hammasi tayyor! Boshlashingiz mumkin." : "Boshlovchi o'yinni boshlashini kutyapmiz…");
  else if (r.me.role === 'mystery') role.textContent = "🎭 Siz — Sirli Mehmonsiz! Savollarga javob bering, sizni topishmasin.";
  else role.textContent = "🔎 Siz qidiruvchisiz. Sirli Mehmon kimligini toping!";
  if (r.state === 'ask') {
    const done = r.feed.map(f => `<div class="q-item"><b>${esc(f.q)}</b>Mehmon: ${esc(f.a)}</div>`).join('');
    if (r.me.role === 'mystery' && r.round && !r.round.answered) qs.innerHTML = done + `<div class="q-item"><b>${r.round.i + 1}/${r.round.total}. ${esc(r.round.q.q)}</b></div>` + r.round.q.o.map((o, k) => `<button class="opt" data-pick="${k}">${esc(o)}</button>`).join('');
    else qs.innerHTML = done + (r.me.role === 'mystery' ? '<p class="mut">Keyingi savol kutilmoqda…</p>' : '<p class="mut">Mehmon javob bermoqda…</p>');
  } else if (r.state === 'guess') {
    qs.innerHTML = r.feed.map(f => `<div class="q-item"><b>${esc(f.q)}</b>Mehmon: ${esc(f.a)}</div>`).join('');
    if (r.me.role === 'mystery') gl.innerHTML = '<p class="mut">Sizni topishmoqda… 🤫</p>';
    else if (r.guessed) gl.innerHTML = '<p class="mut">Taxminingiz qabul qilindi. Natijani kuting ⏳</p>';
    else gl.innerHTML = r.players.filter(p => !p.me).map(p => `<button class="opt" data-guess="${esc(p.id)}">${avEl(p, 34)} ${esc(p.name)}</button>`).join('');
  } else if (r.state === 'end') {
    role.innerHTML = `🎭 Sirli Mehmon: <b>${esc(r.result.mystery.name)}</b>`;
    qs.innerHTML = `<p>${r.result.winners.length ? '🏆 To\'g\'ri topganlar: <b>' + r.result.winners.map(esc).join(', ') + '</b>' : 'Hech kim topa olmadi! Sirli Mehmon g\'olib 🎉'}</p>`;
  }
}

/* --- Tulpor Poygasi --- */
function raceView() {
  show('race');
  if (GM.kind === 'race' && GM.code) return pollRace();
  $('#raceLobby').hidden = false; $('#raceRoom').hidden = true;
}
async function raceEnter(code) {
  GM.kind = 'race'; GM.code = code; GM.last = null;
  show('race'); await pollRace();
  clearInterval(GM.timer); GM.timer = setInterval(() => { if (isActive('race') && !document.hidden) pollRace(); }, 1500);
  clearInterval(GM.tick); GM.tick = setInterval(updRaceTimer, 300);
}
async function raceCreate() { const r = await apiX('/api/race/create', 'POST', { max: parseInt($('#raceMax').value, 10) }); if (!r.ok) return toast(r.error || 'Xato'); raceEnter(r.code); }
async function raceJoin(code) {
  code = String(code || '').trim().toUpperCase(); if (!code) return toast('Poyga kodini yozing');
  const r = await apiX('/api/race/join', 'POST', { code }); if (!r.ok) return toast(r.error || 'Poyga topilmadi'); raceEnter(r.code || code);
}
async function pollRace() {
  try {
    const r = await apiX('/api/race/get?code=' + encodeURIComponent(GM.code));
    if (!r.ok) { toast(r.error || 'Xato'); leaveGame(); return raceView(); }
    GM.off = (r.now || Date.now()) - Date.now(); GM.last = r; renderRace(r);
  } catch (e) {}
}
function updRaceTimer() {
  const r = GM.last; if (!r || !r.q || r.state !== 'play') return;
  const left = Math.max(0, r.q.endsAt - (Date.now() + GM.off));
  $('#raceTimer').style.width = Math.min(100, left / r.q.dur * 100) + '%';
}
function renderRace(r) {
  $('#raceLobby').hidden = true; $('#raceRoom').hidden = false;
  $('#raceStart').hidden = !(r.host && r.state === 'lobby' && r.players.length >= 2);
  $('#racePlayers').textContent = `Poyga kodi: ${r.code} · ${r.players.length}/${r.max} o'yinchi`;
  $('#raceTrack').innerHTML = r.players.map(p => {
    const pct = Math.min(100, p.pos / r.finish * 100);
    return `<div class="lane${p.me ? ' me' : ''}${r.state === 'end' && r.winner && r.winner.id === p.id ? ' win' : ''}"><span class="nm">${esc(p.name)}</span><span class="horse" style="left:calc(${pct}% - ${(pct * 0.34).toFixed(1)}px)">🐎</span></div>`;
  }).join('');
  const q = $('#raceQ'), o = $('#raceOpts');
  if (r.state === 'play' && r.q) {
    q.textContent = `${r.q.i + 1}/${r.q.total}. ${r.q.text}`;
    o.innerHTML = r.q.opts.map((x, k) => `<button class="opt${r.q.answered === k ? ' sel' : ''}${r.q.correct === k ? ' right' : ''}${r.q.answered === k && r.q.correct !== undefined && r.q.correct !== k ? ' wrong' : ''}" data-pick="${k}" ${r.q.answered !== undefined && r.q.answered !== null ? 'disabled' : ''}>${esc(x)}</button>`).join('');
    updRaceTimer();
  } else if (r.state === 'end') {
    q.textContent = r.winner ? `🏆 G'olib: ${r.winner.name}!` : 'Poyga tugadi'; o.innerHTML = '';
    $('#raceTimer').style.width = '0%';
  } else { q.textContent = r.host ? "O'yinchilar to'planmoqda. 2 kishi bo'lsa boshlang!" : 'Boshlovchi poygani boshlashini kutyapmiz…'; o.innerHTML = ''; }
}

/* ---------- 10) Sozlamalar ---------- */
function settingsView() {
  show('settings');
  $('#langSel').value = getLang(); Music.ui();
}

/* ---------- Mavjud funksiyalarga ulanish ---------- */
// getQs va saveTree ga kategoriya qo'shildi (pastdagi python o'zgartirishlari), bu yerda faqat o'rab olinadiganlar
const NAV_OF = { letters: 'menu', passport: 'menu', cats: 'menu', match: 'menu', capsule: 'menu', regions: 'menu', settings: 'menu', admin: 'menu', menu: 'menu', games: 'games', mystery: 'games', race: 'games' };
const _show4 = show;
show = function (n) {
  stopGames(n);
  const r = _show4(n);
  if (NAV_OF[n]) $$('.nav button').forEach(b => b.classList.toggle('on', b.dataset.go === NAV_OF[n]));
  return r;
};
const _openTree3 = openTree;
openTree = async function (oid, silent) {
  const r = await _openTree3(oid, silent);
  try {
    if (cur && cur.oid === oid) {
      applyLevel(); loadGifts();
      watch('gf', 'gifts/' + oid, () => { if (isActive('home') && cur && cur.oid === oid) loadGifts(true); });
    }
  } catch (e) {}
  return r;
};
const _themeSet = setTheme;
setTheme = function (tname) { _themeSet(tname); if (Music.on) { Music.step = 0; } };

function bindV3() {
  // pastki menyu
  $$('.nav button').forEach(b => { if (b.dataset.go === 'games') b.onclick = gamesView; if (b.dataset.go === 'menu') b.onclick = menuView; });
  // menyu va o'yinlar kartalari
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]');
    if (o && !o.classList.contains('js-admin') && !o.classList.contains('js-report')) {
      const k = o.dataset.open;
      ({ letters: lettersView, passport: passportView, cats: catsView, match: matchView, capsule: capsuleView, regions: regionsView, settings: settingsView })[k]?.();
    }
    const g = e.target.closest('[data-game]');
    if (g) {
      const k = g.dataset.game;
      if (k === 'mystery') mysteryView();
      else if (k === 'race') raceView();
      else if (k === 'baraka') openBaraka();
      else if (k === 'freeze') { toast("Do'stingiz archasiga kiring va «❄️ Muzlatish» ni bosing", true); rankView(); }
    }
  });
  // kategoriyalar
  $('#catGrid').onclick = e => { const c = e.target.closest('.cat-card'); if (c) selectCat(c.dataset.cat); };
  $('#btnCats').onclick = catsView;
  $('#btnCatCustom').onclick = openQBuilder;
  const origCancel = $('#testCancel').onclick;
  $('#testCancel').onclick = e => (QA.active ? QA.cancel() : origCancel(e));
  // juftlik mosligi
  $('#btnMatchInvite').onclick = matchInvite;
  $('#btnMatchStart').onclick = matchStart;
  $('#btnMatchShare').onclick = shareMatch;
  // hadya, baraka, kapsula
  $('#btnGift').onclick = openGift;
  $('#giftGrid').onclick = e => {
    const g = e.target.closest('.gift'); if (!g || g.disabled) return;
    giftSel = g.dataset.gift; $$('#giftGrid .gift').forEach(x => x.classList.toggle('sel', x === g)); $('#giftSend').disabled = false;
  };
  $('#giftSend').onclick = sendGift;
  $('#gifts').addEventListener('click', e => { const g = e.target.closest('[data-gid]'); if (g) showGift(g.dataset.gid); });
  $('#btnBaraka').onclick = openBaraka;
  $('#barakaOpen').onclick = openBarakaBox;
  $('#capSave').onclick = saveCapsule;
  $('#btnCapLetter').onclick = () => { $('#capLetterText').value = ''; openModal('m-capletter'); };
  $('#capLetterSend').onclick = sendCapLetter;
  // viloyatlar, sozlamalar, musiqa
  $('#regionSel').onchange = e => setRegion(e.target.value);
  $('#btnMusic').onclick = () => Music.toggle();
  $('#optMusic').onchange = e => { if (e.target.checked) Music.start(); else Music.stop(); };
  $('#musicVol').oninput = e => Music.setVol(e.target.value / 100);
  $('#btnSetTheme').onclick = () => openModal('m-theme');
  $('#langSel').onchange = e => { try { localStorage.setItem('qa_lang', e.target.value); } catch (x) {} applyI18n(e.target.value); };
  // o'yinlar
  $('#mysCreate').onclick = mysCreate;
  $('#mysJoin').onclick = () => mysJoin($('#mysCode').value);
  $('#mysStart').onclick = async () => { const r = await apiX('/api/mys/start', 'POST', { code: GM.code }); if (!r.ok) toast(r.error || 'Xato'); pollMys(); };
  $('#mysShare').onclick = () => shareLink(gameLink('mys', GM.code), `🎭 Sirli Mehmon o'yiniga qo'shiling! Kod: ${GM.code}`);
  $('#mysLeave').onclick = () => { leaveGame(); mysteryView(); };
  $('#mysQuestions').onclick = async e => {
    const b = e.target.closest('[data-pick]'); if (!b) return;
    const r = await apiX('/api/mys/answer', 'POST', { code: GM.code, pick: parseInt(b.dataset.pick, 10) }); if (!r.ok) toast(r.error || 'Xato'); pollMys();
  };
  $('#mysGuessList').onclick = async e => {
    const b = e.target.closest('[data-guess]'); if (!b) return;
    const r = await apiX('/api/mys/guess', 'POST', { code: GM.code, pick: b.dataset.guess }); if (!r.ok) toast(r.error || 'Xato'); pollMys();
  };
  $('#raceCreate').onclick = raceCreate;
  $('#raceJoin').onclick = () => raceJoin($('#raceCode').value);
  $('#raceStart').onclick = async () => { const r = await apiX('/api/race/start', 'POST', { code: GM.code }); if (!r.ok) toast(r.error || 'Xato'); pollRace(); };
  $('#raceShare').onclick = () => shareLink(gameLink('race', GM.code), `🐎 Tulpor Poygasiga qo'shiling! Kod: ${GM.code}`);
  $('#raceLeave').onclick = () => { leaveGame(); raceView(); };
  $('#raceOpts').onclick = async e => {
    const b = e.target.closest('[data-pick]'); if (!b || b.disabled || !GM.last) return;
    const r = await apiX('/api/race/answer', 'POST', { code: GM.code, q: GM.last.q.i, pick: parseInt(b.dataset.pick, 10) }); if (!r.ok) toast(r.error || 'Xato'); pollRace();
  };
}
async function v3Init() {
  applyI18n(getLang()); Music.init();
  if (meData.cat === undefined) meData.cat = '';
  watch('regUsers', 'users', () => { if (isActive('regions')) renderRegions(); });
  const m = params.get('match'), y = params.get('mys'), rc = params.get('race');
  if (m) await joinMatch(m);
  else if (y) mysJoin(y);
  else if (rc) raceJoin(rc);
}

bind();
bindAdmin();
bindNextgen();
bindViral();
bindRetention();
bindSocial();
bindV3();
setTheme(getTheme());
init().then(afterInit).then(nextgenInit).then(viralInit).then(retentionInit).then(socialInit).then(v3Init);

(function () {
  const tab = params.get('tab');                     // params — app.js boshida allaqachon bor (new URLSearchParams(location.search))
  if (tab !== 'rating' && tab !== 'shop') return;
  let n = 0;
  const iv = setInterval(() => {                     // ilova to'liq yuklanguncha kutadi (ko'pi bilan ~16 soniya)
    if ($('#screen-home.active') || ++n > 40) {
      clearInterval(iv);
      if (n <= 40) tab === 'rating' ? rankView() : (window.shopOpen && !window.__deepShop && window.shopOpen());
    }
  }, 400);
})();
