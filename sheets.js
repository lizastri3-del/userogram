import { icon, art, coins, escape as esc, lengthText, money, luck, percent, countdown, date } from './icons.js';
import { currentPlayer, prefs, profiles, memoryOnly } from './local.js';
import { PRIZES } from './engine.js';
import { canExpand } from './telegram.js';
import { handle, nameBadge, itemAttrs, luckAfter } from './pages.js';
import { rarity } from './motion.js';

export const examples = [
  {name:'4bc6wj4g', traits:[], probability:1/3},
  {name:'ejbdllrd', traits:['Повтор ll'], probability:1/15},
  {name:'xd3cuvwp', traits:['Последовательность uvw'], probability:1/39},
  {name:'3smsp834', traits:[], probability:1/3},
  {name:'hrfp4', traits:[], probability:1/7},
  {name:'5oc5wbvs', traits:[], probability:1/3},
  {name:'7', traits:[], probability:1e-6},
  {name:'xo', traits:[], probability:2e-5}
];
export const themes=[
  {id:'ocean',label:'Полярное сияние',color:'#65f0cf'},
  {id:'rose',label:'Закат',color:'#ffa9cd'},
  {id:'solar',label:'Сверхновая',color:'#ffd783'},
  {id:'violet',label:'Туманность',color:'#bdacff',special:true}
];
const btn = (a,text,style='secondary',params='')=>`<button data-action="${a}" class="${style} wide" ${params}>${text}</button>`;
const link = (a,ic,t,detail='')=>`<button class="sheet-link" data-action="${a}">${icon(ic)}<span>${t}</span><small>${detail}</small>${icon('right',16)}</button>`;
const note=t=>`<p class="note">${t}</p>`;
const keyValue=(label,value)=>`<div class="kv"><span>${label}</span><b>${value}</b></div>`;
const toggle=(field,t,d='',on=prefs[field])=>`<button role="switch" aria-checked="${!!on}" class="toggle" data-action="toggle" data-key="${field}"><span>${t}${d?`<small>${d}</small>`:''}</span><i></i></button>`;
const focus=item=>`<div class="detail-hero" style="--rarity:${rarity(item).color}">${handle(item)}${nameBadge(item)}</div>`;
const actionPair=(text,action,style='primary')=>`<div class="pair">${btn('close','Отмена')}${btn(action,text,style)}</div>`;
const marketFee=amount=>Math.floor(amount*5/100);
const styleOptions=(key,choices)=>`<div class="segments style-options">${choices.map(([value,title])=>
  `<button data-action="style" data-key="${key}" data-value="${value}" aria-pressed="${prefs[key]===value}" class="${prefs[key]===value?'chosen':''}">${title}</button>`
).join('')}</div>`;
export function proceeds(amount) {
  const fee=marketFee(amount);
  return `Комиссия 5%: ${coins(fee,15)}<br>Ты получишь ${coins(amount-fee,16)}`;
}
export function sheetContent(key,data,v,filter) {
  const i=data.item;
  const w=v.wheel;
  switch(key) {
    case 'odds': return ['Шансы выпадения',`
      <div class="info-bar">${art('clover')} Твоя удача <strong>×${luck(v.luck)}</strong></div>
      <div class="odds-table"><div><small>Длина</small><small>Вероятность</small><small>Выкуп</small></div>
        ${v.odds.map(o=>`<div><span>${lengthText(o.length)}${o.length<=2?`<small>Свободно ${o.free}/${o.length===1?36:1296}</small>`:''}</span><b>${percent(o.probability)}</b>${coins(o.price,16)}</div>`).join('')}
      </div>
      ${note('Это шанс получить ник указанной длины. Удача повышает вероятность 3–5 символов. Все имена игровые, регистр не учитывается.')}
      ${btn('rules',icon('medal',18)+' Как работают оригиналы?')}`];
    case 'rules': return ['Что такое оригинал?',`
      <div class="detail-hero" style="--rarity:#ffc65c">${handle({name:'fox'})}${nameBadge({edition:1})}</div>
      <div class="instructions"><p><b>Первое открытие.</b> Когда ник выпадает впервые, его владелец получает выпуск №1 с золотой меткой.</p>
        <p><b>Продажа на рынке.</b> Покупатель получает тот же экземпляр с меткой. В истории навсегда остаётся имя первооткрывателя.</p>
        <p><b>Сдача игре.</b> Ник возвращается в оборот. Следующий выпуск уже без метки, даже если его снова найдёшь ты.</p></div>
        ${note('Игровые имена не регистрируются в Telegram. В этой версии коллекция, оборот и история хранятся на устройстве.')}`];
    case 'balance':return ['Баланс',`<div class="big-balance">${coins(v.coins,44)}</div>
        ${note('Игровые монеты нужны для круток, улучшений и покупок на рынке. Получай их за задания и продажу ненужных ников.')}
        ${v.coins<100?`<div class="info-bar">Бесплатная крутка <b data-until="${v.freeAt}">${countdown(v.freeAt-Date.now())}</b></div>`:''}
        ${btn('quests','Задания и колесо','primary')}${btn('storage','Мои ники')}`];
    case 'mode':return ['Режим крутки',`
      ${note('Выбери количество ников за одно нажатие.')}
      <div class="modes">${[1,2,3,4].map(n=>`<button data-action="count" data-count="${n}" class="${n===prefs.count?'active':''}"><b>×${n}</b>${coins(100*n,15)}</button>`).join('')}</div>
      ${toggle('fast','Быстрая крутка','Ускоренное раскрытие всех символов')}
      ${toggle('autoSell','Автопродажа','Только простые повторные выпуски. Оригиналы защищены.')}
      ${btn('close','Готово','primary')}`];
    case 'auto': return ['Автокрутка',`
      ${note(`По ${prefs.count} ${prefs.count===1?'нику':'ника'} за раз. Серия остановится на редкой находке, при нехватке мест, баланса или сворачивании игры.`)}
      <div class="info-bar">${icon('auto')} За один запуск ${coins(prefs.count*100)}</div>
      <h3>Лимит запусков</h3>
      ${[3,5,10,20].map(n=>`<button class="sheet-link" data-action="start-auto" data-count="${n}" ${v.capacity-v.owned.length<prefs.count||v.coins<prefs.count*100?'disabled':''}>${icon('dice')}<span>${n} ${n===3?'крутки':'круток'}</span><small>до ${coins(n*prefs.count*100,16)}</small>${icon('right',18)}</button>`).join('')}
      ${note('Списание происходит перед каждой круткой. «Стоп» завершает текущую и отменяет оставшиеся.')}`];
    case 'luck': return ['Удача и улучшения',`
      <div class="info-bar">${art('clover',29)} Удача <strong>×${luck(v.luck)}</strong></div>
      ${w.boostUntil>Date.now()?`<p class="boost">Усиление ещё <time data-until="${w.boostUntil}">${countdown(w.boostUntil-Date.now())}</time></p>`:''}
      <h3>Активные слоты · ${v.owned.filter(a=>a.equipped).length}/${v.slots}</h3>
      <div class="equip-list">${v.owned.filter(a=>a.equipped).map(a=>`<button data-action="detail" ${itemAttrs(a)}>${handle(a)}<span>+${luck(a.luck)}</span></button>`).join('') || '<span>Установи ник в слот, чтобы повысить удачу.</span>'}</div>
      ${btn('best',icon('sparkle',18)+' Поставить лучшие','secondary',v.owned.some(a=>!a.listed)?'':'disabled')}
      <h3>Улучшения</h3>
      ${v.upgrades.map(u=>`<button class="upgrade" data-action="upgrade" data-id="${esc(u.id)}" ${u.maxed?'disabled':''}><span>${esc(u.title)}<small>${esc(u.description)}</small></span><b>${u.maxed?'Макс.':coins(u.price)}</b></button>`).join('')}
      ${note('Бонусы суммируются до ×1,5. Они влияют на шанс получить ник длиной 3–5 символов.')}`];
    case 'upgrade':return ['Купить улучшение?',`
      <h2>${esc(data.upgrade.title)}</h2>${note(esc(data.upgrade.description))}
      ${keyValue('Баланс',coins(v.coins))}${keyValue('Стоимость',coins(data.upgrade.price))}
      ${actionPair('Купить','confirm-upgrade')}`];
    case 'detail': case 'lot': {
      const mine=i.mine, onMarket=i.listed;
      const next=luckAfter(v,i);
      const label=`${i.equipped?'Снять':'В слот'} · ×${luck(v.luck)} → ×${luck(next)}`;
      const price=onMarket?`${keyValue('На рынке',coins(i.ask))}`:'';
      return ['Игровой ник',`
        <div class="detail-head">${focus(i)}${mine&&!onMarket?`<button data-action="favorite" ${itemAttrs(i)} aria-pressed="${i.favorite}" class="fav" aria-label="Избранное">${icon('star',23)}</button>`:''}</div>
        ${i.traits.length?`<div class="traits">${i.traits.map(t=>`<span>${esc(t)}</span>`).join('')}</div>`:''}
        ${keyValue('Редкость',`${esc(rarity(i).label)} · ${lengthText(i.name.length)}`)}
        ${keyValue('Шанс длины',percent(i.probability))}
        ${keyValue('Удача','+'+luck(i.luck))}
        ${keyValue('Выпуск','№'+i.edition+' · '+date(i.issuedAt))}
        ${keyValue('Первооткрыватель',`${esc(i.finder)} · ${date(i.foundAt)}`)}
        ${keyValue('Владелец',i.closed?'Выпуск закрыт':esc(i.owner))}
        ${keyValue('Выкуп игрой',coins(i.price))}${price}
        ${mine&&onMarket ?btn('cancel-lot','Снять с рынка'):mine?`${btn('equip',art('clover',18)+label,'primary',itemAttrs(i))}${btn('sell',icon('tag',17)+'Продать…','secondary',itemAttrs(i))}`:
          onMarket?btn('buy',`Купить за ${coins(i.ask)}`,'primary'):note(i.closed?'Этот выпуск сдали игре. Следующие выпуски идут без метки «Оригинал».':'Этот экземпляр больше не в твоей коллекции.')}
        `];
    }
    case 'sell':return ['Как продать?',`${focus(i)}
      <button class="choice" data-action="sell-form" ${i.equipped||i.favorite?'disabled':''}>${icon('market',23)}<span>На рынок<small>${i.equipped||i.favorite?'Сначала убери ник из слота и избранного.':'Установи цену. Выпуск и метка сохранятся.'}</small></span>${icon('right',18)}</button>
      <button class="choice" data-action="cashout">${icon('tag',23)}<span>Сдать игре · ${coins(i.price,17)}<small>Ник вернётся в генератор. ${i.edition===1?'Оригинал исчезнет.':'Выпуск закроется.'}</small></span>${icon('right',18)}</button>
      ${btn('close','Оставить')}`];
    case 'cashout': {
      const items=data.items;
      const originals=items.filter(a=>a.edition===1).length;
      const total=items.reduce((sum,a)=>sum+a.price,0);
      return ['Сдать игре?',`
        <div class="sell-list">${items.map(a=>`<div>${handle(a)}${a.edition===1?icon('medal',17):''}${coins(a.price,16)}</div>`).join('')}</div>
        ${originals?`<div class="warning">${icon('shield',22)}<p>${originals===1?'Оригинал исчезнет навсегда.':`Будут утрачены оригиналы: ${originals}.`} Первое открытие останется в истории.</p></div>`:note('Ники вернутся в генератор. Отменить сдачу нельзя.')}
        ${items.some(a=>a.equipped||a.favorite)?note('Среди выбранных есть избранные ники или ники в слотах. При сдаче они будут сняты.'):''}
        ${btn('close','Оставить в коллекции','primary')}${btn('confirm-sale',`Сдать за ${coins(total)}`,'danger')}`];
    }
    case 'sell-form':return ['Выставить на рынок',`${focus(i)}
      <label class="price-label">Цена в монетах<input id="price" inputmode="decimal" type="text" maxlength="11" value="${(i.price/100).toFixed(2).replace('.',',')}"></label>
      <p class="proceeds">${proceeds(i.price)}</p>
      ${note('На время продажи ник блокируется. Проверить сделку можно из второго тестового профиля на этом устройстве.')}
      ${btn('post-lot','Разместить лот','primary')}`];
    case 'buy':return ['Купить ник?',`${focus(i)}${keyValue('Продавец',esc(i.owner))}${keyValue('Твой баланс',coins(v.coins))}${keyValue('Цена',coins(i.ask))}
      ${note('После покупки в коллекции появится именно этот выпуск. Первооткрыватель останется прежним.')}
      ${actionPair('Купить','confirm-buy')}`];
    case 'market-help':return ['Тестовый рынок',`${note('Здесь можно покупать и выставлять ники за игровые монеты. Стартовые лоты созданы для тестирования. Рынок, имена и их история общие только для двух профилей в этом браузере.')}
      ${note('Выстави свой ник, открой второй профиль и купи лот. Затем вернись в первый профиль, чтобы проверить баланс.')}
      ${btn('profile','Открыть профиль','primary')}`];
    case 'filters': {
      const traits=Array.from(new Set(data.items.flatMap(a=>a.traits)));
      const options=(pairs,key)=>pairs.map(([value,t])=>`<option value="${esc(value)}" ${String(filter[key])===String(value)?'selected':''}>${esc(t)}</option>`).join('');
      return ['Фильтры',`
        <label>Длина<select id="f-length">${options([[0,'Любая'],...v.odds.map(a=>[a.length,lengthText(a.length)])],'length')}</select></label>
        <label>Порядок<select id="f-sort">${options([['new','Сначала новые'],['short','Сначала короткие'],['high','Сначала дорогие'],['low','Сначала дешёвые'],['luck','По удаче']],'sort')}</select></label>
        <label>Свойство<select id="f-trait">${options([['','Все свойства'],...traits.map(a=>[a,a])],'trait')}</select></label>
        ${data.market?`<div class="pair range"><label>Цена от<input id="f-min" type="text" inputmode="decimal" maxlength="11" placeholder="0,01" value="${filter.minimum?filter.minimum/100:''}"></label>
        <label>Цена до<input id="f-max" type="text" inputmode="decimal" maxlength="11" placeholder="Любая" value="${filter.maximum?filter.maximum/100:''}"></label></div>`:''}
        <label class="checkbox"><input type="checkbox" id="f-original" ${filter.original?'checked':''}>Только оригиналы</label>
        ${btn('apply-filters','Применить','primary')}${btn('clear-filters','Сбросить')}`];
    }
    case 'wheel-info':return ['Призы колеса',`
      ${note('Одна бесплатная попытка каждый день. Новый день начинается в 00:00 UTC. На седьмой день гарантирован билет на оформление.')}
      ${PRIZES.map(p=>keyValue(esc(p.label),percent(1/PRIZES.length))).join('')}
      ${note('Вероятности указаны для обычного дня. Призы колеса не продаются за Stars.')}`];
    case 'prize': {
      const p=PRIZES[data.index];
      return ['Награда',`<div class="prize">${art(p.type==='coins'?'coin':p.type==='boost'?'clover':'gift',94)}
        <h2>${esc(p.label)}</h2><p>${p.type==='coins'?'Монеты уже на балансе.':p.type==='boost'?'Бонус учтён в твоей удаче.':'Теперь можно выбрать особую тему в профиле.'}</p></div>
        ${btn('close','Отлично','primary')}`];
    }
    case 'themes':return ['Оформление',`
      <div class="look-preview">
        <div class="sample-sign">${handle({name:'orbit01'})}${Array.from({length:12},(_,i)=>`<i style="--spin:${30*i}deg;--time:-${(i%4)*.36}s"></i>`).join('')}</div>
        <i class="sample-dial">${icon('star',17)}</i>
      </div>
      <h3>Тема</h3>
      <div class="theme-grid">${themes.map(t=>`<button class="choice" data-action="theme" data-theme="${t.id}" aria-pressed="${prefs.theme===t.id}" ${t.special&&!w.tickets?'disabled':''}><i class="swatch" style="background:${t.color}"></i><span>${t.label}${t.special?'<small>Билет с колеса</small>':''}</span>${prefs.theme===t.id?icon('check',16):t.special&&!w.tickets?icon('lock',16):''}</button>`).join('')}</div>
      <h3>Шрифт ников</h3>
      ${styleOptions('typeface',[['jet','JetBrains Mono'],['space','Space Mono']])}
      <h3>Частицы</h3>
      ${styleOptions('trail',[['classic','Искры'],['comet','Кометы'],['prism','Призмы']])}
      <h3>Цвета колеса</h3>
      ${styleOptions('dial',[['rainbow','Радуга'],['tide','Прилив'],['neon','Неон']])}
      ${note('Выбор сохраняется сразу. Оформление не меняет шансы. Покупки за Telegram Stars отключены.')}
      ${btn('close','Готово','primary')}`];
    case 'profile':return ['Профиль',`
      <div class="user-card">${art('avatar',66)}<div><h2>${esc(profiles[currentPlayer()])}</h2><small>Тестовый профиль · ${memoryOnly()?'до перезагрузки':'сохранение на устройстве'}</small></div></div>
      <div class="metrics">${[[v.rolls,'Круток'],[v.discoveries,'Открытий'],[v.owned.length,'Ников']].map(([n,s])=>`<div><b>${n}</b><small>${s}</small></div>`).join('')}</div>
      ${v.owned.length?`<div class="showcase">${[...v.owned].sort((a,b)=>Number(b.favorite)-Number(a.favorite)||b.price-a.price).slice(0,3).map(a=>`<button data-action="detail" ${itemAttrs(a)}>${handle(a)}</button>`).join('')}</div>`:''}
      ${link('themes','palette','Оформление',themes.find(t=>t.id===prefs.theme)?.label||'')}
      ${link('settings','settings','Настройки')}
      ${link('rules','medal','Об оригиналах')}
      ${link('examples','dice','Посмотреть анимации')}
      ${link('switch','auto','Сменить игрока',currentPlayer()==='me'?'Спутник':'Космонавт')}
      ${note('Два тестовых профиля используют общий рынок в этом браузере. Монеты и ники действуют только внутри игры.')}`];
    case 'settings':return ['Настройки',`
      ${toggle('sound','Звук')}${toggle('haptic','Вибрация')}${toggle('reduced','Меньше движения','Мягкое раскрытие без ярких вспышек')}${toggle('fast','Быстрые крутки')}
      ${toggle('hints','Подсказки')}${toggle('privacy','Скрыть имя в истории','Вместо псевдонима показывать скрытую подпись',v.hidden)}
      ${canExpand()?link('fullscreen','expand','Полноэкранный режим'):''}
      ${btn('close','Готово','primary')}`];
    case 'examples':return ['Анимации круток',`${note('Здесь можно посмотреть все варианты. Монеты не тратятся, примеры не попадают в коллекцию. Шансы в примерах условные.')}
      ${examples.map((item,n)=>`<button class="sheet-link" data-action="sample" data-variant="${n}">${icon('dice')}<span>${handle(item)}</span><small>${n<6?'Пример '+(n+1):lengthText(item.name.length)}</small>${icon('right',16)}</button>`).join('')}`];
    default: throw new Error('Экран недоступен');
  }
}
