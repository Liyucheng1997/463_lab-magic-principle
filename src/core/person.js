// 人物：以米为单位雕刻（身高约 1.7），使用处再整体缩放。
// 皮肤、布料、头发分层雕刻，布料是真的“穿”在身体外面，边界干净、有厚度。
import * as THREE from 'three';
import { sculpt, hypot, gate, cached, cone, ell, box, ball, torus, plane, union, cut, both, mirror, inflate, bump, smooth, clamp, mix, fbm, noise3, smin } from './sculpt.js';
import { canvas, tex, heightToNormal, once, rnd } from './textures.js';
import * as M from './mats.js';
import { TONE, WRIST, makeHand } from './hand.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mesh = (g, m) => new THREE.Mesh(g, m);

// ============================================================ 头 ============
// 原点在头部中心（两耳之间），脸朝 +z
function headSDF(male) {
  const jw = male ? 1.02 : 0.88, ch = male ? 1.25 : 0.95;
  const skull = union(0.03,
    ell([0, 0.042, -0.016], [0.0745, 0.082, 0.094]),
    ell([0, 0.03, 0.03], [0.063, 0.062, 0.058]),
  );
  const face = union(0.045, skull,
    ell([0, -0.035, 0.022], [0.058 * jw, 0.075, 0.066]),
    cone([0, -0.094, 0.058], [0, -0.09, 0.05], 0.021 * ch, 0.024 * ch),
    mirror(cone([0.047 * jw, -0.046, 0.0], [0.015, -0.094, 0.05], 0.021, 0.0165)),
    mirror(ell([0.038, -0.024, 0.055], [0.025, 0.021, 0.021])),
  );
  const brow = mirror(union(0.01, cone([0.012, 0.027, 0.083], [0.034, 0.033, 0.077], 0.0075 * (male ? 1.2 : 0.8), 0.007), cone([0.034, 0.033, 0.077], [0.054, 0.024, 0.056], 0.007, 0.005)));
  const socket = mirror(ell([0.032, 0.0085, 0.094], [0.02, 0.0125, 0.0155], [0, 0.3, 0]));
  const gb = (f, lo, hi) => gate(f, lo, hi, 0.022);
  const f1 = cut(0.018, union(0.02, face, gb(brow, [-0.06, 0.012, 0.045], [0.06, 0.045, 0.095])), gb(socket, [-0.055, -0.006, 0.075], [0.055, 0.024, 0.112]));
  const nw = male ? 1.12 : 0.92;
  const nose = union(0.011,
    cone([0, 0.024, 0.081], [0, -0.004, 0.0925], 0.0055, 0.0065), cone([0, -0.004, 0.0925], [0, -0.0265, 0.1035], 0.0065, 0.0085 * nw),
    mirror(ell([0.0105 * nw, -0.0315, 0.0925], [0.0068, 0.0065, 0.0095])),
    cone([0, -0.034, 0.098], [0, -0.04, 0.086], 0.004, 0.005),
  );
  const f2 = union(0.012, f1, gb(nose, [-0.022, -0.046, 0.075], [0.022, 0.032, 0.114]));
  const f3 = cut(0.004, f2, gate(mirror(ell([0.0062, -0.0385, 0.0965], [0.0027, 0.0028, 0.0045])), [-0.01, -0.044, 0.09], [0.01, -0.034, 0.102]));
  // 眼睑：包住眼球再切出眼裂
  const lidO = mirror(ell([0.0315, 0.0065, 0.0705], [0.0168, 0.0152, 0.0158]));
  const slit = mirror((x, y, z) => {
    const u = (x - 0.0315) / 0.0142, a = 1 - u * u;
    const top = 0.0064 + 0.0037 * a + 0.0008 * u, bot = 0.0064 - 0.0031 * a + 0.0008 * u;
    return Math.max((y - top), (bot - y), 0.072 - z, Math.abs(u) * 0.0142 - 0.0142) ;
  });
  const f4 = union(0.007, f3, gb(lidO, [-0.05, -0.01, 0.054], [0.05, 0.023, 0.087]));
  // 嘴
  const m = 0.027 * (male ? 1.02 : 0.95), full = male ? 0.8 : 1.12;
  const upper = mirror(union(0.004, cone([0.0035, -0.0585, 0.0905], [m * 0.55, -0.0608, 0.0855], 0.0044 * full, 0.0036 * full), cone([m * 0.55, -0.0608, 0.0855], [m, -0.0635, 0.0745], 0.0036 * full, 0.0016)));
  const lower = mirror(union(0.004, cone([0, -0.0698, 0.0885], [m * 0.5, -0.0688, 0.0845], 0.0056 * full, 0.0046 * full), cone([m * 0.5, -0.0688, 0.0845], [m * 0.96, -0.0642, 0.0745], 0.0046 * full, 0.0016)));
  const muzzle = ell([0, -0.06, 0.066], [0.031, 0.026, 0.021]);
  const lipB = [[-0.032, -0.08, 0.07], [0.032, -0.05, 0.097]];
  const f5 = union(0.0045, union(0.02, f4, gb(muzzle, [-0.031, -0.086, 0.045], [0.031, -0.034, 0.087])), gb(upper, ...lipB), gb(lower, ...lipB));
  const crease = (x, y, z) => (z < 0.07 || y > -0.055 || y < -0.072 || Math.abs(x) > m ? 0 : 0.0022 * Math.exp(-(((y + 0.0637 + 0.0012 * Math.cos(x * 180)) / 0.0018) ** 2)));
  const f6 = bump(f5, crease);
  const philtrum = cone([0, -0.045, 0.0995], [0, -0.053, 0.0975], 0.0022, 0.0026);
  const f7 = cut(0.006, f6, philtrum);
  // 耳
  const ear = mirror(union(0.006,
    cut(0.004, ell([0.0765, -0.002, -0.012], [0.0075, 0.03, 0.018], [0, -0.35, 0.1]), ell([0.0845, 0.002, -0.008], [0.006, 0.02, 0.0105], [0, -0.35, 0.1])),
    ell([0.0755, -0.027, -0.004], [0.006, 0.008, 0.007])));
  const f8 = union(0.008, f7, gb(ear, [-0.088, -0.038, -0.034], [0.088, 0.03, 0.01]));
  const neck = union(0.03,
    cone([0, -0.07, -0.018], [0, -0.2, -0.034], male ? 0.056 : 0.045, male ? 0.06 : 0.047),
    mirror(cone([0.045, -0.055, -0.02], [0.012, -0.19, 0.005], 0.012, 0.012)),
    ...(male ? [ell([0, -0.135, 0.03], [0.012, 0.014, 0.012])] : []),
  );
  const all = union(0.03, f8, neck);
  return (x, y, z) => Math.max(-slit(x, y, z), all(x, y, z), -0.215 - y);
}

