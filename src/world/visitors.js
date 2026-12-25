// Menempatkan pengunjung: yang berjalan-jalan, mengobrol, menonton, dan berjualan.
import * as THREE from 'three';
import { loadSet } from './assets.js';
import { createPerson } from './cast.js';
import { BALLOONS } from './festive.js';
import { clamp, damp, makeCanvas } from './kit.js';
import { STALLS } from './stalls.js';

const SIZE = 1.28; // sedikit lebih besar dari orang asli supaya wajahnya terbaca dari jauh
// Jalur satu arah. speed: meter per detik; semua orang di satu jalur berjalan sama cepat supaya tidak saling menembus
const loop = (speed, points) => Object.assign(new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'catmullrom', 0.5), { speed });

const ROUTES = {
  depan: loop(1.25, [[-16, 19.4], [-9.4, 19.4], [-4.6, 18.4], [0, 17.9], [4.6, 18.3], [9.4, 19.2], [16, 19.4], [16.6, 20.1], [16, 20.5], [9.4, 20], [4.6, 19.05], [0, 18.8], [-4.6, 19.1], [-9.4, 20.2], [-16, 20.5], [-16.6, 20]]),
  tengah: loop(1, [[0, 16.2], [-1.2, 14.8], [-1.3, 10], [-1.8, 4], [-1.8, -3], [-2.2, -7.4], [-1.1, -8.8], [0, -7.4], [0.55, -3], [0.55, 4], [1.2, 10], [1.2, 14.8]]),
  kanan: loop(1, [[2.9, 4.2], [5, 5.4], [9.4, 5], [14.6, 4.1], [16.6, 1], [17.3, -4], [16.4, -6.6], [13.6, -8.5], [11.2, -10.7], [5.4, -10.5], [3, -8.6], [2.35, -3], [2.3, 1.5]]),
  kiri: loop(0.46, [[-12.3, -3.2], [-12.3, -8.2], [-11.2, -10], [-8.5, -10.7], [-5.6, -10.4], [-4.2, -9.4], [-3.9, -7.5], [-3.9, -4.5], [-4.8, -2.8], [-8, -2.5], [-11, -2.2]]),
};

// Setiap tokoh hanya boleh muncul satu kali di seluruh pasar malam, termasuk di papan foto.
const MODEL = 'mastekno'; // wajah di papan foto selama `foto` di content.js masih kosong

// [siapa, gerak, jalur, tempat mulai 0..1, geser ke samping]
const WALKING = [
  ['kakak', 'jalan', 'depan', 0.1, 0],
  ['mahasiswi', 'jalan', 'tengah', 0.04, 0],
  ['bapak', 'jalan', 'depan', 0.52, 0],
  ['pesepakbola', 'jalan', 'tengah', 0.72, 0],
  ['om', 'jalan', 'kanan', 0.08, 0],
  ['eyang', 'lansia', 'kiri', 0.12, 0],
  ['gondrong', 'jalan', 'kanan', 0.6, 0],
];

// [siapa, gerak, [x, z], menghadap [x, z]]
const STANDING = [
  ['bocah', 'santai', [2.75, 20.35], [0.6, 32]],
  ['adik', 'ayun', [-2.75, 20.45], [-0.4, 32]],
  ['ibu', 'ngobrol', [-3.95, 20.15], [-1.2, 27]],
  ['kakek', 'ngobrol', [3.95, 20.15], [5.8, 23.4]],
  ['nenek', 'dengar', [5.1, 20.3], [2.6, 23.4]],
  ['pakbecak', 'tunggu', [-5.6, 17.3], [-1.5, 30]],
  ['pakbalon', 'pegang', [BALLOONS[0] + 0.72, BALLOONS[1] + 0.2], [-5, 30]],
  ['siswa', 'ransel', [BALLOONS[0] + 2, BALLOONS[1] + 1], [BALLOONS[0] - 0.6, BALLOONS[1]]],
  ['siswi', 'genggam', [BALLOONS[0] + 3.4, BALLOONS[1] + 0.8], [BALLOONS[0] + 4.6, BALLOONS[1] + 9]],
  ['satpam', 'belakang', [-2.9, 12.8], [0, 30]],
  ['mama', 'tonton', [3.8, -0.45], [9.5, -3]],
  ['balita', 'ayun_kiri', [4.25, 0.4], [9.5, -3]],
  ['remaja', 'ngobrol', [-5.4, -12.1], [-4, -17]],
  ['remaji', 'dengar', [-6.5, -12.2], [-4, -17]],
];
// Penjual, urutannya sama dengan STALLS: [siapa, gerak, geser ke kanan supaya wajahnya tidak tertutup dagangan]
const SELLERS = [
  ['tambun', 'jualan', 0.15],
  ['pakkopi', 'jualan', 0.34],
  ['mas', 'jualan', 0.15],
  ['mbak', 'layani', -1.1],
  ['koki', 'layani', 0.15],
  ['budetelur', 'jualan', -0.5],
  ['budecendol', 'layani', 0.15],
];

