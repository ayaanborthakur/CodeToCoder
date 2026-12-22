import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Module } from '../types';

/** Opens the search window from anywhere (the sidebar button sends this). */
export const OPEN_SEARCH_EVENT = 'c2c:open-search';
export const openSearch = () => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT));

interface Entry { label: string; detail: string; to: string }

const STUDENT_PAGES: Entry[] = [
    { label: 'Today', detail: 'Page', to: '/dashboard' },
    { label: 'Course', detail: 'Learn', to: '/lessons' },
    { label: 'Review', detail: 'Learn', to: '/dashboard?view=review' },
    { label: 'Reference', detail: 'Learn', to: '/reference' },
    { label: 'Challenges', detail: 'Practice', to: '/practice' },
    { label: 'Playground', detail: 'Practice', to: '/playground' },
    { label: 'Assignments', detail: 'Class', to: '/classroom' },
    { label: 'Grades', detail: 'Class', to: '/classroom/grades' },
    { label: 'Announcements', detail: 'Class', to: '/classroom/announcements' },
    { label: 'Calendar', detail: 'Class', to: '/calendar' },
    { label: 'Star Market', detail: 'Rewards', to: '/marketplace' },
    { label: 'Collection', detail: 'Rewards', to: '/marketplace?tab=collection' },
    { label: 'Badges', detail: 'Rewards', to: '/badges' },
    { label: 'Leaderboard', detail: 'Rewards', to: '/leaderboard' },
    { label: 'Profile and stats', detail: 'Account', to: '/profile' },
    { label: 'Settings', detail: 'Account', to: '/profile?tab=settings' },
];

const TEACHER_PAGES: Entry[] = [
    { label: 'Today', detail: 'Page', to: '/dashboard' },
    { label: 'All classes', detail: 'Classes', to: '/teacher' },
    { label: 'Grading', detail: 'Page', to: '/grading' },
    { label: 'Course', detail: 'Curriculum', to: '/lessons' },
    { label: 'Practice', detail: 'Curriculum', to: '/practice' },
    { label: 'Playground', detail: 'Curriculum', to: '/playground' },
    { label: 'Reference', detail: 'Curriculum', to: '/reference' },
    { label: 'Calendar', detail: 'Page', to: '/calendar' },
    { label: 'Star Market', detail: 'Rewards', to: '/marketplace' },
    { label: 'Badges', detail: 'Rewards', to: '/badges' },
    { label: 'Leaderboard', detail: 'Rewards', to: '/leaderboard' },
    { label: 'Profile and stats', detail: 'Account', to: '/profile' },
    { label: 'Settings', detail: 'Account', to: '/profile?tab=settings' },
];

/**
 * ⌘K search over the app's pages and every lesson. Arrow keys move,
 * Enter opens, Escape closes.
 */
export const SearchPalette: React.FC<{ modules: Module[]; isTeacher: boolean; classes?: { classId: string; className: string }[] }> = ({ modules, isTeacher, classes = [] }) => {
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [index, setIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const show = () => { setOpen(true); setQuery(''); setIndex(0); };
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); show(); }
        };
        window.addEventListener(OPEN_SEARCH_EVENT, show);
        window.addEventListener('keydown', onKey);
        return () => { window.removeEventListener(OPEN_SEARCH_EVENT, show); window.removeEventListener('keydown', onKey); };
    }, []);

    useEffect(() => { if (open) window.setTimeout(() => inputRef.current?.focus(), 0); }, [open]);

    const entries = useMemo<Entry[]>(() => {
        const pages = isTeacher ? [...TEACHER_PAGES, ...classes.map(c => ({ label: c.className, detail: 'Class', to: `/teacher/${c.classId}/overview` }))] : STUDENT_PAGES;
        const lessons = modules.flatMap(m => m.lessons.map(l => ({ label: l.title, detail: m.title, to: `/lessons/${m.id}/${l.id}` })));
        return [...pages, ...lessons];
    }, [modules, isTeacher, classes]);

    const results = useMemo(() => {
        const q = query.trim().toLowerCase();
        const list = q ? entries.filter(e => e.label.toLowerCase().includes(q) || e.detail.toLowerCase().includes(q)) : entries.slice(0, isTeacher ? TEACHER_PAGES.length : STUDENT_PAGES.length);
        return list.slice(0, 12);
    }, [entries, query, isTeacher]);

    if (!open) return null;

    const go = (e: Entry | undefined) => { if (!e) return; setOpen(false); navigate(e.to); };

    return (
        <div className="fixed inset-0 z-[80] flex items-start justify-center pt-[12vh] px-4" role="dialog" aria-modal="true" aria-label="Search">
            <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
            <div className="relative w-full max-w-xl rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden">
                <input
                    ref={inputRef}
                    value={query}
                    onChange={e => { setQuery(e.target.value); setIndex(0); }}
                    onKeyDown={e => {
                        if (e.key === 'Escape') setOpen(false);
                        else if (e.key === 'ArrowDown') { e.preventDefault(); setIndex(i => Math.min(i + 1, results.length - 1)); }
                        else if (e.key === 'ArrowUp') { e.preventDefault(); setIndex(i => Math.max(i - 1, 0)); }
                        else if (e.key === 'Enter') go(results[index]);
                    }}
                    placeholder="Search pages and lessons"
                    aria-label="Search pages and lessons"
                    className="w-full h-12 px-4 bg-transparent border-b border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white outline-none placeholder:text-gray-500"
                />
                <ul className="max-h-[50vh] overflow-y-auto py-1" role="listbox">
                    {results.length === 0 && <li className="px-4 py-3 text-sm text-gray-500">Nothing matches "{query}".</li>}
                    {results.map((r, i) => (
                        <li key={r.to + r.label} role="option" aria-selected={i === index}>
                            <button
                                onMouseEnter={() => setIndex(i)}
                                onClick={() => go(r)}
                                className={`no-hover w-full flex justify-between gap-4 px-4 py-2 text-left text-sm ${i === index ? 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-300'}`}
                            >
                                <span className="truncate">{r.label}</span>
                                <span className="font-mono text-xs text-gray-500 truncate">{r.detail}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
};
