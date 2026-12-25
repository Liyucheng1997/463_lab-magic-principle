import * as THREE from 'three';
import * as M from '../core/mats.js';
import { X } from '../core/ctx.js';
import { rnd, glow } from '../core/textures.js';
import { drape } from '../core/cloth.js';
import { mesh, rbox, cyl, rod } from '../props.js';
import { sculpt, cached, cone, ell, box, union, bump, mirror, smooth, fbm } from '../core/sculpt.js';
import { clamp } from '../core/sculpt.js';

// 自由女神消失：转动的是观众席，雕像一步都没动。
// 表演时镜头坐在观众席上，和观众一起被转走；解密时改从天上看。
const ANG = 0.62, DIST = 17, V = (x, y, z) => new THREE.Vector3(x, y, z);

const statueGeo = () => cached('liberty', () => {
  const robe = bump(union(0.05, cone([0, -0.06, 0], [0, 0.42, 0], 0.155, 0.092), cone([0, 0.42, 0], [0, 0.62, 0], 0.092, 0.07), ell([0, 0.6, 0], [0.085, 0.07, 0.06]), cone([0.06, 0.4, 0.05], [-0.05, 0.62, 0.03], 0.05, 0.035)),
    (x, y, z) => (0.0045 * Math.sin(Math.atan2(x, z) * 21 + Math.sin(y * 7 + x * 12) * 1.8) + 0.004 * Math.sin(x * 34 + y * 26) + 0.004 * fbm(x * 30, y * 12, z * 30)) * smooth(0.68, 0.5, y));
  const head = union(0.012, ell([0, 0.735, 0.006], [0.031, 0.04, 0.036]), cone([0, 0.66, 0], [0, 0.71, 0], 0.022, 0.02), ell([0, 0.75, -0.012], [0.036, 0.034, 0.034]), cone([0, 0.733, 0.038], [0, 0.728, 0.044], 0.004, 0.005));
  const arm = union(0.02, cone([-0.07, 0.62, 0], [-0.115, 0.76, 0.0], 0.034, 0.024), cone([-0.115, 0.76, 0], [-0.105, 0.92, 0.005], 0.023, 0.015), cone([-0.105, 0.915, 0.005], [-0.105, 0.975, 0.005], 0.007, 0.012), cone([-0.105, 0.975, 0.005], [-0.105, 0.985, 0.005], 0.024, 0.024));
  const left = union(0.02, cone([0.075, 0.61, 0], [0.125, 0.5, 0.03], 0.036, 0.028), cone([0.125, 0.5, 0.03], [0.09, 0.47, 0.1], 0.026, 0.018), box([0.105, 0.52, 0.1], [0.036, 0.062, 0.011], 0.004));
  const crown = (x, y, z) => { const r = Math.hypot(x, z + 0.004); return Math.max(Math.abs(r - 0.04) - 0.004, Math.abs(y - 0.768) - 0.009); };
  const big = (f) => (x, y, z) => f(x / 1.22, (y - 0.68) / 1.22 + 0.68, z / 1.22) * 1.22;
  const F = union(0.012, union(0.025, robe, arm, left), big(head), big(crown));
  return sculpt((x, y, z) => Math.max(F(x, y, z), 0.004 - y), { min: [-0.18, -0.12, -0.17], max: [0.18, 1.02, 0.18], res: 0.0062, ao: 0.03, color: (x, y, z) => { const k = clamp(0.5 + fbm(x * 14, y * 7, z * 14) * 0.8); return [0.13 + 0.13 * k, 0.36 + 0.16 * k, 0.29 + 0.13 * k]; } });
});

