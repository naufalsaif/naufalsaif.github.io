// Aset buatan Blender: memuat GLB dan memberinya bahan bersama.
// Semua benda memakai satu bahan; jenis permukaan (cat, kayu, kain, kulit, ...) disimpan di tiap titik dan
// diterjemahkan lewat bahan.json. Karena itu satu gerobak atau satu orang cukup digambar sekali.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import kinds from '../assets/blender/bahan.json';
import { evening } from './kit.js';

const files = import.meta.glob('../assets/blender/*.{bin,webp}', { eager: true, query: '?url', import: 'default' });
const url = (name) => files[`../assets/blender/${name}`];

// Di layar HP gambar permukaannya setengah ukuran, dan bentuk ringan dipakai sejak lebih dekat; bedanya tidak terlihat
const PHONE = window.innerWidth < 760 || window.innerHeight < 480;
const reach = (meters) => meters * (PHONE ? 0.8 : 1);
export const picture = (name) => new THREE.ImageLoader().loadAsync(url(`${name}${PHONE ? '-kecil' : ''}.webp`));

// Unduhan dimulai begitu skrip ini dibaca, bersamaan dengan disiapkannya WebGL. Yang belum tampak dari gerbang menyusul
const early = {};
const stop = new AbortController();
export const cancelDownloads = () => stop.abort();

const arrived = {}; // bagian yang sudah terunduh dari tiap berkas, 0 sampai 1
let report = () => {};
export function watchDownloads(listen) {
  report = () => {
    const parts = Object.values(arrived);
    listen(parts.reduce((sum, part) => sum + part, 0) / parts.length);
  };
  report();
}

async function download(name) {
  arrived[name] = 0;
  const response = await fetch(url(`${name}.bin`), { signal: stop.signal });
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  const size = Number(response.headers.get('content-length')) || Infinity;
  let bytes = 0;
  const counter = new TransformStream({
    transform(chunk, next) {
      bytes += chunk.byteLength;
      arrived[name] = Math.min(1, bytes / size);
      report();
      next.enqueue(chunk);
    },
  });
  const data = await new Response(response.body.pipeThrough(counter)).arrayBuffer();
  arrived[name] = 1;
  report();
  return data;
}

for (const path of Object.keys(files)) {
  const name = path.match(/([\w-]+)\.bin$/)?.[1];
  if (!name || name.endsWith('-dalam')) continue;
  early[name] = download(name);
  early[name].catch(() => {}); // dilaporkan saat berkasnya dipakai
}
const sheets = Promise.all([picture('ubin-warna'), picture('ubin-arah')]);
sheets.catch(() => {});

/* ---------- Ubin permukaan ---------- */

// Gambar berisi ubin-ubin persegi yang ditumpuk ke bawah
function tiles(image) {
  const side = image.width;
  const layers = image.height / side;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [side, image.height];
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.drawImage(image, 0, 0);
  const map = new THREE.DataArrayTexture(new Uint8Array(pen.getImageData(0, 0, side, side * layers).data.buffer), side, side, layers);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = PHONE ? 2 : 6;
  map.needsUpdate = true;
  return map;
}

/* ---------- Bahan bersama ---------- */

const table = Object.values(kinds.bahan);
const vec4s = (pick) => table.map((kind) => new THREE.Vector4(...pick(kind)));
const shared = {
  uColorTiles: { value: null },
  uReliefTiles: { value: null },
  uKindA: { value: vec4s(({ ubin, kasar, timbul, ragam = 0 }) => [kinds.ubin.indexOf(ubin), kasar, timbul, ragam]) },
  uKindB: { value: vec4s(({ logam = 0, aus = 0, tembus = 0, malam = 0 }) => [logam, aus, tembus, malam]) },
  uMode: { value: table.map(({ pola, nyala }) => (nyala ? 2 : pola ? 1 : 0)) }, // 1: ubin berisi motif, 2: lampu
  uEvening: evening,
  uRim: { value: new THREE.Color('#fff1d6') },
  uWind: { value: 0 },
};
export const setLook = ({ time, rim }) => {
  shared.uWind.value = time;
  shared.uRim.value.copy(rim);
};

