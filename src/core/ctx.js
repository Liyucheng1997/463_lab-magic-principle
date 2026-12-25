// 魔术编排时用到的工具箱：透视、描边、标注、手和魔术师、逐帧回调。
import * as THREE from 'three';
import { makeHand, moveHand, tipOf } from './hand.js';
import { makeMagician } from './person.js';
import { tube } from './cloth.js';
import { clamp } from './sculpt.js';

export const X = { value: 0 }; // 透视程度 0~1，所有半透明材质共用
export const BLUE = 0x2f9bff, ORANGE = 0xff9f0a;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** 透视材质：正面淡、轮廓浓，像 X 光片 */
function ghostify(mat, alpha, depth, list) {
  if (mat.userData.ghost) return;
  mat.userData.ghost = true;
  const uA = { value: alpha }, prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.gX = X; sh.uniforms.gA = uA;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float gX, gA;').replace('#include <opaque_fragment>',
      `gl_FragColor = vec4(outgoingLight, diffuseColor.a);
       float gf = pow(clamp(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 0., 1.), 1.7);
       gl_FragColor.a *= mix(1., mix(gA, min(1., gA + .55), gf), gX);`);
  };
  mat.customProgramCacheKey = () => 'ghost' + (mat.userData.key ?? '');
  const base = { t: mat.transparent, d: mat.depthWrite };
  list.push((k) => {
    const on = k > 0.01;
    mat.transparent = on || base.t; // 片元里自己处理了透明度，不需要重新编译
    mat.depthWrite = on ? depth : base.d;
  });
}

function haloMat(color, w) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `transformed += normalize(normal) * ${w.toFixed(4)};\n#include <project_vertex>`);
  };
  m.customProgramCacheKey = () => 'halo' + w;
  return m;
}

