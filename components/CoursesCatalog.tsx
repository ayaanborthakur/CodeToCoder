import React, { useMemo } from 'react';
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
 * Every course in order, as cards: what it covers, how far along you are,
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
            <div className="rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                    <thead>
                        <tr className="text-left text-gray-500 border-b border-gray-200 dark:border-gray-800">
                            <th className="px-4 py-3 font-medium w-12">#</th>
                            <th className="py-3 font-medium">Course</th>
                            <th className="py-3 font-medium hidden md:table-cell">Covers</th>
                            <th className="px-4 py-3 font-medium w-56">{isTeacher ? 'Size' : 'Progress'}</th>
                            <th className="px-4 py-3 w-40" />
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(({ course, progress, unlocked, moduleCount, complete, open }, i) => {
                            const pct = progress.total ? Math.round(progress.fraction * 100) : 0;
                            const started = progress.completed > 0;
                            const prereq = COURSES.find(c => c.id === course.prerequisiteCourseId)?.title;
                            const ready = open && !course.comingSoon && progress.total > 0;
                            return (
                                <tr key={course.id} className={`border-t first:border-t-0 border-gray-200 dark:border-gray-800 ${ready ? 'bg-gray-100 dark:bg-gray-800/70' : ''}`}>
                                    <td className={`px-4 py-4 font-mono ${ready ? 'text-amber-600 dark:text-amber-500' : 'text-amber-600/50 dark:text-amber-500/40'}`}>{String(i + 1).padStart(2, '0')}</td>
                                    <td className="py-4 pr-4">
                                        <span className={`font-display text-[0.95rem] font-medium tracking-tight ${ready ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>{course.title}</span>
                                    </td>
                                    <td className="py-4 pr-4 text-gray-600 dark:text-gray-400 hidden md:table-cell">{course.description}</td>
                                    <td className="px-4 py-4">
                                        {course.comingSoon || (unlocked && progress.total === 0) ? (
                                            <span className="font-mono text-xs text-gray-500">{course.comingSoon ? 'coming soon' : 'lessons on the way'}</span>
                                        ) : !unlocked ? (
                                            <span className="text-xs text-gray-500">Finish {prereq} first</span>
                                        ) : isTeacher ? (
                                            <span className="font-mono text-xs text-gray-500 whitespace-nowrap">{moduleCount} modules · {progress.total} lessons</span>
                                        ) : (
                                            <span className="flex items-center gap-3">
                                                <span className="flex-1 h-1 rounded-full bg-gray-200 dark:bg-gray-800">
                                                    <span className={`block h-1 rounded-full ${complete ? 'bg-gray-800 dark:bg-gray-200' : 'bg-amber-500'}`} style={{ width: `${pct}%` }} />
                                                </span>
                                                <span className="font-mono text-xs text-gray-500 w-9 text-right">{pct}%</span>
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 py-4 text-right">
                                        {ready && (
                                            <button onClick={() => onSelectCourse(course.id)}
                                                className={`no-hover h-8 px-3 rounded-md text-sm font-medium ${!isTeacher && !complete && i === rows.findIndex(r => r.open && !r.complete && r.progress.total > 0)
                                                    ? 'bg-amber-500 hover:bg-amber-400 text-[#1A1206] font-semibold'
                                                    : 'border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800'}`}>
                                                {complete && !isTeacher ? 'Review' : isTeacher ? 'Preview' : started ? 'Continue' : 'Start'}
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </Page>
    );
};
