# VibeDesk

A sleek desktop chat UI for local Ollama models, built with Tauri + React + TypeScript. Designed for privacy-first AI conversations with your local `qwen3:14b` model.

## Features

- 🤖 **Local AI Chat**: Connect to Ollama models running locally (no cloud calls)
- 💬 **Thread Management**: Organize conversations with search, rename, and delete
- 🎨 **Modern UI**: Clean interface matching VIBEbyCory brand styling
- ⚡ **Real-time Streaming**: Live token streaming with stop functionality
- 💾 **Local Storage**: SQLite database for conversation persistence
- 🔧 **Model Controls**: Per-thread temperature, top-k, top-p, context settings
- 📤 **Export/Import**: JSON export with optional AWS S3 sync
- ⌨️ **Keyboard First**: Shortcuts for power users (⌘+K, ⌘+Enter, etc.)
- 🔒 **Privacy Focused**: No telemetry, local-only by default

## Prerequisites

- **Rust toolchain**: [Install Rust](https://rustup.rs/)
- **Xcode Command Line Tools**: `xcode-select --install`
- **Node.js LTS** with **pnpm**: `npm install -g pnpm`
- **Ollama**: [Install Ollama](https://ollama.ai/)

## Supported Models

VibeDesk works fully offline once Ollama and the desired models are installed locally. The app does not download models automatically.

| Model | Role | Pull Command |
|-------|------|--------------|
| `qwen3:14b` | Default ⭐ | `ollama pull qwen3:14b` |
| `qwen3:8b` | Fallback | `ollama pull qwen3:8b` |
| `phi4` | Reasoning | `ollama pull phi4` |
| `gemma3:12b` | Long-context / General | `ollama pull gemma3:12b` |
| `qwen2.5-coder:7b` | Coding | `ollama pull qwen2.5-coder:7b` |

**Recommended minimal install** (default + fallback):
```bash
ollama pull qwen3:14b
ollama pull qwen3:8b
```

**Full install** (all supported models):
```bash
ollama pull qwen3:14b
ollama pull qwen3:8b
ollama pull phi4
ollama pull gemma3:12b
ollama pull qwen2.5-coder:7b
```

- `qwen3:14b` is the default model selected on first launch.
- `qwen3:8b` is the fallback model. Fallback is **disabled by default** — enable it in the model selector (⌘+K).
- When a model is missing, the app shows the exact `ollama pull` command needed.
- You can refresh model availability at any time from the model selector (⌘+K → Refresh models).
- Ollama must be running locally before chat requests can succeed.

## Quick Start

```bash
# Clone and setup
git clone <repo-url>
cd vibedesk
pnpm install

# One-command start (handles Ollama + app)
./scripts/start_all.sh

# Or start development manually
pnpm tauri dev
```

## Scripts

### One-Command Operations
```bash
# Start everything (Ollama + VibeDesk)
./scripts/start_all.sh

# Start with model warm-up
./scripts/start_all.sh --warm-up

# Stop everything
./scripts/stop_all.sh

# Stop including Ollama daemon
./scripts/stop_all.sh --kill-ollama
```

### Utilities
```bash
# Warm up model (pre-load into memory)
./scripts/warm_up.sh [model-name]

# Run smoke tests
./scripts/smoke_test.sh [model-name]
```

## Ollama Setup

1. **Install and start Ollama**:
   ```bash
   # Install Ollama
   curl -fsSL https://ollama.ai/install.sh | sh
   
   # Start daemon
   ollama serve &
   ```

2. **Download the default model**:
   ```bash
   ollama pull qwen3:14b
   # Optional fallback model:
   ollama pull qwen3:8b
   ```

3. **Verify setup**:
   ```bash
   ./scripts/smoke_test.sh
   ```

## Keyboard Shortcuts

- **⌘+N**: New chat
- **⌘+Enter**: Send message
- **Esc**: Stop streaming
- **⌘+K**: Model switcher
- **⌘+S**: Export current chat
- **⌘+,**: Settings

## AWS S3 Sync (Optional)

Enable automatic export syncing to S3:

1. **Configure AWS credentials**:
   ```bash
   # Via AWS CLI
   aws configure
   
   # Or environment variables
   export AWS_ACCESS_KEY_ID=your-key
   export AWS_SECRET_ACCESS_KEY=your-secret
   export AWS_DEFAULT_REGION=us-east-1
   ```

2. **Create S3 bucket** with appropriate permissions:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": ["s3:PutObject"],
         "Resource": "arn:aws:s3:::your-bucket/vibedesk/*"
       }
     ]
   }
   ```

3. **Enable in Settings**: Toggle AWS Sync and configure bucket details

## Building

```bash
# Development
pnpm tauri dev

# Production build
pnpm tauri build

# The built app will be in src-tauri/target/release/bundle/
```

## Troubleshooting

### Ollama Connection Issues
```bash
# Check if Ollama is running
curl http://127.0.0.1:11435/api/version

# Try alternative port
export OLLAMA_HOST=127.0.0.1:11434

# Restart Ollama
pkill ollama && ollama serve &
```

### Model Not Found
```bash
# List available models
ollama list

# Pull the default model
ollama pull qwen3:14b

# Pull the fallback model (optional)
ollama pull qwen3:8b

# Or select any installed model via ⌘+K in the app
```

### Database Issues
```bash
# Database is stored in app data directory
# macOS: ~/Library/Application Support/dev.vibebycory.vibedesk/
# Delete vibedesk.db to reset (will lose conversations)
```

### AWS S3 Sync Issues
- Verify AWS credentials: `aws sts get-caller-identity`
- Check bucket permissions and region
- Test connection in Settings dialog

## Development

```bash
# Install dependencies
pnpm install

# Start development server
pnpm tauri dev

# Run database migrations
pnpm db:migrate

# Build for production
pnpm tauri build
```

## Architecture

- **Frontend**: React + TypeScript + Tailwind CSS
- **Backend**: Tauri (Rust) with SQLite
- **State**: Zustand for React state management
- **Styling**: Tailwind with VIBEbyCory brand colors
- **Database**: SQLite with migrations
- **HTTP**: Fetch API restricted to localhost Ollama ports

## Security

- **Network**: Only allows HTTP to `127.0.0.1:11435` and `127.0.0.1:11434`
- **File System**: Restricted access to app data directory and user-selected files
- **No Telemetry**: Zero data collection or external calls (except optional S3)
- **Local First**: All conversations stored locally in SQLite

## License

MIT License - see LICENSE file for details.

---

Built with ❤️ by [VIBEbyCory](https://vibebycory.dev)