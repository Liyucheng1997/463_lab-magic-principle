// 剧场舞台：幕布、木地板、追光、工作灯、后期与镜头。
// 同一座剧场有两种景别：
//   stage —— 大型幻术，地板在 y = 0，1 单位约 0.55 米
//   table —— 近景手法，桌面在 y = 0，1 单位约 0.12 米（剧场整体放大并下沉）
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import * as M from './mats.js';
import * as T from './textures.js';
import { drape } from './cloth.js';
import { clamp, mix } from './sculpt.js';

export const TABLE_SCALE = 4.6, TABLE_DROP = -6.6;

// ---------- 环境反射：暗厅里的几块柔光箱，金属才有明暗分明的高光 ----------
function makeEnv(renderer) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(20, 14, 20), new THREE.MeshBasicMaterial({ color: 0x15100f, side: THREE.BackSide }));
  s.add(room);
  const panel = (x, y, z, w, h, color, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(2, 6.5, 3, 7, 4, 0xfff0dc, 9);
  panel(-8, 3, 5, 2.2, 7, 0xffe2bf, 6);
  panel(8.5, 2.5, 3, 1.6, 7, 0xd8e6ff, 6);
  panel(-6, 4, -8, 3, 5, 0x9dbdff, 3.2);
  panel(6, 4, -8, 3, 5, 0xffb98a, 3);
  panel(0, 1.5, 9.5, 13, 4, 0xffe9d2, 2.4);
  panel(0, -6.6, 0, 16, 16, 0x5a2f1c, 0.7);
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return t;
}

function buildTheatre() {
  const g = new THREE.Group();
  const f = T.wood('floor', { planks: 8, base: [104, 62, 36] });
  const floorMat = new THREE.MeshPhysicalMaterial({ map: M.rep(f.map, 13, 5), normalMap: M.rep(f.normalMap, 13, 5), roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.5 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 20), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 2;
  floor.receiveShadow = true;
  g.add(floor);

  const red = () => M.velvet(0x7d0a14, { rx: 26, ry: 12, side: THREE.DoubleSide });
  const back = new THREE.Group();
  const c1 = new THREE.Mesh(drape({ w: 17, h: 8.2, folds: 25, depth: 0.17, seg: 520 }), red());
  c1.position.set(0, 0.02, -4.2);
  back.add(c1);
  const hem = new THREE.Mesh(drape({ w: 17, h: 0.16, folds: 25, depth: 0.17, seg: 520, full: 8.2, y0: 0.18 }), M.gold({ side: THREE.DoubleSide, normalMap: M.rep(T.braidNormal(), 120, 1), roughness: 0.4, envMapIntensity: 1.4 }));
  hem.position.set(0, 0.02, -4.185);
  back.add(hem);
  g.add(back);

  // 侧幕
  const wings = new THREE.Group();
  for (const s of [-1, 1]) for (const [x, z] of [[6.6, -2.4], [7.6, 0]]) {
    const m = new THREE.Mesh(drape({ w: 3.4, h: 8.2, folds: 7, depth: 0.17, seg: 120 }), red());
    m.position.set(s * x, 0.02, z);
    m.rotation.y = -s * 0.35;
    wings.add(m);
  }
  g.add(wings);

  // 檐幕：弧形垂边 + 金色流苏
  const scallop = (u) => 0.42 * Math.abs(Math.sin(u * Math.PI * 7)) ** 0.7;
  const val = new THREE.Mesh(drape({ w: 17, h: 1.7, folds: 42, depth: 0.1, seg: 640, lower: scallop }), red());
  val.position.set(0, 6.2, -3.4);
  const fringe = new THREE.Mesh(drape({ w: 17, h: 0.2, folds: 42, depth: 0.1, seg: 640, lower: scallop, upper: scallop }), M.gold({ side: THREE.DoubleSide, normalMap: M.rep(T.braidNormal(), 200, 1), roughness: 0.4 }));
  fringe.position.set(0, 6.05, -3.39);
  wings.add(val, fringe);

  // 脚灯
  const lamps = new THREE.Group();
  const shellGeo = new THREE.SphereGeometry(0.16, 20, 12, 0, Math.PI, 0, Math.PI / 2);
  const bulbGeo = new THREE.SphereGeometry(0.055, 14, 10);
  const shellMat = M.brass({ side: THREE.DoubleSide }), bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffdca0).multiplyScalar(3) });
  for (let i = -5; i <= 5; i++) {
    const a = new THREE.Mesh(shellGeo, shellMat), b = new THREE.Mesh(bulbGeo, bulbMat);
    a.position.set(i * 1.15, 0, 4.6); b.position.set(i * 1.15, 0.06, 4.55);
    lamps.add(a, b);
  }
  g.add(lamps);
  g.userData = { floor, back, wings, lamps };
  return g;
}

