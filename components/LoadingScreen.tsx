import React, { useEffect, useState } from 'react';

interface LoadingScreenProps {
  status?: {
    auth: boolean;
    progress: boolean;
    playground: boolean;
    quizzes: boolean;
    lesson: boolean;
  };
}

/**
 * Shown while the app loads: the wordmark, a thin moving bar, and a short
 * checklist of what has finished loading. Black and white to match the app.
 */
export const LoadingScreen: React.FC<LoadingScreenProps> = ({ status }) => {
  const [showSlowMessage, setShowSlowMessage] = useState(false);

  useEffect(() => {
    // After 8 seconds, say that the network is slow.
    const timer = setTimeout(() => setShowSlowMessage(true), 8000);
    return () => clearTimeout(timer);
  }, []);

  const steps = status
    ? [
        { label: 'signing in', done: !status.auth },
        { label: 'your progress', done: !status.progress },
        { label: 'lessons', done: !status.playground && !status.quizzes },
      ]
    : [];

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 bg-white dark:bg-gray-950 flex flex-col items-center justify-center z-[9999] text-gray-900 dark:text-white"
      style={{ fontFamily: "'IBM Plex Sans', system-ui, sans-serif" }}
    >
      <p className="text-2xl font-medium mb-6" style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}>
        code2coder
      </p>

      <div className="relative w-48 h-[3px] bg-gray-200 dark:bg-gray-800 overflow-hidden mb-6" aria-hidden="true">
        <div className="loading-bar absolute inset-y-0 w-1/3 bg-gray-900 dark:bg-white" />
      </div>

      {steps.length > 0 && (
        <ul
          className="text-[13px] text-gray-500 dark:text-gray-400 space-y-1"
          style={{ fontFamily: "'IBM Plex Mono', ui-monospace, monospace" }}
        >
          {steps.map(step => (
            <li key={step.label} className={step.done ? 'text-gray-900 dark:text-white' : undefined}>
              {step.done ? '[x]' : '[ ]'} {step.label}
            </li>
          ))}
        </ul>
      )}

      {showSlowMessage && (
        <p className="mt-6 text-sm">
          <span className="px-1.5 py-0.5" style={{ background: '#ffe45c', color: '#111' }}>Taking longer than usual.</span>{' '}
          <span className="text-gray-500 dark:text-gray-400">Your connection may be slow.</span>
        </p>
      )}

      <style>{`
        @keyframes loading-bar { 0% { left: -33%; } 100% { left: 100%; } }
        .loading-bar { animation: loading-bar 1.1s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .loading-bar { animation: none; left: 0; width: 100%; } }
      `}</style>
    </div>
  );
};