const VERTEX_HEAD = /* glsl */ `#include <common>
  attribute vec4 tint; // akar warna linear, keausan tepi
  attribute vec4 kind; // jenis bahan, motif + 16 x zona, angin, celah
  uniform vec4 uKindA[${table.length}], uKindB[${table.length}];
  uniform float uMode[${table.length}];
  uniform vec3 uSecond[16], uZone[8];
  uniform vec2 uGaze;
  uniform float uWind;
  #ifdef HUES
  attribute vec3 hue2, hue3;
  #endif
  flat varying vec4 vKindA, vKindB, vSecond;
  varying vec4 vTint;
  varying vec2 vTile;
  varying float vShade;`;
const VERTEX_BODY = /* glsl */ `#include <begin_vertex>
  int id = int(kind.x + 0.5);
  float zone = floor(kind.y / 16.0 + 0.01);
  vKindA = uKindA[id];
  vKindB = uKindB[id];
  vSecond = vec4(uSecond[int(kind.y - zone * 16.0 + 0.5)], uMode[id]);
  vTint = vec4(tint.rgb * tint.rgb * uZone[int(zone)], tint.a);
  #ifdef USE_INSTANCING_COLOR
  if (int(zone) == 1) vTint.rgb *= instanceColor; // misalnya warna dinding tiap rumah
  #endif
  #ifdef HUES
  if (int(zone) == 2) vTint.rgb *= hue2; // misalnya surai dan pelana tiap kuda
  if (int(zone) == 3) vTint.rgb *= hue3;
  #endif
  vTile = uv * (32767.0 / 1024.0);
  if (id == ${table.indexOf(kinds.bahan.mata)}) vTile += uGaze;
  #ifdef USE_INSTANCING
  if (id == ${table.indexOf(kinds.bahan.daun)}) { // hijau tiap tanaman sedikit berbeda
    float leaf = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
    vTint.rgb *= mix(vec3(0.88, 0.96, 0.94), vec3(1.16, 1.07, 0.9), leaf);
  }
  #endif
  vShade = kind.w / 255.0;
  #ifndef USE_SKINNING
  // Bentuk ringan bertitik jarang: gelap di celah dan aus di tepi akan melebar ke seluruh bidang, jadi keduanya dipudarkan dari jauh
  vec4 center = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  center = instanceMatrix * center;
  #endif
  float away = smoothstep(15.0, 27.0, -(modelViewMatrix * center).z);
  vShade = 1.0 - (1.0 - vShade) * (1.0 - 0.5 * away);
  vTint.a *= 1.0 - away;
  #endif
  #ifndef USE_SKINNING
  if (kind.z > 0.0) {
    mat4 place = modelMatrix;
    #ifdef USE_INSTANCING
    place = modelMatrix * instanceMatrix;
    #endif
    vec3 spot = (place * vec4(transformed, 1.0)).xyz;
    float sway = kind.z / 255.0;
    float beat = uWind * 1.9 + spot.x * 0.55 + spot.z * 0.4;
    vec3 push = vec3(sin(beat - spot.y * 1.1), 0.25 * sin(beat * 1.7 + spot.y * 2.0), 0.7 * sin(beat * 0.83 + 1.7 - spot.y * 0.8)) * 0.16 * sway;
    transformed += push * mat3(place) / dot(place[0].xyz, place[0].xyz);
  }
  #endif`;
