#!/usr/bin/env node
// 校验本地插件包 —— 在装进 MiniMax Code 之前先把能静态查的问题全查掉。
//
// 查什么（对应 MiniMax Code 本地插件 V1 的包体与清单契约）：
//   1. JSON 可解析、无 BOM、无重复键、非对象根
//   2. 清单必填字段、name 正则、SemVer、category 白名单、exampleQueries 非空
//   3. 图标存在、魔数与扩展名相符（PNG/JPEG/WebP）
//   4. Skill 目录名 == frontmatter name，description 非空
//   5. Hook 事件在白名单内、handler 只用允许的字段、timeout ∈ [1,10]
//   6. 清单里引用的文件都存在，且没有越出插件根
//   7. 包体上限：≤2048 条目 / ≤1024 文件 / 单文件 ≤16 MiB / 总计 ≤64 MiB
//   8. 所有 .mjs 语法可解析（node --check）
//
// 用法：node scripts/validate.mjs [--root <含插件包的目录>] [--dir <插件名>]
//   --root  插件包所在目录，默认是源码仓的 plugins/；装完之后指向 <DataDir>/plugins 校验安装态
//   --dir   只校验这一个插件包（按**目录名**筛，不是路径）
// 退出码 0 = 全部通过；1 = 有错。

import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const rootArg = argv.includes("--root") ? argv[argv.indexOf("--root") + 1] : null;
/** 校验哪个目录下的插件包：默认源码仓的 plugins/，也可指向安装后的目录。 */
const PLUGINS_DIR = rootArg ? resolve(rootArg) : join(REPO, "plugins");

const NAME_RE = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const CATEGORIES = new Set([
  "Office", "Studio", "Design & Sites", "Code", "Business", "Sales",
  "Productivity", "Science & Healthcare", "Education", "Other",
]);
const EVENTS = new Set([
  "SessionStart", "SessionEnd", "UserPromptSubmit", "PreToolUse", "PermissionRequest",
  "PostToolUse", "SubagentStart", "SubagentStop", "Stop", "PreCompact", "PostCompact",
]);
const HANDLER_FIELDS = new Set(["type", "command", "commandWindows", "timeout", "name"]);
const PATH_SEGMENT_RE = /^[A-Za-z0-9._-]+$/;
const RESERVED_BASENAMES = new Set([
  "CON", "PRN", "AUX", "NUL",
  ...Array.from({ length: 9 }, (_, i) => `COM${i + 1}`),
  ...Array.from({ length: 9 }, (_, i) => `LPT${i + 1}`),
]);

const LIMITS = { entries: 2048, files: 1024, fileBytes: 16 * 1024 * 1024, totalBytes: 64 * 1024 * 1024 };

const problems = [];
const fail = (where, msg) => problems.push(`${where}: ${msg}`);

// ---------------------------------------------------------------------------
// JSON 解析：额外拒重复键、注释、尾逗号、BOM
// ---------------------------------------------------------------------------

function parseJsonStrict(text, where) {
  if (text.charCodeAt(0) === 0xfeff) {
    fail(where, "文件带 UTF-8 BOM，必须是无 BOM 的 UTF-8");
    return null;
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    fail(where, `JSON 解析失败（可能是注释/尾逗号）：${e.message}`);
    return null;
  }
}

/** 递归下降扫描，找重复键（JSON.parse 会静默合并重复键，运行时却会报错）。 */
function findDuplicateKeys(text) {
  let i = 0;
  const dups = [];

  const ws = () => { while (i < text.length && /\s/.test(text[i])) i++; };

  const parseValue = () => {
    ws();
    const c = text[i];
    if (c === "{") return parseObject();
    if (c === "[") return parseArray();
    if (c === '"') return parseString();
    // 字面量
    const start = i;
    while (i < text.length && !/[,}\]\s]/.test(text[i])) i++;
    return text.slice(start, i);
  };

  const parseString = () => {
    const start = i;
    i++; // 开引号
    while (i < text.length) {
      if (text[i] === "\\") { i += 2; continue; }
      if (text[i] === '"') { i++; break; }
      i++;
    }
    try { return JSON.parse(text.slice(start, i)); } catch { return text.slice(start, i); }
  };

  const parseObject = () => {
    const seen = new Set();
    i++; // {
    ws();
    if (text[i] === "}") { i++; return; }
    for (;;) {
      ws();
      const key = parseString();
      if (seen.has(key)) dups.push(key);
      seen.add(key);
      ws();
      if (text[i] !== ":") { i++; return; }
      i++;
      parseValue();
      ws();
      if (text[i] === ",") { i++; continue; }
      if (text[i] === "}") { i++; return; }
      i++;
      return;
    }
  };

  const parseArray = () => {
    i++; // [
    ws();
    if (text[i] === "]") { i++; return; }
    for (;;) {
      parseValue();
      ws();
      if (text[i] === ",") { i++; continue; }
      if (text[i] === "]") { i++; return; }
      i++;
      return;
    }
  };

  parseValue();
  return dups;
}

