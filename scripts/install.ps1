<#
.SYNOPSIS
  把源码仓里的插件包装到 MiniMax Code 的本地插件目录。

.DESCRIPTION
  1. 先跑 scripts/validate.mjs —— 静态校验不过就不装。
  2. 逐个复制 plugins/<name>/ 到 <DataDir>/plugins/<name>/。
  3. 检查包里没有 `__MINIMAX_PLUGIN_ROOT__` 路径占位符 —— 插件根由钩子在运行时注入
     （部署路径只有运行时那一份真源，源码仓里不许写死）。
  4. 对**装出来的包**再跑一次校验（`--root <DataDir>/plugins --dir <name>`）。

  插件被 MiniMax Code 自动扫描识别；新会话才会加载新的 hook 配置。

  ⚠️ 本文件必须存为 **UTF-8 with BOM**。Windows PowerShell 5.1 会把无 BOM 的 UTF-8
     按系统 ANSI 代码页（本机为 936/GBK）解码，中文注释被读成乱码后会提前闭合引号，
     报「字符串缺少终止符」「意外的标记 '}'」之类的语法错误。改这个文件时别把 BOM 弄丢。

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\install.ps1
  powershell -ExecutionPolicy Bypass -File scripts\install.ps1 -DataDir '<其它数据目录>\.minimax'
#>
[CmdletBinding()]
param(
  # MiniMax Code 数据目录。默认是本机当前 profile 的数据目录。
  [string]$DataDir = 'D:\IDE\MinimaxCode\,minimax\.minimax',
  # 只校验，不复制
  [switch]$CheckOnly
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$pluginsSrc = Join-Path $repo 'plugins'
$pluginsDst = Join-Path $DataDir 'plugins'

function Write-Step($msg) { Write-Host "==> $msg" -ForegroundColor Cyan }
function Write-Ok($msg)   { Write-Host "    [OK] $msg" -ForegroundColor Green }
function Write-Warn2($msg){ Write-Host "    [!] $msg" -ForegroundColor Yellow }

if (-not (Test-Path -LiteralPath $pluginsSrc)) {
  throw "找不到源码目录：$pluginsSrc"
}

Write-Step "校验源码包"
& node (Join-Path $PSScriptRoot 'validate.mjs')
if ($LASTEXITCODE -ne 0) {
  throw "静态校验未通过 —— 不安装。修好后重跑（node scripts/validate.mjs 看详情）。"
}

if ($CheckOnly) {
  Write-Host "`n--check-only：只校验，未复制。"
  exit 0
}

if (-not (Test-Path -LiteralPath $DataDir)) {
  throw "数据目录不存在：$DataDir —— 用 -DataDir 指定正确路径。"
}

# 只建 plugins/ 子目录，**不碰数据目录根** —— 那是运行中应用自己的状态目录。
$pluginsDst = Join-Path $DataDir 'plugins'
New-Item -ItemType Directory -Force -Path $pluginsDst | Out-Null

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

foreach ($dir in Get-ChildItem -LiteralPath $pluginsSrc -Directory | Sort-Object Name) {
  $name = $dir.Name
  $target = Join-Path $pluginsDst $name

  Write-Step "安装 $name"

  # 目标已存在时，只在它确实是同名插件时才覆盖；否则停下来问人。
  if (Test-Path -LiteralPath $target) {
    $existingManifest = Join-Path $target '.minimax-plugin\plugin.json'
    if (Test-Path -LiteralPath $existingManifest) {
      $existingName = (Get-Content -LiteralPath $existingManifest -Raw -Encoding UTF8 | ConvertFrom-Json).name
      if ($existingName -ne $name) {
        throw "目标目录 $target 已经是另一个插件（name=$existingName）—— 拒绝覆盖。请人工确认后处理。"
      }
    } else {
      throw "目标目录 $target 已存在但没有可识别的清单 —— 拒绝覆盖。请人工确认后处理。"
    }
  }

  # **非破坏性覆盖**：逐项复制过去，不删整个目录。
  # 为什么不整目录替换：目标在 MiniMax Code 的数据目录里，递归删除属于对运行中应用状态
  # 的破坏性操作 —— 运行时安全策略会直接拦下。残留的旧文件由下面的 stale 检查报告出来，
  # 由人决定怎么处理。
  New-Item -ItemType Directory -Force -Path $target | Out-Null
  Get-ChildItem -LiteralPath $dir.FullName -Force | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $target -Recurse -Force
  }

  # 残留检测：目标里有、源码里没有的文件
  $stale = @()
  Get-ChildItem -LiteralPath $target -Recurse -File -Force | ForEach-Object {
    $rel = $_.FullName.Substring($target.Length + 1).Replace('\', '/')
    if (-not (Test-Path -LiteralPath (Join-Path $dir.FullName $rel))) { $stale += $rel }
  }
  if ($stale.Count -gt 0) {
    Write-Warn2 "目标里有源码已没有的残留文件（未删除，请人工确认）：$($stale -join ', ')"
  }

  # 占位符检查：插件根应由钩子在运行时注入，包里不许出现写死的占位符。
  # 历史：memory-loop 的技能曾用 __MINIMAX_PLUGIN_ROOT__ 占位符，指向本插件的绝对路径。
  # 现在改成**运行时由钩子注入**（SessionStart 的 [memory-loop] 块会给出插件根），
  # 所以安装后的包与源码仓逐字节一致 —— 没有第二份真源，也不会有路径漂移。
  #
  # ⚠️ 不能用 `Get-ChildItem -LiteralPath ... -Include *.md,*.mjs,*.json`：`-Include` 与
  # `-LiteralPath` 组合时过滤被忽略（实测会把 .txt / .png 一并返回），于是 1.6 MB 的图标
  # 也会被当文本读一遍。这里改成先取全部文件再按扩展名筛。
  $withPlaceholder = @()
  Get-ChildItem -LiteralPath $target -Recurse -File |
    Where-Object { $_.Extension -in '.md', '.mjs', '.json' } |
    ForEach-Object {
      $text = [System.IO.File]::ReadAllText($_.FullName)
      if ($text.Contains('__MINIMAX_PLUGIN_ROOT__')) { $withPlaceholder += $_.FullName }
    }
  if ($withPlaceholder.Count -gt 0) {
    throw "文件里还有路径占位符：$($withPlaceholder -join ', ') —— 插件根应改为运行时注入，不要在文件里写死路径。"
  }

  # 校验**装出来的包**（不是源码包）：必须带 --root，否则 validate.mjs 默认扫的是源码仓的 plugins/，
  # 这一步就变成了「再校验一次源码」，安装目标被写坏也发现不了。
  & node (Join-Path $PSScriptRoot 'validate.mjs') --root $pluginsDst --dir $name | Out-Null
  if ($LASTEXITCODE -ne 0) {
    throw "安装后的包校验失败：$name"
  }
  Write-Ok "已安装到 $target"
}

Write-Host ""
Write-Host "全部插件已安装。" -ForegroundColor Green
Write-Host "下一步："
Write-Host "  1. MiniMax Code 会自动扫描本地插件（Settings → Plugins → Local）——"
Write-Host "     确认三个插件都出现且没有扫描诊断。"
Write-Host "  2. **开新会话** —— hook 配置在会话启动时快照，运行中的会话不会热加载。"
Write-Host "  3. 验证：见仓库根 README.md 的「验证」一节。"
