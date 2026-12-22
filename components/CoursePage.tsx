import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Lock } from 'lucide-react';
import type { Assignment, Lesson, Module, Submission } from '../types';
import { COURSES, resolveCourseModuleIds, getCourseProgress, isCourseUnlocked } from '../data/coursesData';
import { AssignDialog } from './AssignDialog';
import { assignmentPoints } from '../services/assignmentsService';
import { dueLabel } from '../utils/assignmentDisplay';
import { EmptyState, Page, ProgressBar, kindColor } from './ui';

interface CoursePageProps {
    courseId: string;
    modules: Module[];
    completedLessons: Set<string>;
    onBackToCatalog: () => void;
    // Teacher-only: each lesson row gets an "Assign" button.
    teacherId?: string;
    unlockedCourseIds?: string[] | null;
    /** Teachers bypass the locked / module-progression checks. */
    isTeacher?: boolean;
    /** Student: their class assignments and own submissions. */
    assignments?: Assignment[];
    submissions?: Map<string, Submission>;
    /** Student: modules their teacher has locked for the class. */
    lockedModuleIds?: string[];
}

const LESSON_KIND: Record<string, string> = { learn: 'Read', quiz: 'Quiz', project: 'Project' };
const kindOf = (l: Lesson) => LESSON_KIND[l.type ?? ''] ?? 'Code';

/**
 * A course as a list of modules, each a checklist of lessons with what's done,
 * what's next and what's assigned, as one table.
 */
