export const tees = {
  white: ['White', '#fffaf2'],
  coal: ['Black', '#252934'],
  blue: ['Blue', '#2365d6'],
  mint: ['Mint', '#66c7ae'],
  gold: ['Gold', '#ffb334'],
  red: ['Red', '#e33d39'],
  lilac: ['Lilac', '#b6a3ec'],
  pink: ['Pink', '#ff88a9'],
} as const

export const bottoms = {
  jeans: ['Denim jeans', '#416b98'],
  chinos: ['Black trousers', '#2b2d37'],
  shorts: ['Khaki shorts', '#bf985f'],
  denim: ['Denim shorts', '#416b98'],
} as const

export const helmets = {
  blue: ['Cobalt', '#0c65ce'],
  green: ['Grand Prix', '#105854'],
  yellow: ['Taxi', '#ffad0b'],
  red: ['Superr', '#d63217'],
  silver: ['No. 73', '#adaeb4'],
  bolt: ['Lightning', '#e83516'],
  teal: ['Coast', '#319bab'],
  black: ['Midnight', '#16171b'],
  white: ['Jade', '#f7f7ee'],
} as const

export const decks = {
  hand: 'Santa Cruz · Screaming Hand',
  element: 'Element',
  enjoi: 'enjoi · Panda',
  birdhouse: 'Birdhouse',
  monster: 'Birdhouse · Monster',
  girl: 'Girl',
}

export type Gear = {
  tee: keyof typeof tees
  legs: keyof typeof bottoms
  helmet: keyof typeof helmets
  deck: keyof typeof decks
}

export const defaults: Gear = { tee: 'white', legs: 'jeans', helmet: 'blue', deck: 'hand' }
export const gearKey = 'kickflip-gridlock-gear'

export function readGear(json: string | null): Gear {
  const gear = { ...defaults }
  if (!json) return gear
  try {
    const data = JSON.parse(json)
    const options = { tee: tees, legs: bottoms, helmet: helmets, deck: decks }
    for (const key of Object.keys(options) as (keyof Gear)[]) {
      const value = data?.[key]
      if (typeof value === 'string' && Object.hasOwn(options[key], value)) Object.assign(gear, { [key]: value })
    }
  } catch {
    // Keep the defaults if a saved outfit is damaged.
  }
  return gear
}
