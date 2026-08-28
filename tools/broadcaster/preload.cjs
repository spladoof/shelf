const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('broadcaster', {
  read: () => ipcRenderer.invoke('notices:read'),
  publish: (notices) => ipcRenderer.invoke('notices:publish', notices),
});
