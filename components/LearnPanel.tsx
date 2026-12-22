
import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import type { Lesson } from '../types';

const plugins = [remarkGfm];
const rehypePlugins = [rehypeHighlight];

interface LearnPanelProps {
    lesson: Lesson;
    onComplete: () => void;
    isCompleted: boolean;
    onPreviousLesson?: () => void;
    onNextLesson?: () => void;
    hasPreviousLesson?: boolean;
    hasNextLesson?: boolean;
    runCount?: number;
    onBackToCourse?: () => void;   // navigate back to course page (lesson list)
}

export const LearnPanel: React.FC<LearnPanelProps> = ({
    lesson,
    onComplete,
    isCompleted,
    onPreviousLesson,
    onNextLesson,
    hasPreviousLesson = false,
    hasNextLesson = false,
    runCount = 0,
    onBackToCourse,
}) => {
    const startTimeRef = React.useRef(Date.now());

    // Import analytics service
    const logActivity = async (completed: boolean) => {
        try {
            const { logUserActivity } = await import('../services/analyticsDataService');
            const { auth } = await import('../services/firebase');
            if (!auth.currentUser) return;

            const durationSeconds = Math.round((Date.now() - startTimeRef.current) / 1000);
            if (durationSeconds < 5) return; // Ignore very short views

            await logUserActivity(auth.currentUser.uid, {
                type: 'lesson',
                itemId: lesson.id,
                itemTitle: lesson.title,
                timestamp: Date.now(),
                durationSeconds,
                completed,
                score: completed ? 100 : undefined,
                attempts: runCount
            });
            // Reset timer so we don't double count if component stays mounted
            startTimeRef.current = Date.now();
        } catch (error) {
            console.error("Failed to log lesson activity", error);
        }
    };

    // Log on unmount if significant time spent
    React.useEffect(() => {
        return () => {
            // Only log if not already completed (completion handles its own log)
            // But checking isCompleted prop is tricky if it changes. 
            // Simplified: We log on unmount as 'partial' if we haven't logged completion explicitly
            // For now, let's just log on completion for explicit "Done" and maybe periodic for time?
            // Actually, let's just log on complete.
        };
    }, []);

    const handleContinue = () => {
        logActivity(true);
        if (onNextLesson) {
            onNextLesson();
        } else {
            onComplete();
        }
        // Scroll to top for next lesson
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return (
        <div className="flex flex-col h-full w-full bg-white dark:bg-gray-950">
            {/* Header */}
            <div className="h-11 px-5 flex justify-between items-center bg-white dark:bg-gray-950 border-b border-gray-200 dark:border-gray-800 flex-shrink-0 z-10 text-sm">
                <div className="flex items-center gap-3 min-w-0">
                    {onBackToCourse && (
                        <button onClick={onBackToCourse} className="no-hover text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white flex-shrink-0" title="Back to lessons">
                            Lessons
                        </button>
                    )}
                    <span className="font-medium text-gray-900 dark:text-white truncate">Instructions</span>
                </div>
                {isCompleted && <span className="font-mono text-xs text-green-600 dark:text-green-400">Done</span>}
            </div>

            {/* Content */}
            <div id="learn-container" className="flex-1 overflow-y-auto scroll-smooth bg-white dark:bg-gray-950">
                <div className="w-full max-w-3xl mx-auto pb-20 px-6 sm:px-8 pt-7">
                    {/* Markdown Content */}
                    <div className="prose dark:prose-invert max-w-none
                        prose-headings:text-gray-900 dark:prose-headings:text-white
                        prose-h1:font-display prose-h1:text-2xl prose-h1:font-medium prose-h1:tracking-tight prose-h1:mb-5
                        prose-h2:text-lg prose-h2:font-semibold prose-h2:mt-8 prose-h2:mb-4 prose-h2:text-gray-900 dark:prose-h2:text-white
                        prose-h3:text-lg prose-h3:font-bold prose-h3:mt-6 prose-h3:mb-3
                        prose-p:text-gray-700 dark:prose-p:text-gray-300 prose-p:leading-relaxed prose-p:mb-4
                        prose-a:text-cyan-600 dark:prose-a:text-cyan-400 prose-a:font-medium
                        prose-code:text-gray-900 dark:prose-code:text-amber-300 prose-code:bg-gray-100 dark:prose-code:bg-gray-800 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:font-mono prose-code:text-sm
                        prose-pre:bg-[#0B0B0D] prose-pre:text-gray-100 prose-pre:p-4 prose-pre:rounded-lg prose-pre:overflow-x-auto prose-pre:border prose-pre:border-gray-800
                        prose-ul:text-gray-700 dark:prose-ul:text-gray-300 prose-ul:space-y-2
                        prose-ol:text-gray-700 dark:prose-ol:text-gray-300 prose-ol:space-y-2
                        prose-li:leading-relaxed
                        prose-strong:text-gray-900 dark:prose-strong:text-white prose-strong:font-bold
                        prose-em:text-gray-900 dark:prose-em:text-gray-100
                        prose-table:w-full prose-table:border-collapse
                        prose-th:bg-gray-50 dark:prose-th:bg-gray-900 prose-th:p-3 prose-th:text-left prose-th:font-bold prose-th:border prose-th:border-gray-200 dark:prose-th:border-gray-800
                        prose-td:p-3 prose-td:border prose-td:border-gray-200 dark:prose-td:border-gray-800
                        prose-blockquote:border-l-2 prose-blockquote:border-amber-500 prose-blockquote:pl-4 prose-blockquote:italic prose-blockquote:text-gray-600 dark:prose-blockquote:text-gray-400
                    ">
                        <ReactMarkdown 
                            key={lesson.id}
                            remarkPlugins={plugins} 
                            rehypePlugins={rehypePlugins}
                        >
                            {lesson.content}
                        </ReactMarkdown>
                    </div>

                    {/* Goal Section */}
                    {lesson.goal && (
                        <div className="mt-8 pl-4 border-l-2 border-amber-500">
                            <p className="font-mono text-xs text-amber-600 dark:text-amber-400 mb-1">Goal</p>
                            <p className="text-gray-800 dark:text-gray-200">{lesson.goal}</p>
                        </div>
                    )}

                    {/* Navigation Buttons */}
                    <div className="pt-8 pb-12 flex justify-between items-center gap-3 border-t border-gray-200 dark:border-gray-800 mt-10">
                        <button onClick={onPreviousLesson} disabled={!hasPreviousLesson}
                            className="no-hover h-9 px-4 rounded-md border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed">
                            Previous lesson
                        </button>
                        <button onClick={handleContinue} disabled={!hasNextLesson}
                            className="no-hover h-9 px-4 rounded-md bg-amber-500 hover:bg-amber-400 text-[#1A1206] text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed">
                            Next lesson
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
