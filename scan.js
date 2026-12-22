/* ===== 🔮 QALB VA TAQDIR SKANERI — klient moduli (app.js dan KEYIN yuklanadi) =====
   Ishlatadi: tg, me, apiX, toast, NAV_OF, show  +  window.ScanEngine (scan-engine.js)
   Havolalar:  ?scanFrom=EGASI_ID (mehmon oqimi)  ·  ?tab=scanlist («Meni kimlar tekshirdi?») */
(function () {
  'use strict';
  const E = window.ScanEngine; if (!E) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const hap = t => { try { tg.HapticFeedback.impactOccurred(t || 'light'); } catch (e) {} };
  const hapN = t => { try { tg.HapticFeedback.notificationOccurred(t || 'success'); } catch (e) {} };
  const tgUser = () => { try { return tg.initDataUnsafe.user || {}; } catch (e) { return {}; } };
  const myId = () => { try { if (typeof me === 'object' && me && me.id) return me.id; } catch (e) {} return tgUser().id || ''; };
  let botCache = '';
  async function botName() { if (botCache) return botCache; try { botCache = (await (await fetch('/config.json')).json()).bot || ''; } catch (e) {} return botCache; }
  async function api(path, method, body) { try { return await apiX(path, method || 'GET', body) || { ok: false }; } catch (e) { return { ok: false, error: e.message || 'Internet bilan muammo' }; } }
  function openShare(link, text) { const u = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text); try { if (tg && tg.openTelegramLink) return tg.openTelegramLink(u); } catch (e) {} window.open(u, '_blank'); }
  const fmtDate = t => { const d = new Date(t); return d.toLocaleDateString('uz-UZ', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }); };

  /* ---------- futuristik tovushlar (Web Audio) ---------- */
  let actx = null;
  const ac = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; } catch (e) { return null; } };
  function tone(f, d, v, type, f2) {
    const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v || .07, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d);
  }
  const sndSelect = () => tone(880, .09, .05, 'triangle', 1320);
  const sndSweep = () => tone(300, .7, .05, 'sine', 1500);
  const sndThump = () => tone(90, .16, .2, 'sine', 45);
  const sndOk = () => { tone(660, .12, .06, 'triangle'); setTimeout(() => tone(990, .2, .06, 'triangle'), 110); };
  const sndFinal = () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, .35, .06, 'triangle'), i * 120)); };

  /* ================= BOSH EKRAN (Menyu → Skaner) ================= */
  function ensureScreen() {
    if ($('screen-scan')) return; const home = $('screen-home'); if (!home) return;
    const s = document.createElement('section'); s.id = 'screen-scan'; s.className = 'screen'; s.innerHTML = '<div id="scanRoot"></div>';
    home.parentNode.appendChild(s); if (typeof NAV_OF === 'object') NAV_OF.scan = 'menu';
  }
  function go() {
    ensureScreen(); try { show('scan'); } catch (e) {}
    const s = $('screen-scan'); if (s && !s.classList.contains('active')) { document.querySelectorAll('.screen.active').forEach(x => x.classList.remove('active')); s.classList.add('active'); }
  }
  const root = () => $('scanRoot');
  function renderHome() {
    go();
    root().innerHTML = `<div class="sc-wrap"><button class="sc-back" data-s="back">← Menyu</button>
      <div class="sc-hero"><div class="sc-orb">🔮</div><h2 class="sc-title">Qalb va Taqdir Skaneri</h2><div class="sc-sub">Biometrik munosabat tahlili</div></div>
      <button class="sc-btn gold" data-s="share">📤 Do‘st yoki yaqin insonni tekshirish<small>Shaxsiy havolangizni yuboring</small></button>
      <button class="sc-btn cyan" data-s="list">📊 Meni kimlar tekshirdi?<small id="scCnt">Ro‘yxatni ko‘rish</small></button>
      <button class="sc-btn ghost" data-s="how">ℹ️ Qanday ishlaydi?</button>
      <div class="sc-foot">${esc(E.DISCLAIMER)}</div></div>`;
    api('/api/scan/mine').then(r => { const c = $('scCnt'); if (c && r.ok) c.textContent = r.list.length ? `Jami ${r.list.length} kishi tekshirgan` : 'Hali hech kim tekshirmagan'; });
  }
  function modal(html) {
    const m = document.createElement('div'); m.className = 'sc-modal'; m.innerHTML = `<div class="sc-sheet">${html}</div>`;
    m.addEventListener('click', e => { if (e.target === m) m.remove(); }); document.body.appendChild(m); return m;
  }
  function howModal() {
    modal(`<h3>🔮 Qanday ishlaydi?</h3><div class="sc-sub">4 bosqich</div>
      <div class="sc-txt"><b>1 · Psixologik savollar</b>Sadoqat, qalb yaqinligi, ishonch, mehr va rashk haqida 5 ta savol.</div>
      <div class="sc-txt"><b>2 · Barmoq izi va puls</b>Sensorni 3 soniya bosib turasiz, yurak ritmida telefon tebranadi.</div>
      <div class="sc-txt"><b>3 · Yuz va aura</b>Kamera yoki profil rasmingiz bilan skaner to‘ri yuradi. Kamera tasviri qurilmangizdan chiqmaydi.</div>
      <div class="sc-txt"><b>4 · Yakuniy hukm</b>5 maqomdan biri, foizlar va kelajak bashorati. Natija havola egasiga ko‘rinadi.</div>
      <div class="sc-foot">${esc(E.DISCLAIMER)}</div><button class="sc-btn ghost" data-s="close">Yopish</button>`);
  }

  /* ---------- 3 xil ulashish matni ---------- */
  const SHARE_TEXTS = [
    { t: 'Umumiy (Intriga)', x: '🔮 Biometrik Qalb va Taqdir Skaneri bizning o‘rtamizdagi haqiqiy rishtani (Chin Do‘st, Qadrdon, Sevishganlar yoki Begona) aniqlab berar ekan. Barmoq izi va psixologik tahlildan o‘tib ko‘r-chi, natija qanday chiqar ekan? 👇' },
    { t: 'Yaqin inson / Juftlik uchun', x: '✨ Ikki insonning qalb yaqinligi, sadoqati va kelajakdagi taqdir yo‘li necha foiz mos kelishini tekshiradigan biometrik tahlil topdim. Sen ham kirib o‘z natijangni ko‘r-chi, juda qiziq chiqar ekan 👇' },
    { t: 'Do‘st va Qadrdonlar uchun', x: '🤝 Tashqaridan hamma do‘st ko‘rinadi, lekin ichki sadoqat va ishonch necha foiz? Shu biometrik skanerdan o‘tib, o‘rtamizdagi haqiqiy rishta darajasini aniqlaylik 👇' }
  ];
  async function sendShare(i) {
    const b = await botName(); if (!b) return toast('Bot topilmadi, keyinroq urinib ko‘ring', true);
    const idx = i === 'auto' || i == null ? Math.floor(Math.random() * SHARE_TEXTS.length) : +i;
    hap('light'); openShare(`https://t.me/${b}?start=scan_${myId()}`, SHARE_TEXTS[idx].x);
  }
  function shareModal() {
    modal(`<h3>📤 Havolani yuborish</h3><div class="sc-sub">Matnni tanlang — shaxsiy havolangiz avtomatik qo‘shiladi</div>
      ${SHARE_TEXTS.map((s, i) => `<div class="sc-txt"><b>${esc(s.t)}</b>${esc(s.x)}<button class="sc-btn gold" data-s="send" data-i="${i}">Yuborish</button></div>`).join('')}
      <button class="sc-btn cyan" data-s="send" data-i="auto">🎲 Avtomatik tanlash</button><button class="sc-btn ghost" data-s="close">Yopish</button>`);
  }

  /* ---------- «📊 Meni kimlar tekshirdi?» ---------- */
  async function renderList() {
    go(); root().innerHTML = '<div class="sc-wrap"><button class="sc-back" data-s="home">← Skaner</button><div class="sc-empty">⏳ Yuklanmoqda…</div></div>';
    const r = await api('/api/scan/mine');
    if (!r.ok) { root().innerHTML = `<div class="sc-wrap"><button class="sc-back" data-s="home">← Skaner</button><div class="sc-empty">Ro‘yxatni yuklab bo‘lmadi 😔<br>${esc(r.error || '')}</div></div>`; return; }
    M.list = r.list;
    root().innerHTML = `<div class="sc-wrap"><button class="sc-back" data-s="home">← Skaner</button><div class="sc-hero"><h2 class="sc-title">📊 Meni kimlar tekshirdi?</h2><div class="sc-sub">${r.list.length ? 'Jami ' + r.list.length + ' kishi' : ''}</div></div>
      ${r.list.length ? r.list.map((x, i) => `<div class="sc-item" data-s="detail" data-i="${i}"><div class="sc-av">${esc(x.guestName.charAt(0).toUpperCase())}</div>
        <div class="sc-it-b"><b>${esc(x.guestName)}</b><span>${esc(x.st.e + ' ' + x.st.n)}</span><span>${fmtDate(x.at)}${x.n > 1 ? ' · ' + x.n + ' marta' : ''}</span></div><div class="sc-pct">${x.bond}%</div></div>`).join('')
        : '<div class="sc-empty">Hali hech kim tekshirmagan.<br>Havolangizni yuboring — natijalar shu yerda paydo bo‘ladi 🔮</div>'}
      <button class="sc-btn gold" data-s="share">📤 Havolani yuborish</button></div>`;
  }
  function detailModal(x) {
    const P = x.pct, bars = [['Qalb yaqinligi', P.qalb], ['Yuz o‘xshashligi', P.yuz], ['Aura', P.aura], ['Sadoqat', P.sadoqat], ['Ishonch', P.ishonch]];
    modal(`<h3>${esc(x.st.e + ' ' + x.st.n)}</h3><div class="sc-sub">${esc(x.guestName)} · ${fmtDate(x.at)} · umumiy rishta ${x.bond}%</div>
      ${bars.map(b => `<div class="sc-bar"><div class="r"><span>${b[0]}</span><b>${b[1]}%</b></div><div class="t"><i style="width:${b[1]}%"></i></div></div>`).join('')}
      <div class="sc-card sc-future"><h4>🔭 Kelajakda munosabat nimalarni kutmoqda?</h4><p>${esc(x.future)}</p></div>
      ${x.answers.length ? `<div class="sc-card"><b>Javoblari</b><div class="sc-ans">${x.answers.map(a => `<div><b>${esc(a.t)}:</b> ${esc(a.a)}</div>`).join('')}</div></div>` : ''}
      <button class="sc-btn cyan" data-s="mkcard" data-i="${M.list.indexOf(x)}">🖼 Ulashish kartochkasi</button><button class="sc-btn ghost" data-s="close">Yopish</button>`);
  }

  /* ================= MEHMON OQIMI (4 bosqich) ================= */
  const M = { list: [] };
  let F = null;
  const T = { a: [], after(ms, f) { const t = setTimeout(f, ms); this.a.push(t); return t; }, every(ms, f) { const t = setInterval(f, ms); this.a.push(t); return t; }, clear() { this.a.forEach(t => { clearTimeout(t); clearInterval(t); }); this.a = []; } };
  const K = () => (F && F.fast ? .1 : 1);
  const body = () => $('scBody');
  function dots(n) { const d = $('scDots'); if (d) d.innerHTML = [1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join(''); }
  function setBody(html) { const b = body(); if (b) { b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; b.innerHTML = html; } }

  async function startFlow(owner, opts) {
    if (F && F.active) return; opts = opts || {};
    F = { active: true, fast: !!opts.fast, owner: String(owner), ownerName: 'Do‘sting', self: false, qi: 0, answers: [], nonce: Math.random().toString(36).slice(2, 12), bio: null, cam: 'none', stream: null, res: null };
    const ov = document.createElement('div'); ov.className = 'sc-ov'; ov.id = 'scOv';
    ov.innerHTML = '<div class="sc-top"><button class="sc-x" data-s="exit">✕</button><div class="sc-dots" id="scDots"></div></div><div class="sc-body" id="scBody"><div class="sc-loader"></div></div>';
    document.body.appendChild(ov); dots(0); ac();
    const info = await api('/api/scan/info?from=' + encodeURIComponent(owner));
    if (!info.ok) { toast(info.error || 'Havola ishlamadi', true); return closeFlow(); }
    F.ownerName = info.ownerName || 'Do‘sting'; F.self = !!info.self; F.prev = info.prev || null;
    F.bio = E.bio(F.owner, String(myId()), F.nonce); stage.intro();
  }
  function closeFlow() { T.clear(); stopCam(); const ov = $('scOv'); if (ov) ov.remove(); if (F) F.active = false; F = null; }
  function stopCam() { try { if (F && F.stream) F.stream.getTracks().forEach(t => t.stop()); } catch (e) {} if (F) F.stream = null; }

  const stage = {
    intro() {
      dots(0);
      setBody(`<div class="sc-hero"><div class="sc-orb">🔮</div></div><h2 class="sc-h">Biometrik Qalb va Taqdir Skaneri</h2>
        <p class="sc-p"><b>${esc(F.ownerName)}</b> sizni o‘rtangizdagi haqiqiy rishtani aniqlashga taklif qildi.${F.prev ? ' <br>(Siz avval tekshirgansiz — natija yangilanadi.)' : ''}</p>
        <div class="sc-card"><ul class="sc-steps"><li><i>1</i>5 ta psixologik savol</li><li><i>2</i>Barmoq izi va puls skaneri</li><li><i>3</i>Yuz va aura skaneri</li><li><i>4</i>Yakuniy hukm va kelajak bashorati</li></ul></div>
        <div class="sc-card priv">🔒 <b>Maxfiylik:</b> javoblaringiz va yakuniy natijangiz <b>${esc(F.ownerName)}</b> ga ko‘rinadi va ikkalangizning shaxsiy arxivingizga yoziladi. Kamera tasviri <b>qurilmangizdan chiqmaydi</b> va saqlanmaydi.<br><span style="opacity:.75">ℹ️ ${esc(E.DISCLAIMER)}</span></div>
        ${F.self ? '<div class="sc-test">🧪 Bu sizning o‘z havolangiz — sinov rejimi, natija saqlanmaydi.</div>' : ''}
        <button class="sc-btn gold" data-s="begin">✅ Roziman, boshlash</button><button class="sc-btn ghost" data-s="exit">Bekor qilish</button>`);
    },
    question(i) {
      F.qi = i; dots(1); const q = E.QUESTIONS[i];
      setBody(`<div style="text-align:center"><span class="sc-chip">${esc(q.t)} · ${i + 1}/${E.QUESTIONS.length}</span></div><div class="sc-q">${esc(q.q)}</div>
        ${q.o.map((o, k) => `<button class="sc-opt" data-s="opt" data-k="${k}">${esc(o.t)}</button>`).join('')}`);
    },
    pick(k) {
      F.answers[F.qi] = k; sndSelect(); hap('light');
      const btn = document.querySelector(`.sc-opt[data-k="${k}"]`); if (btn) btn.classList.add('on');
      T.after(F.fast ? 20 : 380, () => { if (F.qi + 1 < E.QUESTIONS.length) stage.question(F.qi + 1); else stage.finger(); });
    },
    finger() {
      dots(2); const HOLD = 3000 * K(), C = 2 * Math.PI * 104;
      setBody(`<h2 class="sc-h">Biometrik skaner</h2><p class="sc-p">Barmog‘ingizni sensorga qo‘ying va <b>3 soniya</b> bosib turing</p>
        <div class="sc-fpwrap"><svg class="sc-ring" viewBox="0 0 220 220"><circle class="bg" cx="110" cy="110" r="104"/><circle class="fg" id="scFg" cx="110" cy="110" r="104" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>
        <div class="sc-fp" id="scFp"><svg viewBox="0 0 100 100"><path d="M20 62c0-20 13-36 30-36s30 16 30 36"/><path d="M28 70c-2-5-3-10-3-15 0-14 11-25 25-25s25 11 25 25c0 8-2 15-4 20"/><path d="M36 76c-2-6-3-11-3-18 0-9 7-17 17-17s17 8 17 17c0 7-1 12-2 17"/><path d="M44 80c-1-5-2-10-2-16 0-5 4-9 8-9s8 4 8 9c0 5 0 10-1 14"/><path d="M50 62v14"/></svg><div class="sc-laser"></div></div></div>
        <div class="sc-bpm" id="scBpm">💓 -- <small>urish/daq</small></div><div class="sc-hint" id="scHint">Sensorni bosing…</div>`);
      const pad = $('scFp'), fg = $('scFg'), bpm = $('scBpm'), hint = $('scHint'); let holding = false, done = false, t0 = 0, beat = null, loop = null;
      const stop = () => { if (!holding || done) return; holding = false; pad.classList.remove('hold'); clearTimeout(beat); clearInterval(loop); fg.setAttribute('stroke-dashoffset', C); bpm.innerHTML = '💓 -- <small>urish/daq</small>'; hint.textContent = 'Barmog‘ingizni uzmang! Qaytadan bosing.'; };
      const beatFn = () => { if (!holding) return; sndThump(); hap('medium'); setTimeout(() => { if (holding) { hap('light'); tone(70, .12, .12, 'sine', 40); } }, 170 * K()); beat = setTimeout(beatFn, 800 * K()); };
      const start = e => { if (e && e.preventDefault) e.preventDefault(); if (holding || done) return; holding = true; t0 = Date.now(); pad.classList.add('hold'); hint.textContent = 'Skanerlanmoqda… puls o‘lchanmoqda'; sndSweep(); beatFn();
        loop = setInterval(() => { const p = Math.min(1, (Date.now() - t0) / HOLD); fg.setAttribute('stroke-dashoffset', C * (1 - p));
          if (p > .3) bpm.innerHTML = `💓 ${F.bio.bpm + Math.round(Math.sin(Date.now() / 140) * 2)} <small>urish/daq</small>`;
          if (p >= 1) { done = true; holding = false; clearInterval(loop); clearTimeout(beat); pad.classList.remove('hold'); bpm.innerHTML = `💓 ${F.bio.bpm} <small>urish/daq</small>`; hint.textContent = '✅ Barmoq izi va puls qabul qilindi'; sndOk(); hapN('success'); T.after(1100 * K(), () => stage.face()); } }, 30); };
      ['pointerdown', 'touchstart', 'mousedown'].forEach(ev => pad.addEventListener(ev, start, { passive: false }));
      ['pointerup', 'pointercancel', 'pointerleave', 'touchend', 'touchcancel', 'mouseup'].forEach(ev => pad.addEventListener(ev, stop));
      pad.addEventListener('contextmenu', e => e.preventDefault());
      F.fpStart = start; F.fpStop = stop;
    },
    face() {
      dots(3); F.cam = 'none';
      setBody(`<h2 class="sc-h">Yuz va Aura skaneri</h2><p class="sc-p" id="scFMsg">Yuzingizni ramkaga tuting. Kamera tasviri <b>faqat qurilmangizda</b> ko‘rinadi.</p>
        <div class="sc-face" id="scFaceBox"><video id="scVid" playsinline muted autoplay></video><img id="scPh" alt=""><div class="ph" id="scAvt"></div><canvas id="scMesh"></canvas></div>
        <div class="sc-reads"><div>Yuz o‘xshashligi<b id="scRf">0%</b></div><div>Aura<b id="scRa">0%</b></div></div>
        <button class="sc-btn gold" data-s="cam" id="scBtnCam">📷 Kamerani yoqish</button><button class="sc-btn ghost" data-s="photo" id="scBtnPh">🖼 Profil rasmi bilan davom etish</button>`);
    },
    async useCamera() {
      const msg = $('scFMsg'); hideFaceBtns();
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no-camera');
        F.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
        const v = $('scVid'); v.srcObject = F.stream; try { await v.play(); } catch (e) {} F.cam = 'camera'; msg.textContent = 'Yuz aniqlanmoqda… qimirlamang'; stage.mesh();
      } catch (e) { msg.textContent = 'Kameraga ruxsat berilmadi — Telegram profil rasmingiz tahlilga olindi'; stage.usePhoto(); }
    },
    usePhoto() {
      hideFaceBtns(); F.cam = 'photo'; const u = tgUser(), img = $('scPh'), av = $('scAvt'), name = (u.first_name || '?').charAt(0).toUpperCase();
      av.textContent = name;
      if (u.photo_url) { img.onerror = () => { img.style.display = 'none'; av.style.display = 'grid'; }; img.onload = () => { av.style.display = 'none'; }; img.src = u.photo_url; img.style.display = 'block'; } else av.style.display = 'grid';
      stage.mesh();
    },
    mesh() {
      const cv = $('scMesh'); if (!cv) return; const W = cv.width = 240, H = cv.height = 300, g = cv.getContext('2d'), rf = $('scRf'), ra = $('scRa'), DUR = 4600 * K(), t0 = Date.now();
      const pts = []; for (let y = -1; y <= 1; y += .2) for (let x = -1; x <= 1; x += .2) if (x * x + y * y <= 1) pts.push({ x, y, ph: Math.random() * 6.28 });
      sndSweep();
      const id = T.every(33, () => {
        const p = Math.min(1, (Date.now() - t0) / DUR), tt = Date.now() / 300; g.clearRect(0, 0, W, H);
        const P = pts.map(q => ({ x: W / 2 + q.x * 92 + Math.sin(tt + q.ph) * 1.6, y: H / 2 + q.y * 118 + Math.cos(tt + q.ph) * 1.6 }));
        g.lineWidth = 1; g.strokeStyle = 'rgba(0,245,212,.55)'; g.shadowColor = '#00F5D4'; g.shadowBlur = 6;
        for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const dx = P[i].x - P[j].x, dy = P[i].y - P[j].y; if (dx * dx + dy * dy < 760) { g.beginPath(); g.moveTo(P[i].x, P[i].y); g.lineTo(P[j].x, P[j].y); g.stroke(); } }
        g.shadowBlur = 0; g.fillStyle = '#D4AF37'; P.forEach(q => { g.beginPath(); g.arc(q.x, q.y, 2, 0, 6.28); g.fill(); });
        const sy = (p * 1.8 % 1) * H; g.fillStyle = 'rgba(0,245,212,.9)'; g.shadowColor = '#00F5D4'; g.shadowBlur = 16; g.fillRect(0, sy, W, 3); g.shadowBlur = 0;
        rf.textContent = Math.round(F.bio.face * Math.min(1, p * 1.15)) + '%'; ra.textContent = Math.round(F.bio.aura * Math.min(1, p * 1.05)) + '%';
        if (p >= 1) { clearInterval(id); rf.textContent = F.bio.face + '%'; ra.textContent = F.bio.aura + '%'; stopCam(); sndOk(); hapN('success'); T.after(900 * K(), () => stage.analyze()); }
      });
    },
    async analyze() {
      dots(4);
      setBody('<h2 class="sc-h">Yakuniy tahlil</h2><div class="sc-loader"></div><div class="sc-step" id="scStep">Javoblar tahlil qilinmoqda…</div>');
      const steps = ['Javoblar tahlil qilinmoqda…', 'Barmoq izi va puls birlashtirilmoqda…', 'Yuz va aura ko‘rsatkichlari solishtirilmoqda…', 'Kelajak bashorati shakllantirilmoqda…', 'Yakuniy hukm chiqarilmoqda…']; let i = 0;
      T.every(650 * K(), () => { i = (i + 1) % steps.length; const s = $('scStep'); if (s) s.textContent = steps[i]; tone(500 + i * 90, .08, .04, 'sine'); });
      const wait = new Promise(r => setTimeout(r, 3200 * K()));
      const [res] = await Promise.all([api('/api/scan/submit', 'POST', { owner: F.owner, answers: F.answers, nonce: F.nonce, cam: F.cam }), wait]);
      T.clear();
      if (!res.ok) { setBody(`<h2 class="sc-h">😔 Xatolik</h2><p class="sc-p">${esc(res.error || 'Natijani olib bo‘lmadi')}</p><button class="sc-btn gold" data-s="retry">🔄 Qayta urinish</button><button class="sc-btn ghost" data-s="exit">Yopish</button>`); return; }
      F.res = res; stage.result();
    },
    result() {
      const r = F.res, v = r.verdict, P = v.pct; dots(4); sndFinal(); hapN('success');
      const bars = [['Qalb yaqinligi', P.qalb], ['Yuz o‘xshashligi', P.yuz], ['Sadoqat', P.sadoqat], ['Ishonch', P.ishonch]];
      setBody(`<div class="sc-verdict"><div class="em">${v.e}</div><h2>${esc(v.n)}</h2><p>${esc(v.line)}</p><div class="sc-pct" style="margin-top:8px;font-size:15px">Umumiy rishta darajasi: ${v.bond}%</div></div>
        <div class="sc-card">${bars.map(b => `<div class="sc-bar"><div class="r"><span>${b[0]}</span><b>${b[1]}%</b></div><div class="t"><i data-w="${b[1]}"></i></div></div>`).join('')}
        <div class="sc-foot" style="margin-top:10px">🌌 Aura: ${P.aura}% · 💓 Puls: ${v.bpm} urish/daq</div></div>
        <div class="sc-card sc-future"><h4>🔭 Kelajakda ularning munosabatini nimalar kutmoqda?</h4><p>${esc(v.future)}</p></div>
        ${r.test ? '<div class="sc-test">🧪 Sinov rejimi — natija saqlanmadi.</div>' : `<div class="sc-foot">✅ Natija ${esc(r.ownerName)} ga yuborildi.</div>`}
        <img class="sc-cardimg" id="scCardImg" alt="Ulashish kartochkasi"><div class="sc-foot">Kartochkani bosib turing — «Saqlash» ni tanlang</div>
        <button class="sc-btn gold" data-s="savecard">💾 Kartochkani ulashish / saqlash</button><button class="sc-btn cyan" data-s="share">😈 Men ham do‘stimni tekshiraman</button><button class="sc-btn ghost" data-s="exit">🎄 Ilovaga o‘tish</button>`);
      T.after(60, () => document.querySelectorAll('.sc-bar .t i').forEach(i => { i.style.width = i.dataset.w + '%'; }));
      F.canvas = drawCard({ owner: r.ownerName, guest: r.guestName, v }); const img = $('scCardImg'); if (img) img.src = F.canvas.toDataURL('image/png');
      if (!r.test) uploadCard(F.canvas, 'guest', F.owner);   // kartochka darhol Telegram bazamizga (kanalga) ketadi
    }
  };
  function hideFaceBtns() { ['scBtnCam', 'scBtnPh'].forEach(i => { const b = $(i); if (b) b.style.display = 'none'; }); }


  /* ---------- kartochkani Telegram bazamizga (arxiv kanaliga) yuborish ---------- */
  function uploadCard(canvas, role, peer) {
    try { canvas.toBlob(blob => { if (!blob) return; const fr = new FileReader(); fr.onload = () => { api('/api/scan/card', 'POST', { role, peer: String(peer), image: fr.result }).catch(() => {}); }; fr.readAsDataURL(blob); }, 'image/jpeg', .85); } catch (e) {}
  }
  /* ---------- 1080×1350 ulashish kartochkasi (Canvas) ---------- */
  function wrapText(g, text, x, y, maxW, lh, maxLines) {
    const words = String(text).split(' '); let line = '', n = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line + words[i] + ' ';
      if (g.measureText(test).width > maxW && line) { n++; if (maxLines && n >= maxLines) { g.fillText(line.trim() + '…', x, y); return y + lh; } g.fillText(line.trim(), x, y); line = words[i] + ' '; y += lh; } else line = test;
    }
    g.fillText(line.trim(), x, y); return y + lh;
  }
  function drawCard(d) {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d'), v = d.v, P = v.pct, GOLD = '#D4AF37', CY = '#00F5D4';
    let bg = g.createLinearGradient(0, 0, 0, 1350); bg.addColorStop(0, '#090514'); bg.addColorStop(1, '#1d0b38'); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1350);
    let r1 = g.createRadialGradient(180, 140, 10, 180, 140, 520); r1.addColorStop(0, 'rgba(212,175,55,.28)'); r1.addColorStop(1, 'transparent'); g.fillStyle = r1; g.fillRect(0, 0, 1080, 1350);
    let r2 = g.createRadialGradient(920, 1180, 10, 920, 1180, 560); r2.addColorStop(0, 'rgba(0,245,212,.2)'); r2.addColorStop(1, 'transparent'); g.fillStyle = r2; g.fillRect(0, 0, 1080, 1350);
    g.strokeStyle = GOLD; g.lineWidth = 4; g.strokeRect(34, 34, 1012, 1282); g.lineWidth = 1.5; g.strokeStyle = 'rgba(212,175,55,.5)'; g.strokeRect(50, 50, 980, 1250);
    g.textAlign = 'center'; g.fillStyle = GOLD; g.font = '700 38px Georgia, serif'; g.fillText('🔮  QALB VA TAQDIR SKANERI', 540, 132);
    g.fillStyle = CY; g.fillRect(340, 156, 400, 3);
    g.fillStyle = '#f3eefc'; g.font = '600 46px Georgia, serif'; g.fillText(`${d.owner}  ✦  ${d.guest}`, 540, 240);
    g.font = '150px serif'; g.fillText(v.e, 540, 420);
    g.fillStyle = '#fff3c4'; g.font = '700 58px Georgia, serif'; let y = wrapText(g, v.n, 540, 510, 900, 68, 2);
    g.fillStyle = CY; g.font = '800 92px Georgia, serif'; g.fillText(v.bond + '%', 540, y + 70); g.fillStyle = 'rgba(243,238,252,.75)'; g.font = '30px Georgia, serif'; g.fillText('umumiy rishta darajasi', 540, y + 118);
    const bars = [['Qalb yaqinligi', P.qalb], ['Yuz o‘xshashligi', P.yuz], ['Sadoqat', P.sadoqat], ['Ishonch', P.ishonch]]; let by = y + 190;
    bars.forEach(b => { g.textAlign = 'left'; g.fillStyle = '#f3eefc'; g.font = '30px Georgia, serif'; g.fillText(b[0], 110, by); g.textAlign = 'right'; g.fillStyle = CY; g.font = '700 32px Georgia, serif'; g.fillText(b[1] + '%', 970, by);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(110, by + 14, 860, 16); let bgd = g.createLinearGradient(110, 0, 970, 0); bgd.addColorStop(0, GOLD); bgd.addColorStop(1, CY); g.fillStyle = bgd; g.fillRect(110, by + 14, 860 * b[1] / 100, 16); by += 84; });
    g.textAlign = 'center'; g.fillStyle = GOLD; g.font = '700 32px Georgia, serif'; g.fillText('🔭  Kelajak bashorati', 540, by + 36);
    g.fillStyle = 'rgba(243,238,252,.92)'; g.font = '29px Georgia, serif'; wrapText(g, v.future, 540, by + 90, 880, 42, 4);
    g.fillStyle = 'rgba(212,175,55,.85)'; g.font = '26px Georgia, serif'; g.fillText('Qalb Archasi · Ko‘ngilochar tahlil', 540, 1272);
    return c;
  }
  async function saveCard(canvas) {
    if (!canvas) return;
    canvas.toBlob(async b => {
      try { const f = new File([b], 'qalb-skaner.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: '🔮 Qalb va Taqdir Skaneri' }); return; } } catch (e) {}
      toast('Kartochkani bosib turing va «Saqlash» ni tanlang'); const img = $('scCardImg'); if (img && img.scrollIntoView) img.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 'image/png');
  }
  function cardFromList(i) {
    const x = M.list[i]; if (!x) return; const c = drawCard({ owner: tgUser().first_name || 'Men', guest: x.guestName, v: { e: x.st.e, n: x.st.n, bond: x.bond, pct: x.pct, future: x.future } });
    const m = modal(`<h3>🖼 Kartochka</h3><img class="sc-cardimg" alt="Kartochka" src="${c.toDataURL('image/png')}"><div class="sc-foot">Rasmni bosib turing — «Saqlash» ni tanlang</div><button class="sc-btn gold" data-s="savecard2">💾 Ulashish / saqlash</button><button class="sc-btn ghost" data-s="close">Yopish</button>`);
    m._canvas = c; M.cardCanvas = c; uploadCard(c, 'owner', x.guestId);   // bu kartochka ham bazamizga ketadi
  }

  /* ---------- hodisalar ---------- */
  document.addEventListener('click', async e => {
    const mb = e.target.closest && e.target.closest('#menuScan'); if (mb) return renderHome();
    const b = e.target.closest && e.target.closest('[data-s]'); if (!b) return;
    if (!(root() && root().contains(b)) && !b.closest('.sc-ov') && !b.closest('.sc-modal')) return;
    const k = b.dataset.s;
    if (k === 'back') { try { show('menu'); } catch (x) {} return; }
    if (k === 'home') return renderHome();
    if (k === 'share') { const m = document.querySelector('.sc-modal'); if (m) m.remove(); return shareModal(); }
    if (k === 'send') { const i = b.dataset.i; const m = b.closest('.sc-modal'); if (m) m.remove(); return sendShare(i); }
    if (k === 'list') return renderList();
    if (k === 'how') return howModal();
    if (k === 'close') { const m = b.closest('.sc-modal'); if (m) m.remove(); return; }
    if (k === 'detail') { const x = M.list[+b.dataset.i]; if (x) detailModal(x); return; }
    if (k === 'mkcard') { const m = b.closest('.sc-modal'); if (m) m.remove(); return cardFromList(+b.dataset.i); }
    if (k === 'savecard2') return saveCard(M.cardCanvas);
    /* mehmon oqimi */
    if (k === 'exit') { if (F && F.active && F.res) return closeFlow(); if (F && F.active && F.qi >= 0 && F.answers.length) return (tg.showConfirm ? tg.showConfirm('Tekshiruvni to‘xtatamizmi? Natija saqlanmaydi.', ok => ok && closeFlow()) : confirm('Tekshiruvni to‘xtatamizmi?') && closeFlow()); return closeFlow(); }
    if (!F) return;
    if (k === 'begin') { sndOk(); return stage.question(0); }
    if (k === 'opt') return stage.pick(+b.dataset.k);
    if (k === 'cam') return stage.useCamera();
    if (k === 'photo') return stage.usePhoto();
    if (k === 'retry') return stage.analyze();
    if (k === 'savecard') return saveCard(F.canvas);
  });
  window.openScan = renderHome;
  window.ScanFlow = { start: startFlow, stage, close: closeFlow, state: () => F, drawCard };

  /* ---------- havolalar ---------- */
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('scanFrom')) startFlow(q.get('scanFrom'));
    else if (q.get('tab') === 'scanlist') { let n = 0; const iv = setInterval(() => { if (document.querySelector('#screen-home.active') || ++n > 40) { clearInterval(iv); if (n <= 40) renderList(); } }, 400); }
  } catch (e) {}
})();
