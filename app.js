/* ═══════════════════════════════════════════════════════════
   BUTTERFLY WORLD — game controller
   Prompt → butterfly blueprint → glass jar → black cabinet → Encyclopedia.
   ═══════════════════════════════════════════════════════════ */
import { parsePrompt, makeAiPrompt, COLORS } from './engine-core.js'
import { renderButterfly } from './engine-paint.js'
import { processStudioImage } from './image-tools.js'
import { fx } from './fx.js'
import { SoundKit } from './audio.js'
import { PROMPT_CHIPS, buildStarters } from './starter.js'

const STORAGE_KEY = 'butterfly-world-save-v1'
const SLOT_COUNT = 12
const PATTERN_LABELS = { eyespot: 'Eyespots', bands: 'Bands', veins: 'Veining', flame: 'Flame rays', marble: 'Marbling', spots: 'Pearl spots', speckles: 'Stardust' }
const SHAPE_LABELS = { morpho: 'Morpho', monarch: 'Monarch', swallowtail: 'Swallowtail', owl: 'Owl butterfly', glasswing: 'Glasswing', silk: 'Silkmoth' }

const $ = (sel, root = document) => root.querySelector(sel)
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms))
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const icon = (name, cls = '') => `<svg${cls ? ` class="${cls}"` : ''} aria-hidden="true"><use href="#i-${name}"></use></svg>`
const uid = (prefix = 'bf') => `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 16777215).toString(36)}`

function randomSeed() {
  if (window.crypto?.getRandomValues) {
    const a = new Uint32Array(1); window.crypto.getRandomValues(a); return a[0]
  }
  return Math.floor(Math.random() * 4294967295)
}

/* ─────────────  DOM refs  ───────────── */
const el = {
  body: document.body,
  workspace: $('.workspace'),
  promptCard: $('#promptCard'),
  chips: $('#chips'),
  promptInput: $('#promptInput'),
  charCount: $('#charCount'),
  surpriseBtn: $('#surpriseBtn'),
  createBtn: $('#createBtn'),
  createBtnText: $('#createBtnText'),
  studioStatusText: $('#studioStatusText'),
  studioMetaLive: $('.meta-live'),
  statLogged: $('#statLogged'),
  statPinned: $('#statPinned'),
  statStudio: $('#statStudio'),
  studioDot: $('#studioDot'),
  soundToggle: $('#soundToggle'),
  soundIcon: $('#soundIcon'),
  helpBtn: $('#helpBtn'),
  topBookBtn: $('#topBookBtn'),
  jarStage: $('#jarStage'),
  jarWrap: $('#jarWrap'),
  jar: $('#jar'),
  jarImage: $('#jarImage'),
  jarButterfly: $('#jarButterfly'),
  jarTagNo: $('#jarTagNo'),
  jarState: $('#jarState'),
  jarInfo: $('#jarInfo'),
  jarEmptyInfo: $('#jarEmptyInfo'),
  jarEyebrow: $('#jarEyebrow'),
  jarName: $('#jarName'),
  jarLatin: $('#jarLatin'),
  jarMeaning: $('#jarMeaning'),
  jarAiState: $('#jarAiState'),
  collectBtn: $('#collectBtn'),
  collectLabel: $('#collectLabel'),
  jarBookBtn: $('#jarBookBtn'),
  emptyCreateBtn: $('#emptyCreateBtn'),
  bookPeek: $('#bookPeek'),
  brewWord: $('#brewWord'),
  cabPinned: $('#cabPinned'),
  cabModalPinned: $('#cabModalPinned'),
  cabinetGrid: $('#cabinetGrid'),
  cabinetGridLarge: $('#cabinetGridLarge'),
  expandCabinetBtn: $('#expandCabinetBtn'),
  encyclopediaModal: $('#encyclopediaModal'),
  encyList: $('#encyList'),
  encyDetail: $('#encyDetail'),
  encyCount: $('#encyCount'),
  encySearch: $('#encySearch'),
  cabinetModal: $('#cabinetModal'),
  helpModal: $('#helpModal'),
  toasts: $('#toasts'),
  mobileNav: $('.mobile-nav'),
}

/* ─────────────  State  ───────────── */
let state = loadState()
let sound = new SoundKit(state.sound !== false)
let studioOnline = false
let isBrewing = false
let isCollecting = false
let pendingPinSlot = null
let encySearch = ''
let encySelectedId = state.selectedId || state.jarId || state.specimens[state.specimens.length - 1]?.id || null
let activeModal = null
const pollTimers = new Map()
const finalizing = new Set()
let juicePulseTimeout = null

function freshState() {
  const starters = buildStarters()
  const slots = Array(SLOT_COUNT).fill(null)
  for (const s of starters) if (s.pinned && s.slot != null) slots[s.slot] = s.id
  const jar = starters.find(s => s.jar)
  return {
    version: 1, specimens: starters, slots, jarId: jar?.id || null,
    selectedId: jar?.id || starters[0].id, sound: true, createdCount: 0, tabs: 0,
  }
}

