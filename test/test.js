'use strict';
// End-to-end test against the pretend server:  node test/test.js
const assert = require('assert');
// A very wide game window prints the skills in many columns: read in order, and shown in two.
{
  const { Skills, Tidy, isRow } = require('../lib/skills');
  const wide = ['=======SKILLS=======Level/Bonus' + '='.repeat(300),
    'arts..............   39  177    | music.............   10   60    faith...............    2   10',
    '| design..........   93  224    covert............    -    -'];
  let got = null;
  const skills = new Skills((rows) => { got = rows; });
  wide.forEach((line) => { assert.ok(isRow(line)); skills.line(line); });
  skills.finish();
  assert.deepStrictEqual(got.map((r) => r.path), ['arts', 'arts.design', 'arts.music', 'covert', 'faith']);
  const tidy = new Tidy();
  assert.strictEqual(tidy.feed('hello\r\n> '), 'hello\r\n> ');
  const shown = tidy.feed(wide.join('\r\n') + '\r\n> ') + tidy.end();
  assert.ok(shown.endsWith('> '));
  assert.ok(shown.split('\r\n').every((line) => line.length <= 70));
  assert.ok(/arts\.+   39  177    covert\.+/.test(shown));
  // The same, however the pieces fall.
  const stream = '> ' + wide.join('\r\n') + '\r\n> ';
  for (const size of [1, 7, 40, 100]) {
    const pieces = new Tidy();
    let out = '';
    for (let i = 0; i < stream.length; i += size) out += pieces.feed(stream.slice(i, i + size));
    assert.strictEqual((out + pieces.end()).replace(/^> /, ''), shown, 'pieces of ' + size);
  }
}
// MXP: the game's marks for clickable words, believed only on a secure line.
{
  const { Mxp } = require('../lib/mxp');
  const text = require('../lib/text');
  const said = [];
  const mxp = new Mxp((line) => said.push(line));
  const define = `\x1b[1z<!-- x --><!EL Exit '<SEND EXPIRE="Exits">'><!EL floorobjectpopup '<send href="look &ob;|get &ob;" PROMPT hint="Right click for menu|look &ob;|get &ob;">'><!EN two "one|two"><SUPPORT>\r\n`;
  assert.strictEqual(mxp.feed(define), '\r\n');
  assert.strictEqual(said.length, 1);
  // Cut in the middle of a tag, as the network may.
  const first = mxp.feed('\x1b[1zExits: <Ex');
  const exits = first + mxp.feed('it>north</Exit>.\r\n');
  assert.strictEqual(text.strip(exits).trim(), 'Exits: north.');
  assert.ok(exits.includes('\x1b]L{"c":["&text;"]}\x07north\x1b]l\x07'));
  const thing = mxp.feed('\x1b[4z<floorobjectpopup ob="coin">a coin</floorobjectpopup> lies here.\r\n');
  assert.ok(thing.includes('"c":["look coin","get coin"]') && thing.includes('"p":1'));
  assert.strictEqual(text.strip(thing).trim(), 'a coin lies here.');
  // What a player says makes nothing clickable, and ordinary angle brackets stay.
  const said2 = mxp.feed('Bob says: <send href="drop all">hi</send> <more options> &lt;b&gt; a < b\r\n');
  assert.ok(!said2.includes('\x1b]L'));
  assert.strictEqual(text.strip(said2).trim(), 'Bob says: hi <more options> <b> a < b');
  // A line the server wrapped in the middle of a tag.
  const wrapped = mxp.feed('\x1b[6z[RED] &lt;<se\r\n     nd href="options colour\r\n     tell=none">none</send>&gt;\r\n');
  assert.strictEqual(text.strip(wrapped).trim(), '[RED] <none>');
  assert.ok(wrapped.includes('"c":["options colour tell=none"]'));
  // Broken with codes in the gap, as in a long inventory.
  // A short sentence the game split because its markup counts as width.
  const long = 'look pack|' + 'drop grey denim pack|'.repeat(40);
  const give = `\x1b[6zYou give <send href="${long}">a grey denim pack</send> to the <send href="look cloud">white and gold sparkling\r\ncloud</send>.\r\n> `;
  for (const size of [100000, 7, 1]) {
    const pieces = new Mxp();
    let got = '';
    for (let i = 0; i < give.length; i += size) got += pieces.feed(give.slice(i, i + size));
    assert.strictEqual(text.strip(got), 'You give a grey denim pack to the white and gold sparkling cloud.\n> ', 'pieces of ' + size);
  }
  const companion = new (require('../lib/companion').Companion)({ word: 'cloud', name: '', carrying: [] });
  companion.line('You give a grey denim pack to the white and gold sparkling cloud.');
  assert.deepStrictEqual(companion.info.carrying, ['grey denim pack']);
  const list = mxp.feed('\x1b[4z<send href="look hunter\'s pack|drop\r\n\x1b[0m\x1b[4z   hunter\'s pack" hint="Menu|look|drop">hunter\'s pack</send>.\r\n');
  assert.strictEqual(text.strip(list).trim(), "hunter's pack.");
  assert.ok(list.includes('"c":["look hunter\'s pack","drop hunter\'s pack"]'));
}
// The skills list: two columns, read down one and then the other, with a pause between pages.
{
  const { Skills, update } = require('../lib/skills');
  let got = null;
  const skills = new Skills((rows) => { got = rows; });
  for (const line of [
    '=======SKILLS=======Level/Bonus================================================',
    'arts..............   39  177         | | theatre.........    0    0',
    'covert............    -    -         | music.............   10   60',
    'Skills From 1 to 3 of 4 (75%) - return to continue, h for help.',
    'A ragged pigeon flies in.',
    '> | design..........   93  224         faith...............    2   10',
    '> ',
  ]) skills.line(line);
  assert.deepStrictEqual(got.map((r) => r.path), ['arts', 'covert', 'covert.design', 'covert.design.theatre', 'covert.music', 'faith']);
  assert.strictEqual(got[1].level, null);
  const first = update(undefined, got, 1);
  const again = update(first, got.map((r) => (r.path === 'faith' ? { ...r, level: 4 } : r)), 2);
  assert.strictEqual(again.rows.find((r) => r.path === 'faith').gain, 2);
  assert.strictEqual(again.since, 1);
  // Looking again with nothing new keeps the marks.
  assert.strictEqual(update(again, again.rows, 3).rows.find((r) => r.path === 'faith').gain, 2);
}
// A shop's counter and a bank's are told apart from any other.
{
  const scenery = require('../public/scenery.js');
  const props = (text) => scenery.pick({ name: 'The Lounge' }, text).props.filter((p) => /counter/.test(p));
  assert.deepStrictEqual(props('Opposite is a small bank counter. There is a medium shop counter.'), ['shopcounter', 'bankcounter']);
  assert.deepStrictEqual(props('A counter is attached to the stall.'), ['counter']);
}
// A kicked door that gives way leaves the room.
{
  const { Scene } = require('../lib/room');
  const scene = new Scene();
  scene.line('A burning wire mesh door solidifies with a satisfying thump.');
  scene.line('The burning wire mesh door wobbles alarmingly.');
  assert.strictEqual(scene.portals().length, 1);
  scene.line('The burning wire mesh door falls!');
  assert.strictEqual(scene.portals().length, 0);
}
// Somebody leaving a group whose name was never heard.
{
  const { Group } = require('../lib/group');
  const g = new Group();
  g.add('Brannoc'); g.add('Bob');
  assert.strictEqual(g.line('[The Lounge] Brannoc has left the group.'), true);
  assert.deepStrictEqual(g.view().members, ['Bob']);
  assert.strictEqual(g.line('[The Lounge] The current leader has left the group, you are now all alone. '), true);
  assert.deepStrictEqual(g.view().members, []);
  g.line('[One] Rook: hello');
  assert.deepStrictEqual(g.view().members, []);
}
// Room sentences that were once read as people.
{
  const { parseContents } = require('../lib/room');
  const names = (line) => (parseContents(line) || []).map((e) => `${e.kind}:${e.name}`);
  assert.deepStrictEqual(names('Further up it is a quiet, residential street, but here, at the junction with Rising Sun, it is noisy and filled with traffic.'), []);
  assert.deepStrictEqual(names('Dockers Lane sidles its way east and west here, the stone paving stained with what one can only hope is mud.'), []);
  assert.deepStrictEqual(names('A dirty sandy dog is sitting up and begging, a white and gold sparkling cloud is floating here and a young brown spaniel is standing here.'),
    ['animal:dirty sandy dog', 'cloud:white and gold sparkling cloud', 'animal:young brown spaniel']);
  assert.deepStrictEqual(names('A red and gold hat is perched on a high wrought-iron bracket above the door here.'), ['scenery:red and gold hat']);
  assert.deepStrictEqual(names('A numberplate is hanging on the south wall here.'), ['scenery:numberplate']);
}
// Bank balances, each bank kept under its own name.
{
  const { Money } = require('../lib/money');
  const money = new Money({});
  const empire = { id: 'a', name: 'First Imperial Bank' }, lancre = { id: 'b', name: 'Lancre bank' };
  money.line('You have 762Rh 118s in your account.', 1, empire);
  money.line('> This gives a total of LH 9|1|1|9|1 in your account.', 2, lancre);
  money.line('You have 762Rh 118s in your account.', 3, empire);
  assert.deepStrictEqual(money.view().banks.map((b) => [b.name, b.balance]), [['First Imperial Bank', '762Rh 118s'], ['Lancre bank', 'LH 9|1|1|9|1']]);
  assert.strictEqual(money.view().ledger.length, 2);
  money.line('You have a total of A$5.', 4, empire);
  assert.strictEqual(money.view().total, 'A$5');
}
// A lesson from a player shows at once, without waiting for the next check.
{
  const { learnt } = require('../lib/skills');
  const saved = { at: 1, rows: [{ path: 'fighting.melee.dagger', level: 430, bonus: 328 }, { path: 'fighting.melee.sword', level: 10, bonus: 20 }] };
  const after = learnt(saved, 'You finish learning 6 levels of fighting.melee.dagger from Mythical Brannoc.');
  assert.deepStrictEqual(after.rows[0], { path: 'fighting.melee.dagger', level: 436, bonus: null, gain: 6, stale: true });
  assert.strictEqual(after.rows[1], saved.rows[1]);
  assert.strictEqual(learnt(saved, 'Mythical Brannoc starts to teach you 6 levels of fighting.melee.dagger for 100 xp.'), null);
}

