import React from 'react';
import { useThreadsStore } from '../store/useThreads';
import { useSettingsStore } from '../store/useSettings';

interface ToolbarProps {
  onModelSwitcher: () => void;
  onSettings: () => void;
}

export default function Toolbar({ onModelSwitcher }: ToolbarProps) {
  const { currentThreadId, threads } = useThreadsStore();
  const { setShowSettings } = useSettingsStore();
  
  const currentThread = threads.find(t => t.id === currentThreadId);

  const handleExport = async () => {
    if (!currentThread) return;
    
    try {
      const { exportThread } = useThreadsStore.getState();
      const { settings } = useSettingsStore.getState();
      
      const jsonData = await exportThread(currentThread.id);
      const timestamp = new Date().toISOString().slice(0, 16).replace(/[:-]/g, '');
      const filename = `${currentThread.title.replace(/[^a-zA-Z0-9]/g, '-')}-${timestamp}.json`;
      
      // Create download
      const blob = new Blob([jsonData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      // Optional S3 sync
      if (settings.awsSync && settings.s3Bucket) {
        try {
          const { uploadExport } = await import('../lib/aws');
          await uploadExport(jsonData, filename, {
            region: settings.awsRegion,
            bucket: settings.s3Bucket,
            prefix: settings.s3Prefix
          });
          console.log('✅ Exported to S3');
        } catch (error) {
          console.error('S3 sync failed:', error);
        }
      }
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  const handleKeyboardShortcuts = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey) {
      switch (e.key) {
        case 'k':
          e.preventDefault();
          onModelSwitcher();
          break;
        case 's':
          e.preventDefault();
          handleExport();
          break;
        case ',':
          e.preventDefault();
          setShowSettings(true);
          break;
      }
    }
  };

  // Register keyboard shortcuts
  React.useEffect(() => {
    document.addEventListener('keydown', handleKeyboardShortcuts);
    return () => document.removeEventListener('keydown', handleKeyboardShortcuts);
  }, []);

  if (!currentThread) return null;

  return (
    <div className="border-b border-medium-grey p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h2 className="font-orbitron font-semibold text-text-primary">
            {currentThread.title}
          </h2>
          <span className="text-sm text-text-muted">
            {currentThread.model}
          </span>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={onModelSwitcher}
            className="p-2 text-text-secondary hover:text-electric-blue transition-colors"
            title="Switch Model (⌘+K)"
          >
            🔄
          </button>
          
          <button
            onClick={handleExport}
            className="p-2 text-text-secondary hover:text-electric-blue transition-colors"
            title="Export Chat (⌘+S)"
          >
            💾
          </button>
          
          <button
            onClick={() => setShowSettings(true)}
            className="p-2 text-text-secondary hover:text-electric-blue transition-colors"
            title="Settings (⌘+,)"
          >
            ⚙️
          </button>
        </div>
      </div>
    </div>
  );
}