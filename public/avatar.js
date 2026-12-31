'use strict';
// Draws your character from a list of features. Feet at (0,0), about 50 units tall.
const Avatar = (() => {
  const COLOURS = {
    'dark red': '#7e1620', 'dark blue': '#1c2c66', 'dark green': '#1d4a2a', 'dark brown': '#402a1a', 'light blue': '#9cc8f0', 'ice blue': '#a8e0f4',
    'frost blue': '#7cc4ee', 'sea green': '#3a9a84', 'midnight blue': '#141c48', ruby: '#b4142c', crimson: '#a81830', scarlet: '#d02424', red: '#b8302a',
    orange: '#d87828', amber: '#d89a20', golden: '#e0b83c', gold: '#e0b83c', yellow: '#e8d444', blonde: '#e8cc78', emerald: '#1f9a58', green: '#3f8a3a',
    sapphire: '#2450b0', azure: '#3a8ad8', blue: '#3058b8', violet: '#7a48c0', purple: '#5a35a8', pink: '#e088a8', brown: '#70482a', chestnut: '#7a3a22',
    auburn: '#8a3a20', ginger: '#c8662a', tan: '#c49a6a', black: '#1c1a20', ebony: '#2a2028', white: '#f0f0f4', snowy: '#f6f8fc', silver: '#c4ccd6',
    grey: '#80848c', gray: '#80848c', pale: '#e8dcd0', frost: '#bfe0ee',
  };
  const RACE_SKIN = { human: '#e8bd96', elf: '#ecd0b0', dwarf: '#d8a478', gnome: '#e0b088', orc: '#7a9a58', troll: '#8b9084', gremlin: '#8ab878' };
  const DEFAULTS = {
    race: 'human', size: 'medium', build: 'average', hairStyle: 'short', hair: 'brown', beard: 'none', eyes: 'black', outfit: 'robe', outfitColour: 'purple',
    hat: 'none', cloak: 'none', boots: 'boots', gloves: 'none', glasses: 'none', earrings: 'none', pet: 'none', left: 'none', right: 'none', shield: 'none', stone: 'none',
  };
  // What the customizer offers: [feature, label, choices].
  const names = Object.keys(COLOURS).filter((c) => !['golden', 'gray', 'snowy', 'frost'].includes(c));
  const yes = ['none', 'yes'], held = ['none', 'staff', 'wand', 'sword', 'dagger', 'axe', 'mace', 'spear', 'bow', 'hook', 'shield', 'item'];
  const FEATURES = [
    ['race', 'Race', Object.keys(RACE_SKIN)], ['size', 'Height', ['tiny', 'small', 'medium', 'large']], ['build', 'Build', ['thin', 'average', 'stout']],
    ['skin', 'Skin', ['frost', ...names]], ['eyes', 'Eyes', names], ['hairStyle', 'Hair', ['bald', 'short', 'long']], ['hair', 'Hair colour', names],
    ['beard', 'Beard', ['none', 'short', 'long']], ['beardColour', 'Beard colour', names],
    ['hat', 'Hat', ['none', 'pointy', 'cap', 'hood', 'helmet', 'crown']], ['hatColour', 'Hat colour', names],
    ['outfit', 'Clothes', ['robe', 'dress', 'tunic', 'armour']], ['outfitColour', 'Clothes colour', names], ['legsColour', 'Legs colour', names],
    ['cloak', 'Cloak', yes], ['cloakColour', 'Cloak colour', names], ['boots', 'Feet', ['none', 'shoes', 'boots', 'high']], ['bootsColour', 'Boot colour', names],
    ['gloves', 'Gloves', yes], ['glovesColour', 'Glove colour', names], ['glasses', 'Glasses', yes], ['earrings', 'Earrings', yes], ['earringsColour', 'Earring colour', names],
    ['pet', 'On shoulder', ['none', 'squirrel', 'rat', 'mouse', 'cat', 'parrot', 'owl', 'raven', 'bat', 'frog', 'toad', 'snake']],
    ['left', 'Left hand', held], ['right', 'Right hand', held], ['shield', 'Magic shield', yes], ['stone', 'Stone skin', yes],
  ];

  // Your own choices win over what the description said.
  const merge = (appearance) => ({ ...DEFAULTS, ...appearance?.look, ...appearance?.own });

  function draw(ctx, features) {
    if (typeof Art !== 'object') return paint(ctx, features);
    Art.sprite(ctx, (g) => paint(g, features), { x: -48, y: -82, w: 96, h: 90 });
  }
  function paint(ctx, features) {
    const f = { ...DEFAULTS, ...features };
    const tint = (name, other) => COLOURS[name] || other;
    const box = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    const oval = (x, y, rx, ry, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
    const dot = (x, y, r, c) => oval(x, y, r, r, c);
    const poly = (c, ...p) => {
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
      ctx.closePath(); ctx.fill();
    };
    const line = (c, width, ...p) => {
      ctx.strokeStyle = c; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
      ctx.stroke();
    };

    const skin = tint(f.skin, RACE_SKIN[f.race] || RACE_SKIN.human);
    const outfit = tint(f.outfitColour, COLOURS.purple);
    const hair = tint(f.hair, COLOURS.brown);
    const tall = { tiny: 0.7, small: 0.84, medium: 1, large: 1.14 }[f.size] || 1;
    const wide = { thin: 0.82, average: 1, stout: 1.28 }[f.build] || 1;
    const short = f.race === 'dwarf' || f.race === 'gnome';

    ctx.save();
    ctx.scale(tall * (f.race === 'troll' ? 1.15 : 1), tall * (short ? 0.82 : 1));

    // Cloak and long hair hang behind the body.
    if (f.cloak === 'yes') {
      const c = tint(f.cloakColour, COLOURS.red);
      poly(c, -9 * wide, -30, 9 * wide, -30, 17 * wide, -2, -17 * wide, -2);
      poly('rgba(0,0,0,.35)', -9 * wide, -30, 9 * wide, -30, 17 * wide, -2, -17 * wide, -2);
      line('rgba(0,0,0,.35)', 1, -12 * wide, -4, -8 * wide, -28);
      line('rgba(0,0,0,.35)', 1, 12 * wide, -4, 8 * wide, -28);
    }
    if (f.hairStyle === 'long') poly(hair, -8, -41, 8, -41, 11, -20, -11, -20);

    // Legs and feet.
    const legs = tint(f.legsColour, '#3a2e26');
    box(-6 * wide, -12, 4.5, 11, legs); box(6 * wide - 4.5, -12, 4.5, 11, legs);
    const boot = tint(f.bootsColour, '#33291f');
    for (const side of [-1, 1]) {
      const x = side < 0 ? -6 * wide : 6 * wide - 4.5;
      if (f.boots === 'none') { box(x, -2, 4.5, 2, skin); continue; }
      const h = f.boots === 'high' ? 11 : f.boots === 'boots' ? 6 : 3;
      box(x - 0.5, -h, 5.5, h, boot);
      box(x + (side < 0 ? -2.5 : 0.5), -3, 7, 3, boot);
    }

    // Clothes.
    const hem = f.outfit === 'robe' ? -5 : f.outfit === 'dress' ? -3 : -13;
    const flare = f.outfit === 'dress' ? 14 : f.outfit === 'robe' ? 11 : 9;
    if (f.boots === 'high' && f.outfit === 'robe') {
      // A robe parted at the front, so tall boots show.
      poly(outfit, -9 * wide, -29, 0, -29, -1.5, -14, -5 * wide, -5, -flare * wide, -5);
      poly(outfit, 9 * wide, -29, 0, -29, 1.5, -14, 5 * wide, -5, flare * wide, -5);
      poly(outfit, -8 * wide, -29, 8 * wide, -29, 8 * wide, -13, -8 * wide, -13);
    } else poly(outfit, -9 * wide, -29, 9 * wide, -29, flare * wide, hem, -flare * wide, hem);
    if (f.outfit === 'armour') { line('rgba(255,255,255,.4)', 1, -6 * wide, -25, 6 * wide, -25); line('rgba(255,255,255,.4)', 1, -6 * wide, -20, 6 * wide, -20); }
    box(-8.5 * wide, -17, 17 * wide, 2.5, '#5a3d22');
    box(-1.5, -17, 3, 2.5, COLOURS.gold);

    // Arms and hands.
    const hand = f.gloves === 'yes' ? tint(f.glovesColour, '#5a3d22') : skin;
    for (const side of [-1, 1]) {
      line(outfit, 4.5, side * 7.5 * wide, -27, side * 13 * wide, -18);
      dot(side * 13.5 * wide, -16.5, 2.6, hand);
    }

    // Head, ears and face.
    const ears = f.race === 'gremlin' ? 11 : f.race === 'elf' || f.race === 'orc' ? 4.5 : 0;
    for (const side of [-1, 1]) {
      if (ears) poly(skin, side * 6, -39, side * (7 + ears), -42 - ears / 3, side * 6, -34);
      else dot(side * 7.2, -36, 1.8, skin);
    }
    dot(0, -37, 7.5, skin);
    const eye = tint(f.eyes, '#111');
    for (const side of [-1, 1]) {
      oval(side * 3, -37.5, 2, 1.6, '#fff');
      dot(side * 3, -37.5, 1.2, eye);
      dot(side * 3, -37.5, 0.45, '#111');
    }
    line('rgba(0,0,0,.35)', 0.8, 0, -36, f.race === 'gremlin' ? 1.8 : 0.8, -34);
    line('rgba(0,0,0,.5)', 0.8, -2.5, -32.3, 0, -31.6, 2.5, -32.3);
    if (f.race === 'orc' || f.race === 'troll') { poly('#f4ecd8', -2.5, -32, -1.6, -34, -0.8, -32); poly('#f4ecd8', 2.5, -32, 1.6, -34, 0.8, -32); }

    if (f.beard !== 'none') {
      const c = tint(f.beardColour, hair), end = f.beard === 'long' ? -16 : -26;
      poly(c, -6, -34, -3, -32.5, 0, -33.5, 3, -32.5, 6, -34, 4, end + 4, 0, end, -4, end + 4);
    }
    if (f.hairStyle !== 'bald') {
      poly(hair, -8, -37, -7, -43, -3, -45.5, 3, -45.5, 7, -43, 8, -37, 5, -41, 0, -42.5, -5, -41);
      if (f.hairStyle === 'long') { line(hair, 2.6, -7, -40, -8.5, -26); line(hair, 2.6, 7, -40, 8.5, -26); }
    }
    if (f.glasses === 'yes') {
      ctx.strokeStyle = '#d8c060'; ctx.lineWidth = 0.7;
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(side * 3, -37.5, 2.6, 0, Math.PI * 2); ctx.stroke(); }
      line('#d8c060', 0.7, -0.5, -38, 0.5, -38);
    }
    if (f.earrings === 'yes') for (const side of [-1, 1]) dot(side * (ears ? 8 : 7.4), -32.8, 1.5, tint(f.earringsColour, COLOURS.gold));

    // Hats.
    const hatColour = tint(f.hatColour, outfit);
    if (f.hat === 'pointy') { poly(hatColour, -7.5, -43, 7.5, -43, 2, -58, 6, -60, -1, -59); oval(0, -42.8, 12, 2.6, hatColour); box(-7, -46, 14, 2, 'rgba(0,0,0,.3)'); }
    else if (f.hat === 'cap') { poly(hatColour, -8, -41, -6, -47, 6, -47, 8, -41); box(-10, -42, 20, 2, hatColour); }
    else if (f.hat === 'hood') poly(hatColour, -9, -31, -10, -43, 0, -49, 10, -43, 9, -31, 7, -41, 0, -44, -7, -41);
    else if (f.hat === 'helmet') { poly(tint(f.hatColour, '#aeb4c0'), -8.5, -39, -7, -46, 0, -49, 7, -46, 8.5, -39); box(-1, -40, 2, 6, tint(f.hatColour, '#aeb4c0')); }
    else if (f.hat === 'crown') poly(tint(f.hatColour, COLOURS.gold), -7, -42, -7, -50, -3.5, -45, 0, -51, 3.5, -45, 7, -50, 7, -42);

    // Things in hand. Their right hand is on our left.
    for (const [kind, side] of [[f.right, -1], [f.left, 1]]) {
      const x = side * 13.5 * wide, y = -16.5, steel = '#d8dde6', wood = '#8a6238';
      if (kind === 'none') continue;
      if (kind === 'staff') { line(wood, 2.2, x, 0, x, -46); dot(x, -48, 3.4, '#a8e0f4'); dot(x - 1, -49, 1, '#fff'); }
      else if (kind === 'wand') { line(wood, 1.6, x, y, x + side * 6, y - 11); dot(x + side * 6.5, y - 12, 1.8, COLOURS.gold); }
      else if (kind === 'sword') { line(steel, 2.6, x, y, x + side * 5, y - 22); line(wood, 2, x - 3, y - 2.5, x + 3, y - 3.5); }
      else if (kind === 'dagger') { line(steel, 2.2, x, y, x + side * 3, y - 10); line(wood, 1.6, x - 2.5, y - 1.5, x + 2.5, y - 2); }
      else if (kind === 'axe') { line(wood, 2, x, y + 6, x, y - 20); poly(steel, x, y - 21, x + side * 9, y - 24, x + side * 9, y - 12, x, y - 15); }
      else if (kind === 'mace') { line(wood, 2.2, x, y + 4, x, y - 14); dot(x, y - 17, 4.5, '#80848c'); }
      else if (kind === 'spear') { line(wood, 2, x, 0, x, -48); poly(steel, x - 3, -48, x, -57, x + 3, -48); }
      else if (kind === 'bow') { ctx.strokeStyle = wood; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x - side * 8, y - 2, 18, side < 0 ? Math.PI - 0.9 : -0.9, side < 0 ? Math.PI + 0.9 : 0.9); ctx.stroke(); line('#ddd', 0.6, x + side * 3, y - 16, x + side * 3, y + 12); }
      else if (kind === 'hook') { line('#80848c', 2.2, x, y + 3, x, y - 14, x + side * 4, y - 19, x + side * 8, y - 16, x + side * 7, y - 12); }
      else if (kind === 'shield') { poly('#8a6a3a', x - 7, y - 9, x + 7, y - 9, x + 6, y + 3, x, y + 9, x - 6, y + 3); dot(x, y - 2, 2.5, steel); }
      else box(x - 3, y - 6, 6, 6, '#9a8a6a');
      dot(x, y, 2.6, hand);
    }

    // Something riding on the shoulder.
    if (f.pet !== 'none') {
      const x = 11 * wide, y = -31;
      if (f.pet === 'snake') line('#5a8a3a', 2.4, -10, -27, -4, -31, 4, -29, x, y - 2, x + 4, y - 6);
      else {
        const c = { squirrel: '#a8582a', rat: '#8a8078', mouse: '#b0a498', cat: '#3a343a', parrot: '#2f9a44', owl: '#9a7a52', raven: '#22202a', bat: '#3a2c3a', frog: '#4a9a3a', toad: '#7a7a3a' }[f.pet] || '#888';
        if (f.pet === 'squirrel') { poly(c, x + 2, y + 2, x + 9, y - 1, x + 10, y - 10, x + 5, y - 13, x + 7, y - 6, x + 4, y - 2); }
        if (f.pet === 'bat') { poly(c, x - 8, y - 5, x, y - 3, x + 8, y - 5, x + 4, y + 1, x - 4, y + 1); }
        oval(x, y, 3.5, 3.8, c);
        dot(x - 0.5, y - 5, 2.8, c);
        dot(x - 1.5, y - 5.5, 0.6, '#fff');
        if (!['frog', 'toad', 'parrot', 'raven'].includes(f.pet)) { poly(c, x - 3, y - 6, x - 2.5, y - 10, x - 0.5, y - 7); poly(c, x + 2, y - 6, x + 1.5, y - 10, x - 0.5, y - 7); }
        if (f.pet === 'parrot' || f.pet === 'owl' || f.pet === 'raven') poly('#e0a030', x - 3, y - 5, x - 5.5, y - 4, x - 3, y - 3);
      }
    }

    if (f.stone === 'yes') [[-4, -23], [5, -20], [-5, -10], [4, -34]].forEach(([x, y]) => line('rgba(60,60,60,.7)', 0.7, x, y, x + 2, y + 2, x + 1, y + 4));
    if (f.skin === 'frost') [[-12, -46], [13, -42], [-15, -30]].forEach(([x, y]) => { line('#e8faff', 0.8, x - 2.5, y, x + 2.5, y); line('#e8faff', 0.8, x, y - 2.5, x, y + 2.5); });
    if (f.shield === 'yes') {
      poly('rgba(174,180,192,.85)', -28, -44, -20, -46, -19, -36, -23.5, -31, -28, -36);
      line('#f0f4fa', 0.8, -23.5, -43, -23.5, -34);
    }
    ctx.restore();
  }

  return { COLOURS, FEATURES, DEFAULTS, merge, draw };
})();
if (typeof module !== 'undefined') module.exports = Avatar;
