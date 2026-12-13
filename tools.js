/**
 * tools.js — 两个对外工具：aesthetic_media 与 aesthetic_profile。
 */
import { join } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'

import { nowIso, clip, clamp, categoryKey } from './util.js'
import {
  IMAGE_MIME,
  sniffImage,
  normalizeVideoUrl,
  resolveYtDlp,
  resolveFfmpeg,
  grabVideoFrames,
  toImageValue,
  describeItem,
  measureVideo,
  renderPage,
  resolveBrowser,
  measurePalette,
  resolvePython,
  analyzePage,
} from './media.js'
import { buildAnalyzePrompt, buildGuidance, describeProfile, mergeNotes, mergeProfile } from './profile.js'
import { buildModes, expandItems, leaveOneOut, scoreVector, toVector, verdictOf } from './taste.js'

export function defineTools({ ctx, store, config, mediaDir, ready, currentData, attachments, analysisBatches, BATCH_TTL_MS }) {
// The panel knows the Session id it was opened in; the tool call knows the
// calling agent. Resolve whichever is available and fall back to a single
// fresh batch, so video/link items are still marked after a `learn`.
function batchKeyOf(exec) {
  const id = exec?.agent?.id ?? exec?.sessionId ?? exec?.session?.id
  return id === undefined ? undefined : String(id)
}

function takeBatch(key) {
  const fresh = (batch) => batch !== undefined && Date.now() - batch.at < BATCH_TTL_MS
  if (key !== undefined) {
    const hit = analysisBatches.get(key)
    if (hit !== undefined) {
      analysisBatches.delete(key)
      if (fresh(hit)) return hit
      return undefined
    }
  }
  for (const [stored, batch] of analysisBatches) {
    if (!fresh(batch)) analysisBatches.delete(stored)
  }
  if (analysisBatches.size === 1) {
    const [stored, batch] = analysisBatches.entries().next().value
    analysisBatches.delete(stored)
    return batch
  }
  return undefined
}

async function ensureImageRefs(items) {
  const service = attachments()
  const refs = []
  const errors = []
  if (!service) return { refs, errors: ['附件服务未挂载，图片无法直接交给模型'] }
  let changed = false

  // 一个素材可能带多张图：单图素材一张，视频素材是抽出来的几帧'
  const slotsOf = (item) => {
    const slots = []
    if (item.kind === 'image' && item.file) {
      slots.push({ holder: item, file: item.file, mime: item.mime, label: item.title || item.file })
    }
    if (item.kind === 'video' && Array.isArray(item.frames)) {
      item.frames.forEach((frame, index) => {
        if (!frame?.file) return
        slots.push({
          holder: frame,
          file: frame.file,
          mime: frame.mime,
          label: `${item.title || item.id} ?${index + 1} 帧`,
        })
      })
    }
    return slots
  }

  for (const item of items) {
    for (const slot of slotsOf(item)) {
      try {
        if (slot.holder.attachment?.attachmentId) {
          refs.push(toImageValue(slot.holder.attachment))
          continue
        }
        const bytes = await readFile(join(mediaDir, slot.file))
        const mime = slot.mime && IMAGE_MIME[slot.mime] ? slot.mime : sniffImage(bytes)
        if (!mime) throw new Error('无法识别图片格式')
        const ref = await service.saveImage({ data: bytes, mediaType: mime, name: slot.label })
        slot.holder.attachment = ref
        if (item.kind === 'image') item.mime = ref.mediaType
        refs.push(toImageValue(ref))
        changed = true
      } catch (error) {
        errors.push(`${item.id}${slot.label}）：${error?.message ?? error}`)
      }
    }
  }
  if (changed) {
    await store.mutate((data) => {
      for (const item of data.items) {
        const updated = items.find((entry) => entry.id === item.id)
        if (!updated) continue
        if (updated.attachment) item.attachment = updated.attachment
        if (Array.isArray(updated.frames) && Array.isArray(item.frames)) {
          updated.frames.forEach((frame, index) => {
            if (frame?.attachment && item.frames[index]) item.frames[index].attachment = frame.attachment
          })
        }
      }
    })
  }
  return { refs, errors }
}

const mediaTool = {
  name: 'aesthetic_media',
  description:
    'Read the aesthetic-profile media library. Images are returned as image blocks you can actually see; '
    + 'videos and links are textual metadata only. Call action="pending" before learning a batch, and pass ids '
    + 'when you need specific items.',
  parameters: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: ['pending', 'list', 'read', 'grab', 'page'],
        description:
          'pending reads new items; list reads everything; read uses ids; grab turns a video URL into '
          + 'real frames with yt-dlp and ffmpeg, then stores it as one video item.',
      },
      url: { type: 'string', description: 'Video page URL, for action=grab (http or https).' },
      category: { type: 'string', description: 'Restrict to one category, or tag a grabbed video with it.' },
      ids: { type: 'array', items: { type: 'string' }, description: 'Item ids for action=read, or a subset to read.' },
      limit: { type: 'integer', minimum: 1, maximum: 12, description: 'Maximum items to return. Defaults to 8.' },
      maxImages: { type: 'integer', minimum: 0, maximum: 12, description: 'Maximum images to attach. Defaults to 8.' },
    },
    additionalProperties: false,
  },
  output: {
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['text', 'images'],
      properties: {
        text: { type: 'string' },
        images: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['attachmentId', 'mediaType', 'bytes', 'width', 'height'],
            properties: {
              attachmentId: { type: 'string' },
              mediaType: { type: 'string' },
              bytes: { type: 'integer' },
              width: { type: 'integer' },
              height: { type: 'integer' },
              name: { type: 'string' },
            },
          },
        },
      },
    },
    render: (_args, value) => {
      const blocks = [{ type: 'text', text: String(value?.text ?? '') }]
      for (const image of Array.isArray(value?.images) ? value.images : []) {
        blocks.push({ type: 'image', attachment: image })
      }
      return blocks
    },
  },
  async execute(args = {}) {
    await ready
    const action = ['pending', 'list', 'read', 'grab', 'page'].includes(args.action) ? args.action : 'list'

    if (action === 'page') {
      const target = String(args.url ?? '').trim()
      if (!/^https?:\/\//i.test(target)) throw new Error('action=page 需要一个 http(s) 网址')
      const page = await analyzePage(target)
      let visual = ''
      let screenshot = null
      try {
        await mkdir(mediaDir, { recursive: true })
        screenshot = join(mediaDir, `page_${randomUUID().slice(0, 8)}.png`)
        await renderPage({ browser: await resolveBrowser(config.browserPath), url: target, outFile: screenshot })
        const stats = await measurePalette({
          python: await resolvePython(config.pythonPath),
          files: [screenshot],
        })
        const colors = (stats.colors ?? []).slice(0, 5).map((color) => `${color.hex} ${Math.round(color.share * 100)}%`).join('、')
        const shape = stats.features ?? {}
        visual =
          `\n\n渲染后的画面（1440×900 截图实测）：`
          + `\n  主色：${colors}`
          + `\n  亮度 ${stats.luminance} · 彩度 ${stats.saturation} · 明暗跨度 ${stats.contrast}`
          + `\n  留白 ${shape.negativeSpace} · 信息密度 ${shape.edgeDensity} · 对称 ${shape.symmetry} · 平衡 ${shape.balance}`
      } catch (error) {
        visual = `\n\n渲染失败（${String(error?.message ?? error)}），下面只有源码层面的结论。`
      }
      return {
        text:
          `${page.text}${visual}\n\n`
          + '上面是源码 + 渲染实测两部分：颜色和结构来自截图，字号/间距来自 CSS。'
          + '要和你的审美对比，用 aesthetic_check 传这张截图的路径'
          + (screenshot ? `：${screenshot}` : '。'),
        images: [],
      }
    }

    if (action === 'grab') {
      const rawUrl = String(args.url ?? '').trim()
      if (!/^https?:\/\//i.test(rawUrl)) throw new Error('action=grab 需要一 http(s) 视频链接')
      const url = normalizeVideoUrl(rawUrl)
      const grabCategory = categoryKey(args.category)
      const ytdlp = await resolveYtDlp(config.ytdlpPath)
      const ffmpeg = await resolveFfmpeg(config.ffmpegPath)
      await mkdir(mediaDir, { recursive: true })
      const id = `itm_${randomUUID().slice(0, 10)}`
      const grabbed = await grabVideoFrames(url, {
        ytdlp,
        ffmpeg,
        workDir: mediaDir,
        pathFor: (index) => {
          const name = `${id}_f${String(index + 1).padStart(2, '0')}.jpg`
          return { name, file: join(mediaDir, name) }
        },
        extraYtDlpArgs:
          typeof config.cookiesFile === 'string' && config.cookiesFile
            ? ['--cookies', config.cookiesFile]
            : typeof config.cookiesFromBrowser === 'string' && config.cookiesFromBrowser
              ? ['--cookies-from-browser', config.cookiesFromBrowser]
              : [],
      })
      // 抽完帧立刻量：颜色与结构都来自画面，不是模型的印象。
      let videoStats = null
      try {
        videoStats = await measureVideo({
          python: await resolvePython(config.pythonPath),
          files: grabbed.frames.map((frame) => join(mediaDir, frame.file)),
        })
      } catch {
        /* 帧数不足或解码失败时跳过 */
      }
      let colorStats = null
      try {
        colorStats = await measurePalette({
          python: await resolvePython(config.pythonPath),
          files: grabbed.frames.map((frame) => join(mediaDir, frame.file)),
        })
      } catch {
        /* 量不出来不影响入库 */
      }
      await store.mutate((data) => {
        data.items.push({
          id,
          kind: 'video',
          title: clip(grabbed.title, 180),
          note: '',
          url,
          file: null,
          mime: 'video/mp4',
          bytes: 0,
          duration: grabbed.duration,
          frames: grabbed.frames,
          colorStats,
          videoStats,
          category: grabCategory,
          source: 'yt-dlp',
          status: 'new',
          createdAt: nowIso(),
          analyzedAt: null,
          analysis: null,
        })
      })
      return {
        text:
          `已从链接取到「${clip(grabbed.title, 60)}」（${Math.round(grabbed.duration)} 秒），`
          + `抽了 ${grabbed.frames.length} 帧入库，id=${id}。`
          + (grabCategory ? `类别：${grabCategory}。` : '')
          + `下一步：aesthetic_media action="read" ids=["${id}"] 就能看到这些帧。`,
        images: [],
      }
    }

    const data = await store.read()
    const limit = Number.isInteger(args.limit) ? clamp(args.limit, 1, 12) : 8
    const maxImages = Number.isInteger(args.maxImages) ? clamp(args.maxImages, 0, 12) : 8
    const idSet = Array.isArray(args.ids) ? new Set(args.ids.map((id) => String(id))) : null

    let selected = data.items.slice().sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    if (action === 'pending') selected = selected.filter((item) => item.status === 'new')
    if (idSet) selected = selected.filter((item) => idSet.has(item.id))
    const filterCategory = categoryKey(args.category)
    if (filterCategory) selected = selected.filter((item) => categoryKey(item.category) === filterCategory)
    const total = selected.length
    selected = selected.slice(0, limit)

    if (total === 0) {
      return {
        text: action === 'pending'
          ? '没有待分析的新素材。请先在「审美」面板里上传图片、视频或添加链接'
          : '素材库是空的',
        images: [],
      }
    }

    // 图片预算按"格"分配：一张图占一格，一个视频按抽出的帧数占格。
    let budget = maxImages
    const imageItems = []
    for (const item of selected) {
      if (budget <= 0) break
      if (item.kind === 'image' && item.file) {
        imageItems.push(item)
        budget -= 1
        continue
      }
      const frames = Array.isArray(item.frames) ? item.frames : []
      if (item.kind === 'video' && frames.length > 0) {
        const take = Math.min(frames.length, budget)
        imageItems.push({ ...item, frames: frames.slice(0, take) })
        budget -= take
      }
    }
    const expectedRefs = imageItems.reduce(
      (count, item) => count + (item.kind === 'image' ? 1 : (Array.isArray(item.frames) ? item.frames.length : 0)),
      0,
    )
    const { refs, errors } = await ensureImageRefs(imageItems)
    const lines = [
      `素材 ${selected.length}/${total} 项（按加入时间从早到晚）：`,
      ...selected.map((item) => describeItem(item)),
    ]
    if (refs.length < expectedRefs) {
      lines.push('', '部分图片未能附加给模型，请检查文件是否损坏')
    }
    if (errors.length) lines.push('', `读取失败：${errors.join('、')}`)
    const profile = data.profiles[filterCategory]
    if (profile) {
      lines.push(
        '',
        `现有档案${filterCategory ? `「${filterCategory}」` : ''}：第 ${profile.revision} 版，基于 ${profile.evidence?.items ?? 0} 个素材。请在现有总结上深化，不要推翻重来。`,
      )
    } else {
      lines.push('', `现有档案${filterCategory ? `「${filterCategory}」` : ''}：还没有。这是第一批素材，请建立初始档案`)
    }
    if (total > selected.length) {
      lines.push('', `还有 ${total - selected.length} 项未返回；再次调用并带上 ids 或提 limit 可继续读取。`)
    }
    return { text: lines.join('\n'), images: refs }
  },
}

const profileTool = {
  name: 'aesthetic_profile',
  description:
    'Read, learn, reset, or apply the user aesthetic profile. Call action="learn" after viewing media: submit '
    + 'the merged summary, weighted dimensions, palette, likes, dislikes, and the exact analyzed item ids. '
    + 'Call action="guidance" before a visual design task to get task-specific directives.',
  parameters: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: ['get', 'learn', 'edit', 'reset', 'guidance', 'revert', 'analyze'],
        description: 'Defaults to get. edit corrects an existing profile without re-analyzing media.',
      },
      summary: { type: 'string', description: '2? sentence Chinese summary of the merged taste, for action=learn.' },
      dimensions: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            name: { type: 'string' },
            description: { type: 'string' },
            weight: { type: 'number', minimum: 0, maximum: 1 },
          },
          required: ['name'],
        },
        description: 'Weighted taste dimensions, for action=learn.',
      },
      palette: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            hex: { type: 'string' },
            name: { type: 'string' },
          },
          required: ['hex'],
        },
        description: 'Hex colors that actually appear in the media, for action=learn.',
      },
      likes: { type: 'array', items: { type: 'string' }, description: 'Concrete preferred treatments or elements.' },
      dislikes: { type: 'array', items: { type: 'string' }, description: 'Concrete treatments to avoid.' },
      keywords: { type: 'array', items: { type: 'string' }, description: 'Short taste keywords.' },
      notes: { type: 'string', description: 'New observations not yet strong enough to be a dimension.' },
      analyzedItemIds: {
        type: 'array',
        items: { type: 'string' },
        description: 'Exact item ids actually viewed in this pass. Required for action=learn.',
      },
      removeTags: {
        type: 'array',
        items: { type: 'string' },
        description: 'Exact texts to drop from likes, dislikes, or keywords, for action=edit.',
      },
      removeDimensions: {
        type: 'array',
        items: { type: 'string' },
        description: 'Dimension names to drop from the profile, for action=edit.',
      },
      category: {
        type: 'string',
        description:
          'Profile category such as "网页" or "海报". Omit for the default profile. Every action accepts it.',
      },
      task: { type: 'string', description: 'The concrete task, for action=guidance.' },
    },
    additionalProperties: false,
  },
  output: {
    schema: { type: 'string' },
    render: (_args, value) => [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }],
  },
  async execute(args = {}, exec) {
    await ready
    const action = ['get', 'learn', 'edit', 'reset', 'guidance', 'revert', 'analyze'].includes(args.action) ? args.action : 'get'
    const category = categoryKey(args.category)

    if (action === 'get') {
      const data = await store.read()
      if (!category) {
        const available = Object.keys(data.profiles)
        const body = describeProfile(data.profiles[''])
        if (available.length > 1) {
          return `${body}\n\n已建档的类别：${available.filter((key) => key !== '').join('、')}（用 category 参数读取对应档案）`
        }
        return body
      }
      const profile = data.profiles[category]
      if (!profile) throw new Error(`还没有「${category}」这个类别的档案。`)
      return describeProfile(profile)
    }

    if (action === 'guidance') {
      const task = String(args.task ?? '').trim()
      if (!task) throw new Error('action=guidance 需 task')
      const data = await store.read()
      const profile = data.profiles[category]
      if (!profile) {
        throw new Error(
          category
            ? `还没有「${category}」这个类别的档案，先用 category=${category} 分析一批素材。`
            : '还没有审美档案，先添加素材并执行 action=learn。',
        )
      }
      return buildGuidance(profile, task)
    }

    if (action === 'reset') {
      return store.mutate((data) => {
        if (category) {
          delete data.profiles[category]
          data.history = data.history.filter((entry) => categoryKey(entry.category) !== category)
          for (const item of data.items) {
            if (categoryKey(item.category) !== category) continue
            item.status = 'new'
            item.analyzedAt = null
            item.analysis = null
          }
          return `已清空「${category}」类别的档案；该类别的素材标记为新素材。`
        }
        analysisBatches.clear()
        data.profiles = {}
        data.history = []
        for (const item of data.items) {
          item.status = 'new'
          item.analyzedAt = null
          item.analysis = null
        }
        return '已清空审美档案；素材保留，并全部标记为新素材'
      })
    }

    if (action === 'analyze') {
      // 插件内直接调模型：不经过对话。
      const targetCategory = categoryKey(args.category)
      const llm = ctx.get('llm')
      const attachmentService = attachments()
      if (!llm) throw new Error('宿主没有提供 llm 服务')
      if (!attachmentService) throw new Error('附件服务未挂载')

      const data = await store.read()
      const pending = data.items.filter(
        (item) => item.status === 'new' && categoryKey(item.category) === targetCategory,
      )
      if (pending.length === 0) throw new Error('没有待分析的新素材')

      const content = []
      let attached = 0
      for (const item of pending) {
        const files = []
        if (item.file) files.push({ file: item.file, mime: item.mime })
        if (Array.isArray(item.frames)) {
          for (const frame of item.frames.slice(0, 3)) {
            if (frame?.file) files.push({ file: frame.file, mime: frame.mime })
          }
        }
        for (const entry of files) {
          if (attached >= 8) break
          try {
            const bytes = await readFile(join(mediaDir, entry.file))
            const ref = await attachmentService.saveImage({
              data: bytes,
              mediaType: entry.mime && IMAGE_MIME[entry.mime] ? entry.mime : 'image/jpeg',
              name: item.title || entry.file,
            })
            content.push({ type: 'image', attachment: ref })
            attached += 1
          } catch {
            /* 单张读不出来就跳过 */
          }
        }
      }

      const instruction = [
        buildAnalyzePrompt(pending, targetCategory),
        '',
        '只输出一个 JSON 对象，不要任何解释、不要代码块围栏，结构如下：',
        '{"summary":"2-4句中文","dimensions":[{"name":"","description":"","weight":0.8}],',
        '"palette":[{"hex":"#rrggbb","name":""}],"likes":[""],"dislikes":[""],"keywords":[""],"notes":""}',
        'palette 必须从实测色里挑。',
      ].join('\n')
      content.push({ type: 'text', text: instruction })

      const stream = llm.stream({
        provider: String(config.llmProvider ?? 'qwen-token-plan-cn'),
        model: String(config.llmModel ?? 'deepseek-v4.1-flash'),
        messages: [{ role: 'user', content }],
      })

      let reply = ''
      let failure = ''
      for await (const chunk of stream) {
        if (chunk?.type === 'text-delta') reply += chunk.text ?? ''
        if (chunk?.type === 'finish' && chunk.reason?.kind === 'error') {
          failure = String(chunk.reason.failure?.message ?? 'unknown')
        }
      }
      if (failure) throw new Error(`模型调用失败：${failure}`)

      const jsonText = reply.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim()
      const start = jsonText.indexOf('{')
      const end = jsonText.lastIndexOf('}')
      if (start === -1 || end === -1) throw new Error(`模型没有返回 JSON：${reply.slice(0, 120)}`)
      const parsed = JSON.parse(jsonText.slice(start, end + 1))

      const result = await store.mutate((current) => {
        const ids = pending.map((item) => item.id)
        const profile = mergeProfile(current, parsed, ids, ids, targetCategory)
        return profile
      })

      return `分析完成（插件内完成，未经过对话）。\n\n${describeProfile(result)}`
    }

    if (action === 'revert') {
      return store.mutate((data) => {
        const profile = data.profiles[category]
        const archive = profile?.archive ?? []
        if (archive.length === 0) throw new Error('没有可回退的版本')
        const target = archive[archive.length - 1]
        const rest = archive.slice(0, -1)
        data.profiles[category] = { ...target, archive: rest, updatedAt: nowIso() }
        return `已回退到第 ${target.revision} 版。\n\n${describeProfile(data.profiles[category])}`
      })
    }

    if (action === 'edit') {
      return store.mutate((data) => {
        const profile = data.profiles[category]
        if (!profile) throw new Error('还没有审美档案，先添加素材并 learn 一次')
        let changed = 0

        if (typeof args.summary === 'string' && args.summary.trim()) {
          profile.summary = clip(args.summary.trim(), 900)
          changed += 1
        }
        if (typeof args.notes === 'string' && args.notes.trim()) {
          profile.notes = mergeNotes(profile.notes, args.notes)
          changed += 1
        }

        const dropTags = new Set(
          (Array.isArray(args.removeTags) ? args.removeTags : [])
            .map((text) => String(text).trim().toLowerCase())
            .filter(Boolean),
        )
        if (dropTags.size > 0) {
          for (const key of ['likes', 'dislikes', 'keywords']) {
            const before = profile[key].length
            profile[key] = profile[key].filter((entry) => !dropTags.has(String(entry.text).toLowerCase()))
            changed += before - profile[key].length
          }
        }

        const dropDimensions = new Set(
          (Array.isArray(args.removeDimensions) ? args.removeDimensions : [])
            .map((text) => String(text).trim().toLowerCase())
            .filter(Boolean),
        )
        if (dropDimensions.size > 0) {
          const before = profile.facets.length
          profile.facets = profile.facets.filter((facet) => !dropDimensions.has(String(facet.name).toLowerCase()))
          changed += before - profile.facets.length
        }

        for (const raw of Array.isArray(args.dimensions) ? args.dimensions : []) {
          const name = String(raw?.name ?? '').trim().toLowerCase()
          if (!name) continue
          const facet = profile.facets.find((entry) => String(entry.name).toLowerCase() === name)
          if (!facet) continue
          if (raw.weight !== undefined) facet.weight = clamp(Number(raw.weight), 0, 1)
          if (raw.description) facet.description = String(raw.description).trim()
          facet.updatedAt = nowIso()
          changed += 1
        }

        profile.revision = (profile.revision ?? 0) + 1
        profile.updatedAt = nowIso()
        return `已修改档案（第 ${profile.revision} 版，${changed} 处改动）。\n\n${describeProfile(profile)}`
      })
    }

    const analyzedIds = Array.isArray(args.analyzedItemIds)
      ? args.analyzedItemIds.map((id) => String(id)).filter(Boolean)
      : []
    if (analyzedIds.length === 0) {
      throw new Error('action=learn 需 analyzedItemIds：请先调 aesthetic_media 查看素材，再把实际看过的 id 原样带上')
    }
    if (!String(args.summary ?? '').trim() && !Array.isArray(args.dimensions)) {
      throw new Error('action=learn 至少需 summary ?dimensions。')
    }

    return store.mutate((data) => {
      const known = new Set(data.items.map((item) => item.id))
      const ids = analyzedIds.filter((id) => known.has(id))
      if (ids.length === 0) throw new Error('analyzedItemIds 里没有素材库里存在的 id。')
      // 只有"第一次被分析"的素材才计入证据；重复分析同一批不再抬权重'
      const freshIds = ids.filter((id) => {
        const item = data.items.find((entry) => entry.id === id)
        return item !== undefined && item.status !== 'analyzed'
      })
        const profile = mergeProfile(data, args, ids, freshIds, category)
        // 把这一批的参照向量存进档案：素材被删除后，判断力仍然在。
        try {
          const scoped = data.items.filter(
            (item) => categoryKey(item.category) === categoryKey(category)
              && (item.colorStats?.features || (Array.isArray(item.frameStats) && item.frameStats.length > 0)),
          )
          const vectors = expandItems(scoped).map((entry) => entry.vector)
          if (vectors.length > 0) {
            data.profiles[categoryKey(category)].snapshot = {
              vectors,
              sampleCount: scoped.length,
              updatedAt: nowIso(),
            }
          }
        } catch {
          /* 快照写不进去不影响主流程 */
        }
      const batch = takeBatch(batchKeyOf(exec))
      const textOnly = []
      if (batch !== undefined) {
        const markedAt = nowIso()
        for (const id of batch.ids) {
          if (ids.includes(id)) continue
          const item = data.items.find((entry) => entry.id === id)
          if (item === undefined || item.kind === 'image' || item.status !== 'new') continue
          item.status = 'analyzed'
          item.analyzedAt = markedAt
          item.analysis = { revision: profile.revision, at: markedAt, textOnly: true }
          textOnly.push(item)
        }
        if (textOnly.length > 0) {
          profile.evidence.analyzed = data.items.filter((item) => item.status === 'analyzed').length
          const latest = data.history[data.history.length - 1]
          if (latest !== undefined) latest.added += textOnly.length
        }
      }
      const textOnlyLine = textOnly.length === 0
        ? ''
        : `\n视频/链接已按文字信息标记为已读：${textOnly.map((item) => item.id).join('、')}`
        const suspect = (profile.palette ?? []).filter((entry) => entry.unverified)
        const suspectNote = suspect.length
          ? `\n\n注意：${suspect.map((entry) => entry.hex).join('、')} 与画面实测色差得较远，已标记存疑；下次整理时以实测色为准。`
          : ''
        return `${describeProfile(profile)}\n\n已记录本次分析：${ids.join('、')}${textOnlyLine}${suspectNote}`
    })
  },
}


  const checkTool = {
    name: 'aesthetic_check',
    description:
      'Score a design against the learned aesthetic: which mode it belongs to, how far off each dimension is, and the numeric targets to move toward.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        category: { type: 'string', description: 'Which profile category to compare against. Omit for the default one.' },
        itemIds: { type: 'array', items: { type: 'string' }, description: 'Existing library items to check.' },
        paths: { type: 'array', items: { type: 'string' }, description: 'Absolute paths of images to check, e.g. a rendered draft.' },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'images'],
        properties: {
          text: { type: 'string' },
          images: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['attachmentId', 'mediaType', 'bytes', 'width', 'height'],
              properties: {
                attachmentId: { type: 'string' },
                mediaType: { type: 'string' },
                bytes: { type: 'integer' },
                width: { type: 'integer' },
                height: { type: 'integer' },
                name: { type: 'string' },
              },
            },
          },
        },
      },
      render: (_args, value) => [{ type: 'text', text: String(value?.text ?? '') }],
    },
    async execute(args = {}) {
      await ready
      const category = categoryKey(args.category)
      const data = await store.read()
      // 有逐帧测量就用每一帧当参照：分布才是真的，单条聚合向量的离散度是 0。
      const referenceItems = data.items.filter(
        (item) =>
          (!category || categoryKey(item.category) === category)
          && (item.colorStats?.features || (Array.isArray(item.frameStats) && item.frameStats.length > 0)),
      )
      const references = expandItems(referenceItems).map((entry) => entry.vector)
      if (references.length === 0) {
        const stored = data.profiles[category]?.snapshot
        if (stored && Array.isArray(stored.vectors) && stored.vectors.length > 0) {
          const { modes, quality } = buildModes(stored.vectors)
          const loo = leaveOneOut(stored.vectors)
          const lines = [
            `对照档案：${category || '默认'} · 素材已删除，改用历史快照（${stored.sampleCount ?? stored.vectors.length} 条素材 / ${stored.vectors.length} 个参照向量，${String(stored.updatedAt ?? '').slice(0, 10)}）`,
            `可信度：${loo.note || `留一法准确率 ${Math.round(loo.accuracy * 100)}%（${loo.samples} 条样本）`}`,
          ]
          const snapTargets = []
          for (const id of Array.isArray(args.itemIds) ? args.itemIds : []) {
            const item = data.items.find((entry) => entry.id === String(id))
            const vector = item?.colorStats ? toVector(item.colorStats) : null
            if (vector) snapTargets.push({ label: `${item.title || item.kind}（${item.id}）`, vector })
          }
          for (const path of Array.isArray(args.paths) ? args.paths : []) {
            try {
              const stats = await measurePalette({
                python: await resolvePython(config.pythonPath),
                files: [String(path)],
              })
              const vector = toVector(stats)
              if (vector) snapTargets.push({ label: String(path).split(/[\\/]/).pop(), vector })
            } catch (error) {
              snapTargets.push({ label: String(path), error: String(error?.message ?? error) })
            }
          }
          for (const target of snapTargets) {
            if (target.error) {
              lines.push('', `【${target.label}】测量失败：${target.error}`)
              continue
            }
            const score = scoreVector(modes, target.vector)
            lines.push('', `【${target.label}】${verdictOf(score.z)}（z=${score.z}）`)
            for (const deviation of score.deviations) {
              lines.push(
                `  ${deviation.label}：${deviation.value.toFixed(2)} vs 档案 ${deviation.target.toFixed(2)}（z=${deviation.z > 0 ? '+' : ''}${deviation.z.toFixed(1)}）`,
              )
            }
          }
          lines.push('', '判定依据是建档时的快照，不代表原件还在。')
          return { text: lines.join('\n'), images: [] }
        }
        throw new Error('这个类别还没有带特征测量的素材，先上传几张并完成测量再评估。')
      }

      const { modes, quality } = buildModes(references)
      const targets = []
      for (const id of Array.isArray(args.itemIds) ? args.itemIds : []) {
        const item = data.items.find((entry) => entry.id === String(id))
        const vector = item?.colorStats ? toVector(item.colorStats) : null
        if (vector) targets.push({ label: `${item.title || item.kind}（${item.id}）`, vector })
      }
      for (const target of Array.isArray(args.paths) ? args.paths : []) {
        try {
          const stats = await measurePalette({
            python: await resolvePython(config.pythonPath),
            files: [String(target)],
          })
          const vector = toVector(stats)
          if (vector) targets.push({ label: String(target).split(/[\\/]/).pop(), vector })
        } catch (error) {
          targets.push({ label: String(target), error: String(error?.message ?? error) })
        }
      }
      if (targets.length === 0) {
        throw new Error('没有可评估的对象：传 itemIds（库里已有）或 paths（本地图片）。')
      }

      const loo = leaveOneOut(references)
      const accuracyNote = loo.note || `留一法准确率 ${Math.round(loo.accuracy * 100)}%（${loo.samples} 条样本）`
      const lines = [
        `对照档案：${category || '默认'} · ${referenceItems.length} 条素材 / ${references.length} 个参照向量 · ${modes.length} 个模式${quality > 0 ? `（聚类质量 ${quality.toFixed(2)}）` : ''}`,
        `可信度：${accuracyNote}`,
      ]
      for (const target of targets) {
        if (target.error) {
          lines.push('', `【${target.label}】测量失败：${target.error}`)
          continue
        }
        const score = scoreVector(modes, target.vector)
        lines.push('', `【${target.label}】${verdictOf(score.z)}（z=${score.z}，最近模式 ${score.modeIndex + 1}/${modes.length}）`)
        for (const deviation of score.deviations) {
          const signed = deviation.z > 0 ? '+' : ''
          lines.push(
            `  ${deviation.label}：${deviation.value.toFixed(2)} vs 档案 ${deviation.target.toFixed(2)}（z=${signed}${deviation.z.toFixed(1)}）`,
          )
        }
        const fixes = score.deviations
          .filter((deviation) => Math.abs(deviation.z) > 1.5)
          .map((deviation) => `${deviation.label} 调到 ${(deviation.target * 0.9).toFixed(2)}–${(deviation.target * 1.1).toFixed(2)}`)
        lines.push(fixes.length ? `  建议：${fixes.join('；')}` : '  建议：不需要改动')
      }
      lines.push('', '判定标准：z<1.5 符合、1.5–2.5 边缘、>2.5 不像。这是"与已有素材的距离"，不是绝对美丑分。')
      return { text: lines.join('\n'), images: [] }
    },
  }

for (const tool of [mediaTool, profileTool, checkTool]) {
  ctx.effect(() => ctx.tools.register(tool))
}
}
