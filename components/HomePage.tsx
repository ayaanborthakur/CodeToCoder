import React, { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowRight, BarChart3, Repeat } from 'lucide-react';
import type { Assignment, DailyChallenge, Module, PlaygroundFile, PracticeItem, Submission } from '../types';
import type { TeacherClassData } from '../hooks/useTeacherClasses';
import { TeacherHome } from './TeacherHome';
import { DailyChallengesWidget } from './DailyChallengesWidget';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import { ReviewTab } from './ReviewTab';
import { useAuth } from '../contexts/AuthContext';
import { getDueReviews } from '../services/learningService';
import { COURSES, getCourseProgress, isCourseUnlocked } from '../data/coursesData';
import { assignmentPoints } from '../services/assignmentsService';
import { assignmentOpenPath, assignmentTitle, dueLabel } from '../utils/assignmentDisplay';
import { Button, Page, PageHeader } from './ui';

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
}

type HomeView = 'home' | 'stats' | 'review';

const greeting = () => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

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
    const [view, setView] = useState<HomeView>('home');
    const [dueReviews, setDueReviews] = useState(0);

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

    const firstName = user?.name?.split(' ')[0] ?? 'there';
    const isTeacher = user?.role === 'teacher';

    return (
        <Page width="wide">
            <Helmet><title>Home</title></Helmet>
            {view === 'home' ? (
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 mb-8 text-sm">
                    <p className="font-mono text-gray-500 dark:text-gray-400">
                        {greeting()}, {firstName} · {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
                    </p>
                    {!isTeacher && (
                        <p className="flex gap-5">
                            <button className="no-hover text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:underline" onClick={() => setView('stats')}>My stats</button>
                            <button className="no-hover text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:underline" onClick={() => setView('review')}>
                                Review{dueReviews > 0 && <span className="ink-mark ml-1.5 font-mono text-xs text-gray-900 dark:text-white">{dueReviews}</span>}
                            </button>
                        </p>
                    )}
                </div>
            ) : <PageHeader
                title={view === 'stats' ? 'My stats' : 'Review'}
                description={view === 'home' ? new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) : undefined}
                actions={!isTeacher && (
                    <>
                        {view !== 'home' && <Button size="sm" icon={<ArrowRight className="w-4 h-4 rotate-180" />} onClick={() => setView('home')}>Home</Button>}
                        {view !== 'stats' && <Button size="sm" icon={<BarChart3 className="w-4 h-4" />} onClick={() => setView('stats')}>My stats</Button>}
                        {view !== 'review' && (
                            <Button size="sm" icon={<Repeat className="w-4 h-4" />} onClick={() => setView('review')}>
                                Review{dueReviews > 0 && <span className="ml-1 min-w-[1.25rem] h-5 px-1.5 rounded-full bg-gray-900 text-white dark:bg-white dark:text-gray-900 text-xs font-semibold inline-flex items-center justify-center">{dueReviews}</span>}
                            </Button>
                        )}
                    </>
                )}
            />}

            {view === 'stats' && <AnalyticsDashboard />}
            {view === 'review' && <ReviewTab onSelectLesson={props.onSelectLesson} />}
            {view === 'home' && (isTeacher ? <TeacherHome teacherClasses={props.teacherClasses} /> : <StudentHome {...props} />)}
        </Page>
    );
};


// ─── Student ─────────────────────────────────────────────────────────────────

