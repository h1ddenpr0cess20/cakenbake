/**
 * The bakery's things: the oven, the scale, the tins and the jars the
 * ingredients come out of, the pans, the cooling rack, the cake stand, and
 * the tools — hand mixer, spatulas, piping bag, scoop, toothpicks, the
 * sprinkles and the spray.
 *
 * All at the kitchen's scale, inches, standing on y = 0 unless said, and
 * dressed alike: mint enamel and chrome, cream china, aluminum pans, and
 * paper labels in raspberry and gold.
 */

import { merge } from './merge.js';
import { brushed, walnut } from './textures.js';
import { jimmies, label, liner, parchment, screen } from './papers.js';
import { BOWL, buildBowl } from './cookware.js';

const v2 = (GFX, points) => points.map(([x, y]) => new GFX.Vector2(x, y));

function lathe(GFX, points, material, name, segments = 40) {
  const mesh = new GFX.Mesh(new GFX.LatheGeometry(v2(GFX, points), segments), material);
  mesh.name = name;
  return mesh;
}

function box(GFX, w, h, d, material, name, [x, y, z] = [0, 0, 0]) {
  const mesh = new GFX.Mesh(new GFX.BoxGeometry(w, h, d), material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  return mesh;
}

/** A rod from a to b, for wire: the rack, the oven's shelf, the element. */
function rod(GFX, a, b, r, sides = 6) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  const g = new GFX.CylinderGeometry(r, r, len, sides, 1, true);
  /** Stood up along y, then turned to point a → b. */
  const up = new GFX.Vector3(0, 1, 0), dir = new GFX.Vector3(dx / len, dy / len, dz / len);
  const q = new GFX.Quaternion().setFromUnitVectors(up, dir);
  const m = new GFX.Matrix4().makeRotationFromQuaternion(q);
  m.setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  g.applyMatrix4(m);
  return g;
}

/** Spun aluminum, for the pans: a new one each, since a pan's material is its own. */
let grain = undefined;
function aluminum(GFX, both = false) {
  if (grain === undefined) grain = brushed(GFX, 256, '#b8bcc0');
  return new GFX.MeshStandardMaterial({
    name: 'aluminum', color: 0xc9cdd1, map: grain, roughness: 0.38, metalness: 0.95, side: both ? GFX.DoubleSide : GFX.FrontSide,
  });
}

