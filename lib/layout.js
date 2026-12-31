'use strict';
// One continuous map of the land you can walk, laid out as the Disc really lies: Quow's picture
// of the whole Disc underneath, and each region and city put where its roads come out on it.
const Warp = require('../public/warp');
const TERRAIN = 99;
// Sheet units to one pixel of the whole-Disc picture; about the Sto Plains at its own size.
const K = 3;

const REGIONS = [31, 45, 38, 46];
// No region is bent: each keeps the shape of its picture, so its journeys run just as they do there.
// Klatch and the Sto Plains are sized and set where their road ends best fit the Disc. The Ramtops
// and Uberwald pictures are too far from scale for that, and are set over the mountains where their
// roads are. By map id: where the picture's top left goes on the Disc, and its size beside the Sto
// Plains.
const PLACED = { 38: [1640, 3520, 1], 46: [1620, 4074, 1.5] };
// A fitted region moved from its best fit, in Disc pixels: Klatch is slid inland, or Ephebe would
// stand in the Circle Sea.
const SLID = { 31: [-37, 33] };
// Where each city is drawn on a region's picture: [region, x, y, radius].
// Genua and Bes Pelargic have no road to the rest: [null, x, y, radius] is a spot on the Disc.
// Quow's picture names Bes Pelargic. It stops short of Genua, which maps of the whole Disc put
// below the mainland, turnwise of the Sto Plains.
const CITIES = {
  1: [45, 229, 408, 70], 39: [45, 406, 457, 25], 23: [31, 959, 775, 38], 25: [31, 1133, 936, 38],
  27: [null, 1800, 5250, 150], 17: [null, 3737, 1633, 190],
};

// Where a region's roads meet the wilderness, on its own picture and on the Disc.
function roadEnds(world, id) {
  const groups = [];
  for (const [from, list] of world.exits) {
    const a = world.rooms.get(from);
    if (!a || a.map !== id) continue;
    for (const [to] of list) {
      const b = world.rooms.get(to);
      if (b?.map !== TERRAIN) continue;
      let g = groups.find((q) => Math.hypot(q.first.x - a.x, q.first.y - a.y) < 120);
      if (!g) groups.push(g = { first: a, ends: [] });
      g.ends.push([a.x, a.y, b.x, b.y]);
    }
  }
  return groups;
}

// The one size and position that best fits a picture to where its road ends really are.
function fit(groups) {
  const all = groups.flatMap((g) => g.ends);
  const mean = (i) => all.reduce((n, e) => n + e[i], 0) / all.length;
  const [x, y, X, Y] = [0, 1, 2, 3].map(mean);
  let over = 0, under = 0;
  for (const e of all) {
    over += (e[0] - x) * (e[2] - X) + (e[1] - y) * (e[3] - Y);
    under += (e[0] - x) ** 2 + (e[1] - y) ** 2;
  }
  const scale = over / under;
  return { scale, ox: X - x * scale, oy: Y - y * scale };
}

// A city's exits onto the region it is drawn on: each gate, and where the picture has its far side.
function gatesOf(world, city, region) {
  const ends = [];
  for (const [from, list] of world.exits) {
    const a = world.rooms.get(from);
    if (a?.map !== city) continue;
    for (const [to] of list) {
      const b = world.rooms.get(to);
      if (b?.map === region) ends.push([a.x, a.y, b.x, b.y]);
    }
  }
  return ends;
}

// A road the pictures leave out because it is too long to draw as one step of a town.
const COMPASS = /^(?:(?:journey|walk) )?(n|s|e|w|ne|nw|se|sw)$/;

