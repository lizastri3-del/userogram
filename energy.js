const CAP = 8, MINUTE = 60_000, CYCLE = 7_200_000;
const interval = p => (10 - 2 * (p.tree?.levels?.freeMinutes ?? 0)) * MINUTE;

// Состояние таймера меняется только при пополнении или списании. Заряды
// сверх обычных восьми можно хранить и тратить без срока действия.
function snapshot(p, now, events={}) {
  const {count=CAP, at=now, progress=0} = p.energy ?? {};
  if (count >= CAP) return {count,at:now,progress:0};
  // Отсчитываем только ту часть ускорения, которая пересеклась с ожиданием.
  const elapsed = Math.min(CAP * 10 * MINUTE, Math.max(0,now-at));
  const overlap=(start,end)=>Math.max(0,Math.min(end,now)-Math.max(start,now-elapsed));
  let fast=overlap(events.energyStart??0,events.energyEnd??0);
  for(const window of events.energyWindows??[])fast+=overlap(window.start,window.end);
  const ticks = progress + (elapsed-fast)*(CYCLE/interval(p)) + fast*(CYCLE/40_000);
  const total = Math.min(CAP,count + Math.floor(ticks / CYCLE));
  return {count:total,at:Math.max(at,now),progress:total===CAP ? 0 : ticks%CYCLE};
}

export function energyView(p, now, events={}) {
  const {count,progress,at} = snapshot(p,now,events);
  const fast = Math.max(0,(events.energy||0)-at);
  const need = CYCLE-progress;
  const boosted = Math.min(fast,Math.ceil(need/(CYCLE/40_000)));
  const remain = Math.max(0,need-boosted*(CYCLE/40_000));
  return {count,max:CAP,nextAt:count>=CAP?0:at+boosted+Math.ceil(remain/(CYCLE/interval(p)))};
}

export function addEnergy(p, count, now, events={}) {
  const current = snapshot(p,now,events);
  const total = current.count + count;
  if (!Number.isSafeInteger(count) || !Number.isSafeInteger(total) || total < 0)
    throw Error('Недостаточно зарядов.');
  p.energy = {...current,count:total,progress:total>=CAP ? 0 : current.progress};
}

// Сначала используется гарантированный выпуск, затем запас, затем игровые ₽.
export function spinCost(v,count,now) {
  const tickets = Math.min(count,v.shop.freeSpins.length);
  const charges = Math.min(count-tickets,v.energy.count);
  const units = (count-tickets-charges)*100;
  const rescue = count===1 && units>v.coins && v.freeAt<=now;
  return {tickets,charges,units:rescue ? 0 : units,rescue};
}

// Сумма, которую игрок видит до запуска всей серии.
export function autoCost(v,count,runs,now) {
  const reserve=v.shop.freeSpins.length+v.energy.count+Number(spinCost(v,count,now).rescue);
  return Math.max(0,runs*count-reserve)*100;
}
