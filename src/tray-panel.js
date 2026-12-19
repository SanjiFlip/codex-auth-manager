'use strict';
const {app,BrowserWindow,ipcMain,screen}=require('electron');
const path=require('node:path');

function createTrayPanel(actions){
  let panel,ready,revision=0,running=false;
  async function snapshot(){
    const state=await actions.currentState();
    const accounts=state.accounts.map(a=>({
      id:a.id,name:a.displayName,active:a.isActive,plan:a.planType,
      weekly:a.quotaSnapshot?.weekly?.usedPercent,reauth:a.needsReauth
    }));
    return {accounts,loggedIn:!!state.current?.exists&&!state.current.error,visible:actions.widgetVisible(),
      launch:state.settings?.launchAtLogin===true};
  }
  async function refresh(){
    if(!panel?.isVisible())return;
    const seq=++revision;
    let data;
    try{data=await snapshot()}catch{data={accounts:[],visible:actions.widgetVisible(),failed:true}}
    if(seq===revision&&panel?.isVisible())panel.webContents.send('tray:view',data);
  }
  function create(){
    const win=new BrowserWindow({width:326,height:414,show:false,frame:false,transparent:true,
      resizable:false,skipTaskbar:true,alwaysOnTop:true,minimizable:false,maximizable:false,
      webPreferences:{preload:path.join(__dirname,'tray-preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false}});
    panel=win;
    win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    win.webContents.on('will-navigate',event=>event.preventDefault());
    // A blur queued by hide() may arrive after the next right-click.
    win.on('blur',()=>setImmediate(()=>{
      if(!win.isDestroyed()&&win.isVisible()&&!win.isFocused())win.hide();
    }));
    win.on('closed',()=>{if(panel===win)panel=null});
    win.webContents.on('render-process-gone',()=>{if(!win.isDestroyed())win.destroy()});
    ready=win.loadFile(path.join(__dirname,'ui','tray.html'));
  }
  async function open(){
    const point=screen.getCursorScreenPoint();
    if(!panel)create();
    const win=panel;
    await ready;
    if(win.isDestroyed())return;
    const area=screen.getDisplayNearestPoint(point).workArea;
    const width=Math.min(326,area.width),height=Math.min(414,area.height);
    const x=Math.max(area.x,Math.min(point.x-18,area.x+area.width-width));
    const y=Math.max(area.y,Math.min(point.y-height,area.y+area.height-height));
    win.setBounds({x,y,width,height});
    win.webContents.send('tray:reset');
    win.show();win.focus();
    await refresh();
  }
  ipcMain.handle('tray:command',async(event,action,id)=>{
    if(!panel?.isVisible()||event.sender!==panel.webContents||event.senderFrame!==panel.webContents.mainFrame)
      throw Error('托盘菜单已关闭');
    if(action==='dismiss'){panel.hide();return}
    if(running)throw Error('操作进行中');
    running=true;
    try{
      switch(action){
        case 'main': panel.hide();actions.showMainWindow();return;
        case 'widget': panel.hide();actions.toggleWidgetWindow();return;
        case 'quit': panel.hide();app.quit();return;
        case 'launch': {
          const data=await snapshot();
          await actions.updateSettings({launchAtLogin:!data.launch});
          break;
        }
        case 'switch': {
          const data=await snapshot();
          if(!data.accounts.some(a=>a.id===id&&!a.active))throw Error('账号状态已变化，请重新选择');
          await actions.switchAccount(id,{restartCodex:true});
          break;
        }
        case 'restart':await actions.restart();break;
        default:throw Error('无效的菜单项');
      }
      actions.broadcastStateChanged();
      if(action!=='launch')panel?.hide();
    }finally{running=false}
  });
  return {open,refresh,dispose(){ipcMain.removeHandler('tray:command');panel?.destroy()}};
}
module.exports={createTrayPanel};
