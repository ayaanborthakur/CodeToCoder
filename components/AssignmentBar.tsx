import React, { useState } from 'react';
import type { Assignment, Submission } from '../types';
import { assignmentPoints } from '../services/assignmentsService';
import { assignmentState, STATE_LABEL, STATE_TONE } from '../services/classroomProgressService';
import { dueLabel } from '../utils/assignmentDisplay';
import { Button, Pill } from './ui';

/**
 * Shown above the editor when the open lesson or practice item is assigned:
 * due date, where the student is with it, the teacher's grade and feedback,
 * and a button to hand the current code in.
 */
/**
 * Hands the code in the editor to the teacher. Sits next to Run in the
 * editor toolbar, as in the Workbench drawing.
 */
export const AssignmentSubmitButton: React.FC<{
    submission: Submission | undefined;
    onSubmit: () => Promise<void>;
    closed?: boolean;
}> = ({ submission, onSubmit, closed = false }) => {
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [justSent, setJustSent] = useState(false);
    const handed = !!submission && submission.submittedAt > 0;
    const handle = async () => {
        setError(null);
        setSubmitting(true);
        try {
            await onSubmit();
            setJustSent(true);
            setTimeout(() => setJustSent(false), 2500);
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : "Couldn't submit. Check your connection and try again.");
        } finally {
            setSubmitting(false);
        }
    };
    return (
        <span className="inline-flex items-center gap-2">
            {error && <span className="hidden md:inline text-xs text-red-600 dark:text-red-400 max-w-[14rem] truncate" role="alert" title={error}>{error}</span>}
            <button
                onClick={handle}
                disabled={closed || submitting}
                title={closed ? "Past due. Your teacher isn't accepting late work." : "Hand in the code that's in the editor now"}
                className="no-hover h-8 px-3 rounded-md text-sm font-semibold bg-gray-900 text-white hover:bg-gray-700 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
                {submitting ? 'Submitting…' : justSent ? 'Submitted' : handed ? 'Resubmit' : 'Submit'}
            </button>
        </span>
    );
};

export const AssignmentBar: React.FC<{
    assignment: Assignment;
    submission: Submission | undefined;
    finished: boolean;
    /** Past due and the class doesn't take late work. */
    closed?: boolean;
    /** Extra control on the right, e.g. Submit where there is no editor toolbar (quizzes). */
    action?: React.ReactNode;
}> = ({ assignment, submission, finished, closed = false, action }) => {
    const [showFeedback, setShowFeedback] = useState(true);
    const state = assignmentState(assignment, submission, finished);
    const due = dueLabel(assignment.dueAt);
    const points = assignmentPoints(assignment);
    const graded = submission?.gradedAt !== undefined && typeof submission.score === 'number';

    return (
        <div className="flex-shrink-0 border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2">
                <span className="text-sm font-semibold text-gray-900 dark:text-white">Assignment</span>
                {state === 'todo' && <Pill tone={due.tone}>{due.text}</Pill>}
                <Pill tone={STATE_TONE[state]}>{STATE_LABEL[state]}</Pill>
                {graded && (
                    <span className="text-sm font-bold tabular-nums text-gray-900 dark:text-white">{submission!.score} / {points}</span>
                )}
                {!graded && <span className="text-xs text-gray-500 dark:text-gray-400">{points} points</span>}
                <div className="ml-auto flex items-center gap-2">
                    {closed && <span className="text-xs font-medium text-red-700 dark:text-red-400">Closed: no late work</span>}
                    {submission?.feedback && (
                        <Button size="sm" variant="ghost" onClick={() => setShowFeedback(v => !v)} aria-expanded={showFeedback}>
                            Feedback
                        </Button>
                    )}
                    {action}
                </div>
            </div>
            {submission?.feedback && showFeedback && (
                <div className="px-4 pb-3">
                    <div className="rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 px-3 py-2 text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap">
                        <span className="font-semibold text-gray-900 dark:text-white">Teacher feedback: </span>{submission.feedback}
                    </div>
                </div>
            )}
        </div>
    );
};
