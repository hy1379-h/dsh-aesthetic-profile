/**
 * media.js — 由 index.js 拆出。
 */
import { extname } from 'node:path'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { open } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { readdir } from 'node:fs/promises'
import { rename } from 'node:fs/promises'
import { resolve } from 'node:path'
import { rm } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { clip, itemKindLabel } from './util.js'

export const IMAGE_MIME = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
}

export const VIDEO_EXT = new Set(['.mp4', '.webm', '.mov', '.m4v', '.ogv', '.ogg', '.mkv', '.avi'])

export const FRAME_COUNT = 8
export const MAX_ANALYSIS_FRAMES = 60

export const FRAME_MAX_HEIGHT = 360

export const VIDEO_MAX_BYTES = 250 * 1024 * 1024

export function sniffImage(buffer) {
  if (!buffer || buffer.length < 12) return undefined
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png'
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg'
  const head = buffer.subarray(0, 12).toString('latin1')
  if (head.startsWith('GIF87a') || head.startsWith('GIF89a')) return 'image/gif'
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') return 'image/webp'
  return undefined
}

export function guessLinkKind(url) {
  const lower = String(url ?? '').toLowerCase()
  if (/\.(png|jpe?g|webp|gif)(?:[?#]|$)/.test(lower)) return 'image'
  if (
    /youtube\.com|youtu\.be|bilibili\.com|douyin\.com|vimeo\.com|ixigua\.com|tiktok\.com|instagram\.com|x\.com|twitter\.com/.test(lower)
    || /\.(mp4|webm|mov|m4v|ogv)(?:[?#]|$)/.test(lower)
  ) {
    return 'video'
  }
  return 'link'
}

export function imageExt(mime) {
  return IMAGE_MIME[mime] ?? '.img'
}

export function videoExtFor(name, mime) {
  const ext = extname(String(name ?? '')).toLowerCase()
  if (VIDEO_EXT.has(ext)) return ext
  const byMime = {
    'video/mp4': '.mp4',
    'video/webm': '.webm',
    'video/quicktime': '.mov',
    'video/ogg': '.ogv',
    'video/x-matroska': '.mkv',
  }
  return byMime[String(mime ?? '').toLowerCase()] ?? '.mp4'
}

/**
 * 把分享链规范化成提取器认的形态。
 * 抖音的手机分享会跳成 `/share/forward/<id>`，yt-dlp 不认这个路径，但认 `/video/<id>`。
 */
export function normalizeVideoUrl(raw) {
  const url = String(raw ?? '').trim()
  const forward = /douyin\.com\/share\/forward\/(\d+)/.exec(url)
  if (forward) return `https://www.douyin.com/video/${forward[1]}`
  return url
}

export async function readHead(file, bytes = 24) {
  const handle = await open(file, 'r')
  try {
    const buffer = Buffer.alloc(bytes)
    const { bytesRead } = await handle.read(buffer, 0, bytes, 0)
    return buffer.subarray(0, bytesRead)
  } finally {
    await handle.close()
  }
}

export function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(header ?? '').trim())
  if (!match) return null
  const [, rawStart, rawEnd] = match
  if (rawStart === '' && rawEnd === '') return null
  let start
  let end
  if (rawStart === '') {
    const suffix = Number(rawEnd)
    if (!Number.isFinite(suffix) || suffix <= 0) return { invalid: true }
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = Number(rawStart)
    end = rawEnd === '' ? size - 1 : Number(rawEnd)
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= size) return { invalid: true }
  return { start, end: Math.min(end, size - 1) }
}

export async function downloadImage(url, byteCap) {
  const response = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(25000),
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) DSH aesthetic-profile' },
  })
  if (!response.ok) throw new Error(`下载失败：HTTP ${response.status}`)
  const declared = Number(response.headers.get('content-length') ?? 0)
  if (declared > byteCap) throw new Error(`远程图片超过上限 ${(byteCap / 1024 / 1024).toFixed(0)} MB`)

  // 边读边计数：先把整个响应读进内存再检查，等于给一个 2GB 的链接留了 OOM 的口子。
  const chunks = []
  let total = 0
  if (response.body) {
    for await (const chunk of response.body) {
      total += chunk.length
      if (total > byteCap) {
        throw new Error(`远程图片超过上限 ${(byteCap / 1024 / 1024).toFixed(0)} MB`)
      }
      chunks.push(Buffer.from(chunk))
    }
  }
  const buffer = Buffer.concat(chunks)
  if (buffer.length === 0) throw new Error('链接内容为空')
  if (buffer.length > byteCap) throw new Error(`远程图片超过上限 ${(byteCap / 1024 / 1024).toFixed(0)} MB`)
  const mime = sniffImage(buffer)
  if (!mime) throw new Error('链接内容不是支持的图片格式（PNG/JPEG/WebP/GIF）')
  return { buffer, mime }
}

