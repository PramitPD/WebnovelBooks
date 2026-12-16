/* Lord of Mysteries: the lamp. Fog (WebGL, no image files) and the gold engraving (a CSS mask)
   follow one lamp position, so they always move together. If anything here cannot run, the page
   stays the finished still from style.css. */
(function () {
'use strict';
const FRAGMENT = `
precision highp float;uniform vec2 uRes;uniform float uTime;uniform vec2 uLamp;uniform float uRad;uniform float uFlick;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}
void main(){vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);vec2 p=px/uRes.y*vec2(1.9,3.1);float t=uTime*.028;
 vec2 w=vec2(fbm(p+vec2(t,0.)),fbm(p+vec2(3.7,-t*.7)));float f=fbm(p*.9+w*1.5+vec2(t*1.6,0.));
 float d=smoothstep(.24,.72,f)*.66+.32;
 float y=px.y/uRes.y;d*=mix(.35,1.,smoothstep(.10,.30,y))*mix(1.,.55,smoothstep(.80,1.,y));
 float r=length(px-uLamp)/uRad;r+=(w.x-.5)*.55;float hole=smoothstep(.30,1.05,r);d*=mix(.04,1.,hole);
 vec3 fog=mix(vec3(.44,.50,.46),vec3(.56,.60,.53),f);float glow=exp(-r*r*2.2)*uFlick;fog=mix(fog,vec3(.94,.66,.30),clamp(glow*1.1,0.,.8));
 float a=clamp(d,0.,.94)+glow*.13;gl_FragColor=vec4(fog*a,a);}
`;
const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

const root = document.documentElement, $ = id => document.getElementById(id);
const hero = $('hero'), scene = $('scene'), canvas = $('fog'), toggle = $('toggle'), hint = $('hint');
const HOME = [.22, .59];                 // the painted street lamp, as a share of the scene
const SCALE = .5;                        // canvas pixels per CSS pixel
const FRAME = 1000 / 30;                 // 30 frames a second is plenty for fog
const WAIT = 4000;                       // the lamp goes home after this long without movement

let gl = null, uni = null, live = false, dead = false, stopped = false, onScreen = true;
let raf = 0, last = 0, time = 20, flick = 1, radius = 340, grow = 1, growStart = -1;
let W = 0, H = 0, box = null;            // size of the art, and where the scene sits inside it
const lamp = { x: 0, y: 0 }, aim = { x: 0, y: 0, until: 0 };
let dirty = true;

/* cubic-bezier(.2,.8,.2,1), the site's --ease-out */
function easeOut(x) {
  let lo = 0, hi = 1, t = x;
  for (let i = 0; i < 16; i++) { t = (lo + hi) / 2; (.6 * t * (1 - t) * (1 - t) + .6 * t * t * (1 - t) + t * t * t < x) ? lo = t : hi = t; }
  return 2.4 * t * (1 - t) * (1 - t) + 3 * t * t * (1 - t) + t * t * t;
}

function build() {
  gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return false;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'a');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  uni = {};
  for (const name of ['uRes', 'uTime', 'uLamp', 'uRad', 'uFlick']) uni[name] = gl.getUniformLocation(program, name);
  return true;
}

function measure() {
  const a = canvas.parentNode.getBoundingClientRect(), s = scene.getBoundingClientRect();
  const wasHome = !box || aim.until === 0;
  W = a.width; H = a.height;
  box = { x: s.left - a.left, y: s.top - a.top, w: s.width, h: s.height };
  radius = matchMedia('(max-width:760px)').matches ? 210 : 340;
  const w = Math.max(1, Math.round(W * SCALE)), h = Math.max(1, Math.round(H * SCALE));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  if (wasHome) { lamp.x = homeX(); lamp.y = homeY(); }
  dirty = true;
}
const homeX = () => box.x + box.w * HOME[0], homeY = () => box.y + box.h * HOME[1];

function draw() {
  const r = Math.max(1, radius * grow);
  hero.style.setProperty('--lx', ((lamp.x - box.x) / box.w * 100).toFixed(3));
  hero.style.setProperty('--ly', ((lamp.y - box.y) / box.h * 100).toFixed(3));
  hero.style.setProperty('--lr', r.toFixed(1));
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform2f(uni.uRes, canvas.width, canvas.height);
  gl.uniform1f(uni.uTime, time);
  gl.uniform2f(uni.uLamp, lamp.x * SCALE, lamp.y * SCALE);
  gl.uniform1f(uni.uRad, r * SCALE);
  gl.uniform1f(uni.uFlick, flick);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  dirty = false;
}

/* moves the lamp; returns true while it still has somewhere to go */
function step(now, dt) {
  if (aim.until && now > aim.until) aim.until = 0;
  const led = aim.until > 0, tx = led ? aim.x : homeX(), ty = led ? aim.y : homeY();
  const k = 1 - Math.exp(-dt * (led ? 5 : 1.2)), dx = tx - lamp.x, dy = ty - lamp.y;
  if (Math.abs(dx) + Math.abs(dy) > .3) { lamp.x += dx * k; lamp.y += dy * k; dirty = true; }
  else if (dx || dy) { lamp.x = tx; lamp.y = ty; dirty = true; }
  if (grow < 1 || growStart >= 0) {
    if (growStart < 0) growStart = now;
    const e = Math.min(1, (now - growStart) / 1400);
    grow = easeOut(e); if (e === 1) { grow = 1; growStart = -1; }
    dirty = true;
  }
  return led || dirty;
}

function frame(now) {
  raf = 0;
  if (!running()) return;
  if (now - last >= FRAME - 4) {
    const dt = Math.min(.1, (now - last) / 1000);
    last = now;
    const moving = step(now, dt);
    if (!stopped) {
      time += dt;
      flick = .92 + .05 * Math.sin(time * 7.1) + .03 * Math.sin(time * 12.7);
      dirty = true;
    }
    if (dirty) draw();
    if (stopped && !moving) return;      // nothing left to change: wait for the pointer
    if (!stopped && slow(now)) { still(); dead = true; return; }
  }
  raf = requestAnimationFrame(frame);
}
const running = () => live && onScreen && !document.hidden;
function wake() {
  if (!running() || raf) return;
  last = performance.now() - FRAME; mark = 0; weak = 0;
  raf = requestAnimationFrame(frame);
}

/* Below 24 frames a second for two seconds in a row: give up and show the still. */
let mark = 0, count = 0, weak = 0;
function slow(now) {
  if (!mark) { mark = now; count = 0; return false; }
  count++;
  if (now - mark < 1000) return false;
  weak = count / ((now - mark) / 1000) < 24 ? weak + 1 : 0;
  mark = now; count = 0;
  return weak >= 2;
}

/* ---------------------------------------------------------------- live or still */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function start() {
  if (live || dead || calm.matches) return;
  if (!gl && !build()) { dead = true; return; }
  let seen = true;
  try { seen = sessionStorage.getItem('lotm-lamp') === '1'; sessionStorage.setItem('lotm-lamp', '1'); } catch (e) {}
  grow = seen ? 1 : 0; growStart = -1; aim.until = 0;
  live = true;
  root.classList.add('is-live');
  measure(); draw();
  if (matchMedia('(pointer:coarse)').matches) hint.textContent = ' Tap the street to move the lamp.';
  hint.hidden = toggle.hidden = false;
  wake();
}
function still() {
  live = false;
  cancelAnimationFrame(raf); raf = 0;
  root.classList.remove('is-live');
  for (const v of ['--lx', '--ly', '--lr']) hero.style.removeProperty(v);
  hint.hidden = toggle.hidden = true;
}

/* ---------------------------------------------------------------- who moves the lamp */
function lead(e) {
  const a = canvas.parentNode.getBoundingClientRect();
  aim.x = e.clientX - a.left; aim.y = e.clientY - a.top;
  aim.until = performance.now() + WAIT;
  wake();
}
hero.addEventListener('pointermove', e => { if (live) lead(e); }, { passive: true });
hero.addEventListener('pointerdown', e => { if (live && !(e.pointerType === 'touch' && e.target.closest('a,button'))) lead(e); }, { passive: true });
hero.addEventListener('pointerleave', e => { if (live && e.pointerType !== 'touch') { aim.until = 0; wake(); } });

toggle.addEventListener('click', () => {
  stopped = !stopped;
  toggle.textContent = stopped ? 'Start the fog' : 'Stop the fog';
  wake();
});
addEventListener('resize', () => { if (live) { measure(); draw(); wake(); } });
document.addEventListener('visibilitychange', wake);
addEventListener('pageshow', wake);
new IntersectionObserver(es => { onScreen = es[es.length - 1].isIntersecting; wake(); }).observe(canvas.parentNode);
canvas.addEventListener('webglcontextlost', () => { still(); dead = true; });
calm.addEventListener('change', () => calm.matches ? still() : start());
start();
})();
