import { UNIT, credit, rub } from './currency.js';

const HOUR=3_600_000;
const VIP_RATE=[100,120,140];
// Сначала фиксируется заработанное со старой коллекцией и предыдущим VIP.
// Все доли ₽ сохраняются до сбора. При продаже накопления не пропадают.
export function incomeAt(p,units,now) {
  const base=Math.min(23_000,Math.floor(units*UNIT/200));
  const {vipUntil=0,plusUntil=0}=p.shop??{};
  const rate=n=>Math.floor(base*VIP_RATE[n]/100);
  const vip=vipUntil>now ? plusUntil>now ? 2 : 1 : 0;
  const perHour=rate(vip);
  const old=p.income ?? {at:now,ticks:0};
  // Заполняем накопитель с начала паузы. После окончания подписки
  // более низкий лимит не может отнять уже заработанные доли ₽.
  const elapsed=Math.max(0,Math.min(8*HOUR,now-old.at));
  const upgraded=expiry=>Math.max(0,Math.min(elapsed,expiry-old.at));
  const v=upgraded(vipUntil),plus=upgraded(Math.min(vipUntil,plusUntil));
  // Остаток предыдущей выплаты уже заработан и не занимает место
  // в следующих восьми часах. У старых сохранений есть только ticks.
  const carry=old.carry??(old.ticks<HOUR?old.ticks:0);
  let ticks=old.ticks, cap=old.cap;
  let previous=old.base===base ? old.perHour : undefined;
  function accrue(current,ms) {
    if(previous===undefined || current>previous) {
      // Новая коллекция или улучшение ставки: обычный лимит, с защитой накоплений.
      cap=Math.max(ticks,8*HOUR*current+carry);
    }else if(current<previous){
      // При окончании VIP меняется только цена оставшегося времени. Разрез
      // интервала покупкой или сохранением не должен менять сумму выдачи.
      const rest=cap-ticks;
      cap=ticks+Math.floor(rest/previous)*current+Math.floor((rest%previous)*current/previous);
    }
    ticks=Math.min(cap,ticks+ms*current);
    previous=current;
  }
  if(plus)accrue(rate(2),plus);
  if(v>plus)accrue(rate(1),v-plus);
  if(elapsed>v)accrue(base,elapsed-v);
  accrue(perHour,0);
  const amount=Math.floor(ticks/HOUR);
  const saved={at:Math.max(old.at,now),ticks,carry,base,perHour,cap};
  return {saved,view:{perHour,amount,limit:Math.floor(cap/HOUR)}};
}

export function collectIncome(p,income) {
  const {amount}=income.view;
  if (amount<1) throw Error('Пока нечего забирать. Оставь ники в коллекции, чтобы копить доход.');
  credit(p,amount);
  const ticks=income.saved.ticks%HOUR;
  p.income={at:income.saved.at,ticks,carry:ticks};
  return {amount,message:`Доход · +${rub(amount)}`};
}

export const meltDust=(grade,double=false)=>([1,2,3,5,8,12,16,24,36,50,55,60,65,70][grade]??1)*(double?2:1);

const standard=['Новичок','Искатель','Следопыт','Коллекционер','Хранитель имён','Легенда юзерограма'];
const album=[[1,'Словолов'],[3,'Книжная душа'],[5,'Лексикограф'],[10,'Мастер слов']];

export function titlesFor(p,journal) {
  const titles=standard.map((label,j)=>({id:`rank${j}`,label,unlocked:journal.completed>=j*3,
    description:j?`Достижений: ${Math.min(j*3,journal.completed)} / ${j*3}`:'Доступно с начала игры'}));
  for (const [n,label] of album)titles.push({id:`album${n}`,label,unlocked:journal.album.sets>=n,
    description:`Трио в альбоме: ${Math.min(n,journal.album.sets)} / ${n}`});
  for (const [n,label] of [[100000,'Меценат'],[1000000,'Хранитель событий']]) {
    titles.push({id:`donor${n}`,label,unlocked:(p.contribution??0)>=n,description:`Вклад в события от ${rub(n)}`});
  }
  const title=titles.find(t=>t.id===p.title && t.unlocked)?.label ?? journal.title;
  return {title,titles};
}

export function chooseTitle(p,journal,id) {
  const title=titlesFor(p,journal).titles.find(t=>t.id===id);
  if (!title?.unlocked)throw Error('Этот титул пока закрыт.');
  p.title=id;
  return {message:`Выбран титул «${title.label}»`};
}
