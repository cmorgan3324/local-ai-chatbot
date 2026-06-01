#!/bin/bash

echo "🛑 Stopping VibeDesk..."

# Close VibeDesk app if running
echo "📱 Closing VibeDesk application..."
pkill -f "VibeDesk" || true

# Check if we should stop Ollama
if [ "$1" = "--kill-ollama" ]; then
    echo "🔄 Stopping Ollama daemon..."
    pkill -x ollama || true
    echo "✅ Ollama stopped"
else
    echo "💡 Ollama daemon left running (use --kill-ollama to stop it)"
fi

echo "✅ VibeDesk stopped successfully"