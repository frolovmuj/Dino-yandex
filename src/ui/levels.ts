import { t } from '../i18n.ts';
import { isUnlocked } from '../game/campaign.ts';
import type { CampaignProgress } from '../game/campaign.ts';
import type { LevelDefinition, LevelId } from '../levels/types.ts';
import { LEVELS } from '../levels/index.ts';

export function mountLevelPicker(
  root: HTMLElement,
  onSelect: (id: LevelId) => void,
): { update(progress: CampaignProgress, selected: LevelId, loading: boolean): void; dispose(): void } {
  const buttons = new Map<LevelId, HTMLButtonElement>();
  const options = root.querySelector<HTMLElement>('.level-picker-options') ?? root;
  for (const level of LEVELS) {
    let button = root.querySelector<HTMLButtonElement>(`[data-level-id="${level.id}"]`);
    if (!button) {
      button = document.createElement('button');
      button.type = 'button'; button.className = 'level-option';
      button.dataset.levelId = level.id;
      options.append(button);
    }
    let name = button.querySelector<HTMLElement>('.level-option-name');
    if (!name) { name = document.createElement('span'); name.className = 'level-option-name'; button.replaceChildren(name); }
    name.textContent = `${String(level.order).padStart(2, '0')} · ${t(level.regionLabel)}`;
    let reason = button.querySelector<HTMLElement>('.level-lock-reason');
    if (!reason) { reason = document.createElement('small'); reason.className = 'level-lock-reason'; button.append(reason); }
    reason.textContent = '';
    reason.hidden = true;
    buttons.set(level.id, button);
  }
  for (const button of root.querySelectorAll<HTMLElement>('[data-level-id]')) {
    if (!buttons.has(button.dataset.levelId as LevelId)) button.remove();
  }
  const click = (event: Event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-level-id]');
    if (!button || button.disabled || !root.contains(button)) return;
    const id = button.dataset.levelId;
    if (id === 'desert' || id === 'winter') onSelect(id);
  };
  root.addEventListener('click', click);
  return {
    update(progress, selected, loading) {
      for (const [id, button] of buttons) {
        const unlocked = isUnlocked(progress, id);
        button.disabled = loading || !unlocked;
        button.setAttribute('aria-pressed', String(id === selected));
        button.title = loading ? t('Загрузка маршрута…') : unlocked ? t(`Выбрать маршрут: ${button.querySelector('.level-option-name')?.textContent}`) : t('Сначала пройди первый уровень — Каньон');
        button.dataset.completed = String(progress.levels[id].completed);
        const reason = button.querySelector<HTMLElement>('.level-lock-reason');
        if (reason) {
          const migrated = progress.levels[id].completed && progress.levels[id].bestTime === null;
          reason.textContent = !unlocked ? t('Пройди Каньон') : migrated ? t('Рекорд ещё не установлен') : '';
          reason.hidden = loading || (unlocked && !migrated);
        }
        button.setAttribute('aria-label', t(`${button.querySelector('.level-option-name')?.textContent ?? id}${unlocked ? '' : ', недоступно: сначала пройди Каньон'}`));
      }
    },
    dispose() { root.removeEventListener('click', click); },
  };
}

export function renderLevelHud(level: LevelDefinition, reachedZ: number): void {
  const region = document.getElementById('level-region');
  const title = document.getElementById('level-title');
  if (region) region.textContent = t(level.regionLabel);
  if (title) title.textContent = t(level.title);
  const eyebrow = document.querySelector('.level-label .eyebrow');
  if (eyebrow) {
    const number = eyebrow.childNodes[0];
    if (number?.nodeType === Node.TEXT_NODE) number.textContent = t(`МАРШРУТ ${String(level.order).padStart(2, '0')} `);
  }
  const { startZ, finishZ } = level.course.definition;
  const checkpoints = level.course.checkpoints;
  const track = document.querySelector('.route-track');
  if (!track) return;
  track.querySelectorAll('.route-checkpoint').forEach(marker => marker.remove());
  for (const z of checkpoints) {
    const marker = document.createElement('i');
    marker.className = 'route-checkpoint';
    marker.setAttribute('aria-hidden', 'true');
    marker.classList.toggle('reached', z <= reachedZ);
    marker.style.left = `${(z - startZ) / (finishZ - startZ) * 100}%`;
    track.insertBefore(marker, document.getElementById('route-dino'));
  }
  const label = document.getElementById('checkpoint-label');
  if (label) label.textContent = t(`ФЛАГИ ${checkpoints.filter(z => z <= reachedZ).length}/${checkpoints.length}`);
}
