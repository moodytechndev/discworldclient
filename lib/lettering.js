'use strict';
// Reads the lettering on Quow's pictures: street, shop and place names in a small capital font,
// six pixels high. Each letter is given here column by column, top to bottom. Finds his boats too.
const SHAPES = {
  A: '.#####,#..#..,#..#..,.#####', B: '######,#.#..#,#.#..#,.#.##.', C: '.####.,#....#,#....#,.#..#.',
  D: '######,#....#,#....#,.####.', E: '######,#..#.#,#....#', F: '######,#..#..,#.....',
  G: '.####.,#....#,#..#.#,#..###', H: '######,...#..,...#..,######', I: '#....#,######,#....#',
  J: '....#.,.....#,.....#,#####.', K: '######,...#..,..###.,##..##', L: '######,.....#,.....#',
  M: '######,#.....,.##...,#.....,######', N: '######,##....,..##..,....##,######', O: '.####.,#....#,#....#,.####.',
  P: '######,#..#..,#..#..,.##...', R: '######,#..#..,#..#..,.##.##', S: '.##.#.,#.#..#,#..#.#,.#.##.',
  T: '#.....,######,#.....', U: '#####.,.....#,.....#,#####.', V: '##....,..##..,....##,..##..,##....',
  W: '####..,....##,..##..,....##,####..', X: '##..##,..##..,..##..,##..##', Y: '##....,..#...,...###,..#...,##....',
  Q: '.####.,#....#,#...##,.#####,.....#', Z: '#...##,#..#.#,#.#..#,##...#', '&': '.#.##.,#.#..#,.#.##.,...#.#',
  '-': '...#..,...#..', '/': '....##,..##..,##....',
};
// Some letters turn up in a second shape.
const ALSO = [['-', '..#...,..#...'], ['J', '.....#,.....#,#####.'], ['I', '######'], ['G', '.####.,#....#,#....#,#..###'],
  ['C', '.####.,#....#,#....#'], ['F', '######,#..#..,#..#..,#.....']];
// A column of a letter as six bits, the top row first.
const column = (s) => [...s].reduce((n, c) => n * 2 + (c === '#' ? 1 : 0), 0);
const GLYPHS = [...Object.entries(SHAPES), ...ALSO].map(([letter, shape]) => ({ letter, cols: shape.split(',').map(column) }))
  .sort((a, b) => b.cols.length - a.cols.length);

// The colours he letters in.
const INKS = { black: [0, 0, 0], grey: [132, 132, 132], red: [255, 0, 0] };

function mask(img, [r, g, b]) {
  const out = new Uint8Array(img.width * img.height);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const p = img.pixel(x, y);
      if (Math.abs((p >> 16) - r) < 45 && Math.abs(((p >> 8) & 255) - g) < 45 && Math.abs((p & 255) - b) < 45) out[y * img.width + x] = 1;
    }
  }
  return out;
}

