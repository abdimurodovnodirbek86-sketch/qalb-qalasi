/* ===== 🗄 ARXIV · KANAL TEKSHIRUVI · ZAXIRA — klient moduli (app.js dan KEYIN yuklanadi) =====
   1) ilovaning to'g'ridan-to'g'ri Firebase yozuvlarini (maktub, reaksiya, mehmon, layk...) serverdagi arxivga yuboradi
   2) Admin Panel (faqat Ega): «🔍 Kanal ulanishini tekshirish», «💾 Hozir Baza Backup Olish», foydalanuvchi yonida «📄 Arxiv» */
(function () {
  'use strict';
  const WATCH = [/^letters\/\w+$/, /^reactions\/\w+$/, /^chests\/\w+$/, /^visits\/\w+\/\w+$/, /^likes\/\w+\/\w+$/, /^users\/\w+\/lit\/[\d-]+$/, /^quests\/\w+\/[\d-]+$/, /^castles\/\w+\/catAns\/\w+$/];
  async function api(path, method, body) { try { return await apiX(path, method || 'GET', body) || { ok: false }; } catch (e) { return { ok: false, error: e.message || 'Internet bilan muammo' }; } }
  const ask = msg => new Promise(res => { try { if (tg && tg.showConfirm) return tg.showConfirm(msg, res); } catch (e) {} res(confirm(msg)); });
  const keep = (p, v) => {                                             // serverga faqat kerakli maydonlar ketadi
    if (v === null || v === false) return v;
    if (!v || typeof v !== 'object') return {};
    if (/^letters\//.test(p)) return { kind: v.kind, anon: !!v.anon, text: String(v.text || '').slice(0, 400) };
    if (/^reactions\//.test(p)) return { type: v.type };
    if (/^chests\//.test(p)) return { text: String(v.text || '').slice(0, 400) };
    return {};
  };
  function send(p, v) { api('/api/archive/event', 'POST', { p, v: keep(p, v) }); }

  /* ---------- 1) D.p / D.a / D.u ni "o'rab" olish: ilova mantiqi o'zgarmaydi ---------- */
  try {
    ['p', 'a', 'u'].forEach(k => {
      const orig = D[k]; if (typeof orig !== 'function') return;
      D[k] = function (path, val) {
        const r = orig.apply(this, arguments);
        try { if (typeof path === 'string' && WATCH.some(re => re.test(path))) Promise.resolve(r).then(() => send(path, val)).catch(() => {}); } catch (e) {}
        return r;
      };
    });
  } catch (e) { console.error('archive wrapper', e); }
  window.__arch = { event: b => api('/api/archive/event', 'POST', b), shopView: pid => api('/api/archive/event', 'POST', { kind: 'shop_view', pid }), cinema: title => api('/api/archive/event', 'POST', { kind: 'cinema', title }) };

  /* ---------- oyna ---------- */
  let modalEl = null;
  const closeM = () => { if (modalEl) { modalEl.remove(); modalEl = null; } };
  function modal(html) {
    closeM(); const m = document.createElement('div'); m.className = 'ar-modal'; m.innerHTML = `<div class="ar-sheet">${html}<button class="ar-b" data-ar="close">Yopish</button></div>`;
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-ar="close"]')) closeM(); }); document.body.appendChild(m); modalEl = m;
  }
  const ok = b => b ? '✅' : '❌';
  const speed = ms => (typeof ms !== 'number' ? '—' : `${ms} ms ${ms < 700 ? '🟢 tez' : ms < 1800 ? '🟡 o‘rtacha' : '🔴 sekin'}`);

  /* ---------- 🔍 Kanal ulanishini tekshirish ---------- */
  async function channelCheck(btn) {
    btn.disabled = true; btn.textContent = '⏳ Tekshirilmoqda…';
    const r = await api('/api/archive/channel-check');
    btn.disabled = false; btn.textContent = '🔍 Kanal ulanishini tekshirish';
    if (r.ok === undefined && r.error) return toast(r.error);
    const miss = (r.missing || []).map(k => ({ nochannel: 'LOG_CHANNEL_ID sozlanmagan (Render → Environment)', notadmin: 'Bot kanalda admin emas', post: 'Post Messages (xabar yuborish)', edit: 'Edit Messages (tahrirlash)', delete: "Delete Messages (o'chirish)" }[k] || k));
    modal(`<h3>${r.ok ? '✅ Kanal to‘g‘ri ulangan' : '⚠️ Kanalda muammo bor'}</h3>
      <div class="ar-row"><span>📢 Kanal</span><b>${esc((r.channel && r.channel.title) || '—')}<small>${esc((r.channel && r.channel.id) || '')} · ${esc((r.channel && r.channel.type) || '')}</small></b></div>
      <div class="ar-row"><span>🤖 Bot</span><b>${r.bot ? '@' + esc(r.bot.username) : '—'}<small>holati: ${esc(r.status || '—')}</small></b></div>
      <div class="ar-row"><span>🔐 Ruxsatlar</span><b>${ok(r.perms && r.perms.post)} Post Messages<br>${ok(r.perms && r.perms.edit)} Edit Messages<br>${ok(r.perms && r.perms.delete)} Delete Messages</b></div>
      <div class="ar-row"><span>⚡ Yozish tezligi</span><b>Yuborish: ${speed(r.ms && r.ms.send)}<br>Tahrirlash: ${speed(r.ms && r.ms.edit)}<br>O‘chirish: ${speed(r.ms && r.ms.delete)}</b></div>
      ${miss.length ? `<div class="ar-warn">Yoqilmagan: ${miss.map(esc).join(', ')}.<br>Kanal → Administratorlar → botni tanlab, shu ruxsatlarni yoqing. (Ogohlantirish Telegram chatingizga ham yuborildi.)</div>` : ''}
      ${r.error && !miss.length ? `<div class="ar-warn">${esc(r.error)}</div>` : ''}`);
  }

  /* ---------- 💾 Hozir Baza Backup Olish ---------- */
  async function backupNow(btn) {
    if (!(await ask('Hozir butun bazaning zaxira nusxasi olinib, shaxsiy Telegram chatingizga yuborilsinmi?'))) return;
    btn.disabled = true; btn.textContent = '⏳ Zaxira olinmoqda…';
    const r = await api('/api/archive/backup-now', 'POST', {});
    btn.disabled = false; btn.textContent = '💾 Hozir Baza Backup Olish';
    if (r.ok) toast(`💾 ${r.name} (${r.size >= 1048576 ? (r.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(r.size / 1024)) + ' KB'}) Telegram chatingizga yuborildi`, true);
    else toast(r.error || 'Zaxira olinmadi', true);
  }

  /* ---------- 📄 Arxiv tugmasi: foydalanuvchilar ro'yxati ---------- */
  function addArchBtns() {
    document.querySelectorAll('#admList .urow:not([data-ar])').forEach(row => {
      row.dataset.ar = '1'; const act = row.querySelector('.urow-act'); if (!act) return;
      const b = document.createElement('button'); b.className = 'mini ar-btn'; b.dataset.arch = row.dataset.id; b.textContent = '📄 Arxiv'; act.appendChild(b);
    });
  }
  const list = document.getElementById('admList');
  if (list) new MutationObserver(addArchBtns).observe(list, { childList: true });
  document.addEventListener('click', async e => {
    const a = e.target.closest('[data-arch]'); if (a) {
      e.preventDefault(); e.stopPropagation(); if (a.disabled) return; a.disabled = true; const t = a.textContent; a.textContent = '⏳';
      const r = await api('/api/archive/send-me', 'POST', { uid: a.dataset.arch });
      a.disabled = false; a.textContent = t;
      return toast(r.ok ? '📄 Arxiv Telegram chatingizga yuborildi' : (r.error || 'Yuborilmadi'), !r.ok);
    }
    const ph = e.target.closest('#admPhonesCsv'); if (ph) { ph.disabled = true; const r = await api('/api/phone/export'); ph.disabled = false; return toast(r.ok ? `📥 ${r.count} ta raqam CSV bo‘lib Telegram chatingizga yuborildi` : (r.error || 'Xato'), true); }
    const wk = e.target.closest('#admWeekly'); if (wk) { wk.disabled = true; const r = await api('/api/adapt/weekly-now', 'POST', {}); wk.disabled = false; return toast(r.ok ? '📊 Haftalik hisobot Telegram chatingizga yuborildi' : (r.error || 'Xato'), true); }
    const c = e.target.closest('#admChanCheck'); if (c) return channelCheck(c);
    const bk = e.target.closest('#admBackupNow'); if (bk) return backupNow(bk);
  }, true);

  /* ---------- Admin Panelga tugmalar (faqat Ega) ---------- */
  setInterval(() => {
    if (!window.__admin || !document.querySelector('#screen-admin.active') || document.getElementById('admChanCheck')) return;
    const ref = document.getElementById('admPetPng') || document.getElementById('admShop') || document.getElementById('admBroadcast'); if (!ref) return;
    const mk = (id, txt) => { const b = document.createElement('button'); b.id = id; b.className = 'btn gold'; b.textContent = txt; return b; };
    const b1 = mk('admChanCheck', '🔍 Kanal ulanishini tekshirish'), b2 = mk('admBackupNow', '💾 Hozir Baza Backup Olish'), b3 = mk('admPhonesCsv', '📥 Telefon raqamlar (CSV)'), b4 = mk('admWeekly', '📊 Haftalik hisobotni hozir olish');
    [b4, b3, b2, b1].forEach(b => ref.parentNode.insertBefore(b, ref.nextSibling));
    addArchBtns();
  }, 1000);
})();
