/**
 * What is in the mixing bowl, drawn: a surface at the height its volume
 * comes up to in the bowl, painted from the bowl's own state.
 *
 * Each thing poured in lands where it was poured, as its own patch — a
 * mound of flour, a drift of sugar, cubes of butter, a yolk in its white, a
 * pool of milk, a dark heap of cocoa — and stays there, raised, until the
 * mixing works it in. Under the patches is the batter as it is: its color
 * from what is in it, pale and fluffy once butter and sugar are creamed,
 * glossy once it is wet, matte and lumpy as cookie dough; with yolk-yellow
 * streaks while the eggs are not beaten in, white streaks and lumps while
 * the flour is not, and the swirl the beaters leave. Chocolate chips show
 * wherever they are, mixed or not.
 */

import { INGREDIENTS, total } from '../sim/batter.js';
import { bowlRadius } from '../scene/cookware.js';
import { MIX_SCALE } from '../scene/bakery.js';
import { vnoise } from '../food/noise.js';

const NR = 18, NA = 72;
const TEX = 512;
/** Grams per cubic inch: batter, and dry flour, which is fluffier. */
const WET = 14.7, DRY = 9;

/** The inside of the mixing bowl at height `y` over its floor, in the bowl frame's inches. */
export const insideRadius = (y) => bowlRadius(y / MIX_SCALE) * MIX_SCALE;

/** Volume up to each height, for finding the height a volume comes up to. */
const TABLE = (() => {
  const out = [[0, 0]];
  let v = 0;
  const dy = 0.02;
  for (let y = dy; y <= 2.7 * MIX_SCALE + 1e-6; y += dy) {
    const r = insideRadius(y - dy / 2);
    v += Math.PI * r * r * dy;
    out.push([y, v]);
  }
  return out;
})();

export function heightFor(volume) {
  for (let i = 1; i < TABLE.length; i++) {
    if (TABLE[i][1] >= volume) {
      const [y0, v0] = TABLE[i - 1], [y1, v1] = TABLE[i];
      return y0 + ((volume - v0) / (v1 - v0)) * (y1 - y0);
    }
  }
  return TABLE[TABLE.length - 1][0];
}

const css = ([r, g, b], a = 1) => `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a})`;
const lighten = (c, k) => c.map((v) => v + (1 - v) * k);
const darken = (c, k) => c.map((v) => v * (1 - k));

/** How each ingredient sits as a patch before it is mixed in: how it mounds and how it looks. */
const PATCH = {
  flour: { mound: 0.55, spread: 1.6 },
  sugar: { mound: 0.35, spread: 1.4 },
  brown: { mound: 0.4, spread: 1.2 },
  cocoa: { mound: 0.45, spread: 1.1 },
  butter: { mound: 0.5, spread: 1.0 },
  egg: { mound: 0.18, spread: 1.0 },
  milk: { mound: 0.02, spread: 2.4 },
  powder: { mound: 0.12, spread: 0.45 },
  soda: { mound: 0.1, spread: 0.4 },
  salt: { mound: 0.06, spread: 0.35 },
  vanilla: { mound: 0.0, spread: 0.6 },
  chips: { mound: 0.4, spread: 1.3 },
};

