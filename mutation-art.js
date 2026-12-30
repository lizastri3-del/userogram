import { escape as esc } from './icons.js';
import { mutationOf } from './mutations.js';

// Декор в координатах 600 × 260. Никаких SVG-id: один рисунок может
// повторяться в списке, в окне результата и на открытой карточке.
const repeat = (count, draw) => Array.from({length:count}, (_, i) => draw(i)).join('');
const pair = (body, transform = 'rotate(180 300 130)') =>
  `${body}<g transform="${transform}">${body}</g>`;
const star = (x, y, r) => `<g transform="translate(${x} ${y})">
  <circle r="${r*1.25}" fill="currentColor" opacity=".18"/>
  <path transform="scale(${r/10})" fill="#fff" d="M0-12Q1-1 10 0Q1 1 0 12Q-1 1-10 0Q-1-1 0-12"/>
</g>`;

const echo = pair(`
  <g transform="rotate(-27 74 72)">
    ${repeat(4, i => `<ellipse cx="${56+i*24}" cy="72" rx="26" ry="51"
      stroke-width="${6-i}" opacity="${1-i*.21}"/>`)}
    <path d="M56 21C24 21 21 115 56 123C32 103 35 36 56 21" fill="white" stroke="none"/>
    <g class="um-fine" stroke-dasharray="2 7" stroke-width="2">
      <ellipse cx="56" cy="72" rx="37" ry="65"/>
      <ellipse cx="136" cy="72" rx="26" ry="51"/>
    </g>
  </g>${star(92,54,10)}`);

const constellation = pair(`
  <path d="M-5 63L42 91 102 37 148 76 211 29 251 41" stroke-width="3"/>
  <path class="um-fine" d="M42 91L75 125 148 76 102 37 73 8M211 29L190 -3"
    stroke-dasharray="4 5" stroke-width="1.8"/>
  <path d="M42 91L102 37 148 76Z" fill="currentColor" opacity=".15"/>
  <circle cx="102" cy="37" r="22" stroke-width="1.5"/>
  ${star(42,91,10)}${star(102,37,17)}${star(148,76,8)}${star(211,29,6)}`);

const discharge = pair(`
  <path d="M-8 125L72 45 64 69 145 22 127 48 237 -6 99 72 112 52 41 98 50 79Z"
    fill="currentColor" stroke-width="4"/>
  <path d="M-4 122L60 62 54 84 127 37 114 60 221 1 109 65 120 46 49 90 55 72Z"
    fill="#fff" stroke="none"/>
  <path class="um-fine" stroke-width="2" d="M60 62L44 45 52 39 21 20M111 64L104 88 78 93 66 116M161 34L179 47 191 41 214 48"/>
  ${star(55,81,12)}${star(129,43,8)}`);

const mirror = pair(`
  <path d="M19 72H193M58 84H145M81 94H115" stroke-width="3"/>
  <path d="M53 66L98 12 143 66Z" stroke-width="4" fill="currentColor" fill-opacity=".26"/>
  <path d="M98 12L84 66H112Z" fill="white" stroke="none"/>
  <path d="M53 78L98 125 143 78Z" fill="currentColor" opacity=".45"/>
  <path class="um-fine" d="M28 66L65 23 73 32M168 66L131 23 123 32M98 0V12M68 104H127"
    stroke-width="1.8"/>
  ${star(143,72,9)}${star(53,72,9)}`, 'translate(600 0) scale(-1 1)') +
  `<g opacity=".65">${pair(`<path d="M-5 202Q73 192 179 202Q73 213-5 202ZM44 216H130M67 225H105"
    stroke-width="3" fill="currentColor"/>`, 'translate(600 0) scale(-1 1)')}</g>`;

const code = pair(`
  <g transform="translate(36 10) skewX(-11)" stroke-linecap="square">
    ${repeat(9, i => `<path d="M${i*17} ${[47,23,14,0,9,25,4,0,8][i]}v${[57,41,79,63,38,52,54,29,36][i]}"
      stroke-width="${i%3===0?8:5}" stroke-dasharray="${i%2?'3 7':'9 6'}" opacity="${i%3===0?1:.64}"/>`)}
    <path d="M34 88v7M85 71v7M119 22v7" stroke="white" stroke-width="7"/>
    <path class="um-fine" d="M-13 107H46L62 91H108L124 75H177M110 109L131 88H158"
      stroke-width="2"/>
    <circle cx="177" cy="75" r="4" fill="currentColor"/>
  </g>`);

