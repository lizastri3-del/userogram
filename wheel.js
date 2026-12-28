// Середина сектора 0 смотрит вверх. Все углы отсчитываем по часовой стрелке.
const colors = [
  ['#54dbff', '#0787da', '#073f89'],
  ['#a09aff', '#594cd8', '#29207d'],
  ['#ffac80', '#ed5461', '#9d2246'],
  ['#efabff', '#a34be0', '#59208e'],
  ['#ffe47a', '#df8818', '#9c4118'],
  ['#72bfff', '#3463e6', '#162d86'],
  ['#ff99d1', '#d03e90', '#7b1d64'],
  ['#59f7cd', '#059886', '#035453'],
];
const STEP = 360 / colors.length;
const up = index => (360 - index * STEP) % 360;
let sequence = 0;

const definitions = `
  <defs>
    <linearGradient id="W-metal" x2=".28" y2="1">
      <stop stop-color="#fffdec"/><stop offset=".23" stop-color="#cffaff"/>
      <stop offset=".48" stop-color="#6498c6"/><stop offset=".68" stop-color="#cfefff"/>
      <stop offset=".9" stop-color="#6896c1"/><stop offset="1" stop-color="#daffff"/>
    </linearGradient>
    <linearGradient id="W-band" x2="0" y2="1">
      <stop stop-color="#87bdde"/><stop offset=".5" stop-color="#30668e"/>
      <stop offset="1" stop-color="#739fc7"/>
    </linearGradient>
    <radialGradient id="W-bulb">
      <stop offset=".25" stop-color="white"/><stop offset=".48" stop-color="#efffff"/>
      <stop offset=".55" stop-color="#9bffed"/><stop offset="1" stop-color="#72fff4" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="W-shade">
      <stop offset=".78" stop-color="#071945" stop-opacity="0"/>
      <stop offset=".95" stop-color="#071945" stop-opacity=".05"/>
      <stop offset="1" stop-color="#071945" stop-opacity=".46"/>
    </radialGradient>
    <linearGradient id="W-gold" x2=".3" y2="1">
      <stop stop-color="#fffbc6"/><stop offset=".36" stop-color="#ffdf58"/>
      <stop offset=".73" stop-color="#ffab23"/><stop offset="1" stop-color="#ffdc53"/>
    </linearGradient>
    <linearGradient id="W-jade" x2=".2" y2="1">
      <stop stop-color="#f0fffa"/><stop offset=".42" stop-color="#77ffdf"/>
      <stop offset="1" stop-color="#0fdba5"/>
    </linearGradient>
    <linearGradient id="W-ticket" x2=".4" y2="1">
      <stop stop-color="#fffbc7"/><stop offset=".55" stop-color="#ffcca0"/>
      <stop offset="1" stop-color="#ff8795"/>
    </linearGradient>
    <radialGradient id="W-enamel" cx=".35" cy=".2" r=".8">
      <stop stop-color="#396697"/><stop offset=".54" stop-color="#152e59"/>
      <stop offset="1" stop-color="#070e29"/>
    </radialGradient>
    <path id="W-spark" d="M0-10Q1-1 8 0Q1 1 0 10Q-1 1-8 0Q-1-1 0-10" fill="white"/>
    <path id="W-star" d="M-3-31Q0-37 3-31L12-15 30-12Q37-11 32-6L19 7 22 26Q23 32 17 29L0 20-17 29Q-23 32-22 26L-19 7-32-6Q-37-11-30-12L-12-15Z"/>
    <g id="W-coins">
      <circle cy="2" r="22.5" fill="#70320f" stroke="#542345" stroke-width="2"/>
      <circle r="22" fill="url(#W-gold)" stroke="#fff4b1" stroke-width="2"/>
      <circle r="16.5" fill="#ffb01c" stroke="#c36b0d" stroke-width="2.5"/>
      <path d="M-15 5A16 16 0 0 0 15 5" fill="none" stroke="#ffed87" stroke-width="2"/>
      <path d="M0-13 10 0 0 13-10 0Z" fill="#d8790c"/>
      <path d="M0-13 10 0 0 10-10 0Z" fill="#fff49a"/>
      <path d="M0-13 10 0 0 4Z" fill="#fffde1"/>
      <use href="#W-spark" transform="translate(-15 -15) scale(.8)"/>
    </g>
    <g id="W-leaf">
      <path d="M0 1C-5-3-18-15-10-21Q-5-25 0-20Q6-25 10-21C18-15 5-3 0 1" fill="url(#W-jade)" stroke="#085d56" stroke-width="2"/>
      <path d="M0-19Q6-24 10-19Q15-13 0-1Z" fill="#21dfa8"/>
    </g>
    <g id="W-boost" transform="rotate(-16)">
      <use href="#W-leaf"/><use href="#W-leaf" transform="rotate(90)"/>
      <use href="#W-leaf" transform="rotate(180)"/><use href="#W-leaf" transform="rotate(270)"/>
      <circle r="5" fill="#ffdf57" stroke="#fff8b6" stroke-width="2"/>
      <use href="#W-spark" transform="translate(20 -15) scale(.8)"/>
    </g>
    <g id="W-pass" transform="rotate(-17)">
      <path d="M-23-17H23Q27-17 27-13V-6A6 6 0 0 0 27 6V13Q27 17 23 17H-23Q-27 17-27 13V6A6 6 0 0 0-27-6V-13Q-27-17-23-17Z"
        fill="url(#W-ticket)" stroke="#fff4d9" stroke-width="2.5"/>
      <path d="M12-15V15" stroke="#b7406b" stroke-dasharray="4 3" stroke-width="2.5"/>
      <use href="#W-star" transform="translate(-5) scale(.36)" fill="#b73369"/>
      <use href="#W-spark" transform="translate(-20 -17) scale(.75)"/>
    </g>
    <path id="W-wedge" d="M0 0-82.66-199.56A216 216 0 0 1 82.66-199.56Z"/>
    <g id="W-lamp">
      <circle r="6.8" fill="#30577d" stroke="#dbfffc" stroke-width="1"/>
      <circle r="11" fill="url(#W-bulb)"/>
      <circle r="4.3" fill="#fffff8"/>
    </g>
  </defs>`;

