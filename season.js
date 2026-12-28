import {credit, rub} from './currency.js';
import {addEnergy} from './energy.js';
import {boost, shopView} from './shop.js';

const DAY = 86_400_000;
const START = Date.UTC(2026, 11, 22) / DAY;
const STEP = 80;
const MAX_XP = 49 * STEP;
const calendar = [
  [20000, 0], [30000, 1], [50000, 2], [75000, 2],
  [100000, 3], [125000, 3], [200000, 4]
].map(([cash, grade]) => ({cash, grade}));

const cash = thousands => ({cash: thousands * 1000});
const energy = energy => ({energy});
const reroll = rerolls => ({rerolls});
const luck = (luck, minutes) => ({luck, minutes});
const slots = slots => ({slots});
const pass = [
  [cash(20), cash(40)], [energy(10), energy(20)],
  [reroll(1), reroll(2)], [cash(40), luck(3,15)],
  [luck(2,15), cash(75)], [cash(60), energy(30)],
  [energy(15), reroll(3)], [reroll(2), luck(3,60)],
  [cash(100), cash(125)], [luck(3,15), slots(5)],
  [cash(125), cash(200)], [energy(20), reroll(5)],
  [cash(150), cash(250)], [reroll(3), energy(100)],
  [cash(200), cash(350)], [energy(50), luck(3,120)],
  [cash(250), reroll(10)], [luck(3,60), cash(500)],
  [cash(350), slots(5)], [cash(500), cash(1000)]
];
for (const [free, vip, stars] of [
  [100,150,0], [150,250,2], [250,400,0], [400,650,3], [600,1000,0], [800,1500,4]
]) {
  pass.push([cash(free), cash(vip)], [energy(5), energy(8)], [reroll(1), reroll(2)],
    [luck(2,5), luck(2,10)], stars ? [{stars}, {stars:stars+1}] : [slots(1), slots(1)]);
}
pass[49] = [{cash:1000000, stars:4, imperial:true}, {cash:2000000, stars:5}];

const missions = {
  day: [
    ['rolls',25,'Разминка','Сделай 25 круток',10000,50],
    ['sales',10,'Быстрые продажи','Продай 10 ников',8000,50],
    ['repeats',4,'Двойное совпадение','Поймай 4 ника с парой одинаковых знаков подряд',12000,50],
    ['originals',3,'Мини-тур','Выпусти 3 оригинальных ника',10000,50]
  ],
  week: [
    ['rolls',120,'Марафон','Сделай 120 круток за неделю',60000,100],
    ['sales',50,'Большой оборот','Продай 50 ников',50000,100],
    ['words',3,'Словарь','Поймай 3 слова',75000,100],
    ['orders',3,'На заказ','Выполни 3 заказа',90000,100]
  ],
  badges: [
    ['rolls',1000,'Мастер круток','Сделай 1 000 круток',250000,200],
    ['sales',500,'Предприниматель','Продай 500 ников',200000,200],
    ['repeats',100,'Парный знак','Поймай 100 ников с повтором подряд',150000,200],
    ['words',25,'Знаток слов','Поймай 25 слов',250000,200],
    ['originals',100,'Первооткрыватель','Выпусти 100 оригинальных ников',200000,200],
    ['orders',30,'Постоянный поставщик','Выполни 30 заказов',300000,200]
  ]
};
const tabs = Object.keys(missions);
const ready = item => item.ready;
const hasVip = vip => vip === 1 || vip === 2;

// Each period keeps only its counters and receipts. Viewing a rollover never writes a save.
function snapshot(p, now) {
  const day = Math.floor(now / DAY);
  const season = Math.floor((day - START) / 30) + 1;
  const week = Math.floor((day + 3) / 7);
  const prev = p.season ?? {};
  const active = prev.season === season;
  return {
    day, week, season, xp: active ? prev.xp : 0,
    claimed: active ? [...prev.claimed] : [],
    last:prev.last, streak:prev.streak ?? 0,
    counts:{
      day: day === prev.day ? {...prev.counts.day} : {},
      week: week === prev.week ? {...prev.counts.week} : {},
      badges: {...prev.counts?.badges}
    }
  };
}

function tasks(s, tab) {
  return missions[tab].map(([stat,goal,title,text,cash,baseXp]) => {
    // -1 is the receipt for the unique mission for this stat and period.
    const value = s.counts[tab][stat] ?? 0;
    const claimed = value === -1;
    const xp = Math.min(baseXp, Math.max(0,MAX_XP - s.xp));
    return {id:`${tab}-${stat}`, stat, goal, title, text, cash, xp, xpLimited:xp < baseXp,
      progress:claimed ? goal : value, claimed, ready:value >= goal};
  });
}

function nextDay(s) {
  return s.last === s.day || s.last === s.day - 1 ? s.streak % 7 : 0;
}
function calendarReward(index,vip) {
  const {cash,grade}=calendar[index];
  const tier=hasVip(vip)?vip:0;
  if(!tier)return {cash,grade};
  return {cash:cash*(1+tier*.5),grade,energy:[0,8,20][tier],rerolls:index===6?[0,1,3][tier]:0};
}

function permanentSpace(p,now) {
  // Temporary VIP space must not consume a permanent reward.
  const {extraSlots} = shopView({...p,shop:{...p.shop,vipUntil:0,plusUntil:0}},now);
  return Math.max(0,140 - p.capacity - extraSlots);
}

