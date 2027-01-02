'use strict';
// Watches your shields and your party's, and counts experience.

// Wordings follow the game's messages as Quow's triggers know them.
const COLOUR = '(dull red|bright red|wobbling orange|flickering yellow)';
const RULES = [
  ['impact', new RegExp(`^You channel magic to form an impact shield around yourself\\.$`), { up: true, note: '' }],
  ['impact', new RegExp(`^You are surrounded by a (?:${COLOUR} )?magical impact shield\\.$`), { up: true }],
  ['impact', new RegExp(`^As your shield absorbs the impact, .*\\b${COLOUR}(?: glow)?\\.$`), { up: true }],
  ['impact', new RegExp(`^Your shield changes from a ${COLOUR} to a ${COLOUR}\\.$`), { up: true }],
  ['impact', /^Your shield stops glowing .* invisibility\.$/, { up: true, note: '' }],
  ['impact', /^There is a sudden white flash\.\s+Your magical shield has broken\.$/, { up: false }],
  // Someone else casting it on you shows only this.
  ['impact', /^With a noise that sounds like "Plink!", everything around you flashes (?:yellow|red) for a moment\.$/, { up: true }],
  ['skin', /^Your skin (?:has been|has|is) (?:hardened|covered|solidified|made elastic|treated)\b/, { up: true }],
  ['skin', /^Tiny threads of metal run criss-cross all over your skin/, { up: true }],
  ['skin', /^Your? (?:feel your skin become (?:rock hard|elastic as rubber)|skin (?:feels (?:even harder|much more elastic) now|is now as .* as it can get))\.$/, { up: true }],
  ['skin', /^You feel your skin tingle as the metal powder fuses together/, { up: true }],
  ['skin', /^Your skin feels itchy; large pieces flake off/, { up: false }],
  ['skin', /^With a brief flash of magic, your (?:metallic|stony|elastic) skin falls away\.$/, { up: false }],
  ['holy', /^You are (?:(?:barely|really|perfectly) )?(?:protected|shielded) by the (?:power |protective armour |grace )of \w+\.(?:\s+You will be protected for (.+?)\.)?$/, { up: true }],
];
// Said as it goes up, and again in the report on what is up.
const FLOATS = /^(.+?) (?:is floating|begins to float) around you:?\.?$/i;
const FELL = [/^In blocking the attack (.+?) floating around you is knocked out of orbit\.$/i,
  /^You realise that (.+?) is no longer floating around you\.$/i, /^(.+?) floating around you breaks!$/i];

const bare = (name) => name.replace(/^(?:a|an|the|your|some) /i, '').toLowerCase();

class Shields {
  constructor() { this.clear(); }

  // up: true, false, or null when nothing has been seen either way.
  clear() {
    this.impact = { up: null }; this.skin = { up: null }; this.holy = { up: null };
    this.floating = []; this.floatKnown = false; this.was = {};
  }

  set(kind, change, now) {
    const s = this[kind];
    if (change.up && !s.up) s.since = now;
    if (!change.up) { delete s.since; delete s.note; }
    Object.assign(s, change);
  }

  // Returns true when something changed.
  line(raw, now = Date.now()) {
    const line = raw.replace(/^(?:> )+/, '').replace(/^\s*\*\s+/, '').trim();
    if (line === 'Arcane protection status:') {
      // A full report follows: whatever it does not list is not up.
      // Remembered while the report is read, so it does not restart their clocks.
      const was = { impact: this.impact, skin: this.skin, holy: this.holy, floating: this.floating };
      this.clear();
      this.was = was;
      for (const kind of ['impact', 'skin', 'holy']) this[kind] = { up: false };
      this.floatKnown = true;
      return true;
    }
    for (const [kind, re, change] of RULES) {
      const m = re.exec(line);
      if (!m) continue;
      const note = kind === 'impact' ? m[2] || m[1] : kind === 'holy' && m[1] ? m[1] + ' left' : undefined;
      const before = this.was[kind];
      delete this.was[kind];
      if (change.up && !this[kind].up && before?.since) this[kind] = { ...before };
      this.set(kind, note === undefined ? change : { ...change, note }, now);
      return true;
    }
    let m;
    if ((m = FLOATS.exec(line))) {
      const name = bare(m[1]);
      if (!this.floating.some((f) => f.name === name)) this.floating.push({ name, since: this.was.floating?.find((f) => f.name === name)?.since ?? now });
      this.floatKnown = true;
      return true;
    }
    // More than one: "A knife and a Tsortean metal shield are floating around you."
    if ((m = /^(.+?) are floating around you:?\.?$/i.exec(line))) {
      for (const one of m[1].split(/, | and /)) {
        const name = bare(one);
        if (!this.floating.some((f) => f.name === name)) this.floating.push({ name, since: this.was.floating?.find((f) => f.name === name)?.since ?? now });
      }
      this.floatKnown = true;
      return true;
    }
    for (const re of FELL) {
      if ((m = re.exec(line))) {
        this.floating = this.floating.filter((f) => f.name !== bare(m[1]));
        this.floatKnown = true;
        return true;
      }
    }
    return false;
  }

