// Videotron di tengah bianglala: menayangkan hasil proyek yang karcisnya sedang dibaca.
import * as THREE from 'three';
import { mesh } from './assets.js';
import { TAU, clamp, fitText, makeBulbs, makeCanvas, smooth } from './kit.js';

const [W, H] = [10.8, 6.075]; // layar 16:9, dalam meter
const [PX, PY] = [1280, 720];
const FACE = 3.02; // jarak muka layar dari poros roda
const [CHANGE, HOLD] = [1.1, 5]; // detik: pergantian gambar, lama tayang saat tidak ada karcis yang dibaca

/* ---------- Tayangan ---------- */

const PALETTES = [
  { dark: '#5a1210', main: '#d8322a', soft: '#ffe9d2', pop: '#f8bf24', cool: '#1f8a86' },
  { dark: '#0f2f5c', main: '#2577d2', soft: '#e4f1fb', pop: '#ff8a24', cool: '#2fa35a' },
  { dark: '#0f4a40', main: '#1f9a86', soft: '#fff3d6', pop: '#f0568f', cool: '#8a4fc4' },
];

// Contoh tampilan selama proyek belum punya gambar sendiri
function sample(ctx, name, index) {
  const c = PALETTES[index % PALETTES.length];
  const card = (x, y, w, h, fill, r = 18) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const dot = (x, y, r, fill) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const title = (x, y, w, h, fill) => {
    ctx.fillStyle = fill;
    fitText(ctx, name, x, y, w, h, 2);
  };
  ctx.fillStyle = c.soft;
  ctx.fillRect(0, 0, PX, PY);

  if (index % 3 === 0) {
    // Situs: sampul besar dan tiga kartu
    ctx.fillStyle = c.main;
    ctx.fillRect(0, 0, PX, 440);
    ctx.fillStyle = 'rgb(255 255 255 / 0.09)';
    for (let i = 0; i < 24; i += 2) {
      ctx.beginPath();
      ctx.moveTo(960, 300);
      ctx.arc(960, 300, 1300, (i / 24) * TAU, ((i + 1) / 24) * TAU);
      ctx.fill();
    }
    dot(70, 58, 22, c.pop);
    for (let i = 0; i < 3; i++) card(760 + i * 140, 48, 104, 20, 'rgb(255 255 255 / 0.75)', 10);
    title(56, 118, 640, 190, '#fff8e6');
    card(66, 336, 220, 62, c.pop, 31);
    dot(960, 270, 128, '#fff8e6');
    dot(960, 270, 96, c.pop);
    dot(960, 270, 52, c.dark);
    [c.pop, c.cool, c.dark].forEach((fill, i) => {
      card(56 + i * 400, 392 + 60, 368, 236, '#ffffff');
      card(72 + i * 400, 468, 336, 128, fill, 12);
      dot(140 + i * 400, 532, 34, 'rgb(255 255 255 / 0.85)');
      card(72 + i * 400, 614, 250, 20, c.dark, 10);
      card(72 + i * 400, 646, 170, 16, '#cfc6ba', 8);
    });
  } else if (index % 3 === 1) {
    // Dasbor: menu samping, grafik garis, batang, dan donat
    ctx.fillStyle = c.dark;
    ctx.fillRect(0, 0, 230, PY);
    dot(115, 88, 38, c.pop);
    for (let i = 0; i < 5; i++) card(38, 176 + i * 74, 154, 44, i === 1 ? c.main : 'rgb(255 255 255 / 0.14)', 12);
    title(270, 34, 720, 104, c.dark);
    card(270, 160, 640, 290, '#ffffff');
    const line = Array.from({ length: 9 }, (_, i) => [310 + i * 70, 400 - i * 17 - Math.sin(i * 1.7) * 34]);
    ctx.beginPath();
    line.forEach((p) => ctx.lineTo(...p));
    ctx.lineTo(870, 430);
    ctx.lineTo(310, 430);
    ctx.fillStyle = 'rgb(37 119 210 / 0.22)';
    ctx.fill();
    ctx.beginPath();
    line.forEach((p) => ctx.lineTo(...p));
    ctx.lineWidth = 9;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = c.main;
    ctx.stroke();
    line.forEach(([x, y]) => dot(x, y, 11, c.pop));
    card(940, 160, 300, 290, '#ffffff');
    [[0, 0.46, c.main], [0.46, 0.76, c.pop], [0.76, 1, c.cool]].forEach(([a, b, fill]) => {
      ctx.beginPath();
      ctx.arc(1090, 305, 82, a * TAU, b * TAU);
      ctx.lineWidth = 46;
      ctx.strokeStyle = fill;
      ctx.stroke();
    });
    card(270, 480, 970, 206, '#ffffff');
    for (let i = 0; i < 14; i++) {
      const h = 52 + 92 * Math.abs(Math.sin(i * 0.9 + 0.6));
      card(306 + i * 66, 664 - h, 42, h, i % 4 === 2 ? c.pop : c.main, 8);
    }
  } else {
    // Aplikasi HP: tiga layar berdampingan
    ctx.fillStyle = c.main;
    ctx.fillRect(0, 0, PX, PY);
    dot(1010, 380, 420, 'rgb(255 255 255 / 0.12)');
    dot(1010, 380, 300, 'rgb(255 255 255 / 0.12)');
    title(56, 190, 500, 260, '#fff8e6');
    card(66, 486, 240, 66, c.pop, 33);
    [[650, 130, 0.9, c.cool], [1050, 130, 0.9, c.pop], [830, 60, 1.12, c.dark]].forEach(([x, y, s, fill]) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      card(0, 0, 250, 510, '#1c1c22', 38);
      card(12, 12, 226, 486, '#fffaf0', 28);
      card(12, 12, 226, 170, fill, 28);
      dot(125, 98, 44, 'rgb(255 255 255 / 0.9)');
      for (let i = 0; i < 4; i++) {
        dot(48, 226 + i * 62, 19, i % 2 ? c.main : c.pop);
        card(80, 212 + i * 62, 132, 12, c.dark, 6);
        card(80, 234 + i * 62, 92, 10, '#cfc6ba', 5);
      }
      ctx.restore();
    });
  }
}

