const LIMIT = 30;
const archived = id => /^demo:[0-2]$/.test(id);
const bonuses = Object.freeze({ stage: 500, discovery: 10, original: 25 });

function board(rows) {
  rows.sort((a, b) => b.score - a.score || a.time - b.time);
  const personal = rows.findIndex(row => row.mine);
  const top = rows.slice(0, LIMIT);
  if (personal >= LIMIT) top.push(rows[personal]);
  return {
    total: rows.length,
    place: personal < 0 ? null : personal + 1,
    rows: top.map(({ time, ...row }, i) => ({
      ...row, rank: i === LIMIT ? personal + 1 : i + 1,
    })),
  };
}

export function rankings(state, id, priceFor, wordInfo) {
  const players = new Map();
  for (const [key, p] of Object.entries(state.players)) {
    if (archived(key)) continue;
    const stage = p.tree?.stage ?? 1;
    const discoveries = p.discoveries ?? 0;
    players.set(key, {
      label: p.hidden ? 'Скрыто' : p.label,
      mine: key === id,
      stage, discoveries, originals: 0, value: 0, time: p.createdAt,
      score: (stage - 1) * bonuses.stage + discoveries * bonuses.discovery,
    });
  }

  const names = [], words = [];
  for (const [name, { issues }] of Object.entries(state.names)) {
    const issue = issues.at(-1);
    const player = players.get(issue?.owner);
    if (!player) continue;
    const score = issue.value ?? priceFor(name,issue);
    player.value += score;
    player.score += score;
    if (issues.length === 1) {
      player.originals++;
      player.score += bonuses.original;
    }
    const row = {
      name, edition: issues.length, score, time: issue.issuedAt,
      label: player.label, mine: player.mine,
    };
    names.push(row);
    const word = wordInfo(name,issue);
    if (word) words.push({ ...row, rarity: word.label });
  }
  return { bonuses, players: board([...players.values()]), names: board(names), words: board(words) };
}

// Object.entries перечисляет индексы массива по возрастанию, затем остальные
// ключи в порядке создания. Это последний критерий стабильной сортировки.
function keyOrder(key, sequence) {
  const index = Number(key);
  return Number.isInteger(index) && index >= 0 && index < 2 ** 32 - 1 && String(index) === key
    ? index : 2 ** 32 + sequence;
}

function compare(a, b) {
  return b.score - a.score || a.time - b.time || a.order - b.order;
}

