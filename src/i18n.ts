// Russian source strings retain the original edition; all other Bridge languages use English.
let language: 'en' | 'ru' = 'en';
export function setLanguage(value: string) { language = value.toLowerCase().split(/[-_]/)[0] === 'ru' ? 'ru' : 'en'; }
export function getLanguage() { return language; }
const phrases = `
Джойстик — направление. Удерживай ОГОНЬ. Доберись до флагов!|Joystick to steer. Hold FIRE. Reach the flags!
Мышь — направление. Удерживай ПРОБЕЛ. Доберись до флагов!|Mouse to steer. Hold SPACE. Reach the flags!
Огнедышащий динозавр на плоту. Управляй пламенем и следи за перегревом в DINO DRIFT.|A fire-breathing dinosaur on a raft. Ride the river with flame-powered thrust in DINO DRIFT.
динозавр на плоту|dinosaur rafting
Трёхмерная водная трасса с динозавром на плоту|3D river course with a dinosaur on a raft
Собираем плот…|Preparing your raft…
Почти готовы к отплытию|Almost ready to sail
Баланс диномонет|Dino coin balance
ДИНОМОНЕТ|DINO COINS
ВРЕМЯ ЗАПЛЫВА|RUN TIME
Музыка|Music
Включить звук|Unmute
Выключить звук|Mute
Пауза|Pause
Выход|Exit
МАРШРУТ|ROUTE
КАНЬОН|CANYON
ЗИМА|WINTER
Тихая заводь|Quiet Creek
Таёжный сплав|Taiga River
Главное меню|Main menu
ТВОЙ ДИНОЗАВР|YOUR DINOSAUR
Динозавр на плоту|Dinosaur on a raft
Новые динозавры скоро появятся|More dinosaurs are coming soon
Предыдущий динозавр|Previous dinosaur
Следующий динозавр|Next dinosaur
ВЕСЁЛЫЙ ПЛОВЕЦ|HAPPY RAFTER
ИМЯ ИГРОКА|PLAYER NAME
Имя игрока|Player name
Шапочки для дино скоро появятся|More hats are coming soon
СМЕНИТЬ ШАПОЧКУ|CHANGE HAT
ГЛАВНОЕ МЕНЮ|MAIN MENU
ИГРАТЬ|PLAY
МАГАЗИН|SHOP
Выбор маршрута|Choose a route
МАРШРУТЫ|ROUTES
Каньон|Canyon
Джунгли|Jungle
Зима|Winter
ПЛОТ ГОТОВ. РЕКА ЗОВЁТ!|RAFT READY. RIVER CALLING!
РЕЖИМ ИГРЫ|GAME MODE
Карта каньона|Canyon map
ОДИН ДИНОЗАВР. ОДНА РЕКА. БОЛЬШОЕ ПРИКЛЮЧЕНИЕ.|ONE DINO. ONE RIVER. A BIG ADVENTURE.
ОДИНОЧНЫЙ|SOLO
Совместная игра скоро появится|Co-op is coming soon
С ДРУЗЬЯМИ|WITH FRIENDS
Создание лобби скоро появится|Lobbies are coming soon
СОЗДАТЬ ЛОББИ|CREATE LOBBY
МЫШЬ|MOUSE
направление|steer
ПРОБЕЛ|SPACE
огонь|fire
пауза|pause
Прогресс маршрута|Route progress
СТАРТ|START
ФЛАГИ|FLAGS
ФИНИШ|FINISH
Пройденная часть маршрута|Completed route
Вернуться к контрольной точке|Return to checkpoint
ВЕРНУТЬ ПЛОТ|RESET RAFT
Джойстик направления|Steering joystick
Удерживать огненный выдох|Hold for flame thrust
ОГОНЬ|FIRE
Игра на паузе|Game paused
ПАУЗА|PAUSED
ДИНО ОТДЫХАЕТ|DINO IS RESTING
Река подождёт. Продолжим, когда будешь готов.|The river can wait. Continue when you are ready.
ПРОДОЛЖИТЬ|CONTINUE
В МЕНЮ|MAIN MENU
Финиш|Finish
БЕРЕГ ДОСТИГНУТ|SHORE REACHED
ВОТ ЭТО ЗАПЛЫВ!|WHAT A RIDE!
Маленький дино, большая победа.|Little dino, big victory.
СЛЕДУЮЩИЙ УРОВЕНЬ|NEXT LEVEL
Все маршруты пройдены!|All routes completed!
ЕЩЁ ОДИН ЗАПЛЫВ|RACE AGAIN
СОБЕРИ СВОЮ КОЛЛЕКЦИЮ|BUILD YOUR COLLECTION
Закрыть магазин|Close shop
Закрыть|Close
Собери свою коллекцию. Покупки и выбранный облик сохраняются.|Build your collection. Purchases and your chosen skin are saved.
Баланс|Balance
Предпросмотр динозаврика|Dinosaur preview
Стандартный скин|Classic skin
Нажми на название скина, чтобы примерить · Потяни, чтобы повернуть|Select a skin name to try it · Drag to rotate
СМОТРЕТЬ РЕКЛАМУ|WATCH AD
Реклама недоступна на этой платформе.|Ads are unavailable on this platform.
Награда за рекламу: +250 диномонет!|Ad reward: +250 dino coins!
Начислено +250 диномонет, но профиль не удалось сохранить. Награда действует в этой сессии.|+250 dino coins awarded. Saving failed; the reward lasts for this session.
Реклама закрыта. Награда не начислена.|Ad closed. No reward granted.
Не удалось показать рекламу. Попробуй позже.|The ad could not be shown. Try again later.
КУПИТЬ|BUY
ВЫБРАН|SELECTED
ВЫБРАТЬ|SELECT
Бесплатно · оригинальный облик.|Free · the original look.
Реклама доступна при запуске на Playgama.|Ads are available when playing on Playgama.
На этой платформе реклама недоступна.|Ads are unavailable on this platform.
Смотрим рекламу…|Ad playing…
Загружаем рекламу…|Loading ad…
Повторно через|Available in
Награда доступна · раз в 5 минут|Reward available · once every 5 minutes
Готовим новый маршрут…|Preparing the next route…
Возвращений к точке:|Checkpoint resets:
Чистый заплыв — без возвращений!|Clean run — no resets!
Награду можно получить раз в 5 минут.|You can claim this reward once every 5 minutes.
Не удалось запустить рекламу. Попробуй позже.|The ad could not start. Try again later.
Выбран стандартный скин.|Classic skin selected.
Выбран |Selected: 
 куплен и выбран!| purchased and selected!
Покупка действует в этой сессии, но не удалось сохранить профиль.|Purchase available this session, but saving failed.
Не хватает диномонет. Пройди трассу, чтобы заработать ещё.|Not enough dino coins. Complete a route to earn more.
Этот скин уже куплен.|You already own this skin.
Не удалось найти этот товар.|This item could not be found.
Эта возможность скоро появится.|This feature is coming soon.
Чтобы выйти, закрой эту вкладку.|Close this tab to exit.
Выбран одиночный заплыв.|Solo rafting selected.
Снова у контрольной точки. Попробуем ещё!|Back at the checkpoint. Try again!
Плот вернулся к старту.|The raft returned to the start.
Графика приостановлена. Обнови страницу, если изображение не вернётся.|Graphics paused. Reload if the image does not return.
 диномонет за контрольную точку!| dino coins for the checkpoint!
Перегрев! Секунда передышки — сейчас будет пепел.|Overheated! Take a breath and release the fire button.
Апчхи! Штраф окончен — огонь восстанавливается.|Achoo! Ready again — press fire to continue.
Флаг пройден! При падении плот вернётся сюда.|Checkpoint reached! Your raft will return here after a fall.
Острые камни взрывают дино!|Watch out for spiky rocks!
Контрольные точки:|Checkpoints:
Первое прохождение:|First completion:
Без возвращений:|No resets:
Итого за заезд:|Run total:
Награды действуют в этой сессии, но не удалось сохранить их в этом браузере.|Rewards last for this session, but could not be saved.
Не удалось запустить 3D сцену|The 3D scene could not start
Попробуй обновить страницу или открыть игру в браузере с поддержкой WebGL.|Reload or try a browser that supports WebGL.
Не удалось запустить Playgama Bridge|Playgama Bridge could not start
Проверь соединение и попробуй ещё раз.|Check your connection and try again.
Повторить|Retry
Загрузка маршрута…|Loading route…
Выбрать маршрут:|Choose route:
Сначала пройди первый уровень — Каньон|Complete Canyon first
Пройди Каньон|Complete Canyon
Рекорд ещё не установлен|No record yet
, недоступно: сначала пройди Каньон|, locked: complete Canyon first
Плот возвращён.|Raft reset.
Плот сорвался в пропасть.|Your raft fell into a chasm.
Дино взорвался о шипастый камень.|Your dino hit a spiky rock.
Плот задел вращающиеся ворота.|Your raft hit a rotating gate.
Плот задел маятник.|Your raft hit a pendulum.
Плот задел подвесное бревно.|Your raft hit a hanging log.
Плот задел краба.|Your raft hit a crab.
Плот попал под ледяной пресс.|Your raft hit an ice press.
Плот задел сосульки.|Your raft hit the icicles.
Плот задел льдину.|Your raft hit drifting ice.
Плот задел лесопилку.|Your raft hit a sawmill.
Плот вернулся.|Raft returned.
Возврат к флагу.|Back to the checkpoint.
Возврат к старту.|Back to the start.
Предпросмотр:|Preview:
Потяни, чтобы повернуть.|Drag to rotate.
Изменения действуют в этой сессии, но не удалось сохранить профиль|Changes last for this session, but saving failed
Не удалось загрузить уровень|The level could not load
Не удалось загрузить облачный профиль. Изменения доступны только до закрытия этой сессии.|Cloud save could not load. Changes last for this session only.
Не удалось сохранить переносимый профиль в облаке. Прогресс действует в этой сессии.|Cloud saving failed. Progress lasts for this session only.
Черничный|Blueberry
Черничный венец с листочками, гроздь на хвосте и лавандовый нагрудник.|A leafy blueberry crown, berry tail and lavender bib.
Арбузик|Watermelon
Полосатая арбузная кожура, красные дольки и заметные семечки.|Striped watermelon rind, red slices and bold seeds.
Капитан|Captain
Фуражка, матросский воротник, спасательный круг и золотой якорь.|A captain's cap, sailor collar, life ring and golden anchor.
Вулкан|Volcano
Обсидиановый панцирь, раскалённые трещины и огненный гребень.|Obsidian armor, glowing cracks and a fiery crest.
Король сплава|River King
Золотая корона, бархатная мантия, меховой воротник и медальон.|A golden crown, velvet cape, fur collar and medallion.
Мандарин|Mandarin
Листовой венец, крупные дольки вдоль спины и хвоста, цитрусовый срез на боку.|A leafy crown, citrus slices along the back and tail, and an orange emblem.
Ледышка|Frost
Кристаллическая корона, гребень до хвоста и снежный знак на животе.|A crystal crown, icy crest and a snowflake on the belly.
Скин|Skin
скин|skin
`.trim().split('\n').map(line => line.split('|') as [string, string]).sort((a, b) => b[0].length - a[0].length);

const translations = new Map(phrases);
const pattern = new RegExp(phrases.map(([key]) => key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');

export function t(text: string): string {
  if (language === 'ru') return text;
  return text.replace(pattern, match => translations.get(match)!);
}

export function localizeDocument() {
  document.documentElement.lang = language;
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement?.closest('script, style')) continue;
    if (node.nodeValue) node.nodeValue = t(node.nodeValue);
  }
  for (const element of document.querySelectorAll('*')) {
    for (const name of ['aria-label', 'title', 'placeholder', 'data-message', 'content']) {
      const value = element.getAttribute(name);
      if (value) element.setAttribute(name, t(value));
    }
  }
}
