import React from 'react';
import type { Lesson } from '../types';
import { Markdown } from './Markdown';

/**
 * The task for a coding lesson or practice item: the goal, the full
 * instructions, and (when asked for) the mistakes people usually make.
 */
export const LessonBrief: React.FC<{ lesson: Lesson; isCompleted: boolean }> = ({ lesson, isCompleted }) => (
    <div className="p-6 max-w-3xl">
        <h2 className="font-display text-xl font-medium tracking-tight text-gray-900 dark:text-white pr-2 mb-4">{lesson.title}</h2>

        {isCompleted && (
            <div className="font-mono text-xs text-green-700 dark:text-green-400 mb-4">
                <p>Done. You can still change your code and run it.</p>
            </div>
        )}

        {lesson.goal && (
            <div className="border-l-2 border-amber-500 pl-4 py-1 mb-6 text-gray-800 dark:text-gray-200">
                <h3 className="font-mono text-xs text-amber-600 dark:text-amber-400 mb-1">Goal</h3>
                <Markdown className="text-sm prose prose-sm max-w-none dark:prose-invert prose-p:m-0">{lesson.goal}</Markdown>
            </div>
        )}

        {lesson.content && (
            <Markdown className="prose prose-sm md:prose-base max-w-none dark:prose-invert text-gray-600 dark:text-gray-300">{lesson.content}</Markdown>
        )}

        {lesson.commonMistakes && (
            <details className="group mt-6 rounded-md border border-gray-200 dark:border-gray-800">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white">
                    Stuck? Common mistakes
                    <span className="ml-auto text-xs font-normal text-gray-500 group-open:hidden">Show</span>
                    <span className="ml-auto text-xs font-normal text-gray-500 hidden group-open:inline">Hide</span>
                </summary>
                <Markdown className="text-sm prose prose-sm max-w-none dark:prose-invert px-4 pb-4 text-gray-700 dark:text-gray-300">{lesson.commonMistakes}</Markdown>
            </details>
        )}
    </div>
);
