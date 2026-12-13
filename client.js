/**
 * Client half of the aesthetic-profile bundle: a chip under the composer and a
 * floating panel with three tabs — media, profile, apply. All state comes from
 * the Host half over same-origin HTTP; media thumbnails stream from it too.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-aesthetic-profile',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const API = '/aesthetic/api'

    const DICT = {
      zh: {
        chip: '审美',
        title: '我的审美档案',
        subtitle: '上传素材，让 AI 慢慢看懂你喜欢什么',
        tabMedia: '素材',
        tabProfile: '档案',
        tabApply: '应用',
        loading: '读取中…',
        retry: '重试',
        loadFailed: '读取失败：',
        dropTitle: '把图片或视频拖到这里',
        dropHint: '也可以点击选择文件。图片会直接交给 AI 看；视频只保存文件与说明。',
        pick: '选择文件',
        uploading: '上传中',
        addLink: '添加链接',
        linkPlaceholder: '粘贴视频或网页链接',
        notePlaceholder: '标题 / 备注（可选）',
        add: '添加',
        emptyMedia: '还没有素材。先加几张你喜欢的图、视频或链接。',
        image: '图片',
        video: '视频',
        link: '链接',
        isNew: '新素材',
        isAnalyzed: '已分析',
        delete: '删除',
        confirmDelete: '确认删除？',
        cancel: '取消',
        analyze: '分析新增素材',
        analyzeHint: '会在当前会话里让 AI 逐张查看这些素材，并更新档案。',
        analyzeQueued: '已发给当前会话，AI 正在分析…',
        addFirst: '先在上方添加素材，再来分析。',
        profileUpdated: '档案已更新到第 {n} 版。',
        analysisSlow: '还没有看到档案更新。打开会话看看分析是否完成，或稍后再回来查看。',
        noSession: '请在会话内打开这个面板。',
        noNew: '没有新素材可分析。',
        profileEmptyTitle: '档案还没有形成',
        profileEmptyBody: '先添加素材，再点「分析新增素材」。AI 会从你能看到的图片开始，逐步总结色彩、构图、材质和情绪倾向。',
        goMedia: '去添加素材',
        revision: '第 {n} 版',
        confidence: '置信度 {n}%',
        basedOn: '基于 {n} 个素材 · 已分析 {m} 个',
        updatedAt: '更新于 {t}',
        summary: '总体倾向',
        facets: '核心维度',
        palette: '常用色彩',
        likes: '偏好',
        dislikes: '避开',
        keywords: '关键词',
        notes: '补充观察',
        history: '版本记录',
        historyLine: '第 {n} 版 · {t} · 新增分析 {m} 项',
        reset: '清空档案',
        confirmReset: '确认清空？',
        resetDone: '档案已清空，素材保留。',
        autoApply: '自动应用到设计任务',
        autoApplyOn: '开',
        autoApplyOff: '关',
        autoApplyHint: '开启后，每个会话的提示词都会带上这份档案；关闭后只在明确要求时使用。',
        taskLabel: '这次要做什么？',
        taskPlaceholder: '例如：给新品做一张 1080×1440 的海报，主视觉偏冷色、留白多。',
        facetsLabel: '这次重点使用哪些维度',
        apply: '按这个审美执行',
        applyQueued: '已发给当前会话。',
        copyBrief: '复制审美简报',
        copied: '已复制',
        copyFailed: '复制失败',
        brief: '简报预览',
        noProfile: '档案为空，先去「档案」页完成一次分析。',
        uploadTooLarge: '文件太大：{name}（上限 {mb} MB）',
        uploadFailed: '上传失败：',
        linkFailed: '添加失败：',
        queuedCount: '{n} 项新素材',
        close: '关闭',
        all: '全部',
        none: '不选',
        settings: '设置',
        imageOnly: '支持 PNG / JPEG / WebP / GIF；单张上限 {mb} MB',
        videoOnly: '支持 mp4 / webm / mov 等；单个上限 {mb} MB',
        copyPrompt: '复制分析指令',
        fallbackHint: '当前环境无法自动发进会话。指令已准备好，可复制后手动粘贴。',
        linkAdded: '链接已添加。',
        removed: '已删除。',
        analyzeRunning: '分析进行中…',
      },
      en: {
        chip: 'Aesthetic',
        title: 'My aesthetic profile',
        subtitle: 'Add media and let AI learn what you like',
        tabMedia: 'Media',
        tabProfile: 'Profile',
        tabApply: 'Apply',
        loading: 'Loading…',
        retry: 'Retry',
        loadFailed: 'Cannot load: ',
        dropTitle: 'Drop images or videos here',
        dropHint: 'Or click to choose files. Images are shown to the AI; videos are stored with their description.',
        pick: 'Choose files',
        uploading: 'Uploading',
        addLink: 'Add link',
        linkPlaceholder: 'Paste a video or page URL',
        notePlaceholder: 'Title / note (optional)',
        add: 'Add',
        emptyMedia: 'No media yet. Add a few images, videos, or links you like.',
        image: 'Image',
        video: 'Video',
        link: 'Link',
        isNew: 'New',
        isAnalyzed: 'Analyzed',
        delete: 'Delete',
        confirmDelete: 'Delete?',
        cancel: 'Cancel',
        analyze: 'Analyze new media',
        analyzeHint: 'Asks the AI in this session to look at each item and update the profile.',
        analyzeQueued: 'Sent to this session; the AI is analyzing…',
        addFirst: 'Add media above first, then analyze.',
        profileUpdated: 'Profile updated to v{n}.',
        analysisSlow: 'No profile update yet. Check the session or come back later.',
        noSession: 'Open this panel inside a session.',
        noNew: 'No new media to analyze.',
        profileEmptyTitle: 'No profile yet',
        profileEmptyBody: 'Add media, then choose Analyze new media. The AI starts from the images it can see and gradually summarizes color, composition, texture, and mood.',
        goMedia: 'Add media',
        revision: 'v{n}',
        confidence: '{n}% confidence',
        basedOn: '{n} items · {m} analyzed',
        updatedAt: 'Updated {t}',
        summary: 'Overall taste',
        facets: 'Key dimensions',
        palette: 'Palette',
        likes: 'Likes',
        dislikes: 'Avoids',
        keywords: 'Keywords',
        notes: 'Notes',
        history: 'History',
        historyLine: 'v{n} · {t} · {m} new',
        reset: 'Clear profile',
        confirmReset: 'Clear profile?',
        resetDone: 'Profile cleared; media kept.',
        autoApply: 'Apply automatically to design tasks',
        autoApplyOn: 'On',
        autoApplyOff: 'Off',
        autoApplyHint: 'When on, every session prompt carries this profile. When off, it is used only when explicitly requested.',
        taskLabel: 'What are we making?',
        taskPlaceholder: 'e.g. A 1080×1440 poster for a new product: cool palette, generous whitespace.',
        facetsLabel: 'Dimensions to use this time',
        apply: 'Design with this taste',
        applyQueued: 'Sent to this session.',
        copyBrief: 'Copy brief',
        copied: 'Copied',
        copyFailed: 'Copy failed',
        brief: 'Brief preview',
        noProfile: 'The profile is empty. Finish one analysis on the Profile tab first.',
        uploadTooLarge: 'File too large: {name} (limit {mb} MB)',
        uploadFailed: 'Upload failed: ',
        linkFailed: 'Add failed: ',
        queuedCount: '{n} new',
        close: 'Close',
        all: 'All',
        none: 'None',
        settings: 'Settings',
        imageOnly: 'PNG / JPEG / WebP / GIF; up to {mb} MB each',
        videoOnly: 'mp4 / webm / mov and more; up to {mb} MB each',
        copyPrompt: 'Copy analysis prompt',
        fallbackHint: 'This environment cannot send into the session automatically. The prompt is ready to copy.',
        linkAdded: 'Link added.',
        removed: 'Deleted.',
        analyzeRunning: 'Analyzing…',
      },
    }

    const listeners = new Set()
    let open = false
    let sessionId = null
    let lastFocused = null
    const counters = { new: 0, revision: 0, hasProfile: false }
    const counterListeners = new Set()

    function emit() {
      for (const listener of Array.from(listeners)) listener()
    }

    function emitCounters() {
      for (const listener of Array.from(counterListeners)) listener()
    }

    function setOpen(next) {
      if (next && typeof document !== 'undefined') lastFocused = document.activeElement
      open = next
      emit()
      if (!next && lastFocused && typeof lastFocused.focus === 'function') {
        window.setTimeout(() => {
          try {
            lastFocused.focus()
          } catch {
            /* focus target may be gone */
          }
        }, 0)
      }
    }

    function useOpen() {
      const [value, setValue] = React.useState(open)
      React.useEffect(() => {
        const listener = () => setValue(open)
        listeners.add(listener)
        listener()
        return () => listeners.delete(listener)
      }, [])
      return value
    }

    function useCounters() {
      const [value, setValue] = React.useState({ ...counters })
      React.useEffect(() => {
        const listener = () => setValue({ ...counters })
        counterListeners.add(listener)
        listener()
        return () => counterListeners.delete(listener)
      }, [])
      return value
    }

    function useLocale(ctx) {
      const read = () => {
        try {
          const snapshot = ctx.locale && typeof ctx.locale.getSnapshot === 'function'
            ? ctx.locale.getSnapshot()
            : ctx.locale && typeof ctx.locale.getLocale === 'function'
              ? ctx.locale.getLocale()
              : null
          const id = String((snapshot && (snapshot.id || snapshot.locale)) || 'zh').toLowerCase()
          return id.startsWith('en') ? 'en' : 'zh'
        } catch {
          return 'zh'
        }
      }
      const [locale, setLocale] = React.useState(read)
      React.useEffect(() => {
        if (!ctx.locale || typeof ctx.locale.subscribe !== 'function') return undefined
        return ctx.locale.subscribe(() => setLocale(read()))
      }, [])
      return locale
    }

    function fill(text, values) {
      return String(text).replace(/\{(\w+)\}/g, (_match, key) => (values && values[key] !== undefined ? String(values[key]) : `{${key}}`))
    }

    async function requestJson(path, options) {
      const response = await fetch(`${API}${path}`, Object.assign({ credentials: 'same-origin' }, options))
      let data = null
      try {
        data = await response.json()
      } catch {
        data = null
      }
      if (!response.ok) {
        const error = new Error((data && data.error) || `HTTP ${response.status}`)
        error.payload = data
        throw error
      }
      return data
    }

    function getState() {
      return requestJson('/state')
    }

    // Electron 的渲染进程没有 window.prompt（调用直接抛错），所以自己画一个。
