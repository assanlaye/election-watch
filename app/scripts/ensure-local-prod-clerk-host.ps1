# Ensures Windows hosts maps local.electionwatch.live → 127.0.0.1
# so Clerk production keys work locally (required by Clerk — localhost is rejected).

$ErrorActionPreference = "Stop"
$hostLine = "127.0.0.1 local.electionwatch.live"
$hostsPath = "$env:SystemRoot\System32\drivers\etc\hosts"

$existing = Get-Content $hostsPath -ErrorAction Stop
if ($existing | Where-Object { $_ -match '^\s*127\.0\.0\.1\s+local\.electionwatch\.live\s*$' }) {
  Write-Host "hosts already has local.electionwatch.live"
  exit 0
}

try {
  Add-Content -Path $hostsPath -Value "`r`n$hostLine" -Encoding ascii
  Write-Host "Added: $hostLine"
} catch {
  Write-Host "Need Administrator to edit hosts. Launching elevated prompt..."
  $arg = "-NoProfile -ExecutionPolicy Bypass -Command `"Add-Content -Path '$hostsPath' -Value '`r`n$hostLine' -Encoding ascii; Write-Host 'Added hosts entry'; Start-Sleep 2`""
  Start-Process powershell -Verb RunAs -ArgumentList $arg -Wait
}
