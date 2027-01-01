/* Butterfly World — Prompt-to-Wing engine (language side)
 * Turns free-form language into a butterfly blueprint: palette, silhouette,
 * pattern, name, Latin binomen and symbolic meaning. Deterministic per seed.
 */

export const COLORS = {
  blue:   { name: 'Sapphire',  adj: 'Sapphire',  hex: '#2188ff', deep: '#0a2c86', light: '#9bd4ff', title: 'Hope in Flight' },
  teal:   { name: 'Lagoon',    adj: 'Lagoon',    hex: '#15b8a6', deep: '#075853', light: '#96f4e3', title: 'Clear Waters' },
  green:  { name: 'Emerald',   adj: 'Emerald',   hex: '#1cb56d', deep: '#064a36', light: '#a6f2be', title: 'Renewal & Growth' },
  gold:   { name: 'Golden',    adj: 'Golden',    hex: '#f7b92f', deep: '#945508', light: '#ffedb0', title: 'A Golden Beginning' },
  orange: { name: 'Tangerine', adj: 'Tangerine', hex: '#ff7d1f', deep: '#923007', light: '#ffce99', title: 'The Creative Spark' },
  red:    { name: 'Crimson',   adj: 'Crimson',   hex: '#e3263f', deep: '#6e0b1c', light: '#ffa4b0', title: 'Courage Afire' },
  pink:   { name: 'Rose',      adj: 'Rose',      hex: '#f47fa9', deep: '#982b5a', light: '#ffd3e3', title: 'Tender Devotion' },
  purple: { name: 'Amethyst',  adj: 'Amethyst',  hex: '#8b5cf6', deep: '#391b80', light: '#dbc8ff', title: 'Wisdom of the Night' },
  white:  { name: 'Pearl',     adj: 'Pearl',     hex: '#f3f0e8', deep: '#a5a096', light: '#ffffff', title: 'A Pure Beginning' },
  black:  { name: 'Ink',       adj: 'Midnight',  hex: '#262432', deep: '#07070c', light: '#66637a', title: 'Strength in Shadow' },
  bronze: { name: 'Copper',    adj: 'Copper',    hex: '#c17a40', deep: '#5a2e15', light: '#f5c591', title: 'Grounded Grace' },
}

const COLOR_WORDS = [
  ['blue', ['blue', 'sapphire', 'cobalt', 'azure', 'cerulean', 'navy', 'indigo', 'ultramarine', 'morpho', 'sky', 'ocean', 'sea', 'sapphires', 'beryl']],
  ['teal', ['teal', 'turquoise', 'aqua', 'lagoon', 'cyan', 'seafoam', 'tide', 'glacier']],
  ['green', ['green', 'emerald', 'jade', 'forest', 'lime', 'olive', 'moss', 'verdant', 'jungle', 'leaf', 'meadow', 'fern', 'sage']],
  ['gold', ['gold', 'golden', 'amber', 'yellow', 'honey', 'sun', 'sunlight', 'solar', 'sunflower', 'champagne', 'brass', 'marigold', 'saffron']],
  ['orange', ['orange', 'tangerine', 'apricot', 'peach', 'coral', 'fire', 'flame', 'ember', 'sunset', 'autumn', 'monarch', 'marigold']],
  ['red', ['red', 'crimson', 'scarlet', 'ruby', 'cherry', 'vermilion', 'garnet', 'blood', 'poppy', 'rose-red']],
  ['pink', ['pink', 'rose', 'blush', 'magenta', 'fuchsia', 'flamingo', 'sakura', 'blossom', 'petal', 'cotton candy', 'peony']],
  ['purple', ['purple', 'violet', 'lavender', 'amethyst', 'plum', 'lilac', 'orchid', 'iris', 'cosmic', 'nebula', 'galaxy']],
  ['white', ['white', 'ivory', 'pearl', 'snow', 'frost', 'ice', 'silver', 'crystal', 'glass', 'diamond', 'lace', 'moon', 'moonlight', 'moonlit', 'opal', 'ghost', 'cloud']],
  ['black', ['black', 'ink', 'midnight', 'night', 'dark', 'obsidian', 'ebony', 'shadow', 'eclipse', 'charcoal', 'raven', 'onyx', 'dusk', 'twilight']],
  ['bronze', ['bronze', 'copper', 'rust', 'brown', 'chocolate', 'cinnamon', 'mahogany', 'earth', 'bronzed', 'burnt']],
]

