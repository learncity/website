/* Posting news to the parent portal. ParentPortal.gs checks the role on every request. */
{
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbxahzgarriiZeHw-RCWr8PivATnm1ajQa3cUcadNyyj0eNYdUFT4zbt8_yqxQSxSBqW/exec';
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const day = d => d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
  let who = null, today = '';
  async function api(action, data) {
    try {
      const r = await fetch(ENDPOINT, { method: 'POST', body: new URLSearchParams({ data: JSON.stringify({ action: 'parent.' + action, ...who, ...data }) }) });
      return await r.json();
    } catch (e) { return { success: false, error: 'Could not reach the server. Check your connection and try again.' }; }
  }
  function show(r) {
    today = r.today;
    $('list').innerHTML = r.news.length ? r.news.map(n => `<li><b>${esc(n.title)}</b><button class="link" type="button" data-id="${esc(n.id)}">Remove</button><p>${esc(n.text)}</p><span class="s">${esc(n.to)}. From ${day(n.date)}${n.until ? ' to ' + day(n.until) : ''}. Posted by ${esc(n.by)}</span></li>`).join('') : '<li>Nothing has been posted yet.</li>';
  }
  async function busy(b, words, fn) { const t = b.textContent; b.disabled = true; b.textContent = words; try { return await fn(); } finally { b.disabled = false; b.textContent = t; } }

  $('signForm').addEventListener('submit', async e => {
    e.preventDefault(); $('signMsg').textContent = '';
    who = { email: $('email').value.trim(), code: $('code').value.trim() };
    const r = await busy(e.submitter || $('signForm').querySelector('.btn'), 'Signing in…', () => api('staffNews'));
    if (!r.success) { who = null; $('signMsg').textContent = r.error; return; }
    $('code').value = ''; $('in').hidden = true; $('work').hidden = false; $('out').hidden = false;
    $('to').innerHTML = r.audiences.map(a => `<option>${esc(a)}</option>`).join('');
    show(r); $('date').value = today;
  });
  $('post').addEventListener('submit', async e => {
    e.preventDefault(); $('postMsg').textContent = ''; $('postMsg').classList.remove('good');
    const r = await busy($('post').querySelector('.btn'), 'Posting…', () => api('postNews', { to: $('to').value, title: $('title').value, text: $('text').value, date: $('date').value, until: $('until').value }));
    if (!r.success) { $('postMsg').textContent = r.error; return; }
    $('title').value = $('text').value = $('until').value = ''; $('date').value = r.today; show(r); $('postMsg').textContent = 'Posted. Parents can see it now, or from the date you chose.'; $('postMsg').classList.add('good');
  });
  $('list').addEventListener('click', async e => {
    const b = e.target.closest('[data-id]'); if (!b || !confirm('Remove this from the parent portal?')) return;
    const r = await busy(b, 'Removing…', () => api('removeNews', { id: b.dataset.id }));
    if (r.success) show(r); else $('postMsg').textContent = r.error;
  });
  $('out').addEventListener('click', () => location.reload());
}
