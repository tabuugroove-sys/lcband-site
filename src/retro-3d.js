/* Ретро-репертуар в 3D (luxuryband.ru/programs/retro/). Источник: прототип retro_site.py.
   Один fixed-canvas внутри секции (секция обрезает его clip-path), в прямоугольник каждого [data-scene] рисуется своя сцена.
   three.js r128 грузится с cdnjs, когда секция в 900 px от экрана. Без WebGL секция остаётся обычным списком. */
(function () {
  var root = document.getElementById('retro-repertoire');
  if (!root || !root.classList.contains('r3')) return;
  function start() {

const page = root;
const canvas = root.querySelector('.r3-gl');
const stages = [...root.querySelectorAll('[data-scene]')];
const off = () => canvas.remove();
if (!window.THREE) return off();
let renderer;
try { renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'}); }
catch (e) { return off(); }
if (!renderer.getContext()) return off();
page.classList.remove('r3--no-gl');
renderer.setClearColor(0xffffff, 0);
renderer.autoClear = false;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.physicallyCorrectLights = true;

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const narrow = () => innerWidth < 734;
function size(){ const w = innerWidth, h = innerHeight;
  let d = Math.min(window.devicePixelRatio || 1, narrow() ? 1.75 : 2); d = Math.min(d, Math.sqrt(4.4e6 / (w * h)));
  renderer.setPixelRatio(d); renderer.setSize(w, h, false); }
size();

/* студийный свет: отражения для хрома и лака */
function studio(){ const sc = new THREE.Scene(), geo = new THREE.SphereGeometry(40, 64, 48), col = [], c = new THREE.Color();
  const stops = [[-1, 0x4a4d53], [-0.35, 0x8a8e95], [-0.08, 0x1c1e22], [0.06, 0x2c2f34], [0.22, 0xdfe2e6], [1, 0xffffff]];
  for (let i = 0; i < geo.attributes.position.count; i++) { const y = geo.attributes.position.getY(i) / 40;
    let k = 0; while (k < stops.length - 2 && y > stops[k + 1][0]) k++;
    const [y0, c0] = stops[k], [y1, c1] = stops[k + 1]; c.setHex(c0).lerp(new THREE.Color(c1), Math.min(1, Math.max(0, (y - y0) / (y1 - y0)))); col.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  sc.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide})));
  const box = (w, h, x, y, z, color, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide}));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); };
  box(26, 8, 0, 30, 6, 0xffffff, 4); box(8, 18, -24, 8, 14, 0xffffff, 3); box(8, 14, 26, 4, -6, 0xffffff, 2.2);
  box(6, 10, 22, 0, 20, 0xff3b30, 1.6); box(6, 10, -20, -2, -22, 0x38d6f0, 1.4);
  return sc; }
let ENV = null;
{ const pm = new THREE.PMREMGenerator(renderer); ENV = pm.fromScene(studio(), 0.02).texture; }

/* материалы */
const P = (o) => new THREE.MeshPhysicalMaterial(Object.assign({envMapIntensity: 1.15}, o));
const M = {
  chrome:  P({color: 0xf4f5f7, metalness: 1, roughness: 0.05}),
  brushed: P({color: 0xd9dbe0, metalness: 1, roughness: 0.32}),
  dark:    P({color: 0x2a2c30, metalness: 1, roughness: 0.18}),
  enamel:  P({color: 0xB80A16, metalness: 0, roughness: 0.34, clearcoat: 0.85, clearcoatRoughness: 0.12, envMapIntensity: 0.45}),
  smoke:   P({color: 0x1B3442, metalness: 0.2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.4}),
  rubber:  P({color: 0x18191b, metalness: 0, roughness: 0.6}),
  ivory:   P({color: 0xF2EEE6, metalness: 0, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.06}),
  gold:    P({color: 0xE6B56E, metalness: 1, roughness: 0.16}),
  glass:   P({color: 0xBFEFFF, metalness: 0, roughness: 0, transmission: 0.92, transparent: true, clearcoat: 1, ior: 1.45}),
};
const glow = (c, op) => new THREE.MeshBasicMaterial({color: c, toneMapped: false, transparent: op !== undefined, opacity: op === undefined ? 1 : op, depthWrite: op === undefined});
const G = {cyan: glow(0x7FF0FF), red: glow(0xFF4B3E), warm: glow(0xFFD9A0), white: glow(0xffffff)};

function slotTex(){ const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#1a1a1a'; for (let x = 0; x < 256; x += 8) g.fillRect(x, 0, 4, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 1); t.encoding = THREE.sRGBEncoding; return t; }
M.grille = P({color: 0xffffff, map: slotTex(), metalness: 1, roughness: 0.2});

function contactShadow(r){ const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.34)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false}));
  m.rotation.x = -Math.PI / 2; return m; }

function starShape(r, k){ const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * k : r;
  i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } return s; }
const STAR = new THREE.ExtrudeGeometry(starShape(1, 0.42), {depth: 0.32, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 3});
STAR.center();

let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/* заклёпки: кольцо из маленьких сфер одним InstancedMesh */
const RIVET = new THREE.SphereGeometry(1, 10, 8);
function rivets(r, y, n, size, mat){ const im = new THREE.InstancedMesh(RIVET, mat || M.brushed, n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; o.position.set(Math.cos(a) * r, y, Math.sin(a) * r); o.scale.setScalar(size); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
  return im; }
function ringAt(r, tube, y, mat, seg){ const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, seg || 128), mat); m.rotation.x = Math.PI / 2; m.position.y = y; return m; }

