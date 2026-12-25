import * as THREE from 'three';
import * as M from '../core/mats.js';
import { mesh, rbox, goldFrame, goldStar, casterLeg } from '../props.js';
import { makeAssistant } from '../core/person.js';
import { makeHand } from '../core/hand.js';
import { tube } from '../core/cloth.js';
import { smooth } from '../core/sculpt.js';

// 之字箱：中段推到一边，人其实侧着身子挤在重叠的那条缝里。
const U = 1.85, BASE = 0.34, W = 1.16, D = 0.86, T = 0.04;
const Y0 = BASE, Y1 = BASE + 1.12, Y2 = BASE + 2.18, Y3 = BASE + 3.38;
const SLIDE = 0.66;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** 让身体中段弯向一侧的形变目标 */
function bendable(m) {
  const g = new THREE.BufferGeometry(), src = m.geometry;
  for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
  g.setIndex(src.index);
  const p = src.attributes.position, q = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), k = smooth(0.42, 0.78, y) * smooth(1.46, 1.22, y);
    q[i * 3] = k * (0.168 - x * 0.38); q[i * 3 + 1] = 0; q[i * 3 + 2] = k * p.getZ(i) * 0.12;
  }
  g.morphAttributes.position = [new THREE.BufferAttribute(q, 3)];
  g.morphTargetsRelative = true;
  m.geometry = g;
  m.updateMorphTargets();
}

