# Build all Election Watch LaTeX documents to docs/pdf
# Requires MiKTeX (xelatex). Run from repo root or docs/scripts.

$ErrorActionPreference = "Stop"
$DocsRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$RepoRoot = Resolve-Path (Join-Path $DocsRoot "..")
$PdfOut = Join-Path $DocsRoot "pdf"
$TemplateDir = Join-Path $DocsRoot "templates\latex"
$LogoDir = Join-Path $DocsRoot "assets\logos"
$ScreenshotDir = Join-Path $DocsRoot "assets\screenshots"
$DiagramDir = Join-Path $DocsRoot "assets\diagrams"

New-Item -ItemType Directory -Force -Path $PdfOut | Out-Null

$xelatex = Get-Command xelatex -ErrorAction SilentlyContinue
if (-not $xelatex) {
  $guess = "C:\Users\Ms-Electronics\AppData\Local\Programs\MiKTeX\miktex\bin\x64\xelatex.exe"
  if (Test-Path $guess) { $xelatexPath = $guess }
  else { throw "xelatex not found on PATH. Install MiKTeX or add it to PATH." }
} else {
  $xelatexPath = $xelatex.Source
}

$packages = @(
  "01-requirements",
  "02-system-design",
  "03-security-and-integrity",
  "04-testing-and-qa",
  "05-user-manuals",
  "06-deployment-and-maintenance",
  "07-project-handover",
  "08-maintenance-agreement",
  "09-legal-and-privacy"
)

$env:TEXINPUTS = "$TemplateDir;$LogoDir;$ScreenshotDir;$DiagramDir;"
# MiKTeX may need auto-install on first run
$env:MIKTEX_AUTOINSTALL = "1"

$results = @()
foreach ($pkg in $packages) {
  $dir = Join-Path $DocsRoot $pkg
  $main = Join-Path $dir "main.tex"
  if (-not (Test-Path $main)) {
    Write-Warning "Missing $main"
    $results += [pscustomobject]@{ Package = $pkg; Status = "MISSING"; Pdf = "" }
    continue
  }
  Push-Location $dir
  try {
    Write-Host "=== Building $pkg ===" -ForegroundColor Cyan
    & $xelatexPath -interaction=nonstopmode -halt-on-error main.tex | Tee-Object -Variable buildLog | Out-Null
    & $xelatexPath -interaction=nonstopmode -halt-on-error main.tex | Out-Null
    $pdf = Join-Path $dir "main.pdf"
    if (Test-Path $pdf) {
      $destName = switch ($pkg) {
        "01-requirements" { "EW-SRS-01-Software-Requirements-Specification.pdf" }
        "02-system-design" { "EW-SDD-02-Software-Design-and-Architecture.pdf" }
        "03-security-and-integrity" { "EW-SEC-03-Security-and-Election-Integrity.pdf" }
        "04-testing-and-qa" { "EW-QA-04-Testing-and-QA.pdf" }
        "05-user-manuals" { "EW-UM-05-User-Manual.pdf" }
        "06-deployment-and-maintenance" { "EW-OPS-06-Deployment-and-Maintenance.pdf" }
        "07-project-handover" { "EW-HO-07-Project-Handover.pdf" }
        "08-maintenance-agreement" { "EW-MSA-08-Maintenance-Agreement.pdf" }
        "09-legal-and-privacy" { "EW-LEG-09-Privacy-and-Legal.pdf" }
        default { "$pkg.pdf" }
      }
      Copy-Item -Force $pdf (Join-Path $PdfOut $destName)
      $results += [pscustomobject]@{ Package = $pkg; Status = "OK"; Pdf = $destName }
      Write-Host "OK -> pdf\$destName" -ForegroundColor Green
    } else {
      $results += [pscustomobject]@{ Package = $pkg; Status = "FAIL"; Pdf = "" }
      Write-Host "FAIL $pkg" -ForegroundColor Red
    }
  } catch {
    $results += [pscustomobject]@{ Package = $pkg; Status = "ERROR"; Pdf = $_.Exception.Message }
    Write-Host "ERROR $pkg : $_" -ForegroundColor Red
  } finally {
    Pop-Location
  }
}

$results | Format-Table -AutoSize
$results | ConvertTo-Json | Set-Content (Join-Path $PdfOut "build-report.json")
Write-Host "PDFs in $PdfOut"