/* диско-шар: сотни зеркальных граней на тёмной основе, у части граней — оттенок */
function discoBall(){ const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.985, 64, 48), P({color: 0x111214, metalness: 0.6, roughness: 0.5})));
  const tile = 0.074, list = [];
  for (let la = -Math.PI / 2 + tile / 2; la < Math.PI / 2; la += tile) { const n = Math.max(1, Math.round(2 * Math.PI * Math.cos(la) / tile));
    for (let i = 0; i < n; i++) list.push([la, i / n * Math.PI * 2 + (Math.round(la / tile) % 2) * Math.PI / n]); }
  const geo = new THREE.BoxGeometry(tile * 0.9, tile * 0.9, 0.018);
  const mat = P({color: 0xffffff, metalness: 1, roughness: 0.035, envMapIntensity: 1.5});
  const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), col = new THREE.Color();
  const tints = [0xffffff, 0xffffff, 0xffffff, 0xffffff, 0xffd4d8, 0xc9f4ff, 0xffe9b8];
  list.forEach(([la, lo], i) => { const v = new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo));
    o.position.copy(v); o.lookAt(v.clone().multiplyScalar(2)); o.rotateZ((rnd() - .5) * 0.08); o.rotateX((rnd() - .5) * 0.06); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, col.setHex(tints[Math.floor(rnd() * tints.length)])); });
  g.add(im);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.1, 24), M.chrome); cap.position.y = 1.0; g.add(cap);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 10, 24), M.chrome); loop.position.y = 1.1; g.add(loop);
  return g; }

/* пластинка вместо кольца Сатурна: канавки, дорожки, красная этикетка с надписью */
function vinylTex(){ const N = 2048, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), m = N / 2;
  g.fillStyle = '#0c0d0f'; g.fillRect(0, 0, N, N);
  const rIn = m * 0.5, rLab = m * 0.63, rOut = m * 0.985;
  for (let r = rLab + 6; r < rOut; r += 2.1) { const gap = [0.70, 0.78, 0.86, 0.93].some(k => Math.abs(r / m - k) < 0.006);
    g.beginPath(); g.arc(m, m, r, 0, 7); g.strokeStyle = gap ? '#4a4e55' : (Math.round(r) % 3 ? '#1d2024' : '#2c3036'); g.lineWidth = gap ? 3 : 1.2; g.stroke(); }
  g.save(); g.beginPath(); g.arc(m, m, rOut, 0, 7); g.arc(m, m, rLab + 4, 0, 7, true); g.clip('evenodd');
  [[-0.9, -0.45], [Math.PI - 0.9, Math.PI - 0.45]].forEach(([a0, a1]) => { const gr = g.createConicGradient ? g.createConicGradient(a0, m, m) : null; g.beginPath(); g.moveTo(m, m); g.arc(m, m, rOut, a0, a1); g.closePath(); g.fillStyle = 'rgba(190,205,220,.16)'; g.fill(); });
  g.restore();
  g.beginPath(); g.arc(m, m, rOut, 0, 7); g.strokeStyle = '#3a3e44'; g.lineWidth = 5; g.stroke();
  g.beginPath(); g.arc(m, m, rLab, 0, 7); g.arc(m, m, rIn, 0, 7, true); g.fillStyle = '#B3101A'; g.fill('evenodd');
  g.beginPath(); g.arc(m, m, rLab - 10, 0, 7); g.strokeStyle = '#E6B56E'; g.lineWidth = 3; g.stroke();
  g.beginPath(); g.arc(m, m, rIn + 10, 0, 7); g.stroke();
  const txt = 'LUXURY COVER BAND  ★  РЕТРО РЕПЕРТУАР  ★  ', rr = (rIn + rLab) / 2 - 14; g.fillStyle = '#F3D9A6'; g.font = '600 46px -apple-system, Helvetica, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const total = txt.length; for (let i = 0; i < total * 2; i++) { const a = i / (total * 2) * Math.PI * 2; g.save(); g.translate(m + Math.cos(a) * rr, m + Math.sin(a) * rr); g.rotate(a + Math.PI / 2); g.fillText(txt[i % total], 0, 0); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; }
function vinylRing(){ const ring = new THREE.Mesh(new THREE.RingGeometry(1.45, 2.9, 256, 1), P({map: vinylTex(), color: 0xffffff, metalness: 0, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.35, side: THREE.DoubleSide}));
  return ring; }

function sputnik(){ const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), M.chrome));
  g.add(ringAt(1.005, 0.07, 0, M.enamel, 160)); g.add(ringAt(0.995, 0.02, 0.11, M.gold, 160)); g.add(ringAt(0.995, 0.02, -0.11, M.gold, 160));
  g.add(rivets(0.995, 0.2, 48, 0.018)); g.add(rivets(0.995, -0.2, 48, 0.018));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, dir = new THREE.Vector3(Math.cos(a) * .45, Math.sin(a) * .45, -1).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.2, 24), M.dark); base.position.copy(dir.clone().multiplyScalar(0.98)); base.quaternion.copy(q); g.add(base);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.012, 3.6, 12), M.brushed); rod.position.copy(dir.clone().multiplyScalar(2.75)); rod.quaternion.copy(q); g.add(rod);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), G.red); tip.position.copy(dir.clone().multiplyScalar(4.55)); g.add(tip); }
  return g; }

