/**
 * util.js — 由 index.js 拆出。
 */
import { join } from 'node:path'
import { resolve } from 'node:path'
import { sep } from 'node:path'

/** 面板与插件共用的路由前缀。 */
export const API_PREFIX = '/aesthetic/api'

export function nowIso() {
  return new Date().toISOString()
}

export function clip(text, limit) {
  const value = String(text ?? '')
  return value.length > limit ? `${value.slice(0, limit - 1)}…` : value
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

export function normalizeHex(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return undefined
  const withHash = raw.startsWith('#') ? raw : `#${raw}`
  if (/^#[0-9a-f]{6}$/i.test(withHash)) return withHash.toLowerCase()
  if (/^#[0-9a-f]{3}$/i.test(withHash)) {
    return `#${withHash.slice(1).split('').map((char) => char + char).join('')}`.toLowerCase()
  }
  return undefined
}

/** 类别归一：空值、纯空格都归到默认类别。 */
export function categoryKey(value) {
  return String(value ?? '').trim()
}

export function stripExtension(name) {
  const value = String(name ?? '').trim()
  const index = value.lastIndexOf('.')
  return index > 0 ? value.slice(0, index) : value
}

export function itemKindLabel(kind) {
  if (kind === 'image') return '图片'
  if (kind === 'video') return '视频'
  return '链接'
}

/**
 * 把素材文件名解析成绝对路径，并确保它没有跑到 media 目录外面。
 * store.json 是明文，用户可能手改；一条 `../` 不该能删到别处。
 */
export function safeMediaPath(root, name) {
  const base = resolve(root)
  const target = resolve(base, String(name ?? ''))
  if (target !== base && !target.startsWith(base + sep)) {
    throw new Error(`非法的素材路径：${name}`)
  }
  return target
}
