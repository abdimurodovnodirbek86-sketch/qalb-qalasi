const tg = window.Telegram && Telegram.WebApp;
if (tg) { tg.ready(); tg.expand(); try { tg.setHeaderColor('#0b1030'); tg.setBackgroundColor('#0b1030'); } catch (e) {} }

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const U = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) || { id: 'demo1', first_name: 'Mehmon' };
const me = { id: String(U.id), name: ((U.first_name || '') + ' ' + (U.last_name || '')).trim() || 'Mehmon', photo: U.photo_url || '', username: U.username || '' };
const params = new URLSearchParams(location.search);
let cfg = {}, zoom = 1;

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
const FL = [null,
  { n: "Pastki shoxlar", r: "Yangi Tanish" },
  { n: "O'rta shoxlar", r: "Yaqin Do'st" },
  { n: "Yuqori shoxlar", r: "Sirdosh" },
  { n: "Oltin Yulduz", r: "Qalb Kaliti Egasi" }
];
const floorOf = s => s <= 30 ? 1 : s <= 60 ? 2 : s <= 85 ? 3 : 4;

/* ---------- helpers ---------- */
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
const view = h => { $('#view').innerHTML = h; window.scrollTo(0, 0); };
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 2200); };
const modal = h => { $('#sheet').innerHTML = h; $('#modal').classList.remove('hidden'); };
const closeModal = () => $('#modal').classList.add('hidden');
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
const av = (u, s = 44) => `<span class="av" style="width:${s}px;height:${s}px;font-size:${s * .45}px">${u && u.photo ? `<img src="${esc(u.photo)}" alt="">` : esc(((u && u.name) || '?')[0])}</span>`;
const link = p => `https://t.me/${cfg.bot}?start=${p}`;
const shareLink = (url, text) => {
  const u = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  if (tg) tg.openTelegramLink(u); else window.open(u);
};
const notify = b => fetch('/api/notify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ initData: tg ? tg.initData : '', ...b }) }).catch(() => {});

function tier(rank, u) {
  if (rank >= 1 && rank <= 10) return { k: 'gold', n: "Oltin Yulduz · Oltin va Olmos qavat", i: '⭐' };
  if (u && Date.now() - (u.createdAt || 0) < 172800000) return { k: 'bronze', n: "Bronza / Shamchiroq qavati", i: '🕯️' };
  if (rank <= 100) return { k: 'ruby', n: "Yoqut qavat", i: '❤️' };
  if (rank <= 1000) return { k: 'emerald', n: "Zumrad qavat", i: '💚' };
  return { k: 'violet', n: "Binafsha qavat", i: '💜' };
}
async function updatePower(oid) {
  const [v, l] = await Promise.all([D.g('visits/' + oid), D.g('likes/' + oid)]);
  const p = Object.values(v || {}).reduce((a, x) => a + (x.score || 0), 0) + Object.keys(l || {}).length * 10;
  await D.u('users/' + oid, { power: p });
  return p;
}
const getQs = cs => {
  const a = QS.map((q, k) => ({ q: q.q, o: q.o, a: cs.answers[k] }));
  if (cs.custom) a.push({ q: cs.custom.q, o: cs.custom.o, a: cs.custom.a });
  return a;
};

/* ---------- init & nav ---------- */
function addSnow() {
  const sky = document.querySelector('.sky');
  for (let i = 0; i < 26; i++) {
    const f = document.createElement('i'); f.className = 'flake';
    const z = 2 + Math.random() * 5;
    f.style.cssText = `left:${Math.random() * 100}%;width:${z}px;height:${z}px;animation-duration:${6 + Math.random() * 9}s;animation-delay:-${Math.random() * 12}s;opacity:${.4 + Math.random() * .5}`;
    sky.appendChild(f);
  }
}
async function init() {
  addSnow();
  cfg = await (await fetch('/config.json')).json();
  $('#who').innerHTML = av(me, 26) + esc(me.name.split(' ')[0]);
  const u = await D.g('users/' + me.id);
  if (!u) await D.p('users/' + me.id, { name: me.name, photo: me.photo, username: me.username, createdAt: Date.now(), power: 0 });
  else await D.u('users/' + me.id, { name: me.name, photo: me.photo, username: me.username });
  const ref = params.get('ref') || '';
  const unlock = params.get('unlock');
  if (ref && unlock && ref !== me.id) D.p(`letters/${ref}/${unlock}/opened/${me.id}`, true);
  document.querySelectorAll('.nav button').forEach(b => b.onclick = () => go(b.dataset.t));
  if (ref && ref !== me.id && ref !== '0') openCastle(ref); else go('home');
}
function go(t) {
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  if (t === 'home') openCastle(me.id);
  else if (t === 'rank') rankView();
  else if (t === 'letters') lettersView();
  else shareView();
}

/* ---------- castle ---------- */
function starPts(cx, cy, R, r) {
  let p = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R;
    p += `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)} `;
  }
  return p;
}
function tierPath(ya, yb, w) {
  const n = 4, sw = (2 * w) / n, h = yb - ya;
  let d = `M200 ${ya} C ${200 + w * .35} ${ya + h * .3}, ${200 + w * .9} ${yb - h * .3}, ${200 + w} ${yb - 6}`;
  for (let i = 0; i < n; i++) {
    const x1 = 200 + w - sw * (i + 1);
    d += ` Q ${x1 + sw / 2} ${yb + 24}, ${x1} ${yb - 6}`;
  }
  d += ` C ${200 - w * .9} ${yb - h * .3}, ${200 - w * .35} ${ya + h * .3}, 200 ${ya} Z`;
  return d;
}
const CONE = { ay: 100, by: 640, hb: 160 };
const hwAt = y => CONE.hb * (y - CONE.ay) / (CONE.by - CONE.ay);
const LAYERS = [[100, 185], [150, 245], [205, 305], [260, 365], [315, 425], [370, 485], [425, 545], [480, 605], [535, 652]];
const TREE = [
  { f: 4, y: 200, r: 16, xs: [178, 222] },
  { f: 3, y: 330, r: 15, xs: [145, 200, 255] },
  { f: 2, y: 440, r: 15, xs: [105, 152, 200, 248, 295] },
  { f: 1, y: 555, r: 15, xs: [85, 130, 175, 225, 270, 315] }
];
const rg = (id, a, b) => `<radialGradient id="${id}" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
const fillOf = (f, i) => f === 4 ? 'bGold' : f === 3 ? 'bRuby' : f === 2 ? (i % 2 ? 'bBlue' : 'bEmer') : (i % 2 ? 'bViolet' : 'bBronze');
const strokeOf = f => f >= 3 ? '#ffd36b' : '#dfe6ff';
const legendHTML = () => `<div class="legend glass">${[4, 3, 2, 1].map(f => `<span><i class="dot d${f}"></i>${['', '0–30%', '31–60%', '61–85%', '86–100%'][f]} · ${FL[f].r}</span>`).join('')}</div>`;
function legendModal() { modal(`<h2>🎄 Darajalar</h2>${legendHTML()}<p class="mut">Do'stingiz testda qancha ball olsa, archaning shu shoxiga osiladi. Sharchani bossangiz, uning natijasi va maktubi ochiladi.</p>`); }

