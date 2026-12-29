/* Learn City parent portal. Everything shown here comes from ParentPortal.gs, which decides what this parent may see. */
{
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbxahzgarriiZeHw-RCWr8PivATnm1ajQa3cUcadNyyj0eNYdUFT4zbt8_yqxQSxSBqW/exec';
  const PHONE = '<a href="tel:+2348104483672">+234 810 448 3672</a>';
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const naira = n => (n < 0 ? '−' : '') + '₦' + Math.abs(Number(n)).toLocaleString('en-GB', { maximumFractionDigits: 2 });
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const day = d => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d || ''); return m ? `${+m[3]} ${MONTHS[m[2] - 1]} ${m[1]}` : String(d || ''); };
  const termName = t => ({ 'Term 1': 'First Term', 'Term 2': 'Second Term', 'Term 3': 'Third Term' })[t] || t;
  const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const ICON = {
    home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', results: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7M9 8h3',
    fees: 'M4 6h16v12H4zM4 10h16M7 15h4', points: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z',
    homework: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14'
  };
  const NAMES = { home: 'Home', results: 'Results', fees: 'Fees', points: 'Points', homework: 'Homework' };
  const KEY = 'learncity-parent';

  let me = null, token = '', kid = 0;
  let parts = {};      // results, fees, points, homework: { state: 'wait' | 'ok' | 'bad', data, error }

  /* ---------- the server ---------- */
  async function api(action, data) {
    if (window.DEMO) return window.DEMO(action, data);
    try {
      const r = await fetch(ENDPOINT, { method: 'POST', body: new URLSearchParams({ data: JSON.stringify({ action: 'parent.' + action, token, ...data }) }) });
      return await r.json();
    } catch (e) {
      return { success: false, error: 'We could not reach the school. Check your internet connection and try again.' };
    }
  }
  /* The token goes in this phone's storage only when the parent ticked "Keep me signed in"; otherwise it goes when the tab closes. */
  const stores = () => { const out = []; try { out.push(localStorage); } catch (e) {} try { out.push(sessionStorage); } catch (e) {} return out; };
  const forgetToken = () => stores().forEach(s => { try { s.removeItem(KEY); } catch (e) {} });
  function keepToken(stay) { forgetToken(); try { (stay ? localStorage : sessionStorage).setItem(KEY, token); } catch (e) {} }
  const savedToken = () => { for (const s of stores()) { try { const t = s.getItem(KEY); if (t) return t; } catch (e) {} } return ''; };

  /* ---------- loading ---------- */
  function load(name) {
    const mine = me;
    parts[name] = { state: 'wait' };
    api(name).then(r => {
      if (me !== mine) return;      // signed out while waiting
      if (r.signedOut) return leave(r.error);
      parts[name] = r.success ? { state: 'ok', data: r } : { state: 'bad', error: r.error };
      draw(false);
    });
  }
  function enter(r) {
    me = r; kid = 0; parts = {};
    ['results', 'fees', 'points'].concat(r.children.some(c => c.homework) ? ['homework'] : []).forEach(load);
    $('signin').hidden = true; $('app').hidden = false; $('code').value = '';
    draw(true);
  }
  function leave(why) {
    me = null; token = ''; parts = {}; forgetToken();
    document.querySelectorAll('dialog').forEach(d => d.close());
    $('view').innerHTML = ''; $('kids').innerHTML = '';
    $('app').hidden = true; $('signin').hidden = false;
    $('signMsg').textContent = why || '';
    history.replaceState(null, '', location.pathname);
    scrollTo(0, 0);
  }

  /* ---------- pages ---------- */
  const child = () => me.children[kid];
  const get = (name, c) => { const p = parts[name] || { state: 'wait' }; return p.state === 'ok' ? (p.data[name] || {})[c.id] : undefined; };
  const waiting = (name, title) => {
    const p = parts[name] || { state: 'wait' };
    if (p.state === 'ok') return '';
    return `<h1>${title}</h1>` + (p.state === 'wait' ? '<p class="wait" role="status">Loading. This can take a few seconds.</p>'
      : `<div class="oops"><p>${esc(p.error)}</p><button class="btn" type="button" data-again="${name}">Try again</button></div>`);
  };
  const tierOf = p => { let i = -1; p.tiers.forEach((t, n) => { if (p.total >= t[1]) i = n; }); return i; };
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const newsHtml = n => `<article><span class="tag">${esc(n.to)}</span><h3>${esc(n.title)}</h3><p>${esc(n.text)}</p><p class="small">${esc(day(n.date))}</p></article>`;

  /* Where to pay: each account with its bank details and, when the school's
     figures add up to this page's total, what is due to it. */
  function payHtml(c, f, how) {
    const P = f.pay, owe = f.due > 0;
    const list = P.accounts.filter(a => !P.byAccount || !owe || a.due > 0.005 || a.owner !== 'Transport vendor');
    const several = owe && P.byAccount && P.accounts.filter(a => a.due > 0.005).length > 1;
    return `<section class="pay"><h2>${owe ? 'How to pay' : 'Bank details'}</h2>` +
      (several ? '<p>These go into <b>different accounts</b>. Please make a separate transfer for each.</p>' : '') +
      `<ul class="rows">${list.map(a => `<li><b>${esc(a.label)}</b><span class="r">${owe && P.byAccount ? (a.due > 0.005 ? naira(a.due) : '<span class="good">Nothing due</span>') : ''}</span>` +
        `<span class="s">${a.banks.length ? a.banks.map(x => `${esc(x.bank)} | ${esc(x.name)} | <b class="num">${esc(x.number)}</b>`).join('<br>') + `<br>Narration: <b>${esc(a.narration)}</b>` : 'Please ask the School Admin Office for the account to pay into.'}</span></li>`).join('')}</ul>` +
      `<p class="small">Pay by bank transfer, or by card on the POS at the Bursary. We do not accept cash in school. Send the proof of payment to ${esc(P.proof)} so the Bursar can match it and send your receipt.</p>` +
      (how ? `<p class="small" style="white-space:pre-line">${esc(how)}</p>` : '') + '</section>';
  }

  const PAGES = {
    home(c) {
      const card = (cls, to, a, b, d) => `<a class="${cls}" href="#${to}"><span>${a}</span><b>${b}</b><i>${d}</i>${ARROW}</a>`;
      const tile = (name, cls, label, make) => {
        const p = parts[name] || { state: 'wait' };
        if (p.state === 'wait') return card(cls + ' wait', name, label, 'Loading', '&nbsp;');
        if (p.state === 'bad') return card(cls, name, label, 'Not available', 'Open to try again');
        return card(cls, name, label, ...make(get(name, c)));
      };
      const due = (get('fees', c) || {}).due || 0;
      const news = me.news.filter(n => n.ids.includes(c.id));
      return `<h1>${esc(c.name)}</h1><div class="home">` +
        tile('results', 'res', 'Latest report card', r => !r || !r.length ? ['None yet', 'It will show here when the school sends it']
          : [esc(r[0].term), r[0].state === 'open' ? (r[0].average === null ? 'Ready to read' : `Average ${r[0].average}%, grade ${esc(r[0].grade)}`) : 'Not open yet']) +
        tile('fees', 'fee' + (due > 0 ? ' due' : ''), 'Fees to pay', f => !f || !f.terms.length ? ['No invoice yet', 'It will show here when the school sends it']
          : f.due > 0 ? [naira(f.due), f.terms[0].payBy ? 'By ' + day(f.terms[0].payBy) : 'See the details'] : ['All paid', f.due < 0 ? naira(-f.due) + ' in credit' : 'Thank you']) +
        tile('points', 'pts', 'Spark Points this term', p => { const i = tierOf(p); return [count(p.total, 'point', 'points'), i < 0 ? 'First award at ' + p.tiers[0][1] : esc(p.tiers[i][0]) + ' award']; }) +
        (c.homework ? tile('homework', '', 'Homework to hand in', w => {
          const todo = (w || []).filter(x => x[3] === 'todo'), next = todo[todo.length - 1];
          return [todo.length ? todo.length + ' to do' : 'Nothing due', next ? `Next: ${esc(next[0])}, ${day(next[2])}` : 'All up to date'];
        }) : '') +
        `</div><section class="news"><h2>School news</h2>${news.length ? news.map(newsHtml).join('') : '<p>There is no news just now.</p>'}</section>
        <p class="acts"><a href="https://learncity.github.io/sparkpoints/chronicle.html">Read the school newsletter</a></p>`;
    },

    results(c) {
      const w = waiting('results', 'Report cards'); if (w) return w;
      const list = get('results', c) || [];
      return '<h1>Report cards</h1>' + (list.length ? list.map((t, i) => {
        const name = `<h2>${esc(t.term)} ${esc(t.session)}</h2>`;
        if (t.state === 'held') return `<div class="term">${name}<p>The school is holding this report card. If fees are owed, it will open when they are paid. If you have agreed a payment plan, please speak to the Bursar on ${PHONE}.</p><a class="btn" href="#fees">See the fees</a></div>`;
        if (t.state === 'notSent') return `<div class="term">${name}<p>This report card has not been sent to you yet. Please ask the school on ${PHONE}.</p></div>`;
        return `<div class="term open">${name}<p>${t.average === null ? '' : `Average <b>${t.average}%</b>, grade <b>${esc(t.grade)}</b>. `}Sent on ${day(t.sent)}.</p><a class="btn" href="#report-${i}">Open the report card</a></div>`;
      }).join('') : '<p>No report card has been sent yet.</p>');
    },

    report(c, i) {
      const w = waiting('results', 'Report card'); if (w) return w;
      const t = (get('results', c) || [])[i];
      if (!t || t.state !== 'open') return PAGES.results(c);
      return `<a class="back" href="#results">Back to report cards</a><h1>${esc(t.term)} ${esc(t.session)}</h1>` +
        (t.marks.length ? `<dl class="figs"><div><dt>Average</dt><dd>${t.average}%</dd></div><div><dt>Grade</dt><dd>${esc(t.grade)}</dd></div>${t.yearAverage != null ? `<div><dt>Whole year</dt><dd>${t.yearAverage}%</dd></div>` : `<div><dt>Subjects</dt><dd>${t.marks.length}</dd></div>`}</dl>
        <ul class="rows marks">${t.marks.map(m => `<li><b>${esc(m[0])}</b><span class="r">${m[1]}</span><span class="g">${esc(m[2])}</span><span class="bar"><i style="width:${Math.max(0, Math.min(100, m[1]))}%"></i></span></li>`).join('')}</ul>` : '') +
        (t.progress.length ? `<section class="prog"><h2>Progress</h2>${t.progress.map(p => `<h3>${esc(p.title)}${p.grade ? ': ' + esc(p.grade) : ''}</h3><ul class="rows">${p.items.map(x => `<li><span>${esc(x[0])}</span><span class="r">${esc(x[2])}</span>${x[1] ? `<span class="s">${esc(x[1])}</span>` : ''}</li>`).join('')}</ul>`).join('')}</section>` : '') +
        (t.promotion ? `<section><h2>Next class</h2><p>${esc(t.promotion)}</p></section>` : '') +
        (t.says.length ? `<section><h2>What the school says</h2>${t.says.map(s => `<blockquote class="say"><p>${esc(s[0])}</p><footer>${esc(s[1])}</footer></blockquote>`).join('')}</section>` : '') +
        `<p class="acts">${t.pdf ? `<button class="btn" type="button" data-pdf="reportPdf" data-s="${esc(t.session)}" data-t="${esc(t.term)}">Download the full report (PDF)</button>` : 'For the full printed report, please ask the school.'}</p>`;
    },

    fees(c) {
      const w = waiting('fees', 'Fees'); if (w) return w;
      const f = get('fees', c), how = parts.fees.data.howToPay;
      if (!f || (!f.terms.length && !f.payments.length)) return '<h1>Fees</h1><p>No invoice has been sent yet.</p>';
      const owed = f.terms.filter(t => t.balance > 0.005), top = f.terms[0];
      const pay = f.pay ? payHtml(c, f, how) : '';
      return `<h1>Fees</h1><div class="big${f.due > 0 ? '' : ' paid'}">${f.due > 0 ? 'To pay' : ''}<b>${f.due > 0 ? naira(f.due) : 'All paid'}</b><p>${f.due > 0 ? (top && top.payBy ? `Please pay by ${day(top.payBy)}.` : '') : f.due < 0 ? `${naira(-f.due)} in credit.` : 'Thank you.'}</p></div>` +
        (f.due > 0 ? pay : '') +
        (owed.length > 1 ? `<section><h2>What you owe, by term</h2><ul class="rows">${owed.map(t => `<li><b>${esc(termName(t.term))} ${esc(t.session)}</b><span class="r">${naira(t.balance)}</span></li>`).join('')}</ul></section>` : '') +
        f.terms.map(t => `<section><h2>${esc(termName(t.term))} ${esc(t.session)}</h2><ul class="rows">${t.lines.map(x => `<li><span>${esc(x[0])}</span><span class="r">${naira(x[1])}</span></li>`).join('')}
          ${t.discounts.map(x => `<li><span>${esc(x[0])}</span><span class="r good">−${naira(x[1])}</span></li>`).join('')}
          ${t.paid ? `<li><span>Paid</span><span class="r good">−${naira(t.paid)}</span></li>` : ''}<li class="total"><b>${t.balance < -0.005 ? 'In credit' : 'Left to pay'}</b><span class="r">${naira(Math.abs(t.balance))}</span></li></ul>
          ${t.pdf ? `<p class="acts"><button class="btn" type="button" data-pdf="invoicePdf" data-s="${esc(t.session)}" data-t="${esc(t.term)}">Download the invoice (PDF)</button></p>` : ''}</section>`).join('') +
        (f.payments.length ? `<section><h2>Payments and receipts</h2><ul class="rows">${f.payments.map((p, i) => `<li><b>${naira(p.amount)}</b><span class="r rc"><button class="link" type="button" data-rc="${i}">See receipt</button>${p.pdf ? `<button class="link" type="button" data-pdf="receiptPdf" data-rn="${esc(p.no)}">Download</button>` : ''}</span><span class="s">${day(p.date)}, for ${esc(termName(p.term))} ${esc(p.session)}</span></li>`).join('')}</ul></section>` : '') +
        (f.due > 0 ? '' : pay) +
        `<p class="acts">Something not right? Call the Bursar on ${PHONE}.</p>`;
    },

    points(c) {
      const w = waiting('points', 'Spark Points'); if (w) return w;
      const p = get('points', c), i = tierOf(p), next = p.tiers[i + 1];
      return `<h1>Spark Points</h1><div class="big">${esc(parts.points.data.term)}<b>${count(p.total, 'point', 'points')}</b><p>${next ? `${next[1] - p.total} more to reach ${esc(next[0])}.` : 'The highest award. Well done!'}</p></div>
        <ul class="tiers">${p.tiers.map((t, n) => `<li class="${n === i ? 'on' : ''}"><b>${esc(t[0])}</b>${t[1]}+</li>`).join('')}</ul>
        <section><h2>What the points were for</h2>${p.log.length ? `<ul class="rows">${p.log.map(l => `<li><b>${esc(l[0])}</b><span class="r ${l[2] < 0 ? 'bad' : 'good'}">${l[2] < 0 ? '−' + Math.abs(l[2]) : '+' + l[2]}</span><span class="s">${day(l[1])}</span></li>`).join('')}</ul>` : '<p>Nothing has been recorded this term.</p>'}</section>
        <p class="acts">To talk about an entry, ask for the class teacher on ${PHONE}.</p>`;
    },

    homework(c) {
      if (!c.homework) return PAGES.home(c);
      const w = waiting('homework', 'Homework'); if (w) return w;
      const SAY = { todo: 'To do', done: 'Handed in', late: 'Handed in late', missed: 'Not handed in' };
      const list = a => `<ul class="rows">${a.map(x => `<li><b>${esc(x[0])}</b><span class="tag ${esc(x[3])}">${SAY[x[3]]}</span><span class="s">${esc(x[1])}. Due ${day(x[2])}</span></li>`).join('')}</ul>`;
      const today = me.today, all = get('homework', c) || [];
      const now = all.filter(x => x[2] >= today).reverse(), past = all.filter(x => x[2] < today);
      return `<h1>Homework</h1><section style="margin-top:0"><h2>Coming up</h2>${now.length ? list(now) : '<p>Nothing is due.</p>'}</section>
        <section><h2>The past two months</h2>${past.length ? list(past) : '<p>No homework was due.</p>'}</section>
        <p class="acts">Your child does the work on the <a href="https://learncity.github.io/homework/">student portal</a>.</p>`;
    }
  };

  /* ---------- drawing ---------- */
  function draw(focus) {
    if (!me) return;
    const c = child(), m = location.hash.slice(1).match(/^report-(\d+)$/);
    let page = m ? 'report' : location.hash.slice(1);
    if (!Object.prototype.hasOwnProperty.call(PAGES, page) || (page === 'homework' && !c.homework)) page = 'home';
    const tint = k => k.school === 'Academy' ? '#BBD3F6' : '#FFE45C';
    $('app').style.setProperty('--kid', tint(c));
    $('kids').innerHTML = me.children.map((k, i) => `<button type="button" data-kid="${i}" aria-pressed="${i === kid}" style="--k:${tint(k)}"><b>${esc(k.name)}</b><span>${esc(k.cls)}</span></button>`).join('');
    const on = page === 'report' ? 'results' : page;
    $('tabs').innerHTML = Object.keys(NAMES).filter(n => n !== 'homework' || c.homework).map(n => `<a href="#${n}"${n === on ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>${NAMES[n]}</a>`).join('');
    $('view').innerHTML = PAGES[page](c, m ? +m[1] : 0);
    if (focus) { scrollTo(0, 0); $('view').focus({ preventScroll: true }); }
  }

  function box(title, html) {
    const d = document.createElement('dialog');
    d.innerHTML = `<div class="in"><h2>${esc(title)}</h2>${html}<button class="btn" type="button">Close</button></div>`;
    document.body.append(d);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', e => { if (e.target === d || e.target.matches('.btn')) d.close(); });
    d.showModal();
  }

  async function download(b) {
    const label = b.textContent;
    b.disabled = true; b.textContent = 'Getting the file…';
    const r = await api(b.dataset.pdf, { studentId: child().id, session: b.dataset.s, term: b.dataset.t, receiptNo: b.dataset.rn });
    b.disabled = false; b.textContent = label;
    if (r.signedOut) return leave(r.error);
    if (!r.success) return box(r.title || 'Not available', `<p>${esc(r.error)}</p>`);
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(r.data), x => x.charCodeAt(0))], { type: r.type }));
    const a = document.createElement('a');
    a.href = url; a.download = r.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /* ---------- actions ---------- */
  $('kids').addEventListener('click', e => {
    const b = e.target.closest('[data-kid]'); if (!b) return;
    kid = +b.dataset.kid;
    if (/^#report/.test(location.hash)) history.replaceState(null, '', '#results');
    draw(false);
    $('kids').children[kid].focus();
  });
  $('view').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.again) { load(b.dataset.again); draw(false); }
    if (b.dataset.pdf) download(b);
    if (b.dataset.rc) {
      const p = get('fees', child()).payments[+b.dataset.rc];
      box('Receipt', `<ul class="rows">${[['Receipt number', p.no], ['Child', child().name], ['Date', day(p.date)], ['For', termName(p.term) + ' ' + p.session], ['Paid by', p.method]].map(x => `<li><span>${esc(x[0])}</span><span class="r">${esc(x[1])}</span></li>`).join('')}${(p.paidFor || []).map(x => `<li><span class="small">${esc(x[0])}</span><span class="r small">${naira(x[1])}</span></li>`).join('')}<li class="total"><b>Amount received</b><span class="r">${naira(p.amount)}</span></li></ul>${p.pdf ? '<p class="small">To keep a copy, close this and press Download beside the payment.</p>' : ''}`);
    }
  });
  addEventListener('hashchange', () => draw(true));

  $('signForm').addEventListener('submit', async e => {
    e.preventDefault();
    const b = $('signForm').querySelector('.btn'), stay = $('stay').checked;
    if (!$('email').value.trim() || !$('code').value.trim()) { $('signMsg').textContent = 'Enter your email address and access code.'; return; }
    b.disabled = true; b.textContent = 'Signing in…'; $('signMsg').textContent = '';
    const r = await api('signIn', { parentEmail: $('email').value.trim(), parentCode: $('code').value, stay });
    b.disabled = false; b.textContent = 'Sign in';
    if (!r.success) { $('signMsg').textContent = r.error; return; }
    token = r.token; keepToken(stay); enter(r);
  });
  $('forgot').addEventListener('click', async () => {
    const email = $('email').value.trim();
    if (!email) { $('signMsg').textContent = 'Enter your email address first, then press “I forgot my code”.'; $('email').focus(); return; }
    $('forgot').disabled = true;
    const r = await api('forgot', { parentEmail: email });
    $('forgot').disabled = false;
    if (r.success) box('Check your email', `<p>${esc(r.message)}</p>`); else $('signMsg').textContent = r.error;
  });
  $('out').addEventListener('click', () => { leave(''); $('email').focus(); });

  /* Coming back to a page that is still signed in. */
  token = savedToken();
  if (token) {
    $('signMsg').textContent = 'Signing you in…';
    api('start').then(r => {
      if (r.success) { $('signMsg').textContent = ''; return enter(r); }
      if (r.signedOut) return leave(r.error);
      $('signMsg').textContent = r.error;
    });
  }
}