/* летающий автомобиль «Волга-2077»: красная эмаль, тёмный тонированный купол, хромовые молдинги */
function car(){ const outer = new THREE.Group(), g = new THREE.Group(); g.rotation.y = -Math.PI / 2; outer.add(g);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), M.enamel); body.scale.set(1.8, 0.42, 0.8); g.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 32, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.dark); belly.scale.set(1.785, 0.43, 0.785); g.add(belly);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 16, 192), M.chrome); trim.scale.set(1.81, 0.8, 1); trim.rotation.x = Math.PI / 2; g.add(trim);
  [-1, 1].forEach(s => { const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.0, 16), M.chrome);
    spear.rotation.z = Math.PI / 2; spear.position.set(0.15, 0.12, s * 0.72); spear.scale.set(1, 1, 1); g.add(spear); });
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.6, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2), M.smoke); canopy.scale.set(1.4, 0.9, 0.95); canopy.position.set(0.1, 0.22, 0); g.add(canopy);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.028, 12, 128), M.chrome); frame.scale.set(1.4, 0.95, 1); frame.rotation.x = Math.PI / 2; frame.position.set(0.1, 0.23, 0); g.add(frame);
  const pillar = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.022, 10, 64, Math.PI), M.chrome); pillar.scale.set(1.0, 0.9, 1); pillar.position.set(0.1, 0.22, 0); g.add(pillar);
  const pillar2 = pillar.clone(); pillar2.rotation.y = Math.PI / 2; pillar2.scale.set(0.95, 0.85, 1); g.add(pillar2);
  const finShape = new THREE.Shape(); finShape.moveTo(0, 0); finShape.lineTo(-0.95, 0.75); finShape.quadraticCurveTo(-1.05, 0.8, -1.0, 0.6); finShape.lineTo(-0.55, 0);
  const finG = new THREE.ExtrudeGeometry(finShape, {depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3});
  const flames = [];
  [-1, 1].forEach(s => {
    const fin = new THREE.Mesh(finG, M.enamel); fin.position.set(-0.75, 0.12, s * 0.42); fin.rotation.x = s * -0.35; g.add(fin);
    const tipL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), G.red); tipL.position.set(-1.72, 0.84, s * 0.68); g.add(tipL);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.95, 64), M.chrome); pod.rotation.z = Math.PI / 2; pod.position.set(-0.6, -0.1, s * 0.86); g.add(pod);
    for (let k = 0; k < 3; k++) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.17 + k * 0.006, 0.012, 8, 48), M.dark); band.rotation.y = Math.PI / 2; band.position.set(-0.35 - k * 0.18, -0.1, s * 0.86); g.add(band); }
    const ringG = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 12, 48), G.cyan); ringG.rotation.y = Math.PI / 2; ringG.position.set(-1.08, -0.1, s * 0.86); g.add(ringG);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.13, 32), G.cyan); inner.rotation.y = -Math.PI / 2; inner.position.set(-1.075, -0.1, s * 0.86); g.add(inner);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.8, 32, 1, true), glow(0x7FF0FF, 0.45)); fl.rotation.z = Math.PI / 2; fl.position.set(-1.5, -0.1, s * 0.86); g.add(fl); flames.push(fl);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), G.warm); head.position.set(1.62, 0.04, s * 0.33); g.add(head);
    const bez = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 10, 32), M.chrome); bez.rotation.y = Math.PI / 2; bez.position.set(1.64, 0.04, s * 0.33); g.add(bez);
  });
  for (let k = -3; k <= 3; k++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.02), M.chrome); bar.position.set(1.77, -0.06, k * 0.05); bar.rotation.y = Math.PI / 2; g.add(bar); }
  const tail = new THREE.Mesh(finG, M.enamel); tail.rotation.y = Math.PI / 2; tail.position.set(-0.9, 0.2, 0.025); g.add(tail);
  const star = new THREE.Mesh(STAR, M.gold); star.scale.setScalar(0.11); star.position.set(0.95, 0.05, 0.62); star.rotation.y = 0.3; g.add(star);
  const star2 = star.clone(); star2.position.z = -0.62; star2.rotation.y = Math.PI - 0.3; g.add(star2);
  outer.userData.flames = flames; return outer; }

/* ракета: хром, эмалевый обтекатель, швы, заклёпки, иллюминаторы, антенна */
function rocket(){ const g = new THREE.Group();
  const prof = [[0, -1.45], [0.46, -1.45], [0.56, -1.05], [0.6, -0.2], [0.55, 0.45], [0.0001, 0.45]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 128), M.chrome));
  const nose = [[0.55, 0.45], [0.42, 1.0], [0.2, 1.42], [0.0001, 1.6]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(nose, 128), M.enamel));
  g.add(ringAt(0.565, 0.035, 0.45, M.gold)); g.add(ringAt(0.5, 0.05, -1.3, M.enamel));
  [-0.95, -0.55, 0.05].forEach(y => { g.add(ringAt(0.598 - Math.abs(y + 0.2) * 0.02, 0.008, y, M.dark)); g.add(rivets(0.6 - Math.abs(y + 0.2) * 0.02, y + 0.04, 40, 0.012)); });
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, seam = new THREE.Mesh(new THREE.BoxGeometry(0.006, 1.6, 0.006), M.dark);
    seam.position.set(Math.cos(a) * 0.592, -0.6, Math.sin(a) * 0.592); g.add(seam); }
  const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.lineTo(0.7, -0.55); fs.quadraticCurveTo(0.78, -0.6, 0.72, -0.2); fs.lineTo(0, 0.85);
  const fg = new THREE.ExtrudeGeometry(fs, {depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3});
  for (let i = 0; i < 3; i++) { const piv = new THREE.Group(), f = new THREE.Mesh(fg, M.enamel); f.position.set(0.5, -1.25, -0.03); piv.add(f);
    const edge = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.08, 12), M.chrome); edge.position.set(0.86, -0.95, 0); edge.rotation.z = 0.69; piv.add(edge);
    const st = new THREE.Mesh(STAR, M.gold); st.scale.setScalar(0.07); st.position.set(0.78, -1.45, 0.06); piv.add(st);
    piv.rotation.y = i * 2 * Math.PI / 3; g.add(piv); }
  [[-0.15, 0.19], [-0.62, 0.12], [0.18, 0.1]].forEach(([y, r]) => {
    const win = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.smoke); win.rotation.x = Math.PI / 2; win.position.set(0, y, 0.585); g.add(win);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r + 0.01, 0.03, 16, 48), M.gold); rim.position.set(0, y, 0.59); g.add(rim); });
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.006, 0.5, 8), M.brushed); ant.position.y = 1.82; g.add(ant);
  const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), G.red); antTip.position.y = 2.07; g.add(antTip);
  const bell = [[0.26, -1.45], [0.3, -1.55], [0.4, -1.72], [0.43, -1.78]].map(([x, y]) => new THREE.Vector2(x, y));
  const nozzle = new THREE.Mesh(new THREE.LatheGeometry(bell, 64), P({color: 0x3a3c40, metalness: 1, roughness: 0.3, side: THREE.DoubleSide})); g.add(nozzle);
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), glow(0xFFE2B0)); core.rotation.x = Math.PI / 2; core.position.y = -1.74; g.add(core);
  const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.3, 48, 1, true), glow(0xFF9A4D, 0.5)); f1.rotation.x = Math.PI; f1.position.y = -2.4; g.add(f1);
  const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 48, 1, true), glow(0xFFD79A, 0.8)); f2.rotation.x = Math.PI; f2.position.y = -2.18; g.add(f2);
  const f3 = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 32, 1, true), G.white); f3.rotation.x = Math.PI; f3.position.y = -2.0; g.add(f3);
  g.userData = {f1, f2, f3}; return g; }

