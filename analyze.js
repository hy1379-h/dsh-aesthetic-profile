/**
 * analyze.js — 插件内直接调模型做审美分析（不经过对话）。
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { IMAGE_MIME } from './media.js'
import { buildAnalyzePrompt, mergeProfile } from './profile.js'
import { categoryKey } from './util.js'

export async function runAnalysis({ ctx, store, config, mediaDir, category }) {
  const targetCategory = categoryKey(category)
  const llm = ctx.get('llm')
  const attachmentService = ctx.get('attachments')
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

  content.push({
    type: 'text',
    text: [
      buildAnalyzePrompt(pending, targetCategory),
      '',
      '只输出一个 JSON 对象，不要任何解释、不要代码块围栏：',
      '{"summary":"2-4句中文","dimensions":[{"name":"","description":"","weight":0.8}],',
      '"palette":[{"hex":"#rrggbb","name":""}],"likes":[""],"dislikes":[""],"keywords":[""],"notes":""}',
      'palette 必须从实测色里挑。',
    ].join('\n'),
  })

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

  return store.mutate((current) => {
    const ids = pending.map((item) => item.id)
    return mergeProfile(current, parsed, ids, ids, targetCategory)
  })
}