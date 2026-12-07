# Mankende deneme – kalite testi
# Kıyafet fotoğraflarını Gemini'nin görsel modeline gönderir, mankenin üzerinde
# kombin görseli üretir ve tools\tryon-out klasörüne kaydeder.
#
# Kullanım (proje klasöründe):
#   powershell -ExecutionPolicy Bypass -File tools\tryon-test.ps1 -Model <model> -Height 165 -Weight 60 -Images "C:\...\ust.jpg","C:\...\alt.jpg"

param(
    [Parameter(Mandatory = $true)][string]$Model,
    [Parameter(Mandatory = $true)][string[]]$Images,
    [int]$Height = 165,
    [int]$Weight = 60,
    [string]$Body = "average"
)

$ErrorActionPreference = "Stop"

# "-File" ile çalıştırınca virgüllü liste tek yazı olarak gelir; burada ayırıyoruz.
$Images = @($Images | ForEach-Object { $_ -split "," } | ForEach-Object { $_.Trim().Trim('"') } | Where-Object { $_ })

$secure = Read-Host "Gemini anahtari" -AsSecureString
$key = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)).Trim()

$prompt = @"
Create one photorealistic full-body fashion image.
Subject: a neutral light-grey store mannequin (no face, no hair), $Height cm tall, $Weight kg, $Body body type, standing straight, front view, arms slightly away from the body.
Dress the mannequin in ALL the clothing items shown in the attached photos, layered the way a person would wear them.
Keep each garment's exact color, pattern, texture and shape. Do not add any clothing that is not in the photos.
Plain light background, soft studio lighting, the whole mannequin visible from head to feet.
"@

$parts = @(@{ text = $prompt })
foreach ($img in $Images) {
    if (-not (Test-Path $img)) {
        # Sadece dosya adı verildiyse İndirilenler klasörüne ve farklı uzantılara da bak.
        $dl = Join-Path $env:USERPROFILE "Downloads"
        $base = [IO.Path]::GetFileNameWithoutExtension($img)
        $found = @($img, (Join-Path $dl $img)) + (".jpg", ".jpeg", ".png", ".webp" | ForEach-Object { Join-Path $dl ($base + $_) }) |
            Where-Object { Test-Path $_ } | Select-Object -First 1
        if (-not $found) {
            Write-Host "Indirilenler klasorundeki son gorseller:" -ForegroundColor Yellow
            Get-ChildItem $dl -File | Where-Object { $_.Extension -match '\.(jpe?g|png|webp|heic)$' } |
                Sort-Object LastWriteTime -Descending | Select-Object -First 10 -ExpandProperty Name | ForEach-Object { Write-Host "  $_" }
            throw "Dosya bulunamadi: $img"
        }
        $img = $found
    }
    $ext = [IO.Path]::GetExtension($img).ToLower()
    $mime = if ($ext -eq ".png") { "image/png" } elseif ($ext -eq ".webp") { "image/webp" } else { "image/jpeg" }
    $parts += @{ inline_data = @{ mime_type = $mime; data = [Convert]::ToBase64String([IO.File]::ReadAllBytes($img)) } }
}

$body = @{
    contents         = @(@{ parts = $parts })
    generationConfig = @{ responseModalities = @("TEXT", "IMAGE") }
} | ConvertTo-Json -Depth 10 -Compress

Write-Host "Gorsel uretiliyor ($Model)... bu 10-60 saniye surebilir."
$sw = [Diagnostics.Stopwatch]::StartNew()
try {
    $r = Invoke-RestMethod -Method Post `
        -Uri "https://generativelanguage.googleapis.com/v1beta/models/${Model}:generateContent" `
        -Headers @{ "x-goog-api-key" = $key } -ContentType "application/json; charset=utf-8" `
        -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 180
} catch {
    $reader = New-Object IO.StreamReader($_.Exception.Response.GetResponseStream())
    $msg = ($reader.ReadToEnd() -replace '\s+', ' ')
    Write-Host ("HATA: " + $msg.Substring(0, [Math]::Min(400, $msg.Length))) -ForegroundColor Red
    exit 1
}
$sw.Stop()

$outDir = Join-Path $PSScriptRoot "tryon-out"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$saved = $false
foreach ($p in $r.candidates[0].content.parts) {
    if ($p.inlineData) {
        $file = Join-Path $outDir ("manken-" + (Get-Date -Format "HHmmss") + ".png")
        [IO.File]::WriteAllBytes($file, [Convert]::FromBase64String($p.inlineData.data))
        Write-Host "Kaydedildi: $file" -ForegroundColor Green
        Start-Process $file
        $saved = $true
    } elseif ($p.text) {
        Write-Host "Model notu: $($p.text)"
    }
}
if (-not $saved) { Write-Host "Model gorsel dondurmedi." -ForegroundColor Yellow }
Write-Host ("Sure: {0:N1} sn" -f $sw.Elapsed.TotalSeconds)
if ($r.usageMetadata) { Write-Host ("Token kullanimi: " + ($r.usageMetadata | ConvertTo-Json -Compress)) }
