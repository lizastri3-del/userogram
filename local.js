import { act, createGame, ensurePlayer, getView, getCatalog, rank, telegramLabel, deviceCutoff, deviceCard, validDeviceCards } from './engine.js';
import { PAGE_SIZE } from './catalog.js';
import { launchData, apiAddress, onlineSession } from './network.js';
import { releases } from './releases.js';
import { offers } from './shop.js';

// Только выбранные владельцем ники передаются отдельно от местного мира.
const ROOT = 'userogram:playtest:1:';
const KEY = ROOT + 'world';
const MOVED = ROOT + 'moved-names-v1';
// До первой большой записи формат остаётся совместимым с 1.x. Затем
// полный снимок и ревизия живут в одной транзакции IndexedDB.
const LARGE = 1_000_000;
const POINTER = 'indexeddb:';
let databaseRaw = null;
let databaseSignal = null;
let databaseDirty = false;
const pointer = mark => POINTER+mark.revision+':'+mark.prizes;
const player = 'me';
const fallback = new Map();
const temporary = new Map();
const TEMP = 'temporary:';
const FULL = 'Нет места для сохранения. Освободи память устройства и повтори действие.';
const LOCK_ERROR = 'Не удалось сохранить действие. Закрой другие вкладки игры и повтори.';
const DATABASE_ERROR = 'Не удалось открыть сохранённую коллекцию. Разреши хранение данных сайта и повтори вход.';
let volatile = false;
let worldWriteFailed = false;
try {
  localStorage.setItem(ROOT+'probe','1');
  localStorage.removeItem(ROOT+'probe');
} catch {
  // При исчерпанной квоте старый мир и настройки могут оставаться доступными.
  try { volatile = localStorage.getItem(KEY) === null; }
  catch { volatile = true; }
  if (!volatile) worldWriteFailed = true;
}
function load(k) {
  if (k.startsWith(TEMP)) return temporary.get(k);
  if (!volatile) return localStorage.getItem(k);
  if (k===KEY || fallback.has(k)) return fallback.get(k);
  // Временный мир может использовать ранее сохранённые настройки.
  try { return localStorage.getItem(k); } catch { return undefined; }
}
function save(k, value) {
  if (k.startsWith(TEMP)) { temporary.set(k,value); return; }
  if (volatile) { fallback.set(k,value); return; }
  try {
    localStorage.setItem(k,value);
    if (k === KEY) worldWriteFailed = false;
  } catch {
    // Успешная запись небольшой настройки не гарантирует места для мира.
    if (k === KEY) worldWriteFailed = true;
    throw Object.assign(new Error(FULL),{storage:true});
  }
}
function stale() {
  return Object.assign(new Error('Игра изменилась в другой вкладке. Проверь данные ещё раз.'),{stale:true});
}
// Даже под Web Lock localStorage другой вкладки может отставать.
// Показ приза меняет prizes без увеличения игровой ревизии.
const stamp=data=>({revision:data.revision,prizes:JSON.stringify(data.prizes)});
const incomeStarts=new Map();
const incomeKey=(id,p)=>ROOT+'income-start:'+id+':'+p.createdAt;
// Для коллекций 1.x дата начала дохода подтверждается той же транзакцией,
// что и первая загрузка. Даже при полной квоте localStorage дата не теряется.
function migrateIncome(state,previous) {
  const p=state?.players[player];
  if(!p?.owned?.length||p.income)return;
  const key=incomeKey(player,p),now=Date.now();
  const at=[previous?.[key],incomeStarts.get(key),Number(load(key))]
    .find(t=>Number.isSafeInteger(t)&&t>0&&t<=now)??now;
  incomeStarts.set(key,at);
  return {[key]:at};
}
// Если вкладку закрыли до oncomplete/onabort, полная запись иногда на шаг
// впереди отметки. При новом входе допускаем только движение вперёд:
// одно действие или снятие одной уже показанной награды.
function interruptedWrite(last,data) {
  if(!data || !Number.isSafeInteger(last.revision) || !Number.isSafeInteger(data.revision))return false;
  if(data.revision===last.revision+1)return true;
  if(data.revision!==last.revision)return false;
  const before=JSON.parse(last.prizes);
  const removed=Object.keys(before).filter(id=>!Object.hasOwn(data.prizes,id));
  if(removed.length!==1)return false;
  delete before[removed[0]];
  return JSON.stringify(before)===stamp(data).prizes;
}
function indexedExclusive(fn,initial) {
  return new Promise((resolve,reject)=>{
    let request;
    let done=false;
    const fail=()=>{
      if(done)return;
      done=true;
      clearTimeout(timer);
      reject(Object.assign(new Error(LOCK_ERROR),{storage:true}));
    };
    const timer=setTimeout(fail,6000);
    try {request=indexedDB.open(KEY+':lock',1);}
    catch {return fail();}
    request.onerror=request.onblocked=fail;
    request.onupgradeneeded=()=>{
      // Простой просмотр не создаёт базу рядом со старым JSON.
      if(initial==='preview')request.transaction.abort();
      else request.result.createObjectStore('writes');
    };
    request.onsuccess=()=>{
      const db=request.result;
      try {
        if(done)return;
        const tx=db.transaction('writes',initial==='preview'?'readonly':'readwrite');
        const store=tx.objectStore('writes');
        const get=store.get(0);
        let result, failure, undo, snapshot, signal, wroteSnapshot=false;
        tx.onabort=()=>{
          // Успех put ещё не означает, что транзакция завершилась. Пока
          // исходная вкладка жива, возвращаем точную строку до действия.
          if(undo){
            try { undo(); }
            catch {
              worldWriteFailed=true;
              failure=Object.assign(new Error('Не удалось проверить сохранение. Перезапусти игру.'),{stale:true});
            }
          }
          if(failure)reject(failure);
          else if(tx.error?.name==='QuotaExceededError'){
            worldWriteFailed=true;
            reject(new Error(FULL));
          }
          else fail();
        };
        tx.oncomplete=()=>{
          if(snapshot){
            databaseRaw=snapshot;
            databaseSignal=signal;
            databaseDirty=false;
            worldWriteFailed=false;
            // Сначала зафиксирован весь мир. Только теперь можно заменить старый
            // JSON небольшим уведомлением для остальных вкладок. После сбоя
            // между этими шагами приоритет всё равно у записи из базы.
            try {
              // При чтении восстанавливаем пропущенную публикацию, не затирая
              // уведомление о более поздней записи другой вкладки.
              if(wroteSnapshot || !localStorage.getItem(KEY)?.startsWith(POINTER))
                localStorage.setItem(KEY,signal);
            } catch {}
          }
          resolve(result);
        };
        get.onsuccess=()=>{
          if(done)return;
          clearTimeout(timer);
          try {
            const last=get.result;
            if(initial==='preview'){
              // Читаем последнюю подтверждённую запись без смены активного
              // профиля, восстановления поверх сохранения или записи таймеров.
              const data=read(last?.raw??load(KEY));
              if(last && (!data || last.revision!==data.revision || last.prizes!==stamp(data).prizes) &&
                 (last.raw||!interruptedWrite(last,data)))
                throw stale();
              result=fn(data);
              return;
            }
            // Даже если fn отклонит действие как stale и транзакция прервётся,
            // старый JSON уже нельзя считать источником данных.
            if(last?.raw){
              signal=pointer(last);
              if(signal!==databaseSignal)databaseDirty=true;
            } else if(databaseRaw || databaseDirty)throw stale();
            const previous=last?.raw??load(KEY),data=read(previous);
            // Импорт без отметки разрешён только при подключении.
            if(!last && !initial)throw stale();
            const mismatch=last && (!data || last.revision!==data.revision || last.prizes!==stamp(data).prizes);
            if(mismatch && !(initial && !last.raw && interruptedWrite(last,data)))throw stale();
            if(last?.raw)snapshot=last.raw;
            const starts=migrateIncome(data?.state,last?.starts);
            let next;
            result=fn(data,value=>{next=value;});
            if(next){
              const raw=JSON.stringify(next);
              const mark={...stamp(next),starts:migrateIncome(next.state,starts)};
              const saveLarge=()=>{
                store.put({...mark,raw},0);
                snapshot=raw;
                signal=pointer(mark);
                wroteSnapshot=true;
              };
              if(snapshot||raw.length>=LARGE)return saveLarge();
              // Ошибка localStorage отменяет и отметку. Успех — только в oncomplete.
              store.put(mark,0).onsuccess=()=>{
                try {
                  save(KEY,raw);
                  undo=()=>{
                    if(load(KEY)!==raw)return;
                    if(previous===null)localStorage.removeItem(KEY);
                    else save(KEY,previous);
                  };
                }
                catch(error) {
                  // Другие данные сайта могли исчерпать квоту до порога LARGE.
                  // Убедимся, что доступ к старой записи не отозван целиком.
                  if(previous!==null && error.storage){
                    try {
                      localStorage.setItem(KEY,previous);
                      return saveLarge();
                    } catch {}
                  }
                  failure=error;
                  tx.abort();
                }
              };
            } else if(data && (!last || mismatch || JSON.stringify(starts)!==JSON.stringify(last.starts))){
              store.put({...stamp(data),starts,raw:snapshot},0);
            }
          } catch(error) { failure=error; tx.abort(); }
        };
      } catch { fail(); }
      finally { db.close(); }
    };
  });
}
async function exclusive(fn,initial=false) {
  const temporary=()=>fn(read(),data=>save(KEY,JSON.stringify(data)));
  if(volatile)return temporary();
  const run=()=>indexedExclusive(fn,initial);
  try {
    return await (navigator.locks?.request ? navigator.locks.request(KEY,run) : run());
  } catch(error) {
    if(!initial){
      if(error instanceof Error && !(error instanceof DOMException))throw error;
      throw new Error(LOCK_ERROR);
    }
    // Ошибки игрового состояния (например, неверные часы) не должны
    // переключать последующую попытку входа на временную копию.
    if(!error?.storage && !(error instanceof DOMException))throw error;
    const saved=load(KEY);
    if(databaseRaw || databaseDirty || saved?.startsWith(POINTER))throw new Error(DATABASE_ERROR);
    if(saved!==null)fallback.set(KEY,saved);
    volatile=true;
    worldWriteFailed=false;
    try {return temporary();}
    catch(failure){volatile=false;fallback.delete(KEY);throw failure;}
  }
}
let revision;
let session=null;
let deviceMode=false;
export const gameNow=()=>session?.now()??Date.now();
export const onlineAvailable=()=>Boolean(apiAddress()&&launchData());
export function hasLocalSave() {
  try {return !volatile && Boolean(load(KEY));} catch {return false;}
}
export const serverConfigured=()=>Boolean(apiAddress());
export const currentPlayer = () => player;
export const memoryOnly = () => volatile;
export const storageWarning = () => worldWriteFailed ? FULL : '';
export const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const defaults = {
  sound:true, haptic:true, fast:false, reduced:false,
  theme:'ocean', typeface:'jet', trail:'classic', dial:'rainbow', hints:true, count:1,autoSell:false,
  classicRoll:true, learned:0, keySet:'all'
};
export const prefs = {};
// Не записывать временное системное ограничение в настройки профиля.
export const reducedMotion = () => systemMotion.matches || prefs.reduced;
// Смена имени и однофамильцы не влияют на настройки, новости и призы.
let onlineCode='';
const accountKey = prefix => onlineCode ? ROOT+prefix+onlineCode : TEMP+prefix;
const prefsKey = () => session ? accountKey('prefs:online:') : ROOT+'prefs:'+player;
const newsKey = () => prefsKey()+':news';
const readNews = new Set();
const contestsSeen = new Map();
const feedSeen = new Map();
// Время последней находки и число выпусков с той же меткой времени.
// Ники и авторы в отметку о просмотре не попадают.
function feedHead(v) {
  const feed=v.online && v.community.feed;
  const at=feed?.[0]?.issuedAt;
  if(!Number.isSafeInteger(at)||at<0)return null;
  return [at,feed.filter(item=>item.issuedAt===at).length];
}
export function feedUnread(v) {
  const head=feedHead(v);
  if(!head)return false;
  const key=prefsKey()+':feed';
  const newer=seen=>head[0]>seen[0] || (head[0]===seen[0] && head[1]>seen[1]);
  if(feedSeen.has(key)&&!newer(feedSeen.get(key)))return false;
  try {
    const saved=JSON.parse(load(key)||'null');
    if(Array.isArray(saved)&&saved.length===2&&saved.every(Number.isSafeInteger))return newer(saved);
  } catch { /* Отметка в памяти действует до закрытия страницы. */ }
  return true;
}
export function markFeedRead(v) {
  if(!feedUnread(v))return;
  const key=prefsKey()+':feed',head=feedHead(v);
  feedSeen.set(key,head);
  try { save(key,JSON.stringify(head)); } catch {}
}
export function newContest(week) {
  if(!launchData()||!Number.isSafeInteger(week))return false;
  const key=prefsKey()+':contest';
  if(contestsSeen.get(key)===week)return false;
  try {return load(key)!==String(week);} catch {return true;}
}
export function seenContest(week) {
  const key=prefsKey()+':contest';
  contestsSeen.set(key,week);
  try {save(key,String(week));} catch { /* Повторный показ возможен после перезагрузки. */ }
}
export function newsUnread() {
  const key=newsKey();
  if(readNews.has(key))return false;
  try {return load(key)!==releases[0].version;} catch {return true;}
}
export function markNewsRead() {
  const key=newsKey();
  readNews.add(key);
  try {save(key,releases[0].version);} catch { /* Отметка останется до закрытия страницы. */ }
}
function loadPrefs(){
  Object.assign(prefs,defaults);
  try {
    const raw=JSON.parse(load(prefsKey())||'{}');
    for(const key of Object.keys(defaults)) if (typeof raw[key]===typeof defaults[key]) prefs[key]=raw[key];
  } catch {}
  if (![1,2,3,4].includes(prefs.count)) prefs.count=1;
}
loadPrefs();
export function update(patch) {
  const next={...prefs,...patch};
  save(prefsKey(),JSON.stringify(next));
  Object.assign(prefs,next);
}
// Только подсказки этого профиля. Изменяем их отдельно от снимка мира:
// ошибка хранения настройки не должна прервать уже выполненную операцию.
const lesson = {sale:1, luck:2, income:4, mutation:8, first:16, guide:32};
export const showHint = topic => prefs.hints && Object.hasOwn(lesson,topic) && !(prefs.learned & lesson[topic]);
export function learn(topic) {
  if(!showHint(topic))return;
  const learned=prefs.learned|lesson[topic];
  try { update({learned}); } catch { prefs.learned=learned; }
}
function cachedWorld() {
  if(databaseDirty)throw stale();
  return databaseRaw??load(KEY);
}
function read(raw=cachedWorld()) {
  if(raw == null) return null;
  if(raw.startsWith(POINTER))throw new Error(DATABASE_ERROR);
  try {
    const data=JSON.parse(raw);
    if(data?.state?.players?.me) {
      retireSellers(data.state);
      return data;
    }
  } catch {}
  throw new Error('Сохранение повреждено. Оно осталось на устройстве.');
}
function startIncome(state) {
  const p=state.players[player];
  if (!p?.owned?.length || p.income) return;
  const key=incomeKey(player,p);
  const at=incomeStarts.get(key)??Date.now();
  incomeStarts.set(key,at);
  p.income={at,ticks:0};
}