// Bayangan lembut di telapak kaki supaya semua orang terlihat menapak
function footprints(count) {
  const soft = makeCanvas(64, 64, (pen) => {
    const fade = pen.createRadialGradient(32, 32, 2, 32, 32, 32);
    fade.addColorStop(0, '#ffffff');
    fade.addColorStop(0.45, '#7c7c7c');
    fade.addColorStop(1, '#000000');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 64, 64);
  });
  const look = new THREE.MeshBasicMaterial({ color: '#3a1f14', alphaMap: soft, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const result = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), look, count);
  result.frustumCulled = false;
  result.renderOrder = 1;
  return result;
}

// Yang tampak dari gerbang datang lebih dulu (tokoh.bin), sisanya menyusul (tokoh-dalam.bin)
export async function createVisitors() {
  const walkers = WALKING.map(([name, clip, route, start, side], i) => ({ name, clip, phase: i * 0.37, path: ROUTES[route], start, side }));
  const standers = STANDING.map(([name, clip, at, to], i) => ({ name, clip, i, at, to }));
  const sellers = STALLS.map(({ at: [x, z], face }, k) => {
    const [s, c] = [Math.sin(face), Math.cos(face)];
    const [name, clip, right] = SELLERS[k];
    return { name, clip, i: k + 20, at: [x + s * -0.12 + c * right, z + c * -0.12 - s * right], to: [x + s * 6, z + c * 6] };
  });
  let waiting = [...walkers, ...standers, ...sellers];
  const names = [MODEL, ...waiting.map(({ name }) => name)];
  const twin = names.find((name, i) => names.indexOf(name) < i);
  if (twin) throw new Error(`Tokoh "${twin}" ditempatkan dua kali; setiap tokoh hanya boleh muncul sekali.`);

  const group = new THREE.Group();
  const marks = footprints(waiting.length);
  group.add(marks);
  const people = [];
  const make = (item, clip, phase) => {
    const person = createPerson(item, { clip, phase });
    person.holder.scale.setScalar(SIZE);
    return person;
  };
  function arrive(cast) {
    waiting = waiting.filter(({ name, clip, phase, path, start, side, i, at, to }) => {
      if (!cast.has(name)) return true;
      const person = make(cast.get(name), clip, phase ?? i * 0.29);
      if (path) Object.assign(person, { path, length: path.getLength(), start, side, tempo: (path.speed * person.table.seconds) / (person.pace * SIZE) });
      else {
        person.holder.position.set(at[0], 0, at[1]);
        person.holder.rotation.y = Math.atan2(to[0] - at[0], to[1] - at[1]);
        person.tempo = 0.94 + (i % 4) * 0.04;
      }
      people.push(person);
      group.add(person.holder);
      return false;
    });
    marks.count = people.length;
  }

  arrive(await loadSet('tokoh'));
  const model = loadSet('tokoh-dalam').then((cast) => {
    arrive(cast);
    if (waiting.length) console.warn('Tokoh tidak ditemukan:', waiting.map(({ name }) => name).join(', '));
    return make(cast.get(MODEL), 'diam', 0.2);
  });

  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const mark = new THREE.Matrix4();
  let last = 0;
  return {
    group,
    model, // orang yang wajahnya muncul di papan foto
    // eye: letak kamera; orang yang dekat sesekali menoleh ke arahnya, lalu kembali ke kesibukannya
    update(time, eye) {
      const ease = damp(3, Math.min(0.1, Math.max(0, time - last)));
      last = time;
      people.forEach((person, i) => {
        const { holder, path, length, start, side, tempo, phase, glance } = person;
        if (path) {
          const t = (start + (path.speed * time) / length) % 1;
          path.getPointAt(t, point);
          path.getTangentAt(t, tangent);
          holder.position.set(point.x - tangent.z * side, 0, point.z + tangent.x * side);
          holder.rotation.y = Math.atan2(tangent.x, tangent.z);
        }
        let looks = false;
        if (eye) {
          const [dx, dz] = [eye.x - holder.position.x, eye.z - holder.position.z];
          const far = Math.hypot(dx, dz);
          const turn = Math.atan2(dx, dz) - holder.rotation.y;
          const yaw = Math.atan2(Math.sin(turn), Math.cos(turn));
          looks = far < 13.5 && Math.abs(yaw) < 1.25 && (time / (10 + ((phase * 3.7) % 5)) + phase / 2) % 1 < 0.28;
          if (looks) Object.assign(glance, { yaw, nod: clamp((person.height * SIZE * 0.85 - eye.y) / far, -0.4, 0.2) });
        }
        glance.weight += (looks - glance.weight) * (person.met ? ease : 1);
        person.met = true;
        person.pose(time * tempo);
        const wide = person.height * SIZE * 0.5;
        const lift = Math.max(0, person.bone('pinggul').position.y - person.info.sendi.pinggul[1]);
        const size = wide * (1 - Math.min(0.5, lift * 2));
        marks.setMatrixAt(i, mark.makeScale(size, 1, size).setPosition(holder.position.x, 0.014, holder.position.z));
      });
      marks.instanceMatrix.needsUpdate = true;
    },
  };
}
