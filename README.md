# Discworld graphical client

Double-click **Start Discworld Client.cmd**. A window opens; press **Connect**
and log in by typing in the command box. Passwords are hidden and not saved.
Closing the window ends the session after one minute.

Log out of MUSHclient first if it is using the same character.

## What it does

- **Map:** follows you. Click a room to see the route, double-click to walk.
  Drag to pan, use the wheel to zoom. **Stop walking** sends `stop`.
  Walking creates a game alias called `DwcRun`. **New map** switches between
  a redrawn map and Quow's original pictures. Water, parks,
  rivers, roads and fields in the redrawn maps are taken from the colours in
  those pictures. Maps with no room data (mazes, libraries) show the picture.
- **Other spells** sit in a second row: Float, Cover and Dry use the "Cast
  on" picker; Guardian, Light, Snack and Attune use the item box. Edit them
  under Setup. Cover, Light and Nimbus turn red or green like the
  attacks; the item names they look for have not been checked in the game.
- **Mail:** in a post office a **Mail** button appears. It opens a window over the
  game's mailer to read, reply, write and delete letters, and switch folders. Letters you delete go
  when you close the window.
- **Quests:** a page in Your Book shows your quest points, lists the quests you
  complete (including earlier ones, from the game's own list), and keeps your own notes of things to look into, pinned to rooms on
  the map. It carries no
  solutions or hints of its own: opening a quest asks the game for them.
- **Places** carry Quow's own colour square and icon (shops, food, banks,
  jobs, player shops and so on). **Key** shows what they mean. Hover for the
  kind, click for what is sold and who is there. Under Find, pick a kind of
  place to list the nearest ones.
- **World map** (top of the map list) is one continuous map: the Sto Plains,
  Klatch, Ramtops and Uberwald side by side, with Ankh-Morpork, Sto-Lat,
  Djelibeybi and Ephebe set into them. Zoom in on a city to see its streets.
  Each region keeps the shape of its own map, so journeys run the same way on
  both, and its cities are sized to meet its roads.
  Genua and Bes Pelargic have no road to the rest and stand apart. Town names
  come from a list in `lib/towns.js`.
  Building interiors and places you cannot walk to from there are left out.
- **Chat** has its own panel at the top right, with the other tabs below it.
- **Room picture:** draws the exits, people, creatures and items the game
  describes. Click a figure to target it, click an exit to walk through it.
  It can only show what is written in the room description.
- **Bars:** HP, GP, burden and XP.
- **Chat:** tells, group talk and says, copied to their own panel.
- **Rings:** **Scan rings** sends `cbl` (needs your `cbl` alias).
  Clicking a ring sends `j <name>`; change `j` to `jpct` under **Setup**.
- **Attacks:** pick a guild, type a target, click. Only wizard is filled in;
  edit any guild under **Setup**.
- **Spell colours:** **Check components** sends the commands listed under
  **Setup** (`i`, `l knap`, `llunch`). Green means everything was found, red
  means something is missing. Press it again after casting; nothing is counted.
- **Room picture:** draws the setting from the room's name and description
  (streets, bridges, halls, taverns and so on), with the weather and time of day
  outdoors, and buildings beside the exits that lead indoors.
- **Walls and doors:** outdoors, a building you can walk into shows its wall on that side. Doors named in the description or in messages are drawn open, closed or `?` (not seen yet); clicking one sends `open <way> door` or `close <way> door`.
- **Portals:** a wizard's door is drawn as it forms, solidifies and opens; click it for Look, Open and Enter. A burning one raises a warning, since going through hurts.
- **Warnings:** low health (set the level in Setup), incoming tells and being nudged beep and blink the tab title.
- **Map names:** the redrawn maps carry the street, shop and place names lettered on your copy of Quow's pictures, read from them as the maps open. Zoom in to see more.
- **Buildings:** a building Quow draws beside a city, or off the roads of the Ramtops or Uberwald, has a page of its own, listed with that map. Click the square at its way in, then **See inside**.
- **Shield watch:** impact, skin, holy and floating shields with how long each has been up; *Check shields* sends `shields`.
- **XP meter:** experience gained since connecting and per hour; click to restart it.
- **Shop search:** tick *Shops and traders only* under Find, and press *Walk* on a result.
- **Log:** game text and your commands are saved to `logs\YYYY-MM-DD.txt`; passwords are left out. Turn it off in Setup.
- **Numpad:** moves you as in MUSHclient (8 north, 5 `ka`, 0 `loot` and so on); change it under Setup.
- **Ask what spells need:** sends `components for` each spell on your buttons and uses the game's answers for green and red.
- **Inventory actions:** click an item to look, get, put, hold, wear, remove or drop it.
- **Index everything:** one button sends `i` and looks in each container; search the result under Inventory.
- **Inventory:** your bags are icons that open into pictures of what is inside, with counts.
- **Taxi:** buttons for your `taxi1`, `taxi2`, `taxi3` and duty aliases, with passenger and ring boxes; edit them under Setup.
- **Money:** purse, bank balance and what changed since connecting; *Check money* sends `i` and `money brief`.
- **Worn rings:** clicking a ring that is not in excellent condition asks first (level set in Setup).
- **Your figure:** the character you set in the Me tab is the one shown in the room picture and on the map.
- **Me**: your character, drawn from the game's `l me` description (press *Read my description*). Every feature can be changed by hand, and the same figure stands in the room picture. Press it again after changing gear.
- **Companion:** a tab (or own window) for your cloud, horse or other companion:
  whether it is here, where it was last seen, what it carries, and buttons to
  give, take back and fetch. Type what you call it at the top. Edit the commands
  in Setup.
- **Inventory:** counts what is in your lunch sack and pack. Taking or putting
  things updates the count; **Own window** opens it on its own. Items the game
  calls "some", such as ash, cannot be counted.
- **Shields:** choose yourself, a group member or someone in the room next to
  the target box, then press **Shield (TPA)**.
- **Alerts:** a red bar and beep when something is dropped, knocked out of
  orbit, or your shield breaks. Nothing is sent until you click.
- **Find:** rooms, people, shop and trader items, with distance in moves.
- **Room:** the game's text map and written map.
- **Setup:** your own command buttons.

## Needs

- Node.js 24 or later.
- Quow's plugins in `..\quow_plugins` when run from this folder. The installed app can fetch them for you.

Settings, rings and bookmarks are saved in `userdata.json`. To change the
server, create `config.json`, for example:

    { "host": "discworld.starturtle.net", "port": 4242 }

## Test

    node test/test.js

## Installed app

`npm run dist` builds `dist/Discworld Client Setup <version>.exe`. The installed app keeps its settings and logs in `%APPDATA%\Discworld Client` and reads maps from your own `quow_plugins` folder. If there is none, it offers to download Quow's pack from quow.co.uk, to choose a folder you already have, or to run without maps.

## The maps

The maps are by **Airk and Kefka**, updated for Quow's plugin; the map data and the terrain picture of the Disc are by **[Quow](https://quow.co.uk/)**. None of it is part of this project or its installer: it is read from your own computer.

## Updates

The installed app looks for a new version as it opens and every three hours, downloads it, and shows
**Restart and update**. It never restarts on its own; if you choose **Later** it goes in when you close
the app. Releases are published to `moodytechndev/discworldclient`.

