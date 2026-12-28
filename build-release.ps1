$ErrorActionPreference = 'Stop'
$env:JAVA_HOME = "C:\Users\DELL\AppData\Local\Android\jdk21\jdk-21.0.13.1+2"
$env:ANDROID_HOME = "C:\Users\DELL\AppData\Local\Android\Sdk"
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\build-tools\37.0.0;$env:ANDROID_HOME\platform-tools;$env:PATH"

Push-Location $PSScriptRoot
try {
  $cfg = Get-Content -Raw (Join-Path $PSScriptRoot "ota-config.json") | ConvertFrom-Json
  $ver = $cfg.version

  Write-Host "1/4 Building OTA web package (docs/ota)..." -ForegroundColor Cyan
  npm run ota:build
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

  Write-Host "2/4 Syncing Capacitor Android..." -ForegroundColor Cyan
  npm run sync
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

  Write-Host "3/4 Building signed Production Release APK & Google Play AAB..." -ForegroundColor Cyan
  Set-Location (Join-Path $PSScriptRoot "android")
  & ".\gradlew.bat" assembleRelease bundleRelease --no-daemon
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

  $relApkSrc = Join-Path $PSScriptRoot "android\app\build\outputs\apk\release\app-release.apk"
  $relAabSrc = Join-Path $PSScriptRoot "android\app\build\outputs\bundle\release\app-release.aab"
  $relApkDst = Join-Path $PSScriptRoot "release\ChienXaDoiKhang-v$ver-release.apk"
  $relAabDst = Join-Path $PSScriptRoot "release\ChienXaDoiKhang-v$ver-release.aab"

  New-Item -ItemType Directory -Force (Join-Path $PSScriptRoot "release") | Out-Null
  Copy-Item $relApkSrc $relApkDst -Force
  Copy-Item $relAabSrc $relAabDst -Force

  Write-Host "4/4 Verifying Production Release APK signature..." -ForegroundColor Cyan
  & "$env:ANDROID_HOME\build-tools\37.0.0\apksigner.bat" verify --print-certs $relApkDst
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

  Write-Host "`nPRODUCTION RELEASE READY:" -ForegroundColor Green
  Write-Host "  APK (Direct Install): $relApkDst" -ForegroundColor Green
  Write-Host "  AAB (Google Play):    $relAabDst" -ForegroundColor Green
} finally {
  Pop-Location
}
