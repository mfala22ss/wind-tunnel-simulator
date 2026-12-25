# Smoke Tunnel

A wing with a slotted flap in a wind tunnel, solved live in the browser. Tilt the wing or lower the flap, and the air, lift and drag respond.

Open `index.html`. It needs no install, build step or internet, only a browser with WebGL 2.

## How it works

| File in `index_files/` | Job |
| --- | --- |
| `wing.js` | The outline: NACA 4412, chord 5, cut into a main wing and a flap with a slot |
| `mesher.js` | Fits triangles around the outline (Delaunay), finest at the nose and in the slot |
| `linear.js` | Sparse matrix factoring and solving |
| `flow.js` | The flow equations: linear finite elements, second-order time steps, pressure projection, moving mesh, mixing-length turbulence, log-law wall friction, forces |
| `engine.js` | Runs the solver in a background worker, turns the wing gradually and changes mesh as the flap moves |
| `locate.js`, `tracers.js` | Finds the triangle under a point; drifting arrows, streaklines, velocity arrows |
| `view.js`, `chart.js` | Colours, mesh lines, wing; the force chart |
| `controls.js`, `app.js` | Controls and lessons; even playback at 30 steps a second |

## Accuracy

Cylinder benchmark 2D-2 of Schafer and Turek, not used for tuning:

| Quantity | Here | Published |
| --- | --- | --- |
| Strouhal number | 0.303 | 0.295 to 0.305 |
| Peak lift coefficient | 0.978 | 0.99 to 1.01 |
| Peak drag coefficient | 3.206 | 3.22 to 3.24 |

`tests/reference.json` holds lift and drag read from the chart of the simulator that inspired this one. `compare.cjs` checks six settings against it. With the air attached, lift reads 11 to 12% higher (0.12 higher in absolute terms at 0 degrees) and drag 2 to 20% higher. The turbulence setting was chosen with those cases in view, so this is a comparison, not independent proof. The lift tolerance is 15% or 0.15; it was first 10%, which the three attached cases miss.

Limits: two dimensional; turbulence and wall friction are modelled; node speed is capped at 10 times the wind for safety, which acts during hard turns and deep stall; the single step in which the mesh changes repeats the previous force. Not compared with experiment.

## Tests

`PW` must point to a `playwright-core` folder, and Google Chrome must be installed. Run the `ui.cjs` parts one at a time, because they share the graphics card.

    node tests/mesh.cjs
    node tests/engine.cjs
    node tests/benchmark.cjs cylinder
    node tests/benchmark.cjs force
    node tests/compare.cjs
    PW=... node tests/ui.cjs motion     # also: use, small, blocked

## Credits

Inspired by the Explore mode of Digital Dynamics Studio. No code, text or artwork from it is used. Motion 15.0.3 (MIT, licence alongside). B612 comes from Google Fonts under the SIL Open Font License.
