// The same month looks different across the world: snow in Berlin, sunflowers in
// Hyderabad, high summer in Sydney. The visitor's time zone says which year to
// show, so there is nothing to ask and nothing to look up online.
// The months are kept plain: hearts, colours, pumpkins and lamps come out only on
// their own days (festivals.ts). Only Christmas has its whole month.
// Preview with ?climate=india (any name in YEARS) or ?place=Asia/Kolkata.

import { THEMES, type Theme } from './months'

/** One month somewhere. `decor` is the decoration (its place in `DECOR` in festive.tsx, from 1). */
export type Season = { theme: Theme; decor: number; wish: string; butterflies?: boolean }

const [JAN, , MAR, APR, MAY, JUN, JUL, AUG, SEP, OCT, NOV, DEC] = THEMES
const SNOWMAN = 1, PICNIC = 5, SUNFLOWERS = 6, PUDDLE = 7, BEACH = 8, HARVEST = 9, TREE = 12, FLOWERS = 13

const season = (theme: Theme, change: Partial<Theme>, decor: number, wish: string, butterflies = false): Season => ({ theme: { ...theme, ...change }, decor, wish, butterflies })

const CHRISTMAS = 'Merry Christmas!'

/** Snow in winter, a real summer: central and northern Europe, most of North America, northern Asia. */
const cold: Season[] = [
  season(JAN, {}, SNOWMAN, 'Happy Winter!'),
  season(JAN, { grass: ['#9cc48b', '#b3d1a0'], lateGrass: ['#c9c795'], grassAmount: 0.5, flowers: ['#ffffff', '#c9b8f5'], flowerAmount: 0.6 }, SNOWMAN, 'Happy Winter!'),
  season(MAR, {}, FLOWERS, 'Happy Spring!'),
  season(APR, {}, FLOWERS, 'Happy Spring!', true),
  season(MAY, {}, PICNIC, 'Happy Spring!', true),
  season(JUN, {}, SUNFLOWERS, 'Happy Summer!', true),
  season(AUG, { ground: JUN.ground, grass: JUN.grass }, BEACH, 'Happy Summer!', true),
  season(AUG, {}, PICNIC, 'Happy Summer!'),
  season(SEP, {}, HARVEST, 'Happy Harvest!'),
  season(OCT, {}, HARVEST, 'Happy Autumn!'),
  season(NOV, {}, HARVEST, 'Happy Autumn!'),
  season(DEC, {}, TREE, CHRISTMAS),
]

const damp: Partial<Theme> = { // a winter without snow: grey sky, wet grass, the last leaves
  ground: ['#a3b56a', '#7a9a58', '#98ab60', '#a99f5c', '#a88d58', '#66805f'], trees: ['#a08a52', '#8f9a58', '#7d9a55'], lateTrees: ['#a08a52', '#8b7a4c'],
  grass: ['#86a653', '#9aae5c'], lateGrass: ['#a59a58'], flowers: ['#ffffff', '#c9b8f5'], flowerAmount: 0.4, sky: ['#a9b9c6', 0.45],
}
/** Winters of rain rather than snow: western and southern Europe, the American west coast, Japan, eastern China. */
const mild: Season[] = cold.map((s, i) =>
  i === 0 ? season(DEC, { ...damp, weather: 'rain' }, PUDDLE, 'Happy Winter!')
  : i === 1 ? season(DEC, { ...damp, flowers: ['#ffd23f', '#ffffff', '#c9b8f5'], flowerAmount: 0.8, sky: ['#c3ccd6', 0.25], weather: null }, FLOWERS, 'Happy Winter!')
  : i === 11 ? season(DEC, { ...damp, sky: ['#c3ccd6', 0.25], weather: null }, TREE, CHRISTMAS) : s)