/** 近景魔术桌：绒面、金线压边、垂褶桌裙 */
export function buildTable({ a = 4.9, b = 2.3, cz = 0.85, top = 0x07291d, skirt = 0x1c070d, h = 4 } = {}) {
  const g = new THREE.Group();
  const N = 420, pw = 4.2;
  const edge = (t, k = 1) => {
    const c = Math.cos(t), s = Math.sin(t);
    return [a * k * Math.sign(c) * Math.abs(c) ** (2 / pw), cz + b * k * Math.sign(s) * Math.abs(s) ** (2 / pw)];
  };
  // 按弧长取点，褶皱才会沿桌边均匀分布
  const acc = [0], K = 2400;
  for (let i = 1, p = edge(0); i <= K; i++) { const q = edge((i / K) * Math.PI * 2); acc.push(acc[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); p = q; }
  const arc = (u) => { const L = u * acc[K]; let lo = 0, hi = K; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (acc[m] < L) lo = m; else hi = m; } return ((lo + (L - acc[lo]) / (acc[hi] - acc[lo] || 1)) / K) * Math.PI * 2; };
  // 桌面
  const shape = new THREE.Shape(Array.from({ length: N }, (_, i) => { const [x, z] = edge((i / N) * Math.PI * 2); return new THREE.Vector2(x, -z); }));
  const topGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4 });
  topGeo.rotateX(-Math.PI / 2);
  topGeo.translate(0, -0.21, 0);
  const topMesh = new THREE.Mesh(topGeo, M.velvet(top, { rx: 1.6, ry: 1.6, sheen: 0.22 }));
  topMesh.receiveShadow = true;
  g.add(topMesh);
  // 压边金绳
  const pts = Array.from({ length: 160 }, (_, i) => { const [x, z] = edge(arc(i / 160), 1.014); return new THREE.Vector3(x, -0.07, z); });
  const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 700, 0.062, 10, true), M.gold({ normalMap: M.rep(T.braidNormal(), 130, 1), roughness: 0.34 }));
  cord.castShadow = cord.receiveShadow = true;
  g.add(cord);
  // 桌裙：越往下褶越深
  const ring = (y0, y1, rows, extra = 0) => {
    const U = 1100, pos = [], uv = [], ix = [];
    for (let j = 0; j <= rows; j++) {
      const v = j / rows, y = mix(y0, y1, v), dep = clamp((-0.12 - y) / h);
      for (let i = 0; i <= U; i++) {
        const t = (i / U) * Math.PI * 2;
        const fold = Math.sin(t * 64 + Math.sin(t * 7) * 1.8) * 0.62 + Math.sin(t * 31 + Math.sin(t * 3)) * 0.38;
        const o0 = arc(i / U), [ex, ez] = edge(o0), [fx, fz] = edge(o0 + 0.002), l = Math.hypot(fx - ex, fz - ez) || 1;
        const out = extra + 0.07 + dep * 0.16 + fold * (0.035 + dep * 0.11);
        const x = ex + ((fz - ez) / l) * out, z = ez - ((fx - ex) / l) * out;
        pos.push(x, y, z); uv.push((i / U) * 26, v * (y0 - y1));
        if (i < U && j < rows) { const o = j * (U + 1) + i; ix.push(o, o + 1, o + U + 1, o + 1, o + U + 2, o + U + 1); }
      }
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    q.setIndex(ix); q.computeVertexNormals();
    return q;
  };
  const sk = new THREE.Mesh(ring(-0.12, -h, 26), M.velvet(skirt, { rx: 1, ry: 1, sheen: 0.5, side: THREE.DoubleSide }));
  sk.receiveShadow = true;
  const fr = new THREE.Mesh(ring(-0.13, -0.42, 2, 0.025), M.gold({ side: THREE.DoubleSide, normalMap: M.rep(T.braidNormal(), 6, 1.6), roughness: 0.42, color: 0xffc45e, envMapIntensity: 1.5 }));
  g.add(sk, fr);
  g.userData = { top: topMesh, skirt: sk, mats: [topMesh.material, sk.material] };
  return g;
}

