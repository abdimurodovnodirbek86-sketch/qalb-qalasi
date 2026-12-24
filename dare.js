/* ===== 🍾 JASORAT YOKI HAQIQAT — klient moduli (app.js dan KEYIN yuklanadi) =====
   Ishlatadi: tg, me, apiX, toast, show, NAV_OF  +  window.DareEngine (dare-engine.js)
   Havolalar: ?tab=dare (o'yin ekranini ochadi) */
(function () {
  'use strict';
  const E = window.DareEngine; if (!E) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const hap = t => { try { tg.HapticFeedback.impactOccurred(t || 'light'); } catch (e) {} };
  const hapN = t => { try { tg.HapticFeedback.notificationOccurred(t || 'success'); } catch (e) {} };
  const myId = () => { try { if (typeof me === 'object' && me && me.id) return me.id; } catch (e) {} try { return tg.initDataUnsafe.user.id; } catch (e) { return ''; } };
  let botCache = '';
  async function botName() { if (botCache) return botCache; try { botCache = (await (await fetch('/config.json')).json()).bot || ''; } catch (e) {} return botCache; }
  async function api(path, method, body) { try { return await apiX(path, method || 'GET', body) || { ok: false }; } catch (e) { return { ok: false, error: e.message || 'Internet bilan muammo' }; } }
  function openShare(link, text) { const u = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text); try { if (tg && tg.openTelegramLink) return tg.openTelegramLink(u); } catch (e) {} window.open(u, '_blank'); }

  /* ---------- ovoz (Web Audio, tashqi fayl yo'q) ---------- */
  let actx = null;
  const ac = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; } catch (e) { return null; } };
  function tone(f, d, v, type, f2) { const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime; o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v || .07, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d); }
  const sndSpin = () => tone(180, 1.1, .05, 'sawtooth', 70);
  const sndThud = () => { tone(90, .22, .18, 'sine', 40); setTimeout(() => tone(260, .12, .05, 'triangle'), 60); };
  const sndPick = () => { tone(660, .1, .06, 'triangle'); setTimeout(() => tone(880, .14, .06, 'triangle'), 100); };

  const D = { cats: new Set(E.ORDER), approved: [], angle: 0, item: null, type: null, busy: false };

  function ensureScreen() {
    if ($('screen-dare')) return; const home = $('screen-home'); if (!home) return;
    const s = document.createElement('section'); s.id = 'screen-dare'; s.className = 'screen'; s.innerHTML = '<div id="dareRoot"></div>';
    home.parentNode.appendChild(s); if (typeof NAV_OF === 'object') NAV_OF.dare = 'games';
  }
  function go() {
    ensureScreen(); try { show('dare'); } catch (e) {}
    const s = $('screen-dare'); if (s && !s.classList.contains('active')) { document.querySelectorAll('.screen.active').forEach(x => x.classList.remove('active')); s.classList.add('active'); }
  }
  const root = () => $('dareRoot');

  const BOTTLE_SVG = `<svg viewBox="0 0 46 176" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="dg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a12"/><stop offset=".5" stop-color="#ffe9ad"/><stop offset="1" stop-color="#8a5a12"/></linearGradient></defs>
    <path d="M18 4h10c1 0 2 1 2 2v26l8 14c2 3 3 7 3 11v104c0 7-6 13-13 13h-10c-7 0-13-6-13-13V57c0-4 1-8 3-11l8-14V6c0-1 1-2 2-2z" fill="url(#dg)" stroke="#5c3a0a" stroke-width="1.5"/>
    <rect x="16" y="2" width="14" height="6" rx="2" fill="#5c3a0a"/></svg>`;

  function renderHome() {
    go();
    root().innerHTML = `<div class="dr-wrap"><button class="dr-back" data-d="back">← O‘yinlar</button>
      <div class="dr-title">🍾 Jasorat yoki Haqiqat</div><div class="dr-sub">Shishani aylantiring — taqdir savolni tanlaydi</div>
      <div class="dr-table"><div class="dr-bottle" id="drBottle" style="transform:rotate(${D.angle}deg)">${BOTTLE_SVG}</div></div>
      <div class="dr-cats">${E.catList().map(c => `<button class="dr-chip ${D.cats.has(c.k) ? 'on' : ''}" data-d="cat" data-k="${c.k}">${c.e} ${esc(c.n)}</button>`).join('')}</div>
      <button class="dr-btn gold dr-spin" id="drSpinBtn" data-d="spin">🍾 Aylantirish</button>
      <div class="dr-row2"><button class="dr-btn ghost" data-d="suggest">💣 Sirli savol qo‘shish</button><button class="dr-btn ghost" data-d="invite">📤 Do‘stga chaqiruv</button></div>
      <div class="dr-foot">Guruhda birga o‘ynash uchun guruhga botni qo‘shib <b>/jasorat</b> deb yozing — har bajarilgan raund uchun +50 ⭐ beriladi.</div></div>`;
  }
  function renderChoose() {
    root().innerHTML = `<div class="dr-wrap"><button class="dr-back" data-d="home">← Ortga</button>
      <div class="dr-title">🍾 Shisha to‘xtadi!</div><div class="dr-sub">Tanlang:</div>
      <div class="dr-table"><div class="dr-bottle" style="transform:rotate(${D.angle}deg)">${BOTTLE_SVG}</div></div>
      <div class="dr-row2"><button class="dr-btn ghost" data-d="pick" data-t="truth">🤫 Haqiqat</button><button class="dr-btn rose" data-d="pick" data-t="dare">🔥 Jasorat</button></div></div>`;
  }
  function renderCard() {
    const it = D.item, head = D.type === 'truth' ? '🤫 Haqiqat' : '🔥 Jasorat';
    root().innerHTML = `<div class="dr-wrap"><button class="dr-back" data-d="home">← Ortga</button>
      <div class="dr-title">🍾 Jasorat yoki Haqiqat</div>
      <div class="dr-card"><div class="chip2">${esc(E.catName(it.cat))} · ${head}</div><h3>${head}</h3><p>${esc(it.q)}</p></div>
      <div class="dr-row2"><button class="dr-btn gold" data-d="done">✅ Bajardim</button><button class="dr-btn ghost" data-d="spinagain">🔄 Qayta aylantirish</button></div>
      <div class="dr-foot">Ilovada mukofot berilmaydi (faqat arxivga yoziladi) — guruhdagi <b>/jasorat</b> o‘yinida esa +50 ⭐ beriladi.</div></div>`;
  }
  function spin() {
    if (D.busy || !D.cats.size) { if (!D.cats.size) toast('Kamida 1 ta toifa tanlang', true); return; }
    D.busy = true; const b = $('drBottle'), btn = $('drSpinBtn'); if (btn) btn.disabled = true;
    hap('medium'); sndSpin();
    D.angle += 1080 + Math.floor(Math.random() * 720) + Math.floor(Math.random() * 360);
    if (b) b.style.transform = 'rotate(' + D.angle + 'deg)';
    setTimeout(() => { D.busy = false; sndThud(); hapN('success'); renderChoose(); }, 3250);
  }
  async function pickType(type) {
    D.type = type; hap('light'); const r = await api('/api/dare/pick', 'POST', { type, cats: [...D.cats] });
    if (!r.ok) { toast(r.error || 'Savol topilmadi', true); return renderHome(); }
    D.item = r.item; sndPick(); renderCard();
  }
  async function markDone() {
    hapN('success'); await api('/api/dare/log', 'POST', { type: D.type, cat: D.item.cat, q: D.item.q }).catch(() => {});
    toast('✅ Arxivingizga yozildi!'); renderHome();
  }
  function toggleCat(k) { if (D.cats.has(k)) { if (D.cats.size > 1) D.cats.delete(k); } else D.cats.add(k); renderHome(); }

  /* ---------- sirli savol qo'shish modali ---------- */
  function suggestModal() {
    let cat = 'sirlar', type = 'truth';
    const m = document.createElement('div'); m.className = 'dr-modal';
    const draw = () => {
      m.innerHTML = `<div class="dr-sheet"><h3>💣 Sirli savol qo‘shish</h3><div class="dr-sub">Taklifingiz avval ko‘rib chiqiladi, so‘ng o‘yinga qo‘shiladi</div>
        <div class="dr-seg">${E.catList().map(c => `<button data-k="${c.k}" class="${cat === c.k ? 'on' : ''}">${c.e} ${esc(c.n).split(' ')[0]}</button>`).join('')}</div>
        <div class="dr-seg"><button data-tp="truth" class="${type === 'truth' ? 'on' : ''}">🤫 Haqiqat</button><button data-tp="dare" class="${type === 'dare' ? 'on' : ''}">🔥 Jasorat</button></div>
        <textarea id="drSugTxt" maxlength="220" placeholder="Savolingiz yoki shartingizni yozing… (kamida 6 ta harf)"></textarea>
        <button class="dr-btn gold" data-d="sugsend">📤 Yuborish</button><button class="dr-btn ghost" data-d="close">Yopish</button></div>`;
    };
    draw();
    m.addEventListener('click', async e => {
      if (e.target === m) return m.remove();
      const cb = e.target.closest('[data-k]'); if (cb) { cat = cb.dataset.k; return draw(); }
      const tb = e.target.closest('[data-tp]'); if (tb) { type = tb.dataset.tp; return draw(); }
      const b = e.target.closest('[data-d]'); if (!b) return;
      if (b.dataset.d === 'close') return m.remove();
      if (b.dataset.d === 'sugsend') {
        const ta = $('drSugTxt'), text = (ta.value || '').trim();
        if (text.length < 6) return toast('Matn juda qisqa', true);
        b.disabled = true; const r = await api('/api/dare/suggest', 'POST', { cat, type, text }); b.disabled = false;
        if (!r.ok) return toast(r.error || 'Yuborilmadi', true);
        hapN('success'); toast('✅ Yuborildi! Tez orada ko‘rib chiqiladi.'); m.remove();
      }
    });
    document.body.appendChild(m);
  }
  async function invite() { const b = await botName(); if (!b) return toast('Bot topilmadi', true); hap('light'); openShare(`https://t.me/${b}?start=dare_${myId()}`, '🍾 Jasorat yoki Haqiqat o‘ynaymizmi? Kirib ko‘r, qaltis savollar kutmoqda 😈👇'); }

  /* ---------- hodisalar ---------- */
  document.addEventListener('click', e => {
    const gb = e.target.closest && e.target.closest('#gameDare'); if (gb) return renderHome();
    const b = e.target.closest && e.target.closest('[data-d]'); if (!b || !(root() && root().contains(b))) return;
    const k = b.dataset.d;
    if (k === 'back') { try { show('games'); } catch (x) {} return; }
    if (k === 'home') return renderHome();
    if (k === 'cat') return toggleCat(b.dataset.k);
    if (k === 'spin' || k === 'spinagain') return spin();
    if (k === 'pick') return pickType(b.dataset.t);
    if (k === 'done') return markDone();
    if (k === 'suggest') return suggestModal();
    if (k === 'invite') return invite();
  });
  window.openDare = renderHome;

  try {
    const q = new URLSearchParams(location.search);
    if (q.get('tab') === 'dare') { let n = 0; const iv = setInterval(() => { if (document.querySelector('#screen-home.active') || ++n > 40) { clearInterval(iv); if (n <= 40) renderHome(); } }, 400); }
  } catch (e) {}
})();
