import { icon, coins, escape as esc } from './icons.js';

const tabs = { players: 'Игроки', names: 'Ники', words: 'Слова' };

function entry(row, players) {
  const { rank, label, mine, demo, score } = row;
  const role = demo ? 'Демопродавец' : 'Игрок';
  const title = players ? esc(label) : `@${esc(row.name)}`;
  const detail = players ? `${role} · Этап ${esc(row.stage)}`
    : `${esc(label)} · ${role}${row.rarity ? ` · ${esc(row.rarity)}` : ''}`;
  const medal = rank <= 3 ? icon(rank === 1 ? 'crown' : 'medal', 18) : '';
  return `<li class="rg-row${mine ? ' rg-mine' : ''}" data-rank="${esc(rank)}">
    <span class="rg-place">${medal}${esc(rank)}</span>
    <div class="rg-info"><strong>${title}${mine ? ' <b>Ты</b>' : ''}</strong>
      <small>${detail}</small></div>
    <strong class="rg-score">${players ? `${esc(Number(score).toLocaleString('ru-RU'))} оч.` : coins(Number(score), 15)}</strong>
  </li>`;
}

export function rankingsSheet(v, tab = 'players') {
  if (!Object.hasOwn(tabs, tab)) tab = 'players';
  const { rows, place, total } = v.rankings[tab];
  const players = tab === 'players';
  const { stage, discovery, original } = v.rankings.bonuses;
  const scope = v.online === true ? 'Рейтинг этого мира' : 'Рейтинг на этом устройстве';
  const rules = players
    ? `1 сотая монеты выкупа = 1 очко. +${esc(stage)} за каждый этап после первого, +${esc(discovery)} за первооткрытие, +${esc(original)} за оригинал в коллекции. При равенстве выше старший профиль.`
    : `${tab === 'words' ? 'Английские слова' : 'Ники'} в коллекциях по цене выкупа. При равной цене выше более ранний выпуск.`;
  const empty = tab === 'words' ? 'Английских слов в коллекциях пока нет.' : 'Рейтинг пока пуст.';
  const position = place ? `${players ? 'Твоё место' : 'Твоё лучшее место'} · ${esc(place)} из ${esc(total)}`
    : tab === 'words' ? 'У тебя пока нет слов' : 'У тебя пока нет ников';
  return ['Рейтинг', `<section class="rg">
    <small class="rg-scope">${icon('chart', 16)}${scope}</small>
    <div class="rg-tabs" role="group" aria-label="Категории рейтинга">
      ${Object.entries(tabs).map(([key, text]) => `<button type="button" data-action="rank-tab" data-tab="${key}" aria-pressed="${key === tab}">${text}</button>`).join('')}
    </div>
    ${total ? `<strong class="rg-position">${icon('target', 17)}${position}</strong>` : ''}
    <p class="rg-rules">${rules} Цена на рынке не влияет.</p>
    ${total ? `<ol class="rg-list">${rows.map(row => entry(row, players)).join('')}</ol>`
      : `<p class="rg-empty">${icon('cards', 28)}${empty}</p>`}
  </section>`];
}
