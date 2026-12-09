import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
    Copy,
    CheckCheck,
    CheckCircle2,
    RefreshCw,
    AlertCircle,
    ChevronDown,
    ChevronRight,
    Plus,
    ClipboardList,
    Calendar,
    Lock,
    Unlock,
    Archive,
    UserMinus,
    UserPlus,
    Users,
    X,
    Maximize2,
    Megaphone,
    Dumbbell,
    ChevronLeft,
    LayoutDashboard,
    Table2,
    Activity,
    Settings,
    Search,
} from 'lucide-react';
import {
    getClassroom,
    createClassroom,
    listTeacherClassrooms,
    setStudentUnlockedCourses,
    removeStudentFromClassroom,
} from '../services/classroomService';
import { listAssignmentsForClassroom, deleteAssignment, updateAssignment, assignmentPoints } from '../services/assignmentsService';
import { listSubmissionsForClassroom, submissionId } from '../services/submissionsService';
import { listPostsForClassroom, createPost, deletePost, setPostPinned } from '../services/postsService';
import {
    loadClassroomStudents,
    assignmentTargets,
    isAssignmentDone,
    assignmentState,
    STATE_LABEL,
    STATE_TONE,
    DAY_MS,
    type StudentProgress,
} from '../services/classroomProgressService';
import type { Classroom, Module, Assignment, Post, School, Submission } from '../types';
import { COURSES } from '../data/coursesData';
import { AssignDialog, type AssignTarget } from './AssignDialog';
import { AssignmentDetail } from './classroom/AssignmentDetail';
import { Gradebook } from './classroom/Gradebook';
import { LiveActivity } from './classroom/LiveActivity';
import { ClassPacing } from './classroom/ClassPacing';
import { ClassActions } from './classroom/ClassActions';
import { CurriculumPicker } from './classroom/CurriculumPicker';
import { StreamView } from './StreamView';
import { ClassroomSettingsModal } from './ClassroomSettingsModal';
import { assignmentTitle, assignmentSubtitle, dueLabel } from '../utils/assignmentDisplay';
import { getSchool, listSchoolsForRegistrar, listPendingJoinRequests, approveSchoolJoin, rejectSchoolJoin, type PendingSchoolJoin } from '../services/schoolService';
import {
    Page,
    Section,
    Card,
    List,
    Button,
    LinkButton,
    RouteTabs,
    Pill,
    Stat,
    ProgressBar,
    Avatar,
    EmptyState,
    Alert,
    Spinner,
    inputClass,
} from './ui';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const timeAgo = (ts: number | null): string => {
    if (!ts) return 'Not yet';
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60_000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
};

// Courses other than Python Basics — those a teacher might grant early access to.
const GRANTABLE_COURSES = COURSES.filter(c => c.prerequisiteCourseId !== null);

const INACTIVE_AFTER_MS = 7 * DAY_MS;

type ClassTab = 'overview' | 'activity' | 'assignments' | 'gradebook' | 'students' | 'stream' | 'settings';
const CLASS_TABS: ClassTab[] = ['overview', 'activity', 'assignments', 'gradebook', 'students', 'stream', 'settings'];

type Submissions = Map<string, Submission>;

interface AssignmentStatus {
    targeted: StudentProgress[];
    /** Handed in (submitted, late or graded). */
    done: StudentProgress[];
    pending: StudentProgress[];
    /** Handed in but not graded yet. */
    toGrade: number;
}

const statusFor = (a: Assignment, students: StudentProgress[], submissions: Submissions): AssignmentStatus => {
    const targeted = students.filter(s => assignmentTargets(a, s.uid));
    const states = new Map(targeted.map(s => [
        s.uid,
        assignmentState(a, submissions.get(submissionId(a.id, s.uid)), isAssignmentDone(a, s.completedLessons, s.completedPractice)),
    ]));
    const done = targeted.filter(s => ['submitted', 'late', 'graded'].includes(states.get(s.uid)!));
    return {
        targeted,
        done,
        pending: targeted.filter(s => !done.includes(s)),
        toGrade: targeted.filter(s => ['submitted', 'late'].includes(states.get(s.uid)!)).length,
    };
};

// ─── Entry: picks the classes list or a single class from the URL ────────────

