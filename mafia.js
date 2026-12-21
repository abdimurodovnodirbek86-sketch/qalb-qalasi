/* ===== 🎭 QALB MAFIYASI — klient moduli (app.js, cinema.js dan keyin yuklanadi) =====
   Ishlatadi: tg, me, meData, apiX, toast, esc, show, NAV_OF, setStarsUI  va  window.MafiaEngine (mafia-engine.js) */
(function () {
  'use strict';
  const E = window.MafiaEngine; if (!E) return;
  const M = { view: 'home', code: '', st: null, since: 0, poll: null, tick: null, busy: false, sig: '', seen: new Set(), skew: 0, my: '', bot: '', fails: 0 };
  const root = () => document.getElementById('mafiaRoot');
  const $ = id => document.getElementById(id);
  async function api(path, method, body) { try { return (await apiX(path, method || 'GET', body)) || { ok: false }; } catch (e) { return { ok: false, error: e.message || 'Internet bilan muammo' }; } }
  const hap = t => { try { tg.HapticFeedback.impactOccurred(t || 'light'); } catch (e) {} };
  async function botName() { if (M.bot) return M.bot; try { M.bot = (await (await fetch('/config.json')).json()).bot || ''; } catch (e) {} return M.bot; }
  function openShare(link, text) {
    const u = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text);
    try { if (tg && tg.openTelegramLink) return tg.openTelegramLink(u); } catch (e) {} window.open(u, '_blank');
  }
  const ask = (msg, cb) => { try { if (tg && tg.showConfirm) return tg.showConfirm(msg, ok => ok && cb()); } catch (e) {} if (window.confirm(msg)) cb(); };
  const R = E.ROLES;
  const hue = s => { let h = 0; String(s).split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) % 360; }); return h; };
  const av = n => `<i class="mf-av" style="--h:${hue(n)}">${esc((String(n).trim()[0] || '?').toUpperCase())}</i>`;
  const ACT_Q = { kill: '🔫 Kimni yo‘q qilamiz?', kill2: '🔪 Bugun kimning navbati?', block: '💃 Kimni chalg‘itasiz?', check: '🕵️‍♂️ Kimning rolini tekshiramiz?', heal: '🩺 Kimni qutqaramiz?' };

  /* ---------- ekran ---------- */
  function ensureScreen() {
    if ($('screen-mafia')) return;
    const home = $('screen-home'); if (!home) return;
    const s = document.createElement('section'); s.id = 'screen-mafia'; s.className = 'screen'; s.innerHTML = '<div id="mafiaRoot"></div>';
    home.parentNode.appendChild(s);
  }
  function go() {
    ensureScreen(); if (typeof NAV_OF === 'object') NAV_OF.mafia = 'games';
    try { show('mafia'); } catch (e) {}
    const s = $('screen-mafia'); if (s && !s.classList.contains('active')) { document.querySelectorAll('.screen.active').forEach(x => x.classList.remove('active')); s.classList.add('active'); }
  }
  async function openMafia(opts) {
    go(); startTick();
    if (opts && opts.room) return joinRoom(opts.room);
    if (M.code && M.view === 'room') { M.sig = ''; return; }
    renderHome();
  }
  window.openMafia = openMafia;

  /* ---------- bosh sahifa ---------- */
  function renderHome(skipFetch) {
    M.view = 'home'; stopPoll();
    root().innerHTML = `<div class="mf-wrap night">
      <button class="mf-back" data-k="back">← O‘yinlar</button>
      <div class="mf-hero"><div class="mf-logo">🎭</div><h2 class="mf-title">MAFIYA</h2><div class="mf-sub">Shahar uxlaydi… Mafiya uyg‘onadi</div></div>
      ${M.my ? `<button class="mf-btn gold" data-k="resume">▶️ O‘yinga qaytish<small>Xona: ${esc(M.my)}</small></button>` : ''}
      <button class="mf-btn gold" data-k="create">🌐 Onlayn xona ochish<small>Do‘stlarga havola yuboring · 4–15 kishi</small></button>
      <div class="mf-join"><input id="mfCode" maxlength="6" placeholder="XONA KODI" autocomplete="off" autocapitalize="characters"><button class="mf-btn sm" data-k="join">Kirish</button></div>
      <button class="mf-btn" data-k="local">🎲 Davra rejimi<small>Bitta telefonda, yonma-yon o‘tirib</small></button>
      <button class="mf-btn ghost" data-k="rules">📖 Rollar va qoidalar</button>
      <div class="mf-note">🏆 G‘oliblarga <b>+100 ⭐</b> va <b>+50 reyting</b><br>Telegram guruhda <b>/mafia</b> yozing — bot stol ochadi.</div></div>`;
    if (!skipFetch) api('/api/mafia/my').then(r => { const c = (r.ok && r.code) || ''; if (c !== M.my && M.view === 'home') { M.my = c; renderHome(true); } });
  }
  function showRules() {
    closeModal(); const m = document.createElement('div'); m.className = 'mf-modal'; M.modal = m;
    m.innerHTML = `<div class="mf-sheet"><h3>📖 Rollar va qoidalar</h3><div class="mf-rules">${E.ORDER.map(k => `<div class="mf-rule"><b>${R[k].e} ${R[k].n}</b><span>${R[k].d}</span></div>`).join('')}
      <div class="mf-rule"><b>🌙 Kecha (25 s)</b><span>Maxsus rollar nishonini tanlaydi, mafiya yashirin chatda kelishadi.</span></div>
      <div class="mf-rule"><b>☀️ Kunduz (45 s)</b><span>Tun voqealari e’lon qilinadi. Bahslashing va ovoz bering — eng ko‘p ovoz olgan o‘yindan chiqadi.</span></div>
      <div class="mf-rule"><b>🏆 G‘alaba</b><span>Tinch aholi — barcha mafiya va maniak topilsa. Mafiya — ular tinch aholiga teng yoki ko‘p bo‘lsa. Maniak — oxirgi qolsa.</span></div></div>
      <button class="mf-btn gold" data-k="closeM">Tushunarli</button></div>`;
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-k="closeM"]')) closeModal(); });
    document.body.appendChild(m);
  }
  function closeModal() { if (M.modal) { M.modal.remove(); M.modal = null; } }

  /* ---------- onlayn xona ---------- */
  async function createRoom() { const r = await api('/api/mafia/create', 'POST'); if (!r.ok) return toast(r.error || 'Xona ochilmadi', true); hap('medium'); enterRoom(r.code); }
  async function joinRoom(code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length < 4) return toast('Xona kodini kiriting', true);
    const r = await api('/api/mafia/join', 'POST', { code });
    if (!r.ok) { if (r.code) { toast(r.error + ' — qaytamiz'); return enterRoom(r.code); } toast(r.error || 'Xonaga kirib bo‘lmadi', true); return M.view === 'room' ? 0 : renderHome(); }
    hap('medium'); enterRoom(r.code);
  }
  function enterRoom(code) {
    stopPoll(); M.view = 'room'; M.code = code; M.my = code; M.since = 0; M.seen = new Set(); M.sig = ''; M.st = null; M.fails = 0;
    root().innerHTML = `<div class="mf-wrap night" id="mfWrap">
      <div class="mf-top"><button class="mf-x" data-k="leave">✕</button><div class="mf-phase" id="mfPhase">🎭 Xona ${esc(code)}</div><div class="mf-clock" id="mfClock"></div></div>
      <div class="mf-bar"><i id="mfBar"></i></div>
      <div id="mfStage"><div class="mf-note">Yuklanmoqda…</div></div>
      <div class="mf-chat" id="mfChat"></div>
      <div class="mf-send"><input id="mfInput" maxlength="160" placeholder="Xabar yozing…" autocomplete="off"><button class="mf-btn gold sm" data-k="send">➤</button></div></div>`;
    pollOnce(); M.poll = setInterval(pollOnce, 1200); startTick();
  }
  function stopPoll() { if (M.poll) { clearInterval(M.poll); M.poll = null; } }
  function leaveToHome() { stopPoll(); M.code = ''; M.my = ''; M.st = null; renderHome(); }
  async function pollOnce() {
    if (M.busy || !M.code) return; const sc = $('screen-mafia'); if (!sc || !sc.classList.contains('active')) return;
    M.busy = true;
    try {
      const r = await api(`/api/mafia/state?code=${encodeURIComponent(M.code)}&since=${M.since}`);
      if (!r.ok) { if (r.gone) { toast(r.error || 'Xona yopildi'); leaveToHome(); } else if (++M.fails > 8) toast('Aloqa uzildi…', true); return; }
      M.fails = 0; M.skew = r.now - Date.now(); M.st = r; M.since = Math.max(M.since, r.last || 0); addEvents(r.ev || []); renderState();
    } finally { M.busy = false; }
  }
  const phaseTitle = s => ({ lobby: `🎭 Xona ${s.code}`, reveal: '🃏 Rollar taqsimlandi', night: `🌙 ${s.round}-kecha`, day: `☀️ ${s.round}-kun`, over: '🏁 O‘yin tugadi' }[s.phase] || '🎭');
  function renderState() {
    const s = M.st, w = $('mfWrap'); if (!s || !w) return;
    w.className = 'mf-wrap ' + (s.phase === 'day' ? 'day' : s.phase === 'over' ? 'over' : 'night');
    $('mfPhase').textContent = phaseTitle(s);
    const me = s.me || {};
    const sig = JSON.stringify([s.phase, s.round, s.host, s.winner, s.players.map(p => [p.id, p.alive, p.role, p.left]), me.chosen, me.alive, s.votes, s.picks, (s.notes || []).length, me.reward]);
    if (sig !== M.sig) { M.sig = sig; $('mfStage').innerHTML = stageHtml(s); if (me.reward && me.reward.total) { try { meData.stars = me.reward.total; setStarsUI(); } catch (e) {} } }
    const inp = $('mfInput'); if (inp) { inp.disabled = !me.chatCh; inp.placeholder = !me.chatCh ? '🌙 Kechasi yozib bo‘lmaydi' : me.chatCh === 'mafia' ? '🔫 Mafiya yashirin chati…' : me.chatCh === 'dead' ? '👻 Ruhlar chati…' : 'Xabar yozing…'; }
  }
  const pname = (s, id) => { const p = s.players.find(x => x.id === id); return p ? p.n : '?'; };
  function roleBar(s) {
    const me = s.me; if (!me || !me.role) return ''; const d = R[me.role];
    const mates = E.isMafia(me.role) ? s.players.filter(p => p.id !== me.id && p.role && E.isMafia(p.role)) : [];
    return `<div class="mf-role"><div class="mf-role-e">${d.e}</div><div><b>${d.n}</b><span>${d.d}</span>${mates.length ? `<em>🤝 Jamoa: ${mates.map(p => esc(p.n) + ' ' + R[p.role].e).join(', ')}</em>` : ''}</div></div>`;
  }
  function notesHtml(s) { const n = (s.notes || []).slice(-3); return n.length ? `<div class="mf-notes">${n.map(x => `<div>${esc(x.x)}</div>`).join('')}</div>` : ''; }
  function pcard(p, extra, attrs) {
    return `<div class="mf-p ${p.alive ? '' : 'dead'} ${p.left ? 'left' : ''}" ${attrs || ''}>${av(p.n)}<b>${esc(p.n)}${p.host ? '' : ''}</b>${p.role ? `<small>${R[p.role].e} ${R[p.role].n}</small>` : (p.alive ? '' : '<small>☠️</small>')}${extra || ''}</div>`;
  }
  function stageHtml(s) {
    const me = s.me || {}, meId = me.id;
    if (s.phase === 'lobby') {
      const isHost = s.host === meId, n = s.players.length;
      return `<div class="mf-code">${esc(s.code)}</div><div class="mf-sub c">Xona kodi — do‘stlarga yuboring</div>
        <div class="mf-plist">${s.players.map(p => `<div class="mf-chip">${av(p.n)}${esc(p.n)}${p.id === s.host ? ' 👑' : ''}</div>`).join('')}</div>
        <button class="mf-btn party" data-k="invite">📤 Do‘stlarni chaqirish</button>
        ${isHost ? `<button class="mf-btn gold" data-k="start" ${n < s.min ? 'disabled' : ''}>▶️ O‘yinni boshlash (${n}/${s.max})${n < s.min ? `<small>Kamida ${s.min} kishi kerak</small>` : ''}</button>` : '<div class="mf-note">Boshlovchi 👑 o‘yinni boshlashini kuting…</div>'}`;
    }
    if (s.phase === 'reveal') {
      const d = me.role ? R[me.role] : null;
      return `<div class="mf-sub c">${esc(s.summary || '')}</div>${d ? `<div class="mf-flip" data-k="flip"><div class="mf-flip-in"><div class="mf-face front"><div class="big">🎭</div><b>Rolingizni ko‘rish uchun bosing</b></div><div class="mf-face back"><div class="big">${d.e}</div><b>${d.n}</b><p>${d.d}</p></div></div></div>` : ''}${roleBar(s).replace('mf-role', 'mf-role slim')}<div class="mf-note">Birinchi tun tez orada tushadi 🌙</div>`;
    }
    if (s.phase === 'over') {
      const t = E.TEAMS[s.winner] || { e: '🏁', n: '' }, rw = me.reward;
      return `<div class="mf-win"><div class="big">${t.e}</div><h3>${esc(t.n)} g‘alaba qozondi!</h3>
        ${rw && rw.stars ? `<div class="mf-reward">🎁 +${rw.stars} ⭐ Oltin Yulduz · +${rw.rating} reyting</div>` : (rw && rw.capped ? '<div class="mf-note">Bugungi mukofot limiti to‘ldi (kuniga 5 o‘yin)</div>' : '')}</div>
        <div class="mf-grid">${s.players.map(p => pcard(p)).join('')}</div>
        <button class="mf-btn gold" data-k="leave2">🏠 Chiqish</button>`;
    }
    const alive = !!me.alive, notes = notesHtml(s);
    if (s.phase === 'night') {
      let body;
      if (!alive) body = '<div class="mf-ghost">👻 Siz o‘yindan chiqdingiz — tomosha qilyapsiz. Barcha rollar sizga ochiq.</div>';
      else if (me.act) {
        const picks = s.picks && Object.keys(s.picks).length ? `<div class="mf-picks">${Object.keys(s.picks).map(k => `<span>${esc(pname(s, k))} → <b>${esc(pname(s, s.picks[k]))}</b></span>`).join('')}</div>` : '';
        body = `<div class="mf-q">${ACT_Q[me.act]}</div><div class="mf-targets">${s.players.filter(p => me.targets.indexOf(p.id) >= 0).map(p => `<button class="mf-tgt ${me.chosen === p.id ? 'on' : ''}" data-k="act" data-id="${esc(p.id)}">${av(p.n)}<b>${esc(p.n)}</b>${p.id === meId ? '<small>(o‘zim)</small>' : ''}${me.chosen === p.id ? '<em>✔</em>' : ''}</button>`).join('')}</div>${picks}
          <div class="mf-hint">${me.chosen ? '✅ Tanlov qabul qilindi — vaqt tugaguncha o‘zgartirsangiz bo‘ladi' : 'Vaqt tugaguncha tanlang'}</div>`;
      } else body = '<div class="mf-ghost">😴 Siz uxlayapsiz… Tong otishini kuting. Bu orada shubhalarni o‘ylab qo‘ying 🤔</div>';
      return roleBar(s) + notes + body + `<div class="mf-grid sm">${s.players.map(p => pcard(p)).join('')}</div>`;
    }
    /* kunduz */
    const votes = s.votes || {}, cnt = {}; Object.keys(votes).forEach(v => { const t = votes[v]; if (t !== 'skip') cnt[t] = (cnt[t] || 0) + 1; });
    const skipN = Object.keys(votes).filter(v => votes[v] === 'skip').length, mine = votes[meId];
    return roleBar(s) + notes + `<div class="mf-q">🗳 Kim mafiya? Ovoz bering</div><div class="mf-vgrid">${s.players.map(p => {
      const can = alive && p.alive && p.id !== meId;
      return `<button class="mf-v ${p.alive ? '' : 'dead'} ${mine === p.id ? 'on' : ''}" ${can ? `data-k="vote" data-id="${esc(p.id)}"` : 'disabled'}>${av(p.n)}<b>${esc(p.n)}</b>${p.role ? `<small>${R[p.role].e} ${R[p.role].n}</small>` : (p.alive ? '' : '<small>☠️</small>')}${cnt[p.id] ? `<em>${cnt[p.id]}</em>` : ''}</button>`; }).join('')}</div>
      ${alive ? `<button class="mf-btn ghost ${mine === 'skip' ? 'on' : ''}" data-k="vote" data-id="skip">⏭ Hech kimga${skipN ? ` (${skipN})` : ''}</button>` : '<div class="mf-ghost">👻 Siz ovoz bera olmaysiz</div>'}`;
  }

  /* ---------- chat va voqealar ---------- */
  function addEvents(evs) {
    const box = $('mfChat'); if (!box) return; let any = false;
    evs.forEach(e => {
      if (M.seen.has(e.id)) return; M.seen.add(e.id); any = true;
      const d = document.createElement('div');
      if (e.ch === 'story') { d.className = 'mf-msg story'; d.textContent = e.x; if (M.st && (M.st.phase === 'day' || M.st.phase === 'night')) hap('light'); }
      else { d.className = 'mf-msg ' + e.ch; d.innerHTML = `<b>${e.ch === 'mafia' ? '🔫 ' : e.ch === 'dead' ? '👻 ' : ''}${esc(e.n)}:</b> ${esc(e.x)}`; }
      box.appendChild(d);
    });
    if (any) { while (box.children.length > 80) box.removeChild(box.firstChild); box.scrollTop = box.scrollHeight; }
  }
  async function sendChat() {
    const inp = $('mfInput'); if (!inp || inp.disabled) return; const text = inp.value.trim(); if (!text) return; inp.value = '';
    const r = await api('/api/mafia/chat', 'POST', { code: M.code, text }); if (!r.ok && r.error) toast(r.error, true); else pollOnce();
  }

  /* ---------- soat ---------- */
  function startTick() {
    if (M.tick) return;
    M.tick = setInterval(() => {
      const sc = $('screen-mafia'); if (!sc || !sc.classList.contains('active')) return;
      if (M.view === 'room' && M.st && $('mfClock')) {
        const left = M.st.endsAt ? Math.max(0, (M.st.endsAt - (Date.now() + M.skew)) / 1000) : 0;
        $('mfClock').textContent = M.st.endsAt ? Math.ceil(left) + ' s' : '';
        const b = $('mfBar'); if (b) b.style.width = (M.st.endsAt && M.st.dur ? Math.min(100, left * 1000 / M.st.dur * 100) : 0) + '%';
      }
      if (M.view === 'local' && L.stage === 'day' && $('lcClock')) {
        const left = Math.max(0, Math.ceil((L.dayEnd - Date.now()) / 1000)); $('lcClock').textContent = left + ' s';
        const b = $('lcBar'); if (b) b.style.width = Math.min(100, (L.dayEnd - Date.now()) / 450) + '%';
      }
    }, 250);
  }

  /* =====================================================================
     🎲 DAVRA REJIMI — bitta telefonda
     ===================================================================== */
  const L = { names: [], players: [], i: 0, stage: 'setup', q: [], qi: 0, acts: {}, round: 0, story: [], winner: null, pick: '', info: '', dayEnd: 0, verdict: '' };
  const lw = (cls, inner) => { root().innerHTML = `<div class="mf-wrap ${cls || 'night'}">${inner}</div>`; };
  const lp = id => L.players.find(p => p.id === id);
  const snap = () => L.players.map(p => ({ id: p.id, name: p.n, role: p.role, alive: p.alive, selfHealed: p.selfHealed }));
  function localStart() { M.view = 'local'; stopPoll(); startTick(); L.stage = 'setup'; renderLocal(); }
  function renderLocal() {
    const st = L.stage, cur = L.players[L.i];
    if (st === 'setup') {
      const n = L.names.length;
      return lw('night', `<button class="mf-back" data-k="lhome">← Orqaga</button><h2 class="mf-title sm">🎲 Davra rejimi</h2><div class="mf-sub c">O‘yinchilar ismini kiriting (4–15 kishi). Telefon qo‘lma-qo‘l o‘tadi.</div>
        <div class="mf-join"><input id="lcName" maxlength="14" placeholder="Ism" autocomplete="off"><button class="mf-btn sm" data-k="ladd">＋</button></div>
        <div class="mf-plist">${L.names.map((x, i) => `<div class="mf-chip">${av(x)}${esc(x)}<button class="mf-del" data-k="ldel" data-i="${i}">✕</button></div>`).join('') || '<div class="mf-note">Hali hech kim yo‘q</div>'}</div>
        <button class="mf-btn gold" data-k="ldeal" ${n < 4 ? 'disabled' : ''}>🃏 Rollarni tarqatish (${n}/15)${n < 4 ? '<small>Kamida 4 kishi</small>' : `<small>${esc(E.summary(n))}</small>`}</button>
        <div class="mf-note">Davra rejimida mukofot berilmaydi — u faqat o‘yin zavqi uchun 🙂</div>`);
    }
    if (st === 'pass') return lw('night', `<div class="mf-pass"><div class="big">📱</div><h3>Telefonni ${esc(cur.n)}ga bering</h3><p>Boshqalar qaramasin! Faqat <b>${esc(cur.n)}</b> rolini ko‘radi.</p><button class="mf-btn gold" data-k="lsee">Men ${esc(cur.n)}man — ko‘rish</button></div>`);
    if (st === 'card') { const d = R[cur.role];
      return lw('night', `<div class="mf-sub c">${esc(cur.n)}, rolingiz:</div><div class="mf-flip on" data-k="lflip"><div class="mf-flip-in"><div class="mf-face front"><div class="big">🎭</div><b>Bosib aylantiring</b></div><div class="mf-face back"><div class="big">${d.e}</div><b>${d.n}</b><p>${d.d}</p>${E.isMafia(cur.role) ? `<p class="mates">🤝 ${esc(L.players.filter(p => p.id !== cur.id && E.isMafia(p.role)).map(p => p.n + ' ' + R[p.role].e).join(', ') || 'Yolg‘iz Donsiz')}</p>` : ''}</div></div></div>
        <button class="mf-btn gold" data-k="lhide">${L.i + 1 < L.players.length ? '🙈 Yashirish va keyingisiga' : '🙈 Yashirish'}</button>`); }
    if (st === 'ready') return lw('night', `<div class="mf-pass"><div class="big">🎭</div><h3>Hamma rolini oldi!</h3><p>${esc(E.summary(L.players.length))}</p><button class="mf-btn gold" data-k="lnight">🌙 Birinchi tunni boshlash</button></div>`);
    if (st === 'ncall') { const g = L.q[L.qi], d = g === 'mafia' ? { e: '🔫', n: 'Mafiya va Don' } : R[g];
      return lw('night', `<div class="mf-pass"><div class="big">🌙</div><h3>Shahar uxlaydi…</h3><p>Hamma ko‘zini yumsin.<br><b>${d.e} ${d.n}</b> uyg‘onsin va telefonni olsin.</p><button class="mf-btn gold" data-k="lready">Men tayyorman</button></div>`); }
    if (st === 'npick') { const g = L.q[L.qi], h = holderOf(g), tg2 = localTargets(g, h);
      return lw('night', `<div class="mf-q">${ACT_Q[g === 'mafia' ? 'kill' : R[g].act]}</div><div class="mf-targets">${tg2.map(p => `<button class="mf-tgt ${L.pick === p.id ? 'on' : ''}" data-k="lpick" data-id="${p.id}">${av(p.n)}<b>${esc(p.n)}</b>${L.pick === p.id ? '<em>✔</em>' : ''}</button>`).join('')}</div>
        <button class="mf-btn gold" data-k="lconfirm" ${L.pick ? '' : 'disabled'}>Tasdiqlash</button>`); }
    if (st === 'nres') return lw('night', `<div class="mf-pass"><div class="big">🔎</div><h3>Natija</h3><p class="mf-res">${esc(L.info)}</p><button class="mf-btn gold" data-k="lsleep">Yopish</button></div>`);
    if (st === 'nsleep') return lw('night', `<div class="mf-pass"><div class="big">😴</div><h3>Ekranni yopildi</h3><p>Telefonni stol o‘rtasiga qo‘ying yoki keyingi uyg‘onuvchiga bering.</p><button class="mf-btn gold" data-k="lnext">${L.qi + 1 < L.q.length ? 'Keyingi rol uyg‘onsin' : '☀️ Tong otsin'}</button></div>`);
    if (st === 'morning') return lw('day', `<div class="mf-pass"><div class="big">☀️</div><h3>${L.round}-tong otdi</h3><div class="mf-story">${L.story.map(l => `<p>${esc(l)}</p>`).join('')}</div>
      <button class="mf-btn gold" data-k="lafter">${L.winner ? '🏁 Natijani ko‘rish' : '🗣 Bahsni boshlash'}</button></div>`);
    if (st === 'day') return lw('day', `<div class="mf-top"><div class="mf-phase">☀️ ${L.round}-kun · bahs</div><div class="mf-clock" id="lcClock"></div></div><div class="mf-bar"><i id="lcBar"></i></div>
      <div class="mf-sub c">Gaplashing, ayblang, himoya qiling! Tirik o‘yinchilar:</div><div class="mf-grid">${L.players.map(p => pcard({ n: p.n, alive: p.alive, role: p.alive ? null : p.role })).join('')}</div>
      <button class="mf-btn gold" data-k="lvote">🗳 Ovoz berishga o‘tish</button>`);
    if (st === 'vote') return lw('day', `<div class="mf-q">🗳 Hammaning qo‘li ko‘tarilgan o‘yinchi kim?</div><div class="mf-sub c">Eng ko‘p ovoz olgan o‘yinchini tanlang</div>
      <div class="mf-targets">${L.players.filter(p => p.alive).map(p => `<button class="mf-tgt" data-k="lout" data-id="${p.id}">${av(p.n)}<b>${esc(p.n)}</b></button>`).join('')}</div>
      <button class="mf-btn ghost" data-k="lout" data-id="none">⚖️ Hech kim (ovozlar teng)</button>`);
    if (st === 'vres') return lw('day', `<div class="mf-pass"><div class="big">⚖️</div><h3>Ovoz yakuni</h3><p class="mf-res">${esc(L.verdict)}</p><button class="mf-btn gold" data-k="lafter2">${L.winner ? '🏁 Natijani ko‘rish' : '🌙 Keyingi tun'}</button></div>`);
    if (st === 'over') { const t = E.TEAMS[L.winner];
      return lw('over', `<div class="mf-win"><div class="big">${t.e}</div><h3>${esc(t.n)} g‘alaba qozondi!</h3></div><div class="mf-grid">${L.players.map(p => pcard({ n: p.n, alive: p.alive, role: p.role })).join('')}</div>
        <button class="mf-btn gold" data-k="lagain">🔄 Yana o‘ynash</button><button class="mf-btn ghost" data-k="lhome">🏠 Chiqish</button>`); }
  }
  function holderOf(g) { const al = L.players.filter(p => p.alive); if (g === 'mafia') return al.find(p => p.role === 'don') || al.find(p => E.isMafia(p.role)); return al.find(p => p.role === g); }
  function localTargets(g, h) {
    const al = L.players.filter(p => p.alive);
    if (g === 'mafia') return al.filter(p => !E.isMafia(p.role));
    if (g === 'shifokor') return al.filter(p => p.id !== h.id || !h.selfHealed);
    return al.filter(p => p.id !== h.id);
  }
  function localDeal() {
    L.players = L.names.map((n, i) => ({ id: 'p' + i, n, role: null, alive: true, selfHealed: false }));
    const roles = E.assignRoles(L.players.map(p => p.id)); L.players.forEach(p => { p.role = roles[p.id]; });
    L.i = 0; L.round = 0; L.winner = null; L.stage = 'pass'; renderLocal();
  }
  function localNight() {
    L.round++; L.acts = {}; L.qi = 0; L.pick = '';
    const al = L.players.filter(p => p.alive);
    L.q = []; if (al.some(p => E.isMafia(p.role))) L.q.push('mafia');
    ['maniak', 'gozal', 'shifokor', 'komissar'].forEach(r => { if (al.some(p => p.role === r)) L.q.push(r); });
    L.stage = L.q.length ? 'ncall' : 'morning'; if (!L.q.length) localResolve(); else renderLocal();
  }
  function localConfirm() {
    const g = L.q[L.qi], h = holderOf(g); L.acts[h.id] = L.pick; L.info = '';
    if (g === 'komissar') {
      const gz = L.players.find(p => p.alive && p.role === 'gozal'), blocked = gz && L.acts[gz.id] === h.id;
      const t = lp(L.pick); L.info = blocked ? '💃 Kecha sizni kimdir chalg‘itdi — tekshira olmadingiz.' : `${t.n} — ${E.label(t.role)}`;
      L.stage = 'nres';
    } else L.stage = 'nsleep';
    L.pick = ''; renderLocal();
  }
  function localResolve() {
    const res = E.resolveNight(snap(), L.acts), doc = L.players.find(p => p.alive && p.role === 'shifokor'); if (res.selfHealUsed && doc) doc.selfHealed = true;
    res.deaths.forEach(d => { lp(d.id).alive = false; }); L.story = res.story; L.winner = E.checkWin(snap()); L.stage = 'morning'; renderLocal();
  }
  function localOut(id) {
    if (id === 'none') L.verdict = '⚖️ Hech kim chiqarilmadi. Shahar tinch emas…';
    else { const p = lp(id); p.alive = false; L.verdict = `⚖️ ${p.n} shahardan chiqarildi. U — ${E.label(p.role)} edi.`; }
    L.winner = E.checkWin(snap()); L.stage = 'vres'; renderLocal();
  }

  /* ---------- hodisalar ---------- */
  document.addEventListener('click', async e => {
    const mine = e.target.closest('#screen-mafia, #gameMafia, .mf-modal'); if (!mine) return;
    if (mine.id === 'gameMafia') return openMafia();
    const b = e.target.closest('[data-k]'); if (!b || b.disabled) return; const k = b.dataset.k;
    switch (k) {
      case 'back': stopPoll(); M.view = 'home'; try { show('games'); } catch (x) {} return;
      case 'create': return createRoom();
      case 'resume': return joinRoom(M.my);
      case 'join': return joinRoom(($('mfCode') || {}).value);
      case 'rules': return showRules();
      case 'closeM': return closeModal();
      case 'local': return localStart();
      case 'leave': return ask('Xonadan chiqasizmi?', async () => { await api('/api/mafia/leave', 'POST', { code: M.code }); leaveToHome(); });
      case 'leave2': await api('/api/mafia/leave', 'POST', { code: M.code }); return leaveToHome();
      case 'invite': { const bot = await botName(); return openShare(`https://t.me/${bot}?start=mf_${M.code}`, `🎭 Mafiya o‘ynaymizmi? Stol tayyor, kir! Xona kodi: ${M.code}`); }
      case 'start': { b.disabled = true; const r = await api('/api/mafia/start', 'POST', { code: M.code }); if (!r.ok) { toast(r.error || 'Boshlab bo‘lmadi', true); b.disabled = false; } else { hap('heavy'); pollOnce(); } return; }
      case 'flip': return b.classList.toggle('on');
      case 'send': return sendChat();
      case 'act': { hap(); const r = await api('/api/mafia/act', 'POST', { code: M.code, target: b.dataset.id }); if (!r.ok) return toast(r.error || 'Bo‘lmadi', true); if (M.st && M.st.me) { M.st.me.chosen = b.dataset.id; M.sig = ''; renderState(); } return; }
      case 'vote': { hap(); const r = await api('/api/mafia/vote', 'POST', { code: M.code, target: b.dataset.id }); if (!r.ok) return toast(r.error || 'Bo‘lmadi', true); if (M.st) { M.st.votes = M.st.votes || {}; M.st.votes[M.st.me.id] = b.dataset.id; M.sig = ''; renderState(); } return; }
      /* davra */
      case 'lhome': L.stage = 'setup'; return renderHome();
      case 'ladd': { const i = $('lcName'), v = i.value.trim().slice(0, 14); if (!v) return; if (L.names.length >= 15) return toast('Eng ko‘pi 15 kishi', true); if (L.names.some(n => n.toLowerCase() === v.toLowerCase())) return toast('Bu ism bor', true); L.names.push(v); renderLocal(); const ni = $('lcName'); if (ni) ni.focus(); return; }
      case 'ldel': L.names.splice(+b.dataset.i, 1); return renderLocal();
      case 'ldeal': return localDeal();
      case 'lsee': L.stage = 'card'; return renderLocal();
      case 'lflip': return b.classList.toggle('on');
      case 'lhide': L.i++; L.stage = L.i < L.players.length ? 'pass' : 'ready'; return renderLocal();
      case 'lnight': return localNight();
      case 'lready': L.stage = 'npick'; L.pick = ''; return renderLocal();
      case 'lpick': L.pick = b.dataset.id; hap(); return renderLocal();
      case 'lconfirm': return localConfirm();
      case 'lsleep': L.stage = 'nsleep'; return renderLocal();
      case 'lnext': if (L.qi + 1 < L.q.length) { L.qi++; L.stage = 'ncall'; return renderLocal(); } return localResolve();
      case 'lafter': if (L.winner) { L.stage = 'over'; return renderLocal(); } L.stage = 'day'; L.dayEnd = Date.now() + 45000; return renderLocal();
      case 'lvote': L.stage = 'vote'; return renderLocal();
      case 'lout': return localOut(b.dataset.id);
      case 'lafter2': if (L.winner) { L.stage = 'over'; return renderLocal(); } return localNight();
      case 'lagain': return localDeal();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return; const t = e.target;
    if (t && t.id === 'mfInput') sendChat(); else if (t && t.id === 'mfCode') joinRoom(t.value); else if (t && t.id === 'lcName') { const b = document.querySelector('[data-k="ladd"]'); if (b) b.click(); }
  });

  /* ---------- ishga tushirish: ?tab=mafia&room=KOD ---------- */
  function boot() {
    try { const q = new URLSearchParams(location.search); if (q.get('tab') === 'mafia') setTimeout(() => openMafia({ room: q.get('room') || '' }), 700); } catch (e) {}
  }
  const _om = openMafia; // room bo'sh bo'lsa — oddiy bosh sahifa
  window.openMafia = function (o) { return _om(o && o.room ? o : undefined); };
  boot();
})();
