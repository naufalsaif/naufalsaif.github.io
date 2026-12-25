// Komidi putar. Nama keahlian tertulis di mahkotanya, dan bisa diputar dengan digeser.
import * as THREE from 'three';
import { copies, loadSet, mesh } from './assets.js';
import { TAU, clamp, damp, glowing, lerp, makeBulbs, painting } from './kit.js';
import { bend, dress, letters, unite } from './letters.js';

const TOP = 4.35; // tinggi langit-langit, sama dengan di alat/blender/komidi.py
const CROWN = 5.1; // jari-jari pita mahkota
const COUNT = 16;
const COATS = [['#fffaf0', '#e8b54a'], ['#b8713f', '#5a3220'], ['#fffaf0', '#ff9cc0'], ['#5b4c48', '#f2ede2'], ['#e8b070', '#fff1d6'], ['#fffaf0', '#7cc7e8'], ['#d8d2cc', '#7a746f'], ['#9c5730', '#f0c878']];
const CLOTHS = ['#d8392a', '#2a78cf', '#3fa24e', '#f0628f', '#ff8f2c', '#1f9e92', '#8f5cc8', '#ffc02e'];
const PANELS = [['#1c8379', '#fff3d9', '#0f544d'], ['#ffc43a', '#b3261c', '#fff3d9'], ['#2a69b8', '#fff3d9', '#17427a'], ['#3f9e4d', '#fff3d9', '#22662c']];

// Papan nama melengkung: alas berwarna, lis krem, dan huruf timbul
function plates(names) {
  const arc = TAU / names.length;
  const band = (points, from, wide, color) => dress(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(CROWN + r, TOP + y)), Math.max(4, Math.ceil(wide / 0.06)), from, wide), color, { kind: 'cat' });
  return unite(
    names.flatMap((name, i) => {
      // Panel terakhir bersebelahan dengan yang pertama, jadi warnanya tidak boleh sama
      const [back, ink, edge] = PANELS[i === names.length - 1 && i % 3 === 0 ? 3 : i % 3];
      const [from, wide] = [i * arc + 0.03, arc - 0.06];
      const word = bend(letters(name, arc * CROWN * 0.74, 0.44, { depth: 0.075, color: ink, edge, grow: 0.022 }), CROWN + 0.055, (i + 0.5) * arc);
      word.geometry.translate(0, TOP + 0.51, 0);
      return [
        band([[0, 0.13], [0.04, 0.14], [0.06, 0.17], [0.06, 0.85], [0.04, 0.88], [0, 0.89]], from, wide, back),
        ...[0.17, 0.8].map((y) => band([[0.05, y], [0.085, y + 0.01], [0.09, y + 0.025], [0.085, y + 0.04], [0.05, y + 0.05]], from + 0.02, wide - 0.04, '#fff3d9')),
        word,
      ];
    }),
  );
}

function lights() {
  const bulbs = [];
  const around = (t, r, y, rest) => bulbs.push({ p: [Math.sin(t) * r, TOP + y, Math.cos(t) * r], v: 3, ...rest });
  for (let i = 0; i < 72; i++) {
    const t = (i / 72) * TAU;
    around(t, 5.29, 1.02, { s: 0.44, k: i / 6 });
    if (i % 2) around(t, 5.22, 0, { c: '#ffd98a', s: 0.36, k: i / 6 });
    if (i % 6 === 0) for (let j = 1; j < 8; j++) around(t, lerp(5.3, 0.84, j / 8), 1.1 + 1.85 * (j / 16 + (j * j) / 128), { s: 0.34, k: j / 4 });
  }
  for (let i = 0; i < 24; i++) {
    const t = ((i + 0.5) / 24) * TAU;
    around(t, 2.17, -0.12, { c: '#ffcf7a', s: 0.42 });
    if (i % 2) for (const r of [3, 4.1]) around(t, r, -0.02, { c: '#ffcf7a', s: 0.36 });
  }
  return makeBulbs(bulbs);
}

