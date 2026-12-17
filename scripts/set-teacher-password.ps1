# 교사 화면 비밀번호 새로 정하기
#   이 컴퓨터(.env.local)와 버셀(배포 사이트) 둘 다 바꾸고 다시 배포합니다.
#   입력한 비밀번호는 화면에 보이지 않습니다.
$ErrorActionPreference = "Stop"
$env:Path = "C:\Program Files\nodejs;$env:APPDATA\npm;$env:Path"
Set-Location (Split-Path $PSScriptRoot -Parent)

function Read-Plain([string]$prompt) {
  $s = Read-Host -AsSecureString $prompt
  $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
}

Write-Host ""
Write-Host "교사 화면 비밀번호를 새로 정해요. (8자 이상, 학생들이 모를 만한 것)" -ForegroundColor Cyan
while ($true) {
  $p1 = Read-Plain "새 비밀번호"
  if ($p1.Length -lt 8) { Write-Host "8자 이상으로 정해 주세요." -ForegroundColor Yellow; continue }
  $p2 = Read-Plain "한 번 더"
  if ($p1 -ne $p2) { Write-Host "두 번 쓴 비밀번호가 달라요. 다시 해요." -ForegroundColor Yellow; continue }
  break
}

# 1) 이 컴퓨터 .env.local
$file = ".env.local"
$lines = Get-Content $file -Encoding UTF8
if ($lines -match '^\s*TEACHER_PASSWORD\s*=') {
  $lines = $lines | ForEach-Object { if ($_ -match '^\s*TEACHER_PASSWORD\s*=') { "TEACHER_PASSWORD=$p1" } else { $_ } }
} else { $lines += "TEACHER_PASSWORD=$p1" }
[IO.File]::WriteAllLines((Resolve-Path $file), $lines, (New-Object Text.UTF8Encoding $false))
Write-Host "✓ 이 컴퓨터에 저장했어요" -ForegroundColor Green

# 2) 버셀 (기존 값 지우고 새로 넣기)
foreach ($t in "production", "preview") {
  npx --yes vercel@latest env rm TEACHER_PASSWORD $t --yes *> $null
  $p1 | npx vercel@latest env add TEACHER_PASSWORD $t --sensitive *> $null
}
Write-Host "✓ 버셀에 저장했어요" -ForegroundColor Green

# 3) 다시 배포
Write-Host "다시 배포하는 중… (1분쯤)" -ForegroundColor Cyan
npx vercel@latest redeploy ddockgom.vercel.app --target production *> $null
Remove-Variable p1, p2
Write-Host ""
Write-Host "끝! https://ddockgom.vercel.app/teacher 에서 새 비밀번호로 들어가 보세요." -ForegroundColor Green
