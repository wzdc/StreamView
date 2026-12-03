const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {

  config: {
    get: () => ipcRenderer.invoke('/config/get'),
    save: (data) => ipcRenderer.invoke('/config/save', data),
  },
  
  drive: {
    get: (data) => ipcRenderer.invoke('/drive/get', data),
    add: (data) => ipcRenderer.invoke('/drive/add', data),
    edit: (data) => ipcRenderer.invoke('/drive/edit', data),
    del: (data) => ipcRenderer.invoke('/drive/delete', data),
    list: (data) => ipcRenderer.invoke('/drive/list', data),
  },
  
  player: {
    play: (data) => ipcRenderer.invoke('/player/play', data),
    inputfile: (data) => ipcRenderer.invoke('/player/input-file', data),
    addfile: (data) => ipcRenderer.invoke('/player/add-file', data),
  },
  
  selectFolder:() => ipcRenderer.invoke('select-folder'),
  selectFile:() => ipcRenderer.invoke('select-file'),
  
});