/* тарелка: хромовый корпус, эмалевый кант, панели и заклёпки, купол с антенной, огни и луч */
function saucer(){ const g = new THREE.Group();
  const prof = [[0.0001, -0.32], [0.9, -0.28], [1.55, -0.08], [1.7, 0], [1.55, 0.08], [0.9, 0.2], [0.0001, 0.24]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 192), M.chrome));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.045, 16, 192), M.enamel); lip.rotation.x = Math.PI / 2; g.add(lip);
  [[1.25, 0.135], [1.0, 0.18]].forEach(([r, y]) => { g.add(ringAt(r, 0.008, y, M.dark, 160)); g.add(rivets(r + 0.06, y - 0.01, 64, 0.012)); });
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, seam = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.006, 0.006), M.dark);
    seam.position.set(Math.cos(a) * 1.3, 0.1, Math.sin(a) * 1.3); seam.rotation.y = -a; seam.rotation.z = -0.2; g.add(seam); }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.66, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2), M.smoke); dome.position.y = 0.2; dome.scale.set(1, 0.82, 1); g.add(dome);
  g.add(ringAt(0.67, 0.035, 0.21, M.gold, 128));
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.008, 0.4, 8), M.brushed); ant.position.y = 0.95; g.add(ant);
  const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), G.red); antTip.position.y = 1.16; g.add(antTip);
  const under = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.04, 12, 128), G.cyan); under.rotation.x = Math.PI / 2; under.position.y = -0.3; g.add(under);
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.5, pod = new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.dark);
    pod.position.set(Math.cos(a) * 1.05, -0.24, Math.sin(a) * 1.05); g.add(pod);
    const pg = new THREE.Mesh(new THREE.CircleGeometry(0.09, 24), G.cyan); pg.rotation.x = Math.PI / 2; pg.position.set(Math.cos(a) * 1.05, -0.4, Math.sin(a) * 1.05); g.add(pg); }
  const lamps = []; for (let i = 0; i < 24; i++) { const a = i * Math.PI * 2 / 24, l = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 10), glow(0xffffff));
    l.position.set(Math.cos(a) * 1.52, -0.09, Math.sin(a) * 1.52); g.add(l); lamps.push(l); }
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.9, 64, 1, true), glow(0x7FF0FF, 0.08)); beam.position.y = -1.25; g.add(beam);
  g.userData = {lamps}; return g; }

/* микрофон: решётка, эмалевый пояс со звездой, винты, накатка, кабель */
function mic(){ const g = new THREE.Group(), head = new THREE.Group(); g.add(head);
  head.add(new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.0, 128, 1, true), M.grille));
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.56, 128, 48, 0, Math.PI * 2, 0, Math.PI / 2), M.chrome); top.position.y = 0.5; head.add(top);
  const bot = top.clone(); bot.rotation.x = Math.PI; bot.position.y = -0.5; head.add(bot);
  head.add(ringAt(0.585, 0.07, 0, M.enamel, 128)); head.add(ringAt(0.572, 0.012, 0.5, M.dark)); head.add(ringAt(0.572, 0.012, -0.5, M.dark));
  head.add(ringAt(0.6, 0.012, 0.1, G.cyan));
  const st = new THREE.Mesh(STAR, M.gold); st.scale.setScalar(0.06); st.position.set(0, 0, 0.66); head.add(st);
  head.add(rivets(0.575, 0.3, 36, 0.01)); head.add(rivets(0.575, -0.3, 36, 0.01));
  const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.055, 16, 96, Math.PI), M.chrome); yoke.rotation.z = Math.PI; g.add(yoke);
  [-0.8, 0.8].forEach(x => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 32), M.gold); p.rotation.z = Math.PI / 2; p.position.set(x, 0, 0); g.add(p);
    const knurl = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 24), M.dark); knurl.rotation.z = Math.PI / 2; knurl.position.set(x * 1.08, 0, 0); g.add(knurl); });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 24), M.chrome); stem.position.y = -1.45; g.add(stem);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 32), M.dark); collar.position.y = -1.3; g.add(collar);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.14, 128), M.enamel); base.position.y = -2.13; g.add(base);
  g.add(ringAt(0.66, 0.025, -2.06, M.chrome)); g.add(ringAt(0.72, 0.02, -2.2, M.dark));
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.6, -2.15, 0.2), new THREE.Vector3(1.0, -2.2, 0.5), new THREE.Vector3(1.5, -2.2, 0.2), new THREE.Vector3(1.9, -2.2, -0.4)]), 64, 0.03, 10), M.rubber); g.add(cable);
  return g; }

