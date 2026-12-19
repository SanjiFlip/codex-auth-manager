'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
app.getVersion=()=>require('../package.json').version;
const packagedIndex=process.argv.indexOf('--packaged');
const sourceRoot=path.resolve(packagedIndex<0?'src':path.join(process.argv[packagedIndex+1]||'output/antigravity-build','win-unpacked/resources/app.asar/src'));
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'cam-ag-smoke-'));
process.env.CODEX_HOME=path.join(temp,'codex');process.env.CAM_DATA_ROOT=path.join(temp,'vault');fs.mkdirSync(process.env.CODEX_HOME);app.setPath('userData',path.join(temp,'electron'));
fs.writeFileSync(path.join(process.env.CODEX_HOME,'config.toml'),'cli_auth_credentials_store = "file"\n');
const data={supported:true,installed:true,version:'2.18.1',executable:'C:\\Demo\\Antigravity.exe',current:'work@example.invalid',pending:false,accounts:[{id:'a',name:'日常工作',email:'work@example.invalid',current:true},{id:'b',name:'研究项目',email:'research@example.invalid',current:false}],backups:[{id:'backup',reason:'切换至日常工作',createdAt:new Date().toISOString()}]};
let calls=[],hold,failSwitch='',failState=false,failOpen=false;
const runtimes=[{id:'windows',label:'Windows'},{id:'test-wsl',label:'WSL · Ubuntu'}];
const wslData={...data,current:'wsl-work@example.invalid',accounts:[{id:'wsl-a',name:'WSL 工作',email:'wsl-work@example.invalid',current:true},{id:'wsl-b',name:'WSL 个人',email:'wsl-personal@example.invalid',current:false}],backups:[]};
require(path.join(sourceRoot,'antigravity')).createAntigravity=()=>async request=>{
 calls.push(request);
 const runtime=request.runtime||'windows',view=runtime==='test-wsl'?wslData:data;
 if(request.action==='state'&&failState){failState=false;throw Error('状态读取失败')}
 if(request.action==='open'&&failOpen){failOpen=false;throw Error('[ANTIGRAVITY_STILL_RUNNING] Antigravity 桌面进程仍在运行。')}
 if(request.action==='rename')view.accounts.find(a=>a.id===request.id).name=request.name;
 if(request.action==='switch'){
   if(failSwitch){const failure=failSwitch;failSwitch='';if(failure==='pending')view.pending=true;throw Error(failure==='pending'?'切换未完成，请恢复备份。':'[ANTIGRAVITY_STILL_RUNNING] 应用仍在后台运行。')}
   await new Promise(r=>hold=r);view.accounts.forEach(a=>a.current=a.id===request.id);view.current=view.accounts.find(a=>a.current).email;
 }
 if(request.action==='restore')view.pending=false;
 return structuredClone({...view,runtime,runtimes});
};
require(path.join(sourceRoot,'main'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let win;
async function until(fn){for(let i=0;i<120;i++){if(await fn())return;await sleep(100)}throw Error('Timed out')}
const evaluate=js=>win.webContents.executeJavaScript(js);const click=s=>evaluate(`document.querySelector(${JSON.stringify(s)}).click()`);
const timeout=setTimeout(()=>{console.error('ANTIGRAVITY timeout');app.exit(1)},45000);
(async()=>{
 await until(()=>{win=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('manager.html'));return win&&!win.webContents.isLoading()});
 await click('[data-page="antigravity"]');await until(()=>evaluate('document.querySelectorAll(".ag-card").length===2'));
 await click('[data-ag="rename"][data-id="b"]');await evaluate('document.querySelector("#ag-dialog input").value="研究 <script>测试</script>"');await click('#ag-dialog [type="submit"]');await until(()=>evaluate('document.querySelector(".ag-cards").textContent.includes("研究 <script>测试</script>")'));assert.equal(await evaluate('document.querySelectorAll(".ag-cards script").length'),0);
 await click('[data-ag="switch"][data-id="b"]');assert.equal(calls.filter(c=>c.action==='switch').length,0);await click('#ag-dialog [type="submit"]');await until(()=>!!hold);assert.ok(await evaluate('[...document.querySelectorAll("[data-ag]")].every(b=>b.disabled)'));hold();await until(()=>evaluate('document.querySelector(".ag-current").textContent.includes("研究")'));
 data.pending=true;await click('[data-ag="state"]');await until(()=>evaluate('!!document.querySelector("[data-ag=recover]")'));await click('[data-ag="recover"]');await click('#ag-dialog [type="submit"]');await until(()=>evaluate('!document.querySelector("[data-ag=recover]")'));
 failSwitch='pending';await click('[data-ag="switch"][data-id="a"]');await click('#ag-dialog [type="submit"]');await until(()=>evaluate('!!document.querySelector("[data-ag=recover]")'));assert.ok(calls.at(-1).action==='state','failed mutation must refresh current recovery state');assert.ok(await evaluate('document.querySelector("[data-ag=switch][data-id=a]").disabled'));await click('[data-ag="recover"]');await click('#ag-dialog [type="submit"]');await until(()=>evaluate('!document.querySelector("[data-ag=recover]")'));
 failSwitch='still-running';await click('[data-ag="switch"][data-id="a"]');await click('#ag-dialog [type="submit"]');await until(()=>evaluate('!!document.querySelector("[data-force-prompt]")'));const beforeForce=calls.filter(c=>c.action==='switch').length;await click('[data-force-prompt]');assert.equal(calls.filter(c=>c.action==='switch').length,beforeForce,'force prompt must not write before confirmation');await click('#ag-dialog [data-cancel]');assert.equal(calls.filter(c=>c.forceClose===true).length,0);
 failSwitch='still-running';await click('[data-ag="switch"][data-id="a"]');await click('#ag-dialog [type="submit"]');await until(()=>evaluate('!!document.querySelector("[data-force-prompt]")'));await click('[data-force-prompt]');hold=null;await click('#ag-dialog [type="submit"]');await until(()=>!!hold);assert.equal(calls.at(-1).forceClose,true);win.webContents.send('state:changed',{scope:'antigravity',phase:'writing',message:'正在写入目标账号凭据'});await until(()=>evaluate('document.querySelector(".ag-flow")?.textContent.includes("正在写入目标账号凭据")'));hold();await until(()=>evaluate('document.querySelector(".ag-current h3").textContent==="日常工作"'));
 failSwitch='pending';failState=true;await click('[data-ag="switch"][data-id="b"]');await click('#ag-dialog [type="submit"]');await until(()=>evaluate('document.querySelectorAll(".ag-card").length===0'));assert.ok(await evaluate('document.querySelector(".ag-empty").textContent.includes("读取失败")'));await click('[data-ag="state"]');await until(()=>evaluate('!!document.querySelector("[data-ag=recover]")'));await click('[data-ag="recover"]');await click('#ag-dialog [type="submit"]');await until(()=>evaluate('!document.querySelector("[data-ag=recover]")'));
 await click('[data-page="accounts"]');data.accounts.forEach(a=>a.current=a.id==='b');data.current=data.accounts[1].email;await click('[data-page="antigravity"]');await until(()=>evaluate('document.querySelector(".ag-current").textContent.includes("研究")'));
 data.accounts.forEach(a=>a.current=a.id==='a');data.current=data.accounts[0].email;await evaluate('window.dispatchEvent(new Event("focus"))');await until(()=>evaluate('document.querySelector(".ag-current h3").textContent==="日常工作"'));
 await click('[data-ag="add"]');assert.ok(await evaluate('document.querySelector("#ag-dialog").textContent.includes("官方 Google 登录")'));await click('#ag-dialog [data-cancel]');await until(()=>evaluate('!document.querySelector("#ag-dialog")'));assert.equal(calls.filter(c=>c.action==='open').length,0);
 await evaluate('{const select=document.querySelector("#ag-runtime");select.value="test-wsl";select.dispatchEvent(new Event("change"))}');
 await until(()=>evaluate('document.querySelector(".ag-current h3")?.textContent==="WSL 工作"'));
 failOpen=true;await click('[data-ag="open"]');await until(()=>evaluate('!!document.querySelector("[data-force-prompt]")'));
 assert.ok(await evaluate('document.querySelector("#ag-dialog").textContent.includes("桌面进程仍在运行")'));
 assert.ok(await evaluate('!document.querySelector("#ag-dialog").textContent.includes("ANTIGRAVITY_STILL_RUNNING")'));
 await click('#ag-dialog [type="submit"]');await until(()=>calls.filter(c=>c.action==='open'&&c.runtime==='test-wsl').length===2);
 await until(()=>evaluate('!document.querySelector("#ag-dialog")&&!document.querySelector("[data-ag=open]").disabled'));
 await click('[data-ag="switch"][data-id="wsl-b"]');assert.ok(await evaluate('document.querySelector("#ag-dialog").textContent.includes("WSL · Ubuntu")'));
 hold=null;await click('#ag-dialog [type="submit"]');await until(()=>!!hold);assert.equal(calls.at(-1).runtime,'test-wsl');hold();
 await until(()=>evaluate('document.querySelector(".ag-current h3")?.textContent==="WSL 个人"'));
 wslData.pending=true;await click('[data-ag="state"]');await until(()=>evaluate('!!document.querySelector("[data-ag=recover]")'));
 await click('[data-ag="recover"]');await click('#ag-dialog [type="submit"]');await until(()=>evaluate('!document.querySelector("[data-ag=recover]")'));
 assert.ok(calls.some(call=>call.action==='restore'&&call.runtime==='test-wsl'));
 await evaluate('{const select=document.querySelector("#ag-runtime");select.value="windows";select.dispatchEvent(new Event("change"))}');
 await until(()=>evaluate('document.querySelector(".ag-current h3")?.textContent==="日常工作"'));
 await evaluate('{const input=document.querySelector("#ag-search");input.value="RESEARCH@";input.dispatchEvent(new Event("input"))}');assert.equal(await evaluate('document.querySelectorAll(".ag-card").length'),1);await evaluate('{const input=document.querySelector("#ag-search");input.value="";input.dispatchEvent(new Event("input"))}');
 data.accounts.forEach(a=>a.current=a.id==='b');data.current=data.accounts[1].email;data.accounts[1].name='研究项目';await click('[data-ag="state"]');await until(()=>evaluate('document.querySelector(".ag-current h3").textContent==="研究项目"'));await evaluate('document.querySelector("#toast").classList.remove("show")');
 fs.mkdirSync('output/antigravity',{recursive:true});
 win.setSize(1440,1000);win.showInactive();await sleep(250);fs.writeFileSync('output/antigravity/light.png',(await win.webContents.capturePage()).toPNG());
 win.setSize(1000,820);await evaluate('document.body.classList.add("dark")');await sleep(250);assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));fs.writeFileSync('output/antigravity/dark.png',(await win.webContents.capturePage()).toPNG());
 await click('[data-ag="remove"][data-id="b"]');await click('#ag-dialog [data-cancel]');assert.equal(calls.filter(c=>c.action==='remove').length,0);
 await click('[data-page="accounts"]');assert.ok(await evaluate('!document.querySelector(".ag-page")'));
 assert.equal(fs.existsSync(path.join(process.env.CODEX_HOME,'auth.json')),false);
 clearTimeout(timeout);console.log('ANTIGRAVITY PASS: real IPC/UI, Windows and WSL routing, recovery, confirmation, busy guard, progress, external login refresh, dark mode and narrow layout');app.exit(0);
})().catch(e=>{console.error(e);app.exit(1)});
