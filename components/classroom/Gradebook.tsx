import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Table2 } from 'lucide-react';
import type { Assignment, Module, Submission } from '../../types';
import type { AssignmentState, StudentProgress } from '../../services/classroomProgressService';
import { assignmentState, assignmentTargets, isAssignmentDone } from '../../services/classroomProgressService';
import { assignmentPoints } from '../../services/assignmentsService';
import { submissionId } from '../../services/submissionsService';
import { assignmentTitle } from '../../utils/assignmentDisplay';
import { Button, EmptyState, LinkButton } from '../ui';

interface Cell { state: AssignmentState | 'not-assigned'; score: number | null }

// Plain ruled grid: scores in mono, and only missing work highlighted.
const CELL_TONE: Record<Cell['state'], string> = {
    graded: '',
    submitted: '',
    late: '',
    missing: '',
    todo: '',
    'not-assigned': '',
};
const PRACTICE = '__practice';

const pct = (earned: number, possible: number) => (possible > 0 ? Math.round((earned / possible) * 100) : null);

/**
 * Students down the side, assignments across the top. Each cell shows the
 * score, or where the student is if it isn't graded; clicking opens grading.
 */
export const Gradebook: React.FC<{
    base: string;
    className: string;
    assignments: Assignment[];
    students: StudentProgress[];
    submissions: Map<string, Submission>;
    modules?: Module[];
}> = ({ base, className, assignments, students, submissions, modules = [] }) => {
    const navigate = useNavigate();
    const [filter, setFilter] = useState('');
    const moduleOf = (a: Assignment) => (a.kind === 'practice' ? PRACTICE : a.moduleId ?? modules.find(m => m.lessons.some(l => l.id === a.lessonId))?.id ?? '');
    const filters = useMemo(() => {
        const used = new Set(assignments.map(moduleOf));
        const list = modules.filter(m => used.has(m.id)).map(m => ({ id: m.id, title: m.title }));
        if (used.has(PRACTICE)) list.push({ id: PRACTICE, title: 'Practice' });
        return list;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [assignments, modules]);
    const columns = useMemo(
        () => [...assignments]
            .filter(a => !filter || moduleOf(a) === filter)
            .sort((a, b) => (a.dueAt ?? a.assignedAt) - (b.dueAt ?? b.assignedAt)),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [assignments, filter, modules],
    );

    const grid = useMemo(() => students.map(s => {
        const cells: Cell[] = columns.map(a => {
            if (!assignmentTargets(a, s.uid)) return { state: 'not-assigned', score: null };
            const sub = submissions.get(submissionId(a.id, s.uid));
            const finished = isAssignmentDone(a, s.completedLessons, s.completedPractice);
            return { state: assignmentState(a, sub, finished), score: typeof sub?.score === 'number' ? sub.score : null };
        });
        // Total counts graded work plus missing work (as zero), like most gradebooks.
        let earned = 0;
        let possible = 0;
        cells.forEach((c, i) => {
            if (c.score !== null) { earned += c.score; possible += assignmentPoints(columns[i]); }
            else if (c.state === 'missing') { possible += assignmentPoints(columns[i]); }
        });
        return { student: s, cells, total: pct(earned, possible) };
    }), [students, columns, submissions]);

    const columnAverage = (i: number) => {
        const scores = grid.map(r => r.cells[i].score).filter((x): x is number => x !== null);
        if (!scores.length) return null;
        return pct(scores.reduce((a, b) => a + b, 0), scores.length * assignmentPoints(columns[i]));
    };

    const exportCsv = () => {
        const quote = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
        const header = ['Student', 'Username', ...columns.map(a => `${assignmentTitle(a)} (${assignmentPoints(a)})`), 'Total %'];
        const lines = grid.map(r => [
            r.student.name,
            r.student.username,
            ...r.cells.map(c => (c.score !== null ? c.score : c.state === 'missing' ? 'Missing' : c.state === 'not-assigned' ? '' : c.state === 'todo' ? '' : 'Submitted')),
            r.total ?? '',
        ]);
        const csv = [header, ...lines].map(row => row.map(quote).join(',')).join('\n');
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `${className.replace(/[^\w-]+/g, '_')}_grades.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    if (assignments.length === 0 || students.length === 0) {
        return (
            <EmptyState
                size="lg"
                icon={<Table2 />}
                title={assignments.length === 0 ? 'No assignments yet' : 'No students yet'}
                description="The gradebook fills in as you assign work and students hand it in."
                action={assignments.length === 0
                    ? <LinkButton size="lg" variant="primary" to={`${base}/assignments/new`}>Add an assignment</LinkButton>
                    : <LinkButton size="lg" variant="primary" to={`${base}/students`}>Go to Students</LinkButton>}
            />
        );
    }

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                    {filters.length > 1 && (
                        <label className="flex items-center gap-2 text-base font-medium text-gray-700 dark:text-gray-300">
                            Show
                            <select value={filter} onChange={e => setFilter(e.target.value)} className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2.5 text-base text-gray-900 dark:text-white">
                                <option value="">All assignments</option>
                                {filters.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
                            </select>
                        </label>
                    )}
                    <p className="text-sm text-gray-600 dark:text-gray-400"><span className="ink-mark font-mono text-xs text-gray-900 dark:text-white">missing</span> past due, not handed in</p>
                </div>
                <Button icon={<Download className="w-4 h-4" />} onClick={exportCsv}>Export CSV</Button>
            </div>
            <p className="text-base text-gray-500 dark:text-gray-400 mb-4">Click a cell to grade it. Missing work counts as zero in the total.</p>
            <div className="overflow-x-auto border-t border-gray-900 dark:border-gray-200">
                <table className="min-w-full text-base border-separate border-spacing-0">
                    <thead>
                        <tr>
                            <th scope="col" className="sticky left-0 z-10 bg-white dark:bg-gray-950 text-left px-5 py-4 font-semibold text-gray-700 dark:text-gray-300 border-b border-gray-900 dark:border-gray-200 min-w-[220px] align-bottom">Student</th>
                            {columns.map(a => (
                                <th key={a.id} scope="col" className="bg-white dark:bg-gray-950 px-4 py-4 font-medium text-sm text-gray-500 dark:text-gray-400 border-b border-gray-900 dark:border-gray-200 min-w-[140px] max-w-[200px] text-left align-bottom">
                                    <button onClick={() => navigate(`${base}/assignments/${a.id}`)} className="no-hover block w-full text-left hover:text-gray-900 dark:hover:text-white hover:underline">
                                        <span className="block truncate" title={assignmentTitle(a)}>{assignmentTitle(a)}</span>
                                        <span className="block mt-0.5 font-mono text-xs font-normal text-gray-500 dark:text-gray-400">
                                            {a.dueAt ? new Date(a.dueAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'No due date'} · {assignmentPoints(a)} pts
                                        </span>
                                    </button>
                                </th>
                            ))}
                            <th scope="col" className="bg-white dark:bg-gray-950 px-5 py-4 font-medium text-sm text-gray-500 dark:text-gray-400 border-b border-gray-900 dark:border-gray-200 text-right align-bottom">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        {grid.map(r => (
                            <tr key={r.student.uid} className="group">
                                <th scope="row" className="sticky left-0 z-10 bg-white dark:bg-gray-950 group-hover:bg-gray-50 dark:group-hover:bg-gray-900 text-left px-5 py-3 font-medium text-gray-900 dark:text-white border-b border-gray-200 dark:border-gray-800 whitespace-nowrap">
                                    {r.student.name}
                                    {!r.student.name.startsWith('@') && <span className="block text-sm font-normal text-gray-500 dark:text-gray-400">@{r.student.username}</span>}
                                </th>
                                {r.cells.map((c, i) => (
                                    <td key={columns[i].id} className={`border-b border-gray-200 dark:border-gray-800 p-0 font-mono text-sm group-hover:bg-gray-50 dark:group-hover:bg-gray-900 ${CELL_TONE[c.score !== null ? 'graded' : c.state]}`}>
                                        {c.state === 'not-assigned' ? (
                                            <span className="block px-4 py-4 text-gray-300 dark:text-gray-600" aria-label="Not assigned">·</span>
                                        ) : (
                                            <button
                                                onClick={() => navigate(`${base}/assignments/${columns[i].id}?student=${r.student.uid}`)}
                                                className="no-hover block w-full px-4 py-4 text-left hover:ring-1 hover:ring-inset hover:ring-gray-900 dark:hover:ring-gray-200"
                                            >
                                                <CellLabel cell={c} points={assignmentPoints(columns[i])} />
                                            </button>
                                        )}
                                    </td>
                                ))}
                                <td className="border-b border-gray-200 dark:border-gray-800 px-5 py-4 text-right font-mono font-medium tabular-nums text-gray-900 dark:text-white group-hover:bg-gray-50 dark:group-hover:bg-gray-900">
                                    {r.total === null ? '—' : `${r.total}%`}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot>
                        <tr>
                            <th scope="row" className="sticky left-0 z-10 bg-white dark:bg-gray-950 text-left px-5 py-4 font-medium text-gray-600 dark:text-gray-400 border-b border-gray-900 dark:border-gray-200">Class average</th>
                            {columns.map((a, i) => {
                                const avg = columnAverage(i);
                                return <td key={a.id} className="bg-white dark:bg-gray-950 px-4 py-4 font-mono text-sm tabular-nums text-gray-600 dark:text-gray-400 border-b border-gray-900 dark:border-gray-200">{avg === null ? '—' : `${avg}%`}</td>;
                            })}
                            <td className="bg-white dark:bg-gray-950 border-b border-gray-900 dark:border-gray-200" />
                        </tr>
                    </tfoot>
                </table>
            </div>
        </>
    );
};

const CellLabel: React.FC<{ cell: Cell; points: number }> = ({ cell, points }) => {
    if (cell.score !== null) return <span className="tabular-nums text-gray-900 dark:text-white">{cell.score} / {points}</span>;
    switch (cell.state) {
        case 'submitted': return <span className="underline text-gray-900 dark:text-white">grade</span>;
        case 'late': return <span className="underline text-gray-900 dark:text-white">grade (late)</span>;
        case 'missing': return <span className="ink-mark text-gray-900 dark:text-white">missing</span>;
        default: return <span className="text-gray-400">—</span>;
    }
};
