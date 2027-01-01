'use strict';
// What is in your purse and bank, from "i" and "money", and a ledger of what came and went.

const PURSE = /^Your purse contains (.+)\.$/;
const COIN = /^(\d+|one) (Agatean Empire|Ankh-Morpork|Lancre|[A-Z][\w'-]+) (.+)$/;
// Only Ankh-Morpork's values are certain enough to add up, here in pence.
const AM = { crown: 800000, royal: 10000, 'ten-dollar': 1000, dollar: 100, 'half-dollar': 50, 'ten-pence': 10, penny: 1 };

// Every coin the game's "help money" page names. The ones that do not take an "s":
const PLURALS = {
  "ha'pennies": "ha'penny", pennies: 'penny', pence: 'penny', talona: 'talon', tooni: 'toon', ptascpi: 'ptascp',
  derechmi: 'derechmus', hemioboli: 'hemiobolus', oboli: 'obolus', drachmae: 'drachma', decadrachmae: 'decadrachma', minae: 'mina',
};
const COINS = [
  'penny', 'ten-pence', 'half-dollar', 'dollar', 'ten-dollar', 'royal', 'crown',
  'farthing', "ha'penny", 'tuppence', 'thruppence', 'sixpence', 'shilling', 'tencrown', 'sovereign', 'hedgehog',
  'saveloy-rhinu', 'quarter-rhinu', 'half-rhinu', 'rhinu', 'ten-rhinu', 'fifty-rhinu',
  'ptascp', 'talon', 'toon', 'talent', 'ra', 'thanra',
  'derechmus', 'hemiobolus', 'obolus', 'drachma', 'stater', 'decadrachma', 'mina', 'tyrant',
  'cent', 'vingt-cent', 'livre', 'forin', 'ducat',
  '(?:(?:two|five|ten|twenty|fifty|hundred|thousand) )?(?:para|dinar)', 'toman',
];
// "sovereigns" is "sovereign", "oboli" is "obolus".
const singular = (w) => PLURALS[w] || (/(?:obolus|derechmus)$/.test(w) ? w : w.replace(/s$/, ''));

// { 'Lancre shilling': 26, ... }
function coins(list) {
  const found = {};
  for (const part of list.split(/, | and /)) {
    const m = COIN.exec(part.trim());
    if (m) found[`${m[2]} ${singular(m[3])}`] = m[1] === 'one' ? 1 : +m[1];
  }
  return found;
}

// Ankh-Morpork cash as A$, or null when there is none.
function dollars(purse) {
  let pence = 0, any = false;
  for (const [name, n] of Object.entries(purse)) {
    const worth = name.startsWith('Ankh-Morpork ') && AM[name.slice(13)];
    if (worth) { pence += worth * n; any = true; }
  }
  return any ? pence / 100 : null;
}

// Is this a price or some coins, rather than a thing? A coin named with its land is one of
// COINS: "2 Lancre sovereigns", or "some Ankh-Morpork dollars" when there are too many to say.
const NAMED = `(?:\\d+|one|some) (?:Agatean Empire|Ankh-Morpork|Lancre|Djelian|Ephebian|Genuan|Klatchian) (?:${[...COINS.map((c) => c + 's?'), ...Object.keys(PLURALS)].join('|')})`;
const SUM = new RegExp(`^(?:(?:A\\$|L[CH] ?|\\$) ?\\d[\\d.,| /]*|\\d[\\d.,]*Rh(?: \\d+s)?|\\d+s|DjToon \\d[\\d.,]*|\\d+(?:,\\d+)*G[dflc]|\\d+(?:\\.\\d+)?p|some coins|${NAMED}|(?:\\d+|one) (?:[A-Z][\\w'-]+ )?(?:ten-)?(?:dollars?|pence|penny|pennies|shillings?|crowns?|sixpences?|farthings?|ha'penny|ha'pennies|drachmae?|decadrachmae?|staters?|oboli?|obolus|derechmi|talona?|talons|minae?|groats?|coins?))$`);
// Only the money in "4 Ankh-Morpork pence, a torch and one Lancre crown"; '' when there is none.
const sums = (list) => (SUM.test(list) ? list : list.split(/, | and /).filter((p) => SUM.test(p.trim())).join(', '));

const allMoney = (list) => list.split(/, | and /).every((p) => SUM.test(p.trim()));

// What a line of the game says changed hands: { what, in, out }, or null. Only the game's
// own answer is read, so a command that failed is not written down.
function deal(line, mine) {
  let m;
  if ((m = /^(?:OK, )?[Yy]ou (?:sell|sold) (.+?) for (.+?)\.$/.exec(line)) && sums(m[2])) {
    return allMoney(m[1]) ? { what: 'Changed money', out: m[1], in: sums(m[2]) } : { what: 'Sold ' + m[1], in: sums(m[2]) };
  }
  if ((m = /^(?:OK, )?[Yy]ou (?:buy|bought|purchase|purchased|order|ordered) (.+?) for (.+?)\.$/.exec(line)) && sums(m[2])) return { what: 'Bought ' + m[1], out: sums(m[2]) };
  if ((m = /^(?:OK, )?[Yy]ou (?:buy|bought|purchase|purchased) (.+?)\.$/.exec(line))) return { what: 'Bought ' + m[1] };
  if ((m = /^(?:OK, )?[Yy]ou (?:sell|sold) (.+?)\.$/.exec(line))) return { what: 'Sold ' + m[1] };
  if ((m = /^You pay (.+?) (for|to) (.+?)\.$/.exec(line)) && sums(m[1])) return { what: `Paid ${m[2]} ${m[3]}`, out: sums(m[1]) };
  // "You give the teller 7 Lancre crowns, ..., which after expenses leaves LC 6|11|11."
  if ((m = /^You give (?:the )?(?:[\w' -]+? )??((?:\d+|one) [A-Z].+?|A\$.+?), which after expenses leaves (.+?)\.$/.exec(line)) && sums(m[1])) {
    return { what: `Paid into the bank (${m[2]} after expenses)`, out: sums(m[1]) };
  }
  if ((m = /^You give (.+?) to (.+?)\.$/.exec(line)) && sums(m[1])) return { what: 'Gave to ' + m[2], out: sums(m[1]) };
  if ((m = /^([^\[\]:"]{2,60}?) gives (?:you (.+?)|(.+?) to you)\.$/.exec(line)) && sums(m[2] || m[3])) return { what: 'From ' + m[1], in: sums(m[2] || m[3]) };
  if ((m = /^You withdraw (.+?)(?: from .+?)?\.$/.exec(line)) && sums(m[1])) return { what: 'Drawn from the bank', in: sums(m[1]) };
  if ((m = /^You (?:deposit|lodge) (.+?)(?: (?:in|into) .+?)?\.$/.exec(line)) && sums(m[1])) return { what: 'Paid into the bank', out: sums(m[1]) };
  if ((m = /^You drop (.+?)\.$/.exec(line)) && sums(m[1])) return { what: 'Dropped', out: sums(m[1]) };
  if ((m = /^You (?:get|take|pick up) (.+?)(?: from (?:a pocket in )?(?:the |your |an? )?(.+?))?\.$/.exec(line)) && sums(m[1])) {
    // Moving coins out of your own pack is not money coming in.
    if (m[2] && (/purse/.test(m[2]) || mine(m[2]))) return null;
    return { what: m[2] ? 'Taken from ' + m[2] : 'Picked up', in: sums(m[1]) };
  }
  return null;
}

class Money {
  // mine(name) says whether a container is one of yours.
  constructor(saved, mine = () => false) { this.saved = saved; this.mine = mine; this.restart(); }

  write(entry, now, where) {
    const book = (this.saved.ledger ||= []);
    book.push({ at: now, place: where?.name || '', room: where?.id || '', in: '', out: '', ...entry });
    if (book.length > 500) book.splice(0, book.length - 500);
  }

  // Coins that change hands are moved in or out of the purse at once. A price such as
  // "A$2" does not say which coins went, so that waits for the next count.
  adjust(made) {
    const s = this.saved, out = coins(made.out || ''), into = coins(made.in || '');
    if (!s.coins || !(Object.keys(out).length || Object.keys(into).length)) return;
    const held = { ...s.coins };
    for (const [name, n] of Object.entries(out)) held[name] = (held[name] || 0) - n;
    for (const [name, n] of Object.entries(into)) held[name] = (held[name] || 0) + n;
    for (const name of Object.keys(held)) if (held[name] <= 0) delete held[name];
    s.coins = held;
    // The game's own total was for the purse as it was.
    s.total = '';
  }

  // Coins between your purse and your own pack are not money coming or going, but the purse changes.
  stow(line) {
    let m;
    if ((m = /^You put (.+?) (?:in|into) (.+?)\.$/.exec(line)) && sums(m[1]) && !/purse|account/.test(m[2])) return { out: sums(m[1]) };
    if ((m = /^You get (.+?) from (?:a pocket in )?(?:the |your |an? )?(.+?)\.$/.exec(line)) && sums(m[1]) && this.mine(m[2])) return { in: sums(m[1]) };
    return null;
  }

  // The game says "some" of a coin there are many of, so only a fresh count can tell how many.
  doubt(made) {
    if (/(?:^|, | and )some /.test(`${made.out || ''}, ${made.in || ''}`)) this.unsure = true;
  }

  // A count of the purse goes in the book when it differs from the last one.
  count(coins, now, where) {
    const before = this.saved.coins;
    if (!before) return;
    const more = [], less = [];
    for (const name of new Set([...Object.keys(before), ...Object.keys(coins)])) {
      const by = (coins[name] || 0) - (before[name] || 0);
      if (by) (by > 0 ? more : less).push(`${Math.abs(by)} ${name}`);
    }
    if (more.length || less.length) this.write({ what: 'Counted the purse', in: more.join(', '), out: less.join(', '), count: true }, now, where);
  }

  // Each bank is kept under the name of the room you asked in. A new figure goes in the book.
  balance(amount, now, where) {
    const s = this.saved, name = where?.name || 'A bank';
    const banks = (s.banks ||= {});
    if (banks[name]?.balance !== amount) this.write({ what: 'Balance ' + amount, count: true }, now, where);
    banks[name] = { balance: amount, at: now, room: where?.id || '' };
    s.bank = amount;
  }

  // Gains are counted from the first purse seen after connecting.
  restart() { this.first = null; }

  // Returns true when something changed. where is the room you are in: { id, name }.
  line(raw, now = Date.now(), where = null) {
    const line = raw.replace(/^(?:> )+/, '').trim(), s = this.saved;
    let m;
    // Banks answer "balance" in one of two ways. Neither says anything about the purse.
    if ((m = /^You have (.+?) in your account(?: after [\w ]+)?\.$/.exec(line)) || (m = /^This gives a total of (.+) in your account\.$/.exec(line))) {
      this.balance(m[1].replace(/^a total of /, ''), now, where);
      return true;
    }
    if ((m = PURSE.exec(line))) {
      const held = m[1] === 'only moths' ? {} : coins(m[1]);
      this.count(held, now, where);
      s.coins = held;
      // An empty purse is worth nothing, whatever the game last added it up to.
      if (!Object.keys(held).length) s.total = '';
      this.first ||= { ...s.coins };
    } else if ((m = /^You have a total of (.+)\.$/.exec(line))) s.total = m[1];
    else {
      const made = deal(line, this.mine), moved = made || this.stow(line);
      if (!moved) return false;
      if (made) this.write(made, now, where);
      this.adjust(moved);
      this.doubt(moved);
      return true;
    }
    s.at = now;
    return true;
  }

  view() {
    const s = this.saved, purse = s.coins || null, changes = [];
    if (purse && this.first) {
      for (const name of new Set([...Object.keys(this.first), ...Object.keys(purse)])) {
        const by = (purse[name] || 0) - (this.first[name] || 0);
        if (by) changes.push({ name, by });
      }
    }
    return { coins: purse, dollars: purse && dollars(purse), total: s.total || '', bank: s.bank || '',
      banks: Object.entries(s.banks || {}).map(([name, b]) => ({ name, ...b })).sort((a, b) => b.at - a.at), at: s.at || null, changes, ledger: (s.ledger || []).slice(-200),
      gained: purse && this.first && (dollars(purse) !== null || dollars(this.first) !== null) ? Math.round(((dollars(purse) || 0) - (dollars(this.first) || 0)) * 100) / 100 : null };
  }
}

// ---- ring condition ----
const CONDITIONS = ['excellent', 'very good', 'good', 'decent', 'fairly good'];
const rank = (cond) => { const i = CONDITIONS.indexOf(cond); return i < 0 ? CONDITIONS.length : i; };

// The condition to warn about before travelling to "name", or null. The game takes
// one of the rings by that name, so the worst of them counts. from: "very good" or "off" etc.
function ringWorry(rings, name, from) {
  if (from === 'off') return null;
  const worst = rings.filter((r) => r.name.toLowerCase() === name.trim().toLowerCase()).sort((a, b) => rank(b.cond) - rank(a.cond))[0];
  return worst && rank(worst.cond) >= rank(from) ? worst.cond : null;
}

module.exports = { Money, coins, dollars, deal, ringWorry };
