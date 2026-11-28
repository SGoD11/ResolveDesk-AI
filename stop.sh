#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_DIR="$ROOT_DIR/.pids"

stop_pid_file() {
  local name="$1"
  local pid_file="$PID_DIR/$name.pid"
  if [ -f "$pid_file" ]; then
    local pid
    pid="$(cat "$pid_file")"
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
      echo "[STOP] Stopping $name (PID $pid)..."
      kill "$pid" 2>/dev/null || true
      for _ in $(seq 1 10); do
        if ! kill -0 "$pid" 2>/dev/null; then
          break
        fi
        sleep 1
      done
      if kill -0 "$pid" 2>/dev/null; then
        echo "[FORCE] Force killing $name (PID $pid)..."
        kill -9 "$pid" 2>/dev/null || true
      fi
    fi
    rm -f "$pid_file"
  else
    echo "[INFO] No PID file for $name."
  fi
}

echo "=== Stopping ResolveDesk AI ==="
stop_pid_file "frontend"
stop_pid_file "backend"
stop_pid_file "ollama"

# Clean up any orphaned Vite/Spring Boot processes belonging to this workspace
pkill -f "resolve-desk-backend-1.0.0.jar" 2>/dev/null || true
pkill -f "resolve-desk-ai/frontend" 2>/dev/null || true

echo "=== All ResolveDesk AI services stopped ==="
