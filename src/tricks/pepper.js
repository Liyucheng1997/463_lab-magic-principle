import * as THREE from 'three';
import * as M from '../core/mats.js';
import { canvas, tex, once, rnd, heightToNormal } from '../core/textures.js';
import { mesh, rbox, cyl, goldFrame } from '../props.js';
import { makeAssistant } from '../core/person.js';

// 佩珀尔幻象：舞台前斜放一整块玻璃，映出侧面暗室里被打亮的演员。
const U = 1.85, C = 0.55; // 玻璃所在平面：z - x = C
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mirrorPt = (x, z) => [z - C, x + C];

const stone = () => once('stone', () => {
  const H = canvas(1024, 1024, (g) => { g.fillStyle = '#333'; g.fillRect(0, 0, 1024, 1024); });
  const h = H.getContext('2d');
  const map = canvas(1024, 1024, (g) => {
    g.fillStyle = '#15130f'; g.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 8; j++) { let x = (j % 2) * -80; while (x < 1024) { const w = rnd(130, 220), v = rnd(-14, 14); const q = [x + 4, j * 128 + 4, w - 8, 120];
      g.fillStyle = `rgb(${86 + v},${80 + v},${74 + v})`; g.beginPath(); g.roundRect(...q, 12); g.fill(); h.fillStyle = `rgb(${190 + v * 2},${190 + v * 2},${190 + v * 2})`; h.beginPath(); h.roundRect(...q, 14); h.fill();
      for (let k = 0; k < 60; k++) { const a = rnd(0.04, 0.2), X = q[0] + rnd(q[2]), Y = q[1] + rnd(120), r = rnd(1, 9); g.fillStyle = rnd() > 0.5 ? `rgba(0,0,0,${a})` : `rgba(190,180,165,${a * 0.6})`; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); h.fillStyle = `rgba(${rnd() > 0.5 ? '40,40,40' : '240,240,240'},${a})`; h.beginPath(); h.arc(X, Y, r, 0, 7); h.fill(); }
      x += w; } }
  });
  return { map: tex(map, { srgb: true }), normalMap: tex(heightToNormal(H, 2.4)) };
});