interface TeacherDashboardProps {
    modules: Module[];
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({ modules }) => {
    const { user } = useAuth();
    const { classId } = useParams<{ classId?: string }>();
    const [classrooms, setClassrooms] = useState<Classroom[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const loadClassrooms = useCallback(async () => {
        if (!user) return;
        try {
            setClassrooms(await listTeacherClassrooms(user.id));
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : 'Could not load your classes.');
            setClassrooms([]);
        }
    }, [user]);

    useEffect(() => { loadClassrooms(); }, [loadClassrooms]);

    if (!user) return null;
    if (classrooms === null) return <Page><Spinner label="Loading classes" /></Page>;

    if (!classId) {
        return (
            <ClassesList
                classrooms={classrooms}
                error={error}
                onCreated={(c) => setClassrooms(prev => [...(prev ?? []), c])}
                onChanged={(id, patch) => { setClassrooms(prev => (prev ?? []).map(c => c.classId === id ? { ...c, ...patch } : c)); notifyClassesChanged(); }}
                onDeleted={(id) => { setClassrooms(prev => (prev ?? []).filter(c => c.classId !== id)); notifyClassesChanged(); }}
            />
        );
    }

    const classroom = classrooms.find(c => c.classId === classId);
    if (!classroom) return <Navigate to="/teacher" replace />;

    return (
        <ClassView
            key={classroom.classId}
            classroom={classroom}
            modules={modules}
            onClassroomChange={(patch) => { setClassrooms(prev => (prev ?? []).map(c => c.classId === classId ? { ...c, ...patch } : c)); if ('archived' in patch || 'className' in patch) notifyClassesChanged(); }}
            onClassroomRemoved={() => { setClassrooms(prev => (prev ?? []).filter(c => c.classId !== classId)); notifyClassesChanged(); }}
        />
    );
};

/** Tell the sidebar and Home to reload the class list. */
const notifyClassesChanged = () => window.dispatchEvent(new Event('c2c:classes-changed'));

// ─── Classes list ────────────────────────────────────────────────────────────

const ClassesList: React.FC<{
    classrooms: Classroom[];
    error: string | null;
    onCreated: (c: Classroom) => void;
    onChanged: (classId: string, patch: Partial<Classroom>) => void;
    onDeleted: (classId: string) => void;
}> = ({ classrooms, error, onCreated, onChanged, onDeleted }) => {
    const { user, refreshUser } = useAuth();
    const navigate = useNavigate();
    const [creating, setCreating] = useState(classrooms.length === 0);
    const [name, setName] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [createError, setCreateError] = useState<string | null>(null);
    const [showArchived, setShowArchived] = useState(false);
    const school = useTeacherSchool();

    const active = classrooms.filter(c => !c.archived);
    const archived = classrooms.filter(c => c.archived);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !name.trim()) return;
        setSubmitting(true);
        setCreateError(null);
        try {
            const created = await createClassroom(user.id, user.name, name.trim());
            await refreshUser();
            onCreated(created);
            navigate(`/teacher/${created.classId}/overview`);
        } catch (err: unknown) {
            setCreateError(err instanceof Error ? err.message : 'Could not create the class.');
            setSubmitting(false);
        }
    };

    const totalStudents = active.reduce((sum, c) => sum + (Array.isArray(c.studentIds) ? c.studentIds.length : 0), 0);

    return (
        <Page width="full">
            <header className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="min-w-0">
                    <p className="text-base font-medium text-gray-500 dark:text-gray-400">Teacher</p>
                    <h1 className="mt-1 text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white">Your classes</h1>
                    <p className="mt-2 text-base sm:text-lg text-gray-600 dark:text-gray-400">
                        {active.length === 0
                            ? 'Create a class to get a join code for your students.'
                            : `${active.length} ${active.length === 1 ? 'class' : 'classes'} · ${totalStudents} ${totalStudents === 1 ? 'student' : 'students'}. Open a class to manage students, assignments and grades.`}
                    </p>
                </div>
                {!creating && (
                    <Button variant="primary" size="lg" icon={<Plus className="w-5 h-5" />} onClick={() => setCreating(true)} className="flex-shrink-0">
                        Create a class
                    </Button>
                )}
            </header>

            {error && <Alert tone="danger" icon={<AlertCircle className="w-4 h-4" />} className="mb-6">{error}</Alert>}

            {creating && (
                <Card className="mb-8 !p-6 sm:!p-8">
                    <div className={classrooms.length === 0 ? 'grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-8 items-start' : ''}>
                        <form onSubmit={handleCreate} className="space-y-4">
                            <h2 className="text-xl font-bold text-gray-900 dark:text-white">{classrooms.length === 0 ? 'Create your first class' : 'New class'}</h2>
                            <div>
                                <label htmlFor="new-class-name" className="block text-base font-semibold text-gray-800 dark:text-gray-200 mb-2">Class name</label>
                                <input
                                    id="new-class-name"
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className={`${inputClass} !text-base !px-4 !py-3`}
                                    placeholder="e.g. Grade 8 Python, Period 3"
                                    maxLength={60}
                                    autoFocus
                                />
                                <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">Students see this name when they join.</p>
                            </div>
                            {createError && <p className="text-sm text-red-600 dark:text-red-400">{createError}</p>}
                            <div className="flex gap-2 justify-end">
                                {classrooms.length > 0 && (
                                    <Button variant="ghost" size="lg" onClick={() => { setCreating(false); setName(''); }}>Cancel</Button>
                                )}
                                <Button type="submit" variant="primary" size="lg" loading={submitting} disabled={!name.trim()}>
                                    Create class
                                </Button>
                            </div>
                        </form>
                        {classrooms.length === 0 && (
                            <ol className="space-y-4 lg:border-l lg:border-gray-200 lg:dark:border-gray-700 lg:pl-8">
                                {[
                                    { icon: <Users className="w-5 h-5" />, title: 'Create a class', body: 'You get a 6-letter join code right away.' },
                                    { icon: <UserPlus className="w-5 h-5" />, title: 'Invite students', body: 'Show the code on your projector. Students enter it under Class.' },
                                    { icon: <ClipboardList className="w-5 h-5" />, title: 'Assign and grade', body: 'Assign lessons or your own problems, then grade in the gradebook.' },
                                ].map((step, i) => (
                                    <li key={step.title} className="flex gap-4">
                                        <span className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300 flex items-center justify-center flex-shrink-0" aria-hidden="true">{step.icon}</span>
                                        <div>
                                            <div className="text-base font-semibold text-gray-900 dark:text-white">{i + 1}. {step.title}</div>
                                            <div className="text-base text-gray-600 dark:text-gray-400">{step.body}</div>
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </div>
                </Card>
            )}

            {school.pending.length > 0 && (
                <div className="mb-8">
                    <PendingJoins school={school} />
                </div>
            )}

            {active.length > 0 && (
                <ul className="grid gap-6 md:grid-cols-2 2xl:grid-cols-3">
                    {active.map((c, i) => <ClassCard key={c.classId} index={i} classroom={c} teacherId={user?.id ?? ''} onChanged={p => onChanged(c.classId, p)} onDeleted={() => onDeleted(c.classId)} />)}
                </ul>
            )}

            {archived.length > 0 && (
                <section className="mt-10">
                    <button
                        onClick={() => setShowArchived(s => !s)}
                        className="no-hover flex items-center gap-2 text-base font-semibold text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white py-2"
                        aria-expanded={showArchived}
                    >
                        {showArchived ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                        Archived classes ({archived.length})
                    </button>
                    {showArchived && (
                        <ul className="mt-4 grid gap-6 md:grid-cols-2 2xl:grid-cols-3">
                            {archived.map((c, i) => <ClassCard key={c.classId} index={i} classroom={c} teacherId={user?.id ?? ''} onChanged={p => onChanged(c.classId, p)} onDeleted={() => onDeleted(c.classId)} />)}
                        </ul>
                    )}
                </section>
            )}
        </Page>
    );
};

// Solid blues only (no gradients), matching the class colours on Home.
const CLASS_COLORS = ['bg-cyan-600', 'bg-sky-700', 'bg-blue-700', 'bg-cyan-800', 'bg-slate-600', 'bg-sky-500'];

const ClassCard: React.FC<{
    classroom: Classroom;
    index: number;
    teacherId: string;
    onChanged: (patch: Partial<Classroom>) => void;
    onDeleted: () => void;
}> = ({ classroom, index, teacherId, onChanged, onDeleted }) => {
    const count = Array.isArray(classroom.studentIds) ? classroom.studentIds.length : 0;
    const base = `/teacher/${classroom.classId}`;
    const color = classroom.archived ? 'bg-gray-400 dark:bg-gray-600' : CLASS_COLORS[index % CLASS_COLORS.length];
    return (
        <li className="group relative flex flex-col rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden hover:border-cyan-400 dark:hover:border-cyan-600 hover:shadow-md transition-shadow">
            <div className={`h-2 ${color}`} aria-hidden="true" />
            <div className="flex items-start gap-4 p-6 pb-4">
                <div className={`w-12 h-12 rounded-xl ${color} text-white text-xl font-bold flex items-center justify-center flex-shrink-0`} aria-hidden="true">
                    {classroom.archived ? <Archive className="w-6 h-6" /> : (classroom.className || '?').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                    <Link to={`${base}/overview`} className="no-hover block text-xl font-bold text-gray-900 dark:text-white truncate after:absolute after:inset-0 after:content-['']">
                        {classroom.className}
                    </Link>
                    <p className="mt-0.5 text-base text-gray-600 dark:text-gray-400 truncate">
                        {classroom.description || (classroom.archived ? 'Archived' : 'No description')}
                    </p>
                </div>
                {/* Sits above the card-wide link so the menu stays clickable. */}
                <div className="relative z-10 -mr-2 -mt-1"><ClassActions classroom={classroom} teacherId={teacherId} onChanged={onChanged} onDeleted={onDeleted} /></div>
            </div>
            <dl className="grid grid-cols-2 gap-4 px-6 pb-5">
                <div>
                    <dt className="text-sm text-gray-500 dark:text-gray-400">Students</dt>
                    <dd className="text-2xl font-bold tabular-nums text-gray-900 dark:text-white">{count}</dd>
                </div>
                <div>
                    <dt className="text-sm text-gray-500 dark:text-gray-400">Join code</dt>
                    <dd className="font-mono text-xl font-bold tracking-[0.2em] text-gray-900 dark:text-white">{classroom.joinCode}</dd>
                </div>
            </dl>
            <div className="relative z-10 mt-auto flex flex-wrap items-center gap-x-1 gap-y-1 border-t border-gray-100 dark:border-gray-700 px-4 py-3">
                {[
                    { to: `${base}/students`, label: 'Students' },
                    { to: `${base}/assignments`, label: 'Assignments' },
                    { to: `${base}/gradebook`, label: 'Gradebook' },
                ].map(l => (
                    <Link key={l.to} to={l.to} className="no-hover px-3 py-2 rounded-lg text-base font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white">
                        {l.label}
                    </Link>
                ))}
                <Link to={`${base}/overview`} className="no-hover ml-auto inline-flex items-center gap-1 px-3 py-2 rounded-lg text-base font-semibold text-cyan-700 dark:text-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-900/20">
                    Open <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </Link>
            </div>
        </li>
    );
};

// ─── School (registrar) ──────────────────────────────────────────────────────

const useTeacherSchool = () => {
    const { user } = useAuth();
    const [school, setSchool] = useState<School | null>(null);
    const [pending, setPending] = useState<PendingSchoolJoin[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [actingOn, setActingOn] = useState<{ uid: string; mode: 'approve' | 'reject' } | null>(null);

    useEffect(() => {
        if (!user?.id) return;
        let cancelled = false;
        (async () => {
            try {
                let s: School | null = null;
                if (user.schoolId) s = await getSchool(user.schoolId);
                if (!s) s = (await listSchoolsForRegistrar(user.id))[0] ?? null;
                if (cancelled) return;
                setSchool(s);
                // Only the registrar may read join requests (rule-enforced).
                if (s && s.registrarId === user.id) {
                    const list = await listPendingJoinRequests(s.id).catch(() => []);
                    if (!cancelled) setPending(list);
                }
            } catch { /* non-fatal: the school card just shows "not registered" */ }
        })();
        return () => { cancelled = true; };
    }, [user?.id, user?.schoolId]);

    const act = async (uid: string, mode: 'approve' | 'reject') => {
        setActingOn({ uid, mode });
        const previous = pending;
        setPending(prev => prev.filter(p => p.userId !== uid));
        try {
            if (mode === 'approve') await approveSchoolJoin(uid);
            else await rejectSchoolJoin(uid);
        } catch (e: unknown) {
            setPending(previous);
            setError(e instanceof Error ? e.message : `Could not ${mode} this student.`);
        } finally {
            setActingOn(null);
        }
    };

    return { school, pending, error, actingOn, act, isRegistrar: !!school && school.registrarId === user?.id };
};

const PendingJoins: React.FC<{ school: ReturnType<typeof useTeacherSchool> }> = ({ school }) => (
    <Card className="mt-3" padded={false}>
        <div className="flex items-center gap-2 px-5 py-3 border-b border-gray-100 dark:border-gray-700">
            <UserPlus className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                {school.pending.length} {school.pending.length === 1 ? 'student wants' : 'students want'} to join {school.school?.name}
            </h3>
        </div>
        {school.error && <Alert tone="danger" className="m-3">{school.error}</Alert>}
        <ul className="divide-y divide-gray-100 dark:divide-gray-700">
            {school.pending.map(p => {
                const busy = school.actingOn?.uid === p.userId;
                return (
                    <li key={p.userId} className="flex items-center gap-3 px-5 py-3">
                        <Avatar name={p.name} src={p.avatar} size="sm" />
                        <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-gray-900 dark:text-white truncate">{p.name}</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{p.username ? `@${p.username}` : (p.email ?? '')}</div>
                        </div>
                        <Button size="sm" variant="primary" loading={busy && school.actingOn?.mode === 'approve'} disabled={busy} onClick={() => school.act(p.userId, 'approve')}>
                            Approve
                        </Button>
                        <Button size="sm" variant="ghost" loading={busy && school.actingOn?.mode === 'reject'} disabled={busy} onClick={() => school.act(p.userId, 'reject')}>
                            Decline
                        </Button>
                    </li>
                );
            })}
        </ul>
    </Card>
);

// ─── A single class ──────────────────────────────────────────────────────────

const ClassView: React.FC<{
    classroom: Classroom;
    modules: Module[];
    onClassroomChange: (patch: Partial<Classroom>) => void;
    onClassroomRemoved: () => void;
}> = ({ classroom, modules, onClassroomChange, onClassroomRemoved }) => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { tab: tabParam, sub } = useParams<{ tab?: string; sub?: string }>();
    const tab: ClassTab = CLASS_TABS.includes(tabParam as ClassTab) ? (tabParam as ClassTab) : 'overview';

    const [students, setStudents] = useState<StudentProgress[] | null>(null);
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [posts, setPosts] = useState<Post[]>([]);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [codeCopied, setCodeCopied] = useState(false);
    const [projecting, setProjecting] = useState(false);
    const [inviting, setInviting] = useState(false);
    const [submissions, setSubmissions] = useState<Submissions>(new Map());
    const [assignTarget, setAssignTarget] = useState<AssignTarget | null>(null);

    const base = `/teacher/${classroom.classId}`;

    const load = useCallback(async () => {
        setRefreshing(true);
        try {
            // Re-read the classroom so studentIds is current.
            const fresh = (await getClassroom(classroom.classId)) ?? classroom;
            const [assignmentList, postList, studentList, submissionList] = await Promise.all([
                listAssignmentsForClassroom(fresh.classId),
                listPostsForClassroom(fresh.classId),
                loadClassroomStudents(fresh),
                // Older deployments may not allow reading submissions yet.
                listSubmissionsForClassroom(fresh.classId).catch(() => [] as Submission[]),
            ]);
            setAssignments(assignmentList);
            setPosts(postList);
            setStudents(studentList);
            setSubmissions(new Map(submissionList.map(x => [x.id, x])));
            if (fresh.studentIds?.length !== classroom.studentIds?.length) onClassroomChange({ studentIds: fresh.studentIds });
            setError(null);
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : 'Could not load this class.');
            setStudents(prev => prev ?? []);
        } finally {
            setRefreshing(false);
        }
    }, [classroom.classId]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => { load(); }, [load]);

    const copyJoinCode = () => {
        navigator.clipboard.writeText(classroom.joinCode).catch(() => {});
        setCodeCopied(true);
        setTimeout(() => setCodeCopied(false), 2000);
    };

    // ── Mutations (optimistic, with rollback) ──
    const handleDeleteAssignment = async (a: Assignment) => {
        if (!window.confirm(`Delete "${assignmentTitle(a)}"? Students will no longer see it.`)) return;
        const previous = assignments;
        setAssignments(prev => prev.filter(x => x.id !== a.id));
        if (sub === a.id) navigate(`${base}/assignments`);
        try {
            await deleteAssignment(classroom.classId, a.id);
        } catch (e: unknown) {
            setAssignments(previous);
            setError(e instanceof Error ? e.message : 'Could not delete the assignment.');
        }
    };

    const handleCreatePost = async (content: string) => {
        if (!user) return;
        const created = await createPost({ classroomId: classroom.classId, teacherId: user.id, teacherName: user.name, content });
        setPosts(prev => [created, ...prev]);
    };

    const handleDeletePost = async (p: Post) => {
        const previous = posts;
        setPosts(prev => prev.filter(x => x.id !== p.id));
        try {
            await deletePost(classroom.classId, p.id);
        } catch (e: unknown) {
            setPosts(previous);
            setError(e instanceof Error ? e.message : 'Could not delete the post.');
        }
    };

    const handleTogglePin = async (p: Post) => {
        const next = !p.pinned;
        setPosts(prev => prev.map(x => x.id === p.id ? { ...x, pinned: next } : x));
        try {
            await setPostPinned(classroom.classId, p.id, next);
        } catch (e: unknown) {
            setPosts(prev => prev.map(x => x.id === p.id ? { ...x, pinned: !next } : x));
            setError(e instanceof Error ? e.message : 'Could not update the pin.');
        }
    };

    const handleToggleCourseUnlock = async (studentId: string, courseId: string) => {
        const student = students?.find(s => s.uid === studentId);
        if (!student) return;
        const next = student.unlockedCourseIds.includes(courseId)
            ? student.unlockedCourseIds.filter(c => c !== courseId)
            : [...student.unlockedCourseIds, courseId];
        setStudents(prev => prev?.map(s => s.uid === studentId ? { ...s, unlockedCourseIds: next } : s) ?? null);
        try {
            await setStudentUnlockedCourses(studentId, next);
        } catch (e: unknown) {
            setStudents(prev => prev?.map(s => s.uid === studentId ? { ...s, unlockedCourseIds: student.unlockedCourseIds } : s) ?? null);
            setError(e instanceof Error ? e.message : 'Could not update course access.');
        }
    };

    const handleRemoveStudent = async (studentId: string) => {
        const previous = students;
        setStudents(prev => prev?.filter(s => s.uid !== studentId) ?? null);
        try {
            await removeStudentFromClassroom(classroom.classId, studentId);
            onClassroomChange({ studentIds: classroom.studentIds.filter(id => id !== studentId) });
        } catch (e: unknown) {
            setStudents(previous);
            setError(e instanceof Error ? e.message : 'Could not remove the student.');
        }
    };

    const studentCount = students?.length ?? (Array.isArray(classroom.studentIds) ? classroom.studentIds.length : 0);

    return (
        <Page width="full">
            <header className="mb-6">
                <Link
                    to="/teacher"
                    className="no-hover inline-flex items-center gap-1.5 mb-3 text-base font-medium text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                    All classes
                </Link>
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0">
                        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white truncate">{classroom.className}</h1>
                        <p className="mt-1.5 text-base sm:text-lg text-gray-600 dark:text-gray-400">
                            {classroom.archived ? 'Archived class · ' : ''}
                            {studentCount} {studentCount === 1 ? 'student' : 'students'} · {assignments.length} {assignments.length === 1 ? 'assignment' : 'assignments'}
                            {classroom.description ? ` · ${classroom.description}` : ''}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                        <button
                            onClick={copyJoinCode}
                            className="no-hover inline-flex items-center gap-3 h-12 px-4 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600"
                            title="Copy join code"
                            aria-label={`Copy join code ${classroom.joinCode}`}
                        >
                            <span className="hidden xl:inline text-sm font-semibold text-gray-500 dark:text-gray-400">Join code</span>
                            <span className="font-mono text-lg font-bold tracking-[0.2em] text-gray-900 dark:text-white">{classroom.joinCode}</span>
                            {codeCopied ? <CheckCheck className="w-5 h-5 text-green-500" aria-label="Copied" /> : <Copy className="w-5 h-5 text-gray-400" aria-hidden="true" />}
                        </button>
                        <Button variant="primary" size="lg" icon={<UserPlus className="w-5 h-5" />} onClick={() => setInviting(true)}>
                            Invite students
                        </Button>
                        <Button variant="secondary" size="lg" icon={<RefreshCw className={`w-5 h-5 ${refreshing ? 'animate-spin' : ''}`} />} onClick={load} disabled={refreshing} aria-label="Refresh" title="Refresh" />
                        {user && <ClassActions classroom={classroom} teacherId={user.id} onChanged={onClassroomChange} onDeleted={() => { onClassroomRemoved(); navigate('/teacher', { replace: true }); }} />}
                    </div>
                </div>
            </header>

            <RouteTabs
                size="lg"
                className="mb-8"
                tabs={[
                    { to: `${base}/overview`, label: 'Overview', icon: <LayoutDashboard /> },
                    { to: `${base}/students`, label: 'Students', count: studentCount, icon: <Users /> },
                    { to: `${base}/assignments`, label: 'Assignments', count: assignments.length, icon: <ClipboardList /> },
                    { to: `${base}/gradebook`, label: 'Gradebook', icon: <Table2 /> },
                    { to: `${base}/activity`, label: 'Progress', icon: <Activity /> },
                    { to: `${base}/stream`, label: 'Announcements', count: posts.length, icon: <Megaphone /> },
                    { to: `${base}/settings`, label: 'Settings', icon: <Settings /> },
                ]}
            />

            {error && <Alert tone="danger" icon={<AlertCircle className="w-4 h-4" />} className="mb-6">{error}</Alert>}
            {classroom.archived && (
                <Alert tone="warning" icon={<Archive className="w-4 h-4" />} className="mb-6">
                    This class is archived. It's hidden from your sidebar and Home, and everything in it is kept. Use the ⋮ menu to restore it.
                </Alert>
            )}

            {students === null && tab !== 'settings' && tab !== 'stream' ? (
                <Spinner label="Loading class" />
            ) : (
                <>
                    {tab === 'overview' && (
                        <OverviewTab
                            base={base}
                            classroom={classroom}
                            students={students ?? []}
                            assignments={assignments}
                            posts={posts}
                            submissions={submissions}
                            onShowCode={() => setProjecting(true)}
                            onInvite={() => setInviting(true)}
                        />
                    )}
                    {tab === 'activity' && (
                        <LiveActivity base={base} students={students ?? []} assignments={assignments} submissions={submissions} modules={modules} onRefresh={load} />
                    )}
                    {tab === 'assignments' && (!sub || sub === 'create') && (
                        <AssignmentsTab
                            base={base}
                            assignments={assignments}
                            students={students ?? []}
                            submissions={submissions}
                            onWrite={() => setAssignTarget({ kind: 'custom' })}
                        />
                    )}
                    {tab === 'assignments' && sub === 'new' && (
                        <CurriculumPicker base={base} modules={modules} assignments={assignments} onAssign={(items) => setAssignTarget(items.length === 1 ? { kind: 'lesson', ...items[0] } : { kind: 'lessons', items })} />
                    )}
                    {tab === 'assignments' && sub && sub !== 'new' && sub !== 'create' && (() => {
                        const a = assignments.find(x => x.id === sub);
                        if (!a) return <EmptyState title="Assignment not found" description="It may have been deleted." action={<LinkButton to={`${base}/assignments`}>All assignments</LinkButton>} />;
                        return (
                            <AssignmentDetail
                                base={base}
                                assignment={a}
                                students={students ?? []}
                                submissions={submissions}
                                latePolicy={classroom.latePolicy}
                                onGraded={(g) => setSubmissions(prev => new Map(prev).set(g.id, g))}
                                onUpdate={async (patch) => {
                                    await updateAssignment(classroom.classId, a.id, patch);
                                    setAssignments(prev => prev.map(x => x.id === a.id ? { ...x, ...patch } : x));
                                }}
                                onDelete={() => handleDeleteAssignment(a)}
                            />
                        );
                    })()}
                    {tab === 'gradebook' && (
                        <Gradebook base={base} className={classroom.className} assignments={assignments} students={students ?? []} submissions={submissions} modules={modules} />
                    )}
                    {tab === 'students' && (
                        <StudentsTab
                            joinCode={classroom.joinCode}
                            students={students ?? []}
                            assignments={assignments}
                            submissions={submissions}
                            onToggleCourseUnlock={handleToggleCourseUnlock}
                            onRemoveStudent={handleRemoveStudent}
                            onInvite={() => setInviting(true)}
                        />
                    )}
                    {tab === 'stream' && (
                        <StreamView
                            posts={posts}
                            assignments={assignments}
                            canPost
                            onCreatePost={handleCreatePost}
                            onDeletePost={handleDeletePost}
                            onDeleteAssignment={async (a) => handleDeleteAssignment(a)}
                            onTogglePin={handleTogglePin}
                            classroomId={classroom.classId}
                            isClassTeacher
                        />
                    )}
                    {tab === 'settings' && user && (
                        <div className="mb-6"><ClassPacing classroom={classroom} modules={modules} onChange={onClassroomChange} /></div>
                    )}
                    {tab === 'settings' && user && (
                        <ClassroomSettingsModal
                            inline
                            classroom={classroom}
                            teacherId={user.id}
                            onClose={() => navigate(`${base}/overview`)}
                            onUpdated={onClassroomChange}
                            onArchived={(archived) => onClassroomChange({ archived })}
                            onDeleted={() => { onClassroomRemoved(); navigate('/teacher', { replace: true }); }}
                        />
                    )}
                </>
            )}

            {assignTarget && user && (
                <AssignDialog
                    teacherId={user.id}
                    classroom={classroom}
                    target={assignTarget}
                    students={(students ?? []).map(st => ({ uid: st.uid, name: st.name, username: st.username }))}
                    onClose={() => setAssignTarget(null)}
                    onAssigned={(created) => setAssignments(prev => [created, ...prev])}
                    onDone={(created) => navigate(created.length === 1 ? `${base}/assignments/${created[0].id}` : `${base}/assignments`)}
                />
            )}

            {inviting && (
                <InviteDialog
                    classroom={classroom}
                    copied={codeCopied}
                    onCopy={copyJoinCode}
                    onProject={() => { setInviting(false); setProjecting(true); }}
                    onClose={() => setInviting(false)}
                />
            )}
            {projecting && <JoinCodeProjector classroom={classroom} onClose={() => setProjecting(false)} />}
        </Page>
    );
};

// ─── Overview ────────────────────────────────────────────────────────────────

const OverviewTab: React.FC<{
    base: string;
    classroom: Classroom;
    students: StudentProgress[];
    assignments: Assignment[];
    posts: Post[];
    submissions: Submissions;
    onShowCode: () => void;
    onInvite: () => void;
}> = ({ base, classroom, students, assignments, posts, submissions, onShowCode, onInvite }) => {
    const now = Date.now();
    const activeThisWeek = students.filter(s => s.lastActive && now - s.lastActive < INACTIVE_AFTER_MS).length;
    const inactive = students.filter(s => !s.lastActive || now - s.lastActive >= INACTIVE_AFTER_MS);
    const avgLessons = students.length
        ? Math.round(students.reduce((sum, s) => sum + s.completedLessons.length, 0) / students.length)
        : 0;
    const overdue = assignments
        .filter(a => a.dueAt !== null && a.dueAt < now)
        .map(a => ({ a, status: statusFor(a, students, submissions) }))
        .filter(x => x.status.pending.length > 0);
    const toGrade = assignments
        .map(a => ({ a, count: statusFor(a, students, submissions).toGrade }))
        .filter(x => x.count > 0);
    const openAssignments = assignments.filter(a => a.dueAt === null || a.dueAt >= now).length;
    const recentPosts = [...posts].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);

    if (students.length === 0) {
        return (
            <EmptyState
                size="lg"
                icon={<Users />}
                title="No students yet"
                description={<>Ask students to open <span className="font-semibold">Class</span> in Code2Coder and enter the join code <span className="font-mono font-bold tracking-widest text-gray-900 dark:text-white">{classroom.joinCode}</span>. You can set up assignments before anyone joins.</>}
                action={
                    <div className="flex flex-wrap justify-center gap-3">
                        <Button variant="primary" size="lg" icon={<UserPlus className="w-5 h-5" />} onClick={onInvite}>Invite students</Button>
                        <Button size="lg" icon={<Maximize2 className="w-5 h-5" />} onClick={onShowCode}>Show code full screen</Button>
                        <LinkButton size="lg" to={`${base}/assignments/new`} icon={<ClipboardList className="w-5 h-5" />}>Add an assignment</LinkButton>
                    </div>
                }
            />
        );
    }

    return (
        <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <Stat size="lg" icon={<Users />} label="Students" value={students.length} />
                <Stat size="lg" icon={<Activity />} label="Active this week" value={activeThisWeek} hint={`of ${students.length}`} />
                <Stat size="lg" icon={<CheckCircle2 />} label="Avg. lessons done" value={avgLessons} />
                <Stat size="lg" icon={<ClipboardList />} label="Open assignments" value={openAssignments} hint={overdue.length ? `${overdue.length} overdue` : undefined} tone={overdue.length ? 'danger' : 'default'} />
            </div>

            <div className="flex flex-wrap gap-3 mb-10">
                <LinkButton size="lg" variant="primary" to={`${base}/assignments/new`} icon={<Plus className="w-5 h-5" />}>Add assignment</LinkButton>
                <LinkButton size="lg" to={`${base}/gradebook`} icon={<Table2 className="w-5 h-5" />}>Open gradebook</LinkButton>
                <Button size="lg" icon={<UserPlus className="w-5 h-5" />} onClick={onInvite}>Invite students</Button>
                <LinkButton size="lg" to={`${base}/stream`} icon={<Megaphone className="w-5 h-5" />}>Post announcement</LinkButton>
            </div>

            <div className="grid xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-8 items-start">
            <Section title={<span className="text-xl">Needs attention</span>} className="!mb-0">
                {overdue.length === 0 && inactive.length === 0 && toGrade.length === 0 ? (
                    <Alert tone="success" icon={<CheckCircle2 className="w-4 h-4" />}>Everything is on track. No overdue work and everyone has been active this week.</Alert>
                ) : (
                    <List>
                        {toGrade.map(({ a, count }) => (
                            <li key={`grade-${a.id}`}>
                                <Link to={`${base}/assignments/${a.id}`} className="no-hover flex items-center gap-4 px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/40">
                                    <ClipboardList className="w-5 h-5 text-cyan-500 flex-shrink-0" aria-hidden="true" />
                                    <div className="min-w-0 flex-1">
                                        <div className="text-base font-semibold text-gray-900 dark:text-white truncate">{count} to grade in {assignmentTitle(a)}</div>
                                        <div className="text-sm text-gray-500 dark:text-gray-400">Open the grader to review their code</div>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-gray-400" aria-hidden="true" />
                                </Link>
                            </li>
                        ))}
                        {overdue.map(({ a, status }) => (
                            <li key={a.id}>
                                <Link to={`${base}/assignments/${a.id}`} className="no-hover flex items-center gap-4 px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/40">
                                    <Calendar className="w-5 h-5 text-red-500 flex-shrink-0" aria-hidden="true" />
                                    <div className="min-w-0 flex-1">
                                        <div className="text-base font-semibold text-gray-900 dark:text-white truncate">{assignmentTitle(a)} is past due</div>
                                        <div className="text-sm text-gray-500 dark:text-gray-400">{status.pending.length} of {status.targeted.length} haven't handed it in</div>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-gray-400" aria-hidden="true" />
                                </Link>
                            </li>
                        ))}
                        {inactive.length > 0 && (
                            <li>
                                <Link to={`${base}/students`} className="no-hover flex items-center gap-4 px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/40">
                                    <Users className="w-5 h-5 text-amber-500 flex-shrink-0" aria-hidden="true" />
                                    <div className="min-w-0 flex-1">
                                        <div className="text-base font-semibold text-gray-900 dark:text-white">
                                            {inactive.length} {inactive.length === 1 ? 'student hasn\'t' : 'students haven\'t'} practiced this week
                                        </div>
                                        <div className="text-sm text-gray-500 dark:text-gray-400 truncate">
                                            {inactive.slice(0, 4).map(s => s.name).join(', ')}{inactive.length > 4 ? ` and ${inactive.length - 4} more` : ''}
                                        </div>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-gray-400" aria-hidden="true" />
                                </Link>
                            </li>
                        )}
                    </List>
                )}
            </Section>

            <Section title={<span className="text-xl">Latest announcements</span>} className="!mb-0" action={<Link to={`${base}/stream`} className="text-base font-semibold text-cyan-700 dark:text-cyan-400 hover:underline">See all</Link>}>
                {recentPosts.length === 0 ? (
                    <EmptyState icon={<Megaphone className="w-5 h-5" />} title="No announcements yet" description="Post reminders and news for the whole class." action={<LinkButton to={`${base}/stream`}>Post an announcement</LinkButton>} />
                ) : (
                    <List>
                        {recentPosts.map(p => (
                            <li key={p.id} className="px-6 py-4">
                                <p className="text-base text-gray-800 dark:text-gray-200 line-clamp-2 whitespace-pre-wrap">{p.content}</p>
                                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{new Date(p.createdAt).toLocaleDateString()}</p>
                            </li>
                        ))}
                    </List>
                )}
            </Section>
            </div>
        </>
    );
};

// ─── Assignments ─────────────────────────────────────────────────────────────

const AssignmentsTab: React.FC<{
    base: string;
    assignments: Assignment[];
    students: StudentProgress[];
    submissions: Submissions;
    onWrite: () => void;
}> = ({ base, assignments, students, submissions, onWrite }) => {
    const sorted = useMemo(
        () => [...assignments].sort((a, b) => (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity) || b.assignedAt - a.assignedAt),
        [assignments],
    );

    const actions = (
        <div className="flex flex-wrap justify-center sm:justify-end gap-3">
            <LinkButton size="lg" to={`${base}/assignments/new`} variant="primary" icon={<ClipboardList className="w-5 h-5" />}>Assign a lesson</LinkButton>
            <Button size="lg" icon={<Plus className="w-5 h-5" />} onClick={onWrite}>Write a coding assignment</Button>
            <LinkButton size="lg" to="/practice" icon={<Dumbbell className="w-5 h-5" />}>Assign practice</LinkButton>
        </div>
    );

    if (assignments.length === 0) {
        return (
            <EmptyState
                size="lg"
                icon={<ClipboardList />}
                title="No assignments yet"
                description="Assign a lesson from the curriculum, write your own coding problem, or pick a quiz, problem or project from Practice."
                action={actions}
            />
        );
    }

    return (
        <section>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{assignments.length} {assignments.length === 1 ? 'assignment' : 'assignments'}</h2>
                {actions}
            </div>
            <div className="hidden md:flex items-center gap-6 px-6 pb-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                <span className="flex-1">Assignment</span>
                <span className="w-60">Handed in</span>
                <span className="w-5" />
            </div>
            <List>
                {sorted.map(a => {
                    const status = statusFor(a, students, submissions);
                    const due = dueLabel(a.dueAt);
                    const allIn = status.targeted.length > 0 && status.pending.length === 0;
                    return (
                        <li key={a.id}>
                            <Link to={`${base}/assignments/${a.id}`} className="no-hover flex items-center gap-6 px-6 py-5 hover:bg-gray-50 dark:hover:bg-gray-700/40 group">
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2.5 flex-wrap">
                                        <span className="text-lg font-semibold text-gray-900 dark:text-white truncate">{assignmentTitle(a)}</span>
                                        <Pill tone={due.tone} className="!text-sm !px-2.5">{due.text}</Pill>
                                        {status.toGrade > 0 && <Pill tone="info" className="!text-sm !px-2.5">{status.toGrade} to grade</Pill>}
                                    </div>
                                    <div className="mt-1 text-base text-gray-500 dark:text-gray-400 truncate">
                                        {[assignmentSubtitle(a), `${assignmentPoints(a)} pts`, a.studentIds === null ? 'Whole class' : `${a.studentIds.length} selected`].filter(Boolean).join(' · ')}
                                    </div>
                                </div>
                                <div className="hidden sm:block w-60 flex-shrink-0">
                                    <div className="text-base font-semibold text-gray-700 dark:text-gray-300 mb-1.5 tabular-nums">
                                        {status.targeted.length === 0 ? 'No students yet' : `${status.done.length} of ${status.targeted.length} handed in`}
                                    </div>
                                    <ProgressBar size="lg" value={status.done.length} max={status.targeted.length} tone={allIn ? 'success' : 'accent'} label="Handed in" />
                                </div>
                                <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-cyan-500 flex-shrink-0" aria-hidden="true" />
                            </Link>
                        </li>
                    );
                })}
            </List>
        </section>
    );
};


// ─── Students ────────────────────────────────────────────────────────────────

const StudentsTab: React.FC<{
    joinCode: string;
    students: StudentProgress[];
    assignments: Assignment[];
    submissions: Submissions;
    onToggleCourseUnlock: (studentId: string, courseId: string) => void;
    onRemoveStudent: (studentId: string) => Promise<void>;
    onInvite: () => void;
}> = ({ joinCode, students, assignments, submissions, onToggleCourseUnlock, onRemoveStudent, onInvite }) => {
    const [open, setOpen] = useState<string | null>(null);
    const [query, setQuery] = useState('');

    if (students.length === 0) {
        return (
            <EmptyState
                size="lg"
                icon={<Users />}
                title="No students yet"
                description={<>Students join from their Class page with the code <span className="font-mono font-bold tracking-widest text-gray-900 dark:text-white">{joinCode}</span>. They show up here as soon as they join.</>}
                action={<Button variant="primary" size="lg" icon={<UserPlus className="w-5 h-5" />} onClick={onInvite}>Invite students</Button>}
            />
        );
    }

    const q = query.trim().toLowerCase();
    const shown = q ? students.filter(s => s.name.toLowerCase().includes(q) || (s.username ?? '').toLowerCase().includes(q)) : students;
    const cols = 'md:grid-cols-[minmax(0,1fr)_100px_170px_90px_130px_28px]';

    return (
        <section>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{students.length} {students.length === 1 ? 'student' : 'students'}</h2>
                <div className="flex flex-wrap items-center gap-3">
                    <label className="relative flex-1 sm:flex-none">
                        <span className="sr-only">Search students</span>
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" aria-hidden="true" />
                        <input
                            type="search"
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            placeholder="Search students"
                            className={`${inputClass} !text-base !py-3 !pl-11 sm:!w-72`}
                        />
                    </label>
                    <Button variant="primary" size="lg" icon={<UserPlus className="w-5 h-5" />} onClick={onInvite}>Invite students</Button>
                </div>
            </div>
        <Card padded={false} className="overflow-hidden">
            <div className={`hidden md:grid ${cols} gap-6 px-6 py-3.5 bg-gray-50 dark:bg-gray-900/40 border-b border-gray-200 dark:border-gray-700 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400`}>
                <span>Student</span>
                <span className="text-right">Lessons</span>
                <span>Assignments</span>
                <span className="text-right">Stars</span>
                <span className="text-right">Last active</span>
                <span />
            </div>
            {shown.length === 0 && <p className="px-6 py-8 text-base text-gray-500 dark:text-gray-400">No students match “{query}”.</p>}
            <ul className="divide-y divide-gray-100 dark:divide-gray-700">
                {shown.map(s => {
                    const mine = assignments.filter(a => assignmentTargets(a, s.uid));
                    const stateOf = (a: Assignment) => assignmentState(a, submissions.get(submissionId(a.id, s.uid)), isAssignmentDone(a, s.completedLessons, s.completedPractice));
                    const done = mine.filter(a => ['submitted', 'late', 'graded'].includes(stateOf(a))).length;
                    const isOpen = open === s.uid;
                    return (
                        <li key={s.uid}>
                            <button
                                onClick={() => setOpen(p => p === s.uid ? null : s.uid)}
                                className={`no-hover w-full grid grid-cols-[minmax(0,1fr)_28px] ${cols} gap-6 items-center px-6 py-4 text-left ${isOpen ? 'bg-gray-50 dark:bg-gray-700/40' : 'hover:bg-gray-50 dark:hover:bg-gray-700/40'}`}
                                aria-expanded={isOpen}
                            >
                                <span className="flex items-center gap-4 min-w-0">
                                    <Avatar name={s.name} src={s.avatar} size="md" />
                                    <span className="min-w-0">
                                        <span className="block text-base font-semibold text-gray-900 dark:text-white truncate">{s.name}</span>
                                        <span className="block text-sm text-gray-500 dark:text-gray-400 truncate">@{s.username}</span>
                                    </span>
                                </span>
                                <span className="hidden md:block text-right text-base font-semibold tabular-nums text-gray-800 dark:text-gray-200">{s.completedLessons.length}</span>
                                <span className="hidden md:block">
                                    {mine.length === 0 ? (
                                        <span className="text-base text-gray-400">—</span>
                                    ) : (
                                        <>
                                            <span className="block text-sm font-semibold text-gray-700 dark:text-gray-300 tabular-nums mb-1.5">{done} of {mine.length} done</span>
                                            <ProgressBar size="lg" value={done} max={mine.length} tone={done === mine.length ? 'success' : 'accent'} />
                                        </>
                                    )}
                                </span>
                                <span className="hidden md:block text-right text-base tabular-nums text-gray-700 dark:text-gray-300">{s.totalStars}</span>
                                <span className={`hidden md:block text-right text-base ${!s.lastActive || Date.now() - s.lastActive >= INACTIVE_AFTER_MS ? 'text-amber-600 dark:text-amber-400' : 'text-gray-500 dark:text-gray-400'}`}>
                                    {timeAgo(s.lastActive)}
                                </span>
                                <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                            </button>
                            {isOpen && (
                                <StudentDetail
                                    student={s}
                                    assignments={mine}
                                    submissions={submissions}
                                    onToggleCourseUnlock={onToggleCourseUnlock}
                                    onRemove={() => onRemoveStudent(s.uid)}
                                />
                            )}
                        </li>
                    );
                })}
            </ul>
        </Card>
        </section>
    );
};

const StudentDetail: React.FC<{
    student: StudentProgress;
    assignments: Assignment[];
    submissions: Submissions;
    onToggleCourseUnlock: (studentId: string, courseId: string) => void;
    onRemove: () => Promise<void>;
}> = ({ student: s, assignments, submissions, onToggleCourseUnlock, onRemove }) => {
    const [confirming, setConfirming] = useState(false);
    const [removing, setRemoving] = useState(false);
    return (
        <div className="px-6 pb-6 pt-5 border-t border-gray-100 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/30 grid md:grid-cols-2 gap-8">
            <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white mb-3">Assignments</h3>
                {assignments.length === 0 ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400">Nothing assigned to this student.</p>
                ) : (
<ul className="space-y-1">
                        {assignments.map(a => {
                            const sub = submissions.get(submissionId(a.id, s.uid));
                            const state = assignmentState(a, sub, isAssignmentDone(a, s.completedLessons, s.completedPractice));
                            return (
                                <li key={a.id}>
                                    <Link to={`/teacher/${a.classroomId}/assignments/${a.id}?student=${s.uid}`} className="no-hover flex items-center gap-3 py-2 px-3 -mx-3 rounded-lg text-base hover:bg-white dark:hover:bg-gray-800 hover:text-cyan-700 dark:hover:text-cyan-400">
                                        <span className="truncate flex-1 text-gray-800 dark:text-gray-200">{assignmentTitle(a)}</span>
                                        {typeof sub?.score === 'number'
                                            ? <span className="font-semibold tabular-nums text-gray-700 dark:text-gray-300">{sub.score}/{assignmentPoints(a)}</span>
                                            : <Pill tone={STATE_TONE[state]}>{STATE_LABEL[state]}</Pill>}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                )}
                <div className="mt-4 flex flex-wrap gap-4 text-base text-gray-600 dark:text-gray-400 md:hidden">
                    <span>{s.completedLessons.length} lessons</span>
                    <span>{s.totalStars} stars</span>
                    <span>Active {timeAgo(s.lastActive).toLowerCase()}</span>
                </div>
                {s.currentStreak > 0 && <p className="mt-3 text-base text-gray-600 dark:text-gray-400">{s.currentStreak}-day streak</p>}
            </div>
            <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white mb-1">Course access</h3>
                <p className="text-base text-gray-600 dark:text-gray-400 mb-3">Unlock a course early, before this student finishes the one before it.</p>
                <div className="flex flex-wrap gap-2">
                    {GRANTABLE_COURSES.map(c => {
                        const granted = s.unlockedCourseIds.includes(c.id);
                        return (
                            <button
                                key={c.id}
                                onClick={() => onToggleCourseUnlock(s.uid, c.id)}
                                aria-pressed={granted}
                                className={`no-hover inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-semibold border ${
                                    granted
                                        ? 'bg-cyan-50 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800'
                                        : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:border-gray-300'
                                }`}
                            >
                                {granted ? <Unlock className="w-4 h-4" aria-hidden="true" /> : <Lock className="w-4 h-4" aria-hidden="true" />}
                                {c.title}
                            </button>
                        );
                    })}
                </div>
                <div className="mt-6">
                    {!confirming ? (
                        <Button variant="danger" icon={<UserMinus className="w-4 h-4" />} onClick={() => setConfirming(true)}>
                            Remove from class
                        </Button>
                    ) : (
                        <Alert tone="danger">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="flex-1 min-w-[12rem]">Remove <span className="font-semibold">{s.name}</span> from this class? Their progress is kept.</span>
                                <Button size="sm" variant="ghost" onClick={() => setConfirming(false)} disabled={removing}>Cancel</Button>
                                <Button
                                    size="sm"
                                    className="!bg-red-600 hover:!bg-red-500 !text-white !border-transparent"
                                    loading={removing}
                                    onClick={async () => {
                                        setRemoving(true);
                                        try { await onRemove(); } finally { setRemoving(false); }
                                    }}
                                >
                                    Remove
                                </Button>
                            </div>
                        </Alert>
                    )}
                </div>
            </div>
        </div>
    );
};

// ─── Invite students ─────────────────────────────────────────────────────────

const InviteDialog: React.FC<{
    classroom: Classroom;
    copied: boolean;
    onCopy: () => void;
    onProject: () => void;
    onClose: () => void;
}> = ({ classroom, copied, onCopy, onProject, onClose }) => {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div role="dialog" aria-modal="true" aria-labelledby="invite-title" className="w-full max-w-lg rounded-2xl bg-white dark:bg-gray-800 p-6 sm:p-8 shadow-xl">
                <div className="flex items-start justify-between gap-4">
                    <h2 id="invite-title" className="text-2xl font-bold text-gray-900 dark:text-white">Invite students to {classroom.className}</h2>
                    <button onClick={onClose} className="no-hover -mt-1 -mr-2 p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700" aria-label="Close">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <ol className="mt-4 space-y-2 text-base text-gray-700 dark:text-gray-300 list-decimal pl-5">
                    <li>Students sign in to Code2Coder and open <span className="font-semibold">Class</span>.</li>
                    <li>They type this join code and press Join.</li>
                </ol>
                <div className="mt-6 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 py-6 text-center">
                    <div className="text-sm font-semibold text-gray-500 dark:text-gray-400">Join code</div>
                    <div className="mt-1 font-mono text-5xl font-bold tracking-[0.25em] text-gray-900 dark:text-white">{classroom.joinCode}</div>
                </div>
                <div className="mt-6 flex flex-col sm:flex-row gap-3">
                    <Button size="lg" className="flex-1" icon={copied ? <CheckCheck className="w-5 h-5 text-green-500" /> : <Copy className="w-5 h-5" />} onClick={onCopy}>
                        {copied ? 'Copied' : 'Copy code'}
                    </Button>
                    <Button size="lg" variant="primary" className="flex-1" icon={<Maximize2 className="w-5 h-5" />} onClick={onProject}>
                        Show full screen
                    </Button>
                </div>
            </div>
        </div>
    );
};

// ─── Join code for the projector ─────────────────────────────────────────────

const JoinCodeProjector: React.FC<{ classroom: Classroom; onClose: () => void }> = ({ classroom, onClose }) => {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);
    return (
        <div className="fixed inset-0 z-[100] bg-white dark:bg-gray-950 flex flex-col items-center justify-center p-8 text-center" role="dialog" aria-modal="true" aria-label="Join code">
            <button onClick={onClose} className="no-hover absolute top-5 right-5 p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Close">
                <X className="w-6 h-6" />
            </button>
            <p className="text-xl sm:text-2xl text-gray-600 dark:text-gray-400">Join <span className="font-semibold text-gray-900 dark:text-white">{classroom.className}</span></p>
            <p className="mt-2 text-lg text-gray-500 dark:text-gray-400">Open Code2Coder → Class, then enter</p>
            <p className="mt-8 font-mono font-bold text-6xl sm:text-8xl lg:text-9xl tracking-[0.25em] text-gray-900 dark:text-white">{classroom.joinCode}</p>
        </div>
    );
};