/** The finishes everything shares. */
let shared = null;
export function finishes(GFX) {
  if (shared) return shared;
  const steel = brushed(GFX, 256, '#b8bcc0');
  shared = {
    chrome: new GFX.MeshStandardMaterial({ name: 'chrome', color: 0xe4e7ea, roughness: 0.14, metalness: 1 }),
    alu: new GFX.MeshStandardMaterial({ name: 'aluminum', color: 0xc9cdd1, map: steel, roughness: 0.38, metalness: 0.95 }),
    steel: new GFX.MeshStandardMaterial({ name: 'steel', color: 0xd6d9dc, map: steel, roughness: 0.26, metalness: 1 }),
    mint: new GFX.MeshPhysicalMaterial({ name: 'mint-enamel', color: 0x9fcdb8, roughness: 0.3, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.12 }),
    cream: new GFX.MeshPhysicalMaterial({ name: 'cream-china', color: 0xf5eee2, roughness: 0.24, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.15 }),
    rasp: new GFX.MeshPhysicalMaterial({ name: 'raspberry-enamel', color: 0xc8384f, roughness: 0.3, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    black: new GFX.MeshStandardMaterial({ name: 'black', color: 0x1c1a19, roughness: 0.5, metalness: 0.1 }),
    gold: new GFX.MeshStandardMaterial({ name: 'gilt', color: 0xd8b26a, roughness: 0.28, metalness: 1 }),
    glass: new GFX.MeshPhysicalMaterial({
      name: 'glass', color: 0xf2f6f4, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.28, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false,
    }),
  };
  return shared;
}

/* -------------------------------------------------------------------- */
/* The oven                                                              */
/* -------------------------------------------------------------------- */

/**
 * A countertop oven, the size of a small range's: mint enamel, a chrome
 * handle along the top of a drop-down glass door, one rack, an element
 * along the floor that glows when it is on, a light inside, and on the
 * right a panel with the dial and a little screen. Its origin is the middle
 * of its footprint, on the counter; the door faces +z.
 */
export const OVEN = Object.freeze({
  w: 27, h: 16, d: 17,
  /** The inside: from the left wall in, the floor up, the back to the door. */
  cavity: { x: -2.4, w: 20, h: 10.4, d: 14.2, floor: 2.2 },
  rack: 3.0,
  panel: { x: 10.6, w: 4.6 },
  door: { h: 12.4 },
});

export function buildOven(GFX) {
  const f = finishes(GFX);
  const group = new GFX.Group();
  group.name = 'oven';
  const { w, h, d, cavity: C } = OVEN;
  const inside = new GFX.MeshStandardMaterial({ name: 'oven-inside', color: 0x2b2725, roughness: 0.55, metalness: 0.2 });
  const back = d / 2 - C.d - 0.4;
  /** The shell: a box open at the front of the cavity, built from its panels. */
  group.add(box(GFX, w, 1.4, d, f.mint, 'oven-top', [0, h - 0.7, 0]));
  group.add(box(GFX, w, C.floor - 0.6, d, f.mint, 'oven-base', [0, 0.6 + (C.floor - 0.6) / 2, 0]));
  const left = C.x - C.w / 2;
  group.add(box(GFX, left + w / 2, h - 1.4 - C.floor, d, f.mint, 'oven-left', [(-w / 2 + left) / 2, C.floor + (h - 1.4 - C.floor) / 2, 0]));
  const right = C.x + C.w / 2;
  group.add(box(GFX, w / 2 - right, h - 1.4 - C.floor, d, f.mint, 'oven-right', [(w / 2 + right) / 2, C.floor + (h - 1.4 - C.floor) / 2, 0]));
  group.add(box(GFX, C.w, h - 1.4 - C.floor, 0.4, f.mint, 'oven-back', [C.x, C.floor + (h - 1.4 - C.floor) / 2, back - 0.2]));
  /** Inside: dark enamel on the walls, floor and ceiling of the cavity. */
  const liner = new GFX.Group();
  liner.name = 'oven-liner';
  const ch = h - 1.4 - C.floor;
  liner.add(box(GFX, C.w, 0.05, C.d, inside, 'oven-floor', [C.x, C.floor + 0.03, d / 2 - C.d / 2]));
  liner.add(box(GFX, C.w, 0.05, C.d, inside, 'oven-ceiling', [C.x, C.floor + ch - 0.03, d / 2 - C.d / 2]));
  liner.add(box(GFX, 0.05, ch, C.d, inside, 'oven-wall-l', [C.x - C.w / 2 + 0.03, C.floor + ch / 2, d / 2 - C.d / 2]));
  liner.add(box(GFX, 0.05, ch, C.d, inside, 'oven-wall-r', [C.x + C.w / 2 - 0.03, C.floor + ch / 2, d / 2 - C.d / 2]));
  const backWall = box(GFX, C.w, ch, 0.05, new GFX.MeshStandardMaterial({ name: 'oven-back-wall', color: 0x2b2725, roughness: 0.55, metalness: 0.2, emissive: 0x3a1a08, emissiveIntensity: 0 }), 'oven-wall-back', [C.x, C.floor + ch / 2, d / 2 - C.d + 0.03]);
  liner.add(backWall);
  group.add(liner);
  /** Chrome feet. */
  for (const x of [-w / 2 + 2, w / 2 - 2]) for (const z of [-d / 2 + 2, d / 2 - 2]) {
    const foot = new GFX.Mesh(new GFX.CylinderGeometry(0.7, 0.8, 0.6, 16), f.chrome);
    foot.name = 'oven-foot';
    foot.position.set(x, 0.3, z);
    group.add(foot);
  }
  /** A chrome strip along the front edge of the top. */
  group.add(box(GFX, w, 0.3, 0.2, f.chrome, 'oven-trim', [0, h - 1.5, d / 2 + 0.05]));

  /** The element: a hairpin of rod along the floor, dull gray cold, orange hot. */
  const glow = new GFX.MeshStandardMaterial({ name: 'oven-element', color: 0x4a4644, roughness: 0.6, metalness: 0.4, emissive: 0xff5a1a, emissiveIntensity: 0 });
  const ey = C.floor + 0.6, z0 = d / 2 - C.d + 1.2, z1 = d / 2 - 1.6;
  const parts = [];
  for (const x of [C.x - C.w / 2 + 1.6, C.x - 3, C.x + 3, C.x + C.w / 2 - 1.6]) parts.push(rod(GFX, [x, ey, z0], [x, ey, z1], 0.16, 8));
  parts.push(rod(GFX, [C.x - C.w / 2 + 1.6, ey, z1], [C.x - 3, ey, z1], 0.16, 8));
  parts.push(rod(GFX, [C.x + 3, ey, z1], [C.x + C.w / 2 - 1.6, ey, z1], 0.16, 8));
  parts.push(rod(GFX, [C.x - 3, ey, z0], [C.x + 3, ey, z0], 0.16, 8));
  const element = new GFX.Mesh(merge(GFX, parts), glow);
  element.name = 'oven-element';
  group.add(element);

  /** The rack: a chrome wire shelf, the frame round and rods front to back. */
  const ry = C.floor + OVEN.rack;
  const rx0 = C.x - C.w / 2 + 0.3, rx1 = C.x + C.w / 2 - 0.3, rz0 = d / 2 - C.d + 0.4, rz1 = d / 2 - 0.5;
  const wires = [
    rod(GFX, [rx0, ry, rz0], [rx1, ry, rz0], 0.1), rod(GFX, [rx0, ry, rz1], [rx1, ry, rz1], 0.1),
    rod(GFX, [rx0, ry, rz0], [rx0, ry, rz1], 0.1), rod(GFX, [rx1, ry, rz0], [rx1, ry, rz1], 0.1),
  ];
  for (let x = rx0 + 0.9; x < rx1 - 0.4; x += 0.9) wires.push(rod(GFX, [x, ry - 0.05, rz0], [x, ry - 0.05, rz1], 0.055));
  for (const z of [rz0 + 4.5, rz1 - 4.5]) wires.push(rod(GFX, [rx0, ry - 0.12, z], [rx1, ry - 0.12, z], 0.07));
  const rack = new GFX.Mesh(merge(GFX, wires), f.chrome);
  rack.name = 'oven-rack';
  group.add(rack);
  /** Where a pan stands on the rack: a frame at the middle of the shelf. */
  const shelf = new GFX.Group();
  shelf.name = 'oven-shelf';
  shelf.position.set(C.x, ry + 0.1, d / 2 - C.d / 2);
  group.add(shelf);

  /** The light, in the top back corner: a warm bulb behind a little glass dome. */
  const bulb = new GFX.Mesh(new GFX.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new GFX.MeshStandardMaterial({
    name: 'oven-bulb', color: 0xfff2d8, roughness: 0.3, emissive: 0xffd8a0, emissiveIntensity: 0,
  }));
  bulb.name = 'oven-bulb';
  bulb.rotation.x = Math.PI;
  bulb.position.set(C.x + C.w / 2 - 1.4, C.floor + ch - 0.05, d / 2 - C.d + 1.5);
  group.add(bulb);
  const lamp = new GFX.PointLight(0xffd6a0, 0, 26, 2);
  lamp.name = 'oven-lamp';
  lamp.position.set(C.x, C.floor + ch - 1.5, d / 2 - C.d / 2);
  group.add(lamp);

  /** The door: hinged along its bottom edge, a chrome-framed window, the handle along the top. */
  const door = new GFX.Group();
  door.name = 'oven-door';
  door.position.set(C.x, C.floor - 0.5, d / 2 + 0.45);
  const DW = C.w + 1.4, DH = OVEN.door.h, T = 0.8;
  const frame = new GFX.Group();
  frame.add(box(GFX, DW, 2.2, T, f.mint, 'door-bottom', [0, 1.1, 0]));
  frame.add(box(GFX, DW, 1.6, T, f.mint, 'door-top', [0, DH - 0.8, 0]));
  frame.add(box(GFX, 1.8, DH - 3.8, T, f.mint, 'door-left', [-DW / 2 + 0.9, 2.2 + (DH - 3.8) / 2, 0]));
  frame.add(box(GFX, 1.8, DH - 3.8, T, f.mint, 'door-right', [DW / 2 - 0.9, 2.2 + (DH - 3.8) / 2, 0]));
  door.add(frame);
  const tint = new GFX.MeshPhysicalMaterial({
    name: 'door-glass', color: 0x2a2018, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.42, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false,
  });
  const pane = box(GFX, DW - 3.4, DH - 3.6, 0.12, tint, 'door-glass', [0, 2.2 + (DH - 3.8) / 2, 0.1]);
  door.add(pane);
  /** A chrome bead round the window. */
  const bead = [
    rod(GFX, [-DW / 2 + 1.8, 2.2, T / 2], [DW / 2 - 1.8, 2.2, T / 2], 0.09),
    rod(GFX, [-DW / 2 + 1.8, DH - 1.6, T / 2], [DW / 2 - 1.8, DH - 1.6, T / 2], 0.09),
    rod(GFX, [-DW / 2 + 1.8, 2.2, T / 2], [-DW / 2 + 1.8, DH - 1.6, T / 2], 0.09),
    rod(GFX, [DW / 2 - 1.8, 2.2, T / 2], [DW / 2 - 1.8, DH - 1.6, T / 2], 0.09),
  ];
  door.add(new GFX.Mesh(merge(GFX, bead), f.chrome));
  /** The handle: a chrome bar on two posts. */
  const handle = new GFX.Group();
  handle.name = 'door-handle';
  const bar = new GFX.Mesh(new GFX.CylinderGeometry(0.28, 0.28, DW - 5, 18), f.chrome);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, DH - 1.0, T / 2 + 1.1);
  handle.add(bar);
  for (const x of [-(DW - 6) / 2, (DW - 6) / 2]) {
    const post = new GFX.Mesh(new GFX.CylinderGeometry(0.18, 0.22, 1.2, 12), f.chrome);
    post.rotation.x = Math.PI / 2;
    post.position.set(x, DH - 1.0, T / 2 + 0.55);
    handle.add(post);
  }
  door.add(handle);
  group.add(door);

  /** The panel: the dial, its numbers round it on a cream plate, the screen and the lamp. */
  const P = OVEN.panel;
  const face = box(GFX, P.w, h - 3.4, 0.12, f.cream, 'oven-panel', [P.x, C.floor + (h - 3.4) / 2 - 0.4, d / 2 + 0.06]);
  group.add(face);
  const lcd = screen(GFX, { width: 256, height: 112 });
  const display = new GFX.Mesh(new GFX.PlaneGeometry(3.6, 1.6), new GFX.MeshBasicMaterial({ name: 'oven-screen', color: lcd.texture ? 0xffffff : 0x1a1210, map: lcd.texture }));
  display.name = 'oven-screen';
  display.position.set(P.x, h - 3.6, d / 2 + 0.14);
  group.add(display);
  const knob = new GFX.Group();
  knob.name = 'oven-knob';
  const skirt = new GFX.Mesh(new GFX.CylinderGeometry(1.45, 1.55, 0.35, 40), f.chrome);
  skirt.rotation.x = Math.PI / 2;
  knob.add(skirt);
  const cap = lathe(GFX, [[0, 0.95], [0.9, 0.95], [1.05, 0.8], [1.1, 0.2], [1.2, 0]], f.black, 'knob-cap', 32);
  cap.rotation.x = Math.PI / 2;
  knob.add(cap);
  const pointer = box(GFX, 0.16, 0.9, 0.12, f.cream, 'knob-pointer', [0, 0.55, 1.0]);
  knob.add(pointer);
  knob.position.set(P.x, C.floor + 4.4, d / 2 + 0.2);
  group.add(knob);
  const lampMat = new GFX.MeshStandardMaterial({ name: 'oven-pilot', color: 0x6a3a1a, roughness: 0.3, emissive: 0xff8a2a, emissiveIntensity: 0 });
  const pilot = new GFX.Mesh(new GFX.SphereGeometry(0.22, 12, 8), lampMat);
  pilot.name = 'oven-pilot';
  pilot.position.set(P.x, C.floor + 1.7, d / 2 + 0.16);
  group.add(pilot);

  let doorAngle = 0;
  return {
    group, door, knob, shelf, handle,
    /** Opens the door as far as `k` of the way, 0 shut, 1 dropped open. */
    setDoor(k) {
      doorAngle = k;
      door.rotation.x = k * 1.42;
    },
    get doorAngle() { return doorAngle; },
    /** The element and the pilot lamp glow as `k`, 0 cold to 1 lit; the light inside is on or off. */
    setHeat(k, lightOn) {
      glow.emissiveIntensity = k * 2.2;
      glow.color.setHex(k > 0.05 ? 0x6a3a2a : 0x4a4644);
      lampMat.emissiveIntensity = k > 0.5 ? 2.5 : 0;
      bulb.material.emissiveIntensity = lightOn ? 2.4 : 0;
      lamp.intensity = (lightOn ? 22 : 0) + k * 6;
      backWall.material.emissiveIntensity = k * 0.25 + (lightOn ? 0.15 : 0);
    },
    /** The dial turned to `t`, 0 to 1 over its sweep. */
    setDial(t) {
      knob.rotation.z = -t * Math.PI * 1.5;
    },
    display: lcd.draw,
  };
}

/* -------------------------------------------------------------------- */
/* The scale                                                             */
/* -------------------------------------------------------------------- */

/** A kitchen scale: a cream body, a steel platform, a little screen at the front and the tare button. */
export const SCALE = Object.freeze({ w: 8.4, d: 9.2, h: 1.1 });

export function buildScale(GFX) {
  const f = finishes(GFX);
  const group = new GFX.Group();
  group.name = 'scale';
  const shape = new GFX.Shape();
  const W = SCALE.w / 2, D = SCALE.d / 2, R = 1.2;
  shape.moveTo(-W + R, -D);
  shape.lineTo(W - R, -D);
  shape.quadraticCurveTo(W, -D, W, -D + R);
  shape.lineTo(W, D - R);
  shape.quadraticCurveTo(W, D, W - R, D);
  shape.lineTo(-W + R, D);
  shape.quadraticCurveTo(-W, D, -W, D - R);
  shape.lineTo(-W, -D + R);
  shape.quadraticCurveTo(-W, -D, -W + R, -D);
  const body = new GFX.ExtrudeGeometry(shape, { depth: SCALE.h - 0.3, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 3, curveSegments: 8 });
  body.rotateX(-Math.PI / 2);
  body.translate(0, 0.15, 0);
  body.computeVertexNormals();
  const mesh = new GFX.Mesh(body, f.cream);
  mesh.name = 'scale-body';
  group.add(mesh);
  const plate = new GFX.Mesh(new GFX.CylinderGeometry(3.4, 3.4, 0.14, 48), f.steel);
  plate.name = 'scale-plate';
  plate.position.set(0, SCALE.h + 0.07, -0.8);
  group.add(plate);
  const lcd = screen(GFX, { width: 256, height: 96, glow: '#bfe9d2', ground: '#14221c' });
  const display = new GFX.Mesh(new GFX.PlaneGeometry(3.0, 1.1), new GFX.MeshBasicMaterial({ name: 'scale-screen', color: lcd.texture ? 0xffffff : 0x14221c, map: lcd.texture }));
  display.name = 'scale-screen';
  display.rotation.x = -Math.PI / 2 + 0.25;
  display.position.set(-0.8, SCALE.h + 0.02, D - 1.0);
  group.add(display);
  const button = new GFX.Mesh(new GFX.CylinderGeometry(0.42, 0.42, 0.14, 20), f.rasp);
  button.name = 'scale-tare';
  button.position.set(2.5, SCALE.h + 0.04, D - 1.0);
  group.add(button);
  return { group, top: SCALE.h + 0.14, plate, button, display: lcd.draw, center: [0, -0.8] };
}

/* -------------------------------------------------------------------- */
/* Bowls                                                                 */
/* -------------------------------------------------------------------- */

/** The mixing bowl: the china one, a size up, in cream with a raspberry band. */
export const MIX_SCALE = 1.4;

export function buildMixingBowl(GFX) {
  const bowl = buildBowl(GFX);
  bowl.group.scale.setScalar(MIX_SCALE);
  bowl.group.traverse((o) => {
    if (o.name === 'bowl-outside') o.material.color.setHex(0xc8384f);
    if (o.name === 'bowl-inside') o.material.color.setHex(0xf6f0e6);
  });
  return { ...bowl, floor: bowl.floor * MIX_SCALE, rim: BOWL.rim * MIX_SCALE, depth: BOWL.depth * MIX_SCALE };
}

/* -------------------------------------------------------------------- */
/* Pans                                                                  */
/* -------------------------------------------------------------------- */

/** An 8-inch round cake pan: spun aluminum, 2 inches deep, a rolled rim. */
export const ROUND = Object.freeze({ r: 4, depth: 2, wall: 0.06 });

export function buildRoundPan(GFX) {
  const group = new GFX.Group();
  group.name = 'round-pan';
  const { r, depth } = ROUND;
  const pts = [[0, 0.06], [r - 0.15, 0.06], [r, 0.2], [r + 0.04, depth], [r + 0.12, depth + 0.06], [r + 0.2, depth], [r + 0.12, depth - 0.1], [r + 0.08, 0.15], [r - 0.15, 0], [0, 0]];
  const mesh = lathe(GFX, pts, aluminum(GFX, true), 'pan', 64);
  group.add(mesh);
  /** A greased pan: a soft sheen and a dusting of flour on the inside. */
  const sheen = lathe(GFX, [[0, 0.075], [r - 0.15, 0.075], [r - 0.03, 0.22], [r - 0.01, depth - 0.05]], new GFX.MeshPhysicalMaterial({
    name: 'grease', color: 0xf4efe4, roughness: 0.5, transparent: true, opacity: 0, depthWrite: false, side: GFX.DoubleSide,
  }), 'pan-grease', 64);
  group.add(sheen);
  return {
    group,
    floor: 0.07,
    greased(k) { sheen.material.opacity = 0.35 * k; },
  };
}

/** A twelve-cup muffin tin: four by three, each cup lined with a pleated paper liner. */
export const TIN = Object.freeze({ cols: 4, rows: 3, pitch: 2.8, r: 1.3, rb: 1.0, depth: 1.3, edge: 0.7 });

export function buildTin(GFX) {
  const group = new GFX.Group();
  group.name = 'muffin-tin';
  const { cols, rows, pitch, r, depth, edge } = TIN;
  const W = cols * pitch + edge * 2, D = rows * pitch + edge * 2;
  const metal = new GFX.MeshStandardMaterial({ name: 'tin', color: 0x8d9196, roughness: 0.42, metalness: 0.9, side: GFX.DoubleSide });
  const cups = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) cups.push({ x: (i - (cols - 1) / 2) * pitch, z: (j - (rows - 1) / 2) * pitch });
  /** The top: for each cup, its square of plate with the round hole in it, fanned from the circle out to the square. */
  const pos = [], idx = [];
  const N = 32;
  for (const c of cups) {
    const base = pos.length / 3;
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const s = (pitch / 2) / Math.max(Math.abs(ca), Math.abs(sa));
      pos.push(c.x + ca * r, depth, c.z + sa * r, c.x + ca * s, depth, c.z + sa * s);
      if (k < N) {
        const v = base + k * 2;
        idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
  }
  const top = new GFX.BufferGeometry();
  top.setAttribute('position', new GFX.Float32BufferAttribute(pos, 3));
  top.setIndex(idx);
  top.computeVertexNormals();
  const plate = new GFX.Mesh(top, metal);
  plate.name = 'tin-top';
  group.add(plate);
  /** A rolled edge all round, and the walls down to the counter. */
  const rimGeo = [
    rod(GFX, [-W / 2, depth, -D / 2], [W / 2, depth, -D / 2], 0.14), rod(GFX, [-W / 2, depth, D / 2], [W / 2, depth, D / 2], 0.14),
    rod(GFX, [-W / 2, depth, -D / 2], [-W / 2, depth, D / 2], 0.14), rod(GFX, [W / 2, depth, -D / 2], [W / 2, depth, D / 2], 0.14),
  ];
  group.add(new GFX.Mesh(merge(GFX, rimGeo), metal));
  const flatEdge = (w, d, x, z) => group.add(box(GFX, w, 0.04, d, metal, 'tin-edge', [x, depth, z]));
  flatEdge(W, edge, 0, -D / 2 + edge / 2);
  flatEdge(W, edge, 0, D / 2 - edge / 2);
  flatEdge(edge, D - edge * 2, -W / 2 + edge / 2, 0);
  flatEdge(edge, D - edge * 2, W / 2 - edge / 2, 0);
  const tinCups = [];
  for (const c of cups) {
    const g = new GFX.LatheGeometry(v2(GFX, [[r + 0.02, depth], [TIN.rb + 0.04, 0], [0, 0]]), 32);
    g.translate(c.x, 0, c.z);
    tinCups.push(g);
  }
  group.add(new GFX.Mesh(merge(GFX, tinCups), metal));
  const liners = cups.map((c, i) => {
    const m = linerMesh(GFX);
    m.name = `liner-${i}`;
    m.position.set(c.x, 0, c.z);
    group.add(m);
    return m;
  });
  return { group, cups, liners, w: W, d: D, floor: 0.04 };
}

let linerParts = null;
/** A pleated paper liner, for a cup of the tin or a cupcake out of it: one geometry and paper for all. */
export function linerMesh(GFX) {
  if (!linerParts) {
    const { r, depth } = TIN;
    const paper = liner(GFX);
    const material = new GFX.MeshStandardMaterial({ name: 'liner', color: paper ? 0xffffff : 0xf3d6dc, map: paper, roughness: 0.85, metalness: 0, side: GFX.DoubleSide });
    const geometry = new GFX.LatheGeometry(v2(GFX, [[0, 0.02], [TIN.rb, 0.02], [r - 0.02, depth + 0.02], [r + 0.05, depth + 0.12]]), 48);
    /** Pleats: the liner's wall in and out round it. */
    const cp = geometry.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i), z = cp.getZ(i), a = Math.atan2(z, x);
      const k = 1 + 0.035 * Math.cos(a * 24);
      cp.setX(i, x * k);
      cp.setZ(i, z * k);
    }
    geometry.computeVertexNormals();
    linerParts = { geometry, material };
  }
  const m = new GFX.Mesh(linerParts.geometry, linerParts.material);
  m.name = 'liner';
  return m;
}

