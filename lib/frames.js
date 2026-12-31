'use strict';
// Quow's city pictures draw each building's inside off to one side, in a box ruled in colour.
// This finds those boxes, so that a building can have a page of its own.
const path = require('path');
const { readPng } = require('./markers');

// A ruled line: one pixel thick, not black, and straight for a good way.
const RUN = 22;

// His ruled lines are not all one exact shade.
const same = (p, q) => Math.abs((p >> 16) - (q >> 16)) < 40 && Math.abs(((p >> 8) & 255) - ((q >> 8) & 255)) < 40 && Math.abs((p & 255) - (q & 255)) < 40;

function walls(img) {
  const { width, height, pixel } = img;
  const px = new Int32Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) px[y * width + x] = pixel(x, y);
  // Neither the paper (some pictures' is a shade off white) nor the black of the exit lines.
  const ink = (p) => !((p >> 16) > 225 && ((p >> 8) & 255) > 225 && (p & 255) > 225) && (((p >> 16) | ((p >> 8) & 255) | (p & 255)) > 70);
  const at = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? 0xffffff : px[y * width + x]);
  const wall = new Uint8Array(width * height);
  const scan = (long, short, get, mark, beside) => {
    for (let b = 0; b < short; b++) {
      for (let a = 0, from = 0; a <= long; a++) {
        if (a < long && a > from && same(get(a, b), get(from, b))) continue;
        const colour = get(from, b);
        if (a - from >= RUN && ink(colour)) {
          let thin = 0;
          for (let i = from; i < a; i++) if (!same(beside(i, b - 1), colour) && !same(beside(i, b + 1), colour)) thin++;
          if (thin > (a - from) * 0.6) for (let i = from; i < a; i++) mark(i, b);
        }
        from = a;
      }
    }
  };
  scan(width, height, (x, y) => at(x, y), (x, y) => { wall[y * width + x] = 1; }, (x, y) => at(x, y));
  scan(height, width, (y, x) => at(x, y), (y, x) => { wall[y * width + x] = 1; }, (y, x) => at(x, y));
  // A box's short sides (beside a name tab, say) go on from its long ones.
  const queue = [];
  for (let i = 0; i < wall.length; i++) if (wall[i]) queue.push(i);
  while (queue.length) {
    const i = queue.pop();
    const x = i % width, y = (i / width) | 0;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      const n = ny * width + nx;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || wall[n] || !same(px[n], px[i])) continue;
      const thin = (!same(at(nx - 1, ny), px[n]) && !same(at(nx + 1, ny), px[n])) || (!same(at(nx, ny - 1), px[n]) && !same(at(nx, ny + 1), px[n]));
      if (thin) { wall[n] = 1; queue.push(n); }
    }
  }
  return wall;
}

// Which box, if any, each point of the picture is in: points[i] -> box number or 0.
function boxed(dir, file, points) {
  const img = readPng(path.join(dir, file));
  const { width, height } = img;
  const wall = walls(img);
  const region = new Int32Array(width * height); // 0 not seen, -1 open, 1.. a box
  const flood = (start, mark) => {
    const queue = [start];
    region[start] = mark;
    while (queue.length) {
      const i = queue.pop();
      const x = i % width, y = (i / width) | 0;
      for (const n of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, y > 0 ? i - width : -1, y < height - 1 ? i + width : -1]) {
        if (n >= 0 && !region[n] && !wall[n]) { region[n] = mark; queue.push(n); }
      }
    }
  };
  for (let x = 0; x < width; x++) for (const y of [0, height - 1]) if (!region[y * width + x] && !wall[y * width + x]) flood(y * width + x, -1);
  for (let y = 0; y < height; y++) for (const x of [0, width - 1]) if (!region[y * width + x] && !wall[y * width + x]) flood(y * width + x, -1);
  let boxes = 0;
  return points.map(([x, y]) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return 0;
    const i = y * width + x;
    if (!region[i] && !wall[i]) flood(i, ++boxes);
    return region[i] > 0 ? region[i] : 0;
  });
}

