// Tanah pasar malam: jalan bata, batu tepinya, dan hamparan rumput.
// Bata dibuat di Blender (alat/blender/bata.py) lalu dipanggang menjadi ubin; warna tiap bata ditentukan di sini.
import * as THREE from 'three';
import { loadSet, picture, scatter, surface } from './assets.js';
import { clamp, lerp, makeCanvas } from './kit.js';

const SPAN = 96; // meter yang tercakup peta jalan
const CELLS = 320;
const BLOCK = 8; // petak 8 x 8 sel diukur sekaligus kalau seluruhnya jauh dari tepi jalan
const REACH = 2; // jarak ke tepi jalan yang disimpan di peta, dalam meter
const BRICKS = ['#c4694a', '#d2795a', '#dc9064', '#cb7354', '#e6ab7c', '#d98a62'];
const STONE = 0.6; // jarak antarbatu tepi

// Jarak ke tepi jalan: negatif di atas jalan, positif di rumput. Pertemuan jalan dibuat membulat
function measure(paths) {
  const lanes = paths.map(({ points, width, close }) => {
    const ends = close ? [...points, points[0]] : points;
    const parts = ends.slice(1).map(([bx, bz], i) => {
      const [ax, az] = ends[i];
      return [ax, az, bx - ax, bz - az, 1 / ((bx - ax) ** 2 + (bz - az) ** 2)];
    });
    return (x, z) => {
      let best = Infinity;
      let inside = false;
      for (const [ax, az, dx, dz, k] of parts) {
        const t = clamp(((x - ax) * dx + (z - az) * dz) * k);
        best = Math.min(best, (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2);
        if (close && az > z !== az + dz > z && x < ax + (dx * (z - az)) / dz) inside = !inside;
      }
      return (inside ? -1 : 1) * Math.sqrt(best) - width / 2;
    };
  });
  return (x, z) =>
    lanes.reduce((sum, lane) => {
      const next = lane(x, z);
      const blend = Math.max(1 - Math.abs(sum - next) / 1.6, 0);
      return Math.min(sum, next) - blend * blend * 0.4;
    }, 99);
}

// Menelusuri tepi jalan lalu membaginya rata: [x, z, arah keluar x, arah keluar z]
function trace(gap, grid) {
  const FINE = 0.15;
  const slope = (x, z) => {
    const [gx, gz] = [gap(x + 0.05, z) - gap(x - 0.05, z), gap(x, z + 0.05) - gap(x, z - 0.05)];
    const size = Math.hypot(gx, gz) || 1;
    return [gx / size, gz / size];
  };
  const settle = (x, z) => {
    for (let k = 0; k < 2; k++) {
      const [gx, gz] = slope(x, z);
      const d = gap(x, z);
      [x, z] = [x - gx * d, z - gz * d];
    }
    return [x, z];
  };
  const inside = ([x, z]) => Math.abs(x) < 38 && z > -26 && z < 42;
  const walk = (start, way) => {
    const line = [];
    for (let p = start; line.length < 3000; line.push(p)) {
      const [gx, gz] = slope(...p);
      p = settle(p[0] - gz * FINE * way, p[1] + gx * FINE * way);
      if (!inside(p)) return [line, false];
      if (line.length > 4 && Math.hypot(p[0] - start[0], p[1] - start[1]) < FINE * 0.8) return [line, true];
    }
    return [line, false];
  };
  const seen = new Set();
  const key = (x, z, i = 0, j = 0) => `${Math.floor(x) + i},${Math.floor(z) + j}`;
  const border = [];
  const step = SPAN / CELLS;
  for (let j = 0; j < CELLS; j++) for (let i = 1; i < CELLS; i++) {
    if (grid[j * CELLS + i - 1] > 0 === grid[j * CELLS + i] > 0) continue;
    const p = settle(i * step - SPAN / 2, (j + 0.5) * step - SPAN / 2);
    if (!inside(p) || seen.has(key(...p))) continue;
    const [ahead, closed] = walk(p, 1);
    const line = closed ? [p, ...ahead, p] : [...walk(p, -1)[0].reverse(), p, ...ahead];
    for (const [x, z] of line) for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) seen.add(key(x, z, a, b));
    if (line.length < 8) continue;
    const count = Math.round((line.length * FINE) / STONE);
    const loop = [];
    for (let k = 0; k < count; k++) {
      const at = ((k + 0.5) / count) * (line.length - 1);
      const [a, b] = [line[Math.floor(at)], line[Math.ceil(at)]];
      const spot = [lerp(a[0], b[0], at % 1), lerp(a[1], b[1], at % 1)];
      loop.push([...spot, ...slope(...spot)]);
    }
    border.push(loop);
  }
  return border;
}