function sector({ type }, i) {
  const [light, mid, deep] = colors[i];
  const icon = type === 'boost' ? 'boost' : type === 'ticket' ? 'pass' : 'coins';
  return `
    <g class="ugw-sector" data-sector="${i}" transform="rotate(${i * STEP})" role="button" tabindex="0">
      <linearGradient id="W-ink${i}" x2="0" y2="1">
        <stop stop-color="${light}"/><stop offset=".38" stop-color="${mid}"/>
        <stop offset=".85" stop-color="${deep}"/>
      </linearGradient>
      <use href="#W-wedge" fill="url(#W-ink${i})" stroke="#e4faff" stroke-opacity=".65" stroke-width="1.8"/>
      <path d="M-80-197Q-27-211 75-199Q-2-228-80-197M-80-197-20-56-67-184Z" fill="white" opacity=".19"/>
      <path d="M79-197 19-53 53-175Z" fill="#17184a" opacity=".1"/>
      <use class="ugw-edge" href="#W-wedge"/>
      <g transform="translate(0 -147)">
        <g class="ugw-prize">
          <use href="#W-${icon}" y="-20"/>
          <text y="36" text-anchor="middle" class="ugw-number"></text>
        </g>
      </g>
    </g>`;
}

function artwork(prizes) {
  const lamps = Array.from({ length: 32 }, (_, i) =>
    `<use href="#W-lamp" transform="rotate(${i * 360 / 32}) translate(0 -228)"/>`);
  // Отдельные пространства имён нужны, если старый и новый экраны ещё в DOM.
  return `
    <svg class="ugw-dial" viewBox="0 0 512 512">
      ${definitions}
      <g transform="translate(256 256)">
        <circle r="242" fill="url(#W-metal)" stroke="#defbff" stroke-width="2"/>
        <circle r="237" fill="url(#W-band)" stroke="#426596" stroke-width="2"/>
        ${lamps.join('')}
        <circle r="217" fill="#172749" stroke="#ecffff" stroke-width="4"/>
        ${prizes.map(sector).join('')}
        <circle r="216" fill="url(#W-shade)" stroke="#18284e" stroke-width="2" pointer-events="none"/>
      </g>
    </svg>
    <svg class="ugw-hub" viewBox="0 0 512 512" aria-hidden="true">
      <g transform="translate(256 256)">
        <path d="M-227-76A240 240 0 0 1-100-218M227 76A240 240 0 0 1 100 218" stroke="white" stroke-width="3" stroke-linecap="round" fill="none" opacity=".9"/>
        <use href="#W-spark" transform="translate(-170 -169) scale(1.65)"/>
        <g class="ugw-shine">
          <use href="#W-spark" transform="translate(-46 -169) scale(1.25)"/>
          <use href="#W-spark" transform="translate(43 -153) scale(.85)"/>
        </g>
        <circle cy="5" r="57" fill="#061535" opacity=".55"/>
        <circle r="56" fill="url(#W-metal)" stroke="#efffff" stroke-width="2"/>
        <circle r="49" fill="url(#W-enamel)" stroke="#193357" stroke-width="3"/>
        <circle r="46" fill="none" stroke="#73ffe3" stroke-width="2"/>
        <use href="#W-star" y="6" fill="#a24a13" stroke="#0a1125" stroke-width="3"/>
        <use href="#W-star" y="1" fill="url(#W-gold)" stroke="#fff7a4" stroke-width="2.5"/>
        <path d="M0 1-11-13 0-31ZM0 1 12-13 31-10ZM0 1 0 20-20 28Z" fill="#fff9bf"/>
        <path d="M0 1 19 8 21 28ZM0 1-18 8-32-8Z" fill="#ef8917"/>
        <use href="#W-spark" transform="translate(26 -13) scale(1.2)"/>
      </g>
    </svg>
    <svg class="ugw-pointer" viewBox="0 0 72 76" aria-hidden="true">
      <path d="M9 29Q0-1 36 2Q72-1 63 29L42 65Q36 76 30 65Z" fill="#081d43" opacity=".73" transform="translate(0 4)"/>
      <path d="M8 27Q2 2 36 2Q70 2 64 27L41 63Q36 71 31 63Z" fill="url(#W-jade)" stroke="#082c4a" stroke-width="3"/>
      <path d="M11 25 36 35 36 63Z" fill="#07bb9a"/>
      <path d="M61 25 36 35 36 63Z" fill="#44f9cc"/>
      <path d="M11 26Q6 5 36 5Q66 5 61 26L38 62Q36 65 34 62Z" fill="none" stroke="#eafffb" stroke-width="3"/>
      <circle cx="36" cy="21" r="11" fill="#10455f" stroke="#fff" stroke-width="2.5"/>
      <circle cx="36" cy="21" r="6.5" fill="url(#W-jade)"/>
    </svg>
    <span class="ugw-hint" role="status" hidden></span>`.replaceAll('W-', `ugw${++sequence}-`);
}

