// Tujuh lapak jajanan. Bentuknya dibuat di Blender (blender/lapak.blend); tulisan papannya mengikuti daftar di bawah.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { copies, loadSet, mesh } from './assets.js';
import { TAU, glowing, makeBulbs, painting } from './kit.js';
import { letters, unite } from './letters.js';

const PICTURES = ['bakso', 'kopi', 'jagung', 'gulali', 'martabak', 'telur', 'cendol']; // urutan di jajanan.webp

// face: arah hadap. tent: dua warna terpal; tanpa tent berarti gerobaknya sudah berpayung
export const STALLS = [
  { name: 'BAKSO', kind: 'bakso', at: [-16.8, -3.5], face: Math.PI / 2, sign: '#d8392a', tent: ['#2a78cf', '#fdf0d4'], tables: true },
  { name: 'KOPI', kind: 'kopi', at: [-16.8, -10.5], face: Math.PI / 2, sign: '#1f8f82', tent: ['#d8392a', '#fdf0d4'], tables: true },
  { name: 'JAGUNG BAKAR', kind: 'jagung', at: [15.5, 8.5], face: -Math.PI / 2, sign: '#3f9e4d', tent: ['#ffbe2c', '#fdf0d4'], tables: true },
  { name: 'GULALI', kind: 'gulali', at: [6.6, -19], face: 0, sign: '#f0628f', tent: ['#ff8fbb', '#fff4ec'] },
  { name: 'MARTABAK', kind: 'martabak', at: [12, -19.4], face: -0.12, sign: '#ef7f24', tent: ['#2a78cf', '#fdf0d4'] },
  { name: 'TELUR GULUNG', kind: 'telur', at: [-16.8, 3], face: Math.PI / 2, sign: '#d8392a', tent: ['#2f9e8c', '#fdf0d4'] },
  { name: 'ES CENDOL', kind: 'cendol', at: [7.9, 16.4], face: -0.35 },
];

const CART = 0.84; // jarak gerobak di depan penjualnya
const BOARD = { y: 2.8, z: 1.67, size: 0.9 }; // tengah papan nama tenda
const STOOLS = ['#d8392a', '#2a78cf', '#3f9e4d', '#ffbe2c'];
const SEATS = [[-0.72, -0.45, 0], [-0.72, 0.4, 1], [0.72, -0.35, 2], [0.72, 0.5, 3]];

export async function createStalls() {
  const [set, pictures] = await Promise.all([loadSet('lapak'), painting('jajanan')]);
  const group = new THREE.Group();
  const tents = STALLS.filter(({ tent }) => tent);
  const [words, paintings, bulbs, tables, stools] = [[], [], [], [], []];

  // Letak di dalam lapak (x ke kanan, z ke arah pembeli) menjadi letak di lapangan
  const place = ({ at, face }, x = 0, y = 0, z = 0, turn = 0) => {
    const [c, s] = [Math.cos(face), Math.sin(face)];
    return [at[0] + x * c + z * s, y, at[1] - x * s + z * c, face + turn];
  };
  const matrix = (stall, x, y, z) => {
    const [px, py, pz, turn] = place(stall, x, y, z);
    return new THREE.Matrix4().makeRotationY(turn).setPosition(px, py, pz);
  };
  const write = (stall, text, [w, h], [x, y, z], options) => {
    const word = letters(text, w, h, { depth: 0.07, ...options });
    word.geometry.applyMatrix4(matrix(stall, x, y, z));
    words.push(word);
  };
  const paint = (stall, geometry, [x, y, z]) => {
    const { uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (PICTURES.indexOf(stall.kind) + uv.getX(i)) / PICTURES.length);
    paintings.push(geometry.applyMatrix4(matrix(stall, x, y, z)));
  };

  const board = set.get('papan_lapak');
  for (const stall of STALLS) {
    const holder = new THREE.Group();
    holder.applyMatrix4(matrix(stall, 0, 0, CART));
    holder.add(mesh(set.get(`gerobak_${stall.kind}`), { far: stall.tent ? 21 : 30 })); // es cendol tampil di pembuka
    if (set.has(`kaca_${stall.kind}`)) holder.add(mesh(set.get(`kaca_${stall.kind}`)));
    group.add(holder);
    if (!stall.tent) {
      write(stall, stall.name, [0.72, 0.32], [0.4, 0.69, CART + 0.535], { color: '#d8301f', depth: 0.03, round: 0.009, lines: 2 });
      for (let i = 0; i < 8; i++) bulbs.push({ p: place(stall, 0.12 + Math.cos(((i + 0.5) / 8) * TAU) * 1.24, 2.3, CART - 0.26 + Math.sin(((i + 0.5) / 8) * TAU) * 1.24).slice(0, 3), v: 0, k: i * 0.8, s: 0.5 });
      continue;
    }
    const small = stall.name.length > 9;
    write(stall, stall.name, [2.08 * BOARD.size, 0.42 * BOARD.size], [0.4 * BOARD.size, BOARD.y, BOARD.z + 0.09], { edge: '#5e1712', grow: small ? 0.018 : 0.026, round: small ? 0.012 : 0.03, depth: 0.06 });
    paint(stall, new THREE.PlaneGeometry(0.6, 0.6), [-1.14 * BOARD.size, BOARD.y + 0.02, BOARD.z + 0.18]);
    paint(stall, new THREE.PlaneGeometry(0.4, 0.4), [0.4, 0.68, CART + 0.55]);
    board.info.bohlam.forEach(([x, y, z], i) => bulbs.push({ p: place(stall, x * BOARD.size, BOARD.y + y * BOARD.size, BOARD.z + z).slice(0, 3), v: 3, k: i / 5, s: 0.4 }));
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) bulbs.push({ p: place(stall, side * 1.78, 2.4, -1.3 + i * 0.52).slice(0, 3), v: 0, k: i * 0.8, s: 0.5 });
      if (!stall.tables) continue;
      const [tx, tz] = [side * 2.85, 0.5];
      tables.push(place(stall, tx, 0, tz));
      SEATS.forEach(([x, z, hue]) => stools.push([place(stall, tx + x, 0, tz + z, hue), STOOLS[hue]]));
    }
  }
  const look = glowing(new THREE.MeshStandardMaterial({ map: pictures, transparent: true, roughness: 0.45, depthWrite: false }), 1.2);
  const painted = new THREE.Mesh(mergeGeometries(paintings), look);
  painted.renderOrder = 1;
  group.add(
    copies(set.get('tenda'), tents.map((stall) => place(stall)), { hues: [0, 1].map((k) => tents.map(({ tent }) => tent[k])) }),
    copies(board, tents.map((stall) => [...place(stall, 0, BOARD.y, BOARD.z), BOARD.size]), { hues: [tents.map(({ sign }) => sign)] }),
    copies(set.get('perabot'), STALLS.map((stall) => place(stall, 0, 0, CART))),
    copies(set.get('meja'), tables),
    copies(set.get('bangku'), stools.map(([spot]) => spot), { hues: [stools.map(([, hue]) => hue)] }),
    mesh(unite(words), { shadow: false }),
    painted,
    makeBulbs(bulbs),
  );
  return group;
}
