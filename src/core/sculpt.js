// 代码雕刻：用有向距离场（SDF）描述形体，再用 surface nets 转成网格。
// 相比拼胶囊和球，关节、肌肉、衣褶之间是平滑融合的，法线和环境遮蔽也直接从距离场里算。
import * as THREE from 'three';

const { sqrt, abs, max, min } = Math;
// Math.hypot 在 V8 里比手写慢好几倍，雕刻时每个顶点要调上百次
export const hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c);
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// ---------- 基本形体：都返回 (x, y, z) => 距离 ----------
export const ball = ([cx, cy, cz], r) => (x, y, z) => hypot(x - cx, y - cy, z - cz) - r;

/** 两端半径不同的圆头锥体，四肢和手指的基本单元 */
export function cone(a, b, r1, r2 = r1) {
  const [ax, ay, az] = a;
  const bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az;
  const l2 = bx * bx + by * by + bz * bz;
  const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az;
    const yy = px * bx + py * by + pz * bz;
    const zz = yy - l2;
    const qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy;
    const x2 = qx * qx + qy * qy + qz * qz;
    const y2 = yy * yy * l2, z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
    return (sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  };
}

/** 椭球，rot 为可选欧拉角 */
export function ell(c, r, rot) {
  const [cx, cy, cz] = c, [rx, ry, rz] = r;
  let m = null;
  if (rot) m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).transpose().elements;
  return (x, y, z) => {
    let px = x - cx, py = y - cy, pz = z - cz;
    if (m) {
      const a = m[0] * px + m[4] * py + m[8] * pz;
      const b = m[1] * px + m[5] * py + m[9] * pz;
      pz = m[2] * px + m[6] * py + m[10] * pz;
      px = a; py = b;
    }
    const k0 = hypot(px / rx, py / ry, pz / rz);
    const k1 = hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
    return k1 < 1e-9 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  };
}

/** 圆角方块 */
export const box = ([cx, cy, cz], [hx, hy, hz], r = 0) => (x, y, z) => {
  const qx = abs(x - cx) - hx + r, qy = abs(y - cy) - hy + r, qz = abs(z - cz) - hz + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};

/** 平面以下为实体（n 朝外） */
export const plane = ([nx, ny, nz], d) => (x, y, z) => nx * x + ny * y + nz * z - d;

/** 圆环，轴向为 axis */
export const torus = ([cx, cy, cz], R, r, axis = 'z') => (x, y, z) => {
  const p = { x: x - cx, y: y - cy, z: z - cz };
  const [u, v] = axis === 'z' ? ['x', 'y'] : axis === 'y' ? ['x', 'z'] : ['y', 'z'];
  return hypot(hypot(p[u], p[v]) - R, p[axis]) - r;
};

// ---------- 组合 ----------
export function smin(a, b, k) {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
}
/** 平滑并集：union(k, ...形体) */
export const union = (k, ...fs) => (x, y, z) => {
  let d = fs[0](x, y, z);
  for (let i = 1; i < fs.length; i++) d = smin(d, fs[i](x, y, z), k);
  return d;
};
export const cut = (k, a, b) => (x, y, z) => -smin(-a(x, y, z), b(x, y, z), k);
export const both = (k, a, b) => (x, y, z) => -smin(-a(x, y, z), -b(x, y, z), k);
export const inflate = (a, r) => (x, y, z) => a(x, y, z) - r;
export const shell = (a, r) => (x, y, z) => abs(a(x, y, z)) - r;
/** 左右对称：只写 +x 一侧 */
export const mirror = (a) => (x, y, z) => a(abs(x), y, z);
/** 在表面叠加起伏 */
export const bump = (a, f) => (x, y, z) => a(x, y, z) + f(x, y, z);

/** 小部件只在包围盒附近才精确求值，远处用到盒子的距离代替 */
export const gate = (f, lo, hi, m = 0.012) => (x, y, z) => {
  const dx = max(lo[0] - x, 0, x - hi[0]), dy = max(lo[1] - y, 0, y - hi[1]), dz = max(lo[2] - z, 0, z - hi[2]);
  const d = sqrt(dx * dx + dy * dy + dz * dz);
  return d > m ? d : f(x, y, z);
};

