'use strict';
// The 2D room picture. Every figure is drawn here; no artwork files.
const Scene = (() => {
  const canvas = document.querySelector('#scene');
  let ctx = canvas.getContext('2d');
  let data = { things: [], exits: [] }, me = Avatar.merge(), room = null, hits = [], picked = null, onPick = () => {}, onExit = () => {};
  const COUNTERS = { shopcounter: 'shop counter', bankcounter: 'bank counter', crystalcounter: 'counter' };
  const BALANCE = /\b(?:balance|scales)\b/i;
  // Who another player is hitting (by name, in small letters), and the warning to write.
  let fighting = new Map(), warning = '';
  // Doors that have just been kicked, by name.
  const shaking = new Set();

  // Where everyone and everything stood last time, so that they stay there.
  let memory = { where: '', spots: new Map(), furniture: new Map() };

  const DOORS = { north: [0.5, 0], south: [0.5, 1], east: [1, 0.5], west: [0, 0.5],
    northeast: [1, 0], northwest: [0, 0], southeast: [1, 1], southwest: [0, 1] };

  const box = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const dot = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
  const poly = (c, ...p) => {
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.closePath(); ctx.fill();
  };

  // Things standing on (0,0). People and creatures are drawn by figures.js.
  const DRAW = {
    cloud: () => { [[-12, -18, 9], [0, -23, 12], [13, -18, 9], [-3, -15, 11], [8, -14, 9]].forEach(([x, y, r]) => dot(x, y, r, '#eef2f8')); [[-10, -24], [6, -30], [15, -14]].forEach(([x, y]) => { box(x - 1, y - 4, 2, 8, '#ffd45a'); box(x - 4, y - 1, 8, 2, '#ffd45a'); }); box(-6, -20, 3, 3, '#3a7ad8'); box(4, -20, 3, 3, '#3a7ad8'); },
    camel: () => { [-13, -6, 5, 11].forEach((x) => box(x, -16, 3, 16, '#a8824a')); box(-15, -27, 30, 12, '#c49a5a'); dot(-3, -28, 8, '#c49a5a'); poly('#c49a5a', 10, -22, 17, -42, 24, -40, 18, -18); dot(22, -40, 5, '#c49a5a'); dot(23, -41, 1.3, '#111'); },
    broom: () => { poly('#8a6238', -18, -8, 16, -26, 18, -23, -16, -5); poly('#d8b060', -16, -9, -30, -10, -28, 2, -14, -4); box(-18, -10, 3, 7, '#5a3d22'); },
    carpet: () => { poly('#8e3430', -22, -8, 12, -18, 24, -10, -10, 0); poly('#c9a23a', -13, -8, 9, -14, 15, -10, -7, -4); },
    scenery: () => { box(-2, -40, 4, 40, '#4a4a52'); box(-8, -48, 16, 10, '#6a6a74'); box(-5, -46, 10, 6, '#ffd45a'); box(-7, -2, 14, 2, '#4a4a52'); },
    weapon: () => { poly('#d8dde6', -14, -4, 8, -20, 11, -16, -10, -1); box(8, -22, 8, 4, '#8a6a3a'); },
    money: () => { [[-6, -4], [3, -3], [0, -9]].forEach(([x, y]) => { dot(x, y, 5, '#d8b23a'); dot(x, y, 2.5, '#f2d878'); }); },
    bag: () => { poly('#8a6a44', -12, 0, -10, -13, 10, -13, 12, 0); box(-5, -17, 10, 5, '#6a5034'); },
    clothing: () => { poly('#5f7fa8', -13, -14, -6, -18, 6, -18, 13, -14, 8, -9, 7, -11, 7, 0, -7, 0, -7, -11, -8, -9); },
    jewel: () => { ctx.strokeStyle = '#e8c860'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -8, 6, 0, Math.PI * 2); ctx.stroke(); dot(0, -15, 3, '#6fd0e8'); },
    corpse: () => { box(-16, -7, 26, 7, '#8a7a72'); dot(13, -5, 5, '#c9b0a0'); box(10, -7, 2, 2, '#111'); },
    item: () => { box(-9, -14, 18, 14, '#9a8a6a'); box(-9, -14, 18, 3, '#b8a882'); },
    balance: () => {
      box(-9, -3, 18, 3, '#8a6a2a'); box(-1.4, -26, 2.8, 24, '#c9a23a'); box(-15, -25, 30, 2.2, '#e8c050'); dot(0, -28, 2.6, '#ffd45a');
      for (const x of [-13, 13]) { ctx.strokeStyle = '#c9a23a'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x - 6, -13); ctx.lineTo(x, -24); ctx.lineTo(x + 6, -13); ctx.stroke(); poly('#e8c050', x - 7, -13, x + 7, -13, x + 3, -9, x - 3, -9); }
    },
    fish: (seed, name) => {
      const body = /rotten/i.test(name) ? '#8a9a6a' : '#8aa8b8';
      poly(body, -14, -7, -6, -13, 6, -12, 12, -7, 6, -2, -6, -2); poly(body, 10, -7, 17, -13, 16, -1);
      poly('rgba(255,255,255,.35)', -10, -6, -3, -4, 7, -5, 4, -3, -5, -3); dot(-9, -8, 1.7, '#f4f4e8'); dot(-9, -8, 0.8, '#111');
      if (/rotten/i.test(name)) { ctx.strokeStyle = 'rgba(160,190,90,.7)'; ctx.lineWidth = 1.2; for (const x of [-4, 4]) { ctx.beginPath(); ctx.moveTo(x, -16); ctx.bezierCurveTo(x - 4, -20, x + 4, -22, x, -27); ctx.stroke(); } }
    },
    paper: () => { poly('#f0ead8', -10, -2, -8, -17, 9, -18, 11, -3); poly('#d8d0b8', 9, -18, 4, -13, 10.5, -12); [-13, -10, -7].forEach((y) => box(-5, y, 11, 1.1, '#6a6458')); },
    cloth: () => { poly('#d8d0c0', -13, -3, -2, -11, 0, -8, -10, 0); poly('#c8c0ae', -4, -1, 10, -12, 13, -9, 0, 0); poly('#e4ddcd', -1, -5, 3, -9, 14, -3, 10, -1); },
    geraniums: () => { poly('#b0603a', -10, -15, 10, -15, 7, 0, -7, 0); box(-12, -18, 24, 4, '#c87048'); for (const [x, y] of [[-8, -24], [0, -28], [8, -23], [-3, -21], [5, -20]]) { dot(x, y, 4.5, '#4a7a34'); dot(x, y - 1, 2.6, '#e8648a'); } },
    pedestal: () => { box(-13, -5, 26, 5, '#c8c0ae'); box(-8, -30, 16, 25, '#d8d2c2'); box(-13, -35, 26, 6, '#e4ded0'); for (const [x, y] of [[-4, -24], [3, -18], [-1, -11], [4, -28], [-5, -15]]) dot(x, y, 2.1, '#2a54a0'); },
  };

  // Things most often seen lying about.
  Object.assign(DRAW, {
    mug: (seed, name) => {
      const mugs = /\bmugs\b/i.test(name) ? [-9, 7] : [-1];
      for (const x of mugs) {
        ctx.strokeStyle = '#b86a42'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(x + 7, -8, 4, -Math.PI / 2, Math.PI / 2); ctx.stroke();
        box(x - 7, -15, 14, 15, '#c87850'); box(x - 7, -15, 14, 3, '#d89068');
        if (/coffee|tea|klatchian/i.test(name)) { box(x - 5.5, -15, 11, 2, '#3a2012'); dot(x - 1, -20, 2.2, 'rgba(230,230,235,.5)'); dot(x + 2, -25, 2.8, 'rgba(230,230,235,.3)'); }
      }
    },
    bucket: () => {
      ctx.strokeStyle = '#8a8e96'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -18, 11, Math.PI, 0); ctx.stroke();
      poly('#9aa0aa', -12, -18, 12, -18, 8, 0, -8, 0); box(-13, -20, 26, 3, '#c0c6d0'); box(-9, -5, 18, 2, '#6a707a'); box(-7, -16, 3, 11, 'rgba(255,255,255,.3)');
    },
    butt: () => { poly('#eee8da', -11, -3, 4, -7, 6, -3, -9, 1); poly('#c89048', 4, -7, 11, -9, 13, -5, 6, -3); dot(-11, -1, 2.2, '#4a4440'); dot(-11.5, -1.5, 0.9, '#d8601c'); dot(-13, -8, 2, 'rgba(200,200,210,.4)'); dot(-12, -13, 2.8, 'rgba(200,200,210,.25)'); },
    shard: () => { poly('rgba(160,220,235,.85)', -9, -2, -2, -20, 4, -7, 9, 0); poly('rgba(220,245,255,.9)', -2, -20, 1, -8, -6, -5); poly('rgba(160,220,235,.7)', 7, -3, 14, -11, 13, -1); },
    feather: () => { poly('#e8e2d4', -13, -2, -8, -10, 3, -17, 14, -18, 9, -10, -2, -3); ctx.strokeStyle = '#8a7a60'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-17, 0); ctx.quadraticCurveTo(-2, -8, 14, -18); ctx.stroke(); for (const x of [-6, -1, 4]) { ctx.beginPath(); ctx.moveTo(x, -x * 0.5 - 10); ctx.lineTo(x + 2, -x * 0.5 - 6); ctx.stroke(); } },
    ladder: () => { poly('#8a6238', -14, 0, -5, -38, -2, -38, -10, 0); poly('#7a5230', 14, 0, 5, -38, 2, -38, 10, 0); box(-7, -40, 14, 4, '#a07a46'); for (const [y, half] of [[-30, 7], [-20, 9], [-10, 11]]) box(-half, y, half * 2, 3, '#a07a46'); },
    cutlass: () => { ctx.fillStyle = '#d8dde6'; ctx.beginPath(); ctx.moveTo(-7, -10); ctx.quadraticCurveTo(8, -26, 20, -27); ctx.quadraticCurveTo(12, -14, -4, -5); ctx.closePath(); ctx.fill(); poly('#c9a23a', -10, -15, -6, -16, 1, -3, -3, -1); poly('#5a3d22', -16, -3, -8, -10, -5, -6, -13, 1); },
    rapier: () => { poly('#dfe4ee', -8, -9, 21, -30, 22, -29, -6, -6); ctx.strokeStyle = '#c9a23a'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(-9, -7, 5.5, 0, Math.PI * 2); ctx.stroke(); poly('#5a3d22', -18, -2, -12, -7, -10, -4, -16, 1); },
    trousers: (seed, name) => {
      const c = /black/i.test(name) ? '#2e2c34' : /leather/i.test(name) ? '#8a5a30' : /blue/i.test(name) ? '#3a5a8a' : '#7a6a4a';
      poly(c, -10, -24, 10, -24, 14, 0, 4, 0, 0, -14, -4, 0, -14, 0); box(-10, -24, 20, 3.5, '#4a3018'); box(-2, -24, 4, 3.5, '#e8c050');
      if (/torn/i.test(name)) { poly('#8a6a44', 5, -3, 7, -9, 9, -3); poly('#8a6a44', -11, -2, -9, -7, -7, -2); }
    },
    boots: (seed, name) => {
      const c = /black/i.test(name) ? '#2a2830' : '#7a4a28', top = /boot/i.test(name) ? -20 : -10;
      for (const x of [-11, 3]) { poly(c, x, top, x + 7, top, x + 7, -7, x + 13, -5, x + 13, 0, x, 0); box(x, -2, 13, 2, '#1c140c'); box(x, top, 7, 2, '#c89a60'); }
    },
    head: () => { ctx.fillStyle = '#7a2a2a'; ctx.beginPath(); ctx.ellipse(1, -2, 13, 4, 0, 0, Math.PI * 2); ctx.fill(); dot(0, -11, 10, '#d8b094'); poly('#5a3a24', -10, -12, -8, -22, 2, -23, 10, -17, 4, -18, -4, -16); ctx.strokeStyle = '#3a2018'; ctx.lineWidth = 1.2; for (const x of [-4, 4]) for (const d of [-1.6, 1.6]) { ctx.beginPath(); ctx.moveTo(x - 1.8, -11 - d); ctx.lineTo(x + 1.8, -11 + d); ctx.stroke(); } box(-3, -5.5, 6, 1.4, '#3a2018'); },
    clock: () => { box(-9, -34, 18, 34, '#6a4428'); box(-12, -3, 24, 3, '#4a3018'); box(-6, -24, 12, 17, '#3a2412'); box(-1, -23, 2, 11, '#e8c050'); dot(0, -12, 3.6, '#e8c050'); dot(0, -41, 13, '#8a6238'); dot(0, -41, 10, '#f4ecd8'); for (let a = 0; a < 12; a++) dot(Math.cos(a * Math.PI / 6) * 7.8, -41 + Math.sin(a * Math.PI / 6) * 7.8, 0.8, '#3a2a18'); ctx.strokeStyle = '#201408'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -48); ctx.lineTo(0, -41); ctx.lineTo(5, -38); ctx.stroke(); },
    plaque: (seed, name) => {
      const [metal, shine] = /silver|steel/i.test(name) ? ['#9aa2b0', '#d8dee8'] : /gold|brass/i.test(name) ? ['#c9a23a', '#f2d878'] : ['#9a6a34', '#d8a860'];
      post(20); box(-16, -40, 32, 22, metal); box(-14, -38, 28, 18, shine); box(-12.5, -36.5, 25, 15, metal);
      for (const y of [-33, -29, -25]) box(-9, y, y === -25 ? 11 : 18, 1.6, shine);
      for (const x of [-14, 14]) for (const y of [-38, -20]) dot(x, y, 1, '#4a3418');
    },
  });

  // Furniture and fittings have their own pictures; the first one named wins.
  const post = (h) => box(-2, -h, 4, h, '#5a3d22');
  Object.assign(DRAW, {
    hogswatch: () => {
      box(-4, -8, 8, 8, '#5a3d22');
      [[-8, 20], [-19, 16], [-30, 12]].forEach(([y, half], i) => poly(['#2f6a34', '#387a3c', '#438a46'][i], -half, y, 0, y - 20, half, y));
      [[-11, -12, '#e04040'], [8, -15, '#ffd45a'], [-4, -22, '#60a0ff'], [9, -27, '#e04040'], [-7, -33, '#ffd45a'], [2, -38, '#c070e0']].forEach(([x, y, col]) => dot(x, y, 2.4, col));
      poly('#ffe070', 0, -58, 2, -52, 8, -51, 3, -47, 5, -41, 0, -45, -5, -41, -3, -47, -8, -51, -2, -52);
    },
    bench: () => { box(-19, -22, 38, 6, '#8a6238'); box(-19, -13, 38, 6, '#7a5230'); box(-16, -7, 4, 7, '#333'); box(12, -7, 4, 7, '#333'); },
    sign: () => { post(26); box(-15, -40, 30, 17, '#c9a86a'); box(-11, -35, 22, 2, '#4a3010'); box(-11, -29, 16, 2, '#4a3010'); },
    notice: () => { box(-11, -34, 22, 30, '#8a6238'); box(-8, -31, 16, 24, '#f0e8d0'); [-27, -22, -17, -12].forEach((y) => box(-5, y, 10, 1.5, '#555')); dot(0, -31, 2, '#b8302a'); },
    pole: () => { box(-2, -46, 4, 46, '#8a6238'); dot(0, -46, 3, '#a07a46'); box(1, -36, 13, 11, '#c8d87a'); box(3, -33, 8, 1.5, '#555'); box(3, -29, 6, 1.5, '#555'); },
    stall: () => { box(-18, -14, 36, 14, '#7a5230'); box(-19, -36, 3, 24, '#5a3d22'); box(16, -36, 3, 24, '#5a3d22'); for (let i = 0; i < 5; i++) box(-22 + i * 9, -44, 9, 11, i % 2 ? '#e8e0c8' : '#b8403a'); [['#d86a2a', -9], ['#7aa040', 0], ['#d8c040', 9]].forEach(([c, x]) => dot(x, -16, 4, c)); },
    statue: () => { box(-12, -9, 24, 9, '#77777e'); box(-6, -30, 12, 21, '#c9a23a'); dot(0, -36, 7, '#dbb84e'); poly('#c9a23a', -6, -28, -14, -18, -6, -20); poly('#c9a23a', 6, -28, 14, -40, 6, -22); },
    lamp: () => { box(-2, -40, 4, 40, '#4a4a52'); box(-8, -48, 16, 10, '#6a6a74'); box(-5, -46, 10, 6, '#ffd45a'); box(-7, -2, 14, 2, '#4a4a52'); },
    lantern: () => { dot(0, -18, 18, 'rgba(255,212,90,.2)'); box(-7, -28, 14, 20, '#b08a3a'); box(-5, -25, 10, 14, '#ffd45a'); box(-9, -31, 18, 4, '#7a5a20'); box(-9, -8, 18, 4, '#7a5a20'); ctx.strokeStyle = '#7a5a20'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -31, 6, Math.PI, 0); ctx.stroke(); },
    brazier: (seed, name) => { box(-10, -14, 3, 14, '#333'); box(7, -14, 3, 14, '#333'); poly('#4a4a52', -15, -26, 15, -26, 9, -12, -9, -12); if (/unlit|cold/i.test(name)) box(-11, -28, 22, 3, '#222'); else { poly('#e0641c', -10, -26, -4, -42, 0, -32, 5, -46, 10, -26); poly('#ffd45a', -4, -26, 0, -37, 4, -26); } },
    table: () => { box(-18, -20, 36, 5, '#8a6238'); box(-15, -15, 4, 15, '#5a3d22'); box(11, -15, 4, 15, '#5a3d22'); box(-4, -26, 8, 6, '#d8d0b8'); },
    chair: () => { box(-9, -36, 4, 36, '#5a3d22'); box(-9, -34, 16, 5, '#7a5230'); box(-9, -18, 20, 5, '#8a6238'); box(8, -14, 3, 14, '#5a3d22'); },
    door: () => { box(-14, -44, 28, 44, '#4a3220'); box(-11, -41, 22, 41, '#8a5a30'); box(-1, -41, 2, 41, '#5a3d22'); dot(6, -20, 2, '#e8c860'); },
    fountain: () => { poly('#8d8d94', -20, -10, 20, -10, 15, 0, -15, 0); box(-16, -11, 32, 3, '#6aaed0'); box(-3, -28, 6, 18, '#9d9da4'); dot(0, -30, 6, '#9fd0e8'); dot(-9, -20, 2, '#cfe8f4'); dot(9, -20, 2, '#cfe8f4'); },
    tree: () => { box(-4, -18, 8, 18, '#5a3d22'); dot(0, -30, 15, '#2f5a2a'); dot(-10, -22, 10, '#376a30'); dot(10, -22, 10, '#376a30'); dot(0, -39, 9, '#43783a'); },
    barrel: () => { box(-11, -28, 22, 28, '#8a5a30'); box(-12, -22, 24, 3, '#444'); box(-12, -8, 24, 3, '#444'); dot(0, -28, 10, '#a06a38'); },
    altar: () => { box(-20, -20, 40, 20, '#9a9aa2'); box(-23, -25, 46, 6, '#b9b9c0'); box(-6, -25, 12, 18, '#7a2a34'); [-15, 15].forEach((x) => { box(x - 1.5, -35, 3, 10, '#e8d8c0'); dot(x, -38, 3, '#ffb02a'); }); },
    shelf: () => { box(-16, -40, 32, 40, '#4a3220'); [-38, -26, -14].forEach((y, r) => { [-13, -6, 1, 8].forEach((x, i) => box(x, y, 5, 9, ['#7a3a34', '#3a5a7a', '#5a6a3a', '#a08a4a'][(i + r) % 4])); box(-16, y + 9, 32, 2, '#8a6238'); }); },
    counter: () => { box(-20, -20, 40, 20, '#8a5a30'); box(-22, -24, 44, 5, '#b07a44'); },
    fireplace: () => { box(-20, -34, 40, 34, '#6a6a72'); box(-13, -26, 26, 26, '#1c130c'); poly('#e0641c', -9, 0, -4, -16, 0, -7, 4, -20, 9, 0); poly('#ffd45a', -4, 0, 0, -10, 4, 0); },
    well: () => { box(-14, -15, 28, 15, '#8d8d94'); dot(0, -15, 11, '#1c2a34'); box(-13, -38, 3, 25, '#5a3d22'); box(10, -38, 3, 25, '#5a3d22'); poly('#8a4a32', -17, -36, 0, -48, 17, -36); },
    cart: () => { box(-19, -22, 34, 13, '#8a6238'); box(15, -17, 12, 3, '#5a3d22'); [-10, 8].forEach((x) => { dot(x, -7, 7, '#3a2a18'); dot(x, -7, 2.5, '#a07a46'); }); },
    abacus: () => { box(-17, -30, 34, 28, '#c9a23a'); box(-14, -27, 28, 22, '#3a2a18'); [-23, -17, -11].forEach((y, r) => { box(-14, y, 28, 1, '#aaa'); [0, 1, 2, 3].forEach((i) => dot(-10 + i * 5 + (i > r ? 7 : 0), y, 2.6, '#5fae4a')); }); dot(0, -34, 3, '#7ad860'); },
  });
  // Wizards' portals take their look from their name.
  DRAW.portal = (seed, name, t = {}) => {
    const low = name.toLowerCase();
    const frame = /bone/.test(low) ? '#e8e0c8' : /bronze/.test(low) ? '#b07a34' : /octiron/.test(low) ? '#3a3448' : /stone/.test(low) ? '#8d8d94' : /fur/.test(low) ? '#7a5a40' : /mesh|wire/.test(low) ? '#9aa4b0' : '#8a5a30';
    const arch = (colour, x, top) => { ctx.fillStyle = colour; ctx.beginPath(); ctx.moveTo(-x, 0); ctx.lineTo(-x, top + x); ctx.arc(0, top + x, x, Math.PI, 0); ctx.lineTo(x, 0); ctx.fill(); };
    const flame = (x, y, s) => { poly('#e0481c', x - 5 * s, y, x - 2 * s, y - 12 * s, x, y - 5 * s, x + 2 * s, y - 15 * s, x + 5 * s, y); poly('#ffd45a', x - 2 * s, y, x, y - 8 * s, x + 2 * s, y); };
    if (t.state === 'forming') {
      ctx.strokeStyle = '#ff5a4a'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-14, -30); ctx.arc(0, -30, 14, Math.PI, 0); ctx.lineTo(14, 0); ctx.stroke(); ctx.setLineDash([]);
      dot(-14, -12, 2, '#7ad860'); dot(10, -40, 2.5, '#7ad860');
      return;
    }
    if (t.burning) { dot(0, -24, 40, 'rgba(255,90,20,.22)'); dot(0, -24, 30, 'rgba(255,150,30,.3)'); }
    arch(frame, 17, -48); arch('#160f1c', 13, -44);
    if (t.state === 'open') {
      ['#5a2a8a', '#7a48c0', '#a878e8', '#e0ccff'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, -20, 11 - i * 3, 18 - i * 5, 0, 0, Math.PI * 2); ctx.fill(); });
    } else if (/mesh|wire/.test(low)) {
      for (let x = -12; x <= 12; x += 5) box(x, -36, 1, 36, frame);
      for (let y = -34; y < 0; y += 5) box(-13, y, 26, 1, frame);
    } else {
      arch(frame, 12, -42); box(-0.5, -40, 1, 40, 'rgba(0,0,0,.35)'); dot(6, -18, 2, '#e8c860');
      if (/fur/.test(low)) for (let i = 0; i < 14; i++) box(-10 + (i * 7) % 20, -36 + (i * 11) % 34, 2, 4, '#4a3426');
    }
    if (t.burning) [[-18, -1, 2], [-17, -18, 1.4], [-15, -34, 1.5], [-9, -44, 1.6], [0, -48, 1.5], [9, -44, 1.7], [15, -34, 1.4], [17, -18, 1.5], [18, -1, 2], [-7, -1, 1.2], [7, -1, 1.3]].forEach(([x, y, s]) => flame(x, y, s));
  };
  Object.assign(DRAW, {
    // A torch burnt down to a charred head, unless it is said to be alight.
    torch: (seed, name) => {
      poly('#7a5230', -2.5, -30, 2.5, -30, 1.5, 0, -1.5, 0); box(-4, -34, 8, 6, '#4a3a2a');
      if (/\b(lit|burning|flaming|flickering)\b/i.test(name)) { dot(0, -40, 13, 'rgba(255,170,60,.25)'); poly('#e0641c', -5, -34, -2, -47, 0, -39, 3, -50, 5, -34); poly('#ffd45a', -2, -34, 0, -42, 2, -34); }
      else { poly('#1e1a18', -5, -34, -4, -41, -1, -37, 1, -43, 3, -38, 5, -40, 5, -34); dot(-1, -36, 1.2, '#c8481c'); dot(3, -35, 0.9, '#c8481c'); dot(1, -48, 2.5, 'rgba(180,180,190,.45)'); dot(3, -53, 3.5, 'rgba(180,180,190,.3)'); }
    },
    packet: (seed, name) => {
      const s = /tiny|small/i.test(name) ? 0.7 : /large|big/i.test(name) ? 1.3 : 1;
      poly('#d8c8a0', -12 * s, 0, -11 * s, -13 * s, 11 * s, -14 * s, 12 * s, -1);
      poly('#e8dcb8', -11 * s, -13 * s, 11 * s, -14 * s, 0, -6 * s);
      box(-1, -13 * s, 2, 13 * s, '#8a6238'); box(-11 * s, -7 * s, 23 * s, 1.6, '#8a6238'); dot(0, -6.5 * s, 2.2, '#a8303a');
    },
    sprig: () => {
      poly('#6a5a30', -1.5, -2, -0.5, -22, 1, -22, 1.5, -2);
      [[-8, -9, -0.6], [8, -11, 0.6], [-9, -18, -0.9], [8, -20, 0.9], [-4, -24, -0.3], [4, -25, 0.3]].forEach(([x, y, turn]) => { ctx.fillStyle = '#5c9444'; ctx.beginPath(); ctx.ellipse(x, y, 7, 2.6, turn, 0, Math.PI * 2); ctx.fill(); });
      [[-3, -14], [3, -15], [0, -20], [2, -8]].forEach(([x, y]) => { dot(x, y, 2.6, '#f4f4e8'); dot(x - 0.8, y - 0.8, 0.9, '#fff'); });
      poly('#b8303a', -5, -2, 0, -5, 5, -2, 0, -1);
    },
    // Bony fingers thrust up out of broken earth.
    hands: () => {
      ctx.fillStyle = '#4a3420'; ctx.beginPath(); ctx.ellipse(0, -2, 24, 6, 0, 0, Math.PI * 2); ctx.fill();
      for (const [x, tall, lean] of [[-14, 20, -4], [1, 30, 1], [15, 22, 5]]) {
        poly('#b8b49a', x - 3, -2, x + lean - 2.5, -tall, x + lean + 2.5, -tall, x + 3, -2);
        dot(x + lean, -tall - 2, 4.5, '#cfcab0');
        for (const [dx, up] of [[-6, 8], [-2, 11], [3, 10], [7, 5]]) poly('#cfcab0', x + lean + dx * 0.4 - 1.2, -tall - 3, x + lean + dx - 0.8, -tall - 3 - up, x + lean + dx + 1, -tall - 2 - up, x + lean + dx * 0.4 + 1.2, -tall - 2);
      }
      [[-19, -3], [-6, -1], [9, -2], [20, -3]].forEach(([x, y]) => dot(x, y, 2.5, '#6a4a2a'));
    },
  });
  // Two posts and a board with holes for a head and two hands.
  DRAW.pillory = () => {
    box(-18, -30, 4, 30, '#5a3d22'); box(14, -30, 4, 30, '#5a3d22'); box(-22, -40, 44, 14, '#8a6238'); box(-22, -34, 44, 1.5, '#3a2814');
    dot(0, -33, 5, '#1c130c'); dot(-13, -33, 2.5, '#1c130c'); dot(13, -33, 2.5, '#1c130c'); box(-20, -1, 40, 4, '#3a2814');
  };
  // Things hung up or nailed to a wall, which the game's sentence makes look like somebody.
  Object.assign(DRAW, {
    lanterns: () => { ctx.strokeStyle = '#3a2814'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-30, -46); ctx.quadraticCurveTo(0, -30, 30, -46); ctx.stroke(); [[-20, -40], [-7, -36], [7, -36], [20, -40]].forEach(([x, y], i) => { dot(x, y + 7, 9, 'rgba(255,190,90,.25)'); box(x - 4, y + 1, 8, 12, i % 2 ? '#c8382a' : '#e8a830'); box(x - 3, y, 6, 2, '#2a1c10'); box(x - 3, y + 12, 6, 2, '#2a1c10'); }); },
    plate: () => { box(-13, -30, 26, 15, '#2c3a6a'); box(-11, -28, 22, 11, '#e8e4d4'); box(-7, -26, 3, 7, '#2c3a6a'); box(-1, -26, 6, 2, '#2c3a6a'); box(3, -26, 2, 7, '#2c3a6a'); dot(-11, -22.5, 1, '#888'); dot(11, -22.5, 1, '#888'); },
    hatsign: (seed, name) => { const c = /red/i.test(name) ? '#b8302a' : /blue/i.test(name) ? '#2c4a8a' : '#4a3a5a'; box(-18, -48, 30, 3, '#3a3a42'); box(-18, -52, 3, 14, '#3a3a42'); box(2, -45, 1.5, 9, '#3a3a42'); box(-9, -36, 22, 14, c); box(-14, -23, 32, 4, c); box(-9, -27, 22, 3, '#e8c050'); },
  });
  const HUNG_UP = [['plate', /\bnumberplate\b/i], ['lanterns', /\blanterns\b/i], ['hatsign', /\bhat$/i], ['notice', /\bposter$/i]];
  // Clothes and blades that have pictures of their own.
  const WARES = [['trousers', /trousers?\b|breeches|pantaloons/i], ['boots', /\bboots?\b|\bshoes?\b/i], ['cutlass', /cutlass|scimitar|sabre/i], ['rapier', /rapier/i]];
  const FIXTURES = [...WARES, ['mug', /\bmugs?\b/], ['bucket', /bucket/], ['butt', /cigarette butt|cigar butt/], ['shard', /\bshard/], ['feather', /feather$/], ['ladder', /ladder/],
    ['tortoise', /(?:tortoise|turtle)s?$/], ['head', /^(?:severed )?head of\b/], ['clock', /clock\b/], ['plaque', /plaque/], ['geraniums', /geranium|flower ?pot|planter/], ['pedestal', /pedestal/], ['paper', /handbill|leaflet/], ['hogswatch', /hogswatch tree/], ['torch', /\btorch(es)?\b/], ['packet', /\bpackets?\b|\bparcels?\b(?! counter)/], ['sprig', /\bsprig\b|mistletoe|\bholly\b/], ['hands', /dead hands/], ['pillory', /pillory/], ['bench', /bench/], ['sign', /sign|notice ?board|\bboard\b/], ['notice', /notice|\bnote\b|poster/], ['pole', /\bpole\b/], ['stall', /stall|\bbooth\b/],
    ['statue', /statue/], ['lantern', /lantern/], ['lamp', /\blamp|streetlight/], ['brazier', /brazier/], ['table', /\btable|\bdesk/], ['chair', /chair/], ['door', /\bdoor/],
    ['fountain', /fountain/], ['tree', /\btree|\bbush/], ['barrel', /barrel/], ['altar', /altar/], ['shelf', /shelf|bookcase/], ['counter', /counter/],
    ['fireplace', /fireplace/], ['well', /\bwell\b(?!-)/], ['cart', /\bcart\b/], ['abacus', /abacus/]];
  function picture(t) {
    if (t.kind !== 'player' && BALANCE.test(t.name)) return 'balance';
    const hung = (t.kind === 'person' || t.kind === 'scenery') && HUNG_UP.find(([, re]) => re.test(t.name));
    if (hung) return hung[0];
    if (t.kind === 'clothing' || t.kind === 'weapon') return WARES.find(([, re]) => re.test(t.name))?.[0] || t.kind;
    if (t.kind === 'item' && /\bsoldier$/i.test(t.name)) return 'guard';
    if (t.kind !== 'scenery' && t.kind !== 'item') return t.kind;
    const low = t.name.toLowerCase();
    let best = t.kind, at = Infinity;
    for (const [figure, re] of FIXTURES) {
      const i = low.search(re);
      if (i >= 0 && i < at) { best = figure; at = i; }
    }
    return best;
  }

  // Chalked flat on the floor, round where you stand; in octarine while the magic is in it.
  function octogram(state, w, h) {
    const glowing = state === 'glowing', r = Math.min(w * 0.3, h * 0.42);
    ctx.save(); ctx.translate(w / 2, h * 0.66); ctx.scale(1, 0.55);
    if (glowing) { ctx.fillStyle = 'rgba(120,60,200,.28)'; ctx.beginPath(); ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2); ctx.fill(); }
    const at = (k) => [r * Math.sin(k * Math.PI / 4), -r * Math.cos(k * Math.PI / 4)];
    const trace = (colour, width, blur = 0) => {
      ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.shadowColor = colour; ctx.shadowBlur = blur;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); [0, 3, 6, 1, 4, 7, 2, 5].forEach((k, i) => (i ? ctx.lineTo(...at(k)) : ctx.moveTo(...at(k)))); ctx.closePath(); ctx.stroke();
    };
    if (glowing) { trace('#c884ff', 6, 16); trace('#8cffb0', 2.4, 8); }
    else trace('rgba(244,240,225,.78)', 2.6);
    ctx.restore();
  }

  function text(s, x, y, colour, max) {
    ctx.font = '11px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
    while (s.length > 4 && ctx.measureText(s).width > max) s = s.slice(0, -2) + '…';
    const w = ctx.measureText(s).width;
    box(x - w / 2 - 3, y - 10, w + 6, 14, 'rgba(0,0,0,.65)');
    ctx.fillStyle = colour; ctx.fillText(s, x, y);
  }

  function place(kind, x, y, scale, seed, name = '', thing = undefined) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 0, 15 * scale, 5 * scale, 0, 0, Math.PI * 2); ctx.fill();
    ctx.scale(scale, scale);
    if (!Figures.draw(ctx, kind, seed, name)) {
      const screen = ctx;
      Art.sprite(screen, (g) => { ctx = g; (DRAW[kind] || DRAW.item)(seed, name, thing); }, { x: -40, y: -72, w: 80, h: 80 });
      ctx = screen;
    }
    ctx.restore();
  }

  const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

  function draw() {
    const holder = canvas.parentElement, ratio = window.devicePixelRatio || 1;
    const w = holder.clientWidth, h = holder.clientHeight;
    if (!w || !h) return;
    canvas.width = w * ratio; canvas.height = h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    hits = [];

    // Exits, walls, doors and you have fixed places. People and things are fitted round
    // them first, and the furniture from the description takes what is left.
    const taken = [], signs = [];
    const walls = (room?.doors || []).filter((d) => Scenery.facadeRect(d.exit, w, h));
    for (const door of walls) taken.push(Scenery.facadeRect(door.exit, w, h));
    // Doorways sit next to their exit signs: where the game has a door, and in every wall.
    const doorways = [...new Set([...Object.keys(data.doors || {}), ...walls.map((d) => d.exit)])]
      .filter((exit) => DOORS[exit] && data.exits.includes(exit))
      .map((exit) => {
        const [fx, fy] = DOORS[exit];
        const x = Math.max(24, Math.min(w - 24, fx * w)) - 19;
        const y = fy === 0 ? 24 : fy === 1 ? h - 64 : h / 2 - 56;
        return { exit, state: data.doors?.[exit] || 'none', box: { x, y, w: 38, h: 40 } };
      });
    for (const { box: b } of doorways) taken.push({ x: b.x - 4, y: b.y - 4, w: b.w + 8, h: b.h + 4 });
    let extra = 0;
    const dw = 70, dh = 20;
    for (const exit of data.exits) {
      const at = DOORS[exit];
      const x = at ? Math.max(dw / 2, Math.min(w - dw / 2, at[0] * w)) : 45 + extra++ * 76;
      const y = at ? Math.max(dh / 2, Math.min(h - dh / 2, at[1] * h)) : h - 36;
      signs.push({ x, y, exit });
      taken.push({ x: x - dw / 2, y: y - dh / 2, w: dw, h: dh });
    }
    const you = { x: w / 2, y: h * 0.68 };
    taken.push({ x: you.x - 34, y: you.y - 60, w: 68, h: 76 });

    const found = Scenery.pick(room, data.desc || '');
    // A new room, new exits or a resized panel starts the layout afresh.
    const where = `${room?.name}|${data.exits}|${w}x${h}`;
    if (where !== memory.where) memory = { where, spots: new Map(), furniture: new Map() };
    const clear = [...taken, ...Scenery.fixtures(found, w, h)];
    const standing = data.things.filter((t) => !t.ground), lying = data.things.filter((t) => t.ground);
    const split = h * 0.72, top = Scenery.wall(found);
    const key = (t) => `${t.ground}|${t.name}`;
    const furniture = [...memory.furniture.values()].map((p) => p.box);
    const groups = [
      [standing, top, lying.length ? split : h - 4],
      [lying, standing.length ? split : Math.max(top, h * 0.45), h - 4],
    ].map(([items, from, to]) => {
      // The other group's places are not up for grabs either.
      const others = data.things.filter((t) => !items.includes(t)).map((t) => memory.spots.get(key(t))?.box).filter(Boolean);
      const plan = Scenery.settle(items.map(key), w, from, to, clear, memory.spots, [...others, ...furniture], Scenery.soft(found, w, h));
      plan.spots.forEach((spot, i) => {
        if (!spot) return;
        memory.spots.set(key(items[i]), spot);
        if (!clear.includes(spot.box)) clear.push(spot.box);
      });
      if (plan.more) clear.push(plan.more.box);
      return [items, plan];
    });
    // Those who have left give up their places.
    const here = new Set(data.things.map(key));
    for (const old of memory.spots.keys()) if (!here.has(old)) memory.spots.delete(old);
    for (const [, plan] of groups) for (const spot of [...plan.spots, plan.more]) if (spot) taken.push(spot.box);

    // Streets and paths lead towards the exits.
    const ends = data.exits.filter((e) => DOORS[e]).map((e) => [DOORS[e][0] * w, DOORS[e][1] * h]);
    const { outside, placed } = Scenery.draw(ctx, room, data.desc || '', w, h, ends, data.weather, taken, memory.furniture);
    memory.furniture = new Map(placed.map((p) => [p.key, Object.assign([p.x, p.y], { box: p.box })]));
    if (data.octogram) octogram(data.octogram, w, h);
    // A jeweller's balance sits on the counter rather than standing on the floor.
    const counter = placed.find((p) => p.prop === 'crystalcounter');
    if (counter) for (const [items, plan] of groups) plan.spots.forEach((spot, i) => {
      if (spot && BALANCE.test(items[i].name)) plan.spots[i] = { ...spot, x: counter.x + 24, y: counter.y - 24 };
    });
    // Counters can be clicked like anything else in the room.
    for (const p of placed) {
      const name = COUNTERS[p.prop];
      if (!name) continue;
      hits.push({ ...p.box, thing: { name, kind: 'counter' } });
      if (picked === name) { ctx.strokeStyle = '#ffd45a'; ctx.lineWidth = 2; ctx.strokeRect(p.box.x, p.box.y, p.box.w, p.box.h); }
    }

    if (!outside) { ctx.strokeStyle = '#2c2118'; ctx.lineWidth = 12; ctx.strokeRect(0, 0, w, h); }

    // The walls of buildings you can walk into from here, then the doorways.
    for (const door of walls) {
      const r = Scenery.facade(door, w, h);
      hits.push({ ...r, exit: door.exit });
    }
    for (const { exit, state, box: b } of doorways) {
      Scenery.doorway(b, state);
      // Clicking a door opens or closes it; an open way in is walked through.
      hits.push(state === 'none' ? { ...b, exit } : { ...b, cmd: `${state === 'open' ? 'close' : 'open'} ${exit} door` });
    }

    // Exits sit on the edges; click one to walk through it.
    for (const { x, y, exit } of signs) {
      box(x - dw / 2, y - dh / 2, dw, dh, outside ? '#b8a272' : '#1d140c');
      ctx.font = 'bold 11px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = outside ? '#201808' : '#ffd45a'; ctx.fillText(exit, x, y + 4);
      hits.push({ x: x - dw / 2, y: y - dh / 2, w: dw, h: dh, exit });
    }

    // Warnings are written last, so that no other name covers them.
    const warnings = [];
    for (const [items, plan] of groups) {
      plan.spots.forEach((spot, i) => {
        if (!spot) return;
        const { x, y, wide } = spot, t = items[i];
        // A burning door hurts, so it is drawn large and named in full.
        const danger = t.kind === 'portal' && t.burning, scale = danger ? Math.max(1.5, spot.scale * 1.5) : spot.scale;
        const tilt = shaking.has(t.name.toLowerCase());
        if (picked === t.name) { ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, 24, 9, 0, 0, Math.PI * 2); ctx.stroke(); }
        const taken = !t.ground && fighting.has(t.name.toLowerCase());
        if (taken) { ctx.strokeStyle = '#ff9a20'; ctx.lineWidth = 3; ctx.setLineDash([5, 3]); ctx.beginPath(); ctx.ellipse(x, y, 26, 10, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
        if (tilt) { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(Date.now() / 60) * 0.14); ctx.translate(-x, -y); }
        place(picture(t), x, y, scale, hash(t.name), t.name, t);
        if (tilt) ctx.restore();
        const label = danger ? `⚠ BURNING ${t.name.replace(/^(?:burning|flaming|fiery|blazing) /i, '')}` : (taken ? '⚔ ' : '') + t.name + (t.count > 1 ? ` ×${t.count}` : '');
        if (danger) warnings.push([label, Math.max(125, Math.min(w - 125, x)), y + 12]);
        else text(label, x, y + 12, t.burning ? '#ff6a50' : taken ? '#ffb040' : t.kind === 'player' ? '#ffd45a' : t.ground ? '#cfe6ff' : '#fff', wide - 2);
        hits.push({ x: x - 30, y: y - 48 * scale, w: 60, h: 48 * scale + 16, thing: t });
      });
      if (plan.more) text(`+${plan.over} more`, plan.more.x, plan.more.y, '#ffd45a', plan.more.wide);
    }

    for (const [label, x, y] of warnings) text(label, x, y, '#ff6a50', 240);

    ctx.save(); ctx.translate(you.x, you.y);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 0, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
    Avatar.draw(ctx, me);
    ctx.restore();
    text('you', you.x, you.y + 12, '#8fd48a', 60);
    if (warning) text('⚔ ' + warning, w / 2, h * 0.42, '#ffb040', w - 80);
  }

  const under = (ev) => {
    const r = canvas.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    return [...hits].reverse().find((i) => x >= i.x && x <= i.x + i.w && y >= i.y && y <= i.y + i.h);
  };
  canvas.addEventListener('click', (ev) => {
    const hit = under(ev);
    if (hit?.exit || hit?.cmd) return onExit(hit.cmd || hit.exit);
    picked = hit?.thing?.name ?? null;
    onPick(hit?.thing ?? null);
    draw();
  });
  canvas.addEventListener('mousemove', (ev) => {
    const hit = under(ev);
    canvas.style.cursor = hit ? 'var(--point)' : 'var(--arrow)';
    canvas.title = hit ? (hit.cmd || (hit.exit ? 'Go ' + hit.exit : hit.thing.name)) : '';
  });
  new ResizeObserver(draw).observe(canvas.parentElement);

  return {
    set(next) {
      data = next;
      // A counter is furniture, not one of the things listed, so it stays picked until you leave.
      if (picked && !Object.values(COUNTERS).includes(picked) && !data.things.some((t) => t.name === picked)) { picked = null; onPick(null); }
      draw();
    },
    setRoom(next) {
      if (next?.id !== room?.id && Object.values(COUNTERS).includes(picked)) { picked = null; onPick(null); }
      room = next;
      draw();
    },
    setFighting(marks, note) { fighting = marks; warning = note; draw(); },
    // A door that has been kicked sways for a moment.
    shake(name) {
      const key = name.toLowerCase(), until = Date.now() + 1200;
      shaking.add(key);
      const step = () => { if (Date.now() < until) requestAnimationFrame(step); else shaking.delete(key); draw(); };
      step();
    },
    setMe(features) { me = features; draw(); },
    on(pick, exit) { onPick = pick; onExit = exit; },
  };
})();
