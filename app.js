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
  { n: "Qal'a Darvozasi", r: "Yangi Tanish" },
  { n: "Xotiralar Zali", r: "Yaqin Do'st" },
  { n: "Sirlar Xonasi", r: "Sirdosh" },
  { n: "Qalb Toji", r: "Qalb Kaliti Egasi" }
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
  if (rank >= 1 && rank <= 10) return { k: 'gold', n: "Oltin va Olmos qavat", i: '💎' };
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
async function init() {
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
function castleSVG(vs) {
  const fl = { 1: [], 2: [], 3: [], 4: [] };
  Object.values(vs || {}).forEach(v => fl[floorOf(v.score || 0)].push(v));
  const G = [null, { y: 410, x: 20, w: 360, n: 6 }, { y: 290, x: 40, w: 320, n: 6 }, { y: 170, x: 70, w: 260, n: 5 }, { y: 60, x: 110, w: 180, n: 3 }];
  let n = 0, s = '';
  for (let f = 1; f <= 4; f++) {
    const g = G[f], list = fl[f];
    s += `<rect x="${g.x}" y="${g.y}" width="${g.w}" height="${f === 1 ? 130 : 110}" rx="10" fill="url(#wall)" stroke="#ffd36b" stroke-width="2"/>`;
    for (let k = 0; k < g.w / 20; k++) s += `<rect x="${g.x + k * 20 + 3}" y="${g.y - 8}" width="12" height="10" fill="#2a3080" stroke="#ffd36b" stroke-width="1"/>`;
    s += `<text x="${g.x + g.w / 2}" y="${g.y + 16}" text-anchor="middle" fill="#ffd36b" font-size="10" font-weight="700">${f}-qavat · ${FL[f].n}</text>`;
    const show = list.length > g.n ? list.slice(0, g.n - 1) : list;
    show.forEach((v, i) => {
      const cx = g.x + g.w * (i + 1) / (g.n + 1), cy = g.y + 52;
      n++;
      s += `<clipPath id="c${n}"><circle cx="${cx}" cy="${cy}" r="17"/></clipPath><circle class="win" cx="${cx}" cy="${cy}" r="19" fill="#1a2250" stroke="#ffd36b" stroke-width="2.5"/>`;
      s += v.photo ? `<image href="${esc(v.photo)}" x="${cx - 17}" y="${cy - 17}" width="34" height="34" clip-path="url(#c${n})" preserveAspectRatio="xMidYMid slice"/>` : `<text x="${cx}" y="${cy + 6}" text-anchor="middle" fill="#ffd36b" font-size="16" font-weight="700">${esc((v.name || '?')[0])}</text>`;
      s += `<text x="${cx}" y="${cy + 33}" text-anchor="middle" fill="#fff" font-size="8">${esc((v.name || '').split(' ')[0].slice(0, 9))}</text>`;
    });
    if (list.length > g.n) {
      const i = g.n - 1, cx = g.x + g.w * (i + 1) / (g.n + 1), cy = g.y + 52;
      s += `<circle cx="${cx}" cy="${cy}" r="19" fill="#2a3080" stroke="#ffd36b" stroke-width="2"/><text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="#ffd36b" font-size="13" font-weight="700">+${list.length - g.n + 1}</text>`;
    }
  }
  s += `<path d="M175 540 v-48 a25 25 0 0 1 50 0 v48z" fill="#0a0d2e" stroke="#ffd36b" stroke-width="2"/>`;
  s += `<polygon points="110,60 200,10 290,60" fill="#3a2a8a" stroke="#ffd36b" stroke-width="2"/><text x="200" y="40" text-anchor="middle" font-size="30" class="win">👑</text>`;
  return `<svg id="cs" viewBox="0 0 400 560" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d3485"/><stop offset="1" stop-color="#171c52"/></linearGradient></defs>${s}</svg>`;
}
function setZoom(d) {
  zoom = Math.min(3, Math.max(1, zoom + d));
  const e = $('#cs'); if (e) e.style.width = (zoom * 100) + '%';
}
async function openCastle(oid) {
  view('<div class="load">Qal\'a yuklanmoqda…</div>');
  zoom = 1;
  const own = oid === me.id;
  const [cs, ow, vs, lk, all] = await Promise.all([D.g('castles/' + oid), D.g('users/' + oid), D.g('visits/' + oid), D.g('likes/' + oid), D.g('users')]);
  if (!cs || !ow) {
    if (own) return setup();
    return view('<div class="glass pad">Bu qal\'a hali qurilmagan.</div>');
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
      bridge = `<div class="glass bridge">${av(me, 44)}<div class="beam"></div>${av(ow, 44)}<p><b>🌉 Juftlik Ko'prigi ochildi!</b><br><span class="mut">Ikkalangiz bir-biringizni 85%+ taniysiz</span></p><button class="btn gold" onclick="chest('${esc(oid)}')">💎 Bizning Qal'amiz sandig'i</button></div>`;
    }
  }
  const btns = own
    ? `<button class="btn gold" onclick="go('share')">✨ Qal'amni ulashish</button><button class="btn" onclick="setup()">✏️ Javoblarimni o'zgartirish</button>`
    : `<button class="btn gold" onclick="startTest('${esc(oid)}')">🎯 ${mine ? 'Testni qayta yechish' : 'Testni yechish'}</button><div class="grid2"><button class="btn" onclick="light('${esc(oid)}')">✨ Nur (${likes})</button><button class="btn" onclick="writeLetter('${esc(oid)}')">💌 Maktub</button></div>${mine ? `<p class="mut" style="text-align:center">Sizning natijangiz: ${mine.score}% · ${FL[floorOf(mine.score)].r}</p>` : ''}`;
  view(`<div class="glass owner">${av(ow, 56)}<div><b>${esc(ow.name)}</b><br><span class="badge t-${t.k}">${t.i} ${rank ? rank + '-o\'rin · ' : ''}${t.n}</span></div></div>
  ${bridge}
  <div class="glass castle-scroll"><div class="zoom"><button onclick="setZoom(.5)">+</button><button onclick="setZoom(-.5)">−</button></div>${castleSVG(vs)}</div>
  <p class="mut" style="text-align:center">Quvvat: ${ow.power || 0} · Mehmonlar: ${Object.keys(vs || {}).length}</p>${btns}`);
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
  <button class="btn gold" onclick="saveCastle()">🏰 Qal'amni qurish</button></div>`);
}
async function saveCastle() {
  const cq = $('#cq').value.trim();
  const o = [$('#co0').value.trim(), $('#co1').value.trim(), $('#co2').value.trim()].filter(Boolean);
  const cs = { answers: SA, createdAt: Date.now() };
  if (cq && o.length >= 2) {
    const a = Math.min(parseInt($('#ca').value, 10), o.length - 1);
    cs.custom = { q: cq, o, a };
  }
  view('<div class="load">Qal\'a qurilmoqda…</div>');
  await D.p('castles/' + me.id, cs);
  toast("Qal'angiz tayyor! 🏰");
  openCastle(me.id);
}