// Снимаем только непроданные стартовые лоты старых версий. Купленный
// выпуск, его первооткрыватель и история сделок сохраняются. Как и для
// других миграций, диск меняется только при успешной записи мира.
function retireSellers(state) {
  const seller=id=>/^demo:[0-2]$/.test(id);
  for(const id of Object.keys(state.players).filter(seller)) {
    for(const name of state.players[id].owned) {
      const record=state.names[name],item=record?.issues.at(-1);
      if(item?.owner!==id || !seller(record.finder) || !item.listingId ||
         state.listings[item.listingId]?.name!==name)continue;
      const pool=state.pools[name.length-1],value=rank(name);
      pool.used=pool.used.filter(n=>n!==value);
      pool.returned=pool.returned.filter(n=>n!==value);
      delete state.listings[item.listingId];
      delete state.names[name];
    }
    delete state.players[id];
  }
}
function deviceLabel() {
  const user=window.Telegram?.WebApp?.initDataUnsafe?.user;
  if(user)return telegramLabel(user) || 'Игрок';
  try {
    return telegramLabel(JSON.parse(new URLSearchParams(launchData()).get('user'))) || 'Игрок';
  } catch {return 'Игрок';}
}
function deviceWorld(state,writing=false) {
  const me={...state.players.me,label:deviceLabel()};
  if (me.shop) {
    me.shop={...me.shop};
    delete me.shop.paidStars;
    delete me.shop.debt;
  }
  const world={...state,players:{me}};
  // Сохраняем прежний второй профиль в файле, включая его коллекцию
  // и лоты. На экранах местной игры видны только собственные данные.
  if(!writing)world.listings=Object.fromEntries(Object.entries(state.listings)
    .filter(([,lot])=>state.names[lot.name].issues.at(-1).owner===player));
  return world;
}
function localView(data) {
  const view=getView(deviceWorld(data.state),player,Date.now(),{historyLimit:PAGE_SIZE,marketLimit:PAGE_SIZE});
  view.revision=data.revision;
  return view;
}
let pendingMove;
export const deviceOffer=()=>session && session.current()?.deviceMove===null ? pendingMove : null;
function ownCards(data) {
  const state=data?.state, me=state?.players?.me;
  if(!me)return [];
  if(!Array.isArray(me.owned)||me.owned.length>140)throw Error(DATABASE_ERROR);
  const cards=[];
  for(const name of me.owned){
    if(typeof name!=='string'||!Object.hasOwn(state.names,name))throw Error(DATABASE_ERROR);
    const item=state.names[name]?.issues?.at(-1);
    if(item?.owner!=='me')throw Error(DATABASE_ERROR);
    const time=item.issuedAt??me.createdAt;
    if(time>=deviceCutoff)continue;
    cards.push(deviceCard(name,time,item));
  }
  if(cards.length&&!validDeviceCards(cards))throw Error(DATABASE_ERROR);
  return cards;
}
async function previewMove(){
  if(!session||!onlineCode||session.current()?.deviceMove!==null)return null;
  if(load(MOVED))return {claimed:true};
  // Между фиксацией большой коллекции и публикацией указателя во втором
  // хранилище вкладка могла закрыться. Проверяем базу и без указателя.
  let cards;
  try {cards=await indexedExclusive(ownCards,'preview');}
  catch(error) {
    // У старых версий вся коллекция могла лежать в одном JSON даже в
    // браузере без IndexedDB. Указатель или разрыв ревизий не игнорируем.
    const raw=load(KEY);
    if(!error?.storage||raw?.startsWith(POINTER)||databaseRaw||databaseDirty)throw error;
    if(raw==null)return null;
    cards=ownCards(read(raw));
  }
  return cards.length?{cards}:null;
}
export async function inspectDevice(){
  const active=session;
  const offer=await previewMove();
  if(!active||active!==session)throw stale();
  pendingMove=offer;
  return offer;
}
async function submitMove(action,expectedRevision){
  const active=session, code=onlineCode;
  const submit=async()=>{
    if(!active || session!==active || !code || !action.confirm || !deviceOffer()?.cards)throw stale();
    const preview=await previewMove();
    if(active!==session || code!==onlineCode || !preview?.cards || JSON.stringify(preview.cards)!==JSON.stringify(action.cards))
      throw Error('Коллекция изменилась. Открой «Прогресс» и проверь ники ещё раз.');
    const answer=await active.request(action,expectedRevision);
    if(!answer.view.deviceMove || !answer.result?.deviceMove)throw stale();
    pendingMove=null;
    try {save(MOVED,'1');} catch { /* Источник всё равно помечен на сервере. */ }
    return answer;
  };
  return navigator.locks?.request ? navigator.locks.request(MOVED,submit) : submit();
}
export async function connect(device=deviceMode) {
  deviceMode=device;
  pendingMove=null;
  if (!deviceMode && onlineAvailable()) {
    const next=onlineSession(apiAddress(),launchData());
    const answer=await next.request();
    session=next;
    // Старый сервер без кода не должен смешивать настройки разных людей.
    const code=answer.view.network?.code;
    onlineCode=typeof code==='string' && /^[a-f0-9]{20}$/.test(code) ? code : '';
    if(!onlineCode) {
      temporary.clear();
      readNews.delete(newsKey());
      contestsSeen.delete(prefsKey()+':contest');
      feedSeen.delete(prefsKey()+':feed');
    }
    loadPrefs();
    try {pendingMove=await previewMove();}
    catch {pendingMove={failed:true};}
    return answer.view;
  }
  session=null;
  loadPrefs();
  const view=await exclusive((data,write)=>{
    if(!data) {
      const state=createGame();
      ensurePlayer(state,player,'Игрок');
      data={state,revision:0,prizes:{}};
      write(data);
    }
    startIncome(data.state);
    return localView(data);
  },true);
  revision=view.revision;
  return view;
}
export function refresh() {
  if(session)return session.current();
  const data=read();
  if(!data) throw new Error('Данные изменились. Обнови страницу.');
  startIncome(data.state);
  revision=data.revision;
  return localView(data);
}
export function needsDatabaseSync() {
  if(session || volatile)return false;
  if(databaseDirty)return true;
  const saved=load(KEY);
  return !!saved?.startsWith(POINTER) && saved!==databaseSignal;
}
const inDatabase=()=>!!databaseRaw || needsDatabaseSync();
export async function sync() {
  if(session)return (await session.request()).view;
  if(!inDatabase())return refresh();
  const view=await exclusive(data=>{
    if(!data)throw stale();
    startIncome(data.state);
    return localView(data);
  });
  if(session)throw stale();
  revision=view.revision;
  return view;
}
export async function loadCatalog(filter,expectedRevision=revision) {
  if(session)return session.catalog(filter,expectedRevision);
  const project=data=>{
    if(!data || data.revision!==expectedRevision || revision!==expectedRevision)throw stale();
    return getCatalog(deviceWorld(data.state),player,filter);
  };
  return inDatabase()?exclusive(project):project(read());
}
export function invoice(amount) {
  if(!session?.current()?.payments)throw Error('Пополнение пока недоступно.');
  return session.invoice(amount);
}
export function inspect(owner,signal) {
  if(!session)throw Error('Для просмотра нужен общий мир.');
  return session.inspect(owner,signal);
}
export function recover(query,signal) {
  if(!session)throw Error('Восстановление доступно только в общем мире.');
  return session.recover(query,signal);
}
export function commit(action, expectedRevision) {
  if(action.type==='device-bonus')throw Error('Эта награда больше недоступна.');
  if(action.type==='import-local')return submitMove(action,expectedRevision);
  if(session)return session.request(action,expectedRevision);
  if(action.type==='build' || (action.type==='purchase' && offers[action.sku]?.currency==='stars'))
    throw Error('Покупки за Telegram Stars доступны только в общем мире.');
  if(action.type==='list' || action.type==='buy')
    throw Error('Торговля с игроками доступна в общем мире.');
  const expected=expectedRevision??revision;
  return exclusive((data,write)=>{
    if(session)throw stale();
    if(!data) throw new Error('Обнови страницу, чтобы продолжить');
    if(data.revision!==expected)throw stale();
    startIncome(data.state);
    const world=deviceWorld(data.state,true);
    const result=act(world,player,action);
    // Имя Telegram и данные запуска не записываем в местную коллекцию.
    world.players.me.label=data.state.players.me.label;
    data.state={...world,players:{...data.state.players,me:world.players.me}};
    if(action.type==='wheel') data.prizes[player]=result;
    data.revision++;
    const view=localView(data);
    write(data);
    return {view,result};
  }).then(answer=>{
    revision=expected+1;
    return answer;
  });
}
const lastSeenKey=()=>accountKey('seen:');
export function pendingPrize() {
  if(!session){
    const data=read();
    const prize=data?.prizes?.[player];
    return prize && {...prize,at:data.state.players[player].prizes.at(-1)?.at};
  }
  const last=session.current().wheel.lastPrize;
  if(!last)return null;
  try { return last.at>Number(load(lastSeenKey())||0) ? last : null; }
  catch { return last; }
}
export function seenPrize(at) {
  if(!Number.isSafeInteger(at))return Promise.resolve();
  if(session) {
    const last=session.current().wheel.lastPrize;
    if(last?.at===at) {
      try {
        const key=lastSeenKey();
        if(Number(load(key)||0)<at)save(key,String(at));
      } catch {}
    }
    return Promise.resolve();
  }
  const id=player;
  return exclusive((data,write)=>{
    // Во второй вкладке уже могли получить следующий ежедневный приз.
    if(data?.prizes?.[id] && data.state.players[id].prizes.at(-1)?.at===at) {
      delete data.prizes[id];
      write(data);
    }
  });
}
export function subscribe(callback) {
  window.addEventListener('storage',e=>{ if(!session && e.key===KEY) callback(); });
}