function readJsonFile(path, where) {
  if (!existsSync(path)) {
    fail(where, "文件不存在");
    return null;
  }
  const text = readFileSync(path, "utf-8");
  const dups = findDuplicateKeys(text);
  if (dups.length) fail(where, `存在重复键：${[...new Set(dups)].join(", ")}`);
  const parsed = parseJsonStrict(text, where);
  if (parsed === null) return null;
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    fail(where, "根节点必须是 JSON 对象");
    return null;
  }
  return parsed;
}

// ---------------------------------------------------------------------------
// 路径检查
// ---------------------------------------------------------------------------

function checkManifestRelPath(p, where) {
  if (typeof p !== "string" || !p.trim()) {
    fail(where, "路径必须是非空字符串");
    return false;
  }
  if (p.includes("\\")) { fail(where, `路径必须用 "/" 分隔：${p}`); return false; }
  if (p.startsWith("/") || /^[A-Za-z]:/.test(p)) { fail(where, `不能用绝对路径：${p}`); return false; }
  if (p.split("/").includes("..")) { fail(where, `不能含 ".."：${p}`); return false; }
  for (const seg of p.split("/")) {
    if (!seg) { fail(where, `路径有空段：${p}`); return false; }
    if (!PATH_SEGMENT_RE.test(seg)) { fail(where, `路径段含非法字符：${seg}`); return false; }
    if (seg.endsWith(".")) { fail(where, `路径段不能以 "." 结尾：${seg}`); return false; }
    if (RESERVED_BASENAMES.has(seg.toUpperCase())) { fail(where, `路径段是 Windows 保留名：${seg}`); return false; }
    if (Buffer.byteLength(seg, "utf-8") > 128) { fail(where, `路径段超 128 字节：${seg}`); return false; }
  }
  if (Buffer.byteLength(p, "utf-8") > 512) { fail(where, `路径超 512 字节：${p}`); return false; }
  return true;
}

// ---------------------------------------------------------------------------
// 图标
// ---------------------------------------------------------------------------

function checkIcon(root, rel, where) {
  const abs = join(root, rel);
  if (!existsSync(abs)) { fail(where, `图标不存在：${rel}`); return; }
  const ext = rel.toLowerCase().split(".").pop();
  const buf = readFileSync(abs);
  const isPng = buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isJpeg = buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp = buf.length > 12 && buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP";
  const ok = (ext === "png" && isPng) || (["jpg", "jpeg"].includes(ext) && isJpeg) || (ext === "webp" && isWebp);
  if (!ok) fail(where, `图标字节与扩展名不符：${rel}`);
}

// ---------------------------------------------------------------------------
// Skill
// ---------------------------------------------------------------------------

function checkSkill(root, rel, where) {
  const abs = join(root, rel);
  if (!existsSync(abs)) { fail(where, `技能文件不存在：${rel}`); return; }
  const text = readFileSync(abs, "utf-8");
  if (text.charCodeAt(0) === 0xfeff) fail(where, "SKILL.md 带 BOM");
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) { fail(where, "SKILL.md 缺少 YAML frontmatter"); return; }
  const fm = m[1];
  const name = /^name:\s*(.+)$/m.exec(fm)?.[1]?.trim();
  const desc = /^description:\s*([\s\S]*?)(?=\n[a-zA-Z_-]+:|$)/m.exec(fm)?.[1]?.trim();
  const dirName = rel.split("/")[1];
  if (!name) fail(where, `frontmatter 缺 name：${rel}`);
  else if (name !== dirName) fail(where, `frontmatter name (${name}) 必须与目录名 (${dirName}) 一致`);
  else if (!NAME_RE.test(name)) fail(where, `技能名不合规：${name}`);
  if (!desc) fail(where, `frontmatter 缺 description：${rel}`);
  else if (desc.length > 1024) fail(where, `description 超 1024 字符（${desc.length}）：${rel}`);
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

