import { icon, coins, percent, escape as esc } from './icons.js';
import { treeView } from './tree.js';

// Coordinates shared by the SVG connections and the HTML buttons.
const center = [50, 49];
const points = [[29, 26], [11, 61], [71, 26], [89, 61], [40, 82], [68, 82]];
const glyphs = [
  'M12 12C2 14 1 7 5 7 4 2 12 1 12 12ZM12 12C10 2 17 1 17 5 22 4 23 12 12 12ZM12 12C22 10 23 17 19 17 20 22 12 23 12 12ZM12 12C14 22 7 23 7 19 2 20 1 12 12 12ZM12 12Q11 19 4 22',
  'M3 16 2 6l6 5 4-8 4 8 6-5-1 10ZM4 20h16M12 12v1',
  'M8 5H5v16h14V5h-3M9 3h6v4H9zM8 14l3 3 5-6',
  'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9 2l3 5 3-5ZM12 10v6m-3-3h6M5.7 6.7l2 2m8.6 8.6 2 2m0-12.6-2 2m-8.6 8.6-2 2',
  'M3 20 9 4h2l6 16M5 15h10M19 3q0 4 4 4-4 0-4 4 0-4-4-4 4 0 4-4Z',
  'M12 5a8.5 8.5 0 1 1-8 12M9 2h6m-3 0v3m6 2 2-2M2 9h6m-7 4h5m8-4-4 5h4l-2 4',
  'M12 1C13 8 16 11 23 12 16 13 13 16 12 23 11 16 8 13 1 12 8 11 11 8 12 1ZM5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1'
];
const glyph = i => `<svg class="tree-symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[i]}"/></svg>`;
const dust = n => `<span class="tree-dust">${icon('sparkle',18)}${n.toLocaleString('ru-RU')}</span>`;
// В шапке узкого экрана оставляем место кнопкам. Полное число — в подсказке и описании.
const barDust = n => n<100000 ? dust(n) :
  `<span class="tree-dust">${icon('sparkle',18)}${n.toLocaleString('ru-RU',{notation:'compact',maximumFractionDigits:1})}</span>`;
const full = node => node.level >= node.max;
const nodeTitle = node => node.id==='quests'?'Задания у колеса':node.title;

function stageProgress(t) {
  if (t.buyback == null) return '';
  return `<div class="tree-progress" aria-live="polite">
    <span>Выкуп ${t.buyback===t.nextBuyback?`<strong>+${t.buyback}%</strong> · макс.`:`<b>+${t.buyback}%</b> → <strong>+${t.nextBuyback}%</strong>`}</span>
    <span>${t.ready?'Нажми «Перейти»':`До перехода ${barDust(t.remainingCost)}`}</span>
  </div>`;
}

function map(t, selected) {
  const links = t.nodes.map((node,i)=>{
    const from = i%2 ? points[i-1] : center;
    const to = points[i];
    const bright = selected?.branch === node.branch || node.level > 0;
    return `<g class="tree-b${node.branch} ${node.locked?'sealed':bright?'lit':''}">
      <path d="M${from}L${to}" vector-effect="non-scaling-stroke"/>
      <circle cx="${(from[0]+to[0])/2}" cy="${(from[1]+to[1])/2}" r=".7"/>
    </g>`;
  }).join('');
  const buttons = t.nodes.map((node,i)=>{
    const [x,y] = points[i];
    const state = node.locked?'sealed':full(node)?'complete':node.cost<=t.dust?'available':'';
    const label = `${esc(nodeTitle(node))}, уровень ${node.level} из ${node.max}${node.locked?', закрыто':''}`;
    return `<button class="tree-node tree-b${node.branch} ${state}" style="left:${x}%;top:${y}%"
      data-action="tree-node" data-id="${esc(node.id)}" aria-label="${label}" aria-pressed="${node===selected}">
      ${glyph(i)}<span class="tree-pips" aria-hidden="true">${Array.from({length:node.max},(_,j)=>`<i class="${j<node.level?'filled':''}"></i>`).join('')}</span>
      ${node.locked||full(node)?`<span class="tree-mark">${icon(node.locked?'lock':'check',13)}</span>`:''}
    </button>`;
  }).join('');
  return `<div class="tree-map" role="group" aria-label="Дерево улучшений">
    <svg class="tree-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <ellipse cx="50" cy="49" rx="43" ry="40"/><ellipse cx="50" cy="49" rx="29" ry="29"/>
      ${links}
    </svg>
    ${buttons}
    <button class="tree-node tree-core ${t.ready?'ready':''}" style="left:${center[0]}%;top:${center[1]}%"
      data-action="${t.ready?'ascend':'tree-node'}" data-id="center" aria-label="Переход на этап ${t.stage+1}, ${t.filled} из ${t.total}" aria-pressed="${!selected}">
      <svg class="tree-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" pathLength="${t.total}" stroke-dasharray="${t.filled} ${t.total}"/></svg>
      ${glyph(6)}<b>${t.filled}/${t.total}</b>
    </button>
  </div>`;
}