function askText(label, defaultValue) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div')
    wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;'
    const box = document.createElement('div')
    box.style.cssText = 'background:var(--dsw-alias-bg-overlay,#1f1f1f);color:var(--dsw-alias-label-primary,#eee);border-radius:12px;padding:16px;width:min(440px,86vw);font-size:13px;box-shadow:0 20px 60px rgba(0,0,0,.5);'
    const title = document.createElement('div')
    title.textContent = label
    title.style.cssText = 'margin-bottom:8px;font-weight:600;'
    const input = document.createElement('textarea')
    input.value = defaultValue || ''
    input.rows = (defaultValue || '').length > 60 ? 5 : 2
    input.style.cssText = 'width:100%;box-sizing:border-box;padding:8px;border-radius:8px;border:1px solid rgba(127,127,127,.45);background:transparent;color:inherit;font:inherit;resize:vertical;line-height:1.5;'
    const row = document.createElement('div')
    row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:12px;'
    const cancel = document.createElement('button')
    cancel.textContent = '取消'
    cancel.style.cssText = 'padding:6px 12px;border-radius:8px;border:1px solid rgba(127,127,127,.45);background:transparent;color:inherit;cursor:pointer;'
    const ok = document.createElement('button')
    ok.textContent = '确定'
    ok.style.cssText = 'padding:6px 12px;border-radius:8px;border:none;background:#3b6ef5;color:#fff;cursor:pointer;'
    const done = (value) => {
      wrap.remove()
      resolve(value)
    }
    ok.onclick = () => done(input.value)
    cancel.onclick = () => done(null)
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') done(input.value)
      if (event.key === 'Escape') done(null)
    })
    row.append(cancel, ok)
    box.append(title, input, row)
    wrap.append(box)
    document.body.append(wrap)
    input.focus()
    input.select()
  })
}