function beam(color) {
  const geo = new THREE.CylinderGeometry(0.12, 1, 1, 48, 1, true);
  geo.translate(0, -0.5, 0);
  geo.rotateX(-Math.PI / 2); // 轴向 +z
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(color) }, k: { value: 0.1 } },
    vertexShader: 'varying float vz; varying vec3 vn, vp; void main(){ vz = uv.y; vec4 m = modelViewMatrix*vec4(position,1.); vp = m.xyz; vn = normalMatrix*normal; gl_Position = projectionMatrix*m; }',
    fragmentShader: 'uniform vec3 c; uniform float k; varying float vz; varying vec3 vn, vp; void main(){ float f = abs(dot(normalize(vn), normalize(vp))); gl_FragColor = vec4(c, k*pow(clamp(f,0.,1.),2.2)*pow(clamp(vz,0.,1.),1.6)); }',
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 5;
  return m;
}

export function createStage(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060506);
  scene.environment = makeEnv(renderer);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 160);
  camera.position.set(0, 5, 14);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, maxPolarAngle: Math.PI / 2 + 0.02, minDistance: 2.2, maxDistance: 30, enablePan: false });

  // ---------- 布光 ----------
  const hemi = new THREE.HemisphereLight(0xffe9d6, 0x2a1512, 0.3);
  const key = new THREE.SpotLight(0xffe4c2, 1, 0, 0.5, 0.55, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 3.2;
  key.shadow.bias = -0.0004;
  const rimL = new THREE.SpotLight(0x8fb4ff, 1, 0, 0.7, 0.8, 0);
  const rimR = new THREE.SpotLight(0xffa36b, 1, 0, 0.7, 0.8, 0);
  const fill = new THREE.DirectionalLight(0xffeedd, 0.3);
  const curtainWash = new THREE.SpotLight(0xff7a5a, 1, 0, 0.9, 1, 0);
  const work = new THREE.DirectionalLight(0xeaf2ff, 0);
  for (const l of [key, rimL, rimR, fill, curtainWash, work]) scene.add(l, l.target);
  scene.add(hemi);

  const theatre = buildTheatre();
  scene.add(theatre);
  const stock = buildTable();
  scene.add(stock);

  const beams = [beam(0xffdcae), beam(0x9fc0ff), beam(0xffb48a)];
  beams.forEach((b) => scene.add(b));

  // 浮尘
  const DN = 260, dp = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) dp.set([T.rnd(-1, 1), T.rnd(0, 1), T.rnd(-1, 1)], i * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: T.glow(), size: 0.05, transparent: true, opacity: 0.4, depthWrite: false, color: 0xffe2bd, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // ---------- 后期 ----------
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.22, 0.55, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const finish = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, v: { value: 1 }, t: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float v, t; varying vec2 u;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec4 c = texture2D(tDiffuse, u); vec2 q = u - .5;
        c.rgb *= mix(1., smoothstep(.95, .25, length(q*vec2(1.05,1.1))), .55*v);
        c.rgb += (h(u*900.+t) - .5)*.018; gl_FragColor = c; }`,
  });
  composer.addPass(finish);

  // ---------- 场景切换 ----------
  let cfg = {}, unit = 1, base = 0;
  const L = { key: 3.6, rim: 2.2, hemi: 0.32, env: 0.5, wash: 0.55, beam: 0.05 };
  function setSet({ set = 'table', table = true, back = true, light = {} } = {}) {
    cfg = { set, light };
    const T_ = set === 'table', none = set === 'none';
    controls.maxDistance = none ? 60 : 30;
    unit = T_ ? 1.35 : 1;
    base = T_ ? TABLE_DROP : 0;
    theatre.visible = !none;
    theatre.scale.setScalar(T_ ? TABLE_SCALE : 1);
    theatre.position.y = base;
    theatre.userData.back.visible = back;
    stock.visible = T_ && table;
    beams.forEach((b) => (b.visible = !none));
    dust.visible = !none;
    dust.scale.set(6 * unit, 6 * unit, 4 * unit);
    const place = (l, p, t) => { l.position.set(...p); l.target.position.set(...t); };
    const y = T_ ? 0.8 : 1.4;
    place(key, [4.2 * unit, 11 * unit, 9 * unit], [0, y, 0]);
    key.angle = T_ ? 0.42 : 0.5;
    Object.assign(key.shadow.camera, { near: 4, far: 40 });
    key.shadow.normalBias = 0.018;
    place(rimL, [-7 * unit, 7.5 * unit, -3.6 * unit], [0, y, 0]);
    place(rimR, [7 * unit, 6.5 * unit, -3.6 * unit], [0, y, 0]);
    place(fill, [-5, 4, 8], [0, y, 0]);
    place(work, [-3, 9, 6], [0, y, 0]);
    const k = T_ ? TABLE_SCALE : 1;
    place(curtainWash, [0, 7.4 * k + base, 1.5 * k], [0, 2.6 * k + base, -4.2 * k]);
    const ends = [[key, 1.9], [rimL, 1.5], [rimR, 1.5]];
    beams.forEach((b, i) => {
      const [l, r] = ends[i];
      b.position.copy(l.position);
      b.lookAt(l.target.position.x, base, l.target.position.z);
      const len = l.position.distanceTo(l.target.position) * 1.12;
      b.scale.set(r * unit * 1.4, r * unit * 1.4, len);
    });
    scene.fog = none ? null : new THREE.Fog(0x060506, 20 * unit, 62 * (T_ ? 1.4 : 1));
    scene.background.set(light.bg ?? 0x060506);
    setBackAlpha(1);
    mood(xk);
  }

  /** 背景幕半透明，露出幕后的机械 */
  function setBackAlpha(a) {
    theatre.userData.back.traverse((o) => { if (o.material) { o.material.transparent = a < 1; o.material.opacity = a; o.material.depthWrite = a >= 1; o.material.needsUpdate = true; } });
  }

  // 表演 = 剧场追光；解密 = 打开工作灯，暗处全亮
  let xk = 0;
  function mood(k) {
    xk = k;
    const o = { ...L, ...cfg.light }, dim = cfg.dim ?? 1;
    key.intensity = o.key * mix(1, 0.75, k) * dim;
    key.color.set(0xffe4c2).lerp(new THREE.Color(0xffffff), k * 0.8);
    rimL.intensity = o.rim * mix(1, 0.6, k) * dim;
    rimR.intensity = o.rim * 0.8 * mix(1, 0.6, k) * dim;
    hemi.intensity = mix(o.hemi, 1.0, k);
    fill.intensity = mix(0.35, 0.6, k) * dim;
    work.intensity = k * 0.9;
    curtainWash.intensity = mix(o.wash, o.wash * 1.6 + 0.5, k);
    scene.environmentIntensity = mix(o.env, 0.72, k);
    beams.forEach((b, i) => (b.material.uniforms.k.value = o.beam * (i ? 0.7 : 1) * (1 - 0.8 * k) * dim));
    dust.material.opacity = 0.4 * (1 - 0.7 * k);
    finish.uniforms.v.value = 1 - 0.75 * k;
    bloom.strength = mix(0.22, 0.12, k);
  }
  /** 并行编译当前场景的全部着色器，避免第一帧卡住 */
  async function warm() {
    const old = renderer.getRenderTarget();
    renderer.setRenderTarget(composer.renderTarget1);
    const job = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(old);
    await job;
  }
  /** 魔术自己压暗 / 提亮舞台灯（0~1+） */
  function setDim(v) { if (cfg.dim !== v) { cfg.dim = v; mood(xk); } }

  // 顶栏和解说卡占掉的地方不算数：画面中心对准剩下那块的中心，不够高就拉远
  const inset = { top: 0, bottom: 0, right: 0, cur: 0, curX: 0 };
  function applyInset() {
    const w = container.clientWidth, h = container.clientHeight;
    camera.setViewOffset(w, h, inset.curX, inset.cur, w, h);
  }
  function setInsets(top, bottom, right = 0) { Object.assign(inset, { top, bottom, right }); }
  const roomFor = () => clamp((container.clientHeight - inset.top - inset.bottom) / container.clientHeight, 0.35, 1);

  // ---------- 尺寸与画质 ----------
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 52 : 36;
    applyInset();
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();
  let last = 0, slow = 0;
  function adapt() {
    const n = performance.now(), d = n - last;
    last = n;
    if (d > 200) return;
    slow = d > 34 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 50 && renderer.getPixelRatio() > 1) {
      slow = 0;
      renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() - 0.5));
      resize();
    }
  }

  // ---------- 镜头：绕目标沿球面飞，不穿模 ----------
  let fly = null;
  const v = new THREE.Vector3(), sph = new THREE.Spherical();
  let touched = false; // 用户自己转过镜头
  function flyTo({ pos, target, wide = 0.42, tall = 0.88 }, dur = 1.3) {
    touched = false;
    // 窗口太窄时按比例拉远；wide 是这个镜头需要的水平半视角（正切值）
    const k = Math.max(1, wide / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect), tall / roomFor());
    const q1 = new THREE.Vector3(...target);
    const from = new THREE.Spherical().setFromVector3(v.copy(camera.position).sub(controls.target));
    const to = new THREE.Spherical().setFromVector3(v.set(...pos).sub(q1).multiplyScalar(k));
    let d = to.theta - from.theta;
    d = (((d + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    fly = { t: 0, dur, from, to, d, q0: controls.target.clone(), q1 };
    if (!dur) { fly.t = 1; step(0); }
  }
  function step(dt) {
    fly.t = Math.min(1, fly.t + (fly.dur ? dt / fly.dur : 1));
    const k = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2;
    controls.target.lerpVectors(fly.q0, fly.q1, k);
    sph.set(mix(fly.from.radius, fly.to.radius, k), mix(fly.from.phi, fly.to.phi, k), fly.from.theta + fly.d * k);
    camera.position.setFromSpherical(sph).add(controls.target);
    if (fly.t >= 1) fly = null;
  }
  renderer.domElement.addEventListener('pointerdown', () => { fly = null; touched = true; });
  renderer.domElement.addEventListener('wheel', () => { fly = null; touched = true; }, { passive: true });

  let clock = 0;
  function render(dt) {
    clock += dt;
    adapt();
    if (fly) step(dt);
    const goal = (inset.bottom - inset.top) / 2;
    if (Math.abs(goal - inset.cur) + Math.abs(inset.right / 2 - inset.curX) > 0.3) {
      const q = Math.min(1, dt * 6);
      inset.cur += (goal - inset.cur) * q;
      inset.curX += (inset.right / 2 - inset.curX) * q;
      applyInset();
    }
    controls.update();
    if (dust.visible) {
      for (let i = 0; i < DN; i++) {
        dp[i * 3 + 1] += dt * (0.006 + (i % 7) * 0.0016);
        if (dp[i * 3 + 1] > 1) dp[i * 3 + 1] = 0;
      }
      dustGeo.attributes.position.needsUpdate = true;
      dust.rotation.y = clock * 0.01;
    }
    finish.uniforms.t.value = clock % 10;
    composer.render();
  }

  return { scene, camera, controls, renderer, composer, theatre, stock, flyTo, render, setSet, mood, setDim, setBackAlpha, warm, key, get touched() { return touched; }, setInsets, settle: () => { inset.cur = (inset.bottom - inset.top) / 2; inset.curX = inset.right / 2; applyInset(); if (fly) { fly.t = 1; step(0); } }, isFlying: () => !!fly };
}