function questBonus(t,node,quests) {
  const current=t.bonuses.quests;
  const next=full(node)?current:treeView({history:[],tree:{levels:{quests:node.level+1}}}).bonuses.quests;
  // У уже выполненной цели сумма могла сохраниться с прошлого этапа.
  const pending=quests.filter(q=>!q.claimed&&q.progress<q.goal);
  const q=pending.find(q=>q.id==='repeat')||pending[0]||quests.find(q=>!q.claimed)||quests[0];
  const text=`<p><strong>+${next}% к ₽</strong> за ${quests.length} задания у колеса. Сезонные награды и XP не меняются.</p>`;
  if(!q)return text;
  const label={repeat:'За повтор',rolls:`За ${q.goal} крутки`,first:'За открытия',week:'За неделю'}[q.id]||q.title;
  // В профиле уже целые игровые единицы после округления вниз. Сначала
  // восстанавливаем базу, затем считаем новый процент до перевода в ₽.
  const base=Math.ceil(q.reward*100/(100+current));
  const after=Math.floor(base*(100+next)/100);
  return `${text}<div class="tree-example" data-quest="${esc(q.id)}">
    <span>${esc(label)}</span>${coins(q.reward)}
    ${!pending.length?`<strong>${q.claimed?'Получено':'К выдаче'}</strong>`:
      full(node)?'':`${icon('right',16)}<strong>${coins(after)}</strong>`}
  </div>`;
}

function detail(t,node,wordRate,quests) {
  const gain=t.luckGain??(t.stage<=10?1:0);
  if (!node) return `<div class="tree-detail tree-next">
    <h2>Этап ${t.stage+1} ${coins(t.reward)}</h2>
    <p>${t.stage===1?'<strong>×2 навсегда</strong> · ':''}${gain?`+${gain} п. п. к удаче и её пределу навсегда.`:'Награда за завершение этапа.'}${t.extraReward?` В сумме доплата ${coins(t.extraReward)}.`:''}</p>
    ${t.ready?`<button class="primary" data-action="ascend">Перейти на этап ${t.stage+1} ${icon('right',18)}</button>`:
      `<button class="secondary" data-action="tree-info">${icon('lock',17)}Прокачай все узлы · ${t.filled}/${t.total}</button>`}
  </div>`;
  const b = t.bonuses;
  const values = [`${100+b.luck}%`,`${150+b.cap}%`,`+${b.quests}%`,`+${b.wheel}%`,percent(wordRate/100),`${10-b.freeMinutes} мин`];
  const required = t.nodes.find(n=>n.id===node.requires);
  let action;
  if (node.locked && required) {
    action = `<button class="secondary tree-required" data-action="tree-node" data-id="${esc(required.id)}">${icon('lock',16)}
      <span>${esc(nodeTitle(required))}: ${required.level}/${required.max} · <strong>нужен ур. ${required.max}</strong></span>${icon('right',15)}</button>`;
  } else if (full(node)) {
    action = `<div class="tree-max">${icon('check',18)}Максимальный уровень</div>`;
  } else {
    const short = node.cost-t.dust;
    action = `<button class="${short>0?'secondary':'primary'}" data-action="skill" data-id="${esc(node.id)}" ${short>0||node.locked?'disabled':''}>
      ${short>0?`Не хватает ${short} · Цена`:'Улучшить за'} ${dust(node.cost)}
    </button>`;
  }
  const description=node.id==='wheel'?'К выигрышу в ₽ на колесе: +10% / +20%.':node.id==='freeMinutes'?'Восстановление заряда и ожидание бесплатной крутки: −2 / −4 минуты.':esc(node.description);
  return `<div class="tree-detail tree-b${node.branch}">
    <h2><span>${esc(nodeTitle(node))} <small>${node.level}/${node.max}</small></span><b>${node.id==='luck'?'База':'Сейчас'} ${values[t.nodes.indexOf(node)]}</b></h2>
    ${node.id==='quests'?questBonus(t,node,quests):`<p>${description}</p>`}${action}
  </div>`;
}

