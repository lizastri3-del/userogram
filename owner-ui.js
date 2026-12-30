import { escape as esc, icon } from './icons.js';
import { price, rub } from './currency.js';
import { grades } from './editions.js';
import { mutationOf } from './mutations.js';

const sections={
  overview:['Обзор','chart'], nickname:['Ник','cards'], player:['Игрок','people'],
  market:['Рынок','market'], payments:['Stars','star'], audit:['Журнал','history'],
};
const statuses={paid:'Оплачено',refunded:'Возврат',pending:'Ждём подтверждения',open:'Счёт создан',expired:'Срок истёк'};
const fields={
  nickname:['Ник без пробелов','@pizza',13],
  player:['Код игрока','20 знаков',20],
  market:['Номер лота','lot-123',20],
};
const number=n=>Number.isSafeInteger(n)?n.toLocaleString('ru-RU'):'—';
const stamp=at=>Number.isSafeInteger(at)?new Date(at).toLocaleString('ru-RU',{
  day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'UTC',
})+' UTC':'—';
const note=text=>`<p class="ow-note">${esc(text)}</p>`;
const row=(text,value)=>`<div class="ow-row"><span>${esc(text)}</span><b>${esc(value)}</b></div>`;
const star=n=>n==null?'—':`${number(n)} ★`;
const amount=n=>Number.isSafeInteger(n)?price(n):'—';
const alert=text=>`<div class="ow-alert" role="alert">${icon('info',18)}<span>${esc(text)}</span></div>`;
const metric=(name,value)=>`<div class="ow-metric"><b>${number(value)}</b><span>${name}</span></div>`;
const sectionName=op=>Object.hasOwn(sections,op)?sections[op][0]:'Запрос';
const review=(n,pending)=>n?alert(`Нужна сверка. Профилей: ${number(n)}.${pending==null?'':` Событий в очереди: ${number(pending)}.`}`):'';

export function ownerAvailable(view,now) {
  return view?.online===true && view.owner===true && Number.isSafeInteger(view.ownerUntil) && now<view.ownerUntil;
}

export function ownerQuery(operation,value='',edition='') {
  const raw=value.trim().toLowerCase();
  if(operation==='nickname'){
    const name=raw.replace(/^@/,'');
    if(!/^[a-z0-9]+(?:_[a-z0-9]+)?$/.test(name)||name.length>12)
      throw Error('Нужен ник из 1–12 латинских букв и цифр. Можно одно подчёркивание внутри.');
    const issue=edition.trim();
    if(issue&&(!/^[1-9]\d*$/.test(issue)||!Number.isSafeInteger(+issue)))
      throw Error('Укажи номер выпуска от 1 или оставь поле пустым.');
    return {operation,name,...(issue?{edition:+issue}:{})};
  }
  if(operation==='player'){
    if(!/^[a-f0-9]{20}$/.test(raw))throw Error('Проверь код из раздела «Моя сеть». В нём 20 знаков.');
    return {operation,code:raw};
  }
  if(operation==='market'&&raw){
    const id=raw.replace(/^lot-/,'');
    if(!/^[1-9]\d*$/.test(id)||!Number.isSafeInteger(+id))throw Error('Укажи номер лота. Например, lot-123.');
    return {operation,lot:`lot-${id}`};
  }
  if(!Object.hasOwn(sections,operation))throw Error('Выбери раздел.');
  return {operation};
}

function search(operation,query) {
  if(!Object.hasOwn(fields,operation))return '';
  const [label,placeholder,length]=fields[operation];
  const value=query?.name??query?.code??query?.lot??'';
  return `<div class="ow-search">
    <label>${label}<input id="owner-value" type="text" autocomplete="off" autocapitalize="off"
      spellcheck="false" maxlength="${length}" value="${esc(value)}" placeholder="${placeholder}" enterkeyhint="search"></label>
    ${operation==='nickname'?`<label class="ow-edition">Выпуск<input id="owner-edition" type="text" inputmode="numeric"
      autocomplete="off" maxlength="16" value="${esc(query?.edition??'')}" placeholder="Последний" enterkeyhint="search"></label>`:''}
    <button class="primary" data-action="owner-search" aria-label="Найти">${icon('search')}</button>
  </div>${operation==='player'?note('Попроси код из профиля → «Моя сеть». Подойдёт код общего мира.'):''}`;
}

function overview(d) {
  return `${review(d.reviews)}<div class="ow-stats">
    ${metric('Игроки',d.players)}${metric('Крутки',d.rolls)}
    ${metric('У владельцев',d.held)}${metric('Лоты',d.lots)}
    ${metric('Открыто ников',d.names)}${metric('Мутации',d.mutations)}
  </div>${note('Крутки считаются по выданным никам. Мутации — все находки в крутках, включая сданные игре. Ники на рынке входят в коллекции владельцев.')}`;
}

