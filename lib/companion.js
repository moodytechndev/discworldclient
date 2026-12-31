'use strict';
// Keeps track of your companion (a cloud, a horse, ...) from the game's sentences.
// info.word is what you type for it: "cloud" in "ex my cloud".

const COINS = /\b(mina|decadrachm\w*|stater|drachma|obolus|hemiobol\w*|dollars?|pence|penny|coins?|money)\b/i;
const items = (s) => s.split(/, | and (?=(?:a|an|the|one|some|two|three|four|five|\d+) )/i).map((x) => x.trim().replace(/^(?:a|an|the|one|some) /i, '')).filter((x) => x && !COINS.test(x));
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function defaultCompanion() {
  return {
    word: 'cloud', name: '', condition: '', carrying: null, purse: '', at: '', place: '',
    commands: [
      { label: 'Look', cmd: 'ex my {c}' }, { label: 'Summon', cmd: 'ni' },
      { label: 'Give', cmd: 'give {x} to my {c}' }, { label: 'Take back', cmd: 'order my {c} to return {x}' },
      { label: 'Fetch', cmd: 'order my {c} to get {x}' }, { label: 'Drop', cmd: 'order my {c} to drop {x}' },
      { label: 'Get corpse coins', cmd: 'order my {c} to get coins from corpses' },
    ],
  };
}

class Companion {
  constructor(info) { this.info = info; this.pending = null; }

  // Is this the name of yours? Before the name is known, anything called by the word might be.
  matches(name) {
    const low = name.toLowerCase();
    return this.info.name ? low === this.info.name.toLowerCase() : new RegExp(`\\b${escape(this.info.word)}\\b`, 'i').test(low);
  }

  // Returns true when something about the companion changed. things: who is in the room.
  line(raw, things = []) {
    const line = raw.replace(/^(?:> )+/, '').trim(), info = this.info, word = escape(info.word);
    if (!line || !word) return false;
    let m;
    if (info.word === 'cloud' && (m = /^You command the steam coming from your (.+?) beach towel to form a cloud\.$/.exec(line))) {
      Object.assign(info, { name: m[1] + ' cloud', condition: '', carrying: [], purse: '' });
      return true;
    }
    if ((m = new RegExp(`^You give (.+) to the ([^.]*\\b${word})\\.$`, 'i').exec(line)) && this.matches(m[2])) {
      info.name ||= m[2];
      info.carrying = [...(info.carrying || []), ...items(m[1])];
      return true;
    }
    if ((m = new RegExp(`^The ([^.]*?\\b${word}) gives (.+) to you\\.$`, 'i').exec(line)) && this.matches(m[1])) {
      info.name ||= m[1];
      for (const item of items(m[2])) {
        const i = (info.carrying || []).indexOf(item);
        if (i >= 0) info.carrying.splice(i, 1);
      }
      return true;
    }
    // Looking at it: a description, then its shape, what it carries and its purse.
    if (new RegExp(`^This is (?:a|an) [^.]*\\b${word}\\b`, 'i').test(line)) {
      const low = line.toLowerCase();
      const mine = !info.name || info.name.toLowerCase().split(' ').every((w) => w === 'and' || low.includes(w));
      this.pending = mine ? { low, left: 6, shown: false } : null;
      return false;
    }
    const p = this.pending;
    if (!p) return false;
    if (--p.left < 0) { this.pending = null; return false; }
    if ((m = /^It is (in .+ shape)\.$/.exec(line))) {
      p.shown = true;
      info.condition = m[1];
      info.carrying = [];
      info.purse = '';
      // Take the name from whoever in the room fits the description.
      info.name ||= things.find((t) => this.matches(t.name) && t.name.toLowerCase().split(' ').every((w) => w === 'and' || p.low.includes(w)))?.name || '';
      return true;
    }
    if (!p.shown) return false;
    if ((m = /^Carrying: (.+)\.$/.exec(line))) { info.carrying = items(m[1]); return true; }
    if ((m = /^Its purse (.+?)[.!]$/.exec(line))) { info.purse = m[1]; return true; }
    return false;
  }
}

module.exports = { Companion, defaultCompanion };
