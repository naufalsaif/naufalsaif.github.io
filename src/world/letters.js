// Huruf timbul: tulisan apa pun diubah menjadi huruf kayu tebal bertepi bulat.
// Teksnya digambar dulu ke kanvas, lalu garis tepinya dijiplak menjadi bentuk 3D.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import kinds from '../assets/blender/bahan.json';
import { fitText } from './kit.js';

const NAMES = Object.keys(kinds.bahan);

// Sisi petak: atas, kanan, bawah, kiri. Tiap pola sudut punya satu atau dua garis; isi huruf selalu di kanan garis
const [T, R, B, L] = [0, 1, 2, 3];
const LINES = [[], [L, B], [B, R], [L, R], [R, T], [L, B, R, T], [B, T], [L, T], [T, L], [T, B], [T, L, B, R], [T, R], [R, L], [R, B], [B, L], []];

// Garis tepi semua bagian yang terisi di kanvas, sehalus setengah piksel
function trace(alpha, w, h) {
  const at = (cell) => alpha[cell * 4 + 3];
  const full = new Uint8Array(w * h);
  for (let cell = 0; cell < full.length; cell++) full[cell] = at(cell) > 127;
  // Titik potong bernomor genap ada di sisi mendatar petak, yang ganjil di sisi tegaknya. next: titik sesudahnya, 0 = tidak ada
  const side = [0, 3, w * 2, 1];
  const next = new Int32Array(w * h * 2);
  const starts = [];
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0, cell = y * w; x < w - 1; x++, cell++) {
      const pattern = full[cell] * 8 + full[cell + 1] * 4 + full[cell + w + 1] * 2 + full[cell + w];
      if (pattern === 0 || pattern === 15) continue; // sebagian besar kanvas kosong atau terisi penuh
      const lines = LINES[pattern];
      for (let i = 0; i < lines.length; i += 2) {
        starts.push(cell * 2 + side[lines[i]]);
        next[cell * 2 + side[lines[i]]] = cell * 2 + side[lines[i + 1]];
      }
    }
  }
  const point = (id) => {
    const [cell, down] = [id >> 1, id & 1];
    const [x, y] = [cell % w, Math.floor(cell / w)];
    const [a, b] = [at(cell), at(cell + (down ? w : 1))];
    const t = (127.5 - a) / (b - a);
    return down ? [x, y + t] : [x + t, y];
  };
  const loops = [];
  for (const start of starts) {
    const loop = [];
    for (let id = start; next[id]; ) {
      loop.push(point(id));
      const to = next[id];
      next[id] = 0;
      id = to;
    }
    if (loop.length > 8) loops.push(loop);
  }
  return loops;
}