function nickname(d) {
  const reason={melt:'Переплавлен',reroll:'Перекручен',closed:'Выпуск закрыт'}[d.reason];
  const source={builder:'Конструктор',reroll:'Перекрутка',spin:'Крутка',device:'С устройства'}[d.source];
  return `<div class="ow-hero"><strong>@${esc(d.name)}</strong><small>Выпуск ${number(d.edition)} из ${number(d.total)}</small></div>
    ${row('Статус',d.closed?reason:d.lot?'На рынке':'В коллекции')}
    ${d.closed?'':row('Владелец',d.owner)}
    ${row('Первооткрыватель',d.finder)}
    ${row('Выпущен',stamp(d.issuedAt))}${row('Источник',source)}
    ${row('Редкость',grades[d.grade]?.label??'—')}
    ${d.design?row('Издание',d.design):''}${row('Мутация',mutationOf(d)?.label??'Нет')}
    ${d.closed?'':row('Выкуп',amount(d.price))}
    ${d.lot?`<button class="ow-entry" data-action="owner-lot" data-lot="${esc(d.lot.id)}"><span>${esc(d.lot.id)}</span>
      <b>${amount(d.lot.ask)}</b>${icon('right',16)}</button>`:''}
    ${d.edition!==d.total?`<button class="secondary" data-action="owner-issue" data-name="${esc(d.name)}">Последний выпуск · №${number(d.total)}</button>`:''}`;
}

function issueButton(d,caption) {
  return `<button class="ow-entry" data-action="owner-issue" data-name="${esc(d.name)}" data-edition="${esc(d.edition)}">
    <span>@${esc(d.name)}<small>${esc(caption)} · №${number(d.edition)}</small></span><b>${amount(d.ask)}</b>${icon('right',16)}</button>`;
}
function player(d) {
  return `${review(d.review?1:0,d.pending)}
    <div class="ow-hero"><strong>${esc(d.label)}</strong><small>В игре с ${stamp(d.createdAt)}</small></div>
    ${row('Баланс в игре',rub(d.rubles))}${row('Ников / лотов',number(d.held)+' / '+number(d.lots))}
    ${row('Крутки',number(d.rolls))}${row('Открытия',number(d.discoveries))}${row('Мутации',number(d.mutations))}
    ${row('Оплаченные ★',star(d.stars))}${row('Долг после возврата',star(d.debt))}
    <h3>Последние счета</h3>${d.orders===null?note('Данных о счетах нет.'):
      d.orders.length?d.orders.map(x=>row(statuses[x.status],star(x.amount))).join(''):note('Нет сохранённых счетов.')}
    ${d.trades.length?`<h3>Последние сделки</h3>${d.trades.map(t=>issueButton(t,t.side==='buy'?'Покупка':'Продажа')).join('')}`:''}`;
}

function market(d) {
  return `<h3>Активных лотов: ${number(d.total)}</h3>${d.lots.map(x=>issueButton(x,x.id)).join('')}
    ${note(d.lots.length?'Нажми на лот, чтобы проверить выпуск. Без поиска показаны до 12 последних лотов.':'Сейчас на рынке нет выставленных ников.')}`;
}
function payments(d,ready) {
  const signal=ready===true?'Подтверждена':ready===false?'Нет подтверждения':'Неизвестна';
  return `${review(d.reviews,d.pending)}${row('Готовность к оплате',signal)}
    ${note('Статус относится к новым счетам. Подтверждения и возвраты проверяются отдельно.')}
    <h3>Telegram Stars</h3>${d.orders===null?note('Данных о счетах нет.'):Object.entries(statuses).map(([id,title])=>{
      const rec=d.orders.find(x=>x.status===id);
      return row(title,`${number(rec?.count??0)} · ${star(rec?.amount??0)}`);
    }).join('')}
    ${note('Указаны количество и сумма сохранённых счетов. Оплаченные показаны без возвратов. Истёкшие счета могут удаляться при новом запросе.')}`;
}
function audit(d) {
  return `<h3>Просмотры владельца</h3>${note('До 30 предыдущих запросов. Метка связывает повторные проверки одного объекта.')}
    ${d.entries.length?d.entries.map(e=>`<div class="ow-event">
      <span>${esc(sectionName(e.operation))}</span><b>${e.outcome==='ok'?'Готово':e.outcome==='missing'?'Не найдено':'Отказ'}</b>
      <small>${stamp(e.at)}</small>${e.subject?`<code>${esc(e.subject.slice(-8))}</code>`:''}
    </div>`).join(''):note('Пока нет записей.')}`;
}

export function ownerPanel({tab,query,loading,error,result}) {
  const render={overview,nickname,player,market,payments,audit};
  const empty={nickname:'Такой выпуск не найден.',player:'Игрок с этим кодом не найден.',market:'Лот не выставлен.'};
  const body=loading?'<p role="status" class="ow-note">Проверяем…</p>':error?alert(error):
    !result?'':result.data===null?note(empty[tab]??'Данных нет.'):render[tab](result.data,result.ready);
  return `<section class="ow-panel">
    <div class="ow-top"><span>${icon('lock',15)} Только чтение</span>
      ${query?`<button data-action="owner-refresh" ${loading?'disabled':''}>${icon('history',16)} Обновить</button>`:''}</div>
    <div class="ow-tabs" role="group" aria-label="Разделы панели">${Object.entries(sections).map(([id,[label,image]])=>
      `<button data-action="owner-tab" data-tab="${id}" aria-pressed="${tab===id}">${icon(image,17)}${label}</button>`).join('')}</div>
    ${search(tab,query)}
    <div class="ow-result" aria-live="polite">${result?`<small>Снимок · ${stamp(result.at)}</small>`:''}${body}</div>
  </section>`;
}
