/**
 * The bakery: a long marble counter against a wall of blush tile, and on it
 * the oven on the right, the pantry along the back, the scale with the
 * mixing bowl on it, the pans in front, the cooling rack, the cake stand,
 * and the tools to hand.
 *
 * Everything is placed here and nowhere else. The simulations work in the
 * frames of the things they are about — the bowl's, a pan's, the oven
 * shelf's, the stand's — and this is what puts those frames on the counter.
 */

import { OVEN, PANTRY_ITEMS, RACK, SCALE, STAND, buildContainer, buildMixer, buildMixingBowl, buildOffset, buildOven, buildPipingBag, buildRack, buildRubberSpatula, buildScale, buildScoop, buildSpray, buildSprinkles, buildStand, buildToothpicks } from './bakery.js';
import { buildBowl } from './cookware.js';
import { buildCarton } from './pantry.js';
import { buildButter } from './props.js';
import { blushTile } from './papers.js';
import { brushed, marble, studio } from './textures.js';

/** The pantry along the back, left to right, in this order: whichever of them the recipe wants. */
const ORDER = ['flour', 'sugar', 'brown', 'cocoa', 'powder', 'soda', 'salt', 'vanilla', 'milk', 'chips'];

/**
 * Where each thing stands on the counter: one way for a wide window, the
 * oven on the right, and another for a tall one, packed near square with
 * the oven at the back.
 */
export const LAYOUTS = Object.freeze({
  wide: {
    /** The pantry's shelf: one row along the back, from x0 to x1. */
    shelves: [{ x0: -43, x1: -8, z: -11.2 }],
    pantry: {},
    oven: { x: 27, z: -5.8 },
    rack: { x: 2.6, z: -7.6 },
    scale: { x: -16, z: 3 },
    pans: { x: 3.4, z: 6.4 },
    eggs: { x: -33.6, z: 0.2 },
    butter: { x: -25.2, z: 0.6 },
    stand: { x: -37.4, z: 10.8 },
    frosting: { x: -27.5, z: 9.6 },
    mixer: { x: -8.6, z: 3.2, yaw: 0 },
    spatula: { x: -10.2, z: 14.6, yaw: 1.45 },
    offset: { x: -28, z: 18, yaw: 1.5 },
    piping: { x: -19.5, z: 16, yaw: 1.5 },
    sprinkles: { x: -21.6, z: 9.4 },
    scoop: { x: -21, z: 15.2, yaw: 1.5 },
    toothpicks: { x: 0.4, z: 15.4 },
    spray: { x: 10.8, z: 16.4 },
    wall: -15.6,
    depth: [-15.6, 22],
  },
  tall: {
    /**
     * As near square as the counter goes, so a phone's screen holds it big:
     * the oven at the back on the left, its door opening onto open counter,
     * the pantry in two rows beside it and the rack under those; then the
     * bowl on the scale, the pans, the eggs and the butter; then the stand,
     * the buttercream and the tools along the front.
     */
    shelves: [{ x0: 3, x1: 27.5, z: -26 }, { x0: 3, x1: 27.5, z: -19.5 }],
    pantry: {},
    oven: { x: -13, z: -21.2 },
    rack: { x: 15, z: -8 },
    scale: { x: -13, z: 8 },
    pans: { x: 4, z: 7 },
    eggs: { x: 20.5, z: 8.2 },
    butter: { x: 20.5, z: 13.4 },
    stand: { x: -19, z: 20 },
    frosting: { x: -6, z: 18 },
    mixer: { x: -24, z: 12 },
    spatula: { x: 17, z: 21, yaw: 0.2 },
    offset: { x: -6, z: 24.5, yaw: 1.5 },
    piping: { x: 2, z: 16, yaw: 2.6 },
    sprinkles: { x: 12, z: 17 },
    scoop: { x: 22, z: 21, yaw: 0.1 },
    toothpicks: { x: 12, z: 22.5 },
    spray: { x: 26.2, z: -4 },
    wall: -30,
    depth: [-30, 26.5],
  },

});

