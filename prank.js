/* ===== 😂 SUPER-PRANK LINK — Kiber-xaker terminali (Mr. Robot / Matrix), 13.5 soniya =====
   app.js dan KEYIN yuklanadi. Ishlatadi: tg, me, apiX, toast
   Havolalar:  ?prank=DO'ST_ID  (hazil)  ·  ?tab=prankshare  (ulashish oynasi)
   Vaqt:  0–4 s ulanish · 4–9 s ma'lumotlar + progress (5 s) · 9–13.5 s qizil ogohlantirish + 4…1 · 13.5 s kulgi va viral tugmalar */
(function () {
  'use strict';
  const T_PH2 = 4000, T_PH3 = 9000, T_END = 13500;
  const SHARE_TEXT = '😳 Voy, mana bu yerda sening isming turibdi-ku, tez kirib ko‘r! 👇';
  const FILES = ['DCIM/Camera/IMG_2041.jpg', 'Telegram/Chats/chats.db', 'Download/parollar.txt', 'DCIM/Camera/VID_0932.mp4', 'Pictures/Screenshots/ekran_17.png', 'Contacts/kontaktlar.vcf', 'Telegram/Documents/maxfiy.pdf', 'DCIM/Camera/IMG_5530.jpg', 'WhatsApp/Media/IMG-8812.jpg'];
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hap = t => { try { tg.HapticFeedback.impactOccurred(t || 'light'); } catch (e) {} };
  const hapN = t => { try { tg.HapticFeedback.notificationOccurred(t || 'error'); } catch (e) {} };
  const vib = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
  const tgUser = () => { try { return tg.initDataUnsafe.user || {}; } catch (e) { return {}; } };
  const myId = () => { try { if (typeof me === 'object' && me && me.id) return me.id; } catch (e) {} return tgUser().id || ''; };
  let botCache = '';
  async function botName() { if (botCache) return botCache; try { botCache = (await (await fetch('/config.json')).json()).bot || ''; } catch (e) {} return botCache; }
  function openShare(link, text) { const u = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text); try { if (tg && tg.openTelegramLink) return tg.openTelegramLink(u); } catch (e) {} window.open(u, '_blank'); }
  async function sharePrank() { const b = await botName(); if (!b) return toast('Bot topilmadi, keyinroq urinib ko‘ring', true); hap('light'); openShare(`https://t.me/${b}?start=prank_${myId()}`, SHARE_TEXT); }

  /* ---------- kompyuter ovozlari (WebAudio, tashqi fayl yo'q) ---------- */
  let actx = null;
  const ac = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; } catch (e) { return null; } };
  function noise(dur, hp, vol) {
    const a = ac(); if (!a) return; const n = Math.max(1, Math.floor(a.sampleRate * dur)), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; const g = a.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(a.destination); s.start();
  }
  function beep(freq, dur, vol, type) {
    const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type || 'square'; o.frequency.value = freq; g.gain.value = vol || .08;
    o.connect(g); g.connect(a.destination); o.start(); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + dur); o.stop(a.currentTime + dur);
  }
  const sndTick = () => { noise(.012, 2500, .2); beep(1400 + Math.random() * 700, .018, .016, 'square'); };
  const sndGrant = () => { beep(520, .1, .07, 'triangle'); setTimeout(() => beep(780, .14, .07, 'triangle'), 110); };
  const sndSiren = () => { for (let i = 0; i < 6; i++) setTimeout(() => beep(i % 2 ? 640 : 980, .16, .1, 'sawtooth'), i * 170); };
  const sndCount = n => beep(420 + (5 - n) * 170, .22, .12, 'square');
  function sndLaugh() {
    const a = ac(); if (!a) return; const t0 = a.currentTime;
    for (let i = 0; i < 7; i++) {
      const o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(), s = t0 + i * .17, base = 300 - i * 14;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(base * 1.25, s); o.frequency.exponentialRampToValueAtTime(base, s + .12);
      f.type = 'bandpass'; f.frequency.value = 1000; f.Q.value = 2.2;
      g.gain.setValueAtTime(.0001, s); g.gain.exponentialRampToValueAtTime(.22, s + .02); g.gain.exponentialRampToValueAtTime(.0001, s + .14);
      o.connect(f); f.connect(g); g.connect(a.destination); o.start(s); o.stop(s + .16);
    }
  }

  /* ---------- konfetti ---------- */
  function confetti() {
    const c = document.createElement('canvas'); c.className = 'pk-conf'; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
    const x = c.getContext('2d'), cols = ['#ff4d6d', '#ffd23f', '#4ade80', '#38bdf8', '#c084fc', '#fb923c'];
    const P = Array.from({ length: 170 }, () => ({ x: Math.random() * c.width, y: -20 - Math.random() * c.height * .6, w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, vy: 2 + Math.random() * 4, vx: -2 + Math.random() * 4, r: Math.random() * 6, vr: -.2 + Math.random() * .4, c: cols[(Math.random() * cols.length) | 0] }));
    const t0 = Date.now();
    (function f() { x.clearRect(0, 0, c.width, c.height); P.forEach(p => { p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore(); }); if (Date.now() - t0 < 5200) requestAnimationFrame(f); else c.remove(); })();
  }

  /* ---------- Matritsa yomg'iri: 0 va 1 ---------- */
  function startRain(cv) {
    const W = cv.width = innerWidth, H = cv.height = innerHeight, g = cv.getContext('2d'), fs = 16, cols = Math.ceil(W / fs);
    const drops = Array.from({ length: cols }, () => -Math.random() * 40), st = { color: '#00FF41', head: '#d6ffe0', fade: 'rgba(5,8,5,.1)' };
    g.fillStyle = '#050805'; g.fillRect(0, 0, W, H); g.font = fs + 'px monospace';
    const iv = setInterval(() => {
      g.fillStyle = st.fade; g.fillRect(0, 0, W, H);
      for (let i = 0; i < cols; i++) {
        const x = i * fs, y = drops[i] * fs;
        g.fillStyle = st.color; g.fillText(Math.random() < .5 ? '0' : '1', x, y - fs);
        g.fillStyle = st.head; g.fillText(Math.random() < .5 ? '0' : '1', x, y);
        if (y > H && Math.random() > .975) drops[i] = 0; drops[i] += 1;
      }
    }, 55);
    return { st, stop: () => clearInterval(iv) };
  }

  /* ---------- harfma-harf yozish ---------- */
  function typeLine(T, box, text, ms) {
    const line = document.createElement('div'), txt = document.createElement('span'), cur = document.createElement('i');
    line.className = 'tl'; cur.className = 'cur'; line.appendChild(txt); line.appendChild(cur); box.appendChild(line); box.scrollTop = box.scrollHeight;
    hap('light');                                                         // har qatorda yengil titrash
    const n = text.length, t0 = Date.now(); let last = 0;
    const id = T.every(16, () => {
      const k = Math.min(n, Math.ceil((Date.now() - t0) / Math.max(1, ms) * n));
      if (k !== last) { last = k; txt.textContent = text.slice(0, k); if (k % 2 === 0) sndTick(); }
      if (k >= n) {
        clearInterval(id); txt.textContent = '';
        text.split(/(\[[^\]]+\])/).forEach(part => { if (!part) return; const s = document.createElement('span'); if (part.charAt(0) === '[') s.className = 'tag'; s.textContent = part; txt.appendChild(s); });
        if (/\[TASDIQLANDI\]/.test(text)) sndGrant();
        try { line.removeChild(cur); } catch (e) {}
      }
    });
  }
  function timers() { const A = []; return { after: (ms, f) => { const t = setTimeout(f, ms); A.push(t); return t; }, every: (ms, f) => { const t = setInterval(f, ms); A.push(t); return t; }, clear: () => { A.forEach(t => { clearTimeout(t); clearInterval(t); }); A.length = 0; } }; }

  /* ---------- 13.5 soniyalik hazil ---------- */
  function runPrank(from, opts) {
    opts = opts || {}; if (window.__pkBusy) return; window.__pkBusy = true;
    const K = opts.scale || 1, S = ms => ms * K, T = timers(), u = tgUser();
    const victim = String(u.first_name || 'Foydalanuvchi').slice(0, 24), vid = u.id || myId() || 0;
    let sender = '';
    try { Promise.resolve(apiX('/api/prank/info?from=' + encodeURIComponent(from || ''), 'GET')).then(r => { sender = (r && r.name) || ''; }).catch(() => {}); } catch (e) {}
    const senderName = () => sender || (String(from) === String(myId()) ? 'o‘zing' : 'Do‘sting');
    try { if (tg.disableVerticalSwipes) tg.disableVerticalSwipes(); } catch (e) {}

    const ov = document.createElement('div'); ov.className = 'pk-ov';
    ov.innerHTML = '<canvas class="pk-rain"></canvas><div class="pk-scan"></div><div class="pk-vig"></div>' +
      '<div class="pk-term"><div class="pk-hd"><span>root@telegram-client:~#</span><span class="st">● ULANISH</span></div><div class="pk-log"></div>' +
      '<div class="pk-xfer"><div class="row"><span>MA’LUMOT UZATISH</span><b class="pc">0%</b></div><div class="pk-track"><div class="cv"></div></div><div class="pk-file"></div></div></div>' +
      '<div class="pk-alertbox"><div class="pk-frame"><h2>🚨 ARXIV TAYYOR!</h2><p class="msg"></p></div><div class="pk-cd"></div></div>';
    document.body.appendChild(ov);
    const q = s => ov.querySelector(s), rain = startRain(q('.pk-rain')), log = q('.pk-log'), xf = q('.pk-xfer'), cv = q('.pk-track .cv'), pc = q('.pc'), file = q('.pk-file'), st = q('.st'), cd = q('.pk-cd'), msg = q('.msg');
    try { document.addEventListener('touchstart', ac, { once: true }); } catch (e) {}
    ac(); vib(60);

    /* qatorlarni oynaga mos taqsimlash: har qator o'z ulushiga yoziladi */
    const schedule = (items, start, win) => {
      const tot = items.reduce((a, b) => a + b.w, 0); let acc = 0;
      items.forEach(it => { const s = start + acc / tot * win, d = it.w / tot * win * .86; acc += it.w; T.after(S(s), () => typeLine(T, log, typeof it.t === 'function' ? it.t() : it.t, S(d))); });
    };

    /* 0–4 s: ulanish */
    schedule([
      { t: '> Tizimga kirish boshlandi... [Bypass Firewall]', w: 1.15 },
      { t: '> Qurilma aniqlandi: Telegram Client v11.0', w: 1 },
      { t: '> IP va geolokatsiya aniqlanmoqda... [TASDIQLANDI]', w: 1.35 }
    ], 0, T_PH2 - 150);

    /* 4–9 s: haqiqiy ma'lumotlar + 5 soniyalik progress */
    T.after(S(T_PH2), () => {
      sndGrant(); hap('medium'); st.textContent = '● UZATILMOQDA'; xf.classList.add('on');
      schedule([
        { t: () => `> NISHON: ${victim} (ID: ${vid})`, w: 1.2 },
        { t: () => `> Buyurtmachi: ${senderName()}`, w: 1 },
        { t: '> Shaxsiy yozishmalar va rasmlar ko‘chirilmoqda...', w: 1.6 }
      ], 0, 2900);                                                      // 4-soniyada chaqirilgan: vaqt shu paytdan boshlab hisoblanadi
      const t0 = Date.now(), dur = S(T_PH3 - T_PH2);
      T.every(40, () => { const p = Math.min(1, (Date.now() - t0) / dur); cv.style.width = (100 - p * 100) + '%'; pc.textContent = Math.floor(p * 100) + '%'; });
      T.every(Math.max(60, S(260)), () => { file.textContent = '→ ' + FILES[(Math.random() * FILES.length) | 0] + '  [' + (10 + Math.floor(Math.random() * 90)) + '%]'; });
    });

    /* 9–13.5 s: qizil ogohlantirish va 4…3…2…1 */
    T.after(S(T_PH3), () => {
      cv.style.width = '0%'; pc.textContent = '100%'; ov.classList.add('red', 'alert', 'glitch');
      rain.st.color = '#ff2a2a'; rain.st.head = '#ffd0d0'; rain.st.fade = 'rgba(42,0,0,.12)';
      msg.innerHTML = 'Barcha sirlar "<b>' + E(senderName()) + '</b>" ga yuborilmoqda!';
      sndSiren(); vib([200, 100, 200, 100, 300]); hapN('error');
    });
    const step = (T_END - T_PH3) / 4;                                     // 1125 ms
    [4, 3, 2, 1].forEach((n, i) => T.after(S(T_PH3 + i * step), () => {
      cd.textContent = n + '...'; cd.classList.remove('pop'); void cd.offsetWidth; cd.classList.add('pop');
      sndCount(n); vib(110); hap('heavy');
    }));

    /* 13.5 s: yakun */
    T.after(S(T_END), () => {
      T.clear(); rain.stop(); window.__pkBusy = false;
      endScreen(senderName());
      setTimeout(() => { try { ov.remove(); } catch (e) {} }, 380);
    });
  }
  window.runPrank = runPrank;

  function endScreen(name) {
    const o = document.createElement('div'); o.className = 'pk-end';
    o.innerHTML = `<div class="pk-card"><div class="em">😂</div><h2>QO‘RQIB KETDINGMI?</h2><p>Hazillashdim! Buni senga <b>${E(name)}</b> yubordi.</p><p class="safe">Telefoning 100% xavfsiz! ✅</p>
      <button class="pk-btn" data-pk="share">😈 Endi sen ham do‘stingni qo‘rqit!</button><button class="pk-btn ghost" data-pk="close">🎄 O‘yinga o‘tish</button></div>`;
    o.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-pk]'); if (!b) return; if (b.dataset.pk === 'share') return sharePrank(); o.remove(); });
    document.body.appendChild(o);
    confetti(); sndLaugh(); hapN('success'); vib([60, 40, 60, 40, 60, 40, 200]);
  }

  /* ---------- ulashish oynasi + menyu tugmasi ---------- */
  function shareSheet() {
    const bg = document.createElement('div'); bg.className = 'pk-sheet-bg';
    bg.innerHTML = `<div class="pk-sheet"><div class="em">😈</div><h3>Super-Prank Link</h3><p>Do‘stingizga sirli link yuboring: u kirishi bilan ekranida <b>kiber-xaker hujumi</b> boshlanadi — 13 soniyalik haqiqiy «xakerlik» tomoshasi! Oxirida u kulib yuboradi 😂</p>
      <button class="pk-btn" data-pk="share">📤 Do‘stimni Qo‘rqitish</button><button class="pk-btn ghost" data-pk="test">👀 O‘zimda sinab ko‘rish</button><button class="pk-btn ghost" data-pk="close">Yopish</button></div>`;
    bg.addEventListener('click', e => { if (e.target === bg) return bg.remove(); const b = e.target.closest && e.target.closest('[data-pk]'); if (!b) return; const k = b.dataset.pk; if (k === 'share') sharePrank(); else if (k === 'test') { bg.remove(); runPrank(myId()); } else bg.remove(); });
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
