// 白兔：雕刻身体 + 多层薄壳毛发
import * as THREE from 'three';
import { sculpt, cached, cone, ell, ball, union, cut, mirror, smooth, mix } from './core/sculpt.js';
import { mesh } from './props.js';

const earAt = [[0.07, 1.0, 0.16], [0.125, 1.62, 0.06]];
function geo() {
  const ear = mirror(cut(0.02, union(0.03, ell([0.105, 1.34, 0.1], [0.082, 0.34, 0.042], [0.14, 0.25, -0.12]), cone(earAt[0], [0.09, 1.16, 0.13], 0.06, 0.06)), ell([0.118, 1.38, 0.16], [0.048, 0.26, 0.045], [0.14, 0.35, -0.12])));
  const f = union(0.1,
    ell([0, 0.42, -0.14], [0.3, 0.36, 0.4]), ell([0, 0.46, 0.13], [0.22, 0.27, 0.2]),
    mirror(ell([0.22, 0.27, -0.2], [0.15, 0.25, 0.28])), ell([0, 0.88, 0.24], [0.185, 0.18, 0.225]),
    mirror(ell([0.075, 0.82, 0.4], [0.075, 0.066, 0.07])), ball([0, 0.27, -0.58], 0.12), cone([0, 0.6, 0.1], [0, 0.8, 0.2], 0.2, 0.16));
  const paws = mirror(union(0.03, cone([0.11, 0.36, 0.27], [0.105, 0.06, 0.36], 0.078, 0.06), ell([0.105, 0.045, 0.4], [0.062, 0.045, 0.095]), ell([0.23, 0.05, 0.06], [0.075, 0.05, 0.2])));
  const F = union(0.05, union(0.06, f, paws), ear);
  const pink = new THREE.Color(0xeeb0a6), white = new THREE.Color(0xf6f2ec);
  return sculpt(F, { min: [-0.45, -0.02, -0.75], max: [0.45, 1.75, 0.56], res: 0.03, ao: 0.12, color: (x, y, z, nx, ny, nz) => {
    let p = y > 1.02 && nz > 0.45 && Math.abs(Math.abs(x) - 0.118) < 0.046 ? 0.85 : 0;
    p = Math.max(p, smooth(0.045, 0.02, Math.hypot(x, y - 0.855, z - 0.475)));
    return [mix(white.r, pink.r, p), mix(white.g, pink.g, p), mix(white.b, pink.b, p)];
  } });
}

/** 高约 1.7 的兔子，坐姿，脸朝 +z，原点在脚下 */
export function makeRabbit() {
  const g = new THREE.Group(), G = cached('rabbit', geo), LAYERS = 22;
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.95, sheen: 0.6, sheenColor: new THREE.Color(0xffffff), side: THREE.FrontSide });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; varying float vL;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vL = float(gl_InstanceID) / ${LAYERS.toFixed(1)}; vB = position;
        float ear = smoothstep(1.02, 1.12, position.y);
        transformed += (normal + vec3(0., -.55, -.25) * vL * vL) * vL * mix(.062, .018, ear);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vB; varying float vL;
        float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 c = vB * vec3(120., 95., 120.); float n = h3(floor(c)); vec3 q = fract(c) - .5;
        if (vL > 0. && (n < vL * .8 - .05 || dot(q, q) > .62 * (1.12 - vL))) discard;
        diffuseColor.rgb *= mix(.62, 1.06, vL) * (.92 + .08 * n);`);
  };
  mat.customProgramCacheKey = () => 'fur';
  mat.userData.key = 'fur';
  const fur = new THREE.InstancedMesh(G, mat, LAYERS), I = new THREE.Matrix4();
  for (let i = 0; i < LAYERS; i++) fur.setMatrixAt(i, I);
  fur.frustumCulled = false;
  g.add(fur);
  const eye = new THREE.MeshPhysicalMaterial({ color: 0x1a0706, roughness: 0.1, clearcoat: 1 });
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.037, 24, 16), eye, [s * 0.158, 0.93, 0.35]));
  const nose = mesh(new THREE.SphereGeometry(0.026, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0xd98a86, roughness: 0.4, clearcoat: 0.5 }), [0, 0.865, 0.492]); nose.scale.set(1.2, 0.75, 0.7);
  g.add(nose);
  const wh = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const a = -0.25 + i * 0.13;
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(s * 0.1, 0.83, 0.45), new THREE.Vector3(s * 0.26, 0.83 + a * 0.16, 0.47), new THREE.Vector3(s * 0.4, 0.81 + a * 0.36, 0.42)]), wh));
  }
  g.userData.fur = fur;
  return g;
}
