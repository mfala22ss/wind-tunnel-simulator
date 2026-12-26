# Smoke Tunnel

A live wind tunnel in the browser, with six tabs that share one layout:

| Tab | What it shows | How the air is found |
| --- | --- | --- |
| Wing | A wing with a slotted flap | Flow equations solved on a mesh while you watch |
| Cylinder | Vortices peeling off a round body; Reynolds number and spin | The same solver, with no turbulence model |
| Vehicles | A car, a lorry with a roof fairing, a race car, and two vans in a slipstream | Its own three-dimensional solver |
| Flapping | A wing that beats and twists, and pushes itself along | The same solver, on a moving mesh |
| Basic flows | Shear, channel, head-on, one vortex, an array of vortices | Exact formulas, proved in Lean |
| Aeroplane | A light aeroplane in 3D with ailerons, elevator and rudder | Vortex lattice method |

Open `index.html`. It needs no install, build step or internet, only a browser with WebGL 2.

## How it works

| File in `index_files/` | Job |
| --- | --- |
| `wing.js` | The outline: NACA 4412, chord 5, cut into a main wing and a flap with a slot |
| `mesher.js` | Fits triangles around the outline (Delaunay), finest at the nose and in the slot |
| `linear.js` | Sparse matrix factoring and solving |
| `flow.js` | The flow equations: linear finite elements, second-order time steps, pressure projection, moving mesh, mixing-length turbulence, log-law friction for a rough wall, forces |
| `exact.js` | The five basic flows, straight from their formulas |
| `engine.js` | Runs the solver in a background worker, turns the wing gradually and changes mesh as the flap moves |
| `bodies.js`, `movers.js` | The flapping wing's shape and mesh; how the engine runs it |
| `shape3.js`, `net3.js` | The vehicles as solid shapes in metres, and the skin drawn from them |
| `air3.js`, `pressure3.js` | The three-dimensional flow equations on boxes; the pressure that keeps air from being made or lost |
| `road3.js`, `road-engine.js` | The grid round each vehicle, turning wheels, forces; how the engine runs it |
| `ribbons.js`, `box-air.js`, `vortex-air.js`, `haze.js` | Arrows through the whole space, where their wind comes from, and see-through colour |
| `road-paint.js`, `road-view.js`, `road-app.js` | Paint, glass, light and road; the vehicles tab |
| `terms.js`, `equation.js` | The terms of the Navier-Stokes equation at a point; the strip that shows them |
| `span-air.js`, `span-view.js`, `span-app.js` | The flat flows shown with their width: the solved slice as a picture, the body cut to a length, the 3D view |
| `scenes.js`, `scenes-moving.js` | What each tab holds: sliders, layers, shapes, lessons and words |
| `plane.js`, `lattice.js` | The aeroplane's surfaces; the vortex lattice solver, its forces and the air around it |
| `plane-shape.js`, `plane-view.js`, `plane-app.js` | The 3D model, its drawing, and the aeroplane tab |
| `locate.js`, `tracers.js` | Finds the triangle under a point; drifting arrows, streaklines, velocity arrows |
| `view.js`, `chart.js` | Colours, mesh lines, solid shapes; the force chart and the vortex rhythm |
| `controls.js`, `app.js` | Controls and lessons; even playback at 36 steps a second |

## Accuracy

Cylinder benchmark 2D-2 of Schafer and Turek, not used for tuning:

| Quantity | Here | Published |
| --- | --- | --- |
| Strouhal number | 0.303 | 0.295 to 0.305 |
| Peak lift coefficient | 0.978 | 0.99 to 1.01 |
| Peak drag coefficient | 3.206 | 3.22 to 3.24 |

`tests/reference.json` holds values read from the simulator that inspired this one. The turbulence and wall-grip settings were chosen to match its layer thickness and forces, so this is a comparison, not independent proof.

| Setting | Lift here | Lift there | Drag here | Drag there |
| --- | --- | --- | --- | --- |
| 0 degrees, flap 0 | 0.695 | 0.572 | 0.029 | 0.033 |
| 12 degrees, flap 0 | 2.93 | 3.32 | 0.137 | 0.122 |
| 0 degrees, flap 20 | 3.25 | 3.28 | 0.108 | 0.095 |

Drag is air pressure only. Total drag, with skin friction, is 0.05 to 0.07 higher. Pressure-only drag matches the reference; that the reference leaves out friction is an inference. `motion.cjs` checks the start from still air, the speed of turning and the flap against the same source. At 25 degrees the air breaks away about 70 steps earlier here.

Limits: two dimensional; turbulence and wall friction are modelled; node speed is capped at 10 times the wind for safety, which acts during hard turns and deep stall; a new mesh is used for every 2.5 degrees of flap, and that single step repeats the previous force. Not compared with experiment.

### Cylinder tab

Vortex rhythm (Strouhal number) against Williamson's published formula, not tuned:

