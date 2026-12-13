/**
 * profile.js — 由 index.js 拆出。
 */
import { join } from 'node:path'
import { nowIso, clip, clamp, normalizeHex, categoryKey } from './util.js'

export function buildFacetText(facets) {
  return facets
    .map(
      (facet) =>
        `${facet.name} ${Math.round(clamp(facet.weight, 0, 1) * 100)}%${facet.description ? ` — ${facet.description}` : ''}`,
    )
    .join('、')
}

export function buildProfileBrief(data, options = {}) {
  const profile = options.profile ?? data.profile ?? data.profiles?.[categoryKey(options.category)]
  if (!profile) return ''
  const selected = Array.isArray(options.facets) && options.facets.length
    ? profile.facets.filter((facet) => options.facets.includes(facet.name))
    : profile.facets
  const lines = [
    `审美档案${profile.category ? `「${profile.category}」` : ''}第 ${profile.revision} 版（基于 ${profile.evidence?.items ?? 0} 个素材，更新于 ${String(profile.updatedAt).slice(0, 10)}）`,
    `总体倾向：${clip(profile.summary || '（尚未成文）', 600)}`,
  ]
  if (selected.length) lines.push(`核心维度：${buildFacetText(selected.slice(0, 6))}`)
  if (profile.palette.length) {
    lines.push(`常用色彩：${profile.palette.slice(0, 6).map((color) => `${color.hex}${color.name ? ` ${color.name}` : ''}`).join('、')}`)
  }
  if (profile.likes.length) lines.push(`偏好：${profile.likes.slice(0, 6).map((entry) => entry.text).join('、')}`)
  if (profile.dislikes.length) lines.push(`避开：${profile.dislikes.slice(0, 6).map((entry) => entry.text).join('、')}`)
  if (profile.notes) lines.push(`补充：${clip(profile.notes, 260)}`)
  return lines.join('\n')
}

export function buildPromptSection(data) {
  const defaultProfile = data.profiles?.['']
  if (!data.settings.enabled || !data.settings.autoApply || !defaultProfile) return ''
  const profile = defaultProfile
  // 这段会进入每个请求的系统提示词，所以只留"够用就停"的最短形态：
  // 一句倾向 + 三个维度 + 三个色 + 三条要避开的。细节留 guidance 现取'
  const parts = []
  if (profile.summary) parts.push(clip(profile.summary, 180))
  if (profile.facets?.length) {
    parts.push(`维度：${profile.facets.slice(0, 3).map((facet) => `${facet.name} ${facet.weight}`).join('、')}`)
  }
  if (profile.palette?.length) {
    parts.push(`色彩：${profile.palette.slice(0, 3).map((color) => color.hex).join(' ')}`)
  }
  if (profile.dislikes?.length) {
    parts.push(`避开：${profile.dislikes.slice(0, 3).map((entry) => entry.text).join('、')}`)
  }
  if (parts.length === 0) return ''
  const categories = Object.keys(data.profiles ?? {}).filter((key) => key !== '')
  if (categories.length > 0) {
    parts.push(`分类档案：${categories.join('、')}（做对应类型的任务时用 guidance 指定）`)
  }
  return [
    '## 用户审美档案（简版）',
    parts.join('\n'),
    '视觉设计任务默认遵循以上倾向；用户本次的明确要求与之冲突时以本次要求为准。要细节时调 aesthetic_profile（action: "guidance"）。',
  ].join('\n')
}