function normalizeState(raw) {
  if (!raw || !Array.isArray(raw.specimens) || !raw.specimens.length) return freshState()
  const slots = Array(SLOT_COUNT).fill(null)
  const specimens = raw.specimens.filter(s => s && s.id && s.name).map(s => ({
    ...s,
    traits: s.traits || parsePrompt(s.prompt || s.name, s.seed || 1).traits,
    meaning: s.meaning || { title: 'A Quiet Wonder', text: 'A rare and lovely creature, still waiting for its story to be told.', tags: ['Wonder', 'Transformation'] },
    pinned: false, slot: null, jar: false,
    ai: s.ai || { status: s.source === 'ai' ? 'done' : 'offline', jobId: null },
  }))
  const byId = new Map(specimens.map(s => [s.id, s]))
  // Rebuild cabinet slots from the saved map first.
  if (Array.isArray(raw.slots)) {
    raw.slots.slice(0, SLOT_COUNT).forEach((id, i) => {
      const spec = byId.get(id)
      if (spec && !specimens.some(o => o.pinned && o.slot === i)) { slots[i] = id; spec.pinned = true; spec.slot = i }
    })
  }
  // Jar consistency.
  let jarId = byId.has(raw.jarId) && !byId.get(raw.jarId).pinned ? raw.jarId : null
  if (jarId) byId.get(jarId).jar = true
  // Any stray pinned flags with missing slots: place into the first free mount.
  for (const s of specimens) {
    if (s.pinned && s.slot == null) {
      const free = slots.findIndex(v => v == null)
      if (free >= 0) { slots[free] = s.id; s.slot = free } else { s.pinned = false; s.slot = null }
    }
  }
  return {
    version: 1, specimens, slots, jarId,
    selectedId: byId.has(raw.selectedId) ? raw.selectedId : jarId || specimens[specimens.length - 1].id,
    sound: raw.sound !== false, createdCount: raw.createdCount || 0,
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return normalizeState(JSON.parse(raw))
  } catch (error) { console.warn('Butterfly World: could not read saved cabinet.', error) }
  return freshState()
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (error) {
    // If portrait data has filled the device quota, keep the collection and shed
    // the heaviest portraits first, regenerating local paintings on demand.
    try {
      for (const spec of state.specimens) {
        if (spec.image && spec.image.startsWith('data:') && !spec.starter) {
          spec.image = safeProceduralImage(spec, 420)
          spec.source = 'procedural'
          if (spec.ai) spec.ai.status = 'offline'
        }
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch { console.warn('Butterfly World: storage is full; progress lives for this session only.') }
  }
}

const getSpec = (id) => state.specimens.find(s => s.id === id) || null
const getJarSpec = () => getSpec(state.jarId)
const getPinned = () => state.specimens.filter(s => s.pinned)
const pinnedCount = () => getPinned().length
const firstEmptySlot = () => state.slots.findIndex(v => !v)

function safeProceduralImage(spec, size = 640) {
  try { return renderButterfly(spec.traits, size, spec.seed || 1) }
  catch { return '' }
}

/* ─────────────  Toast + modal helpers  ───────────── */
function toast(title, sub = '', iconName = 'sparkles') {
  if (!el.toasts) return
  const node = document.createElement('div')
  node.className = 'toast'
  node.innerHTML = `<span class="toast-icon">${icon(iconName)}</span><div class="toast-copy"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`
  el.toasts.appendChild(node)
  while (el.toasts.children.length > 3) el.toasts.firstElementChild.remove()
  setTimeout(() => {
    node.classList.add('out')
    setTimeout(() => node.remove(), 360)
  }, 3900)
}

function openModal(id, trigger = '') {
  const modal = document.getElementById(id)
  if (!modal) return
  modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false')
  activeModal = id
  el.body.classList.add('modal-open')
  el.mobileNav?.classList.toggle('book-open', id === 'encyclopediaModal')
  if (trigger) modal.dataset.trigger = trigger
}

function closeModal(id = activeModal, opts = {}) {
  if (!id) return
  const modal = document.getElementById(id)
  if (!modal) return
  modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true')
  if (activeModal === id) {
    const stillOpen = $$('.modal.open').pop()
    activeModal = stillOpen ? stillOpen.id : null
  }
  el.body.classList.toggle('modal-open', !!activeModal)
  el.mobileNav?.classList.toggle('book-open', activeModal === 'encyclopediaModal')
  if (id === 'helpModal' && opts.focusPrompt) setTimeout(() => focusPrompt(), 330)
}

/* ─────────────  Studio health  ───────────── */
async function fetchWithTimeout(url, options = {}, ms = 12000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  try { return await fetch(url, { ...options, signal: controller.signal }) }
  finally { clearTimeout(timer) }
}

function setStudioOnline(online) {
  studioOnline = !!online
  el.studioDot?.classList.toggle('offline', !studioOnline)
  if (el.statStudio) el.statStudio.textContent = studioOnline ? 'AI Studio ready' : 'Local Studio'
  if (el.studioStatusText) el.studioStatusText.textContent = studioOnline ? 'AI portrait studio connected' : 'Local portrait mode · AI studio offline'
  el.studioMetaLive?.classList.toggle('is-offline', !studioOnline)
  if (!studioOnline) {
    // Any unfinished jobs cannot be polled without the server.
    for (const spec of state.specimens) if (spec.ai?.status === 'pending' && !spec.ai.jobId) { spec.ai.status = 'offline' }
  }
}

async function checkStudioHealth() {
  try {
    const res = await fetchWithTimeout('/api/health', { cache: 'no-store' }, 4500)
    if (!res.ok) throw new Error('health ' + res.status)
    const data = await res.json()
    setStudioOnline(!!data.ok)
  } catch { setStudioOnline(false) }
  return studioOnline
}

/* ─────────────  AI portrait studio  ───────────── */
function describeAiStatus(spec) {
  const ai = spec.ai || { status: 'offline' }
  if (ai.status === 'pending') {
    return { cls: 'refining', text: ai.jobId ? 'AI portrait studio is painting… usually 30–60 seconds' : 'Sending your butterfly to the AI studio…' }
  }
  if (ai.status === 'failed') return { cls: 'failed', text: 'Illustrated locally · the AI studio couldn’t finish this portrait' }
  if (ai.status === 'offline') return { cls: 'failed', text: spec.starter ? 'Founding specimen · painted by AI' : 'Illustrated by the local studio · AI painting offline' }
  return { cls: '', text: spec.starter ? 'Founding specimen · realistic AI portrait' : 'Realistic AI portrait · painted from your prompt' }
}

async function beginAiPortrait(spec) {
  if (!studioOnline) {
    spec.ai = { status: 'offline', jobId: null }
    saveState(); refreshSpecimenUi(spec)
    return
  }
  spec.ai = { status: 'pending', jobId: null }
  saveState(); refreshSpecimenUi(spec)
  try {
    const res = await fetchWithTimeout('/api/generate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: makeAiPrompt(spec.prompt), seed: spec.seed }),
    }, 32000)
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.id) {
      const error = new Error(data?.error?.message || `Studio returned ${res.status}`)
      error.code = data?.error?.code
      error.status = res.status
      throw error
    }
    // The specimen may have been released or altered while we waited.
    const live = getSpec(spec.id)
    if (!live) return
    live.ai = { status: 'pending', jobId: data.id }
    saveState(); refreshSpecimenUi(live)
    pollAiJob(live.id, data.id, 0)
  } catch (error) {
    console.warn('Butterfly World: AI studio start failed —', error.message)
    const live = getSpec(spec.id)
    if (!live) return
    if (error.name === 'AbortError' || error instanceof TypeError) setStudioOnline(false)
    live.ai = { status: 'failed', jobId: null }
    saveState(); refreshSpecimenUi(live)
  }
}

function pollAiJob(specId, jobId, attempt = 0) {
  const old = pollTimers.get(specId)
  if (old) clearTimeout(old)
  const delay = attempt === 0 ? 2200 : 3000
  const timer = setTimeout(() => pollAiJobOnce(specId, jobId, attempt), delay)
  pollTimers.set(specId, timer)
}

