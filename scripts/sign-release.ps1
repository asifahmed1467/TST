# Signs the release APK and AAB with YOUR keystore. You type the passwords when asked; nothing is stored.
# Usage (PowerShell, from the project root):  .\scripts\sign-release.ps1 -Keystore C:\path\tst-hub-release.jks -Alias tst-hub
param(
  [Parameter(Mandatory = $true)][string]$Keystore,
  [string]$Alias = 'tst-hub'
)
$ErrorActionPreference = 'Stop'
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }
$bt = Join-Path $sdk 'build-tools\36.0.0'
$jdk = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { (Get-ChildItem "$env:USERPROFILE\.gradle\jdks" -Directory | Where-Object Name -like '*21*' | Select-Object -First 1).FullName }
$env:JAVA_HOME = $jdk
$apkIn = 'android\app\build\outputs\apk\release\app-release-unsigned.apk'
$aabIn = 'android\app\build\outputs\bundle\release\app-release.aab'
$out = 'store\signed'
if (-not (Test-Path $Keystore)) { throw "Keystore not found: $Keystore" }
if (-not (Test-Path $apkIn) -or -not (Test-Path $aabIn)) { throw 'Build first: cd android; .\gradlew assembleRelease bundleRelease' }
New-Item -ItemType Directory -Force $out | Out-Null

& "$bt\zipalign.exe" -f -p 4 $apkIn "$out\aligned.apk"
Write-Host 'Signing APK. Type the keystore password when asked.'
& "$bt\apksigner.bat" sign --ks $Keystore --ks-key-alias $Alias --out "$out\TST-Hub-1.0.0.apk" "$out\aligned.apk"
Remove-Item "$out\aligned.apk"
& "$bt\apksigner.bat" verify --verbose "$out\TST-Hub-1.0.0.apk"

Write-Host 'Signing AAB. Type the keystore password again.'
Copy-Item $aabIn "$out\TST-Hub-1.0.0.aab" -Force
& "$jdk\bin\jarsigner.exe" -keystore $Keystore -sigalg SHA256withRSA -digestalg SHA-256 "$out\TST-Hub-1.0.0.aab" $Alias
& "$jdk\bin\jarsigner.exe" -verify "$out\TST-Hub-1.0.0.aab" | Select-Object -First 3
Write-Host "Done. Files are in $out"
