// Central model configuration for VibeDesk offline model selector.
// All model profiles, endpoint constants, storage keys, and helpers live here.

export interface ModelProfile {
  id: string;
  label: string;
  role: string;
  recommended: boolean;
  /** The exact shell command to install this model locally, e.g. "ollama pull qwen3:14b" */
  installCommand: string;
}

// ── Endpoint constants ────────────────────────────────────────────────────────

export const OLLAMA_BASE_URL = 'http://localhost:11434';
export const ENDPOINT_TAGS = '/api/tags';
export const ENDPOINT_CHAT = '/api/chat';
export const ENDPOINT_GENERATE = '/api/generate';

// ── Timeout ───────────────────────────────────────────────────────────────────

export const HEALTH_CHECK_TIMEOUT_MS = 3000;

// ── Storage keys ──────────────────────────────────────────────────────────────

export const STORAGE_KEY_SELECTED_MODEL = 'vibedesk_selected_model';
export const STORAGE_KEY_FALLBACK_ENABLED = 'vibedesk_fallback_enabled';

// ── Default / fallback model IDs ──────────────────────────────────────────────

export const DEFAULT_MODEL_ID = 'qwen3:14b';
export const FALLBACK_MODEL_ID = 'qwen3:8b';

// ── Model profiles ────────────────────────────────────────────────────────────

export const MODEL_PROFILES: ModelProfile[] = [
  { id: 'qwen3:14b',        label: 'Qwen3 14B',         role: 'Default',                recommended: true,  installCommand: 'ollama pull qwen3:14b'        },
  { id: 'qwen3:8b',         label: 'Qwen3 8B',          role: 'Fallback',               recommended: false, installCommand: 'ollama pull qwen3:8b'         },
  { id: 'phi4',             label: 'Phi-4',             role: 'Reasoning',              recommended: false, installCommand: 'ollama pull phi4'             },
  { id: 'gemma3:12b',       label: 'Gemma3 12B',        role: 'Long-context / General', recommended: false, installCommand: 'ollama pull gemma3:12b'       },
  { id: 'qwen2.5-coder:7b', label: 'Qwen2.5 Coder 7B', role: 'Coding',                 recommended: false, installCommand: 'ollama pull qwen2.5-coder:7b' },
];

// ── Internal lookup set (O(1) membership test) ────────────────────────────────

const VALID_MODEL_IDS = new Set(MODEL_PROFILES.map((m) => m.id));

// ── Helper functions ──────────────────────────────────────────────────────────

/**
 * Returns the ModelProfile for the given id, or `undefined` if not found.
 * An empty string always returns `undefined`.
 */
export function getModelProfile(id: string): ModelProfile | undefined {
  if (!id) return undefined;
  return MODEL_PROFILES.find((m) => m.id === id);
}

/**
 * Returns `true` if `id` is one of the five valid model IDs, `false` otherwise.
 * Uses a Set for O(1) lookup.
 */
export function isValidModelId(id: string): boolean {
  return VALID_MODEL_IDS.has(id);
}

/**
 * Returns the install command for the given model ID.
 * If the model is one of the five known profiles, returns its stored installCommand.
 * For any other model ID, falls back to `ollama pull <id>`.
 * An empty string returns an empty string.
 */
export function getInstallCommand(modelId: string): string {
  if (!modelId) return '';
  const profile = getModelProfile(modelId);
  return profile ? profile.installCommand : `ollama pull ${modelId}`;
}
