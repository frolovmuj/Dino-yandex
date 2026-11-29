# Три уровня Dino Drift План реализации

Реализация завершена 30 ноября 2026. [Фактические проверки и ограничения](../verification/2026-11-30-three-levels.md). Полное нативное прохождение кампании не подтверждено; полный physics-route и браузерные проверки управления описаны отдельно.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** добавить самостоятельные уровни «Пустыня», «Джунгли с лианами» и «Зима» с последовательным открытием и сохранением результатов.

**Architecture:** общая параметризованная физика получает CourseRuntime выбранного уровня. Общий мир строит воду, коллизии и маркеры; каждый биом добавляет собственные берега и декор. Сессия связывает выбранную карту, прогресс и смену сцены на одном Engine.

**Tech Stack:** существующие TypeScript, Babylon.js, Vite, HTML/CSS, node:test и Playwright. Новых зависимостей нет.

**Spec:** [Архитектура и спецификация](../specs/2026-11-29-three-levels-design.md). При расхождении план исправляется по спецификации; архитектурное изменение сначала фиксируется в обоих документах.

## Global Constraints

- Уровни открываются последовательно: desert → jungle → winter. Пройденные уровни доступны повторно.
- `FIXED_STEP = 1/120`, ограничение входного dt 0.075, `MAX_SPEED = 7.2`, радиус плота 1.15; огонь, тяга и сопротивление сохраняют текущее поведение.
- Качество low/medium/high не меняет геометрию трассы, коллизии, течение и точки прогресса.
- `game/` и `levels/` не импортируют Babylon.js, DOM, `window` или WebGL.
- Один Engine, один input/audio, один requestAnimationFrame. После перехода остаётся одна активная сцена; при подготовке допустимы две.
- Прогресс сохраняется под ключом `dino-drift.progress.v1`; отсутствие storage не блокирует текущую сессию.
- UI на русском, существующие токены и ID сохраняются. Лианы — декор; новых типов физики, SDK и публикации нет.
- Сохранить существующие незакоммиченные изменения пользователя; не восстанавливать файлы целиком из Git и не менять lockfiles.
- Обязательные аргументы трассы передаются явно. `GameState` остаётся пригодным для `structuredClone`.

## Review Focus

- Несовпадение выбранной карты, GameState и физической трассы: ошибка до изменения состояния; тест принадлежит задаче 2.
- Двойной клик и отклонение загрузки: одна загрузка, прежняя карта доступна после ошибки; тест принадлежит задаче 7.
- Недоступное/повреждённое сохранение: чистый старт или прогресс в памяти; тест принадлежит задаче 6.
- Декор и настройки качества: видимые препятствия совпадают с физикой, упрощение не меняет проходимость; проверки принадлежат задачам 3–5 и 9.
- Многократная смена карты: старые ресурсы освобождены, input не держит старую сцену, огонь не остаётся зажатым; проверки принадлежат задачам 7 и 9.

## Как передавать задачи агентам

Каждому исполнителю дать спецификацию целиком, этот раздел, Global Constraints и ровно одну задачу ниже. Перед исполнением он читает текущее состояние перечисленных файлов и не полагается на номера строк из старого коммита. Первый проход — только пустыня; выбор новых карт подключается после готовности их построителей.

Команды `npm test` и `npm run build` существуют в текущем package.json. Все новые проверки ниже — работа исполнителей, а не уже выполненные проверки. Если окружение использует Yarn PnP, тот же script запускать через `yarn`, не переустанавливая зависимости и не меняя менеджер пакетов.

Каждая задача заканчивается проверяемым результатом и кратким отчётом. Если ведутся коммиты, коммитить только собственные файлы/фрагменты, а не `git add .`. Для новой ветки использовать префикс `codex/`; создавать ветку/изолированную копию при начале реализации, не при чтении этого плана.

Рекомендуемая последовательность:

```text
1 Контракты и данные → 2 Физика → 3 Мир и view
                                  ├→ 4 Джунгли ───────┐
                                  └→ 5 Зима ──────────┤
1 Контракты и данные → 6 Прогресс ─────────────────────┤
                         2 + 3 + 6 → 7 Сессия ────────┤
                                         4 + 5 + 7 → 8 UI → 9 Приёмка
```

