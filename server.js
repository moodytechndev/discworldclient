'use strict';
// Discworld graphical client: a local program that links the game to a window on this computer.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');
const ws = require('./lib/ws');
const { Telnet } = require('./lib/telnet');
const { WorldMap } = require('./lib/map');
const text = require('./lib/text');
const alerts = require('./lib/alerts');
const { Scene, ungutter } = require('./lib/room');
const { Mail, isPostOffice } = require('./lib/mail');
const whatsnew = require('./lib/whatsnew');
const VERSION = require('./package.json').version;
const { Group } = require('./lib/group');
const { Mxp } = require('./lib/mxp');
const { Skills, Tidy, isRow: isSkillsRow, update: updateSkills, learnt } = require('./lib/skills');
const { Companion, defaultCompanion } = require('./lib/companion');
const { Appearance } = require('./lib/appearance');
const components = require('./lib/components');
const spellbook = require('./lib/spellbook');
const { Logger } = require('./lib/logger');
const { Money, ringWorry } = require('./lib/money');
const { switchTo } = require('./lib/profiles');
const quests = require('./lib/quests');
const { Shields, PartyShields, GroupKills, XpMeter } = require('./lib/meters');
const { Supplies, Gear, containersIn, follow } = require('./lib/supplies');
const { CATEGORIES } = require('./lib/markers');
const winfont = require('./lib/winfont');

const root = __dirname;
const config = {
  host: 'discworld.starturtle.net', port: 4242, listen: 8765,
  quowDir: path.join(root, '..', 'quow_plugins'),
  ...readJSON(path.join(root, 'config.json'), {}),
};
if (process.env.DWC_QUOW) config.quowDir = process.env.DWC_QUOW;
if (process.env.DWC_HOST) config.host = process.env.DWC_HOST;
if (process.env.DWC_PORT) config.port = +process.env.DWC_PORT;
if (process.env.DWC_LISTEN) config.listen = +process.env.DWC_LISTEN;
const dataDir = process.env.DWC_DATA || root;
const userFile = process.env.DWC_USERDATA || path.join(dataDir, 'userdata.json');

// What a character starts with. These are kept apart for each one who logs in.
function ownDefaults() {
  return {
    money: {}, ringCommand: 'j', quests: quests.fresh(),
    // The numpad as it was set up in MUSHclient.
    numpadOn: true,
    numpad: Object.entries({ 7: 'nw', 8: 'north', 9: 'ne', 4: 'west', 5: 'look', 6: 'east', 1: 'sw', 2: 'south', 3: 'se', 0: 'get all from corpse', '/': 'inventory', '*': 'score', '-': 'up', '+': 'down' })
      .map(([label, cmd]) => ({ label, cmd })),
    // In-game aliases: {p} is the passenger, {r} the ring to hand to bjt.
    taxi: [
      { label: '1. Greet and get ring', cmd: 'taxi1 {p} {r}' }, { label: '2. Open the door', cmd: 'taxi2' },
      { label: '3. All clear', cmd: 'taxi3 {p}' }, { label: 'On duty', cmd: 'taxion' },
      { label: 'Idle', cmd: 'taxioff1' }, { label: 'Off duty', cmd: 'taxioff' },
    ],
    scanCommand: 'cbl',
    // Somebody new is asked their guild before any attack buttons are shown.
    guild: 'wizard', pickGuild: true, recoverCommand: '',
    attacks: defaultAttacks(), utility: defaultUtility(),
    checkCommands: ['i', 'l knap', 'llunch'], inventory: [], checked: null, containers: {},
    rings: [], favourites: [], ringRegions: {}, bookmarks: {},
    buttons: [
      { label: 'Look', cmd: 'look' }, { label: 'Score', cmd: 'score' },
      { label: 'Inventory', cmd: 'i' }, { label: 'Spells', cmd: 'spells' },
      { label: 'Skills', cmd: 'skills' },
    ],
    companion: defaultCompanion(), appearance: { look: {}, own: {} },
  };
}

const user = {
  // These are for the window, whoever is playing.
  hpWarn: 30, tellAlert: true, logging: true, ringWarn: 'very good', alertSound: true, alertPhrases: [],
  ...ownDefaults(), pickGuild: !fs.existsSync(userFile),
  // A first install has nothing to catch up on; an update shows what changed, once.
  seenVersion: fs.existsSync(userFile) ? '' : VERSION,
  ...readJSON(userFile, {}),
};

