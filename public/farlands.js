'use strict';
// The rest of the Disc, beyond the part Quow mapped. There are no rooms out here: these are rough
// shapes of our own, placed where maps of the whole Disc put each land. All in Disc pixels
// (the same ones as Quow's picture, which is drawn on top and wins wherever it says anything).
const FarLands = (() => {
  const RIM = { x: 2600, y: 3900, r: 5300 };
  const PLAIN = 2, FOREST = 3, MOUNTAIN = 4, DESERT = 5, ICE = 6, SCRUB = 7;

  // [ground, outline as x,y pairs]
  const LANDS = [
    // Klatch carries on away from the Hub, into Howondaland and the Great Nef.
    [SCRUB, [-300, 2500, 420, 2620, 640, 2830, 160, 2900, 150, 4700, 750, 4770, 1050, 5150, 560, 5750, -450, 6050, -1420, 5560, -1960, 4500, -1820, 3450, -1100, 2700]],
    // The long land turnwise of the Sto Plains: Borogravia, Genua, the Great Outdoors.
    [PLAIN, [120, 4620, 900, 4640, 1700, 4880, 2900, 4860, 3120, 5200, 3650, 5750, 3520, 6350, 2900, 6520, 2520, 7120, 1720, 6950, 1280, 6350, 480, 6250, 0, 5550]],
    // Llamedos, Hergen and Gonim.
    [PLAIN, [1580, 3320, 1500, 2620, 1760, 2080, 2450, 1850, 2920, 2130, 3120, 2700, 3020, 3300, 2300, 3360]],
    // The inside of the Agatean Empire, whose coast Quow drew.
    [PLAIN, [4045, 1087, 4398, 963, 4688, 975, 4834, 1016, 4979, 1203, 5041, 1369, 5228, 1660, 5186, 2075, 5041, 2406, 4834, 2655, 4688, 2987, 4522, 3050, 4398, 2966, 4440, 2655, 4377, 2489, 4273, 2386, 4149, 2199, 3983, 1950, 3879, 1784, 3858, 1660, 3713, 1618, 3705, 1369, 3900, 1348, 4025, 1245]],
    // Fourecks.
    [DESERT, [5500, 5150, 5950, 5000, 6150, 5350, 6750, 5300, 6900, 5800, 6500, 6150, 6300, 6700, 5850, 6500, 5350, 6300, 5250, 5750]],
    // Islands.
    [FOREST, [120, 1420, 320, 1350, 420, 1500, 260, 1640, 100, 1560]],
    [FOREST, [900, 1150, 1080, 1100, 1120, 1260, 960, 1320]],
    [PLAIN, [1500, 700, 1720, 640, 1830, 800, 1650, 900, 1480, 840]],
    [FOREST, [2650, 620, 2820, 570, 2900, 720, 2740, 790]],
    [PLAIN, [6200, 3300, 6500, 3200, 6700, 3450, 6450, 3650, 6220, 3560]],
    [FOREST, [4300, 6900, 4600, 6820, 4720, 7080, 4450, 7200]],
    [PLAIN, [3400, 7800, 3700, 7700, 3820, 7950, 3550, 8100]],
    [FOREST, [-700, 6900, -400, 6750, -250, 7050, -550, 7200]],
  ];
  // Country within those lands: [ground, x, y, across, down].
  const PATCHES = [
    [DESERT, -600, 4100, 700, 850], [FOREST, -1100, 5100, 550, 420], [MOUNTAIN, -1300, 3600, 280, 700], [DESERT, -300, 3000, 420, 260],
    [FOREST, 700, 5500, 550, 330], [MOUNTAIN, 2150, 4950, 800, 190], [FOREST, 2900, 5800, 600, 500], [FOREST, 1700, 6500, 420, 330], [MOUNTAIN, 900, 5100, 420, 170],
    [MOUNTAIN, 2350, 2900, 620, 230], [FOREST, 1900, 2500, 330, 300], [FOREST, 2700, 2350, 280, 260],
    [MOUNTAIN, 4700, 1500, 180, 420], [FOREST, 4300, 1400, 280, 260], [DESERT, 6050, 5750, 520, 420], [ICE, 2550, -700, 900, 420],
  ];
  // [name, x, y, size], written like the other lands.
  const NAMES = [['HOWONDALAND', -900, 3300, 62], ['THE GREAT NEF', -650, 4200, 46], ['TEZUMAN', -950, 5250, 44], ['MUNTAB', 620, 5850, 46],
    ['BOROGRAVIA', 2500, 5250, 38], ['GENUA', 1800, 5720, 40], ['THE GREAT OUTDOORS', 2700, 6450, 46], ['LLAMEDOS', 1850, 3050, 34], ['HERGEN', 2150, 2350, 52],
    ['GONIM', 2850, 2750, 34], ['FOURECKS', 6050, 5600, 66], ['KRULL', 260, 1250, 40], ['BHANGBHANGDUC', 4550, 700, 40]];
  const SEAS = [['The Rim', 2600, -1150, 70], ['The Rimfall', -2450, 3900, 60], ['Ocean', 4700, 4300, 60]];

  // A straight side roughened into a coastline, the same every time.
  function coast(points, hash) {
    const out = [];
    const split = (ax, ay, bx, by, depth) => {
      const length = Math.hypot(bx - ax, by - ay);
      if (length < 45 || depth > 7) return void out.push([bx, by]);
      const sway = (hash(Math.round(ax + bx), Math.round(ay + by), 11) - 0.5) * 0.34;
      const mx = (ax + bx) / 2 - (by - ay) * sway, my = (ay + by) / 2 + (bx - ax) * sway;
      split(ax, ay, mx, my, depth + 1);
      split(mx, my, bx, by, depth + 1);
    };
    for (let i = 0; i < points.length; i += 2) split(points[i], points[i + 1], points[(i + 2) % points.length], points[(i + 3) % points.length], 0);
    return out;
  }

  const within = (x, y, line) => {
    let inside = false;
    for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
      const [ax, ay] = line[i], [bx, by] = line[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return inside;
  };
  // Only the outer shore is inked: where two lands overlap, their edges are not coast.
  const shore = (coasts) => coasts.flatMap((line, i) => line.map((b, k) => [...line[(k + line.length - 1) % line.length], ...b])
    .filter(([ax, ay, bx, by]) => !coasts.some((other, j) => j !== i && within((ax + bx) / 2, (ay + by) / 2, other))));

  // wash: colours by ground. Returns a picture of the whole Disc's ground, what is where, and coasts.
  function build(wash, hash, SEA, soft) {
    const step = 12, x0 = RIM.x - RIM.r, y0 = RIM.y - RIM.r, size = Math.ceil((RIM.r * 2) / step);
    const coasts = LANDS.map(([, points]) => coast(points, hash));
    // The same shapes twice: once in map colours, once with each ground's number for a colour.
    const paint = (colour) => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.setTransform(1 / step, 0, 0, 1 / step, -x0 / step, -y0 / step);
      const path = (line) => { g.beginPath(); line.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
      g.fillStyle = colour(SEA);
      g.beginPath(); g.arc(RIM.x, RIM.y, RIM.r, 0, Math.PI * 2); g.fill();
      LANDS.forEach(([ground], i) => { g.fillStyle = colour(ground); path(coasts[i]); g.fill(); });
      // Patches lie only on land.
      g.save();
      g.beginPath();
      for (const line of coasts) { line.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); }
      g.clip();
      for (const [ground, x, y, rx, ry] of PATCHES) {
        // A ragged outline, so no forest or desert looks ruled.
        const edge = [];
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2, out = 0.65 + hash(x + i, y, 17) * 0.7;
          edge.push(x + Math.cos(a) * rx * out, y + Math.sin(a) * ry * out);
        }
        g.fillStyle = colour(ground);
        path(coast(edge, hash)); g.fill();
      }
      g.restore();
      return c;
    };
    const picture = paint((t) => `rgb(${wash[t].join()})`);
    // A second figure checks the first: where two colours blur into each other at an edge, the
    // mix would otherwise be read as some third kind of ground.
    const check = (t) => ((t * 7) % 9) * 28;
    const coded = paint((t) => `rgb(${t * 30},${check(t)},0)`).getContext('2d').getImageData(0, 0, size, size).data;
    const grid = new Uint8Array(size * size), mixed = [];
    for (let n = 0; n < grid.length; n++) {
      if (coded[n * 4 + 3] <= 200) continue;
      const t = Math.round(coded[n * 4] / 30);
      if (Math.abs(coded[n * 4] - t * 30) < 3 && Math.abs(coded[n * 4 + 1] - check(t)) < 3) grid[n] = t;
      else mixed.push(n);
    }
    // An edge cell takes what a clear neighbour has.
    let left = mixed;
    for (let pass = 0; pass < 3; pass++) {
      const found = [], rest = [];
      for (const n of left) {
        const t = grid[n - 1] || grid[n + 1] || grid[n - size] || grid[n + size];
        if (t) found.push([n, t]); else rest.push(n);
      }
      for (const [n, t] of found) grid[n] = t;
      left = rest;
    }
    // The same grain and light from the upper left as the mapped part has.
    const g = picture.getContext('2d'), px = g.getImageData(0, 0, size, size), d = px.data;
    let high = Float32Array.from(grid, (t) => (t === MOUNTAIN ? 1 : t === ICE ? 0.5 : t === FOREST ? 0.3 : t > SEA ? 0.15 : 0));
    for (const stride of [1, size, 1, size]) {
      const src = high;
      high = new Float32Array(src.length);
      for (let n = 2 * stride; n < src.length - 2 * stride; n++) high[n] = (src[n - 2 * stride] + src[n - stride] + src[n] + src[n + stride] + src[n + 2 * stride]) / 5;
    }
    for (let gy = 1; gy < size - 1; gy++) {
      for (let gx = 1; gx < size - 1; gx++) {
        const n = gy * size + gx;
        if (!grid[n]) continue;
        const cx = Math.floor((x0 + gx * step) / 4), cy = Math.floor((y0 + gy * step) / 4);
        const grain = (hash(cx, cy) - 0.5) * 9 + (soft(cx, cy, 9) - 0.5) * 12;
        const light = grid[n] === SEA ? -Math.min(0.14, high[n] * 0.9) : (high[n + size + 1] - high[n - size - 1]) * -0.55;
        for (let k = 0; k < 3; k++) d[n * 4 + k] = d[n * 4 + k] * (1 + light) + grain;
      }
    }
    g.putImageData(px, 0, 0);
    const at = (x, y) => {
      const gx = Math.floor((x - x0) / step), gy = Math.floor((y - y0) / step);
      return gx < 0 || gy < 0 || gx >= size || gy >= size ? 0 : grid[gy * size + gx];
    };
    return { picture, at, shore: shore(coasts), x0, y0, span: size * step };
  }

  return { build, RIM, NAMES, SEAS };
})();
