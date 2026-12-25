// Menulis teks papan nama; dipakai oleh dunia 3D dan foto pembuka.
const signFont = (px) => `400 ${px}px Caprasimo, "Cooper Black", Georgia, serif`;

// Menulis teks sebesar mungkin di dalam kotak; nama panjang dipecah jadi dua baris. outline: ikut digambar garis tepinya. Hasilnya: ukuran huruf yang terpakai.
export function fitText(ctx, text, x, y, w, h, maxLines = 1, outline = false) {
  const words = text.trim().split(/\s+/);
  const layouts = [[words.join(' ')]];
  if (maxLines > 1) for (let i = 1; i < words.length; i++) layouts.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
  let best = { px: 0 };
  for (const lines of layouts) {
    ctx.font = signFont(100);
    const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
    const px = Math.min((w / widest) * 100, h / (lines.length * 0.98));
    if (px > best.px) best = { px, lines };
  }
  ctx.font = signFont(best.px);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  best.lines.forEach((line, i) => {
    const at = [x + w / 2, y + h / 2 + (i - (best.lines.length - 1) / 2) * best.px * 0.96 + best.px * 0.03];
    if (outline) ctx.strokeText(line, ...at);
    ctx.fillText(line, ...at);
  });
  return best.px;
}
