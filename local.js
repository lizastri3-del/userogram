// В браузере живут только настройки и отметки о просмотре. Состояние
// коллекции и результаты действий всегда приходят из общего мира.
import { deviceCutoff, deviceCard, validDeviceCards } from './engine.js';
import { launchData, apiAddress, onlineSession } from './network.js';
import { releases } from './releases.js';

const ROOT='userogram:playtest:1:';
const KEY=ROOT+'world';
const MOVED=ROOT+'moved-names-v1';
const TEMP='temporary:';
const memory=new Map();
let session=null, onlineCode='', pendingMove=null, generation=0;
const accountKey=prefix=>onlineCode ? ROOT+prefix+onlineCode : TEMP+prefix;
const prefsKey=()=>accountKey('prefs:online:');
const newsKey=()=>prefsKey()+':news';
const lastSeenKey=()=>accountKey('seen:');
function load(key){
  if(key.startsWith(TEMP)||memory.has(key))return memory.get(key);
  try {return localStorage.getItem(key);} catch {return null;}
}
function save(key,value){
  if(!key.startsWith(TEMP)){
    try {localStorage.setItem(key,value);memory.delete(key);return;} catch {}
  }
  memory.set(key,value);
}
function stale(){
  return Object.assign(Error('Профиль изменился. Проверь данные ещё раз.'),{stale:true});
}
function world(){
  if(!session)throw Object.assign(Error('Открой юзерограм через Telegram.'),{reconnect:true});
  return session;
}
export const gameNow=()=>session?.now()??Date.now();
export const systemMotion=matchMedia('(prefers-reduced-motion: reduce)');
const defaults={
  sound:true,haptic:true,fast:false,reduced:false,theme:'ocean',typeface:'jet',
  trail:'classic',dial:'rainbow',hints:true,count:1,autoSell:false,classicRoll:true,learned:0,keySet:'all'
};
export const prefs={...defaults};
export const reducedMotion=()=>systemMotion.matches||prefs.reduced;
function loadPrefs(){
  Object.assign(prefs,defaults);
  try {
    const raw=JSON.parse(load(prefsKey())||'{}');
    for(const key of Object.keys(defaults))if(typeof raw[key]===typeof defaults[key])prefs[key]=raw[key];
  } catch {}
  if(![1,2,3,4].includes(prefs.count))prefs.count=1;
}
export function update(patch){
  const next={...prefs,...patch};
  save(prefsKey(),JSON.stringify(next));
  Object.assign(prefs,next);
}
const lesson={sale:1,luck:2,income:4,mutation:8,first:16,guide:32};
export const showHint=topic=>prefs.hints&&Object.hasOwn(lesson,topic)&&!(prefs.learned&lesson[topic]);

// Саша заглядывает до двух раз за игровой день. Храним только день и
// названия событий в настройках активного профиля, без данных коллекции.
export function visitSasha(event){
  if(!session||!prefs.hints||!event)return false;
  const key=prefsKey()+':sasha',day=Math.floor(gameNow()/86_400_000);
  let today=[];
  try{
    const saved=JSON.parse(load(key));
    if(saved?.day===day&&Array.isArray(saved.events))today=saved.events;
    if(event==='week'&&saved?.week===world().current().community.week)return false;
    if(today.length>=2||today.includes(event))return false;
    save(key,JSON.stringify({day,events:[...today,event],
      week:event==='week'?world().current().community.week:saved?.week}));
  }catch{return false;}
  return true;
}
export function learn(topic){
  if(showHint(topic))update({learned:prefs.learned|lesson[topic]});
}

// Смена имени и однофамильцы не влияют на настройки, новости и призы.
function feedHead(v){
  const feed=v.community.feed;
  const at=feed?.[0]?.issuedAt;
  if(!Number.isSafeInteger(at)||at<0)return null;
  return [at,feed.filter(item=>item.issuedAt===at).length];
}
export function feedUnread(v){
  const head=feedHead(v);
  if(!head)return false;
  try {
    const seen=JSON.parse(load(prefsKey()+':feed')||'null');
    if(Array.isArray(seen)&&seen.length===2&&seen.every(Number.isSafeInteger))
      return head[0]>seen[0]||(head[0]===seen[0]&&head[1]>seen[1]);
  } catch {}
  return true;
}
export function markFeedRead(v){
  if(feedUnread(v))save(prefsKey()+':feed',JSON.stringify(feedHead(v)));
}
export function newContest(week){
  return !!session&&Number.isSafeInteger(week)&&load(prefsKey()+':contest')!==String(week);
}
export function seenContest(week){
  save(prefsKey()+':contest',String(week));
}
export const newsUnread=()=>load(newsKey())!==releases[0].version;
export function markNewsRead(){save(newsKey(),releases[0].version);}
export function pendingPrize(){
  const last=world().current().wheel.lastPrize;
  return last&&last.at>Number(load(lastSeenKey())||0)?last:null;
}
export async function seenPrize(at){
  if(!Number.isSafeInteger(at)||world().current().wheel.lastPrize?.at!==at)return;
  if(Number(load(lastSeenKey())||0)<at)save(lastSeenKey(),String(at));
}