/** A rimmed half-sheet, lined with parchment. */
export const SHEET_PAN = Object.freeze({ w: 16.4, d: 11.6, rim: 0.8 });

export function buildSheet(GFX) {
  const group = new GFX.Group();
  group.name = 'sheet-pan';
  const { w, d, rim } = SHEET_PAN;
  const metal = aluminum(GFX, true);
  group.add(box(GFX, w, 0.06, d, metal, 'sheet-floor', [0, 0.03, 0]));
  const walls = [
    box(GFX, w, rim, 0.06, metal, 'sheet-wall', [0, rim / 2, -d / 2]), box(GFX, w, rim, 0.06, metal, 'sheet-wall', [0, rim / 2, d / 2]),
    box(GFX, 0.06, rim, d, metal, 'sheet-wall', [-w / 2, rim / 2, 0]), box(GFX, 0.06, rim, d, metal, 'sheet-wall', [w / 2, rim / 2, 0]),
  ];
  for (const m of walls) group.add(m);
  const roll = [
    rod(GFX, [-w / 2, rim, -d / 2], [w / 2, rim, -d / 2], 0.12), rod(GFX, [-w / 2, rim, d / 2], [w / 2, rim, d / 2], 0.12),
    rod(GFX, [-w / 2, rim, -d / 2], [-w / 2, rim, d / 2], 0.12), rod(GFX, [w / 2, rim, -d / 2], [w / 2, rim, d / 2], 0.12),
  ];
  group.add(new GFX.Mesh(merge(GFX, roll), metal));
  const paper = parchment(GFX);
  if (paper) paper.repeat.set(1.5, 1);
  const sheet = box(GFX, w - 0.5, 0.01, d - 0.5, new GFX.MeshStandardMaterial({ name: 'parchment', color: paper ? 0xffffff : 0xefe6d3, map: paper, roughness: 0.9 }), 'parchment', [0, 0.07, 0]);
  group.add(sheet);
  return { group, floor: 0.08 };
}

