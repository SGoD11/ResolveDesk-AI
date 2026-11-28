#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_DIR="$ROOT_DIR/.pids"
LOG_DIR="$ROOT_DIR/logs"

mkdir -p "$PID_DIR" "$LOG_DIR"

export PATH="$HOME/.local/bin:$HOME/.local/node/bin:$HOME/.sdkman/candidates/java/current/bin:$HOME/.sdkman/candidates/maven/current/bin:$PATH"
export OLLAMA_MAX_LOADED_MODELS=1

echo "=== ResolveDesk AI Startup (Zorin OS Resource-Safe Mode) ==="

if ! command -v java >/dev/null 2>&1; then
  echo "[ERROR] Java 21 not found in PATH." >&2
  exit 1
fi
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "[ERROR] Node.js / npm not found in PATH." >&2
  exit 1
fi
if ! command -v ollama >/dev/null 2>&1; then
  echo "[ERROR] Ollama not found in PATH." >&2
  exit 1
fi

# 1. Ensure Ollama is running
if curl -fsS http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
  echo "[OK] Ollama is already running on http://127.0.0.1:11434"
else
  echo "[START] Launching Ollama daemon (OLLAMA_MAX_LOADED_MODELS=1)..."
  nohup env OLLAMA_MAX_LOADED_MODELS=1 ollama serve >"$LOG_DIR/ollama.log" 2>&1 &
  echo $! >"$PID_DIR/ollama.pid"
  for _ in $(seq 1 20); do
    if curl -fsS http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
      break
    fi
    sleep 1
  done
  if ! curl -fsS http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
    echo "[ERROR] Ollama failed to respond. Check $LOG_DIR/ollama.log" >&2
    exit 1
  fi
  echo "[OK] Ollama started (PID $(cat "$PID_DIR/ollama.pid"))"
fi

# Verify lightweight models
for model in "nomic-embed-text" "qwen2.5:3b"; do
  if ! ollama list | grep -q "$model"; then
    echo "[PULL] Pulling required lightweight model: $model"
    ollama pull "$model"
  fi
done
echo "[OK] Ollama models ready (qwen2.5:3b, nomic-embed-text)"

# 2. Build backend sequentially if jar not present
JAR_PATH="$ROOT_DIR/backend/target/resolve-desk-backend-1.0.0.jar"
if [ ! -f "$JAR_PATH" ]; then
  echo "[BUILD] Packaging Spring Boot backend (-Xmx1024m)..."
  (cd "$ROOT_DIR/backend" && MAVEN_OPTS="-Xmx1024m" mvn -B -DskipTests package)
fi

# 3. Start Spring Boot backend (-Xmx1024m)
if curl -fsS http://127.0.0.1:8080/api/health >/dev/null 2>&1; then
  echo "[OK] Backend is already running on http://127.0.0.1:8080"
else
  echo "[START] Launching Spring Boot backend (-Xmx1024m, profile=${SPRING_PROFILES_ACTIVE:-local})..."
  (
    cd "$ROOT_DIR/backend"
    nohup java -Xmx1024m -jar "$JAR_PATH" >"$LOG_DIR/backend.log" 2>&1 &
    echo $! >"$PID_DIR/backend.pid"
  )
  for _ in $(seq 1 45); do
    if curl -fsS http://127.0.0.1:8080/api/health >/dev/null 2>&1; then
      break
    fi
    sleep 2
  done
  if ! curl -fsS http://127.0.0.1:8080/api/health >/dev/null 2>&1; then
    echo "[ERROR] Backend failed to become healthy. Check $LOG_DIR/backend.log" >&2
    exit 1
  fi
  echo "[OK] Backend healthy on http://127.0.0.1:8080 (PID $(cat "$PID_DIR/backend.pid"))"
fi

# 4. Start React Vite frontend
if [ ! -d "$ROOT_DIR/frontend/node_modules" ]; then
  echo "[INSTALL] Installing frontend dependencies..."
  (cd "$ROOT_DIR/frontend" && npm install)
fi

if curl -fsS http://127.0.0.1:5173 >/dev/null 2>&1; then
  echo "[OK] Frontend is already running on http://127.0.0.1:5173"
else
  echo "[START] Launching React Vite frontend on http://127.0.0.1:5173..."
  (
    cd "$ROOT_DIR/frontend"
    nohup npm run dev -- --host 0.0.0.0 --port 5173 >"$LOG_DIR/frontend.log" 2>&1 &
    echo $! >"$PID_DIR/frontend.pid"
  )
  sleep 3
  echo "[OK] Frontend launched (PID $(cat "$PID_DIR/frontend.pid"))"
fi

echo ""
echo "=== ResolveDesk AI is Ready ==="
echo "  Frontend UI : http://localhost:5173"
echo "  Backend API : http://localhost:8080/api/health"
echo "  H2 Console  : http://localhost:8080/h2-console (profile=local)"
echo "  Ollama API  : http://127.0.0.1:11434"
echo "  Logs        : $LOG_DIR/"
echo "  Stop All    : ./stop.sh"