let companion, appearance, supplies, money;
// The readers work straight on the saved data, so they are made again when the character changes.
function bind() {
  // Vicious Seizure hits the whole room, so a button saved with a target loses it.
  for (const b of user.attacks?.wizard || []) if (b.cmd === 'cast mvs on {t}') b.cmd = 'cast mvs';
  // Buttons saved before shield targets existed.
  for (const b of user.attacks?.wizard || []) if (b.cmd === 'tpa') b.cmd = 'tpa {s}';
  // A set still as it was first filled in, with nothing of your own in it, gets the fuller one.
  for (const [g, set] of Object.entries(defaultAttacks())) {
    const bare = [{ label: 'Attack', cmd: 'attack {t}' }, { label: 'Kill', cmd: 'kill {t}' }, { label: 'Stop', cmd: 'stop' }];
    if (g !== 'wizard' && JSON.stringify(user.attacks?.[g]) === JSON.stringify(bare)) user.attacks[g] = set;
  }
  user.companion = { ...defaultCompanion(), ...user.companion };
  companion = new Companion(user.companion);
  user.appearance = { look: {}, own: {}, ...user.appearance };
  appearance = new Appearance(user.appearance);
  supplies = new Supplies(user.containers);
  money = new Money(user.money, (name) => Object.keys(user.containers || {}).some((n) => n.toLowerCase() === name.toLowerCase()));
}
bind();

// {t} is replaced by the target. Outside the wizard set these are plain game commands.
function defaultAttacks() {
  const basic = () => [{ label: 'Attack', cmd: 'attack {t}' }, { label: 'Kill', cmd: 'kill {t}' }, { label: 'Stop', cmd: 'stop' }];
  const fighter = () => [{ label: 'Consider', cmd: 'consider {t}' }, ...basic(), { label: 'Loot corpse', cmd: 'get all from corpse' }, { label: 'Bury corpse', cmd: 'bury corpse' }];
  return {
    wizard: [
      { label: 'Fiery Gaze', cmd: 'cast pfg on {t}' },
      { label: 'Hypersonic', cmd: 'cast eha on {t}' },
      { label: 'Empyrean Spear', cmd: "cast Nargl'frob's Empyrean Spear on {t}" },
      { label: 'Vicious Seizure', cmd: 'cast mvs' },
      { label: 'Great Sucking', cmd: 'cast wgs on {t}' },
      { label: 'Flaming Rabbit', cmd: 'kof {t}' },
      { label: 'Orbit Disruptor', cmd: 'ffod' },
      { label: 'Shield (TPA)', cmd: 'tpa {s}' },
      { label: 'Draw weapons', cmd: 'dr1' },
      { label: 'Sheathe', cmd: 'sheathe1' },
      ...basic(),
    ],
    // A warrior has no spells of their own, but can shield from a scroll.
    witch: fighter(), warrior: [{ label: 'Shield (TPA scroll)', cmd: 'cast transcendent pneumatic alleviator from scroll on {s}' }, ...fighter()], thief: fighter(), assassin: fighter(), priest: fighter(),
  };
}

// The wizard's other spells. {s} is who to cast on, {x} is what (typed by you).
function defaultUtility() {
  return [
    { label: 'Float', cmd: "cast endorphin's Floating friend on {s}" },
    { label: 'Cover', cmd: "cast Chrenedict's Corporeal Covering on {s}" },
    { label: 'Guardian', cmd: 'cast grg on corpse of {x}' },
    { label: 'Dry', cmd: "cast Friddlefrod's Hydratic Extrusion on {s}" },
    { label: 'Light', cmd: "cast Master Glimer's Amazing Glowing Thing on {x}" },
    { label: 'Snack', cmd: "cast Wurphle's Midnight Snack with creating {x}" },
    { label: 'Nimbus (towel)', cmd: 'ni' },
    { label: 'Attune item', cmd: 'cast ahsb on {x}' },
  ];
}

const gear = new Gear();
let indexing = false;

// "i", then a look inside every container on you, a moment apart.
function indexAll() {
  if (indexing) return;
  user.gear = null;
  if (!command('i')) return;
  indexing = true;
  setTimeout(() => {
    if (!user.gear) { indexing = false; return note('Your inventory did not come back, so nothing was indexed.'); }
    const names = containersIn(user.gear);
    // Your own aliases, such as "llunch", open what has to be opened first.
    const own = user.checkCommands.filter((c) => c !== 'i' && !/^l /.test(c));
    const looks = [...own, ...names.filter((n) => !(own.includes('llunch') && /lunch sack/i.test(n))).map((n) => 'l ' + n)];
    const before = new Map(Object.entries(user.containers));
    looks.forEach((c, n) => setTimeout(() => command(c), n * 700));
    setTimeout(() => {
      indexing = false;
      // Bags you no longer have are dropped, so their contents stop counting.
      for (const name of Object.keys(user.containers)) if (!names.some((n) => n.toLowerCase() === name.toLowerCase())) delete user.containers[name];
      const unread = names.filter((n) => !user.containers[n] || user.containers[n] === before.get(n));
      saveUser();
      showUser();
      note(`Indexed ${names.length - unread.length} of ${names.length} containers.` + (unread.length ? ' Nothing was read from: ' + unread.join(', ') + '.' : ''));
    }, looks.length * 700 + 3000);
  }, 3000);
}

// What a button's spell needs: the game's own answer if we have it.
const needsOf = (cmd) => user.gameSpells?.[spellbook.spellFor(cmd)]?.needs ?? components.needs(cmd);

