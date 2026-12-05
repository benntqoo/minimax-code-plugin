# project-guardrails（MiniMax Code 版）

给**单个项目**声明约定、工具规则与会话开场索引，由**用户级**插件负责注入与执行。

移植自 `zcode-plugin/plugins/project-guardrails`（ZCode 版，MIT）。本包是 MiniMax Code
本地插件（`.minimax-plugin/plugin.json`）。

## 它补的是哪个缺口

MiniMax Code 对**项目级资源**的处理有一道门槛：项目级 hooks 要在
**设置 → 钩子 → 项目**里手动打开才执行，而且改动 hook 的事件 / matcher / 命令 / 超时
会把它**重新关掉**。

⇒ 后果：**项目想自带行为约束，门槛很高** —— 每个仓库都得先在设置里开一次，
改一次声明就重来一遍。而 `AGENTS.md` 只能写静态文字，管不住工具调用，也**不会**在开场
把项目的待办与体量状态推进上下文。

本插件是**用户级**的（钩子直接派发，不需要逐仓库打开），代替项目级钩子去读项目里的声明文件 ——
于是「项目说了算」重新成立。它在任何项目里都能生效，但只在**该项目的声明存在时**才介入。

## 三个钩子、三件事

| 钩子 | 事件 | 做什么 |
|---|---|---|
| `session-rules.mjs` | `SessionStart` | 注入 `context[]`（项目约定，纯文本） |
| `session-entrypoints.mjs` | `SessionStart` | 注入 `entrypoints[]`：**待办账本索引 + 体量状态** |
| `pretooluse-guard.mjs` | `PreToolUse` | 按 `rules[]` 做 `deny` / `ask` |

两个 `SessionStart` 条目**刻意分开**：独立失败域，一个挂了不影响另一个；
`additionalContext` 是**累积**的，互不覆盖。

## 零配置开箱即用

**装了插件 + 仓库里有账本载体文件（默认 `.agents/HANDOFF.md`）= 开场自动注入账本索引与体量摘要。**
不需要任何配置文件。

三级裁定：

| 情况 | 行为 |
|---|---|
| 没写 `entrypoints`（或整个配置文件不存在） | **用内置约定集** |
| 写了 `entrypoints: [...]` | 完全听配置的（显式优先） |
| 写了 `entrypoints: []` | **明确关掉** —— 「没写」≠「写空」，否则就没有关掉它的办法 |

## 配置文件：两个落点，前者优先

```
<repo>/.agents/guardrails.json     ← 首选（跨 agent 共享目录；可随仓库进 git）
<repo>/.minimax/guardrails.json    ← 回退
```

插件按序读**第一个存在且可解析**的那个（`.agents/` 坏了会继续试 `.minimax/`）。
两个都没有 → `context` / `rules` 不生效，但 `entrypoints` 仍按**内置约定集**工作。

> 落盘后务必自检：`git check-ignore -v .agents/guardrails.json` —— **必须无输出**。

### `context[]` 与 `rules[]`

```json
{
  "version": 1,
  "context": [
    "本项目用 pnpm，不要用 npm",
    "提交信息用中文，不加 Co-Authored-By"
  ],
  "rules": [
    {
      "tool": "bash",
      "pattern": "\\bnpm\\s+(install|i|add)\\b",
      "action": "deny",
      "reason": "本项目用 pnpm，npm install 会写出 package-lock.json"
    },
    {
      "tool": "write",
      "pattern": "\\.env$",
      "action": "ask",
      "reason": "确认：这是要写 .env 吗？"
    }
  ]
}
```

| 字段 | 说明 |
|---|---|
| `context[]` | 纯文本约定，`SessionStart` 注入。**没有任何工具限制** |
| `rules[].tool` | 工具名，大小写不敏感。`*` 或省略 = 所有工具；也支持 `bash\|write` |
| `rules[].pattern` | 正则。默认忽略大小写，`"ignoreCase": false` 可关闭 |
| `rules[].action` | `deny`（拦截）或 `ask`（请求确认）。**其它值一律忽略** |
| `rules[].reason` | 拦截时展示的理由 |

**工具名**：MiniMax Code 的原生名是**小写**的 `bash` / `read` / `write` / `edit` / `task`。
配置里写 `"Bash"` 也能命中（匹配时两边转小写），但建议直接写原生名。

**匹配的文本**：从 `tool_input` 里取已知字段——`bash` 的 `command`，写文件类工具的 `file_path` 与内容字段等——
**每个字段单独匹配，任一字段命中即命中**（此前各字段用换行拼成一整段，`^` / `$` 只锚在整段的开头结尾，
上面那条 `\.env$` 对带内容的写入永不命中）。所以锚点落在每个字段自己的开头结尾；**横跨两个字段的模式不会命中**。
一个字段都取不到时退化为整个 `tool_input` 的 JSON。单次匹配的文本**总量**上限 20000 字符。

### `entrypoints[]` —— 会话开场索引

