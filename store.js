/**
 * store.js — 由 index.js 拆出。
 */
import { copyFile } from 'node:fs/promises'
import { join } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { readFile } from 'node:fs/promises'
import { rename } from 'node:fs/promises'
import { resolve } from 'node:path'
import { writeFile } from 'node:fs/promises'
import { nowIso, categoryKey } from './util.js'

export const DEFAULT_MAX_IMAGE_MB = 40

export const DEFAULT_MAX_VIDEO_MB = 300

export function emptyStore() {
  return {
    version: 1,
    createdAt: nowIso(),
    settings: {
      enabled: true,
      autoApply: true,
      maxImageMB: DEFAULT_MAX_IMAGE_MB,
      maxVideoMB: DEFAULT_MAX_VIDEO_MB,
      updatedAt: null,
    },
    items: [],
    // 按类别分开的档案。空字符串是"默认"这一类。
    profiles: {},
    history: [],
  }
}

export function normalizeStore(raw) {
  const store = emptyStore()
  if (!raw || typeof raw !== 'object') return store
  if (raw.settings && typeof raw.settings === 'object') {
    const settings = store.settings
    if (typeof raw.settings.enabled === 'boolean') settings.enabled = raw.settings.enabled
    if (typeof raw.settings.autoApply === 'boolean') settings.autoApply = raw.settings.autoApply
    if (Number.isFinite(raw.settings.maxImageMB) && raw.settings.maxImageMB > 0) {
      settings.maxImageMB = Math.min(500, Math.round(raw.settings.maxImageMB))
    }
    if (Number.isFinite(raw.settings.maxVideoMB) && raw.settings.maxVideoMB > 0) {
      settings.maxVideoMB = Math.min(2048, Math.round(raw.settings.maxVideoMB))
    }
    settings.updatedAt = raw.settings.updatedAt ?? null
  }
  if (Array.isArray(raw.items)) {
    store.items = raw.items
      .filter((item) => item && typeof item.id === 'string' && typeof item.kind === 'string')
      .map((item) => ({ ...item, category: categoryKey(item.category) }))
  }
  // 迁移：老版本只有一个全局 profile，搬进默认类别。
  if (raw.profiles && typeof raw.profiles === 'object') {
    for (const [key, value] of Object.entries(raw.profiles)) {
      if (value && typeof value === 'object') store.profiles[categoryKey(key)] = value
    }
  } else if (raw.profile && typeof raw.profile === 'object') {
    store.profiles[''] = raw.profile
  }
  if (Array.isArray(raw.history)) store.history = raw.history.slice(-20)
  if (typeof raw.createdAt === 'string') store.createdAt = raw.createdAt
  return store
}

export class Store {
  constructor(directory) {
    this.directory = directory
    this.file = join(directory, 'store.json')
    this.data = undefined
    this.lock = Promise.resolve()
  }

  async load() {
    if (this.data !== undefined) return this.data
    try {
      this.data = normalizeStore(JSON.parse(await readFile(this.file, 'utf8')))
    } catch {
      this.data = emptyStore()
    }
    return this.data
  }

  async read() {
    return this.load()
  }

  mutate(change) {
    const run = async () => {
      await this.load()
      const result = await change(this.data)
      await mkdir(this.directory, { recursive: true })
      const temporary = `${this.file}.tmp`
      // 写之前留一份上一版：这个文件承载的是用户唯一的素材库和档案，
      // 写坏一次就没有第二次机会。
      try {
        await copyFile(this.file, `${this.file}.bak`)
      } catch {
        /* 第一次写入时还没有上一版，正常 */
      }
      await writeFile(temporary, JSON.stringify(this.data, null, 2), 'utf8')
      await rename(temporary, this.file)
      return result
    }
    this.lock = this.lock.then(run, run)
    return this.lock
  }
}
