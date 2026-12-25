import * as THREE from 'three';
import * as M from '../core/mats.js';
import { surface } from '../core/cloth.js';
import { TONE } from '../core/hand.js';
import { sculpt, cached, cone, shell, clamp, mix, smooth, noise3 } from '../core/sculpt.js';

// 丝巾消失：拇指上套着一只空心的假拇指。
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GRIP = V(0.0, -0.215, 0.16);

/** 假拇指：空心套，套在拇指末节上。局部 +y 指向指尖 */
const tipGeo = () => cached('thumbtip', () => sculpt((x, y, z) => Math.max(shell(cone([0, 0, 0], [0, 0.24, 0], 0.094, 0.079), 0.007)(x, y, z), -0.02 - y),
  { min: [-0.13, -0.05, -0.13], max: [0.13, 0.35, 0.13], res: 0.0095, ao: 0.03, color: () => TONE.base.map((v, i) => v * 0.55 + TONE.red[i] * 0.45) }));

export default {
  id: 'silk',
  group: 'close',
  name: '丝巾消失',
  blurb: '塞进拳头的丝巾，凭空没了',
  keys: ['空心的假拇指', '指尖朝前看不出长短', '大大方方摊开双手'],
  set: 'table',
  camera: { pos: [0, 3.0, 7.0], target: [0, 2.15, 0] },
  dossier: {
    principles: ['gimmick', 'sleight', 'misdirect'],
    why: '没有人会数你的拇指有几节。指尖正对观众时，多出来的一截几乎看不出；手一直在动，肤色略有差别也注意不到。',
    origin: '拇指套大约出现在 19 世纪末，至今仍是全世界卖得最多的魔术道具之一。让丝巾消失、让盐消失、让纸币变样，常常都靠它。',
    spot: '留意魔术师的拇指。如果他摊开手时总把拇指藏在后面，或者始终用指尖对着你，就该起疑心了。',
  },

  build(ctx) {
    const { tl, root } = ctx;
    const FX = -0.35, FY = 2.05, FZ = 0.7; // 左拳
    const open = (s) => ({ x: s * 1.15, y: 2.15, z: 0.5, rx: -1.35, rz: 0, c: 0.02, spread: 1.2, tm: 0, pinch: 0 });
    const { R, L, H, put } = ctx.magician({ R: { x: 1.15, y: 2.15, z: 0.5, c: 0.02 }, L: { x: -1.15, y: 2.15, z: 0.5, c: 0.02 } });
    for (const h of [R, L]) { h.rotation.x = -1.35; h.userData.spread = 1.2; }

    // 套在右手拇指上的假拇指；另有一只放在左拳里，两只按时间轴轮流出现
    const worn = new THREE.Mesh(tipGeo(), M.skin({ rep: 1 })), left = new THREE.Mesh(tipGeo(), M.skin({ rep: 1 }));
    const tb = R.userData.thumbTip, d = V(-0.06, 0, 0.135).normalize();
    worn.quaternion.setFromUnitVectors(V(0, 1, 0), d);
    worn.position.copy(d).multiplyScalar(-0.035);
    tb.add(worn);
    root.add(left);
    ctx.secret(worn, { w: 0.014, color: 0xff9f0a, always: true, show: true });
    ctx.secret(left, { w: 0.014, color: 0xff9f0a });
    left.userData.p = 1;
    const s = new THREE.Object3D(); // on 假拇指在右拇指上；k 丝巾塞进去的比例；m 0 提着 1 搭在拳头上；show 丝巾是否在场
    Object.assign(s.userData, { on: 1, k: 1, m: 1, show: 0, inTip: 0 });

    const silkMat = M.satin(0xc8102e, { side: THREE.DoubleSide, roughness: 0.62, sheen: 1, specularIntensity: 0.5 });
    const cloth = surface(110, 46, silkMat);
    root.add(cloth);
    const wad = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 4), M.satin(0xc8102e));
    { const p = wad.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + 0.28 * noise3(p.getX(i) * 40, p.getY(i) * 40, p.getZ(i) * 40); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 1.35, p.getZ(i) * f); } wad.geometry.computeVertexNormals(); }
    root.add(wad);

    const g = V(0, 0, 0), h = V(0, 0, 0), q = new THREE.Quaternion(), w = V(0, 0, 0);
    const PIN = V(-0.245, -0.56, 0.36);
    const LEN = 1.75;
    ctx.frame((t) => {
      const u = s.userData;
      R.updateMatrixWorld(true);
      g.copy(GRIP).applyEuler(L.rotation).add(L.position); // 左拳虎口
      h.copy(PIN).applyEuler(R.rotation).add(R.position); // 右手指尖
      worn.visible = u.on > 0.5;
      left.visible = u.on < 0.5 && ctx.xr;
      left.position.copy(g).add(V(0, -0.2, 0.02));
      // 丝巾团：在假拇指里
      wad.visible = ctx.xr && u.inTip > 0.5;
      if (u.on > 0.5) { worn.getWorldQuaternion(q); worn.getWorldPosition(w); wad.position.copy(w).add(V(0, 0.15, 0).applyQuaternion(q)); wad.quaternion.copy(q); } else { wad.position.copy(left.position).add(V(0, 0.12, 0)); }
      cloth.visible = u.show > 0.5 && u.k < 0.985;
      if (!cloth.visible) return;
      const m = smooth(0, 1, u.m), fy = g.y + 0.36;
      cloth.update((a, b, o) => {
        const th = a * Math.PI * 2, L0 = b * LEN;
        const fold = Math.sin(th * 5 + b * 2.4) * 0.5 + Math.sin(th * 9 + 1.3 + b * 5) * 0.3 + noise3(Math.cos(th) * 2.4, Math.sin(th) * 2.4, b * 7) * 0.55;
        // 甲：从指尖垂下
        const r1 = 0.02 + 0.42 * Math.pow(b, 0.75), rr = r1 * (1 + 0.55 * fold * b);
        const point = 0.32 * Math.abs(Math.sin(th * 2)) * b; // 四个垂角
        const ax = h.x + Math.cos(th) * rr + Math.sin(t * 1.7 + b * 2) * 0.05 * b, ay = h.y + 0.04 - L0 * (0.86 + point * 0.45), az = h.z + Math.sin(th) * rr * 0.62;
        // 乙：从虎口冒出再搭下来
        const left_ = Math.max(0, L0 * (1 + point * 0.35) - u.k * LEN * 1.32);
        const out = 1 - Math.exp(-left_ * 2.6), r2 = 0.03 + 0.6 * out * (1 + 0.36 * fold);
        const up = 0.3 * Math.sin(Math.min(1, left_ / 0.55) * Math.PI) * 0.8;
        const bx = g.x + Math.cos(th) * r2, by = (left_ > 0 ? fy - 0.1 : g.y) + up - Math.max(0, left_ - 0.28) * 0.95, bz = g.z + Math.sin(th) * r2 + 0.04 * out;
        o.set(mix(ax, bx, m), mix(ay, by, m), mix(az, bz, m));
      });
    });
    ctx.onXray((on) => (ctx.xr = on));
    ctx.label(worn, '假拇指', { tone: 'warn', when: () => s.userData.on > 0.5 });
    ctx.label(left, '假拇指留在拳头里', { tone: 'warn' });
    ctx.label(wad, '丝巾全在里面', { off: [0, 0, 0] });

    const fist = { x: FX, y: FY, z: FZ, rx: 0, rz: Math.PI / 2, c: 0.86, spread: 0, tm: 0.95 };
    // 食指往下捅
    // 手顺着小臂的方向斜着伸过来，食指尖对准虎口
    const POINT = V(-0.33, -0.05, 0.88), hole = (y) => [FX + 0.215, FY + y, FZ + 0.16], aim = { rx: 0.85, ry: -0.65, rz: 0 };
    const poke = (k) => {
      H(R, { ...put(R, hole(0.62), POINT, aim), spread: 0, tm: 0, c: 0.95, pinch: 0, i0: -1.45 }, 0.22); tl.wait(0.22);
      H(R, put(R, hole(0.3), POINT, aim), 0.2); tl.to(s, { k }, 0.2); tl.wait(0.24);
    };
    // 拇指伸进拳头：放下或取回假拇指
    const thumbIn = (on, inTip) => {
      H(R, { x: FX + 0.62, y: FY + 0.72, z: FZ - 0.05, rx: 0.5, ry: 0, rz: 0.55, c: 0.75, i0: 0, pinch: 0, tm: 0 }, 0.35); tl.wait(0.37);
      H(R, { y: FY + 0.46 }, 0.22); tl.wait(0.22);
      tl.to(s, { on, inTip }, 0);
      tl.to(left, { p: on ? 0 : 1 }, 0);
      tl.wait(0.12);
      H(R, { y: FY + 0.95 }, 0.25); tl.wait(0.25);
    };

    tl.step('两手空空', '双手摊开，正反都给你看：什么都没有。', '右手拇指上套着一只肉色的空心假拇指。指尖朝着你，看不出它比另一只长一截。');
    tl.wait(1.8);
    H(R, { rz: 0.5 }, 0.4); H(L, { rz: -0.5 }, 0.4); tl.wait(0.5); H(R, { rz: 0 }, 0.4); H(L, { rz: 0 }, 0.4);
    tl.wait(0.9);

    tl.step('握成拳头', '左手握拳，右手拇指在拳心里按一按，拉出一条红丝巾。', '按这一下，假拇指就留在了左拳里，成了一只看不见的小口袋。');
    H(L, fist, 0.6);
    tl.wait(0.6);
    thumbIn(0, 0);
    H(R, { x: 1.35, y: 2.3, z: 0.6, rx: 0, rz: 0, c: 0.45, pinch: 1 }, 0.5);
    tl.wait(0.5);
    tl.to(s, { show: 1, m: 0, k: 0 }, 0);
    H(R, { x: 1.2, y: 3.35, z: 0.7 }, 0.6);
    tl.wait(1.4);

    tl.step('塞进去', '丝巾一点一点塞进拳头，最后用拇指压实。', '丝巾全进了假拇指里。最后那下“压实”，拇指正好套回去，把整条丝巾一起带了出来。');
    H(R, { x: FX + 0.42, y: FY + 0.98, z: FZ - 0.2 }, 0.6);
    tl.wait(0.4);
    tl.to(s, { m: 1 }, 0.4);
    tl.wait(0.5);
    for (const k of [0.22, 0.42, 0.62, 0.82, 1]) poke(k);
    tl.to(s, { inTip: 1 }, 0);
    thumbIn(1, 1);
    H(R, { ...open(1), x: 1.3, rx: -0.4, c: 0.3 }, 0.5);
    tl.wait(0.9);

    tl.step('没了', '左手慢慢张开：空的。右手也是空的。', '丝巾在右手拇指里。魔术师敢把两只手完全摊开，正是因为没人会怀疑一根拇指。');
    H(L, { ...open(-1), x: -0.9 }, 0.8);
    tl.wait(0.7);
    H(R, open(1), 0.5);
    H(L, open(-1), 0.5);
    tl.wait(2.2);

    tl.step('再变回来', '重新握拳，从里面抽出那条红丝巾。', '同样的动作倒着做一遍：把假拇指留进拳头，再把丝巾抽出来。');
    H(L, fist, 0.6);
    tl.wait(0.6);
    thumbIn(0, 1);
    H(R, { x: FX + 0.42, y: FY + 0.98, z: FZ - 0.2, rx: 0, rz: 0, c: 0.45, pinch: 1 }, 0.4);
    tl.wait(0.45);
    tl.to(s, { inTip: 0 }, 0);
    tl.to(s, { k: 0.4 }, 0.5);
    tl.wait(0.5);
    tl.to(s, { m: 0, k: 0 }, 0.6);
    H(R, { x: 1.0, y: 3.35, z: 0.7 }, 0.7);
    tl.wait(2.6);
  },
};