const FRAGMENT_HEAD = /* glsl */ `#include <common>
  precision highp sampler2DArray;
  uniform sampler2DArray uColorTiles, uReliefTiles;
  uniform float uEvening;
  uniform vec3 uRim;
  flat varying vec4 vKindA, vKindB, vSecond;
  varying vec4 vTint;
  varying vec2 vTile;
  varying float vShade;
  vec3 tilt(vec3 n, vec2 slope, vec3 p, vec2 at) {
    vec3 px = dFdx(p), py = dFdy(p);
    vec2 sx = dFdx(at), sy = dFdy(at);
    vec3 a = cross(py, n), b = cross(n, px);
    vec3 t = a * sx.x + b * sy.x, s = a * sx.y + b * sy.y;
    float size = max(dot(t, t), dot(s, s));
    return normalize(n + (t * slope.x + s * slope.y) * (size > 0.0 ? inversesqrt(size) : 0.0));
  }`;
const FRAGMENT_COLOR = /* glsl */ `
  vec3 tile = texture(uColorTiles, vec3(vTile, vKindA.x)).rgb;
  vec3 relief = texture(uReliefTiles, vec3(vTile, vKindA.x)).rgb;
  vec3 paint = vTint.rgb;
  if (vSecond.a > 0.5 && vSecond.a < 1.5) paint = mix(paint, vSecond.rgb, tile.r) * mix(0.22, 1.0, tile.g);
  else paint *= tile * tile * 1.85;
  // Cat sedikit menipis di tepi: warna kayu muda, tidak pernah gelap
  paint = mix(paint, vec3(0.8, 0.62, 0.38), vKindB.y * smoothstep(0.56, 0.68, relief.b + (vTint.a - 0.5) * 0.24) * vTint.a);
  paint *= mix(vec3(0.72, 0.6, 0.6), vec3(1.0), smoothstep(0.1, 0.85, vShade));
  diffuseColor.rgb = paint;`;
const FRAGMENT_LIGHT = /* glsl */ `#include <lights_fragment_begin>
  #if NUM_DIR_LIGHTS > 0
  {
    // Cahaya merembes di batas terang dan gelap: kulit, daun, dan kain tipis
    float facing = dot(geometryNormal, directionalLights[0].direction);
    float band = smoothstep(-0.6, 0.05, facing) * (1.0 - smoothstep(0.0, 0.6, facing));
    vec3 seep = material.diffuseColor * mix(vec3(1.0), material.diffuseColor * 1.6, 0.75);
    reflectedLight.directDiffuse += vKindB.z * band * 0.17 * directionalLights[0].color * seep;
  }
  #endif`;
const FRAGMENT_END = /* glsl */ `
  reflectedLight.indirectDiffuse *= vShade;
  reflectedLight.indirectSpecular *= vShade * vShade;
  reflectedLight.directDiffuse *= mix(1.0, vShade, 0.3);
  float edge = pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 3.2) * smoothstep(-0.25, 0.7, dot(geometryNormal, normalize(vec3(0.55, 0.62, -0.35))));
  #ifdef DOUBLE_SIDED
  edge *= 0.3; // daun cukup diberi sedikit cahaya tepi
  #endif
  totalEmissiveRadiance += uRim * edge * vShade * (0.1 + 0.9 * sqrt(max(paint, 0.0)));
  totalEmissiveRadiance += paint * uEvening * vKindB.w;
  if (vSecond.a > 1.5) totalEmissiveRadiance = paint * (1.0 + uEvening);`;

