'use strict';
// Quow paints what a place offers as a small coloured square with an icon. This reads those
// squares out of the pictures and names them from the colour key in the corner of am.png.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const COLOURS = {
  '008400': 'Garden/park', '008484': 'General shop', 'ff0000': 'Eat/drink', '844200': 'House',
  'ff00ff': 'Player shop', 'ffff00': 'Crafts', 'ff8442': 'Services', '00ff00': 'Shop',
  '00ffff': 'Temple', 'c6c6c6': 'Guild', '8484ff': 'Custom',
};
// The icons in the key, by row, left column then right. Each row is 10 pixels below the last.
const ICONS = [
  ['Food', 'Weapons'], ['Bar/alcohol', 'Armour'], ['Tools', 'Hats/wigs'], ['Pets', 'Clothes'],
  ['Flowers', 'Shoes'], ['Smithy', 'Jewellery'], ['Packs/boxes', 'Furniture'], ['Post office', 'T-shop'],
  ['Bank/changer', 'Language'], ['Job/mission', 'Stationer'],
];
const CATEGORIES = [...new Set([...Object.values(COLOURS), 'Player house', 'Club house', ...ICONS.flat()])];

// A small PNG reader: enough for palette, grey and RGB pictures.
function readPng(file) {
  const data = fs.readFileSync(file);
  let width, height, depth, type, palette, chunks = [];
  for (let i = 8; i < data.length;) {
    const size = data.readUInt32BE(i), name = data.toString('latin1', i + 4, i + 8);
    const body = data.subarray(i + 8, i + 8 + size);
    i += size + 12;
    if (name === 'IHDR') {
      width = body.readUInt32BE(0); height = body.readUInt32BE(4); depth = body[8]; type = body[9];
      if (body[12]) throw new Error('interlaced picture');
    } else if (name === 'PLTE') palette = body;
    else if (name === 'IDAT') chunks.push(body);
  }
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  const step = Math.max(1, (channels * depth) >> 3), line = Math.ceil((width * channels * depth) / 8);
  const raw = zlib.inflateSync(Buffer.concat(chunks));
  const out = Buffer.alloc(line * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (line + 1)];
    for (let x = 0; x < line; x++) {
      const at = y * line + x;
      const a = x >= step ? out[at - step] : 0, b = y ? out[at - line] : 0, c = x >= step && y ? out[at - line - step] : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[at] = (raw[y * (line + 1) + 1 + x] + add) & 255;
    }
  }
  // Colour of one pixel as 0xrrggbb; white outside the picture.
  const pixel = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return 0xffffff;
    if (type === 3 || type === 0) {
      const bit = x * depth;
      const v = (out[y * line + (bit >> 3)] >> (8 - depth - (bit % 8))) & ((1 << depth) - 1);
      if (type === 0) return Math.round((v * 255) / ((1 << depth) - 1)) * 0x010101;
      return (palette[v * 3] << 16) | (palette[v * 3 + 1] << 8) | palette[v * 3 + 2];
    }
    const i = y * line + x * channels;
    return (out[i] << 16) | (out[i + 1] << 8) | out[i + 2];
  };
  return { width, height, pixel };
}

const rgb = (p) => [p >> 16, (p >> 8) & 255, p & 255];
const hex = (p) => p.toString(16).padStart(6, '0');
const dark = (p) => rgb(p).every((v) => v < 60);
const pale = (p) => rgb(p).every((v) => v > 225);
const coloured = (p) => { const c = rgb(p); return Math.max(...c) - Math.min(...c) > 60 || hex(p) === 'c6c6c6'; };

// The shape of an icon: its dark pixels (and red ones, unless red is the background).
function shape(img, x, y, w, h, skip) {
  const points = [];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const p = img.pixel(x + i, y + j);
      if (hex(p) !== skip && (dark(p) || hex(p) === 'ff0000')) points.push([i, j]);
    }
  }
  if (!points.length) return null;
  const left = Math.min(...points.map((p) => p[0])), top = Math.min(...points.map((p) => p[1]));
  return new Set(points.map(([i, j]) => `${i - left},${j - top}`));
}

const likeness = (a, b) => { let both = 0; for (const p of a) if (b.has(p)) both++; return both / (a.size + b.size - both); };

function readKey(img) {
  const key = [];
  ICONS.forEach((row, n) => row.forEach((name, column) => {
    const s = shape(img, column ? 74 : 3, 87 + n * 10, 9, 9);
    if (s) key.push([name, s]);
  }));
  return key;
}