/** 跑一个外部进程，带超时与输出上限。只用参数数组，不拼 shell 字符串。 */
export function runProcess(file, args, { timeoutMs = 120000, label = file } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      // yt-dlp 是 Python 程序：不给它固定 UTF-8，中文标题会按控制台代码页输出成乱码。
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
    })
    let stdout = ''
    let stderr = ''
    let settled = false
    const finish = (error, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (error) reject(error)
      else resolve(value)
    }
    const timer = setTimeout(() => {
      child.kill()
      finish(new Error(`${label} 超时`))
    }, timeoutMs)
    // 只保留尾部，防止一个话痨进程把内存吃满'
    child.stdout.on('data', (chunk) => {
      stdout = (stdout + chunk.toString('utf8')).slice(-400_000)
    })
    child.stderr.on('data', (chunk) => {
      stderr = (stderr + chunk.toString('utf8')).slice(-400_000)
    })
    child.on('error', (error) => finish(error))
    child.on('close', (code) => {
      if (code === 0) finish(undefined, { stdout, stderr })
      else finish(new Error(`${label} 退出码 ${code}${(stderr || stdout).trim().slice(-500)}`))
    })
  })
}

export async function resolveYtDlp(configured) {
  if (configured) return String(configured)
  const guesses = [
    join(homedir(), 'AppData', 'Roaming', 'Python', 'Scripts', 'yt-dlp.exe'),
    'D:\\py311\\Scripts\\yt-dlp.exe',
  ]
  for (const guess of guesses) {
    try {
      await stat(guess)
      return guess
    } catch {
      /* 继续找下一个 */
    }
  }
  return 'yt-dlp'
}

export async function resolveFfmpeg(configured) {
  if (configured) return String(configured)
  const bins = join(
    homedir(),
    '.dsh',
    'dsh-runtimes',
    'dsh-primary-runtime',
    'dependencies',
    'python',
    'Lib',
    'site-packages',
    'imageio_ffmpeg',
    'binaries',
  )
  try {
    const names = (await readdir(bins)).filter((name) => /^ffmpeg-.*\.exe$/i.test(name)).sort()
    if (names.length > 0) return join(bins, names[names.length - 1])
  } catch {
    /* 没有 imageio-ffmpeg 就退 PATH */
  }
  return 'ffmpeg'
}

/**
 * 链接 → 元数据 + 若干真实帧。
 * yt-dlp 负责取流，ffmpeg 负责抽帧；抽完就把源文件删掉，只留帧'
 */
export async function grabVideoFrames(url, { ytdlp, ffmpeg, workDir, pathFor, extraYtDlpArgs = [] }) {
  let title = ''
  let duration = 0
  try {
    const meta = await runProcess(
      ytdlp,
      ['--no-warnings', '--encoding', 'utf-8', '--skip-download', '--print', '%(title)s\t%(duration)s', ...extraYtDlpArgs, url],
      { timeoutMs: 60000, label: 'yt-dlp（元数据' },
    )
    const [rawTitle, rawDuration] = String(meta.stdout).trim().split('\t')
    title = (rawTitle ?? '').trim()
    duration = Number(rawDuration) || 0
  } catch {
    /* 元数据拿不到不阻断：标题可以退 URL */
  }

  const temporary = join(workDir, `grab_${randomUUID().slice(0, 8)}`)
  await mkdir(temporary, { recursive: true })
  try {
    await runProcess(
      ytdlp,
      [
        '--no-playlist',
        '--no-warnings',
        '--encoding',
        'utf-8',
        '--no-progress',
        '-f',
        `bv*[height<=${FRAME_MAX_HEIGHT}]+ba/b[height<=${FRAME_MAX_HEIGHT}]/b`,
        '--max-filesize',
        String(VIDEO_MAX_BYTES),
        '-o',
        join(temporary, 'v.%(ext)s'),
        ...extraYtDlpArgs,
        url,
      ],
      { timeoutMs: 300000, label: 'yt-dlp（下载）' },
    )
    const downloaded = (await readdir(temporary)).filter((name) => /^v\./.test(name))
    if (downloaded.length === 0) throw new Error('下载完成但没有找到视频文')
    const source = join(temporary, downloaded[0])

    // 采样策略：尽量 1 fps、最多 60 帧——帧太稀就看不出节奏，太密则白占磁盘。
    // 前 8 帧仍然够"看风格"，后面的帧用来算剪辑节奏。
    const sampleFps = duration > 0
      ? Math.min(1, Math.max(0.0001, MAX_ANALYSIS_FRAMES / Math.max(1, duration)))
      : 1
    const frameCount = duration > 0
      ? Math.min(MAX_ANALYSIS_FRAMES, Math.max(FRAME_COUNT, Math.round(duration * sampleFps)))
      : FRAME_COUNT
    await runProcess(
      ffmpeg,
      [
        '-y',
        '-i',
        source,
        '-vf',
        `fps=${sampleFps.toFixed(6)},scale=960:-2`,
        '-frames:v',
        String(frameCount),
        '-q:v',
        '3',
        join(temporary, 'f%02d.jpg'),
      ],
      { timeoutMs: 180000, label: 'ffmpeg（抽帧）' },
    )
    const frames = (await readdir(temporary)).filter((name) => /^f\d+\.jpg$/.test(name)).sort()
    if (frames.length === 0) throw new Error('没有抽出任何画面（视频可能只有音频）')

    const stored = []
    for (const [index, name] of frames.entries()) {
      const target = pathFor(index)
      await rename(join(temporary, name), target.file)
      stored.push({ file: target.name, mime: 'image/jpeg' })
    }
    return { title: title || url, duration, frames: stored }
  } finally {
    await rm(temporary, { recursive: true, force: true })
  }
}