export const CoursePage: React.FC<CoursePageProps> = ({
    courseId, modules, completedLessons, onBackToCatalog, teacherId, unlockedCourseIds, isTeacher = false, assignments = [], submissions = new Map(), lockedModuleIds = [],
}) => {
    const course = COURSES.find(c => c.id === courseId);
    const [assignTarget, setAssignTarget] = useState<{ moduleId: string; lessonId: string; lessonTitle: string } | null>(null);
    const [recentlyAssigned, setRecentlyAssigned] = useState<Set<string>>(new Set());
    const [openOverride, setOpenOverride] = useState<Record<string, boolean>>({});

    const { courseModules, progress, unlocked } = useMemo(() => {
        const allIds = modules.map(m => m.id);
        const byId = new Map(modules.map(m => [m.id, m] as const));
        const courseMods = resolveCourseModuleIds(courseId, allIds).map(id => byId.get(id)).filter((m): m is Module => !!m);
        return {
            courseModules: courseMods,
            progress: getCourseProgress(courseId, allIds, byId, completedLessons),
            unlocked: course ? (isTeacher || isCourseUnlocked(course, allIds, byId, completedLessons, unlockedCourseIds)) : false,
        };
    }, [courseId, modules, completedLessons, course, isTeacher, unlockedCourseIds]);

    // The first lesson not done yet is "up next".
    const next = useMemo(() => {
        for (const m of courseModules) {
            const l = m.lessons.find(x => !completedLessons.has(x.id));
            if (l) return { module: m, lesson: l };
        }
        return null;
    }, [courseModules, completedLessons]);

    const assignedByLesson = useMemo(() => new Map(
        assignments.filter(a => (a.kind ?? 'lesson') === 'lesson' && a.lessonId).map(a => [a.lessonId!, a] as const),
    ), [assignments]);
    const assignedHere = courseModules.flatMap(m => m.lessons).map(l => assignedByLesson.get(l.id)).filter((a): a is Assignment => !!a);

    if (!course) {
        return <Page><EmptyState title="Course not found" action={<button onClick={onBackToCatalog} className="font-semibold text-cyan-700">All courses</button>} /></Page>;
    }

    const teacherLocked = (index: number) => !isTeacher && lockedModuleIds.includes(courseModules[index].id);
    const isModuleLocked = (index: number) => {
        // A module opens once the previous module's final lesson is done, unless
        // the teacher has locked it for the class. Teachers see everything.
        if (isTeacher) return false;
        if (teacherLocked(index)) return true;
        if (index === 0) return false;
        const prev = courseModules[index - 1];
        return prev.lessons.length > 0 && !completedLessons.has(prev.lessons[prev.lessons.length - 1].id);
    };

    return (
        <Page width="wide">
            <header className="mb-6 min-h-[3rem] pb-3 flex flex-wrap items-center gap-x-2 gap-y-2 border-b border-gray-200 dark:border-gray-800 text-[0.9375rem]">
                <button onClick={onBackToCatalog} className="no-hover text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white">Courses</button>
                <span className="text-gray-300 dark:text-gray-700" aria-hidden="true">/</span>
                <h1 className="font-semibold text-gray-900 dark:text-white truncate min-w-0">{course.title}</h1>
                {unlocked && !course.comingSoon && progress.total > 0 && (
                    <span className="ml-2 flex items-center gap-2">
                        <ProgressBar value={progress.completed} max={progress.total} className="w-28 !h-1" label="Course progress" />
                        <span className="font-mono text-xs text-gray-500">{progress.completed}/{progress.total}</span>
                    </span>
                )}
                <span className="flex-1" />
                {unlocked && next && !isTeacher && (
                    <Link to={`/lessons/${next.module.id}/${next.lesson.id}`} className="no-hover inline-flex items-center h-9 px-4 rounded-md bg-green-600 hover:bg-green-500 text-white text-sm font-semibold">
                        {progress.completed > 0 ? 'Continue' : 'Start'}: {next.lesson.title}
                    </Link>
                )}
                {unlocked && !isTeacher && progress.total > 0 && progress.completed === progress.total && (
                    <Link to={`/certificate/${course.id}`} className="no-hover inline-flex items-center h-9 px-4 rounded-md bg-green-600 hover:bg-green-500 text-white text-sm font-semibold">Get your certificate</Link>
                )}
            </header>
            {course.description && <p className="-mt-2 mb-6 max-w-3xl text-gray-600 dark:text-gray-400">{course.description}</p>}

            {!unlocked && (
                <EmptyState icon={<Lock className="w-5 h-5" />} title="This course is locked" description={<>Finish <span className="font-semibold">{COURSES.find(c => c.id === course.prerequisiteCourseId)?.title}</span> to unlock it.</>} />
            )}
            {unlocked && course.comingSoon && (
                <EmptyState icon={<BookOpen className="w-5 h-5" />} title="Lessons coming soon" description="We're writing this course now. Check back later." />
            )}

            {unlocked && !course.comingSoon && courseModules.length > 0 && (
                <div className={assignedHere.length > 0 ? 'grid lg:grid-cols-[minmax(0,1fr)_340px] gap-8 items-start' : ''}>
                    <div className="min-w-0 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden">
                        <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_6rem_7rem] sm:grid-cols-[3.5rem_minmax(0,1fr)_6rem_9rem_auto] items-center pl-[2.95rem] pr-4 h-9 text-xs text-gray-500 border-b border-gray-200 dark:border-gray-800">
                            <span>#</span><span>Lesson</span><span>Type</span><span>Status</span>{teacherId && <span className="hidden sm:block w-16" />}
                        </div>
                        {courseModules.map((module, index) => {
                            const locked = isModuleLocked(index);
                            const done = module.lessons.filter(l => completedLessons.has(l.id)).length;
                            const containsNext = next?.module.id === module.id;
                            const open = !locked && (openOverride[module.id] ?? (containsNext || (isTeacher && index === 0)));
                            const n = String(index + 1).padStart(2, '0');
                            return (
                                <section key={module.id} className="border-b last:border-b-0 border-gray-200 dark:border-gray-800">
                                    <button
                                        onClick={() => !locked && setOpenOverride(prev => ({ ...prev, [module.id]: !open }))}
                                        disabled={locked}
                                        aria-expanded={open}
                                        className="no-hover w-full flex items-center gap-4 px-4 h-14 text-left disabled:cursor-not-allowed bg-gray-100 dark:bg-gray-800/70 hover:bg-gray-200/70 dark:hover:bg-gray-800"
                                    >
                                        <span className="w-10 font-mono text-sm text-green-600 dark:text-green-500">{n}</span>
                                        <span className={`flex-1 min-w-0 truncate font-display text-[0.95rem] font-medium tracking-tight ${locked ? 'text-gray-400 dark:text-gray-600' : 'text-gray-900 dark:text-white'}`}>{module.title}<span className="ml-2 font-sans text-xs font-normal text-gray-500">{module.lessons.length} lessons</span></span>
                                        {locked ? (
                                            <span className="font-mono text-xs text-gray-500">{teacherLocked(index) ? 'locked by teacher' : 'locked'}</span>
                                        ) : (
                                            <>
                                                <span className="hidden sm:block w-28 h-1 rounded-full bg-gray-200 dark:bg-gray-800">
                                                    <span className={`block h-1 rounded-full ${containsNext ? 'bg-green-600' : 'bg-gray-800 dark:bg-gray-200'}`} style={{ width: `${module.lessons.length ? Math.round(done / module.lessons.length * 100) : 0}%` }} />
                                                </span>
                                                <span className="w-12 text-right font-mono text-xs text-gray-500">{done}/{module.lessons.length}</span>
                                                <span className="w-4 font-mono text-xs text-gray-400" aria-hidden="true">{open ? '−' : '+'}</span>
                                            </>
                                        )}
                                    </button>
                                    {open && (
                                        <ol className="ml-[1.9rem] border-l border-gray-300 dark:border-gray-700">
                                            {module.lessons.map((lesson, li) => {
                                                const isDone = completedLessons.has(lesson.id);
                                                const isNext = next?.lesson.id === lesson.id;
                                                const a = assignedByLesson.get(lesson.id);
                                                const sub = a ? submissions.get(a.id) : undefined;
                                                const status = a && !isTeacher
                                                    ? (typeof sub?.score === 'number'
                                                        ? { text: `graded ${sub.score}/${assignmentPoints(a)}`, cls: 'text-green-600 dark:text-green-400' }
                                                        : sub && sub.submittedAt > 0
                                                            ? { text: 'submitted', cls: 'text-gray-600 dark:text-gray-300' }
                                                            : { text: `due ${dueLabel(a.dueAt).text.toLowerCase().replace(/^due /, '')}`, cls: dueLabel(a.dueAt).tone === 'danger' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400' })
                                                    : isDone ? { text: 'done', cls: 'text-green-600 dark:text-green-400' }
                                                    : isNext ? { text: 'next', cls: 'text-green-600 dark:text-green-400' }
                                                    : { text: '', cls: '' };
                                                return (
                                                    <li key={lesson.id} className={`grid grid-cols-[3.5rem_minmax(0,1fr)_6rem_7rem] sm:grid-cols-[3.5rem_minmax(0,1fr)_6rem_9rem_auto] items-center pl-4 pr-4 h-10 border-t border-gray-100 dark:border-gray-800/80 text-sm ${isNext ? 'bg-green-600/[0.06]' : ''}`}>
                                                        <span className="font-mono text-xs text-gray-400"><span className="text-gray-400 dark:text-gray-600 mr-1.5" aria-hidden="true">{li === module.lessons.length - 1 ? '└' : '├'}</span>{index + 1}.{li + 1}</span>
                                                        <Link to={`/lessons/${module.id}/${lesson.id}`} className={`no-hover truncate hover:underline underline-offset-2 ${isNext ? 'font-semibold text-gray-900 dark:text-white' : isDone ? 'text-gray-500 dark:text-gray-400' : 'text-gray-800 dark:text-gray-200'}`}>
                                                            {lesson.title}
                                                        </Link>
                                                        <span className={`font-mono text-xs lowercase ${kindColor(kindOf(lesson))}`}>{kindOf(lesson)}</span>
                                                        <span className={`font-mono text-xs truncate ${status.cls}`}>{status.text}</span>
                                                        {teacherId && (
                                                            <button
                                                                onClick={() => setAssignTarget({ moduleId: module.id, lessonId: lesson.id, lessonTitle: lesson.title })}
                                                                className={`no-hover hidden sm:block w-16 text-right text-sm ${recentlyAssigned.has(lesson.id) ? 'text-green-600 dark:text-green-400' : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'}`}
                                                            >
                                                                {recentlyAssigned.has(lesson.id) ? 'assigned' : 'Assign'}
                                                            </button>
                                                        )}
                                                    </li>
                                                );
                                            })}
                                        </ol>
                                    )}
                                </section>
                            );
                        })}
                    </div>

                    {assignedHere.length > 0 && !isTeacher && (
                        <aside>
                            <div className="rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
                                <h2 className="px-4 h-10 flex items-center text-sm font-semibold text-gray-900 dark:text-white border-b border-gray-200 dark:border-gray-800">Assigned in this course</h2>
                                <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                                    {assignedHere.map(a => {
                                        const sub = submissions.get(a.id);
                                        const due = dueLabel(a.dueAt);
                                        return (
                                            <li key={a.id} className="px-4 py-2.5">
                                                <Link to={`/lessons/${a.moduleId}/${a.lessonId}`} className="no-hover text-sm text-gray-900 dark:text-white hover:underline">{a.lessonTitle}</Link>
                                                <div className={`font-mono text-xs ${typeof sub?.score === 'number' ? 'text-green-700 dark:text-green-400' : due.tone === 'danger' ? 'text-red-700 dark:text-red-400' : 'text-gray-600 dark:text-gray-400'}`}>
                                                    {typeof sub?.score === 'number' ? `Graded · ${sub.score} / ${assignmentPoints(a)}` : sub && sub.submittedAt > 0 ? 'Submitted' : `${due.text} · ${assignmentPoints(a)} pts`}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        </aside>
                    )}
                </div>
            )}

            {assignTarget && teacherId && (
                <AssignDialog
                    teacherId={teacherId}
                    target={{ kind: 'lesson', courseId, courseTitle: course.title, moduleId: assignTarget.moduleId, lessonId: assignTarget.lessonId, lessonTitle: assignTarget.lessonTitle }}
                    onClose={() => setAssignTarget(null)}
                    onAssigned={() => {
                        const lessonId = assignTarget.lessonId;
                        setRecentlyAssigned(prev => new Set(prev).add(lessonId));
                    }}
                />
            )}
        </Page>
    );
};
