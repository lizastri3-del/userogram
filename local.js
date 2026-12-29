import { act, createGame, ensurePlayer, getView, getCatalog } from './engine.js';
import { PAGE_SIZE } from './catalog.js';
import { launchData, apiAddress, onlineSession } from './network.js';
import { releases } from './releases.js';
import { spinTotal } from './extras.js';

// Two intentionally local profiles can trade in a single test world. Never trust a browser save on a server.
const ROOT = 'userogram:playtest:1:';
const KEY = ROOT + 'world';
// До первой большой записи формат остаётся совместимым с 1.x. Затем
// полный снимок и ревизия живут в одной транзакции IndexedDB.
const LARGE = 1_000_000;
const POINTER = 'indexeddb:';
let databaseRaw = null;
let databaseSignal = null;
let databaseDirty = false;
const pointer = mark => POINTER+mark.revision+':'+mark.prizes;
export const profiles = { me: 'Космонавт', friend: 'Спутник' };
const fallback = new Map();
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
  if (!volatile) return localStorage.getItem(k);
  if (k===KEY || fallback.has(k)) return fallback.get(k);
  // Временный мир может использовать ранее сохранённые настройки.
  try { return localStorage.getItem(k); } catch { return undefined; }
}
function save(k, value) {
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
  const starts={};
  for(const id of Object.keys(profiles)){
    const p=state?.players[id];
    if(!p?.owned?.length||p.income)continue;
    const key=incomeKey(id,p),now=Date.now();
    const at=[previous?.[key],incomeStarts.get(key),Number(load(key))]
      .find(t=>Number.isSafeInteger(t)&&t>0&&t<=now)??now;
    incomeStarts.set(key,at);
    starts[key]=at;
  }
  return Object.keys(starts).length ? starts : undefined;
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
    request.onupgradeneeded=()=>request.result.createObjectStore('writes');
    request.onsuccess=()=>{
      const db=request.result;
      try {
        if(done)return;
        const tx=db.transaction('writes','readwrite');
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
let player = 'me';
let revision;
let session=null;
let deviceMode=false;
export const gameNow=()=>session?.now()??Date.now();
export const onlineAvailable=()=>Boolean(apiAddress()&&launchData());
export const serverConfigured=()=>Boolean(apiAddress());
try { if (sessionStorage.getItem(ROOT+'player')==='friend') player='friend'; } catch {}
export const currentPlayer = () => player;
export const memoryOnly = () => volatile;
export const storageWarning = () => worldWriteFailed ? FULL : '';
export const switchPlayer = () => {
  if (session) return;
  player=player==='me'?'friend':'me';
  try { sessionStorage.setItem(ROOT+'player',player); } catch {}
  loadPrefs();
};
export async function switchProfile() {
  if(session)throw new Error('Смена профиля доступна только на устройстве.');
  const before=player, target=before==='me'?'friend':'me';
  const view=await readProfile(target);
  if(session || player!==before)throw stale();
  switchPlayer();
  revision=view.revision;
  return view;
}
export const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const defaults = {
  sound:true, haptic:true, fast:false, reduced:false,
  theme:'ocean', typeface:'jet', trail:'classic', dial:'rainbow', hints:true, count:1,autoSell:false,
  classicRoll:true
};
export const prefs = {};
// Не записывать временное системное ограничение в настройки профиля.
export const reducedMotion = () => systemMotion.matches || prefs.reduced;
const prefsKey = () => ROOT+'prefs:'+(session?'online:'+session.current().label:player);
const newsKey = () => prefsKey()+':news';
const readNews = new Set();
const contestsSeen = new Map();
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
function cachedWorld() {
  if(databaseDirty)throw stale();
  return databaseRaw??load(KEY);
}
function read(raw=cachedWorld()) {
  if(raw == null) return null;
  if(raw.startsWith(POINTER))throw new Error(DATABASE_ERROR);
  try {
    const data=JSON.parse(raw);
    if(data?.state) return data;
  } catch {}
  throw new Error('Сохранение повреждено. Оно осталось на устройстве.');
}
function startIncome(state) {
  for (const id of Object.keys(profiles)) {
    const p=state.players[id];
    if (!p?.owned?.length || p.income) continue;
    const key=incomeKey(id,p);
    const at=incomeStarts.get(key)??Date.now();
    incomeStarts.set(key,at);
    p.income={at,ticks:0};
  }
}
// Бонус существует только в автономном мире. В профиль Telegram и в
// платёжный API не отправляются ни эта команда, ни сохранение устройства.
function deviceBonus(state,id,count=spinTotal(state,state.players[id])) {
  const p=state.players[id], step=25, starter=4*step;
  const day=Math.floor(Date.now()/86_400_000);
  const claimed=p.deviceStarsClaimed??0;
  const earned=count-count%step;
  const available=Number.isSafeInteger(claimed)&&claimed>=0&&claimed<=earned&&claimed%step===0 ? earned-claimed : 0;
  // Сохраняем весь заработанный запас. После стартовых четырёх наград
  // заряды из магазина не могут тут же оплатить следующую пачку зарядов.
  const limited=claimed>=starter && p.deviceBonusDay>=day;
  const limit=claimed<starter?starter-claimed:limited?0:step;
  const ready=Math.min(available,limit);
  return {step,starter,day,progress:count%step,ready,reserve:available-ready,limited};
}
function claimDeviceBonus(state,id) {
  const p=state.players[id];
  const {ready,starter,day}=deviceBonus(state,id);
  if(!ready)throw Error('Бонус пока недоступен.');
  const stars=(p.shop?.stars??0)+ready;
  if(!Number.isSafeInteger(stars))throw Error('Достигнут лимит игровых звёзд.');
  p.deviceStarsClaimed=(p.deviceStarsClaimed??0)+ready;
  if(p.deviceStarsClaimed>=starter)p.deviceBonusDay=day;
  (p.shop??={}).stars=stars;
  return {message:`На устройстве · +${ready} ★`};
}
function localView(data,id) {
  const view=getView(data.state,id,Date.now(),{historyLimit:PAGE_SIZE,marketLimit:PAGE_SIZE});
  view.revision=data.revision;
  view.deviceBonus=deviceBonus(data.state,id,view.rolls);
  return view;
}
export async function connect(device=deviceMode) {
  deviceMode=device;
  if (!deviceMode && onlineAvailable()) {
    const next=onlineSession(apiAddress(),launchData());
    const answer=await next.request();
    session=next;
    loadPrefs();
    return answer.view;
  }
  session=null;
  loadPrefs();
  const view=await exclusive((data,write)=>{
    if(!data) {
      const state=createGame({demo:true});
      for (const [id,label] of Object.entries(profiles)) ensurePlayer(state,id,label);
      data={state,revision:0,prizes:{}};
      write(data);
    }
    startIncome(data.state);
    return localView(data,player);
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
  return localView(data,player);
}
export function needsDatabaseSync() {
  if(session || volatile)return false;
  if(databaseDirty)return true;
  const saved=load(KEY);
  return !!saved?.startsWith(POINTER) && saved!==databaseSignal;
}
const inDatabase=()=>!!databaseRaw || needsDatabaseSync();
function readProfile(id) {
  return exclusive(data=>{
    if(!data)throw stale();
    startIncome(data.state);
    return localView(data,id);
  });
}
export async function sync() {
  if(session)return (await session.request()).view;
  if(!inDatabase())return refresh();
  const id=player, view=await readProfile(id);
  if(session || player!==id)throw stale();
  revision=view.revision;
  return view;
}
export async function loadCatalog(filter,expectedRevision=revision) {
  if(session)return session.catalog(filter,expectedRevision);
  const project=data=>{
    if(!data || data.revision!==expectedRevision || revision!==expectedRevision)throw stale();
    return getCatalog(data.state,player,filter);
  };
  return inDatabase()?exclusive(project):project(read());
}
export function invoice(amount) {
  if(!session?.current()?.payments)throw Error('Пополнение пока недоступно.');
  return session.invoice(amount);
}
export function commit(action, expectedRevision) {
  if(session && action.type==='device-bonus')throw Error('Этот бонус доступен только на устройстве.');
  if(session)return session.request(action,expectedRevision);
  const id=player;
  const expected=expectedRevision??revision;
  return exclusive((data,write)=>{
    if (player!==id) throw new Error('Профиль изменился');
    if(!data) throw new Error('Обнови страницу, чтобы продолжить');
    if(data.revision!==expected)throw stale();
    startIncome(data.state);
    const result=action.type==='device-bonus'?claimDeviceBonus(data.state,id):act(data.state,id,action);
    if(action.type==='wheel') data.prizes[id]=result;
    data.revision++;
    const view=localView(data,id);
    write(data);
    return {view,result};
  }).then(answer=>{
    revision=expected+1;
    return answer;
  });
}
const lastSeenKey=()=>ROOT+'seen:'+session.current().label;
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