export function toImageValue(ref) {
  return {
    attachmentId: ref.attachmentId,
    mediaType: ref.mediaType,
    bytes: ref.bytes,
    width: ref.width,
    height: ref.height,
    ...ref.name === undefined ? {} : { name: ref.name },
  }
}

export function describeItem(item) {
  const parts = [
    `${itemKindLabel(item.kind)}《${item.title || '未命名'}》`,
    item.status === 'analyzed' ? '已分' : '新素',
    new Date(item.createdAt).toLocaleString('zh-CN', { hour12: false }),
  ]
  if (item.url) parts.push(item.url)
  const lines = [`[${item.id}] ${parts.join(' · ')}`]
  if (item.note) lines.push(`  备注：${clip(item.note, 300)}`)
  if (item.videoStats) {
    const stats = item.videoStats
    const drift = stats.hueDrift === null || stats.hueDrift === undefined ? '' : ` · 色彩漂移 ${stats.hueDrift}°`
    lines.push(
      `  剪辑节奏：变化强度 ${stats.meanChange} · 跳变 ${stats.jumps} 次`
      + `（占 ${Math.round((stats.jumpRate ?? 0) * 100)}%）· 亮度摆动 ${stats.brightnessSwing}${drift}`,
    )
  }
  if (item.kind === 'video') {
    const frameCount = Array.isArray(item.frames) ? item.frames.length : 0
    if (frameCount > 0) {
      lines.push(`  说明：这是从视频里抽出的 ${frameCount} 帧画面，随本次结果一起返回，可以直接按画面分析。`)
    } else {
      lines.push('  说明：这是一个视频，没有抽帧。若它有链接，可用 aesthetic_media action="grab" 重新抽帧；否则只依据标题与备注，不要编造画面内容。')
    }
  }
  return lines.join('\n')
}

/**
 * 找到能跑 Pillow 的 Python。优先用 DSH 自带的运行时，其次 PATH。
 */
export async function resolvePython(configured) {
  if (configured) return String(configured)
  const guesses = [
    join(homedir(), '.dsh', 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'python', 'python.exe'),
    'D:\\py311\\python.exe',
  ]
  for (const guess of guesses) {
    try {
      await stat(guess)
      return guess
    } catch {
      /* 继续找 */
    }
  }
  return 'python'
}

/**
 * 用 Pillow 量出真实主色与明暗统计——颜色应该是算出来的，不是模型"看"出来的。
 */
export async function measurePalette({ python, files, timeoutMs = 60000 }) {
  if (!Array.isArray(files) || files.length === 0) throw new Error('没有可测量的图片')
  const script = fileURLToPath(new URL('./palette.py', import.meta.url))
  const { stdout } = await runProcess(python, [script, ...files], { timeoutMs, label: '调色板测量' })
  const line = String(stdout).trim().split('\n').filter(Boolean).pop()
  const parsed = JSON.parse(line)
  if (parsed?.error) throw new Error(parsed.error)
  return parsed
}

/**
 * 静态分析一个网页的设计语言：色板、字号阶梯、间距刻度、圆角与阴影一致性。
 * 只读 HTML/CSS，不做渲染——所以它描述的是"代码里怎么写的"，不是"看起来如何"。
 */
