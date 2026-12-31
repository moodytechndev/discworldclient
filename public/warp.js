'use strict';
// Where a point of one map falls on the world sheet. A region's picture is not drawn to scale,
// so each stretch of it is slid to where its own roads really come out on the Disc.
const Warp = {
  at(part, x, y) {
    let X = x * part.scale + part.ox, Y = y * part.scale + part.oy;
    if (part.anchors?.length) {
      let sum = 0, dx = 0, dy = 0;
      for (const [ax, ay, mx, my] of part.anchors) {
        const w = 1 / ((x - ax) ** 2 + (y - ay) ** 2 + 2500) ** 2;
        sum += w; dx += w * mx; dy += w * my;
      }
      X += dx / sum; Y += dy / sum;
    }
    return [X, Y];
  },
};
if (typeof module !== 'undefined') module.exports = Warp;
