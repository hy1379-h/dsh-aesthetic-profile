/**
 * routes.js — 面板用的 HTTP 路由与媒体文件服务。
 */
import { Readable } from 'node:stream'
import { Transform } from 'node:stream'
import { createReadStream } from 'node:fs'
import { createWriteStream } from 'node:fs'
import { extname } from 'node:path'
import { join } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { randomUUID } from 'node:crypto'
import { rename } from 'node:fs/promises'
import { rm } from 'node:fs/promises'
import { stat } from 'node:fs/promises'
import { writeFile } from 'node:fs/promises'
import { API_PREFIX, nowIso, clip, clamp, categoryKey, stripExtension, safeMediaPath } from './util.js'
import { VIDEO_EXT, sniffImage, guessLinkKind, imageExt, videoExtFor, readHead, parseRange, downloadImage, measurePalette, resolvePython } from './media.js'
import { runAnalysis } from './analyze.js'
import { publicSnapshot, buildAnalyzePrompt, buildApplyPrompt, mergeNotes } from './profile.js'

export function defineRoutes({ ctx, store, config, mediaDir, ready, currentData, analysisBatches }) {
const web = ctx.get('webServer')
function effectiveImageMB(data) {
  const limits = ctx.get('attachments')?.imageLimits
  const maxBytes = limits?.maxImageBytes
  return maxBytes ? Math.min(data.settings.maxImageMB, Math.max(1, Math.floor(maxBytes / (1024 * 1024)))) : data.settings.maxImageMB
}

function snapshotOf(data) {
  const snapshot = publicSnapshot(data)
  snapshot.settings.maxImageMB = effectiveImageMB(data)
  return snapshot
}


if (!web) return

ctx.effect(() =>
  web.register({
    kind: 'exact',
    path: `${API_PREFIX}/state`,
    resource: async () => {
      await ready
      return jsonResponse(snapshotOf(await store.read()))
    },
  }),
)

function sendJson(res, body, status = 200) {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store',
  })
  res.end(payload)
}

async function readJsonBody(req) {
  const chunks = []
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > 2 * 1024 * 1024) throw new Error('请求体过')
    chunks.push(chunk)
  }
  if (total === 0) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

async function streamRequestToFile(req, target, capMB) {
  let total = 0
  const byteCap = capMB * 1024 * 1024
  const limiter = new Transform({
    transform(chunk, _encoding, callback) {
      total += chunk.length
      if (total > byteCap) {
        callback(new Error(`文件超过上限 ${capMB} MB`))
        return
      }
      callback(null, chunk)
    },
  })
  await pipeline(req, limiter, createWriteStream(target))
  return total
}

const postRoute = (path, handler) =>
  ctx.effect(() =>
    web.register({
      kind: 'exact',
      path,
      handler: async (req, res) => {
        try {
          if (req.method !== 'POST') {
            req.resume()
            sendJson(res, { error: 'method not allowed' }, 405)
            return
          }
          await ready
          await handler(req, res)
        } catch (error) {
          if (!res.headersSent) sendJson(res, { error: String(error?.message ?? error) }, 500)
          else res.end()
        }
      },
    }),
  )