// zones: warna pengganti per zona (baju, kerudung, ...). seconds: warna kedua untuk tiap motif
// hues: zona 2 dan 3 diwarnai per salinan, lihat copies(). leafy: daun satu lapis yang terlihat sama terangnya dari dua sisi
export function material({ zones = [], seconds = [], hues = false, leafy = false, ...options } = {}) {
  const own = {
    uZone: { value: Array.from({ length: 8 }, (_, i) => new THREE.Color(zones[i] ?? '#ffffff')) },
    uSecond: { value: Array.from({ length: 16 }, (_, i) => new THREE.Color(seconds[i] ?? kinds.motif[i] ?? '#ffffff')) },
    uGaze: { value: new THREE.Vector2() },
  };
  const result = new THREE.MeshStandardMaterial(leafy ? { side: THREE.DoubleSide, ...options } : options);
  if (hues) result.defines.HUES = '';
  result.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, own);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', VERTEX_HEAD).replace('#include <begin_vertex>', VERTEX_BODY);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', FRAGMENT_HEAD)
      .replace('#include <map_fragment>', FRAGMENT_COLOR)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vKindA.y + (relief.b - 0.5) * vKindA.w, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vKindB.x;')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>${leafy ? '\nnormal = nonPerturbedNormal = normalize(vNormal);' : ''}`)
      .replace('#include <normal_fragment_maps>', 'normal = tilt(normal, (relief.xy * 2.0 - 1.0) * vKindA.z, -vViewPosition, vTile);')
      .replace('#include <lights_fragment_begin>', FRAGMENT_LIGHT)
      .replace('#include <aomap_fragment>', FRAGMENT_END);
  };
  result.customProgramCacheKey = () => (leafy ? 'daun' : 'blender');
  result.userData.own = own;
  return result;
}

/* ---------- Memuat ---------- */

let common;
const prepare = () =>
  (common ??= (async () => {
    [shared.uColorTiles.value, shared.uReliefTiles.value] = (await sheets).map(tiles);
    return material();
  })());

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

// Berkas .bin adalah GLB yang dimampatkan gzip; hosting biasanya tidak memampatkan GLB sendiri
async function open(name) {
  let data = await (early[name] ?? download(name));
  if (new DataView(data).getUint16(0) === 0x1f8b) {
    if ('DecompressionStream' in window) data = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    else data = (await import('three/addons/libs/fflate.module.js')).gunzipSync(new Uint8Array(data)).buffer;
  }
  return loader.parseAsync(data, '');
}

// Satu benda = satu geometri; tingkat rinciannya (nama~1, nama~2) menjadi rentang indeks
function join(levels) {
  const geometry = levels[0].geometry;
  const { color, _sifat, uv, position, normal, skinIndex, skinWeight } = geometry.attributes;
  const result = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries({ position, normal, uv, tint: color, kind: _sifat, skinIndex, skinWeight })) {
    if (attribute) result.setAttribute(name, attribute);
  }
  const parts = levels.map((level) => level.geometry.index.array);
  const Type = position.count > 65535 ? Uint32Array : Uint16Array;
  const index = new Type(parts.reduce((sum, part) => sum + part.length, 0));
  const ranges = [];
  let at = 0;
  for (const part of parts) {
    index.set(part, at);
    ranges.push([at, part.length]);
    at += part.length;
  }
  result.setIndex(new THREE.BufferAttribute(index, 1));
  result.setDrawRange(...ranges[0]);
  result.boundingSphere = geometry.boundingSphere ?? (geometry.computeBoundingSphere(), geometry.boundingSphere);
  result.boundingBox = geometry.boundingBox;
  return { geometry: result, ranges };
}

// Mengembalikan Map: nama benda -> { geometry, ranges, matrix, info }
const sets = new Map();
export function loadSet(name) {
  if (!sets.has(name)) {
    sets.set(
      name,
      Promise.all([open(name), prepare()]).then(([{ scene }]) => {
        const result = new Map();
        const nodes = [...scene.children];
        for (const node of nodes) {
          if (node.name.includes('~')) continue;
          node.updateMatrix();
          const item = { matrix: node.matrix.clone(), info: node.userData, clear: node.material?.transparent };
          if (node.isMesh) Object.assign(item, join([node, ...nodes.filter((other) => other.name.startsWith(`${node.name}~`))]));
          if (item.geometry) item.geometry.name = node.name;
          result.set(node.name, item);
        }
        return result;
      }),
    );
  }
  return sets.get(name);
}

const glass = new THREE.MeshStandardMaterial({ color: '#e6f5f7', transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide });

