const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('quitApi', {
  submit: (password) => ipcRenderer.invoke('quit:submit', password),
});
