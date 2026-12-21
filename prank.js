/* ===== 😂 SUPER-PRANK LINK — klient moduli (app.js dan KEYIN yuklanadi) =====
   Ishlatadi: tg, me, apiX, toast  ·  Havolalar:  ?prank=DO'ST_ID (hazil)  ·  ?tab=prankshare (ulashish oynasi) */
(function () {
  'use strict';
  const DUR = 4000;                                   // hazil davomiyligi
  const SHARE_TEXT = '😳 Voy, mana bu yerda sening isming turibdi-ku, tez kirib ko‘r! 👇';
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hap = t => { try { tg.HapticFeedback.impactOccurred(t || 'medium'); } catch (e) {} };
  const hapN = t => { try { tg.HapticFeedback.notificationOccurred(t || 'error'); } catch (e) {} };
  const vib = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
  const myId = () => { try { if (typeof me === 'object' && me && me.id) return me.id; } catch (e) {} try { return tg.initDataUnsafe.user.id; } catch (e) { return ''; } };
  const myName = () => { try { return tg.initDataUnsafe.user.first_name || 'Do‘st'; } catch (e) { return 'Do‘st'; } };
  let botCache = '';
  async function botName() { if (botCache) return botCache; try { botCache = (await (await fetch('/config.json')).json()).bot || ''; } catch (e) {} return botCache; }
  function openShare(link, text) { const u = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text); try { if (tg && tg.openTelegramLink) return tg.openTelegramLink(u); } catch (e) {} window.open(u, '_blank'); }
  async function sharePrank() { const b = await botName(); if (!b) return toast('Bot topilmadi, keyinroq urinib ko‘ring', true); hap('light'); openShare(`https://t.me/${b}?start=prank_${myId()}`, SHARE_TEXT); }

  /* ---------- ovoz (WebAudio, tashqi fayl yo'q) ---------- */
  let actx = null;
  const ac = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; } catch (e) { return null; } };
  function noise(dur, hp, vol) {
    const a = ac(); if (!a) return; const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2);
    const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; const g = a.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(a.destination); s.start();
  }
  function beep(freq, dur, vol, type) {
    const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type || 'square'; o.frequency.value = freq; g.gain.value = vol || .08;
    o.connect(g); g.connect(a.destination); o.start(); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + dur); o.stop(a.currentTime + dur);
  }
  const sndGlass = () => { noise(.55, 2500, .9); setTimeout(() => noise(.35, 4500, .6), 90); beep(1800, .12, .05, 'triangle'); };
  const sndShutter = () => { noise(.05, 800, .8); setTimeout(() => noise(.07, 400, .7), 70); };
  const sndAlarm = () => beep(880, .22, .09, 'sawtooth');

  /* ---------- konfetti ---------- */
  function confetti() {
    const c = document.createElement('canvas'); c.className = 'pk-conf'; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
    const x = c.getContext('2d'), cols = ['#ff4d6d', '#ffd23f', '#4ade80', '#38bdf8', '#c084fc', '#fb923c'];
    const P = Array.from({ length: 150 }, () => ({ x: Math.random() * c.width, y: -20 - Math.random() * c.height * .6, w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, vy: 2 + Math.random() * 4, vx: -2 + Math.random() * 4, r: Math.random() * 6, vr: -.2 + Math.random() * .4, c: cols[(Math.random() * cols.length) | 0] }));
    const t0 = Date.now();
    (function f() { x.clearRect(0, 0, c.width, c.height); P.forEach(p => { p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore(); }); if (Date.now() - t0 < 4800) requestAnimationFrame(f); else c.remove(); })();
  }

  /* ---------- umumiy: overlay va taymerlar ---------- */
  function overlay(cls, html) { const o = document.createElement('div'); o.className = 'pk-ov ' + cls; o.innerHTML = html || ''; document.body.appendChild(o); return o; }
  function timers() { const T = []; return { after: (ms, f) => { const t = setTimeout(f, ms); T.push(t); return t; }, every: (ms, f) => { const t = setInterval(f, ms); T.push(t); return t; }, clear: () => { T.forEach(t => { clearTimeout(t); clearInterval(t); }); T.length = 0; } }; }
  const shake = o => { o.classList.remove('pk-shake'); void o.offsetWidth; o.classList.add('pk-shake'); };

  /* 1) shisha darz ketishi + ovoz/vibratsiya */
  function makeCrack(cx, cy, W, H) {
    const lines = [], n = 9 + Math.floor(Math.random() * 6);
    for (let i = 0; i < n; i++) {
      let a = i / n * Math.PI * 2 + Math.random() * .4, x = cx, y = cy, len = 40 + Math.random() * 60; const pts = [[x, y]], segs = 6 + Math.floor(Math.random() * 6);
      for (let s = 0; s < segs; s++) { a += (Math.random() - .5) * .55; x += Math.cos(a) * len; y += Math.sin(a) * len; pts.push([x, y]); len *= .92 + Math.random() * .2; if (x < -60 || y < -60 || x > W + 60 || y > H + 60) break; }
      lines.push(pts);
    }
    return lines;
  }
  function drawCrack(g, lines, p) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    const stroke = (pts, upTo, w) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i <= upTo && i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.lineWidth = w; g.stroke(); };
    lines.forEach(pts => { const upTo = Math.max(1, Math.floor(p * (pts.length - 1)) + 1);
      g.strokeStyle = 'rgba(0,0,0,.55)'; g.shadowBlur = 0; g.save(); g.translate(1.5, 1.5); stroke(pts, upTo, 3); g.restore();
      g.strokeStyle = 'rgba(255,255,255,.95)'; g.shadowColor = '#9fd4ff'; g.shadowBlur = 7; stroke(pts, upTo, 1.5); });
    if (p > .45) for (let k = 1; k <= 5; k++) { const ring = lines.map(l => l[k]).filter(Boolean); if (ring.length < 3) continue;
      g.beginPath(); g.moveTo(ring[0][0], ring[0][1]); ring.forEach(r => g.lineTo(r[0], r[1])); g.strokeStyle = 'rgba(255,255,255,.55)'; g.shadowBlur = 3; g.lineWidth = .9; g.stroke(); }
    g.shadowBlur = 0;
  }
  function prankGlass(dur, done) {
    const o = overlay('pk-glass', '<canvas></canvas><div class="pk-dark"></div>'), T = timers(), cv = o.querySelector('canvas'), W = cv.width = innerWidth, H = cv.height = innerHeight, g = cv.getContext('2d');
    const hits = [[.5, .45], [.25, .7], [.75, .25]].map((p, i) => ({ t: i * Math.min(900, dur / 4), lines: makeCrack(W * p[0], H * p[1], W, H), fired: false })), t0 = Date.now(); let on = true;
    (function loop() { if (!on) return; g.clearRect(0, 0, W, H); const el = Date.now() - t0;
      hits.forEach(h => { if (el < h.t) return; if (!h.fired) { h.fired = true; sndGlass(); vib([80, 40, 120]); hapN('error'); hap('heavy'); shake(o); } drawCrack(g, h.lines, Math.min(1, (el - h.t) / 420)); });
      requestAnimationFrame(loop); })();
    T.after(300, () => o.classList.add('on'));
    T.after(dur, () => { on = false; T.clear(); done(o); });
  }

  /* 2) qizil sirlar yuklanishi taymeri */
  function prankRed(dur, done) {
    const secs = Math.ceil(dur / 1000), name = E(myName());
    const o = overlay('pk-red', `<div class="t">🔴</div><h2>QIZIL SIRLAR YUKLANMOQDA…</h2><p><b>${name}</b>, sizning ismingiz topildi!<br>Yashirin ma’lumotlar yuborilmoqda</p><div class="pk-bar"><i></i></div><div class="c">${secs}</div><small>Telefondan ma’lumot olinmoqda… <span class="pc">0</span>%</small>`), T = timers();
    const bar = o.querySelector('.pk-bar i'), cnt = o.querySelector('.c'), pc = o.querySelector('.pc'), t0 = Date.now();
    T.every(60, () => { const f = Math.min(.99, (Date.now() - t0) / dur); bar.style.width = (f * 100) + '%'; pc.textContent = Math.floor(f * 100); cnt.textContent = Math.max(1, Math.ceil((dur - (Date.now() - t0)) / 1000)); });
    T.every(500, () => { sndAlarm(); vib(120); hap('medium'); });
    sndAlarm(); vib([100, 60, 100]); hapN('warning');
    T.after(dur, () => { T.clear(); done(o); });
  }

  /* 3) kamera vspishkasi */
  function prankCamera(dur, done) {
    const o = overlay('pk-cam', '<div class="vf"><i></i><i></i><i></i><i></i></div><div class="rec">● REC</div><div class="big">📸</div><h2>SURATGA OLINMOQDA…</h2><p>Kulib qo‘ying 😁</p><div class="pk-flash"></div>'), T = timers(), fl = o.querySelector('.pk-flash'), h2 = o.querySelector('h2');
    const flash = () => { fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on'); sndShutter(); vib(90); hap('heavy'); };
    [dur * .12, dur * .38, dur * .64].forEach(ms => T.after(ms, flash));
    T.after(dur * .85, () => { h2.textContent = 'SURAT YUBORILDI! 😱'; hapN('error'); });
    T.after(dur, () => { T.clear(); done(o); });
  }

  /* 4) barmoqdan qochadigan «10 mln yutuq» tugmasi */
  function prankPrize(dur, done) {
    const o = overlay('pk-prize', '<div class="in"><div class="gift">🎁</div><h2>TABRIKLAYMIZ!</h2><p>Siz <b>10 000 000 so‘m</b> yutdingiz! 🎉</p></div><button class="pk-run">💰 YUTUQNI OLISH</button><div class="hint">Tugmani bosib ko‘ring… 😏</div>'), T = timers(), btn = o.querySelector('.pk-run');
    const move = () => { const W = innerWidth, H = innerHeight, bw = btn.offsetWidth, bh = btn.offsetHeight; btn.style.transform = 'none'; btn.style.left = Math.max(8, Math.random() * (W - bw - 16)) + 'px'; btn.style.top = Math.max(150, Math.random() * (H - bh - 120)) + 'px'; hap('light'); };
    ['touchstart', 'pointerdown', 'mouseenter', 'click'].forEach(ev => btn.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); move(); }, { passive: false }));
    o.addEventListener('pointermove', e => { const r = btn.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; if (Math.hypot(e.clientX - cx, e.clientY - cy) < 120) move(); });
    o.addEventListener('touchmove', e => { const t = e.touches[0]; if (!t) return; const r = btn.getBoundingClientRect(); if (Math.hypot(t.clientX - (r.left + r.width / 2), t.clientY - (r.top + r.height / 2)) < 120) move(); }, { passive: true });
    T.every(900, () => { if (!btn.dataset.m) move(); });
    T.after(dur, () => { T.clear(); done(o); });
  }
  const PRANKS = [prankGlass, prankRed, prankCamera, prankPrize];

  /* ---------- yakuniy oyna ---------- */
  function endDialog(name) {
    const o = overlay('pk-end', `<div class="pk-card"><div class="em">🤣</div><h2>QO‘RQIB KETDINGMI?</h2><p>Buni senga <b>${E(name)}</b> yubordi!</p><p>Endi sen ham boshqa do‘stingni alda!</p>
      <button class="pk-btn" data-pk="share">😈 Men ham do‘stimni aldayman</button><button class="pk-btn ghost" data-pk="close">Ilovaga kirish</button></div>`);
    o.addEventListener('click', e => { const b = e.target.closest('[data-pk]'); if (!b) return; if (b.dataset.pk === 'share') return sharePrank(); o.remove(); });
    confetti(); hapN('success'); vib([60, 40, 60, 40, 160]); beep(660, .12, .06, 'triangle'); setTimeout(() => beep(880, .18, .06, 'triangle'), 130);
  }

  /* ---------- hazilni ishga tushirish ---------- */
  async function runPrank(from, opts) {
    opts = opts || {}; const dur = opts.dur || DUR;
    try { if (tg.disableVerticalSwipes) tg.disableVerticalSwipes(); } catch (e) {}
    let nameP = Promise.resolve('');
    try { nameP = Promise.resolve(apiX('/api/prank/info?from=' + encodeURIComponent(from || ''), 'GET')).then(r => (r && r.name) || '').catch(() => ''); } catch (e) {}
    const idx = typeof opts.type === 'number' ? opts.type % PRANKS.length : Math.floor(Math.random() * PRANKS.length);
    PRANKS[idx](dur, async ov => { let n = ''; try { n = await nameP; } catch (e) {} if (ov && ov.remove) ov.remove(); endDialog(n || (String(from) === String(myId()) ? 'o‘zing' : 'Do‘sting')); });
  }
  window.runPrank = runPrank;

  /* ---------- ulashish oynasi + menyu tugmasi ---------- */
  function shareSheet() {
    const bg = document.createElement('div'); bg.className = 'pk-sheet-bg';
    bg.innerHTML = `<div class="pk-sheet"><div class="em">😈</div><h3>Super-Prank Link</h3><p>Do‘stingizga sirli link yuboring: u kirishi bilan <b>ekrani darz ketadi</b>, <b>10 mln yutuq tugmasi</b> barmog‘idan qochadi yoki boshqa kulgili tuzoq ishlaydi! 😂</p>
      <button class="pk-btn" data-pk="share">📤 Do‘stimni Qo‘rqitish</button><button class="pk-btn ghost" data-pk="test">👀 O‘zimda sinab ko‘rish</button><button class="pk-btn ghost" data-pk="close">Yopish</button></div>`;
    bg.addEventListener('click', e => { if (e.target === bg) return bg.remove(); const b = e.target.closest('[data-pk]'); if (!b) return; const k = b.dataset.pk; if (k === 'share') sharePrank(); else if (k === 'test') { bg.remove(); runPrank(myId()); } else bg.remove(); });
    document.body.appendChild(bg);
  }
  let lp = null, lpFired = false;
  const isMenuBtn = e => e.target && e.target.closest && e.target.closest('#menuPrank');
  document.addEventListener('pointerdown', e => { if (!isMenuBtn(e)) return; lpFired = false; lp = setTimeout(() => { lpFired = true; hap('heavy'); runPrank(myId()); }, 900); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => document.addEventListener(ev, () => { if (lp) { clearTimeout(lp); lp = null; } }));
  document.addEventListener('click', e => { if (!isMenuBtn(e)) return; if (lpFired) { lpFired = false; return; } sharePrank(); });
  window.openPrankShare = shareSheet;

  /* ---------- havolalar: ?prank=ID (hazil)  ·  ?tab=prankshare (ulashish oynasi) ---------- */
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('prank') !== null && !window.__pkRan) { window.__pkRan = 1; runPrank(q.get('prank')); }
    else if (q.get('tab') === 'prankshare') { let n = 0; const iv = setInterval(() => { if (document.querySelector('#screen-home.active') || ++n > 40) { clearInterval(iv); if (n <= 40) shareSheet(); } }, 400); }
  } catch (e) {}
})();
