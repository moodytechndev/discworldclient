'use strict';
// MUSHclient drew its text in Fixedsys, a Windows bitmap font that a browser cannot use.
// This reads the copy of it on this computer and makes a TrueType font out of its dots,
// one small square per dot. Nothing of the font is kept in this project.
const fs = require('fs');

const UNIT = 64; // font units to one dot: a 16 px font draws one dot to one pixel
const EM = 16 * UNIT;

// The first font in a .fon file, which is a small 16-bit program holding fonts as resources.
function fontResource(file) {
  const ne = file.readUInt32LE(0x3c);
  if (file.toString('latin1', ne, ne + 2) !== 'NE') throw new Error('not a .fon file');
  let at = ne + file.readUInt16LE(ne + 0x24);
  const shift = file.readUInt16LE(at);
  for (at += 2; file.readUInt16LE(at); ) {
    const type = file.readUInt16LE(at), count = file.readUInt16LE(at + 2);
    at += 8;
    if (type === 0x8008) return file.subarray(file.readUInt16LE(at) << shift);
    at += count * 12;
  }
  throw new Error('no font inside');
}

// Each character as a width and rows of dots.
function bitmaps(fnt) {
  const version = fnt.readUInt16LE(0), height = fnt.readUInt16LE(88), ascent = fnt.readUInt16LE(74);
  const first = fnt[95], last = fnt[96];
  const table = version >= 0x300 ? 148 : 118, entry = version >= 0x300 ? 6 : 4;
  const decode = new TextDecoder('windows-1252');
  const chars = [];
  for (let code = first; code <= last; code++) {
    const e = table + (code - first) * entry;
    const width = fnt.readUInt16LE(e), offset = entry === 6 ? fnt.readUInt32LE(e + 2) : fnt.readUInt16LE(e + 2);
    // Stored a byte-wide column at a time, each column from the top down.
    const rows = Array.from({ length: height }, (_, y) =>
      Array.from({ length: width }, (_, x) => (fnt[offset + (x >> 3) * height + y] >> (7 - (x & 7))) & 1));
    const point = decode.decode(Uint8Array.of(code)).codePointAt(0);
    // Printable characters only: the codes Windows leaves unused come out as controls.
    if (point >= 32 && !(point >= 127 && point < 160)) chars.push({ point, width, rows });
  }
  // A font lists its characters in Unicode order, which is not quite the order Windows stored them.
  return { height, ascent, chars: chars.sort((a, b) => a.point - b.point) };
}

// Runs of dots along a row, joined to the same run below so no seams show between them.
function boxes(rows, ascent) {
  const done = [];
  let open = new Map();
  rows.forEach((row, y) => {
    const next = new Map();
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue;
      let end = x;
      while (row[end]) end++;
      const key = x + ':' + end;
      const box = open.get(key) || { x0: x, x1: end, y0: y };
      box.y1 = y + 1;
      next.set(key, box);
      x = end;
    }
    for (const [key, box] of open) if (!next.has(key)) done.push(box);
    open = next;
  });
  return [...done, ...open.values()].map((b) => ({
    x0: b.x0 * UNIT, x1: b.x1 * UNIT, y0: (ascent - b.y1) * UNIT, y1: (ascent - b.y0) * UNIT,
  }));
}

const u16 = (...n) => { const b = Buffer.alloc(n.length * 2); n.forEach((v, i) => b.writeUInt16BE(v & 0xffff, i * 2)); return b; };
const u32 = (...n) => { const b = Buffer.alloc(n.length * 4); n.forEach((v, i) => b.writeUInt32BE(v >>> 0, i * 4)); return b; };
const pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
const sum = (b) => { const p = pad(b); let s = 0; for (let i = 0; i < p.length; i += 4) s = (s + p.readUInt32BE(i)) >>> 0; return s; };

// A glyph is one square outline for each box.
function glyph(list) {
  if (!list.length) return Buffer.alloc(0);
  const points = list.flatMap((b) => [[b.x0, b.y0], [b.x0, b.y1], [b.x1, b.y1], [b.x1, b.y0]]);
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  let px = 0, py = 0;
  const dx = points.map((p) => { const d = p[0] - px; px = p[0]; return d; });
  const dy = points.map((p) => { const d = p[1] - py; py = p[1]; return d; });
  return pad(Buffer.concat([
    u16(list.length, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)),
    u16(...list.map((_, i) => i * 4 + 3)), u16(0),
    Buffer.alloc(points.length, 1), // every point is on the outline, coordinates in full
    u16(...dx), u16(...dy),
  ]));
}

