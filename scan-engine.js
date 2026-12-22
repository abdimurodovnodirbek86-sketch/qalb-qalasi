/* ===== 🔮 QALB VA TAQDIR SKANERI — umumiy mexanika (server ham, brauzer ham ishlatadi) =====
   Savollar, maqom hisoblash, foizlar va kelajak bashorati. Barmoq izi / puls / yuz ko'rsatkichlari — SIMULYATSIYA:
   ular ikki odamning ID si va tasodifiy `nonce` dan olingan barqaror psevdo-tasodifiy sonlar. Haqiqiy biometrika yig'ilmaydi. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ScanEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DISCLAIMER = 'Bu — ko‘ngilochar tahlil (simulyatsiya), ilmiy yoki tibbiy diagnostika emas.';

  const QUESTIONS = [
    { k: 'sadoqat', t: 'Sadoqat', q: 'Agar u hayotda eng og‘ir kunga tushib qolsa, sen nima qilasan?', o: [
      { t: 'Hammasini tashlab, yonida bo‘laman', v: 3 }, { t: 'Imkon qadar yordam beraman', v: 2 },
      { t: 'Maslahat beraman, lekin chetda turaman', v: 1 }, { t: 'Bu mening ishim emas', v: 0 }] },
    { k: 'yaqinlik', t: 'Qalb yaqinligi', q: 'Eng yashirin sirlaring va orzularingni unga aytasanmi?', o: [
      { t: 'Ha, undan hech narsani yashirmayman', v: 3 }, { t: 'Ba’zi muhim narsalarni aytaman', v: 2 },
      { t: 'Faqat umumiy gaplarni', v: 1 }, { t: 'Yo‘q, umuman aytmayman', v: 0 }] },
    { k: 'ishonch', t: 'Ishonch', q: 'Telefoning, parolingni yoki eng qadrli narsangni unga ishonib topshira olasanmi?', o: [
      { t: 'Ko‘zimni yumib topshiraman', v: 3 }, { t: 'Ha, ozgina o‘ylab', v: 2 },
      { t: 'Faqat kichik narsalarni', v: 1 }, { t: 'Hech qachon', v: 0 }] },
    { k: 'mehr', t: 'Mehr', q: 'U haqida o‘ylaganingda qalbingda qanday tuyg‘u uyg‘onadi?', o: [
      { t: 'Yurak tezroq uradi — unga alohida his-tuyg‘um bor', type: 'love', w: 3 },
      { t: 'Sodiq do‘stlik, tayanch va xursandchilik', type: 'friend', w: 2 },
      { t: 'Oilaviy iliqlik, qadrdonlik va yaqin qondoshdek mehr', type: 'family', w: 3 },
      { t: 'Oddiy tanishdek — alohida tuyg‘u yo‘q', type: 'stranger', w: 1 },
      { t: 'Ichimda sovuqlik yoki norozilik bor', type: 'rival', w: 0 }] },
    { k: 'rashk', t: 'Rashk / Raqobat', q: 'U katta muvaffaqiyatga erishsa, ichingda nima sezasan?', o: [
      { t: 'Chin dildan faxrlanaman', v: 0 }, { t: 'Xursandman, lekin ozgina havas qilaman', v: 1 },
      { t: 'Rashk va raqobat uyg‘onadi', v: 2 }, { t: 'Ichimdan achchiq — uning yutug‘i menga yoqmaydi', v: 3 }] }
  ];

  const STATUSES = {
    sevishgan: { k: 'sevishgan', e: '❤️', n: 'Taqdir Bitik Sevishganlar', line: 'Qalblaringiz bir ritmda uradi — bu oddiy yaqinlik emas, taqdir ipi.' },
    dost:      { k: 'dost',      e: '🤝', n: 'Sodiq Chin Do‘st',          line: 'Siz bir-biringizga tayanch bo‘la oladigan, sinovdan o‘tgan haqiqiy do‘stsiz.' },
    qadrdon:   { k: 'qadrdon',   e: '🏡', n: 'Qadrdon / Qon-Qarindosh Mehri', line: 'Oilaviy iliqlik va ildizdan kelgan mehr sizlarni bir-biringizga bog‘laydi.' },
    raqib:     { k: 'raqib',     e: '⚔️', n: 'Yashirin Raqib / Dushman',  line: 'Ichingizda yashirin raqobat va sovuqlik bor — hozircha bosilgan, lekin sezilib turadi.' },
    begona:    { k: 'begona',    e: '🌫', n: 'Shunchaki Begona',          line: 'Yo‘llaringiz hozircha yonma-yon, lekin hali chinakam kesishmagan.' }
  };

  /* ---- barqaror psevdo-tasodifiy son generatori ---- */
  function rng(seed) {
    let h = 1779033703 ^ seed.length;
    for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return function () { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  }
  /* "Biometrik" ko'rsatkichlar (simulyatsiya): yuz o'xshashligi, aura, puls */
  function bio(ownerId, guestId, nonce) {
    const r = rng(`${ownerId}|${guestId}|${nonce}`);
    return { face: 22 + Math.floor(r() * 72), aura: 28 + Math.floor(r() * 64), bpm: 62 + Math.floor(r() * 34) };
  }
  const cl = v => Math.max(3, Math.min(98, Math.round(v)));

  const OPENERS = {
    sevishgan: ['Kelajakda munosabatingiz sokin, lekin chuqur ishonchga aylanishi mumkin: bir-biringizning jimligini ham tushunadigan juftlikka aylanasiz.',
      'Taqdir sizlarni sinov bilan emas, tushunish bilan yaqinlashtirmoqda: kichik e’tibor belgilari munosabatingizni yil sayin mustahkamlaydi.'],
    dost: ['Kelajakda bu do‘stlik hayotingizdagi eng ishonchli tayanchlardan biriga aylanadi: quvonchda ham, og‘ir kunda ham yonma-yon turasiz.',
      'Vaqt o‘tgani sari do‘stligingiz sinovlardan o‘tib toblanadi, yillar o‘tib ham bir-biringizga birinchi bo‘lib qo‘ng‘iroq qilasiz.'],
    qadrdon: ['Kelajakda oilaviy rishtangiz yanada iliq tus oladi: bir-biringizning yo‘lida ildiz kabi tayanch bo‘lib turasiz.',
      'Qadrdonlik ipi uzoq yillar mustahkam qoladi; muhim kunlarda — to‘y, bayram, qiyinchilikda — birga bo‘lasiz.'],
    raqib: ['Kelajakda bu raqobat ikki yo‘ldan biriga burilishi mumkin: ochiq suhbat bilan hurmatli ittifoqqa yoki sukut bilan uzoqlashishga.',
      'Hozirgi sovuqlik ortida ko‘pincha bir-biriga baho berish istagi yashiringan; uni to‘g‘ri yo‘naltirsangiz, ikkalangiz ham o‘sasiz.'],
    begona: ['Kelajakda yo‘llaringiz tasodifan emas, ongli qadam bilan yaqinlashishi mumkin: bitta samimiy suhbat ko‘p narsani o‘zgartiradi.',
      'Hozircha masofa bor, lekin muhit yoki umumiy qiziqish sizlarni yaqinlashtirishi ehtimoli yuqori.']
  };
  const STRONG = {
    qalb: 'Eng kuchli tomoningiz — qalb yaqinligi: bir-biringizning kayfiyatini sezasiz.',
    sadoqat: 'Eng kuchli tomoningiz — sadoqat: kerak bo‘lganda yonida turishga tayyorsiz.',
    ishonch: 'Eng kuchli tomoningiz — ishonch: sirlarni ishonib topshira olasiz.'
  };
  const WEAK = {
    qalb: 'Yaqinlikni oshirish uchun haftada bir marta telefonsiz, ochiq suhbat uyushtiring.',
    sadoqat: 'Sadoqatni mustahkamlash uchun og‘ir kunda birinchi bo‘lib yonida bo‘lishga harakat qiling.',
    ishonch: 'Ishonch kichik va’dalarni bajarishdan boshlanadi — avval kichik sirni ishonib ko‘ring.'
  };
  const CLOSE = {
    sevishgan: 'Eng muhimi — tuyg‘ularni aytishdan qo‘rqmang.', dost: 'Do‘stlikni e’zozlang — u kamdan-kam topiladi.',
    qadrdon: 'Qadrdonlarga vaqt ajrating — ular sizni shartsiz sevadi.', raqib: 'Raqobatni o‘sish quvvatiga aylantirsangiz, bu kuchli ittifoq bo‘lishi mumkin.',
    begona: 'Yangi tanishuvga ochiq bo‘lsangiz, kutilmagan yaxshi do‘stlik tug‘ilishi mumkin.'
  };

  /* answers: 5 ta variant indeksi; b: bio(); seed: barqaror matn */
  function compute(answers, b, seed) {
    const r = rng(String(seed) + '|j'), j = () => (r() - .5) * 8;
    const L = QUESTIONS[0].o[answers[0]].v / 3, C = QUESTIONS[1].o[answers[1]].v / 3, Tr = QUESTIONS[2].o[answers[2]].v / 3;
    const m = QUESTIONS[3].o[answers[3]], W = m.w / 3, Rv = QUESTIONS[4].o[answers[4]].v / 3;
    const pct = {
      sadoqat: cl(10 + 84 * L - 8 * Rv + j()),
      ishonch: cl(10 + 84 * Tr - 10 * Rv + j()),
      qalb: cl(8 + 46 * C + 40 * W - 8 * Rv + j()),
      yuz: cl(b.face + (W - .5) * 6),
      aura: cl(b.aura + (W - .5) * 12)
    };
    const bond = Math.round((pct.qalb + pct.sadoqat + pct.ishonch) / 3 * .85 + (pct.yuz + pct.aura) / 2 * .15);
    let status;
    if (m.type === 'rival' || (Rv === 1 && (m.type === 'stranger' || bond < 45))) status = 'raqib';   // «Dushman» faqat ochiq raqobat belgilarida
    else if (bond < 30 || (m.type === 'stranger' && bond < 52)) status = 'begona';
    else if (m.type === 'love') status = 'sevishgan';
    else if (m.type === 'family') status = 'qadrdon';
    else status = 'dost';
    const ms = ['qalb', 'sadoqat', 'ishonch'].sort((x, y) => pct[y] - pct[x]), strong = ms[0], weak = ms[2];
    const op = OPENERS[status][Math.floor(r() * 2)];
    const future = `${op} ${STRONG[strong]} ${WEAK[weak]} ${CLOSE[status]}`;
    const S = STATUSES[status];
    return { status, e: S.e, n: S.n, line: S.line, pct, bond, bpm: b.bpm, future };
  }
  function describe(answers) {
    return QUESTIONS.map((q, i) => ({ k: q.k, t: q.t, q: q.q, a: (q.o[answers[i]] || {}).t || '' }));
  }
  const validAnswers = a => Array.isArray(a) && a.length === QUESTIONS.length && a.every((v, i) => Number.isInteger(v) && v >= 0 && v < QUESTIONS[i].o.length);

  return { DISCLAIMER, QUESTIONS, STATUSES, rng, bio, compute, describe, validAnswers };
});
