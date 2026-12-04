# Campaign Difficulty Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Три длинных авторских уровня DINO DRIFT с ощутимой сложностью с самого начала и ростом требований до финальной зимы.

**Architecture:** Авторские секции компилируются в существующий CourseDefinition; чистые функции вычисляют геометрию опасностей и поля для симуляции и Babylon. Кампания, управление и огонь остаются основой, сохранения переводятся на ревизию новых трасс с переносом открытий.

**Tech Stack:** Существующие TypeScript, Babylon.js 8, Vite, node:test, Playwright. Новые runtime-зависимости не требуются.

**Spec:** [Проект спецификации](../specs/2026-12-04-campaign-difficulty-design.md).

**Статус:** проект плана. Численные цели и выбор секционной архитектуры предложены автором; пользователь подтвердил Spec-Driven Development, но ещё не согласовал дизайн. Этот документ не означает начало реализации. После согласования сначала обновить спецификацию при необходимости, затем выполнять задачи по зависимостям.

## Global Constraints

- ID и порядок `desert → jungle → winter` сохраняются.
- Секции по 240 м; пустыня 9, джунгли 12, зима 15; startZ=4, дистанции 2160/2880/3600 м, length=finishZ+16.
- Цели освоенного прохождения: 300–420 / 420–540 / 540–660 с, без искусственного ожидания ради хронометража.
- MAX_SPEED=7,2 м/с, FIXED_STEP=1/120 с, тяга 6,8 м/с², затухание 0,52 с⁻¹, радиус плота 1,15 м.
- Огонь 10 с, полное охлаждение 1 с, штраф 1 с; возврат сохраняет жар и elapsed. Источник — fire.ts, не устаревшие 6/2 с в README.
- Часы опасностей — GameState.elapsed; ready, paused и finished их останавливают.
- Безопасная зона каждой внутренней контрольной точки: ±18 м; первые/последние 18 м также безопасны.
- Минимальная ширина рассчитанного коридора: 4,0 / 3,6 / 3,2 м; минимальное окно: 1,8 / 1,6 / 1,4 с; ожидание безопасного окна <=12 с.
- Минимальная дистанция читаемого предупреждения: 18 / 15,84 / 14,4 м при MAX_SPEED; проверка и на portrait.
- Механизмы: скорость края <=10 м/с; опасный круг radius>=0,6 м, капсула radius>=0,44 м.
- Новые модели и сигналы процедурные, графическое качество не меняет коллизии и правила.
- Сохранение v2: `dino-drift.progress.v2`, version=2, courseRevision=2. Открытия v1 переносятся, bestTime очищается, старый ключ не удаляется.
- Никакой публикации, SDK, мультиплеера, вертикальной физики или динамического изменения сложности.
- Сохранить посторонние пользовательские файлы, включая уже имеющиеся untracked `.pnp.cjs`, `.pnp.loader.mjs`, `.yarn/`.

## Review Focus

1. Возврат с полным жаром в произвольной фазе механизма: нет немедленного повторного поражения, можно восстановиться — задача 3.
2. Быстрый плот и движущийся навстречу край: контакт не пропускается, один возврат на шаг — задачи 2–3.
3. Мобильный экран и low: сигнал виден заранее, разлом совпадает с видимой водой, aimAt сохраняет точность — задача 4.
4. Повреждённый v2 при валидном v1, а также недоступный storage: открытия не теряются, старый рекорд не выдаётся за новый — задача 7.
5. Длинная зима, обратное движение и многократная смена карт: декор активируется правильно, ресурсы освобождаются — задача 8.

## Карта файлов и зависимостей

