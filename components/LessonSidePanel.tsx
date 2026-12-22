import React from 'react';
import type { Lesson } from '../types';
import { LessonBrief } from './LessonBrief';
import { ReferencePanel } from './ReferencePanel';
import { Markdown } from './Markdown';

export type SideTab = 'instructions' | 'tutor' | 'hints' | 'reference';

const TABS: { id: SideTab; label: string }[] = [
    { id: 'instructions', label: 'Instructions' },
    { id: 'tutor', label: 'Tutor' },
    { id: 'hints', label: 'Hints' },
    { id: 'reference', label: 'Reference' },
];

/**
 * The left column of a coding screen: the task, the tutor, hints and the
 * Python reference share one column under tabs, so the editor keeps its width.
 */
export const LessonSidePanel: React.FC<{
    lesson: Lesson;
    isCompleted: boolean;
    tab: SideTab;
    onTabChange: (tab: SideTab) => void;
    /** The tutor thread (ChatPanel), rendered when the Tutor tab is open. */
    tutor: React.ReactNode;
    onAskForHint: () => void;
    hintDisabled?: boolean;
}> = ({ lesson, isCompleted, tab, onTabChange, tutor, onAskForHint, hintDisabled }) => (
    <div className="h-full flex flex-col min-h-0 bg-white dark:bg-gray-950">
        <div role="tablist" aria-label="Lesson panel" className="flex-shrink-0 h-10 flex items-center gap-0.5 px-2 border-b border-gray-200 dark:border-gray-800">
            {TABS.map(t => (
                <button
                    key={t.id}
                    role="tab"
                    aria-selected={tab === t.id}
                    onClick={() => onTabChange(t.id)}
                    className={`no-hover h-7 px-3 rounded-md text-[0.8125rem] font-medium ${tab === t.id
                        ? 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-white'
                        : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'}`}
                >
                    {t.label}
                </button>
            ))}
        </div>

        <div className="flex-1 min-h-0" role="tabpanel">
            {tab === 'instructions' && (
                <div className="h-full overflow-y-auto"><LessonBrief lesson={lesson} isCompleted={isCompleted} /></div>
            )}
            {tab === 'tutor' && <div className="h-full p-2">{tutor}</div>}
            {tab === 'hints' && (
                <div className="h-full overflow-y-auto p-6 space-y-5">
                    {lesson.commonMistakes ? (
                        <div>
                            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Common mistakes</h3>
                            <Markdown className="text-sm prose prose-sm max-w-none dark:prose-invert text-gray-700 dark:text-gray-300">{lesson.commonMistakes}</Markdown>
                        </div>
                    ) : (
                        <p className="text-sm text-gray-600 dark:text-gray-400">No written hints for this one. The tutor can look at your code and point you the right way without giving the answer.</p>
                    )}
                    <button
                        onClick={onAskForHint}
                        disabled={hintDisabled}
                        className="no-hover h-9 px-4 rounded-md border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40"
                    >
                        Ask the tutor for a hint
                    </button>
                </div>
            )}
            {tab === 'reference' && <div className="h-full overflow-hidden"><ReferencePanel embedded={true} compact={true} /></div>}
        </div>
    </div>
);