// Every run of letters on one line of the picture: [{x, y, w, text}].
function read(img, ink) {
  const { width, height } = img;
  const m = mask(img, ink);
  const found = [];
  const codes = new Uint8Array(width + 8), clear = new Uint8Array(width + 8);
  for (let y = 0; y <= height - 6; y++) {
    for (let x = 0; x < width; x++) {
      let n = 0;
      for (let j = 0; j < 6; j++) n = n * 2 + m[(y + j) * width + x];
      codes[x] = n;
      // Lettering stands clear: nothing of its own colour touches it from above or below.
      clear[x] = (y === 0 || !m[(y - 1) * width + x]) && (y + 6 >= height || !m[(y + 6) * width + x]) ? 1 : 0;
    }
    let run = null;
    const close = () => { if (run) found.push(run); run = null; };
    for (let x = 0; x < width; x++) {
      if (!codes[x]) continue;
      const after = run && x - (run.x + run.w) <= 3;
      // Stops, commas and apostrophes follow a letter closely. A comma hangs a dot below the line,
      // an apostrophe stands a dot above it.
      if (after && x - (run.x + run.w) <= 2 && !codes[x + 1] && /[A-Z]$/.test(run.text)) {
        const below = y + 6 < height && m[(y + 6) * width + x], above = y > 0 && m[(y - 1) * width + x];
        const mark = codes[x] === 1 ? (below ? ',' : '.') : codes[x] === 32 && above ? "'" : '';
        if (mark) { run.text += mark; run.w = x + 1 - run.x; continue; }
      }
      if (x > 0 && codes[x - 1] && !(run && run.x + run.w === x)) continue;
      // Something may brush a corner of a wide letter; more than that and it is part of a drawing.
      const g = GLYPHS.find(({ cols }) => cols.every((c, i) => codes[x + i] === c)
        && cols.filter((c, i) => !clear[x + i]).length <= (cols.length >= 4 ? 2 : 0));
      if (!g) continue;
      // Nothing in one label follows a hyphen at a distance: that is the label next door.
      if (!after || (run.text.endsWith('-') && x - (run.x + run.w) >= 2)) close();
      if (!run) run = { x, y, w: 0, text: '' };
      else if (x - (run.x + run.w) >= 3) run.text += ' ';
      run.text += g.letter;
      run.w = x + g.cols.length - run.x;
      x += g.cols.length - 1;
    }
    close();
  }
  // Lines and rooms can look like an upright letter or two: real words have more to them.
  // Half of a word broken over two lines ("WA", "TER") may be only two letters.
  return found.filter((r) => /[^ILTH\- /.,']/.test(r.text) && r.text.replace(/[^A-Z]/g, '').length >= 2);
}

// Words he breaks over two lines with no hyphen to join them.
const SPLIT = { 'ASS ASSINS': 'ASSASSINS' };
const SHORT = { ST: 'Street', LA: 'Lane', RD: 'Road', AVE: 'Avenue', AL: 'Alley', SQ: 'Square', PL: 'Place', CRES: 'Crescent' };
const SMALL = new Set(['of', 'the', 'and', 'to', 'or', 'be']);

// "AVE. OF THE" in capitals as it would be written: "Avenue of the".
function written(text) {
  return text.replace(/\b(ST|LA|RD|AVE|AL|SQ|PL|CRES)\./g, (m, a) => SHORT[a]).replace(/\.$/, '')
    .toLowerCase().replace(/[a-z]+/g, (w, at) => (at && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1)))
    .replace(/\bCo-Op\b/g, 'Co-op').replace(/'S\b/g, "'s").replace(/(\w) S\b/g, "$1's").replace(/^A-m\b|\bA-m\b/g, 'A-M');
}

// Everything lettered on a picture, lines of one label put together:
// [{x, y, kind, lines}], x the middle of the label and y the top of its first line.
function labels(img) {
  const words = Object.entries(INKS).flatMap(([colour, ink]) => read(img, ink).map((w) => ({ ...w, colour })));
  words.sort((a, b) => a.y - b.y || a.x - b.x);
  const out = [];
  for (const w of words) {
    const middle = w.x + w.w / 2;
    const above = out.find((l) => l.colour === w.colour && w.y - l.last >= 7 && w.y - l.last <= 11
      // Centred under it, or a short last word ("LA.") set off to one side but still beneath it.
      && (Math.abs(middle - l.x) <= Math.max(6, Math.max(w.w, l.w) / 2 - 2) || (w.w <= 20 && Math.abs(middle - l.x) < (w.w + l.w) / 2)));
    if (above) { above.lines.push(w.text); above.last = w.y; above.w = Math.max(above.w, w.w); }
    else out.push({ x: middle, y: w.y, last: w.y, w: w.w, colour: w.colour, lines: [w.text] });
  }
  // Two letters on their own are more likely a drawing than a word.
  return out.filter((l) => l.lines.join('').replace(/[^A-Z]/g, '').length >= 3).map((l) => {
    // A word broken over two lines is made whole.
    const lines = l.lines.reduce((all, line) => {
      const end = all[all.length - 1];
      if (SPLIT[`${end} ${line}`]) all[all.length - 1] = SPLIT[`${end} ${line}`];
      else if (end?.endsWith('-') && end.length > 2) all[all.length - 1] = end.slice(0, -1) + line;
      else all.push(line);
      return all;
    }, []);
    return { x: l.x, y: l.y, kind: l.colour === 'grey' ? 'street' : l.colour === 'red' ? 'warn' : 'place', lines: lines.map(written) };
  });
}

// The boats drawn at quays: upright brown ovals, much taller than a room's square. [x, y] of each.
function ships(img) {
  const { width, height } = img;
  const m = mask(img, [132, 66, 0]);
  const found = [];
  for (let start = 0; start < m.length; start++) {
    if (!m[start]) continue;
    const queue = [start];
    let count = 0, left = width, right = 0, top = height, bottom = 0;
    m[start] = 0;
    while (queue.length) {
      const i = queue.pop(), x = i % width, y = (i / width) | 0;
      count++; left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
      for (const n of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) if (n >= 0 && n < m.length && m[n]) { m[n] = 0; queue.push(n); }
    }
    const w = right - left + 1, h = bottom - top + 1;
    if (w >= 5 && h >= 12 && h <= 30 && h >= w * 1.6 && count > w * h * 0.55) found.push([(left + right) / 2, (top + bottom) / 2]);
  }
  return found;
}

module.exports = { read, labels, ships, INKS };