const SCENES = [
  { re: /\b(ocean|sea|wave|tide|lagoon|reef|water|rain|stormy sea)\b/, colors: ['teal', 'blue', 'white'] },
  { re: /\b(sunset|sunrise|dawn|dusk|twilight|horizon)\b/, colors: ['orange', 'pink', 'purple'] },
  { re: /\b(night|midnight|moon|moonlit|moonlight|starlit|starry|cosmos|galaxy|nebula|constellation|eclipse)\b/, colors: ['blue', 'black', 'white'] },
  { re: /\b(galaxy|nebula|cosmos|aurora|nebular)\b/, colors: ['purple', 'blue', 'white'] },
  { re: /\b(fire|flame|ember|blaze|lava|volcano|inferno|solar|sun)\b/, colors: ['orange', 'red', 'gold'] },
  { re: /\b(forest|woodland|jungle|meadow|garden|moss|fern|botanical)\b/, colors: ['green', 'gold', 'bronze'] },
  { re: /\b(ice|frost|frozen|winter|snow|crystal|glacier)\b/, colors: ['white', 'teal', 'blue'] },
  { re: /\b(storm|thunder|lightning|tempest|cyclone)\b/, colors: ['black', 'blue', 'white'] },
  { re: /\b(spring|blossom|flower|floral|garden|peony|sakura)\b/, colors: ['pink', 'green', 'white'] },
  { re: /\b(royal|king|queen|crown|regal|empire|throne|majesty)\b/, colors: ['purple', 'gold', 'red'] },
  { re: /\b(love|heart|valentine|romance|beloved)\b/, colors: ['red', 'pink', 'white'] },
  { re: /\b(candy|sweet|sorbet|pastel|dream|dreamy|fairy|fae)\b/, colors: ['pink', 'teal', 'white'] },
]

const FALLBACK_PALETTES = [
  ['blue', 'gold', 'white'], ['pink', 'green', 'white'], ['purple', 'teal', 'gold'],
  ['orange', 'blue', 'black'], ['red', 'gold', 'black'], ['teal', 'pink', 'white'],
  ['green', 'bronze', 'gold'], ['blue', 'purple', 'white'],
]

const THEMES = [
  { key: 'moon', re: /\b(moon|moonlit|moonlight|lunar|silver light)\b/i, adj: 'Moonlit', latin: 'lunaris', tag: 'Intuition', meaning: 'Under the moon’s spell, it is a talisman of intuition, instinct and quiet dreaming.' },
  { key: 'stars', re: /\b(star|stars|starry|starlit|galaxy|cosmic|nebula|constellation|celestial|astral)\b/i, adj: 'Starborn', latin: 'stellaris', tag: 'Wonder', meaning: 'Scattered with starlight, it is a messenger of wonder, destiny and the courage to wish.' },
  { key: 'fire', re: /\b(fire|flame|ember|blaze|inferno|lava|solar|sun|sunburst|radiant)\b/i, adj: 'Ember', latin: 'solaris', tag: 'Courage', meaning: 'Its fiery radiance carries the courage to begin again and the warmth to light another’s path.' },
  { key: 'frost', re: /\b(ice|frost|frozen|winter|snow|crystal|glacier|diamond)\b/i, adj: 'Frosted', latin: 'glacialis', tag: 'Clarity', meaning: 'Cool and lucid as morning frost, it clears the mind and reveals truth in stillness.' },
  { key: 'royal', re: /\b(royal|king|queen|crown|regal|empire|throne|majesty|noble)\b/i, adj: 'Regal', latin: 'regalis', tag: 'Confidence', meaning: 'Wearing its colors like a crown, it reminds you that grace is a quiet kind of power.' },
  { key: 'ocean', re: /\b(ocean|sea|wave|tide|lagoon|reef|rain|river|water)\b/i, adj: 'Tidal', latin: 'marinus', tag: 'Flow', meaning: 'Born of moving water, it teaches us to feel deeply and still find our way back to shore.' },
  { key: 'dream', re: /\b(dream|dreamy|fairy|fae|enchanted|enchanted|magic|magical|mystic|mystical|ethereal)\b/i, adj: 'Dream', latin: 'oneiricus', tag: 'Magic', meaning: 'A creature of thresholds and half-sleep, it guards the visions we are not yet ready to speak aloud.' },
  { key: 'storm', re: /\b(storm|thunder|lightning|tempest|cyclone|electric)\b/i, adj: 'Storm', latin: 'tempestus', tag: 'Resilience', meaning: 'Forged in electric weather, it stands for resilience — the calm that follows the thunder.' },
  { key: 'aurora', re: /\b(aurora|auroral|prismatic|rainbow|iridescent)\b/i, adj: 'Aurora', latin: 'auroralis', tag: 'Renewal', meaning: 'Its shifting light is the promise of renewal, arriving exactly when the dark feels endless.' },
  { key: 'spring', re: /\b(spring|blossom|flower|floral|petal|meadow|garden)\b/i, adj: 'Blossom', latin: 'floralis', tag: 'Renewal', meaning: 'It arrives like a first blossom — a gentle sign that life is stirring and beginning again.' },
]

