import { icon, escape as esc, countdown, money } from './icons.js';
import { header, nav, playPage, bonusPage, rollControls, demoResult, spinCount, instantSale, guideNote } from './pages.js';
import { listPage, listItems, visibleItems, bulkEligible, ordinary, multiFooter, pagination, marketRange } from './inventory.js';
import { PAGE_SIZE, filtered, query, quickSale, valuable } from './catalog.js';
import { treePage } from './tree-ui.js';
import { wordLookup, badgeTitle } from './journal-ui.js';
import { connect, commit, refresh, pendingPrize, seenPrize, prefs, update, learn, showHint, sync, gameNow, loadCatalog, markNewsRead, markFeedRead, newContest, seenContest, invoice, inspect, recover, reducedMotion, systemMotion, inspectDevice, visitSasha } from './local.js';
import { themeAvailable, sheetContent, proceeds, examples, themes, wheelPrizes } from './sheets.js';
import { setupTelegram, backButton, haptic, fullscreen, share, showInvoice, canPay, gameLink } from './telegram.js';
import { createWheel } from './wheel.js';
import { createSound } from './sound.js';
import { beginRoll, finishReveal, rollTime, protectedRoll, spinInterval } from './motion.js';
import { highlights, isDiscovery, hasSpotlight } from './discovery.js';
import { playSky } from './spectacle.js';
import { mutationOf, mutations } from './mutations.js';
import { collectionPage, collectionItems } from './collection.js';
import { tasksPage, dayCountdown, taskRewards, taskReceipt } from './season-ui.js';
import { communityPage, feedAnchor, restoreFeed, validateContribution } from './community-ui.js';
import { shopPage, selectionQuote, invalidOffer, updateVipForecast } from './shop-ui.js';
import { spinCost } from './energy.js';
import { meltDust } from './rewards.js';
import { gradeOf, grades } from './editions.js';
import { builderQuote } from './builder.js';
import { builderPreview, builderFull, topup } from './extras-ui.js';
import { UNIT, rub } from './currency.js';
import { ownerAvailable, ownerQuery, recoveryQuery } from './owner-ui.js';
import { rejectPhoto, launchData } from './network.js';

const $ = (selector,root=document)=>root.querySelector(selector);
const app=$('#app'), main=$('#content'), hud=$('#hud'), navbar=$('#nav'), sheet=$('#sheet');
const notice=$('#notice');
const sound=createSound();
sound.setEnabled(prefs.sound);
const tick=event=>sound.play(event);
const emptyFilter=()=>({query:'',sort:'new',quick:'',trait:'',mutation:'',original:false,length:0,minimum:0,maximum:0,tab:0,limit:PAGE_SIZE,offset:0});
let filters={market:emptyFilter(),names:emptyFilter()};
const nameTabs=new Map();
let listing=false,previousNames;
let view,page='roll',wheel=null,selection=null,modals=[],noticeTimer,autoTimer;
// Инициалы видны до загрузки фото, включая медленное соединение и ошибку CDN.
document.addEventListener('load',({target})=>{
  if(target.matches?.('img.ug-photo'))target.classList.add('loaded');
},true);
document.addEventListener('error',({target})=>{
  if(!target.matches?.('img.ug-photo'))return;
  rejectPhoto(view,target.src);
  target.remove();
},true);
let writing=false,autoLeft=0,controller=null,needsRefresh=false;
let showingRare=false;
let nextRoll=0, restTimer;
let autoBudget=0,autoWidth=1,inactive=false;
let demoIndex=-1;
let guide='';
let shopSection='catalog',taskTab='day',shopScroll=0,invoiceOpen=null;
let buildDraft='',returnToBuilder=false;
let treeNode=null, fetching=false, syncAgain=false, connecting=false;
let catalog=null, catalogTimer, catalogGeneration=0, sessionGeneration=0, retryingMarket=false;
let day,prev,refreshed;
const current=()=>modals.at(-1);
const liveSheet=()=>['rankings','trades','feed','weekly','contest','events','network'].includes(current()?.key)||
  (current()?.key==='stars'&&view.online&&!current().pending);
// Эти окна можно перерисовать при смене дня и истечении усилений.
// Для них не нужен постоянный опрос сервера, как для ленты.
const saleDialog=()=>['sale-scope','cashout','compare-orders','sell'].includes(current()?.key)||
  (current()?.key==='orders'&&!!current().data.scope);
const itemDialog=()=>['detail','lot'].includes(current()?.key);
const refreshableSheet=()=>liveSheet()||saleDialog()||itemDialog()||
  ['purchase','builder','daily-bonus','odds','luck','pass','mode','roll-bonuses','balance','wheel-info'].includes(current()?.key);
const newDay=()=>view.orders.day!==Math.floor(gameNow()/86400000);
const expiredOrders=()=>current()?.key==='orders' && newDay();
const busy=()=>writing||!!controller||connecting;
const deferSync=()=>busy()||showingRare||(sheet.open&&!expiredOrders()&&!refreshableSheet());
const match=(i,r)=>i.name===r.name && i.edition===Number(r.edition);
const findItem=r=>{
  const found=[...(catalog?.items||[]),...view.owned,...view.market,...view.last,...view.history].find(i=>match(i,r));
  if(!found)throw Error('Данные о нике устарели. Обнови список.');
  return found;
};
function clearNotice(){
  clearTimeout(noticeTimer);
  $('.ug-sasha',hud)?.remove();
  notice.classList.remove('visible');
  if(notice.parentNode===hud)$('#status').after(notice);
  $('.sheet-toast',sheet)?.classList.remove('visible');
}
const firstMutationLines={
  echo:'Эхо! Скажи ещё раз.',
  constellation:'Звёзды сложились!',
  discharge:'Вот это искра!',
  mirror:'Ник и его двойник!',
  code:'Вижу нули и единицы!',
  split:'Буквы раздвоились!',
  ripple:'Пошли круги!',
  meteor:'Загадай желание!',
  bloom:'Ник расцвёл!',
  pulse:'Слышу пульс!',
  portal:'А что за порталом?',
  singularity:'Свет свернулся в кольцо!'
};