export function treePage(v,selectedId) {
  const t = v.tree;
  const selected = t.ready || selectedId==='center' ? null :
    t.nodes.find(n=>n.id===selectedId) ?? t.nodes.filter(n=>!n.locked&&!full(n)).sort((a,b)=>a.cost-b.cost)[0];
  const stars = [[8,22],[37,8],[77,49],[32,66],[55,73],[93,28],[22,81],[61,12],[80,89],[17,43]];
  return `<section class="tree-page scroll-box" aria-label="Рост">
    <div class="tree-sky${t.buyback!=null?' tree-with-progress':''}">
      <div class="galaxy" aria-hidden="true">${stars.map(([x,y],i)=>`<i class="glint" style="--gx:${x}%;--gy:${y}%;--gs:${3+i%5}px;--delay:-${i*.6}s"></i>`).join('')}</div>
      <div class="tree-bar">
        <h1>Этап ${t.stage}</h1>
        <button class="tree-pass" data-action="double-info" aria-haspopup="dialog"
          aria-label="Крутка ×2: ${v.shop.treeMulti?'получена навсегда':'награда за первый этап'}">${icon(v.shop.treeMulti?'check':'gift',15)}×2</button>
        <button data-action="tree-info" aria-label="Звёздная пыль: ${t.dust}. Как играть">${barDust(t.dust)}${icon('info',17)}</button>
        <button class="quiet speaker" data-action="rankings" aria-label="Рейтинг">${icon('medal',22)}</button>
      </div>
      ${stageProgress(t)}
      ${map(t,selected)}
    </div>
    <div aria-live="polite">${detail(t,selected,v.wordRate,v.quests)}</div>
  </section>`;
}

function luckTerms(t) {
  if(t.permanentLuck==null)return t.stage<=10?'<p>Базовая удача и её предел вырастут на 1 процентный пункт.</p>':'';
  return `<p>Постоянная удача: <strong>+${t.permanentLuck} → +${t.permanentLuck+t.luckGain} п. п.</strong>
    Базовая удача и её предел вырастут на ${t.luckGain} п. п. Временные уровни узлов считаются отдельно.</p>`;
}
function stageTerms(t) {
  const missing = Math.max(0,t.remainingCost-t.dust);
  return `<p>Все улучшения этапа ${t.stage} стоят <strong>${t.stageCost.toLocaleString('ru-RU')} пыли</strong>.
    ${t.ready?'Все уровни куплены.':`Осталось потратить ${t.remainingCost.toLocaleString('ru-RU')}. ${missing?`Нужно собрать ещё ${missing.toLocaleString('ru-RU')}.`:'Пыли хватает.'}`}
    Сам переход бесплатный.</p>
    <p>Выкуп игрой: ${t.extraReward?`сохраняется максимум <strong>+${t.buyback}%</strong>. В награду уже входит доплата ${coins(t.extraReward)} за этот переход.`:
      `сейчас <strong>+${t.buyback}%</strong>, после нажатия «Перейти» — <strong>+${t.nextBuyback}%</strong>.
      Первые 10 переходов дают по 5 п. п. навсегда, до +50%. С 11-го за каждый переход в награду входит разовая доплата ${coins(500)}.`}</p>`;
}

function buybackInfo() {
  return `<p>Игра дороже выкупает и ранее собранные, и новые ники. При +5%: <strong>${coins(100)} → ${coins(105)}</strong>.
    Бонус действует при автоматической и групповой продаже. В заказах он увеличивает только базовую часть выплаты. Цена лота не меняется.</p>`;
}

