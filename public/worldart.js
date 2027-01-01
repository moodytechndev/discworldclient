'use strict';
// The world map drawn like a written one. Quow's whole-Disc picture only says what the ground is
// (sea, forest, mountain...); the coastlines, peaks, trees, waves and lettering are drawn here.
const WorldArt = (() => {
  const STEP = 4; // Disc pixels to one cell of the ground grid.
  const OFF = 0, SEA = 1, PLAIN = 2, FOREST = 3, MOUNTAIN = 4, DESERT = 5, ICE = 6, SCRUB = 7, FIELD = 8;
  // Quow's colours and what they stand for.
  const KEY = [[20, 20, 250, SEA], [0, 205, 0, PLAIN], [0, 240, 0, PLAIN], [35, 150, 35, FOREST], [0, 110, 0, FOREST],
    [160, 160, 160, MOUNTAIN], [255, 190, 0, DESERT], [160, 190, 0, SCRUB], [130, 130, 0, SCRUB], [200, 255, 255, ICE],
    [130, 255, 255, ICE], [185, 205, 205, ICE], [128, 255, 128, FIELD], [175, 255, 40, FIELD]];
  const WASH = { [SEA]: [183, 202, 198], [PLAIN]: [226, 211, 162], [FOREST]: [196, 193, 136], [MOUNTAIN]: [206, 184, 140],
    [DESERT]: [236, 205, 140], [ICE]: [235, 236, 225], [SCRUB]: [218, 200, 138], [FIELD]: [229, 215, 150] };
  // Where the names are written, in Disc pixels: [name, x, y, size].
  const LANDS = [['STO PLAINS', 1290, 3900, 34], ['KLATCH', 420, 3560, 46], ['THE RAMTOPS', 2100, 3490, 40], ['ÜBERWALD', 2300, 4330, 50],
    ['SKUND FOREST', 1430, 4020, 24], ['AGATEAN EMPIRE', 4500, 1450, 60], ['NOTHINGFJORD', 3720, 2800, 30]];
  const SEAS = [['Circle Sea', 873, 3742, 30], ['Rim Ocean', 1129, 2875, 52], ['Turnwise Ocean', 3925, 2420, 60],
    ['Widdershins Ocean', 4311, 4037, 60], ['Agatean Sea', 5066, 2730, 46]];

  const hash = (x, y, n = 0) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(n + 1, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  // The same chance, but sliding smoothly from place to place, so no square patches show.
  const soft = (x, y, size, n = 0) => {
    const gx = Math.floor(x / size), gy = Math.floor(y / size), ease = (t) => t * t * (3 - 2 * t);
    const u = ease(x / size - gx), v = ease(y / size - gy);
    const a = hash(gx, gy, n), b = hash(gx + 1, gy, n), c = hash(gx, gy + 1, n), d = hash(gx + 1, gy + 1, n);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };

  // Grows (want 1) or shrinks (want 0) a mask by r cells, one direction at a time.
  function swell(mask, w, h, r, want) {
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

  // The ground for a cell outside the picture: what lies as far inside, bent about so it does not streak.
  function mirrored(ground, w, h, from, m) {
    const x = m % w, y = (m / w) | 0, fx = from % w, fy = (from / w) | 0, bend = Math.hypot(x - fx, y - fy) + 4;
    const gx = Math.round(2 * fx - x + (soft(x, y, 11, 2) - 0.5) * bend * 2);
    const gy = Math.round(2 * fy - y + (soft(x, y, 11, 3) - 0.5) * bend * 2);
    return (gx >= 0 && gy >= 0 && gx < w && gy < h && ground[gy * w + gx]) || ground[from];
  }

  // Quow's picture stops along ruled lines: unmapped blocks, and slivers short of the land drawn
  // beyond it. His ground is carried over those lines unevenly, and narrow gaps are filled in.
  function mend(grid, far, w, h, cut) {
    const quow = Uint8Array.from(grid), beyond = new Uint8Array(w * h);
    for (let n = 0; n < w * h; n++) if (!quow[n]) beyond[n] = far.at(((n % w) + 0.5) * STEP, (Math.floor(n / w) + 0.5) * STEP);
    // Spreads out from cells that have ground, noting the one each new cell was reached from.
    const spread = (front, open, take) => {
      for (let k = 0; k < front.length; k++) {
        const [n, from, d] = front[k];
        for (const m of [n - 1, n + 1, n - w, n + w]) {
          if (m < 0 || m >= w * h || Math.abs((m % w) - (n % w)) > 1 || !open(m)) continue;
          take(m, from, d + 1);
          front.push([m, from, d + 1]);
        }
      }
    };
    const rim = (has, open) => {
      const front = [];
      for (let n = w; n < w * h - w; n++) if (has(n) && (open(n - 1) || open(n + 1) || open(n - w) || open(n + w))) front.push([n, n, 0]);
      return front;
    };

    // First the ragged edge, further in some places than others.
    const seen = new Uint8Array(w * h);
    const out = (m) => !quow[m] && !seen[m] && !cut[m];
    spread(rim((n) => quow[n], out), out, (m, from, d) => {
      seen[m] = 1;
      const x = m % w, y = (m / w) | 0;
      if (d <= soft(x, y, 17, 4) * 34 + soft(x, y, 5, 5) * 8) grid[m] = mirrored(quow, w, h, from, m);
    });

    // Then whatever is still shut in between his ground and the land beyond.
    const land = Uint8Array.from(grid, (t, n) => ((t || beyond[n]) > SEA ? 1 : 0));
    const closed = Uint8Array.from(land);
    swell(closed, w, h, 40, 1);
    swell(closed, w, h, 40, 0);
    const gap = (m) => closed[m] && !land[m] && !grid[m] && !cut[m];
    spread(rim((n) => grid[n] > SEA, gap), gap, (m, from) => { grid[m] = mirrored(quow, w, h, from, m) || grid[from]; });
    spread(rim((n) => land[n], gap), gap, (m, from) => { grid[m] = grid[from] || beyond[from]; });
  }

  // Quow marks the Hub with a bare patch of ice. Cori Celesti stands there.
  const HUB = [2848, 3636];
  function hub(ctx, sx, sy, u) {
    if (150 * u < 10) return;
    const [X, Y] = HUB;
    const shape = (points, colour) => {
      ctx.beginPath();
      points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](sx(X + x), sy(Y + y)));
      ctx.closePath();
      ctx.fillStyle = colour; ctx.fill();
      ctx.stroke();
    };
    ctx.save();
    ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(0.8, Math.min(2, 1.4 * u));
    // Shoulders, then the spire of green ice with its lit and shaded sides.
    shape([[-58, 42], [-34, -6], [-22, 8], [-8, 42]], '#d9d2bd');
    shape([[10, 42], [30, -12], [40, 4], [60, 42]], '#c4bba4');
    shape([[-34, 46], [-15, -18], [-8, -52], [0, -128], [2, 46]], '#e4f1e6');
    shape([[0, -128], [8, -58], [17, -24], [36, 46], [2, 46]], '#9fbcae');
    ctx.beginPath();
    for (const [x, y, to, down] of [[-8, -52, -2, -30], [8, -58, 4, -34], [-15, -18, -6, 8], [17, -24, 9, 6]]) { ctx.moveTo(sx(X + x), sy(Y + y)); ctx.lineTo(sx(X + to), sy(Y + down)); }
    ctx.stroke();
    const tall = Math.min(17, 26 * u);
    if (tall >= 8) {
      ctx.font = `bold ${tall}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(253,246,227,.92)'; ctx.strokeText('Cori Celesti', sx(X), sy(Y + 56));
      ctx.fillStyle = '#5a1f0c'; ctx.fillText('Cori Celesti', sx(X), sy(Y + 56));
    }
    ctx.restore();
  }

  // Ground put right where the maps of the towns say otherwise. Each patch: a middle and reach in
  // Disc pixels, the kinds of ground it takes over and what goes there instead.
  const KIND = { sea: SEA, plain: PLAIN, forest: FOREST, mountain: MOUNTAIN, desert: DESERT, scrub: SCRUB, field: FIELD };
  function patch(grid, w, h, patches) {
    for (const { x, y, r, over, to } of patches) {
      const takes = new Set(over.map((name) => KIND[name]));
      for (let cy = Math.max(0, Math.floor((y - r * 1.3) / STEP)); cy <= Math.min(h - 1, Math.ceil((y + r * 1.3) / STEP)); cy++) {
        for (let cx = Math.max(0, Math.floor((x - r * 1.3) / STEP)); cx <= Math.min(w - 1, Math.ceil((x + r * 1.3) / STEP)); cx++) {
          const n = cy * w + cx;
          // The edge wanders, so no circle shows.
          const reach = r * (0.75 + soft(cx, cy, 6, 9) * 0.5);
          if (takes.has(grid[n]) && Math.hypot((cx + 0.5) * STEP - x, (cy + 0.5) * STEP - y) < reach) grid[n] = KIND[to];
        }
      }
    }
  }

  let art = null;
  function prepare(image, patches = []) {
    if (art || !image.naturalWidth) return art;
    const w = Math.floor(image.naturalWidth / STEP), h = Math.floor(image.naturalHeight / STEP);
    const layer = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const read = layer(), rc = read.getContext('2d', { willReadFrequently: true });
    rc.imageSmoothingEnabled = false;
    rc.drawImage(image, 0, 0, w, h);
    const d = rc.getImageData(0, 0, w, h).data;
    const grid = new Uint8Array(w * h), unknown = new Uint8Array(w * h), known = new Map();
    for (let n = 0; n < w * h; n++) {
      const i = n * 4, r = d[i], g = d[i + 1], b = d[i + 2], key = (r << 16) | (g << 8) | b;
      let t = known.get(key);
      if (t === undefined) {
        // Black and white are lettering (or nothing); brown is a road. Filled from around them.
        if (r + g + b < 60 || r + g + b > 700 || (r > 110 && g < 130 && b < 90)) t = -1;
        else {
          let far = Infinity;
          for (const [kr, kg, kb, kind] of KEY) {
            const gap = (r - kr) ** 2 + (g - kg) ** 2 + (b - kb) ** 2;
            if (gap < far) { far = gap; t = kind; }
          }
        }
        known.set(key, t);
      }
      if (t < 0) unknown[n] = 1; else grid[n] = t;
    }
    // A thread of blue is a river, not sea: the land beside it takes its place on the ground.
    for (let pass = 0; pass < 2; pass++) {
      const thin = [];
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const n = y * w + x;
          if (grid[n] !== SEA) continue;
          if ([-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1].filter((o) => grid[n + o] === SEA).length < 4) thin.push(n);
        }
      }
      for (const n of thin) { grid[n] = 0; unknown[n] = 1; }
    }
    // Small black or white marks take the ground beside them; large black stays off the map.
    for (let pass = 0; pass < 6; pass++) {
      const found = [];
      for (let n = w; n < w * h - w; n++) {
        if (!unknown[n]) continue;
        const from = [n - 1, n + 1, n - w, n + w].find((m) => !unknown[m] && grid[m]);
        if (from !== undefined) found.push([n, grid[from]]);
      }
      for (const [n, t] of found) { grid[n] = t; unknown[n] = 0; }
    }

    for (let y = 0; y < h; y++) for (let x = w - 4; x < w; x++) grid[y * w + x] = OFF;

    for (const [left, top, right, bottom] of [[0, 0, 700, 200], [250, 4730, 1400, 5000], [5600, 4900, 5809, 5000]]) {
      for (let y = Math.floor(top / STEP); y < Math.min(h, bottom / STEP); y++) for (let x = Math.floor(left / STEP); x < Math.min(w, right / STEP); x++) grid[y * w + x] = OFF;
    }
    // Quow's ground is carried a little way past the picture, fading out, so no ruled edge shows.
    const far = FarLands.build(WASH, hash, SEA, soft), REACH = 40;
    // Where the sea lies past the picture's eastern or southern border, the shore is left ragged.
    const ragged = (at) => Math.round(soft(at, 0, 31) * 44 + soft(at, 0, 9, 1) * 12), cut = new Uint8Array(w * h);
    const drop = (n) => { if (grid[n] > SEA) { grid[n] = OFF; cut[n] = 1; } };
    for (let y = 0; y < h; y++) if (far.at(w * STEP + 20, (y + 0.5) * STEP) <= SEA) for (let x = w - 4 - ragged(y); x < w; x++) drop(y * w + x);
    for (let x = 0; x < w; x++) if (far.at((x + 0.5) * STEP, h * STEP + 20) <= SEA) for (let y = h - ragged(x) - 2; y < h; y++) drop(y * w + x);
    mend(grid, far, w, h, cut);
    // The bare patch Quow leaves at the Hub is mountain under the spire.
    for (let y = (HUB[1] - 90) / STEP; y < (HUB[1] + 90) / STEP; y++) {
      for (let x = (HUB[0] - 90) / STEP; x < (HUB[0] + 90) / STEP; x++) {
        const n = (y | 0) * w + (x | 0);
        if (grid[n] === ICE && Math.hypot(x * STEP - HUB[0], y * STEP - HUB[1]) < 85) grid[n] = MOUNTAIN;
      }
    }
    // Which water is open is read before towns are given land to stand on: the bay under a
    // town is still sea to the river finder, not a thousand threads of blue.
    const unpatched = Uint8Array.from(grid);
    patch(grid, w, h, patches);
    const ground = Uint8Array.from(grid), away = new Uint8Array(w * h);
    let front = [];
    const source = new Int32Array(w * h);
    for (let n = w; n < w * h - w; n++) if (grid[n] > SEA && (!grid[n - 1] || !grid[n + 1] || !grid[n - w] || !grid[n + w])) { front.push(n); source[n] = n; }
    for (let d = 1; d <= REACH; d++) {
      const next = [];
      for (const n of front) {
        for (const m of [n - 1, n + 1, n - w, n + w]) {
          if (m < 0 || m >= w * h || ground[m] || Math.abs((m % w) - (n % w)) > 1) continue;
          if (far.at(((m % w) + 0.5) * STEP, (Math.floor(m / w) + 0.5) * STEP) <= SEA) continue;
          source[m] = source[n];
          ground[m] = Math.max(PLAIN, mirrored(grid, w, h, source[n], m)); away[m] = d; next.push(m);
        }
      }
      front = next;
    }

    // The colour wash, lit from the upper left so high ground stands up from low.
    const height = new Float32Array(w * h);
    for (let n = 0; n < w * h; n++) height[n] = ground[n] === MOUNTAIN ? 1 : ground[n] === ICE ? 0.5 : ground[n] === FOREST ? 0.3 : ground[n] > SEA ? 0.15 : 0;
    const blur = (src, radius) => {
      let a = src;
      for (const [stride, len] of [[1, w], [w, h], [1, w], [w, h]]) {
        const out = new Float32Array(w * h);
        for (let n = 0; n < w * h; n++) {
          const at = stride === 1 ? n % w : (n / w) | 0;
          let sum = 0;
          for (let k = -radius; k <= radius; k++) sum += a[at + k < 0 || at + k >= len ? n : n + k * stride];
          out[n] = sum / (2 * radius + 1);
        }
        a = out;
      }
      return a;
    };
    const high = blur(height, 5);
    // At the very border of the picture there is nothing to reach into, so it fades inwards
    // where there is land underneath.
    const atEdge = (x, y) => {
      const inset = Math.max(0, Math.min(x, h - 1 - y) - soft(x, y, 14, 6) * 34);
      // Sea fades into the sea beyond; land keeps its own shore where there is only sea past it.
      return inset >= REACH || (grid[y * w + x] > SEA && far.at((x + 0.5) * STEP, (y + 0.5) * STEP) <= SEA) ? 1 : inset / REACH;
    };
    const wash = layer(), wc = wash.getContext('2d'), px = wc.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = y * w + x, t = ground[n];
        if (!t) continue;
        const up = Math.max(0, y - 3) * w + Math.max(0, x - 3), down = Math.min(h - 1, y + 3) * w + Math.min(w - 1, x + 3);
        const light = t === SEA ? -Math.min(0.14, high[n] * 0.9) : (high[down] - high[up]) * -0.55;
        const grain = (hash(x, y) - 0.5) * 9 + (soft(x, y, 9) - 0.5) * 12;
        const [r, g, b] = WASH[t];
        px.data.set([r * (1 + light) + grain, g * (1 + light) + grain, b * (1 + light) + grain, grid[n] ? 255 * atEdge(x, y) : 255 * (1 - Math.max(0, away[n] + (soft(x, y, 10, 7) - 0.5) * 30) / (REACH + 1))], n * 4);
      }
    }
    wc.putImageData(px, 0, 0);

    // Coastlines: the edge of the blurred land, traced square by square so they curve.
    const land = blur(Float32Array.from(grid, (t) => (t > SEA ? 1 : 0)), 1);
    const wet = blur(Float32Array.from(grid, (t) => (t === SEA ? 1 : 0)), 1);
    const BLOCK = 32, coasts = new Map();
    for (let y = 0; y < h - 1; y++) {
      for (let x = 0; x < w - 1; x++) {
        const c = [y * w + x, y * w + x + 1, (y + 1) * w + x + 1, (y + 1) * w + x];
        if (!c.some((n) => wet[n] > 0.3)) continue;
        const v = c.map((n) => land[n] - 0.5), corner = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];
        const cross = [];
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          if (v[i] > 0 === v[j] > 0) continue;
          const t = v[i] / (v[i] - v[j]);
          cross.push((corner[i][0] + (corner[j][0] - corner[i][0]) * t + 0.5) * STEP, (corner[i][1] + (corner[j][1] - corner[i][1]) * t + 0.5) * STEP);
        }
        if (cross.length < 4) continue;
        const key = ((y / BLOCK) | 0) * 1000 + ((x / BLOCK) | 0);
        if (!coasts.has(key)) coasts.set(key, []);
        coasts.get(key).push(cross.slice(0, 4));
      }
    }
    return (art = { w, h, grid, wash, coasts, block: BLOCK * STEP, rivers: rivers(image, BLOCK * STEP, unpatched, w), ground, far });
  }

  // The blue threads of the picture, joined up pixel to pixel, to be inked as lines. Read at
  // full size, a tile at a time: a river is one pixel wide and any shrinking breaks it.
  function rivers(image, block, grid, gw) {
    const w = image.naturalWidth, h = image.naturalHeight, TILE = 1000;
    const c = document.createElement('canvas');
    c.width = c.height = TILE;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    const blue = new Uint8Array(w * h);
    for (let ty = 0; ty < h; ty += TILE) {
      for (let tx = 0; tx < w; tx += TILE) {
        const tw = Math.min(TILE, w - tx), th = Math.min(TILE, h - ty);
        g.clearRect(0, 0, TILE, TILE);
        g.drawImage(image, tx, ty, tw, th, 0, 0, tw, th);
        const d = g.getImageData(0, 0, tw, th).data;
        for (let y = 0; y < th; y++) {
          for (let x = 0; x < tw; x++) {
            const i = (y * tw + x) * 4;
            if (d[i + 2] > 180 && d[i] < 90 && d[i + 1] < 130) blue[(ty + y) * w + tx + x] = 1;
          }
        }
      }
    }
    // Open water is already washed in.
    const open = (x, y) => {
      const gx = (x / STEP) | 0, gy = (y / STEP) | 0;
      return [0, -1, 1, -gw, gw].some((o) => grid[gy * gw + gx + o] === SEA);
    };
    const lines = new Map();
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const n = y * w + x;
        if (!blue[n] || open(x, y)) continue;
        for (const [ox, oy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
          if (!blue[n + oy * w + ox] || (ox && oy && (blue[n + ox] || blue[n + oy * w]))) continue;
          const key = ((y / block) | 0) * 1000 + ((x / block) | 0);
          if (!lines.has(key)) lines.set(key, []);
          lines.get(key).push([x + 0.5, y + 0.5, x + ox + 0.5, y + oy + 0.5]);
        }
      }
    }
    return lines;
  }

  // ---- rivers, as water runs ----
  // The picture's stair-stepped threads, eased into curves that wander a little, thin at the
  // source and wider with all that joins them. Worked out in Disc pixels.
  function courses(lines) {
    const nodes = new Map();
    const node = (x, y) => {
      const key = x.toFixed(1) + ',' + y.toFixed(1);
      if (!nodes.has(key)) nodes.set(key, { x, y, to: new Set() });
      return nodes.get(key);
    };
    for (const list of lines.values()) {
      for (const [ax, ay, bx, by] of list) {
        const a = node(ax, ay), b = node(bx, by);
        if (a !== b) { a.to.add(b); b.to.add(a); }
      }
    }
    // How many squares off open water lies: a river is followed up from the end nearest it.
    const shore = ({ x, y }) => {
      const cx = (x / STEP) | 0, cy = (y / STEP) | 0;
      for (let r = 0; r <= 12; r++) {
        for (let j = -r; j <= r; j++) {
          for (let i = -r; i <= r; i += Math.abs(j) === r ? 1 : 2 * r || 1) {
            if (art.grid[(cy + j) * art.w + cx + i] === SEA) return r;
          }
        }
      }
      return 99;
    };
    const out = [], done = new Set();
    for (const first of nodes.values()) {
      if (done.has(first)) continue;
      const whole = [first];
      done.add(first);
      for (let i = 0; i < whole.length; i++) for (const n of whole[i].to) if (!done.has(n)) { done.add(n); whole.push(n); }
      const ends = whole.filter((n) => n.to.size === 1).map((n) => [shore(n), n]).sort((a, b) => a[0] - b[0]);
      const root = ends.length ? ends[0][1] : first;
      const order = [root], seen = new Set(order);
      for (const n of whole) { n.up = []; n.flow = 0; }
      for (let i = 0; i < order.length; i++) {
        for (const n of order[i].to) if (!seen.has(n)) { seen.add(n); order.push(n); order[i].up.push(n); }
      }
      // The water at a place is all the river there is above it.
      for (let i = order.length - 1; i >= 0; i--) {
        for (const n of order[i].up) order[i].flow += n.flow + Math.hypot(n.x - order[i].x, n.y - order[i].y);
      }
      if (root.flow < 6) continue;
      for (const from of order) {
        if (from !== root && from.up.length === 1) continue;
        for (let next of from.up) {
          const path = [from, next];
          while (next.up.length === 1) path.push(next = next.up[0]);
          wind(path, out);
        }
      }
    }
    return out;
  }

  function wind(path, out) {
    // Even steps first, so that a long straight reach bends as readily as a short one.
    const pts = [[path[0].x, path[0].y, path[0].flow]];
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], steps = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 1.5));
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        pts.push([a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.flow + (b.flow - a.flow) * t]);
      }
    }
    for (let pass = 0; pass < 4; pass++) {
      let before = pts[0].slice();
      for (let i = 1; i < pts.length - 1; i++) {
        const here = pts[i].slice();
        for (const k of [0, 1]) pts[i][k] = (before[k] + 2 * here[k] + pts[i + 1][k]) / 4;
        before = here;
      }
    }
    const along = [0];
    for (let i = 1; i < pts.length; i++) along.push(along[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const long = along[along.length - 1], phase = 6.3 * hash(pts[0][0] | 0, pts[0][1] | 0, 7);
    // It wanders, but not at its ends, where it meets the others.
    const bent = pts.map(([x, y, flow], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], gap = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const s = along[i], sway = 1.1 * (Math.sin(s / 2.6 + phase) + 0.5 * Math.sin(s / 1.15 + 2 * phase)) * Math.min(1, s / 6, (long - s) / 6);
      return [x - ((b[1] - a[1]) / gap) * sway, y + ((b[0] - a[0]) / gap) * sway, flow];
    });
    for (let i = 0; i < bent.length - 1; i += 8) {
      const piece = bent.slice(i, i + 9), xs = piece.map((q) => q[0]), ys = piece.map((q) => q[1]);
      const size = Math.round(7 * Math.sqrt(Math.min(1, piece[piece.length >> 1][2] / 260)));
      out.push({ piece, size, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
    }
  }

  // How broad a reach of this size is drawn, in screen pixels.
  const broad = (size, u) => Math.max(0.6 + size / 5, Math.min(1.5 + size * 1.25, u * (0.7 + size * 0.42)));

  function rivering(ctx, sx, sy, u, x0, y0, x1, y1) {
    if (art.flow?.from !== art.rivers) art.flow = { from: art.rivers, list: courses(art.rivers) };
    const sizes = Array.from({ length: 8 }, () => []);
    for (const c of art.flow.list) {
      if (c.box[2] > x0 - 10 && c.box[0] < x1 + 10 && c.box[3] > y0 - 10 && c.box[1] < y1 + 10) sizes[c.size].push(c.piece);
    }
    const width = (size) => broad(size, u);
    const pass = (thick, colour, dash = []) => {
      ctx.strokeStyle = colour; ctx.setLineDash(dash);
      sizes.forEach((pieces, size) => {
        const wide = thick(width(size));
        if (!pieces.length || !wide) return;
        ctx.lineWidth = wide;
        ctx.beginPath();
        for (const p of pieces) {
          ctx.moveTo(sx(p[0][0]), sy(p[0][1]));
          for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(sx(p[i][0]), sy(p[i][1]), sx((p[i][0] + p[i + 1][0]) / 2), sy((p[i][1] + p[i + 1][1]) / 2));
          ctx.lineTo(sx(p[p.length - 1][0]), sy(p[p.length - 1][1]));
        }
        ctx.stroke();
      });
      ctx.setLineDash([]);
    };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // Damp ground either side, the inked banks, the water, and light on the broader reaches.
    pass((w) => w * 2.4 + 3, 'rgba(128,148,88,.17)');
    pass((w) => w + Math.max(0.8, Math.min(2.4, u * 0.9)), '#4f7686');
    pass((w) => w, '#92c2e2');
    pass((w) => (w > 4 ? w * 0.18 : 0), 'rgba(232,244,244,.9)', [9, 14]);
  }

  // Where a country road meets a river there is a bridge. Found once for the roads as they lie.
  function crossings(sheet) {
    if (sheet.spans?.of === art.flow) return sheet.spans.list;
    const { disc } = sheet, CELL = 64, grid = new Map(), list = [];
    for (const { piece, size } of art.flow?.list || []) {
      for (let i = 1; i < piece.length; i++) {
        const seg = [disc.x + piece[i - 1][0] * disc.scale, disc.y + piece[i - 1][1] * disc.scale, disc.x + piece[i][0] * disc.scale, disc.y + piece[i][1] * disc.scale, size];
        const key = ((seg[0] / CELL) | 0) + ',' + ((seg[1] / CELL) | 0);
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(seg);
      }
    }
    for (const { points } of sheet.trails || []) {
      for (let i = 1; i < points.length; i++) {
        const [ax, ay] = points[i - 1], [bx, by] = points[i];
        for (let cx = ((Math.min(ax, bx) / CELL) | 0) - 1; cx <= ((Math.max(ax, bx) / CELL) | 0) + 1; cx++) {
          for (let cy = ((Math.min(ay, by) / CELL) | 0) - 1; cy <= ((Math.max(ay, by) / CELL) | 0) + 1; cy++) {
            for (const [x1, y1, x2, y2, size] of grid.get(cx + ',' + cy) || []) {
              const den = (bx - ax) * (y2 - y1) - (by - ay) * (x2 - x1);
              if (!den) continue;
              const t = ((x1 - ax) * (y2 - y1) - (y1 - ay) * (x2 - x1)) / den, s = ((x1 - ax) * (by - ay) - (y1 - ay) * (bx - ax)) / den;
              if (t < 0 || t > 1 || s < 0 || s > 1) continue;
              const x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
              // A winding river can cross a road twice in a yard: one bridge serves.
              if (!list.some((o) => Math.hypot(o.x - x, o.y - y) < 24)) list.push({ x, y, angle: Math.atan2(by - ay, bx - ax), size });
            }
          }
        }
      }
    }
    sheet.spans = { of: art.flow, list };
    return list;
  }

  function bridges(ctx, sheet, sx, sy, z, u, w, h) {
    const road = Math.max(1.5, Math.min(3, 2.4 * z));
    for (const { x, y, angle, size } of crossings(sheet)) {
      const px = sx(x), py = sy(y);
      if (px < -40 || py < -40 || px > w + 40 || py > h + 40) continue;
      const long = Math.max(road * 4, broad(size, u) * 1.5 + road * 3), wide = road * 3.4;
      // Too small to be seen as anything but a blot.
      if (long < 7) continue;
      ctx.save();
      ctx.translate(px, py); ctx.rotate(angle);
      ctx.fillStyle = 'rgba(40,62,86,.25)'; ctx.fillRect(-long / 2 + 1, -wide / 2 + 2.5, long, wide);
      ctx.fillStyle = '#e8d9b2'; ctx.fillRect(-long / 2, -wide / 2, long, wide);
      ctx.strokeStyle = '#6b5636'; ctx.lineWidth = Math.max(1, road * 0.7); ctx.lineCap = 'round';
      ctx.beginPath();
      for (const side of [-1, 1]) {
        // Parapets, splayed at either end.
        ctx.moveTo(-long / 2 - road, side * (wide / 2 + road)); ctx.lineTo(-long / 2 + road, side * wide / 2);
        ctx.lineTo(long / 2 - road, side * wide / 2); ctx.lineTo(long / 2 + road, side * (wide / 2 + road));
      }
      ctx.stroke();
      ctx.strokeStyle = '#6a3a18'; ctx.lineWidth = road * 0.8; ctx.setLineDash([road * 2, road * 1.6]);
      ctx.beginPath(); ctx.moveTo(-long / 2, 0); ctx.lineTo(long / 2, 0); ctx.stroke();
      ctx.restore();
    }
  }

  // ---- roads, drawn as a traveller would mark them ----
  // Single paths joined end to end into as few long lines as they will make.
  function chain(links) {
    const at = new Map(), used = new Set(), lines = [];
    links.forEach((l, i) => {
      for (const [from, to] of [[[l[0], l[1]], [l[2], l[3]]], [[l[2], l[3]], [l[0], l[1]]]]) {
        const key = String(from);
        if (!at.has(key)) at.set(key, []);
        at.get(key).push([i, to]);
      }
    });
    // Start from the ends and forks first, so a road runs through unbroken between them.
    for (const [key, ways] of [...at].sort((a, b) => (a[1].length === 2) - (b[1].length === 2))) {
      for (;;) {
        let next = ways.find(([i]) => !used.has(i));
        if (!next) break;
        const line = [key.split(',').map(Number)];
        while (next) {
          used.add(next[0]);
          line.push(next[1]);
          const on = at.get(String(next[1]));
          next = on.length === 2 ? on.find(([i]) => !used.has(i)) : null;
        }
        lines.push(line);
      }
    }
    return lines;
  }

  // Wilderness roads are a point to every mile: keep the towns' own rooms, and of the rest
  // only one now and then.
  function thin(points, rooms) {
    const out = [points[0]];
    for (let i = 1; i < points.length - 1; i++) {
      const [x, y] = points[i], [px, py] = out[out.length - 1], [ex, ey] = points[points.length - 1];
      if (rooms.has(String(points[i])) || (Math.hypot(x - px, y - py) > 34 && Math.hypot(x - ex, y - ey) > 20)) out.push(points[i]);
    }
    out.push(points[points.length - 1]);
    return out;
  }

  // A line as a pen would make it: long straight stretches wander a little. Its places are
  // fixed on the map, so it does not shift as you look.
  function pen(points) {
    const out = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i];
      const length = Math.hypot(bx - ax, by - ay), bits = Math.ceil(length / 45);
      for (let k = 1; k < bits; k++) {
        const x = ax + ((bx - ax) * k) / bits, y = ay + ((by - ay) * k) / bits;
        const sway = (hash(Math.round(x), Math.round(y), 7) - 0.5) * 14;
        out.push([x - ((by - ay) / length) * sway, y + ((bx - ax) / length) * sway]);
      }
      out.push(points[i]);
    }
    const xs = out.map((p) => p[0]), ys = out.map((p) => p[1]);
    return { points: out, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
  }

  // A smooth line through every point, so ends and forks meet exactly.
  function path(ctx, points, sx, sy) {
    ctx.moveTo(sx(points[0][0]), sy(points[0][1]));
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1], before = points[i - 1] || a, after = points[i + 2] || b;
      const reach = Math.hypot(b[0] - a[0], b[1] - a[1]) / 3;
      // The bend at a point follows its neighbours, but never so far that the line loops.
      const lean = (from, to) => {
        const x = (to[0] - from[0]) / 6, y = (to[1] - from[1]) / 6, k = Math.min(1, reach / (Math.hypot(x, y) || 1));
        return [x * k, y * k];
      };
      const [ux, uy] = lean(before, b), [vx, vy] = lean(a, after);
      ctx.bezierCurveTo(sx(a[0] + ux), sy(a[1] + uy), sx(b[0] - vx), sy(b[1] - vy), sx(b[0]), sy(b[1]));
    }
  }

  // Roads are dashed ink; the short ways to doors are a faint line. z is screen pixels to
  // one sheet unit.
  function trails(ctx, roads, ways, sx, sy, z, w, h) {
    const draw = (lines) => {
      ctx.beginPath();
      for (const { points, box } of lines) {
        if (sx(box[2]) < 0 || sx(box[0]) > w || sy(box[3]) < 0 || sy(box[1]) > h) continue;
        path(ctx, points, sx, sy);
      }
    };
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const width = Math.max(1.5, Math.min(3, 2.4 * z));
    draw(ways);
    ctx.strokeStyle = 'rgba(106,58,24,.6)'; ctx.lineWidth = width * 0.6; ctx.stroke();
    draw(roads);
    ctx.strokeStyle = 'rgba(247,238,205,.9)'; ctx.lineWidth = width * 3; ctx.stroke();
    ctx.setLineDash([width * 3.2, width * 2.4]);
    ctx.strokeStyle = '#6a3a18'; ctx.lineWidth = width; ctx.stroke();
    ctx.restore();
  }

  // The built-up ground of a city, following its streets, in place of any outline.
  function town(ctx, rooms, sx, sy, radius) {
    for (const [spread, colour] of [[0.14, 'rgba(226,202,150,.45)'], [0.075, '#e7d6a8']]) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      for (const r of rooms) {
        const x = sx(r[1]), y = sy(r[2]);
        ctx.moveTo(x + radius * spread, y);
        ctx.arc(x, y, radius * spread, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }

  // ---- the pen drawings, each about one unit across, feet at (0, 0) ----
  const INK = '#6b4526';
  function peak(c, r, snow) {
    const lean = (r - 0.5) * 0.3;
    c.fillStyle = snow ? '#f1ede0' : '#dcc596';
    c.beginPath(); c.moveTo(-0.7, 0); c.lineTo(lean - 0.12, -0.72); c.lineTo(lean, -0.9 - r * 0.2); c.lineTo(lean + 0.2, -0.6); c.lineTo(0.7, 0); c.fill();
    c.fillStyle = 'rgba(112,74,40,.42)';
    c.beginPath(); c.moveTo(lean, -0.9 - r * 0.2); c.lineTo(lean + 0.2, -0.6); c.lineTo(0.7, 0); c.lineTo(0.18, 0); c.lineTo(lean + 0.1, -0.4); c.lineTo(lean - 0.04, -0.62); c.fill();
    c.beginPath(); c.moveTo(-0.7, 0); c.lineTo(lean - 0.12, -0.72); c.lineTo(lean, -0.9 - r * 0.2); c.lineTo(lean + 0.2, -0.6); c.lineTo(0.7, 0);
    for (const x of [0.28, 0.4, 0.52]) { c.moveTo(x, -0.04); c.lineTo(x - 0.1, -0.3 + x * 0.2); }
    c.stroke();
  }
  function tree(c, r) {
    c.fillStyle = r > 0.5 ? '#9a9a58' : '#adaa66';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -0.25); c.stroke();
    c.beginPath();
    if (r > 0.72) { c.moveTo(-0.32, -0.2); c.lineTo(0, -1); c.lineTo(0.32, -0.2); c.closePath(); }
    else c.arc(0, -0.52, 0.34, 0, Math.PI * 2);
    c.fill(); c.stroke();
    c.fillStyle = 'rgba(70,58,24,.35)';
    c.beginPath(); c.arc(0.12, -0.45, 0.17, 0, Math.PI * 2); c.fill();
  }
  const curve = (c, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(p[2], p[3], p[4], p[5]); c.stroke(); };

  // [ground, spacing in Disc pixels, size, how often, drawing]
  const SYMBOLS = [
    [MOUNTAIN, 38, 25, 0.6, (c, r) => peak(c, r, false)],
    [ICE, 52, 22, 0.35, (c, r) => peak(c, r, true)],
    [FOREST, 13, 11, 0.9, tree],
    [PLAIN, 34, 9, 0.22, (c, r) => { if (r > 0.75) return tree(c, r); curve(c, -0.5, -0.4, -0.3, 0, -0.1, 0); curve(c, 0.5, -0.5, 0.2, 0, 0.1, 0); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -0.55); c.stroke(); }],
    [SCRUB, 28, 10, 0.3, (c) => { curve(c, -0.7, 0, 0, -0.55, 0.7, 0); }],
    [DESERT, 26, 16, 0.45, (c, r) => { curve(c, -0.7, 0, -0.1, -0.5, 0.35, -0.25); curve(c, 0.35, -0.25, 0.5, -0.1, 0.8, 0); if (r > 0.6) { c.fillStyle = INK; for (const x of [-0.3, 0, 0.3]) c.fillRect(x, 0.2, 0.06, 0.06); } }],
    [FIELD, 26, 13, 0.55, (c, r) => { c.beginPath(); for (let i = -2; i <= 2; i++) { c.moveTo(i * 0.17 - 0.2 * r, -0.5); c.lineTo(i * 0.17 + 0.1, 0); } c.stroke(); }],
    [SEA, 60, 14, 0.3, (c) => { c.strokeStyle = 'rgba(70,104,116,.65)'; curve(c, -0.8, 0, -0.5, -0.35, -0.2, 0); curve(c, -0.2, 0, 0.1, -0.35, 0.4, 0); c.strokeStyle = INK; }],
  ];

  // sx, sy turn Disc pixels into screen pixels; u is screen pixels to one Disc pixel.
  // busy holds the Disc squares that have rooms on them, so nothing is drawn over the streets.
  function draw(ctx, sx, sy, u, w, h, busy) {
    if (!(u > 0)) return;
    const { ground, wash, coasts, block, far } = art;
    const x0 = -sx(0) / u, y0 = -sy(0) / u, x1 = x0 + w / u, y1 = y0 + h / u;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    // The rest of the Disc first: Quow's part is laid over it.
    ctx.drawImage(far.picture, sx(far.x0), sy(far.y0), far.span * u, far.span * u);
    ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1, Math.min(3, 1.6 * u));
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [ax, ay, bx, by] of far.shore) { ctx.moveTo(sx(ax), sy(ay)); ctx.lineTo(sx(bx), sy(by)); }
    ctx.stroke();
    rim(ctx, sx, sy, u);
    ctx.drawImage(wash, sx(0), sy(0), art.w * STEP * u, art.h * STEP * u);

    // Coast: a soft shallow-water line, then the ink one.
    const trace = (width, colour, lines = coasts) => {
      ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let by = Math.max(0, Math.floor(y0 / block)); by <= y1 / block; by++) {
        for (let bx = Math.max(0, Math.floor(x0 / block)); bx <= x1 / block; bx++) {
          for (const [ax, ay, cx, cy] of lines.get(by * 1000 + bx) || []) { ctx.moveTo(sx(ax), sy(ay)); ctx.lineTo(sx(cx), sy(cy)); }
        }
      }
      ctx.stroke();
    };
    trace(Math.max(3, Math.min(16, 12 * u)), 'rgba(120,150,150,.35)');
    trace(Math.max(1, Math.min(3, 1.6 * u)), INK);
    rivering(ctx, sx, sy, u, x0, y0, x1, y1);

    for (const [kind, gap, size, often, pen] of SYMBOLS) {
      // Zoomed out, fewer and larger drawings stand for the many.
      let skip = 1;
      while (gap * skip * u < 9) skip *= 2;
      const space = gap * skip, big = Math.min(size * Math.sqrt(skip) * u, 34);
      if (big < 3.5) continue;
      for (let j = Math.floor(y0 / space) - 1; j <= y1 / space + 1; j++) {
        for (let i = Math.floor(x0 / space) - 1; i <= x1 / space + 1; i++) {
          const x = (i + 0.15 + 0.7 * hash(i, j, 1) + (j & 1) * 0.5) * space, y = (j + 0.15 + 0.7 * hash(i, j, 2)) * space;
          const gx = (x / STEP) | 0, gy = (y / STEP) | 0;
          const mapped = gx < 0 || gy < 0 || gx >= art.w || gy >= art.h ? OFF : ground[gy * art.w + gx];
          if ((mapped || far.at(x, y)) !== kind || hash(i, j, 3) > often) continue;
          if (busy?.has(((x / 12) | 0) + ',' + ((y / 12) | 0))) continue;
          const s = big * (0.8 + 0.4 * hash(i, j, 4));
          ctx.save();
          ctx.translate(sx(x), sy(y)); ctx.scale(s, s);
          ctx.strokeStyle = INK; ctx.lineWidth = Math.min(1.3, s * 0.12) / s; ctx.lineJoin = 'round';
          pen(ctx, hash(i, j, 5));
          ctx.restore();
        }
      }
    }
    hub(ctx, sx, sy, u);
    ctx.restore();
  }

  // A city's river, carried on from the edge of its picture to the sea and to the river that
  // feeds it. Returns the stretches to draw, in sheet units.
  // A region's picture has its own rivers, which run beside its roads as they should. Inside the
  // region they take the place of the Disc's.
  function streams(sheet) {
    const { disc } = sheet, block = art.block;
    art.own = art.own || art.rivers;
    const toDisc = ([x, y]) => [(x - disc.x) / disc.scale, (y - disc.y) / disc.scale];
    const regions = sheet.parts.filter((p) => p.streams?.length).map((p) => {
      const lines = p.streams.map((line) => line.map(toDisc));
      const all = [...lines.flat(), ...(p.journeys || []).flatMap(({ points }) => points.map(toDisc))];
      const xs = all.map((q) => q[0]), ys = all.map((q) => q[1]);
      return { lines, box: [Math.min(...xs) - 20, Math.min(...ys) - 20, Math.max(...xs) + 20, Math.max(...ys) + 20] };
    });
    const within = (x, y) => regions.some(({ box }) => x > box[0] && y > box[1] && x < box[2] && y < box[3]);
    const kept = new Map([...art.own].map(([key, list]) => [key, list.filter(([x1, y1, x2, y2]) => !within((x1 + x2) / 2, (y1 + y2) / 2))]));
    const outer = [...kept.values()].flat().flatMap(([x1, y1, x2, y2]) => [[x1, y1], [x2, y2]]);
    const add = ([x1, y1], [x2, y2]) => {
      const key = ((y1 / block) | 0) * 1000 + ((x1 / block) | 0);
      if (!kept.has(key)) kept.set(key, []);
      kept.get(key).push([x1, y1, x2, y2]);
    };
    // The nearest open water within reach of a river's end.
    const sea = ([x, y], reach) => {
      let near = null, best = reach;
      for (let cy = ((y - reach) / STEP) | 0; cy <= (y + reach) / STEP; cy++) {
        for (let cx = ((x - reach) / STEP) | 0; cx <= (x + reach) / STEP; cx++) {
          const at = [(cx + 0.5) * STEP, (cy + 0.5) * STEP], gap = Math.hypot(at[0] - x, at[1] - y);
          if (art.grid[cy * art.w + cx] === SEA && gap < best) { best = gap; near = at; }
        }
      }
      return near;
    };
    for (const { lines, box } of regions) {
      for (const line of lines) {
        for (let i = 1; i < line.length; i++) add(line[i - 1], line[i]);
        // Where a river runs off the region's picture, it goes on to meet the Disc's.
        for (const end of [line[0], line[line.length - 1]]) {
          const shore = sea(end, 30);
          if (shore) { add(end, shore); continue; }
          if (Math.min(end[0] - box[0], end[1] - box[1], box[2] - end[0], box[3] - end[1]) > 40) continue;
          let near = null, best = 90;
          for (const q of outer) {
            const gap = Math.hypot(q[0] - end[0], q[1] - end[1]);
            if (gap < best) { best = gap; near = q; }
          }
          if (near) add(end, near);
        }
      }
    }
    art.rivers = kept;
  }

  function mouths(sheet) {
    const { disc } = sheet, out = [];
    for (const p of sheet.parts.filter((q) => q.mouths)) {
      const toDisc = ([x, y]) => [(x - disc.x) / disc.scale, (y - disc.y) / disc.scale];
      const centre = toDisc([p.city.x, p.city.y]), radius = (p.city.radius / disc.scale) * 1.15;
      const inside = (x, y) => Math.hypot(x - centre[0], y - centre[1]) < radius;
      // The Disc's own line of this river would run on under the streets.
      for (const [key, list] of art.rivers) art.rivers.set(key, list.filter(([x1, y1, x2, y2]) => !inside((x1 + x2) / 2, (y1 + y2) / 2)));
      art.flow = null;
      const points = [...art.rivers.values()].flat().flatMap(([x1, y1, x2, y2]) => [[x1, y1], [x2, y2]]);
      for (const [px, py, wide, onto] of p.mouths) {
        const from = [px * p.scale + p.ox, py * p.scale + p.oy], at = toDisc(from);
        let end;
        if (onto === 'sea') {
          let x = at[0];
          while (x > at[0] - 80 && art.grid[((at[1] / STEP) | 0) * art.w + ((x / STEP) | 0)] !== SEA) x -= 1;
          end = [x - 4, at[1]];
        } else {
          const gap = (q) => Math.hypot(q[0] - at[0], q[1] - at[1]);
          end = points.filter(([x, y]) => x > at[0] && !inside(x, y)).sort((a, b) => gap(a) - gap(b))[0];
        }
        // The link takes the place of the Disc's line below where it joins, or there would be two.
        if (end && onto !== 'sea') {
          const reach = Math.hypot(end[0] - centre[0], end[1] - centre[1]);
          const below = (x, y) => x > centre[0] && Math.hypot(x - centre[0], y - centre[1]) < reach;
          for (const [key, list] of art.rivers) art.rivers.set(key, list.filter(([x1, y1, x2, y2]) => !below((x1 + x2) / 2, (y1 + y2) / 2)));
        }
        if (end) out.push({ from, to: [disc.x + end[0] * disc.scale, disc.y + end[1] * disc.scale], wide: wide * p.scale, sea: onto === 'sea', join: end });
      }
    }
    return out;
  }

  // Each stretch leaves the city level, then turns to where it is going, changing width on the way.
  function waters(ctx, list, sx, sy, z, u) {
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const line = Math.max(1, Math.min(5, 2.4 * u));
    for (const { from, to, wide, sea, join } of list) {
      const a = [sx(from[0]), sy(from[1])], b = [sx(to[0]), sy(to[1])];
      // Where it meets a river it is as broad as that river is there.
      let size = 0, near = Infinity;
      if (!sea) {
        for (const c of art.flow?.list || []) for (const [x, y] of c.piece) { const gap = Math.hypot(x - join[0], y - join[1]); if (gap < near) { near = gap; size = c.size; } }
      }
      const start = wide * z, finish = sea ? wide * z * 2 : broad(size, u);
      const c1 = [a[0] + (sea ? (b[0] - a[0]) * 0.5 : Math.max(16 * z, (b[0] - a[0]) * 0.5)), a[1]], c2 = sea ? [b[0] - (b[0] - a[0]) * 0.3, b[1]] : [b[0], b[1] + (a[1] - b[1]) * 0.6];
      const left = [], right = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24, v = 1 - t;
        const at = (k) => v * v * v * a[k] + 3 * v * v * t * c1[k] + 3 * v * t * t * c2[k] + t * t * t * b[k];
        const lean = (k) => v * v * (c1[k] - a[k]) + 2 * v * t * (c2[k] - c1[k]) + t * t * (b[k] - c2[k]);
        const x = at(0), y = at(1), dx = lean(0), dy = lean(1), length = Math.hypot(dx, dy) || 1;
        const half = (start + (finish - start) * t) / 2, nx = -dy / length, ny = dx / length;
        // Inland it wanders as the other rivers do.
        const sway = sea ? 0 : 1.6 * u * Math.sin(t * 17) * Math.min(1, t * 4, (1 - t) * 4);
        left.push([x + nx * (sway + half), y + ny * (sway + half)]); right.push([x + nx * (sway - half), y + ny * (sway - half)]);
      }
      const colour = ctx.createLinearGradient(...a, ...b);
      colour.addColorStop(0, '#92c2e2');
      if (sea) { colour.addColorStop(0.55, '#a9c6d4'); colour.addColorStop(1, 'rgba(183,202,198,0)'); }
      else colour.addColorStop(1, '#92c2e2');
      ctx.fillStyle = colour;
      ctx.beginPath();
      [...left, ...[...right].reverse()].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
      ctx.fill();
      // Its two banks, inked like the other rivers.
      ctx.strokeStyle = '#4f7686'; ctx.lineWidth = Math.max(0.6, Math.min(1.2, u * 0.45));
      for (const bank of sea ? [left.slice(0, 17), right.slice(0, 17)] : [left, right]) {
        ctx.beginPath();
        bank.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // The edge of the world: the sea runs to it and falls off.
  function rim(ctx, sx, sy, u) {
    const { x, y, r } = FarLands.RIM, cx = sx(x), cy = sy(y), round = r * u;
    ctx.strokeStyle = INK;
    for (const [out, width] of [[0, 3], [26, 1.2]]) {
      ctx.lineWidth = width;
      ctx.beginPath(); ctx.arc(cx, cy, round + out * u + (out ? 3 : 0), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(70,104,116,.7)';
    ctx.beginPath();
    for (let i = 0; i < 720; i++) {
      const a = (i / 720) * Math.PI * 2, long = 60 + hash(i, 0, 13) * 110;
      const x1 = cx + Math.cos(a) * (round + 34 * u), y1 = cy + Math.sin(a) * (round + 34 * u);
      ctx.moveTo(x1, y1); ctx.lineTo(x1 + Math.cos(a) * long * u, y1 + Math.sin(a) * long * u);
    }
    ctx.stroke();
  }

  // The names of lands and seas, spaced out as on a printed map; they fade as you come close.
  function lettering(ctx, sx, sy, u) {
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const write = ([text, x, y, size], font, colour, spacing) => {
      const tall = Math.min(34, size * u * 2.2 < 9 && size >= 40 ? 9 : size * u * 2.2);
      if (tall < 9 || size * u > 60) return;
      ctx.font = `${font} ${tall}px Georgia, "Times New Roman", serif`;
      ctx.letterSpacing = spacing * tall + 'px';
      ctx.lineWidth = tall / 5; ctx.strokeStyle = 'rgba(240,228,190,.75)'; ctx.strokeText(text, sx(x), sy(y));
      ctx.fillStyle = colour; ctx.fillText(text, sx(x), sy(y));
    };
    for (const land of [...LANDS, ...FarLands.NAMES]) write(land, 'bold', '#8c2f16', 0.22);
    for (const sea of [...SEAS, ...FarLands.SEAS]) write(sea, 'italic', '#2f5a68', 0.12);
    ctx.restore();
  }

  // A compass in the corner, and the edges of the parchment browned.
  function frame(ctx, w, h) {
    ctx.save();
    const shade = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.58);
    shade.addColorStop(0, 'rgba(90,55,20,0)'); shade.addColorStop(1, 'rgba(70,40,12,.42)');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, w, h);
    ctx.translate(w - 52, h - 58);
    ctx.fillStyle = 'rgba(240,228,190,.85)'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const long = i % 2 ? 14 : 28;
      ctx.save(); ctx.rotate((i * Math.PI) / 4);
      for (const [side, colour] of [[-1, '#6b4526'], [1, '#d8bf8a']]) {
        ctx.fillStyle = colour; ctx.beginPath(); ctx.moveTo(0, -long); ctx.lineTo(side * 5, -4); ctx.lineTo(0, 0); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    // On this map the Hub lies to the right and the Rim to the left.
    ctx.font = 'italic bold 11px Georgia, serif'; ctx.fillStyle = '#8c2f16'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [text, x, y] of [['Hub', 41, 0], ['Rim', -41, 0]]) ctx.fillText(text, x, y);
    ctx.restore();
  }

  return { prepare, draw, lettering, frame, chain, thin, pen, trails, town, streams, mouths, waters, bridges };
})();