export function buildGuidance(profile, task, facets) {
  const selected = Array.isArray(facets) && facets.length
    ? profile.facets.filter((facet) => facets.includes(facet.name))
    : profile.facets
  const lines = [
    `# 本次任务的审美指引`,
    `任务：${task || '（未填写'}`,
    '',
    buildProfileBrief({ profile }, { facets: selected.map((facet) => facet.name) }),
    '',
    '## 落地规则',
  ]
  const lower = String(task ?? '').toLowerCase()
  const hints = []
  if (/海报|poster|封面|cover|banner|宣传|主视觉|kv/.test(lower)) {
    hints.push('只保留一个视觉焦点，标题与副标题拉开层级；留白要主动，不要用元素填满画面')
    hints.push('先定主色与一个强调色，再决定字体；颜色数量不超过三种（不含黑白灰）。')
  }
  if (/网页|网站|界面|ui|app|小程序|仪表盘|dashboard|web/.test(lower)) {
    hints.push('先定栅格与间距节奏，再上颜色；信息层级用尺寸和留白区分，不靠加边框')
    hints.push('交互状态要克制：一个主操作强调色即可，hover/focus 用同一色系的明度变化')
  }
  if (/视频|短片|剪辑|分镜|video|动画|动效/.test(lower)) {
    hints.push('镜头节奏先紧后松；每个镜头只承担一个信息点，转场统一')
    hints.push('调色跟随档案里的色彩倾向，避免高饱和撞色；字幕与画面留出安全边距')
  }
  if (/logo|标志|品牌|vi|icon|图标/.test(lower)) {
    hints.push('先做黑白剪影验证识别度，再加颜色；缩小到 24px 仍要能认出来')
  }
  if (/插画|illustration|配图|摄影|生成的图|画面|image|海报图/.test(lower)) {
    hints.push('画面光源方向统一，主体与背景的明度差要够；材质细节只放在焦点附近')
  }
  if (hints.length === 0) {
    hints.push('先写 3? 条设计决策（配色、构图、字体、材质、氛围），再动手产出')
    hints.push('每个决策都要能回溯到档案里的一个维度或偏好')
  }
  lines.push(...hints.map((hint, index) => `${index + 1}. ${hint}`))
  if (profile.dislikes.length) {
    lines.push('', `## 明确避开`, profile.dislikes.slice(0, 8).map((entry) => `- ${entry.text}`).join('\n'))
  }
  lines.push('', '## 交付前自检', '- 是否与「避开」清单冲突；- 主色是否来自常用色彩或与之协调；- 去掉装饰后层级是否仍然清楚')
  return lines.join('\n')
}

export function describeProfile(profile) {
  if (!profile) return '还没有审美档案。先添加素材，再让助手分析'
  const lines = [
    buildProfileBrief({ profile }),
    `置信度：${Math.round((profile.confidence ?? 0) * 100)}% · 已分析素材：${profile.evidence?.analyzed ?? 0}/${profile.evidence?.items ?? 0}`,
  ]
  if (profile.keywords?.length) lines.push(`关键词：${profile.keywords.map((entry) => entry.text).join('、')}`)
  lines.push('', `历史版本：${profile.revision}（最近一次 ${String(profile.updatedAt).slice(0, 10)}）`)
  return lines.join('\n')
}

export function mergeTagList(current, incoming, limit = 24, increment = 1) {
  const time = nowIso()
  const map = new Map((Array.isArray(current) ? current : []).map((entry) => [String(entry.text).toLowerCase(), { ...entry }]))
  for (const raw of Array.isArray(incoming) ? incoming : []) {
    const text = String(raw ?? '').trim()
    if (!text) continue
    const key = text.toLowerCase()
    const existing = map.get(key)
    if (existing) {
      existing.count = (existing.count ?? 1) + increment
      existing.lastAt = time
    } else {
      map.set(key, { text, count: Math.max(1, increment), lastAt: time })
    }
  }
  return [...map.values()]
    .sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || a.text.localeCompare(b.text))
    .slice(0, limit)
}

function hexChannels(hex) {
  const value = String(hex ?? '').replace('#', '')
  if (value.length !== 6) return null
  return [0, 2, 4].map((index) => Number.parseInt(value.slice(index, index + 2), 16))
}

/** 两个颜色的通道差之和：>72 基本就是两种颜色了。 */
export function hexDistance(first, second) {
  const a = hexChannels(first)
  const b = hexChannels(second)
  if (!a || !b) return Number.POSITIVE_INFINITY
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])
}

/** 这一批素材里，Pillow 实际量到的所有颜色。 */
export function measuredHexes(data, ids) {
  const hexes = []
  for (const id of Array.isArray(ids) ? ids : []) {
    const item = data.items.find((entry) => entry.id === id)
    for (const color of item?.colorStats?.colors ?? []) {
      if (typeof color.hex === 'string') hexes.push(color.hex)
    }
  }
  return hexes
}

/** 模型报的色值离实测色太远就标记存疑，返回被标记的数量。 */
export function flagUnverifiedPalette(profile, measured, threshold = 72) {
  if (measured.length === 0) return 0
  let flagged = 0
  for (const entry of profile.palette ?? []) {
    const closest = Math.min(...measured.map((hex) => hexDistance(entry.hex, hex)))
    if (closest > threshold) {
      entry.unverified = true
      flagged += 1
    } else if (entry.unverified !== undefined) {
      delete entry.unverified
    }
  }
  return flagged
}

