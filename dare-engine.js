/* ===== 🍾 JASORAT YOKI HAQIQAT — umumiy mexanika (server ham, brauzer ham ishlatadi) =====
   4 ta toifa, har birida 15 tadan tayyor savol/shart. Foydalanuvchi qo'shgan "sirli savollar" moderatordan
   o'tgach shu ro'yxatga qo'shiladi (approved massivi orqali, bu fayl faqat o'qiydi — yozish server tomonida). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DareEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CATS = {
    sirlar: { k: 'sirlar', e: '🔥', n: 'Psixologik va Yashirin Sirlar', items: [
      { t: 'truth', q: 'Hayotingizda eng ko‘p pushaymon bo‘lgan qaroringiz nima?' },
      { t: 'truth', q: 'Sizni battar xafa qilgan, hali ham unutolmagan bir voqeani ayting (ismsiz bo‘lsa ham bo‘ladi).' },
      { t: 'truth', q: 'O‘zingizda eng yoqtirmaydigan xususiyatingiz qaysi?' },
      { t: 'truth', q: 'Oxirgi marta qachon kimnidir rashk qilgansiz?' },
      { t: 'truth', q: 'Do‘stlaringizdan biriga hasad qilib ko‘rganmisiz? Nega?' },
      { t: 'truth', q: 'Eng katta qo‘rquvingiz nima?' },
      { t: 'truth', q: 'O‘zingiz haqida hech kimga aytmagan bitta haqiqatni ayting.' },
      { t: 'truth', q: 'Oxirgi marta qachon yig‘lagansiz va sababi nima edi?' },
      { t: 'truth', q: 'Kimgadir yolg‘on gapirib, hali ham vijdoningiz qiynalayotgan holat bormi?' },
      { t: 'truth', q: 'O‘zingizni eng yolg‘iz his qilgan damingizni tasvirlab bering.' },
      { t: 'truth', q: 'Imkoniyat bo‘lsa, o‘tmishdagi qaysi kuningizni o‘zgartirardingiz?' },
      { t: 'truth', q: 'Kimdir sizdan nimanidir yashiryapti deb o‘ylaysizmi? Nega shunday deb o‘ylaysiz?' },
      { t: 'truth', q: 'Hayotda eng ko‘p afsus qilgan gapingiz nima edi?' },
      { t: 'truth', q: 'O‘zingizning eng katta zaifligingiz nima deb o‘ylaysiz?' },
      { t: 'truth', q: 'Hech kimga aytmagan bir orzuingizni ayting.' }
    ] },
    sevishganlar: { k: 'sevishganlar', e: '❤️', n: 'Sevishganlar va Juftliklar', items: [
      { t: 'truth', q: 'Davrada o‘tirganlardan kimdir sizga yoqib qolgan bo‘lsa, buni tan olasizmi?' },
      { t: 'truth', q: 'Yoqtirgan insoningizga hozir bitta jumla bilan nima deysiz?' },
      { t: 'truth', q: 'Munosabatda sizni eng ko‘p qiynaydigan narsa nima?' },
      { t: 'truth', q: 'Birinchi “sevgi” tuyg‘ungiz kim bilan va qachon bo‘lgan?' },
      { t: 'truth', q: 'Yoqtirgan insoningiz sizni eng ko‘p nimasi bilan baxtli qiladi?' },
      { t: 'truth', q: 'Munosabatlarda rashkchimisiz? Nega?' },
      { t: 'truth', q: 'Yoqtirgan insoningizga maktub yozsangiz, birinchi jumlangiz nima bo‘lardi?' },
      { t: 'truth', q: 'Sizningcha, chin sevgi nima bilan o‘lchanadi?' },
      { t: 'truth', q: 'Munosabatda kechira olmaydigan narsangiz bormi?' },
      { t: 'truth', q: 'Oxirgi marta qachon kimgadir “yoqib qoldim” deb his qilgansiz?' },
      { t: 'truth', q: 'Hozir davradagilardan biriga komplement aytish kerak bo‘lsa, kimga va nima deysiz?' },
      { t: 'truth', q: 'Yoningizdagi odam qanday xarakterli bo‘lishi kerak deb o‘ylaysiz?' },
      { t: 'truth', q: 'Munosabatda qilgan eng katta xatongiz nima bo‘lgan?' },
      { t: 'truth', q: 'Agar yoqtirgan insoningiz shu yerda bo‘lsa, unga qanday gap aytardingiz?' },
      { t: 'dare', q: 'Davradagilardan biriga “romantik” deb hisoblagan bitta xabar yozing va hammaga o‘qib bering.' }
    ] },
    dostlar: { k: 'dostlar', e: '🤝', n: 'Chin Do‘stlar Davrasi', items: [
      { t: 'truth', q: 'Davradagilardan kim bilan eng ko‘p sirlashasiz?' },
      { t: 'truth', q: 'Do‘stlaringiz orasida kimga ishonchingiz eng baland?' },
      { t: 'truth', q: 'Eng unutilmas xotirangiz qaysi do‘stingiz bilan bog‘liq?' },
      { t: 'truth', q: 'Do‘stlaringizdan biri sizni xafa qilgan bo‘lsa, buni unga aytib ko‘rganmisiz?' },
      { t: 'truth', q: 'Davradagilardan birining eng kulgili xatti-harakatini ayting.' },
      { t: 'truth', q: 'Do‘stlik siz uchun eng avvalo nima?' },
      { t: 'truth', q: 'Pul yoki sodiq do‘st — qaysi birini tanlaysiz? Nega?' },
      { t: 'truth', q: 'Davradagilardan kimni eng ko‘p hurmat qilasiz va nega?' },
      { t: 'truth', q: 'Do‘stlaringiz orasida eng ko‘p sog‘ingan insoningiz kim?' },
      { t: 'truth', q: 'Sizni eng yaxshi tushunadigan do‘stingiz kim?' },
      { t: 'truth', q: 'Hayotingizda eng katta yordam bergan do‘stingiz haqida gapiring.' },
      { t: 'truth', q: 'Do‘stlaringiz bilan janjallashganda birinchi bo‘lib yarashganmisiz?' },
      { t: 'truth', q: 'Davradagilardan biriga rahmat aytish uchun bir gap ayting.' },
      { t: 'truth', q: 'Do‘stlik bo‘yicha eng katta saboqingiz nima bo‘ldi?' },
      { t: 'dare', q: 'Davradagi har bir kishining bittadan yaxshi tomonini sanab bering.' }
    ] },
    shartlar: { k: 'shartlar', e: '😈', n: 'Dadil va Kulgili Shartlar', items: [
      { t: 'dare', q: 'Telegram’da tasodifiy tanlangan bir do‘stingizga “Men sizni juda sog‘indim 😍” deb yozing va hammaga ko‘rsating.' },
      { t: 'dare', q: 'Guruhga yoki biror chatga 10 soniyalik ovozli xabar yuboring — unda kuling.' },
      { t: 'dare', q: 'Profil rasmingizni 1 daqiqaga kulgili emoji bilan almashtiring.' },
      { t: 'dare', q: 'Davradagilardan birining ovozi yoki xatti-harakatini taqlid qiling.' },
      { t: 'dare', q: 'Oxirgi yozishgan odamingizga “Omadingiz bor, men hozir ismingizni unutib qo‘ygan edim 😅” deb yozing.' },
      { t: 'dare', q: '30 soniya davomida hech kim bilan gaplashmay, faqat imo-ishora bilan muloqot qiling.' },
      { t: 'dare', q: 'Davradagilarga kulgili bir qo‘shiqdan bir qator ijro eting.' },
      { t: 'dare', q: 'Telefoningizdagi so‘nggi (oddiy) suratni davraga ko‘rsating.' },
      { t: 'dare', q: 'Bir daqiqa davomida faqat savol shaklida gapiring.' },
      { t: 'dare', q: 'Do‘stlaringizdan biriga “Sizga bir sirim bor” deb yozing-u, hech narsa aytmang 😏' },
      { t: 'dare', q: '20 soniya ichida iloji boricha ko‘proq hayvon nomini sanab bering.' },
      { t: 'dare', q: 'Davradagilardan biriga komplement xabar yozing va ekranda o‘qib bering.' },
      { t: 'dare', q: '10 soniya raqsga tushing yoki kulgili bir harakat qiling.' },
      { t: 'dare', q: 'O‘zingiz haqida uchta rost, bitta yolg‘on gap ayting — davradagilar yolg‘onni topsin.' },
      { t: 'dare', q: 'Davradagi eng kulgili insonga “ovoz” bering va nega deb tushuntiring.' }
    ] }
  };
  const ORDER = ['sirlar', 'sevishganlar', 'dostlar', 'shartlar'];
  const shuffle = a => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = x[i]; x[i] = x[j]; x[j] = t; } return x; };

  /* approved: server'dan keladigan tasdiqlangan "sirli savollar" ro'yxati — { cat, t, q } shaklida */
  function pool(type, catKeys, approved) {
    const cats = (catKeys && catKeys.length ? catKeys : ORDER).filter(k => CATS[k]);
    let out = [];
    cats.forEach(k => CATS[k].items.forEach(it => { if (!type || it.t === type) out.push({ cat: k, t: it.t, q: it.q }); }));
    (approved || []).forEach(it => { if (CATS[it.cat] && (!type || it.t === type) && (!catKeys || !catKeys.length || cats.indexOf(it.cat) >= 0)) out.push(it); });
    return out;
  }
  function pick(type, catKeys, approved, usedSet) {
    const all = shuffle(pool(type, catKeys, approved));
    const fresh = usedSet ? all.filter(it => !usedSet.has(it.cat + '|' + it.q)) : all;
    return (fresh.length ? fresh : all)[0] || null;
  }
  function catList() { return ORDER.map(k => ({ k, e: CATS[k].e, n: CATS[k].n, count: CATS[k].items.length })); }
  const catName = k => CATS[k] ? CATS[k].e + ' ' + CATS[k].n : k;

  /* oddiy so'kinish/zararli so'z filtri — foydalanuvchi qo'shgan savol moderatorga yetib borishidan oldingi birinchi himoya */
  const BLOCK = /\b(sex|porno?|nasiya|zo['’]rlik|o['’]ldir|giyohvand|narkotik|jinsiy aloqa)\b/i;
  function isSafeText(t) { t = String(t || '').trim(); return t.length >= 6 && t.length <= 220 && !BLOCK.test(t); }

  return { CATS, ORDER, pool, pick, catList, catName, isSafeText, shuffle };
});
