<#
.SYNOPSIS
  把源码仓里的插件包装到 MiniMax Code 的本地插件目录。

.DESCRIPTION
  1. 先跑 scripts/validate.mjs —— 静态校验不过就不装。
  2. 逐个复制 plugins/<name>/ 到 <DataDir>/plugins/<name>/。
  3. 把 SKILL.md 里的 __MINIMAX_PLUGIN_ROOT__ 占位符替换成安装后的**绝对路径**
     （部署配置属于安装步骤，源码仓里保留占位符，路径只有一份真源）。
  4. 复制后再跑一次校验，确认装出来的包本身是合法的。

  插件被 MiniMax Code 自动扫描识别；新会话才会加载新的 hook 配置。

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

  # 注入插件绝对路径占位符
  # 历史：memory-loop 的技能曾用 __MINIMAX_PLUGIN_ROOT__ 占位符，指向本插件的绝对路径。
  # 现在改成**运行时由钩子注入**（SessionStart 的 [memory-loop] 块会给出插件根），
  # 所以安装后的包与源码仓逐字节一致 —— 没有第二份真源，也不会有路径漂移。
  $replaced = 0
  Get-ChildItem -LiteralPath $target -Recurse -File -Include *.md,*.mjs,*.json | ForEach-Object {
    $text = [System.IO.File]::ReadAllText($_.FullName)
    if ($text.Contains('__MINIMAX_PLUGIN_ROOT__')) {
      throw "文件里还有路径占位符：$($_.FullName) —— 插件根应改为运行时注入，不要在文件里写死路径。"
    }
  }
  if ($replaced -gt 0) { Write-Ok "已注入绝对路径（$replaced 个文件）" }

  # 校验装出来的包
  & node (Join-Path $PSScriptRoot 'validate.mjs') --dir $name | Out-Null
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