/** What the camera can be looking at: the whole counter, or the bowl, the oven or the stand close up. */
export const VIEWS = Object.freeze(['all', 'bowl', 'oven', 'stand']);

/**
 * The layout in use. Everything reads its place from here, live; `arrange`
 * changes it, in place, when the window changes shape.
 */
export const LAYOUT = structuredClone(LAYOUTS.wide);

/**
 * How much of each edge of the screen the page's panels take, as a share of
 * the frame — the shot is framed inside what is left. Each panel is cut off
 * along whichever edge loses the least more to it than is lost already, the
 * biggest first. `panels` are screen rectangles, in pixels.
 */
export function panelMargins(width, height, panels, gap = 12) {
  const m = { left: gap, right: gap, top: gap, bottom: gap };
  const list = panels.filter((r) => r && r.width > 0 && r.height > 0).sort((a, b) => b.width * b.height - a.width * a.height);
  for (const r of list) {
    const cuts = [
      ['left', r.right + gap, height],
      ['right', width - r.left + gap, height],
      ['top', r.bottom + gap, width],
      ['bottom', height - r.top + gap, width],
    ].map(([edge, depth, along]) => [edge, depth, Math.max(0, depth - m[edge]) * along]);
    const [edge, depth] = cuts.reduce((a, b) => (b[2] < a[2] ? b : a));
    m[edge] = Math.max(m[edge], depth);
  }
  return { left: (m.left / width) * 2, right: (m.right / width) * 2, top: (m.top / height) * 2, bottom: (m.bottom / height) * 2 };
}

