import '@fontsource/caveat/latin-500.css';
import '@fontsource/oswald/latin-400.css';
import '@fontsource/oswald/latin-500.css';
import '@fontsource/playfair-display/latin-400-italic.css';
import '@fontsource/playfair-display/latin-700.css';
import './styles.css';
import './vendor/gfx/stage.js';

import { wireSound } from './audio/cues.js';
import { createSound } from './audio/sound.js';
import { createGame } from './game/game.js';
import { buildKitchen } from './scene/kitchen.js';
import { createCard } from './ui/card.js';
import { createHud } from './ui/hud.js';
import { createIntro } from './ui/intro.js';
import { createMenu } from './ui/menu.js';
import { createNotes } from './ui/notes.js';
import { createResult } from './ui/result.js';
import { units } from './ui/units.js';
import { createParticles } from './view/particles.js';
import { createPointer } from './game/pointer.js';

const stage = document.querySelector('three-d-stage');
const { GFX } = await stage.ready;

/**
 * The labels on the flour, the tins and the oven's screen are painted with
 * the page's own faces, so they are fetched first — from here, not the
 * network — and a moment is all they get: a slow load paints them in
 * Georgia rather than wait.
 */
await Promise.race([
  Promise.all(['700 40px "Playfair Display"', 'italic 400 40px "Playfair Display"', '500 40px Oswald'].map((f) => document.fonts.load(f))),
  new Promise((resolve) => setTimeout(resolve, 1500)),
]).catch(() => {});

const kitchen = buildKitchen({ stage, GFX });
const game = createGame({ stage, GFX, kitchen });
game.units = units;
const hud = createHud({ game });
const card = createCard({ game });
const notes = createNotes({ game });
const sound = createSound();
const cues = wireSound({ game, sound });
const particles = createParticles({ GFX, room: kitchen.room });
const screen = createPointer({ GFX, stage, camera: kitchen.camera }).screen;

/** The corner menu, where it is in the corner rather than in the bar. */
const menuCovers = () => {
  const el = document.getElementById('menu');
  return el && el.parentNode === document.body ? [el.getBoundingClientRect()] : [];
};

/**
 * The camera frames the counter round the ticket, the bar and the menu,
 * wherever they are, and again whenever any of them changes shape.
 */
kitchen.covers = () => [...card.covers(), ...hud.covers(), ...menuCovers()];
{
  let queued = false;
  const reframe = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      kitchen.frame({ glide: true });
    });
  };
  const panels = new ResizeObserver(reframe);
  for (const el of [document.getElementById('ticket'), document.getElementById('bar')]) panels.observe(el);
}

const at = new GFX.Vector3();

game.on((e) => {
  if (e.type === 'spray' && e.pan) {
    const p = e.pan.group.localToWorld(at.set(0, 1.5, 0));
    particles.burst('mist', p.x, p.y, p.z, 10, 5);
  }
  if (e.type === 'door-open' && game.pans.some((p) => p.where === 'oven')) {
    const p = kitchen.frames.oven.localToWorld(at.set(0, 6, 7));
    particles.burst('steam', p.x, p.y, p.z, 8, 8, 1.6);
  }
  if (e.type === 'sprinkle') {
    const z = game.zone;
    if (z.world) particles.burst('sprinkle', z.world.x, z.world.y + 0.5, z.world.z, 8, 1.5);
  }
  if (e.type === 'plated') document.body.dataset.plated = 'true';
  if (e.type === 'reset') delete document.body.dataset.plated;
});

let started = false;
const intro = createIntro({
  current: () => (started && !game.plated ? game.dish.id : null),
  onStart(id) {
    sound.start();
    if (!started || game.plated || id !== game.dish.id) game.order(id);
    started = true;
    game.live = true;
    document.body.dataset.playing = 'true';
  },
});
function menu() {
  game.live = false;
  intro.show();
}
const result = createResult({ game, onMenu: menu });
const showing = (el) => Number(getComputedStyle(el).opacity) > 0.05;
kitchen.awayCovers = () => [...(showing(document.getElementById('ticket')) ? card.covers() : []), ...result.covers()];
{
  const panel = document.getElementById('result');
  new ResizeObserver(() => kitchen.frame({ glide: true })).observe(panel);
  panel.addEventListener('animationend', () => kitchen.frame({ glide: true }));
}
card.onChange = menu;
createMenu({ game, sound, intro });
kitchen.frame({ glide: true });

document.addEventListener('click', (event) => {
  const button = event.target.closest?.('button');
  if (button && event.detail > 0) button.blur();
}, true);

/** Full rate while anything is happening; a few frames a second while nothing is. */
stage.pace = () => (game.quiet && particles.live === 0 ? 12 : 60);

/** Flour going up where it lands, while it pours. */
let owed = 0;
function ambient(dt) {
  const p = game.pouring;
  if (p && (p.kind === 'flour' || p.kind === 'cocoa' || p.kind === 'sugar')) {
    owed += dt * (p.kind === 'sugar' ? 3 : 9);
    while (owed >= 1) {
      owed -= 1;
      const w = game.worldOf('bowl');
      particles.emit(p.kind === 'cocoa' ? 'cocoa' : 'flour', w.x + (Math.random() - 0.5) * 3, w.y - 0.6, w.z + (Math.random() - 0.5) * 3, 0.9);
    }
  } else owed = 0;
}

stage.onFrame = (dt, time) => {
  game.update(dt, time);
  cues.update(dt);
  if (game.live) ambient(Math.min(dt, 0.1));
  particles.update(dt);
  hud.update(screen);
  card.update();
  notes.update(dt);
};

window.kitchen = kitchen;
window.game = game;
window.sound = sound;
window.particles = particles;
window.GFX = GFX;
