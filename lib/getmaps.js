'use strict';
// Fetches Quow's own pack from his site to this computer, when the player asks for it. The maps are
// by Airk and Kefka, with map data and updates by Quow, and none of it comes with this client.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PACK = 'https://quow.co.uk/quow_cowbar.zip';
// Only what this client reads is unpacked. A name has to fit exactly, so none can climb out of the folder.
const WANTED = /^(?:maps\/[\w-]+\.(?:png|wav)|maps\/_quowmap_database\.db|QuowMinimap\.xml|QuowReadme\.txt)$/;
const NEEDED = ['QuowMinimap.xml', 'maps/_quowmap_database.db'];
const MOST = 200 * 1024 * 1024;

// Whether a folder holds what the maps are read from.
const hasMaps = (dir) => !!dir && NEEDED.every((name) => fs.existsSync(path.join(dir, name)));

// The wanted files of a zip, by name.
function unzip(zip) {
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('The download is not a zip file.');
  const files = new Map();
  let at = zip.readUInt32LE(end + 16), size = 0;
  for (let n = zip.readUInt16LE(end + 10); n > 0; n--) {
    if (zip.readUInt32LE(at) !== 0x02014b50) throw new Error('The downloaded zip file is damaged.');
    const method = zip.readUInt16LE(at + 10), packed = zip.readUInt32LE(at + 20), long = zip.readUInt16LE(at + 28);
    const local = zip.readUInt32LE(at + 42), name = zip.toString('utf8', at + 46, at + 46 + long);
    at += 46 + long + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
    if (!WANTED.test(name)) continue;
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const body = zip.subarray(start, start + packed);
    if (method !== 0 && method !== 8) throw new Error('The zip file is packed in a way this client cannot read.');
    const data = method === 8 ? zlib.inflateRawSync(body, { maxOutputLength: MOST }) : body;
    if ((size += data.length) > MOST) throw new Error('The download is far bigger than expected.');
    files.set(name, data);
  }
  return files;
}

// Downloads the pack into "dir". The folder appears only once everything is in it.
async function getMaps(dir, get = fetch) {
  const reply = await get(PACK);
  if (!reply.ok) throw new Error(`quow.co.uk answered ${reply.status}.`);
  const files = unzip(Buffer.from(await reply.arrayBuffer()));
  if (!NEEDED.every((name) => files.has(name))) throw new Error('The download did not hold the maps.');
  const half = dir + '.part';
  fs.rmSync(half, { recursive: true, force: true });
  fs.mkdirSync(path.join(half, 'maps'), { recursive: true });
  for (const [name, data] of files) fs.writeFileSync(path.join(half, name), data);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.renameSync(half, dir);
}

module.exports = { PACK, getMaps, hasMaps, unzip };
