'use strict';
// Saves what the game says and what you send, one file a day, so it can be read later.
const fs = require('fs');
const path = require('path');
const { strip } = require('./text');

const two = (n) => String(n).padStart(2, '0');

class Logger {
  constructor(dir, enabled = () => true) { this.dir = dir; this.enabled = enabled; this.partial = ''; this.asked = false; this.problem = null; }

  write(line) {
    if (!this.enabled()) return;
    const now = new Date();
    const day = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
    const time = `${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`;
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      fs.appendFileSync(path.join(this.dir, day + '.txt'), `${time} ${line}\n`);
      this.problem = null;
    } catch (e) {
      // A full disk must not stop the game; say so once.
      if (!this.problem) console.error('Could not write the log: ' + e.message);
      this.problem = e.message;
    }
  }

  // Game text arrives in pieces; only whole lines are written.
  text(chunk) {
    const lines = (this.partial + chunk).split('\n');
    this.partial = lines.pop();
    lines.forEach((l) => this.write(strip(l)));
    // A second guard for passwords, in case the game does not hide the typing.
    const tail = strip(this.partial || lines[lines.length - 1] || '');
    if (tail.trim()) this.asked = /password[^:?]{0,60}[:?]\s*$/i.test(tail);
  }

  // A prompt ends a line that has no newline.
  flush() {
    if (strip(this.partial).trim()) this.write(strip(this.partial));
    this.partial = '';
  }

  // secret: the game has asked for something that must not be shown.
  command(line, secret) {
    this.flush();
    if (secret || this.asked) { this.asked = false; return; }
    this.write('>>> ' + line);
  }
}

module.exports = { Logger };