| Область | Создать | Изменить |
| --- | --- | --- |
| Авторские данные | `src/levels/layout-types.ts`, `compile-layout.ts`, `validate-layout.ts`, `layouts/{desert,jungle,winter}.ts` | `src/levels/types.ts`, `{desert,jungle,winter}.ts`, `src/game/course.ts` |
| Механика | `src/game/hazard-types.ts`, `hazards.ts`, `course-fields.ts` | `src/game/simulation.ts` |
| Отображение | `src/scene/common/mechanisms.ts`, `decoration-chunks.ts` | `obstacles.ts`, `blowers.ts`, `chasms.ts`, `water.ts`, `src/scene/world.ts`, `src/scene/biomes/{desert,jungle,winter}.ts`, при необходимости `level-scene.ts` |
| Прогресс | без новых production-файлов | `src/game/{campaign,progress-storage}.ts`, `src/ui/levels.ts`, `src/main.ts` только вывод рекорда |
| QA | `scripts/lib/{route-controller,run-report}.mjs`, `scripts/difficulty-check.mjs`, новые тесты по задачам | существующие browser/route/environment/production checks, README, package.json |

Зависимости: `1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9`. Такое выполнение даёт сначала работающий срез пустыни, затем две более сложные карты. У задач 5–6 есть авторская работа и ручная проверка; их нельзя заменить генерацией одинакового паттерна с растущими коэффициентами.

До изменений renderer сохранить performance baseline текущей пустыни по разделу 9 спецификации в `artifacts/difficulty/baseline.json`. Проверить git status; изоляцию рабочего дерева выбрать на этапе исполнения. Приведённые команды коммита — шаги будущей реализации, сейчас не выполняются.

## Task 1: Контракт и компиляция авторских секций

**Files:** создать `src/levels/{layout-types,compile-layout,validate-layout}.ts`, `tests/course-layout.test.ts`; изменить `src/levels/types.ts`, `src/game/course.ts`, `tests/course.test.ts`.

**Interfaces:**

- Consumes: существующие CourseDefinition, GateDefinition, RockDefinition, Blower, Chasm.
- Produces: `CourseBase`, `CourseSection`, `compileCourseLayout(base: CourseBase, sections: readonly CourseSection[]): CourseDefinition`, `CourseIssue`, `validateCourseLayout(definition: CourseDefinition): readonly CourseIssue[]`.
- Локальные типы `T & {readonly id:string}` для всех объектов; `CourseSection` и CourseBase точно по разделу 6 спецификации. Новые поля механизмов можно объявить сразу через hazard-types.ts; математическую реализацию оставить задаче 2.
- Выход компилятора — привычные gate/additionalGates и checkpointZ/additionalCheckpoints; новые course fields необязательны. Метаданные секций хранить как `CourseDefinition.sections?: readonly {id:string; startZ:number; endZ:number; intensity:1|2|3|4|5; skill:string}[]`.
- EncounterDefinition={id:string;enterZ:number;exitZ:number;entryOffsetX:number;hazardIds:readonly string[]} из раздела 6 спецификации: компилировать Z и ссылки на id, сохранять в CourseDefinition.encounters; неизвестная ссылка — ошибка с id эпизода.

- [ ] Написать `two sections compile local coordinates without mutating input`: для startZ=4, двух span=240, rock.z=30 во второй секции ожидаются z=274, checkpointZ=244, finishZ=484, length=500; исходные объекты идентичны клону. Первый gate становится gate, остальные — additionalGates. Для encounter проверить перевод enterZ/exitZ и ссылок hazardIds; неизвестный id отклоняется.
- [ ] Написать `invalid layouts name section and object`: пустая раскладка; повтор id; span=0/239/NaN; rock.z=241; gate полного размаха вне секции; Infinity в blower.halfSpan; NaN в additionalCheckpoints. Проверить code/path и Error с именем поля при createCourse.
- [ ] Написать `safe boundaries consider complete sweep`: gate.z=checkpoint+20, halfLength=5, radius=0,44 должен отклоняться, поскольку размах входит в ±18 м; gate.z=checkpoint+25 с теми же размерами допускается. Отдельно отклонить камень/ветер/разлом/currentZone в этой зоне.
- [ ] Написать `gate before first checkpoint is allowed outside spawn safety`: на двухсекционной карте gate.z=80 валиден; z=10 — нет. Существующий тест gate.z=110 около checkpoint=105 продолжает падать.
- [ ] Запустить `node --test tests/course-layout.test.ts tests/course.test.ts`, подтвердить падения новых требований; реализовать компилятор и структурную валидацию.
- [ ] Повторить команду и `npm run build`; существующие уровни ещё не переписывать. Усиленные правила безопасных зон применять к секционным картам, чтобы текущие тесты старых определений проходили до задачи 5.
- [ ] Commit: `feat: add authored course sections and validation`.