// Every way the trails must show beyond a town's own streets: between maps, and across the
// wilderness between pieces of the same map, so that no road stops short of where it leads.
function joins(world, on) {
  const room = (id) => world.rooms.get(id), isRegion = (m) => REGIONS.includes(m);
  // Which rooms are already one piece by their own roads. A city is all one.
  const parent = new Map();
  const find = (k) => { while (parent.has(k)) k = parent.get(k); return k; };
  const unite = (a, b) => { const x = find(a), y = find(b); if (x === y) return false; parent.set(x, y); return true; };
  const key = (r) => (isRegion(r.map) ? r.id : 'city ' + r.map);
  const ways = new Map(), far = [], direct = [], starts = [], paired = new Set();
  for (const [from, list] of world.exits) {
    const a = room(from);
    if (!a || !on.has(a.map)) continue;
    for (const [to, cmd] of list) {
      const b = room(to);
      if (!b) continue;
      if (b.map === TERRAIN) { starts.push(a); continue; }
      if (!on.has(b.map)) continue;
      const pair = a.id < b.id ? a.id + b.id : b.id + a.id;
      if (b.map !== a.map) {
        if (!paired.has(pair)) direct.push({ a, b });
      } else {
        if (!isRegion(a.map)) continue;
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        if (length > 90 && !(length < 260 && COMPASS.test(cmd))) continue;
        if (length > 90 && !paired.has(pair)) far.push({ a, b });
        unite(key(a), key(b));
        if (!paired.has(pair)) for (const id of [a.id, b.id]) ways.set(id, (ways.get(id) || 0) + 1);
      }
      paired.add(pair);
    }
  }
  for (const j of direct) unite(key(j.a), key(j.b));

  const across = [];
  for (const start of new Set(starts)) {
    const seen = new Map([[start.id, null]]);
    let edge = [start.id];
    for (let steps = 1; edge.length && steps < 400; steps++) {
      const next = [];
      for (const id of edge) {
        for (const [to] of world.exits.get(id) || []) {
          const r = room(to);
          if (!r || seen.has(to)) continue;
          seen.set(to, id);
          if (r.map === TERRAIN) next.push(to);
          else if (on.has(r.map)) across.push({ a: start, b: r, cost: steps, last: id, seen });
        }
      }
      edge = next;
    }
  }
  across.sort((p, q) => p.cost - q.cost);
  // The shortest ways that bring separate pieces together,
  const used = across.filter((j) => unite(key(j.a), key(j.b)));
  // and one onward from each road that would otherwise just stop.
  const reached = new Set([...used, ...direct].flatMap((j) => [j.a.id, j.b.id]));
  for (const j of across) {
    if (!isRegion(j.a.map) || (ways.get(j.a.id) || 0) > 1 || reached.has(j.a.id) || key(j.a) === key(j.b)) continue;
    used.push(j);
    reached.add(j.a.id).add(j.b.id);
  }
  // The wilderness rooms passed through, in order.
  for (const j of used) {
    j.road = [];
    for (let id = j.last; id !== j.a.id; id = j.seen.get(id)) j.road.unshift(room(id));
  }
  return [...direct, ...far, ...used];
}

// The joins as lines to draw, along the real road where the map follows the Disc.
function trails(found, at, onDisc, covered) {
  const gap = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  // A road room is rarely exactly where its picture put the town: cut the road where it comes
  // nearest, so it does not run past and double back.
  const trim = (road, end) => {
    let best = 0;
    road.forEach((p, i) => { if (gap(p, end) < gap(road[best], end)) best = i; });
    return road.slice(best < road.length && road[best] && gap(road[best], end) < 40 ? best + 1 : best);
  };
  return found.map((j) => {
    const a = at(j.a), b = at(j.b);
    // Inside one picture the Disc's roads mean nothing: go straight there.
    let road = j.a.map === j.b.map && REGIONS.includes(j.a.map) ? [] : (j.road || []).map(onDisc).filter((p) => !covered(p));
    if (road.length) road = trim(road, a);
    if (road.length) road = trim(road.reverse(), b).reverse();
    return [a, ...road, b];
  });
}

// Where a city's river runs off the edges of its picture: [x, y, width, what it runs on to].
const MOUTHS = { 1: [[0, 543, 93, 'sea'], [1353, 613, 66, 'river']] };

// Djelibeybi has no exits straight onto Klatch's map to size it by, so its gates are pinned by eye:
// [x, y on the city's picture, x, y on the region's] for the west, east, north and south gates, and
// the middle and reach of the walls on the city's own picture.
const PINNED = {
  23: { gates: [[203, 384, 900, 776], [675, 398, 1007, 776], [355, 180, 934, 728], [439, 548, 953, 814]], walls: [439, 370, 180],
    // The Djel as his city picture draws it, past the crocodiles and along the harbour's quay.
    river: [[7, 113], [72, 113], [86, 126], [313, 126], [326, 113], [492, 113], [511, 132], [585, 133], [705, 253], [709, 290], [771, 350], [934, 351]] },
};

