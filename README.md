# Smoke Tunnel

A live wind tunnel in the browser. Four tabs share one layout:

| Tab | Scenes | How the air is found |
| --- | --- | --- |
| Aircraft | Wing with a slotted flap, flapping wing, whole aeroplane | Flow equations on a moving mesh; vortex lattice for the aeroplane |
| Road vehicles | Car, lorry, race car, two vans in a slipstream | A three-dimensional flow solver on boxes |
| Gases | Diamond wing, round nose, nozzle, shock tube, sound | Compressible flow solver; exact formulas for the last two |
| Fluids | Cylinder, water waves, rising heat, mixing layers, basic flows | Flow solvers; exact formulas for waves and basic flows |

Open `index.html`. It needs no install, build step or internet, only a browser with WebGL 2.

## What you can do

- Choose a real vehicle by maker, year and type: 552 aeroplanes, 6,004 cars from 317 makers, 321 lorries, buses, pickups and vans, 311 race cars. If a model is missing, start from a similar one and change its sizes.
- Slow the motion down, pause it, or go one step at a time.
- Show arrows, smoke, pressure, spin and friction, flat or in 3D.
- Set the weather, measure at a point, and see the live terms of the Navier-Stokes equation.
- Download pictures as SVG or PNG and numbers as CSV, use the calculators, or print a class worksheet.
- Hide any part of the screen, or all of it.

Read [docs/checks.md](docs/checks.md) before trusting a number. In short: the exact flows and gas laws match theory closely, the wing and cylinder come within a few percent of published benchmarks, and the solved drag of road vehicles is too high and **does not rank real models**.

## Where the models come from

`catalogue/` holds the scripts that made the lists. They are not needed to run the page.

| Step | Script | Source |
| --- | --- | --- |
| Sizes, weights, years | `planes.py`, `roads.py`, `tables.py`, `wikitext.py`, `finish.py` | Wikipedia (CC BY-SA 4.0) and Wikidata (CC0) |
| Which car a photo shows | `photos.py` | Titles and categories on Wikimedia Commons |
| The car's edge as a smooth curve | `curves.py` | Cut-out by Apple's Vision library, then traced by VectorCraft from the ArtCraft suite |
| Outline, wheels, windows, paint | `outline.py`, `outlines.py` | Measured on that curve, then fitted to the published length and height |
| Famous cars with no usable side photo | `drawn.py` | Drawn by hand, and labelled so on the page |
| Packing and lending outlines | `book.py` | Writes `index_files/outlines-cars.js` and the credits |

`photo-notes.json` lists photos I looked at and refused, such as a wrong generation or an open door. No photo is in this repository; every one used is credited with its author and licence in [catalogue/PHOTOS.md](catalogue/PHOTOS.md). The catalogue covers what open data describes with enough figures, not every car ever made.

## Files

| In `index_files/` | Job |
| --- | --- |
| `wing.js`, `mesher.js`, `linear.js`, `flow.js` | The wing's outline, its mesh, sparse matrices, and the two-dimensional flow equations |
| `bodies.js`, `movers.js` | The flapping wing and its moving mesh |
| `hull.js`, `plane-solid.js` | Keeps arrows outside the body; where aeroplanes are solid and how their engines push the air |
| `air3.js`, `pressure3.js`, `road3.js`, `road-engine.js` | The three-dimensional solver, and a vehicle placed in it |
| `gas.js`, `gas-laws.js`, `gas-shapes.js`, `more-gas.js` | Compressible flow, the laws it is tested against, and the shapes |
| `fluid.js`, `more-fluid.js`, `exact.js`, `more-exact.js` | Warm and layered fluid; flows with a formula |
| `lattice.js`, `plane.js`, `plane-design.js`, `plane-shape.js` | The aeroplane's surfaces, its solver, and real aeroplanes from published figures |
| `shape3.js`, `road-styles.js`, `road-design.js`, `road-traced.js`, `road-faces.js`, `net3.js` | Vehicles as solids: general bodies, real sizes, photo outlines, makers' features, and the skin |
| `models-planes.js`, `models-roads.js`, `outlines-cars.js`, `garage.js` | The catalogues, and the panel for choosing |
| `engine.js`, `terms.js`, `weather.js` | The background worker, the equation taken apart, the weather |
| `ribbons.js`, `tracers.js`, `haze.js`, `box-air.js`, `vortex-air.js`, `soft-air.js` | Arrows, smoke and coloured air |
| `view.js`, `plane-view.js`, `road-view.js`, `road-paint.js`, `road-models-paint.js`, `span-*.js` | Drawing |
| `scenes*.js`, `controls.js`, `chart.js`, `equation.js`, `pace.js`, `hide.js`, `tools*.js`, `*-app.js` | Words, sliders, chart, slow motion, tools, and the tabs |

