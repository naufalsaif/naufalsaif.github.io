// Rumah warga dan toko kelontong di sekeliling lapangan. Bentuknya dibuat di Blender (blender/rumah.blend).
import * as THREE from 'three';
import { copies, loadSet } from './assets.js';
import { evening, lerp } from './kit.js';
import { letters } from './letters.js';

const KINDS = ['rumah', 'limasan', 'toko'];
// [jenis, x, z, menghadap ke x, z]
const HOMES = [
  [2, -24.5, -7, 0, -6], [0, -27, 4.5, 0, -2], [1, -28, 15.5, 0, 6], [0, -27, -18.5, 0, -10], [1, -21.5, -29.5, -2, -8], [0, -10.5, -36, 0, -8], [2, 0.5, -37.5, 0, -8],
  [1, 12, -37.5, 2, -8], [0, 23, -33, 4, -8], [1, 31, -23, 6, -8], [0, 30, -11.5, 6, -6], [2, 28.5, -0.5, 8, -2], [0, 30, 10, 8, 2], [1, 31.5, 21.5, 6, 10],
  [1, -38, -8, 0, -6], [0, -36, -28, 0, -8], [0, 38, 1, 0, 0], [0, 33.5, -35, 0, -8], [2, -40, 7, 0, 0],
];
const WALLS = ['#ffe2a6', '#bfe6dc', '#ffc9b4', '#cfe3f7', '#fff0d6', '#d9ecb8'];
const VIEWS = [[0, 34], [-7.4, 6.9], [2.5, 10.6], [3.4, 9], [20.1, -11.75]]; // tempat kamera berhenti

export async function createVillage() {
  const set = await loadSet('rumah');
  const group = new THREE.Group();
  const homes = HOMES.map(([kind, x, z, tx, tz], i) => ({
    kind,
    spot: [x, 0, z, Math.atan2(tx - x, tz - z)],
    color: WALLS[(i * 5 + kind) % WALLS.length],
    near: Math.min(...VIEWS.map(([a, b]) => Math.hypot(x - a, z - b))) < 23,
  }));
  KINDS.forEach((name, kind) => {
    for (const near of [true, false]) {
      const list = homes.filter((home) => home.kind === kind && home.near === near);
      if (list.length) group.add(copies(set.get(name), list.map(({ spot }) => spot), { level: near ? 0 : 1, hues: [list.map(({ color }) => color)] }));
    }
  });
  const shop = set.get('toko');
  const sign = letters('TOKO KELONTONG', 3.9, 0.56, { depth: 0.07 });
  const [x, y, z] = shop.info.nama;
  sign.matrix.makeTranslation(x, z, -y);
  group.add(copies(sign, homes.filter(({ kind }) => kind === 2).map(({ spot }) => spot), { shadow: false }));
  return {
    group,
    spots: HOMES.map(([, x, z]) => [x, z, 6.2]),
    update(night) {
      evening.value = lerp(0.1, 0.42, night);
    },
  };
}
