/**
 * taste.js — 把素材变成特征向量、聚成多个"审美模式"，并给新设计打分。
 *
 * 关键取舍：
 * - 用多个模式而不是一个中心：审美本来就不是单峰的。
 * - 距离用每个模式内部的离散度归一化（z 分数）：离散大的维度说明你不在乎，扣分就该轻。
 * - 样本少时不硬分模式（每个模式至少 MIN_MODE_SIZE 条）。
 */

const DIMENSIONS = [
  { key: 'luminance', label: '亮度' },
  { key: 'saturation', label: '彩度' },
  { key: 'contrast', label: '明暗跨度' },
  { key: 'edgeDensity', label: '信息密度' },
  { key: 'negativeSpace', label: '留白' },
  { key: 'symmetry', label: '对称' },
  { key: 'balance', label: '平衡' },
  { key: 'bimodal', label: '明暗分布' },
  { key: 'aspect', label: '画幅' },
  { key: 'chroma', label: '色浓度' },
  { key: 'warmth', label: '冷暖' },
  { key: 'hueSpread', label: '色相分散' },
]

const MIN_MODE_SIZE = 3
// 参照样本少时离散度接近 0，z 会被除爆（1 张素材也能算出 z=18）。
// 给每个维度一个"合理最小离散度"，让分数在样本少时保持诚实。
const MIN_SPREAD = 0.08

export function hexToHsl(hex) {
  const value = String(hex ?? '').replace('#', '')
  if (value.length !== 6) return null
  const red = Number.parseInt(value.slice(0, 2), 16) / 255
  const green = Number.parseInt(value.slice(2, 4), 16) / 255
  const blue = Number.parseInt(value.slice(4, 6), 16) / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const light = (max + min) / 2
  const delta = max - min
  const sat = delta === 0 ? 0 : delta / (1 - Math.abs(2 * light - 1))
  let hue = 0
  if (delta !== 0) {
    if (max === red) hue = ((green - blue) / delta) % 6
    else if (max === green) hue = (blue - red) / delta + 2
    else hue = (red - green) / delta + 4
    hue *= 60
    if (hue < 0) hue += 360
  }
  return { hue, sat, light }
}

/** 从色板里推出三个色彩关系量：色浓度、冷暖比、色相分散。 */
export function colorRelations(colors) {
  const list = (Array.isArray(colors) ? colors : [])
    .map((entry) => {
      const hsl = hexToHsl(entry?.hex)
      return hsl ? { ...hsl, share: Number(entry.share) || 0 } : null
    })
    .filter(Boolean)
  if (list.length === 0) return { chroma: 0.5, warmth: 0.5, hueSpread: 0.5 }

  const total = list.reduce((sum, entry) => sum + entry.share, 0) || 1
  const weighted = (pick) => list.reduce((sum, entry) => sum + pick(entry) * entry.share, 0) / total

  const chroma = weighted((entry) => entry.sat)
  // 冷暖：色相在 0–60 / 300–360 算暖，120–240 算冷
  const warmth = weighted((entry) => {
    const hue = entry.hue
    if (hue >= 300 || hue < 60) return 1
    if (hue >= 120 && hue < 240) return 0
    if (hue >= 60 && hue < 120) return 0.5
    return 0.35
  })

  // 色相分散：用"圆上距离"的加权标准差，跨过 0° 也不错乱
  const meanHue = weighted((entry) => entry.hue) * (Math.PI / 180)
  let variance = 0
  for (const entry of list) {
    const angle = entry.hue * (Math.PI / 180)
    const diff = Math.atan2(Math.sin(angle - meanHue), Math.cos(angle - meanHue))
    variance += (entry.share / total) * diff * diff
  }
  const hueSpread = Math.min(1, Math.sqrt(variance) / Math.PI)

  return {
    chroma: Math.round(chroma * 1000) / 1000,
    warmth: Math.round(warmth * 1000) / 1000,
    hueSpread: Math.round(hueSpread * 1000) / 1000,
  }
}

