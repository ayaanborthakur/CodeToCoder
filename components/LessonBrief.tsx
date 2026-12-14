import React from 'react';
import type { Lesson } from '../types';
import { Markdown } from './Markdown';

/**
 * The task for a coding lesson or practice item: the goal, the full
 * instructions, and (when asked for) the mistakes people usually make.
 */
export const LessonBrief: React.FC<{ lesson: Lesson; isCompleted: boolean }> = ({ lesson, isCompleted }) => (
    <div className="px-6 py-7 max-w-3xl">
        <p className="font-mono text-[13px] text-gray-500 dark:text-gray-400 mb-1.5">
            {isCompleted ? <span className="ink-mark text-gray-900 dark:text-white">Done</span> : 'In progress'}
        </p>
        <h2 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.01em] text-gray-900 dark:text-white mb-4">{lesson.title}</h2>

        {lesson.goal && (
            <section className="mb-6">
                <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-gray-900 dark:text-white pb-2 border-b border-gray-900 dark:border-gray-200">Your goal</h3>
                <Markdown className="pt-3 text-[16px] leading-relaxed prose max-w-none dark:prose-invert prose-p:m-0 text-gray-900 dark:text-gray-100">{lesson.goal}</Markdown>
            </section>
        )}

        {lesson.content && (
            <Markdown className="prose prose-sm md:prose-base max-w-none dark:prose-invert text-gray-700 dark:text-gray-300">{lesson.content}</Markdown>
        )}

        {lesson.commonMistakes && (
            <details className="group mt-8 border-t border-gray-900 dark:border-gray-200">
                <summary className="flex cursor-pointer list-none items-center gap-2 py-3 text-[13px] font-semibold uppercase tracking-[0.08em] text-gray-900 dark:text-white">
                    Stuck? Common mistakes
                    <span className="ml-auto font-mono text-xs font-normal normal-case tracking-normal text-gray-500 group-open:hidden">show</span>
                    <span className="ml-auto font-mono text-xs font-normal normal-case tracking-normal text-gray-500 hidden group-open:inline">hide</span>
                </summary>
                <Markdown className="text-sm prose prose-sm max-w-none dark:prose-invert pb-4 text-gray-700 dark:text-gray-300">{lesson.commonMistakes}</Markdown>
            </details>
        )}
    </div>
);