function checkHookDoc(root, rel, where) {
  const abs = join(root, rel);
  if (!existsSync(abs)) { fail(where, `hook 文件不存在：${rel}`); return; }
  const doc = readJsonFile(abs, where);
  if (!doc) return;
  if (!doc.hooks || typeof doc.hooks !== "object" || Array.isArray(doc.hooks)) {
    fail(where, 'hook 文件缺少 "hooks" 对象');
    return;
  }
  let handlerCount = 0;
  for (const [event, groups] of Object.entries(doc.hooks)) {
    if (!EVENTS.has(event)) {
      fail(where, `不支持的事件：${event}`);
      continue;
    }
    if (!Array.isArray(groups)) { fail(where, `${event} 的值必须是数组`); continue; }
    for (const [gi, group] of groups.entries()) {
      const gwhere = `${where} [${event}#${gi}]`;
      if (group.matcher !== undefined) {
        if (typeof group.matcher !== "string" || group.matcher.length > 256) {
          fail(gwhere, "matcher 必须是 ≤256 字符的字符串");
        }
      }
      if (!Array.isArray(group.hooks) || group.hooks.length === 0) {
        fail(gwhere, "hooks 数组缺失或为空");
        continue;
      }
      for (const [hi, handler] of group.hooks.entries()) {
        const hwhere = `${gwhere}[${hi}]`;
        handlerCount++;
        for (const key of Object.keys(handler)) {
          if (!HANDLER_FIELDS.has(key)) fail(hwhere, `不允许的 handler 字段：${key}`);
        }
        if (handler.type !== "command") fail(hwhere, `type 必须是 "command"，实际 ${JSON.stringify(handler.type)}`);
        if (typeof handler.command !== "string" || !handler.command.trim()) fail(hwhere, "command 缺失或为空");
        if (handler.commandWindows !== undefined && (typeof handler.commandWindows !== "string" || !handler.commandWindows.trim())) {
          fail(hwhere, "commandWindows 必须是非空字符串");
        }
        if (handler.timeout !== undefined) {
          if (!Number.isInteger(handler.timeout) || handler.timeout < 1 || handler.timeout > 10) {
            fail(hwhere, `timeout 必须是 1..10 的整数，实际 ${JSON.stringify(handler.timeout)}`);
          }
        }
        // 命令里引用的脚本必须真实存在（粗粒度：抓 ${PLUGIN_ROOT}/... 的字面量）
        for (const cmd of [handler.command, handler.commandWindows].filter(Boolean)) {
          const m = /\$\{PLUGIN_ROOT\}\\?\/([^\s"]+)/.exec(cmd);
          if (m) {
            const target = m[1].replace(/\\/g, "/");
            if (!existsSync(join(root, target))) fail(hwhere, `命令引用的脚本不存在：${target}`);
          }
        }
      }
    }
  }
  if (handlerCount === 0) fail(where, "没有任何可执行 handler");
  if (handlerCount > 64) fail(where, `可执行 handler 超过 64 个（${handlerCount}）`);
}

// ---------------------------------------------------------------------------
// 包体统计
// ---------------------------------------------------------------------------

function walk(root) {
  const out = [];
  const stack = [root];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const abs = join(dir, entry.name);
      const st = lstatSync(abs);
      if (st.isSymbolicLink()) { out.push({ abs, link: true, size: 0 }); continue; }
      if (st.isDirectory()) { out.push({ abs, dir: true, size: 0 }); stack.push(abs); continue; }
      out.push({ abs, size: st.size });
    }
  }
  return out;
}

