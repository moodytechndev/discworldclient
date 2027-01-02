'use strict';
const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

let socket, user = null, maps = [], state = {};
// Sending a command takes the game text to its end, however far back you had scrolled.
// Text never yet drawn has only a guessed height, so the end is looked for again once it has been.
const toEnd = () => {
  const out = $('#output'), go = () => { out.scrollTop = out.scrollHeight; };
  go();
  requestAnimationFrame(() => { go(); requestAnimationFrame(go); });
};
const send = (msg) => {
  if (socket?.readyState !== 1) return;
  socket.send(JSON.stringify(msg));
  // The bank names a sum, not the coins you were handed, and a craftsman takes payment without a
  // word. So after your own withdraw, deposit or "say collect" you look in the purse again:
  // "i" lists the coins and "money brief" adds them up.
  if (msg.t === 'input' && !state.secret) {
    const recount = () => {
      if (socket.readyState === 1) for (const line of ['i', 'money brief']) socket.send(JSON.stringify({ t: 'input', line }));
    };
    if (/^\s*(?:withdraw|deposit)\s+\S/i.test(msg.line)) recount();
    // A moment later: the money is taken when they come back with what you ordered.
    else if (/^\s*(?:say\s|').*\bcollect\b/i.test(msg.line)) setTimeout(recount, 6000);
  }
  if (['input', 'walk', 'check'].includes(msg.t)) toEnd();
};

// ---------------- connection to the local program ----------------
// Not called open(): that would replace window.open, which the Pop out buttons use.
function connectLocal() {
  socket = new WebSocket(`ws://${location.host}/ws`);
  socket.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.t === 'hello') hello(m);
    else if (m.t === 'out') { const plain = m.data.replace(LINK_MARKS, ''); write(m.data); heard(plain); watchFights(plain); watchSight(plain); watchPlayers(plain); watchAliases(plain); watchOffers(plain); }
    else if (m.t === 'state') apply(m.state);
    else if (m.t === 'chat') { addChat(m.entry); tellAlert(m.entry); }
    else if (m.t === 'user') { user = m.user; drawUser(); }
    else if (m.t === 'route') showRoute(m);
    else if (m.t === 'search') showResults(m);
    else if (m.t === 'alert') showAlert(m.alert);
    else if (m.t === 'mail') showMail(m.view);
    else if (m.t === 'ringwarn') showAlert({ kind: 'ring', title: 'Worn ring', text: `The ${m.name} ring is in ${m.cond} condition.`, item: null, name: m.name });
  };
  socket.onclose = () => {
    $('#status').textContent = 'Client program not running';
    setTimeout(connectLocal, 2000);
  };
}

// The map list by part of the Disc, using Quow's map numbers. The first of each group leads it and
// the rest go by name; a map not listed here is put under "Elsewhere".
const MAP_GROUPS = [
  ['Ankh-Morpork', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 47, 51, 61]],
  ['Sto Plains', [45, 29, 39, 40, 41, 42, 43, 57, 65]],
  ['Ramtops and Lancre', [38, 32, 44, 54, 55, 59]],
  ['Überwald', [46, 15, 34]],
  ['Klatch, Djelibeybi and Ephebe', [31, 23, 24, 25, 26, 30, 48, 58, 60]],
  ['Genua', [27, 28, 33]],
  ['Bes Pelargic', [17, 18, 19, 20, 52]],
];
function mapOptions(maps) {
  const option = (m) => el('option', { value: m.id, textContent: m.name });
  const sortName = (m) => m.name.replace(/^(?:AM|BP) /, '');
  const byName = (a, b) => sortName(a).localeCompare(sortName(b));
  // Map 99, Quow's whole Disc picture, is not offered: the world map is drawn from it.
  const left = new Map(maps.filter((m) => m.id !== 99).map((m) => [m.id, m]));
  const group = (label, list) => (list.length ? [el('optgroup', { label }, ...list.map(option))] : []);
  const groups = MAP_GROUPS.flatMap(([label, ids]) => {
    const found = ids.map((id) => left.get(id)).filter(Boolean);
    // A city's buildings are listed with it.
    found.push(...[...left.values()].filter((m) => ids.includes(m.city)));
    for (const m of found) left.delete(m.id);
    const lead = found[0]?.id === ids[0] ? found.shift() : null;
    return group(label, [...(lead ? [lead] : []), ...found.sort(byName)]);
  });
  return [option({ id: 0, name: 'World map' }), 
    ...groups, ...group('Elsewhere', [...left.values()].sort(byName))];
}

function hello(m) {
  user = m.user; maps = m.maps;
  $('#category').replaceChildren($('#category').options[0], el('option', { value: 'All shops', textContent: 'All shops' }), ...m.categories.map((c) => el('option', { value: c, textContent: c })));
  $('#output').textContent = ''; $('#chat').textContent = ''; fight = [];
  const sel = $('#mapselect');
  sel.replaceChildren(...mapOptions(maps));
  write(m.scrollback);
  // The list of players is rebuilt from what has been said since the client started.
  players.clear(); halfNotice = ''; who = null; wholeList = false;
  watchPlayers(m.scrollback, false);
  drawPlayers();
  m.chat.forEach(addChat);
  if (m.problem) write('\x1b[31m' + m.problem + '\x1b[0m\n');
  apply(m.state);
  drawUser();
  if (m.mail) showMail(m.mail);
  notes = m.notes || [];
  if (m.news?.length && !solo && !$('#news').open) showNews(m.news);
  // If the mailer is still open with no window on it, bring the window back so you can get out.
  if (m.mail?.open && !m.mail.busy && !$('#mail').open && !solo) $('#mail').showModal();
  if (!view.data && maps.length && !solo) loadMap(0);
}

function apply(change) {
  Object.assign(state, change);
  if ('connected' in change) {
    $('#status').textContent = state.connected ? 'Connected' : 'Not connected';
    $('#connect').textContent = state.connected ? 'Disconnect' : 'Connect';
  }
  if ('secret' in change) {
    const i = $('#input');
    i.type = state.secret ? 'password' : 'text';
    i.value = '';
    i.placeholder = state.secret ? 'Password (hidden, never saved)' : 'Type a command';
  }
  if ('vitals' in change) vitals(state.vitals);
  if ('shields' in change) drawShields();
  if ('xp' in change) drawXp();
  if ('money' in change) drawMoney();
  if ('char' in change && state.char) { $('#who').textContent = state.char.capname || ''; bookTitle(); }
  if ('room' in change) {
    if (state.room?.id !== apply.room) { apply.room = state.room?.id; movedAt = Date.now(); nearby = []; }
    Scene.setRoom(state.room); room();
    $('#openmail').hidden = !state.room?.post;
  }
  if ('written' in change) writtenAt = Date.now();
  // The room and its written map arrive one after the other, in either order.
  if ('room' in change || 'written' in change) { clearTimeout(nearTimer); nearTimer = setTimeout(findNearby, 150); }
  if ('room' in change) setTimeout(surroundings, 50);
  // What was seen in the last room stays there.
  if ('room' in change) for (const [name, seen] of fights) if (Date.now() - seen.at > 1500) fights.delete(name);
  if ('room' in change || 'scene' in change || 'party' in change) setTimeout(showFights, 0);
  if ('scene' in change) { Scene.set(state.scene); drawShield(); drawCompanion(); drawByRoom(); }
  if ('group' in change) { drawGroup(); drawShield(); }
  if ('party' in change || 'group' in change) drawParty();
  if ('ascii' in change) $('#ascii').textContent = state.ascii.replace(/\\n/g, '\n');
  if ('written' in change) $('#written').textContent = state.written;
}

function vitals(v) {
  const bar = (cls, value, max, label) => {
    const b = $('.bar.' + cls);
    b.querySelector('i').style.width = max > 0 ? Math.max(0, Math.min(100, value / max * 100)) + '%' : '0';
    b.querySelector('b').textContent = label;
  };
  bar('hp', v?.hp, v?.maxhp, v ? `HP ${v.hp} / ${v.maxhp}` : 'HP');
  // Health runs from red when there is none, through amber, to green when full.
  const share = v?.maxhp > 0 ? Math.max(0, Math.min(1, v.hp / v.maxhp)) : 1;
  $('.bar.hp i').style.background = `hsl(${Math.round(share * 120)}, 62%, 36%)`;
  bar('gp', v?.gp, v?.maxgp, v ? `GP ${v.gp} / ${v.maxgp}` : 'GP');
  bar('burden', v?.burden, 100, v?.burden != null ? `Burden ${v.burden}%` : 'Burden');
  drawXp();
  healthCheck(v);
}

// ---------------- health, tells, shields and experience ----------------
let low = false;
function healthCheck(v) {
  const limit = user?.hpWarn || 0;
  const now = limit > 0 && v?.maxhp > 0 && v.hp / v.maxhp * 100 < limit;
  $('.bar.hp').classList.toggle('low', now);
  // Warn on the way down only, not at every update while low.
  if (now && !low) showAlert({ kind: 'health', title: 'LOW HEALTH', text: `HP ${v.hp} of ${v.maxhp}`, item: null });
  low = now;
}

function tellAlert(e) {
  if (!user?.tellAlert || e.kind !== 'tell' || e.text.startsWith('You ')) return;
  showAlert({ kind: 'tell', title: 'Tell', text: e.text, item: null });
}

const ago = (since) => {
  const minutes = Math.floor((Date.now() - since) / 60000);
  return minutes < 1 ? 'just now' : minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};
// Filled green is up, red is down, dashed is not known yet.
const chip = (name, up, detail) => el('span', { className: 'chip ' + (up ? 'up' : up === false ? 'down' : 'unknown'),
  title: up ? `${name} is up` : up === false ? `${name} is down` : `${name}: not seen yet. Press the check button.`,
  textContent: up ? `✔ ${name} ON${detail ? ' · ' + detail : ''}` : up === false ? `✖ ${name} OFF` : `${name} ?` });
// A row for each of the others in your group.
// Health and guild points as the game last worded them, filled roughly to match.
function vital(p, label, v) {
  if (!v) return [];
  const level = label === 'GP' ? ' gp' : v.pct <= 30 ? ' low' : v.pct <= 60 ? ' mid' : '';
  return [el('span', { className: 'vital' + level, title: `${p.name}: ${label} ${v.word}, checked ${ago(p.checked).replace(/(min)$/, '$1 ago')}. "Check party" asks again.` },
    el('i', { style: `width: ${v.pct}%` }), el('b', { textContent: `${label} ${v.word}` }))];
}
function drawParty() {
  const party = state.party || [], box = $('#party');
  box.hidden = !party.length;
  box.replaceChildren(...party.map((p) => el('div', {}, el('b', { textContent: p.name }),
    ...vital(p, 'HP', p.health), ...vital(p, 'GP', p.points),
    // With bars to show, the shields go on a line of their own under them.
    ...(p.health ? [el('span', { className: 'under' })] : []),
    chip('Impact', p.impact.up, p.impact.note), chip('Skin', p.skin.up),
    // The rest only when there is something to show, to keep the row short.
    ...(p.holy.up ? [chip('Holy', true)] : []), ...p.floating.map((f) => chip('Floating', true, f.name)),
    ...(p.fading ? [el('span', { className: 'chip down', title: 'Your hold on it is slipping', textContent: 'Control weakening' })] : []),
    el('button', { textContent: '×', title: 'Remove ' + p.name + ' from the list', onclick: () => send({ t: 'groupremove', name: p.name }) }))));
}
function drawShields() {
  const s = state.shields;
  if (!s) return;
  // Only the impact shield's glow is worth adding: it says how strong it still is.
  const about = (x) => x.note || '';
  $('#shields').replaceChildren(
    el('button', { textContent: 'Check shields', title: 'Sends "shields"', onclick: () => send({ t: 'input', line: 'shields' }) }),
    chip('Impact', s.impact.up, about(s.impact)), chip('Skin', s.skin.up),
    // A wizard rarely has a holy shield, so its place shows only while one is up.
    ...(user?.guild === 'wizard' && !s.holy.up ? [] : [chip('Holy', s.holy.up)]),
    ...(s.floating.length ? s.floating.map((f) => chip('Floating', true, f.name))
      : [chip('Floating', s.floatKnown ? false : null)]));
}

// Experience earned this session as a line, with the numbers written inside it.
function drawXp() {
  const x = state.xp, button = $('#xpgraph');
  button.hidden = !x?.since;
  if (button.hidden) return;
  const canvas = button.firstElementChild, ratio = window.devicePixelRatio || 1;
  const w = 320, h = 30, now = Date.now(), hours = (now - x.since) / 3600000;
  canvas.width = w * ratio; canvas.height = h * ratio;
  const g = canvas.getContext('2d');
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  // Steps, because experience arrives in lumps: flat until the next one.
  const top = Math.max(x.earned, 1), span = Math.max(now - x.since, 60000);
  const px = (t) => ((t - x.since) / span) * w, py = (n) => h - 2 - (n / top) * (h - 6);
  g.beginPath();
  let last = 0;
  g.moveTo(0, py(0));
  for (const [t, n] of x.points || []) { g.lineTo(px(t), py(last)); g.lineTo(px(t), py(n)); last = n; }
  g.lineTo(px(now), py(last));
  g.strokeStyle = '#6fcf6f'; g.lineWidth = 2; g.stroke();
  g.lineTo(px(now), h); g.lineTo(0, h); g.closePath();
  g.fillStyle = 'rgba(111,207,111,.22)'; g.fill();
  const total = state.vitals?.xp != null ? `XP ${Number(state.vitals.xp).toLocaleString()}  ·  ` : '';
  // A rate means nothing in the first minute.
  const rate = hours >= 1 / 60 ? `  ·  ${Math.round(x.earned / hours).toLocaleString()}/h` : '';
  const text = `${total}+${x.earned.toLocaleString()}${rate}`;
  g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = 'rgba(10,12,16,.9)'; g.strokeText(text, w / 2, h / 2, w - 8);
  g.fillStyle = '#fff'; g.fillText(text, w / 2, h / 2, w - 8);
  button.title = `Experience earned over ${ago(x.since).replace('just now', 'the last minute')}. Click to start again, right-click for group kills.`;
}
$('#xpgraph').onclick = () => send({ t: 'xpreset' });
$('#xpgraph').addEventListener('contextmenu', (ev) => {
  ev.preventDefault();
  closeMenu();
  const rows = (state.tally || []).map(({ name, kills, since }) => {
    const hours = (Date.now() - since) / 3600000;
    const rate = hours >= 1 / 60 ? ` · ${Math.round(kills / hours)}/h` : '';
    return el('div', { textContent: `${name}: ${kills} ${kills === 1 ? 'kill' : 'kills'}${rate} · ${ago(since)}` });
  });
  menu = el('div', { className: 'menu tally' }, el('b', { textContent: state.group?.members?.length ? 'Group kills since joining' : 'Your kills' }), ...rows,
    el('small', { textContent: 'Counts the kills you see. The game does not tell you others\u2019 experience.' }));
  document.body.append(menu);
  const size = menu.getBoundingClientRect();
  menu.style.left = Math.max(4, Math.min(ev.clientX, window.innerWidth - size.width - 4)) + 'px';
  menu.style.top = Math.max(4, Math.min(ev.clientY, window.innerHeight - size.height - 4)) + 'px';
});
setInterval(() => { drawShields(); drawXp(); }, 15000);

// ---------------- game text with ANSI colour ----------------
const BASE = ['#3b3f4c', '#d0605e', '#6cbf6c', '#d6b34a', '#5b8ee0', '#b878d6', '#4fc0c6', '#c9ccd6',
  '#6b7183', '#ff8380', '#94e594', '#ffd866', '#85b0ff', '#dc9cff', '#7ce8ee', '#ffffff'];
function colour256(n) {
  if (n < 16) return BASE[n];
  if (n > 231) { const g = 8 + (n - 232) * 10; return `rgb(${g},${g},${g})`; }
  n -= 16;
  const f = (x) => x ? 55 + x * 40 : 0;
  return `rgb(${f(Math.floor(n / 36))},${f(Math.floor(n / 6) % 6)},${f(n % 6)})`;
}

let style = { fg: null, bg: null, bold: false }, pending = '';
function sgr(codes) {
  const c = codes === '' ? [0] : codes.split(';').map(Number);
  for (let i = 0; i < c.length; i++) {
    const n = c[i];
    if (n === 0) style = { fg: null, bg: null, bold: false };
    else if (n === 1) style.bold = true;
    else if (n === 22) style.bold = false;
    else if (n >= 30 && n <= 37) style.fg = n - 30;
    else if (n >= 90 && n <= 97) style.fg = n - 82;
    else if (n >= 40 && n <= 47) style.bg = n - 40;
    else if (n === 39) style.fg = null;
    else if (n === 49) style.bg = null;
    else if (n === 38 || n === 48) {
      const key = n === 38 ? 'fg' : 'bg';
      if (c[i + 1] === 5) { style[key] = colour256(c[i + 2] || 0); i += 2; }
      else if (c[i + 1] === 2) { style[key] = `rgb(${c[i + 2]},${c[i + 3]},${c[i + 4]})`; i += 4; }
    }
  }
}
// The sixteen colours are named in the style sheet, so changing the look repaints what is already there.
const css = (v, bold) => { if (typeof v !== 'number') return v; const n = bold && v < 8 ? v + 8 : v; return `var(--ansi${n}, ${BASE[n]})`; };

