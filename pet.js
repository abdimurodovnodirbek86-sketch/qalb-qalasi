/* ===== 🐾 TIRIK QAHRAMON (Pet) — klient moduli (app.js dan KEYIN yuklanadi) =====
   Ishlatadi: tg, me, meData, cur, apiX, toast, esc, haptic, setStarsUI, openBaraka, $, $$, show, window.__admin */
(function () {
  'use strict';
  const TYPES = { snowman: ['⛄', 'Quvnoq Qorbola'], deer: ['🦌', "Sehrli Bug‘ucha"], cat: ['🐱', 'Oq Mushukcha'], fairy: ['🧚‍♀️', 'Qalb Farishtasi'], custom: ['⭐', 'Maxsus qahramon'] };
  const ACCS = [['crown', '👑', 'Oltin Toj'], ['scarf', '🧣', 'Qizil Sharf'], ['glasses', '🕶️', "Quyosh Ko'zoynagi"]];
  const POKE = ['Qitiqlama! 😄', 'Xi-xi-xi, yana! 😆', "Seni yaxshi ko'raman! 💖", "Qani, o'ynaymizmi? 🎉", 'Voy, qitiqlading! 🤭', 'Ha-ha, mazza! ✨'];
  const P = { d: null, png: '', stars: 0, foods: {}, rewardLeft: 0, e: 70, eAt: Date.now(), x: 35, busy: false, lastTouch: Date.now(), lastNudge: 0, mode: null, friend: null, mounted: false, modal: null, walkT: null, hideT: null };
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
      if (this.ctx.state !== 'running') { this.pending = name; this.pendingAt = Date.now(); return; }   // brauzer birinchi bosishgacha kutadi
      try { this[name](); } catch (e) {}
    },
    hello() {                                                 // quvnoq "Salom!" jiringlashi
      const t = this.ctx.currentTime;
      [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * .1, .24, 'triangle', .22));
      this.tone(330, t + .46, .14, 'sawtooth', .07, 520); this.tone(440, t + .6, .22, 'sawtooth', .07, 700);
      [1568, 2093].forEach((f, i) => this.tone(f, t + .5 + i * .12, .4, 'sine', .08));
    },
    giggle() {                                                // "Xi-xi" kulgi + sehrli yulduzcha
      const t = this.ctx.currentTime;
      [760, 930, 780, 960, 840].forEach((f, i) => this.tone(f, t + i * .075, .07, 'square', .06, f * 1.25));
      [1568, 2093, 2637].forEach((f, i) => this.tone(f, t + .2 + i * .07, .5, 'sine', .1));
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
  document.addEventListener('pointerdown', () => {            // Telegram/brauzer ovozni faqat birinchi bosishdan keyin ochadi
    if (!SFX.on) return;
    SFX.ensure();
    if (SFX.pending && Date.now() - SFX.pendingAt < 20000 && SFX.ctx && SFX.ctx.state === 'running') { const n = SFX.pending; SFX.pending = null; try { SFX[n](); } catch (e) {} }
  }, { passive: true });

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
  function accs(type, o) {
    let s = '';
    if (o && o.scarf) s += '<g class="acc"><path d="M37 80 Q60 96 83 80 L84 90 Q60 106 36 90 Z" fill="#e5383b"/><path d="M40 84 Q60 98 80 84" stroke="#fff" stroke-width="2" fill="none" opacity=".5"/><path d="M70 94 L80 118 L66 115 Z" fill="#c9262a"/></g>';
    if (o && o.glasses) s += '<g class="acc"><rect x="38" y="45.5" width="20" height="13" rx="5.5" fill="#15162c"/><rect x="62" y="45.5" width="20" height="13" rx="5.5" fill="#15162c"/><path d="M58 50 H62" stroke="#15162c" stroke-width="2.6"/><path d="M42 48 l6 0 M66 48 l6 0" stroke="#7fd4ff" stroke-width="2" stroke-linecap="round" opacity=".8"/></g>';
    if (o && o.crown) s += `<g class="acc" transform="translate(0 ${CROWN_DY[type] || 0})"><path d="M40 37 L43 19 L52 29 L60 14 L68 29 L77 19 L80 37 Z" fill="#ffd23f" stroke="#c9961a" stroke-width="1.6" stroke-linejoin="round"/><rect x="40" y="33" width="40" height="6" rx="2" fill="#ffc21a" stroke="#c9961a" stroke-width="1.2"/><circle cx="60" cy="25" r="2.3" fill="#e5383b"/><circle cx="50" cy="35.5" r="1.6" fill="#5ac8fa"/><circle cx="70" cy="35.5" r="1.6" fill="#5ac8fa"/></g>`;
    return s;
  }
  function renderPet(type, outfit) {
    if (type === 'custom' && P.png) return `<img class="pet-img" src="${esc(P.png)}" alt="" draggable="false">`;
    const t = BODY[type] ? type : 'snowman';
    return `<svg class="pet-svg" viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg"><ellipse cx="60" cy="145" rx="30" ry="5" fill="rgba(0,0,0,.25)"/><g class="pet-body">${BODY[t]()}${accs(t, outfit)}</g></svg>`;
  }

  /* ===================== 🧩 DOM ===================== */
  const layer = () => $('#petLayer');
  const mkPet = (id, cls) => {
    const el = document.createElement('div'); el.className = 'pet ' + (cls || ''); el.id = id;
    el.innerHTML = '<div class="pet-bubble"></div><div class="pet-flip"><div class="pet-inner"></div></div>';
    layer().appendChild(el); return el;
  };
  const myEl = () => $('#petMe'), frEl = () => $('#petFriend');
  function paint(el, type, outfit) { el.querySelector('.pet-inner').innerHTML = renderPet(type, outfit); }
  function setX(el, pct, ms) {
    el.style.transition = ms ? `left ${ms}ms ease` : 'none';
    el.style.left = pct + '%';
  }
  function face_(el, dir) { el.querySelector('.pet-flip').style.transform = `scaleX(${dir})`; }
  function walkTo(el, pct, ms, cb) {
    const from = parseFloat(el.style.left) || 0; if (Math.abs(from - pct) < 1) return cb && cb();
    face_(el, pct >= from ? 1 : -1);
    el.classList.add('walking'); setX(el, pct, ms);
    clearTimeout(el._wt); el._wt = setTimeout(() => { el.classList.remove('walking'); face_(el, 1); cb && cb(); }, ms + 60);
  }
  function say(el, text, ms, tap) {
    const b = el.querySelector('.pet-bubble'); if (!b) return;
    b.textContent = text; b.classList.toggle('tap', !!tap); b._tap = !!tap;
    const stage = layer().getBoundingClientRect(), r = el.getBoundingClientRect(), half = 100;
    const cx = r.left + r.width / 2; let bx = 0;
    if (cx - half < stage.left + 8) bx = stage.left + 8 - (cx - half); else if (cx + half > stage.right - 8) bx = stage.right - 8 - (cx + half);
    b.style.setProperty('--bx', bx + 'px'); b.classList.add('show');
    clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), ms || 4000);
  }
  function anim(el, cls, ms) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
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
  }
  function buildCard() {
    let c = $('#petCard'); const own = P.mode === 'own';
    const host = $('#homeInfo') ? $('#homeInfo').parentNode : $('.sheet2'); if (!host) return;
    if (!c) { c = document.createElement('div'); c.id = 'petCard'; c.className = 'pt-card'; const hi = $('#homeInfo'); hi && hi.nextSibling ? host.insertBefore(c, hi.nextSibling) : host.appendChild(c); }
    if (own) {
      c.innerHTML = `<div class="pt-row"><div class="pt-name"><span id="ptEmoji">⛄</span> Mening qahramonim<small id="ptMood"></small></div><button class="pt-snd" id="ptSnd" aria-label="Ovoz">🔊</button></div>
        <div class="pt-bar"><div class="pt-fill" id="ptFill"></div><span id="ptPct"></span></div>
        <div class="pt-btns"><button class="pt-b" data-p="feed">🍪 Shirinlik berish</button><button class="pt-b" data-p="dress">👑 Kiyintirish</button><button class="pt-b" data-p="pick">🐾 Qahramon</button></div>`;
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
        P.x = x; walkTo(el, x, 3000);
      }
      roam();
    }, rnd(4000, 6000));
  }
  setInterval(() => {                                                  // 15 soniya tegilmasa — diqqatni tortadi
    const el = myEl(); if (!el || !canAct() || P.mode !== 'own') return;
    const now = Date.now(); if (now - P.lastTouch > 15000 && now - P.lastNudge > 30000) {
      P.lastNudge = now; say(el, 'Hey, shu yerdamisan? Baraka Qutisini ochamizmi? 🎁', 6500, true); hearts(el, 3);
    }
  }, 1000);
  setInterval(refreshCard, 30000);

  /* ===================== 👆 BOSILGANDA REAKSIYA ===================== */
  let lastPoke = 0;
  async function onTap(el) {
    if (P.busy) return;
    P.lastTouch = Date.now(); haptic('medium');
    anim(el, Math.random() < .5 ? 'jump' : 'spin', 850); hearts(el, 9); SFX.play('giggle');
    if (el.id === 'petFriend') { say(el, pick(['Xush kelibsiz! 🎄', 'Salom! 👋', 'Qalaysiz? ✨']), 2600); return; }
    say(el, pick(POKE), 2600);
    const now = Date.now(); if (now - lastPoke < 2600) return; lastPoke = now;
    const r = await api('/api/pet/poke', 'POST', {});
    if (r && r.granted) { say(el, `Senga +${r.granted} Yulduz topib oldim! ⭐`, 3600); floatText(el, `+${r.granted} ⭐`); try { meData.stars = r.stars; setStarsUI(); } catch (e) {} }
  }

  /* ===================== 🍪 OVQATLANTIRISH / 👑 KIYINTIRISH / 🐾 TANLASH ===================== */
  function modal(html, onClick) {
    closeModal(); const m = document.createElement('div'); m.className = 'pt-modal'; m.innerHTML = '<div class="pt-sheet">' + html + '</div>';
    m.addEventListener('click', e => { if (e.target === m) return closeModal(); const b = e.target.closest('[data-m]'); if (b && onClick) onClick(b.dataset.m, b, m); });
    document.body.appendChild(m); P.modal = m; return m;
  }
  function closeModal() { if (P.modal) { P.modal.remove(); P.modal = null; } }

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
    await delay(550); el.classList.add('eating'); SFX.play('chew'); say(el, 'Nyam-nyam! Mazali! 😋', 2600);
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
  function pickModal() {
    const list = ['snowman', 'deer', 'cat', 'fairy'].concat(P.png ? ['custom'] : []);
    modal(`<h3>🐾 Qahramonni tanlang</h3><p>Sevimli qahramoningizni almashtiring.</p><div class="pt-grid">
      ${list.map(k => `<button class="pt-pick${P.d.type === k ? ' on' : ''}" data-m="type" data-k="${k}"><div class="pv">${renderPet(k, null)}</div><b>${TYPES[k][0]} ${esc(TYPES[k][1])}</b></button>`).join('')}</div>
      <button class="pt-b" data-m="close">Yopish</button>`, async (a, b) => {
      if (a === 'close') return closeModal();
      if (a !== 'type') return;
      const r = await api('/api/pet/set', 'POST', { type: b.dataset.k });
      if (!r.ok) { if (r.error) toast(r.error); return; }
      P.d = { ...P.d, ...r.pet }; paint(myEl(), P.d.type, P.d.outfit); buildCard(); closeModal(); anim(myEl(), 'jump', 800); hearts(myEl(), 8); SFX.play('hello'); say(myEl(), `Salom! Men endi ${TYPES[P.d.type][1]}man! ✨`, 3200);
    });
  }

  /* ===================== 🤝 MEHMONGA BORISH VA TABRIK ===================== */
  async function setupVisit() {
    const oid = cur && cur.oid, nm = (cur && cur.ow && cur.ow.name) || "do'stim";
    const r = await api('/api/pet/of?uid=' + encodeURIComponent(oid));
    if (!cur || cur.oid !== oid || P.mode !== 'visit') return;
    let fe = frEl(); if (fe) fe.remove();
    fe = mkPet('petFriend', 'friend');
    const fp = (r && r.ok && r.pet) || { type: 'snowman', outfit: {} };
    if (r && r.customPng && !P.png) P.png = r.customPng;
    paint(fe, fp.type, fp.outfit); setX(fe, 68, 0); face_(fe, -1); fe.querySelector('.pet-flip').style.transform = 'scaleX(-1)';
    fe.querySelector('.pet-inner').addEventListener('click', () => onTap(fe));
    const me_ = myEl(); setX(me_, -22, 0); P.x = 30; face_(me_, 1); void me_.offsetWidth;
    SFX.play('hello'); haptic('light');
    walkTo(me_, 32, 2300, () => {                                      // do'stning archasiga yugurib kiradi
      me_.classList.add('waving'); fe.classList.add('waving');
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
      SFX.play('tada'); haptic('medium'); el.classList.add('waving'); hearts(el, 12); if (fe) { anim(fe, 'jump', 800); hearts(fe, 8); }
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
    P.d = r.pet; P.png = r.customPng || ''; P.stars = r.stars || 0; P.foods = r.foods || {}; P.rewardLeft = r.rewardLeft || 0; P.e = r.pet.energy; P.eAt = Date.now();
    return true;
  }
  async function mountOwn() {
    if (!layerEnsure()) return;
    if (!P.d && !(await load())) return;
    let el = myEl(); if (el) el.remove(); const f = frEl(); if (f) f.remove();
    el = mkPet('petMe'); paint(el, P.d.type, P.d.outfit);
    el.querySelector('.pet-inner').addEventListener('click', () => onTap(el));
    el.querySelector('.pet-bubble').addEventListener('click', e => { if (e.currentTarget._tap) { e.stopPropagation(); el.querySelector('.pet-bubble').classList.remove('show'); try { openBaraka(); } catch (x) {} } });
    P.mounted = true; P.mode = 'own'; buildCard();
    setX(el, -24, 0); void el.offsetWidth; P.x = 36;
    SFX.play('hello');
    walkTo(el, 36, 3000, () => {                                       // chetdan yurib kiradi, qo'l silkitadi, salom beradi
      el.classList.add('waving'); setTimeout(() => el.classList.remove('waving'), 2400);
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
        else { const f = frEl(); if (f) f.remove(); P.mode = 'own'; buildCard(); setX(myEl(), 36, 0); P.x = 36; walkTo(myEl(), 40, 600); }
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
    if (a === 'feed') return feedModal(); if (a === 'dress') return dressModal(); if (a === 'pick') return pickModal(); if (a === 'greet') return greet();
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
        P.png = r.url || ''; toast(r.url ? '✅ Maxsus qahramon rasmi saqlandi' : "🗑 Maxsus rasm o'chirildi"); closeModal();
        if (!P.png && P.d && P.d.type === 'custom') { await api('/api/pet/set', 'POST', { type: 'snowman' }); P.d.type = 'snowman'; }
        if (myEl() && P.d) paint(myEl(), P.d.type, P.d.outfit);
      });
    };
    ref.parentNode.insertBefore(b, ref.nextSibling);
  }, 1000);

  window.__pet = { P, SFX };
})();
