# Smoke Tunnel

A wind tunnel that runs in the browser. Pitch a wing, lower its flap, spin a cylinder or space two cylinders apart, and the air and the forces respond live.

Open `index.html`. It needs no install, build step or internet, only a browser with WebGL 2 and floating point render targets. `index.html#cylinder` and `#tandem` open the other models.

## How it works

| File in `index_files/` | Job |
| --- | --- |
| `geometry.js` | Turns angles and spacings into outlines (NACA 4412 with a plain flap, round cylinders) |
| `shaders.js` | The solver itself: D2Q9 lattice Boltzmann, two relaxation times, curved moving walls, momentum-exchange forces |
| `solver.js` | Runs the shaders and reads forces and velocities back without stalling |
| `experiments.js` | The three models, their controls and lesson text. Add a model here |
| `tracers.js`, `recorder.js` | Arrows, smoke and tufts; the force chart, averages and swirl rhythm |
| `panel.js`, `app.js` | Controls; the main loop |

## Accuracy

Schafer and Turek cylinder benchmark 2D-2 (`turek` test), against its published intervals:

| Quantity | Here | Published |
| --- | --- | --- |
| Strouhal number | 0.301 | 0.295 to 0.305 |
| Peak lift coefficient | 0.989 | 0.99 to 1.01 |
| Peak drag coefficient | 3.267 | 3.22 to 3.24 |

Two cylinders 2 diameters apart, Re 200: drag 1.17 front and -0.21 rear. Three studies tabulated in arXiv 1901.08766 give 1.03 to 1.13 and -0.17 to -0.21.

Limits: two dimensional; Reynolds number at most 1000; tunnel walls add blockage; compressibility error grows with local speed; the wing uses a Smagorinsky subgrid term (constant 0.1); a small puff at the start triggers the wake; floor, ceiling and ends absorb sound; the last 48 columns, where the wake is calmed, are hidden. The wing has not been compared with experiment.

## Tests

`PW` must point to a `playwright-core` folder, and Google Chrome must be installed. Run the graphics tests one at a time, because they share the graphics card.

    node tests/unit.cjs
    PW=... node tests/ui.cjs /tmp
    PW=... node tests/run.cjs turek
    PW=... node tests/run.cjs claims wing 1

## Credits

Inspired by the Explore mode of Digital Dynamics Studio. No code, text or artwork from it is used. Motion 15.0.3 (MIT, licence alongside). B612 and Saira Condensed come from Google Fonts under the SIL Open Font License.
