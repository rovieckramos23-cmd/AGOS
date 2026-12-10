$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Get-Command flutter -ErrorAction SilentlyContinue)) { throw 'Flutter was not found on PATH. Install Flutter and Android Studio first.' }
if (-not (Test-Path 'android/app/src/main/AndroidManifest.xml')) {
    $temp = Join-Path ([System.IO.Path]::GetTempPath()) ('agos-scaffold-' + [guid]::NewGuid().ToString('N'))
    try {
        flutter create --platforms=android --org com.agos --project-name agos --no-pub $temp
        if ($LASTEXITCODE -ne 0) { throw 'Flutter scaffold generation failed.' }
        Copy-Item (Join-Path $temp 'android') -Destination . -Recurse -Force
        Copy-Item (Join-Path $temp '.metadata') -Destination . -Force
        $manifest = 'android/app/src/main/AndroidManifest.xml'
        $xml = Get-Content $manifest -Raw
        if ($xml -notmatch 'android.permission.INTERNET') {
            $xml = $xml -replace '(<manifest[^>]*>)', '$1`n    <uses-permission android:name="android.permission.INTERNET" />'
            $xml = $xml.Replace('`n', "`n")
        }
        $xml = $xml -replace 'android:label="agos"', 'android:label="AGOS"'
        [System.IO.File]::WriteAllText((Join-Path $PSScriptRoot $manifest), $xml, [System.Text.UTF8Encoding]::new($false))
    } finally { if (Test-Path $temp) { Remove-Item $temp -Recurse -Force } }
}
flutter pub get
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
Write-Host 'Android scaffold ready. Run flutter analyze, flutter test, and flutter run.'