const CLEAR: Partial<Theme> = { weather: null, drift: undefined }
const GULMOHAR = ['#e2432b', '#f2612f', '#ff8a3d'] // flame trees, scarlet in the heat
const PALASH = ['#ff7a2b', '#f2542d', '#ffa23f']
const LUSH = ['#4aa84f', '#3b9650', '#66ba55']
const DRY: Partial<Theme> = { ground: ['#d8cb72', '#a8b25c', '#d0bf66', '#dfc062', '#e6b558', '#8f9a5e'], grass: ['#c8bf62', '#d9c869', '#a9b557'], lateGrass: ['#d9bb5c', '#cba94f'], path: '#e6c08c', grassAmount: 0.75 }
/** Cool dry winter, fierce summer, monsoon from June: India and its neighbours. */
const india: Season[] = [
  season(DEC, { ...CLEAR, ground: ['#b4d46a', '#74b25a', '#a0c85c', '#cfcb5c', '#dcb655', '#6a9a60'], lateTrees: LUSH, flowers: ['#ff9a1f', '#ffc21a', '#ffffff', '#ff5d8f'], flowerAmount: 1.2, sky: ['#ffe3bd', 0.22] }, SUNFLOWERS, 'Happy Winter!'),
  season(DEC, { ...CLEAR, ground: ['#bcd46a', '#80b25a', '#aac85c', '#d3c85c', '#dfb455', '#72985f'], trees: ['#79bb4d', ...PALASH], lateTrees: [...PALASH, '#79bb4d'], lateGrass: ['#c9c05a'] }, FLOWERS, 'Happy Spring!', true),
  season(MAR, { trees: ['#8fc44e', ...PALASH, '#ffb3cd'], lateTrees: [...PALASH, '#a2c94e'], drift: [...PALASH, '#ffb3cd'] }, PICNIC, 'Happy Spring!', true),
  season(AUG, { ...DRY, trees: ['#79bb4d', '#5fab55', ...GULMOHAR], lateTrees: [...GULMOHAR, '#86b84e'], flowers: ['#ffd23f', '#ffffff', '#ff5d8f'], flowerAmount: 0.6 }, BEACH, 'Happy Summer!'),
  season(AUG, { ...DRY, trees: [...GULMOHAR, '#79bb4d'], lateTrees: [...GULMOHAR, '#a2c94e'], flowers: ['#ffd23f', '#ff5d5d', '#ffffff'], flowerAmount: 0.45, sky: ['#ffd79a', 0.25] }, BEACH, 'Happy Summer!'),
  season(JUL, { ground: AUG.ground, sky: ['#9fb2bd', 0.5] }, PUDDLE, 'Happy Monsoon!'),
  season(JUL, {}, PUDDLE, 'Happy Monsoon!'),
  season(JUL, { sky: ['#a9c3d2', 0.4] }, PUDDLE, 'Happy Monsoon!'),
  season(JUL, { ...CLEAR, path: DEC.path, flowers: ['#ff9a1f', '#c084fc', '#ffffff', '#ff7fb0'], flowerAmount: 1.3, sky: undefined }, PICNIC, 'Happy Harvest!', true),
  season(JUL, { ...CLEAR, path: DEC.path, ground: ['#a9d065', '#66ae58', '#94c45a', '#c8c658', '#dcb552', '#5f9660'], lateGrass: ['#d0b954', '#b9b454'], flowers: ['#ff9a1f', '#ffc21a', '#ff2f87', '#ffffff'], flowerAmount: 1.4, sky: undefined }, HARVEST, 'Happy Harvest!', true),
  season(DEC, { ...CLEAR, ground: ['#a9cc64', '#6cac58', '#98c05a', '#c8c258', '#d9b252', '#64965f'], trees: LUSH, lateTrees: [...LUSH, '#a2c94e'], flowers: ['#ff9a1f', '#ffb52e', '#e8432e'], flowerAmount: 1.2, sky: ['#ffd9b0', 0.2] }, FLOWERS, 'Happy Autumn!'),
  season(DEC, { ...CLEAR, lateTrees: [...LUSH, '#a2c94e'], sky: ['#ffe3bd', 0.18] }, TREE, CHRISTMAS),
]

const green = (rain: boolean, decor: number, wish: string) => season(JUL, rain ? {} : { ...CLEAR, sky: undefined, path: DEC.path, flowers: ['#ff5d8f', '#ffd23f', '#ffffff', '#ff8a3d'], flowerAmount: 1.5 }, decor, wish, !rain)
/** Green all year, with a rainy half: south-east Asia, the Caribbean, central Africa. */
const tropical: Season[] = [
  green(false, BEACH, 'Happy Sunshine!'), green(false, FLOWERS, 'Happy Sunshine!'), green(false, PICNIC, 'Happy Sunshine!'), green(false, SUNFLOWERS, 'Happy Summer!'), green(false, PICNIC, 'Happy Summer!'), green(true, PUDDLE, 'Happy Rainy Season!'),
  green(true, PUDDLE, 'Happy Rainy Season!'), green(true, PUDDLE, 'Happy Rainy Season!'), green(true, PUDDLE, 'Happy Rainy Season!'), green(false, HARVEST, 'Happy Harvest!'), green(false, FLOWERS, 'Happy Sunshine!'), green(false, TREE, CHRISTMAS),
]

