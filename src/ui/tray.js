'use strict';
const menu=window.trayMenu,$=s=>document.querySelector(s);
let data,request,busy=false;
function preferences(){
  document.body.classList.toggle('dark',localStorage.getItem('theme')==='dark');
  if(data)render(data);
}
function label(account){
  const name=account?.name||'未命名账号';
  return localStorage.getItem('privacy')==='1'&&name.includes('@')?'账号 '+(data.accounts.indexOf(account)+1):name;
}
function quota(account){
  return Number.isFinite(account.weekly)?Math.round(Math.min(100,Math.max(0,100-account.weekly)))+'%':'—';
}
function feedback(message=''){
  $('#feedback').textContent=message;$('#feedback').hidden=!message;
}
function home(){
  request=null;
  $('#commands').hidden=false;$('#secondary').hidden=true;
  feedback();$('[data-act=main]').focus();
}
function options(){
  const list=$('#options'),focus=document.activeElement?.dataset.id;
  list.replaceChildren();
  for(const a of data.accounts){
    const b=document.createElement('button'),copy=document.createElement('span');
    const name=document.createElement('strong'),detail=document.createElement('small');
    name.textContent=label(a);detail.textContent=window.planLabel(a.plan)+' · '+(a.active?'当前账号':a.reauth?'待授权':'周剩余 '+quota(a));
    copy.append(name,detail);b.append(copy,a.active?'✓':'›');b.disabled=!!a.active;
    b.dataset.id=a.id;b.dataset.act='choose';list.append(b);
    if(a.id===focus)b.focus();
  }
}
function render(view){
  data=view;
  const active=data.accounts.find(a=>a.active);
  $('#identity').textContent=active?label(active):'Codex Auth Manager';
  $('#detail').textContent=active?window.planLabel(active.plan)+' · 周剩余 '+quota(active):data.failed?'未能读取账号':data.loggedIn?'当前登录尚未保存':'未检测到登录';
  $('#widget-label').textContent=data.visible?'隐藏悬浮窗':'显示悬浮窗';
  $('#count').textContent=data.accounts.length+' 个  ›';
  $('[data-act=accounts]').disabled=!data.accounts.length;
  $('[data-act=launch]').disabled=!!data.failed;
  $('[data-act=launch]').setAttribute('aria-checked',String(!!data.launch));
  if(request?.action==='switch'&&!busy){
    const target=data.accounts.find(a=>a.id===request.id&&!a.active);
    if(!target){home();feedback('账号状态有变化，请重新选择。');return}
    $('h2').textContent='切换到「'+label(target)+'」';
  }
  if(!$('#secondary').hidden&&!request)options();
}
function confirmAction(action,id){
  request={action,id};
  $('#commands').hidden=true;$('#secondary').hidden=false;$('#options').hidden=true;$('#confirm').hidden=false;
  $('h2').textContent=action==='switch'?'切换到「'+label(data.accounts.find(a=>a.id===id))+'」':'重启 Codex App？';
  $('[data-act=accept]').textContent=action==='switch'?'确认切换':'确认重启';
  $('#confirm [data-act=back]').focus();
}
document.addEventListener('click',async event=>{
  const b=event.target.closest('button');
  if(!b||(busy&&b.dataset.act!=='dismiss'))return;
  const action=b.dataset.act;
  feedback();
  if(action==='back')return home();
  if(action==='accounts'){
    $('#commands').hidden=true;$('#secondary').hidden=false;$('#options').hidden=false;$('#confirm').hidden=true;
    options();$('#secondary button').focus();return;
  }
  if(action==='choose')return confirmAction('switch',b.dataset.id);
  if(action==='restart')return confirmAction('restart');
  if(action==='dismiss'){await menu.invoke('dismiss').catch(()=>{});return}
  busy=true;
  const job=action==='accept'?request:{action};
  if(action==='accept'){
    feedback('正在处理，请稍候…');
    $('#confirm').setAttribute('inert','');
  }
  try{await menu.invoke(job.action,job.id);feedback()}
  catch(error){feedback(error.message.replace(/^.*Error: /,''))}
  finally{busy=false;$('#confirm').removeAttribute('inert')}
});
document.addEventListener('keydown',event=>{
  document.body.classList.add('keyboard');
  if(event.key==='Escape'){
    if(!$('#secondary').hidden&&!busy)home();else $('[data-act=dismiss]').click();
    return;
  }
  if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
  const items=[...document.querySelectorAll('button:enabled')].filter(b=>b.offsetHeight);
  const index=items.indexOf(document.activeElement);
  event.preventDefault();
  items[event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowUp'?-1:1)+items.length)%items.length]?.focus();
});
preferences();
window.addEventListener('storage',preferences);
menu.onView(render);
document.addEventListener('pointermove',()=>document.body.classList.remove('keyboard'));
menu.onReset(()=>{
  document.body.classList.remove('keyboard');
  render({accounts:[],visible:false,failed:true});
  $('#detail').textContent='读取本机账号…';
  home();
});