function layerGeom(yt, yb) {
  const hwt = hwAt(yt), hwb = hwAt(yb) + 8;
  const n = Math.max(2, Math.round(hwb * 2 / 40)), sw = (2 * hwb) / n;
  let d = `M${(200 - hwt).toFixed(1)} ${yt} L${(200 + hwt).toFixed(1)} ${yt} L${(200 + hwb).toFixed(1)} ${yb - 6}`;
  const dots = [];
  for (let i = 0; i < n; i++) {
    const xs = 200 + hwb - sw * i, x1 = xs - sw, cx = xs - sw / 2;
    d += ` Q${cx.toFixed(1)} ${yb + 14} ${x1.toFixed(1)} ${yb - 6}`;
    [.25, .75].forEach(u => dots.push([(1 - u) * (1 - u) * xs + 2 * (1 - u) * u * cx + u * u * x1, (1 - u) * (1 - u) * (yb - 6) + 2 * (1 - u) * u * (yb + 14) + u * u * (yb - 6)]));
  }
  return { d: d + ' Z', dots };
}

function treeSVG(vs) {
  const fl = { 1: [], 2: [], 3: [], 4: [] };
  Object.entries(vs || {}).forEach(([k, v]) => fl[floorOf(v.score || 0)].push({ k, ...v }));
  Object.values(fl).forEach(a => a.sort((x, y) => (y.score || 0) - (x.score || 0)));
  let s = '', n = 0;
  const cols = ['#ff4d6d', '#ffd36b', '#4dd2ff', '#b57bff', '#5dffa0', '#ff9f43'];

  s += `<ellipse cx="200" cy="716" rx="150" ry="8" fill="#c7cde0" opacity=".45"/><rect x="188" y="640" width="24" height="20" fill="#5a3a1e"/>`;
  let bulbs = '';
  for (let i = LAYERS.length - 1; i >= 0; i--) {
    const g = layerGeom(LAYERS[i][0], LAYERS[i][1]);
    s += `<path d="${g.d}" transform="translate(0,5)" fill="#0b4526"/><path d="${g.d}" fill="url(#tg)" stroke="#0c4a28" stroke-width="2"/><path d="${g.d}" fill="url(#tl)"/>`;
    g.dots.forEach(([x, y], j) => {
      bulbs += `<circle class="bulb" cx="${x.toFixed(1)}" cy="${(y + 2).toFixed(1)}" r="3.4" fill="${cols[(i + j) % cols.length]}" style="animation-delay:${((j * .31 + i * .17) % 2).toFixed(2)}s"/>`;
    });
  }
  s += bulbs;
  // yulduz, nurlar va toj
  let rays = '';
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; rays += `<line x1="${(200 + 28 * Math.cos(a)).toFixed(1)}" y1="${(56 + 28 * Math.sin(a)).toFixed(1)}" x2="${(200 + 44 * Math.cos(a)).toFixed(1)}" y2="${(56 + 44 * Math.sin(a)).toFixed(1)}" stroke="#ffe9a0" stroke-width="4" stroke-linecap="round" opacity=".7"/>`; }
  s += `<g class="rays">${rays}</g><circle class="star" cx="200" cy="56" r="36" fill="url(#glow)"/><polygon class="star" points="${starPts(200, 56, 22, 9)}" fill="url(#gold)" stroke="#fff3b0" stroke-width="1.5"/>`;
  s += `<path d="M184 108 L188 92 L196 100 L200 88 L204 100 L212 92 L216 108 Z" fill="url(#gold)" stroke="#a66b00" stroke-width="1"/>`;
  // tuvak
  s += `<rect x="136" y="654" width="128" height="16" rx="6" fill="url(#gold)" stroke="#a66b00" stroke-width="1.5"/><path d="M144 670 L256 670 L246 714 L154 714 Z" fill="#1d6fa5" stroke="#a66b00" stroke-width="1.5"/>`;
  [0, 1, 2, 3, 4].forEach(k => { const x = 164 + k * 18; s += `<polygon points="${x},674 ${x + 9},686 ${x},698 ${x - 9},686" fill="${k % 2 ? '#ffd36b' : '#e0243a'}"/>`; });
  for (let i = 0; i < 16; i++) s += `<circle class="bulb" cx="${(i * 97 + 30) % 390 + 5}" cy="${(i * 53 + 20) % 620}" r="1.6" fill="#fff" style="animation-delay:${(i * .23).toFixed(2)}s"/>`;

  // sharchalar
  TREE.forEach(t => {
    const list = fl[t.f], cap = t.xs.length, over = list.length > cap;
    const show = over ? list.slice(0, cap - 1) : list;
    const dy = [0, 8, -4, 8, 0, -4];
    show.forEach((v, i) => {
      n++;
      const cx = t.xs[i], cy = t.y + dy[i], r = t.r, nm = esc((v.name || '').split(' ')[0].slice(0, 9));
      s += `<g class="ball" onclick="showBall('${esc(v.k)}')" style="animation-delay:${(n % 5) * .4}s">`;
      if (t.f === 4) s += `<text x="${cx}" y="${cy - r - 2}" text-anchor="middle" font-size="16">👑</text>`;
      else s += `<line x1="${cx}" y1="${cy - r - 8}" x2="${cx}" y2="${cy - r}" stroke="#ffd36b" stroke-width="1.8"/><rect x="${cx - 3.5}" y="${cy - r - 11}" width="7" height="5" rx="2" fill="#ffd36b"/>`;
      s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${fillOf(t.f, i)})" stroke="${strokeOf(t.f)}" stroke-width="2.6"/>`;
      s += `<clipPath id="cp${n}"><circle cx="${cx}" cy="${cy}" r="${r - 3.5}"/></clipPath>`;
      s += v.photo ? `<image href="${esc(v.photo)}" x="${cx - r + 3.5}" y="${cy - r + 3.5}" width="${2 * r - 7}" height="${2 * r - 7}" clip-path="url(#cp${n})" preserveAspectRatio="xMidYMid slice"/>` : `<text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="#fff" font-size="${r}" font-weight="700">${esc((v.name || '?')[0])}</text>`;
      s += `<ellipse cx="${cx - r * .38}" cy="${cy - r * .5}" rx="${r * .32}" ry="${r * .17}" fill="#fff" opacity=".3"/>`;
      s += `<text x="${cx}" y="${cy + r + 10}" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="700" stroke="#05200f" stroke-width="2.4" paint-order="stroke">${nm}</text></g>`;
    });
    if (over) {
      const i = cap - 1, cx = t.xs[i], cy = t.y + dy[i];
      s += `<circle cx="${cx}" cy="${cy}" r="${t.r}" fill="#1a2250" stroke="#ffd36b" stroke-width="2.2"/><text x="${cx}" y="${cy + 4.5}" text-anchor="middle" fill="#ffd36b" font-size="12" font-weight="700">+${list.length - cap + 1}</text>`;
    } else {
      for (let i = show.length; i < cap; i++) s += `<circle cx="${t.xs[i]}" cy="${t.y + dy[i]}" r="5.5" fill="#fff" opacity=".16"/>`;
    }
  });

  const defs = `<defs>
<linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2fae61"/><stop offset="1" stop-color="#16743f"/></linearGradient>
<linearGradient id="tl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9dffc0" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#ffd36b"/><stop offset="1" stop-color="#d89a1a"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffe9a0" stop-opacity=".85"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>
${rg('bGold', '#fff3b0', '#d89a1a')}${rg('bRuby', '#ff8fa0', '#b3122a')}${rg('bEmer', '#8dffc4', '#0a8f55')}${rg('bBlue', '#a5e4ff', '#1a6fc4')}${rg('bViolet', '#d6b8ff', '#6a2fc4')}${rg('bBronze', '#ffcf9a', '#a8581a')}
</defs>`;
  return `<svg id="cs" viewBox="0 0 400 724" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${defs}${s}</svg>`;
}