**Готово:** старые карты работают, новая раскладка детерминированно компилируется и отклоняет опасные границы.

## Task 2: Чистая геометрия опасностей и поля реки

**Files:** создать `src/game/{hazard-types,hazards,course-fields}.ts`, `tests/{hazards,course-fields}.test.ts`; изменить `src/levels/types.ts`, `src/game/course.ts`, `src/levels/validate-layout.ts`.

**Interfaces:**

- Consumes: CourseDefinition, стабильно составленные id, offsetX/z.
- Produces: HazardDefinition/HazardPose и `sampleHazard(hazard,elapsed)`, `intersectsHazard(x,z,radius,pose)` с точными типами раздела 6; `blowerPulseAt(blower:Blower,elapsed:number):number`; `CourseRuntime.hazards`, `windAt(z:number,elapsed?:number):number`, `currentAt(z:number):number`.
- CurrentZone, pulse и маятник/челнок заданы спецификацией. Runtime-механизмы используют x; авторские определения — offsetX. Не создавать зависимость pure-модулей от Babylon.

- [ ] Написать `pendulum and shuttle have exact repeatable poses`: meanAngle=0, amplitudeAngle=π/4, period=4, phase=0 → углы при t=0/1/2 равны 0/π/4/0; shuttle x=2, amplitudeX=3 → x=2/5/2. t и t+period совпадают с epsilon=1e-8.
- [ ] Написать `legacy gate sampling equals rotor sampling` для t=0,1,10 с reverse и phase; проверить один hazard на один gate и одинаковые отрезки старого gateSegment.
- [ ] Написать `capsule endpoints and tangent circles collide`: касание, оба конца капсулы, центр внутри, выход на 1e-6 за радиус; tangent=true. Проверить NaN/Infinity и нулевой period отклоняются валидатором до runtime.
- [ ] Написать `fields preserve legacy values and blend smoothly`: без pulse результат windAt(z,t) прежний; при floor=0,2 и period=4 множитель при t=0/1/3 равен 0,6/1/0,2. Зона start=100,end=140,speed=2,blend=8,base=1: currentAt(100/104/108/132/136/140)=1/1,5/2/2/1,5/1.
- [ ] Написать проверки speed края >10, недопустимой амплитуды, пересечения currentZones, blend*2>длины зоны, floor вне [0,1]; ошибки привязаны к id.
- [ ] Запустить `node --test tests/hazards.test.ts tests/course-fields.test.ts`, увидеть красные тесты, реализовать pure-функции и runtime-представления.
- [ ] Повторить целевые тесты, `npm test`, `npm run build`.
- [ ] Commit: `feat: add deterministic moving hazards and river fields`.

**Готово:** фаза и геометрия определяются общими функциями; новые поля не меняют старую физику до подключения.

## Task 3: Подключение механизмов к физике и безопасные возвраты

**Files:** изменить `src/game/simulation.ts`; создать `tests/difficulty-simulation.test.ts`; дополнить `tests/{simulation,multi-level-simulation,fire}.test.ts`.

**Interfaces:**

- Consumes: CourseRuntime.hazards, sampleHazard/intersectsHazard, windAt(z,elapsed), currentAt(z).
- Produces: существующий `stepGame(s:GameState,input:GameInput,dt:number,course:CourseRuntime):void` с новыми опасностями, без изменения управления и формата GameState.