export function mergePalette(current, incoming, increment = 1) {
  const time = nowIso()
  const map = new Map((Array.isArray(current) ? current : []).map((entry) => [entry.hex, { ...entry }]))
  for (const raw of Array.isArray(incoming) ? incoming : []) {
    const hex = normalizeHex(raw?.hex ?? raw)
    if (!hex) continue
    const name = String(raw?.name ?? '').trim()
    const existing = map.get(hex)
    if (existing) {
      existing.count = (existing.count ?? 1) + increment
      if (name) existing.name = name
      existing.lastAt = time
    } else {
      map.set(hex, { hex, name, count: Math.max(1, increment), lastAt: time })
    }
  }
  return [...map.values()].sort((a, b) => (b.count ?? 0) - (a.count ?? 0)).slice(0, 12)
}

export function mergeNotes(current, incoming, limit = 1600) {
  const next = String(incoming ?? '').trim().replace(/\s+/g, ' ')
  if (!next) return String(current ?? '')
  const base = String(current ?? '').trim()
  if (base.includes(next)) return base
  // 新的写在最后；超出预算时从**最旧**的一行删起——旧实现是从尾部截断'
  // 结果把刚写进来的观察丢了'
  const lines = [...base.split('\n').filter(Boolean), `- ${clip(next, 400)}`]
  let text = lines.join('\n')
  while (text.length > limit && lines.length > 1) {
    lines.shift()
    text = lines.join('\n')
  }
  return text
}

/** 置信度：衡量"这批素材和之前的结论有多一致"，而不是"分析了几次"。 */
export function measureConfidence(previous, facets, analyzedImages) {
  const before = new Map((previous?.facets ?? []).map((facet) => [String(facet.name).toLowerCase(), Number(facet.weight ?? 0.5)]))
  const deltas = []
  for (const facet of facets) {
    const old = before.get(String(facet.name).toLowerCase())
    if (old !== undefined) deltas.push(Math.abs(Number(facet.weight) - old))
  }
  // 权重几乎没动 = 这批素材在确认旧结论；大幅移动 = 新证据在改写它'
  const agreement = deltas.length === 0 ? 0.5 : 1 - Math.min(1, (deltas.reduce((a, b) => a + b, 0) / deltas.length) * 2.5)
  const coverage = Math.min(1, analyzedImages / 15)
  return Math.round(clamp(0.20 + 0.45 * agreement + 0.30 * coverage, 0.2, 0.95) * 100) / 100
}

export function mergeProfile(data, input, analyzedIds, freshIds = analyzedIds, category = '') {
  const time = nowIso()
  const key = categoryKey(category)
  const previous = data.profiles[key]
  // 旧版本存档：回退用。只留最近 10 版，每版是完整快照。
  const archive = previous
    ? [...(previous.archive ?? []), JSON.parse(JSON.stringify({ ...previous, archive: undefined }))].slice(-10)
    : []
  const revision = (previous?.revision ?? 0) + 1

  // 给这个类别做分析时，顺手把还没归类的素材收进来——
  // 否则"分析了 8 张图，档案却说基于 0 个素材"。
  if (key) {
    for (const id of analyzedIds) {
      const item = data.items.find((entry) => entry.id === id)
      if (item && !categoryKey(item.category)) item.category = key
    }
  }

  const facets = new Map((previous?.facets ?? []).map((facet) => [String(facet.name).toLowerCase(), { ...facet }]))

  // 证据按"这次真的新看了多少张"计票，而不是"跑了几次分析"。
  // 30 张图的一批和 2 张图的一批不该等权'
  const freshWeight = Math.max(0, freshIds.length)
  const increment = freshWeight > 0 ? 1 : 0

  for (const raw of Array.isArray(input.dimensions) ? input.dimensions : []) {
    const name = String(raw?.name ?? '').trim()
    if (!name) continue
    const key = name.toLowerCase()
    const weight = clamp(Number(raw?.weight ?? 0.5), 0, 1)
    const description = String(raw?.description ?? '').trim()
    const existing = facets.get(key)
    if (existing) {
      if (freshWeight > 0) {
        const before = Math.max(1, Number(existing.evidence ?? 1))
        const total = before + freshWeight
        existing.weight = Math.round(((Number(existing.weight) * before + weight * freshWeight) / total) * 100) / 100
        existing.evidence = total
      }
      if (description) existing.description = description
      existing.updatedAt = time
    } else {
      facets.set(key, { name, description, weight, evidence: Math.max(1, freshWeight), updatedAt: time })
    }
  }

  const facetList = [...facets.values()]
    .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name))
    .slice(0, 12)

  const summary = String(input.summary ?? '').trim()
    ? clip(String(input.summary).trim(), 900)
    : previous?.summary ?? ''

  const evidenceItems = data.items.filter((item) => categoryKey(item.category) === key)
  const analyzedImages = evidenceItems.filter((item) => item.kind === 'image' && item.status === 'analyzed').length
  const profile = {
    revision,
    archive,
    category: key,
    summary,
    facets: facetList,
    palette: mergePalette(previous?.palette, input.palette, increment),
    likes: mergeTagList(previous?.likes, input.likes, 24, increment),
    dislikes: mergeTagList(previous?.dislikes, input.dislikes, 16, increment),
    keywords: mergeTagList(previous?.keywords, input.keywords, 24, increment),
    notes: mergeNotes(previous?.notes, input.notes),
    confidence: measureConfidence(previous, facetList, analyzedImages),
    evidence: {
      items: evidenceItems.length,
      images: evidenceItems.filter((item) => item.kind === 'image').length,
      videos: evidenceItems.filter((item) => item.kind === 'video').length,
      links: evidenceItems.filter((item) => item.kind === 'link').length,
      analyzed: evidenceItems.filter((item) => item.status === 'analyzed').length,
      analyses: revision,
      lastBatch: freshWeight,
    },
    createdAt: previous?.createdAt ?? time,
    updatedAt: time,
  }

  // 色值必须落在实测色附近，否则标记存疑——模型可以描述颜色，但不该编造色号。
  flagUnverifiedPalette(profile, measuredHexes(data, analyzedIds))

  for (const id of analyzedIds) {
    const item = data.items.find((entry) => entry.id === id)
    if (!item) continue
    item.status = 'analyzed'
    item.analyzedAt = time
    item.analysis = { revision, at: time }
  }
  profile.evidence.analyzed = data.items.filter((item) => item.status === 'analyzed').length

  data.profiles[key] = profile
  data.history.push({
    revision,
    category: key,
    at: time,
    summary,
    itemCount: evidenceItems.length,
    added: analyzedIds.length,
    fresh: freshWeight,
  })
  data.history = data.history.slice(-20)
  return profile
}

