/* The vehicles and the flapping wing: sliders, shapes, lessons and words. Uses the parts scenes.js shares. */
(function () {
  const { SCENES, TABS, SHARED: { AIR, RIVALS, ON, COLOURS, N } } = Tunnel, whole = (v) => Tunnel.signed(Math.round(v).toLocaleString('en-AU'));
  const SPEED = { key: 'speed', label: 'Speed (km/h)', min: 20, max: 200, step: 5, value: 100 };
  const thicker = (v) => (v ? `${Math.round(10 ** v).toLocaleString('en-AU')}\u00d7` : 'Air'), THICK = { key: 'thick', label: 'Viscosity (times air)', min: 0, max: 4, step: 0.5, value: 0, says: thicker, ends: ['Air', '10,000\u00d7'] };
  const kilowatts = (force, speed) => ((force * speed) / 3600).toFixed(1), coefficient = (force, { speed, area }) => (force / (0.5 * Tunnel.AIR_DENSITY * (speed / 3.6) ** 2 * area)).toFixed(2);
  const cost = (v, mean) => `Average drag ${whole(mean.drag)} N, or ${kilowatts(mean.drag, v.speed)} kW. Drag coefficient ${coefficient(mean.drag, v)}`;
  const lessonsFor = [
    [{ scene: 'car' }, 'Car', 'A low nose and a sloping back. Most of the drag comes from the low pressure left behind the tail. Turn on Pressure to see it on the body.'],
    [{ scene: 'lorry' }, 'Lorry', 'A box on wheels. Air slams into the step above the cab and tears away at the square back. Fit the roof fairing and compare the average drag: here it saves only a few per cent, while tests on real lorries report 12 to 30%.'],
    [{ scene: 'racer' }, 'Race car', 'Its wings are upside down, so they push the car onto the road and the tyres grip harder. Raise the rear wing and the push grows.'],
    [{ scene: 'convoy' }, 'Slipstream', 'The van behind sits in air the van in front has already set moving, so it needs less push. Following this closely on a real road is dangerous.'],
  ];
  const MORE = COLOURS + `<h3>What viscosity does here</h3><p>Air is thin, so at road speed its own friction is tiny next to pressure. The slider makes the air thicker, up to 10,000 times. The wake calms down and drag climbs. Between the grid's boxes, eddies too small to see also pass speed around, and a standard model (Smagorinsky) counts them as extra viscosity.</p>
    <h3>What the numbers mean</h3><p>One unit is one metre, and forces are in newtons in sea-level air. Drag grows with the square of speed, so the power to beat it grows with the cube: twice the speed needs eight times the power. The motion is slowed down so the eye can follow it.</p>
    <h3>How far to trust it</h3><p>${N} The vehicle stands still while the air and road rush past, which is the same thing seen from the driver's seat. The air is solved in three dimensions on 120,000 to 190,000 boxes, each 8 to 20 centimetres across near the body. That is coarse: a professional study uses many millions.</p>
    <p>Square shapes come out well. A plain cube gives 0.98 to 1.14 on six different grids, against a measured 1.05, with nothing adjusted to fit, and this lorry gives about 0.8. Smooth shapes come out too high. The car's drag coefficient is about 0.47, or 0.37 in high resolution, and it is still falling as the boxes shrink. The race car's wings push far less than real ones, and the roof fairing saves less. So trust the picture of the flow more than the numbers, and do not read off fuel use.</p>`;
  const HEIGHT = { car: 1.43, lorry: 3.75, racer: 1.16, convoy: 2.4 };
  const vehicle = (key, extra) => { SCENES[key] = {
    tab: 'vehicles', key, solid: true, newtons: true, fine: true, layers: AIR, rivals: RIVALS, on: ON, vorticity: 0.7 / HEIGHT[key], pressure: 1, lines: ['Lift', 'Drag'], more: MORE, lessons: lessonsFor, facts: cost,
    heading: 'What air costs on the road', intro: 'Pushing air aside takes more and more of the engine\'s work as speed rises. The shape of the back matters as much as the front. Drag to walk around, scroll to come closer.', ...extra,
  }; };
  vehicle('car', { name: 'Car', title: 'A car on the road', dials: [SPEED, THICK], friction: 0.03, spot: [2.9, 0, 0.95], where: 'just behind the car' });
  vehicle('lorry', { name: 'Lorry', title: 'A lorry and its roof fairing', dials: [SPEED, { key: 'fairing', label: 'Roof Fairing', min: 0, max: 1, step: 1, value: 0, says: ['Off', 'On'] }, THICK], friction: 0.03, spot: [5.6, 0, 3.6], where: 'behind the top of the lorry' });
  vehicle('racer', { name: 'Race car', title: 'A race car pressed onto the road', dials: [{ ...SPEED, max: 300, value: 200 }, { key: 'tilt', label: 'Rear Wing Angle', min: 0, max: 24, step: 2, value: 12 }, THICK], friction: 0.05, spot: [2.95, 0, 1.15], where: 'behind the rear wing', lines: ['Wing lift', 'Drag'], facts: (v, mean) => `The wings ${mean.lift < 0 ? 'press down' : 'lift'} with ${whole(Math.abs(mean.lift))} N. Drag costs ${kilowatts(mean.drag, v.speed)} kW` });
  vehicle('convoy', { name: 'Slipstream', title: 'Two vans, one behind the other', dials: [SPEED, { key: 'gap', label: 'Gap (metres)', min: 0.5, max: 8, step: 0.5, value: 1.5 }, THICK], friction: 0.03, spot: [-0.4, 0, 2.3], where: 'just behind the front van', lines: ['Front drag', 'Rear drag'], facts: (v, mean) => `On average the rear van has ${whole((100 * mean.drag) / mean.lift)}% of the front van's drag` });

  const fin = Tunnel.fin().points;
  SCENES.flapping = {
    tab: 'flapping', title: 'A flapping wing pushes itself along', fine: true, layers: AIR, rivals: RIVALS, on: ON, vorticity: 0.7, pressure: 1.6, friction: 0.2, spot: [2.4, 0.5], where: 'behind the wing', smokeAt: 0, lines: ['Lift', 'Thrust'],
    dials: [{ key: 'height', label: 'Beat Height', min: 0, max: 1.2, step: 0.1, value: 0.8 }, { key: 'rate', label: 'Beat Rate', min: 0.05, max: 0.25, step: 0.01, value: 0.16 }, { key: 'twist', label: 'Twist', min: 0, max: 40, step: 5, value: 20 }],
    shapes: ({ angle, rise }) => [fin.map((p) => { const [x, y] = Tunnel.turn(p, angle || 0); return [x, y + (rise || 0)]; })], nose: ({ rise }) => [-0.8, rise || 0], home: { x: 2.6, y: 0, zoom: 1.1, phone: { x: 1.4, y: -0.5, zoom: 0.95 } },
    facts: ({ height, rate }, mean) => `Strouhal number ${(2 * height * rate).toFixed(2)}. On average it is ${mean.drag > 0.02 ? 'pushed forward' : mean.drag < -0.02 ? 'held back' : 'about balanced'} (${Tunnel.format(mean.drag)})`,
    heading: 'How birds and fish push', intro: 'Beat a wing up and down and it throws a row of vortices behind it. When they spin the right way, they drive a jet backwards and the wing is pushed forward.',
    lessons: [
      [{ height: 0.8, rate: 0.16, twist: 20 }, 'Cruising', 'Strouhal number about 0.26, in the range where swimming and flying animals tend to cruise. The blue line sits mostly above zero: that is thrust.'],
      [{ height: 0.8, rate: 0.05, twist: 20 }, 'Too lazy', 'The same beat, much slower. The wing now blocks the wind more than it pushes, so the average turns to drag.'],
      [{ height: 0.8, rate: 0.16, twist: 0 }, 'Stiff wing', 'No twist. The air tears off the nose at each stroke and the forces get rough.'],
      [{ height: 1.2, rate: 0.25, twist: 30 }, 'Sprint', 'Big fast beats give far more thrust and throw a wide, strong wake.'],
    ],
    more: COLOURS + `<h3>What the numbers mean</h3><p>The wing is 2 units long in wind of speed 1. Beat height is how far it moves either side of the middle, beat rate is beats per unit of time, and twist is how far the nose turns to follow the path. Lift and thrust are the usual coefficients. The Strouhal number is beat rate times the full sweep, over the wind speed. Flying and swimming animals tend to cruise between 0.2 and 0.4 (Taylor, Nudds and Thomas, Nature, 2003).</p>
      <h3>How far to trust it</h3><p>${N} For small beats the swing in lift comes out within 7% of Theodorsen's exact thin-wing theory. Big beats, where the air breaks away, have not been compared with experiment. The wing is stiff and endless in width, unlike a real one.</p>`,
  };
  TABS.splice(2, 0, ['vehicles', 'Vehicles', 'car'], ['flapping', 'Flapping', 'flapping']);
})();