const split = pair(`
  <g stroke="none">
    <path fill="#ff609e" d="M-9 101L104 5H139L26 101ZM59 101L139 33H160L80 101Z"/>
    <path fill="#53faff" d="M-9 86L104 -10H139L26 86ZM59 86L139 18H160L80 86Z"/>
    <path fill="#fff" d="M9 86L104 5H121L26 86ZM77 86L139 33H142L80 86Z"/>
    <path fill="#ff609e" d="M31 49H115L102 58H20Z"/>
    <path fill="#53faff" d="M85 56H174L160 65H71Z"/>
    <path class="um-fine" fill="#fff" d="M41 39H93V42H41ZM136 52H193V55H136ZM2 107H59V110H2Z"/>
  </g>`);

const singularity = pair(`
  <g transform="translate(101 61) rotate(-17)">
    <circle r="42" stroke-width="15" opacity=".22"/>
    <ellipse rx="104" ry="18" stroke-width="3"/>
    <circle r="36" fill="#05041a" stroke-width="6"/>
    <path d="M-36 0A36 36 0 0 1 36 0" stroke="#fff" stroke-width="3"/>
    <path d="M-119 -4Q-4 27 119 -4Q-4 46-119 -4Z" fill="currentColor" stroke-width="2"/>
    <path d="M-83 5Q0 24 83 5" stroke="white" stroke-width="4"/>
    <g class="um-fine" stroke-width="1.6">
      <ellipse rx="126" ry="27" stroke-dasharray="2 8"/>
      <circle r="54" stroke-dasharray="52 12 6 8"/>
    </g>
  </g>${star(172,48,9)}${star(47,92,6)}`);

// У маленьких пиктограмм собственный контур, читаемый при 14–16 px.
const ripple = pair(`
  <g transform="translate(95 75) rotate(-8)">
    ${repeat(3,i=>`<ellipse rx="${30+i*32}" ry="${10+i*13}" stroke-width="${5-i}" opacity="${1-i*.22}"/>`)}
    <path d="M-59 7A62 23 0 0 0 59 7" stroke="white" stroke-width="3"/>
    <path d="M0-57C-5-45-14-36-14-27A14 14 0 0 0 14-27C14-36 5-45 0-57Z" fill="currentColor"/>
    <path d="M-7-32Q-11-24-4-21" stroke="white" stroke-width="4"/>
    <ellipse class="um-fine" rx="120" ry="48" stroke-dasharray="16 10 2 6" stroke-width="2"/>
  </g>${star(157,65,8)}`);

const meteor = pair(`
  <path d="M45 77L195-11 60 95Q37 106 45 77Z" fill="currentColor" stroke="none"/>
  <path d="M54 85L161 12M92 93L176 37M17 60L71 24" stroke-width="4"/>
  <path d="M54 85L134 31" stroke="white" stroke-width="4"/>
  <path class="um-fine" d="M8 43L68 3M118 91L218 24M159 86L184 69" stroke-width="2"/>
  ${star(54,85,21)}${star(92,93,9)}${star(17,60,7)}`);

const bloom = pair(`
  <path d="M94 69Q143 26 200 44Q159 72 94 69M92 68Q60 18 2 32Q38 64 92 68"
    fill="currentColor" fill-opacity=".26" stroke-width="3"/>
  <g transform="translate(92 65) rotate(12)">
    ${repeat(6,i=>`<path transform="rotate(${60*i})" d="M0-5C-42-34-10-66 0-52C10-66 42-34 0-5Z"
      stroke-width="3" fill="currentColor" fill-opacity="${i%2 ? .28 : .5}"/>`)}
    <circle r="10" fill="white" stroke-width="3"/>
    <circle class="um-fine" r="18" stroke="white" stroke-dasharray="1 8.42" stroke-width="3"/>
  </g>${star(167,27,8)}${star(33,88,6)}`);