function showBall(k) {
  const v = (window.VIS || {})[k];
  if (!v) return;
  const f = floorOf(v.score || 0);
  const lt = (window.LET || []).filter(l => l.fromId === k && !l.anon).sort((a, b) => b.time - a.time)[0];
  modal(`<div style="text-align:center">${av(v, 76)}<h2 style="margin-top:10px">${esc(v.name)}</h2><div class="big">${v.score || 0}%</div><span class="badge">${FL[f].n} · ${FL[f].r}</span></div>
  ${lt ? `<div class="glass letter" style="margin-top:14px"><div class="mut">💌 Qalb Maktubi</div><p>${esc(lt.text)}</p></div>` : `<p class="mut" style="text-align:center;margin-top:12px">Ochiq maktub qoldirilmagan.</p>`}
  ${k !== me.id ? `<button class="btn gold" onclick="closeModal();openCastle('${esc(k)}')">🎄 Archasiga mehmonga borish</button>` : ''}`);
}

function setZoom(d) {
  zoom = Math.min(3, Math.max(1, zoom + d));
  const e = $('#cs'); if (e) { e.style.width = (zoom * 100) + '%'; e.style.height = (zoom * 100) + '%'; }
}
async function openCastle(oid) {
  view('<div class="load">Archa yuklanmoqda…</div>');
  zoom = 1;
  const own = oid === me.id;
  const [cs, ow, vs, lk, all, lt] = await Promise.all([D.g('castles/' + oid), D.g('users/' + oid), D.g('visits/' + oid), D.g('likes/' + oid), D.g('users'), D.g('letters/' + oid)]);
  window.VIS = vs || {}; window.LET = Object.values(lt || {});
  if (!cs || !ow) {
    if (own) return setup();
    return view('<div class="glass pad">Bu archa hali qurilmagan.</div>');
  }
  const sorted = Object.entries(all || {}).sort((a, b) => (b[1].power || 0) - (a[1].power || 0));
  const rank = sorted.findIndex(x => x[0] === oid) + 1;
  const t = tier(rank, ow);
  const likes = Object.keys(lk || {}).length;
  const mine = !own && vs && vs[me.id];
  let bridge = '';
  if (mine && mine.score >= 85) {
    const back = await D.g(`visits/${me.id}/${oid}`);
    if (back && back.score >= 85) {
      bridge = `<div class="glass bridge">${av(me, 44)}<div class="beam"></div>${av(ow, 44)}<p><b>🌉 Juftlik Ko'prigi ochildi!</b><br><span class="mut">Ikkalangiz bir-biringizni 85%+ taniysiz</span></p><button class="btn gold" onclick="chest('${esc(oid)}')">💎 Bizning Archamiz sandig'i</button></div>`;
    }
  }
  const shareTxt = "Archamga kir — meni qanchalik taniysan? 🎄";
  const btns = own
    ? `<button class="btn gold" onclick="shareLink(link('ref_${esc(me.id)}'),'${shareTxt}')">Do'stlar va guruhlarga</button><div class="grid2"><button class="btn ig" onclick="igStory()">📸 Instagram Story</button><button class="btn" onclick="tgStory()">📲 Telegram Story</button></div><div class="mut" style="text-align:center;padding:4px" onclick="setup()">✏️ Javoblarimni o'zgartirish</div>`
    : `<button class="btn gold" onclick="startTest('${esc(oid)}')">🎯 ${mine ? 'Testni qayta yechish' : 'Testni yechish'}</button><div class="grid2"><button class="btn" onclick="light('${esc(oid)}')">✨ Nur (${likes})</button><button class="btn" onclick="writeLetter('${esc(oid)}')">💌 Maktub</button></div>${mine ? `<div class="mut" style="text-align:center">Sizning natijangiz: ${mine.score}% · ${FL[floorOf(mine.score)].r}</div>` : ''}`;
  view(`<div class="stage"><div class="banner">${esc(ow.name)}ning archasi</div>
  <div class="zoom"><button onclick="setZoom(.5)">+</button><button onclick="setZoom(-.5)">−</button></div>
  <button class="infob" onclick="legendModal()">ℹ️</button>
  <div class="castle-scroll">${treeSVG(vs)}</div></div>
  <div class="sheet2"><div class="mut" style="text-align:center;margin-bottom:4px">${t.i} ${rank ? rank + '-o\'rin · ' : ''}${t.n} · Quvvat ${ow.power || 0} · Mehmon ${Object.keys(vs || {}).length}</div>${btns}</div>
  ${bridge}`);
}

