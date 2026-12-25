import * as THREE from 'three';
import * as M from '../core/mats.js';
import { mesh, rbox, cyl, rod } from '../props.js';
import { makeAssistant } from '../core/person.js';
import { surface } from '../core/cloth.js';
import { smooth, mix } from '../core/sculpt.js';

// 悬浮术：身后一根 S 形弯臂从幕布缝里伸出来托住人，铁环要绕两遍。
const U = 1.85, V = (x, y, z) => new THREE.Vector3(x, y, z);
const REST = 1.13, UP = 2.05, NX = 1.3, NZ = -0.55;

export default {
  id: 'levitate',
  group: 'grand',
  name: '人体悬浮',
  blurb: '铁环套过全身，人还浮在空中',
  keys: ['幕后伸出的支撑臂', 'S 形弯让铁环通过', '铁环一定要套两遍'],
  set: 'stage',
  camera: { pos: [0, 2.4, 6.6], target: [0, 1.85, 0] },
  reveal: { pos: [-4.6, 5.0, 5.4], target: [0.3, 1.7, -1.2] },
  backstage: { pos: [4.6, 4.2, -5.2], target: [0.2, 1.8, -0.8] },
  dossier: {
    principles: ['support', 'misdirect', 'gimmick'],
    why: '铁环是全场最有力的“证据”。它确实从头套到了脚，你没有看错；你没注意到的是，套完一遍后它停在了弯臂上，必须再套一遍才能拿下来。',
    origin: '1901 年，约翰·内维尔·马斯基林在伦敦埃及厅演出了用幕后机械托举的悬浮；随后美国魔术师哈里·凯勒把同类装置搬上舞台，以“卡纳克公主的悬浮”闻名。',
    spot: '看铁环走的路线。如果魔术师每次都从同一头套进去，并且总是套两遍，支撑一定在她的背后。',
  },

  build(ctx) {
    const { tl, root, stage } = ctx;
    // ---- 长榻 ----
    const couch = new THREE.Group(), vel = M.velvet(0x123a5c, { rx: 4, ry: 2 }), gold = M.gold();
    couch.add(mesh(rbox(3.5, 0.24, 0.86, 0.1, 8), vel, [0, 0.72, 0]), mesh(rbox(3.6, 0.1, 0.92, 0.04), gold, [0, 0.57, 0]));
    const roll = mesh(cyl(0.17, 0.17, 0.86, 40), vel, [-1.62, 0.94, 0], [Math.PI / 2, 0, 0]); couch.add(roll);
    for (const z of [-0.44, 0.44]) couch.add(mesh(new THREE.TorusGeometry(0.1, 0.035, 12, 32), gold, [-1.62, 0.94, z]), mesh(new THREE.SphereGeometry(0.05, 20, 14), gold, [-1.62, 0.94, z]));
    for (const x of [-1.55, 1.55]) for (const z of [-0.32, 0.32]) couch.add(mesh(new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.06, 0.06], [0.035, 0.14], [0.07, 0.34], [0.045, 0.44], [0.08, 0.52]].map(([a, b]) => new THREE.Vector2(a, b)), 28), gold, [x, 0, z]));
    for (let i = 0; i < 9; i++) couch.add(mesh(new THREE.SphereGeometry(0.022, 14, 10), gold, [-1.5 + i * 0.375, 0.72, 0.435]));
    ctx.ghost(vel, 0.35);
    root.add(couch);

    // ---- 助手 ----
    const fl = new THREE.Group(); fl.position.y = REST;
    const girl = makeAssistant({
      key: 'lev', skirt: 0, color: 0xdfe7f2, sequin: true, hair: 0x5a2f16, shoes: false, hands: { c: 0.25 }, head: { pos: [0, 1.578, 0.0], rot: [0.02, 0, 0] },
      pose: { sh: [0.148, 1.362, -0.012], el: [0.2, 1.15, 0.03], wr: [0.075, 1.05, 0.13], kn: [0.055, 0.5, 0.01], an: [0.045, 0.09, 0.0], hp: [0.075, 0.9, 0], Rtoe: [0.05, -0.03, 0.03], Ltoe: [-0.05, -0.03, 0.03], Rback: [0.5, 0, 1], Lback: [-0.5, 0, 1], Rhd: [-1, -0.25, 0.1], Lhd: [1, -0.25, 0.1] },
    });
    girl.rotation.x = -Math.PI / 2;
    const lay = new THREE.Group(); lay.add(girl); lay.rotation.y = Math.PI / 2; lay.scale.setScalar(U); lay.position.x = 0.86 * U; // 头朝 -x
    fl.add(lay);
    ctx.ghost(girl.userData.dress.material, 0.4);
    // 披在身上、两侧垂下的长纱裙
    const gown = surface(90, 44, M.satin(0xe9eef7, { side: THREE.DoubleSide, roughness: 0.42, sheen: 1 }));
    ctx.ghost(gown.material, 0.14);
    fl.add(gown);
    root.add(fl);
    const s = new THREE.Object3D(); s.userData.f = 0;
    ctx.frame((t) => {
      const f = s.userData.f, sway = Math.sin(t * 1.3) * 0.02 * f;
      gown.update((a, b, o) => {
        const x = mix(-0.32, 1.72, a), q = (b - 0.5) * 2, side = Math.abs(q), sg = Math.sign(q);
        const wid = mix(0.29, 0.17, smooth(-0.2, 1.6, x)), topY = mix(0.2, 0.15, smooth(-0.2, 0.6, x)) - 0.02;
        const drop = mix(0.1, 0.78, smooth(-0.1, 1.5, x)) * mix(0.42, 1, f);
        if (side < 0.42) { const k = side / 0.42; o.set(x, topY * Math.sqrt(1 - k * k * 0.72), sg * wid * k * 1.04); } else {
          const k = (side - 0.42) / 0.58, fold = Math.sin(x * 17 + sg + Math.sin(x * 5) * 1.5) * 0.045 * k;
          o.set(x + 0.12 * k * k * smooth(0.6, 1.72, x), topY * 0.53 - drop * k, sg * (wid * 1.04 + 0.035 * k + fold) + sway * k);
        }
      });
    });

    // ---- 幕后机械：托板 → S 形弯臂 → 穿过幕缝 → 升降架 ----
    const rig = new THREE.Group(); rig.position.y = REST;
    const st = new THREE.MeshPhysicalMaterial({ color: 0xff9f0a, metalness: 0.6, roughness: 0.35, emissive: 0x5a3000 });
    rig.add(mesh(rbox(1.7, 0.035, 0.34, 0.015), st, [0, -0.16, 0]));
    const c = new THREE.CatmullRomCurve3([V(0, -0.17, -0.1), V(0, -0.17, NZ + 0.12), V(0.1, -0.17, NZ), V(NX - 0.12, -0.17, NZ), V(NX, -0.17, NZ - 0.12), V(NX, -0.17, -3), V(NX, -0.17, -5)], false, 'catmullrom', 0.05);
    rig.add(mesh(new THREE.TubeGeometry(c, 200, 0.045, 16), st));
    rig.add(mesh(rbox(0.5, 0.34, 0.24, 0.03), M.iron(), [NX, -0.17, -5.05]));
    root.add(rig); ctx.backstage(rig);
    const frame = new THREE.Group(), ir = M.iron();
    for (const x of [-0.34, 0.34]) { frame.add(rod([NX + x, 0, -5.05], [NX + x, 4.6, -5.05], 0.05, ir), rod([NX + x, 0.03, -4.6], [NX + x, 0.03, -5.9], 0.05, ir), rod([NX + x, 2.4, -5.05], [NX + x, 0.05, -5.85], 0.03, ir)); }
    frame.add(rod([NX - 0.45, 4.6, -5.05], [NX + 0.45, 4.6, -5.05], 0.06, ir), mesh(new THREE.TorusGeometry(0.16, 0.035, 12, 40), M.brass(), [NX, 4.6, -5.05], [0, Math.PI / 2, 0]));
    const cw = mesh(rbox(0.5, 0.6, 0.24, 0.02), ir, [NX, 3.2, -5.32]); frame.add(cw);
    const ropeA = mesh(cyl(0.014, 0.014, 1), M.rope(), [NX, 0, -5.05]), ropeB = mesh(cyl(0.014, 0.014, 1), M.rope(), [NX, 0, -5.3]); frame.add(ropeA, ropeB);
    root.add(frame); ctx.backstage(frame);
    ctx.frame(() => {
      const y = rig.position.y; cw.position.y = 3.9 - (y - REST) * 1.6;
      ropeA.scale.y = 4.6 - y; ropeA.position.y = (4.6 + y) / 2; ropeB.scale.y = Math.max(0.01, 4.6 - cw.position.y); ropeB.position.y = (4.6 + cw.position.y) / 2;
    });
    ctx.onXray((on) => stage.setBackAlpha(on ? 0.16 : 1));

    // ---- 铁环 ----
    const hoop = mesh(new THREE.TorusGeometry(0.74, 0.03, 18, 120), M.chrome(), [-1.2, 1.1, 1.6]);
    hoop.rotation.order = 'YXZ';
    root.add(hoop);

    const { R, L, H, mag } = ctx.magician({ set: 'stage', x: -0.35, z: -1.25, R: { x: 0.15, y: 1.75, z: -0.7, c: 0.2 }, L: { x: -0.85, y: 1.75, z: -0.7, c: 0.2 } });
    const body = mag.userData.body;
    hoop.position.set(-2.55, 0.77, -0.25); hoop.rotation.y = 0.5; // 开场立在长榻旁

    const arm = new THREE.Object3D(); arm.position.set(NX, -0.17, -2.2); rig.add(arm);
    const sb = new THREE.Object3D(); sb.position.set(0.7, -0.17, NZ); rig.add(sb);
    const tr = new THREE.Object3D(); tr.position.set(0, -0.17, 0.17); rig.add(tr);
    ctx.label(arm, '支撑臂从幕布缝里伸出来', { tone: 'warn' });
    ctx.label(sb, 'S 形弯：铁环从这里绕过去', { tone: 'warn', when: () => hoop.userData.go > 0.5 });
    ctx.label(tr, '裙子里的托板', { tone: 'warn' });
    ctx.label(cw, '幕后的配重与升降架', { tone: 'plain' });

    tl.step('躺上长榻', '助手平躺在长榻上，纱裙垂到两侧。魔术师在她身后施展催眠。', '她躺下的位置正好压在一块托板上。托板连着一根弯臂，从身后的幕布缝里伸出来，被她的身体和长裙完全挡住。');
    tl.wait(0.8);
    for (let i = 0; i < 2; i++) { H(R, { x: 0.35, y: 1.95 }, 0.6); H(L, { x: -1.05, y: 1.95 }, 0.6); tl.wait(0.6); H(R, { x: 0.1, y: 1.7 }, 0.6); H(L, { x: -0.8, y: 1.7 }, 0.6); tl.wait(0.6); }
    tl.wait(0.6);

    tl.step('缓缓升起', '魔术师双手上抬，助手离开长榻，一点一点浮到半空。', '幕后的人摇动升降架，配重一沉，整根弯臂平稳上升。魔术师始终站在她身后，因为他也在挡那根臂。');
    H(R, { x: 0.3, y: 2.55, z: -0.6, rz: Math.PI, c: 0.1 }, 2.6); H(L, { x: -1.0, y: 2.55, z: -0.6, rz: -Math.PI, c: 0.1 }, 2.6);
    tl.to(fl, { y: UP }, 2.8); tl.to(rig, { y: UP }, 2.8); tl.to(s, { f: 1 }, 2.4);
    tl.wait(3.0);
    tl.to(couch, { x: 0, z: 3.2, y: -3 }, 0.01, { at: 50 });
    tl.wait(0.8);

    // 铁环的一次“套过”：从头端 (-x) 进，到脚端 (+x) 出，后半圈在弯臂处先倾斜再甩到身后
    const HY = UP - 0.05;
    const hold = (x, dur, opt) => { tl.to(body, { x: x * 0.62 - 0.1 }, dur, opt); H(L, { x: x - 0.02, y: HY + 0.86, z: -0.32, rz: 0, c: 0.85, tm: 1 }, dur, [], opt); H(R, { x: x * 0.62 + 0.35, y: 1.9, z: -0.7, rz: 0, c: 0.2 }, dur, [], opt); };
    const pass = (last) => {
      tl.to(hoop, { x: -2.05, y: HY, z: 0, ry: Math.PI / 2 }, 0.8); hold(-1.75, 0.8);
      tl.wait(0.95);
      tl.to(hoop, { x: 0.2 }, 1.2, { ease: 'lin' }); hold(0.2, 1.2, { ease: 'lin' }); tl.wait(1.2);
      tl.to(hoop, { x: 1.2, z: -0.12, ry: Math.PI / 2 - 0.25 }, 0.7, { ease: 'lin' }); hold(1.1, 0.7, { ease: 'lin' }); tl.wait(0.7);
      tl.to(hoop, { x: 2.0, z: -0.05, ry: Math.PI / 2 - (last ? 0.1 : 0.55) }, 0.6); hold(1.7, 0.6); tl.wait(0.7);
    };
    tl.step('铁环套第一遍', '一只实心铁环从头套到脚，中间没有任何阻碍。', '弯臂先向后、再横向拐出一段，环就卡在这个弯里滑过去。套完这一遍，环其实还挂在弯臂上，并没有真正脱开。');
    tl.to(hoop, { go: 1 }, 0);
    pass(false);
    tl.wait(0.2);

    tl.step('再套第二遍', '铁环绕到身后，又从头套了一遍，这次交到你手里检查。', '第二遍才是关键：环沿原路再走一次，才从弯臂上退下来。观众以为他在加倍证明，其实他是在把环拿回来。');
    // 从身后绕回头端
    tl.to(hoop, { x: 1.2, z: -1.0, ry: 0.2 }, 0.6); hold(0.9, 0.6); tl.wait(0.6);
    tl.to(hoop, { x: -1.5, z: -0.85, ry: 0.3 }, 1.0); hold(-1.2, 1.0); tl.wait(1.05);
    pass(true);
    tl.to(hoop, { x: 2.5, y: 0.77, z: 0.1, ry: 0.5 }, 0.8);
    tl.to(hoop, { go: 0 }, 0);
    hold(0.4, 0.9);
    tl.wait(1.4);

    tl.step('落回长榻', '助手缓缓落下，稳稳躺回长榻上。', '托板落回长榻，弯臂退进幕布。灯光重新照亮身后时，那条缝已经合上了。');
    H(R, { x: 0.3, y: 2.4, z: -0.6, c: 0.1 }, 0.6); H(L, { x: -1.0, y: 2.4, z: -0.6, c: 0.1, tm: 0 }, 0.6);
    tl.to(body, { x: -0.35 }, 0.6);
    tl.wait(0.6);
    tl.to(fl, { y: REST }, 2.6); tl.to(rig, { y: REST }, 2.6); tl.to(s, { f: 0 }, 2.6);
    H(R, { y: 1.7 }, 2.6); H(L, { y: 1.7 }, 2.6);
    tl.wait(2.8);
    tl.to(rig, { z: -4.6 }, 1.2);
    tl.wait(2.2);
  },
};