// Satu benda siap pasang. far: jarak (meter) mulai memakai bentuk yang lebih ringan
export function mesh(item, { look, far = 26, shadow = true } = {}) {
  const result = new THREE.Mesh(item.geometry, item.clear ? glass : (look ?? sharedLook()));
  result.matrixAutoUpdate = false;
  result.matrix.copy(item.matrix);
  if (item.clear) result.renderOrder = 2;
  result.castShadow = shadow && !item.clear;
  result.receiveShadow = true;
  levels(result, item, far);
  return result;
}

const seen = new THREE.Vector3();
export function levels(target, { geometry, ranges }, far) {
  if (ranges.length < 2) return;
  const use = (level) => geometry.setDrawRange(...ranges[Math.min(level, ranges.length - 1)]);
  target.onBeforeRender = (renderer, scene, camera) => use(seen.setFromMatrixPosition(target.matrixWorld).distanceTo(camera.position) < reach(far) ? 0 : 1);
  target.onBeforeShadow = () => use(ranges.length - 1);
}

// Banyak salinan benda yang sama. spots: [x, y, z, putar, ukuran, condong, miring]. hues: warna tiap salinan untuk zona 1, 2, dan 3.
// far: jarak mulai memakai bentuk ringan; tanpa far, tingkat rinciannya mengikuti userData.level
const spot = new THREE.Object3D();
const hue = new THREE.Color();
export function copies(item, spots, { look, shadow = true, level = 0, far, hues = [] } = {}) {
  const [first, ...others] = hues;
  const result = new THREE.InstancedMesh(item.geometry, item.clear ? glass : (look ?? (others.length ? material({ hues: true }) : sharedLook())), spots.length);
  spots.forEach(([x, y, z, turn = 0, size = 1, lean = 0, roll = 0], i) => {
    spot.position.set(x, y, z);
    spot.rotation.set(lean, turn, roll);
    spot.scale.setScalar(size);
    spot.updateMatrix();
    result.setMatrixAt(i, spot.matrix.multiply(item.matrix));
  });
  first?.forEach((color, i) => result.setColorAt(i, hue.set(color)));
  others.forEach((colors, k) => item.geometry.setAttribute(`hue${k + 2}`, new THREE.InstancedBufferAttribute(new Float32Array(colors.flatMap((color) => hue.set(color).toArray())), 3)));
  result.castShadow = shadow && !item.clear;
  result.receiveShadow = true;
  result.userData.level = level;
  if (item.ranges.length > 1) {
    const use = (n) => item.geometry.setDrawRange(...item.ranges[Math.min(n, item.ranges.length - 1)]);
    const away = ({ position }) => result.boundingSphere.center.distanceTo(position) - result.boundingSphere.radius * 0.7;
    result.onBeforeRender = (renderer, scene, camera) => use(far ? (away(camera) > reach(far) ? 1 : 0) : result.userData.level);
    result.onBeforeShadow = () => use(item.ranges.length - 1);
  }
  result.computeBoundingSphere();
  return result;
}

// Salinan yang tersebar luas dibagi per petak tanah: petak di luar pandangan tidak digambar, yang jauh memakai bentuk ringan
export function scatter(item, spots, { hues, cell = 20, far = 14, ...options } = {}) {
  const plots = new Map();
  spots.forEach(([x, , z], i) => {
    const key = `${Math.round(x / cell)},${Math.round(z / cell)}`;
    plots.set(key, [...(plots.get(key) ?? []), i]);
  });
  const group = new THREE.Group();
  for (const list of plots.values()) group.add(copies(item, list.map((i) => spots[i]), { ...options, far, hues: hues && [list.map((i) => hues[i])] }));
  return group;
}

let plain, leaves;
const sharedLook = () => (plain ??= material());
export const leafLook = () => (leaves ??= material({ leafy: true }));

// Ubin yang sama untuk permukaan lain, misalnya tanah: { color, relief } (uniform) dan nomor lapisnya
export const surface = (name) => ({ color: shared.uColorTiles, relief: shared.uReliefTiles, layer: kinds.ubin.indexOf(name) });
