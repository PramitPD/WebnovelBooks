/* RI signature effect: the ink. uT 0 is the character for Gu, 1 is the cicada; the shader draws every state between. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const root = document.documentElement, hero = $('.hero'), ink = $('.ink'), canvas = $('.ink__live');
  const button = $('.turn'), status = $('.story [role=status]');
  const still = matchMedia('(prefers-reduced-motion:reduce)');

  const FRAGMENT = `
precision highp float;varying vec2 v;uniform sampler2D uMap;uniform float uT,uTime;uniform vec2 uPtr;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float tile(float k,vec2 p){p=clamp(p,.004,.996);return texture2D(uMap,vec2((p.x+k)/3.,p.y)).r;}
float soft(float k,vec2 p,float r){float s=0.;for(int i=0;i<8;i++){float a=float(i)*.7854;s+=tile(k,p+r*vec2(cos(a),sin(a)));}return s/8.;}
void main(){vec2 p=v;float g=n(p*34.)*.62+n(p*73.)*.24+n(p*151.)*.14;float near=1.-smoothstep(.0,.20,distance(p,uPtr));
 vec2 j=(vec2(n(p*26.+3.),n(p*26.+9.))-.5)*(.006+.016*near);
 float T=uT*1.22,arr=tile(1.,p)+(g-.5)*.16,wet=smoothstep(arr,arr+.10,T);
 float cic=max(tile(0.,p),tile(0.,p+j));float halo=soft(0.,p,.010+.012*near);
 float front=wet*(1.-smoothstep(arr+.10,arr+.34,T));
 float A=cic*wet+halo*wet*(.10+.34*near)+front*halo*.55;
 float gd=1.-distance(p,vec2(.5,.36))*1.25+(g-.5)*.22,keep=1.-smoothstep(gd-.16,gd+.04,uT*1.45);
 float bleed=smoothstep(.0,.35,uT)*(1.-smoothstep(.35,.75,uT));
 float gl=max(tile(2.,p),soft(2.,p,.006+.013*bleed)*bleed)*keep;
 A=clamp(max(A,gl),0.,1.);vec3 ink=vec3(.075,.102,.086);gl_FragColor=vec4(ink*A,A);}
`;
  const VERTEX = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';

  const bezier = (x1, y1, x2, y2) => x => {
    const at = (u, a, b) => 3 * u * (1 - u) * (1 - u) * a + 3 * u * u * (1 - u) * b + u * u * u;
    let lo = 0, hi = 1, u = x;
    for (let i = 0; i < 18; i++) { u = (lo + hi) / 2; if (at(u, x1, x2) < x) lo = u; else hi = u; }
    return x <= 0 ? 0 : x >= 1 ? 1 : at(u, y1, y2);
  };
  const FORWARD = { ms: 2600, ease: bezier(.45, 0, .2, 1) }, BACK = { ms: 1500, ease: bezier(.6, 0, .8, .4) };

  /* ---------- the button: its label says what it will do ---------- */
  let goal = 1;                       // where the ink is, or is going
  const say = () => { status.textContent = goal ? 'The ink is now a cicada.' : 'The ink is now the character for Gu.'; };
  button.addEventListener('click', () => {
    goal = 1 - goal;
    button.textContent = goal ? 'Turn back time' : 'Let time run';
    status.textContent = '';
    if (gl) run(goal ? FORWARD : BACK, say);
    else { ink.classList.toggle('is-glyph', !goal); say(); }
  });
  button.hidden = false;

  /* ---------- two stills: reduced motion, no WebGL, or WebGL lost ---------- */
  function useStills() {
    gl = null; cancelAnimationFrame(raf); raf = 0; move = null;
    if (!$('.ink__glyph')) {
      const img = new Image(900, 900);
      img.className = 'ink__glyph'; img.alt = ''; img.src = '../shared/img/ri-glyph.webp';
      canvas.before(img);
    }
    ink.classList.toggle('is-glyph', !goal);
    ink.classList.remove('is-drawn', 'is-waiting');
  }

  /* ---------- WebGL ---------- */
  let gl = null, uT, uPtr, ready = false;
  function build(map) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT.trim()]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, map);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    uT = gl.getUniformLocation(program, 'uT'); uPtr = gl.getUniformLocation(program, 'uPtr');
    return true;
  }

  let T = 1, at = null, target = null, leaving = false;
  function draw() {
    const side = Math.min(1100, Math.round(canvas.clientWidth * (devicePixelRatio || 1)));
    if (canvas.width !== side) { canvas.width = canvas.height = side; gl.viewport(0, 0, side, side); }
    gl.uniform1f(uT, T);
    gl.uniform2f(uPtr, at ? at.x : -9, at ? at.y : -9);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!ink.classList.contains('is-drawn')) { ink.classList.add('is-drawn'); ink.classList.remove('is-waiting'); }
  }

  /* One loop, which ends as soon as the ink and the pointer have both come to rest. */
  let raf = 0, last = 0, move = null;
  const wake = () => { if (ready && gl && !raf) { last = 0; raf = requestAnimationFrame(frame); } };
  function run({ ms, ease }, done) {
    // From wherever the ink is now. A shorter way takes less time, but never less than a third.
    const way = Math.abs(goal - T);
    // Measured: nothing visible changes below uT .10 or above .86. Those stretches are crossed in 120ms, so a click answers at once.
    const near = Math.min(.86, Math.max(.1, T)), lead = near === T || !way ? 0 : 120;
    move = { from: T, near, lead, to: goal, ms: way && ms * Math.max(.33, way) - lead, ease, done, t: 0 };
    wake();
  }
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(now - last, 64) : 16.67;
    last = now;
    if (move) {
      const m = move;
      m.t += dt;
      const k = m.ms ? Math.min(1, (m.t - m.lead) / m.ms) : 1;
      T = k < 0 ? m.from + (m.near - m.from) * m.t / m.lead : m.near + (m.to - m.near) * m.ease(k);
      if (k === 1) { T = m.to; move = null; if (m.done) m.done(); }
    }
    let easing = false;
    if (at) {
      const k = 1 - .88 ** (dt / 16.67);
      at.x += (target.x - at.x) * k; at.y += (target.y - at.y) * k;
      easing = Math.hypot(target.x - at.x, target.y - at.y) > .0015;
      if (!easing) { if (leaving) at = null; else at = { ...target }; }
    }
    draw();
    if (move || easing) raf = requestAnimationFrame(frame);
  }

  /* The wetness arrives from, and leaves to, a point outside its own radius, so it never pops. */
  const outside = p => { const x = p.x - .5, y = p.y - .5, d = Math.hypot(x, y) || 1; return { x: p.x + .3 * (x || .01) / d, y: p.y + .3 * y / d }; };
  hero.addEventListener('pointermove', e => {
    if (!gl || e.pointerType === 'touch') return;
    const r = ink.getBoundingClientRect(), p = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    const close = p.x > -.25 && p.y > -.25 && p.x < 1.25 && p.y < 1.25;
    if (!close) { leave(); return; }
    target = p; leaving = false;
    if (!at) at = outside(p);
    wake();
  });
  function leave() { if (at && !leaving) { leaving = true; target = outside(at); wake(); } }
  hero.addEventListener('pointerleave', leave);
  addEventListener('resize', wake);

  canvas.addEventListener('webglcontextlost', () => { if (gl) { const live = move; useStills(); if (live && live.done) say(); } });

  /* ---------- start ---------- */
  function setLive() {
    root.classList.toggle('is-live', !still.matches);
    if (still.matches) { useStills(); return; }
    if (ready) return;                // motion came back on after a still start: the stills keep working until the next load
    gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true });
    if (!gl) { useStills(); return; }

    let seen = true;
    try { seen = sessionStorage.getItem('ri-seen') === '1'; sessionStorage.setItem('ri-seen', '1'); } catch { seen = false; }
    T = seen ? goal : 0;
    if (!seen) ink.classList.add('is-waiting');

    // The map is a data URI in a script of its own, because WebGL refuses image files on file://.
    const script = document.createElement('script');
    script.src = '../shared/img/ri-inkmap.js';
    script.onerror = useStills;
    script.onload = () => {
      const map = new Image();
      map.onerror = useStills;
      map.onload = () => {
        if (!gl) return;
        if (!build(map)) { useStills(); return; }
        ready = true; draw();
        if (move) wake();             // the button was pressed while the map was loading
        else if (!seen) setTimeout(() => { if (gl && goal === 1 && !move) run(FORWARD); }, 700);
      };
      map.src = window.RI_INKMAP;
    };
    document.head.append(script);
  }
  still.addEventListener('change', setLive);
  setLive();
})();