/* ---------- test ---------- */
let T = null;
async function startTest(oid) {
  const cs = await D.g('castles/' + oid);
  if (!cs) return toast("Qal'a topilmadi");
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
  view(`<div class="glass pad" style="text-align:center"><div class="mut">Natijangiz</div><div class="big">${score}%</div><h2>🏰 ${f}-qavat · ${FL[f].n}</h2><p>Siz bu qal'ada <b>«${FL[f].r}»</b> bo'ldingiz!</p><button class="btn gold" onclick="writeLetter('${esc(oid)}')">💌 Qalb Maktubi qoldirish</button><button class="btn" onclick="openCastle('${esc(oid)}')">Qal'aga qaytish</button></div>`);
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
  if (!list.length) return view('<div class="glass pad"><h2>💌 Maktublar</h2><p class="mut">Hozircha maktub yo\'q. Qal\'angizni ulashing — do\'stlaringiz yozadi!</p><button class="btn gold" onclick="go(\'share\')">Ulashish</button></div>');
  view('<h2 style="margin:6px 4px">💌 Maktublar</h2>' + list.map(([k, l]) => {
    const n = Object.keys(l.opened || {}).length;
    const hidden = l.anon && n < 2;
    return `<div class="glass letter"><div style="display:flex;gap:10px;align-items:center">${hidden ? '<span class="av" style="width:36px;height:36px">?</span>' : av(l, 36)}<b>${hidden ? 'Anonim muallif 🔒' : esc(l.name) + (l.anon ? ' (anonim edi)' : '')}</b></div><p>${esc(l.text)}</p>${hidden ? `<div class="mut">Muallifni ochish: ${n}/2 do'st qal'angizga kirdi</div><button class="btn" onclick="unlockShare('${esc(k)}')">🔓 2 do'stga ulashish</button>` : ''}</div>`;
  }).join(''));
}
function unlockShare(k) {
  shareLink(link(`u_${me.id}_${k}`), "Qal'amga kir — meni qanchalik taniysan? 🏰");
}

