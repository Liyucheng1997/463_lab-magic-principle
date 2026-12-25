// 道具建模：硬币、青花碗、绒球、扑克牌、魔术棒、箱体饰件等
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as M from './core/mats.js';
import { canvas, tex, heightToNormal, once, rnd } from './core/textures.js';
import { sculpt, cached, ball, bump, fbm } from './core/sculpt.js';

const v2 = (x, y) => new THREE.Vector2(x, y);
export const mesh = (g, m, p, r) => { const o = new THREE.Mesh(g, m); if (p) o.position.set(...p); if (r) o.rotation.set(...r); return o; };
export const rbox = (w, h, d, r = 0.02, s = 4) => new RoundedBoxGeometry(w, h, d, s, r);
export const cyl = (r1, r2, h, n = 32, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open);
/** 两点之间的圆杆 */
export function rod(a, b, r, mat, r2 = r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const m = new THREE.Mesh(cyl(r2, r, d.length(), 20), mat);
  m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

// ---------- 硬币：两面浮雕 + 齿边 ----------
const coinRelief = () => once('coinN', () => {
  const n = 512, c = n / 2;
  const h = canvas(n, n, (g) => {
    g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, n, n);
    g.translate(c, c);
    const ring = (r, w, v) => { g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
    g.filter = 'blur(1.6px)';
    ring(244, 18, 235);
    for (let i = 0; i < 72; i++) { g.save(); g.rotate((i / 72) * Math.PI * 2); g.fillStyle = '#bdbdbd'; g.beginPath(); g.arc(0, -224, 4.5, 0, 7); g.fill(); g.restore(); }
    // 礼帽
    g.fillStyle = '#c8c8c8';
    g.beginPath(); g.moveTo(-70, 40); g.quadraticCurveTo(-58, -20, -78, -96); g.quadraticCurveTo(0, -112, 78, -96); g.quadraticCurveTo(58, -20, 70, 40); g.closePath(); g.fill();
    g.fillStyle = '#e8e8e8'; g.beginPath(); g.ellipse(0, 46, 122, 22, 0, 0, 7); g.fill();
    g.fillStyle = '#8c8c8c'; g.beginPath(); g.ellipse(0, 40, 72, 12, 0, 0, 7); g.fill();
    g.fillStyle = '#7a7a7a'; g.fillRect(-68, 4, 136, 20);
    // 交叉的魔术棒
    g.save(); g.translate(0, 98); g.rotate(-0.22); g.fillStyle = '#d6d6d6'; g.fillRect(-105, -8, 210, 16); g.fillStyle = '#f5f5f5'; g.fillRect(-105, -8, 30, 16); g.fillRect(75, -8, 30, 16); g.restore();
    const star = (x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fillStyle = '#eee'; g.fill(); };
    star(-128, -52, 18); star(128, -52, 18); star(0, -148, 20);
    g.fillStyle = '#f0f0f0'; g.font = '700 34px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [...'BEHIND · THE · MAGIC'].forEach((ch, i, a) => { g.save(); g.rotate(Math.PI + ((a.length - 1) / 2 - i) * 0.128); g.translate(0, -192); g.rotate(Math.PI); g.fillText(ch, 0, 0); g.restore(); });
  });
  return tex(heightToNormal(h, 4), { wrap: false });
});
const reeds = () => once('reeds', () => tex(heightToNormal(canvas(16, 4, (g) => { for (let x = 0; x < 16; x++) { const v = 128 + 120 * Math.sin((x / 16) * Math.PI * 2) | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, 4); } }), 2), { repeat: [110, 1] }));
/** 圆柱轴为 y，与旧版一致 */
export function makeCoin(r = 0.22, h = 0.035, color = 0xe9b34a) {
  const g = new THREE.Group();
  const face = M.gold({ color, normalMap: coinRelief(), normalScale: v2(1.1, 1.1), roughness: 0.27 });
  const edge = M.gold({ color, normalMap: reeds(), roughness: 0.32 });
  g.add(mesh(new THREE.LatheGeometry([v2(r * 0.97, -h / 2), v2(r, -h * 0.36), v2(r, h * 0.36), v2(r * 0.97, h / 2)], 128), edge));
  for (const s of [1, -1]) g.add(mesh(new THREE.CircleGeometry(r * 0.972, 96), face, [0, (s * h) / 2, 0], [-s * Math.PI / 2, 0, 0]));
  return g;
}