/** A chrome cooling rack on little feet: a grid of wire. */
export const RACK = Object.freeze({ w: 18, d: 12, h: 0.7 });

export function buildRack(GFX) {
  const f = finishes(GFX);
  const group = new GFX.Group();
  group.name = 'cooling-rack';
  const { w, d, h } = RACK;
  const wires = [
    rod(GFX, [-w / 2, h, -d / 2], [w / 2, h, -d / 2], 0.09), rod(GFX, [-w / 2, h, d / 2], [w / 2, h, d / 2], 0.09),
    rod(GFX, [-w / 2, h, -d / 2], [-w / 2, h, d / 2], 0.09), rod(GFX, [w / 2, h, -d / 2], [w / 2, h, d / 2], 0.09),
  ];
  for (let x = -w / 2 + 0.6; x < w / 2; x += 0.6) wires.push(rod(GFX, [x, h - 0.06, -d / 2], [x, h - 0.06, d / 2], 0.04, 5));
  for (let z = -d / 2 + 0.6; z < d / 2; z += 0.6) wires.push(rod(GFX, [-w / 2, h - 0.12, z], [w / 2, h - 0.12, z], 0.04, 5));
  for (const x of [-w / 2 + 0.5, w / 2 - 0.5]) for (const z of [-d / 2 + 0.5, d / 2 - 0.5]) wires.push(rod(GFX, [x, 0, z], [x, h, z], 0.07));
  const mesh = new GFX.Mesh(merge(GFX, wires), f.chrome);
  mesh.name = 'rack-wire';
  group.add(mesh);
  return { group, top: h + 0.05 };
}

