// Para tokoh dari Blender: rangka, gerakan, kedipan, dan arah pandang.
// Gerakan ditulis sebagai sudut di gerak.json dan dipakai bersama oleh semua tokoh, tua maupun muda.
import * as THREE from 'three';
import { levels, material } from './assets.js';
import { clamp } from './kit.js';
import moves from '../assets/blender/gerak.json';

const BONES = ['pinggul', 'perut', 'dada', 'leher', 'kepala', 'rahang', 'kelopak', 'lengan_ki', 'hasta_ki', 'tangan_ki', 'lengan_ka', 'hasta_ka', 'tangan_ka', 'paha_ki', 'betis_ki', 'kaki_ki', 'paha_ka', 'betis_ka', 'kaki_ka'];
const PARENT = [-1, 0, 1, 2, 3, 4, 4, 2, 7, 8, 2, 10, 11, 0, 13, 14, 0, 16, 17];
const LIMBS = ['lengan', 'siku', 'hasta', 'tangan', 'paha', 'lutut', 'kaki'];
const RAD = Math.PI / 180;
const FAR = 17; // meter; lebih jauh dari ini memakai tubuh yang lebih ringan. Barisan depan saat pembuka berjarak 14-15 meter
const [X, Y, Z] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
const BONE = Object.fromEntries(BONES.map((name, i) => [name, i]));

/* ---------- Dari sudut ke putaran tulang ---------- */

// Nilai sebuah saluran pada saat t (0..1), dihaluskan dan bersambung di ujungnya.
// calm: gerak melambat dulu sebelum berbalik atau berhenti, seperti orang berdiri; langkah kaki tidak memakainya
function value(keys, t, calm) {
  if (!keys) return [0, 0, 0];
  const n = keys.length;
  if (n === 1) return keys[0].slice(1);
  let i = keys.findLastIndex((key) => key[0] <= t);
  if (i < 0) i = n - 1;
  const key = (k) => keys[((k % n) + n) % n];
  const time = (k) => key(k)[0] + Math.floor(k / n);
  if (t < keys[0][0]) t += 1;
  const [t0, t1, t2, t3] = [time(i - 1), time(i), time(i + 1), time(i + 2)];
  const s = (t - t1) / (t2 - t1);
  const [s2, s3] = [s * s, s * s * s];
  return key(i).slice(1).map((b, k) => {
    const [a, c, d] = [key(i - 1)[k + 1], key(i + 1)[k + 1], key(i + 2)[k + 1]];
    const m1 = calm && (b - a) * (c - b) <= 0 ? 0 : ((c - a) / (t2 - t0)) * (t2 - t1);
    const m2 = calm && (c - b) * (d - c) <= 0 ? 0 : ((d - b) / (t3 - t1)) * (t2 - t1);
    return (2 * s3 - 3 * s2 + 1) * b + (s3 - 2 * s2 + s) * m1 + (3 * s2 - 2 * s3) * c + (s3 - s2) * m2;
  });
}

const turn = (axis, degrees) => new THREE.Quaternion().setFromAxisAngle(axis, degrees * RAD);
const chain = (...turns) => turns.reduce((all, next) => all.multiply(next), new THREE.Quaternion());
const HANG = 48; // dari pose istirahat ke lengan yang menggantung lurus

function rotations(clip, t) {
  const at = (name, when = t) => value(clip[name], when, !clip.langkah);
  const side = (name, s) => (clip.cermin ? at(`${name}_ki`, s > 0 ? t : (t + 0.5) % 1) : at(`${name}_${s > 0 ? 'ki' : 'ka'}`));
  const result = BONES.map(() => new THREE.Quaternion());
  for (const name of ['pinggul', 'perut', 'dada', 'leher', 'kepala']) {
    const [nod, yaw, roll = 0] = at(name);
    result[BONE[name]] = chain(turn(Y, yaw), turn(X, nod), turn(Z, roll));
  }
  result[BONE.rahang] = turn(X, at('rahang')[0]);
  for (const s of [1, -1]) {
    const end = s > 0 ? '_ki' : '_ka';
    const [arm, elbow, twist, hand, thigh, knee, foot] = LIMBS.map((name) => side(name, s));
    const hinge = X.clone().applyAxisAngle(Z, s * HANG * RAD);
    const along = new THREE.Vector3(s * Math.cos(42 * RAD), -Math.sin(42 * RAD), 0.17).normalize();
    result[BONE[`lengan${end}`]] = chain(turn(X, -arm[0]), turn(Z, s * arm[1]), turn(Y, s * (arm[2] ?? 0)), turn(Z, -s * HANG));
    result[BONE[`hasta${end}`]] = chain(turn(hinge, -elbow[0]), turn(along, (-s * twist[0]) / 2));
    result[BONE[`tangan${end}`]] = chain(turn(along, (-s * twist[0]) / 2), turn(Z, -s * hand[0]), turn(hinge, -(hand[1] ?? 0)));
    result[BONE[`paha${end}`]] = chain(turn(X, -thigh[0]), turn(Z, s * (thigh[1] ?? 0)), turn(Y, s * (thigh[2] ?? 0)));
    result[BONE[`betis${end}`]] = turn(X, knee[0]);
    result[BONE[`kaki${end}`]] = turn(X, -foot[0]);
  }
  return result;
}

