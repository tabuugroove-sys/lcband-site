/* The smoke at his feet on the page backdrop drifts slowly from right to left. He, the stool and the dark above never move.
   site.js loads this after the page itself, when the first see-through section comes near; without it the backdrop is the still picture.
   Mouse: the graphics chip draws the smoke on one small canvas, about 30 frames a second.
   Touch: three ready pictures of the same smoke that the compositor moves by itself, no script per frame.
   It rests while the tab is hidden or the backdrop is covered, and fades back to the still picture for good
   when the machine cannot keep pace, with reduced motion, without a real graphics chip or after any failure. */
const DIR = '/aleksey-osichev-live/media/';
const W = 828, H = 552, TOP = 330;                      // size of the photo; there is no smoke above this row
const LIFE = 8, SPEED = 16, WAVES = 8;                  // seconds a layer lives, photo px per second, eddies
const still = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(hover:none),(pointer:coarse)').matches;
const phone = matchMedia('(max-width:640px)');

const load = async name => { const i = new Image(); i.src = DIR + name; await i.decode(); return i; };

/* Where the photo lies on the screen, read from the stylesheet: s = scale, x and y = the photo's corner */
const backdrop = () => {
  const css = getComputedStyle(document.body, '::before'), last = v => v.split(',').pop().trim().split(' ').map(parseFloat);
  const s = last(css.backgroundSize)[1] / H, [x, y] = last(css.backgroundPosition);
  return { s, x: x + (phone.matches ? 0 : 170 * s), y };   // the wide picture continues the photo by 170 px on the left
};

/* Puts el behind the page; run(true / false) starts and stops the motion */
const show = (el, place, run) => {
  let width = innerWidth;
  const open = new Set(), seen = new IntersectionObserver(es => { for (const e of es) open[e.isIntersecting ? 'add' : 'delete'](e.target); run(open.size > 0); });
  const fit = () => { if (touch && innerWidth === width) return; width = innerWidth; place(); };      // a phone's browser bar changes only the height
  const stop = () => { run(false); seen.disconnect(); removeEventListener('resize', fit); el.classList.remove('on'); setTimeout(() => el.remove(), 1700); };
  still.addEventListener('change', stop); el.addEventListener('webglcontextlost', stop); addEventListener('resize', fit);
  el.id = 'smoke'; el.setAttribute('aria-hidden', 'true');
  document.body.prepend(el); place();
  document.querySelectorAll('.films,.equipment,.gallery,.repertoire,.price,.artist-picks,footer').forEach(e => seen.observe(e));
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
  return stop;
};

/* The lamp stands still. The left end of its pool is a parabola, on the right it is weaker, and his leg throws a shadow. */
const LIGHT = `const vec2 N=vec2(${W}.,${H}.);
float light(vec2 p){float d=p.y-480.,g=(p.y-486.)/20.;vec2 q=(p-vec2(328.,452.))/vec2(25.,14.);
return (.05+.13*exp(-g*g)*smoothstep(0.,110.,p.x)+.95*smoothstep(-42.,52.,p.x-121.-46.*(1.-exp(-d*d/2090.))))*mix(1.,.745,smoothstep(520.,700.,p.x))*(1.-.15*exp(-dot(q,q)));}`;
const FLAT = 'attribute vec2 a;void main(){gl_Position=vec4(a*2.-1.,0.,1.);}';
/* Drawn once. The smoke without the light and without the man: r = optical depth, g = the still smoke, b = shade inside the dense bank, a = blurred */
const PLATE = `uniform sampler2D uPhoto,uCut;${LIGHT}
float raw(vec2 p){p.y=min(p.y,${H - 1}.);return mix(texture2D(uPhoto,p/N).g,texture2D(uCut,p/N).g,smoothstep(130.,142.,p.x)*(1.-smoothstep(418.,430.,p.x)));}
float blur(vec2 p,float r){float s=0.,n=0.;for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++){vec2 d=vec2(float(i),float(j));float w=exp(-dot(d,d)*.28);s+=w*raw(p+d*r);n+=w;}return s/n;}
void main(){vec2 p=gl_FragCoord.xy+vec2(0.,${TOP}.);
float l=light(p),c=min(blur(p,.35)/l,1.),k=min(blur(p,6.)/l,1.),dense=max(smoothstep(.5,.92,k),smoothstep(456.,486.,p.y));
vec2 u=vec2(270.+abs(p.x-520.),498.+max(0.,p.y-405.)*.42);
float shade=c+.35*(c-k)+.35*(blur(u,2.)-blur(u,14.))*smoothstep(.86,.98,k)*(1.-smoothstep(470.,500.,p.y));
gl_FragColor=vec4(sqrt(mix(-log(1.-.99*c),5.5,dense)/8.),raw(p),clamp(mix(1.,shade,dense),0.,1.),k);}`;
/* Drawn once. A tile of round puffs with creases between them */
const PUFF = `vec2 rnd(vec2 i,float n,float k){i=mod(i,n);vec3 q=fract(vec3(i.xyx+k*17.)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float bumps(vec2 u,float n,float k){vec2 c=floor(u*n),f=fract(u*n);float b=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(float(i),float(j)),d=o+rnd(c+o,n,k)-f;b=max(b,1.-dot(d,d));}return b;}
void main(){vec2 u=gl_FragCoord.xy/128.;gl_FragColor=vec4(bumps(u,8.,1.)*.62+bumps(u,17.,2.)*.38,bumps(u,8.,3.)*.62+bumps(u,17.,4.)*.38,0.,1.);}`;
/* Every grid point is followed back in time through the air: a steady flow to the left, slower on top, plus eddies.
   Three layers of the photo's smoke, each at another age, fade into one another. Past the photo's edges its smoke goes on mirrored. */
