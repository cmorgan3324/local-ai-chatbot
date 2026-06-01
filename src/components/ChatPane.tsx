import { useState, useRef, useEffect, useCallback } from 'react';
import { useThreadsStore } from '../store/useThreads';
import { useSettingsStore } from '../store/useSettings';
import {
  FALLBACK_MODEL_ID,
  getInstallCommand,
  getModelProfile,
} from '../config/models';
import {
  OllamaClient,
  checkOllamaHealth,
  isModelInstalled,
} from '../lib/ollama';
import Message from './Message';
import Toolbar from './Toolbar';
import ModelSwitcher from './ModelSwitcher';

// ── Model resolution ──────────────────────────────────────────────────────────

type ResolveSuccess = { modelId: string; usedFallback: boolean };
type ResolveError   = { error: string };
type ResolveResult  = ResolveSuccess | ResolveError;

function resolveModel(
  selectedModelId: string,
  installedModels: string[],
  fallbackEnabled: boolean
): ResolveResult {
  if (isModelInstalled(selectedModelId, installedModels)) {
    return { modelId: selectedModelId, usedFallback: false };
  }
  if (fallbackEnabled) {
    if (isModelInstalled(FALLBACK_MODEL_ID, installedModels)) {
      return { modelId: FALLBACK_MODEL_ID, usedFallback: true };
    }
    // Fallback model also missing
    return {
      error: `Model not installed locally. Run: ${getInstallCommand(FALLBACK_MODEL_ID)}`,
    };
  }
  // Fallback disabled, selected model missing
  return {
    error: `Model not installed locally. Run: ${getInstallCommand(selectedModelId)}`,
  };
}

// ── Component ─────────────────────────────────────────────────────────────────

type OllamaStatus = 'checking' | 'connected' | 'not-running';

