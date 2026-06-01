import { useState } from 'react';
import { Message as MessageType } from '../store/useThreads';
import { formatTokenCount } from '../lib/tokens';
import MarkdownView from './MarkdownView';

interface MessageProps {
  message: MessageType;
}

export default function Message({ message }: MessageProps) {
  const [showRaw, setShowRaw] = useState(false);

  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';

  return (
    <div className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="w-8 h-8 rounded-full bg-gradient-to-r from-neon-purple to-electric-blue flex items-center justify-center text-sm font-bold">
          AI
        </div>
      )}
      
      <div className={`max-w-[80%] ${isUser ? 'order-first' : ''}`}>
        <div
          className={`rounded-lg p-4 ${
            isUser
              ? 'bg-gradient-to-r from-neon-purple to-dark-purple text-text-primary'
              : 'card'
          }`}
        >
          {isAssistant && showRaw ? (
            <pre className="whitespace-pre-wrap text-sm font-mono text-text-secondary">
              {message.content}
            </pre>
          ) : (
            <MarkdownView content={message.content} />
          )}
        </div>
        
        <div className="flex items-center justify-between mt-2 text-xs text-text-muted">
          <div className="flex items-center gap-2">
            <span>{new Date(message.created_at).toLocaleTimeString()}</span>
            <span>•</span>
            <span>{formatTokenCount(message.token_count)} tokens</span>
          </div>
          
          {isAssistant && (
            <div className="flex gap-2">
              <button
                onClick={() => setShowRaw(!showRaw)}
                className="hover:text-electric-blue transition-colors"
                title={showRaw ? 'Show formatted' : 'Show raw'}
              >
                {showRaw ? '📝' : '🔍'}
              </button>
              <button
                onClick={() => navigator.clipboard.writeText(message.content)}
                className="hover:text-electric-blue transition-colors"
                title="Copy message"
              >
                📋
              </button>
            </div>
          )}
        </div>
      </div>
      
      {isUser && (
        <div className="w-8 h-8 rounded-full bg-gradient-to-r from-electric-blue to-dark-blue flex items-center justify-center text-sm font-bold">
          You
        </div>
      )}
    </div>
  );
}