# Smoke Tunnel

A wing with a slotted flap in a wind tunnel, solved live in the browser. Tilt the wing or lower the flap, and the air, lift and drag respond.

Open `index.html`. It needs no install, build step or internet, only a browser with WebGL 2.

## How it works

| File in `index_files/` | Job |
| --- | --- |
| `wing.js` | The outline: NACA 4412, chord 5, cut into a main wing and a flap with a slot |
| `mesher.js` | Fits triangles around the outline (Delaunay), finest at the nose and in the slot |
| `linear.js` | Sparse matrix factoring and solving |
| `flow.js` | The flow equations: linear finite elements, second-order time steps, pressure projection, moving mesh, mixing-length turbulence, log-law friction for a rough wall, forces |
| `engine.js` | Runs the solver in a background worker, turns the wing gradually and changes mesh as the flap moves |
| `locate.js`, `tracers.js` | Finds the triangle under a point; drifting arrows, streaklines, velocity arrows |
| `view.js`, `chart.js` | Colours, mesh lines, wing; the force chart |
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

## Tests

`PW` must point to a `playwright-core` folder, and Google Chrome must be installed. Run the `ui.cjs` parts one at a time, because they share the graphics card.

Arrows come in at the edge of the view, ride the air and leave at an edge; `ui.cjs steady` fails if one appears or vanishes in view. More of them are let in on the stream that meets the wing, so arrow crowding shows nothing about the air. Zooming out thins them.

    node tests/mesh.cjs
    node tests/engine.cjs
    node tests/benchmark.cjs cylinder
    node tests/benchmark.cjs force
    node tests/compare.cjs
    node tests/motion.cjs turn          # also: start, flap
    PW=... node tests/ui.cjs motion     # also: steady, use, small, blocked

## Credits

Inspired by the Explore mode of Digital Dynamics Studio. No code, text or artwork from it is used. Motion 15.0.3 (MIT, licence alongside).
