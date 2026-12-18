/**
 * The bakery's own surfaces, painted on canvases like the rest: the blush
 * tile on the wall, the labels on the tins and the bags, the parchment, the
 * pleated paper of a cupcake liner, and the two little screens — the scale's
 * and the oven's — which are painted again whenever what they show changes.
 *
 * Every painter hands back `null` without a document, as in textures.js.
 */

import { CONDENSED, SERIF, canvas, frameLabel, seeded, spaced, texture } from './textures.js';

/**
 * Glazed tile, laid like subway tile, in a soft blush: each tile its own
 * shade, pooled deeper at the bottom edge where the glaze ran, bright along
 * the bevel at the top, in pale grout.
 */
export function blushTile(GFX, { width = 1024, height = 512, seed = 9 } = {}) {
  const c = canvas(width, height);
  if (!c) return null;
  const { ctx } = c;
  const random = seeded(seed);
  ctx.fillStyle = '#d9cfc6';
  ctx.fillRect(0, 0, width, height);
  const tw = width / 8, th = height / 8;
  for (let row = 0; row < 8; row++) {
    const offset = row % 2 ? tw / 2 : 0;
    for (let col = -1; col < 9; col++) {
      const x = col * tw + offset, y = row * th;
      const t = random();
      const r = 226 + t * 14, g = 176 + t * 16, b = 170 + t * 14;
      const grad = ctx.createLinearGradient(x, y, x, y + th);
      grad.addColorStop(0, `rgb(${Math.min(255, r + 22)},${g + 30},${b + 28})`);
      grad.addColorStop(0.14, `rgb(${r + 4},${g + 6},${b + 6})`);
      grad.addColorStop(0.72, `rgb(${r},${g},${b})`);
      grad.addColorStop(1, `rgb(${r - 18},${g - 26},${b - 22})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, tw - 6, th - 6, 6);
      ctx.fill();
      for (let k = 0; k < 4; k++) {
        const px = x + 8 + random() * (tw - 16), py = y + 8 + random() * (th - 16), pr = 8 + random() * 22;
        const pool = ctx.createRadialGradient(px, py, 0, px, py, pr);
        pool.addColorStop(0, `rgba(170,90,90,${0.06 + random() * 0.08})`);
        pool.addColorStop(1, 'rgba(170,90,90,0)');
        ctx.fillStyle = pool;
        ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
      }
      ctx.strokeStyle = 'rgba(255,245,240,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 4.5);
      ctx.lineTo(x + tw - 8, y + 4.5);
      ctx.stroke();
    }
  }
  return texture(GFX, c.el, { wrap: true });
}

/**
 * A label for a tin, a jar or a bag: a ground, a double rule, a small line
 * of spaced capitals over the name in a display serif, and an italic line
 * under it. `round` labels wrap a cylinder, so they are wide.
 */
export function label(GFX, { title, over = '', under = '', ground = '#f1e8d2', ink = '#6a1f2b', accent = '#b08a3e', width = 512, height = 300, size = 92, band = null, seed = 3 }) {
  const c = canvas(width, height);
  if (!c) return null;
  const { ctx } = c;
  const random = seeded(seed);
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, width, height);
  /** Paper is never flat: a little fiber and a little foxing. */
  for (let k = 0; k < 500; k++) {
    ctx.fillStyle = `rgba(${random() < 0.5 ? '90,60,30' : '255,255,255'},${0.03 + random() * 0.04})`;
    ctx.fillRect(random() * width, random() * height, 1 + random() * 5, 1);
  }
  if (band) {
    ctx.fillStyle = band;
    ctx.fillRect(0, height * 0.3, width, height * 0.42);
  }
  frameLabel(ctx, width, height, 16, accent);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  if (over) {
    ctx.fillStyle = accent;
    ctx.font = `500 ${Math.round(size * 0.27)}px ${CONDENSED}`;
    spaced(ctx, over.toUpperCase(), width / 2, height * 0.27, 6);
  }
  ctx.fillStyle = band ? ground : ink;
  ctx.font = `700 ${size}px ${SERIF}`;
  let fit = size;
  while (ctx.measureText(title).width > width * 0.84 && fit > 20) {
    fit -= 4;
    ctx.font = `700 ${fit}px ${SERIF}`;
  }
  ctx.fillText(title, width / 2, height * 0.5 + fit * 0.34);
  if (under) {
    ctx.fillStyle = ink;
    ctx.font = `italic 400 ${Math.round(size * 0.32)}px ${SERIF}`;
    ctx.fillText(under, width / 2, height * 0.86);
  }
  return texture(GFX, c.el);
}

/**
 * Baking parchment: off-white, a faint fiber, and the soft creases of a sheet
 * that has been unrolled and pressed flat.
 */
export function parchment(GFX, size = 512) {
  const c = canvas(size);
  if (!c) return null;
  const { ctx } = c;
  const random = seeded(17);
  ctx.fillStyle = '#efe6d3';
  ctx.fillRect(0, 0, size, size);
  for (let k = 0; k < 2200; k++) {
    ctx.fillStyle = `rgba(${random() < 0.5 ? '150,120,80' : '255,255,250'},${0.03 + random() * 0.05})`;
    ctx.fillRect(random() * size, random() * size, 1 + random() * 3, 1 + random() * 3);
  }
  for (let k = 0; k < 7; k++) {
    const x = random() * size;
    const g = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
    g.addColorStop(0, 'rgba(120,90,60,0)');
    g.addColorStop(0.5, `rgba(120,90,60,${0.04 + random() * 0.05})`);
    g.addColorStop(1, 'rgba(120,90,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 14, 0, 28, size);
  }
  return texture(GFX, c.el, { wrap: true });
}

/** The pleated paper of a cupcake liner: stripes round it, light and shade by turns, in a print. */
export function liner(GFX, { width = 512, height = 128, base = '#f3d6dc', print = '#d9546e' } = {}) {
  const c = canvas(width, height);
  if (!c) return null;
  const { ctx } = c;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);
  const pleats = 32;
  for (let k = 0; k < pleats; k++) {
    const x = (k / pleats) * width, w = width / pleats;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.28)');
    g.addColorStop(0.5, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(80,20,30,0.18)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, height);
  }
  /** Polka dots, as liners are. */
  ctx.fillStyle = print;
  const random = seeded(23);
  for (let k = 0; k < 70; k++) {
    ctx.beginPath();
    ctx.arc(random() * width, random() * height, 3 + random() * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  return texture(GFX, c.el, { wrap: true });
}

/**
 * A little screen: seven-segment-ish figures, glowing, on a dark glass.
 * `draw(lines)` paints it again; it returns the texture to hang on a plane.
 */
export function screen(GFX, { width = 256, height = 96, glow = '#ff8a4c', ground = '#1a1210' } = {}) {
  const c = canvas(width, height);
  if (!c) return { texture: null, draw() {} };
  const { ctx } = c;
  const tex = texture(GFX, c.el);
  let last = '';
  function draw({ big = '', small = '', lamp = false, dim = false }) {
    const key = `${big}|${small}|${lamp}|${dim}`;
    if (key === last) return;
    last = key;
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, width, height);
    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, 'rgba(255,255,255,0.07)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.shadowColor = glow;
    ctx.shadowBlur = dim ? 0 : 10;
    ctx.fillStyle = dim ? 'rgba(255,255,255,0.08)' : glow;
    /**
     * The figures keep clear of the line over them and of the lamp beside
     * them: with a line, they drop below it and are drawn a size smaller,
     * and whatever their size they shrink to fit the width between the lamp
     * and the right edge.
     */
    let size = Math.round(height * (small ? 0.54 : 0.62));
    ctx.font = `500 ${size}px ${CONDENSED}`;
    const room = width * 0.74;
    const wide = ctx.measureText(big).width;
    if (wide > room) {
      size = Math.floor((size * room) / wide);
      ctx.font = `500 ${size}px ${CONDENSED}`;
    }
    ctx.fillText(big, width * 0.92, height * (small ? 0.64 : 0.52));
    ctx.shadowBlur = 0;
    if (small) {
      ctx.textAlign = 'left';
      let line = Math.round(height * 0.19);
      ctx.font = `500 ${line}px ${CONDENSED}`;
      const across = ctx.measureText(small).width;
      if (across > width * 0.86) {
        line = Math.floor((line * width * 0.86) / across);
        ctx.font = `500 ${line}px ${CONDENSED}`;
      }
      ctx.fillStyle = dim ? 'rgba(255,255,255,0.08)' : glow;
      ctx.fillText(small, width * 0.06, height * 0.17);
    }
    if (lamp) {
      ctx.fillStyle = glow;
      ctx.shadowColor = glow;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(width * 0.08, height * 0.75, height * 0.07, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    tex.needsUpdate = true;
  }
  return { texture: tex, draw };
}

/** Sprinkles in a jar, seen through its glass: rainbow jimmies, every way up. */
export function jimmies(GFX, size = 256) {
  const c = canvas(size);
  if (!c) return null;
  const { ctx } = c;
  const random = seeded(29);
  ctx.fillStyle = '#f3ece0';
  ctx.fillRect(0, 0, size, size);
  ctx.lineCap = 'round';
  for (let k = 0; k < 900; k++) {
    ctx.strokeStyle = SPRINKLES[Math.floor(random() * SPRINKLES.length)];
    ctx.lineWidth = 4;
    const x = random() * size, y = random() * size, a = random() * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * 5, y - Math.sin(a) * 5);
    ctx.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
    ctx.stroke();
  }
  return texture(GFX, c.el, { wrap: true });
}

/** The sprinkles' colors, as hex strings, shared with the ones on the cake. */
export const SPRINKLES = Object.freeze(['#e8475f', '#f6a13a', '#f7d64a', '#5cbf7a', '#4a9de0', '#a46ad8', '#f7f2ea']);