function checkPackageLimits(root, where) {
  const entries = walk(root);
  const files = entries.filter((e) => !e.dir && !e.link);
  const dirs = entries.filter((e) => e.dir);
  const links = entries.filter((e) => e.link);
  if (entries.length + 1 > LIMITS.entries) fail(where, `条目数 ${entries.length + 1} 超过 ${LIMITS.entries}`);
  if (files.length > LIMITS.files) fail(where, `文件数 ${files.length} 超过 ${LIMITS.files}`);
  let total = 0;
  for (const f of files) {
    if (f.size > LIMITS.fileBytes) fail(where, `单文件超 16 MiB：${relative(root, f.abs)}`);
    total += f.size;
  }
  if (total > LIMITS.totalBytes) fail(where, `包体总大小 ${(total / 1048576).toFixed(1)} MiB 超过 64 MiB`);
  for (const l of links) fail(where, `不允许符号链接：${relative(root, l.abs)}`);
  // 大小写不敏感的路径冲突
  const seen = new Map();
  for (const e of [...files, ...dirs]) {
    const rel = relative(root, e.abs).toLowerCase();
    if (seen.has(rel)) fail(where, `大小写不敏感的路径冲突：${relative(root, e.abs)} 与 ${seen.get(rel)}`);
    else seen.set(rel, relative(root, e.abs));
  }
  return { files: files.length, bytes: total };
}

// ---------------------------------------------------------------------------
// 单个插件包
// ---------------------------------------------------------------------------

function checkPlugin(dir) {
  const root = join(PLUGINS_DIR, dir);
  const where = `plugins/${dir}`;
  const manifestPath = join(root, ".minimax-plugin", "plugin.json");

  if (!existsSync(manifestPath)) { fail(where, "缺少 .minimax-plugin/plugin.json"); return null; }
  const manifest = readJsonFile(manifestPath, `${where}/.minimax-plugin/plugin.json`);
  if (!manifest) return null;

  // 必填字段
  for (const key of ["schemaVersion", "name", "version", "description", "author", "icon", "category", "exampleQueries", "apps", "mcpServers", "skills"]) {
    if (manifest[key] === undefined) fail(where, `清单缺必填字段：${key}`);
  }
  if (manifest.schemaVersion !== 1) fail(where, `schemaVersion 必须是 1，实际 ${JSON.stringify(manifest.schemaVersion)}`);
  if (typeof manifest.name !== "string" || !NAME_RE.test(manifest.name)) fail(where, `name 不合规：${manifest.name}`);
  else if (manifest.name !== dir) fail(where, `清单 name (${manifest.name}) 必须与目录名 (${dir}) 一致`);
  if (typeof manifest.version !== "string" || !SEMVER_RE.test(manifest.version)) fail(where, `version 不是 SemVer：${manifest.version}`);
  if (typeof manifest.author !== "string" || !manifest.author.trim()) fail(where, "author 必须是非空字符串");
  if (!CATEGORIES.has(manifest.category)) fail(where, `category 不在白名单：${manifest.category}`);
  if (!Array.isArray(manifest.exampleQueries) || manifest.exampleQueries.length === 0) fail(where, "exampleQueries 必须是非空数组");
  else {
    // 契约上限 0–3 条（本地插件 V1 契约与官方上架指南同款）：写多了宿主/上架校验会拒。
    if (manifest.exampleQueries.length > 3) fail(where, `exampleQueries 最多 3 条，实际 ${manifest.exampleQueries.length} 条`);
    manifest.exampleQueries.forEach((q, i) => {
      if (typeof q !== "string" || !q.trim()) fail(where, `exampleQueries[${i}] 必须是非空字符串`);
      else if (q.length > 4096) fail(where, `exampleQueries[${i}] 超过 4096 字符`);
    });
  }
  for (const key of ["apps", "mcpServers", "skills", "agents", "hooks"]) {
    if (manifest[key] !== undefined && !Array.isArray(manifest[key])) fail(where, `${key} 必须是数组`);
  }

  // 图标
  if (typeof manifest.icon === "string") checkIcon(root, manifest.icon, where);
  if (manifest.darkIcon !== undefined) {
    if (typeof manifest.darkIcon !== "string") fail(where, "darkIcon 必须是字符串");
    else checkIcon(root, manifest.darkIcon, where);
  }

  // 能力：至少一项非空
  const caps = {
    apps: (manifest.apps || []).length,
    mcpServers: (manifest.mcpServers || []).length,
    skills: (manifest.skills || []).length,
    agents: (manifest.agents || []).length,
    hooks: (manifest.hooks || []).length,
  };
  if (Object.values(caps).every((n) => n === 0)) fail(where, "没有任何有效能力（apps/mcpServers/skills/agents/hooks 全空）");

  // 引用的文件
  const referenced = [];
  for (const [key, list] of Object.entries(caps)) {
    for (const rel of manifest[key] || []) {
      if (!checkManifestRelPath(rel, where)) continue;
      referenced.push(rel);
      const abs = join(root, rel);
      if (!existsSync(abs)) { fail(where, `清单引用的文件不存在：${rel}`); continue; }
      if (key === "skills") {
        if (!/^skills\/[a-z][a-z0-9_-]*\/SKILL\.md$/.test(rel)) fail(where, `技能路径必须形如 skills/<name>/SKILL.md：${rel}`);
        else checkSkill(root, rel, where);
      }
      if (key === "hooks") checkHookDoc(root, rel, where);
      if (key === "apps") {
        const app = readJsonFile(abs, `${where}/${rel}`);
        if (app) {
          if (app.schemaVersion !== 1) fail(where, `${rel}: schemaVersion 必须是 1`);
          if (typeof app.provider !== "string" || !/^[a-z0-9_-]{1,64}$/.test(app.provider)) fail(where, `${rel}: provider 不合规`);
          for (const k of Object.keys(app)) if (!["schemaVersion", "provider", "$schema"].includes(k)) fail(where, `${rel}: 不允许的字段 ${k}`);
        }
      }
      if (key === "mcpServers") {
        const mcp = readJsonFile(abs, `${where}/${rel}`);
        if (mcp) {
          if (!mcp.mcpServers || typeof mcp.mcpServers !== "object" || !Object.keys(mcp.mcpServers).length) fail(where, `${rel}: mcpServers 必须是非空对象`);
          for (const [name, srv] of Object.entries(mcp.mcpServers || {})) {
            if (!NAME_RE.test(name)) fail(where, `${rel}: 服务器名不合规 ${name}`);
            if (!["stdio", "streamable-http", "sse"].includes(srv.type)) fail(where, `${rel}: 不支持的传输 ${srv.type}`);
          }
        }
      }
    }
  }

  // 语法检查
  for (const entry of walk(root)) {
    if (entry.dir || entry.link) continue;
    if (!entry.abs.endsWith(".mjs") && !entry.abs.endsWith(".js")) continue;
    try {
      execFileSync("node", ["--check", entry.abs], { stdio: "pipe" });
    } catch (e) {
      fail(where, `脚本语法错误：${relative(root, entry.abs)}\n${e.stderr?.toString() || e.message}`);
    }
  }

  const size = checkPackageLimits(root, where);
  return { dir, manifest, caps, size, referenced };
}