/** A cake stand that turns: a cast base, a pedestal and a white platter on top. */
export const STAND = Object.freeze({ r: 5.8, h: 3.2 });

export function buildStand(GFX) {
  const f = finishes(GFX);
  const group = new GFX.Group();
  group.name = 'cake-stand';
  const base = lathe(GFX, [[0, 0], [3.2, 0], [3.3, 0.25], [2.6, 0.5], [0.9, 0.8], [0.7, STAND.h - 0.4], [0, STAND.h - 0.4]], f.cream, 'stand-base', 48);
  group.add(base);
  const top = new GFX.Group();
  top.name = 'stand-top';
  top.position.y = STAND.h - 0.4;
  const platter = lathe(GFX, [[0, 0], [STAND.r - 0.3, 0], [STAND.r, 0.12], [STAND.r + 0.05, 0.4], [STAND.r - 0.1, 0.45], [STAND.r - 0.35, 0.38], [0, 0.38]].reverse(), f.cream, 'stand-platter', 72);
  top.add(platter);
  const gilt = new GFX.Mesh(new GFX.TorusGeometry(STAND.r + 0.02, 0.045, 8, 96), f.gold);
  gilt.rotation.x = Math.PI / 2;
  gilt.position.y = 0.42;
  top.add(gilt);
  group.add(top);
  return { group, top, surface: STAND.h - 0.4 + 0.39 };
}

/* -------------------------------------------------------------------- */
/* Tools                                                                 */
/* -------------------------------------------------------------------- */

/**
 * A hand mixer: a mint body with a handle over it, the switch on top, and
 * two beaters under it. Built standing on its beaters' tips at y = 0, nose
 * toward +z.
 */
