// A number marks the safe lane through cross traffic, in metres from
// the centre line. Each run also has a ramp and a low trailer crossing.
type Crossing = number | 'ramp' | 'truck'
export interface Course {
  id: 'sf' | 'rio' | 'london' | 'sydney' | 'tokyo' | 'paris' | 'cape' | 'shanghai'
  city: string
  country: string
  landmark: string
  weather: string
  left: boolean
  seed: number
  finish: number
  junctions: number[]
  grades: number[]
  crossings: Crossing[]
  rampX: number
  streets: string[]
  shops: string[]
}

export const courses: Course[] = [
  {
    id: 'london', city: 'London', country: 'England', landmark: 'Tower Bridge', weather: 'River fog',
    seed: 263, left: true, finish: 705, junctions: [88, 205, 316, 436, 555],
    grades: [0.115, 0.096, 0.125, 0.083, 0.094, 0.07],
    crossings: [1.8, 'truck', -4.7, 'ramp', 1.8], rampX: 2.6,
    streets: ['Borough', 'Southwark', 'Bermondsey', 'Tooley St', 'Queen Elizabeth St'],
    shops: ['THE CROWN', 'BOOKS', 'TAILORS', 'CHEMIST', 'TEA ROOMS', 'THE FOX', 'BAKERS', 'FISH & CHIPS',
      'NEWSAGENT', 'REPAIRS', 'PIE & MASH', 'CAFE', 'RECORDS', 'THE STAG', 'FLORIST', 'GROCERS'],
  },
  {
    id: 'paris', city: 'Paris', country: 'France', landmark: 'Eiffel Tower', weather: 'Sunset',
    seed: 617, left: false, finish: 765, junctions: [91, 211, 327, 437, 554, 676],
    grades: [0.109, 0.134, 0.098, 0.149, 0.107, 0.142, 0.08],
    crossings: [-1.8, 4.85, 'ramp', -4.8, 1.8, 'truck'], rampX: 1.5,
    streets: ['Passy', 'Rue Mozart', 'La Muette', 'Kléber', 'Iéna', 'Trocadéro'],
    shops: ['CAFÉ BLEU', 'LIBRAIRIE', 'FLEURISTE', 'TABAC', 'BRASSERIE', 'BOULANGERIE', 'MARCHÉ', 'PÂTISSERIE',
      'FROMAGERIE', 'CAVISTE', 'CINÉMA', 'LE PETIT BAR', 'DISQUES', 'ÉPICERIE', 'SALON', 'MAISON'],
  },
  {
    id: 'sf', city: 'San Francisco', country: 'USA', landmark: 'Golden Gate Bridge', weather: 'Afternoon sun',
    seed: 89, left: false, finish: 780, junctions: [82, 196, 310, 424, 538, 652],
    grades: [0.19, 0.21, 0.175, 0.22, 0.185, 0.2, 0.14],
    crossings: [-1.72, 'ramp', 1.78, 'truck', 4.87, -4.94], rampX: 1.8,
    streets: ['Pacific', 'Broadway', 'Vallejo', 'Green', 'Union', 'Filbert'],
    shops: ['BIKES', 'PIZZA SOL', 'TATTOO', 'LIQUOR', 'CAFE BAYA', 'SURF', 'BAKERY', 'BAY COFFEE',
      'MARKET', 'SKATE SHOP', 'CINEMA', 'TACOS', 'RECORDS', 'GROCERY', 'BOOKS', 'DELI'],
  },
  {
    id: 'rio', city: 'Rio de Janeiro', country: 'Brazil', landmark: 'Christ the Redeemer', weather: 'Tropical sunrise',
    seed: 171, left: false, finish: 790, junctions: [105, 216, 345, 461, 590, 704],
    grades: [0.26, 0.225, 0.2, 0.23, 0.19, 0.165, 0.12],
    crossings: [1.7, -4.8, 'ramp', 4.7, 'truck', -1.8], rampX: -2.8,
    streets: ['Cosme Velho', 'Laranjeiras', 'Catete', 'Glória', 'Lapa', 'Flamengo'],
    shops: ['SUCOS', 'CARIOCA', 'AÇAÍ', 'PADARIA', 'CAFÉ RIO', 'PRAIA', 'LIVROS', 'LANCHES',
      'MERCADO', 'OFICINA', 'CINEMA', 'SORVETES', 'DISCOS', 'FARMÁCIA', 'FLORES', 'BAR DO SOL'],
  },
  {
    id: 'sydney', city: 'Sydney', country: 'Australia', landmark: 'Sydney Opera House', weather: 'Clear skies',
    seed: 391, left: true, finish: 810, junctions: [92, 214, 329, 455, 569, 692],
    grades: [0.145, 0.168, 0.135, 0.19, 0.158, 0.138, 0.11],
    crossings: [-1.8, 'ramp', 4.8, -1.8, 'truck', 4.8], rampX: -3.1,
    streets: ['Oxford St', 'Liverpool St', 'William St', 'Macquarie St', 'Bridge St', 'The Quay'],
    shops: ['BOARDROOM', 'BAKEHOUSE', 'COFFEE', 'SURF CO.', 'GELATO', 'THE ROCKS', 'SWIM', 'FISH MARKET',
      'KIOSK', 'THE QUAY', 'CYCLES', 'JUICE', 'FLORIST', 'RECORDS', 'BOOKS', 'PIES'],
  },
  {
    id: 'tokyo', city: 'Tokyo', country: 'Japan', landmark: 'Tokyo Tower', weather: 'Evening rain',
    seed: 538, left: true, finish: 875, junctions: [96, 212, 323, 443, 551, 668, 781],
    grades: [0.14, 0.184, 0.142, 0.16, 0.13, 0.175, 0.12, 0.09],
    crossings: [4.7, -1.8, 'truck', 1.8, 'ramp', -4.75, 1.8], rampX: 2.4,
    streets: ['渋谷', '青山通り', '六本木', '赤坂', '麻布台', '芝公園', '東京タワー'],
    shops: ['珈琲店', '東京食堂', 'レコード', 'カメラ', 'そば', 'ゲーム', '書店', '喫茶店',
      'ラーメン', '薬局', '寿司', '居酒屋', '電器', '花屋', '弁当', '焼肉'],
  },
  {
    id: 'cape', city: 'Cape Town', country: 'South Africa', landmark: 'Table Mountain', weather: 'Coastal wind',
    seed: 773, left: true, finish: 900, junctions: [109, 231, 343, 477, 591, 704, 799],
    grades: [0.225, 0.175, 0.21, 0.188, 0.154, 0.2, 0.138, 0.105],
    crossings: [-4.8, 'truck', 1.75, 4.75, 'ramp', -1.85, 4.8], rampX: -2.75,
    streets: ['Kloof St', 'Long St', 'Bree St', 'Wale St', 'Strand St', 'Buitengracht', 'Dock Rd'],
    shops: ['KOFFIE', 'CAPE SPICE', 'BAKERY', 'ARTS', 'ROASTERY', 'MARKET', 'SURF', 'FRESH FISH',
      'BILTONG', 'CYCLES', 'DELI', 'CAFÉ', 'BOOKS', 'BLOMME', 'KIOSK', 'BREAD'],
  },
  {
    id: 'shanghai', city: 'Shanghai', country: 'China', landmark: 'Oriental Pearl Tower', weather: 'Blue hour',
    seed: 881, left: false, finish: 930, junctions: [101, 218, 329, 456, 575, 692, 816],
    grades: [0.13, 0.15, 0.11, 0.14, 0.17, 0.12, 0.15, 0.08],
    crossings: [-1.8, 'ramp', 4.8, -4.7, 1.8, 'truck', -1.8], rampX: -2.2,
    streets: ['黄浦路', '南京路', '九江路', '福州路', '广东路', '延安路', '外滩'],
    shops: ['上海书店', '小笼包', '茶馆', '生煎馆', '照相馆', '鲜花店', '咖啡厅', '面馆',
      '百货商店', '点心店', '外滩饭店', '上海裁缝', '药房', '茶叶店', '钟表店', '唱片行'],
  },
]

export const courseById = (id: string | null) => courses.find(course => course.id === id) ?? courses[0]
export const bestKey = (c: Course) => 'kickflip-gridlock-best' + (c.id === 'sf' ? '' : '-' + c.id)
