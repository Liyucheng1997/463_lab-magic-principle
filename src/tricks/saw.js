import * as THREE from 'three';
import * as M from '../core/mats.js';
import { mesh, rbox, cyl, goldFrame, goldStar, casterLeg } from '../props.js';
import { makeAssistant } from '../core/person.js';

// 人体切割：箱子里其实有两个人。人物以米建模，这里 1 米 = U。
const U = 1.85, Y = 1.3; // Y：箱底高度

/** 把“站姿坐标”的助手放倒：头朝 dir 方向，脸朝上 */
function lying(dir, opt) {
  const a = makeAssistant(opt), g = new THREE.Group();
  a.rotation.set(-Math.PI / 2, 0, 0); // 站姿 y → 世界 -z，脸 +z → +y
  g.add(a);
  g.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
  g.scale.setScalar(U);
  g.userData = a.userData;
  g.userData.inner = a;
  return g;
}

export default {
  id: 'saw',
  group: 'grand',
  name: '人体切割',
  blurb: '把助手锯成两半再拼回去',
  keys: ['箱子里有两个人', '台面比看上去厚', '锯片落在两人之间'],
  set: 'stage',
  camera: { pos: [0, 2.7, 7.2], target: [0, 1.6, 0] },
  reveal: { pos: [0.6, 3.6, 5.9], target: [0, 1.55, 0] },
  backstage: { pos: [-3.4, 3.8, -3.6], target: [0, 1.4, 0] },
  dossier: {
    principles: ['extra', 'camouflage', 'gimmick'],
    why: '一颗头、一双脚，中间一只箱子，你会自动把它们连成一个人。箱体的描金边框又把视线引向表面，没人去量台面到底有多厚。',
    origin: '1921 年 1 月，英国魔术师 P. T. 塞尔比特在伦敦首次公开演出锯人；同年美国的霍勒斯·戈尔丁推出了头脚都露在外面的版本，成为后来的主流。',
    spot: '看台面的侧边：涂黑的斜面会让它显得很薄。再比一比箱子的长度，一个人伸直了，两头是不该都露出来的。',
  },

  build(ctx) {
    const { tl, root } = ctx;
    const lac = M.lacquer(0x0c2f7a), inner = M.velvet(0x3a0610, { rx: 4, ry: 4 }), gold = M.gold();
    const slab = M.lacquer(0x121216, { roughness: 0.5 }), silver = M.silver(), steel = M.steel();
    ctx.ghost([lac, inner], 0.1);
    ctx.ghost(slab, 0.16);
    ctx.ghost(gold, 0.55);

    const L = 1.62, BH = 0.78, D = 0.86;
    const half = (dir) => {
      const g = new THREE.Group(), cx = (dir * L) / 2, cy = Y + BH / 2, t = 0.045;
      // 四面板 + 外端开口（头颈 / 脚踝孔）
      g.add(mesh(rbox(L, t, D, 0.015), lac, [cx, Y + t / 2, 0]), mesh(rbox(L + 0.03, t * 1.2, D + 0.04, 0.02), lac, [cx, Y + BH, 0]));
      for (const s of [-1, 1]) g.add(mesh(rbox(L, BH, t, 0.015), lac, [cx, cy, s * (D / 2 - t / 2)]), mesh(rbox(L - 0.02, BH - 0.06, 0.01, 0.003), inner, [cx, cy, s * (D / 2 - t - 0.006)]));
      const hole = (r1, dz) => {
        const s = new THREE.Shape(); s.moveTo(-D / 2, -BH / 2); s.lineTo(D / 2, -BH / 2); s.lineTo(D / 2, BH / 2); s.lineTo(-D / 2, BH / 2); s.closePath();
        for (const z of dz) { const h = new THREE.Path(); h.absarc(z, dir < 0 ? 0.0 : -0.1, r1, 0, Math.PI * 2, true); s.holes.push(h); }
        const e = mesh(new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 40 }), lac, [dir * L - (dir > 0 ? t : 0), cy, 0], [0, Math.PI / 2, 0]);
        g.add(e);
        for (const z of dz) g.add(mesh(new THREE.TorusGeometry(r1, 0.018, 12, 48), gold, [dir * (L + 0.005), cy + (dir < 0 ? 0 : -0.1), -z], [0, Math.PI / 2, 0]));
      };
      if (dir < 0) hole(0.155, [0]); else hole(0.115, [-0.17, 0.17]);
      // 正背两面：描金嵌板、五角星、搭扣
      for (const s of [-1, 1]) {
        const f = new THREE.Group();
        f.position.set(cx, cy, (s * D) / 2 + s * 0.006); if (s < 0) f.rotation.y = Math.PI;
        f.add(goldFrame(L - 0.1, BH - 0.1, 0.024, gold), goldFrame(L - 0.24, BH - 0.24, 0.01, gold));
        const st = goldStar(0.13, 0.02, gold); f.add(st);
        for (const q of [-1, 1]) { const m = goldStar(0.05, 0.014, gold); m.position.x = q * 0.42; f.add(m); }
        g.add(f);
        for (const y of [-0.22, 0.22]) g.add(mesh(rbox(0.05, 0.09, 0.02, 0.006), silver, [dir * 0.035, cy + y, s * (D / 2 + 0.012)]));
      }
      const lid = goldFrame(L - 0.1, D - 0.1, 0.02, gold); lid.position.set(cx, Y + BH + 0.03, 0); lid.rotation.x = Math.PI / 2; g.add(lid);
      // 台面：正面斜切涂黑，看着只有一条金线那么厚
      const sh = new THREE.Shape(); const w = D / 2 + 0.16;
      sh.moveTo(-w, 0); sh.lineTo(w, 0); sh.lineTo(w, -0.05); sh.lineTo(w - 0.17, -0.3); sh.lineTo(-w + 0.17, -0.3); sh.lineTo(-w, -0.05); sh.closePath();
      const tb = new THREE.ExtrudeGeometry(sh, { depth: L + 0.12, bevelEnabled: false });
      g.add(mesh(tb, slab, [dir > 0 ? 0.0 : -(L + 0.12), Y, 0], [0, Math.PI / 2, 0]));
      const ed = mesh(rbox(L + 0.12, 0.05, 0.02, 0.006), gold, [dir * (L + 0.12) / 2, Y - 0.025, w + 0.005]); g.add(ed, ed.clone().translateZ(-2 * w - 0.01));
      for (const x of [0.16, L - 0.04]) for (const z of [-0.33, 0.33]) { const leg = casterLeg(Y - 0.3, silver); leg.position.set(dir * x, 0, z); g.add(leg); }
      g.add(mesh(cyl(0.018, 0.018, L - 0.2, 16), silver, [cx, 0.42, -0.33], [0, 0, Math.PI / 2]), mesh(cyl(0.018, 0.018, 0.66, 16), silver, [dir * 0.16, 0.42, 0], [Math.PI / 2, 0, 0]));
      return g;
    };
    const GL = half(-1), GR = half(1);

    // 助手 A：头露在左端，双腿蜷到胸前，整个人都在左半箱
    const by = Y + 0.3;
    const A = lying(-1, {
      key: 'sawA', skirt: 0.55, color: 0x1c6fe0, head: { pos: [0, 1.6, -0.01], rot: [0.12, 0, 0] }, shoes: false, hands: { c: 0.35 },
      pose: { hip: [0, 1.02, -0.055], chest: [0, 1.27, -0.02], neck: [0, 1.42, -0.02], sh: [0.145, 1.375, -0.03], el: [0.19, 1.15, 0.0], wr: [0.12, 0.98, 0.13], hp: [0.075, 0.99, -0.04], kn: [0.08, 1.19, 0.2], an: [0.07, 0.86, 0.1], Rtoe: [0.08, 0.78, 0.16], Ltoe: [-0.08, 0.78, 0.16] },
    });
    // 头在 x = -(1.6-δ)·U + X
    A.position.set(0.98, by, 0);
    GL.add(A);
    const headA = A.userData.head;

    // 助手 B：双脚伸出右端，身体折叠在右半箱和加厚台面里
    const B = lying(1, {
      key: 'sawB', skirt: 0.4, color: 0xff8a1a, hair: 0x120c0a, shoes: false, hands: { c: 0.4 }, head: { pos: [0, 0.56, -0.13], rot: [-0.25, 0, 0] },
      pose: { hip: [0, 0.98, -0.1], chest: [0, 0.76, -0.155], neck: [0, 0.65, -0.14], sh: [0.14, 0.7, -0.14], el: [0.165, 0.86, -0.06], wr: [0.08, 0.74, 0.02], hp: [0.075, 0.99, -0.08], kn: [0.085, 0.72, 0.13], an: [0.09, 0.33, 0.0], Rtoe: [0.095, 0.3, 0.1], Ltoe: [-0.095, 0.3, 0.1] },
    });
    B.position.set(0, by, 0);
    B.position.x = 0.02 + 1.2 * U; // 站姿 y=0.33 的脚踝落在箱外
    B.rotation.y = Math.PI / 2;
    B.position.x = L + 0.06 - 0; 
    GR.add(B);
    // 朝 +x 的是脚：站姿 y 越小越靠外
    B.position.x = L + 0.3 * U + 0.02;

    // 露在外面的那双脚：独立的鞋，方便摆动
    const feet = new THREE.Group();
    feet.position.set(L + 0.05, by, 0);
    const shoeSrc = makeAssistant({ key: 'sawB', shoes: true }).children.at(-1);
    shoeSrc.children.slice().forEach((c, i) => {
      const s = new THREE.Group(); s.add(c); c.position.set(0, -0.085, 0.0); c.rotation.y = 0;
      s.scale.setScalar(U); s.rotation.set(0, Math.PI / 2, Math.PI / 2 - 0.1, 'YXZ'); s.position.set(0.05, 0.0, (i ? 1 : -1) * 0.17);
      s.rotation.set(-Math.PI / 2, 0, -Math.PI / 2, 'YXZ');
      feet.add(s);
    });
    GR.add(feet);

    // 锯片：两块带齿钢板（切完留在断面上）
    const blade = new THREE.Group();
    const bs = new THREE.Shape(); const bw = 0.56, bh = 0.86;
    bs.moveTo(-bw, bh); bs.lineTo(-bw, 0); for (let i = 0; i < 28; i++) { bs.lineTo(-bw + ((i + 0.5) / 28) * bw * 2, -0.045); bs.lineTo(-bw + ((i + 1) / 28) * bw * 2, 0); } bs.lineTo(bw, bh); bs.closePath();
    blade.add(mesh(new THREE.ExtrudeGeometry(bs, { depth: 0.016, bevelEnabled: false }), steel, [-0.008, 0, 0], [0, Math.PI / 2, 0]));
    blade.add(mesh(rbox(0.07, 0.09, 1.24, 0.02), M.woodMat({ key: 'grip', base: [84, 44, 22] }), [0, bh + 0.03, 0]));
    for (const z of [-0.42, 0.42]) blade.add(mesh(new THREE.TorusGeometry(0.075, 0.018, 12, 32, Math.PI), M.brass(), [0, bh + 0.07, z], [0, Math.PI / 2, 0]));
    blade.position.set(0, 2.42, 0);
    root.add(GL, GR, blade);

    const { R, L: LH, H, mag } = ctx.magician({ set: 'stage', x: 0.62, z: -1.0, R: { x: 1.2, y: 2.25, z: -0.45, c: 0.3 }, L: { x: 0.35, y: 2.25, z: -0.45, c: 0.3 } });
    const body = mag.userData.body;
    // 魔术师右手扶着锯
    const gripAt = (y) => ({ x: 0, y: y + bh + 0.17, z: -0.46, c: 0.95, tm: 1 });

    ctx.label(headA, '助手 A：只露出头', { off: [0, 0.1, 0] });
    ctx.label(A, '她的腿蜷到了胸前', { off: [0, 0.25, -1.1] });
    ctx.label(feet, '脚是助手 B 的', { tone: 'warn', off: [0.1, 0.15, 0] });
    ctx.label(B, 'B 折叠在箱子和台面里', { tone: 'warn', off: [0, -0.1, -0.8] });
    ctx.label([0, Y - 0.2, 0.6], '台面比看上去厚得多', { tone: 'plain', when: () => GL.position.x > -0.05 });

    const wiggle = (obj, key, amp, n) => {
      for (let i = 0; i < n; i++) { tl.to(obj, { [key]: i % 2 ? -amp : amp }, 0.25); tl.wait(0.25); }
      tl.to(obj, { [key]: 0 }, 0.2);
      tl.wait(0.3);
    };

    tl.step('助手躺进箱子', '助手躺进长箱，头从一端伸出来，脚从另一端伸出来，还朝你动了动。', '她一进箱就把腿蜷到了胸前（蓝裙）。另一端那双脚属于第二位助手（橙裙），她早就藏在加厚的台面里。');
    tl.wait(0.8);
    wiggle(headA, 'ry', 0.4, 4);
    wiggle(feet, 'rx', 0.16, 4);
    tl.wait(0.6);

    tl.step('锯片落下', '一块带齿钢板从正中间切下去，把箱子连人一起切断。', '锯片落下的位置正好是两个人之间的空当，谁也碰不到。');
    H(LH, gripAt(2.42), 0.5);
    tl.wait(0.5);
    const cutTo = (y, d, ease = 'io') => { tl.to(blade, { y }, d, { ease }); H(LH, gripAt(y), d, [], { ease }); tl.wait(d); };
    cutTo(2.05, 0.5); cutTo(2.15, 0.16); cutTo(1.9, 0.22); cutTo(2.0, 0.16); cutTo(1.7, 0.22); cutTo(1.8, 0.16); cutTo(Y + 0.05, 0.35);
    tl.wait(1.2);
    cutTo(2.42, 0.9);
    tl.wait(0.4);

    tl.step('一分为二', '两半箱子被推开，中间空空荡荡。头还在笑，脚还在动。', '两半箱子里各有一个完整的人，分开多远都没关系。');
    tl.to(body, { x: 0, z: -1.15 }, 0.8);
    H(R, { x: 0.55, y: 2.1, z: -0.55, c: 0.2 }, 0.6);
    H(LH, { x: -0.55, y: 2.1, z: -0.55, c: 0.2, tm: 0 }, 0.6);
    tl.to(blade, { y: 4.6 }, 0.8);
    tl.wait(0.6);
    tl.to(GL, { x: -0.85 }, 1.3);
    tl.to(GR, { x: 0.85 }, 1.3);
    H(R, { x: 1.0 }, 1.0); H(LH, { x: -1.0 }, 1.0);
    tl.wait(1.5);
    H(R, { x: 0.5, y: 1.5, z: 0.1, rz: Math.PI, c: 0.05 }, 0.6); H(LH, { x: -0.5, y: 1.5, z: 0.1, rz: -Math.PI, c: 0.05 }, 0.6);
    tl.wait(0.5);
    wiggle(feet, 'rx', 0.16, 4);
    wiggle(headA, 'ry', 0.4, 4);
    tl.wait(0.6);

    tl.step('拼回去', '两半箱子重新合拢，助手朝你点点头，完好无损。', '合拢之后，第二位助手缩回台面，第一位伸直双腿起身。观众始终只见过一个人。');
    H(R, { x: 1.1, y: 2.2, z: -0.5, rz: 0, c: 0.2 }, 0.5); H(LH, { x: -1.1, y: 2.2, z: -0.5, rz: 0, c: 0.2 }, 0.5);
    tl.wait(0.4);
    tl.to(GL, { x: 0 }, 1.2);
    tl.to(GR, { x: 0 }, 1.2);
    H(R, { x: 0.5 }, 1.2); H(LH, { x: -0.5 }, 1.2);
    tl.wait(1.5);
    wiggle(headA, 'ry', 0.35, 2);
    tl.wait(2.2);
  },
};
