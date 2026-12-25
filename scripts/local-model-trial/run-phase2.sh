#!/usr/bin/env bash
# Phase 2: agentic trial via OpenCode
# Runs the Analyst pilot brief with a local model that has file/shell access.
#
# Usage:
#   ./scripts/local-model-trial/run-phase2.sh                          # default: qwen2.5-coder:1.5b
#   ./scripts/local-model-trial/run-phase2.sh ollama/qwen2.5-coder:3b  # specific model
#   ./scripts/local-model-trial/run-phase2.sh ollama/gemma3:1b          # smallest model

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
MODEL="${1:-ollama/qwen2.5-coder:1.5b}"
PROMPT_FILE="$SCRIPT_DIR/phase2-prompt.md"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
LOG_FILE="$SCRIPT_DIR/results/phase2-${MODEL//\//_}-${TIMESTAMP}.log"

mkdir -p "$SCRIPT_DIR/results"

echo "════════════════════════════════════════════════"
echo "Phase 2: Agentic Space Planning Trial"
echo "Model:   $MODEL"
echo "Brief:   Analyst"
echo "Log:     $LOG_FILE"
echo "════════════════════════════════════════════════"
echo ""
echo "Starting OpenCode with the prompt..."
echo "The model will have file reading and shell access."
echo "Watch for it to run discovery commands and read contracts."
echo ""
echo "Press Ctrl+C to stop the run."
echo ""

PROMPT=$(cat "$PROMPT_FILE")

cd "$PROJECT_DIR"

# Set the model in opencode.jsonc before launching
CONFIG_FILE="$PROJECT_DIR/opencode.jsonc"
if [ -f "$CONFIG_FILE" ]; then
  # Swap the model line in the config
  sed -i "s|\"model\": \".*\"|\"model\": \"$MODEL\"|" "$CONFIG_FILE"
  echo "Config: set model to $MODEL in opencode.jsonc"
  echo ""
fi

# Run opencode standalone so it doesn't share state with any existing session.
# --auto approves file reads and shell commands automatically.
~/.opencode/bin/opencode \
  --standalone \
  --auto \
  --prompt "$PROMPT" \
  2>&1 | tee "$LOG_FILE"

echo ""
echo "════════════════════════════════════════════════"
echo "Run complete. Log saved to: $LOG_FILE"
echo ""
echo "Check output at:"
echo "  $SCRIPT_DIR/results/phase2-analyst-output.md"
echo "════════════════════════════════════════════════"
