<!-- memory-loop -->

<!--
真值载体优先：规则看 AGENTS.md，待办看 .agents/HANDOFF.md，细节看 docs/ 与 README。
本文件只放这些文档没写、但会复发的事实 —— 每条一行，按主题分组，带日期。
新会话开场会被整份注入，所以每多一条都是每会话的成本。
-->

## 插件的更新与安装

- 2026-12-05 更新流程：改 `plugins/<name>` 源码 → `node scripts/validate.mjs` 与 `node scripts/test-hooks.mjs` → **由用户**在自己终端跑 `scripts/install.ps1` → 开新会话 → 核验已装目录版本。Agent 会话跑不了安装：运行时权限策略禁止会话写应用自己的插件目录，连 `install.ps1 -CheckOnly` 都会被拦下来。
- 2026-12-05 推 GitHub 只服务分发（社区 PR、官方投稿），**不改变本机已装副本**；官方投稿表单目前不受理 `hooks` 字段，这三个钩子插件走官方通道会被砍掉钩子能力。

## 安装脚本的两个坑

- 2026-12-05 `scripts/install.ps1` 是**非破坏性覆盖**：只逐项复制，不删目标目录。源码里删掉的文件会以残留形式留在已装目录（脚本只警告不删）；已装的 `hooks.json` 仍引用已删脚本时，validate 会报「命令引用的脚本不存在」，运行时该钩子失败放行 —— 会话不卡，但功能失效。删源码文件后必须同步清已装目录。
- 2026-12-05 Windows PowerShell 5.1 把**无 BOM 的 UTF-8 `.ps1` 按系统 ANSI 代码页（本机 936/GBK）解码**，中文注释变乱码后落进引号/标记的解析路径，报「字符串缺少终止符」「意外的标记 `}`」。修法：存为 **UTF-8 with BOM**。校验脚本语法要用 `Parser.ParseFile`（走磁盘解码路径），`ParseInput` 喂 UTF-8 字符串会漏掉这个问题。

## 宿主环境契约

- 2026-12-06 钩子进程的 **cwd 是当前轮工作区，不是插件目录**，所以脚本不能依赖相对路径；宿主同时注入 `MINIMAX_PROJECT_DIR`（当前轮工作区）。本仓只依赖 `PLUGIN_ROOT` 与 `PLUGIN_DATA`，且 `PLUGIN_DATA` 缺失时退回系统临时目录，不构成硬依赖。

## 社区仓副本（MiniMax-AI/MiniMax-Code-Plugins）

- 2026-12-06 社区副本用两套布局并存：根 `plugin.json` 只放 Agent Plugins 1.0 允许的字段（无 skills/hooks）；`.claude-plugin/plugin.json` 是 mcode 0.4.0+ 权威清单（内联 hooks）；`io.minimax.mcode/hooks/hooks.json` 是 0.3.x 布局文档（`command`/`args`/`timeout` 毫秒，禁用 `type` 字段，`$schema` 必须是 minimax.io 的 hooks schema）。
- 2026-12-06 社区仓校验命令是 `node scripts/validate.mjs --root <clone>`；该仓自身测试在本机有 17 个环境性失败（symlink 需开发者模式、Python 未装、SQLite 无 FTS5），都不碰插件目录。