/* ---------- chest ---------- */
async function chest(oid) {
  const pair = [me.id, oid].sort().join('_');
  const C = await D.g('chests/' + pair);
  const list = Object.values(C || {}).sort((a, b) => b.time - a.time);
  modal(`<h2>💎 Bizning Qal'amiz</h2><p class="mut">Faqat ikkalangiz ko'radigan xotiralar sandig'i.</p>${list.map(c => `<div class="glass letter"><b>${esc(c.name)}</b><p>${esc(c.text)}</p></div>`).join('') || '<p class="mut">Sandiq hali bo\'sh.</p>'}<textarea id="ct" rows="3" maxlength="400" placeholder="Yangi xotira…"></textarea><button class="btn gold" onclick="addMemory('${esc(oid)}')">Sandiqqa solish</button>`);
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
  view(`<div class="glass pad"><h2>✨ Qal'amni ulashish</h2><p class="mut">Do'stlaringiz kirsin — qal'angiz balandlashadi!</p>
  <button class="btn gold" onclick="tgStory()">📲 Telegram Story</button>
  <button class="btn" onclick="igStory()">📸 Instagram Story</button>
  <button class="btn" onclick="shareLink(link('ref_${esc(me.id)}'),'Qal\\'amga kir — meni qanchalik taniysan? 🏰')">🔗 Havolani yuborish</button>
  <p class="mut" style="word-break:break-all">${esc(cfg.bot ? link('ref_' + me.id) : '')}</p></div>`);
}
function tgStory() {
  const url = `${location.origin}/story/${me.id}.png`;
  if (tg && typeof tg.shareToStory === 'function') {
    tg.shareToStory(url, { text: "Mening Qal'am 🏰 Meni qanchalik taniysan?", widget_link: { url: link('ref_' + me.id), name: "Qal'amga kirish" } });
  } else toast('Telegram yangilanishi kerak');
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
  [[1300, 800], [1100, 640], [900, 480], [700, 320]].forEach(([y, w]) => {
    const px = 540 - w / 2;
    const gr = x.createLinearGradient(0, y, 0, y + 200); gr.addColorStop(0, '#2d3485'); gr.addColorStop(1, '#171c52');
    x.fillStyle = gr; x.strokeStyle = '#ffd36b'; x.lineWidth = 5;
    x.beginPath(); x.roundRect(px, y, w, 200, 14); x.fill(); x.stroke();
    x.fillStyle = '#ffd36b'; x.shadowColor = '#ffd36b'; x.shadowBlur = 25;
    for (let k = 1; k <= 3; k++) { x.beginPath(); x.roundRect(px + (w * k) / 4 - 22, y + 50, 44, 70, 22); x.fill(); }
    x.shadowBlur = 0;
  });
  x.fillStyle = '#ffd36b'; x.beginPath();
  [[440, 700], [460, 610], [500, 660], [540, 580], [580, 660], [620, 610], [640, 700]].forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p));
  x.fill();
  x.textAlign = 'center';
  x.fillStyle = '#ffd36b'; x.font = '700 96px sans-serif'; x.fillText("Mening Qal'am", 540, 330);
  x.fillStyle = '#fff'; x.font = '60px sans-serif'; x.fillText(me.name.slice(0, 24), 540, 430);
  x.font = '46px sans-serif'; x.fillText('Meni qanchalik taniysan?', 540, 1650);
  x.fillStyle = '#ffd36b'; x.font = '40px sans-serif'; x.fillText("t.me/" + (cfg.bot || ''), 540, 1730);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
async function igStory() {
  try {
    const blob = await makeCard();
    const f = new File([blob], 'qalb-qalasi.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      await navigator.share({ files: [f], text: "Mening Qal'am 🏰 " + link('ref_' + me.id) });
    } else {
      const url = `${location.origin}/story/${me.id}.png`;
      if (tg) tg.openLink(url); else window.open(url);
      toast("Rasmni saqlab, Instagram Story'ga qo'ying");
    }
  } catch (e) { toast('Bekor qilindi'); }
}

init().catch(e => view(`<div class="glass pad"><h2>⚠️ Ulanish xatosi</h2><p>${esc(e.message)}</p><p class="mut">Baza havolasi (DATABASE_URL): ${esc(cfg.db || "BO'SH")}</p><p class="mut">Firebase → Realtime Database → Rules da .read va .write true bo'lishi kerak.</p><button class="btn gold" onclick="location.reload()">Qayta urinish</button></div>`));