// Your party's shields, from the game's own words.
{
  const { PartyShields, Shields } = require('../lib/meters');
  const party = new PartyShields(), members = ['Brannoc'];
  const see = (l) => party.line(l, members, 'Dejones');
  see('There is a sudden white flash around Prehistoric Brannoc Pellew.');
  assert.strictEqual(party.view(members)[0].impact.up, false);
  see('With a noise that sounds like "Plink!", the air around Prehistoric Brannoc Pellew flashes red for a moment.');
  assert.strictEqual(party.view(members)[0].impact.up, true);
  see('A dull red glow appears around Prehistoric Brannoc Pellew.');
  assert.strictEqual(party.view(members)[0].impact.note, 'dull red');
  see('The dull red glow around Prehistoric Brannoc Pellew disappears.');
  assert.deepStrictEqual(party.view(members)[0].impact, { up: true });
  assert.deepStrictEqual(see('There is a sudden white flash around the skeleton warrior.'), { changed: false });
  // Your raised skeleton gets a row of its own, and says when its shield goes.
  const bones = new PartyShields(), hear = (l) => bones.line(l, [], 'Dejones'), row = () => bones.view([])[0];
  hear('The skeleton warrior moves to defend you.');
  assert.deepStrictEqual([row().name, row().impact.up], ['Skeleton warrior', false]);
  hear('With a noise that sounds like "Plink!", the air around the skeleton warrior flashes red for a moment.');
  hear('The dull red glow around the skeleton warrior becomes bright red.');
  assert.deepStrictEqual(row().impact, { up: true, note: 'bright red' });
  assert.strictEqual(hear('There is a sudden white flash around the skeleton warrior.').broke, 'Skeleton warrior');
  assert.strictEqual(row().impact.up, false);
  hear('You lose your mental control over the skeleton.');
  assert.deepStrictEqual([bones.view([]), hear('There is a sudden white flash around the skeleton warrior.').broke], [[], undefined]);
  hear('The stevedore swings at you with his crowbar but the skeleton warrior deftly blocks the blow with its shield.');
  assert.strictEqual(row().impact.up, null);
  bones.dismiss('Skeleton warrior');
  assert.deepStrictEqual(bones.view([]), []);
  assert.strictEqual(see('Arcane protection for Ilsa:-').found, 'Ilsa');
  see(' * Her skin has been hardened to a rock-like form, although it seems weaker');
  see('   around the head.');
  see(' * A large metal shield is floating around her:');
  see('     The large metal shield:');
  see('Marta wisps: hello');
  see(' * She is surrounded by a magical impact shield.');
  const [ilsa] = party.view(['Ilsa']);
  assert.deepStrictEqual([ilsa.impact.up, ilsa.skin.up, ilsa.holy.up, ilsa.floating[0].name], [false, true, false, 'large metal shield']);
  // "group status brief" words the others' health and points; a shield report does not lose them.
  assert.strictEqual(see('   Brannoc is almost unhurt and concentrated.').found, 'Brannoc');
  see('Arcane protection for Brannoc:-');
  const [hurt] = party.view(members);
  assert.deepStrictEqual([hurt.health.pct, hurt.points.word], [95, 'concentrated']);
  assert.strictEqual(see('The dog is unhurt and refreshed.').found, undefined);
  const { GroupKills } = require('../lib/meters');
  const kills = new GroupKills();
  kills.keep(['You', 'Brannoc'], 'raiders', 1000);
  ['You kill the sailor.', 'Prehistoric Brannoc Pellew deals the death blow to the dog.', 'The postman deals the death blow to the cat.'].forEach((l) => kills.line(l));
  assert.deepStrictEqual(kills.view().map((k) => k.kills), [1, 1]);
  kills.keep(['You'], null, 2000);
  assert.deepStrictEqual(kills.view(), [{ name: 'You', kills: 0, since: 2000 }]);
  see('Brannoc has no arcane or divine protection.');
  assert.strictEqual(party.view(members)[0].skin.up, false);
  const cast = new Shields();
  cast.line('The large metal shield begins to float around you.');
  assert.deepStrictEqual(cast.view().floating.map((f) => f.name), ['large metal shield']);
  const own = new Shields();
  own.line('With a noise that sounds like "Plink!", everything around you flashes red for a moment.');
  assert.strictEqual(own.impact.up, true);
}
// Each character keeps their own settings in the one file.
{
  const { switchTo } = require('../lib/profiles');
  const fresh = () => ({ money: {}, rings: [], buttons: [{ label: 'Look', cmd: 'look' }] });
  const user = { logging: true, money: { bank: 'A$5' }, rings: ['home'], buttons: [], skills: { rows: 1 } };
  assert(switchTo(user, 'Dejones', fresh));
  assert.strictEqual(user.money.bank, 'A$5', 'the first one to log in keeps what was saved');
  assert(!switchTo(user, 'Dejones', fresh) && !switchTo(user, '', fresh));
  assert(switchTo(user, 'Brannoc', fresh));
  assert.deepStrictEqual([user.money, user.rings, user.skills, user.logging], [{}, [], undefined, true]);
  user.money.bank = 'A$9';
  switchTo(user, 'Dejones', fresh);
  assert.deepStrictEqual([user.money.bank, user.rings, user.skills], ['A$5', ['home'], { rows: 1 }]);
  assert.strictEqual(user.others.Brannoc.money.bank, 'A$9');
  assert(!user.others.Dejones);
}

// The mail window works the mailer: list, read over several pages, delete, send and leave.
const mailDone = (async () => {
  const { Mail, isPostOffice, wrap } = require('../lib/mail');
  const { fakeMailer } = require('./fakemail');
  const long = Array.from({ length: 45 }, (_, i) => 'line ' + (i + 1)).join('\n');
  const letters = Array.from({ length: 4 }, (_, i) => ({ from: 'brannoc', subject: 'Letter ' + (i + 1), body: i === 2 ? long : 'Hello.', unread: i > 1 }));
  let mail;
  // Answers come back a moment later, as they would from the game.
  const game = fakeMailer((text) => setImmediate(() => mail.feed(text)), letters, { rows: 2 });
  mail = new Mail((line) => { game.input(line); return true; }, () => {}, 60000);
  await mail.open();
  assert.deepStrictEqual(mail.list.map((m) => [m.n, m.from, m.subject, m.unread]), [[1, 'brannoc', 'Letter 1', false], [2, 'brannoc', 'Letter 2', false], [3, 'brannoc', 'Letter 3', true], [4, 'brannoc', 'Letter 4', true]]);
  assert(game.log.includes('h all'), 'all of a long inbox is listed');
  assert(mail.active);
  await mail.read(3);
  assert.strictEqual(mail.message.subject, 'Letter 3');
  assert.strictEqual(mail.message.from, 'brannoc');
  assert.strictEqual(mail.message.body, long, 'every page of a long letter, without the page markers');
  await mail.mark(1, true);
  assert(mail.list[0].deleted);
  await mail.write({ to: 'pellew', subject: 'Hi', body: 'First line\n\n**\nbye' });
  assert.strictEqual(mail.error, '');
  assert.deepStrictEqual(game.sent[0], { to: 'pellew', subject: 'Hi', body: 'First line\n\n **\nbye' });
  await mail.write({ to: 'nobody', subject: 'Hi', body: 'x' });
  assert(/nobody/.test(mail.error), mail.error);
  assert.strictEqual(game.sent.length, 1);
  assert(mail.inMenu, 'a mistyped name leaves you at the list');
  // Having lost track of the mailer, opening it again still works.
  mail.inMenu = false;
  await mail.open();
  assert.strictEqual(mail.list.length, 4);
  await mail.close();
  assert(!game.inside && !mail.active);
  assert.deepStrictEqual(letters.map((l) => l.subject), ['Letter 2', 'Letter 3', 'Letter 4'], 'only the marked letter is deleted');
  // Sending without opening the inbox leaves the mailer again by itself.
  await mail.write({ to: 'pellew', subject: 'Again', body: 'x' });
  assert.strictEqual(mail.error, '');
  assert(!game.inside && !mail.active && game.sent.length === 2);
  // Folders: the marked letter goes as the folder is left, and nothing else.
  const old = [{ from: 'brannoc', subject: 'Old', body: 'Long ago.', unread: false }];
  const two = fakeMailer((text) => setImmediate(() => box.feed(text)), [{ from: 'pellew', subject: 'Bin me', body: 'x' }, { from: 'pellew', subject: 'Keep me', body: 'x' }], { received: old });
  const box = new Mail((line) => { two.input(line); return true; }, () => {}, 60000);
  await box.open();
  assert.deepStrictEqual(box.folders, ['inbox', 'received']);
  await box.mark(1, true);
  await box.change('received');
  assert.strictEqual(box.folder, 'received');
  assert.deepStrictEqual(box.list.map((m) => m.subject), ['Old']);
  await box.read(1);
  assert.strictEqual(box.message.body, 'Long ago.');
  await box.change('inbox');
  assert.deepStrictEqual(box.list.map((m) => m.subject), ['Keep me']);
  await box.change('received');
  await box.close();
  assert(!two.inside && !box.active && old.length === 1 && box.folder === 'inbox');
  // Where there is no mailer it says so and lets go.
  const away = new Mail((line) => { setImmediate(() => away.feed('What?\n> ')); return true; }, () => {}, 100);
  await away.open();
  assert(/post office/.test(away.error) && !away.active);
  assert(wrap('x '.repeat(100)).every((l) => l.length <= 78));
  assert(isPostOffice(null, 'a', 'Djelibeybi Post Office'));
  assert(!isPostOffice(null, 'a', 'northwest corner of the Post Office roof'));
  const hall = { exits: new Map([['a', [['b']]], ['b', [['c']]]]), rooms: new Map([['b', { name: 'grand hall' }], ['c', { name: 'Ankh Post Office' }]]) };
  assert(isPostOffice(hall, 'a', 'southeast corner of the grand hall'));
  assert(!isPostOffice({ exits: new Map(), rooms: new Map() }, 'a', 'grand hall'));
})();
mailDone.catch((e) => { console.error(e); process.exit(1); });