export function buildMixer(GFX) {
  const f = finishes(GFX);
  const group = new GFX.Group();
  group.name = 'mixer';
  const body = new GFX.Mesh(new GFX.SphereGeometry(1, 32, 20), f.mint);
  body.scale.set(1.45, 1.35, 2.9);
  body.position.set(0, 5.6, 0.2);
  group.add(body);
  const grip = new GFX.Mesh(new GFX.TorusGeometry(2.1, 0.42, 14, 40, Math.PI), f.mint);
  grip.rotation.y = Math.PI / 2;
  grip.scale.set(1, 0.75, 1);
  grip.position.set(0, 6.2, -0.4);
  group.add(grip);
  const nose = new GFX.Mesh(new GFX.CylinderGeometry(0.9, 1.1, 0.4, 24), f.chrome);
  nose.position.set(0, 4.35, 0.9);
  group.add(nose);
  const sw = box(GFX, 0.5, 0.25, 0.9, f.cream, 'mixer-switch', [0, 7.75, -0.8]);
  group.add(sw);
  /** The beaters: four wire blades round a shaft each, and they turn. */
  const beaters = [];
  for (const x of [-0.55, 0.55]) {
    const b = new GFX.Group();
    b.position.set(x, 0, 0.9);
    const shaft = new GFX.Mesh(new GFX.CylinderGeometry(0.07, 0.07, 4.3, 8), f.chrome);
    shaft.position.y = 2.2;
    b.add(shaft);
    const blade = new GFX.TorusGeometry(0.55, 0.045, 6, 24, Math.PI);
    for (let k = 0; k < 4; k++) {
      const m = new GFX.Mesh(blade, f.chrome);
      m.rotation.y = (k / 4) * Math.PI;
      m.rotation.z = Math.PI;
      m.scale.set(1, 1.6, 1);
      m.position.y = 0.9;
      b.add(m);
    }
    group.add(b);
    beaters.push(b);
  }
  return {
    group, beaters,
    spin(dt, speed) {
      for (const [k, b] of beaters.entries()) b.rotation.y += dt * speed * 40 * (k ? -1 : 1);
    },
  };
}

/** A rubber spatula: a white silicone paddle on a raspberry handle. Built lying along +z, the paddle at the front. */
export function buildRubberSpatula(GFX) {
  const f = finishes(GFX);
  const group = new GFX.Group();
  group.name = 'rubber-spatula';
  const handle = new GFX.Mesh(new GFX.CylinderGeometry(0.22, 0.26, 7, 16), f.rasp);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, 0.26, -3.4);
  group.add(handle);
  const paddle = new GFX.Mesh(new GFX.SphereGeometry(1, 24, 12), new GFX.MeshPhysicalMaterial({ name: 'silicone', color: 0xf4f1ec, roughness: 0.6, sheen: 0.3 }));
  paddle.scale.set(1.15, 0.12, 1.5);
  paddle.position.set(0, 0.14, 1.2);
  group.add(paddle);
  return { group };
}

/** An offset spatula: a long round-ended steel blade, a bend, a walnut handle. Built with the blade flat on y = 0 along +z. */
export function buildOffset(GFX) {
  const f = finishes(GFX);
  const group = new GFX.Group();
  group.name = 'offset-spatula';
  const shape = new GFX.Shape();
  const L = 5.2, W = 0.55;
  shape.moveTo(-W, 0);
  shape.lineTo(-W, L);
  shape.quadraticCurveTo(-W, L + W * 1.3, 0, L + W * 1.3);
  shape.quadraticCurveTo(W, L + W * 1.3, W, L);
  shape.lineTo(W, 0);
  shape.lineTo(-W, 0);
  const g = new GFX.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 12 });
  g.rotateX(Math.PI / 2);
  const blade = new GFX.Mesh(g, f.steel);
  blade.name = 'offset-blade';
  group.add(blade);
  const neck = new GFX.Mesh(new GFX.BoxGeometry(0.5, 0.03, 1.1), f.steel);
  neck.rotation.x = 0.6;
  neck.position.set(0, 0.3, -0.45);
  group.add(neck);
  const grain = walnut(GFX, { seed: 51 });
  const wood = new GFX.MeshPhysicalMaterial({ name: 'walnut', color: grain ? 0xffffff : 0x4a2f1d, map: grain, roughness: 0.4, clearcoat: 0.5 });
  const handle = new GFX.Mesh(new GFX.CylinderGeometry(0.3, 0.36, 4.4, 16), wood);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, 0.62, -3.1);
  group.add(handle);
  /** Frosting on the blade when it is loaded. */
  const load = new GFX.Mesh(new GFX.SphereGeometry(1, 20, 12), new GFX.MeshPhysicalMaterial({ name: 'blade-frosting', color: 0xfbf3e4, roughness: 0.55, sheen: 0.4 }));
  load.scale.set(0.5, 0.3, 1.2);
  load.position.set(0, 0.2, 3.6);
  load.visible = false;
  group.add(load);
  return {
    group, load,
    loaded(grams, color) {
      load.visible = grams > 1;
      const k = Math.min(1.4, 0.5 + grams / 60);
      load.scale.set(0.5 * k, 0.32 * k, 1.2 * k);
      if (color) load.material.color.setRGB(color[0], color[1], color[2]);
    },
  };
}

/** A piping bag: a cone of frosting in a clear bag, twisted at the top, a steel star tip. Built tip down at y = 0. */
export function buildPipingBag(GFX) {
  const f = finishes(GFX);
  const group = new GFX.Group();
  group.name = 'piping-bag';
  const fill = new GFX.MeshPhysicalMaterial({ name: 'bag-frosting', color: 0xfbf3e4, roughness: 0.5, sheen: 0.4 });
  const cone = lathe(GFX, [[0, 0.9], [0.35, 0.9], [1.3, 4.2], [1.4, 5.0], [0.9, 5.9], [0.3, 6.3], [0, 6.4]], fill, 'bag-fill', 32);
  group.add(cone);
  const bag = lathe(GFX, [[0.37, 0.85], [1.36, 4.2], [1.46, 5.0], [0.95, 5.95], [0.3, 6.4], [0.26, 7.4], [0.4, 7.9]], new GFX.MeshPhysicalMaterial({
    name: 'bag', color: 0xffffff, roughness: 0.15, transparent: true, opacity: 0.35, depthWrite: false, clearcoat: 1,
  }), 'bag', 32);
  group.add(bag);
  const tip = lathe(GFX, [[0.08, 0], [0.18, 0], [0.42, 0.95], [0.38, 0.98], [0.08, 0.02]], f.steel, 'bag-tip', 8);
  group.add(tip);
  return { group, fill };
}

