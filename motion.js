import { isDiscovery } from './discovery.js';
import { framePressure, mountSky } from './spectacle.js';

// Время от начала набора, позиции с единицы. Вторая крутка: 12,1–19,2 в записи.
const scenes = [
  { duration: 6000, wait: [1, 4], first: 3650 },
  { duration: 7100, wait: [7, 4], first: 4220, tint: '#b59aff' },
  { duration: 7100, wait: [4, 7], first: 4000, tint: '#6aaeff' },
  { duration: 6100, wait: [6, 3], first: 3710 },
  { duration: 5000, wait: [3], span: 5 },
  { duration: 4100, wait: [] },
];
const single = { duration: 3420, wait: [1] };
const pair = { duration: 4410, wait: [1, 2], span: 2, first: 1930 };
// Спокойный режим показывает неподвижные точки и открывает буквы по порядку.
// Длительность как у барабанов; покупка ускорения по-прежнему действует.
const calm = { duration: 2570 };
const burstDuration = 610;
const waveDuration = 720;
const tones = ['#7ecaff', '#92aaff', '#b69bff', '#bd95ed', '#8ca7ff',
  '#6ddcd4', '#78c6f5', '#93b4e0', '#a8bdd9'];
const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 6 });

function pattern({ traits = [] }) {
  if (traits.some(t => /последоват|sequence/i.test(t))) return 'sequence';
  if (traits.some(t => /повтор|две подряд|repeat/i.test(t))) return 'repeat';
}

const wordTiers = [
  null,
  { label: 'Звёздный', color: '#73eaff' },
  { label: 'Лунный', color: '#e5afff' },
  { label: 'Солнечный', color: '#ffcb82' },
];

function wordRarity(item) {
  const tier = item.word?.tier;
  return Number.isInteger(tier) && wordTiers[tier];
}

export function baseRarity(item) {
  const length = item.name.length;
  if (length <= 2) return { label: 'Легендарный', color: '#ffd36e' };
  if (length === 3) return { label: 'Мифический', color: '#ff8cbf' };
  if (length === 4) return { label: 'Эпический', color: '#bf9aff' };
  const trait = pattern(item);
  if (length === 5 || trait === 'repeat') return { label: 'Необычный', color: '#61e9ac' };
  if (trait === 'sequence') return { label: 'Редкий', color: '#68adff' };
  return { label: 'Обычный', color: '#a5bad4' };
}

export function rarity(item) {
  const word = wordRarity(item);
  return word ? { ...word } : baseRarity(item);
}

function markedLetters(item) {
  const trait = pattern(item);
  const marked = new Set();
  const word = item.name;
  for (let i = 1; trait && i < word.length; i++) {
    if (trait === 'repeat' && word[i] === word[i - 1]) marked.add(i - 1).add(i);
    if (trait === 'sequence' && i >= 2) {
      const step = word.charCodeAt(i) - word.charCodeAt(i - 1);
      if (Math.abs(step) === 1 && word.charCodeAt(i - 1) - word.charCodeAt(i - 2) === step) {
        marked.add(i - 2).add(i - 1).add(i);
      }
    }
  }
  return marked;
}

const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => x * x * (3 - 2 * x);
const lengthText = n => `${n} ${n === 1 ? 'знак' : n < 5 ? 'знака' : 'знаков'}`;

function chance(p, progress) {
  const denominator = Math.round(1 / p);
  if (p <= 0.05 || (denominator > 1 && Math.abs(denominator * p - 1) < 0.00001)) {
    const n = 1 + Math.round((denominator - 1) * progress);
    return n > 1 ? `1 из ${number.format(n)}` : '';
  }
  const percent = progress === 1 ? 100 * p : Math.round(1000 * p * progress) / 10;
  return percent ? `${number.format(percent)}%` : '';
}