postRoute(`${API_PREFIX}/upload`, async (req, res) => {
  const data = await store.read()
  const url = new URL(req.url ?? '/', 'http://local')
  const name = clip(url.searchParams.get('name') || 'upload', 180)
  const requestedKind = url.searchParams.get('kind')
  const contentType = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase()
  const kind = requestedKind === 'video' || requestedKind === 'image'
    ? requestedKind
    : contentType.startsWith('video/')
      ? 'video'
      : contentType.startsWith('image/')
        ? 'image'
        : VIDEO_EXT.has(extname(name).toLowerCase())
          ? 'video'
          : 'image'
  const capMB = kind === 'video' ? data.settings.maxVideoMB : effectiveImageMB(data)
  const byteCap = capMB * 1024 * 1024
  const declared = Number(req.headers['content-length'] ?? 0)
  if (declared > byteCap) {
    req.resume()
    sendJson(res, { error: `文件超过上限 ${capMB} MB` }, 413)
    return
  }

  const id = `itm_${randomUUID().slice(0, 10)}`
  const temporary = join(mediaDir, `${id}.part`)
  await mkdir(mediaDir, { recursive: true })
  let bytes = 0
  try {
    bytes = await streamRequestToFile(req, temporary, capMB)
  } catch (error) {
    req.resume()
    await rm(temporary, { force: true })
    sendJson(res, { error: String(error?.message ?? error) }, 413)
    return
  }
  if (bytes === 0) {
    await rm(temporary, { force: true })
    sendJson(res, { error: '上传内容为空' }, 400)
    return
  }

  let mime = contentType
  if (kind === 'image') {
    const head = await readHead(temporary)
    const sniffed = sniffImage(head)
    if (!sniffed) {
      await rm(temporary, { force: true })
      sendJson(res, { error: '只支 PNG / JPEG / WebP / GIF 图片' }, 415)
      return
    }
    mime = sniffed
  } else if (!mime.startsWith('video/')) {
    mime = 'video/mp4'
  }

  const ext = kind === 'image' ? imageExt(mime) : videoExtFor(name, mime)
  const file = `${id}${ext}`
  await rename(temporary, join(mediaDir, file))

  // 上传的图也量一次颜色，分析时用实测值而不是让模型猜。
  let colorStats = null
  if (kind === 'image') {
    try {
      colorStats = await measurePalette({
        python: await resolvePython(config.pythonPath),
        files: [join(mediaDir, file)],
      })
    } catch {
      /* 量不出来就退化成看图 */
    }
  }

  await store.mutate((current) => {
    current.items.push({
      id,
      kind,
      title: stripExtension(name) || (kind === 'video' ? '视频' : '图片'),
      note: '',
      colorStats,
      category: categoryKey(new URL(req.url ?? '/', 'http://local').searchParams.get('category')),
      url: null,
      file,
      mime,
      bytes,
      status: 'new',
      createdAt: nowIso(),
      analyzedAt: null,
      analysis: null,
    })
  })
  sendJson(res, snapshotOf(await store.read()))
})

postRoute(`${API_PREFIX}/link`, async (req, res) => {
  let body
  try {
    body = await readJsonBody(req)
  } catch {
    sendJson(res, { error: 'invalid json' }, 400)
    return
  }
  const rawUrl = String(body?.url ?? '').trim()
  let parsed
  try {
    parsed = new URL(rawUrl)
  } catch {
    sendJson(res, { error: '请输入完整的 http(s) 链接' }, 400)
    return
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    sendJson(res, { error: '只支 http(s) 链接' }, 400)
    return
  }
  const data = await store.read()
  if (data.items.some((item) => item.url === rawUrl)) {
    const snapshot = snapshotOf(data)
    snapshot.message = '这个链接已经在档案里了'
    sendJson(res, snapshot)
    return
  }
  const requestedKind = String(body?.kind ?? 'auto')
  // 类别统一在这里取，后面所有分支都写同一个值。
  const linkCategory = categoryKey(body?.category)
  const kind = requestedKind === 'image' || requestedKind === 'video' || requestedKind === 'link'
    ? requestedKind
    : guessLinkKind(rawUrl)
  const note = clip(String(body?.note ?? '').trim(), 600)
  const title = clip(String(body?.title ?? '').trim() || note || parsed.hostname, 180)

  if (kind === 'image') {
    try {
      const downloaded = await downloadImage(rawUrl, effectiveImageMB(data) * 1024 * 1024)
      const id = `itm_${randomUUID().slice(0, 10)}`
      const file = `${id}${imageExt(downloaded.mime)}`
      await mkdir(mediaDir, { recursive: true })
      await writeFile(join(mediaDir, file), downloaded.buffer)
      await store.mutate((current) => {
        current.items.push({
          id,
          kind: 'image',
          title,
          note,
          category: linkCategory,
          url: rawUrl,
          file,
          mime: downloaded.mime,
          bytes: downloaded.buffer.length,
          status: 'new',
          createdAt: nowIso(),
          analyzedAt: null,
          analysis: null,
        })
      })
      sendJson(res, snapshotOf(await store.read()))
      return
    } catch (error) {
      const id = `itm_${randomUUID().slice(0, 10)}`
      await store.mutate((current) => {
        current.items.push({
          id,
          kind: 'link',
          title,
          category: linkCategory,
          note: `远程图片未能下载：${String(error?.message ?? error)}）；请让助手 web_fetch 查看：${note}`.trim(),
          url: rawUrl,
          file: null,
          mime: null,
          bytes: null,
          status: 'new',
          createdAt: nowIso(),
          analyzedAt: null,
          analysis: null,
        })
      })
      const snapshot = snapshotOf(await store.read())
      snapshot.message = `图片下载失败，已作为普通链接保存：${String(error?.message ?? error)}`
      sendJson(res, snapshot)
      return
    }
  }

  const id = `itm_${randomUUID().slice(0, 10)}`
  await store.mutate((current) => {
    current.items.push({
      id,
      kind: kind === 'video' ? 'video' : 'link',
      title,
      note,
      category: linkCategory,
      url: rawUrl,
      file: null,
      mime: null,
      bytes: null,
      status: 'new',
      createdAt: nowIso(),
      analyzedAt: null,
      analysis: null,
    })
  })
  const snapshot = snapshotOf(await store.read())
  snapshot.message = kind === 'video'
    ? '已保存视频链接。视频画面无法直接查看，分析会依据标题、备注和链接页面'
    : '已保存链接'
  sendJson(res, snapshot)
})