- [ ] Написать `all hazard kinds respawn exactly once`: столкнуть плот с rotor/pendulum/shuttle по отдельности и с двумя перекрывающимися механизмами; respawns увеличен ровно на 1, eventId на 1, x/z у последней точки, vx=vz=0.
- [ ] Написать `checkpoint beyond a collision is not awarded`: преграда перед точкой, вход на максимальной скорости; checkpoint не перескакивает на следующую точку в том же подшаге. Допустить искусственную компактную fixture, не используемую в кампании.
- [ ] Написать `hot respawn is safe for every sampled arrival phase`: для 12 значений elapsed и heat=1, penaltyRemaining=1 вернуть к границе секций; за 2 с без огня нет второго возврата, затем доступна контртяга. elapsed и жар не сброшены возвратом.
- [ ] Написать `pause freezes all hazard clocks and fire`: cloned state после паузы не меняется; sampling с elapsed даёт прежнюю геометрию. Restart начинает с elapsed=0 и холодного огня.
- [ ] Написать `maximum relative speed cannot skip a hazard`: плот 7,2 м/с, край до 10 м/с навстречу, минимальные допустимые радиусы, 12 начальных фаз; ожидаемый контакт возвращает ровно один раз. dt=0,075 разбивается на подшаги, NaN/0/negative dt игнорируются.
- [ ] Запустить `node --test tests/difficulty-simulation.test.ts`, затем реализовать порядок из раздела 7. Удалить старый отдельный цикл gates, чтобы rotor не срабатывал дважды.
- [ ] Запустить `npm test`, `npm run build`, `npm run check:physics-route`; текущий бот должен ещё проходить старые три карты. При изменении касания объяснить необходимые изменения fixture, а не ослаблять проверку.
- [ ] Commit: `feat: integrate timed hazards with checkpoint-safe physics`.

**Готово:** одна детерминированная симуляция обслуживает старые и новые механизмы.

## Task 4: Совпадающие визуальные механизмы и разломы во всех биомах

**Files:** создать `src/scene/common/mechanisms.ts`, `tests/mechanisms-world.test.ts`; изменить `src/scene/common/{obstacles,blowers,chasms,water}.ts`, `src/scene/world.ts`, `src/scene/biomes/{desert,jungle,winter}.ts`, `scripts/environment-check.mjs`; при необходимости `src/scene/level-scene.ts`.

**Interfaces:**

- Consumes: CourseRuntime.hazards и sampleHazard; blowerPulseAt; biomeId/BiomeLook.
- Produces: `createMechanisms(scene:Scene,course:CourseRuntime,biomeId:BiomeId): {casters:AbstractMesh[]; update(elapsed:number):void}`.
- Общая палитра разлома выбирается по biomeId; `createWater` получает biomeId как дополнительный аргумент из createWorld. Ветер отображает pulse при state.elapsed, а декоративное время сохраняется отдельно там, где оно не кодирует опасность.

- [ ] Написать NullEngine-тест `visual colliders follow sampled hazard poses`: для всех трёх видов и t=0/1/10 центры, endpoints и radius визуального коллайдера совпадают с sampleHazard с epsilon=1e-6. Проверить противоположный знак rotation.y Babylon.
- [ ] Написать `low preserves all hazards and warnings`: одинаковые id и collision silhouettes на low/high; source geometry/декор могут различаться, обязательные сигналы — нет. Проверить одну визуальную балку на один rotor.
- [ ] Написать `all biome drops expose the collision water edge`: тестовые джунгли/зима с chasm; XZ края воды совпадает с waterEdge. Геометрию и декор над областью падения вырезать/переставить; палитра соответствует биому. Снимок дополнительно проверяет, что видимая земля не имитирует опору.
- [ ] Запустить целевые тесты и увидеть падения; реализовать механизмы, вентиляторы и параметризацию разломов.
- [ ] В dev-сцене с короткими test fixtures снять вход/контакт в desktop и portrait, проверить дистанции предупреждений 18/15,84/14,4 м и незакрытость HUD. Если менялась камера, проверить picking через существующий aimAt на DPR1/2.
- [ ] Запустить `npm test`, `npm run build`; с dev-сервером `npm run check:environment` для каждого LEVEL_ID и `npm run check:fire`. Проверить, что pause останавливает сигналы силы и механизмы вместе с физикой.
- [ ] Commit: `feat: render shared hazard poses across all biomes`.

