'use strict';
// MXP, the markup the game uses to say which words can be clicked, as MUSHclient reads it.
// Out comes ordinary text with the usual colour codes, and each clickable run between two marks:
// ESC ] L {"c":[commands],"h":[hints],"p":1} BEL ... ESC ] l BEL. "&text;" in a command stands
// for the words between them. The stripping of colour codes takes the marks out too.

// A clickable thing is only believed on a line the server has marked secure, so that nothing another
// player types can make one.
const STANDARD = new Set(('b bold strong i em italic u underline s strikeout h high c color font send a expire version support nobr p br sbr hr '
  + 'small tt h1 h2 h3 h4 h5 h6 sound music gauge stat var relocate user password image dest frame').split(' '));
const EMPTY = new Set('br sbr hr support version stat expire relocate image sound music nobr user password'.split(' '));
const COLOURS = { black: 0, red: 1, green: 2, yellow: 3, blue: 4, magenta: 5, cyan: 6, white: 7, orange: 3 };
const NAMED = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: ' ' };
const ESC = '\x1b', LONGEST = 6000;
// The game counts markup as part of a line's width, so a short sentence with links in it gets split.
// A line this long with its markup in, that stops mid-sentence, was split by the game.
const SPLIT = 600;
const unfinished = (seen) => !/[.!?:\]"')*>]\s*$/.test(seen.replace(/\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07]*\x07|\r/g, ''));

// Where the tag starting at i ends: the index after ">", 0 if it is not a tag, -1 if more is needed.
// wrapped says the server may have broken a tag over two lines, and put colour or mode codes between.
function tagEnd(s, i, wrapped) {
  if (s.length < i + 2) return -1;
  if (!/[A-Za-z!/]/.test(s[i + 1])) return 0;
  if (s.startsWith('<!--', i)) {
    const end = s.indexOf('-->', i + 4);
    return end < 0 ? (s.length - i > LONGEST ? 0 : -1) : end + 3;
  }
  let quote = '';
  for (let j = i + 1; j < s.length; j++) {
    const ch = s[j];
    if (((ch === '\n' || ch === ESC) && !wrapped) || j - i > LONGEST) return 0;
    if (quote) { if (ch === quote) quote = ''; } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '>') return j + 1;
    else if (ch === '<') return 0;
  }
  return -1;
}

// "send href=\"look &ob;\" prompt" into its name, named attributes and bare words.
function parse(inside) {
  const name = /^\s*(\/?)([!\w-]*)/.exec(inside);
  const tag = { closing: !!name[1], name: name[2].toLowerCase(), attrs: {}, words: [] };
  const rest = inside.slice(name[0].length);
  for (const m of rest.matchAll(/([A-Za-z_][\w-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+))|"([^"]*)"|'([^']*)'|([^\s"']+)/g)) {
    if (m[1]) tag.attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4];
    else tag.words.push(m[5] ?? m[6] ?? m[7]);
  }
  return tag;
}

class Mxp {
  // reply(line) answers the server's questions about what we understand.
  constructor(reply = () => {}) { this.reply = reply; this.reset(); }

  reset() {
    this.pending = '';
    this.newLine();
    this.joined = false;
    this.mode = this.base = 0;
    this.temp = false;
    this.open = [];
    this.elements = new Map();
    this.entities = new Map();
  }

  // What has arrived of the line so far: its length with markup, what it shows, whether it has tags.
  newLine() { this.raw = 0; this.seen = ''; this.tagged = false; }

  get secure() { return this.temp || this.mode === 1 || this.mode === 6; }
  get locked() { return !this.temp && (this.mode === 2 || this.mode === 7); }

  setMode(n) {
    if (n === 3) { this.mode = this.base = 0; this.temp = false; return this.closeAll(); }
    if (n === 4) this.temp = true;
    else if (n <= 2) this.mode = n;
    else if (n <= 7) this.mode = this.base = n === 5 ? 0 : n;
    return '';
  }

