import { languageName } from './constants';

// The place in the user's own order, or the rating when they haven't placed it
export const bestLabel = (m) => m.rank != null ? `#${m.rank}` : `★ ${m.rating}`;

// Drawn at the size of a phone story. Instagram covers the top and bottom with the account name and
// the reply box, so nothing important goes above 220 or below 1700.
const W = 1080;
const H = 1920;
const EDGE = 80;
const COLORS = { bg: '#0f0f0f', panel: '#1a1a1a', text: '#e8e8e8', muted: '#999', accent: '#e50914', gold: '#f5c518' };

const font = (size, weight = 400) => `${weight} ${size}px Inter, sans-serif`;

// A poster that can't be loaded becomes an empty box
const loadPoster = (url) => new Promise(resolve => {
  if (!url) return resolve(null);
  const img = new Image();
  img.crossOrigin = 'anonymous'; // without this the browser refuses to export the picture
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  // Its own address: the browser may have saved this poster while showing it on the page, and TMDB
  // sends that copy without permission to export it
  img.src = `${url}?picture`;
});

function write(ctx, text, x, y, { size, weight, color = COLORS.text, align = 'left', max = W - 2 * EDGE }) {
  ctx.font = font(size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  let line = String(text);
  while (line.length > 1 && ctx.measureText(line).width > max) line = `${line.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
  ctx.fillText(line, x, y);
  return ctx.measureText(line).width;
}

function drawPoster(ctx, img, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.clip();
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, y, w, h);
  if (img) {
    const scale = Math.max(w / img.width, h / img.height);
    ctx.drawImage(img, x + (w - img.width * scale) / 2, y + (h - img.height * scale) / 2, img.width * scale, img.height * scale);
  }
  ctx.restore();
}

export async function drawYearPicture(canvas, { review, people, name, site }) {
  const [posters] = await Promise.all([
    Promise.all(review.best.map(m => loadPoster(m.poster_url))),
    // The page may not have used every weight yet
    ...[400, 600, 700].map(weight => document.fonts?.load(font(40, weight)).catch(() => {}))
  ]);
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(0, 0, W, 12);

  const logo = write(ctx, 'kandittundo', EDGE, 150, { size: 40, weight: 700 });
  write(ctx, '?', EDGE + logo, 150, { size: 40, weight: 700, color: COLORS.accent });
  write(ctx, `${name}'s ${review.year}`, EDGE, 270, { size: 60, weight: 700 });

  const total = write(ctx, review.total, EDGE - 8, 460, { size: 190, weight: 700, color: COLORS.accent });
  write(ctx, review.total === 1 ? 'title' : 'titles', EDGE + total + 20, 404, { size: 50, weight: 600, max: 400 });
  write(ctx, 'watched', EDGE + total + 20, 460, { size: 50, weight: 600, max: 400 });
  write(ctx, [
    review.films && `${review.films} ${review.films === 1 ? 'film' : 'films'}`,
    review.shows && `${review.shows} ${review.shows === 1 ? 'show' : 'shows'}`,
    people?.hours && `${people.hours} hours of films`
  ].filter(Boolean).join('  ·  '), EDGE, 525, { size: 36, color: COLORS.muted });

  let y = 605;
  if (review.best.length) {
    write(ctx, review.ownOrder ? `MY TOP ${review.best.length}` : 'MY HIGHEST RATED', EDGE, y, { size: 28, weight: 600, color: COLORS.muted });
    // The favourite is large. Next to it stand up to four more, or up to nine smaller ones.
    const big = { w: 440, h: 660 };
    const many = review.best.length > 5;
    const small = many ? { w: 140, h: 206, columns: 3, gapY: 21 } : { w: 220, h: 312, columns: 2, gapY: 36 };
    const top = y + 30;
    review.best.forEach((m, i) => {
      const box = i ? small : big;
      const x = i ? EDGE + big.w + 20 + ((i - 1) % small.columns) * (small.w + 20) : EDGE;
      const boxY = i ? top + Math.floor((i - 1) / small.columns) * (small.h + small.gapY) : top;
      drawPoster(ctx, posters[i], x, boxY, box.w, box.h);
      const label = bestLabel(m);
      const size = !i ? 38 : many ? 22 : 26;
      ctx.font = font(size, 700);
      const width = ctx.measureText(label).width + size;
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      ctx.beginPath();
      ctx.roundRect(x + box.w - width - 8, boxY + 8, width, size * 1.6, 8);
      ctx.fill();
      write(ctx, label, x + box.w - 8 - width / 2, boxY + 8 + size * 1.15, { size, weight: 700, color: COLORS.gold, align: 'center' });
    });
    y = top + big.h + 54;
    write(ctx, review.best[0].title, EDGE, y, { size: 42, weight: 700 });
    y += 74;
  }

  const facts = [
    ['Top genre', review.genres[0]?.name],
    ['Top language', review.languages[0] && languageName(review.languages[0].name)],
    ['Top director', people?.directors[0]?.name],
    ['Top actor', people?.actors[0]?.name]
  ].filter(([, value]) => value);
  const column = (W - 2 * EDGE) / 2;
  facts.forEach(([label, value], i) => {
    const x = EDGE + (i % 2) * column;
    const lineY = y + Math.floor(i / 2) * 108;
    write(ctx, label, x, lineY, { size: 28, color: COLORS.muted, max: column - 30 });
    write(ctx, value, x, lineY + 48, { size: 40, weight: 700, max: column - 30 });
  });

  // Room for Instagram's Link sticker around it
  write(ctx, site, W / 2, 1700, { size: 34, weight: 600, align: 'center' });
  return new Promise((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not make the picture')), 'image/png'));
}
