import { act, createGame, ensurePlayer, getView } from './engine.js';
import { launchData, apiAddress, onlineSession } from './network.js';
import { releases } from './releases.js';

// Two intentionally local profiles can trade in a single test world. Never trust a browser save on a server.
const ROOT = 'userogram:playtest:1:';
const KEY = ROOT + 'world';
export const profiles = { me: 'Космонавт', friend: 'Спутник' };
const fallback = new Map();
const FULL = 'Нет места для сохранения. Освободи память устройства и повтори действие.';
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
    throw new Error(FULL);
  }
}
const exclusive = fn => navigator.locks?.request ? navigator.locks.request(KEY, fn) : Promise.resolve().then(fn);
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
const defaults = {
  sound:true, haptic:true, fast:false, reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
  theme:'ocean', typeface:'jet', trail:'classic', dial:'rainbow', hints:true, count:1,autoSell:false
};
export const prefs = {};
const prefsKey = () => ROOT+'prefs:'+(session?'online:'+session.current().label:player);
const newsKey = () => prefsKey()+':news';
const readNews = new Set();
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
function read() {
  const raw=load(KEY);
  if(raw == null) return null;
  try {
    const data=JSON.parse(raw);
    if(data?.state) return data;
  } catch {}
  throw new Error('Сохранение повреждено. Оно осталось на устройстве.');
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
  return exclusive(()=>{
    let data=read();
    if(!data) {
      const state=createGame({demo:true});
      for (const [id,label] of Object.entries(profiles)) ensurePlayer(state,id,label);
      data={state,revision:0,prizes:{}};
      const value=JSON.stringify(data);
      try { save(KEY,value); }
      catch (error) {
        // Проба могла поместиться, а первый мир — нет. Проверяем ещё раз под блокировкой.
        if (load(KEY) !== null) throw error;
        volatile=true;
        worldWriteFailed=false;
        fallback.set(KEY,value);
      }
    }
    revision=data.revision;
    return getView(data.state,player);
  });
}
export function refresh() {
  if(session)return session.current();
  const data=read();
  if(!data) throw new Error('Данные изменились. Обнови страницу.');
  revision=data.revision;
  return getView(data.state,player);
}
export async function sync() {
  if(!session)return refresh();
  return (await session.request()).view;
}
export const loadCatalog=(filter,revision)=>session.catalog(filter,revision);
export function commit(action, expectedRevision) {
  if(session)return session.request(action,expectedRevision);
  const id=player;
  const expected=revision;
  return exclusive(()=>{
    if (player!==id) throw new Error('Профиль изменился');
    const data=read();
    if(!data) throw new Error('Обнови страницу, чтобы продолжить');
    if(data.revision!==expected){
      throw Object.assign(new Error('Игра изменилась в другой вкладке. Проверь данные ещё раз.'),{stale:true});
    }
    const result=act(data.state,id,action);
    if(action.type==='wheel') data.prizes[id]=result;
    const view=getView(data.state,id);
    data.revision++;
    save(KEY,JSON.stringify(data));
    revision=data.revision;
    return {view,result};
  });
}
const lastSeenKey=()=>ROOT+'seen:'+session.current().label;
export function pendingPrize() {
  if(!session)return read()?.prizes?.[player];
  const last=session.current().wheel.lastPrize;
  return last && last.at>Number(load(lastSeenKey())||0) ? last : null;
}
export function seenPrize() {
  if(session) {
    const last=session.current().wheel.lastPrize;
    if(last) {
      try { save(lastSeenKey(),String(last.at)); } catch {}
    }
    return Promise.resolve();
  }
  const id=player;
  return exclusive(()=>{
    const data=read();
    if(data?.prizes?.[id]) { delete data.prizes[id]; save(KEY,JSON.stringify(data)); }
  });
}
export function subscribe(callback) {
  window.addEventListener('storage',e=>{ if(!session && e.key===KEY) callback(); });
}
