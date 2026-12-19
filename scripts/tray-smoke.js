// Actual main/preload/windows; isolated synthetic accounts and a fake OS adapter.
const {app,BrowserWindow,Tray,screen}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'cam-tray-'));
const home=path.join(temp,'codex');fs.mkdirSync(home);
process.env.CODEX_HOME=home;process.env.CAM_DATA_ROOT=path.join(temp,'vault');
app.setPath('appData',temp);app.setPath('userData',path.join(temp,'electron'));
fs.writeFileSync(path.join(home,'config.toml'),'cli_auth_credentials_store = "file"\n');
const jwt=value=>'eyJhbGciOiJub25lIn0.'+Buffer.from(JSON.stringify(value)).toString('base64url')+'.synthetic';
function credentials(person,workspace){return JSON.stringify({auth_mode:'chatgpt',tokens:{
  access_token:jwt({sub:person,exp:2000000000,'https://api.openai.com/auth':{chatgpt_account_id:workspace,chatgpt_plan_type:'plus'}}),
  id_token:jwt({sub:person,email:person+'@example.invalid'}),refresh_token:'SYNTHETIC-'+person+'-'+workspace,
}})}
const first=credentials('first','shared-workspace'),second=credentials('second','shared-workspace');
const authPath=path.join(home,'auth.json');fs.writeFileSync(authPath,first);

const source=process.argv.includes('--packaged')
  ?path.resolve(process.argv[process.argv.indexOf('--packaged')+1],'win-unpacked/resources/app.asar/src')
  :path.resolve('src');
const adapter=require(path.join(source,'windows-codex'));
let launches=0,icon;
adapter.discover=async()=>({synthetic:true});
adapter.stop=async()=>{};
adapter.launch=async()=>{launches++};
require(path.join(source,'official-account')).queryOfficialAccount=async()=>{throw Error('Offline fixture')};
const on=Tray.prototype.on;
Tray.prototype.on=function(name,...args){
  if(name==='right-click')icon=this;
  return on.call(this,name,...args);
};
app.commandLine.appendSwitch('force-device-scale-factor','1');
require(path.join(source,'main'));
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(test,label){
  for(let i=0;i<120;i++){if(await test())return;await sleep(60)}
  throw Error('Timed out: '+label);
}
const find=file=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith(file)&&!w.webContents.isLoading());
const evaluate=(w,js)=>w.webContents.executeJavaScript(js);
const out=path.resolve('output/design');
fs.mkdirSync(out,{recursive:true});
async function capture(win,name){
  await sleep(180);
  fs.writeFileSync(path.join(out,name+'.png'),(await win.webContents.capturePage()).toPNG());
}
setTimeout(()=>app.exit(1),40000);
(async()=>{
  await until(()=>icon&&find('manager.html'),'tray registration');
  const main=find('manager.html');
  await evaluate(main,'window.codexAuth.importCurrent("日常工作")');
  fs.writeFileSync(authPath,second);
  await evaluate(main,'window.codexAuth.importCurrent("研究与探索")');
  main.minimize();
  await sleep(300);
  icon.emit('right-click');
  await until(()=>find('tray.html')?.isVisible(),'right click');
  const win=find('tray.html'),run=js=>evaluate(win,js);
  const click=action=>run(`document.querySelector('[data-act="${action}"]').click()`);
  await until(()=>run('document.querySelector("#count").textContent.includes("2 个")'),'account list');
  assert.equal(await run('typeof window.codexAuth'),'undefined');
  assert.equal(await run('document.querySelector("nav").scrollHeight<=document.querySelector("nav").clientHeight+1'),true);
  const b=win.getBounds(),area=screen.getDisplayMatching(b).workArea;
  assert.ok(b.x>=area.x&&b.y>=area.y&&b.x+b.width<=area.x+area.width&&b.y+b.height<=area.y+area.height);
  await capture(win,'tray');
  await click('accounts');await capture(win,'tray-accounts');
  await run('document.querySelector("[data-act=choose]:enabled").click()');
  assert.equal(launches,0);await capture(win,'tray-confirm');
  await click('back');await click('restart');await click('back');assert.equal(launches,0);
  await click('accounts');await run('document.querySelector("[data-act=choose]:enabled").click()');
  await click('accept');await until(()=>launches===1&&!win.isVisible(),'switch');
  icon.emit('right-click');await until(()=>win.isVisible(),'reopen');
  await click('main');await until(()=>main.isVisible()&&!main.isMinimized(),'restore main');
  await evaluate(main,'window.codexAuth.showWidget()');
  await until(()=>find('meter.html'),'meter');
  const meter=find('meter.html');
  await until(()=>evaluate(meter,'document.querySelectorAll(".resize").length===8'),'resize handles');
  // Simulate a cursor delta through the real bounds IPC without moving the user's mouse.
  const cursor=screen.getCursorScreenPoint;
  const start=meter.getBounds();
  try{
    const point=cursor();
    screen.getCursorScreenPoint=()=>point;
    await evaluate(meter,'window.codexAuth.startWidgetResize("w")');
    screen.getCursorScreenPoint=()=>({x:point.x-40,y:point.y});
    await evaluate(meter,'window.codexAuth.updateWidgetResize()');
    await evaluate(meter,'window.codexAuth.endWidgetResize()');
    assert.equal(meter.getBounds().width,start.width+40);
  }finally{screen.getCursorScreenPoint=cursor}
  await evaluate(meter,'document.querySelector("#theme-btn").click()');
  await until(()=>evaluate(main,'document.body.classList.contains("dark")'),'shared dark');
  await evaluate(meter,'document.querySelector("#pin-btn").click()');
  await sleep(100);
  assert.equal(await evaluate(meter,'document.querySelector("#pin-btn").getAttribute("aria-pressed")==="true"'),meter.isAlwaysOnTop());
  const work=screen.getDisplayMatching(meter.getBounds()).workArea;
  meter.setPosition(work.x,work.y+12);
  await sleep(550);
  const dock=await evaluate(meter,'window.codexAuth.collapseWidgetDock()');
  assert.equal(dock.ok,true);
  await evaluate(main,'window.codexAuth.showWidget()');
  await until(()=>meter.getBounds().x>=work.x-2,'dock expansion');
  icon.emit('right-click');await until(()=>win.isVisible(),'dark panel');
  await until(()=>run('document.body.classList.contains("dark")&&document.querySelector("#widget-label").textContent.includes("隐藏")'),'theme and widget');
  await capture(win,'tray-dark');
  await click('widget');await until(()=>!meter.isVisible()&&!win.isVisible(),'hide widget');
  console.log('TRAY PASS: minimize, emitted right-click, bounds, isolated preload, synthetic switch, restart cancellation, restore, widget, theme, resize, dock and pin');
  app.exit(0);
})().catch(error=>{console.error(error);app.exit(1)});
