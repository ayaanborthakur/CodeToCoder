import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ListTree } from 'lucide-react';
import type { Module } from '../types';

/**
 * Where you are in a course while doing a lesson: back to the course, the
 * lesson's place in its module, and previous / next.
 */
export const LessonTopBar: React.FC<{
    courseTitle: string;
    courseHref: string;
    module: Module;
    lessonId: string;
    completedLessons: Set<string>;
    hasPrevious: boolean;
    hasNext: boolean;
    onPrevious: () => void;
    onNext: () => void;
    onToggleOutline: () => void;
    outlineOpen: boolean;
}> = ({ courseTitle, courseHref, module, lessonId, completedLessons, hasPrevious, hasNext, onPrevious, onNext, onToggleOutline, outlineOpen }) => {
    const index = module.lessons.findIndex(l => l.id === lessonId);
    const lesson = module.lessons[index];
    const navButton = 'no-hover inline-flex items-center gap-1.5 min-h-9 px-3 rounded-[2px] border border-gray-300 dark:border-gray-700 text-[14px] text-gray-800 dark:text-gray-200 hover:border-gray-900 dark:hover:border-gray-200 disabled:opacity-40 disabled:cursor-not-allowed';

    return (
        <header data-tour="lesson-bar" className="flex-shrink-0 flex flex-wrap items-center gap-x-6 gap-y-2 px-4 sm:px-6 py-2.5 bg-white dark:bg-gray-950 border-b border-gray-900 dark:border-gray-200">
            <div className="flex-1 min-w-[14rem]">
                <p className="font-mono text-[13px] text-gray-500 dark:text-gray-400 truncate">
                    <Link to={courseHref} className="no-hover text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:underline">{courseTitle}</Link>
                    {' / '}{module.title !== courseTitle && <>{module.title}{' / '}</>}
                    <span className="text-gray-900 dark:text-white">{lesson?.title}</span>
                </p>
            </div>
            <ol className="hidden md:flex items-center gap-1 font-mono text-[13px]" aria-label="Lessons in this module">
                {module.lessons.map((l, i) => {
                    const done = completedLessons.has(l.id);
                    const current = i === index;
                    return (
                        <li
                            key={l.id}
                            title={l.title}
                            className={`w-7 h-7 grid place-items-center ${current
                                ? 'bg-[var(--ink-mark)] border border-gray-900 dark:border-gray-200 text-gray-900 dark:text-white'
                                : done
                                    ? 'bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900'
                                    : 'border border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-400'}`}
                        >
                            <span aria-hidden="true">{i + 1}</span>
                            <span className="sr-only">Lesson {i + 1}: {l.title}{done ? ' (done)' : current ? ' (current)' : ''}</span>
                        </li>
                    );
                })}
            </ol>
            <div className="flex gap-2">
                <button onClick={onToggleOutline} className={`${navButton} ${outlineOpen ? '!border-gray-900 dark:!border-gray-200 !bg-gray-100 dark:!bg-gray-800' : ''}`} aria-pressed={outlineOpen} title="Show all lessons">
                    <ListTree className="w-4 h-4" aria-hidden="true" /><span className="hidden lg:inline">All lessons</span>
                </button>
                <button onClick={onPrevious} disabled={!hasPrevious} className={navButton}><ChevronLeft className="w-4 h-4" aria-hidden="true" />Previous</button>
                <button onClick={onNext} disabled={!hasNext} className={navButton}>Next<ChevronRight className="w-4 h-4" aria-hidden="true" /></button>
            </div>
        </header>
    );
};