// What each building is called, by something one of its rooms is called.
const NAMES = [
  [/block of flats/, 'Block of flats'], [/sunken ship/, 'Sunken ship'], [/entrance hall of the palace/, 'Palace'],
  [/Djelian Guard/, 'Djelian Guard'], [/elegant sandstone room/, 'Ephebian embassy'], [/handmaiden/, 'Mansion'],
  [/barracks Guard house/, 'Barracks'], [/Foreign Ambassadors/, 'Foreign Ambassador'], [/curious caravan/, 'Curious caravan'],
  [/embalm/i, 'Embalmers'], [/Hood/, 'The Hood'], [/Fez Club/, 'Fez Club'], [/posh bar/, 'Taverna and roof garden'],
  [/lighthouse/, 'Lighthouse'], [/stately white building/, 'Musketeers'], [/Tacticus suite/, 'Hotel'],
  [/interrorgation/, 'Watch House'], [/Diamond City Casino/, 'Casino'], [/Honest Joe/, 'Carriage stables'],
  [/Tacticus Academy/, 'Tacticus Academy'], [/enlisted men/, 'Barracks'], [/Gumboni/, 'Gumboni casino'],
  [/surprisingly tidy backroom/, 'Pizzeria'], [/Assassin Alley/, 'Sasswots'], [/inhumation office/, 'Mansion'], [/manor house/, 'Hill Street manor'],
  [/Thieves' Guild/, 'Thieves'], [/druid/i, 'Druid Compound'], [/Discworld foyer/, 'Newbie Museum'],
  [/Escrow Town Hall/, 'Escrow Town Hall'], [/Spindlewinter/, 'Seasons bedrooms'],
];

// Buildings Quow draws as a block beside the road with no box round them: the picture, what the
// rooms are called, and what the step outside is called. All that opens off them short of that goes too.
const UNBOXED = [['ramtops.png', /Listening Monks/, /^outside /, 'Temple of the Listening Monks']];

function unboxed(file, rooms, exits) {
  const here = new Map(rooms.map((r) => [r.id, r]));
  return UNBOXED.filter(([picture]) => picture === file).flatMap(([, like, outside, name]) => {
    const inside = new Set(rooms.filter((r) => like.test(r.name) && !outside.test(r.name)));
    for (const r of inside) {
      for (const [to] of exits.get(r.id) || []) if (here.has(to) && !outside.test(here.get(to).name)) inside.add(here.get(to));
    }
    if (!inside.size) return [];
    // And what stands within its walls with no way drawn to it at all (the apple tree in the garden).
    const xs = [...inside].map((r) => r.x), ys = [...inside].map((r) => r.y);
    for (const r of rooms) {
      if (!exits.get(r.id)?.length && r.x >= Math.min(...xs) && r.x <= Math.max(...xs) && r.y >= Math.min(...ys) && r.y <= Math.max(...ys)) inside.add(r);
    }
    return [{ name, rooms: [...inside] }];
  });
}

const REGIONAL = new Set(['ramtops.png', 'uberwald.png']);

// The buildings of city "id": each a box of rooms on its picture that no drawn line leads into.
function buildings(dir, info, rooms, exits, room) {
  const box = boxed(dir, info.file, rooms.map((r) => [r.x, r.y]));
  const of = new Map(rooms.map((r, i) => [r.id, box[i]]));
  // A box the streets run straight into (Little Agatea) is a quarter of the town, not a building.
  const open = new Set();
  for (const r of rooms) {
    for (const [to] of exits.get(r.id) || []) {
      const t = room(to);
      if (!of.get(r.id) && of.get(to) && Math.hypot(t.x - r.x, t.y - r.y) <= 40) open.add(of.get(to));
    }
  }
  // Off the region roads, rooms all marked on one spot (a cottage, a clubhouse under its sign) float
  // nowhere and stay. In a city even those have a page (the curious caravan).
  const spread = (n) => new Set(rooms.filter((r) => of.get(r.id) === n).map((r) => r.x + ',' + r.y)).size;
  return [...new Set(box.filter((n) => n && !open.has(n) && (!REGIONAL.has(info.file) || spread(n) > 1)))].map((n) => {
    const inside = rooms.filter((r) => of.get(r.id) === n);
    const called = inside.map((r) => r.name).join('\n');
    const temple = called.match(/temple of (Sandelfon|Hat|Sek|Fish|Gufnork|Gapp|Flatulus|Patina|Pishe)/i);
    const name = NAMES.find(([like]) => like.test(called))?.[1] || (temple ? `Temple of ${temple[1]}` : inside[0].name);
    return { name, rooms: inside };
  }).concat(unboxed(info.file, rooms, exits));
}

module.exports = { boxed, buildings };
