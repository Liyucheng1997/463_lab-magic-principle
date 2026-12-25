// 材质工厂：每次都返回新实例（魔术卸载时会被释放），贴图是共享的。
import * as THREE from 'three';
import * as T from './textures.js';

const Phys = THREE.MeshPhysicalMaterial, Std = THREE.MeshStandardMaterial;
const v2 = (n) => new THREE.Vector2(n, n);
const rep = (t, x, y = x) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };

export const gold = (o) => new Std({ color: 0xf0b64c, metalness: 1, roughness: 0.24, ...o });
export const brass = (o) => new Std({ color: 0xc8963e, metalness: 1, roughness: 0.38, ...o });
export const silver = (o) => new Std({ color: 0xe6e8ec, metalness: 1, roughness: 0.2, ...o });
export const chrome = (o) => new Std({ color: 0xf2f4f7, metalness: 1, roughness: 0.06, ...o });
export const steel = (o) => new Std({ color: 0xcfd4da, metalness: 1, roughness: 0.55, roughnessMap: T.brushed(), ...o });
export const iron = (o) => new Std({ color: 0x3a3d42, metalness: 0.9, roughness: 0.5, ...o });

export const velvet = (color, { rx = 30, ry = 30, sheen = 1, ...o } = {}) => new Phys({
  color, roughness: 0.92, sheen, sheenRoughness: 0.38,
  sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.28),
  normalMap: rep(T.velvetNormal(), rx, ry), normalScale: v2(0.35), envMapIntensity: 0.6, ...o,
});
export const wool = (color = 0x15161b, { rx = 14, ry = 14, ...o } = {}) => new Phys({
  color, roughness: 0.82, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x6d7488),
  normalMap: rep(T.twillNormal(), rx, ry), normalScale: v2(0.35), ...o,
});
export const satin = (color, o) => new Phys({ color, roughness: 0.34, sheen: 0.8, sheenRoughness: 0.3, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.4), ...o });
export const cotton = (color = 0xf4f2ee, { rx = 20, ry = 20, ...o } = {}) => new Phys({
  color, roughness: 0.85, sheen: 0.35, sheenRoughness: 0.6, normalMap: rep(T.twillNormal(), rx, ry), normalScale: v2(0.18), ...o,
});
export const lacquer = (color, o) => new Phys({ color, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.08, ...o });
export const skin = (o = {}) => new Phys({
  color: 0xffffff, vertexColors: true, roughness: 0.52, sheen: 0.45, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xff8d6a),
  specularIntensity: 0.55, normalMap: rep(T.skinNormal(), o.rep ?? 3), normalScale: v2(0.45), ...(({ rep: _, ...r }) => r)(o),
});
export const sequins = (color, { rx = 5, ry = 5, ...o } = {}) => new Phys({
  color, metalness: 0.75, roughness: 0.28, normalMap: rep(T.sequin(), rx, ry), normalScale: v2(1), ...o,
});
export const woodMat = ({ key = 'walnut', base = [92, 54, 30], planks = 1, rx = 1, ry = 1, coat = 0.5, gap = false, ...o } = {}) => {
  const t = T.wood(key, { planks, base, gap });
  return new Phys({ map: rep(t.map, rx, ry), normalMap: rep(t.normalMap, rx, ry), normalScale: v2(0.6), roughness: 0.5, clearcoat: coat, clearcoatRoughness: 0.25, ...o });
};
export const rope = (color = 0xf1ece0, o) => new Phys({ color, roughness: 0.9, sheen: 0.4, normalMap: rep(T.braidNormal(), 1, 1), normalScale: v2(1.1), ...o });
export { rep };
