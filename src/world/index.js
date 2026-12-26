// Merakit pasar malam dan menjalankannya setiap frame.
import * as THREE from 'three';
import { cancelDownloads, watchDownloads } from './assets.js';
import { bulbUniforms, clamp, lerp } from './kit.js';
import { createSky } from './sky.js';
import { createGround } from './ground.js';
import { createGarden } from './garden.js';
import { createHills } from './hills.js';
import { createGate } from './gate.js';
import { createWheel } from './wheel.js';
import { createCarousel } from './carousel.js';
import { createPhotoBoard } from './photoBoard.js';
import { createPhoneBooth } from './phoneBooth.js';
import { createStalls, STALLS } from './stalls.js';
import { createVillage } from './village.js';
import { createFestive } from './festive.js';
import { createBecak } from './becak.js';
import { createVisitors } from './visitors.js';
import { createFireworks } from './fireworks.js';
import { createRig } from './rig.js';

export const PATHS = [
  { points: [[0, 46], [0, 12], [-0.6, 4], [-0.6, -4], [-1.5, -11]], width: 5 },
  { points: [[-40, 22.5], [-18, 21], [0, 20.4], [18, 21], [40, 22.5]], width: 8 },
  { points: [[0, 9], [-7, 7.5], [-9, 4.6]], width: 3.6 },
  { points: [[0, 6], [9, 5.2], [16, 4], [17.6, -4], [17, -10], [11, -11.5], [3, -10.5], [2.2, -3], [2.6, 5.6]], width: 3.2 },
  { points: [[-1.5, -11], [-9, -11.5], [-13, -9], [-13, -2], [-8, -2.4], [-1, -2]], width: 3 },
  { points: [[-3.3, -10.5], [-3.1, -2.2]], width: 2.6 },
  { points: [[3, -10.5], [6, -15.1], [12.6, -15.5]], width: 3 },
  { points: [[-9, -13], [1, -13]], width: 3.4 },
  { points: Array.from({ length: 24 }, (_, i) => [9.5 + Math.sin((i / 24) * 6.283) * 5.8, -3 + Math.cos((i / 24) * 6.283) * 5.8]), width: 2.6, close: true },
  { points: [[5.4, -13], [12.4, -13.2]], width: 2.4 },
  { points: [[4.4, 2.9], [5.8, 3.3]], width: 2.2 },
  { points: [[14.4, -8.2], [15.6, -8.2]], width: 2.2 },
];

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

