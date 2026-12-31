'use strict';
// Follows who is in your group from the game's group messages (wordings as used by Quow).

class Group {
  constructor() { this.name = null; this.members = new Set(); }

  clear() { this.name = null; this.members.clear(); }

  // Returns true when the member list changed.
  line(raw) {
    const line = raw.replace(/^(?:> )+/, '');
    const m = /^\[([^\]]+)\] (.+)$/.exec(line);
    if (!m) return false;
    const [, channel, rest] = m;
    let x;
    if (/^You have joined the group\.$/.test(rest)) { this.clear(); this.name = channel; return true; }
    if (/^You have left the group\.$/.test(rest)) {
      if (this.name && channel !== this.name) return false;
      this.clear();
      return true;
    }
    if ((x = /^([A-Z][a-z]+) has joined the group\.$/.exec(rest))) {
      this.name = channel;
      return this.add(x[1]);
    }
    // Leaving counts even if the group's name was never heard, as after a restart of the client.
    if (this.name && channel !== this.name) return false;
    if ((x = /^([A-Z][a-z]+) has left the group\.$/.exec(rest))) return this.members.delete(x[1]);
    // The line goes on onto a second one: "...you are now all alone.  Better start recruiting."
    if (/\byou are now all alone\b|^The group has been disbanded\b/.test(rest)) {
      const had = this.members.size > 0;
      this.clear();
      return had;
    }
    if (channel !== this.name) return false;
    if (/^The group has been renamed to/.test(rest)) {
      const renamed = /renamed to (.+?)(?: by .+)?\.$/.exec(rest);
      if (renamed) this.name = renamed[1];
      return false;
    }
    // Anyone talking on the group channel is in the group.
    if ((x = /^([A-Z][a-z]+): /.exec(rest)) && x[1] !== 'You') return this.add(x[1]);
    return false;
  }

  add(name) {
    if (this.members.has(name)) return false;
    this.members.add(name);
    return true;
  }

  view() { return { name: this.name, members: [...this.members] }; }
}

module.exports = { Group };
