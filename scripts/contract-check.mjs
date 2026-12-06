// 对照 **宿主契约** 逐条核对插件包 —— 只读，不修改任何文件。
//
// 为什么要有这个脚本：`scripts/validate.mjs` 的白名单是本仓自己写的假设，
// 「validate 通过」只等于通过了这套自检，不等于符合宿主契约。本脚本把契约条款
// 直接抄成可执行检查，避免自检自说自话。
//
// 契约来源（运行时内置 skill 的权威参考，不在本仓内）：
//   plugin-creator/references/local-plugin-v1.md     清单字段、包体限制、路径规则
//   plugin-creator/references/local-plugin-hooks.md  事件表、handler 字段、timeout、
//                                                   matcher 语义、环境变量、输出形状、边界
//   plugin-creator/references/local-plugin-agents.md subagent 声明路径形制、frontmatter 契约、
//                                                   派发名 <plugin>:<agent> 规则
// 换宿主版本后请对照上面三份重新核对一次常量。
//
// 覆盖范围：清单字段与必填项、事件表、handler 字段白名单、timeout 区间、matcher 语义、
// 包体与路径限制、handler 总数、subagent 声明路径形制（agents/<name>.md 平铺）、
// 每个包至少一个有效能力（apps/mcpServers/skills/agents/hooks 不能全空）。
// **不覆盖**（需要运行时实测或另写检查）：共享事件预算（普通事件 15 秒、SessionEnd 合计 3 秒、
// 最多 8 个命令并发）、stdout/stderr 64 KiB 与注入文本 65536 字符与 stdin 1 MiB 的边界、
// 各事件允许的输出形状、以及宿主是否真的提供 node 可执行文件。
//
// 用法：
//   node scripts/contract-check.mjs                      # 核对本仓 plugins/
//   node scripts/contract-check.mjs "<DataDir>\plugins"   # 核对已安装的包

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = dirname(fileURLToPath(import.meta.url)).replace(/[\\/]scripts$/, "");
const ROOT = process.argv[2] ?? join(REPO, "plugins");

// 本仓应当有的三个包**永远**在核对清单里。
//
// 旧实现用 `existsSync(ROOT/memory-loop)` 决定要不要核对：清单为空 → 循环一次都不执行 →
// 输出「0 项检查，0 项不符」并 exit 0 —— 指错目录、或已装目录里缺一个包，都会**假绿**。
// 现在清单 = 期望的三个 + 目录里实际存在的任何插件包（多出来的包也顺手核对）。
const EXPECTED = ["memory-loop", "project-guardrails", "skill-forge"];
const DISCOVERED = existsSync(ROOT)
  ? readdirSync(ROOT, { withFileTypes: true })
      .filter((d) => d.isDirectory() && existsSync(join(ROOT, d.name, ".minimax-plugin", "plugin.json")))
      .map((d) => d.name)
  : [];
const PLUGINS = [...new Set([...EXPECTED, ...DISCOVERED])].sort();

if (!existsSync(ROOT)) {
  console.error(`契约核对根目录不存在：${ROOT}`);
  process.exit(1);
}

// ---- 契约常量 ----
const CATEGORIES = ["Office", "Studio", "Design & Sites", "Code", "Business", "Sales", "Productivity", "Science & Healthcare", "Education", "Other"];
const NAME_RE = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;
const MANIFEST_FIELDS = ["schemaVersion", "name", "displayName", "version", "description", "author", "icon", "darkIcon", "category", "exampleQueries", "apps", "mcpServers", "skills", "agents", "hooks", "$schema"];
const REQUIRED = ["schemaVersion", "name", "version", "description", "author", "icon", "category", "exampleQueries", "apps", "mcpServers", "skills"];

// 清单里的数组字段可能被写坏成数字 / 对象 / 字符串。`ok()` 只记不符、不会拦下后续代码，
// 所以遍历与计数前统一收敛成数组 —— 否则 `for (const x of v ?? [])` 遇到数字或对象会抛
// TypeError，把整轮核对打断，后面的包与检查全都跑不到。
const asList = (v) => (Array.isArray(v) ? v : []);
const HANDLER_FIELDS = ["type", "command", "commandWindows", "timeout"];
const EVENTS = {
  SessionStart: { matcherTarget: "source", values: ["startup", "resume", "clear", "compact", "fork"] },
  SessionEnd: { matcherTarget: "reason" },
  UserPromptSubmit: { matcherTarget: null },
  PreToolUse: { matcherTarget: "tool_name" },
  PermissionRequest: { matcherTarget: "tool_name" },
  PostToolUse: { matcherTarget: "tool_name" },
  SubagentStart: { matcherTarget: "agent_type" },
  SubagentStop: { matcherTarget: "agent_type" },
  Stop: { matcherTarget: null },
  PreCompact: { matcherTarget: "trigger", values: ["manual", "auto"] },
  PostCompact: { matcherTarget: "trigger", values: ["manual", "auto"] },
};
const KNOWN_EVENTS = Object.keys(EVENTS);

