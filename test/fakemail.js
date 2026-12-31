'use strict';
// A stand-in for the post office mailer, answering with the game's own prompts.
const BANNER = '                      Discworld mailer system version 2.0\n';
const MENU = '\nCommand (h for main menu): ';

function fakeMailer(out, inbox, { rows = 50, received = [] } = {}) {
  const sent = [], log = [];
  const folders = { inbox, received };
  let at = null, draft, marked = new Set(), pages = [], current = 'inbox', letters = inbox, after = null;
  const enter = (name) => { current = name; letters = folders[name]; marked = new Set(); at = 'menu'; };
  const drop = () => { for (const n of [...marked].sort((a, b) => b - a)) letters.splice(n - 1, 1); };
  const list = (all) => {
    const first = all ? 0 : Math.max(0, letters.length - rows);
    return BANNER + `\n   Folder ${current} with ${letters.length || 'no'} message${letters.length === 1 ? '' : 's'}.\n\n` + letters.slice(first).map((m, i) => {
      const n = first + i + 1;
      return `${((marked.has(n) ? ' D ' : (m.unread ? ' N ' : '   ')) + n).padEnd(6)} ${('From: ' + m.from).padEnd(40)} ${('Subject: ' + m.subject).padEnd(60)}\n`;
    }).join('') + '\n    You can use any of the following commands by entering the first character;\nTo read next unread message, press <return>.\nCommand: ';
  };
  const page = () => {
    const text = pages.shift();
    if (pages.length) return out(`${text}--- MORE From 1 to 20 of 40 (50%) - return to continue, h for help. `);
    at = 'menu';
    out(text + MENU);
  };
  const next = () => out(`${String(draft.lines.length + 1).padEnd(2)}] `);
  const done = () => { sent.push({ to: draft.to, subject: draft.subject, body: draft.lines.join('\n') }); out(`Sending to: ${draft.to}.\nMessage sending finished.\n\n`); leave(); };
  const leave = () => { if (draft.fromRoom) { at = null; out('Quitting mailer... OK.\n> '); } else { at = 'menu'; out(MENU); } };
  const recipients = (names, fromRoom) => {
    const good = names.split(/[ ,]+/).filter((n) => !/^nobody$/i.test(n));
    for (const n of names.split(/[ ,]+/)) if (/^nobody$/i.test(n)) out(`${n} is not a valid recipient.\n`);
    draft = { to: good.join(','), subject: '', lines: [], fromRoom };
    if (!good.length) return leave();
    at = 'subject';
    out('Subject: ');
  };
  const input = (line) => {
    log.push(line);
    if (at === null) {
      if (line === 'mail') { enter('inbox'); return out(list()); }
      if (line.startsWith('mail ')) return recipients(line.slice(5), true);
      return out('What?\n> ');
    }
    if (at === 'menu') {
      let m;
      if (line === 'h') return out(list());
      if (line === 'h all') return out(list(true));
      if ((m = /^(\d+)$/.exec(line))) {
        const l = letters[m[1] - 1];
        l.unread = false;
        draft = +m[1];
        const body = l.body.split('\n');
        pages = [`\n\nMessage ${m[1]}\nFrom ${l.from} Wed Dec 30 21:58:31 2026\nDate: Wed Dec 30 2026\nFrom: ${l.from}\nSubject: ${l.subject}\nTo: dejones\n\n`];
        for (let i = 0; i < body.length; i += 20) pages.push(body.slice(i, i + 20).join('\n') + '\n');
        pages[1] = pages[0] + pages[1];
        pages.shift();
        at = 'page';
        return page();
      }
      if ((m = /^([du]) (\d+)$/.exec(line))) {
        marked[m[1] === 'd' ? 'add' : 'delete'](+m[2]);
        return out(`Marked message ${m[2]} as ${m[1] === 'd' ? '' : 'un'}deleted.\n` + MENU);
      }
      if ((m = /^m (.+)$/.exec(line))) return recipients(m[1], false);
      if (line === 'i') return out(`\nHere's the index of your folders:\n\n${Object.keys(folders).join('     ')}\n\n${MENU.slice(1)}`);
      if ((m = /^c (.+)$/.exec(line))) {
        const name = m[1] === '=' ? 'inbox' : m[1];
        if (!folders[name]) return out(`No folder named ${name}.\n` + MENU);
        if (marked.size) { at = 'delete'; after = name; return out('Delete message(s)? ([y]/n) '); }
        enter(name);
        return out(list());
      }
      if (line === 'q') {
        if (current === 'inbox') { at = 'move'; return out('\nMove read message(s) to "received" folder? (y/[n]): '); }
        if (marked.size) { at = 'delete'; return out('Delete message(s)? ([y]/n) '); }
        at = null;
        return out('Quitting mailer... OK.\n> ');
      }
      return out('\nUnknown command.  Use "?" for help.\n' + MENU);
    }
    if (at === 'page') return page();
    if (at === 'move') {
      if (marked.size) { at = 'delete'; return out('Delete message(s)? ([y]/n) '); }
      at = null;
      return out('Quitting mailer... OK.\n> ');
    }
    if (at === 'delete') {
      if (line !== 'n') drop();
      if (after) {
        enter(after);
        after = null;
        return out('Deleting message(s).\n' + list());
      }
      at = null;
      return out('Deleting message(s).\nQuitting mailer... OK.\n> ');
    }
    if (at === 'subject') {
      if (!line) { out('No subject given: aborting.\n'); return leave(); }
      draft.subject = line;
      at = 'cc';
      return out('Cc: ');
    }
    if (at === 'cc') { at = 'editor'; out('Enter your text.  Use ** on a line by itself to exit.\n'); return next(); }
    if (at === 'editor') {
      if (line === '**') { at = 'choose'; return out(`${draft.lines.length} lines - Choose from IDLMCESQ or H for help.`); }
      draft.lines.push(line);
      return next();
    }
    if (at === 'choose') { at = 'ccafter'; return out('Quitting and saving.\nCc: '); }
    if (at === 'ccafter') return done();
  };
  return { input, sent, log, get inside() { return at !== null; } };
}

module.exports = { fakeMailer };
