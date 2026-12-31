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
  const PARK = [0x00, 0x84, 0x00], POND = [0x00, 0x00, 0xff];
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
    if (pink) {
      longOnly(pink, w, h, 40);
      if (REGIONS.has(data.id)) data.journeys = journeys(data, pink, w, h);
      else {
        spread(pink, w, h, 1, 1);
        for (let i = 0; i < w * h; i++) if (pink[i]) put(i, [150, 112, 66]);
      }
    }
    for (const line of LINES) {
      const mask = maskOf(line.colours);
      if (!mask) continue;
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
    patches(data.parks, '#b5cc82');
    patches(data.ponds, '#92c2e2');

    // Inside parks the paths are thin, so the green shows between them.
    const green = new Set(data.parks.map((r) => r[1] + ',' + r[2]));
    const kindOf = (l) => (l[4] === 'street' && green.has(l[0] + ',' + l[1]) && green.has(l[2] + ',' + l[3]) ? 'path' : l[4]);
    const lines = (kind, width, colour, dash = []) => {
      if (data.trailed) return;
      ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.setLineDash(dash);
      ctx.beginPath();
      for (const l of data.links) {
        if (kindOf(l) !== kind) continue;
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
    // On the world map the city's own streets are set here instead.
    if (!bare) cities(ctx, data, sx, sy, scale, w, h);

    for (const r of data.rooms) {
      const x = sx(r[1]), y = sy(r[2]);
      if (!seen(x, y)) continue;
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
          r[6].fill.forEach((colour, n) => {
            ctx.fillStyle = '#' + colour;
            ctx.fillRect(left + (n % 2) * side / 2, top + (n > 1 ? side / 2 : 0), side / 2, side / 2);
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
      else if (r[5] === 'trader') block(9, '#4a78b0');
      else if (r[4] === 'inside') block(9, '#c0744f');
      else if (r[4] === 'underwater') block(7, '#6aaed0');
      else { ctx.fillStyle = green.has(r[1] + ',' + r[2]) ? '#4f7a34' : '#b89b62'; ctx.beginPath(); ctx.arc(x, y, 1.7 * z, 0, Math.PI * 2); ctx.fill(); }
      if (r[5] === 'shop' && !r[6] && z >= 1.5) {
        ctx.fillStyle = '#fff'; ctx.font = `bold ${7 * z}px "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('$', x, y);
      }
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
    if (z >= 0.6) {
      for (const s of data.labels) {
        const x = sx(s.x), y = sy(s.y);
        if (!seen(x, y)) continue;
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
    // Buildings entered from here are named, like "Mended Drum".
    if (!indoors && z >= 1.4) {
      for (const r of data.rooms) {
        if (r[7]) label(r[7].length > 26 ? r[7].slice(0, 25) + '…' : r[7], sx(r[1]), sy(r[2]) - 9 * z, 'bold 11px "Segoe UI", sans-serif', '#3a1808');
      }
    }
    // Say what a marked place offers, as Quow's maps do.
    if (!indoors && z >= 2.5) {
      for (const r of data.rooms) {
        const m = r[6];
        if (m && !r[7] && !/House$/i.test(m.kind)) label(m.icon || m.kind, sx(r[1]), sy(r[2]) + 9 * z, '11px "Segoe UI", sans-serif', '#3a2a18');
      }
    }
    if (!indoors && z >= 3.5) {
      for (const r of data.rooms) {
        if (!r[7] && (r[4] === 'inside' || r[5])) label(r[3].length > 30 ? r[3].slice(0, 29) + '…' : r[3], sx(r[1]), sy(r[2]) + 8 * z, '11px "Segoe UI", sans-serif', '#3a2a18');
      }
    }
    ctx.textBaseline = 'alphabetic';
  }

  return { draw, paper, scenery };
})();