/* ---------- setup ---------- */
let SA = [];
function setup() { SA = []; setupQ(0); }
function setupQ(i) {
  if (i >= QS.length) return setupCustom();
  const q = QS[i];
  view(`<div class="glass pad"><div class="mut">Savol ${i + 1} / ${QS.length}</div><div class="bar"><i style="width:${(i / QS.length) * 100}%"></i></div><h2>${esc(q.q)}</h2><p class="mut">Siz haqingizda to'g'ri javobni tanlang — do'stlaringiz uni topishga urinadi.</p>${q.o.map((o, k) => `<button class="opt" onclick="pickSetup(${i},${k})">${esc(o)}</button>`).join('')}${i > 0 ? `<button class="btn" onclick="SA.pop();setupQ(${i - 1})">← Orqaga</button>` : ''}</div>`);
}
function pickSetup(i, k) { SA[i] = k; setupQ(i + 1); }
function setupCustom() {
  view(`<div class="glass pad"><h2>O'z savolingiz (ixtiyoriy)</h2><p class="mut">Xohlasangiz, 11-savol qo'shing. Bo'sh qoldirsangiz o'tkazib yuboriladi.</p>
  <input id="cq" placeholder="Savol matni"><input id="co0" placeholder="1-javob"><input id="co1" placeholder="2-javob"><input id="co2" placeholder="3-javob">
  <select id="ca"><option value="0">To'g'ri javob: 1</option><option value="1">To'g'ri javob: 2</option><option value="2">To'g'ri javob: 3</option></select>
  <button class="btn gold" onclick="saveCastle()">🎄 Archamni qurish</button></div>`);
}
async function saveCastle() {
  const cq = $('#cq').value.trim();
  const o = [$('#co0').value.trim(), $('#co1').value.trim(), $('#co2').value.trim()].filter(Boolean);
  const cs = { answers: SA, createdAt: Date.now() };
  if (cq && o.length >= 2) {
    const a = Math.min(parseInt($('#ca').value, 10), o.length - 1);
    cs.custom = { q: cq, o, a };
  }
  view('<div class="load">Archa qurilmoqda…</div>');
  await D.p('castles/' + me.id, cs);
  toast("Archangiz tayyor! 🎄");
  openCastle(me.id);
}

