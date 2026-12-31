'use strict';
// A pretend Discworld server for testing the client offline.
const net = require('net');
const path = require('path');
const { WorldMap } = require('../lib/map');

const IAC = 255, WILL = 251, SB = 250, SE = 240;

function start(port, log = []) {
  const world = new WorldMap(path.join(__dirname, '..', '..', 'quow_plugins'));
  // Start somewhere in Ankh-Morpork that has several exits.
  let here = [...world.rooms.values()].find((r) => r.map === 1 && world.exitsFrom(r.id).length >= 4).id;
  const server = net.createServer((s) => {
    let buf = '';
    const say = (t) => s.write(t + '\r\n', 'latin1');
    const gmcp = (name, data) => s.write(Buffer.concat([Buffer.from([IAC, SB, 201]),
      Buffer.from(name + ' ' + JSON.stringify(data)), Buffer.from([IAC, SE])]));
    const enter = () => {
      const r = world.rooms.get(here);
      gmcp('room.info', { identifier: here, name: r.name, kind: r.type });
      say('\x1b[1;32m' + r.name + '\x1b[0m');
      const dirs = world.exitsFrom(here).map((e) => e.cmd).join(', ');
      say(`There are some obvious exits: ${dirs}.`);
      say('A boring troll, a proud helmsman, two accountants and a small mottled dog are standing here.');
      say('A dirty pigeon is perched on the street lamp and a pudgy wizard and Louis Bingham are standing here.');
      say('A street lamp is emitting a grimy light here and a short sword, a mail shirt and an AMCW badge are on the ground.');
    };
    s.write(Buffer.from([IAC, WILL, 201]));
    say('Welcome to the pretend Discworld.');
    gmcp('char.info', { capname: 'Tester', guild: 'wizards' });
    gmcp('char.vitals', { hp: 1500, maxhp: 2000, gp: 200, maxgp: 400, xp: 123456, burden: 35, alignment: 'neutral' });
    gmcp('room.map', ' @-*\n |  ');
    enter();
    const run = (line) => {
      log.push(line);
      const alias = line.match(/^alias DwcRun (.*)$/);
      if (alias) { run.alias = alias[1].split(';'); return say('Ok.'); }
      if (line === 'DwcRun') return (run.alias || []).forEach(run);
      if (line === 'l me') {
        return say(['Looking at yourself again?  What a narcissist!', 'You see Grey-haired Testy Gremlin, the Fourth Level Wizard.',
          'He is nicest large Frost Gremlin you will ever meet.',
          "He has a towering frame, draped in a wizard's robe. His long, white silk hair cascades down to his belly. There is a spark in his bright, frost-blue eyes.",
          'He is in good shape.', 'He is standing.', 'He has a large metal shield floating around him.',
          'Holding : Ice Tree Staff (left hand) and Jagged Booger Hook (right hand).',
          "Wearing : a pair of bifocals, a pair of ruby red thigh-high boots, a pair of iron gauntlets, a durable wizard's red mink cloak with silk lining, a dark red wizard's pointy hat, a confused squirrel, a gold earring and a pair of ice blue crystal bubble earrings.",
          'His purse is bulging with coins.'].join('\r\n'));
      }
      if (line === 'ex my cloud') {
        say('A white and gold sparkling cloud is floating in the air here.');
        say('This is a small cloud of white and gold sparkling fog hovering about a yard above the ground.  It swirls and changes its shape.');
        say('It is in good shape.'); say('It is floating in the air here.');
        say('Carrying: a grey denim pack and a white and gold sparkling beach towel.');
        return say('Its purse is tinkling with coins.');
      }
      if (line === 'mapped') {
        for (const l of ['     &      It is night and there is no moon.',
          '     |      This intersection is the epicentre of a rushing, erratic crowd. ',
          ' *-  *      The chaos may be something to do with the many junctions that Short',
          '  \\  |      Street sprouts at this point: God Street crosses here from east to',
          ' &-$-@-$-$- west, while Heroes Street passes by.',
          '     -$   * ',
          '            There are five obvious exits: north, southeast, east, west and',
          '            south.',
          '            A tall man is standing here.']) say(l);
        return;
      }
      if (line === 'cbl') {
        say("The gold ring (1) 'lodgers blorp' is in excellent condition.");
        say("The silver ring (2) 'lancre blorp' is in poor condition.");
        return say("The copper ring (1) 'genua blorp' is in good condition.");
      }
      if (line === 'fumble') return say('Your fading strength makes you drop a grey denim pack.');
      if (line === 'break') return say('There is a sudden white flash.  Your magical shield has broken.');
      if (line.startsWith('cast ')) return say('You prepare to cast the spell.');
      if (line === 'i') { say('You are unburdened (10%) by:'); say('Wearing : a wizard\'s pointy hat, a hunter\'s pack, a utility belt, a white wizard\'s lunch sack and a confused squirrel.'); return say('Carrying: a dark red candle.'); }
      if (line === 'l knap') { say("The hunter's pack has one main pocket and two side pockets."); return say('It is over a quarter full with: a small leather shield, seven jars of screaming mandrake roots and some fine grey ash.'); }
      if (line === 'l hunter\'s pack') { say("The hunter's pack has one main pocket and two side pockets."); return say('It is over a quarter full with: a small leather shield, seven jars of screaming mandrake roots and some fine grey ash.'); }
      if (line === 'llunch') { say("The white wizard's lunch sack has one main pocket and one cheese pocket."); return say('It is over a quarter full with: four human left eyes, a dog left eye, eight human right eyes, a human right hand and a human heart.'); }
      if (line === "components for Pragi's Fiery Gaze") return say("Pragi's Fiery Gaze will consume an eye.");
      if (line === "components for Transcendent Pneumatic Alleviator") return say('Transcendent Pneumatic Alleviator requires some ash, a large shield and a\r\nparsnip but will not consume them.');
      if (line === "components for Wurphle's Midnight Snack") return say("You don't need anything to cast Wurphle's Midnight Snack");
      if (line.startsWith('components for ')) return say('What?');
      if (line === 'group') { say('[raiders] You have joined the group.'); say('[raiders] Somebody has joined the group.'); return say('[raiders] Another: hello'); }
      if (line === 'take') return say("You get a human right hand from the white wizard's lunch sack.");
      if (line === 'drophand') return say('You drop a human right hand.');
      if (line === 'longtell') return say('Somebody tells you: this is a long message that the game has wrapped onto\r\na second line and then onward to the end of it.');
      if (line === 'tell') return say('Somebody tells you: hello there.');
      const exit = world.exitsFrom(here).find((e) => e.cmd === line);
      if (exit) { here = exit.to; return enter(); }
      say('What?');
    };
    s.on('data', (d) => {
      // Drop telnet negotiation from the client.
      buf += d.toString('latin1').replace(/\xff\xfa[\s\S]*?\xff\xf0|\xff[\xfb-\xfe]./g, '');
      const lines = buf.split('\r\n');
      buf = lines.pop();
      lines.forEach(run);
    });
    s.on('error', () => {});
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}

module.exports = { start };
if (require.main === module) start(4999).then(() => console.log('Pretend MUD on 4999'));
