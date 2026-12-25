// Gerbang masuk: nama pemilik portofolio ditulis besar di papan utamanya, diapit dua menara.
// Bentuknya dibuat di Blender (blender/bangunan.blend); hanya tulisannya yang dibuat di sini.
import * as THREE from 'three';
import { copies, loadSet, mesh } from './assets.js';
import { makeBulbs } from './kit.js';
import { letters } from './letters.js';

export async function createGate({ nama, peran }) {
  const set = await loadSet('bangunan');
  const gate = set.get('gerbang');
  const group = new THREE.Group();
  group.position.set(0, 0, 14);
  group.add(mesh(gate, { far: 30 }));
  for (const s of [-1, 1]) {
    const tower = mesh(set.get('menara'), { far: 30 });
    tower.matrix.elements[12] += s * 6.75;
    group.add(tower);
  }
  // Pagar kayu di kiri dan kanan menara, tiap ruas 3 meter
  group.add(copies(set.get('pagar'), [-1, 1].flatMap((s) => Array.from({ length: 7 }, (_, i) => [s > 0 ? 8 + i * 3 : -11 - i * 3, 0, 0]))));

  const sign = (text, w, h, y, z, options) => {
    const item = letters(text, w, h, options);
    item.matrix.makeRotationY(z > 0 ? 0 : Math.PI).setPosition(0, y, z);
    group.add(mesh(item, { shadow: false }));
  };
  sign(nama, 9.7, 1.85, 5.62, 0.19, { depth: 0.24, edge: '#7d1712', grow: 0.075, lines: 2 });
  sign('Terima kasih', 8.8, 1.6, 5.55, -0.19, { depth: 0.24, edge: '#7d1712', grow: 0.075 });
  for (const s of [-1, 1]) sign(peran, 6.6, 0.58, 3.7, s * 0.066, { depth: 0.07, color: '#a3231b' });

  group.add(makeBulbs(gate.info.bohlam.map(([x, y, z], i) => ({ p: [x, y, z], s: 0.42, k: i / 12, v: 3.4 }))));
  // Garis luar gerbang dan kedua menaranya, dari kiri bawah searah jarum jam
  const outline = [[-8.2, 0], [-8.2, 8.3], [-6.75, 11.2], [-5.3, 8.3], [-5.3, 7.1], [-3.2, 8], [0, 8.9], [3.2, 8], [5.3, 7.1], [5.3, 8.3], [6.75, 11.2], [8.2, 8.3], [8.2, 0]];
  const front = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return { group, hit: [new THREE.ExtrudeGeometry(front, { depth: 2, bevelEnabled: false }).translate(0, 0, -1)] };
}
