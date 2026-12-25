import * as THREE from 'three';
import * as M from '../core/mats.js';
import { tube } from '../core/cloth.js';
import { mix, smooth } from '../core/sculpt.js';
import { mesh } from '../props.js';

// 剪绳复原：剪断的是另一小段绳，主绳从头到尾完好。
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GRIP = V(0.0, -0.215, 0.16); // 拳心通道

function makeScissors() {
  const g = new THREE.Group(), st = M.silver({ roughness: 0.16 }), arms = [];
  for (const s of [1, -1]) {
    const a = new THREE.Group();
    const b = new THREE.Shape();
    b.moveTo(0.1, -0.05); b.lineTo(0.1, 0.055); b.quadraticCurveTo(-0.5, 0.075, -1.0, 0.0); b.lineTo(-0.92, -0.012); b.quadraticCurveTo(-0.45, -0.02, 0.1, -0.05);
    a.add(mesh(new THREE.ExtrudeGeometry(b, { depth: 0.022, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), st, [0, 0, s > 0 ? 0 : -0.03]));
    const h = new THREE.CatmullRomCurve3([V(0.05, 0, 0), V(0.3, -0.03, 0), V(0.55, -0.12, 0)]);
    a.add(mesh(new THREE.TubeGeometry(h, 20, 0.032, 12), st));
    const ringM = mesh(new THREE.TorusGeometry(0.15, 0.034, 14, 48), M.lacquer(0x111114), [0.72, -0.17, 0]); ringM.scale.set(1.15, 0.85, 1);
    a.add(ringM);
    const w = new THREE.Group(); w.scale.y = s; w.add(a);
    arms.push(a); g.add(w);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.09, 20), M.gold(), [0, 0, 0], [Math.PI / 2, 0, 0]));
  g.userData.onProp = (k, v) => { if (k === 'o') arms.forEach((a) => (a.rotation.z = -v)); };
  return g;
}