При текущем исполнении задачи выполняются последовательно. Задачи 4 и 5 сразу регистрируют свой биом для проверки через настоящий view; задача 8 проверяет полный registry. Задача 6 независима от renderer. Если исполнение позже переводится в параллельное, регистрацию следует снова отдать одному интегратору. Задачи 2, 3, 7 и 8 выполняются последовательно в общих точках интеграции.

## Задача 1 Контракты уровней и данные трасс

**Зависимости:** нет.

**Файлы:** создать `src/levels/{types,index,desert,jungle,winter}.ts`, `tests/course.test.ts`, `tests/levels.test.ts`; изменить `src/game/course.ts`.

**Interfaces:**

- Produces: все типы раздела 5.1 спецификации; `createCourse(definition: CourseDefinition): CourseRuntime`; `LEVELS`, `getLevel(id: LevelId)`, `isLevelId(value: unknown)`.
- Все параметры и списки камней копируются из раздела 5.2. Экспорты данных: `DESERT_LEVEL`, `JUNGLE_LEVEL`, `WINTER_LEVEL` из соответствующих файлов.
- Старые экспорты course.ts пока остаются для не перенесённого мира. Не импортировать новые определения в course.ts: это создаст цикл. Дублирование старых констант временно и удаляется задачей 3.

- [ ] Написать тесты `desert runtime reproduces existing course` с точными start=4, checkpoint=105, finish=218, length=230, current=0.65, 8 камнями и gate z=162. Для z=4,37,105,162,218 сравнить center/halfWidth с прежними формулами с допуском 1e-12; для elapsed=0,1,10 сравнить сегмент барьера.
- [ ] Написать `catalog has stable ordered unique IDs`: ids равны `['desert','jungle','winter']`, order равны `[1,2,3]`, course.definition.id совпадает с level.id. `isLevelId('__proto__')`, `isLevelId('unknown')`, `isLevelId(null)` возвращают false.
- [ ] Написать `invalid course definitions fail`: NaN/Infinity, неположительная длина волны/радиус, слишком узкое русло, неправильный порядок точек, камень вне русла и барьер, пересекающий чекпоинт/финиш, вызывают Error с полем.
- [ ] Запустить `npm test`; новые тесты должны упасть из-за отсутствия контрактов. Реализовать типы, createCourse, три определения и каталог. Не менять игровое поведение.
- [ ] Запустить `npm test` и `npm run build`; все тесты и strict TypeScript проходят.

**Готово:** новые данные можно импортировать без Babylon/DOM, пустынный runtime численно совпадает с текущим, приложение пока запускает старую пустыню.

## Задача 2 Параметризовать симуляцию без изменения пустыни

**Зависимости:** 1.

**Файлы:** изменить `src/game/simulation.ts`, `src/main.ts`, `tests/{simulation,fire,dino-model}.test.ts`, `scripts/{browser-check,environment-check}.mjs`; создать `tests/multi-level-simulation.test.ts`. Другие найденные вызовы createGame/startGame/stepGame/returnToCheckpoint тоже передать на явный course.

**Interfaces:**

- Consumes: `CourseRuntime`, `DESERT_LEVEL`, `LEVELS` из задачи 1.
- Produces: обязательные сигнатуры createGame/startGame/stepGame/returnToCheckpoint из раздела 5.3; `GameState.levelId`.
- `pauseGame`/`resumeGame`, `GameInput`, FireState и GameEvent сохраняют существующие контракты. Удалить общий CURRENT_SPEED; источником становится course.definition.currentSpeed.
- Временная интеграция main использует `const level = DESERT_LEVEL`. Полоса прогресса и статус уже читают этот level. До задачи 8 выбора карты нет.

- [ ] Перенести существующие тесты на явный `DESERT_LEVEL.course`, сохранив прежние утверждения и числа. Не ослаблять проверки огня, скорости или барьера ради зелёного результата.
- [ ] Для каждого уровня написать `spawn/checkpoint/finish use supplied course`: spawn в center(startZ); искусственно пересечь checkpointZ и проверить возврат точно туда; пересечь finishZ и проверить finished; после startGame elapsed=0, checkpoint=false, heat=0 и нужный levelId.
- [ ] Написать `wrong course cannot mutate state`: создать jungle-state; вызовы stepGame и returnToCheckpoint с desert-course бросают Error; structuredClone до/после равны. Написать `changing one course does not change another` с двумя состояниями.
- [ ] Написать `current is per course`: без тяги через 8 секунд скорость каждого уровня положительна и не выше его currentSpeed, jungle быстрее desert, winter быстрее jungle; ready/paused не двигаются. Использовать участок до первого камня.
- [ ] Запустить `npm test` и убедиться, что новая функциональность не проходит; затем передать course во все расчёты русла, коллизий, возврата и финиша.
- [ ] Обновить все текущие callsites, включая динамические импорты в браузерных probe. В fixtures сохранять именно числовое состояние, а не функции runtime.
- [ ] Запустить `npm test`, `npm run build`; при работающем dev-сервере запустить `npm run check:fire`. Результат — прежние сценарии огня проходят с обязательным аргументом карты.

