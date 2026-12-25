// Bukit dan sawah terasering yang melingkari pasar malam, lengkap dengan pepohonannya. Bentuknya dibuat di Blender (blender/latar.blend).
import * as THREE from 'three';
import { leafLook, loadSet, scatter } from './assets.js';
import { lawn } from './ground.js';

const PADDY = ['#8ebc45', '#b9c659', '#6fab42', '#7fb64a'];

export async function createHills() {
  const [land, garden] = await Promise.all([loadSet('latar'), loadSet('taman')]);
  const group = new THREE.Group();
  const field = lawn('vPlace.xz');
  const uniforms = { ...field.uniforms, uPaddy: { value: PADDY.map((hex) => new THREE.Color(hex)) }, uBank: { value: new THREE.Color('#4f9440') }, uWater: { value: new THREE.Color('#a9dbe8') } };
  const look = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.4 });
  look.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 tint, kind;\nvarying vec3 vTone, vPlace;\nvarying float vRice;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTone = tint.rgb * tint.rgb;\nvRice = kind.z / 255.0;\nvPlace = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        ${field.head}
        uniform vec3 uPaddy[4], uBank, uWater;
        varying vec3 vTone, vPlace;
        varying float vRice;
        float luck(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace('#include <map_fragment>', /* glsl */ `
        ${field.color}
        vec3 land = mix(grass, vTone * mix(0.78, 1.15, smoothstep(0.62, 0.8, blot)), smoothstep(48.0, 85.0, length(vPlace.xz)));
        // Sawah: tiap teras mengikuti ketinggian, lalu dibagi menjadi petak
        float rise = vPlace.y / 1.5;
        float terrace = floor(rise);
        float lift = fract(rise);
        float along = atan(vPlace.x, vPlace.z) * length(vPlace.xz) / (11.0 + 8.0 * luck(vec2(terrace, 3.0))) + luck(vec2(terrace, 9.0)) * 7.0;
        float pick = luck(vec2(terrace, floor(along)));
        vec3 rice = pick > 0.84 ? uWater : uPaddy[int(pick * 4.7)];
        float bank = max(smoothstep(0.26, 0.18, lift), smoothstep(0.045, 0.025, min(fract(along), 1.0 - fract(along))) * 0.7);
        rice = mix(rice * (0.88 + 0.2 * lift), uBank, bank);
        diffuseColor.rgb = mix(land, rice, smoothstep(0.42, 0.58, vRice));`);
  };
  let spots;
  for (let i = 1; i <= 8; i++) {
    const item = land.get(`bukit${i}`);
    const hill = new THREE.Mesh(item.geometry, look);
    hill.applyMatrix4(item.matrix);
    group.add(hill);
    spots ??= item.info.pohon;
  }
  const kinds = [garden.get('pohon_jauh1'), garden.get('pohon_jauh2'), land.get('kelapa_bukit')];
  kinds.forEach((item, kind) => {
    const mine = spots.filter((spot) => spot[4] === kind).map(([x, y, z, size], i) => [x, z, -y, i * 2.4, size]);
    group.add(scatter(item, mine, { look: leafLook(), shadow: false, cell: 60, far: 1 }));
  });
  return group;
}
