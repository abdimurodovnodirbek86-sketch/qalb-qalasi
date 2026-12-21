/* ===== 🎭 MAFIYA — umumiy o'yin mexanikasi (server ham, brauzer ham ishlatadi) =====
   Rollar, taqsimot, tun natijasi, ovoz sanash, g'alaba tekshiruvi. Hech qanday tashqi bog'liqlik yo'q. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MafiaEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ROLES = {
    don:      { k: 'don',      e: '🤵🏻‍♂️', n: 'Don',            team: 'mafia',  act: 'kill',  d: 'Mafiya sardori. Kechasi mafiya bilan yashirin chatda kelishib, kimni yo‘q qilishni tanlaysiz — sizning tanlovingiz hal qiluvchi.' },
    mafia:    { k: 'mafia',    e: '🔫',      n: 'Mafiya',         team: 'mafia',  act: 'kill',  d: 'Kechasi Don bilan kelishib, tinch aholidan birini o‘ldirasiz. Kunduzi oddiy fuqaro bo‘lib ko‘rining.' },
    komissar: { k: 'komissar', e: '🕵️‍♂️', n: 'Komissar Katani', team: 'town',   act: 'check', d: 'Har kecha 1 o‘yinchining rolini tekshirasiz. Topganingizni ehtiyotkorlik bilan oshkor qiling — mafiya sizni izlaydi.' },
    shifokor: { k: 'shifokor', e: '🩺',      n: 'Shifokor',       team: 'town',   act: 'heal',  d: 'Har kecha 1 o‘yinchini o‘limdan saqlab qolasiz. O‘zingizni butun o‘yin davomida faqat 1 marta davolay olasiz.' },
    gozal:    { k: 'gozal',    e: '💃',      n: 'Go‘zal',         team: 'town',   act: 'block', d: 'Har kecha 1 o‘yinchini chalg‘itasiz — u tuni bilan hech qanday harakat qila olmaydi.' },
    maniak:   { k: 'maniak',   e: '🔪',      n: 'Maniak',         team: 'maniak', act: 'kill2', d: 'Yolg‘iz o‘zingiz hammaga qarshisiz. Har kecha 1 kishini o‘ldirasiz. Oxirgi tirik qolsangiz (yoki ikkinchi bo‘lib), yutasiz.' },
    tinch:    { k: 'tinch',    e: '👨🏻‍💼', n: 'Tinch Aholi',    team: 'town',   act: null,    d: 'Kunduzi bahslashib, ovoz berish orqali mafiya va maniakni toping. Sizning kuchingiz — kuzatuvchanlik.' }
  };
  const TEAMS = {
    mafia:  { e: '🔫', n: 'Mafiya jamoasi' },
    town:   { e: '👨🏻‍💼', n: 'Tinch aholi' },
    maniak: { e: '🔪', n: 'Maniak' }
  };
  const ORDER = ['don', 'mafia', 'komissar', 'shifokor', 'gozal', 'maniak', 'tinch'];

  const label = r => (ROLES[r] ? ROLES[r].e + ' ' + ROLES[r].n : '❓');
  const teamOf = r => (ROLES[r] ? ROLES[r].team : null);
  const isMafia = r => teamOf(r) === 'mafia';

  function shuffle(a, rnd) {
    const x = a.slice(); rnd = rnd || Math.random;
    for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = x[i]; x[i] = x[j]; x[j] = t; }
    return x;
  }
  /* mafiya soni: 4–5 → 1 (faqat Don) · 6–8 → 2 · 9–11 → 3 · 12–15 → 4 */
  const mafiaCount = n => (n <= 5 ? 1 : n <= 8 ? 2 : n <= 11 ? 3 : 4);
  function composition(n) {
    const a = ['don'];
    for (let i = 1; i < mafiaCount(n); i++) a.push('mafia');
    a.push('komissar', 'shifokor');
    if (n >= 7) a.push('gozal');
    if (n >= 9) a.push('maniak');
    while (a.length < n) a.push('tinch');
    return a.slice(0, n);
  }
  function assignRoles(ids, rnd) {
    const comp = shuffle(composition(ids.length), rnd), out = {};
    ids.forEach((id, i) => { out[id] = comp[i]; });
    return out;
  }
  function summary(n) {
    const c = {}; composition(n).forEach(r => { c[r] = (c[r] || 0) + 1; });
    return ORDER.filter(r => c[r]).map(r => `${ROLES[r].e} ${c[r]} ${ROLES[r].n}`).join(' · ');
  }

  /* Mafiya jamoasi nishoni: Don tanlagan bo'lsa — o'sha (hal qiluvchi); aks holda ko'pchilik ovozi, teng bo'lsa — tasodif */
  function pickMafiaTarget(players, acts, blocked, rnd) {
    rnd = rnd || Math.random; acts = acts || {};
    const valid = id => players.some(p => p.id === id && p.alive && !isMafia(p.role));
    const vs = players.filter(p => p.alive && isMafia(p.role) && p.id !== blocked && acts[p.id] && valid(acts[p.id]));
    if (!vs.length) return null;
    const don = vs.find(p => p.role === 'don'); if (don) return acts[don.id];
    const cnt = {}; vs.forEach(p => { cnt[acts[p.id]] = (cnt[acts[p.id]] || 0) + 1; });
    const max = Math.max.apply(null, Object.keys(cnt).map(k => cnt[k]));
    const top = Object.keys(cnt).filter(k => cnt[k] === max);
    return top[Math.floor(rnd() * top.length)];
  }

  /* Tun natijasi. players: [{id,name,role,alive,selfHealed}], acts: { aktorId: nishonId } */
  function resolveNight(players, acts, rnd) {
    rnd = rnd || Math.random; acts = acts || {};
    const P = id => players.find(p => p.id === id);
    const live = id => { const p = P(id); return !!(p && p.alive); };
    const one = role => players.find(p => p.alive && p.role === role);
    const notes = {}, note = (id, t) => { (notes[id] = notes[id] || []).push(t); };

    let blocked = null;
    const goz = one('gozal');
    if (goz && acts[goz.id] && acts[goz.id] !== goz.id && live(acts[goz.id])) blocked = acts[goz.id];
    if (blocked) note(blocked, '💃 Kecha sizni kimdir chalg‘itdi — tuni bilan hech narsa qila olmadingiz.');
    const free = p => !!p && p.id !== blocked;

    const mTarget = pickMafiaTarget(players, acts, blocked, rnd);
    const man = one('maniak');
    const kTarget = (free(man) && acts[man.id] && acts[man.id] !== man.id && live(acts[man.id])) ? acts[man.id] : null;

    const doc = one('shifokor');
    let hTarget = (free(doc) && acts[doc.id] && live(acts[doc.id])) ? acts[doc.id] : null;
    let selfHealUsed = false;
    if (hTarget && hTarget === doc.id) { if (doc.selfHealed) hTarget = null; else selfHealUsed = true; }

    const kom = one('komissar'); let check = null;
    if (free(kom) && acts[kom.id] && acts[kom.id] !== kom.id && live(acts[kom.id])) {
      const t = P(acts[kom.id]); check = { by: kom.id, target: t.id, role: t.role };
      note(kom.id, `🔎 Tekshiruv natijasi: ${t.name} — ${label(t.role)}`);
    }

    const byId = {};
    if (mTarget) (byId[mTarget] = byId[mTarget] || []).push('mafia');
    if (kTarget) (byId[kTarget] = byId[kTarget] || []).push('maniak');
    const deaths = []; let savedM = false, savedK = false;
    Object.keys(byId).forEach(id => {
      if (id === hTarget) { if (byId[id].indexOf('mafia') >= 0) savedM = true; if (byId[id].indexOf('maniak') >= 0) savedK = true; }
      else deaths.push({ id, by: byId[id] });
    });
    if (doc && hTarget) {
      const t = P(hTarget);
      note(doc.id, (savedM || savedK) ? `🩺 Ajoyib! Siz ${t.name}ni o‘limdan saqlab qoldingiz.` : `🩺 Siz ${t.name}ni himoya qildingiz.`);
    }

    const story = [];
    deaths.forEach(d => {
      const p = P(d.id), r = label(p.role);
      if (d.by.length === 2) story.push(`🔫🔪 ${p.name} kechasi ikki tomondan hujumga uchradi va halok bo‘ldi. U — ${r} edi.`);
      else if (d.by[0] === 'mafia') story.push(`🔫 Kecha shaharda otishma bo‘ldi! ${p.name} halok bo‘ldi. U — ${r} edi.`);
      else story.push(`🔪 Kecha shaharda vahshiy qotillik sodir bo‘ldi! ${p.name} pichoqlab o‘ldirildi. U — ${r} edi.`);
    });
    if (savedM) story.push('🔫 Kecha shaharda otishma bo‘ldi, lekin 🩺 Shifokor o‘z vaqtida yetib keldi! Hech kim o‘lmadi.');
    else if (savedK) story.push('🔪 Kimdir pichoqlanmoqchi bo‘ldi, lekin 🩺 Shifokor qutqarib qoldi!');
    if (!deaths.length && !savedM && !savedK) story.push('🌙 Kecha shahar tinch o‘tdi. Hech kim o‘lmadi 🕊');

    return { deaths, story, notes, blocked, selfHealUsed, check, mTarget, kTarget, hTarget };
  }

  /* Kunduzgi ovoz. votes: { ovozberuvchiId: nishonId | 'skip' } */
  function tally(players, votes) {
    const alive = new Set(players.filter(p => p.alive).map(p => p.id));
    const counts = {}; let skip = 0;
    Object.keys(votes || {}).forEach(v => {
      const t = votes[v]; if (!alive.has(v)) return;
      if (t === 'skip') skip++; else if (alive.has(t) && t !== v) counts[t] = (counts[t] || 0) + 1;
    });
    const vals = Object.keys(counts).map(k => counts[k]);
    const max = vals.length ? Math.max.apply(null, vals) : 0;
    const top = Object.keys(counts).filter(k => counts[k] === max);
    const out = (max > 0 && top.length === 1 && skip < max) ? top[0] : null;
    return { counts, skip, out, tie: max > 0 && top.length > 1 };
  }

  /* 'town' | 'mafia' | 'maniak' | null */
  function checkWin(players) {
    const al = players.filter(p => p.alive);
    const maf = al.filter(p => isMafia(p.role)).length;
    const man = al.filter(p => p.role === 'maniak').length;
    const town = al.length - maf - man;
    if (maf === 0 && man === 0) return 'town';
    if (maf > 0 && maf >= town + man) return 'mafia';
    if (man > 0 && maf === 0 && al.length <= 2) return 'maniak';
    return null;
  }
  const winnersOf = (players, team) => players.filter(p => teamOf(p.role) === team);

  return { ROLES, TEAMS, ORDER, label, teamOf, isMafia, shuffle, mafiaCount, composition, assignRoles, summary, pickMafiaTarget, resolveNight, tally, checkWin, winnersOf };
});