**Готово:** физика всех трёх карт работает без ветвлений по биому; стартовый игровой экран по-прежнему показывает пустыню.

## Задача 3 Общий мир и загрузка сцены с сохранением пустыни

**Зависимости:** 2. Это единственная задача с существенным переносом текущего renderer; не совмещать с художественными изменениями.

**Файлы:** создать `src/scene/world-types.ts`, `src/scene/common/{water,obstacles,markers}.ts`, `src/scene/biomes/{types,registry,desert,desert-look}.ts`, `src/scene/level-scene.ts`, `tests/world.test.ts`, `scripts/level-view-check.mjs`; изменить `src/scene/{world,view,look,canyon-details}.ts`, `src/main.ts`, текущие renderer-проверки и их вызовы `createView`; удалить временные экспорты пустынной трассы из `src/game/course.ts`.

**Interfaces:**

- Consumes: LevelDefinition, CourseRuntime, GameState из задач 1–2.
- Produces: BiomeLook/BiomeBuilder/BiomeHandle/BiomeDefinition, WorldHandle, GameView и createLevelScene из раздела 6; обязательный `createView(canvas, level)` и `createWorld(scene, level, quality)`.
- Общие createWater/createObstacles/createMarkers используют интерфейсы раздела 6.1. `getBiome` пока возвращает desert; для ещё не подключённых jungle/winter бросает понятную ошибку. Никаких пользовательских переходов к ним пока нет.
- `scene/look.ts` экспортирует QUALITY, QualitySettings и qualitySettings; исходные значения качества не менять. Пустынный LOOK переносится в desert-look.ts; общие поля передаются через BiomeLook, специфичные остаются данными desert.

- [ ] Снять baseline пустыни из текущей рабочей версии: start/middle/checkpoint/barrier/finish/fire/pause через существующий environment-check. Записать команду, качество, viewport и revision/dirty state в отчёт. Не брать baseline из старого коммита, который потеряет актуальный UI.
- [ ] Написать `world uses supplied course positions` на NullEngine: positions игровых камней соответствуют course.rocks; checkpoint/finish соответствуют данным; для gate=null меша барьера нет. Повторить low/high: набор и координаты препятствий одинаковы. Shader-компиляцию NullEngine не подтверждает.
- [ ] В новом `scripts/level-view-check.mjs` воспроизвести создание view, повторную loadLevel(desert), resize, aimAt, render и dispose на реальном Chrome. До реализации проверка новых методов падает.
- [ ] Последовательно извлечь из world воду, препятствия, маркеры; оставшийся ландшафт/декор перенести в desert builder. Сохранить существующий шейдер, обработку HDR/LDR, инстансы и имена мешей пустыни. Передать outcropColors в createOutcrop явно.
- [ ] Перенести настройку конкретной сцены из view в level-scene; реализовать единый Engine и транзакционную loadLevel. При dispose незавершённая загрузка не может вернуть сцену к жизни. resetRun сбрасывает камеру и визуальный clock.
- [ ] Обновить renderer main и все probe на `createView(canvas, DESERT_LEVEL)`. В environment-check заменить константы трассы на DESERT_LEVEL.course и убрать формулы прогресса с захардкоженными 4/214.
- [ ] Удалить legacy-экспорты из course.ts; `rg -n 'START_Z|FINISH_Z|CHECKPOINT_Z|COURSE_LENGTH|GATE_Z|GATE_SPEED|CURRENT_SPEED|\bROCKS\b|\bLOOK\b' src tests scripts` должен находить только осмысленные локальные имена и настройки конкретного биома, а не глобальную трассу или палитру.
- [ ] Запустить `npm test`, `npm run build`, `node scripts/level-view-check.mjs`, `npm run check:browser`, `npm run check:fire` с dev-сервером. Проверить environment-check для low/medium/high и NO_HDR=1, сравнить те же кадры с baseline.
- [ ] Обновить устаревший сценарий `#restart-paused` в browser-check: сейчас такой кнопки в HTML нет. Проверять актуальный путь `#back-to-menu` → `#start`; не добавлять кнопку только для старого теста.

