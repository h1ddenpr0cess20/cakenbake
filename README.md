# Cake n Bake

A baking game, a spinoff of
[Short Order](https://github.com/h1ddenpr0cess20/short-order). On a marble
counter there is an oven gone cold, a kitchen scale with the mixing bowl on
it, the pantry the recipe wants, a carton of eggs, a stick of butter straight
out of the fridge, a hand mixer and a spatula, the pans, a wire rack, a cake
stand, a bowl of buttercream, an offset spatula, a piping bag, sprinkles and a
cup of toothpicks. One ticket at a time:

| | |
|---|---|
| **Yellow birthday cake** | Two 8-inch layers, golden and tender, turned out clean, stacked, coated in vanilla buttercream top and sides, and finished with sprinkles or a piped border. |
| **Chocolate cupcakes** | Twelve cups filled alike, baked till a pick comes out clean, cooled out of the tin, a tall swirl piped on every one. |
| **Chocolate chip cookies** | Twelve scoops on the sheet, well apart, out when the edges are golden and the middles still soft. |

Everything is weighed in grams, the way bakers do it, and everything that
happens to it is simulated: soft butter creams and holds air, cold butter
will not; flour folded in just till it disappears stays tender, beaten past
that it goes tough; the oven takes its time coming up to heat and loses it
every time the door opens; a cake rises, domes, sets from the outside in and
browns where it has dried; frosted warm, the buttercream slides off. The
cake is marked on what it actually is.

![A birthday cake on the stand: two layers in a smooth coat of vanilla buttercream, a ring of piped rosettes round the top, and sprinkles](docs/screenshots/desktop.jpg)

<p>
  <img src="docs/screenshots/oven.jpg" alt="The oven door open on two 8-inch rounds, golden and domed a little, on the rack inside" height="260">
  <img src="docs/screenshots/mobile.jpg" alt="The kitchen on a phone: the ticket across the top, the oven, the pantry, the bowl on the scale and the bar along the bottom" height="260">
</p>

<p>
  <img src="docs/screenshots/cupcakes.jpg" alt="Twelve chocolate cupcakes in paper liners on the wire rack, each with a tall swirl of buttercream and sprinkles" height="220">
  <img src="docs/screenshots/cookies.jpg" alt="Twelve chocolate chip cookies on the sheet, golden at the edges, pale in the middle, chips standing proud" height="220">
</p>

![The whole counter: the pantry along the back, the bowl on the scale, the eggs and the butter, the mixer, the two round pans, the wire rack and the oven, and the ticket](docs/screenshots/kitchen.jpg)

## Run

```sh
npm install
npm run dev       # → http://localhost:5173
```

It is a static page and nothing else: no server, no keys, no network. `npm run
build` puts it in `dist/`, and the Pages workflow publishes that on every push
to `main` once Pages is switched on (Settings → Pages → Source: GitHub Actions).
It deploys to Vercel as it is, too ([`vercel.json`](vercel.json) pins the
build), with a preview for every branch.

## Playing

| | |
|---|---|
| **oven** | Click the dial, or `]`, to turn it on and up; right-click it, or `[`, for down. It comes up to heat slowly and dings when it gets there. `D` opens the door, `L` the light: peek through the glass, since every time the door opens the heat pours out. |
| **weigh it out** | Click a bag or a jar to pick it up, then hold the button down over the bowl to pour: the scale reads what is in, and the tag reads it against the recipe. `T` tares the scale. Baking powder, soda, salt and vanilla go in by the spoon, one click a spoonful. Click the carton, or `E`, to crack an egg in. |
| **butter** | It comes out of the fridge at 6°, too hard to cream. Let it soften to 18–22° (the tag reads it) — not so long that it starts to melt. |
| **mix** | Pick up the mixer and click the bowl to start it, again to stop, or `M`: butter and sugar first, till pale and fluffy, then the eggs one at a time. Then the flour and the milk, and the spatula (`F`) to fold, just till it disappears. |
| **pans** | Grease the rounds with the spray. Click the bowl to pick it up and hold it over a pan to pour; weigh both the same, the scale reads each pan. For cupcakes fill each cup; for cookies, the scoop, one click a ball, well apart. |
| **bake** | Click a pan to put it in the oven, again to take it out onto the rack, again to turn it out once it has cooled a little. `O` moves them all. The toothpick tells you how it is going: wet batter, moist crumbs, or clean. |
| **frost** | Click a cool layer to set it on the stand, the second on top. Load the offset spatula from the buttercream, click the cake to drop a dollop, drag over the top to spread it out and round the edge to coat the sides. Then the piping bag for rosettes, or sprinkles. |
| **wait** | `space`, or **wait**, runs the clock fast for the long parts (the oven heating, the butter softening, the bake, the cooling) and stops by itself when something is ready for you. |
| **look** | **all · bowl · oven · stand**, or `V`, or the mouse wheel over a station. |
| **°C / °F** | The **°F** / **°C** chip switches every temperature in the game; the dial steps 25°F in Fahrenheit. A browser set to US English starts in Fahrenheit. |
| **serve** | The button on the ticket, or `enter`, whenever it looks right. |

Everything is also a button in the bar along the bottom, so it all works on a
phone.

### What it takes

**The batter.** The bowl keeps grams of everything in it and four numbers for
what the mixing has done: air creamed into the butter (only soft butter and
sugar, only before the flour), how far the eggs are beaten in, how far the
flour is mixed in, and the gluten worked up past that. The mixer builds
gluten six times as fast as folding with a spatula. From those and the
weights comes what the batter will do in the oven: how far it can rise, when
it sets, how fast it browns, how tender and moist it eats. Too much baking
powder rises fast and falls; too little flour and it never sets firm.

**The oven.** Hot walls round a box of air, an element under the floor and a
thermostat that clicks it on and off round the dial. The air reads hot long
before the walls have caught up, so a just-preheated oven drops further when
the door opens than one that has been on for half an hour.

**The bake.** Every cake is a grid of cells, rings out from the middle and
layers up from the bottom, each with its temperature, water, set and rise.
Heat comes in from the pan and the air and conducts inward; a cell that still
holds water cannot get past 100°, so the middle sits just under it when it is
done and only the dried outside browns. The edge sets first and stops rising
while the middle goes on: a dome, and in a hot oven a crack across the top.
Out before the middle sets and it sinks as it cools, gummy in a band through
the middle. Ungreased, it sticks and tears coming out.

**The cookies.** A ball of dough slumps as its butter melts and spreads until
its edge sets, the edge first since it is thinner. Warm dough spreads thin and
crisp, sugar makes it run, and two set down too close bake into one.

**The frosting.** The top is a grid in rings and the side a grid in height;
each cell holds how much buttercream is on it. A stroke of the spatula scrapes
up what stands higher than the blade, lays down what it carries where the coat
is lower, and smooths under it, so a few strokes from the middle out level a
dollop, and what is pushed over the edge goes down the side. Thin, the crumbs
show through. On a warm cake it softens, slides and never goes smooth.

## How it works

See [the design notes](docs/design.md) for the long version. In short:

- **The bowl is a ledger.** Grams of each ingredient, in order, and the work
  done on the batter in each state it was in. [`src/sim/batter.js`](src/sim/batter.js)
- **The oven is two bodies.** The walls and the air, the element and its
  thermostat, the door. [`src/sim/oven.js`](src/sim/oven.js)
- **A cake is an axisymmetric heat problem.** Rings by layers, conduction,
  evaporation, setting, rise, browning and sticking.
  [`src/sim/bake.js`](src/sim/bake.js); cookies in
  [`src/sim/cookie.js`](src/sim/cookie.js)
- **Frosting is a height field.** Mass kept: on the cake, on the blade, or
  slid off onto the stand. [`src/sim/frost.js`](src/sim/frost.js)
- **Everything is drawn from its sim.** The batter in the bowl with each
  pour as its own mound until it is mixed in; each cake's profile, crust,
  crack and crumb; each cookie's spread and browning; the buttercream's coat,
  rosettes and sprinkles. [`src/view`](src/view)
- **The menu is data.** Each dish is its recipe by weight, its pans, its
  oven, its steps, how each is read off the bake, and how it is marked.
  [`src/game/dishes.js`](src/game/dishes.js), [`src/game/grade.js`](src/game/grade.js)
- **Sound is synthesized.** The mixer's motor, flour sifting into the bowl,
  the oven's hum, the dial's click, the door, the ding, the spray, sprinkles.
  [`src/audio/sound.js`](src/audio/sound.js)

The renderer is Short Order's, from
[debater](https://github.com/h1ddenpr0cess20/debater): its WebGPU / WebGL 2
renderer is in [`src/vendor/gfx`](src/vendor/gfx), with the three.js license it
is partly ported under. Everything in the kitchen is modeled in code.

| Script | |
|---|---|
| `npm run dev` | Vite, with hot reload |
| `npm run build` | Bundles the game to `dist/` |
| `npm run preview` | `build`, then serve `dist/` |
| `npm test` | `node:test` over the oven, the batter, the bake, the cookies and the frosting |
| `npm run lint` | ESLint |