function caption(group, prize) {
  group.setAttribute('aria-label', prize.label);
  const text = group.querySelector('text');
  const minutes = /^(\d+)(\s+мин)$/.exec(prize.short);
  text.setAttribute('font-size', minutes ? 34 : prize.short.length <= 3 ? 40 : 28);
  if (prize.short.length > 3) text.setAttribute('transform', 'scale(.93 1)');
  text.textContent = minutes ? minutes[1] : prize.short;
  if (minutes) {
    const unit = text.ownerDocument.createElementNS(text.namespaceURI, 'tspan');
    unit.setAttribute('font-size', 21);
    unit.textContent = minutes[2];
    text.append(unit);
  }
}

// 0–700 выезд; разгон и ход до 4200; торможение до 7700; последний
// процент пути до 8600. На стыках совпадают и угол, и угловая скорость.
function traveled(time, distance) {
  const t = Math.max(0, time - 700);
  const tail = distance * .01;
  const slow = 2 * tail / 900;
  const speed = (distance - tail - slow * 1750) / (3500 - 180 + 1750);
  if (t <= 360) return speed * t * t / 720;
  if (t <= 3500) return speed * (t - 180);
  if (t <= 7000) return speed * (t - 180) + (slow - speed) * (t - 3500) ** 2 / 7000;
  return distance - tail * ((8600 - time) / 900) ** 2;
}