let fails = 0;
let checks = 0;
const ok = (cond, msg) => {
  checks += 1;
  if (!cond) {
    fails += 1;
    console.log(`    ✗ ${msg}`);
  }
};

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

console.log(`契约核对根目录：${ROOT}`);

for (const plugin of PLUGINS) {
  const root = join(ROOT, plugin);
  console.log(`\n== ${plugin} ==`);
  if (!existsSync(root)) {
    console.log("    ✗ 目录不存在");
    fails += 1;
    continue;
  }

  // ---------- 清单契约 ----------
  const mPath = join(root, ".minimax-plugin", "plugin.json");
  ok(existsSync(mPath), "缺少 .minimax-plugin/plugin.json");
  if (!existsSync(mPath)) continue;
  const raw = readFileSync(mPath, "utf8");
  ok(!raw.startsWith("\uFEFF"), "manifest 带 BOM");
  const m = JSON.parse(raw);

  for (const f of REQUIRED) ok(m[f] !== undefined, `manifest 缺必填字段 ${f}`);
  for (const k of Object.keys(m)) ok(MANIFEST_FIELDS.includes(k), `manifest 含未文档化字段 ${k}`);
  ok(m.schemaVersion === 1, "schemaVersion 必须为 1");
  ok(NAME_RE.test(m.name ?? ""), "name 不符合 ^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$");
  ok(typeof m.version === "string" && /^\d+\.\d+\.\d+/.test(m.version), "version 不是 SemVer");
  ok(typeof m.description === "string" && m.description.trim().length > 0, "description 为空");
  ok(CATEGORIES.includes(m.category), `category "${m.category}" 不在固定分类表里`);
  ok(Array.isArray(m.exampleQueries) && m.exampleQueries.length >= 1 && m.exampleQueries.length <= 3, "exampleQueries 必须 1-3 条");
  for (const q of m.exampleQueries ?? []) ok(typeof q === "string" && q.trim().length > 0 && q.length <= 4096, "exampleQuery 为空或超 4096 字符");
  ok(existsSync(join(root, m.icon)), `icon 文件不存在：${m.icon}`);
  ok(/\.(png|jpg|jpeg|webp)$/.test(m.icon), "icon 扩展名必须是 .png/.jpg/.jpeg/.webp");
  if (m.darkIcon) ok(existsSync(join(root, m.darkIcon)), `darkIcon 文件不存在：${m.darkIcon}`);
  ok(Array.isArray(m.apps) && Array.isArray(m.mcpServers) && Array.isArray(m.skills), "apps/mcpServers/skills 必须是数组");
  for (const s of asList(m.skills)) {
    ok(/^skills\/[a-z][a-z0-9_-]*\/SKILL\.md$/.test(s), `技能路径形制不对：${s}`);
    ok(existsSync(join(root, s)), `技能文件不存在：${s}`);
  }
  // subagent 声明：agents/<name>.md 平铺，不读嵌套目录（local-plugin-agents.md）
  if (m.agents !== undefined) ok(Array.isArray(m.agents), "agents 必须是数组");
  for (const a of asList(m.agents)) {
    ok(/^agents\/[a-z][a-z0-9_-]*\.md$/.test(a), `subagent 路径形制不对：${a}`);
    ok(existsSync(join(root, a)), `subagent 文件不存在：${a}`);
  }

  // 包体与路径限制
  const files = walk(root);
  ok(files.length <= 1024, `普通文件数 ${files.length} 超过 1024`);
  const total = files.reduce((a, f) => a + statSync(f).size, 0);
  ok(total <= 64 * 1024 * 1024, `包体 ${total} 超过 64 MiB`);
  for (const f of files) {
    const rel = f.slice(root.length + 1).replace(/\\/g, "/");
    for (const seg of rel.split("/")) ok(/^[A-Za-z0-9._-]+$/.test(seg), `路径段不合规：${rel}`);
    ok(!/\\/.test(rel), `路径用了反斜杠：${rel}`);
  }

  // ---------- 钩子契约 ----------
  let handlers = 0;
  if (m.hooks !== undefined) ok(Array.isArray(m.hooks), "hooks 必须是数组");
  for (const hp of asList(m.hooks)) {
    ok(/^hooks\/[A-Za-z0-9._\/-]+\.json$/.test(hp), `hooks 路径必须是包内相对 JSON 路径：${hp}`);
    const hpAbs = join(root, hp);
    if (!existsSync(hpAbs)) {
      ok(false, `钩子文件不存在：${hp}`);
      continue;
    }
    const doc = JSON.parse(readFileSync(hpAbs, "utf8"));
    ok(doc && typeof doc === "object" && !Array.isArray(doc), "钩子文档根必须是对象");
    ok(doc.hooks && typeof doc.hooks === "object" && !Array.isArray(doc.hooks), "hooks 必须是对象");
    for (const [ev, groups] of Object.entries(doc.hooks ?? {})) {
      ok(KNOWN_EVENTS.includes(ev), `未知事件 ${ev}`);
      ok(Array.isArray(groups) && groups.length > 0, `${ev} 的分组必须是非空数组`);
      for (const g of groups ?? []) {
        const spec = EVENTS[ev] ?? {};
        if (spec.matcherTarget === null) {
          ok(!("matcher" in g), `${ev} 的 matcher 应省略（契约：matcher 被忽略）`);
        } else if ("matcher" in g) {
          ok(typeof g.matcher === "string" && g.matcher.length > 0 && g.matcher.length <= 256, `${ev} 的 matcher 长度不合规`);
          ok(!/[?<=!]/.test(g.matcher) && !/\\[1-9]/.test(g.matcher), `${ev} 的 matcher 含前瞻或反向引用`);
          if (spec.values) for (const v of g.matcher.split("|")) ok(spec.values.includes(v), `${ev} 的 matcher 值 "${v}" 不在契约允许集合里`);
        }
        ok(Array.isArray(g.hooks) && g.hooks.length > 0, `${ev} 的 hooks 必须是非空数组`);
        for (const h of g.hooks ?? []) {
          handlers += 1;
          for (const k of Object.keys(h)) ok(HANDLER_FIELDS.includes(k), `handler 含未授权字段 ${k}`);
          ok(h.type === "command", "handler 的 type 必须是 command");
          ok(typeof h.command === "string" && h.command.trim().length > 0, "handler 缺 command");
          if (h.commandWindows !== undefined) ok(typeof h.commandWindows === "string" && h.commandWindows.trim().length > 0, "commandWindows 必须是非空字符串");
          if (h.timeout !== undefined) ok(Number.isInteger(h.timeout) && h.timeout >= 1 && h.timeout <= 10, `timeout ${h.timeout} 必须在 1-10 秒`);
          ok(!/"(async|args|shell|prompt|agent|http|mcp_tool)"\s*:/.test(JSON.stringify(h)), "handler 含被禁用的字段");
          ok(/\$\{PLUGIN_ROOT\}/.test(h.command ?? ""), "command 未使用 ${PLUGIN_ROOT}");
          ok(/"/.test(h.command ?? ""), "command 里的展开路径没有加引号");
        }
      }
    }
  }
  // 至少要有一个有效能力。Agent-only / App-only / Skill-only 包都合法
  // （local-plugin-agents.md：「A Plugin may contain only subagents; an Agent-only Plugin is valid」），
  // 所以不能无条件要求每个包都有钩子 handler —— 那是把「Hook-only」的要求套到了所有包上。
  const caps = {
    apps: asList(m.apps).length,
    mcpServers: asList(m.mcpServers).length,
    skills: asList(m.skills).length,
    agents: asList(m.agents).length,
    hooks: asList(m.hooks).length,
  };
  ok(Object.values(caps).some((n) => n > 0), "没有任何有效能力（apps/mcpServers/skills/agents/hooks 全空）");
  if (caps.hooks > 0) ok(handlers >= 1, "声明了 hooks 却没有可执行 handler");
  ok(handlers <= 64, `handler 总数 ${handlers} 超过 64`);

  console.log(`    handler 总数=${handlers} · 文件数=${files.length} · 包体=${(total / 1024).toFixed(0)} KiB`);
}

// 兜底：一次检查都没跑成也是失败 —— 「0 项不符」只有在真的查过东西时才有意义。
if (checks === 0) {
  console.error("没有任何检查被执行 —— 拒绝报绿。");
  process.exit(1);
}

console.log(`\n契约核对完成：${checks} 项检查，${fails} 项不符`);
process.exit(fails === 0 ? 0 : 1);
