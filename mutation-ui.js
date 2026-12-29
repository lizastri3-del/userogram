import { escape as esc, icon, percent } from './icons.js';
import { mutationOf, mutations, mutationChance } from './mutations.js';
import { mutationBadge } from './mutation-art.js';
import { card } from './cards.js';
import { itemAttrs } from './pages.js';

const examples={echo:'moon',constellation:'avatar',discharge:'abc7',mirror:'level',
  code:'n1ght',split:'nova',singularity:'void'};
const pairs=[
  ['Бесконечность','echo','mirror','M12 12C3 0-2 19 6 16C11 15 13 9 18 8C26 5 21 24 12 12Z'],
  ['Ошибка 404','code','split','M8 5L2 12L8 19M16 5L22 12L16 19M14 4L10 20'],
  ['Грозовое небо','constellation','discharge','M6 16A4 4 0 0 1 5 8A7 7 0 0 1 18 9A4 4 0 0 1 18 17M13 10L10 15H14L11 21']
];
const count=(v,id)=>v.mutationCounts?.[id]??0;
const found=(v,id)=>count(v,id)>0;

export function mutationProgress(v) {
  return `${mutations.filter(m=>found(v,m.id)).length} / ${mutations.length}`;
}

function pairMark(v,[label,left,right,path]) {
  const a=mutationOf({mutation:left}), b=mutationOf({mutation:right});
  const progress=Number(found(v,left))+Number(found(v,right));
  const ready=progress===2;
  return `<div class="mu-pair${ready?' unlocked':''}" style="--first:${a.color};--second:${b.color}">
    <span class="mu-medallion"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg></span>
    <span><b>${label}</b><small>${a.label} + ${b.label}</small></span>
    <strong>${ready?icon('check',16)+'Открыто':`${progress} / 2`}</strong>
  </div>`;
}

export function mutationSheet(v,id) {
  const owned=v.owned.filter(i=>mutationOf(i));
  const m=mutationOf({mutation:id})??mutationOf(owned[0])??mutations.find(x=>found(v,x.id))??mutations[0];
  const held=owned.filter(i=>i.mutation===m.id);
  const item=held[0];
  const specimen=item??{name:examples[m.id],mutation:m.id};
  return ['Мутации',`<div class="mu-album">
    <div class="mu-summary"><span>Найдено в крутках</span><strong>${mutationProgress(v)}</strong></div>
    <div class="mu-progress" aria-hidden="true">${mutations.map(x=>`<i style="--ink:${found(v,x.id)?x.color:'var(--line)'}"></i>`).join('')}</div>
    <div class="mu-feature" style="--ink:${m.color}">
      ${item?`<button data-action="detail" class="mu-preview" ${itemAttrs(item)}>${card(item)}</button>`:
        `<div class="mu-preview">${card(specimen)}</div>`}
      <div class="mu-detail"><b>${m.label}</b><strong>${percent(m.chance)}</strong></div>
      <p>${esc(m.description)}</p>
      <div class="mu-detail"><small>Выпало: ${count(v,m.id)}</small><small>В коллекции: ${held.length}</small></div>
      ${item?`<button class="mu-open" data-action="mutation-items" data-id="${m.id}">Мои ники с этой мутацией ${icon('right',16)}</button>`:''}
    </div>
    <div class="mu-list" role="group" aria-label="Виды мутаций">${mutations.map(x=>
      `<button data-action="mutation-show" data-id="${x.id}" aria-pressed="${x===m}" style="--ink:${x.color}">
        ${mutationBadge({mutation:x.id},true)}<span>${x.label}</span><b>${percent(x.chance)}</b>
        <span class="mu-check" aria-label="${found(v,x.id)?'Найдено':'Ещё не выпадала'}">${found(v,x.id)?icon('check',16):''}</span>
      </button>`).join('')}</div>
    <h3>Парные знаки</h3>
    <p>Найди обе мутации в крутках, чтобы открыть знак в альбоме. Карточки останутся у тебя.</p>
    ${pairs.map(pair=>pairMark(v,pair)).join('')}
    <h3>Как получить мутацию</h3>
    <p>У каждого выданного в крутке ника свой шанс — ${percent(mutationChance)}. При ×4 это четыре отдельных розыгрыша. Во время Luck Time мутация разыгрывается один раз для каждого победителя. Удача и цена ника на неё не влияют.</p>
    <p>Выпуск может получить одну мутацию вместе с особым изданием. Она сохраняется при перекрутке и передаче другому игроку. Конструктор и покупка не открывают находку в альбоме.</p>
    <p>Автопродажа пропустит ник, автокрутка остановится. Выкуп, пыль и доход не изменятся. После продажи игре запись в альбоме останется, а у нового выпуска будет свой розыгрыш.</p>
  </div>`];
}