// ---------- 青花碗 ----------
const qinghua = () => once('qinghua', () => tex(canvas(2048, 1024, (g, W, H) => {
  const B = (a = 1) => `rgba(${22 + rnd(14) | 0},${52 + rnd(18) | 0},${138 + rnd(24) | 0},${a})`;
  g.fillStyle = '#eef2f3'; g.fillRect(0, 0, W, H);
  // 画布上半 = 外壁（碗底到碗口），下半 = 内壁
  const line = (y, w) => { g.strokeStyle = B(0.92); g.lineWidth = w; g.beginPath(); for (let x = 0; x <= W; x += 16) g.lineTo(x, H - y + Math.sin(x * 0.02) * 0.8); g.stroke(); };
  [128, 140, 232, 244, 486, 500].forEach((y, i) => line(y, i % 2 ? 6 : 3));
  // 莲瓣带
  const petals = 28;
  for (let i = 0; i < petals; i++) {
    const x = ((i + 0.5) / petals) * W, w = W / petals / 2 - 3, y0 = H - 146, y1 = H - 226;
    for (const [k, a, lw] of [[1, 0.95, 4], [0.66, 0.5, 3]]) {
      g.strokeStyle = B(a); g.lineWidth = lw; g.beginPath(); g.moveTo(x - w * k, y0); g.quadraticCurveTo(x - w * k * 1.05, y1 + 22, x, y1 + (1 - k) * 40); g.quadraticCurveTo(x + w * k * 1.05, y1 + 22, x + w * k, y0); g.stroke();
    }
    g.fillStyle = B(0.55); g.beginPath(); g.ellipse(x, y0 - 20, w * 0.3, 16, 0, 0, 7); g.fill();
  }
  // 缠枝莲
  const reps = 6, bw = W / reps, mid = H - 366;
  for (let i = 0; i < reps; i++) {
    const cx = (i + 0.5) * bw, up = i % 2 ? 1 : -1;
    g.lineCap = 'round';
    for (const [lw, a] of [[8, 0.85], [3, 0.35]]) { g.strokeStyle = B(a); g.lineWidth = lw; g.beginPath(); g.moveTo(i * bw, mid); g.bezierCurveTo(i * bw + bw * 0.2, mid + up * 130, i * bw + bw * 0.8, mid + up * 130, (i + 1) * bw, mid); g.stroke(); }
    for (let k = 0; k < 9; k++) { // 花
      const a = (k / 9) * Math.PI * 2; g.save(); g.translate(cx, mid - up * 6); g.rotate(a);
      g.fillStyle = B(0.42); g.beginPath(); g.ellipse(0, -42, 15, 30, 0, 0, 7); g.fill(); g.strokeStyle = B(0.95); g.lineWidth = 3; g.stroke(); g.restore();
    }
    g.fillStyle = B(0.95); g.beginPath(); g.arc(cx, mid - up * 6, 17, 0, 7); g.fill(); g.fillStyle = '#e9eef1'; g.beginPath(); g.arc(cx, mid - up * 6, 7, 0, 7); g.fill();
    for (let k = 0; k < 12; k++) { // 叶
      const t = (k + 0.5) / 12; if (Math.abs(t - 0.5) < 0.16) continue;
      const x = (i + t) * bw, y = mid + up * 98 * 4 * t * (1 - t), s = k % 2 ? 1 : -1;
      g.save(); g.translate(x, y); g.rotate(s * 0.9 + (t - 0.5) * 2 * up); g.fillStyle = B(rnd(0.55, 0.9)); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(22, -16, 48, 0); g.quadraticCurveTo(22, 14, 0, 0); g.fill(); g.restore();
    }
    for (const s of [-1, 1]) { g.strokeStyle = B(0.8); g.lineWidth = 4; g.beginPath(); for (let a = 0; a < 9; a += 0.3) g.lineTo(cx + s * bw * 0.36 + Math.cos(a) * (30 - a * 3), mid - up * 62 + Math.sin(a) * (30 - a * 3)); g.stroke(); }
  }
  // 内壁：口沿回纹 + 碗心
  g.strokeStyle = B(0.85); g.lineWidth = 4;
  for (let x = 0; x < W; x += 32) { g.beginPath(); g.moveTo(x + 4, 470); g.lineTo(x + 4, 448); g.lineTo(x + 26, 448); g.lineTo(x + 26, 466); g.lineTo(x + 13, 466); g.lineTo(x + 13, 457); g.stroke(); }
  for (const y of [440, 478, 150]) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
}), { srgb: true }));