/** 面部彩妆：沿 z 正投影的贴图 */
const FACE = { x: 0.2, y: 0.34, cy: -0.06 };
const faceMap = (male) => once('face' + male, () => tex(canvas(1024, 1740, (g, W, H) => {
  const X = (x) => (x / FACE.x + 0.5) * W, Y = (y) => (0.5 - (y - FACE.cy) / FACE.y) * H, S = W / FACE.x;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  const spot = (x, y, rx, ry, col, rot = 0) => {
    for (const s of [-1, 1]) {
      g.save(); g.translate(X(s * x), Y(y)); g.rotate(s * rot); g.scale(rx * S, ry * S);
      const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      r.addColorStop(0, col); r.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = r; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
      if (!x) break;
    }
  };
  spot(0.041, -0.027, 0.03, 0.024, male ? 'rgba(214,110,84,.3)' : 'rgba(232,92,92,.42)');
  spot(0, -0.03, 0.017, 0.013, 'rgba(210,100,80,.28)');
  spot(0, -0.1, 0.022, 0.016, 'rgba(210,110,90,.16)');
  if (!male) spot(0.033, 0.018, 0.022, 0.012, 'rgba(150,70,70,.5)', 0.1);
  else spot(0, -0.082, 0.062, 0.05, 'rgba(92,84,88,.2)');
  // 眉
  for (const s of [-1, 1]) {
    for (let i = 0; i < 260; i++) {
      const u = rnd(), th = (male ? 0.0042 : 0.0026) * (u < 0.15 ? 0.6 + u * 2.6 : 1 - (u - 0.15) * 0.9);
      const x = 0.0135 + u * 0.039, y = 0.0275 + 0.0085 * Math.sin(Math.min(1, u * 1.45) * 1.7) - (u > 0.7 ? (u - 0.7) * 0.014 : 0) + rnd(-th, th);
      g.strokeStyle = `rgba(${male ? '34,24,20' : '58,34,24'},${rnd(0.35, 0.8)})`; g.lineWidth = rnd(1.4, 2.6);
      g.beginPath(); g.moveTo(X(s * x), Y(y)); g.lineTo(X(s * (x + 0.0042)), Y(y + 0.0018 * (1 - u * 1.6))); g.stroke();
    }
    // 眼线与睫毛
    const lid = (u, top) => { const a = 1 - u * u; return 0.0064 + (top ? 0.0037 * a : -0.0031 * a) + 0.0008 * u; };
    for (const top of [true, false]) {
      g.strokeStyle = top ? 'rgba(20,10,10,.95)' : 'rgba(70,35,30,.5)'; g.lineWidth = top ? (male ? 5 : 10) : 3.5; g.lineCap = 'round';
      g.beginPath();
      for (let u = -1; u <= (top && !male ? 1.18 : 1.001); u += 0.08) g.lineTo(X(s * (0.0315 + u * 0.0148)), Y((u > 1 ? lid(1, top) + (u - 1) * 0.012 : lid(u, top)) + (top ? 0.0007 : -0.0004)));
      g.stroke();
    }
    g.strokeStyle = 'rgba(120,60,50,.4)'; g.lineWidth = 3; g.beginPath();
    for (let u = -0.9; u <= 1; u += 0.1) g.lineTo(X(s * (0.0315 + u * 0.0155)), Y(lid(u, true) + 0.0042)); g.stroke();
  }
  // 唇
  const m = 0.027 * (male ? 1.02 : 0.95), h = male ? 0.75 : 1.05;
  g.fillStyle = male ? 'rgba(186,92,80,.62)' : 'rgba(196,18,44,.9)';
  g.filter = 'blur(1.5px)';
  g.beginPath(); g.moveTo(X(-m), Y(-0.0637));
  g.quadraticCurveTo(X(-m * 0.5), Y(-0.0575 + 0.001 * h), X(-0.0042), Y(-0.0535 - 0.0006 / h)); g.quadraticCurveTo(X(0), Y(-0.0558), X(0.0042), Y(-0.0535 - 0.0006 / h));
  g.quadraticCurveTo(X(m * 0.5), Y(-0.0575 + 0.001 * h), X(m), Y(-0.0637));
  g.quadraticCurveTo(X(m * 0.55), Y(-0.0755 * (0.97 + 0.03 * h)), X(0), Y(-0.0768 * (0.97 + 0.03 * h))); g.quadraticCurveTo(X(-m * 0.55), Y(-0.0755 * (0.97 + 0.03 * h)), X(-m), Y(-0.0637));
  g.fill(); g.filter = 'none';
  g.strokeStyle = 'rgba(70,8,16,.7)'; g.lineWidth = 3.5; g.beginPath();
  for (let x = -m; x <= m; x += m / 12) g.lineTo(X(x), Y(-0.0637 - 0.0012 * Math.cos(x * 180))); g.stroke();
}), { srgb: true, wrap: false }));

