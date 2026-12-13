# 审美档案 / Aesthetic profile

一个本地 DSH 插件：收集你喜欢的图片、视频与链接，让 AI 逐步总结你的审美倾向，并在之后的设计任务里按这份档案执行。

## 在哪里用

输入框下方有一个「审美」按钮，带新素材数量角标。点开是一个三页面板：

| 页 | 做什么 |
| --- | --- |
| 素材 | 拖入或选择图片/视频，粘贴视频或网页链接；查看缩略图、播放本地视频、删除素材 |
| 档案 | 总体倾向、核心维度及权重、常用色板、偏好/避开、置信度与版本记录 |
| 应用 | 写下一个任务，选择这次要用的维度，点「按这个审美执行」 |

标题栏右侧的「自动应用：开 / 关」控制是否把档案注入每个会话的系统提示词。默认开启。

## 一次完整流程

1. 在「素材」页加入 3–10 张你真正喜欢的图片（或视频链接）。
2. 点「分析新增素材」。插件会向**当前会话**发一条分析请求，助手随后：
   - 调用 `aesthetic_media` 读取新素材，图片会作为图像块直接进入模型上下文；
   - 逐张观察色彩、构图、材质、情绪与版式；
   - 调用 `aesthetic_profile`（`action=learn`）提交合并后的结论，并标记这次看过的素材。
3. 打开「档案」页查看总结。之后每加一批素材就重复一次，档案会增量合并：维度、偏好、色板按**这次真正新看了多少素材**加权累积——30 张图的一批比 2 张图的一批更有分量；重复分析同一批素材不会重复计数。`summary` 以最新一次分析为准，历史版本保留在版本记录里。
4. 有具体任务时，在「应用」页写下任务并执行；也可以直接在对话里让助手做设计——开启自动应用后，档案已经在提示词里。

## 代码结构

```
index.js    入口：建 store、挂系统提示词、调用下面两个
tools.js    aesthetic_media / aesthetic_profile 两个工具
routes.js   面板用的 HTTP 路由与媒体文件服务
profile.js  档案的合并、描述、提示词生成（纯函数，好测）
media.js    yt-dlp / ffmpeg / Pillow 的调用与文件处理
store.js    store.json 的读写、迁移、备份
util.js     小工具
palette.py  用 Pillow 量主色与明暗统计
```

## 颜色是算出来的

上传图片或抽帧后，插件会用 Pillow（`palette.py`）量出**真实主色占比、平均亮度、平均饱和度、对比度**，存进素材的 `colorStats`，并写进分析请求：

```
实测色彩（Pillow 量化得出，palette 直接从这里取，不要自己猜色）：
- itm_xxx（标题）：#19133a 24%、#4c1b31 18%、#e8cfd6 11% · 平均亮度 0.52 · 平均饱和度 0.52 · 对比度 0.44
```

模型只负责解释这些颜色的含义，不再负责"看着说颜色"。量不出来时自动退化成看图。

## 按类别建档

素材可以打上类别（"网页"、"海报"、"配色"……），每个类别有**自己的一份档案**，互不污染：

```
aesthetic_media    action=grab  url=…            category=网页
aesthetic_media    action=pending                category=网页
aesthetic_profile  action=learn  category=网页   summary=… analyzedItemIds=[…]
aesthetic_profile  action=guidance category=网页 task="做一个课程网站首页"
```

- `category` 省略 = 默认类别（空字符串）。
- 做某类分析时，尚未归类的素材会自动收进这个类别。
- 面板里上传时可以带类别；`action=get` 会列出已建档的类别。
- 系统提示词只注入**默认类别**的简版档案；分类档案通过 `guidance` 按需取。

## 视频链接 → 真实画面

贴一个 B 站或抖音链接，插件会真的把视频抽成帧：

```
aesthetic_media action=grab url="https://www.bilibili.com/video/BV…" category=视频
```

流程：`yt-dlp` 取流（最高 360p，超过 250 MB 放弃）→ `ffmpeg` 按目标帧数均匀抽 8 帧 → 存成 `kind=video` 的素材，`frames` 里是 8 张 JPG。之后 `action=read` 会把它们作为图像块交给模型。

依赖：`yt-dlp` 在 PATH 或 `D:\py311\Scripts\yt-dlp.exe`；`ffmpeg` 由 Python 包 `imageio-ffmpeg` 提供（`pip install imageio-ffmpeg`），找不到时会退回 PATH 里的 `ffmpeg`。路径可用配置覆盖：`ytdlpPath` / `ffmpegPath`。

**抖音需要 cookies。** 实测首页和视频页只下发 `__ac_nonce`（JS 才补全 `ttwid` 等），纯 HTTP 拿不到可用会话，所以必须借你的浏览器。两种方式，二选一：

```yaml
- id: aesthetic-profile
  name: '@local/dsh-aesthetic-profile'
  config:
    # 方式一：让 yt-dlp 直接读浏览器（无需登录，只要"新鲜"的 cookie）
    cookiesFromBrowser: edge      # 或 chrome / firefox
    # 方式二：自己导出 cookies.txt，更可控
    # cookiesFile: 'C:\Users\你\cookies-douyin.txt'
```

