import { content } from './content.js';
import { createAudio } from './audio.js';
import { drawCover } from './ui/cover.js';
import { STOPS } from './ui/sections.js';

const root = document.documentElement;
const main = document.querySelector('main');
const canvas = document.querySelector('#fair');
const leave = document.querySelector('.leave');
const loading = document.querySelector('.loading');
const soundButton = document.querySelector('.bar__sound');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Diunduh selagi halamannya disusun
const worldScript = window.WebGL2RenderingContext ? import('./world/index.js') : Promise.reject(new Error('Browser ini tidak mendukung WebGL 2'));
worldScript.catch(() => {}); // dilaporkan oleh startWorld

drawCover(document.querySelector('.cover canvas'), content);

/* ---------- Posisi gulir -> perhentian (0..4) ---------- */

const sections = STOPS.map(({ id }) => document.getElementById(id));
const links = [...document.querySelectorAll('.bar nav a')];
const projectCount = Math.min(10, content.proyek.length);
let marks = [];
let spots = []; // setiap bagian halaman, dan setiap proyek
let place = { index: 0, part: 0 }; // bagian yang sedang dilihat, dan seberapa jauh di dalamnya

function measure() {
  const view = window.innerHeight;
  marks = sections.map((section) => {
    const start = section.offsetTop;
    return { start, end: Math.max(start, start + section.offsetHeight - view) };
  });
  spots = [...main.querySelectorAll('.stop:not(.stop--list), .project')].map((part) => {
    const { top, height } = part.getBoundingClientRect();
    return { start: top + window.scrollY, height };
  });
}

function readScroll() {
  const y = window.scrollY;
  let stop = marks.length - 1;
  for (let i = 0; i < marks.length; i++) {
    if (y > marks[i].end) continue;
    stop = y >= marks[i].start || i === 0 ? i : i - 1 + (y - marks[i - 1].end) / (marks[i].start - marks[i - 1].end);
    break;
  }
  const project = Math.min(projectCount - 1, Math.max(0, (y - marks[3].start) / window.innerHeight));
  return { stop, project };
}

