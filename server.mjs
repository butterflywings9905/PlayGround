#!/usr/bin/env node
/* Butterfly World — static server + live AI portrait studio proxy */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)))
const PORT = Number(process.env.PORT || 3000)
const API = (process.env.BUTTERFLY_AI_BASE || 'https://models.ondev.store').replace(/\/$/, '')
const ID_RE = /^[a-f0-9]{32}$/i

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8',
}

const startedAt = Date.now()
const rate = new Map()

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Cache-Control': 'no-store', ...headers })
  res.end(body)
}
function sendJson(res, status, data) {
  send(res, status, JSON.stringify(data), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
}
async function readJson(req, limit = 16 * 1024) {
  const chunks = []; let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw Object.assign(new Error('Payload too large'), { status: 413 })
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') }
  catch { throw Object.assign(new Error('Invalid JSON'), { status: 400 }) }
}
function clientIp(req) { return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'local' }

async function upstreamJson(path, options = {}) {
  const response = await fetch(API + path, { ...options, signal: AbortSignal.timeout(options.timeout || 22000) })
  const text = await response.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { /* non-JSON upstream */ }
  if (!response.ok) {
    const err = new Error(data?.error?.message || `Upstream returned ${response.status}`)
    err.status = response.status
    err.code = data?.error?.code || 'upstream_error'
    throw err
  }
  return data
}

async function handleApi(req, res, url) {
  const path = url.pathname
  if (path === '/api/health') return sendJson(res, 200, { ok: true, service: 'butterfly-world', uptime: Math.round((Date.now() - startedAt) / 1000), studio: true })
  if (path === '/api/models' && req.method === 'GET') {
    try {
      const models = await upstreamJson('/v1/models', { timeout: 12000 })
      return sendJson(res, 200, { models })
    } catch (error) { return sendJson(res, 502, { error: { code: 'studio_unreachable', message: error.message } }) }
  }
  if (path === '/api/generate' && req.method === 'POST') {
    // Gentle per-client limit: enough for rapid play, hostile to runaway loops.
    const ip = clientIp(req), now = Date.now()
    const recent = (rate.get(ip) || []).filter(t => now - t < 60000)
    if (recent.length >= 18) return sendJson(res, 429, { error: { code: 'rate_limited', message: 'The studio needs a short breather. Try again in a moment.' } })
    let body
    try { body = await readJson(req) } catch (error) { return sendJson(res, error.status || 400, { error: { code: 'bad_request', message: error.message } }) }
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 2400) : ''
    if (prompt.length < 3) return sendJson(res, 400, { error: { code: 'invalid_prompt', message: 'Describe the butterfly first.' } })
    try {
      const form = new FormData()
      form.append('prompt', prompt)
      form.append('aspect', '1:1')
      if (Number.isFinite(body.seed)) form.append('seed', String(Math.abs(Math.trunc(body.seed)) % 2147483647))
      const data = await upstreamJson('/v1/text-to-image', { method: 'POST', body: form, timeout: 25000 })
      recent.push(now); rate.set(ip, recent)
      return sendJson(res, 202, { id: data.id, status: data.status || 'queued', seed: data.seed, created_at: data.created_at })
    } catch (error) {
      return sendJson(res, error.status && error.status < 500 ? error.status : 502, { error: { code: error.code || 'studio_unreachable', message: error.message || 'The studio is resting.' } })
    }
  }
  let m = path.match(/^\/api\/generate\/([a-f0-9]{32})$/i)
  if (m && req.method === 'GET') {
    try {
      const data = await upstreamJson(`/v1/text-to-image/${m[1]}`, { timeout: 14000 })
      return sendJson(res, 200, { id: data.id, status: data.status, seed: data.seed, error: data.error || null })
    } catch (error) {
      return sendJson(res, error.status === 404 ? 404 : 502, { error: { code: error.code || 'studio_unreachable', message: error.message || 'The studio is resting.' } })
    }
  }
  m = path.match(/^\/api\/image\/([a-f0-9]{32})$/i)
  if (m && (req.method === 'GET' || req.method === 'HEAD')) {
    try {
      const response = await fetch(`${API}/v1/text-to-image/${m[1]}/image.png`, { signal: AbortSignal.timeout(45000) })
      if (!response.ok) return sendJson(res, response.status === 404 ? 404 : 502, { error: { code: 'image_unavailable', message: `Image returned ${response.status}` } })
      const buffer = Buffer.from(await response.arrayBuffer())
      return send(res, 200, req.method === 'HEAD' ? undefined : buffer, { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' })
    } catch (error) {
      return sendJson(res, 502, { error: { code: 'image_unavailable', message: error.message } })
    }
  }
  return sendJson(res, 404, { error: { code: 'not_found', message: 'Unknown API route.' } })
}

async function handleStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method Not Allowed', { 'Content-Type': 'text/plain' })
  let rel
  try { rel = decodeURIComponent(url.pathname) } catch { return send(res, 400, 'Bad Request', { 'Content-Type': 'text/plain' }) }
  if (rel.endsWith('/')) rel += 'index.html'
  const target = resolve(join(ROOT, normalize(rel)))
  if (target !== ROOT && !target.startsWith(ROOT + '/')) return send(res, 403, 'Forbidden', { 'Content-Type': 'text/plain' })
  const base = target.split('/').pop() || ''
  if (base.startsWith('.') || base === 'server.mjs' || base === 'start.sh' || base === 'capture.sh') return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' })
  try {
    let info = await stat(target)
    let file = target
    if (info.isDirectory()) { file = join(target, 'index.html'); info = await stat(file) }
    const ext = extname(file).toLowerCase()
    const isHtml = ext === '.html'
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': /\.(?:html|css|js|mjs|webmanifest)$/.test(ext) ? 'no-store' : 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    })
    if (req.method === 'HEAD') return res.end()
    createReadStream(file).pipe(res)
  } catch {
    send(res, 404, 'Not found', { 'Content-Type': 'text/plain' })
  }
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url)
    return await handleStatic(req, res, url)
  } catch (error) {
    console.error('[butterfly-world] request error', error)
    if (!res.headersSent) sendJson(res, 500, { error: { code: 'server_error', message: 'Something fluttered off course.' } })
    else res.end()
  }
})
server.keepAliveTimeout = 70000
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Butterfly World is flying at http://localhost:${PORT}`)
})
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(() => process.exit(0)))