postRoute(`${API_PREFIX}/remove`, async (req, res) => {
  let body
  try {
    body = await readJsonBody(req)
  } catch {
    sendJson(res, { error: 'invalid json' }, 400)
    return
  }
  const id = String(body?.id ?? '').trim()
  if (!id) {
    sendJson(res, { error: 'id is required' }, 400)
    return
  }
  const data = await store.read()
  const item = data.items.find((entry) => entry.id === id)
  if (!item) {
    sendJson(res, { error: '没有这条素材' }, 404)
    return
  }
  // 先删文件再删记录：删文件失败时记录还在，用户能重试，不会留下孤儿文件。
  const targets = [item.file, ...(Array.isArray(item.frames) ? item.frames.map((frame) => frame?.file) : [])]
  for (const name of targets) {
    if (!name) continue
    try {
      await rm(safeMediaPath(mediaDir, name), { force: true })
    } catch {
      /* 单个文件删不掉不影响记录删除，至少要留个痕：下面不中断 */
    }
  }
  await store.mutate((current) => {
    current.items = current.items.filter((entry) => entry.id !== id)
  })
  sendJson(res, snapshotOf(await store.read()))
})

  postRoute(`${API_PREFIX}/profile/edit`, async (req, res) => {
    let body
    try {
      body = await readJsonBody(req)
    } catch {
      sendJson(res, { error: 'invalid json' }, 400)
      return
    }
    const key = categoryKey(body?.category)
    let changed = 0
    try {
      changed = await store.mutate((data) => {
        const profile = data.profiles[key]
        if (!profile) throw new Error('还没有这个类别的档案')
        let count = 0
        if (typeof body?.summary === 'string' && body.summary.trim()) {
          profile.summary = clip(body.summary.trim(), 900)
          count += 1
        }
        if (typeof body?.notes === 'string' && body.notes.trim()) {
          profile.notes = mergeNotes(profile.notes, body.notes)
          count += 1
        }
        const dropTags = (Array.isArray(body?.removeTags) ? body.removeTags : [])
          .map((value) => String(value).trim().toLowerCase())
          .filter(Boolean)
        if (dropTags.length > 0) {
          for (const field of ['likes', 'dislikes', 'keywords']) {
            const before = profile[field].length
            profile[field] = profile[field].filter((entry) => !dropTags.includes(String(entry.text).toLowerCase()))
            count += before - profile[field].length
          }
        }
        const dropDims = (Array.isArray(body?.removeDimensions) ? body.removeDimensions : [])
          .map((value) => String(value).trim().toLowerCase())
          .filter(Boolean)
        if (dropDims.length > 0) {
          const before = profile.facets.length
          profile.facets = profile.facets.filter((facet) => !dropDims.includes(String(facet.name).toLowerCase()))
          count += before - profile.facets.length
        }
        for (const raw of Array.isArray(body?.dimensions) ? body.dimensions : []) {
          const name = String(raw?.name ?? '').trim().toLowerCase()
          if (!name) continue
          const facet = profile.facets.find((entry) => String(entry.name).toLowerCase() === name)
          if (!facet) continue
          if (raw.weight !== undefined) facet.weight = clamp(Number(raw.weight), 0, 1)
          if (raw.description) facet.description = String(raw.description).trim()
          count += 1
        }
        profile.revision = (profile.revision ?? 0) + 1
        profile.updatedAt = nowIso()
        return count
      })
    } catch (error) {
      sendJson(res, { error: String(error?.message ?? error) }, 400)
      return
    }
    const snapshot = snapshotOf(await store.read())
    snapshot.message = `已修改档案（${changed} 处改动）`
    sendJson(res, snapshot)
  })

  postRoute(`${API_PREFIX}/update`, async (req, res) => {
    let body
    try {
      body = await readJsonBody(req)
    } catch {
      sendJson(res, { error: 'invalid json' }, 400)
      return
    }
    const id = String(body?.id ?? '').trim()
    if (!id) {
      sendJson(res, { error: 'id is required' }, 400)
      return
    }
    const updated = await store.mutate((current) => {
      const item = current.items.find((entry) => entry.id === id)
      if (!item) return false
      if (typeof body?.note === 'string') item.note = clip(body.note.trim(), 600)
      if (typeof body?.category === 'string') item.category = categoryKey(body.category)
      if (typeof body?.title === 'string' && body.title.trim()) item.title = clip(body.title.trim(), 180)
      return true
    })
    if (!updated) {
      sendJson(res, { error: '没有这条素材' }, 404)
      return
    }
    sendJson(res, snapshotOf(await store.read()))
  })

  postRoute(`${API_PREFIX}/settings`, async (req, res) => {
  let body
  try {
    body = await readJsonBody(req)
  } catch {
    sendJson(res, { error: 'invalid json' }, 400)
    return
  }
  await store.mutate((data) => {
    if (typeof body?.autoApply === 'boolean') data.settings.autoApply = body.autoApply
    if (typeof body?.enabled === 'boolean') data.settings.enabled = body.enabled
    data.settings.updatedAt = nowIso()
  })
  sendJson(res, snapshotOf(await store.read()))
})

