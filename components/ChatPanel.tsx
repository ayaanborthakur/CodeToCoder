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

import {
    Lightbulb,
    Send,
    X,
    Workflow,
    // For flowchart
    Lock,
} from 'lucide-react';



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
                className="no-hover h-full w-14 flex flex-col items-center gap-3 py-5 bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-900 border-gray-900 dark:border-gray-200"
                aria-label="Open hints"
                title="Open hints"
            >
                <Lightbulb className="w-5 h-5" aria-hidden="true" />
                <span className="text-sm font-semibold" style={{ writingMode: 'vertical-rl' }}>Hints</span>
            </button>
        );
    }

    return (
        <div className="flex flex-col h-full bg-white dark:bg-gray-950 overflow-hidden border-l border-gray-900 dark:border-gray-200">
            {/* Header */}
            <div className={`h-12 px-5 flex items-center bg-white dark:bg-gray-950 border-b border-gray-900 dark:border-gray-200 ${isCollapsed ? 'justify-end' : 'justify-between'} flex-shrink-0 z-10`}>
                {!isCollapsed && (
                    <div className="flex items-center justify-between w-full pr-2">
                        <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-gray-900 dark:text-white">Hints</h3>
                        {user && (
                            <span className={`font-mono text-xs ${isLocked || questionsLeft <= 2 ? 'ink-mark text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>
                                {isLocked ? `next in ${formatCountdown(secondsUntilNext)}` : `${optimisticCredits ?? questionsLeft} / ${maxRequests} left`}
                            </span>
                        )}
                    </div>
                )}
                <button
                    onClick={onToggleCollapse}
                    className="p-1 rounded-md text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-800 hover:text-black dark:hover:text-white transition-colors"
                    aria-label={isCollapsed ? "Open hints" : "Close hints"}
                >
                    <CollapseIcon isCollapsed={isCollapsed} />
                </button>
            </div>

            {!isCollapsed && (
                <>
                    {/* Content Area */}
                    <div className="flex-1 overflow-y-auto px-5 py-4">
                        {messages.map((msg, index) => (
                            <div key={index} className="animate-fade-in border-b border-gray-200 dark:border-gray-800 py-3 first:pt-0">
                                {msg.role === 'user' ? (
                                    <div>
                                        <span className="font-mono text-xs text-gray-500 dark:text-gray-400 block mb-1">You asked</span>
                                        <p className="text-[15px] text-gray-700 dark:text-gray-300">{msg.content}</p>
                                    </div>
                                ) : (
                                    <div className="prose prose-sm max-w-none dark:prose-invert text-[15px] text-gray-900 dark:text-gray-200 leading-relaxed prose-code:text-gray-900 dark:prose-code:text-gray-100 prose-code:bg-gray-100 dark:prose-code:bg-gray-800 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:font-medium prose-code:before:content-none prose-code:after:content-none">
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
                            <div className="py-3 font-mono text-xs text-gray-500 dark:text-gray-400 animate-pulse">
                                <span>Writing a hint…</span>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Footer Action Area */}
                    <div className="p-4 border-t border-gray-900 dark:border-gray-200 bg-white dark:bg-gray-950">
                        {isLocked ? (
                            <div className="text-left">
                                <div className="space-y-0.5">
                                    <h4 className="text-sm font-medium text-gray-900 dark:text-white">No hints left this hour</h4>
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
                                        className="p-2 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:border-gray-900 dark:hover:border-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                                        title="Build flowchart and generate code"
                                    >
                                        <Workflow className="w-5 h-5" />
                                    </button>
                                )}
                                <button
                                    onClick={() => setIsInputOpen(true)}
                                    className="flex-1 flex items-center justify-start gap-2 min-h-10 px-3 border border-gray-900 dark:border-gray-200 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white text-left"
                                >
                                    <span className="text-[15px]">Ask about your code…</span>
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
                                        placeholder="e.g. My loop never ends, why?"
                                        className="w-full p-3 pr-10 bg-white dark:bg-gray-900 border border-gray-900 dark:border-gray-200 text-[15px] text-gray-900 dark:text-white focus:outline-none resize-none min-h-[88px]"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setIsInputOpen(false)}
                                        className="absolute top-2 right-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700"
                                        aria-label="Cancel question"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-xs text-gray-500 dark:text-gray-400 hidden sm:inline">Hints point the way. They won't write the answer.</span>
                                    <button
                                        type="submit"
                                        disabled={!input.trim() || isLoading}
                                        className="w-full sm:w-auto bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900 px-5 min-h-10 font-medium hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                    >
                                        <Send className="w-4 h-4" />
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