async function pollAiJobOnce(specId, jobId, attempt) {
  pollTimers.delete(specId)
  const spec = getSpec(specId)
  if (!spec || spec.ai?.jobId !== jobId || spec.ai.status !== 'pending') return
  if (attempt > 80) { markAiFailed(specId, jobId); return }
  try {
    const res = await fetchWithTimeout(`/api/generate/${jobId}`, { cache: 'no-store' }, 15000)
    if (res.status === 404) { markAiFailed(specId, jobId); return }
    if (!res.ok) { pollAiJob(specId, jobId, attempt + 1); return }
    const data = await res.json()
    const live = getSpec(specId)
    if (!live || live.ai?.jobId !== jobId || live.ai.status !== 'pending') return
    if (data.status === 'succeeded') { await finalizeAiPortrait(live, jobId); return }
    if (data.status === 'failed') { markAiFailed(specId, jobId); return }
    pollAiJob(specId, jobId, attempt + 1)
  } catch (error) {
    // Transient network hiccup: keep trying while the job is still pending.
    if (getSpec(specId)?.ai?.status === 'pending') pollAiJob(specId, jobId, attempt + 1)
  }
}

async function finalizeAiPortrait(spec, jobId) {
  if (finalizing.has(spec.id)) return
  finalizing.add(spec.id)
  try {
    let dataUrl = null, lastError = null
    for (let tries = 0; tries < 2 && !dataUrl; tries++) {
      try { dataUrl = await processStudioImage(`/api/image/${jobId}`) }
      catch (error) { lastError = error; if (tries === 0) await wait(1400) }
    }
    if (!dataUrl) throw lastError || new Error('Image could not be painted.')
    const live = getSpec(spec.id)
    if (!live || live.ai?.jobId !== jobId) return
    live.image = dataUrl
    live.source = 'ai'
    live.ai = { status: 'done', jobId }
    saveState()
    renderAll()
    sound.upgrade()
    let burstTarget = live.id === state.jarId ? el.jar : null
    if (!burstTarget && live.slot != null) {
      const candidates = $$(`.cab-slot[data-slot="${live.slot}"]`)
      burstTarget = candidates.find(node => { const r = node.getBoundingClientRect(); return r.width > 4 && r.height > 4 }) || null
    }
    fx.burstAt(burstTarget || el.jar, { count: 30, colors: ['#ffe3a8', '#f8c36a', '#96edd0', '#ffffff'], power: 105, gravity: 25, life: 1.1, stars: 0.5 })
    toast('AI portrait ready', `${live.name} has been painted in realistic detail.`, 'sparkles')
  } catch (error) {
    console.warn('Butterfly World: AI portrait could not be processed —', error.message)
    markAiFailed(spec.id, jobId)
  } finally {
    finalizing.delete(spec.id)
  }
}

function markAiFailed(specId, jobId) {
  const spec = getSpec(specId)
  if (!spec || (jobId && spec.ai?.jobId !== jobId) || spec.ai?.status === 'done') return
  spec.ai = { status: 'failed', jobId }
  saveState()
  refreshSpecimenUi(spec)
}

function refreshSpecimenUi(spec) {
  if (!isBrewing && !isCollecting) renderJar()
  renderEncyclopedia()
  if (spec?.ai?.status === 'done' && spec.pinned) renderCabinet()
}

function resumePendingPortraits() {
  for (const spec of state.specimens) {
    if (spec.ai?.status !== 'pending') continue
    if (spec.ai.jobId && studioOnline) pollAiJob(spec.id, spec.ai.jobId, 0)
    else if (studioOnline && !spec.starter) beginAiPortrait(spec)
    else { spec.ai.status = studioOnline ? 'failed' : 'offline'; refreshSpecimenUi(spec) }
  }
  saveState()
}

/* ─────────────  Small formatting helpers  ───────────── */
const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
const prefersReduced = () => !!(motionQuery && motionQuery.matches)
const isMobileLayout = () => window.matchMedia('(max-width: 1119px)').matches
const isPhoneLayout = () => window.matchMedia('(max-width: 699px)').matches
const pad2 = (n) => String(n).padStart(2, '0')
const MODAL_FOR_CLOSE = { encyclopedia: 'encyclopediaModal', cabinet: 'cabinetModal', help: 'helpModal' }

const SURPRISE_PROMPTS = [
  'A giant golden birdwing swallowtail with flame-bright wings and ink-black veins',
  'A tiny teal glasswing with silver filigree and crystal-clear wings',
  'A midnight owl butterfly with glowing violet eyespots and stardust',
  'A frosted pearl silk moth with feathery wings and ice-blue bands',
  'A strawberry-pink morpho with cream clouds and gold-dusted edges',
  'A storm-black swallowtail with electric blue streaks and silver spots',
  'A honey-gold monarch with copper veins and pearl dewdrops',
  'An aurora glasswing with iridescent rainbow veins and crystal facets',
  'A dragon-red swallowtail with ember flames and golden borders',
  'A royal purple monarch with crown bands and gold pearled edges',
  'A phantom-white silk moth with moonlit eyespots and silver dust',
  'A sunset-colored morpho with tangerine clouds and crimson veins',
  'A jade-green owl butterfly with bronze eyespots and mossy bands',
  'A sapphire-blue swallowtail with comet tails and starry speckles',
  'A blush-rose butterfly with delicate scalloped wings and pearl dots',
  'A black-velvet monarch with crimson bands and glowing ember spots',
  'An enchanted lilac and teal glasswing with fairy-dust speckles',
  'A golden phoenix swallowtail with fire-marbled wings and ruby eyespots',
  'A coral-pink swallowtail with seafoam bands and pearl-moon spots',
  'A copper and emerald owl butterfly with luminous gold eyespots',
  'A silver moonlit silk moth with cosmic speckles and lavender clouds',
  'A fiery scarlet monarch with sunburst rays and obsidian edges',
]

function listJoin(items) {
  const arr = items.filter(Boolean).map(String)
  if (!arr.length) return ''
  if (arr.length === 1) return arr[0]
  return `${arr.slice(0, -1).join(', ')} & ${arr[arr.length - 1]}`
}

function toRoman(num) {
  const map = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  let n = Math.max(1, Math.floor(num || 1)), out = ''
  for (const [v, sym] of map) { while (n >= v) { out += sym; n -= v } }
  return out
}

function formatDateShort(ts) {
  const d = new Date(ts || Date.now())
  if (Number.isNaN(d.getTime())) return '—'
  const sameYear = d.getFullYear() === new Date().getFullYear()
  try { return d.toLocaleDateString(undefined, sameYear ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' }) }
  catch { return `${d.getMonth() + 1}/${d.getDate()}` }
}

function formatDateLong(ts) {
  const d = new Date(ts || Date.now())
  if (Number.isNaN(d.getTime())) return ''
  try { return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) }
  catch { return '' }
}

function specimenNumber(spec) {
  const i = state.specimens.indexOf(spec)
  return i < 0 ? 1 : i + 1
}

function nudge(node) {
  if (!node || !node.animate || prefersReduced()) return
  node.animate([
    { transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' },
    { transform: 'translateX(-3px)' }, { transform: 'translateX(2px)' }, { transform: 'translateX(0)' },
  ], { duration: 380, easing: 'ease-in-out' })
}

/* ─────────────  Prompt chips  ───────────── */
function renderChips() {
  if (!el.chips) return
  el.chips.innerHTML = PROMPT_CHIPS.map(c =>
    `<button class="chip" type="button" data-prompt="${esc(c.prompt)}" title="${esc(c.prompt)}"><i style="background:${esc(c.color)};color:${esc(c.color)}"></i>${esc(c.label)}</button>`
  ).join('')
}

function updateCharCount() {
  if (el.charCount && el.promptInput) el.charCount.textContent = String(el.promptInput.value.length)
}

function setPrompt(value, focus = false) {
  if (!el.promptInput) return
  el.promptInput.value = value
  updateCharCount()
  if (focus) focusPrompt()
}

function focusPrompt() {
  if (isMobileLayout()) setTab('create')
  try { el.promptInput.focus({ preventScroll: true }) } catch { el.promptInput.focus() }
  try { el.promptInput.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'center' }) } catch { /* older browsers */ }
}