export function publicProfile(profile, data) {
  if (!profile) return null
  return {
    revision: profile.revision,
    summary: profile.summary,
    facets: profile.facets,
    palette: profile.palette,
    likes: profile.likes,
    dislikes: profile.dislikes,
    keywords: profile.keywords,
    notes: profile.notes,
    confidence: profile.confidence,
    evidence: profile.evidence,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
    brief: buildProfileBrief(data),
  }
}

export function publicSnapshot(data) {
  const items = data.items
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 300)
    .map((item) => ({
      id: item.id,
      kind: item.kind,
      title: item.title,
      category: categoryKey(item.category),
      note: item.note ?? '',
      // 面板要靠这两个字段决定"能不能内嵌播放"：
      // 只有本地文件才能播；从链接抽帧的素材没有文件，只能看帧。
      hasFile: Boolean(item.file),
      frames: Array.isArray(item.frames) ? item.frames.length : 0,
      colorStats: item.colorStats ?? null,
      url: item.url ?? null,
      mime: item.mime ?? null,
      bytes: item.bytes ?? null,
      status: item.status,
      createdAt: item.createdAt,
      analyzedAt: item.analyzedAt ?? null,
    }))
  return {
    settings: {
      enabled: data.settings.enabled,
      autoApply: data.settings.autoApply,
      maxImageMB: data.settings.maxImageMB,
      maxVideoMB: data.settings.maxVideoMB,
    },
    stats: {
      total: data.items.length,
      new: data.items.filter((item) => item.status === 'new').length,
      analyzed: data.items.filter((item) => item.status === 'analyzed').length,
      images: data.items.filter((item) => item.kind === 'image').length,
      videos: data.items.filter((item) => item.kind === 'video').length,
      links: data.items.filter((item) => item.kind === 'link').length,
    },
    items,
    // profile 保留给旧的面板读取（默认类别），profiles 是新结构。
    profile: publicProfile(data.profiles[''], data),
    profiles: Object.fromEntries(
      Object.entries(data.profiles).map(([key, value]) => [key, publicProfile(value, data)]),
    ),
    // 候选类别 = 素材上出现过的 + 已建档的（素材删了也应该还能选到）
    categories: [
      ...new Set([
        ...Object.keys(data.profiles ?? {}),
        ...data.items.map((item) => categoryKey(item.category)),
      ]),
    ]
      .filter(Boolean)
      .sort(),
    history: data.history.slice(-8).reverse(),
  }
}

/**
 * 把实测色板写进分析请求：模型不再需要"看着说颜色"，
 * 明暗三个数值也直接给出了暗调/灰调/高对比的判断依据。
 */