**Готово:** пустыня не изменила физику и внешний вид; все потребители используют явную карту; view умеет менять сцену и освобождать старую. Игра ещё не предлагает новые карты пользователю.

## Задача 4 Построитель джунглей

**Зависимости:** 3.

**Файлы:** создать `src/scene/biomes/{jungle,jungle-look}.ts`, `tests/jungle-world.test.ts`. При необходимости локальный helper в `src/scene/biomes/jungle-details.ts`. Общие world/view/main не редактировать. В последовательном исполнении зарегистрировать jungle в registry и заменить fixture ожидаемой ошибки в level-view-check с JUNGLE_LEVEL на намеренно неизвестный biomeId, сохранив проверку отката.

**Interfaces:**

- Consumes: JUNGLE_LEVEL.course, BiomeDefinition, BiomeBuilder, QualitySettings из задач 1 и 3.
- Produces: `JUNGLE_BIOME: BiomeDefinition`, экспорт из jungle.ts. Стандартный id=`jungle`, собственный look и build.
- Builder создаёт только берега/ландшафт/растительность; воду, реальные камни, барьер и маркеры создаёт общий world. Не дублировать их.

- [ ] Написать NullEngine-проверки: есть terrain и минимум три семейства jungle-декора (широколистные деревья, лианы, кувшинки); metadata.biomeId=`jungle`; нет пустынных outcrops и зимних елей; low создаёт меньше декора, но не меняет исходный course. До реализации тесты падают.
- [ ] Реализовать зелёные берега, группы деревьев, свисающие лианы и плоские кувшинки из существующих примитивов Babylon.js. Декор размещается детерминированно, без Math.random. Настройки света/воды согласовать в jungle-look; точные оттенки оставлены исполнителю в пределах референса.
- [ ] Вернуть shadow casters из build, анимировать только декоративные элементы через update(time). Не добавлять слушателей DOM и собственный render loop.
- [ ] Проверить отдельную сцену с JUNGLE_LEVEL и JUNGLE_BIOME: desktop 1440×900/DPR2, portrait 390×844, low/high. Лианы не перекрывают плот и препятствия; карта различима без подписи. В последовательном исполнении registry уже содержит jungle; задача 8 подключит выбор к UI.
- [ ] Запустить `npm test`, `npm run build`; приложить снимки start/middle/finish, перечислить новые семейства и данные качества в отчёте задачи.

**Готово:** самостоятельный проверенный построитель джунглей, без вмешательства в общие механики и интеграцию.

## Задача 5 Построитель зимы

**Зависимости:** 3. Может выполняться отдельно от задачи 4.

**Файлы:** создать `src/scene/biomes/{winter,winter-look}.ts`, `tests/winter-world.test.ts`. Допустим локальный `winter-details.ts`; зарегистрировать winter в registry для проверки настоящим view, остальные общие файлы не редактировать.

**Interfaces:**

- Consumes: WINTER_LEVEL.course и визуальные контракты задачи 3.
- Produces: `WINTER_BIOME: BiomeDefinition`, экспорт из winter.ts, id=`winter`.
- Снежные шапки на игровых камнях относятся к общему createObstacles, который уже получает biomeId. Если после задачи 3 их ещё нет, исполнитель сообщает точную требуемую правку интегратору задачи 8; сам общий файл одновременно с другими агентами не меняет.

- [ ] Написать NullEngine-проверки: снежные terrain, группы хвойных деревьев, снежные элементы; metadata.biomeId=`winter`; нет пальм/лиан; детерминированный декор и уменьшение плотности на low. Тесты должны упасть до реализации.
- [ ] Реализовать снежные берега и хвойный лес, cold fog и тёмную открытую воду. Коллизионное русло не сужать снежными выступами, невидимым льдом или декором. Снегопад не требуется.
- [ ] Проверить отдельную сцену с WINTER_LEVEL и WINTER_BIOME в тех же размерах, что задача 4. Финиш, пена, препятствия и плот читаются на снегу; нет случайного ледяного перекрытия всей воды.
- [ ] Запустить `npm test`, `npm run build`; приложить start/middle/finish и оценку читаемости в отчёте.

