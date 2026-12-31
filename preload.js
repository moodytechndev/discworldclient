'use strict';
// The only things the page may ask of the installed app: which version it is, and the updates.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('dwcApp', {
  update: () => ipcRenderer.invoke('update:state'),
  onUpdate: (show) => ipcRenderer.on('update:state', (_e, state) => show(state)),
  install: () => ipcRenderer.invoke('update:install'),
});
