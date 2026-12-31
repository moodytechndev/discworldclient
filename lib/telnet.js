'use strict';
// Telnet connection to the MUD, with GMCP.
const net = require('net');
const { EventEmitter } = require('events');

const IAC = 255, DONT = 254, DO = 253, WONT = 252, WILL = 251, SB = 250, SE = 240, GA = 249, EOR = 239;
// Told to the game, which shows it to anyone asking what you play with.
const VERSION = require('../package.json').version;
const ECHO = 1, SGA = 3, TTYPE = 24, NAWS = 31, MXP = 91, GMCP = 201;

class Telnet extends EventEmitter {
  constructor() { super(); this.socket = null; this.connected = false; }

  connect(host, port) {
    this.close();
    this.buf = Buffer.alloc(0);
    this.sent = new Set();
    // Set once the server has been told we read its MXP markup.
    this.mxp = false;
    const s = net.connect({ host, port });
    this.socket = s;
    s.on('connect', () => { this.connected = true; this.emit('status', true); });
    s.on('data', (d) => { if (s === this.socket) this.parse(d); });
    s.on('error', (e) => this.emit('problem', e.message));
    s.on('close', () => {
      if (s !== this.socket) return;
      this.socket = null; this.connected = false;
      this.emit('secret', false);
      this.emit('status', false);
    });
  }

  close() {
    if (this.socket) {
      const s = this.socket;
      this.socket = null; this.connected = false;
      s.destroy();
      this.emit('secret', false);
      this.emit('status', false);
    }
  }

  send(line) {
    if (!this.connected) return false;
    this.raw(escapeIAC(Buffer.from(line + '\r\n', 'latin1')));
    return true;
  }

  gmcp(text) {
    this.raw(Buffer.concat([Buffer.from([IAC, SB, GMCP]), escapeIAC(Buffer.from(text, 'utf8')), Buffer.from([IAC, SE])]));
  }

  raw(b) { if (this.socket) this.socket.write(b); }

  // Answer each negotiation once, so the two ends cannot loop.
  reply(cmd, opt) {
    const k = cmd + ':' + opt;
    if (this.sent.has(k)) return;
    this.sent.add(k);
    this.raw(Buffer.from([IAC, cmd, opt]));
  }

  parse(data) {
    let b = Buffer.concat([this.buf, data]);
    const text = [];
    let i = 0;
    const flush = () => { if (text.length) { this.emit('text', Buffer.from(text).toString('latin1')); text.length = 0; } };
    while (i < b.length) {
      if (b[i] !== IAC) { text.push(b[i++]); continue; }
      if (i + 1 >= b.length) break;
      const c = b[i + 1];
      if (c === IAC) { text.push(IAC); i += 2; continue; }
      if (c === WILL || c === WONT || c === DO || c === DONT) {
        if (i + 2 >= b.length) break;
        flush();
        this.negotiate(c, b[i + 2]);
        i += 3; continue;
      }
      if (c === SB) {
        let j = i + 2, end = -1;
        while (j + 1 < b.length) {
          if (b[j] === IAC) { if (b[j + 1] === SE) { end = j; break; } j += 2; continue; }
          j++;
        }
        if (end < 0) break;
        flush();
        this.subnegotiate(b[i + 2], unescapeIAC(b.subarray(i + 3, end)));
        i = end + 2; continue;
      }
      if (c === GA || c === EOR) { flush(); this.emit('prompt'); }
      i += 2;
    }
    flush();
    this.buf = Buffer.from(b.subarray(i));
    if (this.buf.length > 1 << 20) this.buf = Buffer.alloc(0);
  }

  negotiate(cmd, opt) {
    if (opt === ECHO && (cmd === WILL || cmd === WONT)) {
      // The server "echoing" means we must hide what is typed (passwords).
      const secret = cmd === WILL;
      this.emit('secret', secret);
      this.sent.delete((secret ? DONT : DO) + ':' + ECHO);
      this.reply(secret ? DO : DONT, ECHO);
      return;
    }
    if (cmd === WILL) {
      if (opt === GMCP) {
        this.reply(DO, opt);
        if (!this.sent.has('hello')) { this.sent.add('hello'); this.hello(); }
      } else this.reply(opt === SGA ? DO : DONT, opt);
    } else if (cmd === DO) {
      // No window size is reported (like MUSHclient), so long lines are not wrapped for us.
      if (opt === MXP && this.useMxp) { this.reply(WILL, opt); this.mxp = true; }
      else if (opt === NAWS && this.useMxp) {
        // The game counts its markup as text when it wraps a line, and cuts it in two. It is told
        // the window is very wide, and the page does the wrapping instead.
        this.reply(WILL, opt);
        this.raw(Buffer.from([IAC, SB, NAWS, 999 >> 8, 999 & 255, 0, 50, IAC, SE]));
      }
      else if (opt === TTYPE || opt === SGA) this.reply(WILL, opt);
      else this.reply(WONT, opt);
    }
  }

  hello() {
    this.gmcp(`Core.Hello { "client": "DiscworldClient", "version": "${VERSION}" }`);
    this.gmcp('Core.Supports.Set [ "room.info", "room.map", "room.writtenmap", "char.vitals", "char.info" ]');
  }

  subnegotiate(opt, payload) {
    if (opt === GMCP) this.emit('gmcp', payload.toString('utf8'));
    else if (opt === TTYPE && payload[0] === 1) {
      this.raw(Buffer.concat([Buffer.from([IAC, SB, TTYPE, 0]), Buffer.from('xterm'), Buffer.from([IAC, SE])]));
    }
  }
}

function escapeIAC(b) {
  if (!b.includes(IAC)) return b;
  const out = [];
  for (const x of b) { out.push(x); if (x === IAC) out.push(IAC); }
  return Buffer.from(out);
}

function unescapeIAC(b) {
  const out = [];
  for (let i = 0; i < b.length; i++) { out.push(b[i]); if (b[i] === IAC && b[i + 1] === IAC) i++; }
  return Buffer.from(out);
}

module.exports = { Telnet };
