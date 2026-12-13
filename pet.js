/* ===== 🐾 TIRIK QAHRAMON (Pet) — klient moduli (app.js dan KEYIN yuklanadi) =====
   Ishlatadi: tg, me, meData, cur, apiX, toast, esc, haptic, setStarsUI, openBaraka, $, $$, show, window.__admin */
(function () {
  'use strict';
  /* ====== SOZLAMALAR ======
     CUSTOM_PET_PNG_URL — shaffof 3D Qorbola PNG ning TO'G'RIDAN-TO'G'RI havolasi (https://i.ibb.co/.../qorbola.png).
     Diqqat: "https://ibb.co" — bu sayt bosh sahifasi, rasm emas. ImgBB'da rasm sahifasini oching → "Direct link" ni nusxalang.
     Havola bo'sh yoki xato bo'lsa — SVG qahramonlar ishlaydi. Admin paneldagi «🐾 Qahramon PNG rasmi» tugmasi ham shuni o'rnatadi (u ustun turadi).
     PNG_FIT — kiydirilgan aksessuarlarni rasmingizga moslash: dx/dy (surish, 120x150 birlikda), s (kattalik). */
  const CUSTOM_PET_PNG_URL = '/pet.png';   // ← shu yerga to'g'ridan-to'g'ri PNG havolasini qo'ying (masalan 'https://i.ibb.co/xxxx/qorbola.png')
  // dx, dy — aksessuar markazining siljishi (120x150 birlikda), s — kattalik, r — burilish (daraja). Hozirgi qiymatlar /pet.png (Qorbola) uchun.
  const PNG_FIT = { crown: { dx: -16, dy: -10, s: 0.7, r: -12 }, scarf: { dx: 5.7, dy: 0, s: 0.7, r: -6 }, glasses: { dx: -8.6, dy: -14.3, s: 0.5, r: -34 } };
  const TYPES = { snowman: ['⛄', 'Quvnoq Qorbola'], deer: ['🦌', "Sehrli Bug‘ucha"], cat: ['🐱', 'Oq Mushukcha'], fairy: ['🧚‍♀️', 'Qalb Farishtasi'], custom: ['⭐', 'Maxsus qahramon'] };
  const ACCS = [['crown', '👑', 'Oltin Toj'], ['scarf', '🧣', 'Qizil Sharf'], ['glasses', '🕶️', "Quyosh Ko'zoynagi"]];
  const POKE = ['Qitiqlama! 😄', 'Xi-xi-xi, yana! 😆', "Seni yaxshi ko'raman! 💖", "Qani, o'ynaymizmi? 🎉", 'Voy, qitiqlading! 🤭', 'Ha-ha, mazza! ✨'];
  const P = { d: null, png: '', pngOk: false, bag: [], lastPhrase: '', lastSay: 0,  stars: 0, foods: {}, rewardLeft: 0, e: 70, eAt: Date.now(), x: 35, busy: false, lastTouch: Date.now(), lastNudge: 0, mode: null, friend: null, mounted: false, modal: null, walkT: null, hideT: null };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const delay = ms => new Promise(r => setTimeout(r, ms));
  const myName = () => (typeof me !== 'undefined' && me.name) || 'Do‘stim';
  const homeActive = () => !!$('#screen-home.active');
  async function api(path, method, body) { try { return await apiX(path, method || 'GET', body) || { ok: false }; } catch (e) { return { ok: false, error: 'Internet bilan muammo' }; } }

  /* ===================== 🔊 OVOZLAR (Web Audio API — MP3 kerak emas) ===================== */
  const SFX = {
    ctx: null, pending: null, pendingAt: 0, on: (function () { try { return localStorage.getItem('qa_pet_sfx') !== '0'; } catch (e) { return true; } })(),
    ensure() {
      if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; this.ctx = new AC(); this.m = this.ctx.createGain(); this.m.gain.value = .55; this.m.connect(this.ctx.destination); }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    },
    tone(f, t, d, type, v, f2) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v || .2, t + .012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(this.m); o.start(t); o.stop(t + d + .05);
    },
    noise(t, d, f, q, v) {
      const c = this.ctx, n = Math.max(1, Math.floor(c.sampleRate * d)), buf = c.createBuffer(1, n, c.sampleRate), a = buf.getChannelData(0);
      for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = c.createBufferSource(); s.buffer = buf;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      const g = c.createGain(); g.gain.value = v; s.connect(bp); bp.connect(g); g.connect(this.m); s.start(t);
    },
    play(name) {
      if (!this.on) return;                                   // ovoz o'chirilgan bo'lsa — jim
      if (!this.ensure()) return;
      if (this.ctx.state === 'running') { try { this[name](); } catch (e) {} return; }
      this.pending = name; this.pendingAt = Date.now();       // brauzer birinchi bosishgacha kutadi
    },
    unlock() {                                                // birinchi barmoq tekkanda: AudioContext uyg'onadi va kutilgan ovoz chalinadi
      if (!this.on || !this.ensure()) return;
      const go = () => { const n = this.pending; this.pending = null; if (n && Date.now() - this.pendingAt < 20000) { try { this[n](); } catch (e) {} } };
      if (this.ctx.state === 'running') return go();
      this.ctx.resume().then(go).catch(() => {});
    },
    hello() {                                                 // quvnoq "Salom!" jiringlashi
      const t = this.ctx.currentTime;
      [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * .1, .24, 'triangle', .22));
      this.tone(330, t + .46, .14, 'sawtooth', .07, 520); this.tone(440, t + .6, .22, 'sawtooth', .07, 700);
      [1568, 2093].forEach((f, i) => this.tone(f, t + .5 + i * .12, .4, 'sine', .08));
    },
    giggle() {                                                // "Xi-xi-xa-xa" kulgi + sehrli yulduzcha
      const t = this.ctx.currentTime;
      [880, 1040, 900, 1060].forEach((f, i) => this.tone(f, t + i * .085, .08, 'square', .05, f * 1.2));          // xi-xi
      [420, 360, 420, 340].forEach((f, i) => this.tone(f, t + .38 + i * .1, .1, 'triangle', .13, f * .82));       // xa-xa
      [1568, 2093, 2637, 3136].forEach((f, i) => this.tone(f, t + .55 + i * .07, .55, 'sine', .09));                // yulduzcha
    },
    talk() {                                                  // gapirganda: melodik "til-til" / "salom"
      const t = this.ctx.currentTime, k = pick([[784, 988, 1175, 988], [880, 1047, 1319, 1047], [698, 880, 1047, 1319]]);
      k.forEach((f, i) => { this.tone(f, t + i * .09, .13, 'triangle', .13, f * 1.06); this.tone(f * 2, t + i * .09, .08, 'sine', .035); });
    },
    chew() {                                                  // "Nyam-nyam"
      const t = this.ctx.currentTime;
      for (let i = 0; i < 7; i++) { this.noise(t + i * .17, .09, 650 + (i % 2) * 280, 1.2, .9); this.tone(150 - (i % 2) * 25, t + i * .17, .08, 'sine', .12); }
      this.tone(880, t + 1.25, .18, 'triangle', .1, 1320);
    },
    tada() {
      const t = this.ctx.currentTime;
      [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, t + i * .09, .35, 'triangle', .2));
      [2093, 2637, 3136].forEach((f, i) => this.tone(f, t + .45 + i * .08, .5, 'sine', .09));
    }
  };
  ['pointerdown', 'touchstart', 'click'].forEach(ev => document.addEventListener(ev, () => SFX.unlock(), { passive: true }));   // Telegram WebView: ekranga birinchi tegishda audioCtx.resume()
  document.addEventListener('visibilitychange', () => { if (!document.hidden && SFX.ctx && SFX.on) SFX.ctx.resume().catch(() => {}); });

  /* ===================== 🎨 4 TA TIRIK QAHRAMON (SVG) + maxsus PNG ===================== */
  const face = (o) => {
    o = o || {}; const my = o.my || 68, ec = o.ec || '#2b2f45';
    return `<g class="eyes"><circle cx="49" cy="52" r="${o.er || 3.6}" fill="${ec}"/><circle cx="71" cy="52" r="${o.er || 3.6}" fill="${ec}"/><circle cx="50.3" cy="50.7" r="1.2" fill="#fff"/><circle cx="72.3" cy="50.7" r="1.2" fill="#fff"/></g>` +
      `<circle cx="42" cy="61" r="4" fill="#ff9db6" opacity=".55"/><circle cx="78" cy="61" r="4" fill="#ff9db6" opacity=".55"/>` +
      `<g class="mouth" style="transform-origin:60px ${my}px"><path d="M54 ${my} Q60 ${my + 7} 66 ${my}" stroke="#7a3b3b" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>`;
  };
  const twig = '#7a4a22';
  const BODY = {
    snowman: () => `<g class="arm-l" style="transform-origin:34px 94px"><path d="M34 94 L12 80 M18 84 L10 75 M18 84 L11 91" stroke="${twig}" stroke-width="3.6" stroke-linecap="round" fill="none"/></g>
      <circle cx="60" cy="110" r="31" fill="#fff" stroke="#cfe0f7" stroke-width="2"/><circle cx="60" cy="56" r="25" fill="#fff" stroke="#cfe0f7" stroke-width="2"/>
      <circle cx="60" cy="100" r="3" fill="#2b2f45"/><circle cx="60" cy="110" r="3" fill="#2b2f45"/><circle cx="60" cy="120" r="3" fill="#2b2f45"/>
      <path d="M60 57 L83 61 L60 66 Z" fill="#ff8a3d"/>${face({ my: 72 })}
      <g class="arm-r" style="transform-origin:86px 94px"><path d="M86 94 L108 80 M102 84 L110 75 M102 84 L109 91" stroke="${twig}" stroke-width="3.6" stroke-linecap="round" fill="none"/></g>`,
    deer: () => `<path d="M46 36 L40 13 M43 25 L31 19 M44 31 L33 31 M74 36 L80 13 M77 25 L89 19 M76 31 L87 31" stroke="${twig}" stroke-width="4.2" stroke-linecap="round" fill="none"/>
      <ellipse cx="34" cy="48" rx="9" ry="5.5" transform="rotate(-28 34 48)" fill="#c98650"/><ellipse cx="86" cy="48" rx="9" ry="5.5" transform="rotate(28 86 48)" fill="#c98650"/>
      <g class="arm-l" style="transform-origin:34px 96px"><ellipse cx="28" cy="106" rx="7" ry="12" transform="rotate(18 28 106)" fill="#b9743c"/><ellipse cx="25" cy="116" rx="5" ry="3.5" fill="#5a3418"/></g>
      <ellipse cx="60" cy="112" rx="28" ry="30" fill="#b9743c"/><ellipse cx="60" cy="116" rx="17" ry="20" fill="#f3d9b5"/>
      <circle cx="60" cy="57" r="24" fill="#c98650"/><ellipse cx="60" cy="67" rx="12" ry="9" fill="#f3d9b5"/><circle cx="60" cy="63" r="5" fill="#e53a3a"/><circle cx="58.5" cy="61.5" r="1.3" fill="#fff" opacity=".7"/>${face({ my: 71 })}
      <g class="arm-r" style="transform-origin:86px 96px"><ellipse cx="92" cy="106" rx="7" ry="12" transform="rotate(-18 92 106)" fill="#b9743c"/><ellipse cx="95" cy="116" rx="5" ry="3.5" fill="#5a3418"/></g>`,
    cat: () => `<path d="M86 128 Q116 122 108 90" stroke="#eadfea" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M86 128 Q116 122 108 90" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round"/>
      <g class="arm-l" style="transform-origin:34px 96px"><ellipse cx="30" cy="108" rx="7" ry="12" transform="rotate(16 30 108)" fill="#fff" stroke="#eadfea" stroke-width="1.5"/></g>
      <ellipse cx="60" cy="112" rx="27" ry="30" fill="#fff" stroke="#eadfea" stroke-width="2"/>
      <path d="M35 46 L37 19 L55 34 Z" fill="#fff" stroke="#eadfea" stroke-width="2" stroke-linejoin="round"/><path d="M40 39 L41 27 L50 34 Z" fill="#ffb6c9"/>
      <path d="M85 46 L83 19 L65 34 Z" fill="#fff" stroke="#eadfea" stroke-width="2" stroke-linejoin="round"/><path d="M80 39 L79 27 L70 34 Z" fill="#ffb6c9"/>
      <circle cx="60" cy="57" r="26" fill="#fff" stroke="#eadfea" stroke-width="2"/>${face({ ec: '#3f82e0', er: 4.2, my: 69 })}
      <path d="M57 61 L63 61 L60 65 Z" fill="#ff8fab"/><path d="M40 62 L24 59 M40 66 L24 68 M80 62 L96 59 M80 66 L96 68" stroke="#cdbfd0" stroke-width="1.5" stroke-linecap="round"/>
      <g class="arm-r" style="transform-origin:86px 96px"><ellipse cx="90" cy="108" rx="7" ry="12" transform="rotate(-16 90 108)" fill="#fff" stroke="#eadfea" stroke-width="1.5"/></g>`,
    fairy: () => `<g class="wings"><ellipse cx="30" cy="82" rx="19" ry="30" transform="rotate(-24 30 82)" fill="#bfe9ff" opacity=".75"/><ellipse cx="90" cy="82" rx="19" ry="30" transform="rotate(24 90 82)" fill="#bfe9ff" opacity=".75"/><ellipse cx="34" cy="104" rx="11" ry="17" transform="rotate(-20 34 104)" fill="#e0c9ff" opacity=".7"/><ellipse cx="86" cy="104" rx="11" ry="17" transform="rotate(20 86 104)" fill="#e0c9ff" opacity=".7"/></g>
      <path d="M42 84 Q60 78 78 84 L97 137 Q60 149 23 137 Z" fill="#ff8fd0"/><path d="M44 92 Q60 99 76 92" stroke="#fff" stroke-width="3" fill="none" opacity=".8"/>
      <circle cx="36" cy="124" r="2" fill="#fff"/><circle cx="60" cy="130" r="2" fill="#fff"/><circle cx="84" cy="123" r="2" fill="#fff"/>
      <g class="arm-l" style="transform-origin:42px 92px"><path d="M42 92 L26 104" stroke="#ffdcc0" stroke-width="6" stroke-linecap="round"/></g>
      <circle cx="60" cy="52" r="26" fill="#f2b233"/><circle cx="60" cy="27" r="9" fill="#f2b233"/>
      <circle cx="60" cy="57" r="22" fill="#ffdcc0"/><path d="M38 54 Q43 33 60 33 Q77 33 82 54 Q70 44 60 44 Q50 44 38 54 Z" fill="#f2b233"/>${face({ er: 3.4, my: 67 })}
      <g class="arm-r" style="transform-origin:80px 92px"><path d="M80 92 L100 77" stroke="#ffdcc0" stroke-width="6" stroke-linecap="round"/><path d="M100 77 L108 63" stroke="#8a5a2b" stroke-width="2.6" stroke-linecap="round"/><path d="M108 55 l2.4 5 5.4.6-4 3.8 1 5.4-4.8-2.7-4.8 2.7 1-5.4-4-3.8 5.4-.6z" fill="#ffe27a"/></g>`
  };
  const CROWN_DY = { snowman: -2, deer: 3, cat: -2, fairy: 1 };
  const FT = (fit, k, cx, cy) => { const f = fit && fit[k]; return f ? `translate(${f.dx} ${f.dy}) translate(${cx} ${cy}) rotate(${f.r || 0}) scale(${f.s}) translate(${-cx} ${-cy})` : ''; };
  function accs(type, o, fit) {
    let s = '';
    if (o && o.scarf) s += `<g class="acc" transform="${FT(fit, 'scarf', 60, 88)}"><path d="M37 80 Q60 96 83 80 L84 90 Q60 106 36 90 Z" fill="#e5383b"/><path d="M40 84 Q60 98 80 84" stroke="#fff" stroke-width="2" fill="none" opacity=".5"/><path d="M70 94 L80 118 L66 115 Z" fill="#c9262a"/></g>`;
    if (o && o.glasses) s += `<g class="acc" transform="${FT(fit, 'glasses', 60, 52)}"><rect x="38" y="45.5" width="20" height="13" rx="5.5" fill="#15162c"/><rect x="62" y="45.5" width="20" height="13" rx="5.5" fill="#15162c"/><path d="M58 50 H62" stroke="#15162c" stroke-width="2.6"/><path d="M42 48 l6 0 M66 48 l6 0" stroke="#7fd4ff" stroke-width="2" stroke-linecap="round" opacity=".8"/></g>`;
    if (o && o.crown) s += `<g class="acc" transform="translate(0 ${CROWN_DY[type] || 0}) ${FT(fit, 'crown', 60, 37)}"><path d="M40 37 L43 19 L52 29 L60 14 L68 29 L77 19 L80 37 Z" fill="#ffd23f" stroke="#c9961a" stroke-width="1.6" stroke-linejoin="round"/><rect x="40" y="33" width="40" height="6" rx="2" fill="#ffc21a" stroke="#c9961a" stroke-width="1.2"/><circle cx="60" cy="25" r="2.3" fill="#e5383b"/><circle cx="50" cy="35.5" r="1.6" fill="#5ac8fa"/><circle cx="70" cy="35.5" r="1.6" fill="#5ac8fa"/></g>`;
    return s;
  }
  function renderPet(type, outfit) {
    if (P.pngOk && P.png) {                                    // 3D shaffof PNG qahramon: aksessuarlar rasm ustida, u bilan birga harakatlanadi
      return `<div class="pet-png"><img src="${esc(P.png)}" alt="" draggable="false"><svg class="pet-acc" viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg">${accs('png', outfit, PNG_FIT)}</svg></div>`;
    }
    const t = BODY[type] ? type : 'snowman';
    return `<svg class="pet-svg" viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg"><ellipse cx="60" cy="145" rx="30" ry="5" fill="rgba(0,0,0,.25)"/><g class="pet-body">${BODY[t]()}${accs(t, outfit)}</g></svg>`;
  }
  const checkImg = url => new Promise(res => {
    if (!/^(https:\/\/[^\s"'<>]+|\/[^\s"'<>\/][^\s"'<>]*)\.(png|webp)(\?[^\s"'<>]*)?$/i.test(url || '')) return res(false);   // https havola yoki ilovaning o'z fayli (/pet.png)
    const im = new Image(); const t = setTimeout(() => res(false), 7000);
    im.onload = () => { clearTimeout(t); res(true); }; im.onerror = () => { clearTimeout(t); res(false); }; im.src = url;
  });

  /* ===================== 🧩 DOM ===================== */
  const layer = () => $('#petLayer');
  const mkPet = (id, cls) => {
    const el = document.createElement('div'); el.className = 'pet ' + (cls || ''); el.id = id;
    el.innerHTML = '<div class="pet-bubble"></div><div class="pet-flip"><div class="pet-inner"></div></div>';
    layer().appendChild(el); return el;
  };
  const myEl = () => $('#petMe'), frEl = () => $('#petFriend');
  /* ---------- 🧊 3D rejim (Three.js): bor bo'lsa — haqiqiy 3D qorbola, bo'lmasa PNG/SVG ---------- */
  const is3d = () => { if (P.mode3d === undefined) { try { P.mode3d = !!(window.Pet3D && Pet3D.ready()); } catch (e) { P.mode3d = false; } } return P.mode3d; };
  function paint(el, type, outfit) {
    const inner = el.querySelector('.pet-inner');
    if (is3d()) {
      if (!el._p3d) { try { inner.innerHTML = ''; el._p3d = Pet3D.create(inner, { outfit }); el.classList.add('is3d'); } catch (e) { console.error('3D yaratilmadi:', e); P.mode3d = false; el._p3d = null; } }
      if (el._p3d) { el._p3d.setOutfit(outfit || {}); return; }
    }
    inner.innerHTML = renderPet(type, outfit);
  }
  function killPet(el) { if (!el) return; if (el._p3d) { try { el._p3d.dispose(); } catch (e) {} el._p3d = null; } el.remove(); }
  const waveOn = el => { el.classList.add('waving'); el._p3d && el._p3d.play('wave', 2500); };
  function setX(el, pct, ms) {
    el.style.transition = ms ? `left ${ms}ms ease` : 'none';
    el.style.left = pct + '%';
  }
  function face_(el, dir) { if (el._p3d) return el._p3d.face(dir); el.querySelector('.pet-flip').style.transform = `scaleX(${dir})`; }
  function walkTo(el, pct, ms, cb) {
    const from = parseFloat(el.style.left) || 0; if (Math.abs(from - pct) < 1) return cb && cb();
    face_(el, pct >= from ? 1 : -1);
    el.classList.add('walking'); el._p3d && el._p3d.walk(true); setX(el, pct, ms);
    clearTimeout(el._wt); el._wt = setTimeout(() => { el.classList.remove('walking'); if (el._p3d) { el._p3d.walk(false); el._p3d.face(0); } cb && cb(); }, ms + 60);   // burilgan yuzi saqlanadi
  }
  function say(el, text, ms, tap, silent) {
    const b = el.querySelector('.pet-bubble'); if (!b) return;
    b.textContent = text; b.classList.toggle('tap', !!tap); b._tap = !!tap;
    const stage = layer().getBoundingClientRect(), r = el.getBoundingClientRect(), half = 100;
    const cx = r.left + r.width / 2; let bx = 0;
    if (cx - half < stage.left + 8) bx = stage.left + 8 - (cx - half); else if (cx + half > stage.right - 8) bx = stage.right - 8 - (cx + half);
    b.style.setProperty('--bx', bx + 'px'); b.classList.add('show'); P.lastSay = Date.now();
    if (el.id === 'petMe' && !silent) SFX.play('talk');
    clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), ms || 4000);
  }
  const ANTICS = { 'pet-jump': 800, 'pet-wiggle': 1300, 'pet-spin': 900, 'pet-dance': 1900 };
  function anim(el, cls, ms) { if (el._p3d) { el._p3d.play({ 'pet-jump': 'jump', 'pet-spin': 'spin', 'pet-wiggle': 'laugh', 'pet-dance': 'dance' }[cls] || 'jump'); return; } const t = el.querySelector('.pet-inner'); if (!t) return; Object.keys(ANTICS).forEach(c => t.classList.remove(c)); void t.offsetWidth; t.classList.add(cls); clearTimeout(t._at); t._at = setTimeout(() => t.classList.remove(cls), ms || ANTICS[cls] || 900); }
  const antic = el => { const c = pick(Object.keys(ANTICS)); anim(el, c, ANTICS[c]); };
  function hearts(el, n) {
    const L = layer(), r = el.getBoundingClientRect(), s = L.getBoundingClientRect(), cx = r.left - s.left + r.width / 2, bt = s.bottom - r.bottom + r.height * .65;
    for (let i = 0; i < (n || 9); i++) {
      const h = document.createElement('span'); h.className = 'pet-heart'; h.textContent = pick(['❤️', '💖', '💕', '✨', '💗']);
      h.style.left = (cx - 9) + 'px'; h.style.bottom = bt + 'px'; h.style.setProperty('--dx', rnd(-70, 70) + 'px'); h.style.setProperty('--dy', rnd(-130, -50) + 'px');
      L.appendChild(h); setTimeout(() => h.remove(), 1300);
    }
  }
  function floatText(el, txt) {
    const L = layer(), r = el.getBoundingClientRect(), s = L.getBoundingClientRect();
    const f = document.createElement('div'); f.className = 'pet-float'; f.textContent = txt;
    f.style.left = (r.left - s.left + r.width / 2) + 'px'; f.style.bottom = (s.bottom - r.top - 6) + 'px'; L.appendChild(f); setTimeout(() => f.remove(), 1900);
  }

  /* ===================== 🧠 KAYFIYAT / ENERGIYA ===================== */
  const energyNow = () => Math.max(0, Math.min(100, Math.round(P.e - Math.floor((Date.now() - P.eAt) / 1200000))));
  const mood = e => e >= 70 ? "Zo'r kayfiyat 😄" : e >= 40 ? 'Yaxshi 🙂' : e >= 15 ? 'Och qoldim 🥺' : 'Juda och 😢';
  function refreshCard() {
    const c = $('#petCard'); if (!c || !P.d) return;
    const e = energyNow(), em = (TYPES[P.d.type] || TYPES.snowman)[0];
    const set = (id, fn) => { const x = $(id); if (x) fn(x); };
    set('#ptEmoji', x => x.textContent = em); set('#ptMood', x => x.textContent = mood(e));
    set('#ptFill', x => { x.style.width = e + '%'; x.classList.toggle('low', e < 25); }); set('#ptPct', x => x.textContent = `❤️ Kayfiyat / Energiya ${e}%`);
    set('#ptSnd', x => x.textContent = SFX.on ? '🔊' : '🔇');
    const me3 = myEl(); if (me3 && me3._p3d && P.mode === 'own') me3._p3d.cry(e < 30);       // energiya 30% dan tushsa — yig'laydi
  }
  function buildCard() {
    let c = $('#petCard'); const own = P.mode === 'own';
    const host = $('#homeInfo') ? $('#homeInfo').parentNode : $('.sheet2'); if (!host) return;
    if (!c) { c = document.createElement('div'); c.id = 'petCard'; c.className = 'pt-card'; const hi = $('#homeInfo'); hi && hi.nextSibling ? host.insertBefore(c, hi.nextSibling) : host.appendChild(c); }
    if (own) {
      c.innerHTML = `<div class="pt-row"><div class="pt-name"><span id="ptEmoji">⛄</span> Mening qahramonim<small id="ptMood"></small></div><button class="pt-snd" id="ptSnd" aria-label="Ovoz">🔊</button></div>
        <div class="pt-bar"><div class="pt-fill" id="ptFill"></div><span id="ptPct"></span></div>
        <div class="pt-btns${is3d() ? ' four' : (P.pngOk ? ' two' : '')}"><button class="pt-b" data-p="feed">🍪 Shirinlik</button><button class="pt-b" data-p="dress">👑 Kiyintirish</button>${is3d() ? '<button class="pt-b" data-p="view3d">🔄 3D aylantirish</button><button class="pt-b" data-p="cry">😢 Yig\'latish</button>' : (P.pngOk ? '' : '<button class="pt-b" data-p="pick">🐾 Qahramon</button>')}</div>`;
    } else {
      const nm = (cur && cur.ow && cur.ow.name) || "do'stingiz";
      c.innerHTML = `<div class="pt-row"><div class="pt-name"><span id="ptEmoji">${(TYPES[(P.d || {}).type] || TYPES.snowman)[0]}</span> Qahramoningiz mehmonda<small>${esc(nm)}ning archasida</small></div><button class="pt-snd" id="ptSnd" aria-label="Ovoz">🔊</button></div>
        <div class="pt-btns one" style="margin-top:10px"><button class="pt-b main" data-p="greet">🎁 Qahramon orqali tabrik yuborish</button></div>`;
    }
    refreshCard();
  }

  /* ===================== 🚶 YURISH (Autonomous) ===================== */
  const canAct = () => P.mounted && homeActive() && !P.busy && !P.modal && !document.hidden;
  function roam() {
    clearTimeout(P.walkT);
    P.walkT = setTimeout(() => {
      const el = myEl();
      if (el && canAct()) {
        const lo = P.mode === 'visit' ? 8 : 18, hi = P.mode === 'visit' ? 40 : 66;
        let x = rnd(lo, hi), g = 0; while (Math.abs(x - P.x) < 12 && g++ < 6) x = rnd(lo, hi);
        P.x = x; walkTo(el, x, 3000, () => { if (canAct()) antic(el); });
      }
      roam();
    }, rnd(4000, 6000));
  }
  /* ---------- 💬 20 xil gap: takrorlanmaydi (aralashtirilgan "xalta"), har 9 soniyada va har bosilganda ---------- */
  const outfitOf = () => (P.d && P.d.outfit) || {};
  const AD = () => (window.__adapt && window.__adapt.data) || null;        // 🧠 xarakter pasporti (userDNA)
  const PHRASES = [
    { id: 'dna_style', t: () => `👗 Siz yoqtirgan${AD().suggestion.size ? ' ' + AD().suggestion.size + ' o‘lchamda' : ''} yangi libos bor: «${AD().suggestion.name}»! Ko'ramizmi?`, ok: () => !!(AD() && AD().suggestion), act: () => { const s = AD().suggestion; window.shopOpen && window.shopOpen('', s.pid); } },
    { id: 'dna_comp', t: () => `🏆 1-o'ringa atigi ${AD().top.power - (meData.power || 0)} ball qoldi! Baraka va o'yinlar bilan quvib yetamizmi?`, ok: () => !!(AD() && AD().type === 'COMPETITOR' && AD().top && !AD().top.mine && AD().top.power > (meData.power || 0)), act: 'baraka' },
    { id: 'dna_comp1', t: () => `👑 Hozir 1-o'rindasan! Uni saqlab qolamiz — bugun yana bitta o'yin?`, ok: () => !!(AD() && AD().type === 'COMPETITOR' && AD().top && AD().top.mine), act: 'rank' },
    { id: 'dna_rom1', t: () => `🌙 Har kechaning o'z sirdoshi bo'ladi... Bugun kimgadir iliq bir so'z yozsang-chi? 💌`, ok: () => !!(AD() && AD().type === 'ROMANTIC'), act: 'rank' },
    { id: 'dna_rom2', t: () => `✨ Yulduzlar ham ba'zan jim turadi — qalbingdagini maktubga tushir, kimdir uni kutayotgandir 💌`, ok: () => !!(AD() && AD().type === 'ROMANTIC'), act: 'rank' },
    { id: 'dna_fash', t: () => `🧵 Didingni bilaman — do'kondagi yangi liboslarni birga ko'rib chiqamizmi?`, ok: () => !!(AD() && AD().type === 'FASHIONISTA' && !AD().suggestion), act: 'shop' },
    { id: 'rank1', t: () => `👑 Sen hozir reytingda 1-o'rindasan! Uni saqlab qolamizmi?`, ok: () => cur && cur.rank === 1, act: 'rank' },
    { id: 'rank', t: () => `🏆 Hozir reytingda ${cur.rank}-o'rindasan. Do'stlaringni taklif qilsak, yuqoriga chiqamiz!`, ok: () => cur && cur.rank > 1, act: 'share' },
    { id: 'letters', t: () => `💌 Archangda ${cur.lt.length} ta maktub bor! Ochib ko'ramizmi?`, ok: () => cur && cur.lt && cur.lt.length > 0 },
    { id: 'wrote', t: () => `💌 Do'stlaring archasiga maktub qoldirib ko'r — ular juda quvonadi!`, act: 'rank' },
    { id: 'hungry', t: () => `🥺 Qornim biroz ochdi... Menga muzqaymoq olib bersang, senga darrov +20 reyting bali yig'ib beraman!`, ok: () => energyNow() < 60 && P.rewardLeft > 0, act: 'feed' },
    { id: 'hungry2', t: () => `🥺 Qornim ochdi... Bitta shirinlik berasanmi?`, ok: () => energyNow() < 60 && P.rewardLeft <= 0, act: 'feed' },
    { id: 'treat', t: () => `🍦 Shirinlik yeyishni juda yaxshi ko'raman! Yana bittasi bo'lsa, quvonardim.`, ok: () => energyNow() >= 60, act: 'feed' },
    { id: 'stars', t: () => `⭐ Yulduzlaring ko'paysa, menga shirinlik olib berasan-a?`, act: 'feed' },
    { id: 'shop', t: () => `👗 Do'konda chiroyli liboslar bor! Yur, birga ko'rib kelamiz, senga juda yarashadi ✨`, act: 'shop' },
    { id: 'scarf', t: () => `❄️ Brrr, biroz sovqotdim... Ustimga qizil sharf kiydirib qo'yasanmi?`, ok: () => !outfitOf().scarf, act: 'dress' },
    { id: 'crown', t: () => `👑 Menga oltin toj yarashadimi? Kiydirib ko'rasanmi?`, ok: () => !outfitOf().crown, act: 'dress' },
    { id: 'glasses', t: () => `😎 Quyosh ko'zoynagi bilan zo'r ko'rinaman-a? Kiydirib ko'r!`, ok: () => !outfitOf().glasses, act: 'dress' },
    { id: 'visit', t: () => `🎁 Do'stingning archasiga mehmonga boramizmi? Men ham sen bilan borib salomlashib kelaman!`, act: 'rank' },
    { id: 'baraka', t: () => `🎡 Bugungi Baraka Qutisini ochdingmi? Ichidan ball, bezak yoki hikmat chiqishi mumkin!`, act: 'baraka' },
    { id: 'tickle', t: () => `😄 Qitiqlama! Yana bir marta bossang, ba'zan senga yashirin yulduz topib beraman ⭐` },
    { id: 'invite', t: () => `👀 Do'stlaringni taklif qil — birgalikda reytingda yuqoriga chiqamiz!`, act: 'share' },
    { id: 'quests', t: () => `🎯 Kunlik vazifalarga bir qarab ko'rdingmi? Sovg'alar kutayotgan bo'lishi mumkin!`, act: 'quests' },
    { id: 'dance', t: () => `🕺 Hozir raqsga tushsam-chi? Qara!`, dance: true },
    { id: 'pretty', t: () => `✨ Archang juda chiroyli bo'libdi! Ko'rib quvonib ketdim.` },
    { id: 'mood', t: () => `😊 Bugun kayfiyating qanday? Men sen bilan bo'lganimdan xursandman!` }
  ];
  function nextPhrase() {
    const okAll = PHRASES.filter(p => { try { return !p.ok || p.ok(); } catch (e) { return false; } });
    if (!P.bag.length) P.bag = okAll.map(p => p.id).sort(() => Math.random() - .5);          // hammasi aytilguncha qaytarilmaydi
    let id; do { id = P.bag.pop(); } while (id && !okAll.find(p => p.id === id) && P.bag.length);
    let p = okAll.find(x => x.id === id) || pick(okAll);
    if (p.id === P.lastPhrase && okAll.length > 1) p = pick(okAll.filter(x => x.id !== P.lastPhrase));
    P.lastPhrase = p.id; return p;
  }
  function speak() {
    const el = myEl(), p = nextPhrase(); if (!el || !p) return;
    say(el, p.t(), 5200, !!p.act); el.querySelector('.pet-bubble')._act = p.act || null;
    if (p.dance) setTimeout(() => canAct() && anim(el, 'pet-dance', 1900), 600);
  }
  function doAct(a) {
    try {
      if (typeof a === 'function') return a();
      if (a === 'baraka') openBaraka(); else if (a === 'shop') window.shopOpen && window.shopOpen(); else if (a === 'feed') feedModal(); else if (a === 'dress') dressModal();
      else if (a === 'share') { const b = $('#btnShareFriends'); b && b.click(); } else if (a === 'rank') rankView(); else if (a === 'quests') { const b = $('#btnQuests'); b && b.click(); }
    } catch (e) {}
  }
  setInterval(() => { if (canAct() && P.mode === 'own' && Date.now() - P.lastSay > 8500) speak(); }, 9000);
  setInterval(refreshCard, 30000);

  /* ===================== 👆 BOSILGANDA REAKSIYA ===================== */
  let lastPoke = 0;
  async function onTap(el) {
    if (P.busy) return;
    P.lastTouch = Date.now(); haptic('medium');
    if (el._p3d) { if (el._p3d.dragged()) return; el._p3d.play(el.id === 'petFriend' ? 'wave' : 'laugh'); } else anim(el, pick(['pet-jump', 'pet-spin', 'pet-wiggle', 'pet-dance']));
    hearts(el, 9); SFX.play('giggle');
    if (el.id === 'petFriend') { say(el, pick(['Xush kelibsiz! 🎄', 'Salom! 👋', 'Qalaysiz? ✨']), 2600, false, true); return; }
    const p = nextPhrase(); say(el, p.t(), 4200, !!p.act, true); el.querySelector('.pet-bubble')._act = p.act || null;
    const now = Date.now(); if (now - lastPoke < 2600) return; lastPoke = now;
    const r = await api('/api/pet/poke', 'POST', {});
    if (r && r.granted) { say(el, `Senga +${r.granted} Yulduz topib oldim! ⭐`, 3600, false, true); floatText(el, `+${r.granted} ⭐`); try { meData.stars = r.stars; setStarsUI(); } catch (e) {} }
  }

  /* ===================== 🍪 OVQATLANTIRISH / 👑 KIYINTIRISH / 🐾 TANLASH ===================== */
  function modal(html, onClick) {
    closeModal(); const m = document.createElement('div'); m.className = 'pt-modal'; m.innerHTML = '<div class="pt-sheet">' + html + '</div>';
    m.addEventListener('click', e => { if (e.target === m) return closeModal(); const b = e.target.closest('[data-m]'); if (b && onClick) onClick(b.dataset.m, b, m); });
    document.body.appendChild(m); P.modal = m; return m;
  }
  function closeModal() { if (P.v3) { try { P.v3.dispose(); } catch (e) {} P.v3 = null; } if (P.modal) { P.modal.remove(); P.modal = null; } }

  function feedModal() {
    const F = P.foods || {}, left = P.rewardLeft;
    modal(`<h3>🍪 Shirinlik berish</h3><p>Hisobingizda: <b>${P.stars} ⭐</b>. ${left > 0 ? `Bugun yana ${left} marta <b>+20 reyting bali</b> olasiz.` : "Bugungi +20 reyting bonusi tugadi, lekin qahramon baribir quvonadi."}</p>
      ${Object.entries(F).map(([k, f]) => `<div class="pt-item"><span class="ic">${f.icon}</span><div class="tx">${esc(f.name)}<small>+${f.gain}% energiya</small></div><button class="pt-b main" data-m="feed" data-k="${esc(k)}" ${P.stars >= f.cost ? '' : 'disabled'}>${f.cost} ⭐</button></div>`).join('')}
      <button class="pt-b" data-m="close">Yopish</button>`, async (a, b) => {
      if (a === 'close') return closeModal();
      if (a !== 'feed') return;
      b.disabled = true; const r = await api('/api/pet/feed', 'POST', { food: b.dataset.k });
      if (!r.ok) { if (r.error) toast(r.error); b.disabled = false; return; }
      closeModal(); eat(r);
    });
  }
  async function eat(r) {
    const el = myEl(); if (!el) return; P.busy = true; P.lastTouch = Date.now();
    const rc = el.getBoundingClientRect(), sc = layer().getBoundingClientRect();
    const f = document.createElement('div'); f.className = 'pet-food'; f.textContent = r.food.icon; f.style.left = (rc.left - sc.left + rc.width / 2 - 15) + 'px'; f.style.bottom = (sc.bottom - rc.top - 70) + 'px';
    layer().appendChild(f); setTimeout(() => f.remove(), 700);
    await delay(550); el.classList.add('eating'); el._p3d && el._p3d.play('eat'); SFX.play('chew'); say(el, 'Nyam-nyam! Mazali! 😋', 2600);
    P.e = r.energy; P.eAt = Date.now(); P.stars = r.stars; P.rewardLeft = r.rewardLeft; refreshCard();
    try { meData.stars = r.stars; if (r.reward) meData.power = r.power; setStarsUI(); } catch (e) {}
    await delay(1300); hearts(el, 7); haptic('medium');
    if (r.reward) floatText(el, `+${r.reward} reyting bali 🏆`);
    await delay(900); el.classList.remove('eating'); P.busy = false;
  }
  function dressModal() {
    const o = P.d.outfit || {};
    modal(`<h3>👑 Kiyintirish</h3><p>Qahramoningizga aksessuar kiydiring — Archa tagida chiroyli ko'rinadi.${P.d.type === 'custom' ? ' (Maxsus rasm bilan aksessuarlar ko‘rinmaydi)' : ''}</p>
      ${ACCS.map(([k, ic, nm]) => `<div class="pt-item${o[k] ? ' on' : ''}"><span class="ic">${ic}</span><div class="tx">${esc(nm)}<small>${o[k] ? 'Kiyilgan' : 'Kiyilmagan'}</small></div><button class="pt-b main" data-m="acc" data-k="${k}" data-on="${o[k] ? 0 : 1}">${o[k] ? 'Yechish' : 'Kiydirish'}</button></div>`).join('')}
      <button class="pt-b" data-m="close">Tayyor</button>`, async (a, b) => {
      if (a === 'close') return closeModal();
      if (a !== 'acc') return;
      const r = await api('/api/pet/set', 'POST', { item: b.dataset.k, on: b.dataset.on === '1' });
      if (!r.ok) { if (r.error) toast(r.error); return; }
      P.d = { ...P.d, ...r.pet }; paint(myEl(), P.d.type, P.d.outfit); haptic('light'); SFX.play('giggle'); dressModal();
    });
  }
  /* ---------- 🔄 3D ko'rish oynasi: barmoq bilan 360° aylantirish + harakatlar ---------- */
  function view3dModal() {
    if (!is3d()) return;
    modal(`<h3>🔄 3D qahramon</h3><p>Barmog'ingiz bilan chapga yoki o'ngga sudrang — qahramon 360° silliq aylanadi.</p>
      <div id="pt3dBox" class="pt3d-box"></div>
      <div class="pt3d-btns"><button class="pt-b" data-m="a" data-k="walk">🚶 Yurish</button><button class="pt-b" data-m="a" data-k="wave">👋 Salom</button><button class="pt-b" data-m="a" data-k="dance">🕺 Raqs</button>
        <button class="pt-b" data-m="a" data-k="jump">🦘 Sakrash</button><button class="pt-b" data-m="a" data-k="laugh">😂 Kulish</button><button class="pt-b" data-m="a" data-k="cry">😢 Yig'lash</button></div>
      <button class="pt-b" data-m="close">Yopish</button>`, (a, b) => {
      if (a === 'close') return closeModal();
      const c = P.v3; if (a !== 'a' || !c) return;
      const k = b.dataset.k; haptic('light');
      if (k === 'walk') { c._w = !c._w; c.walk(c._w); b.textContent = c._w ? '⏹ To\'xta' : '🚶 Yurish'; return; }
      if (k === 'laugh' || k === 'jump') SFX.play('giggle'); else if (k === 'wave') SFX.play('talk'); else if (k === 'dance') SFX.play('hello');
      c.play(k, k === 'cry' ? 5000 : undefined);
    });
    try { P.v3 = Pet3D.create($('#pt3dBox'), { outfit: (P.d && P.d.outfit) || {}, viewer: true }); P.v3.face(0); } catch (e) { console.error(e); closeModal(); toast('3D ochilmadi'); }
  }
  function pickModal() {
    const list = ['snowman', 'deer', 'cat', 'fairy'].concat(P.pngOk ? ['custom'] : []);
    modal(`<h3>🐾 Qahramonni tanlang</h3><p>Sevimli qahramoningizni almashtiring.</p><div class="pt-grid">
      ${list.map(k => `<button class="pt-pick${P.d.type === k ? ' on' : ''}" data-m="type" data-k="${k}"><div class="pv">${renderPet(k, null)}</div><b>${TYPES[k][0]} ${esc(TYPES[k][1])}</b></button>`).join('')}</div>
      <button class="pt-b" data-m="close">Yopish</button>`, async (a, b) => {
      if (a === 'close') return closeModal();
      if (a !== 'type') return;
      const r = await api('/api/pet/set', 'POST', { type: b.dataset.k });
      if (!r.ok) { if (r.error) toast(r.error); return; }
      P.d = { ...P.d, ...r.pet }; paint(myEl(), P.d.type, P.d.outfit); buildCard(); closeModal(); anim(myEl(), 'pet-jump', 800); hearts(myEl(), 8); SFX.play('hello'); say(myEl(), `Salom! Men endi ${TYPES[P.d.type][1]}man! ✨`, 3200);
    });
  }

  /* ===================== 🤝 MEHMONGA BORISH VA TABRIK ===================== */
  async function setupVisit() {
    const oid = cur && cur.oid, nm = (cur && cur.ow && cur.ow.name) || "do'stim";
    const r = await api('/api/pet/of?uid=' + encodeURIComponent(oid));
    if (!cur || cur.oid !== oid || P.mode !== 'visit') return;
    let fe = frEl(); if (fe) killPet(fe);
    fe = mkPet('petFriend', 'friend');
    const fp = (r && r.ok && r.pet) || { type: 'snowman', outfit: {} };
    paint(fe, fp.type, fp.outfit); setX(fe, 68, 0); face_(fe, -1); if (!fe._p3d) fe.querySelector('.pet-flip').style.transform = 'scaleX(-1)';
    fe.querySelector('.pet-inner').addEventListener('click', () => onTap(fe));
    const me_ = myEl(); setX(me_, -22, 0); P.x = 30; face_(me_, 1); void me_.offsetWidth;
    SFX.play('hello'); haptic('light');
    walkTo(me_, 32, 2300, () => {                                      // do'stning archasiga yugurib kiradi
      waveOn(me_); waveOn(fe);
      say(me_, `Salom, ${nm.split(' ')[0]}! 👋`, 3200); setTimeout(() => say(fe, 'Xush kelibsiz! 🎄', 3000), 700);
      setTimeout(() => { me_.classList.remove('waving'); fe.classList.remove('waving'); }, 2600);
    });
  }
  async function greet() {
    if (P.busy || !cur || cur.own) return; P.busy = true;
    const r = await api('/api/pet/greet', 'POST', { to: cur.oid });
    if (!r.ok) { P.busy = false; if (r.error) toast(r.error); return; }
    const el = myEl(), fe = frEl(), nm = ((cur.ow && cur.ow.name) || "do'stingiz").split(' ')[0];
    walkTo(el, 46, 1500, () => {
      SFX.play('tada'); haptic('medium'); waveOn(el); hearts(el, 12); if (fe) { anim(fe, 'pet-jump', 800); hearts(fe, 8); }
      let g = $('#ptGreet'); if (g) g.remove();
      g = document.createElement('div'); g.id = 'ptGreet'; g.className = 'pt-greet';
      g.innerHTML = `<div class="gift">🎁</div><b>Tabrik! ✨</b><span>${esc(myName().split(' ')[0])}ning qahramoni sizga sovg‘a va tabrik qoldirdi</span>`;
      document.body.appendChild(g); requestAnimationFrame(() => g.classList.add('show'));
      say(el, `${nm}, bu senga! 🎁`, 3200);
      setTimeout(() => { g.classList.remove('show'); setTimeout(() => g.remove(), 400); el.classList.remove('waving'); P.busy = false; }, 3200);
      toast(r.delivered ? `✅ Tabrik ${nm}ning Telegramiga yuborildi` : "✅ Tabrik qoldirildi (do'stingiz botni yoqmagan bo'lishi mumkin)");
    });
  }

  /* ===================== 🔌 ULASH ===================== */
  function layerEnsure() {
    const st = $('#screen-home .stage'); if (!st) return false;
    if (!$('#petLayer')) { const L = document.createElement('div'); L.id = 'petLayer'; L.className = 'pet-layer'; st.appendChild(L); }
    return true;
  }
  async function load() {
    const r = await api('/api/pet/me'); if (!r.ok || !r.pet) return false;
    P.d = r.pet; P.png = ''; P.pngOk = false;
    for (const u of [r.customPng, CUSTOM_PET_PNG_URL]) { if (u && await checkImg(u)) { P.png = u; P.pngOk = true; break; } }   // avval admin havolasi; u xato bo'lsa — pet.png; u ham bo'lmasa — SVG
    if (!P.pngOk && CUSTOM_PET_PNG_URL && P.png !== CUSTOM_PET_PNG_URL) { P.png = CUSTOM_PET_PNG_URL; P.pngOk = await checkImg(P.png); }   // admin kiritgan havola xato bo'lsa — /pet.png P.stars = r.stars || 0; P.foods = r.foods || {}; P.rewardLeft = r.rewardLeft || 0; P.e = r.pet.energy; P.eAt = Date.now();
    return true;
  }
  async function mountOwn() {
    if (!layerEnsure()) return;
    if (!P.d && !(await load())) return;
    let el = myEl(); if (el) killPet(el); const f = frEl(); if (f) killPet(f);
    el = mkPet('petMe'); paint(el, P.d.type, P.d.outfit);
    el.querySelector('.pet-inner').addEventListener('click', () => onTap(el));
    el.querySelector('.pet-bubble').addEventListener('click', e => { const b = e.currentTarget; if (b._tap) { e.stopPropagation(); b.classList.remove('show'); doAct(b._act || 'baraka'); } });
    P.mounted = true; P.mode = 'own'; buildCard();
    setX(el, -24, 0); void el.offsetWidth; P.x = 36;
    SFX.play('hello');
    walkTo(el, 36, 3000, () => {                                       // chetdan yurib kiradi, qo'l silkitadi, salom beradi
      waveOn(el); setTimeout(() => el.classList.remove('waving'), 2400);
      say(el, `Salom, ${myName().split(' ')[0]}! Bugun kayfiyating zo'rmi? ✨`, 4800); P.lastTouch = Date.now();
    });
    roam();
  }
  function tick() {
    if (!homeActive() || typeof cur === 'undefined' || !cur) return;
    if (!layerEnsure()) return;
    const mode = cur.own ? 'own' : 'visit', key = mode + ':' + (cur.oid || '');
    if (P.key === key) return;
    const prev = P.mode; P.key = key;
    if (mode === 'own') {
      if (!P.mounted || prev !== 'own') {
        if (!P.mounted) mountOwn();
        else { const f = frEl(); if (f) killPet(f); P.mode = 'own'; buildCard(); setX(myEl(), 36, 0); P.x = 36; walkTo(myEl(), 40, 600); }
      }
    } else {
      const go = () => { P.mode = 'visit'; buildCard(); setupVisit(); };
      if (!P.mounted) { P.mode = 'visit'; (async () => { if (!P.d && !(await load())) return; layerEnsure(); const el = mkPet('petMe'); paint(el, P.d.type, P.d.outfit); el.querySelector('.pet-inner').addEventListener('click', () => onTap(el)); P.mounted = true; go(); roam(); })(); }
      else go();
    }
  }
  setInterval(tick, 700);

  document.addEventListener('click', e => {
    const b = e.target.closest('#petCard [data-p]'), s = e.target.closest('#ptSnd');
    if (s) { SFX.on = !SFX.on; try { localStorage.setItem('qa_pet_sfx', SFX.on ? '1' : '0'); } catch (x) {} refreshCard(); toast(SFX.on ? '🔊 Qahramon ovozi yoqildi' : '🔇 Qahramon ovozi o‘chirildi'); if (SFX.on) SFX.play('giggle'); return; }
    if (!b || !P.d) return;
    const a = b.dataset.p;
    if (a === 'feed') return feedModal(); if (a === 'dress') return dressModal(); if (a === 'pick') return pickModal(); if (a === 'greet') return greet(); if (a === 'view3d') return view3dModal(); if (a === 'cry') { const m3 = myEl(); if (m3 && m3._p3d) { m3._p3d.play('cry', 6000); say(m3, 'Huuu... 😢', 3000, false, true); } return; }
  });

  /* ---------- 👑 Admin: maxsus shaffof PNG qahramon (CUSTOM_PET_PNG_URL) ---------- */
  setInterval(() => {
    if (!window.__admin || !$('#screen-admin.active') || $('#admPetPng')) return;
    const ref = $('#admShop') || $('#admBroadcast') || $('#screen-admin .btn'); if (!ref) return;
    const b = document.createElement('button'); b.id = 'admPetPng'; b.className = 'btn gold'; b.textContent = '🐾 Qahramon PNG rasmi (CUSTOM_PET_PNG_URL)';
    b.onclick = () => {
      const m = modal(`<h3>🐾 Maxsus qahramon rasmi</h3><p>Shaffof fonli PNG rasmning to'g'ridan-to'g'ri havolasi (https://...). Rasmni ImgBB'ga yuklab, «Direct link» ni qo'ying. Bo'sh qoldirib saqlasangiz — o'chiriladi.</p>
        <input id="ptPngIn" class="pt-in" type="text" placeholder="https://i.ibb.co/.../qahramon.png" value="${esc(P.png || '')}"><button class="pt-b main" data-m="save">💾 Saqlash</button><button class="pt-b" data-m="close">Bekor qilish</button>`, async a => {
        if (a === 'close') return closeModal();
        if (a !== 'save') return;
        const r = await api('/api/pet/admin/png', 'POST', { url: ($('#ptPngIn').value || '').trim() });
        if (!r.ok) return toast(r.error || 'Saqlanmadi');
        P.png = ''; P.pngOk = false; for (const u of [r.url, CUSTOM_PET_PNG_URL]) { if (u && await checkImg(u)) { P.png = u; P.pngOk = true; break; } } if (r.url && !P.pngOk) toast("Havola rasm emas yoki ochilmadi — SVG qahramon ishlatiladi", true); toast(r.url ? '✅ Maxsus qahramon rasmi saqlandi' : "🗑 Maxsus rasm o'chirildi"); closeModal();
        if (!P.png && P.d && P.d.type === 'custom') { await api('/api/pet/set', 'POST', { type: 'snowman' }); P.d.type = 'snowman'; }
        if (myEl() && P.d) { paint(myEl(), P.d.type, P.d.outfit); buildCard(); }
      });
    };
    ref.parentNode.insertBefore(b, ref.nextSibling);
  }, 1000);

  window.__pet = { ver: '2.1-png', P, SFX, speak, nextPhrase, PHRASES, antic };
})();
