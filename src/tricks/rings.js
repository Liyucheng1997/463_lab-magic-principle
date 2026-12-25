import * as THREE from 'three';
import * as M from '../core/mats.js';

// 中国连环：一只“钥匙环”带缺口，缺口始终握在手里。
const KX = 0.75, KY = 2.0; // 钥匙环圆心
const RR = 0.95, TUBE = 0.042, GAP = 0.3;
const GRIP = [0, -0.2, 0.17]; // 握住的环截面在手的局部位置
const HANG = 1.82; // 挂住时，两环圆心距

export default {
  id: 'rings',
  group: 'parlor',
  name: '中国连环',
  blurb: '两只完整的铁环互相穿过',
  keys: ['钥匙环上的缺口', '握住缺口的手不松', '只让观众检查完整的环'],
  set: 'table',
  camera: { pos: [0, 3.0, 9.6], target: [0, 1.9, 0] },
  reveal: { pos: [2.6, 4.4, 6.8], target: [0.3, 1.9, 0], tall: 1 },
  backstage: { pos: [3.6, 4.4, -4.8], target: [0.4, 2.4, 0] },
  dossier: {
    principles: ['gimmick', 'misdirect', 'sleight'],
    why: '金属敲出的声响、递到你手里检查的那几只环，都在证明“铁环是实心的”。你检查的确实是实心的，有缺口的那只从没递出来。',
    origin: '连环是中国古彩戏法的代表，19 世纪随中国艺人的巡演传到欧洲，在西方被直接叫作 Chinese Linking Rings，成为舞台魔术的标准节目。',
    spot: '盯住那只从不换手、从不松开的手。真正自由的环会被抛来抛去，钥匙环不会。',
  },

  build(ctx) {
    const { tl, root } = ctx;
    const steel = M.chrome({ roughness: 0.09 });

    const key = new THREE.Group();
    key.position.set(KX, KY, 0);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(RR, TUBE, 24, 200, Math.PI * 2 - GAP), steel);
    arc.rotation.z = Math.PI / 2 + GAP / 2; // 缺口朝正上方
    // 表演时缺口被手指挡住，补一段；解密时露出断口
    const filler = new THREE.Mesh(new THREE.TorusGeometry(RR, TUBE, 24, 24, GAP), steel);
    filler.rotation.z = Math.PI / 2 - GAP / 2;
    const caps = new THREE.Group();
    const capMat = new THREE.MeshStandardMaterial({ color: 0x2f9bff, emissive: 0x0a84ff, emissiveIntensity: 1.2, roughness: 0.4 });
    for (const a of [Math.PI / 2 - GAP / 2, Math.PI / 2 + GAP / 2]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(TUBE * 1.25, 24, 16), capMat);
      m.position.set(RR * Math.cos(a), RR * Math.sin(a), 0);
      caps.add(m);
    }
    key.add(arc, filler, caps);
    ctx.onXray((on) => { filler.visible = !on; caps.visible = on; });

    // 完整的环挂在以钥匙环圆心为轴的支点上，转动支点 = 沿着钥匙环滑动
    const pivot = new THREE.Group();
    pivot.position.set(KX, KY, 0);
    pivot.rotation.z = Math.PI / 2;
    const solid = new THREE.Mesh(new THREE.TorusGeometry(RR, TUBE, 24, 200), steel);
    solid.position.set(0.25, 2.25, 0);
    pivot.add(solid);

    const g = GRIP;
    const { R, L, H } = ctx.magician({
      R: { x: KX - g[0], y: KY + RR - g[1], z: -g[2], c: 0.98 },
      L: { x: KX - 2.25, y: KY + 0.25 + RR - g[1], z: -g[2], c: 0.98 },
      z: -2.6,
    });
    R.userData.tm = L.userData.tm = 1;
    root.add(key, pivot);
    ctx.label([KX, KY + RR, 0], '钥匙环：这里有一道缺口');
    ctx.label(solid, '完整的环', { off: [RR, 0, 0], tone: 'plain' });

    // 左手提着完整环的顶端一起移动（支点在 90° 时：局部 x = 世界上方，局部 y = 世界左方）
    const carry = (lx, ly, dur, extra = {}) => {
      tl.to(solid, { x: lx, y: ly, ...extra }, dur);
      H(L, { x: KX - ly, y: KY + lx + RR - g[1] }, dur);
    };

    tl.step('两只铁环', '两只镀铬铁环，各自完整，互相敲得叮当响。', '右手那只是“钥匙环”，上面有一道缺口，一直握在手心里。左手那只才是完整的。');
    tl.wait(0.8);
    for (let i = 0; i < 2; i++) { carry(0.25, 1.94, 0.35); tl.wait(0.4); carry(0.25, 2.25, 0.35); tl.wait(0.6); }
    tl.wait(0.5);

    tl.step('一敲就穿', '左手的环举到右手的环上方，往下一敲，穿了进去。', '钢铁没有被穿透，是完整的环从缺口滑了进去。缺口正好在握拳的位置，手指一松一合就过去了。');
    // 环转成侧立，底边对准缺口
    tl.to(solid, { x: 2.1, y: 0, rx: Math.PI / 2 }, 1.0);
    H(L, { x: KX - 0.25, y: KY + 2.1 + 0.55, z: 0.5, c: 0.85 }, 1.0);
    tl.wait(1.2);
    tl.to(solid, { x: 1.55 }, 0.3);
    H(L, { y: KY + 1.55 + 0.55 }, 0.3);
    tl.wait(0.9);

    tl.step('套在一起', '左手松开，一只环挂在另一只上晃荡，怎么看都是套死的。', '握着缺口的右手始终不动。真要请观众检查，递出去的永远是完整的那只。');
    H(L, { x: -2.4, y: 1.7, z: 0.4, c: 0.35, tm: 0 }, 0.8);
    tl.to(solid, { x: HANG }, 0.8);
    tl.to(pivot, { rz: -Math.PI / 2 - 0.3 }, 0.8, { ease: 'in' });
    tl.wait(0.8);
    for (const [a, d] of [[0.18, 0.4], [-0.08, 0.35], [0, 0.3]]) { tl.to(pivot, { rz: -Math.PI / 2 + a }, d); tl.wait(d); }
    tl.wait(1.8);

    tl.step('再解开', '左手捏住下面的环往上一带，两只环又分开了。', '原路返回：把完整的环转回缺口的位置，滑出来。整套连环术靠的就是这道缺口和一只不松开的手。');
    const at = (phi, d = HANG) => ({ x: KX + d * Math.cos(phi) + 0.0, y: KY + d * Math.sin(phi) + 0.25, z: 0.62 });
    H(L, { ...at(-Math.PI / 2), c: 0.8, tm: 0.8 }, 0.7);
    tl.wait(0.9);
    for (let i = 1; i <= 6; i++) {
      const phi = -Math.PI / 2 - (i * Math.PI) / 6;
      tl.to(pivot, { rz: phi }, 0.22, { ease: 'lin' });
      H(L, at(phi), 0.22, [], { ease: 'lin' });
      tl.wait(0.22);
    }
    tl.to(solid, { x: 2.2 }, 0.35);
    H(L, at(-Math.PI * 1.5, 2.2), 0.35);
    tl.wait(0.5);
    tl.to(solid, { x: 0.25, y: 2.25, rx: 0 }, 0.9);
    H(L, { x: KX - 2.25, y: KY + 0.25 + RR - g[1], z: -g[2], c: 0.98, tm: 1 }, 0.9);
    tl.wait(2.6);
  },
};
