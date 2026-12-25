import { content } from './content.js';
import { createAudio } from './audio.js';
import { drawCover } from './ui/cover.js';
import { renderNav, renderSections, STOPS } from './ui/sections.js';

const root = document.documentElement;
const main = document.querySelector('main');
const canvas = document.querySelector('#fair');
const leave = document.querySelector('.leave');
const soundButton = document.querySelector('.bar__sound');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Diunduh selagi halamannya disusun
const worldScript = window.WebGL2RenderingContext ? import('./world/index.js') : Promise.reject(new Error('Browser ini tidak mendukung WebGL 2'));
worldScript.catch(() => {}); // dilaporkan oleh startWorld

drawCover(document.querySelector('.cover canvas'), content);
renderNav(content);
renderSections(main, content);

/* ---------- Posisi gulir -> perhentian (0..4) ---------- */

const sections = STOPS.map(({ id }) => document.getElementById(id));
const links = [...document.querySelectorAll('.bar nav a')];
const projectCount = Math.min(10, content.proyek.length);
let marks = [];

function measure() {
  const view = window.innerHeight;
  marks = sections.map((section) => {
    const start = section.offsetTop;
    return { start, end: Math.max(start, start + section.offsetHeight - view) };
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

measure();
new ResizeObserver(measure).observe(main);
addEventListener('scroll', () => markNav(readScroll().stop), { passive: true });
markNav(readScroll().stop);

/* ---------- Suara ---------- */

const audio = createAudio();
soundButton.addEventListener('click', () => {
  soundButton.setAttribute('aria-pressed', audio.toggle());
});

/* ---------- Dunia 3D ---------- */

startWorld().catch((error) => {
  // Tanpa WebGL halaman tetap bisa dibaca seperti biasa
  console.warn('Tampilan 3D tidak tersedia:', error);
  root.classList.remove('has-3d');
});

async function startWorld() {
  const { createWorld } = await worldScript;
  // Foto pembuka tampil dulu, karena menyiapkan WebGL menahan layar sekitar setengah detik
  await Promise.race([new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))), new Promise((done) => setTimeout(done, 300))]);
  const world = await createWorld({ canvas, content, reduced, onBurst: () => audio.pop() });
  if (import.meta.env.DEV) window.__fair = world;

  const resize = () => {
    measure();
    world.resize(window.innerWidth, window.innerHeight);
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
    if (world.render(ms) && world.state.riding) setRide(false);
    if (stop > 3.8 && (ringIn -= ms) < 0) {
      ringIn = 9000;
      audio.ring();
    }
  }
  requestAnimationFrame(frame);
  root.classList.add('has-3d');
  canvas.addEventListener('webglcontextlost', () => root.classList.remove('has-3d'));
  canvas.addEventListener('webglcontextrestored', () => root.classList.add('has-3d'));
}

function pointerControls(world) {
  let drag = null;
  const ndc = (event) => [(event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2];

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
  canvas.addEventListener('pointerup', (event) => {
    const click = drag && drag.moved < 8;
    drag = null;
    if (!click || world.state.riding) return;
    const at = ndc(event);
    const hit = world.pick(...at);
    if (hit < 0) world.fireworkAt(...at);
    else if (hit !== current) sections[hit].scrollIntoView();
    else if (hit === 0) sections[1].scrollIntoView(); // mengetuk gerbang berarti masuk
  });
  canvas.addEventListener('pointercancel', () => (drag = null));
}
