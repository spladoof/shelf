const { contextBridge, ipcRenderer } = require('electron');

// The renderer gets these two calls and nothing else - no filesystem, no
// child processes, no direct IPC.
contextBridge.exposeInMainWorld('shelf', {
  scan: () => ipcRenderer.invoke('games:scan'),
  launch: (game) => ipcRenderer.invoke('games:launch', game),
});