**Готово:** игрок видит действительную опасность и её состояние до контакта.

## Task 5: Полная пустыня как первый рабочий срез

**Files:** создать `src/levels/layouts/desert.ts`, `tests/difficulty-layouts.test.ts`, `scripts/lib/{route-controller,run-report}.mjs`; изменить `src/levels/desert.ts`, `scripts/physics-route-check.mjs`, `tests/{course,canyon-hazards}.test.ts`.

**Interfaces:**

- Consumes: compileCourseLayout, полный runtime и renderer, D1–D9 из спецификации.
- Produces: `DESERT_LAYOUT:readonly CourseSection[]`; `DESERT_LEVEL` с прежним id/title и новым course; `runRoute(level:LevelDefinition,options:{limitSeconds:number}):RunReport` в route-controller.mjs, тип отчёта из раздела 10 спецификации.
- Наблюдатель в run-report.mjs: `createRunObserver(level:LevelDefinition):{observe(state:Readonly<GameState>):void;report():RunReport}`. Типы в JS задаются JSDoc import.
- Route controller может читать карту/фазы, но изменяет только GameInput. RunReport наблюдает состояние после каждого физического шага. Сохранить существующий отчёт маршрута, добавив секции и ревизию.

- [ ] Написать контракт пустыни: 9 секций, start=4, finish=2164, length=2180, checkpoints=[244,484,724,964,1204,1444,1684,1924]; первая опасность в локальных 18–45 м; присутствуют все навыки D1–D9.
- [ ] Перенести проверки старого каньона с привязки к z=105/162 на названные секции/fixture. Сохранить содержательные требования: контртяга спасает у разлома, ветер читаем, встречные балки требуют окна. Старое утверждение `other courses retain full-width water and still air` перенести на fixture карты без полей до смены остальных карт.
- [ ] Запустить `node --test tests/difficulty-layouts.test.ts tests/canyon-hazards.test.ts`, увидеть падения; написать авторские D1–D9 с точными координатами под ограничения спецификации. Не копировать одну секцию девять раз.
- [ ] Обновить controller: фазовое ожидание вне размаха, слалом, контртяга, жар. Запустить `npm run check:physics-route` с лимитом 1200 с на карту, убедиться в завершении без записи x/z и собрать времена секций. Убрать старое безусловное требование «каньон 240–300 с», заменив целевыми 300–420 с для его освоенного route-профиля.
- [ ] Вручную пройти пустыню с первого старта и после горячего возврата; проверить D1 даёт реальное испытание, D9 существенно сложнее. Снять кадры D1/D4/D6/D9, записать нерешённые вопросы баланса.
- [ ] Запустить `npm test`, `npm run build`, `npm run check:physics-route`. Исправить карту, если достижение хронометража основано на искусственных простоях, а не дистанции и манёврах.
- [ ] Commit: `feat: author a long desert course with escalating challenges`.

**Готово:** один длинный уровень целиком работает от меню до финиша; архитектура доказана игровым срезом.

## Task 6: Джунгли и финальная зима

**Files:** создать `src/levels/layouts/{jungle,winter}.ts`; изменить `src/levels/{jungle,winter}.ts`, `tests/difficulty-layouts.test.ts`, `tests/{jungle-world,winter-world,multi-level-simulation}.test.ts`, `scripts/lib/route-controller.mjs` при необходимости.

**Interfaces:**

- Consumes: J1–J12/W1–W15 спецификации, новые механизмы, controller задачи 5.
- Produces: `JUNGLE_LAYOUT` и `WINTER_LAYOUT` того же типа; существующие экспорты уровней; метаданные интенсивности и навыков всех 36 секций кампании.

