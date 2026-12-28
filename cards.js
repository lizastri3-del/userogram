import { escape as esc } from './icons.js';
import { price } from './currency.js';
import { grades, gradeOf, traitText } from './editions.js';

const designs = new Map([
  ['Aurora Edition', 'aurora'], ['Black Edition', 'black'],
  ['Imperial Edition', 'imperial'], ['Kintsugi Edition', 'kintsugi'],
]);

const repeat = (n, draw) => Array.from({length:n}, (_, i) => draw(i)).join('');
const plate = (cls, body) => `<svg class="uc-${cls}" aria-hidden="true" viewBox="0 0 660 400" preserveAspectRatio="none">${body}</svg>`;

const orbit = plate('orbit',`<g transform="rotate(-16 330 200)" fill="none" stroke="currentColor">
  <ellipse cx="330" cy="200" rx="305" ry="116" stroke-width="2"/>
  <ellipse cx="330" cy="200" rx="332" ry="130" stroke-dasharray="4 11" stroke-width="1.5"/>
  <g fill="currentColor"><circle cx="94" cy="127" r="5"/><circle cx="587" cy="262" r="4"/></g>
</g><path fill="currentColor" d="M124 38l4 14 12 4-12 4-4 14-4-14-12-4 12-4zm431 243 4 14 12 4-12 4-4 14-4-14-12-4 12-4z"/>`);
const seams = plate('seams', `<path d="M117 -5 102 37 121 72 117 87 154 123 135 132 93 183 66 181 28 214 -4 220M154 123 176 118 201 131 231 127 284 145 311 141 358 172 379 168 421 196 454 184 481 193 517 175 548 179 586 141 607 139 664 96M517 175 526 122 475 67 482 50 462 26 471 -5M421 196 416 216 445 260 453 296 469 308 473 346 510 405M453 296 410 292 370 319 331 311 308 329 283 331 237 405"/>
  <path stroke-width="1" d="M93 183 108 224 87 251 90 272 37 323 42 356 3 409M475 67 435 70 396 53 375 66 371 94M473 346 543 313 550 318 600 279 630 288 660 272M548 179 567 214 566 245 600 279M201 131 240 86 260 90 311 48 324 0"/>`);
const crest = plate('crest', `<path d="M255 161 283 185 292 144 313 172 330 128 347 172 368 144 377 185 405 161 387 215H273ZM274 224H386V235H274Z"/>
  ${repeat(2, j => `<g transform="${j ? 'translate(660) scale(-1 1)' : ''}">${repeat(12, i =>
    `<path transform="rotate(${i*10-56} 330 195)" d="M190 195Q144 167 181 150Q176 162 190 195Q188 165 210 157Q209 175 190 195"/>`)}</g>`)}`);
function artwork(design, full) {
  if(design==='kintsugi')return seams;
  if(design==='imperial')return crest;
  if(design==='black')return '<span class="uc-eclipse"></span>';
  return full||design==='aurora'?orbit:'';
}

// По барабану на знак. Последний символ повторяет первый для бесшовного цикла.
// Набор декоративный: результат уже выдан и сохранён движком.
const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
function drum(index) {
  const first = Math.floor(Math.random()*alphabet.length);
  const strip = repeat(6, j => alphabet[(first+((index*4+7)*(j%5)))%alphabet.length] + (j===5?'':'\n'));
  return `<span class="uc-slot"><span class="uc-strip" style="--uc-offset:${-(index*67+first*3)}ms">${strip}</span></span>`;
}
const burst = plate('burst', `<g transform="translate(330 200)" fill="none" stroke="currentColor">
  <circle r="126" stroke-width="2"/><circle r="135" stroke-dasharray="2 4" stroke-width="6"/>
  ${repeat(48,i=>`<path transform="rotate(${i*7.5})" d="M0 ${142+(i*11)%41}V${202+(i*37)%120}" stroke-width="${i%4?2:5}"/>`)}
  ${repeat(16,i=>`<path transform="rotate(${i*22.5+5})" d="M0 124V${145+(i*5)%27}" stroke-width="2"/>`)}
</g>`);