## Proofs

Mathlib has no fluid mechanics of its own, so the equations are stated here with its derivatives.

- `proofs/Flows.lean`: each basic flow solves the incompressible Navier-Stokes equations, and the formula for a straight piece of vortex.
- `proofs/Gases.lean`: the shock formulas conserve mass, momentum and energy; a shock slows the gas to below the speed of sound; the fan in the shock tube solves the gas equations; a nozzle is narrowest at Mach 1; travelling sound and water waves solve their equations; and the formula for the heating at which a layer between smooth plates turns over, (s + π²)³/s, is never below 27π⁴/4 (that the formula describes the layer is textbook theory, not proved here).

`sh proofs/check.sh` compiles both and lists what each theorem rests on: only `propext`, `Classical.choice` and `Quot.sound`. The separate kernel replay (`leanchecker`) crashes on this version of macOS and has not been run. The proofs cover the formulas. The JavaScript that types them in, and all the solvers, are tested and not proved.

## Tests

    node tests/mesh.cjs                 # also: engine, exact, plane, spin, compare, gas-laws, weather, weather-road, plane-solid, models
    node tests/round.cjs 100            # Reynolds number, then an optional spin
    node tests/bodies.cjs heave         # also: flap
    node tests/air3.cjs exact           # also: ball, block 9, egg 9 (boxes across)
    node tests/road3.cjs car            # also: lorry 1, racer 24, convoy 4; then detail, then viscosity
    node tests/sweep.cjs car 0 20 4 1   # setting, km/h, power of ten times air's viscosity, detail
    node tests/terms.cjs exact          # also: points wing, cylinder, flapping, car
    node tests/gas.cjs tube             # also: wedge, nozzle, nose 2 3
    node tests/fluid.cjs grow           # also: kept, heat
    node tests/more.cjs formulas        # also: mixing, speed
    node tests/benchmark.cjs cylinder   # also: force
    node tests/motion.cjs turn          # also: start, flap
    node tests/models-road.cjs shape cars 1/8   # every real vehicle keeps its published size; also: trucks, racers
    node tests/models-road.cjs outline          # the solids follow the photo outlines
    PW=... node tests/ui.cjs layout     # the page in a real browser

`PW` must point to a `playwright-core` folder, and Google Chrome must be installed. The parts of `ui.cjs` are: motion, steady, steady-flows, full, layout, layout-small, small, hide, road, tabs, plane, use, garage, garage-road, garage-small, blocked, equation, air, pace, slow, slow-3d, span, span-flows, span-use, tools, tools-save, tools-days, tools-all, tools-more, gases, waves, fluids. Two can run side by side, except motion, air, pace, slow, slow-3d and span-use, which measure time and must run alone.

## Credits

Inspired by the Explore mode of Digital Dynamics Studio. No code, text or artwork from it is used. Motion 15.0.3 (MIT, licence alongside). Vehicle figures from Wikipedia contributors (CC BY-SA 4.0) and Wikidata (CC0); photographers in [catalogue/PHOTOS.md](catalogue/PHOTOS.md).