export default {
  id: 'zigzag',
  group: 'grand',
  name: '之字箱',
  blurb: '把人切成三段，中段推到一边',
  keys: ['箱子比看上去宽', '人侧身挤在重叠处', '刀片只有把手那半边是真的'],
  set: 'stage',
  camera: { pos: [-0.1, 2.6, 7.0], target: [-0.1, 1.95, 0] },
  reveal: { pos: [2.6, 3.1, 6.6], target: [0.25, 1.85, 0] },
  backstage: { pos: [-3.2, 3.2, -3.4], target: [0.2, 1.8, 0] },
  dossier: {
    principles: ['camouflage', 'gimmick', 'misdirect'],
    why: '箱子边缘的黑色宽边看着像装饰，你会把它当成“箱子以外”。其实黑边后面也是可以站人的空间，中段推开后留下的重叠，比你估计的宽得多。',
    origin: '由罗伯特·哈宾发明，1965 年首次公开。他把图纸写进自己的书里，只印了五百册，买书的人才有权搭建。它是 20 世纪被表演得最多的大型幻术之一。',
    spot: '目测中段推开的距离，它从来不会超过箱宽的三分之二。剩下的三分之一，就是人藏身的地方。',
  },

  build(ctx) {
    const { tl, root } = ctx;
    const lac = M.lacquer(0x7a0c16), inner = M.velvet(0x120608, { rx: 3, ry: 3 }), gold = M.gold(), black = M.velvet(0x050506, { sheen: 0.15 }), steel = M.steel();
    ctx.ghost([lac, black], 0.1); ctx.ghost(inner, 0.06); ctx.ghost(gold, 0.5);

    // 底座
    const base = new THREE.Group();
    base.add(mesh(rbox(W + 0.75, 0.1, D + 0.3, 0.03), M.lacquer(0x101014), [0.25, BASE - 0.05, 0]), mesh(rbox(W + 0.77, 0.02, D + 0.32, 0.008), gold, [0.25, BASE - 0.05, 0]));
    for (const x of [-0.55, 1.05]) for (const z of [-0.4, 0.4]) { const l = casterLeg(BASE - 0.1, M.silver(), 0.05); l.position.set(x, 0, z); base.add(l); }
    root.add(base);

    /** 一段箱体；hole 为门上的孔 */
    const section = (y0, y1, hole, paint) => {
      const g = new THREE.Group(), h = y1 - y0 - 0.012, cy = (y0 + y1) / 2;
      g.add(mesh(rbox(T, h, D, 0.012), lac, [-W / 2 + T / 2, cy, 0]), mesh(rbox(T, h, D, 0.012), lac, [W / 2 - T / 2, cy, 0]), mesh(rbox(W, h, T, 0.012), lac, [0, cy, -D / 2 + T / 2]));
      g.add(mesh(rbox(W - 0.06, h - 0.02, 0.01, 0.004), inner, [0, cy, -D / 2 + T + 0.008]));
      const door = new THREE.Group(); door.position.set(-W / 2, cy, D / 2);
      const s = new THREE.Shape(); s.moveTo(0, -h / 2); s.lineTo(W, -h / 2); s.lineTo(W, h / 2); s.lineTo(0, h / 2); s.closePath();
      const p = new THREE.Path(); p.absellipse(hole.x + W / 2, hole.y - cy, hole.rx, hole.ry, 0, Math.PI * 2, true); s.holes.push(p);
      door.add(mesh(new THREE.ExtrudeGeometry(s, { depth: T * 0.7, bevelEnabled: false, curveSegments: 48 }), lac));
      const ringG = mesh(new THREE.TorusGeometry(1, 0.045, 12, 64), gold, [hole.x + W / 2, hole.y - cy, T * 0.75]); ringG.scale.set(hole.rx, hole.ry, 0.3); door.add(ringG);
      // 两侧黑绒宽边：让箱子显得比实际窄
      for (const q of [0.055, W - 0.055]) door.add(mesh(rbox(0.1, h - 0.01, 0.008, 0.003), black, [q, 0, T * 0.75]));
      const f = goldFrame(W - 0.24, h - 0.1, 0.016, gold); f.position.set(W / 2, 0, T * 0.8); door.add(f);
      paint?.(door, cy);
      for (const y of [-h * 0.32, h * 0.32]) door.add(mesh(rbox(0.05, 0.12, 0.03, 0.008), gold, [0.0, y, T * 0.6]));
      door.add(mesh(new THREE.SphereGeometry(0.032, 20, 14), gold, [W - 0.055, 0, T * 1.3]));
      g.add(door);
      root.add(g);
      return { g, door };
    };
    const star = (x, y, r) => (d, cy) => { const s = goldStar(r, 0.016, gold); s.position.set(x + W / 2, y - cy, T * 0.8); d.add(s); };
    const HY = BASE + 1.578 * U;
    const top = section(Y2, Y3, { x: 0, y: HY - 0.02, rx: 0.185, ry: 0.235 }, (d, cy) => { star(0, Y2 + 0.24, 0.085)(d, cy); });
    const mid = section(Y1, Y2, { x: 0.29, y: Y1 + 0.42, rx: 0.12, ry: 0.13 }, (d, cy) => { star(-0.1, cy, 0.2)(d, cy); });
    const low = section(Y0, Y1, { x: -0.1, y: Y0 + 0.16, rx: 0.15, ry: 0.12 }, (d, cy) => { star(0, cy + 0.15, 0.13)(d, cy); });
    for (const y of [Y3, Y1, Y2]) { const m = mesh(rbox(W + 0.05, 0.028, D + 0.05, 0.01), gold, [0, y, 0]); (y === Y3 ? top.g : y === Y2 ? top.g : low.g).add(m); if (y !== Y3) m.scale.y = 0.4; }
    top.g.add(mesh(rbox(W + 0.12, 0.09, D + 0.12, 0.03), lac, [0, Y3 + 0.05, 0]));

    // 助手
    const girl = makeAssistant({ key: 'zig', skirt: 0.42, color: 0x1f9d8f, hands: false, pose: { el: [0.17, 1.12, 0.06], wr: [0.06, 1.12, 0.14], sh: [0.142, 1.362, -0.012] } });
    girl.scale.setScalar(U); girl.position.set(0, BASE, -0.02);
    const bodyMeshes = girl.children.slice(0, 2); bodyMeshes.forEach(bendable);
    girl.userData.k = 0;
    girl.userData.onProp = (k, v) => { if (k === 'k') bodyMeshes.forEach((m) => (m.morphTargetInfluences[0] = v)); };
    root.add(girl);
    // 门孔后的一点补光，让脸看得清
    const glowL = new THREE.PointLight(0xffe2c4, 1.5, 1.3, 1.2); glowL.position.set(0.05, HY + 0.12, 0.36); root.add(glowL);
    // 从中段箱门孔里伸出来的手，跟着箱子走；小臂由肘部连过去
    const hand = makeHand(1, { c: 0.25 }); hand.scale.setScalar(0.2); hand.userData.fore.quaternion.identity();
    hand.position.set(0.29, Y1 + 0.42, D / 2 + 0.1); hand.rotation.set(0.1, 0, 0);
    mid.g.add(hand);
    const arm = tube(M.skin({ rep: 1, vertexColors: false, color: 0xd79a78 }), { r: 0.052, seg: 40, sides: 16 });
    root.add(arm);
    ctx.frame(() => {
      const mx = mid.g.position.x, k = girl.userData.k;
      arm.visible = hand.visible;
      arm.set([V(0.1 + k * 0.33, BASE + 1.3 * U, 0.02), V(0.2 + k * 0.42, BASE + 1.1 * U, 0.08), V(mx + 0.29, Y1 + 0.43, D / 2 - 0.02)]);
    });

    // 两片宽刀
    const blades = [Y1, Y2].map((y) => {
      const g = new THREE.Group();
      g.add(mesh(rbox(1.3, 0.014, 0.52, 0.004), steel, [-0.65, 0, 0]));
      const fake = mesh(rbox(0.62, 0.018, 0.54, 0.004), new THREE.MeshBasicMaterial({ color: 0x0a84ff, transparent: true, opacity: 0.5 }), [-0.33, 0, 0]); fake.userData.noShadow = true; g.add(fake); ctx.backstage(fake);
      for (const z of [-0.14, 0.14]) g.add(mesh(rbox(0.1, 0.03, 0.03, 0.01), gold, [-1.34, 0, z]));
      g.add(mesh(rbox(0.05, 0.05, 0.36, 0.02), M.lacquer(0x0d0d10), [-1.4, 0, 0]));
      g.position.set(-2.4, y, 0.1); g.visible = false;
      root.add(g);
      return g;
    });
    ctx.frame(() => blades.forEach((b) => (b.visible = b.position.x > -2.35)));

    const { R, L, H, mag } = ctx.magician({ set: 'stage', x: -1.75, z: -0.15, ry: 0.35, R: { x: -1.2, y: 1.75, z: 0.5, c: 0.25 }, L: { x: -2.2, y: 1.6, z: 0.35, c: 0.3 } });
    const body = mag.userData.body;

    const gap = V(0.42, Y1 + 0.75, 0);
    ctx.label(gap, '整个人侧身挤在这条重叠的缝里', { when: () => girl.userData.k > 0.6 });
    ctx.label([-W / 2 + 0.06, Y2 + 0.8, D / 2], '黑边后面也是空间', { tone: 'plain' });
    ctx.label(hand, '手是真的，胳膊伸长了够过来', { tone: 'warn', when: () => girl.userData.k > 0.6 });
    ctx.label(blades[0], '蓝色部分是空的，碰不到人', { off: [-0.33, 0, 0.3], when: () => blades[0].position.x > -0.4 });

    const doors = [top.door, mid.door, low.door];
    doors.forEach((d) => (d.rotation.y = -2.1));
    tl.to(hand, { s: 0.0001 }, 0);
    tl.step('走进箱子', '一只直立的箱子分成三段。助手走进去站好，三扇门依次关上。', '三段箱子的两侧都有黑绒宽边，看上去只是花边。真正的内部宽度，比金框围出来的大得多。');
    tl.wait(1.4);
    doors.forEach((d, i) => { tl.to(d, { ry: 0 }, 0.7, { at: i * 0.28 }); });
    tl.wait(1.4);
    tl.to(hand, { s: 0.2 }, 0.3);
    tl.wait(0.5);
    for (const a of [0.25, -0.25, 0.25, 0]) { tl.to(hand, { rz: a }, 0.18); tl.wait(0.18); }
    tl.wait(0.8);

    tl.step('插进两把宽刀', '两把钢刀从侧面插进去，把箱子分成三截。', '刀片插到一半就只剩一层薄皮了（蓝色），助手把身子一侧，正好让开。你听见的“咔”是刀碰到了箱壁。');
    [1, 0].forEach((i) => {
      const b = blades[i], y = i ? Y2 : Y1;
      H(R, { x: -2.3, y: y + 0.12, z: 0.42, c: 0.8, tm: 0.8 }, 0.45); tl.wait(0.45);
      tl.to(b, { x: -1.5 }, 0.01); tl.to(b, { x: 0.62 }, 0.75, { at: 0.02 });
      if (i) tl.to(girl, { k: 0.45 }, 0.6, { at: 0.2 });
      H(R, { x: -1.0 }, 0.75);
      tl.wait(1.0);
    });
    tl.wait(0.5);

    tl.step('推开中段', '魔术师抓住中段，用力一推。肚子去了右边，头和脚还在原地。', '助手的头和脚没动，腰和胸侧着弯过去，挤进中段与上下段重叠的那一条。从正面量，重叠有三十厘米左右，足够一个侧身的人。');
    H(R, { x: -0.62, y: Y1 + 0.55, z: 0.55, c: 0.2, tm: 0 }, 0.5);
    tl.wait(0.6);
    tl.to(mid.g, { x: SLIDE }, 1.6);
    tl.to(girl, { k: 1 }, 1.6);
    tl.to(body, { x: -1.35 }, 1.6);
    H(R, { x: -0.62 + SLIDE * 0.72 }, 1.6);
    tl.wait(2.0);
    H(R, { x: -0.75, y: 1.8, z: 0.6, c: 0.05, rz: 0.9 }, 0.6);
    for (const a of [0.25, -0.25, 0.25, 0]) { tl.to(hand, { rz: a }, 0.18); tl.wait(0.18); }
    tl.to(girl.userData.head, { ry: 0.25 }, 0.3); tl.wait(0.4); tl.to(girl.userData.head, { ry: -0.2 }, 0.4); tl.wait(0.4); tl.to(girl.userData.head, { ry: 0 }, 0.3);
    tl.wait(1.2);

    tl.step('复原', '推回中段，抽出刀片，开门。助手完整地走了出来。', '身体弯曲的时间不到一分钟，助手靠柔韧和练习撑下来。这个节目里真正的魔术师，是箱子里的那一位。');
    H(R, { x: 0.05, y: Y1 + 0.55, z: 0.6, rz: 0, c: 0.6 }, 0.5);
    tl.wait(0.55);
    tl.to(mid.g, { x: 0 }, 1.3); tl.to(girl, { k: 0.4 }, 1.3); tl.to(body, { x: -1.75 }, 1.3);
    H(R, { x: -0.65 }, 1.3);
    tl.wait(1.5);
    [0, 1].forEach((i) => { H(R, { x: -1.0, y: (i ? Y2 : Y1) + 0.12, z: 0.42, c: 0.8 }, 0.3); tl.wait(0.3); tl.to(blades[i], { x: -2.4 }, 0.55); H(R, { x: -2.2 }, 0.55); tl.wait(0.6); });
    tl.to(girl, { k: 0 }, 0.4);
    tl.to(hand, { s: 0.0001 }, 0.2);
    doors.forEach((d, i) => tl.to(d, { ry: -2.1 }, 0.8, { at: 0.2 + i * 0.2 }));
    H(R, { x: -1.15, y: 1.8, z: 0.55, c: 0.05, rz: 0.9 }, 0.6);
    H(L, { x: -2.3, y: 1.8, z: 0.4 }, 0.6);
    tl.wait(2.8);
  },
};
