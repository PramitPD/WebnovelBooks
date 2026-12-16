/* ORV signature effect: 7:00 pm. draw(ms) is the whole sequence as a function of time; finish() is the plain CSS page. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const root = document.documentElement, hero = $('.hero'), glass = $('.world__art'), sky = $('.sky'), canvas = $('.night');
  const notice = $('.notice'), inner = $('.notice__in'), replay = $('.replay'), dim = $('.dim');
  const times = $$('[data-time]'), grabs = $$('.grab'), lines = $$('.routes polyline'), dots = $$('.routes circle');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const still = matchMedia('(prefers-reduced-motion:reduce)'), fine = matchMedia('(hover:hover) and (pointer:fine)');

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const span = (t, from, ms) => clamp((t - from) / ms);
  const bezier = (x1, y1, x2, y2) => x => {
    const at = (u, a, b) => 3 * u * (1 - u) * (1 - u) * a + 3 * u * u * (1 - u) * b + u * u * u;
    let lo = 0, hi = 1, u = x;
    for (let i = 0; i < 18; i++) { u = (lo + hi) / 2; if (at(u, x1, x2) < x) lo = u; else hi = u; }
    return x <= 0 ? 0 : x >= 1 ? 1 : at(u, y1, y2);
  };
  const easeOut = bezier(.2, .8, .2, 1), easeIO = bezier(.65, 0, .35, 1);

  /* ---------- geometry ---------- */
  const STOPS = [[70,290],[160,200],[330,200],[420,110],[600,110],[680,190],[680,300],[800,300],[900,200],[900,90],[1040,90],[1120,170],[1300,170],[1380,90],[330,60],[440,310],[560,310]];
  // How far along its line each station lies, 0 to 1. Stations shared by both lines belong to the white one.
  const reachOf = new Map();
  const lengths = lines.map(line => {
    const p = line.getAttribute('points').split(' ').map(s => s.split(',').map(Number)), run = [0];
    for (let i = 1; i < p.length; i++) run.push(run[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const total = run[run.length - 1];
    p.forEach((q, i) => { if (!reachOf.has(q + '')) reachOf.set(q + '', run[i] / total); });
    return total;
  });
  const stopReach = STOPS.map(s => reachOf.get(s + ''));

  let W = 0, H = 0, stops = [];
  function size() {
    const r = Math.min(devicePixelRatio || 1, 1.5);
    W = glass.clientWidth; H = glass.clientHeight;
    const w = Math.round(W * r), h = Math.round(H * r);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(r, 0, 0, r, 0, 0);
    const k = Math.max(W / 1440, H / 404), ox = (W - 1440 * k) / 2, oy = (H - 404 * k) / 2; // xMidYMid slice
    stops = STOPS.map(([x, y]) => ({ x: x * k + ox, y: y * k + oy, r: 8.5 * k }));
  }
  const wipe = () => { ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H); };

  /* ---------- the sequence ---------- */
  const END = 3400, SPEED = 2.2, BRAKE = 900;
  // [place along the tunnel, height in the window, length, opacity]. Placed by hand: an even spread reads as a pattern.
  const streaks = [[.02,.34,210,.8],[.08,.83,90,.55],[.17,.12,140,.65],[.23,.58,60,.9],[.31,.91,180,.6],[.36,.27,75,.75],[.45,.70,220,.85],
    [.52,.07,110,.5],[.57,.44,160,.7],[.66,.79,65,.9],[.71,.19,200,.6],[.80,.62,120,.8],[.86,.38,85,.55],[.94,.88,150,.7]]
    .map(([x, y, len, a]) => ({ x, y, len, a }));
  let t = -1, held = 0, returnFocus = false;

  function drawTunnel(ms) {
    wipe();
    const fill = 1 - span(ms, 2100, 700);
    if (!fill) return;
    ctx.globalAlpha = fill; ctx.fillStyle = '#070D26'; ctx.fillRect(0, 0, W, H);
    // Constant speed, then a cubic ease out that starts at exactly that speed. Length follows speed, down to a point.
    const u = span(ms, 1200, BRAKE), gone = SPEED * (Math.min(ms, 1200) + held) + SPEED * BRAKE / 3 * (1 - (1 - u) ** 3);
    const field = Math.max(W + 240, 1000), speed = (1 - u) ** 2;
    ctx.fillStyle = '#B9C9FF';
    for (const s of streaks) {
      const x = ((s.x * field - gone) % field + field) % field - 230;
      ctx.globalAlpha = s.a * fill;
      ctx.fillRect(x, s.y * H, 3 + (s.len - 3) * speed, 3);
    }
  }

  function draw(ms) {
    drawTunnel(ms);
    const clock = ms < 2000 ? '18:59' : '19:00';
    for (const el of times) if (el.textContent !== clock) el.textContent = clock;
    dim.style.opacity = ms >= 2000 && ms < 2120 ? .22 : 0;

    const s = span(ms, 1200, 1400) * 3, k = Math.min(2, Math.floor(s)), swing = [7, -4, 2, 0];
    const angle = swing[k] + (swing[k + 1] - swing[k]) * (.5 - .5 * Math.cos(Math.PI * (s - k)));
    for (const g of grabs) g.setAttribute('transform', `rotate(${angle.toFixed(2)})`);

    const drawn = easeIO(span(ms, 2500, 900));
    lines.forEach((l, i) => {
      l.style.visibility = drawn ? '' : 'hidden';
      l.style.strokeDasharray = `${lengths[i]} ${lengths[i]}`;
      l.style.strokeDashoffset = lengths[i] * (1 - drawn);
    });
    dots.forEach((d, i) => { d.style.opacity = drawn ? clamp((drawn * 1.04 - stopReach[i]) / .04) : 0; });

    const open = easeOut(span(ms, 3100, 260));
    notice.style.visibility = ms < 3100 ? 'hidden' : '';
    // Negative insets at the end, so the notice's shadow is not cut off.
    notice.style.clipPath = `inset(0 ${-90 * open}px calc(${100 * (1 - open)}% - ${10 * (1 - open) + 90 * open}px) ${-90 * open}px)`;
    inner.style.opacity = span(ms, 3180, 160);
  }

  function play(fromButton) {
    returnFocus = fromButton; t = 0; held = 0; last = 0; leave();
    notice.inert = true;
    size(); draw(0); wake();
  }

  function finish() {
    if (t < 0) return;
    t = -1;
    wipe();
    for (const el of times) el.textContent = '19:00';
    for (const el of [dim, notice, inner, ...lines, ...dots]) el.removeAttribute('style');
    for (const g of grabs) g.removeAttribute('transform');
    notice.inert = false;
    if (returnFocus && (!document.activeElement || document.activeElement === document.body)) replay.focus({ preventScroll: true });
    returnFocus = false;
    if (mouse) wake();
  }

  /* ---------- afterwards: the constellations look back ---------- */
  let mouse = null, at = null, glow = 0;
  const arms = STOPS.map(() => 0);
  const leave = () => { mouse = at = null; glow = 0; arms.fill(0); };

  function drawArm(s, grow) {
    const dx = at.x - s.x, dy = at.y - s.y, m = Math.min(Math.abs(dx), Math.abs(dy));
    const ex = s.x + Math.sign(dx) * m, ey = s.y + Math.sign(dy) * m;   // 45 degrees first, then straight
    const diagonal = m * Math.SQRT2, total = diagonal + Math.hypot(at.x - ex, at.y - ey), end = total * grow;
    const point = d => d < diagonal ? [s.x + (ex - s.x) * d / diagonal, s.y + (ey - s.y) * d / diagonal]
      : [ex + (at.x - ex) * (d - diagonal) / (total - diagonal || 1), ey + (at.y - ey) * (d - diagonal) / (total - diagonal || 1)];
    if (end <= s.r) return;
    ctx.beginPath(); ctx.moveTo(...point(s.r));                          // from the station's rim, not across it
    if (s.r < diagonal && end > diagonal) ctx.lineTo(ex, ey);
    ctx.lineTo(...point(end)); ctx.stroke();
  }

  function look(dt) {
    if (mouse) at = mouse;
    glow = clamp(glow + (mouse ? dt : -dt) / 200);
    wipe();
    if (!at || !glow) { at = null; arms.fill(0); return false; }
    const near = stops.map((s, i) => ({ i, d: s.x < 0 || s.x > W ? Infinity : Math.hypot(s.x - at.x, s.y - at.y) * (arms[i] > .5 ? .94 : 1) }))
      .sort((a, b) => a.d - b.d).slice(0, 2).map(n => n.i);
    const k = 1 - .82 ** (dt / 16.67);
    ctx.globalAlpha = glow; ctx.lineWidth = 2.5; ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = '#EAF0FF';
    stops.forEach((s, i) => { arms[i] += ((near.includes(i) ? 1 : 0) - arms[i]) * k; if (arms[i] > .004) drawArm(s, arms[i]); });
    ctx.beginPath(); ctx.arc(at.x, at.y, 7, 0, 7); ctx.fillStyle = '#0B1C57'; ctx.fill(); ctx.stroke();
    return true;
  }

  hero.addEventListener('pointermove', e => {
    if (!root.classList.contains('is-live') || !fine.matches || e.pointerType === 'touch') return;
    const r = glass.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    mouse = x >= 0 && y >= 0 && x <= r.width && y <= r.height ? { x, y } : null;
    if (t < 0 && (mouse || at)) wake();
  });
  hero.addEventListener('pointerleave', () => { mouse = null; });

  /* ---------- one loop for both, and only while there is something to draw ---------- */
  let raf = 0, last = 0;
  function wake() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(now - last, 100) : 0;
    last = now;
    size();
    let more = true;
    if (t >= 0) {
      // Stay in the tunnel until the sky has loaded, for at most five seconds.
      if (t + dt > 1200 && t <= 1200 && !sky.complete && held < 5000) { held += dt; } else t += dt;
      if (t >= END) { finish(); more = !!mouse; } else draw(t);
    } else more = look(dt || 16.67);
    if (more && !raf) raf = requestAnimationFrame(frame);
  }
  addEventListener('resize', () => { if (t < 0 && !raf) { size(); wipe(); } });

  /* ---------- controls ---------- */
  replay.addEventListener('click', e => { e.stopPropagation(); play(true); });
  hero.addEventListener('click', finish);
  addEventListener('keydown', e => {
    if (t < 0 || e.repeat) return;
    // Focus goes back to Replay here; without this the same Enter or Space would press it again.
    if (returnFocus && e.target === document.body && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    finish();
  }, true);

  function setLive() {
    const live = !still.matches;
    root.classList.toggle('is-live', live);
    replay.hidden = !live;
    if (!live) { finish(); leave(); size(); wipe(); }
    return live;
  }
  still.addEventListener('change', setLive);

  if (setLive()) {
    let seen = false;
    try { seen = sessionStorage.getItem('orv-seen') === '1'; sessionStorage.setItem('orv-seen', '1'); } catch { /* storage blocked: play */ }
    if (!seen) play(false);
  }
})();