let current = -1;
function markNav(stop) {
  const index = Math.round(stop);
  if (index === current) return;
  current = index;
  for (const link of links) {
    if (link.dataset.stop === STOPS[index].id) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}

/* ---------- Area tombol HP ----------
   Pada navigasi tiga tombol, Chrome di Android tidak mengizinkan website menggambar di belakang tombolnya.
   Area itu diisi warna dasar halaman, jadi warnanya disamakan dengan jalan bata di tepi bawah adegan, untuk tiap perhentian */
const GROUND = [
  [210, 142, 111],
  [214, 144, 108],
  [210, 132, 102],
  [210, 129, 96],
  [170, 104, 84],
];
const CABIN = [230, 202, 179];

let edge = '';
function paintEdge(stop, riding) {
  const at = Math.round(Math.min(4, Math.max(0, stop || 0)) * 8) / 8;
  const from = Math.min(GROUND.length - 2, Math.floor(at));
  const mix = GROUND[from].map((value, i) => Math.round(value + (GROUND[from + 1][i] - value) * (at - from)));
  const color = `rgb(${(riding ? CABIN : mix).join(' ')})`;
  if (color !== edge) document.body.style.backgroundColor = edge = color;
}

measure();
new ResizeObserver(measure).observe(main);
addEventListener(
  'scroll',
  () => {
    const index = Math.max(0, spots.findLastIndex(({ start }) => start <= window.scrollY + 1));
    place = { index, part: (window.scrollY - spots[index].start) / spots[index].height };
    markNav(readScroll().stop);
  },
  { passive: true },
);
markNav(readScroll().stop);

/* ---------- Layar penuh di HP ---------- */

// Tinggi layar berubah saat layar penuh dibuka, ditutup, atau HP dimiringkan. Pengunjung tetap di bagian yang sama
let goal = null; // bagian yang sedang dituju selagi layarnya masih berubah ukuran

addEventListener('resize', () => {
  const before = spots[place.index];
  measure();
  if (goal) return goal.scrollIntoView();
  const { start, height } = spots[place.index];
  if (Math.abs(start - before.start) + Math.abs(height - before.height) > 1) window.scrollTo({ top: start + place.part * height, behavior: 'instant' });
});
addEventListener('pointerdown', () => (goal = null), { capture: true });

const phone = matchMedia('(hover: none) and (pointer: coarse)');

// Browser hanya mengizinkan layar penuh dari ketukan. iPhone tidak mendukungnya, jadi di sana cukup menggulir
async function enter() {
  goal = sections[1];
  if (phone.matches && document.fullscreenEnabled && !document.fullscreenElement) {
    const opened = root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    await Promise.race([opened, new Promise((done) => setTimeout(done, 1000))]);
  }
  goal?.scrollIntoView();
  setTimeout(() => (goal = null), 1500);
}

document.querySelector('.stop--gate .push').addEventListener('click', (event) => {
  if (!phone.matches) return;
  event.preventDefault();
  enter();
});

/* ---------- Suara ---------- */

const audio = createAudio();
let played = false; // sekali menyala, selanjutnya hanya pengunjung yang mengatur musiknya

function setSound(on) {
  audio.play(on);
  soundButton.setAttribute('aria-pressed', on);
  played ||= on;
}

soundButton.addEventListener('click', () => setSound(!audio.on));

// Musik menyala begitu layar loading terbuka. Kebanyakan browser menahan bunyi sampai pengunjung mengetuk, mengklik,
// atau menekan tombol, jadi layar loading mengajaknya mengetuk. Tanpa itu, musiknya mulai pada sentuhan pertama setelahnya
const caption = loading.querySelector('p');
const preparing = caption.textContent;
let touched = false;

const FIRST_TOUCH = ['touchend', 'mousedown', 'click', 'keydown'];
function firstTouch(event) {
  if (navigator.userActivation?.hasBeenActive === false || event.ctrlKey || event.altKey || event.metaKey) return; // menggeser layar tidak dihitung
  touched = true;
  audio.unlock().then(() => FIRST_TOUCH.forEach((type) => removeEventListener(type, firstTouch)));
  caption.textContent = preparing;
  if (root.classList.contains('is-loading') || played || soundButton.contains(event.target)) return; // tombol musiknya menyalakan sendiri
  setSound(true);
}
for (const type of FIRST_TOUCH) addEventListener(type, firstTouch);

// Dicoba dengan suara kosong sejak halaman dibuka, karena menyiapkan suara bisa butuh setengah detik
const SILENCE = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAAAA';
const soundAllowed = new Audio(SILENCE).play().then(() => true, () => false);
soundAllowed.then((allowed) => {
  if (!allowed && !touched) caption.textContent = phone.matches ? 'Ketuk layar untuk musik' : 'Klik di mana saja untuk musik';
});

// Layar loading terbuka saat 3D siap, atau setelah 15 detik di internet lambat (lihat index.html)
const opened = new Promise((done) => {
  if (!root.classList.contains('is-loading')) return done();
  new MutationObserver((_, watcher) => {
    if (root.classList.contains('is-loading')) return;
    watcher.disconnect();
    done();
  }).observe(root, { attributeFilter: ['class'] });
});
opened.then(async () => {
  const allowed = touched || navigator.userActivation?.hasBeenActive || (await soundAllowed);
  if (allowed && !played) setSound(true);
});

/* ---------- Layar loading ---------- */

loading.addEventListener('wheel', (event) => event.preventDefault(), { passive: false }); // halaman di baliknya jangan ikut bergulir
const bulbs = [...loading.querySelectorAll('li')];
const showProgress = (part) => bulbs.forEach((bulb, i) => i <= part * bulbs.length && bulb.classList.add('is-lit'));
showProgress(0);

function openFair() {
  clearTimeout(window.loadingLimit);
  root.classList.remove('is-loading');
}

/* ---------- Dunia 3D ---------- */

startWorld().catch((error) => {
  // Tanpa WebGL halaman tetap bisa dibaca seperti biasa, dengan foto pembuka
  console.warn('Tampilan 3D tidak tersedia:', error);
  root.classList.remove('has-3d', 'is-loading');
});

async function startWorld() {
  const { createWorld } = await worldScript;
  // Layar loading tampil dulu, karena menyiapkan WebGL menahan layar sekitar setengah detik
  await Promise.race([new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))), new Promise((done) => setTimeout(done, 300))]);
  const world = await createWorld({ canvas, content, reduced, onBurst: () => audio.pop(), onProgress: showProgress });
  if (import.meta.env.DEV) window.__fair = world;

  const resize = () => {
    measure();
    world.resize(window.innerWidth, canvas.clientHeight);
  };
  resize();
  addEventListener('resize', resize);
  world.jump(readScroll().stop);
  await world.prepare();

  const rideButton = document.querySelector('[data-ride]');
  function setRide(on) {
    world.ride(on);
    root.classList.toggle('is-riding', on);
    leave.hidden = !on;
    (on ? leave : rideButton).focus({ preventScroll: true });
  }
  rideButton.addEventListener('click', () => setRide(true));
  leave.addEventListener('click', () => setRide(false));
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && world.state.riding) setRide(false);
  });

  pointerControls(world);

  let last = performance.now();
  let ringIn = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const ms = Math.max(0, now - last);
    last = now;
    const { stop, project } = readScroll();
    world.state.target = stop;
    world.state.project = project;
    paintEdge(stop, world.state.riding);
    if (world.render(ms) && world.state.riding) setRide(false);
    if (stop > 3.8 && (ringIn -= ms) < 0) {
      ringIn = 9000;
      audio.ring();
    }
  }
  requestAnimationFrame(frame);
  root.classList.add('has-3d');
  requestAnimationFrame(() => requestAnimationFrame(openFair));
  canvas.addEventListener('webglcontextlost', () => root.classList.remove('has-3d'));
  canvas.addEventListener('webglcontextrestored', () => root.classList.add('has-3d'));
}

function pointerControls(world) {
  let drag = null;
  let tapped = false;
  const ndc = (event) => [(event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / canvas.clientHeight) * 2];

  addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse' || drag) world.pointer.set(...ndc(event));
    if (drag) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      if (world.state.riding) world.lookAround(dx * 0.004, dy * 0.003);
      else if (Math.abs(world.progress() - 2) < 0.4) world.spinCarousel(dx * 0.012);
    } else if (event.target === canvas) {
      const hit = world.pick(...ndc(event));
      const spinning = Math.abs(world.progress() - 2) < 0.4 && hit === 2;
      canvas.style.cursor = world.state.riding || spinning ? 'grab' : hit >= 0 && hit !== current ? 'pointer' : '';
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    drag = { x: event.clientX, y: event.clientY, moved: 0 };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointerup', () => {
    tapped = drag?.moved < 8;
    drag = null;
  });
  // Baru di peristiwa click browser mengizinkan layar penuh
  canvas.addEventListener('click', (event) => {
    if (!tapped || world.state.riding) return;
    const at = ndc(event);
    const hit = world.pick(...at);
    if (hit < 0) world.fireworkAt(...at);
    else if (hit !== current) sections[hit].scrollIntoView();
    else if (hit === 0) enter(); // mengetuk gerbang berarti masuk
  });
  canvas.addEventListener('pointercancel', () => (drag = null));
}
