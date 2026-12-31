'use strict';
// Works out what your character looks like from the game's "l me" description.
// look holds only what the text says; anything missing is left to the drawing.

// Longest first, so "dark red" wins over "red" and "ice blue" over "blue".
const COLOURS = ['dark red', 'dark blue', 'dark green', 'dark brown', 'light blue', 'ice blue', 'frost blue', 'sea green', 'midnight blue',
  'ruby', 'crimson', 'scarlet', 'red', 'orange', 'amber', 'golden', 'gold', 'yellow', 'blonde', 'emerald', 'green', 'sapphire', 'azure', 'blue',
  'violet', 'purple', 'pink', 'brown', 'chestnut', 'auburn', 'ginger', 'tan', 'black', 'ebony', 'white', 'snowy', 'silver', 'grey', 'gray', 'pale'];

const clean = (s) => s.toLowerCase().replace(/-/g, ' ');

// The colour mentioned nearest the end of a phrase ("long, white silk" is white).
function colour(phrase) {
  const text = clean(phrase);
  let best = null, at = -1;
  for (const name of COLOURS) {
    const found = new RegExp(`\\b${name}\\b`, 'g');
    let m;
    while ((m = found.exec(text))) if (m.index + name.length > at) { best = name; at = m.index + name.length; }
  }
  return best;
}

// The words just before "noun", inside the same clause.
function before(text, noun) {
  const out = [];
  const re = new RegExp(`((?:[\\w'-]+,? ){0,5})(?:${noun})\\b`, 'gi');
  let m;
  while ((m = re.exec(text))) out.push(m[1]);
  return out;
}
const colourBefore = (text, noun) => before(text, noun).map(colour).find(Boolean);

// From the description itself: body, hair, beard, eyes.
function body(raceLine, description) {
  const look = {}, race = clean(raceLine), text = description.toLowerCase(), all = race + ' ' + text;
  const kind = ['gremlin', 'troll', 'dwarf', 'gnome', 'goblin', 'orc', 'elf', 'hobbit', 'human'].find((k) => new RegExp(`\\b${k}\\b`).test(race));
  if (kind) look.race = kind === 'goblin' ? 'gremlin' : kind === 'hobbit' ? 'gnome' : kind;
  if (/\bfrost\b/.test(race)) look.skin = 'frost';

  if (/\b(tiny|diminutive)\b/.test(all)) look.size = 'tiny';
  else if (/\b(large|huge|towering|tall|enormous|giant)\b/.test(race) || /\btowering\b/.test(text)) look.size = 'large';
  else if (/\b(small|short|little)\b/.test(race)) look.size = 'small';
  if (/\b(fat|plump|stout|portly|rotund|stocky|burly|broad)\b/.test(race)) look.build = 'stout';
  else if (/\b(thin|skinny|slim|slender|lanky|gaunt)\b/.test(race)) look.build = 'thin';

  if (/\bbald\b/.test(text)) look.hairStyle = 'bald';
  else if (/\bhair\b/.test(text)) {
    const about = (text.match(/[^.]*\bhair\b[^.]*/g) || []).join(' ');
    look.hairStyle = /\b(long|flowing|cascad\w*|waist|belly|shoulders?|braid\w*|ponytail)\b/.test(about) ? 'long' : 'short';
  }
  const hair = colourBefore(text, 'hair|locks|tresses|mane');
  if (hair) look.hair = hair;
  if (/\bbeard\b/.test(text)) {
    look.beard = /\b(long|flowing|bushy)\b[^.]{0,30}\bbeard\b/.test(text) ? 'long' : 'short';
    const c = colourBefore(text, 'beard');
    if (c) look.beardColour = c;
  }
  const eyes = colourBefore(text, 'eyes?');
  if (eyes) look.eyes = eyes;
  const skin = colourBefore(text, 'skin') || (/\bskin (?:is|looks|has) (?:a )?([a-z -]+)/.exec(text) || [])[1];
  if (skin && colour(skin)) look.skin = colour(skin);
  return look;
}

const PETS = ['squirrel', 'rat', 'mouse', 'cat', 'parrot', 'owl', 'raven', 'bat', 'frog', 'toad', 'snake'];
const WEAPONS = [['staff', /staff|stave|broom/], ['wand', /wand|rod\b/], ['sword', /sword|sabre|scimitar|katana|rapier|claymore|blade/], ['dagger', /dagger|knife|dirk|kris/],
  ['axe', /\baxe\b|hatchet/], ['mace', /mace|club|hammer|flail|maul/], ['spear', /spear|lance|pike|trident|halberd|fork/], ['bow', /\bbow\b|crossbow/], ['hook', /hook|sickle|scythe/], ['shield', /shield|buckler/]];

const items = (s) => s.replace(/\.$/, '').split(/, | and (?=(?:a|an|the|some|two|three|four|five|\d+) )/i)
  .map((x) => x.trim().replace(/^(?:(?:a|an|the|some|one) )?(?:pair of )?/i, '')).filter(Boolean);