export async function createWorld({ canvas, content, reduced, onBurst, onProgress }) {
  watchDownloads((part) => onProgress(part * 0.7));
  // Huruf papan nama harus siap sebelum digambar ke papan
  await Promise.race([document.fonts.load('400 40px Caprasimo'), wait(2500)]).catch(() => {});

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  const rig = createRig(camera);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (error) {
    cancelDownloads(); // tanpa WebGL modelnya tidak terpakai
    throw error;
  }
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false; // diperbarui berselang-seling, lihat render()
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  // Resolusi menyesuaikan kemampuan komputer pengunjung
  const quality = { ratio: 1, max: 1, sum: 0, frames: 0, shadowEvery: window.innerWidth < 760 ? 4 : 2 };
  let size = { w: 0, h: 0 };
  resize(window.innerWidth, canvas.clientHeight); // selagi kartu grafisnya belum sibuk

  const scene = new THREE.Scene();

  const visiting = createVisitors();
  visiting.catch(() => {}); // dilaporkan di bawah, saat pengunjungnya dipasang
  const skills = content.keahlian.flatMap((group) => group.isi);
  const fireworks = createFireworks(scene, onBurst);
  const [sky, hills, ground, gate, wheel, carousel, stalls, village, festive, becak, booth, board] = await Promise.all([
    createSky(scene, renderer),
    createHills(),
    createGround({
      paths: PATHS,
      pools: [
        [0, 15, 9, 0.7], [-8, 4, 5, 0.5], [9.5, -3, 11, 0.8], [-4, -13.5, 11, 0.6], [15, -10.5, 5, 0.8], [-1, -2, 7, 0.35], [0, 6, 7, 0.3],
        ...STALLS.map(({ at, face }) => [at[0] + Math.sin(face) * 1.6, at[1] + Math.cos(face) * 1.6, 5, 0.8]),
      ],
    }),
    createGate(content),
    createWheel(content.proyek.slice(0, 10)),
    createCarousel(skills),
    createStalls(),
    createVillage(),
    createFestive(),
    createBecak(),
    createPhoneBooth(),
    createPhotoBoard(content.foto),
  ]);
  becak.position.set(-7.5, 0, 17.4);
  becak.rotation.y = 0.85;
  const taken = [[-9, 1.5, 3], [-4, -17, 8.4], [9.5, -3, 7.6], [14.5, -11, 2.6], ...STALLS.map(({ at }) => [...at, 4.6]), ...village.spots];
  const garden = await createGarden(ground, taken);
  onProgress(0.75);
  scene.add(hills, ground.group, gate.group, wheel.group, carousel.group, board.group, booth.group, stalls, village.group, festive.group, becak, garden);

  // Pengunjung menyusul; halaman menampilkan layar loading sampai semuanya siap
  let visitors = null;
  const ready = visiting
    .then(async (crowd) => {
      crowd.update(0, camera.position);
      await renderer.compileAsync(crowd.group, camera, scene);
      scene.add(crowd.group);
      visitors = crowd;
      crowd.model.then(board.fill).catch((error) => console.warn('Sebagian pengunjung tidak termuat:', error));
    })
    .catch((error) => console.warn('Pengunjung tidak termuat:', error));

  // Bidang klik setiap wahana mengikuti garis luarnya, supaya langit di sekitarnya tetap bisa diketuk.
  // Urutannya sama dengan perhentian halaman
  const hits = [gate, board, carousel, wheel, booth].map(({ group, hit }) => hit.map((shape) => Object.assign(new THREE.Mesh(shape), { matrixWorld: group.matrixWorld })));

  const pointer = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const gaze = new THREE.Vector3();
  const state = { target: 0, project: 0, riding: false };
  let time = 0;
  let nextBurst = 0.4;

  let frames = 0;

  function resize(w, h) {
    size = { w, h };
    quality.max = Math.min(window.devicePixelRatio || 1, w < 760 ? 1.75 : 2);
    quality.ratio = quality.ratio === 1 ? quality.max : Math.min(quality.ratio, quality.max);
    applySize();
    rig.resize(w, h);
  }
  function applySize() {
    if (canvas.width === Math.floor(size.w * quality.ratio) && canvas.height === Math.floor(size.h * quality.ratio)) return;
    renderer.setPixelRatio(quality.ratio);
    renderer.setSize(size.w, size.h, false);
  }
  function tuneQuality(ms) {
    if (ms > 120) return; // tab baru dibuka kembali
    quality.sum += ms;
    if (++quality.frames < 50) return;
    const average = quality.sum / quality.frames;
    quality.sum = quality.frames = 0;
    if (average > 25 && quality.ratio > 0.7) {
      quality.ratio = Math.max(0.7, quality.ratio * 0.8);
      if (quality.ratio < 0.9) quality.shadowEvery = 5;
      applySize();
    }
  }

  function pick(x, y) {
    ray.setFromCamera(new THREE.Vector2(x, y), camera);
    let best = -1;
    let nearest = Infinity;
    hits.forEach((shapes, i) => {
      const [first] = ray.intersectObjects(shapes, false);
      if (first?.distance < nearest) [best, nearest] = [i, first.distance];
    });
    return best;
  }

  function render(ms) {
    const dt = Math.min(ms / 1000, 0.05);
    tuneQuality(ms);
    if (!reduced) time += dt;

    // Bianglala bergerak lebih dulu supaya kamera penumpang tepat mengikuti gondolanya
    const done = wheel.update(dt, state.riding ? 1 : 1 - Math.abs(rig.progress - 3), state.project, reduced);
    rig.update(dt, state.target, pointer, wheel, reduced);
    const p = rig.progress;
    const night = clamp(p / 4) ** 1.8;

    carousel.update(dt, reduced, camera.position.distanceTo(carousel.group.position));
    visitors?.update(time, camera.position);
    festive.update(time);
    village.update(night);
    booth.update(dt, reduced);

    ray.setFromCamera(pointer, camera);
    board.update(dt, ray.ray.at(6, gaze));

    if ((p > 3.55 || state.riding) && !reduced) {
      nextBurst -= dt;
      if (nextBurst < 0) {
        nextBurst = 0.9 + Math.random() * 1.5;
        const yaw = -0.36 + Math.random() * 0.62;
        const far = 46 + Math.random() * 14;
        // Di Kontak: di atas bianglala. Saat naik bianglala: di atas gerbang
        const [dx, dz] = state.riding ? [0.35, 0.94] : [-0.99, 0.09];
        launch(new THREE.Vector3(camera.position.x + (dx * Math.cos(yaw) - dz * Math.sin(yaw)) * far, 18 + Math.random() * 7, camera.position.z + (dx * Math.sin(yaw) + dz * Math.cos(yaw)) * far));
      }
    }
    const flash = fireworks.update(dt);

    sky.update(night, time, flash);
    sky.follow(camera.position);
    ground.update(night);
    const power = lerp(0.72, 1, clamp(night * 1.6));
    bulbUniforms.uTime.value = time;
    bulbUniforms.uPower.value = power;
    bulbUniforms.uScale.value = (size.h * quality.ratio) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    bulbUniforms.uMax.value = size.h * quality.ratio * 0.12;
    const glow = clamp(0.25 + night * 1.3);
    carousel.lamp.intensity = 46 * glow;
    board.lamp.intensity = 14 * glow;
    booth.lamp.intensity = 9 * glow;

    renderer.shadowMap.needsUpdate = frames++ % quality.shadowEvery === 0;
    renderer.render(scene, camera);
    return done;
  }

  function launch(at) {
    fireworks.launch(at);
  }

  return {
    resize,
    render,
    pick,
    state,
    pointer,
    jump: rig.jump,
    progress: () => rig.progress,
    spinCarousel: carousel.push,
    lookAround: rig.drag,
    fireworkAt(x, y) {
      ray.setFromCamera(new THREE.Vector2(x, y), camera);
      if (ray.ray.direction.y < 0.03) return false;
      launch(ray.ray.at(48, new THREE.Vector3()));
      return true;
    },
    ride(on) {
      state.riding = on;
      rig.setRiding(on);
      if (on) wheel.startRide();
      else wheel.stopRide();
    },
    // Semua wahana dan orang digambar sekali di balik layar loading, supaya tidak tersendat saat pertama kali terlihat
    async prepare() {
      const nextFrame = () => Promise.race([new Promise(requestAnimationFrame), wait(100)]);
      await renderer.compileAsync(scene, camera);
      onProgress(0.85);
      const from = rig.progress;
      for (let p = 4; p >= 0; p -= 0.5) {
        rig.jump((state.target = p));
        render(0);
        await nextFrame();
      }
      rig.jump((state.target = from));
      await Promise.race([ready, wait(8000)]); // orang-orangnya bisa datang belakangan
      render(0);
      renderer.getContext().finish(); // layar loading baru dibuka setelah gambar ini benar-benar selesai
      onProgress(1);
    },
    info: () => ({ ...renderer.info.render, ratio: quality.ratio }),
  };
}
