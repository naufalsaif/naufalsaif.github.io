// Bianglala. Setiap proyek punya satu gondola; gondola proyek yang sedang dibaca turun ke bawah.
import * as THREE from 'three';
import { copies, loadSet, mesh } from './assets.js';
import { TAU, clamp, damp, lerp, makeBulbs, smooth } from './kit.js';
import { createVideotron } from './videotron.js';

// Ukuran ini sama dengan di alat/blender/wahana.py
const R = 9;
const HUB = 11.6;
const SPOKES = 10; // jarak antarproyek = satu jari-jari besar
const CABINS = 20; // di antara dua gondola proyek ada satu gondola biasa
const HALF = 1.35; // setengah lebar roda; gondola muat di antaranya
const EYES = -0.9; // mata penumpang yang duduk, dihitung dari as gantungan gondola
const STEP = TAU / SPOKES;
const RIDE_SECONDS = 46;
const HUES = ['#e0392c', '#ffc02e', '#2a78cf', '#3fa24e', '#f0628f', '#ff8f2c', '#1f9e92', '#8f5cc8'];

const shortest = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

function lights() {
  const bulbs = [];
  const point = (t, r, z) => [Math.cos(t) * r, Math.sin(t) * r, z];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 100; i++) bulbs.push({ p: point((i / 100) * TAU, R, s * (HALF + 0.16)), c: i % 2 ? '#ffb84d' : '#ffd98a', s: 0.5, k: i / 10, v: 2.6 });
    for (let i = 0; i < SPOKES; i++) {
      const c = ['#ffd06a', '#5fe0a0', '#ff8fb0', '#7cc4ff'][i % 4];
      for (const [turn, lift] of [[0.25, 0.05], [0.75, 0.08]]) {
        for (let r = 1.9; r < R - 1; r += 0.76) bulbs.push({ p: point((i + turn) * STEP, r, s * (HALF * (0.62 + (0.38 * (r - 1)) / (R - 1.86)) + lift)), c, s: 0.4, k: r / 4, v: 2.6 });
      }
    }
    for (let i = 0; i < 20; i++) bulbs.push({ p: point((i / 20) * TAU, 1.29, s * 1.03), c: '#ffe2a0', s: 0.34, k: i / 5, v: 3 });
  }
  return makeBulbs(bulbs);
}

export async function createWheel(projects) {
  const set = await loadSet('bianglala');
  const group = new THREE.Group();
  group.position.set(-4, 0, -17);
  group.rotation.y = 0.36;

  const spin = new THREE.Group();
  spin.position.y = HUB;
  spin.add(mesh(set.get('roda'), { far: 34 }), lights());

  const gondola = set.get('gondola');
  const hues = Array.from({ length: CABINS }, (_, i) => HUES[(i * 3) % HUES.length]);
  const cabins = copies(gondola, hues.map(() => [0, 0, 0]), { hues: [hues], level: 1 });
  cabins.frustumCulled = false;
  const lamps = makeBulbs(hues.map(() => ({ p: [0, 0, 0], c: '#ffc46b', s: 0.95 })));

  const videotron = createVideotron(projects, set.get('videotron'));
  videotron.group.position.y = HUB;
  group.add(spin, mesh(set.get('panggung'), { far: 34 }), cabins, lamps, videotron.group);
  group.updateMatrixWorld(true);

  let angle = 0.4;
  let time = 0;
  let ride = null; // { t, from }
  let boarded = 0; // gondola yang (terakhir) dinaiki
  const mine = new THREE.Matrix4();
  const spot = new THREE.Object3D();
  const placed = new THREE.Matrix4();
  const hang = (i) => angle + (i * TAU) / CABINS;

  function place() {
    spin.rotation.z = angle;
    const { position } = lamps.geometry.attributes;
    for (let i = 0; i < CABINS; i++) {
      const t = hang(i);
      const riding = ride && i === boarded;
      spot.position.set(Math.cos(t) * R, HUB + Math.sin(t) * R, 0);
      spot.rotation.z = Math.sin(time * 1.1 + i * 1.7) * (riding ? 0.012 : 0.035);
      spot.updateMatrix();
      cabins.setMatrixAt(i, placed.multiplyMatrices(spot.matrix, gondola.matrix));
      if (i === boarded) mine.copy(spot.matrix);
      position.setXYZ(i, spot.position.x, spot.position.y - (riding ? -0.2 : 0.42), 0);
    }
    position.needsUpdate = cabins.instanceMatrix.needsUpdate = true;
  }
  place();

  return {
    group,
    // Roda beserta gondolanya, lalu panggung di bawahnya
    hit: [new THREE.CylinderGeometry(10.2, 10.2, 3, 32).rotateX(Math.PI / 2).translate(0, HUB - 0.4, 0), new THREE.BoxGeometry(13.2, 1.4, 8).translate(0, 0.7, 0.4)],

    // focus: 0..1 seberapa dekat pengunjung dengan bianglala. project: posisi baca, mis. 1.4
    update(dt, focus, project, still) {
      time += still ? 0 : dt;
      videotron.update(dt, !ride && focus > 0.5 ? Math.round(project) : -1, still);
      if (ride) {
        ride.t = Math.min(1, ride.t + dt / RIDE_SECONDS);
        const eased = ride.t < 0.06 ? (ride.t * ride.t) / 0.12 : ride.t > 0.94 ? 0.94 - ((1 - ride.t) * (1 - ride.t)) / 0.12 : ride.t - 0.03;
        angle = ride.from + (eased / 0.94) * TAU;
      } else {
        const hold = smooth(focus);
        if (!still) angle += (1 - hold) * 0.14 * dt;
        const wanted = -Math.PI / 2 - project * STEP;
        angle += shortest(wanted - angle) * (still ? hold : damp(3.2 * hold, dt));
      }
      place();
      return Boolean(ride && ride.t >= 1);
    },

    startRide() {
      // Naik dari gondola yang sedang paling bawah
      for (let i = 0; i < CABINS; i++) if (Math.sin(hang(i)) < Math.sin(hang(boarded))) boarded = i;
      ride = { t: 0, from: angle };
    },
    stopRide() {
      ride = null;
    },
    // Posisi mata penumpang (koordinat dunia). lean: seberapa jauh badannya condong ke depan
    seat: (target, lean) => group.localToWorld(target.set(0, EYES, lean).applyMatrix4(mine)),
    // Dari kursi penumpang, semua gondola digambar rinci sampai ke bangku dan bautnya
    showInside: (visible) => (cabins.userData.level = visible ? 0 : 1),
    height: () => clamp((Math.sin(hang(boarded)) + 1) / 2),
    heading: group.rotation.y,
  };
}