/** 碗：原点在碗底（倒扣时朝上的一面），碗身向下展开，高 H、口径 R */
export function makeBowl(H = 0.55, R = 0.72) {
  const g = new THREE.Group();
  const curve = new THREE.SplineCurve([v2(0.3, -0.075), v2(0.42, -0.12), v2(0.56, -0.24), v2(0.655, -0.4), v2(R, -H)]).getPoints(44);
  const outer = [v2(0.0, -0.05), v2(0.24, -0.05), v2(0.25, 0), v2(0.285, 0), v2(0.3, -0.06), ...curve];
  const inner = [...curve].reverse().map((p, i) => v2(Math.max(0, p.x - 0.032 - (i > 38 ? (i - 38) * 0.05 : 0)), p.y - (1 - p.x / R) * 0.05));
  inner.unshift(v2(R - 0.012, -H - 0.012)); inner.push(v2(0, -0.12));
  const pts = [...outer, ...inner];
  const geo = new THREE.LatheGeometry(pts, 128), uv = geo.attributes.uv, no = outer.length, n = pts.length;
  for (let i = 0; i < uv.count; i++) { const k = i % n; uv.setY(i, k < no ? 0.02 + (0.48 * k) / (no - 1) : 0.52 + (0.46 * (k - no)) / (n - no - 1)); }
  const mat = new THREE.MeshPhysicalMaterial({ map: qinghua(), roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide, envMapIntensity: 0.9 });
  g.add(mesh(geo, mat), mesh(new THREE.TorusGeometry(R - 0.008, 0.013, 10, 128), M.gold(), [0, -H - 0.004, 0], [Math.PI / 2, 0, 0]));
  g.userData.mat = mat;
  g.userData.mats = [mat, g.children[1].material];
  return g;
}

/** 绒线球 */
export const makeFeltBall = (r, color = 0xc4101e) => mesh(
  cached('felt', () => sculpt(bump(ball([0, 0, 0], 1), (x, y, z) => 0.05 * fbm(x * 9, y * 9, z * 9, 3)), { min: [-1.15, -1.15, -1.15], max: [1.15, 1.15, 1.15], res: 0.06, ao: 0.08, uv: (x, y, z) => [Math.atan2(x, z) / 3, y] })).clone().scale(r, r, r),
  M.velvet(color, { rx: 3, ry: 3, vertexColors: true, sheen: 1 }));

// ---------- 魔术棒：轴为 y，长 L ----------
export function makeWand(L = 2.6, r = 0.055) {
  const g = new THREE.Group();
  g.add(mesh(cyl(r, r, L * 0.8, 32), M.lacquer(0x0a0a0c)));
  for (const s of [-1, 1]) g.add(mesh(new THREE.CapsuleGeometry(r * 1.04, L * 0.09, 6, 28), M.lacquer(0xf6f3ec), [0, s * L * 0.445, 0]), mesh(cyl(r * 1.1, r * 1.1, L * 0.012, 32), M.gold(), [0, s * L * 0.398, 0]));
  return g;
}

