'use strict';
// What each version changed, in the player's words. Add to the top with every release.
const NOTES = [
  ['1.1.5', [
    'Mail: in a post office a Mail button opens a window to read, reply to, write and delete letters.',
    'Tells: a new tell brings the tells window down to it.',
    'This window: after an update it tells you what changed. Setup has a button to see it again.',
  ]],
  ['1.1.4', [
    'Skills: each section is a clear heading with an arrow that shows it opens.',
    'Rings: "decent" now ranks above "fairly good", and "fairly good" rings show the FAIR label.',
  ]],
  ['1.1.3', ['With no maps on the computer, the app offers to get them from quow.co.uk.']],
];

const newer = (a, b) => a.localeCompare(b, undefined, { numeric: true }) > 0;

const upTo = (current) => NOTES.filter(([v]) => !newer(v, current)).map(([version, notes]) => ({ version, notes }));

// What to show someone who last saw "seen". Nothing recorded means they updated from a
// version that did not keep count, so only the version they are on is shown.
function since(seen, current) {
  const all = upTo(current);
  return seen ? all.filter((n) => newer(n.version, seen)) : all.filter((n) => n.version === current);
}

module.exports = { since, upTo };
