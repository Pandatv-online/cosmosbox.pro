// Канаты ринга: каждый канат это упругая струна. Мышь или палец толкают её, она спокойно затухает
// и сбрасывает звёздную пыль. Пока канаты неподвижны, ничего не считается.
(function () {
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var N = 72, STEP = 1000 / 60;
  var COLORS = { w: ['#66676c', '#c4c5c8', '#ffffff'], r: ['#4d030a', '#b3101d', '#ea4e58'] };
  var sets = [];

  function mix(a, b, t) {
    var out = '#';
    for (var i = 1; i < 7; i += 2) {
      var v = parseInt(a.substr(i, 2), 16), w = parseInt(b.substr(i, 2), 16);
      out += ('0' + Math.round(v + (w - v) * t).toString(16)).slice(-2);
    }
    return out;
  }
  function shades(c) {
    var out = [];
    for (var i = 0; i < 10; i++) { var t = i / 9; out.push(t < .55 ? mix(c[0], c[1], t / .55) : mix(c[1], c[2], (t - .55) / .45)); }
    return out;
  }
  var SHADES = { w: shades(COLORS.w), r: shades(COLORS.r) };

  function Rope(kind, size, y0, y1, width, soft) {
    this.c = SHADES[kind]; this.s = size; this.y0 = y0; this.y1 = y1; this.x0 = -20; this.x1 = width + 20;
    this.soft = soft || 1; this.y = new Float32Array(N); this.v = new Float32Array(N);
  }
  Rope.prototype.base = function (x) { return this.y0 + (this.y1 - this.y0) * (x - this.x0) / (this.x1 - this.x0); };
  Rope.prototype.poke = function (x, d) {
    var gap = (this.x1 - this.x0) / (N - 1), wide = Math.max(46, Math.min(90, (this.x1 - this.x0) / 9));
    for (var k = 1; k < N - 1; k++) { var q = this.x0 + gap * k - x; this.v[k] += d * this.soft * Math.exp(-q * q / (wide * wide)); }
  };
  Rope.prototype.step = function () {
    var e = 0, y = this.y, v = this.v, k;
    for (k = 1; k < N - 1; k++) v[k] = (v[k] + (y[k - 1] + y[k + 1] - 2 * y[k]) * .22 - y[k] * .007) * .98;
    for (k = 1; k < N - 1; k++) { y[k] += v[k]; e = Math.max(e, Math.abs(v[k]), Math.abs(y[k]) * .05); }
    return e > .012;
  };
  Rope.prototype.draw = function (g) {
    var p = new Path2D(), px, py, i;
    for (i = 0; i < N; i++) {
      var x = this.x0 + (this.x1 - this.x0) * i / (N - 1), y = this.base(x) + this.y[i];
      if (!i) p.moveTo(x, y); else p.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      px = x; py = y;
    }
    p.lineTo(px, py);
    g.lineJoin = 'round';
    g.save(); g.translate(0, this.s * .7); g.globalAlpha = .14; g.strokeStyle = '#000';
    for (i = 0; i < 4; i++) { g.lineWidth = this.s * (1.6 - i * .28); g.stroke(p); }
    g.restore();
    for (i = 0; i < 10; i++) { g.save(); g.translate(0, -this.s * .022 * i); g.strokeStyle = this.c[i]; g.lineWidth = this.s * (1 - i * .096); g.stroke(p); g.restore(); }
  };

  function Stage(canvas, build) {
    this.cv = canvas; this.build = build; this.ropes = []; this.dust = []; this.raf = 0; this.last = 0; this.w = 0; this.h = 0;
  }
  Stage.prototype.fit = function () {
    var w = this.cv.clientWidth, h = this.cv.clientHeight;
    if (!w || !h) { this.w = 0; this.ropes = []; return; }
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h; this.d = Math.min(devicePixelRatio || 1, 2);
    this.cv.width = w * this.d; this.cv.height = h * this.d;
    this.dust = []; this.ropes = this.build(w, h); this.paint();
  };
  Stage.prototype.paint = function () {
    var g = this.cv.getContext('2d'), i;
    g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, this.w, this.h);
    for (i = 0; i < this.ropes.length; i++) this.ropes[i].draw(g);
    for (i = 0; i < this.dust.length; i++) {
      var q = this.dust[i]; g.globalAlpha = Math.max(0, q.a); g.fillStyle = q.s > 1.6 ? '#ff9a94' : '#fff';
      g.beginPath(); g.arc(q.x, q.y, q.s, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  };
  Stage.prototype.advance = function () {
    var live = false, i;
    for (i = 0; i < this.ropes.length; i++) live = this.ropes[i].step() || live;
    for (i = this.dust.length; i--;) {
      var q = this.dust[i]; q.x += q.vx; q.y += q.vy; q.vx *= .985; q.vy = q.vy * .985 + .012; q.a -= .0085;
      if (q.a <= 0) this.dust.splice(i, 1);
    }
    return live || this.dust.length > 0;
  };
  Stage.prototype.wake = function () {
    if (calm.matches || this.raf) return;
    var self = this; this.last = 0;
    this.raf = requestAnimationFrame(function tick(t) {
      var n = self.last ? Math.min(4, Math.max(0, Math.round((t - self.last) / STEP))) : 1, live = true;
      if (n) { self.last = t; while (n--) live = self.advance(); self.paint(); }
      self.raf = live ? requestAnimationFrame(tick) : 0;
    });
  };
  Stage.prototype.hit = function (rope, x, power) {
    if (calm.matches) return;
    rope.poke(x, power);
    var n = Math.min(24, 6 + Math.abs(power) * 4);
    for (var i = 0; i < n && this.dust.length < 140; i++) {
      var q = Math.max(0, Math.min(this.w, x + (Math.random() - .5) * 170));
      this.dust.push({ x: q, y: rope.base(q), vx: (Math.random() - .5) * 1.5, vy: -Math.random() * 2.6 + .4, a: 1, s: .7 + Math.random() * 1.7 });
    }
    this.wake();
  };
  Stage.prototype.wave = function (at, power) {
    for (var i = 0; i < this.ropes.length; i++) this.hit(this.ropes[i], this.w * at, (i % 2 ? -1 : 1) * power);
  };

  function add(canvas, build) { var s = new Stage(canvas, build); sets.push(s); return s; }

  var big = document.querySelector('.ropes'), man = document.querySelector('.man'), hero = null;
  if (big && man) {
    hero = add(big, function (w, h) {
      if (w > 1279) return [new Rope('w', 40, 374, 318, w, .45), new Rope('r', 44, 541, 541, w, .8), new Rope('r', 44, 806, 838, w, .8)];
      var m = man.offsetHeight;
      return [new Rope('w', m * .036, m * .318, m * .268, w, .7), new Rope('r', m * .039, m * .47, m * .47, w, .7), new Rope('r', m * .039, m * .7, m * .725, w, .7)];
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.rope'), function (c) {
    var s = add(c, function (w, h) { return [new Rope(c.dataset.c, h * .26, h / 2, h / 2, w, .8)]; });
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (e, o) {
      if (!e[0].isIntersecting || !s.ropes.length) return;
      o.disconnect(); s.hit(s.ropes[0], s.w * .62, 3.4);
    }, { threshold: 1 }).observe(c);
  });
  if (!sets.length) return;

  function fit() { for (var i = 0; i < sets.length; i++) sets[i].fit(); }
  fit();
  if ('ResizeObserver' in window) { var ro = new ResizeObserver(fit); sets.forEach(function (s) { ro.observe(s.cv); }); }
  else addEventListener('resize', fit);

  function each(e, fn) {
    for (var i = 0; i < sets.length; i++) {
      var s = sets[i]; if (!s.w) continue;
      var b = s.cv.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight) continue;
      for (var k = 0; k < s.ropes.length; k++) fn(s, s.ropes[k], e.clientX - b.left, e.clientY - b.top, b.top);
    }
  }
  var prev = null;
  addEventListener('pointermove', function (e) {
    if (calm.matches) return;
    var was = prev; prev = e.clientY; if (was === null || was === prev) return;
    each(e, function (s, r, x, y, top) {
      var line = r.base(x);
      if ((was - top - line) * (y - line) <= 0) s.hit(r, x, Math.max(-7, Math.min(7, (prev - was) * .35)));
    });
  }, { passive: true });
  addEventListener('pointerdown', function (e) {
    prev = e.clientY;
    each(e, function (s, r, x, y) { if (Math.abs(y - r.base(x)) < 56) s.hit(r, x, 6); });
  }, { passive: true });
  if (hero) setTimeout(function () { hero.wave(innerWidth > 1279 ? .27 : .2, 4); }, 700);

  // после успешной заявки качаются все видимые канаты
  window.cosmosRing = function () { sets.forEach(function (s) { if (s.w) s.wave(.5, 7); }); };
})();
