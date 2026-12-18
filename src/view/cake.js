/**
 * A cake, drawn from its simulation (sim/bake.js): a layer in its round
 * pan, or a cupcake in its liner.
 *
 * Its shape is the bake's: the height at every ring is how far that ring has
 * risen — a dome where the middle rose last, a dip where it fell — and the
 * top cracks along a meandering line once the crust sets over a middle that
 * is still rising. Its color is the bake's too: glossy raw batter until the
 * top sets, then a pale crust that browns, ring by ring, as far as that
 * ring's crust has browned; the sides as far as theirs have, torn back to
 * crumb where it stuck in an ungreased pan.
 *
 * Cut, the faces show the crumb as it baked: the crust a thin brown line
 * round it, the crumb its color — buttery yellow, or chocolate — open and
 * even where it set well, dense and dark in a gummy band where it never
 * set, a little dry and pale where it baked too long, tunneled where the
 * batter was overmixed.
 */

import { heightsOf } from '../sim/bake.js';
import { hex, mix, ramp } from '../food/color.js';
import { vnoise } from '../food/noise.js';
import { canvas, texture } from '../scene/textures.js';
import { linerMesh } from '../scene/bakery.js';

const toLinear = (c) => (c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4));
export const linear = (rgb) => rgb.map(toLinear);

/** The crust of a butter cake as it browns: pale gold, golden, brown, too dark, burnt. */
const CRUST = ramp([
  [0, hex(0xf3dc9e)], [0.35, hex(0xebc274)], [0.8, hex(0xd39a4a)], [1.25, hex(0xb57632)], [1.8, hex(0x8a5222)], [2.5, hex(0x553014)], [3.4, hex(0x2a170b)],
]);
const CHOC_CRUST = ramp([
  [0, hex(0x6e412c)], [0.8, hex(0x553020)], [1.6, hex(0x3e2216)], [2.6, hex(0x24130b)], [3.4, hex(0x140b07)],
]);
const CRUMB = hex(0xf2d488);
const CHOC_CRUMB = hex(0x5c3422);