export function makeCtx({ root, tl, stage, labelHost }) {
  const xfns = [], kfns = [], frames = [], labels = [];
  let on = false;
  const ctx = {
    root, tl, stage, labels,
    /** 透视开关回调（布尔），立即按当前状态调用一次 */
    onXray(fn) { xfns.push(fn); fn(on); },
    /** 逐帧回调 fn(t, dt)，在时间轴之后执行 */
    frame(fn) { frames.push(fn); },
    /** 解密时把材质（或物体上的全部材质）变成 X 光样式 */
    ghost(what, alpha = 0.2, { depth = false } = {}) {
      const mats = [];
      for (const w of [what].flat()) {
        if (w.isMaterial) mats.push(w);
        else w.traverse((o) => o.material && mats.push(o.material));
      }
      mats.forEach((m) => ghostify(m, alpha, depth, kfns));
    },
    /** 可被藏起来的物体：通道 p = 1 时正藏着。表演时不可见，解密时可见并描边 */
    secret(obj, { w = 0.022, color = BLUE, always = false, show = false } = {}) {
      const halos = [];
      const meshes = [];
      obj.traverse((o) => o.isMesh && meshes.push(o));
      for (const m of meshes) {
        const h = m.isSkinnedMesh ? null : new THREE.Mesh(m.geometry, haloMat(color, w));
        if (!h) continue;
        h.userData.noShadow = true;
        h.frustumCulled = m.frustumCulled;
        m.add(h);
        halos.push(h);
      }
      const refresh = () => {
        const hidden = always || (obj.userData.p ?? 0) >= 0.5;
        obj.visible = on || show || !hidden;
        halos.forEach((h) => (h.visible = on && hidden));
      };
      const prev = obj.userData.onProp;
      obj.userData.onProp = (k, v) => { prev?.(k, v); refresh(); };
      ctx.onXray(refresh);
      return obj;
    },
    /** 只在解密时出现的机关、光路、示意 */
    backstage(obj) { ctx.onXray((o) => (obj.visible = o)); return obj; },
    /** 3D 标注。at：物体或坐标；off：相对偏移；when：返回是否显示 */
    label(at, text, { off = [0, 0, 0], when, tone = '', always = false } = {}) {
      const el = document.createElement('div');
      el.className = 'tag3d ' + tone;
      el.innerHTML = `<i></i><span>${text}</span>`;
      labelHost.appendChild(el);
      labels.push({ el, at: Array.isArray(at) ? V(...at) : at, off: V(...off), when, always, p: V(0, 0, 0) });
    },
    /** 光路 / 视线：沿折线的发光细管，带流动箭头 */
    ray(points, { color = 0xffd60a, r = 0.02, speed = 1.4, gap = 0.55 } = {}) {
      const g = new THREE.Group(), P = points.map((p) => (Array.isArray(p) ? V(...p) : p));
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, toneMapped: false });
      const seg = [];
      let L = 0;
      for (let i = 0; i < P.length - 1; i++) {
        const d = P[i + 1].clone().sub(P[i]), l = d.length();
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 8), mat);
        m.position.copy(P[i]).addScaledVector(d, 0.5);
        m.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
        g.add(m);
        seg.push({ a: P[i], d: d.normalize(), l, s: L });
        L += l;
      }
      const cg = new THREE.ConeGeometry(r * 3.4, r * 9, 14), cm = new THREE.MeshBasicMaterial({ color, toneMapped: false });
      const heads = Array.from({ length: Math.max(1, Math.round(L / gap)) }, () => { const c = new THREE.Mesh(cg, cm); g.add(c); return c; });
      g.traverse((o) => (o.userData.noShadow = true));
      let clock = 0;
      ctx.frame((t, dt) => {
        if (!g.visible) return;
        clock += dt;
        heads.forEach((h, i) => {
          const s = ((i / heads.length) * L + clock * speed) % L;
          const q = seg.find((e) => s <= e.s + e.l) ?? seg.at(-1);
          h.position.copy(q.a).addScaledVector(q.d, s - q.s);
          h.quaternion.setFromUnitVectors(V(0, 1, 0), q.d);
        });
      });
      root.add(g);
      return ctx.backstage(g);
    },
    /**
     * 一位魔术师和他的两只手。set = table 时站在桌后，stage 时全身出镜。
     * 返回 { R, L, mag, H, put }；R 是画面右侧的手
     */
    magician({ set = 'table', R = {}, L = {}, x = 0, y, z, ry = 0, hat = true, ghost = true, ...rest } = {}) {
      const st = set === 'stage', k = st ? 0.222 : 1;
      const RH = makeHand(1, { x: st ? 0.6 : 3, y: st ? 1.7 : 1.1, z: st ? 0.4 : 0.5, ...R });
      const LH = makeHand(-1, { x: st ? -0.6 : -3, y: st ? 1.7 : 1.1, z: st ? 0.4 : 0.5, ...L });
      RH.scale.setScalar(k); LH.scale.setScalar(k);
      const mag = makeMagician({ unit: st ? 1.85 : 8.33, x, y: y ?? (st ? 0 : -7.4), z: z ?? (st ? 0 : -2.35), ry, hands: [RH, LH], hat, full: true, ...rest });
      if (ghost) {
        ctx.ghost([...RH.userData.mats, ...LH.userData.mats], 0.24, { depth: true });
        ctx.ghost(mag.userData.armMats, 0.14, { depth: true });
        ctx.ghost(mag.userData.mats, 0.1, { depth: true });
      }
      root.add(RH, LH, mag);
      ctx.frame(() => mag.userData.solve());
      const H = (hand, props, dur, carried, opt) => moveHand(tl, hand, props, dur, carried, opt);
      /** 求出让手上某个局部点 off 落到世界坐标 p 的手部位置 */
      const put = (hand, p, off, rot = {}) => {
        const g = (q) => rot[q] ?? tl.get(hand, q);
        const v = off.clone().multiplyScalar(k).applyEuler(new THREE.Euler(g('rx'), g('ry'), g('rz'), hand.rotation.order));
        return { x: p[0] - v.x, y: p[1] - v.y, z: p[2] - v.z, ...rot };
      };
      return { R: RH, L: LH, mag, H, put, tip: tipOf };
    },
    tube,
    // ---- 供主循环调用 ----
    _setX(v) { on = v; xfns.forEach((f) => f(v)); },
    _setK(k) { X.value = k; kfns.forEach((f) => f(k)); },
    _frame(t, dt) { frames.forEach((f) => f(t, dt)); },
    _labels(w, h, bottom) {
      const cam = stage.camera, vis = [];
      for (const l of labels) {
        const show = (on || l.always) && (!l.when || l.when()) && (l.at.isVector3 || shown(l.at));
        if (show) {
          if (l.at.isVector3) l.p.copy(l.at).add(l.off).applyMatrix4(root.matrixWorld);
          else l.p.copy(l.off).applyMatrix4(l.at.matrixWorld);
          l.p.project(cam);
          if (l.p.z < 1) { l.sx = (l.p.x * 0.5 + 0.5) * w; l.sy = (-l.p.y * 0.5 + 0.5) * h; vis.push(l); continue; }
        }
        l.el.classList.remove('on');
      }
      // 上下避让，免得标签叠在一起
      vis.sort((a, b) => a.sy - b.sy);
      const placed = [];
      for (const l of vis) {
        const W = l.el.offsetWidth || 90;
        const x = clamp(l.sx, W / 2 + 8, w - W / 2 - 8);
        let y = clamp(l.sy - 34, 64, bottom - 16);
        for (let guard = 0; guard < 8; guard++) {
          const hit = placed.find((q) => Math.abs(q.x - x) < (q.W + W) / 2 + 4 && Math.abs(q.y - y) < 28);
          if (!hit) break;
          y = hit.y + 28;
        }
        placed.push({ x, y, W });
        l.el.classList.add('on');
        l.el.style.transform = `translate(${x}px, ${y}px)`;
        const dx = l.sx - x, dy = l.sy - y, len = Math.hypot(dx, dy);
        const line = l.el.firstChild;
        line.style.width = len + 'px';
        line.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
      }
    },
    _dispose() { labels.forEach((l) => l.el.remove()); X.value = 0; },
  };
  return ctx;
}
function shown(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
