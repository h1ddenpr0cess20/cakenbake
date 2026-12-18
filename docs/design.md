# Cake n Bake: design notes

Cake n Bake is Short Order moved into a bakery. It keeps Short Order's
engine (the vendored WebGPU / WebGL 2 renderer, the `<three-d-stage>`, the
ticket-and-result structure, the habit of simulating the food rather than
scripting it) and replaces everything about the cooking. A line cook works
in seconds over a flame they can see. A baker works by weight and by
waiting: almost everything that decides a cake happens before it goes in the
oven or inside it where nobody can watch. So the design question was how to
make the parts the baker cannot see play out honestly, and then give them
the baker's own ways of finding out: the scale, the tag on the butter, the
oven's light, the toothpick.

Units are about an inch to a unit, weights are in grams, temperatures are in
°C throughout (the °F setting only changes how they are written), and y is
up. Everything under `src/sim` and `src/game/grade.js` is plain numbers
with no scene, so it runs under `node --test`.

## The bowl (`src/sim/batter.js`)

Baking is chemistry by proportion, so the bowl is a ledger: grams of each of
twelve ingredients and the order they went in. The scale under it reads the
whole bowl, can be tared, and the tag reads what was just poured against
what the recipe asks.

Mixing is not one number. What a stroke does depends on what is in the bowl
when it happens, so the bowl keeps four, each the work done on the batter in
one particular state:

- **air** — creaming. Soft butter beaten with sugar holds air: the sugar's
  crystals cut pockets into the fat. It builds only while there is butter
  and sugar and no flour yet, only if the butter is between soft and melted
  (it has its own temperature, and comes out of the fridge at 6°), and it
  tops out. Cold butter beats into crumbs; melted butter will not hold air.
- **eggs** — how far the eggs are beaten into the creamed butter, from
  streaks to a smooth emulsion.
- **mixed** — how far the flour is worked in, from dry streaks and lumps to
  gone.
- **gluten** — mixing the flour past the point where it has disappeared.
  The mixer builds it six times as fast as folding with a spatula, which is
  why the recipe says to fold.

`formulaOf` turns the ledger and the mixing into what the batter will do in
the oven. Its potential rise is creamed air and leavening (baking powder
against the flour, with soda counting three and a half times as much), held
by the structure the egg and flour give it. Leavening past what that
structure can hold rises fast and falls back. The set temperature (`setAt`)
starts at about 82° and goes up with sugar and fat, which hold the starch
and egg proteins off, and down with egg. Browning goes with sugar, egg,
brown sugar and soda. Tenderness is fat and sugar against the flour, divided
down by gluten. The batter's raw color is a weighted mix of what is in it,
cocoa counting far beyond its weight.

## The oven (`src/sim/oven.js`)

Two bodies: the walls, which hold an oven's heat, and the air inside them.
The element under the floor heats the walls (and the air a little,
directly), the air comes to the walls in well under a minute with the door
shut, and the walls lose heat to the room through the insulation. The
thermostat reads the air with a few degrees of hysteresis, on 4° below the
dial and off 3° above it, so the air swings round the setting the way real
ovens do. It dings the first time it gets there.

Because the air catches up long before the walls, the first cycle
overshoots, and a just-preheated oven sags further when the door opens than
one that has been on for half an hour: open, the air pours out into the room
in seconds, the walls hardly notice, and they bring the air back once the
door shuts. A pan on the rack is heated from below by the element's glow
while it is on, which is why cake bottoms brown, and all round by the air
and the walls.

The dial covers 150–230°, in 5° steps; with the game set to Fahrenheit it
steps 300–450°F in 25s, the setting held exactly rather than rounded back to
Celsius.

## The bake (`src/sim/bake.js`)

A round cake is the same all the way round, so its inside is a grid of rings
out from the middle by layers up from the bottom: 14 by 8 in an 8-inch
round two inches deep, 5 by 7 in a cupcake cup. Every cell keeps its
temperature, its water, how far it has set and how far it has risen.

