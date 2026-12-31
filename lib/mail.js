'use strict';
// Works the post office mailer for the mail window: sends what you would type, and waits for the
// mailer's own prompt before sending the next thing. Anything unexpected stops it there.

const MENU = /Command(?: \(h for main menu\))?: /;
const FOLDER = /Folder (\S+) with (no|\d+) messages?\./;
const ROW = /^([> ])([A-Za-z ]) (\d+)\s+From: (.*?)\s*Subject: (.*?)\s*$/gm;
// "--- MORE From 1 to 109 of 147 (74%) - return to continue, h for help."
const PAGER = /[^\n]*From \d+ to \d+ of \d+ \(\d+%\)[^\n]*h for help\.? ?/;
const SUBJECT = /Subject: /;
const INVALID = /(\S+) is not a valid recipient\./;
const CC = /Cc: /;
const EDITOR = /Enter your text\.[^\n]*\n/;
const LINE = /(?:^|\n)(?:> )?\d{1,3} *\] /;
const CHOOSE = /Choose from IDLMCESQ[^\n]*?help\./;
// The game today says "sending finished"; older versions of the mailer said "sent".
const SENT = /Message (?:sending finished|sent)\./;
const MOVE = /Move read message\(s\)[^\n]*\(y\/\[n\]\): /;
const DELETE = /Delete message\(s\)\? \(\[y\]\/n\) /;
const DONE = /Quitting mailer/;
const UNKNOWN = /Unknown command\.\s+Use "\?"/;
const INDEX = /index of your folders:\s*\n([\s\S]*?)(?:\n\s*\n|$)/;
const NO_FOLDER = /No folder named [^\n]*\./;
const NO_MAILER = 'The mailer did not open. Are you at a post office?';

const rows = (text) => [...text.matchAll(ROW)].map((m) => ({ n: +m[3], from: m[4], subject: m[5], unread: m[2] === 'N', deleted: m[2] === 'D' }));

// A letter as the game prints it: a few "Name: value" lines, a blank one, then what was written.
function letter(text) {
  const lines = text.replace(/^\s*\n/, '').split('\n').map((l) => l.trimEnd());
  // Above the headers is the post's own "From <sender> <date and time>" line.
  if (/^From .+ \d\d:\d\d:\d\d \d{4}$/.test(lines[0])) lines.shift();
  const head = {};
  let at = 0, last = null;
  for (; at < lines.length; at++) {
    const field = /^([A-Z][\w-]*): ?(.*)$/.exec(lines[at]);
    if (field) head[last = field[1].toLowerCase()] = field[2];
    else if (last && /^\s+\S/.test(lines[at])) head[last] += ' ' + lines[at].trim();
    else break;
  }
  return { from: head.from || '', to: head.to || '', cc: head.cc || '', date: head.date || '', subject: head.subject || '', body: lines.slice(at).join('\n').trim() };
}

// The editor takes one line at a time and does not wrap. "**" ends it and "~" commands it.
function wrap(body, width = 78) {
  const out = [];
  for (let line of body.replace(/\r/g, '').replace(/\t/g, '    ').split('\n')) {
    while (line.length > width) {
      const at = line.lastIndexOf(' ', width);
      out.push(line.slice(0, at > 0 ? at : width).trimEnd());
      line = line.slice(at > 0 ? at + 1 : width);
    }
    out.push(line.trimEnd());
  }
  return out.map((l) => (l === '**' || l.startsWith('~') ? ' ' + l : l));
}

// Whether a room is a post office, going by its name. The big one in Ankh-Morpork is a
// "grand hall", told apart from other halls by the post office rooms around it.
function isPostOffice(world, id, name = '') {
  if (/outside|roof|back wall/i.test(name)) return false;
  if (/post office/i.test(name)) return true;
  if (!/grand hall/i.test(name) || !world) return false;
  let edge = [id];
  const seen = new Set(edge);
  for (let step = 0; step < 3; step++) {
    const next = [];
    for (const from of edge) {
      for (const [to] of world.exits.get(from) || []) {
        const room = world.rooms.get(to);
        if (!room || seen.has(to)) continue;
        seen.add(to);
        if (/post office/i.test(room.name) && !/outside|roof|back wall/i.test(room.name)) return true;
        if (/grand hall/i.test(room.name)) next.push(to);
      }
    }
    edge = next;
  }
  return false;
}