const PATTERNS = [
  { key: 'eyespot', re: /\b(eyespots?|eye[- ]spots?|owl|peacock|ocelli|staring)\b/i },
  { key: 'bands', re: /\b(bands?|banded|stripes?|striped|tiger|zebra|chevrons?|ringed|ribbons?)\b/i },
  { key: 'veins', re: /\b(veins?|veined|stained[- ]glass|glasswing|glass wing|lattice|network|filigree|mosaic)\b/i },
  { key: 'flame', re: /\b(flames?|flaming|sunburst|rays?|radiant|blaze|burning|tribal|feathers?)\b/i },
  { key: 'marble', re: /\b(marble|marbled|watercolou?r|clouds?|cloudy|smoke|smoky|swirls?|swirling|ink wash|tie[- ]dye|nebula)\b/i },
  { key: 'spots', re: /\b(spots?|spotted|dots?|dotted|polka|pearls?|pearl|circles?|moon spots?|dew)\b/i },
  { key: 'speckles', re: /\b(speckles?|speckled|freckles?|freckled|dusted|dust|stardust|starry|stars?|glitter|sequins?|sand|mist)\b/i },
]

const SHAPES = [
  { key: 'swallowtail', noun: 'Swallowtail', genus: 'Papilio', family: 'Papilionidae', re: /\b(swallowtails?|swallow[- ]tailed|tails?|streamers?|birdwing|festive|luna)\b/i },
  { key: 'owl', noun: 'Owl', genus: 'Caligo', family: 'Nymphalidae', re: /\b(owl|owlet|eyespots?|eye[- ]spots?|ocelli|caligo)\b/i },
  { key: 'glasswing', noun: 'Glasswing', genus: 'Greta', family: 'Nymphalidae', re: /\b(glasswings?|glass wing|glass|clear|transparent|crystal|lace|lacewing|gossamer|ethereal)\b/i },
  { key: 'silk', noun: 'Silkmoth', genus: 'Saturnia', family: 'Saturniidae', re: /\b(moth|silkmoth|silk moth|feathery|plume|plumed|saturn)\b/i },
  { key: 'monarch', noun: 'Monarch', genus: 'Danaus', family: 'Nymphalidae', re: /\b(monarch|milkweed|tiger|viceroy)\b/i },
  { key: 'morpho', noun: 'Morpho', genus: 'Morpho', family: 'Nymphalidae', re: /\b(morpho|blue morpho)\b/i },
]

const EDGE_WORDS = [
  ['black', /\b(ink[- ]black|black|ebony|midnight|obsidian|dark)\b/],
  ['gold', /\b(gold(?:en)?|amber|brass|gilded)\b/],
  ['white', /\b(white|silver|pearl|ivory|snow)\b/],
  ['bronze', /\b(bronze|copper|brown)\b/],
  ['blue', /\b(navy|deep blue|sapphire|cobalt|indigo|blue)\b/],
  ['purple', /\b(violet|purple|plum|amethyst)\b/],
  ['red', /\b(crimson|scarlet|red|ruby)\b/],
]

