'use strict';
// People and creatures in the room picture. Feet at (0,0), about 46 units tall.
const Figures = (() => {
  const SKINS = ['#f0c8a0', '#e0aa80', '#c98e66', '#9a6a48', '#f4d4b8'];
  const HAIR = ['#3a2418', '#8a5a2a', '#d8b060', '#1c1a20', '#a8442a', '#b8b8c0'];
  const CLOTH = ['#8a6a4a', '#4f7488', '#7d4a72', '#5f7a44', '#9a4a38', '#54609a', '#a07a30'];

  // Who someone is, told by the words of their name.
  const ROLES = [
    ['assassin', /assassin|ninja/], ['birdwatcher', /bird ?watcher/], ['scribe', /\bscribe\b/], ['shopper', /\bshoppers?\b/], ['manager', /manager|executive/],
    ['skeleton', /skeleton/], ['gnoll', /gnoll/], ['zombie', /zombie/], ['samurai', /samurai/], ['sensei', /sensei/], ['ronin', /ronin/], ['actor', /\bnoh\b|\bactor\b/],
    ['poet', /\bpoet\b/], ['calligrapher', /calligrapher/], ['mandarin', /(?:fang|hong|mcsweeney|tang|sung) noble|mandarin/], ['pirate', /buccaneer|pirate/], ['bandit', /bandit/], ['thug', /strongarm|\bthug\b/],
    ['docker', /docker|stevedore|\bporter\b/], ['druid', /druid/], ['crone', /\bcrone\b|\bhag\b/], ['hunter', /\bhunt(?:er|ress)\b/], ['smith', /weaponsmith|blacksmith|armou?rer|weestone/], ['postman', /postman|postwoman/],
    ['burner', /charcoal|chimney ?sweep/], ['highwayman', /highwayman/], ['pious', /pietist|pious|evangelist/], ['apprentice', /apprentice/], ['youth', /teenager|youth/], ['sailor', /sailor|helmsman|captain of the ship|bosun|boatswain|bargee/], ['thief', /thief|burglar|footpad|mugger|pickpocket/],
    ['conman', /conman|swindler|salesman|hawker|dibbler/], ['rich', /banker|accountant|clerk|lawyer|noble|gentleman|lord/], ['servant', /servant|maid|butler|waiter|waitress|cook|barman|barmaid/],
    ['child', /\bboy\b|\bgirl\b|child|urchin|papergirl|paperboy|messenger/], ['trader', /trader|dealer|merchant|shopkeeper|grocer|baker|vendor/], ['peasant', /peasant|farmer|farmwife|yokel/],
    ['beggar', /beggar|tramp|drunk|mumbl/], ['woman', /woman|lady|wife|housewife|mrs|miss|matron|girl|seamstress|priestess|wench/],
  ];

  function person(b, o) {
    const { box, oval, dot, poly, curve, line } = b;
    const skin = o.skin, coat = o.coat, dark = Art.tone(coat, -0.35), light = Art.tone(coat, 0.25);
    const w = o.fat ? 1.35 : o.thin ? 0.78 : 1;
    // Legs and shoes.
    box(-6, -13, 4.6, 12, o.legs || '#3c3028'); box(1.4, -13, 4.6, 12, o.legs || '#3c3028');
    oval(-4.4, -1, 4.6, 2.4, '#2a1c14'); oval(4.4, -1, 4.6, 2.4, '#2a1c14');
    if (o.stripes) { for (let y = -11; y < -2; y += 3.5) { box(-6, y, 4.6, 1.6, '#e8e4d8'); box(1.4, y, 4.6, 1.6, '#e8e4d8'); } }
    // Body.
    if (o.skirt) curve(coat, -6.5 * w, -28, -9, -18, -13, -4, 0, -1, 13, -4, 9, -18, 6.5 * w, -28, 0, -31, -6.5 * w, -28);
    else curve(coat, -8 * w, -27, -10 * w, -18, -9 * w, -10, 0, -8, 9 * w, -10, 10 * w, -18, 8 * w, -27, 0, -31, -8 * w, -27);
    if (o.stripes) for (let y = -25; y < -11; y += 4) box(-8.4 * w, y, 16.8 * w, 2, '#e8e4d8');
    line(dark, 1, 0, -27, 0, -11);
    if (o.lapels) { poly('#f4f0e6', -3, -28, 3, -28, 0, -18); line(o.tie || '#a8242a', 1.8, 0, -27, 0, -20); }
    else poly(light, -4, -28, 4, -28, 0, -23);
    if (o.apron) { poly(o.leather ? '#8a6238' : '#efe8d8', -5.5 * w, -20, 5.5 * w, -20, 7 * w, -7, -7 * w, -7); line(o.leather ? '#5a3d22' : '#b8ae9a', 0.8, -5 * w, -20, 5 * w, -20); }
    if (o.belt !== false) { box(-8.6 * w, -16, 17.2 * w, 2.2, '#4a3018'); box(-1.6, -16.3, 3.2, 2.8, '#e8c050'); }
    // Arms.
    for (const side of [-1, 1]) {
      line(coat, 4.6, side * 7 * w, -25.5, side * 11.5 * w, -19, side * 11 * w, -14);
      dot(side * 11 * w, -12.8, 2.5, skin);
    }
    // Head.
    if (o.longHair) { curve(o.hair, -8.6, -38, -13, -24, -8, -22, -6, -26, -5, -36, 0, -40, -8.6, -38); curve(o.hair, 8.6, -38, 13, -24, 8, -22, 6, -26, 5, -36, 0, -40, 8.6, -38); }
    dot(-8, -36, 2, skin); dot(8, -36, 2, skin);
    oval(0, -36.5, 8.2, 8.6, skin);
    if (o.hair && o.bald !== true) curve(o.hair, -8.4, -36, -9.5, -47, 0, -46.5, 9.5, -47, 8.4, -36, 6, -43, 1, -42, -4, -40, -8.4, -36);
    for (const x of [-3.1, 3.1]) { oval(x, -36, 1.9, 2.1, '#fff'); dot(x + 0.3, -35.8, 1.15, '#201410'); dot(x - 0.1, -36.4, 0.45, '#fff'); line(o.hair || '#7a5a40', 0.8, x - 2, -39.2, x + 2, -39.4); }
    oval(0.4, -33.6, 1.2, 1.5, Art.tone(skin, -0.14));
    line('#7a3a30', 0.9, -2.6, -31.2, 0, o.smirk ? -30.2 : -30.6, 2.6, o.smirk ? -32 : -31.2);
    for (const x of [-5, 5]) oval(x, -32.8, 1.7, 1, 'rgba(210,80,70,.3)');
    if (o.beard) curve(o.beard, -7, -34, -7, -24, 0, -22, 7, -24, 7, -34, 3, -30, 0, -30.5, -3, -30, -7, -34);
    if (o.specs) { b.g.strokeStyle = '#3a3428'; b.g.lineWidth = 0.7; for (const x of [-3.1, 3.1]) { b.g.beginPath(); b.g.arc(x, -36, 2.7, 0, Math.PI * 2); b.g.stroke(); } line('#3a3428', 0.7, -0.5, -36, 0.5, -36); }
    if (o.topknot) { oval(0, -47, 3, 3.6, o.hair); line('#a8242a', 1.6, -2.4, -45.4, 2.4, -45.4); }
    if (o.moustache) { line(o.moustache, 1.4, -1, -32, -6, -31, -8, -26); line(o.moustache, 1.4, 1, -32, 6, -31, 8, -26); }
    // A Noh mask: white, with painted brows and a small red mouth.
    if (o.noh) { oval(0, -35.5, 6.8, 8, '#f6f2e8'); for (const x of [-2.8, 2.8]) { oval(x, -40, 1.6, 0.8, '#2a2420'); line('#201410', 1, x - 1.6, -36.4, x + 1.6, -36.4); } oval(0, -31, 1.8, 1, '#b8303a'); }
    if (o.mask) { box(-7.8, -38, 15.6, 4, '#141018'); for (const x of [-3.1, 3.1]) dot(x, -36, 1, '#fff'); }
    if (o.soot) { for (const [x, y, r] of [[-4, -33, 2], [4.5, -38, 1.7], [1, -30.5, 1.4], [-6, -18, 2.6], [5, -12, 2]]) dot(x, y, r, 'rgba(20,16,14,.55)'); }
    HATS[o.hat]?.(b, o.hatColour || dark);
    HELD[o.held]?.(b, skin);
  }

  const HATS = {
    point: ({ curve, oval, box, dot }, c) => { curve(c, -8, -42, -3, -48, 1, -62, 4, -58, 9, -59, 3, -55, 8, -42, 0, -40, -8, -42); oval(0, -42.5, 13, 3, c); box(-7.6, -46, 15.2, 2.2, '#c9a23a'); dot(2, -51, 1.4, '#ffd45a'); },
    witch: ({ curve, oval }, c) => { curve(c, -8, -42, -3, -50, 2, -63, 2, -52, 8, -42, 0, -40, -8, -42); oval(0, -42.5, 15, 3.2, c); },
    cap: ({ curve, oval }, c) => { curve(c, -8.6, -41, -8, -49, 0, -49, 8, -49, 8.6, -41, 0, -44, -8.6, -41); oval(4, -41.5, 7, 1.8, c); },
    sailor: ({ oval, box }) => { oval(0, -45, 9, 3.6, '#f4f4f8'); box(-8.4, -44, 16.8, 2.8, '#2c4a8a'); },
    top: ({ box, oval }) => { box(-6, -57, 12, 14, '#1c1a20'); box(-6, -46, 12, 2.4, '#7a2a34'); oval(0, -43.5, 11, 2.4, '#1c1a20'); },
    bowler: ({ curve, oval }, c) => { curve(c, -8, -43, -8, -54, 0, -53, 8, -54, 8, -43, 0, -45, -8, -43); oval(0, -43, 12, 2.2, c); },
    straw: ({ curve, oval, line }) => { oval(0, -43, 14, 3.2, '#d8b860'); curve('#e0c070', -7, -43, -6, -52, 0, -51, 6, -52, 7, -43, 0, -41, -7, -43); line('#9a7a30', 1, -6.5, -45, 6.5, -45); },
    helmet: ({ curve, box, oval, line }) => { curve('#aab2c0', -9, -39, -9, -50, 0, -50, 9, -50, 9, -39, 0, -43, -9, -39); box(-1, -42, 2, 7, '#8a92a0'); line('#e8ecf4', 1.2, -5, -46, -1, -48); oval(0, -49.5, 1.5, 2.5, '#c84030'); },
    hood: ({ curve }, c) => curve(c, -10, -28, -13, -48, 0, -49, 13, -48, 10, -28, 9, -44, 0, -44, -9, -44, -10, -28),
    tricorn: ({ curve, poly, line }, c) => { curve(c, -7, -43, -6, -52, 0, -51, 6, -52, 7, -43, 0, -41, -7, -43); poly(c, -14, -47, -4, -42, 0, -45, 4, -42, 14, -47, 8, -40, -8, -40); line('#c9a23a', 0.9, -13, -46, -4, -41.5, 0, -44, 4, -41.5, 13, -46); },
    kabuto: ({ curve, poly, line, oval }) => { curve('#2a2a34', -10, -38, -10, -51, 0, -51, 10, -51, 10, -38, 0, -43, -10, -38); poly('#2a2a34', -9, -41, -15, -34, -9, -35); poly('#2a2a34', 9, -41, 15, -34, 9, -35); line('#e8c050', 1.8, -1, -47, -8, -57); line('#e8c050', 1.8, 1, -47, 8, -57); oval(0, -46, 2, 2, '#b8303a'); },
    kasa: ({ poly, line }) => { poly('#c8a858', -17, -41, 0, -54, 17, -41); line('#8a6a2a', 0.9, -17, -41, 17, -41); for (const x of [-9, 0, 9]) line('#9a7a30', 0.7, 0, -54, x, -41); },
    bandana: ({ curve, poly, dot }, c) => { curve(c, -8.8, -40, -9, -49, 0, -48, 9, -49, 8.8, -40, 0, -43, -8.8, -40); poly(c, 8, -42, 15, -38, 13, -44); dot(8.5, -41.5, 1.8, c); },
    bonnet: ({ curve, line }, c) => { curve(c, -10, -34, -13, -50, 0, -49, 13, -50, 10, -34, 7, -45, 0, -43, -7, -45, -10, -34); line('#f4ecd8', 1.4, -8, -37, 0, -28, 8, -37); },
  };
  const HELD = {
    hammer: ({ line, box, dot }, skin) => { line('#8a6238', 2.4, 11, -10, 17, -27); box(12, -32, 11, 7, '#777b82'); box(12, -32, 11, 2, '#aab2c0'); dot(11.5, -13, 2.5, skin); },
    spear: ({ line, poly, dot }, skin) => { line('#8a6238', 2, 12, 0, 12, -50); poly('#dfe4ee', 9, -48, 12, -58, 15, -48); dot(11, -13, 2.5, skin); },
    sword: ({ line, dot }, skin) => { line('#dfe4ee', 2.4, 12, -14, 18, -36); line('#8a6238', 2.2, 8.5, -15.5, 16, -13.5); dot(11, -13, 2.5, skin); },
    staff: ({ line, dot }, skin) => { line('#7a5230', 2.4, 13, 0, 13, -48); dot(13, -50, 3.8, '#a8e0f4'); dot(12, -51.5, 1.2, '#fff'); dot(11.5, -13, 2.5, skin); },
    broom: ({ line, poly }) => { line('#8a6238', 2, 13, -36, 13, -8); poly('#d8b060', 10, -9, 16, -9, 19, 1, 7, 1); },
    binoculars: ({ box, dot }, skin) => { box(5, -24, 4.4, 6.5, '#1c1a20'); box(10.4, -24, 4.4, 6.5, '#1c1a20'); box(9, -22.5, 2, 2, '#3a3840'); dot(7.2, -24, 1.6, '#8ad0f0'); dot(12.6, -24, 1.6, '#8ad0f0'); dot(11, -17, 2.5, skin); },
    basket: ({ line, poly, dot }, skin) => { line('#8a6238', 1.6, 9, -14, 14, -19, 19, -14); poly('#b08450', 8, -14, 20, -14, 18, -5, 10, -5); line('#7a5a32', 0.8, 9, -11, 19, -11); line('#7a5a32', 0.8, 9.5, -8, 18.5, -8); dot(12, -15, 2.4, '#c0392b'); dot(16.5, -15, 2.2, '#6a9a3a'); dot(11, -13, 2.3, skin); },
    tray: ({ oval, box }) => { oval(14, -16, 8, 2.2, '#b8bcc8'); box(11, -23, 4, 6, '#d8a040'); box(16, -21, 3, 4, '#e8e0c8'); },
    paper: ({ box, line }) => { box(8, -20, 9, 11, '#efe8d4'); for (const y of [-17, -14.5, -12]) line('#6a6258', 0.8, 9.5, y, 15.5, y); line('#7a5230', 1.6, -8, -28, 8, -13); },
    bag: ({ curve, line }) => { curve('#9a7440', 9, -13, 6, -3, 13, -3, 21, -3, 17, -13, 13, -15, 9, -13); line('#e8c050', 1.2, 10, -13, 16, -13); },
    ledger: ({ box, line }) => { box(7, -21, 10, 12, '#6a2a2a'); box(8.5, -19.5, 7, 9, '#efe8d4'); line('#6a6258', 0.7, 10, -17, 14, -17); line('#6a6258', 0.7, 10, -15, 14, -15); },
    lantern: ({ box, dot, line }) => { line('#3a3a42', 1, 13, -15, 13, -10); box(10, -10, 7, 9, '#b08a3a'); box(11.5, -8.5, 4, 6, '#ffe070'); dot(13.5, -5.5, 1.2, '#fff'); },
    katana: ({ line, dot }, skin) => { line('#dfe4ee', 1.8, 12, -13, 20, -34, 24, -42); line('#1c1a20', 2.6, 8, -6, 12, -13); line('#c9a23a', 2, 9.5, -14.5, 14.5, -12); dot(11, -13, 2.5, skin); },
    cudgel: ({ line, dot }, skin) => { line('#7a5230', 2.6, 11, -11, 17, -26); dot(17.5, -28, 4.6, '#6a4428'); dot(16, -29.5, 1, '#aab2c0'); dot(19.5, -27, 1, '#aab2c0'); dot(11, -13, 2.5, skin); },
    brush: ({ line, dot }, skin) => { line('#c9a86a', 2, 11, -10, 16, -27); line('#1c1a20', 4, 16, -27, 18, -33); dot(11.5, -13, 2.5, skin); },
    scroll: ({ box, line, dot }) => { box(5, -22, 12, 13, '#efe8d4'); box(4, -23.5, 14, 2.5, '#8a2a34'); box(4, -9.5, 14, 2.5, '#8a2a34'); for (const y of [-18.5, -15.5, -12.5]) line('#4a4440', 0.8, 7, y, 15, y); },
    bow: ({ line, dot }, skin) => { line('#8a6238', 2.2, 12, -46, 19, -34, 19, -18, 12, -4); line('#e8e4d8', 0.7, 12, -46, 12, -4); dot(12.5, -13, 2.5, skin); },
    crate: ({ box, line }) => { box(6, -23, 14, 13, '#a07a46'); box(6, -23, 14, 2.4, '#c09a60'); line('#7a5a30', 1.2, 7, -11, 19, -20); },
    pitchfork: ({ line, dot }, skin) => { line('#8a6238', 2, 12.5, 0, 12.5, -44); line('#80848c', 1.6, 8, -52, 8, -44, 17, -44, 17, -52); line('#80848c', 1.6, 12.5, -44, 12.5, -52); dot(11.5, -13, 2.5, skin); },
  };

  // The look of a person of a given kind; seed keeps each one the same every time.
  function looks(kind, seed, name) {
    const pick = (list, shift = 0) => list[(seed >>> shift) % list.length];
    const o = { skin: pick(SKINS, 2), hair: pick(HAIR, 4), coat: pick(CLOTH) };
    const role = kind === 'person' || kind === 'player' ? ROLES.find(([, re]) => re.test(name.toLowerCase()))?.[0] : null;
    const female = role === 'woman' || role === 'crone' || /\b(girl|woman|lady|mrs|miss|maid|barmaid|waitress|farmwife|wench|huntress|geisha)\b/i.test(name);
    if (female) Object.assign(o, { skirt: true, longHair: true });
    else if (seed % 5 === 0) o.beard = o.hair;
    // Words about their build and age.
    if (/\bfat\b|plump|portly/i.test(name)) o.fat = true;
    if (/\bold\b|elderly|ancient/i.test(name)) o.hair = '#c8c8cc';
    o.thin = /\bthin\b|skinny/i.test(name);
    o.size = /\bshort\b|young|little/i.test(name) ? 0.86 : /\btall\b/i.test(name) ? 1.12 : 1;
    Object.assign(o, {
      zombie: { skin: '#98b084', coat: /black/i.test(name) ? '#2e2c2a' : '#5c5446', hair: '#3a3a30', smirk: true, belt: false, beard: undefined },
      samurai: { coat: '#8a2a2a', hat: 'kabuto', held: 'katana', legs: '#24222c', beard: undefined },
      sensei: { coat: '#d8d0bc', skirt: true, topknot: true, moustache: '#c8c8cc', hair: '#b8b8c0', held: 'staff', beard: undefined },
      ronin: { coat: '#4a4640', hat: 'kasa', held: 'katana', belt: false, legs: '#2e2a26' },
      actor: { coat: '#7a2a5a', skirt: true, noh: true, topknot: true, beard: undefined },
      poet: { coat: '#3a6a6a', skirt: true, topknot: true, held: 'scroll' },
      calligrapher: { coat: '#2c3a5a', skirt: true, topknot: true, held: 'brush', specs: true },
      mandarin: { coat: '#7a3a8a', skirt: true, hat: 'cap', hatColour: '#1c1a20', moustache: '#1c1a20', beard: undefined },
      pirate: { coat: '#7a2a2a', hat: 'tricorn', hatColour: '#241c18', held: 'sword', lapels: true, tie: '#e8e0c8', smirk: true },
      bandit: { coat: '#5a4a32', hat: 'bandana', hatColour: '#8a3028', mask: true, held: 'sword', beard: undefined },
      thug: { coat: '#54483c', fat: true, smirk: true, held: 'cudgel', beard: '#4a3a30', belt: true },
      docker: { coat: '#5a6a7a', hat: 'cap', hatColour: '#3a4450', held: 'crate', belt: false },
      druid: { coat: '#e8e4d4', skirt: true, hat: 'hood', hatColour: '#cfc8b0', held: 'staff', beard: '#d8d8d0' },
      crone: { coat: '#3c3440', skirt: true, hat: 'hood', hatColour: '#2c2630', hair: '#c8c8cc', smirk: true, held: 'staff', size: 0.9 },
      hunter: { coat: '#4a5a32', hat: 'hood', hatColour: '#3a4a28', held: 'bow' },
      smith: { coat: '#6a3a2a', apron: true, leather: true, held: 'hammer', belt: false },
      postman: { coat: '#2f4a7a', hat: 'cap', hatColour: '#26406a', held: 'bag', legs: '#232c44' },
      burner: { coat: '#34302e', hat: 'hood', hatColour: '#282422', held: 'bag', soot: true, belt: false },
      highwayman: { coat: '#2a2230', hat: 'tricorn', hatColour: '#1c1820', mask: true, smirk: true, held: 'sword', beard: undefined },
      pious: { coat: '#6a5438', skirt: true, held: 'ledger', hat: undefined, belt: true },
      apprentice: { coat: '#7a6a50', apron: true, leather: true, hat: 'cap', beard: undefined, size: 0.9 },
      youth: { smirk: true, beard: undefined, belt: false, size: 0.9 },
      sailor: { coat: '#2c4a8a', stripes: true, hat: 'sailor', legs: '#2a3450' },
      thief: { coat: '#2c2a34', hat: 'hood', hatColour: '#201e28', smirk: true, held: 'bag' },
      conman: { coat: '#8a3a7a', hat: 'bowler', hatColour: '#3a5a3a', lapels: true, tie: '#e8c040', smirk: true },
      rich: { coat: '#2e2c38', hat: 'top', lapels: true, specs: true, held: 'ledger' },
      servant: { coat: '#4a4652', apron: true, held: 'tray' },
      child: { hat: 'cap', held: /paper/i.test(name) ? 'paper' : undefined, beard: undefined },
      trader: { fat: true, apron: true, held: 'bag' },
      assassin: { coat: '#1d1b22', hat: 'hood', hatColour: '#121016', mask: true, held: 'sword', legs: '#141218', beard: undefined, thin: true },
      birdwatcher: { coat: '#6a7a4a', hat: 'straw', held: 'binoculars', specs: true },
      scribe: { coat: '#4a4a6a', skirt: true, hat: 'cap', hatColour: '#2c2c44', held: 'scroll', specs: true },
      shopper: { held: 'basket' },
      manager: { coat: '#3a3e4a', lapels: true, tie: '#3a6ac0', held: 'ledger', specs: true },
      peasant: { coat: '#8a7048', hat: 'straw', held: female ? undefined : 'pitchfork', belt: false },
      beggar: { coat: '#6a6050', hat: 'hood', hatColour: '#5a5040', beard: '#9a9490', belt: false },
      woman: { hat: seed % 2 ? 'bonnet' : undefined, hatColour: pick(CLOTH, 3), apron: /housewife/i.test(name) },
    }[role] || {});
    Object.assign(o, {
      player: { coat: '#c9772f', hat: seed % 2 ? 'cap' : undefined, hatColour: '#8a4a1a' },
      wizard: { coat: '#5a35a8', skirt: true, hat: 'point', hatColour: '#4a2a94', held: 'staff', beard: female ? undefined : '#d8d8e0' },
      witch: { coat: '#2a2830', skirt: true, hat: 'witch', hatColour: '#17161c', held: 'broom' },
      priest: { coat: '#e4dcc4', skirt: true, hat: 'hood', hatColour: '#c8bc9c' },
      guard: { coat: '#6b7486', hat: 'helmet', held: /watchman/i.test(name) ? 'lantern' : /warrior/i.test(name) ? 'sword' : 'spear' },
      dwarf: { coat: '#7a3f2a', hat: 'helmet', beard: pick(HAIR, 4), fat: true },
    }[kind] || {});
    return { role, o };
  }

  function skeleton({ box, oval, dot, line }) {
    const bone = '#ece4cc';
    line(bone, 2.6, -3, -14, -5, -1); line(bone, 2.6, 3, -14, 5, -1); line(bone, 2.4, 0, -28, 0, -14); oval(0, -14, 5, 2.6, bone);
    for (const y of [-26, -22.5, -19]) line(bone, 1.6, -6.5, y + 1, 0, y - 1, 6.5, y + 1);
    line(bone, 2, -4, -27, -11, -20, -10, -12); line(bone, 2, 4, -27, 11, -20, 12, -14);
    oval(0, -37, 7.6, 8, bone); box(-4, -31, 8, 3.4, bone);
    for (const x of [-3, 3]) { dot(x, -37, 2.3, '#1c1410'); dot(x, -37, 0.8, '#ff6040'); }
    for (const x of [-2, 0, 2]) line('#4a4030', 0.6, x, -30.5, x, -28);
  }

  function troll({ box, oval, dot, poly, line }, small) {
    const stone = '#8b9084', dark = '#6a6f66';
    box(-11, -13, 9, 12, dark); box(2, -13, 9, 12, dark); oval(-7, -1, 7, 3, dark); oval(7, -1, 7, 3, dark);
    poly(stone, -16, -34, 16, -34, 12, -11, -12, -11);
    for (const s of [-1, 1]) { line(stone, 8, s * 14, -30, s * 20, -18, s * 19, -8); dot(s * 19, -6, 5.5, dark); }
    oval(0, -40, 10.5, 10, '#9ba093'); box(-9, -45, 18, 3, dark);
    for (const x of [-4, 4]) { dot(x, -40, 2, '#fff'); dot(x, -40, 1.1, '#c83820'); }
    line('#3a3e38', 1.4, -5, -34, 0, -33, 5, -34); poly('#f0ead8', -4, -34, -3, -37, -2, -34); poly('#f0ead8', 4, -34, 3, -37, 2, -34);
    for (const [x, y] of [[-8, -26], [6, -20], [9, -30], [-4, -16]]) line(dark, 1, x, y, x + 3, y + 3, x + 2, y + 6);
    if (!small) { dot(-6, -49, 2.4, '#5a8a48'); dot(3, -50, 3, '#6a9a52'); }
  }

  function gnoll({ oval, dot, poly, line, box, curve }) {
    const fur = '#a08050';
    box(-7, -13, 5, 12, '#5a4a30'); box(2, -13, 5, 12, '#5a4a30');
    curve('#6a5a3a', -10, -28, -11, -14, -8, -10, 0, -8, 8, -10, 11, -14, 10, -28, 0, -33, -10, -28);
    for (const s of [-1, 1]) { line(fur, 4.4, s * 8, -26, s * 14, -18, s * 13, -12); dot(s * 13, -11, 2.8, fur); }
    oval(0, -37, 8.5, 8, fur); poly(fur, -8, -41, -10, -52, -2, -44); poly(fur, 8, -41, 10, -52, 2, -44);
    oval(0, -33, 5.5, 4, '#c8a878'); dot(0, -35, 1.6, '#2a1c14');
    for (const x of [-3.4, 3.4]) { dot(x, -39, 1.8, '#ffd040'); dot(x, -39, 0.8, '#1c1410'); }
    for (const x of [-2.4, 2.4]) poly('#f4ecd8', x - 1, -31, x, -28.5, x + 1, -31);
  }

  // A wading bird with a long curved beak; its name gives the colour.
  function ibis({ oval, dot, poly, line, curve }, seed, name) {
    const [body, neck] = [[/white/i, ['#f2f0e8', '#3a3438']], [/glossy/i, ['#5a3452', '#6a3a4a']], [/puna/i, ['#4e2c3a', '#6a3440']],
      [/plumbeous/i, ['#6c7688', '#8a94a4']], [/buff-necked/i, ['#4c545c', '#dcac62']], [/green/i, ['#2f5c46', '#3c7056']],
      [/wattled/i, ['#565048', '#6e665a']], [/whispering/i, ['#8e9eae', '#aab8c4']]].find(([re]) => re.test(name))?.[1] || ['#eeeae0', '#3a3438'];
    for (const [x, knee] of [[-3, -5], [3, 1]]) line('#c0503c', 1.7, x, -15, knee, -8, x + 1, -1, x + 5, -1);
    poly(Art.tone(body, -0.3), -7, -20, -20, -13, -8, -13);
    oval(-1, -19, 11, 7.5, body, -0.28); oval(-3, -18.5, 7.5, 4, Art.tone(body, -0.16), -0.4);
    line(neck, 4.2, 6, -22, 11, -28, 9, -34, 11, -38); dot(12, -39, 4.2, neck);
    line('#c8a040', 2.4, 15, -40, 20, -37, 23, -32, 24, -27);
    dot(13, -40, 1.5, '#fff'); dot(13.3, -40, 0.9, '#140c08');
    if (/wattled/i.test(name)) curve('#d86a5a', 11, -35, 9, -28, 12, -28, 15, -30, 13, -36, 12, -35, 11, -35);
    if (/glossy|green/i.test(name)) for (const [x, y] of [[-5, -21], [0, -17], [3, -22]]) dot(x, y, 1.1, '#8ad8b0');
  }

  function insect({ oval, dot, line }) {
    for (const s of [-1, 1]) for (const [x, to] of [[-6, -12], [0, 0], [6, 12]]) line('#3a2010', 1.4, x, -8, x + s * 2, -8 + s * 7, to, -8 + s * 9);
    oval(-2, -8, 11, 6.5, '#7a4422'); line('#4a2810', 1, -13, -8, 6, -8); oval(-5, -10.5, 5, 2, 'rgba(255,220,170,.35)');
    oval(9, -8, 4.6, 4.4, '#5a3018'); dot(13, -8, 2.6, '#3a2010');
    line('#3a2010', 0.9, 14, -9.5, 19, -16, 25, -17); line('#3a2010', 0.9, 14, -6.5, 20, -2, 25, -3);
  }

  function cabbage({ oval, line, curve }) {
    curve('#4c7a34', -17, -5, -22, -22, -7, -20, 0, -25, 8, -20, 22, -23, 17, -5, 0, 4, -17, -5);
    oval(0, -13, 13, 12, '#6c9c46'); oval(-1, -15, 9.5, 9.5, '#8abc5c'); oval(1, -17, 6, 6.2, '#a8d478');
    for (const [x, y] of [[-11, -16], [11, -16], [-7, -5], [7, -5]]) line('#cfe8a8', 0.9, 0, -8, x * 0.6, (y - 8) / 2, x, y);
    line('#cfe8a8', 0.9, 0, -8, 1, -21);
  }

  function tortoise({ oval, dot, line, curve }, seed, name) {
    const shell = /green/i.test(name) ? '#2e5a34' : '#6a5a34', skin = '#8a9a58';
    for (const x of [-10, 9]) oval(x, -3.5, 4.6, 4, skin);
    curve(skin, 11, -7, 17, -19, 23, -17, 26, -11, 19, -9, 15, -5, 11, -7);
    dot(21, -14, 1.5, '#140c08');
    curve(shell, -18, -7, -16, -27, 0, -27, 16, -27, 16, -7, 0, -3, -18, -7);
    line(Art.tone(shell, 0.28), 1.1, -12, -10, -8, -19, 0, -22, 8, -19, 12, -10);
    line(Art.tone(shell, 0.28), 1.1, -8, -19, -3, -9, 3, -9, 8, -19); line(Art.tone(shell, 0.28), 1.1, -3, -9, -4, -5);
    line(Art.tone(shell, -0.35), 2.4, -17, -7, 0, -4.5, 15, -7);
    oval(-20, -5, 3, 1.6, skin);
  }

  function alligator({ oval, dot, poly, line, curve }) {
    const hide = '#4a6a34';
    curve(hide, -8, -12, -24, -14, -32, -2, -20, -5, -8, -5, -8, -8, -8, -12);
    for (const x of [-9, 7]) { line(hide, 4, x, -8, x - 2, -1.5, x + 3, -1.5); }
    oval(-1, -10, 14, 7, hide); oval(0, -7.5, 11, 3, '#b8b878');
    for (let x = -16; x <= 8; x += 6) poly('#2e4a22', x, -16, x + 3, -20, x + 5, -16);
    poly(hide, 8, -18, 31, -15, 31, -11, 10, -8); poly(hide, 10, -8, 29, -6, 28, -3, 9, -4); poly('#8a2a2a', 11, -10, 30, -11, 29, -6, 11, -8);
    for (let x = 14; x <= 28; x += 4) { poly('#f8f4e4', x, -11, x + 1.6, -8, x + 3, -11); poly('#f8f4e4', x + 1, -6.5, x + 2.4, -9, x + 3.6, -6.5); }
    dot(12, -18, 3.2, hide); dot(13, -19, 1.8, '#ffd040'); dot(13.3, -19, 0.8, '#140c08'); dot(29, -15, 1, '#140c08');
  }

  // The stands that papers and such are sold from.
  function newsbox({ box, poly, line, dot }, seed, name) {
    const paint = /green/i.test(name) ? '#2f6a44' : /daily/i.test(name) ? '#2c4a7a' : '#7a3a34';
    for (const x of [-11, 8]) box(x, -8, 3, 8, '#3a3a42');
    box(-14, -36, 28, 29, paint); poly(Art.tone(paint, 0.25), -16, -36, -11, -42, 11, -42, 16, -36);
    box(-10, -32, 20, 13, '#efe8d4'); box(-8, -30, 16, 3, '#2a2420');
    for (const y of [-25, -22.5]) line('#6a6258', 0.9, -8, y, 8, y);
    box(-7, -15, 14, 2.4, '#140f0c'); dot(9, -11, 1.6, '#e8c050');
  }

  // Four legs, seen side on, facing right.
  function beast(b, { coat, ear = 'flop', tail = 'up', size = 1, long = 1, belly, spots, snout = true }) {
    const { oval, dot, poly, line } = b, dark = Art.tone(coat, -0.3);
    b.g.save(); b.g.scale(size, size);
    for (const x of [-10 * long, 6 * long]) line(dark, 3.6, x + 2, -10, x + 3, -1.5);
    oval(-1, -13, 13 * long, 7.5, coat);
    if (belly) oval(0, -10, 9 * long, 3.6, belly);
    if (spots) { oval(-6, -15, 4, 3, spots); oval(4, -11, 3, 2.4, spots); }
    for (const x of [-12 * long, 8 * long]) { line(coat, 3.8, x, -10, x, -1.5); oval(x + 1, -1.2, 2.8, 1.6, coat); }
    if (tail === 'up') line(coat, 3, -13 * long, -16, -18 * long, -20, -17 * long, -26);
    else if (tail === 'thin') line('#d8a098', 1.6, -13 * long, -11, -20 * long, -8, -25 * long, -12);
    else if (tail === 'curl') line(coat, 1.8, -13 * long, -15, -17 * long, -18, -15 * long, -21, -18 * long, -23);
    else if (tail === 'bush') oval(-17 * long, -17, 7, 4.5, coat, -0.7);
    const hx = 12 * long;
    dot(hx, -20, 7.2, coat);
    if (snout) { oval(hx + 6, -18, 4.6, 3.4, belly || coat); dot(hx + 10, -19, 1.5, '#1c1410'); }
    if (ear === 'flop') { oval(hx - 4, -20, 2.8, 5.8, dark, 0.35); }
    else if (ear === 'point') { poly(dark, hx - 6, -23, hx - 5, -33, hx - 0.5, -26); poly(coat, hx + 1, -26, hx + 4, -33, hx + 6, -24); }
    else if (ear === 'round') { dot(hx - 4, -27, 3.6, coat); dot(hx - 4, -27, 2, '#e8a8a0'); }
    else if (ear === 'long') { oval(hx - 3, -32, 2.4, 8, coat, -0.2); oval(hx + 2, -32, 2.4, 8, coat, 0.2); }
    else if (ear === 'horn') { line('#e8e0c8', 2, hx - 4, -26, hx - 6, -31); line('#e8e0c8', 2, hx + 2, -27, hx + 5, -31); }
    dot(hx + 2, -21.5, 1.7, '#fff'); dot(hx + 2.4, -21.4, 1.1, '#1c1410');
    b.g.restore();
  }

  // Colours a creature's name may give it; a second one becomes its patches.
  const TINTS = [[/yellow/, '#e6e236'], [/ginger/, '#c8762c'], [/lavender/, '#b4a6d0'], [/lilac/, '#c4a8c8'], [/golden/, '#d8ac48'],
    [/brown/, '#8a5a32'], [/black/, '#2e2a30'], [/white/, '#e8e2d4'], [/silver/, '#c6c6d0'], [/grey|gray|ancient/, '#94908c'], [/dirty/, '#7c6e5c']];
  const BEASTS = [
    [/\brats?\b|mouse|mice/, { coat: '#857a72', ear: 'round', tail: 'thin', size: 0.62 }],
    [/\bcats?\b|kitten/, { coat: '#3c363e', ear: 'point', tail: 'up', size: 0.82, snout: false }],
    [/rabbit|bunny|hare/, { coat: '#b0a090', ear: 'long', tail: 'bush', size: 0.75 }],
    [/\bpig|\bboar\b|piglet|\bhog\b|\bsow\b/, { coat: '#e0a0a0', ear: 'point', tail: 'curl', long: 1.1 }],
    [/\bcows?\b|\bbull\b|\box\b/, { coat: '#e8e0d0', spots: '#4a3a30', ear: 'horn', tail: 'up', size: 1.2, long: 1.15 }],
    [/sheep|lamb/, { coat: '#eee8dc', ear: 'flop', tail: 'bush' }],
    [/goat/, { coat: '#c8bca8', ear: 'horn', tail: 'bush' }],
    [/wolf|fox/, { coat: '#8a7a70', belly: '#d8d0c0', ear: 'point', tail: 'bush' }],
    [/bear/, { coat: '#6a4a32', ear: 'round', tail: 'curl', size: 1.35 }],
    [/frog|toad/, { coat: '#5a9a3a', ear: 'round', tail: 'none', size: 0.55, snout: false }],
  ];
  function animal(b, seed, name) {
    const low = name.toLowerCase();
    const found = BEASTS.find(([re]) => re.test(low))?.[1];
    const named = TINTS.filter(([re]) => re.test(low)).map(([, c]) => c);
    if (found) {
      const cat = /\bcats?\b|kitten/.test(low);
      const coat = named[0] || (cat ? ['#3c363e', '#8a8a90', '#a87a48', '#d8d0c4'][seed % 4] : found.coat);
      const spots = named[1] || (/leopard|spotted|tabby/.test(low) ? Art.tone(coat, -0.45) : found.spots);
      return beast(b, { ...found, coat, spots });
    }
    const coat = named[0] || ['#a07a50', '#7a7470', '#c9b080'][seed % 3];
    beast(b, { coat, spots: named[1], belly: Art.tone(/^#/.test(coat) ? coat : '#a07a50', 0.35), ear: seed % 2 ? 'flop' : 'point', size: /small|puppy/.test(low) ? 0.85 : /large|huge|big/.test(low) ? 1.2 : 1 });
  }

  function horse(b, seed, name) {
    const { oval, dot, poly, line, curve, box } = b;
    const coat = /dun/i.test(name) ? '#c09a5a' : /white|grey/i.test(name) ? '#d8d4cc' : /black/i.test(name) ? '#2e2826' : ['#8a5a32', '#6a4428', '#a87a48'][seed % 3];
    const dark = Art.tone(coat, -0.45);
    for (const x of [-10, 6]) line(Art.tone(coat, -0.25), 4, x, -17, x + 2, -2);
    oval(-2, -22, 17, 10, coat);
    if (/skewbald|piebald/i.test(name)) {
      const patch = /piebald/i.test(name) ? '#2a2422' : '#f0ead8';
      oval(-9, -23, 6, 5.5, patch, 0.4); oval(3, -18, 5, 3.6, patch, -0.3); oval(6, -27, 4, 2.8, patch);
    }
    for (const x of [-14, 9]) { line(coat, 4.4, x, -18, x - 0.5, -3); box(x - 3, -3.5, 5.5, 3.5, '#2a1c14'); }
    curve(coat, 8, -27, 12, -40, 16, -44, 20, -44, 27, -36, 30, -30, 22, -31, 18, -28, 15, -18, 8, -27);
    curve(dark, 9, -28, 8, -42, 18, -46, 13, -38, 12, -26, 10, -25, 9, -28);
    poly(coat, 16, -43, 17, -50, 21, -43); dot(20, -39, 1.8, '#fff'); dot(20.4, -39, 1.2, '#1c1410'); dot(27, -32, 1, '#1c1410');
    curve(dark, -18, -26, -28, -20, -23, -6, -20, -18, -16, -20, -17, -24, -18, -26);
    box(-8, -32, 13, 7, '#b8403a'); box(-8, -27, 13, 1.6, '#e8c050'); line('#4a3018', 1.2, 17, -34, 27, -33);
  }

  function carriage({ box, oval, dot, poly, line, curve }, seed, name) {
    const paint = /ramtops|lancre/i.test(name) ? '#2f5a3c' : ['#7a2a34', '#2c4a7a', '#2f5a3c'][seed % 3];
    curve(paint, -24, -34, -28, -12, -20, -10, 0, -8, 18, -10, 22, -14, 20, -34, 0, -40, -24, -34);
    box(-22, -40, 40, 5, '#3a2a18'); box(-18, -46, 14, 7, '#8a6238'); box(-2, -45, 10, 6, '#6a5034');
    for (const x of [-18, 6]) { box(x, -31, 10, 9, '#ffe7a0'); line('#3a2a18', 1, x + 5, -31, x + 5, -22); }
    box(-6, -32, 10, 20, Art.tone(paint, -0.25)); box(-4.5, -30, 7, 7, '#ffe7a0'); dot(2, -20, 1.2, '#e8c050');
    line('#e8c050', 1.2, -24, -18, 20, -18); box(20, -26, 8, 3, '#4a3018'); line('#5a3a20', 2, 22, -14, 33, -10);
    for (const [x, r] of [[-15, 10], [13, 8]]) {
      dot(x, -r, r, '#3a2614'); dot(x, -r, r - 2.6, '#8a6a40');
      for (let a = 0; a < 6; a++) line('#3a2614', 1.2, x, -r, x + Math.cos(a) * (r - 2), -r + Math.sin(a) * (r - 2));
      dot(x, -r, 2.2, '#e8c050');
    }
  }

  function hen({ oval, dot, poly, line, curve }, name) {
    const c = /white/i.test(name) ? '#eceae4' : /black/i.test(name) ? '#34303a' : '#b86a3a', dark = Art.tone(/^#/.test(c) ? c : '#b86a3a', -0.3);
    for (const x of [-3, 3]) { line('#e0a030', 1.6, x, -8, x + 0.5, -1); line('#e0a030', 1.2, x - 2.5, -0.5, x + 0.5, -1, x + 3.5, -0.5); }
    curve(dark, -6, -16, -20, -30, -18, -18, -21, -12, -8, -8, -6, -10, -6, -16);
    oval(-1, -14, 11, 8.5, c); curve(dark, -7, -16, 2, -19, 5, -12, -1, -8, -7, -16);
    curve(c, 4, -18, 5, -26, 10, -27, 14, -22, 11, -14, 6, -12, 4, -18);
    dot(10, -25, 4.6, c); poly('#d8322a', 7, -28, 7.5, -33, 9.5, -30, 11, -34, 12.5, -29, 13.5, -31, 13.5, -27); oval(12.5, -20.5, 1.6, 2.6, '#d8322a');
    poly('#e8a830', 14, -26, 19, -24, 14, -22.5); dot(11, -26, 1.3, '#fff'); dot(11.3, -26, 0.8, '#1c1410');
  }

  function bird({ oval, dot, poly, line, curve }, seed, name) {
    if (/chicken|\bhens?\b|rooster|cockerel/i.test(name)) return hen({ oval, dot, poly, line, curve }, name);
    const gull = /gull/i.test(name);
    const c = /raven|crow|starling|blackbird/i.test(name) ? '#2a2834' : gull || /swan|goose|duck/i.test(name) ? '#eceae4' : '#8d96a8';
    line('#e0a030', 1.4, -1, -5, -2, -0.5); line('#e0a030', 1.4, 3, -5, 4, -0.5);
    poly(Art.tone(c, -0.25), -5, -13, -17, -9, -6, -6); oval(0, -10, 9, 6.5, c, -0.25); oval(-1, -10, 6, 3.6, gull ? '#9aa4b4' : Art.tone(c, -0.18), -0.35);
    dot(7, -18, 4.8, c); poly('#e8a830', 11, -19, 17, -17, 11, -15.5); dot(8.4, -19, 1.4, '#fff'); dot(8.7, -19, 0.9, '#1c1410');
    // A starling's feathers are speckled green and violet.
    if (/starling/i.test(name)) for (const [x, y, col] of [[-4, -11, '#7ad8a0'], [0, -8, '#b890e0'], [3, -12, '#7ad8a0'], [-1, -13, '#e8e0f0'], [5, -9, '#b890e0'], [-7, -10, '#e8e0f0']]) dot(x, y, 0.9, col);
  }

  function cat(b) { animal(b, 0, 'cat'); }

  function squirrel(b) {
    const { curve, oval, dot, poly, line } = b;
    curve('#a8602c', -5, -6, -24, -6, -22, -34, -10, -36, -2, -33, -14, -26, -5, -6);
    oval(1, -9, 7, 8, '#b86a32'); oval(2, -7, 3.6, 5, '#f0dcc0'); dot(6, -19, 5.4, '#b86a32');
    poly('#8a4a20', 2.5, -23, 3.5, -30, 6.5, -24); dot(8, -20, 1.3, '#1c1410'); dot(11.2, -18, 1, '#1c1410');
    line('#8a4a20', 1.8, 5, -12, 10, -13); dot(11, -13, 2.4, '#c9a23a'); oval(-1, -1.4, 4, 1.8, '#8a4a20'); oval(6, -1.4, 4, 1.8, '#8a4a20');
  }

  // A tree with a face and a few roots to walk on; the pine is pointed, the others round.
  function treefolk({ oval, dot, poly, line, curve }, seed, name) {
    const bark = '#6a4a2e';
    for (const [x, to] of [[-6, -15], [0, 0], [6, 15]]) line(bark, 4, x, -10, to, -1);
    poly(bark, -9, -34, 9, -34, 11, -8, -11, -8);
    line(bark, 3, -8, -24, -18, -18, -20, -10); line(bark, 3, 8, -24, 18, -28, 21, -36);
    if (/pine|yew/i.test(name)) for (const [y, half] of [[-30, 19], [-40, 15], [-50, 10]]) poly('#2f6a3c', -half, y, 0, y - 16, half, y);
    else for (const [x, y, r] of [[-12, -38, 11], [12, -38, 11], [0, -46, 14], [0, -36, 12]]) dot(x, y, r, /willow|birch/i.test(name) ? '#6a9a48' : '#3d6e32');
    for (const x of [-4, 4]) { oval(x, -22, 2.4, 2.8, '#f4ecd0'); dot(x + 0.3, -21.6, 1.2, '#1c1410'); line('#3a2814', 1.4, x - 3, -26, x + 3, -25.4); }
    line('#2a1c10', 1.6, -4, -14, 0, -15.5, 4, -14);
  }

  // Two big wheels, a seat under a folding hood, and the shafts it is pulled by.
  function rickshaw({ box, dot, line, curve, poly }) {
    curve('#2a2a34', -18, -26, -22, -46, -6, -46, 4, -44, 2, -26, -8, -30, -18, -26);
    box(-18, -28, 22, 14, '#a8303a'); box(-18, -16, 24, 3, '#5a3d22'); box(-15, -26, 16, 3, '#e8c050');
    line('#7a5230', 2.6, 2, -17, 30, -10); line('#7a5230', 2, 29, -10, 29, -1);
    dot(-8, -12, 12, '#3a2614'); dot(-8, -12, 9, '#8a6a40');
    for (let a = 0; a < 8; a++) line('#3a2614', 1, -8, -12, -8 + Math.cos(a * Math.PI / 4) * 10, -12 + Math.sin(a * Math.PI / 4) * 10);
    dot(-8, -12, 2.4, '#e8c050');
  }

  // What a "person" in the game's sentence really is, when its name says so.
  const NOT_PEOPLE = [
    ['treefolk', /\b(?:pine|oak|elm|willow|birch|beech|yew)$/i], ['rickshaw', /\brickshaw$/i], ['squirrel', /\bsquirrels?\b/i],
    ['ibis', /\bibis(?:es)?$/i], ['insect', /\b(?:cockroach(?:es)?|beetles?)$/i], ['cabbage', /\bcabbages?$/i], ['tortoise', /\b(?:tortoise|turtle)s?$/i],
    ['alligator', /\b(?:alligator|crocodile)s?$/i], ['newsbox', /\bbox$/i],
    ['animal', /\b(?:spaniel|retriever|sheepdog|poodle|collie|mutt|badger|fox|toad|lizard)s?\b/i], ['bird', /\b(?:starling|sparrow|finch|blackbird|robin|thrush|magpie)s?\b/i],
  ];

  function swarm({ dot, line }, seed) {
    for (let i = 0; i < 16; i++) {
      const x = ((seed >>> (i % 8)) + i * 29) % 34 - 17, y = -8 - (((seed >>> ((i * 3) % 11)) + i * 17) % 34);
      dot(x, y, 3.2, 'rgba(255,236,120,.35)'); dot(x, y, 1.3, '#fff6a0'); line('rgba(220,230,255,.6)', 0.8, x - 2.5, y - 1.5, x, y, x + 2.5, y - 1.5);
    }
  }

  const OTHERS = { animal, horse, vehicle: carriage, bird, swarm, cat, squirrel, treefolk, rickshaw, ibis, insect, cabbage, tortoise, alligator, newsbox };
  const PEOPLE = ['person', 'player', 'wizard', 'witch', 'priest', 'guard', 'dwarf'];

  // Draws one living thing or vehicle; false if this is not one of those.
  function draw(ctx, kind, seed = 0, name = '') {
    if (kind === 'person') kind = NOT_PEOPLE.find(([, re]) => re.test(name))?.[0] || kind;
    const role = PEOPLE.includes(kind) ? looks(kind, seed, name) : null;
    if (!role && !OTHERS[kind] && kind !== 'troll') return false;
    const small = /young|small|little/i.test(name);
    Art.sprite(ctx, (g) => {
      const b = Art.brush(g);
      if (kind === 'troll') { if (small) g.scale(0.82, 0.82); return troll(b, small); }
      if (OTHERS[kind]) return OTHERS[kind](b, seed, name);
      if (/skeleton/i.test(name)) return skeleton(b);
      if (role.role === 'gnoll') return gnoll(b);
      if (role.role === 'child') g.scale(0.78, 0.78);
      else if (role.o.size !== 1) g.scale(role.o.size, role.o.size);
      if (kind === 'dwarf') g.scale(1, 0.78);
      person(b, role.o);
    }, { x: -40, y: -70, w: 80, h: 76 });
    return true;
  }

  return { draw, looks };
})();