// Короткий комментарий на месте подписи профиля. Сама кнопка остаётся
// доступна, а время выдачи, баланс и область ника не меняются.
function sashaSays(event,line){
  const profile=$('.ug-profile',hud);
  if(!profile||sheet.open||document.hidden||inactive||autoLeft||controller||
    notice.classList.contains('visible')||!visitSasha(event))return false;
  clearNotice();
  const callout=document.createElement('span');
  callout.className='ug-sasha';
  callout.dataset.frame='win';
  callout.setAttribute('role','status');
  callout.innerHTML=`<span class="fn-picture" aria-hidden="true"></span><span><b>Саша</b>${esc(line)}</span>`;
  profile.append(callout);
  noticeTimer=setTimeout(()=>callout.remove(),4200);
  return true;
}
function toast(text,warning=false,{receipt=false}={}) {
  clearNotice();
  const el=$('.sheet-toast',sheet)||notice;
  el.textContent=text;
  el.classList.toggle('warn',warning);
  el.classList.add('visible');
  if(receipt&&el===notice){
    hud.prepend(notice);
    // Длинное сообщение об особой награде не должно вытеснить баланс.
    if(el.scrollHeight>hud.clientHeight||el.scrollWidth>el.clientWidth+1)$('#status').after(notice);
  }
  noticeTimer=setTimeout(clearNotice,warning?3200:2100);
}
function showReceipt(text){
  if(page==='roll'&&view.last.some(i=>i.paidToMe)&&/^(Продано|Автопродажа)/.test(text)){
    $('#status').textContent=text;
    return;
  }
  toast(text,false,{receipt:true});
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
    if(page!=='names')selection=null;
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
  document.body.dataset.theme=themeAvailable(t,view) ? t.id : 'ocean';
  for(const key of ['typeface','trail','dial'])document.body.dataset[key]=prefs[key];
  document.body.classList.toggle('reduced',reducedMotion());
  sound.setEnabled(prefs.sound);
}
// Первый урок следует за обычной одиночной круткой. Импорт, примеры,
// автокрутка и результаты из другой вкладки не продвигают урок.
function firstRoll() {
  return view.rolls===0 && !view.historyTotal && !view.owned.length && !view.last.length &&
    !view.deviceMove && !view.imperial && view.energy.count>0 &&
    !view.shop.freeSpins.length && !prefs.autoSell && spinCount(view)===1;
}
function guideValid() {
  if(!showHint('guide') || autoLeft || spinCount(view)!==1)return false;
  if(guide==='start')return firstRoll();
  const item=view.last[0],key=view.journal.keys?.all?.[guide];
  return view.rolls===1 && view.last.length===1 && key && match(item,key) &&
    item.mine && !item.listed && !item.closed;
}
function endGuide() {
  if(!guide)return;
  guide='';
  learn('guide');
  $('.fn-help',main)?.classList.remove('fn-help');
  $('.fn-note',main)?.remove();
  $('[aria-describedby=roll-guide]',main)?.removeAttribute('aria-describedby');
  if($('.fn-open-key',main)){
    $('.play-controls',main).innerHTML=rollControls(view,autoLeft);
    showRest();
  }
}
function skipGuide(focus) {
  endGuide();
  if(focus)$('.roll-main',main)?.focus({preventScroll:true});
}
function drawHud() {
  const focusedPage=navbar.contains(document.activeElement)?document.activeElement.dataset.page:null;
  const receipt=notice.parentNode===hud;
  hud.innerHTML=header(view,page);
  if(receipt)hud.prepend(notice);
  navbar.innerHTML=nav(page,view);
  if(focusedPage)navbar.querySelector(`[data-page="${focusedPage}"]`)?.focus({preventScroll:true});
  backButton(sheet.open || page!=='roll' || demoIndex>=0);
}
function render(keepScroll=false,position=null) {
  const segment=main.querySelector(':is(.segments,.season-tabs) button:focus-visible');
  const restore=app.dataset.pageId===page&&!sheet.open&&keyboardTarget(main);
  clearGlow();
  const scroll=position?.scroll??(keepScroll?$('.scroll-box',main)?.scrollTop||0:0);
  const tabs=keepScroll&&page==='bonus'&&$('.season-tabs',main);
  const pinned=tabs&&Math.abs(tabs.getBoundingClientRect().top-tabs.parentNode.getBoundingClientRect().top)<1;
  const expanded=new Set();
  if(keepScroll)main.querySelectorAll('details').forEach((e,i)=>{if(e.open)expanded.add(e.dataset.disclosure??i);});
  resetCatalog();
  applyPrefs();
  drawHud();
  wheel?.destroy();
  wheel=null;
  app.dataset.pageId=page;
  if(page==='roll'){
    if(guide&&!guideValid())guide='';
    const prompt=demoIndex<0?guide:'';
    main.innerHTML=playPage(view,autoLeft,prompt);
    if(prompt)$(prompt==='start'?'.roll-main':'.new-key',main)?.setAttribute('aria-describedby','roll-guide');
    if(demoIndex>=0)showDemo();
    else showRest();
  }
  else if(page==='bonus'){
    const paid=tabs&&$(`.season-paid[data-day="${view.season.day}"][data-tab="${taskTab}"]`,main);
    const order=tabs&&(paid||$('.season-batch [aria-busy]',main))&&[...main.querySelectorAll('.season-task')].map(e=>e.dataset.task);
    main.innerHTML=tasksPage(view,taskTab,gameNow(),order);
    if(paid&&!$('.season-batch',main))$('.season-heading',main).after(paid);
  }
  else if(page==='shop')main.innerHTML=shopPage(view,shopSection);
  else if(page==='community')main.innerHTML=communityPage(view);
  else if(page==='wheel'){
    main.innerHTML=bonusPage(view,keepScroll&&!!$('.wheel-goal',main));
    wheel=createWheel($('#wheel-host'),wheelPrizes(view),{tick,index:view.wheel.lastPrize?.index});
  } else if(page==='tree') {
    main.innerHTML=treePage(view,treeNode);
  } else {
    main.innerHTML=page==='names'?collectionPage(view,filters.names,selection,listing):listPage(view,true,filters.market,null);
    requestCatalog(0,scroll,false,position);
  }
  if(returnToBuilder&&buildDraft&&!selection){
    const anchor=page==='names'?$('.collection-head',main):page==='shop'&&['catalog','storage'].includes(shopSection)?$('.sh-top',main):null;
    anchor?.insertAdjacentHTML('afterend','<button class="secondary wide sh-return" data-action="builder">Вернуться к своему нику</button>');
  }
  if(expanded.size)main.querySelectorAll('details').forEach((e,i)=>{if(expanded.has(e.dataset.disclosure??i))e.open=true;});
  if(scroll && $('.scroll-box',main)) $('.scroll-box',main).scrollTop=scroll;
  if(position)restorePosition(position);
  if(pinned)$('.season-tabs',main).scrollIntoView({block:'start'});
  if(segment)main.querySelector('.segments .chosen,.season-tabs [aria-pressed=true]')?.focus({preventScroll:true});
  else if(restore)(restore()||$('.ug-receipt',main)||$('[aria-current]',navbar))?.focus({preventScroll:true});
}
function saveNameTab(){
  const box=$('.collection',main);
  if(!box||listing)return;
  const top=$('.collection-head',box).getBoundingClientRect().bottom;
  const rows=[...box.querySelectorAll('.collection-row')];
  const index=rows.findIndex(el=>el.getBoundingClientRect().bottom>top);
  const anchors=index<0?[]:rows.map((row,j)=>({key:`${row.dataset.name}:${row.dataset.edition}`,
    distance:Math.abs(j-index)})).sort((a,b)=>a.distance-b.distance);
  nameTabs.set(filters.names.tab,{filter:filters.names,scroll:box.scrollTop,anchors,
    delta:index<0?0:rows[index].getBoundingClientRect().top-top});
}
function restorePosition({anchors,delta,scroll}){
  const box=$('.collection',main);
  if(!box||!scroll||!anchors?.length)return;
  const rows=new Map([...box.querySelectorAll('.collection-row')].map(el=>[`${el.dataset.name}:${el.dataset.edition}`,el]));
  for(const anchor of anchors){
    const row=rows.get(anchor.key);
    if(!row)continue;
    box.scrollTop+=row.getBoundingClientRect().top-$('.collection-head',box).getBoundingClientRect().bottom-delta;
    break;
  }
}
function resetCatalog(keepPage=false) {
  clearTimeout(catalogTimer);
  catalogGeneration++;
  if(!keepPage)catalog=null;
}
// Любой ответ с профилем может включать изменения чужих лотов.
// Нельзя использовать смещение старого списка после смены его состава.
function applyView(next) {
  if(view&&view.network?.code!==next.network?.code){
    buildDraft='';
    returnToBuilder=false;
    selection=null;
    nameTabs.clear();listing=false;previousNames=null;
    filters={market:emptyFilter(),names:emptyFilter()};
    resetCatalog();
    closeSheet();
  }
  if(selection){
    const available=new Map(next.owned.filter(bulkEligible).map(i=>[i.name,i.edition]));
    selection=new Set(view.owned.filter(i=>selection.has(i.name)&&available.get(i.name)===i.edition).map(i=>i.name));
  }
  const reset=filters.market.offset>0 && view?.marketRevision!==next.marketRevision;
  if(reset){
    filters.market.offset=0;
    if(page==='market')toast('Лоты изменились. Показана первая страница.');
  }
  view=next;
  return reset && page==='market';
}
function requestCatalog(delay=0,scroll=0,force=false,position=null) {
  const market=page==='market';
  const f=filters[page];
  if(!f||(!market && f.tab!==1))return;
  const source=market?'market':'history';
  const total=market?view.marketTotal:(view.historyTotal??view.rolls);
  if(!(total>view[source].length)){
    f.offset=0;
    if(market)retryingMarket=false;
    return;
  }
  const list=$('#items'),controls=$('.catalog-pages'),scroller=$('.scroll-box',main);
  const generation=catalogGeneration;
  // Только фоновая сверка той же страницы оставляет загруженные лоты.
  const refreshing=market&&catalog?.source==='market';
  const show=data=>{
    if(market)retryingMarket=false;
    const same=refreshing&&data.total===catalog.total&&data.offset===catalog.offset&&
      JSON.stringify(data.items)===JSON.stringify(catalog.items);
    catalog=data;
    f.offset=data.offset;
    list.removeAttribute('aria-busy');
    if(same)return;
    const top=refreshing?scroller.scrollTop:scroll;
    const restore=refreshing&&keyboardTarget(list);
    list.innerHTML=market?listItems(view,true,f,null,data):collectionItems(view,f,null,data);
    controls.innerHTML=pagination(data);
    scroller.scrollTop=top;
    if(restore)restore()?.focus({preventScroll:true});
    if(position)restorePosition(position);
  };
  const retry=()=>{
    catalog=null;
    list.replaceChildren();
    list.removeAttribute('aria-busy');
    controls.innerHTML='<button data-action="catalog-retry">Обновить список</button>';
  };
  if(!force && !f.offset && !filtered(f) && !query(f) && f.sort==='new' && !(market && f.tab)){
    show({source,items:view[source],total,offset:0,marketRevision:view.marketRevision});
    return;
  }
  list.setAttribute('aria-busy','true');
  if(!refreshing){
    list.replaceChildren();
    controls.textContent='Загружаем ники…';
  }
  // Быстрые фильтры работают по полной локальной проекции владения.
  const {limit,mutation,quick,...params}=f;
  if(mutation)params.mutation=mutation;
  const expectedMarket=view.marketRevision,expectedRevision=view.revision;
  catalogTimer=setTimeout(async()=>{
    try {
      const data=await loadCatalog({...params,source},expectedRevision);
      if(generation!==catalogGeneration || !list.isConnected)return;
      // Замена одного лота другим меняет границы страниц даже при том же количестве.
      if(market && data.marketRevision!==expectedMarket){
        f.offset=0;
        retry();
        // Не создаём бесконечную цепочку запросов при частых сделках.
        if(retryingMarket)return toast('Лоты снова изменились. Обнови список.');
        retryingMarket=true;
        toast('Лоты изменились. Обновляем первую страницу.');
        return syncView();
      }
      show(data);
    }catch(error){
      if(generation!==catalogGeneration || !list.isConnected)return;
      retry();
      report(error);
    }
  },delay);
}
function stickyHeight(box){
  const head=$('.collection-head',box);
  return head&&getComputedStyle(head).position==='sticky'?head.offsetHeight:0;
}
function renderItems(keep=false) {
  resetCatalog();
  const list=$('#items'),scroller=$('.scroll-box',main);
  // В коллекции поиск прокручивается вместе с никами. При вводе
  // оставляем поле на экране и место под ним для результатов и кнопки продажи.
  const search=page==='names'&&$('#search',main);
  const scroll=keep?scroller.scrollTop:search?
    Math.max(0,scroller.scrollTop+search.getBoundingClientRect().top-scroller.getBoundingClientRect().top-stickyHeight(scroller)-8):0;
  list.innerHTML=page==='names'?collectionItems(view,filters.names,selection,null,listing):listItems(view,true,filters.market,null);
  scroller.scrollTop=scroll;
  requestCatalog(250,scroll);
  if(selection)renderMulti();
}
function revealMatches(focus=false){
  const box=$('.collection',main);
  if(!box)return;
  const row=$('#items .collection-row',box);
  const chips=$('.active-filters',box);
  const first=chips||row;
  if(!first)return;
  // Скролл ограничен областью списка. Панель с суммой находится за её пределами.
  const {top,bottom}=box.getBoundingClientRect();
  const start=first.getBoundingClientRect().top-top-stickyHeight(box)-4;
  const hidden=(row||first).getBoundingClientRect().bottom-bottom+4;
  box.scrollTop+=Math.min(start,Math.max(0,hidden));
  if(focus)($('button',chips||first)||row)?.focus({preventScroll:true});
}
function renderMulti() {
  // Не заменяем список: браузер сохраняет якорь прокрутки, фокус и жест касания.
  const box=$('.collection',main),scroll=box.scrollTop;
  for(const row of main.querySelectorAll('#items [data-action="select-item"]:not(:disabled)')){
    const active=selection.has(row.dataset.name);
    if(row.getAttribute('aria-pressed')===String(active))continue;
    row.setAttribute('aria-pressed',String(active));
    row.classList.toggle('selected',active);
    $('.square',row).innerHTML=active?icon('check',16):'';
  }
  const footer=$('.multi-footer',main),restore=keyboardTarget(footer);
  footer.innerHTML=multiFooter(view,filters.names,selection);
  if(restore)(restore()||$('button:enabled',footer))?.focus({preventScroll:true});
  box.scrollTop=scroll;
}
function selectMatching(predicate,replace=false) {
  if(!selection)return;
  const matches=visibleItems(view,false,filters.names).filter(predicate);
  if(replace)selection.clear();
  for(const item of matches){
    if(selection.has(item.name))continue;
    if(selection.size>=140){toast('За один раз можно выбрать до 140 ников.');break;}
    selection.add(item.name);
  }
  renderMulti();
}
function sameOffer(items,owned){
  const latest=new Map(owned.map(item=>[item.name,item]));
  return items.every(item=>{
    const next=latest.get(item.name);
    return next&&match(next,item)&&bulkEligible(next)&&next.price===item.price&&valuable(next)===valuable(item);
  });
}
function offerSale(list,replace=false) {
  const items=list.filter(bulkEligible).slice(0,140);
  if(!items.length)return toast('Нет доступных ников. Проверь фильтры, избранное и слоты.');
  const data={items,bulk:true,skipped:list.length-items.length,common:items.filter(ordinary).length};
  if(replace)modals.pop();
  openSheet('cashout',data);
}
async function sellRepeat({name,edition}) {
  const result=await mutate({type:'sell',items:[{name,edition}],confirmOriginal:false,
    bulk:true,confirmValuable:false},'','coin');
  if(result)showReceipt(`Продано @${name} · +${money(result.sold)}`);
}
function openRollOffer(offer) {
  if(Number(offer)===2)return openSheet('double-info');
  go('shop',false,'energy');
  const target=offer==='fast' ? $('.sh-fast',main)?.closest('.sh-panel') :
    $(`.sh-multi[data-multi="${Number(offer)}"]`,main);
  if(!target)return;
  target.tabIndex=-1;
  target.focus({preventScroll:true});
  const list=target.closest('.sh-page');
  if(list){
    const r=target.getBoundingClientRect(), box=list.getBoundingClientRect();
    const head=$('.sh-top',list).offsetHeight;
    const space=Math.max(0,box.height-head-r.height);
    list.scrollTop+=r.top-box.top-head-space/2;
  }
}
function go(next,reset=false,section='catalog',chooseLot=false) {
  if(busy()) return;
  if(notice.parentNode===hud)clearNotice();
  stopAuto();
  closeSheet();
  demoIndex=-1;
  if(page==='shop'&&shopSection==='catalog')shopScroll=$('.scroll-box',main)?.scrollTop||0;
  const restore=page==='shop'&&shopSection!=='catalog'&&next==='shop'&&section==='catalog';
  if(next==='shop')shopSection=section;
  if(listing){filters.names=previousNames;previousNames=null;}
  if(chooseLot)previousNames=filters.names;
  listing=chooseLot;
  page=next;
  retryingMarket=false;
  selection=null;
  if(reset && filters[page])filters[page]=emptyFilter();
  applyView(refresh());
  render();
  if(restore)$('.scroll-box',main).scrollTop=shopScroll;
  if(!reducedMotion() && !document.hidden && main.animate) {
    main.getAnimations().forEach(a=>a.cancel());
    main.animate([{opacity:.65,transform:'translateY(4px)'},{opacity:1,transform:'none'}],
      {duration:160,easing:'cubic-bezier(.22,.75,.22,1)'});
  }
  if(['market','community','names','bonus','shop'].includes(next))syncView();
}
// При обновлении разметки возвращаем фокус только на ту же команду и тот же объект.
function keyboardTarget(root){
  const active=document.activeElement;
  if(!root.contains(active))return;
  if(active.matches('.season-paid'))return ()=>$('.season-paid',root);
  if(active.matches('article[data-task],.quest button,.season-task button')){
    const id=active.closest('article').dataset.task;
    return ()=>{
      const row=[...root.querySelectorAll('article[data-task]')].find(el=>el.dataset.task===id);
      if(!row)return;
      if(active.dataset.action==='mission'&&row.classList.contains('claimed'))row.scrollIntoView({block:'nearest'});
      row.tabIndex=-1;
      return $('button:enabled',row)||row;
    };
  }
  if(active.matches('details[data-disclosure]>summary')){
    const key=active.parentNode.dataset.disclosure;
    return ()=>$(`details[data-disclosure="${key}"]>summary`,root);
  }
  if(!active.matches('button:focus-visible,.season-ready'))return;
  const attrs=Object.entries(active.dataset);
  if(!attrs.length)return;
  return ()=>[...root.querySelectorAll('button:enabled')].find(button=>
    attrs.every(([name,value])=>button.dataset[name]===value)&&button.getClientRects().length);
}
let returnToPage;
function readVisibleFeed() {
  const dialog=current();
  if(!sheet.open || dialog?.key!=='feed' || document.hidden || inactive)return;
  if($('.sheet-body',sheet).scrollTop>1)return;
  const newer=$('.cm-new',sheet);
  newer.hidden=true;
  delete newer.dataset.head;
  $('.cm-spacer',sheet)?.remove();
  if(!view?.online || (dialog.data.tab && dialog.data.tab!=='all'))return;
  markFeedRead(view);
  $('.live-dot',main)?.remove();
  $('.top-tools [data-action=feed]',main)?.removeAttribute('aria-description');
}
function openSheet(key,data={},push=true,scroll=0) {
  if(push&&prefs.hints&&!guide&&!autoLeft&&!document.hidden&&!inactive){
    if(key==='orders'&&!data.scope&&!data.id&&!data.updated){
      // Выбираем один из настоящих заказов с подходящими никами.
      // На экранах продажи ничего не подменяем.
      const {entries,day}=view.orders;
      const eligible=entries.filter(o=>!o.done&&o.matches.length);
      if(eligible.length&&visitSasha('order'))
        data={...data,sashaOrder:eligible[day%eligible.length].id,sashaDay:day};
    }
    if(key==='weekly'&&view.community.best&&view.community.endsAt-gameNow()<=2*86_400_000&&
        view.community.endsAt>gameNow()&&visitSasha('week'))data={...data,sashaWeek:view.community.week};
  }
  const [title,content,footer='']=sheetContent(key,data,view,filters[page]);
  const wasOpen=sheet.open;
  const changed=wasOpen&&sheet.dataset.sheet!==key;
  const focused=keyboardTarget(sheet);
  if(!wasOpen)returnToPage=keyboardTarget(app);
  if(push){
    if(current()){
      current().scroll=$('.sheet-body',sheet)?.scrollTop||0;
      current().restoreFocus=focused;
    }
    modals.push({key,data});
  }
  sheet.dataset.sheet=key;
  sheet.classList.toggle('fn-album',key==='keyboard'&&!!data.guide);
  sheet.innerHTML=`<div class="sheet-heading">${modals.length>1?`<button data-action="back" aria-label="Назад">${icon('left')}</button>`:''}
    <h2 id="sheet-title">${esc(title)}${key==='feed'?' <span class="cm-scope">LIVE</span>':''}</h2><button class="close-x" data-action="close" aria-label="Закрыть">${icon('close',22)}</button></div>
    ${key==='weekly'&&modals.length===1&&page==='community'?`<button class="cm-return" data-action="back">${icon('left',16)}Игроки</button>`:''}
    <div class="sheet-body">${content}<p role="alert" class="inline-error"></p></div>${footer}<div class="sheet-toast" role="status"></div>`;
  // Закрепляем подтверждение одиночной продажи так же, как при продаже списка.
  const saleFooter=$('.sheet-body > .co-footer',sheet);
  if(saleFooter)saleFooter.parentNode.after(saleFooter);
  if(!wasOpen)sheet.showModal();
  else if(focused||current()?.restoreFocus){
    const target=push?null:(current().restoreFocus||focused)?.();
    (target||$('.season-jump button',sheet)||$('.sheet-heading [data-action=back]',sheet)||$('.close-x',sheet))?.focus({preventScroll:true});
    delete current().restoreFocus;
  }
  if(key==='stars')updateWallet();
  if(key==='contest')seenContest(view.community.week);
  if(key==='furnace-result')data.skip=true;
  $('.sheet-body',sheet).scrollTop=scroll;
  if(key==='keyboard'&&!data.guide&&data.letter)revealKey();
  if(key==='feed')readVisibleFeed();
  if(key==='filters'&&data.market)updateRange();
  if(changed&&!reducedMotion()&&sheet.animate) {
    $('.sheet-body',sheet).animate([{opacity:.5,transform:`translateX(${push?9:-9}px)`},{opacity:1,transform:'none'}],
      {duration:180,easing:'cubic-bezier(.22,.75,.22,1)'});
  }
  if(key==='pass'&&push)jumpPass('current');
  backButton(true);
}
sheet.addEventListener('scroll',e=>{
  if(e.target.matches('.sheet-body') && e.target.scrollTop<=1)readVisibleFeed();
},true);
function revealKey(){
  const list=$('.sheet-body',sheet), selected=$('.key-grid [aria-pressed=true]',list);
  if(!selected)return;
  const grid=selected.parentNode;
  if(grid.getBoundingClientRect().bottom+list.scrollTop<=list.getBoundingClientRect().bottom){
    list.scrollTop=0;
    return;
  }
  const r=selected.getBoundingClientRect(),top=$('.key-head',list).getBoundingClientRect().bottom+5;
  const bottom=list.getBoundingClientRect().bottom-5;
  list.scrollTop+=Math.min(0,r.top-top)+Math.max(0,r.bottom-bottom);
}
function jumpPass(target) {
  const list=$('.pass-list',sheet);
  if(!list)return;
  const ready=target==='ready'&&$('.season-ready:enabled',list);
  const row=ready?ready.closest('.season-row'):$(target==='end'?'.season-row:last-child':'.season-current',list);
  if(!row)return;
  list.scrollTop+=row.getBoundingClientRect().top-list.getBoundingClientRect().top;
  if(ready)ready.focus({preventScroll:true});
  else if(target==='end'){
    row.tabIndex=-1;
    row.focus({preventScroll:true});
  }
}
function redrawSheet(scroll=$('.sheet-body',sheet)?.scrollTop||0) {
  if(!current())return;
  const same=sheet.dataset.sheet===current().key;
  const anchor=same&&current().key==='feed'&&scroll>1&&feedAnchor(sheet);
  const expanded=same?[...sheet.querySelectorAll('details')].map(e=>e.open):[];
  const passTop=$('.pass-list',sheet)?.scrollTop;
  openSheet(current().key,current().data,false,scroll);
  if(same){
    sheet.querySelectorAll('details').forEach((e,i)=>{if(expanded[i])e.open=true;});
    if(anchor)restoreFeed(sheet,anchor);
    else if(current().key!=='keyboard')$('.sheet-body',sheet).scrollTop=scroll;
    if(passTop!==undefined&&$('.pass-list',sheet))$('.pass-list',sheet).scrollTop=passTop;
  }
}
function searchWord(value) {
  current().data.word=value;
  $('.jr-result',sheet).innerHTML=wordLookup(view,value);
}
let ownerRequest;
function cancelInspection(){
  ownerRequest?.abort();
  ownerRequest=null;
}
function forgetPanel(){
  cancelInspection();
  if(current()?.key==='owner')closeSheet();
}
function endOwnerSession(){
  delete view.owner;
  delete view.ownerUntil;
  delete view.ownerRecovery;
  forgetPanel();
  if(current()?.key==='profile')redrawSheet();
  toast('Для доступа к панели заново открой игру из Telegram.',true);
}
async function openOwner(tab,query,draft) {
  const recovery=tab==='recovery';
  if(!ownerAvailable(view,gameNow())||(recovery&&view.ownerRecovery!==true))return endOwnerSession();
  if(inactive||document.hidden)return;
  cancelInspection();
  const data={tab,query,draft,loading:!!query};
  if(current()?.key==='owner'){
    current().data=data;
    redrawSheet(0);
  }else openSheet('owner',data);
  if(!query)return;
  const request=ownerRequest=new AbortController();
  const timeout=setTimeout(()=>request.abort(),9000);
  try{
    data.result=await (recovery?recover:inspect)(query,request.signal);
  }catch(e){
    if(request!==ownerRequest)return;
    if(e.code==='unauthorized')return endOwnerSession();
    data.error=e.code==='rate'?'Слишком много запросов. Повтори через секунду.':
      query.operation==='restore'?'Ответ о выдаче не получен. Проверь журнал или повтори этот же запрос.':
      recovery?'Не удалось проверить данные. Проверь соединение и попробуй снова.':
      'Свежих данных нет. Проверь соединение и нажми «Обновить».';
  }finally{clearTimeout(timeout);}
  if(request!==ownerRequest||current()?.data!==data)return;
  ownerRequest=null;
  if(inactive||document.hidden)return forgetPanel();
  if(!ownerAvailable(view,gameNow())||(recovery&&view.ownerRecovery!==true))return endOwnerSession();
  data.loading=false;
  redrawSheet(0);
}
function recoveryInput() {
  return {code:$('#ow-code',sheet).value,name:$('#ow-name',sheet).value,mutation:$('#ow-mutation',sheet).value};
}
function ownerAction(a,d) {
  if(a==='owner'){
    if(current()?.key==='profile')return openOwner('overview',{operation:'overview'});
    return;
  }
  if(current()?.key!=='owner')return;
  const {tab,query,result,loading,error}=current().data;
  if(a==='owner-overview')return openOwner('overview',{operation:'overview'});
  if(a==='owner-journal')return openOwner('audit',{operation:'audit'});
  if(a==='owner-new'&&view.ownerRecovery===true){
    const code=tab==='player'&&result?.data?query.code:'';
    return openOwner('recovery',null,{code});
  }
  if(tab==='recovery'){
    if(loading)return;
    if(!ownerAvailable(view,gameNow())||view.ownerRecovery!==true)return endOwnerSession();
    if(a==='owner-edit'&&query){
      const {code,name,mutation}=query;
      return openOwner(tab,null,{code,name,mutation});
    }
    if(a==='owner-preview'&&!query){
      const {code,name,mutation}=recoveryInput();
      return openOwner(tab,recoveryQuery(code,name,mutation));
    }
    if(a==='owner-restore'&&query?.operation==='preview'&&result?.data?.status==='ready'&&
       $('#ow-confirm',sheet)?.checked){
      const {ticket,expires}=result.data;
      if(expires<=gameNow()){
        result.data={status:'expired'};
        return redrawSheet(0);
      }
      return openOwner(tab,{...query,operation:'restore',ticket,confirm:true});
    }
    if(a==='owner-retry'&&error&&query?.operation==='restore')return openOwner(tab,query);
    return;
  }
  if(a==='owner-tab')return openOwner(d.tab,['nickname','player'].includes(d.tab)?null:ownerQuery(d.tab));
  if(a==='owner-lot')return openOwner('market',ownerQuery('market',d.lot));
  if(a==='owner-issue')return openOwner('nickname',ownerQuery('nickname',d.name,d.edition));
  if(a==='owner-refresh'&&query)return openOwner(tab,query);
  if(a==='owner-search'){
    const filter=ownerQuery(tab,$('#owner-value',sheet).value,$('#owner-edition',sheet)?.value);
    return openOwner(tab,filter);
  }
}
async function copySupportCode(){
  const code=view?.network?.code, el=$('.ow-code code',sheet);
  if(view?.online!==true||current()?.key!=='network'||typeof code!=='string'||
     !/^[a-f0-9]{20}$/.test(code)||el?.textContent!==code)return;
  try{
    await navigator.clipboard.writeText(code);
    if(el.isConnected)toast('Код игрока скопирован.');
  }catch{
    if(!el.isConnected)return;
    window.getSelection()?.selectAllChildren(el);
    toast('Выдели код и нажми «Копировать».');
  }
}
function fitKeyboard() {
  const viewport=window.visualViewport;
  const editing=viewport && viewport.scale===1 && sheet.open && sheet.querySelector('input:focus,textarea:focus');
  if(editing && viewport.height<innerHeight-60){
    sheet.style.setProperty('--visible-height',`${viewport.height}px`);
    sheet.style.top=`${viewport.offsetTop}px`;
    sheet.style.bottom=`${Math.max(0,innerHeight-viewport.height-viewport.offsetTop)}px`;
  }else{
    sheet.style.removeProperty('--visible-height');
    sheet.style.removeProperty('top');
    sheet.style.removeProperty('bottom');
  }
}
window.visualViewport?.addEventListener('resize',fitKeyboard);
window.visualViewport?.addEventListener('scroll',fitKeyboard);
sheet.addEventListener('focusin',fitKeyboard);
sheet.addEventListener('focusout',()=>queueMicrotask(fitKeyboard));
function closeSheet() {
  if(!sheet.open)return;
  cancelInspection();
  sheet.close();
  sheet.classList.remove('fn-album');
  fitKeyboard();
  sheet.innerHTML='';
  modals=[];
  if(returnToPage&&document.activeElement===document.body)
    (returnToPage()||$('[aria-current]',navbar))?.focus({preventScroll:true});
  returnToPage=null;
  backButton(page!=='roll'||demoIndex>=0);
  if(needsRefresh && !busy())syncView();
}
function back() {
  if(busy()||autoLeft){ stopAuto(); return; }
  if(sheet.open) {
    if(modals.length<=1)return closeSheet();
    cancelInspection();
    modals.pop();
    redrawSheet(current().scroll||0);
    if(needsRefresh&&!deferSync())syncView();
  } else if(page==='roll' && guide && demoIndex<0)skipGuide(true);
  else if(page==='shop'&&shopSection!=='catalog')go('shop');
  else if(page==='tree'||page==='wheel')go('bonus');
  else if(listing)go('market');
  else if(page==='market')go('names');
  else if(page!=='roll'||demoIndex>=0)go('roll');
}
function updateRange(){
  const range=marketRange($('#f-min').value,$('#f-max').value);
  const info=$('#range-info');
  info.textContent=range.error||range.text;
  info.classList.toggle('invalid',!!range.error);
  $('[data-action=apply-filters]',sheet).disabled=!!range.error;
  return range;
}
function inputPrice(target='#price') {
  const raw=$(target).value.trim().replace(/\s/g,'');
  if(!/^\d{1,12}$/.test(raw))return 0;
  const rub=Number(raw);
  if(rub<UNIT||rub>1e9*UNIT)return 0;
  return Math.round(rub/UNIT);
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
    const latest=await sync();
    if(generation!==sessionGeneration||!view)return;
    if(deferSync()){needsRefresh=true;return;}
    if(refreshableSheet() && target!==current()){syncAgain=true;return;}
    if(latest.revision<view.revision)return;
    const orders=expiredOrders()?current().data:null;
    const outdated=saleDialog()&&modals.some(({key,data})=>
      (key==='sale-scope'||key==='cashout')&&!sameOffer(data.items,latest.owned)||
      key==='sell'&&!sameOffer([data.item],latest.owned)||
      key==='orders'&&data.item&&!orders&&!latest.orders.entries.some(o=>o.id===data.id&&!o.done&&o.matches.some(ref=>match(data.item,ref))));
    const revised=previous.revision!==latest.revision||previous.marketRevision!==latest.marketRevision;
    let lostItem=false;
    if(revised&&(saleDialog()||itemDialog())){
      for(const {data,key} of modals){
        if(!data.item||!['detail','lot','sell'].includes(key))continue;
        const fresh=[...latest.owned,...latest.market,...latest.history,...latest.last].find(item=>match(item,data.item));
        if(fresh)data.item=fresh;
        else lostItem=true;
      }
    }
    // У продавца могли измениться имя и приватность при том же составе
    // рынка. Сверяем страницу заново, сохраняя место чтения до ответа.
    const keepMarket=page==='market'&&view===previous&&latest.online&&!revised&&
      previous.network?.code===latest.network?.code&&previous.orders.ready===latest.orders.ready&&
      latest.marketTotal>latest.market.length&&previous.marketTotal===latest.marketTotal&&
      catalog?.source==='market'&&catalog.marketRevision===latest.marketRevision;
    const changedMarket=applyView(latest);
    const search=document.activeElement?.id==='search'?$('#search'):null;
    const cursor=search?.selectionStart;
    if(keepMarket){
      drawHud();
      resetCatalog(true);
      requestCatalog();
    }else render(!changedMarket);
    if(outdated||lostItem){
      closeSheet();
      toast('Состав или условия изменились. Проверь выбор заново.',true);
      return;
    }
    if(target?.key==='builder'&&target===current()){
      $('.ug-builder-preview',sheet).innerHTML=builderPreview(target.data.input,latest);
    }else if(target?.key==='stars'&&target===current()&&previous.payments===latest.payments&&previous.shop.debt===latest.shop.debt&&
       (!!$('#stars-amount',sheet)===!!(latest.payments&&canPay()&&!target.data.sent))){
      // Обновление баланса не должно сбивать ввод суммы, фокус и согласие.
      if(previous.shop.stars!==latest.shop.stars)$('#stars-balance',sheet).textContent=latest.shop.stars;
      updateWallet();
    }else if(refreshableSheet()&&(!(saleDialog()||itemDialog())||revised||previous.orders.day!==latest.orders.day)){
      current().data.loading=false;
      redrawSheet();
    }
    if(orders){
      // Подтверждение вчерашнего заказа и список ников уже устарели.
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
// Фиксируем только строки в видимой области. При сдвиге анимируем их
// содержимое, оставляя кнопку продажи и область касания на новом месте.
function rowPositions(){
  const rows=new Map();
  for(const node of main.querySelectorAll('#items .collection-row,.season-task')){
    const box=node.getBoundingClientRect();
    if(box.bottom<0||box.top>innerHeight)continue;
    const {name,edition,task}=node.dataset;
    rows.set(task||`${name}:${edition}`,{node,top:box.top});
  }
  return rows;
}
function motionStart(){
  if(reducedMotion()||document.hidden||inactive)return null;
  return {coins:view.coins,change:view.change,luck:view.luck,
    ready:taskRewards(view).rows.length,rows:['bonus','names'].includes(page)?rowPositions():null};
}
function motionFinish(before,{found=false,claimed=false}={}){
  if(!before||reducedMotion()||document.hidden||inactive)return;
  if(view.coins>before.coins||view.coins===before.coins&&view.change>before.change)
    $('#hud-wallet-amount',hud)?.classList.add('ug-paid');
  if(found)$('#nav [data-page=names] span')?.classList.add('ug-arrival');
  if(view.luck!==before.luck){
    for(const node of document.querySelectorAll('#hud-luck-value,.pf-equip b,#sheet[data-sheet=luck] .info-bar strong'))
      node.classList.add('ug-luck-change');
  }
  if(claimed||taskRewards(view).rows.length>before.ready){
    $('#nav [data-page=bonus] span')?.classList.add('ug-task-change');
    $('.season-heading h1',main)?.classList.add('ug-task-change');
  }
  if(before.rows?.size){
    const after=rowPositions();
    for(const [key,{node,top}] of after){
      const dy=before.rows.get(key)?.top-top;
      if(!dy)continue;
      node.style.setProperty('--shift',`${Math.max(-14,Math.min(14,dy))}px`);
      node.classList.add('ug-row-shift');
    }
  }
}
async function mutate(action,message,event='tap',{stay=false}={}) {
  if(busy())return;
  writing=true;
  document.body.classList.toggle('sending',!!view.online);
  try {
    const answer=await commit(action,view.revision);
    const before=motionStart();
    const changedMarket=applyView(answer.view);
    if(['sell','order'].includes(action.type))learn('sale');
    if(['equip','best'].includes(action.type))learn('luck');
    if(action.type==='income')learn('income');
    if(!stay)closeSheet();
    if(action.type==='sell'||action.type==='smelt')selection=null;
    if(action.type==='order'&&selection){
      selection.delete(action.name);
      if(!selection.size)selection=null;
    }
    render(!changedMarket);
    if(stay){
      for (const {data} of modals) if(data.item)data.item=findItem(data.item);
      redrawSheet();
    }
    motionFinish(before,{found:['buy','build','reroll'].includes(action.type),claimed:['claim','mission','badges','badge'].includes(action.type)});
    const text=message||answer.result?.message;
    if(text)toast(text,false,{receipt:['income','mission','claim','calendar'].includes(action.type)});
    tick(event);
    return answer.result;
  } finally {
    document.body.classList.remove('sending');
    writing=false;
    if(needsRefresh&&!sheet.open)syncView();
  }
}
async function collectTasks(button){
  if(page!=='bonus'||sheet.open||!button.isConnected||busy())return;
  const plan=taskRewards(view);
  if(!plan.rows.length)return;
  const finish=taskReceipt(main,button,plan.day);
  const before=motionStart();
  writing=true;
  button.disabled=true;
  button.setAttribute('aria-busy','true');
  document.body.classList.toggle('sending',!!view.online);
  let count=0,cash=0,xp=0;
  try{
    for(const q of plan.rows){
      // Набор фиксируем в момент клика. Для следующей команды берём
      // подтверждённую ревизию и заново проверяем доступность и лимит XP.
      if(inactive||document.hidden||Math.floor(gameNow()/86400000)!==plan.day||
        view.season.day!==plan.day)throw Error('Список заданий нужно обновить.');
      const check=taskRewards(view).rows.find(row=>row.action.type===q.action.type&&row.action.id===q.action.id);
      if(!check||check.cash!==q.cash||check.xp!==q.xp)throw Error('Состав наград изменился.');
      button.textContent=`Получаем ${count+1} из ${plan.rows.length}`;
      const answer=await commit(q.action,view.revision);
      applyView(answer.view);
      count++;cash+=q.cash;xp+=q.xp;
    }
  }catch(err){
    // Уже принятые действия не повторяем, в том числе при обрыве связи.
    needsRefresh=true;
    const partial=count?`Получено ${count} из ${plan.rows.length} · +${rub(cash)}. `:'';
    throw Object.assign(Error(partial+(err.message||'Проверь награды после обновления.')),{reconnect:err.reconnect,stale:err.stale});
  }finally{
    document.body.classList.remove('sending');
    writing=false;
    render(true);
    finish(cash,xp);
    motionFinish(before,{claimed:count>0});
    if(needsRefresh&&!sheet.open)syncView();
  }
  tick('reward');
}
function stopAuto() {
  if(!autoLeft)return;
  autoLeft=0;
  clearTimeout(autoTimer);
  const bar=$('.play-controls');
  if(!bar)return;
  const keyboard=$('[data-action=stop]:focus-visible',bar);
  bar.innerHTML=rollControls(view,0,busy());
  if(!busy())showRest();
  if(keyboard&&!busy())$('[data-action=auto]',bar)?.focus({preventScroll:true});
}
function lockUi(enabled) {
  hud.inert=enabled;
  navbar.inert=enabled;
  for(const node of main.querySelectorAll('.top-tools,.ug-options,.roll-footer,.guarantee,#stage,.ug-rhythm,.daily,.quest,.page-top'))node.inert=enabled;
}
let stopGlow;
function clearGlow(){
  stopGlow?.();
}
function celebrateResult(items) {
  const stage=$('#stage');
  if(!stage)return;
  const hosts=stage.querySelectorAll('.ug-result.ug-find,.ug-series-row');
  const group=[];
  hosts.forEach((host,i)=>{
    const item=items[i];
    if(hasSpotlight(item))group.push({host,item,compact:hosts.length>1});
  });
  if(!group.length)return;
  stage.style.setProperty('--roll-pace',rollTime(1));
  stage.classList.add('ug-celebrate');
  // На время редкой находки оставляем доступными карточку и навигацию.
  showingRare=protectedRoll(items);
  const hold=showingRare?[...main.querySelectorAll(
    '.play-controls :is(.roll-main:not(.fn-open-key),.ug-modes button,.roll-sale-state):enabled,#stage [data-action=sample]:enabled'
  )]:[];
  const restore=hold.find(button=>button.matches(':focus-visible'));
  for(const button of hold)button.disabled=true;
  stopGlow=playSky(group,0,rollTime(1120),()=>{
    const finished=showingRare;
    showingRare=false;
    for(const button of hold)button.disabled=false;
    stage.style.removeProperty('--roll-pace');
    stage.classList.remove('ug-celebrate');
    stage.querySelector('.arrived')?.classList.remove('arrived');
    stopGlow=null;
    if(finished&&!document.hidden&&!inactive&&page==='roll'){
      if(restore&&!sheet.open&&document.activeElement===document.body)restore.focus({preventScroll:true});
      if(needsRefresh&&!sheet.open)syncView();
    }
  });
}
function hide() {
  $('.ug-sasha',hud)?.remove();
  clearGlow();
  forgetPanel();
  stopAuto();
  controller?.abort();
}
function showDemo(){
  const stage=$('#stage');
  stage.dataset.state='sample';
  stage.innerHTML=demoResult(examples[demoIndex],demoIndex);
  $('.play-page').classList.add('ug-example');
  $('.play-controls').innerHTML=`
    <button class="control" data-action="examples" aria-label="Все примеры">${icon('cards',22)}</button>
    <button class="roll-main primary" data-action="sample" data-variant="${(demoIndex+1)%examples.length}">Следующий ${icon('right',19)}</button>
`;
  backButton(true);
}
// При статичном показе можно сразу изучать находку. Отсчёт относится
// только к следующему запуску и продолжается при переходе в другую вкладку.
function showRest(){
  clearTimeout(restTimer);
  const left=nextRoll-performance.now();
  const button=$('.play-controls [data-action=roll]',main);
  if(!button||autoLeft||demoIndex>=0)return;
  if(left<=0){
    if(button.hasAttribute('data-rest')){
      button.removeAttribute('data-rest');
      button.disabled=false;
      $('strong',button).textContent='Крутить';
      const auto=$('.play-controls [data-action=auto]',main);
      if(auto)auto.disabled=false;
    }
    return;
  }
  if(!button.hasAttribute('aria-description'))return;
  button.disabled=true;
  button.setAttribute('data-rest','');
  const auto=$('.play-controls [data-action=auto]',main);
  if(auto)auto.disabled=true;
  $('strong',button).textContent=`Через ${Math.ceil(left/1000)} с`;
  restTimer=setTimeout(showRest,Math.ceil(left>1000?left-1000:left)+1);
}
function announcePrize(result) {
  openSheet('prize',result);
  seenPrize(result.at).catch(report);
}
function announceEntry(prize) {
  if(prize)announcePrize(prize);
  else if(view.rolls>0 && newContest(view.community.week))openSheet('contest',{});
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
    // Сохраняем дату из ответа до анимации: refresh() может вернуть другой день.
    const last=answer.view.wheel.lastPrize;
    result=last?.day===answer.result.day && last.index===answer.result.index &&
      last.amount===answer.result.amount ? last : answer.result;
    tick('wheel');
    await wheel.spin(result.index,{reduced:reducedMotion(),fast:prefs.fast&&view.shop.fastUntil>gameNow(),signal});
  } catch(e) { if(!signal.aborted)report(e); }
  finally {
    controller=null; lockUi(false);
    render();
    if(result){
      if(!signal.aborted){tick('reward');if(prefs.haptic)haptic();}
      announcePrize(result);
    }
    if(needsRefresh&&!sheet.open)syncView();
  }
}
function startSeries(series,confirmed=false) {
  if(performance.now()<nextRoll||showingRare)return;
  const {runs,width,budget}=series;
  if(page!=='roll'||demoIndex>=0)go('roll');
  autoLeft=runs;
  autoWidth=width;
  autoBudget=budget;
  return spin(-1,confirmed?series:null);
}
async function spin(sample=-1,imperial=null) {
  if(busy()||showingRare)return;
  // Закрытие диалога может сразу прочитать новую ревизию из другой вкладки.
  // Списание допустимо только по снимку, на котором игрок видел предложение.
  const revision=view.revision;
  const demo=sample>=0;
  const count=spinCount(view);
  const fast=!demo&&prefs.fast&&view.shop.fastUntil>gameNow();
  const {units}=spinCost(view,count,gameNow());
  const keysBefore=view.journal.keys;
  const discoveriesBefore=view.mutationCounts;
  const manual=!demo&&!autoLeft&&!guide;
  const dustBefore=view.tree.dust;
  if(!demo){
    if(imperial && (imperial.revision!==revision || !view.imperial))
      throw Object.assign(Error('Гарантия мутации изменилась. Проверь крутку ещё раз.'),{stale:true});
    if(autoLeft && (count!==autoWidth || units>autoBudget)){
      stopAuto();
      closeSheet();
      return toast('Цена серии изменилась. Выбери новый лимит автокрутки.',true);
    }
    if(view.owned.length+count>view.capacity){stopAuto();return openSheet('space');}
    if(view.coins<units){stopAuto();return openSheet('balance');}
    if(performance.now()<nextRoll)return;
    if(view.imperial && !imperial){
      const quote={runs:autoLeft,budget:autoBudget,width:count,revision};
      stopAuto();
      return openSheet('imperial',quote);
    }
  }
  const keyboardSeries=autoLeft>0&&document.activeElement?.matches(
    ':is([data-action=start-auto],[data-action=imperial-spin],[data-action=stop]):focus-visible');
  const guided=!demo && guide==='start' && !autoLeft && count===1;
  const focusKey=guided && document.activeElement?.matches('[data-action=roll]:focus-visible');
  closeSheet();
  if(demo && page!=='roll')go('roll');
  demoIndex=-1;
  clearNotice();
  const stage=$('#stage');
  const prompt=$('.fn-note',main);
  if(guided && prompt){
    prompt.outerHTML=guideNote(1,'Смотрим, что выпадет…',true,'calm');
  }else if(prompt){
    prompt.remove();
    $('.play-page').classList.remove('fn-help');
  }
  $('.play-page').classList.toggle('ug-example',demo);
  controller=new AbortController();
  const {signal}=controller;
  lockUi(true);
  stage.setAttribute('aria-busy','true');
  clearGlow();
  stage.classList.remove('ug-celebrate');
  const before=demo?null:motionStart();
  let items=[],sold=0,featured=[],activeRoll;
  const started=performance.now();
  try {
    $('.play-controls').innerHTML=rollControls(view,autoLeft,true);
    if(keyboardSeries)$('.roll-main[data-action=stop]')?.focus({preventScroll:true});
    if(!reducedMotion()&&stage.animate){
      tick('start');
      // Первые шесть примеров показывают шесть классических темпов.
      // При повторном просмотре пример сохраняет свой ритм.
      activeRoll=beginRoll(stage,demo?1:count,{signal,fast,tick,light:prefs.classicRoll,
        variant:demo?(sample<6?sample:0):undefined});
    }
    if(demo){
      items=[examples[sample]];
    }else{
      const answer=await commit({type:'spin',count,autoSell:prefs.autoSell,maxCost:units},revision);
      nextRoll=started+spinInterval(fast);
      applyView(answer.view);
      if(autoLeft)autoBudget-=answer.result.cost?.units??units;
      items=answer.result.items;
      sold=answer.result.sold;
    }
    featured=highlights(items);
    if(items.length&&!signal.aborted&&activeRoll){
      hud.innerHTML=header(view);
      await activeRoll.settle(items);
    }
    if(!signal.aborted){
      if(featured.length){
        if(prefs.haptic)haptic();
        tick('rare');
      }
      $('#status').textContent=items.map(i=>`@${i.name}${mutationOf(i)?' · Мутация: '+mutationOf(i).label:''}`).join(', ');
    }
  } catch(e) { if(!signal.aborted)report(e); }
  finally {
    activeRoll?.stop();
    stage.removeAttribute('aria-busy');
    controller=null;lockUi(false);
    if(autoLeft>0)autoLeft--;
    const rare=items.some(i=>isDiscovery(i)||i.name.length<=5||i.traits?.length||gradeOf(i)>=1);
    if(rare || view.owned.length+count>view.capacity || view.coins<spinCost(view,count,gameNow()).units ||
      document.hidden||inactive||signal.aborted||count!==spinCount(view)||!items.length)autoLeft=0;
    const celebrate=items.some(hasSpotlight)&&!signal.aborted&&!reducedMotion()&&!document.hidden&&!inactive&&
      (demo||(items.length===view.last.length&&items.every((item,i)=>match(view.last[i],item))));
    const origin=items.length&&!signal.aborted&&!reducedMotion()
      ?Array.from(stage.querySelectorAll('.uc-grid .uc-name'),node=>node.getBoundingClientRect()):null;
    const returnAuto=!autoLeft&&!sheet.open&&!inactive&&!document.hidden&&
      (document.activeElement?.matches('[data-action=stop]:focus-visible')||
        (keyboardSeries&&document.activeElement===document.body));
    if(demo&&!signal.aborted)demoIndex=sample;
    if(guided && guide==='start' && items.length===1 && !signal.aborted &&
        view.last.length===1 && match(view.last[0],items[0])){
      const letter=items[0].name[0];
      guide=/^[a-z0-9]$/.test(letter)?letter:'';
    }
    render();
    if(focusKey && guide && !sheet.open && !inactive && !document.hidden)
      $(guide==='start'?'.roll-main':'.new-key',main)?.focus({preventScroll:true});
    if(returnAuto)$('.play-controls [data-action=auto]')?.focus({preventScroll:true});
    if(!signal.aborted&&items.length)
      motionFinish(before,{found:items.some(i=>view.owned.some(owned=>match(owned,i)))});
    if(celebrate&&!demo&&view.tree.dust>dustBefore){
      const earned=$('.ug-earned',main);
      if(earned){
        earned.textContent='+'+(view.tree.dust-dustBefore);
        earned.animate([{opacity:0,transform:'translateY(3px)'},{opacity:1,transform:'none',offset:.16},
          {opacity:1,offset:.77},{opacity:0}],{duration:rollTime(1200),easing:'ease-out'}).onfinish=()=>{earned.textContent='';};
      }
    }
    if(autoLeft)autoTimer=setTimeout(()=>spin().catch(report),
      Math.max(0,Math.ceil(nextRoll-performance.now()))+(fast?420:620));
    if(celebrate)celebrateResult(items);
    finishReveal(origin,fast);
    let newTheme;
    if(!demo&&items.length&&!signal.aborted&&keysBefore&&view.journal.keys) {
      const count=(keys,id)=>Object.keys(keys[id]||{}).length;
      const unlocked=themes.find(t=>t.set&&count(keysBefore,t.set)<t.goal&&themeAvailable(t,view));
      const hits=Object.keys(view.journal.keys).filter(id=>count(keysBefore,id)<count(view.journal.keys,id));
      if(hits.length){
        const keyButton=$('.new-key',main);
        if(keyButton&&!reducedMotion()&&!signal.aborted&&!document.hidden) {
          keyButton.animate([{transform:'scale(1)'},{transform:'scale(1.13)',color:'var(--accent)'},{transform:'scale(1)'}],
            {duration:rollTime(320),delay:rollTime(150),easing:'ease-out'});
        }
        if(unlocked&&!sheet.open&&!sold)newTheme=unlocked;
      }
    }
    if(sold)showReceipt(`Автопродажа · +${money(sold)}`);
    else if(newTheme){
      if(!manual||!sashaSays('theme',`Тема «${newTheme.label}» открыта!`))
        toast(`Открыта тема «${newTheme.label}». Бонусы → Клавиши.`);
    }else if(manual&&!signal.aborted&&page==='roll'&&discoveriesBefore&&
        items.length===view.last.length&&items.every((item,i)=>match(view.last[i],item))){
      const first=items.find(i=>mutationOf(i)&&discoveriesBefore[i.mutation]===0&&view.mutationCounts?.[i.mutation]>0);
      if(first)sashaSays('mutation:'+first.mutation,firstMutationLines[first.mutation]);
    }
    if(needsRefresh&&!sheet.open)syncView();
  }
}
function updateWallet() {
  const field=$('#stars-amount',sheet), target=current();
  if(!field||target?.key!=='stars'||target.pending)return;
  const info=topup(view,target.data,field.value);
  const {product,build}=target.data;
  const error=(product&&invalidOffer(view,product,gameNow()))||
    (build&&builderFull(view)&&'Сначала освободи место в коллекции.')||
    (!canPay()&&'Обнови Telegram, чтобы открыть счёт.')||info.error||'';
  $('#stars-error',sheet).textContent=error;
  field.setAttribute('aria-invalid',String(!!info.error));
  $('#stars-forecast',sheet).innerHTML=error?'':info.forecast;
  const button=$('[data-action=invoice]',sheet);
  button.textContent=info.caption||'Пополнить баланс';
  button.disabled=!!error||!$('#stars-terms',sheet).checked;
  return error?0:info.amount;
}
async function openPayment() {
  const target=current(), generation=sessionGeneration;
  if(target?.key!=='stars'||target.pending)return;
  if(invoiceOpen)throw Error('Сначала закрой открытый счёт в Telegram.');
  if(!view.online||!view.payments||!canPay())throw Error('Для оплаты нужен поддерживаемый клиент Telegram.');
  const field=$('#stars-amount',sheet);
  const amount=updateWallet();
  if(!amount)return;
  const consent=$('#stars-terms',sheet);
  if(!consent?.checked)throw Error('Прочитай и прими условия пополнения.');
  const relevant=()=>target===current()&&generation===sessionGeneration;
  const button=$('[data-action=invoice]',sheet);
  $('.inline-error',sheet).textContent='';
  $('.sheet-toast',sheet).classList.remove('visible');
  target.pending=true;
  button.disabled=field.disabled=consent.disabled=true;
  const release=()=>{
    target.pending=false;
    if(invoiceOpen===target)invoiceOpen=null;
    button.disabled=field.disabled=consent.disabled=false;
    if(relevant())updateWallet();
  };
  try{
    const link=await invoice(amount);
    if(!relevant())return release();
    if(target.data.product&&invalidOffer(view,target.data.product,gameNow()))return release();
    invoiceOpen=target;
    showInvoice(link,status=>{
      if(invoiceOpen!==target)return;
      release();
      if(generation!==sessionGeneration||status==='cancelled')return;
      if(status==='failed'){
        if(relevant())toast('Платёж не прошёл.',true);
        return;
      }
      // Поздний ответ не должен закрыть другой диалог. При необходимости
      // syncView отложит чтение баланса до возврата на основной экран.
      if(relevant()){
        target.data.sent=true;
        redrawSheet(0);
      }
      syncView();
    });
  }catch(error){
    release();
    if(relevant())throw error;
  }
}
async function shareGame(item,invite=false) {
  const mutation=mutationOf(item);
  const text=item?`Моя находка в юзерограме: @${item.name} · ${grades[gradeOf(item)].label}${mutation?' · Мутация «'+mutation.label+'»':''}.`:
    'Собирай со мной редкие игровые @ники в юзерограме!';
  const fallback=await share(text,invite?view.network.code:'');
  if(fallback){
    openSheet('share-link',fallback);
    $('#game-link',sheet).select();
  }
}
const dustQuote=(items,fusion)=>items.reduce((total,item)=>total+meltDust(gradeOf(item),fusion),0);
function confirmMelt(items,data) {
  const {expectedDust}=data;
  const fusion=view.events.fusion>gameNow();
  const actual=dustQuote(items,fusion);
  if(actual<expectedDust){
    // Условия изменились во время чтения. Сохраняем выбор, обновляем сумму
    // и заново запрашиваем подтверждение, включая галочку ценных выпусков.
    Object.assign(data,{expectedDust:actual,fusion,confirmed:false});
    redrawSheet();
    throw Error('Количество пыли уменьшилось. Fusion Time закончился. Проверь сумму и подтверди ещё раз.');
  }
  return mutate({type:'smelt',items:items.map(({name,edition})=>({name,edition})),
    confirm:true,expectedDust},'','reward');
}
async function handleClick(button) {
  const d=button.dataset;
  const a=d.action;
  if(a==='stop'){stopAuto();return;}
  if(a==='guide-skip' && guide && !sheet.open && main.contains(button))return skipGuide(button.matches(':focus-visible'));
  if(busy())return;
  if(a==='play-online')return enter();
  if(!view)return;
  if (autoLeft)stopAuto();
  if(d.page){tick('tap');go(d.page);return;}
  if(!a)return;
  if(a==='copy-support')return copySupportCode();
  if(a==='owner'||a.startsWith('owner-'))return ownerAction(a,d);
  const data=current()?.data||{};
  const i=data.item;
  const f=filters[page];
  const scope=data.scope ?? (data.bulk?data.items:current()?.key==='sell'?[i]:undefined);
  if(['orders','compare-orders','order-choose','order-review','confirm-order'].includes(a)&&newDay()){
    if(current()?.key!=='orders')openSheet('orders',{scope});
    return syncView();
  }
  if(['close','auto','mode','profile','odds','balance','luck','filters','detail','lot','sell','settings','themes','rules'].includes(a))tick('tap');
  switch(a) {
    case 'move-preview':{
      const target=current();
      const offer=await inspectDevice();
      if(target!==current())return;
      if(!offer?.cards)throw Error(offer?.claimed?'Эту коллекцию уже перенесли.':'Здесь нет старых ников. Для прежнего адреса отправь /restore боту.');
      return openSheet('move-names',offer);
    }
    case 'move-confirm':{
      if(current()?.key!=='move-names'||!view.online||!data.cards)return;
      const result=await mutate({type:'import-local',confirm:true,cards:data.cards},'','reward');
      if(result?.deviceMove)openSheet('move-result',result.deviceMove);
      return;
    }
    case 'move-result':if(view.deviceMove)return openSheet('move-result',view.deviceMove);return;
    case 'move-collection':closeSheet();go('names');return;
    case 'roll':
      if(guide&&guide!=='start')return;
      return spin();
    case 'roll-goal':{
      const journal=d.tab==='journal';
      if(journal)openSheet('journal');
      else if(d.tab==='wheel'){
        go('wheel');
        $('.wheel-page',main).classList.add('wheel-goal');
      }
      else {taskTab=d.tab;go('bonus');}
      const root=journal?sheet:main;
      const rows=d.tab==='wheel'?'.quest[data-task]':'article[data-task]';
      const row=[...root.querySelectorAll(rows)].find(el=>el.dataset.task===d.id);
      if(!row)return;
      const target=$('button:enabled',row)||row;
      if(target===row)row.tabIndex=-1;
      target.focus({preventScroll:true});
      const list=row.closest('.sheet-body,.scroll-box');
      if(list) {
        const r=row.getBoundingClientRect(),box=list.getBoundingClientRect();
        if(r.top<box.top||r.bottom>box.bottom)list.scrollTop+=r.top-box.top-(box.height-r.height)/2;
      }
      return;
    }
    case 'imperial-spin':
      if(current()?.key!=='imperial')return;
      return startSeries(data,true);
    case 'guide':
      if(current()?.key!=='profile')return;
      endGuide();
      openSheet('guide');
      return $('[data-action=guide-roll]',sheet).focus({preventScroll:true});
    case 'guide-roll':
      if(current()?.key!=='guide'||data.result)return;
      openSheet('guide',{result:true});
      return $('[data-action=guide-key]',sheet).focus({preventScroll:true});
    case 'guide-key':
      if(current()?.key!=='guide'||!data.result)return;
      return openSheet('keyboard',{guide:'example',letter:examples[0].name[0]});
    case 'keyboard':
      tick('tap');
      if(guide && guide===d.letter && button.matches('.new-key,.fn-open-key') && main.contains(button)){
        if(button.matches('.fn-open-key:focus-visible'))$('.new-key',main)?.focus({preventScroll:true});
        endGuide();
        return openSheet('keyboard',{guide:'first',letter:d.letter,set:'all'});
      }
      return openSheet('keyboard',{set:d.set||prefs.keySet,letter:d.letter||'',fromThemes:current()?.key==='themes'});
    case 'key-set':
      if(current()?.key==='keyboard'&&['all','short','mutated'].includes(d.set)){
        update({keySet:d.set});data.set=d.set;data.letter='';
        render(true);redrawSheet(0);tick('tap');
      }
      return;
    case 'key-letter':
      if(current()?.key==='keyboard'&&/^[a-z0-9]$/.test(d.letter)){
        data.letter=d.letter;redrawSheet();tick('tap');
      }
      return;
    case 'roll-bonuses':return openSheet(a,{compact:button.classList.contains('ug-compact-tools')});
    case 'builder':return openSheet(a,{input:buildDraft});
    case 'daily-bonus':case 'rarities':case 'series':
    case 'privacy':case 'profile-preview':case 'profile-progress':case 'titles':case 'sell-grades':return openSheet(a);
    case 'mutations':return openSheet(a,{id:d.id});
    case 'mutation-show':
      if(current()?.key==='mutations'&&mutations.some(m=>m.id===d.id)){
        learn('mutation');
        data.id=d.id;redrawSheet(0);
      }
      return;
    case 'mutation-items':
      if(current()?.key!=='mutations'||!mutations.some(m=>m.id===d.id))return;
      filters.names={...emptyFilter(),mutation:d.id};
      return go('names');
    case 'share-game':return shareGame();
    case 'share-card':return shareGame(findItem(d));
    case 'invite':return shareGame(null,true);
    case 'friends':case 'income':return mutate({type:a},'','coin',{stay:a==='friends'});
    case 'profile-title':case 'title':return mutate({type:'title',id:d.id},'','equip',{stay:true});
    case 'feed':case 'weekly':case 'network':case 'contest':case 'events':
      if((a==='weekly'||a==='contest')&&modals.at(-2)?.key===a)return back();
      if(a==='events'&&current()?.key==='contribute')return back();
      openSheet(a);
      if(view.online)return syncView();
      return;
    case 'feed-tab':data.tab=d.tab;redrawSheet(0);return;
    case 'feed-new':
      $('.sheet-body',sheet).scrollTop=0;
      $('.cm-tabs [aria-pressed=true]',sheet).focus({preventScroll:true});
      return readVisibleFeed();
    case 'contribute':return openSheet(a,{id:d.id});
    case 'event-confirm':{
      const amount=validateContribution(sheet,view,data.id);
      if(!amount)return;
      const result=await mutate({type:'contribute',id:data.id,amount},'','coin');
      if(result){openSheet('events');toast(result.message);}
      return;
    }
    case 'contest-claim':return mutate({type:'contest',week:Number(d.week)},'','reward',{stay:true});
    case 'shop-section':
      if(current()?.key==='builder')returnToBuilder=true;
      return d.offer?openRollOffer(d.offer):go('shop',false,d.section);
    case 'shop-buy':return openSheet('purchase',selectionQuote(view,d.sku));
    case 'shop-refresh':return go('shop',false,data.from?'energy':data.sku.startsWith('plus-')?'vip':shopSection);
    case 'confirm-purchase':
      if(current()?.key!=='purchase'||data.sku!==d.sku||!sheet.contains(button))return;
      if(invalidOffer(view,data,gameNow()))return redrawSheet(0);
      return mutate({type:'purchase',sku:d.sku},'','coin');
    case 'frame':return mutate({type:'frame',id:d.frame},'','equip');
    case 'stars':{
      const product=current()?.key==='purchase'?data:null;
      const build=current()?.key==='builder'?builderQuote(data.input):null;
      if((product&&invalidOffer(view,product,gameNow()))||(build&&builderFull(view)))return redrawSheet(0);
      openSheet('stars',{amount:Number(d.amount)||0,product,build:!!build,
        label:product?.label||(build?`@${build.name}`:''),cost:product?.cost??build?.stars});
      if(view.online)return syncView();
      return;
    }
    case 'invoice':return openPayment();
    case 'tasks-tab':{
      taskTab=d.tab;render(true);
      if(taskTab==='badges')$('.season-tabs',main).scrollIntoView({block:'start'});
      return;
    }
    case 'calendar':return mutate({type:a,day:view.season.day},'','reward');
    case 'claim-tasks':return collectTasks(button);
    case 'mission':return mutate({type:a,day:view.season.day,id:d.id},'','reward');
    case 'pass':return openSheet(a);
    case 'pass-scroll':return jumpPass(d.target);
    case 'pass-claim':return mutate({type:'pass',level:Number(d.level),vip:d.vip==='1',season:view.season.season},'','reward',{stay:true});
    case 'review-build':
      if(builderFull(view))return redrawSheet(0);
      return openSheet(a,builderQuote($('#build-name',sheet).value));
    case 'confirm-build':{
      const result=await mutate({type:'build',name:data.name,stars:data.stars},'','reward');
      if(result){buildDraft='';returnToBuilder=false;go('roll');}
      return;
    }
    case 'reroll':case 'melt':{
      const item=findItem(d);
      const expectedDust=a==='melt'?dustQuote([item],view.events.fusion>gameNow()):undefined;
      return openSheet(a,{type:a,item,expectedDust});
    }
    case 'furnace':return openSheet(a,{items:[]});
    case 'furnace-toggle':{
      const item=view.owned.find(item=>match(item,d));
      if(!item||!bulkEligible(item))return;
      const index=data.items.findIndex(r=>match(r,d));
      if(index===-1)data.items.push(item);else data.items.splice(index,1);
      redrawSheet();
      return;
    }
    case 'furnace-common':case 'furnace-clear':
      data.items=a==='furnace-clear'?[]:view.owned.filter(quickSale);
      redrawSheet();return;
    case 'furnace-review':{
      if(!data.items.length)return;
      const fusion=view.events.fusion>gameNow();
      const expectedDust=dustQuote(data.items,fusion);
      return openSheet(a,{items:data.items.slice(),expectedDust,fusion});
    }
    case 'furnace-confirm':{
      const {items}=data;
      if(items.some(r=>r.edition===1||valuable(r))&&!$('#furnace-risk',sheet)?.checked)
        throw Error('Подтверди закрытие оригиналов и ценных ников.');
      const skip=reducedMotion()||prefs.fast&&view.shop.fastUntil>gameNow();
      const result=await confirmMelt(items,data);
      if(result)openSheet('furnace-result',{items,dust:result.dust,skip});
      return;
    }
    case 'confirm-recycle':{
      if(data.type==='melt'){
        const result=await confirmMelt([i],data);
        if(result)toast(`Переплавлено · +${result.dust} пыли`);
        return;
      }
      const result=await mutate({type:data.type,name:i.name,edition:i.edition,confirm:true},'','reward');
      if(result?.items)openSheet('detail',{item:result.items[0]});
      return;
    }
    case 'collection-views':case 'collection-more':
      if(page==='names'&&!sheet.open&&!selection)openSheet(a);
      return;
    case 'sales-menu':
      if(page==='names'&&current()?.key==='collection-more'&&!selection&&f.tab===0)openSheet(a);
      return;
    case 'odds-format':
      if(current()?.key==='odds'){
        data.detailed=d.format==='detail';
        redrawSheet(0);
      }
      return;
    case 'spin-mode':{
      if(!['auto','mode'].includes(current()?.key)||!['auto','mode'].includes(d.mode))return;
      const keyboard=button.matches(':focus-visible');
      current().key=d.mode;
      redrawSheet(0);
      if(keyboard)$('[data-action=spin-mode][aria-pressed=true]',sheet)?.focus({preventScroll:true});
      return;
    }
    case 'auto-limit':
      if(current()?.key==='auto'&&[3,5,10,20].includes(Number(d.count))){
        data.runs=Number(d.count);
        redrawSheet();
      }
      return;
    case 'odds':
      return openSheet('odds',d.name?{issue:{name:d.name,edition:Number(d.edition)}}:{});
    case 'sale-settings':
      openSheet('auto');
      $('[data-key=autoSell]',sheet)?.scrollIntoView({block:'nearest'});
      return;
    case 'mode':case 'auto':case 'profile':case 'balance':case 'luck':case 'rules':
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
    case 'compare-orders':if(scope)return openSheet(a,{scope});return;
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
        if(!status)return toast(`Награды · +${money(result.reward)}`);
        status.textContent=`${badge?`«${badgeTitle(badge)}». `:''}Получено: +${money(result.reward)}`;
        status.scrollIntoView({block:'nearest'});
      }
      return;
    }
    case 'order-choose':return openSheet('orders',{id:d.id,day:view.orders.day,scope});
    case 'order-review':return openSheet('orders',{id:d.id,item:findItem(d),day:view.orders.day,scope});
    case 'confirm-order': {
      const result=await mutate({type:'order',id:data.id,day:data.day,name:i.name,edition:i.edition,confirmOriginal:true},'','coin');
      if(result)showReceipt(`Заказ выполнен · +${money(result.sold)}`);
      return;
    }
    case 'double-info':return openSheet('double-info');
    case 'tree-open':treeNode=d.id||null;return go('tree');
    case 'tree-node':treeNode=d.id;render(true);tick('tap');return;
    case 'skill':{
      const node=view.tree.nodes.find(n=>n.id===d.id);
      if(!node||node.locked||node.level===node.max)return;
      treeNode=d.id;
      const upgraded=await mutate({type:'skill',id:d.id,level:node.level,stage:view.tree.stage,
        ...(view.tree.stageCost!=null&&{cost:node.cost})},'','equip');
      if(!upgraded)return;
      if(prefs.haptic)haptic();
      if(view.tree.ready)toast('Дерево заполнено. Нажми на звезду в центре!');
      else if(view.tree.filled===view.tree.total-1)sashaSays('tree','Ещё один ромб!');
      return;
    }
    case 'ascend':return openSheet('ascend',{stage:view.tree.stage});
    case 'confirm-ascend':{
      treeNode=null;
      const gain=view.tree.luckGain;
      const result=await mutate({type:'ascend',stage:data.stage},'','reward');
      if(result){
        if(prefs.haptic)haptic();
        $('.tree-page')?.classList.add('new-stage');
        if(result.stage===2&&view.shop.treeMulti){
          openSheet('double-info');
          $('#status').textContent=`Этап 2 · +${money(result.reward)} · ×2 навсегда${view.tree.buyback?' · Выкуп +5%':''}${gain?` · Удача +${gain} п. п.`:''}`;
        }else showReceipt(`Этап ${result.stage} · +${money(result.reward)}${view.tree.buyback?` · Выкуп +${view.tree.buyback}%`:''}${gain?` · Удача +${gain} п. п.`:''}`);
      }
      return;
    }
    case 'privacy-done':case 'back':return back();
    case 'close':return closeSheet();
    case 'home':return go('roll');
    case 'storage':case 'sell-start':
      if(current()?.key==='builder')returnToBuilder=true;
      return go('names',true,'catalog',a==='sell-start'&&view.online);
    case 'list-item':{
      if(!listing||page!=='names'||sheet.open||!button.isConnected)return;
      const item=findItem(d);
      if(view.online&&bulkEligible(item))openSheet('sell-form',{item});
      return;
    }
    case 'quests':return go('bonus');
    case 'preview-frame':return openSheet('preview-frame',{id:d.frame});
    case 'speed':
      if(view.shop.fastUntil<=gameNow())return openRollOffer('fast');
      update({fast:!prefs.fast});render(true);tick('tap');return;
    case 'count':
      if(Number(d.count)>view.shop.multi)return openRollOffer(d.count);
      update({count:Number(d.count)});closeSheet();
      if(d.home)return go('roll');
      render(true);return;
    case 'start-auto':
      if(current()?.key!=='auto'||!button.isConnected||Number(d.count)!==(data.runs??3))return;
      return startSeries({runs:Number(d.count),width:Number(d.width),budget:Number(d.budget)});
    case 'toggle':
      if(d.key==='privacy')return mutate({type:'privacy',hidden:!view.hidden},'','tap',{stay:true});
      update({[d.key]:!prefs[d.key]});applyPrefs();redrawSheet();render(true);tick('tap');return;
    case 'first-detail':{
      const card=$('#stage .name-focus[data-action=detail]');
      if(page!=='roll'||!card||demoIndex>=0||!button.isConnected)return;
      learn('first');
      render(true);
      $('#stage .name-focus[data-action=detail]')?.focus({preventScroll:true});
      return openSheet('detail',{item:findItem(card.dataset)});
    }
    case 'dismiss-tip':{
      const target=button.nextElementSibling?.querySelector('button')||button.nextElementSibling;
      const keyboard=button.matches(':focus-visible');
      learn(d.tip);button.remove();
      if(keyboard)(target?.matches('button:enabled')?target:sheet.open?$('.close-x',sheet):$('[aria-current]',navbar))?.focus({preventScroll:true});
      return;
    }
    case 'theme':
      if(themeAvailable(themes.find(t=>t.id===d.theme),view)){
        update({theme:d.theme});render(true);redrawSheet();tick('equip');
      }
      return;
    case 'style':update({[d.key]:d.value});applyPrefs();redrawSheet();tick('tap');return;
    case 'fullscreen':fullscreen();return;
    case 'sample':return spin(Number(d.variant));
    case 'tab':{
      const index=Number(d.index);
      if(page==='names'){
        if(current()?.key!=='collection-views'||selection||![0,1,2].includes(index))return;
        saveNameTab();
        const saved=nameTabs.get(index);
        filters.names=saved?.filter||{...emptyFilter(),tab:index};
        closeSheet();
        render(false,saved);return;
      }
      selection=null;f.tab=index;f.limit=PAGE_SIZE;f.offset=0;
      if(f.tab===1)f.quick='';
      render();return;
    }
    case 'remove-filter':{
      if(!f||!['length','original','trait','mutation','sort','query','quick','minimum','maximum'].includes(d.key))return;
      const keyboard=button.matches(':focus-visible');
      Object.assign(f,{[d.key]:emptyFilter()[d.key],limit:PAGE_SIZE,offset:0});
      render(page==='names');revealMatches(keyboard);
      if(keyboard&&page==='market')($('.active-filters button',main)||$('.filter-toggle',main))?.focus();
      return;
    }
    case 'more':f.limit+=PAGE_SIZE;renderItems(true);return;
    case 'catalog-prev':case 'catalog-next':case 'catalog-retry':{
      retryingMarket=false;
      if(a!=='catalog-retry')f.offset=Math.max(0,f.offset+(a==='catalog-next'?PAGE_SIZE:-PAGE_SIZE));
      resetCatalog();requestCatalog(0,0,true);return;
    }
    case 'filters':return openSheet('filters',{market:page==='market'});
    case 'clear-mutation':Object.assign(f,{mutation:'',limit:PAGE_SIZE,offset:0});return render(true);
    case 'clear-filters':case 'clear-all':{
      const keyboard=button.matches(':focus-visible');
      closeSheet();filters[page]={...emptyFilter(),tab:f.tab,query:a==='clear-all'?'':f.query};render();
      if(keyboard)$('#search',main)?.focus();
      return;
    }
    case 'apply-filters': {
      const {minimum=0,maximum=0,error}=data.market?updateRange():{};
      if(error)return;
      Object.assign(f,{minimum,maximum,length:Number($('#f-length').value),sort:$('#f-sort').value,trait:$('#f-trait').value,mutation:$('#f-mutation').value,original:$('#f-original').checked,limit:PAGE_SIZE,offset:0});
      if(!data.market){
        f.quick=$('#f-quick',sheet)?.value||'';
        if(f.quick==='repeat')f.original=false;
      }
      const keyboard=button.matches(':focus-visible');
      closeSheet();render();revealMatches(keyboard);return;
    }
    case 'detail':case 'sell':case 'lot':
      if(a==='detail'&&page==='roll'&&button.closest('#stage')&&demoIndex<0){
        learn('first');
        $('#stage .first-tip')?.remove();
      }
      return openSheet(a,{item:findItem(d)});
    case 'sell-item':{
      if(sheet.open||!button.isConnected||selection||demoIndex>=0)return;
      const list=page==='names'&&f.tab===0?visibleItems(view,false,f):
        page==='roll'&&view.last.length>1?view.last:[];
      const item=list.find(i=>i.name===d.saleName&&i.edition===Number(d.saleEdition));
      if(!item||!bulkEligible(item))throw Error('Проверь ник в коллекции перед продажей.');
      if(button.classList.contains('is-instant')&&instantSale(item,view)&&!newDay())return sellRepeat(item);
      tick('tap');
      return openSheet('sell',{item});
    }
    case 'quick-sale':{
      const [item]=view.last;
      if(page!=='roll'||demoIndex>=0||view.last.length!==1||!match(item,d)||!quickSale(item))
        throw Error('Проверь ник в коллекции перед продажей.');
      if(!instantSale(item,view)||newDay())return openSheet('sell',{item});
      return sellRepeat(item);
    }
    case 'pin':case 'favorite':{
      const quick=a==='favorite'&&!sheet.open;
      if(quick&&(page!=='roll'||demoIndex>=0||!button.isConnected||!view.last.some(i=>match(i,d)&&i.mine&&!i.listed)))return;
      const saved=quick&&!findItem(d).favorite;
      await mutate({type:a,name:d.name,edition:Number(d.edition)},'','tap',{stay:sheet.open});
      if(quick)$('#status').textContent=saved?'Ник добавлен в избранное':'Ник убран из избранного';
      return;
    }
    case 'equip':return mutate({type:'equip',name:d.name,edition:Number(d.edition)},findItem(d).equipped?'Ник снят с удачи':'Ник применён для удачи','equip',{stay:sheet.open});
    case 'best':return mutate({type:'best'},'Выбраны лучшие ники','equip',{stay:true});
    case 'upgrade':return openSheet('upgrade',{upgrade:view.upgrades.find(u=>String(u.id)===d.id)});
    case 'confirm-upgrade':return mutate({type:'upgrade',id:data.upgrade.id},'Улучшение куплено','equip');
    case 'select':
      if(page!=='names')return;
      if(current()?.key==='sales-menu')closeSheet();
      selection=selection?null:new Set();f.tab=0;f.offset=0;render(true);return;
    case 'select-item': {
      const item=findItem(d);
      if(!selection||!bulkEligible(item))return;
      if(selection.has(d.name))selection.delete(d.name);
      else if(selection.size>=140)return toast('За один раз можно выбрать до 140 ников.');
      else selection.add(d.name);
      renderMulti();return;
    }
    case 'select-all':return selectMatching(bulkEligible);
    case 'select-only':return selectMatching(bulkEligible,true);
    case 'select-common':return selectMatching(ordinary);
    case 'select-none':selection.clear();renderMulti();return;
    case 'sell-series':
      if(page!=='roll'||demoIndex>=0||view.last.length<2||sheet.open)return;
      return offerSale(view.last.filter(item=>item.mine&&!item.closed));
    case 'sell-repeats':case 'sell-visible-common':
      if(page!=='names'||f.tab!==0||selection||current()?.key!=='sales-menu')return;
      return offerSale(visibleItems(view,false,f).filter(a==='sell-repeats'?quickSale:ordinary));
    case 'sell-all':return offerSale(visibleItems(view,false,f));
    case 'sell-grade':return offerSale(visibleItems(view,false,f).filter(i=>gradeOf(i)===Number(d.grade)));
    case 'sell-common':return offerSale((current()?.key==='sell-grades'?visibleItems(view,false,f):view.owned).filter(ordinary));
    case 'bulk-sale':{
      if(!selection||sheet.open)return;
      const items=view.owned.filter(item=>selection.has(item.name)&&bulkEligible(item));
      const found=visibleItems(view,false,f).filter(item=>selection.has(item.name)&&bulkEligible(item));
      if(found.length<items.length)return openSheet('sale-scope',{items,found});
      return offerSale(items);
    }
    case 'sale-found':case 'sale-everything':
      if(current()?.key==='sale-scope')return offerSale(a==='sale-found'?data.found:data.items);
      return;
    case 'review-risk':
      if(current()?.key!=='cashout')return;
      data.review=!data.review;data.confirmValuable=false;redrawSheet(0);
      $('#review-title',sheet)?.focus({preventScroll:true});return;
    case 'cashout-common':return offerSale(data.items.filter(ordinary),true);
    case 'confirm-sale':{
      const items=data.bulk?data.items:[i];
      if(!button.isConnected||data.review||!['cashout','sell'].includes(current()?.key)||!items.length||!sameOffer(items,view.owned))return;
      if(data.bulk&&items.some(valuable)&&!$('#sell-valuable',sheet)?.checked)return;
      const result=await mutate({type:'sell',items:items.map(({name,edition})=>({name,edition})),
        confirmOriginal:true,bulk:!!data.bulk,confirmValuable:!!$('#sell-valuable')?.checked},'','coin');
      if(result)showReceipt(`${data.bulk?'Продано: '+items.length:'Продано @'+i.name} · +${money(result.sold)}`);
      return;
    }
    case 'sell-form':case 'buy':return openSheet(a,{item:i});
    case 'post-lot': {
      const ask=inputPrice();
      if(!ask)throw Error('Укажи цену от 230 до 230 000 000 000 ₽.');
      await mutate({type:'list',name:i.name,edition:i.edition,ask},'Ник выставлен на рынок','equip');
      if(listing)go('market');
      return;
    }
    case 'cancel-lot':return mutate({type:'cancel',listingId:i.listingId},'Лот снят');
    case 'confirm-buy':return mutate({type:'buy',listingId:i.listingId,ask:i.ask},'Ник в коллекции','coin');
    case 'wheel-open':
      go('wheel');
      ($('[data-action=wheel]:enabled',main)||$('[data-action=last-prize]',main))?.focus({preventScroll:true});
      return;
    case 'wheel-start':
      if(current()?.key!=='wheel-info'||page!=='wheel'||!view.wheel.ready||view.wheel.day!==7)return;
      closeSheet();
      $('.wheel-page',main).classList.remove('wheel-goal');
      $('.scroll-box',main).scrollTop=0;
      return spinWheel();
    case 'wheel':return spinWheel();
    case 'last-prize':return announcePrize(view.wheel.lastPrize);
    case 'claim':{
      const q=view.quests.find(q=>q.id===d.id);
      if(q)return mutate({type:'claim',id:q.id},`Задание · +${money(q.reward)}`,'reward');
      return;
    }
  }
}
document.addEventListener('pointerdown',()=>sound.unlock(),{passive:true});
document.addEventListener('keydown',e=>{
  if(navbar.contains(e.target)&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
    const buttons=[...navbar.querySelectorAll('button:enabled')];
    const i=buttons.indexOf(e.target), n=buttons.length;
    const next={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[e.key];
    if(i>=0&&Number.isInteger(next)){
      e.preventDefault();
      buttons[next].focus({preventScroll:true});
      return;
    }
  }
  if(e.key==='Enter'&&!e.isComposing&&current()?.key==='owner'&&e.target.matches('#ow-code,#ow-name')){
    e.preventDefault();
    if(!e.repeat)$('[data-action=owner-preview]',sheet)?.click();
    return;
  }
  if(e.key==='Enter'&&!e.isComposing&&current()?.key==='owner'&&e.target.matches('#owner-value,#owner-edition')){
    e.preventDefault();
    $('[data-action=owner-search]',sheet)?.click();
    return;
  }
  if(e.key==='Escape'&&sheet.open&&saleDialog()&&!e.isComposing){
    e.preventDefault();
    if(!e.repeat)back();
    return;
  }
  if(e.key==='Escape'&&!sheet.open)back();
  if(e.key==='Enter'||e.key===' ')sound.unlock();
});
let lastRollClick=-Infinity;
let lastSaleTap;
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  // После продажи список сдвигается. Повторное касание в той же точке
  // не должно продать соседний ник или подтвердить только что открытый лист.
  if(e.detail>0&&button&&!button.disabled&&!busy()){
    const sale=['sell','sell-item','quick-sale','sell-visible-common','sell-series','confirm-sale','bulk-sale','sale-found','sale-everything','cashout-common'].includes(button.dataset.action);
    if(sale&&lastSaleTap&&e.timeStamp-lastSaleTap.at<300&&
       Math.hypot(e.clientX-lastSaleTap.x,e.clientY-lastSaleTap.y)<20)return;
    lastSaleTap=sale?{at:e.timeStamp,x:e.clientX,y:e.clientY}:null;
  }
  // При мгновенной выдаче мобильный браузер иногда адресует вторую часть
  // двойного касания уже новой кнопке. Не списываем второй заряд за этот жест.
  if(button?.dataset.action==='roll'&&e.detail>0&&!button.disabled&&!busy()){
    if(e.timeStamp-lastRollClick<165)return;
    lastRollClick=e.timeStamp;
  }
  if(button&&!button.disabled)handleClick(button).catch(report);
  if(e.target===sheet&&!busy()) {
    const r=sheet.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeSheet();
  }
});
document.addEventListener('input',e=>{
  if(current()?.key==='owner'&&current().data.tab==='recovery'){
    if(e.target.matches('#ow-code,#ow-name,#ow-mutation')){
      current().data.draft=recoveryInput();
      $('.inline-error',sheet).textContent='';
    }
    if(e.target.id==='ow-confirm')$('[data-action=owner-restore]',sheet).disabled=!e.target.checked;
  }
  if(e.target.id==='stars-amount'||e.target.id==='stars-terms')updateWallet();
  if(e.target.id==='contribution')validateContribution(sheet,view,current().data.id);
  if(e.target.id==='word-search')searchWord(e.target.value);
  if(e.target.id==='build-name'){
    buildDraft=current().data.input=e.target.value;
    $('.ug-builder-preview',sheet).innerHTML=builderPreview(e.target.value,view);
  }
  if(e.target.id==='sell-valuable'){
    current().data.confirmValuable=e.target.checked;
    if(current().data.review&&e.target.checked){
      current().data.review=false;
      redrawSheet(0);
      $('[data-action=review-risk]',sheet)?.focus({preventScroll:true});
    }else $('[data-action="confirm-sale"]',sheet).disabled=!e.target.checked;
  }
  if(e.target.id==='furnace-risk'){
    current().data.confirmed=e.target.checked;
    $('[data-action="furnace-confirm"]',sheet).disabled=!e.target.checked;
  }
  if(e.target.id==='price')$('.proceeds').innerHTML=inputPrice()?proceeds(inputPrice(),current().data.item.price):'Укажи целую сумму в игровых ₽';
  if(e.target.id==='f-min'||e.target.id==='f-max')updateRange();
  if(e.target.id==='f-quick'){
    $('#rare-help',sheet).hidden=e.target.value!=='rare';
    const original=$('#f-original',sheet);
    original.disabled=e.target.value==='repeat';
    if(original.disabled)original.checked=false;
  }
  if(e.target.id==='search'){
    Object.assign(filters[page],{query:e.target.value,limit:PAGE_SIZE,offset:0});
    renderItems();
  }
});
sheet.addEventListener('cancel',e=>{e.preventDefault();back();});
window.addEventListener('pagehide',hide);
systemMotion.addEventListener?.('change',()=>{
  document.body.classList.toggle('reduced',reducedMotion());
  if(systemMotion.matches)clearGlow();
  if(!view)return;
  if(systemMotion.matches && controller && !prefs.reduced)hide();
  if(sheet.open && ['settings','mode'].includes(current()?.key))redrawSheet();
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)hide();
  else if(view&&!inactive)syncView();
});
const openTelegram=`<a class="bot-link primary" href="${gameLink}" target="_blank" rel="noopener noreferrer">
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M2.6 10.1 20.8 3c1-.4 1.8.2 1.5 1.7L19 20.1c-.2 1-1 1.3-1.8.8L11 16.3l-2.9 2.8c-.3.3-.5.4-1 .4l.5-6.2 11-8.1c.5-.3.3-.6-.3-.3L5.1 12.5 2 11.6q-1.8-.6.6-1.5Z"/></svg>
  Открыть в Telegram</a>`;
