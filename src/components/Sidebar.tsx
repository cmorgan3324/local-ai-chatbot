import { useState } from 'react';
import { useThreadsStore } from '../store/useThreads';
import { useSettingsStore } from '../store/useSettings';

export default function Sidebar() {
  const { threads, currentThreadId, createThread, deleteThread, setCurrentThread, updateThread } = useThreadsStore();
  const { settings, setShowSettings } = useSettingsStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const filteredThreads = threads.filter(thread =>
    thread.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    thread.model.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleNewChat = async () => {
    try {
      const id = await createThread(settings.selectedModelId);
      setCurrentThread(id);
    } catch (error) {
      console.error('Failed to create thread:', error);
    }
  };

  const handleDeleteThread = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Delete this conversation?')) {
      await deleteThread(id);
    }
  };

  const handleEditStart = (thread: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(thread.id);
    setEditTitle(thread.title);
  };

  const handleEditSave = async () => {
    if (editingId && editTitle.trim()) {
      await updateThread(editingId, { title: editTitle.trim() });
    }
    setEditingId(null);
    setEditTitle('');
  };

  const handleEditCancel = () => {
    setEditingId(null);
    setEditTitle('');
  };

  return (
    <div className="w-80 bg-secondary-black border-r border-medium-grey flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-medium-grey">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-orbitron font-bold text-neon-purple">
            VibeDesk
          </h1>
          <button
            onClick={() => setShowSettings(true)}
            className="p-2 text-text-secondary hover:text-neon-purple transition-colors"
            title="Settings"
          >
            ⚙️
          </button>
        </div>
        
        <button
          onClick={handleNewChat}
          className="w-full btn-primary mb-3"
        >
          + New Chat
        </button>
        
        <input
          type="text"
          placeholder="Search conversations..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full input-field text-sm"
        />
      </div>

      {/* Thread List */}
      <div className="flex-1 overflow-y-auto">
        {filteredThreads.length === 0 ? (
          <div className="p-4 text-center text-text-muted">
            {searchQuery ? 'No matching conversations' : 'No conversations yet'}
          </div>
        ) : (
          filteredThreads.map((thread) => (
            <div
              key={thread.id}
              onClick={() => setCurrentThread(thread.id)}
              className={`p-3 border-b border-dark-grey cursor-pointer transition-colors group ${
                currentThreadId === thread.id
                  ? 'bg-dark-grey border-l-4 border-l-neon-purple'
                  : 'hover:bg-dark-grey/50'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  {editingId === thread.id ? (
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onBlur={handleEditSave}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleEditSave();
                        if (e.key === 'Escape') handleEditCancel();
                      }}
                      className="w-full bg-transparent border-b border-neon-purple text-sm font-medium focus:outline-none"
                      autoFocus
                    />
                  ) : (
                    <h3 className="text-sm font-medium text-text-primary truncate">
                      {thread.title}
                    </h3>
                  )}
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-text-muted">{thread.model}</span>
                    <span className="text-xs text-text-muted">
                      {new Date(thread.updated_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => handleEditStart(thread, e)}
                    className="p-1 text-text-muted hover:text-electric-blue"
                    title="Rename"
                  >
                    ✏️
                  </button>
                  <button
                    onClick={(e) => handleDeleteThread(thread.id, e)}
                    className="p-1 text-text-muted hover:text-red-400"
                    title="Delete"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}