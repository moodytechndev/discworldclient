'use strict';
// Small drawings of bags and what is in them, on a 40 by 40 square.
const Icons = (() => {
  // First match wins, so the more particular words come first.
  const KINDS = [
    ['jar', /\bjars?\b/], ['key', /\b(keys?|keyring)\b/], ['doll', /\b(doll|puppet|effigy)\b/], ['leaf', /\b(mistletoe|sprig|holly|leaf|leaves|flowers?|petals?)\b(?! rings?)/],
    ['feather', /\b(feathers?|quill)\b/], ['bone', /\b(bones?|skulls?)\b/], ['belt', /\bbelts?\b(?!.*\bpouch)/], ['food', /\b(pie|bread|cake|biscuit|sausage|cheese|apple|banana|sandwich|bun|chocolate|sweet|meat)s?\b/],
    ['eye', /\beyes?\b/], ['glasses', /\b(bifocals|glasses|spectacles|monocle|goggles)\b/], ['hat', /\b(hat|cap|hood|helm|helmet|crown)\b/],
    ['hand', /\b(gauntlets?|gloves?|mittens?)\b/], ['badge', /\b(badges?|watch)\b/], ['heart', /\bhearts?\b/], ['hand', /\bhands?\b/], ['earring', /\bearrings?\b/], ['ring', /\brings?\b/],
    ['shield', /\b(shields?|buckler)\b/], ['candle', /\bcandles?\b/], ['torch', /\btorch/], ['powder', /\b(ash|powder|dust)\b/],
    ['root', /\b(mandrake|roots?|carrots?|parsnips?|herbs?)\b/], ['broom', /\bbrooms?\b/], ['funnel', /\bfunnels?\b/], ['needle', /\bneedles?\b/],
    ['spool', /\b(spools?|thread)\b/], ['blade', /\b(daggers?|knife|knives|swords?|scalpel|poniards?)\b/], ['stick', /\b(sticks?|staff|wand|pipe)\b/],
    ['gem', /\b(ruby|rubies|jasper|emerald|sapphire|diamond|gems?|pearls?|jewel\w*|crystals?|pendant|medallion|necklace)\b/],
    ['ink', /\b(ink|well|jar|bottle|vial|flask)\b/], ['tankard', /\b(tankards?|mugs?|cups?|canteen|goblets?)\b/], ['paper', /\b(paper|card|pass|book|chapbook|scroll|map|letter|packets?)\b/],
    ['boots', /\b(boots?|shoes?|sandals?|zori)\b/], ['cloth', /\b(robes?|kimono|obi|fundoshis?|towel|dress|shirt|trousers|cloak|scarf|cloth|obis|thobe|gown)\b/],
    ['chain', /\bchains?\b/], ['octogram', /\b(octogram|compass|compact)\b/], ['ball', /\b(ball|sap|egg|toy)\b/], ['bug', /\b(bugs?|beetle|fly|squirrel)\b/],
    ['fish', /\bfish\b/], ['coin', /\b(coins?|dollars?|talon|mina)\b/], ['bag', /\b(bags?|packs?|sacks?|pouch|knapsack|belt)\b/],
  ];
  const TINT = {
    glasses: '#c8ccd4', hat: '#7a2a30', badge: '#c8a040',
    eye: '#5a8ad8', heart: '#c0303a', hand: '#e0b090', ring: '#e8c040', earring: '#e8c040', shield: '#a0703c', candle: '#b83a30', torch: '#e07828',
    powder: '#9a9ca4', root: '#7a9a48', broom: '#b89050', funnel: '#3a68c8', needle: '#c8ccd4', spool: '#c85a78', blade: '#c0c8d4', stick: '#9a6a3a',
    gem: '#d02848', ink: '#70748a', tankard: '#b0b8c4', paper: '#e8dfc4', boots: '#7a4a30', cloth: '#7a58c0', chain: '#8a8e98', octogram: '#c8a040',
    jar: '#8ab8a8', key: '#d8b048', doll: '#d8a070', leaf: '#4f9a3f', feather: '#e8e8f4', bone: '#e8e0c8', belt: '#5a3a24', food: '#d89848',
    ball: '#c89038', bug: '#4a6a30', fish: '#70a8b8', coin: '#e0b83c', bag: '#8a6038', other: '#8890a4',
  };
  const METALS = { platinum: '#dfe6f4', silver: '#c4ccd6', copper: '#c87848', bronze: '#b07a3a', brass: '#c8a84a', iron: '#8a909c', steel: '#b8c0cc', octiron: '#4a4460', gold: '#f0c440', wooden: '#9a6a3a', leather: '#8a5a32', denim: '#6a7488' };
  const kind = (name) => (KINDS.find(([, re]) => re.test(name.toLowerCase())) || ['other'])[0];

  // A colour named in the item ("dark red candle") wins over the usual one.
  function tint(name, k, colours) {
    colours = { ...colours, ...METALS };
    const low = ' ' + name.toLowerCase().replace(/-/g, ' ') + ' ';
    const found = Object.keys(colours).sort((a, b) => b.length - a.length).find((c) => c !== 'frost' && low.includes(' ' + c + ' '));
    return found ? colours[found] : TINT[k];
  }

  function draw(g, k, c) {
    const fill = (colour) => { g.fillStyle = colour; g.fill(); g.strokeStyle = '#111319'; g.lineWidth = 1.5; g.stroke(); };
    const path = (colour, ...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); fill(colour); };
    const oval = (x, y, rx, ry, colour) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); fill(colour); };
    const line = (colour, width, ...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.strokeStyle = colour; g.lineWidth = width; g.lineCap = 'round'; g.stroke(); };
    const hoop = (x, y, r, colour, width) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.strokeStyle = colour; g.lineWidth = width; g.stroke(); };
    switch (k) {
      case 'bag':
        line('#d8c8a0', 2.5, 14, 11, 16, 5, 24, 5, 26, 11);
        path(c, 9, 14, 31, 14, 35, 35, 5, 35); path('rgba(0,0,0,.25)', 9, 14, 31, 14, 28, 22, 12, 22);
        oval(20, 22, 2.5, 2.5, '#e8c040'); break;
      case 'jar': path('#8a6a3a', 12, 5, 28, 5, 28, 11, 12, 11); path('rgba(190,225,230,.55)', 9, 11, 31, 11, 33, 34, 7, 34); line(c, 3, 15, 31, 17, 19, 14, 15); line(c, 3, 24, 31, 22, 20, 27, 16); line('rgba(255,255,255,.7)', 2, 12, 15, 11, 29); break;
      case 'key': hoop(13, 14, 7, c, 4); line(c, 4, 18, 19, 33, 34); line(c, 3, 27, 28, 32, 23); line(c, 3, 31, 32, 35, 28); break;
      case 'doll': oval(20, 10, 7, 7, c); path('#6a9a4a', 13, 18, 27, 18, 31, 31, 9, 31); line(c, 3, 13, 20, 5, 26); line(c, 3, 27, 20, 35, 26); line(c, 4, 16, 31, 15, 37); line(c, 4, 24, 31, 25, 37); break;
      case 'leaf': line('#5a3a20', 2.5, 20, 36, 20, 14); for (const [x, y, t] of [[12, 16, -0.7], [28, 15, 0.7], [13, 27, -0.4], [27, 27, 0.4]]) { g.beginPath(); g.ellipse(x, y, 9, 4.5, t, 0, Math.PI * 2); fill(c); } oval(17, 8, 3, 3, '#f4f4ee'); oval(23, 10, 3, 3, '#f4f4ee'); break;
      case 'feather': g.beginPath(); g.ellipse(23, 16, 7, 16, 0.75, 0, Math.PI * 2); fill(c); line('#7a7060', 2, 6, 36, 32, 7); break;
      case 'bone': line(c, 7, 11, 29, 29, 11); for (const [x, y] of [[7, 28], [12, 33], [28, 7], [33, 12]]) oval(x, y, 4, 4, c); break;
      case 'belt': path(c, 3, 16, 37, 16, 37, 26, 3, 26); hoop(20, 21, 6, '#e8c040', 3); line('#e8c040', 2, 20, 21, 26, 21); path('#6a4a2c', 6, 26, 13, 26, 13, 34, 6, 34); path('#6a4a2c', 28, 26, 35, 26, 35, 34, 28, 34); break;
      case 'food': oval(20, 26, 16, 9, c); oval(20, 21, 14, 8, '#f0c870'); line('#a8702a', 2, 12, 20, 17, 17); line('#a8702a', 2, 21, 23, 27, 19); break;
      case 'glasses': hoop(12, 22, 7, c, 3); hoop(28, 22, 7, c, 3); line(c, 2.5, 17, 19, 23, 19); line(c, 2.5, 5, 20, 3, 13); line(c, 2.5, 35, 20, 37, 13); break;
      case 'hat': path(c, 20, 4, 30, 28, 10, 28); oval(20, 30, 17, 5, c); break;
      case 'badge': oval(20, 20, 14, 14, c); oval(20, 20, 8, 8, '#f4f4f8'); line('#3a2a10', 2, 20, 15, 20, 20, 25, 20); break;
      case 'eye': oval(20, 20, 15, 10, '#f4f4f8'); oval(20, 20, 7, 7, c); oval(20, 20, 3, 3, '#111319'); break;
      case 'heart':
        g.beginPath(); g.moveTo(20, 34); g.bezierCurveTo(2, 22, 6, 6, 20, 13); g.bezierCurveTo(34, 6, 38, 22, 20, 34); fill(c); break;
      case 'hand': path(c, 11, 36, 11, 22, 6, 16, 9, 14, 13, 19, 13, 6, 17, 6, 18, 18, 19, 4, 23, 4, 23, 18, 25, 6, 29, 7, 28, 19, 30, 11, 33, 13, 30, 27, 27, 36); break;
      case 'ring': hoop(20, 23, 11, c, 5); oval(20, 9, 4, 4, '#a8e0f4'); break;
      case 'earring': hoop(20, 14, 7, c, 3); oval(20, 28, 5, 7, c); break;
      case 'shield': path(c, 7, 7, 33, 7, 31, 24, 20, 36, 9, 24); line('#e8c040', 2.5, 20, 8, 20, 33); line('#e8c040', 2.5, 9, 17, 31, 17); break;
      case 'candle': path(c, 15, 15, 25, 15, 25, 36, 15, 36); oval(20, 9, 3.5, 6, '#ffc040'); break;
      case 'torch': line('#7a5030', 5, 20, 36, 20, 18); oval(20, 12, 7, 9, c); oval(20, 14, 3, 5, '#ffe070'); break;
      case 'powder': path(c, 4, 34, 14, 20, 20, 15, 27, 22, 36, 34); oval(14, 30, 1.2, 1.2, '#fff'); oval(24, 25, 1.2, 1.2, '#fff'); break;
      case 'root': line(c, 4, 20, 36, 20, 14); oval(13, 12, 8, 5, c); oval(27, 10, 8, 5, c); oval(27, 22, 7, 4, c); break;
      case 'broom': line('#8a5a30', 3, 30, 5, 17, 23); path(c, 14, 19, 22, 25, 16, 37, 4, 29); break;
      case 'needle': line(c, 3, 8, 34, 31, 9); hoop(31, 8, 2.5, c, 2); break;
      case 'spool': path('#c8a060', 10, 7, 30, 7, 30, 11, 10, 11); path(c, 12, 11, 28, 11, 28, 29, 12, 29); path('#c8a060', 10, 29, 30, 29, 30, 33, 10, 33); break;
      case 'blade': path(c, 29, 4, 36, 4, 36, 11, 17, 27, 13, 23); line('#e8c040', 4, 9, 22, 19, 32); line('#7a5030', 5, 12, 28, 6, 34); break;
      case 'stick': line(c, 5, 8, 33, 32, 8); line(c, 3, 22, 18, 30, 19); break;
      case 'funnel': path(c, 6, 8, 34, 8, 23, 24, 23, 35, 17, 35, 17, 24); break;
      case 'gem': path(c, 12, 9, 28, 9, 36, 18, 20, 35, 4, 18); line('rgba(255,255,255,.6)', 1.5, 12, 10, 16, 18, 24, 18, 28, 10); break;
      case 'ink': path('#2a2e3a', 15, 6, 25, 6, 25, 12, 15, 12); path(c, 10, 12, 30, 12, 33, 35, 7, 35); path('rgba(255,255,255,.35)', 13, 17, 17, 17, 16, 31, 12, 31); break;
      case 'tankard': hoop(29, 21, 6, c, 3); path(c, 9, 9, 28, 9, 27, 35, 10, 35); line('#e8e8f0', 2, 14, 13, 14, 30); break;
      case 'paper': path(c, 9, 5, 26, 5, 32, 11, 32, 35, 9, 35); line('#8a7a60', 1.5, 13, 15, 28, 15); line('#8a7a60', 1.5, 13, 21, 28, 21); line('#8a7a60', 1.5, 13, 27, 23, 27); break;
      case 'boots': path(c, 11, 6, 22, 6, 22, 24, 34, 28, 34, 35, 11, 35); line('rgba(0,0,0,.4)', 2, 12, 12, 21, 12); break;
      case 'cloth': path(c, 14, 6, 26, 6, 36, 14, 31, 19, 28, 17, 31, 36, 9, 36, 12, 17, 9, 19, 4, 14); line('rgba(0,0,0,.35)', 1.5, 20, 7, 20, 35); break;
      case 'chain': hoop(11, 29, 6, c, 3); hoop(20, 20, 6, c, 3); hoop(29, 11, 6, c, 3); break;
      case 'octogram': oval(20, 20, 15, 15, c); line('#3a2a10', 1.5, 20, 8, 28, 28, 9, 16, 31, 16, 12, 28, 20, 8); break;
      case 'ball': oval(20, 22, 13, 12, c); oval(15, 17, 3, 3, 'rgba(255,255,255,.5)'); break;
      case 'bug': oval(20, 23, 9, 12, c); oval(20, 9, 5, 4, c); for (const y of [17, 24, 31]) { line(c, 2, 11, y, 5, y - 3); line(c, 2, 29, y, 35, y - 3); } break;
      case 'fish': oval(17, 20, 13, 8, c); path(c, 28, 20, 37, 11, 37, 29); oval(10, 18, 1.5, 1.5, '#111319'); break;
      case 'coin': oval(16, 24, 11, 11, c); oval(25, 16, 11, 11, c); oval(25, 16, 5, 5, 'rgba(0,0,0,.2)'); break;
      default: path(c, 7, 13, 20, 7, 33, 13, 20, 19); path(c, 7, 13, 20, 19, 20, 35, 7, 28); path(c, 33, 13, 20, 19, 20, 35, 33, 28); path('rgba(0,0,0,.25)', 33, 13, 20, 19, 20, 35, 33, 28);
    }
  }

  // A canvas showing "name" ("bag" forces the shape, for containers).
  function make(name, colours, size = 40, as = null) {
    const ratio = window.devicePixelRatio || 1, canvas = document.createElement('canvas');
    canvas.width = canvas.height = size * ratio;
    canvas.style.width = canvas.style.height = size + 'px';
    const g = canvas.getContext('2d'), k = as || kind(name);
    g.scale((size * ratio) / 40, (size * ratio) / 40);
    g.lineJoin = 'round';
    const colour = tint(name, k, colours);
    const glow = g.createRadialGradient(20, 22, 2, 20, 22, 20);
    glow.addColorStop(0, /^#/.test(colour) ? colour + '55' : 'rgba(255,255,255,.2)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow; g.fillRect(0, 0, 40, 40);
    const paint = (p) => { p.lineJoin = 'round'; draw(p, k, colour); };
    if (typeof Art === 'object') Art.sprite(g, paint, { x: -2, y: -2, w: 44, h: 44, line: 0.6, shade: 0.34, light: [8, 6, 32, 38] });
    else paint(g);
    return canvas;
  }

  // ---- containers, drawn from what the game says they look like ----
  const HUES = { slate: '#5e6a7c', taupe: '#a89484', leather: '#8a5a32', birch: '#d8c090', octiron: '#4a3c6a', iron: '#8a909c', gold: '#f0c440', golden: '#f0c440', silver: '#d4dce6', brass: '#c8a84a' };
  const NUMBER = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10 };

  // The shape, colours and fittings, read from the name first and the description second.
  function features(name, about = '', colours = {}) {
    const known = { ...colours, ...HUES }, low = `${name}. ${about}`.toLowerCase();
    const hue = (text) => Object.keys(known).filter((k) => k !== 'frost').map((k) => [k, text.search(new RegExp(`\\b${k}\\b`))]).filter(([, at]) => at >= 0)
      .sort((a, b) => a[1] - b[1] || b[0].length - a[0].length)[0]?.[0];
    const before = (words) => known[hue((low.match(new RegExp(`((?:[a-z-]+ ){0,3})(?:${words})\\b`)) || [])[1] || '')];
    const shape = /keyring/.test(low) ? 'keyring' : /knives|knife belt|frogs/.test(low) ? 'knifebelt' : /\bbelt\b/.test(name.toLowerCase()) ? 'toolbelt'
      : /\bsack\b|pouch/.test(name.toLowerCase()) ? 'sack' : /knapsack|satchel/.test(name.toLowerCase()) ? 'knapsack' : /hunter|backpack/.test(low) ? 'backpack' : 'pack';
    const material = /\bfur\b/.test(low) ? 'fur' : /denim/.test(low) ? 'denim' : /leather/.test(low) ? 'leather' : 'cloth';
    const colour = known[hue(name.toLowerCase().replace(/leather|denim/g, ''))] || before('leather|denim|fur|linen|silk|canvas') || (material === 'leather' ? HUES.leather : '#8a6038');
    return {
      shape, material, colour,
      fitting: before('clasp|buckle') || '#e8c040',
      studs: /rhinestones|studs|jewels|sequins/.test(low) ? before('rhinestones|studs|jewels|sequins') || '#e8ecf4' : null,
      stitching: /stitching/.test(low) ? before('[a-z]+ stitching|stitching') || '#e8d444' : null,
      rune: /rune/.test(low) ? (/glowing green|green rune|rune carved/.test(low) ? '#6cf07a' : '#a8e0f4') : null,
      pouches: NUMBER[(low.match(/(\w+) (?:leather )?pouches/) || [])[1]] || 3,
      side: /side pockets/.test(low),
      spear: /spear|sheath a staff|staff, polearm/.test(low),
    };
  }

  function drawContainer(g, f, p) {
    const B = Art.brush(g), { oval, dot, poly, curve, line, box } = B;
    const base = f.colour, dark = Art.tone(toHex(base), -0.35), light = Art.tone(toHex(base), 0.25);
    const ring = (x, y, r, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); };
    const clasp = (x, y) => { box(x - 2.6, y - 2.2, 5.2, 4.4, f.fitting); box(x - 1, y - 0.8, 2, 1.6, '#3a2a10'); };
    const texture = (x0, y0, x1, y1) => {
      if (f.material === 'fur') for (let y = y0 + 2, r = 0; y < y1; y += 4, r++) for (let x = x0 + 2 + (r % 2) * 2; x < x1; x += 4.5) line('rgba(150,140,130,.55)', 0.8, x, y, x - 1, y + 2);
      else if (f.material === 'denim') for (let y = y0 + 2; y < y1; y += 2.6) line('rgba(255,255,255,.09)', 0.6, x0 + 2, y, x1 - 2, y - 2);
      else if (f.material === 'leather') line('rgba(255,235,200,.25)', 1.4, x0 + 3, y0 + 3, x0 + 2.5, y1 - 5);
    };
    const stitch = (...pts) => { g.setLineDash([1.8, 1.6]); line(f.stitching || (f.material === 'denim' ? '#d8a860' : 'rgba(255,230,190,.45)'), 0.8, ...pts); g.setLineDash([]); };
    const studs = (spots) => { if (f.studs) for (const [x, y] of spots) { dot(x, y, 1.4, f.studs); dot(x - 0.4, y - 0.4, 0.5, '#fff'); } };
    const rune = (x, y) => { if (!f.rune) return; dot(x, y, 5, f.rune + '44'); oval(x, y, 3, 3.6, '#d8c090'); line(f.rune, 1, x, y - 2.4, x, y + 2.4); line(f.rune, 1, x - 1.6, y - 1, x + 1.6, y + 1); };

    if (f.shape === 'keyring') {
      line('#6a4428', 1.6, 7, 3, 20, 17, 33, 3);
      ring(20, 22, 7, '#c8ccd4', 2.6);
      for (const [a, c] of [[-0.75, '#c8a84a'], [0, '#9aa0ac'], [0.75, '#d4dce6']]) {
        g.save(); g.translate(20, 27); g.rotate(a); ring(0, 5, 2.6, c, 1.8); line(c, 2, 0, 7, 0, 14); line(c, 1.6, 0, 11, 3, 11); line(c, 1.6, 0, 14, 2.6, 14); g.restore();
      }
    } else if (f.shape === 'knifebelt' || f.shape === 'toolbelt') {
      poly(base, 1, 13, 39, 13, 39, 21, 1, 21); stitch(2, 14.6, 38, 14.6); stitch(2, 19.4, 38, 19.4);
      if (f.shape === 'knifebelt') {
        for (const x of [6, 12, 28, 34]) { ring(x, 24, 2.6, dark, 1.6); }
        poly('#d8dee8', 18.5, 21, 23, 21, 21, 37); poly('#9aa2b0', 20.8, 21, 23, 21, 21, 37); box(17, 18.5, 8, 2.6, '#c8a84a'); box(19, 7, 4, 11.5, '#5a3a22'); dot(21, 6.5, 2.4, '#c8a84a');
      } else {
        const n = Math.min(4, f.pouches), w = 36 / n;
        for (let i = 0; i < n; i++) { const x = 2 + i * w; curve(dark, x + 0.6, 20, x, 32, x + w / 2, 32, x + w, 32, x + w - 0.6, 20); poly(light, x + 0.6, 20, x + w - 0.6, 20, x + w / 2, 25); dot(x + w / 2, 24, 0.9, f.fitting); }
      }
      ring(20, 17, 4.6, f.fitting, 2.2); line(f.fitting, 1.4, 20, 17, 24.6, 17);
    } else if (f.shape === 'sack') {
      line('#6a4428', 2.6, 4, 7, 20, 4, 36, 7); line('#6a4428', 1.6, 13, 6, 15, 13); line('#6a4428', 1.6, 27, 6, 25, 13);
      curve(base, 12, 12, 1, 22, 6, 32, 10, 39, 20, 38, 30, 39, 34, 32, 39, 22, 28, 12, 20, 9, 12, 12);
      texture(5, 14, 35, 36);
      curve(light, 11, 12, 13, 22, 20, 22, 27, 22, 29, 12, 20, 9, 11, 12);
      stitch(10, 30, 15, 35, 25, 35, 30, 30);
      oval(20, 20.5, 2.2, 3, '#d8c090'); rune(20, 29);
    } else if (f.shape === 'knapsack') {
      line(dark, 3.4, 11, 12, 4, 22, 6, 33); line(dark, 3.4, 29, 12, 36, 22, 34, 33);
      curve(base, 8, 36, 5, 8, 20, 6, 35, 8, 32, 36, 20, 39, 8, 36);
      texture(8, 10, 32, 36);
      curve(light, 9, 13, 20, 4, 31, 13, 31, 21, 28, 23, 20, 26, 12, 23, 9, 21, 9, 13);
      stitch(11, 20, 16, 23, 24, 23, 29, 20);
      clasp(20, 24.5); stitch(12, 31, 28, 31);
      studs([[14, 12], [23, 10], [27, 16], [13, 18], [15, 34], [26, 33]]);
    } else {
      // Packs: the hunter's is tall, with side pockets and a staff strapped on.
      if (f.spear) { line('#b83a30', 2.6, 36, 38, 30, 2); dot(30, 2.5, 2, '#e8c040'); }
      const tall = f.shape === 'backpack' ? 6 : 10;
      line(dark, 2.4, 15, tall + 3, 16, tall - 3, 24, tall - 3, 25, tall + 3);
      if (f.side) for (const x of [3.5, 29.5]) { curve(dark, x, 20, x - 1, 36, x + 3.5, 36, x + 8, 36, x + 7, 20); poly(light, x, 20, x + 7, 20, x + 3.5, 24); }
      curve(base, 8, 37, 6, tall, 20, tall, 34, tall, 32, 37, 20, 39, 8, 37);
      texture(9, tall + 3, 31, 37);
      poly(light, 9, tall + 2, 31, tall + 2, 29, tall + 13, 11, tall + 13);
      stitch(11, tall + 11, 29, tall + 11);
      clasp(20, tall + 13);
      poly(dark, 12, 28, 28, 28, 27, 35, 13, 35); stitch(13, 29.6, 27, 29.6);
      studs([[13, tall + 5], [27, tall + 5], [20, tall + 3], [11, 26], [29, 26]]);
    }
  }
  // Art.tone takes #rrggbb.
  const toHex = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#8a6038');

  function container(name, about, colours, size = 56) {
    const ratio = window.devicePixelRatio || 1, canvas = document.createElement('canvas');
    canvas.width = canvas.height = size * ratio;
    canvas.style.width = canvas.style.height = size + 'px';
    const g = canvas.getContext('2d'), f = features(name, about, colours);
    g.scale((size * ratio) / 40, (size * ratio) / 40);
    Art.sprite(g, (p) => { p.lineJoin = 'round'; drawContainer(p, f); }, { x: -3, y: -3, w: 46, h: 46, line: 0.7, shade: 0.32, light: [6, 6, 34, 40] });
    return canvas;
  }

  // ---- button drawings ----
  // By the button's name, so a button somebody has added without a drawing keeps its words.
  const SPELLS = {
    'fiery gaze'(B) {
      B.curve('#ff7a20', 4, 20, 8, 6, 14, 10, 15, 2, 21, 10, 26, 3, 28, 12, 36, 9, 36, 20, 20, 8, 4, 20);
      B.curve('#fff4e0', 4, 24, 20, 8, 36, 24, 20, 40, 4, 24);
      B.dot(20, 24, 7, '#e8481c'); B.dot(20, 24, 3.4, '#2a0a06'); B.dot(18, 22, 1.5, '#fff');
    },
    'hypersonic'(B) {
      B.poly('#c8a84a', 3, 16, 9, 16, 18, 8, 18, 32, 9, 24, 3, 24);
      for (const [r, c] of [[7, '#e8f8ff'], [12.5, '#8ad8f8'], [18, '#3aa0e0']]) {
        B.g.strokeStyle = c; B.g.lineWidth = 2.8; B.g.lineCap = 'round'; B.g.beginPath(); B.g.arc(18, 20, r, -0.85, 0.85); B.g.stroke();
      }
    },
    'empyrean spear'(B) {
      B.line('#8ab8ff55', 9, 5, 35, 30, 10);
      B.line('#d8c070', 3, 4, 36, 27, 13);
      B.poly('#e8f4ff', 37, 3, 33, 17, 28, 12, 23, 7);
      B.poly('#8ac0ff', 37, 3, 33, 17, 28, 12);
      for (const [x, y] of [[8, 12], [32, 29], [18, 6]]) { B.line('#fff', 1.2, x - 3, y, x + 3, y); B.line('#fff', 1.2, x, y - 3, x, y + 3); }
    },
    // A hand bursting out of the ground to catch somebody by the ankle.
    'vicious seizure'(B) {
      // The leg: trouser, bare ankle, and a shoe lifted mid-step.
      B.poly('#f4c8a0', 21, 4, 28, 4, 27.5, 27, 21.5, 27);
      B.poly('#9a6ad8', 19, 0, 30, 0, 29.5, 8, 19.5, 8);
      B.curve('#c84830', 21, 25, 25, 27, 28, 25, 31, 29, 36, 29, 41, 31, 37, 34, 29, 34, 21, 34, 20, 30, 21, 25);
      B.line('#3a1408', 2, 21.5, 34, 37, 34);
      // The arm, straight up out of the ground.
      B.poly('#62a848', 4, 37, 6, 24, 10, 14, 18, 17, 13, 27, 12, 37);
      // The palm, and fingers round the ankle.
      B.oval(15.5, 15.5, 5, 6, '#62a848', -0.3);
      for (const y of [11.5, 16, 20.5]) {
        B.line('#1c3414', 4.8, 15, y + 1, 23, y - 1, 29, y + 1.4);
        B.line('#98e070', 3, 15, y + 1, 23, y - 1, 29, y + 1.4);
      }
      // Broken earth and the clods thrown up.
      B.oval(9, 37, 9, 3.4, '#6a4a28'); B.poly('#a07848', 0, 38, 4, 32, 8, 37); B.poly('#a07848', 10, 37, 15, 32, 18, 38);
      for (const [x, y, r] of [[3, 22, 1.8], [18, 29, 1.5], [3, 12, 1.3]]) B.dot(x, y, r, '#d8a870');
    },
    'great sucking'(B) {
      B.dot(20, 20, 17, '#0e4a52');
      for (const [turn, c] of [[0, '#7ae8d8'], [2.09, '#38b8b0'], [4.19, '#c8fff4']]) {
        B.g.strokeStyle = c; B.g.lineWidth = 2.8; B.g.lineCap = 'round'; B.g.beginPath();
        for (let t = 0; t <= 1.001; t += 0.05) { const a = turn + t * 4.2, r = 17 - t * 15; B.g[t ? 'lineTo' : 'moveTo'](20 + Math.cos(a) * r, 20 + Math.sin(a) * r); }
        B.g.stroke();
      }
      B.dot(20, 20, 2.6, '#021014');
    },
    'flaming rabbit'(B) {
      B.curve('#ff5a14', 7, 34, -2, 24, 1, 7, 7, 18, 11, 17, 8, 7, 20, 0, 32, 7, 29, 17, 33, 18, 39, 7, 42, 24, 33, 34, 20, 43, 7, 34);
      B.curve('#ffc838', 9, 33, 2, 25, 5, 17, 9, 23, 13, 21, 20, 16, 27, 21, 31, 23, 35, 17, 38, 25, 31, 33, 20, 40, 9, 33);
      B.oval(15, 14, 3.4, 10, '#e8e4dc', -0.22); B.oval(25, 14, 3.4, 10, '#e8e4dc', 0.22);
      B.oval(15, 14, 1.4, 7, '#f0a0a8', -0.22); B.oval(25, 14, 1.4, 7, '#f0a0a8', 0.22);
      B.oval(20, 28, 10, 8.5, '#f4f0e8'); B.dot(16, 26, 1.7, '#c01818'); B.dot(24, 26, 1.7, '#c01818'); B.oval(20, 30.5, 1.8, 1.3, '#e07888');
    },
    'orbit disruptor'(B) {
      const ring = (from, to) => { B.g.strokeStyle = '#d8c070'; B.g.lineWidth = 2; B.g.beginPath(); B.g.ellipse(19, 22, 18, 6, -0.4, from, to); B.g.stroke(); };
      ring(Math.PI, Math.PI * 2);
      B.dot(19, 22, 11, '#4878c8'); B.oval(15, 19, 4, 3, '#5aa858', 0.4); B.oval(23, 26, 3.4, 2.4, '#5aa858', -0.3);
      ring(0, Math.PI);
      B.line('#ffd848', 2.4, 27, 13, 31, 9); B.line('#ffd848', 2.4, 25, 9, 26, 4); B.line('#ffd848', 2.4, 31, 16, 37, 15);
      B.dot(34, 6, 3.6, '#b8b4bc');
    },
    'shield (tpa)'(B) {
      B.curve('#c8d4e8', 20, 2, 29, 8, 36, 7, 37, 27, 20, 38, 3, 27, 4, 7, 11, 8, 20, 2);
      B.curve('#3a78d8', 20, 6, 27, 11, 32, 10, 32, 25, 20, 33.5, 8, 25, 8, 10, 13, 11, 20, 6);
      B.poly('#fff4b0', 20, 11, 22.4, 17.6, 29, 20, 22.4, 22.4, 20, 29, 17.6, 22.4, 11, 20, 17.6, 17.6);
    },
    'draw weapons'(B) {
      B.poly('#e0e6f0', 13, 25, 13, 7, 16, 2, 19, 7, 19, 25); B.line('#8a92a2', 1, 16, 7, 16, 24);
      B.box(9, 25, 14, 3.4, '#c8a84a'); B.box(14, 28, 4, 8, '#6a4428'); B.dot(16, 37, 2.6, '#c8a84a');
      B.poly('#68e078', 31, 5, 38, 15, 33.5, 15, 33.5, 30, 28.5, 30, 28.5, 15, 24, 15);
    },
    'sheathe'(B) {
      B.poly('#7a4a28', 10, 18, 22, 18, 20, 34, 16, 39, 12, 34); B.box(9.5, 17, 13, 4, '#c8a84a'); B.dot(16, 36.5, 2, '#c8a84a');
      B.box(9, 13, 14, 3.4, '#c8a84a'); B.box(14, 5, 4, 8, '#6a4428'); B.dot(16, 4, 2.6, '#c8a84a');
      B.poly('#8ab8ff', 31, 34, 24, 24, 28.5, 24, 28.5, 9, 33.5, 9, 33.5, 24, 38, 24);
    },
    'attack'(B) {
      for (const side of [1, -1]) {
        B.g.save(); B.g.translate(20, 20); B.g.scale(side, 1); B.g.rotate(Math.PI / 4);
        B.poly('#e0e6f0', -2.6, 8, -2.6, -16, 0, -21, 2.6, -16, 2.6, 8); B.box(-7, 8, 14, 3, '#c8a84a'); B.box(-2, 11, 4, 7, '#6a4428'); B.dot(0, 19, 2.4, '#c8a84a');
        B.g.restore();
      }
    },
    'kill'(B) {
      B.oval(20, 17, 14, 13, '#ece6d4'); B.poly('#ece6d4', 12, 24, 28, 24, 26, 36, 14, 36);
      B.oval(14, 19, 4.4, 4.8, '#1c0c0c'); B.oval(26, 19, 4.4, 4.8, '#1c0c0c'); B.dot(14, 19.5, 1.6, '#ff3828'); B.dot(26, 19.5, 1.6, '#ff3828');
      B.poly('#1c0c0c', 20, 23, 22.6, 28, 17.4, 28);
      for (const x of [17, 20, 23]) B.line('#1c0c0c', 1.2, x, 31, x, 36);
    },
    'stop'(B) {
      B.poly('#d83028', 12, 3, 28, 3, 37, 12, 37, 28, 28, 37, 12, 37, 3, 28, 3, 12);
      B.line('#fff', 3, 14, 22, 14, 14); B.line('#fff', 3, 18.5, 20, 18.5, 10); B.line('#fff', 3, 23, 20, 23, 11); B.line('#fff', 3, 27.5, 22, 27.5, 14);
      B.curve('#fff', 12.5, 20, 20, 17, 29, 20, 30, 33, 20, 32, 13, 32, 8, 22, 9, 19, 12.5, 24);
    },
    'float'(B) {
      B.oval(20, 36, 10, 2.6, '#00000066');
      B.dot(20, 17, 13, '#b8c0cc'); B.dot(20, 17, 9.5, '#7a5a38'); B.dot(20, 17, 3.6, '#d8dee8');
      for (const [x, y] of [[20, 7], [30, 17], [20, 27], [10, 17]]) B.dot(x, y, 1.2, '#e8c040');
      for (const x of [9, 31]) { B.line('#a8e0f4', 1.8, x - 3, 32, x + 3, 32); B.line('#a8e0f4', 1.8, x - 2, 28, x + 2, 28); }
    },
    'cover'(B) {
      B.oval(20, 21, 17, 18, '#48c8b855');
      B.g.strokeStyle = '#a8fff0'; B.g.lineWidth = 2; B.g.beginPath(); B.g.ellipse(20, 21, 16, 17, 0, 0, Math.PI * 2); B.g.stroke();
      B.dot(20, 12, 5.5, '#e8c0a0'); B.curve('#7a58c0', 11, 33, 11, 18, 20, 18, 29, 18, 29, 33, 20, 36, 11, 33);
      B.line('#fff', 2, 9, 12, 13, 8);
    },
    'guardian'(B) {
      B.oval(20, 22, 16, 18, '#58e07838');
      B.oval(20, 9, 7, 6.5, '#ece6d4'); B.dot(17, 9, 1.8, '#20a040'); B.dot(23, 9, 1.8, '#20a040');
      B.line('#ece6d4', 2.6, 20, 15, 20, 30);
      for (const y of [19, 23, 27]) B.line('#ece6d4', 2, 14, y + 1, 20, y - 1, 26, y + 1);
      B.line('#ece6d4', 2.4, 14, 17, 8, 24, 9, 31); B.line('#ece6d4', 2.4, 26, 17, 32, 23, 33, 14);
      B.line('#ece6d4', 2.4, 20, 30, 15, 38); B.line('#ece6d4', 2.4, 20, 30, 25, 38);
    },
    'dry'(B) {
      B.curve('#3a98e8', 15, 12, 17, 21, 24, 26, 27, 38, 15, 38, 3, 38, 6, 26, 13, 21, 15, 12);
      B.oval(11, 29, 2, 3.4, '#c8ecff', 0.4);
      for (const x of [24, 31]) { B.line('#f0f4f8', 2.4, x, 24, x + 4, 19, x, 13, x + 4, 7); B.poly('#f0f4f8', x + 1, 7, x + 7, 8, x + 5, 2); }
    },
    'light'(B) {
      B.dot(20, 20, 16, '#ffe86838');
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; B.line('#ffd838', 2.4, 20 + Math.cos(a) * 12, 20 + Math.sin(a) * 12, 20 + Math.cos(a) * 18, 20 + Math.sin(a) * 18); }
      B.dot(20, 20, 8.5, '#ffe868'); B.dot(17.5, 17.5, 3, '#fffdf0');
    },
    'snack'(B) {
      B.dot(29, 10, 8, '#f4ecb8'); B.dot(32.5, 7.5, 7, '#28244a');
      B.poly('#d89848', 4, 25, 20, 15, 36, 25, 20, 30); B.poly('#f4d8a0', 8, 24.5, 20, 17.5, 32, 24.5, 20, 28);
      B.poly('#68b048', 4, 26, 36, 26, 31, 30, 26, 28, 20, 32, 14, 29, 9, 31); B.poly('#d85848', 6, 29, 34, 29, 30, 33, 10, 33);
      B.poly('#b87830', 5, 32, 35, 32, 33, 37, 7, 37);
    },
    'nimbus (towel)'(B) {
      for (const [x, y, r] of [[11, 17, 7], [20, 12, 9], [29, 17, 7.5], [20, 19, 8]]) B.dot(x, y, r, '#dce8f4');
      B.box(5, 16, 30, 8, '#dce8f4');
      B.poly('#d84858', 11, 24, 29, 24, 31, 37, 9, 37); B.line('#ffd0d8', 2, 11, 28, 29, 28); B.line('#ffd0d8', 2, 10, 32, 30, 32);
      for (const x of [12, 17, 22, 27]) B.line('#d84858', 1.4, x, 37, x, 40);
    },
    'attune item'(B) {
      B.line('#c8ccd4', 3.4, 12, 4, 12, 19, 16, 24, 20, 24, 24, 24, 28, 19, 28, 4);
      B.line('#c8ccd4', 3.4, 20, 24, 20, 33); B.dot(20, 35.5, 3, '#c8a84a');
      B.poly('#e860c8', 20, 6, 24, 11, 20, 17, 16, 11); B.poly('#ffc0f0', 20, 6, 22, 11, 16, 11);
      for (const s of [-1, 1]) { B.line('#a8e0f4', 1.6, 20 + s * 13, 6, 20 + s * 17, 10); B.line('#a8e0f4', 1.6, 20 + s * 13, 13, 20 + s * 17, 16); }
    },
    // ---- everyday buttons ----
    'look'(B) {
      B.line('#6a4428', 6.5, 25, 25, 35, 35); B.dot(17, 17, 13.5, '#c8a84a'); B.dot(17, 17, 10, '#8ad0f0');
      B.curve('#e8f8ff', 10, 16, 11, 9, 19, 9, 13, 11, 10, 16);
    },
    'score'(B) {
      B.poly('#3a78d8', 13, 22, 8, 38, 14, 35, 17, 39, 21, 24); B.poly('#d84858', 27, 22, 32, 38, 26, 35, 23, 39, 19, 24);
      B.dot(20, 16, 13, '#e8c040'); B.dot(20, 16, 10, '#f8dc70');
      B.poly('#a8761c', 20, 8, 22.2, 13.4, 28, 13.8, 23.6, 17.6, 25, 23.4, 20, 20.2, 15, 23.4, 16.4, 17.6, 12, 13.8, 17.8, 13.4);
    },
    'inventory'(B) {
      B.curve('#5a3a1c', 12, 12, 12, 2, 20, 2, 28, 2, 28, 12, 24, 12, 20, 5, 16, 12, 12, 12);
      B.curve('#a86c38', 7, 36, 5, 10, 20, 9, 35, 10, 33, 36, 20, 39, 7, 36);
      B.curve('#c8894c', 9, 17, 20, 9, 31, 17, 27, 24, 20, 23, 13, 24, 9, 17);
      B.box(11, 27, 18, 8, '#8a5428'); B.box(18, 20, 4, 6, '#f0c440');
    },
    'spells'(B) {
      B.poly('#6a3a8a', 2, 11, 20, 16, 38, 11, 38, 35, 20, 39, 2, 35);
      B.curve('#f4ecd4', 4, 10, 12, 8, 20, 15, 19, 27, 20, 36, 12, 31, 4, 32);
      B.curve('#e8ddc0', 36, 10, 28, 8, 20, 15, 21, 27, 20, 36, 28, 31, 36, 32);
      for (const y of [17, 21, 25]) { B.line('#8a7a58', 1, 8, y - 2, 16, y); B.line('#8a7a58', 1, 24, y, 32, y - 2); }
      B.poly('#ffe868', 20, 0, 21.8, 5.2, 27, 7, 21.8, 8.8, 20, 14, 18.2, 8.8, 13, 7, 18.2, 5.2);
    },
    'skills'(B) {
      B.box(4, 27, 9, 11, '#38a878'); B.box(15, 20, 9, 18, '#48c890'); B.box(26, 12, 9, 26, '#68e0a8');
      B.line('#f8dc70', 2.6, 5, 21, 16, 13, 24, 13, 33, 4); B.poly('#f8dc70', 37, 1, 34.5, 10, 28.5, 3.5);
    },
    'condition rings'(B) {
      B.line('#e8c040', 4.6, 12, 17, 6, 23, 8, 33, 17, 37, 26, 33, 28, 23, 22, 17, 12, 17);
      B.poly('#8ad8f8', 17, 7, 24, 13, 17, 21, 10, 13);
      B.dot(29, 11, 9.5, '#38a848'); B.line('#fff', 3, 24.5, 11, 28, 14.5, 34, 7.5);
    },
    'sculpt ring'(B) {
      B.line('#e8c040', 4.6, 10, 20, 5, 27, 8, 35, 16, 38, 24, 34, 25, 26, 19, 20, 10, 20);
      B.line('#c8ccd4', 4, 19, 19, 27, 11); B.line('#8a5a32', 6, 27, 11, 35, 3);
      for (const [x, y] of [[9, 12], [15, 8], [29, 22]]) B.line('#ffe868', 1.8, x, y, x + 2, y + 3);
    },
    'blorpe ring'(B) {
      B.dot(20, 20, 17, '#241a4a');
      for (const [r, c] of [[13, '#7a58e0'], [8.5, '#b890ff'], [4, '#f0e0ff']]) {
        B.g.strokeStyle = c; B.g.lineWidth = 2.6; B.g.beginPath(); B.g.arc(20, 20, r, r / 3, r / 3 + 4.9); B.g.stroke();
      }
      B.g.strokeStyle = '#f0c440'; B.g.lineWidth = 3.4; B.g.beginPath(); B.g.arc(20, 20, 17, 0, Math.PI * 2); B.g.stroke();
    },
    'engrave ring'(B) {
      B.line('#e8c040', 4.6, 7, 27, 8, 35, 20, 39, 32, 35, 33, 27);
      B.line('#e8c040', 4.6, 7, 27, 14, 23, 26, 23, 33, 27);
      B.curve('#e8f0f8', 15, 22, 18, 6, 36, 1, 33, 15, 19, 20, 15, 22);
      B.line('#8a92a2', 1.4, 13, 27, 17, 21, 31, 6);
      B.line('#3a1408', 1.6, 12, 32, 16, 29, 20, 32, 25, 29);
    },
    'door'(B) {
      B.curve('#8a909c', 6, 38, 4, 2, 20, 2, 36, 2, 34, 38, 20, 38, 6, 38);
      B.curve('#a86c38', 10, 38, 8, 7, 20, 7, 32, 7, 30, 38, 20, 38, 10, 38);
      for (const x of [15.5, 20, 24.5]) B.line('#6a4020', 1.2, x, 10, x, 36);
      B.box(10, 15, 20, 2.6, '#3a3a44'); B.box(10, 29, 20, 2.6, '#3a3a44'); B.dot(25.5, 23, 2.2, '#f0c440');
    },
    'portal'(B) {
      B.oval(20, 20, 14, 18, '#1a7a8a'); B.oval(20, 20, 10.5, 14, '#38c0d0'); B.oval(20, 20, 6, 9, '#c8fff8');
      for (const [x, y, r] of [[5, 8, 2], [35, 12, 1.6], [6, 33, 1.4], [34, 32, 2.2]]) B.dot(x, y, r, '#a8fff0');
    },
    'bag'(B) {
      B.curve('#b8884c', 14, 13, -2, 26, 8, 36, 20, 40, 32, 36, 42, 26, 26, 13, 20, 16, 14, 13);
      B.poly('#c89c60', 13, 4, 18, 8, 20, 3, 22, 8, 27, 4, 26, 13, 14, 13);
      B.line('#6a3a18', 2.8, 13, 13.5, 27, 13.5); B.line('#6a3a18', 1.8, 22, 14, 25, 21);
    },
    'coins'(B) {
      for (const [x, y] of [[13, 34], [13, 30], [13, 26], [13, 22]]) { B.oval(x, y, 10, 4, '#a8761c'); B.oval(x, y - 1.6, 10, 3.6, '#f0c440'); }
      B.dot(28, 17, 10.5, '#c89428'); B.dot(28, 17, 7.6, '#f8dc70'); B.line('#a8761c', 2.2, 28, 12.5, 28, 21.5);
    },
    'bank'(B) {
      B.poly('#c8d0dc', 3, 14, 20, 3, 37, 14); B.box(4, 14, 32, 3, '#9aa4b4');
      for (const x of [7, 15, 23, 30]) B.box(x, 18, 4, 14, '#e0e6f0');
      B.box(4, 32, 32, 3, '#9aa4b4'); B.box(2, 35, 36, 3.4, '#7a8494'); B.dot(20, 10, 2.8, '#f0c440');
    },
    'cure light wounds'(B) {
      B.curve('#e83858', 20, 36, 1, 24, 4, 12, 9, 2, 20, 11, 31, 2, 36, 12, 39, 24, 20, 36);
      B.box(17, 13, 6, 17, '#fff'); B.box(11.5, 18.5, 17, 6, '#fff');
    },
    'food'(B) {
      B.line('#f4ecd8', 5, 25, 25, 33, 33); B.dot(36, 32, 3, '#f4ecd8'); B.dot(32, 36, 3, '#f4ecd8');
      B.curve('#b85c24', 27, 27, 8, 32, 4, 18, 2, 5, 14, 5, 28, 8, 30, 20, 27, 27);
      B.oval(12, 13, 5, 3.4, '#e89048', -0.7);
    },
    'drink'(B) {
      B.line('#c8a84a', 4, 27, 16, 35, 18, 34, 28, 27, 31);
      B.poly('#8a5a32', 9, 12, 29, 12, 27, 37, 11, 37); B.box(10, 18, 18, 2.6, '#c8a84a'); B.box(10.5, 30, 17, 2.6, '#c8a84a');
      for (const [x, y, r] of [[11, 11, 4.5], [17, 8, 5.5], [24, 9, 5], [28, 12, 3.5]]) B.dot(x, y, r, '#fff8e8');
    },
    'horse'(B) {
      B.poly('#7a4420', 18, 9, 17, 1, 23, 7);
      B.curve('#a8662e', 10, 39, 7, 19, 19, 8, 22, 6, 25, 1, 27, 5, 27, 9, 33, 13, 38, 23, 40, 29, 34, 30, 30, 30, 26, 23, 22, 29, 29, 39, 20, 40, 10, 39);
      B.curve('#3a2010', 20, 8, 6, 13, 5, 26, 7, 30, 2, 36, 8, 34, 6, 40, 14, 39, 8, 22, 20, 8);
      B.oval(34.5, 26.5, 4.6, 3.6, '#d8a878', 0.5); B.dot(35.5, 25.5, 1.3, '#2a1206'); B.dot(25, 14, 2, '#140a04'); B.dot(24.4, 13.4, 0.7, '#fff');
    },
    'travel'(B) {
      B.box(18, 5, 4, 33, '#6a4428'); B.oval(20, 38, 9, 2.4, '#48783c');
      B.poly('#d8b070', 7, 8, 30, 8, 36, 12.5, 30, 17, 7, 17); B.poly('#c89850', 33, 20, 10, 20, 4, 24.5, 10, 29, 33, 29);
      B.line('#6a4020', 1.6, 12, 12.5, 26, 12.5); B.line('#6a4020', 1.6, 14, 24.5, 28, 24.5);
    },
    'talk'(B) {
      B.curve('#e8f0f8', 4, 8, 20, 0, 36, 8, 42, 18, 33, 25, 26, 30, 18, 28, 8, 37, 10, 26, -2, 19, 4, 8);
      for (const x of [13, 20, 27]) B.dot(x, 16, 2.4, '#3a5a8a');
    },
    'group'(B) {
      B.dot(9, 16, 5, '#e8c0a0'); B.curve('#58a868', 1, 34, 1, 22, 9, 22, 17, 22, 17, 34, 9, 36, 1, 34);
      B.dot(31, 16, 5, '#d8a880'); B.curve('#d87848', 23, 34, 23, 22, 31, 22, 39, 22, 39, 34, 31, 36, 23, 34);
      B.dot(20, 11, 6.5, '#f0c8a8'); B.curve('#5878d8', 10, 37, 10, 19, 20, 19, 30, 19, 30, 37, 20, 40, 10, 37);
    },
    'consider'(B) {
      B.box(18.5, 6, 3, 30, '#c8a84a'); B.box(10, 35, 20, 3.4, '#c8a84a'); B.line('#c8a84a', 2.6, 6, 10, 34, 10); B.dot(20, 6, 3, '#f8dc70');
      for (const x of [7, 33]) { B.line('#c8ccd4', 1, x - 5, 23, x, 10, x + 5, 23); B.curve('#e0e6f0', x - 7, 23, x, 34, x + 7, 23, x, 23, x - 7, 23); }
    },
    'loot corpse'(B) {
      B.curve('#8a5a32', 5, 19, 5, 6, 20, 6, 35, 6, 35, 19, 20, 19, 5, 19);
      B.box(5, 20, 30, 17, '#a86c38'); B.box(5, 19, 30, 3, '#f0c440');
      for (const x of [9, 28]) B.box(x, 9, 3, 28, '#c8a84a');
      B.box(17, 20, 6, 8, '#f8dc70'); B.dot(20, 23.5, 1.5, '#3a2008');
    },
    'bury corpse'(B) {
      B.curve('#a8b0bc', 9, 34, 7, 3, 20, 3, 33, 3, 31, 34, 20, 34, 9, 34);
      B.line('#5a6270', 2.6, 20, 10, 20, 24); B.line('#5a6270', 2.6, 15, 15, 25, 15);
      B.oval(20, 35, 17, 4, '#6a4a28'); for (const x of [6, 31]) B.poly('#58a848', x - 3, 35, x, 28, x + 1, 34, x + 4, 30, x + 4, 36);
    },
    'key'(B) {
      B.dot(11, 12, 9, '#e8c040'); B.dot(11, 12, 3.6, '#3a2808');
      B.line('#e8c040', 4.6, 17, 18, 34, 35); B.line('#e8c040', 3.6, 27, 28, 32, 23); B.line('#e8c040', 3.6, 32, 33, 36, 29);
    },
    'hat'(B) {
      B.curve('#7a1c2c', 10, 30, 16, 14, 20, 3, 28, -1, 34, 8, 27, 7, 25, 12, 27, 20, 31, 30, 20, 34, 10, 30);
      B.oval(20, 32, 18, 5, '#9a2838'); B.box(12, 25, 17, 4, '#f0c440');
      B.poly('#ffe868', 19, 14, 20.4, 17.6, 24, 19, 20.4, 20.4, 19, 24, 17.6, 20.4, 14, 19, 17.6, 17.6);
    },
    'rest'(B) {
      B.dot(17, 23, 14, '#f4ecb8'); B.dot(24, 18, 12, '#28305a');
      B.line('#c8e8ff', 2.4, 23, 13, 30, 13, 23, 21, 30, 21); B.line('#c8e8ff', 2, 30, 3, 36, 3, 30, 9, 36, 9);
    },
    'broom'(B) {
      B.line('#8a5a32', 3.6, 36, 4, 17, 23);
      B.poly('#d8b048', 14, 18, 22, 26, 17, 37, 9, 34, 3, 37, 3, 29, 7, 24);
      for (const [x, y] of [[5, 34], [10, 32], [14, 35]]) B.line('#8a6a20', 1, 17, 23, x, y);
      B.line('#d84858', 3, 13.5, 19.5, 20.5, 26.5);
    },
    'torch'(B) {
      B.line('#8a5a32', 5, 15, 25, 7, 37); B.poly('#5a5a66', 11, 20, 22, 28, 25, 23, 16, 15);
      B.curve('#ff6a18', 15, 18, 10, 7, 22, 9, 23, 3, 30, 1, 29, 8, 37, 9, 36, 16, 36, 27, 24, 24, 15, 18);
      B.curve('#ffd038', 20, 19, 18, 12, 27, 12, 30, 7, 32, 14, 33, 22, 25, 22, 20, 19);
    },
    'hand'(B) {
      for (const [x, y, x2, y2] of [[12, 24, 9, 10], [17, 22, 16, 5], [23, 22, 24, 5], [28, 24, 32, 10]]) B.line('#e8b890', 5, x, y, x2, y2);
      B.line('#e8b890', 5.4, 14, 30, 5, 23);
      B.curve('#e8b890', 11, 22, 20, 17, 30, 22, 31, 33, 25, 38, 17, 39, 12, 33, 9, 27, 11, 22);
    },
    'potion'(B) {
      B.box(15, 4, 10, 4, '#a86c38'); B.box(16, 8, 8, 9, '#d8f0f8');
      B.dot(20, 26, 12.5, '#d8f0f8'); B.curve('#a848d8', 8.5, 25, 14, 22, 20, 25, 26, 28, 31.5, 25, 31, 38, 20, 37.5, 9, 38, 8.5, 25);
      B.dot(16, 30, 1.8, '#f0c8ff'); B.dot(23, 33, 1.2, '#f0c8ff'); B.oval(14, 21, 1.8, 3.4, '#fff', 0.6);
    },
    'map'(B) {
      B.poly('#e8d8a8', 3, 8, 14, 4, 14, 33, 3, 37); B.poly('#d8c488', 14, 4, 26, 8, 26, 37, 14, 33); B.poly('#e8d8a8', 26, 8, 37, 4, 37, 33, 26, 37);
      B.line('#8a5a32', 1.6, 8, 29, 12, 21, 18, 23, 22, 15, 29, 18);
      B.line('#c82828', 3, 28, 14, 34, 21); B.line('#c82828', 3, 34, 14, 28, 21);
    },
    // The eight-pointed star, drawn in one stroke inside its circle and glowing octarine.
    'octogram'(B) {
      const at = (k, r) => [20 + r * Math.sin(k * Math.PI / 4), 20 - r * Math.cos(k * Math.PI / 4)];
      const star = [0, 3, 6, 1, 4, 7, 2, 5, 0].flatMap((k) => at(k, 16));
      B.dot(20, 20, 19, '#8a4ad0'); B.dot(20, 20, 17.4, '#241238');
      B.line('#c884ff', 3.4, ...star); B.line('#8cffb0', 1.5, ...star);
      for (let k = 0; k < 8; k++) B.dot(...at(k, 16), 1.8, '#ffe58a');
      B.dot(20, 20, 2.6, '#ffe58a');
    },
  };

  // A canvas for the button called "label", or null if there is no drawing for it.
  function spell(label, size = 30) {
    const paint = SPELLS[String(label).toLowerCase()];
    if (!paint) return null;
    const ratio = window.devicePixelRatio || 1, canvas = document.createElement('canvas');
    canvas.width = canvas.height = size * ratio;
    canvas.style.width = canvas.style.height = size + 'px';
    const g = canvas.getContext('2d');
    g.scale((size * ratio) / 40, (size * ratio) / 40);
    Art.sprite(g, (p) => { p.lineJoin = 'round'; paint(Art.brush(p)); }, { x: -3, y: -3, w: 46, h: 46, line: 0.9, shade: 0.28, light: [6, 6, 34, 40] });
    return canvas;
  }

  // What can be picked for a button on the Buttons page.
  const drawn = Object.keys(SPELLS);
  return { make, kind, features, container, spell, drawn };
})();
if (typeof module === 'object') module.exports = Icons;