/** A cookie scoop: a steel bowl on a squeeze handle. Built bowl down at y = 0. */
export function buildScoop(GFX) {
  const f = finishes(GFX);
  const group = new GFX.Group();
  group.name = 'scoop';
  const cup = new GFX.Mesh(new GFX.SphereGeometry(0.95, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), f.steel);
  cup.material = new GFX.MeshStandardMaterial({ name: 'scoop-steel', color: 0xd6d9dc, roughness: 0.26, metalness: 1, side: GFX.DoubleSide });
  cup.position.y = 0.95;
  group.add(cup);
  const arm = new GFX.Mesh(new GFX.BoxGeometry(0.3, 0.12, 4), f.steel);
  arm.position.set(0, 1.05, -2.6);
  group.add(arm);
  const grip = new GFX.Mesh(new GFX.CylinderGeometry(0.28, 0.28, 2.6, 12), f.black);
  grip.rotation.x = Math.PI / 2;
  grip.position.set(0, 1.05, -4.4);
  group.add(grip);
  const dough = new GFX.Mesh(new GFX.SphereGeometry(0.88, 16, 10), new GFX.MeshStandardMaterial({ name: 'scoop-dough', color: 0xb98a55, roughness: 0.8 }));
  dough.position.y = 0.95;
  dough.visible = false;
  group.add(dough);
  return { group, dough };
}

/** A jar of toothpicks: a short glass jar with a bundle of wooden picks in it. */
export function buildToothpicks(GFX) {
  const f = finishes(GFX);
  const group = new GFX.Group();
  group.name = 'toothpicks';
  group.add(lathe(GFX, [[0, 0], [0.8, 0], [0.85, 0.1], [0.85, 2.0], [0.83, 2.06], [0.79, 2.04], [0.77, 1.95], [0.77, 0.16], [0.7, 0.12], [0, 0.12]], f.glass, 'pick-jar', 24));
  const wood = new GFX.MeshStandardMaterial({ name: 'pick', color: 0xdcc39a, roughness: 0.8 });
  const sticks = [];
  for (let k = 0; k < 18; k++) {
    const a = k * 2.4, r = 0.15 + (k % 4) * 0.12;
    sticks.push(rod(GFX, [Math.cos(a) * r, 0.1, Math.sin(a) * r], [Math.cos(a) * (r + 0.3), 2.6 + (k % 3) * 0.15, Math.sin(a) * (r + 0.3)], 0.035, 4));
  }
  group.add(new GFX.Mesh(merge(GFX, sticks), wood));
  /** The one in the hand. */
  const pick = new GFX.Mesh(rod(GFX, [0, 0, 0], [0, 2.6, 0], 0.04, 5), wood);
  pick.name = 'pick-held';
  return { group, pick };
}

/** A jar of sprinkles with a shaker lid. */
export function buildSprinkles(GFX) {
  const f = finishes(GFX);
  const group = new GFX.Group();
  group.name = 'sprinkles';
  const fill = jimmies(GFX);
  const inside = lathe(GFX, [[0, 0.1], [0.95, 0.1], [0.95, 2.4], [0, 2.4]], new GFX.MeshStandardMaterial({ name: 'jimmies', color: fill ? 0xffffff : 0xe07080, map: fill, roughness: 0.7 }), 'jar-fill', 32);
  group.add(inside);
  group.add(lathe(GFX, [[0, 0], [1.0, 0], [1.05, 0.12], [1.05, 2.9], [0.98, 3.0]], f.glass, 'jar-glass', 32));
  const lid = new GFX.Mesh(new GFX.CylinderGeometry(1.08, 1.08, 0.5, 32), f.rasp);
  lid.position.y = 3.2;
  group.add(lid);
  return { group };
}

/** A can of baking spray: a red can with a white cap. */
export function buildSpray(GFX) {
  const f = finishes(GFX);
  const group = new GFX.Group();
  group.name = 'spray';
  const art = label(GFX, { title: 'Bake Spray', over: 'non-stick', under: 'with flour', ground: '#c8384f', ink: '#fff4e4', accent: '#f6d48a', width: 512, height: 256, size: 76 });
  /** Open-ended, so the label goes round the side only and never onto a lid under the dome. */
  const can = new GFX.Mesh(new GFX.CylinderGeometry(1, 1, 5.4, 32, 1, true), new GFX.MeshStandardMaterial({ name: 'spray-can', color: art ? 0xffffff : 0xc8384f, map: art, roughness: 0.35, metalness: 0.4 }));
  can.position.y = 2.7;
  can.rotation.y = -Math.PI / 2;
  group.add(can);
  const dome = new GFX.MeshStandardMaterial({ name: 'spray-dome', color: 0xe4e7ea, roughness: 0.2, metalness: 1, side: GFX.DoubleSide });
  group.add(lathe(GFX, [[0, 6.1], [0.4, 6.1], [0.85, 5.9], [1, 5.4], [1, 5.3]], dome, 'spray-dome', 24));
  const cap = new GFX.Mesh(new GFX.CylinderGeometry(0.42, 0.42, 0.5, 16), f.cream);
  cap.position.y = 6.3;
  group.add(cap);
  return { group };
}

/* -------------------------------------------------------------------- */
/* The pantry                                                            */
/* -------------------------------------------------------------------- */

/**
 * What every ingredient comes in, and how it looks. A tin, a canister, a
 * bag, a box or a bottle, each with its label facing the cook.
 */
