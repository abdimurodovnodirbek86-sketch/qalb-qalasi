/* ===== 🧊 HAQIQIY 3D QORBOLA (Three.js r128 / WebGL) =====
   index.html da Three.js (cdnjs) dan KEYIN, pet.js dan OLDIN yuklanadi.
   window.Pet3D.create(konteyner, { outfit, viewer }) → boshqaruvchi:
     walk(true|false) · face(-1|0|1) · play('wave'|'jump'|'spin'|'dance'|'laugh'|'eat'|'cry'|'walk', ms)
     cry(true|false) · setOutfit({crown,scarf,glasses}) · dragged() · dispose()
   WebGL yoki Three.js bo'lmasa Pet3D.ready() = false → ilova avtomatik 2D (PNG/SVG) rejimida ishlaydi. */
(function () {
  'use strict';
  const PI = Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
  const sstep = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  let _gl = null;
  function webglOk() {
    if (_gl !== null) return _gl;
    try { const c = document.createElement('canvas'); _gl = !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); } catch (e) { _gl = false; }
    return _gl;
  }
  const ready = () => !!(window.THREE && window.THREE.WebGLRenderer && window.THREE.Scene && webglOk());

  /* ===================== 🏗 MODEL: ierarxik 3D tuzilma ===================== */
  function build() {
    const THREE = window.THREE;
    const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8, metalness: 0 }, o || {}));
    const mat = {
      snow: M(0xf3f7ff, { roughness: 0.92 }), coal: M(0x1a1c26, { roughness: 0.35, metalness: 0.1 }), stick: M(0x6b4423, { roughness: 0.9 }),
      nose: M(0xff8a2b, { roughness: 0.55 }), eyeW: M(0xffffff, { roughness: 0.25 }), mouth: M(0x3a0c14, { roughness: 0.6 }), tongue: M(0xff7a93, { roughness: 0.6 }),
      tear: M(0x4fb4ff, { roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.9, emissive: 0x1a6fd0, emissiveIntensity: 0.4 }),
      gold: M(0xffc928, { roughness: 0.3, metalness: 0.55, emissive: 0x5a3a00, emissiveIntensity: 0.35, side: THREE.DoubleSide }),
      red: M(0xe5383b, { roughness: 0.85 }), red2: M(0xc9262a, { roughness: 0.85 }), glass: M(0x0e1022, { roughness: 0.12, metalness: 0.5 }),
      shine: new THREE.MeshBasicMaterial({ color: 0xffffff })
    };
    const geos = [];
    const G = g => { geos.push(g); return g; };
    const mesh = (geo, m, x, y, z) => { const o = new THREE.Mesh(G(geo), m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; return o; };
    const sph = (r, m, x, y, z, sx, sy, sz) => { const o = mesh(new THREE.SphereGeometry(r, 26, 18), m, x, y, z); if (sx !== undefined) o.scale.set(sx, sy, sz); return o; };
    const cyl = (rt, rb, h, m, x, y, z) => mesh(new THREE.CylinderGeometry(rt, rb, h, 12), m, x, y, z);

    const turn = new THREE.Group(), body = new THREE.Group(); turn.add(body);
    const belly = sph(0.56, mat.snow, 0, 0.98, 0, 1, 0.95, 1), chest = sph(0.43, mat.snow, 0, 1.62, 0);
    belly.receiveShadow = true; chest.receiveShadow = true; body.add(belly); body.add(chest);
    [[1.18, 0.545], [0.98, 0.557], [0.78, 0.55]].forEach(b => body.add(sph(0.045, mat.coal, 0, b[0], b[1])));      // 3 ta qora tugma

    /* --- 2 ta harakatlanuvchi oyoq (son bo'g'imi — soqqa, oyoq kafti — yassi shar) --- */
    const leg = s => {
      const p = new THREE.Group(); p.position.set(s * 0.22, 0.5, 0);
      p.add(cyl(0.11, 0.1, 0.38, mat.snow, 0, -0.19, 0)); p.add(sph(0.13, mat.snow, 0, -0.4, 0.07, 1, 0.6, 1.4)); return p;
    };
    const legL = leg(-1), legR = leg(1); body.add(legL); body.add(legR);

    /* --- shox-qo'llar: yelka bo'g'imi + barmoqlar --- */
    const arm = s => {
      const p = new THREE.Group(); p.position.set(s * 0.36, 1.72, 0);
      const st = cyl(0.02, 0.032, 0.72, mat.stick, s * 0.36, 0, 0); st.rotation.z = -s * PI / 2; p.add(st);
      [-0.6, 0, 0.6].forEach(f => {
        const dx = s * Math.cos(f), dy = Math.sin(f), fg = cyl(0.012, 0.018, 0.16, mat.stick, s * 0.72 + dx * 0.08, dy * 0.08, 0);
        fg.rotation.z = Math.atan2(-dx, dy); p.add(fg);
      });
      const tw = cyl(0.012, 0.02, 0.2, mat.stick, s * 0.28, 0.09, 0); tw.rotation.z = Math.atan2(-s * Math.cos(1.0), Math.sin(1.0)); p.add(tw);
      p.rotation.z = -s * 0.45; return p;
    };
    const armL = arm(-1), armR = arm(1); body.add(armL); body.add(armR);

    /* --- bosh va yuz --- */
    const R = 0.34, head = new THREE.Group(); head.position.set(0, 2.25, 0); body.add(head);
    const skull = sph(R, mat.snow, 0, 0, 0); skull.receiveShadow = true; head.add(skull);
    const eyes = [], pupils = [];
    [-1, 1].forEach(s => {
      const g = new THREE.Group(); g.position.set(s * 0.125, 0.075, 0.3);
      g.add(sph(0.072, mat.eyeW, 0, 0, 0, 1, 1, 0.55));
      const pu = sph(0.038, mat.coal, s * -0.005, 0, 0.04); g.add(pu); pupils.push(pu);
      g.add(sph(0.012, mat.shine, 0.012, 0.016, 0.076));
      head.add(g); eyes.push(g);
    });
    const brows = [-1, 1].map(s => { const b = mesh(new THREE.BoxGeometry(0.115, 0.022, 0.022), mat.coal, s * 0.125, 0.2, 0.25); head.add(b); return b; });
    const nose = mesh(new THREE.ConeGeometry(0.052, 0.28, 18), mat.nose, 0, -0.005, R + 0.12); nose.rotation.x = PI / 2; head.add(nose);
    const MY = -0.115, dots = [];
    for (let i = 0; i < 9; i++) { const d = sph(0.02, mat.coal, 0, MY, 0.32); head.add(d); dots.push(d); }
    const mouthO = sph(1, mat.mouth, 0, MY, 0.31, 0.1, 0.01, 0.05); head.add(mouthO);
    const tongue = sph(1, mat.tongue, 0, MY - 0.04, 0.318, 0.06, 0.03, 0.03); head.add(tongue);

    /* --- kiydiriladigan 3D aksessuarlar (bosh/bo'yin/ko'zga haqiqiy obyekt sifatida biriktirilgan) --- */
    const crown = new THREE.Group(); crown.position.set(0, 0.3, 0); crown.visible = false;
    const ring = mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.1, 24, 1, true), mat.gold, 0, 0.05, 0); crown.add(ring);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2, sp = mesh(new THREE.ConeGeometry(0.055, 0.17, 10), mat.gold, Math.sin(a) * 0.2, 0.17, Math.cos(a) * 0.2);
      sp.rotation.z = -Math.sin(a) * 0.12; sp.rotation.x = Math.cos(a) * 0.12; crown.add(sp);
      crown.add(sph(0.025, i % 2 ? mat.tear : mat.red, Math.sin(a) * 0.215, 0.06, Math.cos(a) * 0.215));
    }
    head.add(crown);
    const glasses = new THREE.Group(); glasses.visible = false;
    [-1, 1].forEach(s => {
      glasses.add(sph(0.105, mat.glass, s * 0.125, 0.075, 0.325, 1, 0.78, 0.32));
      glasses.add(sph(0.02, mat.shine, s * 0.125 - 0.03, 0.105, 0.352));
      const tm = mesh(new THREE.BoxGeometry(0.014, 0.014, 0.3), mat.glass, s * 0.235, 0.085, 0.18); tm.rotation.y = -s * 0.12; glasses.add(tm);
    });
    glasses.add(mesh(new THREE.BoxGeometry(0.06, 0.014, 0.014), mat.glass, 0, 0.09, 0.335)); head.add(glasses);
    const scarf = new THREE.Group(); scarf.visible = false;
    const tor = mesh(new THREE.TorusGeometry(0.28, 0.075, 12, 36), mat.red, 0, 1.97, 0); tor.rotation.x = PI / 2; scarf.add(tor);
    const t1 = mesh(new THREE.BoxGeometry(0.15, 0.42, 0.045), mat.red, 0.13, 1.74, 0.4); t1.rotation.z = 0.08; t1.rotation.x = -0.12; scarf.add(t1);
    const t2 = mesh(new THREE.BoxGeometry(0.13, 0.3, 0.04), mat.red2, 0.03, 1.78, 0.43); t2.rotation.z = -0.1; t2.rotation.x = -0.1; scarf.add(t2);
    body.add(scarf);

    /* --- ko'z yoshi tomchilari (particles) --- */
    const tears = [];
    for (let i = 0; i < 22; i++) { const t = sph(0.03, mat.tear, 0, 0, 0); t.visible = false; t.castShadow = false; body.add(t); tears.push({ m: t, age: 9, side: 1 }); }

    return { turn, body, belly, chest, head, legL, legR, armL, armR, eyes, pupils, brows, nose, dots, mouthO, tongue, crown, glasses, scarf, tears, MY, R, mat, geos };
  }

  /* ===================== 🎬 SAHNA, YORUG'LIK, HARAKAT ===================== */
  const instances = []; let raf = 0, lastTs = 0;
  const DUR = { wave: 2600, jump: 900, spin: 1000, dance: 2200, laugh: 1800, eat: 1500 };

  function create(container, opts) {
    if (!ready() || !container) return null;
    opts = opts || {};
    const THREE = window.THREE;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }); } catch (e) { throw new Error('WebGL ishga tushmadi'); }   // pet.js ushlab, 2D rejimga qaytadi
    const canvas = renderer.domElement; canvas.className = 'pet3d-canvas';
    canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:none;outline:none;-webkit-tap-highlight-color:transparent';
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(canvas);

    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 0.8, 0.1, 60);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9fb4d8, 0.55));
    scene.add(new THREE.AmbientLight(0xdfe8ff, 0.18));
    const sun = new THREE.DirectionalLight(0xffffff, 0.65); sun.position.set(2.6, 5, 4); sun.castShadow = true;
    sun.shadow.mapSize.width = 512; sun.shadow.mapSize.height = 512; sun.shadow.bias = -0.0008;
    sun.shadow.camera.left = -2.5; sun.shadow.camera.right = 2.5; sun.shadow.camera.top = 3.8; sun.shadow.camera.bottom = -1.5; sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 14;
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9ec1ff, 0.3); rim.position.set(-3, 2, -2); scene.add(rim);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.ShadowMaterial({ opacity: 0.3 }));
    ground.rotation.x = -PI / 2; ground.receiveShadow = true; scene.add(ground);

    const rig = build(); scene.add(rig.turn);
    const S = {
      time: 0, walking: false, walkUntil: 0, walkAmt: 0, phase: 0, faceDir: 0, yaw: 0, userYaw: 0, userVel: 0, lastDrag: -99, drag: null, dragged: false,
      act: null, cry: false, cryUntil: 0, cryAmt: 0, nextBlink: 2.5, blinkAt: -9, tearAcc: 0, vw: 0, vh: 0, outfit: {}
    };
    const apply = o => { S.outfit = o || {}; rig.crown.visible = !!S.outfit.crown; rig.glasses.visible = !!S.outfit.glasses; rig.scarf.visible = !!S.outfit.scarf; };
    apply(opts.outfit);

    function fit() {
      const w = container.clientWidth, h = container.clientHeight; if (!w || !h || (w === S.vw && h === S.vh)) return;
      S.vw = w; S.vh = h; renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const tv = Math.tan((28 / 2) * PI / 180), dist = Math.max(1.98 / tv, 1.3 / (tv * camera.aspect)) * (opts.viewer ? 0.98 : 1);
      camera.position.set(0, 1.95, dist); camera.lookAt(0, 1.5, 0); camera.updateProjectionMatrix();
    }

    /* ----- barmoq bilan 360° aylantirish ----- */
    canvas.addEventListener('pointerdown', e => {
      S.drag = { lastX: e.clientX, ts: e.timeStamp, moved: 0 }; S.userVel = 0; S.dragged = false;
      try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
    });
    canvas.addEventListener('pointermove', e => {
      const d = S.drag; if (!d) return;
      const dx = e.clientX - d.lastX; d.moved += Math.abs(dx);
      if (d.moved > 6) S.dragged = true;
      if (S.dragged) {
        S.userYaw += dx * 0.013; const dtm = Math.max(0.008, (e.timeStamp - d.ts) / 1000); S.userVel = clamp((dx * 0.013) / dtm, -14, 14); S.lastDrag = S.time;
      }
      d.lastX = e.clientX; d.ts = e.timeStamp;
    });
    const up = () => { S.drag = null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);

    function play(name, ms) {
      if (name === 'cry') { S.cryUntil = S.time + (ms || 6000) / 1000; return; }
      if (name === 'walk') { S.walkUntil = S.time + (ms || 3000) / 1000; return; }
      if (!DUR[name]) return;
      S.act = { name, t0: S.time, dur: (ms || DUR[name]) / 1000, next: name === 'eat' ? ['laugh', 1700] : null };
    }

    /* ----- har kadr: protsedura animatsiya (Math.sin) ----- */
    function tick(dt) {
      fit(); if (!S.vw) return;
      S.time += dt; const t = S.time;
      let tt = 0;
      if (S.act) {
        tt = t - S.act.t0;
        if (tt >= S.act.dur) { const nx = S.act.next; S.act = null; if (nx) { play(nx[0], nx[1]); tt = 0; } }
      }
      const A = S.act, a = A ? A.name : null, env = A ? Math.min(sstep(tt / 0.12), sstep((A.dur - tt) / 0.22)) : 0;
      const cryOn = S.cry || t < S.cryUntil, c = (S.cryAmt = damp(S.cryAmt, cryOn ? 1 : 0, 6, dt));
      S.walkAmt = damp(S.walkAmt, S.walking || t < S.walkUntil ? 1 : 0, 9, dt); S.phase += dt * 7.5 * S.walkAmt;

      // asosiy holat (tinch + yig'lash qatlami)
      const base = { curve: lerp(0.75, -1, c), open: 0.28 * c * (0.6 + 0.4 * Math.sin(t * 13)), squint: lerp(0, 0.35, c), brLift: 0, brTilt: 0.55 * c,
        raiseR: -0.25 * c, raiseL: -0.25 * c, wave: 0, hop: Math.abs(Math.sin(t * 15)) * 0.012 * c, sway: Math.sin(t * 15) * 0.018 * c, tilt: 0,
        headX: 0.22 * c, scY: 1 + Math.sin(t * 2.2) * 0.014, spin: 0, lean: 0.06 * c, kick: 0 };
      const q = Object.assign({}, base);
      if (a === 'wave') { q.raiseR = 1; q.wave = 1; q.curve = 1; q.open = 0.3; q.tilt = 0.12; q.brLift = 0.5; q.headX = 0; q.brTilt = 0; q.squint = 0; }
      else if (a === 'jump' || a === 'spin') {
        const u = tt / A.dur, ju = Math.sin(PI * clamp(u, 0, 1)), sq = Math.max(0, 1 - u * 8) + Math.max(0, (u - 0.9) * 10);
        q.hop = ju * 0.55; q.scY = 1 - 0.2 * sq + 0.1 * ju; q.raiseR = 0.9; q.raiseL = 0.9; q.curve = 1; q.open = 0.55; q.brLift = 0.6; q.headX = 0; q.brTilt = 0; q.squint = 0;
        if (a === 'spin') q.spin = sstep(u) * PI * 2;
      } else if (a === 'dance') {
        const s = Math.sin(tt * 8); q.sway = s * 0.13; q.hop = Math.abs(s) * 0.14; q.raiseR = 0.55 + 0.45 * s; q.raiseL = 0.55 - 0.45 * s; q.spin = Math.sin(tt * 4) * 0.6;
        q.kick = 1; q.curve = 1; q.open = 0.45; q.brLift = 0.5; q.headX = 0; q.brTilt = 0; q.squint = 0;
      } else if (a === 'laugh') {
        q.open = 0.7 + 0.3 * Math.sin(tt * 22); q.curve = 1; q.squint = 1; q.brLift = 0.8; q.brTilt = 0; q.sway = Math.sin(tt * 26) * 0.075; q.hop = Math.abs(Math.sin(tt * 13)) * 0.07;
        q.headX = -0.2; q.raiseR = 0.35 + 0.1 * Math.sin(tt * 20); q.raiseL = q.raiseR; q.tilt = Math.sin(tt * 6) * 0.05;
      } else if (a === 'eat') {
        const m = Math.abs(Math.sin(tt * 13)); q.open = 0.1 + 0.28 * m; q.curve = 0.6; q.scY = 1 - 0.03 * m; q.brLift = 0.3; q.squint = 0.3; q.headX = 0; q.brTilt = 0;
      }
      const P = {}; Object.keys(base).forEach(k => { P[k] = lerp(base[k], q[k], env); });

      // tana
      const sn = Math.sin(S.phase), swing = sn * 0.65 * S.walkAmt + P.kick * Math.sin(tt * 8) * 0.5 * env;
      rig.body.position.y = P.hop + Math.abs(sn) * 0.05 * S.walkAmt;
      rig.body.rotation.z = P.sway + sn * 0.05 * S.walkAmt + P.tilt; rig.body.rotation.x = P.lean + 0.04 * S.walkAmt;
      rig.body.scale.set(1 + (1 - P.scY) * 0.5, P.scY, 1 + (1 - P.scY) * 0.5);
      rig.head.rotation.x = P.headX; rig.head.rotation.z = P.tilt * 1.5 + Math.sin(t * 1.3) * 0.03;
      // oyoqlar: navbatma-navbat oldinga-orqaga; qo'llar qarama-qarshi tomonga
      rig.legL.rotation.x = -swing; rig.legR.rotation.x = swing;
      rig.armR.rotation.z = -0.45 + P.raiseR * 1.6 + Math.sin(t * 9) * 0.35 * P.wave * clamp(P.raiseR, 0, 1);
      rig.armL.rotation.z = 0.45 - P.raiseL * 1.6;
      rig.armR.rotation.y = -sn * 0.55 * S.walkAmt; rig.armL.rotation.y = -sn * 0.55 * S.walkAmt;
      // yuz mimikasi: og'iz (9 ta qora bo'lakcha egriligi + ochiladigan og'iz), ko'z, qosh
      const R = rig.R, MY = rig.MY, cv = clamp(P.curve, -1, 1), op = clamp(P.open, 0, 1);
      rig.dots.forEach((d, i) => {
        const u = (i / (rig.dots.length - 1)) * 2 - 1, x = u * 0.14, y = MY - cv * 0.03 + cv * 0.075 * u * u;
        d.position.set(x, y, Math.sqrt(Math.max(0.0001, R * R - x * x - y * y)) + 0.004); d.visible = op < 0.08;
      });
      rig.mouthO.visible = op >= 0.04; rig.mouthO.scale.set(0.09 + 0.05 * op + 0.02 * Math.max(0, cv), 0.01 + op * 0.1, 0.05);
      rig.mouthO.position.set(0, MY - op * 0.04, Math.sqrt(Math.max(0.0001, R * R - (MY - op * 0.04) * (MY - op * 0.04))) - 0.012);
      rig.tongue.visible = op > 0.35; rig.tongue.position.set(0, MY - op * 0.085, rig.mouthO.position.z + 0.006);
      if (t > S.nextBlink) { S.blinkAt = t; S.nextBlink = t + 2.5 + Math.random() * 2.5; }
      const bl = t - S.blinkAt < 0.12 ? 0.1 : 1, ey = Math.max(0.1, lerp(1, 0.18, P.squint)) * (bl < 1 ? 0.12 : 1);
      rig.eyes.forEach(e => { e.scale.y = ey; });
      rig.pupils.forEach(p => { p.visible = P.squint < 0.75; });
      rig.brows[0].position.y = rig.brows[1].position.y = 0.2 + P.brLift * 0.03;
      rig.brows[0].rotation.z = P.brTilt - 0.12 * P.brLift; rig.brows[1].rotation.z = -P.brTilt + 0.12 * P.brLift;
      // yig'lash: ko'k 3D ko'z yosh tomchilari
      if (c > 0.35) { S.tearAcc += dt * 9; while (S.tearAcc > 1) { S.tearAcc -= 1; const p = rig.tears.find(x => x.age > 0.95); if (p) { p.age = 0; p.side = Math.random() < 0.5 ? -1 : 1; } } }
      rig.tears.forEach(p => {
        if (p.age > 0.95) { p.m.visible = false; return; }
        p.age += dt; const f = p.age * p.age * 1.6 + p.age * 0.1;
        p.m.visible = true; p.m.position.set(p.side * (0.125 + 0.02 * p.age), 2.31 - f, 0.31 + Math.min(0.32, f * 0.7)); const sc = 1 - p.age * 0.45; p.m.scale.set(sc, sc * 1.25, sc);
      });
      // yo'nalish va 360° aylantirish
      S.yaw = damp(S.yaw, S.faceDir * 0.95, 10, dt);
      if (!S.drag) {
        S.userYaw += S.userVel * dt; S.userVel *= Math.exp(-3 * dt);
        if (!opts.viewer && t - S.lastDrag > 3.5) S.userYaw = damp(S.userYaw, Math.round(S.userYaw / (PI * 2)) * PI * 2, 3, dt);
      }
      rig.turn.rotation.y = S.yaw + S.userYaw + P.spin;
      renderer.render(scene, camera);
    }

    const ctrl = {
      walk(on) { S.walking = !!on; }, face(d) { S.faceDir = clamp(d || 0, -1, 1); }, play, cry(on) { S.cry = !!on; }, setOutfit: apply,
      dragged() { const d = S.dragged; S.dragged = false; return d; },
      resize() { S.vw = 0; fit(); }, canvas, tick, _S: S, _rig: rig,
      dispose() {
        const i = instances.indexOf(ctrl); if (i >= 0) instances.splice(i, 1);
        try { rig.geos.forEach(g => g.dispose()); Object.keys(rig.mat).forEach(k => rig.mat[k].dispose()); ground.geometry.dispose(); ground.material.dispose(); renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss(); } catch (e) {}
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        if (!instances.length && raf) { cancelAnimationFrame(raf); raf = 0; }
      }
    };
    instances.push(ctrl); fit();
    if (!raf) { lastTs = 0; raf = requestAnimationFrame(frame); }
    return ctrl;
  }

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016); lastTs = ts;
    if (document.hidden) return;
    for (let i = instances.length - 1; i >= 0; i--) {
      const I = instances[i];
      if (!I.canvas.isConnected) { I.dispose(); continue; }                 // sahnadan olib tashlangan bo'lsa — tozalanadi
      if (!I.canvas.getClientRects().length) continue;                     // ko'rinmayotgan ekranda chizmaydi (batareya)
      try { I.tick(dt); } catch (e) { console.error('Pet3D:', e); }
    }
  }

  window.Pet3D = { ready, create, version: 'r128', _instances: instances };
})();
