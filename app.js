import { icon, coins, escape as esc, countdown, money } from './icons.js';
import { header, nav, playPage, listPage, listItems, bonusPage, soundIcon, rollControls, questLine, reveal, demoResult } from './pages.js';
import { connect, commit, refresh, pendingPrize, seenPrize, memoryOnly, subscribe, prefs, update, switchPlayer } from './local.js';
import { sheetContent, proceeds, examples, themes } from './sheets.js';
import { setupTelegram, backButton, haptic, fullscreen } from './telegram.js';
import { createWheel } from './wheel.js';
import { createSound } from './sound.js';
import { playRoll } from './motion.js';
import { PRIZES } from './engine.js';

const $ = (selector,root=document)=>root.querySelector(selector);
const app=$('#app'), main=$('#content'), hud=$('#hud'), navbar=$('#nav'), sheet=$('#sheet');
const sound=createSound();
sound.setEnabled(prefs.sound);
const tick=event=>sound.play(event);
const emptyFilter=()=>({query:'',sort:'new',trait:'',original:false,length:0,minimum:0,maximum:0,tab:0,limit:40});
let filters={market:emptyFilter(),names:emptyFilter()};
let view,page='roll',wheel=null,selection=null,modals=[],noticeTimer,autoTimer;
let writing=false,autoLeft=0,controller=null,needsRefresh=false;
let demoIndex=-1;
const current=()=>modals.at(-1);
const busy=()=>writing||!!controller;
const coinTotal=items=>items.reduce((sum,i)=>sum+i.price,0);
const match=(i,r)=>i.name===r.name && i.edition===Number(r.edition);
const findItem=r=>{
  const found=[...view.owned,...view.market,...view.last,...view.history].find(i=>match(i,r));
  if(!found)throw Error('Карточка устарела. Обнови список.');
  return found;
};
function toast(text,warning=false) {
  const el=$('#notice');
  el.textContent=text;
  el.className=warning?'visible warn':'visible';
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>el.className='',warning?3200:1850);
}
function report(err) {
  const message=err?.message || 'Не удалось выполнить действие';
  stopAuto();
  tick('error');
  if(err?.stale){
    selection=null;
    needsRefresh=false;
    closeSheet();
    if(busy())needsRefresh=true;
    else syncView();
  }
  if (sheet.open) {
    const inline=$('.inline-error',sheet);
    if(inline) { inline.textContent=message; inline.scrollIntoView({block:'nearest'}); return; }
  }
  toast(message,true);
}
function applyPrefs() {
  const t=themes.find(t=>t.id===prefs.theme);
  document.body.dataset.theme=t && (!t.special || view.wheel.tickets) ? t.id : 'ocean';
  for(const key of ['typeface','trail','dial'])document.body.dataset[key]=prefs[key];
  document.body.classList.toggle('reduced',prefs.reduced);
  sound.setEnabled(prefs.sound);
}
function drawHud() {
  hud.innerHTML=header(view);
  navbar.innerHTML=nav(page,view);
  backButton(sheet.open || page!=='roll' || demoIndex>=0);
}
function render(keepScroll=false) {
  const scroll=keepScroll?$('.scroll-box')?.scrollTop||0:0;
  applyPrefs();
  drawHud();
  wheel?.destroy();
  wheel=null;
  app.dataset.pageId=page;
  if(page==='roll'){
    main.innerHTML=playPage(view,autoLeft);
    if(demoIndex>=0)showDemo();
  }
  else if(page==='bonus'){
    main.innerHTML=bonusPage(view);
    wheel=createWheel($('#wheel-host'),PRIZES,{tick,index:view.wheel.lastPrize?.index});
  } else {
    main.innerHTML=listPage(view,page==='market',filters[page],selection);
    if(selection) renderMulti();
  }
  if(scroll && $('.scroll-box')) $('.scroll-box').scrollTop=scroll;
}
function renderItems() {
  $('#items').innerHTML=listItems(view,page==='market',filters[page],selection);
  if(selection)renderMulti();
}
function renderMulti() {
  const amount=coinTotal(view.owned.filter(i=>selection.has(i.name)));
  $('.multi-footer').innerHTML=`<button class="secondary wide" ${selection.size?'':'disabled'} data-action="bulk-sale">Сдать игре (${selection.size}) ${coins(amount)}</button>`;
}
function go(next,reset=false) {
  if(busy()) return;
  stopAuto();
  closeSheet();
  demoIndex=-1;
  page=next;
  selection=null;
  if(reset && filters[page])filters[page]=emptyFilter();
  view=refresh();
  render();
}
function openSheet(key,data={},push=true) {
  if(push)modals.push({key,data});
  const [title,content]=sheetContent(key,data,view,filters[page]);
  const oldScroll=push?0:$('.sheet-body',sheet)?.scrollTop||0;
  sheet.innerHTML=`<div class="sheet-heading">${modals.length>1?`<button data-action="back" aria-label="Назад">${icon('left')}</button>`:''}
    <h2 id="sheet-title">${esc(title)}</h2><button class="close-x" data-action="close" aria-label="Закрыть">${icon('close',22)}</button></div>
    <div class="sheet-body">${content}<p role="alert" class="inline-error"></p></div>`;
  if(!sheet.open)sheet.showModal();
  $('.sheet-body',sheet).scrollTop=oldScroll;
  backButton(true);
}
function redrawSheet() {
  if(current())openSheet(current().key,current().data,false);
}
function closeSheet() {
  if(!sheet.open)return;
  sheet.close();
  sheet.innerHTML='';
  modals=[];
  backButton(page!=='roll'||demoIndex>=0);
  if(needsRefresh && !busy())syncView();
}
function back() {
  if(busy()){ stopAuto(); return; }
  if(sheet.open) {
    if(modals.length<=1)return closeSheet();
    modals.pop();
    redrawSheet();
  } else if(page!=='roll'||demoIndex>=0)go('roll');
}
function inputPrice(target='#price') {
  const raw=$(target).value.trim().replace(',','.');
  if(!/^\d{1,8}(\.\d{0,2})?$/.test(raw))return 0;
  const price=Math.round(Number(raw)*100);
  return price>=1&&price<=1e9?price:0;
}
function syncView() {
  if(busy()||sheet.open) {needsRefresh=true;return;}
  needsRefresh=false;
  selection=null;
  view=refresh();
  render(true);
}
async function mutate(action,message,event='tap',{stay=false}={}) {
  if(busy())return;
  writing=true;
  try {
    const answer=await commit(action);
    view=answer.view;
    if(!stay)closeSheet();
    if(action.type==='sell') selection=null;
    render(true);
    if(stay){
      for (const {data} of modals) if(data.item)data.item=findItem(data.item);
      redrawSheet();
    }
    if(message)toast(message);
    tick(event);
    return answer.result;
  } finally { writing=false; }
}
function stopAuto() {
  if(!autoLeft)return;
  autoLeft=0;
  clearTimeout(autoTimer);
  const bar=$('.play-controls');
  if(bar)bar.innerHTML=rollControls(view,0,busy());
}
function lockUi(enabled) {
  hud.inert=enabled;
  navbar.inert=enabled;
  for(const node of main.querySelectorAll('.mission,.top-tools,.daily,.quest,.page-top'))node.inert=enabled;
}
function hide() {
  stopAuto();
  controller?.abort();
}
function showDemo(){
  const stage=$('#stage');
  stage.dataset.state='sample';
  stage.innerHTML=demoResult(examples[demoIndex],demoIndex);
  $('.play-controls').innerHTML=`
    <button class="control" data-action="examples" aria-label="Все примеры">${icon('cards',22)}</button>
    <button class="roll-main primary" data-action="sample" data-variant="${(demoIndex+1)%examples.length}">Следующий ${icon('right',19)}</button>
    <button class="control" data-action="home" aria-label="Вернуться в игру">${icon('close',22)}</button>`;
  backButton(true);
}
function finishReveal(stage,origin){
  if(!origin || !origin.width || !origin.height)return;
  const plate=$('.name-focus',stage);
  if(!plate)return;
  const end=plate.getBoundingClientRect();
  if(!end.width || !end.height)return;
  const dy=origin.top-end.top+(origin.height-end.height)/2;
  plate.style.setProperty('--offset',`${dy}px`);
  plate.style.setProperty('--zoom',String(Math.max(.68,Math.min(1.14,origin.width/end.width))));
  plate.parentElement.classList.add('arrived');
}
function announcePrize(result) {
  openSheet('prize',result);
  seenPrize().catch(report);
}
async function spinWheel() {
  if(busy() || !wheel || !view.wheel.ready)return;
  controller=new AbortController();
  const {signal}=controller;
  lockUi(true);
  const button=$('[data-action="wheel"]');
  button.disabled=true;
  button.textContent='Крутим…';
  let result;
  try {
    ({view,result}=await commit({type:'wheel'}));
    tick('wheel');
    await wheel.spin(result.index,{reduced:prefs.reduced,fast:prefs.fast,signal});
  } catch(e) { if(!signal.aborted)report(e); }
  finally {
    controller=null; lockUi(false);
    view=refresh(); render();
    if(result){
      if(!signal.aborted){tick('reward');if(prefs.haptic)haptic();}
      announcePrize(result);
    }
  }
}
async function spin(sample=-1) {
  if(busy())return;
  const demo=sample>=0;
  const count=prefs.count;
  if(!demo){
    if(view.owned.length+count>view.capacity){stopAuto();go('names',true);toast('Освободи места или увеличь коллекцию');return;}
    if(view.coins<count*100 && !(count===1&&view.freeAt<=Date.now())){stopAuto();return openSheet('balance');}
  }
  closeSheet();
  if(demo && page!=='roll')go('roll');
  demoIndex=-1;
  $('#notice').className='';
  const stage=$('#stage');
  controller=new AbortController();
  const {signal}=controller;
  lockUi(true);
  stage.replaceChildren();
  stage.dataset.state='rolling';
  $('.play-controls').innerHTML=rollControls(view,autoLeft,true);
  let items=[],sold=0;
  try {
    if(demo){
      items=[examples[sample]];
      $('.top-tools').insertAdjacentHTML('beforeend','<small class="example-label">Пример</small>');
    }else{
      const answer=await commit({type:'roll',count,autoSell:prefs.autoSell});
      view=answer.view;
      items=answer.result.items;
      sold=answer.result.sold;
      hud.innerHTML=header(view);
    }
    tick('start');
    if(!signal.aborted)await playRoll(stage,items,{variant:demo?sample:undefined,fast:!demo&&prefs.fast,reduced:prefs.reduced,signal,tick});
    if(!signal.aborted){
      if(prefs.haptic)haptic();
      if(items.some(i=>i.name.length<=4))tick('rare');
      $('#status').textContent=items.map(i=>'@'+i.name).join(', ');
    }
  } catch(e) { if(!signal.aborted)report(e); }
  finally {
    controller=null;lockUi(false);
    if(autoLeft>0)autoLeft--;
    if(needsRefresh){view=refresh();needsRefresh=false;}
    const rare=items.some(i=>i.name.length<=5||i.traits.length);
    if(rare || view.owned.length+count>view.capacity || view.coins<count*100 || document.hidden)autoLeft=0;
    const origin=!signal.aborted&&!prefs.reduced&&items.length===1
      ?$('.ug-roll-plate',stage)?.getBoundingClientRect():null;
    drawHud();
    $('.example-label')?.remove();
    stage.dataset.state=view.last.length?'result':'idle';
    stage.innerHTML=reveal(view);
    $('.play-controls').innerHTML=rollControls(view,autoLeft);
    $('.mission').outerHTML=questLine(view);
    if(demo&&!signal.aborted){demoIndex=sample;showDemo();}
    else if(autoLeft) autoTimer=setTimeout(()=>spin().catch(report),prefs.fast?520:1100);
    finishReveal(stage,origin);
    if(sold) toast(`Автопродажа · +${money(sold)}`);
  }
}
async function handleClick(button) {
  const d=button.dataset;
  const a=d.action;
  if(a==='stop'){stopAuto();return;}
  if(busy())return;
  if (autoLeft)stopAuto();
  if(d.page){tick('tap');go(d.page);return;}
  if(!a)return;
  const data=current()?.data||{};
  const i=data.item;
  const f=filters[page];
  if(['close','auto','mode','profile','odds','balance','luck','filters','detail','lot','sell','settings','themes','rules'].includes(a))tick('tap');
  switch(a) {
    case 'roll':return spin();
    case 'mode':case 'auto':case 'profile':case 'odds':case 'balance':case 'luck':case 'rules':
    case 'themes':case 'settings':case 'market-help':case 'wheel-info':case 'examples':return openSheet(a);
    case 'back':return back();
    case 'close':return closeSheet();
    case 'home':return go('roll');
    case 'storage':case 'sell-start':go('names',true);if(a==='sell-start')toast('Выбери ник → Продать → На рынок');return;
    case 'quests':go('bonus');$('#tasks')?.scrollIntoView({block:'start'});return;
    case 'sound': update({sound:!prefs.sound});applyPrefs();button.outerHTML=soundIcon();tick('tap');return;
    case 'count':update({count:Number(d.count)});closeSheet();render();return;
    case 'start-auto':autoLeft=Number(d.count);return spin();
    case 'toggle':
      if(d.key==='privacy')return mutate({type:'privacy',hidden:!view.hidden},'','tap',{stay:true});
      update({[d.key]:!prefs[d.key]});applyPrefs();redrawSheet();render(true);tick('tap');return;
    case 'no-hints':update({hints:false});button.remove();return;
    case 'theme':update({theme:d.theme});render(true);redrawSheet();return;
    case 'style':update({[d.key]:d.value});applyPrefs();redrawSheet();tick('tap');return;
    case 'fullscreen':fullscreen();return;
    case 'sample':return spin(Number(d.variant));
    case 'switch':switchPlayer();filters={market:emptyFilter(),names:emptyFilter()};go('roll');toast(`Игрок: ${view.label}`);return;
    case 'tab':selection=null;f.tab=Number(d.index);f.limit=40;render();return;
    case 'more':f.limit+=40;renderItems();return;
    case 'filters':return openSheet('filters',{market:page==='market',items:page==='market'?view.market:[...view.history,...view.owned]});
    case 'clear-filters':closeSheet();filters[page]=emptyFilter();render();return;
    case 'apply-filters': {
      const minimum=data.market?inputPrice('#f-min'):0,maximum=data.market?inputPrice('#f-max'):0;
      if(data.market && ((!minimum && $('#f-min').value.trim()) || (!maximum && $('#f-max').value.trim())))
        throw Error('Укажи цену от 0,01 до 10 000 000 или оставь поле пустым.');
      if(maximum&&minimum>maximum)throw Error('Минимальная цена выше максимальной.');
      Object.assign(f,{minimum,maximum,length:Number($('#f-length').value),sort:$('#f-sort').value,trait:$('#f-trait').value,original:$('#f-original').checked,limit:40});
      closeSheet();render();return;
    }
    case 'detail':case 'sell':case 'lot':return openSheet(a,{item:findItem(d)});
    case 'favorite':return mutate({type:'favorite',name:d.name,edition:Number(d.edition)},'','tap',{stay:true});
    case 'equip':return mutate({type:'equip',name:d.name,edition:Number(d.edition)},findItem(d).equipped?'Ник снят со слота':'Ник в слоте удачи','equip');
    case 'best':return mutate({type:'best'},'Выбраны лучшие ники','equip',{stay:true});
    case 'upgrade':return openSheet('upgrade',{upgrade:view.upgrades.find(u=>String(u.id)===d.id)});
    case 'confirm-upgrade':return mutate({type:'upgrade',id:data.upgrade.id},'Улучшение куплено','equip');
    case 'select':selection=selection?null:new Set();f.tab=0;render(true);return;
    case 'select-item': {
      const item=findItem(d);
      if(!item.mine||item.listed||item.equipped||item.favorite||item.name.length<=5) return toast('Защищённый ник можно продать только отдельно');
      if(selection.has(d.name))selection.delete(d.name);else selection.add(d.name);
      renderItems();return;
    }
    case 'bulk-sale':return openSheet('cashout',{items:view.owned.filter(item=>selection.has(item.name))});
    case 'cashout':return openSheet('cashout',{items:[i]});
    case 'confirm-sale':return mutate({type:'sell',items:data.items.map(({name,edition})=>({name,edition})),confirmOriginal:true},'Монеты зачислены','coin');
    case 'sell-form':case 'buy':return openSheet(a,{item:i});
    case 'post-lot': {
      const ask=inputPrice();
      if(!ask)throw Error('Укажи цену от 0,01 до 10 000 000 монет.');
      return mutate({type:'list',name:i.name,edition:i.edition,ask},'Ник выставлен на рынок','equip');
    }
    case 'cancel-lot':return mutate({type:'cancel',listingId:i.listingId},'Лот снят');
    case 'confirm-buy':return mutate({type:'buy',listingId:i.listingId,ask:i.ask},'Ник в коллекции','coin');
    case 'wheel':return spinWheel();
    case 'last-prize':return openSheet('prize',view.wheel.lastPrize);
    case 'claim':return mutate({type:'claim',id:view.quests.find(q=>String(q.id)===d.id).id},'Награда получена','reward');
  }
}
document.addEventListener('pointerdown',()=>sound.unlock(),{passive:true});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!sheet.open)back();
  if(e.key==='Enter'||e.key===' ')sound.unlock();
});
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(button&&!button.disabled)handleClick(button).catch(report);
  if(e.target===sheet) {
    const r=sheet.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeSheet();
  }
});
document.addEventListener('input',e=>{
  if(e.target.id==='price')$('.proceeds').innerHTML=inputPrice()?proceeds(inputPrice()):'Укажи сумму в монетах';
  if(e.target.id==='search'){filters[page].query=e.target.value;filters[page].limit=40;renderItems();}
});
sheet.addEventListener('cancel',e=>{e.preventDefault();back();});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)hide();
  else if(view)syncView();
});
async function start() {
  view=await connect();
  render();
  subscribe(syncView);
  setupTelegram(back,hide);
  if(pendingPrize()) announcePrize(pendingPrize());
  if(memoryOnly())toast('Хранилище недоступно. Прогресс до закрытия страницы.',true);
  let day=Math.floor(Date.now()/86400000);
  setInterval(()=>{
    if(document.hidden||busy())return;
    const now=Date.now();
    const nextDay=Math.floor(now/86400000);
    for (const clock of document.querySelectorAll('[data-until]')) {
      const ms=Number(clock.dataset.until)-now;
      clock.textContent=ms>0?countdown(ms):'Доступно';
    }
    if(nextDay!==day || (view.wheel.boostUntil>0 && view.wheel.boostUntil<=now && view.wheel.boostUntil>now-1200) ||
      (view.coins<100 && view.freeAt<=now && view.freeAt>now-1200)) { day=nextDay;syncView(); }
  },1000);
}
start().catch(e=>{
  main.innerHTML=`<section class="empty"><h2>Не удалось открыть игру</h2><p>${esc(e.message)}</p><button class="primary">Повторить</button></section>`;
  $('button',main).onclick=()=>location.reload();
});
