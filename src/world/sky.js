// Langit sore yang cerah, lalu senja, lalu malam biru. Cahaya matahari dan pantulan lingkungannya juga diatur di sini.
import * as THREE from 'three';
import { loadSet, setLook } from './assets.js';
import { clamp, lerp } from './kit.js';

const KEYS = [
  // sore cerah, senja, malam biru
  { top: '#2b7fd4', mid: '#7cc3f2', low: '#e2f2f8', sunlit: '#ffffff', shade: '#a9c8ee', hill: '#ffffff', haze: '#d3e9f3', fog: '#cfe6ee', key: '#ffeccb', sky: '#d4e9ff', earth: '#d8b587', rim: '#fff1d6' },
  { top: '#2c62b8', mid: '#f7a9b4', low: '#ffc672', sunlit: '#ffe2bd', shade: '#d58fb0', hill: '#ffc0a8', haze: '#ffc79a', fog: '#f0bf9d', key: '#ffc48a', sky: '#ffd9d2', earth: '#c4906a', rim: '#ffd0a0' },
  { top: '#122c80', mid: '#3a5cc0', low: '#8f82c9', sunlit: '#a3aef0', shade: '#4459b4', hill: '#6f86cf', haze: '#6472b8', fog: '#44559a', key: '#b4c5fa', sky: '#93a9ee', earth: '#8a6a72', rim: '#9db2ff' },
].map((key) => Object.fromEntries(Object.entries(key).map(([name, hex]) => [name, new THREE.Color(hex)])));
const LEVELS = { key: [3.3, 2.7, 1.05], fill: [1.05, 1.0, 0.92], shine: [0.7, 0.62, 0.42] };
const SUN = new THREE.Vector3(-24, 30, 24);

const at = (night) => {
  const t = clamp(night) * 2;
  const i = Math.min(1, Math.floor(t));
  return [i, t - i];
};
const blend = (target, name, [i, t]) => target.copy(KEYS[i][name]).lerp(KEYS[i + 1][name], t);
const level = (name, [i, t]) => lerp(LEVELS[name][i], LEVELS[name][i + 1], t);

// [bentuk, arah (derajat, 0 = lurus ke dalam pasar malam), tinggi (derajat), ukuran]
const CLOUDS = [
  [0, -30, 17.5, 1.1], [1, -20.5, 10.5, 0.7], [2, 29.5, 18.5, 1.15], [1, 20, 11, 0.65], [0, 41, 9.5, 0.9], [2, -42, 8, 1], [1, -7, 24, 0.8], [0, 9, 21.5, 0.7], [1, 55, 21, 1], [2, 70, 11, 1.1],
  [0, 88, 19, 1.1], [1, 104, 9, 0.8], [2, 122, 17, 1.2], [0, 141, 10, 0.9], [1, 158, 20, 1], [2, 177, 11, 1.1], [0, 196, 18, 1.1], [1, 213, 9, 0.8], [2, 231, 16, 1.1], [0, 250, 9, 0.9], [1, 262, 21, 1], [2, 277, 12, 1], [0, 293, 20, 1.1], [1, 306, 10, 0.8],
];
// [arah, jarak, ukuran]
const MOUNTAINS = [[29, 205, 1.12], [-30, 225, 0.86], [-97, 215, 1], [-125, 250, 0.7], [168, 215, 1.05], [-158, 245, 0.75], [92, 230, 0.8]];