/* частицы: хромовые шарики, эмалевые и золотые звёзды, светящиеся кольца */
function particles(n, box){
  const kinds = [[new THREE.SphereGeometry(0.09, 24, 16), M.chrome, 1], [STAR, M.enamel, 0.085], [new THREE.TorusGeometry(0.1, 0.018, 8, 40), G.cyan, 1], [STAR, M.gold, 0.085]];
  const grp = new THREE.Group(), list = [];
  kinds.forEach(([geo, mat, k], ki) => { const cnt = Math.max(1, Math.round(n * [0.38, 0.3, 0.2, 0.12][ki])); const im = new THREE.InstancedMesh(geo, mat, cnt);
    for (let i = 0; i < cnt; i++) list.push({im, i, p: new THREE.Vector3((rnd()*2-1) * box.x, (rnd()*2-1) * box.y, box.z0 + rnd() * (box.z1 - box.z0)),
      r: new THREE.Euler(rnd()*6, rnd()*6, rnd()*6), w: new THREE.Vector3((rnd()-.5) * 1.6, (rnd()-.5) * 1.6, 0), s: k * (0.6 + rnd() * 0.8), sp: 0.6 + rnd() * 0.8});
    grp.add(im); });
  grp.userData = {list, box}; return grp; }
const _o = new THREE.Object3D();
function flow(grp, dt, speed){ const {list, box} = grp.userData;
  for (const q of list) { q.r.x += q.w.x * dt; q.r.y += q.w.y * dt;
    if (speed) { q.p.z += q.sp * speed * dt; if (q.p.z > box.z1) { q.p.z = box.z0; q.p.x = (rnd()*2-1) * box.x; q.p.y = (rnd()*2-1) * box.y; } }
    _o.position.copy(q.p); _o.rotation.copy(q.r); _o.scale.setScalar(q.s); _o.updateMatrix(); q.im.setMatrixAt(q.i, _o.matrix); }
  grp.children.forEach(im => im.instanceMatrix.needsUpdate = true); }

/* сцены */
const FOV = 30, T = Math.tan(FOV / 2 * Math.PI / 180), PAD = 140;
function mk(el){ const s = new THREE.Scene(); s.environment = ENV;
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-3, 5, 6); s.add(key);
  const rim = new THREE.DirectionalLight(0xbfefff, 1.4); rim.position.set(4, -1, -3); s.add(rim);
  if (!ENV) s.add(new THREE.HemisphereLight(0xffffff, 0x888888, 1.5));
  return {el, s, cam: new THREE.PerspectiveCamera(FOV, 1, 0.1, 80)}; }
const emblem = document.getElementById('r3-emblem');

function sparkle(){ const sh = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 0.12 : 1;
  i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(sh); }
