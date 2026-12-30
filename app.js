import { icon, escape as esc, countdown, money } from './icons.js';
import { header, nav, playPage, bonusPage, rollControls, demoResult, spinCount, instantSale } from './pages.js';
import { listPage, listItems, visibleItems, bulkEligible, ordinary, multiFooter, pagination } from './inventory.js';
import { PAGE_SIZE, filtered, query, quickSale, valuable } from './catalog.js';
import { treePage } from './tree-ui.js';
import { wordLookup } from './journal-ui.js';
import { connect, commit, refresh, pendingPrize, seenPrize, memoryOnly, storageWarning, subscribe, prefs, update, learn, needsDatabaseSync, sync, gameNow, loadCatalog, markNewsRead, newContest, seenContest, invoice, inspect, reducedMotion, systemMotion, hasLocalSave, newsUnread, deviceOffer, inspectDevice } from './local.js';
import { sheetContent, proceeds, examples, themes, wheelPrizes } from './sheets.js';
import { setupTelegram, backButton, haptic, fullscreen, share, showInvoice, canPay } from './telegram.js';
import { createWheel } from './wheel.js';
import { createSound } from './sound.js';
import { playRoll } from './motion.js';
import { playCardRoll } from './cards.js';
import { highlights, isDiscovery } from './discovery.js';
import { playSky } from './spectacle.js';
import { mutationOf, mutations } from './mutations.js';
import { collectionPage, collectionItems } from './collection.js';
import { tasksPage, dayCountdown, taskRewards } from './season-ui.js';
import { communityPage } from './community-ui.js';
import { shopPage } from './shop-ui.js';
import { spinCost } from './energy.js';
import { meltDust } from './rewards.js';
import { gradeOf, grades } from './editions.js';
import { builderQuote } from './builder.js';
import { builderPreview } from './extras-ui.js';
import { UNIT, rub } from './currency.js';
import { ownerAvailable, ownerQuery } from './owner-ui.js';
import { rejectPhoto } from './network.js';

const $ = (selector,root=document)=>root.querySelector(selector);
const app=$('#app'), main=$('#content'), hud=$('#hud'), navbar=$('#nav'), sheet=$('#sheet');
const notice=$('#notice');
const sound=createSound();
sound.setEnabled(prefs.sound);
const tick=event=>sound.play(event);
const emptyFilter=()=>({query:'',sort:'new',quick:'',trait:'',mutation:'',original:false,length:0,minimum:0,maximum:0,tab:0,limit:PAGE_SIZE,offset:0});
let filters={market:emptyFilter(),names:emptyFilter()};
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
let autoBudget=0,autoWidth=1,inactive=false;
let demoIndex=-1;
let shopSection='catalog',taskTab='day',shopScroll=0,invoiceOpen=null;
let treeNode=null, fetching=false, syncAgain=false, connecting=false;
let catalog=null, catalogTimer, catalogGeneration=0, sessionGeneration=0, retryingMarket=false;
let day,prev,refreshed;
const current=()=>modals.at(-1);
const liveSheet=()=>['rankings','trades','feed','weekly','contest','events','network'].includes(current()?.key)||
  (current()?.key==='stars'&&view.online&&!current().pending);
