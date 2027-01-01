/* Curated founding specimens, example sparks and editorial copy. */
import { parsePrompt } from './engine-core.js'

export const PROMPT_CHIPS = [
  { label: 'Moonlit sapphire', color: '#3d94ff', prompt: 'A moonlit sapphire swallowtail with silver spots and ink-black edges' },
  { label: 'Ember monarch', color: '#ff8c2f', prompt: 'A monarch butterfly with tangerine wings, ink-black veins and pearl spots' },
  { label: 'Emerald glasswing', color: '#34cf8a', prompt: 'An emerald glasswing with gold filigree veins and crystal facets' },
  { label: 'Violet owl', color: '#a07cff', prompt: 'A midnight violet owl butterfly with glowing amethyst eyespots and stardust' },
  { label: 'Golden birdwing', color: '#f5c24f', prompt: 'A golden birdwing swallowtail with flame-bright wings and emerald edges' },
  { label: 'Crimson rose', color: '#f06b8f', prompt: 'A crimson rose butterfly with rose-pink wings, ruby veins and pearl dots' },
  { label: 'Frosted morpho', color: '#bfe2ff', prompt: 'A frosted ice-blue morpho with silver clouds and deep indigo borders' },
]

const STARTER_DEFS = [
  {
    id: 'starter-morpho', seed: 7101, image: 'assets/butterflies/morpho.webp', slot: 0, pinned: true,
    prompt: 'A moonlit sapphire morpho with ink-black edges and a silver sheen',
    name: 'Azure Morpho', latin: 'Morpho caeruleus', group: 'Nymphalidae',
    meaning: {
      title: 'Hope in Flight',
      text: 'Blue wings have long been read as a sign of hope, serenity and the quiet dreams that travel further than words. Its moonlit sheen is a talisman of intuition and quiet dreaming. The ink-dark edges remind us that light shines most clearly when it is held against the night.',
      tags: ['Hope', 'Serenity', 'Dreams', 'Intuition'],
    },
  },
  {
    id: 'starter-monarch', seed: 7202, image: 'assets/butterflies/monarch.webp', slot: 1, pinned: true,
    prompt: 'A monarch butterfly with tangerine wings, ink-black veins and pearl spots',
    name: 'Amber Monarch', latin: 'Danaus aurantius', group: 'Nymphalidae',
    meaning: {
      title: 'The Creative Spark',
      text: 'Orange is the color of creative fire, enthusiasm and brave beginnings; it urges the heart to make something new. Its pearl-dotted borders are seeds of luck and small joys, placed exactly where the eye needs them. A monarch in full color is an invitation to begin before you feel entirely ready.',
      tags: ['Creativity', 'Courage', 'Good Fortune', 'Vitality'],
    },
  },
  {
    id: 'starter-emerald', seed: 7303, image: 'assets/butterflies/emerald.webp', slot: 2, pinned: true,
    prompt: 'An emerald swallowtail with gold-dusted edges, pearl spots and long elegant tails',
    name: 'Emerald Swallowtail', latin: 'Papilio smaragdus', group: 'Papilionidae',
    meaning: {
      title: 'Renewal & Growth',
      text: 'Green is the color of renewal, abundance and harmony — a living reminder that growth follows every season of rest. Dusted in gold, its tailored wings carry the warmth of good fortune and illumination. The swallowtail’s long streamers suggest carrying the past gracefully without letting it weigh you down.',
      tags: ['Renewal', 'Abundance', 'Fortune', 'Grace'],
    },
  },
  {
    id: 'starter-rose', seed: 7404, image: 'assets/butterflies/rose.webp', slot: null, pinned: false, jar: true,
    prompt: 'A blush-pink rose pearl butterfly with crimson veins and delicate scalloped wings',
    name: 'Rose Pearl', latin: 'Morpho roseus', group: 'Nymphalidae',
    meaning: {
      title: 'Tender Devotion',
      text: 'Pink is the language of tenderness, friendship and self-compassion, a soft strength that opens doors without force. Its crimson veins map a heart that feels deeply and speaks honestly. To keep a Rose Pearl near is to remember that gentleness is not the opposite of courage — it is courage wearing its softest wings.',
      tags: ['Love', 'Tenderness', 'Compassion', 'Grace'],
    },
  },
]

export function buildStarters() {
  const now = Date.now()
  return STARTER_DEFS.map((def, i) => {
    const parsed = parsePrompt(def.prompt, def.seed, [])
    return {
      id: def.id, prompt: def.prompt, seed: def.seed,
      name: def.name, latin: def.latin, group: def.group,
      shape: parsed.shape, traits: { ...parsed.traits },
      meaning: def.meaning,
      image: def.image, source: 'ai', starter: true,
      pinned: def.pinned, slot: def.slot, jar: !!def.jar,
      createdAt: now - (4 - i) * 36e5,
      ai: { status: 'done', jobId: null },
    }
  })
}

export const HELP_STEPS = [
  ['Dream it in words', 'Describe any butterfly — colors, pattern, mood, a whole scene.'],
  ['Watch it take wing', 'Instant preview in the jar, then a painted AI portrait.'],
  ['Catch it in glass', 'Collect it from the jar to pin it in the Black Cabinet.'],
  ['Keep its meaning', 'Every creation is logged in the Encyclopedia with its symbolism.'],
]
