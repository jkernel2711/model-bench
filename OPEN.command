#!/bin/bash
# Starts Model Bench and opens it in your browser.
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/opt/homebrew/sbin:/usr/local/bin:$PATH"
cd "$(dirname "$0")/app" || exit 1
stopped() { echo; read -n 1 -s -r -p "  Press any key to close"; exit 1; }
command -v node >/dev/null || { echo "  Node.js is not installed. Run: brew install node"; stopped; }
if command -v ollama >/dev/null && ! curl -s -m 2 http://127.0.0.1:11434/api/version >/dev/null; then echo "  Starting Ollama..."; nohup ollama serve >/dev/null 2>&1 & sleep 2; fi
OPEN_BROWSER=1 node server.js || stopped