// ---------- 噪声 ----------
const P = new Uint8Array(512);
{
  let s = 1234567;
  const a = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  for (let i = 0; i < 512; i++) P[i] = a[i & 255];
}
export function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const fx = x - X, fy = y - Y, fz = z - Z;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (i, j, k) => P[P[P[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)] / 127.5 - 1;
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v),
    l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v),
    w,
  );
}
export const fbm = (x, y, z, n = 3) => {
  let a = 0.5, s = 0;
  for (let i = 0; i < n; i++) {
    s += a * noise3(x, y, z);
    x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5;
  }
  return s;
};

// ---------- 网格化 ----------
const B = 6; // 跳块的边长（格）

/**
 * @param sdf   距离函数
 * @param min,max 包围盒
 * @param res   网格间距
 * @param color (x,y,z,nx,ny,nz,ao) => [r,g,b]（线性空间），可选
 * @param ao    环境遮蔽的采样尺度；0 关闭
 * @param uv    (x,y,z,nx,ny,nz) => [u,v]，可选
 */
export function sculpt(sdf, { min: lo, max: hi, res, color, ao = res * 6, uv, slack = 1.35 }) {
  const nx = Math.ceil((hi[0] - lo[0]) / res) + 1;
  const ny = Math.ceil((hi[1] - lo[1]) / res) + 1;
  const nz = Math.ceil((hi[2] - lo[2]) / res) + 1;
  const sx = 1, sy = nx, sz = nx * ny;
  const F = new Float32Array(nx * ny * nz).fill(1);
  const active = [];
  const reach = B * 0.5 * res * sqrt(3) * slack;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = sdf(lo[0] + (i + B / 2) * res, lo[1] + (j + B / 2) * res, lo[2] + (k + B / 2) * res);
    const ie = min(i + B, nx), je = min(j + B, ny), ke = min(k + B, nz);
    if (abs(d) > reach) {
      if (d < 0) for (let c = k; c < ke; c++) for (let b = j; b < je; b++) F.fill(-1, c * sz + b * sy + i, c * sz + b * sy + ie);
      continue;
    }
    active.push(i, j, k);
    for (let c = k; c < ke; c++) for (let b = j; b < je; b++) for (let a = i; a < ie; a++) {
      F[c * sz + b * sy + a] = sdf(lo[0] + a * res, lo[1] + b * res, lo[2] + c * res);
    }
  }

  const idx = new Int32Array(F.length).fill(-1);
  const pos = [], tri = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const off = C.map(([a, b, c]) => a * sx + b * sy + c * sz);
  const cell = (i, j, k) => {
    if (i < 0 || j < 0 || k < 0 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) return;
    const o = k * sz + j * sy + i;
    if (idx[o] >= 0) return;
    let mask = 0;
    for (let q = 0; q < 8; q++) if (F[o + off[q]] < 0) mask |= 1 << q;
    if (mask === 0 || mask === 255) return;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) {
      if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
      const fa = F[o + off[a]], fb = F[o + off[b]], t = fa / (fa - fb);
      x += mix(C[a][0], C[b][0], t); y += mix(C[a][1], C[b][1], t); z += mix(C[a][2], C[b][2], t);
      n++;
    }
    idx[o] = pos.length / 3;
    pos.push(lo[0] + (i + x / n) * res, lo[1] + (j + y / n) * res, lo[2] + (k + z / n) * res);
  };
  for (let q = 0; q < active.length; q += 3) {
    const [i, j, k] = [active[q], active[q + 1], active[q + 2]];
    for (let c = k - 1; c < k + B; c++) for (let b = j - 1; b < j + B; b++) for (let a = i - 1; a < i + B; a++) cell(a, b, c);
  }

  // 顶点沿梯度贴回真实表面，顺便求法线
  const N = pos.length / 3, nor = new Float32Array(N * 3), h = res * 0.55;
  const grad = (x, y, z) => {
    const gx = sdf(x + h, y, z) - sdf(x - h, y, z);
    const gy = sdf(x, y + h, z) - sdf(x, y - h, z);
    const gz = sdf(x, y, z + h) - sdf(x, y, z - h);
    return [gx, gy, gz];
  };
  for (let v = 0; v < N; v++) {
    let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    let g = grad(x, y, z), l = hypot(...g) || 1;
    const d = clamp(sdf(x, y, z) / (l / (2 * h)), -res * 0.6, res * 0.6);
    x -= (g[0] / l) * d; y -= (g[1] / l) * d; z -= (g[2] / l) * d;
    g = grad(x, y, z); l = hypot(...g) || 1;
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
    nor[v * 3] = g[0] / l; nor[v * 3 + 1] = g[1] / l; nor[v * 3 + 2] = g[2] / l;
  }

  const D = (a, b) => {
    const x = pos[a * 3] - pos[b * 3], y = pos[a * 3 + 1] - pos[b * 3 + 1], z = pos[a * 3 + 2] - pos[b * 3 + 2];
    return x * x + y * y + z * z;
  };
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) [b, d] = [d, b];
    if (D(a, c) < D(b, d)) tri.push(a, c, b, a, d, c);
    else tri.push(a, d, b, b, d, c);
  };
  for (let q = 0; q < active.length; q += 3) {
    const [i0, j0, k0] = [active[q], active[q + 1], active[q + 2]];
    // 块边界上的边归起点所在的块，跳过的块里没有表面，所以不会漏面
    for (let k = max(k0, 1); k < min(k0 + B, nz - 1); k++) for (let j = max(j0, 1); j < min(j0 + B, ny - 1); j++) for (let i = max(i0, 1); i < min(i0 + B, nx - 1); i++) {
      const o = k * sz + j * sy + i, s = F[o] < 0;
      if (s !== F[o + sx] < 0) quad(idx[o], idx[o - sy], idx[o - sy - sz], idx[o - sz], s);
      if (s !== F[o + sy] < 0) quad(idx[o], idx[o - sz], idx[o - sz - sx], idx[o - sx], s);
      if (s !== F[o + sz] < 0) quad(idx[o], idx[o - sx], idx[o - sx - sy], idx[o - sy], s);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(tri);
  if (color || ao) {
    const col = new Float32Array(N * 3);
    for (let v = 0; v < N; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      const a = nor[v * 3], b = nor[v * 3 + 1], c = nor[v * 3 + 2];
      let occ = 0;
      if (ao) for (let s = 1; s <= 3; s++) {
        const t = (ao * s) / 3;
        occ += max(0, t - sdf(x + a * t, y + b * t, z + c * t)) / t / 3;
      }
      const k = 1 - 0.75 * clamp(occ);
      const rgb = color ? color(x, y, z, a, b, c, k) : [k, k, k];
      col[v * 3] = rgb[0] * (color ? k : 1); col[v * 3 + 1] = rgb[1] * (color ? k : 1); col[v * 3 + 2] = rgb[2] * (color ? k : 1);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  if (uv) {
    const U = new Float32Array(N * 2);
    for (let v = 0; v < N; v++) {
      const r = uv(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]);
      U[v * 2] = r[0]; U[v * 2 + 1] = r[1];
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  }
  geo.computeBoundingSphere();
  return geo;
}

/** 同一形体只雕一次，换魔术时复用 */
export const cache = new Map();
export function cached(key, make) {
  if (!cache.has(key)) {
    const t0 = performance.now();
    const v = make();
    if (globalThis.__sculptLog) console.log('sculpt', key, Math.round(performance.now() - t0), 'ms');
    (v.isBufferGeometry ? [v] : Object.values(v)).forEach((g) => g?.isBufferGeometry && (g.userData.keep = true));
    cache.set(key, v);
  }
  return cache.get(key);
}

/** 镜像几何体（左右手互换） */
export function mirrorX(geo) {
  const g = geo.clone();
  for (const name of ['position', 'normal']) {
    const a = g.attributes[name];
    for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
  }
  const ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
  return g;
}