const VERT = `attribute vec2 a;uniform vec4 uC,uM[${WAVES}],uL[3];uniform float uB[${WAVES}];varying vec2 p,s0,s1,s2;
vec2 vel(vec2 p,float s){vec2 v=vec2(0.);for(int j=0;j<${WAVES};j++){vec4 m=uM[j];v+=vec2(-m.y,m.x)*uB[j]*cos(dot(m.xy,p)+m.z-m.w*s);}
float e=(p.y-415.)/42.;return v*vec2(1.,.55)*(.5+.5*exp(-e*e))-vec2(${SPEED}.*(.78+.22*smoothstep(384.,446.,p.y)),0.);}
vec2 src(vec4 l){vec2 q=p;float h=l.x/7.,s=0.;for(int i=0;i<7;i++){vec2 k=q-.5*h*vel(q,s);q-=h*vel(k,s+.5*h);s+=h;}
q.x=l.z+l.w*(q.x-${SPEED * LIFE / 2}.);return vec2(q.x,(q.y-${TOP}.)/${H - TOP}.);}
void main(){p=uC.xy+a*uC.zw;s0=src(uL[0]);s1=src(uL[1]);s2=src(uL[2]);gl_Position=vec4(a.x*2.-1.,1.-a.y*2.,0.,1.);}`;
const FRAG = `uniform sampler2D uPhoto,uCut,uPlate,uPuff;uniform float uP;uniform vec4 uL[3],uD;varying vec2 p,s0,s1,s2;${LIGHT}
vec2 C(vec2 s){s.x=(826.-abs(mod(s.x-150.,1352.)-676.))/${W}.;vec2 v=texture2D(uPlate,vec2(s.x,1.-abs(1.-s.y))).rb;return s.y<0.?vec2(0.,1.):vec2(v.x*v.x*8.,v.y);}
float near(vec2 c,float r){vec2 d=(p-c)/r;return exp(-dot(d,d));}
float him(float x,float y){return texture2D(uCut,(p+vec2(x,y)*uP)/N).a;}
void main(){float m=him(0.,0.),k=1.-smoothstep(.35,.97,max(m,max(max(him(1.,1.),him(-1.,1.)),max(him(1.,-1.),him(-1.,-1.)))));if(k<=0.){gl_FragColor=vec4(0.);return;}
vec2 r=p+uD.xy,o=p+uD.zw,n=texture2D(uPuff,r/96.).rg*.6+texture2D(uPuff,o.yx/61.).gr*.4-.62;
n*=.62+.42*sin(r.x*.04292+sin(o.y*.0515)*1.3);
vec2 z=vec2(${W}.,${H - TOP}.),d=vec2(n.y*7.,n.x*11.),e=(p-vec2(0.,${TOP}.))/z;vec2 g=vec2(d.x,d.y/z.y);
vec2 t=uL[0].y*C(s0+g)+uL[1].y*C(s1+g)+uL[2].y*C(s2+g);
t.x+=5.*near(vec2(334.,434.),50.)*smoothstep(.35,.95,texture2D(uPlate,e+d/z*1.6).a);
float was=texture2D(uPlate,e).g,now=(1.-exp(-t.x))*t.y*light(p);
now=mix(was,now,(1.-.6*max(near(vec2(359.,424.),12.),near(vec2(297.,452.),18.)))*smoothstep(${TOP}.,${TOP + 24}.,p.y));
now+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.014*smoothstep(0.,.06,now);
gl_FragColor=vec4(vec3((1.-m)*now+smoothstep(0.,.3,m)*max(0.,texture2D(uPhoto,p/N).g-(1.-m)*was)),1.)*k;}`;