export async function createSky(scene, renderer) {
  const set = await loadSet('latar');
  const names = { uTop: 'top', uMid: 'mid', uLow: 'low', uSunlit: 'sunlit', uShade: 'shade', uHill: 'hill', uHaze: 'haze' };
  const uniforms = { uNight: { value: 0 }, uTime: { value: 0 }, uSun: { value: SUN.clone().normalize() } };
  for (const name of Object.keys(names)) uniforms[name] = { value: new THREE.Color() };

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(330, 48, 32),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        uniform vec3 uTop, uMid, uLow, uHaze;
        uniform float uNight, uTime;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          vec3 dir = normalize(vDir);
          float h = max(dir.y, 0.0);
          float az = atan(dir.x, -dir.z) / 6.2831853 + 0.5;
          float el = asin(clamp(dir.y, -1.0, 1.0));
          vec3 color = mix(uLow, uMid, smoothstep(0.0, 0.22, h));
          color = mix(color, uTop, smoothstep(0.12, 0.72, h));

          vec2 sp = vec2(az * 360.0, el * 74.0);
          vec2 cell = floor(sp);
          float r = hash(cell);
          float star = smoothstep(0.12, 0.0, length(fract(sp) - vec2(hash(cell + 3.1), hash(cell + 7.7)) * 0.7 - 0.15)) * step(0.9, r);
          color += vec3(1.0, 0.96, 0.88) * star * (0.65 + 0.35 * sin(uTime * 1.7 + r * 90.0)) * smoothstep(0.55, 0.95, uNight) * smoothstep(0.1, 0.35, h);

          gl_FragColor = vec4(mix(color, uHaze, 1.0 - smoothstep(-0.03, 0.02, el)), 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  dome.renderOrder = -4;
  const clouds = cumulus(set, uniforms);
  const far = new THREE.Group();
  far.add(dome, clouds, peaks(set, uniforms));
  scene.add(far);
  scene.fog = new THREE.Fog('#d3e6ea', 45, 250);

  // Pantulan lingkungan untuk cat mengilap dan logam
  const studio = new THREE.Scene();
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), gradientMaterial()));
  for (const [x, y, z, w, hue] of [[-5, 5, 5, 3, '#fff3dc'], [6, 4, 3, 2, '#ffe0b0'], [0, 7, -3, 4, '#dcecff']]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(hue).multiplyScalar(6), side: THREE.DoubleSide }));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.03).texture;
  pmrem.dispose();

  const fill = new THREE.HemisphereLight('#d4e9ff', '#d8b587', 1);
  const key = new THREE.DirectionalLight('#ffeccb', 3);
  key.position.copy(SUN);
  key.target.position.set(1, 0, -3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.05;
  Object.assign(key.shadow.camera, { left: -32, right: 32, top: 30, bottom: -30, near: 5, far: 95 });
  scene.add(fill, key, key.target);

  const rim = new THREE.Color();
  return {
    update(night, time, flash) {
      const when = at(night);
      setLook({ time, rim: blend(rim, 'rim', when) });
      for (const [uniform, name] of Object.entries(names)) blend(uniforms[uniform].value, name, when);
      blend(scene.fog.color, 'fog', when);
      blend(key.color, 'key', when);
      blend(fill.color, 'sky', when);
      blend(fill.groundColor, 'earth', when);
      uniforms.uNight.value = night;
      uniforms.uTime.value = time;
      clouds.rotation.y = -time * 0.0022;
      key.intensity = level('key', when);
      fill.intensity = level('fill', when) + flash * 1.6;
      scene.environmentIntensity = level('shine', when);
    },
    follow(position) {
      far.position.set(position.x, 0, position.z);
    },
  };
}

// Awan dan gunung diwarnai langsung tanpa lampu, supaya bersih dan ikut berubah dari sore ke malam
const paint = (uniforms, color) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec4 tint, kind;
      varying vec3 vFacing, vTone;
      varying float vShade, vHigh;
      void main() {
        vFacing = normalize(mat3(modelMatrix) * normal);
        vTone = tint.rgb * tint.rgb;
        vShade = kind.w / 255.0;
        vec4 spot = modelMatrix * vec4(position, 1.0);
        vHigh = spot.y;
        gl_Position = projectionMatrix * viewMatrix * spot;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vFacing, vTone;
      varying float vShade, vHigh;
      uniform vec3 uSunlit, uShade, uHill, uHaze, uSun;
      void main() {
        vec3 n = normalize(vFacing);
        ${color}
        #include <colorspace_fragment>
      }`,
  });

const DEGREE = Math.PI / 180;
// Satu jala per benda supaya yang di luar pandangan tidak digambar
const place = (item, look, order, [x, y, z], turn, size) => {
  const result = new THREE.Mesh(item.geometry, look);
  const spot = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, turn), new THREE.Vector3(size, size, size));
  result.applyMatrix4(spot.multiply(item.matrix));
  result.renderOrder = order;
  return result;
};

function cumulus(set, uniforms) {
  const look = paint(uniforms, /* glsl */ `
    float light = smoothstep(-0.7, 0.35, dot(n, normalize(vec3(uSun.x, uSun.y * 1.7, uSun.z)))) * smoothstep(0.02, 0.62, vShade);
    gl_FragColor = vec4(mix(uShade, uSunlit, light), 1.0);`);
  const group = new THREE.Group();
  CLOUDS.forEach(([shape, way, up, size], i) => {
    const at = new THREE.Vector3().setFromSphericalCoords(260, (90 - up) * DEGREE, (180 - way) * DEGREE);
    group.add(place(set.get(`awan${shape + 1}`), look, -2, at.toArray(), -way * DEGREE + (i % 2 ? Math.PI * 0.94 : 0.1), 4.7 * size));
  });
  return group;
}

function peaks(set, uniforms) {
  const look = paint(uniforms, /* glsl */ `
    float light = 0.6 + 0.62 * smoothstep(-0.4, 0.8, dot(n, uSun));
    vec3 color = vTone * uHill * light * mix(0.7, 1.0, vShade);
    gl_FragColor = vec4(mix(color, uHaze, 0.12 + 0.6 * exp(-max(vHigh, 0.0) * 0.12)), 1.0);`);
  const group = new THREE.Group();
  MOUNTAINS.forEach(([way, away, size], i) => group.add(place(set.get('gunung'), look, -3, [Math.sin(way * DEGREE) * away, -2, -Math.cos(way * DEGREE) * away], i * 1.9, size)));
  return group;
}

function gradientMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 v; void main() {
      float h = normalize(v).y;
      vec3 c = mix(vec3(1.0, 0.86, 0.7), vec3(0.36, 0.56, 0.88), smoothstep(0.0, 0.6, h));
      gl_FragColor = vec4(h < 0.0 ? vec3(0.36, 0.28, 0.18) : c, 1.0);
    }`,
  });
}
