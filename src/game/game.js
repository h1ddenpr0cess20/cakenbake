/**
 * The game: the bowl, the oven, the pans and what is baking in them, the
 * rack, the stand, and the hand that works them.
 *
 * Every place a bake can be — the counter where the pans stand, the oven's
 * shelf, the cooling rack, the cake stand — is a frame, a group in the
 * scene, and a pan or a cake is drawn by hanging it off whichever frame it
 * is in. Only the oven bakes; everywhere else things cool in the kitchen's
 * air, the middle still climbing a little after they come out (sim/bake.js).
 *
 * The hand is the pointer, and what it holds. Empty, a click on something
 * picks it up — a bag of flour, the butter, the mixer, the frosting
 * spatula — or works it: the oven's dial and door, the scale's tare, an egg
 * out of the carton, a pan along its way from the counter into the oven,
 * out onto the rack, turned out, up onto the stand. Holding an ingredient,
 * press and hold over the bowl to pour it (or click for a spoonful of the
 * ones that go in by the spoon); holding the mixer or the spatula, click
 * the bowl to start and stop it; holding the bowl itself, hold over a pan to
 * pour the batter in. Click the thing in the hand again, or press escape, to
 * put it down.
 */

import { VIEWS } from '../scene/kitchen.js';
import { BOWL } from '../scene/cookware.js';
import { OVEN, RACK, ROUND, SHEET_PAN, STAND, TIN, buildRoundPan, buildSheet, buildTin } from '../scene/bakery.js';
import { INGREDIENTS, add, createBowl, formulaOf, mix, pourOut, total } from '../sim/batter.js';
import { createOven, ROOM } from '../sim/oven.js';
import { DENSITY, PANS, bakeStep, createCake, heightsOf, measureCake, surfaceTemp, toothpick, unmold } from '../sim/bake.js';
import { SHEET, createCookie, createSheet, drop, sheetStep } from '../sim/cookie.js';
import { createFrosting, dollop, loadBlade, pipe, settle, spread, spreadSide, sprinkle } from '../sim/frost.js';
import { createBatterView } from '../view/batter.js';
import { createCakeView, linear, topHeight } from '../view/cake.js';
import { createCookieView } from '../view/cookie.js';
import { CREAM, createFrostingView } from '../view/frosting.js';
import { DISHES, ticket } from './dishes.js';
import { gradeDish, measureDish } from './grade.js';
import { createPointer } from './pointer.js';

/** How far the pointer has to travel before a press is a drag rather than a click. */
const DRAG = 7;
const DRAG_TOUCH = 16;

/**
 * How much faster the clock runs while the baker is waiting: with something
 * in the oven or the mixer going, fast; with only the oven heating, the
 * butter softening or the cakes cooling, faster still. Waiting stops by
 * itself the moment there is something to do (see `reached`), so it can be
 * this fast and nothing is missed: a bake is a few seconds, not minutes.
 */
export const FAST = 120;
export const FAST_IDLE = 480;
/** The mixer is watched more closely: a minute too long is a tough cake. */
const FAST_MIXING = 24;
/** How long the rounds sit in their pans on the rack before they are turned out, in seconds. */
const IN_PANS = 600;
/** The longest a wait runs with nothing coming, in seconds: longer than any cooling. */
const LONGEST_WAIT = 90 * 60;

/** The longest step any simulation is asked to take, in seconds. */
const STEP = 0.5;

/** Grams a second off the butter while it is held over the bowl, and batter out of the bowl into a pan or a cup. */
const BUTTER_RATE = 30;
const BATTER_RATE = 70;
const CUP_RATE = 30;
/** The butter in its dish, and how cold it comes out of the fridge. */
const STICK = 230;
const FRIDGE = 6;
/** How long butter takes to come most of the way to room temperature, s. */
const SOFTEN = 420;
/** Grams on the spatula a dip, in the bowl of buttercream, and how much is made. */
const BLADE = 60;
const BUTTERCREAM = 520;
/** A scoop of cookie dough, and a swirl on a cupcake. */
const SCOOP = 45;
const SWIRL = 30;
const ROSETTE = 6;

/** What is poured by the gram a second, and what goes in by the spoon (sim/batter.js gives what a spoon weighs). */
const POURED = new Set(['flour', 'sugar', 'brown', 'cocoa', 'milk', 'chips']);

