export type SkinTheme = 'mandarin' | 'ice' | 'blueberry' | 'watermelon' | 'captain' | 'volcano' | 'king';
export type SkinDefinition = Readonly<{
  id: SkinTheme;
  name: string;
  description: string;
  features: readonly string[];
  theme: SkinTheme;
  body: string;
  belly: string;
}>;

export const SKINS: readonly SkinDefinition[] = [
  { id: 'blueberry', name: 'Черничный', theme: 'blueberry', description: 'Черничный венец с листочками, гроздь на хвосте и лавандовый нагрудник.', features: ['венец из ягод', 'гроздь на хвосте', 'листовой воротник и нагрудник'], body: '#6866BD', belly: '#D8D0F2' },
  { id: 'watermelon', name: 'Арбузик', theme: 'watermelon', description: 'Полосатая арбузная кожура, красные дольки и заметные семечки.', features: ['полосатая кожура', 'гребень из долек', 'красный арбузный срез'], body: '#42964F', belly: '#F7A0A4' },
  { id: 'captain', name: 'Капитан', theme: 'captain', description: 'Фуражка, матросский воротник, спасательный круг и золотой якорь.', features: ['морская форма', 'спасательный круг', 'якорь на груди'], body: '#60B5B3', belly: '#FFF0CD' },
  { id: 'volcano', name: 'Вулкан', theme: 'volcano', description: 'Обсидиановый панцирь, раскалённые трещины и огненный гребень.', features: ['базальтовые пластины', 'светящиеся трещины', 'лава в гребне'], body: '#35363F', belly: '#703D35' },
  { id: 'king', name: 'Король сплава', theme: 'king', description: 'Золотая корона, бархатная мантия, меховой воротник и медальон.', features: ['корона с камнями', 'мантия с мехом', 'золотой наплечник'], body: '#DDB952', belly: '#FFF0C9' },
  { id: 'mandarin', name: 'Мандарин', theme: 'mandarin', description: 'Листовой венец, крупные дольки вдоль спины и хвоста, цитрусовый срез на боку.', features: ['двойной листовой венец', 'дольки от спины до хвоста', 'срез на боку и текстура кожуры'], body: '#F28C28', belly: '#FFF0C2' },
  { id: 'ice', name: 'Ледышка', theme: 'ice', description: 'Кристаллическая корона, гребень до хвоста и снежный знак на животе.', features: ['трёхкристальная корона', 'гранёный гребень до хвоста', 'наплечники и контрастная снежинка'], body: '#8DD8F2', belly: '#F4FCFF' },
];


// Keep saved skin-1…skin-7 purchases compatible with the original shop.
export const skinDefinition = (id: string) => SKINS[Number(id.replace("skin-", "")) - 1];