const pulse = pair(`
  <path class="um-fine" d="M0 37H184M0 99H184M29 12V117M60 12V117M91 12V117M122 12V117M153 12V117"
    opacity=".5" stroke-dasharray="3 5" stroke-width="2"/>
  <path d="M-5 68H43L60 49 75 82 92 11 109 112 124 55 138 68H212" stroke-width="7"/>
  <path d="M75 82L92 11 109 112 124 55" stroke="white" stroke-width="3"/>
  <circle cx="158" cy="68" r="13" fill="currentColor" opacity=".35"/>
  <circle cx="158" cy="68" r="6" fill="white"/>`);

const portal = pair(`
  <g transform="translate(92 64) rotate(26)">
    <circle r="47" stroke-width="19" opacity=".19"/>
    <circle r="54" stroke-width="5" stroke-dasharray="81 14 8 10"/>
    <circle r="37" stroke="white" stroke-width="4" stroke-dasharray="42 16"/>
    <circle class="um-fine" r="64" stroke-width="2" stroke-dasharray="1 9"/>
    ${star(0,-54,13)}${star(0,37,8)}
  </g>`);

const motifs = new Map([
  ['ripple', [ripple, '<path d="M12 2Q5 12 12 12Q19 12 12 2Z" fill="currentColor"/><ellipse cx="12" cy="16" rx="10" ry="4"/><path d="M9 16H15"/>']],
  ['meteor', [meteor, '<circle cx="7" cy="17" r="4" fill="currentColor"/><path d="M4 13L15 3M9 15L21 3M11 20L20 11"/>']],
  ['bloom', [bloom, '<path d="M12 8C4-6-6 10 8 12C-6 20 10 30 12 16C20 30 30 14 16 12C30 4 14-6 12 8Z"/><circle cx="12" cy="12" r="2"/>']],
  ['pulse', [pulse, '<path d="M2 12H6L9 4 13 20 16 9 18 12H22"/>']],
  ['portal', [portal, '<circle cx="12" cy="12" r="9" stroke-dasharray="23 5"/><circle cx="12" cy="12" r="5"/><circle cx="19" cy="6" r="1.5" fill="currentColor"/>']],
  ['echo', [echo, '<ellipse cx="8" cy="12" rx="5" ry="8"/><path d="M12 4a5 8 0 0 1 0 16M17 5a5 8 0 0 1 0 14"/>']],
  ['constellation', [constellation, '<path d="M4 16L10 5 20 10 15 19Z"/><g fill="currentColor"><circle cx="4" cy="16" r="2"/><circle cx="10" cy="5" r="2"/><circle cx="20" cy="10" r="2"/><circle cx="15" cy="19" r="1.5"/></g>']],
  ['discharge', [discharge, '<path fill="currentColor" d="M14 2L4 14H11L9 22 20 9H13Z"/>']],
  ['mirror', [mirror, '<path d="M2 12H22M5 9L12 2 19 9ZM5 15L12 22 19 15Z"/>']],
  ['code', [code, '<path d="M7 6L2 12 7 18M17 6L22 12 17 18M14 3L10 21"/>']],
  ['split', [split, '<path d="M2 15L13 4M5 20L19 6M12 21L22 11" stroke-width="3"/>']],
  ['singularity', [singularity, '<g transform="rotate(-22 12 12)"><circle cx="12" cy="12" r="7"/><path d="M5 10C-10 15 34 15 19 10M2 12Q12 20 22 12"/></g>']],
]);

function motifFor(item) {
  if (!motifs.has(item?.mutation)) return null;
  const mutation = mutationOf(item);
  if (mutation?.id !== item.mutation) return null;
  const [art, icon] = motifs.get(mutation.id);
  const color = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(mutation.color) ? mutation.color : '#b9dcff';
  return { mutation, art, icon, color };
}

export function mutationArt(item) {
  const motif = motifFor(item);
  if (!motif) return '';
  return `<svg class="um-art um-${motif.mutation.id}" aria-hidden="true" focusable="false"
    viewBox="0 0 600 260" preserveAspectRatio="none" fill="none" stroke="currentColor"
    stroke-linejoin="round" stroke-linecap="round" style="--um-color:${motif.color}">${motif.art}</svg>`;
}

