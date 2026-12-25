import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import * as M from '../core/mats.js';
import { canvas, tex, once, rnd, glow } from '../core/textures.js';
import { mesh, rbox, cyl, goldFrame } from '../props.js';
import { makeAssistant, makeHead } from '../core/person.js';
import { sculpt, cached, ell, box, inflate, smooth } from '../core/sculpt.js';

// 说话的头：桌腿之间立着两面 45° 的镜子，映出的侧墙看上去就是后墙。
// 这里的镜子是真的在反射，不是贴图。
const U = 1.85, TY = 1.52;           // 桌面高
const AZ = 0.78, S = 0.92;           // 前腿 z；镜子沿对角线在 x、z 上的跨度
const DB = 2.72, WS = DB + AZ;       // 后墙 z = -DB，侧墙 x = ±WS：两条光路等长

const wallTex = () => once('sphinxWall', () => tex(canvas(1024, 512, (g, W, H) => {
  const n = 32;
  for (let x = 0; x < W; x++) { const p = (x / W) * n * Math.PI * 2, v = 0.5 + 0.36 * Math.cos(p) + 0.1 * Math.cos(p * 2); g.fillStyle = `rgb(${(20 + 44 * v) | 0},${(12 + 20 * v) | 0},${(40 + 62 * v) | 0})`; g.fillRect(x, 0, 1, H); }
  const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, 'rgba(0,0,0,.72)'); s.addColorStop(0.55, 'rgba(0,0,0,.15)'); s.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = s; g.fillRect(0, 0, W, H);
  g.fillStyle = '#8a6a2a'; g.fillRect(0, H - 14, W, 5);
}), { srgb: true }));
const floorTex = () => once('sphinxFloor', () => tex(canvas(512, 512, (g) => {
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const d = (i + j) % 2; g.fillStyle = d ? '#241c18' : '#b9ad98'; g.fillRect(i * 256, j * 256, 256, 256);
    for (let k = 0; k < 26; k++) { g.strokeStyle = d ? `rgba(150,130,110,${rnd(0.05, 0.2)})` : `rgba(90,76,62,${rnd(0.04, 0.16)})`; g.lineWidth = rnd(0.6, 2.4); g.beginPath(); let x = i * 256 + rnd(256), y = j * 256 + rnd(256); g.moveTo(x, y); for (let q = 0; q < 6; q++) { x = Math.min(i * 256 + 254, Math.max(i * 256 + 2, x + rnd(-50, 50))); y = Math.min(j * 256 + 254, Math.max(j * 256 + 2, y + rnd(-50, 50))); g.lineTo(x, y); } g.stroke(); }
  }
  g.strokeStyle = '#15100d'; g.lineWidth = 3; for (const p of [0, 256, 512]) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 512); g.moveTo(0, p); g.lineTo(512, p); g.stroke(); }
}), { srgb: true }));
/** 法老头巾 */
const nemesGeo = () => cached('nemes', () => sculpt((x, y, z) => {
  const cap = inflate(ell([0, 0.045, -0.02], [0.08, 0.085, 0.1]), 0.012)(x, y, z);
  const wing = box([0, -0.075, -0.02], [0.105 + 0.045 * smooth(0.06, -0.14, y), 0.11, 0.05], 0.02)(x, y, z);
  const face = ell([0, -0.045, 0.07], [0.068, 0.118, 0.12])(x, y, z);
  const d = Math.min(cap, wing) - 0.0022 * Math.sin(y * 420);
  return Math.max(d, -face, -0.185 - y, -(ell([0, 0, -0.01], [0.07, 0.15, 0.085])(x, y, z)));
}, { min: [-0.17, -0.2, -0.15], max: [0.17, 0.16, 0.12], res: 0.0036, ao: 0.02, color: (x, y) => (Math.sin(y * 420) > 0 ? [0.82, 0.5, 0.1] : [0.03, 0.1, 0.36]) }));