**Готово:** самостоятельный зимний построитель с собственным освещением, без новой физики.

## Задача 6 Кампания и локальное сохранение

**Зависимости:** 1. Не требует renderer, UI или задач 4–5.

**Файлы:** создать `src/game/{campaign,progress-storage}.ts`, `tests/{campaign,progress-storage}.test.ts`.

**Interfaces:**

- Consumes: LevelId, LEVELS, isLevelId из задачи 1.
- Produces: CampaignProgress, LevelResult, createProgress/isUnlocked/recordFinish/nextLevelId/parseProgress и ProgressStorage/loadProgress/saveProgress/PROGRESS_KEY из раздела 7 спецификации.
- Все функции кроме storage-адаптера чистые; getItem/setItem передаются параметром, без прямого обращения к window.

- [ ] Написать `campaign unlocks only after finish`: initial desert=true, jungle=false, winter=false; после desert-финиша jungle=true и winter=false; после jungle-финиша winter=true. Пауза/выход в меню не имеют функции открытия.
- [ ] Написать `results preserve best valid time`: recordFinish(desert,90), затем 100, затем 80 даёт bestTime=80; исходный объект не меняется; NaN/Infinity/0/отрицательное время и закрытый winter бросают Error.
- [ ] Написать `last level has no successor`: desert→jungle, jungle→winter, winter→null.
- [ ] Написать `progress parsing rejects corrupt payload`: null, malformed JSON, version=2, пропущенные поля, неверные типы completed, отрицательный bestTime, completed=false с числом и winter completed без предыдущих дают createProgress. Дополнительное неизвестное поле игнорируется; валидный roundtrip сохраняет три результата.
- [ ] Написать storage-тесты с Map-адаптером: ключ точно `dino-drift.progress.v1`; roundtrip сохраняет прогресс; бросающий getItem даёт чистый старт; бросающий setItem/null-storage возвращает false без исключения.
- [ ] Запустить `npm test` и увидеть падения новых тестов, затем реализовать модули. Запустить `npm test`, `npm run build`.

**Готово:** campaign и storage проверяются независимо от браузера, источником доступности является только валидное completed.

## Задача 7 Координатор сессии и безопасные переходы

**Зависимости:** 2, 3, 6. Задачи 4–5 для fake-loadLevel тестов не требуются.

**Файлы:** создать `src/game/session.ts`, `tests/session.test.ts`. Общий UI пока не подключать.

**Interfaces:**

- Consumes: LevelDefinition/каталог, симуляцию, campaign; внешнюю загрузку получает через SessionDependencies.
- Produces: SessionDependencies, GameSession, createSession с сигнатурами и поведением раздела 8 спецификации. Загрузка возвращает Promise<void>, методы выбора — Promise<boolean>.
- Контракт loadLevel из задачи 3: успех означает готовую активную сцену, отказ сохраняет старую. Координатор не владеет Babylon-ресурсами.

- [ ] Написать `locked selection never loads`: selectLevel(jungle) в новой кампании возвращает false, loadLevel не вызывается; state и level не меняются. В playing/paused выбор тоже отклоняется.
- [ ] Написать `finish persists before next selection`: завершить desert-state через stepGame, вызвать completeRun; persist вызван один раз и jungle доступна; повтор completeRun не записывает ещё раз. В ready/playing completeRun ничего не меняет.
- [ ] Написать `successful selection resets the run`: после открытого jungle и resolved loadLevel активны jungle/ready, z=startZ, elapsed=0, heat=0, checkpoint=false; start переводит именно jungle в playing. Restart того же id не вызывает loadLevel, но сбрасывает состояние.
- [ ] Написать `double selection has one in-flight load` с управляемым deferred Promise: первый запрос ставит loading=true, второй возвращает false; start/returnToMenu во время loading ничего не меняют; после разрешения загрузки один переход и loading=false.
- [ ] Написать `failed load preserves previous session`: отклонить deferred; level/state/progress равны исходным, loading=false, reportError вызван, повторный запрос может пройти. Проверить resetTransientState до начала загрузки.
- [ ] Написать `storage failure keeps unlock in memory`: persist=false даёт одно сообщение; jungle открыта и nextLevel работает. Написать `winter finish has no next level`: nextLevel=false, загрузок нет.
- [ ] Запустить `npm test`; затем реализовать координатор. Синхронно заменять state/level после await loadLevel, не оставляя промежуточного кадра с несовпадающими данными. Запустить `npm test`, `npm run build`.