const StudentHome: React.FC<HomePageProps> = ({
    modules, onSelectLesson, completedLessons, completedPracticeItems, practiceItems, mostRecentPlaygroundFile, onPlaygroundResume,
    currentStreak = 0, dailyChallenges = [], onClaimChallengeReward, assignments, submissions,
}) => {
    const { user } = useAuth();
    const next = useMemo(() => nextLessonOf(modules, completedLessons), [modules, completedLessons]);

    const courses = useMemo(() => {
        const ids = modules.map(m => m.id);
        const byId = new Map(modules.map(m => [m.id, m] as const));
        return COURSES.filter(c => !c.comingSoon).map(c => ({
            course: c,
            progress: getCourseProgress(c.id, ids, byId, completedLessons),
            unlocked: isCourseUnlocked(c, ids, byId, completedLessons, user?.unlockedCourseIds ?? null),
        }));
    }, [modules, completedLessons, user?.unlockedCourseIds]);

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

    const practiceStats = (['quiz', 'problem', 'project'] as const).map(type => {
        const items = practiceItems.filter(p => p.type === type);
        return { type, total: items.length, done: items.filter(p => completedPracticeItems.has(p.id)).length };
    });

    const moduleDone = next ? next.module.lessons.filter(l => completedLessons.has(l.id)).length : 0;
    const hasAside = !!user?.classId || feedback.length > 0 || currentStreak > 0 || dailyChallenges.length > 0;

    const label = 'text-xs font-semibold uppercase tracking-[0.08em] text-gray-900 dark:text-white';
    const rule = 'border-t border-gray-900 dark:border-gray-200';
    const row = 'border-b border-gray-200 dark:border-gray-800';

    return (
        <div className="space-y-12">
            {next ? (
                <section aria-labelledby="continue-title" className="flex flex-wrap items-end justify-between gap-6 pb-8 border-b border-gray-900 dark:border-gray-200">
                    <div className="flex-1 min-w-[16rem]">
                        <p className="font-mono text-sm text-gray-500 dark:text-gray-400">
                            {next.module.title} / <span className="ink-mark text-gray-900 dark:text-white">Lesson {next.index + 1} of {next.module.lessons.length}</span>
                        </p>
                        <h2 id="continue-title" className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900 dark:text-white">
                            {next.started ? 'Pick up where you left off: ' : 'Start here: '}{next.lesson.title}
                        </h2>
                        <p className="mt-3 font-mono text-sm text-gray-600 dark:text-gray-400">{moduleDone} of {next.module.lessons.length} lessons done in this module</p>
                    </div>
                    <button
                        onClick={() => onSelectLesson(next.module.id, next.lesson.id)}
                        className="no-hover inline-flex items-center gap-2.5 min-h-12 px-6 rounded bg-gray-900 hover:bg-gray-700 text-white dark:bg-gray-100 dark:hover:bg-white dark:text-gray-900 text-base font-medium"
                    >
                        {next.started ? 'Continue lesson' : 'Start lesson'} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                </section>
            ) : (
                <p className="pb-8 border-b border-gray-900 dark:border-gray-200 text-lg text-gray-700 dark:text-gray-300">You've finished every lesson. Try a project in Practice.</p>
            )}

            <div className={hasAside ? 'grid lg:grid-cols-[minmax(0,1fr)_340px] gap-x-14 gap-y-12 items-start' : ''}>
                <div className="min-w-0 space-y-12">
                    <section aria-labelledby="courses-title">
                        <div className="flex items-end justify-between gap-3 mb-2">
                            <h2 id="courses-title" className={label}>Your courses</h2>
                            <Link to="/lessons" className="text-sm">See all</Link>
                        </div>
                        <ul className={rule}>
                            {courses.map(({ course, progress, unlocked }) => {
                                const pct = progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0;
                                return (
                                    <li key={course.id} className={`${row} py-4 grid sm:grid-cols-[minmax(0,1fr)_220px] gap-x-6 gap-y-2 items-center`}>
                                        <div className="min-w-0">
                                            {unlocked ? (
                                                <Link to={`/courses/${course.id}`} className="font-medium text-gray-900 dark:text-white hover:underline">{course.title}</Link>
                                            ) : (
                                                <span className="font-medium text-gray-500 dark:text-gray-400">{course.title}</span>
                                            )}
                                            <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                                                {unlocked ? course.description : 'Unlocks when you finish the course before it.'}
                                            </p>
                                        </div>
                                        <div>
                                            <div className="font-mono text-xs text-gray-600 dark:text-gray-400 mb-1.5">
                                                {unlocked ? `${progress.completed} / ${progress.total} lessons` : 'Locked'}
                                            </div>
                                            <div className="h-1 bg-gray-200 dark:bg-gray-800" role="progressbar" aria-label={`${course.title} progress`} aria-valuenow={progress.completed} aria-valuemin={0} aria-valuemax={progress.total}>
                                                <div className="h-1 bg-gray-900 dark:bg-gray-100" style={{ width: `${pct}%` }} />
                                            </div>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>

                    <section aria-labelledby="practice-title">
                        <div className="flex items-end justify-between gap-3 mb-2">
                            <h2 id="practice-title" className={label}>Practice</h2>
                            <Link to="/practice" className="text-sm">Open Practice</Link>
                        </div>
                        <ol className={rule}>
                            {practiceStats.map((p, i) => (
                                <li key={p.type} className={row}>
                                    <Link to="/practice" className="no-hover flex items-baseline gap-4 py-3.5 group">
                                        <span className="font-mono text-xs text-gray-500 dark:text-gray-400 w-6">{String(i + 1).padStart(2, '0')}</span>
                                        <span className="flex-1 text-gray-900 dark:text-white group-hover:underline">{p.type === 'quiz' ? 'Quizzes' : p.type === 'problem' ? 'Coding problems' : 'Mini projects'}</span>
                                        <span className="font-mono text-xs text-gray-500 dark:text-gray-400">{p.done} / {p.total} done</span>
                                    </Link>
                                </li>
                            ))}
                            {mostRecentPlaygroundFile && (
                                <li className={row}>
                                    <button onClick={() => onPlaygroundResume(mostRecentPlaygroundFile.id)} className="no-hover w-full text-left flex items-baseline gap-4 py-3.5 group">
                                        <span className="font-mono text-xs text-gray-500 dark:text-gray-400 w-6">{String(practiceStats.length + 1).padStart(2, '0')}</span>
                                        <span className="flex-1 min-w-0 truncate text-gray-900 dark:text-white group-hover:underline">Playground: {mostRecentPlaygroundFile.name}</span>
                                        <span className="font-mono text-xs text-gray-500 dark:text-gray-400">Edited {new Date(mostRecentPlaygroundFile.lastModified).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                                    </button>
                                </li>
                            )}
                        </ol>
                    </section>
                </div>

                {hasAside && <aside className="space-y-12">
                    {user?.classId && (
                        <section aria-labelledby="todo-title">
                            <div className="flex items-end justify-between gap-3 mb-2">
                                <h2 id="todo-title" className={label}>To do</h2>
                                <Link to="/classroom" className="text-sm">My class</Link>
                            </div>
                            {todo.length === 0 ? (
                                <p className={`${rule} pt-4 text-gray-600 dark:text-gray-400`}>You're all caught up.</p>
                            ) : (
                                <ul className={rule}>
                                    {todo.slice(0, 5).map(a => {
                                        const due = dueLabel(a.dueAt);
                                        const urgent = due.tone === 'danger' || due.tone === 'warning';
                                        return (
                                            <li key={a.id} className={row}>
                                                <Link to={assignmentOpenPath(a)} className="no-hover block py-3.5 group">
                                                    <span className={`font-mono text-xs ${urgent ? 'ink-mark text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>{due.text}</span>
                                                    <span className="block mt-1 font-medium text-gray-900 dark:text-white truncate group-hover:underline">{assignmentTitle(a)}</span>
                                                    <span className="block text-sm text-gray-500 dark:text-gray-400">{assignmentPoints(a)} pts</span>
                                                </Link>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>
                    )}

                    {feedback.length > 0 && (
                        <section aria-labelledby="feedback-title">
                            <h2 id="feedback-title" className={`${label} mb-2`}>Recent feedback</h2>
                            <ul className={rule}>
                                {feedback.map(s => {
                                    const a = assignments.find(x => x.id === s.assignmentId);
                                    return (
                                        <li key={s.id} className={`${row} py-3.5`}>
                                            <div className="font-medium text-gray-900 dark:text-white">{a ? assignmentTitle(a) : 'Assignment'} <span className="font-mono text-sm text-gray-500 dark:text-gray-400">{s.score}{a ? ` / ${assignmentPoints(a)}` : ''}</span></div>
                                            {s.feedback && <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">"{s.feedback}"</p>}
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    )}

                    {currentStreak > 0 && (
                        <section aria-labelledby="streak-title">
                            <h2 id="streak-title" className={`${label} mb-2`}>Streak</h2>
                            <p className={`${rule} pt-4 text-gray-700 dark:text-gray-300`}>
                                <span className="font-mono text-2xl font-medium text-gray-900 dark:text-white">{currentStreak}</span> {currentStreak === 1 ? 'day' : 'days'} in a row. Code a little today to keep it going.
                            </p>
                        </section>
                    )}

                    {dailyChallenges.length > 0 && (
                        <DailyChallengesWidget challenges={dailyChallenges} onClaimReward={onClaimChallengeReward || (() => {})} />
                    )}
                </aside>}
            </div>
        </div>
    );
};

// ─── Teacher ─────────────────────────────────────────────────────────────────

