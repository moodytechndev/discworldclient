'use strict';
// Minimal WebSocket server side (text frames only), so no packages are needed.
const crypto = require('crypto');

function accept(req, socket) {
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return null; }
  const hash = crypto.createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\n' +
    'Connection: Upgrade\r\nSec-WebSocket-Accept: ' + hash + '\r\n\r\n');

  let buf = Buffer.alloc(0);
  let parts = [];
  const client = {
    onmessage: () => {},
    onclose: () => {},
    send(obj) { if (!socket.destroyed) socket.write(frame(0x1, Buffer.from(JSON.stringify(obj)))); },
  };
  let closed = false;
  const close = () => { if (!closed) { closed = true; socket.destroy(); client.onclose(); } };

  socket.on('data', (data) => {
    buf = Buffer.concat([buf, data]);
    for (;;) {
      if (buf.length < 2) return;
      const fin = buf[0] & 0x80, op = buf[0] & 0x0f, masked = buf[1] & 0x80;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (!masked || len > 1 << 20) return close();
      if (buf.length < off + 4 + len) return;
      const mask = buf.subarray(off, off + 4);
      const payload = Buffer.from(buf.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      buf = buf.subarray(off + 4 + len);
      if (op === 0x8) return close();
      if (op === 0x9) { socket.write(frame(0xA, payload)); continue; }
      if (op === 0x1 || op === 0x0) {
        parts.push(payload);
        if (!fin) continue;
        const text = Buffer.concat(parts).toString('utf8');
        parts = [];
        try { client.onmessage(JSON.parse(text)); } catch (e) { console.error('bad message:', e.message); }
      }
    }
  });
  socket.on('close', close);
  socket.on('error', close);
  return client;
}

function frame(op, payload) {
  const len = payload.length;
  let head;
  if (len < 126) head = Buffer.from([0x80 | op, len]);
  else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | op; head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x80 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([head, payload]);
}

module.exports = { accept };
