'use strict';
// Keeps a count of what is in each container, from listings and from "You get/put" messages.
const { listing, ITEMS } = require('./components');

const SMALL = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

const singularWord = (w) => w.replace(/(kni|li|wi)ves$/, '$1fe').replace(/(ch|sh|ss|x)es$/, '$1').replace(/ies$/, 'y').replace(/([^s])s$/, '$1');

// "four human left eyes" -> {count: 4, name: "human left eye"}; "some ash" has no count.
function item(phrase) {
  let words = phrase.trim().replace(/\.$/, '').split(' ').filter(Boolean);
  if (!words.length) return null;
  const first = words[0].toLowerCase();
  let count = 1;
  const [tens, unit] = first.split('-');
  if (/^\d+$/.test(first)) count = +first;
  else if (TENS[tens] && SMALL[unit]) count = TENS[tens] + SMALL[unit];
  else if (SMALL[first] ?? TENS[first]) count = SMALL[first] ?? TENS[first];
  else if (/^(some|many|the|your)$/.test(first)) count = first === 'the' || first === 'your' ? 1 : null;
  if (SMALL[first] !== undefined || TENS[first] || TENS[tens] || /^(\d+|some|many|the|your)$/.test(first)) words = words.slice(1);
  if (!words.length) return null;
  if (count === null || count > 1) {
    // Make the main noun singular: the word before "of", otherwise the last one.
    const of = words.indexOf('of');
    const at = of > 0 ? of - 1 : words.length - 1;
    if (count !== null) words[at] = singularWord(words[at]);
  }
  return { count, name: words.join(' ') };
}

// "and" separates two things only when a new one starts after it: "a white and gold towel".
const items = (list) => list.split(/, | and (?=(?:a|an|the|your|some|many|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|\d+)\b)/).map(item).filter(Boolean);
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

// Things worth looking inside.
const CONTAINER = /\b(?:pack|backpack|knapsack|sack|pouch|bag|satchel|belt|keyring|scabbard|quiver)\b/i;

// What "i" says is on you. Only read after its own heading, so looking at
// somebody else does not count their clothes as yours.
class Gear {
  constructor() { this.reading = 0; this.found = null; }

  // Returns the new { worn, under, carried, holding } when a line adds to it.
  line(raw) {
    const line = raw.replace(/^(?:> )+/, '').trim();
    if (/^You are [\w ]*?(?:burdened|loaded)(?: \(\d+%\))? by:$/i.test(line)) { this.reading = 8; this.found = { worn: [], under: [], carried: [], holding: [] }; return null; }
    if (!this.reading) return null;
    this.reading--;
    const m = /^(Holding|Wearing|\(under\)|Carrying) ?: (.+?)\.?$/.exec(line);
    if (!m) { if (/purse|^>/.test(line)) this.reading = 0; return null; }
    this.found[{ Holding: 'holding', Wearing: 'worn', '(under)': 'under', Carrying: 'carried' }[m[1]]] = items(m[2]);
    return this.found;
  }
}

// The names of the containers among your things.
const containersIn = (gear) => [...new Set(Object.values(gear).flat().map((i) => i.name).filter((n) => CONTAINER.test(n)))];

// "a ring in a pocket in the knapsack" is about the ring and the knapsack.
const tidy = (raw) => raw.replace(/^(?:> )+/, '').replace(/^(You (?:get|take|put) .+?) (in|into|from) a pocket in (?=[^.]+\.$)/, '$1 $2 ');

// Putting something away (or dropping or giving it) takes it out of what you carry or hold,
// and getting it puts it back, without waiting for the next "i". True when the list changed.
const component = (name) => Object.values(ITEMS).some((re) => re.test(name));
const coin = (name) => /^(?:Ankh-Morpork|Lancre|Ephebian|Djelian|Genuan) /.test(name);
function follow(gear, raw) {
  const line = tidy(raw);
  let m, out = false, list, counts = () => true;
  if ((m = /^You (?:(put) (.+?) (?:in|into)|(?:get|take) (.+?) from) (?:the |your |an? )?.+?\.$/.exec(line))) { out = !!m[1]; list = m[2] || m[3]; }
  else if ((m = /^You (?:drop (.+?)|give (.+?) to .+?)\.$/.exec(line))) { out = true; list = m[1] || m[2]; }
  // "You get a feeling" is not a thing, so with nothing named to take it from, only components count.
  else if ((m = /^You (?:get|pick up|take) (.+?)\.$/.exec(line))) { list = m[1]; counts = component; }
  else return false;
  let changed = false;
  // Coins go to the purse, not to what you carry.
  for (const it of items(list).filter((i) => !coin(i.name) && counts(i.name))) {
    if (!out) {
      const have = gear.carried.find((x) => same(x.name, it.name));
      if (!have) gear.carried.push({ ...it });
      else have.count = have.count === null || it.count === null ? null : have.count + it.count;
      changed = true;
      continue;
    }
    for (const list of [gear.carried, gear.holding]) {
      const i = list.findIndex((x) => same(x.name, it.name));
      if (i < 0) continue;
      // "some ash" cannot be counted, so it stays until the next look.
      if (list[i].count === null || it.count === null) break;
      list[i].count -= it.count;
      if (list[i].count < 1) list.splice(i, 1);
      changed = true;
      break;
    }
  }
  return changed;
}

