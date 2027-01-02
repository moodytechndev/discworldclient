'use strict';
// Picks chat and blorp-ring information out of the game text.

const strip = (s) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07]*\x07|[\r\x07]/g, '');

const CHAT = [
  // Talker channels: "(One) Tilly wisps: ...", "(Guild) Tilly: ...".
  ['talker', /^(?:> )?\([A-Z][\w' -]{0,20}\) [A-Z]/],
  ['tell', /^(?:> )?(?!You )[A-Z][\w' ,-]{0,80}? (?:tells|exclaims to|asks) (?:[^:]*?\b)?you(?: [^:]*)?: /],
  ['tell', /^(?:> )?You (?:\w+ )?(?:tell|exclaim to|ask) [^:]+: /],
  ['tell', /^(?:> )?(?:You (?:cre|special|newbie)-tell:|[A-Z]\w+ (?:cre|special|newbie)-tells )/],
  ['group', /^(?:> )?\[(?!say\]|tell\]|soul\]|\/| \])[^\]]+\] /],
  // Being asked into a group, and hearing that your own invitation went out.
  ['group', /^(?:> )?(?:You have been invited by .+ to join .*\bgroup\b|[A-Z][\w' -]{0,80}? has been invited by you\b|[A-Z][\w' -]{0,80}? invites you to join .*\bgroup\b)/],
  ['say', /^(?:> )?(?!You )[A-Z][\w' ,-]{0,80}? (?:whispers|shouts)[^:]{0,60}: /],
  ['say', /^(?:> )?(?!You )[A-Z][\w' ,-]{0,80}? (?:says|exclaims|asks)(?: [^:]{0,60})?: /],
  ['say', /^(?:> )?You (?:say|exclaim|ask|shout|whisper)\b[^:]{0,60}: /],
];

function chatKind(line) {
  for (const [kind, re] of CHAT) if (re.test(line)) return kind;
  return null;
}

const RING = /^(?:> )?The (.+) \((\d+)\) '(.+) blorp' is in (.+) condition\.$/;

function ringLine(line) {
  const m = RING.exec(line);
  return m ? { type: m[1], slot: +m[2], name: m[3], cond: m[4] } : null;
}

// A scan lists container after container; the slot number restarting marks the next one.
class RingScan {
  constructor() { this.rings = []; this.box = 1; this.last = 0; }
  add(r) {
    if (this.last && r.slot <= this.last) this.box++;
    this.last = r.slot;
    this.rings.push({ ...r, box: this.box });
  }
}

module.exports = { strip, chatKind, ringLine, RingScan };