- [ ] Добавить падающие контрактные тесты: jungle finish=2884,length=2900,12 секций,11 checkpoints; winter finish=3604,length=3620,15 секций,14 checkpoints. Проверить checkpoint[i]=4+240*(i+1), длины строго растут.
- [ ] Добавить `new mechanisms are introduced before combination`: первый pendulum в J2 отдельно, shuttle в J6 отдельно; W15 не содержит неизвестный вид, число взаимодействующих факторов не выше четырёх. Проверять author metadata и дополнительно кадры, поскольку одна метка не доказывает композицию.
- [ ] Реализовать J1–J12, проверить отдельные новые механизмы с 12 фазами и горячим запасом; затем W1–W15. Ветер/течение брать через явные зоны, без повышения глобальной тяги и без изменения огня.
- [ ] Запустить `npm test`, `npm run build`, `npm run check:physics-route`. Для route-профиля цели jungle=420–540 с,winter=540–660 с; отчёт содержит все контрольные точки, секции и отсутствие телепортов. Не подгонять controller искусственными ожиданиями.
- [ ] Вручную проверить J2/J6/J12 и W1/W8/W15 на desktop/portrait; после смены биома первый участок требует освоенных навыков, финал сложнее предыдущего финала, но имеет читаемые окна и выход.
- [ ] Commit: `feat: author longer jungle and winter challenge courses`.

**Готово:** три полных маршрута с разным характером, последовательным обучением и зимним финалом.

## Task 7: Перенос открытий и отдельные рекорды новых трасс

**Files:** изменить `src/game/{campaign,progress-storage}.ts`, `src/ui/levels.ts`, `src/main.ts` в месте вывода рекордов; дополнить `tests/{campaign,progress-storage,session}.test.ts`, `scripts/{levels-check,production-check}.mjs`.

**Interfaces:**

- Consumes: прежние сохранения v1, стабильные LevelId, три новые карты.
- Produces: CampaignProgress version=2, LevelResult `{completed:boolean;bestTime:number|null;courseRevision:2}`; существующие createProgress/recordFinish/parseProgress/loadProgress/saveProgress сохраняют имена и сигнатуры с новым типом.
- Добавить `parseStoredProgress(raw:string|null):CampaignProgress|null` для различения невалидного значения и валидного чистого старта; `parseProgress(raw)` остаётся безопасной обёрткой с createProgress fallback. Внутренний v1 parser возвращает валидные старые данные или null, мигратор очищает времена. `PROGRESS_KEY` теперь v2; legacy key — отдельная константа.

- [ ] Написать `v1 unlocks migrate but records do not`: completed desert/jungle сохраняет winter unlocked, все bestTime=null, courseRevision=2; исходная строка v1 не перезаписывается и не удаляется.
- [ ] Написать `valid empty v2 wins over completed v1`: загрузить свежий валидный v2 и старый пройденный v1, ожидается именно v2. Повреждённый v2 + валидный v1 восстанавливает открытия. Нельзя отличать валидность сравнением результата с createProgress.
- [ ] Написать `new finish creates revision two record`: при старом completed=true,bestTime=null первое новое время принимается; следующие улучшения сохраняют минимум. NaN/Infinity/<=0 отвергаются, completed=false с временем и revision!=2 невалидны.
- [ ] Написать storage- и session-тесты бросающих getItem/setItem: нет исключения наружу, открытия в памяти сохраняются, следующий уровень доступен; запись идёт в v2. Проверить double completeRun как раньше.
- [ ] Запустить целевые тесты и подтвердить падения; реализовать миграцию и строку «Рекорд ещё не установлен» для открытой карты без нового времени. Обновить все browser seed payloads, прогнать сценарий переноса реального v1.
- [ ] Запустить `npm test`, `npm run build`, `npm run check:levels`, `npm run check:production`.
- [ ] Commit: `feat: preserve campaign unlocks across course revision migration`.

**Готово:** старый игрок сохраняет доступ, рекорды новых длинных уровней честно начинаются заново.

## Task 8: Ограничение активного декора и нагрузка длинных карт

**Files:** создать `src/scene/common/decoration-chunks.ts`, `tests/decoration-chunks.test.ts`; изменить `src/scene/biomes/{desert,jungle,winter}.ts`, их detail builders при необходимости, `scripts/level-view-check.mjs`, `scripts/environment-check.mjs`.

