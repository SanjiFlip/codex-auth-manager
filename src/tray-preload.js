'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('trayMenu',{
  invoke:(action,id)=>ipcRenderer.invoke('tray:command',action,id),
  onView:callback=>ipcRenderer.on('tray:view',(_,data)=>callback(data)),
  onReset:callback=>ipcRenderer.on('tray:reset',()=>callback())
});
