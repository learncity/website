/* Learn City: a new parent checks their child's details. The link's secret is after the # so it is never sent to the web server or kept in its logs. Admissions.gs decides everything. */
{
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbxahzgarriiZeHw-RCWr8PivATnm1ajQa3cUcadNyyj0eNYdUFT4zbt8_yqxQSxSBqW/exec';
  const PHONE = '<a href="tel:+2348104483672">+234 810 448 3672</a>';
  const page = document.getElementById('page'), $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const k = location.hash.slice(1);
  let last4 = '', kind = '';

  async function api(action, data) {
    try {
      const r = await fetch(ENDPOINT, { method: 'POST', body: new URLSearchParams({ data: JSON.stringify({ action: 'parent.' + action, k, ...data }) }) });
      return await r.json();
    } catch (e) { return { success: false, error: 'We could not reach the school. Check your internet connection and try again.' }; }
  }
  const put = html => { page.innerHTML = html; scrollTo(0, 0); page.focus({ preventScroll: true }); };
  const over = why => put(`<h1>We can&rsquo;t open this link</h1><p>${esc(why)}</p><p>You can reach the school on ${PHONE}.</p>`);
  const done = () => put(`<h1>Thank you</h1><p>You have confirmed your child&rsquo;s details. The school will now complete the ${kind === 'Change' ? 'change' : 'admission'} and will email you.</p><p>You can close this page.</p>`);
  const told = () => put(`<h1>Thank you for telling us</h1><p>The school will correct the details and send you a new email to check them again.</p><p>If it is urgent, call ${PHONE}.</p>`);
  const settled = r => { if (r.state === 'done') done(); else if (r.state === 'told') told(); else if (r.state === 'over') over(r.error); else return false; return true; };

  function ask() {
    put(`<h1>Check your child&rsquo;s details</h1><p>First, please enter the last 4 digits of the phone number you gave the school.</p>
      <form id="f" novalidate><label for="d">Last 4 digits of your phone number</label><input id="d" class="digits" type="text" inputmode="numeric" maxlength="4" autocomplete="off">
      <p class="msg" id="m" role="alert"></p><button class="btn" type="submit">Continue</button></form>`);
    $('f').onsubmit = async e => {
      e.preventDefault();
      const v = $('d').value.replace(/\D/g, '');
      if (v.length !== 4) { $('m').textContent = 'Enter 4 digits.'; $('d').focus(); return; }
      const b = $('f').querySelector('button'); b.disabled = true; b.textContent = 'Checking…'; $('m').textContent = '';
      const r = await api('confirmCheck', { last4: v });
      if (settled(r)) return;
      if (r.success) { last4 = v; kind = r.kind; show(r); return; }
      b.disabled = false; b.textContent = 'Continue'; $('m').textContent = r.error; $('d').focus(); $('d').select();
    };
  }
  function show(r) {
    put(`<h1>Is this correct?</h1><p>${kind === 'Change' ? 'The school has been asked to add your email address to this pupil&rsquo;s record.' : 'This is what the school has recorded for your child.'}</p>
      <dl class="facts">${r.rows.map(x => `<div><dt>${esc(x[0])}</dt><dd>${x[1] ? esc(x[1]) : '<span class="small">Not given</span>'}</dd></div>`).join('')}<div><dt>Your email</dt><dd>${esc(r.email)}</dd></div></dl>
      <p class="msg" id="m" role="alert"></p>
      <div class="acts"><button class="btn" type="button" id="yes">Yes, this is correct</button><button class="link" type="button" id="no" aria-expanded="false">Something is wrong</button></div>
      <form id="w" hidden novalidate><label for="t">What should we change?</label><textarea id="t" rows="4" maxlength="500"></textarea><button class="btn" type="submit">Send to the school</button></form>
      <p class="small">We use your email address for report cards, fees and notices about your child.</p>`);
    const send = async (b, data, busy) => {
      const was = b.textContent; document.querySelectorAll('#page button').forEach(x => x.disabled = true); b.textContent = busy; $('m').textContent = '';
      const a = await api('confirmAnswer', { last4, ...data });
      if (settled(a)) return;
      document.querySelectorAll('#page button').forEach(x => x.disabled = false); b.textContent = was; $('m').textContent = a.error; $('m').scrollIntoView({ block: 'center' });
    };
    $('yes').onclick = () => send($('yes'), { ok: true }, 'Saving…');
    $('no').onclick = () => { $('w').hidden = !$('w').hidden; $('no').setAttribute('aria-expanded', String(!$('w').hidden)); if (!$('w').hidden) $('t').focus(); };
    $('w').onsubmit = e => {
      e.preventDefault();
      const text = $('t').value.trim();
      if (text.length < 3) { $('m').textContent = 'Please tell us what is wrong.'; $('t').focus(); return; }
      send($('w').querySelector('button'), { ok: false, text }, 'Sending…');
    };
  }
  addEventListener('hashchange', () => location.reload());   // a newer link opened in the same tab
  (async () => {
    if (!k) { over('The link is not complete. Please open it from the email the school sent you.'); return; }
    const r = await api('confirmOpen', {});
    if (settled(r)) return;
    if (r.success) ask(); else { put(`<h1>Something went wrong</h1><p>${esc(r.error)}</p><button class="btn" type="button" id="again">Try again</button>`); $('again').onclick = () => location.reload(); }
  })();
}