export async function createCarousel(skills) {
  const [set, map] = await Promise.all([loadSet('komidi'), painting('panel-sawah')]);
  const group = new THREE.Group();
  group.position.set(9.5, 0, -3);
  const spin = new THREE.Group();
  group.add(mesh(set.get('komidi_alas')), spin);
  spin.add(mesh(set.get('komidi'), { far: 24 }), lights());

  const repeats = Math.max(1, Math.round(16 / skills.length));
  const names = Array.from({ length: repeats }, () => skills).flat();
  const crown = mesh(plates(names), { shadow: false });
  const ring = (name, shift, y, r) => copies(set.get(name), names.map((_, i) => [Math.sin(((i + shift) * TAU) / names.length) * r, TOP + y, Math.cos(((i + shift) * TAU) / names.length) * r, ((i + shift) * TAU) / names.length]));
  spin.add(crown, ring('tiang_mahkota', 0, 0.04, CROWN + 0.08), ring('hias_mahkota', 0.5, 1.08, CROWN + 0.09));

  // Lukisan di tiang tengah, berselang-seling dengan cermin
  const canvas = glowing(new THREE.MeshStandardMaterial({ map, roughness: 0.35 }), 1.4);
  for (const i of [1, 3, 5]) {
    const t = ((i + 0.5) * TAU) / 6;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 1.64), canvas);
    panel.position.set(Math.sin(t) * 1.13, 2.5, Math.cos(t) * 1.13);
    panel.rotation.y = t;
    spin.add(panel);
  }

  const horse = set.get('kuda');
  const horses = Array.from({ length: COUNT }, (_, i) => {
    const outer = i < 10;
    const t = outer ? (i / 10) * TAU : ((i - 10) / 6) * TAU + 0.3;
    const r = outer ? 3.95 : 2.4;
    return { x: Math.sin(t) * r, z: Math.cos(t) * r, face: t + Math.PI / 2, phase: i * 2.1, size: outer ? 1.02 : 0.88 };
  });
  const each = (pick) => horses.map((_, i) => pick(i));
  const herd = copies(horse, each(() => [0, 0, 0]), { hues: [each((i) => COATS[i % 8][0]), each((i) => COATS[i % 8][1]), each((i) => CLOTHS[(i * 3) % 8])] });
  herd.frustumCulled = false;
  spin.add(herd);

  const lamp = new THREE.PointLight('#ffc57a', 0, 13, 1.6);
  lamp.position.set(0, 3.6, 0);
  group.add(lamp);

  const spot = new THREE.Object3D();
  let speed = 0.32;
  let time = 0;

  return {
    group,
    lamp,
    hit: [new THREE.LatheGeometry([[5.95, 0], [5.95, 0.3], [5.35, 0.9], [5.35, 5.6], [3.07, 6.3], [1.05, 7.4], [1.05, 8.6], [0, 9.7]].map(([r, y]) => new THREE.Vector2(r, y)), 24)],
    push(amount) {
      speed = clamp(speed + amount, -4.5, 4.5);
    },
    // distance: jarak kamera ke komidi putar, dalam meter
    update(dt, calm, distance) {
      herd.userData.level = distance < 20 ? 0 : 1;
      speed += ((calm ? 0 : 0.32) - speed) * damp(0.7, dt);
      spin.rotation.y += speed * dt;
      time += Math.min(3, Math.abs(speed) * 3 + 0.3) * dt * (calm && Math.abs(speed) < 0.02 ? 0 : 1);
      horses.forEach(({ x, z, face, phase, size }, i) => {
        spot.position.set(x, 1.95 + Math.sin(time * 1.5 + phase) * 0.3, z);
        spot.rotation.set(Math.sin(time * 1.5 + phase + 1) * 0.07, face, 0, 'YXZ');
        spot.scale.setScalar(size);
        spot.updateMatrix();
        herd.setMatrixAt(i, spot.matrix.multiply(horse.matrix));
      });
      herd.instanceMatrix.needsUpdate = true;
    },
  };
}
