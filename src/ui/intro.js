/**
 * The first screen: the menu — what goes in the oven — and how the
 * hands work, over the kitchen, and the button that starts it, which is also
 * what lets the page make sound.
 */

import { DISHES, MENU } from '../game/dishes.js';

const CHOSEN = 'cakenbake:dish';

const POINTER = `
  <li><b>Oven</b><span>click the dial, or <kbd>]</kbd>, to turn it on and up; right-click it, or <kbd>[</kbd>, for down. It takes a while to come up to heat — a ding when it is ready. <kbd>D</kbd> opens the door; every peek lets the heat out.</span></li>
  <li><b>Weigh it out</b><span>click a bag or a jar to pick it up, then hold the button down over the bowl to pour — the scale and the tag say how much is in. Powder, soda, salt and vanilla go in by the spoon: a click a spoonful. Click the carton, or <kbd>E</kbd>, to crack an egg in. The butter comes out of the fridge hard: let it soften.</span></li>
  <li><b>Mix</b><span>pick up the mixer and click the bowl to start it, again to stop, or <kbd>M</kbd>: butter and sugar first, till pale and fluffy, then the eggs. Then the flour and the milk — and the spatula, <kbd>F</kbd>, to fold it just till it disappears. Mix past that and the crumb goes tough.</span></li>
  <li><b>Pans</b><span>grease the rounds with the spray. Click the bowl to pick it up and hold it over a pan to pour; weigh both the same. For cookies, the scoop: click the sheet for each one, well apart. Click a pan to put it in the oven, again to take it out onto the rack, again to turn it out.</span></li>
  <li><b>Done?</b><span>a toothpick in the middle: wet, moist crumbs, or clean. Out too soon and it sinks; too long and it dries.</span></li>
  <li><b>Finish</b><span>a cool layer clicked goes on the stand. Load the spatula from the buttercream, click the cake to drop it, drag over the top to spread and round the edge for the sides. Then pipe, or sprinkle, and <kbd>enter</kbd> to serve.</span></li>
  <li><b>Look &amp; wait</b><span>roll the wheel over the bowl, the oven or the stand to close in, back to stand back, or <kbd>V</kbd>. <kbd>space</kbd> hurries the clock while the oven heats and the cakes bake and cool.</span></li>
`;

/** The same, for a finger: no right button, no keys, and the bar along the bottom for the oven and the bowl. */
const TOUCH = `
  <li><b>Oven</b><span>tap <i>+</i> to turn it on and up, <i>−</i> for down; <i>door</i> to open it. A ding when it is up to heat.</span></li>
  <li><b>Weigh it out</b><span>tap a bag or a jar to pick it up, then hold your finger over the bowl to pour. Powder, soda, salt and vanilla go in by the spoon, a tap each. <i>egg</i> cracks one in.</span></li>
  <li><b>Mix</b><span><i>mixer</i> for the butter and sugar, then the eggs; <i>fold</i> for the flour and milk — just till it is mixed.</span></li>
  <li><b>Pans</b><span>tap the spray, then each pan. Tap the bowl, then hold over a pan to pour. <i>pans in</i>, <i>pans out</i>, <i>turn out</i>.</span></li>
  <li><b>Finish</b><span>tap a cool layer for the stand. Tap the buttercream, then the cake; drag to spread, round the edge for the sides. Then sprinkles, and <i>serve</i>.</span></li>
  <li><b>Look &amp; wait</b><span>the chips over the bar close in; <i>wait</i> hurries the clock.</span></li>
`;

/** The last dish ordered on this browser, if it remembers. */
function remembered() {
  try {
    const id = localStorage.getItem(CHOSEN);
    return DISHES[id] ? id : 'layer';
  } catch {
    return 'layer';
  }
}

