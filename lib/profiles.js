'use strict';
// Each character keeps their own buttons, ledger, rings and containers. Whoever is playing
// sits at the top of userdata.json, where one character always was; the rest wait in "others".

// Saved as the game is played, on top of what a new character starts with.
const ALSO = ['scanned', 'gear', 'skills'];

// fresh() gives a new character's settings. Returns true when the saved data changed.
function switchTo(user, name, fresh) {
  if (!name || user.character === name) return false;
  // What was saved before characters were kept apart goes to the first one to log in.
  if (user.character) {
    const own = [...Object.keys(fresh()), ...ALSO];
    const others = (user.others ||= {});
    others[user.character] = Object.fromEntries(own.filter((k) => k in user).map((k) => [k, user[k]]));
    const next = { ...fresh(), ...others[name] };
    delete others[name];
    for (const key of own) delete user[key];
    Object.assign(user, next);
  }
  user.character = name;
  return true;
}

module.exports = { switchTo };
