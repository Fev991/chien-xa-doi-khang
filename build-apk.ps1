$ErrorActionPreference = 'Stop'
$env:JAVA_HOME = "C:\Users\DELL\AppData\Local\Android\jdk21\jdk-21.0.13.1+2"
$env:ANDROID_HOME = "C:\Users\DELL\AppData\Local\Android\Sdk"
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:PATH"

Push-Location $PSScriptRoot
try {
  npm run sync
  Set-Location (Join-Path $PSScriptRoot "android")
  & ".\gradlew.bat" assembleDebug --no-daemon
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  $apk = Join-Path $PSScriptRoot "android\app\build\outputs\apk\debug\app-debug.apk"
  $out = Join-Path $PSScriptRoot "ChienXaDoiKhang-debug.apk"
  Copy-Item $apk $out -Force
  Write-Host "`nAPK ready: $out" -ForegroundColor Green
} finally {
  Pop-Location
}