// Эти окна можно перерисовать при смене дня и истечении усилений.
// Для них не нужен постоянный опрос сервера, как для ленты.
const refreshableSheet=()=>liveSheet()||['daily-bonus','odds','luck','pass','mode'].includes(current()?.key);
const newDay=()=>view.orders.day!==Math.floor(gameNow()/86400000);
const expiredOrders=()=>current()?.key==='orders' && newDay();
const busy=()=>writing||!!controller||connecting;
const deferSync=()=>busy()||(sheet.open&&!expiredOrders()&&!refreshableSheet());
const match=(i,r)=>i.name===r.name && i.edition===Number(r.edition);
const findItem=r=>{
  const found=[...(catalog?.items||[]),...view.owned,...view.market,...view.last,...view.history].find(i=>match(i,r));
  if(!found)throw Error('Данные о нике устарели. Обнови список.');
  return found;
};
function clearNotice(){
  clearTimeout(noticeTimer);
  notice.classList.remove('visible');
  if(notice.parentNode===hud)$('#status').after(notice);
  $('.sheet-toast',sheet)?.classList.remove('visible');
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
const showReceipt=text=>toast(text,false,{receipt:true});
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
  document.body.classList.toggle('reduced',reducedMotion());
  sound.setEnabled(prefs.sound);
}
function drawHud() {
  const focusedPage=navbar.contains(document.activeElement)?document.activeElement.dataset.page:null;
  const receipt=notice.parentNode===hud;
  hud.innerHTML=header(view);
  if(receipt)hud.prepend(notice);
  navbar.innerHTML=nav(page,view);
  if(focusedPage)navbar.querySelector(`[data-page="${focusedPage}"]`)?.focus({preventScroll:true});
  backButton(sheet.open || page!=='roll' || demoIndex>=0);
}
function render(keepScroll=false) {
  const segment=main.querySelector(':is(.segments,.season-tabs) button:focus-visible');
  const restore=app.dataset.pageId===page&&!sheet.open&&keyboardTarget(main);
  clearGlow();
  const scroll=keepScroll?$('.scroll-box',main)?.scrollTop||0:0;
  const expanded=keepScroll?[...main.querySelectorAll('details')].map(e=>e.open):[];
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
  else if(page==='bonus')main.innerHTML=tasksPage(view,taskTab,gameNow());
  else if(page==='shop')main.innerHTML=shopPage(view,shopSection);
  else if(page==='community')main.innerHTML=communityPage(view);
  else if(page==='wheel'){
    main.innerHTML=bonusPage(view);
    wheel=createWheel($('#wheel-host'),wheelPrizes(view),{tick,index:view.wheel.lastPrize?.index});
  } else if(page==='tree') {
    main.innerHTML=treePage(view,treeNode);
  } else {
    main.innerHTML=page==='names'?collectionPage(view,filters.names,selection):listPage(view,true,filters.market,null);
    requestCatalog(0,scroll);
  }
  if(expanded.length)main.querySelectorAll('details').forEach((e,i)=>{if(expanded[i])e.open=true;});
  if(scroll && $('.scroll-box',main)) $('.scroll-box',main).scrollTop=scroll;
  if(segment)main.querySelector('.segments .chosen,.season-tabs [aria-pressed=true]')?.focus({preventScroll:true});
  else if(restore)(restore()||$('.ug-receipt',main)||$('[aria-current]',navbar))?.focus({preventScroll:true});
}
function resetCatalog() {
  clearTimeout(catalogTimer);
  catalogGeneration++;
  catalog=null;
}
// Любой ответ с профилем может включать изменения чужих лотов.
// Нельзя использовать смещение старого списка после смены его состава.
function applyView(next) {
  const reset=filters.market.offset>0 && view?.marketRevision!==next.marketRevision;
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
  const show=data=>{
    if(market)retryingMarket=false;
    catalog=data;
    f.offset=data.offset;
    list.innerHTML=market?listItems(view,true,f,null,data):collectionItems(view,f,null,data);
    list.removeAttribute('aria-busy');
    controls.innerHTML=pagination(data);
    scroller.scrollTop=scroll;
  };
  if(!force && !f.offset && !filtered(f) && !query(f) && f.sort==='new' && !(market && f.tab)){
    show({source,items:view[source],total,offset:0,marketRevision:view.marketRevision});
    return;
  }
  list.setAttribute('aria-busy','true');
  list.replaceChildren();
  controls.textContent='Загружаем ники…';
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
  const list=$('#items'),scroller=$('.scroll-box',main);
  // В коллекции поиск прокручивается вместе с никами. При вводе
  // оставляем поле на экране и место под ним для результатов и кнопки продажи.
  const search=page==='names'&&$('#search',main);
  const scroll=keep?scroller.scrollTop:search?
    Math.max(0,scroller.scrollTop+search.getBoundingClientRect().top-scroller.getBoundingClientRect().top-8):0;
  list.innerHTML=page==='names'?collectionItems(view,filters.names,selection):listItems(view,true,filters.market,null);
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
  const active=$('.quick-filters button:focus-visible',box);
  const start=(active||first).getBoundingClientRect().top-top-4;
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
function selectMatching(predicate) {
  const matches=visibleItems(view,false,filters.names).filter(predicate);
  selection=new Set(matches.slice(0,140).map(item=>item.name));
  if(matches.length>140)toast('За один раз можно выбрать до 140 ников.');
  renderMulti();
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
function go(next,reset=false,section='catalog') {
  if(busy()) return;
  if(notice.parentNode===hud)clearNotice();
  stopAuto();
  closeSheet();
  demoIndex=-1;
  if(page==='shop'&&shopSection==='catalog')shopScroll=$('.scroll-box',main)?.scrollTop||0;
  const restore=page==='shop'&&shopSection!=='catalog'&&next==='shop'&&section==='catalog';
  if(next==='shop')shopSection=section;
  page=next;
  retryingMarket=false;
  selection=null;
  if(reset && filters[page])filters[page]=emptyFilter();
  // Пока читается первый большой снимок из другой вкладки, старый JSON
  // уже может быть заменён указателем. Рисуем подтверждённое представление.
  const pending=needsDatabaseSync();
  if(!pending)applyView(refresh());
  render();
  if(restore)$('.scroll-box',main).scrollTop=shopScroll;
  if((pending&&!fetching) || (view.online && ['market','community','names','bonus','shop'].includes(next)))syncView();
}
// При обновлении разметки возвращаем фокус только на ту же команду и тот же объект.
function keyboardTarget(root){
  const active=document.activeElement;
  if(!root.contains(active)||!active.matches('button:focus-visible'))return;
  const attrs=Object.entries(active.dataset);
  if(!attrs.length)return;
  return ()=>[...root.querySelectorAll('button:enabled')].find(button=>
    attrs.every(([name,value])=>button.dataset[name]===value)&&button.getClientRects().length);
}
let returnToPage;
function openSheet(key,data={},push=true,scroll=0) {
  const [title,content,footer='']=sheetContent(key,data,view,filters[page]);
  const wasOpen=sheet.open;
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
  sheet.innerHTML=`<div class="sheet-heading">${modals.length>1?`<button data-action="back" aria-label="Назад">${icon('left')}</button>`:''}
    <h2 id="sheet-title">${esc(title)}</h2><button class="close-x" data-action="close" aria-label="Закрыть">${icon('close',22)}</button></div>
    <div class="sheet-body">${content}<p role="alert" class="inline-error"></p></div>${footer}<div class="sheet-toast" role="status"></div>`;
  if(!wasOpen)sheet.showModal();
  else if(focused||current()?.restoreFocus){
    const target=push?null:(current().restoreFocus||focused)?.();
    (target||$('.sheet-heading [data-action=back]',sheet)||$('.close-x',sheet))?.focus({preventScroll:true});
    delete current().restoreFocus;
  }
  if(key==='contest')seenContest(view.community.week);
  if(key==='furnace-result')data.skip=true;
  $('.sheet-body',sheet).scrollTop=scroll;
  if(key==='pass'&&push)jumpPass('current');
  backButton(true);
}
function jumpPass(target) {
  const list=$('.pass-list',sheet);
  if(!list)return;
  const row=$('.season-current',list);
  if(target==='end')list.scrollTop=list.scrollHeight;
  else if(row)list.scrollTop+=row.getBoundingClientRect().top-list.getBoundingClientRect().top;
}
function redrawSheet(scroll=$('.sheet-body',sheet)?.scrollTop||0) {
  if(!current())return;
  const same=sheet.dataset.sheet===current().key;
  const expanded=same?[...sheet.querySelectorAll('details')].map(e=>e.open):[];
  const passTop=$('.pass-list',sheet)?.scrollTop;
  openSheet(current().key,current().data,false,scroll);
  if(same){
    sheet.querySelectorAll('details').forEach((e,i)=>{if(expanded[i])e.open=true;});
    $('.sheet-body',sheet).scrollTop=scroll;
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
  forgetPanel();
  if(current()?.key==='profile')redrawSheet();
  toast('Для доступа к панели заново открой игру из Telegram.',true);
}
async function openOwner(tab,query) {
  if(!ownerAvailable(view,gameNow()))return endOwnerSession();
  if(inactive||document.hidden)return;
  cancelInspection();
  const data={tab,query,loading:!!query};
  if(current()?.key==='owner'){
    current().data=data;
    redrawSheet(0);
  }else openSheet('owner',data);
  if(!query)return;
  const request=ownerRequest=new AbortController();
  const timeout=setTimeout(()=>request.abort(),9000);
  try{
    data.result=await inspect(query,request.signal);
  }catch(e){
    if(request!==ownerRequest)return;
    if(e.code==='unauthorized')return endOwnerSession();
    data.error=e.code==='rate'?'Слишком много запросов. Повтори через секунду.':
      'Свежих данных нет. Проверь соединение и нажми «Обновить».';
  }finally{clearTimeout(timeout);}
  if(request!==ownerRequest||current()?.data!==data)return;
  ownerRequest=null;
  if(inactive||document.hidden)return forgetPanel();
  if(!ownerAvailable(view,gameNow()))return endOwnerSession();
  data.loading=false;
  redrawSheet(0);
}
function ownerAction(a,d) {
  if(a==='owner'){
    if(current()?.key==='profile')return openOwner('overview',{operation:'overview'});
    return;
  }
  if(current()?.key!=='owner')return;
  const {tab,query}=current().data;
  if(a==='owner-tab')return openOwner(d.tab,['nickname','player'].includes(d.tab)?null:ownerQuery(d.tab));
  if(a==='owner-lot')return openOwner('market',ownerQuery('market',d.lot));
  if(a==='owner-issue')return openOwner('nickname',ownerQuery('nickname',d.name,d.edition));
  if(a==='owner-refresh'&&query)return openOwner(tab,query);
  if(a==='owner-search'){
    const filter=ownerQuery(tab,$('#owner-value',sheet).value,$('#owner-edition',sheet)?.value);
    return openOwner(tab,filter);
  }
}
function closeSheet() {
  if(!sheet.open)return;
  cancelInspection();
  sheet.close();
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
  } else if(page==='shop'&&shopSection!=='catalog')go('shop');
  else if(page==='tree'||page==='wheel')go('bonus');
  else if(page==='market')go('names');
  else if(page!=='roll'||demoIndex>=0)go('roll');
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
    if(generation!==sessionGeneration||!view||previous.online!==view.online)return;
    if(!previous.online && previous!==view){syncAgain=true;return;}
    if(deferSync()){needsRefresh=true;return;}
    if(refreshableSheet() && target!==current()){syncAgain=true;return;}
    if(latest.revision<view.revision)return;
    const orders=expiredOrders()?current().data:null;
    if(selection){
      const available=new Map(latest.owned.filter(bulkEligible).map(i=>[i.name,i.edition]));
      selection=new Set(view.owned.filter(i=>selection.has(i.name)&&available.get(i.name)===i.edition).map(i=>i.name));
    }
    const changedMarket=applyView(latest);
    const search=document.activeElement?.id==='search'?$('#search'):null;
    const cursor=search?.selectionStart;
    render(!changedMarket);
    if(target?.key==='stars'&&target===current()&&previous.payments===latest.payments&&previous.shop.debt===latest.shop.debt){
      // Обновление баланса не должно сбивать ввод суммы, фокус и согласие.
      if(previous.shop.stars!==latest.shop.stars)$('#stars-balance',sheet).textContent=latest.shop.stars;
    }else if(refreshableSheet()){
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
    motionFinish(before,{claimed:count>0});
    if(needsRefresh&&!sheet.open)syncView();
  }
  tick('reward');
  showReceipt(`За задания · +${rub(cash)}${xp?` · +${xp} XP`:''}`);
}
function stopAuto() {
  if(!autoLeft)return;
  autoLeft=0;
  clearTimeout(autoTimer);
  const bar=$('.play-controls');
  if(!bar)return;
  const keyboard=$('[data-action=stop]:focus-visible',bar);
  bar.innerHTML=rollControls(view,0,busy());
  if(keyboard&&!busy())$('[data-action=auto]',bar)?.focus({preventScroll:true});
}
function lockUi(enabled) {
  hud.inert=enabled;
  navbar.inert=enabled;
  for(const node of main.querySelectorAll('.top-tools,.roll-footer,.guarantee,#stage,.daily,.quest,.page-top'))node.inert=enabled;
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
    if(isDiscovery(item))group.push({host,item,compact:hosts.length>1});
  });
  if(!group.length)return;
  stage.classList.add('ug-celebrate');
  stopGlow=playSky(group,0,1120,()=>{
    stage.classList.remove('ug-celebrate');
    stage.querySelector('.arrived')?.classList.remove('arrived');
    stopGlow=null;
  });
}
function hide() {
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
    <button class="control" data-action="home" aria-label="Вернуться в игру">${icon('close',22)}</button>`;
  backButton(true);
}
function finishReveal(origin) {
  const plate=$('#stage .name-focus');
  if(!plate||!origin?.width||!origin.height)return;
  const end=plate.getBoundingClientRect();
  if(!end.width)return;
  plate.style.setProperty('--offset',`${origin.top-end.top+(origin.height-end.height)/2}px`);
  plate.style.setProperty('--zoom',String(Math.max(.68,Math.min(1.14,origin.width/end.width))));
  plate.parentElement.classList.add('arrived');
}
async function refreshAfterSpin(){
  if(view.online||(!needsRefresh&&!needsDatabaseSync()))return;
  needsRefresh=false;
  try{
    const latest=await sync();
    if(latest.revision>=view.revision)applyView(latest);
  }catch(error){
    // При недоступной базе не продолжаем автоматически расходовать заряды.
    stopAuto();
    report(error);
  }
}
function announcePrize(result) {
  openSheet('prize',result);
  seenPrize(result.at).catch(report);
}
function announceEntry(contest=true) {
  const prize=pendingPrize();
  if(prize)announcePrize(prize);
  else if(view.online && deviceOffer()?.cards)openSheet('move-names',deviceOffer());
  else if(contest && (view.online||!memoryOnly()&&!storageWarning()) && newContest(view.community.week))
    openSheet('contest',{localSave:view.online&&newsUnread()&&hasLocalSave()});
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
    await refreshAfterSpin();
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
  const {runs,width,budget}=series;
  if(page!=='roll'||demoIndex>=0)go('roll');
  autoLeft=runs;
  autoWidth=width;
  autoBudget=budget;
  return spin(-1,confirmed?series:null);
}
async function spin(sample=-1,imperial=null) {
  if(busy())return;
  // Закрытие диалога может сразу прочитать новую ревизию из другой вкладки.
  // Списание допустимо только по снимку, на котором игрок видел предложение.
  const revision=view.revision;
  const demo=sample>=0;
  const count=spinCount(view);
  const fast=!demo&&prefs.fast&&view.shop.fastUntil>gameNow();
  const {units}=spinCost(view,count,gameNow());
  const dustBefore=view.tree.dust;
  if(!demo){
    if(imperial && (imperial.revision!==revision || !view.imperial))
      throw Object.assign(Error('Гарантия Imperial изменилась. Проверь крутку ещё раз.'),{stale:true});
    if(autoLeft && (count!==autoWidth || units>autoBudget)){
      stopAuto();
      closeSheet();
      return toast('Цена серии изменилась. Выбери новый лимит автокрутки.',true);
    }
    if(view.owned.length+count>view.capacity){stopAuto();return openSheet('space');}
    if(view.coins<units){stopAuto();return openSheet('balance');}
    if(view.imperial && !imperial){
      const quote={runs:autoLeft,budget:autoBudget,width:count,revision};
      stopAuto();
      return openSheet('imperial',quote);
    }
  }
  const keyboardSeries=autoLeft>0&&document.activeElement?.matches(
    ':is([data-action=start-auto],[data-action=imperial-spin],[data-action=stop]):focus-visible');
  closeSheet();
  if(demo && page!=='roll')go('roll');
  demoIndex=-1;
  clearNotice();
  const stage=$('#stage');
  $('.play-page').classList.toggle('ug-example',demo);
  controller=new AbortController();
  const {signal}=controller;
  lockUi(true);
  // Пока сервер принимает ход оставляем прежнюю карточку на месте. Не
  // запускать барабан, вспышки или звук, пока неизвестен итоговый выпуск.
  stage.setAttribute('aria-busy','true');
  clearGlow();
  stage.classList.remove('ug-celebrate');
  // «Стоп» доступен уже во время запроса. Не заменяем эту кнопку при
  // переходе к анимации: на ней может оставаться клавиатурный фокус.
  if(autoLeft){
    $('.play-controls').innerHTML=rollControls(view,autoLeft,true);
    if(keyboardSeries)$('.roll-main[data-action=stop]')?.focus({preventScroll:true});
  }
  const pending = autoLeft?null:setTimeout(()=>{
    if (!signal.aborted && stage.isConnected && stage.hasAttribute('aria-busy')) {
      $('.play-controls').innerHTML=rollControls(view,autoLeft,true);
    }
  },350);
  const before=demo?null:motionStart();
  let items=[],sold=0,featured=[];
  try {
    if(demo){
      items=[examples[sample]];
      $('.top-tools').insertAdjacentHTML('beforeend','<small class="example-label">Пример</small>');
    }else{
      const answer=await commit({type:'spin',count,autoSell:prefs.autoSell,maxCost:units},revision);
      applyView(answer.view);
      if(autoLeft)autoBudget-=answer.result.cost?.units??units;
      items=answer.result.items;
      sold=answer.result.sold;
    }
    clearTimeout(pending);
    stage.removeAttribute('aria-busy');
    featured=highlights(items);
    // В барабанах видна вся серия в исходном порядке. Редкость влияет
    // на оформление остановки, но не на набор знаков и его скорость.
    if(items.length&&!signal.aborted&&!reducedMotion()){
      stage.replaceChildren();
      stage.dataset.state='rolling';
      hud.innerHTML=header(view);
      if(!autoLeft)$('.play-controls').innerHTML=rollControls(view,0,true);
      tick('start');
      const animate=demo||prefs.classicRoll?playRoll:playCardRoll;
      // В галерее «Повторить» воспроизводит ту же сцену. Для одного и двух
      // знаков сохраняются их собственные паузы из playRoll.
      const variant=demo && items[0].name.length>2 ? (sample<6 ? sample : 0) : undefined;
      await animate(stage,items,{variant,fast,reduced:false,signal,tick});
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
    clearTimeout(pending);
    stage.removeAttribute('aria-busy');
    await refreshAfterSpin();
    controller=null;lockUi(false);
    if(autoLeft>0)autoLeft--;
    const rare=items.some(i=>isDiscovery(i)||i.name.length<=5||i.traits?.length||gradeOf(i)>=1);
    if(rare || view.owned.length+count>view.capacity || view.coins<spinCost(view,count,gameNow()).units ||
      document.hidden||inactive||signal.aborted||count!==spinCount(view)||!items.length)autoLeft=0;
    const celebrate=featured.length>0&&!signal.aborted&&!reducedMotion()&&!document.hidden&&!inactive&&
      (demo||(items.length===view.last.length&&items.every((item,i)=>match(view.last[i],item))));
    const origin=celebrate&&items.length===1
      ?$('.ug-roll-plate',stage)?.getBoundingClientRect():null;
    const returnAuto=!autoLeft&&!sheet.open&&!inactive&&!document.hidden&&
      (document.activeElement?.matches('[data-action=stop]:focus-visible')||
        (keyboardSeries&&document.activeElement===document.body));
    render();
    if(returnAuto)$('.play-controls [data-action=auto]')?.focus({preventScroll:true});
    if(!signal.aborted&&items.length)
      motionFinish(before,{found:items.some(i=>view.owned.some(owned=>match(owned,i)))});
    if(celebrate&&!demo && view.tree.dust>dustBefore){
      const dust=$('.dust-quick');
      if(dust){
        dust.dataset.gained='+'+(view.tree.dust-dustBefore);
        dust.classList.add('earned');
      }
    }
    if(demo&&!signal.aborted){demoIndex=sample;showDemo();}
    else if(autoLeft) autoTimer=setTimeout(()=>spin().catch(report),fast?520:1100);
    if(celebrate)celebrateResult(items);
    finishReveal(origin);
    if(sold)showReceipt(`Автопродажа · +${money(sold)}`);
    if(needsRefresh&&!sheet.open)syncView();
  }
}
async function openPayment() {
  const target=current(), generation=sessionGeneration;
  if(target?.key!=='stars'||target.pending)return;
  if(invoiceOpen)throw Error('Сначала закрой открытый счёт в Telegram.');
  if(!view.online||!view.payments||!canPay())throw Error('Для оплаты нужен поддерживаемый клиент Telegram.');
  const field=$('#stars-amount',sheet);
  const raw=field.value.trim();
  if(!/^(?:\d{1,4}|1[ \u00a0\u202f]\d{3})$/.test(raw))throw Error('Укажи от 1 до 1 499 звёзд.');
  const amount=Number(raw.replace(/\s/g,''));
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
  };
  try{
    const link=await invoice(amount);
    if(!relevant())return release();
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
        closeSheet();
        toast('Проверяем зачисление. Баланс обновится после подтверждения.');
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
  const text=item?`Моя находка в Юзерограме: @${item.name} · ${grades[gradeOf(item)].label}${item.design?' · '+item.design:''}${mutation?' · Мутация «'+mutation.label+'»':''}.`:
    'Собирай со мной редкие игровые @ники в Юзерограме!';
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
  if(busy())return;
  if(a==='play-offline')return enter(true);
  if(a==='play-online')return enter(false);
  if(!view)return;
  if (autoLeft)stopAuto();
  if(d.page){tick('tap');go(d.page);return;}
  if(!a)return;
  if(a==='owner'||a.startsWith('owner-'))return ownerAction(a,d);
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
    case 'roll':return spin();
    case 'imperial-spin':
      if(current()?.key!=='imperial')return;
      return startSeries(data,true);
    case 'daily-bonus':case 'rarities':case 'series':
    case 'builder':case 'profile-preview':case 'profile-progress':case 'titles':case 'sell-grades':return openSheet(a);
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
      if(a==='events'&&current()?.key==='contribute')return back();
      openSheet(a);
      if(view.online)return syncView();
      return;
    case 'feed-tab':data.tab=d.tab;redrawSheet(0);return;
    case 'contribute':return openSheet(a,{id:d.id});
    case 'event-confirm':{
      const raw=$('#contribution',sheet).value.trim().replace(/[ \u00a0\u202f]/g,'');
      if(!/^[1-9]\d{0,8}$/.test(raw))throw Error('Введи целую сумму больше нуля.');
      const result=await mutate({type:'contribute',id:data.id,amount:Number(raw)},'','coin');
      if(result){openSheet('events');toast(result.message);}
      return;
    }
    case 'contest-claim':return mutate({type:'contest',week:Number(d.week)},'','reward',{stay:true});
    case 'shop-section':return go('shop',false,d.section);
    case 'shop-buy':return openSheet('purchase',{sku:d.sku});
    case 'confirm-purchase':return mutate({type:'purchase',sku:d.sku},'','coin');
    case 'frame':return mutate({type:'frame',id:d.frame},'','equip');
    case 'stars':
      openSheet('stars',{amount:Number(d.amount)||0});
      if(view.online)return syncView();
      return;
    case 'invoice':return openPayment();
    case 'tasks-tab':taskTab=d.tab;render(true);return;
    case 'calendar':return mutate({type:a,day:view.season.day},'','reward');
    case 'claim-tasks':return collectTasks(button);
    case 'mission':return mutate({type:a,day:view.season.day,id:d.id},'','reward');
    case 'pass':return openSheet(a);
    case 'pass-scroll':return jumpPass(d.target);
    case 'pass-claim':return mutate({type:'pass',level:Number(d.level),vip:d.vip==='1',season:view.season.season},'','reward',{stay:true});
    case 'review-build':return openSheet(a,builderQuote($('#build-name',sheet).value));
    case 'confirm-build':{
      const result=await mutate({type:'build',name:data.name,stars:data.stars},'','reward');
      if(result)go('roll');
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
    case 'collection-more':case 'sales-menu':
      if(page==='names'&&!sheet.open && (a==='collection-more'||(!selection&&f.tab===0)))openSheet(a);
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
        if(!status)return toast(`Награды · +${money(result.reward)}`);
        status.textContent=`${badge?`«${badge.title}». `:''}Получено: +${money(result.reward)}`;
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
        showReceipt(`Этап ${result.stage} · +${money(result.reward)}`);
      }
      return;
    }
    case 'back':return back();
    case 'close':return closeSheet();
    case 'home':return go('roll');
    case 'storage':case 'sell-start':go('names',true);if(a==='sell-start')toast('Выбери ник → Продать → На рынок');return;
    case 'quests':return go('bonus');
    case 'count':
      if(Number(d.count)>view.shop.multi)return go('shop',false,'energy');
      update({count:Number(d.count)});closeSheet();render(true);return;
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
    case 'theme':update({theme:d.theme});render(true);redrawSheet();return;
    case 'style':update({[d.key]:d.value});applyPrefs();redrawSheet();tick('tap');return;
    case 'fullscreen':fullscreen();return;
    case 'sample':return spin(Number(d.variant));
    case 'tab':selection=null;f.tab=Number(d.index);f.limit=PAGE_SIZE;f.offset=0;if(f.tab===1)f.quick='';render();return;
    case 'quick-filter':
      if(page!=='names'||f.tab===1||!['all','price','rare','repeat'].includes(d.quick))return;
      f.quick=d.quick==='all'?'':d.quick;
      if(f.quick==='price')f.sort='new';
      if(f.quick==='repeat')f.original=false;
      f.limit=PAGE_SIZE;f.offset=0;
      render(true);revealMatches();return;
    case 'remove-filter':{
      if(page!=='names'||!['length','original','trait','mutation','sort','query','quick'].includes(d.key))return;
      const keyboard=button.matches(':focus-visible');
      Object.assign(f,{[d.key]:emptyFilter()[d.key],limit:PAGE_SIZE,offset:0});
      render(true);revealMatches(keyboard);return;
    }
    case 'more':f.limit+=PAGE_SIZE;renderItems(true);return;
    case 'catalog-prev':case 'catalog-next':case 'catalog-retry':{
      retryingMarket=false;
      if(a!=='catalog-retry')f.offset=Math.max(0,f.offset+(a==='catalog-next'?PAGE_SIZE:-PAGE_SIZE));
      resetCatalog();requestCatalog(0,0,true);return;
    }
    case 'filters':return openSheet('filters',{market:page==='market'});
    case 'clear-mutation':Object.assign(f,{mutation:'',limit:PAGE_SIZE,offset:0});return render(true);
    case 'clear-filters':closeSheet();filters[page]={...emptyFilter(),tab:f.tab};render();return;
    case 'apply-filters': {
      const minimum=data.market?inputPrice('#f-min'):0,maximum=data.market?inputPrice('#f-max'):0;
        if(data.market && ((!minimum && $('#f-min').value.trim()) || (!maximum && $('#f-max').value.trim())))
          throw Error('Укажи цену от 230 до 230 000 000 000 ₽ или оставь поле пустым.');
      if(maximum&&minimum>maximum)throw Error('Минимальная цена выше максимальной.');
      Object.assign(f,{minimum,maximum,length:Number($('#f-length').value),sort:$('#f-sort').value,trait:$('#f-trait').value,mutation:$('#f-mutation').value,original:$('#f-original').checked,limit:PAGE_SIZE,offset:0});
      if((f.quick==='price'&&f.sort!=='new')||(f.quick==='repeat'&&f.original))f.quick='';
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
    case 'pin':case 'favorite':return mutate({type:a,name:d.name,edition:Number(d.edition)},'','tap',{stay:true});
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
    case 'bulk-sale':return offerSale(view.owned.filter(item=>selection.has(item.name)));
    case 'cashout-common':return offerSale(data.items.filter(ordinary),true);
    case 'confirm-sale':{
      const items=data.bulk?data.items:[i];
      if(!items.length||items.some(item=>!item||!bulkEligible(item)))return;
      const result=await mutate({type:'sell',items:items.map(({name,edition})=>({name,edition})),
        confirmOriginal:true,bulk:!!data.bulk,confirmValuable:!!$('#sell-valuable')?.checked},'','coin');
      if(result)showReceipt(`${data.bulk?'Продано: '+items.length:'Продано @'+i.name} · +${money(result.sold)}`);
      return;
    }
    case 'sell-form':case 'buy':return openSheet(a,{item:i});
    case 'post-lot': {
      const ask=inputPrice();
      if(!ask)throw Error('Укажи цену от 230 до 230 000 000 000 ₽.');
      return mutate({type:'list',name:i.name,edition:i.edition,ask},'Ник выставлен на рынок','equip');
    }
    case 'cancel-lot':return mutate({type:'cancel',listingId:i.listingId},'Лот снят');
    case 'confirm-buy':return mutate({type:'buy',listingId:i.listingId,ask:i.ask},'Ник в коллекции','coin');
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
  if(e.key==='Enter'&&!e.isComposing&&current()?.key==='owner'&&e.target.matches('#owner-value,#owner-edition')){
    e.preventDefault();
    $('[data-action=owner-search]',sheet)?.click();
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
    const sale=['sell','sell-item','quick-sale','sell-visible-common','sell-series','confirm-sale'].includes(button.dataset.action);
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
  if(e.target.id==='word-search')searchWord(e.target.value);
  if(e.target.id==='build-name'){
    current().data.input=e.target.value;
    $('.ug-builder-preview',sheet).innerHTML=builderPreview(e.target.value,view);
  }
  if(e.target.id==='sell-valuable'){
    current().data.confirmValuable=e.target.checked;
    $('[data-action="confirm-sale"]',sheet).disabled=!e.target.checked;
  }
  if(e.target.id==='furnace-risk'){
    current().data.confirmed=e.target.checked;
    $('[data-action="furnace-confirm"]',sheet).disabled=!e.target.checked;
  }
  if(e.target.id==='price')$('.proceeds').innerHTML=inputPrice()?proceeds(inputPrice(),current().data.item.price):'Укажи целую сумму в игровых ₽';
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
async function enter(device=false) {
  if(connecting)return;
  connecting=true;
  sessionGeneration++;
  fetching=syncAgain=retryingMarket=false;
  resetCatalog();
  needsRefresh=false;
  clearNotice();
  closeSheet();stopAuto();wheel?.destroy();wheel=null;
  view=null;page='roll';selection=null;treeNode=null;demoIndex=-1;
  filters={market:emptyFilter(),names:emptyFilter()};
  backButton(false);
  hud.replaceChildren();navbar.replaceChildren();
  main.innerHTML=`<section class="login-panel" role="status"><img src="assets/mark.webp?v=2.4.5" alt=""><h2>Юзерограм</h2><p>Загружаем твою коллекцию…</p></section>`;
  try {
    view=await connect(device);
    // У миров разные часы. Остаток ожидания LIVE прежней сессии не переносим.
    prev=refreshed=gameNow();
    day=Math.floor(prev/86400000);
    render();
    announceEntry(!device);
    if(!view.online&&memoryOnly())toast('Хранилище недоступно. Прогресс до закрытия страницы.',true);
    if(!view.online&&storageWarning())toast(storageWarning(),true);
  }catch(e){
    view=null;
    main.innerHTML=`<section class="login-panel"><img src="assets/mark.webp?v=2.4.5" alt=""><h2>Не удалось открыть игру</h2><p>${esc(e.message)}</p>
      <button class="primary" data-action="${device?'play-offline':'play-online'}">Повторить</button>
      ${!device&&e.reconnect?'<button class="secondary" data-action="play-offline">Играть на устройстве</button><small>У местной игры отдельное сохранение.</small>':''}</section>`;
  }finally{connecting=false;}
}
async function start() {
  setupTelegram(back,()=>{inactive=true;hide();},()=>{inactive=false;if(!document.hidden)syncView();});
  subscribe(syncView);
  await enter();
  setInterval(()=>{
    if(!view||document.hidden||inactive||busy())return;
    const now=gameNow();
    if(view.owner&&!ownerAvailable(view,now)){
      if(current()?.key==='owner')endOwnerSession();
      else {
        delete view.owner;
        delete view.ownerUntil;
        if(current()?.key==='profile')redrawSheet();
      }
    }
    if(now<prev)refreshed=now;
    const nextDay=Math.floor(now/86400000);
    for (const clock of document.querySelectorAll('[data-until]')) {
      const ms=Number(clock.dataset.until)-now;
      clock.textContent=ms>0?countdown(ms):'Доступно';
    }
    for (const clock of document.querySelectorAll('[data-shop-until]'))clock.textContent=countdown(+clock.dataset.shopUntil-now);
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
