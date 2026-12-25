// Jalur kamera: lima perhentian yang dilalui saat halaman digulir.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// at: posisi kamera, to: titik yang dilihat, far: kelipatan jarak di layar tegak (HP),
// side: geser wahana ke kanan (+) atau kiri (-) agar tidak tertutup karcis,
// wide: sudut pandang lebih lebar, via: titik antara menuju perhentian berikutnya
const STOPS = [
  { at: V(0, 2.5, 34.2), to: V(0, 5.7, 14), far: 1.24, side: 0, via: [V(0, 2.6, 17.5)] },
  { at: V(-7.4, 1.85, 6.9), to: V(-9, 1.95, 1.5), far: 1.14, side: 0.17, via: [V(-1.6, 2.7, 9.6)] },
  { at: V(2.5, 2.8, 10.6), to: V(9.5, 4.3, -3), far: 1.1, side: -0.19, via: [] },
  { at: V(3.4, 4.2, 9), to: V(-4, 11, -17), far: 1.08, side: 0.185, wide: 1.13, via: [V(11.5, 7.2, 8.5), V(19.2, 7.6, 1)] },
  { at: V(20.1, 1.8, -11.75), to: V(14.5, 2.12, -11), far: 1.05, side: -0.2, via: [] },
];

const RIDE_IN = 1.8; // detik berpindah ke kursi gondola

const upright = matchMedia('(max-width: 760px), (max-aspect-ratio: 9/10)'); // sama dengan @media di style.css

export function createRig(camera) {
  let legs = [];
  let stops = [];
  let size = { w: 1, h: 1 };
  let tall = false;
  let fov = 42;
  let progress = 0;
  let riding = false;
  let rideMix = 0;
  const look = { yaw: 0, pitch: 0, yawTo: 0, pitchTo: 0 };
  const sway = new THREE.Vector2();

  const pos = V(0, 0, 0);
  const to = V(0, 0, 0);
  const right = V(0, 0, 0);
  const seat = V(0, 0, 0);
  const walkTurn = new THREE.Quaternion();
  const rideTurn = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');

  function resize(w, h) {
    size = { w, h };
    tall = upright.matches;
    camera.aspect = w / h;
    // Di layar yang kurang lebar pandangannya dibuka, supaya tepi kiri dan kanannya tetap seluas di layar lebar
    fov = tall ? 64 : Math.max(42, THREE.MathUtils.radToDeg(2 * Math.atan(0.643 / camera.aspect)));
    stops = STOPS.map((stop) => ({ ...stop, at: tall ? stop.at.clone().sub(stop.to).multiplyScalar(stop.far).add(stop.to).setY(stop.at.y) : stop.at }));
    legs = stops.slice(0, -1).map((stop, i) => new THREE.CatmullRomCurve3([stop.at, ...stop.via, stops[i + 1].at], false, 'centripetal'));
  }

  return {
    resize,
    get progress() {
      return progress;
    },
    jump(p) {
      progress = Number.isFinite(p) ? p : 0;
    },
    drag(dx, dy) {
      look.yawTo = clamp(look.yawTo + dx, -1.9, 1.9);
      look.pitchTo = clamp(look.pitchTo + dy, -0.9, 0.6);
    },
    setRiding(value) {
      riding = value;
      if (value) look.yaw = look.pitch = look.yawTo = look.pitchTo = 0;
    },

    update(dt, target, pointer, wheel, reduced) {
      if (!Number.isFinite(target)) target = progress; // halaman belum selesai ditata
      if (reduced) progress = Math.round(target);
      else {
        const step = (target - progress) * damp(4.5, dt);
        progress += clamp(step, -1.15 * dt, 1.15 * dt);
        if (Math.abs(target - progress) < 0.0004) progress = target;
      }

      const i = Math.min(stops.length - 2, Math.floor(progress));
      const t = smooth(progress - i);
      legs[i].getPointAt(t, pos);
      to.copy(stops[i].to).lerp(stops[i + 1].to, t);

      // Kamera sedikit mengikuti kursor supaya kedalamannya terasa
      if (!reduced) {
        sway.lerp(pointer, damp(2.5, dt));
        right.copy(to).sub(pos).cross(camera.up).normalize();
        pos.addScaledVector(right, sway.x * 0.35).setY(pos.y + sway.y * 0.18);
      }

      camera.position.copy(pos);
      camera.lookAt(to);
      camera.fov = fov * lerp(stops[i].wide ?? 1, stops[i + 1].wide ?? 1, t);

      rideMix = clamp(rideMix + (riding ? dt : -dt) / (reduced ? 0.01 : RIDE_IN));
      const mix = smooth(rideMix);
      wheel.showInside(mix > 0.5);
      if (mix > 0) {
        camera.fov = lerp(camera.fov, tall ? 74 : 58, mix);
        look.yaw += (look.yawTo - look.yaw) * damp(6, dt);
        look.pitch += (look.pitchTo - look.pitch) * damp(6, dt);
        walkTurn.copy(camera.quaternion);
        euler.set(lerp(-0.05, -0.3, wheel.height()) + look.pitch, wheel.heading + Math.PI + look.yaw, 0);
        rideTurn.setFromEuler(euler);
        camera.position.lerp(wheel.seat(seat, tall ? 0.36 : 0), mix); // di HP condong ke depan supaya atapnya tidak menutupi pemandangan
        camera.quaternion.slerpQuaternions(walkTurn, rideTurn, mix);
      }

      const { w, h } = size;
      const side = lerp(stops[i].side, stops[i + 1].side, t) * (1 - mix);
      // Di HP karcis ada di bawah, jadi wahana digeser ke atas (kecuali di gerbang)
      const lift = lerp(0.07, 0.22, clamp(progress)) * (1 - mix);
      if (tall) camera.setViewOffset(w, h, 0, lift * h, w, h);
      else camera.setViewOffset(w, h, -side * w, 0, w, h);
      camera.updateMatrixWorld();
    },
  };
}
