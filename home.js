/* Home: the reading list, the three books on their pinned stage, opening a book on the way to its
   reading site, and the page change into a world.
   Without this file the page is complete and still; see home.css. */
(function () {
'use strict';
const root = document.documentElement, $ = (s, el = document) => el.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);

/* ---------------------------------------------------------------- reading list */
const NAMES = { lotm: 'Lord of Mysteries', orv: 'Omniscient Reader’s Viewpoint', ri: 'Reverend Insanity' };
function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
function row(l) {
  const li = el('li', '', l.start ? 'row is-start' : 'row'), name = el('div'), info = el('div'), a = el('a', 'Go to ' + l.where);
  name.append(el('p', (l.start ? 'Start here. ' : '') + l.kind + ', ' + l.where, 'row__kind'), el('h4', l.label));
  for (const line of [l.covers, l.cost, l.note]) if (line) info.append(el('p', line));
  a.href = l.url;
  a.setAttribute('aria-label', 'Go to ' + l.where + ': ' + l.label + ', ' + NAMES[l.novel]);
  li.append(name, info, a);
  return li;
}
for (const l of window.READING_LINKS || []) {
  const list = $('.rows[data-novel="' + l.novel + '"]');
  if (list && /^https:\/\//.test(l.url)) list.append(row(l));
}

/* Where a novel's book goes: its start entry, read afresh each time. Nothing here if it is missing or not https. */
function startOf(k) { return (window.READING_LINKS || []).find(l => l.novel === k && l.start && /^https:\/\//.test(l.url)); }
const siteName = l => (/\bPress$/.test(l.where) ? 'at ' : 'on ') + l.where;

/* ---------------------------------------------------------------- books */
const acts = $('#acts'), pin = $('#pin');
const REST = { lotm: [33, -7], orv: [-31, -7], ri: [31, -8] };          // rotateY, rotateX in degrees
const DEPTH = { lotm: .168, orv: .067, ri: .28 };                      // thickness in book heights, as --d in books.css
const books = Object.keys(REST).map((k, i) => {
  const holder = $('.holder[data-novel="' + k + '"]');
  return { k, i, ry: REST[k][0], rx: REST[k][1], holder, shadow: holder.firstElementChild, book: holder.lastElementChild,
    front: $('.book__front', holder), slot: $('.slot[data-novel="' + k + '"]'), go: $('#' + k + ' .go'), start: $('#' + k + ' .start'), now: $('.book__now', holder),
    box: null, tiltX: 0, tiltY: 0, turn: tween(), lift: tween(), ajar: tween() };
});
let live = false, leaving = null, opening = null, raf = 0, drawnAt = -1;
let vw = 0, vh = 0, bh = 0, phone = false, stacked = false;
const lane = { x: 0, by: 0, from: 0, to: 1 };                          // Reverend Insanity's way to the shelf, see measure()
const numeral = $('#ri .folio');
const pointer = { x: 0, y: 0, act: -1 };

/* a small timed value: from, to, start, length */
function tween() { return { v: 0, a: 0, b: 0, t: 0, d: 1, on: false }; }
function tweenTo(w, to, ms) { if (w.b === to) return; w.a = w.v; w.b = to; w.t = performance.now(); w.d = ms; w.on = true; request(); }
function tweenStep(w, now) {
  if (!w.on) return false;
  const e = clamp((now - w.t) / w.d);
  w.v = mix(w.a, w.b, easeOut(e));
  w.on = e < 1;
  return true;
}

function measure() {
  if (!live) return;
  vw = pin.clientWidth; vh = pin.clientHeight; bh = books[0].book.offsetHeight; phone = matchMedia('(max-width:760px)').matches; stacked = matchMedia('(max-width:1000px)').matches;
  const top = acts.getBoundingClientRect().top;
  for (const b of books) {
    const r = b.slot.getBoundingClientRect();
    b.box = { x: r.left + r.width / 2, y: r.top - top - 3 * vh + r.height / 2, s: r.height / bh };
    /* how far into the last screen its place on the shelf is still below the edge. Perspective lifts the far side of a
       book seen by its spine, so it is that far top corner (a cover's width, .67 of the height, behind) that shows first */
    const far = 1 + .67 * r.height / 2200, eye = .42 * vh;
    b.enter = clamp((b.box.y - r.height / 2 + vh - eye - (vh - eye) * far - 20) / vh, .05, .6);
  }
  /* The lane between the shelf's heading (left) and the act's own words (right). Reverend Insanity must be in it
     before the heading reaches its foot, and may leave it once the words have passed above its head. */
  const head = $('.shelf__head').getBoundingClientRect(), text = $('#ri .act__text').getBoundingClientRect();
  const foot = vh * .53 + bh * .55, crown = vh * .53 - bh * .55;
  lane.x = (head.right + text.left) / 2;
  lane.by = clamp((head.top - top - 2 * vh - foot) / vh, .08, .4);
  lane.from = clamp((text.bottom - top - 2 * vh - crown) / vh, lane.by, .7);
  lane.to = Math.min(lane.from + .34, .97);
  drawnAt = -1;
}

/* p counts screens scrolled; t is the same, counted from this book's own act */
function place(now = performance.now()) {
  if (!live || leaving || !vh) return false;
  const p = clamp(scrollY / vh, 0, 3), g = clamp(p - 2), restX = vw * (phone ? .5 : .305), restY = vh * (phone ? .299 : .53);
  let busy = false, changed = p !== drawnAt;
  for (const b of books) {
    const follow = pointer.act === b.i && Math.abs(p - b.i) < .12;
    const wantY = follow ? (pointer.x - .5) * 8 : 0, wantX = follow ? (.5 - pointer.y) * 8 : 0;
    const gap = Math.abs(wantX - b.tiltX) + Math.abs(wantY - b.tiltY);
    if (gap > .02) { b.tiltX += (wantX - b.tiltX) * .1; b.tiltY += (wantY - b.tiltY) * .1; busy = changed = true; }
    else if (gap) { b.tiltX = wantX; b.tiltY = wantY; changed = true; }
    if (tweenStep(b.turn, now)) changed = true;
    if (tweenStep(b.lift, now)) changed = true;
    if (tweenStep(b.ajar, now)) changed = true;
    busy = busy || b.turn.on || b.lift.on || b.ajar.on;
  }
  if (opening) changed = busy = openingStep(now) || busy;
  if (!changed) return false;
  drawnAt = p;

  /* No book may cross words a reader is reading. So every book either moves with its own section, or stays in clear space. */
  for (const b of books) {
    const t = p - b.i, i = b.i;
    let x = restX, y = restY, ry = b.ry, rx = b.rx, s = 1, open = b.lift.v, dark = 1;
    const travels = i === 2 && !stacked;           // only this one is carried across to the shelf
    const shelved = !travels && g > b.enter, gone = i === 2 ? b.enter : .58;   // the others leave, out of sight, before they come up with the shelf
    if (t < 0) {                                   // rises with its own section, from 70 degrees further round
      const e = easeInOut(clamp((t + .75) / .75));
      y = restY - t * vh;
      ry = mix(b.ry + (b.ry > 0 ? 70 : -70), b.ry, e);
    } else if (travels) {                          // into the lane, wait for the words to pass, then to its place
      const a = easeInOut(clamp(g / lane.by)), e = easeInOut(clamp((g - lane.from) / (lane.to - lane.from)));
      x = mix(mix(restX, lane.x, a), b.box.x, e); y = mix(restY, b.box.y, e);
      ry = mix(mix(b.ry, 68, a), 90, easeInOut(clamp((g - lane.by) / (lane.to - lane.by))));
      s = mix(1, b.box.s, e); rx = mix(b.rx, 0, e); dark = mix(1, .4, g);
    } else if (shelved) {                          // stands on the shelf's line and comes up with it; where it has the row to itself it closes to its spine on the way
      const shut = easeInOut(clamp((g - .7) / .27));
      if (stacked) open = Math.max(open, 1 - shut);
      x = b.box.x; y = b.box.y + (1 - g) * vh; s = b.box.s; ry = 90; rx = 0; dark = .4;
    } else if (phone) {                            // scrolls away above its own words
      y = restY - t * vh;
      if (i === 2) y -= Math.max(0, restY + bh * .62 - gone * vh) * easeInOut(clamp(t / gone));   // ahead of its words, to be gone in time
      ry = mix(b.ry, 90, .2 * easeInOut(clamp(t / .5)));
    } else {                                       // turns to its spine and leaves at the left
      ry = mix(b.ry, 90, easeOut(clamp(t / (gone * .78))));
      x = mix(restX, -bh * .6, easeInOut(clamp(t / gone)));
      if (i === 2) y = restY - t * vh;             // the shelf's heading is right below: keep ahead of it
    }
    if (phone && t > -1 && !shelved) y -= .02 * vh * clamp(Math.abs(t) / .3);   // a turned book leans lower: keep it off its heading
    ry += b.tiltY - Math.sign(b.ry) * 8 * b.turn.v * clamp(1 - Math.abs(t) * 2) - 16 * open;
    rx += b.tiltX;
    if (open) x += .33 * bh * s * Math.cos(ry * Math.PI / 180) * open;   // the spine stays on its slot, the cover opens to the right
    const pose = { x, y, s, rx, ry, z: 40 * b.lift.v - bh * .33 * Math.max(0, Math.sin(ry * Math.PI / 180)), dark, depth: DEPTH[b.k],
      open: 0 };
    const ajar = b.ajar.v * clamp(1.5 - Math.abs(t) * 10);
    pose.open = -9 * ajar;                                // a book showing its spine also turns to face the reader, or the gap would not show
    if (ry > 0) pose.ry = mix(ry, -12, ajar);
    if (opening && opening.b === b) openPose(pose, opening.at);
    draw(b, pose);
    b.holder.style.visibility = !(opening && opening.b === b) && (x < -bh * .55 || y > vh + bh * .7 * Math.max(1, s) || y < -bh * .7) ? 'hidden' : 'visible';
    b.book.classList.toggle('is-resting', p < 2.1 && Math.abs(t) < .12);
  }
  numeral.style.opacity = stacked ? '' : clamp(1 - g * 12).toFixed(2);   // the folio lies in the travelling book's path
  return busy;
}

function draw(b, o) {
  const st = b.book.style, wide = clamp(-o.open / 150);
  b.holder.style.transform = `translate3d(${o.x.toFixed(2)}px,${o.y.toFixed(2)}px,0) scale(${o.s.toFixed(4)})`;
  st.transform = `translateZ(${o.z.toFixed(2)}px) rotateX(${o.rx.toFixed(2)}deg) rotateY(${o.ry.toFixed(2)}deg)`;
  st.setProperty('--open', o.open.toFixed(2) + 'deg');
  shade(st, o.ry, o.open);
  b.shadow.style.transform = `translateX(${(bh * (.05 - .3 * wide)).toFixed(1)}px) scaleX(${(mix(.55, 1, Math.abs(Math.cos(o.ry * Math.PI / 180))) + .75 * wide).toFixed(3)})`;
  b.shadow.style.opacity = o.dark.toFixed(3);
}
/* one lamp, upper left and in front: each face darkens as it turns away. The cover turns by ry and open together */
function shade(st, ry, open) {
  const cos = d => Math.cos((ry + open + d) * Math.PI / 180), sin = Math.abs(Math.sin(ry * Math.PI / 180));
  st.setProperty('--shade-front', clamp(.36 - .34 * cos(14), 0, .6).toFixed(3));
  st.setProperty('--shade-spine', clamp(.42 - .40 * sin, 0, .6).toFixed(3));
  st.setProperty('--shade-fore', clamp(.36 - .30 * sin, 0, .6).toFixed(3));
  st.setProperty('--foil', (.82 + .18 * cos(-20)).toFixed(3));
  st.setProperty('--gloss', ((ry + open) * -.6).toFixed(1) + '%');
  st.setProperty('--shade-inside', clamp(1.05 + .75 * cos(0), .3, 1).toFixed(3));                       // darkest edge-on
  st.setProperty('--cast', (.12 + .6 * Math.pow(1 - clamp(-open / 120), 1.5)).toFixed(3));              // the cover's shadow draws back over the page
}

/* ---------------------------------------------------------------- opening a book
   opening.at runs from 0 to OPEN.all in milliseconds, and backwards when the reader cancels. The pose is a blend
   between wherever the scroll has put the book and one facing the reader, so it can start, and return, from anywhere. */
const OPEN = { turn: 560, from: 420, to: 1200, all: 1320 };
function openingStep(now) {
  const o = opening, dt = Math.min(50, now - o.last);
  o.last = now;
  o.at = clamp(o.at + (o.back ? -1.5 : 1) * dt, 0, OPEN.all);
  if (o.back && !o.at) { endOpening(); return true; }
  if (!o.back && o.at === OPEN.all) {
    if (!o.gone) { o.gone = true; location.href = o.url; }
    return false;                                  // stay open until the next page takes over
  }
  return true;
}
function openPose(o, at) {
  const k = easeInOut(clamp(at / OPEN.turn)), e = clamp((at - OPEN.from) / (OPEN.to - OPEN.from)), swing = e * e * (3 - 2 * e);
  const t = facing(o);
  for (const key of ['x', 'y', 's', 'rx', 'ry', 'z', 'dark']) o[key] = mix(o[key], t[key], k);
  const r = o.ry * Math.PI / 180, half = bh * o.s * 1.12 * (.33 * Math.abs(Math.cos(r)) + o.depth / 2 * Math.abs(Math.sin(r)));
  o.x = mix(o.x, clamp(o.x, 12 + half, vw - 12 - half), Math.min(1, k * 8));   // and stays on the screen while it turns
  o.open = mix(o.open, -150, swing);
}
/* Facing the reader, a little nearer, and placed so that the whole swing of the cover stays on the screen.
   Lengths are in book heights; near(z) is how much the perspective enlarges something z closer. */
function facing(from) {
  const near = z => 2200 / (2200 - z * bh), left = near(.46), right = near(.18), swung = near(.86);
  const spread = .98 * left + .37 * right, H = innerHeight, top = pin.getBoundingClientRect().top, eye = vh * .42;
  const s = Math.min(Math.max(1.06, from.s * 1.04), (vw - 24) / (spread * bh), (H - 24) / (1.1 * swung * bh));
  const B = bh * s, mid = vw / 2;
  const x = clamp(from.x, mid + (12 - mid) / left + .98 * B, mid + (vw - 12 - mid) / right - .37 * B);
  const y = clamp(from.y, eye + (12 - top - eye) / swung + .52 * B, eye + (H - 12 - top - eye) / swung - .58 * B);
  return { x, y, s, rx: -4, ry: -8, z: .05 * bh, dark: 1 };
}
function endOpening() {
  if (!opening) return;
  opening.b.holder.classList.remove('is-opened');
  root.classList.remove('is-opening');
  $('#opening').textContent = '';
  opening = null;
  drawnAt = -1;
}
/* every book shut and at rest, at once */
function shut() {
  endOpening();
  for (const b of books) for (const w of [b.turn, b.lift, b.ajar]) Object.assign(w, tween());
}

function request() { if (live && !raf) raf = requestAnimationFrame(frame); }
function frame(now) { raf = 0; if (place(now)) request(); }

/* ---------------------------------------------------------------- live or still */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/* A phone too short to show a book above its words keeps the still layout, where each act grows to fit. */
function roomy() {
  const probe = el('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;height:100svh;width:1px;top:0';
  document.body.append(probe);
  const h = probe.offsetHeight;
  probe.remove();
  if (innerWidth <= 360) return false;
  if (innerWidth > 760) return true;
  return h > 700 && books.every(b => $('#' + b.k + ' .act__text').offsetHeight + 40 <= h * .503);
}
function setMode() {
  const want = !calm.matches && roomy();
  if (want !== live) {
    live = want;
    if (!live) shut();
    root.classList.toggle('is-live', live);
    if (!live) numeral.removeAttribute('style');
    if (!live) for (const b of books) for (const e of [b.holder, b.book, b.shadow]) e.removeAttribute('style');
  }
  measure();
  place();
}
let width = innerWidth;
addEventListener('scroll', request, { passive: true });
addEventListener('resize', () => {
  if (innerWidth !== width) { width = innerWidth; setMode(); }
  else { measure(); request(); }
});
calm.addEventListener('change', setMode);
setMode();
document.fonts.ready.then(setMode);

/* ---------------------------------------------------------------- pointer, hover and focus */
if (matchMedia('(hover:hover)').matches) {
  acts.addEventListener('pointermove', e => {
    if (!live || e.pointerType === 'touch') return;
    pointer.act = Math.floor((scrollY + e.clientY) / vh);
    pointer.x = e.clientX / vw; pointer.y = clamp((scrollY + e.clientY) / vh - pointer.act);
    request();
  }, { passive: true });
  acts.addEventListener('pointerleave', () => { pointer.act = -1; request(); });
}
/* on while hovered or focused by keyboard */
function hold(target, w, msIn, msOut) {
  let over = false, focus = false;
  const set = () => tweenTo(w, over || focus ? 1 : 0, over || focus ? msIn : msOut);
  let box = null;                                  // where a book was before it moved: an edge that turns away from the pointer must not count as leaving
  const inside = e => box && e.clientX > box.left && e.clientX < box.right && e.clientY > box.top && e.clientY < box.bottom;
  const away = e => { if (inside(e)) return; removeEventListener('pointermove', away); if (!target.matches(':hover')) { over = false; box = null; set(); } };
  target.addEventListener('pointerenter', e => {
    over = e.pointerType !== 'touch';
    if (target.matches('.book') && !box) box = target.querySelector('.book__front').getBoundingClientRect();
    set();
  });
  target.addEventListener('pointerleave', e => {
    if (inside(e)) addEventListener('pointermove', away); else { over = false; box = null; set(); }
  });
  target.addEventListener('focus', () => { focus = target.matches(':focus-visible'); set(); });
  target.addEventListener('blur', () => { focus = false; set(); });
}

/* ---------------------------------------------------------------- into a world, and back */
for (const b of books) {
  hold(b.go, b.turn, 220, 220);
  hold(b.slot, b.lift, 260, 160);
  hold(b.book, b.ajar, 220, 160);
  hold(b.start, b.ajar, 220, 160);
  for (const [a, at] of [[b.go, b.i], [b.start, b.i], [b.slot, 3]]) a.addEventListener('focus', () => {      // tabbing lands on a resting book, not mid-turn
    if (live && a.matches(':focus-visible')) requestAnimationFrame(() => scrollTo(0, at * vh));
  });
  b.go.addEventListener('click', e => leave(e, b, b.go.href));
  for (const a of [b.book, b.slot, b.start]) a.addEventListener('click', e => openBook(e, b));
  const l = startOf(b.k);                          // so that a new tab, or the still page, goes to the same place
  if (l) {
    b.book.href = b.slot.href = b.start.href = l.url;
    b.start.textContent = 'Start reading ' + siteName(l);
    b.start.setAttribute('aria-label', 'Start reading ' + siteName(l) + ': ' + NAMES[b.k]);
    b.slot.setAttribute('aria-label', 'Start reading ' + NAMES[b.k] + ' ' + siteName(l));
  }
}
const plain = e => !(e.defaultPrevented || e.button || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey);
function openBook(e, b) {
  if (!live || !plain(e)) return;
  const l = startOf(b.k);
  if (!l) return;                                  // no usable entry: an ordinary link
  e.preventDefault();
  if (leaving || opening) return;
  b.now.textContent = $('#opening').textContent = 'Now opening ' + l.where;
  opening = { b, url: l.url, at: 0, last: performance.now(), back: false, gone: false };
  b.holder.classList.add('is-opened');
  root.classList.add('is-opening');
  request();
}
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !opening || opening.back) return;
  if (opening.gone) stop();                        // the next page was already on its way
  opening.back = true; opening.gone = false; opening.last = performance.now();
  request();
});
function leave(e, b, href) {
  if (!live || !plain(e)) return;
  e.preventDefault();
  if (leaving || opening) return;
  leaving = b;
  b.book.classList.add('is-leaving');
  b.book.style.transform = 'translateZ(0px) rotateX(0deg) rotateY(0deg)';
  b.book.style.setProperty('--open', '0deg');
  shade(b.book.style, 0, 0);
  setTimeout(() => {
    if (leaving !== b) return;
    b.front.style.viewTransitionName = 'cover-' + b.k;
    location.href = href;
  }, 350);
}
function clearNames() { for (const b of books) b.front.style.viewTransitionName = ''; }

addEventListener('pagereveal', e => {
  if (!e.viewTransition || !live) return;
  const from = (window.navigation && navigation.activation && navigation.activation.from && navigation.activation.from.url) || '';
  const b = books.find(b => from.includes('/' + b.k + '/'));
  if (!b) return;
  drawnAt = -1; place();
  const r = b.front.getBoundingClientRect();        // only a book that is on screen can receive the picture
  if (b.holder.style.visibility === 'hidden' || r.bottom < 0 || r.top > innerHeight) return;
  b.front.style.viewTransitionName = 'cover-' + b.k;
  e.viewTransition.finished.then(clearNames, clearNames);
});
addEventListener('pagehide', () => { if (opening) { shut(); place(); } });   // keep no open book in the page cache
addEventListener('pageshow', e => {
  if (e.persisted) {                                // back from the browser's page cache, as we left it
    clearNames();
    if (leaving) leaving.book.classList.remove('is-leaving');
    leaving = null;
    shut();
  }
  drawnAt = -1;
  measure(); place();
});
})();