  closeAll() { return this.open.splice(0).reverse().map((f) => f.end).join(''); }

  feed(chunk) {
    const s = this.pending + chunk;
    this.pending = '';
    let out = '', i = 0;
    const show = (text) => { out += text; this.seen += text; };
    while (i < s.length) {
      const ch = s[i];
      // The rest of a split line starts straight on from where it broke off.
      if (this.joined && ch === ' ') { this.raw++; i++; continue; }
      if (ch !== ESC) this.joined = false;
      if (ch === '\r') {
        if (i + 1 >= s.length) break;
        if (s[i + 1] === '\n' && this.tagged && this.raw >= SPLIT && unfinished(this.seen)) {
          if (!/ $/.test(this.seen)) show(' ');
          this.newLine();
          this.joined = true;
          i += 2;
          continue;
        }
      }
      if (ch === ESC) {
        const m = /^\x1b\[(\d*)z/.exec(s.slice(i, i + 8));
        if (m) { show(this.setMode(+(m[1] || 0))); this.raw += m[0].length; i += m[0].length; continue; }
        if (/^\x1b(\[\d*)?$/.test(s.slice(i))) break;
      } else if (ch === '\n') {
        // A line's mode ends with it, and so does anything left open.
        if (this.base !== 6) out += this.closeAll();
        this.mode = this.base;
        this.temp = false;
        this.newLine();
        out += ch;
        i++;
        continue;
      } else if (ch === '<' && !this.locked) {
        // A long list of things is wrapped whatever the width, so its links are mended in any mode;
        // outside a secure line the mended tag is still not believed.
        const end = tagEnd(s, i, this.secure || /^<(?:\/?send\b|!e[nl]\b)/i.test(s.slice(i, i + 8)));
        if (end < 0) break;
        if (end) {
          const done = this.tag(this.unwrap(s.slice(i + 1, end - 1)));
          if (done !== null) {
            const tag = s.slice(i, end), broke = tag.lastIndexOf('\n');
            this.raw = broke < 0 ? this.raw + tag.length : tag.length - broke - 1;
            this.tagged = true;
            show(done);
            i = end;
            continue;
          }
        }
      } else if (ch === '&' && !this.locked) {
        const m = /^&(#\d+|[A-Za-z][\w.]*);/.exec(s.slice(i, i + 40));
        const meant = m && this.entity(m[1]);
        if (meant !== null && meant !== undefined) { show(meant); this.raw += m[0].length; i += m[0].length; continue; }
        if (!m && s.length - i < 40 && /^&#?[\w.]*$/.test(s.slice(i))) break;
      }
      show(ch);
      this.raw++;
      i++;
    }
    this.pending = s.slice(i);
    return out;
  }

  // Puts back together a tag the server broke: a split name is closed up, any other break was a space.
  unwrap(inside) {
    inside = inside.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
    if (!inside.includes('\n')) return inside;
    const named = inside.replace(/^(\/?[A-Za-z]*)\r?\n */, (all, head) => {
      const rest = /^[A-Za-z]*/.exec(inside.slice(all.length))[0];
      const whole = (head + rest).replace('/', '').toLowerCase();
      return rest && (STANDARD.has(whole) || this.elements.has(whole)) ? head : head + ' ';
    });
    return named.replace(/\r?\n */g, ' ');
  }

  entity(name) {
    if (name[0] === '#') { const n = +name.slice(1); return n >= 32 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
    return NAMED[name.toLowerCase()] ?? this.entities.get(name) ?? null;
  }

  // What a tag turns into, or null if it is not one we know and so is just text.
  tag(inside) {
    if (inside.startsWith('!--')) return '';
    const tag = parse(inside);
    if (tag.name[0] === '!') {
      if (!/^!(el|element|en|entity|at|attlist|tag)$/.test(tag.name)) return null;
      if (this.secure) this.define(tag);
      this.temp = false;
      return '';
    }
    const own = this.elements.get(tag.name);
    if (!own && !STANDARD.has(tag.name)) return null;
    const secure = this.secure;
    this.temp = false;
    if (tag.closing) {
      const at = this.open.map((f) => f.name).lastIndexOf(tag.name);
      return at < 0 ? '' : this.open.splice(at).reverse().map((f) => f.end).join('');
    }
    if (tag.name === 'support') { if (secure) this.reply('\x1b[1z<SUPPORTS +send +a +b +c +color +font +var>'); return ''; }
    if (tag.name === 'version') { if (secure) this.reply(`\x1b[1z<VERSION MXP=1.0 CLIENT=DiscworldClient VERSION=${require('../package.json').version}>`); return ''; }
    if (tag.name === 'br') return '\n';
    let start = '', end = '';
    const apply = (t) => { const [a, b] = this.effect(t, secure); start += a; end = b + end; };
    if (!own) apply(tag);
    else if (secure || own.open) {
      const given = { ...tag.attrs };
      own.atts.forEach((att, n) => { if (given[att] === undefined && tag.words[n] !== undefined) given[att] = tag.words[n]; });
      const fill = (v) => v.replace(/&([A-Za-z][\w.]*);/g, (all, key) => (key === 'text' ? all : given[key.toLowerCase()] ?? all));
      for (const part of own.parts) {
        apply({ ...part, attrs: Object.fromEntries(Object.entries(part.attrs).map(([k, v]) => [k, fill(v)])), words: part.words.map(fill) });
      }
    }
    if (!EMPTY.has(tag.name) && !own?.empty) this.open.push({ name: tag.name, end });
    return start;
  }

  effect({ name, attrs, words }, secure) {
    if (name === 'send' && secure) {
      const flags = words.filter((w) => /^prompt$/i.test(w)).length || 'prompt' in attrs;
      const bare = words.filter((w) => !/^prompt$/i.test(w));
      const link = { c: String(attrs.href ?? bare[0] ?? '&text;').split('|') };
      const hint = attrs.hint ?? bare[1];
      if (hint) link.h = hint.split('|');
      if (flags) link.p = 1;
      return [`\x1b]L${JSON.stringify(link)}\x07`, '\x1b]l\x07'];
    }
    if (name === 'b' || name === 'bold' || name === 'strong') return ['\x1b[1m', '\x1b[22m'];
    if (name === 'c' || name === 'color' || name === 'font') {
      const fore = COLOURS[String(attrs.fore ?? attrs.color ?? (name === 'font' ? '' : words[0] ?? '')).toLowerCase()];
      const back = COLOURS[String(attrs.back ?? '').toLowerCase()];
      return [(fore === undefined ? '' : `\x1b[${30 + fore}m`) + (back === undefined ? '' : `\x1b[${40 + back}m`),
        (fore === undefined ? '' : '\x1b[39m') + (back === undefined ? '' : '\x1b[49m')];
    }
    return ['', ''];
  }

  define({ name, attrs, words }) {
    if (/^!(en|entity)$/.test(name)) {
      if (words.length >= 2) this.entities.set(words[0], words[1]);
      return;
    }
    if (!/^!(el|element)$/.test(name) || !words.length) return;
    const body = words[1] || '', parts = [];
    for (let i = body.indexOf('<'); i >= 0; i = body.indexOf('<', i + 1)) {
      const end = tagEnd(body, i);
      if (end > 0) { parts.push(parse(body.slice(i + 1, end - 1))); i = end - 1; }
    }
    this.elements.set(words[0].toLowerCase(), {
      parts,
      atts: String(attrs.att || '').toLowerCase().split(/\s+/).filter(Boolean).map((a) => a.split('=')[0]),
      open: words.some((w) => /^open$/i.test(w)),
      empty: words.some((w) => /^empty$/i.test(w)),
    });
  }
}

module.exports = { Mxp };
