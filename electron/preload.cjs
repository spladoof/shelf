const { contextBridge, ipcRenderer } = require('electron');

// The renderer gets these calls and nothing else - no filesystem, no child
// processes, no direct IPC.
contextBridge.exposeInMainWorld('shelf', {
  scan: () => ipcRenderer.invoke('games:scan'),
  launch: (game) => ipcRenderer.invoke('games:launch', game),
  readLibrary: () => ipcRenderer.invoke('library:read'),
  writeLibrary: (library) => ipcRenderer.invoke('library:write', library),
  pickBackground: () => ipcRenderer.invoke('background:pick'),
});