  view() { return { impact: this.impact, skin: this.skin, holy: this.holy, floating: this.floating, floatKnown: this.floatKnown }; }
}

// What the game says about other people's protection (wordings as Quow's triggers know them).
const GLOW = '(dull red|bright red|wobbling orange|flickering yellow)';
const REPORT = [
  ['impact', new RegExp(`^(?:She|He|It) is surrounded by a (?:${GLOW} )?magical impact shield\\.$`)],
  ['skin', /^(?:His|Her|Its) skin (?:has been|has|is) (?:hardened|covered|solidified|made elastic|treated)\b/],
  ['skin', /^Tiny threads of metal run criss-cross all over (?:her|his|its) skin/],
  ['holy', /^(?:She|He|It) is (?:(?:barely|really|perfectly) )?(?:protected|shielded) by the (?:power |protective armour |grace )of /],
];
// [what, pattern, up]. Each pattern captures the person as "who".
const EVENTS = [
  ['impact', /^With a noise that sounds like "Plink!", the air around (?<who>.+?) flashes (?:yellow|red) for a moment\.$/, true],
  ['impact', /^You channel magic to form an impact shield around (?<who>.+?)\.$/, true],
  ['impact', new RegExp(`^A (?<glow>${GLOW.slice(1, -1)}) glow appears around (?<who>.+?)\\.$`), true],
  ['impact', new RegExp(`^The ${GLOW} glow around (?<who>.+?) becomes (?<glow>${GLOW.slice(1, -1)})\\.$`), true],
  ['glowgone', new RegExp(`^The ${GLOW} glow around (?<who>.+?) disappears\\.$`), true],
  ['impact', /^There is a sudden white flash around (?<who>.+?)\.$/, false],
  ['skin', /^(?<who>.+?)'s skin becomes (?:elastic as rubber|rock hard)\.$/, true],
  ['skin', /^The metal powder fuses together into metal bands on (?<who>.+?)'s skin\.$/, true],
  ['skin', /^(?<who>.+?)'s skin is now as (?:elastic|thickly covered|hard) as it can get\.$/, true],
  ['skin', /^(?<who>.+?) scratches (?:himself|herself|itself), and large pieces of skin flake off\.$/, false],
  ['skin', /^There is a brief flash of magic, and something falls away from (?<who>.+?)'s skin\.$/, false],
  ['float', /^(?<item>.+?) begins to float around (?<who>.+?)\.$/, true],
  ['float', /^In blocking the attack (?<item>.+?) floating around (?<who>.+?) is knocked out of orbit\.$/, false],
  ['float', /^(?<item>.+?) floating around (?<who>.+?) breaks!$/, false],
];

// A wizard's raised skeleton is not in the game's group, but its shield matters as much.
const MINION = 'Skeleton warrior';
const OWN = {
  raised: /^The skeleton warrior moves to defend you\.$/,
  shielded: /^You channel magic to form an impact shield around the skeleton warrior\.$/,
  // Only your own would step in front of a blow meant for you.
  defends: /\bat you\b.* but the skeleton warrior (?:\w+ )?(?:blocks|parries)\b/,
  absorbs: /\bat the skeleton warrior\b.* but its magical shielding absorbs\b/,
  fading: /^You feel your mental connection to the skeleton weakening\b/,
  gone: /^(?:You lose your mental control over the skeleton|The skeleton warrior dies)\.$/,
};
// How "group status brief" words another member's health and guild points (wordings as used by Quow).
const HEALTH = { unhurt: 100, 'almost unhurt': 95, scratched: 90, 'slightly hurt': 80, 'slightly injured': 70, injured: 60,
  'slightly wounded': 50, wounded: 40, 'badly wounded': 30, 'heavily wounded': 20, 'seriously wounded': 15,
  'critically wounded': 10, 'near death': 5 };
const POINTS = { refreshed: 100, 'clear of mind': 90, concentrated: 80, 'slightly confused': 70, confused: 60,
  'slightly fatigued': 50, fatigued: 40, 'very fatigued': 30, 'highly fatigued': 20, 'severely fatigued': 10, 'near unconscious': 5 };
const STATUS = new RegExp(`^([A-Z][a-z]+) is (${Object.keys(HEALTH).join('|')}) and (${Object.keys(POINTS).join('|')})\\.$`);
const GHOST = /^([A-Z][a-z]+) is perfectly healthy, for a ghost\.$/;

const unknown = () => ({ impact: { up: null }, skin: { up: null }, holy: { up: null }, floating: [], floatKnown: false });

class PartyShields {
  constructor() { this.clear(); }

  clear() { this.people = new Map(); this.reading = null; this.minion = null; }

  dismiss(name) { if (name === MINION) this.minion = null; }

  // The skeleton's own lines. Returns true when its row changed.
  follow(text) {
    if (OWN.raised.test(text)) { this.minion = { ...unknown(), impact: { up: false }, skin: { up: false } }; return true; }
    if (OWN.shielded.test(text)) { this.minion ||= unknown(); this.minion.impact = { up: true }; return true; }
    if (!this.minion) {
      if (!OWN.defends.test(text)) return false;
      this.minion = unknown();
      return true;
    }
    if (OWN.gone.test(text)) { this.minion = null; return true; }
    if (OWN.fading.test(text)) { this.minion.fading = true; return true; }
    if (OWN.absorbs.test(text) && !this.minion.impact.up) { this.minion.impact = { up: true }; return true; }
    return false;
  }

  person(name) {
    if (!this.people.has(name)) this.people.set(name, { impact: { up: null }, skin: { up: null }, holy: { up: null }, floating: [], floatKnown: false });
    return this.people.get(name);
  }

  // A report lists only what is up, so everything else starts as down.
  begin(name) {
    const { health, points, checked } = this.people.get(name) || {};
    this.people.set(name, { impact: { up: false }, skin: { up: false }, holy: { up: false }, floating: [], floatKnown: true,
      ...(health && { health, points, checked }) });
  }

  // members: first names of those in your group; me: your own name, whose shields are kept elsewhere.
  // Returns { changed, found, broke } where found is a name a report showed to be in the group,
  // and broke is set when your skeleton has just lost its shield.
  line(raw, members, me = '') {
    const line = raw.replace(/^(?:> )+/, '');
    const text = line.trim();
    let m;
    if ((m = STATUS.exec(text) || GHOST.exec(text))) {
      this.reading = null;
      const [, name, health, points] = m;
      if (name === me) return { changed: false };
      Object.assign(this.person(name), { checked: Date.now(),
        health: health ? { word: health, pct: HEALTH[health] } : { word: 'dead', pct: 0 },
        points: points ? { word: points, pct: POINTS[points] } : null });
      return { changed: true, found: name };
    }
    if ((m = /^Arcane protection for ([A-Z][a-z]+):-$/.exec(text))) {
      this.reading = m[1] === me ? null : m[1];
      if (!this.reading) return { changed: false };
      this.begin(this.reading);
      return { changed: true, found: this.reading };
    }
    // Full names carry titles and surnames; the group knows people by first name.
    const known = (who) => members.find((n) => n !== me && new RegExp(`\\b${n}\\b`).test(who));
    if ((m = /^(.+?) has no arcane(?: or divine)? protection\.$/.exec(text))) {
      this.reading = null;
      const name = known(m[1]) || (/^[A-Z][a-z]+$/.test(m[1]) && m[1] !== me ? m[1] : null);
      if (!name) return { changed: false };
      this.begin(name);
      return { changed: true, found: name };
    }
    if (this.reading) {
      // The report's lines are indented; anything else ends it.
      if (!text) return { changed: false };
      if (/^\s/.test(line)) return { changed: this.detail(this.person(this.reading), text.replace(/^\*\s+/, '')) };
      this.reading = null;
    }
    if (this.follow(text)) return { changed: true };
    for (const [kind, re, up] of EVENTS) {
      if (!(m = re.exec(text))) continue;
      const mine = this.minion && /^the skeleton warrior$/i.test(m.groups.who);
      const name = mine ? MINION : known(m.groups.who);
      if (!name) return { changed: false };
      const p = mine ? this.minion : this.person(name);
      if (kind === 'glowgone') delete p.impact.note;
      else if (kind === 'float') {
        const item = bare(m.groups.item);
        p.floating = p.floating.filter((f) => f.name !== item);
        if (up) p.floating.push({ name: item });
        p.floatKnown = true;
      } else p[kind] = up ? { up, ...(m.groups.glow && { note: m.groups.glow }) } : { up };
      return { changed: true, ...(mine && kind === 'impact' && !up && { broke: MINION }) };
    }
    return { changed: false };
  }

  detail(p, line) {
    for (const [kind, re] of REPORT) {
      const m = re.exec(line);
      if (!m) continue;
      p[kind] = { up: true, ...(kind === 'impact' && m[1] && { note: m[1] }) };
      return true;
    }
    const m = /^(.+?) (?:is|are) floating around (?:him|her|it):?\.?$/i.exec(line);
    if (!m) return false;
    for (const one of m[1].split(/, | and /)) p.floating.push({ name: bare(one) });
    return true;
  }

  view(members, me = '') {
    const others = members.filter((n) => n !== me && n !== MINION).map((name) => ({ name, ...(this.people.get(name) || unknown()) }));
    return this.minion ? [...others, { name: MINION, ...this.minion }] : others;
  }
}

// Who has killed what since joining, from the deaths you are there to see. The game tells nobody
// else's experience, so this is the nearest thing to who is earning it.
class GroupKills {
  constructor() { this.clear(); }

  clear() { this.group = null; this.tally = new Map(); }

  // names: you and the others now in the group. A different group starts everyone again.
  keep(names, group = null, now = Date.now()) {
    if (group !== this.group) this.tally.clear();
    this.group = group;
    for (const name of this.tally.keys()) if (!names.includes(name)) this.tally.delete(name);
    for (const name of names) if (!this.tally.has(name)) this.tally.set(name, { kills: 0, since: now });
  }

  line(raw) {
    const line = raw.replace(/^(?:> )+/, '').trim();
    let name = /^You kill .+\.$/.test(line) ? 'You' : null;
    const blow = !name && /^([^\[\]:"]{2,60}?) deals the death blow to (?!you\b).+\.$/.exec(line);
    if (blow) {
      name = [...this.tally.keys()].find((n) => n !== 'You'
        && (n === MINION ? /^(?:the )?skeleton warrior$/i : new RegExp(`\\b${n}\\b`)).test(blow[1]));
    }
    const one = name && this.tally.get(name);
    if (one) one.kills++;
    return Boolean(one);
  }

  view() { return [...this.tally].map(([name, one]) => ({ name, ...one })); }
}

// Experience only counts upwards: spending it on levels is not losing it.
class XpMeter {
  constructor() { this.reset(); }
  reset() { this.earned = 0; this.since = null; this.last = null; this.points = []; }
  update(xp, now = Date.now()) {
    if (!Number.isFinite(xp)) return false;
    const first = this.last === null;
    if (first) this.since = now; else if (xp > this.last) this.earned += xp - this.last;
    const changed = first || xp !== this.last;
    this.last = xp;
    // [when, earned so far] for the graph, thinned out when it grows long.
    if (first || this.points[this.points.length - 1][1] !== this.earned) this.points.push([now, this.earned]);
    if (this.points.length > 400) this.points = this.points.filter((p, i, all) => i % 2 === 0 || i === all.length - 1);
    return changed;
  }
  view() { return { earned: this.earned, since: this.since, points: this.points }; }
}

module.exports = { Shields, PartyShields, GroupKills, XpMeter };
