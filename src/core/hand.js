// 手：一次雕刻、骨骼蒙皮。局部坐标：掌心朝下，手指指向 +z，手腕在 -z。
// sign = +1 画面右侧的手，-1 画面左侧的手（拇指都朝内）。
// 可动画通道：c 握拳程度，pinch 拇指与食指对捏，spread 张开手指，i0~i3 单独给某根手指加弯曲
import * as THREE from 'three';
import { sculpt, hypot, gate, cached, mirrorX, cone, ell, union, cut, smooth, clamp, mix, fbm } from './sculpt.js';
import * as M from './mats.js';

const V = (...a) => new THREE.Vector3(...a);
export const PALM = V(0, -0.2, 0.12); // 掌心藏物
export const WRIST = V(0, 0, -0.44);

// 指根位置、指节长度、半径、外展角
const FIN = [
  { q: [-0.232, 0.02, 0.285], len: [0.285, 0.18, 0.13], r: [0.074, 0.07, 0.064, 0.054], a: -0.17 },
  { q: [-0.078, 0.038, 0.325], len: [0.32, 0.21, 0.14], r: [0.075, 0.071, 0.065, 0.055], a: -0.05 },
  { q: [0.074, 0.03, 0.295], len: [0.295, 0.195, 0.14], r: [0.072, 0.068, 0.062, 0.052], a: 0.08 },
  { q: [0.212, 0.004, 0.225], len: [0.225, 0.14, 0.12], r: [0.065, 0.059, 0.054, 0.046], a: 0.23 },
].map((f) => {
  const d = V(Math.sin(f.a), 0, Math.cos(f.a));
  const J = [V(...f.q)];
  f.len.forEach((l) => J.push(J.at(-1).clone().addScaledVector(d, l)));
  return { ...f, d, J, axis: V().crossVectors(d, V(0, -1, 0)).normalize() };
});
const THUMB = {
  J: [V(-0.15, -0.045, -0.29), V(-0.335, -0.075, -0.035), V(-0.44, -0.085, 0.155), V(-0.5, -0.085, 0.29)],
  r: [0.12, 0.092, 0.082, 0.062],
};
THUMB.len = [0, 1, 2].map((i) => THUMB.J[i].distanceTo(THUMB.J[i + 1]));
const NAIL_N = [V(0, 1, 0), V(0, 1, 0), V(0, 1, 0), V(0, 1, 0), V(-0.62, 0.78, -0.1).normalize()];