/* ---------- test ---------- */
let T = null;
async function startTest(oid) {
  const cs = await D.g('castles/' + oid);
  if (!cs) return toast("Archa topilmadi");
  T = { oid, qs: getQs(cs), i: 0, ok: 0 };
  renderTest();
}
function renderTest() {
  const { qs, i } = T, q = qs[i];
  view(`<div class="glass pad"><div class="mut">Savol ${i + 1} / ${qs.length}</div><div class="bar"><i style="width:${(i / qs.length) * 100}%"></i></div><h2>${esc(q.q)}</h2><p class="mut">Egasi nima deb javob bergan deb o'ylaysiz?</p>${q.o.map((o, k) => `<button class="opt" onclick="answer(${k})">${esc(o)}</button>`).join('')}</div>`);
}
async function answer(k) {
  if (k === T.qs[T.i].a) T.ok++;
  T.i++;
  if (T.i < T.qs.length) return renderTest();
  const score = Math.round((T.ok / T.qs.length) * 100);
  const oid = T.oid;
  view('<div class="load">Natija hisoblanmoqda…</div>');
  const prev = await D.g(`visits/${oid}/${me.id}`);
  const best = Math.max(prev ? prev.score || 0 : 0, score);
  await D.p(`visits/${oid}/${me.id}`, { name: me.name, photo: me.photo, score: best, time: Date.now() });
  await updatePower(oid);
  notify({ ownerId: oid, type: 'test', score });
  const f = floorOf(best);
  view(`<div class="glass pad" style="text-align:center"><div class="mut">Natijangiz</div><div class="big">${score}%</div><h2>🎄 ${f}-qavat · ${FL[f].n}</h2><p>Siz bu archada <b>«${FL[f].r}»</b> bo'ldingiz!</p><button class="btn gold" onclick="writeLetter('${esc(oid)}')">💌 Qalb Maktubi qoldirish</button><button class="btn" onclick="openCastle('${esc(oid)}')">Archaga qaytish</button></div>`);
}
async function light(oid) {
  await D.p(`likes/${oid}/${me.id}`, true);
  await updatePower(oid);
  notify({ ownerId: oid, type: 'light' });
  toast('✨ Nur yoqildi!');
  openCastle(oid);
}

