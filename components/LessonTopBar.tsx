import React from 'react';
import { Link } from 'react-router-dom';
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
    const navButton = 'no-hover inline-flex items-center h-8 px-3 rounded-md border border-gray-200 dark:border-gray-700 text-sm text-gray-700 dark:text-gray-200 font-medium hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed';

    return (
        <header data-tour="lesson-bar" className="flex-shrink-0 flex flex-nowrap items-center gap-x-2 sm:gap-x-3 px-3 sm:px-4 h-12 min-w-0 overflow-hidden bg-white dark:bg-gray-950 border-b border-gray-200 dark:border-gray-800 text-sm">
            <Link to="/dashboard" className="no-hover hidden sm:inline font-bold text-gray-900 dark:text-white mr-1">code2coder</Link>
            <span className="hidden sm:inline text-gray-300 dark:text-gray-700" aria-hidden="true">/</span>
            <Link to={courseHref} className="no-hover flex-shrink-0 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white truncate max-w-[12rem]">
                <span className="hidden sm:inline">{courseTitle}</span><span className="sm:hidden">Course</span>
            </Link>
            {module.title !== courseTitle && <span className="text-gray-300 dark:text-gray-700" aria-hidden="true">/</span>}
            <button hidden={module.title === courseTitle} onClick={onToggleOutline} aria-pressed={outlineOpen} title="Show all lessons"
                className={`no-hover truncate max-w-[14rem] ${outlineOpen ? 'text-gray-900 dark:text-white underline underline-offset-4' : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'}`}>
                {module.title}
            </button>
            <span className="text-gray-300 dark:text-gray-700" aria-hidden="true">/</span>
            <span className="font-medium text-gray-900 dark:text-white truncate min-w-0 flex-shrink">{lesson?.title}</span>
            <ol className="hidden md:flex items-center gap-1 ml-2" aria-label="Lessons in this module">
                {module.lessons.map((l, i) => (
                    <li
                        key={l.id}
                        title={l.title}
                        className={`h-1 w-6 rounded-full ${i === index ? 'bg-amber-500' : completedLessons.has(l.id) ? 'bg-gray-900 dark:bg-gray-100' : 'bg-gray-200 dark:bg-gray-800'}`}
                    >
                        <span className="sr-only">{l.title}{completedLessons.has(l.id) ? ' (done)' : i === index ? ' (current)' : ''}</span>
                    </li>
                ))}
            </ol>
            <span className="flex-1" />
            <span className="hidden lg:inline font-mono text-xs text-gray-500">{index + 1} / {module.lessons.length}</span>
            <div className="flex gap-2 flex-shrink-0">
                <button onClick={onPrevious} disabled={!hasPrevious} className={navButton}>Back</button>
                <button onClick={onNext} disabled={!hasNext} className={`${navButton} !border-transparent !bg-gray-900 !text-white dark:!bg-gray-100 dark:!text-gray-950`}>Next</button>
            </div>
        </header>
    );
};