postRoute(`${API_PREFIX}/analyze`, async (req, res) => {
  let body
  try {
    body = await readJsonBody(req)
  } catch {
    sendJson(res, { error: 'invalid json' }, 400)
    return
  }
  const analyzeCategory = categoryKey(body?.category)
  try {
    // 插件内直接调模型：分析过程不会进入对话。
    await runAnalysis({ ctx, store, config, mediaDir, category: analyzeCategory })
  } catch (error) {
    sendJson(res, { error: String(error?.message ?? error) }, 503)
    return
  }
  const snapshot = snapshotOf(await store.read())
  snapshot.message = '分析完成，档案已更新'
  sendJson(res, snapshot)
})

postRoute(`${API_PREFIX}/apply`, async (req, res) => {
  let body
  try {
    body = await readJsonBody(req)
  } catch {
    sendJson(res, { error: 'invalid json' }, 400)
    return
  }
  const task = String(body?.task ?? '').trim()
  if (!task) {
    sendJson(res, { error: '请先写下这次的任' }, 400)
    return
  }
  const data = await store.read()
  const applyCategory = categoryKey(body?.category)
  if (!data.profiles[applyCategory]) {
    sendJson(res, { error: '还没有审美档案，先添加素材并完成一次分析' }, 400)
    return
  }
  const facets = Array.isArray(body?.facets) ? body.facets.map((facet) => String(facet)) : undefined
  const prompt = buildApplyPrompt({ ...data, profiles: { ...data.profiles } }, task, facets, applyCategory)
  try {
    await promptSession(ctx, body?.sessionId, prompt)
  } catch (error) {
    sendJson(res, { error: String(error?.message ?? error), prompt }, 503)
    return
  }
  sendJson(res, { ok: true })
})