class Supplies {
  // store: { "white wizard's lunch sack": { items: [], at: "" } }
  constructor(store) { this.store = store; this.open = null; this.age = 0; }

  // Returns true when a count changed.
  line(raw) {
    const line = tidy(raw);
    this.age++;
    // "This is a larger pack made from grey denim, ..." is kept to draw the container by.
    if (/^This /.test(line)) this.about = [line];
    else if (this.about?.length < 14) this.about.push(line);
    let m = /^The (.+?) has [\w -]+ pockets?(?:[ ,].*)?\.$/.exec(line);
    if (m) { this.open = { name: m[1], fresh: true }; this.age = 0; return false; }
    // A keyring says what it is, then what is on it, with no pockets line between.
    if ((m = /^This is an? (.+?)\.(?: |$)/.exec(line)) && /\bkeyring\b/i.test(m[1])) { this.open = { name: m[1], fresh: true }; this.age = 0; return false; }
    // Belts and the like may not have pockets: "The knife belt is holding: ...".
    if ((m = /^The (.+?) (?:(?:is|are) (?:holding|sheathing)|contains): (.+)\.$/.exec(line))) {
      const known = this.open && this.age <= 12 && same(this.open.name, m[1]);
      if (!known) { this.open = { name: m[1], fresh: true }; this.age = 0; }
      if (this.open.fresh) { this.start(m[1]); this.open.fresh = false; }
      items(m[2]).forEach((i) => this.add(this.store[m[1]], i));
      this.store[m[1]].at = new Date().toLocaleTimeString();
      return true;
    }

    const list = this.open && this.age <= 12 && /^(It|The .+? pocket) /.test(line) ? listing(line) : null;
    if (list) {
      // A new look replaces the old count; further pockets add to it.
      if (this.open.fresh) { this.start(this.open.name); this.open.fresh = false; }
      const box = this.store[this.open.name];
      items(list).forEach((i) => this.add(box, i));
      box.at = new Date().toLocaleTimeString();
      return true;
    }

    if ((m = /^You (get|take) (.+) from (?:the |your |an? )?(.+?)\.$/.exec(line))) return this.move(m[3], m[2], -1);
    if ((m = /^You (put) (.+) (?:in|into) (?:the |your |an? )?(.+?)\.$/.exec(line))) return this.move(m[3], m[2], 1);
    return false;
  }

  // A fresh list for a container, with its description if that has just been read.
  start(name) {
    const kind = new RegExp(name.split(' ').pop(), 'i');
    const text = (this.about || []).join(' ').split(/ The [\w' -]+? (?:has [\w -]+ pockets?|contains:|is (?:holding|sheathing))| It is /)[0];
    const about = kind.test(text) ? text.slice(0, 600) : this.store[name]?.about;
    this.store[name] = about ? { items: [], about } : { items: [] };
  }

  add(box, it) {
    const have = box.items.find((x) => same(x.name, it.name));
    if (!have) box.items.push({ ...it });
    else have.count = have.count === null || it.count === null ? null : have.count + it.count;
  }

  move(container, list, direction) {
    const box = this.store[container];
    if (!box) return false;
    for (const it of items(list)) {
      if (direction > 0) { this.add(box, it); continue; }
      const i = box.items.findIndex((x) => same(x.name, it.name));
      if (i < 0) continue;
      const have = box.items[i];
      // "some ash" cannot be counted, so it stays until the next look.
      if (have.count === null || it.count === null) continue;
      have.count -= it.count;
      if (have.count < 1) box.items.splice(i, 1);
    }
    return true;
  }

  contents() {
    return Object.values(this.store).flatMap((b) => b.items.map((i) => i.name));
  }

  // One row per spell component: how many, and whether any are uncountable.
  totals(held = []) {
    const carried = held.flatMap((h) => (typeof h === 'string' ? items(h) : [h]));
    return Object.entries(ITEMS).map(([name, re]) => {
      let count = 0, some = false;
      for (const box of [...Object.values(this.store), { items: carried }]) {
        for (const i of box.items) {
          if (!re.test(i.name)) continue;
          if (i.count === null) some = true; else count += i.count;
        }
      }
      return { name, count, some };
    });
  }
}

module.exports = { Supplies, Gear, containersIn, follow, item };
