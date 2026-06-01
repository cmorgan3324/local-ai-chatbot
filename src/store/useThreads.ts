import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/tauri';
import { generateId } from '../lib/ids';
import { estimateTokens } from '../lib/tokens';

export interface Message {
  id: string;
  thread_id: string;
  role: 'system' | 'user' | 'assistant';
  content: string;
  token_count: number;
  created_at: number;
}

export interface Thread {
  id: string;
  title: string;
  model: string;
  sys_prompt: string;
  settings_json: string;
  created_at: number;
  updated_at: number;
}

export interface ThreadSettings {
  temperature: number;
  top_k: number;
  top_p: number;
  num_ctx: number;
}

interface ThreadsState {
  threads: Thread[];
  messages: Message[];
  currentThreadId: string | null;
  isStreaming: boolean;
  
  // Actions
  initializeStorage: () => Promise<void>;
  createThread: (model: string, title?: string) => Promise<string>;
  deleteThread: (id: string) => Promise<void>;
  updateThread: (id: string, updates: Partial<Thread>) => Promise<void>;
  setCurrentThread: (id: string | null) => void;
  loadMessages: (threadId: string) => Promise<void>;
  addMessage: (threadId: string, role: Message['role'], content: string) => Promise<string>;
  updateMessage: (id: string, content: string) => Promise<void>;
  setStreaming: (streaming: boolean) => void;
  loadThreads: () => Promise<void>;
  exportThread: (threadId: string) => Promise<string>;
  exportAllThreads: () => Promise<string>;
  importThreads: (jsonData: string) => Promise<void>;
}

const DEFAULT_SETTINGS: ThreadSettings = {
  temperature: 0.7,
  top_k: 40,
  top_p: 0.9,
  num_ctx: 8192,
};

// File-based storage helpers
async function getStoragePath(): Promise<string> {
  const appDataDir = await invoke<string>('get_app_data_dir');
  return `${appDataDir}/vibedesk_data.json`;
}

async function loadData(): Promise<{ threads: Thread[], messages: Message[] }> {
  try {
    const path = await getStoragePath();
    const content = await invoke<string>('read_text_file', { path });
    return JSON.parse(content);
  } catch {
    return { threads: [], messages: [] };
  }
}

async function saveData(threads: Thread[], messages: Message[]): Promise<void> {
  const path = await getStoragePath();
  const data = { threads, messages };
  await invoke('write_text_file', { path, content: JSON.stringify(data, null, 2) });
}

export const useThreadsStore = create<ThreadsState>((set, get) => ({
  threads: [],
  messages: [],
  currentThreadId: null,
  isStreaming: false,

  initializeStorage: async () => {
    try {
      const data = await loadData();
      set({ threads: data.threads, messages: data.messages });
    } catch (error) {
      console.error('Failed to initialize storage:', error);
    }
  },

  createThread: async (model: string, title?: string) => {
    const id = generateId();
    const now = Date.now();
    const threadTitle = title || `New Chat - ${new Date().toLocaleDateString()}`;
    
    const newThread: Thread = {
      id,
      title: threadTitle,
      model,
      sys_prompt: '',
      settings_json: JSON.stringify(DEFAULT_SETTINGS),
      created_at: now,
      updated_at: now
    };
    
    const { threads, messages } = get();
    const updatedThreads = [newThread, ...threads];
    
    set({ threads: updatedThreads });
    await saveData(updatedThreads, messages);
    
    return id;
  },

  deleteThread: async (id: string) => {
    const { threads, messages, currentThreadId } = get();
    const updatedThreads = threads.filter(t => t.id !== id);
    const updatedMessages = messages.filter(m => m.thread_id !== id);
    
    set({ 
      threads: updatedThreads, 
      messages: updatedMessages,
      currentThreadId: currentThreadId === id ? null : currentThreadId
    });
    
    await saveData(updatedThreads, updatedMessages);
  },

  updateThread: async (id: string, updates: Partial<Thread>) => {
    const { threads, messages } = get();
    const updatedThreads = threads.map(t => 
      t.id === id ? { ...t, ...updates, updated_at: Date.now() } : t
    );
    
    set({ threads: updatedThreads });
    await saveData(updatedThreads, messages);
  },

  setCurrentThread: (id: string | null) => {
    set({ currentThreadId: id });
    if (id) {
      get().loadMessages(id);
    }
  },

  loadMessages: async (threadId: string) => {
    const { messages } = get();
    const threadMessages = messages.filter(m => m.thread_id === threadId);
    set({ messages: threadMessages });
  },

  addMessage: async (threadId: string, role: Message['role'], content: string) => {
    const id = generateId();
    const tokenCount = estimateTokens(content);
    const now = Date.now();
    
    const newMessage: Message = {
      id,
      thread_id: threadId,
      role,
      content,
      token_count: tokenCount,
      created_at: now
    };
    
    const { threads, messages } = get();
    const updatedMessages = [...messages, newMessage];
    const updatedThreads = threads.map(t => 
      t.id === threadId ? { ...t, updated_at: now } : t
    );
    
    set({ threads: updatedThreads, messages: updatedMessages });
    await saveData(updatedThreads, updatedMessages);
    
    if (get().currentThreadId === threadId) {
      get().loadMessages(threadId);
    }
    
    return id;
  },

  updateMessage: async (id: string, content: string) => {
    const { threads, messages } = get();
    const tokenCount = estimateTokens(content);
    const updatedMessages = messages.map(m => 
      m.id === id ? { ...m, content, token_count: tokenCount } : m
    );
    
    set({ messages: updatedMessages });
    await saveData(threads, updatedMessages);
    
    const { currentThreadId } = get();
    if (currentThreadId) {
      get().loadMessages(currentThreadId);
    }
  },

  setStreaming: (streaming: boolean) => {
    set({ isStreaming: streaming });
  },

  loadThreads: async () => {
    const data = await loadData();
    set({ threads: data.threads.sort((a, b) => b.updated_at - a.updated_at) });
  },

  exportThread: async (threadId: string) => {
    const { threads, messages } = get();
    const thread = threads.find(t => t.id === threadId);
    const threadMessages = messages.filter(m => m.thread_id === threadId);
    
    if (!thread) throw new Error('Thread not found');
    
    const exportData = {
      version: '1.0',
      exported_at: Date.now(),
      threads: [thread],
      messages: threadMessages
    };
    
    return JSON.stringify(exportData, null, 2);
  },

  exportAllThreads: async () => {
    const { threads, messages } = get();
    
    const exportData = {
      version: '1.0',
      exported_at: Date.now(),
      threads: threads,
      messages: messages
    };
    
    return JSON.stringify(exportData, null, 2);
  },

  importThreads: async (jsonData: string) => {
    try {
      const data = JSON.parse(jsonData);
      
      if (!data.threads || !data.messages) {
        throw new Error('Invalid export format');
      }
      
      const { threads, messages } = get();
      
      // Merge with existing data (avoid duplicates)
      const existingThreadIds = new Set(threads.map(t => t.id));
      const existingMessageIds = new Set(messages.map(m => m.id));
      
      const newThreads = data.threads.filter((t: Thread) => !existingThreadIds.has(t.id));
      const newMessages = data.messages.filter((m: Message) => !existingMessageIds.has(m.id));
      
      const updatedThreads = [...threads, ...newThreads];
      const updatedMessages = [...messages, ...newMessages];
      
      set({ threads: updatedThreads, messages: updatedMessages });
      await saveData(updatedThreads, updatedMessages);
    } catch (error) {
      throw new Error(`Import failed: ${error}`);
    }
  },
}));