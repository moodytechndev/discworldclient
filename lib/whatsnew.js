'use strict';
// What each version changed, in the player's words. Add to the top with every release.
const NOTES = [
  ['1.1.15', [
    'Your HP, GP and burden are now in Shields and actions, with your group listed under them.',
    'Group: "Check party" shows each member\'s health and guild points as well as their shields.',
    'Right-click the XP graph to see who has made how many kills since joining the group.',
    'Chat: group invites show up with your group messages.',
    'Room view: markets have cobbles, striped stalls and people standing about between them.',
    'Room tab: what is nearby is listed room by room.',
    'Map: the Warriors\' Guild and the Job Market in Ankh-Morpork are drawn as large buildings.',
  ]],
  ['1.1.14', [
    'Map doors: the people it reports are marked on the map, where they stand.',
    'Map: bridges, docks, piers, steps, city walls and dirt tracks are drawn as what they are.',
    'World map: there are bridges where roads cross rivers.',
    'World map: the bay at Bes Pelargic is sea again, not a tangle of little rivers.',
  ]],
  ['1.1.13', [
    'Map: towns and cities have hand-drawn buildings, in the same style as the world map.',
    'Map: the city gates of Djelibeybi are drawn as great gatehouses, with the road running through.',
    'World map: rivers wind between inked banks.',
    'Map: Ankh-Morpork shows slanting doorways, such as both ways into the Post Office, and hyphenated names read whole.',
    'Taxi: pick the ring from a list, sorted into those used lately, favourites and regions.',
  ]],
  ['1.1.12', [
    'Money: every coin is now counted, so moving it to your cloud and back keeps your purse right.',
    'When there are too many coins for the game to number, your purse is counted again for you.',
    'The mouse pointer suits your guild: a wand, broom, sword, glove, throwing knife or ankh.',
  ]],
  ['1.1.11', [
    'The client no longer slows down the longer you play.',
    'Your skeleton warrior has a row under your shields, and you are warned when its magic shield breaks.',
    'A floating shield shows as soon as it goes up.',
    'Blows that you and your group land are green.',
    'Skills: press "Learn…" to be taught by another player. A lesson shows on the tab when it finishes.',
    'Map: Sto Lat shows the journey back to Ankh-Morpork.',
  ]],
  ['1.1.10', [
    'Rings: your blorpes are listed by region. Press "Sort by region" to move them, or make regions of your own.',
    'Who\'s on: click a name to tell them something or remote an action.',
    'The mouse pointer is a wizard\'s wand. Setup can switch it back.',
    'Room picture: an octogram on the floor is drawn there, glowing when it glows.',
    'Buttons: there is an octogram to pick for an icon.',
    'The game is now told which version of the client you have.',
  ]],
  ['1.1.9', [
    'Map: the blue squares are gone. They marked people who only carry things, mostly passers-by; Find still locates them.',
  ]],
  ['1.1.8', [
    'Room picture: ibises, cockroaches, cabbages, alligators, zombies and newspaper boxes look like themselves.',
    'Room picture: cats, dogs and horses take their colours from their names.',
    'Room picture: dropped things such as mugs, blades, trousers, ladders and tortoises have their own pictures.',
    'Room picture: clocks, parcel counters and bronze plaques are drawn properly.',
    'Room picture: streets are cobbled along their whole length, and gardens have a hedge and daisies.',
    'Names no longer pick up a stray "and".',
  ]],
  ['1.1.7', [
    'Map: "Stop walking" also clears the path drawn on the map.',
    'Map: on the world map, roads now run right up to the city gates.',
    'Map: on the world map, each region keeps the shape of its own map, so journeys run the same way on both.',
    'Map: rivers on the world map now run where the region maps have them, and the Oasis is drawn as an oasis.',
    'Map: buildings drawn beside a city, and in the Ramtops and Uberwald, now have pages of their own. Click the square at the way in, then See inside.',
    'Map: the boats at Ohulan Cutash have a harbour to float in.',
    'Map: market stalls and temples are named on their own squares, in place of lists off to one side.',
    'You get an alert when someone nudges you.',
    'Map: the new maps carry the street, shop and place names from Quow\'s pictures, and his boats.',
    'Who\'s on lists playtesters, and no longer loses the creators.',
    'Quests: a new page in Your Book keeps your quest points and the quests you complete.',
    'Quests: "Get my quest lists" fills in what you have done and what is still to do.',
    'Quests: open a finished quest for the game\u2019s solution, or an unfinished one to ask it for hints.',
    'Quests: jot down something odd and it is pinned to the room, with a ? on the map.',
  ]],
  ['1.1.6', [
    'Mail: after sending a letter you are back at the list of letters.',
    'Mail: letters show who they are from and when, and long ones come through whole.',
    'Mail: switch between folders, such as inbox and received.',
  ]],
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