function telegramGate(){
  const art=$('.ug-launch',main);
  main.innerHTML=`<section class="login-panel ug-world" aria-labelledby="gate-title">
    <span class="ug-world-badge">Общий мир</span><h1 id="gate-title">юзерограм</h1>
    <p>Открывай редкие ники, собирай коллекцию и торгуй с другими игроками.</p>
    ${openTelegram}<small>Прогресс привязан к твоему аккаунту Telegram.</small>
  </section>`;
  if(art)main.firstElementChild.prepend(art);
}
async function enter() {
  if(connecting)return;
  connecting=true;
  sessionGeneration++;
  clearTimeout(restTimer);
  delete app.dataset.pageId;
  buildDraft='';
  returnToBuilder=false;
  invoiceOpen=null;
  fetching=syncAgain=retryingMarket=false;
  resetCatalog();
  needsRefresh=false;
  clearNotice();
  closeSheet();stopAuto();wheel?.destroy();wheel=null;
  view=null;page='roll';selection=null;treeNode=null;demoIndex=-1;guide='';
  filters={market:emptyFilter(),names:emptyFilter()};
  nameTabs.clear();listing=false;previousNames=null;
  backButton(false);
  hud.replaceChildren();navbar.replaceChildren();
  if(!main.querySelector('.login-panel[role=status]'))main.innerHTML=`<section class="login-panel" role="status"><div class="ug-launch"><svg aria-hidden="true" viewBox="0 0 360 224" fill="none">
        <defs>
          <linearGradient id="face" x1=".2" y1="0" x2=".8" y2="1">
            <stop stop-color="#fff" stop-opacity=".42"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/>
          </linearGradient>
          <pattern id="screenDots" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#c9cad0" opacity=".28"/></pattern>
        </defs>
        <path d="M56 126C14 94 82 43 159 32c83-12 165 17 157 76s-75 87-168 76c-71-9-112-30-92-58Z" fill="url(#screenDots)"/>
        <g class="cap-back" transform="translate(52 94) rotate(-23 47 44)">
          <path d="M0 19Q1 8 15 7L76 4Q89 4 91 19L94 78Q94 91 81 93L13 97Q1 97 0 84Z" fill="#08090b" stroke="#08090b" stroke-width="8"/>
          <path d="M0 19Q1 8 15 7L76 4Q89 4 91 19L94 78Q94 91 81 93L13 97Q1 97 0 84Z" fill="#25272e" stroke="#686970"/>
          <rect y="1" width="89" height="80" rx="14" fill="#42454e" stroke="#898c91" stroke-width="1.5"/>
          <rect x="6" y="6" width="76" height="68" rx="11" fill="#33363e"/>
          <path d="M28 34q1-9 13-9 13 0 13 11v17m-1-14c-19-3-26 3-24 10 2 9 22 7 24-5" stroke="#f4f2eb" stroke-width="6" stroke-linecap="round"/>
        </g>
        <g class="cap-back" transform="translate(228 36) rotate(21 44 44)">
          <rect x="-3" y="1" width="91" height="94" rx="16" stroke="#08090b" stroke-width="7" fill="#898c89"/>
          <rect x="1" y="11" width="84" height="81" rx="13" fill="#a2a4a1"/>
          <rect x="-3" width="86" height="80" rx="14" fill="#e2e2da" stroke="#fffef4" stroke-width="2"/>
          <rect x="4" y="6" width="72" height="66" rx="10" fill="#f3f2e9"/>
          <path d="M26 30v-8h28L36 57" stroke="#25262a" stroke-linejoin="round" stroke-width="7" stroke-linecap="round"/>
        </g>
        <g class="cap-main">
          <g transform="translate(106 29) rotate(-10 78 79)">
            <path d="M0 27Q1 7 23 5L121 1Q141-1 148 20L158 132Q161 155 139 158L28 163Q6 164 5 144Z" fill="#0a0a0b" stroke="#0a0a0b" stroke-width="12"/>
            <path d="M0 27Q1 7 23 5L121 1Q141-1 148 20L158 132Q161 155 139 158L28 163Q6 164 5 144Z" fill="currentColor"/>
            <path d="M0 27Q1 7 23 5L121 1Q141-1 148 20L158 132Q161 155 139 158L28 163Q6 164 5 144Z" fill="#111308" opacity=".39"/>
            <path d="M9 123 143 114 154 146Q150 157 137 158L29 163Q13 163 9 154Z" fill="currentColor" opacity=".51"/>
            <rect width="146" height="137" rx="24" fill="currentColor" stroke="currentColor" stroke-width="2"/>
            <rect x="1" y="1" width="144" height="134" rx="23" stroke="url(#face)" stroke-width="3"/>
            <rect x="10" y="9" width="125" height="117" rx="18" fill="#151711" opacity=".11"/>
            <rect x="11" y="11" width="124" height="116" rx="18" fill="currentColor"/>
            <rect x="11" y="11" width="124" height="116" rx="18" fill="url(#face)" opacity=".55"/>
            <g stroke="#191b17" stroke-width="9.5" stroke-linecap="round">
              <ellipse cx="70" cy="69" rx="16" ry="18" transform="rotate(18 70 69)"/>
              <path d="m89 52-5 25c-2 17 24 11 26-9 2-23-14-37-35-37-24 0-42 17-44 39-2 27 23 46 50 38"/>
            </g>
            <path d="m24 149 31-1" stroke="#181a12" stroke-opacity=".35" stroke-width="4" stroke-linecap="round"/>
          </g>
        </g>
        <g stroke="currentColor" stroke-width="4" stroke-linecap="round">
          <path d="M78 40 65 26m8 31-18-6m41-22-3-12M292 160l17 4m-24 10 10 12"/>
        </g>
        <path d="M36 67q0 12 11 13-11 0-11 13 0-13-11-13 11-1 11-13m241 113q0 13 13 15-13 1-13 15-1-14-13-15 12-2 13-15" fill="#f6f6ed"/>
      </svg></div><h2>юзерограм</h2><p>Загружаем твою коллекцию…</p><div class="ug-progress" aria-hidden="true"></div></section>`;
  try {
    if(!launchData())return telegramGate();
    view=await connect();
    prev=refreshed=gameNow();
    day=Math.floor(prev/86400000);
    const prize=pendingPrize();
    if(showHint('guide')&&firstRoll()&&!prize)guide='start';
    render();
    announceEntry(prize);
  }catch(e){
    view=null;
    main.innerHTML=`<section class="login-panel"><div class="ug-launch"><svg aria-hidden="true" viewBox="0 0 360 224" fill="none">
        <defs>
          <linearGradient id="face" x1=".2" y1="0" x2=".8" y2="1">
            <stop stop-color="#fff" stop-opacity=".42"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/>
          </linearGradient>
          <pattern id="screenDots" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#c9cad0" opacity=".28"/></pattern>
        </defs>
        <path d="M56 126C14 94 82 43 159 32c83-12 165 17 157 76s-75 87-168 76c-71-9-112-30-92-58Z" fill="url(#screenDots)"/>
        <g class="cap-back" transform="translate(52 94) rotate(-23 47 44)">
          <path d="M0 19Q1 8 15 7L76 4Q89 4 91 19L94 78Q94 91 81 93L13 97Q1 97 0 84Z" fill="#08090b" stroke="#08090b" stroke-width="8"/>
          <path d="M0 19Q1 8 15 7L76 4Q89 4 91 19L94 78Q94 91 81 93L13 97Q1 97 0 84Z" fill="#25272e" stroke="#686970"/>
          <rect y="1" width="89" height="80" rx="14" fill="#42454e" stroke="#898c91" stroke-width="1.5"/>
          <rect x="6" y="6" width="76" height="68" rx="11" fill="#33363e"/>
          <path d="M28 34q1-9 13-9 13 0 13 11v17m-1-14c-19-3-26 3-24 10 2 9 22 7 24-5" stroke="#f4f2eb" stroke-width="6" stroke-linecap="round"/>
        </g>
        <g class="cap-back" transform="translate(228 36) rotate(21 44 44)">
          <rect x="-3" y="1" width="91" height="94" rx="16" stroke="#08090b" stroke-width="7" fill="#898c89"/>
          <rect x="1" y="11" width="84" height="81" rx="13" fill="#a2a4a1"/>
          <rect x="-3" width="86" height="80" rx="14" fill="#e2e2da" stroke="#fffef4" stroke-width="2"/>
          <rect x="4" y="6" width="72" height="66" rx="10" fill="#f3f2e9"/>
          <path d="M26 30v-8h28L36 57" stroke="#25262a" stroke-linejoin="round" stroke-width="7" stroke-linecap="round"/>
        </g>
        <g class="cap-main">
          <g transform="translate(106 29) rotate(-10 78 79)">
            <path d="M0 27Q1 7 23 5L121 1Q141-1 148 20L158 132Q161 155 139 158L28 163Q6 164 5 144Z" fill="#0a0a0b" stroke="#0a0a0b" stroke-width="12"/>
            <path d="M0 27Q1 7 23 5L121 1Q141-1 148 20L158 132Q161 155 139 158L28 163Q6 164 5 144Z" fill="currentColor"/>
            <path d="M0 27Q1 7 23 5L121 1Q141-1 148 20L158 132Q161 155 139 158L28 163Q6 164 5 144Z" fill="#111308" opacity=".39"/>
            <path d="M9 123 143 114 154 146Q150 157 137 158L29 163Q13 163 9 154Z" fill="currentColor" opacity=".51"/>
            <rect width="146" height="137" rx="24" fill="currentColor" stroke="currentColor" stroke-width="2"/>
            <rect x="1" y="1" width="144" height="134" rx="23" stroke="url(#face)" stroke-width="3"/>
            <rect x="10" y="9" width="125" height="117" rx="18" fill="#151711" opacity=".11"/>
            <rect x="11" y="11" width="124" height="116" rx="18" fill="currentColor"/>
            <rect x="11" y="11" width="124" height="116" rx="18" fill="url(#face)" opacity=".55"/>
            <g stroke="#191b17" stroke-width="9.5" stroke-linecap="round">
              <ellipse cx="70" cy="69" rx="16" ry="18" transform="rotate(18 70 69)"/>
              <path d="m89 52-5 25c-2 17 24 11 26-9 2-23-14-37-35-37-24 0-42 17-44 39-2 27 23 46 50 38"/>
            </g>
            <path d="m24 149 31-1" stroke="#181a12" stroke-opacity=".35" stroke-width="4" stroke-linecap="round"/>
          </g>
        </g>
        <g stroke="currentColor" stroke-width="4" stroke-linecap="round">
          <path d="M78 40 65 26m8 31-18-6m41-22-3-12M292 160l17 4m-24 10 10 12"/>
        </g>
        <path d="M36 67q0 12 11 13-11 0-11 13 0-13-11-13 11-1 11-13m241 113q0 13 13 15-13 1-13 15-1-14-13-15 12-2 13-15" fill="#f6f6ed"/>
      </svg></div><h2>Не удалось войти в общий мир</h2><p role="alert">${esc(e.code?e.message:'Повтори вход через Telegram. Твоя коллекция сохранена на сервере.')}</p>
      <button class="secondary" data-action="play-online">Повторить</button>
      ${openTelegram}</section>`;
  }finally{connecting=false;}
}
async function start() {
  setupTelegram(back,()=>{inactive=true;hide();},()=>{inactive=false;if(!document.hidden)syncView();},
    ()=>{if(!view&&!connecting&&$('.ug-world',main)&&launchData())enter().catch(report);});
  await enter();
  setInterval(()=>{
    if(!view||document.hidden||inactive||busy())return;
    const now=gameNow();
    if(view.owner&&!ownerAvailable(view,now)){
      if(current()?.key==='owner')endOwnerSession();
      else {
        delete view.owner;
        delete view.ownerUntil;
        delete view.ownerRecovery;
        if(current()?.key==='profile')redrawSheet();
      }
    }
    if(current()?.key==='owner'&&current().data.tab==='recovery'){
      const data=current().data.result?.data;
      if(data?.status==='ready'&&data.expires<=now){
        current().data.result.data={status:'expired'};
        redrawSheet(0);
      }
    }
    if(now<prev)refreshed=now;
    const nextDay=Math.floor(now/86400000);
    for (const clock of document.querySelectorAll('[data-until]')) {
      const ms=Number(clock.dataset.until)-now;
      clock.textContent=ms>0?countdown(ms):'Доступно';
    }
    for (const clock of document.querySelectorAll('[data-shop-until]'))clock.textContent=countdown(+clock.dataset.shopUntil-now);
    const active=current();
    const vipClock=$('[data-vip-end]',sheet);
    if(vipClock)updateVipForecast(vipClock,now);
    if(active?.key==='purchase'&&invalidOffer(view,active.data,now)&&!$('[data-action=shop-refresh]',sheet))redrawSheet(0);
    if(active?.key==='stars'&&active.data.product?.expires&&active.data.product.expires<=now&&
       $('[data-action=invoice]:enabled',sheet))updateWallet();
    for (const clock of document.querySelectorAll('[data-day-end]')) {
      const remaining=dayCountdown(Number(clock.dataset.dayEnd)-now);
      if(clock.textContent!==remaining)clock.textContent=remaining;
    }
    if(current()?.key==='balance' && view.coins<100 && view.freeAt<=now){
      const free=$('[data-action="free-mode"][hidden]',sheet);
      if(free){
        free.hidden=false;
        $('[data-action="quests"]',sheet)?.classList.replace('primary','secondary');
      }
    }
    const expires=[view.wheel.boostUntil,view.freeAt,view.energy.nextAt,
      view.shop.luckUntil,view.shop.fastUntil,view.shop.multiUntil,view.shop.vipUntil,view.shop.plusUntil,
      ...view.community.events.map(e=>e.until)];
    const live=sheet.open?liveSheet():page==='community'||page==='market'||(page==='roll'&&demoIndex<0&&!autoLeft);
    if(view.online && view.serverNow>refreshed)refreshed=view.serverNow;
    const interval=view.online&&live?30_000:!sheet.open&&page==='names'&&view.passive.perHour?60_000:0;
    if(nextDay!==day || expires.some(t=>t&&t<=now&&t>prev) ||
       (interval&&now-refreshed>=interval&&!fetching&&!selection&&!$('input:focus')&&!deferSync())){
      day=nextDay;refreshed=now;syncView();
    }
    prev=now;
  },1000);
}
start().catch(e=>{
  main.innerHTML=`<section class="empty"><h2>Не удалось открыть игру</h2><p>${esc(e.message)}</p><button class="primary">Повторить</button></section>`;
  $('button',main).onclick=()=>location.reload();
});