export function createBatterView(GFX, frame) {
  const canvasEl = typeof document === 'undefined' ? null : document.createElement('canvas');
  let ctx = null, map = null;
  if (canvasEl) {
    canvasEl.width = canvasEl.height = TEX;
    ctx = canvasEl.getContext('2d');
    map = new GFX.CanvasTexture(canvasEl);
    map.colorSpace = GFX.SRGBColorSpace;
    map.anisotropy = 8;
  }
  const material = new GFX.MeshPhysicalMaterial({
    name: 'batter', color: 0xffffff, map, roughness: 0.5, metalness: 0, sheen: 0.3, sheenColor: new GFX.Color(0xffffff), clearcoat: 0, clearcoatRoughness: 0.3,
  });
  const n = 1 + NR * NA;
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const index = [];
  const at = (k, a) => 1 + (k - 1) * NA + (a % NA);
  for (let a = 0; a < NA; a++) index.push(0, at(1, a + 1), at(1, a));
  for (let k = 1; k < NR; k++) {
    for (let a = 0; a < NA; a++) {
      const p = at(k, a), q = at(k, a + 1), r = at(k + 1, a + 1), s = at(k + 1, a);
      index.push(p, q, s, q, r, s);
    }
  }
  const geometry = new GFX.BufferGeometry();
  geometry.setAttribute('position', new GFX.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new GFX.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const mesh = new GFX.Mesh(geometry, material);
  mesh.name = 'batter';
  mesh.visible = false;
  frame.add(mesh);

  /** The rim, for the texture's square. */
  const RIM = insideRadius(2.7 * MIX_SCALE);
  /** What has gone in and not yet been worked in: kind, where, how much, how much of it is left. */
  const patches = [];
  let seen = { mixer: 0, spatula: 0 };
  let painted = '';
  let seed = 1;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  /** Grams of `kind` landed at (x, z) in the bowl's frame. */
  function landed(kind, grams, x = 0, z = 0) {
    const last = patches[patches.length - 1];
    if (last && last.kind === kind && Math.hypot(last.x - x, last.z - z) < 0.8) {
      last.grams += grams;
      last.left = 1;
      return;
    }
    const jitter = kind === 'egg' ? 0.6 : 0.25;
    patches.push({ kind, grams, x: x + (random() - 0.5) * jitter, z: z + (random() - 0.5) * jitter, left: 1, seed: Math.floor(random() * 1000) });
  }

  /** The surface's height at (x, z): the level, plus the mounds of what has not been mixed in, plus the dough's lumps. */
  function bump(x, z, level, dough, air) {
    let h = 0;
    for (const p of patches) {
      const spec = PATCH[p.kind];
      const s = spec.spread * Math.sqrt(Math.min(4, p.grams / 60) + 0.25) * 0.8;
      const d2 = ((x - p.x) ** 2 + (z - p.z) ** 2) / (s * s);
      if (d2 > 4) continue;
      let m = spec.mound * Math.min(1.6, Math.sqrt(p.grams / 80)) * Math.exp(-d2 * 1.4) * p.left;
      if (p.kind === 'butter') m *= 0.6 + 0.4 * Math.max(0, Math.sin(x * 5 + p.seed) * Math.sin(z * 5 - p.seed));
      h += m;
    }
    if (dough > 0) h += dough * 0.16 * (vnoise(x * 1.6, 0, z * 1.6) * 0.7 + vnoise(x * 4, 1, z * 4) * 0.3);
    if (air > 0) h += air * 0.05 * vnoise(x * 3, 2, z * 3);
    return Math.min(h, Math.max(0, 2.7 * MIX_SCALE - level - 0.1));
  }

  function paint(bowl, f, base, R) {
    if (!ctx) return;
    const px = (x) => ((x / RIM) * 0.5 + 0.5) * TEX;
    const size = (r) => (r / RIM) * 0.5 * TEX;
    ctx.fillStyle = css(base);
    ctx.fillRect(0, 0, TEX, TEX);
    const rnd = (() => {
      let s = 7;
      return () => ((s = (s * 16807) % 2147483647) / 2147483647);
    })();
    /** The swirl the beaters and the spatula leave: arcs a shade lighter and darker. */
    const worked = Math.min(1, (bowl.work.mixer + bowl.work.spatula) / 30);
    if (worked > 0) {
      ctx.lineWidth = 6;
      for (let k = 0; k < 60; k++) {
        const r = size(R * (0.15 + 0.85 * rnd()));
        const a0 = rnd() * Math.PI * 2;
        ctx.strokeStyle = css(k % 2 ? lighten(base, 0.12) : darken(base, 0.08), 0.35 * worked);
        ctx.beginPath();
        ctx.arc(TEX / 2 + (rnd() - 0.5) * 30, TEX / 2 + (rnd() - 0.5) * 30, r, a0, a0 + 0.6 + rnd() * 1.6);
        ctx.stroke();
      }
    }
    /** Egg not beaten in: yolk-yellow streaks folded through. */
    const streaks = Math.max(0, f.streaks);
    if (streaks > 0.03) {
      ctx.lineWidth = 9;
      for (let k = 0; k < 18; k++) {
        const r = size(R * (0.2 + 0.7 * rnd()));
        const a0 = rnd() * Math.PI * 2;
        ctx.strokeStyle = css([0.98, 0.72, 0.18], 0.55 * Math.min(1, streaks * 2));
        ctx.beginPath();
        ctx.arc(TEX / 2, TEX / 2, r, a0, a0 + 0.5 + rnd());
        ctx.stroke();
      }
    }
    /** Flour not worked in: white streaks and little lumps. */
    const lumps = Math.max(0, f.lumps);
    if (lumps > 0.03 && bowl.grams.flour > 0) {
      for (let k = 0; k < 160 * lumps; k++) {
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * R * 0.95;
        ctx.fillStyle = css([0.95, 0.93, 0.88], 0.8);
        ctx.beginPath();
        ctx.ellipse(px(Math.cos(a) * r), px(Math.sin(a) * r), 3 + rnd() * 9, 2 + rnd() * 5, rnd() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    /** The patches, where they landed, faded as they are worked in. */
    for (const p of patches) {
      const spec = PATCH[p.kind];
      const s = size(spec.spread * Math.sqrt(Math.min(4, p.grams / 60) + 0.25) * 0.8);
      const c = INGREDIENTS[p.kind].color;
      const x = px(p.x), y = px(p.z);
      const a = Math.min(1, p.left * 1.2);
      if (a < 0.02) continue;
      if (p.kind === 'egg') {
        const eggs = Math.max(1, Math.round(p.grams / 50));
        for (let e = 0; e < eggs; e++) {
          const ex = x + Math.cos(e * 2.4 + p.seed) * s * 0.5 * (eggs > 1 ? 1 : 0), ey = y + Math.sin(e * 2.4 + p.seed) * s * 0.5 * (eggs > 1 ? 1 : 0);
          const white = ctx.createRadialGradient(ex, ey, 0, ex, ey, s * 0.9);
          white.addColorStop(0, css([0.98, 0.96, 0.86], 0.5 * a));
          white.addColorStop(1, css([0.98, 0.96, 0.86], 0));
          ctx.fillStyle = white;
          ctx.fillRect(ex - s, ey - s, s * 2, s * 2);
          const yolk = ctx.createRadialGradient(ex - s * 0.08, ey - s * 0.1, 0, ex, ey, s * 0.36);
          yolk.addColorStop(0, css([1, 0.82, 0.32], a));
          yolk.addColorStop(0.8, css([0.98, 0.62, 0.1], a));
          yolk.addColorStop(1, css([0.98, 0.62, 0.1], 0));
          ctx.fillStyle = yolk;
          ctx.beginPath();
          ctx.arc(ex, ey, s * 0.36, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      if (p.kind === 'butter') {
        const cubes = Math.min(14, Math.max(1, Math.round(p.grams / 14)));
        for (let k = 0; k < cubes; k++) {
          const cx = x + (rnd() - 0.5) * s * 1.2, cy = y + (rnd() - 0.5) * s * 1.2, w = 10 + rnd() * 8;
          ctx.fillStyle = css(c, a);
          ctx.fillRect(cx - w / 2, cy - w / 2, w, w);
          ctx.fillStyle = css(lighten(c, 0.35), a * 0.8);
          ctx.fillRect(cx - w / 2, cy - w / 2, w, 3);
        }
        continue;
      }
      const g = ctx.createRadialGradient(x, y, 0, x, y, s);
      const edge = p.kind === 'milk' || p.kind === 'vanilla' ? 0.9 : 0.6;
      g.addColorStop(0, css(c, a));
      g.addColorStop(edge, css(c, a * 0.9));
      g.addColorStop(1, css(c, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - s, y - s, s * 2, s * 2);
      /** Powders: a little sparkle and grain; sugar glints. */
      if (['flour', 'sugar', 'cocoa', 'brown', 'powder', 'soda', 'salt'].includes(p.kind)) {
        for (let k = 0; k < 120; k++) {
          const r = Math.sqrt(rnd()) * s * 0.85, t = rnd() * Math.PI * 2;
          ctx.fillStyle = css(p.kind === 'sugar' || p.kind === 'salt' ? [1, 1, 1] : rnd() < 0.5 ? lighten(c, 0.2) : darken(c, 0.12), a * (p.kind === 'sugar' ? 0.9 : 0.5));
          ctx.fillRect(x + Math.cos(t) * r, y + Math.sin(t) * r, 2, 2);
        }
      }
    }
    /** Chips: wherever they are, dark and glossy. */
    const chips = Math.round(Math.min(220, bowl.grams.chips / 1.4));
    if (chips > 0) {
      const crnd = (() => {
        let s = 99;
        return () => ((s = (s * 16807) % 2147483647) / 2147483647);
      })();
      for (let k = 0; k < chips; k++) {
        const r = Math.sqrt(crnd()) * R * 0.95, t = crnd() * Math.PI * 2;
        const x = px(Math.cos(t) * r), y = px(Math.sin(t) * r);
        ctx.fillStyle = '#2a160c';
        ctx.beginPath();
        ctx.ellipse(x, y, 5, 4, crnd() * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,230,200,0.35)';
        ctx.fillRect(x - 2, y - 2, 2, 1.5);
      }
    }
    map.needsUpdate = true;
  }

  function update(bowl, formula) {
    const grams = total(bowl);
    mesh.visible = grams > 0.5;
    if (!mesh.visible) return;
    /** Mixing works the patches in: the mixer fast, the spatula slower. */
    const dm = bowl.work.mixer - seen.mixer, ds = bowl.work.spatula - seen.spatula;
    seen = { ...bowl.work };
    if (dm > 0 || ds > 0) {
      for (const p of patches) {
        const stiff = p.kind === 'butter' ? 0.6 : p.kind === 'flour' || p.kind === 'cocoa' ? 0.8 : 1.4;
        p.left *= Math.exp(-(dm * 0.25 + ds * 0.09) * stiff);
      }
      for (let i = patches.length - 1; i >= 0; i--) if (patches[i].left < 0.02) patches.splice(i, 1);
    }
    const g = bowl.grams;
    const dry = (g.flour + g.cocoa + g.sugar + g.brown) / Math.max(1, grams);
    const volume = grams / (WET - (WET - DRY) * Math.min(1, dry * 1.2) * (formula.water / Math.max(1, grams) < 0.08 ? 1 : 0.4));
    const level = heightFor(volume * (1 + bowl.air * 0.25));
    const R = insideRadius(level);
    /** Cookie dough is stiff and lumpy; cake batter pours and is glossy. */
    const wet = formula.hydration;
    const dough = g.flour > 0 && wet < 0.75 ? Math.min(1, (0.75 - wet) * 3) * (1 - formula.lumps * 0.5) : 0;
    const creamed = !g.flour && bowl.air > 0.2 ? bowl.air : 0;
    material.roughness = dough > 0.3 ? 0.78 : creamed > 0 ? 0.62 : wet > 0.6 ? 0.32 : 0.55;
    material.clearcoat = wet > 0.9 && dough === 0 ? 0.35 : 0;
    let base = formula.color.slice(0, 3);
    if (creamed) base = lighten(base, creamed * 0.25);

    const key = [grams.toFixed(0), bowl.mixed.toFixed(2), bowl.eggs.toFixed(2), bowl.air.toFixed(2), patches.map((p) => p.left.toFixed(2)).join(','), (bowl.work.mixer + bowl.work.spatula).toFixed(0)].join('|');
    if (key === painted) return;
    painted = key;
    const p = geometry.attributes.position.array, t = geometry.attributes.uv.array;
    const put = (i, x, z) => {
      const y = level + bump(x, z, level, dough, creamed);
      p[i * 3] = x;
      p[i * 3 + 1] = y;
      p[i * 3 + 2] = z;
      t[i * 2] = (x / RIM) * 0.5 + 0.5;
      t[i * 2 + 1] = 1 - ((z / RIM) * 0.5 + 0.5);
    };
    put(0, 0, 0);
    for (let k = 1; k <= NR; k++) {
      /** The outer ring sits just inside the glaze, a hair up it where it clings. */
      const r = (k / NR) * R * (k === NR ? 0.995 : 1);
      for (let a = 0; a < NA; a++) {
        const ang = (a / NA) * Math.PI * 2;
        put(at(k, a), Math.cos(ang) * r, Math.sin(ang) * r);
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.uv.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere?.();
    paint(bowl, formula, base, R);
  }

  return {
    mesh, landed, update,
    /** The level of what is in the bowl, for where a pour lands. */
    level(bowl) {
      const grams = total(bowl);
      return heightFor(grams / WET);
    },
    reset() {
      patches.length = 0;
      seen = { mixer: 0, spatula: 0 };
      painted = '';
      mesh.visible = false;
    },
  };
}
