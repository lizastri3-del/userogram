import { icon, coins, escape as esc } from './icons.js';
import { price } from './currency.js';

const tabs = { players: 'Игроки', names: 'Ники', words: 'Слова' };
const points = value => `${Number(value).toLocaleString('ru-RU')} оч.`;

function goal(rows, me) {
  if (!Number.isSafeInteger(me.score)) return '';
  if (me.rank === 1) {
    const second = rows.find(row => row.rank === 2);
    if (!second || !Number.isSafeInteger(second.score)) return 'Ты на первом месте';
    const lead = me.score - second.score;
    if (lead === 0) return 'Ты на первом месте · у второго столько же очков';
    return lead > 0 ? `Ты лидируешь на ${points(lead)}` : '';
  }
  const outside = me.rank > 30;
  const rival = rows.find(row => row.rank === (outside ? 30 : me.rank - 1));
  if (!rival || !Number.isSafeInteger(rival.score) || rival.score < me.score) return '';
  const needed = rival.score - me.score + 1;
  if (!Number.isSafeInteger(needed)) return '';
  const target = outside ? 'войти в топ-30' : `обойти игрока на ${rival.rank}-м месте`;
  return `${needed === 1 ? 'Очки равны. ' : ''}Ещё ${points(needed)}, чтобы ${target}`;
}

function progress(me, { rows }, bonuses, position, rules) {
  const target = goal(rows, me);
  const parts = [
    ['Выкуп коллекции', me.value],
    [`Завершённые этапы · ${me.stage - 1}`, (me.stage - 1) * bonuses.stage],
    [`Первооткрытия · ${me.discoveries}`, me.discoveries * bonuses.discovery],
    [`Оригиналы · ${me.originals}`, me.originals * bonuses.original],
  ];
  const valid = parts.every(([, n]) => Number.isSafeInteger(n) && n >= 0)
    && parts.reduce((sum, [, n]) => sum + n, 0) === me.score;
  return `<details class="rg-progress">
    <summary>
      ${position}<strong>${points(me.score)}</strong>
      ${target ? `<span class="rg-goal">${target}</span>` : ''}
      <span class="rg-toggle">${valid ? 'Из чего складываются очки' : 'Правила рейтинга'}</span>
    </summary>
    ${valid ? `<dl>${parts.map(([label, amount]) =>
      `<dt>${esc(label)}</dt><dd>${points(amount)}</dd>`).join('')}</dl>` : ''}
    ${rules}
  </details>`;
}

function entry(row, players) {
  const { rank, label, mine, demo, score } = row;
  const role = demo ? 'Демопродавец' : 'Игрок';
  const title = players ? esc(label) : `@${esc(row.name)}`;
  const detail = players ? `${role} · Этап ${esc(row.stage)}`
    : `${esc(label)} · ${role}${row.rarity ? ` · ${esc(row.rarity)}` : ''}`;
  const medal = rank <= 3 ? icon(rank === 1 ? 'crown' : 'medal', 18) : '';
  return `<li class="rg-row${mine ? ' rg-mine' : ''}" data-rank="${esc(rank)}" value="${esc(rank)}">
    <span class="rg-place">${medal}${esc(rank)}</span>
    <div class="rg-info"><strong${!players && row.name.length>8?' class="rg-name"':''}>${title}${mine ? ' <b>Ты</b>' : ''}</strong>
      <small>${detail}</small></div>
    <strong class="rg-score">${players ? points(score) : coins(Number(score))}</strong>
  </li>`;
}

export function rankingsSheet(v, tab = 'players') {
  if (!Object.hasOwn(tabs, tab)) tab = 'players';
  const board = v.rankings[tab];
  const { rows, place, total } = board;
  const players = tab === 'players';
  const best = rows.find(row => row.mine && row.rank === place);
  const list = !players && best ? [best, ...rows.filter(row => row !== best)] : rows;
  const { stage, discovery, original } = v.rankings.bonuses;
  const scope = v.online === true ? 'Рейтинг этого мира' : 'Рейтинг на этом устройстве';
  const rules = players
    ? `${price(1)} выкупа = 1 очко. +${esc(stage)} за каждый этап после первого, +${esc(discovery)} за первооткрытие, +${esc(original)} за оригинал в коллекции. При равенстве выше старший профиль.`
    : `${tab === 'words' ? 'Английские слова' : 'Ники'} в коллекциях по цене выкупа. При равной цене выше более ранний выпуск.`;
  const empty = tab === 'words' ? 'Английских слов в коллекциях пока нет.' : 'Рейтинг пока пуст.';
  const position = place ? `${players ? 'Твоё место' : 'Твоё лучшее место'} · ${esc(place)} из ${esc(total)}`
    : players ? '' : tab === 'words' ? 'У тебя пока нет слов' : 'У тебя пока нет ников';
  const heading = position ? `<strong class="rg-position">${icon('target', 17)}${position}</strong>` : '';
  const explanation = `<p class="rg-rules">${rules} Цена на рынке не влияет.</p>`;
  return ['Рейтинг', `<section class="rg">
    <small class="rg-scope">${icon('chart', 16)}${scope}</small>
    <div class="rg-tabs" role="group" aria-label="Категории рейтинга">
      ${Object.entries(tabs).map(([key, text]) => `<button type="button" data-action="rank-tab" data-tab="${key}" aria-pressed="${key === tab}">${text}</button>`).join('')}
    </div>
    ${players && best ? progress(best, board, v.rankings.bonuses, heading, explanation)
      : (total ? heading : '') + explanation}
    ${total ? `<ol class="rg-list${!players && best ? ' rg-pinned' : ''}">${list.map(row => entry(row, players)).join('')}</ol>`
      : `<p class="rg-empty">${icon('cards', 28)}${empty}</p>`}
  </section>`];
}
