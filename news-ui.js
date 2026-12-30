import { releases } from './releases.js';
import { date, escape as esc, icon } from './icons.js';

// Архив в releases.js сверяется с принятыми ботом выпусками побайтово.
const caption = text => esc(text.replaceAll('Юзерограм','юзерограм'));

function releaseCard({ version, date: day, title, changes }, index) {
  // Keep the release's calendar day in the player's local time zone.
  const label = date(`${day}T12:00:00`);
  const retired = version === '2.0.0';
  return `<details class="news-release"${index === 0 ? ' open' : ''}>
    <summary>
      <span class="news-meta">${index === 0 ? icon('sparkle', 17) : ''}Версия ${esc(version)}
        <time datetime="${esc(day)}">${esc(label)}</time>
      </span>
      <strong>${caption(title)}</strong>${icon('down', 18)}
    </summary>
    ${retired?'<p class="news-retired">Архив: с версии 2.2.0 бонус за крутки отменён. Заработать ★ в игре нельзя.</p>':''}
    <ul>${changes.map(change => `<li>${caption(change)}</li>`).join('')}</ul>
  </details>`;
}

export function newsSheet() {
  return ['Что нового', `${releases.map(releaseCard).join('')}
    <button type="button" class="primary" data-action="close">Закрыть</button>`];
}
