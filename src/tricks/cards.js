import * as THREE from 'three';
import * as M from '../core/mats.js';
import { TIP } from '../core/hand.js';
import { CARD, makeCard, makeDeck, mesh, rbox, goldFrame } from '../props.js';

// 双翻：两张牌当一张翻。观众看到的顶牌其实是第二张。
const DX = -0.35, DZ = 1.15, PAD = 0.045;
const N = 22, HALF = N * CARD.t;

export default {
  id: 'cards',
  group: 'close',
  name: '野心牌',
  blurb: '插进中间的牌，自己爬回最上面',
  keys: ['双翻：两张当一张', '你记住的牌从没离开过顶部', '动作和单张完全一样'],
  set: 'table',
  camera: { pos: [0, 4.3, 6.3], target: [0, 0.75, 0.75] },
  reveal: { pos: [1.9, 2.5, 5.4], target: [-0.1, 0.6, 0.9] },
  dossier: {
    principles: ['ahead', 'sleight', 'misdirect'],
    why: '你亲眼看到顶牌的牌面，也亲眼看到“它”被插进中间。中间那次翻回去太平常了，没有人会去怀疑一个正常的动作。',
    origin: '1922 年，年轻的戴·弗农当着胡迪尼的面反复表演野心牌。胡迪尼自称任何魔术看三遍就能看穿，这一次却始终没能说出答案。',
    spot: '两张牌的边缘很难完全对齐。翻牌时留意牌边有没有一条细线，或者牌落下的声音是不是比平时闷。',
  },

  build(ctx) {
    const { tl, root } = ctx;
    // 牌垫
    const pad = mesh(rbox(5.4, 0.04, 2.7, 0.018), M.velvet(0x101a33, { rx: 2, ry: 1, sheen: 0.35 }), [0, 0.02, 1.15]);
    const fr = goldFrame(5.2, 2.5, 0.014); fr.position.set(0, 0.04, 1.15); fr.rotation.x = Math.PI / 2;
    root.add(pad, fr);

    const low = makeDeck(N), up = makeDeck(N);
    low.position.set(DX, PAD, DZ);
    up.position.set(DX, PAD + HALF + CARD.t, DZ);
    const TOP = PAD + 2 * HALF + CARD.t * 2.5;
    const club = makeCard('2♣'), ace = makeCard('A♥'); // 顶牌是梅花 2，红心 A 是第二张
    ace.position.set(DX, TOP, DZ); club.position.set(DX, TOP + CARD.t, DZ);
    ace.rotation.z = club.rotation.z = Math.PI;
    root.add(low, up, ace, club);

    const { R, L, H, put } = ctx.magician({ R: { x: 2.1, y: 1.0, z: 0.7, c: 0.35 }, L: { x: DX - 0.95, y: 0.52, z: 0.75, c: 0.38 }, z: -2.35 });
    L.rotation.y = 0.35;

    // 解密时把两张牌稍稍错开，看得出是两张
    const gap = new THREE.Object3D();
    ctx.onXray((on) => { for (const c of ace.children) c.userData.y0 ??= c.position.y; gap.userData.on = on; });
    ctx.frame((t, dt) => {
      const g = gap.userData, goal = g.on && ace.userData.pair ? 0.07 : 0;
      g.v = (g.v ?? 0) + (goal - (g.v ?? 0)) * Math.min(1, dt * 8 || 1);
      ace.children.forEach((c) => { c.position.y = c.userData.y0 + g.v; });
    });
    ctx.label(ace, '真正的红心 A', { tone: 'warn', off: [0.36, 0, 0] });
    ctx.label(club, '梅花 2', { tone: 'plain', off: [-0.36, 0, 0.3] });

    const w = CARD.w / 2;
    const edge = (cx, cy, th) => [cx + Math.cos(th) * w, cy + Math.sin(th) * w, DZ + 0.02];
    // 捏住右边缘翻过去：th 为右边缘转过的角度
    const flip = (cards, x0, y0, x1, y1, lift = 0.35, n = 10, d = 0.085) => {
      const r0 = cards.map((c) => tl.get(c, 'rz'));
      for (let i = 1; i <= n; i++) {
        const k = i / n, th = k * Math.PI, cx = x0 + (x1 - x0) * k, cy = y0 + (y1 - y0) * k + Math.sin(th) * lift;
        cards.forEach((c, j) => tl.to(c, { x: cx, y: cy + (cards.length > 1 ? (j - 0.5) * CARD.t * -Math.cos(th) * -1 : 0), rz: r0[j] + th }, d, { ease: 'lin' }));
        H(R, put(R, edge(cx, cy, th), TIP), d, [], { ease: 'lin' });
        tl.wait(d);
      }
    };
    const grab = (y) => { H(R, { ...put(R, edge(DX, y, 0), TIP), c: 0.4, pinch: 1 }, 0.5); tl.wait(0.55); };
    const rest = () => H(R, { x: 2.1, y: 1.0, z: 0.7, c: 0.35, pinch: 0 }, 0.55);

    tl.to(ace, { pair: 0 }, 0);
    tl.step('亮出顶牌', '魔术师翻开最上面的一张牌：红心 A。请你记住它。', '他翻起来的是两张牌，边缘完全对齐，看上去只有一张。真正的顶牌是梅花 2，藏在红心 A 背后。');
    tl.wait(0.8);
    grab(TOP);
    tl.to(ace, { pair: 1 }, 0);
    flip([ace, club], DX, TOP + CARD.t / 2, DX, TOP + CARD.t / 2, 0.55);
    tl.wait(0.2);
    rest();
    tl.wait(2.0);

    tl.step('翻回去', '牌被翻回牌背朝上，再取下最上面这一张。', '两张一起翻回去，顺序就复原了：最上面又是梅花 2。观众以为拿下来的是红心 A。');
    grab(TOP);
    flip([ace, club], DX, TOP + CARD.t / 2, DX, TOP + CARD.t / 2, 0.55);
    tl.to(ace, { pair: 0, y: TOP }, 0.05);
    tl.to(club, { y: TOP + CARD.t }, 0.05);
    grab(TOP + CARD.t);
    const OFF = TIP.clone().add(new THREE.Vector3(-w, 0, -0.02));
    H(R, { x: tl.get(R, 'x') + 1.25, y: tl.get(R, 'y') + 0.55, z: tl.get(R, 'z') + 0.35 }, 0.7, [[club, OFF]]);
    tl.wait(1.4);

    tl.step('插进中间', '左手分开牌叠，把“红心 A”插到正中间，再合拢。', '插进去的是梅花 2。真正的红心 A 就躺在上半叠的最上面，动都没动过。');
    const LIFT = 0.26;
    H(L, { y: 0.52 + LIFT }, 0.5);
    tl.to(up, { y: PAD + HALF + CARD.t + LIFT }, 0.5);
    tl.to(ace, { y: TOP + LIFT }, 0.5);
    tl.wait(0.55);
    const mid = PAD + HALF + CARD.t * 0.8;
    H(R, put(R, [DX + w + 0.95, mid + 0.12, DZ], TIP), 0.5, [[club, OFF]]);
    tl.wait(0.5);
    H(R, put(R, [DX + w, mid + 0.02, DZ + 0.02], TIP), 0.6, [[club, OFF]]);
    tl.wait(0.7);
    H(R, { x: 2.0, y: 1.2, z: 0.8, pinch: 0, c: 0.3 }, 0.6);
    H(L, { y: 0.52 }, 0.45);
    tl.to(up, { y: PAD + HALF + CARD.t }, 0.45);
    tl.to(ace, { y: TOP }, 0.45);
    tl.to(club, { y: mid }, 0.45);
    tl.wait(1.2);

    tl.step('打个响指', '右手在牌上方轻轻一弹。', '这一下什么都没有发生。它的作用是把“奇迹发生的时刻”挪到现在，让你想不起几秒前那次翻牌。');
    H(R, { ...put(R, [DX, 1.15, DZ], TIP), pinch: 1 }, 0.6);
    tl.wait(0.7);
    tl.to(R, { pinch: 0, c: 0.1, spread: 1 }, 0.12);
    tl.wait(1.0);

    tl.step('又回到最上面', '翻开顶牌：红心 A。它自己爬了回来。', '这次只翻一张，货真价实。牌从来没有移动过，移动的是你对它位置的记忆。');
    tl.to(R, { spread: 0 }, 0.3);
    grab(TOP);
    flip([ace], DX, TOP, DX + 0.95, PAD + 0.42, 0.45);
    H(R, { x: 2.2, y: 1.1, z: 0.6, c: 0.3, pinch: 0 }, 0.6, []);
    tl.to(ace, { y: PAD + 0.01 }, 0.25, { ease: 'in' });
    tl.wait(2.8);
  },
};
