import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Module } from '../types';
import { COURSES, getCourseProgress, isCourseUnlocked, resolveCourseModuleIds } from '../data/coursesData';
import { Page, PageHeader } from './ui';

interface CoursesCatalogProps {
    modules: Module[];
    completedLessons: Set<string>;
    onSelectCourse: (courseId: string) => void;
    unlockedCourseIds?: string[] | null;
    /** Teachers bypass all locks and can browse every course. */
    isTeacher?: boolean;
}

/**
 * Every course in order, as a ruled list: what it covers, how far along you are,
 * and whether it's open yet.
 */
export const CoursesCatalog: React.FC<CoursesCatalogProps> = ({ modules, completedLessons, onSelectCourse, unlockedCourseIds, isTeacher = false }) => {
    const rows = useMemo(() => {
        const ids = modules.map(m => m.id);
        const byId = new Map(modules.map(m => [m.id, m] as const));
        return COURSES.map(course => {
            const progress = getCourseProgress(course.id, ids, byId, completedLessons);
            const unlocked = isTeacher || isCourseUnlocked(course, ids, byId, completedLessons, unlockedCourseIds);
            const moduleCount = course.comingSoon ? 0 : resolveCourseModuleIds(course.id, ids).filter(id => byId.has(id)).length;
            const complete = progress.total > 0 && progress.completed === progress.total;
            return { course, progress, unlocked, moduleCount, complete, open: isTeacher || (unlocked && !course.comingSoon) };
        });
    }, [modules, completedLessons, unlockedCourseIds, isTeacher]);

    const done = rows.reduce((n, r) => n + r.progress.completed, 0);
    const total = rows.reduce((n, r) => n + r.progress.total, 0);

    return (
        <Page width="wide">
            <PageHeader
                title={isTeacher ? 'Curriculum' : 'Courses'}
                description={isTeacher
                    ? 'Every course your students can take. Open one to preview lessons and assign them.'
                    : `Take them in order: each course opens when you finish most of the one before.${total ? ` You've done ${done} of ${total} lessons.` : ''}`}
            />
            <ol>
                {rows.map(({ course, progress, unlocked, moduleCount, complete, open }, i) => {
                    const pct = progress.total ? Math.round(progress.fraction * 100) : 0;
                    const started = progress.completed > 0;
                    const prereq = COURSES.find(c => c.id === course.prerequisiteCourseId)?.title;
                    const soon = course.comingSoon || (unlocked && progress.total === 0);
                    const action = complete && !isTeacher ? 'Review' : isTeacher ? 'Preview and assign' : started ? 'Continue' : 'Start';
                    return (
                        <li key={course.id} className="border-b border-gray-200 dark:border-gray-800">
                            <button
                                onClick={() => open && onSelectCourse(course.id)}
                                disabled={!open}
                                className={`no-hover group w-full text-left grid grid-cols-[3rem_1fr] sm:grid-cols-[3rem_1fr_14rem_11rem] gap-x-4 gap-y-2 items-center py-5 ${open ? 'hover:bg-gray-50 dark:hover:bg-gray-900' : 'cursor-not-allowed'}`}
                            >
                                <span className="font-mono text-sm text-gray-500 dark:text-gray-400 self-start pt-1">{String(i + 1).padStart(2, '0')}</span>
                                <span className="min-w-0">
                                    <span className={`block text-lg font-semibold ${open && !soon ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>{course.title}</span>
                                    <span className="block text-[15px] text-gray-600 dark:text-gray-400">{course.description}</span>
                                </span>
                                <span className="col-start-2 sm:col-start-auto font-mono text-[13px] text-gray-600 dark:text-gray-400">
                                    {soon ? (
                                        <span className="ink-mark text-gray-900 dark:text-white">{course.comingSoon ? 'coming soon' : 'lessons on the way'}</span>
                                    ) : !unlocked ? (
                                        <>locked · finish {prereq} first</>
                                    ) : (
                                        <>
                                            <span className="block mb-1.5">{isTeacher ? `${moduleCount} modules · ${progress.total} lessons` : `${progress.completed} / ${progress.total} lessons · ${pct}%`}</span>
                                            {!isTeacher && <span className="block h-1 bg-gray-200 dark:bg-gray-800"><span className="block h-1 bg-gray-900 dark:bg-white" style={{ width: `${pct}%` }} /></span>}
                                        </>
                                    )}
                                </span>
                                <span className="col-start-2 sm:col-start-auto sm:text-right text-[15px]">
                                    {open && !soon && (
                                        <span className="inline-flex items-center gap-1.5 font-medium text-gray-900 dark:text-white group-hover:underline underline-offset-4">
                                            {action}<ArrowRight className="w-4 h-4" aria-hidden="true" />
                                        </span>
                                    )}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ol>
        </Page>
    );
};
