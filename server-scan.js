/* ===== 🔮 QALB VA TAQDIR SKANERI — server moduli =====
   Firebase:  scans/{ownerId}/{guestId} = { at, guestName, ownerName, status, bond, pct, bpm, answers, future, cam, n }
   API:       GET  /api/scan/info?from=ID     — havola egasi ismi (+ mehmon avval tekshirilganmi)
              POST /api/scan/submit           — javoblarni qabul qiladi, natijani SERVERDA qayta hisoblaydi, saqlaydi, arxivga yozadi, egasiga xabar beradi
              GET  /api/scan/mine             — «📊 Meni kimlar tekshirdi?» (faqat o'zining ro'yxati)
   Maxfiylik: kamera tasviri serverga KELMAYDI (faqat 'camera' | 'photo' | 'none' belgisi). */
module.exports = function mountScan(ctx) {
  const { app, db, bot, esc, openBtn, archive } = ctx;
  const E = require('./scan-engine');
  const names = new Map(), lastPush = new Map(), hits = new Map();
  const okObj = o => (o && typeof o === 'object' && !o.error ? o : null);
  const digits = v => String(v || '').replace(/\D/g, '').slice(0, 15);
  const rate = (k, max, ms) => { const now = Date.now(), a = (hits.get(k) || []).filter(t => now - t < ms); if (a.length >= max) { hits.set(k, a); return true; } a.push(now); hits.set(k, a); return false; };
  const alog = (uid, verb, text, extra) => { try { archive && archive.log && archive.log(uid, 'SKANER', 'Qalb va Taqdir Skaneri', `${verb} :: ${text || ''} :: ${extra || ''}`); } catch (e) {} };

  async function nameOf(uid, fb) {
    const c = names.get(uid); if (c && Date.now() - c.t < 300000) return c.n;
    let n = ''; try { n = await db('GET', `users/${uid}/name`); } catch (e) {}
    n = (typeof n === 'string' && n.trim()) ? n.trim().split(/\s+/)[0] : String(fb || 'Mehmon');
    n = n.slice(0, 20) || 'Mehmon'; names.set(uid, { n, t: Date.now() }); return n;
  }
  const userExists = async uid => !!okObj(await db('GET', 'users/' + uid));

  function routes(R) {
    const { needAuth, wrap, limited } = R;

    app.get('/api/scan/info', needAuth, wrap(async (req, res) => {
      const from = digits(req.query.from); if (!from) return res.json({ ok: false, error: 'Havola noto‘g‘ri' });
      if (!(await userExists(from))) return res.json({ ok: false, error: 'Havola egasi topilmadi' });
      const prev = okObj(await db('GET', `scans/${from}/${req.uid}`));
      res.json({ ok: true, ownerName: await nameOf(from), self: from === String(req.uid), prev: prev ? { status: prev.status, at: prev.at } : null });
    }));

    app.post('/api/scan/submit', needAuth, wrap(async (req, res) => {
      const b = req.body || {}, owner = digits(b.owner), guest = String(req.uid), answers = b.answers, nonce = String(b.nonce || '').replace(/[^a-z0-9]/gi, '').slice(0, 24);
      const cam = ['camera', 'photo', 'none'].indexOf(b.cam) >= 0 ? b.cam : 'none';
      if (!owner || !E.validAnswers(answers) || !nonce) return res.json({ ok: false, error: 'Ma’lumotlar to‘liq emas' });
      if (limited && limited('scs' + guest, 12, 3600e3)) return res.json({ ok: false, error: 'Birozdan keyin urinib ko‘ring' });
      if (!(await userExists(owner))) return res.json({ ok: false, error: 'Havola egasi topilmadi' });
      const ownerName = await nameOf(owner), guestName = await nameOf(guest, req.tg && req.tg.first_name);
      const v = E.compute(answers, E.bio(owner, guest, nonce), `${owner}|${guest}|${nonce}`);
      const verdict = { status: v.status, e: v.e, n: v.n, line: v.line, pct: v.pct, bond: v.bond, bpm: v.bpm, future: v.future };
      if (owner === guest) return res.json({ ok: true, test: true, ownerName, guestName, verdict });          // o'zini sinash: saqlanmaydi

      const prev = okObj(await db('GET', `scans/${owner}/${guest}`)) || {};
      await db('PUT', `scans/${owner}/${guest}`, { at: Date.now(), guestName, ownerName, status: v.status, bond: v.bond, pct: v.pct, bpm: v.bpm, answers, future: v.future, cam, n: (prev.n || 0) + 1 });

      const st = `${v.e} ${v.n}`, P = v.pct;
      const ans = E.describe(answers).map(x => `${x.t}: ${x.a}`).join(' | ');
      const stats = `Qalb ${P.qalb}% · Yuz ${P.yuz}% · Aura ${P.aura}% · Sadoqat ${P.sadoqat}% · Ishonch ${P.ishonch}%`;
      alog(owner, `${guestName} skanerdan o‘tdi`, `Maqom: ${st} · ${stats} · Puls ${v.bpm}`, `Javoblar: ${ans} | Kelajak: ${v.future}`);
      alog(guest, `Siz ${ownerName} havolasi bilan skanerdan o‘tdingiz`, `Maqom: ${st} · ${stats} · Puls ${v.bpm} · Tasvir: ${cam}`, `Javoblar: ${ans} | Kelajak: ${v.future}`);

      const key = owner + ':' + guest, now = Date.now();                                                     // bir juftlikka 10 daqiqada 1 ta push
      if (!lastPush.get(key) || now - lastPush.get(key) > 600e3) {
        lastPush.set(key, now); if (lastPush.size > 5000) lastPush.clear();
        bot.telegram.sendMessage(owner, `🔮 <b>${esc(guestName)}</b> Biometrik Skanerdan o‘tdi! Natija: <b>${esc(st)}</b> — Kirib batafsil ko‘ring 👇`, { parse_mode: 'HTML', ...openBtn('📊 Natijani ko‘rish', '?tab=scanlist') }).catch(() => {});
      }
      res.json({ ok: true, ownerName, guestName, verdict });
    }));

    app.get('/api/scan/mine', needAuth, wrap(async (req, res) => {
      const all = okObj(await db('GET', 'scans/' + req.uid)) || {};
      const list = Object.keys(all).map(g => { const s = all[g]; return s && s.status ? { guestId: g, guestName: s.guestName || 'Mehmon', at: s.at || 0, status: s.status, bond: s.bond, pct: s.pct, bpm: s.bpm, future: s.future, cam: s.cam, n: s.n || 1,
        st: E.STATUSES[s.status] ? { e: E.STATUSES[s.status].e, n: E.STATUSES[s.status].n } : { e: '🔮', n: s.status }, answers: Array.isArray(s.answers) && E.validAnswers(s.answers) ? E.describe(s.answers) : [] } : null; })
        .filter(Boolean).sort((a, b) => b.at - a.at).slice(0, 100);
      res.json({ ok: true, list });
    }));
  }
  return { routes };
};
