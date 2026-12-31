'use strict';
// The installed app: runs the same server inside Electron and shows its page.
const { app, BrowserWindow, Menu, dialog, shell, ipcMain, net } = require('electron');
const { autoUpdater } = require('electron-updater');
const fs = require('fs');
const sockets = require('net');
const path = require('path');
const { getMaps, hasMaps } = require('./lib/getmaps');

const PORT = +process.env.DWC_LISTEN || 8765;
const URL = `http://127.0.0.1:${PORT}`;
let main = null;

// Quow's maps are read from your own computer; they are not part of this app. If there are none,
// you can have the app fetch Quow's pack from his site, point it at a copy, or play without.
async function findQuow(saved, data) {
  let known = null;
  try { known = JSON.parse(fs.readFileSync(saved, 'utf8')).quowDir; } catch { /* first run */ }
  const fetched = path.join(data, 'quow_plugins');
  const found = [process.env.DWC_QUOW, known, 'E:\\MUSHclientx64\\quow_plugins', 'C:\\MUSHclient\\quow_plugins', 'C:\\Program Files (x86)\\MUSHclient\\quow_plugins', fetched].find(hasMaps);
  if (found) return found;
  for (;;) {
    const { response } = await dialog.showMessageBox({
      type: 'question', title: 'Discworld Client', noLink: true, defaultId: 0, cancelId: 2,
      message: 'There are no maps on this computer yet.',
      detail: "The maps are by Airk and Kefka, with map data and updates by Quow.\n\n\"Get the maps\" downloads Quow's own pack (about 9 MB) from quow.co.uk to this computer.",
      buttons: ['Get the maps', 'I already have them...', 'Play without maps'],
    });
    if (response === 2) return null;
    if (response === 1) {
      const picked = dialog.showOpenDialogSync({ title: "Choose Quow's \"quow_plugins\" folder", properties: ['openDirectory'] })?.[0];
      if (hasMaps(picked)) return picked;
      if (picked) await dialog.showMessageBox({ type: 'warning', title: 'Discworld Client', message: 'The maps are not in that folder.' });
      continue;
    }
    const wait = new BrowserWindow({ width: 380, height: 130, resizable: false, minimizable: false, title: 'Discworld Client', backgroundColor: '#15161b', autoHideMenuBar: true });
    wait.loadURL('data:text/html,<body style="margin:0;padding:34px 24px;background:%2315161b;color:%23eee;font:15px Segoe UI,sans-serif">Getting the maps from quow.co.uk...</body>');
    try {
      await getMaps(fetched, (url) => net.fetch(url));
      return fetched;
    } catch (e) {
      console.error('[maps] ' + e.message);
      await dialog.showMessageBox({ type: 'error', title: 'Discworld Client', message: 'The maps could not be downloaded.', detail: e.message });
    } finally {
      wait.destroy();
    }
  }
}

const portFree = () => new Promise((resolve) => {
  const probe = sockets.createServer().once('error', () => resolve(false)).once('listening', () => probe.close(() => resolve(true))).listen(PORT, '127.0.0.1');
});

// A new version is looked for as the app opens and every three hours, and downloaded on its own.
// It is never installed under you, which would log you out: you press the button, or it goes in
// when you close the app.
const update = { version: app.getVersion(), ready: null, note: '' };
function tell(change) {
  Object.assign(update, change);
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send('update:state', update);
}
function watchUpdates() {
  ipcMain.handle('update:state', () => update);
  ipcMain.handle('update:install', () => { if (update.ready) autoUpdater.quitAndInstall(true, true); });
  // Run from the source folder there is nothing to update.
  if (!app.isPackaged) return;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-available', (info) => tell({ note: `Downloading version ${info.version}...` }));
  autoUpdater.on('update-not-available', () => tell({ note: 'Up to date.' }));
  autoUpdater.on('update-downloaded', (info) => tell({ ready: info.version, note: `Version ${info.version} is ready.` }));
  autoUpdater.on('error', (e) => { console.error('[update] ' + e.message); tell({ note: 'Could not check for updates.' }); });
  const check = () => { if (!update.ready) autoUpdater.checkForUpdates().catch(() => {}); };
  setTimeout(check, 5000);
  setInterval(check, 3 * 60 * 60 * 1000);
}

async function start() {
  const data = app.getPath('userData');
  fs.mkdirSync(data, { recursive: true });
  const saved = path.join(data, 'app.json');
  if (!await portFree()) {
    dialog.showErrorBox('Discworld Client', 'Another copy of the client is still running. Close it, wait a minute, and start this again.');
    return app.quit();
  }
  const quow = await findQuow(saved, data);
  if (quow) {
    fs.writeFileSync(saved, JSON.stringify({ quowDir: quow }));
    process.env.DWC_QUOW = quow;
    // Bring your settings across the first time.
    const mine = path.join(data, 'userdata.json'), old = path.join(quow, '..', 'DiscworldClient', 'userdata.json');
    if (!fs.existsSync(mine) && fs.existsSync(old)) fs.copyFileSync(old, mine);
  }
  process.env.DWC_DATA = data;
  process.env.DWC_STAY = '1';
  process.env.DWC_LISTEN = String(PORT);
  require('./server.js');

  Menu.setApplicationMenu(null);
  const look = { icon: path.join(__dirname, 'build', 'icon.png'), backgroundColor: '#15161b', webPreferences: { autoplayPolicy: 'no-user-gesture-required', preload: path.join(__dirname, 'preload.js') } };
  main = new BrowserWindow({ width: 1400, height: 900, title: 'Discworld Client', ...look });
  // The pop-out windows stay in the app; other links open in your browser.
  app.on('web-contents-created', (_e, contents) => {
    contents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith(URL + '/')) return { action: 'allow', overrideBrowserWindowOptions: look };
      if (/^https?:/.test(url)) shell.openExternal(url);
      return { action: 'deny' };
    });
  });
  main.webContents.setWindowOpenHandler(({ url }) => (url.startsWith(URL + '/') ? { action: 'allow', overrideBrowserWindowOptions: look } : { action: 'deny' }));
  main.on('closed', () => app.quit());
  // Started from a hidden console, Windows hides the first window unless it is shown again.
  main.once('ready-to-show', () => { main.show(); main.focus(); });
  main.loadURL(URL);
  watchUpdates();
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  // The small window shown while maps download closes before the real one opens; that is not the end.
  app.on('window-all-closed', () => {});
  app.on('second-instance', () => { if (main) { if (main.isMinimized()) main.restore(); main.show(); main.focus(); } });
  app.whenReady().then(start);
}