/* ---------- letters ---------- */
function writeLetter(oid) {
  modal(`<h2>💌 Qalb Maktubi</h2><textarea id="lt" rows="5" maxlength="500" placeholder="Dilingizdagini yozing…"></textarea><label class="mut"><input type="checkbox" id="an" style="width:auto"> Anonim qoldirish</label><button class="btn gold" onclick="sendLetter('${esc(oid)}')">Yuborish</button>`);
}
async function sendLetter(oid) {
  const text = $('#lt').value.trim();
  if (!text) return toast('Maktub bo\'sh');
  await D.a(`letters/${oid}`, { fromId: me.id, name: me.name, photo: me.photo, anon: $('#an').checked, text, time: Date.now() });
  notify({ ownerId: oid, type: 'letter' });
  closeModal(); toast('Maktub yuborildi 💌');
}
async function lettersView() {
  view('<div class="load">Maktublar…</div>');
  const L = await D.g('letters/' + me.id);
  const list = Object.entries(L || {}).sort((a, b) => b[1].time - a[1].time);
  if (!list.length) return view('<div class="glass pad"><h2>💌 Maktublar</h2><p class="mut">Hozircha maktub yo\'q. Archangizni ulashing — do\'stlaringiz yozadi!</p><button class="btn gold" onclick="go(\'share\')">Ulashish</button></div>');
  view('<h2 style="margin:6px 4px">💌 Maktublar</h2>' + list.map(([k, l]) => {
    const n = Object.keys(l.opened || {}).length;
    const hidden = l.anon && n < 2;
    return `<div class="glass letter"><div style="display:flex;gap:10px;align-items:center">${hidden ? '<span class="av" style="width:36px;height:36px">?</span>' : av(l, 36)}<b>${hidden ? 'Anonim muallif 🔒' : esc(l.name) + (l.anon ? ' (anonim edi)' : '')}</b></div><p>${esc(l.text)}</p>${hidden ? `<div class="mut">Muallifni ochish: ${n}/2 do'st archangizga kirdi</div><button class="btn" onclick="unlockShare('${esc(k)}')">🔓 2 do'stga ulashish</button>` : ''}</div>`;
  }).join(''));
}
function unlockShare(k) {
  shareLink(link(`u_${me.id}_${k}`), "Archamga kir — meni qanchalik taniysan? 🎄");
}