**Interfaces:**

- Consumes: existing meshes/materials, courseZ из biome update, сохранённый baseline.
- Produces: `createDecorationChunks(meshes:readonly AbstractMesh[]):{update(courseZ:number):void;dispose():void}`; chunk=120 м, диапазон видимости `[courseZ-60,courseZ+180]`, выбор чанка по пересечению bounds с диапазоном. Общий helper не владеет Babylon-ресурсами; dispose очищает ссылки, scene.dispose освобождает mesh/material/observers.
- Передавать только декор; не вызывать setEnabled(false) у общего source mesh с видимыми instances. Группировка по фактическим bounds, не только position.z, чтобы деревья на границе не мигали.

- [ ] Написать `chunks include intersecting bounds and work backwards`: объекты на каждой границе, движение вперёд и назад; видимые декорации включаются, скрытые выключаются. Сильный возврат с конца к старту восстанавливает стартовый декор за один update.
- [ ] Написать `shared instance sources remain valid`: источник вне окна, instance внутри; instance видим. Повторный update не создаёт материалы/meshes/observers. dispose идемпотентен.
- [ ] Запустить целевой тест, реализовать helper и подключить ко всем биомам; сначала измерить влияние. Для зимних повторяемых елей заменить уникальную геометрию инстансами, только если бюджет создания превышен; проверить сохранение внешнего вида.
- [ ] Снять 30+600 кадров start/middle/finale на одинаковом оборудовании: low p95<=1,25× baseline пустыни, подготовка карты<=1,5× baseline. Если цель не достигнута, измерить оставшиеся terrain/shadow/creation затраты и исправлять их, не менять обязательные опасности и дальность сигнала.
- [ ] Запустить 20 циклов переключения трёх карт: scenes=1, counts стабильны для одинаковой карты/качества, dispose во время load не активирует сцену позже. Запустить `npm test`, `npm run build`, `node scripts/level-view-check.mjs`.
- [ ] Commit: `perf: bound visible decoration on long campaign courses`.

**Готово:** данные производительности подтверждают бюджет; отсутствие физического телефона явно отражается в отчёте.

## Task 9: Проверка сложности и итоговая приёмка

**Files:** создать `scripts/difficulty-check.mjs`, `tests/layout-clearance.test.ts`, `docs/superpowers/verification/2026-12-04-campaign-difficulty.md`; расширить `src/levels/validate-layout.ts`, `scripts/lib/{route-controller,run-report}.mjs`, `scripts/{levels-check,environment-check,production-check}.mjs`; изменить `package.json`, README.

**Interfaces:**

- Consumes: полная кампания, метаданные секций, RunReport и обычный GameInput.
- Produces: `npm run check:difficulty = node scripts/difficulty-check.mjs`; JSON-отчёты и снимки в `artifacts/difficulty/`, итоговый Markdown-отчёт. Никакой сетевой телеметрии.

