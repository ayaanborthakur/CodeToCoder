import React, { useMemo, useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import type { Assignment, DailyChallenge, Module, PlaygroundFile, PracticeItem, Submission } from '../types';
import type { TeacherClassData } from '../hooks/useTeacherClasses';
import { TeacherHome } from './TeacherHome';
import { DailyChallengesWidget } from './DailyChallengesWidget';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import { ReviewTab } from './ReviewTab';
import { useAuth } from '../contexts/AuthContext';
import { getDueReviews } from '../services/learningService';
import { COURSES, getCourseProgress } from '../data/coursesData';
import { assignmentPoints } from '../services/assignmentsService';
import { assignmentOpenPath, assignmentTitle, dueLabel } from '../utils/assignmentDisplay';
import { Page, PageHeader } from './ui';

interface HomePageProps {
    modules: Module[];
    onNavigate: (view: 'home' | 'classroom' | 'playground' | 'practice' | 'mission' | 'about' | 'profile' | 'marketplace' | 'leaderboard' | 'reference') => void;
    onSelectLesson: (moduleId: string, lessonId: string) => void;
    completedLessons: Set<string>;
    completedPracticeItems: Set<string>;
    practiceItems: PracticeItem[];
    playgroundFiles: PlaygroundFile[];
    mostRecentPlaygroundFile: PlaygroundFile | null;
    onPlaygroundResume: (fileId: string) => void;
    currentStreak?: number;
    dailyChallenges?: DailyChallenge[];
    onClaimChallengeReward?: (challengeId: string) => void;
    /** Student: their class assignments and own submissions. */
    assignments: Assignment[];
    submissions: Map<string, Submission>;
    /** Teacher: their classes with assignments and submissions. */
    teacherClasses: TeacherClassData[];
    starBalance?: number;
    /** Student: their class's name, for the Due panel title. */
    className?: string;
}

type HomeView = 'home' | 'stats' | 'review';

/** The first lesson not yet done, in course order. */
const nextLessonOf = (modules: Module[], done: Set<string>) => {
    for (const module of modules) {
        const index = module.lessons.findIndex(l => !done.has(l.id));
        if (index !== -1) return { module, lesson: module.lessons[index], index, started: done.size > 0 };
    }
    return null;
};

export const HomePage: React.FC<HomePageProps> = (props) => {
    const { user } = useAuth();
    const [searchParams] = useSearchParams();
    const viewParam = searchParams.get('view');
    const view: HomeView = viewParam === 'stats' || viewParam === 'review' ? viewParam : 'home';

    // Local dev only: /dashboard?preview=student shows a teacher the student Today page.
    const isTeacher = user?.role === 'teacher' && !(import.meta.env.DEV && searchParams.get('preview') === 'student');

    return (
        <Page width="wide">
            <Helmet><title>{view === 'stats' ? 'My stats' : view === 'review' ? 'Review' : 'Today'}</title></Helmet>
            {view === 'stats' && <><PageHeader title="My stats" /><AnalyticsDashboard /></>}
            {view === 'review' && <><PageHeader title="Review" description="Lessons worth another look, based on your quiz answers." /><ReviewTab onSelectLesson={props.onSelectLesson} /></>}
            {view === 'home' && (isTeacher
                ? <><TeacherHome teacherClasses={props.teacherClasses} /></>
                : <StudentHome {...props} />)}
        </Page>
    );
};


// ─── Student ─────────────────────────────────────────────────────────────────

/** A bordered panel with a title row, the Workbench building block. */
const Panel: React.FC<{ title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }> = ({ title, action, children, className = '' }) => (
    <section className={`rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 ${className}`}>
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-gray-200 dark:border-gray-800">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white">{title}</h2>
            {action && <span className="text-sm">{action}</span>}
        </div>
        {children}
    </section>
);

const StudentHome: React.FC<HomePageProps> = ({
    modules, onSelectLesson, completedLessons, completedPracticeItems, mostRecentPlaygroundFile, onPlaygroundResume,
    currentStreak = 0, dailyChallenges = [], onClaimChallengeReward, assignments, submissions, starBalance, className,
}) => {
    const { user } = useAuth();
    const [dueReviews, setDueReviews] = useState(0);
    const next = useMemo(() => nextLessonOf(modules, completedLessons), [modules, completedLessons]);

    useEffect(() => {
        // Cached for 5 minutes: the count rarely changes between visits.
        if (!user) return;
        const key = `dueReviewsCount:${user.id}`;
        try {
            const cached = JSON.parse(sessionStorage.getItem(key) || 'null') as { count: number; at: number } | null;
            if (cached && Date.now() - cached.at < 5 * 60 * 1000) { setDueReviews(cached.count); return; }
        } catch { /* storage unavailable: fetch instead */ }
        let cancelled = false;
        getDueReviews(user.id)
            .then(r => {
                if (cancelled) return;
                setDueReviews(r.length);
                try { sessionStorage.setItem(key, JSON.stringify({ count: r.length, at: Date.now() })); } catch { /* ignore */ }
            })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [user]);

    // The course the next lesson belongs to: Python Basics is every module no other course claims.
    const course = useMemo(() => {
        const claimed = new Set(COURSES.flatMap(c => c.moduleIds));
        const ids = modules.map(m => m.id);
        const byId = new Map(modules.map(m => [m.id, m] as const));
        const target = COURSES.find(c => !c.comingSoon && (c.moduleIds.length
            ? c.moduleIds.includes(next?.module.id ?? '')
            : !claimed.has(next?.module.id ?? ''))) ?? COURSES[0];
        const list = target.moduleIds.length ? modules.filter(m => target.moduleIds.includes(m.id)) : modules.filter(m => !claimed.has(m.id));
        return { course: target, list, progress: getCourseProgress(target.id, ids, byId, completedLessons) };
    }, [modules, completedLessons, next]);

    const todo = useMemo(() => assignments
        .filter(a => {
            const sub = submissions.get(a.id);
            const finished = a.kind === 'practice'
                ? !!a.practiceItem && (completedPracticeItems.has(a.practiceItem.id) || completedPracticeItems.has(`assignment:${a.id}:${a.practiceItem.id}`))
                : !!a.lessonId && completedLessons.has(a.lessonId);
            return !finished && !(sub && sub.submittedAt > 0);
        })
        .sort((a, b) => (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity)), [assignments, submissions, completedLessons, completedPracticeItems]);

    const feedback = useMemo(() => [...submissions.values()]
        .filter(s => s.status === 'graded' && typeof s.score === 'number')
        .sort((a, b) => (b.gradedAt ?? 0) - (a.gradedAt ?? 0))
        .slice(0, 2), [submissions]);

    const dueThisWeek = todo.filter(a => a.dueAt && a.dueAt - Date.now() < 7 * 864e5).length;
    // Counters in the GitHub style: a label, then the number. No sentences.
    const stat = (label: string, value: React.ReactNode, to?: string, tint = 'text-gray-900 dark:text-white') => {
        const body = <><span className="text-gray-500 dark:text-gray-400">{label}</span> <span className={`font-mono ${tint}`}>{value}</span></>;
        return to ? <Link to={to} className="no-hover hover:underline underline-offset-2">{body}</Link> : <span>{body}</span>;
    };

    return (
        <div className="space-y-6">
            <header className="min-h-[3rem] pb-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-gray-200 dark:border-gray-800 text-[0.9375rem]">
                <h1 className="font-semibold text-gray-900 dark:text-white">Today</h1>
                <span className="font-mono text-xs text-gray-500">{new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                <span className="hidden sm:block w-px h-4 bg-gray-200 dark:bg-gray-800" aria-hidden="true" />
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                    {stat(course.course.title, `${course.progress.completed}/${course.progress.total}`)}
                    {currentStreak > 0 && stat('Streak', `${currentStreak}d`, undefined, 'text-syn-orange')}
                    {user?.classId && stat('Due this week', dueThisWeek)}
                    {starBalance !== undefined && starBalance > 0 && stat('Stars', starBalance, '/marketplace', 'text-amber-600 dark:text-amber-400')}
                    {dueReviews > 0 && stat('Review', dueReviews, '/dashboard?view=review', 'text-syn-purple')}
                </div>
                <span className="flex-1" />
                {next && (
                    <button onClick={() => onSelectLesson(next.module.id, next.lesson.id)}
                        className="no-hover inline-flex items-center justify-center h-9 px-4 rounded-md bg-green-600 hover:bg-green-500 text-white text-sm font-semibold w-full sm:w-auto max-w-full">
                        <span className="truncate">{next.started ? `Resume: ${next.lesson.title}` : 'Start lesson 1'}</span>
                    </button>
                )}
            </header>

            <div className="flex flex-wrap gap-6 items-start">
                <Panel title={course.course.title} action={<Link to="/lessons">All courses</Link>} className="flex-[2_1_30rem] min-w-0 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-sm">
                            <thead>
                                <tr className="text-left text-gray-500">
                                    <th className="px-4 py-2.5 font-medium">Module</th>
                                    <th className="py-2.5 font-medium">Lessons</th>
                                    <th className="px-4 py-2.5 font-medium w-44">Progress</th>
                                </tr>
                            </thead>
                            <tbody>
                                {course.list.map((m, i) => {
                                    const done = m.lessons.filter(l => completedLessons.has(l.id)).length;
                                    const current = next?.module.id === m.id;
                                    const pct = m.lessons.length ? Math.round(done / m.lessons.length * 100) : 0;
                                    const first = m.lessons.find(l => !completedLessons.has(l.id)) ?? m.lessons[0];
                                    return (
                                        <tr key={m.id} className={`border-t border-gray-100 dark:border-gray-800/80 ${current ? 'bg-gray-50 dark:bg-gray-800/60' : ''}`}>
                                            <td className="px-4 py-2.5">
                                                <button onClick={() => first && onSelectLesson(m.id, first.id)} className={`no-hover text-left hover:underline underline-offset-2 ${current ? 'font-semibold text-gray-900 dark:text-white' : done === m.lessons.length ? 'text-gray-900 dark:text-gray-200' : 'text-gray-600 dark:text-gray-400'}`}>
                                                    <span className="font-mono text-gray-400 mr-3">{String(i + 1).padStart(2, '0')}</span>{m.title}
                                                </button>
                                            </td>
                                            <td className="font-mono text-gray-500 dark:text-gray-400">{done} / {m.lessons.length}</td>
                                            <td className="px-4">
                                                <div className="h-1 rounded-full bg-gray-200 dark:bg-gray-800">
                                                    <div className={`h-1 rounded-full ${current ? 'bg-green-600' : 'bg-gray-800 dark:bg-gray-200'}`} style={{ width: `${pct}%` }} />
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </Panel>

                <div className="flex-[1_1_18rem] min-w-0 space-y-6">
                    {user?.classId && (
                        <Panel title={className ? `Due · ${className}` : 'Due'} action={<Link to="/classroom">Class</Link>}>
                            {todo.length === 0 ? (
                                <p className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">You're all caught up.</p>
                            ) : (
                                <ul>
                                    {todo.slice(0, 5).map(a => {
                                        const due = dueLabel(a.dueAt);
                                        return (
                                            <li key={a.id} className="border-t first:border-t-0 border-gray-100 dark:border-gray-800/80">
                                                <Link to={assignmentOpenPath(a)} className="no-hover flex justify-between gap-3 px-4 py-3 text-sm text-gray-900 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                                                    <span className="truncate">{assignmentTitle(a)}</span>
                                                    <span className={`font-mono text-xs flex-shrink-0 ${due.tone === 'danger' ? 'text-red-600 dark:text-red-400' : due.tone === 'warning' ? 'text-amber-600 dark:text-amber-400' : 'text-gray-500'}`}>{due.text}</span>
                                                </Link>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </Panel>
                    )}

                    {dailyChallenges.length > 0 && (
                        <DailyChallengesWidget challenges={dailyChallenges} onClaimReward={onClaimChallengeReward || (() => {})} />
                    )}

                    {feedback.length > 0 && (
                        <Panel title="Latest feedback">
                            <ul className="px-4 py-3 space-y-3">
                                {feedback.map(s => {
                                    const a = assignments.find(x => x.id === s.assignmentId);
                                    return (
                                        <li key={s.id} className="text-sm">
                                            {s.feedback && <p className="text-gray-700 dark:text-gray-300">"{s.feedback}"</p>}
                                            <p className="mt-1 text-xs text-gray-500">{a ? assignmentTitle(a) : 'Assignment'} · {s.score}{a ? ` / ${assignmentPoints(a)}` : ''}</p>
                                        </li>
                                    );
                                })}
                            </ul>
                        </Panel>
                    )}

                    {mostRecentPlaygroundFile && (
                        <Panel title="Playground" action={<Link to="/playground">All files</Link>}>
                            <button onClick={() => onPlaygroundResume(mostRecentPlaygroundFile.id)} className="no-hover w-full text-left px-4 py-3 text-sm hover:bg-gray-50 dark:hover:bg-gray-800/50">
                                <span className="block font-mono text-gray-900 dark:text-white truncate">{mostRecentPlaygroundFile.name}</span>
                                <span className="block text-xs text-gray-500">Edited {new Date(mostRecentPlaygroundFile.lastModified).toLocaleDateString()}</span>
                            </button>
                        </Panel>
                    )}
                </div>
            </div>
        </div>
    );
};

// ─── Teacher ─────────────────────────────────────────────────────────────────

