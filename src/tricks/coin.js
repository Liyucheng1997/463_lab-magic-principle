import * as THREE from 'three';
import { TIP } from '../core/hand.js';
import { makeCoin } from '../props.js';

// 法式落币：看上去硬币被右手拿走，其实落回了左手。
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const EDGE = V(-TIP.x, TIP.y - 0.13, TIP.z); // 左手指尖捏着硬币下缘
const INPALM = V(0.02, -0.135, 0.12);

export default {
  id: 'coin',
  group: 'close',
  name: '硬币消失',
  blurb: '握进手里的硬币，一吹就没了',
  keys: ['法式落币', '错误引导', '空手握拳'],
  set: 'table',
  camera: { pos: [0, 3.1, 6.8], target: [0, 1.85, 0] },
  backstage: { pos: [-4.2, 4.6, -4.6], target: [-0.6, 1.8, 0.5] },
  dossier: {
    principles: ['sleight', 'misdirect', 'ahead'],
    why: '看到手指合拢、手腕带着重量移开，大脑就把“拿走了”记成事实。魔术师自己的眼睛也盯着空的那只手，你会不由自主跟过去。',
    origin: '这招叫法式落币（French Drop），19 世纪的魔术教材里已有详细记载，至今仍是许多人学会的第一个硬币手法。',
    spot: '别看正在移动的手，看“刚被放弃”的那只。它如果还保持着自然弯曲、不肯摊平，硬币多半还在里面。',
  },

  build(ctx) {
    const { tl, root } = ctx;
    const { R, L, H, put } = ctx.magician({ R: { x: 2.8, y: 1.3, z: 0.5, c: 0.3 }, L: { x: -0.3, y: 1.3, z: 0.5, c: 0.35, pinch: 1 } });
    L.rotation.z = Math.PI; // 掌心朝上

    const coin = makeCoin();
    const P0 = [-0.35, 2.05, 0.9];
    const l0 = put(L, P0, EDGE);
    L.position.set(l0.x, l0.y, l0.z);
    coin.rotation.x = Math.PI / 2;
    coin.position.set(...P0);
    ctx.secret(coin, { w: 0.02 });
    root.add(coin);
    ctx.label(coin, '硬币一直在这只手里', { when: () => coin.userData.p >= 0.5 });
    ctx.label(R, '空拳', { off: [0, -0.1, 0.2], tone: 'plain', when: () => coin.userData.p >= 0.5 && R.userData.c > 0.7 });

    tl.step('一枚硬币', '左手指尖捏着一枚金币，浮雕的礼帽正对着你。', '此刻没有任何机关。关键在下一步两只手交接的那半秒。');
    tl.wait(0.8);
    H(L, put(L, [-0.35, 2.3, 1.0], EDGE), 0.5, [[coin, EDGE]]);
    tl.to(coin, { rz: Math.PI }, 0.9);
    tl.wait(1.0);
    H(L, put(L, P0, EDGE), 0.5, [[coin, EDGE]]);
    tl.to(coin, { rz: 0 }, 0.7);
    tl.wait(1.3);

    tl.step('右手来拿', '右手伸过来握住硬币，把它拿走。', '右手手指挡住硬币的瞬间，左手拇指一松，硬币落进左手掌心。右手握走的只是空气。');
    H(R, { x: -0.18, y: 2.42, z: 0.62, c: 0.42 }, 0.8);
    tl.wait(0.9);
    H(R, { c: 1, tm: 1 }, 0.35);
    tl.to(coin, { p: 1 }, 0, { at: 0.12 });
    const lx = tl.get(L, 'x'), ly = tl.get(L, 'y'), lz = tl.get(L, 'z');
    tl.to(L, { pinch: 0, c: 0.32 }, 0.25);
    tl.to(coin, { x: lx - INPALM.x, y: ly - INPALM.y, z: lz + INPALM.z, rx: 0.05 }, 0.25, { at: 0.05, ease: 'in' });
    tl.wait(0.5);
    H(R, { x: 1.3, y: 2.05, z: 0.8, rz: -0.35 }, 0.8);
    H(L, { x: -1.7, y: 1.05, z: 0.6, rz: 2.0, c: 0.55 }, 0.9, [[coin, INPALM]]);
    tl.to(coin, { rz: 2.0 - Math.PI }, 0.9);
    tl.wait(1.4);

    tl.step('吹一口气', '右手举高，搓一搓，慢慢张开：硬币不见了。', '你的目光一直跟着右手走，这就是错误引导。硬币躺在自然垂下的左手里，没人去看它。');
    H(R, { x: 1.2, y: 2.3, z: 0.8 }, 0.5);
    tl.wait(0.6);
    for (const dx of [0.12, -0.12, 0.1, 0]) { H(R, { x: 1.2 + dx }, 0.16); tl.wait(0.16); }
    tl.wait(0.3);
    H(R, { c: 0, tm: 0, spread: 1, rz: Math.PI, rx: 0.12 }, 0.7);
    tl.wait(2.0);

    tl.step('从空中抓回来', '左手往空中一抓，硬币又回到了指尖。', '左手把掌心的硬币推到指尖，看上去像是凭空抓出来的。它其实从没离开过这只手。');
    H(L, { x: -1.9, y: 1.9, z: 0.5, rz: Math.PI, c: 0.35 }, 0.7, [[coin, INPALM]]);
    tl.to(coin, { rz: 0 }, 0.7);
    H(R, { x: 2.6, y: 1.4, z: 0.5, rz: 0, rx: 0, c: 0.3, spread: 0 }, 0.8);
    tl.wait(0.8);
    H(L, { pinch: 1 }, 0.25);
    const q = V(tl.get(L, 'x'), tl.get(L, 'y'), tl.get(L, 'z')).add(EDGE.clone().applyEuler(new THREE.Euler(0, 0, Math.PI)));
    tl.to(coin, { x: q.x, y: q.y, z: q.z, rx: Math.PI / 2 }, 0.25);
    tl.to(coin, { p: 0 }, 0, { at: 0.12 });
    tl.wait(0.7);
    H(L, put(L, [-0.35, 2.2, 1.0], EDGE), 0.8, [[coin, EDGE]]);
    tl.wait(2.4);
  },
};
