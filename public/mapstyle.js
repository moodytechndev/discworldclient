'use strict';
// A redrawn map, built from the room positions and exits instead of the picture files.
const MapStyle = (() => {
  const STREET = /((?:[A-Z][\w'-]*(?: (?:of |the )?[A-Z][\w'-]*)*)? ?(?:Street|Road|Way|Lane|Alley|Square|Gate|Bridge|Avenue|Broadway|Plaza|Yard|Walk|Quay|Market|Park|Hill|Row)(?: of (?:the )?[A-Z][\w'-]*(?: [A-Z][\w'-]*)*)?)\b/;

  // One label per street name, placed on the middle room that carries it.
  // Each street's name, laid along its straight stretches.
  function prepare(data) {
    if (data.labels) return;
    const every = new RegExp(STREET.source, 'g'), at = new Map();
    for (const r of data.rooms) {
      if (r[4] !== 'outside') continue;
      // A junction is on every street it names.
      at.set(r[1] + ',' + r[2], [...r[3].matchAll(every)].map((m) => m[1].trim()));
    }
    const streets = new Map();
    for (const l of data.links) {
      if (l[4] !== 'street') continue;
      const one = at.get(l[0] + ',' + l[1]), two = at.get(l[2] + ',' + l[3]);
      for (const name of one || []) {
        if (!two?.includes(name)) continue;
        // Segments on the same straight line share a key and are joined up.
        let dx = l[2] - l[0], dy = l[3] - l[1];
        if (dx < 0 || (dx === 0 && dy < 0)) { dx = -dx; dy = -dy; }
        const length = Math.hypot(dx, dy), ux = dx / length, uy = dy / length;
        const key = [name, ux.toFixed(2), uy.toFixed(2), Math.round((l[1] * ux - l[0] * uy) / 4)].join('|');
        const from = l[0] * ux + l[1] * uy, to = l[2] * ux + l[3] * uy;
        if (!streets.has(key)) streets.set(key, { name, ux, uy, off: l[1] * ux - l[0] * uy, spans: [] });
        streets.get(key).spans.push([Math.min(from, to), Math.max(from, to)]);
      }
    }
    const runs = [];
    for (const line of streets.values()) {
      const joined = [];
      for (const [from, to] of line.spans.sort((p, q) => p[0] - q[0])) {
        const last = joined[joined.length - 1];
        if (last && from <= last[1] + 1) last[1] = Math.max(last[1], to);
        else joined.push([from, to]);
      }
      for (const [from, to] of joined) {
        const mid = (from + to) / 2;
        runs.push({ name: line.name, length: to - from, angle: Math.atan2(line.uy, line.ux),
          x: mid * line.ux - line.off * line.uy, y: mid * line.uy + line.off * line.ux });
      }
    }
    // Longest stretches first; a street is named again only well away from its last name.
    const named = [];
    for (const run of runs.sort((p, q) => q.length - p.length)) {
      if (!named.some((n) => n.name === run.name && Math.hypot(n.x - run.x, n.y - run.y) < 220)) named.push(run);
    }
    data.labels = named;
  }

  // Water, fields, rivers and long roads are not in the room data, so they are lifted
  // from the colours in the original pictures.
  const AREAS = [
    { colours: [[0xff, 0xff, 0xad]], fill: [226, 208, 122], edge: [176, 152, 70] },
    { colours: [[0x5a, 0x4a, 0x39]], fill: [150, 128, 100], edge: [105, 86, 62] },
    { colours: [[0xa5, 0xce, 0xf7], [0x84, 0xb5, 0xff], [0x73, 0xbd, 0xff], [0xbd, 0xff, 0xff]], fill: [146, 194, 226], edge: [72, 122, 160], ripple: [184, 218, 238] },
  ];
  const LINES = [
    { colours: [[0x00, 0x00, 0xff], [0x21, 0x5a, 0xad]], fill: [70, 138, 196] },
  ];
  const PARK = [0x00, 0x84, 0x00], POND = [0x00, 0x00, 0xff], FIELD = [0xff, 0xff, 0xad];
  const like = (d, i, c) => Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]) < 18;

  // Grows (want 1) or shrinks (want 0) a mask by r pixels, one direction at a time.
  function spread(mask, w, h, r, want) {
    for (const across of [true, false]) {
      const from = mask.slice(), lines = across ? h : w, length = across ? w : h;
      for (let n = 0; n < lines; n++) {
        const at = (i) => (across ? n * w + i : i * w + n);
        let last = -Infinity;
        for (let i = 0; i < length; i++) { if (from[at(i)] === want) last = i; if (i - last <= r) mask[at(i)] = want; }
        last = Infinity;
        for (let i = length - 1; i >= 0; i--) { if (from[at(i)] === want) last = i; if (last - i <= r) mask[at(i)] = want; }
      }
    }
  }

  // Keeps only long shapes, so icons and the colour keys are not copied.
  function longOnly(mask, w, h, least) {
    const seen = new Uint8Array(w * h), stack = [];
    for (let start = 0; start < w * h; start++) {
      if (!mask[start] || seen[start]) continue;
      const shape = [];
      let left = w, right = 0, top = h, bottom = 0;
      stack.push(start); seen[start] = 1;
      while (stack.length) {
        const i = stack.pop(), x = i % w, y = (i - x) / w;
        shape.push(i);
        left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx, ny = y + dy, n = ny * w + nx;
            if (nx >= 0 && ny >= 0 && nx < w && ny < h && mask[n] && !seen[n]) { seen[n] = 1; stack.push(n); }
          }
        }
      }
      if (Math.max(right - left, bottom - top) < least) for (const i of shape) mask[i] = 0;
    }
  }

  // The district key and shop lists have blue rules too. Water is drawn on the bare white of a
  // map: a blue bar with colour all round it, or a blue line that frames a box, is not water.
  function noKeys(mask, d, w, h) {
    const seen = new Uint8Array(w * h);
    for (let start = 0; start < w * h; start++) {
      if (!mask[start] || seen[start]) continue;
      const shape = [start];
      let left = w, right = 0, top = h, bottom = 0;
      seen[start] = 1;
      for (let k = 0; k < shape.length; k++) {
        const i = shape[k], x = i % w, y = (i - x) / w;
        left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy, n = ny * w + nx;
            if (nx >= 0 && ny >= 0 && nx < w && ny < h && mask[n] && !seen[n]) { seen[n] = 1; shape.push(n); }
          }
        }
      }
      if (Math.max(right - left, bottom - top) < 40) continue;
      let white = 0, around = 0, edge = 0;
      for (const i of shape) {
        const x = i % w, y = (i - x) / w;
        if (Math.min(x - left, right - x, y - top, bottom - y) <= 4) edge++;
        for (const [dx, dy] of [[0, -4], [0, 4], [-4, 0], [4, 0]]) {
          const n = (y + dy) * w + x + dx, k = n * 4;
          if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h || mask[n]) continue;
          around++;
          if (d[k + 3] < 50 || Math.min(d[k], d[k + 1], d[k + 2]) > 235) white++;
        }
      }
      const boxed = Math.min(right - left, bottom - top) >= 30 && edge >= shape.length * 0.97;
      if (boxed || white < around * 0.3) for (const i of shape) mask[i] = 0;
    }
  }

  // Quow draws these cities as circles with the region's roads running into them. They have no
  // rooms on the region's map, so they are drawn here. By map: name, and where on its picture.
  const CITIES = {
    45: [['Ankh-Morpork', 229, 408, 71], ['Sto-Lat', 406, 457, 25]],
    31: [['Djelibeybi', 959, 775, 38], ['Ephebe', 1133, 936, 38]],
  };
  function cities(ctx, data, sx, sy, scale, w, h) {
    for (const [name, x, y, r] of CITIES[data.id] || []) {
      // The short way in from each road end that stops at the wall.
      const ways = data.rooms.flatMap((room) => {
        const away = Math.hypot(room[1] - x, room[2] - y);
        return away <= r || away > r + 22 ? [] : [trail([[room[1], room[2]], [x + ((room[1] - x) * r) / away, y + ((room[2] - y) * r) / away]])];
      });
      WorldArt.trails(ctx, ways, [], sx, sy, scale, w, h);
      const cx = sx(x), cy = sy(y), round = r * scale;
      ctx.beginPath(); ctx.arc(cx, cy, round, 0, Math.PI * 2);
      ctx.fillStyle = '#dcc590'; ctx.fill();
      ctx.lineWidth = 4 * scale; ctx.strokeStyle = '#6a4a28'; ctx.stroke();
      // Towers along the wall.
      ctx.fillStyle = '#6a4a28';
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.3;
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * round, cy + Math.sin(a) * round, 4 * scale, 0, Math.PI * 2); ctx.fill();
      }
      const size = Math.max(10, Math.min(20, round / 3.6));
      ctx.font = `bold ${size}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(253,246,227,.92)'; ctx.strokeText(name, cx, cy - round * 0.3);
      ctx.fillStyle = '#5a1f0c'; ctx.fillText(name, cx, cy - round * 0.3);
    }
  }

  // The pink lines in the pictures are the journeys from place to place. Their middles are traced
  // out, so the dashed trail drawn for them takes the same bends here and on the world map.
  const JOURNEY = [0xff, 0x00, 0xff];
  // Only the regions draw journeys with it. A town using the same pink keeps a plain road.
  const REGIONS = new Set([31, 38, 45, 46]);

  // A town's own journey to somewhere off its map, and what the picture says about it. Quow signs
  // it with two letters, too few to be read with the rest of his lettering.
  const ONWARD = { 39: { says: ['To Ankh-Morpork', '4 journeys'], gate: [185, 222] } };

  // The journey as drawn, joined on to the gate it leaves by.
  function onward(gate, mask, w, h) {
    const lines = trace(mask, w, h);
    const [near] = lines.flatMap((l) => l.points).sort((a, b) => Math.hypot(a[0] - gate[0], a[1] - gate[1]) - Math.hypot(b[0] - gate[0], b[1] - gate[1]));
    return near ? [...lines, trail([near, gate])] : lines;
  }

  // Wears a mask down to lines one pixel wide (Zhang and Suen's thinning).
  function wear(mask, w, h) {
    let on = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (mask[y * w + x]) on.push(y * w + x);
    const ring = [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1]; // Clockwise from north.
    for (let changed = true; changed;) {
      changed = false;
      for (const turn of [0, 1]) {
        const gone = [];
        for (const i of on) {
          const p = ring.map((d) => mask[i + d]);
          let n = 0, steps = 0;
          for (let k = 0; k < 8; k++) { n += p[k]; if (!p[k] && p[(k + 1) % 8]) steps++; }
          if (n < 2 || n > 6 || steps !== 1) continue;
          const [N, , E, , S, , W] = p;
          if (turn ? (N && E && W) || (N && S && W) : (N && E && S) || (E && S && W)) continue;
          gone.push(i);
        }
        for (const i of gone) mask[i] = 0;
        if (gone.length) { changed = true; on = on.filter((i) => mask[i]); }
      }
    }
    return on;
  }

  // Fewer points for the same line.
  function straighten(points, slack) {
    if (points.length < 3) return points;
    const [ax, ay] = points[0], [bx, by] = points[points.length - 1], length = Math.hypot(bx - ax, by - ay);
    let far = 0, split = 0;
    for (let i = 1; i < points.length - 1; i++) {
      const [x, y] = points[i];
      const off = length ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length : Math.hypot(x - ax, y - ay);
      if (off > far) { far = off; split = i; }
    }
    if (far <= slack) return [points[0], points[points.length - 1]];
    return [...straighten(points.slice(0, split + 1), slack).slice(0, -1), ...straighten(points.slice(split), slack)];
  }

  const trail = (points) => {
    const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
    return { points, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
  };

  function journeys(data, mask, w, h) {
    // Rooms standing on a journey. Their rings are filled in, so the line runs through them.
    const stands = (x, y) => {
      for (let j = y - 8; j <= y + 8; j++) for (let i = x - 8; i <= x + 8; i++) if (i >= 0 && j >= 0 && i < w && j < h && mask[j * w + i]) return true;
      return false;
    };
    const on = data.rooms.filter((r) => stands(r[1], r[2])), at = new Set(on.map((r) => r[1] + ',' + r[2]));
    for (const r of on) {
      for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y <= 36 && r[1] + x >= 0 && r[2] + y >= 0 && r[1] + x < w && r[2] + y < h) mask[(r[2] + y) * w + r[1] + x] = 1;
    }
    // The trail stands in for the straight lines between those rooms.
    for (const l of data.links) if (at.has(l[0] + ',' + l[1]) && at.has(l[2] + ',' + l[3])) l[4] = 'journey';

    return trace(mask, w, h);
  }

  // A mask of lines, worn thin and followed from end to end.
  function trace(mask, w, h) {
    // A line running off the picture stops one short of its edge.
    for (let x = 0; x < w; x++) mask[x] = mask[(h - 1) * w + x] = 0;
    for (let y = 0; y < h; y++) mask[y * w] = mask[y * w + w - 1] = 0;
    // Small rings left by circles are filled, or the line would loop round them.
    const seen = new Uint8Array(w * h);
    for (let start = 0; start < w * h; start++) {
      if (mask[start] || seen[start]) continue;
      const hole = [start];
      seen[start] = 1;
      for (let k = 0; k < hole.length; k++) {
        const i = hole[k], x = i % w;
        for (const n of [i - w, i + w, x ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
          if (n >= 0 && n < w * h && !mask[n] && !seen[n]) { seen[n] = 1; hole.push(n); }
        }
      }
      if (hole.length < 150) for (const i of hole) mask[i] = 1;
    }
    const pixels = wear(mask, w, h);
    const ways = new Map(pixels.map((i) => {
      const next = [-w, 1, w, -1].filter((d) => mask[i + d]);
      // A corner counts only where there is no square way round it.
      for (const [d, a, b] of [[-w + 1, -w, 1], [w + 1, w, 1], [w - 1, w, -1], [-w - 1, -w, -1]]) if (mask[i + d] && !mask[i + a] && !mask[i + b]) next.push(d);
      return [i, next.map((d) => i + d)];
    }));
    const used = new Set(), key = (a, b) => (a < b ? a + ':' + b : b + ':' + a), lines = [];
    for (const start of pixels.sort((a, b) => (ways.get(a).length === 2) - (ways.get(b).length === 2))) {
      for (const first of ways.get(start)) {
        if (used.has(key(start, first))) continue;
        const line = [start];
        for (let from = start, to = first; to !== undefined;) {
          used.add(key(from, to)); line.push(to);
          const next = ways.get(to).length === 2 ? ways.get(to).find((n) => n !== from && !used.has(key(to, n))) : undefined;
          from = to; to = next;
        }
        // Stubs left over from the wearing down.
        const ends = [ways.get(line[0]).length, ways.get(line[line.length - 1]).length];
        if (line.length < 9 && ends.includes(1)) continue;
        lines.push(trail(straighten(line.map((i) => [i % w, Math.floor(i / w)]), 1.6)));
      }
    }
    return lines;
  }

  // A region's rivers as lines, for the world map.
  function streams(data, mask, w, h) {
    // Rooms ringed in blue are pools, not river.
    for (const r of data.ponds) {
      for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) mask[(r[2] + y) * w + r[1] + x] = 0;
    }
    // Bridges break the line: the two sides are joined up under them.
    spread(mask, w, h, 7, 1);
    spread(mask, w, h, 7, 0);
    longOnly(mask, w, h, 60);
    return trace(mask, w, h).map((line) => line.points);
  }

  // Boats need water under them. Where a region's picture draws them just off its river, a harbour
  // basin is cut from the river to take them all in. Each basin is a list of strokes to the water.
  function basins(data) {
    const points = data.streams.flatMap((line) => line.flatMap(([x, y], i) => {
      if (!i) return [[x, y]];
      const [ax, ay] = line[i - 1], bits = Math.ceil(Math.hypot(x - ax, y - ay) / 4) || 1;
      return Array.from({ length: bits }, (_, k) => [ax + ((x - ax) * (k + 1)) / bits, ay + ((y - ay) * (k + 1)) / bits]);
    }));
    return (data.ships || []).flatMap(([x, y]) => {
      let near = null, far = 70;
      for (const [px, py] of points) {
        const d = Math.hypot(px - x, py - y);
        if (d < far) { far = d; near = [px, py]; }
      }
      // It stops a little short of the river's middle, so its round end does not bulge out beyond.
      const short = near ? Math.min(12, far) / far : 0;
      return near ? [[x, y + 4, near[0] + (x - near[0]) * short, near[1] + (y - near[1]) * short]] : [];
    });
  }

  // The Oasis is a grid of rooms. It is drawn as what it is: green ground, water, palms and tents.
  const OASIS = /of the Oasis$/i;
  function oasis(ctx, rooms, tents, sx, sy) {
    const xs = rooms.map((r) => sx(r[1])), ys = rooms.map((r) => sy(r[2]));
    const left = Math.min(...xs), top = Math.min(...ys), wide = Math.max(...xs) - left, tall = Math.max(...ys) - top;
    const cell = wide / 5, cx = left + wide / 2, cy = top + tall / 2;
    const chance = (n, k) => { const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    // An uneven round shape, the same every time it is drawn.
    const blob = (x, y, rx, ry, rough, seed) => {
      const points = Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2, out = 1 + (chance(i, seed) - 0.5) * rough;
        return [x + Math.cos(a) * rx * out, y + Math.sin(a) * ry * out];
      });
      const mid = (i) => [(points[i][0] + points[(i + 1) % 14][0]) / 2, (points[i][1] + points[(i + 1) % 14][1]) / 2];
      ctx.beginPath();
      ctx.moveTo(...mid(13));
      for (let i = 0; i < 14; i++) ctx.quadraticCurveTo(...points[i], ...mid(i));
      ctx.closePath();
    };
    const fill = (colour) => { ctx.fillStyle = colour; ctx.fill(); };
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    blob(cx, cy, wide * 0.78, tall * 0.7, 0.2, 1); fill('rgba(190,196,112,.45)');
    blob(cx, cy, wide * 0.66, tall * 0.6, 0.16, 2); fill('#b4c473');
    blob(cx - wide * 0.02, cy + tall * 0.05, wide * 0.21, tall * 0.15, 0.3, 3); fill('#e8d9a0');
    blob(cx - wide * 0.02, cy + tall * 0.05, wide * 0.17, tall * 0.115, 0.3, 3); fill('#86bcd9');
    ctx.strokeStyle = '#4f7f99'; ctx.lineWidth = Math.max(1, cell * 0.04); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.7)';
    ctx.beginPath();
    for (const [x, y] of [[-0.11, 0.02], [0.01, 0.06], [-0.07, 0.1]]) {
      ctx.moveTo(cx + x * wide, cy + y * tall); ctx.lineTo(cx + (x + 0.07) * wide, cy + y * tall);
    }
    ctx.stroke();
    const palm = (x, y, size, n) => {
      const lean = (chance(n, 5) - 0.5) * size * 0.5, hx = x + lean, hy = y - size * 0.7;
      ctx.fillStyle = 'rgba(60,70,20,.25)';
      ctx.beginPath(); ctx.ellipse(x + size * 0.15, y, size * 0.28, size * 0.09, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a5530'; ctx.lineWidth = Math.max(1, size * 0.11);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x, y - size * 0.45, hx, hy); ctx.stroke();
      ctx.strokeStyle = n % 2 ? '#3f7a34' : '#528c3a'; ctx.lineWidth = Math.max(1, size * 0.1);
      for (const [dx, dy] of [[-0.45, 0.08], [-0.3, -0.22], [0.02, -0.32], [0.33, -0.2], [0.45, 0.1]]) {
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx + dx * size * 0.6, hy + (dy - 0.2) * size * 0.6, hx + dx * size, hy + dy * size); ctx.stroke();
      }
    };
    // Palms stand between the rooms, clear of the water, the furthest drawn first.
    let n = 0;
    for (let row = -1; row < 8; row++) {
      for (let col = -1; col < 6; col++) {
        n++;
        const x = left + (col + 0.5 + (chance(n, 1) - 0.5) * 0.5) * cell, y = top + (row + 0.5 + (chance(n, 2) - 0.5) * 0.5) * cell;
        const out = Math.hypot((x - cx) / (wide * 0.62), (y - cy) / (tall * 0.56));
        const water = Math.hypot((x - cx) / (wide * 0.34), (y - cy) / (tall * 0.3));
        if (out > 1 || water < 1 || chance(n, 3) < 0.45) continue;
        palm(x, y, cell * (0.75 + chance(n, 4) * 0.35), n);
      }
    }
    ctx.fillStyle = 'rgba(122,96,48,.75)';
    for (const r of rooms) { ctx.beginPath(); ctx.arc(sx(r[1]), sy(r[2]), Math.max(1, cell * 0.08), 0, Math.PI * 2); ctx.fill(); }
    tents.forEach((r, i) => {
      const x = sx(r[1]), y = sy(r[2]);
      const half = cell * 0.36, colour = ['#b5462f', '#3f6f9f', '#8a5a9a', '#c07a28'][i % 4];
      const side = (points, shade) => {
        ctx.beginPath(); points.forEach(([px, py], k) => ctx[k ? 'lineTo' : 'moveTo'](px, py)); ctx.closePath();
        fill(shade); ctx.strokeStyle = '#4a3010'; ctx.lineWidth = Math.max(1, cell * 0.03); ctx.stroke();
      };
      side([[x - half, y + half * 0.7], [x, y - half], [x + half, y + half * 0.7]], '#f0e2bc');
      side([[x - half * 0.34, y + half * 0.7], [x, y - half], [x + half * 0.34, y + half * 0.7]], colour);
    });
    ctx.restore();
  }

  // Fields of corn: one patch of gold under the rooms in them, in rows.
  function corn(ctx, rooms, sx, sy, scale) {
    const round = (grow) => {
      ctx.beginPath();
      for (const r of rooms) {
        const x = sx(r[1]), y = sy(r[2]);
        ctx.moveTo(x + grow * scale, y);
        ctx.arc(x, y, grow * scale, 0, Math.PI * 2);
      }
    };
    ctx.save();
    round(15); ctx.fillStyle = '#b89a3c'; ctx.fill();
    round(14); ctx.fillStyle = '#ead372'; ctx.fill();
    ctx.strokeStyle = 'rgba(150,115,30,.75)'; ctx.lineWidth = Math.max(0.6, 0.8 * scale); ctx.lineCap = 'round';
    ctx.beginPath();
    for (const r of rooms) {
      for (let dx = -7; dx <= 7; dx += 7) {
        for (let dy = -5; dy <= 5; dy += 10) {
          const x = sx(r[1] + dx * 0.9), y = sy(r[2] + dy * 0.9);
          ctx.moveTo(x, y + 3 * scale); ctx.lineTo(x, y - 3 * scale);
          ctx.moveTo(x - 1.6 * scale, y - 2 * scale); ctx.lineTo(x, y - 0.5 * scale); ctx.lineTo(x + 1.6 * scale, y - 2 * scale);
        }
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // Quow lists the Oasis's tents off to one side. Each is pitched beside the room you enter it
  // from: [x, y] of that room on the picture, by the name of the tent.
  const TENTS = {
    'dark and dusty tent': [635, 1025], "toymaker's tent": [649, 1025], 'bread and water cafeteria': [621, 1039],
    'turban stall': [663, 1039], 'tent of worship': [635, 1053], 'second hand goods tent': [649, 1067],
    'fig stall': [621, 1081], "the zoologist's tent": [663, 1081], 'art gallery tent': [649, 1095],
  };
  function pitch(data) {
    data.tents = new Set();
    for (const r of data.rooms) {
      const door = data.id === 31 && TENTS[r[3]];
      if (!door) continue;
      r[1] = door[0] + 7;
      r[2] = door[1] - 7;
      data.tents.add(r[0]);
    }
  }

  function scenery(data, image) {
    if (data.scenery !== undefined) return;
    data.scenery = null;
    data.journeys = [];
    data.parks = [];
    data.ponds = [];
    const w = image.naturalWidth, h = image.naturalHeight;
    if (!w) return;
    const layer = document.createElement('canvas');
    layer.width = w; layer.height = h;
    const c = layer.getContext('2d', { willReadFrequently: true });
    c.drawImage(image, 0, 0);
    const d = c.getImageData(0, 0, w, h).data;

    // Rooms ringed in one colour in the picture: green for gardens, blue for water.
    const ringed = (colour) => data.rooms.filter((r) => {
      if (r[4] === 'inside') return false;
      let n = 0;
      for (let y = r[2] - 6; y <= r[2] + 6; y++) {
        for (let x = r[1] - 6; x <= r[1] + 6; x++) {
          if (x >= 0 && y >= 0 && x < w && y < h && like(d, (y * w + x) * 4, colour)) n++;
        }
      }
      return n >= 14;
    });
    data.parks = ringed(PARK);
    data.ponds = ringed(POND);
    data.fields = REGIONS.has(data.id) ? ringed(FIELD) : [];
    data.streams = [];
    pitch(data);

    const out = c.createImageData(w, h);
    const put = (i, rgb) => { out.data.set(rgb, i * 4); out.data[i * 4 + 3] = 255; };
    const maskOf = (colours) => {
      const mask = new Uint8Array(w * h);
      let found = 0;
      for (let i = 0; i < w * h; i++) if (colours.some((col) => like(d, i * 4, col))) { mask[i] = 1; found++; }
      return found < 100 ? null : mask;
    };

    for (const area of AREAS) {
      const mask = maskOf(area.colours);
      if (!mask) continue;
      // Close the holes left by the lines and room circles drawn across the area.
      spread(mask, w, h, 5, 1);
      spread(mask, w, h, 5, 0);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (!mask[i]) continue;
          const edge = (x > 0 && !mask[i - 1]) || (x < w - 1 && !mask[i + 1]) || (y > 0 && !mask[i - w]) || (y < h - 1 && !mask[i + w]);
          const ripple = area.ripple && !edge && y % 9 === 4 && (x + y * 3) % 23 < 6;
          put(i, edge ? area.edge : ripple ? area.ripple : area.fill);
        }
      }
    }
    const pink = maskOf([JOURNEY]);
    if (pink && !data.walled) {
      longOnly(pink, w, h, 40);
      if (REGIONS.has(data.id)) data.journeys = journeys(data, pink, w, h);
      else if (ONWARD[data.id]) data.onward = onward(ONWARD[data.id].gate, pink, w, h);
      else {
        spread(pink, w, h, 1, 1);
        for (let i = 0; i < w * h; i++) if (pink[i]) put(i, [150, 112, 66]);
      }
    }
    for (const line of data.walled ? [] : LINES) {
      const mask = maskOf(line.colours);
      if (!mask) continue;
      noKeys(mask, d, w, h);
      if (REGIONS.has(data.id)) data.streams = streams(data, mask.slice(), w, h);
      data.basins = basins(data);
      longOnly(mask, w, h, 40);
      spread(mask, w, h, 1, 1);
      for (let i = 0; i < w * h; i++) if (mask[i]) put(i, line.fill);
    }
    c.putImageData(out, 0, 0);
    data.scenery = layer;
  }

  function paper(ctx, sx, sy, z, w, h) {
    ctx.fillStyle = '#e9dcb8';
    ctx.fillRect(0, 0, w, h);
    // A faint grid, like an old survey map.
    ctx.strokeStyle = 'rgba(120,95,50,.13)'; ctx.lineWidth = 1;
    let step = 56 * z;
    while (step < 24) step *= 4;
    ctx.beginPath();
    for (let x = ((sx(0) % step) + step) % step; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = ((sy(0) % step) + step) % step; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  }

  // Little buildings in place of the flat squares, drawn with the same pen and washes as the
  // world map. Towns, villages and country have them; the inside of a building stays a floor plan.
  // Pumpkin Town, the farmsteads and Copperhead are villages, though most of their rooms are under a roof.
  const VILLAGES = new Set([37, 48, 59]);
  // The PK arena and the Citadel have open rooms, but each is one great building.
  const ENCLOSED = new Set([50, 60]);
  const PEN = '#5a381c';
  // Thin washes of the colours in Quow's key, so a place still says what it is.
  const ROOF = { house: '#bd8b55', tavern: '#c0735a', shop: '#a2ad6e', general: '#7fa79a', player: '#b5829c',
    stall: '#a2ad6e', civic: '#d9a063', workshop: '#dbbd63', temple: '#93b8b8', guild: '#b0a592', shed: '#c9ae78', palace: '#b47463', university: '#9a80a4' };
  function buildingKind(r) {
    const name = r[7] || '', mark = r[6]?.kind || '';
    if (name === 'Unseen University') return 'university';
    if (/Palace Guard/.test(name)) return 'guild';
    if (/Palace$|Patrician/.test(name)) return 'palace';
    if (/temple|altar|cathedral/i.test(name) || mark === 'Temple') return 'temple';
    if (/Guild/.test(name) || mark === 'Guild') return 'guild';
    if (mark === 'Garden/park') return 'garden';
    // A market stall is a canopy on two posts, not a house.
    if (/\bstall\b/i.test(r[3]) && (r[5] === 'shop' || /shop|Eat|Crafts|Services/i.test(mark))) return 'stall';
    // Someone selling in the open air has a stall, not a shop front.
    if (!r[8] && r[4] === 'outside' && r[5] === 'shop' && (!mark || mark === 'Shop')) return 'stall';
    // Mine workings are coloured like houses.
    if (mark === 'House' && /\b(tunnel|mineshaft|intersection)\b/i.test(r[3])) return null;
    if (mark === 'Eat/drink') return 'tavern';
    if (mark === 'General shop') return 'general';
    if (mark === 'Player shop') return 'player';
    if (mark === 'Shop' || (!mark && r[5] === 'shop')) return 'shop';
    if (mark === 'Services') return 'civic';
    if (mark === 'Crafts') return 'workshop';
    if (mark) return 'house';
    return r[8] || r[4] === 'inside' ? 'shed' : null;
  }

  // What kind of way runs through a room, as far as its name tells.
  function wayOf(name) {
    if (/\b(under|underneath|below|beneath|near|beside|junction|intersection|approaching|outside|before|towards?|leading|(west|east|north|south) of)\b/i.test(name)) return null;
    if (/\bbridge\b(?! (street|lane|road|way))/i.test(name)) return 'bridge';
    if (/\b(pier|jetty|wharf|boardwalk|landing stage)\b/i.test(name)) return 'planks';
    if (/\b(docks?|quay)\b/i.test(name) && !/\b(road|street|walk|way|lane|avenue)\b/i.test(name)) return 'planks';
    if (/\b(steps|stairs|stairway)\b/i.test(name)) return 'steps';
    if (/^(an? |the )?((city|town) )?walls?$|^(on |atop |on top of )(the )?(city |town )?walls?\b|\bcity walls? (north|south|east|west)\b/i.test(name)) return 'wall';
    if (/\b(track|trail|footpath|path)\b/i.test(name) && !/\b(road|street)\b/i.test(name)) return 'dirt';
    return null;
  }

  // Where the picture has water, so a street laid across it can be given a bridge.
  function waterOf(data) {
    const layer = data.scenery;
    if (!layer) return () => 0;
    const { data: d } = layer.getContext('2d').getImageData(0, 0, layer.width, layer.height), w = layer.width, h = layer.height;
    const at = (x, y, colour) => {
      const i = (Math.round(y) * w + Math.round(x)) * 4;
      return x >= 0 && y >= 0 && x < w && y < h && d[i + 3] > 200 && like(d, i, colour);
    };
    // 2 for open water or a harbour, 1 for the thin line of a stream.
    return (x, y) => (AREAS[2].fill && [AREAS[2].fill, AREAS[2].ripple, AREAS[2].edge].some((c) => at(x, y, c)) ? 2 : at(x, y, LINES[0].fill) ? 1 : 0);
  }

  // The stretches of each kind, worked out once. A named room claims half of each way out of it.
  function ways(data) {
    if (data.ways) return data.ways;
    const found = { bridge: [], planks: [], steps: [], wall: [], dirt: [] }, named = new Map(), water = waterOf(data);
    // Park paths are a lattice already drawn thin: tracks over them would be a tangle.
    const park = new Set((data.parks || []).map((r) => r[1] + ',' + r[2]));
    for (const r of data.rooms) {
      let kind = r[4] === 'outside' && !r[8] && wayOf(r[3]);
      if (kind === 'dirt' && park.has(r[1] + ',' + r[2])) kind = null;
      if (kind) named.set(r[1] + ',' + r[2], kind);
    }
    for (const [x1, y1, x2, y2, link] of data.links) {
      if (link !== 'street' && link !== 'journey') continue;
      const long = Math.hypot(x2 - x1, y2 - y1);
      if (!long || long > 40) continue;
      // Water under the middle and on both sides of it is water being crossed, not followed.
      const nx = (-(y2 - y1) / long) * 8, ny = ((x2 - x1) / long) * 8;
      const over = [0.3, 0.5, 0.7].filter((t) => {
        const x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t, middle = water(x, y);
        return middle === 1 || (middle === 2 && water(x + nx, y + ny) === 2 && water(x - nx, y - ny) === 2);
      }).length;
      const a = named.get(x1 + ',' + y1), b = named.get(x2 + ',' + y2), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      if (over && a !== 'planks' && b !== 'planks') { found.bridge.push([x1, y1, x2, y2]); continue; }
      if (a && a === b) { found[a].push([x1, y1, x2, y2]); continue; }
      if (a) found[a].push([x1, y1, mx, my]);
      if (b) found[b].push([mx, my, x2, y2]);
    }
    return (data.ways = found);
  }

  function drawWays(ctx, data, sx, sy, z, seen) {
    const found = ways(data);
    const along = (list, draw) => {
      for (const [a, b, c, d] of list) {
        const x = sx(a), y = sy(b), ex = sx(c), ey = sy(d);
        if (!seen(x, y) && !seen(ex, ey)) continue;
        const long = Math.hypot(ex - x, ey - y);
        ctx.save();
        ctx.translate(x, y); ctx.rotate(Math.atan2(ey - y, ex - x));
        draw(long);
        ctx.restore();
      }
    };
    const band = (long, wide, colour, from = 0) => { ctx.fillStyle = colour; ctx.fillRect(from, -wide * z / 2, long - from * 2, wide * z); };
    // Marks at even steps along a stretch.
    const every = (long, step, mark) => { for (let i = step * z / 2; i < long; i += step * z) mark(i); };
    // On the region's own map the country ways are already dotted in.
    if (!data.trailed) {
      along(found.dirt, (long) => {
        band(long, 7.2, '#a58a58');
        band(long, 5, '#d5bd8b');
        ctx.strokeStyle = '#a08452'; ctx.lineWidth = z * 0.7; ctx.setLineDash([2.4 * z, 2.2 * z]);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(long, 0); ctx.stroke();
      });
    }
    along(found.planks, (long) => {
      band(long, 8, '#6b4a2a');
      band(long, 6.4, '#bd935d');
      ctx.fillStyle = '#7a5632';
      every(long, 2.6, (i) => ctx.fillRect(i, -3.2 * z, Math.max(0.6, z * 0.5), 6.4 * z));
      ctx.fillStyle = '#4e3418';
      every(long, 9, (i) => { for (const side of [-4, 4]) { ctx.beginPath(); ctx.arc(i, side * z, 1.1 * z, 0, Math.PI * 2); ctx.fill(); } });
    });
    along(found.steps, (long) => {
      band(long, 7.2, '#8a7349');
      band(long, 5.6, '#e6d6ac');
      ctx.fillStyle = '#8a7349';
      every(long, 2.2, (i) => ctx.fillRect(i, -3 * z, Math.max(0.7, z * 0.7), 6 * z));
    });
    along(found.wall, (long) => {
      band(long, 11, '#6b5636');
      band(long, 9.4, '#cdb98e');
      band(long, 4.4, '#e3d2a6');
      every(long, 4.6, (i) => {
        for (const side of [-6.4, 4.4]) {
          ctx.fillStyle = '#dcc596'; ctx.fillRect(i - z, side * z, 2.2 * z, 2 * z);
          ctx.strokeStyle = '#6b5636'; ctx.lineWidth = z * 0.5; ctx.strokeRect(i - z, side * z, 2.2 * z, 2 * z);
        }
      });
    });
    along(found.bridge, (long) => {
      // Its shadow on the water, the deck, and a stone parapet with posts down each side.
      ctx.fillStyle = 'rgba(40,62,86,.28)'; ctx.fillRect(0, -3 * z, long, 9 * z);
      band(long, 9, '#6b5636');
      band(long, 7.6, '#c6ae80');
      band(long, 4.6, '#efe3c2');
      ctx.fillStyle = 'rgba(138,115,73,.55)';
      every(long, 3, (i) => ctx.fillRect(i, -2.3 * z, Math.max(0.5, z * 0.35), 4.6 * z));
      ctx.fillStyle = '#e3d2a6'; ctx.strokeStyle = '#6b5636'; ctx.lineWidth = z * 0.5;
      every(long, 6, (i) => { for (const side of [-5, 2.8]) { ctx.fillRect(i - z, side * z, 2.2 * z, 2.2 * z); ctx.strokeRect(i - z, side * z, 2.2 * z, 2.2 * z); } });
    });
  }

  // A gatehouse is many rooms on the map, floor beside floor, but it is one great building in
  // the city wall with the road running through it.
  function gatehouses(data) {
    let groups = [];
    for (const r of data.rooms) {
      if (r[8] || !/\bgatehouse\b/i.test(r[3])) continue;
      const near = groups.filter((g) => g.some((o) => Math.abs(o[1] - r[1]) <= 30 && Math.abs(o[2] - r[2]) <= 30));
      groups = [...groups.filter((g) => !near.includes(g)), [r, ...near.flat()]];
    }
    return groups.filter((g) => g.length > 3).map((g) => {
      const xs = g.map((r) => r[1]), ys = g.map((r) => r[2]);
      const box = [Math.min(...xs) - 7, Math.min(...ys) - 7, Math.max(...xs) + 7, Math.max(...ys) + 7];
      // Its two ground floors face each other across the road.
      const floors = g.filter((r) => /^ground floor/i.test(r[3]));
      const level = floors.length > 1 && floors[0][1] === floors[1][1], axis = level ? 2 : 1;
      const road = floors.length ? floors.reduce((sum, r) => sum + r[axis], 0) / floors.length : (box[axis - 1] + box[axis + 1]) / 2;
      const inside = (r) => r[1] >= box[0] && r[1] <= box[2] && r[2] >= box[1] && r[2] <= box[3];
      const gate = data.rooms.find((r) => /^\w+ Gate$/.test(r[3]) && inside(r));
      return { box, level, road, inside, name: gate ? gate[3] : '' };
    });
  }

  // Places of many rooms that are one great building, known by their rooms' names.
  const HALLS = [
    { name: "Warriors' Guild", rooms: /^(Warriors' Guild\b|Hall of Heroes$)/, roof: ['#c2b7a2', '#a89d89', '#968b78'] },
    { name: 'Job Market', rooms: /\bJob Market\b/, roof: ['#dfa96c', '#c68f55', '#b27f49'] },
  ];
  function halls(data) {
    return HALLS.flatMap((h) => {
      const own = data.rooms.filter((r) => !r[8] && h.rooms.test(r[3]));
      // Rooms of the same name across town are some other place.
      const g = own.filter((r) => Math.abs(r[1] - own[0][1]) <= 40 && Math.abs(r[2] - own[0][2]) <= 40);
      if (g.length < 3) return [];
      const xs = g.map((r) => r[1]), ys = g.map((r) => r[2]);
      const box = [Math.min(...xs) - 6, Math.min(...ys) - 6, Math.max(...xs) + 6, Math.max(...ys) + 4];
      const inside = (r) => r[1] >= box[0] && r[1] <= box[2] && r[2] >= box[1] && r[2] <= box[3];
      return [{ box, inside, name: h.name, hall: h }];
    });
  }

  function hall(ctx, g, sx, sy, u) {
    const x0 = sx(g.box[0]), y0 = sy(g.box[1]), x1 = sx(g.box[2]), y1 = sy(g.box[3]);
    const wide = x1 - x0, face = (y1 - y0) * 0.42, eave = y1 - face, [light, mid, dark] = g.hall.roof;
    ctx.lineWidth = Math.max(0.8, u * 0.4); ctx.strokeStyle = PEN; ctx.lineJoin = ctx.lineCap = 'round';
    const shape = (points, fill) => {
      ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill(); ctx.stroke();
    };
    const box = (x, y, w, h, fill) => shape([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill);
    ctx.fillStyle = 'rgba(112,74,40,.22)'; ctx.fillRect(x0 + 3 * u, y0 + 3 * u, wide, y1 - y0);
    // The front wall, with a great door and a row of windows either side.
    box(x0, eave, wide, face, '#e6d3a4');
    const door = Math.min(7 * u, wide * 0.24), mx = (x0 + x1) / 2;
    ctx.beginPath();
    ctx.moveTo(mx - door / 2, y1); ctx.lineTo(mx - door / 2, y1 - face * 0.5);
    ctx.arc(mx, y1 - face * 0.5, door / 2, Math.PI, 0);
    ctx.lineTo(mx + door / 2, y1);
    ctx.fillStyle = '#6e4a28'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx, y1); ctx.lineTo(mx, y1 - face * 0.5 - door / 2); ctx.stroke();
    const room = (wide - door) / 2, pane = Math.min(3 * u, room / 5);
    for (const from of [x0, mx + door / 2]) {
      for (const at of [0.3, 0.7]) box(from + room * at - pane / 2, eave + face * 0.28, pane, face * 0.4, '#8fa9b5');
    }
    // A hipped roof over the whole of it, with two chimneys.
    for (const at of [0.2, 0.74]) box(x0 + wide * at, y0 - 2 * u, 3.4 * u, 5 * u, '#b9a277');
    const t = y0, b = eave + 1.5 * u, l = x0 - 2 * u, r = x1 + 2 * u, ridge = (t + b) / 2, hip = Math.min((b - t) * 0.6, wide / 4);
    shape([[l, t], [r, t], [r - hip, ridge], [l + hip, ridge]], light);
    shape([[l + hip, ridge], [r - hip, ridge], [r, b], [l, b]], mid);
    shape([[l, t], [l + hip, ridge], [l, b]], mid);
    shape([[r, t], [r, b], [r - hip, ridge]], dark);
  }

  function gatehouse(ctx, g, sx, sy, u) {
    const x0 = sx(g.box[0]), y0 = sy(g.box[1]), x1 = sx(g.box[2]), y1 = sy(g.box[3]);
    const face = 9 * u, half = 5.5 * u, road = g.level ? sy(g.road) : sx(g.road), dark = '#4e3018';
    ctx.lineWidth = Math.max(0.8, u * 0.4); ctx.strokeStyle = PEN; ctx.lineJoin = ctx.lineCap = 'round';
    const shape = (points, fill) => {
      ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill(); ctx.stroke();
    };
    const box = (x, y, wide, tall, fill) => shape([[x, y], [x + wide, y], [x + wide, y + tall], [x, y + tall]], fill);
    const strokes = (lines) => {
      ctx.beginPath();
      for (const [a, b, c, d] of lines) { ctx.moveTo(a, b); ctx.lineTo(c, d); }
      ctx.save(); ctx.lineWidth *= 0.6; ctx.globalAlpha = 0.6; ctx.stroke(); ctx.restore();
    };
    ctx.fillStyle = 'rgba(112,74,40,.22)'; ctx.fillRect(x0 + 5 * u, y0 + 5 * u, x1 - x0, y1 - y0);
    // The walk along the top, and the wall that faces us.
    box(x0, y0, x1 - x0, y1 - y0 - face, '#e6d3a4');
    box(x0, y1 - face, x1 - x0, face, '#cdb27c');
    const stones = [];
    for (let y = y1 - face * 0.66, row = 0; row < 2; y += face * 0.33, row++) {
      stones.push([x0, y, x1, y]);
      for (let x = x0 + (row ? 4 : 8) * u; x < x1; x += 8 * u) stones.push([x, y, x, y + face * 0.33]);
    }
    strokes(stones);
    // Where the road runs underneath, the walk is shaded.
    ctx.fillStyle = 'rgba(112,74,40,.16)';
    if (g.level) {
      ctx.fillRect(x0, road - half, x1 - x0, 2 * half);
      strokes([[x0, road - half, x1, road - half], [x0, road + half, x1, road + half]]);
    } else {
      ctx.fillRect(road - half, y0, 2 * half, y1 - face - y0);
      strokes([[road - half, y0, road - half, y1 - face], [road + half, y0, road + half, y1 - face]]);
    }
    // Battlements round the walk.
    for (let x = x0 + 8 * u; x < x1 - 8 * u; x += 6 * u) for (const y of [y0 - 2 * u, y1 - face - 2 * u]) box(x, y, 3 * u, 2.6 * u, '#dcc596');
    for (let y = y0 + 9 * u; y < y1 - face - 10 * u; y += 6 * u) {
      for (const x of [x0 - 1.3 * u, x1 - 1.3 * u]) if (!g.level || Math.abs(y + 1.5 * u - road) > half + u) box(x, y, 2.6 * u, 3 * u, '#dcc596');
    }
    // The great roof over the whole of it, hipped, its ridge along the line of the wall.
    const [l, t, r, b] = [x0 + 7 * u, y0 + 6 * u, x1 - 7 * u, y1 - face - 5 * u];
    const across = !g.level, hip = across ? Math.min((b - t) / 2, (r - l) / 3) : Math.min((r - l) / 2, (b - t) / 3);
    const one = across ? [l + hip, (t + b) / 2] : [(l + r) / 2, t + hip], two = across ? [r - hip, (t + b) / 2] : [(l + r) / 2, b - hip];
    shape(across ? [[l, t], [r, t], two, one] : [[l, t], one, two, [l, b]], '#cd9c68');
    shape(across ? [one, two, [r, b], [l, b]] : [one, [r, t], [r, b], two], across ? '#b98455' : '#aa754c');
    shape(across ? [[l, t], one, [l, b]] : [[l, t], [r, t], one], '#c39060');
    shape(across ? [two, [r, t], [r, b]] : [[l, b], two, [r, b]], across ? '#a06c48' : '#b98455');
    // Courses of tiles down the two long sides.
    const tiles = [];
    for (const n of [0.3, 0.55, 0.8]) {
      const mix = (p, q) => [p[0] + (q[0] - p[0]) * n, p[1] + (q[1] - p[1]) * n];
      for (const [p, q, c, d] of across ? [[[l, t], one, [r, t], two], [[l, b], one, [r, b], two]] : [[[l, t], one, [l, b], two], [[r, t], one, [r, b], two]]) {
        tiles.push([...mix(p, q), ...mix(c, d)]);
      }
    }
    strokes(tiles);
    // The archways, with the portcullis drawn up into them.
    const arch = (path, bars) => {
      ctx.beginPath(); path(); ctx.closePath(); ctx.fillStyle = dark; ctx.fill(); ctx.stroke();
      ctx.save(); ctx.strokeStyle = '#c9ae78'; ctx.lineWidth *= 0.7; ctx.beginPath();
      for (const [a, b, c, d] of bars) { ctx.moveTo(a, b); ctx.lineTo(c, d); }
      ctx.stroke(); ctx.restore();
    };
    if (g.level) {
      for (const [x, into, from, to] of [[x0, 1, -Math.PI / 2, Math.PI / 2], [x1, -1, Math.PI / 2, Math.PI * 1.5]]) {
        arch(() => ctx.arc(x, road, half, from, to), [-0.5, 0, 0.5].map((n) => [x, road + n * half, x + into * half * 0.6, road + n * half]));
      }
    } else {
      arch(() => ctx.arc(road, y0, half, 0, Math.PI), [-0.5, 0, 0.5].map((n) => [road + n * half, y0, road + n * half, y0 + half * 0.6]));
      arch(() => { ctx.moveTo(road - half, y1); ctx.arc(road, y1 - face * 0.6, half, Math.PI, 0); ctx.lineTo(road + half, y1); },
        [-0.5, 0, 0.5].map((n) => [road + n * half, y1 - face * 0.6 - half * 0.8, road + n * half, y1 - face * 0.35]));
    }
    // A tower at each corner.
    for (const [x, y, flies] of [[x0, y0 + 6 * u, true], [x1, y0 + 6 * u, false], [x0, y1 + u, false], [x1, y1 + u, true]]) {
      box(x - 5.5 * u, y - 13 * u, 11 * u, 13 * u, '#e6d3a4');
      strokes([1.5, 3, 4.5].map((n) => [x + n * u, y - 12 * u, x + (n - 1) * u, y - u]));
      ctx.fillStyle = dark; for (const a of [-2.8, 1]) ctx.fillRect(x + a * u, y - 9 * u, 1.4 * u, 4 * u);
      shape([[x - 7 * u, y - 13 * u], [x, y - 23 * u], [x + 7 * u, y - 13 * u]], ROOF.palace);
      strokes([[x + u, y - 21 * u, x + 2 * u, y - 14 * u], [x + 2.5 * u, y - 19 * u, x + 4 * u, y - 14 * u]]);
      if (flies) { strokes([[x, y - 23 * u, x, y - 29 * u]]); shape([[x, y - 29 * u], [x + 6 * u, y - 27.5 * u], [x, y - 26 * u]], ROOF.tavern); }
    }
  }

  // What stands where on a map: one building to a spot, made smaller where spots crowd together.
  // Worked out once. null for a map that is indoors.
  function plan(data) {
    if (data.plan !== undefined) return data.plan;
    const own = data.rooms.filter((r) => !r[8]);
    // Pages cut out for one building are numbered from a thousand up.
    const open = data.id < 1000 && !ENCLOSED.has(data.id) && (VILLAGES.has(data.id) || own.filter((r) => r[4] === 'outside').length * 2 >= own.length);
    if (!open) return (data.plan = null);
    const at = (x, y) => x + ',' + y;
    // Rooms indoors that open on to one another are a floor plan, not a row of sheds.
    const indoors = new Set(own.filter((r) => r[4] === 'inside').map((r) => at(r[1], r[2]))), through = new Set();
    for (const l of data.links) {
      const a = at(l[0], l[1]), b = at(l[2], l[3]);
      if (a !== b && indoors.has(a) && indoors.has(b)) { through.add(a); through.add(b); }
    }
    // The room that says most about the place decides what is built there.
    const says = (r) => (r[7] ? 4 : 0) + (r[6] ? 2 : 0) + (r[5] === 'shop' ? 1 : 0);
    const spots = new Map();
    // Whatever is inside a gatehouse is covered by it.
    data.gates = [...gatehouses(data), ...halls(data)];
    data.under = new Set();
    for (const r of data.rooms) {
      const where = at(r[1], r[2]), kind = buildingKind(r), had = spots.get(where);
      if (data.gates.some((g) => g.inside(r))) { data.under.add(where); continue; }
      if (!kind || OASIS.test(r[3]) || data.tents?.has(r[0]) || (kind === 'shed' && !r[8] && through.has(where))) continue;
      if (!had || says(r) > says(had.r)) spots.set(where, { r, kind, size: 1 });
    }
    const all = [...spots.values()];
    for (const s of all) {
      let near = 13;
      for (const o of all) if (o !== s) near = Math.min(near, Math.hypot(o.r[1] - s.r[1], o.r[2] - s.r[2]));
      s.size = Math.max(0.55, near / 13);
    }
    // The University has one Tower of Art, at its main gate. Its other doors are plain halls.
    for (const s of all.filter((o) => o.kind === 'university').sort((a, b) => b.r[1] - a.r[1]).slice(1)) s.kind = 'guild';
    return (data.plan = spots);
  }

  // What a place offers, as a little pen drawing about two units across, centred on (0, 0).
  const SIGNS = (() => {
    const line = (c, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
    const solid = (c, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); c.stroke(); };
    const ring = (c, x, y, radius, fill) => { c.beginPath(); c.arc(x, y, radius, 0, Math.PI * 2); if (fill) c.fill(); c.stroke(); };
    return {
      'Food': (c) => { c.beginPath(); c.ellipse(0, 0.2, 0.75, 0.55, 0, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); line(c, -0.35, -0.2, -0.15, 0.05); line(c, 0.05, -0.3, 0.25, -0.05); },
      'Weapons': (c) => { line(c, -0.6, -0.65, 0.5, 0.55); line(c, 0.6, -0.65, -0.5, 0.55); line(c, 0.15, 0.6, 0.65, 0.2); line(c, -0.15, 0.6, -0.65, 0.2); },
      'Bar/alcohol': (c) => { solid(c, -0.55, -0.45, 0.3, -0.45, 0.3, 0.65, -0.55, 0.65); c.beginPath(); c.arc(0.3, 0.1, 0.33, -Math.PI / 2, Math.PI / 2); c.stroke(); line(c, -0.55, -0.15, 0.3, -0.15); },
      'Armour': (c) => { solid(c, -0.6, -0.6, 0.6, -0.6, 0.5, 0.15, 0, 0.7, -0.5, 0.15); line(c, 0, -0.6, 0, 0.7); },
      'Tools': (c) => { solid(c, -0.65, -0.6, 0.35, -0.6, 0.55, -0.2, -0.65, -0.2); line(c, -0.1, -0.2, -0.1, 0.7); },
      'Hats/wigs': (c) => { solid(c, -0.45, 0.4, 0.05, -0.7, 0.45, 0.4); line(c, -0.75, 0.45, 0.75, 0.45); },
      'Pets': (c) => { ring(c, 0, 0.3, 0.33, true); for (const [x, y] of [[-0.55, -0.15], [-0.2, -0.5], [0.2, -0.5], [0.55, -0.15]]) ring(c, x, y, 0.15, true); },
      'Clothes': (c) => { solid(c, -0.25, -0.65, 0.25, -0.65, 0.2, -0.1, 0.65, 0.65, -0.65, 0.65, -0.2, -0.1); },
      'Flowers': (c) => { for (let i = 0; i < 5; i++) ring(c, Math.cos(i * 1.257) * 0.38, Math.sin(i * 1.257) * 0.38 - 0.15, 0.25, true); ring(c, 0, -0.15, 0.15); line(c, 0, 0.45, 0, 0.75); },
      'Shoes': (c) => { solid(c, -0.45, -0.65, 0.05, -0.65, 0.05, 0.1, 0.7, 0.3, 0.7, 0.6, -0.45, 0.6); },
      'Smithy': (c) => { solid(c, -0.75, -0.4, 0.6, -0.4, 0.6, -0.1, 0.2, 0.05, 0.2, 0.3, 0.5, 0.6, -0.4, 0.6, -0.15, 0.3, -0.15, 0.05, -0.75, -0.4); },
      'Jewellery': (c) => { solid(c, -0.4, -0.45, 0.4, -0.45, 0.72, -0.1, 0, 0.65, -0.72, -0.1); line(c, -0.72, -0.1, 0.72, -0.1); },
      'Packs/boxes': (c) => { solid(c, -0.65, -0.35, 0.65, -0.35, 0.65, 0.6, -0.65, 0.6); line(c, -0.65, -0.35, -0.4, -0.65, 0.4, -0.65, 0.65, -0.35); line(c, 0, -0.65, 0, 0.6); },
      'Furniture': (c) => { line(c, -0.4, -0.7, -0.4, 0.7); line(c, -0.4, 0.05, 0.45, 0.05, 0.45, 0.7); line(c, -0.4, -0.35, 0.05, -0.35, 0.05, 0.05); },
      'Post office': (c) => { solid(c, -0.75, -0.45, 0.75, -0.45, 0.75, 0.55, -0.75, 0.55); line(c, -0.75, -0.45, 0, 0.1, 0.75, -0.45); },
      'T-shop': (c) => { solid(c, -0.3, -0.6, 0.3, -0.6, 0.75, -0.25, 0.55, 0.05, 0.35, -0.08, 0.35, 0.65, -0.35, 0.65, -0.35, -0.08, -0.55, 0.05, -0.75, -0.25); },
      'Bank/changer': (c) => { ring(c, 0, 0, 0.72, true); ring(c, 0, 0, 0.42); line(c, 0, -0.22, 0, 0.22); },
      'Language': (c) => { c.beginPath(); c.ellipse(0, -0.15, 0.72, 0.5, 0, 0, Math.PI * 2); c.fill(); c.stroke(); line(c, -0.25, 0.3, -0.5, 0.7, 0.1, 0.35); },
      'Job/mission': (c) => { solid(c, -0.45, -0.65, 0.45, -0.65, 0.45, 0.65, -0.45, 0.65); for (const y of [-0.3, 0, 0.3]) line(c, -0.22, y, 0.22, y); },
      'Stationer': (c) => { c.beginPath(); c.moveTo(-0.55, 0.7); c.quadraticCurveTo(-0.2, -0.5, 0.65, -0.7); c.quadraticCurveTo(0.55, 0.15, -0.3, 0.35); c.fill(); c.stroke(); line(c, -0.55, 0.7, 0.3, -0.35); },
    };
  })();

  // One building round the spot (x, y), u being one step of the picture.
  function building(ctx, x, y, u, r, kind) {
    const X = (n) => x + n * u, Y = (n) => y + n * u;
    // The pen wavers, the same way every time a place is drawn.
    let stroke = 0;
    const waver = () => { const v = Math.sin(r[1] * 12.9898 + r[2] * 78.233 + ++stroke * 37.719) * 43758.5453; return (v - Math.floor(v) - 0.5) * u; };
    const trace = (points) => {
      const p = points.map(([a, b]) => [X(a) + waver() * 0.35, Y(b) + waver() * 0.35]);
      ctx.beginPath(); ctx.moveTo(...p[0]);
      for (let i = 1; i <= p.length; i++) {
        const from = p[i - 1], to = p[i % p.length];
        ctx.quadraticCurveTo((from[0] + to[0]) / 2 + waver() * 0.45, (from[1] + to[1]) / 2 + waver() * 0.45, ...to);
      }
    };
    const shape = (points, fill) => { trace(points); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
    const box = (a, b, wide, tall, fill) => shape([[a, b], [a + wide, b], [a + wide, b + tall], [a, b + tall]], fill);
    // The shaded side is hatched, as the mountains are.
    const hatch = (points) => {
      if (u < 1.6) return;
      ctx.save();
      trace(points); ctx.clip();
      ctx.lineWidth = Math.max(0.5, u * 0.16); ctx.strokeStyle = 'rgba(90,56,28,.6)';
      ctx.beginPath();
      for (let k = -24; k < 12; k += 1.1) { ctx.moveTo(X(k), Y(8)); ctx.lineTo(X(k + 11), Y(-16)); }
      ctx.stroke();
      ctx.restore();
    };
    const dome = (a, b, radius, fill) => {
      ctx.beginPath(); ctx.arc(X(a), Y(b), radius * u, Math.PI, Math.PI * 2); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(X(a), Y(b), radius * u * 0.62, Math.PI * 1.55, Math.PI * 1.95); ctx.stroke();
    };
    const dark = 'rgba(90,56,28,.82)', wall = '#efe0b4';
    const door = (b = 2) => {
      ctx.beginPath(); ctx.moveTo(X(-1), Y(5)); ctx.lineTo(X(-1), Y(b + 1)); ctx.arc(X(0), Y(b + 1), u, Math.PI, 0); ctx.lineTo(X(1), Y(5)); ctx.closePath();
      ctx.fillStyle = dark; ctx.fill();
    };
    // A window is a small square of shadow with its glazing bars left pale.
    const window_ = (a, b) => {
      box(a, b, 1.7, 1.7, dark);
      if (u < 2.4) return;
      ctx.save(); ctx.strokeStyle = wall; ctx.lineWidth = u * 0.22;
      ctx.beginPath(); ctx.moveTo(X(a + 0.85), Y(b)); ctx.lineTo(X(a + 0.85), Y(b + 1.7)); ctx.moveTo(X(a), Y(b + 0.85)); ctx.lineTo(X(a + 1.7), Y(b + 0.85)); ctx.stroke();
      ctx.restore();
    };
    const windows = (at = 3.1, b = 0.7) => { window_(-at - 0.85, b); window_(at - 0.85, b); };
    const flag = (a, b) => {
      ctx.beginPath(); ctx.moveTo(X(a), Y(b)); ctx.lineTo(X(a + 0.1), Y(b - 3)); ctx.stroke();
      shape([[a + 0.1, b - 3], [a + 2.6, b - 2.5], [a + 1.9, b - 2], [a + 2.4, b - 1.5], [a + 0.1, b - 1.6]], '#c0735a');
    };
    // A hanging sign, drawn with the same pen.
    const sign = (a, b, radius) => {
      const draw = SIGNS[r[6]?.icon];
      if (!draw) return;
      ctx.save();
      ctx.translate(X(a), Y(b));
      ctx.scale(radius * u, radius * u);
      ctx.lineWidth = Math.max(0.6 / (radius * u), 0.16);
      ctx.fillStyle = '#f8efd2';
      ctx.beginPath(); ctx.arc(0, 0, 1.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d9b978';
      draw(ctx);
      ctx.restore();
    };
    const roof = ROOF[kind];
    ctx.lineWidth = Math.max(0.6, u * 0.32); ctx.strokeStyle = PEN; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // A wash of shadow and a few strokes of ground.
    ctx.fillStyle = 'rgba(112,74,40,.2)';
    ctx.beginPath(); ctx.ellipse(X(1.2), Y(5), 6.8 * u, 1.5 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    for (const [a, b, long] of [[-7, 5.3, 1.6], [5.6, 5.4, 2], [-3, 5.9, 2.4]]) { ctx.moveTo(X(a), Y(b)); ctx.lineTo(X(a + long), Y(b + waver() / u * 0.3)); }
    ctx.stroke();

    if (kind === 'garden') {
      for (const [a, b, size] of [[-3.2, -0.6, 2.8], [3, 0, 2.5], [0, 1.8, 2.3]]) {
        ctx.beginPath(); ctx.moveTo(X(a), Y(b + size)); ctx.lineTo(X(a), Y(5)); ctx.stroke();
        ctx.beginPath(); ctx.arc(X(a), Y(b), size * u, 0, Math.PI * 2);
        ctx.fillStyle = '#a7a862'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(X(a + size * 0.3), Y(b + size * 0.15), size * u * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(70,58,24,.35)'; ctx.fill();
      }
    } else if (kind === 'university') {
      // The Tower of Art, with the halls about its foot.
      box(-7, 0, 14, 5, wall);
      shape([[-7.6, 0], [-5.5, -2.2], [5.5, -2.2], [7.6, 0]], roof);
      box(-2.4, -10, 4.8, 12, '#e6d3a4'); hatch([[0.5, -10], [2.4, -10], [2.4, 2], [0.5, 2]]);
      shape([[-3.2, -10], [0, -15.2], [3.2, -10]], roof); hatch([[0, -15.2], [3.2, -10], [0, -10]]);
      window_(-0.85, -8); window_(-0.85, -4.6); windows(4.6, 1.4); door(2.4);
    } else if (kind === 'palace') {
      box(-7.5, -1.5, 15, 6.5, wall); hatch([[3, -1.5], [7.5, -1.5], [7.5, 5], [3, 5]]);
      dome(0, -1.5, 3.4, roof);
      for (const a of [-7.5, 5]) { box(a, -4.5, 2.5, 9.5, '#e6d3a4'); shape([[a - 0.4, -4.5], [a + 1.25, -7.2], [a + 2.9, -4.5]], roof); }
      flag(0, -4.9);
      for (const a of [-4.4, -2.6, 1.6, 3.4]) box(a, 0.4, 0.9, 2.2, dark);
      door(1.4);
    } else if (kind === 'temple') {
      box(-5, 0, 10, 5, wall);
      dome(0, -2.4, 3, roof);
      shape([[-6, 0], [0, -3.4], [6, 0]], roof); hatch([[0, -3.4], [6, 0], [0, 0]]);
      for (const a of [-4.3, -1.9, 0.7, 3.1]) box(a, 0.6, 1.1, 3.8, '#f8efd2');
      box(-5.8, 4.4, 11.6, 0.9, '#dcc596');
    } else if (kind === 'guild') {
      box(-5.5, -1.5, 11, 6.5, wall); hatch([[2.8, -1.5], [5.5, -1.5], [5.5, 5], [2.8, 5]]);
      shape([[-6.2, -1.5], [-3.6, -5.2], [3.6, -5.2], [6.2, -1.5]], roof); hatch([[0.4, -5.2], [3.6, -5.2], [6.2, -1.5], [0.4, -1.5]]);
      flag(0, -5.2);
      windows(3.3, 0.2); door(1.8); sign(0, -3.2, 1.9);
    } else if (kind === 'civic') {
      box(-5, -0.5, 10, 5.5, wall);
      shape([[-6, -0.5], [0, -5.6], [6, -0.5]], roof); hatch([[0, -5.6], [6, -0.5], [2.4, -0.5]]);
      for (const a of [-4.4, -2.4, 1.5, 3.5]) box(a, 0.2, 0.9, 4.2, '#f8efd2');
      door(2); sign(0, -2.3, 2.1);
    } else if (kind === 'workshop') {
      box(-5.5, -0.5, 11, 5.5, '#e2cc98');
      shape([[-5.5, -0.5], [-5.5, -4.5], [-1.8, -0.5], [-1.8, -4.5], [1.9, -0.5], [1.9, -4.5], [5.5, -0.5]], roof);
      box(-3.6, 1.4, 4.2, 3.6, dark); window_(2.3, 0.9); sign(3.4, -2.2, 1.9);
    } else if (kind === 'stall') {
      for (const a of [-3.8, 3.4]) box(a, -1.6, 0.5, 6.6, '#c9ae86');
      box(-4.4, 2, 8.8, 2, '#e2cc98');
      // A peaked cloth, striped in the colour of what is sold.
      const cloth = ROOF[{ 'Eat/drink': 'tavern', Services: 'civic', Crafts: 'workshop', 'Player shop': 'player', 'General shop': 'general' }[r[6]?.kind] || 'shop'];
      for (let i = 0; i < 4; i++) {
        const a = -5 + i * 2.5;
        shape([[-2.4 + i * 1.2, -4], [-1.2 + i * 1.2, -4], [a + 2.5, -1.2], [a + 1.25, -0.4], [a, -1.2]], i % 2 ? '#f8efd2' : cloth);
      }
      sign(0, -2.2, 1.5);
    } else if (kind === 'shop' || kind === 'general' || kind === 'player') {
      box(-5, -3.6, 10, 8.6, wall); hatch([[2.8, -3.6], [5, -3.6], [5, 5], [2.8, 5]]);
      box(-5.6, -4.9, 11.2, 1.5, roof);
      box(-4, 1.8, 4.4, 2.4, dark); box(1.4, 1.6, 2.2, 3.4, dark);
      // A scalloped awning, every other cloth washed.
      for (let i = 0; i < 5; i++) {
        const a = -5.2 + i * 2.08;
        shape([[a, -0.5], [a + 2.08, -0.5], [a + 2.08, 0.8], [a + 1.04, 1.5], [a, 0.8]], i % 2 ? '#f8efd2' : roof);
      }
      sign(0, -2, 1.5);
    } else if (kind === 'tavern') {
      box(2.6, -5.4, 1.7, 3.6, '#c9ae86');
      box(-5, -0.5, 10, 5.5, wall);
      // Timbers.
      ctx.beginPath();
      for (const a of [-1.9, 1.9]) { ctx.moveTo(X(a), Y(-0.5)); ctx.lineTo(X(a), Y(5)); }
      ctx.stroke();
      shape([[-6, -0.5], [-1.5, -5.4], [1.5, -5.4], [6, -0.5]], roof); hatch([[0.6, -5.4], [1.5, -5.4], [6, -0.5], [0.6, -0.5]]);
      windows(3.4, 0.8); door(); sign(0, -2.7, 2);
    } else if (kind === 'shed') {
      box(-3.4, 1, 6.8, 4, '#e2cc98');
      shape([[-4.2, 1], [0, -2.4], [4.2, 1]], roof); hatch([[0, -2.4], [4.2, 1], [0.5, 1]]);
      box(-0.8, 2.5, 1.6, 2.5, dark);
    } else {
      box(-4.6, -0.2, 9.2, 5.2, wall);
      shape([[-5.6, -0.2], [0, -5.1], [5.6, -0.2]], roof); hatch([[0, -5.1], [5.6, -0.2], [1.4, -0.2]]);
      windows(2.8, 1.1); door(2);
      const letter = { 'Player house': 'P', 'Club house': 'C' }[r[6]?.kind];
      if (letter && u >= 1.6) {
        ctx.fillStyle = PEN; ctx.font = `bold ${2.8 * u}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(letter, X(-0.7), Y(-1.8));
      }
      sign(0, -2.2, 1.8);
    }
  }

  // bare: no paper or grid, for drawing several maps on one sheet.
  // most caps how big roads and rooms grow when a map is zoomed far in.
  function draw(ctx, data, image, sx, sy, scale, w, h, bare = false, most = Infinity) {
    const z = Math.min(scale, most);
    prepare(data);
    scenery(data, image);
    if (!bare) paper(ctx, sx, sy, scale, w, h);
    const seen = (x, y) => x > -60 && x < w + 60 && y > -60 && y < h + 60;

    if (data.scenery) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(data.scenery, sx(0), sy(0), data.scenery.width * scale, data.scenery.height * scale);
      ctx.imageSmoothingEnabled = false;
    }
    const patches = (rooms, colour) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      for (const r of rooms) {
        const x = sx(r[1]), y = sy(r[2]);
        if (!seen(x, y)) continue;
        ctx.moveTo(x + 11 * z, y);
        ctx.arc(x, y, 11 * z, 0, Math.PI * 2);
      }
      ctx.fill();
    };
    const pool = data.rooms.filter((r) => OASIS.test(r[3])), shore = new Set(pool.map((r) => r[1] + ',' + r[2]));
    // On the world map there is no picture underneath, so the corn is sown here.
    if (!data.scenery && data.fields?.length) corn(ctx, data.fields.filter((r) => seen(sx(r[1]), sy(r[2]))), sx, sy, scale);
    patches(data.parks.filter((r) => !shore.has(r[1] + ',' + r[2])), '#b5cc82');
    patches(data.ponds.filter((r) => !shore.has(r[1] + ',' + r[2])), '#92c2e2');
    if (pool.length) oasis(ctx, pool, data.rooms.filter((r) => data.tents?.has(r[0])), sx, sy);
    // The harbour, under the quays: its bank first, then the water over the whole of it.
    if (data.basins?.length) {
      ctx.lineCap = ctx.lineJoin = 'round';
      for (const [width, colour] of [[30, '#5f8c9c'], [27, '#92c2e2']]) {
        ctx.strokeStyle = colour; ctx.lineWidth = width * z;
        ctx.beginPath();
        data.basins.forEach(([x1, y1, x2, y2], i) => {
          ctx.moveTo(sx(x1), sy(y1)); ctx.lineTo(sx(x2), sy(y2));
          const next = data.basins[i + 1];
          if (next && Math.hypot(next[0] - x1, next[1] - y1) < 40) { ctx.moveTo(sx(x1), sy(y1)); ctx.lineTo(sx(next[0]), sy(next[1])); }
        });
        ctx.stroke();
      }
    }
    // No paths are ruled across it: it is open ground.
    const within = (l) => shore.has(l[0] + ',' + l[1]) || shore.has(l[2] + ',' + l[3]);

    // Inside parks the paths are thin, so the green shows between them.
    const green = new Set(data.parks.map((r) => r[1] + ',' + r[2]));
    const kindOf = (l) => (l[4] === 'street' && green.has(l[0] + ',' + l[1]) && green.has(l[2] + ',' + l[3]) ? 'path' : l[4]);
    const lines = (kind, width, colour, dash = []) => {
      if (data.trailed) return;
      ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.setLineDash(dash);
      ctx.beginPath();
      for (const l of data.links) {
        if (kindOf(l) !== kind || within(l)) continue;
        const x1 = sx(l[0]), y1 = sy(l[1]), x2 = sx(l[2]), y2 = sy(l[3]);
        if (!seen(x1, y1) && !seen(x2, y2)) continue;
        ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      }
      ctx.stroke(); ctx.setLineDash([]);
    };
    lines('street', 7 * z, '#8a7349');
    lines('street', 5 * z, '#fdf6e3');
    lines('path', 1.6 * z, '#a08a55');
    lines('door', 2.2 * z, '#8a6a4a');
    lines('special', 1.2 * z, '#7a4fd0', [3 * z, 3 * z]);

    if (data.journeys?.length) WorldArt.trails(ctx, data.journeys, [], sx, sy, scale, w, h);
    // Bridges, piers, steps and walls, over the plain road.
    if (z >= 0.6) drawWays(ctx, data, sx, sy, z, seen);
    // The world map has the region's journey there already.
    if (data.onward?.length && !bare) WorldArt.trails(ctx, data.onward, [], sx, sy, scale, w, h);
    // On the world map the city's own streets are set here instead.
    if (!bare) cities(ctx, data, sx, sy, scale, w, h);

    // Where buildings are drawn, one stands on each spot, whatever number of rooms share it.
    const town = z >= 1.1 ? plan(data) : null, standing = [];
    const gates = town ? data.gates : [], hidden = (r) => Boolean(town) && data.under.has(r[1] + ',' + r[2]);
    for (const r of data.rooms) {
      const x = sx(r[1]), y = sy(r[2]);
      if (!seen(x, y) || shore.has(r[1] + ',' + r[2]) || data.tents?.has(r[0])) continue;
      if (hidden(r)) continue;
      const spot = town?.get(r[1] + ',' + r[2]);
      if (spot) {
        if (spot.r === r) standing.push({ ...spot, x, y, u: z * spot.size });
        continue;
      }
      const block = (size, fill) => {
        ctx.fillStyle = fill; ctx.strokeStyle = '#4a3820'; ctx.lineWidth = z < 0.5 ? z * 0.6 : Math.max(1, z * 0.6);
        ctx.beginPath(); ctx.roundRect(x - size * z / 2, y - size * z / 2, size * z, size * z, 2 * z); ctx.fill(); ctx.stroke();
      };
      // A place Quow marks gets his own square and icon, lifted from the picture.
      if (r[6] && z > 0.35) {
        const [bx, by, bw, bh] = r[6].box, side = 10 * z, left = x - side / 2, top = y - side / 2;
        if (r[6].icon) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(image, bx, by, bw, bh, left, top, side, side);
        } else {
          // One colour is one block: quarters would leave a seam across it.
          const plainly = r[6].fill.every((colour) => colour === r[6].fill[0]);
          (plainly ? [r[6].fill[0]] : r[6].fill).forEach((colour, n) => {
            const part = plainly ? side : side / 2;
            ctx.fillStyle = '#' + colour;
            ctx.fillRect(left + (n % 2) * side / 2, top + (n > 1 ? side / 2 : 0), part, part);
          });
          const letter = { 'Player house': 'P', 'Player shop': 'P', 'Club house': 'C' }[r[6].kind];
          if (letter && z >= 0.8) {
            ctx.fillStyle = '#fff'; ctx.font = `bold ${8 * z}px "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(letter, x, y);
          }
        }
        ctx.strokeStyle = '#4a3820'; ctx.lineWidth = Math.max(1, z * 0.6);
        ctx.strokeRect(left, top, side, side);
      } else if (r[8] && !r[6]) {
        // A doorway: the way into somewhere with a map of its own.
        block(12, '#6a4228');
        ctx.fillStyle = '#f4d890'; ctx.beginPath(); ctx.moveTo(x - 3 * z, y + 4 * z); ctx.lineTo(x - 3 * z, y - z); ctx.arc(x, y - z, 3 * z, Math.PI, 0); ctx.lineTo(x + 3 * z, y + 4 * z); ctx.fill();
      } else if (r[5] === 'shop') block(10, '#4f9a5a');
      // People who only carry things ("trader") get no square: most are passers-by. Find still knows them.
      else if (r[4] === 'inside') block(9, '#c0744f');
      else if (r[4] === 'underwater') block(7, '#6aaed0');
      else { ctx.fillStyle = green.has(r[1] + ',' + r[2]) ? '#4f7a34' : '#b89b62'; ctx.beginPath(); ctx.arc(x, y, 1.7 * z, 0, Math.PI * 2); ctx.fill(); }
      if (r[5] === 'shop' && !r[6] && z >= 1.5) {
        ctx.fillStyle = '#fff'; ctx.font = `bold ${7 * z}px "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('$', x, y);
      }
    }

    // Nearer ones stand in front of those behind.
    standing.sort((a, b) => a.y - b.y || a.x - b.x);
    for (const s of standing) building(ctx, s.x, s.y, s.u, s.r, s.kind);
    for (const g of gates) if (seen(sx(g.box[0]), sy(g.box[1])) || seen(sx(g.box[2]), sy(g.box[3]))) (g.hall ? hall : gatehouse)(ctx, g, sx, sy, z);
    // His boats, at the quays.
    for (const [bx, by] of data.ships || []) {
      const x = sx(bx), y = sy(by);
      if (!seen(x, y)) continue;
      ctx.fillStyle = '#8a5a2c'; ctx.strokeStyle = '#4a2c10'; ctx.lineWidth = Math.max(0.6, z * 0.6);
      ctx.beginPath();
      ctx.moveTo(x, y - 10 * z); ctx.quadraticCurveTo(x + 6 * z, y - 2 * z, x + 3 * z, y + 8 * z);
      ctx.lineTo(x - 3 * z, y + 8 * z); ctx.quadraticCurveTo(x - 6 * z, y - 2 * z, x, y - 10 * z);
      ctx.fill(); ctx.stroke();
      // Mast and sail.
      ctx.fillStyle = '#f4ecd4';
      ctx.beginPath(); ctx.moveTo(x, y - 6 * z); ctx.quadraticCurveTo(x + 5 * z, y - z, x, y + 3 * z); ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // Labels, biggest streets first; skip any that would overlap.
    const used = [];
    const label = (text, x, y, font, colour) => {
      ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const half = ctx.measureText(text).width / 2 + 3;
      const box = [x - half, y - 7, x + half, y + 7];
      if (!seen(x, y) || used.some((u) => box[0] < u[2] && box[2] > u[0] && box[1] < u[3] && box[3] > u[1])) return;
      used.push(box);
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(253,246,227,.92)'; ctx.strokeText(text, x, y);
      ctx.fillStyle = colour; ctx.fillText(text, x, y);
    };
    // Town names go down first, so street names give way to them.
    const size = Math.max(11, Math.min(17, 16 * scale));
    for (const [name, x, y] of (data.quiet ? [] : data.towns || [])) label(name, sx(x), sy(y), `bold ${size}px Georgia, serif`, '#5a1f0c');
    // What has been named, so that the same name is not written twice side by side.
    const said = [], places = [], plain = (text) => text.toLowerCase().replace(/[^a-z]/g, '');
    const already = (text, x, y) => said.some(([t, a, b]) => t === plain(text) && Math.hypot(a - x, b - y) < 60 * z + 40);
    // The ground each building covers, for his lettering to keep off.
    const walls = standing.map((s) => [s.x - 6 * s.u, s.y - 5.2 * s.u, s.x + 6 * s.u, s.y + 5.5 * s.u]);
    // Each gate is named across its walk.
    for (const g of gates) {
      walls.push([sx(g.box[0]) - 6 * z, sy(g.box[1]) - 20 * z, sx(g.box[2]) + 6 * z, sy(g.box[3])]);
      if (!g.name) continue;
      const x = sx((g.box[0] + g.box[2]) / 2), y = sy((g.box[1] + g.box[3]) / 2) - 4 * z;
      label(g.name, x, y, `bold ${Math.max(11, Math.min(18, 5 * z))}px Georgia, serif`, '#5a1f0c');
      said.push([plain(g.name), x, y]);
    }
    const over = (b) => (a) => b[0] < a[2] && b[2] > a[0] && b[1] < a[3] && b[3] > a[1];
    // Quow's own lettering, where he put it: streets, shops, places and his lists.
    const lettering = () => {
      if (z < 0.55 || data.quiet) return;
      const size = Math.max(8, Math.min(14, 7.6 * z)), tall = Math.max(size + 1, 9 * z);
      for (const w of data.words || []) {
        // A long list only when close enough to read it.
        if (w.lines.length > 3 && z < 1.4) continue;
        let x = sx(w.x), y = sy(w.y + 3);
        let end = y + (w.lines.length - 1) * tall;
        if (x < -120 || x > ctx.canvas.clientWidth + 120 || end < -40 || y > ctx.canvas.clientHeight + 40) continue;
        const name = w.lines.join(' ');
        if (already(name, x, y)) continue;
        ctx.font = w.kind === 'street' ? `italic bold ${size}px Georgia, serif` : `600 ${size}px "Segoe UI", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const half = Math.max(...w.lines.map((l) => ctx.measureText(l).width)) / 2 + 2;
        let box = [x - half, y - size / 2, x + half, end + size / 2];
        // His words stood beside small squares: a building in the way pushes them clear of it.
        const wall = walls.find(over(box));
        if (wall) {
          const across = (wall[0] + wall[2]) / 2, down = (wall[1] + wall[3]) / 2;
          const nx = Math.abs(x - across) <= 2 * z ? x : x < across ? wall[0] - half - 1 : wall[2] + half + 1;
          const ny = nx !== x ? y : y < down ? wall[1] - size / 2 - 1 - (end - y) : wall[3] + size / 2 + 1;
          const moved = [nx - half, ny - size / 2, nx + half, ny + (end - y) + size / 2];
          if (!walls.some(over(moved)) && !used.some(over(moved))) { end += ny - y; x = nx; y = ny; box = moved; }
        }
        if (used.some((u) => box[0] < u[2] && box[2] > u[0] && box[1] < u[3] && box[3] > u[1])) continue;
        used.push(box);
        said.push([plain(name), x, y]);
        if (w.kind === 'place') places.push([plain(name), x, y]);
        ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(253,246,227,.92)';
        ctx.fillStyle = w.kind === 'street' ? '#6b4526' : w.kind === 'warn' ? '#96200c' : '#2c1606';
        w.lines.forEach((line, n) => { ctx.strokeText(line, x, y + n * tall); ctx.fillText(line, x, y + n * tall); });
      }
    };
    if (z >= 0.6) {
      for (const s of data.labels) {
        const x = sx(s.x), y = sy(s.y);
        // A gate is named on its roof, so not again on the road through it.
        if (!seen(x, y) || gates.some((g) => g.name === s.name)) continue;
        // Sized to sit on the road, and left out until the stretch is long enough to hold it.
        const size = Math.max(9, Math.min(14, 4.5 * z));
        ctx.font = `bold ${size}px Georgia, serif`;
        const width = ctx.measureText(s.name).width;
        if (width > s.length * scale * 1.6 + 20) continue;
        const half = width / 2, c = Math.abs(Math.cos(s.angle)), n = Math.abs(Math.sin(s.angle));
        const rx = half * c + (size / 2) * n, ry = half * n + (size / 2) * c;
        const box = [x - rx, y - ry, x + rx, y + ry];
        if (used.some((u) => box[0] < u[2] && box[2] > u[0] && box[1] < u[3] && box[3] > u[1])) continue;
        used.push(box);
        said.push([plain(s.name), x, y]);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(s.angle);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(253,246,227,.95)'; ctx.strokeText(s.name, 0, 0);
        ctx.fillStyle = '#4a3010'; ctx.fillText(s.name, 0, 0);
        ctx.restore();
      }
    }
    // Indoors every room is named underneath, in full, on as many lines as it takes.
    const indoors = data.building && data.gap * z >= 55;
    if (data.onward?.length && !bare && z >= 0.55) {
      // Named above the middle of the trail, with how far it is underneath.
      const boxes = data.onward.map((l) => l.box), least = (i) => Math.min(...boxes.map((b) => b[i])), most = (i) => Math.max(...boxes.map((b) => b[i]));
      const x = sx((least(0) + most(2)) / 2), size = Math.max(9, Math.min(15, 8 * z));
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ONWARD[data.id].says.forEach((line, n) => {
        const y = n ? sy(most(3)) + size : sy(least(1)) - size;
        ctx.font = n ? `italic ${size - 1}px Georgia, serif` : `bold ${size}px Georgia, serif`;
        const half = ctx.measureText(line).width / 2 + 2;
        used.push([x - half, y - size / 2, x + half, y + size / 2]);
        ctx.strokeStyle = 'rgba(253,246,227,.95)'; ctx.strokeText(line, x, y);
        ctx.fillStyle = '#6a3a18'; ctx.fillText(line, x, y);
      });
    }
    if (!indoors) lettering();
    if (indoors) {
      const wide = Math.min(150, data.gap * z - 8), tall = 13;
      ctx.font = '600 12px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const r of data.rooms) {
        const x = sx(r[1]), y = sy(r[2]);
        if (!seen(x, y)) continue;
        const lines = [''];
        for (const word of String(r[7] || r[3] || '').split(' ')) {
          const last = lines[lines.length - 1], longer = last ? `${last} ${word}` : word;
          if (!last || ctx.measureText(longer).width <= wide) lines[lines.length - 1] = longer;
          else lines.push(word);
        }
        // Only as many lines as fit before the next room down.
        const room = Math.max(1, Math.floor((data.gap * z - 10 * z) / tall));
        if (lines.length > room) { lines.length = room; lines[room - 1] += '\u2026'; }
        const top = y + 5 * z + 8, half = Math.max(...lines.map((l) => ctx.measureText(l).width)) / 2 + 2;
        const box = [x - half, top - 7, x + half, top + (lines.length - 1) * tall + 7];
        if (used.some((u) => box[0] < u[2] && box[2] > u[0] && box[1] < u[3] && box[3] > u[1])) continue;
        used.push(box);
        lines.forEach((line, n) => {
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(253,246,227,.92)'; ctx.strokeText(line, x, top + n * tall);
          ctx.fillStyle = '#3a1808'; ctx.fillText(line, x, top + n * tall);
        });
      }
    }
    // Indoors the rooms are named first, and his lettering fills in around them.
    if (indoors) lettering();
    // Buildings entered from here are named, like "Mended Drum".
    if (!indoors && z >= 1.4) {
      for (const r of data.rooms) {
        // "Fools' Guild" is not written over a square his own "Fools" already names.
        const named = r[7] && places.some(([t, a, b]) => t.length > 3 && plain(r[7]).includes(t) && Math.hypot(a - sx(r[1]), b - sy(r[2])) < 30 * z);
        if (hidden(r)) continue;
        // The Tower of Art stands where the name would go, so it is written underneath.
        const lift = town && r[7] === 'Unseen University' ? 9 : -9;
        if (r[7] && !named && !already(r[7], sx(r[1]), sy(r[2]))) label(r[7].length > 26 ? r[7].slice(0, 25) + '…' : r[7], sx(r[1]), sy(r[2]) + lift * z, 'bold 11px "Segoe UI", sans-serif', '#3a1808');
      }
    }
    // Numbered squares carry their names. Those rooms then need no other label.
    const tagged = new Set((data.tags || []).map(([x, y]) => Math.round(x) + ',' + Math.round(y)));
    const named = (r) => tagged.has(Math.round(r[1]) + ',' + Math.round(r[2]));
    if (!indoors && z >= 1.4) {
      for (const [x, y, name] of data.tags || []) label(name, sx(x), sy(y) + 7 * z, 'bold 11px "Segoe UI", sans-serif', '#3a1808');
    }
    // Say what a marked place offers, as Quow's maps do.
    if (!indoors && z >= 2.5) {
      for (const r of data.rooms) {
        const m = r[6];
        if (m && !r[7] && !named(r) && !hidden(r) && !/House$/i.test(m.kind)) label(m.icon || m.kind, sx(r[1]), sy(r[2]) + 9 * z, '11px "Segoe UI", sans-serif', '#3a2a18');
      }
    }
    if (!indoors && z >= 3.5) {
      for (const r of data.rooms) {
        // Houses keep to their square, and a passer-by with something to sell does not name a street.
        const indoor = r[4] === 'inside' && !/House$/i.test(r[6]?.kind || '');
        if (!r[7] && !named(r) && !hidden(r) && (indoor || r[5] === 'shop')) label(r[3].length > 30 ? r[3].slice(0, 29) + '…' : r[3], sx(r[1]), sy(r[2]) + 8 * z, '11px "Segoe UI", sans-serif', '#3a2a18');
      }
    }
    ctx.textBaseline = 'alphabetic';
  }

  return { draw, paper, scenery, OASIS };
})();
