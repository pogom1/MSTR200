# Mock TradingView Signal Test
# This script sends 2 Buy signals within 3 minutes to trigger a trade.

$alertMessage = @"
판테라 파랑별 [3] : 매수 
종목 : BYBIT:BTCUSDT.P
봉 : 1분
가격 : 68760
"@

Write-Host "Sending Signal 1..." -ForegroundColor Cyan
Invoke-RestMethod -Uri "http://localhost:3000/webhook" -Method Post -Body $alertMessage -ContentType "text/plain"

Write-Host "Wait 2 seconds..."
Start-Sleep -Seconds 2

Write-Host "Sending Signal 2 (Triggers Trade)..." -ForegroundColor Green
Invoke-RestMethod -Uri "http://localhost:3000/webhook" -Method Post -Body $alertMessage -ContentType "text/plain"
