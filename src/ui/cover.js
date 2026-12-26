// Foto pembuka: menggantikan pasar malam 3D kalau 3D-nya lama sekali siap atau tidak didukung.
// Papan di fotonya kosong; nama dan pekerjaan ditulis di sini supaya selalu mengikuti content.js.
import { fitText } from './fitText.js';

// Letak tulisan [kiri, atas, kanan, bawah] dalam piksel foto: muka dan punggung huruf timbul. edge: lebar alas gelapnya
const WIDE = { size: [1920, 1086], front: [687.2, 492.6, 1232.8, 595.4], back: [690.4, 495.3, 1229.6, 596.9], edge: 4.2, role: [774.3, 636.7, 1145.7, 669.4] };
const TALL = { size: [1080, 1200], front: [352.3, 481.6, 727.7, 552.6], back: [354.1, 483.1, 725.9, 553.5], edge: 2.9, role: [412.6, 580.7, 667.4, 603.2] };
const PLATE = '#8f2a22';

export function drawCover(canvas, { nama, peran }) {
  const tall = matchMedia('(max-width: 760px), (max-aspect-ratio: 9/10)');
  const ctx = canvas.getContext('2d');

  function write(text, [x0, y0, x1, y1], color, lines, edge = 0) {
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineWidth = edge * 2;
    fitText(ctx, text, x0, y0, x1 - x0, y1 - y0, lines, edge > 0);
  }
  function draw() {
    const { size, front, back, edge, role } = tall.matches ? TALL : WIDE;
    // Setajam layarnya, tidak lebih: kanvas yang terlalu besar memperlambat tampilan pertama
    const sharp = Math.max(canvas.clientWidth / size[0], canvas.clientHeight / size[1]) * window.devicePixelRatio;
    const scale = Math.min(2, Math.max(1, sharp));
    [canvas.width, canvas.height] = [Math.round(size[0] * scale), Math.round(size[1] * scale)];
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    const at = (t) => back.map((v, k) => v + (front[k] - v) * t);
    for (let i = 0; i <= 6; i++) write(nama, at(i / 12), PLATE, 2, edge);
    for (let i = 4; i < 12; i++) write(nama, at(i / 12), '#c9b48d', 2);
    write(nama, front, '#f8e8ca', 2);
    write(peran, role, '#c5392f', 1);
  }
  // Kalau hurufnya terlambat, nama ditulis dulu dengan huruf cadangan
  const late = setTimeout(draw, 1200);
  document.fonts.load('400 40px Caprasimo').catch(() => {}).then(() => {
    clearTimeout(late);
    draw();
  });
  tall.addEventListener('change', draw);
}
