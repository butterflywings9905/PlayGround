/* Turns a studio-generated PNG into a cropped, transparent, compact keepsake. */

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('The painted image could not be loaded.'))
    img.src = src
  })
}

function clamp255(v) { return v < 0 ? 0 : v > 255 ? 255 : v | 0 }

export async function processStudioImage(url, { outSize = 640, tolerance = 66 } = {}) {
  const img = await loadImage(url)
  const work = 840
  const canvas = document.createElement('canvas')
  canvas.width = work; canvas.height = work
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
  // Preserve aspect fit inside the square (studio images are square).
  const scale = Math.min(work / img.naturalWidth, work / img.naturalHeight)
  const dw = Math.round(img.naturalWidth * scale), dh = Math.round(img.naturalHeight * scale)
  ctx.clearRect(0, 0, work, work)
  ctx.drawImage(img, (work - dw) / 2, (work - dh) / 2, dw, dh)

  const image = ctx.getImageData(0, 0, work, work)
  const d = image.data
  const n = work * work

  // Estimate the studio backdrop from border samples (handles white or tinted paper).
  let sr = 0, sg = 0, sb = 0, count = 0
  const step = Math.max(2, Math.floor(work / 24))
  for (let i = 0; i < work; i += step) {
    for (const [x, y] of [[i, 1], [i, work - 2], [1, i], [work - 2, i], [i, 8], [8, i], [i, work - 9], [work - 9, i]]) {
      const p = (y * work + x) * 4
      sr += d[p]; sg += d[p + 1]; sb += d[p + 2]; count++
    }
  }
  const br = sr / count, bg = sg / count, bb = sb / count
  const tol2 = tolerance * tolerance

  const isBackdrop = (p) => {
    const dr = d[p] - br, dg = d[p + 1] - bg, db = d[p + 2] - bb
    return (dr * dr + dg * dg + db * db) < tol2
  }
  const mask = new Uint8Array(n) // 1 = backdrop
  const queue = new Int32Array(n)
  let head = 0, tail = 0
  const push = (idx) => {
    if (mask[idx]) return
    if (!isBackdrop(idx * 4)) return
    mask[idx] = 1; queue[tail++] = idx
  }
  for (let x = 0; x < work; x++) { push(x); push((work - 1) * work + x) }
  for (let y = 0; y < work; y++) { push(y * work); push(y * work + work - 1) }
  while (head < tail) {
    const idx = queue[head++]
    const x = idx % work, y = (idx / work) | 0
    if (x > 0) push(idx - 1)
    if (x < work - 1) push(idx + 1)
    if (y > 0) push(idx - work)
    if (y < work - 1) push(idx + work)
  }

  // Anything outside the silhouette that merely touched the border is cleared too.
  for (let i = 0; i < n; i++) if (mask[i]) { const p = i * 4; d[p + 3] = 0 }

  // Decontaminate the fringe: recover wing colour from the old backdrop mix.
  const soft = (idx) => {
    const x = idx % work, y = (idx / work) | 0
    const p = idx * 4
    if (d[p + 3] === 0) return false
    return (x > 0 && mask[idx - 1]) || (x < work - 1 && mask[idx + 1]) || (y > 0 && mask[idx - work]) || (y < work - 1 && mask[idx + work])
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let idx = 0; idx < n; idx++) {
      if (!soft(idx)) continue
      const p = idx * 4
      const r = d[p], g = d[p + 1], b = d[p + 2]
      const dist = Math.sqrt((r - br) ** 2 + (g - bg) ** 2 + (b - bb) ** 2)
      const a = Math.max(0, Math.min(1, (dist - tolerance * 0.55) / (tolerance * 0.72)))
      if (pass === 0 && a < 0.98) {
        if (a > 0.04) {
          d[p] = clamp255((r - (1 - a) * br) / a)
          d[p + 1] = clamp255((g - (1 - a) * bg) / a)
          d[p + 2] = clamp255((b - (1 - a) * bb) / a)
        }
        d[p + 3] = Math.min(d[p + 3], Math.round(a * 255))
        if (a <= 0.04) { d[p + 3] = 0; mask[idx] = 1 }
      }
    }
  }
  // Drop barely-visible detached haze so the mount stays clean.
  for (let i = 0; i < n; i++) { const p = i * 4; if (d[p + 3] < 22) d[p + 3] = 0 }

  ctx.putImageData(image, 0, 0)

  // Tight crop + breathing room, then a square hero portrait.
  let minX = work, minY = work, maxX = -1, maxY = -1
  for (let y = 0; y < work; y++) {
    for (let x = 0; x < work; x++) {
      if (d[(y * work + x) * 4 + 3] > 30) {
        if (x < minX) minX = x; if (x > maxX) maxX = x
        if (y < minY) minY = y; if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < minX || maxY < minY) throw new Error('No butterfly was found in the painted image.')
  const bw = maxX - minX + 1, bh = maxY - minY + 1
  const pad = 0.055
  const side = Math.round(Math.max(bw, bh) * (1 + pad * 2))
  const out = document.createElement('canvas')
  out.width = outSize; out.height = outSize
  const octx = out.getContext('2d')
  octx.imageSmoothingEnabled = true; octx.imageSmoothingQuality = 'high'
  // draw the cropped subject from the working canvas, scaled to fit
  const sourceSide = Math.min(Math.max(side, 1), Math.max(work, side))
  // Instead of extending beyond the working canvas, center the crop inside an offscreen square.
  const temp = document.createElement('canvas')
  temp.width = side; temp.height = side
  const tctx = temp.getContext('2d')
  tctx.imageSmoothingEnabled = true; tctx.imageSmoothingQuality = 'high'
  tctx.drawImage(canvas, minX, minY, bw, bh, (side - bw) / 2, (side - bh) / 2, bw, bh)
  octx.drawImage(temp, 0, 0, side, side, 0, 0, outSize, outSize)
  return out.toDataURL('image/webp', 0.9)
}

export function dataUrlToImage(dataUrl) {
  return loadImage(dataUrl)
}
