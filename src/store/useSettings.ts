import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  DEFAULT_MODEL_ID,
  isValidModelId,
} from '../config/models';

export interface AppSettings {
  ollamaHost: string;
  defaultModel: string;
  awsSync: boolean;
  awsRegion: string;
  s3Bucket: string;
  s3Prefix: string;
  // ── New fields (Task 3) ───────────────────────────────────────────────────
  /**
   * AUTHORITATIVE field for the upgraded Ollama model send flow.
   * ChatPane.handleSend() and ModelSwitcher must read/write this field.
   * defaultModel is kept only for backward-compat UI display (Sidebar new-chat,
   * SettingsDialog text input) and must NOT be used to drive chatStream() calls
   * after Tasks 5–6 are complete.
   */
  selectedModelId: string;
  /** When true, fall back to qwen3:8b if selectedModelId is not installed. */
  fallbackEnabled: boolean;
}

interface SettingsState {
  settings: AppSettings;
  showSettings: boolean;

  // Actions
  updateSettings: (updates: Partial<AppSettings>) => void;
  setShowSettings: (show: boolean) => void;
  resetSettings: () => void;
  /** Set the selected model and persist immediately. */
  setSelectedModelId: (modelId: string) => void;
  /** Toggle fallback and persist immediately. */
  setFallbackEnabled: (enabled: boolean) => void;
}

const DEFAULT_SETTINGS: AppSettings = {
  ollamaHost: 'http://127.0.0.1:11435',
  /**
   * Kept for backward compat only (Sidebar createThread, SettingsDialog display).
   * Do NOT use this field in chatStream() calls — use selectedModelId instead.
   */
  defaultModel: DEFAULT_MODEL_ID,   // updated from gpt-oss:20b
  awsSync: false,
  awsRegion: 'us-east-1',
  s3Bucket: '',
  s3Prefix: 'vibedesk',
  selectedModelId: DEFAULT_MODEL_ID,
  fallbackEnabled: false,
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      showSettings: false,

      updateSettings: (updates: Partial<AppSettings>) => {
        set(state => ({
          settings: { ...state.settings, ...updates }
        }));
      },

      setShowSettings: (show: boolean) => {
        set({ showSettings: show });
      },

      resetSettings: () => {
        set({ settings: DEFAULT_SETTINGS });
      },

      setSelectedModelId: (modelId: string) => {
        set(state => ({
          settings: { ...state.settings, selectedModelId: modelId }
        }));
      },

      setFallbackEnabled: (enabled: boolean) => {
        set(state => ({
          settings: { ...state.settings, fallbackEnabled: enabled }
        }));
      },
    }),
    {
      name: 'vibedesk-settings',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ settings: state.settings }),
      // Validate rehydrated values on load.
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const s = state.settings;

        const validatedSelectedModelId = isValidModelId(s.selectedModelId)
          ? s.selectedModelId
          : DEFAULT_MODEL_ID;

        const validatedFallbackEnabled =
          typeof s.fallbackEnabled === 'boolean' ? s.fallbackEnabled : false;

        if (
          validatedSelectedModelId !== s.selectedModelId ||
          validatedFallbackEnabled !== s.fallbackEnabled
        ) {
          state.settings = {
            ...s,
            selectedModelId: validatedSelectedModelId,
            fallbackEnabled: validatedFallbackEnabled,
          };
        }
      },
    }
  )
);