| Reynolds number | Here | Published |
| --- | --- | --- |
| 60 | 0.1416 | 0.1358 |
| 100 | 0.1696 | 0.1643 |
| 160 | 0.1911 | 0.1864 |

It runs 2.5 to 4.3% fast. The tunnel walls probably explain part of that; this was not tested separately. At 30 nothing sheds, as expected.

### Vehicles and Flapping tabs

| Check | Here | Expected |
| --- | --- | --- |
| Small up and down beat, swing in lift | 0.217 | 0.232, Theodorsen's thin-wing theory |

The vehicles have their own three-dimensional solver (`air3.js`, `pressure3.js`).

| Check | Here | Expected |
| --- | --- | --- |
| Fading vortices, an exact answer, error on 2 grids | 1.04e-3, then 2.17e-4 (order 2.26) | order 2 |
| Air made or lost | 1e-6 or less | 0 |
| Ball at Reynolds 100, drag coefficient | 1.138 | about 1.08 to 1.10 |
| Cube, 8, 9, 10, 11, 12 and 13 boxes across | 1.00, 1.14, 0.98, 1.09, 1.01, 1.10 | about 1.05, measured |
| Smooth egg twice as long as wide, 8, 9 and 10 boxes | 0.26, 0.10, 0.35 | about 0.13 [UNVERIFIED] |

| Vehicle, drag coefficient on frontal area | Normal | High resolution |
| --- | --- | --- |
| Car | 0.47 | 0.37 |
| Lorry, without and with fairing | 0.81, 0.79 | 0.84, 0.79 |
| Race car, rear wing at 12 degrees | 0.92 | 0.79 |

| Gap between the vans, metres | 0.5 | 1.5 | 2.5 | 4 | 6 | 8 |
| --- | --- | --- | --- | --- | --- | --- |
| Rear van's drag as a share of the front van's, long average | 34% | 49% | 56% | 89% | 78% | 81% |

Two rules for the skin. Air sticks to the square bodies (cube, lorry, vans). It slides along the rounded ones (car, race car) against a friction of 0.004, because sticking to boxes this large gives the car 0.66. An earlier version slid along square bodies too and held the air only at their edges. Its cube gave anything from 0.29 to 1.03 depending on how the faces met the grid, so it was thrown out.

Limits: the egg shows that smooth shapes still depend on the grid. The car's drag is too high and still falling with smaller boxes. The roof fairing saves 3 to 6% here against 12 to 30% reported for real lorries. The race car's wings push far less than real ones. The bump at 4 m between the vans may be the coarse grid; it was not checked on a finer one. The vehicle shapes themselves are not compared with experiment. In very thick, slow air the time step shortens to stay sound, so the motion slows.

### How the air is drawn in the vehicles and aeroplane tabs

Both tabs are three-dimensional, and the air is drawn through the whole space, not on one sheet.

- **Arrows** (`ribbons.js`): 6,500 bits of air for the vehicles and 9,000 for the aeroplane, moved by the graphics card, fewer on small screens. Each arrow is bent along the last stretch of its real path. For the vehicles the wind is read from the solved boxes (`box-air.js`). For the aeroplane every vortex and body source is added up afresh at each arrow (`vortex-air.js`), with no grid in between.
- **Clouds** (`haze.js`): pressure, spin and friction, added up along each line of sight through the solved air. Spin is worked out in all three directions, and the part about the line of sight is shown.
- **Wisps**: the clouds are thinned and thickened by a grain that the solved wind carries along, so they visibly blow. The grain is drawn, like smoke in a tunnel; the colour is the measured value and is never changed by it. The friction picture is averaged over neighbouring boxes to hide grid ripples; the solver and the equation strip use the raw numbers.
- **Pace** (vehicles): road, wheels, arrows and wisps move at a quarter of the real speed, set by the Speed slider. The eddies change as fast as the computer can solve them (16 to 19 pictures a second on the machine used here). For the car at 100 km/h the wind on screen therefore runs about six times faster than the eddies change, so the wake looks steadier than a real one.
- Three boxes, one inside the other, hold the arrows, packed closer near the body. Crowding is a choice of drawing, not denser air. Beyond the solved block the wind at its edge is used.

| Check (`ui.cjs air`, `spin.cjs`) | Result |
| --- | --- |
| Arrow moved by the graphics card against the same step in ordinary numbers, vehicles | 0.02% of the wind on average, 0.2% at worst |
| The same, aeroplane | below 0.001% on average |
| Spread of the widest arrows after a long run | 0.87 to 1.10 of even |
| Speed on screen at 20, 100 and 200 km/h (`ui.cjs pace`) | 1.4, 6.9 and 13.9 m/s, a quarter of the real speed |
| Wisps in the car's wake when the open wind blows 0.16 m | move back 0.12 m; with no wind they do not change |
| Spin of a flow with known slopes, on uneven boxes | off by 2e-6 |

## The width of the flat flows

