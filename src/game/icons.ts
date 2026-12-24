const O = (c: string, s: string) =>
  `<polygon points="30,4 70,4 96,30 96,70 70,96 30,96 4,70 4,30" fill="${c}" stroke="#000" stroke-width="7"/>${s}`;
const K = (c: string, t: string) =>
  O(
    c,
    `<text x="50" y="69" text-anchor="middle" fill="#000" font-family="'Yu Mincho',serif" font-weight="900" font-size="54">${t}</text>`
  );

export const GAME_ICONS: Record<string, string> = {
  konoha: O(
    '#38b000',
    `<path d="M56,48 C59,53 54,59 48,57 C41,54 41,42 50,39 C61,36 69,46 66,57 C63,67 51,71 39,69 H21 L34,42 C41,28 57,28 69,36 L79,28" fill="none" stroke="#000" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M33,44 C32,54 36,63 44,69" fill="none" stroke="#000" stroke-width="5.2" stroke-linecap="round"/>`
  ),
  suna: O(
    '#e9c46a',
    `<rect x="28" y="21" width="44" height="10" rx="2" fill="none" stroke="#000" stroke-width="5"/><path d="M28,36 H72 V40 C72,49 60,52 60,58 C60,64 72,67 72,76 V80 H28 V76 C28,67 40,64 40,58 C40,52 28,49 28,40 Z" fill="none" stroke="#000" stroke-width="5" stroke-linejoin="round"/>`
  ),
  kiri: O(
    '#3a86ff',
    `<path d="M26,46 Q33,46 37,38 T48,30 M52,46 Q59,46 63,38 T74,30 M24,68 Q31,68 35,60 T46,52 M50,68 Q57,68 61,60 T72,52" fill="none" stroke="#000" stroke-width="5.2" stroke-linecap="round"/>`
  ),
  kumo: O(
    '#ced4da',
    `<ellipse cx="26" cy="39" rx="10" ry="5.5" fill="none" stroke="#000" stroke-width="5"/><path d="M51,33 H74 A7.5,7.5 0 0,1 74,48 H64 A4,4 0 0,0 64,55 A7.5,7.5 0 0,1 64,70 H35 A7.5,7.5 0 0,1 35,55 H48 A4,4 0 0,0 48,48 A7.5,7.5 0 0,1 51,33 Z" fill="none" stroke="#000" stroke-width="5" stroke-linejoin="round"/>`
  ),
  iwa: O(
    '#a86c36',
    `<path d="M51,69 H22 L19,53 Q27,43 31,26 H59 L64,46" fill="none" stroke="#000" stroke-width="5" stroke-linejoin="round"/><path d="M51,73 L49,60 Q56,54 59,46 H74 Q77,54 83,60 L81,73 Z" fill="#a86c36" stroke="#000" stroke-width="5" stroke-linejoin="round"/>`
  ),
  ame: O(
    '#5c6b73',
    `<path d="M29,30 V70 M43,30 V70 M57,30 V70 M71,30 V70" stroke="#000" stroke-width="6" stroke-linecap="round"/>`
  ),
  oto: O(
    '#7209b7',
    `<circle cx="40" cy="64" r="11" fill="#000"/><path d="M48,64 V24 C64,26 72,35 72,46" fill="none" stroke="#000" stroke-width="6.5" stroke-linecap="round"/>`
  ),
  taki: O(
    '#00b4d8',
    `<path d="M39,24 V54 L22,49 L34,76 M61,24 V54 L78,49 L66,76" fill="none" stroke="#000" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`
  ),
  kusa: O(
    '#52b788',
    `<path d="M19,67 Q25,47 41,31 L36,62 Q45,45 60,31 L56,57 Q66,43 81,31 Q76,51 75,69" fill="none" stroke="#000" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>`
  ),
  katon: K('#e62e2d', '火'),
  futon: K('#1cb88e', '風'),
  raiton: K('#f7e61c', '雷'),
  doton: K('#a86c36', '土'),
  suiton: K('#2693e6', '水'),
  mokuton: K('#5a8f29', '木'),
  hyoton: K('#8ce0ff', '氷'),
  yoton: K('#d94e1f', '熔'),
  futton: K('#f29ca3', '沸'),
  ranton: K('#6b7fd7', '嵐'),
  jiton: K('#b5838d', '磁'),
  bakuton: K('#e87a24', '爆'),
  shakuton: K('#ff595e', '灼'),
  jinton: K('#e5e5e5', '塵'),
  none: O(
    '#6c757d',
    `<polygon points="50,18 60,40 82,50 60,60 50,82 40,60 18,50 40,40" fill="#fff" stroke="#000" stroke-width="4.5"/><circle cx="50" cy="50" r="6" fill="#6c757d" stroke="#000" stroke-width="3.5"/>`
  ),
  uchiha: O(
    '#2b2d42',
    `<circle cx="50" cy="44" r="24" fill="#fff" stroke="#000" stroke-width="4.5"/><path d="M26,44 A24,24 0 0,1 74,44 Z" fill="#e63946" stroke="#000" stroke-width="4.5"/><rect x="44" y="66" width="12" height="18" rx="2" fill="#fff" stroke="#000" stroke-width="4.5"/>`
  ),
  uzumaki: O(
    '#ff7b00',
    `<circle cx="50" cy="50" r="30" fill="#d62828" stroke="#000" stroke-width="4.5"/><path d="M50,50 C50,48 53,48 53,50 C53,54 47,55 46,50 C45,44 52,41 57,45 C63,49 62,58 55,62 C47,67 37,61 36,51 C35,39 45,30 57,31 C69,32 77,43 75,56" fill="none" stroke="#000" stroke-width="4.5" stroke-linecap="round"/>`
  ),
  hyuga: O(
    '#c8b6ff',
    `<circle cx="50" cy="50" r="26" fill="#fff" stroke="#000" stroke-width="4.5"/><path d="M50,24 A26,26 0 0,1 50,76 A13,13 0 0,1 50,50 A13,13 0 0,0 50,24 Z" fill="#000"/><circle cx="50" cy="37" r="4" fill="#000"/><circle cx="50" cy="63" r="4" fill="#fff"/>`
  ),
  senju: O(
    '#2d6a4f',
    `<path d="M24,34 C38,34 38,66 24,66 M76,34 C62,34 62,66 76,66 M26,50 H74 M50,34 V66" fill="none" stroke="#000" stroke-width="11" stroke-linecap="round"/><path d="M24,34 C38,34 38,66 24,66 M76,34 C62,34 62,66 76,66 M26,50 H74 M50,34 V66" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>`
  ),
  nara: O(
    '#606c38',
    `<circle cx="50" cy="50" r="27" fill="#fff" stroke="#000" stroke-width="5"/><path d="M25,42 Q39,40 48,34 T68,28 M24,56 Q40,54 50,48 T75,40 M32,70 Q46,66 56,62 T76,54 M52,23 V32 M41,38 V52 M48,65 V76" fill="none" stroke="#000" stroke-width="4.5" stroke-linecap="round"/>`
  ),
  akimichi: O(
    '#e76f51',
    `<path d="M50,46 C38,24 18,22 22,42 C24,50 34,52 44,52 C32,54 24,64 30,74 C36,80 46,68 50,56 C54,68 64,80 70,74 C76,64 68,54 56,52 C66,52 76,50 78,42 C82,22 62,24 50,46 Z" fill="#90e0ef" stroke="#000" stroke-width="4" stroke-linejoin="round"/><path d="M46,32 L42,24 M54,32 L58,24" stroke="#000" stroke-width="3.5" stroke-linecap="round"/><rect x="46.5" y="32" width="7" height="38" rx="3.5" fill="#000"/>`
  ),
  yamanaka: O(
    '#9d4edd',
    `<path d="M50,66 C41,50 41,32 50,20 C59,32 59,50 50,66 Z" fill="#fff" stroke="#000" stroke-width="4" stroke-linejoin="round"/><path d="M47,68 C31,62 20,48 22,34 C35,38 45,50 47,68 Z" fill="#fff" stroke="#000" stroke-width="4" stroke-linejoin="round"/><path d="M53,68 C69,62 80,48 78,34 C65,38 55,50 53,68 Z" fill="#fff" stroke="#000" stroke-width="4" stroke-linejoin="round"/><path d="M50,67 V78" stroke="#000" stroke-width="4.5" stroke-linecap="round"/>`
  ),
  inuzuka: O(
    '#bc6c25',
    `<path d="M26,26 Q42,26 42,26 Q40,54 31,74 Q26,50 26,26 Z" fill="#d62828" stroke="#000" stroke-width="4.5" stroke-linejoin="round"/><path d="M74,26 Q58,26 58,26 Q60,54 69,74 Q74,50 74,26 Z" fill="#d62828" stroke="#000" stroke-width="4.5" stroke-linejoin="round"/>`
  ),
  aburame: O(
    '#4a5759',
    `<circle cx="50" cy="52" r="15" fill="#000"/><path d="M44,38 L40,30 M56,38 L60,30 M36,44 L24,38 M64,44 L76,38 M35,52 L22,52 M65,52 L78,52 M37,60 L25,68 M63,60 L75,68" stroke="#000" stroke-width="5" stroke-linecap="round"/><line x1="36" y1="48" x2="64" y2="48" stroke="#90e0ef" stroke-width="3"/>`
  ),
  sabaku: O(
    '#e9c46a',
    `<rect x="43" y="18" width="14" height="7" rx="2" fill="#8d5524" stroke="#000" stroke-width="3.5"/><path d="M40,25 H60 C65,33 63,41 56,45 C68,50 71,68 58,78 H42 C29,68 32,50 44,45 C37,41 35,33 40,25 Z" fill="#c68b59" stroke="#000" stroke-width="4.5" stroke-linejoin="round"/><path d="M35,62 Q50,56 65,62" fill="none" stroke="#000" stroke-width="4" stroke-linecap="round"/>`
  ),
  marionettista: O(
    '#5e548e',
    `<path d="M26,24 H74 M50,18 V42" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M32,24 L42,50 M68,24 L58,50" stroke="#90e0ef" stroke-width="3"/><circle cx="50" cy="62" r="15" fill="#f4e8d1" stroke="#000" stroke-width="4"/><circle cx="44" cy="60" r="2.5" fill="#000"/><circle cx="56" cy="60" r="2.5" fill="#000"/><path d="M44,68 H56" stroke="#000" stroke-width="3" stroke-linecap="round"/>`
  ),
  yuki: O(
    '#90e0ef',
    `<polygon points="50,18 58,31 50,44 42,31" fill="#fff" stroke="#000" stroke-width="3.5"/><polygon points="50,56 58,69 50,82 42,69" fill="#fff" stroke="#000" stroke-width="3.5"/><polygon points="18,50 31,42 44,50 31,58" fill="#fff" stroke="#000" stroke-width="3.5"/><polygon points="56,50 69,42 82,50 69,58" fill="#fff" stroke="#000" stroke-width="3.5"/>`
  ),
  terumi: O(
    '#d94e1f',
    `<path d="M50,20 C65,36 76,50 72,67 C69,77 59,81 50,81 C41,81 31,77 28,67 C24,50 35,36 50,20 Z" fill="#ffbe0b" stroke="#000" stroke-width="4.5" stroke-linejoin="round"/><path d="M50,42 C58,52 64,60 61,70 C59,77 54,80 50,80 C46,80 41,77 39,70 C36,60 42,52 50,42 Z" fill="#e63946"/>`
  ),
  hozuki: O(
    '#0077b6',
    `<path d="M50,20 C50,20 26,48 26,62 A24,24 0 0,0 74,62 C74,48 50,20 50,20 Z" fill="#fff" stroke="#000" stroke-width="4.5"/><path d="M30,62 Q40,54 50,62 T70,62" fill="none" stroke="#0077b6" stroke-width="5"/>`
  ),
  kaguya: O(
    '#f8f9fa',
    `<circle cx="34" cy="50" r="11" fill="#d62828" stroke="#000" stroke-width="4.5"/><circle cx="66" cy="50" r="11" fill="#d62828" stroke="#000" stroke-width="4.5"/>`
  ),
  yotsuki: O(
    '#f4a261',
    `<polygon points="56,18 28,54 48,54 42,82 72,46 52,46" fill="#ffbe0b" stroke="#000" stroke-width="4.5" stroke-linejoin="round"/>`
  ),
  chinoike: O(
    '#6a040f',
    `<circle cx="50" cy="50" r="28" fill="#d96b70" stroke="#000" stroke-width="5"/><circle cx="50" cy="50" r="15" fill="#1a090d"/><rect x="39" y="46.5" width="22" height="7" rx="3.5" fill="#b565ff"/>`
  ),
  kamizuru: O(
    '#ffb703',
    `<ellipse cx="32" cy="48" rx="13" ry="8" transform="rotate(-25 32 48)" fill="#fff" stroke="#000" stroke-width="4"/><ellipse cx="68" cy="48" rx="13" ry="8" transform="rotate(25 68 48)" fill="#fff" stroke="#000" stroke-width="4"/><ellipse cx="50" cy="54" rx="12" ry="18" fill="#fb8500" stroke="#000" stroke-width="4.5"/><circle cx="50" cy="31" r="7" fill="#000"/><path d="M44,25 L39,18 M56,25 L61,18 M39,50 H61 M39,60 H61 M50,72 V79" stroke="#000" stroke-width="4" stroke-linecap="round"/>`
  ),
  salamandra: O(
    '#7209b7',
    `<g transform="translate(50 50) scale(1.18) translate(-50 -50)"><path d="M28,44 C28,26 72,26 72,44 L68,68 C60,76 40,76 32,68 Z" fill="#ced4da" stroke="#000" stroke-width="4.5" stroke-linejoin="round"/><rect x="31" y="38" width="38" height="11" rx="4" fill="#1a1a1a" stroke="#000" stroke-width="3"/><circle cx="50" cy="61" r="8" fill="#495057" stroke="#000" stroke-width="3.5"/><path d="M22,56 L35,61 M78,56 L65,61" stroke="#000" stroke-width="5" stroke-linecap="round"/></g>`
  ),
  jugo: O(
    '#d97706',
    `<g transform="translate(50 50) scale(1.25) translate(-50 -50)"><circle cx="50" cy="50" r="5" fill="#000"/><path d="M50,21 C57,21 60,29 55,35 C52,38 47,38 45,35 C48,35 50,32 49,29 C45,29 44,21 50,21 Z" fill="#000"/><path d="M75,65 C71,71 63,70 60,63 C59,59 61,55 65,54 C63,57 65,60 68,61 C70,57 78,59 75,65 Z" fill="#000"/><path d="M25,65 C22,59 29,53 36,54 C40,55 42,59 41,63 C39,60 35,60 33,62 C36,66 29,71 25,65 Z" fill="#000"/></g>`
  ),
  fuma_oto: O(
    '#2a9d8f',
    `<polygon points="50,18 60,40 82,50 60,60 50,82 40,60 18,50 40,40" fill="#000"/><circle cx="50" cy="50" r="7" fill="#2a9d8f"/>`
  ),
  taki_hero: O(
    '#0096c7',
    `<path d="M50,20 C50,20 28,46 28,62 A22,22 0 0,0 72,62 C72,46 50,20 50,20 Z" fill="#ffbe0b" stroke="#000" stroke-width="4.5"/><polygon points="50,42 58,60 42,60" fill="#fff"/>`
  ),
  kusa_heal: O(
    '#52b788',
    `<path d="M44,24 H56 V44 H76 V56 H56 V76 H44 V56 H24 V44 H44 Z" fill="#fff" stroke="#000" stroke-width="4" stroke-linejoin="round"/>`
  ),
};