let pores = null;
/** The crumb, close up: a field of small open cells and the odd bigger one. Shared by every cut face. */
function crumbMap(GFX) {
  if (pores !== null) return pores;
  const c = canvas(256);
  if (!c) return (pores = undefined);
  const { ctx } = c;
  let s = 5;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 1800; k++) {
    const x = rnd() * 256, y = rnd() * 256, r = 0.6 + rnd() * rnd() * 3.2;
    ctx.fillStyle = `rgba(120,90,60,${0.18 + rnd() * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.6 + rnd() * 0.5), rnd() * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(x - r * 0.5, y - r, r * 0.6, 0.6);
  }
  pores = texture(GFX, c.el, { wrap: true });
  return pores;
}

let crust = null;
/** The top crust's fine texture: tiny pits and crazing, as a bump map. */
function crustBump(GFX) {
  if (crust !== null) return crust;
  const c = canvas(256);
  if (!c) return (crust = undefined);
  const { ctx } = c;
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 2600; k++) {
    const v = Math.floor(90 + rnd() * 80);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    const r = 0.5 + rnd() * 1.6;
    ctx.beginPath();
    ctx.arc(rnd() * 256, rnd() * 256, r, 0, Math.PI * 2);
    ctx.fill();
  }
  crust = texture(GFX, c.el, { srgb: false, wrap: true });
  return crust;
}

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * The outline of the cake: its radius at height `y`. A layer is straight up
 * the side of its pan. A cupcake follows its liner out from the foot, and
 * above the liner's rim swells into a muffin top.
 */
function outline(cake, shape) {
  const R = cake.P.radius;
  if (shape !== 'cup') return () => R;
  const { rb, rt, depth } = shape === 'cup' ? CUP : null;
  return (y, top) => {
    if (y <= depth) return rb + (rt - rb) * (y / depth);
    const over = Math.max(0, top - depth);
    const u = over > 0 ? (y - depth) / over : 0;
    return rt * (1 + 0.1 * Math.sin(Math.min(1, u) * Math.PI * 0.7)) * (1 - 0.6 * Math.max(0, u - 0.6) ** 2);
  };
}

/** The cupcake liner's shape, matched to scene/bakery.js's tin. */
const CUP = { rb: 1.0, rt: 1.3, depth: 1.3 };

/** The height of the top of `cake` at radius `r` (in the cake's own radius), as the view draws it. */
export function topHeight(cake, shape = 'round') {
  const nr = cake.P.nr, R = cake.P.radius, cup = shape === 'cup';
  const hs = heightsOf(cake);
  return (r) => {
    const u = Math.min(nr - 1, Math.max(0, (Math.min(r, R) / R) * nr - 0.5));
    const i = Math.floor(u), t = u - i;
    let h = hs[i] + (hs[Math.min(nr - 1, i + 1)] - hs[i]) * t;
    const edge = cup ? 0.45 : 0.18;
    if (r > R - edge) h -= (cup ? 0.55 : 0.12) * ((Math.min(r, R) - (R - edge)) / edge) ** 2;
    return h;
  };
}

/** Builds the geometry for `cake`: top, side, and, if `cut` is an angle, the wedge out of it and its two faces. */
function build(GFX, cake, { shape = 'round', cut = 0, seed = 0 } = {}) {
  const f = cake.formula;
  const choc = f.chocolate > 0.03;
  const browned = choc ? CHOC_CRUST : CRUST;
  const raw = linear(f.color.slice(0, 3));
  const crumbBase = choc ? CHOC_CRUMB : mix(CRUMB, hex(0xfbe9b8), Math.min(1, f.sugarRatio * 0.2));
  const nr = cake.P.nr, nz = cake.P.nz;
  const R = cake.P.radius;
  const cup = shape === 'cup';
  const across = outline(cake, shape);
  /** The height of the top at radius r, from the rings' heights, rounded over at the very edge. */
  const topAt = topHeight(cake, shape);
  const ringOf = (r) => Math.min(nr - 1, Math.floor((r / R) * nr));
  const setTop = (r) => cake.set[(nz - 1) * nr + ringOf(r)];
  const crackK = cake.crack;

  const pos = [], col = [], uv = [], idx = [];
  const color = (c) => col.push(c[0], c[1], c[2]);
  const tmp = [0, 0, 0];

  /** The top: a polar grid, from the middle out, round whatever is not cut away. */
  const K = cup ? 12 : nr * 2, NA = cup ? 40 : 84;
  const a0 = cut, span = Math.PI * 2 - cut;
  const closed = cut === 0;
  const cols = closed ? NA : NA + 1;
  const edgeH = topAt(R);
  const topR = cup ? across(edgeH, edgeH) : R;
  const topStart = pos.length / 3;
  for (let k = 0; k <= K; k++) {
    const r = (k / K) * topR;
    for (let a = 0; a < cols; a++) {
      const ang = a0 + (a / NA) * span;
      const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
      const rr = (r / topR) * R;
      let y = topAt(rr);
      /** The crack: a meandering line near the middle, opened up and pale inside. */
      const n = vnoise(x * 0.55 + seed, 3.1, z * 0.55);
      const inCrack = crackK > 0.05 && rr < R * 0.75 && Math.abs(n) < 0.05 + crackK * 0.07;
      const lip = crackK > 0.05 && rr < R * 0.75 ? Math.max(0, 1 - Math.abs(n) / (0.12 + crackK * 0.1)) : 0;
      y += lip * crackK * 0.06 - (inCrack ? crackK * 0.05 : 0);
      y += vnoise(x * 2.2, 7, z * 2.2) * 0.012;
      const b = cake.top[ringOf(rr)] * (0.92 + 0.16 * vnoise(x * 1.3, 5, z * 1.3)) * (inCrack ? 0.35 : 1);
      const s = smooth(0.15, 0.75, setTop(rr));
      const c = mix(raw, inCrack ? mix(crumbBase, browned(b, tmp), 0.4) : browned(b, tmp), s);
      pos.push(x, y, z);
      color(c);
      uv.push(x * 0.35, z * 0.35);
    }
  }
  const T = (k, a) => topStart + k * cols + (closed ? a % NA : a);
  for (let k = 0; k < K; k++) {
    for (let a = 0; a < (closed ? NA : NA); a++) {
      idx.push(T(k, a), T(k + 1, a + 1), T(k + 1, a), T(k, a), T(k, a + 1), T(k + 1, a + 1));
    }
  }

  /** The side: from the top's edge down to the bottom, its crust as far as each layer browned. */
  const M = nz + 4;
  const sideStart = pos.length / 3;
  for (let j = 0; j <= M; j++) {
    const y = edgeH * (1 - j / M);
    for (let a = 0; a < cols; a++) {
      const ang = a0 + (a / NA) * span;
      let r = across(y, edgeH);
      const layer = Math.min(nz - 1, Math.floor((y / Math.max(0.01, edgeH)) * nz));
      let c = browned(cake.side[layer] * 0.95, tmp);
      if (cake.unmolded && cake.stuck > 0.05) {
        const torn = vnoise(Math.cos(ang) * 3 + seed, y * 3, Math.sin(ang) * 3) > 1 - cake.stuck * 1.6;
        if (torn) {
          c = mix(crumbBase, c, 0.25);
          r -= 0.05;
        }
      }
      const s = smooth(0.2, 0.8, cake.set[layer * nr + nr - 1]);
      c = mix(raw, c, s);
      pos.push(Math.cos(ang) * r, y, Math.sin(ang) * r);
      color(c);
      uv.push(ang * R * 0.35, y * 0.35);
    }
  }
  const S = (j, a) => sideStart + j * cols + (closed ? a % NA : a);
  for (let j = 0; j < M; j++) {
    for (let a = 0; a < NA; a++) idx.push(S(j, a), S(j, a + 1), S(j + 1, a), S(j, a + 1), S(j + 1, a + 1), S(j + 1, a));
  }
  const solid = { pos, col, uv, idx };

  /** The cut faces: a grid in (radius, height) on each cut plane, colored from the crumb. */
  let faces = null;
  if (!closed) {
    const fp = [], fc = [], fu = [], fi = [];
    const KR = nr * 2, KY = nz * 3;
    const crumbAt = (r, y, top) => {
      const i = Math.min(nr - 1, Math.floor((r / R) * nr));
      const j = Math.min(nz - 1, Math.max(0, Math.floor((y / Math.max(0.01, top)) * nz)));
      const cell = j * nr + i;
      const set = cake.set[cell];
      const water = cake.water[cell];
      let c = crumbBase.slice();
      /** Wetter crumb reads a shade deeper; dried-out crumb pales. */
      c = mix(c, choc ? hex(0x4a2818) : hex(0xe8c070), Math.max(0, Math.min(1, (water - 0.85) * 2)));
      if (water < 0.8) c = mix(c, choc ? hex(0x7a5040) : hex(0xf6e6c0), Math.min(1, (0.8 - water) * 3));
      /** Never set: dense, wet and dark, the gummy band. */
      if (set < 0.9) c = mix(c, mix(raw, hex(choc ? 0x3a2014 : 0xcfa860), 0.5), Math.min(1, (0.9 - set) * 1.6));
      /** The crust round the outside. */
      const dTop = top - y, dSide = R - r;
      if (dTop < 0.07) c = mix(c, browned(cake.top[i], tmp), 0.85);
      else if (dSide < 0.06) c = mix(c, browned(cake.side[j], tmp), 0.8);
      else if (y < 0.06) c = mix(c, browned(cake.bottom[i], tmp), 0.8);
      /** Tunnels from overmixing: long holes running up through it. */
      if (f.tough > 0.35 && vnoise(r * 2.5 + seed, y * 0.7, 9) > 0.62 - (f.tough - 0.35) * 0.5) c = mix(c, [0.12, 0.08, 0.05], 0.55);
      return c;
    };
    for (const [face, ang] of [[0, a0], [1, a0 + span]]) {
      const base = fp.length / 3;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (let k = 0; k <= KR; k++) {
        const r = (k / KR) * R;
        const top = topAt(r);
        for (let j = 0; j <= KY; j++) {
          const y = (j / KY) * top;
          fp.push(ca * r, y, sa * r);
          const c = crumbAt(r, y, top);
          fc.push(c[0], c[1], c[2]);
          fu.push(r * 0.6, y * 0.6);
        }
      }
      const F = (k, j) => base + k * (KY + 1) + j;
      for (let k = 0; k < KR; k++) {
        for (let j = 0; j < KY; j++) {
          if (face === 0) fi.push(F(k, j), F(k + 1, j), F(k + 1, j + 1), F(k, j), F(k + 1, j + 1), F(k, j + 1));
          else fi.push(F(k, j), F(k + 1, j + 1), F(k + 1, j), F(k, j), F(k, j + 1), F(k + 1, j + 1));
        }
      }
    }
    faces = { pos: fp, col: fc, uv: fu, idx: fi };
  }
  return { solid, faces };
}

function toGeometry(GFX, part, geometry = new GFX.BufferGeometry()) {
  geometry.setAttribute('position', new GFX.Float32BufferAttribute(part.pos, 3));
  geometry.setAttribute('color', new GFX.Float32BufferAttribute(part.col, 3));
  geometry.setAttribute('uv', new GFX.Float32BufferAttribute(part.uv, 2));
  geometry.setIndex(part.idx);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere?.();
  return geometry;
}

/** A view of `cake`; `shape` is 'round' or 'cup'. */
export function createCakeView(GFX, cake, { shape = 'round', seed = Math.random() * 50 } = {}) {
  const group = new GFX.Group();
  group.name = shape === 'cup' ? 'cupcake' : 'cake-layer';
  const bump = crustBump(GFX);
  const material = new GFX.MeshPhysicalMaterial({
    name: 'cake', color: 0xffffff, vertexColors: true, roughness: 0.4, metalness: 0, bumpMap: bump ?? null, bumpScale: 1.2, sheen: 0.25, sheenColor: new GFX.Color(0xffe6c0),
  });
  const mesh = new GFX.Mesh(new GFX.BufferGeometry(), material);
  mesh.name = 'cake';
  group.add(mesh);
  /** A cupcake out of its tin keeps its paper. */
  const paper = shape === 'cup' ? linerMesh(GFX) : null;
  if (paper) {
    paper.visible = false;
    group.add(paper);
  }
  const crumb = crumbMap(GFX);
  const faceMat = new GFX.MeshStandardMaterial({ name: 'crumb', color: 0xffffff, vertexColors: true, map: crumb ?? null, roughness: 0.92, metalness: 0 });
  const faces = new GFX.Mesh(new GFX.BufferGeometry(), faceMat);
  faces.name = 'cake-crumb';
  faces.visible = false;
  group.add(faces);
  let last = -1, cut = 0;

  function update(force = false) {
    if (!force && Math.abs(cake.changed - last) < 0.04) return;
    last = cake.changed;
    const built = build(GFX, cake, { shape, cut, seed });
    mesh.geometry = toGeometry(GFX, built.solid);
    /** Raw batter is glossy; a set crust is matte. */
    let s = 0;
    const { nr, nz } = cake.P;
    for (let i = 0; i < nr; i++) s += cake.set[(nz - 1) * nr + i];
    material.roughness = 0.18 + 0.6 * (s / nr);
    material.bumpScale = 0.3 + 1.4 * (s / nr);
    if (built.faces) {
      faces.geometry = toGeometry(GFX, built.faces);
      faces.visible = true;
    } else faces.visible = false;
  }
  update(true);

  return {
    group, cake, update,
    /** Cuts a wedge of `angle` out of it, to show the crumb; 0 puts it back whole. */
    cut(angle) {
      cut = angle;
      update(true);
    },
    /** How tall it stands at the middle and at the edge. */
    /** Shows the cupcake's own liner, once it is out of the tin. */
    set lined(on) {
      if (paper) paper.visible = on;
    },
    get height() {
      const hs = heightsOf(cake);
      return { middle: hs[0], edge: hs[hs.length - 1] };
    },
    dispose() {
      mesh.geometry.dispose?.();
      faces.geometry.dispose?.();
    },
  };
}
