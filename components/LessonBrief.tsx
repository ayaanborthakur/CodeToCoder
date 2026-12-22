import React from 'react';
import type { Lesson } from '../types';
import { Markdown } from './Markdown';

/**
 * The task for a coding lesson or practice item: the goal, and the full
 * instructions. Common mistakes live in the Hints tab.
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

    </div>
);