const LATIN = { blue: 'caeruleus', teal: 'lagunensis', green: 'viridis', gold: 'aureus', orange: 'igneus', red: 'rubinus', pink: 'roseus', purple: 'amethystinus', white: 'argenteus', black: 'noctis', bronze: 'cupreus' }

const MEANING_BODY = {
  blue: 'Blue wings have long been read as a sign of hope, serenity and the quiet dreams that travel further than words.',
  teal: 'The color of clear shallows, teal speaks of emotional truth, healing and the grace of going with the flow.',
  green: 'Green is the color of renewal, abundance and harmony — a living reminder that growth follows every season of rest.',
  gold: 'Gold carries the warmth of good fortune, vitality and illumination, celebrating the light we bring into ordinary days.',
  orange: 'Orange is the color of creative fire, enthusiasm and brave beginnings; it urges the heart to make something new.',
  red: 'Red is passion, courage and life-force — the color of the heart that chooses to feel fully and act anyway.',
  pink: 'Pink is the language of tenderness, friendship and self-compassion, a soft strength that opens doors without force.',
  purple: 'Purple belongs to intuition, imagination and wisdom; it is the color of those who see beyond the obvious.',
  white: 'White and pearl speak of clarity, fresh starts and quiet protection — a blank page carrying every possibility.',
  black: 'Black is not absence but depth: protection, mystery, introspection and the fertile dark before rebirth.',
  bronze: 'Bronze and copper are the colors of grounded grace, resilience and the beauty of things that endure.',
}

const PATTERN_MEANING = {
  eyespot: 'Its watchful eyespots turn fear into awareness and remind us to look twice before we judge.',
  bands: 'Its clear bands suggest rhythm and balance — light and shadow alternating in their own wise time.',
  veins: 'The tracery of its wings is a map of clear intention: truth, insight and seeing things as they are.',
  flame: 'Radiating like a small sun, its pattern kindles courage and the spark of new ideas.',
  marble: 'Its marbled currents speak of adaptability and the beauty found in letting life flow into new shapes.',
  spots: 'Its scattered spots are seeds of luck and small joys, placed exactly where the eye needs them.',
  speckles: 'Dusted with tiny lights, it carries wishes, wonder and the magic hidden in ordinary moments.',
}

const STOP = new Set(['a', 'an', 'the', 'with', 'and', 'of', 'in', 'on', 'that', 'this', 'butterfly', 'butterflies', 'wings', 'wing', 'very', 'like', 'has', 'have', 'its', 'is', 'to', 'for', 'by', 'from', 'over', 'into', 'around', 'whose', 'which', 'patterned', 'colored', 'coloured', 'made', 'looks', 'looking'])

