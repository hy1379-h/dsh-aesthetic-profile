/**
 * index.js — 插件入口：把各模块接起来，注册工具与路由。
 */
import { homedir } from 'node:os'
import { join } from 'node:path'

import { buildPromptSection } from './profile.js'
import { defineRoutes } from './routes.js'
import { normalizeStore, Store } from './store.js'
import { defineTools } from './tools.js'
import { API_PREFIX } from './util.js'

export const inject = ['tools']

const DEFAULT_DATA_DIR = join(homedir(), '.dsh', 'aesthetic-profile')
const SECTION_NAME = 'aesthetic-profile'

export { normalizeVideoUrl } from './media.js'
export { safeMediaPath } from './util.js'

export function apply(ctx, config = {}) {
  const directory = config.dataDir ? String(config.dataDir) : DEFAULT_DATA_DIR
  const mediaDir = join(directory, 'media')
  const store = new Store(directory)
  const cache = { loaded: false }

  const ready = store
    .load()
    .then(() => {
      cache.loaded = true
    })
    .catch(() => {
      cache.loaded = true
    })

  function currentData() {
    return store.data ?? normalizeStore(undefined)
  }

  // Prompt section: a compact, always-current view of the learned taste.
  const systemPrompt = ctx.get('systemPrompt')
  if (systemPrompt) {
    ctx.effect(() =>
      systemPrompt.section({
        name: SECTION_NAME,
        order: 850,
        text: () => {
          if (!cache.loaded) return ''
          return buildPromptSection(currentData())
        },
      }),
    )
  }

  const attachments = () => ctx.get('attachments')
  const analysisBatches = new Map()
  const BATCH_TTL_MS = 30 * 60 * 1000

  defineTools({ ctx, store, config, mediaDir, ready, currentData, attachments, analysisBatches, BATCH_TTL_MS })

  // webServer 可能在插件加载之后才就绪；等它出现再注册路由，否则面板会 404。
  const routeDeps = { ctx, store, config, mediaDir, ready, currentData, analysisBatches }
  let attempts = 0
  const startRoutes = () => {
    if (ctx.get('webServer')) {
      defineRoutes(routeDeps)
      return
    }
    attempts += 1
    if (attempts > 60) return
    const timer = setTimeout(startRoutes, 250)
    ctx.effect(() => () => clearTimeout(timer))
  }
  startRoutes()
}