**Готово:** поведение переходов доказано unit-тестами без DOM; никаких собственных listeners, RAF и audio в session.ts.

## Задача 8 Подключить три карты к меню и HUD

**Зависимости:** 4, 5, 7. Общие файлы редактирует один интегратор.

**Файлы:** создать `src/ui/levels.ts`, `scripts/levels-check.mjs`; изменить `src/scene/biomes/registry.ts`, при необходимости `src/scene/common/obstacles.ts`, `src/main.ts`, `index.html`, `src/style.css`, `package.json`, `scripts/{browser-check,production-check,environment-check}.mjs`.

**Interfaces:**

- Consumes: JUNGLE_BIOME, WINTER_BIOME, GameSession, GameView, campaign/storage.
- Produces: `mountLevelPicker` и `renderLevelHud` из раздела 8; npm-script `check:levels = node scripts/levels-check.mjs`.
- Registry окончательно возвращает все три BiomeDefinition; никаких placeholder-построителей в готовой игре.
- Использовать IDs `level-picker`, `level-region`, `level-title`, `next-level`, `finish-menu`, `campaign-complete`; существующие start/pause/resume/back-to-menu/restart-finished остаются.

- [ ] В levels-check сначала написать браузерные сценарии нового меню/финиша; до изменений DOM они падают. Новый browser context без storage: desert enabled, jungle/winter disabled, выбран desert, нажатие закрытой карты не запускает переход.
- [ ] Подключить registry, оформить снежные шапки камней в общем obstacles при необходимости. Силуэт по XZ не выходит за радиус коллизии; пустынные камни не меняются.
- [ ] В boot безопасно получить storage/loadProgress, создать initialLevel=DESERT_LEVEL, view и session. Связать resetTransientState с input/audio/accumulator/timestamps/toasts и view.resetRun. Подписки и RAF создаются один раз.
- [ ] Переподключить start, повтор, меню, nextLevel и finish к session; игровые pause/resume/respawn продолжают использовать актуальные state/course. Цикл кадра каждый раз получает session.state/level и при loading пропускает шаги физики.
- [ ] Добавить выбор трёх уровней в существующее меню без переделки карточек профиля/режима. Обновлять disabled/aria-pressed и подпись причины блокировки из progress/loading. При выборе открытой карты показывать её ready-сцену.
- [ ] Сделать подписи карты динамическими, прогресс и checkpoint-marker вычислять из её start/checkpoint/finish. Исправить подпись фактической скорости на «СКОРОСТЬ ПЛОТА».
- [ ] На финише вызвать completeRun до обновления UI; показать next-level только для desert/jungle, после winter — campaign-complete. Переход показывает ready; игра начинается по start. На ошибке загрузки скрыть loading и оставить прежний экран с сообщением.
- [ ] Проверить сохранённую кампанию в браузере: заранее положить валидный progress после desert через addInitScript → jungle доступна; выбрать jungle → правильные название и русло; перейти в ready-меню/повтор и убедиться, что выбранная карта сохраняется.
- [ ] В dev-проверках финишить через реальную stepGame/session логику, устанавливая состояние непосредственно перед финишем через ограниченный harness. Не открывать уровни прямой записью completed в сценарии последовательного прохождения. Production-проверка не использует импорты `/src/*.ts`.
- [ ] Запустить `npm test`, `npm run build`, с dev-сервером `npm run check:browser`, `npm run check:fire`, `npm run check:levels`. Затем `npm run check:production` с самостоятельно запускаемым preview, как в текущем скрипте.

**Готово:** игрок видит три карты, открывает их по порядку, может повторить выбранную карту и завершить всю кампанию; состояние и интерфейс согласованы.

## Задача 9 Полная приёмка уровней и регрессий

**Зависимости:** 8.

**Файлы:** расширить `scripts/{levels-check,level-view-check,environment-check,production-check}.mjs`; обновить `README.md`; создать `docs/superpowers/verification/2026-11-29-three-levels.md`. Снимки/метрики сохранять в игнорируемый `artifacts/three-levels/`.

**Interfaces:**

- Consumes: конечный каталог, сессию, renderer и доступный UI.
- Produces: воспроизводимые проверки и отчёт с результатами; никаких новых игровых возможностей.