/** Where each pan stands on the counter, on the oven's shelf and on the rack: two rounds side by side, anything else in the middle. */
const SLOTS = {
  round: { counter: [[-4.7, 0], [4.7, 0]], oven: [[-4.9, 0], [4.9, 0]], rack: [[-4.6, 0], [4.6, 0]] },
  tin: { counter: [[0, 0]], oven: [[0, 0]], rack: [[0, 0]] },
  sheet: { counter: [[0, 0]], oven: [[0, 0]], rack: [[0, 0]] },
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (dt, rate) => 1 - Math.exp(-dt * rate);

export function createGame({ stage, GFX, kitchen }) {
  const camera = kitchen.camera;
  const pointer = createPointer({ GFX, stage, camera });
  const listeners = new Set();
  const frames = kitchen.frames;
  const batterView = createBatterView(GFX, frames.bowl);
  const v3 = (x = 0, y = 0, z = 0) => new GFX.Vector3(x, y, z);

  const state = {
    dish: DISHES.layer,
    bowl: createBowl(),
    oven: createOven(),
    pans: [],
    /** Layers turned out of their pans, and where each is: the rack, or the stand. */
    cakes: [],
    cupcakes: [],
    stand: { layers: [], frost: null, view: null },
    butter: { temp: FRIDGE, used: null, inBowl: false, grams: 0 },
    hand: { tool: 'hand' },
    /** The mixer or the spatula working in the bowl, or nothing. */
    mixing: null,
    tare: 0,
    picked: '',
    cream: BUTTERCREAM,
    eggs: 0,
    plated: false,
    result: null,
    live: false,
    clock: 0,
    fast: false,
    version: 0,
    stats: { opened: 0, picks: 0, dollops: 0, strokes: 0 },
  };

  function emit(type, detail = {}) {
    const e = { type, ...detail };
    for (const fn of listeners) fn(e);
  }

  /* ------------------------------------------------------------------ */
  /* The things on the counter, and where each one lives                 */
  /* ------------------------------------------------------------------ */

  /** Everything the hand can pick up, and where it rests: kept fresh as the layout changes. */
  const movable = () => ({
    ...Object.fromEntries(Object.entries(kitchen.pantry).map(([k, p]) => [k, p.group])),
    ...Object.fromEntries(Object.entries(kitchen.tools).map(([k, t]) => [k, t.group])),
    bowl: kitchen.bowl.group,
  });
  const homes = new Map();
  function remember() {
    for (const [name, g] of Object.entries(movable())) {
      homes.set(name, { group: g, position: g.position.clone(), rotation: [g.rotation.x, g.rotation.y, g.rotation.z] });
    }
  }
  remember();
  kitchen.onArrange(() => {
    remember();
    for (const pan of state.pans) placePan(pan);
  });
  const homeOf = (name) => homes.get(name)?.position ?? v3();

  /** The buttercream in its bowl: a soft mound that goes down a dip at a time. */
  const creamMound = new GFX.Mesh(new GFX.SphereGeometry(2.7, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new GFX.MeshPhysicalMaterial({
    name: 'buttercream-bowl', color: new GFX.Color().setRGB(...CREAM.vanilla), roughness: 0.55, sheen: 0.5, sheenColor: new GFX.Color(0xffffff),
  }));
  creamMound.name = 'buttercream-mound';
  creamMound.position.y = BOWL.floor - 0.1;
  kitchen.frosting.group.add(creamMound);

  /** The pour: a thin stream from whatever is tipped to where it lands. */
  const streamMat = new GFX.MeshPhysicalMaterial({ name: 'pour', color: 0xffffff, roughness: 0.4, sheen: 0.3 });
  const stream = new GFX.Mesh(new GFX.CylinderGeometry(0.16, 0.22, 1, 10, 1, true).translate(0, -0.5, 0), streamMat);
  stream.name = 'pour-stream';
  stream.visible = false;
  kitchen.room.add(stream);

  /* ------------------------------------------------------------------ */
  /* Pans                                                                */
  /* ------------------------------------------------------------------ */

  /** A raw batter fill in a round or a cup, standing at its level until the oven takes it. */
  function rawFill(radiusTop, radiusBottom) {
    const m = new GFX.Mesh(new GFX.CylinderGeometry(radiusTop, radiusBottom, 1, 40).translate(0, 0.5, 0), new GFX.MeshPhysicalMaterial({
      name: 'raw-batter', color: 0xf0d49a, roughness: 0.22, clearcoat: 0.4, clearcoatRoughness: 0.3, sheen: 0.3,
    }));
    m.name = 'raw-batter';
    m.visible = false;
    return m;
  }

  function newPans(dish) {
    const list = [];
    for (let slot = 0; slot < dish.pans; slot++) {
      if (dish.pan === 'round') {
        const model = buildRoundPan(GFX);
        const raw = rawFill(ROUND.r - 0.06, ROUND.r - 0.17);
        raw.position.y = model.floor;
        model.group.add(raw);
        list.push({ kind: 'round', model, group: model.group, slot, where: 'counter', greased: 0, grams: 0, cake: null, view: null, raw });
      } else if (dish.pan === 'tin') {
        const model = buildTin(GFX);
        const cups = model.cups.map((c) => {
          const raw = rawFill(TIN.rb + 0.12, TIN.rb - 0.02);
          raw.position.set(c.x, model.floor, c.z);
          model.group.add(raw);
          return { x: c.x, z: c.z, grams: 0, cake: null, view: null, raw };
        });
        list.push({ kind: 'tin', model, group: model.group, slot, where: 'counter', greased: 1, grams: 0, cups });
      } else {
        const model = buildSheet(GFX);
        list.push({ kind: 'sheet', model, group: model.group, slot, where: 'counter', greased: 1, grams: 0, sheet: createSheet(), views: new Map() });
      }
    }
    return list;
  }

  /** Hangs `pan` off the frame for where it is, at its slot there. */
  function placePan(pan) {
    const frame = pan.where === 'oven' ? frames.oven : pan.where === 'rack' ? frames.rack : frames.pans;
    if (pan.group.parent !== frame) frame.add(pan.group);
    const [x, z] = SLOTS[pan.kind][pan.where][pan.slot];
    /** A hair off whatever it stands on, so its floor never flickers into the marble. */
    pan.group.position.set(x, pan.where === 'counter' ? 0.02 : 0, z);
  }

  function formula() {
    return formulaOf(state.bowl);
  }

  /** The batter in a pan or a cup put in the oven: its cake, and the cake's view in place of the raw fill. */
  function startCake(holder, shape, parent, x, z, floor) {
    if (holder.cake || holder.grams < 5) return;
    holder.cake = createCake({ pan: shape === 'cup' ? 'cup' : 'round', grams: holder.grams, formula: holder.formula ?? formula(), greased: shape === 'cup' ? true : holder.greased > 0.5, start: ROOM });
    holder.view = createCakeView(GFX, holder.cake, { shape, seed: (x + 7) * 3.1 + z });
    holder.view.group.position.set(x, floor, z);
    parent.add(holder.view.group);
    holder.raw.visible = false;
  }

  /** A pan to the next place it goes: counter → oven → rack, and an empty one back to the counter. */
  function movePan(pan) {
    if (!pan) return false;
    if (pan.where === 'counter') {
      if (pan.done || pan.kind === 'sheet' ? !pan.sheet.cookies.length : pan.kind === 'tin' ? !pan.cups.some((c) => c.grams > 5) : pan.grams < 5) {
        emit('empty-pan', { pan });
        return false;
      }
      const shut = !state.oven.state.door;
      if (shut) openDoor(true);
      const slot = state.pans.filter((p) => p.where === 'oven').length;
      if (pan.kind === 'round') {
        startCake(pan, 'round', pan.group, 0, 0, pan.model.floor);
      } else if (pan.kind === 'tin') {
        for (const c of pan.cups) startCake(c, 'cup', pan.group, c.x, c.z, pan.model.floor);
      }
      pan.where = 'oven';
      pan.slot = pan.kind === 'round' ? Math.min(1, pan.slot ?? slot) : 0;
      placePan(pan);
      emit('pan-in', { pan, cold: !state.oven.state.ready });
      if (shut) closeSoon();
      return true;
    }
    if (pan.where === 'oven') {
      const shut = !state.oven.state.door;
      if (shut) openDoor(true);
      pan.where = 'rack';
      pan.outAt = state.clock;
      placePan(pan);
      emit('pan-out', { pan });
      if (shut) closeSoon();
      return true;
    }
    if (pan.where === 'rack') return turnOut(pan);
    return false;
  }

  /** Turns what is in a pan on the rack out onto the rack: layers and cupcakes; the empty pan goes back to the counter. */
  function turnOut(pan) {
    if (pan.kind === 'round') {
      if (!pan.cake) return backToCounter(pan);
      const stuck = unmold(pan.cake);
      const layer = { cake: pan.cake, view: pan.view, where: 'rack', slot: pan.slot };
      layer.view.group.position.set(...rackSpot(pan.slot));
      frames.rack.add(layer.view.group);
      state.cakes.push(layer);
      pan.cake = null;
      pan.view = null;
      pan.done = true;
      backToCounter(pan);
      emit('unmold', { stuck, layer });
      return true;
    }
    if (pan.kind === 'tin') {
      const full = pan.cups.filter((c) => c.cake);
      if (!full.length) return backToCounter(pan);
      let stuck = 0;
      for (const [i, c] of pan.cups.entries()) {
        if (!c.cake) continue;
        stuck = Math.max(stuck, unmold(c.cake));
        const holder = new GFX.Group();
        holder.name = 'cupcake';
        holder.position.set(c.x, 0, c.z);
        frames.rack.add(holder);
        c.view.group.position.set(0, 0, 0);
        holder.add(c.view.group);
        c.view.lined = true;
        pan.model.liners[i].visible = false;
        state.cupcakes.push({ cake: c.cake, view: c.view, group: holder, x: c.x, z: c.z, frost: null, frostView: null, top: null, topAt: -1 });
        c.cake = null;
        c.view = null;
        c.done = true;
      }
      pan.done = true;
      backToCounter(pan);
      emit('unmold', { stuck, cupcakes: true });
      return true;
    }
    return false;
  }

  function backToCounter(pan) {
    if (pan.kind === 'sheet') return false;
    pan.where = 'counter';
    placePan(pan);
    emit('set-down');
    return true;
  }

  const rackSpot = (slot) => {
    const [x, z] = SLOTS.round.rack[slot];
    return [x, 0, z];
  };

  /** A cooled layer from the rack onto the stand, on top of whatever is there. */
  function toStand(layer) {
    if (!layer || layer.where !== 'rack') return false;
    const s = state.stand;
    if (s.layers.length >= 2 || coated()) {
      emit('stand-full');
      return false;
    }
    layer.where = 'stand';
    const y = stackHeight();
    layer.y = y;
    layer.view.group.position.set(0, y, 0);
    frames.stand.add(layer.view.group);
    s.layers.push(layer);
    makeStandFrosting();
    emit('stack', { n: s.layers.length });
    return true;
  }

  const coated = () => {
    const fr = state.stand.frost;
    if (!fr) return false;
    for (const v of fr.top) if (v > 0.01) return true;
    return false;
  };
  function stackHeight() {
    let y = 0;
    for (const l of state.stand.layers) {
      const hs = heightsOf(l.cake);
      y = l.y + Math.max(...hs) * 0.96;
    }
    return y;
  }

  /** The top of the stack at radius r: the top layer's own top, where it sits. Rebuilt when the cake changes. */
  let topCache = { cake: null, changed: -1, fn: () => 0, y: 0 };
  function stackTop(r) {
    const s = state.stand.layers;
    if (!s.length) return 0;
    const top = s[s.length - 1];
    if (topCache.cake !== top.cake || Math.abs(topCache.changed - top.cake.changed) > 0.5) {
      topCache = { cake: top.cake, changed: top.cake.changed, fn: topHeight(top.cake, 'round'), y: top.y };
    }
    return topCache.y + topCache.fn(r);
  }

  function makeStandFrosting() {
    const s = state.stand;
    if (s.view) {
      s.view.group.parent?.remove(s.view.group);
      s.view = null;
    }
    const height = stackHeight();
    const old = s.frost;
    s.frost = createFrosting({ radius: PANS.round.radius, height });
    if (old) s.frost.load = old.load;
    topCache.cake = null;
    s.view = createFrostingView(GFX, s.frost, { topAt: stackTop, color: CREAM[state.dish.frosting ?? 'vanilla'] });
    frames.stand.add(s.view.group);
  }

  /** The cupcake's own frosting, made when it is first piped. */
  function cupFrosting(cc) {
    if (cc.frost) return cc.frost;
    const top = topHeight(cc.cake, 'cup');
    cc.top = top;
    cc.frost = createFrosting({ radius: PANS.cup.radius, height: top(0) });
    cc.frostView = createFrostingView(GFX, cc.frost, { topAt: (r) => cc.top(r), color: CREAM[state.dish.frosting ?? 'vanilla'], coat: false });
    cc.group.add(cc.frostView.group);
    return cc.frost;
  }

  /* ------------------------------------------------------------------ */
  /* The oven                                                            */
  /* ------------------------------------------------------------------ */

  let shutAt = -1;
  function openDoor(open = !state.oven.state.door) {
    const was = state.oven.state.door;
    state.oven.door(open);
    if (open && !was) state.stats.opened += 1;
    shutAt = -1;
    return state.oven.state.door;
  }
  /** Shut the door again a moment after the hand has been in. */
  function closeSoon() {
    shutAt = 0.9;
  }
  /**
   * The dial a mark up or down. Marked in Celsius it moves 5° at a time, and
   * comes on at the recipe's heat; marked in Fahrenheit, 25°F at a time —
   * 325, 350, 375 — as an American oven's is.
   */
  function nudgeDial(dir) {
    const o = state.oven;
    let t;
    if (units && !units.c) {
      const F = (c) => c * 9 / 5 + 32, C = (f) => (f - 32) * 5 / 9;
      const now = o.state.set ? Math.round(F(o.state.set) / 25) * 25 : 0;
      let next = now ? now + dir * 25 : dir > 0 ? Math.round(F(state.dish.oven) / 25) * 25 : 0;
      if (next && next < 300) next = 0;
      next = Math.min(450, next);
      t = o.setDial(next ? C(next) : 0, true);
    } else if (!o.state.set && dir > 0) t = o.setDial(state.dish.oven);
    else t = o.nudge(dir);
    emit('dial', { set: t });
    return t;
  }
  function setDial(t) {
    const v = state.oven.setDial(t);
    emit('dial', { set: v });
    return v;
  }
  function setLight(on = !state.oven.state.light) {
    state.oven.state.light = Boolean(on);
    emit('light', { on: state.oven.state.light });
  }

  /* ------------------------------------------------------------------ */
  /* The bowl                                                            */
  /* ------------------------------------------------------------------ */

  const changed = () => {
    state.version += 1;
  };

  /** `grams` of `kind` into the bowl, landing at (x, z) in the bowl's frame. */
  function pour(kind, grams, x = 0, z = 0) {
    if (state.plated || grams <= 0) return 0;
    if (kind === 'butter') {
      const left = STICK - state.butter.grams;
      grams = Math.min(grams, left);
      if (grams <= 0) return 0;
      const before = state.bowl.grams.butter;
      add(state.bowl, 'butter', grams);
      /** The bowl's butter is as warm as the grams that went in, on average. */
      state.bowl.butterTemp = (state.bowl.butterTemp * before + state.butter.temp * grams) / Math.max(1, before + grams);
      state.butter.used = state.bowl.butterTemp;
      state.butter.inBowl = true;
      state.butter.grams += grams;
      kitchen.butter.left(1 - state.butter.grams / STICK);
    } else add(state.bowl, kind, grams);
    batterView.landed(kind, grams, x, z);
    changed();
    return grams;
  }

  /** One egg out of the carton, cracked into the bowl. */
  function crackEgg() {
    const eggs = kitchen.carton.eggs;
    if (state.plated || state.eggs >= eggs.length) return false;
    eggs[state.eggs].visible = false;
    state.eggs += 1;
    const a = Math.random() * Math.PI * 2;
    pour('egg', INGREDIENTS.egg.piece, Math.cos(a) * 1.2, Math.sin(a) * 1.2);
    emit('egg', { n: state.eggs });
    return true;
  }

  function tare() {
    state.tare = total(state.bowl);
    emit('tare');
  }

  /** Start or stop `tool` working in the bowl. */
  function setMixing(tool = null) {
    const next = tool === state.mixing ? null : tool;
    if (next && total(state.bowl) <= 0) {
      emit('bowl-empty');
      return state.mixing;
    }
    const was = state.mixing;
    state.mixing = next;
    if (next && state.hand.tool !== next) state.hand.tool = next;
    emit('mixing', { tool: next, was });
    return next;
  }

  /* ------------------------------------------------------------------ */
  /* Setting out an order                                                */
  /* ------------------------------------------------------------------ */

  function clearAll() {
    for (const pan of state.pans) pan.group.parent?.remove(pan.group);
    for (const l of state.cakes) l.view.group.parent?.remove(l.view.group);
    for (const cc of state.cupcakes) cc.group.parent?.remove(cc.group);
    if (state.stand.view) state.stand.view.group.parent?.remove(state.stand.view.group);
  }

  function order(id) {
    state.dish = DISHES[id] ?? DISHES.layer;
    reset();
  }

  function reset() {
    clearAll();
    const dish = state.dish;
    state.bowl = createBowl();
    state.oven = createOven();
    state.pans = newPans(dish);
    for (const pan of state.pans) placePan(pan);
    state.cakes = [];
    state.cupcakes = [];
    state.stand = { layers: [], frost: null, view: null };
    state.butter = { temp: FRIDGE, used: null, inBowl: false, grams: 0 };
    state.hand.tool = 'hand';
    state.mixing = null;
    state.tare = 0;
    state.picked = '';
    state.cream = dish.frosting ? BUTTERCREAM : 0;
    state.eggs = 0;
    state.plated = false;
    state.result = null;
    state.clock = 0;
    state.fast = false;
    state.stats = { opened: 0, picks: 0, dollops: 0, strokes: 0 };
    for (const egg of kitchen.carton.eggs) egg.visible = true;
    kitchen.butter.left(1);
    batterView.reset();
    kitchen.tools.offset.loaded(0);
    kitchen.tools.scoop.dough.visible = false;
    kitchen.frosting.group.visible = Boolean(dish.frosting);
    /** The stand and its spatula are the layer cake's alone: cupcakes are piped where they cool, and are not on the counter to be asked about. */
    kitchen.tools.piping.group.visible = Boolean(dish.frosting);
    kitchen.tools.offset.group.visible = kitchen.stand.group.visible = dish.id === 'layer';
    kitchen.tools.sprinkles.group.visible = dish.id !== 'cookies';
    kitchen.tools.scoop.group.visible = dish.id === 'cookies';
    kitchen.tools.spray.group.visible = dish.pan === 'round';
    const stocked = Object.keys(kitchen.pantry).filter((k) => Boolean(dish.recipe[k]));
    for (const [k, p] of Object.entries(kitchen.pantry)) p.group.visible = stocked.includes(k);
    kitchen.stock(stocked);
    creamMound.scale.setScalar(1);
    kitchen.finishAt = dish.id === 'layer' ? 'stand' : 'rack';
    kitchen.release();
    kitchen.show('all');
    changed();
    emit('reset');
  }

  /* ------------------------------------------------------------------ */
  /* The hand                                                            */
  /* ------------------------------------------------------------------ */

  /** Everything held: the pantry's containers and the tools, by name. */
  const HOLDABLE = new Set([...Object.keys(kitchen.pantry), 'butter', 'mixer', 'spatula', 'offset', 'piping', 'sprinkles', 'scoop', 'toothpicks', 'spray', 'bowl']);

  function setTool(tool) {
    if (!HOLDABLE.has(tool) || tool === state.hand.tool) tool = 'hand';
    if (state.mixing && tool !== state.mixing) {
      const was = state.mixing;
      state.mixing = null;
      emit('mixing', { tool: null, was });
    }
    if (tool === 'bowl' && total(state.bowl) <= 0) {
      emit('bowl-empty');
      tool = 'hand';
    }
    if (tool === 'scoop' && state.dish.id !== 'cookies') tool = 'hand';
    state.hand.tool = tool;
    if (tool === 'offset' || tool === 'piping' || (tool === 'sprinkles' && state.dish.id === 'layer')) {
      if (state.dish.id === 'layer' && state.stand.layers.length) look('stand');
      /** The cupcakes are finished where they cool: the bag or the sprinkles in hand, the camera goes to the rack. */
      if (state.dish.id === 'cupcakes' && state.cupcakes.length) look('stand');
    }
    emit('tool', { tool });
    return tool;
  }

  /** One dip of buttercream on the blade. */
  function loadSpatula() {
    if (!state.dish.frosting || state.cream <= 0) return false;
    if (state.hand.tool !== 'offset') setTool('offset');
    const fr = state.stand.frost;
    const take = Math.min(BLADE, state.cream);
    state.cream -= take;
    if (fr) loadBlade(fr, take);
    else pendingLoad += take;
    creamMound.scale.set(Math.cbrt(Math.max(0.05, state.cream / BUTTERCREAM)), Math.max(0.12, state.cream / BUTTERCREAM), Math.cbrt(Math.max(0.05, state.cream / BUTTERCREAM)));
    emit('load', { grams: take });
    return true;
  }
  let pendingLoad = 0;
  const bladeLoad = () => (state.stand.frost ? state.stand.frost.load : pendingLoad);

  /** Grease a round pan; the tin has its liners and the sheet its parchment. */
  function grease(pan) {
    if (!pan || pan.kind !== 'round' || pan.where !== 'counter') return false;
    if (pan.grams > 5) {
      emit('grease-late');
      return false;
    }
    pan.greased = 1;
    pan.model.greased(1);
    emit('spray', { pan });
    return true;
  }

  /** A toothpick into whatever is under it: what it comes out with. */
  function testWith(thing, point) {
    let cake = null;
    if (thing?.type === 'pan') {
      const pan = thing.pan;
      if (pan.kind === 'round') cake = pan.cake;
      else if (pan.kind === 'tin') cake = thing.cup?.cake ?? pan.cups.find((c) => c.cake)?.cake;
      if (pan.kind === 'sheet') {
        emit('pick-cookie');
        return null;
      }
      if (pan.where === 'oven' && !state.oven.state.door) {
        openDoor(true);
        closeSoon();
      }
    } else if (thing?.type === 'layer') cake = thing.layer.cake;
    else if (thing?.type === 'cupcake') cake = thing.cc.cake;
    if (!cake) return null;
    const ring = point ? clamp(Math.round((Math.hypot(point.x, point.z) / cake.P.radius) * (cake.P.nr - 1)), 0, cake.P.nr - 1) : 0;
    /** The middle is where it counts; a pick near the edge reads the edge. */
    const result = toothpick(cake, Math.min(ring, Math.floor(cake.P.nr / 3)));
    state.picked = result;
    state.stats.picks += 1;
    pickAnim = { t: 0, at: pickWorld(thing, point), result };
    emit('pick', { result });
    return result;
  }
  let pickAnim = null;
  function pickWorld(thing, point) {
    if (thing?.type === 'pan') {
      const pan = thing.pan;
      const local = thing.cup ? v3(thing.cup.x, 0, thing.cup.z) : v3(0, 0, 0);
      return pan.group.localToWorld(local);
    }
    if (thing?.type === 'layer') return thing.layer.view.group.localToWorld(v3(0, 0, 0));
    if (thing?.type === 'cupcake') return thing.cc.group.localToWorld(v3(0, 0, 0));
    return point ? point.clone() : v3();
  }

  /** A scoop of dough onto the sheet at (x, z) in its frame. */
  function scoopAt(pan, x, z) {
    if (!pan || pan.kind !== 'sheet' || pan.where !== 'counter') return null;
    if (total(state.bowl) < SCOOP * 0.6) {
      emit('bowl-empty');
      return null;
    }
    const grams = pourOut(state.bowl, SCOOP);
    const cookie = drop(pan.sheet, createCookie({ grams, formula: formula(), x, z, start: 18 }));
    const view = createCookieView(GFX, cookie);
    view.mesh.position.y = pan.model.floor;
    pan.group.add(view.mesh);
    pan.views.set(cookie, view);
    changed();
    emit('scoop', { n: pan.sheet.cookies.length });
    return cookie;
  }

  /** Batter from the bowl into a round pan, or into the cup of the tin nearest (x, z). */
  function fill(pan, grams, cup = null) {
    if (!pan || pan.where !== 'counter' || pan.kind === 'sheet') return 0;
    const holder = pan.kind === 'tin' ? cup : pan;
    if (!holder || holder.cake || holder.done || pan.done) return 0;
    const got = pourOut(state.bowl, grams);
    if (got <= 0) return 0;
    holder.grams += got;
    holder.formula = formula();
    const area = Math.PI * (pan.kind === 'tin' ? PANS.cup.radius : ROUND.r) ** 2;
    const h = holder.grams / DENSITY / area;
    holder.raw.visible = true;
    holder.raw.scale.y = Math.max(0.01, h);
    holder.raw.material.color.setRGB(...linear(holder.formula.color));
    pan.grams = pan.kind === 'tin' ? pan.cups.reduce((a, c) => a + c.grams, 0) : holder.grams;
    changed();
    return got;
  }

  /* ------------------------------------------------------------------ */
  /* Where the pointer is                                                */
  /* ------------------------------------------------------------------ */

  let zone = { zone: null, point: null, hot: null, thing: null, world: null };

  /** The things to click that are not a surface: found on the screen by how near the pointer is to them. */
  function hotspots() {
    const out = [];
    const tool = state.hand.tool;
    const push = (name, at, r) => out.push({ name, at, r });
    for (const [k, p] of Object.entries(kitchen.pantry)) {
      if (!p.group.visible) continue;
      const h = homeOf(k);
      push(k, v3(h.x, p.height * 0.55, h.z), Math.max(1.8, p.height * 0.32));
    }
    push('eggs', kitchen.carton.group.localToWorld(v3(0, 1.2, 0)), 3.2);
    push('butter', kitchen.butter.group.localToWorld(v3(0, 0.8, 0)), 2.3);
    const tools = { mixer: [1.3, 3.2], spatula: [0.3, 3], offset: [0.4, 3], piping: [0.6, 2.6], sprinkles: [1.6, 1.6], scoop: [0.6, 2.4], toothpicks: [1.4, 1.4], spray: [3, 1.6] };
    for (const [k, [y, r]] of Object.entries(tools)) {
      if (!kitchen.tools[k].group.visible) continue;
      const h = homeOf(k);
      push(k, v3(h.x, y, h.z), r);
    }
    const oven = kitchen.oven;
    push('knob', oven.knob.getWorldPosition(v3()), 1.6);
    push('door', oven.handle.getWorldPosition(v3()), 3.4);
    push('tare', kitchen.scale.button.getWorldPosition(v3()), 0.9);
    if (state.dish.frosting && state.dish.id === 'layer') push('cream', kitchen.frosting.group.localToWorld(v3(0, 2, 0)), 3.2);
    /** Holding something, its home is where it is put back. */
    if (tool !== 'hand' && homes.has(tool)) {
      const h = homeOf(tool);
      push(`home:${tool}`, v3(h.x, 1, h.z), 2.6);
    }
    return out;
  }

  /** How many pixels across a ball of radius `r` at `at` looks. */
  function pixels(at, r) {
    const d = camera.position.distanceTo(at);
    const h = stage.clientHeight || 1;
    return (r / (d * Math.tan((camera.fov * Math.PI) / 360))) * (h / 2);
  }

  const worldY = (frame, y = 0) => frame.localToWorld(v3(0, y, 0)).y;
  function onPlane(frame, y) {
    const p = pointer.at(worldY(frame, y));
    return p ? { local: frame.worldToLocal(p.clone()), world: p } : null;
  }

  /** The pan, cup, layer or cupcake under `point` (in `frame`'s coordinates) of those at `where`. */
  function thingAt(where, p) {
    for (const pan of state.pans) {
      if (pan.where !== where) continue;
      const [sx, sz] = SLOTS[pan.kind][where][pan.slot];
      const x = p.x - sx, z = p.z - sz;
      if (pan.kind === 'round' && Math.hypot(x, z) < ROUND.r + 0.5) return { type: 'pan', pan, local: { x, z } };
      if (pan.kind === 'tin' && Math.abs(x) < pan.model.w / 2 + 0.3 && Math.abs(z) < pan.model.d / 2 + 0.3) {
        let cup = null, best = Infinity;
        for (const c of pan.cups) {
          const d = Math.hypot(x - c.x, z - c.z);
          if (d < best) {
            best = d;
            cup = c;
          }
        }
        return { type: 'pan', pan, cup: best < TIN.r * 1.2 ? cup : null, local: { x, z } };
      }
      if (pan.kind === 'sheet' && Math.abs(x) < SHEET_PAN.w / 2 + 0.3 && Math.abs(z) < SHEET_PAN.d / 2 + 0.3) return { type: 'pan', pan, local: { x, z } };
    }
    if (where === 'rack') {
      for (const layer of state.cakes) {
        if (layer.where !== 'rack') continue;
        const [sx, , sz] = rackSpot(layer.slot);
        if (Math.hypot(p.x - sx, p.z - sz) < ROUND.r + 0.3) return { type: 'layer', layer };
      }
      let near = null, best = Infinity;
      for (const cc of state.cupcakes) {
        const d = Math.hypot(p.x - cc.x, p.z - cc.z);
        if (d < best) {
          best = d;
          near = cc;
        }
      }
      if (near && best < TIN.r * 1.15) return { type: 'cupcake', cc: near, local: { x: p.x - near.x, z: p.z - near.z } };
    }
    return null;
  }

  function locate() {
    const found = { zone: null, point: null, hot: null, thing: null, world: null };
    if (!pointer.state.inside) return found;
    const take = (name, hit, thing = null) => {
      found.zone = name;
      found.point = hit.local;
      found.world = hit.world;
      found.thing = thing;
    };
    const dish = state.dish;
    /** The stand, at the height of the top of the stack, its sides reached a little past its edge. */
    if (dish.id === 'layer') {
      const hit = onPlane(frames.stand, stackTop(0) || 0.2);
      const R = state.stand.layers.length ? PANS.round.radius * 1.45 : STAND.r;
      if (hit && Math.hypot(hit.local.x, hit.local.z) < R) take('stand', hit);
    }
    /** Inside the oven, with the door down. */
    if (!found.zone && kitchen.oven.doorAngle > 0.6) {
      const hit = onPlane(frames.oven, 1);
      if (hit && Math.abs(hit.local.x) < OVEN.cavity.w / 2 && Math.abs(hit.local.z) < OVEN.cavity.d / 2) take('oven', hit, thingAt('oven', hit.local));
    }
    if (!found.zone) {
      const hit = onPlane(frames.rack, 1);
      if (hit && Math.abs(hit.local.x) < RACK.w / 2 + 0.4 && Math.abs(hit.local.z) < RACK.d / 2 + 0.4) take('rack', hit, thingAt('rack', hit.local));
    }
    if (!found.zone) {
      const hit = onPlane(frames.pans, 1);
      const thing = hit ? thingAt('counter', hit.local) : null;
      if (thing) take('pans', hit, thing);
    }
    if (!found.zone) {
      const hit = onPlane(frames.bowl, BOWL.depth * 1.4 - BOWL.floor * 1.4 + 0.6);
      if (hit && Math.hypot(hit.local.x, hit.local.z) < BOWL.rim * 1.4 * 1.1) take('bowl', hit);
    }
    /** Something to click by itself: the nearest in proportion to its size on the screen. */
    let best = null;
    for (const h of hotspots()) {
      const s = pointer.screen(h.at);
      const r = Math.max(16, pixels(h.at, h.r));
      const d = Math.hypot(s.x - pointer.state.x, s.y - pointer.state.y);
      if (d < r && (!best || d / r < best.d)) best = { name: h.name, d: d / r };
    }
    /** A pan or a cake under the pointer wins over a tool behind it; the bowl wins while something is being poured into it. */
    if (best && !found.thing && !(found.zone === 'bowl' && state.hand.tool !== 'hand') && !(found.zone === 'stand' && state.stand.layers.length && state.hand.tool !== 'hand')) found.hot = best.name;
    if (!found.zone) {
      const p = pointer.at(0);
      if (p) found.world = p;
    }
    return found;
  }

  /* ------------------------------------------------------------------ */
  /* The pointer                                                         */
  /* ------------------------------------------------------------------ */

  let press0 = null;
  let dragging = false;
  let held = false;
  let lastStroke = null;
  const touchy = () => (press0?.touch ? DRAG_TOUCH : DRAG);

  function onMove(event) {
    pointer.aim(event);
    zone = locate();
    if (press0 && !dragging && Math.hypot(event.clientX - press0.x, event.clientY - press0.y) > touchy()) dragging = true;
    if (dragging && state.hand.tool === 'offset' && zone.zone === 'stand') stroke(zone.point);
  }

  /** The offset spatula dragged over the cake: over the top it levels, round the edge it does the sides. */
  function stroke(p) {
    const fr = state.stand.frost;
    if (!fr || !p) return;
    const R = fr.radius;
    const r = Math.hypot(p.x, p.z);
    if (lastStroke) {
      const r0 = Math.hypot(lastStroke.x, lastStroke.z);
      if (r < R * 0.95 && r0 < R * 0.95) spread(fr, lastStroke.x, lastStroke.z, p.x, p.z, 0.5);
      else if (r >= R * 0.8 && r0 >= R * 0.8) {
        let a0 = Math.atan2(lastStroke.z, lastStroke.x), a1 = Math.atan2(p.z, p.x);
        if (a1 - a0 > Math.PI) a1 -= Math.PI * 2;
        if (a0 - a1 > Math.PI) a1 += Math.PI * 2;
        if (Math.abs(a1 - a0) > 0.02) spreadSide(fr, a0, a1, fr.height / 2, 0.5);
      } else spread(fr, lastStroke.x, lastStroke.z, p.x, p.z, 0.5);
      state.stats.strokes += 1;
      if (Math.hypot(p.x - lastStroke.x, p.z - lastStroke.z) > 0.6) emit('spread');
    }
    lastStroke = { x: p.x, z: p.z };
  }

  function onDown(event) {
    if (event.button === 2) return;
    pointer.aim(event);
    zone = locate();
    press0 = { x: event.clientX, y: event.clientY, zone, touch: event.pointerType === 'touch' };
    dragging = false;
    held = true;
    lastStroke = zone.zone === 'stand' ? zone.point : null;
    stage.setPointerCapture?.(event.pointerId);
    if (state.live) event.preventDefault?.();
  }

  function onUp(event) {
    if (event.button === 2) return;
    pointer.aim(event);
    zone = locate();
    const was = press0;
    press0 = null;
    held = false;
    lastStroke = null;
    const dragged = dragging;
    dragging = false;
    const poured = pouredThisPress;
    pouredThisPress = 0;
    if (!was || !state.live) return;
    if (dragged && state.hand.tool === 'offset') return;
    /** A long pour is its own gesture: letting go ends it, and nothing else. */
    if (poured > 0) return;
    click(zone);
  }

  function click(z) {
    const tool = state.hand.tool;
    if (state.plated) return;
    if (z.hot) {
      const name = z.hot;
      if (name.startsWith('home:')) {
        setTool('hand');
        return;
      }
      if (name === 'knob') return void nudgeDial(1);
      if (name === 'door') return void openDoor();
      if (name === 'tare') return void tare();
      if (name === 'eggs') return void crackEgg();
      if (name === 'cream') return void loadSpatula();
      if (name === tool) return void setTool('hand');
      if (tool === 'hand' || HOLDABLE.has(name)) return void setTool(name);
    }
    if (tool === 'hand') {
      if (z.zone === 'bowl') {
        if (total(state.bowl) > 0 && state.dish.pan !== 'sheet') setTool('bowl');
        else if (total(state.bowl) > 0) setTool('scoop');
        return;
      }
      if (z.thing?.type === 'pan') return void movePan(z.thing.pan);
      if (z.thing?.type === 'layer') return void toStand(z.thing.layer);
      return;
    }
    if (INGREDIENTS[tool] && !POURED.has(tool)) {
      /** By the spoon: a click over the bowl is a spoonful. */
      if (z.zone === 'bowl') {
        pour(tool, INGREDIENTS[tool].piece, z.point.x, z.point.z);
        tipFor = 0.35;
        emit('spoon', { kind: tool });
      } else setTool('hand');
      return;
    }
    if (tool === 'mixer' || tool === 'spatula') {
      if (z.zone === 'bowl') setMixing(tool);
      else setTool('hand');
      return;
    }
    if (tool === 'spray') {
      if (z.thing?.type === 'pan') grease(z.thing.pan);
      else setTool('hand');
      return;
    }
    if (tool === 'toothpicks') {
      if (z.thing) testWith(z.thing, z.thing.local);
      else setTool('hand');
      return;
    }
    if (tool === 'scoop') {
      if (z.thing?.type === 'pan' && z.thing.pan.kind === 'sheet') scoopAt(z.thing.pan, z.thing.local.x, z.thing.local.z);
      else if (z.zone !== 'bowl') setTool('hand');
      return;
    }
    if (tool === 'offset') {
      const fr = state.stand.frost;
      if (z.zone === 'stand' && fr && fr.load > 1 && Math.hypot(z.point.x, z.point.z) < fr.radius) {
        dollop(fr, z.point.x, z.point.z);
        state.stats.dollops += 1;
        emit('dollop');
      } else if (z.zone !== 'stand') setTool('hand');
      return;
    }
    if (tool === 'piping') {
      if (z.zone === 'stand' && state.stand.frost && Math.hypot(z.point.x, z.point.z) < state.stand.frost.radius) {
        pipe(state.stand.frost, z.point.x, z.point.z, ROSETTE);
        emit('pipe');
      } else if (z.thing?.type === 'cupcake') {
        const fr = cupFrosting(z.thing.cc);
        if (!fr.rosettes.length) {
          pipe(fr, 0, 0, SWIRL, true);
          emit('pipe', { swirl: true });
        }
      } else setTool('hand');
      return;
    }
    if (tool === 'sprinkles') {
      tipFor = 0.4;
      if (z.zone === 'stand' && state.stand.frost) {
        sprinkle(state.stand.frost, z.point.x, z.point.z, 40);
        emit('sprinkle');
      } else if (z.thing?.type === 'cupcake') {
        sprinkle(cupFrosting(z.thing.cc), 0, 0, 24, Math.random, 1.2);
        emit('sprinkle');
      } else setTool('hand');
      return;
    }
    if (tool === 'bowl') {
      if (z.zone !== 'pans') setTool('hand');
      return;
    }
    if (POURED.has(tool) || tool === 'butter') {
      if (z.zone !== 'bowl') setTool('hand');
    }
  }

  function onContext(event) {
    event.preventDefault();
    pointer.aim(event);
    zone = locate();
    if (!state.live) return;
    if (zone.hot === 'knob') nudgeDial(-1);
    else setTool('hand');
  }

  function onLeave() {
    pointer.state.inside = false;
    held = false;
    zone = { zone: null, point: null, hot: null, thing: null, world: null };
  }

  /** The wheel closes in on the station under the pointer, and stands back. */
  function onWheel(event) {
    if (!state.live) return;
    event.preventDefault();
    if (zone.hot === 'knob') return void nudgeDial(event.deltaY < 0 ? 1 : -1);
    if (event.deltaY < 0) {
      const to = zone.zone === 'bowl' || zone.zone === 'pans' ? 'bowl' : zone.zone === 'oven' || zone.hot === 'door' ? 'oven' : zone.zone === 'stand' ? 'stand' : null;
      if (to) look(to);
    } else look('all');
  }

  function look(name) {
    if (!VIEWS.includes(name)) return false;
    kitchen.standBack(false);
    return kitchen.show(name);
  }

  const KEYS = {
    '[': () => nudgeDial(-1), ']': () => nudgeDial(1), '-': () => nudgeDial(-1), '=': () => nudgeDial(1), '+': () => nudgeDial(1),
    d: () => openDoor(), l: () => setLight(), t: () => tare(), e: () => crackEgg(),
    m: () => setMixing('mixer'), f: () => setMixing('spatula'), o: () => moveAll(),
    v: () => look(VIEWS[(VIEWS.indexOf(kitchen.view) + 1) % VIEWS.length]),
    ' ': () => {
      game.fast = !state.fast;
    },
    enter: () => plateIt(),
    escape: () => setTool('hand'),
  };

  function onKey(event) {
    if (!state.live || /^(input|textarea)$/i.test(event.target.tagName)) return;
    if (event.target.closest?.('button') && (event.key === ' ' || event.key === 'Enter')) return;
    const fn = KEYS[event.key.toLowerCase()];
    if (!fn) return;
    event.preventDefault();
    fn();
  }

  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', onUp);
  stage.addEventListener('pointerleave', onLeave);
  stage.addEventListener('contextmenu', onContext);
  stage.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKey);

  /** Every pan the next step along at once: all in, or all out. For the bar, and for a phone. */
  function moveAll() {
    const inOven = state.pans.filter((p) => p.where === 'oven');
    if (inOven.length) {
      openDoor(true);
      for (const p of inOven) {
        p.where = 'rack';
        p.outAt = state.clock;
        placePan(p);
      }
      emit('pan-out', { pan: inOven[0] });
      closeSoon();
      return 'out';
    }
    const ready = state.pans.filter((p) => p.where === 'counter' && !p.done && (p.kind === 'sheet' ? p.sheet.cookies.length : p.grams > 5));
    if (ready.length) {
      for (const p of ready) movePan(p);
      return 'in';
    }
    const cooling = state.pans.filter((p) => p.where === 'rack' && p.kind !== 'sheet');
    for (const p of cooling) turnOut(p);
    return cooling.length ? 'turned' : null;
  }

  /* ------------------------------------------------------------------ */
  /* Serving                                                             */
  /* ------------------------------------------------------------------ */

  function plateIt() {
    if (state.plated) return null;
    const p = measureDish(game);
    if (!p.ready) return null;
    state.plated = true;
    state.mixing = null;
    state.hand.tool = 'hand';
    state.fast = false;
    state.result = gradeDish(state.dish, p, game);
    const at = state.dish.id === 'layer' ? frames.stand.localToWorld(v3(0, 1.5, 0)) : frames.rack.localToWorld(v3(0, 0.5, 0));
    kitchen.focus(at, { radius: state.dish.id === 'layer' ? 6.5 : 9.5, pitch: 0.75 });
    emit('plated', { result: state.result, report: state.result });
    return state.result;
  }

  /* ------------------------------------------------------------------ */
  /* Each frame                                                          */
  /* ------------------------------------------------------------------ */

  let pouredThisPress = 0;
  let pouring = null;
  let tipFor = 0;
  let mixT = 0;

  /** The work the hand does while it is held down: pouring. In real time — the clock hurrying does not hurry a pour. */
  function work(dt) {
    pouring = null;
    if (!held || !state.live || state.plated) return;
    const tool = state.hand.tool;
    if ((POURED.has(tool) || tool === 'butter') && zone.zone === 'bowl') {
      const rate = tool === 'butter' ? BUTTER_RATE : INGREDIENTS[tool].rate;
      const got = pour(tool, rate * dt, zone.point.x, zone.point.z);
      if (got > 0) {
        pouredThisPress += got;
        pouring = { kind: tool };
      }
    } else if (tool === 'bowl' && zone.zone === 'pans' && zone.thing?.type === 'pan') {
      const pan = zone.thing.pan;
      const got = fill(pan, (pan.kind === 'tin' ? CUP_RATE : BATTER_RATE) * dt, zone.thing.cup);
      if (got > 0) {
        pouredThisPress += got;
        pouring = { kind: 'batter', pan, cup: zone.thing.cup };
      }
    }
  }

  /** The simulations, in steps no longer than STEP. */
  function simulate(sdt) {
    if (sdt <= 0) return;
    const steps = Math.ceil(sdt / STEP);
    const h = sdt / steps;
    const oven = state.oven;
    for (let s = 0; s < steps; s++) {
      oven.update(h);
      const inside = { oven: true, ...oven.around(), door: oven.state.door };
      const envOf = (where) => (where === 'oven' ? inside : { oven: false, air: ROOM, rack: where === 'rack' });
      /** Butter on the counter comes up to room temperature; in the bowl, before the flour, a little too. */
      state.butter.temp += (ROOM - 1 - state.butter.temp) * (h / SOFTEN);
      if (state.bowl.grams.butter > 0 && state.bowl.grams.flour === 0) state.bowl.butterTemp += (ROOM - state.bowl.butterTemp) * (h / (SOFTEN * 2.5));
      if (state.mixing) {
        mix(state.bowl, state.mixing, h, 1);
        /** A mixer's motor and the friction warm the butter as it creams. */
        if (state.mixing === 'mixer' && state.bowl.grams.flour === 0) state.bowl.butterTemp += h * 0.004;
      }
      for (const pan of state.pans) {
        const env = envOf(pan.where);
        if (pan.kind === 'round') {
          if (pan.cake) bakeStep(pan.cake, h, env);
        } else if (pan.kind === 'tin') {
          for (const c of pan.cups) if (c.cake) bakeStep(c.cake, h, env);
        } else if (pan.sheet.cookies.length) sheetStep(pan.sheet, h, env);
      }
      for (const l of state.cakes) bakeStep(l.cake, h, { oven: false, air: ROOM, rack: l.where === 'rack' });
      for (const cc of state.cupcakes) {
        bakeStep(cc.cake, h, { oven: false, air: ROOM, rack: true });
        if (cc.frost) settle(cc.frost, h, surfaceTemp(cc.cake));
      }
      const s0 = state.stand;
      if (s0.frost && s0.layers.length) settle(s0.frost, h, surfaceTemp(s0.layers[s0.layers.length - 1].cake));
    }
    if (state.mixing) changed();
    for (const e of oven.events.splice(0)) emit(e.type, e);
  }

  /* The things in the hand, and the ones going home. */
  const tmp = v3();
  function pose(dt, time) {
    const tool = state.hand.tool;
    const k = smooth(dt, 14);
    const target = zone.world ?? pointer.at(0) ?? null;
    for (const [name, home] of homes) {
      const g = home.group;
      let to = null, rot = home.rotation;
      if (name === tool && target) {
        const H = kitchen.pantry[name]?.height ?? 4;
        if (kitchen.pantry[name]) {
          /** Tipped over the bowl with its mouth above where the pointer is. */
          const tip = pouring?.kind === name ? 1.9 : tipFor > 0 ? 1.0 : 0.45;
          const rimY = worldY(frames.bowl, 3.2);
          const y0 = Math.max(rimY + 2.2, target.y + 2.2);
          to = tmp.set(target.x - Math.sin(tip) * H, y0 - Math.cos(tip) * H, target.z);
          rot = [0, 0, -tip];
        } else if (name === 'bowl') {
          /** Tipped toward the pan, its lip over where the pointer is. */
          const tilt = pouring?.kind === 'batter' ? 0.95 : 0.3;
          const R = BOWL.rim * 1.4, D = BOWL.depth * 1.4;
          const mx = R * Math.cos(tilt) + D * Math.sin(tilt), my = -R * Math.sin(tilt) + D * Math.cos(tilt);
          to = tmp.set(target.x - mx, target.y + 2.6 - my, target.z);
          rot = [0, 0, -tilt];
        } else if (name === 'mixer') {
          if (state.mixing === 'mixer') {
            const c = frames.bowl.getWorldPosition(v3());
            to = tmp.set(c.x + Math.sin(time * 1.3) * 0.8, c.y + 0.25, c.z + Math.cos(time * 1.1) * 0.6 - 0.9);
          } else to = tmp.set(target.x, target.y + 3.5, target.z - 0.9);
          rot = [0.12, 0, 0];
        } else if (name === 'spatula') {
          if (state.mixing === 'spatula') {
            const c = frames.bowl.getWorldPosition(v3());
            mixT += dt * 2.2;
            to = tmp.set(c.x + Math.cos(mixT) * 1.6, c.y + 1.9, c.z + Math.sin(mixT) * 1.2 - 0.8);
            rot = [1.05, Math.sin(mixT) * 0.6, 0];
          } else {
            to = tmp.set(target.x, target.y + 2.2, target.z + 2.6);
            rot = [0.7, Math.PI, 0];
          }
        } else if (name === 'offset') {
          to = tmp.set(target.x, target.y + 0.25, target.z + 3.6);
          rot = [0, Math.PI, 0];
        } else if (name === 'piping') {
          to = tmp.set(target.x, target.y + 0.5, target.z);
          rot = [0.15, 0, 0];
        } else if (name === 'sprinkles') {
          const tip = tipFor > 0 ? 2.4 : 0.6;
          to = tmp.set(target.x - Math.sin(tip) * 3, target.y + 4.5 - Math.cos(tip) * 3, target.z);
          rot = [0, 0, -tip];
        } else if (name === 'scoop') {
          to = tmp.set(target.x, target.y + 1.2, target.z + 1.2);
          rot = [0, Math.PI, 0];
        } else if (name === 'toothpicks') {
          to = null;
        } else if (name === 'spray') {
          to = tmp.set(target.x, target.y + 5.5, target.z + 4);
          rot = [-0.6, 0, 0];
        } else if (name === 'butter') {
          to = null;
        }
      }
      if (!to) {
        to = home.position;
        rot = home.rotation;
      }
      g.position.lerp(to, k);
      g.rotation.x += (rot[0] - g.rotation.x) * k;
      g.rotation.y += (rot[1] - g.rotation.y) * k;
      g.rotation.z += (rot[2] - g.rotation.z) * k;
    }
    /** The batter rides in the bowl. */
    const bowl = kitchen.bowl.group;
    bowl.updateMatrixWorld(true);
    frames.bowl.position.copy(bowl.localToWorld(v3(0, BOWL.floor, 0)));
    frames.bowl.rotation.copy(bowl.rotation);
    frames.bowl.updateMatrixWorld(true);

    /** The toothpick in the hand, and down into the cake and out. */
    const pick = kitchen.tools.toothpicks.pick;
    if (pickAnim) {
      pickAnim.t += dt;
      const u = pickAnim.t / 0.9;
      const depth = Math.sin(Math.min(1, u) * Math.PI) * 1.6;
      pick.visible = true;
      pick.position.set(pickAnim.at.x, pickAnim.at.y + 2.4 - depth, pickAnim.at.z);
      pick.rotation.set(0, 0, 0);
      if (u >= 1) pickAnim = null;
    } else if (tool === 'toothpicks' && target) {
      pick.visible = true;
      pick.position.lerp(tmp.set(target.x, target.y + 1.2, target.z), k);
    } else pick.visible = false;
    kitchen.tools.toothpicks.pick.material.color.setHex(state.picked === 'wet' ? 0xd8b070 : 0xdcc39a);

    /** What is on the blade, on the scoop. */
    kitchen.tools.offset.loaded(tool === 'offset' ? bladeLoad() : 0, CREAM[state.dish.frosting ?? 'vanilla']);
    kitchen.tools.scoop.dough.visible = tool === 'scoop' && total(state.bowl) >= SCOOP * 0.6;
    if (kitchen.tools.scoop.dough.visible) kitchen.tools.scoop.dough.material.color.setRGB(...linear(formula().color));

    /** The mixer's beaters turn while it is working. */
    if (state.mixing === 'mixer') kitchen.tools.mixer.spin(dt, 1);
    tipFor = Math.max(0, tipFor - dt);
  }

  function updateStream() {
    if (!pouring) {
      stream.visible = false;
      return;
    }
    let top, bottomY, color;
    if (pouring.kind === 'batter') {
      top = kitchen.bowl.group.localToWorld(v3(BOWL.rim, BOWL.depth, 0));
      const holder = pouring.pan.kind === 'tin' ? pouring.cup : pouring.pan;
      bottomY = holder?.raw ? holder.raw.getWorldPosition(v3()).y + holder.raw.scale.y : worldY(frames.pans, 0.2);
      color = linear(formula().color);
    } else {
      const g = kitchen.pantry[pouring.kind]?.group ?? kitchen.butter.group;
      const H = kitchen.pantry[pouring.kind]?.height ?? 1;
      top = g.localToWorld(v3(0, H, 0));
      bottomY = worldY(frames.bowl, batterView.level(state.bowl));
      color = INGREDIENTS[pouring.kind].color;
    }
    if (pouring.kind === 'butter') {
      stream.visible = false;
      return;
    }
    const len = Math.max(0.2, top.y - bottomY);
    stream.visible = true;
    stream.position.copy(top);
    stream.scale.set(pouring.kind === 'milk' ? 0.7 : pouring.kind === 'batter' ? 1.1 : 1, len, pouring.kind === 'milk' ? 0.7 : pouring.kind === 'batter' ? 1.1 : 1);
    streamMat.color.setRGB(...(pouring.kind === 'batter' ? color : linear(color)));
  }

  /** The oven's door, its glow and light, its dial and its screen; the scale's screen. */
  let doorK = 0, heatK = 0, shown = '';
  function updateMachines(dt) {
    const o = state.oven.state;
    if (shutAt >= 0) {
      shutAt -= dt;
      if (shutAt < 0) {
        state.oven.door(false);
        shutAt = -1;
      }
    }
    doorK += ((o.door ? 1 : 0) - doorK) * smooth(dt, 7);
    kitchen.oven.setDoor(doorK);
    heatK += ((o.element ? 1 : 0) - heatK) * smooth(dt, 2);
    kitchen.oven.setHeat(heatK, o.light || o.door);
    kitchen.oven.setDial(o.set ? 0.12 + 0.88 * ((o.set - 150) / 80) : 0);
    const temp = units?.temp ?? ((t) => `${Math.round(t)}°`);
    const dial = units?.oven ?? temp;
    const big = o.set ? temp(o.air) : 'OFF';
    const small = !o.set ? '' : o.ready ? `READY · ${dial(o.set)}` : `PREHEAT ${dial(o.set)}`;
    const grams = Math.max(0, total(state.bowl) - state.tare);
    const scaleBig = `${Math.round(grams)} g`;
    const scaleSmall = pouring && pouring.kind !== 'batter' ? INGREDIENTS[pouring.kind].name.toUpperCase() : state.tare > 0 ? 'TARE' : '';
    const key = `${big}|${small}|${o.element}|${scaleBig}|${scaleSmall}`;
    if (key !== shown) {
      shown = key;
      kitchen.oven.display({ big, small, lamp: o.element, dim: !o.set });
      kitchen.scale.display({ big: scaleBig, small: scaleSmall });
    }
  }

  let painted = -1, paintClock = 0;
  function updateViews(dt) {
    paintClock -= dt;
    if (state.version !== painted && paintClock <= 0) {
      painted = state.version;
      paintClock = 1 / 15;
      batterView.update(state.bowl, formula());
    }
    for (const pan of state.pans) {
      if (pan.view) pan.view.update();
      if (pan.kind === 'tin') for (const c of pan.cups) c.view?.update();
      if (pan.kind === 'sheet') for (const v of pan.views.values()) v.update();
    }
    for (const l of state.cakes) l.view.update();
    for (const cc of state.cupcakes) {
      cc.view.update();
      if (cc.frostView) {
        if (cc.topAt !== Math.round(cc.cake.changed)) {
          cc.topAt = Math.round(cc.cake.changed);
          cc.top = topHeight(cc.cake, 'cup');
        }
        cc.frostView.update();
      }
    }
    state.stand.view?.update();
  }

  /** Set from outside for the screen's own units: how a temperature reads. */
  let units = null;

  const hurry = () => (state.mixing ? FAST_MIXING : state.pans.some((p) => p.where === 'oven') ? FAST : FAST_IDLE);

  /**
   * What a wait is waiting for: the next step on the ticket ticked (the oven
   * hot, the butter soft, the creaming done, the cakes cool), the bake ready
   * to come out, or the rounds ready to come out of their pans. Whatever was
   * already so when the wait began does not count.
   */
  function milestones() {
    const p = measureDish(game);
    const done = new Set(ticket(state.dish, p, {}).filter((l) => l.done).map((l) => l.id));
    if (p.bake.done && p.bake.inOven) done.add('out');
    /** With the mixer or the spatula going, whatever the ticket is waiting on: creamed, or just mixed, is the place to stop. */
    if (state.mixing === 'mixer' && !state.bowl.grams.flour && !state.bowl.grams.egg && p.bowl.air >= 0.55) done.add('creamed');
    if (state.mixing && state.bowl.grams.flour > 0 && p.bowl.mixed >= 0.97) done.add('mixed');
    if (state.pans.some((pan) => pan.where === 'rack' && pan.kind === 'round' && pan.cake && state.clock - (pan.outAt ?? state.clock) >= IN_PANS)) done.add('turn');
    return done;
  }
  let waitFrom = null, waitedAt = 0;
  /** While waiting: stop, and say why, once something new is so. */
  function reached() {
    if (!state.fast) {
      waitFrom = null;
      return;
    }
    const now = milestones();
    if (!waitFrom) {
      waitFrom = now;
      waitedAt = state.clock;
      return;
    }
    let what = [...now].find((id) => !waitFrom.has(id));
    if (!what && state.clock - waitedAt > LONGEST_WAIT) what = 'long';
    if (!what) return;
    state.fast = false;
    waitFrom = null;
    emit('fast', { on: false, reached: what });
  }

  let fps = 60;
  const game = {
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    get dish() { return state.dish; },
    get bowl() { return state.bowl; },
    get oven() { return state.oven; },
    get pans() { return state.pans; },
    get cakes() { return state.cakes; },
    get cupcakes() { return state.cupcakes; },
    get stand() { return state.stand; },
    get butter() { return state.butter; },
    get formula() { return formula(); },
    get hand() { return state.hand; },
    get mixing() { return state.mixing; },
    get zone() { return zone; },
    get picked() { return state.picked; },
    get plated() { return state.plated; },
    get result() { return state.result; },
    get clock() { return state.clock; },
    get stats() { return state.stats; },
    get tared() { return state.tare; },
    get cream() { return state.cream; },
    get blade() { return bladeLoad(); },
    get pouring() { return pouring; },
    get eggsLeft() { return kitchen.carton.eggs.length - state.eggs; },
    get fast() { return state.fast; },
    /** How much faster the clock runs, waiting, right now. */
    get hurry() { return hurry(); },
    set fast(on) {
      state.fast = Boolean(on) && !state.plated;
      emit('fast', { on: state.fast });
    },
    get live() { return state.live; },
    set live(on) { state.live = Boolean(on); },
    get view() { return kitchen.view; },
    get progress() { return measureDish(game); },
    get quiet() {
      return !state.live || (!state.mixing && !held && !kitchen.moving && state.oven.state.set === 0 && !state.pans.some((p) => p.where !== 'counter'));
    },
    get fps() { return fps; },
    set units(u) { units = u; },
    order, reset, look, plateIt, setTool, setMixing, crackEgg, tare, grease, movePan, moveAll, turnOut, toStand, loadSpatula, openDoor, nudgeDial, setDial, setLight,
    /** For scripts and the screenshots: ingredients straight in, batter straight into a pan, a scoop, a pick. */
    pour: (kind, grams, x = 0, z = 0) => pour(kind, grams, x, z),
    fill: (i, grams, cup = 0) => {
      const pan = state.pans[i];
      return fill(pan, grams, pan?.kind === 'tin' ? pan.cups[cup] : null);
    },
    scoop: (x, z) => scoopAt(state.pans[0], x, z),
    test: (thing) => testWith(thing, null),
    measure: (cake) => measureCake(cake),
    simulate: (seconds) => {
      /** A script's hand is out of the oven before the clock runs on. */
      if (shutAt >= 0) {
        state.oven.door(false);
        shutAt = -1;
      }
      state.clock += seconds;
      simulate(seconds);
    },
    softenButter(t = 19) {
      state.butter.temp = t;
    },
    frostWith(fn) {
      if (state.stand.frost) fn(state.stand.frost, { spread, spreadSide, dollop, pipe, sprinkle, loadBlade });
      state.stand.view?.update(true);
    },
    pipeCupcakes(sprinkles = true) {
      for (const cc of state.cupcakes) {
        const fr = cupFrosting(cc);
        if (!fr.rosettes.length) pipe(fr, 0, 0, SWIRL, true);
        if (sprinkles) sprinkle(fr, 0, 0, 24, Math.random, 1.2);
      }
    },
    /** Where a station is in the room, for anything that wants to draw over it. */
    worldOf(name) {
      if (name === 'oven') return frames.oven.localToWorld(v3(0, 2, 0));
      if (name === 'stand') return frames.stand.localToWorld(v3(0, stackTop(0) + 0.5, 0));
      if (name === 'rack') return frames.rack.localToWorld(v3(0, 1, 0));
      if (name === 'bowl') return frames.bowl.localToWorld(v3(0, 3, 0));
      if (name === 'butter') return kitchen.butter.group.localToWorld(v3(0, 1.4, 0));
      return frames.pans.localToWorld(v3(0, 2, 0));
    },
    update(dt, time) {
      dt = Math.min(dt, 0.1);
      fps += (1 / Math.max(1e-3, dt) - fps) * 0.05;
      /** The clock is not hurried while the hand is in the oven, putting a pan in or taking it out. */
      const speed = state.fast && !state.plated && shutAt < 0 ? hurry() : 1;
      const sdt = state.live ? dt * speed : 0;
      state.clock += sdt;
      if (state.live) work(dt);
      simulate(sdt);
      if (state.live && !state.plated) reached();
      kitchen.updateCamera(dt);
      pose(dt, time);
      updateStream();
      updateMachines(dt);
      updateViews(dt);
    },
  };

  /** Off the sheet's edge is no place for a cookie. */
  void SHEET;
  reset();
  return game;
}
