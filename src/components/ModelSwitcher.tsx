import { useState, useEffect } from 'react';
import { useSettingsStore } from '../store/useSettings';
import {
  MODEL_PROFILES,
  getInstallCommand,
  type ModelProfile,
} from '../config/models';
import { checkOllamaHealth } from '../lib/ollama';

interface ModelSwitcherProps {
  onClose: () => void;
}

type OllamaStatus = 'checking' | 'connected' | 'not-running';

export default function ModelSwitcher({ onClose }: ModelSwitcherProps) {
  const { settings, setSelectedModelId, setFallbackEnabled } = useSettingsStore();

  const [ollamaStatus, setOllamaStatus] = useState<OllamaStatus>('checking');
  const [installedModels, setInstalledModels] = useState<string[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Run health check once on mount — no polling.
  useEffect(() => {
    runHealthCheck();
  }, []);

  const runHealthCheck = async () => {
    setRefreshing(true);
    setOllamaStatus('checking');
    const result = await checkOllamaHealth(settings.ollamaHost);
    setInstalledModels(result.installedModels);
    setOllamaStatus(result.connected ? 'connected' : 'not-running');
    setRefreshing(false);
  };

  // Commit selection to store immediately, then close.
  // If onClose throws, the store update is already persisted.
  const handleModelSelect = (profile: ModelProfile) => {
    setSelectedModelId(profile.id);
    onClose();
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      // Close without changing selection
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      onClick={handleBackdropClick}
    >
      <div className="card w-96 max-h-[80vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-orbitron font-semibold text-text-primary">
            Select Model
          </h3>
          <button
            onClick={onClose}
            className="text-text-muted hover:text-text-primary"
          >
            ✕
          </button>
        </div>

        {/* Health status + refresh */}
        <div className="flex items-center justify-between mb-3 text-xs">
          <span className={
            ollamaStatus === 'connected'
              ? 'text-green-400'
              : ollamaStatus === 'not-running'
              ? 'text-red-400'
              : 'text-text-muted'
          }>
            {ollamaStatus === 'checking' && 'Ollama: Checking…'}
            {ollamaStatus === 'connected' && '✓ Ollama: Connected'}
            {ollamaStatus === 'not-running' && '✗ Ollama: Not Running'}
          </span>
          <button
            onClick={runHealthCheck}
            disabled={refreshing}
            className="btn-secondary text-xs py-1 px-2 disabled:opacity-50"
          >
            {refreshing ? 'Refreshing…' : 'Refresh models'}
          </button>
        </div>

        {/* Model list — always rendered from MODEL_PROFILES, never hardcoded */}
        <div className="space-y-2 overflow-y-auto flex-1">
          {MODEL_PROFILES.map((profile) => {
            const isSelected = profile.id === settings.selectedModelId;
            const isInstalled = installedModels.includes(profile.id);

            return (
              <button
                key={profile.id}
                onClick={() => handleModelSelect(profile)}
                className={`w-full text-left p-3 rounded-lg transition-colors ${
                  isSelected
                    ? 'bg-neon-purple/20 border border-neon-purple'
                    : 'hover:bg-dark-grey'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-text-primary flex items-center gap-2">
                      {profile.label}
                      {profile.recommended && (
                        <span className="text-xs bg-neon-purple/20 text-neon-purple px-2 py-0.5 rounded">
                          Recommended
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-text-muted">{profile.role}</div>
                  </div>
                  <div className="text-xs shrink-0 ml-2">
                    {ollamaStatus === 'checking' ? (
                      <span className="text-text-muted">…</span>
                    ) : isInstalled ? (
                      <span className="text-green-400">Installed</span>
                    ) : (
                      <span className="text-red-400">Not installed</span>
                    )}
                  </div>
                </div>
                {/* Show install command when not installed and Ollama is reachable */}
                {ollamaStatus === 'connected' && !isInstalled && (
                  <div className="mt-1 text-xs text-text-muted font-mono">
                    {getInstallCommand(profile.id)}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Fallback toggle */}
        <div className="mt-4 pt-3 border-t border-medium-grey">
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.fallbackEnabled}
              onChange={(e) => setFallbackEnabled(e.target.checked)}
              className="mt-0.5 w-4 h-4 text-neon-purple bg-secondary-black border-medium-grey rounded focus:ring-neon-purple"
            />
            <span className="text-xs text-text-secondary leading-snug">
              Use Qwen3 8B fallback when selected model is unavailable
            </span>
          </label>
        </div>

        {/* Footer hint */}
        <div className="mt-3 text-xs text-text-muted">
          Press ⌘+K to open this dialog • ESC to close
        </div>
      </div>
    </div>
  );
}