`cookiesFile` 优先于 `cookiesFromBrowser`。抖音手机分享链（`/share/forward/<id>`）会自动规范成 `/video/<id>`，否则 yt-dlp 会报 `Unsupported URL`。

B 站不需要 cookies。

## 两个工具

| 工具 | 作用 |
| --- | --- |
| `aesthetic_media` | 读素材库：`action=pending/list/read/grab`，可限定 `ids`、`limit`、`maxImages`、`category`。图片和视频帧随结果返回图像块；`grab` 把视频链接抽成帧 |
| `aesthetic_profile` | `action=get` 读档案；`learn` 合并一次分析（必须带 `analyzedItemIds`）；`edit` 直接修正档案（删偏好、删维度、改权重、改 summary），不需要重新看图；`guidance` 按具体任务给出落地指引；`reset` 清空档案并保留素材。以上都接受 `category` |

## 数据与隐私

- 素材文件在 `~/.dsh/aesthetic-profile/media/`，档案在 `~/.dsh/aesthetic-profile/store.json`。
- 插件不上传任何内容；唯一的外部请求是你主动添加**图片直链**时的下载。
- 图片在交给模型前会经 DSH 附件服务归一化；工具结果只引用归一化后的附件，不复制原始字节。
- 删除素材会同时删除本地文件。清空档案不会删除素材。

## 已知边界

- **模型看不到视频画面。** 上传的视频只保存文件与说明；分析依据标题、备注，或（链接时）`web_fetch` 读到的页面信息。不会编造画面。
- **查看图片需要支持图像输入的模型。** 文本模型会收到占位说明，档案仍可基于文字信息更新。
- **图片会占用会话的图像预算。** 每分析一批素材，这批图片就永久留在当前会话的历史里；模型路由的图片预算是有限的。本 profile 已把它调到一次请求 120 张 / 30 MB，并在超限时逐张卸载最旧的图片；如果要在同一个会话里连续分析很多批，把分析交给子代理（`subagent`）完成，让图片进入子代理的上下文、结论带回当前会话。
- **档案是偏好，不是硬约束。** 用户本次的明确要求优先；提示词与「应用」指令都写明了这一点。
- **置信度衡量的是"一致"而不是"次数"。** 它由「这批素材让权重移动了多少」和「已经分析过多少张图」共同决定：新素材不断确认旧结论时上升，反复改写结论时下降。
- **系统提示词里的档案是简版。** 只带一句倾向、三个维度、三个色和三条要避开的，约 120–200 字；细节走 `guidance` 现取。这是为了不给非设计类会话加税。
- **只有抽过帧的视频才有画面。** 直接添加的视频文件或未 `grab` 的链接只有标题、备注；用 `action=grab` 抽过帧之后才有 8 张真实画面。
- **抽帧是"取样"，不是"看完"。** 一个 34 分钟的视频取 8 帧，能看出风格，看不出叙事节奏。要更细就分批 `grab` 到不同类别再用 `edit` 合并。
- 分析请求以一条用户消息进入当前会话，因此会出现在对话记录里，也会消耗一次模型调用。开启自动应用时，档案更新会在下一次请求前形成一次系统提示词更新（会话里能看到「系统提示词更新 · aesthetic-profile」）。
- 视频播放依赖浏览器支持的容器；mkv/avi 可能无法预览，但文件仍会保留。
- 首次分析时，插件会把图片写入附件存储；同一张图只写一次。

## 配置

在 profile 的 `cordis.patch.yml` 里给该行加 `config`：

```yaml
- id: aesthetic-profile
  name: '@local/dsh-aesthetic-profile'
  config:
    dataDir: 'D:\aesthetic-data'   # 换存储目录
```

没有 Config schema；`dataDir` 之外的上限写在该目录的 `store.json` 里（`maxImageMB` 默认 40，`maxVideoMB` 默认 300），修改后重新加载插件生效。图片实际上限还会与 DSH 附件服务自身的单图上限取较小值。

## 安装

```bash
dsh plugin --profile web add github:hy1379-h/dsh-aesthetic-profile
```

## 运行要求

插件本身是纯 JS，但下面三项能力依赖本机环境，缺失时对应功能会自动降级并在结果里说明：

| 依赖 | 缺失时 |
|---|---|
| Python 3 + Pillow | 颜色与结构测量不可用，分析退化为纯语义判断 |
| yt-dlp + ffmpeg | 视频链接抽帧不可用 |
| Chrome / Edge | 网页渲染截图不可用，只剩 HTML/CSS 静态分析 |

## 权限与外部服务

- 所有素材存在本机 `~/.dsh/aesthetic-profile/`
- 会调用当前 profile 配置的模型服务做审美分析
- 会下载用户主动提供的视频链接（yt-dlp），只在本机处理
- 不会上传任何素材到第三方

## 收录声明

本项目授权 [DSH Plugin](https://dsh-plugin.org/) 收录本仓库，并在该站展示插件信息。
