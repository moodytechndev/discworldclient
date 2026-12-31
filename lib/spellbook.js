'use strict';
// Asking the game what each spell needs: "components for <spell>".

const { ITEMS } = require('./components');

// Full names as "spells" lists them, with the short forms buttons and aliases use.
const NAMES = [
  ["Pragi's Fiery Gaze", /\bpfg\b|Fiery Gaze/i],
  ["Effermhor's Hypersonic Assault", /\beha\b|Hypersonic/i],
  ["Nargl'frob's Empyrean Spear", /\bees\b|Empyrean Spear/i],
  ["Myrandil's Vicious Seizure", /\bmvs\b|Vicious Seizure/i],
  ["Wungle's Great Sucking", /\bwgs\b|Great Sucking/i],
  ['Kamikaze Oryctolagus Flammula', /\bkof\b|Kamikaze/i],
  ["Frygellhan's Fiendish Orbit Disruptor", /\bffod\b|Orbit Disruptor/i],
  ['Transcendent Pneumatic Alleviator', /\btpa1?\b|Pneumatic Alleviator/i],
  ["Chrenedict's Corporeal Covering", /\bccc\b|Corporeal Covering/i],
  ["Grisald's Reanimated Guardian", /\bgrg\b|Reanimated Guardian/i],
  ["Endorphin's Floating Friend", /\bff\b|Floating Friend/i],
  ["Friddlefrod's Hydratic Extrusion", /Hydratic Extrusion/i],
  ["Master Glimer's Amazing Glowing Thing", /\bmgagt\b|Glowing Thing/i],
  ["Fyodor's Nimbus of Porterage", /^ni\b|\bfnp\b|Nimbus of Porterage/i],
  ["Wurphle's Midnight Snack", /\bwms\b|Midnight Snack/i],
  ["Al'Hrahaz's Scintillating Blorpler", /\bahsb\b|Scintillating Blorpler/i],
  ["Jogloran's Portal of Cheaper Travel", /\bjpct\b|Portal of Cheaper Travel/i],
];

const spellFor = (cmd) => NAMES.find(([, re]) => re.test(cmd))?.[0] || null;

// "an eye, a lit candle and some ash" -> one entry for each thing needed.
function things(list) {
  return list.split(/, | and /).map((part) => {
    const known = Object.keys(ITEMS).find((k) => ITEMS[k].test(part));
    return known || part.replace(/^(?:an?|some|one|two|three|four|five|\d+) /i, '').trim();
  }).filter(Boolean);
}

// { spell, needs } for a line answering "components for", or null.
function answer(raw) {
  const line = raw.replace(/^(?:> )+/, '').trim();
  let m = /^You (?:don't|do not) need anything to cast (.+?)\.?$/i.exec(line);
  if (m) return reply(m[1], []);
  m = /^(.+?) (?:requires|will consume) (.+?)\.$/i.exec(line);
  if (!m) return null;
  const list = m[2].replace(/,? but (?:will not|won't) consume (?:it|them)$/i, '')
    .replace(/,? (?:and|but) will consume (?:it|them)$/i, '')
    .replace(/,? (?:and|but) will consume /i, ' and ');
  return reply(m[1], things(list));
}
function reply(name, needs) {
  const spell = NAMES.find(([n]) => n.toLowerCase() === name.toLowerCase())?.[0];
  return spell ? { spell, needs } : null;
}

module.exports = { spellFor, answer };