function worn(list) {
  const look = { hat: 'none', cloak: 'none', boots: 'none', gloves: 'none', glasses: 'none', earrings: 'none', pet: 'none' };
  const dye = (key, name) => { const c = colour(name); if (c) look[key] = c; };
  for (const name of items(list)) {
    const n = name.toLowerCase();
    const pet = PETS.find((p) => new RegExp(`\\b${p}$`).test(n));
    if (pet) look.pet = pet;
    else if (/\b(hat|helm|helmet|hood|cap|crown|tiara|circlet|turban|wimple)\b/.test(n)) {
      look.hat = /helm/.test(n) ? 'helmet' : /hood/.test(n) ? 'hood' : /crown|tiara|circlet/.test(n) ? 'crown' : /pointy|wizard|witch/.test(n) ? 'pointy' : 'cap';
      dye('hatColour', name);
    } else if (/\b(cloak|cape|mantle)\b/.test(n)) { look.cloak = 'yes'; dye('cloakColour', name); }
    else if (/\b(boots?|shoes?|sandals?|slippers?|clogs?)\b/.test(n)) {
      look.boots = /(thigh|knee).?high/.test(n) ? 'high' : /boot/.test(n) ? 'boots' : 'shoes';
      dye('bootsColour', name);
    } else if (/\b(gloves?|gauntlets?|mittens?)\b/.test(n)) { look.gloves = 'yes'; dye('glovesColour', name); if (/iron|steel/.test(n)) look.glovesColour ||= 'grey'; }
    else if (/\b(bifocals|spectacles|glasses|monocle|goggles)\b/.test(n)) look.glasses = 'yes';
    else if (/\bearrings?\b/.test(n)) { look.earrings = 'yes'; dye('earringsColour', name); }
    else if (/\b(robes?|dress|gown|habit|kimono)\b/.test(n)) { look.outfit = /dress|gown/.test(n) ? 'dress' : 'robe'; dye('outfitColour', name); }
    else if (/\b(armour|mail|breastplate|cuirass|brigandine)\b/.test(n)) { look.outfit = 'armour'; dye('outfitColour', name); }
    else if (/\b(shirt|tunic|jacket|coat|jerkin|doublet|vest|waistcoat|blouse)\b/.test(n)) { look.outfit = 'tunic'; dye('outfitColour', name); }
    else if (/\b(trousers|breeches|pants|leggings|skirt|kilt)\b/.test(n)) dye('legsColour', name);
  }
  return look;
}

function held(list) {
  const look = { left: 'none', right: 'none' };
  for (const part of list.replace(/\.$/, '').split(/ and (?=[^()]*\()|, /)) {
    const m = /^(.*?) \((left|right|both) hands?\)/i.exec(part.trim());
    if (!m) continue;
    const name = m[1].toLowerCase(), kind = (WEAPONS.find(([, re]) => re.test(name)) || ['item'])[0];
    look[m[2].toLowerCase() === 'left' ? 'left' : 'right'] = kind;
  }
  return look;
}

class Appearance {
  constructor(saved) { this.saved = saved; this.reading = null; }

  // Returns true when the picture should change.
  line(raw) {
    const line = raw.replace(/^(?:> )+/, '').trim();
    if (!line) return false;
    if (/^Looking at yourself again\?/.test(line)) { this.reading = { race: '', text: [], left: 30, described: false }; return false; }
    const r = this.reading;
    if (!r) return false;
    if (--r.left <= 0) { this.reading = null; return false; }
    let m;
    if (!r.race) {
      if (/^You see /.test(line)) return false;
      // The first "He is ..." says what you are: "a strapping young human lad".
      if ((m = /^(?:He|She|It|They) (?:is|are) (.+?)(?: you will ever meet)?\.$/.exec(line))) r.race = m[1];
      return false;
    }
    if (!r.described) {
      if (!/^(?:He|She|It|They) (?:is|are) in .*(?:shape|health)\b|^(?:He|She|It|They) (?:is|are) (?:unhurt|near death)/.test(line)) { r.text.push(line); return false; }
      r.described = true;
      // A fresh look replaces the old one; no Holding or Wearing line means empty.
      this.saved.look = { ...body(r.race, r.text.join(' ')), ...worn(''), ...held('') };
      return true;
    }
    if ((m = /^Holding ?: (.+)$/.exec(line))) { Object.assign(this.saved.look, held(m[1])); return true; }
    if ((m = /^Wearing ?: (.+)$/.exec(line))) { Object.assign(this.saved.look, worn(m[1])); this.reading = null; return true; }
    if (/ shield floating around /.test(line)) { this.saved.look.shield = 'yes'; return true; }
    if (/skin looks as hard as/.test(line)) { this.saved.look.stone = 'yes'; return true; }
    if (/^Carrying ?:|purse is /.test(line)) this.reading = null;
    return false;
  }
}

module.exports = { Appearance, body, worn, held, colour, COLOURS };