export function treeSheet(key,v) {
  const t = v.tree;
  const hasBuyback = t.buyback != null;
  const duo = `<div class="tree-duo"><b>×2</b><div><strong>${v.shop.treeMulti?'Режим ×2 открыт навсегда':'Крутка ×2 навсегда'}</strong>
    <span>Два ника за нажатие. Каждый расходует одну крутку и занимает место в коллекции.</span></div></div>`;
  if(key==='double-info'){
    const earned=v.shop.treeMulti;
    const first=hasBuyback && (earned?treeView({history:[]}):t);
    return [earned?'Награда за первый этап':'Как открыть ×2',`${duo}
      ${earned?'<p>Первый этап дерева пройден. Режим останется доступен после перехода на следующие этапы и окончания покупок.</p>':`
        <div class="tree-goal"><span>Этап 1</span><strong>${t.filled} / ${t.total}</strong>
          <progress aria-label="Улучшения первого этапа" value="${t.filled}" max="${t.total}"></progress></div>
        <p>${t.ready?'Всё готово! Перейди на этап 2 через звезду в центре дерева.':'Заполни оба ромба у каждого навыка. Нажми на звезду в центре и перейди на этап 2.'}</p>
        <p class="note">Звёздную пыль для улучшений дают за крутки. За каждый ник — 1, за английское слово — ещё 2.</p>`}
      ${hasBuyback?`<p>Все улучшения первого этапа стоят ${first.stageCost} пыли. Сам переход бесплатный.
        ${earned?'За переход на этап 2 получено':'Нажми «Перейти», чтобы получить'}: ${coins(first.reward)}, ×2 навсегда,
        +${first.luckGain??1} п. п. к удаче и её пределу, +${first.nextBuyback}% к выкупу игрой.
        При каждом переходе сохраняются остаток пыли и ×2.</p>${buybackInfo()}`:''}
      ${earned?'<button class="primary wide" data-action="count" data-count="2" data-home="1">Выбрать ×2</button>':
        `<button class="primary wide" data-action="tree-open" data-id="${t.ready?'center':''}">К дереву улучшений ${icon('right',18)}</button>`}`];
  }
  const reward = `<div class="info-bar">${icon('sparkle')}Награда за переход <strong>${coins(t.reward)}</strong></div>`;
  const reset = `<p class="note">Уровни узлов и их временные бонусы сбросятся. Ники, места в коллекции, слоты, баланс и остаток звёздной пыли сохранятся. ${hasBuyback?'Режим ×2 останется навсегда.':''}</p>`;
  if (key==='ascend') return [`Перейти на этап ${t.stage+1}?`,`
    ${t.stage===1?duo:''}${reward}
    ${hasBuyback?stageTerms(t)+buybackInfo():''}
    ${luckTerms(t)}
    ${reset}
    ${v.quests?.some(q=>!q.claimed&&q.progress>=q.goal)?'<p class="note">Награды за выполненные задания сохранят повышенную сумму до обновления заданий.</p>':''}
    <div class="pair"><button class="secondary wide" data-action="close">Отмена</button>
      <button class="primary wide" data-action="confirm-ascend" ${t.ready?'':'disabled'}>Перейти</button></div>`];
  if (key==='tree-info') return ['Дерево улучшений',`
    <div class="info-bar">${icon('sparkle')}Звёздная пыль <strong>${t.dust.toLocaleString('ru-RU')}</strong></div>
    <p>За каждый ник из крутки ты получаешь 1 пылинку, за английское слово — ещё 2. За находки до появления словаря начислено по 1 пылинке.</p>
    <p>Выбери узел и потрать пыль на улучшение. Ромбы под значком показывают уровни. Заполни оба, чтобы открыть следующий узел ветви.</p>
    <div class="kv"><span>Этап ${t.stage}</span><b>${t.filled} / ${t.total}</b></div>
    ${hasBuyback?`<p>Цена полных этапов с 1-го по 5-й: 60, 90, 126, 168 и 216 пыли.</p>${stageTerms(t)}${buybackInfo()}`:''}
    ${luckTerms(t)}
    <p>Когда все узлы заполнены, нажми на центральную звезду. ${t.permanentLuck!=null?'Первые 10 переходов дают по 2 процентных пункта к удаче и её пределу. С 11-го каждый даёт ещё по 1 пункту навсегда.':'Первые 10 переходов добавляют по 1 процентному пункту к удаче и её пределу.'}</p>
    ${duo}${t.stage===1?'<p>Перейди на этап 2, чтобы получить ×2.</p>':''}${reward}${reset}
    <button class="secondary wide" data-action="close">Понятно</button>`];
}
