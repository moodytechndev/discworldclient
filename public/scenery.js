'use strict';
// The room picture's surroundings: streets, bridges, paths, the insides of buildings.
// pick() reads the room's name, map marker and description; draw() paints it.
const Scenery = (() => {
  // [setting, words in the room's name]. The first match wins.
  const OUTSIDE = [
    ['bridge', /\bbridges?\b/i], ['docks', /\b(docks?|quay|wharf|piers?|jetty|harbour)\b/i],
    ['ship', /\b(deck|mast|aboard|gangplank)\b/i], ['beach', /\b((sandy )?beach|shore|seashore|coast)\b/i],
    ['graveyard', /\b(graveyard|cemetery|graves?|tombs?|necropolis)\b/i],
    ['market', /\b(market|bazaar|stalls?|plaza of broken moons|broken moons|the cham)\b/i],
    ['rooftop', /\b(rooftop|balcony|battlements?|(on|atop) (a|the) roof|roof of|top of (a|the) [\w ]*tower)\b/i],
    ['square', /\b(square|plaza|courtyard|yard|forum|octangle|pentangle|quadrangle)\b/i],
    ['path', /\b(path|paths|trail|track|footpath|towpath)\b/i], ['park', /\b(park|gardens?|lawns?|orchard|village green)\b/i],
    ['forest', /\b(forest|woods?|woodland|copse|grove|jungle|clearing)\b/i], ['desert', /\b(desert|dunes?|sands?|sandy|oasis)\b/i],
    ['field', /\b(\w*field|fields|farm|meadow|pasture|paddock|plains?|savanna|grassy|tump)\b/i],
    ['mountain', /\b(mountains?|cliff\w*|peak|ledge|ridge|pass|slope)\b/i],
    ['cave', /\b(cave|cavern|tunnel|sewers?|mine|drain)\b/i], ['alley', /\b(alley|alleyway|backstreet|passage)\b/i],
    ['street', /\b(street|road|way|lane|broadway|walk|avenue|row|gates?|junction|corner|intersection|crossroads|crescent)\b/i],
    ['water', /\b(river|lake|pond|sea|ocean|stream|creek)\b/i],
  ];
  const INSIDE = [
    ['cave', /\b(cave|cavern|tunnel|sewers?|mine|drain)\b/i], ['bedroom', /\b(bedroom|dormitory|dorm|sleeping)\b/i],
    ['kitchen', /\b(kitchen|galley|scullery)\b/i], ['library', /\b(library|archive|bookshop)\b/i],
    ['classroom', /\b(classroom|lecture|school ?room)\b/i], ['greathall', /\b(great hall|refectory|banquet\w*)\b/i],
    ['tavern', /\b(bar|tavern|pub|inn|taproom|rathskeller|alehouse|drum)\b/i],
    ['eatery', /\b(restaurant|cafe|diner|dining|bakery|delicatessen|eating|coffee)\b/i],
    ['smithy', /\b(smithy|forge|armoury|foundry)\b/i], ['temple', /\b(temple|chapel|church|shrine|altar|cathedral)\b/i],
    ['bank', /\b(bank|vault|money ?changer|currency)\b/i], ['post', /\bpost office\b/i],
    ['shop', /\b(shop|shoppe|store|emporium|boutique|warehouse|stall)\b/i],
    ['office', /\b(office|reception|study)\b/i], ['cellar', /\b(cellar|basement|dungeon|crypt|cells?)\b/i],
    ['lounge', /\b(lounge|drawing room|living room|parlour|common room|sitting room)\b/i],
    ['tent', /\b(tent|marquee|pavilion)\b/i], ['ship', /\b(deck|aboard|cabin|sunken ship)\b/i],
    ['hall', /\b(hall|hallway|foyer|entrance|lobby|corridors?|landing|stair\w*|gallery|passageway)\b/i],
    ['house', /\b(house|home|hut|shack|cottage|room|apartment|flat)\b/i],
  ];
  const MARKED = {
    'Bar/alcohol': 'tavern', 'Post office': 'post', 'Bank/changer': 'bank', Smithy: 'smithy',
    'Eat/drink': 'eatery', Shop: 'shop', 'General shop': 'shop', 'Player shop': 'shop', Temple: 'temple',
  };
  // Places whose own name says exactly what they look like.
  const NAMED = [['market', /^(?:path through|open area)\b.*\bmarket\b/i], ['alley', /^pile of (?:garbage|rubbish)\b/i], ['cloister', /\bcloisters?\b/i], ['corridor', /\bcorridors?\b/i], ['stairwell', /^(?:a )?(?:spiral )?(?:stairway|stairwell|staircase)$/i]];
  // Things mentioned in the description that are worth drawing.
  const PROPS = [
    ['mud', /\b(mud\w*|muck|spongy|soggy|puddles?)\b|stripped of its cobbles/i],
    ['castle', /\bcastle\b(?! way)|fortified keep/i], ['palisade', /\bpalisade\b/i], ['cottage', /\bcottages?\b|thatch(?!ed (?:porter|lodge))/i],
    ['lawns', /\bgreen lawns\b/i], ['artower', /\btower of art\b/i], ['clocktower', /\bclock ?tower\b/i], ['townhouses', /\btown ?houses\b|\bhouses are squeezed\b/i],
    ['noticeboard', /\bnotice ?board\b/i],
    ['hedge', /\bhedges?\b/i], ['garden', /\bvegetable (patch|garden)|\brockery\b|\blittle gardens\b/i], ['rubbish', /\b(rubbish|garbage|refuse heap)\b/i],
    ['ivy', /\bivy\b/i], ['stains', /smears of blood|\bvomit\b|bloodstain/i], ['torch', /\btorch(es)?\b/i], ['mannequin', /\bmannequins?\b/i], ['broomsign', /broom(stick)? above (its|the) door/i],
    ['bloodfountain', /fountain of blood/i], ['chest', /\btreasure chests?\b|\bgilded chests?\b/i], ['bust', /\bbusts\b|\bmarble bust\b/i], ['desk', /\bdesk\b/i], ['escritoire', /\bescritoire\b/i], ['inkrack', /\bink ?rack\b/i], ['diningchair', /\bdining chairs?\b/i],
    ['vault', /\bvault door\b/i], ['arms', /\b(bladed weapons|weaponry|weapon racks?)\b/i], ['bars', /\bbarred windows?\b/i], ['beams', /\bwood(en)? beams?\b/i], ['rug', /\brugs?\b|carpet/i], ['pool', /\bpool\b/i],
    ['horse', /\bhorse\b.*\b(statue|stone|wooden|enormous|huge)\b|\b(statue|stone|wooden|enormous|huge)\b.*\bhorse\b/i],
    ['pillars', /\b(pillars?|columns)\b/i], ['chandelier', /\bchandeliers?\b/i], ['painting', /\b(paintings?|portraits?|pictures|iconograph)/i],
    ['lamp', /\b(lamp|lantern|streetlight)/i], ['tree', /\btrees?\b/i], ['fountain', /\bfountain(?!s? of blood)/i], ['statue', /\bstatues?\b/i],
    ['bench', /\bbench(es)?\b/i], ['sofa', /\b(sofa|couch|settee|armchairs?)\b/i], ['table', /\b(tables?|chairs)\b/i],
    ['shopcounter', /\b(?:shop|sales) counter\b/i], ['bankcounter', /\bbank counter\b/i], ['counter', /(?<!\b(?:shop|sales|bank) )\bcounter\b/i], ['amphorae', /\b(amphorae?|urns?|vases?)\b/i], ['candles', /\bcandles?\b/i],
    ['plant', /\bpotted\b|\bfake [\w ]*plant\b/i], ['well', /\ba well\b|\bthe well\b(?!-)/i], ['barrel', /\b(barrels?|casks?|kegs?)\b/i],
    ['crate', /\b(crates?|boxes)\b/i], ['cart', /\b(cart|wagon|barrow)s?\b/i], ['sign', /\b(signs?|signpost|placard)\b|\bnotice\b(?! ?board)/i],
    ['fire', /\b(fireplace|hearth|fire burns|roaring fire|brazier|furnace)\b/i], ['window', /\bwindows?\b/i],
    ['flowers', /\bflowers?|blooms?\b|\brose bush\b/i], ['stairs', /\b(stairs?|staircases?|stairway|steps(?! (?:way|street|road|lane)\b))\b/i], ['stall', /\bstalls?\b/i],
    ['altar', /\baltars?\b/i], ['arch', /\b(archway|arch|arches)\b/i], ['gates', /\bgates?\b/i], ['clock', /\bclocks?\b(?![ -]?tower)/i],
    ['ladder', /\bladders?\b/i], ['forge', /\b(forge|anvil)\b/i], ['boat', /\b(boats?|barges?|ships?)\b/i],
    ['greatwall', /\bgreat wall\b|\bwall that (?:surrounds|rings|encases)\b|\bwall encasing\b/i], ['shrine', /\bshrine\b/i],
    ['blossom', /\bcherry (?:trees?|blossoms?)\b/i], ['bushes', /\bbushes\b/i], ['washing', /\bwashing (?:hangs|lines?)\b/i], ['railing', /\brailings? (?:runs?|to the|prevents|along)/i],
    ['bollards', /\bbollards?\b|\bmooring rings?\b/i], ['bronzepots', /\bbronze pots\b/i], ['braziers', /\bbraziers\b/i], ['fresco', /\bfresco\b/i],
    ['queue', /\bqueue\b/i], ['hole', /\b(?:child-sized|small) hole\b|\bhole in the ground\b/i], ['chess', /\bgame of chess\b|\bboard games\b/i],
    ['boarded', /\bnailed (?:shut|closed)\b|\bbeen nailed\b/i], ['patches', /\btrophies had been hung\b/i], ['tarpaulin', /\btarpaulin\b/i],
    ['crystalcounter', /\bcrystal and wrought[- ]iron counter\b/i], ['workbench', /\bworkbench\b/i], ['stool', /\bstool\b/i],
    ['river', /\b(river(?![ -]side)|stream|canal|pond|lake)\b|\bthe Ankh\b(?!-)/i],
  ];

  // Whichever setting is mentioned first. "Park Lane" and "Market Street" are only street names.
  function earliest(table, text) {
    const plain = text.replace(/\b[A-Z][\w']*(?= (?:Street|Road|Lane|Avenue|Way|Walk|Alley)\b)/g, '');
    let best = null, at = Infinity;
    for (const [setting, re] of table) {
      const i = plain.search(re);
      if (i >= 0 && setting === 'bridge') return setting;
      if (i >= 0 && i < at) { best = setting; at = i; }
    }
    return best;
  }

  function pick(room, description = '') {
    const name = room?.name || '';
    // The paths through a busy market are under the sky, whatever the map calls them.
    const outside = /^(?:path through|open area)\b.*\bmarket\b/i.test(name) || room?.type === 'outside'
      // A market under a tarpaulin strung over the street is out of doors too.
      || /\btarpaulin hangs over the street\b/i.test(description) || (!room?.type && /\bexit|street|road\b/i.test(name));
    const marks = [room?.mark?.icon, room?.mark?.kind].map((m) => MARKED[m]).find(Boolean);
    // Outdoors the first thing named wins; indoors the more particular word does.
    const byName = outside ? earliest(OUTSIDE, name) : INSIDE.find(([, re]) => re.test(name))?.[0];
    const fromText = outside ? earliest(OUTSIDE, description) : earliest(INSIDE.slice(0, -1), description);
    const own = NAMED.find(([, re]) => re.test(name))?.[0];
    const setting = own || (!outside && marks) || byName || fromText || (outside ? (/^outside\b/i.test(name) ? 'street' : 'open') : 'house');
    // "Just here the stalls are lacking" means none; a market in full swing means plenty.
    const bare = /\bstalls (?:are|is) (?:lacking|absent)\b|\bno stalls\b/i.test(description);
    const market = setting === 'square' && !bare && /\b(sator market|market in full swing|the traders)\b/i.test(description);
    const many = {};
    if (/\bchests\b[^.]*\beach corner\b/i.test(description)) many.chest = 4;
    if (/\bbusts\b/i.test(description)) many.bust = 4;
    if (/\bstatues in the corners\b/i.test(description)) many.statue = 4;
    const props = PROPS.filter(([, re]) => re.test(description)).map(([prop]) => prop)
      .filter((prop) => !(prop === 'stall' && (bare || market)) && !(['artower', 'clocktower'].includes(prop) && setting !== 'square'))
      .map((prop) => (prop === 'noticeboard' && outside ? 'sign' : prop)).slice(0, 12)
      // Cherry trees are drawn in flower, not as well as ordinary ones.
      .filter((prop, i, all) => !(prop === 'tree' && all.includes('blossom')) && !(prop === 'counter' && all.includes('crystalcounter'))
        // A blue-flamed forge is built into the wall, so there is not a second one on the floor.
        && !(prop === 'forge' && setting === 'smithy' && /\bblue flame\b/i.test(description)));
    // What stands behind you: an encampment's tents, or the curled roofs of Bes Pelargic (map 17).
    if (outside && /\btents?\b|\bencampment\b/i.test(name)) props.push('tents');
    else if (outside && room?.map === 17 && ['street', 'square', 'path', 'market'].includes(setting) && !props.includes('river') && !props.includes('greatwall')) props.unshift('pagodas');
    return { setting, outside, props, market, many, doors: /\bdoors\b/i.test(description), brackets: /\b(brackets?|torch(es)?)\b/i.test(description) };
  }

  // "It is a very cold backspindlewinter's night with a slight breeze, thick black clouds and snow."
  function sky(line = '') {
    return {
      dark: /'s (night|midnight|evening)\b/i.test(line) ? 0.42 : /'s (dusk|dawn|pre-dawn|twilight)\b/i.test(line) ? 0.22 : 0,
      snow: /\b(snow|sleet|blizzard)/i.test(line), rain: /\b(rain|drizzle|downpour|sleet)/i.test(line), fog: /\b(fog|mist)/i.test(line),
    };
  }

  // ---- painting ----
  let ctx;
  const box = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const dot = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
  const poly = (c, ...p) => {
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.closePath(); ctx.fill();
  };
  // The same pebbles every time the picture is redrawn.
  const scatter = (w, h, gap, each) => {
    for (let y = gap / 2, row = 0; y < h; y += gap, row++) {
      for (let x = gap / 2 + (row % 2) * gap / 2, n = 0; x < w; x += gap, n++) each(x + ((row * 7 + n * 13) % 9) - 4, y + ((row * 11 + n * 5) % 7) - 3, row * 31 + n);
    }
  };

  const tree = (x, y, s = 1) => {
    poly('#5a3a20', x - 6 * s, y + 6 * s, x - 3 * s, y - 18 * s, x + 3 * s, y - 18 * s, x + 6 * s, y + 6 * s);
    poly('#4a2e18', x, y - 16 * s, x + 6 * s, y + 6 * s, x + 1 * s, y + 6 * s);
    const leaves = [[0, -26, 19], [-14, -18, 12], [14, -19, 12], [-8, -34, 12], [9, -33, 11], [0, -42, 9]];
    for (const [dx, dy, r] of leaves) dot(x + dx * s, y + dy * s, r * s, '#2a5226');
    for (const [dx, dy, r] of leaves) dot(x + (dx - 2) * s, y + (dy - 3) * s, r * 0.72 * s, '#3d6e32');
    for (const [dx, dy, r] of leaves) dot(x + (dx - 5) * s, y + (dy - 6) * s, r * 0.3 * s, '#5c9444');
  };
  const shelf = (x, y, w, goods) => {
    box(x, y, w, 46, '#4a3220');
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i + 8 < w; i += 10) box(x + i + 2, y + 4 + row * 14, 6, 9, goods[(i / 10 + row) % goods.length]);
      box(x, y + 13 + row * 14, w, 2, '#8a6238');
    }
  };
  const table = (x, y) => { dot(x, y, 17, '#7a5230'); dot(x, y, 12, '#8a6238'); dot(x - 4, y - 3, 3, '#d8d0b8'); box(x - 27, y - 5, 8, 10, '#5a3d22'); box(x + 19, y - 5, 8, 10, '#5a3d22'); };
  const barrel = (x, y) => { box(x - 11, y - 26, 22, 28, '#8a5a30'); box(x - 12, y - 20, 24, 3, '#444'); box(x - 12, y - 5, 24, 3, '#444'); dot(x, y - 26, 10, '#a06a38'); };
  const flames = (x, y) => { poly('#e0641c', x - 9, y, x - 4, y - 16, x, y - 7, x + 4, y - 20, x + 9, y); poly('#ffd45a', x - 4, y, x, y - 10, x + 4, y); };

  const PROP = {
    lamp: (x, y) => { box(x - 2, y - 44, 4, 46, '#3a3a42'); dot(x, y - 48, 16, 'rgba(255,212,90,.22)'); box(x - 6, y - 54, 12, 11, '#ffd45a'); box(x - 7, y - 57, 14, 4, '#3a3a42'); },
    tree: (x, y) => tree(x, y),
    fountain: (x, y) => { dot(x, y, 22, '#8d8d94'); dot(x, y, 16, '#6aaed0'); box(x - 3, y - 22, 6, 22, '#9d9da4'); dot(x, y - 24, 6, '#9fd0e8'); dot(x - 8, y - 14, 2, '#cfe8f4'); dot(x + 8, y - 14, 2, '#cfe8f4'); },
    statue: (x, y) => { box(x - 13, y - 8, 26, 10, '#77777e'); box(x - 7, y - 32, 14, 24, '#a9a9b0'); dot(x, y - 38, 7, '#b9b9c0'); },
    bench: (x, y) => { box(x - 22, y - 16, 44, 5, '#8a6238'); box(x - 22, y - 9, 44, 6, '#7a5230'); box(x - 19, y - 3, 4, 7, '#333'); box(x + 15, y - 3, 4, 7, '#333'); },
    well: (x, y) => { box(x - 15, y - 14, 30, 16, '#8d8d94'); dot(x, y - 14, 13, '#1c2a34'); box(x - 14, y - 38, 3, 26, '#5a3d22'); box(x + 11, y - 38, 3, 26, '#5a3d22'); poly('#8a4a32', x - 18, y - 36, x, y - 48, x + 18, y - 36); },
    barrel,
    crate: (x, y) => { box(x - 13, y - 22, 26, 24, '#a07a46'); box(x - 13, y - 22, 26, 3, '#c09a60'); poly('#7a5a30', x - 13, y + 2, x - 9, y + 2, x + 13, y - 19, x + 13, y - 22); },
    cart: (x, y) => { box(x - 22, y - 22, 40, 14, '#8a6238'); box(x + 18, y - 17, 14, 3, '#5a3d22'); dot(x - 12, y - 5, 8, '#3a2a18'); dot(x + 10, y - 5, 8, '#3a2a18'); dot(x - 12, y - 5, 3, '#a07a46'); dot(x + 10, y - 5, 3, '#a07a46'); },
    sign: (x, y) => { box(x - 2, y - 30, 4, 32, '#5a3d22'); box(x - 16, y - 44, 32, 17, '#c9a86a'); box(x - 11, y - 39, 22, 2, '#4a3010'); box(x - 11, y - 33, 16, 2, '#4a3010'); },
    fire: (x, y) => { box(x - 24, y - 34, 48, 36, '#6a6a72'); box(x - 17, y - 26, 34, 28, '#1c130c'); flames(x, y); },
    window: (x, y) => { box(x - 18, y - 40, 36, 30, '#5a3d22'); box(x - 15, y - 37, 30, 24, '#9fc6e0'); box(x - 1, y - 37, 2, 24, '#5a3d22'); box(x - 15, y - 26, 30, 2, '#5a3d22'); },
    flowers: (x, y) => { for (let i = 0; i < 7; i++) { const fx = x - 18 + i * 6, fy = y - (i % 3) * 5; box(fx, fy - 6, 2, 8, '#3a6a2a'); dot(fx + 1, fy - 7, 3, ['#e05060', '#ffd45a', '#c070e0', '#fff'][i % 4]); } },
    stairs: (x, y) => { for (let i = 0; i < 5; i++) box(x - 24 + i * 5, y - i * 8, 48 - i * 10, 7, i % 2 ? '#9a8a72' : '#b0a086'); },
    stall: (x, y) => { box(x - 22, y - 16, 44, 18, '#7a5230'); box(x - 24, y - 40, 3, 26, '#5a3d22'); box(x + 21, y - 40, 3, 26, '#5a3d22'); for (let i = 0; i < 6; i++) box(x - 27 + i * 9, y - 48, 9, 12, i % 2 ? '#e8e0c8' : '#b8403a'); dot(x - 10, y - 18, 4, '#d86a2a'); dot(x, y - 18, 4, '#7aa040'); dot(x + 10, y - 18, 4, '#d8c040'); },
  };

  Object.assign(PROP, {
    sofa: (x, y) => { box(x - 24, y - 26, 48, 14, '#6a3a5a'); box(x - 26, y - 14, 52, 14, '#85486e'); box(x - 28, y - 20, 8, 22, '#5a3048'); box(x + 20, y - 20, 8, 22, '#5a3048'); },
    table: (x, y) => table(x, y - 8),
    counter: (x, y) => { box(x - 28, y - 22, 56, 24, '#8a5a30'); box(x - 30, y - 26, 60, 6, '#b07a44'); },
    amphorae: (x, y) => { [-14, 2, 18].forEach((d) => { poly('#b86a3a', x + d - 8, y - 16, x + d, y + 2, x + d + 8, y - 16); dot(x + d, y - 16, 8, '#b86a3a'); box(x + d - 3, y - 32, 6, 10, '#9a5430'); }); },
    candles: (x, y) => { [-10, 0, 10].forEach((d, i) => { box(x + d - 2, y - 14 - i % 2 * 6, 5, 16 + i % 2 * 6, '#e8d8c0'); flames(x + d, y - 14 - i % 2 * 6); }); },
    plant: (x, y) => { box(x - 9, y - 12, 18, 14, '#a0522d'); dot(x, y - 22, 11, '#3f7a38'); dot(x - 9, y - 16, 7, '#4f8a42'); dot(x + 9, y - 16, 7, '#4f8a42'); },
    pool: (x, y) => { dot(x, y - 6, 24, '#8d8d94'); dot(x, y - 6, 19, '#3f6f8f'); box(x - 10, y - 10, 12, 2, '#8fc0da'); box(x, y - 2, 10, 2, '#8fc0da'); },
    horse: (x, y) => { [-16, -6, 8, 18].forEach((d) => box(x + d - 3, y - 26, 7, 28, '#a08a6a')); box(x - 22, y - 46, 46, 22, '#b09a76'); poly('#b09a76', x + 14, y - 40, x + 28, y - 70, x + 40, y - 62, x + 24, y - 30); poly('#8a7658', x - 22, y - 44, x - 34, y - 24, x - 20, y - 32); },
  });

  Object.assign(PROP, {
    // Goods, jars and a brass balance on top.
    shopcounter: (x, y) => {
      box(x - 34, y - 22, 68, 24, '#8a5a30'); for (const d of [-30, -8, 14]) box(x + d, y - 17, 17, 15, '#6e4526');
      box(x - 37, y - 27, 74, 6, '#c08a50');
      [[-33, '#6aa8c8'], [-23, '#c86a6a']].forEach(([d, c]) => { box(x + d, y - 39, 9, 12, c); box(x + d + 1, y - 42, 7, 3, '#d8c8a0'); });
      box(x - 12, y - 35, 12, 8, '#c8a870'); box(x - 7, y - 35, 2, 8, '#8a3028');
      // The balance: a footed column, a stout beam, and two bowls hung on chains.
      const mid = x + 19, top = y - 52;
      poly('#8a6a20', mid - 9, y - 27, mid + 9, y - 27, mid + 4, y - 31, mid - 4, y - 31);
      poly('#e0b848', mid - 2.5, y - 30, mid + 2.5, y - 30, mid + 1.5, top + 2, mid - 1.5, top + 2);
      box(mid - 16, top + 2, 32, 3, '#f0cc60'); dot(mid, top + 2, 3.4, '#f8dc78'); dot(mid, top - 3, 1.8, '#f0cc60');
      for (const side of [-14, 14]) {
        const at = mid + side;
        dot(at, top + 3.5, 1.8, '#f8dc78');
        // Chains, two to a bowl.
        poly('#c8a038', at - 0.6, top + 4, at + 0.6, top + 4, at - 6.4, top + 16, at - 7.8, top + 16);
        poly('#c8a038', at - 0.6, top + 4, at + 0.6, top + 4, at + 7.8, top + 16, at + 6.4, top + 16);
        poly('#e8c050', at - 9, top + 15, at + 9, top + 15, at + 6, top + 19, at + 2, top + 20.5, at - 2, top + 20.5, at - 6, top + 19);
        box(at - 9, top + 15, 18, 1.6, '#fff0b0');
      }
    },
    // A brass grille to talk through, and coins stacked beside it.
    bankcounter: (x, y) => {
      box(x - 34, y - 22, 68, 24, '#5a3a28'); box(x - 29, y - 17, 58, 14, '#47291c'); box(x - 37, y - 27, 74, 6, '#8a6238');
      box(x - 25, y - 52, 50, 4, '#d8b048'); for (let d = -23; d <= 21; d += 7.3) box(x + d, y - 48, 2.2, 21, '#d8b048');
      box(x - 9, y - 36, 18, 9, '#2a180e');
      [[-33, 4], [27, 3], [33, 5]].forEach(([d, n]) => { for (let i = 0; i < n; i++) box(x + d - 3, y - 30 - i * 3, 7, 2.4, i % 2 ? '#e8c050' : '#f8dc70'); });
    },
    altar: (x, y) => { box(x - 24, y - 20, 48, 22, '#9a9aa2'); box(x - 28, y - 26, 56, 7, '#b9b9c0'); box(x - 7, y - 26, 14, 20, '#7a2a34'); [-18, 18].forEach((d) => { box(x + d - 2, y - 38, 4, 12, '#e8d8c0'); flames(x + d, y - 38); }); },
    clock: (x, y) => { box(x - 10, y - 48, 20, 50, '#5a3d22'); dot(x, y - 38, 9, '#f0e8d0'); box(x - 0.5, y - 45, 1.5, 8, '#222'); box(x, y - 38, 6, 1.5, '#222'); box(x - 5, y - 24, 10, 20, '#2a1c10'); dot(x, y - 9, 3, '#c9a23a'); },
    ladder: (x, y) => { box(x - 12, y - 52, 4, 54, '#8a6238'); box(x + 8, y - 52, 4, 54, '#8a6238'); for (let i = 0; i < 6; i++) box(x - 9, y - 46 + i * 9, 18, 3, '#a07a46'); },
    // Wrought iron scrollwork under a slab of crystal, set out with trinkets.
    crystalcounter: (x, y) => {
      ctx.strokeStyle = '#22222a'; ctx.lineWidth = 2.6;
      for (const d of [-36, 36]) { ctx.beginPath(); ctx.moveTo(x + d, y - 20); ctx.lineTo(x + d, y + 10); ctx.stroke(); }
      ctx.lineWidth = 1.6;
      for (const d of [-22, 0, 22]) { ctx.beginPath(); ctx.arc(x + d - 5, y - 6, 6, -Math.PI / 2, Math.PI); ctx.stroke(); ctx.beginPath(); ctx.arc(x + d + 5, y - 2, 6, Math.PI / 2, Math.PI * 2); ctx.stroke(); }
      box(x - 38, y + 6, 76, 3, '#22222a');
      box(x - 42, y - 26, 84, 9, 'rgba(190,232,255,.9)'); box(x - 42, y - 26, 84, 2.4, '#ffffff'); box(x - 42, y - 18, 84, 2, '#6a9ab8');
      for (const [d, c] of [[-32, '#d8404a'], [-20, '#e8c050'], [-9, '#3aa870'], [2, '#8a5ac8']]) { dot(x + d, y - 29, 3.4, c); dot(x + d - 1, y - 30, 1.1, '#fff'); }
    },
    workbench: (x, y) => {
      for (const d of [-32, 28]) box(x + d, y - 16, 5, 22, '#5a2c1c');
      box(x - 30, y - 4, 60, 4, '#6a3422'); box(x - 36, y - 24, 72, 10, '#9a4c2e'); box(x - 36, y - 24, 72, 2.4, '#c0714a');
      box(x - 31, y - 31, 8, 7, '#55555e'); box(x - 34, y - 28, 14, 2, '#33333a');
      box(x - 10, y - 29, 18, 3, '#8a6238'); box(x + 6, y - 33, 8, 9, '#777b82');
      box(x + 20, y - 28, 14, 2, '#aab2c0'); box(x + 20, y - 26, 5, 2, '#4a3018');
    },
    // A small stool, with what a tanner would leave on it.
    stool: (x, y) => {
      for (const d of [-9, 0, 8]) box(x + d, y - 10, 3, d ? 11 : 9, '#5a3d22');
      ctx.fillStyle = '#8a6238'; ctx.beginPath(); ctx.ellipse(x, y - 11, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
      poly('#c89a62', x - 13, y - 14, x - 4, y - 20, x + 9, y - 18, x + 13, y - 11, x + 6, y - 13, x - 3, y - 10);
      box(x - 2, y - 17, 11, 2.2, '#c4ccd8'); box(x + 8, y - 18, 5, 4, '#4a3018');
    },
    forge: (x, y) => { box(x - 30, y - 28, 24, 30, '#5a5a62'); flames(x - 18, y - 22); box(x + 2, y - 8, 10, 10, '#333'); poly('#555a66', x - 4, y - 18, x + 24, y - 18, x + 16, y - 8, x + 2, y - 8); },
    boat: (x, y) => { poly('#7a5230', x - 30, y - 12, x + 30, y - 12, x + 18, y + 4, x - 20, y + 4); box(x - 1, y - 50, 3, 38, '#5a3d22'); poly('#e8e0c8', x + 3, y - 48, x + 3, y - 16, x + 24, y - 18); },
  });

  // Things that hang on the back wall.
  const HUNG = {
    // In a great hall they hang between the pillars.
    painting: (w, found) => (found?.setting === 'greathall' ? [0.4, 0.6] : [0.3, 0.7]).forEach((f) => { box(w * f - 17, 8, 34, 28, '#c9a23a'); box(w * f - 13, 12, 26, 20, '#5a7a8a'); poly('#4f6a3a', w * f - 13, 32, w * f - 2, 18, w * f + 13, 32); }),
    chandelier: (w) => [0.36, 0.64].forEach((f) => { box(w * f - 1, 0, 2, 16, '#888'); dot(w * f, 24, 22, 'rgba(255,230,150,.2)'); box(w * f - 18, 22, 36, 3, '#c9a23a'); [-16, -6, 6, 16].forEach((d) => { dot(w * f + d, 18, 3, '#ffd45a'); dot(w * f + d, 29, 2, '#dff2ff'); }); }),
  };
  Object.assign(HUNG, {
    noticeboard: (w) => {
      const x = w * 0.2;
      box(x - 30, 8, 60, 36, '#5a3d22'); box(x - 27, 11, 54, 30, '#b08a54');
      [[-23, 14, 14, 17], [-6, 17, 16, 12], [13, 13, 11, 21]].forEach(([dx, y, wide, tall]) => { box(x + dx, y, wide, tall, '#eee6d4'); box(x + dx + 2, y + 4, wide - 4, 1, '#6a5a3a'); box(x + dx + 2, y + 8, wide - 5, 1, '#6a5a3a'); dot(x + dx + wide / 2, y + 1, 1.5, '#a83a2a'); });
    },
    // The vault's round iron door.
    vault: (w) => { const x = w * 0.86; box(x - 30, 0, 60, 46, '#55585e'); dot(x, 24, 21, '#8d929c'); dot(x, 24, 16, '#6a6e78'); for (let a = 0; a < 6; a++) { ctx.strokeStyle = '#d8dde6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 24); ctx.lineTo(x + Math.cos(a * Math.PI / 3) * 12, 24 + Math.sin(a * Math.PI / 3) * 12); ctx.stroke(); } dot(x, 24, 4, '#c9a23a'); [6, 20, 34].forEach((y) => box(x - 28, y, 6, 6, '#33363c')); },
    // Racks of swords and axes along the wall, with a shield in the middle.
    arms: (w) => [0.17, 0.5, 0.83].forEach((f) => {
      const x = w * f, half = Math.min(66, w * 0.16); box(x - half, 1, half * 2, 39, '#4a3220'); box(x - half, 29, half * 2, 4, '#8a6238');
      for (let d = -half + 10, i = 0; d < half - 6; d += 18, i++) {
        if (f === 0.5 && Math.abs(d) < 18) continue;
        if (i % 2) { box(x + d - 1, 7, 3, 31, '#8a6238'); poly('#c8ced8', x + d + 2, 9, x + d + 12, 6, x + d + 12, 21, x + d + 2, 17); }
        else { poly('#dfe4ee', x + d - 3, 28, x + d, 5, x + d + 3, 28); box(x + d - 7, 28, 14, 3, '#c9a23a'); box(x + d - 2, 31, 4, 7, '#5a3d22'); }
      }
      if (f === 0.5) { dot(x, 20, 14, '#7a2a34'); dot(x, 20, 10, '#a8404a'); dot(x, 20, 4, '#c9a23a'); }
    }),
    bars: (w) => [0.2, 0.8].forEach((f) => { const x = w * f; box(x - 20, 6, 40, 30, '#5a3d22'); box(x - 17, 9, 34, 24, '#9fc6e0'); for (let d = -12; d <= 12; d += 8) box(x + d - 1, 9, 2.5, 24, '#33363c'); box(x - 17, 20, 34, 2.5, '#33363c'); }),
    beams: (w) => { box(0, 0, w, 6, '#4a3220'); for (let x = 30; x < w; x += 96) { box(x, 0, 14, 16, '#5a3d22'); box(x, 14, 14, 2, '#3a2814'); } },
  });
  // What stands up beyond an outdoor room, along the far side.
  const SKYLINE = {
    // The wall that rings the Empire: taller than the picture, with a guard walking it.
    greatwall: (w) => {
      box(0, 0, w, 46, '#77736a');
      for (let y = 6, row = 0; y < 46; y += 10, row++) for (let x = -(row % 2) * 14; x < w; x += 28) { box(x, y, 27, 9, ['#86827a', '#7b776e', '#8e897f'][(row + Math.floor(x / 28) + 9) % 3]); box(x, y, 27, 1.2, 'rgba(255,255,255,.14)'); }
      for (let x = 2; x < w; x += 22) box(x, 0, 13, 7, '#9a958a');
      box(0, 43, w, 3, 'rgba(0,0,0,.45)');
      const gx = w * 0.82; box(gx - 4, 6, 8, 11, '#8a2a2a'); dot(gx, 4, 3.4, '#e0aa80'); poly('#3a3a42', gx - 5, 3, gx, -2, gx + 5, 3); box(gx + 6, -2, 1.4, 20, '#8a6238'); poly('#d8dde6', gx + 4.5, -2, gx + 6.7, -7, gx + 9, -2);
    },
    // A shrine with a red gateway before it.
    shrine: (w) => {
      const x = w * 0.5;
      box(x - 44, 18, 88, 28, '#d8c8a8'); poly('#2f4a3a', x - 62, 14, x - 46, 22, x + 46, 22, x + 62, 14, x + 34, 12, x, 1, x - 34, 12);
      box(x - 9, 26, 18, 20, '#3a2418'); dot(x, 33, 3, '#e8c050');
      for (const d of [-30, 27]) box(x + d, 22, 4, 24, '#a8302a');
      box(x - 40, 8, 80, 4, '#b8382c'); box(x - 34, 15, 68, 3, '#b8382c');
    },
    // The university's great tower, far taller than anything round it.
    artower: (w) => {
      const x = w * 0.24;
      poly('#6a6e7c', x - 17, 70, x - 11, 8, x + 11, 8, x + 17, 70);
      box(x - 14, 8, 28, 6, '#8a8e9c'); for (let d = -14; d < 12; d += 9) box(x + d, 2, 5, 7, '#8a8e9c');
      for (let y = 20; y < 62; y += 14) box(x - 2, y, 4, 7, '#ffe7a0');
    },
    clocktower: (w) => {
      const x = w * 0.74;
      box(x - 19, 22, 38, 48, '#9a8a74'); poly('#6a4a5a', x - 23, 23, x, 2, x + 23, 23);
      dot(x, 37, 11, '#f0e8d0'); box(x - 0.8, 29, 1.6, 9, '#222'); box(x, 36.5, 7, 1.6, '#222');
      box(x - 6, 54, 12, 16, '#3a2414');
    },
    townhouses: (w) => {
      for (let x = 0, i = 0; x < w; x += 62, i++) {
        const tall = 26 + (i % 3) * 5;
        box(x + 2, 46 - tall, 58, tall, ['#c8b48a', '#a8765a', '#b8ae9a'][i % 3]);
        poly(['#6a3a30', '#4a4a58', '#7a5a38'][i % 3], x, 47 - tall, x + 31, 34 - tall, x + 62, 47 - tall);
        [12, 40].forEach((d) => box(x + d, 52 - tall, 9, 10, '#ffe7a0')); box(x + 26, 32, 10, 14, '#3a2414');
      }
    },
    castle: (w) => {
      const x = w * 0.72;
      poly('#5c6478', x - 90, 46, x - 40, 24, x + 40, 20, x + 96, 46);
      [[-34, 18, 14], [-12, 4, 18], [14, 12, 12], [32, 22, 16]].forEach(([d, top, wide]) => { box(x + d, top, wide, 30, '#8a90a4'); poly('#54486a', x + d - 2, top, x + d + wide / 2, top - 12, x + d + wide + 2, top); box(x + d + wide / 2 - 1.5, top + 8, 3, 6, '#ffe7a0'); });
    },
    tents: (w) => {
      for (let x = 34, i = 0; x < w; x += 92, i++) {
        const c = ['#c8b48a', '#a89878', '#b8a070'][i % 3], tall = 34 + (i % 2) * 6;
        poly(c, x - 34, 46, x, 46 - tall, x + 34, 46); poly('rgba(0,0,0,.22)', x, 46 - tall, x + 34, 46, x + 12, 46); poly('#3a2a18', x - 8, 46, x, 24, x + 8, 46);
        box(x - 1, 46 - tall - 7, 2, 8, '#5a3d22'); poly(i % 2 ? '#8a3028' : '#3a5a2a', x + 1, 46 - tall - 7, x + 13, 46 - tall - 4, x + 1, 46 - tall - 1);
      }
    },
    pagodas: (w) => {
      for (let x = 46, i = 0; x < w + 40; x += 108, i++) {
        const wall = i % 2 ? '#e8dcc0' : '#d8c8a8', roof = ['#3a4a5a', '#5a2a2a', '#2f4a3a'][i % 3];
        box(x - 30, 22, 60, 24, wall);
        for (const d of [-30, -11, 7, 26]) box(x + d, 22, 4, 24, '#a8302a');
        box(x - 6, 30, 12, 16, '#3a2418'); for (const d of [-22, 14]) box(x + d, 30, 9, 9, '#ffe7a0');
        // Eaves that turn up at the tips, two storeys of them.
        poly(roof, x - 46, 17, x - 34, 24, x + 34, 24, x + 46, 17, x + 26, 15, x, 11, x - 26, 15);
        box(x - 17, 6, 34, 8, wall);
        poly(roof, x - 30, 1, x - 22, 8, x + 22, 8, x + 30, 1, x + 14, 0, x - 14, 0);
        box(x - 46, 15, 3, 3, '#e8c050'); box(x + 43, 15, 3, 3, '#e8c050');
      }
    },
    palisade: (w) => { for (let x = 0; x < w; x += 13) { box(x, 12 + (x % 3) * 2, 11, 32, x % 2 ? '#7a5a38' : '#6a4a2a'); poly(x % 2 ? '#7a5a38' : '#6a4a2a', x, 12 + (x % 3) * 2, x + 5.5, 3 + (x % 3) * 2, x + 11, 12 + (x % 3) * 2); } box(0, 24, w, 4, '#4a3420'); },
  };
  // The Agatean carpet as the game describes it: beige, with two blue dragons coiled into a perfect
  // circle and small lotus blossoms round the borders.
  function agatean(x, y, wide, tall) {
    const beige = '#dcc9a0', cream = '#efe2c0', blue = '#2c5592', deep = '#1f3d6e', light = '#6f95c6';
    for (let dy = 3; dy < tall - 2; dy += 5) { box(x - 9, y + dy, 9, 1.6, cream); box(x + wide, y + dy, 9, 1.6, cream); }
    const band = (inset, colour) => box(x + inset, y + inset, wide - inset * 2, tall - inset * 2, colour);
    band(0, deep); band(2.5, beige); band(17, blue); band(18.5, cream); band(20, light); band(21, beige);
    // A lotus, opening towards the middle of the carpet.
    const lotus = (cx, cy, turn) => {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(turn); ctx.translate(0, 3.5);
      // Five rounded petals fanning out from the base, the outer ones first.
      for (const [lean, long, colour] of [[-1.25, 7.5, light], [1.25, 7.5, light], [-0.65, 8.5, blue], [0.65, 8.5, blue], [0, 9.5, deep]]) {
        ctx.fillStyle = colour; ctx.beginPath();
        ctx.ellipse(Math.sin(lean) * long / 2, -Math.cos(lean) * long / 2, 2.1, long / 2, lean, 0, Math.PI * 2); ctx.fill();
      }
      box(-4.5, 0, 9, 1.2, blue);
      ctx.restore();
    };
    const across = Math.floor((wide - 14) / 19), down = Math.max(1, Math.floor((tall - 36) / 19));
    for (let i = 0; i < across; i++) { const lx = x + 7 + (i + 0.5) * ((wide - 14) / across); lotus(lx, y + 10, Math.PI); lotus(lx, y + tall - 10, 0); }
    for (let i = 0; i < down; i++) { const ly = y + 18 + (i + 0.5) * ((tall - 36) / down); lotus(x + 10, ly, Math.PI / 2); lotus(x + wide - 10, ly, -Math.PI / 2); }
    // Two dragons, each half the circle, one's head at the other's tail.
    const mx = x + wide / 2, my = y + tall / 2, r = Math.min(tall / 2 - 29, 38);
    for (const [turn, hide, belly] of [[0, blue, light], [Math.PI, deep, blue]]) {
      ctx.save(); ctx.translate(mx, my); ctx.rotate(turn);
      const at = (t, out = 0) => { const a = -t * 2.75, d = r + Math.sin(t * Math.PI * 4) * 1.8 + out; return [Math.cos(a) * d, Math.sin(a) * d]; };
      for (let i = 1; i < 10; i++) { const t = i / 11; poly(belly, ...at(t - 0.035, 3), ...at(t + 0.035, 9 - t * 4), ...at(t + 0.045, 3)); }
      for (let i = 40; i >= 0; i--) { const t = i / 40, [px, py] = at(t); dot(px, py, 4.6 - t * 3.6, hide); }
      for (let i = 2; i < 30; i += 3) { const [px, py] = at(i / 40); dot(px, py, 0.9, cream); }
      for (const t of [0.24, 0.6]) { const [px, py] = at(t, -5), [qx, qy] = at(t + 0.07, -10); poly(hide, ...at(t, -2), px, py, qx, qy, ...at(t + 0.07, -2)); dot(qx, qy, 1.6, hide); }
      poly(belly, ...at(1), ...at(1.09, 6), ...at(1.06, -1));
      // The head, looking up out of the weave.
      const [hx, hy] = at(0);
      poly(light, hx - 3, hy, hx - 11, hy - 4, hx - 4, hy + 4); poly(light, hx + 3, hy, hx + 11, hy - 4, hx + 4, hy + 4);
      dot(hx, hy + 1, 6.4, hide); poly(hide, hx - 4.5, hy + 4, hx + 4.5, hy + 4, hx + 2.5, hy + 11, hx - 2.5, hy + 11);
      for (const side of [-2.6, 2.6]) { dot(hx + side, hy + 0.5, 2.1, cream); dot(hx + side, hy + 0.8, 1, deep); dot(hx + side * 0.6, hy + 9, 0.7, cream); }
      ctx.restore();
    }
  }
  // Somebody waiting their turn, seen small.
  const waiting = (x, y, coat) => { box(x - 4, y - 13, 8, 10, coat); dot(x, y - 17, 3.6, '#e0aa80'); box(x - 4, y - 3, 3, 4, '#2a1c14'); box(x + 1, y - 3, 3, 4, '#2a1c14'); };
  // Things laid flat, under everything else.
  let oriental = false;
  const GROUND = {
    washing: (w) => {
      ctx.strokeStyle = '#3a2814'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, 14); ctx.quadraticCurveTo(w / 2, 40, w, 12); ctx.stroke();
      const colours = ['#e8e4d8', '#b8403a', '#4f78a8', '#e8c050', '#8a5a9a', '#5f8a5a'];
      for (let x = 30, i = 0; x < w - 20; x += 44, i++) {
        const t = x / w, y = 14 * (1 - t) * (1 - t) + 80 * t * (1 - t) + 12 * t * t, c = colours[i % colours.length];
        if (i % 3 === 0) poly(c, x - 9, y, x + 9, y, x + 13, y + 6, x + 8, y + 9, x + 6, y + 6, x + 6, y + 18, x - 6, y + 18, x - 6, y + 6, x - 8, y + 9, x - 13, y + 6);
        else if (i % 3 === 1) poly(c, x - 7, y, x + 7, y, x + 8, y + 20, x + 2, y + 20, x, y + 8, x - 2, y + 20, x - 8, y + 20);
        else box(x - 10, y, 20, 14, c);
        for (const d of [-6, 6]) box(x + d - 1, y - 2, 2, 4, '#8a6238');
      }
    },
    railing: (w, h) => {
      box(0, h - 26, w, 26, '#2f5f7a');
      for (let x = 8; x < w; x += 34) { box(x, h - 14, 16, 1.4, 'rgba(220,240,250,.45)'); box(x + 14, h - 6, 12, 1.2, 'rgba(220,240,250,.3)'); }
      box(0, h - 29, w, 4, '#6a5034');
      for (let x = 6; x < w; x += 22) { box(x, h - 42, 4, 15, '#7a5a38'); box(x, h - 42, 4, 2, '#a07a4a'); }
      box(0, h - 43, w, 3, '#8a6a44');
    },
    bollards: (w, h) => {
      ctx.strokeStyle = '#b89a68'; ctx.lineWidth = 2.4;
      for (let x = 30; x < w - 40; x += 84) { ctx.beginPath(); ctx.moveTo(x, h - 24); ctx.quadraticCurveTo(x + 42, h - 6, x + 84, h - 24); ctx.stroke(); }
      for (let x = 30; x < w; x += 84) { box(x - 6, h - 30, 12, 18, '#2c2a30'); box(x - 9, h - 34, 18, 6, '#45424a'); box(x - 6, h - 30, 3, 16, 'rgba(255,255,255,.14)'); }
      ctx.strokeStyle = '#8a8a92'; ctx.lineWidth = 2.6; for (const x of [w * 0.2, w * 0.74]) { ctx.beginPath(); ctx.arc(x, h - 46, 5, 0, Math.PI * 2); ctx.stroke(); }
    },
    bushes: (w, h) => { for (const x of [13, w - 13]) for (let y = h * 0.3; y < h - 8; y += 21) { dot(x, y, 11, '#3a6a2c'); dot(x - 4, y - 4, 6, '#4f8a3a'); dot(x + 5, y + 2, 5, '#5c9444'); } },
    bronzepots: (w, h) => { for (const fx of [0.1, 0.36, 0.64, 0.9]) { const x = w * fx, y = h - 44; poly('#a8742e', x - 11, y - 13, x + 11, y - 13, x + 7, y, x - 7, y); box(x - 13, y - 16, 26, 4, '#d09a48'); box(x - 7, y - 10, 3, 8, 'rgba(255,230,170,.45)'); dot(x, y - 24, 9, '#3f7a38'); dot(x - 6, y - 20, 6, '#5c9444'); dot(x + 6, y - 21, 6, '#4f8a3a'); } },
    braziers: (w, h) => { for (const x of [w * 0.18, w * 0.82]) { ctx.strokeStyle = '#6a3a20'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - 11, 58); ctx.lineTo(x, 8); ctx.lineTo(x + 11, 58); ctx.stroke(); dot(x, 54, 22, 'rgba(255,160,50,.2)'); poly('#6a3a20', x - 14, 56, x + 14, 56, x + 8, 70, x - 8, 70); poly('#e0641c', x - 10, 56, x - 5, 42, x - 1, 51, x + 3, 38, x + 10, 56); poly('#ffd45a', x - 5, 56, x, 46, x + 5, 56); } },
    // Tribesmen in the desert to one side, a sumptuous room to the other, and the old green curtain.
    fresco: (w) => {
      const x = w * 0.3, wide = w * 0.4;
      box(x - 4, 0, wide + 8, 50, '#c9a23a'); box(x, 3, wide / 2, 44, '#d8b070'); poly('#c08a48', x, 47, x + wide * 0.14, 27, x + wide * 0.3, 47); poly('#b07a3c', x + wide * 0.2, 47, x + wide * 0.38, 31, x + wide / 2, 47);
      dot(x + wide * 0.4, 12, 6, '#f4e08a'); waiting(x + wide * 0.1, 45, '#e8e0d0'); waiting(x + wide * 0.22, 45, '#3a4a7a');
      box(x + wide / 2, 3, wide / 2, 44, '#7a2a4a'); for (const d of [0.58, 0.74, 0.9]) { poly('#e8a84a', x + wide * d - 12, 3, x + wide * d + 12, 3, x + wide * d, 14); }
      for (const [d, c] of [[0.62, '#3a8a8a'], [0.78, '#c86a9a'], [0.92, '#8a5ab0']]) { dot(x + wide * d, 38, 8, c); dot(x + wide * d, 28, 3.6, '#e0aa80'); }
      poly('#3f6a44', w * 0.9, 0, w * 0.99, 0, w * 0.97, 62, w * 0.945, 54, w * 0.93, 66, w * 0.905, 52); for (const d of [0.92, 0.945, 0.97]) box(w * d, 2, 2, 50, 'rgba(0,0,0,.25)'); box(w * 0.89, 0, w * 0.11, 4, '#8a6238');
    },
    queue: (w, h) => { const coats = ['#7a4a8a', '#4f7488', '#8a6a4a', '#9a4a38', '#5f7a44', '#54609a']; for (let y = h * 0.34, i = 0; y < h - 14; y += 24, i++) waiting(w - 17 - (i % 2) * 5, y, coats[i % coats.length]); box(w - 34, h * 0.28, 1.6, h * 0.66, 'rgba(232,192,80,.55)'); },
    boarded: (w) => { for (const x of [w * 0.22, w * 0.72]) { box(x - 17, 6, 34, 46, '#3a2414'); box(x - 14, 9, 28, 43, '#5a3a22'); dot(x + 8, 32, 2, '#c9a23a'); poly('#a8844e', x - 21, 14, x - 17, 10, x + 21, 40, x + 17, 44); poly('#9a7844', x + 17, 10, x + 21, 14, x - 17, 44, x - 21, 40); for (const [dx, dy] of [[-18, 12], [18, 42], [18, 12], [-18, 42]]) dot(x + dx, dy, 1.3, '#2a2a30'); } },
    // Where trophies hung, the wall is less sooty than the rest of it.
    patches: (w) => { for (const [fx, wide, tall] of [[0.08, 22, 30], [0.36, 30, 18], [0.58, 18, 28], [0.9, 26, 22]]) { box(w * fx - wide / 2, 12, wide, tall, 'rgba(255,240,215,.2)'); box(w * fx - 1, 8, 2, 4, '#2a2a30'); } },
    tarpaulin: (w) => { box(0, 0, w, 34, '#6a5a3a'); for (let x = 0; x < w; x += 46) poly('#8a7648', x, 0, x + 23, 0, x + 34, 34, x + 11, 34); for (let x = 0; x < w; x += 46) { poly('#7a6840', x, 34, x + 23, 46, x + 46, 34); } box(0, 33, w, 2, 'rgba(0,0,0,.35)'); for (const x of [8, w - 12]) box(x, 34, 4, 26, '#5a3d22'); },
    ivy: (w, h) => { for (let y = 8; y < h; y += 9) { const x = w - 14 - Math.abs(Math.sin(y / 23)) * 26; box(x, y, w - x, 2, '#3a5a2a'); dot(x, y, 5 + (y % 3), '#3f7a38'); dot(x + 10, y + 4, 4, '#5c9444'); } },
    stains: (w, h) => [[0.24, 0.66, 13, 'rgba(120,20,20,.45)'], [0.28, 0.7, 6, 'rgba(120,20,20,.4)'], [0.76, 0.84, 11, 'rgba(150,150,50,.5)'], [0.71, 0.87, 5, 'rgba(150,150,50,.45)']].forEach(([fx, fy, r, c]) => dot(w * fx, h * fy, r, c)),
    mud: (w, h) => scatter(w, h, 62, (x, y, n) => { ctx.fillStyle = n % 3 ? 'rgba(92,64,34,.55)' : 'rgba(70,88,96,.6)'; ctx.beginPath(); ctx.ellipse(x, y, 16 + n % 9, 6 + n % 4, 0, 0, Math.PI * 2); ctx.fill(); }),
    lawns: (w, h) => {
      for (const [fx, fy] of [[0.06, 0.24], [0.62, 0.24], [0.06, 0.68], [0.62, 0.68]]) {
        const x = w * fx, y = h * fy, wide = w * 0.32, tall = h * 0.26;
        box(x - 3, y - 3, wide + 6, tall + 6, '#b8ae9a'); box(x, y, wide, tall, '#4f7a38');
        ctx.strokeStyle = '#66944a'; ctx.lineWidth = 1.2; ctx.beginPath();
        for (let dy = 8; dy < tall; dy += 13) for (let dx = 7 + (dy % 2) * 6; dx < wide - 5; dx += 15) { ctx.moveTo(x + dx - 2, y + dy - 3); ctx.lineTo(x + dx, y + dy + 1); ctx.lineTo(x + dx + 2, y + dy - 4); }
        ctx.stroke();
      }
    },
    rug: (w, h) => {
      if (oriental) return agatean(w * 0.3, h * 0.48, w * 0.4, h * 0.34);
      box(w * 0.3, h * 0.48, w * 0.4, h * 0.34, '#7a3a34'); box(w * 0.33, h * 0.51, w * 0.34, h * 0.28, '#96483c');
    },
    arch: (w) => { ctx.strokeStyle = '#b8ae9a'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(w / 2 - 52, 70); ctx.lineTo(w / 2 - 52, 46); ctx.arc(w / 2, 46, 52, Math.PI, 0); ctx.lineTo(w / 2 + 52, 70); ctx.stroke(); },
    gates: (w) => { [-1, 1].forEach((s) => { box(w / 2 + s * 62 - 7, 8, 14, 56, '#8d8d94'); dot(w / 2 + s * 62, 8, 8, '#a9a9b0'); for (let i = 0; i < 4; i++) box(w / 2 + s * (52 - i * 9) - 1.5, 20, 3, 44, '#2a2a30'); box(w / 2 + (s < 0 ? -55 : 24), 30, 31, 3, '#2a2a30'); }); },
    pillars: (w, h) => [0.2, 0.8].forEach((f) => { box(w * f - 9, 4, 18, h * 0.3, '#b8ae9a'); box(w * f - 13, 4, 26, 7, '#cfc6b2'); box(w * f - 13, 4 + h * 0.3 - 7, 26, 9, '#cfc6b2'); }),
  };

  // Warm light in from one side, and the corners falling into shadow.
  const WARM = ['tavern', 'eatery', 'smithy', 'kitchen', 'lounge', 'library', 'temple', 'greathall', 'cellar', 'cave'];
  function ambience(w, h, { setting, outside }) {
    if (typeof ctx.createRadialGradient !== 'function') return;
    const glow = ctx.createRadialGradient(w * (outside ? 0.2 : 0.5), outside ? 0 : h * 0.4, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    glow.addColorStop(0, WARM.includes(setting) ? 'rgba(255,180,80,.16)' : 'rgba(255,244,200,.13)');
    glow.addColorStop(0.55, 'rgba(0,0,0,0)'); glow.addColorStop(1, `rgba(8,6,24,${outside ? 0.3 : 0.45})`);
    box(0, 0, w, h, glow);
    // A shaft of light across the air, and the dust that shows in it.
    const warm = WARM.includes(setting);
    const shaft = ctx.createLinearGradient(w * 0.1, 0, w * 0.6, h * 0.55);
    shaft.addColorStop(0, warm ? 'rgba(255,190,110,0)' : 'rgba(190,225,255,0)');
    shaft.addColorStop(0.5, warm ? 'rgba(255,190,110,.11)' : 'rgba(190,225,255,.11)');
    shaft.addColorStop(1, warm ? 'rgba(255,190,110,0)' : 'rgba(190,225,255,0)');
    box(0, 0, w, h, shaft);
    scatter(w, h, 57, (x, y, n) => dot(x, y, 0.6 + (n % 3) * 0.4, warm ? 'rgba(255,214,150,.3)' : 'rgba(210,235,255,.28)'));
    // The far end of the place sinks into haze.
    const haze = ctx.createLinearGradient(0, 0, 0, h * 0.45);
    haze.addColorStop(0, outside ? 'rgba(150,180,215,.22)' : 'rgba(10,10,28,.28)'); haze.addColorStop(1, 'rgba(0,0,0,0)');
    box(0, 0, w, h * 0.45, haze);
  }

  function weatherOver(w, h, { dark, snow, rain, fog }, lamps) {
    if (dark) box(0, 0, w, h, `rgba(8,12,40,${dark})`);
    if (dark) lamps.forEach(([x, y]) => { dot(x, y - 48, 44, 'rgba(255,212,90,.14)'); dot(x, y - 48, 20, 'rgba(255,212,90,.28)'); box(x - 6, y - 54, 12, 11, '#ffd45a'); });
    if (fog) box(0, 0, w, h, 'rgba(200,205,210,.28)');
    if (rain) { ctx.strokeStyle = 'rgba(170,200,240,.45)'; ctx.lineWidth = 1; ctx.beginPath(); scatter(w, h, 34, (x, y) => { ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 12); }); ctx.stroke(); }
    if (snow) scatter(w, h, 31, (x, y, n) => dot(x, y, 1.2 + (n % 3) * 0.7, 'rgba(255,255,255,.8)'));
  }

  // Roads, paths and bridges run from the middle of the room towards each exit.
  function ways(w, h, ends, width, edge, fill) {
    const cx = w / 2, cy = h * 0.62;
    const run = ends.length ? ends : [[0, cy], [w, cy]];
    ctx.lineCap = 'butt';
    for (const [extra, colour] of [[8, edge], [0, fill]]) {
      // The round middle first, so that the roads are left as the current path for the stones.
      dot(cx, cy, (width + extra) / 2, colour);
      ctx.strokeStyle = colour; ctx.lineWidth = width + extra;
      ctx.beginPath();
      for (const [x, y] of run) { ctx.moveTo(cx, cy); ctx.lineTo(x, y); }
      ctx.stroke();
    }
    return run;
  }
  const oval = (x, y, rx, ry, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
  // The road is still the current path while the stones are chosen; drawing one replaces it.
  const cobbles = (w, h) => {
    const stones = [], t = ctx.getTransform();
    // The test is made in screen dots, so a scaled display has to be allowed for.
    scatter(w, h, 14, (x, y, n) => { if (ctx.isPointInStroke(x * t.a + t.e, y * t.d + t.f)) stones.push([x, y, n]); });
    for (const [x, y, n] of stones) {
      oval(x, y + 1, 6.4 + (n % 3) * 0.6, 4.6, 'rgba(0,0,0,.24)');
      oval(x, y, 6 + (n % 3) * 0.6, 4.2, ['rgba(255,240,215,.14)', 'rgba(0,0,0,.05)', 'rgba(255,240,215,.07)'][n % 3]);
    }
  };

  const grass = (w, h, base, blade) => {
    box(0, 0, w, h, base);
    scatter(w, h, 46, (x, y, n) => oval(x, y, 22, 13, n % 2 ? 'rgba(255,255,200,.05)' : 'rgba(0,20,0,.07)'));
    ctx.strokeStyle = blade; ctx.lineWidth = 1.2; ctx.beginPath();
    scatter(w, h, 19, (x, y, n) => { ctx.moveTo(x - 3, y - 3); ctx.lineTo(x, y + 2); ctx.lineTo(x + 2, y - 4 - (n % 3)); });
    ctx.stroke();
  };
  // The back wall, with a rail along its foot and shadow below it.
  const backWall = (w, colour) => {
    box(0, 0, w, 46, colour);
    for (let x = 0; x < w; x += 34) box(x, 0, 17, 40, 'rgba(255,240,210,.05)');
    box(0, 38, w, 8, 'rgba(0,0,0,.22)'); box(0, 38, w, 1.5, 'rgba(255,240,210,.22)');
    box(0, 46, w, 5, 'rgba(0,0,0,.38)'); box(0, 51, w, 6, 'rgba(0,0,0,.14)');
  };
  const floor = (w, h, wall, ground, line) => {
    box(0, 0, w, h, ground);
    for (let y = 46, row = 0; y < h; y += 17, row++) {
      for (let x = -((row * 37) % 90), n = 0; x < w; x += 90, n++) {
        box(x, y, 89, 16, ['rgba(255,225,180,.07)', 'rgba(0,0,0,.07)', 'rgba(0,0,0,0)'][(row + n * 2) % 3]);
        box(x + 89, y, 1.5, 17, line); box(x + 18, y + 5 + (n % 3) * 2, 30 + (n % 2) * 18, 1, 'rgba(0,0,0,.12)');
      }
      box(0, y + 16, w, 1.5, line);
    }
    backWall(w, wall);
  };
  const flags = (w, h, base, joint) => {
    box(0, 0, w, h, base);
    for (let y = 0, row = 0; y < h; y += 30, row++) {
      for (let x = (row % 2) * 24 - 48, n = 0; x < w; x += 48, n++) {
        box(x + 1, y + 1, 46, 28, ['rgba(255,250,235,.08)', 'rgba(0,0,0,.08)', 'rgba(0,0,0,0)', 'rgba(255,250,235,.03)'][(row * 3 + n * 5) % 4]);
        box(x + 1, y + 1, 46, 1, 'rgba(255,255,255,.1)'); box(x, y, 1.5, 30, joint);
      }
      box(0, y, w, 1.5, joint);
    }
  };
  const water = (w, y0, y1) => {
    const deep = ctx.createLinearGradient(0, y0, 0, y1);
    deep.addColorStop(0, '#2e5a78'); deep.addColorStop(1, '#4a82a0');
    box(0, y0, w, y1 - y0, deep);
    ctx.lineWidth = 1.6;
    scatter(w, y1 - y0, 27, (x, y, n) => { ctx.strokeStyle = n % 3 ? 'rgba(160,210,230,.4)' : 'rgba(230,248,255,.6)'; ctx.beginPath(); ctx.arc(x, y0 + y + 7, 10, Math.PI * 1.25, Math.PI * 1.75); ctx.stroke(); });
  };

  // A market is ringed with stalls: along the back, down both sides and across the front, each
  // under its own cloth with its own wares. [x, y of its foot] for the room's size.
  function stallsOf(w, h) {
    const back = [0.13, 0.31, 0.69, 0.87].map((f) => [w * f, 66]);
    const sides = w < 420 ? [] : [0.43, 0.73].flatMap((f) => [[34, h * f], [w - 34, h * f]]);
    const front = h < 280 ? [] : [[w * 0.24, h - 6], [w * 0.76, h - 6]];
    return [...back, ...sides, ...front];
  }
  const CLOTHS = ['#b8403a', '#3f6f9f', '#4f8a48', '#c99a2c', '#85486e'];
  const WARES = [
    // Fruit heaped up.
    (x, y) => { for (const [row, n] of [[0, 5], [1, 4], [2, 2]]) for (let i = 0; i < n; i++) dot(x - (n - 1) * 4 + i * 8, y - 18 - row * 5, 4, ['#d86a2a', '#c8403a', '#d8c040'][(row + i) % 3]); },
    // Bread.
    (x, y) => { for (const [dx, dy] of [[-14, 0], [0, 0], [14, 0], [-7, -6], [7, -6]]) { oval(x + dx, y - 19 + dy, 7, 4, '#c88a44'); box(x + dx - 3, y - 21 + dy, 2, 3, '#e8c080'); box(x + dx + 1, y - 21 + dy, 2, 3, '#e8c080'); } },
    // Pots and jugs.
    (x, y) => { for (const [dx, r] of [[-15, 6], [-2, 8], [13, 5]]) { dot(x + dx, y - 16 - r, r, '#a8603a'); box(x + dx - r * 0.4, y - 17 - r * 2.3, r * 0.8, r * 0.6, '#8a4a2a'); dot(x + dx - r * 0.35, y - 18 - r, r * 0.25, '#d89a70'); } },
    // Bolts of cloth.
    (x, y) => { ['#6a5acd', '#2e8b8b', '#c86a8a', '#d8b048'].forEach((c, i) => { box(x - 19 + i * 10, y - 30 + (i % 2) * 3, 8, 15 - (i % 2) * 3, c); oval(x - 15 + i * 10, y - 30 + (i % 2) * 3, 4, 2, '#f0e8d0'); }); },
    // Cabbages and greens.
    (x, y) => { for (const [dx, dy] of [[-13, 0], [0, 0], [13, 0], [-6, -7], [7, -7]]) { dot(x + dx, y - 19 + dy, 6, '#5c8c3c'); dot(x + dx - 1, y - 20 + dy, 3.4, '#9cc46c'); } },
    // Wheels of cheese.
    (x, y) => { for (const [dx, dy] of [[-11, 0], [10, 0], [0, -8]]) { box(x + dx - 9, y - 22 + dy, 18, 8, '#d8a830'); oval(x + dx, y - 22 + dy, 9, 3, '#f0cc60'); } },
  ];
  function marketStall(x, y, n) {
    const cloth = CLOTHS[n % CLOTHS.length];
    box(x - 24, y - 40, 3, 40, '#5a3d22'); box(x + 21, y - 40, 3, 40, '#5a3d22');
    box(x - 20, y - 38, 40, 20, 'rgba(30,18,8,.35)');
    box(x - 24, y - 15, 48, 15, '#7a5230');
    for (let i = -16; i < 20; i += 9) box(x + i, y - 13, 1.5, 13, '#5a3d22');
    box(x - 26, y - 17, 52, 4, '#a07a46');
    WARES[(n * 5 + 1) % WARES.length](x, y);
    // A peaked awning, striped, with a scalloped edge.
    for (let i = 0; i < 6; i++) {
      const a = x - 27 + i * 9, c = i % 2 ? '#eee4c8' : cloth;
      poly(c, x - 18 + i * 6, y - 52, x - 12 + i * 6, y - 52, a + 9, y - 40, a, y - 40);
      box(a, y - 40, 9, 3, c); dot(a + 4.5, y - 37, 4.5, c);
    }
    box(x - 19, y - 53, 38, 2, '#5a3d22');
  }
  function marketPlace(w, h) {
    box(0, 0, w, h, '#6e604c');
    scatter(w, h, 15, (x, y, n) => {
      oval(x, y + 1, 7.4, 5.4, 'rgba(0,0,0,.25)');
      oval(x, y, 7, 5, ['#93846a', '#8a7b63', '#9c8d72', '#857660'][((n % 4) + 4) % 4]);
    });
    // Straw and fallen leaves, trodden about.
    scatter(w, h, 47, (x, y, n) => { if (n % 3 === 0) { box(x, y, 8, 1.4, '#c8b060'); box(x + 3, y + 3, 6, 1.2, '#b89c50'); } else if (n % 7 === 0) oval(x, y, 4, 2.4, '#5c8c3c'); });
    const screen = ctx;
    stallsOf(w, h).forEach(([x, y], n) => {
      if (typeof Art !== 'object') return marketStall(x, y, n);
      screen.save(); screen.translate(x, y);
      Art.sprite(screen, (g) => { ctx = g; marketStall(0, 0, n); }, { x: -40, y: -66, w: 80, h: 76, light: [-20, -36, 24, 8] });
      ctx = screen; screen.restore();
    });
  }

  const SETTINGS = {
    street: (w, h, e) => { grass(w, h, '#57504a', '#655d55'); ways(w, h, e, 120, '#9a9086', '#6e655c'); cobbles(w, h); },
    alley: (w, h, e) => { box(0, 0, w, h, '#2e2926'); scatter(w, h, 28, (x, y, n) => box(x - 12, y - 6, 22, 11, n % 3 ? '#4a3a32' : '#54423a')); ways(w, h, e, 74, '#1c1917', '#5a524a'); cobbles(w, h); },
    bridge: (w, h, e) => {
      water(w, 0, h);
      const run = ways(w, h, e, 104, '#4a4038', '#a89a84');
      cobbles(w, h);
      // Posts along both parapets.
      const cx = w / 2, cy = h * 0.62;
      for (const [x, y] of run) {
        const length = Math.hypot(x - cx, y - cy) || 1, nx = -(y - cy) / length, ny = (x - cx) / length;
        for (let t = 72; t < length; t += 34) for (const side of [-58, 58]) box(cx + (x - cx) * t / length + nx * side - 4, cy + (y - cy) * t / length + ny * side - 4, 8, 8, '#d0c4ac');
      }
    },
    path: (w, h, e) => { grass(w, h, '#4d6b3c', '#5c7d48'); ways(w, h, e, 58, '#7a6440', '#a88a5a'); scatter(w, h, 21, (x, y) => { if (ctx.isPointInStroke(x, y)) box(x, y, 4, 3, '#8a7048'); }); },
    open: (w, h, e) => { grass(w, h, '#4d6b3c', '#5c7d48'); ways(w, h, e, 40, '#6a6a40', '#8a8458'); },
    park: (w, h, e) => {
      grass(w, h, '#4f7a38', '#66944a');
      // Mown stripes, a clipped hedge at the back that the paths cut through, and daisies.
      for (let x = 0; x < w; x += 96) box(x, 0, 48, h, 'rgba(230,255,190,.05)');
      for (let x = 8; x < w; x += 17) { dot(x, 16, 12, '#2f5428'); dot(x + 3, 13, 7, '#3e6c32'); }
      scatter(w, h, 61, (x, y, n) => { if (n % 3) return; for (const [dx, dy] of [[0, 0], [7, 3], [3, -6]]) { dot(x + dx, y + dy, 2.2, '#f4f4e8'); dot(x + dx, y + dy, 0.9, '#ffd45a'); } });
      ways(w, h, e, 48, '#b0a078', '#cbbb90');
      scatter(w, h, 13, (x, y, n) => { const t = ctx.getTransform(); if (n % 4 === 0 && ctx.isPointInStroke(x * t.a + t.e, y * t.d + t.f)) dot(x, y, 1.6, n % 8 ? 'rgba(110,90,50,.45)' : 'rgba(255,250,230,.5)'); });
    },
    forest: (w, h, e) => {
      grass(w, h, '#2f4a28', '#3f5c34'); ways(w, h, e, 44, '#4a3c24', '#6a5836');
      for (let x = 20; x < w; x += 46) tree(x, 52 + (x % 3) * 6, 0.9);
    },
    field: (w, h, e) => { grass(w, h, '#8a7c3a', '#a89848'); for (let y = 20; y < h; y += 22) box(0, y, w, 7, '#76682e'); ways(w, h, e, 44, '#5a4a2a', '#9a8458'); },
    desert: (w, h, e) => { grass(w, h, '#c9a85c', '#dcbe74'); ways(w, h, e, 40, '#b8964e', '#d8bc78'); },
    mountain: (w, h, e) => {
      box(0, 0, w, h, '#7a7268');
      [[0.12, 120], [0.34, 80], [0.66, 104], [0.9, 130]].forEach(([fx, tall]) => { poly('#5c5650', w * fx - 90, tall + 30, w * fx, 14, w * fx + 90, tall + 30); poly('#eef2f4', w * fx - 24, 45, w * fx, 14, w * fx + 24, 45); });
      ways(w, h, e, 46, '#4a443e', '#968a78'); scatter(w, h, 38, (x, y) => dot(x, y, 2, '#8c847a'));
    },
    water: (w, h) => water(w, 0, h),
    docks: (w, h, e) => {
      water(w, 0, h);
      box(0, h * 0.28, w, h * 0.72, '#8a6a44');
      for (let x = 0; x < w; x += 22) box(x, h * 0.28, 2, h * 0.72, '#5a4228');
      for (let x = 18; x < w; x += 90) box(x, h * 0.28 - 12, 10, 20, '#4a3420');
    },
    square: (w, h) => flags(w, h, '#8f877a', '#6f675c'),
    market: marketPlace,
    graveyard: (w, h, e) => {
      grass(w, h, '#3c4c34', '#4a5c40'); ways(w, h, e, 40, '#4a4238', '#6a6054');
      for (let x = 30; x < w; x += 58) { box(x - 9, 40, 18, 28, '#9a9aa0'); dot(x, 40, 9, '#9a9aa0'); box(x - 1, 42, 2, 14, '#555'); box(x - 6, 46, 12, 2, '#555'); }
    },
    cave: (w, h) => {
      box(0, 0, w, h, '#2a2622'); scatter(w, h, 36, (x, y, n) => dot(x, y, 5 + (n % 4) * 2, '#35302a'));
      for (let x = 10; x < w; x += 44) poly('#161310', x, 0, x + 34, 0, x + 17, 24 + (x % 5) * 6);
      box(0, h - 16, w, 16, '#24382c');
    },
    house: (w, h) => { floor(w, h, '#8a7a62', '#6b5238', '#553f2a'); box(w * 0.28, h * 0.45, w * 0.44, h * 0.38, '#7a3a34'); box(w * 0.3, h * 0.47, w * 0.4, h * 0.34, '#8e4a40'); PROP.window(w * 0.2, 44); PROP.window(w * 0.8, 44); },
    bedroom: (w, h) => {
      floor(w, h, '#6a6a86', '#6b5238', '#553f2a'); PROP.window(w * 0.5, 44);
    },
    hall: (w, h) => {
      flags(w, h, '#7a7268', '#5f584f'); box(0, 0, w, 46, '#5a4a3a'); box(w / 2 - 44, 46, 88, h - 46, '#7a2a2a'); box(w / 2 - 38, 46, 76, h - 46, '#8e3430');
      [30, w - 30].forEach((x) => { box(x - 10, 20, 20, h * 0.62, '#b8ae9a'); box(x - 15, 20, 30, 8, '#cfc6b2'); box(x - 15, 20 + h * 0.62 - 8, 30, 10, '#cfc6b2'); });
    },
    tavern: (w, h) => {
      floor(w, h, '#4a3020', '#6e4e2e', '#57391f');
      shelf(12, 2, w * 0.34, ['#4f7a4a', '#a8682a', '#7a2a2a', '#c9c0a0']); box(6, 50, w * 0.38, 20, '#8a5a30'); box(6, 50, w * 0.38, 4, '#b07a44');
      PROP.fire(w - 44, 52); PROP.lamp(w * 0.62, 52);
    },
    eatery: (w, h) => {
      floor(w, h, '#8a5a44', '#8a7050', '#705a3e'); PROP.window(w * 0.2, 44); PROP.window(w * 0.8, 44); PROP.fire(w * 0.5, 50);
    },
    shop: (w, h) => {
      floor(w, h, '#5c6a5a', '#7a6248', '#624d37');
      const goods = ['#c05040', '#d8b23a', '#4a78b0', '#6a9a50', '#b8a882'];
      shelf(10, 0, w * 0.3, goods); shelf(w * 0.7 - 10, 0, w * 0.3, goods);
      box(w * 0.36, 34, w * 0.28, 26, '#8a5a30'); box(w * 0.36, 34, w * 0.28, 5, '#b07a44'); box(w * 0.56, 22, 16, 12, '#c9a23a');
    },
    post: (w, h) => {
      floor(w, h, '#7a5a3a', '#8a7a62', '#6f614d');
      for (let x = 12; x < w - 30; x += 24) for (let y = 4; y < 40; y += 13) { box(x, y, 20, 10, '#4a3220'); box(x + 3, y + 3, 14, 6, '#e8e0c8'); }
      box(w * 0.25, 46, w * 0.5, 22, '#8a5a30'); box(w * 0.25, 46, w * 0.5, 4, '#b07a44');
    },
    bank: (w, h) => {
      flags(w, h, '#8a8a86', '#6c6c68'); box(0, 0, w, 46, '#3a4a3a'); box(w * 0.2, 46, w * 0.6, 24, '#6a4a2a');
      for (let x = w * 0.2; x < w * 0.8; x += 12) box(x, 6, 3, 40, '#c9a23a');
    },
    temple: (w, h) => {
      flags(w, h, '#8c8478', '#6e675d'); box(0, 0, w, 46, '#4a3a5a');
      [w * 0.22, w * 0.78].forEach((x) => { box(x - 12, 6, 24, 34, '#ffd45a'); dot(x, 8, 12, '#ffd45a'); box(x - 1, 4, 2, 36, '#6a4a8a'); box(x - 12, 22, 24, 2, '#6a4a8a'); });
      box(w / 2 - 40, 34, 80, 30, '#d8d0c0'); box(w / 2 - 44, 30, 88, 7, '#efe8da'); flames(w / 2 - 30, 30); flames(w / 2 + 30, 30);
    },
    library: (w, h) => {
      floor(w, h, '#3a2a1a', '#5a4630', '#473522');
      const books = ['#7a2a2a', '#2a4a7a', '#3a6a3a', '#8a6a2a', '#5a2a5a'];
      for (let x = 8; x < w - 70; x += 76) shelf(x, 0, 68, books);
    },
    kitchen: (w, h) => {
      flags(w, h, '#9a8a74', '#7c6e5a'); box(0, 0, w, 46, '#8a8a80');
      box(20, 22, 66, 44, '#2c2c30'); box(28, 36, 22, 20, '#111'); flames(39, 54); dot(68, 22, 12, '#555');
      for (let x = w * 0.45; x < w * 0.8; x += 26) { box(x, 6, 2, 12, '#333'); dot(x + 1, 24, 8, '#b87333'); }
      box(w - 74, 46, 64, 22, '#8a5a30');
    },
    office: (w, h) => {
      floor(w, h, '#5a5248', '#6b5238', '#553f2a'); PROP.window(w * 0.5, 44);
      shelf(w - 74, 0, 62, ['#d8d0b8', '#b8a882']);
    },
    smithy: (w, h, ends, found) => {
      const text = found?.text || '';
      if (/\bfloor is covered[^.]*\bsand\b/i.test(text)) {
        box(0, 0, w, h, '#b49862');
        for (let y = 48, row = 0; y < h; y += 11, row++) for (let x = (row * 37) % 23, i = 0; x < w; x += 23, i++) box(x + ((row * 7 + i * 11) % 9), y + ((i * 5 + row) % 6), 2.4, 2, (row + i) % 2 ? '#977c4c' : '#d3b880');
      } else flags(w, h, '#4a4440', '#36312e');
      box(0, 0, w, 46, '#3a2a22');
      if (/\bsoot\b/i.test(text)) {
        for (let x = 12, i = 0; x < w; x += 31, i++) dot(x, 8 + (i * 17) % 32, 12 + (i * 7) % 10, 'rgba(10,8,8,.4)');
        for (const x of [0, w - 9]) { box(x, 46, 9, h, 'rgba(20,16,14,.65)'); for (let y = 66, i = 0; y < h; y += 34, i++) dot(x + 4, y, 9 + (i % 3) * 3, 'rgba(20,16,14,.35)'); }
      }
      if (/\bblue flame\b/i.test(text)) {
        poly('#4c4c55', 14, 14, 30, 0, 74, 0, 90, 14); box(16, 14, 72, 54, '#5a5a64');
        for (let y = 18; y < 66; y += 11) for (let x = 18 + (y % 2) * 8; x < 84; x += 18) box(x, y, 15, 8, '#66666f');
        box(27, 24, 50, 40, '#120d0c'); dot(52, 50, 44, 'rgba(60,150,255,.22)');
        for (const [x, s] of [[41, 0.8], [53, 1.15], [65, 0.7]]) { poly('#2a5cd8', x - 9 * s, 62, x - 4 * s, 62 - 18 * s, x, 62 - 9 * s, x + 4 * s, 62 - 26 * s, x + 9 * s, 62); poly('#8fe0ff', x - 4 * s, 62, x, 62 - 13 * s, x + 4 * s, 62); }
        box(14, 64, 76, 7, '#3c3c44');
      } else { PROP.fire(48, 62); dot(48, 56, 34, 'rgba(255,120,30,.18)'); }
      for (let x = w * 0.45; x < w * 0.75; x += 22) { box(x, 6, 3, 30, '#a8acb4'); box(x - 4, 30, 11, 4, '#8a6a3a'); }
    },
    // Stone walls down both sides, with the side-room doors and torch brackets the text speaks of.
    corridor: (w, h, ends, found) => {
      flags(w, h, '#77716a', '#5a554e');
      box(0, 0, w, 46, '#4a453e'); box(0, 46, w, 5, 'rgba(0,0,0,.38)');
      const wide = 50, plank = (x, y, tall) => {
        box(x - 3, y - 3, 40, tall + 3, '#a89e8a'); box(x, y, 34, tall, '#7a5230');
        for (let d = 8; d < 34; d += 9) box(x + d, y, 1.2, tall, '#4a3220');
        box(x, y + 7, 34, 3, '#3a3a40'); box(x, y + tall - 10, 34, 3, '#3a3a40'); dot(x + 27, y + tall / 2, 2.5, '#e8c860');
      };
      for (const side of [0, 1]) {
        const x = side ? w - wide : 0;
        // Where a passage leads off, the wall stands open.
        const open = ends.some(([ex, ey]) => Math.abs(ex - (side ? w : 0)) < 2 && Math.abs(ey - h / 2) < 2);
        box(x, 46, wide, h - 46, '#59534b');
        for (let y = 46, row = 0; y < h; y += 16, row++) { box(x, y, wide, 1, 'rgba(0,0,0,.3)'); box(x + (row % 2 ? 17 : 33), y, 1, 16, 'rgba(0,0,0,.3)'); }
        box(side ? x : x + wide - 3, 46, 3, h - 46, 'rgba(0,0,0,.45)');
        if (open) box(x, h / 2 - 34, wide, 68, '#4a453e');
        if (found.doors) for (const f of open ? [0.17, 0.74] : [0.17, 0.45, 0.74]) plank(x + 8, h * f, Math.min(48, h * 0.16));
        if (found.brackets) for (const f of [0.38, 0.67]) {
          const bx = side ? x + 4 : x + wide - 4, by = h * f;
          dot(bx, by - 8, 26, 'rgba(255,170,60,.2)'); box(bx - 2, by - 4, 4, 14, '#2a2a30'); box(bx - 6, by - 5, 12, 4, '#2a2a30'); flames(bx, by - 5);
        }
      }
      if (found.doors) [w * 0.24, w * 0.76].forEach((x) => plank(x - 17, 8, 38));
    },
    // A spiral stair seen from above, darker the further round it goes down.
    stairwell: (w, h) => {
      box(0, 0, w, h, '#3a352f');
      const x = w / 2, y = h * 0.52, r = Math.min(w * 0.46, h * 0.56), steps = 18;
      dot(x, y, r + 9, '#7a7268'); dot(x, y, r, '#2a251f');
      for (let i = 0; i < steps; i++) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / steps, shade = 158 - i * 6;
        ctx.fillStyle = `rgb(${shade},${shade - 10},${shade - 26})`;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a, a + Math.PI * 2 / steps); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke();
      }
      dot(x, y, r * 0.2, '#8a8278'); dot(x - 3, y - 3, r * 0.13, '#aaa296');
    },
    // A covered walk: an arcade of pillars along one side, with the lawn beyond.
    cloister: (w, h) => {
      flags(w, h, '#948a7a', '#736a5c');
      box(0, 0, w, 62, '#4f7a38');
      ctx.strokeStyle = '#66944a'; ctx.lineWidth = 1.2; ctx.beginPath();
      scatter(w, 62, 17, (x, y, n) => { ctx.moveTo(x - 3, y - 3); ctx.lineTo(x, y + 2); ctx.lineTo(x + 2, y - 4 - (n % 3)); }); ctx.stroke();
      const gap = w / 6;
      box(0, 0, w, 9, '#b8ae9a');
      for (let i = 0; i <= 6; i++) {
        const x = i * gap;
        if (i < 6) { ctx.strokeStyle = '#b8ae9a'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(x + gap / 2, 38, gap / 2 - 4, Math.PI, 0); ctx.stroke(); }
        box(x - 7, 8, 14, 58, '#c4baa4'); box(x - 10, 28, 20, 7, '#dcd3bd'); box(x - 10, 62, 20, 9, '#dcd3bd');
      }
      box(0, 70, w, 6, 'rgba(0,0,0,.25)');
    },
    cellar: (w, h) => { flags(w, h, '#4c4842', '#37342f'); box(0, 0, w, 46, '#35302b'); [34, 62, 90].forEach((x) => barrel(x, 62)); PROP.crate(w - 36, 62); PROP.crate(w - 64, 62); },
    greathall: (w, h) => {
      flags(w, h, '#86796a', '#675c50'); box(0, 0, w, 46, '#4c3c34');
      [w * 0.14, w * 0.86].forEach((x) => { box(x - 26, h * 0.3, 52, h * 0.56, '#6a4228'); box(x - 22, h * 0.3 + 3, 44, h * 0.56 - 6, '#8a5a38'); for (let y = h * 0.34; y < h * 0.82; y += 24) { dot(x - 8, y, 4, '#e8e0d0'); dot(x + 9, y + 8, 4, '#c9a23a'); } });
      [w * 0.3, w * 0.5, w * 0.7].forEach((x) => { box(x - 9, 2, 18, 58, '#b8ae9a'); box(x - 13, 2, 26, 7, '#cfc6b2'); box(x - 13, 55, 26, 8, '#cfc6b2'); });
    },
    lounge: (w, h) => { floor(w, h, '#6a4a4a', '#6b5238', '#553f2a'); GROUND.rug(w, h); PROP.fire(w * 0.5, 50); PROP.window(w * 0.18, 44); },
    classroom: (w, h) => {
      floor(w, h, '#6a6a5a', '#7a6248', '#624d37'); box(w * 0.3, 6, w * 0.4, 34, '#5a3d22'); box(w * 0.31, 9, w * 0.38, 28, '#1f3a2c'); box(w * 0.34, 17, w * 0.18, 2, '#dde'); box(w * 0.34, 25, w * 0.26, 2, '#dde');
    },
    tent: (w, h) => { box(0, 0, w, h, '#8a7048'); for (let x = 0; x < w; x += 44) poly(x / 44 % 2 ? '#c8b48a' : '#b8a27a', x, 0, x + 44, 0, x + 34, 58, x + 10, 58); box(w * 0.5 - 3, 0, 6, 62, '#5a3d22'); GROUND.rug(w, h); },
    ship: (w, h) => {
      water(w, 0, h); poly('#8a6a44', w * 0.5, 0, w * 0.92, h * 0.22, w * 0.92, h, w * 0.08, h, w * 0.08, h * 0.22);
      ctx.save(); ctx.clip(); for (let x = 0; x < w; x += 22) box(x, 0, 2, h, '#5a4228'); ctx.restore();
      dot(w * 0.5, h * 0.3, 11, '#4a3420'); box(w * 0.32, h * 0.3 - 3, w * 0.36, 5, '#4a3420');
    },
    rooftop: (w, h) => {
      box(0, 0, w, h, '#5a4a46'); scatter(w, h, 22, (x, y) => box(x - 9, y - 4, 17, 8, '#6e5852'));
      for (let x = 0; x < w; x += 40) { box(x + 6, 0, 26, 22, '#9a9288'); box(x + 6, h - 22, 26, 22, '#9a9288'); }
    },
    beach: (w, h, e) => { grass(w, h, '#d8bc7c', '#e8d098'); water(w, 0, h * 0.24); box(0, h * 0.24, w, 7, '#eef4f4'); ways(w, h, e, 36, '#c4a466', '#dcc088'); [[w * 0.1, h * 0.5], [w * 0.9, h * 0.82]].forEach(([x, y]) => { dot(x, y, 6, '#e8a090'); dot(x + 14, y + 8, 4, '#f4e8d8'); }); },
  };

  // ---- walls and doors ----
  // Outdoors, a building you can walk into shows its wall along that side of the picture.
  // A diagonal exit gets a shorter piece in the corner.
  function facadeRect(exit, w, h) {
    const tall = 48, side = 46, long = Math.min(150, w * 0.34);
    return {
      north: { x: 0, y: 0, w, h: tall }, south: { x: 0, y: h - tall, w, h: tall },
      west: { x: 0, y: 0, w: side, h }, east: { x: w - side, y: 0, w: side, h },
      northwest: { x: 0, y: 0, w: long, h: tall }, northeast: { x: w - long, y: 0, w: long, h: tall },
      southwest: { x: 0, y: h - tall, w: long, h: tall }, southeast: { x: w - long, y: h - tall, w: long, h: tall },
    }[exit];
  }

  function facade(door, w, h) {
    const r = facadeRect(door.exit, w, h);
    if (!r) return null;
    const upright = r.h > r.w;
    box(r.x, r.y, r.w, r.h, door.colour || '#8a5a48');
    // Brickwork.
    for (let y = 0, row = 0; y < r.h; y += 12, row++) {
      box(r.x, r.y + y, r.w, 1, 'rgba(0,0,0,.28)');
      for (let x = (row % 2) * 13; x < r.w; x += 26) box(r.x + x, r.y + y, 1, Math.min(12, r.h - y), 'rgba(0,0,0,.28)');
    }
    const window_ = (x, y) => { box(x - 9, y - 9, 18, 18, '#3a2414'); box(x - 7, y - 7, 14, 14, '#ffe7a0'); box(x - 1, y - 7, 2, 14, '#3a2414'); };
    if (upright) for (const f of [0.66, 0.84]) window_(r.x + r.w / 2, h * f);
    else for (let x = r.x + 24; x < r.x + r.w - 12; x += 64) if (Math.abs(x - w / 2) > 48) window_(x, r.y + r.h / 2 - 6);
    // A porter's lodge is thatched.
    if (/porters.? lodge/i.test(door.name)) {
      const deep = 13, thatch = upright ? [r.x ? r.x + r.w - deep : 0, r.y, deep, r.h] : [r.x, r.y ? r.y + r.h - deep : 0, r.w, deep];
      box(...thatch, '#b8964e');
      for (let d = 3; d < (upright ? r.h : r.w); d += 7) box(upright ? thatch[0] : r.x + d, upright ? r.y + d : thatch[1], upright ? deep : 1.5, upright ? 1.5 : deep, '#8a6e34');
    }
    // The inner edge, where the wall meets the street.
    if (upright) box(r.x ? r.x : r.w - 4, r.y, 4, r.h, '#4a2e24'); else box(r.x, r.y ? r.y : r.h - 4, r.w, 4, '#4a2e24');

    ctx.save();
    ctx.font = 'bold 11px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
    let name = door.name;
    const corner = !upright && r.w < w;
    const room = upright ? h * 0.3 : corner ? r.w - 70 : w * 0.36;
    while (name.length > 4 && ctx.measureText(name).width > room) name = name.slice(0, -2) + '…';
    const size = ctx.measureText(name).width;
    // Along a side wall the name reads upwards.
    ctx.translate(upright ? r.x + r.w / 2 : r.x + (!corner ? w * 0.22 : r.x ? (r.w - 70) / 2 : (r.w + 70) / 2), upright ? h * 0.22 : r.y + r.h - 11);
    if (upright) ctx.rotate(-Math.PI / 2);
    box(-size / 2 - 4, -8, size + 8, 15, '#f0e2bc');
    ctx.fillStyle = '#3a2408'; ctx.fillText(name, 0, 4);
    ctx.restore();
    return r;
  }

  // A doorway, box in picture units. open, closed, unknown (there is a door, state not
  // seen) or none (just the way in).
  function doorway({ x, y, w, h }, state) {
    box(x - 4, y - 4, w + 8, h + 4, '#cfc6b2');
    box(x, y, w, h, '#1c130c');
    if (state === 'none') return;
    if (state === 'open') {
      // The leaf stands swung back against the frame.
      poly('#8a5a30', x, y, x + w * 0.28, y + 6, x + w * 0.28, y + h - 6, x, y + h);
      dot(x + w * 0.22, y + h / 2, 2, '#e8c860');
      return;
    }
    box(x + 1, y + 1, w - 2, h - 1, '#8a5a30');
    for (let i = 1; i < 4; i++) box(x + i * w / 4, y + 1, 1, h - 1, '#5a3d22');
    box(x + 1, y + h * 0.2, w - 2, 3, '#444'); box(x + 1, y + h * 0.75, w - 2, 3, '#444');
    dot(x + w * 0.8, y + h / 2, 2.5, '#e8c860');
    if (state === 'unknown') { ctx.font = 'bold 13px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe7a0'; ctx.fillText('?', x + w * 0.4, y + h / 2 + 5); }
  }

  Object.assign(PROP, {
    cottage: (x, y) => { box(x - 30, y - 32, 60, 34, '#d8cbaa'); poly('#b8964e', x - 37, y - 30, x - 20, y - 60, x + 20, y - 60, x + 37, y - 30); for (let d = -30; d <= 30; d += 7) box(x + d, y - 34, 2, 7, '#8a6e34'); box(x - 7, y - 18, 14, 20, '#6a4228'); for (const d of [-22, 12]) { box(x + d, y - 24, 11, 11, '#4a3220'); box(x + d + 1.5, y - 22.5, 8, 8, '#ffe7a0'); } box(x + 16, y - 66, 9, 14, '#8a4a3a'); },
    hedge: (x, y) => { for (const [d, r] of [[-22, 11], [-8, 14], [8, 12], [22, 13]]) { dot(x + d, y - r + 3, r, '#2f5a2a'); dot(x + d - 3, y - r, r * 0.6, '#47803a'); } box(x - 30, y - 6, 60, 8, '#2a5226'); },
    garden: (x, y) => { box(x - 30, y - 24, 60, 28, '#5a4028'); for (let row = 0; row < 3; row++) { box(x - 28, y - 18 + row * 9, 56, 2, '#3a2814'); for (let i = 0; i < 6; i++) dot(x - 23 + i * 9, y - 20 + row * 9, 3.4, row === 1 ? '#d87a2a' : '#5c9444'); } },
    rubbish: (x, y) => { poly('#5a5040', x - 22, y + 2, x - 10, y - 18, x + 4, y - 12, x + 12, y - 22, x + 22, y + 2); [[-12, -6, '#8a8a90'], [-2, -10, '#a8682a'], [9, -8, '#4f7a4a'], [14, -2, '#c9c0a0'], [-6, 0, '#7a2a2a']].forEach(([dx, dy, c]) => box(x + dx, y + dy, 7, 5, c)); dot(x + 2, y - 2, 3, '#e8e0c8'); },
    torch: (x, y) => { box(x - 2, y - 36, 4, 38, '#5a3d22'); box(x - 5, y - 40, 10, 6, '#4a3a2a'); dot(x, y - 46, 12, 'rgba(255,170,60,.3)'); flames(x, y - 40); },
    mannequin: (x, y) => { box(x - 17, y - 56, 34, 58, '#5a3d22'); box(x - 14, y - 53, 28, 52, '#9fc6e0'); dot(x, y - 44, 5, '#c9a86a'); poly('#7a2a6a', x - 5, y - 38, x + 5, y - 38, x + 11, y - 6, x - 11, y - 6); box(x - 1, y - 6, 2, 6, '#4a3220'); },
    broomsign: (x, y) => { box(x - 16, y - 34, 32, 36, '#8a7a62'); box(x - 8, y - 24, 16, 26, '#3a2414'); box(x - 20, y - 44, 34, 3, '#8a6238'); poly('#d8b060', x + 12, y - 48, x + 24, y - 52, x + 24, y - 34, x + 12, y - 38); },
    bloodfountain: (x, y) => { dot(x, y, 22, '#8d8d94'); dot(x, y, 16, '#8a1c1c'); box(x - 3, y - 22, 6, 22, '#9d9da4'); dot(x, y - 24, 6, '#c02a2a'); for (const d of [-9, 9]) { dot(x + d, y - 14, 2.4, '#c02a2a'); dot(x + d * 1.3, y - 6, 1.8, '#c02a2a'); } },
    chest: (x, y) => { box(x - 18, y - 16, 36, 18, '#8a5a30'); poly('#a06a38', x - 18, y - 16, x - 13, y - 27, x + 13, y - 27, x + 18, y - 16); for (const d of [-13, 10]) box(x + d, y - 27, 3.5, 29, '#d8b23a'); box(x - 18, y - 17, 36, 3, '#d8b23a'); box(x - 3, y - 15, 6, 8, '#f2d878'); dot(x + 7, y - 31, 1.6, '#fff6c0'); },
    bust: (x, y) => { box(x - 9, y - 22, 18, 24, '#b8ae9a'); box(x - 12, y - 25, 24, 5, '#cfc6b2'); poly('#e8e4da', x - 11, y - 25, x - 6, y - 36, x + 6, y - 36, x + 11, y - 25); dot(x, y - 42, 7, '#f0ece2'); box(x - 6, y - 50, 12, 4, '#d8d2c6'); },
    bed: (x, y) => { box(x - 32, y - 96, 64, 96, '#5a3d22'); box(x - 27, y - 91, 54, 86, '#8a4a5a'); box(x - 23, y - 87, 46, 20, '#eee6d4'); },
    wardrobe: (x, y) => { box(x - 19, y - 60, 38, 60, '#5a3d22'); box(x - 1, y - 56, 2, 52, '#3a2814'); },
    // A spiral of mahogany on a pivot, hung with glass flutes of ink, about half of them empty.
    inkrack: (x, y) => {
      const wood = '#8a3a22', shine = '#b35a36', dark = '#4e1f12';
      const INKS = ['#c8ccd6', '#e8c93a', '#b51f2a', null, '#6b2f7a', null, '#17151c', '#2f8a4a', null, '#2f5fb8', null, '#e07aa0', '#f0ead8', null, '#d8a62c', null, '#c25a1e', null];
      poly(dark, x - 16, y, x + 16, y, x + 11, y - 4, x - 11, y - 4); box(x - 9, y - 7, 18, 3, wood); box(x - 9, y - 7, 18, 1, shine);
      const step = (i) => { const a = i * 0.83 + 0.4; return { i, x: x + Math.sin(a) * (15 - i * 0.2), y: y - 11 - i * 2.55 + Math.cos(a) * 3, near: Math.cos(a) }; };
      const all = INKS.map((_, i) => step(i));
      const flute = (f) => {
        const ink = INKS[f.i], top = f.y - 12;
        box(f.x - 2.2, top, 4.4, 12, 'rgba(214,234,244,.55)');
        if (ink) box(f.x - 1.5, top + 4, 3, 7.3, ink);
        box(f.x - 0.9, top + 1, 0.8, 9, 'rgba(255,255,255,.7)');
        box(f.x - 2.5, top - 2.4, 5, 2.6, '#2b2220');
      };
      // The spiral shelf, one short length under each flute.
      const rail = (f) => { const n = f.i + 1 < all.length ? all[f.i + 1] : f; poly(f.near > 0 ? wood : dark, f.x - 2, f.y, n.x + 2, n.y, n.x + 2, n.y + 2.6, f.x - 2, f.y + 2.6); box(f.x - 2.8, f.y, 5.6, 2, f.near > 0 ? shine : wood); };
      const by = (a, b) => a.near - b.near;
      all.filter((f) => f.near <= 0).sort(by).forEach((f) => { rail(f); flute(f); });
      box(x - 2, y - 62, 4, 55, dark); box(x - 1, y - 62, 1.4, 55, shine);
      all.filter((f) => f.near > 0).sort(by).forEach((f) => { rail(f); flute(f); });
      dot(x, y - 63, 3.4, wood); dot(x - 1, y - 64, 1.2, shine);
    },
    // A high-backed Agatean chair: red lacquer, a silk seat and a curved crest.
    diningchair: (x, y) => {
      const lacquer = '#8c2b1e', shine = '#c0533a', gold = '#e0b84a', silk = '#e8c96a';
      for (const d of [-13, 10]) box(x + d, y - 16, 3, 16, lacquer);
      box(x - 11, y - 46, 3, 28, lacquer); box(x + 8, y - 46, 3, 28, lacquer);
      poly(lacquer, x - 16, y - 47, x - 12, y - 52, x, y - 54, x + 12, y - 52, x + 16, y - 47, x + 11, y - 46, x - 11, y - 46);
      poly(shine, x - 4, y - 45, x + 4, y - 45, x + 3, y - 22, x - 3, y - 22); dot(x, y - 36, 2.6, gold); dot(x, y - 50, 2, gold);
      poly(silk, x - 14, y - 19, x + 14, y - 19, x + 12, y - 25, x - 12, y - 25); box(x - 14, y - 19, 28, 4, lacquer); box(x - 14, y - 19, 28, 1, gold);
      box(x - 11, y - 8, 22, 2, lacquer);
    },
    // A dainty writing table on spindly legs, darkly polished, with what lies on it.
    escritoire: (x, y) => {
      const dark = '#3a1d14', gloss = '#6a3626', brass = '#e0b84a';
      for (const [d, lean] of [[-31, -3], [28, 3]]) poly(dark, x + d, y - 19, x + d + 3, y - 19, x + d + lean + 2, y, x + d + lean + 0.5, y);
      for (const d of [-22, 20]) box(x + d, y - 18, 1.8, 13, '#2a140e');
      box(x - 33, y - 28, 66, 10, dark); box(x - 31, y - 26, 30, 6.5, gloss); box(x + 1, y - 26, 30, 6.5, gloss);
      for (const d of [-16, 16]) dot(x + d, y - 22.7, 1.7, brass);
      box(x - 36, y - 32, 72, 4.5, gloss); box(x - 36, y - 32, 72, 1.2, '#a8664a'); box(x + 8, y - 30, 7, 0.7, '#8a5a48');
      // Two sheets of paper, the lacquer writing box, the celadon jar, the brush, the vial and the ring.
      poly('#e8e0cc', x - 30, y - 32, x - 18, y - 36, x - 13, y - 32.5); poly('#f4eedc', x - 24, y - 32, x - 11, y - 35.5, x - 6, y - 32);
      box(x - 3, y - 39, 15, 7, '#141116'); box(x - 3, y - 39, 15, 1.4, '#5a5460'); dot(x + 4.5, y - 35.5, 1.1, brass);
      poly('#8fbfa4', x + 16, y - 32, x + 14.5, y - 39, x + 17, y - 42, x + 22, y - 42, x + 24.5, y - 39, x + 23, y - 32); box(x + 16.5, y - 44, 6, 2.2, '#6f9f86'); box(x + 16.5, y - 39, 1.4, 5, '#cfeadb');
      box(x + 27, y - 41, 3, 9, 'rgba(210,235,245,.6)'); box(x + 27.6, y - 37, 1.8, 4.6, '#2f6a4a'); box(x + 26.8, y - 43, 3.4, 2.2, '#2b2220');
      poly('#2a5a8a', x - 2, y - 32.6, x + 13, y - 35, x + 13.4, y - 33.6, x - 1.6, y - 31.4); poly('#1c1512', x + 13, y - 35, x + 17, y - 34.6, x + 13.4, y - 33.6);
      dot(x - 33, y - 33.6, 2, '#f08ab8'); dot(x - 33, y - 33.6, 0.8, '#ffe0ee');
    },
    blossom: (x, y) => { box(x - 4, y - 22, 8, 22, '#5a3a2a'); poly('#5a3a2a', x - 2, y - 18, x - 18, y - 32, x - 15, y - 34, x + 1, y - 23); for (const [dx, dy, r] of [[-17, -37, 12], [0, -46, 15], [16, -36, 12], [0, -30, 11]]) dot(x + dx, y + dy, r, '#eda6c0'); for (const [dx, dy] of [[-20, -40], [-9, -48], [4, -52], [12, -42], [18, -34], [-4, -34], [7, -28], [-14, -30], [22, -6], [-19, -3]]) dot(x + dx, y + dy, 2.2, '#ffe0ec'); },
    // A hole just big enough for a small child to climb down.
    hole: (x, y) => { ctx.fillStyle = '#8a7a62'; ctx.beginPath(); ctx.ellipse(x, y - 6, 19, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#0d0a07'; ctx.beginPath(); ctx.ellipse(x, y - 5, 14, 6, 0, 0, Math.PI * 2); ctx.fill(); box(x - 19, y - 3, 6, 4, '#6a5a44'); box(x + 13, y - 11, 6, 4, '#a89878'); },
    chess: (x, y) => { for (const d of [-25, 19]) { box(x + d, y - 12, 7, 12, '#5a3d22'); box(x + d - 1, y - 14, 9, 3, '#8a6238'); } box(x - 2, y - 16, 4, 16, '#4a3220'); box(x - 15, y - 21, 30, 6, '#8a5a30'); for (let i = 0; i < 6; i++) box(x - 12 + i * 4, y - 24, 4, 3, i % 2 ? '#2a2420' : '#e8e0cc'); box(x - 8, y - 30, 2.4, 6, '#e8e0cc'); box(x + 5, y - 29, 2.4, 5, '#2a2420'); box(x + 17, y - 22, 4, 7, '#c8b890'); },
    desk: (x, y) => { box(x - 35, y - 34, 70, 34, '#6a4228'); box(x - 35, y - 34, 70, 5, '#8a5a38'); box(x - 23, y - 25, 18, 14, '#eee6d4'); box(x + 11, y - 42, 6, 16, '#222'); },
    anvil: (x, y) => { box(x - 30, y - 32, 42, 12, '#777b82'); poly('#777b82', x + 12, y - 32, x + 30, y - 28, x + 12, y - 20); box(x - 18, y - 20, 18, 20, '#55585e'); },
    pew: (x, y) => box(x - 34, y - 10, 68, 10, '#6a4a2a'),
    pupil: (x, y) => { box(x - 17, y - 16, 34, 16, '#8a5a30'); box(x - 8, y - 13, 14, 8, '#e8e0c8'); },
    chimney: (x, y) => { box(x - 11, y - 26, 22, 30, '#8a4a3a'); box(x - 14, y - 32, 28, 8, '#aaa'); dot(x + 4, y - 42, 8, 'rgba(220,220,220,.35)'); dot(x + 12, y - 54, 11, 'rgba(220,220,220,.25)'); },
    cactus: (x, y) => { box(x - 5, y - 46, 10, 46, '#4f7a38'); box(x - 17, y - 32, 34, 8, '#4f7a38'); },
    coins: (x, y) => { for (let i = 0; i < 5; i++) { dot(x + i * 4 - 8, y - (i % 2) * 7, 6, '#d8b23a'); dot(x + i * 4 - 8, y - (i % 2) * 7, 3, '#f2d878'); } },
    books: (x, y) => shelf(x - 31, y - 46, 62, ['#7a2a2a', '#2a4a7a', '#3a6a3a', '#8a6a2a', '#5a2a5a']),
  });
  // A room whose description says what it is made of is built from that, not from the usual setting.
  const MARBLE = /\bfloor is (?:lined|tiled|paved|laid|covered) (?:with|in) (?:(\w+) )?marble\b/i;
  const STONE = { red: '#7c2b2a', white: '#b9b6ae', black: '#2a282c', green: '#2f5a44', grey: '#6d6e74', pink: '#a86d70' };
  const WOODS = { mahogany: '#6a2418', sandalwood: '#b0804a', oak: '#86663a', walnut: '#543620', ebony: '#27201d', pine: '#b59a62' };
  function chamber(w, h, description) {
    box(0, 0, w, h, STONE[(MARBLE.exec(description)[1] || '').toLowerCase()] || STONE.grey);
    // Marble: big slabs, each a little different, with a wandering vein across it.
    ctx.lineWidth = 0.9;
    for (let y = 60, row = 0; y < h; y += 44, row++) {
      for (let x = -(row % 2) * 30, n = 0; x < w; x += 60, n++) {
        const k = (row * 7 + n * 5) % 11;
        box(x, y, 59, 43, ['rgba(255,235,225,.07)', 'rgba(0,0,0,.08)', 'rgba(0,0,0,0)', 'rgba(255,235,225,.03)'][k % 4]);
        box(x, y, 59, 1, 'rgba(255,255,255,.12)'); box(x + 59, y, 1, 44, 'rgba(0,0,0,.35)'); box(x, y + 43, 60, 1, 'rgba(0,0,0,.35)');
        ctx.strokeStyle = 'rgba(255,238,230,.17)'; ctx.beginPath(); ctx.moveTo(x + 4 + k * 3, y + 2);
        ctx.bezierCurveTo(x + 30 - k, y + 12 + k, x + 12 + k * 2, y + 26, x + 36 + k, y + 41); ctx.stroke();
      }
    }
    const wood = (name, part) => new RegExp(`\\b${part}\\b[^.]*?\\b(${Object.keys(WOODS).join('|')})\\b`, 'i').exec(description)?.[1].toLowerCase() || name;
    // The far wall: upright boards with their grain, a rail above and a skirting below.
    const north = WOODS[wood('oak', 'north wall')];
    box(0, 0, w, 60, north);
    for (let x = 0, n = 0; x < w; x += 26, n++) {
      box(x, 0, 25, 60, ['rgba(255,215,180,.08)', 'rgba(0,0,0,.09)', 'rgba(0,0,0,0)'][n % 3]); box(x + 25, 0, 1.2, 60, 'rgba(0,0,0,.45)');
      box(x + 7 + (n % 3) * 4, 6 + (n % 4) * 5, 1, 26, 'rgba(0,0,0,.18)'); box(x + 17 - (n % 2) * 5, 26, 1, 22, 'rgba(255,200,160,.12)');
    }
    box(0, 54, w, 6, 'rgba(0,0,0,.4)'); box(0, 54, w, 1.4, 'rgba(255,220,180,.35)');
    // The other sides: carved panelling.
    const side = WOODS[wood('oak', '(?:other surfaces|walls)')];
    const panel = (x, y, wide, tall) => {
      box(x, y, wide, tall, side); box(x + 2, y + 2, wide - 4, tall - 4, 'rgba(0,0,0,.28)'); box(x + 4, y + 4, wide - 8, tall - 8, side);
      const cx = x + wide / 2, cy = y + tall / 2, r = Math.max(0, Math.min(wide, tall) / 2 - 4.5);
      dot(cx, cy, r, 'rgba(0,0,0,.25)'); dot(cx, cy, r * 0.5, 'rgba(255,235,200,.45)');
    };
    for (let y = 60; y < h; y += 34) { panel(0, y, 18, 34); panel(w - 18, y, 18, 34); }
    for (let x = 18; x < w - 18; x += 34) panel(x, h - 18, Math.min(34, w - 18 - x), 18);
  }
  // A fountain the description hangs on the far wall goes there, not on the floor.
  const HUNG_FOUNTAIN = /\bnorth wall\b[^.]*\bfountain of blood\b/i;
  // Where the description puts things: on the far wall, or against one side.
  const SIDED = { workbench: 'workbench', desk: 'desk', escritoire: 'escritoire', bloodfountain: 'fountain of blood', diningchair: 'dining chair' };
  function sided(prop, description, w, h, top) {
    if (!SIDED[prop]) return [];
    const at = (where) => new RegExp(`\\b${where} wall\\b[^.]*\\b${SIDED[prop]}\\b|\\b${SIDED[prop]}\\b[^.]*\\bagainst the ${where} wall\\b`, 'i').test(description);
    if (at('north')) return (prop === 'diningchair' ? [0.68, 0.6, 0.8] : [0.5, 0.56, 0.44]).map((f) => [w * f, top]);
    if (at('west')) return [[58, h * 0.45], [58, h * 0.6], [58, h * 0.34]];
    if (at('east')) return [[w - 58, h * 0.45], [w - 58, h * 0.6], [w - 58, h * 0.34]];
    return [];
  }

  // Width, height above and below the spot it stands on.
  const SIZE = { table: [56, 27, 11], barrel: [28, 38, 4], crate: [28, 24, 4], tree: [62, 48, 8], flowers: [46, 18, 4], lamp: [34, 60, 4], bed: [68, 98, 2], wardrobe: [42, 62, 2],
    desk: [72, 44, 2], escritoire: [76, 46, 2], anvil: [64, 34, 2], pew: [70, 12, 2], pupil: [36, 18, 2], chimney: [34, 68, 6], cactus: [36, 48, 2], coins: [36, 16, 8], books: [64, 48, 2],
    bench: [48, 18, 8], fountain: [48, 32, 24], sofa: [60, 30, 4], cart: [56, 24, 6], stairs: [52, 36, 8], horse: [78, 74, 4],
    cottage: [76, 68, 4], hedge: [64, 30, 4], garden: [62, 26, 6], rubbish: [46, 24, 6], torch: [22, 58, 4], mannequin: [36, 56, 4], broomsign: [46, 54, 4],
    shopcounter: [78, 58, 18], bankcounter: [78, 56, 18],
    crystalcounter: [86, 36, 12], workbench: [74, 36, 8], stool: [30, 22, 4], blossom: [62, 62, 4], hole: [40, 16, 4], chess: [54, 32, 2], inkrack: [46, 68, 18], diningchair: [36, 56, 4], bloodfountain: [48, 32, 24], chest: [40, 34, 4], bust: [28, 52, 4], statue: [30, 48, 4], stall: [56, 48, 4] };

  // Counters you do business at are named, so they are not taken for tables.
  const PLATES = { shopcounter: 'shop counter', bankcounter: 'bank counter', inkrack: 'ink rack', diningchair: 'dining chair' };
  // Where a counter stands if there is room: a shop's along the far wall, a bank's to one side.
  const COUNTERS = { shopcounter: [[0.3, 0], [0.7, 0]], bankcounter: [[0.9, 0.55], [0.1, 0.55]],
    // By the way in, and a stool tucked into a corner.
    crystalcounter: [[0.74, 0.8], [0.26, 0.8]], stool: [[0.93, 0.93], [0.07, 0.93]] };

  // The furniture each setting likes to have, and where.
  const FURNITURE = {
    park: (w, h) => [['tree', 34, 92], ['tree', w - 34, 92], ['tree', 34, h - 46], ['tree', w - 34, h - 46], ['flowers', w * 0.26, h * 0.84], ['flowers', w * 0.74, h * 0.84]],
    forest: (w, h) => [['tree', 34, h * 0.5], ['tree', w - 34, h * 0.55], ['tree', 40, h - 12], ['tree', w - 40, h - 12]],
    desert: (w, h) => [['cactus', w * 0.14, h * 0.45], ['cactus', w * 0.86, h * 0.45]],
    docks: (w, h) => [['crate', 36, h - 34], ['barrel', w - 36, h - 34]],
    square: (w, h, found) => (found.market ? [['stall', w * 0.12, h * 0.46], ['stall', w * 0.88, h * 0.46], ['stall', w * 0.16, h * 0.9], ['stall', w * 0.84, h * 0.9]] : []),
    market: (w, h) => [['cart', w * 0.1, h - 24]],
    graveyard: (w, h) => [['tree', 34, h - 30]],
    house: (w, h) => [['table', w * 0.12, h * 0.55]],
    bedroom: (w, h) => [['bed', 46, h * 0.4 + 96], ['wardrobe', w - 33, h * 0.42 + 60]],
    tavern: (w, h) => [['table', w * 0.14, h * 0.6], ['table', w * 0.86, h * 0.6], ['barrel', 26, h - 14], ['barrel', 54, h - 14]],
    eatery: (w, h) => [[0.13, 0.42], [0.87, 0.42], [0.13, 0.8], [0.87, 0.8]].map(([fx, fy]) => ['table', w * fx, h * fy]),
    shop: (w, h) => [['crate', 30, h - 16], ['crate', 60, h - 16]],
    bank: (w, h) => [['coins', 34, h - 20], ['coins', w - 34, h - 20]],
    temple: (w, h) => [0.45, 0.57, 0.69, 0.81].flatMap((fy) => [['pew', 48, h * fy], ['pew', w - 48, h * fy]]),
    library: (w, h) => [['books', 40, h * 0.42 + 46], ['books', w - 40, h * 0.42 + 46], ['table', w * 0.16, h - 26], ['lamp', w * 0.84, h - 14]],
    kitchen: (w, h) => [['barrel', w - 26, h - 16], ['table', w * 0.14, h * 0.7]],
    office: (w, h) => [['desk', 50, h * 0.42 + 34], ['crate', w - 34, h - 18]],
    smithy: (w, h) => [['anvil', w - 40, h * 0.45 + 32], ['barrel', 28, h - 16]],
    cellar: (w, h) => [['stairs', w - 46, h - 14]],
    lounge: (w, h) => [['sofa', w * 0.14, h * 0.52], ['sofa', w * 0.86, h * 0.52], ['table', w * 0.14, h - 30], ['table', w * 0.86, h - 30]],
    classroom: (w, h) => [0.5, 0.64, 0.78, 0.92].flatMap((fy) => [0.08, 0.24, 0.76, 0.92].map((fx) => ['pupil', w * fx, h * fy])),
    tent: (w, h) => [['crate', 34, h - 20], ['lamp', w - 34, h - 16]],
    ship: (w, h) => [['barrel', w * 0.16, h - 18], ['crate', w * 0.84, h - 18]],
    rooftop: (w, h) => [['chimney', 34, h * 0.4], ['chimney', w - 34, h * 0.64]],
  };

  const WALLS = ['house', 'bedroom', 'hall', 'greathall', 'lounge', 'classroom', 'tent', 'tavern', 'eatery', 'shop', 'post', 'bank', 'temple', 'library', 'kitchen', 'office', 'smithy', 'cellar', 'market', 'graveyard', 'forest', 'cave', 'corridor', 'stairwell', 'cloister'];
  // How far down the back wall comes. Nobody stands in front of it.
  function wall(found) {
    const props = shown(found);
    if (props.includes('gates') || props.includes('arch')) return 74;
    if (props.some((p) => SKYLINE[p])) return 46;
    if (WALLS.includes(found.setting)) return 72;
    return props.includes('river') ? 28 : found.setting === 'rooftop' ? 24 : 4;
  }

  // ---- placement ----
  // Everything claims a rectangle, and nothing is put where another one already is.
  const rect = (x, y, w, h) => ({ x, y, w, h });
  const hits = (a, taken) => taken.some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);

  // Props of this room that will really be painted.
  // What a setting already paints for itself.
  const BUILT_IN = { market: ['stall'], corridor: ['torch', 'rug', 'pillars'], stairwell: ['stairs'], cloister: ['pillars', 'arch', 'window', 'lawns'] };
  const shown = ({ props, setting, outside }) => props.filter((p) => !(p === 'boat' && setting === 'ship')
    && !BUILT_IN[setting]?.includes(p)
    && !(p === 'rug' && ['hall', 'lounge', 'tent', 'house'].includes(setting)) && !(p === 'pillars' && ['hall', 'greathall'].includes(setting))
    && !(p === 'mud' && !outside) && !(HUNG[p] && outside) && !(SKYLINE[p] && !outside) && !(p === 'window' && props.includes('bars') && !outside) && !(p === 'river' && (!outside || ['bridge', 'water', 'docks', 'ship', 'beach'].includes(setting))));

  // Room taken by large things that cannot be moved aside.
  function fixtures(found, w, h) {
    const at = {
      artower: [rect(w * 0.24 - 18, 0, 36, 72)], clocktower: [rect(w * 0.74 - 24, 0, 48, 72)],
      gates: [rect(w / 2 - 72, 0, 144, 66)], arch: [rect(w / 2 - 60, 0, 120, 72)],
      pillars: [rect(w * 0.2 - 13, 4, 26, h * 0.3), rect(w * 0.8 - 13, 4, 26, h * 0.3)],
    };
    const built = {
      hall: [rect(15, 20, 30, h * 0.62 + 2), rect(w - 45, 20, 30, h * 0.62 + 2)],
      corridor: [rect(0, 46, 50, h - 46), rect(w - 50, 46, 50, h - 46)],
      greathall: [rect(w * 0.14 - 26, h * 0.3, 52, h * 0.56), rect(w * 0.86 - 26, h * 0.3, 52, h * 0.56)],
      ship: [rect(w * 0.32, h * 0.3 - 11, w * 0.36, 22)],
    };
    return [...shown(found).flatMap((p) => at[p] || []), ...(built[found.setting] || [])];
  }

  // Where people would rather not stand, though they will in a crush: in front of a stall.
  const soft = (found, w, h) => (found.setting === 'market' ? stallsOf(w, h).map(([x, y]) => rect(x - 28, y - 50, 56, 50)) : null);

  // Places for n figures with their name labels between top and bottom, clear of everything taken.
  // Figures shrink to fit; "over" counts the ones there is still no space for.
  // stalls: given them, people stand about anywhere there is room, not in ranks from the middle.
  function arrange(n, w, top, bottom, taken, stalls = null) {
    if (!n) return { spots: [], over: 0 };
    let free = [], scale = 1;
    for (scale of [1, 0.85, 0.7, 0.55, 0.45]) {
      const wide = scale < 0.7 ? 62 : 76, tall = Math.ceil(52 * scale) + 16;
      const cols = Math.max(1, Math.floor((w - 8) / wide)), step = (w - 8) / cols;
      free = [];
      for (let y = top, row = 0; y + tall <= bottom; y += tall, row++) {
        const line = [];
        for (let c = 0; c < cols; c++) {
          const x = 4 + step * (c + 0.5), box = rect(x - wide / 2 + 2, y, wide - 4, tall);
          if (!hits(box, taken)) line.push({ x, y: y + tall - 16, row, scale, wide: wide - 4, box });
        }
        // Fill each row from the middle outwards.
        free.push(...line.sort((a, b) => Math.abs(a.x - w / 2) - Math.abs(b.x - w / 2)));
      }
      if (free.length >= n) break;
    }
    // The same muddle every time the picture is redrawn.
    const muddle = ({ x, y }) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };
    if (stalls) free.sort((a, b) => hits(a.box, stalls) - hits(b.box, stalls) || muddle(a) - muddle(b));
    const fits = free.length >= n ? n : Math.max(0, free.length - 1);
    const spots = free.slice(0, fits).sort((a, b) => a.row - b.row || a.x - b.x);
    return { spots, over: n - fits, more: n > fits ? free[fits] : null };
  }

  // Like arrange, but whoever already has a place keeps it. held maps a name to
  // the place it had; newcomers also steer clear of "avoid" (the furniture) if they can.
  // Kept places are added to taken.
  function settle(keys, w, top, bottom, taken, held, avoid = [], stalls = null) {
    const spots = keys.map((key) => {
      const old = held.get(key);
      if (!old || hits(old.box, taken)) return null;
      taken.push(old.box);
      return old;
    });
    const waiting = keys.map((_, i) => i).filter((i) => !spots[i]);
    let plan = arrange(waiting.length, w, top, bottom, [...taken, ...avoid], stalls);
    if (plan.over) plan = arrange(waiting.length, w, top, bottom, taken, stalls);
    plan.spots.forEach((spot, i) => { spots[waiting[i]] = spot; });
    return { spots, over: plan.over, more: plan.more };
  }

  // Loose furniture goes where it likes if that is free, else the nearest free place,
  // else it is left out. Things named in the description go round the edges.
  const SPOTS = [[0.07, 0.42], [0.93, 0.42], [0.07, 0.7], [0.93, 0.7], [0.3, 0.94], [0.7, 0.94]];
  function furnish(found, w, h, taken, held = new Map()) {
    const spare = [];
    for (let y = 40; y <= h - 8; y += 20) for (let x = 24; x <= w - 24; x += 20) spare.push([x, y]);
    const edge = [...spare].sort((a, b) => Math.min(a[0], w - a[0], h - a[1]) - Math.min(b[0], w - b[0], h - b[1]));
    const usual = [...SPOTS.map(([fx, fy]) => [Math.max(36, Math.min(w - 36, w * fx)), h * fy]), ...edge];
    const used = [...taken, ...(soft(found, w, h) || [])], out = [], count = {};
    const put = (prop, places) => {
      const [wide, up, down] = SIZE[prop] || [70, 58, 6];
      count[prop] = (count[prop] || 0) + 1;
      const key = prop + count[prop], old = held.get(key);
      for (const [x, y] of old ? [old, ...places] : places) {
        const box = rect(x - wide / 2, y - up, wide, up + down);
        if (box.x < 0 || box.y < 0 || box.x + box.w > w || box.y + box.h > h || hits(box, used)) continue;
        used.push(box); out.push({ prop, key, x, y, box });
        return;
      }
    };
    // Several of a thing go round the sides: busts along the walls, others in the corners.
    const loose = shown(found).filter((p) => PROP[p] && !GROUND[p] && !HUNG[p] && p !== 'river' && !(p === 'bloodfountain' && found.onWall));
    for (const prop of loose) {
      const n = found.many?.[prop] || 1;
      if (n === 1) continue;
      const [inset, high, low] = prop === 'bust' ? [64, h * 0.48, h * 0.82] : [30, h * 0.3 + 10, h - 8];
      for (const [x, y] of [[inset, high], [w - inset, high], [inset, low], [w - inset, low]].slice(0, n)) {
        const near = spare.map((p) => [p, Math.hypot(p[0] - x, p[1] - y)]).filter((p) => p[1] < 80).sort((a, b) => a[1] - b[1]);
        put(prop, [[x, y], ...near.map((p) => p[0])]);
      }
    }
    for (const [prop, x, y] of (found.built ? [] : FURNITURE[found.setting]?.(w, h, found)) || []) {
      // Stay close to its own place, or be left out.
      const near = spare.map((p) => [p, Math.hypot(p[0] - x, p[1] - y)]).filter((p) => p[1] < 90).sort((a, b) => a[1] - b[1]);
      put(prop, [[x, y], ...near.map((p) => p[0])]);
    }
    const own = (prop) => (COUNTERS[prop] || []).map(([fx, fy]) => [Math.max(40, Math.min(w - 40, w * fx)), fy ? h * fy : wall(found) + 46]);
    // The ink rack stands near the writing desk.
    const byDesk = (prop) => { const d = prop === 'inkrack' && out.find((o) => o.prop === 'desk' || o.prop === 'escritoire'); return d ? [[d.x - 62, d.y], [d.x + 62, d.y], [d.x, d.y - 66]] : []; };
    for (const prop of loose) if (!found.many?.[prop]) put(prop, [...sided(prop, found.text || '', w, h, wall(found) + 46), ...own(prop), ...byDesk(prop), ...usual]);
    return out;
  }

  // ends: where the exits are on the edges. weather: the game's weather sentence.
  // taken: where people, exits and buildings are, which furniture must keep clear of.
  function draw(context, room, description, w, h, ends, weather, taken = [], held = new Map()) {
    ctx = context;
    const found = pick(room, description);
    oriental = /\bagatean (?:carpet|rug)\b/i.test(description);
    ctx.save();
    found.text = description;
    found.built = !found.outside && MARBLE.test(description);
    found.onWall = found.built && HUNG_FOUNTAIN.test(description);
    if (found.built) chamber(w, h, description); else SETTINGS[found.setting](w, h, ends, found);
    if (found.onWall) PROP.bloodfountain(w * 0.5, 46);
    for (const prop of shown(found)) {
      if (prop === 'river') water(w, 0, 26);
      else if (GROUND[prop]) GROUND[prop](w, h);
      else if (HUNG[prop]) HUNG[prop](w, found);
      else if (SKYLINE[prop]) SKYLINE[prop](w);
    }
    const lamps = [];
    const placed = furnish(found, w, h, [...taken, ...fixtures(found, w, h)], held);
    for (const { prop, x, y } of placed) {
      if (typeof Art === 'object') {
        const screen = ctx;
        screen.save(); screen.translate(x, y);
        Art.sprite(screen, (g) => { ctx = g; PROP[prop](0, 0); }, { x: -62, y: -112, w: 124, h: 130, light: [-30, -60, 30, 8] });
        ctx = screen; screen.restore();
      } else PROP[prop](x, y);
      if (PLATES[prop] && ctx.fillText) {
        box(x - 36, y + 3, 72, 13, 'rgba(0,0,0,.6)');
        ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#ffe9a8';
        ctx.fillText(PLATES[prop], x, y + 13);
      }
      if (prop === 'lamp' || prop === 'torch') lamps.push([x, y]);
    }
    ambience(w, h, found);
    if (found.outside) weatherOver(w, h, sky(weather), lamps);
    ctx.restore();
    return { ...found, placed };
  }

  return { pick, sky, draw, facade, facadeRect, doorway, arrange, settle, furnish, fixtures, soft, wall };
})();
if (typeof module !== 'undefined') module.exports = Scenery;