const arr = (v) => [v.x, v.y, v.z];
function handSDF() {
  const parts = [];
  for (const { J, r, d } of FIN) {
    const up = (v, k) => [v.x, v.y + k, v.z];
    const seg = [];
    for (let i = 0; i < 3; i++) seg.push(cone(arr(J[i]), arr(J[i + 1]), r[i], r[i + 1]));
    // 指腹与指节
    for (let i = 0; i < 3; i++) {
      const m = J[i].clone().lerp(J[i + 1], i === 2 ? 0.62 : 0.5);
      seg.push(ell([m.x, m.y - r[i] * 0.2, m.z], [r[i] * 0.93, r[i] * 0.86, FIN[1].len[i] * (i === 2 ? 0.56 : 0.5)], [0, Math.atan2(d.x, d.z), 0]));
    }
    seg.push(ell(up(J[1], r[1] * 0.22), [r[1] * 0.84, r[1] * 0.8, r[1] * 1.2]));
    const ex = [J[0].x, J[3].x].sort((a, b) => a - b);
    parts.push(gate(union(0.05, ...seg), [ex[0] - 0.09, J[0].y - 0.1, J[0].z - 0.09], [ex[1] + 0.09, J[0].y + 0.1, J[3].z + 0.06], 0.06));
  }
  const fingers = (x, y, z) => Math.min(parts[0](x, y, z), parts[1](x, y, z), parts[2](x, y, z), parts[3](x, y, z));
  const tj = THUMB.J, tr = THUMB.r;
  const thumb = gate(union(0.05,
    cone(arr(tj[0]), arr(tj[1]), tr[0], tr[1]), cone(arr(tj[1]), arr(tj[2]), tr[1], tr[2]), cone(arr(tj[2]), arr(tj[3]), tr[2], tr[3]),
    ell([-0.462, -0.1, 0.235], [0.066, 0.06, 0.1], [0, -0.42, 0]),
  ), [-0.58, -0.2, -0.42], [-0.02, 0.09, 0.37], 0.09);
  // 掌骨 + 大小鱼际
  const W = [[-0.1, 0.0, -0.36], [-0.035, 0.015, -0.37], [0.035, 0.015, -0.37], [0.1, 0.0, -0.35]];
  const meta = union(0.1, ...FIN.map((f, i) => cone(W[i], [f.q[0], f.q[1] - 0.012, f.q[2] - 0.02], 0.105, 0.088)));
  const palm = union(0.09, meta,
    ell([-0.185, -0.085, -0.13], [0.125, 0.095, 0.21], [0.05, -0.5, 0]),
    ell([0.175, -0.07, -0.1], [0.1, 0.09, 0.24], [0, 0.18, 0]),
    ell([0, -0.055, 0.21], [0.29, 0.075, 0.09]),
    cone([-0.3, -0.06, -0.03], [-0.245, -0.02, 0.17], 0.06, 0.05),
  );
  const hollow = cut(0.1, palm, ell([0.0, -0.245, 0.03], [0.12, 0.12, 0.2]));
  const wrist = (x, y, z) => (hypot(x / 1.38, y) - mix(0.118, 0.138, smooth(-0.4, -0.9, z)) + 0.9 * Math.max(0, z + 0.3) ** 2 + Math.max(0, -0.74 - z) * 2) * 0.9;
  // 手背伸肌腱
  const tendons = FIN.map((f, i) => cone([W[i][0] * 0.55, 0.092, -0.3], [f.q[0], f.q[1] + 0.074, f.q[2] - 0.01], 0.006, 0.012));
  const body = union(0.06, union(0.26, hollow, wrist), ...tendons);
  return (x, y, z) => {
    let d = body(x, y, z);
    if (z > 0.1) d = blend(d, fingers(x, y, z), 0.04);
    return blend(d, thumb(x, y, z), 0.075);
  };
}
function blend(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const TONE = { base: lin(0xe8b594), red: lin(0xdb7f68), deep: lin(0xa85f48), pale: lin(0xf3ccb0) };
const lerp3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

function buildHand() {
  const base = handSDF();
  // 指节处的横纹、掌纹：几何上压出浅槽
  const joints = [];
  FIN.forEach((f) => [1, 2].forEach((i) => joints.push({ p: f.J[i], d: f.d, r: f.r[i] })));
  FIN.forEach((f) => joints.push({ p: f.J[0].clone().addScaledVector(f.d, 0.09), d: f.d, r: f.r[0], palmOnly: true }));
  const td = V().subVectors(THUMB.J[2], THUMB.J[1]).normalize();
  joints.push({ p: THUMB.J[2], d: td, r: THUMB.r[2] });
  const groove = (x, y, z) => {
    let g = 0;
    if (z < -0.35) return 0;
    for (const j of joints) {
      const dx = x - j.p.x, dy = y - j.p.y, dz = z - j.p.z;
      if (dz > 0.13 || dz < -0.13 || dx > 0.13 || dx < -0.13) continue;
      const s = dx * j.d.x + dy * j.d.y + dz * j.d.z;
      if (Math.abs(s) > 0.05) continue;
      const near = smooth(1.9, 1.2, (dx * dx + dy * dy + dz * dz) / (j.r * j.r));
      if (!near) continue;
      const side = smooth(0, 0.6, Math.abs(dy) / j.r);
      const w = (o, k) => near * side * Math.exp(-(((s - o) / k) ** 2));
      if (dy < 0) g += 0.007 * w(0, 0.011);
      else if (!j.palmOnly) g += 0.0022 * (w(-0.026, 0.009) + w(0, 0.009) + w(0.026, 0.009));
    }
    if (y < -0.02 && z < 0.3) { // 三条掌纹
      const L = (d) => 0.006 * Math.exp(-((d / 0.011) ** 2));
      g += L(z - 0.17 - 0.25 * x - 0.5 * x * x) * smooth(-0.16, -0.02, x);
      g += L(z - 0.1 + 0.32 * x) * smooth(0.2, 0.05, x) * smooth(-0.3, -0.2, x);
      g += L(hypot(x + 0.34, z + 0.16) - 0.27) * smooth(-0.34, -0.24, z);
    }
    return g;
  };
  const tips = [...FIN.map((f) => f.J[3]), THUMB.J[3]];
  const color = (x, y, z, nx, ny) => {
    let c = TONE.base;
    let red = 0.12 + 0.3 * smooth(0.1, -0.6, ny);
    for (const t of tips) red += 0.6 * smooth(0.2, 0.03, hypot(x - t.x, y - t.y, z - t.z));
    for (const f of FIN) for (const i of [0, 1, 2]) if (ny > 0) red += 0.42 * smooth(0.12, 0.02, hypot(x - f.J[i].x, y - f.J[i].y - f.r[i], z - f.J[i].z));
    red += 0.16 * fbm(x * 9, y * 9, z * 9) + 0.1;
    c = lerp3(c, TONE.red, clamp(red, 0, 0.75));
    c = lerp3(c, TONE.deep, clamp(groove(x, y, z) * 60, 0, 0.55));
    // 手背淡青色静脉
    if (ny > 0.4 && z < 0.2) {
      const v = Math.abs(fbm(x * 5 + 3, z * 2.2, 1.5, 2));
      c = lerp3(c, lin(0x9c8f8c), 0.16 * smooth(0.05, 0.0, v));
    }
    return c;
  };
  const geo = sculpt((x, y, z) => base(x, y, z) + groove(x, y, z), {
    min: [-0.64, -0.34, -0.95], max: [0.42, 0.28, 1.1], res: 0.0125, ao: 0.09, color,
    uv: (x, y, z) => [x * 1.4 + y * 1.4, z * 1.4],
  });

  // ---------- 蒙皮：1 小臂 + 4 指 × 3 + 拇指 3 ----------
  // 骨骼序号：0 手掌，1 小臂，2+3i+j 手指，14~16 拇指
  const p = geo.attributes.position, n = p.count;
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  const fc = FIN.map((f) => union(0.01, ...[0, 1, 2].map((i) => cone(arr(f.J[i]), arr(f.J[i + 1]), f.r[i], f.r[i + 1]))));
  const tc = union(0.01, ...[0, 1, 2].map((i) => cone(arr(THUMB.J[i]), arr(THUMB.J[i + 1]), THUMB.r[i], THUMB.r[i + 1])));
  const S = (s, w) => smooth(-w, w, s);
  const v = V();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i);
    const ds = fc.map((f) => f(v.x, v.y, v.z)), dt = tc(v.x, v.y, v.z);
    const best = ds.indexOf(Math.min(...ds));
    const W = [];
    if (dt < ds[best] && v.x < -0.04) {
      const s = [0, 1, 2].map((k) => {
        const d = V().subVectors(THUMB.J[k + 1], THUMB.J[k]).normalize();
        return v.clone().sub(THUMB.J[k]).dot(d);
      });
      const near = smooth(0.09, -0.01, dt);
      const a = S(s[0] - 0.05, 0.16) * near, b = Math.min(a, S(s[1], 0.055)), c = Math.min(b, S(s[2], 0.05));
      W.push([0, 1 - a], [14, a - b], [15, b - c], [16, c]);
    } else {
      const f = FIN[best], s = [0, 1, 2].map((k) => v.clone().sub(f.J[k]).dot(f.d));
      const a = S(s[0], 0.075), b = Math.min(a, S(s[1], 0.05)), c = Math.min(b, S(s[2], 0.045));
      const o = 2 + best * 3;
      if (a < 0.001) {
        const k = S(-0.46 - v.z, 0.1);
        W.push([0, 1 - k], [1, k]);
      } else W.push([0, 1 - a], [o, a - b], [o + 1, b - c], [o + 2, c]);
    }
    W.forEach(([b, w], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = w; });
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));

  const flip = mirrorX(geo);
  geo.userData.keep = flip.userData.keep = true;
  return { pos: geo, neg: flip };
}