Heat comes in through conductances: from the pan under the cake and round
it (metal against batter takes heat well), from the air over its top (far
less well), and on the rack afterward from the room. Inside it conducts from
cell to cell at about batter's real diffusivity, and a cell conducts worse
the more it has risen, since it is mostly gas by then. A cell holding water
cannot get past 100°: heat that would take it there boils water off instead,
down to a floor every baked crumb keeps. So a done cake's middle sits just
under a hundred, and crust forms only on the outside, where it has dried.

Unset batter rises as it warms: the leavening gives its gas from about 35°,
steam from about 85°. A cell holds whatever rise it has once it sets, at the
formula's `setAt`. The outside sets first and stops rising while the middle
goes on, which makes the dome; in a hot oven the set crust splits over the
rising middle into a crack. Opening the door while the middle is unset costs
some lift for good. Taken out unset, the middle sinks as it cools, and its
cells stay gummy. Browning runs in cells that have dried and gone past 110°:
the top, and the sides and bottom against the pan, at the formula's rate.
An ungreased pan grips the sides: turned out, they tear.

`measure` reads a cake the way a baker would: height, dome, how far the
middle sank, the moisture and gumminess of the crumb, the color of the top
and the sides, how much stuck. The toothpick reads the middle: wet batter,
moist crumbs, or clean.

## Cookies (`src/sim/cookie.js`)

A ball of dough is a few rings, each with its temperature, water, set and
browning, top and bottom, the outer ring thinner. Once its butter melts,
from about 30°, the ball slumps outward as a puck of the same volume getting
wider and thinner, faster with more sugar, slower with flour and egg. It
stops spreading when its edge sets at about 75–80°. So warm dough on a hot
sheet spreads thin and crisp, and chilled dough stays thick. With little
water to start with, cookies brown quickly once they dry, from the edge in:
a golden rim round a pale, soft middle is a cookie pulled at the right time.
Off the oven they go on baking a little on the hot sheet. Two balls set down
too close spread into each other and bake as one.

## Frosting (`src/sim/frost.js`)

The top of the cake is a grid in rings and angles (12 by 48), the side a
grid in angles and height (48 by 10); each cell holds how thick the
buttercream is on it. A dollop lands as a mound. A stroke of the offset
spatula drags its blade over the cells: wherever the frosting stands higher
than the blade it is scraped up onto the blade; wherever it is lower, the
blade lays down what it carries; under it, the coat is smoothed. Pressing
harder scrapes thinner. So a few strokes from the middle outward level a
mound into an even coat, and what is pushed past the edge goes over onto the
side, the way it does on a turntable.

Mass is kept: grams in are grams on the cake, on the blade, or, slid off the
side, on the stand. Where the coat is thinner than a crumb coat the crumbs
show. On a cake still warm from the oven the buttercream softens: it runs
off the top, sags down the sides and never goes smooth. Rosettes are piped
as small mounds with a sticky reach; a cupcake's swirl is a tall one;
sprinkles stick where they land on frosting and bounce off where they miss.

## What you see (`src/view`)

Everything is drawn from its sim, every frame something changes:

- **The batter** (`batter.js`) is a surface at the height its volume comes
  up to in the bowl. Every pour lands as its own patch where it was poured —
  a mound of flour, a drift of sugar, cubes of butter, a yolk in its white,
  a pool of milk — and stays raised until the mixing works it in. Under the
  patches it is the batter as it is: pale and fluffy once creamed, glossy
  when wet, matte and lumpy as cookie dough, with yolk streaks or flour
  streaks while those are not mixed in, and the swirl the beaters leave.
- **A cake** (`cake.js`) takes its profile from the rise of each ring, cracks
  along a meandering line where the crust split, and is painted ring by ring
  from raw glossy batter through a pale crust to brown, its sides torn back
  to crumb where they stuck.
- **A cookie** (`cookie.js`) is as wide and thick as the sim says, lumpy and
  matte raw, crackling as it sets, browned from the rim in, chips standing
  proud and going glossy as they melt.
