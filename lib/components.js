'use strict';
// What each wizard spell needs, and reading what you have from the game's listings.

// Sources: your own log for TPA; the archived Lucky Cat component list and wiki
// search summaries for the rest. Edit here if the game says otherwise.
const ITEMS = {
  eye: /\beyes?\b/i,
  candle: /\bcandles?\b/i,
  'mandrake roots': /mandrake roots?/i,
  'lightable torch': /\btorch(es)?\b/i,
  'human hand': /\bhuman (left |right )?hands?\b/i,
  'human heart': /\bhuman hearts?\b/i,
  carrot: /\bcarrots?\b/i,
  'iron chain': /\bchain\b(?![- ]?(mail|shirt|link))/i,
  ash: /\bash\b/i,
  shield: /\bshield\b/i,
  'ball of sap': /congealed sap|balls? of sap/i,
  'varnish fish': /varnish(ed)? fish|fish carved from varnish/i,
  'white powder': /\bchalk\b|white (mineral )?powder/i,
  octogram: /\boctogram\b/i,
  'blue funnel': /\bblue\b[\w ]*\bfunnel/i,
  'purple powder': /purple (mineral )?powder/i,
  towel: /\btowels?\b/i,
};

const SPELLS = [
  [/\b(pfg|Fiery Gaze)\b/i, ['eye']],
  [/\b(eha|Hypersonic)\b/i, ['candle', 'mandrake roots']],
  [/\b(ees|Empyrean Spear)\b/i, ['lightable torch']],
  [/\b(mvs|Vicious Seizure)\b/i, ['human hand']],
  [/\b(wgs|Great Sucking)\b/i, ['human heart']],
  [/\b(kof|Kamikaze)\b/i, ['carrot', 'lightable torch']],
  [/\b(ffod|Orbit Disruptor)\b/i, ['iron chain']],
  [/\b(tpa1?|Pneumatic Alleviator)\b/i, ['ash', 'shield']],
  [/\b(ccc|Corporeal Covering|Calcareous Covering)\b/i, ['ball of sap', 'varnish fish', 'white powder']],
  [/\b(mgagt|Glowing Thing)\b/i, ['octogram', 'blue funnel', 'purple powder']],
  // "ni" is the alias that wets a towel and casts Nimbus on it.
  [/^ni\b|\bfnp\b|Nimbus of Porterage/i, ['candle', 'towel']],
];

// Returns null when we have nothing to judge by.
function needs(command) {
  return SPELLS.find(([re]) => re.test(command))?.[1] || null;
}

// The list part of an inventory or container line, or null.
function listing(line) {
  const m = /^(?:> )?(?:Holding|Wearing|\(under\)|Carrying) ?: (.+)$/.exec(line)
    || /^(?:> )?(?:It|The .+? pocket) (?:is [\w ]*?with|contains):? (.+)$/.exec(line)
    || /^(?:> )?You are (?:holding|wearing|carrying):? (.+)$/i.exec(line);
  return m ? m[1].replace(/\.$/, '') : null;
}

// Things the game names that are not in the list above are matched by their words.
const pattern = (n) => ITEMS[n] || new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:e?s)?\\b', 'i');
// "a carrot or a parsnip" is satisfied by either.
const missing = (needed, contents) => needed.filter((n) => !n.split(/ or (?:an? )?/).some((one) => contents.some((text) => pattern(one).test(text))));

module.exports = { needs, listing, missing, ITEMS };