/** 把一次测量的结果变成固定顺序的向量；缺项返回 null。 */
export function toVector(stats) {
  if (!stats || !stats.features) return null
  const relations = colorRelations(stats.colors)
  const raw = {
    luminance: stats.luminance,
    saturation: stats.saturation,
    contrast: stats.contrast,
    edgeDensity: stats.features.edgeDensity,
    negativeSpace: stats.features.negativeSpace,
    symmetry: stats.features.symmetry,
    balance: stats.features.balance,
    bimodal: stats.features.bimodal,
    aspect: stats.features.aspect,
    chroma: relations.chroma,
    warmth: relations.warmth,
    hueSpread: relations.hueSpread,
  }
  const vector = []
  for (const { key } of DIMENSIONS) {
    const value = Number(raw[key])
    if (!Number.isFinite(value)) return null
    vector.push(value)
  }
  return vector
}

function distance(first, second) {
  let sum = 0
  for (let index = 0; index < first.length; index += 1) {
    const diff = first[index] - second[index]
    sum += diff * diff
  }
  return Math.sqrt(sum / first.length)
}

function centroidOf(vectors) {
  const size = vectors[0].length
  const center = new Array(size).fill(0)
  for (const vector of vectors) {
    for (let index = 0; index < size; index += 1) center[index] += vector[index]
  }
  return center.map((value) => value / vectors.length)
}

function spreadOf(vectors, center) {
  const size = center.length
  const spread = new Array(size).fill(0)
  for (const vector of vectors) {
    for (let index = 0; index < size; index += 1) spread[index] += (vector[index] - center[index]) ** 2
  }
  return spread.map((value) => Math.sqrt(value / vectors.length))
}

function kmeans(vectors, k, iterations = 20) {
  // 用最远点初始化，避免所有初值挤在一起
  const centers = [vectors[0].slice()]
  while (centers.length < k) {
    let best = null
    let bestDistance = -1
    for (const vector of vectors) {
      const nearest = Math.min(...centers.map((center) => distance(vector, center)))
      if (nearest > bestDistance) {
        bestDistance = nearest
        best = vector
      }
    }
    centers.push(best.slice())
  }

  let assignment = new Array(vectors.length).fill(0)
  for (let round = 0; round < iterations; round += 1) {
    let moved = false
    vectors.forEach((vector, index) => {
      let bestIndex = 0
      let bestValue = Number.POSITIVE_INFINITY
      centers.forEach((center, centerIndex) => {
        const value = distance(vector, center)
        if (value < bestValue) {
          bestValue = value
          bestIndex = centerIndex
        }
      })
      if (assignment[index] !== bestIndex) moved = true
      assignment[index] = bestIndex
    })
    for (let centerIndex = 0; centerIndex < k; centerIndex += 1) {
      const members = vectors.filter((_, index) => assignment[index] === centerIndex)
      if (members.length > 0) centers[centerIndex] = centroidOf(members)
    }
    if (!moved) break
  }
  return { centers, assignment }
}

function silhouette(vectors, assignment) {
  const groups = new Map()
  assignment.forEach((group, index) => {
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group).push(index)
  })
  if (groups.size < 2) return 0

  let total = 0
  vectors.forEach((vector, index) => {
    const own = groups.get(assignment[index])
    const a = own.length > 1
      ? own.filter((other) => other !== index).reduce((sum, other) => sum + distance(vector, vectors[other]), 0) / (own.length - 1)
      : 0
    let b = Number.POSITIVE_INFINITY
    for (const [group, members] of groups) {
      if (group === assignment[index]) continue
      const mean = members.reduce((sum, other) => sum + distance(vector, vectors[other]), 0) / members.length
      b = Math.min(b, mean)
    }
    total += (b - a) / Math.max(a, b, 1e-6)
  })
  return total / vectors.length
}

/**
 * 把一批向量聚成模式。样本太少或分不开时，就只有一个模式。
 */
