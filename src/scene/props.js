/**
 * The butter: a stick on its paper on a glass dish, cut down as it is used.
 */

import { cast } from './cast.js';
import { extrude, roundRect } from './sdf.js';

/**
 * A thin round wire bent round a rounded rectangle `w` by `d`, corners `r`,
 * lying flat at y = 0: the gilt line round the top of a dish.
 */
function roundedTube(GFX, w, d, r, thick, sides = 6) {
  const path = [];
  const straight = (x0, z0, x1, z1) => path.push([x0, z0], [x1, z1]);
  const corner = (cx, cz, from) => {
    for (let k = 1; k < 8; k++) {
      const a = from + (k / 8) * (Math.PI / 2);
      path.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  };
  const x = w / 2 - r, z = d / 2 - r;
  straight(-x, -d / 2, x, -d / 2);
  corner(x, -z, -Math.PI / 2);
  straight(w / 2, -z, w / 2, z);
  corner(x, z, 0);
  straight(x, d / 2, -x, d / 2);
  corner(-x, z, Math.PI / 2);
  straight(-w / 2, z, -w / 2, -z);
  corner(-x, -z, Math.PI);
  const n = path.length;
  const position = [], normal = [], index = [];
  for (let i = 0; i < n; i++) {
    const [px, pz] = path[i];
    const [ax, az] = path[(i - 1 + n) % n], [bx, bz] = path[(i + 1) % n];
    /** Outward across the path, in the plane. */
    let ox = bz - az, oz = -(bx - ax);
    const len = Math.hypot(ox, oz) || 1;
    ox /= len; oz /= len;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const nx = ox * Math.cos(a), ny = Math.sin(a), nz = oz * Math.cos(a);
      position.push(px + nx * thick, ny * thick, pz + nz * thick);
      normal.push(nx, ny, nz);
      const j = (i + 1) % n, l = (k + 1) % sides;
      index.push(i * sides + k, j * sides + k, j * sides + l, i * sides + k, j * sides + l, i * sides + l);
    }
  }
  const geometry = new GFX.BufferGeometry();
  geometry.setAttribute('position', new GFX.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new GFX.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Glazes and metals the props share. */
function finishes(GFX) {
  return {
    gold: new GFX.MeshStandardMaterial({ name: 'gilt', color: 0xd8b26a, roughness: 0.28, metalness: 1 }),
    green: new GFX.MeshPhysicalMaterial({
      name: 'green-glaze', color: 0x1f3d30, roughness: 0.22, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.12,
    }),
    cream: new GFX.MeshPhysicalMaterial({
      name: 'cream-glaze', color: 0xf3ecdd, roughness: 0.26, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.15,
    }),
  };
}

/**
 * A stick of butter on a china dish with a gilt rim, still on its gold foil.
 * Every pat taken off it shortens the stick from the cut end; `left(k)` shows
 * it with that share still there.
 */
export function buildButter(GFX) {
  const { gold, cream } = finishes(GFX);
  const fat = new GFX.MeshPhysicalMaterial({
    name: 'butter', color: 0xf5dd8e, roughness: 0.46, metalness: 0, sheen: 0.4, sheenColor: new GFX.Color(0xfff2c4),
  });
  const group = new GFX.Group();
  group.name = 'butter';
  const W = 4.6, D = 2.4;
  /** The dish: a slab of china with a raised lip all round, every edge rounded, cast in one. */
  const dishDistance = (x, y, z) => {
    const outer = extrude(roundRect(x, z, W, D, 0.5), y, 0, 0.42, 0.1);
    const well = extrude(roundRect(x, z, W - 0.4, D - 0.4, 0.32), y, 0.2, 1, 0.08);
    return Math.max(outer, -well);
  };
  const dish = new GFX.Mesh(cast(GFX, { distance: dishDistance, from: [-2.4, -0.06, -1.3], to: [2.4, 0.5, 1.3], step: 0.07 }), cream);
  dish.name = 'butter-dish';
  group.add(dish);
  /** A gilt line round the top of the lip. */
  const gilt = new GFX.Mesh(roundedTube(GFX, W - 0.2, D - 0.2, 0.42, 0.045), gold);
  gilt.name = 'butter-dish-gilt';
  gilt.position.y = 0.425;
  group.add(gilt);

  /** The foil it came in, opened out flat under it and creased. */
  const foil = new GFX.Mesh(
    new GFX.PlaneGeometry(3.95, 1.75, 8, 3),
    new GFX.MeshStandardMaterial({ name: 'butter-foil', color: 0xe6c47a, roughness: 0.42, metalness: 0.65, side: GFX.DoubleSide }),
  );
  foil.name = 'butter-foil';
  const crease = foil.geometry.attributes.position;
  for (let i = 0; i < crease.count; i++) crease.setZ(i, (Math.sin(i * 2.3) * 0.5 + 0.5) * 0.03);
  foil.geometry.computeVertexNormals();
  foil.rotation.x = -Math.PI / 2;
  foil.position.y = 0.22;
  group.add(foil);

  const LENGTH = 3.6;
  const stickGeo = cast(GFX, {
    distance: (x, y, z) => extrude(roundRect(x, z, LENGTH, 1.2, 0.1), y, 0, 1.0, 0.07),
    from: [-1.9, -0.06, -0.7], to: [1.9, 1.06, 0.7], step: 0.08,
  });
  /** Pivoted on its left-hand, uncut end, so it can be shortened from the right. */
  stickGeo.translate(LENGTH / 2, 0, 0);
  const stick = new GFX.Mesh(stickGeo, fat);
  stick.name = 'butter-stick';
  stick.position.set(-LENGTH / 2, 0.23, 0);
  group.add(stick);
  return {
    group,
    height: 1.3,
    /** Shows the stick with `k` of it left: shorter from the right-hand, cut end. */
    left(k) {
      const keep = Math.max(0, Math.min(1, k));
      stick.visible = keep > 0.01;
      stick.scale.x = Math.max(0.01, keep);
    },
  };
}
