<div align="center">

# OpenReel Video 简体中文汉化版

### 你的素材 · 你的时间轴 · 你的成片

基于开源视频编辑器 [Augani/openreel-video](https://github.com/Augani/openreel-video) 构建的全项目简体中文汉化与 Windows 桌面增强版。<br>
支持本地剪辑、字幕、调色、音频混音、关键帧动画与无水印导出。

**简体中文** &nbsp;·&nbsp; [English (原版说明)](README.en.md)

**[下载桌面版 (Releases)](https://github.com/Ranp1e/openreel-video-zh-CN/releases/latest)** &nbsp;·&nbsp; **[问题反馈](https://github.com/Ranp1e/openreel-video-zh-CN/issues)** &nbsp;·&nbsp; **[原版上游仓库](https://github.com/Augani/openreel-video)**

[![License: MIT](https://img.shields.io/badge/License-MIT-6366F1?style=flat-square)](LICENSE)
[![Releases](https://img.shields.io/github/v/release/Ranp1e/openreel-video-zh-CN?include_prereleases&label=Release&style=flat-square&color=10B981)](https://github.com/Ranp1e/openreel-video-zh-CN/releases/latest)

</div>

---

## 汉化版核心增强

在完整保留原版 OpenReel Video 视频编辑引擎、项目格式与离线隐私特性的基础上，本分支重点完成以下本地化与桌面端优化：

- **全项目简体中文汉化**：通过统一的 `@openreel/i18n` 架构覆盖 Web 视频编辑器（`apps/web`）、Electron 桌面端原生菜单与弹窗（`apps/desktop`）、图形编辑器（`apps/image`）、创作工作室（`apps/studio`）及共享组件库（`packages/ui`），内置 5,000+ 条统一术语词条。
- **首次启动自动识别语言**：无历史缓存时按系统/浏览器语言自动切换（中文环境默认简体中文，非中文环境默认英文）；可在设置中随时切换中/英并持久化，缺失词条自动回退英文。
- **桌面端深色主题与 UI 修复**：将桌面深色主题作用域提升至根节点，解决设置、导出、模板及下拉/右键菜单等弹窗在桌面端发白的问题；修复项目模板卡片溢出重叠、按钮文案截断及画布比例预设粘连排版。
- **轻量化去社媒模板**：移除内置的 YouTube / TikTok / Instagram 社媒默认模板、社媒分类与社媒描述文案，保留通用基础模板与自定义模板能力。
- **中文 Windows 安装器与 5 项自定义路径**：
  - 提供全简体中文 NSIS 安装向导，支持自定义 **安装目录**、**工程目录（含本地自动保存数据目录可控）**、**导出目录**、**MCP 保存目录（主进程与 `mcp-shim` 同步读写）**、**临时/代理缓存目录（替代系统 `%TEMP%`）**。
  - 安装后可在桌面端 **「设置 → 路径与存储」** 中随时查看、修改、一键打开或重置默认路径。
  - 卸载程序默认保留用户工程与导出文件，防止误删素材与成片。

---

## 核心功能一览

| 场景 | 支持能力 |
| :--- | :--- |
| **基础剪辑** | 裁切、分割、波纹删除、多轨道编排、变速与速度曲线、倒放与画面裁剪。 |
| **多轨合成** | 视频、音频、文本、图形与调节图层多轨叠加，支持转场、蒙版、绿幕抠像与关键帧动画。 |
| **文字与字幕** | 样式化标题、字幕编辑、SRT 导入与时间轴对齐。 |
| **音频处理** | 波形显示、音量控制、淡入淡出、均衡器（EQ）、压缩器、降噪与闪避（Ducking）。 |
| **专业调色** | 色轮、曲线、HSL、LUT 调色与滤镜特效。 |
| **本地导出** | 无水印导出；桌面版支持原生 FFmpeg 导出（MP4 / WebM / ProRes 及透明通道工作流）。 |
| **可选 AI 与 MCP** | 支持自带 OpenAI / Anthropic / 兼容接口密钥，桌面端支持本地 MCP 服务供外部 AI 客户端协同编辑。 |

---

## 下载与安装（Windows）

前往本仓库的 [Releases 页面](https://github.com/Ranp1e/openreel-video-zh-CN/releases/latest) 获取最新构建：

1. **安装版（推荐）**：下载 `OpenReel-*-x64.exe` 安装程序，按中文向导依次选择安装目录及工程/导出/MCP/缓存目录即可完成安装。
2. **绿色便携版**：如发布包提供压缩绿色版，解压后直接运行 `OpenReel.exe` 即可免安装使用。

> **隐私与安全提示**
> - 核心剪辑、预览与导出均在本地设备完成，不会上传你的本地视频素材。
> - 个人编译的 Windows 安装包未附带商业代码签名，首次运行若触发 Windows SmartScreen 提示，核对发布页校验信息后点击「更多信息 → 仍要运行」即可。
> - 如需切换语言：Web/桌面端进入 **设置 → 通用 → 语言** 切换 `简体中文 / English`。

---

## 本地开发、汉化维护与打包

需要安装 [Node.js](https://nodejs.org/)（>= 18，推荐 22/24）与 [`package.json`](package.json) 声明的 `pnpm` 版本。

### 1. 安装依赖与本地运行

```bash
git clone https://github.com/Ranp1e/openreel-video-zh-CN.git
cd openreel-video-zh-CN
pnpm install

# 启动 Web 视频编辑器
pnpm dev

# 或启动其他子应用
pnpm --filter @openreel/image dev
pnpm --filter @openreel/studio dev
```

### 2. 翻译校验与自动化测试

新增或修改翻译词条请编辑 [`packages/i18n/src/locales/zh-CN.json`](packages/i18n/src/locales/zh-CN.json)，然后运行完整检查：

```bash
# 严格翻译覆盖、重复键、占位符与术语一致性检查
node scripts/check-i18n-coverage.mjs --strict

# 类型检查、代码规范与单元测试
pnpm typecheck
pnpm lint
pnpm test
```

### 3. 构建 Windows 桌面端与中文 NSIS 安装器

在 Windows PowerShell 中执行：

```powershell
# 1. 下载并校验 GPL 静态版 Windows FFmpeg（仅首次需要）
pnpm --filter @openreel/desktop run fetch:ffmpeg

# 2. 构建桌面端渲染层与主进程
$env:OPENREEL_DESKTOP = "1"
pnpm --filter @openreel/web build
pnpm --filter @openreel/desktop build:main

# 3. 打包中文 NSIS 安装器（.exe）与绿色免安装目录（win-unpacked）
pnpm --filter @openreel/desktop exec electron-builder --win nsis --publish never
```

> 若从本仓库根目录打包到上级 `release/` 目录并校验内置 FFmpeg SHA256，可运行：`pnpm --filter @openreel/desktop run stage:release`。

---

## 项目结构

| 路径 | 说明 |
| :--- | :--- |
| [`apps/web`](apps/web) | 浏览器视频编辑器与桌面端渲染界面 |
| [`apps/desktop`](apps/desktop) | Electron 桌面壳、原生菜单、自定义路径落盘、MCP 与 NSIS 打包 |
| [`apps/image`](apps/image) | 图形设计编辑器 |
| [`apps/studio`](apps/studio) | 特效、滤镜与模板创作工作室 |
| [`packages/i18n`](packages/i18n) | 共享国际化核心、语言自动识别与 `zh-CN.json` 词典 |
| [`packages/core`](packages/core) | 时间轴、媒体、音频、渲染、模板与导出核心引擎 |
| [`packages/ui`](packages/ui) | 共享基础 UI 组件库 |
| [`packages/agent`](packages/agent) | AI 编辑工具与路由 |

---

## 开源协议与致谢

- 本项目基于 [MIT License](LICENSE) 开源，完整保留原作者 [Augustus Otu](https://github.com/Augani) 及 [OpenReel Video 贡献者](https://github.com/Augani/openreel-video/graphs/contributors) 的版权与致谢。
- 桌面端内置的静态 FFmpeg 二进制以独立进程方式调用，遵循 GPL 协议（详见 [`apps/desktop/LICENSES/FFMPEG.md`](apps/desktop/LICENSES/FFMPEG.md)）。
- 原版英文文档请参阅 [README.en.md](README.en.md)。