const irisMap = () => once('iris', () => tex(canvas(512, 256, (g, W, H) => {
  // SphereGeometry 的 u=0.25 对应 +z
  g.fillStyle = '#f3eeea'; g.fillRect(0, 0, W, H);
  const cx = W * 0.25, cy = H / 2, R = 39;
  for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(200,80,70,${rnd(0.05, 0.2)})`; g.beginPath(); const a = rnd(6.28); g.moveTo(cx + Math.cos(a) * 70, cy + Math.sin(a) * 70); g.lineTo(cx + Math.cos(a + 0.1) * 40, cy + Math.sin(a + 0.1) * 40); g.stroke(); }
  const r = g.createRadialGradient(cx, cy, 10, cx, cy, R);
  r.addColorStop(0, '#6b3f1d'); r.addColorStop(0.55, '#4a2a14'); r.addColorStop(0.9, '#1f1008'); r.addColorStop(1, 'rgba(31,16,8,0)');
  g.fillStyle = r; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  for (let i = 0; i < 60; i++) { const a = rnd(6.28); g.strokeStyle = `rgba(190,130,70,${rnd(0.1, 0.4)})`; g.lineWidth = 1; g.beginPath(); g.moveTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16); g.lineTo(cx + Math.cos(a) * 33, cy + Math.sin(a) * 33); g.stroke(); }
  g.fillStyle = '#050303'; g.beginPath(); g.arc(cx, cy, 15, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(cx + 10, cy - 11, 5, 0, 7); g.fill();
}), { srgb: true }));

const hairNormal = () => once('hairN', () => tex(heightToNormal(canvas(512, 512, (g, w) => {
  g.fillStyle = '#777'; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 1500; i++) {
    const v = rnd(20, 235) | 0, x = rnd(w);
    g.strokeStyle = `rgba(${v},${v},${v},${rnd(0.2, 0.7)})`; g.lineWidth = rnd(0.6, 3);
    g.beginPath(); g.moveTo(x, -5); g.bezierCurveTo(x + rnd(-6, 6), w * 0.3, x + rnd(-6, 6), w * 0.7, x, w + 5); g.stroke();
  }
}), 2.4)));

const skinTone = (x, y, z, nx, ny, nz) => {
  const r = clamp(0.16 + 0.2 * fbm(x * 40, y * 40, z * 40, 2));
  return [mix(TONE.base[0], TONE.red[0], r), mix(TONE.base[1], TONE.red[1], r), mix(TONE.base[2], TONE.red[2], r)];
};

function hairGeo(style) {
  const sk = ell([0, 0.042, -0.016], [0.0745, 0.082, 0.094]);
  const uvAng = (x, y, z) => [Math.atan2(x - 0.018, y - 0.02) * 0.95, z * 4];
  if (style === 'short') {
    const cap = inflate(sk, 0.0105);
    const line = (x, y, z) => { // 发际线：额头高、鬓角低、后颈更低
      const a = Math.atan2(Math.abs(x), z + 0.01);
      const y0 = mix(0.078 - 0.012 * smooth(0.35, 0, a), -0.012, smooth(0.5, 1.15, a)) + mix(0, -0.075, smooth(1.5, 2.3, a));
      return (y0 - y) * 0.75;
    };
    const part = (x, y, z) => 0.0035 * Math.exp(-(((x - 0.034) / 0.004) ** 2)) * smooth(0.05, 0.09, y);
    const f = (x, y, z) => Math.max(cap(x, y, z) + part(x, y, z) - 0.004 * smooth(0.07, 0.12, y) + 0.0012 * Math.sin((x * 0.9 + z * 0.12) * 900 + noise3(x * 60, y * 60, z * 60) * 3), line(x, y, z));
    return sculpt(f, { min: [-0.1, -0.11, -0.135], max: [0.1, 0.16, 0.12], res: 0.0032, ao: 0.012, uv: (x, y, z) => [x * 5 + 0.1 * Math.sin(z * 20), z * 4 - y * 2] });
  }
  // 盘发：侧分刘海 + 发髻
  const cap = inflate(sk, 0.012);
  const line = (x, y, z) => {
    const a = Math.atan2(Math.abs(x), z + 0.01);
    const y0 = mix(0.074 + 0.3 * Math.max(0, 0.03 - Math.abs(x - 0.02)) * 0.4, -0.022, smooth(0.35, 1.2, a)) + mix(0, -0.06, smooth(1.5, 2.3, a));
    return (y0 - y) * 0.7;
  };
  const bun = bump(ell([0, 0.118, -0.082], [0.047, 0.043, 0.045]), (x, y, z) => 0.0016 * Math.sin(Math.atan2(y - 0.118, x) * 7 + (z + 0.08) * 90));
  const lock = mirror(union(0.01, cone([0.052, 0.07, 0.052], [0.075, 0.02, 0.03], 0.012, 0.01), cone([0.075, 0.02, 0.03], [0.079, -0.035, 0.022], 0.009, 0.0035)));
  const f = union(0.012, (x, y, z) => Math.max(cap(x, y, z) + 0.0007 * Math.sin(Math.atan2(x - 0.018, y - 0.02) * 58 + z * 40), line(x, y, z)), bun, lock);
  return sculpt(f, { min: [-0.1, -0.1, -0.14], max: [0.1, 0.18, 0.12], res: 0.0032, ao: 0.012, uv: uvAng });
}

/** 一颗完整的头（含脖子）。male 决定五官和发型 */
export function makeHead({ male = false, hair = 0x2a1710, bald = false, moustache = male } = {}) {
  const g = new THREE.Group();
  const geo = cached('head' + male, () => sculpt(headSDF(male), {
    min: [-0.1, -0.22, -0.13], max: [0.1, 0.135, 0.125], res: 0.0026, ao: 0.016, slack: 2,
    color: skinTone, uv: (x, y, z, nx, ny, nz) => (z > 0.0 ? [x / FACE.x + 0.5, (y - FACE.cy) / FACE.y + 0.5] : [0.01, 0.01]),
  }));
  const sk = M.skin({ map: faceMap(male), normalMap: null, roughness: male ? 0.55 : 0.48 });
  g.add(mesh(geo, sk));
  const eyeM = new THREE.MeshPhysicalMaterial({ map: irisMap(), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 });
  const eg = cached('eye', () => new THREE.SphereGeometry(0.0138, 32, 24));
  const eyes = [-1, 1].map((s) => { const e = mesh(eg, eyeM); e.position.set(s * 0.0315, 0.0065, 0.0705); g.add(e); return e; });
  const mats = [sk, eyeM];
  if (!bald) {
    const hm = new THREE.MeshPhysicalMaterial({ color: hair, vertexColors: true, roughness: 0.42, sheen: 0.5, sheenColor: new THREE.Color(0xb08060), sheenRoughness: 0.35, normalMap: M.rep(hairNormal(), 1, 1), normalScale: new THREE.Vector2(0.8, 0.8) });
    g.add(mesh(cached('hair' + male, () => hairGeo(male ? 'short' : 'bun')), hm));
    mats.push(hm);
    if (moustache) {
      const st = cached('stache', () => sculpt(mirror(bump(union(0.004, cone([0.003, -0.0485, 0.0955], [0.02, -0.0545, 0.0875], 0.003, 0.0034), cone([0.02, -0.0545, 0.0875], [0.036, -0.055, 0.0745], 0.0034, 0.0022), cone([0.036, -0.055, 0.0745], [0.046, -0.046, 0.068], 0.0022, 0.0008)), () => 0)), { min: [-0.052, -0.065, 0.058], max: [0.052, -0.038, 0.106], res: 0.0009, ao: 0.004 }));
      g.add(mesh(st, hm));
    }
  }
  g.userData = { mats, eyes, skin: sk };
  return g;
}

/** 高礼帽：原点在帽圈内的头顶佩戴线，开口朝下 */
export function makeTopHat({ silk = 0x0c0c10, band = 0x7d0a14 } = {}) {
  const g = new THREE.Group();
  const prof = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
  const body = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(prof([[0.0915, 0.002], [0.088, 0.03], [0.0855, 0.07], [0.0875, 0.115], [0.095, 0.15]])).getPoints(30).concat(prof([[0.0945, 0.1535], [0.09, 0.155], [0, 0.155]])), 80), M.satin(silk, { roughness: 0.3, side: THREE.DoubleSide }));
  const brimPts = [[0.09, 0.0], [0.105, -0.002], [0.125, 0.0], [0.137, 0.008], [0.139, 0.0105], [0.1365, 0.0115], [0.124, 0.004], [0.105, 0.002], [0.0915, 0.004]];
  const brim = new THREE.LatheGeometry(prof(brimPts), 96);
  const p = brim.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = hypot(x, z); p.setY(i, p.getY(i) + smooth(0.1, 0.139, r) * ((x * x) / (r * r) * 0.016 - 0.004)); }
  brim.computeVertexNormals();
  const brimM = mesh(brim, M.satin(silk, { roughness: 0.36, side: THREE.DoubleSide }));
  const bandM = mesh(new THREE.LatheGeometry(prof([[0.0918, 0.004], [0.0893, 0.032]]), 80), M.satin(band, { side: THREE.DoubleSide }));
  const bow = mesh(new THREE.SphereGeometry(1, 20, 12), M.satin(band));
  bow.scale.set(0.004, 0.013, 0.011); bow.position.set(0.0915, 0.018, 0);
  g.add(body, brimM, bandM, bow);
  g.userData = { mats: [body.material, brimM.material, bandM.material, bow.material], body, brim: brimM, band: bandM };
  return g;
}

// ============================================================ 躯干与服装 ============
// 原点在两脚之间的地面；肩高 1.42，胯高 0.9
const wrinkle = (k, f, a) => (x, y, z) => a * fbm(x * f + 7, y * f * k, z * f, 3);

function tailcoat() {
  const chest = union(0.09,
    ell([0, 1.24, -0.005], [0.165, 0.2, 0.108]), ell([0, 1.0, 0.0], [0.145, 0.17, 0.1]),
    mirror(ell([0.112, 1.378, -0.012], [0.078, 0.056, 0.062])), cone([0, 1.36, -0.02], [0, 1.46, -0.03], 0.085, 0.062));
  // 马甲开口露出衬衫
  const deep = (x, y) => Math.abs(x) - mix(0.006, 0.062, smooth(1.12, 1.4, y));
  const coat0 = bump(inflate(chest, 0.013), wrinkle(0.6, 9, 0.009));
  const skirtL = (x, y, z) => { // 燕尾：前短后长
    const w = mix(0.158, 0.2, smooth(1.0, 0.55, y)), t = mix(0.108, 0.125, smooth(1, 0.5, y));
    const d = (hypot(x / w, (z + 0.005) / t) - 1) * t;
    const hemY = z > 0.0 ? mix(0.9, 0.95, smooth(0, 0.1, z)) - 0.05 * smooth(0.02, 0.12, Math.abs(x)) : 0.46;
    return Math.max(d - 0.006 * Math.sin(Math.atan2(x, z) * 9) * smooth(0.95, 0.6, y), y - 1.0, hemY - y);
  };
  const coat = union(0.03, coat0, skirtL);
  const open = (x, y, z) => Math.max(0.0 - z, (Math.abs(x) - mix(0.045, 0.078, smooth(0.95, 1.38, y))) * 0.9);
  const coatF = (x, y, z) => Math.max(coat(x, y, z), -open(x, y, z), 0.45 - y, y - 1.468 + Math.abs(x) * 0.18, Math.min(0.058 - hypot(x, z + 0.022), y - 1.42));
  const vest = (x, y, z) => Math.max(inflate(chest, 0.0045)(x, y, z) , -Math.max(deep(x, y), -z + 0.02), 0.9 - y + Math.abs(x) * 0.25, y - 1.4, Math.abs(x) - 0.13);
  const shirt = (x, y, z) => Math.max(chest(x, y, z), 1.0 - y, y - 1.455, Math.abs(x) - 0.12);
  const lapel = (s) => (x, y, z) => { // 翻领
    const X = x * s, e = mix(0.045, 0.078, smooth(0.95, 1.38, y));
    const w = mix(0.0, 0.058, smooth(1.02, 1.27, y)) * (1 - smooth(1.3, 1.45, y) * 0.55) - 0.012 * smooth(0.012, 0, Math.abs(y - 1.3));
    return Math.max(Math.abs(inflate(chest, 0.0225)(x, y, z) ) - 0.0035, e - 0.006 - X, X - e - w, 1.02 - y, y - 1.455, -z - 0.03);
  };
  return { coatF, vest, shirt, lapels: (x, y, z) => Math.min(lapel(1)(x, y, z), lapel(-1)(x, y, z)) };
}
const torsoUV = (x, y, z) => [Math.atan2(x, z) * 0.16 * 6, y * 6];

/** 魔术师的上身（燕尾服、马甲、领结），不含手臂 */
function makeTuxTorso(full) {
  const g = new THREE.Group();
  const parts = cached('tux', () => {
    const t = tailcoat();
    const o = { min: [-0.24, 0.42, -0.17], max: [0.24, 1.5, 0.17], uv: torsoUV, ao: 0.03 };
    return {
      coat: sculpt(t.coatF, { ...o, res: 0.0068 }), vest: sculpt(t.vest, { ...o, min: [-0.15, 0.86, 0], max: [0.15, 1.42, 0.15], res: 0.005 }),
      shirt: sculpt(t.shirt, { ...o, min: [-0.14, 0.98, -0.12], res: 0.0068 }), lapel: sculpt(t.lapels, { ...o, min: [-0.17, 1.0, -0.05], res: 0.0042, slack: 1.8 }),
    };
  });
  const coat = M.wool(0x15161c, { rx: 4, ry: 4, vertexColors: true }), vest = M.satin(0x6d0b16, { vertexColors: true, roughness: 0.42 });
  const shirt = M.cotton(0xf6f4f0, { rx: 3, ry: 3, vertexColors: true }), lap = M.satin(0x14151b, { vertexColors: true, roughness: 0.28 });
  g.add(mesh(parts.coat, coat), mesh(parts.vest, vest), mesh(parts.shirt, shirt), mesh(parts.lapel, lap));
  // 立领 + 领结 + 纽扣
  const collar = mesh(new THREE.CylinderGeometry(0.0615, 0.066, 0.05, 48, 1, true, 0.42, Math.PI * 2 - 0.84), M.cotton(0xfaf8f4, { side: THREE.DoubleSide }));
  collar.position.set(0, 1.474, -0.025);
  const bowG = cached('bowtie', () => sculpt(union(0.006, mirror(bump(ell([0.034, 0, 0], [0.03, 0.021, 0.011], [0, 0.15, 0]), (x, y, z) => 0.0016 * Math.sin(Math.atan2(y, x) * 14) - 0.009 * smooth(0.03, 0.062, x) * 0)), ell([0, 0, 0.006], [0.0105, 0.012, 0.009])), { min: [-0.07, -0.03, -0.02], max: [0.07, 0.03, 0.024], res: 0.002, ao: 0.008 }));
  const bow = mesh(bowG, M.satin(0xf3f1ec, { vertexColors: true }));
  bow.position.set(0, 1.438, 0.048);
  g.add(collar, bow);
  const bt = M.gold(), bg = cached('button', () => new THREE.SphereGeometry(0.0058, 16, 10));
  for (let i = 0; i < 4; i++) { const b = mesh(bg, bt); b.position.set(0, 1.1 - i * 0.045, 0.1085 - i * 0.002); b.scale.z = 0.5; g.add(b); }
  const mats = [coat, vest, shirt, lap, collar.material, bow.material, bt];
  if (full) {
    const legs = cached('trousers', () => sculpt(bump(union(0.05, ell([0, 0.93, -0.005], [0.145, 0.1, 0.1]),
      mirror(union(0.05, cone([0.082, 0.9, 0], [0.095, 0.5, 0.008], 0.088, 0.064), cone([0.095, 0.5, 0.008], [0.1, 0.05, -0.01], 0.062, 0.058)))), (x, y, z) => 0.006 * fbm(x * 14, y * 16, z * 14) * smooth(1, 0.5, y) + 0.004 * Math.sin(y * 70 + x * 20) * smooth(0.22, 0.06, y)),
      { min: [-0.21, 0.035, -0.13], max: [0.21, 1.04, 0.13], res: 0.0078, ao: 0.03, uv: torsoUV }));
    const tm = M.wool(0x14151a, { rx: 4, ry: 4, vertexColors: true });
    g.add(mesh(legs, tm));
    const sh = makeShoes(false);
    g.add(sh);
    mats.push(tm, ...sh.userData.mats);
  }
  g.userData.mats = mats;
  return g;
}

/** 一双鞋（脚在 ±0.1，脚尖朝 +z）；heel = true 为高跟鞋 */
export function makeShoes(heel, color) {
  const g = new THREE.Group();
  const geo = cached('shoe' + heel, () => heel
    ? sculpt(cut(0.004, union(0.02, cone([0, 0.03, 0.09], [0, 0.055, 0.02], 0.026, 0.028), cone([0, 0.055, 0.02], [0, 0.085, -0.06], 0.026, 0.03), cone([0, 0.075, -0.075], [0, 0.0, -0.075], 0.012, 0.0045), cone([0, 0.025, 0.09], [0, 0.018, 0.135], 0.024, 0.008)), (x, y, z) => Math.max(y - 0.4, hypot(x / 0.022, (y - 0.115 - z * -0.35) / 0.045, (z + 0.01) / 0.075) - 1) * 0.02), { min: [-0.05, -0.01, -0.11], max: [0.05, 0.13, 0.16], res: 0.0028, ao: 0.01 })
    : sculpt(union(0.03, ell([0, 0.035, 0.085], [0.044, 0.032, 0.085]), cone([0, 0.045, -0.03], [0, 0.09, -0.02], 0.042, 0.046), box([0, 0.008, 0.045], [0.042, 0.008, 0.125], 0.008)), { min: [-0.06, -0.004, -0.09], max: [0.06, 0.15, 0.19], res: 0.004, ao: 0.015 }));
  const m = M.lacquer(color ?? (heel ? 0xb80d22 : 0x0b0b0d), { vertexColors: true, roughness: 0.3 });
  for (const s of [-1, 1]) { const a = mesh(geo, m); a.position.set(s * 0.1, 0, -0.01); a.rotation.y = s * 0.12; g.add(a); }
  g.userData.mats = [m];
  return g;
}

// ============================================================ 手臂 IK ============
function sleeveGeo(key, len, r1, r2, rings) {
  return cached('sleeve' + key, () => sculpt(bump(cone([0, 0, 0], [0, 0, len], r1, r2), (x, y, z) => {
    const e = rings === 'fore' ? smooth(len * 0.45, len, z) : smooth(len * 0.5, 0, z);
    const a = Math.atan2(y, x);
    return -0.05 * r1 * Math.sin(z * 60 / len * 0.55 + Math.sin(a * 2 + z * 9 / len) * 1.8) * e - 0.08 * r1 * fbm(x * 9 / len, y * 9 / len, z * 9 / len);
  }), { min: [-r2 * 1.5, -r2 * 1.5, -r1 * 1.4], max: [r2 * 1.5, r2 * 1.5, len + r2 * 1.4], res: len / 62, ao: r1 * 0.5, uv: (x, y, z) => [Math.atan2(y, x) * r1 * 6 / len * 1.4, z * 6 / len * 0.5] }));
}

/**
 * 给一只手接上小臂和上臂。shoulder 为世界坐标，每帧 solve()。
 * 长度以手的局部单位计（手宽约 0.6）。
 */
export function makeArm(hand, shoulder, { color = 0x15161c, scale = 1, bare = false } = {}) {
  const g = new THREE.Group();
  const LF = 2.15, LU = 2.45;
  const wool = M.wool(color, { rx: 1.4, ry: 1.4, vertexColors: true });
  const cuffM = M.cotton(0xfaf8f4, { rx: 1, ry: 1, side: THREE.DoubleSide }), goldM = M.gold();
  const fore = new THREE.Group(), upper = new THREE.Group();
  const cuffPts = [[0.176, 0.02], [0.186, 0.0], [0.205, 0.0], [0.212, 0.02], [0.225, 0.4], [0.2, 0.42]].map(([a, b]) => new THREE.Vector2(a, b));
  const cuff = mesh(new THREE.LatheGeometry(cuffPts, 40), cuffM);
  cuff.rotation.x = Math.PI / 2; cuff.scale.set(1.12, 1, 0.98); cuff.position.z = 0.17;
  const f = mesh(sleeveGeo('fore', LF, 0.245, 0.36, 'fore'), wool);
  f.position.z = 0.36 - 0.0; f.scale.z = (LF - 0.3) / LF;
  // 袖口三粒扣
  for (let i = 0; i < 3; i++) { const b = mesh(cached('sbtn', () => new THREE.SphereGeometry(0.028, 14, 8)), goldM); b.scale.y = 0.45; b.position.set(0.19 * hand.userData.sign, 0.165, 0.42 + i * 0.1); b.rotation.z = -hand.userData.sign * 0.85; fore.add(b); }
  fore.add(cuff, f);
  upper.add(mesh(sleeveGeo('upper', LU, 0.35, 0.4, 'upper'), wool));
  g.add(fore, upper);
  if (bare) g.visible = false;
  const w = V(), s = V(), d = V(), pole = V(), el = V(), q = new THREE.Quaternion(), hq = new THREE.Quaternion(), inv = new THREE.Matrix4(), Z = V(0, 0, 1);
  const side = hand.userData.sign;
  g.userData = {
    mats: [wool, cuffM, goldM],
    solve() {
      const k = hand.scale.x;
      hand.updateMatrix();
      w.copy(WRIST).applyMatrix4(hand.matrix);
      s.copy(shoulder);
      let lf = LF * k, lu = LU * k;
      d.subVectors(s, w);
      const D = d.length(), need = D / (lf + lu) / 0.985;
      const st = need > 1 ? need : 1;
      lf *= st; lu *= st;
      d.normalize();
      // 肘朝外、朝下
      pole.set(side * 0.75, -1, -0.15);
      pole.addScaledVector(d, -pole.dot(d)).normalize();
      const a = (lf * lf - lu * lu + D * D) / (2 * D), h = Math.sqrt(Math.max(0, lf * lf - a * a));
      el.copy(w).addScaledVector(d, a).addScaledVector(pole, h);
      fore.position.copy(w); fore.scale.set(k, k, k * st);
      d.subVectors(el, w).normalize();
      fore.quaternion.setFromUnitVectors(Z, d);
      // 手腕骨骼跟随小臂方向
      hq.copy(hand.quaternion).invert();
      const ld = d.clone().applyQuaternion(hq).negate();
      hand.userData.fore.quaternion.setFromUnitVectors(Z, ld);
      upper.position.copy(el); upper.scale.set(k, k, k * st);
      d.subVectors(s, el).normalize();
      upper.quaternion.setFromUnitVectors(Z, d);
      g.userData.elbow = el;
    },
  };
  return g;
}

/**
 * 魔术师。返回的 group 直接放进场景；hands 传入 makeHand 的结果，手臂自动跟随。
 * unit：1 米等于多少场景单位
 */
export function makeMagician({ unit = 8.33, x = 0, y = 0, z = 0, ry = 0, hands = [], hat = true, full = false } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(unit);
  body.position.set(x, y, z);
  body.rotation.y = ry;
  const torso = makeTuxTorso(full);
  const head = makeHead({ male: true, hair: 0x1a100c });
  head.position.set(0, 1.598, -0.004);
  body.add(torso, head);
  let topHat = null;
  if (hat) { topHat = makeTopHat(); topHat.position.set(0, 0.072, -0.012); topHat.rotation.x = -0.1; topHat.scale.setScalar(1.02); head.add(topHat); }
  g.add(body);
  body.updateMatrixWorld(true);
  const locals = [];
  const arms = hands.map((h) => {
    const lo = V(h.userData.sign * 0.158, 1.355, -0.012), sh = lo.clone().applyMatrix4(body.matrixWorld);
    locals.push([lo, sh]);
    const a = makeArm(h, sh);
    g.add(a);
    return a;
  });
  g.userData = {
    body, head, torso, topHat, arms,
    mats: [...torso.userData.mats, ...head.userData.mats, ...(topHat?.userData.mats ?? [])],
    armMats: arms.flatMap((a) => a.userData.mats),
    solve: () => {
      body.updateMatrix(); // 身体可能在走动，肩膀跟着走
      locals.forEach(([lo, sh]) => sh.copy(lo).applyMatrix4(body.matrix));
      arms.forEach((a) => a.userData.solve());
    },
  };
  return g;
}

// ============================================================ 女助手 ============
/**
 * 整身雕刻的助手。pose 给出关节（米），一次成型，适合静止或整体移动的姿势。
 * 返回 { skin, dress } 两层几何
 */
const STAND = {
  hip: [0, 0.93, 0], chest: [0, 1.24, 0], neck: [0, 1.4, -0.012],
  sh: [0.15, 1.362, -0.012], el: [0.222, 1.12, -0.04], wr: [0.238, 0.9, 0.03],
  hp: [0.082, 0.9, 0], kn: [0.075, 0.5, 0.012], an: [0.07, 0.09, -0.02],
};
/** pose 里带 L/R 前缀的键（如 Lel、Rkn）可单独指定一侧；未指定时左右对称 */
export function assistantGeo(key, pose = {}, { skirt = 0.62, res = 0.0075, sleeves = false, bust = 1, high = 0 } = {}) {
  bust = Math.max(bust, 0.05); // 半径不能为零
  return cached('girl' + key, () => {
    const P = { ...STAND, ...pose };
    const J = (n, s) => P[(s > 0 ? 'R' : 'L') + n] ?? [P[n][0] * s, P[n][1], P[n][2]];
    const lerp = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
    const hip = P.hip, chest = P.chest;
    const waist = P.waist ?? lerp(hip, chest, 0.52);
    const up = V(...chest).sub(V(...hip)).normalize();
    const eu = (() => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up); if (P.roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), P.roll)); return new THREE.Euler().setFromQuaternion(q).toArray().slice(0, 3); })();
    const fw = V(0, 0, 1).applyEuler(new THREE.Euler(...eu)), rt = V(1, 0, 0).applyEuler(new THREE.Euler(...eu));
    const off = (p, r, u, f) => [p[0] + rt.x * r + up.x * u + fw.x * f, p[1] + rt.y * r + up.y * u + fw.y * f, p[2] + rt.z * r + up.z * u + fw.z * f];
    const torso = union(0.075,
      ell(chest, [0.13, 0.15, 0.09], eu), ell(waist, [0.098, 0.12, 0.076], eu), ell(off(hip, 0, 0.01, -0.004), [0.146, 0.115, 0.1], eu),
      ell(off(chest, 0.052, 0.012, 0.062), [0.058 * bust, 0.056 * bust, 0.05 * bust], eu), ell(off(chest, -0.052, 0.012, 0.062), [0.058 * bust, 0.056 * bust, 0.05 * bust], eu),
      cone(off(chest, -0.1, 0.112, -0.012), off(chest, 0.1, 0.112, -0.012), 0.036, 0.036),
      cone(off(chest, 0, 0.12, -0.012), P.neck, 0.052, 0.045));
    // 四肢只在自己的包围盒附近求值
    const near = (f, r, ...ps) => gate(f, [0, 1, 2].map((i) => Math.min(...ps.map((p) => p[i])) - r), [0, 1, 2].map((i) => Math.max(...ps.map((p) => p[i])) + r), 0.085);
    const limbs = [-1, 1].map((s) => near(union(0.03,
      cone(J('sh', s), J('el', s), 0.04, 0.03), cone(J('el', s), J('wr', s), 0.031, 0.02),
      ell(lerp(J('el', s), J('wr', s), 0.25), [0.032, 0.05, 0.032])), 0.05, J('sh', s), J('el', s), J('wr', s)));
    const legs = [-1, 1].map((s) => near(union(0.04,
      cone(J('hp', s), J('kn', s), 0.084, 0.05), cone(J('kn', s), J('an', s), 0.047, 0.026),
      cone(lerp(J('kn', s), J('an', s), 0.12), lerp(J('kn', s), J('an', s), 0.42), 0.046, 0.045)), 0.09, J('hp', s), J('kn', s), J('an', s)));
    const feet = P.feet === false ? [] : [-1, 1].map((s) => { const a = J('an', s), t = P[(s > 0 ? 'R' : 'L') + 'toe'] ?? [a[0] + s * 0.012, a[1] - 0.05, a[2] + 0.12]; return cone(a, t, 0.034, 0.02); });
    const skinF = union(0.025, union(0.028, torso, limbs[0], limbs[1]), ...legs, ...feet);
    // 礼裙：上身合体，裙摆沿腿向下展开
    const bodice = inflate(union(0.04, torso, ...[-1, 1].map((s) => cone(J('hp', s), lerp(J('hp', s), J('kn', s), 0.22), 0.088, 0.084))), 0.0075);
    const topCut = (x, y, z) => { const X = x - chest[0], Y = y - chest[1], Z = z - chest[2], u = X * up.x + Y * up.y + Z * up.z, a = Math.abs(X * rt.x + Y * rt.y + Z * rt.z); return u - 0.075 - high + 0.035 * smooth(0.05, 0, a) ; };
    let dress = (x, y, z) => Math.max(bodice(x, y, z), topCut(x, y, z));
    if (skirt) {
      const legsIn = legs.map((l) => inflate(l, 0.012));
      const kmid = lerp(J('kn', 1), J('kn', -1), 0.5), ax = V(...kmid).sub(V(...hip)), L = ax.length(); ax.normalize();
      const sk = cone(hip, V(...hip).addScaledVector(ax, L * skirt * 1.5).toArray(), 0.12, 0.15 + 0.05 * skirt);
      const r2 = V(1, 0, 0).addScaledVector(ax, -ax.x).normalize(), f2 = V().crossVectors(ax, r2);
      const sf = (x, y, z) => {
        const X = x - hip[0], Y = y - hip[1], Z = z - hip[2], t = (X * ax.x + Y * ax.y + Z * ax.z) / L;
        const a = Math.atan2(X * r2.x + Y * r2.y + Z * r2.z, X * f2.x + Y * f2.y + Z * f2.z);
        const fold = Math.sin(a * 11 + Math.sin(a * 3) * 1.2) * 0.011 * smooth(0.05, 0.9, t);
        const d = smin(sk(x, y, z), Math.min(legsIn[0](x, y, z), legsIn[1](x, y, z)), 0.07) - fold;
        return Math.max(d + 0.09 * smooth(0.2, -0.25, t), (t - skirt * 1.5 - 0.02 * Math.sin(a * 11)) * L);
      };
      const b0 = dress; dress = (x, y, z) => smin(b0(x, y, z), sf(x, y, z), 0.05);
    }
    if (sleeves) { const b1 = dress; dress = (x, y, z) => smin(b1(x, y, z), Math.min(...limbs.map((l) => l(x, y, z))) - 0.008, 0.03); }
    // 包围盒由关节推出
    const pts = [hip, chest, P.neck, waist, ...['sh', 'el', 'wr', 'hp', 'kn', 'an'].flatMap((n) => [J(n, 1), J(n, -1)])];
    const lo = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i])) - 0.2), hi = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])) + 0.2);
    const uv = (x, y, z) => [(x + z * 0.8) * 3, (y - z * 0.6) * 3];
    return {
      skin: sculpt((x, y, z) => skinF(x, y, z), { min: lo, max: hi, res, ao: 0.03, color: skinTone, uv }),
      dress: sculpt(dress, { min: lo, max: hi, res: res * 0.95, ao: 0.035, uv, slack: 1.6 }),
    };
  });
}

/** 女助手：整身 + 头 */
export function makeAssistant({ key = 'stand', pose, skirt, color = 0xb80d2a, hair, head: hp, sequin = true, sleeves, bust, high, res, shoes = true, hands = {} } = {}) {
  const g = new THREE.Group(), geo = assistantGeo(key, pose, { skirt, sleeves, bust, high, res });
  const sk = M.skin({ rep: 1 });
  const dr = sequin ? M.sequins(color, { rx: 2.4, ry: 2.4, vertexColors: true }) : M.satin(color, { vertexColors: true });
  g.add(mesh(geo.skin, sk));
  const dress = mesh(geo.dress, dr);
  g.add(dress);
  const head = hp === false ? new THREE.Group() : makeHead({ hair });
  const nk = pose?.neck ?? STAND.neck;
  head.position.set(...(hp?.pos ?? [nk[0], nk[1] + 0.178, nk[2] + 0.02]));
  if (hp?.rot) head.rotation.set(...hp.rot);
  g.add(head);
  g.userData = { head, dress, mats: [sk, dr, ...(head.userData.mats ?? [])] };
  // 真手：沿小臂方向接在手腕上
  if (hands) for (const s of [-1, 1]) {
    const P = { ...STAND, ...pose }, J = (n) => new THREE.Vector3(...(P[(s > 0 ? 'R' : 'L') + n] ?? [P[n][0] * s, P[n][1], P[n][2]]));
    const w = J('wr'), d = w.clone().sub(J('el')).normalize();
    const h = makeHand(s, { c: hands.c ?? 0.3 }), k = 0.108;
    const hd = P[(s > 0 ? 'R' : 'L') + 'hd'] ? new THREE.Vector3(...P[(s > 0 ? 'R' : 'L') + 'hd']).normalize() : d;
    const back = new THREE.Vector3(...(P[(s > 0 ? 'R' : 'L') + 'back'] ?? [s, 0.1, 0.1]));
    const y = back.addScaledVector(hd, -back.dot(hd)).normalize(), xx = new THREE.Vector3().crossVectors(y, hd);
    h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, y, hd));
    h.scale.setScalar(k);
    h.position.copy(w).addScaledVector(hd, 0.44 * k);
    const inv = h.quaternion.clone().invert();
    h.userData.fore.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().applyQuaternion(inv));
    g.add(h);
    g.userData.mats.push(...h.userData.mats);
  }
  if (shoes === true) { const s = makeShoes(true); s.children.forEach((c, i) => { c.position.x = (i ? 1 : -1) * 0.075; }); g.add(s); g.userData.mats.push(...s.userData.mats); }
  return g;
}
