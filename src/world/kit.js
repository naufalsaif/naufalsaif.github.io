// Perkakas bersama semua wahana: bohlam, gambar, cahaya malam, dan hitungan kecil.
import * as THREE from 'three';

export { fitText } from '../ui/fitText.js';

export const TAU = Math.PI * 2;

/* ---------- Bohlam ---------- */

export const bulbUniforms = {
  uTime: { value: 0 },
  uPower: { value: 1 },
  uScale: { value: 1000 },
  uMax: { value: 120 },
};

const bulbMaterial = new THREE.ShaderMaterial({
  uniforms: bulbUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
  vertexShader: /* glsl */ `
    attribute vec3 aColor;
    attribute vec3 aInfo; // ukuran, fase, kecepatan kejar-kejaran
    uniform float uTime, uPower, uScale, uMax;
    varying vec3 vColor;
    varying float vGlow;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      float wave = 0.5 + 0.5 * sin(uTime * aInfo.z - aInfo.y * 6.28318);
      vGlow = uPower * (aInfo.z == 0.0 ? 1.0 : mix(0.28, 1.0, smoothstep(0.15, 0.7, wave)));
      vColor = aColor;
      gl_PointSize = clamp(aInfo.x * uScale / -mv.z, 2.0, uMax);
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vGlow;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      if (d > 1.0) discard;
      float core = smoothstep(0.34, 0.2, d);
      float halo = pow(1.0 - d, 2.6) * 0.55;
      vec3 color = mix(vColor, vec3(1.0, 0.95, 0.82), 0.65) * core * 1.1 + vColor * halo;
      gl_FragColor = vec4(color * vGlow, 1.0);
      #include <colorspace_fragment>
    }`,
});

// list: [{ p: [x, y, z], c: warna, s: ukuran, k: fase, v: kecepatan }]
export function makeBulbs(list) {
  const position = new Float32Array(list.length * 3);
  const color = new Float32Array(list.length * 3);
  const info = new Float32Array(list.length * 3);
  const tint = new THREE.Color();
  list.forEach(({ p, c = '#ffb84d', s = 0.42, k = 0, v = 0 }, i) => {
    position.set(p, i * 3);
    tint.set(c).toArray(color, i * 3);
    info.set([s, k, v], i * 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
  geometry.setAttribute('aInfo', new THREE.BufferAttribute(info, 3));
  const points = new THREE.Points(geometry, bulbMaterial);
  points.frustumCulled = false;
  points.renderOrder = 3;
  return points;
}

/* ---------- Gambar ---------- */

export function makeCanvas(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const files = import.meta.glob('../assets/lukisan/*.webp', { eager: true, query: '?url', import: 'default' });

// Lukisan dari folder assets/lukisan
export async function painting(name) {
  const map = await new THREE.TextureLoader().loadAsync(files[`../assets/lukisan/${name}.webp`]);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// Kain dan papan bertulisan tampak bersinar dari dalam saat malam
export const evening = { value: 0.1 };
export function glowing(material, strength = 1) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uEvening = evening;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uEvening;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uEvening * ${strength.toFixed(2)};`);
  };
  material.customProgramCacheKey = () => `menyala${strength}`;
  return material;
}

/* ---------- Bentuk ---------- */

// Batang dari titik p ke titik q
const [from, to, up] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
export function rod(p, q, radius, end = radius, seg = 8) {
  from.set(...p);
  to.set(...q);
  const g = new THREE.CylinderGeometry(end, radius, from.distanceTo(to), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, to.clone().sub(from).normalize()));
  return g.translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2);
}

/* ---------- Angka ---------- */

export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (from, to, t) => from + (to - from) * t;
export const smooth = (t) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

// Acak yang selalu sama, supaya pemandangannya tetap setiap kali dibuka.
export function seeded(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
