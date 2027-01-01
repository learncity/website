(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var all = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Vacancies: parts with data-until disappear after that moment, and parts with data-from appear */
  var now = Date.now();
  all('[data-from]').forEach(function (e) { e.hidden = now < Date.parse(e.dataset.from); });
  all('[data-until]').forEach(function (e) {
    if (now < Date.parse(e.dataset.until)) return;
    all('[data-nav][id]', e).forEach(function (s) { all('.pill a[href="#' + s.id + '"]').forEach(function (l) { l.closest('li').remove(); }); });
    e.remove();
  });
  if (!$('.pill li:nth-child(2)') && $('.pill')) $('.pill').remove();

  /* Header: clear at the top, slim when scrolling down, full when scrolling up */
  var first = $('.hero, .ph'), b = document.body.classList, last = scrollY, stuck = false;
  function stick() {
    var y = Math.max(0, scrollY);
    if (y < 5) stuck = false;
    else if (y > first.offsetHeight - 90) stuck = true;
    b.toggle('stuck', stuck);
    if (!stuck) { b.remove('up', 'down'); last = y; return; }
    if (Math.abs(y - last) > 6 || !(b.contains('up') || b.contains('down'))) {
      b.toggle('up', y < last); b.toggle('down', y >= last); last = y;
    }
  }
  addEventListener('scroll', stick, { passive: true }); stick();

  /* Bottom bar marks the part of the page on screen */
  var marks = all('.pill a').filter(function (a) { return a.hash !== '#top'; });
  function mark() {
    var on = null;
    marks.forEach(function (a) { if (document.getElementById(a.hash.slice(1)).getBoundingClientRect().top < innerHeight * .45) on = a; });
    marks.forEach(function (a) {
      if (a.classList.contains('on') === (a === on)) return;
      a.classList.toggle('on', a === on);
      if (a === on) { a.setAttribute('aria-current', 'true'); var u = a.closest('ul'); u.scrollLeft = a.offsetLeft - u.clientWidth / 2 + a.offsetWidth / 2; }
      else a.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', mark, { passive: true }); mark();

  /* Full menu */
  var sheet = $('.sheet'), burger = $('.burger'), rest = all('main, footer.f, header.top, .pill');
  function menu(open) {
    sheet.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open);
    document.body.style.overflow = open ? 'hidden' : '';
    rest.forEach(function (e) { e.inert = open; });
    (open ? $('.close') : burger).focus();
  }
  burger.addEventListener('click', function () { menu(true); });
  $('.close').addEventListener('click', function () { menu(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheet.classList.contains('open')) menu(false); });

  /* Pop-up on the home page: once a day for each visitor, until its data-until date */
  var pop = $('dialog.pop');
  if (pop && pop.showModal) {
    var key = 'pop-' + pop.id, today = new Date().toDateString(), seen = '';
    try { seen = localStorage.getItem(key); } catch (e) {}
    if (seen !== today) setTimeout(function () {
      if ($('.sheet').classList.contains('open')) return;
      pop.showModal();
      try { localStorage.setItem(key, today); } catch (e) {}
    }, 1500);
    $('.x', pop).addEventListener('click', function () { pop.close(); });
    pop.addEventListener('click', function (e) { if (e.target === pop) pop.close(); });
  }

  /* Sign in: student portal and Staff Hub */
  var sign = $('.sign'), signBtn = $('.sign button');
  function signIn(open) { signBtn.setAttribute('aria-expanded', open); $('#signin').hidden = !open; }
  signBtn.addEventListener('click', function () { signIn(signBtn.getAttribute('aria-expanded') !== 'true'); });
  document.addEventListener('click', function (e) { if (!sign.contains(e.target)) signIn(false); });
  sign.addEventListener('focusout', function (e) { if (e.relatedTarget && !sign.contains(e.relatedTarget)) signIn(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#signin').hidden) { signIn(false); signBtn.focus(); } });
  addEventListener('scroll', function () { if (b.contains('down')) signIn(false); }, { passive: true });

  /* Tabs */
  all('[role=tablist]').forEach(function (list) {
    var tabs = all('[role=tab]', list), wait;
    function pick(i, focus) {
      tabs.forEach(function (t, j) {
        t.setAttribute('aria-selected', i === j);
        t.tabIndex = i === j ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = i !== j;
      });
      if (focus) tabs[i].focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(i); });
      /* Age squares also open when the mouse points at them; the short wait ignores a mouse just passing over */
      if (list.classList.contains('ramp')) {
        t.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') wait = setTimeout(function () { pick(i); }, 90); });
        t.addEventListener('pointerleave', function () { clearTimeout(wait); });
      }
      t.addEventListener('keydown', function (e) {
        var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (d) { e.preventDefault(); pick((i + d + tabs.length) % tabs.length, true); }
      });
    });
  });

  /* Scrolling photos on the home page */
  var reel = $('.reel');
  if (reel) {
    var figs = all('figure', reel), n = figs.length, cap = $('.cap'), pause = $('.pause');
    var playing = !still, timer, hover = false;
    addEventListener('load', function () { all('img', reel).forEach(function (m) { m.loading = 'eager'; }); });
    var copy = figs[0].cloneNode(true); copy.setAttribute('aria-hidden', 'true'); reel.appendChild(copy);
    var at = function () { return Math.round(reel.scrollLeft / reel.clientWidth); };
    var go = function (i, jump) { reel.scrollTo({ left: i * reel.clientWidth, behavior: jump || still ? 'instant' : 'smooth' }); };
    var step = function (d) {
      var i = at();
      if (d < 0 && i === 0) { go(n, true); i = n; }
      if (d > 0 && i === n) { go(0, true); i = 0; }
      go(i + d);
    };
    var tick = function () { clearInterval(timer); if (playing) timer = setInterval(function () { if (!hover && !document.hidden) step(1); }, 6000); };
    var show = function () {
      pause.setAttribute('aria-label', playing ? 'Pause photos' : 'Play photos');
      pause.innerHTML = playing ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';
    };
    var settle;
    reel.addEventListener('scroll', function () {
      clearTimeout(settle);
      settle = setTimeout(function () {
        var i = at(); if (i === n) { go(0, true); i = 0; }
        cap.textContent = figs[i].dataset.cap;
      }, 120);
    }, { passive: true });
    reel.addEventListener('focusin', function () { hover = true; });
    reel.addEventListener('focusout', function () { hover = false; });
    reel.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); }
    });
    $('.prev').addEventListener('click', function () { step(-1); tick(); });
    $('.next1').addEventListener('click', function () { step(1); tick(); });
    pause.addEventListener('click', function () { playing = !playing; show(); tick(); });
    var w = reel.clientWidth;
    addEventListener('resize', function () { var i = Math.round(reel.scrollLeft / w); w = reel.clientWidth; go(i, true); });
    show(); tick();
  }

  /* Contact form: opens the visitor's own email app with the message filled in */
  var form = $('form');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = function (k) { return form.elements[k].value.trim(); };
    var body = v('message') + '\n\n' + v('name') + (v('phone') ? '\n' + v('phone') : '');
    location.href = 'mailto:learncity@mylearncity.com?subject=' + encodeURIComponent(v('subject')) + '&body=' + encodeURIComponent(body);
  });
})();