// "What's new" shows each version's changes once, and every release has to say what changed.
// The quest journal: the game's own lines, your notes, and what old logs hold.
{
  const quests = require('../lib/quests');
  const q = quests.fresh();
  const hall = { id: 'abc', map: 1, name: 'grand hall' };
  const score = 'You have 2284 (2284) hit points, 398 (398) guild points, 182 (776) quest points, 167 (1547) achievement points and 500 (500) social points.';
  assert(quests.line(q, score, 1000, hall));
  assert(!quests.line(q, score, 2000, hall), 'nothing new in the same score');
  assert.deepStrictEqual([q.points, q.total], [182, 776]);
  assert(quests.line(q, 'You have completed the quest "Midnight Special", may it shine a light on you! ', 3000, hall));
  assert(!quests.line(q, 'You have completed the quest "Midnight Special", may it shine a light on you!', 4000, hall));
  assert(!quests.line(q, 'Bob tells you: You have completed the quest "Fibs"', 5000, hall));
  assert.deepStrictEqual(q.done, [{ name: 'Midnight Special', when: 3000, place: 'grand hall' }]);
  const a = quests.addNote(q, '  the clock is wrong ', hall, 6000), c = quests.addNote(q, 'no room known', null, 7000);
  assert.deepStrictEqual([a.text, a.room, a.place, c.room, c.id], ['the clock is wrong', 'abc', 'grand hall', null, 2]);
  assert.strictEqual(quests.addNote(q, '   ', hall, 8000), null);
  const pinned = quests.addNote(quests.fresh(), 'x', { id: 'r', map: 1, x: 5, y: 6, name: 'n' }, 1);
  assert.deepStrictEqual([pinned.map, pinned.x, pinned.y], [1, 5, 6]);
  assert(quests.setNote(q, 1, true) && q.notes[0].solved && !quests.setNote(q, 9, true));
  assert(quests.removeNote(q, 1) && !quests.removeNote(q, 1) && q.notes.length === 1);

  const fs = require('fs'), path = require('path');
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'dwc-quests-'));
  fs.writeFileSync(path.join(dir, '2026-01-02.txt'), `10:00:00 You have completed the quest "Old One", may it shine a light on you!\n10:00:01 ${score}\n10:00:02 You have completed the quest "Midnight Special", may it shine a light on you!\n`);
  const kept = quests.fresh();
  quests.line(kept, 'You have completed the quest "Midnight Special", may it shine a light on you!', Date.now(), hall);
  assert.strictEqual(quests.fromLogs(kept, dir), 1);
  assert.deepStrictEqual(kept.done.map((d) => d.name), ['Old One', 'Midnight Special']);
  assert.strictEqual(kept.points, 182);
  assert.strictEqual(quests.fromLogs(kept, dir), 0);
  assert.strictEqual(quests.fromLogs(kept, path.join(dir, 'none')), 0);

  // "quests list completed": columns of names, which may be paged, ending at the prompt.
  const header = 'You have completed the following quests:';
  const rows = ["Accomplice             Bar Brawl Champion     Soft-Soled             Mother's Helper", 'Apprentice Tanner      Know-it-all            Old One                '];
  const listed = quests.fresh();
  quests.line(listed, header, 1, hall);
  assert(quests.reading(listed));
  assert(quests.line(listed, rows[0], 2, hall));
  assert(quests.line(listed, '--- MORE From 1 to 2 of 3 (66%) - return to continue, h for help. ' + rows[1], 3, hall));
  assert(!quests.line(listed, '>', 4, hall) && !quests.reading(listed));
  assert(!quests.line(listed, 'Quillan', 5, hall), 'nothing is read after the prompt');
  assert.deepStrictEqual(listed.done.map((d) => d.name), ['Accomplice', 'Bar Brawl Champion', 'Soft-Soled', "Mother's Helper", 'Apprentice Tanner', 'Know-it-all', 'Old One']);
  assert.deepStrictEqual(listed.done[0], { name: 'Accomplice', when: null, place: '' });
  // A dated mention later fills in the date without counting the quest twice.
  assert.strictEqual(quests.fromLogs(listed, dir), 1);
  assert.strictEqual(listed.done.length, 8);
  assert(listed.done.find((d) => d.name === 'Old One').when > 0);
  fs.writeFileSync(path.join(dir, '2026-01-03.txt'), `11:00:00 >>> quests list completed\n11:00:01 ${header}\n11:00:01 ${rows[0]}\n11:00:01 >\n11:00:02 Grand hall\n`);
  const old = quests.fresh();
  assert.strictEqual(quests.fromLogs(old, dir), 6);
  assert(!old.done.some((d) => d.name === 'Grand hall'));

  // "quests list uncompleted" replaces what was left, and finishing a quest takes it off.
  const left = 'You have not yet completed the following quests:';
  const going = quests.fresh();
  quests.line(going, left, 1, hall);
  assert(quests.line(going, 'Abuser of Bugs         Really, Really Nice    Onna Rocks!', 2, hall));
  quests.end(going);
  assert(!quests.reading(going) && !quests.line(going, 'Grand hall', 3, hall));
  assert.deepStrictEqual(going.todo, ['Abuser of Bugs', 'Really, Really Nice', 'Onna Rocks!']);
  assert(quests.line(going, 'You have completed the quest "Onna Rocks!", well done!', 4, hall));
  assert.deepStrictEqual(going.todo, ['Abuser of Bugs', 'Really, Really Nice']);
  quests.line(going, left, 5, hall);
  quests.line(going, 'Azure', 6, hall);
  assert.deepStrictEqual(going.todo, ['Azure']);
  fs.writeFileSync(path.join(dir, '2026-01-04.txt'), `12:00:00 ${left}\n12:00:00 Old One      Azure\n12:00:00 >\n`);
  const back = quests.fresh();
  quests.fromLogs(back, dir);
  assert.deepStrictEqual(back.todo, ['Azure'], 'what the logs show finished is not still to do');

  // Asking the game about a quest: solutions only once done, hints only while not.
  assert.strictEqual(quests.question(back, 'Old One', 'solution'), 'quests show solution for Old One');
  assert.strictEqual(quests.question(back, 'Azure', 'solution'), null);
  assert.strictEqual(quests.question(back, 'Old One', 'general'), null);
  assert.strictEqual(quests.question(back, 'Azure', 'general'), 'quests show general hint for Azure');
  assert.strictEqual(quests.question(back, 'Azure', 'all'), null);
  quests.ask(back, 'Azure', 'general');
  assert(quests.waiting(back));
  for (const said of ['Look for something blue.', '[Ossie leaves Discworld]', '>']) assert(!quests.line(back, said, 1, hall));
  assert(quests.end(back) && !quests.waiting(back) && !quests.end(back));
  assert.strictEqual(back.answers.Azure.general, 'Look for something blue.');
  assert.strictEqual(quests.question(back, 'Azure', 'general'), 'quests show next general hint for Azure');
  quests.ask(back, 'Azure', 'general');
  quests.line(back, 'Bluer than that.', 2, hall);
  quests.end(back);
  assert.strictEqual(back.answers.Azure.general, 'Look for something blue.\n\nBluer than that.');
  fs.rmSync(dir, { recursive: true, force: true });
}

{
  const { since, upTo } = require('../lib/whatsnew');
  const now = require('../package.json').version;
  assert.strictEqual(upTo(now)[0].version, now, 'lib/whatsnew.js needs notes for ' + now);
  assert.deepStrictEqual(since('', '1.1.5').map((n) => n.version), ['1.1.5']);
  assert.deepStrictEqual(since('1.1.3', '1.1.5').map((n) => n.version), ['1.1.5', '1.1.4']);
  assert.deepStrictEqual(since('1.1.5', '1.1.5'), []);
  assert.deepStrictEqual(since('1.1.10', '1.1.5'), []);
}

