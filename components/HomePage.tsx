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
        <Page width={view === 'home' ? 'home' : 'wide'} className={view === 'home' ? 'sm:!pt-12' : undefined}>
            <Helmet><title>Home</title></Helmet>
            {view === 'home' ? null : <PageHeader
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
            {view === 'home' && (isTeacher ? <TeacherHome teacherClasses={props.teacherClasses} /> : <StudentHome {...props} onOpen={setView} dueReviews={dueReviews} />)}
        </Page>
    );
};


// ─── Student ─────────────────────────────────────────────────────────────────

const StudentHome: React.FC<HomePageProps & { onOpen: (v: HomeView) => void; dueReviews: number }> = ({
    modules, onSelectLesson, completedLessons, completedPracticeItems, practiceItems, mostRecentPlaygroundFile, onPlaygroundResume,
    currentStreak = 0, dailyChallenges = [], onClaimChallengeReward, assignments, submissions, onOpen, dueReviews,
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

    // The next few practice items not yet done, problems first.
    const practiceNext = useMemo(() => {
        const order = { problem: 0, quiz: 1, project: 2 } as const;
        return practiceItems
            .filter(p => !completedPracticeItems.has(p.id))
            .sort((a, b) => order[a.type] - order[b.type])
            .slice(0, 3);
    }, [practiceItems, completedPracticeItems]);

    const moduleDone = next ? next.module.lessons.filter(l => completedLessons.has(l.id)).length : 0;

    const label = 'text-[13px] font-semibold uppercase tracking-[0.08em] text-gray-900 dark:text-white';
    const rule = 'border-t border-gray-900 dark:border-gray-200';
    const row = 'border-b border-gray-200 dark:border-gray-800';
    const mono = 'font-mono text-[13px]';
    const typeLabel = { problem: 'Problem', quiz: 'Quiz', project: 'Project' } as const;
    const streakDays = Math.min(currentStreak, 7);

    return (
        <div>
            {next ? (
                <section aria-labelledby="continue-title" className="flex flex-wrap items-end justify-between gap-6 pb-8 border-b border-gray-900 dark:border-gray-200">
                    <div className="flex-[1_1_520px] min-w-0">
                        <p className={`${mono} mb-2 text-gray-500 dark:text-gray-400`}>
                            {next.module.title} / <span className="ink-mark text-gray-900 dark:text-white">Lesson {next.index + 1} of {next.module.lessons.length}</span>
                        </p>
                        <h1 id="continue-title" className="text-[34px] sm:text-[44px] leading-[1.1] font-semibold tracking-[-0.02em] text-gray-900 dark:text-white">
                            {next.started ? 'Pick up where you left off: ' : 'Start here: '}{next.lesson.title}
                        </h1>
                        <p className="mt-3 text-[17px] text-gray-700 dark:text-gray-300 max-w-[600px]">
                            {next.started
                                ? `You've done ${moduleDone} of ${next.module.lessons.length} lessons in ${next.module.title}. This one is next.`
                                : `The first lesson of ${next.module.title}. It takes about ten minutes.`}
                        </p>
                    </div>
                    <button
                        onClick={() => onSelectLesson(next.module.id, next.lesson.id)}
                        className="no-hover inline-flex items-center gap-2.5 min-h-12 px-[22px] rounded-[2px] bg-gray-900 hover:bg-gray-700 text-white dark:bg-gray-100 dark:hover:bg-white dark:text-gray-900 text-base font-medium"
                    >
                        {next.started ? 'Continue lesson' : 'Start lesson'} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                </section>
            ) : (
                <section className="pb-8 border-b border-gray-900 dark:border-gray-200">
                    <h1 className="text-[34px] sm:text-[44px] leading-[1.1] font-semibold tracking-[-0.02em] text-gray-900 dark:text-white">You've finished every lesson.</h1>
                    <p className="mt-3 text-[17px] text-gray-700 dark:text-gray-300">Try a project in <Link to="/practice">Practice</Link>.</p>
                </section>
            )}

            <div className="flex flex-wrap gap-14 pt-10">
                <div className="flex-[999_1_560px] min-w-0">
                    <h2 className={`${label} mb-3`}>Your courses</h2>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[520px] border-collapse text-[15px] text-left">
                            <thead>
                                <tr className="text-[13px] text-gray-500 dark:text-gray-400">
                                    <th className="font-medium py-2 border-b border-gray-900 dark:border-gray-200">Course</th>
                                    <th className="font-medium py-2 border-b border-gray-900 dark:border-gray-200 w-[200px]">Progress</th>
                                    <th className="font-medium py-2 border-b border-gray-900 dark:border-gray-200 w-[120px]">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {courses.map(({ course, progress, unlocked }) => {
                                    const pct = progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0;
                                    const done = progress.total > 0 && progress.completed === progress.total;
                                    return (
                                        <tr key={course.id}>
                                            <td className={`${row} py-4 pr-4`}>
                                                {unlocked
                                                    ? <Link to={`/courses/${course.id}`} className="font-medium text-gray-900 dark:text-white no-underline hover:underline">{course.title}</Link>
                                                    : <span className="font-medium text-gray-500 dark:text-gray-400">{course.title}</span>}
                                                <div className="text-[13px] text-gray-500 dark:text-gray-400 mt-0.5">{unlocked ? course.description : 'Unlocks after the course before it'}</div>
                                            </td>
                                            <td className={`${row} py-4 pr-4`}>
                                                <div className={`${mono} mb-1.5 text-gray-900 dark:text-white`}>{progress.completed} / {progress.total} lessons</div>
                                                <div className="h-1 bg-gray-200 dark:bg-gray-800" role="progressbar" aria-label={`${course.title} progress`} aria-valuenow={progress.completed} aria-valuemin={0} aria-valuemax={progress.total}>
                                                    <div className="h-1 bg-gray-900 dark:bg-gray-100" style={{ width: `${pct}%` }} />
                                                </div>
                                            </td>
                                            <td className={`${row} py-4 ${mono} text-gray-600 dark:text-gray-400`}>
                                                {!unlocked ? 'Locked' : done ? 'Done' : progress.completed > 0 ? 'In progress' : 'Not started'}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    <h2 className={`${label} mt-12 mb-3`}>Practice</h2>
                    {practiceNext.length === 0 ? (
                        <p className={`${rule} pt-4 text-gray-600 dark:text-gray-400`}>You've done every practice item.</p>
                    ) : (
                        <ol className={rule}>
                            {practiceNext.map((p, i) => (
                                <li key={p.id} className={`${row} flex gap-4 items-baseline py-3.5`}>
                                    <span className={`${mono} w-7 text-gray-500 dark:text-gray-400`}>{String(i + 1).padStart(2, '0')}</span>
                                    <Link to={`/practice/${p.type}/${p.id}`} className="flex-1 min-w-0 truncate text-gray-900 dark:text-white no-underline hover:underline">{p.title}</Link>
                                    <span className="text-[13px] text-gray-500 dark:text-gray-400 whitespace-nowrap">{typeLabel[p.type]} · {p.difficulty}</span>
                                </li>
                            ))}
                        </ol>
                    )}
                    <p className="mt-4 text-[15px]">
                        <Link to="/practice">All practice problems</Link>
                        {' · '}
                        {mostRecentPlaygroundFile
                            ? <button className="no-hover underline text-gray-900 dark:text-white" onClick={() => onPlaygroundResume(mostRecentPlaygroundFile.id)}>Open {mostRecentPlaygroundFile.name} in the playground</button>
                            : <Link to="/playground">Open the playground</Link>}
                    </p>
                </div>

                <aside className="flex-[1_1_300px] min-w-0 space-y-10">
                    <section>
                        <div className="flex items-end justify-between gap-3 mb-3">
                            <h2 className={label}>{user?.classId ? 'Due for your class' : 'To do'}</h2>
                            {user?.classId && <Link to="/classroom" className="text-sm">My class</Link>}
                        </div>
                        {!user?.classId ? (
                            <p className={`${rule} pt-4 text-[15px] text-gray-600 dark:text-gray-400`}>Join a class with your teacher's code to see assignments here. <Link to="/classroom">Join a class</Link></p>
                        ) : todo.length === 0 ? (
                            <p className={`${rule} pt-4 text-[15px] text-gray-600 dark:text-gray-400`}>You're all caught up.</p>
                        ) : (
                            <ul className={rule}>
                                {todo.slice(0, 5).map(a => {
                                    const due = dueLabel(a.dueAt);
                                    const urgent = due.tone === 'danger' || due.tone === 'warning';
                                    return (
                                        <li key={a.id} className={`${row} py-3.5`}>
                                            <span className={`${mono} ${urgent ? 'ink-mark text-gray-900 dark:text-white' : 'text-gray-600 dark:text-gray-400'}`}>{due.text}</span>
                                            <Link to={assignmentOpenPath(a)} className="block mt-1.5 font-medium text-gray-900 dark:text-white no-underline hover:underline truncate">{assignmentTitle(a)}</Link>
                                            <span className="text-[13px] text-gray-500 dark:text-gray-400">{a.kind === 'practice' ? 'Practice' : 'Lesson'} · {assignmentPoints(a)} pts</span>
                                        </li>
                                    );
                                })}
                                {feedback.map(s => {
                                    const a = assignments.find(x => x.id === s.assignmentId);
                                    return (
                                        <li key={s.id} className={`${row} py-3.5`}>
                                            <span className={`${mono} text-gray-500 dark:text-gray-400`}>Graded</span>
                                            <span className="block mt-1.5 font-medium text-gray-900 dark:text-white truncate">{a ? assignmentTitle(a) : 'Assignment'}</span>
                                            <span className="text-[13px] text-gray-500 dark:text-gray-400">{s.score}{a ? ` / ${assignmentPoints(a)}` : ''}{s.feedback ? ` · "${s.feedback}"` : ''}</span>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>

                    <section>
                        <h2 className={`${label} mb-3`}>Streak</h2>
                        <div className={`${rule} pt-4 grid grid-cols-7 gap-1.5`} aria-hidden="true">
                            {Array.from({ length: 7 }, (_, i) => (
                                <span key={i} className={`h-7 ${i < streakDays ? 'bg-gray-900 dark:bg-gray-100' : 'border border-gray-300 dark:border-gray-700'}`} />
                            ))}
                        </div>
                        <p className="mt-3 text-sm text-gray-700 dark:text-gray-300">
                            {currentStreak > 0
                                ? <><span className="font-mono">{currentStreak}</span> {currentStreak === 1 ? 'day' : 'days'} in a row. One more lesson today keeps it going.</>
                                : 'Do a lesson today to start a streak.'}
                        </p>
                    </section>

                    <section>
                        <h2 className={`${label} mb-3`}>More</h2>
                        <ul className={`${rule} text-[15px]`}>
                            <li className={row}><button className="no-hover w-full text-left py-3 text-gray-900 dark:text-white hover:underline" onClick={() => onOpen('stats')}>My stats</button></li>
                            <li className={row}>
                                <button className="no-hover w-full text-left py-3 text-gray-900 dark:text-white hover:underline" onClick={() => onOpen('review')}>
                                    Review old lessons{dueReviews > 0 && <span className={`ink-mark ml-2 ${mono}`}>{dueReviews} due</span>}
                                </button>
                            </li>
                        </ul>
                    </section>

                    {dailyChallenges.length > 0 && (
                        <DailyChallengesWidget challenges={dailyChallenges} onClaimReward={onClaimChallengeReward || (() => {})} />
                    )}
                </aside>
            </div>
        </div>
    );
};

// ─── Teacher ─────────────────────────────────────────────────────────────────

