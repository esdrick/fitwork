#!/bin/bash

# Cerrar procesos hijos al salir con Ctrl+C
trap 'kill 0' EXIT INT TERM

echo "🚀 Iniciando FitWork (Backend FastAPI + Frontend)..."

# 1. Iniciar Backend (FastAPI / Python)
if [ -d ".venv" ]; then
    PYTHON_BIN=".venv/bin/python"
    UVICORN_BIN=".venv/bin/uvicorn"
elif [ -d "../.venv" ]; then
    PYTHON_BIN="../.venv/bin/python"
    UVICORN_BIN="../.venv/bin/uvicorn"
else
    PYTHON_BIN="python3"
    UVICORN_BIN="uvicorn"
fi

echo "🟢 [Backend] Iniciando en http://localhost:8000..."
$UVICORN_BIN main:app --reload --port 8000 &
BACKEND_PID=$!

# Esperar 1 segundo antes de levantar el frontend
sleep 1

# 2. Iniciar Frontend (Next.js)
echo "🔵 [Frontend] Iniciando en http://localhost:3000..."
npm run dev

# Esperar a que terminen los procesos
wait $BACKEND_PID
