#!/bin/bash

# Bybit Trading Bot Bash Startup Script (for Mac/Linux)

echo "--- Starting Bybit Trading Bot ---"

# 1. Start Backend in background
echo "[1/3] Launching Backend Server (Port 3000)..."
node backend/server.js &
BACKEND_PID=$!

# 2. Start Frontend in background
echo "[2/3] Launching Frontend Dashboard (Vite)..."
cd frontend/dashboard && npm run dev &
FRONTEND_PID=$!
cd ../..

# 3. Start Ngrok (Optional)
if command -v ngrok &> /dev/null
then
    echo "[3/3] Launching Ngrok Tunnel (Port 3000)..."
    ngrok http 3000 &
    NGROK_PID=$!
else
    echo "[3/3] Ngrok not found. Please install it manually if you need external access."
fi

echo ""
echo "All processes initiated."
echo "Dashboard usually available at: http://localhost:5173"
echo "Webhook endpoint: http://localhost:3000/webhook"
echo ""
echo "Press Ctrl+C to stop all processes."

# Function to kill child processes on exit
cleanup() {
    echo "Stopping bot..."
    kill $BACKEND_PID $FRONTEND_PID $NGROK_PID 2>/dev/null
    exit
}

trap cleanup INT

# Keep script running to maintain logs and wait for cleanup
wait