export default {
  id: 'rope',
  group: 'parlor',
  name: '剪绳复原',
  blurb: '一刀剪断的绳子，又长回去了',
  keys: ['被剪的是藏起来的小绳圈', '拳头遮住接头', '主绳从没断过'],
  set: 'table',
  camera: { pos: [0, 3.1, 7.8], target: [0.1, 2.15, 0] },
  dossier: {
    principles: ['extra', 'gimmick', 'sleight'],
    why: '两根绳子在拳头里“交接”，而拳头是合理的：拿绳子本来就要握着。你看到同样粗细、同样颜色的绳圈冒出来，就默认它和下面垂着的是同一根。',
    origin: '1584 年雷金纳德·斯科特在《巫术的揭露》里写过剪断带子再复原的办法，他想证明这是手艺，和巫术无关。它也因此成为最早被写进书里的魔术解密之一。',
    spot: '看绳圈从拳头里出来的方向。如果魔术师不肯在剪之前张开手让你看绳子中段，中段多半有问题。',
  },

  build(ctx) {
    const { tl, root } = ctx;
    const LZ = 0.55, LX = -0.3, LY = 2.75;
    const { R, L, H } = ctx.magician({ R: { x: 2.4, y: 1.5, z: 0.5, c: 0.35 }, L: { x: LX, y: LY, z: LZ, c: 0.92 } });
    L.rotation.z = Math.PI / 2; // 虎口朝上
    L.userData.tm = 1;

    const r = 0.062, mat = M.rope(0xf3eee2), fake = M.rope(0xf3eee2);
    const main = tube(mat, { r, seg: 220, vPerUnit: 5 }), a = tube(fake, { r, seg: 70, vPerUnit: 5 }), b = tube(fake, { r, seg: 70, vPerUnit: 5 });
    ctx.onXray((on) => { fake.color.set(on ? 0xff9f0a : 0xf3eee2); });
    root.add(main, a, b);
    const s = new THREE.Object3D(); // h 绳圈冒出的高度，cut 剪开的程度，pull 主绳拉直，gone 小绳收走
    Object.assign(s.userData, { h: -0.25, cut: 0, pull: 0, sway: 0 });

    const g = V(0, 0, 0), g2 = V(0, 0, 0);
    ctx.frame((t) => {
      g.copy(GRIP).applyEuler(L.rotation).add(L.position);
      g2.copy(GRIP).applyEuler(R.rotation).add(R.position);
      const u = s.userData, sw = Math.sin(t * 2.2) * 0.03 + u.sway;
      // 形状甲：对折挂在拳头里；形状乙：两手之间拉开
      const A = [[-0.34 + sw, -2.15, 0.06], [-0.28 + sw * 0.7, -1.5, 0.05], [-0.18 + sw * 0.4, -0.85, 0.02], [-0.07, -0.2, 0], [0, 0.1, 0], [0.07, -0.2, 0.0], [0.16 + sw * 0.4, -0.8, 0.02], [0.3 + sw * 0.7, -1.4, 0.04], [0.33 + sw, -1.95, 0.03]].map(([x, y, z]) => V(g.x + x, g.y + y, g.z + z));
      const D = g2.clone().sub(g);
      const at = (k, y) => g.clone().addScaledVector(D, k).add(V(0, y, 0));
      const B = [at(-0.05, -0.85).add(V(-0.12 + sw, 0, 0)), at(-0.04, -0.4).add(V(-0.1, 0, 0)), at(0, 0), at(0.25, -0.1), at(0.5, -0.14), at(0.75, -0.1), at(1, 0), at(1.04, -0.4).add(V(0.1, 0, 0)), at(1.05, -0.8).add(V(0.12 + sw, 0, 0))];
      const k = smooth(0, 1, u.pull);
      main.set(A.map((p, i) => p.lerp(B[i], k)));
      // 小绳圈：两截在顶端相接，剪开后各倒向一边
      const e = u.cut, y0 = -0.1, top = 0.16 + Math.max(0, u.h);
      const hid = u.h < 0 ? 0.55 : 1;
      const half = (q) => {
        const x = q * (0.05 + 0.1 * Math.min(1, Math.max(0, u.h) * 2));
        return [V(g.x + q * 0.045, g.y + y0, g.z + 0.02), V(g.x + q * 0.05, g.y + mix(y0, top, 0.35) * hid, g.z + 0.02), V(g.x + x + q * e * 0.1, g.y + top * 0.72 * hid, g.z + 0.02), V(g.x + x * 0.75 + q * e * 0.24, g.y + top * 0.93 * hid - e * 0.02, g.z + 0.02), V(g.x - q * 0.012 + q * e * 0.4, g.y + top * hid - e * 0.1, g.z + 0.02)];
      };
      a.set(half(-1)); b.set(half(1));
      a.visible = b.visible = ctx.xr || u.h > -0.2;
      if (u.gone > 0.5) a.visible = b.visible = ctx.xr;
    });
    ctx.onXray((on) => (ctx.xr = on));

    const sc = makeScissors();
    sc.position.set(2.35, 0.04, 1.3); sc.rotation.set(-Math.PI / 2, 0, 0.3); sc.userData.o = 0.18;
    root.add(sc);
    const mid = new THREE.Object3D(), fk = new THREE.Object3D(); root.add(mid, fk);
    ctx.frame(() => { mid.position.copy(g).add(V(0.0, -0.75, 0)); fk.position.copy(g).add(V(0.05, 0.1 + Math.max(0, s.userData.h), 0)); });
    ctx.label(fk, '藏在手里的一小段绳', { tone: 'warn' });
    ctx.label(mid, '主绳：完好的一整根', { off: [0.16, 0, 0], when: () => s.userData.pull < 0.3 });

    tl.step('一根长绳', '一根雪白的棉绳，对折握在左手里，两头垂下来。', '左手里还藏着一小段同样的绳子（橙色），弯成圈，躲在主绳折弯的地方。');
    tl.wait(0.6);
    tl.to(s, { sway: 0.12 }, 0.5); tl.wait(0.5); tl.to(s, { sway: -0.08 }, 0.5); tl.wait(0.5); tl.to(s, { sway: 0 }, 0.4);
    tl.wait(1.6);

    tl.step('拉出中段', '右手从拳头上方拉出“绳子的中间”，露出一个绳圈。', '拉出来的是那一小段。主绳的折弯压在拳头里，一直没有露面。');
    H(R, { x: LX + 0.45, y: LY + 0.85, z: LZ - 0.2, c: 0.4, pinch: 1 }, 0.7);
    tl.wait(0.75);
    tl.to(s, { h: 0.62 }, 0.7);
    H(R, { y: LY + 1.42 }, 0.7);
    tl.wait(0.9);
    H(R, { x: 2.3, y: 0.85, z: 0.85, pinch: 0, c: 0.4 }, 0.7);
    tl.wait(1.2);

    tl.step('一刀两断', '剪刀张开，咔嚓一声，绳圈断成两截。', '剪断的是小绳圈。真正的长绳就在下方几厘米，毫发无伤。');
    H(R, { x: 2.75, y: 0.55, z: 1.05, c: 0.72, tm: 0.8 }, 0.35);
    tl.wait(0.4);
    const top = [LX + 0.22, LY + 0.76, LZ + 0.18];
    const cutP = { x: top[0] + 0.42, y: top[1], z: top[2] + 0.02 };
    H(R, { x: cutP.x + 0.78, y: cutP.y + 0.28, z: cutP.z - 0.18 }, 0.9);
    tl.to(sc, { ...cutP, rx: 0, rz: 0, o: 0.32 }, 0.9);
    tl.wait(1.1);
    tl.to(sc, { o: 0.02 }, 0.16, { ease: 'in' });
    tl.to(s, { cut: 1 }, 0.3, { at: 0.12 });
    tl.wait(1.3);

    tl.step('塞回去', '放下剪刀，把断头塞进拳头，揉一揉。', '断掉的小绳段被压进左手掌心，一直藏到表演结束，再悄悄处理掉。');
    H(R, { x: 2.75, y: 0.55, z: 1.05 }, 0.8);
    tl.to(sc, { x: 2.35, y: 0.04, z: 1.3, rx: -Math.PI / 2, rz: 0.3, o: 0.18 }, 0.8);
    tl.wait(0.85);
    H(R, { x: LX + 0.42, y: LY + 0.95, z: LZ - 0.25, c: 0.35, tm: 0, rx: 0.3 }, 0.6);
    tl.wait(0.6);
    tl.to(s, { h: -0.25, cut: 0.2 }, 0.45);
    H(R, { y: LY + 0.52 }, 0.45);
    tl.wait(0.5);
    for (const dx of [0.1, -0.06, 0.08, 0]) { H(R, { x: LX + 0.42 + dx }, 0.14); tl.wait(0.14); }
    tl.to(s, { gone: 1 }, 0);
    tl.wait(0.5);

    tl.step('完好如初', '右手捏住绳头用力一拉，整根绳子绷直了，连个结都没有。', '主绳本来就是完整的，拉直它只是在展示事实。你看到的“断”，发生在另一根绳子上。');
    H(R, { x: LX + 0.85, y: LY - 0.35, z: LZ, c: 0.92, tm: 1, rx: 0, rz: -Math.PI / 2 }, 0.6);
    tl.wait(0.65);
    tl.to(s, { pull: 1 }, 0.9);
    H(L, { x: -1.45, y: 2.55 }, 0.9);
    H(R, { x: 1.45, y: 2.55 }, 0.9);
    tl.wait(1.1);
    for (const d of [0.1, -0.02, 0.08, 0]) { H(R, { x: 1.45 + d }, 0.14); H(L, { x: -1.45 - d }, 0.14); tl.wait(0.15); }
    tl.wait(2.4);
  },
};
