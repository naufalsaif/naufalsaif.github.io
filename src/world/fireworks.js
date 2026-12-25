// Kembang api. Semua geraknya dihitung di kartu grafis, jadi ringan.
import * as THREE from 'three';
import { bulbUniforms } from './kit.js';

const COUNT = 260;
const POOL = 7;
const RISE = 1.15; // detik roket naik
const LIFE = 2.6;
const PALETTES = [['#ffcf6a', '#ff6a3d'], ['#ff7da0', '#ffe0ea'], ['#63e6d4', '#ffffff'], ['#ffe39a', '#ffffff'], ['#7fb4ff', '#ffd27a'], ['#ff5b45', '#ffd27a']];

export function createFireworks(scene, onBurst) {
  const position = new Float32Array(COUNT * 3);
  const seed = new Float32Array(COUNT);
  const dir = new THREE.Vector3();
  for (let i = 0; i < COUNT; i++) {
    // Sebaran merata di permukaan bola
    const y = 1 - (2 * (i + 0.5)) / COUNT;
    const t = i * 2.39996;
    dir.set(Math.cos(t) * Math.sqrt(1 - y * y), y, Math.sin(t) * Math.sqrt(1 - y * y)).toArray(position, i * 3);
    seed[i] = Math.random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));

  const shells = Array.from({ length: POOL }, () => {
    const material = new THREE.ShaderMaterial({
      uniforms: { uScale: bulbUniforms.uScale, uAge: { value: LIFE }, uSize: { value: 9 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uAge, uScale, uSize;
        varying float vAlpha, vMix;
        void main() {
          vec3 p;
          float size = 0.55;
          if (uAge < 0.0) {
            float t = -uAge / ${RISE.toFixed(2)};
            float trail = aSeed * 0.14 * step(aSeed, 0.16) / 0.16;
            float u = min(1.0, t + trail);
            p = vec3(sin(aSeed * 400.0) * trail * 1.5, -20.0 * u * u, 0.0);
            vAlpha = step(aSeed, 0.16) * (1.0 - trail * 6.0) * 0.8;
            vMix = 1.0;
          } else {
            float speed = uSize * (0.82 + 0.3 * aSeed);
            p = position * speed * (1.0 - exp(-uAge * 2.3)) - vec3(0.0, 1.5 * uAge * uAge, 0.0);
            float fade = 1.0 - smoothstep(0.9, ${LIFE.toFixed(2)}, uAge + aSeed * 0.5);
            float sparkle = 0.6 + 0.4 * sin(uAge * 34.0 + aSeed * 90.0);
            vAlpha = fade * mix(1.0, sparkle, smoothstep(0.7, 1.4, uAge));
            vMix = smoothstep(0.0, 0.8, uAge) * step(0.35, aSeed);
            size = 0.9;
          }
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(2.0, size * uScale / -mv.z);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uA, uB;
        varying float vAlpha, vMix;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0 || vAlpha <= 0.0) discard;
          float glow = smoothstep(0.4, 0.1, d) + pow(1.0 - d, 2.0) * 0.5;
          gl_FragColor = vec4(mix(uB, uA, vMix) * glow * vAlpha, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false; // ikut digambar (padam) saat persiapan, supaya ledakan pertama tidak tersendat
    points.renderOrder = 2;
    scene.add(points);
    return points;
  });

  let next = 0;
  let flash = 0;
  return {
    launch(at) {
      const shell = shells[next++ % POOL];
      const [a, b] = PALETTES[Math.floor(Math.random() * PALETTES.length)];
      const u = shell.material.uniforms;
      shell.position.copy(at);
      u.uAge.value = -RISE;
      u.uSize.value = 7.5 + Math.random() * 4.5;
      u.uA.value.set(a);
      u.uB.value.set(b);
      shell.visible = true;
    },
    // Mengembalikan kuatnya kilatan cahaya (0..1) untuk menerangi pasar malam
    update(dt) {
      flash *= Math.exp(-dt * 4);
      for (const shell of shells) {
        if (!shell.visible) continue;
        const age = shell.material.uniforms.uAge;
        const before = age.value;
        age.value += dt;
        if (before < 0 && age.value >= 0) {
          flash = Math.min(1, flash + 0.5);
          onBurst?.(shell.position);
        }
        if (age.value > LIFE) shell.visible = false;
      }
      return flash;
    },
  };
}