const PANTRY = Object.freeze({
  flour: { kind: 'bag', w: 4.6, d: 3.2, h: 7.2, ground: '#f3ead8', ink: '#6a1f2b', accent: '#b08a3e', title: 'Flour', over: 'all-purpose', under: 'unbleached' },
  sugar: { kind: 'canister', r: 2.1, h: 5.4, color: 0xf5eee2, ground: '#f5eee2', ink: '#c8384f', accent: '#c8384f', title: 'Sugar', over: 'granulated', under: 'pure cane' },
  brown: { kind: 'canister', r: 1.8, h: 4.4, color: 0x9fcdb8, ground: '#9fcdb8', ink: '#4a2416', accent: '#4a2416', title: 'Brown', over: 'light', under: 'packed' },
  cocoa: { kind: 'tin', r: 1.5, h: 4.0, color: 0x5a2a1c, ground: '#5a2a1c', ink: '#f6e4c4', accent: '#d8b26a', title: 'Cocoa', over: 'dutch process', under: 'unsweetened' },
  powder: { kind: 'tin', r: 1.15, h: 3.0, color: 0xc8384f, ground: '#c8384f', ink: '#fff4e4', accent: '#f6d48a', title: 'Baking Powder', over: 'double acting', under: '', size: 70 },
  soda: { kind: 'box', w: 2.4, d: 1.4, h: 3.2, ground: '#f2a93b', ink: '#3a2010', accent: '#3a2010', title: 'Soda', over: 'baking', under: 'bicarbonate' },
  salt: { kind: 'tin', r: 1.2, h: 3.4, color: 0x3a6fa8, ground: '#3a6fa8', ink: '#ffffff', accent: '#ffffff', title: 'Salt', over: 'fine', under: '' },
  vanilla: { kind: 'bottle', r: 0.65, h: 3.4, color: 0x3a1c0c, ground: '#f1e8d2', ink: '#3a1c0c', accent: '#b08a3e', title: 'Vanilla', over: 'pure extract', under: '' },
  milk: { kind: 'milk', r: 1.25, h: 6.4, ground: '#ffffff', ink: '#3a6fa8', accent: '#3a6fa8', title: 'Milk', over: 'whole', under: 'fresh' },
  chips: { kind: 'bag', w: 4.0, d: 1.6, h: 5.8, ground: '#4a2416', ink: '#f6e4c4', accent: '#d8b26a', title: 'Chips', over: 'semisweet', under: 'chocolate' },
});

export const PANTRY_ITEMS = Object.freeze(Object.keys(PANTRY));

/** A container for `kind`, standing on y = 0, label to +z; `height` is how tall it stands, `mouth` where it pours from. */
export function buildContainer(GFX, kind) {
  const spec = PANTRY[kind];
  const f = finishes(GFX);
  const group = new GFX.Group();
  group.name = `pantry-${kind}`;
  const art = label(GFX, { title: spec.title, over: spec.over, under: spec.under, ground: spec.ground, ink: spec.ink, accent: spec.accent, size: spec.size ?? 92 });
  const paper = new GFX.MeshStandardMaterial({ name: `${kind}-label`, color: art ? 0xffffff : 0xf1e8d2, map: art, roughness: 0.8 });
  let height = spec.h;
  if (spec.kind === 'canister' || spec.kind === 'tin') {
    const body = new GFX.MeshPhysicalMaterial({ name: `${kind}-body`, color: spec.color, roughness: spec.kind === 'tin' ? 0.35 : 0.25, metalness: spec.kind === 'tin' ? 0.5 : 0, clearcoat: 0.7 });
    const R = spec.r, H = spec.h;
    group.add(lathe(GFX, [[0, 0], [R - 0.1, 0], [R, 0.1], [R, H], [0, H]], body, `${kind}-body`, 40));
    const lid = lathe(GFX, [[0, H + 0.5], [R + 0.05, H + 0.5], [R + 0.08, H + 0.4], [R + 0.08, H - 0.1], [R + 0.02, H - 0.12]].reverse(), spec.kind === 'tin' ? f.gold : body, `${kind}-lid`, 40);
    group.add(lid);
    if (spec.kind === 'canister') {
      const knob = new GFX.Mesh(new GFX.SphereGeometry(0.4, 16, 10), f.gold);
      knob.position.y = H + 0.7;
      group.add(knob);
    }
    const span = 2.1;
    const band = new GFX.Mesh(new GFX.CylinderGeometry(R + 0.01, R + 0.01, H * 0.55, 32, 1, true, -span / 2, span), paper);
    band.position.y = H * 0.48;
    group.add(band);
    height = H + 0.8;
  } else if (spec.kind === 'bag' || spec.kind === 'box') {
    const bag = new GFX.MeshStandardMaterial({ name: `${kind}-paper`, color: new GFX.Color(spec.ground), roughness: 0.9 });
    const b = box(GFX, spec.w, spec.h, spec.d, bag, `${kind}-body`, [0, spec.h / 2, 0]);
    if (spec.kind === 'bag') {
      /** A bag bulges and its top is folded over. */
      const p = b.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) / spec.h + 0.5;
        const k = 1 + 0.08 * Math.sin(Math.PI * Math.min(1, y * 1.1));
        p.setX(i, p.getX(i) * k);
        p.setZ(i, p.getZ(i) * (y > 0.92 ? 0.45 : k));
      }
      b.geometry.computeVertexNormals();
    }
    group.add(b);
    const front = new GFX.Mesh(new GFX.PlaneGeometry(spec.w * 0.92, spec.w * 0.92 * 300 / 512), paper);
    front.position.set(0, spec.h * 0.55, spec.d / 2 * (spec.kind === 'bag' ? 1.08 : 1) + 0.02);
    group.add(front);
  } else if (spec.kind === 'bottle') {
    const glass = new GFX.MeshPhysicalMaterial({ name: 'vanilla-glass', color: 0x4a2410, roughness: 0.08, transparent: true, opacity: 0.9, clearcoat: 1 });
    const R = spec.r, H = spec.h;
    group.add(lathe(GFX, [[0, 0], [R, 0], [R, H * 0.65], [R * 0.45, H * 0.82], [R * 0.4, H], [0, H]], glass, 'vanilla-bottle', 24));
    const cap = new GFX.Mesh(new GFX.CylinderGeometry(R * 0.5, R * 0.5, 0.6, 16), f.black);
    cap.position.y = H + 0.25;
    group.add(cap);
    const band = new GFX.Mesh(new GFX.CylinderGeometry(R + 0.01, R + 0.01, H * 0.45, 24, 1, true, -1.2, 2.4), paper);
    band.position.y = H * 0.35;
    group.add(band);
    height = H + 0.6;
  } else if (spec.kind === 'milk') {
    const glass = new GFX.MeshPhysicalMaterial({ name: 'milk-bottle', color: 0xfbfbf8, roughness: 0.12, clearcoat: 1, sheen: 0.2 });
    const R = spec.r, H = spec.h;
    group.add(lathe(GFX, [[0, 0], [R, 0], [R, H * 0.6], [R * 0.55, H * 0.85], [R * 0.5, H], [0, H]], glass, 'milk-body', 32));
    const cap = new GFX.Mesh(new GFX.CylinderGeometry(R * 0.55, R * 0.55, 0.3, 24), f.rasp);
    cap.position.y = H + 0.1;
    group.add(cap);
    const band = new GFX.Mesh(new GFX.CylinderGeometry(R + 0.01, R + 0.01, H * 0.38, 32, 1, true, -1.1, 2.2), paper);
    band.position.y = H * 0.32;
    group.add(band);
    height = H + 0.3;
  }
  return { group, height };
}