- [ ] Прогнать реальную цепочку завершений desert→jungle→winter в dev: после каждого финиша правильная следующая карта доступна, после перезагрузки открытия и рекорды сохраняются. На winter кнопка следующего уровня отсутствует. После повтора рекорд не ухудшается.
- [ ] Расширить level-view-check: 20 циклов трёх карт на одном view; после завершения каждой загрузки `engine.scenes.length === 1`; для той же карты/качества совпадают числа meshes/materials/textures и зарегистрированных observers в первом/последнем цикле. Отдельно view.dispose во время загрузки не активирует candidate позже. Если fake-сцена нужна для управляемого тайминга, использовать тестовую dependency seam, не задержку по wall clock.
- [ ] Проверить input через стабильный aimAt после переключения: DPR2 попадание в цель камеры; mouse и два touch-пальца; удержание огня во время выхода/перехода не включает его на новой карте. Blur/visibilitychange ставят на паузу; время, вода и барьер неподвижны на паузе.
- [ ] Параметризовать environment-check по `LEVEL_ID=desert|jungle|winter` и QUALITY. Проверить позиции камней/маркеров, вращающийся сегмент при elapsed=0,1,10, нормали, тени инстансов и water uniforms. Статические формы, которые нельзя проверить только по bounding box, дополнительно осмотреть на кадрах.
- [ ] На каждой карте снять start/middle/checkpoint/barrier/finish/pause в desktop 1440×900 DPR2 и portrait 390×844 DPR1. Проверить low/medium/high и LDR fallback. Пройти маршрут с реальным управлением слева/справа от барьера; если нужны изменения баланса, зафиксировать их отдельно, не менять пустыню незаметно.
- [ ] Измерить производительность по методике раздела 9 спецификации: 30 кадров прогрева + 600 измерений в одинаковых сценах и на одном оборудовании. Сравнить p95 новых карт на low с пустыней: максимум 1.25×. При превышении упростить декор и повторить только затронутые проверки.
- [ ] Проверить production UI всех трёх карт с валидным заранее подготовленным storage, без dev-import/harness: выбор, запуск, движение, пауза/меню, правильная подпись, отсутствие console/page/WebGL ошибок. Последовательное открытие уже доказано dev-сценарием и unit-тестами; не выдавать seeded storage за прохождение.
- [ ] Обновить README: три уровня, правила открытия, локальный характер сохранений, команды check:levels/level-view/environment и необходимость dev-сервера. В отчёте указать команды, фактические результаты, оборудование, метрики, пути снимков и оставшиеся ограничения.
- [ ] Финальная проверка: `npm test`, `npm run build`, `npm run check:browser`, `npm run check:fire`, `npm run check:levels`, `node scripts/level-view-check.mjs`, `npm run check:production`, `git diff --check`. Не заявлять о прохождении проверки, которая не запускалась.

**Готово:** подтверждены требования раздела 9 спецификации; все уровни доступны по верным правилам, ресурсы не накапливаются, пустыня и существующие механики не регрессировали.

## Шаблон задания для исполнителя

```text
Реализуй только задачу N из docs/superpowers/plans/2026-11-29-three-levels.md.
Сначала прочитай docs/superpowers/specs/2026-11-29-three-levels-design.md,
Global Constraints, Interfaces задачи N и текущий код перечисленных файлов.
Предыдущие зависимости задачи должны быть уже завершены.
Не меняй общие контракты и файлы других задач без явной необходимости.
Сохрани существующие правки пользователя; не делай git reset/restore файлов.
Выполни перечисленные проверки; сообщи, что реально запускалось.
В конце дай: изменённые файлы, результат проверок, ограничения и готовность
интерфейсов, которые потребляет следующая задача. Не начинай следующую задачу.
Если обнаружено существенное противоречие спецификации, опиши его и предложи
минимальную правку документа вместо скрытого изменения архитектуры.
```

## Контроль перед передачей следующему агенту

- [ ] Зависимости текущей задачи завершены; рабочее дерево содержит их результат.
- [ ] Файлы и экспорты совпадают с Interfaces; нет временных placeholder, кроме явно разрешённых до задачи 8.
- [ ] Тесты доказывают поведение и регрессии, а не просто наличие нового файла.
- [ ] Проверки выполнены в текущей версии; итог не основан только на словах исполнителя.
- [ ] Изменения ограничены задачей; замечания, влияющие на следующий этап, отражены в спецификации и плане.