class Mail {
  constructor(send, changed, wait = 10000) {
    Object.assign(this, { send, changed, wait, sent: 0 });
    this.reset();
  }

  reset() {
    this.waiting?.reject(new Error('Disconnected.'));
    Object.assign(this, { inMenu: false, busy: false, reading: false, leaving: false, list: [], folder: 'inbox', folders: [], message: null, error: '', buffer: '', waiting: null });
  }

  // While this is so, nothing else may be sent: the mailer would take it as a command.
  get active() { return this.busy || this.inMenu; }

  view() {
    const { inMenu: open, busy, list, folder, folders, message, error, sent } = this;
    return { open, busy, list, folder, folders, message, error, sent };
  }

  feed(text) {
    if (!this.busy) return;
    this.buffer += text.replace(/\r/g, '');
    this.check();
  }

  check() {
    const w = this.waiting;
    if (!w) return;
    let best = null;
    w.patterns.forEach((re, i) => {
      const m = re.exec(this.buffer);
      if (m && (!best || m.index < best.m.index)) best = { i, m };
    });
    if (!best) return;
    const before = this.buffer.slice(0, best.m.index);
    this.buffer = this.buffer.slice(best.m.index + best.m[0].length);
    this.waiting = null;
    clearTimeout(w.timer);
    w.resolve({ i: best.i, m: best.m, before });
  }