// Only the files the client reads come out of a downloaded pack, and none can land outside its folder.
{
  const zlib = require('zlib');
  const { unzip } = require('../lib/getmaps');
  const zip = (entries) => {
    const bodies = [], list = [];
    let at = 0;
    for (const [name, text, method] of entries) {
      const data = method ? zlib.deflateRawSync(Buffer.from(text)) : Buffer.from(text), n = Buffer.from(name);
      const local = Buffer.alloc(30), central = Buffer.alloc(46);
      local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(method, 8); local.writeUInt32LE(data.length, 18); local.writeUInt16LE(n.length, 26);
      central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(method, 10); central.writeUInt32LE(data.length, 20); central.writeUInt16LE(n.length, 28); central.writeUInt32LE(at, 42);
      bodies.push(local, n, data); list.push(central, n);
      at += 30 + n.length + data.length;
    }
    const directory = Buffer.concat(list), end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(at, 16);
    return Buffer.concat([...bodies, directory, end]);
  };
  const files = unzip(zip([['QuowMinimap.xml', 'maps list', 8], ['maps/am.png', 'picture', 0], ['maps/_quowmap_database.db', 'rooms', 8],
    ['maps/_quowmap_userdata.db', 'yours', 0], ['../outside.png', 'no', 0], ['maps/../../outside.png', 'no', 0], ['extra.dll', 'no', 0]]));
  assert.deepStrictEqual([...files.keys()], ['QuowMinimap.xml', 'maps/am.png', 'maps/_quowmap_database.db']);
  assert.strictEqual(String(files.get('maps/_quowmap_database.db')), 'rooms');
  assert.throws(() => unzip(Buffer.from('not a zip file at all, only words')), /not a zip/);
}

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const fake = require('./fake-mud');
const text = require('../lib/text');
const alerts = require('../lib/alerts');
const { Scene, parseContents, parseExits } = require('../lib/room');
const { WorldMap } = require('../lib/map');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  assert.strictEqual(text.chatKind('Somebody tells you: hi'), 'tell');
  assert.strictEqual(text.chatKind('You tell Somebody: hi'), 'tell');
  assert.strictEqual(text.chatKind('[wizards] Somebody: hi'), 'group');
  assert.strictEqual(text.chatKind('Somebody says: hi'), 'say');
  assert.strictEqual(text.chatKind('A small dog arrives.'), null);
  assert.strictEqual(text.chatKind("You have been invited by Somebody to join their group called 'Raiders'."), 'group');
  assert.strictEqual(text.chatKind('Somebody has been invited by you.'), 'group');
  assert.strictEqual(text.chatKind('Somebody invites you to pull the silver Hogswatch cracker with him.'), null);
  const scan = new text.RingScan();
  [1, 2, 1].forEach((slot) => scan.add({ slot }));
  assert.deepStrictEqual(scan.rings.map((r) => r.box), [1, 1, 2]);

  assert.strictEqual(alerts.check('Your fading strength makes you drop a grey denim pack.').item, 'grey denim pack');
  assert.strictEqual(alerts.check('The troll knocks your jagged booger hook from your right hand.').item, 'jagged booger hook');
  assert.strictEqual(alerts.check('The ice tree staff slips from your grasp.').item, 'ice tree staff');
  assert.strictEqual(alerts.check('You realise that the glowing shield is no longer floating around you.').kind, 'float');
  assert.strictEqual(alerts.check('There is a sudden white flash.  Your magical shield has broken.').kind, 'shield');
  assert.strictEqual(alerts.check('You drop a grey denim pack.'), null);
  assert.strictEqual(alerts.check('A troll drops a club.'), null);
  assert.strictEqual(alerts.check('Ouch, the floor is lava.', ['floor is lava']).kind, 'custom');
  const who = parseContents('A dirty pigeon is perched on the street lamp and a proud helmsman and a short priestess are standing here.');
  assert.deepStrictEqual(who.map((e) => [e.word, e.kind]), [['pigeon', 'bird'], ['helmsman', 'person'], ['priestess', 'priest']]);
  const floor = parseContents('A street lamp is emitting a grimy light here and a short sword, a mail shirt and an AMCW badge are on the ground.');
  assert.deepStrictEqual(floor.map((e) => e.word), ['lamp', 'sword', 'shirt', 'badge']);
  assert.deepStrictEqual(floor.map((e) => e.ground), [false, true, true, true]);
  assert.strictEqual(parseContents('Two accountants and an old woman are standing here.')[0].count, 2);
  assert.strictEqual(parseContents('Aldous Pellew is standing here.')[0].kind, 'player');
  assert.deepStrictEqual(parseExits('There are three obvious exits: east, south and northwest.'), ['east', 'south', 'northwest']);
  assert.deepStrictEqual(parseExits('Market Street [n,s,se].'), ['north', 'south', 'southeast']);
  const named = (s) => parseContents(s).map((e) => [e.word, e.kind]);
  const scenery0 = require('../public/scenery');
  assert.deepStrictEqual(named('Sir Fred Smith is sitting on a sofa.'), [['fred', 'player']]);
  assert.deepStrictEqual(named('Briony the Bold is standing here.'), [['briony', 'player']]);
  assert.deepStrictEqual(named('Daria, the Grand Master of Somewhere, is standing here.'), [['daria', 'player']]);
  assert.strictEqual(parseContents('Market Street continues west.  A shabby stall is battling for space. The bricks here feel worn.'), null, 'description is not a list of people');
  assert.strictEqual(parseContents('4 Ankh-Morpork dollars and 3 Ankh-Morpork ten-pence are not legal tender here.'), null);
  assert.strictEqual(parseContents('The houses here are a mixture of stone and timber with thatched roofs, visible between the cottages.'), null, 'the houses are not somebody');
  assert.deepStrictEqual(named('A burnt torch is hanging from a stall and a sailor is standing here.'), [['torch', 'item'], ['sailor', 'person']]);
  const { ungutter } = require('../lib/room');
  assert.strictEqual(ungutter(' |x|\\   Two small green frogs are standing here.').text, 'Two small green frogs are standing here.');
  assert.strictEqual(ungutter('eeeG~Gffm  Lancre Gorge loom to the northeast.').text, 'Lancre Gorge loom to the northeast.');
  assert.strictEqual(ungutter('eeeee    upper river Ankh').text, 'upper river Ankh');
  assert.strictEqual(parseContents('5 Ephebian drachmae are on the floor.')[0].kind, 'money');
  assert.deepStrictEqual(named('Some Ankh-Morpork pence are on the floor.').map((x) => x[1]), ['money']);
  assert.deepStrictEqual(named('A wooden pole with an olive note and a silver note attached to it is casually placed here.'), [['pole', 'scenery']]);
  assert.deepStrictEqual(named('A wizardly brass lantern, an official notice and an unlit brazier are standing here.').map((x) => x[1]), ['scenery', 'scenery', 'scenery']);
  assert.deepStrictEqual(named('Daria of Mrs. Widgery\'s Lodgers is standing here.').map((x) => x[1]), ['player']);
  assert.deepStrictEqual(scenery0.pick({ name: 'lane', type: 'outside' }, 'An altar, an archway, a clock and a ladder.').props, ['altar', 'arch', 'clock', 'ladder']);
  const meets = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const fixed = [{ x: 216, y: 190, w: 68, h: 76 }, { x: 215, y: 0, w: 70, h: 20 }];
  for (const n of [1, 6, 14, 60]) {
    const plan = scenery0.arrange(n, 500, 4, 290, fixed);
    const boxes = [...plan.spots, ...(plan.more ? [plan.more] : [])].map((s) => s.box);
    assert.strictEqual(plan.spots.length + plan.over, n);
    assert(boxes.every((a, i) => ![...fixed, ...boxes.slice(i + 1)].some((b) => meets(a, b))), 'figures overlap with ' + n);
    const props = scenery0.furnish({ setting: 'square', outside: true, props: ['lamp', 'altar', 'clock', 'boat'] }, 500, 400, [...fixed, ...boxes]);
    assert(props.every((p, i) => ![...fixed, ...boxes, ...props.slice(i + 1).map((q) => q.box)].some((b) => meets(p.box, b))), 'furniture behind someone');
    if (n < 10) assert(['lamp', 'altar', 'clock', 'boat'].every((name) => props.some((p) => p.prop === name)), 'furniture left out with room to spare');
  }
  const busy = new Scene();
  const names = () => busy.view().things.map((t) => t.name);
  busy.line('A small brown and white dog moves into the grand hall from the northeast.');
  busy.line('A grizzled warrior limps in from the west.');
  assert.deepStrictEqual(names(), ['small brown and white dog', 'grizzled warrior']);
  assert(!busy.line('A priest runs into the wall.'));
  assert(!busy.line('The sun drops below the horizon.'));
  busy.line('The grizzled warrior drops a short sword.');
  assert.deepStrictEqual(names().slice(2), ['short sword']);
  assert(!busy.line('The grizzled warrior takes your hand.'));
  assert(busy.line('The grizzled warrior picks up a short sword.'));
  busy.line('The grizzled warrior moves out of the grand hall to the southwest.');
  busy.line('The small brown and white dog vanishes suddenly.');
  assert.deepStrictEqual(names(), []);
  const held = new Map();
  const seat = (keys) => {
    const plan = scenery0.settle(keys, 500, 4, 290, [], held);
    held.clear(); plan.spots.forEach((s, i) => held.set(keys[i], s));
    return Object.fromEntries(keys.map((k, i) => [k, `${plan.spots[i].x},${plan.spots[i].y}`]));
  };
  const first = seat(['a', 'b', 'c']), later = seat(['a', 'c', 'd', 'e']);
  assert.deepStrictEqual([later.a, later.c], [first.a, first.c], 'people stay where they were');
  assert.strictEqual(new Set(Object.values(later)).size, 4);
  const house = new Scene();
  house.line('There is a door to the south with a plaque next to it, and another leading north, with a small sign on it.  Just off to the west is a solid oak door.');
  house.line('There are three obvious exits: north, south and west.');
  assert.deepStrictEqual(house.view().doors, { south: 'unknown', north: 'unknown', west: 'unknown' });
  house.line('You open the north door.');
  house.line('The pompous priest closes the south door.');
  house.line('You open the solid oak door.');
  assert.deepStrictEqual(house.view().doors, { south: 'closed', north: 'open', west: 'open' });
  assert.deepStrictEqual(scenery0.facadeRect('north', 500, 400), { x: 0, y: 0, w: 500, h: 48 });
  assert.strictEqual(scenery0.facadeRect('up', 500, 400), undefined);
  const jump = new Scene();
  const portal = () => jump.view().things.filter((t) => t.kind === 'portal').map((t) => [t.name, t.state, t.burning]);
  jump.line('You start to sketch a door in the air with your finger.');
  assert.deepStrictEqual(portal(), [['forming portal', 'forming', false]]);
  jump.line('A dirty piece of fur solidifies with a satisfying thump.');
  jump.line('You open the dirty piece of fur.');
  assert.deepStrictEqual(portal(), [['dirty piece of fur', 'open', false]]);
  assert(!jump.danger);
  jump.line('The dirty piece of fur fades away.');
  jump.line('A burning wooden door solidifies with a satisfying thump.');
  assert.deepStrictEqual(portal(), [['burning wooden door', 'closed', true]]);
  assert.strictEqual(jump.danger, 'burning wooden door', 'no warning for a burning portal');
  assert.strictEqual(parseContents('A flaming stone archway is standing here.')[0].burning, true);
  assert.strictEqual(parseContents('A mysterious bone archway is standing here.')[0].kind, 'portal');
  const { Shields, XpMeter } = require('../lib/meters');
  const guard = new Shields();
  guard.line('You channel magic to form an impact shield around yourself.', 1000);
  guard.line('As your shield absorbs the impact, its glow changes from a dull red to a bright red.', 2000);
  assert.deepStrictEqual(guard.view().impact, { up: true, since: 1000, note: 'bright red' });
  ['Arcane protection status:', ' * Your skin has been hardened to a rock-like form, although it seems weaker around the head.',
    ' * A large metal shield is floating around you:', ' * You are surrounded by a magical impact shield.'].forEach((l) => guard.line(l, 9000));
  assert.deepStrictEqual([guard.view().impact.since, guard.view().skin.up, guard.view().holy.up], [1000, true, false]);
  assert.deepStrictEqual(guard.view().floating.map((f) => f.name), ['large metal shield']);
  guard.line('There is a sudden white flash.  Your magical shield has broken.');
  guard.line('A large metal shield floating around you breaks!');
  guard.line('With a brief flash of magic, your stony skin falls away.');
  assert.deepStrictEqual([guard.view().impact.up, guard.view().skin.up, guard.view().floating.length], [false, false, 0]);
  assert.strictEqual(alerts.check('With a brief flash of magic, your stony skin falls away.').kind, 'skin');
  const meter = new XpMeter();
  [1000, 1500, 200, 500].forEach((xp, i) => meter.update(xp, i));
  assert.strictEqual(meter.view().earned, 800, 'spending experience is not losing it');
  assert.deepStrictEqual(meter.view().points.map((p) => p[1]), [0, 500, 800], 'the graph follows what was earned');
  const forSale = new WorldMap(path.join(__dirname, '..', '..', 'quow_plugins')).search('sword', null, undefined, true);
  assert(forSale.length && forSale.every((f) => f.kind === 'shop' || f.kind === 'trader'));
  const { Logger } = require('../lib/logger');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'dwc-log-'));
  const diary = new Logger(folder);
  diary.text('\x1b[32mHello th');
  diary.text('ere.\x1b[0m\r\nEnter your password: ');
  diary.command('hunter2', false);
  diary.command('hunter3', true);
  diary.command('look', false);
  const written = fs.readFileSync(path.join(folder, fs.readdirSync(folder)[0]), 'utf8');
  assert(written.includes('Hello there.') && written.includes('>>> look'));
  assert(!written.includes('hunter'), 'a password reached the log');
  fs.rmSync(folder, { recursive: true, force: true });
  const { Money, ringWorry } = require('../lib/money');
  {
    const bank = new Money({}), here = { id: 'b', name: 'A bank' };
    bank.line('You withdraw A$100.', 1, here);
    bank.line('You have A$5558.15 in your account after the withdrawal.', 2, here);
    bank.line('You withdraw 50Rh.', 3, here);
    bank.line('Your purse contains one Ankh-Morpork royal.', 4, here);
    assert.strictEqual(bank.saved.banks['A bank'].balance, 'A$5558.15');
    assert.deepStrictEqual(bank.saved.ledger.filter((e) => !e.count).map((e) => e.in), ['A$100', '50Rh']);
    assert.deepStrictEqual(bank.saved.coins, { 'Ankh-Morpork royal': 1 });
  }
  const cash = new Money({});
  cash.line('Your purse contains 4 Ankh-Morpork ten-dollars, 9 Ankh-Morpork dollars, 3 Ankh-Morpork ten-pence, 6 Ankh-Morpork pence, 26 Lancre shillings and one Ephebian hemiobolus.');
  assert.strictEqual(cash.view().dollars, 49.36);
  assert.strictEqual(cash.view().coins['Lancre shilling'], 26);
  cash.line('> Your purse contains 5 Ankh-Morpork ten-dollars.');
  assert.deepStrictEqual([cash.view().gained, cash.view().changes.find((c) => c.name === 'Lancre shilling').by], [0.64, -26]);
  cash.line('You have a total of A$49.36.');
  cash.line('This gives a total of LH 9|-|6|9|2 in your account.');
  assert.deepStrictEqual([cash.view().total, cash.view().bank], ['A$49.36', 'LH 9|-|6|9|2']);
  const emptied = new Money({});
  emptied.line('You have a total of LC 7|1|7 1/2.');
  emptied.line('Your purse contains only moths.');
  assert.strictEqual(emptied.view().total, '', 'an empty purse is worth nothing');
  const worn = [{ name: 'home', cond: 'excellent' }, { name: 'home', cond: 'decent' }, { name: 'bios', cond: 'very good' }];
  assert.strictEqual(ringWorry(worn, 'home', 'very good'), 'decent');
  assert.strictEqual(ringWorry(worn, 'bios', 'good'), null);
  assert.strictEqual(ringWorry(worn, 'home', 'off'), null);
  // "decent" is a better condition than "fairly good".
  assert.strictEqual(ringWorry(worn, 'home', 'fairly good'), null);
  assert.strictEqual(ringWorry([{ name: 'home', cond: 'fairly good' }], 'home', 'decent'), 'fairly good');
  const paper = new Scene();
  paper.line('There are two obvious exits: north and south.');
  for (const way of ['backward', 'forward-left', 'right']) {
    paper.line('A papergirl arrives from behind you.');
    assert(paper.things.some((t) => t.name === 'papergirl'));
    paper.line(`The papergirl leaves ${way}.`);
    assert.deepStrictEqual(paper.things, [], 'still there after leaving ' + way);
  }
  const sailor = new Scene();
  sailor.line('Pell swaggers in nautically from the south.');
  assert(sailor.things.some((t) => t.name === 'Pell'), 'missed a manner of arriving');
  sailor.line('> Pell swaggers out nautically east.');
  assert.deepStrictEqual(sailor.things, []);
  const lad = new (require('../lib/appearance').Appearance)({});
  ['Looking at yourself again?  What a narcissist!', 'You see Dejones the Wizard.', 'He is a strapping young human lad.',
    'His long, white silk hair falls to his belly and his frost-blue eyes gleam.', 'He is in good shape.',
    'Wearing : a dark red wizard\'s pointy hat and a pair of iron gauntlets.'].forEach((l) => lad.line(l));
  assert.deepStrictEqual([lad.saved.look.race, lad.saved.look.hair, lad.saved.look.eyes, lad.saved.look.hat], ['human', 'white', 'frost blue', 'pointy']);
  const { chatKind } = require('../lib/text');
  assert.strictEqual(chatKind('(One) Tilly wisps: sometimes :('), 'talker');
  assert.strictEqual(chatKind('(Guild) Morwen Pellew: hello'), 'talker');
  assert.strictEqual(chatKind('(under) : a rose wizard\'s robe.'), null);
  assert(!/^(async )?function open\b/m.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'app.js'), 'utf8')), 'open() would replace window.open');
  const Icons = require('../public/icons');
  assert.deepStrictEqual(['human left eye', 'gold earring', 'silver ring', 'small leather shield', 'fine grey ash', 'small ornamental broom', 'thing'].map(Icons.kind),
    ['eye', 'earring', 'ring', 'shield', 'powder', 'broom', 'other']);
  const { Gear, containersIn, Supplies } = require('../lib/supplies');
  const bagman = new Gear();
  assert.strictEqual(bagman.line('Wearing : a pink pack.'), null, 'someone else\'s gear');
  bagman.line('You are burdened (55%) by:');
  bagman.line('Wearing : a pair of bifocals and a red hat.');
  bagman.line('(under) : a slate grey denim knapsack, a utility belt and three club badges.');
  const owned = bagman.line('Carrying: a grey denim pack and a Valentine\'s Day card.');
  assert.deepStrictEqual(containersIn(owned), ['slate grey denim knapsack', 'utility belt', 'grey denim pack']);
  const towel = new Gear();
  towel.line('You are unburdened (1%) by:');
  assert.deepStrictEqual(towel.line('Carrying: a grey denim pack and a white and gold sparkling beach towel.').carried.map((i) => i.name), ['grey denim pack', 'white and gold sparkling beach towel']);
  const belt = new Supplies({});
  belt.line('The knife belt is holding: two silver knives and a scalpel.');
  assert.deepStrictEqual(belt.store['knife belt'].items.map((i) => [i.name, i.count]), [['silver knife', 2], ['scalpel', 1]]);
  const kit = new Supplies({});
  ['The knife belt contains: a scalpel.', 'This is a keyring necklace.  It consists of a metal ring.', 'It is almost completely full with: four small brass keys and a rusty key.'].forEach((l) => kit.line(l));
  assert.deepStrictEqual(Object.keys(kit.store), ['knife belt', 'keyring necklace']);
  assert.deepStrictEqual(kit.store['keyring necklace'].items.map((i) => i.count), [4, 1]);
  const two = new (require('../lib/meters').Shields)();
  two.line('A knife and a Tsortean metal shield are floating around you.');
  assert.deepStrictEqual(two.view().floating.map((f) => f.name), ['knife', 'tsortean metal shield']);
  const peek = new Scene();
  ['A mysterious earthenware door solidifies with a satisfying thump.', 'You look through the mysterious earthenware door:', 'A small dog is standing here.', 'There are two obvious exits: up and north.'].forEach((l) => peek.line(l));
  assert.deepStrictEqual([peek.things.length, peek.portals().length, peek.exits], [1, 1, []], 'the view through a door replaced the room');
  const sackful = new Supplies({ 'slate grey denim knapsack': { items: [{ count: 1, name: 'gold ring' }] } });
  sackful.line('You put the platinum oak leaf ring in a pocket in the slate grey denim knapsack.');
  sackful.line('You get a gold ring from a pocket in the slate grey denim knapsack.');
  assert.deepStrictEqual(sackful.store['slate grey denim knapsack'].items.map((i) => [i.count, i.name]), [[1, 'platinum oak leaf ring']]);
  const seen = new Supplies({});
  ['This is a larger knapsack made from slate grey denim, with a gold', 'clasp to hold it closed.', 'The knapsack has taupe rhinestones scattered all over it.',
    'The slate grey denim knapsack has one main pocket and two side pockets.', 'It is over a quarter full with: a diamond ring.'].forEach((l) => seen.line(l));
  const about = seen.store['slate grey denim knapsack'].about;
  assert(about.includes('taupe rhinestones') && !about.includes('diamond'), 'the description was not kept');
  const look = require('../public/icons').features('slate grey denim knapsack', about, require('../public/avatar').COLOURS);
  assert.deepStrictEqual([look.shape, look.material, look.fitting, look.studs], ['knapsack', 'denim', '#f0c440', '#a89484']);
  const { follow } = require('../lib/supplies');
  const pockets = { worn: [], under: [], holding: [{ count: 1, name: 'scalpel' }], carried: [{ count: 3, name: 'gold ring' }, { count: 1, name: 'small Turnip Patch Doll' }] };
  assert(follow(pockets, 'You put the small Turnip Patch Doll in the slate grey denim knapsack.'));
  assert(follow(pockets, 'You put two gold rings in a pocket in the utility belt.'));
  assert(follow(pockets, 'You put the scalpel into the knife belt.'));
  assert.deepStrictEqual([pockets.carried, pockets.holding], [[{ count: 1, name: 'gold ring' }], []]);
  assert(follow(pockets, "You get a small leather shield from the hunter's pack."));
  assert.deepStrictEqual(pockets.carried.map((i) => i.name), ['gold ring', 'small leather shield']);
  assert(!follow(pockets, 'Sneed says: You put it in the bag.') && !follow(pockets, 'You put your hands up.'));
  const graves = new Scene();
  const dead = () => graves.things.filter((t) => t.kind === 'corpse').length;
  for (const [left, buried] of [
    ['The corpse of a small black and white dog is on the floor.', 'You tidy up the place, clearing away the corpse of a small black and white dog.'],
    ['The corpse of a sewer rat is on the ground.', 'You bury the corpse of a sewer rat in a shallow grave.'],
    ['The corpse of a thief is on the floor.', 'Sneed tidies up the place, clearing away the corpse of a thief.'],
  ]) {
    graves.line(left);
    assert.strictEqual(dead(), 1, left);
    assert(graves.line(buried), buried);
    assert.strictEqual(dead(), 0, buried);
  }
  graves.line('The corpse of a troll is on the floor.');
  assert(!graves.line('Sneed says: I will bury the corpse of a troll.') && !graves.line('You bury your face in your hands.'));
  assert.strictEqual(dead(), 1);
  const { Money: Purse, deal } = require('../lib/money');
  const book = new Purse({}, (name) => name === "hunter's pack");
  const lounge = { id: 'r1', name: 'The Lounge' };
  assert(book.line('Your purse contains 17 Djelian talona and one Ephebian mina.', 1, lounge));
  assert(book.line('OK, you sold 17 Djelian talona and one Ephebian mina for 7 Lancre crowns and one Lancre shilling.', 2, lounge));
  assert(book.line('You buy a blue candle for A$2.', 3, lounge));
  assert(book.line('Your purse contains 6 Lancre crowns and one Lancre shilling.', 4, lounge));
  const pages = book.saved.ledger;
  assert.deepStrictEqual(pages.map((e) => [e.what, e.place]), [['Changed money', 'The Lounge'], ['Bought a blue candle', 'The Lounge'], ['Counted the purse', 'The Lounge']]);
  assert.deepStrictEqual([pages[1].out, pages[2].out], ['A$2', '1 Lancre crown']);
  // Coins to a cloud and back, with names that do not end in "s" or that are all one word.
  const purse = new Purse({}, (name) => name === "hunter's pack");
  const inHand = () => purse.view().coins, four = '2 Lancre sovereigns, one Lancre tencrown, one Lancre shilling and one Lancre sixpence';
  purse.line(`Your purse contains ${four}.`, 1, lounge);
  const full = { ...inHand() };
  assert.deepStrictEqual(full, { 'Lancre sovereign': 2, 'Lancre tencrown': 1, 'Lancre shilling': 1, 'Lancre sixpence': 1 });
  assert(purse.line(`You give ${four} to the white and gold sparkling cloud.`, 2, lounge));
  assert.deepStrictEqual(inHand(), {});
  assert(purse.line(`The white and gold sparkling cloud gives ${four} to you.`, 3, lounge));
  assert.deepStrictEqual(inHand(), full);
  assert.strictEqual(purse.saved.ledger.at(-1).in, four.replace(' and ', ', '));
  assert(!purse.unsure);
  assert(purse.line("You put one Lancre tencrown in a pocket in the hunter's pack.", 4, lounge));
  assert.strictEqual(inHand()['Lancre tencrown'], undefined);
  assert(purse.line("You get one Lancre tencrown from a pocket in the hunter's pack.", 5, lounge));
  assert.strictEqual(inHand()['Lancre tencrown'], 1);
  assert(purse.line('You get some Ankh-Morpork dollars, one Djelian talent and 5 Ephebian oboli from the money changer.', 6, lounge));
  assert(purse.unsure, 'an uncounted coin asks for a count');
  assert.deepStrictEqual([inHand()['Djelian talent'], inHand()['Ephebian obolus'], inHand()['Ankh-Morpork dollar']], [1, 5, undefined]);
  purse.line('Your purse contains one Ankh-Morpork royal, one Ephebian obolus, 2 Djelian tooni, 3 Agatean Empire rhinus and one Ankh-Morpork half-dollar.', 7, lounge);
  assert.deepStrictEqual(Object.keys(inHand()), ['Ankh-Morpork royal', 'Ephebian obolus', 'Djelian toon', 'Agatean Empire rhinu', 'Ankh-Morpork half-dollar']);
  assert.strictEqual(purse.view().dollars, 100.5);
  assert.strictEqual(deal('You get a Djelian shield and one Uberwaldean sailor from the crate.', () => false), null);
  assert.strictEqual(deal('You sell a small stick for 20p.', () => false).in, '20p');
  assert.strictEqual(deal('You get 4 Ankh-Morpork ten-pence and a torch from the corpse of a thief.', () => false).in, '4 Ankh-Morpork ten-pence');
  assert.strictEqual(deal("You get one Lancre crown from the hunter's pack.", (n) => n === "hunter's pack"), null);
  assert(!book.line("Cannot find \"candle\" to buy.", 5, lounge) && !book.line('You get some fine grey ash from the hunter\'s pack.', 6, lounge) && !book.line('You give a ring to Sneed.', 7, lounge));
  const fight = new Scene();
  const bodies = () => fight.things.map((t) => `${t.ground ? '_' : ''}${t.name}`).sort();
  fight.line('A tipsy barge sailor and an alcoholic barge sailor are standing here.');
  fight.line('A small black and white dog is standing here.');
  assert(fight.line('You kill the tipsy barge sailor.') && fight.line('You kill the alcoholic barge sailor.'));
  assert(fight.line('The junior postman deals the death blow to the small black and white dog.'));
  assert.deepStrictEqual(bodies(), ['_corpse of a small black and white dog', '_corpse of a tipsy barge sailor', '_corpse of an alcoholic barge sailor']);
  assert(!fight.line('You kill the troll.') && !fight.line('Sneed says: You kill the dog.'));
  assert(fight.line('You tidy up the place, clearing away the corpse of a tipsy barge sailor.'));
  assert.strictEqual(bodies().length, 2);
  const { Supplies: Sacks } = require('../lib/supplies');
  const butcher = { worn: [], under: [], holding: [], carried: [] };
  assert(follow(butcher, 'You get a human right hand and a human left hand from the corpse of an alcoholic barge sailor.'));
  assert(follow(butcher, 'You get a human right hand and a human left hand from the corpse of a tipsy barge sailor.'));
  const hands = () => new Sacks({}).totals(Object.values(butcher).flat()).find((t) => t.name === 'human hand').count;
  assert.strictEqual(hands(), 4);
  assert(follow(butcher, 'You drop a human left hand.') && hands() === 3);
  assert(follow(butcher, 'You get two carrots.') && !follow(butcher, 'You get a funny feeling.'));
  assert(!follow(butcher, 'You get 4 Ankh-Morpork pence from the corpse of a thief.'));
  const teller = new Purse({});
  teller.line("Your purse contains 7 Lancre crowns, one Lancre shilling, one Lancre sixpence, one Lancre penny and one Lancre ha'penny.", 1);
  assert(teller.line("You give the teller 7 Lancre crowns, 1 Lancre shilling, 1 Lancre sixpence, 1 Lancre penny and 1 Lancre ha'penny, which after expenses leaves LC 6|11|11.", 2));
  assert.deepStrictEqual(teller.saved.coins, {});
  assert.strictEqual(teller.saved.ledger.at(-1).what, 'Paid into the bank (LC 6|11|11 after expenses)');
  assert(teller.line('The teller gives you 2 Lancre crowns.', 3));
  assert.deepStrictEqual(teller.saved.coins, { 'Lancre crown': 2 });
  const followed = new Scene();
  followed.line('Sneed follows you into the hallway.');
  assert.deepStrictEqual(followed.things.map((t) => t.word), ['sneed']);
  const sheet = new WorldMap(path.join(__dirname, '..', '..', 'quow_plugins')).mapData(0);
  assert.deepStrictEqual(sheet.parts.map((p) => p.id).sort((a, b) => a - b), [1, 17, 23, 25, 27, 31, 38, 39, 45, 46]);
  assert(sheet.joins.length > 20, 'the maps are not joined by roads');
  assert(sheet.joins.some((road) => road.length > 3), 'the trails do not follow the wilderness roads');
  {
    // Followed along the streets and the trails, every map but the two across the sea is reached.
    const all = new WorldMap(path.join(__dirname, '..', '..', 'quow_plugins'));
    const Warp = require('../public/warp'), up = new Map(), of = (k) => { while (up.has(k)) k = up.get(k); return k; };
    const link = (a, b) => { const x = of(String(a)), y = of(String(b)); if (x !== y) up.set(x, y); };
    const ends = [];
    for (const p of sheet.parts) {
      const data = all.mapData(p.id), to = (x, y) => Warp.at(p, x, y);
      if (p.city) for (const r of data.rooms) link(to(r[1], r[2]), 'city ' + p.id);
      else for (const l of data.links) link(to(l[0], l[1]), to(l[2], l[3]));
      ends.push([p.id, data.rooms.map((r) => String(to(r[1], r[2])))]);
    }
    for (const line of sheet.joins) for (let i = 1; i < line.length; i++) link(line[i - 1], line[i]);
    const rooms = new Set(ends.flatMap(([, list]) => list));
    assert(sheet.joins.every((line) => rooms.has(String(line[0])) && rooms.has(String(line[line.length - 1]))), 'a trail ends where there is no room');
    const main = of('city 1');
    for (const [id, list] of ends) if (id !== 17 && id !== 27) assert(list.some((k) => of(k) === main), `no trail reaches map ${id}`);
  }
  // Laid out as the Disc lies: Klatch, the Sto Plains and the Ramtops going east, Uberwald below.
  const mid = (id) => { const p = sheet.parts.find((q) => q.id === id); return [p.left + p.w / 2, p.top + p.h / 2]; };
  assert(mid(31)[0] < mid(45)[0] && mid(45)[0] < mid(38)[0] && mid(46)[1] > mid(45)[1] && mid(17)[1] < mid(38)[1], 'a region is out of place');
  const Warp = require('../public/warp');
  // The Ramtops keeps the shape of its picture, so its towns stay apart.
  const tops = sheet.parts.find((q) => q.id === 38), [ax, ay] = Warp.at(tops, 430, 218), [bx, by] = Warp.at(tops, 866, 80);
  assert(Math.abs(bx - ax - (866 - 430) * tops.scale) < 1 && Math.abs(by - ay - (80 - 218) * tops.scale) < 1, 'the Ramtops is bent');
  const world = new WorldMap(path.join(__dirname, '..', '..', 'quow_plugins'));
  const kinds = (q) => world.marked(q).found.length;
  assert(kinds('eat/drink') > 100 && kinds('bank/changer') > 0 && kinds('job/mission') > 0 && kinds('player shop') > 10, 'markers not read');
  const stall = world.marked('post office').found[0];
  assert(world.details(stall.room_id).icon === 'Post office', 'room details lack the marker');
  const shops = world.search('All shops', stall.room_id);
  assert(shops.length > 100 && shops.some((s) => s.sells) && shops.every((s) => s.kind === 'place'), 'shop list wrong');
  const drum = world.mapData(1).rooms.find((r) => r[7] === 'Mended Drum');
  assert(drum && world.details(drum[0]).kind, 'the Mended Drum is missing from Ankh-Morpork');
  assert(world.mapData(45).towns.some(([name]) => name === 'Holy Wood'), 'town names missing');
  const scenery = require('../public/scenery');
  const setting = (name, type, desc, mark) => scenery.pick({ name, type, mark }, desc).setting;
  assert.strictEqual(setting('middle of Brass Bridge', 'outside'), 'bridge');
  assert.strictEqual(setting('north end of Short Street outside the Mended Drum', 'outside'), 'street');
  assert.strictEqual(setting('a narrow path through the trees', 'outside'), 'path');
  assert.strictEqual(setting('junction of Park Lane and Speedwell Street', 'outside'), 'street');
  assert.strictEqual(setting('bar of the Mended Drum', 'inside'), 'tavern');
  assert.strictEqual(setting('front room', 'inside', '', { kind: 'Shop' }), 'shop');
  assert.deepStrictEqual(scenery.pick({ name: 'square', type: 'outside' }, 'A statue and a lamp stand by the fountain.').props, ['lamp', 'fountain', 'statue']);
  assert(world.surroundings(world.mapData(1).rooms.find((r) => r[3].includes('outside the Mended Drum'))[0]).doors.some((d) => /Mended Drum/.test(d.name)), 'no door to the Drum');
  const described = new Scene();
  described.line('This is a long description of a cobbled street with a lamp post standing beside an old stone well here.');
  described.line('There are two obvious exits: north and south.');
  assert(described.view().desc.includes('lamp post'), 'description not kept');
  assert.strictEqual(setting('Gleam Street outside of Madam\'s Gardens', 'outside'), 'street');
  assert.strictEqual(setting('Park Avenue at a junction', 'outside'), 'street');
  assert.strictEqual(setting('centre of the Great Hall', 'inside'), 'greathall');
  assert.strictEqual(setting('student lounge', 'inside'), 'lounge');
  assert.strictEqual(setting('somewhere in the Plaza of Broken Moons', 'outside'), 'market');
  assert.strictEqual(setting('corner of two corridors', 'inside', 'Many wooden doors lead to side-rooms.'), 'corridor');
  assert.strictEqual(setting('hubwards side of the cloisters', 'inside'), 'cloister');
  assert.strictEqual(setting('stairway', 'inside'), 'stairwell');
  const at = (name, desc) => scenery.pick({ name, type: 'outside' }, desc);
  assert(!at('edge of Sator Square', 'The many stalls of Sator Market lie south, but just here the stalls are lacking.').props.includes('stall'));
  assert(at('edge of Sator Square', 'Sator market in full swing fills the air.').market);
  assert(!at('east end of Filigree Street', 'Town houses line the river side.').props.includes('river'));
  assert.deepStrictEqual(parseContents('A statue of "Stoneface" Vimes is near the wall, sheltered from wind and rain and a pillory is standing here.').map((t) => t.kind), ['scenery', 'scenery']);
  assert.strictEqual(parseContents('The Bursar is floating here.')[0].kind, 'wizard');
  assert.deepStrictEqual(scenery.sky("It is a freezing cold backspindlewinter's night with a strong breeze, thick black clouds and heavy snow."), { dark: 0.42, snow: true, rain: false, fog: false });
  const weathered = new Scene();
  weathered.line('Oh, dear.  The Plaza seems never ending, full of "bargains" and people who want to sell them to you, well...');
  weathered.line("It is a freezing cold backspindlewinter's midday with a strong breeze, thick black clouds and heavy snow.");
  weathered.line('There are two obvious exits: north and south.');
  assert(/Plaza/.test(weathered.view().desc) && !/backspindle/.test(weathered.view().desc), 'quoted description lost');
  assert(/heavy snow/.test(weathered.view().weather), 'weather not kept');
  const { Companion, defaultCompanion } = require('../lib/companion');
  const cloud = new Companion(defaultCompanion()), here = [{ name: 'white and gold sparkling cloud' }];
  ['This is a small cloud of white and gold sparkling fog hovering about a yard above the ground.  It swirls.', 'It is in good shape.',
    'It is floating in the air here.', 'Carrying: a grey denim pack and a white and gold sparkling beach towel.', 'Its purse is tinkling with coins.'].forEach((l) => cloud.line(l, here));
  assert.strictEqual(cloud.info.name, 'white and gold sparkling cloud');
  assert.deepStrictEqual(cloud.info.carrying, ['grey denim pack', 'white and gold sparkling beach towel']);
  assert.strictEqual(cloud.info.purse, 'is tinkling with coins');
  cloud.line('The white and gold sparkling cloud gives a grey denim pack to you.');
  cloud.line('You give one Ephebian hemiobolus to the white and gold sparkling cloud.');
  cloud.line('You give a large backpack to the white and gold sparkling cloud.');
  cloud.line('You give a ruby to the red cloud.');
  assert.deepStrictEqual(cloud.info.carrying, ['white and gold sparkling beach towel', 'large backpack']);
  assert.deepStrictEqual(parseContents('A white and gold sparkling cloud is floating in the air here and a black and white cat is sitting here.').map((e) => e.name),
    ['white and gold sparkling cloud', 'black and white cat']);
  const room = new Scene();
  room.line('A boring troll is standing here.');
  room.line('A fat priest arrives from the north.');
  room.line('The boring troll leaves north.');
  assert.deepStrictEqual(room.things.map((t) => t.word), ['priest']);
  const { Appearance, COLOURS } = require('../lib/appearance');
  const Avatar = require('../public/avatar');
  assert(COLOURS.every((c) => Avatar.COLOURS[c]), 'every colour read from a description can be drawn');
  const me = { look: {}, own: {} };
  const looker = new Appearance(me);
  [
    'Looking at yourself again?  What a narcissist!', 'You see Testy, the Wizard.', 'He is nicest large Frost Gremlin you will ever meet.',
    "He has a towering frame, draped in a wizard's robe. His dark-stained bags under his eyes show. His long, white silk hair cascades down. A spark in his bright, frost-blue eyes.",
    'He is in good shape.', 'He is standing.', 'He has a large metal shield floating around him.',
    'Holding : Ice Tree Staff (left hand) and Jagged Booger Hook (right hand).',
    "Wearing : a pair of bifocals, a pair of ruby red thigh-high boots, a pair of iron gauntlets, a durable wizard's red mink cloak with silk lining, a dark red wizard's pointy hat, a confused squirrel, a gold earring and a pair of ice blue crystal bubble earrings.",
  ].forEach((l) => looker.line(l));
  assert.deepStrictEqual(
    ['race', 'skin', 'size', 'hairStyle', 'hair', 'eyes', 'glasses', 'boots', 'bootsColour', 'cloakColour', 'hat', 'hatColour', 'pet', 'left', 'right', 'shield', 'gloves'].map((k) => me.look[k]),
    ['gremlin', 'frost', 'large', 'long', 'white', 'frost blue', 'yes', 'high', 'red', 'red', 'pointy', 'dark red', 'squirrel', 'staff', 'hook', 'yes', 'yes']);
  assert.strictEqual(Avatar.merge({ look: me.look, own: { hair: 'black' } }).hair, 'black', 'your choice wins');
  assert(!looker.line('Wearing : a pink dress.'), 'other people\'s gear is ignored');
  const components = require('../lib/components');
  assert.deepStrictEqual(components.missing(components.needs('cast eha on troll'), ['a dark red candle and seven jars of screaming mandrake roots']), []);
  assert.deepStrictEqual(components.missing(components.needs('cast mvs on troll'), ['a human heart and a chain mail shirt']), ['human hand']);
  assert.strictEqual(components.needs('attack troll'), null);
  const { Group } = require('../lib/group');
  const g = new Group();
  ['[raiders] You have joined the group.', '[raiders] Bob has joined the group.', '[raiders] Sue: hi', '[other] Tom: hi', '[raiders] Bob has left the group.'].forEach((l) => g.line(l));
  assert.deepStrictEqual(g.view(), { name: 'raiders', members: ['Sue'] });
  g.line('[raiders] You have left the group.');
  assert.deepStrictEqual(g.view().members, []);

  const log = [];
  const mud = await fake.start(4998, log);
  const userFile = path.join(os.tmpdir(), 'dwc-test-' + process.pid + '.json');
  const app = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, DWC_HOST: '127.0.0.1', DWC_PORT: '4998', DWC_LISTEN: '8799', DWC_USERDATA: userFile }, stdio: 'inherit',
  });
  try {
    let ws;
    for (let i = 0; i < 50 && !ws; i++) {
      await wait(200);
      ws = await new Promise((ok) => {
        const w = new WebSocket('ws://127.0.0.1:8799/ws', { headers: { origin: 'http://127.0.0.1:8799' } });
        w.onopen = () => ok(w);
        w.onerror = () => ok(null);
        w.seen = [];
        w.onmessage = (e) => w.seen.push(JSON.parse(e.data));
      });
    }
    assert(ws, 'no connection to the client program');
    const send = (m) => ws.send(JSON.stringify(m));
    const last = (t, pick) => [...ws.seen].reverse().find((m) => m.t === t && (!pick || pick(m)));
    const lastRoom = () => last('state', (m) => m.state.room).state.room;

    await wait(300);
    const hello = last('hello');
    assert(hello.maps.length > 50, 'map list: ' + hello.maps.length);
    // MUSHclient's font, made from this computer's own copy, and the two sounds its triggers played.
    if (require('fs').existsSync((process.env.SystemRoot || 'C:\\Windows') + '/Fonts/vgafix.fon')) {
      const font = Buffer.from(await (await fetch('http://127.0.0.1:8799/font/fixedsys.ttf')).arrayBuffer());
      assert.strictEqual(font.readUInt32BE(0), 0x00010000);
      assert(font.length > 10000);
    }
    for (const name of ['swoosh', 'incoming']) {
      const wav = Buffer.from(await (await fetch('http://127.0.0.1:8799/sound/' + name + '.wav')).arrayBuffer());
      assert.strictEqual(wav.toString('latin1', 0, 4), 'RIFF');
    }
    const city = await (await fetch('http://127.0.0.1:8799/api/map/1')).json();
    assert(city.links.length > 1000 && city.rooms.some((r) => r[5] === 'shop'), 'redrawn map data is missing');
    send({ t: 'connect' });
    await wait(800);
    const start = lastRoom();
    assert.strictEqual(start.map, 1);
    assert(start.exits.length >= 4);
    assert.strictEqual(last('state', (m) => m.state.vitals).state.vitals.hp, 1500);

    const seen = last('state', (m) => m.state.scene).state.scene;
    assert(seen.exits.length >= 4 && seen.things.some((t) => t.word === 'troll'), 'room picture is empty');

    send({ t: 'search', q: 'drum' });
    await wait(1500);
    const results = last('search').results;
    assert(results.length, 'search found nothing');
    const target = results.find((r) => r.steps > 3);
    send({ t: 'route', room: target.room });
    await wait(500);
    assert.strictEqual(last('route').steps.length, target.steps);
    send({ t: 'walk', room: target.room });
    await wait(1000);
    assert.strictEqual(lastRoom().id, target.room, 'walk did not arrive');

    send({ t: 'scan' });
    await wait(3800);
    const rings = last('user').user.rings;
    assert.deepStrictEqual(rings.map((r) => [r.name, r.box, r.cond]),
      [['lodgers', 1, 'excellent'], ['lancre', 1, 'poor'], ['genua', 2, 'good']]);
    send({ t: 'ring', name: 'lancre' });
    await wait(400);
    assert.strictEqual(last('ringwarn').cond, 'poor');
    assert(!log.includes('j lancre'), 'a worn ring was used without asking');
    send({ t: 'ring', name: 'lancre', sure: true });
    send({ t: 'settings', ringCommand: 'jpct' });
    send({ t: 'ring', name: 'genua', sure: true });
    send({ t: 'input', line: 'tell' });
    await wait(500);
    assert(log.includes('j lancre') && log.includes('jpct genua'));
    assert.strictEqual(last('chat').entry.kind, 'tell');

    send({ t: 'input', line: 'mapped' });
    await wait(900);
    const shown = () => last('state', (m) => m.state.scene).state.scene;
    assert.deepStrictEqual(shown().exits, ['north', 'southeast', 'east', 'west', 'south']);
    assert(shown().things.some((t) => t.name === 'tall man'), 'room contents missed beside the map');

    send({ t: 'askspells' });
    await wait(24000);
    const taught = last('user').user;
    assert.deepStrictEqual(taught.gameSpells['Transcendent Pneumatic Alleviator'].needs, ['ash', 'shield', 'parsnip']);
    assert.deepStrictEqual(taught.spells['tpa {s}'].needed, ['ash', 'shield', 'parsnip']);
    assert(taught.spells['tpa {s}'].missing?.includes('parsnip') ?? true);
    assert.deepStrictEqual(taught.gameSpells["Wurphle's Midnight Snack"].needs, []);
    const book = require('../lib/spellbook');
    assert.deepStrictEqual(book.answer("Master Glimer's Amazing Glowing Thing requires an octogram and will consume a blue funnel.").needs, ['octogram', 'blue funnel']);
    assert.strictEqual(book.answer('Somebody requires a hug.'), null);

    send({ t: 'indexall' });
    await wait(9500);
    const indexed = last('user').user;
    assert.deepStrictEqual(indexed.gear.worn.map((i) => i.name), ["wizard's pointy hat", "hunter's pack", 'utility belt', "white wizard's lunch sack", 'confused squirrel']);
    assert(log.includes("l hunter's pack") && log.includes('l utility belt'), 'a container was not looked in');
    assert.deepStrictEqual(Object.keys(indexed.containers).sort(), ["hunter's pack", "white wizard's lunch sack"]);

    send({ t: 'input', line: 'fumble' });
    await wait(400);
    assert.strictEqual(last('alert').alert.item, 'grey denim pack');
    send({ t: 'input', line: 'break' });
    await wait(400);
    assert.strictEqual(last('alert').alert.kind, 'shield');
    assert(last('user').user.attacks.wizard.some((b) => b.cmd === 'cast pfg on {t}'));

    send({ t: 'check' });
    send({ t: 'input', line: 'group' });
    await wait(3500);
    const spells = last('user').user.spells;
    assert.deepStrictEqual(spells['cast pfg on {t}'].missing, []);
    assert.deepStrictEqual(spells['tpa {s}'].missing, ['parsnip']); // as the game said it needs
    assert.deepStrictEqual(spells['cast mvs'].missing, []);
    const total = (name) => last('user').user.totals.find((t) => t.name === name);
    assert.strictEqual(total('eye').count, 13);
    assert.strictEqual(total('mandrake roots').count, 7);
    assert(total('ash').some);
    assert.strictEqual(total('candle').count, 1);
    // A hand taken out of the sack is still on you; dropping it is what loses it.
    send({ t: 'input', line: 'take' });
    await wait(400);
    assert.strictEqual(total('human hand').count, 1);
    assert.deepStrictEqual(last('user').user.spells['cast mvs'].missing, []);
    send({ t: 'input', line: 'drophand' });
    await wait(400);
    assert.strictEqual(total('human hand').count, 0);
    assert.deepStrictEqual(last('user').user.spells['cast mvs'].missing, ['human hand']);
    assert.deepStrictEqual(last('state', (m) => m.state.group).state.group.members, ['Somebody', 'Another']);

    send({ t: 'input', line: 'longtell' });
    await wait(1200);
    assert(last('chat').entry.text.endsWith('the end of it.'), 'wrapped tell was cut: ' + last('chat').entry.text);

    // Another web page must not be able to drive the character.
    const refused = await new Promise((ok) => {
      const req = http.request({ port: 8799, host: '127.0.0.1', path: '/ws', headers: {
        Connection: 'Upgrade', Upgrade: 'websocket', Origin: 'http://evil.example', 'Sec-WebSocket-Key': 'AAAAAAAAAAAAAAAAAAAAAA==', 'Sec-WebSocket-Version': '13' } });
      req.on('upgrade', () => ok(false));
      req.on('error', () => ok(true));
      req.end();
    });
    assert(refused, 'foreign origin was accepted');
    ws.close();
    await mailDone;
    console.log('ALL TESTS PASSED (' + target.steps + '-move walk to ' + target.where + ')');
  } finally {
    app.kill();
    mud.close();
    const logs = userFile + '.logs';
    assert(fs.existsSync(logs) && fs.readdirSync(logs).length, 'the client wrote no log');
    fs.rmSync(logs, { recursive: true, force: true });
    fs.rmSync(userFile, { force: true });
    setTimeout(() => process.exit(process.exitCode || 0), 200);
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
