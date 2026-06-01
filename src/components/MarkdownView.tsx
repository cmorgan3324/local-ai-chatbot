import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import 'highlight.js/styles/github-dark.css';

interface MarkdownViewProps {
  content: string;
}

export default function MarkdownView({ content }: MarkdownViewProps) {
  return (
    <div className="prose prose-invert prose-sm max-w-none">
      <ReactMarkdown
        rehypePlugins={[rehypeHighlight]}
        components={{
          code: ({ node, inline, className, children, ...props }: any) => {
            const match = /language-(\w+)/.exec(className || '');
            
            if (!inline && match) {
              return (
                <div className="relative">
                  <div className="flex items-center justify-between bg-dark-grey px-4 py-2 rounded-t-lg border-b border-medium-grey">
                    <span className="text-xs font-mono text-text-muted uppercase">
                      {match[1]}
                    </span>
                    <button
                      onClick={() => navigator.clipboard.writeText(String(children))}
                      className="text-xs text-text-muted hover:text-electric-blue transition-colors"
                      title="Copy code"
                    >
                      📋 Copy
                    </button>
                  </div>
                  <pre className="!mt-0 !rounded-t-none bg-secondary-black">
                    <code className={className} {...props}>
                      {children}
                    </code>
                  </pre>
                </div>
              );
            }
            
            return (
              <code
                className="bg-dark-grey px-1.5 py-0.5 rounded text-sm font-mono"
                {...props}
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => (
            <pre className="bg-secondary-black border border-medium-grey rounded-lg p-4 overflow-x-auto">
              {children}
            </pre>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-neon-purple pl-4 italic text-text-secondary">
              {children}
            </blockquote>
          ),
          h1: ({ children }) => (
            <h1 className="text-xl font-orbitron font-bold text-text-primary mb-3">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-lg font-orbitron font-semibold text-text-primary mb-2">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-base font-orbitron font-medium text-text-primary mb-2">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="text-text-secondary mb-3 leading-relaxed">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc list-inside text-text-secondary mb-3 space-y-1">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal list-inside text-text-secondary mb-3 space-y-1">
              {children}
            </ol>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              className="text-electric-blue hover:text-neon-purple transition-colors underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              {children}
            </a>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}