export function buildKitchen({ stage, GFX }) {
  const room = new GFX.Group();
  room.name = 'kitchen';

  /** The counter: one long slab of marble, its ends and front never in shot. */
  const counterMap = marble(GFX);
  const counterMat = new GFX.MeshPhysicalMaterial({
    name: 'counter', color: counterMap ? 0xffffff : 0xe8e2d8, map: counterMap, roughness: 0.32, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.35,
  });
  /** Wide enough that no window, however wide, sees past its ends. */
  const LONG = 320;
  if (counterMap) counterMap.repeat.set(LONG / 160, 1);
  const counter = new GFX.Mesh(new GFX.BoxGeometry(LONG, 2, 1), counterMat);
  counter.name = 'counter';
  room.add(counter);

  const tiles = blushTile(GFX);
  if (tiles) tiles.repeat.set(LONG / 16, 40 / 8);
  const wall = new GFX.Mesh(new GFX.PlaneGeometry(LONG, 40), new GFX.MeshPhysicalMaterial({
    name: 'wall-tile', color: tiles ? 0xffffff : 0xe2b4ae, map: tiles, roughness: 0.22, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.12,
  }));
  wall.name = 'wall';
  room.add(wall);
  /** A chrome rail along the wall a hand up, as bakeries have for their towels. */
  const chrome = new GFX.MeshStandardMaterial({ name: 'wall-chrome', color: 0xe4e7ea, map: brushed(GFX, 256, '#c0c0c0'), roughness: 0.2, metalness: 1 });
  const rail = new GFX.Mesh(new GFX.CylinderGeometry(0.2, 0.2, LONG, 16), chrome);
  rail.name = 'wall-rail';
  rail.rotation.z = Math.PI / 2;
  room.add(rail);
  const cove = new GFX.Mesh(new GFX.CylinderGeometry(0.25, 0.25, LONG, 12, 1, false, 0, Math.PI / 2), chrome);
  cove.name = 'wall-cove';
  cove.rotation.z = Math.PI / 2;
  room.add(cove);

  const oven = buildOven(GFX);
  room.add(oven.group);
  const scale = buildScale(GFX);
  room.add(scale.group);
  const bowl = buildMixingBowl(GFX);
  room.add(bowl.group);
  const rack = buildRack(GFX);
  room.add(rack.group);
  const stand = buildStand(GFX);
  room.add(stand.group);
  const frosting = buildBowl(GFX);
  frosting.group.scale.setScalar(0.8);
  frosting.group.traverse((o) => {
    if (o.name === 'bowl-outside') o.material.color.setHex(0x9fcdb8);
  });
  room.add(frosting.group);
  const carton = buildCarton(GFX);
  room.add(carton.group);
  const butter = buildButter(GFX);
  room.add(butter.group);
  const pantry = Object.fromEntries(PANTRY_ITEMS.map((k) => [k, buildContainer(GFX, k)]));
  for (const p of Object.values(pantry)) room.add(p.group);
  /** How wide each stands, left to right, for packing them along the shelf. */
  const widths = Object.fromEntries(Object.entries(pantry).map(([k, p]) => {
    const box = new GFX.Box3().setFromObject(p.group);
    return [k, box.max.x - box.min.x];
  }));
  /** Which the recipe wants, in the shelf's order. */
  let stocked = ORDER.slice();

  /**
   * The pantry packed along its shelves: only what is stocked, each as wide
   * as it stands, an even gap between, centered on the shelf. The rest wait
   * in the middle of the first shelf, out of sight.
   */
  function pack() {
    const rows = LAYOUT.shelves;
    let keys = ORDER.filter((k) => stocked.includes(k));
    const per = Math.ceil(keys.length / rows.length);
    /** On two shelves the tallest stand at the back, so nothing in front hides what is behind it; each row still in the usual order. */
    if (rows.length > 1) {
      const tall = keys.slice().sort((a, b) => pantry[b].height - pantry[a].height);
      const rank = (k) => Math.floor(tall.indexOf(k) / per);
      keys = keys.slice().sort((a, b) => rank(a) - rank(b) || ORDER.indexOf(a) - ORDER.indexOf(b));
    }
    const mid = { x: (rows[0].x0 + rows[0].x1) / 2, z: rows[0].z };
    for (const k of ORDER) LAYOUT.pantry[k] = { ...mid };
    rows.forEach((row, r) => {
      const these = keys.slice(r * per, (r + 1) * per);
      if (!these.length) return;
      const span = row.x1 - row.x0;
      const used = these.reduce((a, k) => a + widths[k], 0);
      const gap = these.length > 1 ? Math.min(1.6, Math.max(0.4, (span - used) / (these.length - 1))) : 0;
      let x = (row.x0 + row.x1) / 2 - (used + gap * (these.length - 1)) / 2;
      for (const k of these) {
        LAYOUT.pantry[k] = { x: x + widths[k] / 2, z: row.z };
        x += widths[k] + gap;
      }
    });
  }
  const tools = {
    mixer: buildMixer(GFX),
    spatula: buildRubberSpatula(GFX),
    offset: buildOffset(GFX),
    piping: buildPipingBag(GFX),
    sprinkles: buildSprinkles(GFX),
    scoop: buildScoop(GFX),
    toothpicks: buildToothpicks(GFX),
    spray: buildSpray(GFX),
  };
  for (const t of Object.values(tools)) room.add(t.group);
  room.add(tools.toothpicks.pick);
  tools.toothpicks.pick.visible = false;

  /** Where the pans stand, the rack's top, the stand's platter: frames the game hangs things off. */
  const frames = {
    pans: new GFX.Group(),
    rack: new GFX.Group(),
    stand: new GFX.Group(),
    bowl: new GFX.Group(),
    oven: oven.shelf,
  };
  for (const [name, f] of Object.entries(frames)) {
    f.name = `${name}-frame`;
    if (name !== 'oven') room.add(f);
  }
  stand.top.add(frames.stand);
  frames.stand.position.y = stand.surface - (STAND.h - 0.4);

  const arranged = new Set();
  /** Where the finishing is done: the stand for a layer cake, the rack for everything else. */
  let finishAt = 'stand';
  let shape = null;

  const toolBoxes = {};
  /** Puts everything where `name`'s layout says. */
  function arrange(name) {
    if (name === shape) return false;
    shape = name;
    Object.assign(LAYOUT, structuredClone(LAYOUTS[name]));
    pack();
    const [z0, z1] = LAYOUT.depth;
    counter.scale.z = z1 - z0 + 30;
    counter.position.set(0, -1, (z0 + z1 + 30) / 2);
    wall.position.set(0, 20, LAYOUT.wall);
    rail.position.set(0, 8.5, LAYOUT.wall + 0.6);
    cove.position.set(0, 0, LAYOUT.wall);
    const at = (g, p, y = 0) => {
      g.position.set(p.x, y, p.z);
      g.rotation.set(0, p.yaw ?? 0, 0);
    };
    at(oven.group, LAYOUT.oven);
    at(scale.group, LAYOUT.scale);
    bowl.group.position.set(LAYOUT.scale.x + scale.center[0], scale.top, LAYOUT.scale.z + scale.center[1]);
    frames.bowl.position.copy(bowl.group.position);
    frames.bowl.position.y += bowl.floor;
    at(rack.group, LAYOUT.rack);
    frames.rack.position.set(LAYOUT.rack.x, rack.top, LAYOUT.rack.z);
    frames.pans.position.set(LAYOUT.pans.x, 0, LAYOUT.pans.z);
    at(stand.group, LAYOUT.stand);
    at(frosting.group, LAYOUT.frosting);
    at(carton.group, LAYOUT.eggs);
    at(butter.group, LAYOUT.butter);
    for (const [k, p] of Object.entries(pantry)) at(p.group, LAYOUT.pantry[k]);
    for (const [k, t] of Object.entries(tools)) at(t.group, LAYOUT[k]);
    /** The mixer rests on its heel, the spatulas and the scoop and the bag lie down. */
    tools.mixer.group.rotation.set(-Math.PI / 2 + 0.05, LAYOUT.mixer.yaw ?? 0.5, 0);
    tools.mixer.group.position.y = 1.6;
    tools.piping.group.rotation.set(0, LAYOUT.piping.yaw, Math.PI / 2);
    tools.piping.group.position.y = 1.45;
    tools.scoop.group.rotation.set(0, LAYOUT.scoop.yaw, 0);
    /** The flat blades a hair off the marble, so they never flicker into it. */
    tools.offset.group.position.y = 0.03;
    tools.spatula.group.position.y = 0.03;
    /** Where each tool lies at home, for the camera: a tool in the hand is still framed where it goes back to. */
    for (const [k, t] of Object.entries(tools)) toolBoxes[k] = new GFX.Box3().setFromObject(t.group);
    for (const fn of arranged) fn(name);
    return true;
  }
  arrange('wide');

  stage.setObject(room);
  const lights = light({ stage, GFX });

  const things = { oven, scale, bowl, rack, stand, frosting, carton, butter, pantry, tools, counter, wall };

  const camera = stage._camera;
  const controls = stage._controls;
  /**
   * The camera is the kitchen's, not the orbit controls': switched off, they
   * still re-aim it at their own target every frame, so they are told to stop.
   */
  controls.enabled = false;
  controls.update = () => false;

  /**
   * What has to be in shot. For the whole counter: the pantry along the
   * back, the oven, the rack, the scale and bowl, the pans, the stand and
   * the tools. Closer in, just the one station: the bowl with the pantry
   * behind it, the oven from in front with its door open, or the stand.
   */
  function gather(name) {
    const keep = [];
    const corners = (x0, x1, y0, y1, z0, z1) => {
      for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) keep.push(new GFX.Vector3(x, y, z));
    };
    const around = (at, half, height, deep = half) => corners(at.x - half, at.x + half, 0, height, at.z - deep, at.z + deep);
    const box = (b) => corners(b.min.x, b.max.x, Math.max(0, b.min.y), b.max.y, b.min.z, b.max.z);
    const lying = (keys) => {
      for (const k of keys) if (tools[k].group.visible && toolBoxes[k]) box(toolBoxes[k]);
    };
    const pantryShelf = () => {
      for (const key of PANTRY_ITEMS) if (stocked.includes(key)) around(LAYOUT.pantry[key], widths[key] / 2, pantry[key].height + 0.4);
    };
    const o = LAYOUT.oven;
    /** The bowl is where the batter is made, so all that goes into it is in the shot with it, the pans it goes out to as well. */
    if (name === 'bowl') {
      around(LAYOUT.scale, SCALE.w / 2 + 2.5, SCALE.h + 5, SCALE.d / 2 + 0.5);
      around(LAYOUT.pans, 8.5, 3, 5.5);
      pantryShelf();
      around(LAYOUT.eggs, 3.6, 2, 2.6);
      around(LAYOUT.butter, 2.4, 1.4, 1.4);
      lying(['mixer', 'spatula', 'scoop', 'spray']);
      return keep;
    }
    if (name === 'oven') {
      corners(o.x - OVEN.w / 2, o.x + OVEN.w / 2, 0, OVEN.h, o.z - OVEN.d / 2 + 4, o.z + OVEN.d / 2 + OVEN.door.h + 0.6);
      return keep;
    }
    if (name === 'stand' && finishAt === 'rack') {
      around(LAYOUT.rack, RACK.w / 2 + 0.4, 4, RACK.d / 2 + 0.4);
      return keep;
    }
    if (name === 'stand') {
      around(LAYOUT.stand, STAND.r + 0.6, STAND.h + 6.5);
      around(LAYOUT.frosting, 3.6, 3);
      /** And what the cake is finished with. */
      lying(['offset', 'piping', 'sprinkles']);
      return keep;
    }
    corners(o.x - OVEN.w / 2, o.x + OVEN.w / 2, 0, OVEN.h, o.z - OVEN.d / 2, o.z + OVEN.d / 2 + 1);
    pantryShelf();
    around(LAYOUT.scale, SCALE.w / 2, SCALE.h + 4.5, SCALE.d / 2);
    around(LAYOUT.pans, 8.6, 2.5, 6);
    around(LAYOUT.rack, RACK.w / 2, 2, RACK.d / 2);
    if (stand.group.visible) around(LAYOUT.stand, STAND.r, STAND.h + 3);
    around(LAYOUT.eggs, 3.6, 2, 2.6);
    around(LAYOUT.butter, 2.4, 1.4, 1.4);
    if (frosting.group.visible) around(LAYOUT.frosting, 3.6, 3);
    lying(Object.keys(tools));
    return keep;
  }

  /** A wide window too low for the full ticket and bar: a phone turned on its side. */
  const isShort = (width, height) => width / height >= 0.85 && height < 520;

  /**
   * How steeply each shot looks down. The grate close up is nearly overhead,
   * so the marks read and a piece lands where it was aimed; the whole table
   * is seen from lower, so the fence and the lights are in the back of it.
   */
  const pitchOf = (name) => (name === 'all' ? (shape === 'tall' ? 1.0 : 0.9) : name === 'oven' ? 0.5 : name === 'stand' ? 0.78 : 1.02);
  const FOV = 34;
  const scratch = new GFX.Vector3();
  const target = new GFX.Vector3();

  function place(dist, pitch) {
    camera.position.set(target.x, target.y + Math.sin(pitch) * dist, target.z + Math.cos(pitch) * dist);
    camera.near = Math.max(0.5, dist / 60);
    camera.far = dist * 6;
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    camera.updateMatrixWorld(true);
  }

  /**
   * Inside the frame, clear of the margins the page's own panels take — and,
   * closed in on a station, no bigger on the screen than `most`, in pixels.
   */
  function fits(keep, margin, most = null) {
    let left = Infinity, right = -Infinity, lo = Infinity, hi = -Infinity;
    for (const p of keep) {
      const ndc = scratch.copy(p).project(camera);
      if (ndc.x < -1 + margin.left || ndc.x > 1 - margin.right || ndc.y < -1 + margin.bottom || ndc.y > 1 - margin.top) return false;
      left = Math.min(left, ndc.x);
      right = Math.max(right, ndc.x);
      lo = Math.min(lo, ndc.y);
      hi = Math.max(hi, ndc.y);
    }
    if (!most) return true;
    return ((right - left) / 2) * most.width <= most.w && ((hi - lo) / 2) * most.height <= most.h;
  }

  /** The most a station closed in on takes of the screen, in pixels. */
  const CLOSE = { w: 900, h: 640 };

  let covers = () => [];
  let awayCovers = () => [];
  const margins = (width, height, panels = covers()) => panelMargins(width, height, panels);

  function frame(name, margin, into, width, height) {
    fit(gather(name), pitchOf(name), margin, name === 'all' ? null : { ...CLOSE, width, height }, into);
  }

  /**
   * The nearest the camera can stand with every corner that matters on
   * screen, then slid along the table until the slack is shared on both
   * sides of the shot, and asked again from there.
   */
  function fit(keep, pitch, margin, most, into) {
    camera.fov = FOV;
    const middle = new GFX.Box3().setFromPoints(keep).getCenter(new GFX.Vector3());
    const want = (margin.bottom - margin.top) / 2;
    const side = (margin.left - margin.right) / 2;
    const reach = Math.tan((FOV / 2) * (Math.PI / 180));
    const shift = { x: -side * reach * camera.aspect, z: (want * reach) / Math.sin(pitch) };
    const at = (dist) => {
      target.set(middle.x + shift.x * dist, 0, middle.z + shift.z * dist);
      place(dist, pitch);
    };
    let dist = 20;
    for (let pass = 0; pass < 6; pass++) {
      let near = 2, far = 2000;
      for (let i = 0; i < 26; i++) {
        dist = Math.sqrt(near * far);
        at(dist);
        if (fits(keep, margin, most)) far = dist;
        else near = dist;
      }
      dist = far;
      at(dist);
      let lo = Infinity, hi = -Infinity, left = Infinity, right = -Infinity;
      for (const p of keep) {
        const ndc = scratch.copy(p).project(camera);
        lo = Math.min(lo, ndc.y);
        hi = Math.max(hi, ndc.y);
        left = Math.min(left, ndc.x);
        right = Math.max(right, ndc.x);
      }
      const off = (lo + hi) / 2 - want;
      const offX = (left + right) / 2 - side;
      if (Math.abs(off) < 0.004 && Math.abs(offX) < 0.004) break;
      shift.z -= (off * reach) / Math.sin(pitch);
      shift.x += offX * reach * camera.aspect;
    }
    at(dist);
    into.position.copy(camera.position);
    into.target.copy(target);
  }

  const shots = Object.fromEntries(VIEWS.map((name) => [name, { position: new GFX.Vector3(), target: new GFX.Vector3() }]));
  let view = 'all';
  let backed = false;
  const shotNow = () => shots[backed ? 'all' : view];
  const look = { position: new GFX.Vector3(), target: new GFX.Vector3() };
  let away = null;
  let moving = false;
  let framed = '';

  function frameHome({ glide = false } = {}) {
    const w = stage.clientWidth || 1, h = stage.clientHeight || 1;
    arrange(w / h < 0.85 ? 'tall' : 'wide');
    if (typeof document !== 'undefined') {
      document.body.dataset.shape = shape;
      if (isShort(w, h)) document.body.dataset.short = 'true';
      else delete document.body.dataset.short;
    }
    if (away) aim();
    const margin = margins(w, h);
    const key = JSON.stringify([w, h, shape, margin].map((v) => (typeof v === 'object' ? Object.values(v).map((n) => n.toFixed(3)) : v)));
    if (key !== framed) {
      framed = key;
      for (const name of VIEWS) frame(name, margin, shots[name], w, h);
      if (!away && !glide) {
        look.position.copy(shotNow().position);
        look.target.copy(shotNow().target);
      }
    }
    moving = true;
    updateCamera(0);
  }

  function show(name) {
    if (!VIEWS.includes(name) || name === view) return false;
    view = name;
    moving = true;
    for (const fn of viewed) fn(name);
    return true;
  }

  function standBack(on) {
    if (backed === Boolean(on)) return;
    backed = Boolean(on);
    moving = true;
  }

  function focus(point, { radius = 6, pitch = 0.98 } = {}) {
    away = { point: point.clone(), radius, pitch, position: new GFX.Vector3(), target: new GFX.Vector3() };
    aim();
  }

  function aim() {
    if (!away) return;
    const w = stage.clientWidth || 1, h = stage.clientHeight || 1;
    const { point: p, radius: r } = away;
    const keep = [];
    for (const x of [p.x - r, p.x + r]) for (const y of [0, p.y + 2]) for (const z of [p.z - r, p.z + r]) keep.push(new GFX.Vector3(x, y, z));
    fit(keep, away.pitch, margins(w, h, awayCovers()), { ...CLOSE, width: w, height: h }, away);
    moving = true;
    updateCamera(0);
  }

  function release() {
    away = null;
    moving = true;
  }

  function updateCamera(dt) {
    if (!moving && !away) return;
    const want = away ?? shotNow();
    const k = dt > 0 ? 1 - Math.exp(-dt * (away ? 3.2 : 5.5)) : 0;
    look.position.lerp(want.position, k);
    look.target.lerp(want.target, k);
    const dist = look.position.distanceTo(look.target);
    camera.near = Math.max(0.5, dist / 60);
    camera.far = dist * 6;
    camera.updateProjectionMatrix();
    camera.position.copy(look.position);
    camera.lookAt(look.target);
    camera.updateMatrixWorld(true);
    if (look.position.distanceToSquared(want.position) < 1e-6 && look.target.distanceToSquared(want.target) < 1e-6) moving = false;
  }

  const viewed = new Set();

  frameHome();
  const observer = new ResizeObserver(() => frameHome());
  observer.observe(stage);

  return {
    room, camera, focus, release, updateCamera, show, standBack, frames, lights,
    frame: frameHome,
    set covers(fn) {
      covers = fn;
      framed = '';
      frameHome();
    },
    set awayCovers(fn) {
      awayCovers = fn;
      aim();
    },
    set finishAt(where) {
      if (where === finishAt) return;
      finishAt = where;
      framed = '';
      frameHome({ glide: true });
    },
    /** Only these on the pantry shelf, packed. */
    stock(keys) {
      stocked = keys.slice();
      const was = shape;
      shape = null;
      arrange(was);
      framed = '';
      frameHome({ glide: true });
    },
    get shape() { return shape; },
    get view() { return view; },
    get moving() { return moving; },
    onArrange(fn) {
      arranged.add(fn);
      return () => arranged.delete(fn);
    },
    onView(fn) {
      viewed.add(fn);
      return () => viewed.delete(fn);
    },
    ...things,
  };
}

