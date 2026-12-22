/* The Crispy Bird: small, dependency-free behaviour layer.
   Analytics: events are pushed to window.dataLayer (order_click, menu_view, product_view,
   delivery_area_check, contact_click). Nothing is loaded and no cookie is set until a
   GA4 / GTM id is filled in below AND the visitor accepts in the consent banner. */
(function () {
  'use strict';
  var GA4_ID = ''; // e.g. 'G-XXXXXXX' — set after launch (see SEO-REPORT.md)
  var d = document, html = d.documentElement, lang = html.lang.slice(0, 2);
  html.classList.add('js');
  window.dataLayer = window.dataLayer || [];
  function track(event, params) {
    var p = params || {}; p.event = event; p.page_language = lang;
    window.dataLayer.push(p);
    if (window.gtag) window.gtag('event', event, params);
  }
  window.tcbTrack = track;

  /* ---- mobile menu ---- */
  var mb = d.querySelector('.menu-btn');
  function closeMenu() { html.classList.remove('menu-open'); if (mb) mb.setAttribute('aria-expanded', 'false'); }
  if (mb) mb.addEventListener('click', function () { mb.setAttribute('aria-expanded', html.classList.toggle('menu-open')); });
  d.querySelectorAll('.nav a').forEach(function (a) { a.addEventListener('click', closeMenu); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  /* ---- click tracking (declarative: data-track="order_click" data-loc="hero") ---- */
  d.addEventListener('click', function (e) {
    var a = e.target.closest('[data-track]'); if (!a) return;
    track(a.getAttribute('data-track'), {
      location: a.getAttribute('data-loc') || '',
      item_name: a.getAttribute('data-item') || undefined,
      link_url: a.href || undefined,
      outbound: true
    });
  });

  /* ---- burgers settle into their cards ---- */
  var cards = d.querySelectorAll('.card');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -10% 0px' });
    cards.forEach(function (el) { io.observe(el); });
  } else cards.forEach(function (el) { el.classList.add('in'); });

  /* ---- reel: plays muted while in view (unless reduced motion), with pause and sound buttons ---- */
  var v = d.querySelector('.reel video');
  if (v) {
    var bp = d.querySelector('[data-v=play]'), bs = d.querySelector('[data-v=sound]'), held = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var paint = function () {
      bp.classList.toggle('is-on', !v.paused); bp.setAttribute('aria-label', bp.getAttribute(v.paused ? 'data-l0' : 'data-l1'));
      bs.classList.toggle('is-on', !v.muted); bs.setAttribute('aria-label', bs.getAttribute(v.muted ? 'data-l0' : 'data-l1'));
    };
    var fresh = true; // first play opens on the burger being built (8.2 s), then the reel loops in full
    v.addEventListener('loadedmetadata', function () { if (fresh) { fresh = false; v.currentTime = 8.2; } });
    var play = function () { var p = v.play(); if (p) p.catch(function () {}); };
    ['play', 'pause', 'volumechange'].forEach(function (n) { v.addEventListener(n, paint); });
    bp.addEventListener('click', function () { if (v.paused) { held = false; play(); } else { held = true; v.pause(); } });
    bs.addEventListener('click', function () { v.muted = !v.muted; if (!v.muted && v.paused) { held = false; play(); } });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) { if (!held) play(); } else v.pause();
    }, { threshold: .4 }).observe(v);
    paint();
  }

  /* ---- product_view: each product card counted once when half visible ---- */
  if ('IntersectionObserver' in window) {
    var seen = {};
    var po = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        var n = en.target.getAttribute('data-product');
        if (en.isIntersecting && !seen[n]) { seen[n] = 1; track('product_view', { item_name: n }); po.unobserve(en.target); }
      });
    }, { threshold: .5 });
    d.querySelectorAll('[data-product]').forEach(function (el) { po.observe(el); });
  }
  if (d.body.getAttribute('data-page') === 'menu') track('menu_view', {});

  /* ---- open / closed status in Amsterdam time, driven by #hours JSON ---- */
  var hj = d.getElementById('hours');
  if (hj) {
    var H = JSON.parse(hj.textContent); // [[open,close] | null] Mon..Sun, "HH:MM"
    var parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    var get = function (t) { return (parts.find(function (p) { return p.type === t; }) || {}).value; };
    var di = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(get('weekday'));
    var now = (+get('hour') % 24) * 60 + (+get('minute'));
    var m = function (s) { var a = s.split(':'); return a[0] * 60 + +a[1]; };
    var today = H[di], open = !!(today && now >= m(today[0]) && now < m(today[1]));
    var T = {
      en: { open: 'Open now · until ', closed: 'Closed now', opens: 'Closed · opens ', at: ' at ', today: 'today', days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] },
      nl: { open: 'Nu open · tot ', closed: 'Nu gesloten', opens: 'Gesloten · open ', at: ' om ', today: 'vandaag', days: ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'] }
    }[lang] || {};
    var label = T.closed;
    if (open) label = T.open + today[1];
    else {
      if (today && now < m(today[0])) label = T.opens + T.today + T.at + today[0];
      else for (var i = 1; i < 8; i++) { var n = H[(di + i) % 7]; if (n) { label = T.opens + T.days[(di + i) % 7] + T.at + n[0]; break; } }
    }
    d.querySelectorAll('.hours tr[data-day="' + di + '"]').forEach(function (tr) { tr.classList.add('today'); });
    d.querySelectorAll('[data-status]').forEach(function (el) {
      el.classList.toggle('open', open); el.querySelector('span').textContent = label;
    });
  }

  /* ---- delivery postcode check (data from the official delivery list) ---- */
  var form = d.querySelector('[data-checker]');
  if (form) {
    var areas = JSON.parse(d.getElementById('areas').textContent);
    var out = form.querySelector('.check-out'), inp = form.querySelector('input');
    var M = {
      en: { bad: 'Enter the 4 digits of your postcode, e.g. 3431.', yes: 'Good news: we deliver to {a}. ', paused: 'Delivery to {a} is paused for now. Keep an eye on our Instagram.', no: 'We don\u2019t deliver to {p} yet. Our area: Nieuwegein, IJsselstein and Utrecht-Zuid.', final: 'Your exact address is confirmed at checkout on Thuisbezorgd.' },
      nl: { bad: 'Vul de 4 cijfers van je postcode in, bijv. 3431.', yes: 'Goed nieuws: we bezorgen in {a}. ', paused: 'Bezorgen in {a} ligt tijdelijk stil. Houd onze Instagram in de gaten.', no: 'We bezorgen nog niet in {p}. Ons gebied: Nieuwegein, IJsselstein en Utrecht-Zuid.', final: 'Je exacte adres wordt bevestigd bij het afrekenen op Thuisbezorgd.' }
    }[lang];
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var pc = (inp.value.match(/\d{4}/) || [])[0];
      out.className = 'check-out';
      if (!pc) { out.textContent = M.bad; out.classList.add('no'); return; }
      var hit = areas.active[pc], paused = areas.paused[pc], res;
      if (hit) { out.textContent = M.yes.replace('{a}', hit) + M.final; out.classList.add('ok'); res = 'in_area'; }
      else if (paused) { out.textContent = M.paused.replace('{a}', paused); out.classList.add('no'); res = 'paused'; }
      else { out.textContent = M.no.replace('{p}', pc); out.classList.add('no'); res = 'out_of_area'; }
      track('delivery_area_check', { postcode_area: pc, result: res }); // 4-digit area only, never the full postcode
      var cta = form.querySelector('[data-after]'); if (cta) cta.hidden = !hit;
    });
  }

  /* ---- optional GA4 with consent (inactive until GA4_ID is set) ---- */
  if (GA4_ID) {
    var key = 'tcb-consent', saved = localStorage.getItem(key);
    var load = function () {
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date()); window.gtag('config', GA4_ID, { anonymize_ip: true });
      var s = d.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA4_ID; d.head.appendChild(s);
    };
    if (saved === 'yes') load();
    else if (!saved) {
      var c = d.createElement('div'); c.className = 'consent'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Cookies');
      c.innerHTML = lang === 'nl'
        ? '<p>We gebruiken analytische cookies om te zien hoe de site wordt gebruikt. Alleen met jouw toestemming.</p><div class="actions"><button class="btn" data-c="yes">Akkoord</button><button class="btn btn-line" data-c="no">Weigeren</button></div>'
        : '<p>We use analytics cookies to see how the site is used. Only with your permission.</p><div class="actions"><button class="btn" data-c="yes">Accept</button><button class="btn btn-line" data-c="no">Decline</button></div>';
      c.addEventListener('click', function (e) { var v = e.target.getAttribute('data-c'); if (!v) return; localStorage.setItem(key, v); c.remove(); if (v === 'yes') load(); });
      d.body.appendChild(c);
    }
  }

  /* ---- menu page: highlight current category pill ---- */
  var pills = d.querySelectorAll('.cat-nav a');
  if (pills.length && 'IntersectionObserver' in window) {
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        pills.forEach(function (p) { p.classList.toggle('on', p.getAttribute('href') === '#' + en.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    d.querySelectorAll('.menu-sec[id]').forEach(function (s) { so.observe(s); });
  }
})();