// Tabel pose: [bingkai][tulang x 4] dan geseran pinggul
const tables = new Map();
function table(name) {
  if (!tables.has(name)) {
    const clip = moves[name];
    const frames = Math.max(64, Math.round(clip.lama * 12)); // pose yang dihitung di muka untuk satu putaran gerakan
    const turns = new Float32Array((frames + 1) * BONES.length * 4);
    const slides = new Float32Array((frames + 1) * 3);
    for (let f = 0; f <= frames; f++) {
      rotations(clip, (f % frames) / frames).forEach((q, b) => q.toArray(turns, (f * BONES.length + b) * 4));
      slides.set(value(clip.geser, (f % frames) / frames, !clip.langkah), f * 3);
    }
    tables.set(name, { frames, turns, slides, seconds: clip.lama, steps: clip.langkah });
  }
  return tables.get(name);
}

/* ---------- Tokoh ---------- */

const [quatA, quatB, spin, vector] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3()];
const [hip, reach, thigh, shin] = Array.from({ length: 4 }, () => new THREE.Vector3());
const euler = new THREE.Euler();
const LOOKING = [['leher', 0.35], ['kepala', 0.65]]; // pembagian putaran saat menoleh
const TOES = 9; // derajat; ujung kaki sedikit membuka ke luar

