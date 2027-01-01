'use strict';
// Reads Quow's map database and map list (read-only) and finds routes.
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { layout, SHEET, CITIES } = require('./layout');
const markers = require('./markers');
const { boxed, buildings } = require('./frames');
const lettering = require('./lettering');
const TOWNS = require('./towns');

const SHORT = { n: 'north', s: 'south', e: 'east', w: 'west', ne: 'northeast', nw: 'northwest', se: 'southeast', sw: 'southwest' };
// "entrance to the Mended Drum" is labelled "Mended Drum".
const shortName = (s) => s.replace(/^.*?\b(?:entrance|entryway|foyer|lobby|hallway|hall|bar|front room|main room|inside|reception)(?: area)? (?:to|of|in) (?:the |a |an )?/i, '');
const TERRAIN_MAP = 99, HUB_X = 2840, HUB_Y = 3639, SCALE = 103488;
// Buildings with a map to themselves, named for the building and not for the room you step into.
const BUILDING = { 2: "Assassins' Guild", 11: "Thieves' Guild", 51: 'Post Office', 61: "Fools' Guild" };
// The colour keys and lists of routes in the corners of Quow's pictures are not part of the map.
const KEY = /Colour\/Icon Key|Terrain Key|Carriage Routes|Garden\/Park General Shop|Houses Services|Food\/Cutlery|Weapons Armor|Tools Pets Flowers|Closed Area|Intercontinental|Ins?tanzia River|El Kinte|^Express$|^Sur$/i;
// His lists of what is in a market or a building, by map and the list's first line. These are the ones
// whose rooms carry the names themselves, so the list is left off.
const LISTED = {
  3: /^Council Rooms$/, 9: /^Info Rooms$/, 11: /^(Classrooms|Dorms)$/, 12: /^Head Offices$/, 14: /^Watch House Rooms$/,
  17: /^(Divine Flower|Tools|Shops|Fish|Books|Clothing)$/, 23: /^Stalls Move/, 30: /^Admin Offices$/, 31: /^Tents & Stalls$/,
  38: /^(Market|Small|Misc\. For)$/, 39: /^Clothes$/, 60: /^Complaints$/, 27006: /^Baccarat$/,
};

// Where he numbers squares and lists the numbers to one side, the name goes on the square instead.
const NUMBERED = {
  // Ohulan Cutash's market and temples, then Lancre Town.
  38: [[813, 209, 'Lights'], [827, 209, 'Misc. Items'], [841, 209, 'Witch Items'], [813, 223, 'Bread'], [841, 223, 'Alcohol'],
    [813, 237, 'Talkers'], [827, 237, 'Clothes'], [841, 237, 'Towels'],
    [838, 265, 'Small Gods'], [838, 279, 'Gufnork'], [838, 293, 'Sek'],
    [1337, 631, 'Misc. for Witches'], [1337, 603, 'Realestate'], [1363, 603, 'Cart Yard'], [1351, 645, 'Fortunes']],
  // Sto Lat's Royal Market, and the ice cream in the park.
  39: [[353, 208, 'Clothes'], [367, 208, 'Fruits'], [381, 222, 'Backpacks'], [339, 236, 'Hats'], [353, 236, 'Talkers'],
    [367, 236, 'Grocer'], [381, 236, 'Empty'], [353, 222, 'Travelling Stall'], [353, 411, 'Ice Cream']],
};
// The headings left over above lists that are left off.
const HEADINGS = { 38: /^Stalls$/, 39: /^Stalls & More$/ };

class WorldMap {
  constructor(quowDir) {
    this.dir = path.join(quowDir, 'maps');
    this.maps = new Map();
    this.rooms = new Map();
    this.exits = new Map();
    this.db = null;

    const plugin = fs.readFileSync(path.join(quowDir, 'QuowMinimap.xml'), 'latin1');
    const re = /^\s*\[(\d+)\] = \{ "([\w.-]+\.png)", "([^"]*)",(.*)\},?\s*$/gm;
    for (const m of plugin.matchAll(re)) {
      const nums = m[4].split(',').map((s) => s.trim());
      this.maps.set(+m[1], { id: +m[1], file: m[2], name: m[3], width: +nums[7], height: +nums[8] });
    }