function measuredColorLines(items) {
  const measured = (Array.isArray(items) ? items : []).filter((item) => item.colorStats?.colors?.length)
  if (measured.length === 0) return []
  const lines = ['', '实测色彩（Pillow 量化得出，palette 直接从这里取，不要自己猜色）：']
  for (const item of measured) {
    const stats = item.colorStats
    const colors = stats.colors
      .slice(0, 5)
      .map((color) => `${color.hex} ${Math.round(color.share * 100)}%`)
      .join('、')
    lines.push(
      `- ${item.id}（${item.title || item.kind}）：${colors} · 平均亮度 ${stats.luminance} · 平均饱和度 ${stats.saturation} · 对比度 ${stats.contrast}`,
    )
  }
  lines.push('palette 最多 6 个，优先用上面的实测色；描述暗调/灰调/高对比时以这三个数值为准。')
  return lines
}

export function buildAnalyzePrompt(items, category = '') {
  const key = categoryKey(category)
  const ids = items.map((item) => item.id)
  const images = items.filter((item) => item.kind === 'image').length
  const videos = items.filter((item) => item.kind === 'video').length
  const links = items.filter((item) => item.kind === 'link').length
  const learnArgs = key
    ? `action: "learn", category: ${JSON.stringify(key)}`
    : 'action: "learn"'
  return [
    `【审美档案 · 分析请求${key ? ` · ${key}` : ''}】`,
    `我刚加入 ${items.length} 个新素材（图片 ${images}、视频 ${videos}、链接 ${links}），请分析它们并更新我的${key ? `「${key}」` : ''}审美档案。`,
    '',
    '步骤：',
    `1. 调用 aesthetic_media（action: "pending", ids: ${JSON.stringify(ids)}, limit: 8）读取素材；图片和视频帧会随结果一起返回。如果还有未返回的素材，再带上剩余 ids 继续读取。`,
    '2. 逐张观察：色彩与明度、构图与留白、材质与光线、题材与情绪、字体与版式（有文字时）。只看你能看到的内容。',
    '3. 图片会永久留在本会话的历史里，而模型路由的图片预算是有限的：如果本会话已经分析过好几批素材、或对话里本来就有很多截图，就把这次分析交给 subagent（子代理调用 aesthetic_media 与 aesthetic_profile，完成后把结论带回来），避免图片继续堆积在当前会话。',
    '4. 对比已有档案，判断哪些是重复确认、哪些是新倾向、哪些与旧结论冲突。',
    `5. 调用 aesthetic_profile（${learnArgs}），提交合并后的结论，并原样带上 analyzedItemIds。`,
    '',
    '提交要求：',
    '- summary：2–4 句中文，写成一段可复用的审美倾向描述，不要罗列素材。',
    '- dimensions：4–8 个维度，每个含 name、description、weight（0–1）；weight 表示这个维度对整体审美的支配程度。',
    '- palette：3–6 个从画面里真实出现的主色（#rrggbb），可附 name。',
    '- likes / dislikes / keywords：各 3–8 条短语，写具体手法或元素，不写"好看""高级"这类空词。',
    '- notes：本次新发现但还不足以成为维度的观察，可省略。',
    '- 视频和链接：你已读到它们的标题、备注，或（视频）抽出的帧；把它们也写进 analyzedItemIds，summary 里注明依据的充分程度。',
    '- 不要编造看不到的细节；只有标题和备注时，就只依据标题和备注。',
    '',
    '完成后用两三句话说明：这次新增了什么、档案发生了什么变化。',
    ...measuredColorLines(items),
  ].filter(Boolean).join('\n')
}

export function buildApplyPrompt(data, task, facets, category = '') {
  const key = categoryKey(category)
  const guidanceCall = key
    ? `aesthetic_profile（action: "guidance", task: ${JSON.stringify(task)}, category: ${JSON.stringify(key)}）`
    : `aesthetic_profile（action: "guidance", task: ${JSON.stringify(task)}）`
  return [
    '【按我的审美执行任务】',
    `任务：${task}`,
    '',
    `请先调用 ${guidanceCall}，再把下面的审美档案当作本次设计的硬性偏好。`,
    '',
    buildProfileBrief(data, { facets, category: key }),
    '',
    '执行要求：',
    '1. 先给出 3–5 条设计决策（配色、构图、字体、材质、氛围），每条都对应档案里的一个维度或偏好。',
    '2. 再产出结果；不要使用「避开」清单里的元素。',
    '3. 用户本次的明确要求与档案冲突时，以本次要求为准，并在结果里说明取舍。',
  ].join('\n')
}