/* ---------- chest ---------- */
async function chest(oid) {
  const pair = [me.id, oid].sort().join('_');
  const C = await D.g('chests/' + pair);
  const list = Object.values(C || {}).sort((a, b) => b.time - a.time);
  modal(`<h2>💎 Bizning Archamiz</h2><p class="mut">Faqat ikkalangiz ko'radigan xotiralar sandig'i.</p>${list.map(c => `<div class="glass letter"><b>${esc(c.name)}</b><p>${esc(c.text)}</p></div>`).join('') || '<p class="mut">Sandiq hali bo\'sh.</p>'}<textarea id="ct" rows="3" maxlength="400" placeholder="Yangi xotira…"></textarea><button class="btn gold" onclick="addMemory('${esc(oid)}')">Sandiqqa solish</button>`);
}
async function addMemory(oid) {
  const text = $('#ct').value.trim();
  if (!text) return;
  await D.a('chests/' + [me.id, oid].sort().join('_'), { name: me.name, text, time: Date.now() });
  chest(oid);
}

/* ---------- rating ---------- */
async function rankView() {
  view('<div class="load">Olam Reytingi…</div>');
  const all = await D.g('users');
  const sorted = Object.entries(all || {}).sort((a, b) => (b[1].power || 0) - (a[1].power || 0));
  let html = '<h2 style="margin:6px 4px">👑 Olam Reytingi</h2>', last = '';
  sorted.slice(0, 100).forEach(([id, u], i) => {
    const t = tier(i + 1, u);
    if (t.k !== last) { html += `<div class="tierh t-${t.k}">${t.i} ${t.n}</div>`; last = t.k; }
    html += `<div class="glass row ${t.k}" onclick="openCastle('${esc(id)}')"><span class="rk">${i + 1}</span>${av(u, 40)}<span class="nm">${esc(u.name)}${i < 10 ? ` <span class="badge">${i % 2 ? 'Qalblar Qirolichasi' : 'Qalblar Qiroli'}</span>` : ''}</span><b class="t-${t.k}">${u.power || 0}</b></div>`;
  });
  const mi = sorted.findIndex(x => x[0] === me.id);
  if (mi >= 100) html += `<div class="tierh">Sizning o'rningiz</div><div class="glass row" onclick="openCastle('${me.id}')"><span class="rk">${mi + 1}</span>${av(me, 40)}<span class="nm">${esc(me.name)}</span><b>${sorted[mi][1].power || 0}</b></div>`;
  view(html);
}

