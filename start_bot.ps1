# Bybit Trading Bot Unified Startup Script
# This script starts the Backend, Frontend, and Ngrok (if available)

$NODE_PATH = "C:\Program Files\nodejs\node.exe"
$NPM_PATH = "C:\Program Files\nodejs\npm.cmd"

Write-Host "--- Starting Bybit Trading Bot ---" -ForegroundColor Yellow

# 1. Start Backend
Write-Host "[1/3] Launching Backend Server (Port 3000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "& '$NODE_PATH' backend/server.js"

# 2. Start Frontend
Write-Host "[2/3] Launching Frontend Dashboard (Vite)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cmd /c 'set PATH=%PATH%;C:\Program Files\nodejs&& cd frontend/dashboard && npm run dev'"

# 3. Start Ngrok (Optional)
if (Get-Command ngrok -ErrorAction SilentlyContinue) {
    Write-Host "[3/3] Launching Ngrok Tunnel (Port 3000)..." -ForegroundColor Cyan
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "ngrok http 3000"
} else {
    Write-Host "[3/3] Ngrok not found. Please install it manually if you need external access." -ForegroundColor Red
}

Write-Host "`nAll processes initiated. Check the newly opened windows for logs." -ForegroundColor Green
Write-Host "Dashboard usually available at: http://localhost:5173"
Write-Host "Webhook endpoint: http://localhost:3000/webhook"
