// Данные запуска живут только в открытом Mini App. В запросах за пределами
// настроенного игрового API, в URL и сохранениях их быть не должно.
export function launchData() {
  const data = window.Telegram?.WebApp?.initData;
  return data || new URLSearchParams(location.hash.slice(1)).get('tgWebAppData') || '';
}

export function apiAddress() {
  return document.querySelector('meta[name="userogram-api"]')?.content || '';
}

// Фотография принадлежит только текущему запуску. Привязка по объекту ответа,
// не по имени: однофамильцам, чужим карточкам и сохранениям URL не достанется.
const portraits = new WeakMap();
export const personalPhoto = view => portraits.get(view)?.url || '';
export function rejectPhoto(view,src) {
  const photo=portraits.get(view);
  if(photo && photo.url===src)photo.url='';
}
function launchPhoto(initData) {
  try {
    const url=JSON.parse(new URLSearchParams(initData).get('user'))?.photo_url;
    return typeof url==='string' && /^https:\/\/t\.me\/i\/userpic\/[1-9]\d{0,3}\/[A-Za-z0-9_-]{1,512}\.(?:svg|jpe?g)$/.test(url) ? url : '';
  } catch {return '';}
}

// Домен разделён с другим Mini App. Отклоняем неверный путь до
// нормализации URL и до отправки параметров запуска Telegram.
const gameEndpoint = /^https:\/\/(?:telegramapps\.rest\/userogram|userogram-game\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.workers\.dev)\/api\/game$/;
export function isGameEndpoint(url) {
  return typeof url === 'string' && gameEndpoint.test(url);
}

const errorText = {
  unauthorized:'Вход истёк. Закрой игру и заново открой её через бота.',
  stale:'Профиль изменился. Обновляю данные, проверь действие ещё раз.',
  conflict:'Эта операция уже учтена. Проверь баланс и коллекцию.',
  rate:'Слишком много действий. Сделай паузу и повтори позже.',
  rejected:'Операция недоступна. Проверь данные ещё раз.',
  invalid:'Версия игры устарела. Закрой игру и открой её ещё раз.',
  offline:'Нет связи с игровым сервером. Проверь соединение и обнови игру.',
};

function failure(code, message) {
  return Object.assign(new Error(message || errorText[code] || errorText.offline), {
    code, stale:['conflict','rejected','stale'].includes(code),
    reconnect:['unauthorized','invalid','offline'].includes(code),
  });
}

export function onlineSession(endpoint, initData) {
  // Локальная проверка Worker использует случайный HTTPS-порт на этом ПК.
  const loopback=['localhost','127.0.0.1'].includes(globalThis.location?.hostname) &&
    typeof endpoint==='string' && /^https:\/\/localhost:\d{1,5}\/api\/game$/.test(endpoint);
  if(!loopback && !isGameEndpoint(endpoint))throw failure('invalid');
  const url = new URL(endpoint);
  const portrait={url:launchPhoto(initData)};
  let latest=null, offset=0, queue=Promise.resolve();
  async function send(action, revision, catalog) {
    // Повтор после обрыва содержит тот же requestId, revision и действие.
    const body = JSON.stringify({initData,requestId:crypto.randomUUID(),action,revision,catalog});
    for(let n=0;n<2;n++){
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),9000);
      try {
        const reply=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
          body,cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
        if(reply.status===429){
          const seconds=Number(reply.headers?.get?.('Retry-After'));
          throw failure('rate',seconds>2?'На сегодня лимит действий исчерпан. Возвращайся после 00:00 UTC.':'');
        }
        if(reply.status>=500)throw failure('offline');
        const data=await reply.json();
        if(!reply.ok) {
          const code=Object.hasOwn(errorText,data.error)?data.error:'invalid';
          throw failure(code,code==='rejected'&&typeof data.message==='string'?data.message:undefined);
        }
        if(catalog) {
          if(data.revision!==revision || data.catalog?.source!==catalog.source ||
            !Number.isSafeInteger(data.catalog.total) || !Array.isArray(data.catalog.items))throw failure('invalid');
          return data.catalog;
        }
        if(data.view?.online!==true || !Number.isSafeInteger(data.view.revision) ||
           !Number.isSafeInteger(data.view.serverNow) || !data.view.tree)throw failure('invalid');
        latest=data.view;
        if(portrait.url)portraits.set(latest,portrait);
        offset=latest.serverNow-Date.now();
        return data;
      }catch(e){
        if(e?.code && Object.hasOwn(errorText,e.code) && e.code!=='offline')throw e;
        if(n)throw failure('offline');
      }finally{clearTimeout(timer);}
    }
  }
  function request(action=null,revision=latest?.revision??0) {
    const result=queue.then(()=>send(action,revision));
    queue=result.then(()=>{},()=>{});
    return result;
  }
  async function invoice(amount) {
    if(!latest?.payments || !Number.isSafeInteger(amount)||amount<1||amount>1499)
      throw Error('Укажи от 1 до 1 499 звёзд.');
    let response,data;
    try {
      response=await fetch(new URL('invoice',url).href,{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({initData,amount}),cache:'no-store',redirect:'error',
        credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10500)
      });
      data=await response.json();
    }catch{throw Error('Не удалось получить счёт. Проверь соединение.');}
    if(response.status===401)throw failure('unauthorized');
    if(response.status===429)throw failure('rate');
    if(!response.ok||typeof data?.url!=='string'||!/^https:\/\/t\.me\/(?:\$|invoice\/)[a-zA-Z0-9_-]{1,256}$/.test(data.url))
      throw Error('Не удалось открыть платёж. Повтори позже.');
    return data.url;
  }
  async function panelRequest(query,signal,writing) {
    if(latest?.owner!==true||!(latest.ownerUntil>Date.now()+offset)||
       (writing&&latest.ownerRecovery!==true))throw failure('unauthorized');
    let response,answer;
    try {
      response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({initData,requestId:crypto.randomUUID(),[writing?'recovery':'owner']:query}),cache:'no-store',
        redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal});
      answer=await response.json();
    }catch{throw failure('offline');}
    if(response.status===401||response.status===403)throw failure('unauthorized');
    if(response.status===429)throw failure('rate');
    const data=writing?answer?.recovery:answer?.inspection;
    if(!response.ok||data?.operation!==query.operation||!Number.isSafeInteger(data.at)||
       !Object.hasOwn(data,'data')||typeof data.data!=='object')throw failure('offline');
    if(writing){
      const d=data.data;
      if(!d || typeof d.status!=='string' ||
         (d.status==='ready' && (query.operation!=='preview' || !Number.isSafeInteger(d.expires) ||
           d.expires<=data.at || typeof d.label!=='string' || !Number.isSafeInteger(d.free) || d.free<1 ||
           typeof d.ticket!=='string' || !/^[a-f0-9-]{36}$/.test(d.ticket))) ||
         (d.status==='restored' && (query.operation!=='restore'||d.edition!==1||!Number.isSafeInteger(d.at))) ||
         (['ready','restored'].includes(d.status) && (d.name!==query.name || d.mutation!==query.mutation)))
        throw failure('offline');
    }
    return data;
  }
  const inspect=(query,signal)=>panelRequest(query,signal,false);
  const recover=(query,signal)=>panelRequest(query,signal,true);
  // Фильтры только читают данные. Задержавшийся ответ не обновляет профиль.
  return {request, invoice, inspect, recover, current:()=>latest, now:()=>Date.now()+offset,
    catalog:(f,revision)=>send(null,revision,f)};
}
