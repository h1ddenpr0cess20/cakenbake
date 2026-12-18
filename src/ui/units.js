/**
 * Celsius or Fahrenheit: the baker's choice, remembered. The game thinks in
 * Celsius throughout; this is only how a temperature is written down.
 */

const KEY = 'cakenbake:units';

function stored() {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'c' || v === 'f') return v;
  } catch {
  }
  /** A browser in the United States starts in Fahrenheit. */
  const lang = globalThis.navigator?.language ?? '';
  return /^en-US$/i.test(lang) ? 'f' : 'c';
}

let mode = typeof localStorage === 'undefined' ? 'c' : stored();
const listeners = new Set();

export const units = {
  get c() { return mode === 'c'; },
  /** A temperature as the cook reads it: `52°` or `126°`. */
  temp(t, mark = true) {
    const v = mode === 'c' ? t : t * 9 / 5 + 32;
    return `${Math.round(v)}°${mark ? '' : ''}`;
  },
  /** A Celsius temperature in the cook's units, as a number. */
  value(t) {
    return mode === 'c' ? t : t * 9 / 5 + 32;
  },
  /**
   * An oven setting: in Fahrenheit, to the nearest 5°, the way a dial is
   * marked, so 176.7° reads 350°.
   */
  oven(t) {
    return mode === 'c' ? `${Math.round(t)}°` : `${Math.round((t * 9 / 5 + 32) / 5) * 5}°`;
  },
  /** Prose with Celsius temperatures in it — `bake at 175°` — written in the baker's units; oven heats as a recipe would give them, to 25°. */
  text(s) {
    if (mode === 'c') return s;
    const f = (t) => {
      const v = +t * 9 / 5 + 32;
      return +t >= 140 ? Math.round(v / 25) * 25 : Math.round(v);
    };
    return s.replace(/(\d+)(?:–(\d+))?°/g, (_, a, b) => (b ? `${f(a)}–${f(b)}°` : `${f(a)}°`));
  },
  toggle() {
    mode = mode === 'c' ? 'f' : 'c';
    try {
      localStorage.setItem(KEY, mode);
    } catch {
    }
    for (const fn of listeners) fn(mode);
  },
  on(fn) {
    listeners.add(fn);
  },
};