function layout(world) {
  const parts = [], placed = new Map();
  const roomsOf = (id) => [...world.rooms.values()].filter((r) => r.map === id);
  // A part of the sheet: everything in sheet units, with its bounds taken from where its rooms land.
  const add = (id, part, city) => {
    const info = world.maps.get(id), rooms = roomsOf(id);
    if (!info || !rooms.length) return;
    const at = rooms.map((r) => Warp.at(part, r.x, r.y));
    const xs = at.map((p) => p[0]), ys = at.map((p) => p[1]);
    parts.push({ id, name: info.name, ...part, city, ...(MOUTHS[id] && { mouths: MOUTHS[id] }), left: Math.min(...xs) - 30, top: Math.min(...ys) - 30,
      w: Math.max(...xs) - Math.min(...xs) + 60, h: Math.max(...ys) - Math.min(...ys) + 60 });
  };
  for (const id of REGIONS) {
    const f = PLACED[id] ? null : fit(roadEnds(world, id));
    const [dx, dy] = SLID[id] || [0, 0];
    const part = f ? { scale: f.scale * K, ox: (f.ox + dx) * K, oy: (f.oy + dy) * K, region: true }
      : { scale: PLACED[id][2], ox: PLACED[id][0] * K, oy: PLACED[id][1] * K, region: true };
    placed.set(id, part);
    add(id, part, null);
  }
  for (const [id, [region, x, y, radius]] of Object.entries(CITIES)) {
    const rooms = roomsOf(+id);
    if (!rooms.length) continue;
    const box = [Math.min(...rooms.map((r) => r.x)) - 30, Math.min(...rooms.map((r) => r.y)) - 30,
      Math.max(...rooms.map((r) => r.x)) + 30, Math.max(...rooms.map((r) => r.y)) + 30];
    const size = Math.max(box[2] - box[0], box[3] - box[1]), middle = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
    const pinned = PINNED[id];
    const gates = pinned ? pinned.gates : region ? gatesOf(world, +id, region) : [];
    let scale, ox, oy;
    if (gates.length > 1) {
      // Sized and set so that its gates sit where the region's picture draws them.
      const f = fit([{ ends: gates }]), on = placed.get(region);
      [scale, ox, oy] = [f.scale * on.scale, on.ox + on.scale * f.ox, on.oy + on.scale * f.oy];
    } else {
      const [cx, cy] = region ? Warp.at(placed.get(region), x, y) : [x * K, y * K];
      scale = (2 * radius) / size;
      [ox, oy] = [cx - scale * middle[0], cy - scale * middle[1]];
    }
    // A pinned city's picture runs well past its walls, so the walls say where the town is.
    const [mx, my, reach] = pinned ? pinned.walls : [...middle, size / 2];
    add(+id, { scale, ox, oy, ...(pinned && { walled: true, river: pinned.river }) }, { x: ox + scale * mx, y: oy + scale * my, radius: scale * reach });
  }

  // Move everything so the sheet starts at nought.
  const left = Math.min(...parts.map((p) => p.left)), top = Math.min(...parts.map((p) => p.top));
  for (const p of parts) {
    p.left -= left; p.ox -= left; p.top -= top; p.oy -= top;
    if (p.city) { p.city.x -= left; p.city.y -= top; }
  }
  const on = new Map(parts.map((p) => [p.id, p]));
  const at = (r) => Warp.at(on.get(r.map), r.x, r.y);
  // Inside a region's picture the Disc's own roads no longer lead to its towns.
  const pictured = parts.filter((p) => REGIONS.includes(p.id));
  const covered = ([x, y]) => pictured.some((p) => x > p.left && x < p.left + p.w && y > p.top && y < p.top + p.h);
  // The sheet opens on the mainland; Bes Pelargic is a long way off.
  const main = parts.filter((p) => REGIONS.includes(p.id));
  const box = [Math.min(...main.map((p) => p.left)), Math.min(...main.map((p) => p.top)),
    Math.max(...main.map((p) => p.left + p.w)), Math.max(...main.map((p) => p.top + p.h))];
  return {
    id: 0, name: 'World map',
    width: Math.max(...parts.map((p) => p.left + p.w)),
    height: Math.max(...parts.map((p) => p.top + p.h)),
    parts, focus: box,
    disc: { file: world.maps.get(TERRAIN).file, x: -left, y: -top, scale: K },
    joins: trails(joins(world, on), at, (r) => [r.x * K - left, r.y * K - top], covered),
  };
}

// The maps that make up the joined sheet, and which of them are towns.
const SHEET = new Set([...REGIONS, ...Object.keys(CITIES).map(Number)]);

module.exports = { SHEET, CITIES, layout };