/** The same south of the equator, where the rains come at the turn of the year: Indonesia, Peru, Zambia, Fiji. */
const monsoon: Season[] = [
  green(true, PUDDLE, 'Happy Rainy Season!'), green(true, PUDDLE, 'Happy Rainy Season!'), green(true, PUDDLE, 'Happy Rainy Season!'), green(false, FLOWERS, 'Happy Sunshine!'), green(false, PICNIC, 'Happy Sunshine!'), green(false, SUNFLOWERS, 'Happy Sunshine!'),
  green(false, BEACH, 'Happy Holidays!'), green(false, PICNIC, 'Happy Sunshine!'), green(false, HARVEST, 'Happy Harvest!'), green(false, FLOWERS, 'Happy Sunshine!'), green(false, PICNIC, 'Happy Sunshine!'), green(true, TREE, CHRISTMAS),
]

const SAND: Partial<Theme> = {
  ...CLEAR, ground: ['#e6cf98', '#d6bf86', '#e2c88e', '#e8c480', '#e6b46e', '#a8966e'], path: '#f0dcb4', trees: ['#8fa65a', '#a3b065', '#7d9a55'], lateTrees: ['#8fa65a', '#b0ae62'],
  grass: ['#b9b469', '#cfc078'], lateGrass: ['#d0b76a'], grassAmount: 0.3, flowers: ['#ff8a3d', '#ffffff', '#ff5d8f'], flowerAmount: 0.35, sky: ['#ffdf9f', 0.2],
}
const sand = (decor: number, wish: string) => season(DEC, SAND, decor, wish)
/** Sand and sun: the Gulf, Egypt, Arizona. */
const desert: Season[] = [
  sand(SUNFLOWERS, 'Happy Winter!'), sand(FLOWERS, 'Happy Spring!'), sand(FLOWERS, 'Happy Spring!'), sand(PICNIC, 'Happy Spring!'), sand(PICNIC, 'Happy Summer!'), sand(BEACH, 'Happy Summer!'),
  sand(BEACH, 'Happy Summer!'), sand(BEACH, 'Happy Summer!'), sand(HARVEST, 'Happy Harvest!'), sand(PICNIC, 'Happy Autumn!'), sand(FLOWERS, 'Happy Autumn!'), sand(TREE, CHRISTMAS),
]

const turned = (m: number, decor: number, wish: string): Season => ({ ...mild[(m + 5) % 12], decor, wish }) // the opposite month's weather
/** Summer at Christmas: Australia, New Zealand, South Africa, Argentina, Chile. */
const south: Season[] = [
  turned(1, BEACH, 'Happy Summer!'), turned(2, BEACH, 'Happy Summer!'), turned(3, HARVEST, 'Happy Harvest!'), turned(4, HARVEST, 'Happy Autumn!'), turned(5, HARVEST, 'Happy Autumn!'), turned(6, PUDDLE, 'Happy Winter!'),
  turned(7, PUDDLE, 'Happy Winter!'), turned(8, PICNIC, 'Happy Winter!'), turned(9, FLOWERS, 'Happy Spring!'), turned(10, PICNIC, 'Happy Spring!'), turned(11, SUNFLOWERS, 'Happy Spring!'), turned(12, TREE, CHRISTMAS),
]

export const YEARS = { cold, mild, india, tropical, monsoon, desert, south }
export type Climate = keyof typeof YEARS