// ---------- 扑克牌 ----------
const PIPS = {
  A: [[0.5, 0.5]], 2: [[0.5, 0.2], [0.5, 0.8]], 3: [[0.5, 0.2], [0.5, 0.5], [0.5, 0.8]],
  4: [[0.3, 0.2], [0.7, 0.2], [0.3, 0.8], [0.7, 0.8]], 7: [[0.3, 0.2], [0.7, 0.2], [0.3, 0.5], [0.7, 0.5], [0.3, 0.8], [0.7, 0.8], [0.5, 0.35]],
  8: [[0.3, 0.2], [0.7, 0.2], [0.3, 0.5], [0.7, 0.5], [0.3, 0.8], [0.7, 0.8], [0.5, 0.35], [0.5, 0.65]],
};
const CW = 512, CH = 716;
const cardTex = (id) => once('card' + id, () => tex(canvas(CW, CH, (g) => {
  g.fillStyle = '#fbf9f4'; g.fillRect(0, 0, CW, CH);
  if (id === 'back') {
    g.fillStyle = '#a3121f'; g.beginPath(); g.roundRect(28, 28, CW - 56, CH - 56, 18); g.fill();
    g.save(); g.clip(); g.strokeStyle = 'rgba(255,240,226,.85)'; g.lineWidth = 2.4;
    for (let i = -CH; i < CW + CH; i += 26) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + CH, CH); g.moveTo(i, CH); g.lineTo(i + CH, 0); g.stroke(); }
    g.fillStyle = 'rgba(255,240,226,.9)';
    for (let y = 0; y < CH; y += 26) for (let x = 0; x < CW; x += 26) { g.beginPath(); g.arc(x + 2, y + 2, 3.2, 0, 7); g.fill(); }
    g.restore();
    g.fillStyle = '#a3121f'; g.beginPath(); g.arc(CW / 2, CH / 2, 104, 0, 7); g.fill();
    g.strokeStyle = '#fbeee0'; g.lineWidth = 5; for (const r of [102, 88, 34]) { g.beginPath(); g.arc(CW / 2, CH / 2, r, 0, 7); g.stroke(); }
    for (let i = 0; i < 16; i++) { g.save(); g.translate(CW / 2, CH / 2); g.rotate((i / 16) * Math.PI * 2); g.fillStyle = '#fbeee0'; g.beginPath(); g.moveTo(0, -82); g.quadraticCurveTo(14, -58, 0, -38); g.quadraticCurveTo(-14, -58, 0, -82); g.fill(); g.restore(); }
    g.lineWidth = 5; g.beginPath(); g.roundRect(40, 40, CW - 80, CH - 80, 12); g.stroke();
    return;
  }
  const suit = id.at(-1), rank = id.slice(0, -1), red = suit === '♥' || suit === '♦';
  g.fillStyle = red ? '#c8102e' : '#16161a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const F = (s, x, y, z, flip) => { g.save(); g.translate(x, y); if (flip) g.rotate(Math.PI); g.font = z; g.fillText(s, 0, 0); g.restore(); };
  const sym = "'Segoe UI Symbol','Noto Sans Symbols2',sans-serif";
  for (const f of [0, 1]) { F(rank, f ? CW - 52 : 52, f ? CH - 66 : 66, '700 78px Georgia, serif', f); F(suit, f ? CW - 52 : 52, f ? CH - 134 : 134, `64px ${sym}`, f); }
  for (const [x, y] of PIPS[rank] ?? PIPS.A) F(suit, x * CW, (0.06 + y * 0.88) * CH, `${rank === 'A' ? 380 : 130}px ${sym}`, y > 0.5);
}), { srgb: true, wrap: false }));
const roundRect = (w, h, r) => {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
};
export const CARD = { w: 0.7, h: 0.98, t: 0.006 };
/** 一张牌：平躺，牌面朝上（+y），牌头朝 -z。翻面用 rz */
export function makeCard(id) {
  const { w, h, t } = CARD, g = new THREE.Group();
  const geo = new THREE.ShapeGeometry(roundRect(w, h, 0.05), 8), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  const mk = (k) => new THREE.MeshPhysicalMaterial({ map: cardTex(k), color: 0xb9b6b0, envMapIntensity: 0.6, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35 });
  g.add(mesh(geo, mk(id), [0, t / 2, 0], [-Math.PI / 2, 0, 0]), mesh(geo, mk('back'), [0, -t / 2, 0], [Math.PI / 2, 0, Math.PI]));
  const e = new THREE.ExtrudeGeometry(roundRect(w, h, 0.05), { depth: t * 0.9, bevelEnabled: false, curveSegments: 8 });
  g.add(mesh(e, new THREE.MeshStandardMaterial({ color: 0xb0aca2, roughness: 0.8 }), [0, -t * 0.45, 0], [-Math.PI / 2, 0, 0]));
  return g;
}
/** 一叠牌背朝上的牌，原点在底面中心 */
export function makeDeck(n = 46) {
  const g = new THREE.Group(), H = n * CARD.t;
  const edge = once('deckEdge', () => tex(canvas(8, 256, (c) => { for (let y = 0; y < 256; y += 4) { const v = rnd(205, 246) | 0; c.fillStyle = `rgb(${v},${v - 4},${v - 14})`; c.fillRect(0, y, 8, 3); c.fillStyle = 'rgb(140,130,118)'; c.fillRect(0, y + 3, 8, 1); } }), { srgb: true, repeat: [1, 1 / H] }));
  const e = new THREE.ExtrudeGeometry(roundRect(CARD.w, CARD.h, 0.05), { depth: H, bevelEnabled: false, curveSegments: 8 });
  g.add(mesh(e, new THREE.MeshStandardMaterial({ map: edge, color: 0xb8b4ac, roughness: 0.8 }), [0, 0, 0], [-Math.PI / 2, 0, 0]));
  const top = makeCard('8♣'); top.rotation.z = Math.PI; top.position.y = H; g.add(top);
  g.userData.H = H + CARD.t / 2;
  return g;
}

