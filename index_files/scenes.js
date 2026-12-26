/* What each tab holds: its sliders, layers, shapes, lessons and words. The solvers never read this file. */
(function () {
  const N = 'All solved flows here follow the incompressible Navier-Stokes equations: air is neither made nor lost, and it speeds up only when pressure or friction pushes it.';
  const AIR = [
    ['mesh', 'Mesh', 'The triangles the flow is held on, one slice.'], ['velocity', 'Velocity', 'Arrows at fixed points. Longer means faster.'],
    ['pressure', 'Pressure', 'Red air pushes, blue air pulls.'], ['vorticity', 'Vorticity', 'How fast the air spins, and which way.'], ['viscosity', 'Viscosity', 'Friction inside the air. Green is dragged along, purple is held back.'],
    ['arrows', 'Particles', 'Small arrows carried along by the air.'], ['smoke', 'Streaklines', 'Smoke released in a row at the left.'], ['equation', 'Equation', 'The Navier-Stokes equation, worked out live at one spot.'],
  ];
  const RIVALS = { pressure: ['vorticity', 'viscosity'], vorticity: ['pressure', 'viscosity'], viscosity: ['pressure', 'vorticity'], arrows: ['smoke'], smoke: ['arrows'] }, ON = { vorticity: true, arrows: true, equation: true };
  const COLOURS = '<h3>What the colours mean</h3><p>Vorticity is how fast the air is spinning. Red spins anticlockwise and blue clockwise. Pressure is measured against the still tunnel: red pushes, blue pulls.</p>' + '<h3>What the 3D view shows</h3><p>These flows are worked out in two dimensions, as if the body went on for ever to both sides. The 3D view shows a length cut out of it, so every slice across the width is the same and no air goes round the ends. Real wakes also break up along the width; that is not worked out here. Colour hangs in the air and is the worked-out value; faint values are left clear. Red spin is anticlockwise as seen from the side you start on. The wisps are drawn, not measured: like smoke, they show which way and how fast the air blows. 3D starts off, because one flat slice shows the vortices most clearly.</p>' + Tunnel.MATHS;
  const wall = (low, high) => [[-60, low], [90, low], [90, high], [-60, high]], { HALF, CENTRE, LEFT, RIGHT, LOW, HIGH } = Tunnel.EXACT;
  const round = (turned) => Array.from({ length: 120 }, (_, i) => [0.5 * Math.cos((i * Math.PI) / 60 + turned), 0.5 * Math.sin((i * Math.PI) / 60 + turned)]);

  const wing = {
    tab: 'wing', title: 'Wing with a slotted flap', fine: true, lines: ['Lift', 'Drag'], layers: AIR, rivals: RIVALS, on: ON, vorticity: 1, pressure: 1, friction: 0.25, spot: [-1.9, 0.85], where: 'above the front of the wing', smokeAt: -0.33,
    dials: [{ key: 'angle', label: 'Angle of Attack', min: -46, max: 46, step: 1, value: 0 }, { key: 'flap', label: 'Flap Angle', min: 0, max: 40, step: 5, value: 0, ticked: true }],
    shapes: ({ angle, flap }) => Tunnel.wing(flap).map(({ points }) => points.map((q) => Tunnel.turn(q, angle))), nose: ({ angle }) => Tunnel.turn([-2.6, 0], angle),
    heading: 'How a wing holds itself up', intro: 'Air comes in from the left. The wing bends it downward, and the push back is lift. The part of the push that points along the wind is drag.',
    lessons: [
      [{ angle: 0, flap: 0 }, 'Cruise', 'Level wing, flap in. Thin layers, a clean wake, very little drag.'],
      [{ angle: 12, flap: 0 }, 'Climb', 'Tilt up to 12 degrees. Lift grows more than fourfold while the air still follows the wing.'],
      [{ angle: 0, flap: 20 }, 'Landing flap', 'Level wing, flap down 20. Watch air squeeze through the slot and lift jump as much as tilting did.'],
      [{ angle: 25, flap: 0 }, 'Stall', 'At 25 degrees the air lets go of the top. Vortices roll off and drag climbs steeply.'],
      [{ angle: -12, flap: 0 }, 'Upside down', 'Tilt the nose below the wind. This wing was shaped to work the other way up.'],
    ],
    more: COLOURS + `<h3>What the numbers mean</h3><p>The wing is 5 units long in wind of speed 1 and density 1, at a Reynolds number of 500,000. Lift and drag are forces per unit of span on the wing and flap together. Divide by 2.5 for the usual coefficients. Drag here counts air pressure only and leaves out the rubbing of air along the skin, which would add about 0.05 to 0.07.</p>
      <h3>Short arrows</h3><p>Arrow length follows the speed of the air. Behind the wing the air is slow, so arrows there are short. In the flat view they are never drawn shorter than about 10 pixels unless the air is almost still.</p>
      <h3>How far to trust it</h3><p>${N} This tab solves them step by step on about 6,000 mesh points while you watch, so its picture is an approximation. The method was checked on a standard cylinder test, where it lands within about 3% of published results. Turbulence and wall friction are modelled, not resolved, and real stall is three-dimensional. Use it to build intuition, not to design an aircraft.</p>`,
  };
  const cylinder = {
    tab: 'cylinder', title: 'Vortices behind a cylinder', fine: true, lines: ['Lift', 'Drag'], layers: AIR, rivals: RIVALS, on: ON, vorticity: 0.25, pressure: 1, friction: 0.4, spot: [1.1, 0.5], where: 'just behind the cylinder', smokeAt: 0, rhythm: true,
    dials: [{ key: 'reynolds', label: 'Reynolds Number', min: 20, max: 180, step: 5, value: 100 }, { key: 'spin', label: 'Spin', min: -2, max: 2, step: 0.25, value: 0 }],
    shapes: ({ turned }) => [round(turned || 0)], marks: ({ turned = 0 }) => [[0.42 * Math.cos(turned), 0.42 * Math.sin(turned)]], nose: () => [-0.62, 0],
    heading: 'Why wires sing in the wind', intro: 'Air cannot close up behind a round body. It rolls into vortices that peel off one side, then the other, in a steady rhythm. Each one tugs the cylinder sideways.',
    lessons: [
      [{ reynolds: 30, spin: 0 }, 'Slow and syrupy', 'At Reynolds number 30 friction wins. Two still pockets sit behind the cylinder and nothing sheds.'],
      [{ reynolds: 100, spin: 0 }, 'Vortex street', 'At 100 the wake starts to swing. Lift swings with it while drag beats twice as fast.'],
      [{ reynolds: 180, spin: 0 }, 'Faster still', 'At 180 the vortices are tighter and tug harder. Above this real wakes turn three-dimensional.'],
      [{ reynolds: 100, spin: -1.5 }, 'Curve ball', 'Spin it clockwise and air is dragged over the top. The wake bends down and the cylinder is pushed up.'],
    ],
    more: COLOURS + `<h3>What the numbers mean</h3><p>The Reynolds number compares the air's momentum with its friction. Spin is the speed of the cylinder's skin compared with the wind; positive is anticlockwise, and the dot near its edge turns with it. Lift and drag are the usual coefficients and include skin friction.</p>
      <h3>How far to trust it</h3><p>${N} Nothing here is tuned. With no spin, the shedding rhythm comes out 2 to 5% faster than Williamson's published formula, partly because the tunnel walls squeeze the air.</p>`,
  };
  const exact = (key, extra) => ({ tab: 'basic', key, fine: true, lines: ['Top speed', 'Peak spin'], layers: AIR, rivals: RIVALS, on: ON, vorticity: 1, pressure: 1, friction: 0.1, spot: [CENTRE + 1.2, 1.1], where: 'a little right of the middle', smokeAt: 0, shapes: () => [], ...extra, limits: { left: LEFT + 0.05, right: RIGHT - 0.05, bottom: LOW + 0.05, top: HIGH - 0.05, ...extra.limits }, room: extra.room || { left: LEFT + 0.7, right: RIGHT - 0.7, bottom: LOW + 0.6, top: HIGH - 0.6 } });
  const between = [wall(-60, -HALF), wall(HALF, 60)], m = (s) => `<math display="block">${s}</math>`, frac = (a, b) => `<mfrac><mrow>${a}</mrow><mrow>${b}</mrow></mfrac>`, i = (s) => `<mi>${s}</mi>`, o = (s) => `<mo>${s}</mo>`, n = (s) => `<mn>${s}</mn>`, r2 = '<msup><mi>r</mi><mn>2</mn></msup>', low = (a, b) => `<msub><mi>${a}</mi><mi>${b}</mi></msub>`;
  const flows = {
    shear: exact('shear', {
      name: 'Shear', title: 'Air dragged by a moving wall', dials: [{ key: 'value', label: 'Wall Speed', min: 0, max: 2, step: 0.1, value: 1 }], limits: { bottom: -HALF, top: HALF }, room: { left: LEFT + 0.7, right: RIGHT - 0.7, bottom: -HALF - 0.12, top: HALF + 0.12 }, extras: () => ({ walls: true }), full: true, vorticity: 0.25, shapes: () => between,
      formula: m(i('u') + o('=') + frac(i('U') + i('y'), i('h'))), theorem: 'shear_solves', symbols: 'U is the speed of the top wall, h the gap between the walls, y the height above the lower one.', text: 'The top wall moves and the bottom one stays still. Friction passes the motion down layer by layer, so speed grows evenly from one wall to the other. Each layer is dragged on from above exactly as hard as it is held back from below, so the viscosity term is zero.',
    }),
    channel: exact('channel', {
      name: 'Channel', title: 'Air pushed along a channel', dials: [{ key: 'value', label: 'Pressure Drop', min: 0, max: 0.2, step: 0.01, value: 0.11 }], limits: { bottom: -HALF, top: HALF }, room: { left: LEFT + 0.7, right: RIGHT - 0.7, bottom: -HALF - 0.12, top: HALF + 0.12 }, extras: () => ({ walls: true }), full: true, vorticity: 0.08, pressure: 1.4, friction: 0.35, shapes: () => between,
      formula: m(i('u') + o('=') + frac(i('G'), n(2) + i('ν')) + i('y') + o('(') + i('h') + o('−') + i('y') + o(')')) + m(i('p') + o('=') + o('−') + i('G') + i('x')), theorem: 'channel_solves', symbols: 'G is the pressure drop per unit length, ν the friction of the air (0.5 here), h the gap, y the height above the lower wall.', text: 'Pressure pushes evenly and both walls hold back, so the air is fastest in the middle and still at the walls. The shape is a parabola. In the equation, pressure and viscosity are equal and opposite.',
    }),
    stagnation: exact('stagnation', {
      name: 'Head-on', title: 'Air meeting a wall head-on', dials: [{ key: 'value', label: 'Strength', min: 0.05, max: 0.4, step: 0.05, value: 0.2 }], limits: { bottom: -HALF }, room: { left: CENTRE - 11, right: CENTRE + 11, bottom: -HALF - 0.12, top: 6.8 }, extras: () => ({ walls: true }), smokeDown: true, smokeFrom: CENTRE, full: true, on: { pressure: true, arrows: true, equation: true }, pressure: 2.6, shapes: () => [between[0]],
      formula: m(i('u') + o('=') + i('a') + i('x') + o(',') + '<mspace width="1em"/>' + i('v') + o('=') + o('−') + i('a') + i('y')), theorem: 'stagnation_solves', symbols: 'a is the strength, x and y the distances from the point where the air stops.', text: 'Air falls towards the wall and turns aside. Pressure is highest where it stops: the same thing happens at the nose of a wing. In this simplest version the air slides along the wall instead of sticking. It has no spin anywhere, so the vorticity layer stays empty.',
    }),
    vortex: exact('vortex', {
      name: 'Vortex', title: 'A vortex spreading out', dials: [{ key: 'value', label: 'Friction of the Air', min: 0, max: 0.05, step: 0.005, value: 0.01 }], smokeFrom: CENTRE - 2, vorticity: 0.35, pressure: 1.6, friction: 0.05, spot: [CENTRE + 0.5, 0.4], where: 'close to the middle of the vortex',
      formula: m('<msub><mi>u</mi><mi>θ</mi></msub>' + o('=') + frac(i('Γ'), n(2) + i('π') + i('r')) + o('(') + n(1) + o('−') + `<msup><mi>e</mi><mrow><mo>−</mo>${r2}<mo>/</mo><mn>4</mn><mi>ν</mi><mi>t</mi></mrow></msup>` + o(')')), theorem: 'vortex_solves', symbols: 'Γ is the total spin (2π here), r the distance from the centre, ν the friction of the air, t the time.', text: 'A tight whirl, like the ones that trail from wingtips. Friction spreads the spinning core outward and slows it. The total spin never changes. With friction at zero it would turn for ever. In the equation, the change at the ring is all viscosity.',
    }),
    vortices: exact('vortices', {
      name: 'Array', title: 'A checkerboard of vortices dying away', dials: [{ key: 'value', label: 'Friction of the Air', min: 0, max: 0.05, step: 0.005, value: 0.01 }], smokeFrom: CENTRE - 2, full: true, vorticity: 0.13, pressure: 1, friction: 0.04,
      formula: m(i('u') + o('=') + `<mi>cos</mi><mi>x</mi><mspace width=".2em"/><mi>sin</mi><mi>y</mi><mspace width=".2em"/><msup><mi>e</mi><mrow><mo>−</mo><mn>2</mn><mi>ν</mi><mi>t</mi></mrow></msup>`) + m(i('v') + o('=') + o('−') + `<mi>sin</mi><mi>x</mi><mspace width=".2em"/><mi>cos</mi><mi>y</mi><mspace width=".2em"/><msup><mi>e</mi><mrow><mo>−</mo><mn>2</mn><mi>ν</mi><mi>t</mi></mrow></msup>`), theorem: 'vortices_solve', symbols: 'x and y are the position, ν the friction of the air, t the time.', text: 'Neighbours spin opposite ways and hold each other in place while friction wears them all down together. Engineers use this flow to test their solvers.',
    }),
  };
  const basic = { heading: 'Five flows with exact answers', intro: 'Most moving air has no tidy formula. These five do, and each one shows a single idea that turns up around every wing.', lessons: Object.values(flows).map((f) => [{ scene: f.key }, f.name, f.text]),
    more: COLOURS + `<h3>How far to trust it</h3><p>${N} Each formula is proved to satisfy those equations in Lean, a program that checks every step of a mathematical proof. The proofs are in the project's <code>proofs</code> folder. The typed-in formulas are tested against the equations separately. Density is 1 and the height between walls is 6.</p>` };
  for (const f of Object.values(flows)) Object.assign(f, basic);
  const aeroplane = {
    tab: 'aeroplane', solid: true, frictionless: true, newtons: true, title: 'Light aeroplane in the wind', where: 'just above one wing', fine: true, lines: ['Lift', 'Drag'], rivals: { arrows: ['smoke'], smoke: ['arrows'], viscosity: ['pressure'], pressure: ['viscosity'] }, on: { arrows: true, equation: true }, views: ['Angle', 'Side', 'Front', 'Top'],
    layers: [['mesh', 'Mesh', 'The panels the lift is worked out on.'], ['velocity', 'Velocity', 'Arrows at fixed points. Longer means faster.'], ['pressure', 'Pressure', 'How hard the air pulls on each patch of wing.'], ['vorticity', 'Vorticity', 'The spin left behind the wingtips.'], ['viscosity', 'Viscosity', 'Zero everywhere: this method leaves friction out.'], ['arrows', 'Particles', 'Air all around, carried along by the wind.'], ['smoke', 'Streaklines', 'The paths the air takes.'], ['equation', 'Equation', 'The Navier-Stokes equation, worked out live at one spot.']],
    dials: [{ key: 'angle', label: 'Angle of Attack', min: -6, max: 10, step: 0.5, value: 3 }, { key: 'ailerons', label: 'Ailerons', min: -20, max: 20, step: 1, value: 0 }, { key: 'elevator', label: 'Elevator', min: -20, max: 20, step: 1, value: 0 }, { key: 'rudder', label: 'Rudder', min: -25, max: 25, step: 1, value: 0 }],
    heading: 'How an aeroplane steers', intro: 'The aeroplane is held still in the wind: 50 metres per second for the light one drawn here, and the cruising speed of a real one you choose, up to 100. Move its control surfaces and see which way it would turn if you let go. Drag to walk around it.',
    lessons: [
      [{ angle: 3, ailerons: 0, elevator: 0, rudder: 0 }, 'Level flight', 'Wing pulls up, tail balances. The line on the chart says it holds steady.'],
      [{ angle: 3, ailerons: 12, elevator: 0, rudder: 0 }, 'Roll', 'Right aileron up, left one down. The right wing drops, and the left wing drags the nose a little the wrong way.'],
      [{ angle: 3, ailerons: 0, elevator: -10, rudder: 0 }, 'Pitch up', 'Elevator up pushes the tail down, so the nose rises.'],
      [{ angle: 3, ailerons: 0, elevator: 0, rudder: 15 }, 'Yaw', 'The rudder pushes the tail left, so the nose swings right.'],
      [{ angle: 9, ailerons: 0, elevator: 0, rudder: 0 }, 'Slow flight', 'More tilt, more lift, and much stronger wingtip vortices. That is why heavy aircraft leave dangerous air behind them.'],
    ],
    more: Tunnel.MATHS + `<p>On this tab the viscosity term is exactly zero. The method treats the air as frictionless, and its flow satisfies the equation without any help from friction, except in the thin vortices themselves.</p><h3>The air around the aeroplane</h3><p>Every arrow is a bit of air, and its bend is the path it took. Colour shows its speed: 1 is the open wind, blue is slower, orange and red are faster. Air runs faster over the top of the wing than under it, and that is where the lift comes from: faster air has lower pressure (Bernoulli). With Vorticity on, the arrows turn plain, and red and blue mark which way the wingtip vortices spin.</p><h3>Real aeroplanes</h3><p>The button under the title opens a list of real types. Span, length, wing area, weight and speeds are published figures, taken from Wikipedia. Taper, tail sizes, the body's width and where the wing sits are typical for the kind, so each is a working stand-in, trimmed to balance at 3 degrees. The speed that holds its weight is worked out for the wing without flaps, in air too slow to be squeezed.</p><h3>What the numbers mean</h3><p>The chart shows the lift and induced drag coefficients. Induced drag is the price of lift: the energy left spinning in the air. The line above it gives the weight the lift could hold up, and which way the aeroplane would turn about its centre of gravity.</p>
      <div id="readings"></div>
      <h3>How far to trust it</h3><p>Lift comes from the vortex lattice method, a standard early design tool. It matches a textbook swept wing to 0.1%. It leaves out friction, so total drag is missing, and it cannot stall, so the angle stops at 10 degrees. The lift counts the wing, tail and fin only. The body bends the arrows and lines you see but adds no lift, and the propeller stands still. The wake is drawn straight back, though a real one curls up. The formula for each straight piece of vortex is proved in Lean; the method as a whole is tested, not proved.</p>`,
  };
  Tunnel.SHARED = { AIR, RIVALS, ON, COLOURS, N }; Tunnel.SCENES = { wing, cylinder, ...flows, aeroplane }; Tunnel.CENTRE_X = CENTRE;
  Tunnel.FLOWS = Object.values(flows);
})();