function slotReward(reward,space) {
  return {...reward, slots:Math.min(reward.slots,space), permanentSlots:140-space};
}

export function seasonView(p, now, vip) {
  const s = snapshot(p,now);
  const space = permanentSpace(p,now);
  const level = Math.floor(s.xp / STEP) + 1;
  const rewards = pass.map((pair,i) => pair.map((reward,branch) => {
    const claimed = s.claimed.includes(i * 2 + branch);
    const prize = reward.slots ? slotReward(reward,space) : reward;
    return {...prize, claimed, ready:!claimed && i < level && (!branch || hasVip(vip))};
  }));
  const lists = Object.fromEntries(tabs.map(tab => [tab,tasks(s,tab)]));
  const taken = s.last === s.day;
  const index = nextDay(s);
  const tomorrow = taken ? calendarReward(index,shopView(p,(s.day+1)*DAY).vip) : undefined;
  return {
    day:s.day, season:s.season, daysLeft:START + s.season * 30 - s.day,
    dayLeft:(s.day + 1) * DAY - now, level, xp:level === 50 ? STEP : s.xp % STEP,
    calendar:{index, taken, days:calendar.map((_,i)=>calendarReward(i,vip)), ...(taken?{tomorrow}:{})},
    rewards, missions:lists,
    ready:!taken || rewards.some(pair => pair.some(ready)) || tabs.some(tab => lists[tab].some(ready))
  };
}

export function seasonProgress(p, now, {rolls=0,sales=0,repeats=0,words=0,originals=0,orders=0}={}) {
  const s = snapshot(p,now);
  const delta = {rolls,sales,repeats,words,originals,orders};
  if (s.day < p.season?.day) throw Error('Обнови время игры.');
  for (const tab of tabs) {
    const counts = s.counts[tab];
    for (const [stat,goal] of missions[tab]) {
      const n = delta[stat];
      if (!Number.isSafeInteger(n) || n < 0) throw Error('Неверный прогресс.');
      if (n && counts[stat] !== -1) counts[stat] = Math.min(goal,(counts[stat] ?? 0) + n);
    }
  }
  p.season = s;
}

function grant(p, r, now) {
  // Проверяем всю награду до первой записи: в одном сундуке бывают и ₽,
  // и звёзды, и гарантия. Отказ не должен погасить право на получение.
  const shop = {...p.shop};
  const draft = {...p,shop};
  for (const key of ['rerolls','stars','imperial']) {
    if (!r[key]) continue;
    const total = (shop[key] ?? 0) + Number(r[key]);
    if (!Number.isSafeInteger(total) || total < 0) throw Error('Превышен лимит наград.');
    shop[key] = total;
  }
  if (r.cash) credit(draft,r.cash);
  if (r.energy) addEnergy(draft,r.energy,now);
  if (r.luck) boost(draft,r.luck,r.minutes,now);
  if (r.grade != null) shop.freeSpins = [...(shop.freeSpins ?? []),r.grade];
  let message = r.imperial ? 'Imperial Edition на следующей крутке!' : 'Награда получена';
  if (r.slots) {
    const {slots:n} = slotReward(r,permanentSpace(p,now));
    shop.bonusSlots = (shop.bonusSlots ?? 0) + n;
    message = n ? `Постоянные места: +${n}` : '+0 мест · Уже 140 постоянных мест';
  }
  Object.assign(p,draft);
  return message;
}

export function seasonAct(p, action, now, vip) {
  const s = snapshot(p, now);
  if (s.day < p.season?.day) throw Error('Обнови время игры.');
  if (Object.hasOwn(action,'reward')) throw Error('Неверная награда.');
  let message;
  switch (action.type) {
    case 'calendar': {
      if (action.day !== s.day || s.last === s.day) throw Error('Бонус на сегодня недоступен.');
      const index = nextDay(s);
      const reward=calendarReward(index,vip);
      const {cash,energy,rerolls}=reward;
      grant(p,reward,now);
      s.last = s.day;
      s.streak = index + 1;
      message = `+${rub(cash)} и бесплатная крутка${energy?` · +${energy} ⚡`:''}${rerolls?` · перекрутки +${rerolls}`:''}`;
      break;
    }
    case 'mission': {
      if (action.day !== s.day) throw Error('Обнови список заданий.');
      const tab = tabs.find(t => missions[t].some(([stat]) => `${t}-${stat}` === action.id));
      const q = tab && tasks(s,tab).find(q => q.id === action.id);
      if (!q?.ready) throw Error('Награда за задание недоступна.');
      credit(p,q.cash);
      s.counts[tab][q.stat] = -1;
      s.xp += q.xp;
      message = `Награда · +${rub(q.cash)} · +${q.xp} XP${q.xpLimited?' · Максимальный уровень':''}`;
      break;
    }
    case 'pass': {
      const {level,season,vip:premium} = action;
      if (season !== s.season || !Number.isInteger(level) || level < 1 || level > pass.length ||
          (level - 1) * STEP > s.xp) throw Error('Уровень недоступен.');
      if (typeof premium !== 'boolean' || (premium && !hasVip(vip))) throw Error('Ветка недоступна.');
      const key = (level - 1) * 2 + Number(premium);
      if (s.claimed.includes(key)) throw Error('Награда уже получена.');
      message = grant(p,pass[level - 1][Number(premium)],now);
      s.claimed.push(key);
      break;
    }
    default: throw Error('Неизвестная награда.');
  }
  p.season = s;
  return {message};
}