function position(rows, row) {
  let lo = 0, hi = rows.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (compare(rows[mid], row) < 0) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function indexedBoard(rows, personal, id, words = false) {
  const place = personal ? position(rows, personal) + 1 : null;
  const top = rows.slice(0, LIMIT);
  if (place > LIMIT) top.push(personal);
  return {
    total: rows.length, place,
    rows: top.map((row, i) => {
      const { label, owner } = row.player ?? row;
      const mine = owner === id;
      const rank = i === LIMIT ? place : i + 1;
      const { score } = row;
      if (row.player) {
        const { name, edition, rarity } = row;
        const item = { name, edition, score, label, mine };
        if (words) item.rarity = rarity;
        item.rank = rank;
        return item;
      }
      const { stage, discoveries, originals, value } = row;
      return { label, mine, stage, discoveries, originals, value, score, rank };
    }),
  };
}

// Один экземпляр на живой state. После каждой операции обновляются все её
// участники; для сделки порядок покупателя и продавца не важен.
export class RankingIndex {
  #state;
  #priceFor;
  #wordInfo;
  #profiles = new Map();
  #order = new Map();
  #players = [];
  #names = [];
  #words = [];

  constructor(state, priceFor, wordInfo) {
    this.#state = state;
    this.#priceFor = priceFor;
    this.#wordInfo = wordInfo;
    // Сохраняем место даже у сданных имён: повторный выпуск ключ не меняет.
    for (const name of Object.keys(state.names)) this.#order.set(name, keyOrder(name, this.#order.size));
    for (const id of Object.keys(state.players)) if(!archived(id)) this.#update(id, true);
    for (const rows of [this.#players, this.#names, this.#words]) rows.sort(compare);
  }

  refresh(ids) {
    const changed = [];
    for (const id of new Set(ids)) {
      if (archived(id) || !Object.hasOwn(this.#state.players, id)) continue;
      const p = this.#state.players[id];
      const player = this.#profiles.get(id);
      if (player) {
        player.label = p.hidden ? 'Скрыто' : p.label;
        let dirty = player.stage !== (p.tree?.stage ?? 1) || player.discoveries !== (p.discoveries ?? 0)
          || player.owned.size !== p.owned.length || player.time !== p.createdAt;
        // Сначала убрать старые строки у всех участников, затем добавить новые.
        for (const [name, row] of player.owned) {
          const { issues } = this.#state.names[name];
          const issue = issues.at(-1);
          if (issue.owner === id && issues.length === row.edition && issue.issuedAt === row.time) continue;
          this.#names.splice(position(this.#names, row), 1);
          if (row.word) this.#words.splice(position(this.#words, row), 1);
          player.owned.delete(name);
          dirty = true;
        }
        if (!dirty) continue;
        this.#players.splice(position(this.#players, player), 1);
      }
      changed.push(id);
    }
    // При пакетной регистрации или нескольких сериях порядок ids может
    // отличаться от порядка создания ключей. Обычная сделка ключей не создаёт.
    if (changed.length > 1) {
      const added = new Set(changed.filter(id => !this.#profiles.has(id)));
      if (added.size > 1) {
        for (const id of Object.keys(this.#state.players)) {
          if (added.has(id)) this.#register(id);
        }
      }
      const issuers = changed.filter(id => this.#state.players[id].owned.some(name => !this.#order.has(name)));
      if (issuers.length > 1) {
        for (const name of Object.keys(this.#state.names)) {
          if (!this.#order.has(name)) this.#order.set(name, keyOrder(name, this.#order.size));
        }
      }
    }
    for (const id of changed) this.#update(id, false);
  }

  #register(id) {
    const p = this.#state.players[id];
    const player = {
      owner: id, order: keyOrder(id, this.#profiles.size), owned: new Map(),
      label: p.hidden ? 'Скрыто' : p.label,
    };
    this.#profiles.set(id, player);
    return player;
  }

  #update(id, initial) {
    const p = this.#state.players[id];
    const player = this.#profiles.get(id) ?? this.#register(id);
    player.time = p.createdAt;
    player.stage = p.tree?.stage ?? 1;
    player.discoveries = p.discoveries ?? 0;
    player.value = player.originals = 0;
    player.best = player.bestWord = null;
    // issue() добавляет каждый новый ник в начало owned.
    for (let i = p.owned.length - 1; i >= 0; i--) {
      const name = p.owned[i];
      let row = player.owned.get(name);
      if (!row) {
        const { issues } = this.#state.names[name];
        const issue = issues.at(-1);
        const word = this.#wordInfo(name,issue);
        if (!this.#order.has(name)) this.#order.set(name, keyOrder(name, this.#order.size));
        row = {
          player, name, edition: issues.length, time: issue.issuedAt,
          score: issue.value ?? this.#priceFor(name,issue), order: this.#order.get(name), word: !!word, rarity: word?.label,
        };
        player.owned.set(name, row);
        this.#insert(this.#names, row, initial);
        if (word) this.#insert(this.#words, row, initial);
      }
      player.value += row.score;
      if (row.edition === 1) player.originals++;
      if (!player.best || compare(row, player.best) < 0) player.best = row;
      if (row.word && (!player.bestWord || compare(row, player.bestWord) < 0)) player.bestWord = row;
    }
    player.score = (player.stage - 1) * bonuses.stage + player.discoveries * bonuses.discovery
      + player.value + player.originals * bonuses.original;
    this.#insert(this.#players, player, initial);
  }

  #insert(rows, row, initial) {
    if (initial) rows.push(row);
    else rows.splice(position(rows, row), 0, row);
  }

  view(id) {
    const player = this.#profiles.get(id);
    return {
      bonuses,
      players: indexedBoard(this.#players, player, id),
      names: indexedBoard(this.#names, player?.best, id),
      words: indexedBoard(this.#words, player?.bestWord, id, true),
    };
  }
}