- [ ] Написать `clearance rejects disconnected and too narrow corridors`: fixtures с геометрически закрытым проходом, коридором 3,19 м на зиме и допустимым 3,2 м, смещением пути между сечениями z=0,5 м. Валидатор считает весь диск и радиусы статических коллайдеров, затем проверяет связность; допустимая ширина интервала центра >=1,7/1,3/0,9 м, движущиеся преграды исключены. Отдельная fixture с rotor, перекрывающим русло частью размаха, должна проходить статическую проверку и требовать временной. Добавить `validateStaticClearance(course:CourseRuntime):readonly CourseIssue[]` в validate-layout.ts; createCourse его не вызывает, чтобы не создавать циклическую зависимость.
- [ ] Реализовать check:difficulty с 12 начальными фазами для каждого EncounterDefinition и тремя heat-профилями (0;0,8;1 со штрафом 1 с). Для измерения окна стартовать при enterZ с entryOffsetX,vx=0,vz=3 и сканировать моменты входа по 0,05 с в горизонте 12 с. Для каждого эпизода/heat-профиля зафиксировать один успешный trace `{at:number;input:GameInput}[]` относительно входа; при сканировании воспроизводить его неизменно без доступа к фазе и адаптации. Успех требует выхода всего плота за exitZ, отсутствия поражения и vz>0,2 без движения назад; консервативная длина серии last−first−0,1 >=1,8/1,6/1,4 с. Отдельно адаптивным controller подтвердить достижение входа из безопасной полосы с ожиданием<=12 с; сохранить неудачные трассы ввода. Полные маршруты проходят без записи координат.
- [ ] Проверить простые стратегии без огня / огонь прямо / постоянное следование центру. Каждая не завершает ни одну карту за 1200 с. Если завершает, исправить авторский обход, сохранив основной решаемый маршрут; не блокировать стратегию специальным условием победы.
- [ ] Прогнать три полных route-профиля и собрать времена, возвраты, секции, пики скорости, checkpoints. Лимит аварийной остановки 1200 с; успешный route-профиль укладывается в цели каждой карты. Статический validator и один бот не объявляются доказательством баланса.
- [ ] Провести игровые сессии по разделу 8 спецификации: минимум 8 участников, по 2 попытки; отдельно записывать опыт участника, первое поражение, возвраты, время, замечания о видимости. Если участников нет, поставить «игровая проверка баланса ожидается»; не генерировать данные вместо неё. Вносить изменения параметров в layout, обновляя spec при изменении согласованных целей.
- [ ] С dev-сервером проверить мышь и два touch-пальца, fire release при смене карты, pause/blur, hot respawn, финиш/перезапуск всех трёх уровней, v1 migration и финальную зиму без next-level. Environment: все LEVEL_ID × low/medium/high; desktop/portrait; LDR fallback хотя бы для зимы и всех новых сигналов.
- [ ] Обновить README под новые дистанции, механизмы, checkpoints, длительности как ориентиры, v2 и фактические 10/1 секунды огня/охлаждения; добавить check:difficulty и методику отчётов. Не выдавать автоматический route за ручное прохождение.
- [ ] Запустить `npm test`, `npm run build`, `npm run check:physics-route`, `npm run check:difficulty`, `npm run check:browser`, `npm run check:fire`, `npm run check:levels`, `node scripts/level-view-check.mjs`, `npm run check:production`, `git diff --check`. check:production запускает собственный preview; остальные browser checks требуют dev-сервер.
- [ ] В verification записать фактические команды/результаты, оборудование, метрики, снимки, состояние ручного баланса. Только после этого заявлять соответствие проверенным требованиям.
- [ ] Commit: `test: verify campaign difficulty progression and route fairness`.

**Готово:** каждое требование имеет свидетельство либо явно обозначенную непроверенную часть. Отсутствие игровых участников нельзя скрыть зелёными unit-тестами.

## Связь требований с задачами

| Требование спецификации | Задачи |
| --- | --- |
| Длина, секции, порядок, разнообразие | 1, 5, 6 |
| Новые механизмы, ветер и течение | 2, 3, 4 |
| Возрастающая сложность, первые испытания, финал | 5, 6, 9 |
| Окна, коридоры, горячий возврат | 1, 3, 9 |
| Общие часы физики/визуала и видимость | 2, 3, 4 |
| Старые открытия и новые рекорды | 7 |
| Длинная зима и стабильные ресурсы | 8 |
| Управление, fire, browser/production регрессии | 3, 4, 7, 9 |
| Человеческая проверка баланса | 9 |

## Передача исполнителю

Читать спецификацию и этот план вместе. Перед каждой задачей проверить зависимости и текущие файлы, написать содержательные падающие проверки, затем реализовать и подтвердить результат. Решения по точным координатам внутри секций оставлены автору уровней в рамках ограничений; новые типы механик и изменения целевых длительностей требуют обновления спецификации. Не начинать продуктовую реализацию до согласования проекта архитектуры. Пользователь запросил подготовку плана, а не немедленное исполнение.
