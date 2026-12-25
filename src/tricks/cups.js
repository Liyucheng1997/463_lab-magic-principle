import * as THREE from 'three';
import { PALM, TIP } from '../core/hand.js';
import { makeBowl, makeFeltBall } from '../props.js';

// 三仙归洞：两只碗、三颗球，外加观众不知道的第四颗。
const BH = 0.55; // 碗高
const LX = -1.7, RX = 1.7; // 左右碗的位置
const BR = 0.16; // 球半径
const BACK = new THREE.Vector3(0, -0.24, -0.3); // 握碗时，球夹在碗背后的掌根
const HOLD = new THREE.Vector3(TIP.x, TIP.y - 0.06, TIP.z); // 指尖捏球
const GY = BH + 0.17; // 握碗时手的高度

export default {
  id: 'cups',
  name: '三仙归洞',
  group: 'close',
  blurb: '三颗球隔空钻进同一只碗',
  keys: ['暗藏第四颗球', '假传与假放', '扣碗时带球入碗'],
  set: 'table',
  camera: { pos: [0, 4.9, 9.4], target: [0, 1.0, 0] },
  backstage: { pos: [1.2, 5.6, -5.4], target: [0.8, 0.8, 0.4] },
  dossier: {
    principles: ['extra', 'sleight', 'ahead'],
    why: '你一直在数球，数到三就停了。没人告诉你还有第四颗，所以每次“球飞过去了”，你都在为一件几十秒前已经做完的事找解释。',
    origin: '杯与球是有记载的最古老的魔术之一，古罗马的塞涅卡在书信里就提到过；中国的“三仙归洞”多用两只碗和小球，是古彩戏法的看家节目。',
    spot: '每次扣碗都是一次装球的机会。留意碗被放下前，手指有没有在碗口后面多停半拍。',
  },

  build(ctx) {
    const { tl, root } = ctx;

    const bowlL = makeBowl(BH), bowlR = makeBowl(BH);
    [bowlL, bowlR].forEach((b) => ctx.ghost(b.userData.mats, 0.12));
    bowlL.position.set(LX, BH, 0);
    bowlR.position.set(RX, BH, 0);

    const makeBall = (x, z) => {
      const b = makeFeltBall(BR);
      b.position.set(x, BR, z);
      ctx.secret(b);
      return b;
    };
    const FZ = 1.3;
    const b1 = makeBall(-0.5, FZ), b2 = makeBall(0, FZ), b3 = makeBall(0.5, FZ);

    const HOME = { R: { x: 3.1, y: 1.1, z: 0.5, c: 0.45 }, L: { x: -3.1, y: 1.1, z: 0.5, c: 0.35 } };
    const { R: RH, L: LH, H, put } = ctx.magician(HOME);

    // 第四颗球：开场就藏在右手里。解密模式下染成橙色，方便一路追踪。
    const extra = makeBall(0, 0);
    extra.userData.p = 1;
    extra.position.copy(RH.position).add(PALM);
    ctx.onXray((on) => extra.material.color.setHex(on ? 0xff9f0a : 0xc4101e));
    ctx.label(extra, '第四颗球', { tone: 'warn' });
    [b1, b2, b3].forEach((b) => ctx.label(b, '藏在掌心', { when: () => b.userData.p >= 0.5 }));

    root.add(bowlL, bowlR, b1, b2, b3, extra);

    // 三颗球最终在右碗下的位置
    const REST = {
      extra: { x: RX + 0.2, y: BR, z: -0.08 },
      b1: { x: RX - 0.17, y: BR, z: -0.14 },
      b2: { x: RX, y: BR, z: 0.24 },
    };

    const home = (hand, carried) =>
      H(hand, { ...(hand === RH ? HOME.R : HOME.L), rx: 0, ry: 0, rz: 0, pinch: 0, spread: 0, tm: 0 }, 0.7, carried);
    const grip = (hand, bowl, carried) => {
      H(hand, { x: tl.get(bowl, 'x'), y: GY, z: -0.12, c: 0.45, spread: 1.6, pinch: 0, tm: 0.45 }, 0.6, carried);
      tl.wait(0.6);
    };
    // 放下碗；load = [球, 落点] 时顺势把手里的球带进碗底
    const setDown = (hand, bowl, carried, load) => {
      H(hand, { y: GY, z: -0.12, rx: 0 }, 0.6, carried);
      tl.to(bowl, { y: BH, z: 0, rx: 0 }, 0.6);
      if (load) {
        tl.to(load[0], load[1], 0.5);
        tl.to(load[0], { p: 0 }, 0, { at: 0.6 });
      }
      tl.wait(0.75);
    };
    // 把碗口翻向观众，亮出碗里是空的
    const showInside = (hand, bowl, carried, load) => {
      grip(hand, bowl, carried);
      H(hand, { y: 2.0, z: 0.0, rx: -1.15 }, 0.6, carried);
      tl.to(bowl, { y: 1.8, z: 0.15, rx: -1.15 }, 0.6);
      tl.wait(1.4);
      setDown(hand, bowl, load ? [] : carried, load);
    };
    // 把碗提起来，露出桌面上的球
    const lift = (hand, bowl, carried) => {
      grip(hand, bowl, carried);
      H(hand, { y: BH + 1.57, z: -0.62, rx: -0.25 }, 0.6, carried);
      tl.to(bowl, { y: BH + 1.4, z: -0.5, rx: -0.25 }, 0.6);
      tl.wait(1.7);
    };

    // 假传：右手捏起球，假装放进左手，其实留在自己掌心
    const fakePass = (ball) => {
      const bx = tl.get(ball, 'x');
      H(RH, { ...put(RH, [bx, BR, FZ], HOLD), c: 0.45, pinch: 0.85 }, 0.6);
      tl.wait(0.65);
      H(LH, { x: -0.45, y: 1.0, z: 0.8, rz: Math.PI, c: 0.18 }, 0.7);
      H(RH, { x: 0.6, y: 2.1, z: 0.75 }, 0.7, [[ball, HOLD]]);
      tl.wait(0.7);
      H(RH, { x: -0.2, y: 1.82, z: 0.6 }, 0.45, [[ball, HOLD]]);
      tl.wait(0.45);
      tl.to(ball, { p: 1 }, 0, { at: 0.1 });
      H(RH, { c: 0.55, pinch: 0 }, 0.3, [[ball, PALM]]);
      tl.to(LH, { c: 1, tm: 1 }, 0.3);
      tl.wait(0.4);
      H(RH, { x: 1.4, y: 1.2, z: 0.7 }, 0.6, [[ball, PALM]]);
      H(LH, { x: -0.7, y: 1.3, z: 0.9 }, 0.6);
      tl.wait(0.9);
    };
    // 左手一扬、张开：球“消失”
    const vanish = () => {
      H(LH, { x: 0.1, y: 1.6, z: 0.7 }, 0.45);
      tl.wait(0.45);
      H(LH, { x: 0.45, y: 1.45, c: 0, tm: 0, spread: 1 }, 0.3);
      tl.wait(1.0);
      home(LH);
    };

    // ---- 1 ----
    tl.step(
      '亮碗',
      '两只碗扣在桌上，面前摆着三颗球。魔术师把碗一只只翻开给你看：里面什么都没有。',
      '右手指缝里一开始就夹着第四颗球（橙色）。扣回右碗的那一下，它被顺势带进了碗底。',
    );
    tl.wait(0.8);
    showInside(LH, bowlL, []);
    home(LH);
    showInside(RH, bowlR, [[extra, BACK]], [extra, REST.extra]);
    home(RH);
    tl.wait(0.9);

    // ---- 2 ----
    tl.step(
      '第一颗：交到左手',
      '右手捏起第一颗球，放进左手，左手握紧。',
      '这一下叫“假传”。球只是从右手指尖滚回了右手掌心，左手握住的是个空拳。',
    );
    fakePass(b1);

    // ---- 3 ----
    tl.step(
      '第一颗：飞进右碗',
      '左手朝右碗一扬，张开，球没了。掀开右碗，它已经在里面。',
      '碗里这颗是事先藏好的第四颗。扣回碗时，掌心里的第一颗又被带了进去。从这里起，魔术师始终比观众多走一步。',
    );
    vanish();
    lift(RH, bowlR, [[b1, BACK]]);
    setDown(RH, bowlR, [], [b1, REST.b1]);
    home(RH);
    tl.wait(0.8);

    // ---- 4 ----
    tl.step(
      '第二颗：如法炮制',
      '第二颗球同样交到左手，一扬就消失。再掀右碗，里面变成了两颗。',
      '观众看到的两颗，是第四颗加第一颗。第二颗此刻在右手掌心，放碗时也进去了，碗里其实已经有三颗。',
    );
    fakePass(b2);
    vanish();
    lift(RH, bowlR, [[b2, BACK]]);
    setDown(RH, bowlR, [], [b2, REST.b2]);
    home(RH);
    tl.wait(0.8);

    // ---- 5 ----
    tl.step(
      '第三颗：塞进左碗',
      '左手掀起左碗一角，右手把最后一颗球塞到碗下。',
      '这一下叫“假放”。手指伸到碗沿下做了个放的动作，球却缩回掌心带了出来。左碗是空的。',
    );
    H(LH, { x: LX, y: GY, z: -0.12, c: 0.45, spread: 1.6, tm: 0.45 }, 0.6);
    H(RH, { ...put(RH, [0.5, BR, FZ], HOLD), c: 0.45, pinch: 0.85 }, 0.6);
    tl.wait(0.65);
    tl.to(bowlL, { y: BH + 0.3, rz: 0.46 }, 0.45);
    H(LH, { y: BH + 0.47, rz: 0.46 }, 0.45);
    H(RH, { ...put(RH, [-0.35, 0.45, 0.7], HOLD, { ry: -1.25 }) }, 0.5, [[b3, HOLD]]);
    tl.wait(0.5);
    H(RH, put(RH, [-1.12, 0.24, 0.12], HOLD), 0.55, [[b3, HOLD]]);
    tl.wait(0.75);
    tl.to(b3, { p: 1 }, 0, { at: 0.1 });
    H(RH, { c: 0.55, pinch: 0 }, 0.3, [[b3, PALM]]);
    tl.wait(0.4);
    H(RH, { x: 0.3, y: 1.0, z: 0.6, ry: 0 }, 0.6, [[b3, PALM]]);
    tl.to(bowlL, { y: BH, rz: 0 }, 0.45, { at: 0.15 });
    H(LH, { y: GY, rz: 0 }, 0.45, [], { at: 0.15 });
    tl.wait(0.75);
    home(LH);
    tl.wait(0.9);

    // ---- 6 ----
    tl.step(
      '三仙归洞',
      '右手在两碗之间一挥。翻开左碗：空的。掀开右碗：三颗球聚在一起。',
      '右碗的三颗早就到齐了。观众以为的“第三颗”还夹在右手里，收场时悄悄揣进口袋。四颗球，演的是三颗的戏。',
    );
    H(RH, { x: -0.9, y: 1.5, z: 0.5 }, 0.5, [[b3, PALM]]);
    tl.wait(0.5);
    H(RH, { x: 1.1, y: 1.5, z: 0.5 }, 0.7, [[b3, PALM]]);
    tl.wait(0.9);
    showInside(LH, bowlL, []);
    home(LH);
    lift(RH, bowlR, [[b3, BACK]]);
    H(RH, { x: 3.2, y: GY, z: -0.42, rx: 0 }, 0.7, [[b3, BACK]]);
    tl.to(bowlR, { x: 3.2, y: BH, z: -0.3, rx: 0 }, 0.7);
    tl.wait(0.8);
    home(RH, [[b3, PALM]]);
    tl.wait(2.2);
  },
};
