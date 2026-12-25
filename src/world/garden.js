// Taman pasar malam: rumpun rumput, bunga, semak, dan pohon. Bentuknya dibuat di Blender (blender/taman.blend).
import * as THREE from 'three';
import { leafLook, loadSet, scatter } from './assets.js';
import { TAU, lerp, seeded } from './kit.js';

const BLOOMS = ['#ee3f4b', '#ffc531', '#ff86ab', '#fff4e2', '#ff7a45'];
const SHRUBS = ['#e0357f', '#ff6f9f', '#f6b22c', '#fff0dc', '#e8452f'];
// [x, z, ukuran]
const PALMS = [[-12.6, 22.4, 0.95], [14.6, 21.6, 1.02], [-20, 17, 1.1], [21.5, 15.5, 1], [24, 7.5, 0.95], [-24, 9.5, 1.1], [-21.8, -7.6, 1], [24.5, -19, 1.1], [17, -25, 1.05], [-15.5, -25, 1.1], [3.4, -30, 1], [10.5, -29, 1.15]];
const SHADES = [[-17.6, 12.2, 1.2], [19.6, 11.6, 1.1], [-21.4, 0, 1.15], [-20.6, -13.4, 1.25], [21.8, -6, 1.2], [21, -16, 1.2], [-9.5, -25.5, 1.25], [15.4, -24.2, 1.1], [-23, 22, 1.35], [25, 21, 1.3], [-3.6, -29, 1.25]];
const BANANAS = [[-22.6, 6, 1], [23.4, 1.6, 1.05], [-13.4, -21.2, 1], [22.6, -23.4, 1.1], [-25.4, -11, 1.1], [27, 12, 1]];

// gap, border: dari createGround. taken: [x, z, jari-jari] tempat yang sudah dipakai bangunan
export async function createGarden({ gap, border }, taken = []) {
  const set = await loadSet('taman');
  const random = seeded(5);
  const free = (x, z, r) => taken.every(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) > cr + r) && gap(x, z) > r;
  const group = new THREE.Group();
  const look = leafLook();
  const plant = (name, spots, options) => group.add(scatter(set.get(name), spots, { look, ...options }));
  const turned = (list) => list.map(([x, z, size]) => [x, 0, z, random() * TAU, size]);

  // Semak: sepanjang pagar di kiri dan kanan gerbang, lalu di beberapa sudut dekat jalan
  const beds = [];
  for (let i = 0; i < 13; i++) for (const s of [-1, 1]) beds.push([s * (9.3 + i * 1.42), 0, 14.75 + random() * 0.25, random() * TAU, 0.82 + random() * 0.3]);
  for (let i = 0; i < 3000 && beds.length < 62; i++) {
    const [x, z] = [(random() - 0.5) * 46, random() * 34 - 23];
    const size = 0.75 + random() * 0.45;
    if (free(x, z, size) && gap(x, z) < 2.2 && beds.every(([bx, , bz]) => Math.hypot(x - bx, z - bz) > 2.3)) beds.push([x, 0, z, random() * TAU, size]);
  }
  const bare = beds.filter((_, i) => i % 5 < 2);
  const flowering = beds.filter((_, i) => i % 5 >= 2);
  // Satu semak dilewati karena letaknya persis di belakang kepala anak di depan gerbang
  plant('semak', bare.filter(([x, , z]) => Math.hypot(x - 4.7, z - 8.7) > 1));
  plant('semak_bunga', flowering, { hues: flowering.map((_, i) => SHRUBS[i % SHRUBS.length]) });

  // Rumput dan bunga mengikuti batu tepi: bunga berkelompok satu warna, di antaranya rumpun rumput
  const clear = (x, z, r) => beds.every(([bx, , bz, , size]) => Math.hypot(x - bx, z - bz) > size * 0.8 + r);
  const [tall, low, flowers, colors] = [[], [], [], []];
  let bed = 0;
  for (const loop of border) {
    loop.forEach(([x, z, nx, nz], i) => {
      const at = (out, along) => [x + nx * out - nz * along, z + nz * out + nx * along];
      const patch = i % 9 < 4;
      if (i % 9 === 0) bed++;
      if (patch) {
        for (const out of i % 2 ? [0.42, 0.95] : [0.66]) {
          const [fx, fz] = at(out + random() * 0.08, (random() - 0.5) * 0.15);
          if (!free(fx, fz, 0.3) || !clear(fx, fz, 0.2)) continue;
          flowers.push([fx, 0, fz, (random() - 0.5) * 1.2, 0.95 + random() * 0.35]);
          colors.push(BLOOMS[bed % BLOOMS.length]);
        }
      } else if (random() < 0.8) {
        const [gx, gz] = at(0.3 + random() * 0.12, (random() - 0.5) * 0.3);
        if (gap(gx, gz) > 0.2 && clear(gx, gz, 0.1)) (random() < 0.5 ? tall : low).push([gx, 0, gz, random() * TAU, 0.85 + random() * 0.45]);
      }
    });
  }
  // Rumpun di tengah hamparan: berkelompok dan jarang supaya rapi
  for (let i = 0; i < 900 && low.length + tall.length < 900; i++) {
    const [cx, cz] = [(random() - 0.5) * 56, (random() - 0.5) * 56 + 2];
    if (gap(cx, cz) < 0.8) continue;
    for (let k = 0; k < 3; k++) {
      const [x, z] = [cx + (random() - 0.5) * 0.9, cz + (random() - 0.5) * 0.9];
      if (clear(x, z, 0.1)) (k ? low : tall).push([x, 0, z, random() * TAU, lerp(0.8, 1.35, random())]);
    }
  }
  plant('rumput', tall, { shadow: false });
  plant('rumput_rebah', low, { shadow: false });
  plant('bunga', flowers, { hues: colors, far: 9, cell: 12 });

  const shades = turned(SHADES);
  plant('pohon1', shades.filter((_, i) => i % 2), { far: 20 });
  plant('pohon2', shades.filter((_, i) => !(i % 2)), { far: 20 });
  plant('kelapa', turned(PALMS));
  plant('pisang', turned(BANANAS));
  return group;
}