function schedule(length, scene) {
  if(scene===calm)return Array.from({length},(_,i)=>({
    enter:0,lock:2040*(i+1)/length,slow:0,final:i===length-1,last:i===length-1,
  }));
  // После восьми знаков уплотняем набор и проход по обычным ячейкам.
  // Время до первой задержки и обе вспышки остаются как у восьми знаков.
  const ready = 250 + 175 * Math.min(length, 8);
  const reveal = scene.duration - 880;
  // Переносим места задержек на имена другой длины, сохраняя порядок раскрытия.
  const map = pos => Math.round((pos - 1) * (length - 1) / ((scene.span || 8) - 1));
  const held = length === 1 ? [0] : [...new Set(scene.wait.map(map))];
  const regular = length - held.length;
  const start = ready + 275;
  const sweep = held.length ? 195 * Math.max(0, Math.min(length, 8) - held.length - 1) : reveal - start;
  const interval = regular > 1 ? sweep / (regular - 1) : 195;
  const sweepEnd = regular ? start + interval * (regular - 1) : ready;
  let order = 0;
  return Array.from({ length }, (_, i) => {
    const last = i === length - 1;
    // В последней ячейке курсор заменяется знаком, ширина уже набрана.
    const enter = last ? ready : 40 + (ready - 40) * (i / (length - 1)) ** 1.32;
    const wait = held.indexOf(i);
    const final = held.length ? i === held.at(-1) : last;
    const lock = final ? reveal : wait >= 0 ? scene.first : start + interval * order++;
    const previous = wait === 1 ? scene.first : sweepEnd;
    // У первой задержки оставляем время на разлёт частиц перед сменой ячейки.
    const slow = wait < 0 ? 0 : Math.max(0, Math.min(1950, lock - previous - (wait === 1 ? burstDuration : 100)));
    return { enter, lock, slow, final, last };
  });
}

function part(parent, name, text) {
  const el = parent.ownerDocument.createElement('span');
  el.className = `ug-roll-${name}`;
  if (text) el.textContent = text;
  parent.append(el);
  return el;
}

// Один набор частиц на строку. Центр привязан к ячейке даже при смене ориентации.
function particles(count) {
  const stars = [];
  let field, pulse, tile = -1;
  return (cell, age, focus, lowFPS) => {
    if (age >= burstDuration) {
      if (field?.parentNode === cell) field.remove();
      return;
    }
    if (!field) {
      field = part(cell, 'field');
      field.setAttribute('aria-hidden', 'true');
      if (!lowFPS) pulse = part(field, 'pulse');
      for (let i = 0; i < count; i++) {
        stars.push({ el: part(field, 'spark'), angle: i * 2.4, seed: Math.random() });
      }
    }
    if (field.parentNode !== cell) cell.append(field);
    const burst = clamp(age / burstDuration);
    const gathering = age < 0;
    // В атласе 4 × 3 кадра. Меняем фон только при переходе между кадрами.
    // После сворачивания сразу переходим к нужной фазе.
    if (pulse) {
      if (lowFPS) {
        pulse.remove();
        pulse = null;
      } else {
        const index = gathering ? -1 : Math.min(11, Math.floor(burst * 12));
        if (index !== tile) {
          tile = index;
          pulse.style.backgroundPosition = `${index % 4 * 100 / 3}% ${Math.floor(index / 4) * 50}%`;
        }
        pulse.style.opacity = gathering ? 0 : .9 - burst * .34;
      }
    }
    stars.forEach(({ el, angle, seed }, i) => {
      if (lowFPS && i >= count / 2) {
        if (!el.hidden) el.hidden = true;
        return;
      }
      const phase = (seed + focus * 1.75) % 1;
      const a = angle + (gathering ? (focus - 1) * (2 + seed) : burst * 0.28);
      const radius = gathering ? 1.3 - phase * 0.93
        : 0.43 + seed * 0.5 + (0.8 + seed * 0.45) * (1 - (1 - burst) ** 3);
      const x = Math.cos(a) * radius;
      const y = Math.sin(a) * radius * 0.86 + burst * burst * 0.38;
      const light = gathering ? Math.sin(phase * Math.PI) * Math.cbrt(focus) : (1 - burst) ** 1.5;
      el.style.opacity = light;
      el.style.transform = `translate(${x}em, ${y}em) rotate(${a}rad) scale(${(0.6 + seed) * (gathering ? 0.66 : 1 - burst * 0.5)})`;
    });
  };
}

function shuffle(cell, time, focus) {
  let i = Math.floor(Math.random() * alphabet.length);
  while (alphabet[i] === cell.glyph.textContent || alphabet[i] === cell.letter) {
    i = (i + 1) % alphabet.length;
  }
  cell.glyph.textContent = alphabet[i];
  cell.next = time + 55 + Math.random() * 23 + 155 * focus ** 2;
}

