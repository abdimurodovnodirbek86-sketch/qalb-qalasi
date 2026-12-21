/* ===== 🍿 QALB KINOTEATRI — klient moduli (app.js, archive.js, adapt.js dan KEYIN yuklanadi) =====
   Ishlatadi: tg, me, meData, apiX, toast, esc, $, show, NAV_OF, menuView, setStarsUI */
(function () {
  'use strict';
  const C = { list: null, view: 'home', slug: '', cur: null, key: '', since: 0, timer: null, rid: '', st: null, skew: 0, applying: 0, bot: '', lastSent: 0, own: new Set(), modal: null };
  const root = () => document.getElementById('cinemaRoot');
  async function api(path, method, body) { try { return await apiX(path, method || 'GET', body) || { ok: false }; } catch (e) { return { ok: false, error: e.message || 'Internet bilan muammo' }; } }
  const hap = t => { try { tg.HapticFeedback.impactOccurred(t || 'light'); } catch (e) {} };
  async function botName() { if (C.bot) return C.bot; try { C.bot = (await (await fetch('/config.json')).json()).bot || ''; } catch (e) {} return C.bot; }
  const fmtViews = n => (n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'K' : String(n || 0));
  const shareUrl = (link, text) => 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text);
  function openShare(link, text) { const u = shareUrl(link, text); try { if (tg && tg.openTelegramLink) return tg.openTelegramLink(u); } catch (e) {} window.open(u, '_blank'); }

  /* ---------- ekran, tungi mavzu va menyu ---------- */
  function ensureScreen() {
    if (document.getElementById('screen-cinema')) return;
    const home = document.getElementById('screen-home'); if (!home) return;
    const s = document.createElement('section'); s.id = 'screen-cinema'; s.className = 'screen'; s.innerHTML = '<div id="cinemaRoot" class="ck-wrap"></div>';
    home.parentNode.appendChild(s); if (typeof NAV_OF === 'object') NAV_OF.cinema = 'cinema';
  }
  const _show = show;
  show = function (n) {
    const was = document.body.classList.contains('cinema-on'); document.body.classList.toggle('cinema-on', n === 'cinema');
    if (was && n !== 'cinema') stopHall();
    const r = _show(n); if (n === 'menu') mkMenu();
    const nb = document.getElementById('navCinema');
    if (nb) { if (n === 'cinema') { document.querySelectorAll('#nav button.on').forEach(x => x.classList.remove('on')); nb.classList.add('on'); } else nb.classList.remove('on'); }
    return r;
  };
  function mkMenu() {            // Menyudagi takroriy tugmalarni (masalan 2-chi "Qalb Pasporti") olib tashlaydi
    const g = document.querySelector('#screen-menu .menu-grid'); if (!g) return;
    const seen = new Set();
    [...g.children].forEach(b => { const t = (b.textContent || '').replace(/\s+/g, ' ').trim(); if (!t) return; if (seen.has(t)) b.remove(); else seen.add(t); });
  }
  const navC = document.getElementById('navCinema'); if (navC) navC.addEventListener('click', () => openCinema());
  setTimeout(mkMenu, 600);

  /* ===================== bosh sahifa: seriallar ===================== */
  async function openCinema(opts) {
    ensureScreen(); show('cinema'); C.view = 'home'; stopHall(); root().innerHTML = '<div class="ck-spin"></div>';
    const r = await api('/api/cinema/list'); if (!r.ok) { root().innerHTML = '<div class="ck-empty">Kinoteatr yuklanmadi 😔<br><br><button class="ck-btn" data-k="retry">Qayta urinish</button></div>'; return; }
    C.list = r; renderHome();
    if (opts && opts.room) return joinRoom(opts.room);
    if (opts && opts.m) return playMovie(opts.m);
  }
  function renderHome() {
    C.view = 'home'; const L = C.list;
    root().innerHTML = `<div class="ck-lights"></div>
      <div class="ck-head"><div><h2 class="ck-title">🍿 Qalb Kinoteatri</h2><div class="ck-sub">Vertikal seriallar katalogi</div></div><div class="ck-chip">⭐ ${L.stars}</div></div>
      ${L.series.length ? `<div class="ck-grid">${L.series.map(s => `<div class="ck-card lux" data-k="series" data-s="${esc(s.slug)}">
        <img loading="lazy" src="${esc(s.cover)}" alt="" onerror="this.style.display='none'">
        <div class="ck-shade"></div><div class="ck-views">👁 ${fmtViews(s.views)}</div>${s.eps.some(e => e.locked) ? '<div class="ck-lock">🔒</div>' : ''}
        <div class="ck-cap"><b>${esc(s.title)}</b><span>Jami: ${s.eps.length} qism</span></div></div>`).join('')}</div>` : '<div class="ck-empty">Tez orada yangi seriallar qo‘shiladi 🎬</div>'}
      <div class="ck-note">1-qism hammaga bepul. Keyingi qismlar: ${L.cost} ⭐ yoki 1 ta do‘st taklif qilish.</div>`;
  }
  function renderSeries(slug) {
    const s = C.list.series.find(x => x.slug === slug); if (!s) return renderHome(); C.view = 'series'; C.slug = slug;
    const fm = e => e.dur ? Math.floor(e.dur / 60) + ':' + String(e.dur % 60).padStart(2, '0') : '';
    root().innerHTML = `<div class="ck-lights"></div><button class="ck-back" data-k="home">← Seriallar katalogi</button>
      <div class="ck-hero"><div class="ck-card small lux"><img src="${esc(s.cover)}" alt="" onerror="this.style.display='none'"><div class="ck-shade"></div></div>
        <div class="ck-hinfo"><h2 class="ck-title" style="font-size:22px">${esc(s.title)}</h2><div class="ck-sub">Jami: ${s.eps.length} qism · 👁 ${fmtViews(s.views)}</div>${s.desc ? `<p class="ck-desc">${esc(s.desc)}</p>` : ''}
          <button class="ck-btn party ck-mini" data-k="share" data-m="${esc(s.eps[0].id)}" data-t="${esc(s.title)}">📤 Do‘stga ulashish</button></div></div>
      <div class="ck-eptitle">Qismlar</div>
      <div class="ck-eps">${s.eps.map(e => `<button class="ck-ep${e.locked ? ' lk' : ''}" data-k="play" data-m="${esc(e.id)}"><b>${e.ep}-qism</b><span>${e.locked ? '🔒' : '▶️'} ${fm(e)}</span></button>`).join('')}</div>`;
  }

  /* ===================== viral qulf ===================== */
  function closeModal() { if (C.modal) { C.modal.remove(); C.modal = null; } }
  function lockModal(info, mid) {
    closeModal(); const m = document.createElement('div'); m.className = 'ck-modal'; C.modal = m;
    m.innerHTML = `<div class="ck-sheet"><h3>🔒 ${esc(info.title || 'Serial')} · ${info.ep}-qism</h3><p>1-qism hammaga bepul. Davomini ko‘rish uchun bittasini tanlang:</p>
      <button class="ck-btn gold" data-k="unlock">⭐ ${info.cost} Oltin Yulduz bilan ochish<small>Sizda: ${C.list ? C.list.stars : '?'} ⭐ · butun serial ochiladi</small></button>
      <button class="ck-btn" data-k="invite">👥 1 ta do‘st taklif qilish<small>Do‘stingiz kirishi bilan BARCHA seriallar ochiladi</small></button>
      <button class="ck-btn ghost" data-k="recheck">✅ Do‘stim qo‘shildi, tekshirish</button><button class="ck-btn ghost" data-k="close">Yopish</button></div>`;
    m.addEventListener('click', async e => {
      if (e.target === m) return closeModal();
      const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k;
      if (k === 'close') return closeModal();
      if (k === 'unlock') { b.disabled = true; const r = await api('/api/cinema/unlock', 'POST', { m: mid }); b.disabled = false; if (!r.ok) return toast(r.error || 'Ochilmadi', true); try { meData.stars = r.stars; setStarsUI(); } catch (x) {} if (C.list) C.list.stars = r.stars; closeModal(); toast('🔓 Serial ochildi!'); hap('medium'); const l = await api('/api/cinema/list'); if (l.ok) C.list = l; return playMovie(mid); }
      if (k === 'invite') { const bot = await botName(); openShare(`https://t.me/${bot}?start=ref_${me.id}`, 'Qalb Archasida seriallar ko‘ramiz! 🍿 Kir, birga ko‘ramiz:'); return; }
      if (k === 'recheck') { const l = await api('/api/cinema/list'); if (l.ok) C.list = l; closeModal(); return playMovie(mid); }
    });
    document.body.appendChild(m);
  }

  /* ===================== kino zali ===================== */
  async function playMovie(mid, roomInfo) {
    const info = roomInfo || await api('/api/cinema/play', 'POST', { m: mid });
    if (info.locked) return lockModal(info, mid);
    if (!info.ok) return toast(info.error || 'Kino ochilmadi', true);
    openHall(info);
  }
  function openHall(info) {
    stopHall(); C.view = 'hall'; C.cur = info; C.since = 0; C.own = new Set(); C.st = null; if (!info.rid) C.rid = '';
    C.key = C.rid ? 'r_' + C.rid : 'm_' + info.mid;
    const vid = info.mode === 'stream'
      ? `<video id="ckVideo" playsinline webkit-playsinline controls preload="metadata" poster="${esc(info.poster)}" src="${esc(info.url)}"></video>`
      : `<div class="ck-big"><img src="${esc(info.poster)}" alt="" onerror="this.style.display='none'"><button class="ck-btn gold" data-k="sendbot">▶️ Botda ochish<small>Video 20 MB dan katta — bot chatiga yuboriladi</small></button></div>`;
    root().innerHTML = `<div class="ck-lights"></div><button class="ck-back" data-k="exit">← ${C.rid ? 'Chiqish' : 'Seriallar'}</button>
      <div class="ck-ttl"><b>${esc(info.title)} · ${info.ep}-qism</b><span id="ckOnline">👁 …</span></div>
      <div class="ck-player" id="ckPlayer">${vid}<div class="ck-float" id="ckFloat"></div><div class="ck-react">${['❤️', '😭', '😱', '🔥'].map(e => `<button data-k="react" data-e="${e}">${e}</button>`).join('')}</div><div class="ck-tap" id="ckTap" hidden><button class="ck-btn gold" data-k="tapplay">▶️ Qo‘shilish</button></div></div>
      <div class="ck-members" id="ckMembers" ${C.rid ? '' : 'hidden'}></div>
      <div class="ck-chat" id="ckChat"><div class="ck-chat-empty" id="ckChatEmpty">Jonli chat — birinchi bo‘lib yozing 💬</div></div>
      <div class="ck-send"><input id="ckInput" maxlength="200" placeholder="Fikringizni yozing…" autocomplete="off"><button class="ck-btn gold sm" data-k="send">➤</button></div>
      <button class="ck-btn party" data-k="party">👩‍❤️‍👨 ${C.rid ? 'Havolani qayta yuborish' : 'Birga ko‘rish (Taklif qilish)'}</button>
      ${info.next ? `<button class="ck-btn" data-k="next" data-m="${esc(info.next.id)}">Keyingi qism: ${info.next.ep}-qism ▶️</button>` : ''}`;
    const v = document.getElementById('ckVideo');
    if (v) {
      v.addEventListener('error', () => toast('Video yuklanmadi. Qayta urinib ko‘ring', true));
      ['play', 'pause'].forEach(ev => v.addEventListener(ev, () => sendCtrl(ev)));
      v.addEventListener('seeked', () => sendCtrl('seek'));
      v.addEventListener('ended', () => { const n = root().querySelector('[data-k=next]'); if (n) { n.classList.add('pulse'); } });
    }
    startLive(); if (C.rid) renderMembers([]);
  }
  function stopHall() {
    clearInterval(C.timer); C.timer = null; const v = document.getElementById('ckVideo'); if (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} }
    C.key = ''; closeModal();
  }

  /* ---------- jonli chat / reaksiyalar / sinxron (polling) ---------- */
  function startLive() {
    clearInterval(C.timer); const room = !!C.rid; let busy = false;
    const tick = async () => {
      if (busy || !C.key || document.hidden) return; busy = true;
      try {
        const r = room ? await api(`/api/watch/state?r=${C.rid}&since=${C.since}`) : await api(`/api/cinema/live?k=${C.key}&since=${C.since}`);
        if (r.ok) { handleEv(r.ev || []); C.since = Math.max(C.since, r.last || 0); const o = document.getElementById('ckOnline'); if (o) o.textContent = room ? `👥 ${(r.members || []).filter(x => x.on).length} online` : `👁 ${r.online || 1} online`; if (room) { renderMembers(r.members || []); applyState(r); } }
      } finally { busy = false; }
    };
    tick(); C.timer = setInterval(tick, room ? 1400 : 2300);
  }
  function handleEv(evs) {
    evs.forEach(e => {
      if (C.own.has(e.id)) return;
      if (e.k === 'c') addChat(e.n, e.x, e.u === me.id); else if (e.k === 's') addChat('', e.x, false, true); else if (e.k === 'r' && e.u !== me.id) floatEmoji(e.x);
    });
  }
  function addChat(name, text, mine, sys) {
    const box = document.getElementById('ckChat'); if (!box) return; const em = document.getElementById('ckChatEmpty'); if (em) em.remove();
    const d = document.createElement('div'); d.className = 'ck-msg' + (mine ? ' me' : '') + (sys ? ' sys' : '');
    d.innerHTML = sys ? esc(text) : `<b>${esc(name)}</b> ${esc(text)}`; box.appendChild(d);
    while (box.children.length > 60) box.removeChild(box.firstChild); box.scrollTop = box.scrollHeight;
  }
  function floatEmoji(emo) {
    const f = document.getElementById('ckFloat'); if (!f) return; const s = document.createElement('span'); s.className = 'ck-fl'; s.textContent = emo;
    s.style.left = (8 + Math.random() * 70) + '%'; s.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px'); s.style.fontSize = (24 + Math.random() * 16) + 'px';
    f.appendChild(s); setTimeout(() => s.remove(), 2400);
  }
  function renderMembers(list) {
    const b = document.getElementById('ckMembers'); if (!b) return;
    b.hidden = !C.rid; b.innerHTML = `<span>👩‍❤️‍👨 Birga ko‘rish xonasi</span>` + (list.length ? list.map(m => `<i class="${m.on ? 'on' : ''}">${esc(m.n)}</i>`).join('') : '<i class="on">siz</i>');
  }
  async function sendChat() {
    const inp = document.getElementById('ckInput'); const text = (inp.value || '').trim(); if (!text) return;
    inp.value = ''; const r = await api('/api/cinema/chat', 'POST', { k: C.key, text });
    if (!r.ok) return toast(r.error || 'Yuborilmadi'); C.own.add(r.id); addChat(me.name.split(' ')[0], text, true);
  }
  async function sendReact(emo) {
    floatEmoji(emo); hap('light'); const r = await api('/api/cinema/react', 'POST', { k: C.key, e: emo }); if (r && r.id) C.own.add(r.id);
  }

  /* ---------- 👩‍❤️‍👨 Birga ko'rish: video holatini sinxronlash ---------- */
  function applyState(d) {
    const v = document.getElementById('ckVideo'); if (!v || !d.st) return;
    if (Date.now() < (C.userUntil || 0)) return;                       // foydalanuvchining o'z harakati yangi yetib bormagan bo'lsa, eski holat uni bosib ketmasin
    C.skew = d.now - Date.now(); const st = d.st, target = st.playing ? st.time + (Date.now() + C.skew - st.at) / 1000 : st.time, hold = () => { C.applying = Date.now() + 900; };
    try {
      if (Math.abs(v.currentTime - target) > 1.6) { hold(); v.currentTime = target; }
      if (st.playing && v.paused) { hold(); v.play().catch(() => { const t = document.getElementById('ckTap'); if (t) t.hidden = false; }); }
      if (!st.playing && !v.paused) { hold(); v.pause(); }
    } catch (e) {}
  }
  let ctrlT = null;
  function sendCtrl(ev) {
    if (!C.rid || Date.now() < C.applying) return; const v = document.getElementById('ckVideo'); if (!v) return;
    C.userUntil = Date.now() + 2200; clearTimeout(ctrlT); ctrlT = setTimeout(() => api('/api/watch/ctrl', 'POST', { r: C.rid, a: ev, time: v.currentTime }), 250);
  }
  async function party() {
    const info = C.cur; if (!info) return; const bot = await botName();
    if (!C.rid) {
      const r = await api('/api/watch/create', 'POST', { m: info.mid });
      if (r.locked) return lockModal({ title: info.title, ep: info.ep, cost: C.list ? C.list.cost : 30 }, info.mid);
      if (!r.ok) return toast(r.error || 'Xona ochilmadi', true);
      C.rid = r.rid; C.key = 'r_' + r.rid; C.since = 0; const b = root().querySelector('[data-k=party]'); if (b) b.textContent = '👩‍❤️‍👨 Havolani qayta yuborish'; startLive();
    }
    openShare(`https://t.me/${bot}?start=w_${C.rid}`, `Birga kino ko‘ramizmi? 🍿 «${info.title}» — ${info.ep}-qism. Kir:`);
  }
  async function joinRoom(rid) {
    ensureScreen(); show('cinema'); root().innerHTML = '<div class="ck-spin"></div>';
    const r = await api('/api/watch/join', 'POST', { r: rid }); if (!r.ok) { toast(r.error || 'Xonaga kirib bo‘lmadi', true); return openCinema(); }
    C.rid = r.rid; if (!C.list) { const l = await api('/api/cinema/list'); if (l.ok) C.list = l; } openHall(r); toast('👩‍❤️‍👨 Birga ko‘rish xonasiga qo‘shildingiz');
  }

  /* ---------- hodisalar ---------- */
  document.addEventListener('click', async e => {
    const r0 = root(); if (!r0 || !r0.contains(e.target)) return; const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k;
    if (k === 'retry') return openCinema();
    if (k === 'series') return renderSeries(b.dataset.s);
    if (k === 'home') return renderHome();
    if (k === 'play') return playMovie(b.dataset.m);
    if (k === 'next') return playMovie(b.dataset.m);
    if (k === 'exit') { stopHall(); C.rid = ''; return C.view === 'hall' && C.slug ? renderSeries(C.slug) : renderHome(); }
    if (k === 'send') return sendChat();
    if (k === 'react') return sendReact(b.dataset.e);
    if (k === 'party') return party();
    if (k === 'share') { const bot = await botName(); return openShare(`https://t.me/${bot}?start=k_${b.dataset.m}_${me.id}`, `💔 «${b.dataset.t}» — juda qiziq serial! Kir, birga ko‘ramiz 🍿`); }
    if (k === 'tapplay') { const v = document.getElementById('ckVideo'); if (v) v.play().catch(() => {}); document.getElementById('ckTap').hidden = true; return; }
    if (k === 'sendbot') { b.disabled = true; const r = await api('/api/cinema/sendbot', 'POST', { m: C.cur.mid }); b.disabled = false; return r.ok ? toast('📩 Video bot chatiga yuborildi. Telegram’ga o‘tib ko‘ring', true) : (r.locked ? lockModal({ title: C.cur.title, ep: C.cur.ep, cost: 30 }, C.cur.mid) : toast(r.error || 'Yuborilmadi', true)); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'ckInput') { e.preventDefault(); sendChat(); } });
  window.openCinema = openCinema;

  /* ---------- ?tab=cinema&m=...&room=... (bildirishnoma / taklif havolasi) ---------- */
  mkMenu();
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('tab') === 'cinema') { let n = 0; const iv = setInterval(() => { if (document.querySelector('#screen-home.active') || ++n > 40) { clearInterval(iv); if (n <= 40) openCinema({ m: q.get('m') || '', room: q.get('room') || '' }); } }, 400); }
  } catch (e) {}
})();
