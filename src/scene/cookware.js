/**
 * The mixing bowl: lathed in stoneware, bottle-green glaze outside, cream
 * inside, with a gilt line round the rim.
 */

/** The bowl's inside, as (radius, height) from the bottom of the well up to the rim. */
export const BOWL = Object.freeze({ rim: 3.6, depth: 2.7, floor: 1.55, wall: 0.16, foot: 0.22 });

/**
 * How wide the inside of the bowl is at height `y` above its floor — where a
 * surface of whatever is in it meets the glaze. The wall is a quarter ellipse
 * from the flat of the floor out to the rim.
 */
export function bowlRadius(y) {
  const t = Math.min(1, Math.max(0, y / BOWL.depth));
  return BOWL.floor + (BOWL.rim - BOWL.floor) * Math.sqrt(1 - (1 - t) * (1 - t));
}

const v2 = (GFX, points) => points.map(([x, y]) => new GFX.Vector2(x, y));

export function buildBowl(GFX) {
  const group = new GFX.Group();
  group.name = 'bowl';

  const glazeOut = new GFX.MeshPhysicalMaterial({
    name: 'bowl-glaze', color: 0x1f3d30, roughness: 0.2, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.1,
  });
  const glazeIn = new GFX.MeshPhysicalMaterial({
    name: 'bowl-inside', color: 0xf1ebe0, roughness: 0.22, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.2,
  });

  const lift = BOWL.foot;
  /** Inside: from the middle of the floor, out and up to the rim — listed top down so it faces in. */
  const inside = [];
  for (let k = 20; k >= 0; k--) {
    const y = (k / 20) * BOWL.depth;
    inside.push([bowlRadius(y), lift + y]);
  }
  inside.push([0, lift]);
  const insideMesh = new GFX.Mesh(new GFX.LatheGeometry(v2(GFX, inside), 44), glazeIn);
  insideMesh.name = 'bowl-inside';
  group.add(insideMesh);

  /** Outside: the foot, the belly, and over the rounded rim to meet the inside. */
  const outside = [[0, 0], [BOWL.floor * 0.82, 0], [BOWL.floor * 0.86, lift * 0.5]];
  for (let k = 0; k <= 20; k++) {
    const y = (k / 20) * BOWL.depth;
    outside.push([bowlRadius(y) + BOWL.wall, lift + y - BOWL.wall * 0.5 * (1 - k / 20)]);
  }
  for (let k = 1; k <= 6; k++) {
    const a = (k / 6) * Math.PI;
    outside.push([BOWL.rim + BOWL.wall / 2 + Math.cos(a) * BOWL.wall / 2, lift + BOWL.depth + Math.sin(a) * 0.09]);
  }
  const outsideMesh = new GFX.Mesh(new GFX.LatheGeometry(v2(GFX, outside), 44), glazeOut);
  outsideMesh.name = 'bowl-outside';
  group.add(outsideMesh);

  /** A gilt line round the top of the rim. */
  const rim = new GFX.Mesh(
    new GFX.TorusGeometry(BOWL.rim + BOWL.wall / 2, 0.055, 8, 72),
    new GFX.MeshStandardMaterial({ name: 'bowl-gilt', color: 0xd8b26a, roughness: 0.28, metalness: 1 }),
  );
  rim.name = 'bowl-gilt';
  rim.rotation.x = Math.PI / 2;
  rim.position.y = lift + BOWL.depth + 0.07;
  group.add(rim);

  return { group, floor: lift };
}