export default {
  id: 'pepper',
  group: 'optic',
  name: '佩珀尔幻象',
  blurb: '半透明的幽灵走上舞台，刀剑穿身而过',
  keys: ['一整块看不见的玻璃', '侧面暗室里的真人', '灯光一亮，幽灵就出现'],
  set: 'none',
  light: { key: 0.7, rim: 0.5, hemi: 0.12, env: 0.14, wash: 0, bg: 0x020203 },
  camera: { pos: [0.4, 1.9, 8.0], target: [0.3, 1.45, -1] },
  reveal: { pos: [3.4, 7.4, 8.6], target: [-0.9, 0.8, -0.4] },
  backstage: { pos: [-7.0, 4.2, -2.6], target: [-1.2, 1.1, 0] },
  dossier: {
    principles: ['optics', 'extra', 'ahead'],
    why: '玻璃在暗处是看不见的。你同时看到玻璃后的真人和玻璃里的倒影，两个画面叠在一起，大脑只能把它解释成“一个透明的人站在那里”。',
    origin: '1862 年平安夜，约翰·亨利·佩珀尔教授在伦敦皇家理工学院用它演出狄更斯的《着魔的人》，最初的构想来自工程师亨利·德克斯。今天的“全息演唱会”大多仍是同一个办法。',
    spot: '幽灵总比真人暗，而且不会挡住身后的东西。换一个很偏的座位，幽灵站的位置就会和台上的人对不上。',
  },

  build(ctx) {
    const { tl, root } = ctx;
    const st = stone(), stoneM = (x, y) => new THREE.MeshStandardMaterial({ map: M.rep(st.map, x, y), normalMap: M.rep(st.normalMap, x, y), roughness: 0.92, side: THREE.DoubleSide });
    const X0 = -2.35, X1 = 2.6, ZB = -4.2, HT = 3.5;
    // ---- 石室 ----
    const room = new THREE.Group();
    const f = new THREE.MeshStandardMaterial({ map: M.rep(st.map, 2, 2), normalMap: M.rep(st.normalMap, 2, 2), roughness: 0.75, color: 0x8d8276 });
    room.add(mesh(new THREE.PlaneGeometry(16, 12), f, [0, 0, 0], [-Math.PI / 2, 0, 0]));
    const wx = 1.55, wy = 2.1, sh = new THREE.Shape(); sh.moveTo(X0, 0); sh.lineTo(X1, 0); sh.lineTo(X1, HT); sh.lineTo(X0, HT); sh.closePath();
    const wh = new THREE.Path(); wh.moveTo(wx - 0.4, 1.3); wh.lineTo(wx - 0.4, wy); wh.absarc(wx, wy, 0.4, Math.PI, 0, true); wh.lineTo(wx + 0.4, 1.3); wh.closePath(); sh.holes.push(wh);
    const bw = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false }), stoneM(0.42, 0.42), [0, 0, ZB - 0.2]); room.add(bw);
    const sideL = mesh(new THREE.PlaneGeometry(2.45, HT), stoneM(1, 1.4), [X0, HT / 2, ZB + 1.22], [0, Math.PI / 2, 0]); room.add(sideL);
    room.add(mesh(new THREE.PlaneGeometry(6.6, HT), stoneM(2.6, 1.4), [X1, HT / 2, ZB + 3.3], [0, -Math.PI / 2, 0]));
    // 窗外的月亮与窗棂
    const moon = mesh(new THREE.CircleGeometry(0.2, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdfe8ff).multiplyScalar(1.5) }), [wx + 0.12, 2.12, ZB - 1.0]); moon.userData.noShadow = true;
    const sky = mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ color: 0x0b1530 }), [wx, 1.9, ZB - 1.1]); sky.userData.noShadow = true;
    room.add(moon, sky);
    for (const x of [-0.13, 0.13]) room.add(mesh(cyl(0.014, 0.014, 1.3, 10), M.iron(), [wx + x, 1.9, ZB - 0.08]));
    for (const y of [1.6, 1.95]) room.add(mesh(cyl(0.012, 0.012, 0.8, 10), M.iron(), [wx, y, ZB - 0.08], [0, 0, Math.PI / 2]));
    // 壁炉
    const fp = new THREE.Group(); fp.position.set(-1.1, 0, ZB + 0.22);
    const mar = new THREE.MeshPhysicalMaterial({ color: 0x5d5048, roughness: 0.45, clearcoat: 0.3 });
    fp.add(mesh(rbox(0.24, 1.15, 0.42, 0.03), mar, [-0.62, 0.57, 0]), mesh(rbox(0.24, 1.15, 0.42, 0.03), mar, [0.62, 0.57, 0]), mesh(rbox(1.7, 0.16, 0.56, 0.04), mar, [0, 1.22, 0.02]), mesh(rbox(1.5, 0.22, 0.42, 0.03), mar, [0, 1.05, 0]), mesh(rbox(1.0, 1.0, 0.04, 0.01), new THREE.MeshStandardMaterial({ color: 0x0a0807, roughness: 1 }), [0, 0.5, -0.16]));
    const wd = M.woodMat({ key: 'log', base: [52, 32, 20], coat: 0 });
    for (const [x, r, y] of [[-0.12, 1.45, 0.08], [0.12, 1.68, 0.09], [0, 1.57, 0.2]]) fp.add(mesh(cyl(0.055, 0.06, 0.7, 16), wd, [x * 0.6, y, 0.02], [0, 0, r]));
    const flames = []; for (let i = 0; i < 9; i++) { const m = mesh(new THREE.ConeGeometry(0.07, 0.42, 14, 6, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 2 ? 0xffa030 : 0xff6218).multiplyScalar(1.6), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }), [-0.26 + i * 0.065, 0.36, 0.04 + (i % 3) * 0.03]); m.userData.noShadow = true; flames.push(m); fp.add(m); }
    const fire = new THREE.PointLight(0xff8a3c, 5, 7, 1.7); fire.position.set(0, 0.5, 0.45); fp.add(fire);
    const cl = mesh(rbox(0.22, 0.34, 0.14, 0.03), wd, [0, 1.47, 0]); fp.add(cl, mesh(new THREE.CircleGeometry(0.075, 32), new THREE.MeshStandardMaterial({ color: 0xe8dfc8 }), [0, 1.5, 0.072]), goldFrame(0.2, 0.32, 0.012)); fp.children.at(-1).position.set(0, 1.47, 0.07);
    room.add(fp);
    // 地毯、烛台
    room.add(mesh(new THREE.CircleGeometry(1.35, 80), M.velvet(0x4a0d14, { rx: 6, ry: 6, sheen: 0.4 }), [0.45, 0.006, -2.5], [-Math.PI / 2, 0, 0]), mesh(new THREE.RingGeometry(1.2, 1.24, 80), M.gold({ roughness: 0.5 }), [0.45, 0.009, -2.5], [-Math.PI / 2, 0, 0]));
    const cd = new THREE.Group(); cd.position.set(2.1, 0, -3.3);
    const br = M.brass(); cd.add(mesh(new THREE.LatheGeometry([[0, 0], [0.24, 0], [0.22, 0.04], [0.04, 0.1], [0.025, 0.5], [0.05, 0.6], [0.022, 0.7], [0.022, 1.5], [0.07, 1.56]].map(([a, b]) => new THREE.Vector2(a, b)), 32), br));
    for (const x of [-0.24, 0, 0.24]) { cd.add(mesh(cyl(0.028, 0.03, 0.26, 20), new THREE.MeshPhysicalMaterial({ color: 0xf3e8cf, roughness: 0.5 }), [x, 1.75, 0]), mesh(cyl(0.06, 0.03, 0.03, 20), br, [x, 1.61, 0])); const m = mesh(new THREE.SphereGeometry(0.022, 14, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc870).multiplyScalar(3) }), [x, 1.93, 0]); m.scale.y = 2; m.userData.noShadow = true; cd.add(m); }
    cd.add(mesh(new THREE.TorusGeometry(0.24, 0.014, 10, 40, Math.PI), br, [0, 1.6, 0], [Math.PI, 0, 0]));
    const cdl = new THREE.PointLight(0xffb060, 2.6, 5, 1.7); cdl.position.set(0, 2.05, 0.15); cd.add(cdl);
    room.add(cd);
    root.add(room);
    ctx.frame((t) => { const k = 0.86 + 0.14 * Math.sin(t * 11) * Math.sin(t * 7.3); fire.intensity = 5 * k; cdl.intensity = 2.6 * (0.93 + 0.07 * Math.sin(t * 9)); flames.forEach((m, i) => { m.scale.set(1, 0.7 + 0.35 * Math.sin(t * 9 + i * 2.1) ** 2 + 0.2 * Math.sin(t * 5 + i), 1); m.position.x = -0.26 + i * 0.065 + 0.02 * Math.sin(t * 6 + i); }); });

    // ---- 台口：挡住左侧暗室 ----
    const pros = new THREE.Group(), blk = new THREE.MeshStandardMaterial({ color: 0x070607, roughness: 0.95, side: THREE.DoubleSide }), OL = -1.75, OR = 2.35, OT = 3.1, PZ = 2.5;
    pros.add(mesh(new THREE.PlaneGeometry(8, 8), blk, [OL - 4, 3, PZ]), mesh(new THREE.PlaneGeometry(8, 8), blk, [OR + 4, 3, PZ]), mesh(new THREE.PlaneGeometry(6, 4), blk, [0.3, OT + 2, PZ]));
    const gf = goldFrame(OR - OL + 0.08, OT, 0.1, M.gold()); gf.position.set((OL + OR) / 2, OT / 2, PZ + 0.02); pros.add(gf);
    root.add(pros);
    ctx.onXray((on) => { pros.visible = !on; });

    // ---- 暗室 ----
    const pit = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 1, side: THREE.DoubleSide });
    pit.add(mesh(new THREE.PlaneGeometry(4.0, 3), dark, [-5.0, 1.5, 0.5], [0, Math.PI / 2, 0]), mesh(new THREE.PlaneGeometry(2.7, 3), dark, [-3.65, 1.5, -1.5]));
    const [ax, az] = mirrorPt(0.55, -2.55); // 演员真正站的位置
    const lampG = new THREE.Group(); lampG.position.set(-2.55, 2.75, 2.1);
    lampG.add(mesh(cyl(0.16, 0.11, 0.34, 32), M.iron(), [0, 0, 0], [Math.PI / 2, 0, 0]), mesh(cyl(0.145, 0.145, 0.02, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), [0, 0, 0.17], [Math.PI / 2, 0, 0]));
    lampG.lookAt(ax, 1.2, az);
    pit.add(lampG, mesh(cyl(0.03, 0.03, 2.75, 12), M.iron(), [-2.55, 1.35, 2.1]));
    root.add(pit); ctx.backstage(pit);
    const spot = new THREE.SpotLight(0xdce9ff, 0, 7, 0.42, 0.5, 0); spot.position.copy(lampG.position); spot.target.position.set(ax, 1.3, az); root.add(spot, spot.target);

    // ---- 演员与她的倒影 ----
    const pose = { sh: [0.15, 1.362, -0.012], el: [0.33, 1.27, 0.1], wr: [0.4, 1.22, 0.31], neck: [0, 1.4, -0.012] };
    const make = () => { const a = makeAssistant({ key: 'ghost', pose, skirt: 1.18, color: 0xf2f4f8, sequin: false, hair: 0xb9b4a8, sleeves: true, high: 0.03, hands: { c: 0.12 }, shoes: false }); a.scale.setScalar(U); return a; };
    const actor = make(); actor.position.set(ax, 0, az); actor.rotation.y = Math.PI / 2; root.add(actor);
    ctx.onXray((on) => (actor.visible = on));
    const holder = new THREE.Group(), im = make(); im.position.copy(actor.position); im.rotation.copy(actor.rotation); holder.add(im);
    // 关于平面 z - x = C 的镜像：x' = z - C, z' = x + C
    holder.matrixAutoUpdate = false;
    holder.matrix.set(0, 0, 1, -C, 0, 1, 0, 0, 1, 0, 0, C, 0, 0, 0, 1);
    const gm = [];
    im.traverse((o) => { o.userData.noShadow = true; if (o.isMesh) { const m = o.material = o.material.clone(); m.transparent = true; m.emissive = new THREE.Color(0x9fc4ff); m.emissiveIntensity = 0; m.side = THREE.DoubleSide; m.normalMap = null; m.envMapIntensity = 0.4; gm.push(m); } });
    root.add(holder);
    const s = new THREE.Object3D(); s.userData.g = 0; s.userData.w = 0;
    ctx.frame((t) => {
      const g = s.userData.g, w = s.userData.w;
      holder.visible = g > 0.01;
      gm.forEach((m) => { m.opacity = 0.42 * g; m.emissiveIntensity = 0.1 * g; });
      spot.intensity = 5 * g;
      for (const a of [actor, im]) { a.position.z = az + w + Math.sin(t * 0.9) * 0.03; a.position.y = 0.02 * Math.sin(t * 1.4) + 0.03; a.rotation.z = Math.sin(t * 0.8) * 0.02; }
    });

    // ---- 玻璃 ----
    const gx0 = -2.3, gx1 = 1.85, gl = (gx1 - gx0) * Math.SQRT2;
    const glass = new THREE.Group(); glass.position.set((gx0 + gx1) / 2, 1.6, (gx0 + gx1) / 2 + C); glass.rotation.y = -Math.PI / 4;
    const pane = mesh(new THREE.PlaneGeometry(gl, 3.2), new THREE.MeshPhysicalMaterial({ color: 0x7cc6ff, transparent: true, opacity: 0.17, roughness: 0.03, side: THREE.DoubleSide, depthWrite: false }));
    glass.add(pane, goldFrame(gl, 3.2, 0.035, new THREE.MeshBasicMaterial({ color: 0x2f9bff, toneMapped: false })));
    glass.traverse((o) => (o.userData.noShadow = true));
    root.add(glass); ctx.backstage(glass);

    // ---- 魔术师持剑 ----
    const { R, L, H, mag } = ctx.magician({ set: 'stage', x: -0.75, z: -3.0, ry: 0.75, hat: false, R: { x: -0.1, y: 1.6, z: -2.75, c: 0.9 }, L: { x: -1.05, y: 1.55, z: -2.5, c: 0.3 } });
    R.userData.tm = 1; R.rotation.order = 'YXZ';
    const sword = new THREE.Group();
    sword.add(mesh(new THREE.BoxGeometry(0.012, 0.045, 1.35), M.chrome(), [0, 0, 0.82]), mesh(cyl(0.028, 0.028, 0.24, 16), M.lacquer(0x201010), [0, 0, 0], [Math.PI / 2, 0, 0]), mesh(rbox(0.05, 0.3, 0.035, 0.012), M.gold(), [0, 0, 0.14]), mesh(new THREE.SphereGeometry(0.04, 20, 14), M.gold(), [0, 0, -0.14]));
    root.add(sword);
    const gp = V(0, -0.2, 0.17), tmp = V(0, 0, 0);
    ctx.frame(() => { tmp.copy(gp).multiplyScalar(0.222).applyEuler(R.rotation); sword.position.copy(R.position).add(tmp); sword.rotation.set(0, 0, 0); sword.rotation.order = 'YXZ'; sword.rotation.y = R.userData.sy ?? 1.2; sword.rotation.x = R.userData.sx ?? -0.5; });
    Object.assign(R.userData, { sy: 1.2, sx: -0.9 });

    // ---- 光路与标注 ----
    const mx = (0.55 + 0.4) / 2 - 0.1, mz = mx + C;
    ctx.ray([[ax + 0.35, 1.35, mz], [mx, 1.35, mz], [mx, 1.6, 7.0]], { color: 0xffd60a });
    ctx.label(glass, '整块玻璃，斜放 45°', { off: [1.3, 1.0, 0] });
    ctx.label(actor, '真正的演员，在侧面暗室里', { tone: 'warn', off: [0, 1.5, 0] });
    const vi = new THREE.Object3D(); vi.position.set(0.55, 2.6, -2.55); root.add(vi);
    ctx.label(vi, '你以为她站在这里', { tone: 'plain', when: () => s.userData.g > 0.3 });
    ctx.label(lampG, '调光灯：亮起，幽灵就出现', { when: () => true });
    ctx.label([mx, 1.6, 6.2], '观众', { tone: 'plain' });

    tl.step('古堡深夜', '一间石室，壁炉烧着，魔术师独自守夜。', '舞台前方斜立着一整块大玻璃，干净得谁也看不见。玻璃左边是一间漆黑的暗室，演员早已站在里面。');
    tl.wait(3.4);

    tl.step('幽灵现身', '炉火暗下去，一个半透明的白衣女子慢慢浮现在地毯中央。', '暗室里的灯渐渐调亮，她的倒影就在玻璃上显了出来。玻璃另一边的你，会觉得她站在舞台深处。');
    tl.to(s, { g: 1 }, 2.4);
    H(L, { x: -1.1, y: 2.1, z: -2.45, c: 0.05 }, 1.0);
    tl.wait(3.2);
    tl.to(s, { w: -0.35 }, 1.4); tl.wait(1.5); tl.to(s, { w: 0 }, 1.2); tl.wait(1.2);

    tl.step('一剑穿身', '魔术师拔剑刺去，剑从她身上穿过，毫无阻碍。', '台上那个位置本来就什么都没有。两位演员各演各的，靠地上的记号对准位置，隔着玻璃“对打”。');
    tl.to(R, { sx: 0.0, sy: 1.25 }, 0.5); H(R, { x: -0.25, y: 2.25, z: -2.8 }, 0.5); tl.wait(0.6);
    H(R, { x: 0.02, y: 2.2, z: -2.65 }, 0.22); tl.to(mag.userData.body, { x: -0.55, z: -2.95 }, 0.22); tl.wait(0.8);
    H(R, { x: -0.25, z: -2.8 }, 0.4); tl.to(mag.userData.body, { x: -0.75, z: -3.0 }, 0.4); tl.wait(0.5);
    tl.to(R, { sx: -0.7 }, 0.3); tl.wait(0.35); tl.to(R, { sx: 0.35, sy: 1.5 }, 0.25); H(R, { x: 0.0, y: 2.0, z: -2.6 }, 0.25); tl.wait(1.2);
    H(R, { x: -0.1, y: 1.6, z: -2.75 }, 0.5); tl.to(R, { sx: -0.9, sy: 1.2 }, 0.5);
    tl.wait(0.5);

    tl.step('消散', '她的身影越来越淡，最后什么也没剩下。', '灯光慢慢调暗，倒影随之消失。整个过程中，舞台上没有多过一个人，也没有少过一个人。');
    tl.to(s, { g: 0 }, 2.6);
    tl.wait(4.4);
  },
};