// Gambar atau video dari content.js dipotong pas selebar layar
function fill(ctx, media, w, h) {
  const zoom = Math.max(PX / w, PY / h);
  ctx.drawImage(media, (PX - w * zoom) / 2, (PY - h * zoom) / 2, w * zoom, h * zoom);
}

const missing = (file) => console.warn(`Tayangan "${file}" tidak ditemukan. Taruh filenya di folder public/.`);

function makeSlide({ nama, tayangan }, index) {
  const texture = makeCanvas(PX, PY, (ctx) => sample(ctx, nama, index));
  const ctx = texture.image.getContext('2d');
  if (!tayangan) return { texture };
  if (/\.(mp4|webm)$/i.test(tayangan)) {
    const video = Object.assign(document.createElement('video'), { src: tayangan, crossOrigin: 'anonymous', muted: true, loop: true, playsInline: true, preload: 'metadata' });
    const draw = () => {
      fill(ctx, video, video.videoWidth, video.videoHeight);
      texture.needsUpdate = true;
    };
    video.onloadeddata = draw; // gambar pertama tetap tampil walau browser menolak memutar video
    video.onerror = () => missing(tayangan);
    return {
      texture,
      play: () => video.play().catch(() => {}),
      pause: () => video.pause(),
      update: () => video.readyState >= 2 && !video.paused && draw(),
    };
  }
  const image = new Image();
  image.onload = () => {
    fill(ctx, image, image.naturalWidth, image.naturalHeight);
    texture.needsUpdate = true;
  };
  image.onerror = () => missing(tayangan);
  image.crossOrigin = 'anonymous';
  image.src = tayangan;
  return { texture };
}

/* ---------- Layar LED ---------- */

const ledMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: { uFrom: { value: null }, uTo: { value: null }, uMix: { value: 1 } },
    toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uFrom, uTo;
      uniform float uMix;
      varying vec2 vUv;
      const vec2 LEDS = vec2(320.0, 180.0);
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        // Berganti gambar modul demi modul, dari kiri ke kanan
        vec2 module = floor(vUv * vec2(16.0, 9.0));
        float start = module.x / 16.0 * 0.5 + hash(module) * 0.25;
        float t = smoothstep(start, start + 0.25, uMix);
        vec3 color = t < 0.5 ? texture2D(uFrom, vUv).rgb : texture2D(uTo, vUv).rgb;
        color *= 0.12 + 0.88 * abs(t * 2.0 - 1.0);
        // Titik-titik LED baru terlihat dari dekat
        float near = smoothstep(0.5, 0.16, fwidth(vUv.x) * LEDS.x);
        float led = smoothstep(0.52, 0.3, length(fract(vUv * LEDS) - 0.5)) * 1.55;
        gl_FragColor = vec4(color * mix(1.0, led, near), 1.0);
        #include <colorspace_fragment>
      }`,
  });

/* ---------- Merakit ---------- */

// frame: rangka layar buatan Blender; letak bohlamnya ikut tersimpan di sana
export function createVideotron(projects, frame) {
  const slides = projects.map(makeSlide);
  const group = new THREE.Group();
  group.position.z = FACE;
  group.add(mesh(frame, { far: 40 }), makeBulbs(frame.info.bohlam.map((p, i) => ({ p, s: 0.46, k: i / 6, v: 3 }))));

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(W, H), ledMaterial());
  screen.position.z = 0.03;
  group.add(screen);
  const { uFrom, uTo, uMix } = screen.material.uniforms;
  uFrom.value = uTo.value = slides[0].texture;

  let on = 0;
  let clock = CHANGE; // tayangan pertama langsung utuh
  slides[0].play?.();

  return {
    group,
    // wanted: nomor proyek yang sedang dibaca, atau -1 untuk berganti sendiri
    update(dt, wanted, still) {
      clock += dt;
      const next = wanted >= 0 ? wanted : clock > HOLD ? (on + 1) % slides.length : on;
      if (next !== on && clock > CHANGE) {
        slides[on].pause?.();
        uFrom.value = slides[on].texture;
        uTo.value = slides[next].texture;
        slides[next].play?.();
        on = next;
        clock = 0;
      }
      uMix.value = still ? 1 : smooth(clamp(clock / CHANGE));
      slides[on].update?.();
    },
  };
}