export async function connect(){
  const current=++generation;
  session=null;
  pendingMove=null;
  onlineCode='';
  Object.assign(prefs,defaults);
  const init=launchData();
  if(typeof init!=='string'||!init.trim())throw Error('Для входа нужен Telegram.');
  const next=onlineSession(apiAddress(),init);
  const {view}=await next.request();
  if(current!==generation||!view?.online)throw stale();
  const code=view.network?.code;
  onlineCode=typeof code==='string'&&/^[a-f0-9]{20}$/.test(code)?code:'';
  if(!onlineCode)for(const key of memory.keys())if(key.startsWith(TEMP))memory.delete(key);
  session=next;
  loadPrefs();
  return view;
}
export const refresh=()=>world().current();
export async function sync(){return (await world().request()).view;}
export async function loadCatalog(filter,expectedRevision=refresh().revision){
  return world().catalog(filter,expectedRevision);
}
export function invoice(amount){
  const active=world();
  if(!active.current()?.payments)throw Error('Пополнение пока недоступно.');
  return active.invoice(amount);
}
export const inspect=(owner,signal)=>world().inspect(owner,signal);
export const recover=(query,signal)=>world().recover(query,signal);
export function commit(action,expectedRevision){
  const active=world();
  if(action.type==='device-bonus')throw Error('Эта награда больше недоступна.');
  if(action.type==='import-local')return submitMove(action,expectedRevision);
  return active.request(action,expectedRevision);
}

// Только явный запрос из «Прогресса». Старые сохранения открываются
// для чтения, без запуска игры, пересчёта времени или перезаписи мира.
const DATABASE_ERROR='Не удалось прочитать прежнюю коллекцию. Проверь доступ к хранилищу.';
const stamp=data=>JSON.stringify(data.prizes);
function interruptedWrite(last,data){
  if(!data||!Number.isSafeInteger(last.revision)||!Number.isSafeInteger(data.revision))return false;
  if(data.revision===last.revision+1)return true;
  if(data.revision!==last.revision)return false;
  const before=JSON.parse(last.prizes);
  const removed=Object.keys(before).filter(id=>!Object.hasOwn(data.prizes,id));
  if(removed.length!==1)return false;
  delete before[removed[0]];
  return JSON.stringify(before)===stamp(data);
}
function snapshot(){
  return new Promise((resolve,reject)=>{
    let request,done=false;
    const finish=(last,error)=>{
      if(done)return;
      done=true;
      clearTimeout(timer);
      if(error)reject(Error(DATABASE_ERROR));else resolve(last);
    };
    const timer=setTimeout(()=>finish(null,true),6000);
    try {request=indexedDB.open(KEY+':lock',1);} catch {finish(null);return;}
    // У старых версий вся коллекция могла лежать в одном JSON.
    // Не создаём пустую базу. Указатель без снимка ниже отклоняется.
    request.onupgradeneeded=()=>{request.transaction.abort();finish(null);};
    request.onerror=()=>finish(null);
    request.onblocked=()=>finish(null,true);
    request.onsuccess=()=>{
      const db=request.result;
      try {
        if(done)return;
        const tx=db.transaction('writes','readonly');
        const get=tx.objectStore('writes').get(0);
        tx.onabort=()=>finish(null,true);
        tx.oncomplete=()=>finish(get.result);
      } catch {finish(null,true);}
      finally {db.close();}
    };
  });
}
async function previewMove(){
  if(!session||!onlineCode||session.current().deviceMove!==null)return null;
  if(load(MOVED))return {claimed:true};
  const last=await snapshot();
  let data;
  try {
    const raw=last?.raw??localStorage.getItem(KEY);
    if(raw==null&&!last)return null;
    data=JSON.parse(raw);
    if(!data?.state?.players?.me)throw Error();
    if(last&&(last.revision!==data.revision||last.prizes!==stamp(data))&&
       (last.raw||!interruptedWrite(last,data)))throw Error();
  } catch {throw Error(DATABASE_ERROR);}
  const {state}=data, me=state.players.me;
  if(!Array.isArray(me.owned)||me.owned.length>140||!state.names)throw Error(DATABASE_ERROR);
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
  return cards.length?{cards}:null;
}
export const deviceOffer=()=>session?.current()?.deviceMove===null?pendingMove:null;
export async function inspectDevice(){
  const active=world();
  pendingMove=null;
  const offer=await previewMove();
  if(active!==session)throw stale();
  pendingMove=offer;
  return offer;
}
async function submitMove(action,expectedRevision){
  const active=world(), code=onlineCode;
  const submit=async()=>{
    if(session!==active||!code||action.confirm!==true||!deviceOffer()?.cards)throw stale();
    const preview=await previewMove();
    if(active!==session||code!==onlineCode||!preview?.cards||JSON.stringify(preview.cards)!==JSON.stringify(action.cards))
      throw Error('Коллекция изменилась. Открой «Прогресс» и проверь ники ещё раз.');
    const answer=await active.request(action,expectedRevision);
    if(active!==session||!answer.view.deviceMove||!answer.result?.deviceMove)throw stale();
    pendingMove=null;
    save(MOVED,'1');
    return answer;
  };
  return navigator.locks?.request?navigator.locks.request(MOVED,submit):submit();
}
