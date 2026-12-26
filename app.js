'use strict';
(function () {
  /* ============ helpers ============ */
  const KEY = 'masareef-v1';
  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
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
  function dateLabel(iso) {
    const p = String(iso).split('-').map(Number);
    if (p.length < 3 || !p[0]) return '—';
    const y = p[0], m = p[1], d = p[2];
    return d + ' ' + (MONTHS[m - 1] || '') + (y !== new Date().getFullYear() ? ' ' + y : '');
  }
  function shortMonth(m) { return MONTHS[Number(String(m).split('-')[1]) - 1] || ''; }

  /* ============ data ============ */
  function emptyDB() { return { version: 1, workers: [], entries: [] }; }

  function normalize(d) {
    const out = emptyDB();
    if (!d || typeof d !== 'object') return out;
    if (Array.isArray(d.workers)) {
      d.workers.forEach(w => {
        if (!w || typeof w !== 'object' || !w.id) return;
        out.workers.push({
          id: String(w.id),
          name: String(w.name || '').trim() || 'بدون اسم',
          rate: round2(num(w.rate)),
          phone: String(w.phone || ''),
          active: w.active !== false,
          createdAt: w.createdAt || new Date().toISOString()
        });
      });
    }
    const ids = new Set(out.workers.map(w => w.id));
    if (Array.isArray(d.entries)) {
      d.entries.forEach(e => {
        if (!e || typeof e !== 'object' || !e.id || !e.workerId) return;
        if (!ids.has(String(e.workerId))) return;
        out.entries.push({
          id: String(e.id),
          workerId: String(e.workerId),
          date: /^\d{4}-\d{2}-\d{2}$/.test(String(e.date)) ? String(e.date) : todayISO(),
          days: num(e.days),
          rate: num(e.rate),
          advance: num(e.advance),
          pay: num(e.pay),
          note: String(e.note || '')
        });
      });
    }
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return emptyDB();
      return normalize(JSON.parse(raw));
    } catch (err) { return emptyDB(); }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (err) { toast('مش قادر أحفظ على الجهاز، المساحة مليانة'); }
  }

  let db = load();
  const ui = { view: 'home', workerId: null, month: curMonth() };

  /* ============ money maths ============ */
  const entryEarned = e => round2(num(e.days) * num(e.rate));

  function statsFor(workerId, month) {
    const s = { earnedAll: 0, advAll: 0, payAll: 0, earnedM: 0, advM: 0, payM: 0, countAll: 0, countM: 0 };
    for (const e of db.entries) {
      if (e.workerId !== workerId) continue;
      const earned = entryEarned(e);
      s.earnedAll += earned; s.advAll += num(e.advance); s.payAll += num(e.pay); s.countAll++;
      if (month && e.date.slice(0, 7) === month) {
        s.earnedM += earned; s.advM += num(e.advance); s.payM += num(e.pay); s.countM++;
      }
    }
    s.earnedAll = round2(s.earnedAll); s.advAll = round2(s.advAll); s.payAll = round2(s.payAll);
    s.earnedM = round2(s.earnedM); s.advM = round2(s.advM); s.payM = round2(s.payM);
    s.outM = round2(s.advM + s.payM);
    s.balance = round2(s.earnedAll - s.advAll - s.payAll);
    return s;
  }

  function monthTotals(month) {
    let expense = 0, paid = 0;
    for (const w of db.workers) {
      const s = statsFor(w.id, month);
      expense += s.earnedM; paid += s.outM;
    }
    return { expense: round2(expense), paid: round2(paid) };
  }
  function totalRemaining() {
    let t = 0;
    for (const w of db.workers) t += statsFor(w.id, null).balance;
    return round2(t);
  }

  function balState(b) {
    if (b > 0.004) return 'pos';
    if (b < -0.004) return 'neg';
    return 'zero';
  }
  function balWord(b) {
    if (b > 0.004) return 'له';
    if (b < -0.004) return 'عليه';
    return 'متساوي';
  }

  /* ============ shell ============ */
  const app = $('#app');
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
    if (ui.view === 'worker' && getWorker(ui.workerId)) app.innerHTML = workerView(getWorker(ui.workerId));
    else { ui.view = 'home'; app.innerHTML = homeView(); }
    window.scrollTo(0, 0);
  }

  /* inline icons (no emoji, so nothing shows as an empty box on old Android fonts) */
  const ICON = {
    cal: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    worker: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.4"/><path d="M4.5 20c.6-3.6 3.7-5.6 7.5-5.6s6.9 2 7.5 5.6"/></svg>',
    list: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>'
  };

  const getWorker = id => db.workers.find(w => w.id === id) || null;
  const entriesOf = id => db.entries.filter(e => e.workerId === id).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  /* ============ home ============ */
  function homeView() {
    const t = monthTotals(ui.month);
    const remaining = totalRemaining();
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
          <span class="avatar ${w.active ? '' : 'off'}">${esc(initial)}</span>
          <span class="wtxt">
            <span class="wname">${esc(w.name)}${w.active ? '' : '<span class="chip">موقوف</span>'}</span>
            <span class="wsub">${s.countM ? 'الشهر: ' + fmt(s.earnedM) + ' ج.م' : 'مفيش حركات الشهر ده'}</span>
            <span class="wsub">يومية ${fmt(w.rate)}${s.countM ? ' · ' + s.countM + ' حركة' : ''}</span>
          </span>
        </button>
        <span class="wbal ${cls}">
          <b>${fmt(Math.abs(s.balance))}</b>
          <small>${balWord(s.balance)}</small>
        </span>
        <button class="wquick" data-act="quick-entry" data-id="${esc(w.id)}" aria-label="أضف حركة لـ ${esc(w.name)}">+</button>
      </div>`;
    };

    return `
    <header class="top">
      <div class="top-row">
        <div class="brand">مصاريف العمال<small>حساب اليوميات والسلف والباقي</small></div>
        <button class="icon-btn" data-act="scroll-backup" aria-label="نسخة احتياطية">${ICON.down}</button>
      </div>
      <div class="month-nav">
        <button class="mbtn" data-act="prev-month" aria-label="الشهر اللي فات">›</button>
        <button class="mlabel" data-act="pick-month" aria-label="اختار الشهر"><span class="cal">${ICON.cal}</span><span id="month-text">${monthLabel(ui.month)}</span></button>
        <button class="mbtn" data-act="next-month" aria-label="الشهر الجاي">‹</button>
      </div>
      ${ui.month === curMonth() ? '' : '<button class="now-btn" data-act="this-month">رجّعني للشهر الحالي</button>'}
      <input type="month" id="month-pick" class="sr-only" value="${ui.month}" tabindex="-1" aria-hidden="true">
    </header>
    <main>
      <div class="stats">
        <div class="card stat">
          <span class="lbl">مصاريف الشهر</span>
          <span class="val">${fmt(t.expense)}<span class="cur">ج.م</span></span>
        </div>
        <div class="card stat">
          <span class="lbl">اتدفع الشهر</span>
          <span class="val">${fmt(t.paid)}<span class="cur">ج.م</span></span>
        </div>
        <div class="card stat total wide ${remaining < -0.004 ? 'owed' : (Math.abs(remaining) < 0.004 ? 'clear' : '')}">
          <span class="lbl">الباقي للعمال <span class="hint2">كل الفترات</span></span>
          <span class="val">${fmt(Math.abs(remaining))}<span class="cur">ج.م</span></span>
        </div>
      </div>

      <div class="section-title">
        <h2>العمال</h2>
        <span class="hint">${db.workers.length ? db.workers.length + ' عامل · مرتبين بالأكبر باقي' : ''}</span>
      </div>

      ${db.workers.length
        ? `<div class="card list">${rows.map(workerRow).join('')}</div>`
        : `<div class="card empty">
             <div class="big">${ICON.worker}</div>
             <p>لسه مفيش عمال.<br>اضغط "عامل جديد" واكتب اسمه ويوميته.</p>
             <div class="cta"><button class="btn primary" data-act="new-worker">+ عامل جديد</button></div>
           </div>`}

      <div class="card backup" id="backup">
        <h3>نسخة احتياطية</h3>
        <p>البيانات محفوظة على الموبايل ده بس. نزّل نسخة كل فترة، ولو غيّرت الموبايل استوردها هنا.</p>
        <div class="row">
          <button class="btn ghost small" data-act="export">⬇ نزّل نسخة</button>
          <button class="btn ghost small" data-act="import">⬆ استورد نسخة</button>
        </div>
        <input type="file" id="import-file" accept="application/json,.json" class="sr-only">
      </div>
    </main>
    <button class="fab" data-act="new-worker"><span class="plus">+</span> عامل جديد</button>`;
  }

  /* ============ worker ============ */
  function workerView(w) {
    const s = statsFor(w.id, null);
    const cls = balState(s.balance);
    const list = entriesOf(w.id);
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
      if (num(e.advance)) tags.push(`<span class="tag adv">سلفة ${fmt(e.advance)}</span>`);
      if (num(e.pay)) tags.push(`<span class="tag pay">دفعة ${fmt(e.pay)}</span>`);
      if (e.note) tags.push(`<span class="tag note">${esc(e.note)}</span>`);
      const net = round2(earned - num(e.advance) - num(e.pay));
      html += `<button class="entry" data-act="edit-entry" data-id="${esc(e.id)}">
        <span class="date-chip"><b>${Number(e.date.slice(8, 10))}</b><small>${shortMonth(m)}</small></span>
        <span class="etxt">
          <span class="eline">${num(e.days) ? fmt(e.days) + ' يوم × ' + fmt(e.rate) + ' = ' + fmt(earned) + ' ج.م' : 'من غير أيام شغل'}</span>
          ${tags.length ? `<span class="etags">${tags.join('')}</span>` : ''}
        </span>
        ${Math.abs(net - earned) > 0.004
          ? `<span class="ebal ${net < -0.004 ? 'neg' : ''}"><small>صافي</small>${fmt(Math.abs(net))}</span>`
          : ''}
      </button>`;
    }

    return `
    <header class="top">
      <div class="top-row">
        <button class="back-btn" data-act="home">→ رجوع</button>
        <button class="icon-btn" data-act="edit-worker" data-id="${esc(w.id)}" aria-label="تعديل العامل">✎</button>
      </div>
      <h1>${esc(w.name)}${w.active ? '' : ' <span class="chip" style="font-size:11px;background:rgba(255,255,255,.18);padding:2px 7px;border-radius:6px">موقوف</span>'}</h1>
      <div class="meta">
        <span>اليومية: ${fmt(w.rate)} ج.م</span>
        ${w.phone ? `<a href="tel:${esc(w.phone)}">${esc(w.phone)}</a>` : ''}
        <span>${s.countAll} حركة</span>
      </div>
    </header>
    <main>
      <div class="banner ${cls}">
        <div>
          <div class="bl">${s.balance > 0.004 ? 'الباقي له' : (s.balance < -0.004 ? 'الباقي عليه' : 'الحساب متساوي')}</div>
          <div class="bv">${fmt(Math.abs(s.balance))}<small>ج.م</small></div>
        </div>
        <div style="text-align:end;font-size:12.5px;opacity:.85;line-height:1.5">
          <div>اشتغل ${fmt(s.earnedAll)}</div>
          <div>خد ${fmt(round2(s.advAll + s.payAll))}</div>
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
        : `<div class="card empty"><div class="big">${ICON.list}</div><p>مفيش حركات لسه.<br>سجّل أيام الشغل أو سلفة أو دفعة.</p><div class="cta"><button class="btn primary" data-act="new-entry" data-id="${esc(w.id)}">+ حركة جديدة</button></div></div>`}
    </main>
    <button class="fab" data-act="new-entry" data-id="${esc(w.id)}"><span class="plus">+</span> حركة جديدة</button>`;
  }

  /* ============ modals ============ */
  function openModal(html) {
    modalRoot.innerHTML = `<div class="overlay" data-act="overlay-close"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
    const first = modalRoot.querySelector('input:not([type=hidden]),textarea');
    if (first) setTimeout(() => first.focus(), 60);
  }
  function closeModal() { modalRoot.innerHTML = ''; }

  function workerForm(w) {
    const isNew = !w;
    openModal(`
      <div class="sheet-head">
        <h2>${isNew ? 'عامل جديد' : 'تعديل العامل'}</h2>
        <button class="close-btn" data-act="close" aria-label="قفل">✕</button>
      </div>
      <form id="worker-form" data-id="${w ? esc(w.id) : ''}">
        <div class="field">
          <label for="w-name">اسم العامل</label>
          <input class="input" id="w-name" name="name" value="${w ? esc(w.name) : ''}" placeholder="مثال: أسطى محمود" autocomplete="off" required>
        </div>
        <div class="field">
          <label for="w-rate">اليومية <span class="hint">بالجنيه في اليوم</span></label>
          <input class="input money" id="w-rate" name="rate" type="number" inputmode="decimal" step="any" min="0" value="${w ? (w.rate || '') : ''}" placeholder="250">
        </div>
        <div class="field">
          <label for="w-phone">التليفون <span class="hint">اختياري</span></label>
          <input class="input" id="w-phone" name="phone" type="tel" inputmode="tel" value="${w ? esc(w.phone) : ''}" placeholder="01xxxxxxxxx">
        </div>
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
      <div class="sheet-head">
        <h2>${isNew ? 'حركة جديدة' : 'تعديل الحركة'}</h2>
        <button class="close-btn" data-act="close" aria-label="قفل">✕</button>
      </div>
      <div style="font-size:13px;color:var(--muted);font-weight:700;margin:-6px 0 12px">${esc(worker.name)} · يومية ${fmt(worker.rate)} ج.م</div>
      <form id="entry-form" data-id="${entry ? esc(entry.id) : ''}" data-worker="${esc(worker.id)}">
        <div class="field">
          <label for="e-date">التاريخ</label>
          <input class="input" id="e-date" name="date" type="date" value="${esc(e.date)}" required>
        </div>
        <div class="two">
          <div class="field">
            <label for="e-days">أيام الشغل</label>
            <input class="input money" id="e-days" name="days" type="number" inputmode="decimal" step="any" min="0" value="${e.days === 0 ? '' : e.days}" placeholder="1">
          </div>
          <div class="field">
            <label for="e-rate">اليومية</label>
            <input class="input money" id="e-rate" name="rate" type="number" inputmode="decimal" step="any" min="0" value="${e.rate || ''}" placeholder="250">
          </div>
        </div>
        <div class="two">
          <div class="field">
            <label for="e-adv">سلفة</label>
            <input class="input money" id="e-adv" name="advance" type="number" inputmode="decimal" step="any" min="0" value="${e.advance || ''}" placeholder="0">
          </div>
          <div class="field">
            <label for="e-pay">دفعة</label>
            <input class="input money" id="e-pay" name="pay" type="number" inputmode="decimal" step="any" min="0" value="${e.pay || ''}" placeholder="0">
          </div>
        </div>
        <div class="preview" id="e-preview"><span>المستحق في الحركة</span><b>0 ج.م</b></div>
        <div class="field">
          <label for="e-note">ملاحظة <span class="hint">اختياري</span></label>
          <input class="input" id="e-note" name="note" value="${esc(e.note)}" placeholder="مثال: شغل مخزن، أو سلفة للعيادة" autocomplete="off">
        </div>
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
    if (m === curMonth()) return todayISO();
    return m + '-01';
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

  /* ============ actions ============ */
  document.addEventListener('click', async ev => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    const id = el.dataset.id;

    if (act === 'overlay-close' && ev.target !== el) return;

    switch (act) {
      case 'overlay-close':
        if (ev.target === el) closeModal();
        break;
      case 'close': closeModal(); break;
      case 'home': ui.view = 'home'; ui.workerId = null; render(); break;
      case 'open-worker':
        ui.view = 'worker'; ui.workerId = id; render(); break;
      case 'new-worker': workerForm(null); break;
      case 'edit-worker': {
        const w = getWorker(id); if (w) workerForm(w); break;
      }
      case 'quick-entry': {
        const w = getWorker(id); if (w) entryForm(w, null); break;
      }
      case 'new-entry': {
        const w = getWorker(id || ui.workerId); if (w) entryForm(w, null); break;
      }
      case 'edit-entry': {
        const e = db.entries.find(x => x.id === id);
        const w = e && getWorker(e.workerId);
        if (e && w) entryForm(w, e);
        break;
      }
      case 'prev-month': ui.month = shiftMonth(ui.month, -1); render(); break;
      case 'next-month': ui.month = shiftMonth(ui.month, 1); render(); break;
      case 'this-month': ui.month = curMonth(); render(); break;
      case 'pick-month': {
        const inp = $('#month-pick');
        if (inp) { try { if (inp.showPicker) inp.showPicker(); else inp.click(); } catch (err) { inp.focus(); inp.click(); } }
        break;
      }
      case 'scroll-backup': {
        const b = $('#backup');
        if (b) b.scrollIntoView({ behavior: 'smooth', block: 'center' });
        break;
      }
      case 'delete-worker': {
        const w = getWorker(id); if (!w) break;
        const n = db.entries.filter(e => e.workerId === w.id).length;
        const ok = await confirmBox(`هتمسح <b>${esc(w.name)}</b> و${n} حركة بتاعته. مش هينفع نرجّعهم تاني.`, 'امسح', true);
        if (!ok) break;
        db.workers = db.workers.filter(x => x.id !== w.id);
        db.entries = db.entries.filter(e => e.workerId !== w.id);
        save();
        ui.view = 'home'; ui.workerId = null;
        render();
        toast('العامل اتمسح');
        break;
      }
      case 'delete-entry': {
        const e = db.entries.find(x => x.id === id); if (!e) break;
        const ok = await confirmBox('هتمسح الحركة دي خلاص.', 'امسح', true);
        if (!ok) break;
        db.entries = db.entries.filter(x => x.id !== id);
        save(); render(); toast('الحركة اتمسحت');
        break;
      }
      case 'export': exportJSON(); break;
      case 'import': { const f = $('#import-file'); if (f) f.click(); break; }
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

  document.addEventListener('input', ev => {
    if (ev.target.closest('#entry-form')) updatePreview();
  });

  document.addEventListener('submit', async ev => {
    if (ev.target.id === 'worker-form') {
      ev.preventDefault();
      const f = ev.target;
      const name = f.name.value.trim();
      const rate = round2(num(f.rate.value));
      const phone = f.phone.value.trim();
      const active = f.active.checked;
      if (!name) { toast('اكتب اسم العامل'); return; }
      const id = f.dataset.id;
      if (id) {
        const w = getWorker(id);
        if (w) { w.name = name; w.rate = rate; w.phone = phone; w.active = active; }
        save(); closeModal(); render(); toast('اتحفظ');
      } else {
        db.workers.push({ id: uid(), name, rate, phone, active, createdAt: new Date().toISOString() });
        save(); closeModal();
        toast('العامل اتضاف');
        render();
      }
      return;
    }
    if (ev.target.id === 'entry-form') {
      ev.preventDefault();
      const f = ev.target;
      const workerId = f.dataset.worker;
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
      const id = f.dataset.id;
      if (id) {
        const e = db.entries.find(x => x.id === id);
        if (e) Object.assign(e, data);
        toast('اتحفظت');
      } else {
        db.entries.push(Object.assign({ id: uid(), workerId }, data));
        toast('الحركة اتسجلت');
      }
      save(); closeModal(); render();
    }
  });

  /* ============ backup ============ */
  function exportJSON() {
    const payload = Object.assign({ app: 'masareef-el-3ommal', exportedAt: new Date().toISOString() }, db);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'masareef-el-3ommal-' + todayISO() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('النسخة نزلت في التحميلات');
  }

  async function importJSON(file) {
    let data = null;
    try { data = JSON.parse(await file.text()); }
    catch (err) { toast('الملف مش مقروء'); return; }
    if (!data || !Array.isArray(data.workers)) { toast('الملف مش نسخة من البرنامج ده'); return; }
    const next = normalize(data);
    const ok = await confirmBox(
      `هيتم استبدال اللي على الجهاز بـ <b>${next.workers.length}</b> عامل و<b>${next.entries.length}</b> حركة من الملف.`,
      'استورد', true
    );
    if (!ok) return;
    db = next;
    save();
    ui.month = curMonth(); ui.view = 'home'; ui.workerId = null;
    render();
    toast('اتستوردت');
  }

  /* ============ boot ============ */
  render();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