function postJson(path, body) {
      return requestJson(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body || {}),
      })
    }

    function applySnapshot(data, setters) {
      if (!data || !Array.isArray(data.items)) return
      setters.setData(data)
      counters.new = data.stats ? data.stats.new : 0
      counters.revision = data.profile ? data.profile.revision : 0
      counters.hasProfile = Boolean(data.profile)
      emitCounters()
    }

    function uploadOne(file, onProgress, category) {
      return new Promise((resolve, reject) => {
        const kind = file.type && file.type.startsWith('video/')
          ? 'video'
          : /\.(mp4|webm|mov|m4v|ogv|ogg|mkv|avi)$/i.test(file.name || '')
            ? 'video'
            : 'image'
        const xhr = new XMLHttpRequest()
        const suffix = category ? `&category=${encodeURIComponent(category)}` : ''
        xhr.open('POST', `${API}/upload?name=${encodeURIComponent(file.name || 'upload')}&kind=${kind}${suffix}`)
        xhr.setRequestHeader('content-type', file.type || 'application/octet-stream')
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total)
        }
        xhr.onload = () => {
          let data = null
          try {
            data = JSON.parse(xhr.responseText)
          } catch {
            data = null
          }
          if (xhr.status >= 200 && xhr.status < 300) resolve(data)
          else reject(new Error((data && data.error) || `HTTP ${xhr.status}`))
        }
        xhr.onerror = () => reject(new Error('network error'))
        xhr.onabort = () => reject(new Error('aborted'))
        xhr.send(file)
      })
    }

    async function copyText(text) {
      try {
        await navigator.clipboard.writeText(text)
        return true
      } catch {
        try {
          const area = document.createElement('textarea')
          area.value = text
          area.setAttribute('readonly', '')
          area.style.position = 'fixed'
          area.style.top = '-1000px'
          area.style.opacity = '0'
          document.body.appendChild(area)
          area.select()
          const copied = document.execCommand('copy')
          area.remove()
          return copied
        } catch {
          return false
        }
      }
    }

    const CSS = `
.aep-chip { display:inline-flex; align-items:center; gap:6px; height:26px; padding:0 10px; border-radius:999px; border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.28)); background:transparent; color:var(--dsw-alias-label-secondary,#666); font-family:inherit; font-size:12px; line-height:1; cursor:pointer; }
.aep-chip:hover { color:var(--dsw-alias-label-primary,#111); border-color:var(--dsw-alias-border-l2,rgba(127,127,127,.5)); }
.aep-chip[aria-expanded="true"] { color:var(--dsw-alias-brand-primary,#3b6ef5); border-color:var(--dsw-alias-brand-primary,#3b6ef5); }
.aep-chip-mark { width:12px; height:12px; border-radius:50%; border:2px solid currentColor; box-sizing:border-box; position:relative; }
.aep-chip-mark::after { content:""; position:absolute; inset:2px; border-radius:50%; background:currentColor; opacity:.35; }
.aep-chip-mark[data-on="true"] { background:currentColor; }
.aep-chip-mark[data-on="true"]::after { opacity:0; }
.aep-chip-mark[data-on="true"]:hover { opacity:.85; }
.aep-chip-count { min-width:16px; height:16px; padding:0 4px; border-radius:8px; background:var(--dsw-alias-brand-primary,#3b6ef5); color:#fff; font-size:10.5px; display:inline-flex; align-items:center; justify-content:center; box-sizing:border-box; }
.aep-backdrop { position:fixed; inset:0; z-index:70; background:rgba(0,0,0,.28); }
.aep-panel { position:fixed; right:16px; bottom:20px; z-index:71; width:min(760px,calc(100vw - 32px)); height:min(78vh,760px); display:flex; flex-direction:column; background:var(--dsw-alias-bg-overlay,#fff); color:var(--dsw-alias-label-primary,#111); border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.24)); border-radius:16px; box-shadow:0 24px 70px rgba(0,0,0,.32); overflow:hidden; font-family:inherit; font-size:13px; outline:none; }
.aep-head { display:flex; align-items:center; gap:10px; padding:14px 16px 10px; }
.aep-titles { min-width:0; }
.aep-title { font-weight:650; font-size:15px; }
.aep-sub { color:var(--dsw-alias-label-secondary,#666); font-size:11.5px; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.aep-head-actions { margin-left:auto; display:flex; align-items:center; gap:8px; }
.aep-close { border:none; background:transparent; color:var(--dsw-alias-label-secondary,#666); font-family:inherit; font-size:20px; line-height:1; cursor:pointer; padding:2px 7px; border-radius:7px; }
.aep-close:hover { background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.12)); color:var(--dsw-alias-label-primary,#111); }
.aep-tabs { display:flex; gap:4px; padding:0 16px; border-bottom:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.18)); }
.aep-tab { border:none; background:transparent; color:var(--dsw-alias-label-secondary,#666); font-family:inherit; font-size:12.5px; padding:8px 10px; border-bottom:2px solid transparent; cursor:pointer; }
.aep-tab[aria-selected="true"] { color:var(--dsw-alias-label-primary,#111); border-bottom-color:var(--dsw-alias-brand-primary,#3b6ef5); }
.aep-tab-badge { margin-left:5px; color:var(--dsw-alias-brand-primary,#3b6ef5); font-variant-numeric:tabular-nums; }
.aep-body { flex:1; overflow-y:auto; padding:14px 16px 28px; }
.aep-notice { border-radius:9px; padding:8px 10px; margin-bottom:10px; line-height:1.5; font-size:12px; background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.07)); color:var(--dsw-alias-label-secondary,#666); }
.aep-error { border-radius:9px; padding:8px 10px; margin-bottom:10px; line-height:1.5; font-size:12px; background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.07)); color:var(--dsw-alias-state-error-primary,#c62a2f); }
.aep-drop { border:1.5px dashed var(--dsw-alias-border-l2,rgba(127,127,127,.45)); border-radius:12px; padding:22px 16px; text-align:center; cursor:pointer; transition:background .15s,border-color .15s; }
.aep-drop:hover, .aep-drop[data-over="true"] { background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.07)); border-color:var(--dsw-alias-brand-primary,#3b6ef5); }
.aep-drop-title { font-weight:600; }
.aep-drop-hint { color:var(--dsw-alias-label-secondary,#666); font-size:11.5px; line-height:1.55; margin-top:5px; }
.aep-progress { height:4px; border-radius:2px; background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.18)); overflow:hidden; margin-top:10px; }
.aep-progress > div { height:100%; background:var(--dsw-alias-brand-primary,#3b6ef5); transition:width .15s; }
.aep-linkrow { display:flex; gap:6px; margin-top:10px; flex-wrap:wrap; }
.aep-input { flex:1 1 200px; min-width:0; height:30px; border-radius:8px; border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.3)); background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.04)); color:var(--dsw-alias-label-primary,#111); padding:0 9px; font-family:inherit; font-size:12px; outline:none; }
.aep-input:focus { border-color:var(--dsw-alias-brand-primary,#3b6ef5); }
.aep-btn { border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.3)); background:transparent; color:inherit; border-radius:8px; padding:5px 11px; font-family:inherit; font-size:12px; cursor:pointer; white-space:nowrap; }
.aep-btn:hover { border-color:var(--dsw-alias-border-l2,rgba(127,127,127,.55)); }
.aep-btn-primary { border-color:var(--dsw-alias-brand-primary,#3b6ef5); background:var(--dsw-alias-brand-primary,#3b6ef5); color:#fff; }
.aep-btn-primary:hover { opacity:.88; background:var(--dsw-alias-brand-primary,#3b6ef5); color:#fff; }
.aep-btn-danger { border-color:var(--dsw-alias-state-error-primary,#c62a2f); color:var(--dsw-alias-state-error-primary,#c62a2f); }
.aep-btn:disabled { opacity:.5; cursor:default; }
.aep-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:10px; margin-top:14px; }
.aep-card { position:relative; border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.2)); border-radius:10px; overflow:hidden; background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.04)); }
.aep-thumb { width:100%; height:128px; object-fit:cover; display:block; background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.12)); }
.aep-thumb-video { width:100%; height:128px; display:block; background:#000; }
.aep-linkcard { height:128px; padding:12px; box-sizing:border-box; display:flex; flex-direction:column; justify-content:space-between; gap:6px; }
.aep-linkhost { color:var(--dsw-alias-label-secondary,#666); font-size:11px; }
.aep-linktitle { font-weight:600; line-height:1.4; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.aep-cardmeta { padding:7px 9px 9px; }
.aep-cardtitle { font-size:12px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.aep-cardsub { margin-top:3px; color:var(--dsw-alias-label-secondary,#666); font-size:10.5px; display:flex; gap:6px; align-items:center; }
.aep-badge { display:inline-flex; align-items:center; height:16px; padding:0 6px; border-radius:999px; font-size:10px; border:1px solid currentColor; }
.aep-badge-new { color:var(--dsw-alias-brand-primary,#3b6ef5); }
.aep-badge-ok { color:var(--dsw-alias-state-success-primary,#1a7f45); }
.aep-remove { position:absolute; top:6px; right:6px; border:none; border-radius:6px; background:rgba(0,0,0,.55); color:#fff; font-size:12px; padding:4px 8px; min-height:24px; font-family:inherit; cursor:pointer; }
.aep-confirm { position:absolute; top:6px; right:6px; display:flex; gap:4px; padding:3px; border-radius:8px; background:var(--dsw-alias-bg-overlay,#fff); border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.3)); box-shadow:0 6px 18px rgba(0,0,0,.2); z-index:2; }
.aep-confirm .aep-btn { padding:3px 7px; font-size:10.5px; min-height:22px; }
.aep-empty { text-align:center; color:var(--dsw-alias-label-secondary,#666); padding:34px 12px; line-height:1.7; }
.aep-bar { display:flex; align-items:center; gap:10px; flex-wrap:wrap; padding:12px 0 2px; border-top:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.15)); margin-top:14px; }
.aep-barhint { color:var(--dsw-alias-label-secondary,#666); font-size:11px; line-height:1.5; flex:1 1 180px; }
.aep-section { margin-bottom:18px; }
.aep-section-title { font-size:11.5px; letter-spacing:.04em; text-transform:uppercase; color:var(--dsw-alias-label-secondary,#666); margin-bottom:7px; }
.aep-summary { line-height:1.75; font-size:13.5px; }
.aep-metrics { display:flex; gap:14px; flex-wrap:wrap; color:var(--dsw-alias-label-secondary,#666); font-size:11.5px; margin-top:8px; }
.aep-metric { display:inline-flex; align-items:center; gap:5px; }
.aep-dot { width:6px; height:6px; border-radius:50%; background:var(--dsw-alias-brand-primary,#3b6ef5); }
.aep-facet { margin-bottom:10px; }
.aep-facet-head { display:flex; align-items:baseline; gap:8px; }
.aep-facet-name { font-weight:600; font-size:12.5px; }
.aep-facet-weight { margin-left:auto; color:var(--dsw-alias-label-secondary,#666); font-size:11px; font-variant-numeric:tabular-nums; }
.aep-facet-desc { color:var(--dsw-alias-label-secondary,#666); font-size:11.5px; line-height:1.55; margin-top:3px; }
.aep-track { height:4px; border-radius:2px; background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.15)); margin-top:6px; overflow:hidden; }
.aep-fill { height:100%; background:var(--dsw-alias-brand-primary,#3b6ef5); border-radius:2px; }
.aep-swatches { display:flex; gap:8px; flex-wrap:wrap; }
.aep-swatch { display:flex; flex-direction:column; align-items:center; gap:4px; font-size:10px; color:var(--dsw-alias-label-secondary,#666); }
.aep-swatch i { display:block; width:34px; height:34px; border-radius:9px; border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.25)); }
.aep-chips { display:flex; gap:6px; flex-wrap:wrap; }
.aep-tag { display:inline-flex; align-items:center; gap:5px; border-radius:999px; border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.3)); padding:3px 9px; font-size:11.5px; line-height:1.3; background:transparent; color:inherit; font-family:inherit; cursor:default; }
.aep-tag-select { cursor:pointer; }
.aep-tag-avoid { border-color:var(--dsw-alias-state-error-primary,#c62a2f); color:var(--dsw-alias-state-error-primary,#c62a2f); }
.aep-tag-count { opacity:.55; font-size:10px; }
.aep-history { display:flex; flex-direction:column; gap:5px; color:var(--dsw-alias-label-secondary,#666); font-size:11.5px; }
.aep-switch { display:flex; align-items:center; gap:10px; border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.22)); border-radius:10px; padding:10px 12px; }
.aep-switch-text { flex:1; min-width:0; }
.aep-switch-title { font-weight:600; }
.aep-switch-hint { color:var(--dsw-alias-label-secondary,#666); font-size:11px; line-height:1.5; margin-top:3px; }
.aep-toggle { border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.3)); background:transparent; color:var(--dsw-alias-label-secondary,#666); border-radius:999px; padding:4px 11px; font-family:inherit; font-size:11.5px; cursor:pointer; }
.aep-toggle[aria-pressed="true"] { color:var(--dsw-alias-state-success-primary,#1a7f45); border-color:var(--dsw-alias-state-success-primary,#1a7f45); }
.aep-textarea { width:100%; box-sizing:border-box; min-height:92px; resize:vertical; border-radius:10px; border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.3)); background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.04)); color:var(--dsw-alias-label-primary,#111); padding:9px 10px; font-family:inherit; font-size:13px; line-height:1.6; outline:none; }
.aep-textarea:focus { border-color:var(--dsw-alias-brand-primary,#3b6ef5); }
.aep-brief { white-space:pre-wrap; word-break:break-word; border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.22)); border-radius:10px; padding:10px 12px; background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.04)); font-size:11.5px; line-height:1.65; color:var(--dsw-alias-label-secondary,#666); }
.aep-flash { color:var(--dsw-alias-state-success-primary,#1a7f45); font-size:11.5px; }
.aep-row { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
.aep-spacer { flex:1; }
@media (max-width:640px) {
  .aep-panel { right:0; bottom:0; width:100vw; height:88vh; border-radius:16px 16px 0 0; }
  .aep-grid { grid-template-columns:repeat(auto-fill,minmax(130px,1fr)); }
  .aep-sub { display:none; }
}
`

    function Style() {
      return h('style', null, CSS)
    }

    function Chip(props) {
      if (props && props.sessionId) sessionId = props.sessionId
      const opened = useOpen()
      const ctx = props.ctx
      const locale = useLocale(ctx)
      const t = DICT[locale]
      const counts = useCounters()
      // 自动应用的开关：常驻在输入框旁边，一次点击切换，不用打开面板。
      const [autoApply, setAutoApply] = React.useState(null)

      React.useEffect(() => {
        let alive = true
        const refresh = () => {
          getState()
            .then((data) => {
              if (!alive) return
              counters.new = data.stats ? data.stats.new : 0
              counters.revision = data.profile ? data.profile.revision : 0
              counters.hasProfile = Boolean(data.profile)
              setAutoApply(Boolean(data.settings && data.settings.autoApply))
              emitCounters()
            })
            .catch(() => {})
        }
        refresh()
        const timer = window.setInterval(refresh, 30000)
        return () => {
          alive = false
          window.clearInterval(timer)
        }
      }, [])

      return h(
        'span',
        { style: { display: 'inline-flex', alignItems: 'center' } },
        h(Style, { key: 'style' }),
        h(
          'button',
          {
            type: 'button',
            className: 'aep-chip',
            'aria-expanded': opened ? 'true' : 'false',
            title: t.title,
            onClick: () => setOpen(!opened),
          },
          h('span', {
            className: 'aep-chip-mark',
            role: 'checkbox',
            'aria-checked': autoApply === true ? 'true' : 'false',
            'data-on': autoApply === true ? 'true' : 'false',
            title: autoApply === true ? '已开启：设计任务会自动带上审美档案' : '点击开启：设计任务自动带上审美档案',
            style: { cursor: 'pointer' },
            onClick: async (event) => {
              event.stopPropagation()
              event.preventDefault()
              const next = autoApply !== true
              setAutoApply(next)
              try {
                await postJson('/settings', { autoApply: next })
              } catch {
                setAutoApply(!next)
              }
            },
          }),
          t.chip,
          counts.new > 0 ? h('span', { className: 'aep-chip-count' }, String(counts.new)) : null,
        ),
      )
    }

    function Panel(props) {
      const opened = useOpen()
      const ctx = props.ctx
      const locale = useLocale(ctx)
      const t = DICT[locale]
      const [tab, setTab] = React.useState('media')
      const [data, setData] = React.useState(null)
      const [status, setStatus] = React.useState('idle')
      const [error, setError] = React.useState(null)
      const [loadError, setLoadError] = React.useState(null)
      const [busy, setBusy] = React.useState(null)
      const [flash, setFlash] = React.useState(null)
      const [progress, setProgress] = React.useState(0)
      const [dragOver, setDragOver] = React.useState(false)
      const [url, setUrl] = React.useState('')
      const [note, setNote] = React.useState('')
      const [category, setCategory] = React.useState('')
      const [pendingFiles, setPendingFiles] = React.useState([])
      const [editingFacet, setEditingFacet] = React.useState(null)
      const [facetDraft, setFacetDraft] = React.useState('')
      const [editingSummary, setEditingSummary] = React.useState(false)
      const [summaryDraft, setSummaryDraft] = React.useState('')
      const [kindFilter, setKindFilter] = React.useState('all')
      const [categoryFilter, setCategoryFilter] = React.useState('all')
      const [task, setTask] = React.useState('')
      const [facets, setFacets] = React.useState(null)
      const [confirm, setConfirm] = React.useState(null)
      const [expecting, setExpecting] = React.useState(false)
      const [analysisBase, setAnalysisBase] = React.useState(0)
      const [fallbackPrompt, setFallbackPrompt] = React.useState(null)
      const fileInput = React.useRef(null)
      const bodyRef = React.useRef(null)
      const panelRef = React.useRef(null)

      const setters = React.useMemo(() => ({ setData }), [])

      const reload = React.useCallback(
        (silent) => {
          if (!silent) setStatus((current) => (current === 'ready' ? 'ready' : 'loading'))
          getState()
            .then((snapshot) => {
              applySnapshot(snapshot, setters)
              setStatus('ready')
              setLoadError(null)
            })
            .catch((cause) => {
              setStatus('error')
              setLoadError(String((cause && cause.message) || cause))
            })
        },
        [setters],
      )

      React.useEffect(() => {
        if (!opened) return undefined
        reload(false)
        const timer = window.setInterval(() => reload(true), 5000)
        return () => window.clearInterval(timer)
      }, [opened, reload])

      React.useEffect(() => {
        if (!opened) return undefined
        const onKey = (event) => {
          if (event.key !== 'Escape') return
          if (confirm) {
            setConfirm(null)
            return
          }
          setOpen(false)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [opened, confirm])

      React.useEffect(() => {
        if (!flash) return undefined
        const timer = window.setTimeout(() => setFlash(null), 2400)
        return () => window.clearTimeout(timer)
      }, [flash])

      React.useEffect(() => {
        if (bodyRef.current) bodyRef.current.scrollTop = 0
      }, [tab])

      React.useEffect(() => {
        if (!expecting) return undefined
        if (!data) return undefined
        const revision = (data.profile && data.profile.revision) || 0
        if (revision > analysisBase) {
          setExpecting(false)
          setFlash(fill(t.profileUpdated, { n: revision }))
          return undefined
        }
        if (data.stats && data.stats.new === 0) {
          setExpecting(false)
          setFlash(t.analysisSlow)
        }
        return undefined
      }, [expecting, data, analysisBase, t.profileUpdated, t.analysisSlow])

      React.useEffect(() => {
        if (!expecting) return undefined
        const timer = window.setTimeout(() => {
          setExpecting(false)
          setFlash(t.analysisSlow)
        }, 180000)
        return () => window.clearTimeout(timer)
      }, [expecting, t.analysisSlow])

      React.useEffect(() => {
        if (opened && panelRef.current) panelRef.current.focus()
      }, [opened])

      if (!opened) return null

      const settings = (data && data.settings) || { autoApply: true, maxImageMB: 40, maxVideoMB: 300 }
      const items = (data && data.items) || []
      // 选了类别就看那个类别的档案，否则看默认档案。
      const categoryKeyValue = category.trim()
      const profile = data
        ? (categoryKeyValue && data.profiles && data.profiles[categoryKeyValue]) || data.profile
        : null
      const stats = (data && data.stats) || { total: 0, new: 0, analyzed: 0 }
      const newItems = items.filter((item) => item.status === 'new')
      const dateOf = (value) => new Date(value).toLocaleDateString(locale === 'en' ? 'en-US' : 'zh-CN')
      const timeOf = (value) => new Date(value).toLocaleString(locale === 'en' ? 'en-US' : 'zh-CN', { hour12: false })

      const run = async (key, operation) => {
        setBusy(key)
        setError(null)
        try {
          return await operation()
        } catch (cause) {
          const message = String((cause && cause.message) || cause)
          setError(message)
          return null
        } finally {
          setBusy(null)
        }
      }

      // 拖进来的文件先排队：确认类别和备注之后再真正入库。
      const stageFiles = (fileList) => {
        setError(null)
        const files = Array.from(fileList || [])
        if (files.length === 0) return
        setPendingFiles((current) => [...current, ...files])
        setTab('media')
      }

      const confirmUpload = async () => {
        if (pendingFiles.length === 0) return
        const files = pendingFiles.slice()
        setPendingFiles([])
        await uploadFiles(files, { category: category.trim(), note: note.trim() })
      }

      const uploadFiles = async (fileList, options = {}) => {
        const uploadCategory = options.category !== undefined ? options.category : category.trim()
        const uploadNote = options.note !== undefined ? options.note : note.trim()
        setError(null)
        const files = Array.from(fileList || [])
        if (files.length === 0) return
        for (const file of files) {
          const isVideo = (file.type && file.type.startsWith('video/')) || /\.(mp4|webm|mov|m4v|ogv|ogg|mkv|avi)$/i.test(file.name || '')
          const limit = isVideo ? settings.maxVideoMB : settings.maxImageMB
          if (file.size > limit * 1024 * 1024) {
            setError(fill(t.uploadTooLarge, { name: file.name, mb: limit }))
            continue
          }
          setProgress(0)
          setBusy(`upload:${file.name}`)
          try {
            const snapshot = await uploadOne(file, (value) => setProgress(value), uploadCategory)
            if (snapshot) applySnapshot(snapshot, setters)
            if (snapshot && uploadNote) {
              const created = (snapshot.items || []).find((entry) => entry.title === file.name.replace(/\.[^.]+$/, ''))
              if (created) {
                await postJson('/update', { id: created.id, note: uploadNote, category: uploadCategory || created.category || '' })
              }
            }
          } catch (cause) {
            setError(`${t.uploadFailed}${String((cause && cause.message) || cause)}`)
          } finally {
            setBusy(null)
            setProgress(0)
          }
        }
        reload(true)
      }

      const toggleAutoApply = async () => {
        await run('settings', async () => {
          const snapshot = await postJson('/settings', { autoApply: !settings.autoApply })
          applySnapshot(snapshot, setters)
        })
      }

      const addLink = async () => {
        if (!url.trim()) return
        await run('link', async () => {
          const snapshot = await postJson('/link', {
            url: url.trim(),
            note: note.trim(),
            title: note.trim() || undefined,
            category: category.trim() || undefined,
          })
          applySnapshot(snapshot, setters)
          setUrl('')
          setNote('')
          setFlash((snapshot && snapshot.message) || t.linkAdded)
        })
      }

      const removeItem = async (item) => {
        setConfirm(null)
        await run(`remove:${item.id}`, async () => {
          const snapshot = await postJson('/remove', { id: item.id })
          applySnapshot(snapshot, setters)
          setFlash(t.removed)
        })
      }

      // 上传后补备注与分类：拖拽入库之后还能改，不用删了重传。
      // 直接在面板里改档案：总结、删维度、删偏好，不用先跟助手说话。
      const editProfile = async (target) => {
        const summary = await askText('总体倾向（summary）', target.summary || '')
        if (summary === null) return
        const removeDim = await askText(
          `要删除的维度名（可留空）。现有：${(target.facets || []).map((facet) => facet.name).join('、')}`,
          '',
        )
        if (removeDim === null) return
        const removeTag = await askText('要删除的偏好/关键词（可留空）', '')
        if (removeTag === null) return
        await run('profile:edit', async () => {
          const snapshot = await postJson('/profile/edit', {
            category: category.trim() || undefined,
            summary: summary.trim() || undefined,
            removeDimensions: removeDim.trim() ? [removeDim.trim()] : undefined,
            removeTags: removeTag.trim() ? [removeTag.trim()] : undefined,
          })
          applySnapshot(snapshot, setters)
          setFlash((snapshot && snapshot.message) || '已修改档案')
        })
      }

      const saveSummary = async (value) => {
        await run('profile:summary', async () => {
          const snapshot = await postJson('/profile/edit', {
            category: category.trim() || undefined,
            summary: value,
          })
          applySnapshot(snapshot, setters)
          setFlash('总结已更新')
          setEditingSummary(false)
        })
      }

      const setFacetWeight = async (name, weight) => {
        await run('profile:weight', async () => {
          const snapshot = await postJson('/profile/edit', {
            category: category.trim() || undefined,
            dimensions: [{ name, weight }],
          })
          applySnapshot(snapshot, setters)
        })
      }

      const removeTag = async (tagText) => {
        await run('profile:tag', async () => {
          const snapshot = await postJson('/profile/edit', {
            category: category.trim() || undefined,
            removeTags: [tagText],
          })
          applySnapshot(snapshot, setters)
          setFlash('已删除')
        })
      }

      const editItem = async (item) => {
        const note = await askText('备注（可留空）', item.note || '')
        if (note === null) return
        const category = await askText('类别（可留空）', item.category || '')
        if (category === null) return
        await run(`update:${item.id}`, async () => {
          const snapshot = await postJson('/update', { id: item.id, note, category })
          applySnapshot(snapshot, setters)
          setFlash('已保存')
        })
      }

      const analyze = async () => {
        setFallbackPrompt(null)
        if (!sessionId) {
          setError(t.noSession)
          return
        }
        if (newItems.length === 0) {
          setError(t.noNew)
          return
        }
        await run('analyze', async () => {
          try {
            await postJson('/analyze', { sessionId, category: category.trim() || undefined })
          } catch (cause) {
            if (cause && cause.payload && cause.payload.prompt) {
              setFallbackPrompt(cause.payload.prompt)
              setError(t.fallbackHint)
              return
            }
            throw cause
          }
          setAnalysisBase((data && data.profile && data.profile.revision) || 0)
          setExpecting(true)
          setFlash(t.analyzeQueued)
          setTab('profile')
        })
      }

      const applyTaste = async () => {
        setFallbackPrompt(null)
        if (!sessionId) {
          setError(t.noSession)
          return
        }
        if (!task.trim()) return
        await run('apply', async () => {
          try {
            await postJson('/apply', {
              sessionId,
              task: task.trim(),
              facets: facets || undefined,
              category: category.trim() || undefined,
            })
          } catch (cause) {
            if (cause && cause.payload && cause.payload.prompt) {
              setFallbackPrompt(cause.payload.prompt)
              setError(t.fallbackHint)
              return
            }
            throw cause
          }
          setFlash(t.applyQueued)
        })
      }

      const resetProfile = async () => {
        if (confirm !== '__reset__') {
          setConfirm('__reset__')
          window.setTimeout(() => setConfirm((current) => (current === '__reset__' ? null : current)), 3200)
          return
        }
        setConfirm(null)
        await run('reset', async () => {
          const snapshot = await postJson('/profile/reset', {})
          applySnapshot(snapshot, setters)
          setFlash(t.resetDone)
        })
      }

      const brief = (profile && profile.brief) || ''
      const copyBrief = async () => {
        const copied = await copyText(brief)
        setFlash(copied ? t.copied : t.copyFailed)
      }

      const toggleFacet = (name) => {
        const all = profile ? profile.facets.map((facet) => facet.name) : []
        const current = facets || all
        const next = current.includes(name) ? current.filter((entry) => entry !== name) : [...current, name]
        setFacets(next.length === all.length ? null : next)
      }

      const renderNotice = () => {
        if (error) {
          return h(
            'div',
            { className: 'aep-error', role: 'alert' },
            error,
            fallbackPrompt
              ? h(
                  'div',
                  { style: { marginTop: '6px' } },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'aep-btn',
                      onClick: async () => {
                        const copied = await copyText(fallbackPrompt)
                        setFlash(copied ? t.copied : t.copyFailed)
                      },
                    },
                    t.copyPrompt,
                  ),
                )
              : null,
          )
        }
        if (loadError) {
          return h(
            'div',
            { className: 'aep-error', role: 'alert' },
            `${t.loadFailed}${loadError}`,
            h('div', { style: { marginTop: '6px' } }, h('button', { type: 'button', className: 'aep-btn', onClick: () => reload(false) }, t.retry)),
          )
        }
        if (flash) return h('div', { className: 'aep-notice', role: 'status', 'aria-live': 'polite' }, flash)
        if (expecting) return h('div', { className: 'aep-notice', role: 'status', 'aria-live': 'polite' }, t.analyzeRunning)
        return null
      }

      const shownItems = items.filter((item) => {
        if (kindFilter !== 'all' && item.kind !== kindFilter) return false
        if (categoryFilter !== 'all' && (item.category || '') !== categoryFilter) return false
        return true
      })

      const card = (item) => {
        const isImage = item.kind === 'image'
        const isVideo = item.kind === 'video'
        const hostname = (() => {
          try {
            return new URL(item.url).hostname
          } catch {
            return ''
          }
        })()
        const frameCount = Number.isFinite(item.frames) ? item.frames : 0
        // 有本地文件才能内嵌播放；从链接抽帧的素材只有图片帧。
        const hasLocalFile = item.hasFile !== undefined ? item.hasFile : Boolean(item.mime)
        const isRemoteLink = Boolean(item.url) && !hasLocalFile && !isImage && frameCount === 0
        const cardTitle = isRemoteLink
          ? item.title && item.title !== hostname
            ? item.title
            : isVideo
              ? t.video
              : t.link
          : item.title || item.url || t.image
        const mediaUrl = `${API}/media/${encodeURIComponent(item.id)}`
        let thumb
        if (isImage) {
          thumb = h('img', { className: 'aep-thumb', src: mediaUrl, loading: 'lazy', alt: item.title || t.image })
        } else if (isVideo && !hasLocalFile && frameCount > 0) {
          // 抽帧入库的视频：用第一帧当封面，点开原始链接
          thumb = h('img', {
            className: 'aep-thumb',
            src: `${mediaUrl}?frame=0`,
            loading: 'lazy',
            alt: item.title || t.video,
            title: `${t.video} · ${frameCount} 帧`,
          })
        } else if (isVideo && item.url && !hasLocalFile) {
          thumb = h(
            'div',
            { className: 'aep-linkcard' },
            h('div', { className: 'aep-linkhost' }, hostname || t.video),
            h('div', { className: 'aep-linktitle', title: item.url }, item.url),
          )
        } else if (isVideo) {
          thumb = h('video', {
            className: 'aep-thumb-video',
            src: mediaUrl,
            controls: true,
            preload: 'metadata',
            playsInline: true,
          })
        } else {
          thumb = h(
            'div',
            { className: 'aep-linkcard' },
            h('div', { className: 'aep-linkhost' }, hostname || t.link),
            h('div', { className: 'aep-linktitle', title: item.url }, item.url),
          )
        }

        return h(
          'div',
          { className: 'aep-card', key: item.id },
          thumb,
          h(
            'div',
            { className: 'aep-cardmeta' },
            h('div', { className: 'aep-cardtitle', title: cardTitle }, cardTitle),
            h(
              'div',
              { className: 'aep-cardsub' },
              h('span', { className: item.status === 'new' ? 'aep-badge aep-badge-new' : 'aep-badge aep-badge-ok' }, item.status === 'new' ? t.isNew : t.isAnalyzed),
              item.bytes ? h('span', null, `${(item.bytes / 1024 / 1024).toFixed(item.bytes > 10 * 1024 * 1024 ? 0 : 1)} MB`) : null,
              h('span', null, dateOf(item.createdAt)),
              item.url ? h('a', { href: item.url, target: '_blank', rel: 'noreferrer', style: { color: 'inherit', marginLeft: 'auto' } }, '↗') : null,
            ),
            h(
              'button',
              {
                type: 'button',
                style: {
                  marginTop: '6px',
                  padding: '1px 6px',
                  fontSize: '11px',
                  background: 'transparent',
                  color: 'inherit',
                  border: '1px solid currentColor',
                  borderRadius: '4px',
                  opacity: '0.75',
                  cursor: 'pointer',
                },
                onClick: () => editItem(item),
              },
              '编辑',
            ),
          ),
          confirm === item.id
            ? h(
                'div',
                { className: 'aep-confirm', role: 'group', 'aria-label': `${t.delete} ${cardTitle}` },
                h('button', { type: 'button', className: 'aep-btn', onClick: () => setConfirm(null) }, t.cancel),
                h(
                  'button',
                  { type: 'button', className: 'aep-btn aep-btn-danger', disabled: Boolean(busy), onClick: () => removeItem(item) },
                  t.delete,
                ),
              )
            : h(
                'button',
                {
                  type: 'button',
                  className: 'aep-remove',
                  disabled: Boolean(busy),
                  onClick: () => {
                    setConfirm(item.id)
                    window.setTimeout(() => setConfirm((current) => (current === item.id ? null : current)), 5000)
                  },
                  title: t.delete,
                  'aria-label': `${t.delete} ${cardTitle}`,
                },
                '×',
              ),
        )
      }

      let body
      if (status === 'loading') {
        body = h('div', { className: 'aep-empty' }, t.loading)
      } else if (status === 'error' && !data) {
        body = h(
          'div',
          { className: 'aep-empty' },
          `${t.loadFailed}${loadError}`,
          h('div', { style: { marginTop: '10px' } }, h('button', { type: 'button', className: 'aep-btn', onClick: () => reload(false) }, t.retry)),
        )
      } else if (tab === 'media') {
        body = h(
          'div',
          null,
          renderNotice(),
          h(
            'div',
            {
              className: 'aep-drop',
              'data-over': dragOver ? 'true' : 'false',
              role: 'button',
              tabIndex: 0,
              onClick: () => fileInput.current && fileInput.current.click(),
              onKeyDown: (event) => {
                if (event.key === 'Enter' || event.key === ' ') fileInput.current && fileInput.current.click()
              },
              onDragOver: (event) => {
                event.preventDefault()
                setDragOver(true)
              },
              onDragLeave: () => setDragOver(false),
              onDrop: (event) => {
                event.preventDefault()
                setDragOver(false)
                stageFiles(event.dataTransfer && event.dataTransfer.files)
              },
            },
            h('div', { className: 'aep-drop-title' }, t.dropTitle),
            h('div', { className: 'aep-drop-hint' }, t.dropHint),
            h(
              'div',
              { className: 'aep-drop-hint' },
              fill(t.imageOnly, { mb: settings.maxImageMB }),
              ' · ',
              fill(t.videoOnly, { mb: settings.maxVideoMB }),
            ),
            h('input', {
              ref: fileInput,
              type: 'file',
              multiple: true,
              accept: 'image/png,image/jpeg,image/webp,image/gif,video/*',
              style: { display: 'none' },
              onChange: (event) => {
                stageFiles(event.target.files)
                event.target.value = ''
              },
            }),
            busy && String(busy).startsWith('upload:')
              ? h(
                  'div',
                  null,
                  h('div', { className: 'aep-progress' }, h('div', { style: { width: `${Math.round(progress * 100)}%` } })),
                  h('div', { className: 'aep-drop-hint' }, `${t.uploading} ${Math.round(progress * 100)}%`),
                )
              : null,
          ),
          h(
            'div',
            { className: 'aep-linkrow' },
            h('input', {
              className: 'aep-input',
              value: category,
              list: 'aep-category-options',
              placeholder: t.categoryPlaceholder || '类别（可留空）',
              style: { flex: '0 1 130px' },
              onChange: (event) => setCategory(event.target.value),
            }),
            h(
              'datalist',
              { id: 'aep-category-options' },
              ((data && data.categories) || []).map((value) =>
                h('option', { key: value, value }),
              ),
            ),
            h('input', {
              className: 'aep-input',
              value: url,
              placeholder: t.linkPlaceholder,
              onChange: (event) => setUrl(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Enter') addLink()
              },
            }),
            h('input', {
              className: 'aep-input',
              value: note,
              placeholder: t.notePlaceholder,
              style: { flex: '0 1 160px' },
              onChange: (event) => setNote(event.target.value),
            }),
            h('button', { type: 'button', className: 'aep-btn', disabled: busy === 'link' || !url.trim(), onClick: addLink }, t.add),
          ),
          pendingFiles.length > 0
            ? h(
                'div',
                { className: 'aep-section', style: { border: '1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.3))', borderRadius: '10px', padding: '10px', marginBottom: '10px' } },
                h('div', { className: 'aep-section-title' }, `待确认导入（${pendingFiles.length}）`),
                h(
                  'div',
                  { className: 'aep-barhint', style: { marginBottom: '6px' } },
                  '用上方「类别」框填类别，拖拽区的标题/备注会作为备注一起写入。',
                ),
                h(
                  'div',
                  { className: 'aep-chips', style: { marginBottom: '8px' } },
                  pendingFiles.map((file, index) =>
                    h('span', { className: 'aep-tag', key: `${file.name}:${index}` }, file.name),
                  ),
                ),
                h(
                  'div',
                  { style: { display: 'flex', gap: '8px', justifyContent: 'flex-end' } },
                  h('button', { type: 'button', className: 'aep-btn', onClick: () => setPendingFiles([]) }, '全部取消'),
                  h(
                    'button',
                    { type: 'button', className: 'aep-btn aep-btn-primary', onClick: confirmUpload },
                    `确认导入 ${pendingFiles.length} 个`,
                  ),
                ),
              )
            : null,
          h(
            'div',
            { className: 'aep-filters', style: { display: 'flex', gap: '6px', flexWrap: 'wrap', margin: '0 0 10px' } },
            [
              { key: 'all', label: '全部' },
              { key: 'image', label: '图片' },
              { key: 'video', label: '视频' },
              { key: 'link', label: '链接' },
            ].map((option) =>
              h(
                'button',
                {
                  key: option.key,
                  type: 'button',
                  className: kindFilter === option.key ? 'aep-btn aep-btn-primary' : 'aep-btn',
                  onClick: () => setKindFilter(option.key),
                },
                option.label,
              ),
            ),
            ((data && data.categories) || []).length > 0
              ? h('span', { style: { width: '1px', background: 'currentColor', opacity: '.2', margin: '0 4px' } })
              : null,
            (((data && data.categories) || [])).map((value) =>
              h(
                'button',
                {
                  key: `cat:${value}`,
                  type: 'button',
                  className: categoryFilter === value ? 'aep-btn aep-btn-primary' : 'aep-btn',
                  onClick: () => setCategoryFilter(categoryFilter === value ? 'all' : value),
                },
                value,
              ),
            ),
          ),
          shownItems.length === 0
            ? h(
                'div',
                { className: 'aep-empty' },
                items.length === 0
                  ? t.emptyMedia
                  : `当前筛选下没有素材（库里共 ${items.length} 条）`,
                items.length > 0
                  ? h(
                      'div',
                      { style: { marginTop: '10px' } },
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'aep-btn',
                          onClick: () => {
                            setKindFilter('all')
                            setCategoryFilter('all')
                          },
                        },
                        '清除筛选',
                      ),
                    )
                  : null,
              )
            : h('div', { className: 'aep-grid' }, shownItems.map(card)),
          h(
            'div',
            { className: 'aep-bar' },
            h(
              'button',
              {
                type: 'button',
                className: 'aep-btn aep-btn-primary',
                disabled: busy === 'analyze' || newItems.length === 0 || !sessionId,
                onClick: analyze,
              },
              `${t.analyze}${newItems.length ? ` · ${newItems.length}` : ''}`,
            ),
            h(
              'div',
              { className: 'aep-barhint' },
              !sessionId ? t.noSession : items.length === 0 ? t.addFirst : t.analyzeHint,
            ),
          ),
        )
      } else if (tab === 'profile') {
        if (!profile) {
          body = h(
            'div',
            null,
            renderNotice(),
            h('div', { className: 'aep-empty' }, h('div', { className: 'aep-drop-title' }, t.profileEmptyTitle), h('div', { style: { marginTop: '8px' } }, t.profileEmptyBody)),
            h('div', { style: { textAlign: 'center' } }, h('button', { type: 'button', className: 'aep-btn aep-btn-primary', onClick: () => setTab('media') }, t.goMedia)),
          )
        } else {
          const allFacets = profile.facets || []
          body = h(
            'div',
            null,
            renderNotice(),
            h(
              'div',
              { className: 'aep-section' },
              h('div', { className: 'aep-section-title' }, t.summary),
              editingSummary
                ? h(
                    'div',
                    null,
                    h('textarea', {
                      value: summaryDraft,
                      rows: 5,
                      style: {
                        width: '100%',
                        boxSizing: 'border-box',
                        padding: '8px',
                        borderRadius: '8px',
                        border: '1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.35))',
                        background: 'transparent',
                        color: 'inherit',
                        font: 'inherit',
                        lineHeight: '1.6',
                        resize: 'vertical',
                      },
                      onChange: (event) => setSummaryDraft(event.target.value),
                    }),
                    h(
                      'div',
                      { style: { display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '8px' } },
                      h('button', { type: 'button', className: 'aep-btn', onClick: () => setEditingSummary(false) }, '取消'),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'aep-btn aep-btn-primary',
                          onClick: () => saveSummary(summaryDraft),
                        },
                        '保存',
                      ),
                    ),
                  )
                : h(
                    'div',
                    {
                      className: 'aep-summary',
                      title: '点击编辑总倾向',
                      style: { cursor: 'text' },
                      onClick: () => {
                        setSummaryDraft(profile.summary || '')
                        setEditingSummary(true)
                      },
                    },
                    profile.summary || '—',
                  ),
              h(
                'div',
                { className: 'aep-metrics' },
                h('span', { className: 'aep-metric' }, h('span', { className: 'aep-dot' }), fill(t.revision, { n: profile.revision })),
                h('span', { className: 'aep-metric' }, fill(t.confidence, { n: Math.round((profile.confidence || 0) * 100) })),
                h('span', { className: 'aep-metric' }, fill(t.basedOn, { n: profile.evidence.items, m: profile.evidence.analyzed })),
                h('span', { className: 'aep-metric' }, fill(t.updatedAt, { t: timeOf(profile.updatedAt) })),
              ),
            ),
            h(
              'div',
              { className: 'aep-section' },
              h('div', { className: 'aep-section-title' }, t.facets),
              allFacets.length === 0 ? h('div', { className: 'aep-barhint' }, '—') : allFacets.map((facet) =>
                h(
                  'div',
                  { className: 'aep-facet', key: facet.name },
                  h(
                    'div',
                    { className: 'aep-facet-head' },
                    h('span', { className: 'aep-facet-name' }, facet.name),
                    editingFacet === facet.name
                      ? h('input', {
                          type: 'number',
                          min: 0,
                          max: 100,
                          value: facetDraft,
                          autoFocus: true,
                          style: {
                            marginLeft: 'auto',
                            width: '64px',
                            padding: '2px 6px',
                            borderRadius: '6px',
                            border: '1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.4))',
                            background: 'transparent',
                            color: 'inherit',
                            font: 'inherit',
                          },
                          onChange: (event) => setFacetDraft(event.target.value),
                          onBlur: () => {
                            const next = Number(facetDraft)
                            setEditingFacet(null)
                            if (Number.isFinite(next) && next >= 0 && next <= 100) {
                              setFacetWeight(facet.name, Math.round(next) / 100)
                            }
                          },
                          onKeyDown: (event) => {
                            if (event.key === 'Enter') event.currentTarget.blur()
                            if (event.key === 'Escape') setEditingFacet(null)
                          },
                        })
                      : h(
                          'span',
                          {
                            className: 'aep-facet-weight',
                            title: '点击修改权重',
                            style: { cursor: 'pointer' },
                            onClick: () => {
                              setFacetDraft(String(Math.round((facet.weight || 0) * 100)))
                              setEditingFacet(facet.name)
                            },
                          },
                          `${Math.round((facet.weight || 0) * 100)}%`,
                        ),
                  ),
                  facet.description ? h('div', { className: 'aep-facet-desc' }, facet.description) : null,
                  h('div', { className: 'aep-track' }, h('div', { className: 'aep-fill', style: { width: `${Math.round((facet.weight || 0) * 100)}%` } })),
                ),
              ),
            ),
            profile.palette && profile.palette.length
              ? h(
                  'div',
                  { className: 'aep-section' },
                  h('div', { className: 'aep-section-title' }, t.palette),
                  h(
                    'div',
                    { className: 'aep-swatches' },
                    profile.palette.map((color) =>
                      h('div', { className: 'aep-swatch', key: color.hex }, h('i', { style: { background: color.hex } }), h('span', null, color.hex)),
                    ),
                  ),
                )
              : null,
            h(
              'div',
              { className: 'aep-section' },
              h('div', { className: 'aep-section-title' }, t.likes),
              h('div', { className: 'aep-chips' }, (profile.likes || []).map((entry) =>
                h('span', { className: 'aep-tag', key: entry.text }, entry.text, entry.count > 1 ? h('span', { className: 'aep-tag-count' }, `×${entry.count}`) : null, h('span', {
                  className: 'aep-tag-x',
                  title: '删除',
                  style: { marginLeft: '5px', cursor: 'pointer', opacity: '.55' },
                  onClick: (event) => {
                    event.stopPropagation()
                    removeTag(entry.text)
                  },
                }, '×')),
              )),
            ),
            (profile.dislikes || []).length
              ? h(
                  'div',
                  { className: 'aep-section' },
                  h('div', { className: 'aep-section-title' }, t.dislikes),
                  h('div', { className: 'aep-chips' }, profile.dislikes.map((entry) =>
                    h('span', { className: 'aep-tag aep-tag-avoid', key: entry.text }, entry.text, entry.count > 1 ? h('span', { className: 'aep-tag-count' }, `×${entry.count}`) : null, h('span', {
                  className: 'aep-tag-x',
                  title: '删除',
                  style: { marginLeft: '5px', cursor: 'pointer', opacity: '.55' },
                  onClick: (event) => {
                    event.stopPropagation()
                    removeTag(entry.text)
                  },
                }, '×')),
                  )),
                )
              : null,
            (profile.keywords || []).length
              ? h(
                  'div',
                  { className: 'aep-section' },
                  h('div', { className: 'aep-section-title' }, t.keywords),
                  h('div', { className: 'aep-chips' }, profile.keywords.map((entry) => h('span', { className: 'aep-tag', key: entry.text }, entry.text, h('span', {
                  className: 'aep-tag-x',
                  title: '删除',
                  style: { marginLeft: '5px', cursor: 'pointer', opacity: '.55' },
                  onClick: (event) => {
                    event.stopPropagation()
                    removeTag(entry.text)
                  },
                }, '×')))),
                )
              : null,
            profile.notes
              ? h('div', { className: 'aep-section' }, h('div', { className: 'aep-section-title' }, t.notes), h('div', { className: 'aep-brief' }, profile.notes))
              : null,
            h(
              'div',
              { className: 'aep-section' },
              h('div', { className: 'aep-section-title' }, t.history),
              h(
                'div',
                { className: 'aep-history' },
                (data.history || []).map((entry) =>
                  h('div', { key: entry.revision }, fill(t.historyLine, {
                    n: entry.revision,
                    t: timeOf(entry.at),
                    m: entry.added,
                  })),
                ),
              ),
            ),
            h(
              'div',
              { className: 'aep-row' },
              h('div', { className: 'aep-spacer' }),
              h('button', { type: 'button', className: 'aep-btn aep-btn-danger', onClick: resetProfile }, confirm === '__reset__' ? t.confirmReset : t.reset),
            ),
          )
        }
      } else {
        const allFacets = profile ? profile.facets || [] : []
        const selected = facets || allFacets.map((facet) => facet.name)
        body = h(
          'div',
          null,
          renderNotice(),
          h(
            'div',
            { className: 'aep-section' },
            h(
              'div',
              { className: 'aep-switch' },
              h(
                'div',
                { className: 'aep-switch-text' },
                h('div', { className: 'aep-switch-title' }, t.autoApply),
                h('div', { className: 'aep-switch-hint' }, t.autoApplyHint),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'aep-toggle',
                  'aria-pressed': settings.autoApply ? 'true' : 'false',
                  disabled: busy === 'settings',
                  onClick: toggleAutoApply,
                },
                settings.autoApply ? t.autoApplyOn : t.autoApplyOff,
              ),
            ),
          ),
          profile
            ? h(
                'div',
                null,
                h(
                  'div',
                  { className: 'aep-section' },
                  h('div', { className: 'aep-section-title' }, t.taskLabel),
                  h('textarea', {
                    className: 'aep-textarea',
                    value: task,
                    placeholder: t.taskPlaceholder,
                    onChange: (event) => setTask(event.target.value),
                  }),
                ),
                allFacets.length
                  ? h(
                      'div',
                      { className: 'aep-section' },
                      h('div', { className: 'aep-section-title' }, t.facetsLabel),
                      h(
                        'div',
                        { className: 'aep-chips' },
                        allFacets.map((facet) =>
                          h(
                            'button',
                            {
                              type: 'button',
                              key: facet.name,
                              className: 'aep-tag aep-tag-select',
                              'aria-pressed': selected.includes(facet.name) ? 'true' : 'false',
                              style: selected.includes(facet.name)
                                ? { borderColor: 'var(--dsw-alias-brand-primary,#3b6ef5)', color: 'var(--dsw-alias-brand-primary,#3b6ef5)' }
                                : undefined,
                              onClick: () => toggleFacet(facet.name),
                            },
                            facet.name,
                          ),
                        ),
                      ),
                    )
                  : null,
                h(
                  'div',
                  { className: 'aep-row', style: { marginBottom: '18px' } },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'aep-btn aep-btn-primary',
                      disabled: busy === 'apply' || !task.trim() || !sessionId,
                      onClick: applyTaste,
                    },
                    t.apply,
                  ),
                  h('button', { type: 'button', className: 'aep-btn', onClick: copyBrief }, t.copyBrief),
                  !sessionId ? h('span', { className: 'aep-barhint' }, t.noSession) : null,
                ),
                h(
                  'div',
                  { className: 'aep-section' },
                  h('div', { className: 'aep-section-title' }, t.brief),
                  h('div', { className: 'aep-brief' }, brief),
                ),
              )
            : h('div', { className: 'aep-empty' }, t.noProfile),
        )
      }

      return h(
        'div',
        { className: 'aep-backdrop', onClick: () => setOpen(false) },
        h(
          'div',
          {
            className: 'aep-panel',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-label': t.title,
            tabIndex: -1,
            ref: panelRef,
            onClick: (event) => event.stopPropagation(),
            onKeyDown: (event) => {
              if (event.key !== 'Tab' || !panelRef.current) return
              const nodes = Array.from(
                panelRef.current.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'),
              ).filter((node) => node.offsetParent !== null)
              if (nodes.length === 0) return
              const first = nodes[0]
              const last = nodes[nodes.length - 1]
              if (event.shiftKey && document.activeElement === first) {
                event.preventDefault()
                last.focus()
              } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault()
                first.focus()
              }
            },
          },
          h(Style, { key: 'style' }),
          h(
            'div',
            { className: 'aep-head', key: 'head' },
            h(
              'div',
              { className: 'aep-titles' },
              h('div', { className: 'aep-title' }, t.title),
              h('div', { className: 'aep-sub' }, t.subtitle),
            ),
            h(
              'div',
              { className: 'aep-head-actions' },
              profile
                ? h(
                    'button',
                    { type: 'button', className: 'aep-btn', onClick: () => editProfile(profile) },
                    '编辑档案',
                  )
                : null,
              h('button', { type: 'button', className: 'aep-close', 'aria-label': t.close, onClick: () => setOpen(false) }, '×'),
            ),
          ),
          h(
            'div',
            { className: 'aep-tabs', role: 'tablist', key: 'tabs' },
            ['media', 'profile', 'apply'].map((key) =>
              h(
                'button',
                {
                  type: 'button',
                  key,
                  role: 'tab',
                  id: `aep-tab-${key}`,
                  className: 'aep-tab',
                  'aria-selected': tab === key ? 'true' : 'false',
                  'aria-controls': 'aep-tabpanel',
                  onClick: () => setTab(key),
                },
                key === 'media' ? t.tabMedia : key === 'profile' ? t.tabProfile : t.tabApply,
                key === 'media' && stats.new ? h('span', { className: 'aep-tab-badge' }, String(stats.new)) : null,
              ),
            ),
          ),
          h(
            'div',
            {
              className: 'aep-body',
              key: 'body',
              ref: bodyRef,
              id: 'aep-tabpanel',
              role: 'tabpanel',
              'aria-labelledby': `aep-tab-${tab}`,
            },
            body,
          ),
        ),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const withContext = (Component) => (props) => h(Component, Object.assign({}, props, { ctx }))
        ctx.slots.inject('conversation.composer.dock', () =>
          ctx.slots.register({ name: 'conversation.composer.dock', id: 'aesthetic-profile-chip', order: 42 }, withContext(Chip)),
        )
        ctx.slots.inject('shell.overlay', () =>
          ctx.slots.register({ name: 'shell.overlay', id: 'aesthetic-profile-panel', order: 62 }, withContext(Panel)),
        )
      },
    }
  },
})
