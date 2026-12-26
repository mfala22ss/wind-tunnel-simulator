/* The vehicles and the flapping wing: sliders, shapes, lessons and words. Uses the parts scenes.js shares. */
(function () {
  const { SCENES, TABS, SHARED: { AIR, RIVALS, ON, COLOURS, N } } = Tunnel, { ROAD, VEHICLES } = Tunnel, whole = (v) => Tunnel.signed(Math.round(v).toLocaleString('en-AU'));
  const SPEED = { key: 'speed', label: 'Speed (km/h)', min: 20, max: 200, step: 5, value: 100 };
  const ground = [[-60, ROAD], [-60, ROAD - 40], [90, ROAD - 40], [90, ROAD]], cost = ({ speed }, mean) => `Average drag ${whole(mean.drag)} N for each metre of width, or ${((mean.drag * speed) / 3600).toFixed(1)} kW`;
  const lessonsFor = [
    [{ scene: 'car' }, 'Car', 'A low nose, a sloping back and a smooth skin. The air stays with the body almost to the tail, so little is left stirred up behind.'],
    [{ scene: 'lorry' }, 'Lorry', 'A box on wheels. Air slams into the step above the cab and tears away at the square back. Fit the roof fairing and watch the drag fall.'],
    [{ scene: 'racer' }, 'Race car', 'Its wings are upside down. They push the car onto the road so the tyres grip harder. Raise the wing angle for more push, and pay for it in drag.'],
    [{ scene: 'convoy' }, 'Slipstream', 'The van behind sits in air the van in front has already set moving. Close the gap and its drag shrinks, or even turns into a pull. Following this closely on a real road is dangerous.'],
  ];
  const MORE = COLOURS + `<h3>What the numbers mean</h3><p>One unit is one metre. Forces are in newtons for each metre of the vehicle's width, in sea-level air. Drag grows with the square of speed, so the power to beat it grows with the cube: twice the speed needs eight times the power. The motion is slowed about ten times at 100 km/h.</p>
    <h3>How far to trust it</h3><p>${N} The vehicle stands still and the air and road rush past, which is the same thing seen from the driver's seat. This is a flat slice along the centre line. Real air also escapes around the sides, so a real vehicle has much less drag than its slice, and real ones shed smaller vortices. Compare one shape with another here and do not read off fuel use. The wheels are drawn but do not touch the air. The method was checked on a square bar, where drag comes out about 10% below the measured value. The car shapes themselves are not compared with experiment.</p>`;
  const vehicle = (key, { zoom, x, phone, ...extra }) => {
    const it = VEHICLES[key], pick = (v) => (it.key ? v[it.key] ?? it.start : 0), high = it.height;
    SCENES[key] = {
      tab: 'vehicles', key, fine: true, layers: AIR, rivals: RIVALS, on: ON, vorticity: 1, pressure: 1, smokeAt: ROAD + 0.55 * high, lines: ['Lift', 'Drag'], more: MORE, lessons: lessonsFor,
      heading: 'What air costs on the road', intro: 'Somewhere between 70 and 105 km/h, depending on the car, pushing air aside becomes its biggest cost. The shape of the back matters as much as the front.',
      limits: { left: -9.9, right: 29.9, bottom: ROAD + 0.01, floor: ROAD + 0.0101, top: 9.9 }, room: { left: -9.9, right: 29.2, bottom: ROAD - 4.6, top: 9.7 }, home: { x, y: ROAD + 1.12 / zoom, zoom, phone: { x: phone[0], y: ROAD + 0.2 / phone[1], zoom: phone[1] } },
      shapes: (v) => [ground, ...it.bodies(pick(v)).map((b) => b.points)], nose: (v) => [Math.min(...it.bodies(pick(v))[0].points.map((p) => p[0])) - 0.12, ROAD + 0.5 * high],
      extras: (v) => ({ road: { level: ROAD, moved: v.road || 0 }, wheels: it.wheels(pick(v)).map((w) => ({ ...w, turned: (v.road || 0) / w.r })), glass: it.glass?.(pick(v)) }), facts: cost, ...extra,
    };
  };
  vehicle('car', { name: 'Car', title: 'A car on the road', zoom: 1.1, x: 1, phone: [0.4, 1], dials: [SPEED] });
  vehicle('lorry', { name: 'Lorry', title: 'A lorry and its roof fairing', zoom: 0.72, x: 1.4, phone: [0.4, 0.62], dials: [SPEED, { key: 'fairing', label: 'Roof Fairing', min: 0, max: 1, step: 1, value: 0, says: ['Off', 'On'] }] });
  vehicle('racer', { name: 'Race car', title: 'A race car pressed onto the road', zoom: 1.1, x: 1, phone: [0.4, 0.95], dials: [{ ...SPEED, max: 300, value: 200 }, { key: 'tilt', label: 'Rear Wing Angle', min: 0, max: 24, step: 2, value: 12 }], facts: (v, mean) => `Pressed ${mean.lift < 0 ? 'down' : 'up'} with ${whole(Math.abs(mean.lift))} N for each metre of width` });
  vehicle('convoy', { name: 'Slipstream', title: 'Two vans, one behind the other', zoom: 0.6, x: 3.4, phone: [1.6, 0.42], dials: [SPEED, { key: 'gap', label: 'Gap (metres)', min: 0.5, max: 8, step: 0.5, value: 1.5 }], lines: ['Front drag', 'Rear drag'], smokeAt: ROAD + 1.4, facts: (v, mean) => (mean.drag < 0 ? 'On average the rear van is pulled along' : `On average the rear van has ${whole((100 * mean.drag) / mean.lift)}% of the front van's drag`) });

  const fin = Tunnel.fin().points;
  SCENES.flapping = {
    tab: 'flapping', title: 'A flapping wing pushes itself along', fine: true, layers: AIR, rivals: RIVALS, on: ON, vorticity: 0.7, pressure: 1.6, smokeAt: 0, lines: ['Lift', 'Thrust'],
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
