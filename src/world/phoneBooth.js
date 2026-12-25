// Telepon umum koin: tempat menghubungi pemilik portofolio. Bentuknya dibuat di Blender (blender/telepon.blend).
import * as THREE from 'three';
import { loadSet, mesh } from './assets.js';
import { makeBulbs, makeCanvas } from './kit.js';
import { letters } from './letters.js';

const PHONE = { at: [0.02, 1.42, -0.6], size: 1.5 }; // sedikit lebih besar dari aslinya supaya rinciannya terlihat
const REST = [-0.106, 0.104, 0.196]; // letak gagang di badan telepon

// Angka di atas tombol, latarnya tembus pandang
const digits = () =>
  makeCanvas(600, 760, (ctx, w, h) => {
    ctx.fillStyle = '#26303a';
    ctx.font = '700 104px "Atkinson Hyperlegible", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [...'123456789*0#'].forEach((key, i) => ctx.fillText(key, ((i % 3) + 0.5) * (w / 3), (Math.floor(i / 3) + 0.54) * (h / 4)));
  });

export async function createPhoneBooth() {
  const set = await loadSet('telepon');
  const group = new THREE.Group();
  group.position.set(14.5, 0, -11);
  group.rotation.y = 1.42;
  const booth = set.get('bilik');
  group.add(mesh(booth, { far: 24 }), mesh(set.get('bilik_kaca')));
  group.add(makeBulbs(booth.info.bohlam.map(([x, y, z], i) => ({ p: [x, z, -y], s: 0.2, k: i / 5, v: 2.6 })).concat({ p: [0, 2.24, 0], c: '#ffe3ac', s: 0.7 })));

  const sign = letters('TELEPON UMUM', 1.24, 0.21, { depth: 0.03, color: '#1d4f96', round: 0.006, slack: 0.0008 });
  for (let i = 0; i < 4; i++) {
    const side = mesh(sign, { shadow: false });
    side.matrix.makeRotationY((i * Math.PI) / 2).multiply(new THREE.Matrix4().makeTranslation(0, 2.665, 0.803));
    group.add(side);
  }

  const phone = new THREE.Group();
  phone.position.set(...PHONE.at);
  phone.scale.setScalar(PHONE.size);
  const grip = new THREE.Group();
  grip.position.set(...REST);
  grip.add(mesh(set.get('gagang')));
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.164), new THREE.MeshBasicMaterial({ map: digits(), transparent: true, depthWrite: false }));
  keys.position.set(0.056, 0.0535, 0.1925);
  phone.add(mesh(set.get('pesawat')), grip, keys);
  group.add(phone);

  const lamp = new THREE.PointLight('#ffdca0', 0, 6, 1.5);
  lamp.position.set(0, 2.18, 0.2);
  group.add(lamp);

  let time = 0;
  return {
    group,
    lamp,
    // Bilik, kubah, dan pintunya yang terbuka
    hit: [new THREE.BoxGeometry(1.9, 3, 1.9).translate(0, 1.5, 0), new THREE.SphereGeometry(0.74, 16, 8).translate(0, 2.95, 0), new THREE.BoxGeometry(0.2, 2.6, 0.95).translate(-1.05, 1.3, 1.35)],
    // Berdering: dua kali getar, lalu diam sebentar
    update(dt, still) {
      time += dt;
      const beat = time % 4;
      const ringing = !still && (beat < 0.7 || (beat > 1 && beat < 1.7));
      grip.rotation.z = ringing ? Math.sin(time * 62) * 0.05 : 0;
      grip.position.y = REST[1] + (ringing ? Math.abs(Math.sin(time * 31)) * 0.006 : 0);
    },
  };
}