function heroScene(el){
  const S = mk(el), FOVH = 40, TH = Math.tan(FOVH / 2 * Math.PI / 180); S.T = TH; S.pad = 0; S.cam.position.z = 13;
  const sys = new THREE.Group(); S.s.add(sys);
  const ball = discoBall(); sys.add(ball);
  /* плоскость пластинки: лицом вверх, ближний край к зрителю; всё летает в этой же плоскости */
  const plane = new THREE.Group(); plane.rotation.set(-1.16, 0, -0.06); sys.add(plane);
  const vinyl = vinylRing(); plane.add(vinyl);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.01, 8, 256), glow(0x7FF0FF, 0.75)); plane.add(halo);
  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.012, 8, 256), G.red); plane.add(halo2);
  const carPlane = new THREE.Group(); carPlane.rotation.set(-0.98, 0.28, -0.22); sys.add(carPlane);
  const rkPlane = new THREE.Group(); rkPlane.rotation.set(-0.5, 0.62, 0.55); sys.add(rkPlane);
  const sp = sputnik(); sp.scale.setScalar(0.15); plane.add(sp);
  const rk = rocket(); rk.scale.setScalar(0.27); rkPlane.add(rk);
  const CAR = car(); CAR.scale.setScalar(0.42); carPlane.add(CAR);
  const sg = sparkle(), sparks = []; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(sg, G.white); sys.add(m); sparks.push({m, la: (rnd() - .3) * 1.2, lo: rnd() * 6.28, ph: rnd() * 6.28}); }
  const N = new THREE.Vector3(), P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), Q = new THREE.Quaternion();
  /* полёт по эллипсу в своей плоскости, нос смотрит на точку впереди по ходу */
  const orbit = (obj, frame, rx, ry, a, lift, wob) => { const at = u => P0.set(Math.cos(u) * rx, Math.sin(u) * ry, lift + Math.sin(u * 2) * wob);
    obj.position.copy(at(a)); P1.copy(at(a + 0.04)); frame.localToWorld(P1);
    frame.getWorldQuaternion(Q); obj.up.set(0, 0, 1).applyQuaternion(Q); obj.lookAt(P1); };
  S.update = (t, dt, r, speed) => {
    const visH = 2 * S.cam.position.z * TH, unit = visH / r.height, e = emblem.getBoundingClientRect();
    const cx = (e.left + e.width / 2 - (r.left + r.width / 2)) * unit, cy = ((r.top + r.height / 2) - (e.top + e.height / 2)) * unit;
    const s = Math.min(e.height * unit / 6.0, e.width * unit / (narrow() ? 8.6 : 10.2));
    const away = Math.max(0, Math.min(1, -r.top / r.height));
    sys.scale.setScalar(s); sys.position.set(cx, cy + away * visH * 0.12, -away * 7);
    sys.updateMatrixWorld(true);
    ball.rotation.y = t * 0.3; vinyl.rotation.z = -t * 0.55; halo2.rotation.z = t * 0.2;
    sparks.forEach(q => { const lo = q.lo - t * 0.3, v = new THREE.Vector3(Math.cos(q.la) * Math.sin(lo), Math.sin(q.la), Math.cos(q.la) * Math.cos(lo));
      q.m.position.copy(v.multiplyScalar(1.03)); q.m.quaternion.copy(S.cam.quaternion); const k = Math.max(0, Math.sin(t * 2.2 + q.ph)); q.m.scale.setScalar(0.02 + 0.16 * k * k * (v.z > 0.2 ? 1 : 0)); });
    orbit(sp, plane, 3.55, 3.55, t * 0.42, 0.18, 0.05); sp.rotateZ(t * 0.8);
    orbit(rk, rkPlane, 4.7, 3.9, t * 0.27 + 2.2, 0.2, 0.25); rk.rotateX(Math.PI / 2);
    rk.userData.f1.scale.y = 1 + 0.2 * Math.sin(t * 19); rk.userData.f2.scale.y = 1 + 0.25 * Math.sin(t * 23);
    orbit(CAR, carPlane, 6.4, 3.4, t * 0.17 + 4.2, 0.5, 0.35);
    CAR.userData.flames.forEach((fl, i) => fl.scale.y = 1 + 0.3 * Math.sin(t * 25 + i));
  };
  return S;
}
function chapterScene(el, kind){
  const S = mk(el); const grp = new THREE.Group(); S.s.add(grp);
  const obj = {rocket, saucer, car, mic}[kind](); grp.add(obj);
  const sh = contactShadow(kind === 'car' ? 2.3 : 1.7); sh.position.y = -2.2; S.s.add(sh);
  if (kind === 'rocket') obj.scale.setScalar(0.8), obj.rotation.z = -0.3;
  if (kind === 'saucer') obj.rotation.x = 0.36, obj.position.y = 0.3;
  if (kind === 'car') obj.position.y = 0.15;
  if (kind === 'mic') obj.scale.setScalar(0.86), obj.position.y = 0.5;
  const spin = {rocket: 0.35, saucer: 0.6, car: 0, mic: 0.4}[kind];
  S.lift = kind === 'car' ? 1.4 : 0.4;
  S.update = (t, dt, r) => {
    const asp = r.width / r.height; S.cam.position.z = Math.max(2.05 / T, 2.35 / (T * asp));
    const p = ((r.top + r.height / 2) - innerHeight / 2) / innerHeight;
    grp.position.y = -p * 0.6 + Math.sin(t * 1.1) * 0.08;
    if (kind === 'car') { grp.rotation.y = -0.9 + Math.sin(t * 0.4) * 0.35 + p * 0.8; grp.rotation.z = Math.sin(t * 0.8) * 0.05;
      obj.userData.flames.forEach((fl, i) => fl.scale.y = 1 + 0.3 * Math.sin(t * 25 + i)); }
    else grp.rotation.y = t * spin + p * 1.4;
    if (kind === 'rocket') { obj.userData.f1.scale.y = 1 + 0.22 * Math.sin(t * 19); obj.userData.f2.scale.y = 1 + 0.3 * Math.sin(t * 23 + 1); obj.userData.f3.scale.y = 1 + 0.2 * Math.sin(t * 29); }
    if (kind === 'saucer') obj.userData.lamps.forEach((l, i) => l.material.color.setHex(((i + Math.floor(t * 6)) % 4) ? 0xffffff : 0xFF4B3E));
  };
  return S;
}
/* ── частицы: отдельный прозрачный слой поверх сайта, источники — 3D-объекты ── */
const fx = (() => {
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0';
  document.body.appendChild(cv);
  /* фоны блоков остаются под частицами, содержимое (видео, тексты, кнопки, 3D) поднимается над ними */
  root.style.background = 'transparent'; root.style.zIndex = '1';
  document.querySelectorAll('main > section:not(.r3) > *, main > img, body > footer > *').forEach(el => {
    const cs = getComputedStyle(el); if (cs.position === 'static') el.style.position = 'relative'; if (cs.zIndex === 'auto') el.style.zIndex = '1'; });
  let R2; try { R2 = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true}); } catch (e) { cv.remove(); return null; }
  R2.setClearColor(0xffffff, 0); R2.outputEncoding = THREE.sRGBEncoding; R2.toneMapping = THREE.ACESFilmicToneMapping; R2.toneMappingExposure = 0.95; R2.physicallyCorrectLights = true;
  const sc = new THREE.Scene(); { const pm = new THREE.PMREMGenerator(R2); sc.environment = pm.fromScene(studio(), 0.02).texture; }
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-300, 500, 600); sc.add(key);
  const cam = new THREE.PerspectiveCamera(FOV, 1, 1, 6000);
  /* конфетти, нотки и звёздочки (как в первой версии), материалы — лак, эмаль, золото */
  const noteGeo = (() => { const h = new THREE.Shape(); h.absellipse(0, 0, 0.3, 0.22, 0, Math.PI * 2, false, 0.45);
    const st = new THREE.Shape(); st.moveTo(0.22, 0.06); st.lineTo(0.31, 0.06); st.lineTo(0.31, 1.0); st.lineTo(0.22, 1.0);
    const fl = new THREE.Shape(); fl.moveTo(0.31, 1.0); fl.quadraticCurveTo(0.66, 0.82, 0.55, 0.42); fl.quadraticCurveTo(0.52, 0.7, 0.31, 0.72);
    const g = new THREE.ExtrudeGeometry([h, st, fl], {depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2}); g.center(); return g; })();
  const lacquer = P({color: 0xffffff, metalness: 0.15, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide, envMapIntensity: 0.6});
  const kinds = [[new THREE.PlaneGeometry(1, 0.32), lacquer, 13], [noteGeo, M.enamel.clone(), 19], [STAR, M.enamel.clone(), 11], [noteGeo, M.gold.clone(), 16], [STAR, M.gold.clone(), 9.5]];
  const CONF = [0xD3202A, 0xDE7D8C, 0x8FC3CF, 0xD2CC5E, 0xE2AB74, 0xC4D67C, 0x1E5F55];
  const emit = stages.map(el => ({el, hero: el.dataset.scene === 'hero', n: el.dataset.scene === 'hero' ? (narrow() ? 20 : 38) : (narrow() ? 6 : 9)}));
  const list = [], ims = kinds.map(([g, m]) => { const total = emit.reduce((a, e) => a + e.n, 0); const im = new THREE.InstancedMesh(g, m, total); im.count = 0; sc.add(im); return im; });
  const counts = kinds.map(() => 0);
  emit.forEach((em, ei) => { for (let i = 0; i < em.n; i++) { const k = [0, 0, 0, 0, 0, 1, 1, 2, 3, 4][i % 10];
    list.push({em: ei, k, i: counts[k]++, alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: rnd() * 6, ry: rnd() * 6, wx: (rnd() - .5) * 2, wy: (rnd() - .5) * 2, sz: 0.7 + rnd() * 0.7}); } });
  ims.forEach((im, k) => im.count = counts[k]);
  { const c = new THREE.Color(); for (let i = 0; i < counts[0]; i++) ims[0].setColorAt(i, c.setHex(CONF[i % CONF.length])); ims[0].instanceColor.needsUpdate = true; }
  list.forEach(q => { if (q.k === 0) { q.wx *= 2.6; q.wy *= 2.6; } });
  const rectOf = em => em.hero ? emblem.getBoundingClientRect() : em.el.getBoundingClientRect();
  const onScreen = r => r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  function spawn(q, r, first){ const cx = r.left + r.width / 2, cy = r.top + r.height / 2, a = rnd() * 6.283, d = Math.sqrt(rnd()) * 0.62;
    q.x = cx + Math.cos(a) * r.width * d; q.y = cy + Math.sin(a) * r.height * d; q.z = -240 + rnd() * 300;
    const dx = q.x - cx, dy = q.y - cy, L = Math.hypot(dx, dy) || 1, v = 3 + rnd() * 8;
    q.vx = dx / L * v; q.vy = dy / L * v; q.vz = 2 + rnd() * 6; q.alive = true; q.launched = false; q.fade = first ? 1 : 0; }
  /* текст — стенка: частица отскакивает от него и улетает в другую сторону */
  const TEXT = '.r3-xt, .r3-lead, .r3-chips, .r3-pill, .r3-sub, .r3-item, .r3-more .btn, main section:not(.r3) :is(h1, h2, h3, h4, p, li, .btn), .vtile__title, body > footer :is(h2, h3, p, li, a)';
  let walls = [], wallsAt = 0;
  const readWalls = () => { walls = [...document.querySelectorAll(TEXT)].map(el => { const r = el.getBoundingClientRect();
    return r.width > 4 && r.height > 4 ? [r.left - 10, r.top + scrollY - 10, r.right + 10, r.bottom + scrollY + 10] : null; }).filter(Boolean); wallsAt = performance.now(); };
  addEventListener('resize', readWalls); addEventListener('load', readWalls);
  /* мышь шевелит частицы, как блёстки в воде */
  let px = -1e4, py = -1e4, pvx = 0, pvy = 0, pt = 0;
  addEventListener('pointermove', e => { const now = performance.now(), d = Math.max(8, now - pt) / 1000; if (pt) { pvx = (e.clientX - px) / d; pvy = (e.clientY - py) / d; }
    px = e.clientX; py = e.clientY; pt = now; }, {passive: true});
  const o = new THREE.Object3D(); let w0 = 0, h0 = 0;
  function step(dt, boost, mx, my){
    const W = innerWidth, Hh = innerHeight;
    if (W !== w0 || Hh !== h0) { w0 = W; h0 = Hh; const d = Math.min(window.devicePixelRatio || 1, 2); R2.setPixelRatio(d); R2.setSize(W, Hh, false);
      cam.aspect = W / Hh; cam.updateProjectionMatrix(); }
    cam.position.set(mx * 70, -my * 45, Hh / 2 / T); cam.lookAt(0, 0, 0);
    if (!walls.length || performance.now() - wallsAt > 2000) readWalls();
    const vw = walls.filter(w => w[3] - scrollY > 0 && w[1] - scrollY < Hh);
    const pFresh = performance.now() - pt < 120; pvx *= 0.9; pvy *= 0.9;
    const rects = emit.map(rectOf), vis = rects.map(onScreen);
    let alive = 0;
    for (const q of list) {
      if (!q.alive) { if (vis[q.em] && (!q.born || rnd() < 0.04)) { spawn(q, rects[q.em], !q.born); q.born = true; } }
      if (q.alive) {
        const r = rects[q.em], cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        let dx = q.x - cx, dy = q.y - cy; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
        if (!q.launched && boost > 1.5) { const sp = 120 + Math.min(boost, 40) * 18; q.vx = dx * sp; q.vy = dy * sp; q.vz = 0; q.launched = true; }
        if (pFresh) { const ddx = q.x - px, ddy = q.y - py, d = Math.hypot(ddx, ddy);
          if (d < 160) { const f = 1 - d / 160; q.vx += (pvx * 0.35 + ddx / (d || 1) * 90) * f * dt * 8; q.vy += (pvy * 0.35 + ddy / (d || 1) * 90) * f * dt * 8; q.stir = 1; } }
        if (!q.launched && q.stir) { const sp = Math.hypot(q.vx, q.vy); if (sp > 14) { const k = Math.max(14 / sp, 1 - 1.6 * dt); q.vx *= k; q.vy *= k; } else q.stir = 0; }
        q.x += q.vx * dt; q.y += q.vy * dt;
        for (const w of vw) { const t0 = w[1] - scrollY, b0 = w[3] - scrollY;
          if (q.x > w[0] && q.x < w[2] && q.y > t0 && q.y < b0) {
            const dl = q.x - w[0], dr = w[2] - q.x, dtp = q.y - t0, db = b0 - q.y, mn = Math.min(dl, dr, dtp, db), sp = Math.max(40, Math.hypot(q.vx, q.vy));
            if (mn === dl) { q.x = w[0]; q.vx = -Math.abs(q.vx) || -sp; } else if (mn === dr) { q.x = w[2]; q.vx = Math.abs(q.vx) || sp; }
            else if (mn === dtp) { q.y = t0; q.vy = -Math.abs(q.vy) || -sp; } else { q.y = b0; q.vy = Math.abs(q.vy) || sp; }
            const s2 = Math.hypot(q.vx, q.vy); if (s2 < 40) { q.vx *= 40 / s2; q.vy *= 40 / s2; }
            break; } }
        q.z = Math.max(-700, Math.min(q.z + (q.vy * 0.45 + q.vz * 0.2) * dt, 300));
        q.rx += q.wx * dt; q.ry += q.wy * dt; q.fade = Math.max(0, Math.min(1, q.fade + dt * 1.5));
        const m = 60; if (q.x < -m || q.x > W + m || q.y < -m || q.y > Hh + m) { q.alive = false; if (vis[q.em]) spawn(q, rects[q.em], false); }
      }
      if (q.alive) alive++;
      const sc0 = q.alive ? kinds[q.k][2] * q.sz * q.fade : 0;
      o.position.set(q.x - W / 2, Hh / 2 - q.y, q.z); o.rotation.set(q.rx, q.ry, 0); o.scale.setScalar(sc0 * (q.k === 1 || q.k === 3 ? 1 : 1)); o.updateMatrix();
      ims[q.k].setMatrixAt(q.i, o.matrix);
    }
    ims.forEach(im => im.instanceMatrix.needsUpdate = true);
    R2.render(sc, cam);
    return alive;
  }
  return {step};
})();
const scenes = stages.map(el => el.dataset.scene === 'hero' ? heroScene(el) : chapterScene(el, el.dataset.scene));

