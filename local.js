import { act, createGame, ensurePlayer, getView } from './engine.js';

// Two intentionally local profiles can trade in a single test world. Never trust a browser save on a server.
const ROOT = 'userogram:playtest:1:';
const KEY = ROOT + 'world';
export const profiles = { me: 'Космонавт', friend: 'Спутник' };
const fallback = new Map();
let volatile = false;
try {
  localStorage.setItem(ROOT+'probe','1');
  localStorage.removeItem(ROOT+'probe');
} catch { volatile = true; }
const load = k => volatile ? fallback.get(k) : localStorage.getItem(k);
function save(k, value) {
  if (volatile) { fallback.set(k,value); return; }
  try { localStorage.setItem(k,value); }
  catch { throw new Error('Нет места для сохранения. Освободи память устройства.'); }
}
const exclusive = fn => navigator.locks?.request ? navigator.locks.request(KEY, fn) : Promise.resolve().then(fn);
let player = 'me';
let revision;
try { if (sessionStorage.getItem(ROOT+'player')==='friend') player='friend'; } catch {}
export const currentPlayer = () => player;
export const memoryOnly = () => volatile;
export const switchPlayer = () => {
  player=player==='me'?'friend':'me';
  try { sessionStorage.setItem(ROOT+'player',player); } catch {}
  loadPrefs();
};
const defaults = {
  sound:true, haptic:true, fast:false, reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
  theme:'ocean', typeface:'jet', trail:'classic', dial:'rainbow', hints:true, count:1,autoSell:false
};
export const prefs = {};
const prefsKey = () => ROOT+'prefs:'+player;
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
  if(raw) {
    try { return JSON.parse(raw); }
    catch { throw new Error('Сохранение повреждено. Оно осталось на устройстве.'); }
  }
  return null;
}
export async function connect() {
  return exclusive(()=>{
    let data=read();
    if(!data) {
      const state=createGame({demo:true});
      for (const [id,label] of Object.entries(profiles)) ensurePlayer(state,id,label);
      data={state,revision:0,prizes:{}};
      save(KEY,JSON.stringify(data));
    }
    revision=data.revision;
    return getView(data.state,player);
  });
}
export function refresh() {
  const data=read();
  if(!data) throw new Error('Данные изменились. Обнови страницу.');
  revision=data.revision;
  return getView(data.state,player);
}
export function commit(action) {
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
export function pendingPrize() { return read()?.prizes?.[player]; }
export function seenPrize() {
  const id=player;
  return exclusive(()=>{
    const data=read();
    if(data?.prizes?.[id]) { delete data.prizes[id]; save(KEY,JSON.stringify(data)); }
  });
}
export function subscribe(callback) {
  window.addEventListener('storage',e=>{ if(e.key===KEY) callback(); });
}
