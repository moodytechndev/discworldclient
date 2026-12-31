'use strict';
// The finish every drawing shares: a dark outline and light falling from the upper left.
const Art = (() => {
  const layers = () => { const c = document.createElement('canvas'); return [c, c.getContext('2d')]; };
  const [body, bg] = layers(), [edge, eg] = layers(), [rim, rg] = layers();
  let busy = false;

  // paint(g) draws round (0,0); box says how far the drawing can reach.
  function sprite(ctx, paint, { x = -44, y = -76, w = 88, h = 88, line = 1.1, shade = 0.3, light = [-16, -46, 16, 4] } = {}) {
    if (busy) return paint(ctx);
    const t = ctx.getTransform(), s = Math.min(6, Math.hypot(t.a, t.b)) || 1;
    busy = true;
    try {
    for (const [c, g] of [[body, bg], [edge, eg], [rim, rg]]) {
      c.width = Math.ceil(w * s); c.height = Math.ceil(h * s);
      g.setTransform(s, 0, 0, s, -x * s, -y * s); g.lineJoin = 'round'; g.lineCap = 'round';
    }
    bg.save(); paint(bg); bg.restore();
    bg.globalCompositeOperation = 'source-atop';
    const fall = bg.createLinearGradient(...light);
    fall.addColorStop(0, `rgba(255,244,214,${shade})`); fall.addColorStop(0.5, 'rgba(255,244,214,0)'); fall.addColorStop(1, `rgba(12,8,36,${shade * 1.4})`);
    bg.fillStyle = fall; bg.fillRect(x, y, w, h);
    // Roundness: a band just inside each side of the shape, what is left when it is slid off
    // itself. A cool light catches the upper left and shade gathers at the lower right.
    for (const [dx, dy, colour] of [[1.8, 2, 'rgba(190,232,255,.62)'], [-2.6, -2.8, 'rgba(10,8,34,.4)']]) {
      rg.globalCompositeOperation = 'source-over'; rg.clearRect(x, y, w, h); rg.drawImage(body, x, y, w, h);
      rg.globalCompositeOperation = 'destination-out'; rg.drawImage(body, x + dx, y + dy, w, h);
      rg.globalCompositeOperation = 'source-in'; rg.fillStyle = colour; rg.fillRect(x, y, w, h);
      bg.drawImage(rim, x, y, w, h);
    }
    eg.drawImage(body, x, y, w, h);
    eg.globalCompositeOperation = 'source-in'; eg.fillStyle = '#17100e'; eg.fillRect(x, y, w, h);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) ctx.drawImage(edge, x + dx * line, y + dy * line, w, h);
    // It stands a little off the ground, with a soft shadow of its own.
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 5 * s; ctx.shadowOffsetX = 2.5 * s; ctx.shadowOffsetY = 3.5 * s;
    ctx.drawImage(body, x, y, w, h);
    ctx.restore();
    } finally { busy = false; }
  }

  // Lighter (amount above 0) or darker version of a #rrggbb colour.
  function tone(hex, amount) {
    const n = parseInt(hex.slice(1), 16);
    const mix = (v) => Math.round(amount > 0 ? v + (255 - v) * amount : v * (1 + amount));
    return `rgb(${mix(n >> 16)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
  }

  // Drawing helpers bound to one canvas.
  function brush(g) {
    const fill = (c) => { g.fillStyle = c; g.fill(); };
    const oval = (x, y, rx, ry, c, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); fill(c); };
    const poly = (c, ...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); fill(c); };
    // x1,y1 then pairs of control point and end point.
    const curve = (c, x, y, ...q) => { g.beginPath(); g.moveTo(x, y); for (let i = 0; i < q.length; i += 4) g.quadraticCurveTo(q[i], q[i + 1], q[i + 2], q[i + 3]); g.closePath(); fill(c); };
    const line = (c, width, ...p) => { g.strokeStyle = c; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
    return { g, oval, poly, curve, line, dot: (x, y, r, c) => oval(x, y, r, r, c), box: (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); } };
  }

  return { sprite, tone, brush };
})();
if (typeof module === 'object') module.exports = Art;