// Membuang titik yang hampir segaris (Douglas-Peucker)
function thin(points, slack) {
  const keep = new Uint8Array(points.length);
  const far = points.reduce((best, p, i) => (Math.hypot(p[0] - points[0][0], p[1] - points[0][1]) > Math.hypot(points[best][0] - points[0][0], points[best][1] - points[0][1]) ? i : best), 0);
  keep[0] = keep[far] = 1;
  const stack = [[0, far], [far, points.length]];
  while (stack.length) {
    const [from, to] = stack.pop();
    const [a, b] = [points[from], points[to % points.length]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const size = Math.hypot(dx, dy) || 1;
    let [worst, index] = [slack, -1];
    for (let i = from + 1; i < to; i++) {
      const off = Math.abs((points[i][0] - a[0]) * dy - (points[i][1] - a[1]) * dx) / size;
      if (off > worst) [worst, index] = [off, i];
    }
    if (index > 0) {
      keep[index] = 1;
      stack.push([from, index], [index, to]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

function shapes(text, w, h, lines, slack) {
  const px = Math.min(1600 / w, 420 / h);
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [Math.ceil(w * px) + 8, Math.ceil(h * px) + 8];
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  const size = fitText(pen, text, 4, 4, w * px, h * px, lines) / px;
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height);
  const loops = trace(data, canvas.width, canvas.height).map((loop) => {
    const points = thin(loop, Math.min(slack, size * 0.004) * px).map(([x, y]) => new THREE.Vector2((x - canvas.width / 2) / px, (canvas.height / 2 - y) / px));
    return { points, area: THREE.ShapeUtils.area(points) };
  });
  // Garis luar berputar searah jarum jam; yang sebaliknya adalah lubang (misalnya di huruf A)
  const outer = loops.filter(({ area }) => area < 0).map((loop) => ({ ...loop, shape: new THREE.Shape(loop.points) }));
  for (const { points } of loops.filter(({ area }) => area > 0)) {
    const home = outer.filter((o) => inside(points[0], o.points)).sort((a, b) => b.area - a.area)[0];
    home?.shape.holes.push(new THREE.Path(points));
  }
  return { outline: outer.map(({ shape }) => shape), size };
}
function inside({ x, y }, points) {
  let yes = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = [points[i], points[j]];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) yes = !yes;
  }
  return yes;
}

// Geometri apa pun menjadi benda untuk bahan bersama. shade(x, y, z): 0..1, gelap terangnya celah
export function dress(source, color, { kind = 'huruf', shade = () => 1 } = {}) {
  const g = source.index ? source.toNonIndexed() : source;
  const { position } = g.attributes;
  const tint = new THREE.Color(color);
  const [red, green, blue] = [Math.sqrt(tint.r), Math.sqrt(tint.g), Math.sqrt(tint.b)];
  const number = NAMES.indexOf(kind);
  const tile = kinds.bahan[kind].sisi * 16;
  const count = position.count;
  const [tints, marks, uv] = [new Float32Array(count * 4), new Float32Array(count * 4), new Float32Array(count * 2)];
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    tints[i * 4] = red;
    tints[i * 4 + 1] = green;
    tints[i * 4 + 2] = blue;
    marks[i * 4] = number;
    marks[i * 4 + 3] = 255 * shade(x, y, z);
    uv[i * 2] = y / tile + 0.5;
    uv[i * 2 + 1] = x / tile + 0.5;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position).setAttribute('normal', g.attributes.normal);
  for (const [name, array, size] of [['tint', tints, 4], ['kind', marks, 4], ['uv', uv, 2]]) geometry.setAttribute(name, new THREE.BufferAttribute(array, size));
  return { geometry, ranges: [[0, Infinity]], matrix: new THREE.Matrix4() };
}

// Beberapa benda menjadi satu, supaya digambar sekali saja
export function unite(items) {
  const geometry = mergeGeometries(items.map((item) => item.geometry));
  geometry.computeBoundingSphere();
  return { geometry, ranges: [[0, Infinity]], matrix: new THREE.Matrix4() };
}

// Melengkungkan tulisan datar mengikuti silinder berjari-jari r, lalu memutarnya ke sudut turn
export function bend(item, r, turn = 0) {
  const { position, normal } = item.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const a = position.getX(i) / r + turn;
    const [sin, cos, far] = [Math.sin(a), Math.cos(a), r + position.getZ(i)];
    position.setXYZ(i, sin * far, position.getY(i), cos * far);
    const [x, z] = [normal.getX(i), normal.getZ(i)];
    normal.setXYZ(i, x * cos + z * sin, normal.getY(i), z * cos - x * sin);
  }
  return item;
}

// Punggung huruf menempel di papan, jadi tidak perlu digambar
function front(g) {
  const { array } = g.attributes.position;
  let size = 0;
  for (let i = 0; i < array.length; i += 9) {
    if (array[i + 2] <= 1e-5 && array[i + 5] <= 1e-5 && array[i + 8] <= 1e-5) continue;
    array.copyWithin(size, i, i + 9);
    size += 9;
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(array.slice(0, size), 3));
}

// Satu tulisan siap pakai untuk bahan bersama. Punggung huruf di z = 0, mukanya di z = depth.
// slack: simpangan garis tepi yang boleh hilang, dalam meter. round: lengkung tepi huruf, dikecilkan untuk tulisan kecil. edge: warna alas yang sedikit lebih lebar di belakang huruf, supaya tulisan terbaca di atas pola
export function letters(text, w, h, { depth = 0.12, color = '#fff6dc', edge, grow = 0.06, lines = 1, slack = h * 0.006, round = 0.05 } = {}) {
  const { outline, size: letter } = shapes(text, w, h, lines, slack);
  // Lengkung yang terlalu besar menutup celah huruf, misalnya di Z dan N
  const curve = Math.min(round, letter * 0.022);
  const solid = (deep, size, back, hue, segments) => {
    const bevel = Math.min(deep * 0.42, curve);
    const g = new THREE.ExtrudeGeometry(outline, { depth: deep - bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: size - bevel, bevelSegments: segments, curveSegments: 1 });
    return dress(toCreasedNormals(front(g).translate(0, 0, back), 0.75), hue, { shade: (x, y, z) => 0.43 + 0.57 * THREE.MathUtils.clamp((z - back) / deep, 0, 1) });
  };
  return unite(edge ? [solid(depth * 0.45, grow, 0, edge, 1), solid(depth * 0.72, 0, depth * 0.28, color, 2)] : [solid(depth, 0, 0, color, 2)]);
}