The wing, cylinder, flapping and basic-flow tabs are solved in two dimensions, for a body that goes on for ever to both sides. The 3D switch (off at first, because the flat slice shows the vortices most clearly) shows a length cut out of that: every slice across the width reads the same solved picture, so no air goes round the ends and nothing changes along the width. Real wakes break up along the width too; that is not worked out. With the switch off, the same solution is drawn as one flat slice.

- `span-air.js` draws the solver's triangles into a 2048 by 1024 picture (half that on phones) that arrows and clouds read.
- Spin only ever turns about the width here, so the clouds show all of it, with the same colour from every side. On the vehicles only the part about the line of sight is shown.

| Check (`ui.cjs span`, `span-flows`, `span-use`) | Result |
| --- | --- |
| Arrows against the solver's own triangles, eight flows, about 5,300 to 6,500 arrows each | off by 0.02 to 0.09% of the wind on average, 99 in 100 within 0.3% |
| Worst single arrow, right at the skin of the wing, where the picture is coarser than the triangles | off by up to 65% of the wind for one short step |
| Sideways drift | none |
| Arrows leaving or arriving | at most 10% visible when they do |
| Blue share of the cylinder's wake from one side and the other | 0.73 and 0.73 |
| Frame time, four layers | median 16.7 ms, 95% under 17.5 ms |

### How the colours are smoothed

This touches the picture only, never the solver, the forces or the equation's numbers. On the vehicles colour is blended between boxes in all three directions and fades out at the borders of the solved air. In the flat scenes colour is blended across each triangle, and the viscosity layer is first averaged twice with its neighbours: `terms.cjs exact` shows speckle falling to 22% while a broad shape changes by 2.6%.

### The equation strip

`terms.js` works out change, carried, pressure and friction separately at one fixed spot in each scene, named under the numbers. On the basic flows they balance to 7e-9. In the solved flows the two sides differ by under 2% at a typical point; `terms.cjs points` lists the worst tenth. Near a wing, where every term is tiny, the solver's own smoothing can show; the strip then says so.

### Aeroplane tab

| Check | Here | Expected |
| --- | --- | --- |
| Swept wing from a textbook (Bertin), lift per radian | 3.444 | 3.443 |
| Straight wing, 6 times as long as wide | 4.270 | 4.529 (Helmbold's approximate formula) |
| Endless wing | 6.230 | 6.283 (2 pi) |

Forces cover the wing, tail and fin. No friction, stall, propeller or lift from the body, and the wake is drawn straight. The body pushes the drawn arrows aside by a simple rule that does not touch the forces.

## Proofs

`proofs/Flows.lean` states the two-dimensional incompressible Navier-Stokes equations with Mathlib's derivatives, because Mathlib has no fluid mechanics of its own. It proves that each basic flow solves them, that shear and channel air sticks to the walls, that the channel formula fails without its pressure, and the formula for a straight piece of vortex used by the aeroplane.

`sh proofs/check.sh` compiles it and lists what each theorem rests on: only `propext`, `Classical.choice` and `Quot.sound`. The separate kernel replay (`leanchecker`) crashes on this version of macOS and has not been run.

The proofs cover the formulas. The JavaScript that types them in, the mesh solver and the lattice solver are tested, not proved.

## Tests

`PW` must point to a `playwright-core` folder, and Google Chrome must be installed. Two `ui.cjs` parts can run side by side; run `motion`, `air`, `pace` and `span-use` alone, because they measure time.

Arrows come in at the edge of the view, ride the air and leave at an edge; `ui.cjs steady` fails if one appears or vanishes in view. More of them are let in on the stream that meets the wing, so arrow crowding shows nothing about the air. Zooming out thins them. Slow arrows are stretched to about 10 pixels so they can be read; they shrink away only where the air is almost still.

    node tests/mesh.cjs
    node tests/engine.cjs
    node tests/exact.cjs
    node tests/plane.cjs
    node tests/spin.cjs
    node tests/round.cjs 100            # Reynolds number, then an optional spin
    node tests/bodies.cjs heave         # also: flap
    node tests/air3.cjs exact           # also: ball, block 9, egg 9 (boxes across)
    node tests/road3.cjs car            # also: lorry 1, racer 24, convoy 4; then detail, then viscosity
    node tests/sweep.cjs car 0 20 4 1   # setting, km/h, power of ten times air's viscosity, detail
    node tests/terms.cjs exact          # also: points wing, cylinder, flapping, car
    node tests/benchmark.cjs cylinder
    node tests/benchmark.cjs force
    node tests/compare.cjs
    node tests/motion.cjs turn          # also: start, flap
    PW=... node tests/ui.cjs motion     # also: steady, steady-flows, full, layout, road, tabs, plane, use, small, blocked, equation, air, pace, span, span-flows, span-use

## Credits

Inspired by the Explore mode of Digital Dynamics Studio. No code, text or artwork from it is used. Motion 15.0.3 (MIT, licence alongside).
