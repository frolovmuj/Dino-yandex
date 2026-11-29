# Dino Drift: приёмка трёх уровней

Дата: 30 ноября 2026. Проверки выполнены на локальном `http://127.0.0.1:5173` и production preview. Тестовый renderer: headless Chrome, WebGL 2, `ANGLE (Apple, ANGLE Metal Renderer: Apple M5)`.

## Итоги

- Порядок кампании desert → jungle → winter проверен в dev: тестовый сценарий запускает штатную игровую логику финиша, сохранение прогресса, переходы, повтор и завершение кампании. После финиша desert разблокировка видна на свежей странице; winter ещё закрыта. Финиш winter не показывает четвёртый маршрут.
- Production UI всех трёх уровней прошёл проверку с заранее заполненным localStorage: корректное название и регион, выбор, запуск, мышь, Space, пауза с остановкой таймера и возврат в меню. Production-запросы не содержали `/src/`, ошибок сети, JavaScript или WebGL. Seeded storage проверяет доступность UI, а не цепочку разблокировки.
- Обычные фиксированные `GameInput` полностью проходят все три физические трассы без записи позиции и телепортации: desert — 41.675 с, jungle — 44.983 с, winter — 47.808 с симуляционного времени; 0 возвратов для каждой. Пиковая скорость до 6.085 м/с. Подробные данные: `artifacts/three-levels/physics-route.json`. Это проверка симуляционного маршрута, не ручное прохождение.
- Нативный Playwright mouse/Space-проход завершил desert за 45.55 с с одним возвратом к чекпоинту. Jungle не завершён за 120 с: z=131.43 из 238, 9 возвратов у вращающегося барьера. Полная нативная кампания не подтверждена; точные результаты сохранены в `artifacts/three-levels/native-playthrough.json`.

## Renderer, качество и снимки

- `scripts/environment-check.mjs` параметризован по `LEVEL_ID`, `QUALITY`, `FORMAT`, `BASE_URL`; `NO_HDR=1` принудительно выбирает LDR fallback. Проверяются позиции rock/marker, вращение gate при elapsed 0/1/10, normals, тени инстансов, uniforms и остановка анимации воды и gate на паузе.
- Матрица 18 сочетаний (3 карты × low/medium/high × desktop 1440×900 DPR2 / portrait 390×844 DPR1) прошла с 30 прогревочными и 10 измеряемыми кадрами на сценарий. Все три уровня также прошли high/LDR. Короткие выборки подтверждают загрузку renderer и снимки, но не используются как performance evidence.
- На всех сочетаниях сохранены start/middle/checkpoint/barrier/finish/pause в `artifacts/three-levels/`. В первоначальных scene-only screenshots для jungle/winter заголовок оставался статическим desert-текстом из исходного DOM. После исправления QA harness пересняты jungle и winter high/portrait с правильными подписями. Корректные production-экраны трёх уровней находятся в `artifacts/three-levels/production/`.
- LDR fallback прошёл на desert, jungle и winter без предупреждений браузера или shader errors. Empty-obstacle course отдельно проверен в настоящем WebGL2: после исправления shader readiness завершился.

## Performance low

Метод: один и тот же Mac M5/ANGLE Metal, low, 1440×900 DPR2, по 30 прогревочных + 600 измеряемых кадров в одинаковых сценариях start/middle/barrier/finish. Серии запускались последовательно. Значение — p95 длительности кадра в миллисекундах; для каждой новой трассы сравнение идёт с тем же сценарием desert.

| Сценарий | Desert | Jungle | Jungle / desert | Winter | Winter / desert |
| --- | ---: | ---: | ---: | ---: | ---: |
| Start | 23.4 | 17.5 | 0.75× | 17.5 | 0.75× |
| Middle | 16.9 | 17.6 | 1.04× | 17.6 | 1.04× |
| Barrier | 23.3 | 17.5 | 0.75× | 17.4 | 0.75× |
| Finish | 16.8 | 17.4 | 1.04× | 17.5 | 1.04× |

Максимум — 1.042× при бюджете 1.25×. Исходные JSON по каждому уровню: `artifacts/three-levels/{desert,jungle,winter}-desktop-low/report.json`; каждый подтверждает `samplesPerScenario: 600` и пустой список сообщений.

## Lifecycle и исправления

`node scripts/level-view-check.mjs` прошёл: один shader warm-up cycle всех карт, затем 20 измеряемых циклов desert/jungle/winter на одном view. После warm-up подписи ресурсов и observers одинаковы на циклах 1, 2 и 20; между уровнями остаётся одна сцена, при подготовке кратко существуют две. Во время dispose загрузка кандидата отвергается, после dispose сцен 0. Проверены DPR2 aim, совпадающий Promise конкурентной загрузки, откат плохого кандидата и повтор после синхронной ошибки рендера.

Стабильные engine observable counts по активной карте: desert — `onEndFrame` 214, `onResize` 2, `onDispose` 1, `onReleaseEffects` 22; jungle — 78/2/1/20; winter — 95/2/1/19. Остальные просмотренные engine observable поля — 0. Raw и active counts совпадают после кадра/макрозадачи. Прогрев нужен, потому что ленивые шейдеры один раз добавляют `onEndFrame` callbacks.

Проверки обнаружили четыре небольших дефекта и добавили регрессии:

- `GameView.render` теперь обрамляет active и candidate рендеры `Engine.beginFrame/endFrame`; без этого приложение на собственном RAF накапливало одноразовые `onEndFrame` callbacks.
- Синхронная ошибка подготовки candidate больше не оставляет заблокированный rejected loading promise; проверен успешный retry.
- Water shader резервирует один inert uniform slot при пустом списке foam sources; в GLSL больше не возникает `rocks[0]`.
- Winding берегов jungle/winter обращал их normals вниз; изменены порядок индексов и общая фаза поперечного wobble. NullEngine regressions проверяют монотонность соседних профилей и отсутствие downward normals.

## Команды

Прошли: `npm test` (53/53), `npm run build` (успех, обычное предупреждение о чанке >500 кБ), `npm run check:browser`, `npm run check:fire`, `npm run check:levels`, `node scripts/level-view-check.mjs`, `npm run check:production`, `npm run check:physics-route`, `git diff --check`.

`check:levels` использует test-only hook для перехода симуляции к финишу; он не выдаётся за native playthrough. `check:production` использует подготовленный localStorage и поэтому доказывает production UI всех карт, но не последовательное открытие. Native mouse/Space evidence ограничено полностью пройденной desert; полный physics-route даёт отдельное evidence для всех карт.

## Независимая финальная сверка архитектора

После завершения правок рендера повторно выполнены `npm test` — 53/53, `npm run build` — exit 0 и `git diff --check`. Прочитаны изменения всех девяти этапов и 21 JSON-отчёт renderer; в них нет сообщений браузера. Проверены исходный код и результаты полного physics-route: координаты состояния напрямую не меняются, все три трассы завершаются без возвратов. Полный нативный автопрогон всей кампании в эту положительную оценку не включён.

Работа оставлена в исходной рабочей папке с сохранением существовавших пользовательских правок. Игровой код и проверки писали исполнители `gpt-6-luna`; архитектурные решения и финальное ревью выполнял основной агент. Снимки исходного состояния сохранены в игнорируемом workspace плана.
