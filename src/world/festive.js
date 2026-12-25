// Hiasan pasar malam: tiang dan lampu gantung, bendera segitiga, umbul-umbul, dan balon. Bentuknya dibuat di Blender (blender/taman.blend).
import * as THREE from 'three';
import { copies, loadSet, material, mesh, scatter } from './assets.js';
import { lerp, makeBulbs, rod, seeded } from './kit.js';
import { dress, unite } from './letters.js';

const FLAGS = ['#e0392c', '#fff0d2', '#f6b22c', '#1f9a8d'];
const BALLOON_HUES = ['#e0392c', '#ffc93c', '#1f9a8d', '#ff86ab', '#fff0d2', '#ff8a33', '#4fa9e0'];

const POLES = { A: [-4.7, 5.6, -1.6], C: [-10.4, 5.6, -8], D: [3.4, 5.6, -11.4], E: [10.2, 5.6, -14.6], F: [19.5, 5.6, 3.5], G: [-19, 5.6, 6], H: [-19, 5.6, -14] };
const LEFT = [-6.75, 6.7, 13];
const RIGHT = [6.75, 6.7, 13];
const STRINGS = [[LEFT, 'A'], [LEFT, 'G'], ['G', 'H'], ['A', 'C'], ['C', 'H'], ['C', 'D'], ['D', 'E'], ['E', 'F'], ['F', RIGHT]];
// Bendera segitiga di depan gerbang, dari menara ke pohon di kiri dan kanan
const BUNTING = [[[-7.8, 6.3, 14.9], [-15.5, 5.2, 18.6]], [[7.8, 6.3, 14.9], [15.5, 5.2, 18.6]], [[-6, 4.3, 13.2], [-4.7, 5.4, -1.6]], [[6, 4.3, 13.2], [19.5, 5.4, 3.5]]];

function strings(set) {
  const bulbs = [];
  const flags = [];
  const cords = [];
  const hues = ['#ffb84d', '#ffd98a', '#ff7a5a', '#ffd98a', '#58d8c8', '#ffb84d'];
  const hang = (p, q, sag, gap, each) => {
    const length = p.distanceTo(q);
    const steps = Math.round(length / gap);
    const at = (t) => p.clone().lerp(q, t).setY(lerp(p.y, q.y, t) - Math.sin(t * Math.PI) * length * sag);
    cords.push(dress(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 12))), 22, 0.018, 4), '#6b4429', { kind: 'polos' }));
    for (let i = 1; i < steps; i++) each(at(i / steps), i);
  };
  for (const pair of STRINGS) {
    const [p, q] = pair.map((end) => new THREE.Vector3(...(typeof end === 'string' ? POLES[end] : end)));
    hang(p, q, 0.075, 0.8, ({ x, y, z }, i) => bulbs.push({ p: [x, y - 0.09, z], c: hues[i % 6], s: 0.5 }));
  }
  for (const [a, b] of BUNTING) {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const turn = Math.atan2(-(q.z - p.z), q.x - p.x);
    hang(p, q, 0.06, 0.46, ({ x, y, z }, i) => flags.push([x, y, z, turn + 0.12 * Math.sin(i * 2.1), 1.05]));
  }
  return [
    copies(set.get('tiang'), Object.values(POLES).map(([x, , z]) => [x, 0, z]), { far: 20 }),
    mesh(unite(cords), { shadow: false }),
    copies(set.get('bendera'), flags, { hues: [flags.map((_, i) => FLAGS[i % 4])] }),
    makeBulbs(bulbs),
  ];
}

// Umbul-umbul di kiri dan kanan gerbang, lalu di dekat lapak. Warna kain dan warna motifnya berpasangan
function banners(set) {
  const PAIRS = [['#dd3527', '#ffc93c'], ['#f6b22c', '#d8392a'], ['#1b8f83', '#fff0d2']];
  const spots = [];
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) spots.push([s * (9.1 + i * 2.35), 0, 13.5, s > 0 ? 0.12 : Math.PI - 0.12]);
  for (const [x, z] of [[-17.8, 0], [-17.6, -13], [4.2, -20.6], [9.3, -21], [15, -21], [18, 5.6], [18, 11.4]]) spots.push([x, 0, z, 0.4]);
  return PAIRS.map(([cloth, pattern], k) => {
    const mine = spots.filter((_, i) => Math.floor(i / 2) % 3 === k);
    return scatter(set.get('umbul'), mine, { look: material({ seconds: { 6: pattern }, side: THREE.DoubleSide }), hues: mine.map(() => cloth), cell: 28, far: 26 });
  });
}

export const BALLOONS = [-12.2, 17.4];
function balloons(set) {
  const random = seeded(11);
  const spots = [];
  const cords = [];
  for (let i = 0; i < 22; i++) {
    const r = Math.sqrt((i + 0.3) / 22) * 1.02;
    const [x, y, z] = [Math.cos(i * 2.4) * r, 3.2 - r * r * 0.7 + random() * 0.35, Math.sin(i * 2.4) * r];
    spots.push([x, y, z, 0, 0.88 + random() * 0.2, z * 0.4, -x * 0.4]);
    cords.push(dress(rod([x, y, z], [0.28, 1.12, 0.3], 0.007, 0.007, 3), '#fff4dc', { kind: 'polos' }));
  }
  const bunch = new THREE.Group();
  bunch.position.set(BALLOONS[0], 0, BALLOONS[1]);
  bunch.add(copies(set.get('balon'), spots, { hues: [spots.map((_, i) => BALLOON_HUES[i % BALLOON_HUES.length])] }), mesh(unite(cords), { shadow: false }));
  return bunch;
}

export async function createFestive() {
  const set = await loadSet('taman');
  const bunch = balloons(set);
  const group = new THREE.Group();
  group.add(...strings(set), ...banners(set), bunch);
  return {
    group,
    update(time) {
      bunch.rotation.set(Math.sin(time * 0.8) * 0.03, Math.sin(time * 0.3) * 0.16, Math.cos(time * 0.65) * 0.035);
    },
  };
}