export function card(item, {size='full', rolling=false}={}) {
  const mode = ['mini','tiny'].includes(size) ? size : 'full';
  const full = mode === 'full';
  const grade = item && !rolling ? gradeOf(item) : null;
  const design = !rolling && designs.get(item?.design);
  const face = design || (Number.isInteger(grade) && grade >= 0 && grade <= 9 ? `g${grade}` : 'blank');
  const name = String(item?.name || '••••••••').replace(/^@/, '');
  const letters = Array.from(name);
  const font = Math.min(full?15:19, 86 / (.75 + letters.length*(rolling?.83:.67)));
  const handle = rolling ? repeat(letters.length, drum) : item ? esc(name) : repeat(8,()=>'<span class="uc-dot">•</span>');
  const trait = rolling ? 'Выпускаем ник' : item ? traitText(item) : 'Новый ник';
  const value = rolling ? '…' : item?.price!=null ? price(item.price) : '';
  const label = rolling?'✦':design?item.design:item?.price!=null?grades[grade].label:'Предпросмотр';
  return `<span class="uc-card uc-${mode} uc-${face}${rolling ? ' uc-rolling' : ''}">
    ${artwork(design,full)}${full?`<span class="uc-label">${esc(label)}</span>`:''}
    <span class="uc-name${mode === 'tiny' ? '' : ' nickname'}" style="--uc-font:${font.toFixed(2)}cqw" dir="ltr"${rolling || !item?' aria-hidden="true"':''}><span class="uc-at">@</span>${handle}</span>
    ${full ? `<span class="uc-foot"><span class="uc-trait">${esc(trait)}</span><span class="uc-price">${esc(value)}</span></span>` : ''}
  </span>`;
}

const active = new WeakMap();
const sparks = repeat(16, i => `<span class="uc-spark" style="--uc-angle:${i*22.5}deg;--uc-dist:${30+(i*19)%26}cqw"></span>`);

export function playCardRoll(stage, items, {fast=false, reduced, signal, tick, progress}={}) {
  if (signal?.aborted || !items?.length) return Promise.resolve();
  const batch = items.slice(0,4);
  const final = batch.map(item => card(item));
  const rare = batch.map(item => gradeOf(item) >= 1 || designs.has(item.design));
  const quiet = reduced ?? globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const spin = fast ? 375 : 1810;
  const hold = fast ? 225 : 760;
  active.get(stage)?.();
  stage.innerHTML = `<span class="uc-grid uc-count-${batch.length}" style="--uc-spin:${spin}ms;--uc-hold:${hold}ms">${batch.map((item,i) =>
    `<span class="uc-cell${!quiet&&rare[i]?' uc-lit':''}">${quiet ? final[i] : card(item,{rolling:true})}</span>`).join('')}</span>`;
  if (quiet) {
    progress?.(1);
    return Promise.resolve();
  }

  const grid = stage.firstElementChild;
  const cells = Array.from(grid.children);
  const slots = cells.flatMap((cell,i) => {
    const letters = Array.from(String(batch[i].name).replace(/^@/,''));
    return Array.from(cell.querySelectorAll('.uc-slot'), (node,j) => ({
      node, letter:letters[j], stop:letters.length===1?.54:.27+.67*(j+1)/letters.length, locked:false,
    }));
  });
  return new Promise(resolve => {
    let timer, done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', finish);
      active.delete(stage);
      if (grid.parentNode === stage) {
        grid.classList.remove('uc-spinning','uc-reveal');
        cells.forEach((cell,i) => { cell.innerHTML = final[i]; });
      }
      resolve();
    };
    active.set(stage, finish);
    signal?.addEventListener('abort', finish, {once:true});
    grid.classList.add('uc-spinning');
    const start = performance.now();
    function frame() {
      if (grid.parentNode !== stage) return finish();
      const phase = (performance.now()-start)/spin;
      if (phase >= 1) {
        cells.forEach((cell,i) => {
          cell.innerHTML = final[i];
          if (rare[i]) {
            cell.firstElementChild.insertAdjacentHTML('beforeend',burst);
            cell.insertAdjacentHTML('beforeend',sparks);
          }
        });
        grid.classList.replace('uc-spinning','uc-reveal');
        timer = setTimeout(finish,hold);
        progress?.(1);
        tick?.('reveal');
        return;
      }
      let lock = false;
      for (const slot of slots) {
        if (slot.locked) continue;
        if (phase >= slot.stop) {
          slot.locked = lock = true;
          slot.node.classList.add('uc-locked');
          slot.node.textContent = slot.letter;
        }
      }
      cells.forEach((cell,i)=>{
        const label=grades[gradeOf(batch[i])].label;
        const n=Math.floor(phase*label.length);
        const title=cell.querySelector('.uc-label');
        if(n&&title&&title.textContent.length!==n)title.textContent=label.slice(0,n);
      });
      timer = setTimeout(frame,fast ? 30 : 52);
      progress?.(phase);
      tick?.(lock ? 'lock' : 'tick');
    }
    frame();
  });
}