// ---------------- the look and sounds brought over from MUSHclient ----------------
// The look is there for the asking; the client's own is what you get.
const mushLook = () => localStorage.getItem('mushlook') === '1';
const setLook = (on) => { localStorage.setItem('mushlook', on ? '1' : '0'); document.body.classList.toggle('mush', on); toEnd(); };
document.body.classList.toggle('mush', mushLook());
// Its two sound triggers. Only fresh text is listened to, never what is replayed on opening the page.
const TRIGGERS = [[/^You kill\b/, 'swoosh'], [/says to you/, 'incoming']];
// ---- who is about ----
// "qwho" gives everyone on; the game's own "[Name enters Discworld]" notices keep it up to date.
const NOTICE = /^(?:> )*\[([A-Za-z][A-Za-z' -]{0,30}?) (enters|leaves) Discworld(?: --[^\]]*)?\]$/;
const players = new Map();
let halfNotice = '';
// A section of "qwho" ("47 Players: Ann bob ..."), and the total that ends it.
const WHOLINE = /^\d+ (Creators?|Play ?testers?|Friends?|Players?|Liaisons?): (.+)$/;
const WHOEND = /^\d+ Players?, \d+ Total$/;
const NAMES = /^(?:[A-Za-z][A-Za-z'-]*(?:\([A-Z]+\))?(?: |$))+$/;
let who = null, wholeList = false;
// Somebody who has just come in is shown blue for a while, and still is after a refresh.
const FRESH = 5 * 60000;
const isFresh = (p) => p.on && p.at > 0 && Date.now() - p.at < FRESH;
let arrived = {};
try { arrived = JSON.parse(sessionStorage.getItem('arrived')) || {}; } catch { /* nothing kept */ }
function justArrived(key) {
  arrived = Object.fromEntries(Object.entries(arrived).filter(([, at]) => Date.now() - at < FRESH));
  arrived[key] = Date.now();
  sessionStorage.setItem('arrived', JSON.stringify(arrived));
  setTimeout(drawPlayers, FRESH + 500);
}
function whoLine(line) {
  const section = WHOLINE.exec(line);
  const names = section ? section[2] : who && NAMES.test(line) ? line : null;
  if (names) {
    if (section && !who) who = [];
    const kind = section ? section[1].replace(/s$/, '').replace(' ', '').toLowerCase() : who[who.length - 1]?.kind;
    for (const word of names.split(/\s+/).filter(Boolean)) who.push({ name: word.replace(/\(.*$/, ''), kind });
    return false;
  }
  if (!who) return false;
  const found = who, done = WHOEND.test(line);
  who = null;
  if (!done) return false;
  const before = new Map(players);
  for (const [key, p] of players) if (p.on) players.delete(key);
  for (const p of found) {
    const key = p.name.toLowerCase(), had = before.get(key);
    players.set(key, { name: p.name, kind: p.kind, on: true, at: had?.on ? had.at : 0 });
  }
  wholeList = true;
  return true;
}
function watchPlayers(data, live = true) {
  const lines = (halfNotice + data).split('\n');
  halfNotice = lines.pop().slice(-200);
  let changed = false;
  for (const raw of lines) {
    if (raw.startsWith('\x1b[36m> ')) continue;
    const line = raw.replace(/\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07]*\x07|[\r\x07]/g, '').replace(/^(?:> )+/, '').trim();
    if (!line) continue;
    if (whoLine(line)) changed = true;
    const m = NOTICE.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase(), kind = players.get(key)?.kind;
    players.delete(key);
    const on = m[2] === 'enters';
    if (live && on) justArrived(key);
    // Old lines being read again keep the time noted when they first came.
    players.set(key, { name: m[1], kind, on, at: live ? Date.now() : on && Date.now() - arrived[key] < FRESH ? arrived[key] : 0 });
    if (!live && on && players.get(key).at) setTimeout(drawPlayers, players.get(key).at + FRESH + 500 - Date.now());
    changed = true;
  }
  if (changed) drawPlayers();
}
// The list folds away to its heading, and stays that way until opened again.
let playersFolded = localStorage.getItem('playersfolded') === '1';
function foldPlayers() {
  playersFolded = !playersFolded;
  localStorage.setItem('playersfolded', playersFolded ? '1' : '0');
  drawPlayers();
}
function drawPlayers() {
  const all = [...players.values()];
  const on = all.filter((p) => p.on).sort((a, b) => a.name.localeCompare(b.name));
  const gone = all.filter((p) => !p.on).reverse().slice(0, 8);
  const time = (p) => (p.at ? ' at ' + new Date(p.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '');
  const chip = (p) => el('button', {
    textContent: p.name, className: [p.on ? '' : 'gone', p.kind || '', isFresh(p) ? 'fresh' : ''].filter(Boolean).join(' '),
    title: `${p.on ? 'Arrived' : 'Left'}${time(p)}. Click to tell or remote; nothing is sent until you press Enter.`,
    onclick: (ev) => playerMenu(ev.currentTarget, p.name),
  });
  $('#players').replaceChildren(
    el('h4', {}, el('span', { className: 'fold', title: playersFolded ? 'Show the list' : 'Hide the list', onclick: foldPlayers },
      `${playersFolded ? '▸' : '▾'} ${wholeList ? `On now (${on.length})` : on.length ? `Seen arriving (${on.length})` : 'Players'}`,
      // Folded away, newcomers are still announced in blue.
      ...(playersFolded && on.some(isFresh) ? [el('b', { textContent: `${on.filter(isFresh).length} new` })] : [])),
      el('button', { textContent: "Who's on", title: 'Sends "qwho" and lists everybody', onclick: () => send({ t: 'input', line: 'qwho' }) })),
    ...(!playersFolded && on.length ? [el('div', {}, ...on.map(chip))] : []),
    ...(!playersFolded && gone.length ? [el('h4', { textContent: 'Recently left' }), el('div', {}, ...gone.map(chip))] : []),
    ...(!playersFolded && !all.length ? [el('p', { textContent: 'Nobody seen coming or going yet.' })] : []));
}

let unheard = '';
const played = {};
function heard(data) {
  const lines = (unheard + data).split('\n');
  unheard = lines.pop().slice(-2000);
  if (!user?.alertSound) return;
  for (const raw of lines) {
    // Your own commands are echoed in cyan and are not the game speaking.
    if (raw.startsWith('\x1b[36m> ')) continue;
    const line = raw.replace(/\x1b\[[0-9;?]*[A-Za-z]|[\r\x07]/g, '');
    for (const [pattern, name] of TRIGGERS) {
      if (!pattern.test(line) || Date.now() - (played[name] || 0) < 500) continue;
      played[name] = Date.now();
      new Audio(`/sound/${name}.wav`).play().catch(() => {});
    }
  }
}

// Someone else's fight, so that you do not join in and take their kill. A sentence that names
// another player (not you or your group) and speaks of blows marks them, and whoever they are
// hitting. It lapses when the blows stop.
const BLOWS = /\b(?:fighting|attacks?|slices?|thrusts?|pierces?|takes a sliver|punch(?:es)?|kicks?|hits?|bashes|hacks?|stabs?|cuts?|chops?|swings?|impales?|crushes|bites?|claws?|dodges|parr(?:y|ies)|blocks?|death blow|moves aggressively|lunges|slashes|strikes?|smashes|thumps|whacks|gores|perforates|rams)\b/i;
const fights = new Map();
let unread = '', half = '';
const whole = (text, name) => text.toLowerCase().includes(name.toLowerCase());
function others() {
  const own = [state.char?.capname?.split(' ')[0], ...(state.party || []).map((p) => p.name), ...(state.group?.members || [])]
    .filter((n) => typeof n === 'string' && n).map((n) => new RegExp(`\\b${n.replace(/[^\w'-]/g, '')}\\b`, 'i'));
  return (state.scene?.things || []).filter((t) => t.kind === 'player' && !own.some((re) => re.test(t.name))).map((t) => t.name);
}
const foes = () => (state.scene?.things || []).filter((t) => !t.ground && !['player', 'cloud', 'horse', 'camel', 'broom', 'carpet', 'vehicle', 'portal', 'scenery', 'item', 'fish', 'paper', 'cloth'].includes(t.kind));
function fightSentence(sentence) {
  // A kicked door sways, and one that falls leaves the picture.
  const door = /^The (.+?) (wobbles alarmingly|falls)[.!]$/.exec(sentence);
  if (door && (state.scene?.things || []).some((t) => t.kind === 'portal' && t.name === door[1])) {
    if (door[2] !== 'falls') return Scene.shake(door[1]);
    state.scene = { ...state.scene, things: state.scene.things.filter((t) => !(t.kind === 'portal' && t.name === door[1])) };
    return Scene.set(state.scene);
  }
  const broken = /^There is a sudden white flash around (.+?)\.$/.exec(sentence)?.[1];
  if (broken) {
    const group = [...(state.party || []).map((p) => p.name), ...(state.group?.members || [])].filter((n) => typeof n === 'string' && n);
    if (group.some((n) => broken.split(/\W+/).includes(n))) pow();
    return;
  }
  // In a list of what is here, only the part that says who is fighting counts.
  const listed = /(?:^|\bhere(?:,| and) )((?:(?!\bhere\b)[^])*?)\b(?:are|is) fighting here/.exec(sentence);
  const text = listed ? listed[1] + ' fighting' : sentence;
  if (/\byou(?:r|rself)?\b|:/i.test(text) || !BLOWS.test(text)) return;
  const who = others().filter((name) => whole(text, name));
  if (!who.length) return;
  const slain = /\bdeals the death blow to (?:the |an? )?(.+?)[.!]?$/i.exec(text)?.[1].toLowerCase();
  for (const name of who) {
    const fresh = !fights.has(name);
    const seen = fights.get(name) || { foes: new Set() };
    seen.at = Date.now();
    for (const t of foes()) if (whole(text, t.name)) seen.foes.add(t.name.toLowerCase());
    if (slain) seen.foes.delete(slain);
    fights.set(name, seen);
    if (fresh) beep(520);
  }
  showFights();
}
function watchFights(data) {
  const lines = (unread + data).split('\n');
  unread = lines.pop().slice(-2000);
  for (const raw of lines) {
    if (raw.startsWith('\x1b[36m> ')) continue;
    const line = raw.replace(/\x1b\[[0-9;?]*[A-Za-z]|[\r\x07]/g, '').replace(/^(?:> )+/, '')
      // The written map beside the words out of doors is not part of them.
      .replace(/^[ *&$@%#|x\\\/\-+^=<>]{7,} (?=[A-Za-z"'])/, '').trim();
    if (!line) continue;
    const parts = `${half} ${line}`.trim().split(/(?<=[.!?])\s+/);
    half = /[.!?]$/.test(parts[parts.length - 1]) ? '' : parts.pop().slice(-600);
    parts.forEach(fightSentence);
  }
}
let shownFights = '';
function showFights() {
  const here = new Set(others()), marks = new Map(), says = [];
  for (const [name, seen] of fights) {
    if (Date.now() - seen.at > 20000) { fights.delete(name); continue; }
    if (!here.has(name)) continue;
    const hit = foes().filter((t) => seen.foes.has(t.name.toLowerCase())).map((t) => t.name);
    for (const t of hit) marks.set(t.toLowerCase(), name);
    says.push(`${name} is fighting${hit.length ? ' the ' + hit.join(' and the ') : ' here'}`);
  }
  const text = says.join('; ');
  if (text === shownFights) return;
  shownFights = text;
  $('#ksnote').hidden = !text;
  $('#ksnote').textContent = text && `⚔ Not your fight: ${text}.`;
  Scene.setFighting(marks, text);
}
setInterval(() => { if (fights.size) showFights(); }, 1000);

// The game sends fights in bold yellow. A sentence of it that never says "you" is someone else's
// business, your group's mostly, and is greyed so that yours stands out. A sentence can run over
// several lines, and over two deliveries, so its pieces are kept until its full stop.
// A blow of your own side's that gets home is green.
const PART = '(?:head|face|neck|throat|chest|breast|ribcage|heart|stomach|abdomen|groin|waist|back|side|shoulder|arm|elbow|hand|hip|leg|thigh|knee|foot|feet|tail|wing|skull|jaw|eye|ear|nose)';
const STRUCK = new RegExp(`'s? (?:[\\w-]+ ){0,2}?${PART}\\b|\\bin the (?:(?:left|right|upper|lower) )?${PART}\\b|\\bdeals? the death blow\\b|^You kill\\b`, 'i');
const TURNED = /\b(?:parr(?:y|ies)|dodges?|blocks? the blow|absorbs all|misses)\b/i;
// You, your group, your skeleton, and the mounts beside a group: who the sentence is about.
function ourBlow(said) {
  if (!STRUCK.test(said) || TURNED.test(said)) return false;
  if (/^You\b/.test(said)) return true;
  const word = (s) => s.replace(/[^\w' -]/g, '');
  const friends = [...(state.party || []).map((p) => p.name), ...(state.group?.members || [])].filter((n) => typeof n === 'string' && n);
  // Only titles, which have capitals, may come before a friend's name: "the bandit hits Brannoc" is not theirs.
  if (friends.some((n) => n !== 'Skeleton warrior' && new RegExp(`^(?:[A-Z][\\w'-]* ){0,3}?${word(n)}\\b(?!')`).test(said))) return true;
  if (friends.includes('Skeleton warrior') && /^(?:[Tt]he )?skeleton warrior\b(?!')/.test(said)) return true;
  return friends.length > 0 && (state.scene?.things || []).some((t) => ['horse', 'camel'].includes(t.kind)
    && new RegExp(`^(?:[Tt]he )?${word(t.name)}\\b(?!')`, 'i').test(said));
}
let fight = [];
function judge() {
  if (fight.length) {
    const said = fight.map((s) => s.textContent).join('').replace(/\s+/g, ' ').trim().replace(/^(?:> )+/, '');
    const kind = ourBlow(said) ? 'landed' : /\byou(?:r|rself)?\b/i.test(said) ? '' : 'theirs';
    if (kind) fight.forEach((s) => s.classList.add(kind));
  }
  fight = [];
}
// Words the game has marked as clickable arrive between two marks (see lib/mxp.js).
const LINK_MARKS = /\x1b\](?:L[^\x07]*|l)\x07/g;
let link = null;
function linkCommand(l, n = 0) {
  const words = l.spans.map((s) => s.textContent).join('').trim();
  return l.info.c[n].replace(/&text;/gi, words).replace(/[\r\n]+/g, ' ');
}
// Looking is sent at once. Buying, anything waiting for more words, and what the game asks to be
// shown first only goes into the command box, for you to finish with Enter.
function followLink(command, prompt) {
  if (command.endsWith(' ') || /^buy\b/i.test(command) || (prompt && !/^(look|options)\b/i.test(command))) {
    const i = $('#input');
    i.value = command;
    i.focus();
    i.setSelectionRange(command.length, command.length);
  } else send({ t: 'input', line: command.trim() });
}
const linkAt = (ev) => ev.target.closest('.mxp')?.link;
$('#output').addEventListener('click', (ev) => {
  const l = linkAt(ev);
  // Dragging across words to copy them is not a click on them.
  if (l && !String(window.getSelection())) followLink(linkCommand(l), l.info.p);
});
$('#output').addEventListener('mouseover', (ev) => {
  const l = linkAt(ev);
  if (l) ev.target.closest('.mxp').title = `${linkCommand(l)}${l.info.c.length > 1 ? '  (right-click for more)' : ''}`;
});
$('#output').addEventListener('contextmenu', (ev) => {
  const l = linkAt(ev);
  if (!l) return;
  ev.preventDefault();
  closeMenu();
  // The first hint is the title of the menu; the rest name the choices.
  const names = l.info.h?.length === l.info.c.length + 1 ? l.info.h.slice(1) : [];
  menu = el('div', { className: 'menu' }, el('b', { textContent: l.spans.map((s) => s.textContent).join('').trim() }),
    ...l.info.c.map((c, n) => {
      const command = linkCommand(l, n);
      return el('button', { type: 'button', title: command, textContent: names[n]?.replace(/&text;/gi, l.spans.map((s) => s.textContent).join('').trim()) || command,
        onclick: () => { followLink(command, l.info.p); closeMenu(); } });
    }));
  menu.setAttribute('role', 'menu');
  document.body.append(menu);
  const size = menu.getBoundingClientRect();
  menu.style.left = Math.max(4, Math.min(ev.clientX, window.innerWidth - size.width - 4)) + 'px';
  menu.style.top = Math.max(4, Math.min(ev.clientY, window.innerHeight - size.height - 4)) + 'px';
});

function textSpan(text) {
  const span = el('span', { textContent: text });
  if (link) { span.className = 'mxp'; span.link = link; link.spans.push(span); }
  if (style.fg !== null) span.style.color = css(style.fg, style.bold);
  if (style.bg !== null) span.style.background = css(style.bg);
  if (style.bold) { span.style.fontWeight = 'bold'; if (style.fg === null) span.classList.add('bright'); }
  return span;
}

function write(data) {
  const out = $('#output');
  // The echo of a command counts too, so one sent from a popped-out window also does it.
  const atEnd = data.includes('\x1b[36m> ') || out.scrollHeight - out.scrollTop - out.clientHeight < 40;
  data = pending + data;
  pending = '';
  const cut = data.match(/\x1b(\[[0-9;?]*)?$/);
  if (cut) { pending = cut[0]; data = data.slice(0, cut.index); }
  const frag = document.createDocumentFragment();
  for (const bit of data.split(/(\x1b\](?:L[^\x07]*|l)\x07)/)) {
    if (bit.startsWith('\x1b]L')) {
      try { link = { info: JSON.parse(bit.slice(3, -1)), spans: [] }; } catch { link = null; }
    } else if (bit.startsWith('\x1b]l')) link = null;
    else render(bit.replace(/[\r\x07]/g, ''), frag);
  }
  // The text is kept in blocks, so that a new line only lays out the last one. As a single block,
  // each line laid the whole session out again, and a long one crawled.
  let page = out.lastElementChild;
  for (const span of [...frag.childNodes]) {
    if (!page || (page.childNodes.length >= 120 && page.lastChild.textContent.endsWith('\n'))) page = out.appendChild(el('div'));
    page.append(span);
  }
  // MUSHclient kept 10,000 lines.
  while (out.childNodes.length > 250) out.firstChild.remove();
  if (atEnd) toEnd();
}
function render(data, frag) {
  const parts = data.split(/\x1b\[([0-9;?]*)([A-Za-z])/);
  for (let i = 0; i < parts.length; i += 3) {
    if (parts[i] && style.bold && style.fg === 3) {
      for (const piece of parts[i].split(/(?<=[.!?]["']?)(?=\s)|(?<=\n)/)) {
        const span = textSpan(piece);
        frag.append(span);
        fight.push(span);
        if (/[.!?]["']?\s*$/.test(piece)) judge();
      }
    } else if (parts[i]) {
      // Anything else than blank space ends a fight sentence that had no full stop.
      if (parts[i].trim()) judge();
      // A span to a line, so that the text can be broken into blocks between any two.
      for (const line of parts[i].split(/(?<=\n)/)) {
        const span = textSpan(line);
        // A command you sent: cyan with a ">" here, pale yellow and bare in the MUSHclient look.
        if (i > 0 && parts[i - 2] === '36' && line.startsWith('> ')) {
          span.className = 'echo';
          span.replaceChildren(el('span', { className: 'prompt', textContent: '> ' }), line.slice(2));
        }
        frag.append(span);
      }
    }
    if (parts[i + 2] === 'm') sgr(parts[i + 1]);
  }
}

// ---------------- what's new ----------------
let notes = [];
function showNews(list) {
  $('#newslist').replaceChildren(...list.flatMap((n) => [
    el('h4', { textContent: 'Version ' + n.version }),
    el('ul', {}, ...n.notes.map((text) => el('li', { textContent: text }))),
  ]));
  $('#news').showModal();
}
$('#shownews').onclick = () => showNews(notes);
$('#closenews').onclick = () => $('#news').close();
// However it is closed, it has been seen.
$('#news').addEventListener('close', () => send({ t: 'seennews' }));

// ---------------- mail ----------------
// The window over the post office mailer. A letter you are writing is kept until it is sent.
let mailView = { open: false, busy: false, list: [], folder: 'inbox', folders: [], message: null, error: '', sent: 0 };
let writing = false, sentSeen = null;

function showMail(next) {
  if (sentSeen !== null && next.sent > sentSeen) {
    writing = false;
    $('#mailform').reset();
    mailView = { ...next, note: 'Letter sent.' };
  } else mailView = next;
  sentSeen = next.sent;
  drawMail();
}

function drawMail() {
  const v = mailView, doomed = v.list.filter((m) => m.deleted).length;
  $('#mailinbox').hidden = writing;
  $('#mailform').hidden = !writing;
  $('#mailnew').hidden = writing;
  const folders = v.folders || [];
  $('#mailfolders').hidden = writing || folders.length < 2;
  $('#mailfolders').replaceChildren(...folders.map((name) => {
    const tab = el('button', { type: 'button', textContent: name, disabled: v.busy, className: name === v.folder ? 'on' : '' });
    tab.onclick = () => send({ t: 'mail', do: 'folder', name });
    return tab;
  }));
  $('#mailsend').disabled = v.busy;
  $('#mailstatus').textContent = v.error || (v.busy ? 'Working at the counter...' : v.note
    || (doomed ? `${doomed} marked for deletion, deleted when you close this window or change folder.` : v.open ? (v.list.length ? '' : `Your ${v.folder} is empty.`) : ''));
  $('#mailstatus').classList.toggle('danger', !!v.error);
  $('#maillist').replaceChildren(...[...v.list].reverse().map((m) => {
    const item = el('button', { type: 'button', disabled: v.busy, className: (m.unread ? 'unread ' : '') + (m.deleted ? 'deleted ' : '') + (v.message?.n === m.n ? 'on' : '') },
      el('b', { textContent: m.from }), el('span', { textContent: m.subject || '(no subject)' }));
    item.onclick = () => { writing = false; send({ t: 'mail', do: 'read', n: m.n }); };
    return item;
  }));
  const letter = v.message, entry = letter && v.list.find((m) => m.n === letter.n);
  if (!entry) return $('#mailpane').replaceChildren(el('p', { textContent: v.list.length ? 'Choose a letter to read it.' : '' }));
  const reply = el('button', { type: 'button', textContent: 'Reply', disabled: v.busy });
  reply.onclick = () => {
    const subject = letter.subject || entry.subject;
    compose((letter.from || entry.from).split(/[ <@,]/)[0], /^re:/i.test(subject) ? subject : 'Re: ' + subject);
  };
  const remove = el('button', { type: 'button', textContent: entry.deleted ? 'Keep it after all' : 'Delete', disabled: v.busy });
  remove.onclick = () => send({ t: 'mail', do: 'mark', n: letter.n, deleted: !entry.deleted });
  const postmark = el('div', { className: 'postmark', textContent: 'DISC POST' });
  postmark.setAttribute('aria-hidden', 'true');
  $('#mailpane').replaceChildren(postmark,
    el('h4', { textContent: letter.subject || entry.subject || '(no subject)' }),
    el('small', { textContent: [`From ${letter.from || entry.from}`, letter.to && `to ${letter.to}`, letter.cc && `copy to ${letter.cc}`, letter.date].filter(Boolean).join(' · ') }),
    el('pre', { textContent: letter.body }),
    el('div', { className: 'acts' }, reply, remove));
}

function compose(to, subject) {
  writing = true;
  mailView = { ...mailView, note: '', error: '' };
  if (to !== undefined) { $('#mailto').value = to; $('#mailsubject').value = subject; $('#mailtext').value = ''; }
  drawMail();
  $(to ? '#mailtext' : '#mailto').focus();
}

function closeMail() {
  send({ t: 'mail', do: 'close' });
  writing = false;
  mailView = { ...mailView, error: '', note: '' };
  $('#mail').close();
}

$('#openmail').onclick = () => {
  mailView = { ...mailView, error: '', note: '' };
  $('#mail').showModal();
  drawMail();
  send({ t: 'mail', do: 'open' });
};
$('#mailclose').onclick = closeMail;
$('#mail').addEventListener('cancel', (e) => { e.preventDefault(); closeMail(); });
$('#mailnew').onclick = () => compose();
$('#mailback').onclick = () => { writing = false; drawMail(); };
$('#mailform').onsubmit = (e) => {
  e.preventDefault();
  mailView = { ...mailView, note: '' };
  send({ t: 'mail', do: 'send', to: $('#mailto').value, subject: $('#mailsubject').value, body: $('#mailtext').value });
};

// ---------------- chat ----------------
// The window stays on the newest message until you scroll up, and a tell always brings it back.
// Remembered as you scroll, because opening the book or resizing the window moves the bottom
// out of sight without you having scrolled anywhere.
let chatFollows = true;
const chatToEnd = () => { const box = $('#chat'); if (chatFollows) box.scrollTop = box.scrollHeight; };
$('#chat').addEventListener('scroll', () => { const box = $('#chat'); chatFollows = box.scrollHeight - box.scrollTop - box.clientHeight < 40; });
new ResizeObserver(chatToEnd).observe($('#chat'));
function addChat(e) {
  noteAsker(e);
  const box = $('#chat');
  const time = new Date(e.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const row = el('div', { className: e.kind }, el('time', { textContent: time }), e.text);
  row.hidden = !$(`.filters input[value="${e.kind}"]`).checked;
  box.append(row);
  while (box.childNodes.length > 500) box.firstChild.remove();
  if (e.kind === 'tell' && !row.hidden) chatFollows = true;
  chatToEnd();
}
document.querySelectorAll('.filters input').forEach((box) => box.addEventListener('change', () => {
  document.querySelectorAll('#chat .' + box.value).forEach((r) => { r.hidden = !box.checked; });
  chatToEnd();
}));

// ---------------- rings ----------------
const COND = { excellent: ['EXC', '#6cbf6c'], 'very good': ['V.GD', '#9fd06a'], good: ['GOOD', '#c8d060'],
  decent: ['DEC', '#d6b34a'], 'fairly good': ['FAIR', '#e09a4a'], poor: ['POOR', '#e0704a'] };

const REGIONS = ['Ankh-Morpork', 'Sto Plains', 'Ramtops and Lancre', 'Überwald', 'Klatch and Djelibeybi', 'Ephebe', 'Genua', 'Agatean Empire', 'Islands'];
const UNSORTED = 'Not sorted';
// A ring is often named for where it takes you. Only names that say so plainly are guessed.
const REGION_WORDS = [
  ['Ephebe', /ephebe|tsort/], ['Klatch and Djelibeybi', /^djb\b|djelibeybi|klatch|al khali|\boasis\b|^fez$/],
  ['Ramtops and Lancre', /lancre|ramtops|copperhead|slippery hollow|listening monks|sheepridge|^creel|^oc$|ohulan|razorback/],
  ['Überwald', /[uü]berwald|^escrow|cool monks|schuschein|^bonk$/],
  ['Sto Plains', /sto ?lat|sto plains|^aoa$|^grflx$|pseudopolis|^skund/],
  ['Ankh-Morpork', /ankh|morpork|^(?:uu|realestate|job market|shades|(?:mended|mendum) drum)$/],
  ['Genua', /genua/], ['Agatean Empire', /^bp\b|pelargic|pagoda|agatea/], ['Islands', /island/],
];
const regionOf = (name) => {
  const key = name.toLowerCase();
  return user.ringRegions?.[key] || REGION_WORDS.find(([, re]) => re.test(key))?.[0] || UNSORTED;
};
// Your own regions come after the usual ones.
const regions = () => [...REGIONS, ...[...new Set(Object.values(user.ringRegions || {}))].filter((r) => r !== UNSORTED && !REGIONS.includes(r)).sort()];
const ringFolds = new Set(JSON.parse(localStorage.getItem('ringfolds') || '[]'));
let arranging = false;

// The list of regions that stands on a ring's row while you are sorting.
function regionPicker(name) {
  const move = (region) => send({ t: 'settings', ringRegion: { name, region } });
  const pick = el('select', { className: 'ringregion', title: `Which region is ${name} in?` },
    ...[...regions(), UNSORTED].map((r) => el('option', { textContent: r })), el('option', { textContent: 'New region…', value: '+' }));
  pick.value = regionOf(name);
  pick.onclick = (ev) => ev.stopPropagation();
  pick.onchange = () => {
    if (pick.value !== '+') { pick.blur(); return move(pick.value); }
    const box = el('input', { className: 'ringregion newregion', placeholder: 'Region name, then Enter', maxLength: 30 });
    box.onclick = (ev) => ev.stopPropagation();
    box.onkeydown = (ev) => {
      if (ev.key !== 'Enter' && ev.key !== 'Escape') return;
      ev.preventDefault();
      const region = ev.key === 'Enter' ? box.value.trim() : '';
      box.blur();
      if (region) move(region); else drawRings();
    };
    box.onblur = () => setTimeout(drawRings, 0);
    pick.replaceWith(box);
    box.focus();
  };
  return pick;
}

function drawRings() {
  // A name half typed is not swept away by the next thing the game says.
  if (document.activeElement?.matches('#rings .ringregion')) return;
  const q = $('#ringfilter').value.trim().toLowerCase();
  const list = user.rings.filter((r) => !q || r.name.toLowerCase().includes(q) || regionOf(r.name).toLowerCase().includes(q));
  const counts = {};
  user.rings.forEach((r) => { counts[r.name] = (counts[r.name] || 0) + 1; });
  $('#ringinfo').textContent = user.rings.length
    ? `${user.rings.length} rings, scanned ${user.scanned || ''}. Click to travel with "${user.ringCommand}".`
    : 'No rings yet. Connect, log in, then press Scan rings.';

  const row = (name, ring) => {
    const fav = user.favourites.includes(name);
    const star = el('button', { className: 'star' + (fav ? ' on' : ''), textContent: fav ? '★' : '☆', title: fav ? 'Remove favourite' : 'Add favourite' });
    star.onclick = (ev) => {
      ev.stopPropagation();
      send({ t: 'settings', favourites: fav ? user.favourites.filter((f) => f !== name) : [...user.favourites, name] });
    };
    const r = el('div', { className: 'row', title: ring ? `${ring.type}, container ${ring.box}, slot ${ring.slot}, ${ring.cond}` : name },
      star, el('span', { className: 'name', textContent: name + (ring && counts[name] > 1 ? ` (x${counts[name]})` : '') }));
    // While sorting, a click must not send you anywhere.
    if (arranging) r.append(regionPicker(name));
    else if (ring) {
      const [label, colour] = COND[ring.cond] || [ring.cond.toUpperCase(), '#e05555'];
      const c = el('span', { className: 'cond', textContent: label });
      c.style.color = colour;
      r.append(c);
    }
    if (!arranging) r.onclick = () => send({ t: 'ring', name });
    return r;
  };

  // Unsorted rings lead while sorting, so that the next one comes up under the pointer.
  const order = arranging ? [UNSORTED, ...regions()] : [...regions(), UNSORTED];
  const grouped = order.flatMap((region) => {
    const here = list.filter((r) => regionOf(r.name) === region).sort((a, b) => a.name.localeCompare(b.name));
    if (!here.length) return [];
    const shut = ringFolds.has(region) && !q && !arranging;
    const head = el('h4', { className: 'region', textContent: `${shut ? '▸' : '▾'} ${region} (${here.length})`, title: shut ? 'Show these rings' : 'Hide these rings' });
    head.onclick = () => {
      if (!ringFolds.delete(region)) ringFolds.add(region);
      localStorage.setItem('ringfolds', JSON.stringify([...ringFolds]));
      drawRings();
    };
    return [head, ...(shut ? [] : here.map((r) => row(r.name, r)))];
  });

  const favs = user.favourites.filter((n) => !q || n.toLowerCase().includes(q));
  $('#rings').replaceChildren(
    ...(favs.length && !arranging ? [el('h4', { textContent: 'Favourites' })] : []),
    ...(arranging ? [] : favs.map((n) => row(n, user.rings.find((r) => r.name === n)))),
    ...grouped);
}

const fill = (sel, value) => { if (document.activeElement !== $(sel)) $(sel).value = value; };

function fillSetup() {
  fill('#attacklist', user.attacks[user.guild].map((b) => `${b.label} = ${b.cmd}`).join('\n'));
  fill('#utilitylist', user.utility.map((b) => `${b.label} = ${b.cmd}`).join('\n'));
  fill('#recover', user.recoverCommand);
  $('#numpadon').checked = user.numpadOn;
  fill('#numpad', user.numpad.map((b) => `${b.label} = ${b.cmd}`).join('\n'));
  fill('#taxilist', user.taxi.map((b) => `${b.label} = ${b.cmd}`).join('\n'));
  fill('#companionlist', user.companion.commands.map((b) => `${b.label} = ${b.cmd}`).join('\n'));
  fill('#phrases', user.alertPhrases.join('\n'));
  $('#sound').checked = user.alertSound;
  $('#tellalert').checked = user.tellAlert;
  $('#logging').checked = user.logging;
  fill('#ringwarn', user.ringWarn);
  fill('#hpwarn', user.hpWarn);
  fill('#checkcmds', user.checkCommands.join('\n'));
  if (document.activeElement !== $('#buttonlist')) $('#buttonlist').value = user.buttons.map((b) => `${b.label} = ${b.cmd}`).join('\n');
  if (document.activeElement !== $('#ringcmd')) $('#ringcmd').value = user.ringCommand;
}

function drawUser() {
  drawMe();
  drawSkills();
  drawRings();
  drawSupplies();
  drawAttacks();
  drawCompanion();
  drawTaxi();
  drawQuests();
  // While Setup is open, leave what is being edited alone.
  if (!$('#setup').open) fillSetup();
  // Making and minding rings is a wizard's work, and only wizards and witches have spells of their
  // own (a warrior casts from a scroll), so nobody else is shown those buttons.
  const mine = user.buttons.filter((b) => (user.guild === 'wizard' || !/\brings?\b/i.test(b.label))
    && (['wizard', 'witch'].includes(user.guild) || b.cmd.trim() !== 'spells'));
  const picks = iconPicks();
  $('#buttons').replaceChildren(...mine.map((b) => {
    const title = b.cmd.replace('{x}', '…'), pick = picks[iconKey(b.cmd)];
    const button = el('button', { title, onclick: () => press(b.cmd) });
    wear(button, b.label, pick && pick !== 'text' ? Icons.spell(pick) : null, title);
    return button;
  }));
  // The "mdt" alias, as a button that works for somebody without it.
  if (!mine.some((b) => ['mdt', 'map door text'].includes(b.cmd.trim()))) {
    $('#buttons').append(el('button', { textContent: 'Map doors', title: 'Sends: map door text', onclick: () => send({ t: 'input', line: 'map door text' }) }));
  }
  draw();
}

// Drawings you picked for buttons, by what they send, kept for each character in this browser.
const iconKey = (cmd) => cmd.trim().replace(/ \{[xt]\}$/, '');
const iconStore = () => 'icons:' + (user?.character || '');
const iconPicks = () => JSON.parse(localStorage.getItem(iconStore()) || '{}');
// Puts the drawing on a button in place of its words; the name moves to the tooltip.
function wear(button, label, icon, title) {
  if (!icon) return void (button.textContent = label);
  button.classList.add('icon');
  button.title = `${label}\n${title}`;
  button.setAttribute('aria-label', label);
  button.append(icon);
}

// A command with {x} in it is not sent: it waits in the command box for you to type that part.
function press(cmd) {
  // A button moved down from the attacks still takes its target.
  if (/\{[ts]\}/.test(cmd)) return attack(cmd);
  const at = cmd.indexOf('{x}');
  if (at < 0) return send({ t: 'input', line: cmd });
  const input = $('#input');
  input.value = cmd.replace('{x}', '');
  input.focus();
  input.setSelectionRange(at, at);
}

// ---------------- attacks ----------------
function drawAttacks() {
  const title = (g) => g[0].toUpperCase() + g.slice(1);
  $('#guild').replaceChildren(...Object.keys(user.attacks).map((g) => el('option', { value: g, textContent: title(g) })));
  $('#guild').value = user.guild;
  dressPointer();
  const picks = iconPicks();
  // Red or green by whether you were seen to hold what the spell needs.
  const spellButton = (b) => {
    // What a scroll asks of you is not what casting it yourself does, so it is not marked.
    const spell = b.cmd.includes(' from scroll') ? null : user.spells[b.cmd];
    let cls = '', title = b.cmd;
    if (attacksAll(b.cmd)) title += '\nWith no target: kills everything here, sparing shopkeepers, pets, players and the rest of your list';
    if (spell) {
      title += '\nNeeds: ' + spell.needed.join(', ');
      if (!spell.missing) title += '\nNot checked yet';
      else {
        cls = spell.missing.length ? 'lack' : 'have';
        title += (spell.missing.length ? '\nMissing: ' + spell.missing.join(', ') : '\nYou have it all') + ` (checked ${user.checked})`;
      }
    }
    const button = el('button', { title, className: cls, onclick: () => attack(b.cmd) });
    const pick = picks[iconKey(b.cmd)];
    wear(button, b.label, pick === 'text' ? null : Icons.spell(pick || b.label), title);
    return button;
  };
  const ask = [el('span', { textContent: 'Which guild are you?' }), ...Object.keys(user.attacks).map((g) =>
    el('button', { textContent: title(g), onclick: () => send({ t: 'settings', guild: g }) }))];
  $('#attacks').replaceChildren(...(user.pickGuild ? ask : user.attacks[user.guild].map(spellButton)));
  // Warriors and others can have faith, and perform with it; wizards and witches cannot.
  const faithful = !['wizard', 'witch'].includes(user.guild);
  if (!user.pickGuild && faithful && !user.attacks[user.guild].some((b) => /cure light wounds|^clw\b/i.test(b.cmd))) {
    $('#attacks').append(el('button', { textContent: 'Cure light wounds', title: 'Sends "perform cure light wounds on …", on whoever "Cast on" names. Needs faith.',
      onclick: () => send({ t: 'input', line: 'perform cure light wounds on ' + ($('#shieldwho').value || 'me') }) }));
  }
  // The "ka" alias, spelled out, with everything it spares.
  if (!user.pickGuild) {
    $('#attacks').append(el('button', { textContent: 'Kill all', className: 'danger', title: 'Sends "kill all except …": shopkeepers, pets, players and the rest of your list are spared',
      onclick: () => send({ t: 'input', line: 'kill all except ' + SPARED }) }));
  }
  $('#utility').replaceChildren(...user.utility.map(spellButton));
  const wizard = user.guild === 'wizard' && !user.pickGuild;
  $('#utilitybar').hidden = !wizard;
  $('#check').hidden = $('#askspells').hidden = !wizard;
  // Who to cast on is offered wherever a button casts on somebody.
  $('#shieldwho').hidden = user.pickGuild || !(wizard || faithful || user.attacks[user.guild].some((b) => b.cmd.includes('{s}')));
  $('#tactics').hidden = !!user.pickGuild;
  $('#guild').hidden = $('#target').hidden = !!user.pickGuild;
  fitGuild();
  drawShields();
  drawGroup();
  drawShield();
}

// Who TPA goes on: yourself, your group, or anyone in the room.
function drawShield() {
  const sel = $('#shieldwho'), was = sel.value || 'me';
  const option = (value, label) => el('option', { value, textContent: label });
  const members = state.group?.members || [];
  const inRoom = (state.scene?.things || []).filter((t) => !t.ground && !['scenery', 'item', 'fish', 'paper', 'cloth', 'animal', 'bird', 'cloud', 'horse', 'camel', 'broom', 'carpet'].includes(t.kind));
  const seen = new Set(members.map((m) => m.toLowerCase()));
  const others = [];
  for (const t of inRoom) if (!seen.has(t.word)) { seen.add(t.word); others.push(option(t.word, t.name)); }
  const groups = [option('me', 'Cast on: me')];
  if (members.length) groups.push(el('optgroup', { label: 'Group' }, ...members.map((m) => option(m.toLowerCase(), m))));
  if (others.length) groups.push(el('optgroup', { label: 'In the room' }, ...others));
  sel.replaceChildren(...groups);
  sel.value = was;
  if (!sel.value) sel.value = 'me';
}

function drawGroup() {
  const g = state.group || { members: [] };
  const add = el('input', { placeholder: 'Add group member' });
  add.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); send({ t: 'groupadd', name: add.value }); add.value = ''; } };
  const label = g.name ? `Group "${g.name}":` : g.members.length ? 'Group:' : 'No group seen.';
  $('#group').replaceChildren(el('span', { textContent: label }),
    el('button', { textContent: 'Check party', title: 'Sends "group status brief" and "group shields"', onclick: () => ['group status brief', 'group shields'].forEach((line) => send({ t: 'input', line })) }), add);
}

// Who "attack everything" leaves alone: shopkeepers, pets, players and so on, as in the "ka" alias.
const SPARED = 'killers&mommet&shopkeepers&cats&cartographer&hags&bats&wizards&priests&clouds&summons&pets&camels&pure white birds&tomtom&palms&trees&luggages&dragons&kang wu&shopkeepers&stallowners&cobblers&ryattenoki&every fireflies&moths&lights&tneduts&phos-phor&lap-lip&oliver&guard thieves&carpetsmith&lip-phon&mihk&fences&ptyler&shifty-looking man&no go wan&ptarquet&pkara&hattian guards&goldenblossom&bessie&pennie&minions&chickens&goats&calves&skeleton warriors&priestesses&priests&pickpockets&players&trolls&real estate receptionist&horse';
const attacksAll = (cmd) => cmd.trim() === 'attack {t}';

function attack(cmd) {
  const target = $('#target').value.trim();
  // Attack with nobody named goes for everything here but those.
  if (attacksAll(cmd) && !target) return void send({ t: 'input', line: 'kill all except ' + SPARED });
  if (cmd.includes('{t}') && !target) {
    $('#target').placeholder = 'Type a target first';
    return $('#target').focus();
  }
  const what = $('#spellwhat').value.trim();
  if (cmd.includes('{x}') && !what) {
    $('#spellwhat').placeholder = 'Type an item, food or corpse first';
    return $('#spellwhat').focus();
  }
  send({ t: 'input', line: cmd.replaceAll('{t}', target).replaceAll('{x}', what).replaceAll('{s}', $('#shieldwho').value || 'me') });
}

// ---------------- room picture ----------------
const SHORT = { north: 'n', south: 's', east: 'e', west: 'w', northeast: 'ne', northwest: 'nw', southeast: 'se', southwest: 'sw', up: 'u', down: 'd' };

// Clicking a figure selects it and commands are sent by the buttons, except that clicking
// a portal goes through it.
let entered = { name: '', at: 0 };
function enterPortal(t) {
  // A second click before you have arrived must not send it twice.
  if (t.name === entered.name && Date.now() - entered.at < 3000) return;
  entered = { name: t.name, at: Date.now() };
  // The game knows a portal as "portal" or "door", not by its full name. With a burning one
  // about, it has to be told not to take that.
  const careful = !t.burning && (state.scene?.things || []).some((x) => x.kind === 'portal' && x.burning) ? ' except burning portals' : '';
  if (t.state !== 'open') send({ t: 'input', line: 'open portal' + careful });
  // A wizard kicks the door on the way, so it comes down before somebody wanders through it.
  // "ed" is the alias that kicks and then enters; it cannot be told to leave a burning one.
  const wizard = user.guild === 'wizard';
  if (!careful) return void send({ t: 'input', line: wizard ? 'ed' : 'enter door' });
  if (wizard) send({ t: 'input', line: 'kick portal' + careful });
  send({ t: 'input', line: 'enter portal' + careful });
}
function pickThing(t) {
  const bar = $('#thing');
  if (!t) return bar.replaceChildren();
  const button = (label, line) => el('button', { textContent: label, onclick: () => send({ t: 'input', line }) });
  if (t.kind === 'counter') {
    // What needs a word or a sum from you is only started, in the command box, for you to finish.
    const start = (label, words) => el('button', { textContent: label + '…', title: `Types "${words}" for you to finish`,
      onclick: () => { const i = $('#input'); i.value = words; i.focus(); i.setSelectionRange(words.length, words.length); } });
    const does = (label, line) => Object.assign(button(label, line), { title: 'Sends: ' + line });
    // A craftsman's counter is only looked at.
    if (t.name === 'counter') return bar.replaceChildren(el('span', { textContent: 'counter:' }), does('Look', 'look counter'));
    return bar.replaceChildren(el('span', { textContent: t.name + ':' }), ...(t.name === 'shop counter'
      ? [does('List', 'list'), start('List category', 'list '), start('Browse', 'browse '), start('Value', 'value '), start('Sell', 'sell '),
        does('Waiting', 'waiting'), does('Royalties', 'royalties'), start('Collect', 'collect '), does('Notifications', 'notifications'), does('Look', 'look shop counter')]
      : [does('Balance', 'balance'), start('Deposit', 'deposit '), start('Withdraw', 'withdraw '), start('Open account', 'open account'),
        start('Close account', 'close account'), does('Look', 'look bank counter')]));
  }
  if (t.kind === 'portal') {
    const forming = t.state === 'forming';
    // A burning one says what it will do and waits to be told.
    if (!forming && !t.burning) enterPortal(t);
    return bar.replaceChildren(el('span', { className: t.burning ? 'danger' : '', textContent: t.burning ? `⚠ ${t.name} is BURNING. Going through it will hurt you.` : t.name + ':' }),
      ...(forming ? [el('span', { textContent: 'still forming' })]
        : [button('Look through', 'look enter portal'), el('button', { textContent: t.burning ? 'Enter anyway' : 'Enter', onclick: () => enterPortal(t) })]));
  }
  if (!t.ground && t.kind !== 'scenery') $('#target').value = t.word;
  bar.replaceChildren(el('span', { textContent: t.name + ':' }), button('Look', 'look ' + t.word),
    ...(t.ground ? [button('Get', 'get ' + t.word)] : []),
    ...(!t.ground && !['scenery', 'player', 'item', 'fish', 'paper', 'cloth'].includes(t.kind) ? [button('Consider', 'consider ' + t.word), button('Attack', 'attack ' + t.word)] : []));
}
Scene.on(pickThing, (exit) => send({ t: 'input', line: SHORT[exit] || exit }));
$('#showscene').onclick = (e) => {
  const hide = !$('#scenebox').hidden;
  $('#scenebox').hidden = hide;
  if (hide) $('#thing').replaceChildren();
  e.target.classList.toggle('on', !hide);
};

// ---------------- alerts ----------------
let audio = null, alertTimer = null;
// "Pow!": a low thump that drops away, with a burst of crackle over it. For a broken impact shield.
function pow() {
  if (!audio || !user?.alertSound) return;
  const now = audio.currentTime;
  const thump = audio.createOscillator(), low = audio.createGain();
  thump.type = 'sine';
  thump.frequency.setValueAtTime(220, now); thump.frequency.exponentialRampToValueAtTime(38, now + 0.28);
  low.gain.setValueAtTime(0.6, now); low.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
  thump.connect(low).connect(audio.destination); thump.start(now); thump.stop(now + 0.42);
  const crack = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.18), audio.sampleRate), samples = crack.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3;
  const noise = audio.createBufferSource(), soften = audio.createBiquadFilter(), loud = audio.createGain();
  noise.buffer = crack; soften.type = 'lowpass'; soften.frequency.value = 2600; loud.gain.value = 0.45;
  noise.connect(soften).connect(loud).connect(audio.destination); noise.start(now);
}
// Browsers only allow sound after the first click or key press.
const wake = () => { audio ||= new AudioContext(); audio.resume(); };
addEventListener('pointerdown', wake);
addEventListener('keydown', wake);

function beep(pitch = 880) {
  if (!audio || !user.alertSound) return;
  [0, 0.18, 0.36].forEach((at) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'square'; o.frequency.value = pitch; g.gain.value = 0.08;
    o.connect(g).connect(audio.destination);
    o.start(audio.currentTime + at); o.stop(audio.currentTime + at + 0.12);
  });
}

function dismiss() {
  $('#alert').hidden = true;
  document.title = 'Discworld Client';
  clearInterval(flashTimer);
  alerting = null;
  clearTimeout(alertTimer);
}

let alerting = null, flashTimer = null;
function showAlert(a) {
  // A tell or a nudge must not push a warning off the screen.
  const friendly = (kind) => kind === 'tell' || kind === 'nudge' || kind === 'teach';
  if (friendly(a.kind) && alerting && !friendly(alerting)) return beep(520);
  alerting = a.kind;
  const button = (label, line) => el('button', { textContent: label, onclick: () => { send({ t: 'input', line }); } });
  const buttons = [];
  if (a.item) buttons.push(button('Get ' + a.item, 'get ' + a.item));
  if (a.kind === 'drop' && user.recoverCommand) buttons.push(button('Recover (' + user.recoverCommand + ')', user.recoverCommand));
  if (a.kind === 'ring') buttons.push(el('button', { textContent: 'Travel anyway', onclick: () => { send({ t: 'ring', name: a.name, sure: true }); dismiss(); } }));
  if (a.kind === 'shield') buttons.push(button('Recast shield', 'tpa me'));
  if (a.kind === 'minion') buttons.push(button('Recast on skeleton', 'tpa skeleton'));
  if (a.kind === 'teach') buttons.push(el('button', { textContent: 'Learn it', title: `Sends "${a.command}"`, onclick: () => { send({ t: 'input', line: a.command }); dismiss(); } }));
  buttons.push(el('button', { textContent: 'Dismiss', onclick: dismiss }));
  $('#alert').replaceChildren(el('span', { textContent: `${a.title}: ${a.text}` }), ...buttons);
  $('#alert').hidden = false;
  document.title = '⚠ ' + a.title;
  if (a.kind === 'shield' || a.kind === 'minion') pow();
  else beep(friendly(a.kind) ? 520 : 880);
  // Blink the tab title until the window is looked at.
  clearInterval(flashTimer);
  let on = true;
  if (!document.hasFocus()) flashTimer = setInterval(() => { on = !on; document.title = on ? '⚠ ' + a.title : 'Discworld Client'; }, 800);
  clearTimeout(alertTimer);
  alertTimer = setTimeout(dismiss, 30000);
}

// ---------------- supplies ----------------
// Which bags are open; kept here so a redraw does not shut them.
const openBags = new Set();
const LOTS = ['shield', 'iron chain', 'mandrake roots', 'octogram', 'towel', 'blue funnel'];
// Sections folded away stay that way, also after the client is restarted.
const folded = new Set(JSON.parse(localStorage.getItem('folded') || '[]'));
function section(title, ...content) {
  const key = title.replace(/ \([^)]*\)$/, ''), open = !folded.has(key);
  const head = el('button', { type: 'button', className: 'fold', textContent: `${open ? '▾' : '▸'} ${title}` });
  head.setAttribute('aria-expanded', open);
  head.onclick = () => {
    if (!folded.delete(key)) folded.add(key);
    localStorage.setItem('folded', JSON.stringify([...folded]));
    drawSupplies();
  };
  return open ? [head, ...content] : [head];
}
// The item whose actions are showing: "place|name".
let picked = null;
const FOOD = /\b(pie|pasty|bread|cake|biscuit|sausage|cheese|apple|banana|carrot|sandwich|pizza|bun|chocolate|sweet|meat|stew)s?\b/i;
const DRINK = /\b(tankard|canteen|bottle|flask|mug|cup|glass|waterskin)\b/i;

// The game reads "and" as joining two things, so "a white and gold towel" is asked for
// as the "gold towel".
const say = (name) => name.replace(/^.* and /i, '');

// What can be done with something, depending on where it is.
function actions(item, place) {
  const name = item.name, called = say(name), many = item.count !== 1;
  if (place.bag) {
    const from = ' from ' + say(place.bag);
    return [['Look', `l ${called} in ${say(place.bag)}`], ...(many ? [['Get one', `get ${called} 1${from}`], ['Get all', `get ${called}${from}`]] : [['Get', `get ${called}${from}`]])];
  }
  const list = [['Look', 'l ' + called]];
  if (place.on === 'worn' || place.on === 'under') list.push(['Remove', 'remove ' + called]);
  else {
    list.push(place.on === 'holding' ? ['Stop holding', 'unhold ' + called] : ['Hold', 'hold ' + called], ['Wear', 'wear ' + called]);
    if (FOOD.test(name)) list.push(['Eat', 'eat ' + called]);
    for (const bag of Object.keys(user.containers)) if (bag.toLowerCase() !== name.toLowerCase()) list.push(['Put in ' + bag, `put ${called} in ${say(bag)}`]);
    list.push(['Drop', 'drop ' + called]);
  }
  if (DRINK.test(name)) list.push(['Drink', 'drink from ' + called]);
  if (Icons.kind(name) === 'bag' || Object.keys(user.containers).some((b) => b.toLowerCase() === name.toLowerCase())) list.push(['Open', 'open ' + called], ['Close', 'close ' + called]);
  return list;
}

// The menu hangs from its icon and lives outside the list, so a redraw does not close it.
let menu = null;
function closeMenu() {
  if (!menu) return;
  menu.remove();
  menu = null;
  picked = null;
  for (const t of document.querySelectorAll('.tile.picked')) t.classList.remove('picked');
}
function openMenu(tile, key, item, place) {
  closeMenu();
  picked = key;
  tile.classList.add('picked');
  menu = el('div', { className: 'menu' }, el('b', { textContent: item.name }), ...actions(item, place).map(([label, cmd]) => {
    const b = el('button', { type: 'button', textContent: label, title: 'Sends: ' + cmd });
    b.onclick = () => {
      // Dropping takes a second click.
      if (label === 'Drop' && b.textContent === 'Drop') { b.textContent = 'Really drop?'; return; }
      send({ t: 'input', line: cmd });
      closeMenu();
    };
    return b;
  }));
  hangMenu(tile);
}
// What you can send somebody in the list. Each only starts the line; Enter sends it.
const REACH = [['Tell them something', 'tell', 'A private message'], ['Remote an action', 'remote', 'Type what you do, such as "waves at you." Your name goes in front of it.']];
function playerMenu(chip, name) {
  closeMenu();
  menu = el('div', { className: 'menu' }, el('b', { textContent: name }), ...REACH.map(([label, word, title]) => el('button', { type: 'button', textContent: label, title, onclick: () => {
    closeMenu();
    $('#input').value = `${word} ${name.toLowerCase()} `;
    $('#input').focus();
  } })));
  hangMenu(chip);
}
function hangMenu(anchor) {
  menu.setAttribute('role', 'menu');
  document.body.append(menu);
  // Below what was clicked, or above it when there is no room, and never off the side.
  const at = anchor.getBoundingClientRect(), size = menu.getBoundingClientRect();
  const below = at.bottom + 4 + size.height <= window.innerHeight;
  menu.style.left = Math.max(4, Math.min(at.left, window.innerWidth - size.width - 4)) + 'px';
  menu.style.top = (below ? at.bottom + 4 : Math.max(4, at.top - size.height - 4)) + 'px';
  menu.querySelector('button')?.focus({ preventScroll: true });
}
document.addEventListener('pointerdown', (ev) => { if (menu && !menu.contains(ev.target) && !ev.target.closest('button.tile')) closeMenu(); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeMenu(); });
window.addEventListener('resize', closeMenu);
// Scrolling the list would leave the menu behind.
document.addEventListener('scroll', (ev) => { if (menu && ev.target !== menu && ev.target.contains?.(document.querySelector('#supplies'))) closeMenu(); }, true);

// Something carried or held can be dragged onto a container to put it there.
let dragged = null;
function endDrag() {
  dragged = null;
  $('#supplies').classList.remove('dragging');
  for (const n of document.querySelectorAll('#supplies .over')) n.classList.remove('over');
}
function dropInto(node, bag) {
  // Nothing goes inside itself.
  const fits = () => dragged && dragged.toLowerCase() !== bag.toLowerCase();
  node.addEventListener('dragover', (ev) => { if (!fits()) return; ev.preventDefault(); node.classList.add('over'); });
  node.addEventListener('dragleave', (ev) => { if (!node.contains(ev.relatedTarget)) node.classList.remove('over'); });
  node.addEventListener('drop', (ev) => {
    if (!fits()) return;
    ev.preventDefault();
    send({ t: 'input', line: `put ${say(dragged)} in ${say(bag)}` });
    endDrag();
  });
}
document.addEventListener('dragend', endDrag);
// A redraw can remove the thing being dragged before it says it has finished.
document.addEventListener('pointerdown', () => { dragged = null; });

function drawSupplies() {
  const tile = (name, value, cls, title) => el('div', { className: 'tile ' + cls, title },
    Icons.make(name, Avatar.COLOURS), el('b', { textContent: value }), el('span', { textContent: name }));
  const totals = user.totals.filter((t) => t.spells.length).map((t) => {
    const value = t.some ? (t.count ? t.count + '+' : 'some') : String(t.count);
    const cls = t.some ? 'ok' : t.count === 0 ? 'none' : t.count <= 2 && !LOTS.includes(t.name) ? 'low' : 'ok';
    return tile(t.name, value, cls, `${t.name}: ${value}. For ${t.spells.join(', ')}`);
  });
  const bags = Object.entries(user.containers).map(([name, box]) => {
    const open = openBags.has(name);
    const bag = el('button', { type: 'button', className: 'bag' + (open ? ' open' : ''), title: `${name}, looked in at ${box.at}` },
      Icons.container(name, box.about, Avatar.COLOURS, 56), el('span', { textContent: name }), el('small', { textContent: `${box.items.length} kinds` }));
    bag.setAttribute('aria-expanded', open);
    bag.onclick = () => { if (!openBags.delete(name)) openBags.add(name); drawSupplies(); };
    dropInto(bag, name);
    return bag;
  });
  const q = $('#sfilter').value.trim().toLowerCase();
  const things = (list, place) => el('div', { className: 'tiles' }, ...list.map((i) => {
    const n = i.count === null ? 'some' : String(i.count);
    const key = `${place.bag || place.on}|${i.name}`;
    const b = el('button', { type: 'button', className: 'tile' + (picked === key ? ' picked' : ''), title: `${i.name}: ${n}. Click or right-click for actions.` },
      // A container looks the same wherever it is listed.
      user.containers[i.name] ? Icons.container(i.name, user.containers[i.name].about, Avatar.COLOURS, 40) : Icons.make(i.name, Avatar.COLOURS), el('b', { textContent: n }), el('span', { textContent: i.name }));
    b.setAttribute('aria-haspopup', 'menu');
    b.onclick = () => (picked === key ? closeMenu() : openMenu(b, key, i, place));
    b.oncontextmenu = (ev) => { ev.preventDefault(); openMenu(b, key, i, place); };
    if (place.on === 'carried' || place.on === 'holding') {
      b.draggable = true;
      b.title = `${i.name}: ${n}. Drag onto a container to put it in, or click for actions.`;
      b.ondragstart = (ev) => {
        closeMenu();
        dragged = i.name;
        ev.dataTransfer.setData('text/plain', i.name);
        ev.dataTransfer.effectAllowed = 'move';
        $('#supplies').classList.add('dragging');
      };
    }
    return b;
  }));
  const onYou = [['Holding', 'holding'], ['Wearing', 'worn'], ['Underneath', 'under'], ['Carrying', 'carried']]
    .map(([label, key]) => [label, user.gear?.[key] || [], { on: key }]);
  const boxes = Object.entries(user.containers);
  // Searching shows every place a thing is, whether or not the bag is open.
  const places = q
    ? [...onYou, ...boxes.map(([name, box]) => [name, box.items, { bag: name }])].map(([label, list, place]) => [label, list.filter((i) => i.name.toLowerCase().includes(q)), place]).filter(([, list]) => list.length)
    : [...onYou.filter(([, list]) => list.length), ...boxes.filter(([name]) => openBags.has(name)).map(([name, box]) => [`${name} (${box.at})`, box.items, { bag: name }])];
  // A search shows what it finds even in a folded section.
  const show = (some) => some.flatMap(([label, list, place]) => {
    const inside = list.length ? things(list, place) : el('p', { textContent: 'Empty.' });
    // An opened container takes what is dropped on its contents too.
    if (place.bag) dropInto(inside, place.bag);
    return q ? [el('h4', { textContent: label }), inside] : section(label, inside);
  });
  const found = show(places);
  const nothing = !bags.length && !onYou.some(([, list]) => list.length);
  $('#supplies').replaceChildren(
    ...(nothing ? [el('p', { textContent: 'Nothing listed yet. Connect, log in, then press Index everything.' })]
      : q ? (found.length ? found : [el('p', { textContent: 'Not found on you or in your containers.' })])
        : [...section('Spell components', el('div', { className: 'tiles' }, ...totals)),
          ...show(places.filter(([, , place]) => !place.bag)),
          ...section('Containers (click to open)', el('div', { className: 'bags' }, ...bags)),
          ...show(places.filter(([, , place]) => place.bag))]));
}
$('#askspells').onclick = () => send({ t: 'askspells' });
$('#indexall').onclick = () => send({ t: 'indexall' });
$('#sfilter').oninput = drawSupplies;
// ---------------- your character ----------------
const word = (s) => s[0].toUpperCase() + s.slice(1);
function drawPortrait() {
  const c = $('#portrait'), ratio = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  if (!user || !w) return;
  c.width = w * ratio; c.height = h * ratio;
  const g = c.getContext('2d');
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.translate(w / 2, h - 14);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 0, 60, 10, 0, 0, Math.PI * 2); g.fill();
  const scale = (h - 20) / 72;
  g.scale(scale, scale);
  Avatar.draw(g, Avatar.merge(user.appearance));
}
function drawMe() {
  if (!user) return;
  const { look, own } = user.appearance;
  Scene.setMe(Avatar.merge(user.appearance));
  drawPortrait();
  $('#meinfo').textContent = Object.keys(look).length ? 'Drawn from your description. Change anything below.'
    : 'Press Read my description while logged in (it sends "l me"), or choose everything below.';
  if ($('#features').contains(document.activeElement)) return;
  const fromText = { ...Avatar.DEFAULTS, ...look };
  $('#features').replaceChildren(...Avatar.FEATURES.map(([key, label, choices]) => {
    const select = el('select', { onchange: (e) => { e.target.blur(); send({ t: 'settings', own: { [key]: e.target.value } }); } },
      el('option', { value: '', textContent: 'Auto' + (fromText[key] ? ` (${fromText[key]})` : '') }),
      ...choices.map((c) => el('option', { value: c, textContent: word(c) })));
    select.value = own[key] || '';
    return el('label', { className: 'field' }, label, select);
  }));
}
$('#lookme').onclick = () => send({ t: 'input', line: 'l me' });
$('#resetme').onclick = () => send({ t: 'settings', own: Object.fromEntries(Object.keys(user.appearance.own).map((k) => [k, ''])) });
new ResizeObserver(drawPortrait).observe($('#portrait'));

// ---------------- skills ----------------
const openSkills = new Set();
function drawSkills() {
  const s = user?.skills, box = $('#skills');
  if (!s?.rows?.length) {
    $('#skillinfo').textContent = 'Nothing saved yet. Press Check skills, and press return in the game if the list pauses.';
    return box.replaceChildren();
  }
  const when = (at) => new Date(at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  $('#skillinfo').textContent = `Checked ${when(s.at)}` + (s.since ? `. Green marks what went up since ${when(s.since)}.` : '.') + ' Click a ▸ heading to open it.';
  const find = $('#skillfilter').value.trim().toLowerCase();
  const number = (n) => (n === null ? '' : String(n));
  const row = (r, label, depth) => el('div', { className: 'skill' + (r.gain > 0 ? ' up' : ''), title: r.path },
    el('span', { textContent: label, style: `padding-left:${depth * 12}px` }),
    el('b', { textContent: r.gain > 0 ? `+${r.gain}` : '' }), el('i', { textContent: number(r.level) }),
    // A lesson tells the levels but not the new bonus.
    r.stale ? el('i', { textContent: '?', title: 'Press Check skills for the new bonus' }) : el('i', { textContent: number(r.bonus) }));
  const head = () => el('div', { className: 'skill head' }, el('span', { textContent: 'Skill' }), el('b'), el('i', { textContent: 'Level' }), el('i', { textContent: 'Bonus' }));
  if (find) {
    const found = s.rows.filter((r) => r.path.includes(find));
    return box.replaceChildren(head(), ...found.map((r) => row(r, r.path, 0)));
  }
  const gained = s.rows.filter((r) => r.gain > 0);
  const groups = new Map();
  for (const r of s.rows) {
    const top = r.path.split('.')[0];
    if (!groups.has(top)) groups.set(top, []);
    groups.get(top).push(r);
  }
  box.replaceChildren(head(),
    ...(gained.length ? [el('h4', { textContent: `Gone up (${gained.length})` }), ...gained.map((r) => row(r, r.path, 0)), el('h4', { textContent: 'All skills' })] : []),
    ...[...groups].map(([top, rows]) => {
      const first = rows.find((r) => r.path === top) || { path: top, level: null, bonus: null };
      const up = rows.filter((r) => r.gain > 0).length;
      const under = rows.filter((r) => r.path !== top);
      // Nothing inside: a plain line, so only the headings that open look as if they do.
      if (!under.length) return row({ ...first, gain: first.gain || 0 }, top, 0);
      const summary = el('summary', {}, row({ ...first, gain: first.gain || 0 }, top + (up ? ` (${up} up)` : ''), 0));
      const more = el('details', { open: openSkills.has(top) }, summary,
        ...under.map((r) => row(r, r.path.split('.').at(-1), r.path.split('.').length - 1)));
      more.ontoggle = () => (more.open ? openSkills.add(top) : openSkills.delete(top));
      return more;
    }));
}
$('#checkskills').onclick = () => send({ t: 'input', line: 'skills' });
$('#skillfilter').oninput = drawSkills;

// ---------------- learning from players ----------------
// The game's wording, from "syntax teach": you ask to be taught, they offer, and you learn.
const OFFER = /^(?:> )*([^:"[\]]{2,60}?) offers to teach you (?:(\d+) levels? of )?([a-z][\w.' -]*?)(?: for ([\d,]+) (?:xp|experience points?))?\.$/;
// Once the lesson starts, or is over, the offer is used up.
const TAKEN = /^(?:> )*(?:[\w' -]+? starts to teach you|You finish learning) \d+ levels? of ([a-z][\w.' -]*?)(?: from ([\w' -]+?)| for [\d,]+ xp)\.$/;
const teachOffers = new Map();
let halfOffer = '';
// A teacher is told to the game by name alone, without titles: one it is known by, if possible.
function teacherName(said) {
  const words = said.replace(/[^A-Za-z' -]/g, '').split(/\s+/).filter(Boolean);
  const group = (state.group?.members || []).map((n) => n.toLowerCase());
  return (words.find((w) => players.has(w.toLowerCase()) || group.includes(w.toLowerCase())) || words.at(-1) || '').toLowerCase();
}
function watchOffers(data) {
  const lines = (halfOffer + data).split('\n');
  halfOffer = lines.pop().slice(-300);
  for (const raw of lines) {
    if (raw.startsWith('\x1b[36m> ')) continue;
    const line = raw.replace(/\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07]*\x07|[\r\x07]/g, '').trim();
    let m = TAKEN.exec(line);
    if (m) {
      for (const [key, o] of teachOffers) if (o.skill === m[1]) teachOffers.delete(key);
      drawOffers();
      continue;
    }
    if (!(m = OFFER.exec(line))) continue;
    const from = teacherName(m[1]), [, , levels, skill, xp] = m;
    teachOffers.set(`${from}|${skill}`, { from, skill, levels, xp });
    drawOffers();
    showAlert({ kind: 'teach', title: 'Offer to teach', text: line.replace(/^(?:> )+/, ''), command: `learn ${skill} from ${from}` });
  }
}
function drawOffers() {
  $('#learnoffers').replaceChildren(...(teachOffers.size ? [el('h4', { textContent: 'Offered to you' })] : []),
    ...[...teachOffers.values()].map((o) => el('div', { className: 'offer' },
      el('span', { textContent: `${o.from}: ${o.levels ? o.levels + ' of ' : ''}${o.skill}${o.xp ? `, ${o.xp} xp` : ''}` }),
      el('button', { type: 'button', textContent: 'Learn', title: `Sends "learn ${o.skill} from ${o.from}"`,
        onclick: () => send({ t: 'input', line: `learn ${o.skill} from ${o.from}` }) }))));
}
// Semicolons and line breaks would send a second command.
const typed = (id) => $(id).value.replace(/[;\r\n]+/g, ' ').trim().toLowerCase();
function askCommand() {
  const who = typed('#learnwho'), skill = typed('#learnskill'), how = $('#learnhow').value;
  const n = Math.max(1, Math.floor(+$('#learnnum').value) || 1);
  if (!who || !skill) return '';
  const what = { one: skill, levels: `${n} levels of ${skill}`, to: `${skill} to ${n}`, max: `max levels of ${skill}` }[how];
  return `teach me ${what} from ${who}`;
}
function drawLearn() {
  $('#learnnum').hidden = !['levels', 'to'].includes($('#learnhow').value);
  const command = askCommand();
  $('#learnsends').textContent = command ? `Sends: ${command}` : 'Pick who is teaching and what.';
  $('#learnask').disabled = $('#learnaccept').disabled = !command;
}
// Who might teach: those in the room first, then your group, then everyone known to be on.
function teachers() {
  const all = new Map();
  const add = (name, where) => { if (name && !all.has(name.toLowerCase())) all.set(name.toLowerCase(), { name, where }); };
  for (const t of state.scene?.things || []) if (t.kind === 'player') add(teacherName(t.name), 'in the room');
  for (const n of state.group?.members || []) add(n, 'in your group');
  for (const p of players.values()) if (p.on) add(p.name, 'on now');
  return [...all.values()];
}
$('#openlearn').onclick = () => {
  const near = teachers();
  $('#learnwhos').replaceChildren(...near.map((t) => el('option', { value: t.name.toLowerCase(), label: t.where })));
  $('#learnskills_').replaceChildren(...(user?.skills?.rows || []).map((r) => el('option', { value: r.path })));
  if (!$('#learnwho').value && near[0]?.where === 'in the room') $('#learnwho').value = near[0].name.toLowerCase();
  drawLearn();
  drawOffers();
  // Not a modal, so the game's answer can be read beside it.
  if (!$('#learn').open) $('#learn').show();
  $('#learnskill').focus();
};
for (const id of ['#learnwho', '#learnskill', '#learnnum', '#learnhow']) $(id).oninput = drawLearn;
$('#learnhow').onchange = drawLearn;
$('#learnask').onclick = () => { const line = askCommand(); if (line) send({ t: 'input', line }); };
$('#learnaccept').onclick = () => send({ t: 'input', line: `learn ${typed('#learnskill')} from ${typed('#learnwho')}` });
$('#closelearn').onclick = () => $('#learn').close();

// ---------------- money ----------------
// Kept like a book: what happened, where, and what came in or went out.
const short = (sum) => sum.replace(/Ankh-Morpork/g, 'AM').replace(/Ephebian/g, 'Eph.').replace(/Djelian/g, 'Djel.').split(', ');
function ledger(entries) {
  const cell = (cls, sum) => el('td', { className: cls }, ...(sum ? short(sum).map((part) => el('div', { textContent: part })) : []));
  const rows = [];
  let day = '';
  for (const e of entries) {
    const when = new Date(e.at), date = when.toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
    if (date !== day) rows.push(el('tr', { className: 'day' }, el('td', { colSpan: 4, textContent: (day = date) })));
    const place = e.place && el('button', { type: 'button', className: 'place', textContent: (e.count ? 'noted at ' : 'at ') + e.place, title: 'Show this place on the map',
      onclick: () => e.room && select(e.room, e.place) });
    rows.push(el('tr', { className: e.count ? 'count' : '' },
      el('td', { className: 'time', textContent: when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }),
      el('td', {}, el('div', { textContent: e.what }), ...(place ? [place] : [])),
      cell('in', e.in), cell('out', e.out)));
  }
  return el('table', {}, el('thead', {}, el('tr', {}, ...['Time', 'Particulars', 'In', 'Out'].map((t) => el('th', { textContent: t })))), el('tbody', {}, ...rows));
}

function drawMoney() {
  const m = state.money;
  if (!m) return;
  const line = (text, cls = '') => el('p', { textContent: text, className: cls });
  const signed = (n) => (n > 0 ? '+' : '') + n.toLocaleString();
  const pages = el('div', { className: 'pages' }, m.ledger?.length ? ledger(m.ledger) : line('Nothing written yet. Buy or sell something, or press Check money.'));
  const foot = [];
  if (m.coins) {
    const held = Object.entries(m.coins).map(([name, n]) => `${n} ${name}`).join(', ');
    foot.push(el('h4', { textContent: 'In the purse' }), line(held ? short(held).join(', ') : 'Only moths.'));
    if (m.dollars !== null) foot.push(line(`Ankh-Morpork: A$${m.dollars.toFixed(2)}`));
  }
  if (m.total) foot.push(line('Worth: ' + m.total));
  if (m.banks?.length) {
    foot.push(el('h4', { textContent: 'In the banks' }), ...m.banks.map((b) => el('p', { title: 'Asked ' + new Date(b.at).toLocaleString() },
      el('button', { type: 'button', className: 'place', textContent: b.name, onclick: () => b.room && select(b.room, b.name) }), ` ${b.balance}`)));
  } else if (m.bank) foot.push(el('h4', { textContent: 'At the bank' }), line(m.bank));
  if (m.gained) foot.push(line(`Since you connected: A$${signed(m.gained)}`, m.gained > 0 ? 'in' : 'out'));
  if (m.at) foot.push(el('small', { textContent: 'Purse last counted ' + new Date(m.at).toLocaleString() }));
  $('#money').replaceChildren(el('div', { className: 'book' },
    el('h3', { textContent: 'The Ledger of ' + (state.char?.capname || 'your purse') }), pages, el('div', { className: 'foot' }, ...foot)));
  // Open at the latest entry.
  pages.scrollTop = pages.scrollHeight;
}
$('#countmoney').onclick = () => ['i', 'money brief'].forEach((line) => send({ t: 'input', line }));

// Bank and money changer. Each sends one command, and only when you click.
const MONEY = {
  balance: ['balance'], depositall: ['deposit money'], sellall: ['sell coins'], rates: ['read sign'],
  withdraw: ['withdraw {x}', '#bankamount'], deposit: ['deposit {x}', '#bankamount'],
  sell: ['sell {x}', '#changecoins'], buy: ['buy from {c} with {x}', '#changecoins'],
};
function moneyDo(what) {
  const [command, from] = MONEY[what];
  const box = from && $(from), words = box?.value.replace(/[;\r\n]+/g, ' ').trim();
  // Nothing typed: point at the box rather than send half a command.
  if (box && !words) return box.focus();
  send({ t: 'input', line: command.replace('{c}', $('#changecountry').value).replace('{x}', words) });
  if (box) box.value = '';
}
for (const b of document.querySelectorAll('button[data-money]')) b.onclick = () => moneyDo(b.dataset.money);
for (const [id, what] of [['#bankamount', 'withdraw'], ['#changecoins', 'sell']]) {
  // Enter does nothing on its own, so that money never moves without a button saying which way.
  $(id).onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $(`button[data-money="${what}"]`).focus(); } };
}
// What the coins of each land are worth, to remind you. The numbers are those on the game's own
// "help money" page; this list only compares coins of the same land.
// count: the coin the middle column counts in. Each coin is [name, plural, worth].
const COINAGE = [
  { land: 'Ankh-Morpork', count: 'dollar', label: 'A$', note: 'Written A$: A$1 is 100 pence.', coins: [['penny', 'pence', 4], ['ten-pence', 'ten-pence', 40], ['half-dollar', 'half-dollars', 200], ['dollar', 'dollars', 400], ['ten-dollar', 'ten-dollars', 4000], ['royal', 'royals', 40000], ['crown', 'crowns', 3200000]] },
  { land: 'Lancre and the Ramtops', count: 'penny', note: 'Counted in twelves. LC 7|1|7 is 7 crowns, 1 shilling, 7 pence. LH puts hedgehogs and sovereigns in front.', coins: [['farthing', 'farthings', 3], ["ha'penny", "ha'pennies", 6], ['penny', 'pence', 12], ['tuppence', 'tuppences', 24], ['thruppence', 'thruppences', 36], ['sixpence', 'sixpences', 72], ['shilling', 'shillings', 144], ['crown', 'crowns', 1728], ['tencrown', 'tencrowns', 17280], ['sovereign', 'sovereigns', 20736], ['hedgehog', 'hedgehogs', 248832]] },
  { land: 'Agatean Empire', count: 'rhinu', note: 'Written Rh and s: 1Rh is 120 saveloy-rhinu.', coins: [['saveloy-rhinu', 'saveloy-rhinu', 4], ['quarter-rhinu', 'quarter-rhinu', 120], ['half-rhinu', 'half-rhinu', 240], ['rhinu', 'rhinu', 480], ['ten-rhinu', 'ten-rhinu', 4800], ['fifty-rhinu', 'fifty-rhinu', 24000]] },
  { land: 'Djelibeybi', count: 'talon', note: 'Added up as DjToon: DjToon 611.10 is 611 toons and one talon.', coins: [['ptascp', 'ptascps', 2], ['talon', 'talona', 20], ['toon', 'toons', 200], ['talent', 'talents', 2000], ['ra', 'ra', 20000], ['thanra', 'thanra', 100000]] },
  { land: 'Ephebe', count: 'obolus', coins: [['derechmus', 'derechmi', 2], ['hemiobolus', 'hemioboli', 8], ['obolus', 'oboli', 16], ['drachma', 'drachmae', 96], ['stater', 'staters', 192], ['decadrachma', 'decadrachmae', 960], ['mina', 'minae', 9600], ['tyrant', 'tyrants', 96000]] },
  { land: 'Genua', count: 'cent', note: 'Written like 1,2,3,4Gd: ducats, forins, livres, cents.', coins: [['cent', 'cents', 3], ['vingt-cent', 'vingt-cents', 60], ['livre', 'livres', 300], ['forin', 'forins', 3000], ['ducat', 'ducats', 30000]] },
  { land: 'Klatch', count: 'dinar', coins: [['para', 'para', 5], ['two para', 'two para', 10], ['five para', 'five para', 25], ['ten para', 'ten para', 50], ['twenty para', 'twenty para', 100], ['fifty para', 'fifty para', 250], ['dinar', 'dinar', 500], ['two dinar', 'two dinar', 1000], ['five dinar', 'five dinar', 2500], ['ten dinar', 'ten dinar', 5000], ['fifty dinar', 'fifty dinar', 25000], ['hundred dinar', 'hundred dinar', 50000], ['thousand dinar', 'thousand dinar', 500000], ['toman', 'toman', 5000000]] },
];
function drawCoins() {
  const chosen = COINAGE.find((c) => c.land === $('#coinsystem').value) || COINAGE[0];
  const [, counted, unit] = chosen.coins.find((c) => c[0] === chosen.count);
  // Each coin is told in the biggest smaller coin that goes into it exactly.
  const made = ([, , worth], i) => {
    const part = chosen.coins.slice(0, i).reverse().find((c) => worth % c[2] === 0);
    return part ? `${(worth / part[2]).toLocaleString()} ${worth === part[2] ? part[0] : part[1]}` : 'smallest';
  };
  const count = (worth) => (worth / unit).toLocaleString(undefined, { maximumFractionDigits: 3 });
  $('#cointable').replaceChildren(
    el('table', {}, el('thead', {}, el('tr', {}, ...['Coin', 'Made of', `In ${chosen.label || counted}`].map((t) => el('th', { textContent: t })))),
      el('tbody', {}, ...chosen.coins.map((c, i) => el('tr', {}, ...[c[0], made(c, i), count(c[2])].map((t) => el('td', { textContent: t })))))),
    ...(chosen.note ? [el('p', { textContent: chosen.note })] : []));
}
$('#coinsystem').replaceChildren(...COINAGE.map((c) => el('option', { textContent: c.land })));
if (COINAGE.some((c) => c.land === localStorage.getItem('coinsystem'))) $('#coinsystem').value = localStorage.getItem('coinsystem');
$('#coinsystem').onchange = () => { localStorage.setItem('coinsystem', $('#coinsystem').value); drawCoins(); };
drawCoins();

// Each tool stays open or shut as you left it. The reference starts shut.
for (const d of document.querySelectorAll('details.moneytool')) {
  const left = localStorage.getItem(d.id);
  d.open = left ? left !== 'shut' : d.id !== 'cointool';
  d.ontoggle = () => localStorage.setItem(d.id, d.open ? 'open' : 'shut');
}

// ---------------- taxi ----------------
const ringsUsed = () => JSON.parse(localStorage.getItem('taxirings') || '[]');
const oneWord = (v) => /^[\w'-]+$/.test(v);
const OTHER = '+';
// The scanned rings by region, under the ones you use most. Your taxi alias takes one word,
// so a ring with a longer name is shown but cannot be picked.
function drawTaxiRings() {
  const pick = $('#tring');
  // An open list is not rebuilt under the pointer.
  if (document.activeElement === pick && pick.options.length) return;
  const was = pick.value;
  const option = (name) => el('option', { value: name, textContent: name + (oneWord(name) ? '' : ' (more than one word)'), disabled: !oneWord(name) });
  const group = (label, names) => (names.length ? [el('optgroup', { label }, ...names.map(option))] : []);
  const names = [...new Set(user.rings.map((r) => r.name))].sort((a, b) => a.localeCompare(b));
  pick.replaceChildren(
    el('option', { value: '', textContent: names.length ? 'Pick a ring…' : 'No rings scanned yet' }),
    ...group('Used lately', ringsUsed().slice(0, 5)),
    ...group('Favourites', user.favourites.filter((n) => names.includes(n))),
    ...[...regions(), UNSORTED].flatMap((region) => group(region, names.filter((n) => regionOf(n) === region))),
    el('option', { value: OTHER, textContent: 'Other word…' }));
  pick.value = was;
  if (pick.selectedIndex < 0) pick.value = '';
  $('#totherbox').hidden = pick.value !== OTHER;
}
function drawTaxi() {
  drawTaxiRings();
  $('#tbuttons').replaceChildren(...user.taxi.map((b) => el('button', { type: 'button', textContent: b.label, title: b.cmd, onclick: () => taxi(b) })));
}
// Your aliases read one word for each blank, so anything longer would be cut short.
function taxi(b) {
  const values = { p: $('#tpassenger'), r: $('#tring').value === OTHER ? $('#tother') : $('#tring') };
  for (const [key, box] of Object.entries(values)) {
    const v = box.value.trim();
    if (b.cmd.includes(`{${key}}`) && !oneWord(v)) {
      $('#tnote').textContent = (key === 'p' ? 'Passenger' : 'Ring') + (v ? ' must be a single word.' : box.tagName === 'SELECT' ? ': pick one first.' : ': fill this in first.');
      return box.focus();
    }
  }
  $('#tnote').textContent = '';
  const ring = values.r.value.trim();
  if (b.cmd.includes('{r}')) {
    localStorage.setItem('taxirings', JSON.stringify([ring, ...ringsUsed().filter((r) => r !== ring)].slice(0, 30)));
    drawTaxi();
  }
  send({ t: 'input', line: b.cmd.replaceAll('{p}', values.p.value.trim()).replaceAll('{r}', ring) });
}
$('#tring').onchange = () => {
  const other = $('#tring').value === OTHER;
  $('#totherbox').hidden = !other;
  $('#tnote').textContent = '';
  if (other) $('#tother').focus();
};
// The last person to send you a tell, one click from being the passenger.
function noteAsker(e) {
  const m = e.kind === 'tell' && /^(?:> )?(?!You )([A-Z][\w'-]*)\b.*?\b(?:tells|asks|exclaims to)\b.*?\byou\b/.exec(e.text);
  if (!m) return;
  $('#tasked').replaceChildren(el('button', { type: 'button', textContent: `Use ${m[1]} (last tell)`, title: e.text,
    onclick: () => { $('#tpassenger').value = m[1]; $('#tring').focus(); } }));
}

// ---------------- companion ----------------
function companionHere() {
  const c = user.companion;
  return (state.scene?.things || []).some((t) => (c.name ? t.name.toLowerCase() === c.name.toLowerCase() : new RegExp(`\\b${c.word}\\b`, 'i').test(t.name)));
}
// What the game's "help horse" lists, for a horse or a camel. {c} is which, {x} is the box.
const MOUNT = [
  ['Mount', 'mount my {c}'], ['Dismount', 'dismount my {c}'], ['Dismount and lead', 'dismount my {c} and lead'], ['Lead', 'lead my {c}'],
  ['Feed', 'feed {x} to my {c}'], ['Groom', 'groom my {c}'],
  ['Needs', 'assess mount needs'], ['Health', 'assess mount health'], ['Traits', 'assess mount traits'],
  ['Put on', 'put {x} on my {c}'], ['Take off', 'get {x} from my {c}'], ['Name', 'name my {c} as {x}'],
  ['Fighting help', 'help mount fighting'],
];
// The companion buttons that only a cloud and its like understand.
const CLOUDISH = /^(?:ni$|order my |give )/;
function companionSend(cmd, word) {
  const item = $('#citem').value.trim();
  if (cmd.includes('{x}') && !item) { $('#citem').focus(); $('#citem').placeholder = 'Type it here first'; return; }
  send({ t: 'input', line: cmd.replaceAll('{c}', word).replaceAll('{x}', item) });
}
function drawMounts(word) {
  const mount = word === 'camel' ? 'camel' : 'horse';
  $('#mounttitle').textContent = `${mount[0].toUpperCase()}${mount.slice(1)} actions`;
  $('#mountbuttons').replaceChildren(...MOUNT.map(([label, cmd]) => el('button', { type: 'button', textContent: label,
    title: cmd.replaceAll('{c}', mount).replaceAll('{x}', '…'), onclick: () => companionSend(cmd, mount) })));
}
$('#mountbox').open = localStorage.getItem('mountbox') !== 'shut';
$('#mountbox').ontoggle = () => localStorage.setItem('mountbox', $('#mountbox').open ? 'open' : 'shut');

function drawCompanion() {
  if (!user) return;
  const c = user.companion, here = companionHere();
  fill('#cword', c.word);
  const where = here ? (c.name ? 'Here with you.' : `A ${c.word} is here.`) : c.place ? 'Not here. Last seen: ' + c.place : 'Not seen yet.';
  const carried = c.carrying === null ? [el('p', { textContent: `Press Look to see what your ${c.word} is carrying.` })]
    : c.carrying.length ? c.carrying.map((item) => el('button', { type: 'button', className: 'carried', textContent: item, title: 'Put this name in the item box',
      onclick: () => { $('#citem').value = item; } }))
      : [el('p', { textContent: 'Nothing.' })];
  $('#cstatus').replaceChildren(
    el('h4', { textContent: c.name || 'Your ' + c.word }),
    el('p', { className: here ? 'ok' : '', textContent: where }),
    ...(c.condition ? [el('p', { textContent: `It was ${c.condition}${c.purse ? ', and its purse ' + c.purse : ''} (${c.at}).` })] : []),
    el('h4', { textContent: 'Carrying' }), ...carried);
  const riding = ['horse', 'camel'].includes(c.word);
  const mine = c.commands.filter((b) => !(riding && CLOUDISH.test(b.cmd)));
  $('#cbuttons').replaceChildren(...mine.map((b) => el('button', { type: 'button', textContent: b.label, title: b.cmd.replaceAll('{c}', c.word),
    onclick: () => companionSend(b.cmd, c.word) })));
  drawMounts(c.word);
}
$('#cword').onchange = (e) => send({ t: 'settings', companionWord: e.target.value });

$('#recount').onclick = () => send({ t: 'check' });
$('#popout').onclick = () => window.open('/?view=supplies', 'supplies', 'popup,width=380,height=720');
$('#cpopout').onclick = () => window.open('/?view=companion', 'companion', 'popup,width=380,height=600');
const solo = new URLSearchParams(location.search).get('view');
if (solo === 'supplies' || solo === 'companion') {
  document.body.classList.add('solo');
  document.querySelectorAll('.tab').forEach((t) => { t.hidden = t.id !== 'tab-' + solo; });
  document.title = solo === 'supplies' ? 'Inventory' : 'Companion';
}

// ---------------- map ----------------
const canvas = $('#map'), ctx = canvas.getContext('2d');
const view = { data: null, image: null, x: 0, y: 0, zoom: 2, follow: true, selected: null, route: [], loading: 0, opening: true };

// The client opens close up on you: the streets and the rooms next to yours.
const HOME_ZOOM = 60;
// How far apart a map's rooms usually are.
function gapOf(rooms) {
  const near = rooms.map((a) => Math.min(...rooms.filter((b) => b !== a).map((b) => Math.hypot(a[1] - b[1], a[2] - b[2])))).sort((a, b) => a - b);
  return near[near.length >> 1] || 24;
}
function closeUp(at) {
  view.zoom = HOME_ZOOM; view.x = at.x; view.y = at.y;
  view.opening = false;
}

const picture = async (file) => {
  const image = new Image();
  image.src = '/maps/' + file;
  await image.decode().catch(() => {});
  return image;
};

// Whether the journeys drawn in a region's picture already lead from one of its rooms to another.
function journeyed(part, a, b) {
  if (!part.net) {
    part.net = new Map();
    for (const { points } of part.data0.journeys) {
      for (let i = 1; i < points.length; i++) {
        const u = String(points[i - 1]), v = String(points[i]), long = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
        for (const [from, to] of [[u, v], [v, u]]) (part.net.get(from) || part.net.set(from, []).get(from)).push([to, long]);
      }
    }
  }
  // The stretch of journey nearest to a room.
  const nearest = ([x, y]) => {
    let best = null;
    for (const { points } of part.data0.journeys) {
      for (let i = 1; i < points.length; i++) {
        const [ax, ay] = points[i - 1], [bx, by] = points[i], dx = bx - ax, dy = by - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        const off = Math.hypot(x - ax - dx * t, y - ay - dy * t);
        if (!best || off < best.off) best = { off, ends: [String(points[i - 1]), String(points[i])] };
      }
    }
    return best && best.off < 10 ? best.ends : null;
  };
  const from = nearest(a), to = nearest(b);
  if (!from || !to) return false;
  // Not so far round that it is really some other road.
  const most = Math.hypot(b[0] - a[0], b[1] - a[1]) * 2 + 60;
  const far = new Map(from.map((k) => [k, 0])), edge = [...from];
  while (edge.length) {
    const u = edge.shift();
    for (const [v, long] of part.net.get(u) || []) {
      const d = far.get(u) + long;
      if (d <= most && !(far.get(v) <= d)) { far.set(v, d); edge.push(v); }
    }
  }
  return to.some((k) => far.has(k));
}

// Where the Disc picture's ground does not suit what the maps of the towns show there.
function groundPatches(sheet) {
  const { disc } = sheet, out = [];
  const patch = (x, y, reach, over, to) => out.push({ x: (x - disc.x) / disc.scale, y: (y - disc.y) / disc.scale, r: reach / disc.scale, over, to });
  const KLATCH = 31;
  // No town stands in the sea.
  for (const p of sheet.parts.filter((q) => q.city)) patch(p.city.x, p.city.y, p.city.radius * 1.05, ['sea'], 'plain');
  for (const p of sheet.parts.filter((q) => q.region)) {
    const bare = p.id === KLATCH ? 'desert' : 'plain';
    for (const r of p.data.rooms) patch(r[1], r[2], 24, ['sea'], bare);
    // Klatch's towns stand in open sand.
    for (const [, x, y] of p.data.towns || []) patch(x, y, 70, p.id === KLATCH ? ['mountain', 'forest'] : ['mountain'], bare);
    for (const r of p.data.fields || []) patch(r[1], r[2], 26, ['plain', 'desert', 'forest', 'mountain', 'scrub'], 'field');
    const open = p.data.rooms.filter((r) => MapStyle.OASIS.test(r[3]));
    if (open.length) {
      const mean = (i) => open.reduce((n, r) => n + r[i], 0) / open.length;
      patch(mean(1), mean(2), 320, ['forest', 'mountain', 'scrub', 'plain', 'field'], 'desert');
    }
  }
  return out;
}

// Every joined map on one sheet: each part's rooms, paths and names are moved to where they
// belong on the Disc, and all the rooms are gathered into one list.
async function loadSheet(sheet) {
  await Promise.all(sheet.parts.map(async (p) => {
    const data = await (await fetch('/api/map/' + p.id)).json();
    p.image = await picture(data.file);
    // A city is only shrunk, so its own river and gardens still fit; a region is bent.
    // A walled city's picture paints the roads and river outside it too. Here the region has those.
    if (p.walled) data.walled = true;
    if (!p.region) return void (p.data = data);
    // Gardens and water are read from the picture while the rooms still match it.
    MapStyle.scenery(data, p.image);
    p.data0 = data;
    const to = (x, y) => Warp.at(p, x, y);
    // The journeys are bent in short steps, so they keep to their own way on the sheet too.
    p.journeys = (data.journeys || []).map(({ points }) => {
      const out = [to(...points[0])];
      for (let i = 1; i < points.length; i++) {
        const [ax, ay] = points[i - 1], [bx, by] = points[i], bits = Math.ceil(Math.hypot(bx - ax, by - ay) / 12) || 1;
        for (let k = 1; k <= bits; k++) out.push(to(ax + ((bx - ax) * k) / bits, ay + ((by - ay) * k) / bits));
      }
      const xs = out.map((q) => q[0]), ys = out.map((q) => q[1]);
      return { points: out, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
    });
    p.streams = (data.streams || []).map((line) => line.map(([x, y]) => to(x, y)));
    const room = ([id, x, y, ...rest]) => [id, ...to(x, y), ...rest];
    const rooms = data.rooms.map(room), moved = new Map(rooms.map((r) => [r[0], r]));
    const same = (list) => (list || []).map((r) => moved.get(r[0]));
    const words = (data.words || []).map((w) => { const [x, y] = to(w.x, w.y); return { ...w, x, y }; });
    p.data = { ...data, rooms, words, ships: (data.ships || []).map((b) => to(...b)),
      basins: (data.basins || []).map(([x1, y1, x2, y2]) => [...to(x1, y1), ...to(x2, y2)]), scenery: null, journeys: null, streams: null, trailed: true, parks: same(data.parks), ponds: same(data.ponds),
      fields: same(data.fields),
      links: data.links.map(([x1, y1, x2, y2, kind]) => [...to(x1, y1), ...to(x2, y2), kind]),
      towns: (data.towns || []).map(([name, x, y]) => [name, ...to(x, y)]),
      tags: (data.tags || []).map(([x, y, name]) => [...to(x, y), name]) };
  }));
  sheet.rooms = sheet.parts.flatMap((p) => (p.region ? p.data.rooms
    : p.data.rooms.map(([id, x, y, ...rest]) => [id, ...Warp.at(p, x, y), ...rest])));
  // The roads of the regions and those between maps, joined into one net so that they meet.
  // Magic ways and the like are only hinted at; walking still knows them all.
  const roads = [], doors = [], fixed = new Set(sheet.rooms.map((r) => String([r[1], r[2]])));
  // Each city is fitted so that its gates sit where its region's picture draws them, within a few
  // steps. What the picture puts there is moved onto the gate itself, so that roads meet it, and
  // what the picture draws inside the city is left to the city.
  const cities = sheet.parts.filter((p) => p.city);
  const streets = new Set(cities.flatMap((p) => p.data.rooms.map((r) => String(Warp.at(p, r[1], r[2])))));
  const under = ([x, y], share = 0.8) => cities.some((p) => Math.hypot(x - p.city.x, y - p.city.y) < p.city.radius * share);
  const span = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // [where the picture has it, the gate that goes there]
  const moves = [];
  for (const line of sheet.joins) {
    const [a, b] = [line[0], line[line.length - 1]];
    for (const [gate, there] of [[a, b], [b, a]]) {
      if (line.length === 2 && streets.has(String(gate)) && !streets.has(String(there)) && span(gate, there) < 40) moves.push([there, gate]);
    }
  }
  // A pinned city meets the region's own roads, so the straight ways out that its exits would
  // draw beside them are left off. A road of the region's ending at such a way out goes onto it.
  const pinned = new Set(cities.filter((p) => p.walled).flatMap((p) => p.data.rooms.map((r) => String(Warp.at(p, r[1], r[2])))));
  const doubled = (line) => pinned.has(String(line[0])) || pinned.has(String(line[line.length - 1]));
  for (const line of sheet.joins.filter(doubled)) {
    for (const end of [line[0], line[line.length - 1]]) if (pinned.has(String(end))) moves.push([end, end]);
  }
  const gates = new Set(moves.map(([, gate]) => String(gate)));
  const atGate = (point) => {
    let best = null;
    for (const [there, gate] of moves) {
      const off = span(point, there);
      if (off < 14 && (!best || off < best.off)) best = { off, gate };
    }
    return best ? best.gate : point;
  };
  // The pieces of a road that lie outside the cities.
  const outside = (points) => {
    const pieces = [[]];
    for (const point of points.map(atGate)) {
      const piece = pieces[pieces.length - 1];
      if (under(point) && !gates.has(String(point))) pieces.push([]);
      else if (String(point) !== String(piece[piece.length - 1])) piece.push(point);
    }
    return pieces.filter((piece) => piece.length > 1);
  };
  const lay = (line) => {
    for (const piece of outside(line)) for (let i = 1; i < piece.length; i++) roads.push([...piece[i - 1], ...piece[i]]);
  };
  // A region's picture marks the ways into its cities. The city itself is there, so those marks,
  // drawn at the region's far larger size, are left off.
  const towns = new Set(cities.map((p) => p.id));
  for (const p of sheet.parts.filter((q) => q.region)) {
    p.data = { ...p.data, rooms: p.data.rooms.filter((r) => !towns.has(r[8]) && !under([r[1], r[2]], 1)) };
    // Nor its words for what the city's own say, or a town's name a second time.
    const named = new Set([...(p.data.towns || []).map(([name]) => name), ...cities.map((c) => c.name)].map((n) => n.toLowerCase()));
    p.data.words = p.data.words.filter((w) => !under([w.x, w.y], 1) && !named.has(w.lines.join(' ').toLowerCase()));
  }
  // A join that only repeats a region's own journey, on a slightly different line, is left out.
  const home = new Map(sheet.parts.filter((q) => q.data0).flatMap((q) => q.data0.rooms.map((r) => [String(Warp.at(q, r[1], r[2])), [q, [r[1], r[2]]]])));
  for (const line of sheet.joins) {
    const a = home.get(String(line[0])), b = home.get(String(line[line.length - 1]));
    if (doubled(line) || (a && b && a[0] === b[0] && journeyed(a[0], a[1], b[1]))) continue;
    lay(line);
  }
  for (const p of sheet.parts.filter((q) => q.region)) {
    // No roads are ruled across the Oasis: it is open ground.
    const open = new Set(p.data.rooms.filter((r) => MapStyle.OASIS.test(r[3])).map((r) => String([r[1], r[2]])));
    // Nor between one patch of corn and the next: that would look like a town's worth of roads.
    const sown = new Set((p.data.fields || []).map((r) => String([r[1], r[2]])));
    for (const l of p.data.links) {
      if (open.has(String([l[0], l[1]])) || open.has(String([l[2], l[3]]))) continue;
      if (sown.has(String([l[0], l[1]])) && sown.has(String([l[2], l[3]]))) continue;
      if (l[4] === 'street') lay([[l[0], l[1]], [l[2], l[3]]]);
      else if (l[4] !== 'journey') doors.push(l);
    }
  }
  const once = new Map(roads.map((l) => [[String([l[0], l[1]]), String([l[2], l[3]])].sort().join(' '), l]));
  sheet.trails = WorldArt.chain([...once.values()]).map((line) => WorldArt.pen(WorldArt.thin(line, fixed)));
  sheet.trails.push(...sheet.parts.flatMap((p) => p.journeys || []).flatMap(({ points }) => outside(points)).map((points) => {
    const xs = points.map((q) => q[0]), ys = points.map((q) => q[1]);
    return { points, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
  }));
  sheet.doorways = WorldArt.chain(doors).map((line) => WorldArt.pen(line));
  // The roads that reach a gate, to be drawn again over the city's ground.
  const walls = cities.filter((p) => p.walled);
  sheet.approaches = sheet.trails.filter((line) => line.points.some((point) => gates.has(String(point))
    || walls.some(({ city }) => Math.hypot(point[0] - city.x, point[1] - city.y) < city.radius * 1.4)));
  sheet.ground = WorldArt.prepare(await picture(sheet.disc.file), groundPatches(sheet));
  // A walled city's own picture says where the river passes it, which the region's does only roughly:
  // the region's river stops at the city's end of it and goes on as the city draws it.
  for (const p of cities.filter((c) => c.river)) {
    const path = p.river.map(([x, y]) => Warp.at(p, x, y)), [start] = path;
    const by = ([x, y]) => x >= start[0] && Math.hypot(x - p.city.x, y - p.city.y) < p.city.radius * 3.5;
    for (const region of sheet.parts.filter((q) => q.region && q.streams)) {
      if (!region.streams.some((line) => line.some(by))) continue;
      // Each line, cut into what is left of it clear of the city.
      const pieces = region.streams.flatMap((line) => line.reduce((all, point) => {
        if (by(point)) all.push([]);
        else all[all.length - 1].push(point);
        return all;
      }, [[]])).filter((piece) => piece.length > 1);
      let best = null;
      for (const piece of pieces) {
        for (const last of [true, false]) {
          const end = piece[last ? piece.length - 1 : 0], far = Math.hypot(end[0] - start[0], end[1] - start[1]);
          if (!best || far < best.far) best = { piece, last, far };
        }
      }
      if (best) {
        if (!best.last) best.piece.reverse();
        best.piece.push(...path);
      } else pieces.push(path);
      region.streams = pieces;
    }
  }
  if (sheet.ground) WorldArt.streams(sheet);
  sheet.waters = sheet.ground ? WorldArt.mouths(sheet) : [];
  const { disc } = sheet;
  // Where rooms and roads are, so no peak or tree is drawn over them.
  const cell = (x, y) => (((x - disc.x) / disc.scale / 12) | 0) + ',' + (((y - disc.y) / disc.scale / 12) | 0);
  sheet.busy = new Set(sheet.rooms.map((r) => cell(r[1], r[2])));
  for (const { points } of sheet.trails) {
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i], bits = Math.ceil(Math.hypot(bx - ax, by - ay) / 18) || 1;
      for (let k = 0; k <= bits; k++) sheet.busy.add(cell(ax + ((bx - ax) * k) / bits, ay + ((by - ay) * k) / bits));
    }
  }
  return sheet;
}

// Where a position on map "id" falls in the current view, or null if the view lacks that map.
function place(id, x, y) {
  if (view.data?.id === id) return { x, y };
  // Open country (map 99) is the Disc itself, which the sheet is drawn over.
  if (id === 99 && view.data?.disc) { const d = view.data.disc; return { x: d.x + x * d.scale, y: d.y + y * d.scale }; }
  const p = view.data?.parts?.find((part) => part.id === id);
  if (!p) return null;
  const [X, Y] = Warp.at(p, x, y);
  return { x: X, y: Y };
}

async function loadMap(id) {
  // Open country is on the world map; Quow's own whole Disc map does not work on its own.
  if (id === 99) id = 0;
  const ticket = ++view.loading;
  // The joined sheet is put together once and kept: you come back to it from indoors.
  const data = id === 0 && view.sheet ? view.sheet : await (await fetch('/api/map/' + id)).json();
  if (!data || ticket !== view.loading) return;
  const image = id === 0 ? null : await picture(data.file);
  if (id === 0 && !view.sheet) view.sheet = await loadSheet(data);
  if (ticket !== view.loading) return;
  if (id !== 0 && view.data?.id === 0) view.worldZoom = view.zoom;
  if (id === 0 && view.data?.id !== 0) view.mapZoom = view.zoom;
  else if (id !== 0 && view.data?.id === 0) view.zoom = view.mapZoom;
  view.data = data; view.image = image;
  // A building's own map opens close enough for every room to carry its name.
  data.building = id !== 0 && id !== 99 && !view.sheet?.parts.some((p) => p.id === id);
  if (data.building && data.rooms.length > 2) {
    data.gap ||= gapOf(data.rooms);
    if (view.redrawn) view.zoom = view.buildingZoom || Math.max(2, Math.min(6, 112 / data.gap));
  }
  // A building cut from a city's picture is shown whole, with its way out.
  if (data.span) {
    const box = canvas.parentElement;
    view.zoom = Math.max(1, Math.min(6, box.clientWidth / (data.span[0] + 50), box.clientHeight / (data.span[1] + 60)));
  }
  view.byId = new Map(data.rooms.map((r) => [r[0], r]));
  $('#mapselect').value = id;
  const at = state.room && place(state.room.map, state.room.x, state.room.y);
  // A building cut from a city's picture opens on its own corner of it.
  view.x = at ? at.x : data.centre?.[0] ?? data.width / 2;
  view.y = at ? at.y : data.centre?.[1] ?? data.height / 2;
  // The joined sheet opens showing all of it.
  if (id === 0) {
    const box = canvas.parentElement;
    const [left, top, right, bottom] = data.focus;
    view.zoom = Math.min(box.clientWidth / (right - left), box.clientHeight / (bottom - top));
    view.x = (left + right) / 2; view.y = (top + bottom) / 2;
    if (view.opening && at) closeUp(at);
    else if (view.indoors && at) { view.zoom = view.worldZoom; view.x = at.x; view.y = at.y; }
    view.indoors = false;
    if (!at && view.follow && inside(state.room)) { view.indoors = true; return void loadMap(state.room.map); }
  } else view.opening = false;
  draw();
}

// Somewhere with a map of its own that the joined sheet lacks. (99 is open country.)
const inside = (r) => r?.map != null && r.map !== 99 && !view.sheet?.parts.some((p) => p.id === r.map);

function room() {
  const r = state.room;
  view.route = [];
  $('#exits').replaceChildren(...(r?.exits || []).map((e) => el('button', {
    textContent: e.cmd, onclick: () => send({ t: 'input', line: e.cmd }),
  })));
  if (solo) return;
  if (!r || r.map == null) {
    if (r) $('#pick').textContent = `You are in ${r.name || 'an unmapped place'} (not on the map).`;
    return draw();
  }
  $('#pick').textContent = 'You are in: ' + r.name;
  if (view.follow) {
    const at = place(r.map, r.x, r.y);
    // Indoors the world map gives way to the building's own map, and comes back outside.
    if (view.indoors && !inside(r)) return void loadMap(0);
    // Open country that is not on the joined sheet leaves it where it is.
    if (!at && view.data && (view.data.id !== 0 || inside(r))) {
      if (view.data.id === 0) view.indoors = true;
      return void loadMap(r.map);
    }
    // Where you are was not known when the map opened.
    if (at && view.opening && view.data?.id === 0) closeUp(at);
    else if (at) { view.x = at.x; view.y = at.y; }
  }
  if (view.selected === r.id) view.selected = null;
  else if (view.selected) send({ t: 'route', room: view.selected });
  draw();
}

// ---------------- who is in the rooms around you ----------------
// The game's written map says it in words: "a stevedore is one east and one northeast". The words
// are followed along the map's own paths to the room, and the room is marked.
const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const BARE = '(?:(?:north|south)(?:east|west)?|east|west)';
const STEP = `(?:${NUMBERS.join('|')}) (?:miles? )?${BARE}`;
const STEPS = `${STEP}(?:(?:, | and )${STEP})*`;
const WAYS = { north: [0, -1, 'n'], south: [0, 1, 's'], east: [1, 0, 'e'], west: [-1, 0, 'w'],
  northeast: [1, -1, 'ne'], northwest: [-1, -1, 'nw'], southeast: [1, 1, 'se'], southwest: [-1, 1, 'sw'] };

function readNearby(written) {
  // Doors, exits and how far you can see are on the map already.
  const text = written.replace(/\x1b?\[\d*z|mxp<[^>]*>/gi, '').replace(/\s+/g, ' ')
    .replace(new RegExp(`the limit of your vision is (?:${STEPS})(?: from here)?`, 'gi'), '')
    .replace(new RegExp(`(?:an? )?\\b(?:doors?|exits?) ${BARE}(?:(?:, | and )${BARE})* of (?:here|${STEPS})`, 'gi'), '')
    .replace(/\b(black|brown|green) and (white|yellow)\b/gi, '$1-$2');
  const found = [];
  for (const m of text.matchAll(new RegExp(`(.*?)\\b(?:is|are) (${STEPS})`, 'gi'))) {
    const who = m[1].split(/,| and /).map((s) => s.trim()).filter((s) => s && !/^(?:and|from here)?\.?$/i.test(s));
    const steps = [...m[2].matchAll(new RegExp(`(\\w+) (?:miles? )?(${BARE})`, 'gi'))]
      .flatMap(([, n, way]) => Array(NUMBERS.indexOf(n.toLowerCase()) + 1).fill(way.toLowerCase()));
    if (who.length) found.push({ who, steps });
  }
  return found;
}

const graphs = new Map();
function graphOf(id) {
  if (!graphs.has(id)) graphs.set(id, fetch('/api/map/' + id).then((r) => r.json()).then((d) => {
    const next = new Map();
    const add = (from, to) => { const key = from.join(); if (!next.has(key)) next.set(key, []); next.get(key).push(to); };
    for (const [x1, y1, x2, y2] of d.links) { add([x1, y1], [x2, y2]); add([x2, y2], [x1, y1]); }
    return { next, rooms: new Map(d.rooms.map((r) => [r[0], [r[1], r[2]]])) };
  }));
  return graphs.get(id);
}

// Each step goes to the neighbouring room that lies most nearly that way.
function follow(graph, start, steps, exits) {
  let at = start;
  for (let i = 0; i < steps.length; i++) {
    const [dx, dy, cmd] = WAYS[steps[i]];
    // The first step is known for certain from the room's own exits.
    // In open country the exit is "journey e" rather than "e".
    const exit = i === 0 && exits.find((e) => e.cmd.replace(/^(?:journey|walk) /, '') === cmd);
    if (exit && graph.rooms.has(exit.to)) { at = graph.rooms.get(exit.to); continue; }
    let best = null, most = 0.75;
    for (const to of graph.next.get(at.join()) || []) {
      const x = to[0] - at[0], y = to[1] - at[1];
      const near = (x * dx + y * dy) / (Math.hypot(x, y) * Math.hypot(dx, dy) || 1);
      if (near > most) { best = to; most = near; }
    }
    if (!best) return null;
    at = best;
  }
  return at;
}

// "One east and one north" may only be walkable north first, so the other orders are tried too.
function orders(steps, seen = new Set()) {
  if (steps.length < 2) return [steps];
  const all = [];
  for (let i = 0; i < steps.length && all.length < 60; i++) {
    for (const rest of orders([...steps.slice(0, i), ...steps.slice(i + 1)])) {
      const order = [steps[i], ...rest], key = order.join();
      if (!seen.has(key)) { seen.add(key); all.push(order); }
    }
  }
  return all;
}

// "map door text" says the same in the game window, and often sees further. The latest look wins.
let looked = null, askedAt = 0, looking = '', partLine = '';
function watchSight(data) {
  const lines = (partLine + data).split('\n');
  partLine = lines.pop().slice(-2000);
  for (const raw of lines) {
    // Your own command, echoed. A prompt with no line end can stand in front of it.
    const echo = raw.indexOf('\x1b[36m> ');
    if (echo >= 0) {
      if (/^(?:map|mdt)\b/.test(raw.slice(echo + 7))) askedAt = Date.now();
      looking = '';
      continue;
    }
    const line = raw.replace(/\x1b\[[0-9;?]*[A-Za-z]|\x1b?MXP<[^>]*>|[\r\x07]/g, '').replace(/^(?:> )+/, '').trim();
    // The game wraps a long look over several lines: it is read when its sentence ends.
    looking = line ? `${looking} ${line}`.trim().slice(-4000) : '';
    if (!/[.!]$/.test(line)) continue;
    const text = looking;
    looking = '';
    // Someone quoting a look is not one.
    if (/\b(?:tells you|says|asks|exclaims)\b[^:]*:|^\(/.test(text)) continue;
    if (!new RegExp(`\\b(?:is|are) ${STEPS}`, 'i').test(text)) continue;
    const plainly = new RegExp(`the limit of your vision is ${STEPS}|\\b(?:doors?|exits?) ${BARE}(?:(?:, | and )${BARE})* of (?:here|${STEPS})`, 'i');
    if (Date.now() - askedAt > 5000 && !plainly.test(text)) continue;
    looked = { text, at: Date.now() };
    clearTimeout(nearTimer);
    nearTimer = setTimeout(findNearby, 150);
  }
}

// "two Imperial guards" are two.
const headsIn = (who) => who.reduce((sum, w) => {
  const first = w.split(' ')[0].toLowerCase();
  return sum + (NUMBERS.indexOf(first) + 1 || (first === 'ten' ? 10 : Number(first) || 1));
}, 0);

// The Room tab: what is in sight, one room to a heading, nearest first.
function drawByRoom() {
  const fresh = looked && looked.at > movedAt && looked.at >= writtenAt;
  // The game's own written map is still good if it came with this room.
  const sent = writtenAt > movedAt - 500 ? state.written || '' : '';
  const rooms = new Map();
  const at = (steps) => {
    const count = new Map();
    for (const way of steps) count.set(way, (count.get(way) || 0) + 1);
    const key = [...count].map((c) => c.join()).sort().join(';');
    if (!rooms.has(key)) rooms.set(key, { far: steps.length, name: [...count].map(([way, n]) => `${n} ${way}`).join(', ') || 'Here', who: [], ways: new Map(), edge: false });
    return rooms.get(key);
  };
  const steps = (said) => [...said.matchAll(new RegExp(`(\\w+) (?:miles? )?(${BARE})`, 'gi'))]
    .flatMap(([, n, way]) => Array(NUMBERS.indexOf(n.toLowerCase()) + 1).fill(way.toLowerCase()));
  for (const t of state.scene?.things || []) at([]).who.push(t.name);
  for (const { who, steps: path } of readNearby(fresh ? looked.text : sent)) at(path).who.push(...who);
  // Doors and exits stay put, so they are taken from both.
  for (const text of [sent, fresh ? looked.text : '']) {
    const clean = text.replace(/\x1b?\[\d*z|mxp<[^>]*>/gi, '').replace(/\s+/g, ' ');
    for (const m of clean.matchAll(new RegExp(`\\b(door|exit)s? (${BARE}(?:(?:, | and )${BARE})*) of (here|${STEPS})`, 'gi'))) {
      const ways = at(steps(m[3])).ways, kind = m[1].toLowerCase();
      if (!ways.has(kind)) ways.set(kind, new Set());
      for (const way of m[2].toLowerCase().split(/, | and /)) ways.get(kind).add(way);
    }
    for (const m of clean.matchAll(new RegExp(`the limit of your vision is (${STEPS})`, 'gi'))) at(steps(m[1])).edge = true;
  }
  const list = [...rooms.values()].filter((r) => r.who.length || r.ways.size).sort((a, b) => a.far - b.far || a.name.localeCompare(b.name));
  $('#byroom').replaceChildren(...list.flatMap((r) => [
    el('h4', { textContent: r.edge ? `${r.name} (edge of sight)` : r.name }),
    ...r.who.map((name) => el('div', { textContent: name[0].toUpperCase() + name.slice(1) })),
    ...[...r.ways].map(([kind, ways]) => el('div', { className: 'way', textContent: `${kind[0].toUpperCase() + kind.slice(1)}${ways.size > 1 ? 's' : ''}: ${[...ways].join(', ')}` })),
  ]));
}

let nearby = [], writtenAt = 0, movedAt = 0, nearTimer = null;
async function findNearby() {
  drawByRoom();
  const room = state.room;
  const fresh = looked && looked.at > movedAt && looked.at >= writtenAt;
  const written = fresh ? looked.text : writtenAt > movedAt - 500 ? state.written : '';
  const asOf = [writtenAt, looked?.at].join();
  nearby = [];
  // An old written map would put people round the wrong room.
  if (room?.map && room.known && written) {
    const graph = await graphOf(room.map);
    if (room !== state.room || asOf !== [writtenAt, looked?.at].join()) return;
    const rooms = new Map();
    for (const { who, steps } of readNearby(written)) {
      let spot = null;
      for (const order of orders(steps.slice(0, 7))) if ((spot = follow(graph, [room.x, room.y], order, room.exits || []))) break;
      if (!spot) continue;
      const key = spot.join();
      if (!rooms.has(key)) rooms.set(key, { x: spot[0], y: spot[1], who: [] });
      rooms.get(key).who.push(...who);
    }
    nearby = [...rooms.values()];
  }
  draw();
}

// A round badge with how many are there, and who when there is room to say.
function drawNearby(sx, sy, at) {
  if (!nearby.length) return;
  const step = place(state.room.map, state.room.x + 32, state.room.y);
  const named = step && Math.abs(sx(step.x) - sx(at.x)) >= 40;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '600 11px system-ui, sans-serif';
  const labels = [], taken = [];
  for (const n of nearby) {
    const p = place(state.room.map, n.x, n.y);
    if (!p) continue;
    let x = sx(p.x), y = sy(p.y);
    // Out in the country the next room can be off the edge: it is marked at the edge, that way.
    const hx = sx(at.x), hy = sy(at.y), w = canvas.clientWidth, h = canvas.clientHeight;
    const reach = Math.min(1, x === hx ? 1 : ((x > hx ? w - 40 : 40) - hx) / (x - hx), y === hy ? 1 : ((y > hy ? h - 16 : 32) - hy) / (y - hy));
    if (reach > 0 && reach < 1) { x = hx + (x - hx) * reach; y = hy + (y - hy) * reach; }
    // A name of its own, with no "a" or "two" before it, is most likely a player.
    const player = (w) => /^[A-Z]/.test(w) && !/^(?:an?|the|some|one|two|three|four|five|six|seven|eight|nine|ten|\d+)\b/i.test(w);
    const first = n.who.find(player) || n.who[0];
    ctx.fillStyle = n.who.some(player) ? '#1f6fd0' : '#b8341f';
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, named ? 9 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (!named) continue;
    ctx.fillStyle = '#fff';
    ctx.fillText(String(headsIn(n.who)), x, y + 0.5);
    let label = first.replace(/^(?:an?|the) /i, '');
    if (label.length > 22) label = label.slice(0, 21) + '…';
    const more = headsIn(n.who) - headsIn([first]);
    if (more) label += ` +${more}`;
    taken.push([x - 10, y - 10, x + 10, y + 10]);
    labels.push({ label, x, y });
  }
  // Names go on once every badge is down: above its own, or below, or beside, wherever is clear.
  for (const { label, x, y } of labels) {
    const width = ctx.measureText(label).width + 8, half = width / 2, w = canvas.clientWidth;
    const clear = (b) => taken.every((t) => b[0] >= t[2] || b[2] <= t[0] || b[1] >= t[3] || b[3] <= t[1]);
    const box = [[0, -19], [0, 19], [half + 12, 0], [-half - 12, 0], [0, -35], [0, 35]]
      .map(([dx, dy]) => { const cx = Math.max(half + 2, Math.min(w - half - 2, x + dx)); return [cx - half, y + dy - 8, cx + half, y + dy + 7]; })
      .find(clear);
    if (!box) continue;
    taken.push(box);
    ctx.fillStyle = 'rgba(14,18,26,.88)';
    ctx.fillRect(box[0], box[1], width, 15);
    ctx.fillStyle = '#fff';
    ctx.fillText(label, box[0] + half, box[1] + 8);
  }
  ctx.restore();
}

// Out in the country one step is a long way: the view draws back until the next room is in sight,
// and the track you are on is dotted in, since nothing else there shows it.
const STEP_PIXELS = 150;
let trail = [];
async function surroundings() {
  const r = state.room;
  trail = [];
  if (!r?.map || !r.known) return draw();
  const graph = await graphOf(r.map);
  if (r !== state.room) return;
  if (r.map === 99) {
    const seen = new Set([[r.x, r.y].join()]), queue = [[r.x, r.y]];
    for (let i = 0; i < queue.length && i < 300; i++) {
      for (const to of graph.next.get(queue[i].join()) || []) {
        trail.push([queue[i], to]);
        if (!seen.has(to.join())) { seen.add(to.join()); queue.push(to); }
      }
    }
  }
  const here = view.follow && view.data?.id === 0 && place(r.map, r.x, r.y);
  if (here) {
    const steps = (r.exits || []).map((e) => graph.rooms.get(e.to)).filter(Boolean)
      .map(([x, y]) => place(r.map, x, y)).map((p) => Math.hypot(p.x - here.x, p.y - here.y)).filter((d) => d > 0).sort((a, b) => a - b);
    const liked = view.liked || HOME_ZOOM;
    view.zoom = steps.length ? Math.min(liked, STEP_PIXELS / steps[steps.length >> 1]) : liked;
    view.x = here.x; view.y = here.y;
  }
  draw();
}

function drawTrail(sx, sy) {
  if (!trail.length || view.data.id !== 0) return;
  const point = ([x, y]) => { const p = place(99, x, y); return [sx(p.x), sy(p.y)]; };
  ctx.save();
  ctx.strokeStyle = '#6b4a2b'; ctx.fillStyle = '#6b4a2b'; ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
  ctx.beginPath();
  for (const [a, b] of trail) { ctx.moveTo(...point(a)); ctx.lineTo(...point(b)); }
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [, b] of trail) { ctx.beginPath(); ctx.arc(...point(b), 4, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

function draw() {
  const box = canvas.parentElement, ratio = window.devicePixelRatio || 1;
  const w = box.clientWidth, h = box.clientHeight;
  canvas.width = w * ratio; canvas.height = h * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  // A map with no room to show in has nothing to draw.
  if (!view.data || !w || !h) return;
  ctx.imageSmoothingEnabled = false;
  const z = view.zoom, sx = (x) => (x - view.x) * z + w / 2, sy = (y) => (y - view.y) * z + h / 2;
  // The whole-Disc map is scenery rather than rooms and exits, so it keeps its picture.
  const styled = (data) => view.redrawn && data.id !== 99 && data.rooms.length > 2;
  const plain = (image, x, y) => { if (image.naturalWidth) ctx.drawImage(image, x, y, image.naturalWidth * z, image.naturalHeight * z); };
  if (view.data.parts) drawSheet(sx, sy, z, w, h, styled, plain);
  else if (styled(view.data)) MapStyle.draw(ctx, view.data, view.image, sx, sy, z, w, h);
  else plain(view.image, sx(0), sy(0));

  drawTrail(sx, sy);
  const dot = (id, colour, radius) => {
    const r = view.byId.get(id);
    if (!r) return;
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(sx(r[1]), sy(r[2]), radius, 0, Math.PI * 2); ctx.fill();
  };
  if (view.route.length) {
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3; ctx.beginPath();
    let down = false;
    for (const id of [state.room?.id, ...view.route]) {
      const r = view.byId.get(id);
      if (!r) { down = false; continue; }
      ctx[down ? 'lineTo' : 'moveTo'](sx(r[1]), sy(r[2]));
      down = true;
    }
    ctx.stroke();
  }
  for (const id of Object.keys(user?.bookmarks || {})) dot(id, '#c060ff', 4);
  if (view.selected) dot(view.selected, '#ff5040', 5);
  const at = state.room && place(state.room.map, state.room.x, state.room.y);
  if (at) { drawNearby(sx, sy, at); wizard(sx(at.x), sy(at.y)); }
  // Over the top of you, so a note on the room you are standing in still shows.
  for (const n of openNotes()) { const p = n.room && place(n.map, n.x, n.y); if (p) questMark(sx(p.x), sy(p.y)); }
}

function drawSheet(sx, sy, z, w, h, styled, plain) {
  MapStyle.paper(ctx, sx, sy, z, w, h);
  const { ground, disc, busy } = view.data;
  const dx = (x) => sx(disc.x + x * disc.scale), dy = (y) => sy(disc.y + y * disc.scale);
  if (ground) WorldArt.draw(ctx, dx, dy, z * disc.scale, w, h, busy);
  const part = (p) => {
    if (sx(p.left) > w || sx(p.left + p.w) < 0 || sy(p.top) > h || sy(p.top + p.h) < 0) return;
    const px = (x) => (p.region ? sx(x) : sx(x * p.scale + p.ox)), py = (y) => (p.region ? sy(y) : sy(y * p.scale + p.oy));
    // Zoomed right out there is room for the names of lands, not of towns.
    p.data.quiet = z < 0.06;
    if (styled(p.data)) return MapStyle.draw(ctx, p.data, p.image, px, py, z * p.scale, w, h, true, 4);
    // Quow's own look: the rooms as dots, since his pictures cannot be bent to fit.
    ctx.fillStyle = '#5a4020';
    for (const r of p.data.rooms) ctx.fillRect(px(r[1]) - 1, py(r[2]) - 1, 3, 3);
  };
  WorldArt.trails(ctx, view.data.trails, view.data.doorways, sx, sy, z, w, h);
  if (ground) WorldArt.bridges(ctx, view.data, sx, sy, z, z * disc.scale, w, h);
  view.data.parts.filter((p) => !p.city).forEach(part);
  const cities = view.data.parts.filter((p) => p.city);
  for (const p of cities) {
    WorldArt.town(ctx, p.data.rooms, (x) => sx(x * p.scale + p.ox), (y) => sy(y * p.scale + p.oy), p.city.radius * z);
  }
  // The built-up ground is painted over the ends of the roads: bring them on to the gates.
  ctx.save();
  ctx.beginPath();
  for (const { city } of cities) {
    ctx.moveTo(sx(city.x + city.radius * 1.6), sy(city.y));
    ctx.arc(sx(city.x), sy(city.y), city.radius * 1.6 * z, 0, Math.PI * 2);
  }
  ctx.clip();
  WorldArt.trails(ctx, view.data.approaches, [], sx, sy, z, w, h);
  ctx.restore();
  WorldArt.waters(ctx, view.data.waters, sx, sy, z, z * disc.scale);
  cities.forEach(part);
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.lineWidth = 3;
  const name = (text, x, y, font) => {
    ctx.font = font; ctx.strokeStyle = 'rgba(253,246,227,.92)'; ctx.strokeText(text, x, y);
    ctx.fillStyle = '#4a3010'; ctx.fillText(text, x, y);
  };
  for (const p of view.data.parts) {
    if (p.city && (z >= 0.06 || p.id === 1)) name(p.name, sx(p.city.x), sy(p.city.y - p.city.radius) - 2, 'bold 13px Georgia, serif');
  }
  if (ground) WorldArt.lettering(ctx, dx, dy, z * disc.scale);
  WorldArt.frame(ctx, w, h);
  ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
}

// You on the map: the same figure as in the room and the Me tab.
function wizard(x, y) {
  ctx.save();
  // A pale pool underneath, so you stand out from the streets.
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.strokeStyle = '#201808'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(x, y, 13, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.translate(x, y); ctx.scale(0.75, 0.75);
  Avatar.draw(ctx, Avatar.merge(user?.appearance));
  ctx.restore();
}

function roomAt(ev) {
  if (!view.data) return null;
  const rect = canvas.getBoundingClientRect();
  const x = (ev.clientX - rect.left - rect.width / 2) / view.zoom + view.x;
  const y = (ev.clientY - rect.top - rect.height / 2) / view.zoom + view.y;
  let best = null, dist = (14 / view.zoom) ** 2;
  for (const r of view.data.rooms) {
    const d = (r[1] - x) ** 2 + (r[2] - y) ** 2;
    if (d < dist) { dist = d; best = r; }
  }
  return best;
}

const offers = (r) => (r?.[6] ? [r[6].kind, r[6].icon].filter(Boolean).join(': ') : '');

// What the selected room is, what it sells and who is there.
async function details(id) {
  $('#details').replaceChildren();
  const d = await (await fetch('/api/room/' + id)).json().catch(() => null);
  if (!d || view.selected !== id) return;
  const goods = [...d.sells, ...d.traded];
  $('#details').replaceChildren(
    ...openNotes().filter((n) => n.room === id).map((n) => el('div', {}, el('b', { textContent: 'Your note: ' }), n.text)),
    ...(d.kind ? [el('div', {}, el('b', { textContent: [d.kind, d.icon].filter(Boolean).join(': ') }))] : []),
    ...(d.people.length ? [el('div', { textContent: 'Here: ' + d.people.join(', ') })] : []),
    ...(goods.length ? [el('table', {}, ...goods.map((g) => el('tr', {}, el('td', { textContent: g.item }), el('td', { textContent: g.price }))))] : []));
}

function select(id, label) {
  view.selected = id; view.route = [];
  details(id);
  $('#pick').textContent = 'Selected: ' + label;
  send({ t: 'route', room: id });
  draw();
}

function showRoute(m) {
  if (m.room !== view.selected) return;
  view.route = (m.steps || []).map((s) => s.to);
  const r = view.byId?.get(m.room);
  // A way into somewhere with its own map goes by that map's name, and can be looked into.
  const name = !r ? 'selected room' : r[8] && !r[6] ? r[7] : r[3];
  const inner = r?.[8] ? [' ', el('button', { textContent: r[8] === view.data.city ? 'See outside' : 'See inside', onclick: async () => {
    view.indoors = view.data.id === 0; setFollow(false); await loadMap(r[8]);
    // Open on the room behind the door.
    const behind = view.byId?.get(r[0]);
    // A page that fits its whole building stays as it is.
    if (behind && !view.data.span) { view.x = behind[1]; view.y = behind[2]; draw(); }
  } })] : [];
  const walk = el('button', { textContent: 'Walk there', onclick: () => send({ t: 'walk', room: m.room }) });
  const marked = user.bookmarks[m.room] !== undefined;
  const mark = el('button', { textContent: marked ? 'Remove bookmark' : 'Bookmark', onclick: () => {
    const b = { ...user.bookmarks };
    if (marked) delete b[m.room]; else b[m.room] = name;
    send({ t: 'settings', bookmarks: b });
    mark.disabled = true;
  } });
  $('#pick').replaceChildren(`${name}: ${m.steps ? m.steps.length + ' moves ' : 'no known route '}`, ...(m.steps ? [walk] : []), ' ', mark, ...inner);
  draw();
}

let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!drag) { const over = roomAt(e); canvas.title = over ? [over[3], offers(over)].filter(Boolean).join('\n') : ''; return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
  drag.moved = true; setFollow(false);
  view.x -= dx / view.zoom; view.y -= dy / view.zoom;
  drag.x = e.clientX; drag.y = e.clientY;
  draw();
});
canvas.addEventListener('pointerup', (e) => {
  const moved = drag?.moved;
  drag = null;
  if (moved) return;
  const r = roomAt(e);
  if (r && r[0] !== view.selected) select(r[0], r[3]);
});
canvas.addEventListener('dblclick', (e) => { const r = roomAt(e); if (r) send({ t: 'walk', room: r[0] }); });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.25 : 0.8); }, { passive: false });
function zoom(f) { view.opening = false; view.zoom = Math.max(view.data?.id === 0 ? 0.008 : 0.25, Math.min(view.data?.id === 0 ? 90 : 8, view.zoom * f)); if (view.data?.building) view.buildingZoom = view.zoom; if (view.data?.id === 0) view.liked = view.zoom; draw(); }
function setStyle(redrawn) {
  view.redrawn = redrawn;
  localStorage.setItem('redrawn', redrawn ? '1' : '0');
  $('#newstyle').classList.toggle('on', redrawn);
  draw();
}
$('#showkey').onclick = (e) => { $('#key').hidden = !$('#key').hidden; e.target.classList.toggle('on', !$('#key').hidden); };
$('#category').onchange = (e) => {
  if (!e.target.value) return;
  $('#q').value = e.target.value;
  $('#search').requestSubmit();
};
$('#newstyle').onclick = () => setStyle(!view.redrawn);
function setFollow(on) { view.follow = on; if (!on) view.opening = false; $('#follow').classList.toggle('on', on); if (on) room(); }
new ResizeObserver(draw).observe($('#mapbox'));

// ---------------- find ----------------
$('#shopsonly').onchange = () => { if ($('#q').value) $('#search').requestSubmit(); };
function showResults(m) {
  if (m.q !== $('#q').value || m.shops !== $('#shopsonly').checked) return;
  const kinds = { place: 'Place', room: 'Room', npc: 'Person', shop: 'Shop', trader: 'Trader' };
  $('#results').replaceChildren(...(m.results.length ? m.results.map((f) => {
    // A place is listed by its name; other finds by what was found.
    const place = f.kind === 'place';
    const row = el('div', { className: 'row' }, el('span', { className: 'name' }, place ? f.where : f.label,
      el('br'), el('small', { textContent: place ? `${f.label} · ${f.area}` : `${kinds[f.kind]} · ${f.where} · ${f.area}` }),
      ...(f.sells ? [el('br'), el('small', { textContent: 'Sells: ' + f.sells })] : [])),
      el('small', { textContent: f.steps === null ? '' : f.steps + ' moves' }),
      el('button', { type: 'button', textContent: 'Walk', title: 'Walk there now', onclick: (e) => { e.stopPropagation(); send({ t: 'walk', room: f.room }); } }));
    row.onclick = () => showRoom(f.room, maps.find((x) => x.name === f.area)?.id, f.where);
    return row;
  }) : [el('p', { textContent: 'Nothing found. Use at least two letters.' })]));
}

// "at" is where the room is on its own map, for when the sheet in view does not list it.
async function showRoom(id, map, label, at) {
  setFollow(false);
  if (map != null && !place(map, 0, 0)) await loadMap(map);
  const r = view.byId?.get(id);
  const spot = r ? { x: r[1], y: r[2] } : at && at.x != null && place(map, at.x, at.y);
  if (spot) { view.x = spot.x; view.y = spot.y; }
  select(id, label);
}

// ---------------- quests ----------------
const openNotes = () => (user?.quests?.notes || []).filter((n) => !n.solved);
const day = (when) => new Date(when).toLocaleDateString();

// A question mark on a slip of parchment, above and to the right of the room, clear of your figure.
function questMark(x, y) {
  ctx.save();
  ctx.fillStyle = '#f6eccd'; ctx.strokeStyle = '#8a2f1a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x + 17, y - 20, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8a2f1a'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', x + 17, y - 19.5);
  ctx.restore();
}

const HINTS = [['general', 'Hint'], ['location', 'Where'], ['item', 'Item'], ['npc', 'Who']];
// Which quests are open, so that an answer arriving does not shut them.
const openQuests = new Set();
function drawQuests() {
  const q = user?.quests;
  if (!q) return;
  const known = q.points !== null && q.total > 0;
  $('#questpoints').textContent = known ? `${q.points} of ${q.total} quest points` : 'Check score to see your quest points.';
  $('#questbar').hidden = !known;
  if (known) $('#questbar').value = q.points / q.total;

  const button = (text, onclick, title = '') => el('button', { type: 'button', textContent: text, title, onclick });
  const row = (n) => el('div', { className: 'row' + (n.solved ? ' solved' : '') },
    el('span', { className: 'name' }, n.text, el('br'), el('small', { textContent: [n.place || 'No place', day(n.when)].join(' · ') })),
    ...(n.room && !n.solved ? [button('Map', () => showRoom(n.room, n.map, n.place, n), 'Show the room on the map'),
      button('Walk', () => send({ t: 'walk', room: n.room }), 'Walk there now')] : []),
    button(n.solved ? '↺' : '✓', () => send({ t: 'quest', do: 'solved', id: n.id, solved: !n.solved }), n.solved ? 'Open it again' : 'Done with this'),
    button('✕', () => { if (confirm('Remove this note?')) send({ t: 'quest', do: 'remove', id: n.id }); }, 'Remove'));
  const notes = [...q.notes].sort((a, b) => a.solved - b.solved || b.when - a.when);
  $('#questnotes').replaceChildren(...(notes.length ? notes.map(row)
    : [el('p', { textContent: 'Noticed something odd? Write it down and it is pinned to the room you are in.' })]));

  const ask = (name, kind) => send({ t: 'quest', do: 'show', name, kind });
  const words = (text) => el('div', { className: 'answer', textContent: text });
  // A quest opens to what the game has said about it. Opening a finished one asks for its solution.
  const quest = (name, when, said, body, onopen) => {
    const summary = el('summary', { onclick: () => { if (!box.open) onopen?.(); } }, name, ...(when ? [el('small', { textContent: when })] : []));
    const box = el('details', { className: 'quest', ontoggle: () => openQuests[box.open ? 'add' : 'delete'](name) }, summary, ...body);
    box.open = openQuests.has(name);
    return box;
  };
  const answers = (name) => (q.answers && Object.hasOwn(q.answers, name) ? q.answers[name] : {});

  const todo = [...(q.todo || [])].sort((a, b) => a.localeCompare(b));
  $('#questtodocount').textContent = todo.length ? `Still to do (${todo.length})` : 'Still to do';
  $('#questtodo').replaceChildren(...(todo.length ? todo.map((name) => {
    const said = answers(name);
    return quest(name, '', said, [
      el('div', { className: 'tools' }, ...HINTS.map(([kind, label]) => button(said[kind] ? `${label}: another` : label,
        () => ask(name, kind), `Asks the game for ${said[kind] ? 'the next' : 'a'} ${kind} hint`))),
      ...HINTS.filter(([kind]) => said[kind]).flatMap(([kind, label]) => [el('b', { textContent: label }), words(said[kind])]),
    ]);
  })
    : [el('p', { textContent: 'Get your quest lists to see what is left.' })]));

  // Newest first. Those known only from the game's list have no date, and follow by name.
  const done = [...q.done].sort((a, b) => (b.when || 0) - (a.when || 0) || a.name.localeCompare(b.name));
  $('#questcount').textContent = done.length ? `Done (${done.length})` : 'Done';
  $('#questdone').replaceChildren(...(done.length ? done.map((d) => {
    const said = answers(d.name).solution;
    return quest(d.name, d.when ? [day(d.when), d.place].filter(Boolean).join(' · ') : '', said, said
      ? [words(said), button('Ask again', () => ask(d.name, 'solution'), 'Asks the game for the solution again')]
      : [button('Show the solution', () => ask(d.name, 'solution'), `Sends: quests show solution for ${d.name}`)],
      said ? null : () => ask(d.name, 'solution'));
  })
    : [el('p', { textContent: 'Quests are listed here as you complete them.' })]));
}
$('#questscore').onclick = () => send({ t: 'quest', do: 'score' });
$('#questlist').onclick = () => send({ t: 'quest', do: 'list' });
$('#questlogs').onclick = () => send({ t: 'quest', do: 'logs' });
$('#questform').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('#questnote').value.trim();
  if (!text) return;
  send({ t: 'quest', do: 'note', text });
  $('#questnote').value = '';
});

// ---------------- controls ----------------
const history = [];
let at = 0;
$('#form').addEventListener('submit', (e) => {
  e.preventDefault();
  const i = $('#input');
  const line = i.value;
  send({ t: 'input', line });
  if (!state.secret && line && history[history.length - 1] !== line) history.push(line);
  at = history.length;
  i.value = '';
});
// The numpad walks, as it did in MUSHclient, whether or not the command box is in use.
const NUMPAD = { Divide: '/', Multiply: '*', Subtract: '-', Add: '+', Decimal: '.' };
addEventListener('keydown', (e) => {
  if (!user?.numpadOn || !e.code.startsWith('Numpad') || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
  // Not while typing a password, changing Setup or filling in a number.
  if (state.secret || $('#setup').open || $('#keys').open || $('#mail').open || $('#news').open || e.target.type === 'number' || e.target.type === 'password' || e.target.closest?.('.moneytool')) return;
  const rest = e.code.slice(6), key = NUMPAD[rest] || rest;
  const found = user.numpad.find((b) => b.label === key);
  if (!found) return;
  e.preventDefault();
  // Holding a key down does not flood the game.
  if (!e.repeat) send({ t: 'input', line: found.cmd });
});
$('#input').addEventListener('keydown', (e) => {
  if (state.secret || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
  e.preventDefault();
  at = Math.max(0, Math.min(history.length, at + (e.key === 'ArrowUp' ? -1 : 1)));
  e.target.value = history[at] || '';
});
// Tab finishes a half-typed name or word; pressing it again offers the next one, Shift+Tab the last.
let completing = null;
function completions(part) {
  const words = (text) => text.match(/[A-Za-z][A-Za-z'-]*/g) || [];
  const people = [
    ...(state.party || []).map((p) => p.name),
    ...(state.scene?.things || []).filter((t) => t.kind === 'player').flatMap((t) => words(t.name)),
    // Whoever spoke to you or on a channel, the latest first.
    ...[...$('#chat').children].reverse().flatMap((row) => words(row.lastChild.textContent
      .replace(/^(?:\[[^\]]*\]|\([^)]*\))\s*/, '').split(/:| (?:asks|tells|says|wisps|exclaims|shouts|whispers)\b/)[0])),
  ].filter((w) => /^[A-Z]/.test(w));
  const seen = words($('#output').textContent.slice(-40000)).reverse();
  const names = [...people, ...seen.filter((w) => /^[A-Z]/.test(w)), ...seen.filter((w) => !/^[A-Z]/.test(w))];
  const low = part.toLowerCase(), found = new Map();
  for (const word of names) {
    const key = word.toLowerCase();
    if (key.length > low.length && key.startsWith(low) && !found.has(key)) found.set(key, word);
  }
  return [...found.values()];
}
$('#input').addEventListener('keydown', (e) => {
  if (e.key === 'Shift') return;
  if (e.key !== 'Tab' || state.secret || e.ctrlKey || e.altKey || e.metaKey) { completing = null; return; }
  const i = e.target;
  if (!completing || completing.value !== i.value) {
    const before = i.value.slice(0, i.selectionStart), part = /[A-Za-z'-]+$/.exec(before)?.[0];
    // With nothing to finish, Tab moves on as it always does.
    if (!part) return;
    completing = { head: before.slice(0, -part.length), tail: i.value.slice(i.selectionStart), matches: completions(part), n: -1, value: i.value };
  }
  e.preventDefault();
  const c = completing, many = c.matches.length;
  if (!many) return;
  c.n = c.n < 0 && e.shiftKey ? many - 1 : (c.n + (e.shiftKey ? -1 : 1) + many) % many;
  const word = c.matches[c.n] + (c.tail ? '' : ' ');
  i.value = c.value = c.head + word + c.tail;
  i.setSelectionRange(c.head.length + word.length, c.head.length + word.length);
});
document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('nav button').forEach((x) => x.classList.toggle('on', x === b));
  document.querySelectorAll('.tab').forEach((t) => { t.hidden = t.id !== 'tab-' + b.dataset.tab; });
  // A hidden page cannot be scrolled, so the book is opened at its last entry now.
  if (b.dataset.tab === 'money') drawMoney();
  if (b.dataset.tab === 'skills') drawSkills();
}));
$('#connect').onclick = () => send({ t: state.connected ? 'disconnect' : 'connect' });
// Stopping also rubs out the path drawn to wherever you had picked.
$('#stop').onclick = () => {
  send({ t: 'stop' });
  view.selected = null; view.route = [];
  $('#pick').textContent = state.room ? 'You are in: ' + state.room.name : 'Click a room to select it. Double-click to walk there.';
  draw();
};
$('#zoomin').onclick = () => zoom(1.25);
$('#zoomout').onclick = () => zoom(0.8);
$('#follow').onclick = () => setFollow(!view.follow);
setStyle(localStorage.getItem('redrawn') !== '0');
$('#mapselect').onchange = (e) => { setFollow(false); view.indoors = false; loadMap(+e.target.value); };
$('#scan').onclick = () => send({ t: 'scan' });
// The wand pointer is this window's own choice, on unless switched off.
// The pointer suits your guild: a wand, a sword, a broom and so on.
const dressPointer = () => {
  const set = $('#wandcursor').checked && !user?.pickGuild && Cursors.css(user?.guild);
  for (const name of ['--arrow', '--point']) document.body.style.setProperty(name, set ? set[name] : '');
};
const wand = (on) => { document.body.classList.toggle('wand', on); $('#wandcursor').checked = on; dressPointer(); };
wand(localStorage.getItem('wandcursor') !== '0');
$('#wandcursor').onchange = () => { localStorage.setItem('wandcursor', $('#wandcursor').checked ? '1' : '0'); wand($('#wandcursor').checked); };
$('#ringfilter').oninput = () => user && drawRings();
$('#ringarrange').onclick = () => {
  arranging = !arranging;
  $('#ringarrange').textContent = arranging ? 'Done sorting' : 'Sort by region';
  if (user) drawRings();
};
$('#search').addEventListener('submit', (e) => { e.preventDefault(); send({ t: 'search', q: $('#q').value, shops: $('#shopsonly').checked }); });
$('#opensetup').onclick = () => {
  if (!user) return;
  fillSetup();
  $('#mushlook').checked = mushLook();
  $('#setup').showModal();
};
// Closing without Save throws the edits away: the next opening fills the boxes afresh.
$('#cancelsetup').onclick = $('#closesetup').onclick = () => $('#setup').close();
$('#savesetup').onclick = () => {
  const buttons = $('#buttonlist').value.split('\n').map((l) => {
    const i = l.indexOf('=');
    return i < 0 ? { label: l.trim(), cmd: l.trim() } : { label: l.slice(0, i).trim(), cmd: l.slice(i + 1).trim() };
  }).filter((b) => b.label && b.cmd);
  const pairs = (sel) => $(sel).value.split('\n').map((l) => {
    const i = l.indexOf('=');
    return i < 0 ? { label: l.trim(), cmd: l.trim() } : { label: l.slice(0, i).trim(), cmd: l.slice(i + 1).trim() };
  }).filter((b) => b.label && b.cmd);
  send({ t: 'settings', buttons, ringCommand: $('#ringcmd').value, attacks: pairs('#attacklist'), utility: pairs('#utilitylist'), companionCommands: pairs('#companionlist'), taxiCommands: pairs('#taxilist'), numpad: pairs('#numpad'), numpadOn: $('#numpadon').checked,
    recoverCommand: $('#recover').value, alertSound: $('#sound').checked, tellAlert: $('#tellalert').checked, logging: $('#logging').checked, ringWarn: $('#ringwarn').value, hpWarn: Number($('#hpwarn').value), alertPhrases: $('#phrases').value.split('\n'), checkCommands: $('#checkcmds').value.split('\n') });
  setLook($('#mushlook').checked);
  $('#setup').close();
};
$('#check').onclick = () => send({ t: 'check' });
for (const choice of document.querySelectorAll('#tactics select')) {
  choice.onchange = () => {
    if (choice.value) send({ t: 'input', line: `options combat tactics ${choice.dataset.tactic}=${choice.value}` });
    choice.blur();
  };
}
$('#showtactics').onclick = () => send({ t: 'input', line: 'options combat tactics' });
$('#guild').onchange = (e) => { e.target.blur(); send({ t: 'settings', guild: e.target.value }); };

connectLocal();

// ---------------- the book ----------------
// The side panel is a book: open where it is, shut to its cover, or opened wide over the game.
const book = $('#toolbox');
let bookShut = !solo && localStorage.getItem('book') === 'shut';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const bookWide = () => book.classList.contains('wide');
function bookTitle() {
  const name = state.char?.capname;
  $('#booktitle').textContent = $('#covertitle').textContent = name ? `The Book of ${name}` : 'Your Book';
}
// Slides the book from where it was to where it is now.
function glide(from) {
  if (reduced()) return;
  const to = book.getBoundingClientRect();
  if (!to.width || !to.height) return;
  book.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` }, { transform: 'none' }],
    { duration: 420, easing: 'cubic-bezier(.25,.8,.3,1)' });
}
// The opening: the shut book lifts out of its corner, then its cover swings over the spine and
// lays the left page down. Stand-ins do the moving, so nothing written on the pages is stretched.
let flying = null;
function endOpening() {
  if (!flying) return;
  const { parts, timer } = flying;
  flying = null;
  clearTimeout(timer);
  for (const part of parts) part.remove();
  book.style.visibility = book.style.clipPath = '';
}
async function playOpening(from) {
  const to = book.getBoundingClientRect(), half = to.width / 2;
  const face = (className, left, ...kids) => {
    const part = el('div', { className, ariaHidden: 'true' }, ...kids);
    part.style.cssText = `left:${left}px; top:${to.top}px; width:${half}px; height:${to.height}px; --page:${leaves[0].offsetTop}px`;
    document.body.append(part);
    return part;
  };
  const cover = face('fly flycover', to.left + half, el('b', { textContent: $('#covertitle').textContent }), el('span', { textContent: '\u2767' }));
  const inside = face('fly flypage', to.left);
  inside.hidden = true;
  // Should the window stop drawing part way, the book is still shown.
  const run = flying = { parts: [cover, inside], timer: setTimeout(endOpening, 2500) };
  const play = async (part, frames, duration, easing) => {
    await part.animate(frames, { duration, easing, fill: 'forwards' }).finished;
    if (flying !== run) throw new Error('cut short');
  };
  const turned = (deg, light) => ({ transform: `perspective(2400px) rotateY(${deg}deg)`, filter: `brightness(${light})` });
  book.style.visibility = 'hidden';
  try {
    const dx = from.left + from.width / 2 - (to.left + half * 1.5), dy = from.top + from.height / 2 - (to.top + to.height / 2);
    await play(cover, [{ transform: `translate(${dx}px, ${dy}px) scale(.12)` }, { transform: 'none' }], 450, 'cubic-bezier(.3,.7,.3,1)');
    // The right page is under the cover; the left half stays empty until the cover comes down on it.
    book.style.visibility = '';
    book.style.clipPath = 'inset(-60px -60px -60px 50%)';
    await play(cover, [turned(0, 1), turned(-90, 0.55)], 340, 'ease-in');
    cover.hidden = true;
    inside.hidden = false;
    await play(inside, [turned(90, 0.55), turned(0, 1)], 340, 'ease-out');
    book.style.clipPath = '';
    await play(inside, [{ opacity: 1 }, { opacity: 0 }], 220, 'linear');
    endOpening();
  } catch { /* shut or put away part way through */ }
}
function openBook() {
  if (bookWide() || solo) return;
  endOpening();
  for (const moving of book.getAnimations()) moving.cancel();
  bookTitle();
  const from = book.getBoundingClientRect(), wasShut = book.classList.contains('shut');
  book.classList.remove('shut');
  book.classList.add('wide');
  $('#bookback').hidden = false;
  spread();
  if (reduced()) return;
  // Already open at the side, or too narrow for two pages: it only needs to grow.
  if (wasShut && matchMedia('(min-width:801px)').matches) playOpening(from);
  else glide(from);
}
// shut: how it is left at the side. Left out, it goes back to how it was.
function placeBook(shut = bookShut) {
  endOpening();
  for (const moving of book.getAnimations()) moving.cancel();
  const wide = bookWide(), from = book.getBoundingClientRect();
  bookShut = shut;
  localStorage.setItem('book', shut ? 'shut' : 'side');
  book.classList.remove('wide');
  book.classList.toggle('shut', shut);
  spread();
  // Shut, the text window and commands spread into the space under the chat.
  document.body.classList.toggle('bookshut', shut);
  $('#bookback').hidden = true;
  if (!wide) return;
  // Sliding down to the slim cover would stretch it many times over, so it just fades in there.
  if (!shut) glide(from);
  else if (!reduced()) book.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
}
$('#bookwide').onclick = openBook;
$('#bookside').onclick = () => placeBook(false);
$('#bookshut').onclick = () => placeBook(true);
$('#bookback').onclick = () => placeBook();
$('#bookcover').onclick = openBook;
$('#bookcover').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openBook(); } };
// A bookmark on the shut book opens it there. Only your own click, not one the program makes.
for (const b of document.querySelectorAll('nav button')) b.addEventListener('click', (e) => { if (e.isTrusted && bookShut) openBook(); });
// Escape shuts the large book, unless a menu or Setup is what it is meant for.
addEventListener('keydown', (e) => { if (e.key === 'Escape' && bookWide() && !menu && !$('#setup').open && !$('#keys').open && !$('#mail').open && !$('#news').open) placeBook(); }, true);
book.classList.toggle('shut', bookShut);
document.body.classList.toggle('bookshut', bookShut);
bookTitle();

// ---------------- two pages ----------------
// Opened large, the book lies flat: the bookmarks on the left choose the left page, and a second
// row chooses the right one. At the side there is only the left page.
const pageMarks = [...document.querySelectorAll('nav button')];
let leftPage = pageMarks.find((b) => b.classList.contains('on'))?.dataset.tab || 'rings';
const savedRight = localStorage.getItem('bookright');
let rightPage = pageMarks.some((b) => b.dataset.tab === savedRight) ? savedRight : 'supplies';
const rightMarks = el('div', { id: 'rightmarks' }, ...pageMarks.map((b) => {
  const mark = el('button', { type: 'button', textContent: b.textContent, onclick: () => turnRight(b.dataset.tab) });
  mark.dataset.page = b.dataset.tab;
  return mark;
}));
$('#bookcover').after(rightMarks);
// The two leaves of paper the open book's sections are written on, each with its heading.
const leaves = ['left', 'right'].map((side) => el('div', { className: `leaf ${side}leaf`, ariaHidden: 'true' }, el('h3'), el('span', { textContent: '❧' })));
rightMarks.after(...leaves);
let onShow = [];
function spread() {
  const wide = bookWide();
  if (wide && rightPage === leftPage) rightPage = pageMarks.find((b) => b.dataset.tab !== leftPage).dataset.tab;
  for (const t of document.querySelectorAll('.tab')) {
    const name = t.id.slice(4);
    t.classList.toggle('leftpage', wide && name === leftPage);
    t.classList.toggle('rightpage', wide && name === rightPage);
    t.hidden = !(name === leftPage || (wide && name === rightPage));
  }
  for (const mark of rightMarks.children) mark.classList.toggle('on', mark.dataset.page === rightPage);
  const was = onShow;
  onShow = wide ? [leftPage, rightPage] : [];
  if (!wide) return;
  leaves.forEach((leaf, side) => { leaf.firstChild.textContent = pageMarks.find((b) => b.dataset.tab === onShow[side]).textContent; });
  // A page that now shows something else turns over from the spine.
  if (was.length && !reduced()) onShow.forEach((name, side) => {
    if (name === was[side]) return;
    for (const part of [$('#tab-' + name), leaves[side]]) {
      part.animate([{ transform: `perspective(1600px) rotateY(${side ? -70 : 70}deg)`, filter: 'brightness(.7)' }, { transform: 'none', filter: 'none' }],
        { duration: 380, easing: 'ease-out' });
    }
  });
  if ([leftPage, rightPage].includes('money')) drawMoney();
  if ([leftPage, rightPage].includes('skills')) drawSkills();
}
function turnRight(name) {
  // Asking for the left page's section on the right swaps the two over.
  if (name === leftPage) {
    leftPage = rightPage;
    pageMarks.forEach((b) => b.classList.toggle('on', b.dataset.tab === leftPage));
  }
  rightPage = name;
  localStorage.setItem('bookright', name);
  spread();
}
for (const b of pageMarks) b.addEventListener('click', () => {
  const was = leftPage;
  leftPage = b.dataset.tab;
  if (bookWide() && leftPage === rightPage) { rightPage = was; localStorage.setItem('bookright', was); }
  spread();
});

// Rings and the taxi service are a wizard's trade: nobody else is shown those pages.
function fitGuild() {
  if (solo) return;
  const only = ['rings', 'taxi'], wizard = user.guild === 'wizard';
  for (const mark of [...pageMarks, ...rightMarks.children]) mark.hidden = !wizard && only.includes(mark.dataset.tab || mark.dataset.page);
  if (wizard) return;
  if (only.includes(leftPage)) pageMarks.find((b) => b.dataset.tab === 'supplies').click();
  if (only.includes(rightPage)) turnRight(leftPage === 'me' ? 'skills' : 'me');
}

// ---------------- your aliases ----------------
// Every player has their own. The list the game prints for "alias" is read, and any of them can be
// made a button with a click. The button sends the alias's name, so the game does the rest.
// Each character has their own list, kept in this browser.
let aliases = [], aliasOwner = null;
let aliasText = '';
const aliasKey = () => (user?.character ? 'aliases:' + user.character : 'aliases');
function loadAliases() {
  const name = user?.character || '';
  if (name === aliasOwner) return;
  aliasOwner = name;
  // A list read before they were kept apart goes to the first character seen.
  const old = name && localStorage.getItem('aliases');
  if (old && !localStorage.getItem(aliasKey())) { localStorage.setItem(aliasKey(), old); localStorage.removeItem('aliases'); }
  aliases = JSON.parse(localStorage.getItem(aliasKey()) || '[]');
}
const ALIAS_START = /^(\S+?)(?: \([^)]*\))?: (.*)$/;
function readAliases(text) {
  const found = [];
  let open = false;
  for (const line of text.split('\n')) {
    if (/You currently have the following aliases:/.test(line)) { open = true; continue; }
    if (/A total of \d+ alias/.test(line)) break;
    if (!open || !line.trim() || /^(?:Default category:|The category )/.test(line.trim())) continue;
    // Short ones are set side by side, several to a line.
    for (const piece of line.trimEnd().split(/\s{2,}(?=[^\s:]+(?: \([^)]*\))?: )/)) {
      const m = piece.match(ALIAS_START);
      if (m) found.push({ name: m[1], body: m[2].trim() });
      else if (found.length) found[found.length - 1].body += ' ' + piece.trim();
    }
  }
  return found;
}
function keepAliases(found) {
  if (!found.length) return;
  aliases = found.sort((a, b) => a.name.localeCompare(b.name));
  loadAliases();
  aliases = found;
  localStorage.setItem(aliasKey(), JSON.stringify(aliases));
  drawAliases();
}
// Catches the list as it arrives, whether the button asked for it or you typed "alias".
function watchAliases(plain) {
  const clean = plain.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\x1b\][^\x07]*\x07/g, '').replace(/\r/g, '');
  const start = clean.indexOf('You currently have the following aliases:');
  if (start >= 0) aliasText = clean.slice(start);
  else if (aliasText) aliasText += clean;
  if (!aliasText) return;
  if (/A total of \d+ alias/.test(aliasText)) { keepAliases(readAliases(aliasText)); aliasText = ''; }
  else if (aliasText.length > 400000) aliasText = '';
}
// An alias that wants words from you somewhere other than on the very end.
const wantsWords = (body) => /\$(?:\*|\d+)\$/.test(body.replace(/\s*\$\*\$\s*$/, ''));
const sameAlias = (cmd, name) => cmd === name || cmd === `${name} {x}` || cmd === `${name} {t}`;

// ---- the page of buttons ----
// What is arranged here is a copy: Save sends it, Cancel drops it.
let draft = null, keyPick = null, keyHeld = null;
const ROWS = [
  { key: 'buttons', name: () => 'Bottom row', max: 60, mark: '{x}', short: 'Bottom' },
  { key: 'attacks', name: () => `Attacks (${user.guild})`, max: 40, mark: '{t}', short: 'Attack' },
  { key: 'utility', name: () => 'Other spells', max: 40, mark: '{x}', short: 'Spells' },
];
const rowsShown = () => ROWS.filter((r) => (r.key !== 'attacks' || !user.pickGuild) && (r.key !== 'utility' || (user.guild === 'wizard' && !user.pickGuild)));
const rowOf = (key) => ROWS.find((r) => r.key === key);
function openKeys() {
  if (!user) return;
  const picks = iconPicks();
  const copy = (list) => list.map((b) => ({ label: b.label, cmd: b.cmd, icon: picks[iconKey(b.cmd)] || '' }));
  draft = { buttons: copy(user.buttons), attacks: copy(user.attacks[user.guild]), utility: copy(user.utility) };
  keyPick = keyHeld = null;
  $('#keystitle').textContent = 'Aliases and buttons' + (state.char?.capname ? ` for ${state.char.capname}` : '');
  drawAliases();
  drawKeys();
  $('#keys').showModal();
}
// An alias button waits for its words in the way its new row can give them.
function fitted(button, to) {
  const alias = aliases.find((a) => a.name !== button.cmd && sameAlias(button.cmd, a.name));
  return alias ? { ...button, cmd: `${alias.name} ${rowOf(to).mark}` } : button;
}
function full(key) {
  if (draft[key].length < rowOf(key).max) return false;
  $('#aliasnote').textContent = `${rowOf(key).name()} is full. Take a button off first.`;
  return true;
}
function addAlias(alias, to, at) {
  if (full(to)) return;
  const button = { label: alias.name, cmd: wantsWords(alias.body) ? `${alias.name} ${rowOf(to).mark}` : alias.name };
  draft[to].splice(at ?? draft[to].length, 0, button);
  drawKeys();
}
// Moves the button at from[i] to stand before what is now at to[at].
function moveButton(from, i, to, at = draft[to].length) {
  if (from !== to && full(to)) return;
  const [button] = draft[from].splice(i, 1);
  if (from === to && i < at) at--;
  draft[to].splice(at, 0, from === to ? button : fitted(button, to));
  if (keyPick && keyPick.row === from && keyPick.i === i) keyPick = { row: to, i: at };
  else keyPick = null;
  drawKeys();
}
function drop(e, row, at) {
  e.preventDefault();
  e.stopPropagation();
  const what = keyHeld;
  keyHeld = null;
  if (what?.alias) addAlias(what.alias, row, at);
  else if (what) moveButton(what.row, what.i, row, at);
}
function keyDrag(node, what) {
  node.draggable = true;
  node.addEventListener('dragstart', (e) => { keyHeld = what(); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); });
  node.addEventListener('dragend', () => { keyHeld = null; });
  return node;
}
const over = (e) => { if (keyHeld) e.preventDefault(); };
// What the button will look like in its row.
const drawingFor = (row, b) => (b.icon === 'text' ? null : Icons.spell(b.icon || (row === 'buttons' ? '' : b.label), 20));
function drawPicker() {
  const b = draft[keyPick.row][keyPick.i];
  const choice = (value, name, face) => el('button', { type: 'button', className: (b.icon || '') === value ? 'pick on' : 'pick', title: name,
    ariaLabel: name, onclick: () => edit({ icon: value }) }, face);
  $('#keyicons').replaceChildren(
    choice('', keyPick.row === 'buttons' ? 'No drawing picked' : 'Go by the name', 'Auto'),
    choice('text', 'Words only', 'Words'),
    ...Icons.drawn.map((name) => choice(name, name[0].toUpperCase() + name.slice(1), Icons.spell(name, 24))));
}
function drawKeys() {
  if (!draft) return;
  if (keyPick && !draft[keyPick.row][keyPick.i]) keyPick = null;
  const zones = rowsShown().map((row) => {
    const chips = draft[row.key].map((b, i) => {
      const on = keyPick?.row === row.key && keyPick.i === i;
      const chip = keyDrag(el('button', { type: 'button', className: on ? 'chip on' : 'chip', title: b.cmd,
        onclick: () => { keyPick = { row: row.key, i }; drawKeys(); } }), () => ({ row: row.key, i }));
      const icon = drawingFor(row.key, b);
      if (icon) chip.append(icon);
      chip.append(el('span', { textContent: b.label || '(no name)' }));
      chip.addEventListener('dragover', over);
      // Dropped on the right half of a button, it goes after that one.
      chip.addEventListener('drop', (e) => { const r = chip.getBoundingClientRect(); drop(e, row.key, i + (e.clientX > r.left + r.width / 2 ? 1 : 0)); });
      return chip;
    });
    const add = el('button', { type: 'button', className: 'add', textContent: '+ New button', onclick: () => {
      if (full(row.key)) return;
      keyPick = { row: row.key, i: draft[row.key].push({ label: 'New', cmd: '' }) - 1 };
      drawKeys();
      $('#keylabel').select();
    } });
    const zone = el('div', { className: 'zone' }, ...chips, add);
    zone.dataset.row = row.key;
    zone.addEventListener('dragover', over);
    zone.addEventListener('drop', (e) => drop(e, row.key));
    return el('div', {}, el('h4', { textContent: row.name() }), zone);
  });
  if (user.pickGuild) zones.push(el('p', { className: 'hint', textContent: 'Pick your guild under the command box first, and a row for your attacks appears here.' }));
  $('#keyzones').replaceChildren(...zones);
  $('#keyedit').hidden = !keyPick;
  if (keyPick) {
    const b = draft[keyPick.row][keyPick.i];
    if (document.activeElement !== $('#keylabel')) $('#keylabel').value = b.label;
    if (document.activeElement !== $('#keycmd')) $('#keycmd').value = b.cmd;
    $('#keymove').replaceChildren(...rowsShown().map((r) => el('option', { value: r.key, textContent: 'In: ' + r.name() })));
    $('#keymove').value = keyPick.row;
    drawPicker();
    $('#keyleft').disabled = keyPick.i === 0;
    $('#keyright').disabled = keyPick.i === draft[keyPick.row].length - 1;
  }
  drawAliasRows();
}
function drawAliases() {
  loadAliases();
  $('#aliasnote').textContent = aliases.length
    ? `${aliases.length} aliases read. Drag one onto a row, or use the + buttons.`
    : 'None read yet. Log in, then press "Read my aliases".';
  drawAliasRows();
}
function drawAliasRows() {
  if (!draft) return;
  const q = $('#aliasfilter').value.trim().toLowerCase();
  const found = aliases.filter((a) => !q || a.name.toLowerCase().includes(q) || a.body.toLowerCase().includes(q));
  $('#aliaslist').replaceChildren(...found.map((a) => keyDrag(el('div', { className: 'aliasrow' },
    el('span', { className: 'name', title: a.body }, el('b', { textContent: a.name }), el('small', { textContent: a.body })),
    ...rowsShown().map((row) => {
      // A tick where it already is; pressing again takes it off.
      const at = draft[row.key].findIndex((b) => sameAlias(b.cmd, a.name));
      return el('button', { type: 'button', textContent: (at < 0 ? '+ ' : '✓ ') + row.short, className: at < 0 ? '' : 'on',
        onclick: () => { if (at < 0) return addAlias(a, row.key); draft[row.key].splice(at, 1); keyPick = null; drawKeys(); } });
    })), () => ({ alias: a }))));
}
function edit(change) {
  if (!keyPick) return;
  Object.assign(draft[keyPick.row][keyPick.i], change);
  drawKeys();
}
$('#keylabel').oninput = (e) => edit({ label: e.target.value });
$('#keycmd').oninput = (e) => edit({ cmd: e.target.value });
$('#keyleft').onclick = () => moveButton(keyPick.row, keyPick.i, keyPick.row, keyPick.i - 1);
$('#keyright').onclick = () => moveButton(keyPick.row, keyPick.i, keyPick.row, keyPick.i + 2);
$('#keymove').onchange = (e) => moveButton(keyPick.row, keyPick.i, e.target.value);
$('#keyremove').onclick = () => { draft[keyPick.row].splice(keyPick.i, 1); keyPick = null; drawKeys(); };
$('#openkeys').onclick = openKeys;
$('#keysfromsetup').onclick = () => { $('#setup').close(); openKeys(); };
$('#cancelkeys').onclick = $('#closekeys').onclick = () => $('#keys').close();
$('#savekeys').onclick = () => {
  const done = (list) => list.map((b) => ({ label: b.label.trim() || b.cmd.trim(), cmd: b.cmd.trim() })).filter((b) => b.cmd);
  const msg = { t: 'settings', buttons: done(draft.buttons), utility: done(draft.utility) };
  if (!user.pickGuild) msg.attacks = done(draft.attacks);
  // Picks are set aside before sending, so the rows are redrawn with them.
  const picks = iconPicks(), all = Object.values(draft).flat();
  for (const b of all) delete picks[iconKey(b.cmd)];
  for (const b of all) if (b.icon && b.cmd.trim()) picks[iconKey(b.cmd)] = b.icon;
  localStorage.setItem(iconStore(), JSON.stringify(picks));
  send(msg);
  $('#keys').close();
};
$('#readaliases').onclick = () => send({ t: 'input', line: 'alias' });
$('#aliasfilter').oninput = drawAliases;
$('#aliasread').onclick = () => {
  const text = $('#aliaspaste').value.replace(/\r/g, '');
  // A list pasted without its first line is still read.
  const found = readAliases(/following aliases:/.test(text) ? text : 'You currently have the following aliases:\n' + text);
  keepAliases(found);
  if (!found.length) return void ($('#aliasnote').textContent = 'No aliases found in that.');
  $('#aliaspaste').value = ''; $('#aliaspastebox').open = false;
};

// ---- the installed app's updates ----
if (window.dwcApp) {
  let later = null;
  const show = (u) => {
    $('#appversion').textContent = `Version ${u.version}. ${u.note}`;
    $('#update').hidden = !u.ready || later === u.ready;
    $('#updatetext').textContent = `Version ${u.ready} is ready. Restarting logs you out of the game; otherwise it goes in when you close the app.`;
    $('#updatelater').onclick = () => { later = u.ready; $('#update').hidden = true; };
  };
  $('#updatenow').onclick = () => dwcApp.install();
  dwcApp.onUpdate(show);
  dwcApp.update().then(show);
}
