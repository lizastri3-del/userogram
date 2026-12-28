// Данные запуска живут только в открытом Mini App. В запросах за пределами
// настроенного игрового API, в URL и сохранениях их быть не должно.
export function launchData() {
  const data = window.Telegram?.WebApp?.initData;
  return data || new URLSearchParams(location.hash.slice(1)).get('tgWebAppData') || '';
}

export function apiAddress() {
  return document.querySelector('meta[name="userogram-api"]')?.content || '';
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
  const url = new URL(endpoint);
  if(url.protocol!=='https:' || url.username || url.password || url.search || url.hash)
    throw failure('invalid');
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
        if(reply.status===429)throw failure('rate');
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
  // Фильтры только читают данные. Задержавшийся ответ не обновляет профиль.
  return {request, current:()=>latest, now:()=>Date.now()+offset,
    catalog:(f,revision)=>send(null,revision,f)};
}
