---
name: skill-audit
description: 体检 skill 库的数量、规格合规、同名遮蔽与边界重叠。当用户说「体检 skill 库」「看看 skill 是不是太多」「有没有重复的 skill」「skill 是不是写错了」时使用。只读诊断，不自动修改。
descriptions:
  zh-Hans: 体检 skill 库的数量、规格合规、同名遮蔽与边界重叠；只读诊断，不自动修改。
---

体检 skill 库。**只读诊断，不要自动修改** —— 改什么由用户决定。

默认只看**本项目**的 `.minimax/skills/`；用户明确要求时才连用户级技能目录一起看。

## 为什么需要

MiniMax Code 每轮把**可用技能清单**（name + description 摘要）注入上下文。清单一旦超出
上下文预算，超出的技能会**只留名字、不留描述** —— 模型看不出它什么时候该用，
**自动触发率骤降**。这个悬崖没有任何界面警告，只能靠体检发现。

⚠️ 这条「超预算只留名字」的机制是上游 ZCode 侧实测到的行为，**在 MiniMax 侧未核实**。
本技能按它做体检是安全的（宁可多报），但报告里不要把它说成 MiniMax 的既成事实。

## 检查项

### 1. 清单与计数

先确认项目根与项目级 skill 目录。

**项目根怎么定**：与本插件钩子保持同一口径 —— `hooks/lib/project.mjs` 的规则是
**就近的标记获胜**（`.git` / `.minimax` / `.agents` 三者同等权重，向上最多找 40 层），
不是「`.git` 绝对优先」。用 `git rev-parse --show-toplevel` 会得到另一个答案：工作区里
越深的 `.minimax/skills` 优先级越高，两种算法指向的目录可能不同。

优先用 `glob` / `read` 工具直接列 `<工作区>/.minimax/skills/`；要用 shell 时按宿主选写法：

```powershell
# Windows PowerShell
Get-ChildItem -LiteralPath "<工作区>\.minimax\skills" -Force | Select-Object Mode,Name
```

```bash
# macOS / Linux / Git Bash
ls -la "<工作区>/.minimax/skills/" 2>/dev/null || echo "(本项目还没有 .minimax/skills/)"
```

区分三类，分别报数：

- **实体目录** —— 真正占预算的
- **符号链接** —— 指向外部，标明来源，并检查目标是否失效
- 给出总数

### 1b. 同名遮蔽（两块都查时才做）

同一名字同时出现在用户级技能目录与项目级 `.minimax/skills/` 时，究竟哪个生效，
**不要靠规则推断** —— 直接看当前会话的 `<available_skills>` 上下文块：
那里列出的是实际可用的技能与它的描述。有输出 → 逐个列出并提示用户处理。

### 2. 规格合规

| 字段 | 要求 | 违规后果 |
|---|---|---|
| `name` | 必填，且与目录名一致 | **整条 skill 被丢弃** |
| `description` | 必填，非空，**≤ 1024 字符** | 缺失 → 丢弃；超长按本仓 `scripts/validate.mjs` 的口径算 |
| 其它字段 | 会被忽略 | 但 `license` / `model` / `allowed-tools` 是 MiniMax 技能 linter 的**禁用键**，出现就删 |
| 正文 | 建议 ≤ 500 行 | 超长会被 linter 判不合规 |

**`description` 的长度按字符数算，不是字节数。** 用 `wc -c` 量出来的是字节数，
中文一个字算 3 字节 —— 会把 400 字的正常描述误报成 1200「超限」。用 PowerShell 的
`.Length`、或 Node 的 `String.length`、或 `wc -m`（按字符），并且**要剥掉 `description:` 这个键名**
（否则平白多算 12 个字符）。

⚠️ 下面两种写法都只取 `description:` 那一行。description 写成多行（YAML 折行或 `|` / `>` 块标量）时
它们会少算 —— 这种情况直接读文件，按本仓 `scripts/validate.mjs` 的 frontmatter 解析口径判断。

```powershell
# Windows PowerShell：逐个报 description 的字符数
Get-ChildItem -LiteralPath "<工作区>\.minimax\skills" -Directory | ForEach-Object {
  $f = Join-Path $_.FullName 'SKILL.md'
  if (Test-Path -LiteralPath $f) {
    $line = (Select-String -LiteralPath $f -Pattern '^description:' | Select-Object -First 1).Line
    $d = $line -replace '^description:\s*', ''
    "{0,-30} desc={1}" -f $_.Name, $d.Length
  }
}
```

```bash
# macOS / Linux / Git Bash
D="<工作区>/.minimax/skills"
for f in "$D"/*/SKILL.md; do
  [ -e "$f" ] || continue
  n=$(basename "$(dirname "$f")")
  d=$(grep -m1 '^description:' "$f" | sed 's/^description:[[:space:]]*//' | wc -m)
  printf "%-30s desc=%s\n" "$n" "$d"
done
```

### 3. 边界重叠

⚠️ **不要用关键词计数判定重复。** 一个 skill 反复出现某个词，只说明那是它的主题。

判定必须**逐段读原文**，问的是：

> **同一个事实 / 同一条命令，是不是真的在两个文件里各写了一遍？**

### 4. 描述质量

抽查 `description`：是否写清了**什么时候用**？只描述「它是什么」的会被模型忽略。

## 输出格式

```
## 数量
实体 N 个 + 软链 M 个 = 合计 X

## 不合规（会导致 skill 被静默丢弃）
| skill | 问题 | 修法 |

## 边界重叠（逐段读过后确认的）
| skill A | skill B | 重叠的具体内容 | 建议 |

## 描述质量问题
| skill | 现描述 | 问题 |

## 建议
（不自动执行）
```