/** 指甲：贴着指背的弧面，甲尖略白 */
function nailGeo(r, len, mir) {
  const nu = 14, nv = 14, pos = [], col = [], ix = [];
  const pink = lin(0xf0b5a2), tip = lin(0xf8e8dc), moon = lin(0xf6cfc0);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const v = j / nv, u = (i / nu) * 2 - 1;
    const w = Math.pow(1 - Math.pow(Math.abs(v * 2 - 1), 4), 0.38);
    const a = u * w * 0.86, edge = Math.max(Math.abs(u), Math.abs(v * 2 - 1));
    const R = r * (1 + 0.045 * (1 - edge ** 4)) - 0.004 * edge ** 6;
    pos.push(Math.sin(a) * R, Math.cos(a) * R * 0.97, (v - 0.5) * len);
    const c = v > 0.84 ? lerp3(pink, tip, smooth(0.84, 0.92, v)) : v < 0.25 ? lerp3(moon, pink, smooth(0.08, 0.25, v)) : pink;
    col.push(...c);
    if (i < nu && j < nv) { const o = j * (nu + 1) + i; ix.push(o, o + nu + 1, o + 1, o + 1, o + nu + 1, o + nu + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
/** 角度：某根手指在给定姿态下三节的累计弯曲 */
function fingerAngles(i, { c, pinch, spread }, extra) {
  const lag = (i - 1.2) * 0.05 * (1 - c);
  const k = clamp(c + lag, -0.12, 1.1);
  const curl = [0.06 + k * 1.36, 0.12 + k * 1.6, 0.06 + k * 0.95];
  const pin = [[0.86, 0.72, 0.42], [0.95, 0.8, 0.45], [0.7, 0.75, 0.4], [0.55, 0.65, 0.35]][i];
  return curl.map((a, j) => mix(a, pin[j], pinch) + extra * [0.7, 1, 0.6][j] - spread * 0.05);
}
function fingerFK(i, ang) {
  const f = FIN[i], out = [f.J[0].clone()], d = V();
  let a = 0;
  for (let j = 0; j < 3; j++) {
    a += ang[j];
    out.push(out.at(-1).clone().add(d.copy(f.d).applyAxisAngle(f.axis, a).multiplyScalar(f.len[j])));
  }
  return out;
}
const PINCH_ANG = fingerAngles(0, { c: 0.4, pinch: 1, spread: 0 }, 0);
const PINCH_TIP = fingerFK(0, PINCH_ANG);
/** 拇指食指对捏时两指之间的点（掌心朝下的局部坐标，画面右侧的手；左侧 x 取反） */
export const TIP = PINCH_TIP[3].clone().add(V(0.0, -0.045, -0.055));
export const tipOf = (hand) => V(TIP.x * hand.userData.sign, TIP.y, TIP.z);

const REST_T = THUMB.J[3].clone();
const FIST_T = V(-0.1, -0.345, 0.2);
const PINCH_T = PINCH_TIP[3].clone().add(V(0.0, -0.1, -0.095));

export function makeHand(sign, { x = 0, y = 1, z = 0, c = 0.4, pinch = 0 } = {}) {
  const { pos, neg } = cached('hand', buildHand);
  const hand = new THREE.Group();
  const skin = M.skin({ rep: 5 });
  const nailMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 });

  const sx = (v) => V(v.x * sign, v.y, v.z);
  const bones = [new THREE.Bone()];
  const add = (parent, at, parentAt) => {
    const b = new THREE.Bone();
    b.position.copy(sx(at)).sub(sx(parentAt));
    parent.add(b);
    bones.push(b);
    return b;
  };
  const O = V();
  const fore = add(bones[0], WRIST, O);
  const chain = (J) => {
    const out = [];
    for (let i = 0; i < 3; i++) out.push(add(i ? out[i - 1] : bones[0], J[i], i ? J[i - 1] : O));
    return out;
  };
  const fb = FIN.map((f) => chain(f.J)), tb = chain(THUMB.J);
  const mesh = new THREE.SkinnedMesh(sign > 0 ? pos : neg, skin);
  mesh.add(bones[0]);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.frustumCulled = false;
  hand.add(mesh);

  // 指甲
  [...FIN.map((f, i) => [f.J, f.r, fb[i][2], i]), [THUMB.J, THUMB.r, tb[2], 4]].forEach(([J, r, bone, i]) => {
    const n = new THREE.Mesh(nailGeo(mix(r[2], r[3], 0.6) * (i === 4 ? 1.13 : 1.1), i === 4 ? 0.145 : [0.115, 0.12, 0.115, 0.092][i]), nailMat);
    const d = V().subVectors(J[3], J[2]).normalize();
    const up = NAIL_N[i].clone().addScaledVector(d, -NAIL_N[i].dot(d)).normalize();
    n.matrix.makeBasis(V().crossVectors(up, d), up, d);
    n.position.copy(J[2]).lerp(J[3], i === 4 ? 0.82 : 0.84).sub(J[2]);
    n.quaternion.setFromRotationMatrix(n.matrix);
    if (sign < 0) { n.position.x *= -1; const q = n.quaternion; q.y *= -1; q.z *= -1; }
    n.castShadow = false;
    bone.add(n);
  });

  const ud = hand.userData;
  Object.assign(ud, { sign, mats: [skin, nailMat], c, pinch, spread: 0, i0: 0, i1: 0, i2: 0, i3: 0, tm: 0, fore, thumbTip: tb[2], bones: { fingers: fb, thumb: tb } });
  const mirQ = (q) => { if (sign < 0) { q.y *= -1; q.z *= -1; } return q; };
  let dirty = true;
  ud.onProp = () => (dirty = true);
  const tJ = [V(), V(), V(), V()];
  ud.pose = () => {
    if (!dirty) return;
    dirty = false;
    FIN.forEach((f, i) => {
      const ang = fingerAngles(i, ud, ud['i' + i]);
      ang.forEach((a, j) => {
        qa.setFromAxisAngle(f.axis, a);
        if (j === 0) { qb.setFromAxisAngle(V(0, 1, 0), f.a * (ud.spread * 0.6 - 0.45 * (1 - Math.min(1, ud.spread))) + [-0.06, -0.01, 0.03, 0.07][i] * ud.spread); qa.premultiply(qb); }
        fb[i][j].quaternion.copy(mirQ(qa));
      });
    });
    // 拇指：FABRIK 把指尖拉到目标点（tm 单独控制拇指贴向掌心的程度）
    const k = smooth(0.15, 0.95, Math.max(ud.c, ud.tm));
    const goal = REST_T.clone().lerp(FIST_T, k).lerp(PINCH_T, ud.pinch);
    goal.y -= Math.sin(k * Math.PI) * 0.1 * (1 - ud.pinch);
    THUMB.J.forEach((j, i) => tJ[i].copy(j));
    for (let it = 0; it < 14; it++) {
      tJ[3].copy(goal);
      for (let i = 2; i >= 1; i--) tJ[i].sub(tJ[i + 1]).setLength(THUMB.len[i]).add(tJ[i + 1]);
      for (let i = 1; i <= 3; i++) tJ[i].sub(tJ[i - 1]).setLength(THUMB.len[i - 1]).add(tJ[i - 1]);
    }
    let parent = new THREE.Quaternion();
    for (let i = 0; i < 3; i++) {
      const a = V().subVectors(THUMB.J[i + 1], THUMB.J[i]).normalize(), b = V().subVectors(tJ[i + 1], tJ[i]).normalize();
      const abs = new THREE.Quaternion().setFromUnitVectors(a, b);
      tb[i].quaternion.copy(mirQ(parent.clone().invert().multiply(abs)));
      parent = abs;
    }
  };
  ud.onApply = ud.pose;
  ud.pose();
  hand.position.set(x, y, z);
  return hand;
}

/** 移动手，并让 carried 里的物体保持在手的局部偏移处一起走。carried: [[object, Vector3 偏移], ...] */
export function moveHand(tl, hand, props, dur = 0.6, carried = [], opt = {}) {
  tl.to(hand, props, dur, opt);
  const g = (k) => tl.get(hand, k);
  const e = new THREE.Euler(g('rx'), g('ry'), g('rz'), hand.rotation.order);
  for (const [obj, off] of carried) {
    const v = off.clone().multiplyScalar(hand.scale.x).applyEuler(e);
    tl.to(obj, { x: g('x') + v.x, y: g('y') + v.y, z: g('z') + v.z }, dur, opt);
  }
}