/* ─────────────  Navigation + modals  ───────────── */
function syncNav() {
  if (!el.mobileNav) return
  const bookOpen = activeModal === 'encyclopediaModal'
  const tab = el.body.dataset.tab || 'create'
  for (const btn of $$('button[data-nav]', el.mobileNav)) {
    const nav = btn.dataset.nav
    const active = nav === 'book' ? bookOpen : (!bookOpen && nav === tab)
    btn.classList.toggle('active', active)
    if (active) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current')
  }
}

function setTab(tab) {
  if (!['create', 'cabinet'].includes(tab)) return
  el.body.dataset.tab = tab
  if (tab === 'cabinet') renderCabinet()
  syncNav()
}

function showModal(id) {
  const modal = document.getElementById(id)
  if (!modal) return
  const prevModal = activeModal && activeModal !== id ? document.getElementById(activeModal) : null
  const carryFocus = prevModal ? prevModal._prevFocus : null
  if (prevModal) closeModal(prevModal.id)
  modal._prevFocus = carryFocus || document.activeElement
  openModal(id)
  syncNav()
  requestAnimationFrame(() => {
    if (activeModal !== id) return
    const target = modal.querySelector('.modal-close') || modal.querySelector('button, [href], input')
    if (target && typeof target.focus === 'function') { try { target.focus({ preventScroll: true }) } catch { target.focus() } }
  })
}

function hideModal(id = activeModal, opts = {}) {
  if (!id) return
  const modal = document.getElementById(id)
  const prev = modal ? modal._prevFocus : null
  closeModal(id, opts)
  if (modal) modal._prevFocus = null
  syncNav()
  if (prev && prev.isConnected && !opts.focusPrompt && !opts.noRestore && typeof prev.focus === 'function') {
    try { prev.focus({ preventScroll: true }) } catch { /* focus is a nicety */ }
  }
  if (opts.focusPrompt) setTimeout(focusPrompt, 80)
}

