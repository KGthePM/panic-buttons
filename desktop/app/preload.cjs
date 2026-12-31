// What the TV page can ask the app for. In a normal browser
// there is no panicApp, and then the page also waits for a click before any sound.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('panicApp', { update: () => ipcRenderer.invoke('update') });
