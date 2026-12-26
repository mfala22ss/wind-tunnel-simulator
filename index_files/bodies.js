/* The flapping wing: a slim section two units long. The vehicles are solid shapes and live in shape3.js. */
Tunnel.part(function (Tunnel) {
  const BOX = Tunnel.BOX;
  /* A NACA four-digit section of chord 1 about its pivot, sharp at the tail. */
  function section({ chord, thick, pivot }) {
    const N = 160, half = (t) => 5 * thick * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1036 * t ** 4), points = [];
    for (let i = 0; i < 2 * N; i++) { const a = (Math.PI * i) / N, t = (1 + Math.cos(a)) / 2, y = (a < Math.PI ? 1 : -1) * half(t); points.push([chord * (t - pivot), chord * y]); }
    const tail = points.reduce((a, b) => (b[0] > a[0] ? b : a)); return { points, corners: [tail] };
  }
  /* Flapping wing: a slim symmetric section turning about a point a third of the way along it. */
  const FIN = { chord: 2, thick: 0.12, pivot: 1 / 3 };
  Tunnel.fin = () => section(FIN);
  Tunnel.finMesh = function (detail = 1) {
    const body = section(FIN), [tail] = body.corners, bodySize = (x, y) => Math.min(0.045, 0.014 + 0.1 * Math.min(Math.hypot(x - tail[0], y), Math.hypot(x + FIN.chord * FIN.pivot, y))) / detail;
    const fieldSize = (x, y, near) => { const wake = x > 0 ? 0.09 + 0.014 * x + 0.12 * Math.max(0, Math.abs(y) - 1.5 - 0.04 * x) : Infinity; return Math.min(wake, 0.07 + 0.16 * near) / detail; };
    return Tunnel.mesh([body], BOX, { bodySize, fieldSize, largest: 0.9 / detail });
  };
});