/* один canvas: каждая сцена рисуется в прямоугольник своего .stage */
const titles = [...root.querySelectorAll('.r3-xt')];
let fxAlive = 0, mx = 0, my = 0, tmx = 0, tmy = 0, t = reduce ? 2.4 : 0, last = performance.now(), lastY = scrollY, vel = 0, queued = false;
if (fine && !reduce) addEventListener('pointermove', e => { tmx = e.clientX / innerWidth * 2 - 1; tmy = e.clientY / innerHeight * 2 - 1; }, {passive: true});
function frame(now){
  queued = false;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; if (!reduce) t += dt;
  const dy = scrollY - lastY; lastY = scrollY; vel = vel * 0.88 + dy * 0.12;
  mx += (tmx - mx) * 0.06; my += (tmy - my) * 0.06;
  renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true);
  const vh = innerHeight, speed = reduce ? 0 : 1.2 + Math.min(14, Math.abs(vel) * 0.35);
  fxAlive = fx && !reduce ? fx.step(dt, vel > 0 ? vel : -vel * 0.25, fine ? mx : 0, fine ? my : 0) : 0;
  for (const S of scenes) {
    const r = S.el.getBoundingClientRect();
    if (r.bottom <= -PAD || r.top >= vh + PAD || r.width < 2 || r.height < 2) continue;
    S.update(t, reduce ? 0 : dt, r, speed);
    S.cam.position.x = mx * 0.5; S.cam.position.y = -my * 0.35 + (S.lift || 0); S.cam.lookAt(0, 0, 0);
    const e = S.pad === undefined ? PAD : S.pad, W2 = r.width + 2 * e, H2 = r.height + 2 * e, tb = (S.T || T) * H2 / r.height;
    S.cam.fov = 2 * Math.atan(tb) * 180 / Math.PI; S.cam.aspect = W2 / H2; S.cam.updateProjectionMatrix();
    const x = r.left - e, y = vh - r.bottom - e; renderer.setViewport(x, y, W2, H2); renderer.setScissor(x, y, W2, H2);
    renderer.render(S.s, S.cam);
  }
  if (fine && !reduce) for (const el of titles) { const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) continue;
    const cy = (r.top + r.height / 2) / vh * 2 - 1; el.style.setProperty('--rx', (-(my - cy) * 6).toFixed(2) + 'deg'); el.style.setProperty('--ry', (mx * 8).toFixed(2) + 'deg'); }
  if (!reduce && (visible || fxAlive)) request();
}
let visible = true;
new IntersectionObserver(es => { visible = es[0].isIntersecting; canvas.style.visibility = visible ? 'visible' : 'hidden'; if (visible) request(); }).observe(root);
function request(){ if (!queued) { queued = true; requestAnimationFrame(frame); } }
addEventListener('resize', () => { size(); request(); });
if (reduce) addEventListener('scroll', request, {passive: true});
request();
  }
  function load() {
    if (window.THREE) return start();
    var s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    s.onload = start; s.onerror = function () {};
    document.head.appendChild(s);
  }
  if (!('IntersectionObserver' in window)) return load();
  var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); load(); } }, {rootMargin: '900px 0px'});
  io.observe(root);
})();
