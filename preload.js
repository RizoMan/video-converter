const { contextBridge } = require('electron');

// Exponer APIs seguras al renderer si es necesario en el futuro
contextBridge.exposeInMainWorld('electron', {
    version: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome
});
