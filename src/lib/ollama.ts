import {
  ENDPOINT_TAGS,
  HEALTH_CHECK_TIMEOUT_MS,
} from '../config/models';

// ── Typed error codes ─────────────────────────────────────────────────────────

export type OllamaErrorCode =
  | 'OLLAMA_NOT_RUNNING'
  | 'MODEL_NOT_INSTALLED'
  | 'TIMEOUT'
  | 'STREAM_INTERRUPTED'
  | 'INVALID_RESPONSE'
  | 'EMPTY_PROMPT';

/**
 * Structured error thrown by ollama.ts operations.
 * - code: semantic error category for UI mapping
 * - statusCode: HTTP status (present for INVALID_RESPONSE)
 * - modelId: the model involved (present when relevant)
 */
export class OllamaRequestError extends Error {
  constructor(
    message: string,
    public readonly code: OllamaErrorCode,
    public readonly statusCode?: number,
    public readonly modelId?: string
  ) {
    super(message);
    this.name = 'OllamaRequestError';
  }
}

// ── Health check ──────────────────────────────────────────────────────────────

export interface HealthCheckResult {
  connected: boolean;
  installedModels: string[];
  /** The resolved host that responded, or null if unreachable. */
  resolvedHost: string | null;
}

/**
 * Probes Ollama using the same host-resolution order as OllamaClient.getHost():
 *   1. primaryHost (default: http://127.0.0.1:11435)
 *   2. fallback    (default: http://127.0.0.1:11434)
 *
 * Calls /api/tags on whichever host responds first and returns the installed
 * model list. Always resolves — never throws.
 * Each probe times out after HEALTH_CHECK_TIMEOUT_MS (3000 ms).
 */
export async function checkOllamaHealth(
  primaryHost = 'http://127.0.0.1:11435',
  fallbackHost = 'http://127.0.0.1:11434'
): Promise<HealthCheckResult> {
  for (const host of [primaryHost, fallbackHost]) {
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      HEALTH_CHECK_TIMEOUT_MS
    );

    try {
      const response = await fetch(`${host}${ENDPOINT_TAGS}`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!response.ok) continue;

      const data = await response.json();
      const installedModels: string[] = (data.models ?? []).map(
        (m: { name: string }) => m.name
      );
      return { connected: true, installedModels, resolvedHost: host };
    } catch {
      clearTimeout(timeoutId);
      // probe failed — try next host
    }
  }

  return { connected: false, installedModels: [], resolvedHost: null };
}

// ── Model installation check ──────────────────────────────────────────────────

/**
 * Returns true if modelId is present in installedModels using exact,
 * case-sensitive, full-string matching.
 * e.g. isModelInstalled("llama3", ["llama3:latest"]) === false
 */
export function isModelInstalled(
  modelId: string,
  installedModels: string[]
): boolean {
  return installedModels.includes(modelId);
}

// ── Interfaces ────────────────────────────────────────────────────────────────

export interface OllamaModel {
  name: string;
  size: number;
  digest: string;
  modified_at: string;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  temperature?: number;
  top_k?: number;
  top_p?: number;
  num_ctx?: number;
}

export class OllamaClient {
  private host: string;
  private _detectedHost: string | null = null;

  constructor(host?: string) {
    this.host = host || 'http://127.0.0.1:11435';
  }

  async getHost(): Promise<string> {
    if (this._detectedHost) return this._detectedHost;

    // Try primary port first
    try {
      await fetch(`${this.host}/api/version`);
      this._detectedHost = this.host;
      return this.host;
    } catch {
      // Fallback to secondary port
      const fallbackHost = 'http://127.0.0.1:11434';
      try {
        await fetch(`${fallbackHost}/api/version`);
        this._detectedHost = fallbackHost;
        return fallbackHost;
      } catch {
        throw new Error('Ollama server not found on ports 11435 or 11434');
      }
    }
  }

  async version(): Promise<{ version: string }> {
    const host = await this.getHost();
    const response = await fetch(`${host}/api/version`);
    if (!response.ok) throw new Error('Failed to get version');
    return response.json();
  }

  async listModels(): Promise<{ models: OllamaModel[] }> {
    const host = await this.getHost();
    const response = await fetch(`${host}/api/tags`);
    if (!response.ok) throw new Error('Failed to list models');
    return response.json();
  }

  async chatStream(
    model: string,
    messages: ChatMessage[],
    options: ChatOptions = {},
    onDelta: (delta: string) => void,
    signal?: AbortSignal
  ): Promise<string> {
    const host = await this.getHost();
    
    const response = await fetch(`${host}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        options: {
          temperature: 0.7,
          top_k: 40,
          top_p: 0.9,
          num_ctx: 8192,
          ...options,
        },
      }),
      signal,
    });

    if (!response.ok) {
      throw new OllamaRequestError(
        `Chat request failed: ${response.statusText}`,
        'INVALID_RESPONSE',
        response.status
      );
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();
    let fullResponse = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n').filter(line => line.trim());

        for (const line of lines) {
          try {
            const data = JSON.parse(line);
            if (data.message?.content) {
              const delta = data.message.content;
              fullResponse += delta;
              onDelta(delta);
            }
          } catch (e) {
            // Ignore malformed JSON lines (keep-alives)
            continue;
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    return fullResponse;
  }
}