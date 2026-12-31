'use strict';
// Where a point of one map falls on the world sheet: each map is sized and set, never bent.
const Warp = {
  at: (part, x, y) => [x * part.scale + part.ox, y * part.scale + part.oy],
};
if (typeof module !== 'undefined') module.exports = Warp;
