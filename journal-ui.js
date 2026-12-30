import { icon, coins, escape as esc } from './icons.js';
import { wordInfo, WORD_CATEGORIES } from './words.js';
import { priceFor } from './engine.js';

// Показываем, какие награды останутся доступны, когда ников станет меньше.
export function beforeSale(v, items) {
  if (!v.journal?.ready) return '';
  const left = v.owned.length - items.length;
  const originals = v.owned.filter(i => i.edition === 1).length;
  const after = originals - items.filter(i => i.edition === 1).length;
  const ready = v.journal.badges.filter(b => b.ready &&
    ((b.id === 'originals' && originals >= b.goal && after < b.goal) ||
     (b.id === 'shelf' && v.owned.length >= b.goal && left < b.goal)));
  if (!ready.length) return '';
  const names = ready.map(b => `«${esc(b.title)}»`).join(' и ');
  const sum = ready.reduce((total,b) => total + b.reward, 0);
  return `<button type="button" class="choice jr-risk" data-action="journal">${icon('medal',20)}
    <span>В журнале · ${coins(sum)}<small>${names}. Награду можно забрать и после продажи.</small></span>${icon('right',16)}</button>`;
}

function meter(value, goal) {
  const width = 100 * Math.min(value, goal) / goal;
  return `<div class="jr-meter"><span aria-hidden="true"><i style="width:${width}%"></i></span>${value} / ${goal}</div>`;
}

export const badgeTitle = b => b.id==='first' ? `Первые ${b.goal} открытий` : b.title;

function badgeCard(b) {
  const title=esc(badgeTitle(b));
  return `<article data-task="${esc(b.id)}" class="jr-card${b.ready ? ' jr-ready' : ''}">
    <div class="jr-line"><h3>${title}</h3>
      ${b.claimed ? `<span class="jr-done">${icon('check', 16)} Получено</span>` : coins(b.reward)}
    </div>
    <p>${esc(b.description)}</p>
    ${b.claimed ? '' : b.ready
      ? `<button type="button" data-action="badge" data-id="${esc(b.id)}" aria-label="Получить награду: ${title}">Получить награду</button>`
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
    <p>После продажи ников достижения сохраняются. Каждую награду можно получить один раз.</p>
    ${ready.length>1?`<button class="primary wide" data-action="badges">Забрать все (${ready.length}) ${coins(total)}</button>`:''}
    <div class="jr-reward" role="status"></div>
  </header>
  ${[...badges].sort((a, b) => order(a) - order(b)).map(badgeCard).join('')}`;
}

function wordCard(word, owned) {
  const {name, first} = word;
  const {label,tier,bonus} = {...wordInfo(name), ...word, ...(first == null && owned.get(name)?.word)};
  return `<li data-tier="${esc(tier)}">
    <b lang="en">@${esc(name)}</b>
    <span>${esc(label)}${bonus != null ? ` · +${coins(bonus)}` : ''}</span>
    ${first ? '<small>Первооткрытие</small>' : ''}
    ${owned.has(name) ? '<small class="jr-mine">В коллекции</small>' : ''}
  </li>`;
}

function topicLink(category, count, goal) {
  const done = count >= goal;
  return `<button type="button" class="jr-topic${done?' complete':''}" data-action="album-topic" data-topic="${esc(category)}">
    <span>${esc(category)}</span>${done ? `<small>${icon('check',15)} Трио</small>` : `<small>${count} / ${goal}</small>`}
    ${icon('right',16)}</button>`;
}

export function wordLookup(v, input) {
  const text = input.trim();
  if (!text) return '';
  if (!/^@?[a-zA-Z]{1,12}$/.test(text)) return '<p>Введи английское слово из 3–12 букв, можно с @.</p>';
  const name = text.replace(/^@/,'').toLowerCase();
  const info = wordInfo(name);
  if (!info) {
    const similar = WORD_CATEGORIES.flatMap(group => group.words.filter(w => w.startsWith(name)))
      .sort((a,b) => a.length - b.length).slice(0,5);
    if (!similar.length) return '<p>Такого слова пока нет в словаре игры.</p>';
    return `<p>Похожие слова</p><div class="jr-suggestions">${similar.map(w =>
      `<button type="button" data-action="word-lookup" data-name="${esc(w)}">@${esc(w)}</button>`).join('')}</div>`;
  }
  const group = v.journal.album.categories.find(g => g.category === info.category);
  const found = group?.words.find(w => w.name === name);
  const mine = v.owned?.find(i => i.name === name);
  const price = mine?.price ?? priceFor(name);
  const issue = {...info,...mine?.word};
  return `<article class="jr-card jr-match" data-tier="${issue.tier}">
    <div class="jr-line"><b lang="en">@${esc(name)}</b>${Number.isFinite(price) ? `<span>Выкуп ${coins(price)}</span>` : ''}</div>
    <p>${esc(issue.label)} слово · Надбавка +${coins(issue.bonus)}${mine?'':' · Цена нового выпуска без бонусов дня'}</p>
    <p>${found ? found.first ? 'Твоё первооткрытие' : 'Есть в альбоме' : 'В крутках не найдено'}${mine ? ' · В коллекции' : ''}</p>
    ${topicLink(info.category,group?.words.length??0,v.journal.album.goal)}
  </article>`;
}

