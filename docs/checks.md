# Checks and limits

What each solver was tested against, how close it came, and what it cannot do. The README lists the commands.

## The two-dimensional solver

Cylinder benchmark 2D-2 of Schafer and Turek, not used for tuning:

| Quantity | Here | Published |
| --- | --- | --- |
| Strouhal number | 0.303 | 0.295 to 0.305 |
| Peak lift coefficient | 0.978 | 0.99 to 1.01 |
| Peak drag coefficient | 3.206 | 3.22 to 3.24 |

The force on a wing is measured in two independent ways, from the momentum of the air and from pressure and friction on the skin. `benchmark.cjs force` holds the flapping wing still at 0, 6 and 12 degrees: lift agrees to 0.010 and drag to 0.005.

An earlier version had a wing with a slotted flap, whose shape and numbers were fitted to another simulator. It was removed, and the settings chosen with it were replaced by published ones:

| Setting for the flapping wing | Value | Where it comes from |
| --- | --- | --- |
| Eddies smaller than a triangle, in sheared air near the wing | 0.10 of its size | Deardorff's value for sheared flow, rounded, as quoted in [arXiv 2202.05502](https://arxiv.org/pdf/2202.05502) |
| The same, in open air | 0.17 of its size | Lilly's theory for even turbulence, as described by [Germano and others](http://web.stanford.edu/group/ctr/Summer/SP90/06_GERMANO.pdf) |
| Mixing in the layer on the skin | 0.09 of its thickness | Escudier, as quoted by the [TMAP8 manual](https://tmap8.inl.gov/modules/navier_stokes/rans_theory.html); the original was not read |
| Grip of the skin | the plain law of the wall | it used to be multiplied by 4, which gave about three times too much friction |
| Reynolds number | 1,000,000 | chosen, inside the range of the plate formula below |

`benchmark.cjs plate` checks the friction: 0.0079 on the still wing, against 0.0089 for a flat plate from [0.455 / (log10 Re)^2.58](https://www.sciencedirect.com/topics/engineering/skin-friction-drag). That is 12% low. The plate formula is for a layer that is turbulent from the front edge, and a wing is not a plate, so closer agreement would be luck.

Limits: two dimensional; turbulence and wall friction are modelled on the flapping wing; air speed is capped at 10 times the wind for safety. Stall is not compared with experiment.

## Cylinder tab

Vortex rhythm (Strouhal number) against Williamson's published formula, not tuned:

| Reynolds number | Here | Published |
| --- | --- | --- |
| 60 | 0.1416 | 0.1358 |
| 100 | 0.1696 | 0.1643 |
| 160 | 0.1911 | 0.1864 |

It runs 2.5 to 4.3% fast. The tunnel walls probably explain part of that; this was not tested separately. At 30 nothing sheds, as expected.

## Vehicles and Flapping tabs

| Check | Here | Expected |
| --- | --- | --- |
| Small up and down beat, swing in lift | 0.222 | 0.232, Theodorsen's thin-wing theory |

The vehicles have their own three-dimensional solver (`air3.js`, `pressure3.js`).

| Check | Here | Expected |
| --- | --- | --- |
| Fading vortices, an exact answer, error on 2 grids | 1.04e-3, then 2.17e-4 (order 2.26) | order 2 |
| Air made or lost | 1e-6 or less | 0 |
| Ball at Reynolds 100, drag coefficient | 1.138 | about 1.08 to 1.10 |
| Cube, 8, 9, 10, 11, 12 and 13 boxes across | 1.00, 1.14, 0.98, 1.09, 1.01, 1.10 | about 1.05, measured |
| Smooth egg twice as long as wide, 8, 9 and 10 boxes | 0.26, 0.10, 0.35 | about 0.13 [UNVERIFIED] |

| Vehicle, drag coefficient on frontal area | Normal | Finer mesh |
| --- | --- | --- |
| Car | 0.47 | 0.37 |
| Lorry, without and with fairing | 0.81, 0.79 | 0.84, 0.79 |
| Race car, rear wing at 12 degrees | 0.92 | 0.79 |

| Gap between the vans, metres | 0.5 | 1.5 | 2.5 | 4 | 6 | 8 |
| --- | --- | --- | --- | --- | --- | --- |
| Rear van's drag as a share of the front van's, long average | 34% | 49% | 56% | 89% | 78% | 81% |

Two rules for the skin. Air sticks to the square bodies (cube, lorry, vans). It slides along the rounded ones (car, race car) against a friction of 0.004, because sticking to boxes this large gives the car 0.66. An earlier version slid along square bodies too and held the air only at their edges. Its cube gave anything from 0.29 to 1.03 depending on how the faces met the grid, so it was thrown out.

Limits: the egg shows that smooth shapes still depend on the grid. The car's drag is too high and still falling with smaller boxes. The roof fairing saves 3 to 6% here against 12 to 30% reported for real lorries. The race car's wings push far less than real ones. The bump at 4 m between the vans may be the coarse grid; it was not checked on a finer one. The vehicle shapes themselves are not compared with experiment. In very thick, slow air the time step shortens to stay sound, so the motion slows.

## How the air is drawn in the vehicles and aeroplane tabs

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

The cylinder, flapping and basic-flow scenes are solved in two dimensions, for a body that goes on for ever to both sides. The 3D switch (off at first, because the flat slice shows the vortices most clearly) shows a length cut out of that: every slice across the width reads the same solved picture, so no air goes round the ends and nothing changes along the width. Real wakes break up along the width too; that is not worked out. With the switch off, the same solution is drawn as one flat slice.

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

## How the colours are smoothed

This touches the picture only, never the solver, the forces or the equation's numbers. On the vehicles colour is blended between boxes in all three directions and fades out at the borders of the solved air. In the flat scenes colour is blended across each triangle, and the viscosity layer is first averaged twice with its neighbours: `terms.cjs exact` shows speckle falling to 22% while a broad shape changes by 2.6%.

## The equation strip

`terms.js` works out change, carried, pressure and friction separately at one fixed spot in each scene, named under the numbers. On the basic flows they balance to 7e-9. In the solved flows the two sides differ by under 2% at a typical point; `terms.cjs points` lists the worst tenth. Near a wing, where every term is tiny, the solver's own smoothing can show; the strip then says so.

## Gases and Fluids tabs

| Check | Here | Expected |
| --- | --- | --- |
| Normal shock at Mach 2: pressure, density, Mach number after it | 4.500, 2.667, 0.5774 | the same, NACA Report 1135 |
| Shock from a 10 degree wedge at Mach 2 | 39.31 degrees | 39.31, NACA Report 1135 |
| Diamond wing in the solver at Mach 2, drag coefficient | 0.071 | 0.073, shock and fan theory |
| Round nose, pressure at its tip | 5.70 (5.64 on the finer mesh) | 5.64 |
| Gap between the nose and its shock | within about 10% of a published fit | Billig |
| Warm layer starts to turn over between | Rayleigh 640 and 680 | 657.5, smooth plates |
| How fast it grows at 1,500 | 0.03016 | 0.03027 |
| Swirls between two sliding layers, growth | 0.421 | 0.431 |
| Water wave speed | 3.01463 | 3.01463 |
| Density of standard air at 5,000 m | 0.7361 | 0.7364 |

Known errors: at Mach 3 the pressure on the back half of the diamond is up to 7% off, the front within 1%. The gases are solved without friction, so no boundary layer forms. The sources are linked in the scenes' own notes.

## Real aeroplanes and vehicles

The catalogues hold published figures. What the page works out from them is a separate matter:

- **Cars, solved drag.** On 20 cars with a published drag coefficient the solver came out 1.36 times too high on average and did not put them in the right order (rank correlation about -0.31). It shows how size, speed and body type change the flow. It must not be used to say which real model is better.
- **Car outlines.** 629 cars have an outline measured in a photo of that car, 358 of them taken slightly from the front or back. The solid follows the outline to about 0.3% of the car's height for the middle car and under 2% for the worst. 43 famous cars without a usable side view were drawn by hand. 5,306 borrow the outline of the most similar car, so one outline serves about 8 cars; 26 use a general shape. The page says which of these applies to each car.
- **How good each kind is.** Average difference in outline height against the best side photo of the same car: 3.1% of the height for another straight photo, 3.4% for a slightly turned one, 4.4% for the most similar other car (medians of 29, 45 and 349 pairs), and 4.5% for drawing by hand (7 cars). Averages hide bad cases: before body families were kept apart, a Defender was lent the outline of a small van.
- **Paint.** Measured in the photo for cars with one. For the others it is a usual colour of its years, picked by this project.
- **Not measured:** width along the car, lamps, grilles and wheels. They are drawn from general knowledge of the maker and the years. Open cars are shown with a roof.
- **Sizes.** 509 cars had no published width or height; these were estimated from similar cars and are marked. Tried on 400 cars whose size is known, widths were typically 1.3% off (9 in 10 within 5.9%) and heights 2.3% (within 10.2%).
- **Aeroplanes.** Lift slopes came out 1.04 to 1.19 times Helmbold's approximate formula.

## Weather

Temperature, height, humidity and gusts set the density, viscosity and speed of sound of the air, and those feed the flow. On the road and on the aeroplane a gust is treated as a steady wind of that moment's strength: the pattern stays and the push follows the square of the wind. Up and down gusts are not worked out. `tests/weather-road.cjs` checks both rules on the car. On the flapping wing and the cylinder the whole tunnel speeds up and slows down. The cylinder follows that correctly: in a surge of 0.1 its drag rises by 0.28 to 0.30 at once, against 0.314 from the exact law.

The weather panel averages a flow that beats over whole beats only. While gusts blow, the flat tabs show the lowest and highest value instead of an average. Rain is not worked out: the page only points to NASA's tests of lift lost on a wet wing.

## Aeroplane tab

| Check | Here | Expected |
| --- | --- | --- |
| Swept wing from a textbook (Bertin), lift per radian | 3.444 | 3.443 |
| Straight wing, 6 times as long as wide | 4.270 | 4.529 (Helmbold's approximate formula) |
| Endless wing | 6.230 | 6.283 (2 pi) |

Forces cover the wing, tail and fin. No friction, stall or lift from the body, and the engines' stream does not change them, and the wake is drawn straight. The body pushes the drawn arrows aside by a simple rule that does not touch the forces.

Engines follow Froude's actuator disc law. `tests/plane-solid.cjs` checks on one aeroplane in nine that the air thrown back carries exactly the thrust asked for, and that the stream neither makes nor loses air. Thrust is set as a multiple of the drag, and that drag includes a typical allowance for skin and body (3% of the wing area for propellers, 2% for jets) that is not solved. Swirl is left out.

Arrows are kept outside every vehicle and aeroplane by a map of the distance to its skin. Before that, 260 of the 873 arrows near the car were inside it. Now `ui.cjs solid` looks at each vehicle 15 times and allows 1 in 2,000 more than 3 cm under the true skin, and `solid-planes` allows 1% on aeroplanes.