function hashString(str) {
  let h = 2166136261 >>> 0
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function titleCase(s) { return s.replace(/\b\w/g, c => c.toUpperCase()) }

export function parsePrompt(prompt, seed = hashString(prompt), existingNames = []) {
  const text = (prompt || '').trim()
  const lower = text.toLowerCase()
  const rand = mulberry32(seed)

  // 1. Ordered palette from explicit color words, then scene cues, then fallback.
  let explicit = []
  for (let i = 0; i < COLOR_WORDS.length; i++) {
    const [family, words] = COLOR_WORDS[i]
    let best = Infinity
    for (const w of words) {
      const idx = lower.search(new RegExp('(^|[^a-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z])'))
      if (idx >= 0) best = Math.min(best, idx)
    }
    if (best < Infinity) explicit.push({ family, at: best })
  }
  explicit.sort((a, b) => a.at - b.at)
  // avoid double-mapping words like 'marigold' or scene terms dominating
  let palette = []
  for (const c of explicit) if (!palette.includes(c.family)) palette.push(c.family)
  const sceneFamilies = []
  for (const s of SCENES) if (s.re.test(lower)) for (const c of s.colors) if (!sceneFamilies.includes(c)) sceneFamilies.push(c)
  for (const c of sceneFamilies) {
    if (palette.length >= 3) break
    if (!palette.includes(c)) palette.push(c)
  }
  if (!palette.length) palette = [...FALLBACK_PALETTES[Math.floor(rand() * FALLBACK_PALETTES.length)]]
  if (palette.length === 1) {
    const complements = { blue: ['gold', 'white'], teal: ['pink', 'gold'], green: ['gold', 'white'], gold: ['blue', 'black'], orange: ['blue', 'black'], red: ['gold', 'black'], pink: ['green', 'white'], purple: ['gold', 'teal'], white: ['blue', 'gold'], black: ['gold', 'white'], bronze: ['teal', 'cream'] }
    for (const c of (complements[palette[0]] || ['gold', 'white'])) if (COLORS[c] && !palette.includes(c)) palette.push(c)
  }
  palette = palette.filter(c => COLORS[c]).slice(0, 4)
  const [primary, secondary = 'black', accent = 'white'] = palette

  // 2. Edge color from phrases like "ink-black edges" or "gold-dusted borders".
  let edgeFamily = null
  const edgeRe = /(edges?|borders?|outline[d]?|rims?|margins?|tips?|trim)/
  if (edgeRe.test(lower)) {
    for (const [family, re] of EDGE_WORDS) {
      const m = re.exec(lower)
      if (m && Math.abs(m.index - lower.search(edgeRe)) < 44) { edgeFamily = family; break }
    }
  }

  // 3. Shape.
  let shape = 'morpho'
  for (const s of SHAPES) if (s.re.test(lower)) { shape = s.key; break }
  const shapeInfo = SHAPES.find(s => s.key === shape)

  // 4. Theme.
  let theme = null
  for (const t of THEMES) if (t.re.test(lower)) { theme = t; break }

  // 5. Patterns (up to three, in detection priority order).
  let patterns = PATTERNS.filter(p => p.re.test(lower)).map(p => p.key)
  if (!patterns.length) patterns = [shape === 'glasswing' ? 'veins' : shape === 'owl' ? 'eyespot' : 'spots']
  if (shape === 'owl' && !patterns.includes('eyespot')) patterns.unshift('eyespot')
  patterns = [...new Set(patterns)].slice(0, 3)

  // 6. Qualities.
  const sizeWord = /\b(giant|enormous|colossal|majestic|massive)\b/.test(lower) ? 'giant'
    : /\b(tiny|small|petite|delicate|little|mini)\b/.test(lower) ? 'tiny'
    : /\b(large|big|grand|broad)\b/.test(lower) ? 'large' : 'medium'
  const shimmer = /\b(iridescent|iridescence|metallic|shimmer|shimmering|glossy|glowing|glow|gleam|gleaming|luminous|radiant|prismatic|rainbow|opalescent|mother[- ]of[- ]pearl|lustrous)\b/.test(lower) || theme?.key === 'aurora' || primary === 'blue' || primary === 'purple' || shape === 'morpho'
  const glow = /\b(glowing|glow|luminous|radiant|neon|bioluminescent|moonlit|moonlight)\b/.test(lower) || theme?.key === 'moon' || theme?.key === 'fire' || theme?.key === 'stars'
  const magic = /\b(magic|magical|enchanted|celestial|ethereal|mystic|mystical|dream|dreamy|fairy|fae|ghost|spirit)\b/.test(lower) || ['moon', 'stars', 'dream', 'aurora'].includes(theme?.key)
  const feathery = shape === 'silk' || /\b(feathery|feather|plush|furry|fluffy)\b/.test(lower)

  const sizeCm = sizeWord === 'giant' ? 16 + rand() * 3 : sizeWord === 'large' ? 13.5 + rand() * 2 : sizeWord === 'tiny' ? 5 + rand() * 2.5 : 9.5 + rand() * 3.5

  // 7. Common name.
  const adj = (theme && (theme.key !== 'ocean' || primary !== 'teal') && rand() > 0.22) ? theme.adj : COLORS[primary].adj
  let noun = shapeInfo.noun
  if (shape === 'morpho' && /\bpearl\b/.test(lower) && primary === 'pink') noun = 'Pearl Morpho'
  let name = `${adj} ${noun}`
  // A distinctive non-color descriptor can replace the theme adjective.
  if (/dragon|phoenix|angel|seraph|tiger|zebra|tiger/.test(lower) && !theme) {
    const special = { dragon: 'Dragon', phoenix: 'Phoenix', angel: 'Seraph', seraph: 'Seraph', tiger: 'Tiger', zebra: 'Zebra' }
    const key = Object.keys(special).find(k => lower.includes(k))
    if (key) name = `${special[key]} ${noun}`
  }
  if (/sapphire|azure|emerald|ruby|crimson|amethyst|pearl|golden|rose/.test(lower) && !theme) {
    // keep explicit jewel names
    const jewel = { sapphire: 'Sapphire', azure: 'Azure', emerald: 'Emerald', ruby: 'Ruby', crimson: 'Crimson', amethyst: 'Amethyst', pearl: 'Pearl', golden: 'Golden', rose: 'Rose' }
    const key = Object.keys(jewel).find(k => new RegExp('\\b' + k + '\\b').test(lower))
    if (key) name = `${jewel[key]} ${noun}`
  }
  // Guarantee a unique name.
  if (existingNames.some(n => n.toLowerCase() === name.toLowerCase())) {
    const altAdj = COLORS[primary].adj !== adj ? COLORS[primary].adj : COLORS[secondary].adj
    let candidate = `${altAdj} ${noun}`
    if (existingNames.some(n => n.toLowerCase() === candidate.toLowerCase())) {
      const roman = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']
      let i = 0
      while (existingNames.some(n => n.toLowerCase() === `${name} ${roman[i]}`.toLowerCase()) && i < roman.length) i++
      candidate = `${name} ${roman[i] || String(existingNames.length + 1)}`
    }
    name = candidate
  }

  // 8. Latin binomen.
  let latin = `${shapeInfo.genus} ${LATIN[primary] || 'mirabilis'}`
  if (existingNames.some(n => n.toLowerCase() === latin.toLowerCase())) {
    latin = `${shapeInfo.genus} ${LATIN[primary] || 'mirabilis'} ${theme?.latin || LATIN[accent] || 'elegans'}`
  }

  // 9. Meaning.
  const mBody = MEANING_BODY[primary] || MEANING_BODY.blue
  const mPattern = PATTERN_MEANING[patterns[0]] || ''
  const mTheme = theme?.meaning || ''
  const meaningText = `${mBody} ${mPattern} ${mTheme}`.replace(/\s+/g, ' ').trim()
  const tags = [...new Set([COLORS[primary].name + ' light', ...(theme ? [theme.tag] : []), 'Transformation', ...(patterns[0] === 'eyespot' ? ['Insight'] : patterns[0] === 'veins' ? ['Clarity'] : patterns[0] === 'flame' ? ['Courage'] : patterns[0] === 'bands' ? ['Balance'] : patterns[0] === 'marble' ? ['Adaptability'] : ['Good Fortune'])])].slice(0, 4)

  // 10. Blueprint for the renderer.
  const traits = {
    primary, secondary, accent, edgeFamily: edgeFamily || 'black',
    shape, patterns, sizeWord, sizeCm: Math.round(sizeCm * 10) / 10,
    shimmer, glow, magic, feathery,
    shapeSeed: rand(),
    palette: [COLORS[primary].hex, COLORS[secondary].hex, COLORS[accent].hex],
  }

  return {
    prompt: text, seed, name, latin, group: shapeInfo.family, shape, traits,
    meaning: {
      title: theme && rand() > 0.35 ? `${theme.tag} in Flight` : COLORS[primary].title,
      text: meaningText,
      tags,
    },
    createdAt: Date.now(),
  }
}

export function suggestNameFromPrompt(prompt) {
  return parsePrompt(prompt, hashString(prompt + ':preview')).name
}

export function makeAiPrompt(userPrompt) {
  const clean = (userPrompt || '').trim().replace(/\s+/g, ' ')
  return `${clean}. A single realistic butterfly specimen, dorsal view, wings fully spread and symmetrical, isolated on a pure solid white background, macro wildlife photography, hyper-detailed wing scales, natural history museum quality, soft studio lighting, no text, no leaves, no flowers, no multiple insects.`
}
