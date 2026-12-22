import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Submission } from '../../types';
import type { TeacherClassData } from '../../hooks/useTeacherClasses';
import { assignmentPoints } from '../../services/assignmentsService';
import { assignmentSubtitle, assignmentTitle } from '../../utils/assignmentDisplay';
import { Button, Page, PageHeader, Spinner } from '../ui';

type Tab = 'waiting' | 'graded';

const when = (t: number) => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

const ago = (t: number | null, now: number) => {
    if (!t) return '';
    const s = Math.max(0, Math.round((now - t) / 1000));
    return s < 10 ? 'just now' : s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)}m ago` : `${Math.round(s / 3600)}h ago`;
};

/**
 * Work handed in across all of a teacher's classes. "To grade" is what's
 * waiting, oldest first; "Graded" is the most recent grades, so the page
 * still shows the latest work when the queue is empty. Refreshes when it
 * opens, when you come back to the tab, and on demand.
 */
export const GradingQueue: React.FC<{
    classes: TeacherClassData[];
    loaded: boolean;
    onRefresh?: () => void;
    refreshing?: boolean;
    updatedAt?: number | null;
    failed?: boolean;
}> = ({ classes, loaded, onRefresh, refreshing = false, updatedAt = null, failed = false }) => {
    const [tab, setTab] = useState<Tab>('waiting');
    const [now, setNow] = useState(Date.now());

    // Fetch fresh submissions every time the page opens.
    useEffect(() => { onRefresh?.(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { const id = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(id); }, []);

    type Row = { s: Submission; c: TeacherClassData };
    const rows: Row[] = classes.flatMap(c => {
        const live = new Set(c.assignments.map(a => a.id));
        return c.submissions.filter(s => live.has(s.assignmentId) && s.submittedAt > 0).map(s => ({ s, c }));
    });
    const waiting = rows.filter(r => r.s.status === 'submitted').sort((x, y) => x.s.submittedAt - y.s.submittedAt);
    const graded = rows.filter(r => r.s.status === 'graded').sort((x, y) => (y.s.gradedAt ?? 0) - (x.s.gradedAt ?? 0)).slice(0, 30);
    const list = tab === 'waiting' ? waiting : graded;
    const assignmentOf = (r: Row) => r.c.assignments.find(a => a.id === r.s.assignmentId)!;
    const firstLoad = !loaded;

    const tabBtn = (id: Tab, label: string, count: number) => (
        <button
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`no-hover -mb-px h-10 border-b-2 text-sm ${tab === id ? 'border-amber-500 text-gray-900 dark:text-white font-medium' : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'}`}
        >
            {label} <span className={`ml-1 font-mono text-xs ${id === 'waiting' && count > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-gray-500'}`}>{firstLoad ? '…' : count}</span>
        </button>
    );

    const cols = 'grid grid-cols-[minmax(0,1fr)_6rem] md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_10rem_8rem_6rem] items-center gap-4';

    return (
        <Page width="wide">
            <PageHeader
                title="Grading"
                meta={firstLoad ? 'loading…' : `updated ${ago(updatedAt, now)}`}
                actions={onRefresh && (
                    <Button variant="secondary" onClick={onRefresh} disabled={refreshing}>{refreshing ? 'Refreshing…' : 'Refresh'}</Button>
                )}
            />

            {failed && !firstLoad && (
                <p className="mb-4 font-mono text-xs text-red-600 dark:text-red-400">Some classes didn't load. Refresh to try again.</p>
            )}

            <div className="flex gap-6 border-b border-gray-200 dark:border-gray-800 mb-4" role="tablist" aria-label="Grading">
                {tabBtn('waiting', 'To grade', waiting.length)}
                {tabBtn('graded', 'Recently graded', graded.length)}
            </div>

            {firstLoad ? (
                <Spinner label="Loading submissions" />
            ) : (
                <div className="rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden">
                    <div className={`${cols} px-4 h-9 text-xs text-gray-500 border-b border-gray-200 dark:border-gray-800`}>
                        <span>Student</span>
                        <span className="hidden md:block">Assignment</span>
                        <span className="hidden md:block">{tab === 'waiting' ? 'Handed in' : 'Graded'}</span>
                        <span className="hidden md:block">Check</span>
                        <span className="text-right">{tab === 'waiting' ? '' : 'Score'}</span>
                    </div>
                    {list.length === 0 ? (
                        <div className="px-4 py-10 text-center text-sm text-gray-500">
                            {tab === 'waiting'
                                ? <>Everything handed in is graded.{graded.length > 0 && <> <button onClick={() => setTab('graded')} className="no-hover text-gray-900 dark:text-white underline underline-offset-2">See recent grades</button>.</>}</>
                                : 'No grades yet.'}
                        </div>
                    ) : list.map(r => {
                        const a = assignmentOf(r);
                        const s = r.s;
                        return (
                            <Link
                                key={s.id}
                                to={`/teacher/${r.c.classroom.classId}/assignments/${a.id}?student=${s.studentId}`}
                                className={`no-hover ${cols} px-4 py-2.5 border-t first:border-t-0 border-gray-100 dark:border-gray-800/80 hover:bg-gray-50 dark:hover:bg-gray-800/40 text-sm`}
                            >
                                <span className="min-w-0">
                                    <span className="block truncate text-gray-900 dark:text-white">{s.studentName}</span>
                                    <span className="block truncate text-xs text-gray-500 md:hidden">{assignmentTitle(a)}</span>
                                </span>
                                <span className="hidden md:block min-w-0">
                                    <span className="block truncate text-gray-800 dark:text-gray-200">{assignmentTitle(a)}</span>
                                    <span className="block truncate text-xs text-gray-500">{[r.c.classroom.className, assignmentSubtitle(a)].filter(Boolean).join(' · ')}</span>
                                </span>
                                <span className="hidden md:block font-mono text-xs text-gray-500">
                                    {when(tab === 'waiting' ? s.submittedAt : (s.gradedAt ?? s.submittedAt))}
                                    {tab === 'waiting' && s.late && <span className="ml-1.5 text-amber-600 dark:text-amber-400">late</span>}
                                    {tab === 'waiting' && s.gradedAt !== undefined && <span className="ml-1.5 text-amber-600 dark:text-amber-400">resubmitted</span>}
                                </span>
                                <span className={`hidden md:block font-mono text-xs ${s.passed ? 'text-green-600 dark:text-green-400' : 'text-gray-500'}`}>{s.passed ? 'passed' : 'not passed'}</span>
                                <span className="text-right font-mono text-xs">
                                    {tab === 'waiting'
                                        ? <span className="text-gray-900 dark:text-white">Grade</span>
                                        : <span className="text-gray-900 dark:text-white">{typeof s.score === 'number' ? `${s.score}/${assignmentPoints(a)}` : '—'}</span>}
                                </span>
                            </Link>
                        );
                    })}
                </div>
            )}
        </Page>
    );
};