function trapFocus(e) {
  if (!activeModal) return
  const modal = document.getElementById(activeModal)
  if (!modal) return
  const nodes = $$('button:not([disabled]), [href], input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])', modal)
    .filter(node => node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden')
  if (!nodes.length) { e.preventDefault(); return }
  const first = nodes[0], last = nodes[nodes.length - 1]
  const inside = modal.contains(document.activeElement)
  if (e.shiftKey) {
    if (!inside || document.activeElement === first) { e.preventDefault(); last.focus() }
  } else if (!inside || document.activeElement === last) { e.preventDefault(); first.focus() }
}

/* ─────────────  Stats  ───────────── */
function renderStats() {
  const logged = state.specimens.length
  const pinned = pinnedCount()
  if (el.statLogged) el.statLogged.textContent = String(logged)
  if (el.statPinned) el.statPinned.textContent = String(pinned)
  if (el.cabPinned) el.cabPinned.textContent = String(pinned)
  if (el.cabModalPinned) el.cabModalPinned.textContent = String(pinned)
}

/* ─────────────  Glass jar  ───────────── */
let jarImageKey = ''

function meaningTeaser(spec) {
  const tags = spec.meaning?.tags || []
  if (tags.length) return listJoin(tags.slice(0, 3))
  return spec.meaning?.title || 'A quiet wonder'
}

function renderJar() {
  const spec = getJarSpec()
  if (!el.jarWrap) return
  el.jarWrap.classList.toggle('is-empty', !spec)
  el.jarWrap.classList.toggle('is-brewing', isBrewing)

  if (!spec) {
    if (el.jarInfo) el.jarInfo.hidden = true
    if (el.jarEmptyInfo) el.jarEmptyInfo.hidden = false
    if (el.jarImage) { el.jarImage.removeAttribute('src'); el.jarImage.alt = '' }
    jarImageKey = ''
    if (el.jarTagNo) el.jarTagNo.textContent = 'No. —'
    if (el.jarState) { el.jarState.className = 'jar-state is-empty'; el.jarState.innerHTML = '<i></i>The jar is empty' }
    if (el.jarButterfly) el.jarButterfly.style.opacity = ''
    return
  }

  if (el.jarInfo) el.jarInfo.hidden = false
  if (el.jarEmptyInfo) el.jarEmptyInfo.hidden = true

  const key = `${spec.id}|${(spec.image || '').length}|${(spec.image || '').slice(-18)}`
  if (el.jarImage && key !== jarImageKey) {
    el.jarImage.src = spec.image || 'assets/butterflies/morpho.webp'
    jarImageKey = key
  }
  if (el.jarImage) el.jarImage.alt = `${spec.name}, ${spec.latin}`
  if (el.jarButterfly) el.jarButterfly.style.opacity = ''
  if (el.jarTagNo) el.jarTagNo.textContent = `No. ${pad2(specimenNumber(spec))}`
  if (el.jarEyebrow) el.jarEyebrow.textContent = Date.now() - (spec.createdAt || 0) < 10 * 60 * 1000 ? 'Freshly captured' : 'Resting in the jar'
  if (el.jarName) el.jarName.textContent = spec.name
  if (el.jarLatin) el.jarLatin.textContent = spec.latin
  if (el.jarMeaning) el.jarMeaning.textContent = meaningTeaser(spec)

  const ai = describeAiStatus(spec)
  if (el.jarAiState) {
    el.jarAiState.className = `jar-ai-state ${ai.cls}`.trim()
    const span = el.jarAiState.querySelector('span')
    if (span) span.textContent = ai.text
  }

  const pending = spec.ai?.status === 'pending'
  if (el.jarState) {
    el.jarState.className = `jar-state${pending || spec.ai?.status === 'done' ? ' is-ai' : ''}`
    el.jarState.innerHTML = `<i></i>${pending ? 'AI studio painting…' : 'Specimen resting in the jar'}`
  }

  if (el.collectBtn && el.collectLabel) {
    if (spec.pinned) {
      el.collectBtn.disabled = true
      el.collectLabel.textContent = 'Pinned in the Cabinet'
    } else if (pinnedCount() >= SLOT_COUNT) {
      el.collectBtn.disabled = isBrewing
      el.collectLabel.textContent = 'Cabinet Full · 12 Pinned'
    } else {
      el.collectBtn.disabled = isBrewing || isCollecting
      el.collectLabel.textContent = isCollecting ? 'Fluttering to the cabinet…' : 'Collect & Pin to Cabinet'
    }
  }
}

/* ─────────────  The Black Cabinet  ───────────── */
function cabinetSlotHtml(slotIndex, spec, highlight) {
  const mountNo = pad2(slotIndex + 1)
  if (!spec) {
    return `<button class="cab-slot empty" type="button" data-slot="${slotIndex}" aria-label="Empty mount ${slotIndex + 1}. Describe a butterfly to fill it.">
      <span class="empty-ring">${icon('pin')}</span><span class="empty-label">Mount ${mountNo}</span>
    </button>`
  }
  return `<button class="cab-slot filled${highlight ? ' just-pinned' : ''}" type="button" data-slot="${slotIndex}" data-id="${esc(spec.id)}" aria-label="${esc(spec.name)}, pinned on mount ${slotIndex + 1}. Open in the Encyclopedia.">
    <span class="mount"><img src="${esc(spec.image)}" alt="" draggable="false"><span class="pin"></span></span>
    <span class="slot-label"><b>${esc(spec.name)}</b><small>${esc(spec.latin)}</small></span>
  </button>`
}

function renderCabinet(highlightSlot = null) {
  const html = state.slots.map((id, i) => cabinetSlotHtml(i, id ? getSpec(id) : null, highlightSlot === i)).join('')
  if (el.cabinetGrid) el.cabinetGrid.innerHTML = html
  if (el.cabinetGridLarge) el.cabinetGridLarge.innerHTML = html
}

/* ─────────────  Encyclopedia  ───────────── */
function encyHaystack(spec) {
  const m = spec.meaning || {}
  return [spec.name, spec.latin, spec.group, spec.prompt, m.title, m.text, ...(m.tags || [])].join(' ').toLowerCase()
}

function badgeFor(spec) {
  if (spec.pinned) return { cls: 'pinned', text: 'Pinned' }
  if (spec.jar) return { cls: 'jar', text: 'In jar' }
  return { cls: 'loose', text: 'Logged' }
}

function encyItemHtml(spec, active) {
  const badge = badgeFor(spec)
  const shape = SHAPE_LABELS[spec.shape] || 'Butterfly'
  return `<button class="ency-item${active ? ' active' : ''}" type="button" role="option" aria-selected="${active}" data-id="${esc(spec.id)}">
    <span class="ency-thumb"><img src="${esc(spec.image)}" alt="" draggable="false"></span>
    <span class="ency-text"><b>${esc(spec.name)}</b><i>${esc(spec.latin)}</i><small>${esc(shape)} · No. ${pad2(specimenNumber(spec))}</small></span>
    <span class="ency-badge ${badge.cls}">${badge.text}</span>
  </button>`
}

function renderEncyclopedia() {
  if (!el.encyList) return
  const total = state.specimens.length
  const query = encySearch.trim()
  const q = query.toLowerCase()
  const sorted = [...state.specimens].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  const filtered = q ? sorted.filter(spec => encyHaystack(spec).includes(q)) : sorted

  let selected = filtered.find(spec => spec.id === encySelectedId) || null
  if (!selected && filtered.length) {
    selected = filtered[0]
    encySelectedId = selected.id
    state.selectedId = selected.id
  }
  if (!filtered.length) selected = null

  if (el.encyCount) {
    el.encyCount.textContent = q
      ? `${filtered.length} of ${total} ${total === 1 ? 'entry' : 'entries'}`
      : `${total} ${total === 1 ? 'entry' : 'entries'}`
  }

  if (!total) {
    el.encyList.innerHTML = '<div class="ency-empty-list">The pages are still blank.<br>Describe a butterfly to begin your Encyclopedia.</div>'
  } else if (!filtered.length) {
    el.encyList.innerHTML = `<div class="ency-empty-list">No specimens match “${esc(query)}”.<br>Try a color, a shape or a feeling.</div>`
  } else {
    el.encyList.innerHTML = filtered.map(spec => encyItemHtml(spec, spec.id === encySelectedId)).join('')
  }

  renderEncyclopediaDetail(selected, { total, searching: !!q })

  if (el.encyclopediaModal?.classList.contains('open')) {
    const activeItem = el.encyList.querySelector('.ency-item.active')
    if (activeItem) { try { activeItem.scrollIntoView({ block: 'nearest' }) } catch { /* ignore */ } }
  }
}

function renderEncyclopediaDetail(spec, ctx = {}) {
  if (!el.encyDetail) return
  if (!spec) {
    if (ctx.total === 0) {
      el.encyDetail.innerHTML = `<div class="detail-empty">
        <span class="empty-plate">${icon('logo')}</span>
        <h2>Your first butterfly awaits</h2>
        <p>Every butterfly you dream up is logged here with its portrait, its colors and the meaning it carries.</p>
        <button class="paper-btn primary" type="button" data-action="go-create">${icon('sparkles')} Describe a butterfly</button>
      </div>`
    } else {
      el.encyDetail.innerHTML = `<div class="detail-empty">
        <span class="empty-plate">${icon('book')}</span>
        <h2>Nothing in these pages</h2>
        <p>No logged specimen matches that search. Try another color, creature or feeling — or clear the search to browse every entry.</p>
        <button class="paper-btn primary" type="button" data-action="clear-search">${icon('book')} Clear the search</button>
      </div>`
    }
    return
  }

  const traits = spec.traits || {}
  const meaning = spec.meaning || { title: 'A Quiet Wonder', text: '', tags: [] }
  const num = specimenNumber(spec)
  const statusCls = spec.pinned ? 'pinned' : spec.jar ? 'jar' : 'loose'
  const statusText = spec.pinned ? 'Pinned in cabinet' : spec.jar ? 'Resting in the jar' : 'Logged'
  const palette = COLORS[traits.primary]?.name || 'Mixed'
  const motif = PATTERN_LABELS[traits.patterns?.[0]] || 'Natural'
  const wingspan = traits.sizeCm ? `${traits.sizeCm} cm` : '—'
  const shapeLabel = SHAPE_LABELS[spec.shape] || 'Specimen'
  const tags = (meaning.tags || []).slice(0, 5)
  const full = pinnedCount() >= SLOT_COUNT

  let actions = ''
  if (spec.pinned) {
    actions += `<button class="paper-btn" type="button" data-action="view-cabinet">${icon('cabinet')} View in Cabinet</button>`
    actions += `<button class="paper-btn danger" type="button" data-action="unpin">${icon('close')} Release from Cabinet</button>`
  } else {
    actions += `<button class="paper-btn primary" type="button" data-action="pin"${full ? ' disabled' : ''}>${icon('pin')} ${full ? 'Cabinet Full' : 'Pin to Cabinet'}</button>`
    if (!spec.jar) actions += `<button class="paper-btn" type="button" data-action="jar">${icon('sparkles')} Place in the Jar</button>`
  }

  el.encyDetail.innerHTML = `
    <div class="specimen-plate">
      <span class="plate-ornament">Plate ${toRoman(num)}</span>
      <span class="plate-ornament right">${esc(shapeLabel)}</span>
      <img src="${esc(spec.image)}" alt="${esc(spec.name)}" draggable="false">
    </div>
    <div class="detail-topline">
      <span class="detail-kicker">${esc(spec.group || 'Butterfly')} · ${esc(shapeLabel)}</span>
      <span class="status-pill ${statusCls}"><i></i>${statusText}</span>
    </div>
    <h2 class="detail-name">${esc(spec.name)}</h2>
    <p class="detail-latin">${esc(spec.latin)}</p>
    <div class="detail-facts">
      <div class="fact"><small>Wingspan</small><b>${esc(wingspan)}</b></div>
      <div class="fact"><small>Palette</small><b>${esc(palette)}</b></div>
      <div class="fact"><small>Motif</small><b>${esc(motif)}</b></div>
      <div class="fact"><small>Logged</small><b>${esc(formatDateShort(spec.createdAt))}</b></div>
    </div>
    <div class="meaning-card">
      <div class="mc-label">${icon('sparkles')} The Meaning</div>
      <h3>${esc(meaning.title || 'A Quiet Wonder')}</h3>
      <p>${esc(meaning.text || 'A rare and lovely creature whose story is still unfolding.')}</p>
      ${tags.length ? `<div class="meaning-tags">${tags.map(tag => `<span>${esc(tag)}</span>`).join('')}</div>` : ''}
    </div>
    <p class="detail-prompt"><small>Your prompt</small>“${esc(spec.prompt || '')}”</p>
    <div class="detail-actions">
      ${actions}
      <span class="detail-stamp">No. ${pad2(num)}<br>${esc(formatDateLong(spec.createdAt))}</span>
    </div>`
}

function openEncyclopedia(specId = null) {
  if (specId && getSpec(specId)) {
    encySelectedId = specId
    if (encySearch) { encySearch = ''; if (el.encySearch) el.encySearch.value = '' }
  } else if (!getSpec(encySelectedId)) {
    encySelectedId = getJarSpec()?.id || state.specimens[state.specimens.length - 1]?.id || null
  }
  renderEncyclopedia()
  showModal('encyclopediaModal')
  if (el.encyDetail) el.encyDetail.scrollTop = 0
  sound.flip()
}

function selectEncyclopedia(id) {
  if (!getSpec(id)) return
  encySelectedId = id
  state.selectedId = id
  saveState()
  renderEncyclopedia()
  if (el.encyDetail) el.encyDetail.scrollTop = 0
  sound.flip()
  if (isPhoneLayout()) {
    setTimeout(() => {
      if (activeModal !== 'encyclopediaModal') return
      try { el.encyDetail.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' }) } catch { /* ignore */ }
    }, 60)
  }
}

function openCabinetModal() {
  renderCabinet()
  showModal('cabinetModal')
  sound.flip()
}

function goCreate() {
  setTab('create')
  focusPrompt()
}

/* ─────────────  Pinning, releasing, jarring  ───────────── */
function pinSpecimen(spec) {
  if (!spec || spec.pinned) return false
  const slot = firstEmptySlot()
  if (slot < 0) {
    sound.softError()
    toast('The cabinet is full', 'Release a pinned specimen from its Encyclopedia page to make room.', 'cabinet')
    return false
  }
  if (spec.jar) {
    spec.jar = false
    if (state.jarId === spec.id) state.jarId = null
  }
  spec.pinned = true
  spec.slot = slot
  state.slots[slot] = spec.id
  state.selectedId = spec.id
  saveState()
  renderAll()
  return true
}

function unpinSpecimen(spec) {
  if (!spec || !spec.pinned) return false
  const slot = spec.slot
  if (slot != null && state.slots[slot] === spec.id) state.slots[slot] = null
  spec.pinned = false
  spec.slot = null
  saveState()
  renderAll()
  return slot
}

function putSpecimenInJar(spec) {
  if (!spec || spec.pinned) return false
  for (const s of state.specimens) s.jar = false
  spec.jar = true
  state.jarId = spec.id
  state.selectedId = spec.id
  saveState()
  renderAll()
  return true
}

function renderAll(opts = {}) {
  renderStats()
  renderCabinet(opts.highlightSlot ?? null)
  renderJar()
  renderEncyclopedia()
}

/* ─────────────  Brewing + collecting  ───────────── */
const BREW_WORDS = ['Reading your words…', 'Mixing moonlight…', 'Shaping the wings…', 'Dusting the scales…', 'Catching it in glass…']
let brewWordTimer = null
let brewWordIndex = 0

function startBrewWords() {
  stopBrewWords()
  brewWordIndex = 0
  if (el.brewWord) el.brewWord.textContent = BREW_WORDS[0]
  brewWordTimer = setInterval(() => {
    brewWordIndex = (brewWordIndex + 1) % BREW_WORDS.length
    if (el.brewWord) el.brewWord.textContent = BREW_WORDS[brewWordIndex]
  }, 340)
}

function stopBrewWords() {
  if (brewWordTimer) { clearInterval(brewWordTimer); brewWordTimer = null }
}

async function bringToLife() {
  if (isBrewing || isCollecting) return
  if (!el.promptInput) return
  const prompt = el.promptInput.value.trim().replace(/\s+/g, ' ')
  if (prompt.length < 3) {
    nudge(el.promptCard)
    sound.softError()
    toast('Describe your butterfly first', 'A color, a mood, a pattern — a few words are plenty.', 'sparkles')
    el.promptInput.focus()
    return
  }

  isBrewing = true
  const seed = randomSeed()
  const known = state.specimens.flatMap(s => [s.name, s.latin])
  const parsed = parsePrompt(prompt, seed, known)
  const procedural = safeProceduralImage(parsed, 640) || 'assets/butterflies/morpho.webp'

  const spec = {
    id: uid('bf'), prompt, seed,
    name: parsed.name, latin: parsed.latin, group: parsed.group, shape: parsed.shape,
    traits: parsed.traits, meaning: parsed.meaning,
    image: procedural, source: 'procedural',
    pinned: false, slot: null, jar: true,
    createdAt: Date.now(), ai: { status: 'offline', jobId: null },
  }

  for (const s of state.specimens) s.jar = false
  state.specimens.push(spec)
  state.jarId = spec.id
  state.selectedId = spec.id
  state.createdCount = (state.createdCount || 0) + 1
  encySelectedId = spec.id
  saveState()

  if (el.createBtn) { el.createBtn.disabled = true; el.createBtn.classList.add('is-loading') }
  if (el.createBtnText) el.createBtnText.textContent = 'Shaping wings…'
  startBrewWords()
  renderJar()
  sound.create()

  if (isMobileLayout()) {
    try { el.jarStage.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' }) } catch { /* ignore */ }
  }
  fx.swirlAt(el.jar, { count: 28, colors: ['#ffe3a8', '#f7c46d', '#96edd0', '#ffffff'] })

  // Kick off the AI portrait right away; the jar shows the local painting meanwhile.
  if (studioOnline) {
    beginAiPortrait(spec)
  } else {
    checkStudioHealth().then(ok => {
      const live = getSpec(spec.id)
      if (ok && live && live.ai?.status === 'offline' && !live.starter) beginAiPortrait(live)
    })
  }

  await wait(prefersReduced() ? 420 : 1650)

  stopBrewWords()
  isBrewing = false
  if (el.createBtn) { el.createBtn.disabled = false; el.createBtn.classList.remove('is-loading') }
  if (el.createBtnText) el.createBtnText.textContent = 'Bring to Life'

  renderAll()
  sound.reveal()
  fx.burstAt(el.jar, { count: 34, colors: ['#ffe3a8', '#f7c46d', '#96edd0', '#ffffff'], power: 115, gravity: 26, life: 1.15, stars: 0.55 })
  toast(`New species: ${spec.name}`, 'Logged in the Encyclopedia — catch it in the jar to pin it in your cabinet.', 'sparkles')
}

function collectFromJar() {
  if (isBrewing || isCollecting) return
  const spec = getJarSpec()
  if (!spec) {
    toast('Your jar is empty', 'Describe a butterfly first and it will appear in glass.', 'sparkles')
    focusPrompt()
    return
  }
  if (spec.pinned) return
  const slot = firstEmptySlot()
  if (slot < 0) {
    sound.softError()
    nudge(el.cabPinned)
    toast('The cabinet is full', 'All 12 mounts are pinned. Open a pinned specimen’s page in the Encyclopedia and release it to make room.', 'cabinet')
    return
  }

  isCollecting = true
  sound.collect()
  if (el.collectBtn) el.collectBtn.disabled = true
  if (el.collectLabel) el.collectLabel.textContent = 'Fluttering to the cabinet…'
  if (el.jarState) { el.jarState.className = 'jar-state is-ai'; el.jarState.innerHTML = '<i></i>Fluttering to the cabinet…' }
  if (el.jarButterfly) el.jarButterfly.style.opacity = '0'
  fx.swirlAt(el.jar, { count: 18, colors: ['#ffe3a8', '#f7c46d', '#96edd0', '#ffffff'] })

  const slotEl = el.cabinetGrid?.querySelector(`.cab-slot[data-slot="${slot}"]`) || null
  fx.flyTo(spec.image, el.jar, slotEl, () => landCollected(spec.id, slot))
}

function landCollected(specId, preferredSlot) {
  isCollecting = false
  if (el.jarButterfly) el.jarButterfly.style.opacity = ''
  const spec = getSpec(specId)
  if (!spec || !spec.jar || spec.pinned) { renderAll(); return }

  let slot = (state.slots[preferredSlot] == null) ? preferredSlot : firstEmptySlot()
  if (slot < 0) { renderAll(); return }

  state.slots[slot] = spec.id
  spec.pinned = true
  spec.slot = slot
  spec.jar = false
  if (state.jarId === spec.id) state.jarId = null
  state.selectedId = spec.id
  saveState()
  renderAll({ highlightSlot: slot })

  const targetEl = el.cabinetGrid?.querySelector(`.cab-slot[data-slot="${slot}"]`)
  const rect = targetEl ? targetEl.getBoundingClientRect() : null
  const burstEl = rect && rect.width > 4 && rect.height > 4 ? targetEl : el.jar
  fx.burstAt(burstEl, { count: 34, colors: ['#ffe3a8', '#f7c46d', '#96edd0', '#ffffff'], power: 120, gravity: 28, life: 1.15, stars: 0.55 })

  const mounted = pinnedCount()
  toast(`${spec.name} pinned in the Cabinet`, `Mount No. ${slot + 1} · its meaning is safely kept in the Encyclopedia.`, 'pin')

  if (mounted >= SLOT_COUNT) {
    setTimeout(() => {
      fx.celebrate()
      toast('The Black Cabinet is complete!', 'Twelve specimens pinned. Release one from its page whenever you wish to make room.', 'sparkles')
    }, 620)
  }

  if (isMobileLayout()) {
    setTimeout(() => { if (!activeModal && !isBrewing) setTab('cabinet') }, 480)
  }
}

function surpriseMe() {
  if (isBrewing || isCollecting) return
  const current = el.promptInput?.value.trim() || ''
  const pool = SURPRISE_PROMPTS.filter(p => p !== current)
  const pick = pool[Math.floor(Math.random() * pool.length)] || SURPRISE_PROMPTS[0]
  setPrompt(pick)
  sound.click()
  fx.burstAt(el.surpriseBtn, { count: 10, power: 55, life: 0.6, size: 2, gravity: 12, colors: ['#ffe3a8', '#f7c46d', '#96edd0'], stars: 0.3 })
  bringToLife()
}

/* ─────────────  Sound toggle  ───────────── */
function syncSoundButton() {
  const on = state.sound !== false
  el.soundIcon?.setAttribute('href', on ? '#i-sound' : '#i-mute')
  if (el.soundToggle) {
    el.soundToggle.setAttribute('aria-label', on ? 'Mute sound' : 'Enable sound')
    el.soundToggle.setAttribute('title', on ? 'Sound on' : 'Sound off')
    el.soundToggle.setAttribute('aria-pressed', String(on))
  }
}

function toggleSound() {
  state.sound = !(state.sound !== false)
  sound.setEnabled(state.sound)
  syncSoundButton()
  saveState()
  if (state.sound) sound.click()
  toast(state.sound ? 'Sound on' : 'Sound off', state.sound ? 'Soft chimes and wing-flutters return.' : 'The atelier falls quiet.', state.sound ? 'sound' : 'mute')
}

/* ─────────────  Event handlers  ───────────── */
function onCabinetClick(e) {
  const slot = e.target.closest('.cab-slot')
  if (!slot) return
  const grid = slot.closest('.cabinet-grid')
  const fromModal = !!slot.closest('#cabinetModal')
  const id = slot.dataset.id
  const spec = id ? getSpec(id) : null
  if (spec) {
    if (fromModal) hideModal('cabinetModal', { noRestore: true })
    openEncyclopedia(spec.id)
  } else {
    if (fromModal) hideModal('cabinetModal', { noRestore: true })
    goCreate()
  }
  void grid
}

function onDetailAction(e) {
  const btn = e.target.closest('[data-action]')
  if (!btn || btn.disabled) return
  const action = btn.dataset.action
  const spec = getSpec(encySelectedId)
  switch (action) {
    case 'pin': {
      if (!spec) return
      if (pinSpecimen(spec)) {
        sound.collect()
        fx.burstAtPoint(window.innerWidth / 2, window.innerHeight * 0.44, { count: 24, colors: ['#ffe3a8', '#f7c46d', '#96edd0', '#ffffff'], power: 115, gravity: 40, life: 1.0, stars: 0.5 })
        toast(`${spec.name} pinned in the Cabinet`, `Mount No. ${(spec.slot ?? 0) + 1} · ${pinnedCount()} of 12 mounts filled.`, 'pin')
        if (pinnedCount() >= SLOT_COUNT) setTimeout(() => fx.celebrate(), 420)
      }
      break
    }
    case 'unpin': {
      if (!spec) return
      const slot = unpinSpecimen(spec)
      if (slot !== false) {
        sound.flip()
        toast(`Released from Mount No. ${(slot ?? 0) + 1}`, `${spec.name} remains logged in the Encyclopedia for as long as you keep it.`, 'check')
      }
      break
    }
    case 'view-cabinet': {
      hideModal('encyclopediaModal', { noRestore: true })
      openCabinetModal()
      break
    }
    case 'jar': {
      if (!spec) return
      hideModal('encyclopediaModal', { noRestore: true })
      if (putSpecimenInJar(spec)) {
        sound.flip()
        if (isMobileLayout()) setTab('create')
        toast(`${spec.name} is resting in the jar`, 'Admire its wings, read its page, or pin it to the cabinet.', 'sparkles')
        setTimeout(() => fx.swirlAt(el.jar, { count: 16 }), 90)
      }
      break
    }
    case 'go-create': {
      hideModal('encyclopediaModal', { noRestore: true })
      goCreate()
      break
    }
    case 'clear-search': {
      encySearch = ''
      if (el.encySearch) { el.encySearch.value = ''; el.encySearch.focus() }
      renderEncyclopedia()
      break
    }
    default:
      break
  }
}

function onGlobalKeydown(e) {
  if (e.key === 'Escape' && activeModal && !e.isComposing) {
    const closing = activeModal
    e.preventDefault()
    hideModal(closing, { focusPrompt: closing === 'helpModal' })
    sound.flip()
    return
  }
  if (e.key === 'Tab' && activeModal) { trapFocus(e); return }
  const tag = (e.target?.tagName || '').toLowerCase()
  const editing = tag === 'input' || tag === 'textarea' || e.target?.isContentEditable
  if (e.key === '/' && !editing && !activeModal && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault()
    focusPrompt()
  }
}

function wireEvents() {
  if (el.chips) {
    el.chips.addEventListener('click', e => {
      const chip = e.target.closest('.chip')
      if (!chip || isBrewing || isCollecting) return
      setPrompt(chip.dataset.prompt || '')
      sound.click()
      bringToLife()
    })
  }
  if (el.promptInput) {
    el.promptInput.addEventListener('input', updateCharCount)
    el.promptInput.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault()
        bringToLife()
      }
    })
  }
  el.surpriseBtn?.addEventListener('click', surpriseMe)
  el.createBtn?.addEventListener('click', bringToLife)
  el.collectBtn?.addEventListener('click', collectFromJar)
  el.emptyCreateBtn?.addEventListener('click', () => { sound.click(); focusPrompt() })
  el.bookPeek?.addEventListener('click', () => openEncyclopedia())
  el.jarBookBtn?.addEventListener('click', () => openEncyclopedia(getJarSpec()?.id || null))
  el.topBookBtn?.addEventListener('click', () => openEncyclopedia())
  el.expandCabinetBtn?.addEventListener('click', openCabinetModal)
  el.cabinetGrid?.addEventListener('click', onCabinetClick)
  el.cabinetGridLarge?.addEventListener('click', onCabinetClick)
  el.soundToggle?.addEventListener('click', toggleSound)
  el.helpBtn?.addEventListener('click', () => { showModal('helpModal'); sound.click() })

  document.addEventListener('click', e => {
    const closer = e.target.closest('[data-close]')
    if (!closer) return
    const id = MODAL_FOR_CLOSE[closer.dataset.close]
    if (!id) return
    hideModal(id, { focusPrompt: id === 'helpModal' })
    sound.flip()
  })

  el.encySearch?.addEventListener('input', () => {
    encySearch = el.encySearch.value || ''
    renderEncyclopedia()
  })
  el.encyList?.addEventListener('click', e => {
    const item = e.target.closest('.ency-item')
    if (item?.dataset.id) selectEncyclopedia(item.dataset.id)
  })
  el.encyDetail?.addEventListener('click', onDetailAction)

  el.mobileNav?.addEventListener('click', e => {
    const btn = e.target.closest('button[data-nav]')
    if (!btn) return
    const nav = btn.dataset.nav
    sound.click()
    if (nav === 'book') {
      openEncyclopedia(encySelectedId || getJarSpec()?.id || null)
      return
    }
    if (activeModal === 'encyclopediaModal') hideModal('encyclopediaModal', { noRestore: true })
    setTab(nav)
  })

  document.addEventListener('keydown', onGlobalKeydown)
  window.addEventListener('pointerdown', () => sound.unlock(), { once: true, passive: true })
  window.addEventListener('online', () => { checkStudioHealth() })
  if (motionQuery && motionQuery.addEventListener) motionQuery.addEventListener('change', () => fx.init())
}

/* ─────────────  Boot  ───────────── */
async function init() {
  renderChips()
  updateCharCount()
  syncSoundButton()
  renderAll()
  fx.init()
  wireEvents()
  syncNav()

  await checkStudioHealth()
  if (!studioOnline) {
    for (const spec of state.specimens) {
      if (spec.ai?.status === 'pending' && !spec.starter) {
        spec.ai.status = 'offline'
        spec.ai.jobId = null
      }
    }
  }
  resumePendingPortraits()
  renderAll()

  if (window.innerWidth > 1119) {
    try { el.promptInput.focus({ preventScroll: true }) } catch { /* ignore */ }
  }

  try {
    if (!sessionStorage.getItem('butterfly-world-welcomed')) {
      sessionStorage.setItem('butterfly-world-welcomed', '1')
      setTimeout(() => toast('Welcome to the Atelier', 'Describe a butterfly below and watch it take wing in the glass jar.', 'sparkles'), 900)
    }
  } catch { /* storage may be unavailable */ }
}

init()