// ---------------------------------------------------------------------------
// 入口
// ---------------------------------------------------------------------------

const argv2 = process.argv.slice(2);
const only = argv2.includes("--dir") ? argv2[argv2.indexOf("--dir") + 1] : null;

if (!existsSync(PLUGINS_DIR)) {
  console.error("找不到 plugins/ 目录");
  process.exit(1);
}

const dirs = readdirSync(PLUGINS_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .filter((d) => (only ? d === only : true));

if (dirs.length === 0) {
  console.error(only ? `没有名为 ${only} 的插件包` : "plugins/ 下没有插件包");
  process.exit(1);
}

const results = [];
for (const dir of dirs) {
  const before = problems.length;
  const r = checkPlugin(dir);
  results.push({ dir, r, ok: problems.length === before });
}

console.log("插件包校验\n" + "=".repeat(60));
for (const { dir, r, ok } of results) {
  if (!r) { console.log(`✗ ${dir} —— 清单不可用`); continue; }
  const caps = Object.entries(r.caps).filter(([, n]) => n > 0).map(([k, n]) => `${k}:${n}`).join(" ");
  console.log(`${ok ? "✓" : "✗"} ${dir}  v${r.manifest.version}  [${r.manifest.category}]  ${caps}`);
  console.log(`   ${r.size.files} 文件 / ${(r.size.bytes / 1024).toFixed(1)} KiB`);
}
console.log("=".repeat(60));

if (problems.length) {
  console.log(`\n发现 ${problems.length} 个问题：\n`);
  for (const p of problems) console.log(`  • ${p}`);
  process.exit(1);
}
console.log("\n全部通过。");