    this.db = new DatabaseSync(path.join(this.dir, '_quowmap_database.db'), { readOnly: true });
    for (const r of this.db.prepare('SELECT room_id, map_id, xpos, ypos, room_short, room_type FROM rooms').all()) {
      this.rooms.set(r.room_id, { id: r.room_id, map: r.map_id, x: r.xpos, y: r.ypos, name: r.room_short, type: r.room_type });
    }
    for (const e of this.db.prepare('SELECT room_id, connect_id, exit FROM room_exits ORDER BY guessed').all()) {
      if (!this.exits.has(e.room_id)) this.exits.set(e.room_id, []);
      this.exits.get(e.room_id).push([e.connect_id, e.exit]);
    }
    // The Ramtops and Uberwald pictures box off buildings too. (Klatch's box is the Oasis tents, which stay.)
    for (const id of [...Object.keys(CITIES).map(Number), 38, 46]) this.split(id);
  }

  // The buildings Quow draws in boxes beside a city each get a page of their own, so that they
  // do not float about the streets. A page is a map like any other, on the same picture.
  split(id) {
    const info = this.maps.get(id);
    if (!info || !fs.existsSync(path.join(this.dir, info.file))) return;
    const rooms = [...this.rooms.values()].filter((r) => r.map === id);
    buildings(this.dir, info, rooms, this.exits, (to) => this.rooms.get(to)).forEach((b, i) => {
      const page = id * 1000 + i + 1;
      const [low, high] = [Math.min, Math.max].map((end) => ['x', 'y'].map((key) => end(...b.rooms.map((r) => r[key]))));
      // "walled": the picture's roads and rivers belong to the city, not to this page.
      this.maps.set(page, { ...info, id: page, name: `${info.name}: ${b.name}`, short: b.name, city: id, walled: true,
        centre: [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2], span: [high[0] - low[0], high[1] - low[1]] });
      for (const r of b.rooms) r.map = page;
    });
  }

  // What Quow wrote on a map's picture, and the boats he drew there.
  lettering(id) {
    const info = this.maps.get(id);
    if (!info || id === TERRAIN_MAP) return { words: [], ships: [] };
    const base = info.city ?? id;
    this.lettered ||= new Map();
    if (!this.lettered.has(base)) this.lettered.set(base, this.readPicture(base));
    const { words, ships } = this.lettered.get(base);
    return { words: words.filter((w) => w.map === id).map(({ x, y, kind, lines }) => ({ x, y, kind, lines })),
      ships: ships.filter((b) => b.map === id).map((b) => [b.x, b.y]) };
  }

  // Each label and boat on a picture, with the page of the city it belongs on.
  readPicture(base) {
    const info = this.maps.get(base), file = path.join(this.dir, info.file);
    if (!fs.existsSync(file)) return { words: [], ships: [] };
    const img = markers.readPng(file);
    const words = lettering.labels(img), ships = lettering.ships(img).map(([x, y]) => ({ x, y }));
    const rooms = [...this.rooms.values()].filter((r) => r.map === base || this.maps.get(r.map)?.city === base);
    const points = [...rooms.map((r) => [r.x, r.y]), ...words.map((w) => [Math.round(w.x), w.y + 3]), ...ships.map((b) => [Math.round(b.x), Math.round(b.y)])];
    const box = boxed(this.dir, info.file, points);
    const owner = new Map();
    rooms.forEach((r, i) => { if (box[i] && !owner.has(box[i])) owner.set(box[i], r.map); });
    const boxOf = (i) => box[rooms.length + i];
    const keys = new Set(words.map((w, i) => (KEY.test(w.lines.join(' ')) && !owner.has(boxOf(i)) ? boxOf(i) : 0)).filter(Boolean));
    const near = (w) => rooms.some((r) => r.map === base && Math.hypot(r.x - w.x, r.y - w.y) < 70);
    words.forEach((w, i) => {
      const b = boxOf(i), text = w.lines.join(' ');
      if (keys.has(b) || KEY.test(text) || /\bO ?Nw\b|Oosw/.test(text)) return;
      // A building's labels go to its page. A boxed list stays. A name left over where a building
      // was drawn does not.
      if (owner.has(b)) w.map = owner.get(b);
      else if (b || w.kind !== 'place' || near(w)) w.map = base;
    });
    ships.forEach((s, i) => { s.map = owner.get(box[rooms.length + words.length + i]) ?? base; });
    const listed = (w) => (w.lines.length >= 3 && LISTED[w.map]?.test(w.lines[0])) || HEADINGS[w.map]?.test(w.lines.join(' '));
    return { words: words.filter((w) => w.map !== undefined && !listed(w)), ships };
  }

  // What Quow's picture marks on each room of a map.
  marks(id) {
    this.painted ||= new Map();
    if (!this.painted.has(id)) {
      this.key ||= markers.loadKey(this.dir);
      const info = this.maps.get(id);
      const rooms = [...this.rooms.values()].filter((r) => r.map === id);
      this.painted.set(id, info && id !== TERRAIN_MAP ? markers.readMarkers(this.dir, info.file, rooms, this.key) : new Map());
    }
    return this.painted.get(id);
  }

  // Painted buildings on map "id" whose inside is filed under another map.
  doors(id) {
    this.entrances ||= new Map();
    if (!this.entrances.has(id)) {
      this.key ||= markers.loadKey(this.dir);
      this.doorMarks ||= new Map();
      const info = this.maps.get(id);
      const rooms = [...this.rooms.values()].filter((r) => r.map === id);
      const ways = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0], ne: [0.71, -0.71], nw: [-0.71, -0.71], se: [0.71, 0.71], sw: [-0.71, 0.71] };
      const doorways = [];
      for (const from of rooms) {
        for (const [next, cmd] of this.exits.get(from.id) || []) {
          const to = this.rooms.get(next);
          if (!to || to.map === id || to.map === TERRAIN_MAP) continue;
          // A building's page may be entered and left by any command ("step into fountain", "out").
          const way = ways[cmd] || (this.maps.get(to.map)?.city || info?.city === to.map ? ways.s : null);
          if (way) doorways.push({ from, to, dx: way[0], dy: way[1] });
        }
      }
      // A slant out to the open country runs along his pink journey line, which is no shop.
      const painted = doorways.filter((d) => !(d.dx && d.dy && SHEET.has(d.to.map)));
      const found = info && id !== TERRAIN_MAP ? markers.readDoors(this.dir, info.file, rooms, painted, this.key) : [];
      for (const d of found) this.doorMarks.set(d.to.id, d.mark);
      // His pictures paint no square at some ways in (the University's gates): put one there.
      if (CITIES[id]) {
        // A slanting square does not speak for the other ways in: they keep the squares they had.
        const marked = new Set(found.filter((d) => !d.slant).map((d) => d.to.map));
        const served = new Set(found.flatMap((d) => [d.from, ...(d.also || [])].map((f) => f.id + d.to.map)));
        for (const { from, to, dx, dy } of doorways) {
          if (SHEET.has(to.map) || marked.has(to.map) || served.has(from.id + to.map) || !this.maps.has(to.map) || this.maps.get(to.map).city) continue;
          const x = from.x + dx * 14, y = from.y + dy * 14;
          if (!rooms.some((r) => Math.hypot(r.x - x, r.y - y) < 6)) found.push({ from, to, x, y, mark: null });
        }
      }
      // The way into a building's page, and the way back out, always has a square to click.
      const had = new Set(found.flatMap((d) => [d.from, ...(d.also || [])].map((f) => f.id + d.to.map)));
      for (const { from, to, dx, dy } of doorways) {
        const paged = this.maps.get(to.map)?.city !== undefined || (info?.city !== undefined && to.map === info.city);
        if (!paged || had.has(from.id + to.map)) continue;
        const spot = [[dx, dy], [-dy, dx], [dy, -dx], [-dx, -dy]].flatMap(([a, b]) => [14, 10].map((n) => [from.x + a * n, from.y + b * n]))
          .find(([x, y]) => ![...rooms, ...found].some((r) => Math.hypot(r.x - x, r.y - y) < 6));
        const [x, y] = spot || [from.x + dx * 7, from.y + dy * 7];
        found.push({ from, to, x, y, mark: null });
        had.add(from.id + to.map);
      }
      this.entrances.set(id, found);
    }
    return this.entrances.get(id);
  }

  // What the room picture needs to know: the room's marker, and the buildings next to it.
  surroundings(id) {
    const r = this.rooms.get(id);
    if (!r) return {};
    this.doors(r.map);
    const markOf = (t) => this.marks(t.map).get(t.id) || this.doorMarks.get(t.id);
    const doors = [];
    if (r.type === 'outside') {
      for (const [to, cmd] of this.exits.get(id) || []) {
        const t = this.rooms.get(to);
        if (!t || t.type !== 'inside') continue;
        const mark = markOf(t);
        doors.push({ exit: SHORT[cmd] || cmd, name: shortName(t.name), kind: mark?.icon || mark?.kind || '' });
      }
    }
    const mark = markOf(r);
    return { mark: mark ? { kind: mark.kind, icon: mark.icon } : null, doors };
  }

  // Everything known about what one room offers.
  details(roomId) {
    const r = this.rooms.get(roomId);
    if (!r) return null;
    for (const id of this.maps.keys()) this.doors(id);
    const mark = this.marks(r.map).get(roomId) || this.doorMarks.get(roomId);
    const all = (sql) => this.db.prepare(sql + ' LIMIT 80').all(roomId);
    return {
      id: roomId, name: r.name, kind: mark?.kind || '', icon: mark?.icon || '',
      sells: all('SELECT item_name AS item, sale_price AS price FROM shop_items WHERE room_id = ? ORDER BY item_name'),
      people: all('SELECT npc_name AS name FROM npc_info WHERE room_id = ? ORDER BY npc_name').map((p) => p.name),
      traded: all("SELECT i.item_name AS item, i.sale_price AS price FROM npc_info n JOIN npc_items i ON i.npc_id = n.npc_id WHERE n.room_id = ? AND i.sale_price != '' ORDER BY i.item_name"),
    };
  }

  // Rooms marked as a kind of place, e.g. "job" or "eat/drink".
  marked(q) {
    const want = markers.CATEGORIES.filter((c) => c.toLowerCase() === q) ;
    const all = q === 'all shops';
    const names = all ? ['Shop', 'General shop', 'Player shop']
      : want.length ? want : markers.CATEGORIES.filter((c) => q.length > 2 && c.toLowerCase().includes(q));
    const found = [];
    if (!names.length) return { exact: false, found };
    for (const id of this.maps.keys()) {
      for (const [room, m] of [...this.marks(id), ...this.doors(id).filter((d) => d.mark).map((d) => [d.to.id, d.mark])]) {
        const label = [m.kind, m.icon].filter((n) => names.includes(n))[0];
        if (label) found.push({ room_id: room, label: [m.kind, m.icon].filter(Boolean).join(': '), kind: 'place' });
      }
    }
    // Shops with known stock count as shops whatever square they have.
    if (all) {
      const have = new Set(found.map((f) => f.room_id));
      for (const r of this.db.prepare('SELECT DISTINCT room_id FROM shop_items').all()) {
        if (!have.has(r.room_id)) found.push({ room_id: r.room_id, label: 'Shop', kind: 'place' });
      }
    }
    return { exact: all || want.length > 0, found };
  }

  mapData(id) {
    if (id === 0) return (this.sheet ||= layout(this));
    const info = this.maps.get(id);
    if (!info) return null;
    if (!this.shops) {
      const ids = (sql) => new Set(this.db.prepare(sql).all().map((r) => r.room_id));
      this.shops = ids('SELECT DISTINCT room_id FROM shop_items');
      this.traders = ids('SELECT DISTINCT n.room_id FROM npc_info n JOIN npc_items i ON i.npc_id = n.npc_id');
    }
    const rooms = [], links = [], drawn = new Set();
    const marks = this.marks(id);
    for (const r of this.rooms.values()) {
      if (r.map !== id) continue;
      rooms.push([r.id, r.x, r.y, r.name, r.type, this.shops.has(r.id) ? 'shop' : this.traders.has(r.id) ? 'trader' : '', marks.get(r.id) || null]);
      for (const [to, cmd] of this.exits.get(r.id) || []) {
        const t = this.rooms.get(to);
        const key = r.id < to ? r.id + to : to + r.id;
        // Long jumps (carriages and the like) would streak across the whole picture.
        if (!t || t.map !== id || drawn.has(key) || Math.hypot(t.x - r.x, t.y - r.y) > 90) continue;
        drawn.add(key);
        const compass = /^(?:(?:journey|walk) )?(n|s|e|w|ne|nw|se|sw)$/.test(cmd);
        const kind = !compass ? 'special' : r.type === 'outside' && t.type === 'outside' ? 'street' : 'door';
        links.push([r.x, r.y, t.x, t.y, kind]);
      }
    }
    for (const d of this.doors(id)) {
      // "entrance to the Mended Drum" is labelled "Mended Drum".
      // A way in that Quow did not paint is labelled with the name of the map behind it.
      const into = this.maps.get(d.to.map);
      const name = into.short || BUILDING[d.to.map] || (d.mark ? shortName(d.to.name) : into.name.replace(/^AM /, ''));
      // The post office's envelope is not in his key: its square is shown just as he drew it.
      const mark = d.to.map === 51 && d.mark ? { ...d.mark, icon: 'Post office' } : d.mark;
      rooms.push([d.to.id, d.x, d.y, d.to.name, 'inside', '', mark, name, d.to.map]);
      for (const from of [d.from, ...(d.also || [])]) links.push([from.x, from.y, d.x, d.y, 'door']);
    }
    return { ...info, rooms, links, towns: TOWNS[id] || [], tags: NUMBERED[id] || [], ...this.lettering(id) };
  }

  // Where to draw the character for a GMCP room.info message.
  locate(info) {
    const r = this.rooms.get(info.identifier);
    if (r) return { ...r, known: true };
    if (info.terrain && Number.isFinite(+info.tx) && Number.isFinite(+info.ty)) {
      return {
        id: info.identifier, map: TERRAIN_MAP, known: false, name: info.name,
        x: HUB_X + Math.floor(info.tx / SCALE), y: HUB_Y - Math.floor(info.ty / SCALE),
      };
    }
    return { id: info.identifier, map: null, x: 0, y: 0, name: info.name, known: false };
  }

  exitsFrom(id) { return (this.exits.get(id) || []).map(([to, cmd]) => ({ to, cmd })); }

  // Breadth-first search: fewest commands. Returns [{cmd, to}] or null.
  route(from, to) {
    if (from === to) return [];
    if (!this.rooms.has(from) || !this.rooms.has(to)) return null;
    const came = new Map([[from, null]]);
    const queue = [from];
    for (let i = 0; i < queue.length; i++) {
      for (const [next, cmd] of this.exits.get(queue[i]) || []) {
        if (came.has(next)) continue;
        came.set(next, [queue[i], cmd]);
        if (next === to) {
          const steps = [];
          for (let at = to; at !== from; at = came.get(at)[0]) steps.push({ cmd: came.get(at)[1], to: at });
          return steps.reverse();
        }
        queue.push(next);
      }
    }
    return null;
  }

  search(q, here, limit, shopsOnly) {
    const like = '%' + String(q).replace(/[\\%_]/g, '\\$&') + '%';
    const run = (sql) => this.db.prepare(sql + " LIMIT 200").all(like);
    // Picking a kind of place exactly gives only those places.
    const places = this.marked(String(q).trim().toLowerCase());
    let found = places.exact ? places.found : [
      ...places.found,
      ...run("SELECT room_id, room_short AS label, 'room' AS kind FROM rooms WHERE room_short LIKE ? ESCAPE '\\'"),
      ...run("SELECT room_id, npc_name AS label, 'npc' AS kind FROM npc_info WHERE npc_name LIKE ? ESCAPE '\\'"),
      ...run("SELECT room_id, item_name || ' (' || sale_price || ')' AS label, 'shop' AS kind FROM shop_items WHERE item_name LIKE ? ESCAPE '\\'"),
      ...run("SELECT n.room_id AS room_id, i.item_name || ' from ' || n.npc_name AS label, 'trader' AS kind FROM npc_items i JOIN npc_info n ON n.npc_id = i.npc_id WHERE i.item_name LIKE ? ESCAPE '\\'"),
    ];
    if (shopsOnly) found = found.filter((f) => f.kind === 'shop' || f.kind === 'trader');
    const dist = this.distances(here);
    return found
      .filter((f) => this.rooms.has(f.room_id))
      .map((f) => {
        const r = this.rooms.get(f.room_id);
        const sells = f.kind === 'place' ? this.db.prepare('SELECT item_name AS item FROM shop_items WHERE room_id = ? ORDER BY item_name').all(f.room_id).map((i) => i.item) : [];
        return { room: f.room_id, sells: sells.slice(0, 6).join(', ') + (sells.length > 6 ? ` and ${sells.length - 6} more` : ''), label: f.label, kind: f.kind, area: this.maps.get(r.map)?.name || '', where: r.name, steps: dist.has(f.room_id) ? dist.get(f.room_id) : null };
      })
      .sort((a, b) => (a.steps ?? 1e9) - (b.steps ?? 1e9) || a.label.localeCompare(b.label))
      .slice(0, limit || (places.exact ? 3000 : 60));
  }

  distances(from) {
    const d = new Map();
    if (!this.rooms.has(from)) return d;
    d.set(from, 0);
    const queue = [from];
    for (let i = 0; i < queue.length; i++) {
      for (const [next] of this.exits.get(queue[i]) || []) {
        if (!d.has(next)) { d.set(next, d.get(queue[i]) + 1); queue.push(next); }
      }
    }
    return d;
  }
}

module.exports = { WorldMap };