async function shader() {
  const cv = document.createElement('canvas');
  const gl = cv.getContext('webgl', { antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!gl) return;
  const [photo, cut] = await Promise.all([load('photo-07.webp'), load('osichev-smoke-cut.webp')]);

  const make = (...src) => {
    const p = gl.createProgram();
    src.forEach((s, i) => { const h = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(h, 'precision highp float;' + s); gl.compileShader(h); gl.attachShader(p, h); });
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); return p;
  };
  const [plate, puff, smoke] = [make(FLAT, PLATE), make(FLAT, PUFF), make(VERT, FRAG)], all = [plate, puff, smoke];
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  if (ext) while (!all.every(p => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR))) await new Promise(ok => setTimeout(ok, 40));
  if (!all.every(p => gl.getProgramParameter(p, gl.LINK_STATUS))) return;

  const texture = (unit, src, w, h, wrap) => {
    const t = gl.createTexture(), T = gl.TEXTURE_2D;
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(T, t);
    gl.texParameteri(T, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(T, gl.TEXTURE_WRAP_T, wrap); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    src ? gl.texImage2D(T, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src) : gl.texImage2D(T, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  };
  const GX = 120, GY = 32, xy = [], tri = [];
  for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) xy.push(i / GX, j / GY);
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const q = j * (GX + 1) + i; tri.push(q, q + 1, q + GX + 1, q + 1, q + GX + 2, q + GX + 1); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(xy), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tri), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const paint = () => gl.drawElements(gl.TRIANGLES, tri.length, gl.UNSIGNED_SHORT, 0);
  const names = p => { ['uPhoto', 'uCut', 'uPlate', 'uPuff'].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(p, n), i)); };

  texture(0, photo, 0, 0, gl.CLAMP_TO_EDGE); texture(1, cut, 0, 0, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  for (const [p, unit, w, h, wrap] of [[plate, 2, W, H - TOP, gl.CLAMP_TO_EDGE], [puff, 3, 128, 128, gl.REPEAT]]) {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture(unit, null, w, h, wrap), 0);
    gl.viewport(0, 0, w, h); gl.useProgram(p); names(p); paint();
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.useProgram(smoke); names(smoke);
  const at = n => gl.getUniformLocation(smoke, n), uC = at('uC'), uP = at('uP'), uD = at('uD'), uM = at('uM[0]'), uL = at('uL[0]');

  /* eddies: eight plane waves of a divergence-free field that drift with the bank */
  const wave = new Float32Array(WAVES * 4), layer = new Float32Array(12), size = new Float32Array(WAVES), rate = [];
  for (let j = 0; j < WAVES; j++) {
    const len = 150 * .83 ** j, k = 6.283185 / len, dir = j * 2.39996 + .7, v = .55 * (len / 60) ** 1.1;
    wave[j * 4] = k * Math.cos(dir); wave[j * 4 + 1] = k * Math.sin(dir); size[j] = v / k;
    wave[j * 4 + 3] = rate[j] = wave[j * 4] * SPEED * .8 + (j & 1 ? .35 : -.35) * v * k;
  }
  gl.uniform1fv(at('uB[0]'), size);

  let t = 47, prev = 0, late = 0, raf = 0, timer = 0, stop;                                         // 47 s: the frame that continues the photo to the right in the still picture
  const draw = () => {
    for (let j = 0; j < WAVES; j++) wave[j * 4 + 2] = (j * 1.7 + rate[j] * t) % 6.283185;
    for (let i = 0; i < 3; i++) {
      const a = t / LIFE + i / 3, n = Math.floor(a) * 3 + 2 - i, g = n * .618034 % 1;               // every new layer takes another piece of the photo
      layer[i * 4] = (a % 1) * LIFE; layer[i * 4 + 1] = (1 - Math.cos(a * 6.283185)) / 3;
      layer[i * 4 + 2] = n & 1 ? 745 + 190 * g : 40 + 190 * g; layer[i * 4 + 3] = n & 1 ? -1 : 1;
    }
    gl.uniform4fv(uM, wave); gl.uniform4fv(uL, layer);
    gl.uniform4f(uD, SPEED * t % 5856, -.6 * t % 5856, SPEED * .93 * t % 5856, .9 * t % 5856);      // 5856 = 96 * 61: the puffs repeat without a jump
    paint();
  };
  /* a timer between the frames: a 120 Hz screen must not make the page work 120 times a second */
  const next = () => { timer = setTimeout(() => { raf = requestAnimationFrame(tick); }, 24); };
  const rest = () => { clearTimeout(timer); cancelAnimationFrame(raf); };
  const tick = now => {
    const gap = now - prev; prev = now;
    if (gap < 250 && (late += ((gap > 60) - late) / 50) > .6) return stop();                         // some three seconds below 17 frames: the still picture is better
    next();
    if (document.querySelector('dialog[open],.lightbox.is-open')) return;
    t += Math.min(gap, 100) / 1000; draw();
  };
  stop = show(cv, () => {
    const b = backdrop(), top = b.y + TOP * b.s, w = document.documentElement.clientWidth, h = Math.max(1, innerHeight - top);
    cv.style.cssText = `top:${top}px;width:${w}px;height:${h}px`;
    cv.width = Math.min(1280, Math.round(w / b.s)); cv.height = Math.max(1, Math.round(cv.width * h / w));
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform4f(uC, -b.x / b.s, TOP, w / b.s, h / b.s); gl.uniform1f(uP, w / b.s / cv.width);
    draw();
  }, on => { rest(); if (on) next(); });
}

