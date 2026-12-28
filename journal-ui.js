import { icon, coins, escape as esc } from './icons.js';

function meter(value, goal) {
  const width = 100 * Math.min(value, goal) / goal;
  return `<div class="jr-meter"><span aria-hidden="true"><i style="width:${width}%"></i></span>${value} / ${goal}</div>`;
}

function badgeCard(b) {
  return `<article class="jr-card${b.ready ? ' jr-ready' : ''}">
    <div class="jr-line"><h3>${esc(b.title)}</h3>
      ${b.claimed ? `<span class="jr-done">${icon('check', 16)} Получено</span>` : coins(b.reward, 16)}
    </div>
    <p>${esc(b.description)}</p>
    ${b.claimed ? '' : b.ready
      ? `<button type="button" data-action="badge" data-id="${esc(b.id)}" aria-label="Получить награду: ${esc(b.title)}">Получить награду</button>`
      : meter(b.progress, b.goal)}
  </article>`;
}

function achievements({ badges, completed, title, next }) {
  const order = b => b.ready ? 0 : b.claimed ? 2 : 1;
  const ready = badges.filter(b => b.ready);
  const total = ready.reduce((sum,b) => sum + b.reward, 0);
  return `<header class="jr-summary">
    <div class="jr-line"><strong>${icon('medal', 20)}${esc(title)}</strong>${completed} из ${badges.length}</div>
    <p>${next ? `До титула «${esc(next.title)}»: ${completed} из ${next.goal} достижений.` : 'Все достижения открыты!'}</p>
    <p>Находки учитываются даже после сдачи ника. Каждую награду можно получить один раз.</p>
    ${ready.length>1?`<button class="primary wide" data-action="badges">Забрать все (${ready.length}) ${coins(total,17)}</button>`:''}
    <div class="jr-reward" role="status"></div>
  </header>
  ${[...badges].sort((a, b) => order(a) - order(b)).map(badgeCard).join('')}`;
}

function albumView({ words, categories, sets, goal }) {
  return `<header class="jr-summary">
    <div class="jr-line"><strong>${icon('cards', 20)}Слов: ${words}</strong>Трио: ${sets}</div>
    <p>В альбом попадают английские слова из твоих круток. После продажи они остаются здесь. Повторы считаются один раз.</p>
    <p>Собери по ${goal} разных слова в каждой категории. За первое трио есть награда в достижениях.</p>
  </header>
  ${words ? categories.map(({ category, words }) => `<article class="jr-card">
    <div class="jr-line"><h3>${esc(category)}</h3>${words.length >= goal
      ? `<span class="jr-done">${icon('check', 16)} Трио собрано</span>` : ''}</div>
    ${meter(Math.min(words.length, goal), goal)}
    <ul class="jr-words">${words.map(w => `<li>
      <b lang="en">@${esc(w.name)}</b><span>${esc(w.label)}</span>
      ${w.first ? '<small>Первооткрытие</small>' : ''}
    </li>`).join('')}</ul>
  </article>`).join('') : `<p class="jr-empty">${icon('sparkle', 26)}Первое найденное слово откроет свою категорию.</p>`}`;
}

export function journalSheet(v, tab = 'badges') {
  const { journal } = v;
  const album = tab === 'album';
  return ['Мой журнал', `<section class="jr">
    <div class="jr-tabs" role="group" aria-label="Раздел журнала">
      <button type="button" data-action="journal-tab" data-tab="badges" aria-pressed="${!album}">Достижения${journal.ready ? ` · ${journal.ready}` : ''}</button>
      <button type="button" data-action="journal-tab" data-tab="album" aria-pressed="${album}">Альбом слов</button>
    </div>
    ${album ? albumView(journal.album) : achievements(journal)}
  </section>`];
}
