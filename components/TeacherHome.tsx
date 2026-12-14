import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus, Users } from 'lucide-react';
import type { TeacherClassData } from '../hooks/useTeacherClasses';
import type { StudentProgress } from '../services/classroomProgressService';
import { assignmentState, assignmentTargets, isAssignmentDone, loadClassroomStudents } from '../services/classroomProgressService';
import { submissionId } from '../services/submissionsService';
import { assignmentTitle } from '../utils/assignmentDisplay';
import { timeAgo } from '../utils/classroomTime';
import { EmptyState } from './ui';

const DAY = 24 * 60 * 60 * 1000;

interface ClassStats {
    missing: number;
    activeToday: number;
    handedInRate: number | null;
    /** Students worth checking on, with why. */
    attention: { student: StudentProgress; missing: number; inactiveDays: number | null }[];
}

/**
 * The teacher's start page: what needs grading, who needs help, what's due,
 * and one-click routes into each class (modelled on CodeHS and Canvas
 * teacher dashboards).
 */
export const TeacherHome: React.FC<{ teacherClasses: TeacherClassData[] }> = ({ teacherClasses }) => {
    const [students, setStudents] = useState<Map<string, StudentProgress[]>>(new Map());
    const [loadingStudents, setLoadingStudents] = useState(true);
    const classKey = teacherClasses.map(c => `${c.classroom.classId}:${c.classroom.studentIds?.length ?? 0}`).join('|');

    useEffect(() => {
        let cancelled = false;
        setLoadingStudents(true);
        Promise.all(teacherClasses.map(async c => [c.classroom.classId, await loadClassroomStudents(c.classroom).catch(() => [])] as const))
            .then(entries => { if (!cancelled) setStudents(new Map(entries)); })
            .finally(() => { if (!cancelled) setLoadingStudents(false); });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [classKey]);

    // eslint-disable-next-line react-hooks/exhaustive-deps
    const now = useMemo(() => Date.now(), [teacherClasses, students]);

    const stats = useMemo(() => {
        const map = new Map<string, ClassStats>();
        teacherClasses.forEach(({ classroom, assignments, submissions }) => {
            const roster = students.get(classroom.classId) ?? [];
            const subs = new Map(submissions.map(s => [s.id, s]));
            let missing = 0;
            let handedIn = 0;
            let due = 0;
            const attention: ClassStats['attention'] = [];
            roster.forEach(st => {
                let mine = 0;
                assignments.forEach(a => {
                    if (!assignmentTargets(a, st.uid)) return;
                    const state = assignmentState(a, subs.get(submissionId(a.id, st.uid)), isAssignmentDone(a, st.completedLessons, st.completedPractice));
                    if (a.dueAt !== null && a.dueAt < now) {
                        due++;
                        if (state === 'missing') mine++; else if (state !== 'todo') handedIn++;
                    }
                });
                missing += mine;
                const inactiveDays = st.lastActive ? Math.floor((now - st.lastActive) / DAY) : null;
                if (mine > 0 || inactiveDays === null || inactiveDays >= 7) attention.push({ student: st, missing: mine, inactiveDays });
            });
            map.set(classroom.classId, {
                missing,
                activeToday: roster.filter(s => s.lastActive && now - s.lastActive < DAY).length,
                handedInRate: due ? Math.round((handedIn / due) * 100) : null,
                attention,
            });
        });
        return map;
    }, [teacherClasses, students, now]);

    if (teacherClasses.length === 0) {
        return (
            <EmptyState
                icon={<Users className="w-5 h-5" />}
                title="Create your first class"
                description="A class gives students a join code, and gives you assignments, grading, a gradebook and live activity."
                action={<Link to="/teacher" className="no-hover inline-flex items-center gap-2 px-5 py-3 rounded bg-gray-900 hover:bg-gray-700 text-white dark:bg-gray-100 dark:text-gray-900 font-medium"><Plus className="w-4 h-4" />Create a class</Link>}
            />
        );
    }

    const live = (c: TeacherClassData) => new Set(c.assignments.map(a => a.id));
    const waiting = teacherClasses
        .flatMap(c => c.submissions.filter(s => s.status === 'submitted' && s.submittedAt > 0 && live(c).has(s.assignmentId)).map(s => ({ s, c })))
        .sort((x, y) => x.s.submittedAt - y.s.submittedAt);
    const recent = teacherClasses
        .flatMap(c => c.submissions.filter(s => s.submittedAt > 0 && live(c).has(s.assignmentId)).map(s => ({ s, c })))
        .sort((x, y) => y.s.submittedAt - x.s.submittedAt)
        .slice(0, 6);
    const upcoming = teacherClasses
        .flatMap(c => c.assignments.filter(a => a.dueAt !== null && a.dueAt >= now && a.dueAt <= now + 7 * DAY).map(a => ({ a, c })))
        .sort((x, y) => x.a.dueAt! - y.a.dueAt!);
    const attention = teacherClasses
        .flatMap(c => (stats.get(c.classroom.classId)?.attention ?? []).map(x => ({ ...x, c })))
        .sort((x, y) => y.missing - x.missing || (y.inactiveDays ?? 999) - (x.inactiveDays ?? 999));
    const totalStudents = teacherClasses.reduce((n, c) => n + (c.classroom.studentIds?.length ?? 0), 0);
    const activeToday = [...stats.values()].reduce((n, s) => n + s.activeToday, 0);
    const missing = [...stats.values()].reduce((n, s) => n + s.missing, 0);
    const assignmentOf = (c: TeacherClassData, id: string) => c.assignments.find(a => a.id === id);
    const first = teacherClasses[0].classroom.classId;
    const one = teacherClasses.length === 1;
    const pending = loadingStudents ? '…' : undefined;

    const quickActions = [
        { to: one ? `/teacher/${first}/assignments/new` : '/lessons', title: 'Assign a lesson', text: 'Pick a lesson or practice item' },
        { to: one ? `/teacher/${first}/stream` : '/teacher', title: 'Post an announcement', text: 'Shows on the class stream' },
        { to: one ? `/teacher/${first}/students` : '/teacher', title: 'Add students', text: 'Share the join code or QR' },
    ];

    return (
        <div className="space-y-12">
            <section aria-labelledby="teacher-hero-title">
                <div className="flex flex-wrap items-end justify-between gap-6">
                    <div className="flex-1 min-w-[16rem]">
                        <p className="font-mono text-sm text-gray-500 dark:text-gray-400">
                            {teacherClasses.length} {teacherClasses.length === 1 ? 'class' : 'classes'} · {totalStudents} {totalStudents === 1 ? 'student' : 'students'}
                        </p>
                        <h2 id="teacher-hero-title" className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900 dark:text-white">
                            {waiting.length > 0
                                ? <><span className="ink-mark">{waiting.length}</span> {waiting.length === 1 ? 'submission is' : 'submissions are'} ready to grade.</>
                                : "You're all caught up."}
                        </h2>
                        <p className="mt-2 text-gray-600 dark:text-gray-400">
                            {waiting.length > 0
                                ? `Oldest handed in ${timeAgo(waiting[0].s.submittedAt, now).toLowerCase()}.`
                                : 'New work shows up here as students hand it in.'}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        {waiting.length > 0 && (
                            <Link to={one ? `/teacher/${first}/assignments/new` : '/lessons'} className={`${btn} border border-gray-900 dark:border-gray-200 text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-800`}>
                                Assign something
                            </Link>
                        )}
                        <Link
                            to={waiting.length > 0 ? '/grading' : one ? `/teacher/${first}/assignments/new` : '/lessons'}
                            className={`${btn} bg-gray-900 hover:bg-gray-700 text-white dark:bg-gray-100 dark:hover:bg-white dark:text-gray-900`}
                        >
                            {waiting.length > 0 ? 'Start grading' : 'Assign something'} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                    </div>
                </div>
                <dl className="mt-8 grid grid-cols-2 sm:grid-cols-4 border-y border-gray-900 dark:border-gray-200">
                    <HeroStat to="/grading" label="To grade" value={waiting.length} />
                    <HeroStat to={one ? `/teacher/${first}/gradebook` : '/teacher'} label="Missing work" value={pending ?? missing} warn={!pending && missing > 0} />
                    <HeroStat to={one ? `/teacher/${first}/activity` : '/teacher'} label="Active today" value={pending ?? `${activeToday} / ${totalStudents}`} />
                    <HeroStat to="/calendar" label="Due this week" value={upcoming.length} />
                </dl>
            </section>

            <section aria-labelledby="classes-title">
                <Heading id="classes-title" title="Your classes" action={<Link to="/teacher" className="text-sm">Manage classes</Link>} />
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[44rem] border-collapse text-left">
                        <thead>
                            <tr className="text-xs text-gray-500 dark:text-gray-400">
                                <th className={th}>Class</th>
                                <th className={th}>Students</th>
                                <th className={th}>Join code</th>
                                <th className={`${th} w-48`}>Handed in</th>
                                <th className={th}>To grade</th>
                                <th className={th}><span className="sr-only">Links</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            {teacherClasses.map(c => {
                                const { classroom } = c;
                                const st = stats.get(classroom.classId);
                                const toGrade = c.submissions.filter(s => s.status === 'submitted' && s.submittedAt > 0 && live(c).has(s.assignmentId)).length;
                                const base = `/teacher/${classroom.classId}`;
                                const rate = st?.handedInRate ?? null;
                                return (
                                    <tr key={classroom.classId}>
                                        <td className={td}><Link to={`${base}/overview`} className="font-medium text-gray-900 dark:text-white hover:underline">{classroom.className}</Link></td>
                                        <td className={`${td} font-mono text-sm`}>{classroom.studentIds?.length ?? 0}</td>
                                        <td className={`${td} font-mono text-sm`}>{classroom.joinCode}</td>
                                        <td className={td}>
                                            <div className="font-mono text-xs text-gray-600 dark:text-gray-400 mb-1.5">{rate === null ? 'Nothing past due' : `${rate}%`}</div>
                                            <div className="h-1 bg-gray-200 dark:bg-gray-800" role="progressbar" aria-label="Past-due work handed in" aria-valuenow={rate ?? 0} aria-valuemin={0} aria-valuemax={100}>
                                                <div className="h-1 bg-gray-900 dark:bg-gray-100" style={{ width: `${rate ?? 0}%` }} />
                                            </div>
                                        </td>
                                        <td className={`${td} font-mono text-sm`}>{toGrade}</td>
                                        <td className={`${td} text-sm whitespace-nowrap`}>
                                            <Link to={`${base}/assignments`}>Assignments</Link> · <Link to={`${base}/gradebook`}>Gradebook</Link> · <Link to={`${base}/activity`}>Live</Link>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
                <p className="mt-3 text-sm"><Link to="/teacher">+ New class</Link></p>
            </section>

            <div className="grid lg:grid-cols-2 gap-x-14 gap-y-12 items-start">
                {waiting.length > 0 && (
                    <section aria-labelledby="grade-title">
                        <Heading id="grade-title" title="Ready to grade" action={<Link to="/grading" className="text-sm">See all {waiting.length}</Link>} />
                        <ul className={rule}>
                            {waiting.slice(0, 5).map(({ s, c }) => (
                                <li key={s.id} className={row}>
                                    <Link to={`/teacher/${c.classroom.classId}/assignments/${s.assignmentId}?student=${s.studentId}`} className="no-hover flex items-baseline gap-3 py-3 group">
                                        <span className="flex-1 min-w-0 truncate">
                                            <span className="text-gray-900 dark:text-white group-hover:underline">{s.studentName}</span>
                                            <span className="text-gray-500 dark:text-gray-400"> · {assignmentTitle(assignmentOf(c, s.assignmentId)!)}{one ? '' : ` · ${c.classroom.className}`}</span>
                                        </span>
                                        {s.late && <span className="ink-mark font-mono text-xs text-gray-900 dark:text-white">late</span>}
                                        <span className="font-mono text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">{timeAgo(s.submittedAt, now)}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                {(loadingStudents || attention.length > 0) && (
                    <section aria-labelledby="check-title">
                        <Heading id="check-title" title="Students to check on" />
                        {loadingStudents ? (
                            <p className={`${rule} pt-3 text-gray-600 dark:text-gray-400`}>Loading students…</p>
                        ) : (
                            <ul className={rule}>
                                {attention.slice(0, 8).map(({ student, missing: m, inactiveDays, c }) => (
                                    <li key={`${c.classroom.classId}-${student.uid}`} className={row}>
                                        <Link to={`/teacher/${c.classroom.classId}/students`} className="no-hover flex items-baseline gap-3 py-3 group">
                                            <span className="flex-1 min-w-0 truncate text-gray-900 dark:text-white group-hover:underline">{student.name}</span>
                                            <span className="text-sm text-gray-500 dark:text-gray-400 text-right">
                                                {[
                                                    m > 0 ? `${m} missing` : null,
                                                    inactiveDays === null ? 'never active' : inactiveDays >= 7 ? `away ${inactiveDays} days` : null,
                                                ].filter(Boolean).join(' · ')}
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                )}

                <section aria-labelledby="due-title">
                    <Heading id="due-title" title="Due this week" action={<Link to="/calendar" className="text-sm">Calendar</Link>} />
                    {upcoming.length === 0 ? (
                        <p className={`${rule} pt-3 text-gray-600 dark:text-gray-400`}>Nothing due in the next 7 days.</p>
                    ) : (
                        <ul className={rule}>
                            {upcoming.slice(0, 6).map(({ a, c }) => {
                                const handed = c.submissions.filter(s => s.assignmentId === a.id && s.submittedAt > 0).length;
                                const target = a.studentIds === null ? (c.classroom.studentIds?.length ?? 0) : a.studentIds.length;
                                return (
                                    <li key={a.id} className={row}>
                                        <Link to={`/teacher/${c.classroom.classId}/assignments/${a.id}`} className="no-hover flex items-baseline gap-3 py-3 group">
                                            <span className="font-mono text-xs text-gray-500 dark:text-gray-400 w-24 flex-shrink-0">{new Date(a.dueAt!).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</span>
                                            <span className="flex-1 min-w-0 truncate text-gray-900 dark:text-white group-hover:underline">{assignmentTitle(a)}</span>
                                            <span className="font-mono text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">{handed}/{target} in</span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>

                <section aria-labelledby="recent-title">
                    <Heading id="recent-title" title="Recently handed in" />
                    {recent.length === 0 ? (
                        <p className={`${rule} pt-3 text-gray-600 dark:text-gray-400`}>No work handed in yet.</p>
                    ) : (
                        <ul className={rule}>
                            {recent.map(({ s, c }) => (
                                <li key={s.id} className={row}>
                                    <Link to={`/teacher/${c.classroom.classId}/assignments/${s.assignmentId}?student=${s.studentId}`} className="no-hover flex items-baseline gap-3 py-3 group">
                                        <span className="flex-1 min-w-0 truncate">
                                            <span className="text-gray-900 dark:text-white group-hover:underline">{s.studentName}</span>
                                            <span className="text-gray-500 dark:text-gray-400"> · {assignmentTitle(assignmentOf(c, s.assignmentId)!)}</span>
                                        </span>
                                        <span className="font-mono text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">{s.status === 'graded' ? 'graded' : timeAgo(s.submittedAt, now)}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>

            <section aria-labelledby="actions-title">
                <Heading id="actions-title" title="Quick actions" />
                <ul className={`${rule} grid sm:grid-cols-3`}>
                    {quickActions.map(q => (
                        <li key={q.title} className={`${row} sm:border-b-0 sm:[&:not(:first-child)]:border-l sm:[&:not(:first-child)]:pl-5`}>
                            <Link to={q.to} className="no-hover block py-4 group">
                                <span className="block font-medium text-gray-900 dark:text-white group-hover:underline">{q.title}</span>
                                <span className="block text-sm text-gray-500 dark:text-gray-400">{q.text}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>
        </div>
    );
};

const rule = 'border-t border-gray-900 dark:border-gray-200';
const row = 'border-b border-gray-200 dark:border-gray-800';
const th = 'font-medium py-2 pr-4 border-b border-gray-900 dark:border-gray-200';
const td = 'py-4 pr-4 border-b border-gray-200 dark:border-gray-800 align-middle';
const btn = 'no-hover inline-flex items-center gap-2.5 min-h-12 px-5 rounded text-base font-medium';

const Heading: React.FC<{ id: string; title: string; action?: React.ReactNode }> = ({ id, title, action }) => (
    <div className="flex items-end justify-between gap-3 mb-2">
        <h2 id={id} className="text-xs font-semibold uppercase tracking-[0.08em] text-gray-900 dark:text-white">{title}</h2>
        {action}
    </div>
);

const HeroStat: React.FC<{ to: string; label: string; value: React.ReactNode; warn?: boolean }> = ({ to, label, value, warn }) => (
    <Link to={to} className="no-hover group block py-4 pr-4 sm:[&:not(:first-child)]:pl-5 sm:[&:not(:first-child)]:border-l border-gray-200 dark:border-gray-800">
        <dt className="text-sm text-gray-500 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white">{label}</dt>
        <dd className="mt-1 font-mono text-3xl font-medium tabular-nums text-gray-900 dark:text-white">
            {warn ? <span className="ink-mark">{value}</span> : value}
        </dd>
    </Link>
);
