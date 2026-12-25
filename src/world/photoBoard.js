// Papan foto berlubang: wajah pemilik portofolio muncul di badan orang kuat.
// Pakai foto sendiri lewat content.js (foto: 'foto.jpg'), atau biarkan pengunjung yang nongol.
// Papan, bingkai, dan petinya dibuat di Blender (blender/telepon.blend).
import * as THREE from 'three';
import { loadSet, mesh } from './assets.js';
import { TAU, damp, makeBulbs, painting } from './kit.js';

const W = 3.6;
const H = 4.5;
const HOLE = { x: 0, y: 3.07, rx: 0.3, ry: 0.35 }; // meter, dari tengah bawah papan
const SIZE = 0.6; // papan digambar besar lalu dikecilkan seukuran papan foto sungguhan

export async function createPhotoBoard(photoUrl) {
  const group = new THREE.Group();
  group.position.set(-9, 0, 1.5);
  group.rotation.y = 0.3;
  group.scale.setScalar(SIZE);

  const outline = new THREE.Shape();
  const r = 0.34;
  outline.moveTo(-W / 2, 0);
  outline.lineTo(W / 2, 0);
  outline.lineTo(W / 2, H - r);
  outline.quadraticCurveTo(W / 2 - r, H - r, W / 2 - r, H);
  outline.lineTo(-W / 2 + r, H);
  outline.quadraticCurveTo(-W / 2 + r, H - r, -W / 2, H - r);
  outline.closePath();
  const hole = new THREE.Path();
  hole.absellipse(HOLE.x, HOLE.y, HOLE.rx, HOLE.ry, 0, TAU, true);
  outline.holes.push(hole);

  const LIFT = 0.45;
  const board = (await loadSet('telepon')).get('papan_foto');
  const picture = await painting('orang-kuat');
  const face = new THREE.ShapeGeometry(outline, 40);
  const uv = face.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / W + 0.5, uv.getY(i) / H);
  const front = new THREE.Mesh(
    face,
    new THREE.MeshStandardMaterial({ map: picture, emissiveMap: picture, emissive: '#fff', emissiveIntensity: 0.18, roughness: 0.55 }),
  );
  front.position.y = LIFT;
  front.receiveShadow = true;

  group.add(mesh(board), front, makeBulbs(board.info.bohlam.map(([x, y, z], i) => ({ p: [x, y, -z], s: 0.22, k: i / 4, v: 2.6 }))));

  // Wajah di balik lubang
  const head = new THREE.Group();
  head.position.set(HOLE.x, HOLE.y + LIFT, -0.2);
  group.add(head);
  if (photoUrl) {
    new THREE.TextureLoader().load(photoUrl, (photo) => {
      photo.colorSpace = THREE.SRGBColorSpace;
      const ratio = photo.image.width / photo.image.height;
      photo.repeat.set(Math.min(1, 1 / ratio), Math.min(1, ratio));
      photo.offset.set((1 - photo.repeat.x) / 2, 1 - photo.repeat.y);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(HOLE.ry + 0.08, 48), new THREE.MeshBasicMaterial({ map: photo }));
      disc.position.z = 0.1;
      head.add(disc);
    });
  }

  const lamp = new THREE.PointLight('#ffcb8a', 0, 6, 1.7);
  lamp.position.set(0.6, 5.4, 2.6);
  group.add(lamp);
  group.updateMatrixWorld(true);

  const local = new THREE.Vector3();
  let time = 0;
  let nod = 3;
  let person = null;
  const [turn, parent, around] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Euler()];
  return {
    group,
    lamp,
    hit: [new THREE.BoxGeometry(3.8, 5.1, 2.4).translate(0, 2.55, -1)],
    // Orangnya berdiri di atas peti, wajahnya tepat di lubang
    fill(model) {
      if (photoUrl) return;
      person = model;
      // Badannya condong ke depan: hanya wajah yang melewati lubang, perutnya tetap di belakang papan
      person.holder.scale.setScalar(0.98 / SIZE);
      person.holder.rotation.x = 0.42;
      person.pose(0);
      group.add(person.holder);
      group.updateMatrixWorld(true);
      const neck = group.worldToLocal(person.bone('kepala').getWorldPosition(new THREE.Vector3()));
      // Leher di bawah lubang dan rambut di belakang papan: wajahnya mengisi lubang tanpa ada yang menembus
      person.holder.position.set(HOLE.x - neck.x, HOLE.y + LIFT - neck.y - 0.27, -0.4 - neck.z);
    },
    // lookAt: titik di dunia yang dilirik wajahnya
    update(dt, lookAt) {
      if (photoUrl) return;
      group.worldToLocal(local.copy(lookAt)).sub(head.position);
      const t = damp(6, dt);
      head.rotation.y += (THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -0.6, 0.6) - head.rotation.y) * t;
      head.rotation.x += (THREE.MathUtils.clamp(-Math.atan2(local.y, Math.hypot(local.x, local.z)), -0.35, 0.15) - head.rotation.x) * t;
      nod = (nod + dt) % 6;
      head.rotation.z = Math.sin(nod * 1.05) * 0.04;
      if (!person) return;
      time += dt;
      person.pose(time);
      const bone = person.bone('kepala');
      person.holder.updateMatrixWorld(true);
      group.getWorldQuaternion(parent).invert().multiply(bone.parent.getWorldQuaternion(new THREE.Quaternion()));
      turn.setFromEuler(around.set(head.rotation.x * 0.45, head.rotation.y * 0.6, head.rotation.z * 0.75, 'YXZ'));
      person.gaze.set(-head.rotation.y * 0.12, -head.rotation.x * 0.12); // matanya melirik lebih jauh daripada kepalanya
      bone.quaternion.copy(parent.invert()).multiply(turn);
    },
  };
}
