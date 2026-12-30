import { escape as esc } from './icons.js';
import { price } from './currency.js';
import { grades, gradeOf, traitText } from './editions.js';
import { mutationOf } from './mutations.js';
import { mutationArt, mutationBadge } from './mutation-art.js';


const repeat = (n, draw) => Array.from({length:n}, (_, i) => draw(i)).join('');
const plate = (cls, body) => `<svg class="uc-etch uc-${cls}" aria-hidden="true" viewBox="0 0 600 245" preserveAspectRatio="xMaxYMid slice">${body}</svg>`;

// Гравюра смещена вправо, чтобы у коротких имён оставалось место для рисунка.
const facets = plate('facets', `<path fill="currentColor" fill-opacity=".08" d="M259 245 413 0H600V245H450L605 0H536L381 245Z"/>
  <path d="${repeat(8,i=>`M${241+18*i} 260l172-275`)}M375 255 542 -10M444 255 611 -10M497 255 615 68"/>
  <path stroke-width="4" opacity=".3" d="M395 259 566 -12M515 255 610 103"/>`);
const tide = plate('tide', `<path d="${repeat(24,i=>`M185 ${265+i*5}C408 ${248-i*6} 372 ${43+i*7} 625 ${i*5-27}`)}"/>`);
const prism = plate('prism', `<path d="${repeat(12,i=>`M${378+i*15} -2l-76 123 82 130 82-130-76-123`)}"/>`);
const sun = plate('sun', `<circle cx="488" cy="112" r="68"/><circle cx="488" cy="112" r="75"/>
  <path transform="translate(488 112)" d="${repeat(84,i=>{
    const x=Math.cos(i*Math.PI/42), y=Math.sin(i*Math.PI/42), r=i%3?112:172;
    return `M${Math.round(81*x)} ${Math.round(81*y)}L${Math.round(r*x)} ${Math.round(r*y)}`;
  })}"/>`);
const silk = plate('silk', `<path d="${repeat(20,i=>`M255 ${260-i*4}Q${550-i*8} ${214-i*8} 385 -12Q${680-i*7} ${88+i*9} 610 ${214-i*3}`)}"/>`);
const rose = plate('rose', `<g transform="translate(493 120)">${repeat(16,i=>`<ellipse rx="158" ry="64" transform="rotate(${i*11.25})"/>`)}</g>`);
const sky = plate('sky', `<path fill="currentColor" stroke="none" d="${repeat(63,i=>`M${214+(i*137)%384} ${(i*i*17+31*i+11)%241}h${1+i%3}v2h-${1+i%3}Z`)}"/>
  <path fill="currentColor" d="M513 17q2 15 13 16-11 1-13 16-1-15-13-16 12-1 13-16M350 175q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11"/>`);
const orbit = plate('orbit', `<g transform="translate(470 119) rotate(-23)">
  <circle r="82"/><ellipse rx="206" ry="36"/><ellipse rx="182" ry="28"/>
  <ellipse rx="226" ry="49" stroke-dasharray="2 7"/><circle cx="169" cy="20" r="5" fill="currentColor"/></g>`);
const star = plate('star', `<g transform="translate(477 119)">${repeat(4,i=>`<path transform="rotate(${45*i})" d="M-166 0Q-13 -6 0 -89Q13 -6 166 0Q13 6 0 89Q-13 6 -166 0Z"/>`)}</g>`);
const art = [facets,tide,prism,sun,silk,rose,sky+tide,sky+orbit,sky+star,sky+sun,orbit+rose,tide+prism,silk+star,sky+rose+sun];
const gem = `<svg class="uc-gem" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M2 9 7 3h10l5 6-10 12ZM2 9h20M12 3 8 9l4 12 4-12Z"/></svg>`;


export function card(item, {size='full', sample=false}={}) {
  const mode = ['mini','tiny'].includes(size) ? size : 'full';
  const full = mode === 'full';
  const visible = !!item;
  const grade = visible ? gradeOf(item) : 0;
  const mutation = visible && mutationOf(item);
  const face = visible ? `g${grade}` : 'blank';
  const name = String(item?.name || '').replace(/^@/,'');
  const count = Array.from(name).length || 8;
  const font = Math.min(full ? 13 : 20, 87 / ((count+1)*.605));
  const handle = visible ? esc(name) : repeat(count,()=>'<span class="uc-dot">•</span>');
  const trait = item ? traitText(item) : 'Новый ник';
  const issued = visible && item.price!=null;
  const value = sample ? 'Пример' : issued && (!item.closed || item.paidToMe) ? price(item.price) : '';
  const label = issued || sample ? grades[grade].label : 'Юзерограм';
  return `<span class="uc-card uc-${mode} uc-${face}${mutation?' uc-mutated':''}" style="--ink:${visible?grades[grade].color:'#7effe2'}">
    ${art[grade]}${mutation ? mutationArt(item) : ''}
    ${full ? `<span class="uc-label">${gem}${esc(label)}</span>` : ''}
    ${mutation ? `<span class="uc-mutation">${mutationBadge(item,!full)}</span>` : ''}
    <span class="uc-name${mode === 'tiny' ? '' : ' nickname'}" style="--uc-font:${font.toFixed(2)}cqw" dir="ltr"${visible?'':' aria-hidden="true"'}><span class="uc-at">@</span>${handle}</span>
    ${full ? `<span class="uc-foot"><span class="uc-trait">${esc(trait)}</span><span class="uc-price">${esc(value)}</span></span>` : ''}
  </span>`;
}


// The spin stage is independent of collection thumbnails.
export const nameSize=n=>Math.min(17,89/((n+1)*.612));
export function stageName(item,sample=false){
  const n=item?.name.length||8;
  const glyphs=item?esc(item.name):repeat(n,()=>'<span class="uc-slot"><span class="uc-strip"></span></span>');
  const value=sample?'Пример':'';
  return `<span class="ug-signal uc-full${item?'':' uc-rolling'}">
    
    ${item&&mutationOf(item)?mutationArt(item):''}
    <span class="uc-name" dir="ltr" style="--uc-font:${nameSize(n).toFixed(2)}cqw"><span class="uc-at">@</span>${glyphs}</span>
    ${value?`<span class="ug-value">${esc(value)}</span>`:''}
  </span>`;
}