// The marker on the room at (x, y), or null. box is where the square sits in the picture.
function markerAt(img, x, y, key) {
  let left = 99, top = 99, right = -99, bottom = -99;
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      if (!coloured(img.pixel(x + dx, y + dy))) continue;
      left = Math.min(left, dx); right = Math.max(right, dx); top = Math.min(top, dy); bottom = Math.max(bottom, dy);
    }
  }
  const w = right - left + 1, h = bottom - top + 1;
  if (w < 6 || h < 6 || w > 10 || h > 10) return null;
  const box = [x + left, y + top, w, h];
  // Squares are filled to their corners; the circles used for ordinary rooms are not.
  const corners = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
  if (corners.filter(([i, j]) => pale(img.pixel(box[0] + i, box[1] + j))).length > 1) return null;

  const counts = {};
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const name = hex(img.pixel(box[0] + i, box[1] + j));
      if (COLOURS[name]) counts[name] = (counts[name] || 0) + 1;
    }
  }
  let main = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  // The colour at the corners is the background; red in the middle may be only the icon.
  const around = corners.map(([i, j]) => hex(img.pixel(box[0] + i, box[1] + j)));
  if (main === 'ff0000' && COLOURS[around[0]] && around.every((c) => c === around[0])) main = around[0];
  if (!main) return null;
  let kind = COLOURS[main];
  let icon = '';
  if (main === '844200' || main === 'ff00ff') {
    // A white P or C: told apart by the gap a C has in its right-hand side.
    let white = 0, rightSide = 0;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        if (!pale(img.pixel(box[0] + i, box[1] + j))) continue;
        white++;
        if (i >= w / 2 && j > 1 && j < h / 2 + 1) rightSide++;
      }
    }
    if (main === '844200' && white > 4) kind = rightSide ? 'Player house' : 'Club house';
  } else {
    const s = shape(img, box[0], box[1], w, h, main === 'ff0000' ? main : undefined);
    // The bank's icon is a yellow coin on the orange of the services.
    if (!s && main === 'ff8442') {
      for (let j = 2; j < h - 2; j++) for (let i = 2; i < w - 2; i++) if (hex(img.pixel(box[0] + i, box[1] + j)) === 'ffff00') icon = 'Bank/changer';
    }
    if (s) {
      const best = key.map(([name, k]) => [name, likeness(s, k)]).sort((a, b) => b[1] - a[1])[0];
      if (best && best[1] >= 0.7) icon = best[0];
    }
  }
  // Quow writes names across some squares, so without a known icon only the colours are used:
  // one for each quarter, read at the corners.
  const fill = around.map((c) => (COLOURS[c] ? c : main));
  return { kind, icon, box, fill };
}

// A first look can catch only part of a square. Looked at from its middle, all of it shows.
function whole(img, mark, key) {
  for (let n = 0; n < 2; n++) {
    const [x, y, w, h] = mark.box;
    const again = markerAt(img, x + (w >> 1), y + (h >> 1), key);
    if (!again || again.box.join() === mark.box.join()) break;
    mark = again;
  }
  return mark;
}

// Some buildings are painted on a map while their rooms are filed under another one (the Mended
// Drum, say). doorways are [{ from, to, dx, dy }]: an exit leaving the map, and its direction.
function readDoors(dir, file, rooms, doorways, key) {
  const found = [], taken = new Map();
  let img;
  try { img = readPng(path.join(dir, file)); } catch { return found; }
  for (const { from, to, dx, dy } of doorways) {
    for (let far = 8; far <= 18; far += 2) {
      // A slanting way lands between pixels: the picture is read at the nearest one.
      const seen = markerAt(img, Math.round(from.x + dx * far), Math.round(from.y + dy * far), key);
      if (!seen) continue;
      const mark = whole(img, seen, key);
      const x = mark.box[0] + (mark.box[2] >> 1), y = mark.box[1] + (mark.box[3] >> 1);
      // A square sitting on one of this map's own rooms belongs to that room.
      if (rooms.some((r) => Math.hypot(r.x - x, r.y - y) < 6)) continue;
      const had = taken.get(x + ',' + y);
      if (had) {
        // A second way into the same building gets its own line to the square.
        if (had.to.map !== to.map) continue;
        if (had.from !== from) (had.also ||= []).push(from);
        break;
      }
      const door = { from, to, x, y, mark, slant: !!(dx && dy) };
      taken.set(x + ',' + y, door);
      found.push(door);
      break;
    }
  }
  return found;
}

// Every marker on one map's picture, by room id.
function readMarkers(dir, file, rooms, key) {
  const found = new Map();
  let img;
  try { img = readPng(path.join(dir, file)); } catch { return found; }
  for (const r of rooms) {
    const m = markerAt(img, r.x, r.y, key);
    if (m) found.set(r.id, m);
  }
  return found;
}

const loadKey = (dir) => { try { return readKey(readPng(path.join(dir, 'am.png'))); } catch { return []; } };

module.exports = { readDoors, readMarkers, loadKey, readPng, CATEGORIES };
