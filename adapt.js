/* ===== 🧠 ADAPTIV AI — klient moduli (app.js, shop.js, pet.js, archive.js dan KEYIN yuklanadi) =====
   1) xarakter pasporti (userDNA) ni yuklaydi → qahramon gaplari va do'kondagi "Siz uchun" tavsiyasi shundan foydalanadi
   2) 🛂 Qalb Pasporti: 1080x1920 maqtov kartochkasi (haqiqiy yutuqlar asosida) → Story / ulashish
   3) 📱 VIP maqom + 500 ⭐: Telegram'ning rasmiy "kontakt ulashish" tugmasi orqali (ixtiyoriy)
   Ishlatadi: tg, me, meData, apiX, toast, esc, $, show, menuView, window.__pet, window.__arch */
(function () {
  'use strict';
  const A = (window.__adapt = { data: null, bot: '' });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function api(path, method, body) { try { return await apiX(path, method || 'GET', body) || { ok: false }; } catch (e) { return { ok: false, error: e.message || 'Internet bilan muammo' }; } }
  async function botName() { if (A.bot) return A.bot; try { A.bot = (await (await fetch('/config.json')).json()).bot || ''; } catch (e) {} return A.bot; }
  const homeActive = () => !!document.querySelector('#screen-home.active');

  /* ===================== 1. Raqamli xarakter pasporti ===================== */
  async function loadDNA() { const r = await api('/api/adapt/me'); if (r && r.ok) A.data = r; return A.data; }
  A.reload = loadDNA;

  /* ===================== 2. 🛂 Qalb Pasporti kartochkasi (Canvas 1080×1920) ===================== */
  function wrap(ctx, text, maxW) {
    const words = String(text).split(' '), lines = []; let cur = '';
    words.forEach(w => { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur); return lines;
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  const TYPE_EMO = { ROMANTIC: '💌', FASHIONISTA: '👗', COMPETITOR: '🏆' };
  function drawPassport(p, bot) {
    const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const serif = "'Playfair Display', Georgia, 'Times New Roman', serif", sans = "'Plus Jakarta Sans', 'Nunito', system-ui, sans-serif";
    let g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2a1a68'); g.addColorStop(.5, '#6b2c8f'); g.addColorStop(1, '#1a0f45'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    g = x.createRadialGradient(W / 2, 520, 40, W / 2, 520, 720); g.addColorStop(0, 'rgba(255,214,120,.34)'); g.addColorStop(1, 'rgba(255,214,120,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,255,255,${.25 + rnd() * .6})`; x.beginPath(); x.arc(rnd() * W, rnd() * H, .8 + rnd() * 2.6, 0, 7); x.fill(); }
    x.textAlign = 'center'; x.fillStyle = '#ffd98a'; x.font = `700 58px ${sans}`; x.fillText('🎄  QALB ARCHASI  🎄', W / 2, 150);
    x.fillStyle = '#fff'; x.font = `700 118px ${serif}`; x.fillText('Qalb Pasporti', W / 2, 330);
    x.fillStyle = 'rgba(255,255,255,.7)'; x.font = `500 38px ${sans}`; x.fillText(p.label || 'Qalb Archasining a’zosi', W / 2, 395);
    // avatar (bosh harflar)
    const cx = W / 2, cy = 640, R = 190; g = x.createLinearGradient(cx - R, cy - R, cx + R, cy + R); g.addColorStop(0, '#ffd98a'); g.addColorStop(1, '#ff8fb1');
    x.beginPath(); x.arc(cx, cy, R + 14, 0, 7); x.fillStyle = g; x.fill(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fillStyle = '#2b1a6a'; x.fill();
    x.fillStyle = '#fff'; x.font = `700 150px ${serif}`; x.textBaseline = 'middle'; x.fillText((p.name || '?').trim().split(/\s+/).map(s => s[0]).slice(0, 2).join('').toUpperCase(), cx, cy + 6); x.textBaseline = 'alphabetic';
    x.fillStyle = '#fff'; x.font = `700 72px ${sans}`; x.fillText((p.name || '').slice(0, 24), W / 2, 930);
    // tip belgisi
    const tl = `${TYPE_EMO[p.type] || '✨'} ${p.label || 'Sadoqatli a’zo'}`; x.font = `700 44px ${sans}`; const tw = x.measureText(tl).width + 90;
    rr(x, W / 2 - tw / 2, 970, tw, 84, 42); x.fillStyle = 'rgba(255,255,255,.16)'; x.fill(); x.fillStyle = '#ffe9b8'; x.fillText(tl, W / 2, 1028);
    // statistika
    const stats = [['🔥', p.streak, 'kun ketma-ket'], ['👥', p.invited, 'do‘st'], ['⭐', p.power, 'ball']];
    stats.forEach((s, i) => { const bx = 90 + i * 300; rr(x, bx, 1110, 270, 210, 36); x.fillStyle = 'rgba(255,255,255,.10)'; x.fill(); x.fillStyle = '#fff'; x.font = `700 52px ${sans}`; x.fillText(s[0], bx + 135, 1170); x.font = `800 70px ${sans}`; x.fillText(String(s[1] || 0), bx + 135, 1255); x.fillStyle = 'rgba(255,255,255,.7)'; x.font = `600 30px ${sans}`; x.fillText(s[2], bx + 135, 1300); });
    // maqtov paneli
    rr(x, 90, 1370, 900, 330, 44); x.fillStyle = 'rgba(255,255,255,.12)'; x.fill(); x.strokeStyle = 'rgba(255,217,138,.5)'; x.lineWidth = 3; x.stroke();
    x.fillStyle = '#fff'; x.font = `600 46px ${sans}`; let y = 1445;
    (p.lines || []).slice(0, 3).forEach(l => wrap(x, l, 800).forEach(ln => { if (y < 1670) { x.fillText(ln, W / 2, y); y += 62; } }));
    x.font = `700 88px ${sans}`; x.fillText(p.badge || '✨', W - 150, 1750);
    x.fillStyle = 'rgba(255,255,255,.75)'; x.font = `600 38px ${sans}`; x.fillText(bot ? `t.me/${bot}` : 'Qalb Archasi', W / 2, 1800);
    x.fillStyle = 'rgba(255,255,255,.45)'; x.font = `500 30px ${sans}`; x.fillText(new Date().toLocaleDateString('uz'), W / 2, 1850);
    return c;
  }
  const toBlob = c => new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
  async function shareCard(canvas, bot) {
    const blob = await toBlob(canvas); if (!blob) return toast('Rasm tayyorlanmadi');
    const text = `Mening Qalb Pasportim 🎄 Sen ham o‘zingnikini ol: t.me/${bot}`;
    let url = '';
    try { const r = await fetch('/api/adapt/passport/img', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Init-Data': tg ? tg.initData : '' }, body: blob }); const j = await r.json(); if (j.ok) url = j.url; } catch (e) {}
    try { if (url && tg && tg.shareToStory && (!tg.isVersionAtLeast || tg.isVersionAtLeast('7.8'))) { tg.shareToStory(url, { text, widget_link: { url: `https://t.me/${bot}`, name: 'Qalb Archasi' } }); return; } } catch (e) {}
    try { const f = new File([blob], 'qalb_pasporti.jpg', { type: 'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text }); return; } } catch (e) {}
    if (url) { try { tg.openLink(url); } catch (e) { window.open(url, '_blank'); } toast('Rasmni bosib turib saqlang va Story’ga joylang'); } else toast('Hozir ulashib bo‘lmadi');
  }
  let pm = null;
  const closePm = () => { if (pm) { pm.remove(); pm = null; } };
  async function openPassport(p, milestone) {
    const bot = await botName(); closePm();
    const canvas = drawPassport(p, bot); canvas.className = 'ad-canvas';
    pm = document.createElement('div'); pm.className = 'ad-modal';
    pm.innerHTML = `<div class="ad-sheet"><h3>${milestone ? '🎉 Qalb Pasportingiz tayyor!' : '🛂 Qalb Pasporti'}</h3><p>${milestone === 'friends5' ? '5 ta do‘st yig‘dingiz!' : milestone === 'streak3' ? '3 kun ketma-ket kirdingiz!' : 'Yutuqlaringiz kartochkasi.'} Xohlasangiz, Story’ga joylang.</p><div class="ad-prev"></div>
      <button class="ad-b main" data-ad="story">📸 Story’ga joylash</button><button class="ad-b" data-ad="close">Yopish</button></div>`;
    pm.querySelector('.ad-prev').appendChild(canvas);
    pm.addEventListener('click', async e => {
      if (e.target === pm) { closePm(); return; }
      const b = e.target.closest('[data-ad]'); if (!b) return;
      if (b.dataset.ad === 'close') { closePm(); return; }
      if (b.dataset.ad === 'story') { b.disabled = true; b.textContent = '⏳ Tayyorlanmoqda…'; await shareCard(canvas, bot); b.disabled = false; b.textContent = '📸 Story’ga joylash'; }
    });
    document.body.appendChild(pm);
    if (milestone) api('/api/adapt/passport/done', 'POST', { m: milestone });      // bir marta ko'rsatiladi
  }
  async function checkMilestones() { const p = await api('/api/adapt/passport'); if (p && p.ok && p.due && p.due.length) openPassport(p, p.due[0]); }

  /* ===================== 3. 📱 VIP maqom + 500 ⭐ ===================== */
  async function vipFlow(btn) {
    btn.disabled = true;
    const r = await api('/api/phone/start', 'POST', {});
    btn.disabled = false;
    if (!r.ok) return toast(r.error || 'Hozir bo‘lmadi', true);
    toast('📩 Bot sizga xabar yubordi. Undagi «📱 Raqamimni ulashish» tugmasini bosing', true);
    setTimeout(() => { try { tg.close(); } catch (e) {} }, 1600);                    // foydalanuvchi bot chatiga qaytadi
  }

  /* ===================== Menyu tugmalari ===================== */
  function mkMenu() {
    const ref = document.getElementById('menuStaff') || document.getElementById('menuHelp'); if (!ref || document.getElementById('menuPassport')) return;
    const mk = (id, ico, txt, fn) => { const b = document.createElement('button'); b.id = id; b.innerHTML = `<i>${ico}</i><span>${txt}</span>`; b.onclick = () => fn(b); ref.parentNode.insertBefore(b, ref.nextSibling); return b; };
    mk('menuVip', '📱', 'VIP maqom +500 ⭐', vipFlow);
    mk('menuPassport', '🛂', 'Qalb Pasporti', async () => { const p = await api('/api/adapt/passport'); if (p.ok) openPassport(p, null); else toast(p.error || 'Hozir ochilmadi'); });
  }
  function syncVip() { const b = document.getElementById('menuVip'); if (b) b.hidden = !!(typeof meData !== 'undefined' && meData && meData.hasPhone); }
  mkMenu();
  const _show = show; show = function (n) { const r = _show(n); if (n === 'menu') { mkMenu(); syncVip(); } return r; };

  /* ===================== ishga tushirish ===================== */
  let started = false;
  const iv = setInterval(async () => {
    if (started || !homeActive()) return; started = true; clearInterval(iv);
    await loadDNA(); await wait(2500); checkMilestones();
  }, 800);
  setInterval(() => { if (homeActive()) loadDNA(); }, 5 * 60e3);
  window.addEventListener('beforeunload', () => {});
})();