- **The buttercream** (`frosting.js`) is a skin over the top and down the
  side as thick as the sim's cells, with crumbs and bare cake where it is
  thin, the ridges of a rough coat, a satin finish where it is smooth, and a
  greasy slump where it went on warm. The top coat's outer ring and the
  side's top row are the same points, so the edge never opens a seam.
- **Particles** (`particles.js`): a puff of flour or cocoa where it lands,
  the spray's mist, a breath of steam out of the oven door, sprinkles that
  miss.

## The kitchen (`src/scene`)

Everything is modeled in code: lathed, extruded, or cast from signed
distance fields (`sdf.js`, `cast.js`). A sage-green countertop oven with a
glass door, a dial, a light and a readout; a kitchen scale with a display
the game writes; a stoneware mixing bowl, green outside and cream inside; a
hand mixer and a spatula; bags, jars, a bottle of milk and a bottle of
vanilla, each labeled (`papers.js`); a pulp egg carton; a stick of butter on
its dish that shortens as it is used; two 8-inch rounds, a muffin tin with
paper liners and a sheet pan; a wire rack; a cake stand with a gilt edge;
the buttercream, the offset spatula, a piping bag, a sprinkle shaker, a
cookie scoop, baking spray and a cup of toothpicks; on marble against brick.

The pantry is stocked with only what the order needs and packed along the
shelf by each item's measured width; on the phone's two shelves the tallest
stand at the back. Only what the dish uses is on the counter: the stand and
the offset spatula are the layer cake's, the scoop the cookies', the spray
the rounds'. There are two layouts, a wide one for a desktop and a tall one
for a phone, and the camera frames whatever has to be in shot round the
panels that cover the screen: for the whole counter, everything on it, the
tools included; for the bowl, the bowl with all that goes into it and the
pans it goes out to; for the oven, the oven with its door down; for the
stand, the cake and what it is finished with. The ticket never runs under
the bar: short of room, only the step in hand says how, and the list
scrolls with that step in sight.

None of it is allowed to hide anything else. Every dish, every view and a
range of screens, from a phone to an ultrawide, the door open and shut, was
checked by casting rays at every object and counting the share of it that
something else, a panel or the edge of the screen covered, and the layouts
moved until the only things hidden were the ones meant to be: the scale
under its bowl, and in a close view what is not part of it.

## The game (`src/game`)

`game.js` is the glue: where everything is, the pointer and the keys, the
tools in hand and their poses, the pans' trips from counter to oven to rack,
the clock, and the events the sound and the notes listen for. Waiting is a
real part of baking, so the clock can be hurried: twenty-four times with
the mixer running, a hundred and twenty with a pan in the oven, four hundred and eighty
otherwise (the oven heating, the butter softening, the cakes cooling). A
wait stops by itself the moment there is something to do: the oven up to
heat, the butter soft, the creaming done, the bake ready to come out, the
rounds ready to leave their pans, the cakes cool. So waiting is never
watching, and a bake that takes forty minutes takes seconds.

`dishes.js` is the menu: per dish, the recipe by weight, its pans and oven,
its steps, and how each step's progress is read off the bowl, the oven and
the cakes, never ticked by the player. `grade.js` measures the bake
(`measureDish`) and marks it (`gradeDish`), out of a hundred, each dish on
its own parts:

- **Birthday cake**: weighing, mixing, the bake (moist, set, golden, not
  sunk or stuck), the layers (even, flat, clean, stacked), the frosting (top
  and sides covered, smooth, not warm), the finish.
- **Cupcakes**: weighing, mixing, the bake, how alike the twelve are, the
  piping, the sprinkles.
- **Cookies**: weighing, mixing (creamed, not overworked), the bake (golden
  edges, soft middles, set), size, spacing.

## Sound (`src/audio`)

All synthesized, as in Short Order: no files. Three steady sounds follow the
kitchen — the hand mixer's motor, a soft sifting rush while something pours
into the bowl, and the oven's low hum while the element is on — and the
rest are short shaped bursts: an egg cracking, the dial's click, the door's
creak and thump, the ding, the spray's hiss, the sprinkle shaker, a pan on
the rack, buttercream off the spatula, the bell.