// Warna rumput di sebuah tempat; dipakai juga oleh bukit di sekelilingnya supaya tidak ada batas yang terlihat
export function lawn(at) {
  const [grass, patch] = [surface('rumput'), surface('plester')];
  return {
    uniforms: { uTiles: grass.color, uGrassA: { value: new THREE.Color('#3f8a30') }, uGrassB: { value: new THREE.Color('#6fb040') } },
    head: 'precision highp sampler2DArray;\nuniform sampler2DArray uTiles;\nuniform vec3 uGrassA, uGrassB;',
    color: /* glsl */ `
        float blot = texture(uTiles, vec3(${at} * 0.031, ${patch.layer}.0)).g * 0.6 + texture(uTiles, vec3(${at}.yx * 0.011, ${patch.layer}.0)).g * 0.4;
        vec3 blade = texture(uTiles, vec3(${at} * vec2(0.62, -0.62), ${grass.layer}.0)).rgb;
        vec3 grass = mix(uGrassA, uGrassB, smoothstep(0.62, 0.8, blot)) * blade * blade * 1.95;`,
  };
}

export async function createGround({ paths, pools }) {
  const [set, image] = await Promise.all([loadSet('taman'), picture('bata')]);
  const bricks = new THREE.Texture(image);
  bricks.needsUpdate = true;
  bricks.wrapS = bricks.wrapT = THREE.RepeatWrapping;
  bricks.anisotropy = 12;
  const gap = measure(paths);

  const step = SPAN / CELLS;
  const meters = (cell) => (cell + 0.5) * step - SPAN / 2;
  const grid = new Float32Array(CELLS * CELLS);
  for (let j = 0; j < CELLS; j += BLOCK) for (let i = 0; i < CELLS; i += BLOCK) {
    const middle = gap(meters(i + BLOCK / 2 - 0.5), meters(j + BLOCK / 2 - 0.5));
    const far = Math.abs(middle) > REACH + BLOCK * step * 0.75;
    for (let v = j; v < j + BLOCK; v++) for (let u = i; u < i + BLOCK; u++) grid[v * CELLS + u] = far ? middle : gap(meters(u), meters(v));
  }
  const map = new THREE.DataTexture(Uint8Array.from(grid, (d) => 255 * clamp(0.5 + d / (2 * REACH))), CELLS, CELLS, THREE.RedFormat);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;

  const px = (v, size) => ((v + SPAN / 2) / SPAN) * size;
  const glow = makeCanvas(512, 512, (pen) => {
    pen.fillStyle = '#000';
    pen.fillRect(0, 0, 512, 512);
    pen.globalCompositeOperation = 'lighter';
    for (const [x, z, r, strength = 0.6] of pools) {
      const [cx, cy, cr] = [px(x, 512), px(z, 512), (r * 512) / SPAN];
      const fade = pen.createRadialGradient(cx, cy, 0, cx, cy, cr);
      fade.addColorStop(0, `rgb(255 196 120 / ${strength})`);
      fade.addColorStop(0.45, `rgb(255 170 90 / ${strength * 0.38})`);
      fade.addColorStop(1, 'rgb(255 150 70 / 0)');
      pen.fillStyle = fade;
      pen.fillRect(cx - cr, cy - cr, cr * 2, cr * 2);
    }
  });
  glow.flipY = false;

  const field = lawn('vSpot');
  const blades = surface('rumput');
  const uniforms = {
    ...field.uniforms,
    uMap: { value: map },
    uBricks: { value: bricks },
    uGlow: { value: glow },
    uGlowPower: { value: 0.1 },
    uRelief: blades.relief,
    uBrick: { value: BRICKS.map((hex) => new THREE.Color(hex)) },
    uSand: { value: new THREE.Color('#c79a68') },
  };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.5 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        ${field.head}
        varying vec2 vSpot;
        uniform sampler2D uMap, uBricks, uGlow;
        uniform sampler2DArray uRelief;
        uniform vec3 uBrick[6], uSand;
        uniform float uGlowPower;
        float road, mortar;
        vec2 bump, chart;`)
      .replace('#include <map_fragment>', /* glsl */ `
        chart = vSpot / ${SPAN.toFixed(1)} + 0.5;
        float away = max(abs(vSpot.x), abs(vSpot.y)) > ${(SPAN / 2 - 0.5).toFixed(1)} ? ${REACH.toFixed(1)} : (texture2D(uMap, chart).r - 0.5) * ${(REACH * 2).toFixed(1)};
        road = smoothstep(0.03, -0.03, away);

        // Bata: tiap bata punya warna dan gelap-terang sendiri
        vec3 tile = texture2D(uBricks, vec2(vSpot.x, -vSpot.y) * 0.5).rgb;
        float row = floor(-vSpot.y * 4.0);
        vec2 id = vec2(floor(vSpot.x * 2.0 + 0.5 - 0.5 * mod(row, 2.0)), row);
        float luck = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
        mortar = 1.0 - smoothstep(0.42, 0.62, tile.b);
        vec3 clay = uBrick[int(luck * 5.999)] * (0.86 + 0.28 * fract(luck * 71.3)) * mix(0.8, 1.08, smoothstep(0.6, 1.0, tile.b));
        vec3 paving = mix(clay, uSand * tile.b * 1.9, mortar);

        // Rumput: hamparan rapi dengan bercak muda dan tua yang lebar
${field.color}
        grass *= mix(0.62, 1.0, smoothstep(0.05, 0.5, away));
        paving *= mix(0.72, 1.0, smoothstep(-0.12, -0.42, away));

        diffuseColor.rgb = mix(grass, paving, road);
        bump = mix((texture(uRelief, vec3(vSpot * vec2(0.62, -0.62), ${blades.layer}.0)).xy * 2.0 - 1.0) * 0.8, (tile.xy * 2.0 - 1.0) * 1.15, road);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.95, mix(0.72, 0.95, mortar), road);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        vec3 east = (viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz;
        vec3 north = (viewMatrix * vec4(0.0, 0.0, -1.0, 0.0)).xyz;
        normal = normalize(normal + east * bump.x + north * bump.y);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += texture2D(uGlow, chart).rgb * diffuseColor.rgb * uGlowPower;');
  };
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(112, 112).rotateX(-Math.PI / 2), material);
  plane.receiveShadow = true;

  const border = trace(gap, grid);
  const stones = border.flat().map(([x, z, nx, nz], i) => [x + nx * 0.1, ((i * 0.618) % 1) * 0.02 - 0.02, z + nz * 0.1, Math.atan2(nx, nz) + (((i * 0.37) % 1) - 0.5) * 0.05]);
  const group = new THREE.Group();
  group.add(plane, scatter(set.get('tepi'), stones, { hues: stones.map((_, i) => ['#ffffff', '#f4ead8', '#fff6e4', '#ece2d2'][(i * 7) % 4]) }));

  return { group, gap, border, update: (night) => (uniforms.uGlowPower.value = lerp(0.15, 2.3, night)) };
}
