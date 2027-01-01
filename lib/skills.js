'use strict';
// Your skills, read from the list that "skills" prints in as many columns as the game's width
// allows, what has gone up, and the list set out again to fit the terminal.
const { strip } = require('./text');

const HEADER = /^=+SKILLS=+Level\/Bonus=+$/;
const PAGER = /return to continue/;
// "| | swimming........  100  185"
const CELL = /((?:\| )*)([a-z][a-z'-]*)\.+\s*(\d+|-)\s+(\d+|-)/g;
const value = (text) => (text === '-' ? null : +text);
// A row of the list, or its heading: never a sentence the game has wrapped.
const isRow = (line) => /=+SKILLS=+|[a-z]\.+\s*(?:\d+|-)\s+(?:\d+|-)\s*$/.test(line);

class Skills {
  // done(rows, cells) is called with each complete list.
  constructor(done) { this.done = done; this.clear(); }

  clear() { this.columns = null; this.paging = false; this.strays = 0; }

  // Returns true while a list is being read.
  line(raw) {
    const line = raw.replace(/^(?:>+ )+/, '').trimEnd();
    if (HEADER.test(line)) { this.finish(); this.columns = []; return true; }
    if (!this.columns) return false;
    const cells = [...line.matchAll(CELL)];
    if (cells.length) {
      this.paging = false;
      // Only the last columns ever run short, so a cell's place on the line is its column.
      cells.forEach((m, n) => (this.columns[n] ||= []).push({ depth: m[1].length / 2, name: m[2], level: value(m[3]), bonus: value(m[4]) }));
      return true;
    }
    if (PAGER.test(line)) { this.paging = true; this.strays = 0; return true; }
    // Other things happen while the pager waits for you; give up on it after a while.
    if (this.paging && ++this.strays < 60) return true;
    this.finish();
    return false;
  }

  // The list runs down each column in turn, so it is put together only at the end.
  finish() {
    if (!this.columns) return;
    const cells = this.columns.flat();
    this.clear();
    const above = [], rows = [];
    for (const c of cells) {
      // A part list that leaves out what a skill belongs to cannot be placed.
      if (c.depth > above.length) continue;
      above.length = c.depth;
      above.push(c.name);
      rows.push({ path: above.join('.'), level: c.level, bonus: c.bonus });
    }
    if (rows.length) this.done(rows, cells);
  }
}

// Two columns, as the game prints them when its window is narrow.
function table(cells) {
  if (!cells.length) return '';
  const cell = (c) => `${('| '.repeat(c.depth) + c.name).padEnd(20, '.')}${String(c.level ?? '-').padStart(5)}${String(c.bonus ?? '-').padStart(5)}`;
  const tall = Math.ceil(cells.length / 2);
  let out = '=======SKILLS=======Level/Bonus=====================================\r\n';
  for (let i = 0; i < tall; i++) out += cell(cells[i]) + (cells[i + tall] ? '    ' + cell(cells[i + tall]) : '') + '\r\n';
  return out;
}

// Stands between the game and the terminal, and sets a skills list out again on its way through.
class Tidy {
  constructor() { this.cells = []; this.skills = new Skills((rows, cells) => { this.cells = cells; }); this.active = false; this.rest = ''; }

  // The list arrives in pieces that can end anywhere, even part way through its heading.
  feed(chunk) {
    const lines = (this.rest + chunk).split('\n');
    this.rest = lines.pop();
    let out = '';
    for (const raw of lines) {
      const plain = strip(raw).replace(/^[> ]+/, '').trimEnd();
      if (HEADER.test(plain)) { out += this.flush(); this.active = true; this.skills.line(plain); }
      else if (this.active && isRow(plain)) this.skills.line(plain);
      else out += this.flush() + raw + '\n';
    }
    // Anything else goes straight on, except what may be the start of the heading.
    if (!this.active && !/^[> ]*=/.test(strip(this.rest))) { out += this.rest; this.rest = ''; }
    return out;
  }

  // The rows held so far, set out; then whatever had not finished its line.
  end() {
    const out = this.flush() + this.rest;
    this.rest = '';
    return out;
  }

  flush() {
    if (!this.active) return '';
    this.active = false;
    this.cells = [];
    this.skills.finish();
    return table(this.cells);
  }
}

// The saved list brought up to date. Gains stay marked until a later check finds new ones.
function update(saved, rows, now) {
  const old = new Map((saved?.rows || []).map((r) => [r.path, r]));
  const rose = (r) => (old.get(r.path)?.level != null && r.level != null ? r.level - old.get(r.path).level : 0);
  const fresh = rows.some((r) => rose(r) !== 0);
  const merged = new Map((saved?.rows || []).map((r) => [r.path, fresh ? { path: r.path, level: r.level, bonus: r.bonus } : r]));
  // A whole list sets the order; a part of one leaves it be.
  const whole = rows.length >= merged.size;
  const next = new Map(whole ? rows.map((r) => [r.path, null]) : []);
  for (const [path, r] of merged) next.set(path, r);
  for (const r of rows) {
    const kept = next.get(r.path);
    const row = { path: r.path, level: r.level, bonus: r.bonus };
    if (rose(r)) row.gain = rose(r);
    else if (kept?.gain) row.gain = kept.gain;
    next.set(r.path, row);
  }
  return { at: now, since: fresh ? saved.at : saved?.since || null, rows: [...next.values()] };
}

// Said when a player's lesson is over.
const LEARNT = /^(?:>+ )*You finish learning (\d+) levels? of ([a-z][a-z'.-]*?) from [\w' -]+\.$/;

// The saved list with a lesson added, or null if the line is not one. The game does not say what the
// new bonus is, so it is left unknown until the next check.
function learnt(saved, line) {
  const m = LEARNT.exec(line);
  const old = m && saved?.rows?.find((r) => r.path === m[2]);
  if (!old) return null;
  const more = +m[1];
  const row = { path: old.path, level: (old.level || 0) + more, bonus: null, gain: (old.gain || 0) + more, stale: true };
  return { ...saved, rows: saved.rows.map((r) => (r === old ? row : r)) };
}

module.exports = { Skills, Tidy, isRow, update, learnt };
