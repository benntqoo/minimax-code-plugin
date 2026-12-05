---
name: community-pr-sync
description: 把本仓（minimax-code-plugin）的插件同步到社区仓 MiniMax-AI/MiniMax-Code-Plugins 的 PR 副本。当上游 zcode-plugin 有新行为要落到社区副本、或社区 PR 需要升版本与改写正文时使用。覆盖源码到社区副本的路径映射、两套 Hooks schema 的差异、英文文档要求、校验与推送步骤，以及社区仓自身测试里的环境性失败。
---

# 社区 PR 副本同步

把 `plugins/<name>/` 的内容同步到社区仓 `MiniMax-AI/MiniMax-Code-Plugins` 的
`plugins/<owner>/<name>/`，并更新对应的开放 PR。

**社区副本是英文版**，且**布局与本仓不同**——直接复制文件一定出错。

## 社区副本的布局（先记住这三条）

| 文件 | 角色 | 约束 |
|---|---|---|
| `plugin.json` | 目录根的便携清单 | **只允许** `$schema`/`name`/`version`/`description`/`author`/`homepage`/`repository`/`license`/`keywords`/`extensions` —— **没有** `skills`、`hooks`、`icon`、`exampleQueries` |
| `.claude-plugin/plugin.json` | mcode 0.4.0+ 权威清单 | 放 `skills` 数组与**内联** `hooks` |
| `io.minimax.mcode/hooks/hooks.json` | 0.3.x 布局的 Hook 文档 | 字段是 `command`/`args`/`timeout`（**毫秒**）、`matcher`、`once`；**禁止 `type` 字段**；`$schema` 必须精确等于 `https://minimax.io/schemas/mcode-hooks/0.1.0/hooks.schema.json` |

**为什么两套并存**：0.4.0+ 只读内联清单、忽略 0.3.x 文档；只发一套，另一半运行时就会没有 Hook。

## 源码 → 社区副本的映射

| 本仓 | 社区副本 | 处理 |
|---|---|---|
| `hooks/lib/*.mjs` | `io.minimax.mcode/hooks/lib/*.mjs` | **逐字节复制** |
| `hooks/<入口>.mjs` | `io.minimax.mcode/hooks/scripts/<入口>.mjs` | 复制后把 `from "./lib/` 改写成 `from "../lib/`（目录深了一层） |
| `hooks/hooks.json` | `io.minimax.mcode/hooks/hooks.json` | **要重写**，见下 |
| `skills/<n>/SKILL.md` | `skills/<n>/SKILL.md` | **改成英文**；frontmatter `name` 必须等于目录名 |
| `.minimax-plugin/plugin.json` | 不存在 | 社区副本不收这个文件 |
| `README.md` | `README.md` | **改成英文**，按 1.x 行为重写 |

源码里的**脚本保持中文注释**（社区旧副本就是这样），只有 SKILL.md 与 README 是英文。

### Hook 文档要手写，不能照抄

本仓 `hooks/hooks.json` 用的是 MiniMax 原生形状（`type:"command"` + `commandWindows` +
`timeout` 秒）；社区的 0.3.x 文档是另一种形状。两边的字段名、timeout 单位、`type` 是否允许
都不同，**照抄会被社区校验器拒**。事件名、`matcher` 取值、`${PLUGIN_ROOT}` 前缀按本仓语义逐条搬。

### 两个清单都要升版本

`plugin.json` 与 `.claude-plugin/plugin.json` 的 `version` 都要改成新的 SemVer；
本仓的 `.minimax-plugin/plugin.json` 也要一起升。社区副本的 `description` 用英文重写，
反映新行为。

## 步骤

1. **取社区仓 clone**：`mcode-contributions/MiniMax-Code-Plugins`（远端 `origin` 是上游、
   `fork` 是自己的）。三个分支：`add-memory-loop` / `add-skill-forge` / `add-project-guardrails`。
2. **逐分支做**：每个插件一个分支。`git checkout <branch>` 后改文件 —— 改动未提交时切分支会被
   git 拦住。先提交再切。
3. **改完先提交再切下一个分支**，否则 checkout 失败（这条本轮踩过）。
4. **校验**：`node scripts/validate.mjs --root <clone>` → 每个包一行 `OK plugin <owner>/<name>`，
   结尾 `Validated N hosted Plugins and all examples.`。三个分支都要跑（校验扫的是当前 checkout）。
5. **语法**：`node --check` 每个 `.mjs`（社区布局下的路径）。
6. **提交并推 fork**：分支是从 fork 拉的历史，**fast-forward 即可，不需要 force**。
   `git push fork <branch>`。
7. **改 PR 正文**：按社区仓的 PR 模板重写四段 —— What changes / User value（含真实示例提问与
   预期结果）/ Plugin submission checklist / Evidence（贴校验输出、说明哪些是环境性失败）。
   `gh pr edit <n> --repo MiniMax-AI/MiniMax-Code-Plugins --body-file <file>`。
   标题保持 `Add <owner>/<name> plugin`。

## 坑

- **别用 `git log <base> HEAD -- path` 列提交**：缺 `..` 是并集，会多带旧提交。
- **`--jq` 在 PowerShell 里容易坏**：`gh pr list --jq '...'` 的模板含空格会被拆成多个参数。
  改用 `gh ... --json ...` 取回来在 PowerShell 里 `ConvertFrom-Json` 解析。
- **社区仓自身的测试有 17 个环境性失败**（symlink 需开发者模式、Python 未装、SQLite 无 FTS5、
  一个别人的插件 MCP 打包在整套跑时超时），**都不碰插件目录**。不要去修，也不要写成自己包的
  问题；PR 的 Evidence 里如实说明即可。
- **英文 SKILL.md 里引用的注入块**：脚本注入的是中文，正文里引用时应说明「措辞随脚本语言，
  里面的路径才是关键」。
- **社区副本不含 `.minimax-plugin/`**，所以 `exampleQueries`、`icon`、`category` 这些声明不会
  跟着走 —— PR 的「Declarations that will not carry over」段要写清楚。
- 并行处理多个分支时用 `git worktree add` 给每个分支一个独立工作树，别在一个 clone 里切来切去。

## 自检

- 社区根 `plugin.json` 的字段都在白名单内（多一个字段就废）。
- 两个清单的 `version` 一致且已升。
- 0.3.x 文档里没有 `type` 字段，`timeout` 是毫秒，`$schema` 精确匹配。
- 入口脚本的相对 import 指向 `../lib/`。
- SKILL.md：frontmatter `name` == 目录名，`description` 单行、≤ 1024 字符，写清何时用。
- 全目录搜不到未替换的占位标记、本机绝对路径、真实邮箱。
