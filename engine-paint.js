/* Butterfly World — Prompt-to-Wing engine (local painter)
 * Paints a detailed, symmetrical butterfly specimen onto a transparent canvas.
 * Used as an instant preview while the live AI portrait studio renders, and as
 * the finished artwork whenever the studio is unavailable.
 */
import { COLORS, mulberry32 } from './engine-core.js'

function hexToRgb(hex) {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}
function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b)
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
function rgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r},${g},${b},${alpha})`
}
function shade(hex, amount) { return amount < 0 ? mix(hex, '#000000', -amount) : mix(hex, '#ffffff', amount) }
function colorFromName(name, fallback = '#1b1b24') { return COLORS[name]?.hex || fallback }

function wingPaths(shape) {
  const fore = new Path2D()
  const hind = new Path2D()
  if (shape === 'monarch') {
    fore.moveTo(14, -42)
    fore.bezierCurveTo(46, -112, 112, -196, 204, -244)
    fore.bezierCurveTo(246, -264, 292, -260, 306, -232)
    fore.bezierCurveTo(318, -202, 300, -160, 272, -126)
    fore.bezierCurveTo(250, -98, 236, -68, 218, -42)
    fore.bezierCurveTo(180, -26, 120, -8, 60, -2)
    fore.bezierCurveTo(38, -10, 24, -24, 14, -42)
    fore.closePath()
    hind.moveTo(16, 4)
    hind.bezierCurveTo(56, -6, 112, 2, 152, 24)
    hind.bezierCurveTo(190, 44, 210, 86, 200, 126)
    hind.bezierCurveTo(190, 168, 162, 194, 128, 212)
    hind.bezierCurveTo(98, 228, 68, 218, 48, 186)
    hind.bezierCurveTo(28, 154, 20, 108, 16, 64)
    hind.bezierCurveTo(14, 42, 14, 22, 16, 4)
    hind.closePath()
  } else if (shape === 'glasswing') {
    fore.moveTo(14, -40)
    fore.bezierCurveTo(52, -120, 128, -196, 218, -228)
    fore.bezierCurveTo(250, -240, 286, -230, 296, -202)
    fore.bezierCurveTo(304, -176, 288, -146, 268, -118)
    fore.bezierCurveTo(248, -88, 232, -58, 210, -34)
    fore.bezierCurveTo(176, -20, 118, -6, 58, -2)
    fore.bezierCurveTo(38, -10, 22, -24, 14, -40)
    fore.closePath()
    hind.moveTo(16, 2)
    hind.bezierCurveTo(64, -8, 124, 0, 170, 24)
    hind.bezierCurveTo(206, 44, 224, 82, 214, 122)
    hind.bezierCurveTo(206, 156, 180, 184, 148, 202)
    hind.bezierCurveTo(116, 218, 80, 208, 58, 178)
    hind.bezierCurveTo(36, 148, 24, 100, 18, 60)
    hind.bezierCurveTo(14, 38, 12, 18, 16, 2)
    hind.closePath()
  } else {
    const wide = shape === 'owl' ? 1.035 : shape === 'swallowtail' ? 1.01 : 1
    fore.moveTo(14, -46)
    fore.bezierCurveTo(48, -128, 120, -210, 214, -252)
    fore.bezierCurveTo(254, -270, 304 * wide, -262, 318 * wide, -228)
    fore.bezierCurveTo(329 * wide, -200, 310 * wide, -168, 288, -138)
    fore.bezierCurveTo(266, -108, 250, -76, 228, -48)
    fore.bezierCurveTo(190, -28, 124, -8, 62, -2)
    fore.bezierCurveTo(40, -10, 24, -26, 14, -46)
    fore.closePath()
    hind.moveTo(16, 2)
    hind.bezierCurveTo(70, -10, 140, -2, 190, 24)
    hind.bezierCurveTo(230, 46, 258 * wide, 88, 248 * wide, 132)
    hind.bezierCurveTo(240, 170, 212 * wide, 204, 172, 226)
    hind.bezierCurveTo(132, 248, 86, 238, 58, 200)
    hind.bezierCurveTo(34, 168, 24, 118, 18, 70)
    hind.bezierCurveTo(14, 44, 12, 20, 16, 2)
    hind.closePath()
    if (shape === 'swallowtail') {
      hind.moveTo(190, 198)
      hind.bezierCurveTo(210, 224, 224, 262, 216, 306)
      hind.bezierCurveTo(204, 284, 186, 262, 162, 240)
      hind.closePath()
    }
  }
  return { fore, hind }
}

export function drawButterfly(ctx, traits, size = 768) {
  const P = COLORS[traits.primary] || COLORS.blue
  const S = COLORS[traits.secondary] || COLORS.white
  const A = COLORS[traits.accent] || COLORS.gold
  const E = COLORS[traits.edgeFamily] || COLORS.black
  const rand = mulberry32(((traits.seed || 1) ^ 0x9e3779b9) >>> 0)
  const { fore, hind } = wingPaths(traits.shape)
  const cx = size / 2, cy = size * 0.475, k = size / 768

  const primary = P.hex, secondary = S.hex, accent = A.hex
  const edge = E.hex
  const glass = traits.shape === 'glasswing'
  const darkInk = '#12111a'

  const paintSpecks = (clipPath, region, count, colors, rMin, rMax) => {
    for (let i = 0; i < count; i++) {
      const x = region.x + rand() * region.w
      const y = region.y + rand() * region.h
      const r = (rMin + rand() * (rMax - rMin)) * k
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)]
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
      if (rand() > 0.6) {
        ctx.fillStyle = 'rgba(255,255,255,.35)'
        ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, Math.PI * 2); ctx.fill()
      }
    }
  }

  const line = (x1, y1, c1x, c1y, x2, y2, width, color) => {
    ctx.strokeStyle = color; ctx.lineWidth = width * k; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(c1x, c1y, x2, y2); ctx.stroke()
  }

  const wingGradient = (x0, y0, x1, y1, base = primary) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, glass ? rgba(base, .32) : shade(base, -.32))
    g.addColorStop(0.38, glass ? rgba(base, .46) : base)
    g.addColorStop(0.74, glass ? rgba(mix(base, accent, .35), .42) : mix(base, secondary, .38))
    g.addColorStop(1, glass ? rgba(mix(base, accent, .6), .5) : mix(base, secondary, .72))
    return g
  }

  const drawSide = () => {
    // --- HINDWING ---
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,.42)'; ctx.shadowBlur = 26 * k; ctx.shadowOffsetY = 12 * k; ctx.shadowOffsetX = 4 * k
    ctx.fillStyle = wingGradient(24, 20, 238, 220)
    ctx.fill(hind)
    ctx.restore()

    ctx.save(); ctx.clip(hind)
    if (!glass) {
      const rg = ctx.createRadialGradient(90, 50, 10, 140, 120, 190)
      rg.addColorStop(0, rgba(shade(primary, .22), .55))
      rg.addColorStop(.55, 'rgba(255,255,255,0)')
      rg.addColorStop(1, rgba(shade(secondary, -.25), .38))
      ctx.fillStyle = rg; ctx.fillRect(0, -40, 300, 330)
    }
    drawPatterns('hind')
    ctx.restore()

    ctx.save()
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    ctx.strokeStyle = glass ? rgba(edge, .78) : edge
    ctx.lineWidth = (glass ? 5 : traits.shape === 'monarch' ? 17 : 14) * k
    ctx.stroke(hind)
    if (traits.patterns.includes('flame') || traits.patterns.includes('speckles') || traits.patterns.includes('veins')) {
      ctx.strokeStyle = rgba(mix(accent, '#ffffff', .18), .62); ctx.lineWidth = 2.2 * k
      ctx.stroke(hind)
    }
    ctx.restore()

    // --- FOREWING ---
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,.42)'; ctx.shadowBlur = 26 * k; ctx.shadowOffsetY = 12 * k; ctx.shadowOffsetX = 4 * k
    ctx.fillStyle = wingGradient(20, -40, 300, -235)
    ctx.fill(fore)
    ctx.restore()

    ctx.save(); ctx.clip(fore)
    const rg2 = ctx.createRadialGradient(100, -80, 8, 170, -130, 230)
    rg2.addColorStop(0, rgba(shade(primary, .28), .6))
    rg2.addColorStop(.5, 'rgba(255,255,255,0)')
    rg2.addColorStop(1, rgba(shade(secondary, -.2), .42))
    ctx.fillStyle = rg2; ctx.fillRect(0, -300, 360, 340)
    drawPatterns('fore')
    ctx.restore()

    ctx.save()
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    ctx.strokeStyle = glass ? rgba(edge, .78) : edge
    ctx.lineWidth = (glass ? 5.5 : traits.shape === 'monarch' ? 20 : 15) * k
    ctx.stroke(fore)
    if (traits.patterns.includes('speckles') || traits.patterns.includes('flame') || traits.patterns.includes('veins')) {
      ctx.strokeStyle = rgba(mix(accent, '#ffffff', .18), .58); ctx.lineWidth = 2.2 * k
      ctx.stroke(fore)
    }
    ctx.restore()

    function drawPatterns(which) {
      const isFore = which === 'fore'
      const pats = traits.patterns
      const warmAccent = accent
      // Subtle scale texture on every wing
      for (let i = 0; i < 150; i++) {
        const x = isFore ? 20 + rand() * 290 : 18 + rand() * 235
        const y = isFore ? -260 + rand() * 250 : -10 + rand() * 250
        ctx.fillStyle = rand() > .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.08)'
        ctx.beginPath(); ctx.ellipse(x, y, (1 + rand() * 2.4) * k, (0.6 + rand() * 1.2) * k, rand() * 3, 0, Math.PI * 2); ctx.fill()
      }

      if (pats.includes('marble')) {
        for (let i = 0; i < 16; i++) {
          const x = isFore ? 30 + rand() * 260 : 20 + rand() * 220
          const y = isFore ? -255 + rand() * 230 : 10 + rand() * 220
          const rr = (16 + rand() * 42) * k
          const col = [secondary, accent, mix(primary, '#ffffff', .3)][Math.floor(rand() * 3)]
          ctx.save(); ctx.shadowBlur = 16 * k; ctx.shadowColor = rgba(col, .75)
          ctx.fillStyle = rgba(col, .3 + rand() * .25)
          ctx.beginPath(); ctx.ellipse(x, y, rr, rr * (.45 + rand() * .5), rand() * 3.14, 0, Math.PI * 2); ctx.fill(); ctx.restore()
        }
        for (let i = 0; i < 5; i++) {
          const x = (isFore ? 40 : 28) + rand() * 90, y = (isFore ? -200 : 20) + rand() * 60
          line(x, y, x + 80, y + rand() * 50 - 100, x + (isFore ? 150 : 120), y + rand() * 180 - 90, 2.2, rgba(mix(accent, '#ffffff', .35), .26))
        }
      }

      if (pats.includes('flame')) {
        const roots = isFore ? [[34, -44], [34, -44], [34, -44]] : [[28, 22], [28, 22]]
        const tips = isFore ? [[298, -212], [258, -130], [206, -38]] : [[238, 90], [206, 186], [120, 232]]
        for (let t = 0; t < tips.length; t++) {
          const [rx, ry] = roots[t % roots.length], [tx, ty] = tips[t]
          const nx = -(ty - ry), ny = tx - rx, len = Math.hypot(nx, ny) || 1
          const w = (isFore ? 26 : 30) * k
          const mx = rx + (tx - rx) * .58, my = ry + (ty - ry) * .58
          ctx.fillStyle = rgba(t % 2 ? warmAccent : secondary, .55)
          ctx.beginPath(); ctx.moveTo(rx, ry)
          ctx.quadraticCurveTo(mx + nx / len * w, my + ny / len * w, tx, ty)
          ctx.quadraticCurveTo(mx - nx / len * w, my - ny / len * w, rx, ry)
          ctx.fill()
        }
      }

      if (pats.includes('bands')) {
        const bands = isFore
          ? [[118, -244, 150, -138, 104, -16, 26, secondary], [196, -258, 228, -150, 188, -26, 20, warmAccent], [258, -244, 280, -170, 252, -86, 12, darkInk]]
          : [[130, 6, 104, 102, 134, 208, 24, secondary], [204, 40, 188, 130, 202, 188, 17, warmAccent], [66, 46, 54, 112, 78, 180, 12, darkInk]]
        for (const [sx, sy, qx, qy, ex, ey, w, col] of bands) {
          ctx.strokeStyle = rgba(col, col === darkInk ? .45 : .72); ctx.lineWidth = w * k; ctx.lineCap = 'butt'
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(qx, qy, ex, ey); ctx.stroke()
          ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1.5 * k; ctx.stroke()
        }
      }

      if (pats.includes('eyespot')) {
        const spots = isFore
          ? [{ x: 244, y: -142, r: 30 }, { x: 196, y: -64, r: 13 }]
          : [{ x: 164, y: 128, r: 54 }, { x: 96, y: 62, r: 16 }]
        for (const s of spots) {
          const rings = [[1, darkInk], [.8, warmAccent], [.6, secondary === darkInk ? primary : mix(primary, '#ffffff', .18)], [.36, darkInk], [.17, '#f8f4e8']]
          for (const [f, col] of rings) {
            ctx.fillStyle = col; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * f * k, 0, Math.PI * 2); ctx.fill()
          }
          ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(s.x - s.r * .32 * k, s.y - s.r * .34 * k, s.r * .13 * k, 0, Math.PI * 2); ctx.fill()
          ctx.strokeStyle = rgba(mix(warmAccent, '#ffffff', .5), .6); ctx.lineWidth = 2 * k
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 1.06 * k, 0, Math.PI * 2); ctx.stroke()
        }
      }

      if (pats.includes('spots')) {
        const n = isFore ? 9 : 10
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1)
          let x, y
          if (isFore) { x = 104 + t * 178 + (rand() - .5) * 24; y = -226 + t * 146 + (rand() - .5) * 30 + Math.sin(t * 3.1) * 36 }
          else { x = 58 + Math.sin(t * 2.8) * 132 + (rand() - .5) * 26; y = 34 + t * 170 + (rand() - .5) * 20 }
          const r = (isFore ? 8.5 : 10.5) * k * (0.65 + rand() * .65)
          ctx.fillStyle = rand() > .3 ? warmAccent : '#f5f0e5'
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
          ctx.strokeStyle = 'rgba(10,10,16,.42)'; ctx.lineWidth = 2.4 * k; ctx.stroke()
          ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(x - r * .28, y - r * .3, r * .26, 0, Math.PI * 2); ctx.fill()
        }
      }

      if (pats.includes('speckles')) {
        const count = isFore ? 58 : 62
        for (let i = 0; i < count; i++) {
          const x = isFore ? 28 + rand() * 278 : 20 + rand() * 228
          const y = isFore ? -266 + rand() * 252 : -4 + rand() * 240
          const r = (1.1 + Math.pow(rand(), 2) * 5.6) * k
          ctx.fillStyle = rand() > .25 ? warmAccent : '#fff9e8'
          ctx.globalAlpha = .5 + rand() * .5
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
          if (r > 4 * k && rand() > .45) {
            ctx.strokeStyle = rgba('#ffffff', .55); ctx.lineWidth = 1.2 * k
            ctx.beginPath(); ctx.moveTo(x - r * 2, y); ctx.lineTo(x + r * 2, y); ctx.moveTo(x, y - r * 2); ctx.lineTo(x, y + r * 2); ctx.stroke()
          }
        }
        ctx.globalAlpha = 1
      }

      // Structural veins — stronger when requested or on glasswings.
      const showVeins = pats.includes('veins') || glass || traits.shimmer || traits.shape === 'morpho'
      if (showVeins) {
        const strong = pats.includes('veins') || glass
        const vcol = strong ? rgba(mix(warmAccent, darkInk, .28), .8) : 'rgba(9,10,18,.34)'
        const pts = isFore
          ? [[302, -196], [282, -144], [254, -98], [224, -54], [172, -24], [112, -8], [64, 0]]
          : [[236, 82], [244, 126], [214, 180], [160, 220], [96, 226], [52, 180], [26, 98]]
        for (let i = 0; i < pts.length; i++) {
          const [tx, ty] = pts[i]
          const rx = isFore ? 24 : 22, ry = isFore ? -38 : 12
          const mx = rx + (tx - rx) * .52 + (isFore ? 10 : -10), my = ry + (ty - ry) * .52 + (isFore ? 10 : -8)
          ctx.strokeStyle = vcol; ctx.lineWidth = (strong ? 2.7 : 1.9) * k; ctx.lineCap = 'round'
          ctx.beginPath(); ctx.moveTo(rx, ry); ctx.quadraticCurveTo(mx, my, tx, ty); ctx.stroke()
          ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 1 * k
          ctx.beginPath(); ctx.moveTo(rx, ry - 1.4); ctx.quadraticCurveTo(mx, my - 1.4, tx, ty - 1.4); ctx.stroke()
          if (strong && i < pts.length - 1) {
            const [nx, ny] = pts[i + 1]
            ctx.strokeStyle = rgba(warmAccent, .45); ctx.lineWidth = 1.8 * k
            ctx.beginPath(); ctx.moveTo(mx, my); ctx.quadraticCurveTo((mx + tx + nx) / 2, (my + ty + ny) / 2 - (isFore ? 14 : -10), (tx + nx) / 2, (ty + ny) / 2); ctx.stroke()
          }
        }
        // cross veins
        for (let i = 0; i < 3; i++) {
          const t = .32 + i * .19
          ctx.strokeStyle = rgba(strong ? warmAccent : darkInk, strong ? .5 : .22); ctx.lineWidth = (strong ? 2 : 1.5) * k
          ctx.beginPath()
          if (isFore) { ctx.moveTo(46 + t * 186, -128 + t * 46); ctx.quadraticCurveTo(116 + t * 130, -64 + t * 12, 164 + t * 98, -182 + t * 92) }
          else { ctx.moveTo(40 + t * 120, 48 + t * 12); ctx.quadraticCurveTo(130 + t * 70, 92 + t * 10, 118 + t * 66, 20 + t * 148) }
          ctx.stroke()
        }
      }

      if (glass) {
        // Faceted crystal panels and pearly sheen
        for (let i = 0; i < 8; i++) {
          const x = isFore ? 40 + rand() * 230 : 30 + rand() * 180
          const y = isFore ? -230 + rand() * 200 : 20 + rand() * 190
          const s = (20 + rand() * 36) * k
          ctx.fillStyle = rand() > .5 ? 'rgba(255,255,255,.14)' : rgba(accent, .15)
          ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.lineWidth = 1.3 * k
          ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * .8, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * .7, y); ctx.closePath(); ctx.fill(); ctx.stroke()
        }
      }
    }
  }

  // Composite both wings around the body axis.
  ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k)
  ctx.save(); ctx.scale(-1, 1); drawSide(); ctx.restore()
  drawSide()

  // Iridescent sheen sweep across the whole insect.
  ctx.save(); ctx.globalCompositeOperation = 'screen'
  const sweep = ctx.createLinearGradient(-260, -250, 220, 190)
  sweep.addColorStop(0, 'rgba(255,255,255,0)')
  sweep.addColorStop(.32, rgba(mix(primary, '#ffffff', .45), traits.shimmer ? .22 : .1))
  sweep.addColorStop(.46, 'rgba(255,255,255,.02)')
  sweep.addColorStop(.62, rgba(mix(accent, '#ffffff', .35), traits.shimmer ? .16 : .06))
  sweep.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = sweep
  ctx.beginPath(); ctx.ellipse(0, -10, 325, 280, 0, 0, Math.PI * 2); ctx.fill()
  ctx.restore()

  if (traits.magic || traits.glow) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'
    const r = mulberry32(((traits.seed || 1) * 7 + 13) >>> 0)
    for (let i = 0; i < 16; i++) {
      const x = (r() - .5) * 590, y = (r() - .5) * 490
      const rr = (1.2 + r() * 2.8)
      ctx.fillStyle = rgba(mix(accent, '#ffffff', .45), .5 + r() * .45)
      ctx.shadowBlur = 10; ctx.shadowColor = accent
      ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
  }

  // --- BODY, HEAD, ANTENNAE — painted last, on top of the wing roots ---
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 7

  // abdomen
  const ab = ctx.createLinearGradient(-12, 0, 14, 0)
  ab.addColorStop(0, shade(darkInk, -.15)); ab.addColorStop(.48, mix(darkInk, primary, .2)); ab.addColorStop(.72, shade(darkInk, .2)); ab.addColorStop(1, darkInk)
  ctx.fillStyle = ab
  ctx.beginPath(); ctx.moveTo(-10, 12); ctx.bezierCurveTo(-14, 48, -7, 98, 0, 118); ctx.bezierCurveTo(7, 98, 14, 48, 10, 12); ctx.closePath(); ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.6
  for (let y = 34; y <= 100; y += 12) { ctx.beginPath(); ctx.moveTo(-8 + Math.abs(y - 64) * .02, y); ctx.quadraticCurveTo(0, y + 3.5, 8 - Math.abs(y - 64) * .02, y); ctx.stroke() }
  ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-3, 24); ctx.quadraticCurveTo(-5, 66, -1, 106); ctx.stroke()

  // thorax
  const th = ctx.createRadialGradient(-5, -22, 2, 0, -12, 28)
  th.addColorStop(0, mix(darkInk, mix(primary, accent, .3), .38)); th.addColorStop(.6, darkInk); th.addColorStop(1, shade(darkInk, -.1))
  ctx.fillStyle = th; ctx.beginPath(); ctx.ellipse(0, -12, 17, 28, 0, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = rgba(mix(primary, '#ffffff', .4), .22); ctx.lineWidth = 1.2
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 8, -12 + Math.sin(a) * 16); ctx.lineTo(Math.cos(a) * 15, -12 + Math.sin(a) * 24); ctx.stroke() }

  // head + eyes
  ctx.fillStyle = darkInk; ctx.beginPath(); ctx.arc(0, -49, 13, 0, Math.PI * 2); ctx.fill()
  for (const sx of [-1, 1]) {
    ctx.fillStyle = shade(accent, -.25); ctx.beginPath(); ctx.ellipse(sx * 8, -51, 4, 5.2, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(sx * 8 - 1.2, -52.6, 1.2, 0, Math.PI * 2); ctx.fill()
  }
  // curled proboscis
  ctx.strokeStyle = 'rgba(30,26,28,.85)'; ctx.lineWidth = 1.7; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(0, -40); ctx.quadraticCurveTo(3, -26, -5, -27); ctx.quadraticCurveTo(-11, -29, -6, -34); ctx.stroke()

  // antennae
  for (const sx of [-1, 1]) {
    ctx.strokeStyle = darkInk; ctx.lineWidth = 2.9; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(sx * 5, -59); ctx.bezierCurveTo(sx * 18, -94, sx * 38, -120, sx * 62, -132); ctx.stroke()
    if (traits.feathery) {
      ctx.strokeStyle = rgba(mix(darkInk, primary, .3), .85)
      for (let i = 0; i <= 12; i++) {
        const t = i / 12
        const bx = sx * (5 + 57 * t * t + 16 * t), by = -59 - 73 * t
        ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + sx * 9 * (1 - t * .4), by - 8); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - sx * 4 * (1 - t * .4), by + 2); ctx.stroke()
      }
    }
    // clubbed tip
    ctx.fillStyle = darkInk; ctx.beginPath(); ctx.ellipse(sx * 65, -134, 4.2, 8.5, sx * -0.55, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = rgba(accent, .5); ctx.beginPath(); ctx.arc(sx * 64, -136, 1.5, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()

  ctx.restore()
  return ctx
}

export function renderButterfly(traits, size = 768, seed = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = size; canvas.height = size
  const ctx = canvas.getContext('2d')
  const t = { ...traits, seed: (traits.seed || 1) ^ ((seed * 2654435761) >>> 0) }
  drawButterfly(ctx, t, size)
  return canvas.toDataURL('image/webp', 0.9)
}