export default {
  id: 'statue',
  group: 'optic',
  name: '消失的自由女神',
  blurb: '幕布升起又落下，九十米的雕像没了',
  keys: ['观众席悄悄转了一个角度', '塔架挡住真雕像', '另一圈灯冒充原来的灯'],
  set: 'none',
  light: { key: 0.25, rim: 0.35, hemi: 0.5, env: 0.22, wash: 0, bg: 0x03060f },
  camera: { pos: [0, 2.0, 5.7], target: [0, 2.3, -3], wide: 0.3 },
  reveal: { pos: [10, 21, 19], target: [0.6, 1.0, -6.5], tall: 1.12 },
  dossier: {
    principles: ['frame', 'camouflage', 'misdirect'],
    why: '人感觉不到缓慢而平稳的转动，只能靠周围的景物判断。夜里四周全黑，只有正前方的塔架和灯圈可看，而它们恰好都和你一起转，或者被提前复制了一份。',
    origin: '1983 年 4 月 8 日，大卫·科波菲尔在电视特别节目里表演了这一幕，现场有一小群观众。他本人从未公布做法，这里演示的是流传最广、也最合理的一种解释。',
    spot: '找一个不属于这场表演的参照物，比如天上的星星、远处的岸灯。幕布前后，它们的位置变了。',
  },

  build(ctx) {
    const { tl, root } = ctx;
    const all = new THREE.Group(), world = new THREE.Group(), deck = new THREE.Group();
    all.add(world, deck); root.add(all);
    const s = new THREE.Object3D(); s.userData.a = 0; s.userData.c = 0;

    // ---- 世界：海、星空、岛、雕像 ----
    const n = 180, sea = new THREE.PlaneGeometry(150, 150, n, n); sea.rotateX(-Math.PI / 2);
    const seaM = new THREE.MeshPhysicalMaterial({ color: 0x0a1a2c, roughness: 0.28, metalness: 0.2, clearcoat: 0.6 });
    const water = mesh(sea, seaM, [0, -1.1, 0]); world.add(water);
    const sp = sea.attributes.position, bx = Float32Array.from({ length: sp.count }, (_, i) => sp.getX(i)), bz = Float32Array.from({ length: sp.count }, (_, i) => sp.getZ(i));
    let acc = 1;
    ctx.frame((t, dt) => { acc += dt; if (acc < 0.05) return; acc = 0; const T = performance.now() / 1000; for (let i = 0; i < sp.count; i++) sp.setY(i, 0.06 * Math.sin(bx[i] * 1.1 + T * 1.1) + 0.05 * Math.sin(bz[i] * 1.6 - T * 0.9 + bx[i] * 0.6) + 0.035 * Math.sin((bx[i] + bz[i]) * 2.7 + T * 1.8)); sp.needsUpdate = true; sea.computeVertexNormals(); });
    const star = new Float32Array(1500 * 3), v = V(0, 0, 0);
    for (let i = 0; i < 1500; i++) { const a = rnd(6.283), y = rnd() ** 1.4; v.set(Math.cos(a) * Math.sqrt(1 - y * y), y + 0.03, Math.sin(a) * Math.sqrt(1 - y * y)).multiplyScalar(72); star.set([v.x, v.y, v.z], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(star, 3));
    world.add(new THREE.Points(sg, new THREE.PointsMaterial({ map: glow(), size: 0.42, color: 0xcfdcff, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));

    const st = new THREE.MeshStandardMaterial({ color: 0x8c8172, roughness: 0.9 });
    const isle = new THREE.Group(); isle.position.set(0, -1.1, -DIST);
    const starFort = new THREE.Shape(); for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = i % 2 ? 2.0 : 2.75; starFort[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    isle.add(mesh(cyl(4.2, 4.6, 0.3, 64), new THREE.MeshStandardMaterial({ color: 0x23301f, roughness: 1 }), [0, 0.1, 0]), mesh(new THREE.ExtrudeGeometry(starFort, { depth: 0.45, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05 }), st, [0, 0.25, 0], [-Math.PI / 2, 0, 0]));
    const ped = [[2.0, 0.35, 0.9], [1.7, 0.3, 1.2], [1.42, 1.15, 1.9], [1.56, 0.14, 2.5], [1.25, 0.5, 2.8], [1.36, 0.1, 3.1]];
    ped.forEach(([w, h, y]) => isle.add(mesh(rbox(w, h, w, 0.03), st, [0, y, 0])));
    for (let k = 0; k < 4; k++) for (let i = -2; i <= 2; i++) { const g = new THREE.Group(); g.rotation.y = (k * Math.PI) / 2; g.add(mesh(rbox(0.09, 0.8, 0.06, 0.01), st, [i * 0.26, 1.95, 0.72])); isle.add(g); }
    const lib = new THREE.Group(); lib.position.y = 3.14; lib.scale.setScalar(4.7);
    const cu = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.25 });
    lib.add(mesh(statueGeo(), cu));
    const spike = new THREE.MeshStandardMaterial({ color: 0x86b8a2, roughness: 0.6, metalness: 0.25 });
    for (let i = 0; i < 7; i++) { const a = ((i - 3) / 3) * 1.25; lib.add(rod([Math.sin(a) * 0.045, 0.79 + Math.cos(a) * 0.014, 0.004], [Math.sin(a) * 0.135, 0.79 + Math.cos(a) * 0.105, 0.02], 0.0062, spike, 0.0014)); }
    const flame = mesh(new THREE.SphereGeometry(0.019, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc24a).multiplyScalar(2.6) }), [-0.105, 1.012, 0.005]); flame.scale.y = 1.5; flame.userData.noShadow = true; lib.add(flame);
    isle.add(lib); world.add(isle);
    ctx.label(lib, '真雕像原地没动', { off: [0, 0.8, 0] });
    const flood = new THREE.SpotLight(0xfff0cf, 3.4, 60, 0.32, 0.6, 0); flood.position.set(-4, 0.5, -DIST + 9); flood.target.position.set(0, 4.6, -DIST); world.add(flood, flood.target);
    const flood2 = new THREE.SpotLight(0xbfd4ff, 1.6, 60, 0.32, 0.6, 0); flood2.position.set(6, 1, -DIST + 7); flood2.target.position.set(0, 4.8, -DIST); world.add(flood2, flood2.target);

    // 两圈一模一样的地灯：一圈围着雕像，一圈摆在“转过去之后”的方向上
    const ring = (ang, col) => {
      const g = new THREE.Group(); g.position.set(Math.sin(ang) * DIST, -0.55, -Math.cos(ang) * DIST);
      const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd58a).multiplyScalar(2.4) }), gm = new THREE.SpriteMaterial({ map: glow(), color: 0xffc46a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const b = mesh(new THREE.SphereGeometry(0.08, 14, 10), lm, [Math.cos(a) * 3.4, 0.1, Math.sin(a) * 3.4]); b.userData.noShadow = true; const sprite = new THREE.Sprite(gm); sprite.position.copy(b.position); sprite.scale.setScalar(0.9); g.add(b, sprite); }
      if (col) { const c = mesh(new THREE.TorusGeometry(3.4, 0.035, 8, 90), new THREE.MeshBasicMaterial({ color: 0xff9f0a, toneMapped: false }), [0, 0.1, 0], [Math.PI / 2, 0, 0]); c.userData.noShadow = true; g.add(c); ctx.backstage(c); }
      world.add(g); return g;
    };
    ring(0); const fakeRing = ring(ANG, true);
    ctx.label(fakeRing, '提前摆好的假灯圈', { tone: 'warn', off: [0, 0.2, 0] });

    // ---- 观众席转台 ----
    const wood = M.woodMat({ key: 'deck', planks: 10, base: [84, 62, 46], rx: 3, ry: 3, gap: true, coat: 0.1 }), iron = M.iron(), R0 = 5.6;
    deck.add(mesh(cyl(R0, R0, 0.22, 96), wood, [0, -0.11, 1.2]), mesh(new THREE.TorusGeometry(R0, 0.05, 10, 120), M.silver(), [0, 0, 1.2], [Math.PI / 2, 0, 0]));
    const track = mesh(new THREE.TorusGeometry(R0 - 0.5, 0.06, 10, 120), new THREE.MeshBasicMaterial({ color: 0x2f9bff, toneMapped: false }), [0, -0.55, 1.2], [Math.PI / 2, 0, 0]); track.userData.noShadow = true; world.add(track); ctx.backstage(track);
    world.add(mesh(cyl(R0 + 0.5, R0 + 0.7, 0.5, 96), new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.95 }), [0, -0.86, 1.2]));
    // 塔架：桁架 + 灯
    const TX = 2.55, TZ = -2.4, TH = 6.4;
    for (const q of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(q * TX, 0, TZ);
      const w = 0.42, c = [[-w, -w], [w, -w], [w, w], [-w, w]].map(([x, z]) => [x, z * 0.7]);
      c.forEach(([x, z]) => g.add(rod([x, 0, z], [x, TH, z], 0.045, iron)));
      for (let y = 0; y < 8; y++) c.forEach((p, i) => { const r = c[(i + 1) % 4], a = (y / 8) * TH, b = ((y + 1) / 8) * TH; g.add(rod([p[0], b, p[1]], [r[0], b, r[1]], 0.026, iron), rod([p[0], y % 2 ? a : b, p[1]], [r[0], y % 2 ? b : a, r[1]], 0.02, iron)); });
      // 塔身蒙着黑布，正好能挡住后面的东西
      g.add(mesh(rbox(3.7, TH, 0.05, 0.02), new THREE.MeshStandardMaterial({ color: 0x0a0c11, roughness: 1 }), [q * 1.35, TH / 2, -0.34]));
      for (const y of [TH + 0.1]) { const l = mesh(new THREE.SphereGeometry(0.1, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2d8).multiplyScalar(1.8) }), [0, y, 0.1]); l.userData.noShadow = true; g.add(l); }
      deck.add(g);
    }
    deck.add(rod([-TX, TH, TZ], [TX, TH, TZ], 0.06, iron), rod([-TX, TH - 0.3, TZ], [TX, TH - 0.3, TZ], 0.04, iron));
    // 大幕：从下往上拉起
    const CW = 2 * TX - 0.7, cm = M.velvet(0x26304e, { rx: 10, ry: 8, side: THREE.DoubleSide, sheen: 0.8 });
    const curt = new THREE.Group(); curt.position.set(0, 0, TZ + 0.12); curt.add(mesh(drape({ w: CW, h: TH - 0.35, folds: 15, depth: 0.09, seg: 260 }), cm)); deck.add(curt);
    curt.userData.onProp = (k, q) => { if (k === 'o') { curt.scale.y = Math.max(0.012, q); curt.visible = q > 0.012; } };
    ctx.ghost(cm, 0.35);
    // 现场观众：一排排椅子和后脑勺
    const N = 26, heads = new THREE.InstancedMesh(cached('aud', () => sculpt(union(0.05, ell([0, 0.98, 0], [0.095, 0.12, 0.11]), cone([0, 0.8, 0], [0, 0.88, 0], 0.05, 0.05), ell([0, 0.6, 0.0], [0.21, 0.24, 0.13]), mirror(cone([0.19, 0.7, 0], [0.23, 0.45, -0.1], 0.06, 0.05))), { min: [-0.36, 0.25, -0.26], max: [0.36, 1.16, 0.22], res: 0.026, color: (x, y) => (y > 0.87 ? [0.3, 0.2, 0.16] : [1, 1, 1]) })), new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true }), N);
    const seat = new THREE.InstancedMesh(rbox(0.46, 0.5, 0.05, 0.02), M.velvet(0x4a0f16), N), m4 = new THREE.Matrix4(), col = new THREE.Color();
    const pal = [0x3b4660, 0x54343a, 0x3a4a3c, 0x5a4c36, 0x2f2f38, 0x4d3a55];
    let k = 0;
    for (const [z, cnt, dx] of [[0.4, 6, 0.72], [1.45, 6, 0.8], [2.5, 7, 0.8], [3.6, 7, 0.82]]) for (let i = 0; i < cnt; i++) { let x = (i - (cnt - 1) / 2) * dx; if (z > 2 && Math.abs(x) < 0.5) x += 6 * 0; m4.makeRotationY(rnd(-0.12, 0.12)).setPosition(x, 0, z + rnd(-0.06, 0.06)); heads.setMatrixAt(k, m4); heads.setColorAt(k, col.set(pal[k % 6]).multiplyScalar(0.9)); m4.makeTranslation(x, 0.45, z + 0.24); seat.setMatrixAt(k, m4); k++; }
    deck.add(heads, seat);
    const deckLight = new THREE.PointLight(0xffd9a8, 9, 14, 1.4); deckLight.position.set(0, 5.4, 1.5); deck.add(deckLight);

    // ---- 角度：世界相对观众席转过 a；解密时换成从世界看，转的就是观众席 ----
    ctx.frame(() => {
      const a = s.userData.a;
      world.rotation.y = a;
      all.rotation.y = -a * X.value;
    });
    // 视线：观众正前方
    const eye = ctx.ray([[0, 0.9, -2.9], [0, 0.9, -DIST + 3.2]], { color: 0xffd60a, r: 0.05, speed: 4, gap: 1.8 }); deck.add(eye);
    const mid = new THREE.Object3D(); mid.position.set(0, 0.9, -8.5); deck.add(mid);
    ctx.label(mid, '观众的视线', { tone: 'plain' });
    const dk = new THREE.Object3D(); dk.position.set(-3.4, 0, 3.4); deck.add(dk);
    ctx.label(dk, '整个观众席是一座转盘', {});
    const tw = new THREE.Object3D(); tw.position.set(TX + 0.3, 5.2, TZ); deck.add(tw);
    ctx.label(tw, '塔架挡住了真雕像', { tone: 'warn', when: () => s.userData.a < -0.35 || s.userData.a > 0.35 });
    curt.userData.o = 0;

    tl.to(curt, { o: 0 }, 0);
    tl.step('她就在那里', '夜晚的海边，两座塔架之间，自由女神像灯火通明。你坐在观众席第四排。', '塔架和大幕都固定在观众席上。观众席本身是一座转盘，此刻正对着雕像。');
    tl.wait(4.0);

    tl.step('升起大幕', '两塔之间升起一道大幕，把雕像完全遮住。', '大幕只遮了一会儿，却是整场表演里唯一重要的时间。为了不让人起疑，这段时间会用讲话和音乐填满。');
    tl.to(curt, { o: 1 }, 2.2);
    tl.wait(3.2);

    tl.step('漫长的等待', '魔术师集中精神，音乐越来越响。你觉得什么都没有发生。', '观众席正在极慢地转动。没有参照物，动作又平稳，音乐的低频还盖住了马达的震动，没有人察觉。');
    tl.to(s, { a: ANG }, 6.0);
    tl.wait(6.4);

    tl.step('不见了', '大幕落下。灯圈还在，雕像没了，只剩空荡荡的夜空。', '你现在看的是另一个方向。面前那圈灯是提前摆好的，真雕像在塔架背后，被挡得严严实实。');
    tl.to(curt, { o: 0 }, 1.1, { ease: 'in' });
    tl.wait(4.6);

    tl.step('又回来了', '大幕再次升起、落下，自由女神重新站在原处。', '观众席沿原路转了回来。让一座几十米高的雕像消失很难，让几十个人转过头去，容易得多。');
    tl.to(curt, { o: 1 }, 1.8);
    tl.wait(2.0);
    tl.to(s, { a: 0 }, 4.0);
    tl.wait(4.3);
    tl.to(curt, { o: 0 }, 1.1, { ease: 'in' });
    tl.wait(4.0);
  },
};
