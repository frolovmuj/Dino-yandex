# Тактильный UI DINO DRIFT — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Перевести стартовое меню, игровой HUD и окно паузы DINO DRIFT на округлый тактильный стиль из референсов, сохранив текущую игру.

**Architecture:** Игровая сцена Babylon.js остаётся фоном. HTML-слой в `index.html` сохраняет ID, используемые `main.ts`; дизайн-токены подключаются отдельным CSS-файлом, а варианты общих компонентов задаются классами в основной таблице стилей.

**Tech Stack:** Vanilla TypeScript, Vite, Babylon.js, HTML, CSS.

**Spec:** `docs/superpowers/specs/2026-11-29-tactile-ui-design.md`

## Global Constraints

- Карточки: `#F6EFE2`, текст/обводка `#183D3D`, вторичный текст `#5E6B64`.
- Оранжевые кнопки: `#D95D24`, нижняя тень `#9E3D12`; бирюзовые: `#156064`, нижняя тень `#0C3B3E`; прогресс `#2A9D8F`.
- Карточки: `border: 3px solid #183D3D`, `border-radius: 24px`, жёсткая тень `0 6px 0 rgba(24, 61, 61, 0.25)`.
- Кнопки: capsule radius `999px`, физическая тень и нажатие с `translateY(3px)`.
- Использовать Nunito 700/800 с кириллическим fallback; текст кнопок и заголовки — тяжёлые, крупные, прописные.
- Не реализовывать сетевой мультиплеер, лобби, косметику персонажа или новые ассеты сцены.
- Сохранить DOM ID, используемые `src/main.ts`, и работу pointer/touch контролов.

## Review Focus

- Узкий/низкий viewport: три карточки не должны перекрывать друг друга или основные действия — ручная проверка мобильного и короткого viewport в задаче 2.
- `ready`, `playing`, `paused`, `finished`: виден только верный экран состояния — ручная проверка переходов в задачах 2–4.
- Нажатия по заглушкам меню: не запускают игру и дают информативную обратную связь — ручная проверка задачи 2.
- Sound toggle и touch controls: сохранены доступные области нажатия и обновление aria-состояния — ручная проверка задач 2–3.
- Pause → menu: игра действительно возвращается в `ready`, повторный старт сбрасывает текущий заезд — ручная проверка задачи 4.

---

### Task 1: Design tokens and reusable component styles

**Files:**
- Create: `src/design-tokens.css`
- Modify: `src/main.ts`
- Modify: `src/style.css`

**Interfaces:**
- Produces: CSS custom properties `--ui-cream`, `--ui-ink`, `--ui-muted`, `--ui-orange`, `--ui-orange-edge`, `--ui-teal`, `--ui-teal-edge`, `--ui-aqua`, `--ui-card-shadow`, `--ui-font`.
- Produces: shared `.ui-button`, `.ui-button--primary`, `.ui-button--secondary`, `.ui-card`, `.icon-button`, `.progress-bar` styles.

- [ ] Add tokens with the exact spec values and import the token stylesheet before `style.css` in `main.ts`.
- [ ] Define button/card/icon/progress shared classes and focus/active states; do not remove responsive or touch selectors used by gameplay.
- [ ] Inspect the CSS cascade to confirm the tokens are the source for new interface colors and the active button edge is 2px below the idle edge.

### Task 2: Three-column main menu

**Files:**
- Modify: `index.html`
- Modify: `src/style.css`
- Modify: `src/main.ts`

**Interfaces:**
- Consumes: shared classes and tokens from Task 1.
- Preserves: `#intro`, `#start`, and `#mute` selectors/events.
- Produces: responsive three-card menu; placeholder action feedback for unsupported features.

- [ ] Replace the intro copy with the top wordmark/actions and cards for dinosaur/profile, main actions and game mode; keep the live 3D scene visible behind the translucent menu shell.
- [ ] Keep `#start` as the active solo-play CTA; label the unavailable multiplayer/lobby/cosmetic controls as unavailable through concise toast/status feedback.
- [ ] Add player-name input with text selection enabled, settings/about informational actions, and close-tab guidance for exit; do not call `window.close()`.
- [ ] Style the desktop three-column composition and adapt it to stacked cards on narrow screens; retain keyboard focus visibility.
- [ ] Manually inspect at desktop and mobile widths; activate solo, sound, and unsupported controls to confirm the appropriate existing action or feedback.

### Task 3: Gameplay HUD and progress widgets

**Files:**
- Modify: `index.html`
- Modify: `src/style.css`
- Modify: `src/main.ts` only if selector compatibility requires it.

**Interfaces:**
- Consumes: shared classes and tokens from Task 1.
- Preserves: `#timer`, `#speed`, `#status`, `#pause`, `#mute`, `#route-fill`, `#route-dino`, `#fire-panel`, `#fire-meter`, `#respawn`.

- [ ] Restyle the top bar as wordmark + timer capsule + circular pause/sound actions; move route/speed into outlined cream widgets.
- [ ] Restyle desktop key prompts as tactile keycaps and the route as a thick aqua progress bar with checkpoint marker.
- [ ] Restyle fire meter, respawn action, joystick and thrust control to use the same outline, palette and physical shadow language.
- [ ] Manually inspect playing and ready states on desktop/mobile; confirm progress and heat remain legible and clickable controls remain unobstructed.

### Task 4: Pause and finish modal cards

**Files:**
- Modify: `index.html`
- Modify: `src/style.css`
- Modify: `src/main.ts`

**Interfaces:**
- Consumes: shared card/button styles from Task 1.
- Preserves: `#pause-overlay`, `#resume`, `#finish-overlay`, `#restart-finished`, `#restart-paused` unless the paused restart action is replaced by menu return.

- [ ] Replace paused modal content with orange “ПАУЗА” badge, “Дино отдыхает” heading, primary “Продолжить” and secondary “В меню” actions.
- [ ] Add `returnToMenu()` in `main.ts`: clear inputs, set phase to `ready`, reset elapsed run data by applying `createGame()` state while preserving the app boot loop, suspend audio and synchronize overlays.
- [ ] Keep finish modal readable in the same visual system and retain its existing restart action.
- [ ] Manually verify pause/resume, pause/menu/start, Escape handling, and finish/restart screen transitions.

## Final Review

- [ ] Run `npm run build` for TypeScript/Vite compilation.
- [ ] Run the existing browser check if the local browser environment is available.
- [ ] Inspect the changed files and compare all three screens against the approved design brief.