/* Touch screens. Three strips of the photo's smoke pass at different speeds, swell a little and fade over one another.
   The light and his legs, cut out of the photo, lie on top and stand still. The strips are small canvases painted once. */
async function strips() {
  if (!CSS.supports('translate', '1px')) return;
  const [strip, legs] = await Promise.all([load('osichev-smoke-strip.webp'), load('osichev-smoke-legs.webp')]);
  const box = document.createElement('div'), P = 560, D = 207;                                      // one strip is 560 x 207 px of the photo
  let moves = [], going = false;
  const add = (el, css) => { el.style.cssText = 'position:absolute;' + css; return box.appendChild(el); };
  show(box, () => {
    const { s, x, y } = backdrop(), top = y + TOP * s, w = innerWidth, sway = { direction: 'alternate', easing: 'ease-in-out' };
    moves.forEach(m => m.cancel()); moves = []; box.textContent = '';
    box.style.cssText = `top:${top}px;width:100%;height:calc(100lvh - ${top}px);overflow:hidden;background:radial-gradient(${64 * s}px ${26 * s}px at ${330 * s + x}px ${118 * s}px,#fff 40%,#0000),#000`;
    for (const [speed, start, fade, swell] of [[12, .15, 0, 9], [17, .62, 13, 11.5], [22, .38, 19, 7.5]]) {
      const cv = document.createElement('canvas'), k = strip.naturalWidth / P;
      cv.width = Math.ceil((w / s + P) * k); cv.height = strip.naturalHeight;
      const c = cv.getContext('2d'); for (let i = 0; i < cv.width; i += strip.naturalWidth) c.drawImage(strip, i, 0);
      add(cv, `left:0;top:${(H - D - TOP) * s}px;width:${cv.width / k * s}px;height:${(D + 4) * s}px;transform-origin:0 100%`);
      const go = (frames, sec, more) => moves.push(cv.animate(frames, { duration: sec * 1e3, iterations: Infinity, iterationStart: start, ...more }));
      go({ translate: ['0px', `${-P * s}px`] }, P / speed); go({ scale: ['1 .97', '1 1.09'] }, swell, sway);
      if (fade) go({ opacity: [0, 1] }, fade / 2, sway);
    }
    const pool = Array.from({ length: 11 }, (_, i) => `rgb(0 0 0/${.94 * (i / 10) ** 2 * (3 - i / 5)}) ${89 + i * 2}%`);
    add(document.createElement('i'), `inset:0;background:radial-gradient(${640 * s}px ${190 * s}px at ${765 * s + x}px ${150 * s}px,${pool}),linear-gradient(90deg,#0000 ${520 * s + x}px,#00000041 ${700 * s + x}px)`);
    add(legs, `left:${270 * s + x}px;top:0;width:${160 * s}px;height:${136 * s}px`);
    if (phone.matches) add(document.createElement('i'), `inset:${-top}px 0 0;background:var(--veil)`);
    moves.forEach(m => going ? m.play() : m.pause());
  }, on => { going = on; moves.forEach(m => on ? m.play() : m.pause()); });
}

if (!still.matches) (touch ? strips : shader)().catch(() => {});
