import { useState, useEffect } from 'react';
import { useSettingsStore } from '../store/useSettings';
import { OllamaClient } from '../lib/ollama';

export default function SettingsDialog() {
  const { settings, updateSettings, setShowSettings } = useSettingsStore();
  const [localSettings, setLocalSettings] = useState(settings);
  const [connectionStatus, setConnectionStatus] = useState<'unknown' | 'connected' | 'error'>('unknown');
  const [awsStatus, setAwsStatus] = useState<'unknown' | 'connected' | 'error'>('unknown');
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    testOllamaConnection();
  }, [localSettings.ollamaHost]);

  const testOllamaConnection = async () => {
    try {
      const ollama = new OllamaClient(localSettings.ollamaHost);
      await ollama.version();
      setConnectionStatus('connected');
    } catch {
      setConnectionStatus('error');
    }
  };

  const testAWSConnection = async () => {
    if (!localSettings.awsSync || !localSettings.awsRegion) return;
    
    setTesting(true);
    try {
      // Lazy load AWS module
      const { ensureCreds } = await import('../lib/aws');
      await ensureCreds(localSettings.awsRegion);
      setAwsStatus('connected');
    } catch (error) {
      setAwsStatus('error');
      console.error('AWS test failed:', error);
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    updateSettings(localSettings);
    setShowSettings(false);
  };

  const handleCancel = () => {
    setLocalSettings(settings);
    setShowSettings(false);
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      handleCancel();
    }
  };

  return (
    <div 
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      onClick={handleBackdropClick}
    >
      <div className="card w-[600px] max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-orbitron font-bold text-text-primary">
            Settings
          </h2>
          <button
            onClick={handleCancel}
            className="text-text-muted hover:text-text-primary"
          >
            ✕
          </button>
        </div>

        <div className="space-y-6">
          {/* Ollama Settings */}
          <section>
            <h3 className="text-lg font-orbitron font-semibold text-text-primary mb-3">
              Ollama Connection
            </h3>
            
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">
                  Host URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={localSettings.ollamaHost}
                    onChange={(e) => setLocalSettings(prev => ({ ...prev, ollamaHost: e.target.value }))}
                    className="flex-1 input-field"
                    placeholder="http://127.0.0.1:11435"
                  />
                  <div className={`px-3 py-2 rounded-lg text-sm font-medium ${
                    connectionStatus === 'connected' 
                      ? 'bg-green-500/20 text-green-400' 
                      : connectionStatus === 'error'
                      ? 'bg-red-500/20 text-red-400'
                      : 'bg-medium-grey text-text-muted'
                  }`}>
                    {connectionStatus === 'connected' ? '✓ Connected' : 
                     connectionStatus === 'error' ? '✗ Error' : '? Unknown'}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">
                  Default Model
                </label>
                <input
                  type="text"
                  value={localSettings.defaultModel}
                  onChange={(e) => setLocalSettings(prev => ({ ...prev, defaultModel: e.target.value }))}
                  className="w-full input-field"
                  placeholder="qwen3:14b"
                />
              </div>
            </div>
          </section>

          {/* AWS S3 Sync */}
          <section>
            <div className="flex items-center gap-3 mb-3">
              <h3 className="text-lg font-orbitron font-semibold text-text-primary">
                AWS S3 Sync
              </h3>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={localSettings.awsSync}
                  onChange={(e) => setLocalSettings(prev => ({ ...prev, awsSync: e.target.checked }))}
                  className="w-4 h-4 text-neon-purple bg-secondary-black border-medium-grey rounded focus:ring-neon-purple"
                />
                <span className="text-sm text-text-secondary">Enable</span>
              </label>
            </div>

            {localSettings.awsSync && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-text-secondary mb-1">
                      AWS Region
                    </label>
                    <input
                      type="text"
                      value={localSettings.awsRegion}
                      onChange={(e) => setLocalSettings(prev => ({ ...prev, awsRegion: e.target.value }))}
                      className="w-full input-field"
                      placeholder="us-east-1"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-text-secondary mb-1">
                      S3 Bucket
                    </label>
                    <input
                      type="text"
                      value={localSettings.s3Bucket}
                      onChange={(e) => setLocalSettings(prev => ({ ...prev, s3Bucket: e.target.value }))}
                      className="w-full input-field"
                      placeholder="my-vibedesk-exports"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-text-secondary mb-1">
                    S3 Prefix (optional)
                  </label>
                  <input
                    type="text"
                    value={localSettings.s3Prefix}
                    onChange={(e) => setLocalSettings(prev => ({ ...prev, s3Prefix: e.target.value }))}
                    className="w-full input-field"
                    placeholder="vibedesk"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={testAWSConnection}
                    disabled={testing || !localSettings.awsRegion}
                    className="btn-secondary text-sm disabled:opacity-50"
                  >
                    {testing ? 'Testing...' : 'Test S3 Connection'}
                  </button>
                  
                  <div className={`px-3 py-2 rounded-lg text-sm font-medium ${
                    awsStatus === 'connected' 
                      ? 'bg-green-500/20 text-green-400' 
                      : awsStatus === 'error'
                      ? 'bg-red-500/20 text-red-400'
                      : 'bg-medium-grey text-text-muted'
                  }`}>
                    {awsStatus === 'connected' ? '✓ AWS OK' : 
                     awsStatus === 'error' ? '✗ AWS Error' : '? Untested'}
                  </div>
                </div>

                <div className="text-xs text-text-muted bg-dark-grey p-3 rounded-lg">
                  <p className="font-medium mb-1">AWS Setup:</p>
                  <p>• Configure AWS credentials via ~/.aws/credentials or environment variables</p>
                  <p>• Ensure IAM permissions for s3:PutObject on your bucket</p>
                  <p>• Exports are encrypted with SSE-S3</p>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-medium-grey">
          <button
            onClick={handleCancel}
            className="btn-secondary"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="btn-primary"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}