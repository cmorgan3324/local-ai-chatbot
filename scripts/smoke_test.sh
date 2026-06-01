#!/bin/bash
set -e

OLLAMA_HOST=${OLLAMA_HOST:-"127.0.0.1:11435"}
MODEL=${1:-"gpt-oss:20b"}

echo "🧪 Running smoke tests..."

# Test 1: Check Ollama version endpoint
echo "1️⃣  Testing Ollama version endpoint..."
if ! curl -s "http://$OLLAMA_HOST/api/version" | grep -q "version"; then
    echo "❌ Version endpoint failed"
    exit 1
fi
echo "✅ Version endpoint OK"

# Test 2: List models
echo "2️⃣  Testing model list endpoint..."
if ! curl -s "http://$OLLAMA_HOST/api/tags" | grep -q "models"; then
    echo "❌ Models endpoint failed"
    exit 1
fi
echo "✅ Models endpoint OK"

# Test 3: Check if target model exists
echo "3️⃣  Checking for model: $MODEL..."
if curl -s "http://$OLLAMA_HOST/api/tags" | grep -q "$MODEL"; then
    echo "✅ Model $MODEL found"
    
    # Test 4: Minimal chat test
    echo "4️⃣  Testing chat endpoint..."
    response=$(curl -s -X POST "http://$OLLAMA_HOST/api/chat" \
      -H "Content-Type: application/json" \
      -d '{
        "model": "'$MODEL'",
        "messages": [{"role": "user", "content": "Say OK"}],
        "stream": false,
        "options": {"num_ctx": 512}
      }')
    
    if echo "$response" | grep -q "message"; then
        echo "✅ Chat endpoint OK"
        
        # Extract and show token info
        if echo "$response" | grep -q "eval_count"; then
            tokens=$(echo "$response" | grep -o '"eval_count":[0-9]*' | cut -d':' -f2)
            echo "📊 Generated $tokens tokens"
        fi
    else
        echo "❌ Chat endpoint failed"
        echo "Response: $response"
        exit 1
    fi
else
    echo "⚠️  Model $MODEL not found (this is OK for initial setup)"
fi

echo "🎉 All smoke tests passed!"