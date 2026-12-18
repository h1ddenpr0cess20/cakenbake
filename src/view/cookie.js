/**
 * A cookie, drawn from its simulation (sim/cookie.js): a scoop of dough
 * that slumps into a puck as the butter melts, as wide as the sim says it
 * has spread and as thick, thickest in the middle.
 *
 * Raw, it is lumpy and matte, the color of the dough. As it sets the top
 * goes smooth and then crackles; it browns ring by ring, the edge first —
 * where the bottom's crust curls up into sight too — and the middle last,
 * so a cookie pulled at the right moment has a golden rim round a pale,
 * soft middle. The chips stay where they were scooped, standing proud of
 * the dough, and go glossy as they melt.
 */

import { RINGS, thickness } from '../sim/cookie.js';
import { hex, mix, ramp } from '../food/color.js';
import { vnoise } from '../food/noise.js';
import { linear } from './cake.js';

const COOKIE = ramp([
  [0, hex(0xe6c48c)], [0.45, hex(0xdcaa64)], [0.9, hex(0xc98c44)], [1.4, hex(0xa86a30)], [2.0, hex(0x7a4620)], [3.0, hex(0x3a200f)],
]);
const CHIP = hex(0x2a150b);

const K = 22, NA = 88;

export function createCookieView(GFX, cookie, { seed = cookie.id * 7.3 } = {}) {
  const material = new GFX.MeshPhysicalMaterial({ name: 'cookie', color: 0xffffff, vertexColors: true, roughness: 0.72, metalness: 0, sheen: 0.2, sheenColor: new GFX.Color(0xffe0b0) });
  const mesh = new GFX.Mesh(new GFX.BufferGeometry(), material);
  mesh.name = 'cookie';
  /** The chips: where in the dough each is, as a share of the radius, fixed when it is scooped. */
  let s = Math.floor(seed * 1000) + 1;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const count = Math.round(cookie.grams * (cookie.formula.chips ?? 0) * 1.1);
  const chips = Array.from({ length: count }, () => {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.86;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, size: 0.1 + rnd() * 0.06, turn: rnd() * Math.PI };
  });
  let last = -1;

  function update(force = false) {
    const c = cookie;
    if (!force && Math.abs(c.changed - last) < 0.03) return;
    last = c.changed;
    const R = c.radius;
    const hs = thickness(c);
    const raw = linear(c.formula.color.slice(0, 3));
    const spread = Math.min(1, Math.max(0, (R / (c.r0 * 1.05) - 1) / 0.7));
    const tmp = [0, 0, 0], tmp2 = [0, 0, 0];
    const pos = [], col = [], idx = [];
    const ringAt = (r) => Math.min(RINGS - 1, Math.floor((r / R) * RINGS));
    const hAt = (r) => {
      const u = Math.min(RINGS - 1, Math.max(0, (r / R) * RINGS - 0.5));
      const i = Math.floor(u), t = u - i;
      let h = hs[i] + (hs[Math.min(RINGS - 1, i + 1)] - hs[i]) * t;
      /** The rim: rounded over, a raw ball more so. */
      const edge = 0.22 + (1 - spread) * R * 0.5;
      if (r > R - edge) h *= Math.sqrt(Math.max(0, 1 - ((r - (R - edge)) / edge) ** 2));
      return h;
    };
    /** One extra ring at the very rim folds under to the sheet. */
    for (let k = 0; k <= K; k++) {
      const r = (k / K) * R;
      for (let a = 0; a < NA; a++) {
        const ang = (a / NA) * Math.PI * 2;
        /** A spread cookie is never quite round. */
        const wob = 1 + 0.035 * vnoise(Math.cos(ang) * 1.5 + seed, 0, Math.sin(ang) * 1.5) * spread;
        const x = Math.cos(ang) * r * wob, z = Math.sin(ang) * r * wob;
        const i = ringAt(r);
        const set = c.set[i];
        let y = hAt(r);
        /** Raw dough is lumpy; set, it smooths, then crackles. */
        y += (1 - set) * 0.07 * vnoise(x * 3 + seed, 1, z * 3) * (k < K ? 1 : 0);
        const n = vnoise(x * 1.7 + seed, 4, z * 1.7);
        const crackle = set > 0.6 && k < K - 1 ? Math.max(0, 0.06 - Math.abs(n)) / 0.06 : 0;
        y -= crackle * 0.03 * spread;
        let b = c.top[i];
        /** At the rim the bottom crust curls up into sight. */
        if (r > R * 0.85) b = b + (c.bottom[RINGS - 1] - b) * ((r / R - 0.85) / 0.15) * 0.6;
        let colr = mix(raw, COOKIE(b * (0.9 + 0.2 * vnoise(x * 2, 9, z * 2)), tmp), Math.min(1, set * 1.2));
        if (crackle > 0) colr = mix(colr, COOKIE(b * 0.6, tmp2), crackle * 0.5);
        /** A chip under here? */
        let chip = 0;
        for (const ch of chips) {
          const dx = x - ch.x * R * 0.98, dz = z - ch.z * R * 0.98;
          const d = Math.hypot(dx, dz);
          const size = ch.size * (1 + 0.3 * set);
          if (d < size) chip = Math.max(chip, 1 - (d / size) ** 2);
        }
        if (chip > 0 && k < K) {
          y += chip * (0.11 - 0.04 * set) * (1 - (r / R) ** 4);
          colr = mix(colr, CHIP, Math.min(1, chip * 2.2));
        }
        pos.push(x, Math.max(0.005, y), z);
        col.push(colr[0], colr[1], colr[2]);
      }
    }
    for (let k = 0; k < K; k++) {
      for (let a = 0; a < NA; a++) {
        const p = k * NA + a, q = k * NA + ((a + 1) % NA), r = (k + 1) * NA + ((a + 1) % NA), t = (k + 1) * NA + a;
        idx.push(p, r, t, p, q, r);
      }
    }
    const g = new GFX.BufferGeometry();
    g.setAttribute('position', new GFX.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new GFX.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingSphere?.();
    mesh.geometry.dispose?.();
    mesh.geometry = g;
    /** Set, the dough goes from tacky to dry; melted chips shine, so a little clearcoat. */
    material.roughness = 0.55 + 0.25 * c.set[0];
    mesh.position.set(c.x, 0, c.z);
  }
  update(true);
  return { mesh, cookie, update };
}