let asking = false;
function askComponents() {
  if (asking) return;
  const buttons = [...Object.values(user.attacks).flat(), ...user.utility];
  const names = [...new Set(buttons.map((b) => spellbook.spellFor(b.cmd)).filter(Boolean))];
  if (!names.length) return note('None of your buttons casts a spell this knows.');
  if (!command('components for ' + names[0])) return;
  asking = true;
  const before = new Map(Object.entries(user.gameSpells || {}));
  names.slice(1).forEach((n, i) => setTimeout(() => command('components for ' + n), (i + 1) * 1200));
  setTimeout(() => {
    asking = false;
    const unanswered = names.filter((n) => !user.gameSpells?.[n] || user.gameSpells[n] === before.get(n));
    note(`The game answered for ${names.length - unanswered.length} of ${names.length} spells.` + (unanswered.length ? ' No answer for: ' + unanswered.join(', ') + '.' : ''));
  }, names.length * 1200 + 3000);
}

// What the window needs to colour the spell buttons.
function userView() {
  // What is on you: the list that follows each get and put, or else the last listing read.
  const onYou = user.gear ? Object.values(user.gear).flat() : user.inventory;
  const texts = onYou.map((i) => (typeof i === 'string' ? i : i.name));
  const spells = {};
  for (const list of [...Object.values(user.attacks), user.utility]) {
    for (const b of list) {
      const needed = needsOf(b.cmd);
      if (needed?.length) spells[b.cmd] = { needed, missing: user.checked ? components.missing(needed, [...texts, ...supplies.contents()]) : null };
    }
  }
  const totals = supplies.totals(onYou).map((t) => ({ ...t,
    spells: [...user.attacks.wizard, ...user.utility].filter((b) => needsOf(b.cmd)?.includes(t.name)).map((b) => b.label) }));
  // The other characters' things are not sent to the window.
  return { ...user, others: undefined, spells, totals };
}
const showUser = () => broadcast({ t: 'user', user: userView() });

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) {
    if (e.code !== 'ENOENT') console.error('Could not read ' + file + ': ' + e.message);
    return fallback;
  }
}

function saveUser() {
  fs.writeFileSync(userFile + '.tmp', JSON.stringify(user, null, 2));
  fs.renameSync(userFile + '.tmp', userFile);
}

let world = null, mapProblem = null;
try { world = new WorldMap(config.quowDir); } catch (e) {
  mapProblem = 'Map not loaded: ' + e.message;
  console.error(mapProblem);
}

const state = { connected: false, secret: false, vitals: null, char: null, room: null, ascii: '', written: '', scene: { things: [], exits: [] } };
const scene = new Scene();
state.money = money.view();
const showMoney = () => { state.money = money.view(); broadcast({ t: 'state', state: { money: state.money } }); };
// A trial run with its own settings file keeps its log beside that file.
const logger = new Logger(process.env.DWC_USERDATA ? userFile + '.logs' : path.join(dataDir, 'logs'), () => user.logging);
const shields = new Shields();
const meter = new XpMeter();
state.shields = shields.view();
state.xp = meter.view();
const showShields = () => { state.shields = shields.view(); broadcast({ t: 'state', state: { shields: state.shields } }); };
const showXp = () => { state.xp = meter.view(); broadcast({ t: 'state', state: { xp: state.xp } }); };
const group = new Group();
state.group = group.view();
const party = new PartyShields();
state.party = [];
const myName = () => (state.char?.capname || '').split(' ')[0];
const tally = new GroupKills();
tally.keep(['You']);
state.tally = tally.view();
const showTally = () => { state.tally = tally.view(); broadcast({ t: 'state', state: { tally: state.tally } }); };
const showParty = () => {
  state.party = party.view(group.view().members, myName());
  broadcast({ t: 'state', state: { party: state.party } });
  tally.keep(['You', ...state.party.map((p) => p.name).filter((n) => n !== myName())], group.view().name);
  showTally();
};
const showGroup = () => { state.group = group.view(); broadcast({ t: 'state', state: { group: state.group } }); showParty(); };
function followCompanion(line) {
  let changed = companion.line(line, scene.view().things);
  // Remember where it was last seen.
  if (state.room?.name && scene.view().things.some((t) => companion.matches(t.name)) && user.companion.place !== state.room.name) {
    user.companion.place = state.room.name;
    changed = true;
  }
  if (changed) { user.companion.at = new Date().toLocaleTimeString(); saveUser(); showUser(); }
}
const showScene = () => { state.scene = scene.view(); broadcast({ t: 'state', state: { scene: state.scene } }); };
const scrollback = [];
const chat = [];
const clients = new Set();
const mud = new Telnet();
// "mxp": false in userdata.json leaves the game as it was.
mud.useMxp = user.mxp !== false;

const broadcast = (msg) => { for (const c of clients) c.send(msg); };
// The mail window's end of the mailer.
const mail = new Mail((line) => mud.send(line), () => broadcast({ t: 'mail', view: mail.view() }));