// Переносим сам диск, чтобы не создавать вторую копию SVG и шрифтов.
function lift(host, root, finish) {
  const doc = host.ownerDocument;
  const win = doc.defaultView;
  const layer = doc.createElement('dialog');
  layer.className = 'ugw-layer';
  layer.setAttribute('aria-label', 'Колесо наград вращается');
  layer.innerHTML = '<div class="ugw-veil"></div><div class="ugw-safe"><div class="ugw-seat"></div></div>';
  const veil = layer.firstElementChild;
  const seat = layer.querySelector('.ugw-seat');
  doc.body.append(layer);
  try {
    if (layer.showModal) layer.showModal();
    else layer.setAttribute('open', '');
  } catch (error) {
    layer.remove();
    throw error;
  }
  layer.addEventListener('cancel', finish);
  seat.append(root);
  let dx, dy, scale, progress = 0;
  function move(value) {
    progress = value;
    const k = 1 - value * value * (3 - 2 * value);
    root.style.transform = `translate3d(${dx * k}px,${dy * k}px,0) scale(${1 + (scale - 1) * k})`;
    veil.style.opacity = 1 - k;
  }
  function measure() {
    const small = host.getBoundingClientRect();
    const large = seat.getBoundingClientRect();
    dx = small.left + small.width / 2 - large.left - large.width / 2;
    dy = small.top + small.height / 2 - large.top - large.height / 2;
    scale = small.width / (large.width || 1);
    move(progress);
  }
  measure();
  win.addEventListener('resize', measure);
  return {
    move, measure,
    close() {
      win.removeEventListener('resize', measure);
      root.style.transform = '';
      host.append(root);
      layer.close?.();
      layer.remove();
    },
  };
}

