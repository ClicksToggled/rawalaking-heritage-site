(function () {
  const root = document.documentElement;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ease = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const clamp = (n) => Math.min(1, Math.max(0, n));

  // Run once when elements enter the screen
  function onEnter(els, fn, threshold) {
    if (!('IntersectionObserver' in window)) { fn(els); return; }
    const io = new IntersectionObserver((entries) => {
      const seen = entries.filter((e) => e.isIntersecting).map((e) => e.target);
      seen.forEach((el) => io.unobserve(el));
      if (seen.length) fn(seen);
    }, { threshold: threshold });
    els.forEach((el) => io.observe(el));
  }
  onEnter($$('.reveal'), (els) => els.forEach((el) => el.classList.add('in')), 0.15);
  onEnter($$('.backdrop'), (els) => els.forEach((el) => el.classList.add('seen')), 0.2);
  onEnter($$('.mosaic .tile'), (els) => els.forEach((el, i) => {
    el.style.setProperty('--d', Math.min(i, 8) * 60 + 'ms');
    el.classList.add('seen');
  }), 0.1);

  // Story headline split into words
  const stack = $('.stack');
  const title = $('.panel h2');
  const words = title.textContent.trim().split(/\s+/);
  title.textContent = '';
  const spans = words.map((word, i) => {
    const span = document.createElement('span');
    span.className = 'w';
    span.textContent = word;
    title.append(span, i < words.length - 1 ? ' ' : '');
    return span;
  });

  // Everything tied to scrolling is drawn in one frame loop
  const header = $('header');
  const trail = $('.trail');
  const path = $('#trailProgress');
  const dot = $('.trail-dot');
  const top = $('.to-top');
  const links = $$('nav a, .menu a');
  const length = path.getTotalLength();
  path.style.strokeDasharray = length;
  let shown = 0, frame = 0;

  function draw() {
    frame = 0;
    const y = window.scrollY;
    const vh = window.innerHeight;
    const max = root.scrollHeight - vh;
    const target = max > 0 ? clamp(y / max) : 0;
    shown = still.matches || Math.abs(target - shown) < 0.0005 ? target : shown + (target - shown) * 0.14;

    path.style.strokeDashoffset = length * (1 - shown);
    header.style.setProperty('--progress', shown);
    if (trail.offsetWidth) {
      const p = path.getPointAtLength(length * shown);
      dot.style.transform = 'translate(' + (p.x / 60 * trail.offsetWidth) + 'px,' + (p.y / 1000 * trail.offsetHeight) + 'px)';
    }
    header.classList.toggle('scrolled', y > 8);

    const read = still.matches ? 1 : clamp((vh - stack.getBoundingClientRect().top) / (vh * 0.85));
    spans.forEach((span, i) => span.style.setProperty('--o', (0.16 + 0.84 * clamp(read * (spans.length + 2) - i - 1)).toFixed(2)));
    title.style.setProperty('--rule', read > 0.98 ? 1 : 0);

    links.forEach((a) => {
      const box = $(a.getAttribute('href')).getBoundingClientRect();
      if (box.top <= vh / 2 && box.bottom > vh / 2) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    const formBox = $('#signup').getBoundingClientRect();
    // Appears from the photo wall onward, so it never covers the story text
    top.classList.toggle('show', $('.gallery-section').getBoundingClientRect().top < vh * 0.4 && !(formBox.top < vh && formBox.bottom > 0));

    if (shown !== target) queue();
  }
  function queue() { if (!frame) frame = requestAnimationFrame(draw); }
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  draw();

  // Smooth scrolling. Both movements only ease toward their target, so nothing overshoots or bounces.
  const FLOAT = 160;   // mouse wheel and trackpad: higher is floatier, lower is snappier (milliseconds)
  let motion = 0;      // current animation frame
  let goal = null;     // where a wheel scroll is heading
  const limit = () => root.scrollHeight - window.innerHeight;
  const jump = (y) => window.scrollTo({ top: y, behavior: 'instant' });
  function halt() { cancelAnimationFrame(motion); motion = 0; goal = null; }

  // Glide to a section after a button or link is clicked
  function glide(element, done) {
    halt();
    const from = window.scrollY;
    const destination = () => !element ? 0 : Math.max(0, Math.min(limit(),
      element.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(element).scrollMarginTop) || 0)));
    const distance = Math.abs(destination() - from);
    if (still.matches || distance < 2) { jump(destination()); if (done) done(); return; }
    const duration = Math.min(1800, 700 + distance * 0.14);
    let began = null;
    function step(now) {
      if (began === null) began = now;
      const t = clamp((now - began) / duration);
      const k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;  // slow start, soft landing
      jump(from + (destination() - from) * k);
      if (t < 1) motion = requestAnimationFrame(step);
      else { motion = 0; if (done) done(); }
    }
    motion = requestAnimationFrame(step);
  }

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const hash = link.getAttribute('href');
    const section = hash.length > 1 ? document.getElementById(hash.slice(1)) : null;
    if (!section) return;
    e.preventDefault();
    try { history.pushState(null, '', hash); } catch (err) { /* some local previews block this */ }
    glide(hash === '#top' ? null : section, () => {
      section.setAttribute('tabindex', '-1');
      section.focus({ preventScroll: true });
    });
  });

  // Floating scroll for mouse wheels and trackpads. Touch screens keep their own momentum.
  let position = 0, last = 0;
  function float(now) {
    const dt = last ? Math.min(64, now - last) : 16;
    last = now;
    goal = Math.max(0, Math.min(limit(), goal));
    position += (goal - position) * (1 - Math.exp(-dt / FLOAT));
    if (Math.abs(goal - position) < 0.5) { jump(goal); halt(); return; }
    jump(position);
    motion = requestAnimationFrame(float);
  }
  window.addEventListener('wheel', (e) => {
    // Leave zooming, sideways swipes, the photo viewer, the menu and reduced motion to the browser
    if (still.matches || e.defaultPrevented || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if ($('#lightbox').open || root.classList.contains('menu-open')) return;
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1;
    if (goal === null) {
      halt();
      position = goal = window.scrollY;
      last = 0;
      motion = requestAnimationFrame(float);
    }
    goal = Math.max(0, Math.min(limit(), goal + e.deltaY * unit));
  }, { passive: false });

  // Any other input takes over straight away
  ['pointerdown', 'touchstart', 'keydown'].forEach((type) => window.addEventListener(type, halt, { passive: true }));

  top.addEventListener('click', () => {
    glide(null);
    $('.brand').focus({ preventScroll: true });
  });

  // Phone menu
  const menuBtn = $('.menu-btn');
  const menu = $('#menu');
  const shade = $('.menu-shade');
  function setMenu(open) {
    menuBtn.setAttribute('aria-expanded', open);
    menu.classList.toggle('open', open);
    shade.classList.toggle('open', open);
    root.classList.toggle('menu-open', open);
  }
  menuBtn.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  shade.addEventListener('click', () => setMenu(false));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  $('.brand').addEventListener('click', () => setMenu(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
  });
  header.addEventListener('focusout', (e) => { if (e.relatedTarget && !header.contains(e.relatedTarget)) setMenu(false); });
  window.matchMedia('(min-width: 601px)').addEventListener('change', () => setMenu(false));

  // Photo viewer
  (function () {
    const dlg = $('#lightbox');
    const tiles = $$('.tile');
    if (!dlg || !dlg.showModal || !tiles.length) return;
    const img = dlg.querySelector('img');
    const caption = dlg.querySelector('figcaption');
    let index = 0, ticket = 0, closing = false;

    // The transform and crop that make the large photo sit exactly over its tile
    function overTile(tile) {
      const t = tile.getBoundingClientRect();
      const f = img.getBoundingClientRect();
      if (!f.width || t.bottom < 0 || t.top > window.innerHeight) return null;
      const k = Math.max(t.width / f.width, t.height / f.height);
      const x = (f.width - t.width / k) / 2, y = (f.height - t.height / k) / 2;
      return {
        transform: 'translate(' + (t.left + t.width / 2 - f.left - f.width / 2) + 'px,' + (t.top + t.height / 2 - f.top - f.height / 2) + 'px) scale(' + k + ')',
        clipPath: 'inset(' + y + 'px ' + x + 'px round ' + (10 / k) + 'px)'
      };
    }
    const full = { transform: 'none', clipPath: 'inset(0px 0px round 10px)' };

    async function show(n, direction) {
      index = (n + tiles.length) % tiles.length;
      const mine = ++ticket;
      const source = tiles[index].querySelector('img');
      img.style.visibility = 'hidden';
      img.style.translate = '';
      img.src = source.src;
      img.alt = source.alt;
      caption.textContent = tiles[index].dataset.title + ' · ' + (index + 1) + ' / ' + tiles.length;
      try { await img.decode(); } catch (e) { /* a missing file still shows its alt text */ }
      if (mine !== ticket || !dlg.open) return;
      img.style.visibility = '';
      if (!still.matches) {
        const from = direction ? { opacity: 0, transform: 'translateX(' + direction * 40 + 'px)' } : overTile(tiles[index]) || { opacity: 0, transform: 'scale(.96)' };
        img.animate([from, direction ? { opacity: 1, transform: 'none' } : full], { duration: direction ? 380 : 520, easing: ease });
      }
      // Fetch the neighbours so the next move is instant
      [1, -1].forEach((d) => { new Image().src = tiles[(index + d + tiles.length) % tiles.length].querySelector('img').src; });
    }

    async function close() {
      if (closing || !dlg.open) return;
      closing = true;
      ticket++;
      dlg.classList.add('closing');
      if (!still.matches) {
        const to = overTile(tiles[index]) || { opacity: 0, transform: 'scale(.96)' };
        const move = img.animate([to.opacity === 0 ? { opacity: 1, transform: 'none' } : full, to], { duration: 380, easing: ease, fill: 'forwards' });
        await Promise.race([move.finished, new Promise((r) => setTimeout(r, 500))]);
        dlg.close();
        move.cancel();
      } else dlg.close();
    }
    dlg.addEventListener('close', () => {
      dlg.classList.remove('closing');
      closing = false;
      tiles[index].focus({ preventScroll: true });
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });

    tiles.forEach((tile, n) => tile.addEventListener('click', () => { dlg.showModal(); show(n, 0); }));
    dlg.querySelector('.lb-prev').addEventListener('click', () => show(index - 1, -1));
    dlg.querySelector('.lb-next').addEventListener('click', () => show(index + 1, 1));
    dlg.querySelector('.lb-close').addEventListener('click', close);
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.classList.contains('lb-figure')) close(); });
    document.addEventListener('keydown', (e) => {
      if (!dlg.open || closing) return;
      if (e.key === 'ArrowLeft') show(index - 1, -1);
      if (e.key === 'ArrowRight') show(index + 1, 1);
    });

    // Touch: the photo follows the finger, then moves on or springs back
    let start = null;
    dlg.addEventListener('touchstart', (e) => { start = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    dlg.addEventListener('touchmove', (e) => {
      if (start !== null && e.touches.length === 1) img.style.translate = (e.touches[0].clientX - start) + 'px 0';
    }, { passive: true });
    function release(e) {
      if (start === null) return;
      const dx = e.type === 'touchend' ? e.changedTouches[0].clientX - start : 0;
      start = null;
      if (Math.abs(dx) > 50) { show(index + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); return; }
      if (!still.matches && img.style.translate) img.animate([{ translate: img.style.translate }, { translate: '0px 0px' }], { duration: 300, easing: ease });
      img.style.translate = '';
    }
    dlg.addEventListener('touchend', release);
    dlg.addEventListener('touchcancel', release);
  })();

  // Signup: placeholder only. Connect to a form service before launch.
  const emailInput = document.getElementById('email');
  const emailError = document.getElementById('emailError');
  const thanks = document.getElementById('thanks');
  function setInvalid(bad) {
    emailInput.setAttribute('aria-invalid', bad);
    emailError.hidden = !bad;
  }
  emailInput.addEventListener('input', () => { setInvalid(false); thanks.style.display = 'none'; });
  document.getElementById('signup').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim())) {
      setInvalid(true);
      thanks.style.display = 'none';
      emailInput.focus();
      return;
    }
    setInvalid(false);
    thanks.style.display = 'block';
    thanks.classList.remove('show'); void thanks.offsetWidth; thanks.classList.add('show');
    e.target.reset();
  });
})();

  // Photo wall: each photo is dealt in as a cream-bordered print and lands in its place
  (function () {
    const mosaic = document.querySelector('.mosaic');
    if (!mosaic || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tiles = Array.from(mosaic.querySelectorAll('.tile'));
    mosaic.classList.add('deal');
    let items = [], vh = innerHeight, queued = false;
    function measure() {
      vh = innerHeight;
      // Read resting positions with the dealing transforms switched off
      mosaic.classList.remove('deal');
      const m = mosaic.getBoundingClientRect();
      const rects = tiles.map((t) => t.getBoundingClientRect());
      mosaic.classList.add('deal');
      const mid = m.width / 2, narrow = m.width < 640;
      items = tiles.map((t, i) => {
        const x = rects[i].left - m.left + rects[i].width / 2, y = rects[i].top + scrollY;
        return {
          t, y,
          lag: (x / m.width) * vh * (narrow ? 0.06 : 0.12),
          dx: (mid - x) * 0.75,
          r: (((i * 37) % 11) - 5) * 3 + (i % 2 ? 8 : -8),
          fw: narrow ? 6 : 9
        };
      });
      update();
    }
    const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    const settle = (k) => k * k * (3 - 2 * k);
    function update() {
      queued = false;
      const sy = scrollY;
      for (const it of items) {
        const top = it.y - sy;
        // Starts as the photo enters the bottom of the screen, lands about a third of the way down
        const k = clamp((vh * 1.0 + it.lag - top) / (vh * 0.7), 0, 1);
        const rest = 1 - settle(k);
        const frame = 1 - clamp((k - 0.72) / 0.28, 0, 1);
        const st = it.t.style;
        st.setProperty('--tx', (it.dx * rest).toFixed(1) + 'px');
        st.setProperty('--ty', (vh * 0.5 * rest).toFixed(1) + 'px');
        st.setProperty('--r', (it.r * rest).toFixed(2) + 'deg');
        st.setProperty('--s', (1 + 0.08 * rest).toFixed(3));
        st.setProperty('--fw', (it.fw * frame).toFixed(2) + 'px');
        st.setProperty('--sy', (16 * frame).toFixed(1) + 'px');
        st.setProperty('--sa', (0.35 * frame).toFixed(3));
        it.t.classList.toggle('flying', k < 1);
      }
    }
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', measure);
    addEventListener('load', measure);
    measure();
  })();
