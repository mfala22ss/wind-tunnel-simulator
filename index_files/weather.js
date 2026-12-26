/* The weather outside, turned into the four numbers that matter to moving air: density, viscosity, speed of sound and gusts. Loaded in the worker too.
   Pressure from the International Standard Atmosphere, density of damp air from Dalton's law with Tetens' formula for steam, viscosity from Sutherland's law. */
Tunnel.part(function (Tunnel) {
  const KELVIN = 273.15, DRY = 287.05, STEAM = 461.5, SEA = 101325, HEAT = 1.4;
  const STANDARD = { warm: 15, high: 0, damp: 0, gusts: 0 };
  const friction = (T) => (1.458e-6 * T ** 1.5) / (T + 110.4), pressure = (h) => SEA * (1 - (0.0065 * h) / 288.15) ** 5.25588, steam = (C) => 610.78 * Math.exp((17.27 * C) / (C + 237.3));
  /* warm in degrees Celsius, high in metres above the sea, damp as relative humidity in per cent. */
  const plain = ({ warm, high, damp }) => { const T = warm + KELVIN, p = pressure(high), wet = (Math.min(damp, 100) / 100) * steam(warm), density = (p - wet) / (DRY * T) + wet / (STEAM * T), sticky = friction(T); return { pressure: p, density, sticky, thin: sticky / density, sound: Math.sqrt((HEAT * p) / density) }; };
  const usual = plain(STANDARD);
  /* times: how this air compares with a standard day. The flows use these, so on a standard day nothing changes. */
  Tunnel.weather = (sky) => { const w = plain(sky); return { ...sky, ...w, gusts: sky.gusts, times: { density: w.density / usual.density, thin: w.thin / usual.thin, sound: w.sound / usual.sound } }; };
  Tunnel.weather.STANDARD = STANDARD;
  /* A gust is a few slow swings that never quite repeat; its share of the wind stays within `gusts`. */
  Tunnel.gust = (t, gusts) => gusts * (0.5 * Math.sin(0.62 * t) + 0.3 * Math.sin(1.37 * t + 1) + 0.2 * Math.sin(2.71 * t + 2));
  /* What is different from a standard day, in a few words, or nothing. */
  Tunnel.weather.words = ({ times, gusts }) => { const off = Math.round(100 * (times.density - 1)); return [...(off ? [`air ${Math.abs(off)}% ${off < 0 ? 'lighter' : 'heavier'} than on a standard day`] : []), ...(gusts ? [`gusts up to ${Math.round(100 * gusts)}%`] : [])].join(', '); };
  Tunnel.sky = Tunnel.weather(STANDARD);
});
