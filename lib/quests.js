'use strict';
// A quest journal: what the game says you have done and have left, your quest points, and your
// own notes of things to look into. The client carries no solutions or hints of its own, as the
// game's rules forbid passing them on. It can ask the game for them ("quests show"), and what the
// game answers is kept only in your own settings file.
const fs = require('fs');
const path = require('path');

const DONE = /^(?:> )?You have completed the quest "([^"]+)"/;
const SCORE = /^(?:> )?You have \d[\d,]* \([\d,]+\) hit points,.*?\b(\d+) \((\d+)\) quest points\b/;
const MOST = 500;
// "quests list completed" and "quests list uncompleted" answer with one of these, then the names
// set out in columns.
const DONE_LIST = /^(?:> )?You have completed the following quests:\s*$/;
const TODO_LIST = /^(?:> )?You have not yet completed the following quests:\s*$/;
const header = (text) => (DONE_LIST.test(text) ? 'done' : TODO_LIST.test(text) ? 'todo' : null);
const PAGER = /^.*?--- MORE .*?h for help\.? ?/;

const fresh = () => ({ points: null, total: null, done: [], todo: [], answers: {}, notes: [] });

// A quest known only from the game's list has no date. It takes one if a dated mention turns up.
function addDone(q, name, when, room) {
  if (q.todo) q.todo = q.todo.filter((n) => n !== name);
  const had = q.done.find((d) => d.name === name);
  if (had && (had.when || !when)) return false;
  if (had) Object.assign(had, { when, place: room?.name || '' });
  else q.done.push({ name, when, place: room?.name || '' });
  q.done.sort((a, b) => a.when - b.when);
  return !had;
}

// The names on one line of that list, or null once the list is over.
function columns(text) {
  const rest = text.replace(PAGER, '').trim();
  if (!rest) return [];
  const names = rest.split(/\s{2,}/);
  return !rest.endsWith('.') && names.every((n) => /^[A-Z0-9"'][^:>[\]]{0,39}$/.test(n)) ? names : null;
}

function addTodo(q, name) {
  q.todo = q.todo || [];
  return !q.todo.includes(name) && q.todo.push(name) > 0;
}

// Journals a list is arriving for, and which list it is.
const listing = new WeakMap();
const reading = (q) => listing.has(q);
// What a quest can be asked about: the solution once it is done, hints while it is not.
const HINTS = ['general', 'location', 'item', 'npc'];
// Journals waiting on the game's answer to such a question.
const asking = new WeakMap();
const waiting = (q) => asking.has(q);

// The command that asks, or null if this is not something to ask of this quest.
function question(q, name, kind) {
  if (kind === 'solution') return q.done.some((d) => d.name === name) ? `quests show solution for ${name}` : null;
  if (!HINTS.includes(kind) || !q.todo?.includes(name)) return null;
  return `quests show ${q.answers?.[name]?.[kind] ? 'next ' : ''}${kind} hint for ${name}`;
}
const ask = (q, name, kind) => asking.set(q, { name, kind, lines: [] });

// The game's prompt, or a long enough quiet: whatever was being listed or answered is finished.
// Returns true when an answer was added to the journal.
function end(q) {
  listing.delete(q);
  const a = asking.get(q);
  asking.delete(q);
  const words = a?.lines.join('\n').trim();
  if (!words) return false;
  q.answers = q.answers || {};
  const entry = Object.hasOwn(q.answers, a.name) ? q.answers[a.name] : (q.answers[a.name] = {});
  // Each further hint goes under the ones before; the solution is simply the latest.
  entry[a.kind] = (a.kind !== 'solution' && entry[a.kind] ? `${entry[a.kind]}\n\n${words}` : words).slice(-8000);
  return true;
}

// Returns true when a line of the game's changed the journal.
function line(q, text, when, room) {
  const answer = asking.get(q);
  if (answer) {
    const words = text.replace(PAGER, '').replace(/^(?:> )+/, '').trimEnd();
    // People coming and going is not part of the answer.
    if (words !== '>' && !/^\[[^\]]* (?:enters|leaves|has|rejoins|reconnects)\b[^\]]*\]$/.test(words)) answer.lines.push(words);
    return false;
  }
  const kind = header(text);
  if (kind) {
    listing.set(q, kind);
    // The game's answer replaces what was still to do.
    if (kind === 'todo') q.todo = [];
    return false;
  }
  if (listing.has(q)) {
    const names = columns(text);
    if (names) {
      const add = listing.get(q) === 'todo' ? (name) => addTodo(q, name) : (name) => addDone(q, name, null, null);
      return names.filter(add).length > 0;
    }
    listing.delete(q);
  }
  const done = DONE.exec(text);
  if (done) return addDone(q, done[1], when, room);
  const score = SCORE.exec(text);
  if (!score || (q.points === +score[1] && q.total === +score[2])) return false;
  q.points = +score[1];
  q.total = +score[2];
  return true;
}

function addNote(q, words, room, when) {
  const text = String(words || '').trim().slice(0, 300);
  if (!text || q.notes.length >= MOST) return null;
  const id = q.notes.reduce((n, x) => Math.max(n, x.id), 0) + 1;
  const note = { id, text, when, solved: false, room: room?.id || null, map: room?.map ?? null, x: room?.x ?? null, y: room?.y ?? null, place: room?.name || '' };
  q.notes.push(note);
  return note;
}

function setNote(q, id, solved) {
  const note = q.notes.find((n) => n.id === id);
  if (note) note.solved = !!solved;
  return !!note;
}

function removeNote(q, id) {
  const before = q.notes.length;
  q.notes = q.notes.filter((n) => n.id !== id);
  return q.notes.length < before;
}

// Quests finished before the journal was kept, read from the saved logs. The logs do not say
// where you were, so only the date is kept. Returns how many were added.
function fromLogs(q, dir) {
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => /^\d{4}-\d\d-\d\d\.txt$/.test(f)).sort(); } catch { return 0; }
  let added = 0, latest = null, todo = [];
  for (const file of files) {
    let inList = null;
    for (const entry of fs.readFileSync(path.join(dir, file), 'utf8').split(/\r?\n/)) {
      const m = /^(\d\d:\d\d:\d\d) (.*)$/.exec(entry);
      if (!m) continue;
      const kind = header(m[2]);
      if (kind) {
        inList = kind;
        if (kind === 'todo') todo = [];
        continue;
      }
      if (inList) {
        const names = columns(m[2]);
        if (names) {
          if (inList === 'todo') todo.push(...names);
          else added += names.filter((name) => addDone(q, name, null, null)).length;
          continue;
        }
        inList = null;
      }
      const done = DONE.exec(m[2]);
      if (done && addDone(q, done[1], Date.parse(`${file.slice(0, 10)}T${m[1]}`), null)) added++;
      latest = SCORE.exec(m[2]) || latest;
    }
  }
  // A score seen while playing is newer than anything in the logs.
  if (latest && q.points === null) { q.points = +latest[1]; q.total = +latest[2]; }
  // Likewise the list of what is left, less anything finished since it was asked for.
  if (!q.todo?.length) q.todo = todo.filter((name) => !q.done.some((d) => d.name === name));
  return added;
}

module.exports = { fresh, line, reading, waiting, question, ask, end, addNote, setNote, removeNote, fromLogs };
