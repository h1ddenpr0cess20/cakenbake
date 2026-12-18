/**
 * The oven: a box of hot walls round a box of air, a bake element under the
 * floor, and a thermostat that switches the element on and off round the
 * temperature on the dial.
 *
 * The walls are what hold an oven's heat. The element heats them (and the
 * air, a little, directly); the air comes to the walls' temperature in well
 * under a minute; the walls lose heat to the room through their insulation.
 * So an oven reads hot on its air long before its walls have caught up, which
 * is why it overshoots the first time the element cuts out, and why an oven
 * that has only just beeped "preheated" drops further when the door opens
 * than one that has been on for half an hour.
 *
 * The thermostat reads the air, with a few degrees of hysteresis: the element
 * comes on below the dial, goes off a little above it, and the air swings
 * round the setting as real ovens do. Open the door and the air pours out
 * into the room in seconds; the walls hardly notice, and bring it back once
 * the door shuts.
 *
 * A pan on the rack is heated from below by the element's glow when it is on
 * (that is why cake bottoms brown) and all round by the air and the walls.
 *
 * Temperatures in °C, time in seconds of the game's clock. Plain numbers, no
 * scene.
 */

export const ROOM = 22;

/** The dial: off, then 150 to 230 in steps of five. */
export const DIAL = Object.freeze({ min: 150, max: 230, step: 5 });

/** The thermostat's band: on below set − LOW, off above set + HIGH. */
const LOW = 4;
const HIGH = 3;

/** How fast the element heats the walls at full power, in °C a second, against a cold oven. */
const ELEMENT = 0.55;

/** How quickly the walls lose heat to the room: their insulation. */
const LOSS = 1 / 1300;

/** How fast the air comes to the walls' temperature, door shut and open. */
const AIR_SHUT = 1 / 18;
const AIR_OPEN = 1 / 4.5;

/** How much the walls themselves cool while the door stands open. */
const WALL_OPEN = 1 / 600;

/** The element's glow, as extra heat seen by the underside of a pan while it is on. */
export const GLOW = 38;

export function createOven() {
  const state = {
    /** The dial, °C; 0 is off. */
    set: 0,
    air: ROOM,
    wall: ROOM,
    element: false,
    door: false,
    light: false,
    /** How long it has held within a few degrees of the dial since it last came up to it: "preheated". */
    held: 0,
    /** Whether it has come up to temperature since the dial was last turned up. */
    ready: false,
    /** Seconds the door has stood open, ever, and how many times it was opened. */
    openFor: 0,
    opened: 0,
  };
  const events = [];

  /** The dial to `t`, °C, on its 5° marks — or, `exact`, to just that, for a dial marked in Fahrenheit. */
  function setDial(t, exact = false) {
    const was = state.set;
    if (t <= 0) state.set = 0;
    else if (exact) state.set = Math.max(DIAL.min - 2, Math.min(DIAL.max + 3, t));
    else state.set = Math.max(DIAL.min, Math.min(DIAL.max, Math.round(t / DIAL.step) * DIAL.step));
    if (state.set > was) state.ready = false;
    return state.set;
  }

  /** The dial a step up (or on, at 175°), or a step down (off below the bottom). */
  function nudge(dir) {
    if (state.set === 0) return dir > 0 ? setDial(175) : 0;
    const next = state.set + dir * DIAL.step;
    return setDial(next < DIAL.min ? 0 : next);
  }

  function door(open = !state.door) {
    if (open && !state.door) {
      state.opened += 1;
      events.push({ type: 'door-open' });
    } else if (!open && state.door) events.push({ type: 'door-shut' });
    state.door = open;
    state.light = open || state.light;
    return state.door;
  }

  function update(dt) {
    const s = state;
    /** The thermostat. */
    if (s.set === 0) s.element = false;
    else if (s.air < s.set - LOW) s.element = true;
    else if (s.air > s.set + HIGH) s.element = false;

    /** The walls: the element in, the insulation out — and an open door lets a little more go. */
    const heat = s.element ? ELEMENT : 0;
    s.wall += dt * (heat - (s.wall - ROOM) * LOSS - (s.door ? (s.wall - ROOM) * WALL_OPEN : 0));
    /** The air: toward the walls, shut; toward the room, open. A lit element warms it directly too. */
    const toward = s.door ? ROOM + (s.wall - ROOM) * 0.25 : s.wall + (s.element ? 6 : 0);
    s.air += (toward - s.air) * Math.min(1, dt * (s.door ? AIR_OPEN : AIR_SHUT));
    if (s.door) s.openFor += dt;

    /** Preheated: within a few degrees for a little while, the first time after the dial goes up. */
    if (s.set > 0 && Math.abs(s.air - s.set) < 6) s.held += dt;
    else if (s.set === 0 || s.air < s.set - 15) s.held = 0;
    if (!s.ready && s.set > 0 && s.held > 8) {
      s.ready = true;
      events.push({ type: 'preheated', set: s.set });
    }
  }

  /**
   * What a pan on the rack sees: the air round it, and below it the air plus
   * the element's glow while it is on.
   */
  function around() {
    return { air: state.air, below: state.air + (state.element ? GLOW : 0), wall: state.wall };
  }

  return { state, events, setDial, nudge, door, update, around };
}