export async function analyzePage(url, timeoutMs = 15000) {
  const response = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) DSH aesthetic-profile' },
  })
  if (!response.ok) throw new Error(`页面读取失败：HTTP ${response.status}`)
  const html = (await response.text()).slice(0, 2_000_000)

  const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join('\n')
  const inline = [...html.matchAll(/style\s*=\s*"([^"]+)"/gi)].map((match) => match[1]).join(';')
  const text = `${css};${inline}`

  const tally = (values) => {
    const counts = new Map()
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
    return [...counts.entries()].sort((first, second) => second[1] - first[1])
  }

  const colorValues = [
    ...text.matchAll(/#[0-9a-fA-F]{3,8}\b/g),
  ].map((match) => match[0].toLowerCase())
  const rgbValues = [...text.matchAll(/rgba?\([^)]{3,40}\)/gi)].map((match) => match[0].toLowerCase().replace(/\s+/g, ''))
  const colors = tally([...colorValues, ...rgbValues]).slice(0, 10)

  const fontSizes = tally(
    [...text.matchAll(/font-size\s*:\s*([\d.]+)(px|rem|em)/gi)].map((match) => `${Number(match[1])}${match[2].toLowerCase()}`),
  ).slice(0, 10)

  const spacing = [...text.matchAll(/(?:margin|padding|gap)(?:-[a-z]+)?\s*:\s*([^;}]+)/gi)]
    .flatMap((match) => (match[1].match(/-?[\d.]+px/g) ?? []).map((value) => Number.parseFloat(value)))

  const radii = tally([...text.matchAll(/border-radius\s*:\s*([^;}]+)/gi)].map((match) => match[1].trim())).slice(0, 6)
  const shadows = (text.match(/box-shadow\s*:/gi) ?? []).length

  const onGrid = spacing.filter((value) => value > 0 && Math.abs(value % 4) < 0.01).length
  const gridRatio = spacing.length > 0 ? onGrid / spacing.length : 0

  const lines = [
    `页面：${url}`,
    `颜色（按出现次数）：${colors.map(([value, count]) => `${value}×${count}`).join('、') || '未找到显式色值'}`,
    `字号阶梯：${fontSizes.map(([value, count]) => `${value}×${count}`).join('、') || '未找到'}`,
    `间距样本：${spacing.length} 个，其中 ${Math.round(gridRatio * 100)}% 是 4 的倍数${spacing.length ? `（4px 网格）` : ''}`,
    `圆角：${radii.map(([value]) => value).join('、') || '没有'}`,
    `阴影：${shadows} 处`,
  ]

  return {
    text: lines.join('\n'),
    metrics: {
      colors: colors.map(([value, count]) => ({ value, count })),
      fontSizes: fontSizes.map(([value, count]) => ({ value, count })),
      spacingCount: spacing.length,
      gridRatio: Math.round(gridRatio * 100) / 100,
      radii: radii.map(([value]) => value),
      shadows,
    },
  }
}

/**
 * 从帧序列里量剪辑节奏：变化强度、跳变次数、亮度摆动、色彩漂移。
 * 基于采样帧，不是逐帧解码——所以是"节奏"，不是精确的镜头切分。
 */
export async function measureVideo({ python, files, timeoutMs = 60000 }) {
  if (!Array.isArray(files) || files.length < 2) throw new Error('帧数不足')
  const script = fileURLToPath(new URL('./video.py', import.meta.url))
  const { stdout } = await runProcess(python, [script, ...files], { timeoutMs, label: '剪辑节奏测量' })
  const line = String(stdout).trim().split('\n').filter(Boolean).pop()
  const parsed = JSON.parse(line)
  if (parsed?.error) throw new Error(parsed.error)
  return parsed
}

/** 找一个能无头渲染的浏览器。 */
export async function resolveBrowser(configured) {
  if (configured) return String(configured)
  const guesses = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ]
  for (const guess of guesses) {
    try {
      await stat(guess)
      return guess
    } catch {
      /* 继续找 */
    }
  }
  return 'chrome'
}

/** 用无头浏览器把页面渲染成截图，之后就能按图片测。 */
export async function renderPage({ browser, url, outFile, width = 1440, height = 900, timeoutMs = 45000 }) {
  await runProcess(
    browser,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      `--window-size=${width},${height}`,
      '--virtual-time-budget=5000',
      `--screenshot=${outFile}`,
      url,
    ],
    { timeoutMs, label: '页面渲染' },
  )
  const info = await stat(outFile)
  if (!info.size) throw new Error('渲染出来是空文件')
  return outFile
}