postRoute(`${API_PREFIX}/profile/reset`, async (_req, res) => {
  await store.mutate((data) => {
    data.profiles = {}
    data.history = []
    for (const item of data.items) {
      item.status = 'new'
      item.analyzedAt = null
      item.analysis = null
    }
  })
  sendJson(res, snapshotOf(await store.read()))
})

ctx.effect(() =>
  web.register({
    kind: 'prefix',
    path: `${API_PREFIX}/media`,
    resource: async (request) => {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return jsonResponse({ error: 'method not allowed' }, 405)
      }
      await ready
      const data = await store.read()
      const url = new URL(request.url)
      const id = url.pathname.slice(`${API_PREFIX}/media/`.length)
      const item = data.items.find((entry) => entry.id === id)
      if (!item) return new Response('not found', { status: 404 })

      // 抽帧入库的视频没有本地文件，用 ?frame=N 取第 N 帧（默认第 0 帧）。
      const frames = Array.isArray(item.frames) ? item.frames.filter((frame) => frame?.file) : []
      const frameParam = url.searchParams.get('frame')
      let targetFile = item.file
      let targetMime = item.mime || 'application/octet-stream'
      if (!targetFile && frames.length > 0) {
        const index = frameParam === null ? 0 : Number(frameParam)
        const frame = frames[Number.isFinite(index) ? Math.max(0, Math.min(frames.length - 1, index)) : 0]
        targetFile = frame?.file
        targetMime = frame?.mime || 'image/jpeg'
      }
      if (!targetFile) return new Response('not found', { status: 404 })

      let filePath
      try {
        filePath = safeMediaPath(mediaDir, targetFile)
      } catch {
        return new Response('not found', { status: 404 })
      }
      let info
      try {
        info = await stat(filePath)
      } catch {
        return new Response('not found', { status: 404 })
      }
      const size = info.size
      const mime = targetMime
      const headers = {
        'content-type': mime,
        // 素材会被删除，缓存太久会继续显示已经删掉的图。
        'cache-control': 'private, max-age=300',
        'x-content-type-options': 'nosniff',
        'accept-ranges': 'bytes',
      }
      const range = parseRange(request.headers.get('range'), size)
      if (range?.invalid) {
        return new Response(null, { status: 416, headers: { ...headers, 'content-range': `bytes */${size}` } })
      }
      if (range) {
        const headers206 = {
          ...headers,
          'content-length': String(range.end - range.start + 1),
          'content-range': `bytes ${range.start}-${range.end}/${size}`,
        }
        if (request.method === 'HEAD') return new Response(null, { status: 206, headers: headers206 })
        return new Response(Readable.toWeb(createReadStream(filePath, { start: range.start, end: range.end })), {
          status: 206,
          headers: headers206,
        })
      }
      const headers200 = { ...headers, 'content-length': String(size) }
      if (request.method === 'HEAD') return new Response(null, { status: 200, headers: headers200 })
      return new Response(Readable.toWeb(createReadStream(filePath)), { status: 200, headers: headers200 })
    },
  }),
)
}

export function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

export async function promptSession(ctx, sessionId, text) {
  const controller = ctx.get('sessionController')
  if (!controller || typeof controller.prompt !== 'function') {
    throw new Error('当前运行环境没有会话服务（sessionController），无法把任务发进会话')
  }
  const id = String(sessionId ?? '').trim()
  if (!id) throw new Error('缺少 sessionId：请在会话内打开面板')
  await controller.prompt(
    {
      sessionId: id,
      requestId: randomUUID(),
      mode: 'queue',
      content: [{ type: 'text', text }],
    },
    AbortSignal.timeout(20000),
  )
}