/** `onStart(dish)` is called with the id of the dish picked; `current()` says which is on the rail now, if any. */
export function createIntro({ root = document.body, onStart, current = () => null }) {
  /** A screen with no mouse over it is read the touch instructions. */
  const touch = globalThis.matchMedia?.('(hover: none) and (pointer: coarse)').matches ?? false;
  const scrim = document.createElement('section');
  scrim.id = 'intro';
  scrim.setAttribute('aria-label', 'Cake n Bake');
  scrim.innerHTML = `
    <div class="sheet">
      <p class="scrawl left" aria-hidden="true">Weigh it.<br>Don’t guess.</p>
      <p class="scrawl right" aria-hidden="true">Butter soft,<br>oven hot,<br>since 5 a.m.</p>
      <svg class="crest" viewBox="0 0 120 64" aria-hidden="true">
        <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
          <path d="M40 54 C 22 48, 16 30, 22 12" />
          <path d="M80 54 C 98 48, 104 30, 98 12" />
        </g>
        <g fill="currentColor">
          <ellipse cx="22" cy="20" rx="2.6" ry="6" transform="rotate(-24 22 20)" />
          <ellipse cx="21" cy="32" rx="2.6" ry="6" transform="rotate(-44 21 32)" />
          <ellipse cx="27" cy="43" rx="2.6" ry="6" transform="rotate(-62 27 43)" />
          <ellipse cx="98" cy="20" rx="2.6" ry="6" transform="rotate(24 98 20)" />
          <ellipse cx="99" cy="32" rx="2.6" ry="6" transform="rotate(44 99 32)" />
          <ellipse cx="93" cy="43" rx="2.6" ry="6" transform="rotate(62 93 43)" />
        </g>
        <text x="60" y="44" text-anchor="middle">CB</text>
      </svg>
      <h1>Cake n Bake</h1>
      <p class="kicker"><span>one oven · one scale · from scratch</span></p>
      <p class="motto">By weight · Creamed light · Cooled before frosting</p>
      <div class="page">
        <p class="lede">Early morning, the oven’s cold and the butter’s in the fridge. What are we baking?</p>
        <ul class="menu" role="radiogroup" aria-label="The menu">
          ${MENU.map((id) => {
    const d = DISHES[id];
    return `<li><button type="button" role="radio" aria-checked="false" data-dish="${id}"><span class="no">${d.no}</span><b>${d.menu}</b><i>${d.blurb}</i></button></li>`;
  }).join('')}
        </ul>
        <details class="hands"><summary>How the hands work</summary><ul class="how">${touch ? TOUCH : POINTER}</ul></details>
      </div>
      <button class="start" type="button">preheat</button>
      <p class="small chip">butter: soft, not melted <i>|</i> flour: fold, don’t beat <i>|</i> pick: clean</p>
    </div>
  `;
  root.appendChild(scrim);
  for (const type of ['pointerdown', 'pointerup', 'pointermove']) scrim.addEventListener(type, (e) => e.stopPropagation());

  const button = scrim.querySelector('.start');
  let chosen = remembered();
  /** The dish picked, lit, and the button saying what pressing it does: start that, or go back to the one cooking. */
  function pick(id) {
    chosen = id;
    for (const b of scrim.querySelectorAll('[data-dish]')) b.setAttribute('aria-checked', String(b.dataset.dish === id));
    button.textContent = current() === id ? 'back to the kitchen' : `let’s bake · ${DISHES[id].menu}`;
  }
  scrim.querySelector('.menu').addEventListener('click', (event) => {
    const b = event.target.closest('[data-dish]');
    if (b) pick(b.dataset.dish);
  });
  pick(chosen);

  button.addEventListener('click', () => {
    scrim.hidden = true;
    try {
      localStorage.setItem(CHOSEN, chosen);
    } catch {
    }
    onStart?.(chosen);
  });
  requestAnimationFrame(() => button.focus({ preventScroll: true }));

  return {
    get open() { return !scrim.hidden; },
    show() {
      scrim.hidden = false;
      pick(current() ?? chosen);
      button.focus({ preventScroll: true });
    },
  };
}