/**
 * The light of a bakery in the morning: a warm key from up and to the left,
 * the one that casts; a soft cream fill over everything; and a pendant over
 * the bowl. The oven has its own lamp inside.
 */
function light({ stage, GFX }) {
  const scene = stage._scene;
  const renderer = stage._renderer;
  try {
    const env = studio(GFX);
    if (env) {
      const pmrem = new GFX.PMREMGenerator(renderer);
      scene.environment = pmrem.fromEquirectangular(env).texture;
      pmrem.dispose();
    }
  } catch {
  }
  scene.environmentIntensity = 0.72;

  scene.traverse((o) => {
    if (o.isHemisphereLight) {
      o.color.set(0xfff1e4);
      o.groundColor.set(0x8c6e60);
      o.intensity = 0.6;
    }
  });

  const key = stage._key;
  key.color.set(0xffecd6);
  key.intensity = 2.1;
  key.position.set(-26, 40, 22);
  key.target.position.set(0, 0, 0);
  key.target.updateMatrixWorld();
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 2;
  const cam = key.shadow.camera;
  cam.left = -50;
  cam.right = 50;
  cam.top = 50;
  cam.bottom = -50;
  cam.near = 1;
  cam.far = 140;
  cam.updateProjectionMatrix();

  scene.traverse((o) => {
    if (o.isDirectionalLight && o !== key) {
      o.color.set(0xe6ecff);
      o.intensity = 0.4;
      o.position.set(24, 18, 14);
    }
  });

  const pendant = new GFX.PointLight(0xffd9b0, 150, 70, 2);
  pendant.name = 'pendant';
  pendant.position.set(-14, 24, 6);
  scene.add(pendant);

  if (stage._ground) stage._ground.visible = false;
  return { key, pendant };
}