function settle(cell, since, length) {
  const accent = cell.slow || cell.final;
  const p = clamp(since / (accent ? 390 : 205));
  const spring = (1 - p) ** 3 * Math.cos(7.5 * p);
  const turn = cell.slow ? (cell.final && length > 1 ? -6 : -19) * spring : 0;
  const zoom = 1 + spring * (accent ? 0.37 : 0.16);
  cell.glyph.style.transform = p === 1 ? '' : `rotate(${turn}deg) scale(${zoom})`;
}

function makeRow(host, item, scene, count, reduced, featured) {
  const { name, probability } = item;
  const effects = featured && !reduced;
  const length = name.length;
  const base = baseRarity(item);
  const word = wordRarity(item);
  const { color } = word || base;
  const marked = featured ? markedLetters(item) : [];
  const row = part(host, 'row');
  if (!featured) row.className += ' ug-roll-plain';
  const body = part(row, 'body');
  body.style.setProperty('--letters', length);
  const plate = part(body, 'plate');
  const flare = effects ? part(plate, 'flare') : null;
  let wave;
  part(plate, 'at', '@');
  const cells = schedule(length, scene).map((cue, i) => {
    const slot = part(plate, 'slot');
    const glyph = part(slot, 'glyph');
    slot.hidden = !reduced;
    if (reduced) glyph.textContent = '·';
    return { ...cue, slot, glyph, letter: name[i], next: 0 };
  });
  const cursor = reduced ? null : part(plate, 'cursor', '_');
  const readout = part(body, 'readout');
  readout.style.visibility = 'hidden';
  const size = part(readout, 'size');
  const odds = part(readout, 'odds');
  const dust = effects ? particles(count === 1 ? 24 : count === 2 ? 15 : 10) : null;
  const ready = cells.at(-1).enter;
  const final = cells.find(c => c.final);
  const sky = effects ? mountSky(row, item, count > 1) : null;
  let visible = 0;
  let tint;
  let traced = false;
  let done = false;
  row.hidden = true;

  return (time, lowFPS) => {
    if (time < 0 || done) return;
    if (row.hidden) row.hidden = false;
    const age = time - final.lock;
    const chosen = time - ready;
    let sound;
    for (const cell of cells) {
      const { slot, glyph, enter, lock, slow } = cell;
      if (time < enter || cell.done) continue;
      if (!cell.entered) {
        cell.entered = true;
        slot.hidden = false;
        if (cell.last) cursor?.remove();
        if (!visible) readout.style.visibility = '';
        size.textContent = lengthText(++visible);
        sound ||= 'tick';
      }
      if (!reduced && !cell.last && !cell.expanded) {
        const growth = ease(clamp((time - enter) / 105));
        slot.style.setProperty('--open', growth);
        cell.expanded = growth === 1;
      }

      const since = time - lock;
      const focus = slow ? clamp(1 + since / slow) : 0;
      if (since < 0) {
        if (!reduced && time >= cell.next) shuffle(cell, time, focus);
        if (focus && effects) {
          const sway = Math.sin(since / 87) * 7 * focus;
          glyph.style.transform = `rotate(${sway}deg) scale(${1 + focus * 0.24})`;
          dust(slot, since, focus, lowFPS);
        }
        continue;
      }

      if (!cell.locked) {
        cell.locked = true;
        glyph.textContent = cell.letter;
        glyph.className = 'ug-roll-glyph ug-roll-locked';
        sound = featured && (cell.final || sound === 'reveal') ? 'reveal' : 'lock';
      }
      if (effects) {
        settle(cell, since, length);
        if (slow || cell.final) dust(slot, since, focus, lowFPS);
      }
      cell.done = !effects || since >= (slow || cell.final ? burstDuration : 205);
    }

    let nextTint = tones[Math.min(visible, 8)];
    if (!featured || age >= 0) nextTint = color;
    else if (reduced) nextTint = tones[8];
    else if (chosen >= 0) {
      const waiting = final.slow && age >= -final.slow * 0.8;
      nextTint = waiting ? scene.tint || (length <= 5 ? base.color : '#9aafff') : tones[8];
    }
    if (tint !== nextTint) body.style.color = tint = nextTint;
    if (effects) {
      if (chosen < 0) cursor.style.opacity = 0.72 + Math.cos(time / 72) * 0.28;
      if (chosen >= 0 && !traced) {
        const halo = clamp(1 - chosen / 360);
        plate.style.setProperty('--halo', halo);
        traced = halo === 0;
      }
      const sweep = (age >= 0 && !word ? age : chosen) / 540;
      if (sweep >= 0 && sweep < 1) {
        flare.style.opacity = 1 - sweep ** 3;
        flare.style.setProperty('--sweep', `${-55 + sweep * 258}%`);
      } else if (flare.style.opacity !== '0') flare.style.opacity = 0;
    }
    if (age >= 0) {
      const showOdds = probability > 0 && probability <= 1;
      if (!body.hasAttribute('data-revealed')) {
        body.setAttribute('data-revealed', '');
        if (item.design) plate.setAttribute('data-design', item.design);
        if (word) {
          plate.setAttribute('data-word', String(item.word.tier));
          const orbit = part(plate, 'orbit');
          if (effects && age < waveDuration) wave = part(orbit, 'wave');
        }
        for (const index of marked) cells[index].slot.className += ' ug-roll-marked';
      }
      if (wave) {
        // Один блик на всю строку, без таймеров и измерений ширины букв.
        const phase = clamp(age / waveDuration);
        if (phase === 1) {
          wave.remove();
          wave = null;
        } else {
          wave.style.transform = `translateX(${-50 + phase * 220}%)`;
          wave.style.opacity = .55 * Math.min(1, phase * 6, (1 - phase) * 5);
        }
      }
      const progress = effects ? ease(clamp((age - 160) / 535)) : 1;
      if (effects) body.style.setProperty('--rise', progress);
      if (showOdds && progress > 0) {
        const value = chance(probability, progress);
        if (value && odds.textContent !== value) {
          if (!odds.textContent) body.setAttribute('data-revealed', 'odds');
          odds.textContent = value;
        }
      }
    }
    // У «Зазеркалья» в отражение должны попасть уже остановленные буквы.
    sky?.draw(age/880,lowFPS);
    done = time >= scene.duration;
    return sound;
  };
}