export function mutationBadge(item, compact = false) {
  const motif = motifFor(item);
  if (!motif) return '';
  const label = esc(motif.mutation.label);
  const title = `Мутация: ${label} — ${esc(motif.mutation.description)}`;
  return `<span class="um-badge${compact?' um-compact':''}" role="img" aria-label="${title}"
    title="${title}" style="--um-color:${motif.color}"><svg class="um-icon" aria-hidden="true"
    focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round">${motif.icon}</svg>${compact?'':label}</span>`;
}

// Грани нарисованы без внешних изображений и общих SVG-id. У мутации
// на клавише тот же символ, что в её альбоме и в строке серии.
const crystal=`<path d="M7 25 21 7 59 7 73 25 40 56Z" fill="#121420" stroke="#10121b" stroke-width="7"/>
  <path d="M7 24 21 6 59 6 73 24 40 54Z" fill="currentColor" stroke="currentColor" stroke-width="3"/>
  <path d="M7 24 21 6 26 24ZM26 24 40 6 54 24ZM40 54 54 24 73 24Z" fill="#fff" opacity=".76"/>
  <path d="M7 24H26L40 54ZM40 6 54 24 59 6Z" fill="var(--prism)"/>
  <path d="M26 24H54L40 54ZM21 6 26 24 40 6Z" fill="#121231" opacity=".3"/>
  <path d="M7 24H73M40 54 26 24 40 6 54 24 40 54M21 6H59" stroke="#fffcf2" stroke-width="1.8"/>
  <path d="M9 10 17 6 21 0 23 7 32 9 23 12 20 21 17 13Z" fill="#fff"/>`;
const diadem=`<path d="M5 13 24 24 40 4 56 24 75 13 66 49 14 49Z" fill="#573221" stroke="#211614" stroke-width="8"/>
  <path d="M5 13 24 24 40 4 56 24 75 13 66 46 14 46Z" fill="#ffc437" stroke="#fff1a0" stroke-width="2"/>
  <path d="M5 13 24 24 14 40ZM40 4 56 24 40 40ZM66 40 56 24 75 13Z" fill="#fff190"/>
  <path d="M14 40 24 24 40 40ZM40 40 56 24 66 40Z" fill="#e67820"/>
  <path d="M14 40H66L64 51Q40 48 16 51Z" fill="#ffb534" stroke="#ffcf54" stroke-width="2"/>
  <path d="M14 41Q40 37 66 41M20 46 32 45M41 6 26 24" stroke="#fff7c0" stroke-width="3"/>
  <path d="M40 17 49 28 40 39 31 28Z" fill="#70431d" stroke="#fff398" stroke-width="2"/>
  <path d="M40 21 45 28 40 34 35 28Z" fill="#ff773e"/><path d="M40 21 40 28 35 28Z" fill="#fff"/>
  <g fill="#fff4ae"><circle cx="5" cy="12" r="4"/><circle cx="75" cy="12" r="4"/><circle cx="40" cy="5" r="4"/></g>`;

export function prizeMark(crest,item) {
  const motif=crest==='mutation'&&motifFor(item);
  const symbol=motif?`<path d="M34 4Q40 1 46 4L69 23Q75 29 69 35L46 54Q40 57 34 54L11 35Q5 29 11 23Z"
      fill="currentColor" stroke="#0a111c" stroke-width="5"/>
    <path d="M12 30 39 8 68 30 40 54Z" fill="var(--prism)"/>
    <path d="M12 28 37 6Q40 4 43 6L68 28 40 44Z" fill="#fff" opacity=".5"/>
    <rect x="21" y="9" width="38" height="38" rx="8" fill="#101620" stroke="currentColor" stroke-width="2" transform="rotate(45 40 28)"/>
    <g transform="translate(22 10) scale(1.5)" stroke="currentColor" stroke-width="2">${motif.icon}</g>`:
    crest==='crown'?diadem:crystal;
  return `<svg class="ug-mark" aria-hidden="true" focusable="false" viewBox="-2 -2 84 60"
      stroke-linecap="round" stroke-linejoin="round" fill="none">${symbol}</svg>`;
}