const ALIASES: Record<string, string> = {
  Konoha: 'konoha',
  Suna: 'suna',
  Kiri: 'kiri',
  Kumo: 'kumo',
  Iwa: 'iwa',
  Ame: 'ame',
  Oto: 'oto',
  Taki: 'taki',
  Kusa: 'kusa',
  Katon: 'katon',
  Fuoco: 'katon',
  Futon: 'futon',
  Vento: 'futon',
  Raiton: 'raiton',
  Fulmine: 'raiton',
  Doton: 'doton',
  Terra: 'doton',
  Suiton: 'suiton',
  Acqua: 'suiton',
  Mokuton: 'mokuton',
  Legno: 'mokuton',
  Hyoton: 'hyoton',
  Ghiaccio: 'hyoton',
  Yoton: 'yoton',
  Lava: 'yoton',
  Futton: 'futton',
  Vapore: 'futton',
  Ranton: 'ranton',
  Tempesta: 'ranton',
  Jiton: 'jiton',
  Magnetismo: 'jiton',
  Bakuton: 'bakuton',
  Esplosione: 'bakuton',
  Shakuton: 'shakuton',
  Ustione: 'shakuton',
  Jinton: 'jinton',
  Polvere: 'jinton',
};

export function resolveIconKey(raw?: string | null): string {
  if (!raw) return 'none';
  if (GAME_ICONS[raw]) return raw;
  const match = Object.keys(ALIASES).reverse().find((w) => raw.includes(w));
  if (match && GAME_ICONS[ALIASES[match]]) return ALIASES[match];
  return 'none';
}

export function getIconInnerSvg(raw?: string | null): string {
  const key = resolveIconKey(raw);
  return GAME_ICONS[key] || GAME_ICONS.none;
}
