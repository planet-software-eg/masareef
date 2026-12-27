'use strict';
(function () {
  /* ================= helpers ================= */
  const KEY = 'daftar-v2';
  const OLD_KEY = 'masareef-v1';
  const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const $ = (s, r) => (r || document).querySelector(s);
  const pad = n => String(n).padStart(2, '0');
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const round2 = n => Math.round((num(n) + Number.EPSILON) * 100) / 100;
  const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const fmt = n => nf.format(round2(n));
  const uid = () => (self.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function todayISO() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function curMonth() { return todayISO().slice(0, 7); }
  function monthLabel(m) { const p = String(m).split('-'); const i = Number(p[1]) - 1; return (MONTHS[i] || '') + ' ' + p[0]; }
  function shiftMonth(m, d) { const p = m.split('-').map(Number); const dt = new Date(p[0], p[1] - 1 + d, 1); return dt.getFullYear() + '-' + pad(dt.getMonth() + 1); }
  function dateLabel(iso) { const p = String(iso).split('-').map(Number); if (p.length < 3) return '—'; return p[2] + ' ' + (MONTHS[p[1] - 1] || '') + (p[0] !== new Date().getFullYear() ? ' ' + p[0] : ''); }
  function shortMonth(m) { return MONTHS[Number(String(m).split('-')[1]) - 1] || ''; }

  const ICON = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>',
    workers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.4"/><path d="M4.6 20c.6-3.6 3.7-5.6 7.4-5.6s6.8 2 7.4 5.6"/></svg>',
    ledger: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4"/></svg>',
    cal: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    mag: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>',
    person: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.4"/><path d="M4.6 20c.6-3.6 3.7-5.6 7.4-5.6s6.8 2 7.4 5.6"/></svg>',
    book: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4"/></svg>'
  };

  /* ================= data ================= */
  const LEDGER_KINDS = {
    he_paid:  { label: 'دفع لي',      effect: -1, isPay: true,  hint: 'هو دفع لك فلوس' },
    i_paid:   { label: 'دفعت له',     effect: +1, isPay: true,  hint: 'انت دفعت له فلوس' },
    he_owes:  { label: 'اتحسب عليه',  effect: +1, isPay: false, hint: 'زاد اللي عليه (بضاعة أو سلفة)' },
    i_owe:    { label: 'اتحسب ليه',   effect: -1, isPay: false, hint: 'زاد اللي ليه عندك' }
  };

  const KEY_DEMO = 'daftar-demo-v2';
  const MODE_KEY = 'daftar-mode-v1';
  const BRAND_KEY = 'daftar-brand-v1';
  const BACKUP_KEY = 'daftar-backup-v1';

  let mode = 'real';
  try { if (localStorage.getItem(MODE_KEY) === 'demo') mode = 'demo'; } catch (e) {}
  const dataKey = () => (mode === 'demo' ? KEY_DEMO : KEY);

  let brand = { shop: '', phone: '' };
  function loadBrand() {
    try { const b = JSON.parse(localStorage.getItem(BRAND_KEY) || '{}'); return { shop: String(b.shop || ''), phone: String(b.phone || '') }; }
    catch (e) { return { shop: '', phone: '' }; }
  }
  brand = loadBrand();
  const brandName = () => (brand.shop || '').trim() || 'دفتر الحسابات';

  function backupState() {
    let b = {};
    try { b = JSON.parse(localStorage.getItem(BACKUP_KEY) || '{}') || {}; } catch (e) { b = {}; }
    const now = Date.now();
    if (b.snoozeUntil && now < Date.parse(b.snoozeUntil)) return { show: false };
    if (!b.last) return { show: true, days: null };
    const days = Math.floor((now - Date.parse(b.last)) / 86400000);
    return { show: days >= 7, days };
  }
  function markExported() {
    try { localStorage.setItem(BACKUP_KEY, JSON.stringify({ last: new Date().toISOString() })); } catch (e) {}
  }
  function snoozeBackup() {
    try {
      const b = JSON.parse(localStorage.getItem(BACKUP_KEY) || '{}') || {};
      b.snoozeUntil = new Date(Date.now() + 86400000).toISOString();
      localStorage.setItem(BACKUP_KEY, JSON.stringify(b));
    } catch (e) {}
  }

  function emptyDB() { return { version: 2, workers: [], wentries: [], people: [], lentries: [] }; }

  function demoDB() {
    const m = curMonth();
    const prev = shiftMonth(m, -1);
    const d = (month, day) => month + '-' + pad(day);
    return {
      version: 2,
      workers: [
        { id: 'dw1', name: 'أسطى محمود (مثال)', rate: 250, phone: '', active: true, createdAt: new Date().toISOString() },
        { id: 'dw2', name: 'حسن (مثال)', rate: 200, phone: '', active: true, createdAt: new Date().toISOString() },
        { id: 'dw3', name: 'سيد (مثال)', rate: 180, phone: '', active: true, createdAt: new Date().toISOString() }
      ],
      wentries: [
        { id: 'dwe1', workerId: 'dw1', date: d(prev, 28), days: 3, rate: 250, advance: 100, pay: 0, note: '' },
        { id: 'dwe2', workerId: 'dw1', date: d(m, 2), days: 5, rate: 250, advance: 200, pay: 300, note: 'شغل مخزن' },
        { id: 'dwe3', workerId: 'dw2', date: d(m, 5), days: 4, rate: 200, advance: 0, pay: 200, note: '' },
        { id: 'dwe4', workerId: 'dw3', date: d(m, 10), days: 1, rate: 180, advance: 500, pay: 0, note: 'سلفة زيادة' }
      ],
      people: [
        { id: 'dp1', name: 'محمد (مثال)', note: 'تاجر خردة', phone: '', opening: 800, openingDir: 'he_owes', createdAt: new Date().toISOString() },
        { id: 'dp2', name: 'سيد (مثال)', note: 'مورد', phone: '', opening: 500, openingDir: 'i_owe', createdAt: new Date().toISOString() },
        { id: 'dp3', name: 'عم رجب (مثال)', note: 'ورشة', phone: '', opening: 1200, openingDir: 'he_owes', createdAt: new Date().toISOString() }
      ],
      lentries: [
        { id: 'dl1', personId: 'dp1', date: d(m, 26), amount: 90, kind: 'he_paid', note: '' },
        { id: 'dl2', personId: 'dp2', date: d(m, 20), amount: 200, kind: 'i_paid', note: '' },
        { id: 'dl3', personId: 'dp3', date: d(m, 15), amount: 300, kind: 'he_owes', note: 'بضاعة' },
        { id: 'dl4', personId: 'dp3', date: d(m, 24), amount: 500, kind: 'he_paid', note: '' }
      ]
    };
  }

  function normalizeWorker(w) {
    return { id: String(w.id), name: String(w.name || '').trim() || 'بدون اسم', rate: round2(num(w.rate)), phone: String(w.phone || ''), active: w.active !== false, createdAt: w.createdAt || new Date().toISOString() };
  }
  function normalizeWEntry(e, ids) {
    if (!ids.has(String(e.workerId))) return null;
    return { id: String(e.id), workerId: String(e.workerId), date: /^\d{4}-\d{2}-\d{2}$/.test(String(e.date)) ? String(e.date) : todayISO(), days: num(e.days), rate: num(e.rate), advance: num(e.advance), pay: num(e.pay), note: String(e.note || '') };
  }
  function normalizePerson(p) {
    return { id: String(p.id), name: String(p.name || '').trim() || 'بدون اسم', note: String(p.note || ''), phone: String(p.phone || ''), opening: round2(Math.abs(num(p.opening))), openingDir: p.openingDir === 'i_owe' ? 'i_owe' : 'he_owes', createdAt: p.createdAt || new Date().toISOString() };
  }
  function normalizeLEntry(e, ids) {
    if (!ids.has(String(e.personId))) return null;
    if (!LEDGER_KINDS[e.kind]) return null;
    return { id: String(e.id), personId: String(e.personId), date: /^\d{4}-\d{2}-\d{2}$/.test(String(e.date)) ? String(e.date) : todayISO(), amount: round2(Math.abs(num(e.amount))), kind: e.kind, note: String(e.note || '') };
  }

  function normalize(d) {
    const out = emptyDB();
    if (!d || typeof d !== 'object') return out;
    if (Array.isArray(d.workers)) d.workers.forEach(w => { if (w && w.id) out.workers.push(normalizeWorker(w)); });
    const wids = new Set(out.workers.map(w => w.id));
    if (Array.isArray(d.wentries || d.entries)) (d.wentries || d.entries).forEach(e => { if (e && e.id) { const x = normalizeWEntry(e, wids); if (x) out.wentries.push(x); } });
    if (Array.isArray(d.people)) d.people.forEach(p => { if (p && p.id) out.people.push(normalizePerson(p)); });
    const pids = new Set(out.people.map(p => p.id));
    if (Array.isArray(d.lentries)) d.lentries.forEach(e => { if (e && e.id) { const x = normalizeLEntry(e, pids); if (x) out.lentries.push(x); } });
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(dataKey());
      if (!raw && mode === 'demo') {
        const seed = demoDB();
        try { localStorage.setItem(KEY_DEMO, JSON.stringify(seed)); } catch (e) {}
        return seed;
      }
      if (raw) return normalize(JSON.parse(raw));
      // first run on this device: carry over the old workers-only app if it was used
      const oldRaw = localStorage.getItem(OLD_KEY);
      if (oldRaw) {
        const old = JSON.parse(oldRaw);
        const db = normalize({ workers: old.workers, wentries: old.entries });
        try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {}
        return db;
      }
      return emptyDB();
    } catch (err) { return emptyDB(); }
  }
  function save() {
    try { localStorage.setItem(dataKey(), JSON.stringify(db)); }
    catch (err) { toast('مش قادر أحفظ على الجهاز، المساحة مليانة'); }
  }

  /* ================= lock (password) ================= */
  const AUTH_KEY = 'daftar-auth-v1';
  const hasCrypto = !!(self.crypto && self.crypto.subtle && self.crypto.subtle.deriveBits);
  const enc = new TextEncoder();
  const b64 = buf => btoa(String.fromCharCode.apply(null, new Uint8Array(buf)));
  const unb64 = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));

  function loadAuth() {
    try { const raw = localStorage.getItem(AUTH_KEY); if (!raw) return null; const a = JSON.parse(raw); return (a && a.salt && a.hash) ? a : null; }
    catch (e) { return null; }
  }
  async function pbkdf2(password, saltB64, iter) {
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(saltB64), iterations: iter, hash: 'SHA-256' }, key, 256);
    return b64(bits);
  }
  async function savePassword(password) {
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const iter = 150000;
    const hash = await pbkdf2(password, salt, iter);
    const rec = { v: 1, salt, iter, hash, at: new Date().toISOString() };
    localStorage.setItem(AUTH_KEY, JSON.stringify(rec));
    auth = rec;
    return true;
  }
  async function verifyPassword(password) {
    if (!auth) return false;
    let hash;
    try { hash = await pbkdf2(password, auth.salt, auth.iter || 150000); } catch (e) { return false; }
    const target = String(auth.hash || '');
    if (hash.length !== target.length) return false;
    let diff = 0;
    for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ target.charCodeAt(i);
    return diff === 0;
  }
  let auth = loadAuth();
  let gate = auth ? 'lock' : 'setup';

  let db = load();
  const ui = { tab: 'home', month: curMonth(), q: '', workerId: null, personId: null };

  const getWorker = id => db.workers.find(w => w.id === id) || null;
  const getPerson = id => db.people.find(p => p.id === id) || null;
  const workerEntries = id => db.wentries.filter(e => e.workerId === id);
  const personEntries = id => db.lentries.filter(e => e.personId === id);

  /* ================= workers maths ================= */
  const entryEarned = e => round2(num(e.days) * num(e.rate));

  function statsFor(workerId, month) {
    const s = { earnedAll: 0, advAll: 0, payAll: 0, earnedM: 0, advM: 0, payM: 0, countAll: 0, countM: 0 };
    for (const e of db.wentries) {
      if (e.workerId !== workerId) continue;
      const earned = entryEarned(e);
      s.earnedAll += earned; s.advAll += num(e.advance); s.payAll += num(e.pay); s.countAll++;
      if (month && e.date.slice(0, 7) === month) { s.earnedM += earned; s.advM += num(e.advance); s.payM += num(e.pay); s.countM++; }
    }
    s.earnedAll = round2(s.earnedAll); s.advAll = round2(s.advAll); s.payAll = round2(s.payAll);
    s.earnedM = round2(s.earnedM); s.advM = round2(s.advM); s.payM = round2(s.payM);
    s.outM = round2(s.advM + s.payM);
    s.balance = round2(s.earnedAll - s.advAll - s.payAll);
    return s;
  }
  function monthTotals(month) {
    let expense = 0, paid = 0;
    for (const w of db.workers) { const s = statsFor(w.id, month); expense += s.earnedM; paid += s.outM; }
    return { expense: round2(expense), paid: round2(paid) };
  }
  function workersBalance() { let t = 0; for (const w of db.workers) t += statsFor(w.id, null).balance; return round2(t); }

  /* ================= ledger maths ================= */
  function openingSigned(p) { return p.openingDir === 'i_owe' ? -round2(num(p.opening)) : round2(num(p.opening)); }
  function balanceOf(personId) {
    const p = getPerson(personId);
    if (!p) return 0;
    let b = openingSigned(p);
    for (const e of db.lentries) if (e.personId === personId) b += LEDGER_KINDS[e.kind].effect * num(e.amount);
    return round2(b);
  }
  function ledgerStats(personId) {
    const p = getPerson(personId);
    if (!p) return { balance: 0, charged: 0, paid: 0 };
    let charged = round2(num(p.opening)), paid = 0;
    for (const e of db.lentries) {
      if (e.personId !== personId) continue;
      if (LEDGER_KINDS[e.kind].isPay) paid += num(e.amount);
      else charged += num(e.amount);
    }
    return { balance: balanceOf(personId), charged: round2(charged), paid: round2(paid) };
  }
  function ledgerTotals() {
    let owed = 0, owe = 0, open = 0;
    for (const p of db.people) {
      const b = balanceOf(p.id);
      if (b > 0.004) owed += b;
      else if (b < -0.004) owe += -b;
      if (Math.abs(b) > 0.004) open++;
    }
    return { owed: round2(owed), owe: round2(owe), net: round2(owed - owe), open, people: db.people.length };
  }
  function ledgerHistory(p) {
    const idx = new Map(db.lentries.map((e, i) => [e.id, i]));
    const list = db.lentries.filter(e => e.personId === p.id)
      .sort((a, b) => a.date.localeCompare(b.date) || (idx.get(a.id) - idx.get(b.id)));
    let run = openingSigned(p);
    return list.map(e => { run = round2(run + LEDGER_KINDS[e.kind].effect * num(e.amount)); return Object.assign({}, e, { run }); });
  }

  function balState(b) { return b > 0.004 ? 'pos' : (b < -0.004 ? 'neg' : 'zero'); }
  function balWord(b) { return b > 0.004 ? 'عليه' : (b < -0.004 ? 'ليه' : 'متساوي'); }

  /* ================= shell ================= */
  const app = $('#app');
  const tabbar = $('#tabbar');
  const modalRoot = $('#modal-root');
  const toastEl = $('#toast');
  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  function render() {
    if (gate) {
      tabbar.innerHTML = '';
      app.innerHTML = gate === 'setup' ? setupView() : lockView();
      const inp = app.querySelector('input');
      if (inp) setTimeout(() => inp.focus(), 120);
      return;
    }
    document.title = brandName();
    if (ui.tab === 'worker' && getWorker(ui.workerId)) app.innerHTML = workerView(getWorker(ui.workerId));
    else if (ui.tab === 'person' && getPerson(ui.personId)) app.innerHTML = personView(getPerson(ui.personId));
    else if (ui.tab === 'workers') { ui.tab = 'workers'; app.innerHTML = workersView(); }
    else if (ui.tab === 'people') { ui.tab = 'people'; app.innerHTML = peopleView(); }
    else { ui.tab = 'home'; app.innerHTML = homeView(); }
    if (mode === 'demo') {
      app.insertAdjacentHTML('afterbegin', `<div class="demo-bar"><span>نسخة تجريبية · البيانات دي أمثلة</span><button data-act="demo-exit">امسح التجربة وارجع</button></div>`);
    }
    renderTabs();
    window.scrollTo(0, 0);
  }

  const TAB_DEFS = [
    { id: 'home', label: 'الرئيسية', icon: 'home' },
    { id: 'workers', label: 'العمال', icon: 'workers' },
    { id: 'people', label: 'الحسابات', icon: 'ledger' }
  ];
  function renderTabs() {
    const active = ui.tab === 'worker' ? 'workers' : (ui.tab === 'person' ? 'people' : ui.tab);
    tabbar.innerHTML = TAB_DEFS.map(t => `
      <button class="tab ${t.id === active ? 'active' : ''}" data-act="tab" data-tab="${t.id}" aria-current="${t.id === active ? 'page' : 'false'}">
        ${ICON[t.icon]}<span>${t.label}</span>
      </button>`).join('');
  }

  /* ================= gate views ================= */
  const LOCK_ICON = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.6"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7M12 14.4v2.4"/></svg>';

  function lockView() {
    return `
    <div class="gate">
      <div class="gate-logo">${LOCK_ICON}</div>
      <h1>اكتب الباسورد</h1>
      <div class="sub">علشان تفتح بياناتك اللي على الموبايل ده</div>
      <form id="lock-form" autocomplete="on">
        <input class="input" id="lock-pw" name="pw" type="password" autocomplete="current-password" enterkeyhint="go" placeholder="الباسورد" aria-label="الباسورد" autofocus required>
        <div class="gate-err" id="lock-err" role="alert"></div>
        <button class="btn primary block" type="submit" id="lock-btn">دخول</button>
      </form>
      <button class="gate-link" data-act="forgot">نسيت الباسورد؟</button>
      <div class="gate-note" id="forgot-note" hidden>
        الباسورد متخزن مشفّر على الموبايل ده بس، ومفيش نسخة على أي سيرفر، فمفيش طريقة نرجّعه.
        لو مش فاكره، الطريقة الوحيدة إنك تمسح البرنامج وتبدأ من جديد — وده <b>هيمسح كل العمال والحسابات</b>.
        <button class="btn danger block" style="margin-top:12px" data-act="reset-app">امسح كل حاجة وابدأ من جديد</button>
      </div>
    </div>`;
  }

  function setupView() {
    return `
    <div class="gate">
      <div class="gate-logo">${LOCK_ICON}</div>
      <h1>اعمل باسورد للبرنامج</h1>
      <div class="sub">علشان محدش يفتح حساباتك من الموبايل</div>
      <form id="setup-form">
        <input class="input" id="setup-pw" name="pw" type="password" autocomplete="new-password" enterkeyhint="next" placeholder="الباسورد الجديد" aria-label="الباسورد الجديد" autofocus required>
        <input class="input" id="setup-pw2" name="pw2" type="password" autocomplete="new-password" enterkeyhint="done" placeholder="تأكيد الباسورد" aria-label="تأكيد الباسورد" required>
        <div class="gate-err" id="setup-err" role="alert"></div>
        <button class="btn primary block" type="submit" id="setup-btn">احفظ وابدأ</button>
      </form>
      <div class="gate-note">
        <b>4 حروف أو أرقام على الأقل.</b><br>
        الباسورد على الموبايل ده بس، ومفيش طريقة نرجّعه لو نسيته. بياناتك (العمال والحسابات) زي ما هي ومش هتتأثر.
      </div>
      <button class="gate-link" data-act="demo-start">شوف نسخة تجريبية</button>
    </div>`;
  }

  function settingsSheet() {
    const demo = mode === 'demo';
    openModal(`
      <div class="sheet-head"><h2>الإعدادات</h2><button class="close-btn" data-act="close" aria-label="قفل">✕</button></div>

      <div class="sheet-sub">بيانات المحل</div>
      <form id="brand-form">
        <div class="field"><label for="b-shop">اسم المحل <span class="hint">بيظهر في أول البرنامج وفي النسخة الاحتياطية</span></label>
          <input class="input" id="b-shop" name="shop" value="${esc(brand.shop)}" placeholder="مثال: محل النور للخردة" autocomplete="off"></div>
        <div class="field"><label for="b-phone">تليفون المحل <span class="hint">اختياري</span></label>
          <input class="input" id="b-phone" name="phone" type="tel" inputmode="tel" value="${esc(brand.phone)}" placeholder="01xxxxxxxxx"></div>
        <button class="btn primary block" type="submit">حفظ بيانات المحل</button>
      </form>

      ${demo ? `
        <div class="sheet-sub" style="margin-top:20px">النسخة التجريبية</div>
        <p class="gate-note" style="margin-top:0">انت دلوقتي في نسخة تجريبية ببيانات أمثلة. بياناتك الحقيقية متخزنة لوحدها ومش اتلمست.</p>
        <button class="btn danger block" style="margin-top:10px" data-act="demo-exit">امسح التجربة وارجع لبياناتي</button>
      ` : `
        <div class="sheet-sub" style="margin-top:20px">الباسورد</div>
        <form id="pw-form">
          <div class="field"><label for="cur-pw">الباسورد الحالي</label>
            <input class="input" id="cur-pw" name="cur" type="password" autocomplete="current-password" placeholder="••••" required></div>
          <div class="field"><label for="new-pw">الباسورد الجديد</label>
            <input class="input" id="new-pw" name="next" type="password" autocomplete="new-password" placeholder="4 حروف أو أرقام على الأقل" required></div>
          <div class="field"><label for="new-pw2">تأكيد الباسورد الجديد</label>
            <input class="input" id="new-pw2" name="next2" type="password" autocomplete="new-password" placeholder="اكتبه تاني" required></div>
          <div class="gate-err" id="pw-err" role="alert" style="text-align:start"></div>
          <div class="sheet-actions"><button class="btn primary" type="submit">غيّر الباسورد</button><button class="btn" type="button" data-act="close">إلغاء</button></div>
        </form>
        <button class="btn ghost block" style="margin-top:12px" data-act="lock-now">اقفل البرنامج دلوقتي</button>
        <button class="btn ghost block" style="margin-top:10px" data-act="demo-start">شوف نسخة تجريبية</button>
        <p class="gate-note" style="margin-top:12px">البيانات (العمال والحسابات) على الموبايل ده بس، والباسورد متخزن مشفّر ومش بيتسجل عند حد.</p>
      `}
    `);
  }

  /* ================= home ================= */  /* ================= home ================= */
  function recentActivity(n) {
    const items = [];
    for (const e of db.wentries) {
      const w = getWorker(e.workerId); if (!w) continue;
      const parts = [];
      if (num(e.days)) parts.push(fmt(e.days) + ' يوم');
      if (num(e.advance)) parts.push('سلفة ' + fmt(e.advance));
      if (num(e.pay)) parts.push('دفعة ' + fmt(e.pay));
      items.push({ date: e.date, tab: 'worker', id: w.id, name: w.name, sub: parts.join(' · ') || 'حركة', amount: entryEarned(e), tone: 'w', sign: '' });
    }
    for (const e of db.lentries) {
      const p = getPerson(e.personId); if (!p) continue;
      const k = LEDGER_KINDS[e.kind];
      items.push({ date: e.date, tab: 'person', id: p.id, name: p.name, sub: k.label + (e.note ? ' · ' + e.note : ''), amount: num(e.amount), tone: 'l', sign: '' });
    }
    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, n);
  }

  function homeView() {
    const nudge = mode === 'demo' ? { show: false } : backupState();
    const wBal = workersBalance();
    const lt = ledgerTotals();
    const acts = recentActivity(5);
    return `
    <header class="top">
      <div class="top-row">
        <div class="brand-wrap"><img class="brand-mark" src="./icons/icon-192.png" width="34" height="34" alt="" decoding="async"><div class="brand">${esc(brandName())}<small>${brand.shop ? 'العمال والحسابات' : 'العمال والناس اللي عليهم واللي ليهم'}</small></div></div>
        <button class="icon-btn" data-act="settings" aria-label="الإعدادات"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="7" cy="17" r="2.2"/></svg></button>
      </div>
    </header>
    <main>
      ${hasCrypto ? '' : '<div class="card" style="padding:12px 14px;font-size:12.5px;color:var(--muted);font-weight:600;line-height:1.6">القفل شغال بس لما البرنامج يتفتح من اللينك (https). افتح اللينك من المتصفح علشان الباسورد يشتغل.</div>'}
      <div class="stats">
        <button class="card stat ${wBal > 0.004 ? 'out' : 'in'}" data-act="tab" data-tab="workers" style="text-align:start">
          <span class="lbl">الباقي للعمال <span class="hint2">كل الفترات</span></span>
          <span class="val">${fmt(Math.abs(wBal))}<span class="cur">ج.م</span></span>
        </button>
        <button class="card stat ${lt.net < -0.004 ? 'out' : 'in'}" data-act="tab" data-tab="people" style="text-align:start">
          <span class="lbl">صافي الحسابات <span class="hint2">${lt.net < -0.004 ? 'عليك' : 'ليك'}</span></span>
          <span class="val">${fmt(Math.abs(lt.net))}<span class="cur">ج.م</span></span>
        </button>
      </div>

      <div class="card" style="padding:13px 14px;display:flex;justify-content:space-between;gap:10px;font-size:13px;font-weight:700;color:var(--muted)">
        <span>الناس اللي عليهم: <b style="color:var(--red-bright);font-size:15px">${fmt(lt.owed)}</b></span>
        <span>اللي انت عليك: <b style="color:var(--red-bright);font-size:15px">${fmt(lt.owe)}</b></span>
      </div>

      ${nudge.show ? `<div class="nudge">
        <div class="nudge-txt"><b>خد نسخة احتياطية</b><span>${nudge.days === null ? 'لسه معملتش نسخة ولا مرة' : 'آخر نسخة كانت من ' + nudge.days + ' يوم'}</span></div>
        <button class="btn primary small" data-act="export">نزّل نسخة</button>
        <button class="nudge-x" data-act="dismiss-nudge" aria-label="فكّرني بعدين">✕</button>
      </div>` : ''}

      <div class="section-title"><h2>آخر الحركات</h2><span class="hint">${db.wentries.length + db.lentries.length ? 'من القسمين' : ''}</span></div>
      ${acts.length ? `<div class="card list">${acts.map(a => `
        <button class="act" data-act="open-${a.tab}" data-id="${esc(a.id)}">
          <span class="dot ${a.tone}">${a.tone === 'w' ? 'ع' : 'ح'}</span>
          <span class="atxt"><span class="aname">${esc(a.name)}</span><span class="asub">${esc(a.sub)}</span></span>
          <span style="text-align:end"><span class="aamt">${a.sign}${fmt(a.amount)}</span><br><span class="adate">${dateLabel(a.date)}</span></span>
        </button>`).join('')}</div>`
      : `<div class="card empty"><div class="big">${ICON.book}</div><p>لسه مفيش حركات.<br>ابدأ من تاب العمال أو الحسابات تحت.</p></div>`}

      <div class="card backup" id="backup">
        <h3>نسخة احتياطية</h3>
        <p>البيانات (العمال والحسابات) محفوظة على الموبايل ده بس. نزّل نسخة كل فترة، ولو غيّرت الموبايل استوردها هنا.</p>
        <div class="row">
          <button class="btn ghost small" data-act="export">⬇ نزّل نسخة</button>
          <button class="btn ghost small" data-act="import">⬆ استورد نسخة</button>
        </div>
        <input type="file" id="import-file" accept="application/json,.json" class="sr-only">
      </div>

      <footer class="site-footer">
        <div>Developed by <a href="https://planet-software-eg.github.io/planet-software/" target="_blank" rel="noopener noreferrer">Planet Software</a></div>
        <div>© 2026 Copyright</div>
      </footer>
    </main>`;
  }

  /* ================= workers tab ================= */
  function workersView() {
    const t = monthTotals(ui.month);
    const remaining = workersBalance();
    const active = db.workers.filter(w => w.active);
    const inactive = db.workers.filter(w => !w.active);
    const sortByBal = arr => arr.slice().sort((a, b) => statsFor(b.id, ui.month).balance - statsFor(a.id, ui.month).balance);
    const rows = sortByBal(active).concat(sortByBal(inactive));

    const workerRow = w => {
      const s = statsFor(w.id, ui.month);
      const cls = balState(s.balance);
      const initial = (w.name || '؟').trim().charAt(0);
      return `<div class="wrow">
        <button class="wmain" data-act="open-worker" data-id="${esc(w.id)}">
          <span class="avatar ${w.active ? '' : 'dim'}">${esc(initial)}</span>
          <span class="wtxt">
            <span class="wname"><span class="nm">${esc(w.name)}</span>${w.active ? '' : '<span class="chip">موقوف</span>'}</span>
            <span class="wsub">${s.countM ? 'الشهر: ' + fmt(s.earnedM) + ' ج.م' : 'مفيش حركات الشهر ده'}</span>
            <span class="wsub">يومية ${fmt(w.rate)}${s.countM ? ' · ' + s.countM + ' حركة' : ''}</span>
          </span>
        </button>
        <span class="wbal ${cls}"><b>${fmt(Math.abs(s.balance))}</b><small>${balWord(s.balance) === 'عليه' ? 'له' : (balWord(s.balance) === 'ليه' ? 'عليه' : 'متساوي')}</small></span>
        <button class="wquick" data-act="quick-entry" data-id="${esc(w.id)}" aria-label="أضف حركة لـ ${esc(w.name)}">+</button>
      </div>`;
    };

    return `
    <header class="top">
      <div class="top-row">
        <div class="brand">العمال<small>يوميات وسلف ودفعات</small></div>
        <button class="icon-btn" data-act="settings" aria-label="الإعدادات"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="7" cy="17" r="2.2"/></svg></button>
      </div>
      <div class="month-nav" style="display:flex;align-items:center;gap:6px;margin-top:12px">
        <button class="mbtn" data-act="prev-month" aria-label="الشهر اللي فات">›</button>
        <button class="mlabel" data-act="pick-month" aria-label="اختار الشهر"><span class="cal">${ICON.cal}</span><span>${monthLabel(ui.month)}</span></button>
        <button class="mbtn" data-act="next-month" aria-label="الشهر الجاي">‹</button>
      </div>
      ${ui.month === curMonth() ? '' : '<button class="now-btn" data-act="this-month">رجّعني للشهر الحالي</button>'}
      <input type="month" id="month-pick" class="sr-only" value="${ui.month}" tabindex="-1" aria-hidden="true">
    </header>
    <main>
      <div class="stats">
        <div class="card stat"><span class="lbl">مصاريف الشهر</span><span class="val">${fmt(t.expense)}<span class="cur">ج.م</span></span></div>
        <div class="card stat"><span class="lbl">اتدفع الشهر</span><span class="val">${fmt(t.paid)}<span class="cur">ج.م</span></span></div>
        <div class="card stat total wide ${remaining > 0.004 ? 'out' : (Math.abs(remaining) < 0.004 ? '' : 'in')}" style="grid-column:1/-1">
          <span class="lbl">الباقي للعمال <span class="hint2">كل الفترات</span></span>
          <span class="val">${fmt(Math.abs(remaining))}<span class="cur">ج.م</span></span>
        </div>
      </div>

      <div class="section-title"><h2>العمال</h2><span class="hint">${db.workers.length ? db.workers.length + ' عامل · مرتبين بالأكبر باقي' : ''}</span></div>
      ${db.workers.length
        ? `<div class="card list">${rows.map(workerRow).join('')}</div>`
        : `<div class="card empty"><div class="big">${ICON.workers}</div><p>لسه مفيش عمال.<br>اضغط "عامل جديد" واكتب اسمه ويوميته.</p><div class="cta"><button class="btn primary" data-act="new-worker">+ عامل جديد</button></div></div>`}
    </main>
    <button class="fab" data-act="new-worker"><span class="plus">+</span> عامل جديد</button>`;
  }

  /* ================= worker detail ================= */
  function workerView(w) {
    const s = statsFor(w.id, null);
    const cls = balState(s.balance);
    const list = workerEntries(w.id).slice().sort((a, b) => b.date.localeCompare(a.date));
    let html = '';
    let lastMonth = '';
    for (const e of list) {
      const m = e.date.slice(0, 7);
      if (m !== lastMonth) {
        const ms = statsFor(w.id, m);
        html += `<div class="month-sep"><span>${monthLabel(m)}</span><span>${fmt(ms.earnedM)} ج.م</span></div>`;
        lastMonth = m;
      }
      const earned = entryEarned(e);
      const tags = [];
      if (num(e.advance)) tags.push(`<span class="tag charge">سلفة ${fmt(e.advance)}</span>`);
      if (num(e.pay)) tags.push(`<span class="tag pay">دفعة ${fmt(e.pay)}</span>`);
      if (e.note) tags.push(`<span class="tag note">${esc(e.note)}</span>`);
      const net = round2(earned - num(e.advance) - num(e.pay));
      html += `<button class="entry" data-act="edit-entry" data-id="${esc(e.id)}">
        <span class="date-chip"><b>${Number(e.date.slice(8, 10))}</b><small>${shortMonth(m)}</small></span>
        <span class="etxt">
          <span class="eline">${num(e.days) ? fmt(e.days) + ' يوم × ' + fmt(e.rate) + ' = ' + fmt(earned) + ' ج.م' : 'من غير أيام شغل'}</span>
          ${tags.length ? `<span class="etags">${tags.join('')}</span>` : ''}
        </span>
        ${Math.abs(net - earned) > 0.004 ? `<span class="ebal ${net < -0.004 ? 'neg' : 'pos'}"><small>صافي</small>${fmt(Math.abs(net))}</span>` : ''}
      </button>`;
    }

    return `
    <header class="top">
      <div class="top-row">
        <button class="back-btn" data-act="tab" data-tab="workers">→ العمال</button>
        <button class="icon-btn" data-act="edit-worker" data-id="${esc(w.id)}" aria-label="تعديل العامل">✎</button>
      </div>
      <h1>${esc(w.name)}${w.active ? '' : ' <span class="chip">موقوف</span>'}</h1>
      <div class="meta">
        <span>اليومية: ${fmt(w.rate)} ج.م</span>
        ${w.phone ? `<a href="tel:${esc(w.phone)}">${esc(w.phone)}</a>` : ''}
        <span>${s.countAll} حركة</span>
      </div>
    </header>
    <main>
      <div class="banner ${cls === 'neg' ? 'neg' : (cls === 'zero' ? 'zero' : '')}">
        <div>
          <div class="bl">${s.balance > 0.004 ? 'الباقي له' : (s.balance < -0.004 ? 'الباقي عليه' : 'الحساب متساوي')}</div>
          <div class="bv">${fmt(Math.abs(s.balance))}<small>ج.م</small></div>
        </div>
        <div class="bmeta">
          <div>${list.length ? 'آخر حركة ' + dateLabel(list[0].date) : 'مفيش حركات'}</div>
          <div>${s.countAll} حركة</div>
        </div>
      </div>
      <div class="stats">
        <div class="card stat"><span class="lbl">إجمالي اللي اشتغله</span><span class="val">${fmt(s.earnedAll)}<span class="cur">ج.م</span></span></div>
        <div class="card stat"><span class="lbl">السلف</span><span class="val">${fmt(s.advAll)}<span class="cur">ج.م</span></span></div>
        <div class="card stat"><span class="lbl">الدفعات</span><span class="val">${fmt(s.payAll)}<span class="cur">ج.م</span></span></div>
        <div class="card stat"><span class="lbl">إجمالي اللي خده</span><span class="val">${fmt(round2(s.advAll + s.payAll))}<span class="cur">ج.م</span></span></div>
      </div>
      <div class="section-title"><h2>الحركات</h2><span class="hint">${list.length ? 'اضغط على أي حركة تعدّلها' : ''}</span></div>
      ${list.length
        ? `<div class="card list">${html}</div>`
        : `<div class="card empty"><div class="big">${ICON.book}</div><p>مفيش حركات لسه.<br>سجّل أيام الشغل أو سلفة أو دفعة.</p><div class="cta"><button class="btn primary" data-act="new-entry" data-id="${esc(w.id)}">+ حركة جديدة</button></div></div>`}
    </main>
    <button class="fab" data-act="new-entry" data-id="${esc(w.id)}"><span class="plus">+</span> حركة جديدة</button>`;
  }

  /* ================= modals ================= */
  function openModal(html) {
    modalRoot.innerHTML = `<div class="overlay" data-act="overlay-close"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
    const first = modalRoot.querySelector('input:not([type=hidden]):not(.sr-only),textarea');
    if (first) setTimeout(() => first.focus(), 60);
  }
  function closeModal() { modalRoot.innerHTML = ''; }

  function workerForm(w) {
    const isNew = !w;
    openModal(`
      <div class="sheet-head"><h2>${isNew ? 'عامل جديد' : 'تعديل العامل'}</h2><button class="close-btn" data-act="close" aria-label="قفل">✕</button></div>
      <form id="worker-form" data-id="${w ? esc(w.id) : ''}">
        <div class="field"><label for="w-name">اسم العامل</label>
          <input class="input" id="w-name" name="name" value="${w ? esc(w.name) : ''}" placeholder="مثال: أسطى محمود" autocomplete="off" required></div>
        <div class="field"><label for="w-rate">اليومية <span class="hint">بالجنيه في اليوم</span></label>
          <input class="input money" id="w-rate" name="rate" type="number" inputmode="decimal" step="any" min="0" value="${w ? (w.rate || '') : ''}" placeholder="250"></div>
        <div class="field"><label for="w-phone">التليفون <span class="hint">اختياري</span></label>
          <input class="input" id="w-phone" name="phone" type="tel" inputmode="tel" value="${w ? esc(w.phone) : ''}" placeholder="01xxxxxxxxx"></div>
        <div class="switch-row">
          <div class="txt">شغال معايا دلوقتي<small>لو وقفته، حسابه بيفضل موجود</small></div>
          <label class="switch"><input type="checkbox" name="active" ${(!w || w.active) ? 'checked' : ''}><span class="track"></span><span class="knob"></span></label>
        </div>
        <div class="sheet-actions">
          <button class="btn primary" type="submit">حفظ</button>
          <button class="btn" type="button" data-act="close">إلغاء</button>
        </div>
        ${isNew ? '' : `<button class="btn danger block" style="margin-top:10px" type="button" data-act="delete-worker" data-id="${esc(w.id)}">امسح العامل</button>`}
      </form>`);
  }

  function entryForm(worker, entry) {
    const isNew = !entry;
    const e = entry || { date: defaultEntryDate(), days: 1, rate: worker.rate, advance: 0, pay: 0, note: '' };
    openModal(`
      <div class="sheet-head"><h2>${isNew ? 'حركة جديدة' : 'تعديل الحركة'}</h2><button class="close-btn" data-act="close" aria-label="قفل">✕</button></div>
      <div style="font-size:13px;color:var(--muted);font-weight:700;margin:-6px 0 12px">${esc(worker.name)} · يومية ${fmt(worker.rate)} ج.م</div>
      <form id="entry-form" data-id="${entry ? esc(entry.id) : ''}" data-worker="${esc(worker.id)}">
        <div class="field"><label for="e-date">التاريخ</label>
          <input class="input" id="e-date" name="date" type="date" value="${esc(e.date)}" required></div>
        <div class="two">
          <div class="field"><label for="e-days">أيام الشغل</label>
            <input class="input money" id="e-days" name="days" type="number" inputmode="decimal" step="any" min="0" value="${e.days === 0 ? '' : e.days}" placeholder="1"></div>
          <div class="field"><label for="e-rate">اليومية</label>
            <input class="input money" id="e-rate" name="rate" type="number" inputmode="decimal" step="any" min="0" value="${e.rate || ''}" placeholder="250"></div>
        </div>
        <div class="two">
          <div class="field"><label for="e-adv">سلفة</label>
            <input class="input money" id="e-adv" name="advance" type="number" inputmode="decimal" step="any" min="0" value="${e.advance || ''}" placeholder="0"></div>
          <div class="field"><label for="e-pay">دفعة</label>
            <input class="input money" id="e-pay" name="pay" type="number" inputmode="decimal" step="any" min="0" value="${e.pay || ''}" placeholder="0"></div>
        </div>
        <div class="preview" id="e-preview"><span>المستحق في الحركة</span><b>0 ج.م</b></div>
        <div class="field"><label for="e-note">ملاحظة <span class="hint">اختياري</span></label>
          <input class="input" id="e-note" name="note" value="${esc(e.note)}" placeholder="مثال: شغل مخزن" autocomplete="off"></div>
        <div class="sheet-actions">
          <button class="btn primary" type="submit">حفظ</button>
          <button class="btn" type="button" data-act="close">إلغاء</button>
        </div>
        ${isNew ? '' : `<button class="btn danger block" style="margin-top:10px" type="button" data-act="delete-entry" data-id="${esc(entry.id)}">امسح الحركة</button>`}
      </form>`);
    updatePreview();
  }

  function defaultEntryDate() {
    const m = ui.month || curMonth();
    return m === curMonth() ? todayISO() : m + '-01';
  }

  function updatePreview() {
    const box = $('#e-preview');
    if (!box) return;
    const days = num($('#e-days') && $('#e-days').value);
    const rate = num($('#e-rate') && $('#e-rate').value);
    const adv = num($('#e-adv') && $('#e-adv').value);
    const pay = num($('#e-pay') && $('#e-pay').value);
    const earned = round2(days * rate);
    const net = round2(earned - adv - pay);
    box.innerHTML = `<span>المستحق ${fmt(earned)} ج.م</span><b>${net < 0 ? 'عليه ' : ''}${fmt(Math.abs(net))} ج.م</b>`;
  }

  function confirmBox(text, okLabel, danger) {
    return new Promise(resolve => {
      openModal(`
        <div class="sheet-head"><h2>متأكد؟</h2><button class="close-btn" data-act="close" aria-label="قفل">✕</button></div>
        <div class="confirm-box"><p>${text}</p></div>
        <div class="sheet-actions" style="margin-top:16px">
          <button class="btn ${danger ? 'danger' : 'primary'}" id="confirm-yes">${okLabel || 'تمام'}</button>
          <button class="btn" id="confirm-no">إلغاء</button>
        </div>`);
      $('#confirm-yes').addEventListener('click', () => { closeModal(); resolve(true); });
      $('#confirm-no').addEventListener('click', () => { closeModal(); resolve(false); });
    });
  }

  /* ================= people tab ================= */
  function peopleRows() {
    const q = ui.q.trim().toLowerCase();
    const match = p => !q || (p.name + ' ' + p.note).toLowerCase().includes(q);
    return db.people.filter(match).map(p => ({ p, b: balanceOf(p.id) })).sort((a, b) => b.b - a.b);
  }

  function peopleListHTML() {
    const rows = peopleRows();
    const q = ui.q.trim();
    const personRow = ({ p, b }) => {
      const cls = balState(b);
      const initial = (p.name || '؟').trim().charAt(0);
      return `<div class="wrow">
        <button class="wmain" data-act="open-person" data-id="${esc(p.id)}">
          <span class="avatar ${Math.abs(b) > 0.004 ? '' : 'dim'}">${esc(initial)}</span>
          <span class="wtxt">
            <span class="wname"><span class="nm">${esc(p.name)}</span></span>
            <span class="wsub">${[p.note, p.phone ? p.phone : (db.lentries.filter(x => x.personId === p.id).length ? db.lentries.filter(x => x.personId === p.id).length + ' حركة' : 'من غير حركات')].filter(Boolean).map(esc).join(' · ')}</span>
          </span>
        </button>
        <span class="wbal ${cls}"><b>${fmt(Math.abs(b))}</b><small>${balWord(b)}</small></span>
        <button class="wquick" data-act="quick-ledger" data-id="${esc(p.id)}" aria-label="أضف حركة لـ ${esc(p.name)}">+</button>
      </div>`;
    };
    const hint = db.people.length ? (q ? rows.length + ' من ' + db.people.length : db.people.length + ' حساب · مرتبين بالأكبر باقي') : '';
    return `<div class="section-title"><h2>الناس</h2><span class="hint">${hint}</span></div>
      ${db.people.length
        ? (rows.length ? `<div class="card list">${rows.map(personRow).join('')}</div>`
           : `<div class="card empty"><p>مفيش حد بالاسم ده.</p><div class="cta"><button class="btn" data-act="clear-search">مسح البحث</button></div></div>`)
        : `<div class="card empty"><div class="big">${ICON.person}</div><p>لسه مفيش حسابات.<br>ضيف أي حد ليه أو عليه فلوس.</p><div class="cta"><button class="btn primary" data-act="new-person">+ حساب جديد</button></div></div>`}`;
  }

  function peopleView() {
    const lt = ledgerTotals();
    return `
    <header class="top">
      <div class="top-row">
        <div class="brand">الحسابات<small>مين عليه ومين ليه</small></div>
        <button class="icon-btn" data-act="settings" aria-label="الإعدادات"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="7" cy="17" r="2.2"/></svg></button>
      </div>
      <div class="search-wrap">
        <span class="mag">${ICON.mag}</span>
        <input class="search-input" id="q" type="search" inputmode="search" placeholder="دوّر على اسم" value="${esc(ui.q)}" autocomplete="off">
      </div>
    </header>
    <main>
      <div class="stats">
        <div class="card stat in"><span class="lbl">عليه للناس <span class="hint2">هما اللي عليهم</span></span><span class="val">${fmt(lt.owed)}<span class="cur">ج.م</span></span></div>
        <div class="card stat out"><span class="lbl">ليه للناس <span class="hint2">انت اللي عليك</span></span><span class="val">${fmt(lt.owe)}<span class="cur">ج.م</span></span></div>
      </div>
      <div id="people-list">${peopleListHTML()}</div>
    </main>
    <button class="fab" data-act="new-person"><span class="plus">+</span> حساب جديد</button>`;
  }

  /* ================= person detail ================= */
  function personView(p) {
    const st = ledgerStats(p.id);
    const cls = balState(st.balance);
    const hist = ledgerHistory(p).slice().reverse();
    let html = '';
    let lastMonth = '';
    for (const e of hist) {
      const m = e.date.slice(0, 7);
      if (m !== lastMonth) { html += `<div class="month-sep"><span>${monthLabel(m)}</span></div>`; lastMonth = m; }
      const k = LEDGER_KINDS[e.kind];
      const after = e.run;
      html += `<button class="entry" data-act="edit-ledger" data-id="${esc(e.id)}">
        <span class="date-chip"><b>${Number(e.date.slice(8, 10))}</b><small>${shortMonth(m)}</small></span>
        <span class="etxt">
          <span class="eline">${fmt(e.amount)} ج.م</span>
          <span class="etags"><span class="tag ${k.isPay ? 'pay' : 'charge'}">${k.label}</span>${e.note ? `<span class="tag note">${esc(e.note)}</span>` : ''}</span>
        </span>
        <span class="ebal ${balState(after)}"><small>باقي</small>${fmt(Math.abs(after))}</span>
      </button>`;
    }
    if (p.opening) {
      html += `<div class="month-sep"><span>البداية · رصيد افتتاحي</span><span>${fmt(p.opening)} ج.م</span></div>
      <div class="entry" style="cursor:default">
        <span class="date-chip"><b>•</b><small>بداية</small></span>
        <span class="etxt"><span class="eline">${fmt(p.opening)} ج.م</span>
          <span class="etags"><span class="tag ${p.openingDir === 'he_owes' ? 'charge' : 'pay'}">${p.openingDir === 'he_owes' ? 'كان عليه' : 'كان ليه'}</span></span></span>
      </div>`;
    }

    return `
    <header class="top">
      <div class="top-row">
        <button class="back-btn" data-act="tab" data-tab="people">→ الحسابات</button>
        <button class="icon-btn" data-act="edit-person" data-id="${esc(p.id)}" aria-label="تعديل الحساب">✎</button>
      </div>
      <h1>${esc(p.name)}</h1>
      <div class="meta">
        ${p.note ? `<span>${esc(p.note)}</span>` : ''}
        ${p.phone ? `<a href="tel:${esc(p.phone)}">${esc(p.phone)}</a>` : ''}
        <span>${db.lentries.filter(e => e.personId === p.id).length} حركة</span>
      </div>
    </header>
    <main>
      <div class="banner ${cls === 'neg' ? 'neg' : (cls === 'zero' ? 'zero' : '')}">
        <div>
          <div class="bl">${st.balance > 0.004 ? 'عليه' : (st.balance < -0.004 ? 'ليه (انت اللي عليك)' : 'الحساب متساوي')}</div>
          <div class="bv">${fmt(Math.abs(st.balance))}<small>ج.م</small></div>
        </div>
        <div class="bmeta">
          <div>${hist.length ? 'آخر حركة ' + dateLabel(hist[0].date) : 'مفيش حركات'}</div>
          <div>${hist.length} حركة</div>
        </div>
      </div>
      <div class="stats">
        <div class="card stat"><span class="lbl">إجمالي اللي اتحسب</span><span class="val">${fmt(st.charged)}<span class="cur">ج.م</span></span></div>
        <div class="card stat"><span class="lbl">إجمالي اللي اتدفع</span><span class="val">${fmt(st.paid)}<span class="cur">ج.م</span></span></div>
      </div>
      <div class="section-title"><h2>السجل</h2><span class="hint">${hist.length ? 'اضغط على أي حركة تعدّلها' : ''}</span></div>
      ${hist.length || p.opening
        ? `<div class="card list">${html}</div>`
        : `<div class="card empty"><div class="big">${ICON.book}</div><p>مفيش حركات لسه.<br>سجّل دفعة أو مبلغ اتحسب.</p><div class="cta"><button class="btn primary" data-act="new-ledger" data-id="${esc(p.id)}">+ حركة جديدة</button></div></div>`}
    </main>
    <button class="fab" data-act="new-ledger" data-id="${esc(p.id)}"><span class="plus">+</span> حركة جديدة</button>`;
  }

  /* ================= person + ledger forms ================= */
  function personForm(p) {
    const isNew = !p;
    const dir = p ? p.openingDir : 'he_owes';
    openModal(`
      <div class="sheet-head"><h2>${isNew ? 'حساب جديد' : 'تعديل الحساب'}</h2><button class="close-btn" data-act="close" aria-label="قفل">✕</button></div>
      <form id="person-form" data-id="${p ? esc(p.id) : ''}">
        <div class="field"><label for="p-name">الاسم</label>
          <input class="input" id="p-name" name="name" value="${p ? esc(p.name) : ''}" placeholder="مثال: محمد" autocomplete="off" required></div>
        <div class="field"><label for="p-note">ملاحظة <span class="hint">اختياري — زي: تاجر خردة</span></label>
          <input class="input" id="p-note" name="note" value="${p ? esc(p.note) : ''}" placeholder="تاجر خردة" autocomplete="off"></div>
        <div class="field"><label for="p-phone">التليفون <span class="hint">اختياري</span></label>
          <input class="input" id="p-phone" name="phone" type="tel" inputmode="tel" value="${p ? esc(p.phone) : ''}" placeholder="01xxxxxxxxx"></div>
        <div class="field"><label for="p-open">رصيد افتتاحي <span class="hint">اختياري — لو الحساب قديم</span></label>
          <input class="input money" id="p-open" name="opening" type="number" inputmode="decimal" step="any" min="0" value="${p && p.opening ? p.opening : ''}" placeholder="0"></div>
        <div class="field">
          <label>الرصيد الافتتاحي ده</label>
          <div class="chips">
            <button type="button" class="chip-btn" data-act="pick-opening" data-dir="he_owes" aria-pressed="${dir === 'he_owes'}">عليه<small>هو اللي عليه فلوس ليك</small></button>
            <button type="button" class="chip-btn" data-act="pick-opening" data-dir="i_owe" aria-pressed="${dir === 'i_owe'}">ليه<small>انت اللي عليك فلوس ليه</small></button>
          </div>
          <input type="hidden" id="p-dir" name="openingDir" value="${dir}">
        </div>
        <div class="sheet-actions">
          <button class="btn primary" type="submit">حفظ</button>
          <button class="btn" type="button" data-act="close">إلغاء</button>
        </div>
        ${isNew ? '' : `<button class="btn danger block" style="margin-top:10px" type="button" data-act="delete-person" data-id="${esc(p.id)}">امسح الحساب</button>`}
      </form>`);
  }

  function ledgerForm(person, entry) {
    const isNew = !entry;
    const e = entry || { date: todayISO(), amount: '', kind: 'he_paid', note: '' };
    const cur = balanceOf(person.id);
    openModal(`
      <div class="sheet-head"><h2>${isNew ? 'حركة جديدة' : 'تعديل الحركة'}</h2><button class="close-btn" data-act="close" aria-label="قفل">✕</button></div>
      <div style="font-size:13px;color:var(--muted);font-weight:700;margin:-6px 0 12px">${esc(person.name)} · الباقي ${fmt(Math.abs(cur))} ${balWord(cur) === 'متساوي' ? '' : balWord(cur)}</div>
      <form id="ledger-form" data-id="${entry ? esc(entry.id) : ''}" data-person="${esc(person.id)}">
        <div class="field"><label for="l-amount">المبلغ</label>
          <input class="input money" id="l-amount" name="amount" type="number" inputmode="decimal" step="any" min="0" value="${e.amount || ''}" placeholder="0" required></div>
        <div class="field">
          <label>الحركة دي</label>
          <div class="chips">
            <button type="button" class="chip-btn" data-act="pick-kind" data-kind="he_paid" aria-pressed="${e.kind === 'he_paid'}">دفع لي<small>هو دفع لك</small></button>
            <button type="button" class="chip-btn" data-act="pick-kind" data-kind="i_paid" aria-pressed="${e.kind === 'i_paid'}">دفعت له<small>انت دفعت له</small></button>
            <button type="button" class="chip-btn" data-act="pick-kind" data-kind="he_owes" aria-pressed="${e.kind === 'he_owes'}">اتحسب عليه<small>زاد اللي عليه</small></button>
            <button type="button" class="chip-btn" data-act="pick-kind" data-kind="i_owe" aria-pressed="${e.kind === 'i_owe'}">اتحسب ليه<small>زاد اللي ليه</small></button>
          </div>
          <input type="hidden" id="l-kind" name="kind" value="${e.kind}">
        </div>
        <div class="preview" id="l-preview"></div>
        <div class="field"><label for="l-date">التاريخ</label>
          <input class="input" id="l-date" name="date" type="date" value="${esc(e.date)}" required></div>
        <div class="field"><label for="l-note">ملاحظة <span class="hint">اختياري</span></label>
          <input class="input" id="l-note" name="note" value="${esc(e.note)}" placeholder="مثال: دفعة من حساب قديم" autocomplete="off"></div>
        <div class="sheet-actions">
          <button class="btn primary" type="submit">حفظ</button>
          <button class="btn" type="button" data-act="close">إلغاء</button>
        </div>
        ${isNew ? '' : `<button class="btn danger block" style="margin-top:10px" type="button" data-act="delete-ledger" data-id="${esc(entry.id)}">امسح الحركة</button>`}
      </form>`);
    updateLedgerPreview();
  }

  function updateLedgerPreview() {
    const box = $('#l-preview');
    if (!box) return;
    const form = $('#ledger-form');
    const person = getPerson(form.dataset.person);
    const amount = num($('#l-amount').value);
    const kind = $('#l-kind').value;
    const base = person ? balanceOf(person.id) : 0;
    const before = form.dataset.id ? (function () {
      const old = db.lentries.find(x => x.id === form.dataset.id);
      return old ? round2(base - LEDGER_KINDS[old.kind].effect * num(old.amount)) : base;
    })() : base;
    const after = round2(before + LEDGER_KINDS[kind].effect * amount);
    const w = balWord(after);
    box.className = 'preview' + (after < -0.004 ? ' warn' : '');
    box.innerHTML = `<span>الباقي هيبقى</span><b>${fmt(Math.abs(after))} ج.م ${w === 'متساوي' ? '' : w}</b>`;
  }

  /* ================= events ================= */
  document.addEventListener('click', async ev => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    const id = el.dataset.id;
    if (act === 'overlay-close' && ev.target !== el) return;

    switch (act) {
      case 'overlay-close': closeModal(); break;
      case 'close': closeModal(); break;
      case 'tab':
        ui.tab = el.dataset.tab; ui.workerId = null; ui.personId = null;
        render();
        break;
      case 'home': ui.tab = 'home'; render(); break;
      case 'open-worker': ui.tab = 'worker'; ui.workerId = id; render(); break;
      case 'open-person': ui.tab = 'person'; ui.personId = id; render(); break;
      case 'new-worker': workerForm(null); break;
      case 'edit-worker': { const w = getWorker(id); if (w) workerForm(w); break; }
      case 'quick-entry': { const w = getWorker(id); if (w) entryForm(w, null); break; }
      case 'new-entry': { const w = getWorker(id || ui.workerId); if (w) entryForm(w, null); break; }
      case 'edit-entry': {
        const e = db.wentries.find(x => x.id === id);
        const w = e && getWorker(e.workerId);
        if (e && w) entryForm(w, e);
        break;
      }
      case 'new-person': personForm(null); break;
      case 'edit-person': { const p = getPerson(id); if (p) personForm(p); break; }
      case 'quick-ledger': { const p = getPerson(id); if (p) ledgerForm(p, null); break; }
      case 'new-ledger': { const p = getPerson(id || ui.personId); if (p) ledgerForm(p, null); break; }
      case 'edit-ledger': {
        const e = db.lentries.find(x => x.id === id);
        const p = e && getPerson(e.personId);
        if (e && p) ledgerForm(p, e);
        break;
      }
      case 'pick-kind': {
        $('#l-kind').value = el.dataset.kind;
        modalRoot.querySelectorAll('[data-act="pick-kind"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === el.dataset.kind)));
        updateLedgerPreview();
        break;
      }
      case 'pick-opening': {
        $('#p-dir').value = el.dataset.dir;
        modalRoot.querySelectorAll('[data-act="pick-opening"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.dir === el.dataset.dir)));
        break;
      }
      case 'clear-search': ui.q = ''; render(); break;
      case 'prev-month': ui.month = shiftMonth(ui.month, -1); render(); break;
      case 'next-month': ui.month = shiftMonth(ui.month, 1); render(); break;
      case 'this-month': ui.month = curMonth(); render(); break;
      case 'pick-month': {
        const inp = $('#month-pick');
        if (inp) { try { if (inp.showPicker) inp.showPicker(); else inp.click(); } catch (err) { inp.focus(); inp.click(); } }
        break;
      }
      case 'scroll-backup': { const b = $('#backup'); if (b) b.scrollIntoView({ behavior: 'smooth', block: 'center' }); break; }
      case 'delete-worker': {
        const w = getWorker(id); if (!w) break;
        const n = db.wentries.filter(e => e.workerId === w.id).length;
        const ok = await confirmBox(`هتمسح <b>${esc(w.name)}</b> و${n} حركة بتاعته. مش هينفع نرجّعهم تاني.`, 'امسح', true);
        if (!ok) break;
        db.workers = db.workers.filter(x => x.id !== w.id);
        db.wentries = db.wentries.filter(e => e.workerId !== w.id);
        save(); ui.tab = 'workers'; render(); toast('العامل اتمسح');
        break;
      }
      case 'delete-entry': {
        const e = db.wentries.find(x => x.id === id); if (!e) break;
        const ok = await confirmBox('هتمسح الحركة دي خلاص.', 'امسح', true);
        if (!ok) break;
        db.wentries = db.wentries.filter(x => x.id !== id);
        save(); render(); toast('الحركة اتمسحت');
        break;
      }
      case 'delete-person': {
        const p = getPerson(id); if (!p) break;
        const n = db.lentries.filter(e => e.personId === p.id).length;
        const ok = await confirmBox(`هتمسح حساب <b>${esc(p.name)}</b> و${n} حركة. مش هينفع نرجّعهم تاني.`, 'امسح', true);
        if (!ok) break;
        db.people = db.people.filter(x => x.id !== p.id);
        db.lentries = db.lentries.filter(e => e.personId !== p.id);
        save(); ui.tab = 'people'; render(); toast('الحساب اتمسح');
        break;
      }
      case 'delete-ledger': {
        const e = db.lentries.find(x => x.id === id); if (!e) break;
        const ok = await confirmBox('هتمسح الحركة دي خلاص.', 'امسح', true);
        if (!ok) break;
        db.lentries = db.lentries.filter(x => x.id !== id);
        save(); render(); toast('الحركة اتمسحت');
        break;
      }
      case 'settings': settingsSheet(); break;
      case 'demo-start': {
        mode = 'demo';
        try { localStorage.setItem(MODE_KEY, 'demo'); } catch (e) {}
        db = load();
        gate = null;
        ui.tab = 'home'; ui.workerId = null; ui.personId = null; ui.q = '';
        closeModal();
        render();
        toast('دي نسخة تجريبية — بياناتك الحقيقية زي ما هي');
        break;
      }
      case 'demo-exit': {
        const ok = await confirmBox('هنمسح بيانات النسخة التجريبية ونرجّعك لبياناتك الحقيقية.', 'امسح التجربة وارجع', true);
        if (!ok) break;
        try { localStorage.removeItem(KEY_DEMO); localStorage.setItem(MODE_KEY, 'real'); } catch (e) {}
        mode = 'real';
        db = load();
        ui.tab = 'home'; ui.workerId = null; ui.personId = null; ui.q = '';
        gate = auth ? 'lock' : 'setup';
        closeModal();
        render();
        break;
      }
      case 'dismiss-nudge': snoozeBackup(); render(); toast('هنفكرك تاني بكرة'); break;
      case 'lock-now':
        closeModal();
        gate = 'lock';
        ui.q = '';
        render();
        break;
      case 'forgot': {
        const n = $('#forgot-note');
        if (n) n.hidden = !n.hidden;
        break;
      }
      case 'reset-app': {
        const ok = await confirmBox('هيمسح كل العمال والحسابات والباسورد من الموبايل ده، ومش هينفع نرجّعهم. متأكد؟', 'امسح كل حاجة', true);
        if (!ok) break;
        try { localStorage.removeItem(KEY); localStorage.removeItem(AUTH_KEY); localStorage.removeItem(OLD_KEY); localStorage.removeItem(KEY_DEMO); localStorage.removeItem(MODE_KEY); } catch (e) {}
        mode = 'real';
        db = emptyDB();
        auth = null;
        gate = 'setup';
        ui.tab = 'home'; ui.workerId = null; ui.personId = null; ui.q = '';
        render();
        toast('اتمسح كله، ابدأ من جديد');
        break;
      }
      case 'export': exportJSON(); break;
      case 'import': { const f = $('#import-file'); if (f) f.click(); break; }
    }
  });

  document.addEventListener('input', ev => {
    if (ev.target.closest('#entry-form')) updatePreview();
    if (ev.target.closest('#ledger-form')) updateLedgerPreview();
    if (ev.target.id === 'q') {
      ui.q = ev.target.value;
      const box = $('#people-list');
      if (box) box.innerHTML = peopleListHTML();
    }
  });

  document.addEventListener('change', ev => {
    if (ev.target.id === 'month-pick') {
      const v = ev.target.value;
      if (/^\d{4}-\d{2}$/.test(v)) { ui.month = v; render(); }
    }
    if (ev.target.id === 'import-file') {
      const file = ev.target.files && ev.target.files[0];
      if (file) importJSON(file);
      ev.target.value = '';
    }
  });

  document.addEventListener('submit', async ev => {
    const f = ev.target;

    if (f.id === 'lock-form') {
      ev.preventDefault();
      const btn = $('#lock-btn'); const err = $('#lock-err');
      err.textContent = '';
      btn.disabled = true; btn.textContent = 'بنتأكد...';
      const ok = await verifyPassword(f.pw.value);
      if (ok) {
        gate = null;
        render();
        return;
      }
      btn.disabled = false; btn.textContent = 'دخول';
      err.textContent = 'الباسورد غلط، جرّب تاني';
      f.classList.add('shake');
      setTimeout(() => f.classList.remove('shake'), 320);
      f.pw.value = '';
      f.pw.focus();
      return;
    }

    if (f.id === 'setup-form') {
      ev.preventDefault();
      const err = $('#setup-err');
      const pw = f.pw.value, pw2 = f.pw2.value;
      err.textContent = '';
      if (pw.length < 4) { err.textContent = 'الباسورد لازم 4 حروف أو أرقام على الأقل'; return; }
      if (pw !== pw2) { err.textContent = 'التأكيد مش زي الباسورد'; return; }
      const btn = $('#setup-btn');
      btn.disabled = true; btn.textContent = 'بيتحفظ...';
      try { await savePassword(pw); } catch (e) { btn.disabled = false; btn.textContent = 'احفظ وابدأ'; err.textContent = 'مش قادر يحفظ، جرّب تاني'; return; }
      gate = null;
      render();
      toast('الباسورد اتحفظ');
      return;
    }

    if (f.id === 'brand-form') {
      ev.preventDefault();
      brand = { shop: f.shop.value.trim(), phone: f.phone.value.trim() };
      try { localStorage.setItem(BRAND_KEY, JSON.stringify(brand)); } catch (e) {}
      closeModal();
      render();
      toast(brand.shop ? 'اسم المحل اتحفظ' : 'اتمسح اسم المحل');
      return;
    }

    if (f.id === 'pw-form') {
      ev.preventDefault();
      const err = $('#pw-err');
      err.textContent = '';
      const cur = f.cur.value, next = f.next.value, next2 = f.next2.value;
      if (!(await verifyPassword(cur))) { err.textContent = 'الباسورد الحالي غلط'; return; }
      if (next.length < 4) { err.textContent = 'الباسورد الجديد لازم 4 حروف أو أرقام على الأقل'; return; }
      if (next !== next2) { err.textContent = 'التأكيد مش زي الباسورد الجديد'; return; }
      try { await savePassword(next); } catch (e) { err.textContent = 'مش قادر يحفظ، جرّب تاني'; return; }
      closeModal();
      toast('الباسورد اتغير');
      return;
    }

    if (f.id === 'worker-form') {
      ev.preventDefault();
      const name = f.name.value.trim();
      if (!name) { toast('اكتب اسم العامل'); return; }
      const data = { name, rate: round2(num(f.rate.value)), phone: f.phone.value.trim(), active: f.active.checked };
      if (f.dataset.id) {
        const w = getWorker(f.dataset.id);
        if (w) Object.assign(w, data);
        toast('اتحفظ');
      } else {
        db.workers.push(Object.assign({ id: uid(), createdAt: new Date().toISOString() }, data));
        toast('العامل اتضاف');
      }
      save(); closeModal(); render();
      return;
    }

    if (f.id === 'entry-form') {
      ev.preventDefault();
      const data = {
        date: f.date.value,
        days: round2(num(f.days.value)),
        rate: round2(num(f.rate.value)),
        advance: round2(num(f.advance.value)),
        pay: round2(num(f.pay.value)),
        note: f.note.value.trim()
      };
      if (!data.date) { toast('اختار التاريخ'); return; }
      if (!data.days && !data.advance && !data.pay) { toast('الحركة فاضية، اكتب أيام أو مبلغ'); return; }
      if (f.dataset.id) {
        const e = db.wentries.find(x => x.id === f.dataset.id);
        if (e) Object.assign(e, data);
        toast('اتحفظت');
      } else {
        db.wentries.push(Object.assign({ id: uid(), workerId: f.dataset.worker }, data));
        toast('الحركة اتسجلت');
      }
      save(); closeModal(); render();
      return;
    }

    if (f.id === 'person-form') {
      ev.preventDefault();
      const name = f.name.value.trim();
      if (!name) { toast('اكتب الاسم'); return; }
      const data = { name, note: f.note.value.trim(), phone: f.phone.value.trim(), opening: round2(Math.abs(num(f.opening.value))), openingDir: f.openingDir.value === 'i_owe' ? 'i_owe' : 'he_owes' };
      if (f.dataset.id) {
        const p = getPerson(f.dataset.id);
        if (p) Object.assign(p, data);
        toast('اتحفظ');
      } else {
        const p = Object.assign({ id: uid(), createdAt: new Date().toISOString() }, data);
        db.people.push(p);
        ui.personId = p.id;
        toast('الحساب اتضاف');
      }
      save(); closeModal(); render();
      return;
    }

    if (f.id === 'ledger-form') {
      ev.preventDefault();
      const amount = round2(Math.abs(num(f.amount.value)));
      if (!amount) { toast('اكتب المبلغ'); return; }
      const data = { date: f.date.value || todayISO(), amount, kind: f.kind.value, note: f.note.value.trim() };
      if (!LEDGER_KINDS[data.kind]) { toast('اختار نوع الحركة'); return; }
      if (f.dataset.id) {
        const e = db.lentries.find(x => x.id === f.dataset.id);
        if (e) Object.assign(e, data);
        toast('اتحفظت');
      } else {
        db.lentries.push(Object.assign({ id: uid(), personId: f.dataset.person }, data));
        toast('الحركة اتسجلت');
      }
      save(); closeModal(); render();
      return;
    }
  });

  /* ================= backup ================= */
  function exportJSON() {
    const payload = Object.assign({ app: 'daftar-hisabat', shop: { name: brand.shop || '', phone: brand.phone || '' }, exportedAt: new Date().toISOString() }, db);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const rawShop = (brand.shop || '').trim();
    // keep the file name ASCII: Arabic names make some browsers fall back to "download"
    const asciiShop = /^[\x20-\x7E]+$/.test(rawShop) ? rawShop.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').slice(0, 40) : '';
    a.download = 'daftar-hisabat' + (asciiShop ? '-' + asciiShop : '') + '-' + todayISO() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    markExported();
    render();
    toast('النسخة نزلت في التحميلات');
  }

  async function importJSON(file) {
    let data = null;
    try { data = JSON.parse(await file.text()); }
    catch (err) { toast('الملف مش مقروء'); return; }
    if (!data || (!Array.isArray(data.workers) && !Array.isArray(data.people))) { toast('الملف مش نسخة من البرنامج ده'); return; }
    const next = normalize(data);
    const ok = await confirmBox(
      `هيتم استبدال اللي على الجهاز بـ <b>${next.workers.length}</b> عامل و<b>${next.wentries.length}</b> حركة عمال، و<b>${next.people.length}</b> حساب و<b>${next.lentries.length}</b> حركة حسابات من الملف.`,
      'استورد', true
    );
    if (!ok) return;
    db = next;
    save();
    ui.tab = 'home'; ui.workerId = null; ui.personId = null; ui.q = '';
    render();
    toast('اتستوردت');
  }

  /* ================= boot ================= */
  if (mode === 'demo') gate = null;   // demo never asks for the password
  if (!hasCrypto) gate = null;        // file:// or old browser: no SubtleCrypto, so no lock (data stays readable)
  render();
  if (!hasCrypto) toast('القفل محتاج الموقع يفتح من اللينك (https)');

  if ('serviceWorker' in navigator) {
    // A new service worker taking over means a newer build is on the server: reload once into it.
    // Only when there was already a worker in charge, so the very first visit doesn't reload.
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      reloading = true;
      location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
        .then(reg => { reg.update().catch(() => {}); })
        .catch(() => {});
    });
  }
})();
