import * as THREE from 'three';
import * as M from '../core/mats.js';
import { makeTopHat } from '../core/person.js';
import { buildTable } from '../core/stage.js';
import { mesh, cyl, rod, makeWand } from '../props.js';
import { makeRabbit } from '../rabbit.js';

// 礼帽变兔：桌子是空心的，帽顶会开口，兔子从下面升上来。
const HS = 11.2, HH = 0.155 * HS; // 礼帽缩放与帽高
const HX = 0, HZ = 0.55;
const RS = 0.98; // 兔子大小
const DOWN = -1.98; // 兔子藏在桌里的高度

export default {
  id: 'hat',
  group: 'parlor',
  name: '礼帽变兔',
  blurb: '空帽子里拎出一只活兔子',
  keys: ['桌面有暗门', '帽顶可以打开', '桌裙挡住暗格'],
  set: 'table',
  table: false,
  camera: { pos: [0, 3.9, 9.6], target: [0, 1.15, 0] },
  reveal: { pos: [3.4, 3.0, 9.2], target: [0, 1.0, 0.2], tall: 1.05 },
  backstage: { pos: [-4.4, 1.6, -5.6], target: [0, 0.2, 0.4] },
  dossier: {
    principles: ['camouflage', 'gimmick', 'ahead'],
    why: '你检查过帽子，就把怀疑用完了，没有人请你检查桌子。桌裙那么漂亮，看上去是装饰，其实是遮挡。',
    origin: '从帽子里变出兔子，一般认为始于 1814 年的巴黎，由宫廷魔术师路易·孔特首演。后来它成了魔术师的标志，尽管今天已经很少有人真的这么演。',
    spot: '帽子亮完以后放在哪里，兔子就从哪里来。凡是“随手”放到桌子正中、再也不拿起来的道具，都值得多看一眼。',
  },

  build(ctx) {
    const { tl, root } = ctx;
    // 圆桌：绒面、垂褶桌裙，正中一道暗门
    const table = buildTable({ a: 2.35, b: 1.75, cz: HZ, top: 0x2a0710, skirt: 0x0c1630, h: 2.6 });
    ctx.ghost(table.userData.mats, 0.12);
    ctx.ghost(table, 0.12);
    root.add(table);
    const wood = M.woodMat({ key: 'leg', base: [58, 30, 18] });
    for (const [x, z] of [[-1.7, -0.6], [1.7, -0.6], [-1.7, 1.2], [1.7, 1.2]]) root.add(mesh(new THREE.LatheGeometry([[0.12, 0], [0.14, 0.3], [0.09, 0.5], [0.13, 1.2], [0.08, 3], [0.12, 4], [0.1, 6.2]].map(([a, b]) => new THREE.Vector2(a, b)), 32), wood, [x, -6.6, z + HZ - 0.3]));

    // 暗格与升降台（只在解密时出现）
    const pit = new THREE.Group();
    const wall = new THREE.MeshPhysicalMaterial({ color: 0x0a84ff, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, roughness: 0.4 });
    const tubeM = mesh(cyl(0.92, 0.92, 2.1, 64, true), wall, [HX, -1.12, HZ]); tubeM.userData.noShadow = true;
    const edge = new THREE.MeshBasicMaterial({ color: 0x2f9bff, toneMapped: false });
    for (const y of [-0.08, -2.16]) { const r = mesh(new THREE.TorusGeometry(0.92, 0.014, 8, 80), edge, [HX, y, HZ], [Math.PI / 2, 0, 0]); r.userData.noShadow = true; pit.add(r); }
    pit.add(tubeM);
    const lift = new THREE.Group(); lift.position.set(HX, DOWN, HZ);
    lift.add(mesh(cyl(0.7, 0.7, 0.07, 48), M.brass(), [0, -0.05, 0]));
    pit.add(lift);
    // 剪叉撑杆随升降台伸缩
    const steel = M.silver(), bars = [];
    for (const z of [-0.3, 0.3]) for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const b = mesh(cyl(0.028, 0.028, 1, 12), steel); pit.add(b); bars.push({ b, z, i, s }); }
    ctx.frame(() => {
      const y0 = -4.4, y1 = lift.position.y - 0.09, h = (y1 - y0) / 3, W = 0.95;
      bars.forEach(({ b, z, i, s }) => { const l = Math.hypot(W, h); b.position.set(HX, y0 + h * (i + 0.5), HZ + z); b.scale.set(1, l, 1); b.rotation.z = s * Math.atan2(W, h); });
    });
    pit.add(mesh(cyl(0.8, 0.8, 0.08, 40), M.iron(), [HX, -4.45, HZ]));
    root.add(pit);
    ctx.backstage(pit);
    // 桌面暗门、帽顶暗门：两片半圆，向下翻开
    const flap = (r, mat) => { const g = new THREE.Group(); for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.x = s * r; const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.04, 48, 1, false, s > 0 ? 0 : Math.PI, Math.PI), mat); c.position.x = -s * r; p.add(c); g.add(p); } g.userData.onProp = (k, v) => { if (k === 'o') { g.children[0].rotation.z = -v; g.children[1].rotation.z = v; } }; return g; };
    const flapM = new THREE.MeshPhysicalMaterial({ color: 0x0a84ff, emissive: 0x0a4a9f, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
    const trap = flap(0.86, flapM); trap.position.set(HX, -0.03, HZ);
    root.add(trap); ctx.backstage(trap);

    const hatG = new THREE.Group(); // 原点在帽圈口，帽顶在 +y
    const hat = makeTopHat(); hat.scale.setScalar(HS);
    const lining = mesh(new THREE.LatheGeometry([[0, 0.1515], [0.088, 0.151], [0.0925, 0.146], [0.0845, 0.115], [0.0828, 0.07], [0.085, 0.03], [0.0885, 0.004]].map(([a, b]) => new THREE.Vector2(a * HS, b * HS)), 72), M.satin(0xe9e4da, { side: THREE.DoubleSide, roughness: 0.4 }));
    const crownFlap = flap(0.82, flapM); crownFlap.position.y = HH - 0.02; crownFlap.rotation.x = Math.PI;
    hatG.add(hat, lining, crownFlap);
    ctx.backstage(crownFlap);
    ctx.ghost([...hat.userData.mats, lining.material], 0.16);
    root.add(hatG);

    const bunny = makeRabbit(); bunny.scale.setScalar(RS); bunny.position.set(HX, DOWN, HZ);
    root.add(bunny);
    bunny.userData.p = 1;
    ctx.onXray((on) => (ctx.xr = on));
    ctx.frame(() => (bunny.visible = ctx.xr || bunny.userData.p < 0.5));

    const { R, L, H } = ctx.magician({ hat: false, z: -2.5, R: { x: 1.35, y: 2.6, z: 0.4, c: 0.55 }, L: { x: -1.35, y: 2.6, z: 0.4, c: 0.55 } });
    const wand = makeWand(2.5, 0.055); wand.position.set(1.72, 0.08, 1.35); wand.rotation.set(0, 0.5, Math.PI / 2); root.add(wand);

    ctx.label(bunny, '兔子早就藏在桌子里', { off: [0, 0.9, 0.3], when: () => bunny.userData.p > 0.5 });
    ctx.label(trap, '桌面暗门', { off: [0.8, 0, 0], when: () => trap.userData.o > 0.2, tone: 'warn' });
    ctx.label(crownFlap, '帽顶也能打开', { off: [-0.6, 0, 0], tone: 'warn', when: () => hatG.position.y < HH + 0.3 && trap.userData.o < 0.2 });

    // 双手扶着帽檐；帽口朝观众或朝上
    const holdHat = (y, rx, dur, z = HZ) => {
      tl.to(hatG, { x: HX, y, z, rx }, dur);
      const cy = y, off = 1.38;
      H(R, { x: HX + off, y: cy + 0.28, z: z - 0.05, rz: 0.35, c: 0.5, tm: 0.4 }, dur);
      H(L, { x: HX - off, y: cy + 0.28, z: z - 0.05, rz: -0.35, c: 0.5, tm: 0.4 }, dur);
    };
    const UP = Math.PI; // 帽口朝上
    hatG.position.set(HX, 2.5, HZ); hatG.rotation.x = -Math.PI / 2 - 0.25 + Math.PI; // 先设成帽口朝观众
    hatG.rotation.x = -Math.PI * 0.42;
    holdHat(2.5, -Math.PI * 0.42, 0.01);

    tl.step('空空的礼帽', '魔术师把礼帽口朝向你，里面除了衬里什么也没有。', '帽子确实是空的。兔子此刻蜷在桌子的暗格里，桌裙把它挡得严严实实。');
    tl.wait(1.4);
    holdHat(2.5, -Math.PI * 0.42 - 0.35, 0.5); tl.wait(0.5); holdHat(2.5, -Math.PI * 0.42 + 0.2, 0.5); tl.wait(1.0);

    tl.step('放到桌上', '帽口朝上，帽子放在桌子正中央。', '帽子要压在暗门的正上方，位置分毫不差。桌布的花边和颜色，就是用来盖住那道缝的。');
    holdHat(2.6, -Math.PI, 0.9);
    tl.wait(0.95);
    holdHat(HH + 0.03, -Math.PI, 0.7);
    tl.wait(0.8);
    H(R, { x: 1.95, y: 0.75, z: 0.95, rz: 0, c: 0.55, tm: 0.7 }, 0.7);
    H(L, { x: -2.5, y: 1.5, z: 0.5, rz: 0, c: 0.3, tm: 0 }, 0.7);
    tl.wait(1.0);

    tl.step('魔术棒点三下', '魔术棒在帽檐上敲三下。', '敲击声盖住了机关声：桌面暗门和帽顶先后翻开，升降台把兔子顶进帽子里。');
    const tap = (y, d) => { H(R, { x: 1.7, y: y + 0.32, z: 0.75, c: 0.9, tm: 1 }, d); tl.to(wand, { x: 0.95, y, z: 0.98, ry: 0.12, rz: Math.PI / 2 - 0.12 }, d); };
    tap(2.7, 0.7); tl.wait(0.8);
    tl.to(trap, { o: 1.45 }, 0.5); tl.to(crownFlap, { o: 1.45 }, 0.5, { at: 0.35 });
    tl.to(lift, { y: 0.1 }, 1.5, { at: 0.7 });
    tl.to(bunny, { y: 0.1 }, 1.5, { at: 0.7 });
    for (let i = 0; i < 3; i++) { tap(2.18, 0.22); tl.wait(0.24); tap(2.7, 0.36); tl.wait(0.4); }
    H(R, { x: 1.95, y: 0.75, z: 1.1, c: 0.4, tm: 0 }, 0.6);
    tl.to(wand, { x: 1.72, y: 0.08, z: 1.35, ry: 0.5, rz: Math.PI / 2 }, 0.6);
    tl.wait(0.8);

    tl.step('兔子！', '双手伸进帽子，拎出一只雪白的兔子。', '帽子里真的有一只兔子，它是十秒前刚从桌子里上来的。暗门随后合上，帽子又可以再给你检查一遍。');
    H(R, { x: 0.85, y: 2.45, z: HZ + 0.0, rz: 0.6, c: 0.25 }, 0.6); H(L, { x: -0.85, y: 2.45, z: HZ + 0.0, rz: -0.6, c: 0.25 }, 0.6);
    tl.wait(0.65);
    H(R, { x: 0.58, y: 2.12, c: 0.4 }, 0.35); H(L, { x: -0.58, y: 2.12, c: 0.4 }, 0.35);
    tl.wait(0.4);
    tl.to(bunny, { p: 0 }, 0);
    tl.to(bunny, { y: 2.05 }, 1.0);
    H(R, { x: 0.62, y: 3.05 }, 1.0); H(L, { x: -0.62, y: 3.05 }, 1.0);
    tl.to(lift, { y: DOWN }, 1.0, { at: 0.5 });
    tl.to(crownFlap, { o: 0 }, 0.4, { at: 0.8 }); tl.to(trap, { o: 0 }, 0.4, { at: 1.1 });
    tl.wait(1.3);
    for (const a of [0.12, -0.12, 0]) { tl.to(bunny, { ry: a * 3 }, 0.35); tl.wait(0.35); }
    tl.wait(2.6);
  },
};
