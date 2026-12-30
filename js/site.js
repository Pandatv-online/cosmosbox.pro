// Меню, выбор тренировки, форма записи, видео и согласие на аналитику.
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var all = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var T = JSON.parse($('#texts').textContent);

  // Меню на телефоне
  var burger = $('.burger'), menu = $('.menu');
  if (burger && menu) {
    var toggle = function (open) { menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); };
    burger.addEventListener('click', function () { toggle(!menu.classList.contains('open')); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) toggle(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('open')) { toggle(false); burger.focus(); } });
    document.addEventListener('click', function (e) { if (!e.target.closest('.top')) toggle(false); });
  }

  // Кнопка у цены сразу выбирает эту тренировку в форме
  all('[data-plan]').forEach(function (a) {
    a.addEventListener('click', function () { var f = $('#fieldType'); if (f) f.value = a.dataset.plan; });
  });

  // Кнопка «Записаться» внизу телефона: видна между первым экраном и формой
  var stick = $('.stick'), hero = $('.hero'), book = $('#booking');
  if (stick && hero && book && 'IntersectionObserver' in window) {
    var seen = { hero: true, book: false, foot: false };
    var watch = function (el, key) {
      new IntersectionObserver(function (e) { seen[key] = e[0].isIntersecting || (key === 'hero' && e[0].boundingClientRect.top > 0); stick.classList.toggle('on', !seen.hero && !seen.book && !seen.foot); }).observe(el);
    };
    watch($('.acts'), 'hero'); watch(book, 'book'); watch($('.foot'), 'foot');
  }

  // Видео YouTube загружается только после нажатия
  var play = $('.play');
  if (play) play.addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + play.dataset.video + '?autoplay=1&rel=0';
    f.title = play.dataset.title; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    play.parentNode.replaceChildren(f); f.focus();
  });

  // Заявка уходит на сервер, который пересылает её в Telegram
  var RELAY_URL = 'https://cosmos-telegram.pandatv-eu.workers.dev';
  var form = $('#bookingForm');
  if (form) {
    var btn = $('#formSubmit'), label = btn.textContent, fail = $('#formError');
    var mark = function (input, text) {
      var e = $('#' + input.id + 'Err'); e.textContent = text;
      if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    };
    var must = [[$('#fieldName'), T.needName], [$('#fieldContact'), T.needContact]];
    must.forEach(function (m) { m[0].addEventListener('input', function () { if (m[0].value.trim()) mark(m[0], ''); }); });
    form.addEventListener('submit', function (e) {
      e.preventDefault(); fail.hidden = true;
      var bad = must.filter(function (m) { var no = !m[0].value.trim(); mark(m[0], no ? m[1] : ''); return no; });
      if (bad.length) { bad[0][0].focus(); return; }
      var type = $('#fieldType'), stop = window.AbortController ? new AbortController() : null;
      var timer = stop && setTimeout(function () { stop.abort(); }, 20000);
      btn.disabled = true; btn.textContent = T.sending;
      fetch(RELAY_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: stop ? stop.signal : undefined,
        body: JSON.stringify({ name: $('#fieldName').value.trim(), contact: $('#fieldContact').value.trim(), type: type.options[type.selectedIndex].text, message: $('#fieldMessage').value.trim(), _gotcha: $('#fieldExtra').value })
      }).then(function (r) { return r.json().then(function (d) { if (!r.ok || !d.ok) throw new Error('relay'); }); })
        .then(function () {
          form.hidden = true; var ok = $('#formSuccess'); ok.hidden = false; ok.focus({ preventScroll: true });
          ok.scrollIntoView({ block: 'center' }); if (window.cosmosRing) window.cosmosRing();
        })
        .catch(function () { btn.disabled = false; btn.textContent = label; fail.hidden = false; })
        .then(function () { clearTimeout(timer); });
    });
  }

  // Google Analytics и Яндекс Метрика включаются только после согласия.
  // Выбор хранится в localStorage["cosmos-consent"]: granted или denied.
  var GA = 'G-JDJT8LNSWV', YM = 109599417, KEY = 'cosmos-consent', loaded = false, box = null, opener = null;
  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* спросим в следующий раз */ } }
  function script(src) { var s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); }
  function load() {
    if (loaded) return; loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date()); window.gtag('config', GA);
    script('https://www.googletagmanager.com/gtag/js?id=' + GA);
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    script('https://mc.yandex.ru/metrika/tag.js?id=' + YM);
    window.ym(YM, 'init', { ssr: true, webvisor: true, clickmap: true, ecommerce: 'dataLayer', referrer: document.referrer, url: location.href, accurateTrackBounce: true, trackLinks: true });
  }
  function clear() {
    var host = location.hostname.replace(/^www\./, '');
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim(); if (!/^(_ga|_gid|_gat|_ym)/.test(n)) return;
      ['', '; domain=' + host, '; domain=.' + host].forEach(function (d) { document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d; });
    });
    try { Object.keys(localStorage).forEach(function (k) { if (/^_ym/.test(k)) localStorage.removeItem(k); }); } catch (e) { /* нет доступа */ }
  }
  function close() { if (!box) return; box.remove(); box = null; if (opener) { opener.focus(); opener = null; } }
  function choose(v) {
    save(v); close();
    if (v === 'granted') load(); else if (loaded) { clear(); location.reload(); }
  }
  function ask(focus) {
    if (box) return;
    box = document.createElement('section'); box.className = 'consent'; box.setAttribute('aria-label', T.cookieLabel);
    var p = document.createElement('p'); p.textContent = T.cookieText + ' ';
    var a = document.createElement('a'); a.href = T.privacyUrl; a.textContent = T.privacy; p.appendChild(a);
    var d = document.createElement('div');
    [['denied', T.no], ['granted', T.yes]].forEach(function (x) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = x[1];
      b.addEventListener('click', function () { choose(x[0]); }); d.appendChild(b);
    });
    box.appendChild(p); box.appendChild(d); document.body.appendChild(box);
    if (focus) d.firstChild.focus();
  }
  // На узком экране окно ждёт, пока кнопки записи не поднимутся выше него.
  function offer() {
    var acts = document.querySelector('.acts');
    function free() { return !acts || window.innerWidth > 1279 || acts.getBoundingClientRect().bottom < window.innerHeight - 190; }
    function check() { if (!free()) return; window.removeEventListener('scroll', check); window.removeEventListener('resize', check); if (read() === null) ask(false); }
    window.addEventListener('scroll', check, { passive: true }); window.addEventListener('resize', check);
    check();
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && opener) close(); });
  all('[data-cookies]').forEach(function (b) { b.hidden = false; b.addEventListener('click', function () { opener = b; ask(true); }); });
  var choice = read();
  if (choice === 'granted') load(); else if (choice !== 'denied') offer();
})();