export function createWheel(host, prizes, { tick, index: lastIndex } = {}) {
  if (prizes.length !== colors.length) throw new RangeError('Колесу нужно восемь наград');
  const doc = host.ownerDocument;
  const win = doc.defaultView;
  const root = doc.createElement('div');
  root.className = 'ugw';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Колесо наград');
  root.innerHTML = artwork(prizes);
  const dial = root.querySelector('.ugw-dial');
  const pointer = root.querySelector('.ugw-pointer');
  const hint = root.querySelector('.ugw-hint');
  const sectors = [...dial.querySelectorAll('.ugw-sector')];
  const labels = [...dial.querySelectorAll('.ugw-prize')];
  let angle = Number.isInteger(lastIndex) && sectors[lastIndex] ? up(lastIndex) : 0;
  let destroyed = false, active, selected, pressed, timer;
  dial.style.transform = `rotate(${angle}deg)`;

  function orient(radial) {
    labels.forEach((label, i) => {
      const degrees = radial ? 0 : 180 - (i * STEP + angle + 180) % 360;
      label.setAttribute('transform', `rotate(${degrees})`);
    });
  }
  function clearHint() {
    win.clearTimeout(timer);
    selected?.classList.remove('ugw-selected');
    selected = null;
    hint.hidden = true;
  }
  // На маленьком диске браузер может перенести click в соседний сектор
  // при коррекции области касания. Берём точку до этой коррекции.
  function rememberPress(event) {
    pressed = event.pointerType === 'touch'
      ? doc.elementFromPoint(event.clientX, event.clientY)?.closest('.ugw-sector')
      : null;
  }
  function explain(event) {
    if (active) return;
    if (event.key === 'Escape') return clearHint();
    if (event.key && event.key !== 'Enter' && event.key !== ' ') return;
    const sector = event.detail && pressed ? pressed : event.target.closest('.ugw-sector');
    pressed = null;
    const toggle = sector && sector !== selected;
    clearHint();
    if (!sector || !dial.contains(sector)) return;
    event.preventDefault();
    if (!toggle) return;
    selected = sector;
    selected.classList.add('ugw-selected');
    hint.textContent = prizes[sector.dataset.sector].label;
    hint.hidden = false;
    timer = win.setTimeout(clearHint, 3200);
  }
  sectors.forEach((group, i) => caption(group, prizes[i]));
  orient(false);
  root.addEventListener('pointerdown', rememberPress, { passive: true });
  root.addEventListener('click', explain);
  root.addEventListener('keydown', explain);
  host.append(root);

  function spin(index, { fast, reduced, signal } = {}) {
    if (destroyed || signal?.aborted) return Promise.resolve();
    if (active) return active.promise;
    if (!Number.isInteger(index) || !sectors[index]) return Promise.reject(new RangeError('Неизвестный сектор'));
    clearHint();
    const quiet = reduced ?? win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const target = up(index);
    const distance = (fast ? 2 : 8) * 360 + (target - angle + 360) % 360;
    const start = win.performance.now();
    let frame, stage, resolve, reject, revealed = false, returning = false;
    let previous = 0, lastTick = -Infinity;
    const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
    active = { promise, finish };

    function settle() {
      angle = target;
      dial.style.transform = `rotate(${angle}deg)`;
      pointer.style.transform = '';
    }
    function finish() {
      if (active?.promise !== promise) return;
      active = null;
      win.cancelAnimationFrame(frame);
      signal?.removeEventListener('abort', finish);
      doc.removeEventListener('visibilitychange', visibility);
      win.removeEventListener('pagehide', finish);
      settle();
      orient(false);
      root.classList.remove('ugw-won');
      sectors[index].classList.remove('ugw-selected');
      root.inert = false;
      stage?.close();
      resolve();
    }
    function visibility() {
      if (doc.hidden) finish();
    }
    function paint(now) {
      if (active?.promise !== promise) return;
      if (host.isConnected === false || signal?.aborted) return finish();
      try {
        const time = Math.max(0, now - start) * (fast ? 4 : 1);
        if (stage && !previous && !revealed) stage.move(Math.min(1, time / 700));
        if (quiet || time >= 8600) {
          if (!revealed) {
            revealed = true;
            settle();
            if (quiet) orient(false);
            root.classList.add('ugw-won');
            sectors[index].classList.add('ugw-selected');
            tick?.('reveal');
            if (active?.promise !== promise) return;
          }
          if (time >= (quiet ? 480 : 9800)) return finish();
          if (!quiet && time >= 9200) {
            if (!returning) {
              returning = true;
              root.classList.remove('ugw-won');
              orient(false);
              stage.measure();
            }
            stage.move((9800 - time) / 600);
          }
        } else {
          const degrees = traveled(time, distance);
          dial.style.transform = `rotate(${angle + degrees}deg)`;
          const crossed = Math.floor(degrees / STEP + .5);
          if (crossed !== previous) {
            previous = crossed;
            lastTick = now;
            tick?.('tick');
            if (active?.promise !== promise) return;
          }
          // Один импульс на кадр даже при пропуске нескольких границ.
          const age = now - lastTick;
          const kick = age < 240 ? -24 * Math.sin(age / 25) * Math.exp(-age / 70) : 0;
          pointer.style.transform = `rotate(${kick}deg)`;
        }
        frame = win.requestAnimationFrame(paint);
      } catch (error) {
        reject(error);
        finish();
      }
    }
    if (doc.hidden || host.isConnected === false) {
      finish();
      return promise;
    }
    try {
      root.inert = true;
      signal?.addEventListener('abort', finish, { once: true });
      doc.addEventListener('visibilitychange', visibility);
      win.addEventListener('pagehide', finish);
      if (!quiet) {
        stage = lift(host, root, finish);
        root.classList.toggle('ugw-fast', !!fast);
        orient(true);
      }
      paint(start);
    } catch (error) {
      reject(error);
      finish();
    }
    return promise;
  }

  function destroy() {
    destroyed = true;
    active?.finish();
    clearHint();
    root.removeEventListener('pointerdown', rememberPress);
    root.removeEventListener('click', explain);
    root.removeEventListener('keydown', explain);
    root.remove();
  }
  return { spin, destroy };
}