// The character map: runs of neighbouring characters, each a step away from its glyph number.
function cmap(chars) {
  const runs = [];
  chars.forEach((c, i) => {
    const id = i + 1, run = runs[runs.length - 1];
    if (run && c.point === run.end + 1 && id - c.point === run.delta) run.end = c.point;
    else runs.push({ start: c.point, end: c.point, delta: id - c.point });
  });
  runs.push({ start: 0xffff, end: 0xffff, delta: 1 });
  const n = runs.length, power = 2 ** Math.floor(Math.log2(n));
  const body = Buffer.concat([
    u16(n * 2, power * 2, Math.log2(power), (n - power) * 2),
    u16(...runs.map((r) => r.end), 0), u16(...runs.map((r) => r.start)), u16(...runs.map((r) => r.delta)), u16(...runs.map(() => 0)),
  ]);
  return Buffer.concat([u16(0, 1, 3, 1), u32(12), u16(4, body.length + 6, 0), body]);
}

function names(family) {
  const list = [[1, family], [2, 'Regular'], [4, family], [6, family]];
  const strings = list.map(([, text]) => Buffer.from(text, 'utf16le').swap16());
  let offset = 0;
  const records = list.map(([id], i) => {
    const record = u16(3, 1, 0x409, id, strings[i].length, offset);
    offset += strings[i].length;
    return record;
  });
  return Buffer.concat([u16(0, list.length, 6 + list.length * 12), ...records, ...strings]);
}

function truetype({ height, ascent, chars }, family) {
  const descent = height - ascent;
  const all = [{ width: chars[0].width, rows: [] }, ...chars];
  const glyphs = all.map((c) => glyph(boxes(c.rows, ascent)));
  const widest = Math.max(...all.map((c) => c.width)) * UNIT;
  const loca = [0];
  for (const g of glyphs) loca.push(loca[loca.length - 1] + g.length);
  const most = Math.max(...all.map((c) => boxes(c.rows, ascent).length));

  const os2 = Buffer.alloc(96);
  const put = (at, ...n) => u16(...n).copy(os2, at);
  put(0, 4, widest, 400, 5, 0);
  put(62, 0x40, chars[0].point, chars[chars.length - 1].point > 0xffff ? 0xffff : Math.max(...chars.map((c) => c.point)));
  put(68, ascent * UNIT, -descent * UNIT, 0, ascent * UNIT, descent * UNIT);
  os2.write('NONE', 58, 'latin1');
  os2[35] = 9; // monospaced

  const tables = {
    'OS/2': os2,
    cmap: cmap(chars),
    glyf: Buffer.concat(glyphs),
    head: Buffer.concat([u32(0x00010000, 0x00010000, 0, 0x5f0f3cf5), u16(3, EM), Buffer.alloc(16),
      u16(0, -descent * UNIT, widest, ascent * UNIT), u16(0, 8, 2, 1, 0)]),
    hhea: Buffer.concat([u32(0x00010000), u16(ascent * UNIT, -descent * UNIT, 0, widest, 0, 0, widest, 1, 0, 0, 0, 0, 0, 0, 0, all.length)]),
    hmtx: Buffer.concat(all.map((c) => u16(c.width * UNIT, 0))),
    loca: u32(...loca),
    maxp: Buffer.concat([u32(0x00010000), u16(all.length, most * 4, most, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0)]),
    name: names(family),
    post: Buffer.concat([u32(0x00030000, 0, 0, 1), Buffer.alloc(16)]),
  };
  // Each outline's left edge, as the outlines themselves have it.
  glyphs.forEach((g, i) => { if (g.length) tables.hmtx.writeInt16BE(g.readInt16BE(2), i * 4 + 2); });

  const tags = Object.keys(tables).sort();
  const power = 2 ** Math.floor(Math.log2(tags.length));
  let offset = 12 + tags.length * 16;
  const directory = tags.map((tag) => {
    const t = tables[tag];
    const record = Buffer.concat([Buffer.from(tag, 'latin1'), u32(sum(t), offset, t.length)]);
    offset += pad(t).length;
    return record;
  });
  const font = Buffer.concat([u32(0x00010000), u16(tags.length, power * 16, Math.log2(power), tags.length * 16 - power * 16),
    ...directory, ...tags.map((tag) => pad(tables[tag]))]);
  const head = directory[tags.indexOf('head')].readUInt32BE(8);
  font.writeUInt32BE((0xb1b0afba - sum(font)) >>> 0, head + 8);
  return font;
}

const fromFon = (file, family = 'Fixedsys') => truetype(bitmaps(fontResource(fs.readFileSync(file))), family);

module.exports = { fromFon, bitmaps, fontResource };