export function albumTopic(v, category) {
  const group = WORD_CATEGORIES.find(g => g.category === category);
  if (!group) throw Error('Категория не найдена.');
  const { categories, goal } = v.journal.album;
  const words = categories.find(g => g.category === category)?.words ?? [];
  const found = new Set(words.map(w => w.name));
  const owned = new Map(v.owned.map(i => [i.name,i]));
  const missing = group.words.filter(name => !found.has(name));
  return [category, `<section class="jr">
    <header class="jr-summary">
      <div class="jr-line"><strong>Открыто ${words.length} из ${group.words.length}</strong>${words.length>=goal?'Трио собрано':'До трио: '+(goal-words.length)}</div>
      ${meter(Math.min(words.length,goal),goal)}
      <p>У найденных слов указана надбавка первой находки. В альбом засчитываются только твои крутки.</p>
    </header>
    ${words.length ? `<h3>Твои находки</h3><ul class="jr-words">${words.map(w=>wordCard(w,owned)).join('')}</ul>` : ''}
    ${missing.length ? `<h3>Осталось найти · ${missing.length}</h3>
      <ul class="jr-words jr-missing">${missing.map(name=>wordCard({name,...wordInfo(name)},owned)).join('')}</ul>` : ''}
  </section>`];
}

function albumView(v, input) {
  const { words, categories, sets, goal } = v.journal.album;
  const owned = new Map(v.owned?.map(i => [i.name,i]));
  const opened = new Set(categories.map(g=>g.category));
  const unopened = WORD_CATEGORIES.filter(g=>!opened.has(g.category));
  const remaining = g => g.words.length >= goal ? Infinity : goal - g.words.length;
  const sorted = [...categories].sort((a,b)=>remaining(a)-remaining(b) || b.words.length-a.words.length);
  return `<header class="jr-summary">
    <div class="jr-line"><strong>${icon('cards', 20)}Слов: ${words}</strong>Трио: ${sets}</div>
    <p>Открыто категорий: ${categories.length} из ${WORD_CATEGORIES.length}. Найди ${goal} разных слова одной темы. За первое трио есть награда.</p>
    <p>В альбом попадают слова из твоих круток. После продажи они остаются здесь.</p>
  </header>
  <div class="search">${icon('search',18)}<input type="search" autocapitalize="off" autocomplete="off" spellcheck="false"
    id="word-search" maxlength="13" value="${esc(input)}" placeholder="Слово из 3–12 букв · @fox" aria-label="Поиск по словарю"></div>
  <div class="jr-result" role="status">${wordLookup(v,input)}</div>
  ${words ? sorted.map(({ category, words }) => `<article class="jr-card">
    ${topicLink(category,words.length,goal)}
    <ul class="jr-words">${words.slice(-goal).map(w=>wordCard(w,owned)).join('')}</ul>
    ${words.length>goal ? `<p>Всего найдено: ${words.length}</p>` : ''}
  </article>`).join('') : `<p class="jr-empty">${icon('sparkle', 21)}Первое найденное слово откроет свою категорию.</p>`}
  ${unopened.length?`<h3>Ещё не открыты · ${unopened.length}</h3><div class="jr-unopened">${unopened.map(g=>topicLink(g.category,0,goal)).join('')}</div>`:''}`;
}

export function journalSheet(v, tab = 'badges', input = '') {
  const { journal } = v;
  const album = tab === 'album';
  return ['Мой журнал', `<section class="jr">
    <div class="jr-tabs" role="group" aria-label="Раздел журнала">
      <button type="button" data-action="journal-tab" data-tab="badges" aria-pressed="${!album}">Достижения и титулы${journal.ready ? ` · ${journal.ready}` : ''}</button>
      <button type="button" data-action="journal-tab" data-tab="album" aria-pressed="${album}">Альбом слов</button>
    </div>
    ${album ? albumView(v,input) : achievements(journal)}
  </section>`];
}
