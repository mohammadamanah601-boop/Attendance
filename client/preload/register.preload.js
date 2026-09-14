const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('registerApi', {
  submit: (registrationToken) => ipcRenderer.invoke('register:submit', registrationToken),
});
