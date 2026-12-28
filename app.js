import { icon, coins, escape as esc, countdown, money } from './icons.js';
import { header, nav, playPage, bonusPage, soundIcon, rollControls, questLine, reveal, demoResult, dustButton } from './pages.js';
import { listPage, listItems, visibleItems, bulkEligible, ordinary, multiFooter, pagination } from './inventory.js';
import { PAGE_SIZE, filtered, query } from './catalog.js';
import { treePage } from './tree-ui.js';
import { wordLookup } from './journal-ui.js';
import { connect, commit, refresh, pendingPrize, seenPrize, memoryOnly, storageWarning, subscribe, prefs, update, switchPlayer, sync, gameNow, loadCatalog, markNewsRead } from './local.js';
import { sheetContent, proceeds, examples, themes, wheelPrizes } from './sheets.js';
import { setupTelegram, backButton, haptic, fullscreen } from './telegram.js';
import { createWheel } from './wheel.js';
import { createSound } from './sound.js';
import { playRoll } from './motion.js';

const $ = (selector,root=document)=>root.querySelector(selector);
const app=$('#app'), main=$('#content'), hud=$('#hud'), navbar=$('#nav'), sheet=$('#sheet');
const sound=createSound();
sound.setEnabled(prefs.sound);
const tick=event=>sound.play(event);
const emptyFilter=()=>({query:'',sort:'new',trait:'',original:false,length:0,minimum:0,maximum:0,tab:0,limit:PAGE_SIZE,offset:0});
let filters={market:emptyFilter(),names:emptyFilter()};
let view,page='roll',wheel=null,selection=null,modals=[],noticeTimer,autoTimer;
let writing=false,autoLeft=0,controller=null,needsRefresh=false;
let demoIndex=-1;
let treeNode=null, fetching=false, syncAgain=false, connecting=false;
let catalog=null, catalogTimer, catalogGeneration=0, sessionGeneration=0, retryingMarket=false;
const current=()=>modals.at(-1);
const liveSheet=()=>['rankings','trades'].includes(current()?.key);
const newDay=()=>view.orders.day!==Math.floor(gameNow()/86400000);
const expiredOrders=()=>current()?.key==='orders' && newDay();
const busy=()=>writing||!!controller||connecting;
const deferSync=()=>busy()||(sheet.open&&!expiredOrders()&&!liveSheet());
const match=(i,r)=>i.name===r.name && i.edition===Number(r.edition);
const findItem=r=>{
  const found=[...(catalog?.items||[]),...view.owned,...view.market,...view.last,...view.history].find(i=>match(i,r));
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
  if(err?.reconnect && view?.online) {
    needsRefresh=false;
    closeSheet();
    openSheet('connection',{message});
    return;
  }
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
  resetCatalog();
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
    wheel=createWheel($('#wheel-host'),wheelPrizes(view),{tick,index:view.wheel.lastPrize?.index});
  } else if(page==='tree') {
    main.innerHTML=treePage(view,treeNode);
  } else {
    main.innerHTML=listPage(view,page==='market',filters[page],selection);
    requestCatalog(0,scroll);
  }
  if(scroll && $('.scroll-box')) $('.scroll-box').scrollTop=scroll;
}
function resetCatalog() {
  clearTimeout(catalogTimer);
  catalogGeneration++;
  catalog=null;
}
// Любой ответ с профилем может включать изменения чужих лотов.
// Нельзя использовать смещение старого списка после смены его состава.
function applyView(next) {
  const reset=next.online && filters.market.offset>0 && view?.marketRevision!==next.marketRevision;
  if(reset){
    filters.market.offset=0;
    if(page==='market')toast('Лоты изменились. Показана первая страница.');
  }
  view=next;
  return reset && page==='market';
}
function requestCatalog(delay=0,scroll=0,force=false) {
  const market=page==='market';
  const f=filters[page];
  if(!view.online||!f||(!market && f.tab!==1))return;
  const source=market?'market':'history';
  const total=market?view.marketTotal:view.rolls;
  if(!(total>view[source].length)){
    if(market)retryingMarket=false;
    return;
  }
  const list=$('#items'),controls=$('.catalog-pages');
  const generation=catalogGeneration;
  const show=data=>{
    if(market)retryingMarket=false;
    catalog=data;
    f.offset=data.offset;
    list.innerHTML=listItems(view,market,f,null,data);
    list.removeAttribute('aria-busy');
    list.scrollTop=scroll;
    controls.innerHTML=pagination(data);
  };
  if(!force && !f.offset && !filtered(f) && !query(f) && f.sort==='new' && !(market && f.tab)){
    show({source,items:view[source],total,offset:0,marketRevision:view.marketRevision});
    return;
  }
  list.setAttribute('aria-busy','true');
  list.replaceChildren();
  controls.textContent='Загружаем ники…';
  const {limit,...params}=f;
  const expectedMarket=view.marketRevision;
  catalogTimer=setTimeout(async()=>{
    try {
      const data=await loadCatalog({...params,source},view.revision);
      if(generation!==catalogGeneration || !list.isConnected)return;
      // Замена одного лота другим меняет границы страниц даже при том же количестве.
      if(market && data.marketRevision!==expectedMarket){
        f.offset=0;
        list.removeAttribute('aria-busy');
        controls.innerHTML='<button data-action="catalog-retry">Обновить список</button>';
        // Не создаём бесконечную цепочку запросов при частых сделках.
        if(retryingMarket)return toast('Лоты снова изменились. Обнови список.');
        retryingMarket=true;
        toast('Лоты изменились. Обновляем первую страницу.');
        return syncView();
      }
      show(data);
    }catch(error){
      if(generation!==catalogGeneration || !list.isConnected)return;
      list.removeAttribute('aria-busy');
      controls.innerHTML='<button data-action="catalog-retry">Обновить список</button>';
      report(error);
    }
  },delay);
}
function renderItems(keep=false) {
  resetCatalog();
  const list=$('#items');
  const scroll=keep?list.scrollTop:0;
  list.innerHTML=listItems(view,page==='market',filters[page],selection);
  list.scrollTop=scroll;
  requestCatalog(250,scroll);
  if(selection)renderMulti();
}
function renderMulti() {
  // Не заменяем список: браузер сохраняет якорь прокрутки, фокус и жест касания.
  for(const row of main.querySelectorAll('#items [data-action="select-item"]:not(:disabled)')){
    const active=selection.has(row.dataset.name);
    if(row.getAttribute('aria-pressed')===String(active))continue;
    row.setAttribute('aria-pressed',String(active));
    row.classList.toggle('selected',active);
    $('.square',row).innerHTML=active?icon('check',16):'';
  }
  $('.multi-footer').innerHTML=multiFooter(view,filters.names,selection);
}
function selectMatching(predicate) {
  const matches=visibleItems(view,false,filters.names).filter(predicate);
  selection=new Set(matches.map(item=>item.name));
  renderMulti();
}
function offerSale(list,replace=false) {
  const items=list.filter(bulkEligible);
  if(!items.length)return toast('Нет доступных ников. Проверь фильтры, избранное и слоты.');
  const data={items,bulk:true,skipped:list.length-items.length,common:items.filter(ordinary).length};
  if(replace)modals.pop();
  openSheet('cashout',data);
}
function go(next,reset=false) {
  if(busy()) return;
  stopAuto();
  closeSheet();
  demoIndex=-1;
  page=next;
  retryingMarket=false;
  selection=null;
  if(reset && filters[page])filters[page]=emptyFilter();
  applyView(refresh());
  render();
  if(view.online && next==='market')syncView();
}
function openSheet(key,data={},push=true,scroll=0) {
  if(push){
    if(current())current().scroll=$('.sheet-body',sheet)?.scrollTop||0;
    modals.push({key,data});
  }
  const [title,content]=sheetContent(key,data,view,filters[page]);
  sheet.innerHTML=`<div class="sheet-heading">${modals.length>1?`<button data-action="back" aria-label="Назад">${icon('left')}</button>`:''}
    <h2 id="sheet-title">${esc(title)}</h2><button class="close-x" data-action="close" aria-label="Закрыть">${icon('close',22)}</button></div>
    <div class="sheet-body">${content}<p role="alert" class="inline-error"></p></div>`;
  if(!sheet.open)sheet.showModal();
  $('.sheet-body',sheet).scrollTop=scroll;
  backButton(true);
}
function redrawSheet(scroll=$('.sheet-body',sheet)?.scrollTop||0) {
  if(current())openSheet(current().key,current().data,false,scroll);
}
function searchWord(value) {
  current().data.word=value;
  $('.jr-result',sheet).innerHTML=wordLookup(view,value);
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
    redrawSheet(current().scroll||0);
  } else if(page!=='roll'||demoIndex>=0)go('roll');
}
function inputPrice(target='#price') {
  const raw=$(target).value.trim().replace(',','.');
  if(!/^\d{1,8}(\.\d{0,2})?$/.test(raw))return 0;
  const price=Math.round(Number(raw)*100);
  return price>=1&&price<=1e9?price:0;
}
async function syncView() {
  if(!view)return;
  // Смена суток или возврат в игру могут произойти, пока ответ ещё в пути.
  if(fetching){syncAgain=true;return;}
  if(deferSync()){needsRefresh=true;return;}
  needsRefresh=false;
  const previous=view, generation=sessionGeneration, target=current();
  fetching=true;
  try {
    const latest=previous.online?await sync():refresh();
    if(generation!==sessionGeneration||!view||previous.online!==view.online)return;
    if(deferSync()){needsRefresh=true;return;}
    if(liveSheet() && target!==current()){syncAgain=true;return;}
    if(previous.online&&latest.revision<view.revision)return;
    const orders=expiredOrders()?current().data:null;
    if(selection){
      const available=new Map(latest.owned.filter(bulkEligible).map(i=>[i.name,i.edition]));
      selection=new Set(view.owned.filter(i=>selection.has(i.name)&&available.get(i.name)===i.edition).map(i=>i.name));
    }
    const changedMarket=applyView(latest);
    const search=document.activeElement?.id==='search'?$('#search'):null;
    const cursor=search?.selectionStart;
    render(!changedMarket);
    if(liveSheet()){
      current().data.loading=false;
      redrawSheet();
    }
    if(orders){
      // Подтверждение вчерашнего заказа и подложенные карточки уже устарели.
      modals=[];
      openSheet('orders',{scope:orders.scope,updated:true});
    }
    if(search && $('#search')){
      $('#search').focus({preventScroll:true});
      $('#search').setSelectionRange(cursor,cursor);
    }
  }catch(e){
    if(generation!==sessionGeneration||!view||busy()||target!==current())return;
    if(liveSheet() && current().data.loading){
      current().data.loading=false;
      redrawSheet();
    }
    report(e);
  }
  finally{
    if(generation===sessionGeneration){
      fetching=false;
      if(syncAgain){syncAgain=false;syncView();}
    }
  }
}
async function mutate(action,message,event='tap',{stay=false}={}) {
  if(busy())return;
  writing=true;
  document.body.classList.toggle('sending',!!view.online);
  try {
    const answer=await commit(action,view.revision);
    const changedMarket=applyView(answer.view);
    if(!stay)closeSheet();
    if(action.type==='sell')selection=null;
    if(action.type==='order'&&selection){
      selection.delete(action.name);
      if(!selection.size)selection=null;
    }
    render(!changedMarket);
    if(stay){
      for (const {data} of modals) if(data.item)data.item=findItem(data.item);
      redrawSheet();
    }
    if(message)toast(message);
    tick(event);
    return answer.result;
  } finally {
    document.body.classList.remove('sending');
    writing=false;
    if(needsRefresh&&!sheet.open)syncView();
  }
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
    const answer=await commit({type:'wheel'},view.revision);
    applyView(answer.view);
    result=answer.result;
    tick('wheel');
    await wheel.spin(result.index,{reduced:prefs.reduced,fast:prefs.fast,signal});
  } catch(e) { if(!signal.aborted)report(e); }
  finally {
    controller=null; lockUi(false);
    applyView(refresh()); render();
    if(result){
      if(!signal.aborted){tick('reward');if(prefs.haptic)haptic();}
      announcePrize(result);
    }
    if(needsRefresh&&!sheet.open)syncView();
  }
}
async function spin(sample=-1) {
  if(busy())return;
  const demo=sample>=0;
  const count=prefs.count;
  const dustBefore=view.tree.dust;
  if(!demo){
    if(view.owned.length+count>view.capacity){stopAuto();return openSheet('space');}
    if(view.coins<count*100 && !(count===1&&view.freeAt<=gameNow())){stopAuto();return openSheet('balance');}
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
      const answer=await commit({type:'roll',count,autoSell:prefs.autoSell},view.revision);
      applyView(answer.view);
      items=answer.result.items;
      sold=answer.result.sold;
      hud.innerHTML=header(view);
    }
    tick('start');
    if(!signal.aborted)await playRoll(stage,items,{variant:demo?sample:undefined,fast:!demo&&prefs.fast,reduced:prefs.reduced,signal,tick});
    if(!signal.aborted){
      if(prefs.haptic)haptic();
      if(items.some(i=>i.name.length<=4||i.word))tick('rare');
      $('#status').textContent=items.map(i=>'@'+i.name).join(', ');
    }
  } catch(e) { if(!signal.aborted)report(e); }
  finally {
    controller=null;lockUi(false);
    if(autoLeft>0)autoLeft--;
    if(needsRefresh&&!view.online){view=refresh();needsRefresh=false;}
    const rare=items.some(i=>i.name.length<=5||i.traits.length);
    if(rare || view.owned.length+count>view.capacity || view.coins<count*100 || document.hidden)autoLeft=0;
    const origin=!signal.aborted&&!prefs.reduced&&items.length===1
      ?$('.ug-roll-plate',stage)?.getBoundingClientRect():null;
    drawHud();
    $('.example-label')?.remove();
    $('.dust-quick').outerHTML=dustButton(view);
    if(!demo && view.tree.dust>dustBefore && !signal.aborted && !prefs.reduced){
      const dust=$('.dust-quick');
      dust.dataset.gained='+'+(view.tree.dust-dustBefore);
      dust.classList.add('earned');
    }
    stage.dataset.state=view.last.length?'result':'idle';
    stage.innerHTML=reveal(view);
    $('.play-controls').innerHTML=rollControls(view,autoLeft);
    $('.mission').outerHTML=questLine(view);
    if(demo&&!signal.aborted){demoIndex=sample;showDemo();}
    else if(autoLeft) autoTimer=setTimeout(()=>spin().catch(report),prefs.fast?520:1100);
    finishReveal(stage,origin);
    if(sold) toast(`Автопродажа · +${money(sold)}`);
    if(needsRefresh&&!sheet.open)syncView();
  }
}
async function handleClick(button) {
  const d=button.dataset;
  const a=d.action;
  if(a==='stop'){stopAuto();return;}
  if(busy())return;
  if(a==='play-offline')return enter(true);
  if(a==='play-online')return enter(false);
  if(!view)return;
  if (autoLeft)stopAuto();
  if(d.page){tick('tap');go(d.page);return;}
  if(!a)return;
  const data=current()?.data||{};
  const i=data.item;
  const f=filters[page];
  const scope=data.scope ?? (data.bulk?data.items:current()?.key==='sell'?[i]:undefined);
  if(['orders','order-choose','order-review','confirm-order'].includes(a)&&newDay()){
    if(current()?.key!=='orders')openSheet('orders',{scope});
    return syncView();
  }
  if(['close','auto','mode','profile','odds','balance','luck','filters','detail','lot','sell','settings','themes','rules'].includes(a))tick('tap');
  switch(a) {
    case 'roll':return spin();
    case 'mode':case 'auto':case 'profile':case 'odds':case 'balance':case 'luck':case 'rules':
    case 'themes':case 'settings':case 'market-help':case 'wheel-info':case 'examples':
    case 'journal':case 'tree-info':case 'world':return openSheet(a);
    case 'open-album':return openSheet('journal',{tab:'album',word:d.name||''});
    case 'album-topic':return openSheet('album-topic',{category:d.topic});
    case 'word-lookup':
      $('#word-search',sheet).value=d.name;
      searchWord(d.name);
      return;
    case 'news':
      openSheet('news');
      markNewsRead();
      $('.avatar',hud)?.removeAttribute('aria-description');
      return;
    case 'orders':return openSheet('orders',{scope});
    case 'free-mode':update({count:1});go('roll');return;
    case 'rankings':case 'trades':
      openSheet(a,{loading:!!view.online});
      if(view.online)return syncView();
      return;
    case 'rank-tab':case 'journal-tab':
      data.tab=d.tab;redrawSheet(0);return;
    case 'badge':case 'badges':{
      const badge=a==='badge'?view.journal.badges.find(b=>b.id===d.id):null;
      const result=await mutate(a==='badge'?{type:a,id:d.id}:{type:a},'','reward',{stay:true});
      if(result){
        const status=$('.jr-reward',sheet);
        if(!status)return toast(`Награды · +${money(result.reward)} мон.`);
        status.textContent=`${badge?`«${badge.title}». `:''}Получено: +${money(result.reward)} мон.`;
        status.scrollIntoView({block:'nearest'});
      }
      return;
    }
    case 'order-choose':return openSheet('orders',{id:d.id,day:view.orders.day,scope});
    case 'order-review':return openSheet('orders',{id:d.id,item:findItem(d),day:view.orders.day,scope});
    case 'confirm-order': {
      const result=await mutate({type:'order',id:data.id,day:data.day,name:i.name,edition:i.edition,confirmOriginal:true},'','coin');
      if(result)toast(`Заказ выполнен · +${money(result.sold)}`);
      return;
    }
    case 'tree-open':if(d.id)treeNode=d.id;return go('tree');
    case 'tree-node':treeNode=d.id;render(true);tick('tap');return;
    case 'skill':{
      const node=view.tree.nodes.find(n=>n.id===d.id);
      if(!node||node.locked||node.level===node.max)return;
      treeNode=d.id;
      await mutate({type:'skill',id:d.id,level:node.level,stage:view.tree.stage},'','equip');
      if(prefs.haptic)haptic();
      if(view.tree.ready)toast('Дерево заполнено. Нажми на звезду в центре!');
      return;
    }
    case 'ascend':return openSheet('ascend',{stage:view.tree.stage});
    case 'confirm-ascend':{
      treeNode=null;
      const result=await mutate({type:'ascend',stage:data.stage},'','reward');
      if(result){
        if(prefs.haptic)haptic();
        $('.tree-page')?.classList.add('new-stage');
        toast(`Этап ${result.stage} · +${money(result.reward)} монет`);
      }
      return;
    }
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
    case 'switch':{
      if(view.online)return;
      switchPlayer();treeNode=null;filters={market:emptyFilter(),names:emptyFilter()};go('roll');
      const prize=pendingPrize();
      if(prize)announcePrize(prize);else toast(`Игрок: ${view.label}`);
      return;
    }
    case 'tab':selection=null;f.tab=Number(d.index);f.limit=PAGE_SIZE;f.offset=0;render();return;
    case 'more':f.limit+=PAGE_SIZE;renderItems(true);return;
    case 'catalog-prev':case 'catalog-next':case 'catalog-retry':{
      retryingMarket=false;
      if(a!=='catalog-retry')f.offset=Math.max(0,f.offset+(a==='catalog-next'?PAGE_SIZE:-PAGE_SIZE));
      resetCatalog();requestCatalog(0,0,true);return;
    }
    case 'filters':return openSheet('filters',{market:page==='market',items:page==='market'?view.market:[...view.history,...view.owned]});
    case 'clear-filters':closeSheet();filters[page]={...emptyFilter(),tab:f.tab};render();return;
    case 'apply-filters': {
      const minimum=data.market?inputPrice('#f-min'):0,maximum=data.market?inputPrice('#f-max'):0;
      if(data.market && ((!minimum && $('#f-min').value.trim()) || (!maximum && $('#f-max').value.trim())))
        throw Error('Укажи цену от 0,01 до 10 000 000 или оставь поле пустым.');
      if(maximum&&minimum>maximum)throw Error('Минимальная цена выше максимальной.');
      Object.assign(f,{minimum,maximum,length:Number($('#f-length').value),sort:$('#f-sort').value,trait:$('#f-trait').value,original:$('#f-original').checked,limit:PAGE_SIZE,offset:0});
      closeSheet();render();return;
    }
    case 'detail':case 'sell':case 'lot':return openSheet(a,{item:findItem(d)});
    case 'favorite':return mutate({type:'favorite',name:d.name,edition:Number(d.edition)},'','tap',{stay:true});
    case 'equip':return mutate({type:'equip',name:d.name,edition:Number(d.edition)},findItem(d).equipped?'Ник снят со слота':'Ник в слоте удачи','equip',{stay:current()?.key==='sell'});
    case 'best':return mutate({type:'best'},'Выбраны лучшие ники','equip',{stay:true});
    case 'upgrade':return openSheet('upgrade',{upgrade:view.upgrades.find(u=>String(u.id)===d.id)});
    case 'confirm-upgrade':return mutate({type:'upgrade',id:data.upgrade.id},'Улучшение куплено','equip');
    case 'select':selection=selection?null:new Set();f.tab=0;f.offset=0;render(true);return;
    case 'select-item': {
      const item=findItem(d);
      if(!selection||!bulkEligible(item))return;
      if(selection.has(d.name))selection.delete(d.name);else selection.add(d.name);
      renderMulti();return;
    }
    case 'select-all':return selectMatching(bulkEligible);
    case 'select-common':return selectMatching(ordinary);
    case 'select-none':selection.clear();renderMulti();return;
    case 'sell-all':return offerSale(visibleItems(view,false,f));
    case 'sell-common':return offerSale(view.owned.filter(ordinary));
    case 'bulk-sale':return offerSale(view.owned.filter(item=>selection.has(item.name)));
    case 'cashout-common':return offerSale(data.items.filter(ordinary),true);
    case 'cashout':return openSheet('cashout',{items:[i]});
    case 'confirm-sale':{
      const result=await mutate({type:'sell',items:data.items.map(({name,edition})=>({name,edition})),
        confirmOriginal:true,bulk:!!data.bulk,confirmValuable:!!$('#sell-valuable')?.checked},'','coin');
      if(result)toast(`Сдано: ${data.items.length} · +${money(result.sold)}`);
      return;
    }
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
    case 'claim':{
      const q=view.quests.find(q=>q.id===d.id);
      if(q)return mutate({type:'claim',id:q.id},`Задание · +${money(q.reward)} мон.`,'reward');
      return;
    }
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
  if(e.target===sheet&&!busy()) {
    const r=sheet.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeSheet();
  }
});
document.addEventListener('input',e=>{
  if(e.target.id==='word-search')searchWord(e.target.value);
  if(e.target.id==='sell-valuable'){
    current().data.confirmValuable=e.target.checked;
    $('[data-action="confirm-sale"]',sheet).disabled=!e.target.checked;
  }
  if(e.target.id==='price')$('.proceeds').innerHTML=inputPrice()?proceeds(inputPrice(),current().data.item.price):'Укажи сумму в монетах';
  if(e.target.id==='search'){Object.assign(filters[page],{query:e.target.value,limit:PAGE_SIZE,offset:0});renderItems();}
});
sheet.addEventListener('cancel',e=>{e.preventDefault();back();});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)hide();
  else if(view)syncView();
});
async function enter(device=false) {
  if(connecting)return;
  connecting=true;
  sessionGeneration++;
  fetching=syncAgain=retryingMarket=false;
  resetCatalog();
  needsRefresh=false;
  closeSheet();stopAuto();wheel?.destroy();wheel=null;
  view=null;page='roll';selection=null;treeNode=null;demoIndex=-1;
  filters={market:emptyFilter(),names:emptyFilter()};
  backButton(false);
  hud.replaceChildren();navbar.replaceChildren();
  main.innerHTML=`<section class="login-panel" role="status"><img src="assets/mark.webp" alt=""><h2>Юзерограм</h2><p>Загружаем твою коллекцию…</p></section>`;
  try {
    view=await connect(device);
    render();
    const prize=pendingPrize();
    if(prize)announcePrize(prize);
    if(!view.online&&memoryOnly())toast('Хранилище недоступно. Прогресс до закрытия страницы.',true);
    if(!view.online&&storageWarning())toast(storageWarning(),true);
  }catch(e){
    view=null;
    main.innerHTML=`<section class="login-panel"><img src="assets/mark.webp" alt=""><h2>Не удалось открыть игру</h2><p>${esc(e.message)}</p>
      <button class="primary" data-action="${device?'play-offline':'play-online'}">Повторить</button>
      ${!device&&e.reconnect?'<button class="secondary" data-action="play-offline">Играть на устройстве</button><small>У местной игры отдельное сохранение.</small>':''}</section>`;
  }finally{connecting=false;}
}
async function start() {
  setupTelegram(back,hide,syncView);
  subscribe(syncView);
  await enter();
  let day=Math.floor(gameNow()/86400000);
  let prev=gameNow();
  setInterval(()=>{
    if(!view||document.hidden||busy())return;
    const now=gameNow();
    const nextDay=Math.floor(now/86400000);
    for (const clock of document.querySelectorAll('[data-until]')) {
      const ms=Number(clock.dataset.until)-now;
      clock.textContent=ms>0?countdown(ms):'Доступно';
    }
    if(current()?.key==='balance' && view.coins<100 && view.freeAt<=now){
      const free=$('[data-action="free-mode"][hidden]',sheet);
      if(free){
        free.hidden=false;
        $('[data-action="quests"]',sheet).classList.replace('primary','secondary');
      }
    }
    if(nextDay!==day || (view.wheel.boostUntil<=now && view.wheel.boostUntil>prev) ||
      (view.coins<100 && view.freeAt<=now && view.freeAt>prev)) { day=nextDay;syncView(); }
    prev=now;
  },1000);
}
start().catch(e=>{
  main.innerHTML=`<section class="empty"><h2>Не удалось открыть игру</h2><p>${esc(e.message)}</p><button class="primary">Повторить</button></section>`;
  $('button',main).onclick=()=>location.reload();
});