  expect(patterns, fail = 'The mailer did not answer as expected. Look in the game window.') {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.waiting = null; reject(new Error(fail)); }, this.wait);
      this.waiting = { patterns, resolve, reject: (e) => { clearTimeout(timer); reject(e); }, timer };
      this.check();
    });
  }

  ask(line, patterns, fail) {
    this.buffer = '';
    if (this.send(line) === false) return Promise.reject(new Error('Not connected.'));
    return this.expect(patterns, fail);
  }

  // One job at a time. A wish to close while busy is kept until the job is done.
  async run(job) {
    if (this.busy) return;
    Object.assign(this, { busy: true, error: '' });
    this.changed();
    try {
      await job();
      if (this.leaving && this.inMenu) await this.quit();
    } catch (e) {
      // Not knowing where the mailer is, stop holding back your own typing.
      Object.assign(this, { inMenu: false, list: [], folders: [], message: null, error: e.message });
    }
    Object.assign(this, { busy: false, reading: false, leaving: false, buffer: '' });
    this.changed();
  }

  open() {
    if (this.inMenu) return this.changed();
    return this.run(async () => {
      let top = await this.ask('mail', [FOLDER, UNKNOWN], NO_MAILER);
      // Still inside from before: ask it to show the list again.
      if (top.i === 1) top = await this.ask('h', [FOLDER], NO_MAILER);
      await this.listing(top);
      const index = INDEX.exec((await this.ask('i', [MENU])).before);
      this.folders = index ? index[1].split(/\s+/).filter((f) => /^[\w.-]+$/.test(f)) : [];
    });
  }

  // The rest of a folder's listing, from its "Folder x with n messages" line.
  async listing(top) {
    const total = top.m[2] === 'no' ? 0 : +top.m[2];
    this.list = rows((await this.expect([MENU])).before);
    Object.assign(this, { inMenu: true, folder: top.m[1], message: null });
    // Only a screenful is listed until all of them are asked for.
    if (this.list.length < total) this.list = rows((await this.ask('h all', [MENU])).before);
  }

  // The mailer asks about marked letters before it lets go of a folder.
  change(name) {
    if (!this.inMenu || name === this.folder || !this.folders.includes(name)) return;
    return this.run(async () => {
      let top = await this.ask(`c ${name}`, [FOLDER, DELETE, NO_FOLDER]);
      if (top.i === 1) top = await this.ask(this.list.some((m) => m.deleted) ? 'y' : 'n', [FOLDER]);
      if (top.i === 2) {
        await this.expect([MENU]);
        this.error = `There is no folder called ${name}.`;
        return;
      }
      await this.listing(top);
    });
  }

  read(n) {
    const item = this.list.find((m) => m.n === n);
    if (!item || !this.inMenu) return;
    return this.run(async () => {
      this.reading = true;
      let text = '', got = await this.ask(String(n), [PAGER, MENU]);
      for (let pages = 0; got.i === 0 && pages < 200; pages++) {
        text += got.before;
        got = await this.ask('', [PAGER, MENU]);
      }
      text += got.before;
      const start = new RegExp(`^Message ${n}[ \\t]*$`, 'm').exec(text);
      if (!start) throw new Error('That letter did not come through. Look in the game window.');
      this.message = { n, ...letter(text.slice(start.index + start[0].length)) };
      item.unread = false;
    });
  }

  // Marked letters are only deleted when the mailer is left.
  mark(n, deleted) {
    const item = this.list.find((m) => m.n === n);
    if (!item || !this.inMenu) return;
    return this.run(async () => {
      await this.ask(`${deleted ? 'd' : 'u'} ${n}`, [MENU]);
      item.deleted = deleted;
    });
  }

  write({ to = '', subject = '', body = '' }) {
    const names = to.trim().replace(/[\s,]+/g, ' ');
    const title = subject.replace(/\s+/g, ' ').trim();
    const problem = !/^[A-Za-z][\w.@' -]*$/.test(names) ? 'Say who the letter is to.' : !title ? 'The letter needs a subject.' : !body.trim() ? 'The letter is empty.' : '';
    if (problem) { this.error = problem; return this.changed(); }
    return this.run(async () => {
      const first = await this.ask(`${this.inMenu ? 'm' : 'mail'} ${names}`, [SUBJECT, INVALID], NO_MAILER);
      if (first.i === 1) {
        // With some names good and some not it goes on to ask for a subject: leave that empty.
        const next = await this.expect([SUBJECT, MENU, DONE]).catch(() => null);
        if (next?.i === 0) await this.ask('', [MENU, DONE]);
        this.error = `The post office knows nobody called ${first.m[1]}. Nothing was sent.`;
        return;
      }
      await this.ask(title, [CC]);
      const stuck = 'The editor did not answer as expected, so the letter may not have gone. In the game window, type ** and then q to abandon it.';
      await this.ask('', [EDITOR], stuck);
      await this.expect([LINE], stuck);
      for (const line of wrap(body.trimEnd())) await this.ask(line, [LINE], stuck);
      const end = await this.ask('**', [CHOOSE, CC], stuck);
      if (end.i === 0) await this.ask('s', [CC], stuck);
      await this.ask('', [SENT], 'The mailer did not say the letter was sent. Look in the game window.');
      this.sent++;
      if (this.inMenu) await this.expect([MENU]);
    });
  }

  async quit() {
    const marked = this.list.some((m) => m.deleted);
    let got = await this.ask('q', [MOVE, DELETE, DONE]);
    for (let asked = 0; got.i !== 2 && asked < 4; asked++) {
      // Read letters stay where they are; only the ones you marked are deleted.
      got = await this.ask(got.i === 0 ? 'n' : marked ? 'y' : 'n', [MOVE, DELETE, DONE]);
    }
    Object.assign(this, { inMenu: false, list: [], folder: 'inbox', folders: [], message: null });
  }

  close() {
    if (this.busy) { this.leaving = true; return; }
    if (!this.inMenu) { this.error = ''; return this.changed(); }
    return this.run(() => this.quit());
  }
}

module.exports = { Mail, isPostOffice, letter, wrap };
