/**
 * Buttercream, drawn from its simulation (sim/frost.js): a skin laid over
 * the top and down the side of the cake, as thick at each place as the
 * frosting there.
 *
 * Where the coat is thinner than a crumb coat the cake shows through —
 * crumbs in it at first, then bare cake. A coat left rough by a few strokes
 * keeps their ridges; smoothed, it is level and satin. Softened on a warm
 * cake it slumps, slides and goes greasy-glossy. Rosettes piped with the
 * star tip stand on it, a tall swirl on a cupcake, and sprinkles lie where
 * they stuck.
 */

import { THIN } from '../sim/frost.js';
import { hex, mix } from '../food/color.js';
import { vnoise } from '../food/noise.js';
import { merge, tint } from '../scene/merge.js';
import { SPRINKLES } from '../scene/papers.js';

/** The colors of buttercream: vanilla, and chocolate. */
export const CREAM = Object.freeze({ vanilla: hex(0xfbf1df), chocolate: hex(0x6b3f2a), pink: hex(0xf7c3cc) });

/** A star-tip rosette, or a cupcake's tall swirl: a ridged, twisted mound. One geometry per kind, scaled per piping. */
const shapes = new Map();
function piped(GFX, swirl) {
  const key = swirl ? 'swirl' : 'rosette';
  if (shapes.has(key)) return shapes.get(key);
  const H = swirl ? 1.25 : 0.42, R0 = swirl ? 1.15 : 0.42, turns = swirl ? 3.2 : 1.2, NA = 64, NY = swirl ? 40 : 14;
  const pos = [], idx = [];
  for (let j = 0; j <= NY; j++) {
    const v = j / NY;
    const y = H * v;
    /** The profile: wide at the foot, in to a peak; a swirl steps in, tier by tier. */
    const tier = swirl ? 1 - v * 0.85 - 0.06 * Math.sin(v * turns * Math.PI * 2) : Math.sqrt(Math.max(0, 1 - v * v));
    const r = R0 * Math.max(0.02, tier);
    for (let a = 0; a <= NA; a++) {
      const ang = (a / NA) * Math.PI * 2;
      const ridge = 1 + 0.14 * Math.cos(8 * ang + v * turns * Math.PI * 2);
      pos.push(Math.cos(ang) * r * ridge, y, Math.sin(ang) * r * ridge);
    }
  }
  for (let j = 0; j < NY; j++) {
    for (let a = 0; a < NA; a++) {
      const p = j * (NA + 1) + a, q = p + 1, r = p + NA + 2, s = p + NA + 1;
      idx.push(p, r, q, p, s, r);
    }
  }
  const g = new GFX.BufferGeometry();
  g.setAttribute('position', new GFX.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  shapes.set(key, g);
  return g;
}

/**
 * A view of frosting `fr` on a cake whose top is `topAt(r)` high: `color`
 * one of CREAM. For a cupcake, `bare` is whether to draw the coat at all —
 * a piped swirl needs none.
 */
export function createFrostingView(GFX, fr, { topAt, color = CREAM.vanilla, crumb = hex(0xd9a85a), coat = true } = {}) {
  const group = new GFX.Group();
  group.name = 'frosting';
  const material = new GFX.MeshPhysicalMaterial({ name: 'buttercream', color: 0xffffff, vertexColors: true, roughness: 0.55, metalness: 0, sheen: 0.5, sheenColor: new GFX.Color(0xffffff) });
  const skin = new GFX.Mesh(new GFX.BufferGeometry(), material);
  skin.name = 'frosting-skin';
  skin.visible = false;
  group.add(skin);
  const pipedMat = new GFX.MeshPhysicalMaterial({ name: 'piped', color: new GFX.Color().setRGB(color[0], color[1], color[2]), roughness: 0.5, metalness: 0, sheen: 0.5, sheenColor: new GFX.Color(0xffffff) });
  const rosettes = new GFX.Group();
  rosettes.name = 'rosettes';
  group.add(rosettes);
  const sprinkleMat = new GFX.MeshStandardMaterial({ name: 'sprinkles', color: 0xffffff, vertexColors: true, roughness: 0.4, metalness: 0 });
  const sprinkles = new GFX.Mesh(new GFX.BufferGeometry(), sprinkleMat);
  sprinkles.name = 'sprinkles';
  sprinkles.visible = false;
  group.add(sprinkles);
  let last = -1, height = fr.height;

  /** Thickness on the top at (ring u, angle v), both in cells, bilinear and wrapping round. */
  const topTh = (u, v) => {
    const i = Math.max(0, Math.min(fr.nr - 1.001, u - 0.5)), k = ((v - 0.5) % fr.na + fr.na) % fr.na;
    const i0 = Math.floor(i), k0 = Math.floor(k), ti = i - i0, tk = k - k0;
    const i1 = Math.min(fr.nr - 1, i0 + 1), k1 = (k0 + 1) % fr.na;
    const g = (a, b) => fr.top[a * fr.na + b];
    return (g(i0, k0) * (1 - tk) + g(i0, k1) * tk) * (1 - ti) + (g(i1, k0) * (1 - tk) + g(i1, k1) * tk) * ti;
  };
  const sideTh = (j, v) => {
    const jj = Math.max(0, Math.min(fr.nz - 1.001, j - 0.5)), k = ((v - 0.5) % fr.na + fr.na) % fr.na;
    const j0 = Math.floor(jj), k0 = Math.floor(k), tj = jj - j0, tk = k - k0;
    const j1 = Math.min(fr.nz - 1, j0 + 1), k1 = (k0 + 1) % fr.na;
    const g = (a, b) => fr.side[a * fr.na + b];
    return (g(j0, k0) * (1 - tk) + g(j0, k1) * tk) * (1 - tj) + (g(j1, k0) * (1 - tk) + g(j1, k1) * tk) * tj;
  };

  function update(force = false) {
    if (!force && fr.changed === last) return;
    last = fr.changed;
    const R = fr.radius;
    const pos = [], col = [], idx = [];
    const tmp = [0, 0, 0];
    /** How it looks at a thickness: bare cake, a crumb coat with crumbs in it, then frosting. */
    const shade = (th, x, z) => {
      if (th < THIN) return mix(crumb, color, Math.max(0, th / THIN) * 0.6, tmp);
      const c = mix(color, color, 0, tmp);
      const v = 0.97 + 0.03 * vnoise(x * 4, 0, z * 4);
      return [c[0] * v, c[1] * v, c[2] * v];
    };
    /** Strokes the coat has not been smoothed out of: ridges, and slumps where it melted. */
    const rough = (th, x, z) => (th > 0.02 ? 0.018 * vnoise(x * 1.6 + 3, z * 1.6, 1) * (1 - fr.melted * 0.5) : 0);
    const KT = fr.nr * 2, NA = fr.na * 2;
    /**
     * The lip over the edge, where the top coat turns down into the side: the
     * top's outer ring and the side's first row are the same points, so the
     * two are one skin with no seam to see the cake through.
     */
    const lip = (a) => {
      const ang = (a / NA) * Math.PI * 2;
      const edgeTop = topTh(fr.nr, (a / NA) * fr.na);
      const th = Math.max(edgeTop, sideTh(fr.nz, (a / NA) * fr.na));
      const y = topAt(R) + Math.max(0, edgeTop) * 0.6;
      const rr = R + (th > 0.012 ? th + rough(th, ang * 3, y) : -0.02);
      return { ang, th, y, rr };
    };
    if (coat) {
      for (let k = 0; k <= KT; k++) {
        const r = (k / KT) * R;
        for (let a = 0; a < NA; a++) {
          if (k === KT) {
            const l = lip(a);
            pos.push(Math.cos(l.ang) * l.rr, l.y, Math.sin(l.ang) * l.rr);
            const c = shade(l.th, l.ang * 3, l.y * 2);
            col.push(c[0], c[1], c[2]);
            continue;
          }
          const ang = (a / NA) * Math.PI * 2;
          const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
          const th = topTh((r / R) * fr.nr, (a / NA) * fr.na);
          const y = topAt(r) + (th > 0.012 ? th + rough(th, x, z) : -0.02);
          pos.push(x, y, z);
          const c = shade(th, x, z);
          col.push(c[0], c[1], c[2]);
        }
      }
      for (let k = 0; k < KT; k++) {
        for (let a = 0; a < NA; a++) {
          const p = k * NA + a, q = k * NA + ((a + 1) % NA), r = (k + 1) * NA + ((a + 1) % NA), s = (k + 1) * NA + a;
          idx.push(p, r, s, p, q, r);
        }
      }
      /** The side: from the top's edge, down. Its first row meets the top's outer ring, a rounded lip over the edge. */
      const base = pos.length / 3;
      const JS = fr.nz * 2;
      for (let j = 0; j <= JS + 1; j++) {
        for (let a = 0; a < NA; a++) {
          const ang = (a / NA) * Math.PI * 2;
          let th, y, rr;
          if (j === 0) ({ th, y, rr } = lip(a));
          else {
            const v = 1 - (j - 1) / JS;
            y = Math.max(0.01, v * topAt(R));
            th = sideTh(v * fr.nz, (a / NA) * fr.na);
            rr = R + (th > 0.012 ? th + rough(th, ang * 3, y) : -0.02);
          }
          pos.push(Math.cos(ang) * rr, y, Math.sin(ang) * rr);
          const c = shade(th, ang * 3, y * 2);
          col.push(c[0], c[1], c[2]);
        }
      }
      for (let j = 0; j <= JS; j++) {
        for (let a = 0; a < NA; a++) {
          const p = base + j * NA + a, q = base + j * NA + ((a + 1) % NA), r = base + (j + 1) * NA + ((a + 1) % NA), s = base + (j + 1) * NA + a;
          idx.push(p, q, s, q, r, s);
        }
      }
      const g = new GFX.BufferGeometry();
      g.setAttribute('position', new GFX.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new GFX.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      g.computeBoundingSphere?.();
      skin.geometry.dispose?.();
      skin.geometry = g;
      skin.visible = fr.top.some((t) => t > 0.012) || fr.side.some((t) => t > 0.012);
    }
    /** Melted buttercream goes glossy. */
    material.roughness = 0.55 - fr.melted * 0.3;
    material.clearcoat = fr.melted * 0.6;

    /** The rosettes and swirls, where they were piped, slumped as far as they have. */
    while (rosettes.children.length > fr.rosettes.length) rosettes.remove(rosettes.children[rosettes.children.length - 1]);
    fr.rosettes.forEach((ro, i) => {
      let m = rosettes.children[i];
      if (!m) {
        m = new GFX.Mesh(piped(GFX, ro.swirl), pipedMat);
        m.name = ro.swirl ? 'swirl' : 'rosette';
        m.rotation.y = i * 1.7;
        rosettes.add(m);
      }
      const k = Math.cbrt(ro.grams / (ro.swirl ? 30 : 6));
      const r = Math.hypot(ro.x, ro.z);
      const th = coat ? topTh((r / R) * fr.nr, (((Math.atan2(ro.z, ro.x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2)) * fr.na) : 0;
      m.position.set(ro.x, topAt(r) + Math.max(0, th) - 0.02, ro.z);
      m.scale.set(k * (1 + ro.slump * 0.3), k * (1 - ro.slump * 0.55), k * (1 + ro.slump * 0.3));
    });

    /** Sprinkles: little rods, every color, lying every way, on whatever they landed on. */
    if (fr.sprinkles.length) {
      const parts = [];
      for (const sp of fr.sprinkles) {
        const r = Math.hypot(sp.x, sp.z);
        const g = new GFX.CylinderGeometry(0.028, 0.028, 0.2, 5, 1);
        g.rotateZ(Math.PI / 2);
        g.rotateY(sp.turn);
        let y = topAt(Math.min(R, r));
        const ang = ((Math.atan2(sp.z, sp.x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
        y += coat ? Math.max(0, topTh((r / R) * fr.nr, ang * fr.na)) : 0;
        /** On a rosette, up on it. */
        for (const ro of fr.rosettes) {
          const d = Math.hypot(ro.x - sp.x, ro.z - sp.z);
          const k = Math.cbrt(ro.grams / (ro.swirl ? 30 : 6)) * (ro.swirl ? 1.15 : 0.42);
          if (d < k) y += (ro.swirl ? 1.25 : 0.42) * Math.cbrt(ro.grams / (ro.swirl ? 30 : 6)) * Math.sqrt(1 - (d / k) ** 2) * 0.8;
        }
        g.translate(sp.x, y + 0.03, sp.z);
        const hexStr = SPRINKLES[sp.hue % SPRINKLES.length];
        parts.push(tint(GFX, g, hex(parseInt(hexStr.slice(1), 16))));
      }
      sprinkles.geometry.dispose?.();
      sprinkles.geometry = merge(GFX, parts);
      sprinkles.visible = true;
    } else sprinkles.visible = false;
    height = fr.height;
    void height;
  }
  update(true);
  return { group, frosting: fr, update };
}