function output(chunk) {
  scrollback.push(chunk);
  if (scrollback.length > 1500) scrollback.shift();
  broadcast({ t: 'out', data: chunk });
}

const note = (msg) => output('\x1b[33m* ' + msg + '\x1b[0m\r\n');

// ---- game text ----
let partial = '';
let scan = null, scanTimer = null;
let listing = null, listingTimer = null;
let held = '', heldTimer = null;

// If the game does wrap a long sentence, put it back together before reading it.
function assemble(raw) {
  const { text: line, beside } = ungutter(raw);
  if (line === null) return;
  clearTimeout(heldTimer);
  // The skills list is wide and ends its lines in numbers, but each row stands alone.
  if (isSkillsRow(line)) { flushHeld(); return handleLine(line); }
  // So does each row of the completed quest list: run together, two names would read as one.
  if (quests.reading(user.quests)) { flushHeld(); return handleLine(line); }
  // Exit lists, channel lines and new prompts never continue the line before.
  if (held && /^(There (is|are) |\[|> |\([A-Z])/.test(line)) flushHeld();
  const whole = held ? held + ' ' + line.trim() : line;
  held = '';
  // Text beside the map is wrapped narrower, and an exit list can break anywhere.
  const unfinished = /^There (?:is|are) [\w-]+ obvious exits?:/.test(whole) ? !/\.\s*$/.test(whole)
    : line.length >= (beside ? 40 : 68) && !/^\s|[.!?:\]"')*]\s*$/.test(line);
  if (whole.length < 2000 && unfinished) {
    held = whole.trimEnd();
    heldTimer = setTimeout(flushHeld, 600);
    return;
  }
  handleLine(whole);
}

function flushHeld() {
  clearTimeout(heldTimer);
  const line = held;
  held = '';
  if (line) handleLine(line);
}

// The answer to "quests show" ends at the prompt, or failing that after a quiet spell. A pager
// waiting for a key is not the end.
let answerTimer = null;
function closeQuests() {
  clearTimeout(answerTimer);
  if (quests.end(user.quests)) { saveUser(); showUser(); }
}
function finishAnswer(quiet) {
  clearTimeout(answerTimer);
  answerTimer = setTimeout(() => { if (/--- MORE/.test(partial)) finishAnswer(quiet); else closeQuests(); }, quiet);
}

function finishListing() {
  if (!listing) return;
  if (listing.length || Object.keys(user.containers).length) {
    user.inventory = listing;
    user.checked = new Date().toLocaleTimeString();
    saveUser();
    note('Spell components checked.');
  } else note('No inventory listing was recognised.');
  listing = null;
  showUser();
}

const skills = new Skills((rows) => { user.skills = updateSkills(user.skills, rows, Date.now()); saveUser(); showUser(); });
let skillsTimer = null;

function handleLine(line) {
  // Wherever the mailer opens is a post office, whatever the room is called.
  if (/Discworld mailer system version/.test(line) && state.room?.id && !state.room.post) {
    user.postOffices = [...(user.postOffices || []), state.room.id].slice(-100);
    saveUser();
    state.room = { ...state.room, post: true };
    broadcast({ t: 'state', state: { room: state.room } });
  }
  const kind = text.chatKind(line);
  if (kind) {
    const entry = { kind, text: line.replace(/^> /, ''), time: Date.now() };
    chat.push(entry);
    if (chat.length > 500) chat.shift();
    broadcast({ t: 'chat', entry });
  }
  // People talking about dropping things must not set off an alert.
  if (group.line(line)) showGroup();
  if (!kind && tally.line(line)) showTally();
  if (!kind && shields.line(line)) showShields();
  if (!kind) {
    const seen = party.line(line, group.view().members, myName());
    // "group shields" also tells us who is in the group, including anyone who has not spoken.
    if (seen.found && group.add(seen.found)) showGroup();
    else if (seen.changed) showParty();
    if (seen.broke) broadcast({ t: 'alert', alert: { kind: 'minion', title: 'Skeleton shield broken', text: "Your skeleton warrior's magical shield has broken.", item: null } });
  }
  if (!kind && money.line(line, Date.now(), state.room)) { saveUser(); showMoney(); if (money.unsure) recount(); }
  if (!kind && quests.line(user.quests, line, Date.now(), state.room)) { saveUser(); showUser(); }
  if (quests.waiting(user.quests)) finishAnswer(2500);
  const lesson = !kind && learnt(user.skills, line);
  if (lesson) { user.skills = lesson; saveUser(); showUser(); }
  if (!kind && skills.line(line)) {
    // Nothing may follow the last row, so the list is also taken as finished after a short quiet.
    clearTimeout(skillsTimer);
    skillsTimer = setTimeout(() => { if (!skills.paging) skills.finish(); }, 1500);
  }
  if (!kind && scene.line(line)) showScene();
  if (scene.danger) {
    broadcast({ t: 'alert', alert: { kind: 'portal', title: 'WARNING: burning portal', text: `The ${scene.danger} will hurt you if you go through it.`, item: null } });
    scene.danger = null;
  }
  if (!kind) followCompanion(line);
  if (!kind && appearance.line(line)) { saveUser(); showUser(); }
  const counted = !kind && supplies.line(line);
  if (counted) { saveUser(); showUser(); }
  const told = !kind && spellbook.answer(line);
  if (told) { (user.gameSpells ||= {})[told.spell] = { needs: told.needs, at: new Date().toLocaleString() }; saveUser(); showUser(); }
  const mine = !kind && gear.line(line);
  if (mine) { user.gear = mine; saveUser(); showUser(); }
  else if (!kind && user.gear && follow(user.gear, line)) { saveUser(); showUser(); }
  const has = listing && !kind ? components.listing(line) : null;
  if (has) {
    // Container contents are counted above; keep only what is held or worn here.
    if (!counted) listing.push(has);
    clearTimeout(listingTimer);
    listingTimer = setTimeout(finishListing, 2500);
  }
  const alert = kind ? null : alerts.check(line, user.alertPhrases);
  if (alert) broadcast({ t: 'alert', alert });
  const ring = text.ringLine(line);
  if (!ring) return;
  if (scan) {
    scan.add(ring);
    clearTimeout(scanTimer);
    scanTimer = setTimeout(finishScan, 3000);
  } else {
    // A single condition check: update only when it is clear which ring it was.
    let same = user.rings.filter((r) => r.name === ring.name && r.type === ring.type);
    if (same.length > 1) same = same.filter((r) => r.slot === ring.slot);
    if (same.length === 1) { same[0].cond = ring.cond; saveUser(); showUser(); }
  }
}

function finishScan() {
  if (!scan) return;
  if (scan.rings.length) {
    user.rings = scan.rings;
    user.scanned = new Date().toLocaleString();
    saveUser();
    const bad = user.rings.filter((r) => r.cond !== 'excellent').length;
    note(`Ring scan: ${user.rings.length} found, ${bad} not in excellent condition.`);
  } else note('Ring scan found no rings; keeping the previous list.');
  scan = null;
  showUser();
}

const tidy = new Tidy();
let tidyTimer = null;

// The game's markup for clickable words is turned into plain text and marks before anything reads it.
const mxp = new Mxp((line) => mud.send(line));

mud.on('text', (raw) => {
  const chunk = mud.mxp ? mxp.feed(raw) : raw;
  if (!chunk) return;
  clearTimeout(tidyTimer);
  const shown = tidy.feed(chunk);
  if (shown) output(shown);
  // Nothing may follow the last row of a list being set out again.
  if (tidy.active || tidy.rest) tidyTimer = setTimeout(() => output(tidy.end()), 400);
  logger.text(chunk);
  // A letter being read is someone's writing, not things happening in the game.
  const reading = mail.reading;
  mail.feed(text.strip(chunk));
  if (reading || mail.reading) { partial = ''; return; }
  partial += chunk;
  const lines = partial.split('\n');
  partial = lines.pop().slice(-4000);
  for (const l of lines) assemble(text.strip(l));
});
mud.on('prompt', () => {
  logger.flush();
  const atPrompt = /^> *$/.test(text.strip(partial));
  partial = '';
  flushHeld();
  // The prompt itself is never read as a line, so a list or an answer is closed here.
  if (atPrompt) closeQuests();
});
mud.on('secret', (secret) => { state.secret = secret; broadcast({ t: 'state', state: { secret } }); });
mud.on('status', (connected) => {
  state.connected = connected;
  if (connected) mxp.reset();
  if (!connected) { clearTimeout(heldTimer); held = ''; group.clear(); party.clear(); showGroup(); scene.clear(); showScene(); state.room = null; state.vitals = null; clearTimeout(scanTimer); scan = null; }
  // Shields and the XP count start over with each connection.
  if (connected) { meter.reset(); shields.clear(); money.restart(); showXp(); showShields(); showMoney(); }
  note(connected ? `Connected to ${config.host}:${config.port}.` : 'Disconnected.');
  broadcast({ t: 'state', state: { connected, room: state.room, vitals: state.vitals } });
});
mud.on('problem', (m) => note('Connection problem: ' + m));

// Somebody has logged in: bring out their own buttons, ledger, rings and containers.
function play(name) {
  if (!switchTo(user, name, ownDefaults)) return;
  clearTimeout(scanTimer); clearTimeout(listingTimer); clearTimeout(skillsTimer);
  scan = null; listing = null; skills.clear();
  bind();
  saveUser();
  showMoney();
  showUser();
}

mud.on('gmcp', (msg) => {
  const space = msg.indexOf(' ');
  const name = (space < 0 ? msg : msg.slice(0, space)).toLowerCase();
  let data;
  try { data = JSON.parse(space < 0 ? 'null' : msg.slice(space + 1)); } catch { return; }
  if (data === null) return;
  const change = {};
  if (name === 'char.vitals') {
    change.vitals = data;
    if (meter.update(Number(data.xp ?? NaN))) showXp();
  }
  else if (name === 'char.info') { change.char = data; play(String(data.capname || '').split(' ')[0]); }
  else if (name === 'room.info') {
    if (data.identifier !== state.room?.id && scene.moved()) showScene();
    const here = world && data.identifier ? world.locate(data) : { id: data.identifier, map: null, name: data.name };
    const post = isPostOffice(world, data.identifier, data.name || here.name) || !!user.postOffices?.includes(data.identifier);
    change.room = { ...here, post, name: data.name || here.name, exits: world ? world.exitsFrom(data.identifier) : [], ...(world ? world.surroundings(data.identifier) : {}) };
  } else if (name === 'room.map') change.ascii = text.strip(String(data)).replace(/\x1b?MXP<.*?>/g, '');
  else if (name === 'room.writtenmap') change.written = text.strip(String(data));
  else return;
  Object.assign(state, change);
  broadcast({ t: 'state', state: change });
});

// Money moved and the game did not say how many coins: look in the purse, once for the lot.
let counting = null;
function recount() {
  money.unsure = false;
  counting ||= setTimeout(() => { counting = null; if (!mail.active) for (const line of ['i', 'money brief']) command(line); }, 1500);
}

// ---- requests from the window ----
function command(line) {
  if (mail.active) { note('Close the mail window first: the mailer would take that as one of its own commands.'); return false; }
  if (!mud.send(line)) { note('Not connected.'); return false; }
  logger.command(line, state.secret);
  return true;
}

// Discworld limits the length of an alias, so very long walks go in stages.
function walk(room) {
  if (!world || !state.room) return note('Your position is not known yet.');
  const steps = world.route(state.room.id, room);
  if (!steps) return note('No route known from here to there.');
  if (!steps.length) return note('You are already there.');
  let used = 'alias DwcRun '.length, n = 0;
  while (n < steps.length && used + steps[n].cmd.length + 1 <= 1700) used += steps[n++].cmd.length + 1;
  if (!command('alias DwcRun ' + steps.slice(0, n).map((s) => s.cmd).join(';'))) return;
  command('DwcRun');
  note(n < steps.length
    ? `Walking the first ${n} of ${steps.length} moves. Click the destination again when you stop.`
    : `Walking ${n} moves.`);
}

const str = (v, max = 400) => String(v ?? '').replace(/[\r\n]+/g, ' ').slice(0, max);

function handle(client, msg) {
  switch (msg.t) {
    case 'mail':
      if (msg.do === 'close') mail.close();
      else if (!mud.connected || state.secret) client.send({ t: 'mail', view: { ...mail.view(), error: 'Log in to the game first.' } });
      else if (msg.do === 'open') mail.open();
      else if (msg.do === 'read') mail.read(Number(msg.n));
      else if (msg.do === 'mark') mail.mark(Number(msg.n), !!msg.deleted);
      else if (msg.do === 'folder') mail.change(str(msg.name, 60));
      else if (msg.do === 'send') mail.write({ to: str(msg.to, 200), subject: str(msg.subject, 70), body: String(msg.body ?? '').slice(0, 8000) });
      break;
    case 'quest': {
      const id = Number(msg.id);
      if (msg.do === 'score') { command('score'); break; }
      if (msg.do === 'list') { if (command('quests list completed')) command('quests list uncompleted'); break; }
      if (msg.do === 'show') {
        const name = str(msg.name, 60), kind = str(msg.kind, 10);
        closeQuests();
        const cmd = quests.question(user.quests, name, kind);
        if (cmd && command(cmd)) { quests.ask(user.quests, name, kind); finishAnswer(10000); }
        break;
      }
      if (msg.do === 'note') quests.addNote(user.quests, str(msg.text, 300), state.room, Date.now());
      else if (msg.do === 'solved') quests.setNote(user.quests, id, msg.solved);
      else if (msg.do === 'remove') quests.removeNote(user.quests, id);
      else if (msg.do === 'logs') {
        const found = quests.fromLogs(user.quests, logger.dir);
        note(found ? `Added ${found} completed quest${found === 1 ? '' : 's'} from your logs.` : 'No other completed quests found in your logs.');
      } else break;
      saveUser();
      showUser();
      break;
    }
    case 'seennews': user.seenVersion = VERSION; saveUser(); break;
    case 'connect': mud.connect(config.host, config.port); break;
    case 'disconnect': mud.close(); break;
    case 'input': {
      const line = str(msg.line, 2000);
      if (!state.secret && mud.connected) output('\x1b[36m> ' + line + '\x1b[0m\r\n');
      command(line);
      // Typed travel cannot be held back, but it can still say so.
      if (!state.secret && line.startsWith(user.ringCommand + ' ')) {
        const worry = ringWorry(user.rings, line.slice(user.ringCommand.length + 1), user.ringWarn);
        if (worry) note(`Careful: that ring is in ${worry} condition.`);
      }
      break;
    }
    case 'walk': walk(str(msg.room)); break;
    case 'stop': command('stop'); break;
    case 'route': {
      const steps = world && state.room ? world.route(state.room.id, str(msg.room)) : null;
      client.send({ t: 'route', room: msg.room, steps });
      break;
    }
    case 'search':
      client.send({ t: 'search', q: msg.q, shops: !!msg.shops, results: world && str(msg.q).length > 1 ? world.search(str(msg.q), state.room?.id, undefined, !!msg.shops) : [] });
      break;
    case 'scan':
      clearTimeout(scanTimer);
      scan = new text.RingScan();
      if (command(user.scanCommand)) scanTimer = setTimeout(finishScan, 15000);
      else scan = null;
      break;
    case 'indexall': indexAll(); break;
    case 'askspells': askComponents(); break;
    case 'check':
      clearTimeout(listingTimer);
      listing = [];
      if (user.checkCommands.map(command).every(Boolean)) listingTimer = setTimeout(finishListing, 8000);
      else listing = null;
      break;
    case 'groupadd': { const n = str(msg.name, 30).trim(); if (n && group.add(n)) showGroup(); break; }
    case 'groupremove': party.dismiss(str(msg.name, 30)); if (group.members.delete(str(msg.name, 30))) showGroup(); else showParty(); break;
    case 'xpreset': { const xp = meter.last; meter.reset(); if (xp !== null) meter.update(xp); showXp(); break; }
    case 'ring': {
      const name = str(msg.name, 60), worry = !msg.sure && ringWorry(user.rings, name, user.ringWarn);
      // A worn ring is not used until you say so.
      if (worry) client.send({ t: 'ringwarn', name, cond: worry });
      else command(user.ringCommand + ' ' + name);
      break;
    }
    case 'settings':
      if (typeof msg.ringCommand === 'string' && msg.ringCommand.trim()) user.ringCommand = str(msg.ringCommand, 40).trim();
      if (Array.isArray(msg.favourites)) user.favourites = msg.favourites.slice(0, 40).map((f) => str(f, 60));
      // Where you have filed a ring. Kept by its name, so a new scan leaves it where you put it.
      if (typeof msg.ringRegion?.name === 'string') {
        const name = str(msg.ringRegion.name, 60).toLowerCase(), region = str(msg.ringRegion.region, 30).trim();
        if (region) user.ringRegions[name] = region; else delete user.ringRegions[name];
      }
      if (Array.isArray(msg.buttons)) user.buttons = msg.buttons.slice(0, 60).map((b) => ({ label: str(b.label, 40), cmd: str(b.cmd, 300) }));
      if (msg.bookmarks && typeof msg.bookmarks === 'object') user.bookmarks = msg.bookmarks;
      if (Object.hasOwn(user.attacks, msg.guild)) { user.guild = msg.guild; user.pickGuild = false; }
      if (Array.isArray(msg.attacks)) {
        user.attacks[user.guild] = msg.attacks.slice(0, 40).map((b) => ({ label: str(b.label, 40), cmd: str(b.cmd, 300) }));
      }
      if (Array.isArray(msg.utility)) user.utility = msg.utility.slice(0, 40).map((b) => ({ label: str(b.label, 40), cmd: str(b.cmd, 300) }));
      if (typeof msg.companionWord === 'string') {
        const word = str(msg.companionWord, 30).trim().toLowerCase();
        // A different companion starts with a clean sheet.
        if (word && word !== user.companion.word) Object.assign(user.companion, { word, name: '', condition: '', carrying: null, purse: '', place: '' });
      }
      if (Array.isArray(msg.numpad)) user.numpad = msg.numpad.slice(0, 20).map((b) => ({ label: str(b.label, 2), cmd: str(b.cmd, 300) }));
      if (typeof msg.numpadOn === 'boolean') user.numpadOn = msg.numpadOn;
      if (Array.isArray(msg.taxiCommands)) user.taxi = msg.taxiCommands.slice(0, 20).map((b) => ({ label: str(b.label, 40), cmd: str(b.cmd, 300) }));
      if (Array.isArray(msg.companionCommands)) user.companion.commands = msg.companionCommands.slice(0, 20).map((b) => ({ label: str(b.label, 40), cmd: str(b.cmd, 300) }));
      // Choices from the customizer; an empty value goes back to the description.
      if (msg.own && typeof msg.own === 'object') {
        for (const [key, value] of Object.entries(msg.own).slice(0, 40)) {
          if (!/^[a-z][A-Za-z]{1,20}$/.test(key)) continue;
          if (value) user.appearance.own[key] = str(value, 20); else delete user.appearance.own[key];
        }
      }
      if (typeof msg.recoverCommand === 'string') user.recoverCommand = str(msg.recoverCommand, 200).trim();
      if (Array.isArray(msg.checkCommands)) user.checkCommands = msg.checkCommands.slice(0, 10).map((c) => str(c, 100).trim()).filter(Boolean);
      if (typeof msg.alertSound === 'boolean') user.alertSound = msg.alertSound;
      if (typeof msg.tellAlert === 'boolean') user.tellAlert = msg.tellAlert;
      if (typeof msg.logging === 'boolean') user.logging = msg.logging;
      if (['very good', 'good', 'fairly good', 'decent', 'off'].includes(msg.ringWarn)) user.ringWarn = msg.ringWarn;
      if (Number.isFinite(msg.hpWarn)) user.hpWarn = Math.max(0, Math.min(99, Math.round(msg.hpWarn)));
      if (Array.isArray(msg.alertPhrases)) user.alertPhrases = msg.alertPhrases.slice(0, 40).map((p) => str(p, 200).trim()).filter(Boolean);
      saveUser();
      showUser();
      break;
  }
}

// ---- local web server ----
const allowedHosts = () => [`127.0.0.1:${config.listen}`, `localhost:${config.listen}`];
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.wav': 'audio/wav' };

// What the text window borrows from this computer to look and sound as MUSHclient did.
let fixedsys;
function fixedsysFont() {
  if (fixedsys === undefined) {
    try { fixedsys = winfont.fromFon(path.join(process.env.SystemRoot || 'C:\\Windows', 'Fonts', 'vgafix.fon')); }
    catch { fixedsys = null; }
  }
  return fixedsys;
}

function sendFile(res, file) {
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  if (!allowedHosts().includes(req.headers.host)) { res.writeHead(403); return res.end(); }
  const url = new URL(req.url, 'http://x');
  const api = url.pathname.match(/^\/api\/map\/(\d+)$/);
  if (api) {
    const data = world && world.mapData(+api[1]);
    res.writeHead(data ? 200 : 404, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(data));
  }
  const one = url.pathname.match(/^\/api\/room\/(\w+)$/);
  if (one) {
    const data = world && world.details(one[1]);
    res.writeHead(data ? 200 : 404, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(data));
  }
  if (url.pathname === '/font/fixedsys.ttf') {
    const font = fixedsysFont();
    res.writeHead(font ? 200 : 404, { 'Content-Type': 'font/ttf', 'Cache-Control': 'no-cache' });
    return res.end(font || '');
  }
  // The two sounds the MUSHclient triggers played, from Quow's folder.
  const sound = url.pathname.match(/^\/sound\/(swoosh|incoming)\.wav$/);
  if (sound) return sendFile(res, path.join(config.quowDir, 'maps', sound[1] + '.wav'));
  const img = url.pathname.match(/^\/maps\/([\w-]+\.png)$/);
  if (img && world) return sendFile(res, path.join(world.dir, img[1]));
  const file = { '/': 'index.html', '/app.js': 'app.js', '/scene.js': 'scene.js', '/avatar.js': 'avatar.js', '/icons.js': 'icons.js', '/art.js': 'art.js', '/figures.js': 'figures.js', '/scenery.js': 'scenery.js', '/mapstyle.js': 'mapstyle.js', '/warp.js': 'warp.js', '/worldart.js': 'worldart.js', '/farlands.js': 'farlands.js', '/cursors.js': 'cursors.js', '/style.css': 'style.css', '/icon.svg': 'icon.svg' }[url.pathname];
  if (file) return sendFile(res, path.join(root, 'public', file));
  res.writeHead(404); res.end('Not found');
});

let idleTimer = null;
server.on('upgrade', (req, socket) => {
  // Only this program's own page may control the character.
  const hosts = allowedHosts();
  if (!hosts.includes(req.headers.host) || !hosts.map((h) => 'http://' + h).includes(req.headers.origin)) return socket.destroy();
  const client = ws.accept(req, socket);
  if (!client) return;
  clearTimeout(idleTimer);
  clients.add(client);
  client.onmessage = (m) => handle(client, m);
  client.onclose = () => {
    clients.delete(client);
    // Do not leave the character sitting in the mailer with no window to get out from.
    if (!clients.size && mail.active) mail.close();
    // Closing the window ends the session, after a grace period for reloads.
    if (!clients.size && !process.env.DWC_STAY) idleTimer = setTimeout(() => { mud.close(); process.exit(0); }, 60000);
  };
  client.send({
    t: 'hello', categories: CATEGORIES, state, user: userView(), mail: mail.view(), chat,
    news: whatsnew.since(user.seenVersion, VERSION), notes: whatsnew.upTo(VERSION), scrollback: scrollback.join(''), problem: mapProblem,
    maps: world ? [...world.maps.values()] : [],
  });
});

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `The client already seems to be running: http://127.0.0.1:${config.listen}` : e.message);
  process.exit(1);
});

server.listen(config.listen, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${config.listen}`;
  console.log('Discworld client running at ' + url);
  if (process.argv.includes('--window')) openWindow(url);
});

function openWindow(url) {
  const edge = ['ProgramFiles(x86)', 'ProgramFiles']
    .map((v) => process.env[v] && path.join(process.env[v], 'Microsoft', 'Edge', 'Application', 'msedge.exe'))
    .find((p) => p && fs.existsSync(p));
  const child = edge
    ? spawn(edge, ['--app=' + url], { detached: true, stdio: 'ignore' })
    : spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' });
  child.unref();
}
