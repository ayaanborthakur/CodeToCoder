import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Users } from 'lucide-react';
import type { TeacherClassData } from '../hooks/useTeacherClasses';
import type { StudentProgress } from '../services/classroomProgressService';
import { assignmentState, assignmentTargets, isAssignmentDone, loadClassroomStudents } from '../services/classroomProgressService';
import { submissionId } from '../services/submissionsService';
import { assignmentTitle } from '../utils/assignmentDisplay';
import { timeAgo } from '../utils/classroomTime';
import { Avatar, Card, EmptyState, Pill, ProgressBar, Section } from './ui';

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
                action={<Link to="/teacher" className="no-hover inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1A1206] font-semibold"><Plus className="w-4 h-4" />Create a class</Link>}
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
        <>
            <header className="mb-6 min-h-[3rem] pb-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-gray-200 dark:border-gray-800 text-sm">
                <h1 className="text-[0.9375rem] font-semibold text-gray-900 dark:text-white">Today</h1>
                <span className="font-mono text-xs text-gray-500">{new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                <span className="hidden sm:block w-px h-4 bg-gray-200 dark:bg-gray-800" aria-hidden="true" />
                <HeroStat to="/grading" label="To grade" value={waiting.length} />
                <HeroStat to={one ? `/teacher/${first}/gradebook` : '/teacher'} label="Missing" value={pending ?? missing} warn={!pending && missing > 0} />
                <HeroStat to={one ? `/teacher/${first}/activity` : '/teacher'} label="Active today" value={pending ?? `${activeToday}/${totalStudents}`} />
                <HeroStat to="/calendar" label="Due this week" value={upcoming.length} />
                {waiting.length > 0 && <span className="font-mono text-xs text-gray-500">oldest {timeAgo(waiting[0].s.submittedAt, now).toLowerCase()}</span>}
                <span className="flex-1" />
                <Link
                    to={waiting.length > 0 ? '/grading' : one ? `/teacher/${first}/assignments/new` : '/lessons'}
                    className="no-hover inline-flex items-center justify-center h-9 px-4 rounded-md bg-amber-500 hover:bg-amber-400 text-[#1A1206] text-sm font-semibold w-full sm:w-auto"
                >
                    {waiting.length > 0 ? 'Start grading' : 'Assign something'}
                </Link>
            </header>
        <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-8 items-start">
            <div className="min-w-0 space-y-10">

                <Section title="Your classes" action={<Link to="/teacher" className="font-semibold">Manage classes</Link>}>
                    <div className="grid sm:grid-cols-2 gap-4">
                        {teacherClasses.map(c => {
                            const { classroom, assignments, submissions } = c;
                            const st = stats.get(classroom.classId);
                            const toGrade = submissions.filter(s => s.status === 'submitted' && s.submittedAt > 0 && live(c).has(s.assignmentId)).length;
                            const count = classroom.studentIds?.length ?? 0;
                            const base = `/teacher/${classroom.classId}`;
                            const rate = st?.handedInRate ?? null;
                            return (
                                <div key={classroom.classId} className="rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:border-gray-400 dark:hover:border-gray-600 p-5 flex flex-col gap-3">
                                    <div className="flex items-center justify-between gap-3">
                                        <Link to={`${base}/overview`} className="no-hover text-base font-semibold text-gray-900 dark:text-white hover:underline truncate">{classroom.className}</Link>
                                        <Pill tone={toGrade > 0 ? 'info' : 'success'}>{toGrade > 0 ? `${toGrade} to grade` : 'All graded'}</Pill>
                                    </div>
                                    <span className="text-gray-600 dark:text-gray-400">
                                        {count} {count === 1 ? 'student' : 'students'} · {assignments.length} {assignments.length === 1 ? 'assignment' : 'assignments'} · join code <span className="font-mono font-semibold tracking-wider text-gray-900 dark:text-white">{classroom.joinCode}</span>
                                    </span>
                                    <div className="flex items-center gap-3">
                                        <ProgressBar value={rate ?? 0} max={100} className="flex-1 !h-2" label="Past-due work handed in" />
                                        <span className="text-sm text-gray-600 dark:text-gray-400 tabular-nums whitespace-nowrap">{rate === null ? 'Nothing past due' : `${rate}% handed in`}</span>
                                    </div>
                                    <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-sm font-semibold">
                                        <Link to={`${base}/assignments`}>Assignments</Link>
                                        <Link to={`${base}/gradebook`}>Gradebook</Link>
                                        <Link to={`${base}/activity`}>Live activity</Link>
                                    </div>
                                </div>
                            );
                        })}
                        <Link to="/teacher" className="no-hover rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-cyan-600 dark:hover:border-cyan-500 p-6 flex items-center justify-center gap-2 text-gray-600 dark:text-gray-400 hover:text-cyan-700 dark:hover:text-cyan-400 font-semibold min-h-[10rem]">
                            <Plus className="w-5 h-5" /> New class
                        </Link>
                    </div>
                </Section>

                {waiting.length > 0 && (
                    <Section title="Ready to grade" action={<Link to="/grading" className="font-semibold">See all {waiting.length}</Link>}>
                        <ul className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700 overflow-hidden">
                            {waiting.slice(0, 5).map(({ s, c }) => (
                                <li key={s.id}>
                                    <Link to={`/teacher/${c.classroom.classId}/assignments/${s.assignmentId}?student=${s.studentId}`} className="no-hover flex items-center gap-3 px-5 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/40">
                                        <Avatar name={s.studentName} />
                                        <span className="flex-1 min-w-0">
                                            <span className="block font-semibold text-gray-900 dark:text-white truncate">{s.studentName}</span>
                                            <span className="block text-sm text-gray-600 dark:text-gray-400 truncate">{assignmentTitle(assignmentOf(c, s.assignmentId)!)} · {c.classroom.className}</span>
                                        </span>
                                        {s.late && <Pill tone="warning">Late</Pill>}
                                        <span className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">{timeAgo(s.submittedAt, now)}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </Section>
                )}

                {(loadingStudents || attention.length > 0) && (
                    <Section title="Students to check on">
                        {loadingStudents ? (
                            <Card><p className="text-gray-600 dark:text-gray-400">Loading students…</p></Card>
                        ) : (
                            <ul className="rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700 overflow-hidden">
                                {attention.slice(0, 8).map(({ student, missing: m, inactiveDays, c }) => (
                                    <li key={`${c.classroom.classId}-${student.uid}`}>
                                        <Link to={`/teacher/${c.classroom.classId}/students`} className="no-hover flex items-center gap-3 px-5 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/40">
                                            <Avatar name={student.name} src={student.avatar} />
                                            <span className="flex-1 min-w-0">
                                                <span className="block font-semibold text-gray-900 dark:text-white truncate">{student.name}</span>
                                                <span className="block text-sm text-gray-600 dark:text-gray-400 truncate">{c.classroom.className}</span>
                                            </span>
                                            <span className="flex flex-wrap justify-end gap-1.5">
                                                {m > 0 && <Pill tone="danger">{m} missing</Pill>}
                                                {inactiveDays === null ? <Pill>Never active</Pill> : inactiveDays >= 7 ? <Pill>Away {inactiveDays} days</Pill> : null}
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Section>
                )}

                <Section title="Quick actions">
                    <div className="grid sm:grid-cols-3 gap-4">
                        {quickActions.map(q => (
                            <Link key={q.title} to={q.to} className="no-hover rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:border-gray-400 dark:hover:border-gray-600 px-4 py-3 flex items-center gap-4">
                                <span className="min-w-0">
                                    <span className="block font-semibold text-gray-900 dark:text-white">{q.title}</span>
                                    <span className="block text-sm text-gray-600 dark:text-gray-400">{q.text}</span>
                                </span>
                            </Link>
                        ))}
                    </div>
                </Section>
            </div>

            <aside className="space-y-6">
                <SideCard title="Due this week" action={<Link to="/calendar" className="text-sm font-semibold">Calendar</Link>}>
                    {upcoming.length === 0 ? (
                        <p className="px-5 py-5 text-gray-600 dark:text-gray-400">Nothing due in the next 7 days.</p>
                    ) : (
                        <ul className="divide-y divide-gray-100 dark:divide-gray-700">
                            {upcoming.slice(0, 6).map(({ a, c }) => {
                                const handed = c.submissions.filter(s => s.assignmentId === a.id && s.submittedAt > 0).length;
                                const target = a.studentIds === null ? (c.classroom.studentIds?.length ?? 0) : a.studentIds.length;
                                return (
                                    <li key={a.id}>
                                        <Link to={`/teacher/${c.classroom.classId}/assignments/${a.id}`} className="no-hover flex gap-3 px-5 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/40">
                                            <span className="w-2.5 h-2.5 mt-2 rounded-full flex-shrink-0 bg-cyan-600" aria-hidden="true" />
                                            <span className="min-w-0">
                                                <span className="block font-semibold text-gray-900 dark:text-white truncate">{assignmentTitle(a)}</span>
                                                <span className="block text-sm text-gray-600 dark:text-gray-400">{new Date(a.dueAt!).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })} · {handed}/{target} in{one ? '' : ` · ${c.classroom.className}`}</span>
                                            </span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </SideCard>

                <SideCard title="Recently handed in">
                    {recent.length === 0 ? (
                        <p className="px-5 py-5 text-gray-600 dark:text-gray-400">No work handed in yet.</p>
                    ) : (
                        <ul className="divide-y divide-gray-100 dark:divide-gray-700">
                            {recent.map(({ s, c }) => (
                                <li key={s.id}>
                                    <Link to={`/teacher/${c.classroom.classId}/assignments/${s.assignmentId}?student=${s.studentId}`} className="no-hover flex items-center gap-3 px-5 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/40">
                                        <Avatar name={s.studentName} size="sm" />
                                        <span className="flex-1 min-w-0">
                                            <span className="block font-semibold text-gray-900 dark:text-white truncate">{s.studentName}</span>
                                            <span className="block text-sm text-gray-600 dark:text-gray-400 truncate">{assignmentTitle(assignmentOf(c, s.assignmentId)!)} · {timeAgo(s.submittedAt, now)}</span>
                                        </span>
                                        {s.status === 'graded' && <Pill tone="success">Graded</Pill>}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </SideCard>
            </aside>
        </div>
        </>
    );
};

const HeroStat: React.FC<{ to: string; label: string; value: React.ReactNode; warn?: boolean }> = ({ to, label, value, warn }) => (
    <Link to={to} className="no-hover hover:underline underline-offset-2">
        <span className="text-gray-500 dark:text-gray-400">{label}</span>{' '}
        <span className={`font-mono ${warn ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-white'}`}>{value}</span>
    </Link>
);

const SideCard: React.FC<{ title: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, action, children }) => (
    <Card padded={false} className="overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-800">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white">{title}</h2>
            {action}
        </div>
        {children}
    </Card>
);
