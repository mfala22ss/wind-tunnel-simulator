/* The start of everything: the Tunnel object that the other files add to.
   Every solver file registers itself in Tunnel.parts so the same code can also run in a background worker. */
var Tunnel = { parts: [] };
Tunnel.part = function (part) { Tunnel.parts.push(part); part(Tunnel); };

Tunnel.part(function (Tunnel) {
  /* Turns a point about another. Positive angles turn the nose up (clockwise with the wind blowing left to right). */
  Tunnel.turn = function (point, degrees, about = [0, 0]) {
    const a = (degrees * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), x = point[0] - about[0], y = point[1] - about[1];
    return [about[0] + c * x + s * y, about[1] - s * x + c * y];
  };
});