export function createPerson(item, { clip = 'diam', phase = 0, seconds, far = FAR } = {}) {
  const { sendi, tinggi, kaki, zona } = item.info;
  const holder = new THREE.Group();
  const bones = BONES.map((name) => Object.assign(new THREE.Bone(), { name }));
  const rest = BONES.map((name) => new THREE.Vector3(...sendi[name]));
  bones.forEach((bone, i) => {
    const up = PARENT[i];
    bone.position.copy(rest[i]);
    if (up >= 0) bones[up].add(bone.translateX(-rest[up].x).translateY(-rest[up].y).translateZ(-rest[up].z));
  });
  const look = material({ zones: zona, seconds });
  const body = new THREE.SkinnedMesh(item.geometry, look);
  const skeleton = new THREE.Skeleton(bones, rest.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
  holder.add(bones[0], body);
  body.bind(skeleton, item.matrix);
  body.castShadow = body.receiveShadow = true;
  // Batas untuk pemotongan pandangan: cukup longgar untuk tangan yang terangkat
  body.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, tinggi / 2, 0), tinggi * 0.75);
  levels(body, item, far);

  const person = { info: item.info, holder, body, look, height: tinggi, phase, blink: 0.2 + Math.random() * 3.4, gaze: look.userData.own.uGaze.value, glance: { yaw: 0, nod: 0, weight: 0 } };
  person.bone = (name) => bones[BONE[name]];
  person.play = (name) => {
    person.clip = name;
    person.table = table(name);
  };

  // Titik tapak di koordinat pergelangan: tumit dan bola kaki
  const soles = [15, 18].map((i) => [new THREE.Vector3(0, -rest[i].y, -0.03), new THREE.Vector3(0, -rest[i].y, rest[i].y * 1.45)]);
  const legs = [[13, 14, 15], [16, 17, 18]];
  const ground = () => {
    let low = Infinity;
    legs.forEach((leg, side) => {
      for (const point of soles[side]) {
        vector.copy(point);
        for (const i of [leg[2], leg[1], leg[0], 0]) vector.applyQuaternion(bones[i].quaternion).add(i ? bones[i].position : rest[0]);
        low = Math.min(low, vector.y);
      }
    });
    return low;
  };

  // Orang yang berdiri: telapak kakinya diam di tempat, dan lututnya menekuk sendiri saat pinggul bergeser
  const stance = legs.map(([up, mid, down], side) => {
    const out = turn(Y, (side ? -1 : 1) * TOES);
    const [upper, lower] = [rest[mid].clone().sub(rest[up]), rest[down].clone().sub(rest[mid])];
    return {
      bones: [bones[up], bones[mid], bones[down]],
      out,
      socket: rest[up].clone().sub(rest[0]),
      at: rest[down].clone().add(new THREE.Vector3((side ? -0.03 : 0.03) * kaki, 0, (side ? 0.13 : 0.05) * kaki)),
      front: Z.clone().applyQuaternion(out),
      a: upper.length(),
      b: lower.length(),
      upper: upper.normalize().applyQuaternion(out),
      lower: lower.normalize().applyQuaternion(out),
    };
  });
  const stand = () => {
    const [body] = bones;
    let top = Infinity; // pinggul setinggi mungkin selama kedua kaki masih sampai ke tanah
    for (const { socket, at, a, b } of stance) {
      hip.copy(socket).applyQuaternion(body.quaternion);
      const flat = (at.x - body.position.x - hip.x) ** 2 + (at.z - body.position.z - hip.z) ** 2;
      top = Math.min(top, at.y - hip.y + Math.sqrt(Math.max(0, (0.997 * (a + b)) ** 2 - flat)));
    }
    body.position.y = top;
    for (const { bones: [up, mid, down], out, socket, at, front, a, b, upper, lower } of stance) {
      hip.copy(socket).applyQuaternion(body.quaternion).add(body.position);
      reach.copy(at).sub(hip);
      const far = Math.min(reach.length(), a + b);
      reach.normalize();
      const bend = Math.min(1, (a * a + far * far - b * b) / (2 * a * far));
      thigh.copy(front).addScaledVector(reach, -front.dot(reach)).normalize().multiplyScalar(Math.sqrt(1 - bend * bend)).addScaledVector(reach, bend);
      shin.copy(at).sub(hip).addScaledVector(thigh, -a).normalize();
      quatA.setFromUnitVectors(upper, thigh).multiply(out);
      quatB.setFromUnitVectors(lower, shin).multiply(out);
      up.quaternion.copy(body.quaternion).invert().multiply(quatA);
      mid.quaternion.copy(quatA).invert().multiply(quatB);
      down.quaternion.copy(quatB).invert().multiply(out);
    }
  };

  // cycle: letak di dalam satu putaran gerakan (0..1)
  person.set = (cycle) => {
    const { frames, turns, slides, steps } = person.table;
    const f = (((cycle % 1) + 1) % 1) * frames;
    const i = Math.min(frames - 1, Math.floor(f));
    const t = f - i;
    for (let b = 0; b < BONES.length; b++) {
      quatA.fromArray(turns, (i * BONES.length + b) * 4);
      quatB.fromArray(turns, ((i + 1) * BONES.length + b) * 4);
      bones[b].quaternion.copy(quatA.slerp(quatB, t));
    }
    const slide = (k) => (slides[i * 3 + k] * (1 - t) + slides[(i + 1) * 3 + k] * t) * kaki;
    if (person.glance.weight > 0.001) { // menoleh: leher dan kepala meninggalkan geraknya sendiri menuju arah yang dilihat
      const { yaw, nod, weight } = person.glance;
      vector.copy(Z).applyQuaternion(quatA.copy(bones[0].quaternion).multiply(bones[1].quaternion).multiply(bones[2].quaternion));
      const left = clamp(yaw - Math.atan2(vector.x, vector.z), -1, 1); // dada sudah menghadap ke sebagian arahnya
      for (const [name, part] of LOOKING) bones[BONE[name]].quaternion.slerp(quatB.setFromEuler(euler.set(nod * part, left * part, 0, 'YXZ')), weight);
    }
    bones[0].position.set(rest[0].x + slide(0), rest[0].y + slide(1), rest[0].z + slide(2));
    if (steps) bones[0].position.y -= ground();
    else stand();
  };

  // time: detik. Napas dan kedipan berjalan sendiri, tidak serempak dengan orang di sebelahnya
  person.pose = (time, cycle = time / person.table.seconds + person.phase) => {
    person.set(cycle);
    const breath = 0.02 * Math.sin(time * (1.5 + ((phase * 1.7) % 0.4)) + phase * 6);
    bones[BONE.dada].quaternion.multiply(spin.setFromAxisAngle(X, -breath));
    bones[BONE.leher].quaternion.multiply(spin.setFromAxisAngle(X, breath));
    const dart = Math.sin(time * 0.9 + phase * 9) + Math.sin(time * 0.37 + phase * 5); // mata berpindah cepat, lalu diam sejenak
    if (time) person.gaze.x = 0.016 * Math.tanh(dart * 5) * (1 - person.glance.weight);
    const beat = (time + person.blink) % 3.7;
    const shut = beat < 0.16 ? Math.sin((beat / 0.16) * Math.PI) : 0;
    bones[BONE.kelopak].quaternion.setFromAxisAngle(X, shut * 82 * RAD);
  };
  person.play(clip);

  // Panjang langkah: sejauh apa kaki yang menapak mundur dalam satu putaran
  if (person.table.steps) {
    const ankle = (leg) => {
      vector.set(0, 0, 0);
      for (const i of [leg[2], leg[1], leg[0], 0]) vector.applyQuaternion(bones[i].quaternion).add(i ? bones[i].position : rest[0]);
      return vector.z;
    };
    person.set(0.03);
    const front = ankle(legs[0]);
    person.set(0.4);
    person.pace = (front - ankle(legs[0])) / 0.37;
  }
  person.pose(0);
  return person;
}