export default {
  id: 'sphinx',
  group: 'optic',
  name: '斯芬克斯之头',
  blurb: '桌上只有一颗头，桌下空空如也',
  keys: ['两面 45° 的镜子', '侧墙与后墙一模一样', '前桌腿挡住镜子接缝'],
  set: 'stage',
  back: false,
  light: { key: 2.6, rim: 1.2, hemi: 0.7, beam: 0.025, wash: 0 },
  camera: { pos: [0.2, 2.2, 6.9], target: [0.2, 1.6, 0] },
  reveal: { pos: [-3.4, 2.9, 5.6], target: [0, 1.15, -0.1] },
  backstage: { pos: [2.6, 3.0, -2.4], target: [0, 1.0, 0.2] },
  dossier: {
    principles: ['optics', 'extra', 'camouflage'],
    why: '你能“看穿”桌子底下，看到后面的墙和地砖，于是断定那里没有人。大脑从不怀疑直线传来的光，可这束光在半路拐了一个直角。',
    origin: '1865 年 10 月，斯托代尔上校在伦敦埃及厅首演，装置由托马斯·托宾设计。《泰晤士报》为它写了评论，镜子从此成了大型魔术的常客。',
    spot: '看魔术师的站位。他绝不会站到桌子的正侧面，也不会从桌后走过，因为他的腿会突然消失，或者在桌下冒出一个倒影。',
  },

  build(ctx) {
    const { tl, root, stage } = ctx;
    stage.theatre.visible = false;
    // ---- 三面一模一样的墙 + 棋盘地砖 ----
    const wallM = (rep) => new THREE.MeshBasicMaterial({ map: M.rep(wallTex(), rep, 1), color: 0xffffff });
    const hW = 4.6, wall = (w, p, ry) => { const m = mesh(new THREE.PlaneGeometry(w, hW), wallM(w / 5), p, [0, ry, 0]); m.userData.noShadow = true; return m; };
    const side = 12;
    const wallL = wall(side, [-WS, hW / 2, side / 2 - DB], Math.PI / 2), wallR = wall(side, [WS, hW / 2, side / 2 - DB], -Math.PI / 2);
    root.add(wall(WS * 2, [0, hW / 2, -DB], 0), wallL, wallR);
    const FS = 16, tile = 0.92;
    const fl = mesh(new THREE.PlaneGeometry(FS, FS), new THREE.MeshBasicMaterial({ map: M.rep(floorTex(), FS / tile / 2, FS / tile / 2), color: 0xc4beb6 }), [0, 0, AZ], [-Math.PI / 2, 0, 0]);
    // 砖缝以前桌腿为原点对齐：沿 45° 反射后图案恰好与自己重合
    { const o = fl.material.map; o.offset.set((-FS / 2 / tile / 2) % 1, (-FS / 2 / tile / 2) % 1); }
    fl.userData.noShadow = true;
    root.add(fl);
    // 地面亮度必须处处一致，镜中的地砖才接得上；影子只在落脚处补一小块
    const blobM = new THREE.MeshBasicMaterial({ map: glow(), color: 0x000000, transparent: true, opacity: 0.75, depthWrite: false });
    const blob = (x, z, r) => { const m = mesh(new THREE.PlaneGeometry(r * 2, r * 2), blobM, [x, 0.004, z], [-Math.PI / 2, 0, 0]); m.userData.noShadow = true; root.add(m); };
    blob(0, AZ, 0.17); blob(-S, AZ - S, 0.17); blob(S, AZ - S, 0.17); blob(1.12, -0.88, 0.34); blob(1.46, -1.0, 0.34);

    // ---- 桌子 ----
    const wood = M.woodMat({ key: 'mahog', base: [78, 30, 18], coat: 1 }), gold = M.gold();
    root.add(mesh(new THREE.LatheGeometry([[0.36, 0], [1.04, 0], [1.08, 0.02], [1.08, 0.05], [1.04, 0.075], [0.36, 0.075]].map(([a, b]) => new THREE.Vector2(a, b)), 96), wood, [0, TY - 0.075, -0.1]), mesh(new THREE.TorusGeometry(1.082, 0.012, 10, 120), gold, [0, TY - 0.04, -0.1], [Math.PI / 2, 0, 0]));
    const topIn = mesh(cyl(0.36, 0.36, 0.07, 48), wood, [0, TY - 0.0375, -0.1]); root.add(topIn);
    ctx.onXray((on) => (topIn.visible = !on));
    const leg = new THREE.LatheGeometry([[0, 0], [0.055, 0], [0.06, 0.05], [0.035, 0.1], [0.05, 0.4], [0.062, 0.7], [0.036, 1.0], [0.06, 1.15], [0.04, 1.25], [0.06, TY - 0.07]].map(([a, b]) => new THREE.Vector2(a, b)), 32);
    for (const [x, z] of [[0, AZ], [-S, AZ - S], [S, AZ - S]]) root.add(mesh(leg, wood, [x, 0, z]));

    // ---- 镜子 ----
    const mw = S * Math.SQRT2, mh = TY - 0.1, mirrors = [], glass = new THREE.Group();
    for (const s of [-1, 1]) {
      const m = new Reflector(new THREE.PlaneGeometry(mw, mh), { textureWidth: 1024, textureHeight: 1024, multisample: 4, color: new THREE.Color().setRGB(0.5, 0.5, 0.5), clipBias: 0.001 });
      m.position.set((s * S) / 2, mh / 2 + 0.01, AZ - S / 2);
      m.rotation.y = s * Math.PI / 4;
      m.userData.noShadow = true;
      mirrors.push(m); root.add(m);
      const g = mesh(new THREE.PlaneGeometry(mw, mh), new THREE.MeshPhysicalMaterial({ color: 0x6cc0ff, transparent: true, opacity: 0.13, roughness: 0.05, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false }), m.position.toArray(), [0, m.rotation.y, 0]);
      const f = goldFrame(mw, mh, 0.018, new THREE.MeshBasicMaterial({ color: 0x2f9bff, toneMapped: false })); f.position.copy(m.position); f.rotation.y = m.rotation.y;
      glass.add(g, f);
    }
    glass.traverse((o) => (o.userData.noShadow = true));
    // 一面镜子取景时关掉另一面，避免互相递归
    mirrors.forEach((m, i) => { const f = m.onBeforeRender, o = mirrors[1 - i]; m.onBeforeRender = (...a) => { const v = o.visible; o.visible = false; f.apply(m, a); o.visible = v; }; });
    root.add(glass); ctx.backstage(glass);
    ctx.onXray((on) => mirrors.forEach((m) => (m.visible = !on)));

    // ---- 藏在镜子后面的人 ----
    const man = makeAssistant({
      key: 'sphinx', bust: 0, high: 0.12, sleeves: true, skirt: 1.0, color: 0xd9a441, sequin: false, shoes: false, hands: { c: 0.3 }, head: false, res: 0.011,
      pose: { hip: [0, 0.36, -0.14], chest: [0, 0.6, -0.1], neck: [0, 0.76, -0.1], sh: [0.15, 0.71, -0.1], el: [0.2, 0.5, -0.02], wr: [0.13, 0.3, 0.09], hp: [0.085, 0.34, -0.12], kn: [0.1, 0.07, 0.17], an: [0.1, 0.06, -0.24], Rtoe: [0.1, 0.02, -0.33], Ltoe: [-0.1, 0.02, -0.33] },
    });
    man.scale.setScalar(U);
    root.add(man);
    ctx.onXray((on) => (man.visible = on)); // 真镜子已经挡住了他；正面看不到，这里只为省一次绘制
    const head = makeHead({ male: true, moustache: false, bald: true });
    head.scale.setScalar(U); head.position.set(0, TY + 0.2 * U, -0.17);
    const nem = mesh(nemesGeo(), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35, clearcoat: 0.3 }));
    head.add(nem);
    const cobra = mesh(new THREE.SphereGeometry(0.011, 20, 14), gold, [0, 0.088, 0.088]); cobra.scale.set(1, 1.7, 0.8); head.add(cobra);
    root.add(head);
    const down = -0.62; // 头缩到桌面以下时的位移

    // ---- 木匣：两扇前门 ----
    const bw = 0.98, bh = 1.05, bd = 0.72, by = TY + 0.01, boxG = new THREE.Group(), lac = M.lacquer(0x0f3d38), vel = M.velvet(0x2a0a10);
    ctx.ghost([lac, vel], 0.12);
    boxG.add(mesh(rbox(0.035, bh, bd, 0.01), lac, [-bw / 2, bh / 2, 0]), mesh(rbox(0.035, bh, bd, 0.01), lac, [bw / 2, bh / 2, 0]), mesh(rbox(bw, bh, 0.035, 0.01), lac, [0, bh / 2, -bd / 2]), mesh(rbox(bw + 0.1, 0.05, bd + 0.1, 0.02), lac, [0, bh + 0.02, 0]), mesh(rbox(bw - 0.05, bh - 0.03, 0.01, 0.004), vel, [0, bh / 2, -bd / 2 + 0.03]));
    boxG.add(mesh(rbox(bw + 0.11, 0.014, bd + 0.11, 0.005), gold, [0, bh - 0.005, 0]));
    const doors = [-1, 1].map((s) => {
      const d = new THREE.Group(); d.position.set((s * bw) / 2, bh / 2, bd / 2 + 0.018);
      d.add(mesh(rbox(bw / 2 - 0.006, bh - 0.02, 0.03, 0.01), lac, [(-s * bw) / 4, 0, 0]));
      const f = goldFrame(bw / 2 - 0.1, bh - 0.14, 0.014, gold); f.position.set((-s * bw) / 4, 0, 0.02); d.add(f);
      const eye = mesh(new THREE.TorusGeometry(0.075, 0.01, 10, 40), gold, [(-s * bw) / 4, 0.06, 0.02]); eye.scale.set(1.35, 0.72, 1); d.add(eye, mesh(new THREE.SphereGeometry(0.028, 20, 14), gold, [(-s * bw) / 4, 0.06, 0.02]), mesh(new THREE.SphereGeometry(0.02, 16, 12), gold, [-s * (bw / 2 - 0.05), 0, 0.035]));
      boxG.add(d);
      return d;
    });
    boxG.position.set(0, by, -0.1);
    root.add(boxG);

    const { L, H } = ctx.magician({ set: 'stage', x: 1.28, z: -0.95, ry: -0.35, R: { x: 1.75, y: 1.75, z: -0.35, c: 0.25 }, L: { x: 0.7, y: 2.0, z: -0.3, c: 0.25 } });

    // ---- 光路 ----
    const gy = 0.75;
    ctx.ray([[-0.42, gy, 4.4], [-0.42, gy, AZ - 0.42], [-WS + 0.05, gy, AZ - 0.42]], { color: 0xffd60a });
    ctx.ray([[0.42, gy, 4.4], [0.42, gy, AZ - 0.42], [WS - 0.05, gy, AZ - 0.42]], { color: 0xffd60a });
    ctx.label([-S / 2, mh * 0.8, AZ - S / 2], '45° 镜子', {});
    ctx.label([-0.42, gy, 2.7], '你的视线', { tone: 'plain' });
    ctx.label([-WS + 0.1, gy, AZ - 0.42], '其实看到的是侧墙', { tone: 'warn' });
    ctx.label(man, '身体跪在镜子后面', { off: [0, 0.3, 0] });

    tl.to(head, { y: TY + 0.2 * U + down }, 0);
    tl.step('一张小圆桌', '三条腿的小圆桌，桌下空空荡荡，能直接看到后面的墙和地砖。', '桌腿之间立着两面镜子，夹成直角，尖端正好藏在前桌腿后面。你看到的“后墙”，其实是左右两侧的墙。');
    tl.wait(1.0);
    H(L, { x: 0.62, y: 2.62, z: -0.15, c: 0.15 }, 0.6); tl.wait(3.2);

    tl.step('放上木匣', '魔术师拍拍桌上的木匣，宣布里面住着一位来自埃及的客人。', '木匣没有底，桌面正中也有一个洞。跪在镜子后面的人把头从洞里伸上来，就进了匣子。');
    for (let i = 0; i < 2; i++) { H(L, { y: 2.68 + 0.16 }, 0.22); tl.wait(0.24); H(L, { y: 2.68 }, 0.16); tl.wait(0.24); }
    tl.to(head, { y: TY + 0.2 * U }, 1.2);
    tl.wait(1.6);

    tl.step('打开木匣', '匣门打开：一颗戴着头巾的头，睁着眼睛，左右看看，开口说话。', '这是一颗活人的头，会笑会答话，因为他整个人都在这儿。被镜子抹掉的，是脖子以下的部分。');
    H(L, { x: 0.42, y: 2.15, z: 0.35, c: 0.45 }, 0.5); tl.wait(0.4);
    tl.to(doors[0], { ry: -2.0 }, 0.9); tl.to(doors[1], { ry: 2.0 }, 0.9);
    H(L, { x: 0.8, y: 2.35, z: -0.1, c: 0.1, rz: -0.8 }, 0.9);
    tl.wait(1.2);
    tl.to(head, { ry: 0.45 }, 0.5); tl.wait(0.7); tl.to(head, { ry: -0.45 }, 0.8); tl.wait(1.0); tl.to(head, { ry: 0 }, 0.4); tl.wait(0.4);
    for (let i = 0; i < 3; i++) { tl.to(head, { rx: 0.14 }, 0.16); tl.wait(0.18); tl.to(head, { rx: -0.03 }, 0.16); tl.wait(0.2); }
    tl.to(head, { rx: 0 }, 0.2);
    tl.wait(1.2);

    tl.step('关上，再打开', '匣门合上片刻，再打开时，里面只剩一小堆灰。', '他低头缩回桌下，顺手用一块活板补上洞口，板上早就粘好了一撮灰。');
    tl.to(doors[0], { ry: 0 }, 0.7); tl.to(doors[1], { ry: 0 }, 0.7);
    H(L, { x: 0.42, y: 2.15, z: 0.35, c: 0.45, rz: 0 }, 0.6);
    tl.wait(0.9);
    tl.to(head, { y: TY + 0.2 * U + down }, 0.9);
    tl.wait(1.1);
    const ash = new THREE.Mesh(new THREE.SphereGeometry(0.2, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6d6862, roughness: 1 }));
    { const p = ash.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * rnd(0.9, 1.1), p.getY(i) * rnd(0.36, 0.46), p.getZ(i) * rnd(0.9, 1.1)); ash.geometry.computeVertexNormals(); }
    ash.position.set(0, TY, 0.05); root.add(ash); ash.userData.on = 0;
    ctx.frame(() => { ash.visible = ash.userData.on > 0.5; head.visible = (head.position.y > TY - 0.15 || mirrors[0].visible === false); });
    tl.to(ash, { on: 1 }, 0);
    tl.to(doors[0], { ry: -2.0 }, 0.9); tl.to(doors[1], { ry: 2.0 }, 0.9);
    H(L, { x: 0.8, y: 2.35, z: -0.1, c: 0.1, rz: -0.8 }, 0.9);
    tl.wait(3.0);
  },
};