// ---------- 箱体饰件 ----------
/** 描金线框：在 xy 平面上，贴在箱面 */
export function goldFrame(w, h, t = 0.025, mat = M.gold()) {
  const g = new THREE.Group();
  g.add(mesh(rbox(w, t, t, t * 0.4, 2), mat, [0, h / 2, 0]), mesh(rbox(w, t, t, t * 0.4, 2), mat, [0, -h / 2, 0]), mesh(rbox(t, h, t, t * 0.4, 2), mat, [w / 2, 0, 0]), mesh(rbox(t, h, t, t * 0.4, 2), mat, [-w / 2, 0, 0]));
  return g;
}
export function goldStar(r, d = 0.02, mat = M.gold()) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 + Math.PI / 2, q = i % 2 ? r * 0.42 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  return mesh(new THREE.ExtrudeGeometry(s, { depth: d * 0.4, bevelSize: r * 0.08, bevelThickness: d * 0.6, bevelSegments: 2 }), mat);
}
/** 万向轮桌腿：从 y = h 垂到地面 */
export function casterLeg(h, mat = M.silver(), r = 0.035) {
  const g = new THREE.Group(), rub = new THREE.MeshStandardMaterial({ color: 0x17171a, roughness: 0.7 });
  g.add(mesh(cyl(r, r, h - 0.14, 20), mat, [0, 0.14 + (h - 0.14) / 2, 0]), mesh(cyl(r * 1.5, r * 1.5, 0.03, 20), mat, [0, h - 0.015, 0]), mesh(cyl(r * 1.3, r * 1.3, 0.03, 20), mat, [0, 0.145, 0]));
  for (const s of [-1, 1]) g.add(mesh(rbox(0.012, 0.11, 0.06, 0.005, 2), mat, [s * 0.034, 0.09, 0.015]));
  g.add(mesh(new THREE.TorusGeometry(0.043, 0.021, 12, 28), rub, [0, 0.064, 0.02], [0, Math.PI / 2, 0]), mesh(cyl(0.03, 0.03, 0.05, 16), mat, [0, 0.064, 0.02], [0, 0, Math.PI / 2]));
  return g;
}
