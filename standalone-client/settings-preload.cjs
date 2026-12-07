const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('asciilandsClientSettings',{
  read:()=>ipcRenderer.invoke('client-settings-read'),
  save:value=>ipcRenderer.invoke('client-settings-save',value)
});
