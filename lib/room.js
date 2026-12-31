'use strict';
// Works out who and what is in the room from the game's sentences.

const NUMBERS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, many: 6 };
const SHORT = { n: 'north', s: 'south', e: 'east', w: 'west', ne: 'northeast', nw: 'northwest',
  se: 'southeast', sw: 'southwest', u: 'up', d: 'down' };

const KINDS = [
  ['portal', /\b(portal|(?:mysterious|burning|flaming|fiery|blazing) [\w' ]*\b(?:door|doorway|archway|gate))\b/],
  ['scenery', /\b(numberplate|lanterns|lamp|lamp post|pole|sign|signpost|bench|table|chair|desk|fountain|statue|door|board|stall|cart|well(?!-)|tree|bush|altar|shelf|counter|booth|fireplace|barrel|lantern|brazier|notice|plaque|pillory|pedestal|geraniums|flowerpot|planter|balance|scales|workbench|stool)\b/],
  ['item', /\b(torch(es)?|dead hands|handbills?|leaflets?)\b/],
  ['bird', /\b(starling|sparrow|finch|pigeon|bird|crow|raven|duck|chicken|goose|swan|owl|parrot|seagull)s?\b/],
  ['cloud', /\bcloud\b/],
  ['horse', /\b(horse|pony|mare|stallion|donkey|mule)s?\b/],
  ['camel', /\bcamels?\b/],
  ['broom', /\bbroom(stick)?s?\b/],
  ['carpet', /\bflying (carpet|rug)\b/],
  ['vehicle', /\b(carriage|coach|wagon)s?\b(?!\s*(?:driver|man))/],
  ['swarm', /\bswarm\b/],
  ['animal', /\b(spaniel|squirrel|mongrel|puppy|kitten|hound|terrier|chicken|piglet|lamb|hedgehog|ferret|weasel|dog|cat|rat|horse|pig|hog|sow|boar|ox|bull|cow|goat|sheep|camel|wolf|bear|rabbit|mouse|mice|donkey|mule|frog|snake|spider)s?\b/],
  ['troll', /\btrolls?\b/],
  ['dwarf', /\b(dwarf|dwarves|gnome|gnomes)\b/],
  ['wizard', /\b(wizards?|professor|lecturer|archchancellor|librarian|student|bursar|dean|senior wrangler)\b/],
  ['witch', /\bwitch(es)?\b/],
  ['priest', /\b(priest|priests|priestess|priestesses|monks?|nuns?)\b/],
  ['guard', /\b(guards?|bodyguards?|watchman|watchmen|soldiers?|mercenary|mercenaries|sergeant|captain|warriors?)\b/],
];
const ITEMS = [
  ['weapon', /\b(sword|dagger|knife|poniard|axe|staff|mace|spear|katar|hook|bow|club|flail)s?\b/],
  ['money', /\b(coins?|pence|dollars?|money|purse|oboli|obolus|derechmi|(deca)?drachm(a|ae)|staters?|talona)\b/],
  ['bag', /\b(bag|pack|sack|satchel|backpack|knapsack|pouch|box|chest)(es|s)?\b/],
  ['clothing', /\b(shirt|trousers|dress|robe|hat|boots?|shoes?|cloak|gloves?|helmet|mail|skirt|jacket|coat|badge)\b/],
  ['jewel', /\b(ring|rings|amulet|necklace|earrings?|bracelet|gem|blorple?)\b/],
  ['corpse', /\b(corpse|remains|skeleton)s?\b/],
  ['fish', /\b(fish|haddock|herring|cod|salmon|eel|squid)\b/],
  ['paper', /\b(paper|parchment|letter|handbill|leaflet|newspaper)s?\b/],
  ['cloth', /\b(cloth|bandages?|rags?)\b/],
];

// A burning portal hurts whoever goes through it.
const BURNING = /\b(burn\w*|flam\w*|fiery|blaz\w*|fire|on fire)\b/i;
const SKETCH = /^(?:You start|[^\[\]:"]{2,60}? starts) to sketch a door in the air\b/;
const SOLID = /^An? (.{3,80}?) solidifies with a satisfying thump\.$/;
const FORMING = 'forming portal';

const singular = (w) => w
  .replace(/^dwarves$/, 'dwarf').replace(/^mercenaries$/, 'mercenary').replace(/men$/, 'man')
  .replace(/(ch|sh|ss|x)es$/, '$1').replace(/ies$/, 'y').replace(/([^s])s$/, '$1');

function entity(phrase, onGround) {
  let name = phrase.replace(/\s*\((?:hiding|invisible)\)/g, '').trim();
  let count = 1;
  const first = name.split(' ')[0].toLowerCase();
  const article = /^(a|an|the|one|some)$/.test(first);
  const many = NUMBERS[first] || (/^\d+$/.test(first) ? +first : 0);
  if (article || many) name = name.slice(first.length).trim();
  if (many) count = many;
  if (!name || name.length > 90) return null;
  // Scraps of a wrapped exit list are not people.
  if (/^(?:here|and|(?:north|south)?(?:east|west)?(?: and)?|north|south|up|down)$/i.test(name)) return null;
  const low = name.toLowerCase();

  // Players are listed by name, often with a title: "Sir Fred the Bold".
  const player = !article && !many && !onGround && /^[A-Z][\w'-]*(,? (?:(?:the|of|von|van|de) )?[A-Z\"'(][\w'\")-]*)*$/.test(name.replace(/\b(Mr|Mrs|Ms|Dr|St)\./g, '$1'));
  const table = onGround ? [...ITEMS, ...KINDS.slice(0, 2)] : KINDS;
  let kind = table.find(([, re]) => re.test(low))?.[0] || (onGround ? 'item' : 'person');
  if (player) kind = 'player';
  else if (kind === 'person' && COINS.test(low)) kind = 'money';

  // The word to type: "large yellow dog" is "dog", "Professor of Law" is "professor".
  const head = name.split(/ (?:of|with|in|from) /)[0].split(' ');
  let word = (player ? head.find((w) => !TITLES.test(w)) || head[0] : head[head.length - 1]).toLowerCase().replace(/[^a-z'-]/g, '');
  if (count > 1) word = singular(word);
  if (count > 1) name = name.split(' ').map((w, i, a) => (i === a.length - 1 ? singular(w) : w)).join(' ');
  if (kind === 'portal') return { name, count, kind, word: 'portal', ground: onGround, state: 'closed', burning: BURNING.test(low) };
  return { name, count, kind, word, ground: onGround };
}

const WEATHER = /^It is an? [\w, -]+'s (?:pre-dawn|dawn|morning|midday|noon|afternoon|dusk|evening|twilight|night|midnight)\b/i;
const CHATTER = /^[\[(*>]|\btells? (?:you|the)\b|\b(?:says?|asks?|exclaims?|shouts?|whispers?|yells?)\b[^.:"]{0,40}:/;
// "and" also joins colours ("a white and gold cloud"), so only split where a new thing begins.
// A wizard's octogram: glowing while the magic lasts, or simply part of the floor.
// Part of how a room looks, so it comes just before that room's exits.
const SEEN_GLOWING = /\bAn? (?:[\w-]+ )?octogram\b[^.:"]*\bglows in eldritch fashion\b/;
// Happening where you stand.
const LIGHTS = /\boctogram\b[^.:"]*\bbegins to glow\b|^The octogram (?:glows|pulses)\b/;
const GONE = /^The octogram (?:flickers|fades|disappears|vanishes)\b/;
const CHALKED = /\boctogram\b[^.]*\b(?:floor|ground|flagstones)\b|\b(?:floor|ground|flagstones)\b[^.]*\boctogram\b/i;

const list = (s) => s.split(/, | and (?=(?:[Aa]n?|[Tt]he|[Oo]ne|[Ss]ome|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|many|\d+) |[A-Z])/)
  // A comma before the last "and" would otherwise leave "and a sailor".
  .map((x) => x.trim().replace(/^and (?=(?:an?|the|one|some|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|many|\d+) |[A-Z])/, '')).filter(Boolean);
const HERE = /\b(?:here|on the (?:ground|floor))\b[^.]*\.$| (?:is|are) (?:standing|sitting|lying|kneeling|sleeping|resting|leaning|crouching|perched|floating|hovering)\b[^.]*\.$/;
const NEXT = /(?:, | and )(?=(?:[Aa]n?|[Tt]he|[Oo]ne|[Ss]ome(?:one)?|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|many|\d+) |[A-Z])/;
// What is in a room comes as one sentence; description text runs to several.
const SENTENCES = /(?<!\b(?:Mr|Mrs|Ms|Dr|St))[.!?]\s+[A-Z"]/;
const COINS = /\b(?:coins?|pence|penny|dollars?|oboli|obolus|derechmi|(?:deca)?drachm(?:a|ae)|staters?|talona)\b(?!-)/;
const TITLES = /^(?:sir|dame|lord|lady|dr|doctor|mr|mrs|ms|miss|brother|sister|father|mother|lance|corporal|sergeant|captain|constable|grand|archchancellor|king|queen|prince|princess|duke|duchess|baron|baroness|count|countess)$/i;

// "A is perched on the lamp and B and C are standing here." -> A, B, C
function parseContents(line) {
  if (!HERE.test(line) || SENTENCES.test(line) || /\blegal tender\b/.test(line) || /^(You|There|This|It|He|She|Here|They)\b/.test(line) || /^\[|: /.test(line)) return null;
  const parts = line.replace(/\.$/, '').split(/ (?:is|are) /);
  if (parts.length < 2 || /\bhere\b/.test(parts[0])) return null;
  const found = [];
  let subject = parts[0];
  for (let i = 1; i < parts.length; i++) {
    let predicate = parts[i], next = '';
    if (i < parts.length - 1) {
      // The next subject starts with "a", "the", a number or a name, not "and begging".
      const cut = NEXT.exec(predicate);
      if (!cut) return null;
      next = predicate.slice(cut.index + cut[0].length);
      predicate = predicate.slice(0, cut.index);
    }
    const ground = /\bon the (?:ground|floor)\b/.test(predicate);
    for (const p of list(subject)) {
      // "Further up it is a quiet street" is the description talking, not somebody.
      if (/^(?:further|but|it)\b/i.test(p) || (/\bit$/.test(p) && !/ attached to it$/.test(p))) return null;
      // "Fred Smith, the Grand Master of Somewhere" is one person, not two.
      if (/^the [A-Z]/.test(p) && found[found.length - 1]?.kind === 'player') continue;
      // "...with an olive note and a silver note attached to it" is one thing.
      if (/ attached to it$/.test(p) && !/ with /.test(p)) continue;
      // "...near the wall, sheltered from wind and rain" says where a thing is, not who is there.
      if (/^(?:sheltered|protected|shielded|safe|hidden|out of)\b/.test(p)) continue;
      const e = entity(p, ground);
      // Whatever is hanging up or perched on a bracket is a fitting, not a person.
      if (e?.kind === 'person' && /^(?:hanging(?! (?:around|about))|perched on a[\w -]*\bbracket|nailed|mounted|painted)\b/.test(predicate)) e.kind = 'scenery';
      if (e) found.push(e);
    }
    subject = next;
  }
  return found.length ? found : null;
}

function exitList(s) {
  return s.split(/, | and |,/).map((x) => x.trim().toLowerCase()).map((x) => SHORT[x] || x).filter(Boolean);
}

function parseExits(line) {
  let m = /^There (?:is|are) [\w-]+ obvious exits?: (.+)\.$/.exec(line);
  if (m) return exitList(m[1]);
  // Brief mode, for example: "Market Street [n,s,se]."
  m = /[(\[]((?:n|s|e|w|ne|nw|se|sw|u|d)(?:, ?(?:n|s|e|w|ne|nw|se|sw|u|d|[a-z ]+))*)[)\]]\.?$/.exec(line);
  return m ? exitList(m[1]) : null;
}

// The many ways of walking. "moves into the hall from the north" needs the "from".
const GO = '(?:moves?|wanders?|strolls?|walks?|runs?|limps?|flies|fly|trudges?|marches|march|swaggers?|saunters?|hobbles?|staggers?|rushes|rush|charges?|slithers?|crawls?|hops?|scurries|scurry|bounds?|gallops?|trots?|floats?|drifts?|sneaks?|skips?|stumbles?|shuffles?|strides?|ambles?|struts?|lumbers?|creeps?|bounces?|swims?|stomps?|tiptoes?|waddles?)';
const WHO = '^([^\\[\\]:"]{2,90}?)';
// The last few are what the game says when directions are relative to the way you face.
const WAY = '(?:north|south|east|west|northeast|northwest|southeast|southwest|up|upwards|down|downwards|out|outside|inside|(?:forward|backward)(?:-(?:left|right))?|left|right)';
const ARRIVES = new RegExp(`${WHO} (?:(?:arrives?|enters?)(?: [\\w' -]+?)?|(?:wanders?|strolls?) in|${GO} (?:in(?: \\w+ly)?|into [\\w' -]+?)(?= from ))(?: from [\\w' -]+)?\\.$`);
const DEPARTS = new RegExp(`${WHO} (?:(?:leaves?|${GO})(?: (?:out of|from) [\\w' -]+?)?(?: out(?: \\w+ly)?)?(?: to the)? ${WAY}|leaves|dies|disappears|disappear|vanishes|vanish)(?: [\\w' -]+ly)?\\.$`);
const PUTS = new RegExp(`${WHO} drops? (.+?)(?: on(?:to)? the (?:floor|ground))?\\.$`);
const TAKES = new RegExp(`${WHO} (?:gets?|picks? up|takes?) (.+?)(?: from the (?:floor|ground))?\\.$`);

// Burying is worded two ways: "You bury ..." and "You tidy up the place, clearing away ...".
const BURIES = /^(?:You|[^\[\]:"]{2,60}?) (?:tid(?:y|ies) up the place, clearing away|bur(?:y|ies)) (.+?)\.$/;

// "You kill the sailor." or "The postman deals the death blow to the dog."
const KILLS = /^(?:You kill|[^\[\]:"]{2,60}? (?:kills|deals the death blow to)) (.+?)\.$/;

// Doors: the description says which way they are, later messages whether they are open.
const DIRECTION = /\b(northeast|northwest|southeast|southwest|north|south|east|west)\b/gi;
function doorsIn(description) {
  const found = {};
  // "There is a door to the south with a plaque, and another leading north."
  for (const clause of description.split(/[.;]\s+|, and /)) {
    if (!/\bdoors?\b|\banother\b/i.test(clause)) continue;
    const ways = [...new Set((clause.match(DIRECTION) || []).map((d) => d.toLowerCase()))];
    if (ways.length === 1) found[ways[0]] = clause.toLowerCase();
  }
  return found;
}
const DOOR = /^(?:You (open|close)|([^\[\]:"]{2,60}?) (opens|closes)) the ([\w' -]*?)\bdoors?\.$/;
const SHUT = /^The (north|south|east|west|northeast|northwest|southeast|southwest) door is closed\.$/i;

// Outdoors the game draws a small map down the left of the room text.
const GUTTER = /^[ *&$@%#|x\\\/\-+^=<>]{7,} (?=[A-Za-z"'])/;
const ART = /^[ *&$@%#|x\\\/\-+^=<>]*[*&$@%#|\\\/+^][ *&$@%#|x\\\/\-+^=<>]*$/;
// Out in the country the map is letters (e, G, f...), set apart from the words by two spaces.
const COUNTRY = /^(?=[^"'.,]{0,24}?(?:[#@~*$&%|\\\/+^]|eee))[ eEfFgGmMbBx*$&@%#~|\\\/\-+^=<>]{5,}  +(?=[A-Za-z"'])/;
// { text, beside } where beside means it sat next to the map; text is null for map alone.
function ungutter(line) {
  if (ART.test(line)) return { text: null, beside: true };
  const m = COUNTRY.exec(line) || GUTTER.exec(line);
  return m ? { text: line.slice(m[0].length).trimEnd(), beside: true } : { text: line, beside: false };
}

class Scene {
  constructor() { this.things = []; this.exits = []; this.seen = new Set(); this.described = 0; this.desc = ''; this.prose = []; this.weather = ''; this.doorState = {}; }

  clear() { this.things = []; this.exits = []; this.seen.clear(); this.doorState = {}; this.octogram = undefined; }

  // The server says we are somewhere new. Keep a description that has only just arrived.
  moved() {
    if (Date.now() - this.described < 1500) return false;
    this.clear();
    return true;
  }

  add(e) {
    if (e.burning) this.danger = e.name;
    const same = this.things.find((t) => t.name.toLowerCase() === e.name.toLowerCase() && t.ground === e.ground);
    if (same) same.count += e.count; else if (this.things.length < 60) this.things.push(e);
  }

  remove(e, onGround) {
    const i = this.things.findIndex((t) => t.name.toLowerCase() === e.name.toLowerCase() && (!onGround || t.ground));
    if (i < 0) return false;
    this.things[i].count -= e.count;
    if (this.things[i].count < 1) this.things.splice(i, 1);
    return true;
  }

  // Is this somebody we can see in the room?
  present(subject) {
    return list(subject).some((p) => {
      const e = entity(p, false);
      return e && this.things.some((t) => !t.ground && t.name.toLowerCase() === e.name.toLowerCase());
    });
  }

  // "the east door" says which; "the solid oak door" has to be matched with the description.
  setDoor(name, state) {
    const words = name.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let way = words.find((word) => word.match(DIRECTION)?.[0] === word);
    if (!way) {
      const seen = Object.entries(doorsIn(this.desc));
      const match = seen.filter(([, clause]) => words.some((word) => clause.includes(word)));
      way = match.length === 1 ? match[0][0] : seen.length === 1 && !match.length ? seen[0][0] : null;
    }
    if (!way) return false;
    this.doorState[way] = state;
    return true;
  }

  portals() { return this.things.filter((t) => t.kind === 'portal'); }
  drop(thing) { this.things.splice(this.things.indexOf(thing), 1); }

  // A wizard's portal: sketched, solid, opened, gone. Returns undefined if the line is about something else.
  portal(line) {
    let m;
    if (SKETCH.test(line)) {
      if (this.portals().some((t) => t.name === FORMING)) return false;
      this.add({ name: FORMING, count: 1, kind: 'portal', word: 'portal', ground: false, state: 'forming', burning: false });
      return true;
    }
    if ((m = SOLID.exec(line))) {
      this.portals().filter((t) => t.name === FORMING).forEach((t) => this.drop(t));
      this.add({ name: m[1], count: 1, kind: 'portal', word: 'portal', ground: false, state: 'closed', burning: BURNING.test(m[1]) });
      return true;
    }
    // Its name can be anything ("a dirty piece of fur"), so match what is here.
    const named = (name) => this.portals().find((t) => t.name.toLowerCase() === name.toLowerCase() || (name.toLowerCase() === 'portal' && t.name !== FORMING));
    if ((m = /^(?:You (open|close)|[^\[\]:"]{2,60}? (opens|closes)) the (.+?)\.$/.exec(line)) && named(m[3])) {
      named(m[3]).state = (m[1] || m[2]).startsWith('open') ? 'open' : 'closed';
      return true;
    }
    if ((m = /^The (.+?) (?:disappears|vanishes|fades|falls|crumbles|collapses|dissipates|evaporates)\b[^:"]*[.!]$/.exec(line)) && named(m[1])) {
      this.drop(named(m[1]));
      return true;
    }
    return undefined;
  }

  // Returns true when the picture needs redrawing.
  line(raw) {
    const line = raw.replace(/^(?:> )+/, '').trim();
    if (!line) return false;
    // What is seen through a door or portal is another room, up to its exit list.
    if (/^You look through the [\w' -]+:$/.test(line)) { this.through = 40; return false; }
    if (this.through) {
      this.through = parseExits(line) || /^\[[^\]]+\]$/.test(line) ? 0 : this.through - 1;
      // A title means you have moved, so that one is yours.
      if (!/^\[[^\]]+\]$/.test(line)) return false;
    }
    // A room's title starts its description afresh.
    if (/^\[[^\]]+\]$/.test(line)) { this.prose = []; this.glowing = false; }
    let lit = false;
    if (!CHATTER.test(line)) {
      if (GONE.test(line)) { this.glowing = false; this.octogram = ''; return true; }
      if (SEEN_GLOWING.test(line)) this.glowing = true;
      else if (LIGHTS.test(line)) { this.octogram = 'glowing'; lit = true; }
    }
    const exits = parseExits(line);
    if (exits) {
      this.clear(); this.exits = exits; this.described = Date.now();
      // The room's description is the prose that came just before its exits.
      this.desc = this.prose.join(' '); this.prose = [];
      if (this.glowing) this.octogram = 'glowing';
      this.glowing = false;
      return true;
    }
    const portal = this.portal(line);
    if (portal !== undefined) return portal;
    let door;
    if ((door = DOOR.exec(line))) return this.setDoor(door[4], (door[1] || door[3]).startsWith('open') ? 'open' : 'closed');
    if ((door = SHUT.exec(line))) return this.setDoor(door[1], 'closed');
    if (WEATHER.test(line)) { this.weather = line; return true; }
    // Long sentences that are not speech may be the description of the room.
    if (line.length > 80 && /[.!?]$/.test(line) && !CHATTER.test(line) && !parseContents(line)) this.prose = [...this.prose, line].slice(-4);

    let m;
    if ((m = /^([A-Z][^\[\]:"]{1,60}?) follows you(?: [\w ]+)?\.$/.exec(line))) {
      let changed = false;
      list(m[1]).forEach((p) => {
        const e = entity(p, false);
        if (e && !this.things.some((t) => t.name === e.name)) { this.add(e); changed = true; }
      });
      return changed;
    }
    const contents = parseContents(line);
    if (contents) {
      if (this.seen.has(line)) return false;
      this.seen.add(line);
      // An octogram lying here belongs on the floor, not among the things.
      for (const e of contents) {
        if (/\boctogram$/i.test(e.name)) this.octogram ||= 'chalk'; else this.add(e);
      }
      return true;
    }
    // Some shopkeepers are only ever said to be busy, never to be standing here.
    if ((m = /^(Master (Weestone|Schmit)) is \w+ing\b[^:"]*\.$/.exec(line))) {
      if (this.present(m[1])) return false;
      this.add({ name: m[1], count: 1, kind: 'person', word: m[2].toLowerCase(), ground: false });
      return true;
    }
    if ((m = ARRIVES.exec(line)) && !/^You\b/.test(m[1])) {
      list(m[1]).forEach((p) => { const e = entity(p === 'Someone' ? 'someone' : p, false); if (e) this.add(e); });
      return true;
    }
    if ((m = DEPARTS.exec(line)) && !/^You\b/.test(m[1])) {
      let changed = false;
      list(m[1]).forEach((p) => { const e = entity(p === 'Someone' ? 'someone' : p, false); if (e) changed = this.remove(e) || changed; });
      return changed;
    }
    if ((m = KILLS.exec(line)) && !CHATTER.test(line)) {
      const e = entity(m[1], false);
      // Only somebody who is here, so "Sneed kills time." leaves no body.
      const alive = e && this.things.find((t) => !t.ground && t.name.toLowerCase() === e.name.toLowerCase());
      if (!alive) return false;
      this.remove({ name: alive.name, count: 1 });
      const body = entity('the corpse of ' + m[1].replace(/^the (?=(.))/i, (_, first) => (/[aeiou]/i.test(first) ? 'an ' : 'a ')), true);
      if (body) this.add(body);
      return true;
    }
    if ((m = BURIES.exec(line)) && !CHATTER.test(line)) {
      let changed = false;
      for (const p of list(m[1])) {
        const e = entity(p, true);
        if (!e) continue;
        if (this.remove(e, true)) { changed = true; continue; }
        // The sentence may go on to say where it went, so look for what lies here in it.
        const lying = this.things.find((t) => t.ground && t.kind === 'corpse' && p.toLowerCase().includes(t.name.toLowerCase()));
        if (lying) changed = this.remove({ name: lying.name, count: e.count }, true) || changed;
      }
      return changed;
    }
    // Somebody else dropping or picking things up. Only people who are here count,
    // so "The sun drops below the horizon" adds nothing.
    if ((m = PUTS.exec(line)) && this.present(m[1])) {
      list(m[2]).forEach((p) => { const e = entity(p, true); if (e) this.add(e); });
      return true;
    }
    if ((m = TAKES.exec(line)) && this.present(m[1])) {
      let changed = false;
      list(m[2]).forEach((p) => { const e = entity(p, true); if (e) changed = this.remove(e, true) || changed; });
      return changed;
    }
    if ((m = /^You (?:get|pick up|take) (.+?)(?: from the (?:floor|ground))?\.$/.exec(line))) {
      let changed = false;
      list(m[1]).forEach((p) => { const e = entity(p, true); if (e) changed = this.remove(e) || changed; });
      return changed;
    }
    if ((m = /^You drop (.+?)\.$/.exec(line)) || (m = /\bmakes you drop (.+?)\.$/.exec(line))) {
      list(m[1]).forEach((p) => { const e = entity(p, true); if (e) this.add(e); });
      return true;
    }
    return lit;
  }

  view() {
    const doors = {};
    for (const way of Object.keys(doorsIn(this.desc))) doors[way] = 'unknown';
    const octogram = this.octogram ?? (CHALKED.test(this.desc) ? 'chalk' : '');
    return { things: this.things, exits: this.exits, desc: this.desc, weather: this.weather, octogram, doors: { ...doors, ...this.doorState } };
  }
}

module.exports = { Scene, ungutter, parseContents, parseExits, doorsIn };
