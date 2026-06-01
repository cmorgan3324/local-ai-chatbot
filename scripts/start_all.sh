#!/bin/bash
set -e

echo "🚀 Starting VibeDesk..."

# Set default Ollama host if not already set
export OLLAMA_HOST=${OLLAMA_HOST:-"127.0.0.1:11435"}

# Check if Ollama is running
echo "📡 Checking Ollama connection..."
if ! curl -s "http://$OLLAMA_HOST/api/version" > /dev/null 2>&1; then
    echo "⚠️  Ollama not found on $OLLAMA_HOST"
    echo "🔄 Starting Ollama daemon..."
    
    # Start Ollama in background
    ollama serve &
    OLLAMA_PID=$!
    
    # Wait for Ollama to be ready
    echo "⏳ Waiting for Ollama to start..."
    for i in {1..30}; do
        if curl -s "http://$OLLAMA_HOST/api/version" > /dev/null 2>&1; then
            echo "✅ Ollama is ready!"
            break
        fi
        sleep 1
        if [ $i -eq 30 ]; then
            echo "❌ Ollama failed to start within 30 seconds"
            exit 1
        fi
    done
else
    echo "✅ Ollama is already running"
fi

# Check if gpt-oss:20b model exists
echo "🤖 Checking for gpt-oss:20b model..."
if ! curl -s "http://$OLLAMA_HOST/api/tags" | grep -q "gpt-oss:20b"; then
    echo "⚠️  Model gpt-oss:20b not found"
    echo "💡 Hint: Run 'ollama pull gpt-oss:20b' to download the model"
    echo "📝 Continuing without the model - you can download it later"
else
    echo "✅ Model gpt-oss:20b is available"
    
    # Optional: Warm up the model
    if [ "$1" = "--warm-up" ]; then
        echo "🔥 Warming up model..."
        ./scripts/warm_up.sh
    fi
fi

# Start the application
echo "🖥️  Starting VibeDesk application..."
if [ -f "src-tauri/Cargo.toml" ]; then
    # Development mode
    echo "🔧 Running in development mode..."
    pnpm tauri dev
else
    # Production mode - try to find installed app
    echo "📱 Looking for installed VibeDesk app..."
    if [ -d "/Applications/VibeDesk.app" ]; then
        open "/Applications/VibeDesk.app"
    else
        echo "❌ VibeDesk app not found. Please build and install first."
        echo "💡 Run: pnpm tauri build"
        exit 1
    fi
fi