const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('challengeApi', {
  onInit: (callback) => ipcRenderer.on('challenge:init', (_event, payload) => callback(payload)),
  submit: (value) => ipcRenderer.invoke('challenge:submit', value),
});
