'use strict';
// Spots game lines that mean something has left your hands, your orbit or your shield, and
// someone nudging you.
const ART = '(?:(?:a|an|the|your|some|one|a pair of|pair of) )?';
const ITEM = '([\\w\' ,-]+?)';
const rule = (kind, source) => ({ kind, re: new RegExp('^(?:> )?' + source, 'i') });

const RULES = [
  // Seen in a real log.
  rule('drop', `.*\\bmakes you drop ${ART}${ITEM}[.!]$`),
  // Likely wordings for fumbles and disarms; add exact ones under Setup.
  rule('drop', `You (?:fumble\\b.*?\\bdrop|accidentally drop|lose your grip on) ${ART}${ITEM}[.!]$`),
  rule('drop', `.*\\b(?:knocks|wrenches|tears|yanks|pulls) ${ART}${ITEM} (?:out of|from) your (?:(?:left|right) )?(?:hand|grip|grasp)s?[.!]$`),
  rule('drop', `${ART}${ITEM} (?:slips|flies|falls|is knocked|is torn|is wrenched) (?:out of|from) your (?:(?:left|right) )?(?:hand|grip|grasp)s?[.!]$`),
  rule('drop', `You (?:are|have been) disarmed\\b.*$`),
  // Someone wants your attention. A colon or quote before it means it is only being talked about.
  rule('nudge', `(?!You )[^:"]*\\b(?:nudges you|(?:gives|sends) you (?:[\\w']+ ){0,4}?nudge)\\b.*$`),
  // Floating items and shields: wordings taken from Quow's plugins.
  rule('float', `In blocking the attack ${ART}${ITEM} floating around you is knocked out of orbit\\.$`),
  rule('float', `You realise that ${ART}${ITEM} is no longer floating around you\\.$`),
  rule('float', `${ART}${ITEM} floating around you breaks!$`),
  rule('shield', `There is a sudden white flash\\.  Your magical shield has broken\\.$`),
  rule('skin', `Your skin feels itchy; large pieces flake off`),
  rule('skin', `With a brief flash of magic, your (?:metallic|stony|elastic) skin falls away\\.$`),
];

const TITLES = { drop: 'You dropped something', float: 'Floating item lost', shield: 'Shield broken', skin: 'Skin protection lost', nudge: 'Nudge', custom: 'Alert' };

function check(line, phrases = []) {
  for (const { kind, re } of RULES) {
    const m = re.exec(line);
    if (m) return { kind, title: TITLES[kind], text: line.replace(/^> /, ''), item: kind === 'drop' || kind === 'float' ? m[1] || null : null };
  }
  const low = line.toLowerCase();
  if (phrases.some((p) => p && low.includes(p.toLowerCase()))) {
    return { kind: 'custom', title: TITLES.custom, text: line.replace(/^> /, ''), item: null };
  }
  return null;
}

module.exports = { check };
