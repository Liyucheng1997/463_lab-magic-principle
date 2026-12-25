// 程序化贴图：全部用 canvas 现画，不依赖外部图片。
import * as THREE from 'three';

let seed = 7;
export const rnd = (a = 1, b) => {
  seed = (seed * 16807) % 2147483647;
  const v = seed / 2147483647;
  return b === undefined ? v * a : a + v * (b - a);
};
const memo = new Map();
export const once = (key, make) => (memo.has(key) ? memo.get(key) : (memo.set(key, make()), memo.get(key)));

export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d', { willReadFrequently: true }), w, h);
  return c;
}
export function tex(c, { srgb = false, repeat, wrap = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
}
/** 灰度高度图转法线贴图（四方连续） */
export function heightToNormal(c, strength = 2) {
  const { width: w, height: h } = c;
  const s = c.getContext('2d').getImageData(0, 0, w, h).data;
  return canvas(w, h, (g) => {
    const im = g.createImageData(w, h), d = im.data;
    const H = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (H(x - 1, y) - H(x + 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const l = 1 / Math.hypot(dx, dy, 1), o = (y * w + x) * 4;
      d[o] = (dx * l * 0.5 + 0.5) * 255; d[o + 1] = (dy * l * 0.5 + 0.5) * 255; d[o + 2] = (l * 0.5 + 0.5) * 255; d[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  });
}
const gray = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;

/** 细颗粒噪声：绒面、皮肤毛孔、纸面 */
const grainCanvas = (n = 256, cell = 1, lo = 90, hi = 170) => canvas(n, n, (g) => {
  for (let y = 0; y < n; y += cell) for (let x = 0; x < n; x += cell) {
    g.fillStyle = gray(rnd(lo, hi));
    g.fillRect(x, y, cell, cell);
  }
});
export const grainNormal = () => once('grainN', () => tex(heightToNormal(grainCanvas(256, 1), 1.2)));
export const velvetNormal = () => once('velvetN', () => tex(heightToNormal(grainCanvas(256, 2), 1.6)));

/** 皮肤：交错的细纹 + 毛孔 */
export const skinNormal = () => once('skinN', () => tex(heightToNormal(canvas(512, 512, (g, w) => {
  g.fillStyle = gray(150); g.fillRect(0, 0, w, w);
  g.lineWidth = 1;
  for (let i = 0; i < 2600; i++) {
    const x = rnd(w), y = rnd(w), a = (i % 2 ? 0.7 : -0.7) + rnd(-0.35, 0.35), l = rnd(8, 26);
    g.strokeStyle = `rgba(60,60,60,${rnd(0.08, 0.3)})`;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = `rgba(40,40,40,${rnd(0.1, 0.4)})`;
    g.beginPath(); g.arc(rnd(w), rnd(w), rnd(0.6, 1.5), 0, 7); g.fill();
  }
}), 1.1)));

/** 斜纹呢料 */
export const twillNormal = () => once('twillN', () => tex(heightToNormal(canvas(128, 128, (g, w) => {
  g.fillStyle = gray(120); g.fillRect(0, 0, w, w);
  for (let y = 0; y < w; y += 4) for (let x = 0; x < w; x += 8) {
    const o = ((y / 4) * 2) % 8;
    g.fillStyle = gray(rnd(165, 215));
    g.fillRect((x + o) % w, y, 5, 3);
  }
}), 1.4)));

/** 棉绳 / 编织金线：斜向纱股 */
export const braidNormal = () => once('braidN', () => tex(heightToNormal(canvas(128, 128, (g, w) => {
  g.fillStyle = gray(30); g.fillRect(0, 0, w, w);
  g.lineCap = 'round';
  for (let i = -2; i < 6; i++) {
    for (const [lw, v] of [[24, 90], [18, 150], [10, 205], [4, 240]]) {
      g.strokeStyle = gray(v); g.lineWidth = lw;
      g.beginPath(); g.moveTo(i * 32 - 16, w + 16); g.lineTo(i * 32 + 48 + 16, -16); g.stroke();
    }
  }
}), 2.4)));

/** 拉丝金属的各向粗糙度 */
export const brushed = () => once('brushed', () => tex(canvas(512, 256, (g, w, h) => {
  g.fillStyle = gray(150); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) {
    g.strokeStyle = `rgba(${rnd() > 0.5 ? '230,230,230' : '70,70,70'},${rnd(0.04, 0.22)})`;
    const y = rnd(h), x = rnd(-w, w);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(80, 700), y); g.stroke();
  }
})));

// ---------- 舞台木地板 ----------
export const wood = (key = 'floor', { planks = 8, base = [96, 58, 34], vary = 16, n = 1024, gap = true } = {}) => once('wood' + key, () => {
  const H = canvas(n, n, (g) => { g.fillStyle = gray(170); g.fillRect(0, 0, n, n); });
  const h = H.getContext('2d');
  const map = canvas(n, n, (g) => {
    const pw = n / planks;
    for (let p = 0; p < planks; p++) {
      const cuts = [0, rnd(0.25, 0.75) * n, n];
      for (let s = 0; s < 2; s++) {
        const y0 = cuts[s], y1 = cuts[s + 1], v = rnd(-vary, vary);
        g.save(); g.beginPath(); g.rect(p * pw, y0, pw, y1 - y0); g.clip();
        g.fillStyle = `rgb(${base.map((c) => (c + v) | 0)})`;
        g.fillRect(p * pw, y0, pw, y1 - y0);
        const cx = rnd(0.2, 0.8) * pw, ph = rnd(9), am = rnd(3, 12);
        for (let i = 0; i < 70; i++) {
          const x = p * pw + rnd(pw), dark = rnd() > 0.35;
          g.strokeStyle = dark ? `rgba(30,14,6,${rnd(0.05, 0.28)})` : `rgba(214,160,110,${rnd(0.03, 0.12)})`;
          g.lineWidth = rnd(0.5, 2.4);
          g.beginPath();
          for (let y = y0 - 10; y <= y1 + 12; y += 12) {
            const pull = Math.exp(-(((x - p * pw - cx) / pw) ** 2) * 14);
            g.lineTo(x + Math.sin(y / 90 + ph) * am * (0.3 + pull), y);
          }
          g.stroke();
          if (dark && i % 2) { h.strokeStyle = 'rgba(90,90,90,.25)'; h.lineWidth = g.lineWidth; h.beginPath(); h.moveTo(x, y0); h.lineTo(x, y1); h.stroke(); }
        }
        g.restore();
        if (gap) {
          g.fillStyle = 'rgba(8,4,2,.85)'; h.fillStyle = gray(20);
          g.fillRect(p * pw, y0, 2.5, y1 - y0); h.fillRect(p * pw, y0, 3, y1 - y0);
          g.fillRect(p * pw, y0, pw, 2.5); h.fillRect(p * pw, y0, pw, 3);
        }
      }
    }
  });
  return { map: tex(map, { srgb: true }), normalMap: tex(heightToNormal(H, 1.6)) };
});

/** 径向光斑 */
export const glow = () => once('glow', () => tex(canvas(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
}), { srgb: true, wrap: false }));

/** 亮片布：密排圆片，随机倾斜 */
export const sequin = () => once('sequin', () => {
  const n = 512, s = 16;
  const N = canvas(n, n, (g) => {
    g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, n, n);
    for (let j = 0; j < n / s; j++) for (let i = 0; i < n / s; i++) {
      const x = i * s + (j % 2 ? s / 2 : 0), y = j * s, a = rnd(6.28), t = rnd(0.05, 0.42);
      g.fillStyle = `rgb(${128 + Math.cos(a) * t * 127},${128 + Math.sin(a) * t * 127},${215})`;
      for (const ox of [0, -n]) { g.beginPath(); g.arc(x + 8 + ox, y + 8, 7.6, 0, 7); g.fill(); }
    }
  });
  return tex(N);
});
