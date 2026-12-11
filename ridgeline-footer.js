/*
 * Ridgeline footer: a vanilla port of the "Ridgeline Dither Footer" React component.
 * Distant ridges printed in ordered (Bayer) dither, with valley mist drifting across them.
 * When the footer scrolls into view the frame lines draw down, the columns rise in, and the
 * ridges develop back to front. The pointer parts the mist and tilts the ridges slightly;
 * a click sends a gust across.
 *
 * Markup lives in index.html (footer.rdf-root). Colours come from data-tones on the root.
 */
(function () {
  'use strict';

  var BAYER = [
    0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26,
    12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
    3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25,
    15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21
  ].map(function (v) { return (v + 0.5) / 64; });

  function hex(h) {
    var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((h || '').trim());
    if (!m) return [128, 128, 128];
    var s = m[1].length === 3 ? m[1].split('').map(function (c) { return c + c; }).join('') : m[1];
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  }
  function pack(rgb) { return ((255 << 24) | (rgb[2] << 16) | (rgb[1] << 8) | rgb[0]) >>> 0; }
  function dither(t, n, b) {
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var v = Math.floor(t * (n - 1) + b);
    return v > n - 1 ? n - 1 : v;
  }
  function hash(x, y, seed) {
    var h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function noise(x, y, seed) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, seed, oct) {
    var sum = 0, amp = 0.5, norm = 0;
    for (var o = 0; o < oct; o++) {
      sum += noise(x, y, seed + o * 31) * amp; norm += amp;
      x *= 2.03; y *= 2.03; amp *= 0.5;
    }
    return norm > 0 ? sum / norm : 0;
  }
  function smooth(e0, e1, x) {
    var t = e1 === e0 ? (x < e0 ? 0 : 1) : Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }
  function ease(t) { var c = t < 0 ? 0 : t > 1 ? 1 : t; return 1 - Math.pow(1 - c, 3); }

  // Crest row of ridge i (0 farthest) for each column, plus margin columns for parallax
  function ridgeline(cols, rows, i, layers, seed, margin) {
    var k = layers > 1 ? i / (layers - 1) : 1, n = cols + margin * 2, out = new Float32Array(n);
    var base = rows * (0.38 + 0.66 * Math.pow(k, 1.4)), amp = rows * (0.2 + 0.24 * k), freq = 6 - 3.8 * k;
    var flankL = rows * 0.5 * k * k * k * (0.55 + 0.6 * hash(i, 11, seed));
    var flankR = rows * 0.5 * k * k * k * (0.55 + 0.6 * hash(i, 13, seed));
    var ceil = rows * 0.17, tilt = (hash(i, 7, seed) - 0.5) * rows * 0.34 * (0.4 + k), s = (seed | 0) * 13 + i * 101;
    for (var x = 0; x < n; x++) {
      var u = (x - margin) / cols;
      var r1 = 1 - Math.abs(noise(u * freq + i * 3.7, 0.5, s) * 2 - 1);
      var r2 = 1 - Math.abs(noise(u * freq * 2.3, 3.5, s + 1) * 2 - 1);
      var f = fbm(u * freq * 4.1, 9.5, s + 2, 3);
      var h = r1 * r1 * 0.62 + r2 * 0.24 + f * 0.14;
      var e = Math.min(1.2, Math.abs(u * 2 - 1));
      var y = base - h * amp + tilt * (u - 0.5) * 2 - (u < 0.5 ? flankL : flankR) * e * e * Math.sqrt(e);
      out[x] = y < ceil ? ceil - (ceil - y) * 0.25 : y;
    }
    return out;
  }

  function mount(root) {
    var scene = root.querySelector('.rdf-scene');
    var canvas = scene && scene.querySelector('canvas');
    var ctx = canvas && canvas.getContext('2d');
    if (!ctx) return;
    root.classList.add('rdf-js');

    var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var tones = (root.dataset.tones || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean);
    var pal = new Uint32Array(tones.map(function (t) { return pack(hex(t)); }));
    var nT = pal.length;
    var seed = +root.dataset.seed || 7;
    var layers = Math.max(2, Math.min(9, +root.dataset.ridges || 6));
    var pixel = Math.max(1, +root.dataset.pixel || 2);
    var MIST = 0.8, DRIFT = 1, RADIUS = 130;

    var revealAt = null;
    var p = pixel, cols = 1, rows = 1, margin = 2, img = null, buf = new Uint32Array(0);
    var tops = [], pools = [], colTop, colSlope, colPool, fog, fw = 1, fh = 1, ceil = 0, fadeTo = 1;
    var raf = 0, visible = true, awake = true, lastDraw = 0, lastTick = performance.now();
    var tx = 0, ty = 0, ex = 0, ey = 0, inside = false, clear = 0, pt = 0, pe = 0, windV = 0, windX = 0;

    function layout() {
      var rect = scene.getBoundingClientRect();
      cols = Math.max(8, Math.ceil(rect.width / p));
      rows = Math.max(8, Math.ceil(rect.height / p));
      canvas.width = cols; canvas.height = rows;
      canvas.style.width = cols * p + 'px'; canvas.style.height = rows * p + 'px';
      img = ctx.createImageData(cols, rows);
      buf = new Uint32Array(img.data.buffer);
      margin = Math.ceil(cols * 0.045) + 3;
      ceil = Math.max(rows * 0.17, 92 / p);
      fadeTo = Math.max(rows * 0.3, 128 / p);
      tops = []; pools = [];
      for (var i = 0; i < layers; i++) {
        var t = ridgeline(cols, rows, i, layers, seed, margin);
        for (var x = 0; x < t.length; x++) if (t[x] < ceil) t[x] = ceil - (ceil - t[x]) * 0.2;
        var pool = new Float32Array(t.length);
        for (x = 0; x < t.length; x++) pool[x] = 0.45 + 1.1 * fbm(((x - margin) / cols) * 4, i * 5.3, seed + 9, 2);
        tops.push(t); pools.push(pool);
      }
      colTop = new Float32Array(layers * cols);
      colSlope = new Float32Array(layers * cols);
      colPool = new Float32Array(layers * cols);
      fw = (cols >> 1) + 2; fh = (rows >> 1) + 2;
      fog = new Float32Array(fw * fh);
      awake = true;
    }

    function draw(now) {
      if (!img) return;
      var dt = Math.min(64, now - lastTick); lastTick = now;
      var live = !reduced;
      var age = revealAt === null ? -1 : now - revealAt;

      var e1 = 1 - Math.pow(0.82, dt / 16.7), slow = 1 - Math.pow(0.93, dt / 16.7);
      ex += (tx - ex) * e1; ey += (ty - ey) * e1;
      clear += ((inside ? 1 : 0) - clear) * slow;
      pe += ((live ? pt : 0) - pe) * slow;
      windV *= Math.pow(0.965, dt / 16.7);
      windX += (windV * dt) / 1000;
      var fogT = (reduced ? 0 : (now / 1000) * 0.045 * DRIFT) + windX;

      var sx = 9 / cols, sy = 4.4 / rows, gx, gy;
      for (gy = 0; gy < fh; gy++) {
        var ny = gy * sy;
        for (gx = 0; gx < fw; gx++) {
          var nx = gx * sx + fogT;
          var warp = noise(nx * 0.45 - fogT * 0.6, ny * 0.8, 77) * 0.6;
          fog[gy * fw + gx] = smooth(0.3, 0.74, fbm(nx + warp, ny + warp * 0.4, 31, 3));
        }
      }

      var rev = new Float32Array(layers), k = new Float32Array(layers), toneBase = new Float32Array(layers);
      for (var i = 0; i < layers; i++) {
        k[i] = i / (layers - 1);
        rev[i] = age < 0 ? 0 : ease((age - 380 - i * 170) / 1300);
        toneBase[i] = 0.16 + 0.76 * Math.pow(k[i], 1.6);
        var fogDepth = rows * (0.08 + 0.42 * k[i]);
        var rise = (1 - rev[i]) * rows * 0.09;
        var shift = Math.round(pe * (0.25 + k[i]) * 0.75 * (margin - 3));
        var t = tops[i], last = t.length - 1;
        for (var x = 0; x < cols; x++) {
          var at = x + margin + shift;
          colTop[i * cols + x] = t[at] + rise;
          colSlope[i * cols + x] = t[Math.min(last, at + 2)] - t[Math.max(0, at - 2)];
          colPool[i * cols + x] = fogDepth * pools[i][at];
        }
      }
      var lift = age < 0 ? 1 : 1 - ease((age - 900) / 1800);
      var r = Math.max(1, RADIUS / p), r2 = r * r;

      for (var y = 0; y < rows; y++) {
        var fade = smooth(0, fadeTo, y), frow = (y >> 1) * fw, by = (y & 7) * 8, dyc = (y - ey) * 1.5;
        for (x = 0; x < cols; x++) {
          var L = -1;
          for (i = layers - 1; i >= 0; i--) if (y >= colTop[i * cols + x]) { L = i; break; }
          var tone = 0, mk = 0.3;
          if (L >= 0) {
            var kk = k[L], d = y - colTop[L * cols + x], depth = colPool[L * cols + x];
            tone = toneBase[L] * (1 - smooth(0, depth, d) * (0.88 - 0.45 * kk));
            var sl = colSlope[L * cols + x] * 0.06;
            tone += (sl < -0.2 ? -0.2 : sl > 0.2 ? 0.2 : sl) * (1 - smooth(0, depth * 0.5, d));
            tone += (hash(x + Math.round(colTop[L * cols + x] * 7), d | 0, L) - 0.5) * 0.07 * kk;
            tone *= rev[L];
            mk = 0.95 - 0.5 * kk;
          } else {
            tone = 0.05 * smooth(rows * 0.15, rows * 0.6, y);
          }
          var m = fog[frow + (x >> 1)] * MIST * mk;
          if (clear > 0.01) {
            var dx = x - ex, q = (dx * dx + dyc * dyc) / r2;
            if (q < 4) {
              var c = clear * Math.exp(-q);
              m *= 1 - c * 0.92;
              if (L >= 0) tone += c * 0.16 * rev[L];
            }
          }
          if (tone > 0.93) tone = 0.93;
          m += lift * 0.55; if (m > 1) m = 1;
          tone = (tone * (1 - m) + 0.09 * m * (1 - lift)) * fade;
          buf[y * cols + x] = pal[dither(tone, nT, BAYER[by + (x & 7)])];
        }
      }
      ctx.putImageData(img, 0, 0);

      var settling = Math.abs(tx - ex) + Math.abs(ty - ey) > 0.05 || Math.abs((inside ? 1 : 0) - clear) > 0.005 ||
        Math.abs((live ? pt : 0) - pe) > 0.001 || Math.abs(windV) > 0.002;
      awake = age < 3400 || settling || !reduced;
    }

    function busy() {
      var age = revealAt === null ? -1 : performance.now() - revealAt;
      return (age >= 0 && age < 3400) || inside || Math.abs(windV) > 0.002 || Math.abs(pt - pe) > 0.001;
    }
    function loop(now) {
      raf = 0;
      if (!visible) return;
      if (revealAt === null) { raf = requestAnimationFrame(loop); return; }
      // Full rate while revealing or under the pointer; the idle drift runs at half rate
      if (busy() || now - lastDraw > 32) { draw(now); lastDraw = now; }
      if (awake) raf = requestAnimationFrame(loop);
    }
    function wake() { awake = true; if (!raf && visible) raf = requestAnimationFrame(loop); }

    root.addEventListener('pointermove', function (e) {
      var b = root.getBoundingClientRect();
      pt = b.width > 0 ? ((e.clientX - b.left) / b.width) * 2 - 1 : 0;
      var s = scene.getBoundingClientRect();
      var lx = (e.clientX - s.left) / p, ly = (e.clientY - s.top) / p, was = inside;
      inside = lx >= 0 && ly >= 0 && lx < cols && ly < rows;
      tx = lx; ty = ly;
      if (inside && !was) { ex = tx; ey = ty; }
      wake();
    });
    root.addEventListener('pointerleave', function () { pt = 0; inside = false; wake(); });
    root.addEventListener('pointerdown', function (e) {
      if (reduced || !inside || e.target.closest('a,button')) return;
      windV += tx < cols / 2 ? 1.4 : -1.4; // a gust blows the mist away from the clicked side
      wake();
    });

    layout();
    draw(performance.now());
    wake();

    new ResizeObserver(function () { layout(); draw(performance.now()); wake(); }).observe(scene);
    new IntersectionObserver(function (entries) {
      visible = entries[0] ? entries[0].isIntersecting : true;
      if (visible) { lastTick = performance.now(); wake(); }
    }).observe(root);

    // The reveal starts once, the first time a fifth of the footer is on screen
    var reveal = new IntersectionObserver(function (entries) {
      if (!entries.some(function (e) { return e.isIntersecting; })) return;
      if (revealAt === null) revealAt = reduced ? -Infinity : performance.now();
      root.classList.add('rdf-in');
      reveal.disconnect();
      wake();
    }, { threshold: 0.2 });
    reveal.observe(root);
  }

  document.querySelectorAll('.rdf-root').forEach(mount);
})();