// Time zones by climate: the first pattern that matches wins.
const PLACES: [Climate, RegExp][] = [
  ['india', /^Asia\/(Kolkata|Calcutta|Kathmandu|Katmandu|Dhaka|Dacca|Thimphu|Thimbu|Karachi)$/],
  ['desert', /^(Asia\/(Riyadh|Dubai|Kuwait|Qatar|Bahrain|Muscat|Baghdad|Aden)|Africa\/(Cairo|Tripoli|Khartoum|Nouakchott)|America\/Phoenix|Egypt|Libya)$/],
  ['monsoon', /^(Australia\/(Darwin|Brisbane|Lindeman|North|Queensland)|Africa\/(Harare|Lusaka|Lubumbashi|Blantyre|Maputo|Luanda|Dar_es_Salaam)|Asia\/(Jakarta|Makassar|Ujung_Pandang|Dili|Jayapura)|America\/(Lima|La_Paz|Cuiaba|Campo_Grande|Porto_Velho|Rio_Branco|Araguaina|Bahia)|Indian\/(Antananarivo|Mauritius|Reunion|Mayotte|Comoro)|Pacific\/(Fiji|Noumea|Efate|Apia|Pago_Pago|Tongatapu|Rarotonga|Tahiti|Port_Moresby|Guadalcanal|Niue|Wallis))$/],
  ['south', /^(Australia\/|Pacific\/(Auckland|Chatham|Norfolk)|NZ|Africa\/(Johannesburg|Maseru|Mbabane|Windhoek|Gaborone)|America\/(Argentina\/|Buenos_Aires|Catamarca|Cordoba|Jujuy|Mendoza|Rosario|Santiago|Punta_Arenas|Coyhaique|Montevideo|Asuncion|Sao_Paulo)|Atlantic\/Stanley)/],
  ['mild', /^Europe\/(London|Dublin|Belfast|Jersey|Guernsey|Isle_of_Man|Lisbon|Madrid|Paris|Brussels|Amsterdam|Monaco|Gibraltar|Rome|Vatican|San_Marino|Malta|Athens|Istanbul|Podgorica|Tirane)$/],
  ['cold', /^(Europe|Arctic|Antarctica)\/|^Atlantic\/(Reykjavik|Faeroe|Faroe|South_Georgia)$|^Iceland$/],
  ['mild', /^(Atlantic\/(Madeira|Azores|Canary|Bermuda)|Africa\/(Algiers|Tunis|Casablanca|Ceuta|El_Aaiun)|Asia\/(Tokyo|Shanghai|Chongqing|Taipei|Jerusalem|Tel_Aviv|Gaza|Hebron|Beirut|Amman|Damascus|Nicosia|Famagusta|Tehran|Istanbul|Baku)|America\/(Los_Angeles|Vancouver|Tijuana)|Japan|PRC|Israel|US\/Pacific|Canada\/Pacific)$/],
  ['cold', /^(US|Canada)\/|^America\/(New_York|Detroit|Chicago|Denver|Boise|Toronto|Montreal|Halifax|Moncton|Glace_Bay|Goose_Bay|St_Johns|Winnipeg|Regina|Swift_Current|Edmonton|Calgary|Whitehorse|Yellowknife|Dawson|Dawson_Creek|Fort_Nelson|Creston|Inuvik|Iqaluit|Rankin_Inlet|Resolute|Cambridge_Bay|Thunder_Bay|Nipigon|Rainy_River|Atikokan|Blanc-Sablon|Menominee|Indianapolis|Louisville|Anchorage|Juneau|Sitka|Nome|Yakutat|Metlakatla|Adak|Nuuk|Godthab|Thule|Miquelon|Danmarkshavn|Scoresbysund|(Indiana|Kentucky|North_Dakota)\/.+)$/],
  ['cold', /^Asia\/(Seoul|Pyongyang|Harbin|Urumqi|Kashgar|Ulaanbaatar|Ulan_Bator|Hovd|Choibalsan|Almaty|Qyzylorda|Qostanay|Aqtau|Aqtobe|Atyrau|Oral|Tashkent|Samarkand|Bishkek|Dushanbe|Ashgabat|Kabul|Tbilisi|Yerevan|Yekaterinburg|Omsk|Novosibirsk|Novokuznetsk|Barnaul|Tomsk|Krasnoyarsk|Irkutsk|Chita|Yakutsk|Khandyga|Vladivostok|Ust-Nera|Sakhalin|Magadan|Srednekolymsk|Kamchatka|Anadyr)$/],
  ['tropical', /^(Asia|Africa|America|Pacific|Indian|Atlantic)\//],
]
/** Everywhere else, and browsers that hide their time zone, get the year without snow. */
export const climateOf = (zone: string): Climate => PLACES.find(([, where]) => where.test(zone))?.[0] ?? 'mild'

export function getClimate(): Climate {
  const q = new URLSearchParams(window.location.search)
  const asked = q.get('climate')?.toLowerCase()
  if (asked && Object.hasOwn(YEARS, asked)) return asked as Climate
  return climateOf(q.get('place') ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? '')
}