export async function playRoll(stage, items, { variant, fast, reduced, tick, signal } = {}) {
  if (signal?.aborted || !items.length) return;
  const doc = stage.ownerDocument;
  const win = doc.defaultView;
  const quiet = reduced ?? win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const scene = scenes[variant] || (quiet && calm) || (items.length === 1 && [null, single, pair][items[0].name.length])
    || scenes[Math.floor(Math.random() * scenes.length)];
  const host = doc.createElement('div');
  host.className = `ug-roll${quiet ? ' ug-roll-quiet' : ''}`;
  host.style.setProperty('--rows', items.length);
  host.setAttribute('aria-hidden', 'true');
  const rows = items.map(item => makeRow(host, item, scene, items.length, quiet, isDiscovery(item)));
  stage.replaceChildren(host);

  // Все строки и эффекты используют одни часы. После пропуска кадров сразу
  // показываем актуальную фазу, без очереди запоздалых щелчков.
  const delay = scene===calm ? 0 : 115;
  const until = scene.duration + delay * (rows.length - 1);
  const pace = fast ? 4 : 1;
  const start = win.performance.now();
  const pressure = framePressure(start);
  let frame;
  return new Promise((resolve, reject) => {
    function finish() {
      win.cancelAnimationFrame(frame);
      signal?.removeEventListener('abort', abort);
      resolve();
    }
    function abort() {
      host.remove();
      finish();
    }
    function paint(now) {
      if (host.parentNode !== stage || signal?.aborted) return abort();
      try {
        const time = Math.max(0, now - start) * pace;
        const lowFPS = pressure(now);
        const sounds = rows.map((draw, i) => draw(time - i * delay, lowFPS));
        const sound = ['reveal', 'lock', 'tick'].find(s => sounds.includes(s));
        if (sound && (!quiet || sound==='reveal')) tick?.(sound);
        if (signal?.aborted) return;
        if (time < until) {
          frame = win.requestAnimationFrame(paint);
        } else {
          host.setAttribute('role', 'img');
          host.setAttribute('aria-label', items.map(it => '@' + it.name).join(', '));
          host.removeAttribute('aria-hidden');
          finish();
        }
      } catch (error) {
        reject(error);
        abort();
      }
    }
    signal?.addEventListener('abort', abort, { once: true });
    paint(start);
  });
}
