// 布料形体：垂幕、可实时变形的布面
import * as THREE from 'three';
import { noise3, mix } from './sculpt.js';

/**
 * 垂幕。原点在底边中点，向上 h。
 * full/y0：只取整幅幕布的一段（用来贴着同样的褶做金边）；lower/upper：上下边缘的起伏
 */
export function drape({ w, h, folds, depth, seg = 200, rows = 14, full = h, y0 = 0, lower, upper }) {
  const pos = [], uv = [], ix = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
    const u = i / seg, v = j / rows;
    const lo = lower ? lower(u) : 0, hi = upper ? upper(u) : 0;
    const y = mix(lo, h + hi, v), Y = (y + y0) / full;
    const ph = u * folds * Math.PI * 2 + noise3(u * folds * 0.5, 3.1, 0) * 2.2;
    const f = Math.sin(ph) * 0.72 + Math.sin(ph * 2 + 0.8) * 0.16 + noise3(u * folds * 1.3, Y * 2, 5) * 0.45;
    const x = (u - 0.5) * w + Math.cos(ph) * depth * 0.35;
    pos.push(x, y, f * depth * mix(1.12, 0.8, Y));
    uv.push(u, v * (h / full));
    if (i < seg && j < rows) { const o = j * (seg + 1) + i; ix.push(o, o + 1, o + seg + 1, o + 1, o + seg + 2, o + seg + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** 参数曲面：update(fn) 每帧重算；fn(u, v, out:Vector3) */
export function surface(nu, nv, mat, fn) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3), uv = [], ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    uv.push(i / nu, j / nv);
    if (i < nu && j < nv) { const o = j * (nu + 1) + i; ix.push(o, o + 1, o + nu + 1, o + 1, o + nu + 2, o + nu + 1); }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  const m = new THREE.Mesh(g, mat), p = new THREE.Vector3();
  m.frustumCulled = false;
  m.update = (f) => {
    for (let j = 0, o = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, o += 3) {
      f(i / nu, j / nv, p);
      pos[o] = p.x; pos[o + 1] = p.y; pos[o + 2] = p.z;
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  };
  if (fn) m.update(fn);
  return m;
}

/** 可变形的绳子 / 管子：set(points) 重新贴合曲线 */
export function tube(mat, { r = 0.05, seg = 160, sides = 12, vPerUnit = 6 } = {}) {
  const g = new THREE.BufferGeometry(), n = (seg + 1) * (sides + 1);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), ix = [];
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) {
    const o = i * (sides + 1) + j;
    ix.push(o, o + 1, o + sides + 1, o + 1, o + sides + 2, o + sides + 1);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(ix);
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  const T0 = new THREE.Vector3(), N = new THREE.Vector3(), Bn = new THREE.Vector3(), prev = new THREE.Vector3();
  m.set = (points, closed = false) => {
    const c = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
    c.arcLengthDivisions = 80;
    const len = c.getLength(), P = c.getSpacedPoints(seg);
    for (let i = 0; i <= seg; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(seg, i + 1)];
      T0.subVectors(b, a).normalize();
      if (i === 0) N.set(0, 0, 1).addScaledVector(T0, -T0.z);
      else N.copy(prev).addScaledVector(T0, -prev.dot(T0));
      if (N.lengthSq() < 1e-6) N.set(1, 0, 0).addScaledVector(T0, -T0.x);
      N.normalize(); prev.copy(N);
      Bn.crossVectors(T0, N);
      // 两端收圆
      const e = Math.min(i, seg - i) * (len / seg), rr = closed ? r : e < r ? r * Math.sqrt(Math.max(0, 1 - ((r - e) / r) ** 2)) : r;
      for (let j = 0; j <= sides; j++) {
        const t = (j / sides) * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t), o = i * (sides + 1) + j;
        const nx = N.x * cs + Bn.x * sn, ny = N.y * cs + Bn.y * sn, nz = N.z * cs + Bn.z * sn;
        pos[o * 3] = P[i].x + nx * rr; pos[o * 3 + 1] = P[i].y + ny * rr; pos[o * 3 + 2] = P[i].z + nz * rr;
        nor[o * 3] = nx; nor[o * 3 + 1] = ny; nor[o * 3 + 2] = nz;
        uv[o * 2] = (i / seg) * len * vPerUnit; uv[o * 2 + 1] = (j / sides) * 2;
      }
    }
    for (const k of ['position', 'normal', 'uv']) g.attributes[k].needsUpdate = true;
  };
  return m;
}
