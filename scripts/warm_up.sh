#!/bin/bash

OLLAMA_HOST=${OLLAMA_HOST:-"127.0.0.1:11435"}
MODEL=${1:-"gpt-oss:20b"}

echo "🔥 Warming up model: $MODEL"
echo "⏱️  Starting timer..."

start_time=$(date +%s)

# Send a minimal prompt to load the model into memory
curl -s -X POST "http://$OLLAMA_HOST/api/chat" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "'$MODEL'",
    "messages": [{"role": "user", "content": "Hi"}],
    "stream": false,
    "options": {"num_ctx": 1024}
  }' > /dev/null

end_time=$(date +%s)
duration=$((end_time - start_time))

echo "✅ Model warmed up in ${duration}s"