| 字段 | 必填 | 默认 | 说明 |
|---|---|---|---|
| `id` | — | — | **必填**，诊断用 |
| `label` | 否 | `id` | 注入块的标题 |
| `kind` | 否 | `markdown-table` | `markdown-table` 或 `budget` |
| `file` | table 必填 | — | 相对**仓库根**。**绝对路径与含 `..` 一律拒绝** |
| `from` / `to` | 否 | — / 下一个**同级或更高级**标题 | 正则优先、编译失败回退字面量前缀 |
| `statuses` | 否 | `["🔴", "🟡", "⏳"]` | 只保留这些状态的行 |
| `maxRows` / `maxChars` | 否 | `20` / `1800`（硬上限 4000） | 见下 |
| `config`（budget） | 否 | `doc-budget.json` | 阈值来源 |

**四条硬规则**（都是踩出来的）：

1. **只读。** 绝不写回账本载体或任何文件。注入块是**索引不是副本** ——
   每条带 `（file:起-止 行）` 与标题摘要，正文永远靠 `Read` 回填。
2. **完成行不出现。** 剥掉行内反引号 span 之后，**整行**含 `~~` 的行被丢弃（「未完成投影」不变量）——
   `~~` 落在状态格、事项格、备注格都算，单个 `~~` 也算；反引号 span 里的 `~~` 是字面引用，不算。
3. **`from` 的终止是「同级或更高级标题」**，不是「任意标题」——真实账本的表格常挂在
   `### 子分组` 之下，按任意标题截断会让**表格整个读不到**。
4. **标题取自前两格里「剥掉状态符号后更长」的那一格。** 真实仓库两种列序并存。

**`kind: "budget"`** —— 把「账本 N KB / 交接 N 行 / 已越线」推到模型面前：

```
[entrypoints] 体量：HANDOFF 2065 行/637 KB(超) · AGENTS 92 KB(超) · 活账本 90 KB(超 6×, 26 死行)
```

阈值来自 `<repo>/doc-budget.json` —— 与上游 doc-protocol 体量闸脚本的 `--config` **是同一个文件**（单一真源）。
没有该文件时退回内置 `DEFAULTS`。
⚠️ 本移植仓**不含**那个 python 体量闸脚本（也没移植 doc-protocol 技能），所以在本仓里 `doc-budget.json`
只被本插件的钩子读取；上游「钩子与闸两侧同语义」的那套对账测试在这里没有对应物。

**长度上限**：单条 ≤ `maxChars`（默认 1800，硬上限 4000）；多 entry **总** ≤ 6000。
超长标题截到 80 字并加 `…`。

**任何字段非法都不抛错**：结构非法 → **丢弃该条**；可选字段非法 → **回退默认值**。

## 与 ZCode 版的差异

| 项 | ZCode 版 | 本包（MiniMax） |
|---|---|---|
| 立论依据 | 工作区级 hooks 默认「待信任」，摘要一变就 stale | 项目级 hooks 要在设置里手动打开，改声明就重关 |
| 配置落点 | `.agents/guardrails.json` → `.zcode/guardrails.json` | `.agents/guardrails.json` → `.minimax/guardrails.json` |
| 项目根标记 | `.git` / `.zcode` / `.agents` | `.git` / `.minimax` / `.agents` |
| 工具名 | `Bash` / `Write`（大写） | `bash` / `write`（原生小写；匹配仍大小写不敏感） |
| 命令入口 | 斜杠命令 `/guardrails` | **无斜杠命令**，改为技能 + description 触发 |
| 钩子超时 | `timeoutMs`（毫秒） | `timeout`（**秒**，1–10） |
| `permissionDecision` | ZCode 输出协议 | MiniMax：`hookSpecificOutput.permissionDecision` = `deny` / `ask` |

## 已知限制

- **这不是安全边界，是防手滑。** 删掉规则文件、或换个工具绕过正则，都能规避。
  密钥、权限之类的事不要指望它。
- **正则能力没有沙箱。** 复杂的用户正则可能很慢（ReDoS）；目前只有「匹配文本**总量**截断到
  20000 字符」这一层防护。
- **`PreToolUse` 上的进程启动开销是真实成本。** 一轮里几十次工具调用会累积成秒级延迟。
  嫌慢可以在 `hooks.json` 里把 matcher 收窄成 `"bash|write|edit"` —— 但注意规则是按 `tool`
  逐条声明的，收窄后**针对其它工具（`task` / `web_fetch` / `read` 等）的规则会静默失效**。
  只有在你的规则本来就只针对这三个工具时才收窄。
- **`context[]` 注入有硬上限 20000 字符**（按整行取，超出部分整条不显示并在末行说明剩多少条）。
  宿主的 stdout 上限是 64 KiB、溢出即杀进程 —— 没有这层上限时，一份很长的约定会让**整块注入静默消失**。
- **`cwd` 落在 home 时一律跳过。** 否则规则会意外地对所有会话生效。
- **内置约定集是开着的** —— 任何有账本载体的仓库都会在开场收到一段账本索引。
  不想要就写 `"entrypoints": []` 明确关掉。