export function buildModes(vectors) {
  const usable = vectors.filter(Boolean)
  if (usable.length === 0) return { modes: [], quality: 0 }

  if (usable.length < MIN_MODE_SIZE * 2) {
    const center = centroidOf(usable)
    return {
      modes: [{ centroid: center, spread: spreadOf(usable, center), size: usable.length }],
      quality: 0,
    }
  }

  let best = { modes: null, quality: -1 }
  for (let k = 1; k <= 3; k += 1) {
    if (usable.length < k * MIN_MODE_SIZE) break
    const { centers, assignment } = kmeans(usable, k)
    const counts = centers.map((_, index) => assignment.filter((group) => group === index).length)
    if (counts.some((count) => count < MIN_MODE_SIZE)) continue

    const quality = k === 1 ? 0 : silhouette(usable, assignment)
    const modes = centers.map((center, index) => {
      const members = usable.filter((_, position) => assignment[position] === index)
      return { centroid: center, spread: spreadOf(members, center), size: members.length }
    })
    if (k === 1 || quality > best.quality) best = { modes, quality }
  }

  if (!best.modes) {
    const center = centroidOf(usable)
    return { modes: [{ centroid: center, spread: spreadOf(usable, center), size: usable.length }], quality: 0 }
  }
  return best
}

/**
 * 给一个向量打分：归到最近模式，逐维算 z，返回偏离最大的几项。
 */
export function scoreVector(modes, vector) {
  if (!modes || modes.length === 0) return null
  let best = null
  modes.forEach((mode, index) => {
    const deviations = vector.map((value, dim) => {
      const spread = Math.max(MIN_SPREAD, mode.spread[dim])
      return (value - mode.centroid[dim]) / spread
    })
    const z = Math.sqrt(deviations.reduce((sum, value) => sum + value * value, 0) / deviations.length)
    if (!best || z < best.z) best = { index, z, deviations }
  })

  const ranked = best.deviations
    .map((value, dim) => ({ dim, z: value, label: DIMENSIONS[dim].label, target: modes[best.index].centroid[dim], value: vector[dim] }))
    .sort((first, second) => Math.abs(second.z) - Math.abs(first.z))
    .slice(0, 3)

  return { modeIndex: best.index, z: Math.round(best.z * 100) / 100, deviations: ranked }
}

export function verdictOf(z) {
  if (z < 1.5) return '符合'
  if (z < 2.5) return '边缘'
  return '不像'
}

/**
 * 把素材展开成参照向量：有逐帧测量就用每一帧（分布才是真的），
 * 否则退回整体测量。逐帧能让"离散度"从 0 变成真实的画面差异。
 */
export function expandItems(items) {
  const vectors = []
  for (const item of Array.isArray(items) ? items : []) {
    const frames = Array.isArray(item.frameStats) ? item.frameStats : []
    if (frames.length > 0) {
      for (const stats of frames) {
        const vector = toVector(stats)
        if (vector) vectors.push({ vector, itemId: item.id })
      }
      continue
    }
    const vector = toVector(item.colorStats)
    if (vector) vectors.push({ vector, itemId: item.id })
  }
  return vectors
}

/**
 * 留一法：每次抽掉一条当"新素材"，用剩下的建模式，看判不判得回来。
 * 返回真实准确率——这是唯一能证明"判断准不准"的数字。
 */
export function leaveOneOut(vectors) {
  const list = (Array.isArray(vectors) ? vectors : []).map((entry) => entry.vector ?? entry).filter(Boolean)
  if (list.length < 4) return { accuracy: 0, samples: list.length, note: '样本太少，低于 4 条无法做留一验证' }

  let hits = 0
  for (let index = 0; index < list.length; index += 1) {
    const rest = list.filter((_, position) => position !== index)
    const { modes } = buildModes(rest)
    const score = scoreVector(modes, list[index])
    if (score && score.z < 2.5) hits += 1
  }
  return { accuracy: hits / list.length, samples: list.length, note: '' }
}

export { DIMENSIONS }
