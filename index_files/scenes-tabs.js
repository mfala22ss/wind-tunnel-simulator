/* The tabs, by subject. Each lists the scenes behind it, in order, with the short name on its button. */
(function () {
  Tunnel.TABS = [
    ['aircraft', 'Aircraft', { wing: 'Wing section', flapping: 'Flapping wing', aeroplane: 'Aeroplane' }],
    ['road', 'Road vehicles', { car: 'Car', lorry: 'Lorry', racer: 'Race car', convoy: 'Slipstream' }],
    ['gases', 'Gases', { diamond: 'Sharp wing', nose: 'Round nose', nozzle: 'Nozzle', tube: 'Shock tube', sound: 'Sound' }],
    ['fluids', 'Fluids', { cylinder: 'Cylinder', waves: 'Waves', heat: 'Heat', mixing: 'Mixing', shear: 'Shear', channel: 'Channel', stagnation: 'Head-on', vortex: 'Vortex', vortices: 'Array' }],
  ];
  for (const [group, , family] of Tunnel.TABS) for (const [name, label] of Object.entries(family)) Object.assign(Tunnel.SCENES[name], { group, label });
  for (const name in Tunnel.SCENES) if (!Tunnel.SCENES[name].group) throw new Error(`${name} has no tab`);
  const VIEWS = ['Angle', 'Side', 'Front', 'Top']; for (const scene of Object.values(Tunnel.SCENES)) if (scene.solid) scene.views = VIEWS;
})();
