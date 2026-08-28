const { contextBridge, ipcRenderer } = require('electron');

// Wrap each push channel so the renderer receives only the payload - never the
// IpcRendererEvent, which would hand it a way to send on arbitrary channels.
const on = (channel, handler) => {
  const listener = (_event, payload) => handler(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.off(channel, listener);
};

// The renderer gets these calls and nothing else - no filesystem, no child
// processes, no direct IPC.
contextBridge.exposeInMainWorld('shelf', {
  scan: () => ipcRenderer.invoke('games:scan'),
  launch: (game) => ipcRenderer.invoke('games:launch', game),
  readLibrary: () => ipcRenderer.invoke('library:read'),
  writeLibrary: (library) => ipcRenderer.invoke('library:write', library),
  pickBackground: () => ipcRenderer.invoke('background:pick'),
  quit: () => ipcRenderer.invoke('app:quit'),
  backgroundFromUrl: (url) => ipcRenderer.invoke('background:fromUrl', url),
  fetchNotices: () => ipcRenderer.invoke('notices:fetch'),

  version: () => ipcRenderer.invoke('update:version'),
  checkForUpdate: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateAvailable: (handler) => on('update:available', handler),
  onUpdateProgress: (handler) => on('update:progress', handler),
  onUpdateReady: (handler) => on('update:ready', handler),
});