/* ---------- share ---------- */
function shareView() {
  view(`<div class="glass pad"><h2>✨ Archamni ulashish</h2><p class="mut">Do'stlaringiz kirsin — archangiz balandlashadi!</p>
  <button class="btn gold" onclick="tgStory()">📲 Telegram Story</button>
  <button class="btn" onclick="igStory()">📸 Instagram Story</button>
  <button class="btn" onclick="shareLink(link('ref_${esc(me.id)}'),'Archamga kir — meni qanchalik taniysan? 🎄')">🔗 Havolani yuborish</button>
  <p class="mut" style="word-break:break-all">${esc(cfg.bot ? link('ref_' + me.id) : '')}</p></div>`);
}
async function tgStory() {
  if (!(tg && typeof tg.shareToStory === 'function')) return toast('Telegramni yangilang');
  const url = `${location.origin}/story/${me.id}.png`;
  toast('Story tayyorlanmoqda…');
  try { await fetch(url, { method: 'HEAD' }); } catch (e) {} // Render uxlab qolgan bo'lsa uyg'otadi
  tg.shareToStory(url, {
    text: "Mening Archam 🎄 Meni qanchalik taniysan?",
    widget_link: { url: link('ref_' + me.id), name: "🎄 Archamga kirish" }
  });
}
async function makeCard() {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 1920);
  g.addColorStop(0, '#05071a'); g.addColorStop(.6, '#151a4a'); g.addColorStop(1, '#2b1b5a');
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
  x.fillStyle = '#fff';
  for (let i = 0; i < 160; i++) { x.globalAlpha = Math.random() * .8 + .2; x.beginPath(); x.arc(Math.random() * 1080, Math.random() * 1300, Math.random() * 2.5 + .6, 0, 7); x.fill(); }
  x.globalAlpha = 1;
  x.fillStyle = '#fff6d6'; x.shadowColor = '#ffe9a0'; x.shadowBlur = 60; x.beginPath(); x.arc(900, 200, 70, 0, 7); x.fill(); x.shadowBlur = 0;
  const TR = [[560, 880, 230], [760, 1100, 330], [960, 1320, 430], [1160, 1540, 520]];
  const cl = ['#ff4d6d', '#ffd36b', '#4dd2ff', '#b57bff', '#5dffa0'];
  for (let i = TR.length - 1; i >= 0; i--) {
    const [a, b, w] = TR[i];
    const gr = x.createLinearGradient(0, a, 0, b); gr.addColorStop(0, '#38b86b'); gr.addColorStop(1, '#0f5a35');
    x.fillStyle = gr; x.strokeStyle = '#0b3d24'; x.lineWidth = 6; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 30;
    x.beginPath(); x.moveTo(540, a); x.lineTo(540 + w, b);
    for (let k = 1; k <= 4; k++) x.quadraticCurveTo(540 + w - (w / 2) * (k - .5), b + 60, 540 + w - (w / 2) * k, b);
    x.closePath(); x.fill(); x.stroke(); x.shadowBlur = 0;
    for (let j = 0; j < 9; j++) {
      const u = j / 8, bx = 540 - w * .5 + u * w, by = b - 90 + Math.sin(u * Math.PI) * 50;
      x.fillStyle = cl[(i + j) % 5]; x.shadowColor = x.fillStyle; x.shadowBlur = 18;
      x.beginPath(); x.arc(bx, by, 11, 0, 7); x.fill();
    }
    x.shadowBlur = 0;
  }
  x.fillStyle = '#ffd36b'; x.shadowColor = '#ffd36b'; x.shadowBlur = 60; x.beginPath();
  for (let i = 0; i < 10; i++) { const an = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 36 : 80; x[i ? 'lineTo' : 'moveTo'](540 + rr * Math.cos(an), 540 + rr * Math.sin(an)); }
  x.closePath(); x.fill(); x.shadowBlur = 0;
  x.fillStyle = '#b3122a'; x.strokeStyle = '#ffd36b'; x.lineWidth = 5;
  x.beginPath(); x.roundRect(400, 1585, 280, 80, 20); x.fill(); x.stroke();
  x.textAlign = 'center';
  x.fillStyle = '#ffd36b'; x.font = '700 96px sans-serif'; x.fillText("Mening Archam", 540, 330);
  x.fillStyle = '#fff'; x.font = '60px sans-serif'; x.fillText(me.name.slice(0, 24), 540, 430);
  x.fillStyle = '#fff'; x.font = '700 52px sans-serif'; x.fillText('Meni qanchalik taniysan?', 540, 1760);
  x.fillStyle = '#ffd36b'; x.font = '600 42px sans-serif'; x.fillText("Archamga kir va sinab ko'r", 540, 1830);
  x.fillStyle = 'rgba(255,255,255,.75)'; x.font = '34px sans-serif'; x.fillText('t.me/' + (cfg.bot || ''), 540, 1890);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
async function igStory() {
  const myLink = link('ref_' + me.id);
  try {
    // a) havolani nusxalash
    try { await navigator.clipboard.writeText(myLink); }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = myLink; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
    }
    // b) chiroyli xabar (6 soniya turadi)
    const t = $('#toast');
    t.textContent = "✅ Havola nusxalandi! Instagram Story ochilganda Stikerlar bo'limidan «HAVOLA / LINK» ni tanlab joylang";
    t.style.width = '88vw'; t.style.borderRadius = '18px'; t.style.textAlign = 'center'; t.style.lineHeight = '1.35';
    t.classList.add('on');
    setTimeout(() => { t.classList.remove('on'); t.style.width = ''; t.style.borderRadius = ''; t.style.lineHeight = ''; }, 6000);
    // c) rasmni ulashish / yuklash
    const blob = await makeCard();
    const f = new File([blob], 'qalb-archasi.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      await navigator.share({ files: [f] });
    } else if (tg && typeof tg.downloadFile === 'function') {
      tg.downloadFile({ url: `${location.origin}/story/${me.id}.png`, file_name: 'qalb-archasi.png' });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'qalb-archasi.png';
      document.body.appendChild(a); a.click(); a.remove();
    }
  } catch (e) { toast('Bekor qilindi'); }
}

init().catch(e => view(`<div class="glass pad"><h2>⚠️ Ulanish xatosi</h2><p>${esc(e.message)}</p><p class="mut">Baza havolasi (DATABASE_URL): ${esc(cfg.db || "BO'SH")}</p><p class="mut">Firebase → Realtime Database → Rules da .read va .write true bo'lishi kerak.</p><button class="btn gold" onclick="location.reload()">Qayta urinish</button></div>`));