export default function ChatPane() {
  const {
    currentThreadId,
    messages,
    isStreaming,
    addMessage,
    updateMessage,
    setStreaming,
    threads,
  } = useThreadsStore();

  const { settings } = useSettingsStore();

  const [input, setInput] = useState('');
  const [showModelSwitcher, setShowModelSwitcher] = useState(false);
  const [abortController, setAbortController] = useState<AbortController | null>(null);

  // ── Health / model status state ───────────────────────────────────────────
  const [ollamaStatus, setOllamaStatus] = useState<OllamaStatus>('checking');
  const [installedModels, setInstalledModels] = useState<string[]>([]);
  const [sendError, setSendError] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const currentThread = threads.find(t => t.id === currentThreadId);
  const threadSettings = currentThread
    ? JSON.parse(currentThread.settings_json || '{}')
    : {};

  // ── Startup health check — once on mount, no polling ─────────────────────
  useEffect(() => {
    checkOllamaHealth(settings.ollamaHost).then(result => {
      setInstalledModels(result.installedModels);
      setOllamaStatus(result.connected ? 'connected' : 'not-running');
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Scroll to bottom on new messages ─────────────────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── Send handler ──────────────────────────────────────────────────────────
  const handleSend = useCallback(async () => {
    // Clear previous notices on every new send attempt
    setSendError(null);
    setFallbackNotice(null);

    // a. Reject empty prompt
    if (!input.trim()) {
      setSendError('Cannot send an empty message.');
      return;
    }
    if (!currentThreadId || isStreaming) return;

    const userMessage = input.trim();
    setInput('');

    // b. Single health check — result drives all model checks below
    const health = await checkOllamaHealth(settings.ollamaHost);
    setInstalledModels(health.installedModels);
    setOllamaStatus(health.connected ? 'connected' : 'not-running');

    // c. Ollama not reachable
    if (!health.connected) {
      setSendError('Ollama is not running. Start Ollama, then try again.');
      return;
    }

    // d–e. Resolve model with fallback logic
    const resolution = resolveModel(
      settings.selectedModelId,
      health.installedModels,
      settings.fallbackEnabled
    );

    if ('error' in resolution) {
      setSendError(resolution.error);
      return;
    }

    if (resolution.usedFallback) {
      setFallbackNotice(
        'Selected model unavailable. Using Qwen3 8B fallback for this response.'
      );
    }

    // f. Stream — resolved model ID is captured at send time; changing
    //    selectedModelId mid-stream does not affect this in-flight request.
    try {
      await addMessage(currentThreadId, 'user', userMessage);

      setStreaming(true);
      const controller = new AbortController();
      setAbortController(controller);

      const ollama = new OllamaClient(settings.ollamaHost);

      const conversationMessages = messages
        .filter(m => m.role !== 'system')
        .map(m => ({ role: m.role, content: m.content }));

      const systemPrompt = currentThread?.sys_prompt;
      const chatMessages = systemPrompt
        ? [
            { role: 'system' as const, content: systemPrompt },
            ...conversationMessages,
            { role: 'user' as const, content: userMessage },
          ]
        : [...conversationMessages, { role: 'user' as const, content: userMessage }];

      const assistantMessageId = await addMessage(currentThreadId, 'assistant', '');
      let fullResponse = '';

      await ollama.chatStream(
        resolution.modelId, // ← authoritative: selectedModelId or fallback, resolved above
        chatMessages,
        {
          temperature: threadSettings.temperature || 0.7,
          top_k: threadSettings.top_k || 40,
          top_p: threadSettings.top_p || 0.9,
          num_ctx: threadSettings.num_ctx || 8192,
        },
        (delta: string) => {
          fullResponse += delta;
          updateMessage(assistantMessageId, fullResponse);
        },
        controller.signal
      );
    } catch (error: any) {
      if (error.name !== 'AbortError') {
        setSendError(`Chat error: ${error.message}`);
      }
    } finally {
      setStreaming(false);
      setAbortController(null);
    }
  }, [
    input,
    currentThreadId,
    isStreaming,
    settings,
    messages,
    currentThread,
    threadSettings,
    addMessage,
    updateMessage,
    setStreaming,
  ]);

  const handleStop = () => {
    if (abortController) {
      abortController.abort();
      setAbortController(null);
      setStreaming(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSend();
    }
    if (e.key === 'Escape' && isStreaming) {
      handleStop();
    }
  };

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [input]);

  // ── Active model label (display only) ────────────────────────────────────
  const activeModelLabel =
    getModelProfile(settings.selectedModelId)?.label ?? settings.selectedModelId;

  const selectedModelInstalled = isModelInstalled(
    settings.selectedModelId,
    installedModels
  );

  // ── Empty state ───────────────────────────────────────────────────────────
  if (!currentThreadId) {
    return (
      <div className="flex-1 flex items-center justify-center bg-primary-black">
        <div className="text-center">
          <div className="text-6xl mb-4">💬</div>
          <h2 className="text-2xl font-orbitron font-bold text-neon-purple mb-2">
            Welcome to VibeDesk
          </h2>
          <p className="text-text-secondary">
            Select a conversation or create a new one to get started
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-primary-black">
      <Toolbar
        onModelSwitcher={() => setShowModelSwitcher(true)}
        onSettings={() => {}} // Handled by Sidebar
      />

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.filter(m => m.role !== 'system').map((message) => (
          <Message key={message.id} message={message} />
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-medium-grey p-4">
        <div className="max-w-4xl mx-auto">

          {/* Fallback notice — non-blocking, inline, cleared on next send */}
          {fallbackNotice && (
            <div className="mb-2 px-3 py-2 rounded-lg bg-yellow-500/10 text-yellow-400 text-sm">
              {fallbackNotice}
            </div>
          )}

          {/* Send error — non-blocking, inline */}
          {sendError && (
            <div className="mb-2 px-3 py-2 rounded-lg bg-red-500/10 text-red-400 text-sm font-mono whitespace-pre-wrap">
              {sendError}
            </div>
          )}

          <div className="flex gap-3 items-end">
            <div className="flex-1 relative">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type your message... (⌘+Enter to send)"
                className="w-full input-field resize-none min-h-[44px] max-h-32 pr-12"
                rows={1}
                disabled={isStreaming}
              />
              <div className="absolute right-3 top-3 text-xs text-text-muted">
                {input.length} chars
              </div>
            </div>

            {isStreaming ? (
              <button
                onClick={handleStop}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors"
              >
                Stop
              </button>
            ) : (
              <button
                onClick={handleSend}
                disabled={!input.trim()}
                className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Send
              </button>
            )}
          </div>

          {/* Status bar */}
          <div className="flex justify-between items-center mt-2 text-xs text-text-muted">
            <span className="flex items-center gap-2">
              {/* Ollama health */}
              <span className={
                ollamaStatus === 'connected'
                  ? 'text-green-400'
                  : ollamaStatus === 'not-running'
                  ? 'text-red-400'
                  : ''
              }>
                {ollamaStatus === 'checking' && 'Ollama: Checking…'}
                {ollamaStatus === 'connected' && '✓ Ollama: Connected'}
                {ollamaStatus === 'not-running' && '✗ Ollama: Not Running'}
              </span>
              <span>·</span>
              {/* Active model — driven by selectedModelId, not defaultModel */}
              <span>
                Model: {activeModelLabel}
              </span>
              {ollamaStatus !== 'checking' && (
                <>
                  <span>·</span>
                  <span className={selectedModelInstalled ? 'text-green-400' : 'text-red-400'}>
                    {selectedModelInstalled ? 'Installed' : 'Not installed'}
                  </span>
                </>
              )}
            </span>
            <span>⌘+K for model switcher • Esc to stop</span>
          </div>
        </div>
      </div>

      {showModelSwitcher && (
        <ModelSwitcher onClose={() => setShowModelSwitcher(false)} />
      )}
    </div>
  );
}
