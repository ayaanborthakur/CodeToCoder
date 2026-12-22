import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Assignment, Lesson, Module } from '../../types';
import type { LessonTarget } from '../AssignDialog';
import { COURSES, resolveCourseModuleIds } from '../../data/coursesData';
import { Button, kindColor } from '../ui';

const KIND: Record<string, string> = { learn: 'read', quiz: 'quiz', project: 'project' };
const kindOf = (l: Lesson) => KIND[l.type ?? ''] ?? 'code';

/**
 * Pick lessons from the curriculum to assign: tick as many as you like across
 * modules, then assign them together from the bar at the bottom.
 */
export const CurriculumPicker: React.FC<{
    base: string;
    modules: Module[];
    assignments: Assignment[];
    onAssign: (items: LessonTarget[]) => void;
}> = ({ base, modules, assignments, onAssign }) => {
    const allIds = modules.map(m => m.id);
    const courses = useMemo(() => COURSES.map(course => ({
        course,
        mods: resolveCourseModuleIds(course.id, allIds).map(id => modules.find(m => m.id === id)).filter((m): m is Module => !!m),
    })), [modules]); // eslint-disable-line react-hooks/exhaustive-deps
    const firstOpen = courses.find(c => !c.course.comingSoon && c.mods.length > 0)?.course.id ?? null;
    const [courseId, setCourseId] = useState<string | null>(firstOpen);
    const [openModules, setOpenModules] = useState<Set<string>>(() => new Set(courses.find(c => c.course.id === firstOpen)?.mods.slice(0, 1).map(m => m.id) ?? []));
    // Ordered selection, keyed by lesson id.
    const [selected, setSelected] = useState<Map<string, LessonTarget>>(new Map());

    const assigned = useMemo(() => new Set(assignments.filter(a => (a.kind ?? 'lesson') === 'lesson').map(a => a.lessonId)), [assignments]);
    const current = courses.find(c => c.course.id === courseId);

    const target = (module: Module, lesson: Lesson): LessonTarget => ({
        courseId: current!.course.id, courseTitle: current!.course.title, moduleId: module.id, lessonId: lesson.id, lessonTitle: lesson.title,
    });
    const toggle = (module: Module, lesson: Lesson) => setSelected(prev => {
        const next = new Map(prev);
        if (next.has(lesson.id)) next.delete(lesson.id); else next.set(lesson.id, target(module, lesson));
        return next;
    });
    const toggleModule = (module: Module) => setSelected(prev => {
        const next = new Map(prev);
        const all = module.lessons.every(l => next.has(l.id));
        module.lessons.forEach(l => { if (all) next.delete(l.id); else next.set(l.id, target(module, l)); });
        return next;
    });
    const toggleOpen = (id: string) => setOpenModules(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });

    // Keep the curriculum order no matter what order lessons were ticked in.
    const ordered = () => {
        const order = new Map(modules.flatMap(m => m.lessons.map(l => l.id)).map((id, i) => [id, i]));
        return [...selected.values()].sort((a, b) => (order.get(a.lessonId) ?? 0) - (order.get(b.lessonId) ?? 0));
    };

    return (
        <div className="pb-24">
            <header className="mb-4 min-h-[3rem] pb-3 flex flex-wrap items-center gap-x-2 gap-y-2 border-b border-gray-200 dark:border-gray-800 text-[0.9375rem]">
                <Link to={`${base}/assignments`} className="no-hover text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white">Assignments</Link>
                <span className="text-gray-300 dark:text-gray-700" aria-hidden="true">/</span>
                <h2 className="font-semibold text-gray-900 dark:text-white">Assign lessons</h2>
                <span className="ml-1 font-mono text-xs text-gray-500">tick any number, assign together</span>
            </header>

            <div className="flex flex-wrap gap-x-6 border-b border-gray-200 dark:border-gray-800 mb-4 text-sm" role="tablist" aria-label="Courses">
                {courses.map(({ course, mods }) => {
                    const usable = !course.comingSoon && mods.length > 0;
                    const active = course.id === courseId;
                    const count = mods.flatMap(m => m.lessons).filter(l => selected.has(l.id)).length;
                    return (
                        <button
                            key={course.id}
                            role="tab"
                            aria-selected={active}
                            disabled={!usable}
                            onClick={() => { setCourseId(course.id); setOpenModules(new Set(mods.slice(0, 1).map(m => m.id))); }}
                            className={`no-hover -mb-px h-10 border-b-2 ${active ? 'border-green-500 text-gray-900 dark:text-white font-medium' : usable ? 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white' : 'border-transparent text-gray-400 dark:text-gray-600 cursor-not-allowed'}`}
                        >
                            {course.title}
                            {!usable && <span className="ml-1.5 font-mono text-xs">soon</span>}
                            {count > 0 && <span className="ml-1.5 font-mono text-xs text-green-600 dark:text-green-400">{count}</span>}
                        </button>
                    );
                })}
            </div>

            {current && (
                <div className="rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden">
                    {current.mods.map((module, mi) => {
                        const open = openModules.has(module.id);
                        const picked = module.lessons.filter(l => selected.has(l.id)).length;
                        const all = picked === module.lessons.length && picked > 0;
                        const some = picked > 0 && !all;
                        const doneAssigning = module.lessons.filter(l => assigned.has(l.id)).length;
                        return (
                            <section key={module.id} className="border-b last:border-b-0 border-gray-200 dark:border-gray-800">
                                <div className="flex items-center gap-3 px-4 h-14 bg-gray-100 dark:bg-gray-800/70">
                                    <Checkbox checked={all} mixed={some} onChange={() => toggleModule(module)} label={`Select every lesson in ${module.title}`} />
                                    <button onClick={() => toggleOpen(module.id)} aria-expanded={open} className="no-hover flex-1 min-w-0 flex items-center gap-4 text-left h-full">
                                        <span className="w-6 font-mono text-sm text-green-600 dark:text-green-500">{String(mi + 1).padStart(2, '0')}</span>
                                        <span className="flex-1 min-w-0 truncate font-display text-[0.95rem] font-medium tracking-tight text-gray-900 dark:text-white">{module.title}</span>
                                        {picked > 0 && <span className="font-mono text-xs text-green-600 dark:text-green-400">{picked} picked</span>}
                                        {doneAssigning > 0 && <span className="hidden sm:inline font-mono text-xs text-gray-500">{doneAssigning} assigned</span>}
                                        <span className="w-10 text-right font-mono text-xs text-gray-500">{module.lessons.length}</span>
                                        <span className="w-4 font-mono text-xs text-gray-400" aria-hidden="true">{open ? '−' : '+'}</span>
                                    </button>
                                </div>
                                {open && (
                                    <ul className="ml-[1.5rem] border-l border-gray-300 dark:border-gray-700">
                                        {module.lessons.map((lesson, i) => {
                                            const on = selected.has(lesson.id);
                                            return (
                                                <li key={lesson.id}>
                                                    <label className={`flex items-center gap-3 px-4 h-10 border-t border-gray-100 dark:border-gray-800/80 cursor-pointer text-sm ${on ? 'bg-green-600/[0.07]' : 'hover:bg-gray-50 dark:hover:bg-gray-800/40'}`}>
                                                        <Checkbox checked={on} onChange={() => toggle(module, lesson)} label={lesson.title} />
                                                        <span className="w-14 font-mono text-xs text-gray-400"><span className="text-gray-400 dark:text-gray-600 mr-1.5" aria-hidden="true">{i === module.lessons.length - 1 ? '└' : '├'}</span>{mi + 1}.{i + 1}</span>
                                                        <span className="flex-1 min-w-0 text-gray-800 dark:text-gray-200 truncate">{lesson.title}</span>
                                                        {assigned.has(lesson.id) && <span className="hidden sm:inline font-mono text-xs text-green-600 dark:text-green-400">assigned</span>}
                                                        <span className={`w-16 text-right font-mono text-xs ${kindColor(kindOf(lesson))}`}>{kindOf(lesson)}</span>
                                                    </label>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </section>
                        );
                    })}
                </div>
            )}

            {selected.size > 0 && (
                <div className="fixed bottom-0 inset-x-0 md:left-56 z-40 border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 sm:px-8 h-14 flex items-center gap-4">
                    <span className="flex-1 min-w-0 text-sm text-gray-900 dark:text-white truncate"><span className="font-mono">{selected.size}</span> {selected.size === 1 ? 'lesson' : 'lessons'} picked</span>
                    <button onClick={() => setSelected(new Map())} className="no-hover text-sm text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white">Clear</button>
                    <Button variant="primary" onClick={() => onAssign(ordered())}>Assign {selected.size}</Button>
                </div>
            )}
        </div>
    );
};

const Checkbox: React.FC<{ checked: boolean; mixed?: boolean; onChange: () => void; label: string }> = ({ checked, mixed = false, onChange, label }) => {
    const ref = useRef<HTMLInputElement>(null);
    useEffect(() => { if (ref.current) ref.current.indeterminate = mixed; }, [mixed]);
    return (
        <input
            ref={ref}
            type="checkbox"
            checked={checked}
            onChange={onChange}
            aria-label={label}
            className="w-4 h-4 flex-shrink-0 cursor-pointer accent-green-500"
        />
    );
};
