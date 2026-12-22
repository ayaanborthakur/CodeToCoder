import React, { useState, useRef, useEffect } from 'react';
import { Markdown } from './Markdown';
import type { ChatMessage } from '../types';
import { CollapseIcon } from './CollapseIcon';
import { TypewriterText } from './TypewriterText';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../services/firebase';
import { doc, getDoc } from 'firebase/firestore';

declare global {
    interface Window {
        Prism: any;
    }
}

interface ChatPanelProps {
    messages: ChatMessage[];
    onSendMessage: (message: string) => void;
    isLoading: boolean;
    isCollapsed: boolean;
    onToggleCollapse: () => void;
    onOpenFlowchart?: () => void;
    /** Called whenever the AI credits remaining changes — lets parent sync the hint button counter */
    onCreditsChange?: (creditsLeft: number) => void;
    /** Optimistic credit count from parent — overrides the Firestore-derived count
     *  for immediate UI feedback before the onSnapshot round-trip completes */
    optimisticCredits?: number;
}




export const ChatPanel: React.FC<ChatPanelProps> = ({ messages, onSendMessage, isLoading, isCollapsed, onToggleCollapse, onOpenFlowchart, onCreditsChange, optimisticCredits }) => {
    const { user } = useAuth();
    const [requestTimestamps, setRequestTimestamps] = useState<number[]>([]);
    const [secondsUntilNext, setSecondsUntilNext] = useState<number>(0);
    const [isInputOpen, setIsInputOpen] = useState(false);
    const [input, setInput] = useState('');
    const [lastAnimatedIndex, setLastAnimatedIndex] = useState(-1);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const prevMessagesLengthRef = useRef(messages.length);

    // One-shot fetch instead of onSnapshot — refreshed after each message
    // length change. Cuts the cost of keeping a billable real-time listener
    // open for the entire lesson session.
    const refetchUsage = React.useCallback(async () => {
        if (!user) return;
        try {
            const docRef = doc(db, 'users', user.id, 'stats', 'aiUsage');
            const snap = await getDoc(docRef);
            if (snap.exists()) {
                const data = snap.data();
                setRequestTimestamps(Array.isArray(data?.requestTimestamps) ? data.requestTimestamps : []);
            } else {
                setRequestTimestamps([]);
            }
        } catch (error) {
            console.error("Error reading AI usage statistics:", error);
        }
    }, [user]);

    useEffect(() => { refetchUsage(); }, [refetchUsage]);

    // Refetch the usage counter whenever the chat gets a new model message —
    // that's when the server-side increment happened.
    useEffect(() => {
        if (messages.length === 0) return;
        const last = messages[messages.length - 1];
        if (last.role === 'model') refetchUsage();
    }, [messages.length, refetchUsage]);  // eslint-disable-line react-hooks/exhaustive-deps

    // Compute remaining requests and countdown
    const windowMs = 3600000;
    const maxRequests = 5;
    const activeTimestamps = requestTimestamps.filter(t => t > Date.now() - windowMs);
    const questionsLeft = Math.max(0, maxRequests - activeTimestamps.length);
    const isLocked = questionsLeft === 0;

    // Notify parent (App.tsx) whenever credits change so the hint button stays in sync
    useEffect(() => {
        onCreditsChange?.(questionsLeft);
    }, [questionsLeft, onCreditsChange]);

    useEffect(() => {
        if (!isLocked || activeTimestamps.length === 0) {
            setSecondsUntilNext(0);
            return;
        }

        // Close input field if rate limited
        setIsInputOpen(false);

        const oldest = activeTimestamps[0];
        const updateTimer = () => {
            const currentNow = Date.now();
            const remainingMs = oldest + windowMs - currentNow;
            if (remainingMs <= 0) {
                setSecondsUntilNext(0);
            } else {
                setSecondsUntilNext(Math.ceil(remainingMs / 1000));
            }
        };

        updateTimer();
        const interval = setInterval(updateTimer, 1000);
        return () => clearInterval(interval);
    }, [isLocked, activeTimestamps]);

    const formatCountdown = (totalSeconds: number) => {
        const m = Math.floor(totalSeconds / 60);
        const s = totalSeconds % 60;
        return `${m}m ${s.toString().padStart(2, '0')}s`;
    };

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    // Track when new AI message arrives for typewriter effect
    useEffect(() => {
        if (messages.length > prevMessagesLengthRef.current) {
            const lastMessage = messages[messages.length - 1];
            if (lastMessage.role === 'model') {
                // New AI message added, trigger typewriter for this index
                setLastAnimatedIndex(messages.length - 1);
            }
        }
        prevMessagesLengthRef.current = messages.length;
    }, [messages.length]);

    useEffect(() => {
        if (!isCollapsed) {
            scrollToBottom();
        }
    }, [messages, isLoading, isCollapsed, isInputOpen]);

    useEffect(() => {
        if (isInputOpen && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isInputOpen]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (input.trim() && !isLoading) {
            onSendMessage(input.trim());
            setInput('');
            setIsInputOpen(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit(e);
        }
    }

    const renderMarkdownContent = (content: string) => (
        <Markdown>{content}</Markdown>
    );

    // Collapsed: a full-height rail that says what it is, instead of a lone
    // chevron students didn't notice.
    if (isCollapsed) {
        return (
            <button
                onClick={onToggleCollapse}
                className="no-hover h-full w-14 flex flex-col items-center gap-3 py-5 bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                aria-label="Open AI help"
                title="Open AI help"
            >
                <span className="text-sm font-semibold" style={{ writingMode: 'vertical-rl' }}>Tutor</span>
            </button>
        );
    }

    return (
        <div className="flex flex-col h-full bg-white dark:bg-gray-950 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-800">
            {/* Header */}
            <div className={`h-11 px-4 flex items-center bg-white dark:bg-gray-950 border-b border-gray-200 dark:border-gray-800 ${isCollapsed ? 'justify-end' : 'justify-between'} flex-shrink-0 z-10`}>
                {!isCollapsed && (
                    <div className="flex items-center justify-between w-full pr-2">
                        <h3 className="text-sm font-medium text-gray-900 dark:text-white">Tutor</h3>
                        {user && (
                            <div className={`font-mono text-xs ${
                                isLocked 
                                    ? 'text-red-600 dark:text-red-400' 
                                    : questionsLeft <= 2
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : 'text-gray-500'
                            }`}>
                                {isLocked ? `Locked: ${formatCountdown(secondsUntilNext)}` : `${optimisticCredits ?? questionsLeft} of ${maxRequests} left`}
                            </div>
                        )}
                    </div>
                )}
                <button
                    onClick={onToggleCollapse}
                    className="p-1 rounded-md text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-800 hover:text-black dark:hover:text-white transition-colors"
                    aria-label={isCollapsed ? "Expand AI assistant panel" : "Collapse AI assistant panel"}
                >
                    <CollapseIcon isCollapsed={isCollapsed} />
                </button>
            </div>

            {!isCollapsed && (
                <>
                    {/* Content Area */}
                    <div className="flex-1 overflow-y-auto p-5 space-y-6">
                        {messages.map((msg, index) => (
                            <div key={index} className="animate-fade-in">
                                {msg.role === 'user' ? (
                                    <div>
                                        <span className="font-mono text-xs text-gray-500 block mb-1">You</span>
                                        <p className="text-gray-800 dark:text-gray-200 font-medium">{msg.content}</p>
                                    </div>
                                ) : (
                                    <div className="prose prose-sm max-w-none dark:prose-invert text-gray-600 dark:text-gray-300 leading-relaxed prose-code:text-gray-900 dark:prose-code:text-amber-300 prose-code:bg-gray-100 dark:prose-code:bg-gray-800 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:font-medium prose-code:before:content-none prose-code:after:content-none">
                                        {index === lastAnimatedIndex ? (
                                            <TypewriterText
                                                content={msg.content}
                                                speed={120}
                                                renderContent={renderMarkdownContent}
                                            />
                                        ) : (
                                            renderMarkdownContent(msg.content)
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}

                        {isLoading && (
                            <div className="flex items-center gap-3 text-gray-400 text-sm animate-pulse">
                                <span className="font-mono text-xs not-italic text-amber-500">Tutor</span>
                                <span>thinking…</span>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Footer Action Area */}
                    <div className="p-4 border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950">
                        {isLocked ? (
                            <div className="p-4 bg-red-50/50 dark:bg-red-950/10 border border-red-100 dark:border-red-900/30 rounded-md flex flex-col items-center justify-center text-center gap-2">
                                <div className="space-y-0.5">
                                    <h4 className="text-xs font-bold text-red-700 dark:text-red-400">Out of questions for now</h4>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 max-w-[260px]">
                                        You have asked 5 questions this hour. Your next question will unlock in <span className="font-bold text-gray-700 dark:text-gray-200">{formatCountdown(secondsUntilNext)}</span>.
                                    </p>
                                </div>
                            </div>
                        ) : !isInputOpen ? (
                            <div className="flex gap-2">
                                {onOpenFlowchart && (
                                    <button
                                        onClick={onOpenFlowchart}
                                        disabled={isLoading}
                                        className="no-hover h-9 px-3 border border-gray-200 dark:border-gray-700 rounded-md text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
                                        title="Build flowchart and generate code"
                                    >
                                        <span className="text-sm">Flowchart</span>
                                    </button>
                                )}
                                <button
                                    onClick={() => setIsInputOpen(true)}
                                    className="no-hover flex-1 h-9 px-3 text-left border border-gray-200 dark:border-gray-700 rounded-md text-gray-500 dark:text-gray-400 hover:border-gray-400 dark:hover:border-gray-500"
                                >
                                    <span className="text-sm">Ask about this lesson…</span>
                                </button>
                            </div>
                        ) : (
                            <form onSubmit={handleSubmit} className="flex flex-col gap-3 animate-slide-up">
                                <div className="relative">
                                    <textarea
                                        ref={inputRef}
                                        value={input}
                                        onChange={(e) => setInput(e.target.value)}
                                        onKeyDown={handleKeyDown}
                                        placeholder="Type your question here..."
                                        className="w-full p-4 pr-16 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 focus:border-amber-500 rounded-md text-sm text-gray-900 dark:text-white focus:outline-none resize-none min-h-[100px]"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setIsInputOpen(false)}
                                        className="absolute top-2 right-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 px-1.5 py-0.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
                                        aria-label="Cancel question"
                                    >
                                        <span className="text-xs">Cancel</span>
                                    </button>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-xs text-gray-400 hidden sm:inline">Press Enter to send</span>
                                    <button
                                        type="submit"
                                        disabled={!input.trim() || isLoading}
                                        className="w-full sm:w-auto bg-amber-500 text-[#1A1206] px-4 h-9 rounded-md text-sm font-semibold hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                    >
                                        <span>{isLoading ? 'Sending...' : 'Send'}</span>
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </>
            )}
        </div>
    );
};
