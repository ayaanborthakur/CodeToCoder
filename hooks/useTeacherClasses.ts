import { useCallback, useEffect, useState } from 'react';
import type { Assignment, Classroom, Submission, User } from '../types';

export interface TeacherClassData {
    classroom: Classroom;
    assignments: Assignment[];
    submissions: Submission[];
}

/**
 * A teacher's active classes with their assignments and submissions, for the
 * sidebar's class list and "To grade" count, the grading queue and the
 * calendar. Students and signed-out users get empty data.
 */
export const useTeacherClasses = (user: User | null) => {
    const [classes, setClasses] = useState<TeacherClassData[]>([]);
    // Which teacher the data is for. Before sign-in finishes there is no
    // teacher yet, and an empty list then must not read as "nothing to grade".
    const [loadedFor, setLoadedFor] = useState<string | null | undefined>(undefined);
    const [refreshing, setRefreshing] = useState(false);
    const [updatedAt, setUpdatedAt] = useState<number | null>(null);
    const [failed, setFailed] = useState(false);
    const teacherId = user?.role === 'teacher' ? user.id : null;
    const loaded = loadedFor === teacherId && loadedFor !== undefined;

    const reload = useCallback(async () => {
        if (!teacherId) { setClasses([]); setLoadedFor(null); return; }
        setRefreshing(true);
        const [{ listTeacherClassrooms }, { listAssignmentsForClassroom }, { listSubmissionsForClassroom }] = await Promise.all([
            import('../services/classroomService'),
            import('../services/assignmentsService'),
            import('../services/submissionsService'),
        ]);
        let anyFailed = false;
        try {
            const list = (await listTeacherClassrooms(teacherId)).filter(c => !c.archived);
            const data = await Promise.all(list.map(async classroom => ({
                classroom,
                assignments: await listAssignmentsForClassroom(classroom.classId).catch(() => { anyFailed = true; return [] as Assignment[]; }),
                submissions: await listSubmissionsForClassroom(classroom.classId).catch(() => { anyFailed = true; return [] as Submission[]; }),
            })));
            setClasses(data);
        } catch {
            anyFailed = true;
            // Keep what we had rather than blanking the queue on a network blip.
        } finally {
            setFailed(anyFailed);
            setUpdatedAt(Date.now());
            setLoadedFor(teacherId);
            setRefreshing(false);
        }
    }, [teacherId]);

    // Coming back to the tab picks up work handed in meanwhile.
    useEffect(() => {
        if (!teacherId) return;
        let last = Date.now();
        const onFocus = () => {
            if (document.visibilityState !== 'visible' || Date.now() - last < 30_000) return;
            last = Date.now();
            reload();
        };
        window.addEventListener('focus', onFocus);
        document.addEventListener('visibilitychange', onFocus);
        return () => { window.removeEventListener('focus', onFocus); document.removeEventListener('visibilitychange', onFocus); };
    }, [teacherId, reload]);

    useEffect(() => { reload(); }, [reload]);

    // Archiving, restoring or deleting a class elsewhere in the app.
    useEffect(() => {
        const onChange = () => { reload(); };
        window.addEventListener('c2c:classes-changed', onChange);
        return () => window.removeEventListener('c2c:classes-changed', onChange);
    }, [reload]);

    // Handed in and not graded yet (including resubmissions after a grade).
    // Work on deleted assignments doesn't count.
    const toGrade = classes.reduce((n, c) => {
        const live = new Set(c.assignments.map(a => a.id));
        return n + c.submissions.filter(s => s.status === 'submitted' && s.submittedAt > 0 && live.has(s.assignmentId)).length;
    }, 0);

    return { classes, loaded, toGrade, reload, refreshing, updatedAt, failed };
};
