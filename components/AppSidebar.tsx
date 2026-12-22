import { openSearch } from './SearchPalette';
import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { formatCompactNumber } from '../utils/formatters';
import { FEEDBACK_FORM_URL } from '../utils/feedback';
import type { Classroom } from '../types';

export interface SidebarProps {
    theme: 'light' | 'dark';
    setTheme: (theme: 'light' | 'dark') => void;
    starTargetRef?: React.RefObject<HTMLDivElement | null>;
    starBalance?: number;
    /** Student: assignments still to hand in. */
    todoCount: number;
    /** Teacher: their active classes and submissions waiting for a grade. */
    teacherClasses: Classroom[];
    toGradeCount: number;
    /** Icons only, to give a code editor more room. */
    collapsed: boolean;
    onToggleCollapsed: () => void;
    /** No Collapse button: the sidebar stays open. */
    hideCollapse?: boolean;
    /** Called after a link is followed (closes the phone drawer). */
    onNavigated?: () => void;
}

interface NavSub { to: string; label: string; classId?: string }
interface NavGroup { id: string; label: string; to: string; subs: NavSub[]; badge?: number; stars?: boolean }

/** A teacher's class tabs, shown under the open class. */
const CLASS_SUBTABS: [string, string][] = [
    ['overview', 'Overview'], ['students', 'Students'], ['assignments', 'Assignments'], ['gradebook', 'Gradebook'],
    ['activity', 'Progress'], ['stream', 'Announcements'], ['settings', 'Settings'],
];

/**
 * The app's main navigation: five tabs, text only. Clicking a tab opens its
 * sub-tabs underneath; the tab you're in stays open.
 */
export const AppSidebar: React.FC<SidebarProps> = ({
    theme, setTheme, starTargetRef, starBalance, todoCount, teacherClasses, toGradeCount, collapsed, onToggleCollapsed, hideCollapse, onNavigated,
}) => {
    const { user, logout } = useAuth();
    const { pathname, search } = useLocation();
    const navigate = useNavigate();
    /** Which tab's sub-tabs are open: null follows the current page, 'none' closes all. */
    const [openId, setOpenId] = useState<string | null>(null);
    useEffect(() => { setOpenId(null); }, [pathname]);
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const isTeacher = user?.role === 'teacher';

    useEffect(() => {
        if (!menuOpen) return;
        const onDown = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false); };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
    }, [menuOpen]);

    if (!user) return null;

    const here = (to: string) => {
        const [path, query] = to.split('?');
        if (query) return pathname === path && search === `?${query}`;
        return (path === '/dashboard' || path === '/marketplace' || path === '/classroom')
            ? pathname === path && !search
            : pathname === path || pathname.startsWith(`${path}/`)
                // A course page and the certificate belong to Course.
                || (path === '/lessons' && (pathname.startsWith('/courses/') || pathname.startsWith('/certificate/')));
    };

    const REWARDS: NavGroup = {
        id: 'rewards', label: 'Rewards', to: '/marketplace', stars: true,
        subs: [{ to: '/marketplace', label: 'Star Market' }, { to: '/marketplace?tab=collection', label: 'Collection' }, { to: '/badges', label: 'Badges' }, { to: '/leaderboard', label: 'Leaderboard' }],
    };

    const groups: NavGroup[] = isTeacher
        ? [
            { id: 'today', label: 'Today', to: '/dashboard', subs: [] },
            {
                id: 'classes', label: 'Classes', to: '/teacher',
                subs: [{ to: '/teacher', label: 'All classes' }, ...teacherClasses.map(c => ({ to: `/teacher/${c.classId}/overview`, label: c.className, classId: c.classId }))],
            },
            { id: 'grading', label: 'Grading', to: '/grading', badge: toGradeCount, subs: [] },
            {
                id: 'curriculum', label: 'Curriculum', to: '/lessons',
                subs: [{ to: '/lessons', label: 'Course' }, { to: '/practice', label: 'Practice' }, { to: '/playground', label: 'Playground' }, { to: '/reference', label: 'Reference' }],
            },
            { id: 'calendar', label: 'Calendar', to: '/calendar', subs: [] },
            REWARDS,
        ]
        : [
            { id: 'today', label: 'Today', to: '/dashboard', subs: [] },
            {
                id: 'learn', label: 'Learn', to: '/lessons',
                subs: [{ to: '/lessons', label: 'Course' }, { to: '/dashboard?view=review', label: 'Review' }, { to: '/reference', label: 'Reference' }],
            },
            {
                id: 'practice', label: 'Practice', to: '/practice',
                subs: [{ to: '/practice', label: 'Challenges' }, { to: '/playground', label: 'Playground' }],
            },
            {
                id: 'class', label: 'Class', to: '/classroom', badge: todoCount,
                subs: [{ to: '/classroom', label: 'Assignments' }, { to: '/classroom/grades', label: 'Grades' }, { to: '/classroom/announcements', label: 'Announcements' }, { to: '/calendar', label: 'Calendar' }],
            },
            REWARDS,
        ];

    const groupActive = (g: NavGroup) => g.subs.length ? g.subs.some(sub => here(sub.to)) || (g.id === 'classes' && pathname.startsWith('/teacher')) : here(g.to);
    const isOpen = (g: NavGroup) => g.subs.length > 0 && (openId === g.id || (openId === null && groupActive(g)));

    const openGroup = (g: NavGroup) => {
        if (g.subs.length === 0) { navigate(g.to); onNavigated?.(); return; }
        if (isOpen(g) && groupActive(g)) { setOpenId('none'); return; }
        setOpenId(g.id);
        if (!groupActive(g)) navigate(g.subs[0].to);
    };

    const row = (active: boolean) =>
        `no-hover w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left ${active
            ? 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-white font-medium'
            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white'}`;

    if (collapsed) {
        return (
            <nav aria-label="Main" data-tour="sidebar" className="h-full w-14 flex flex-col items-center gap-1 py-4 bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-800 flex-shrink-0">
                <Link to="/dashboard" onClick={onNavigated} className="no-hover font-mono font-semibold text-gray-900 dark:text-white mb-4" aria-label="Code2Coder home">c2</Link>
                {groups.map(g => (
                    <Link key={g.id} to={g.subs[0]?.to ?? g.to} onClick={onNavigated} title={g.label} aria-label={g.label}
                        className={`no-hover w-10 h-9 flex items-center justify-center rounded-md font-mono text-sm ${groupActive(g) ? 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}>
                        {g.label.slice(0, 2)}
                    </Link>
                ))}
                <div className="flex-1" />
                <div ref={starTargetRef as React.RefObject<HTMLDivElement>} className="font-mono text-xs text-gray-500 mb-2">{starBalance !== undefined ? formatCompactNumber(starBalance) : ''}</div>
                <button onClick={onToggleCollapsed} className="no-hover hidden md:block text-xs text-gray-500 hover:text-gray-900 dark:hover:text-white py-2" aria-label="Expand sidebar">Expand</button>
            </nav>
        );
    }

    return (
        <nav
            aria-label="Main"
            data-tour="sidebar"
            className="h-full w-56 flex flex-col bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-800 px-3 py-4 flex-shrink-0 overflow-y-auto overflow-x-hidden text-[0.9375rem]"
        >
            <Link to="/dashboard" onClick={onNavigated} className="no-hover px-2.5 pb-5 font-semibold text-lg tracking-tight text-gray-900 dark:text-white" aria-label="Code2Coder home">
                code2coder
            </Link>

            <button onClick={openSearch} className="no-hover mb-4 h-9 flex items-center justify-between px-2.5 rounded-md border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 text-sm text-gray-500 hover:text-gray-900 dark:hover:text-white">
                Search<span className="font-mono text-xs">{typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</span>
            </button>

            <ul className="flex flex-col gap-0.5">
                {groups.map(g => {
                    const active = groupActive(g);
                    const open = isOpen(g);
                    const count = g.stars ? starBalance : g.badge;
                    return (
                        <li key={g.id}>
                            <button
                                onClick={() => openGroup(g)}
                                className={row(active && !open)}
                                aria-expanded={g.subs.length ? open : undefined}
                                aria-current={active && !g.subs.length ? 'page' : undefined}
                            >
                                <span className={`flex-1 ${open ? 'text-gray-900 dark:text-white font-medium' : ''}`}>{g.label}</span>
                                {count !== undefined && count > 0 && (
                                    <span
                                        ref={g.stars ? starTargetRef as React.RefObject<HTMLSpanElement> : undefined}
                                        className={`font-mono text-xs tabular-nums ${g.stars ? 'text-gray-500 dark:text-gray-400' : 'text-cyan-700 dark:text-cyan-400'}`}
                                        aria-label={g.stars ? `${count} stars` : `${count} ${isTeacher ? 'to grade' : 'to do'}`}
                                    >
                                        {g.stars ? formatCompactNumber(count) : count > 99 ? '99+' : count}
                                    </span>
                                )}
                            </button>
                            {open && (
                                <ul className="mt-0.5 mb-1.5 ml-3 pl-2.5 border-l border-gray-200 dark:border-gray-800 flex flex-col gap-0.5">
                                    {g.subs.map(sub => {
                                        const on = sub.classId ? pathname.startsWith(`/teacher/${sub.classId}`) : here(sub.to);
                                        return (
                                            <li key={sub.to}>
                                                <Link to={sub.to} onClick={onNavigated} aria-current={on ? 'page' : undefined}
                                                    className={`no-hover block truncate rounded-md px-2.5 py-1 text-sm ${on ? 'text-gray-900 dark:text-white bg-gray-100 dark:bg-gray-800' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                                                    title={sub.label}>
                                                    {sub.label}
                                                </Link>
                                                {/* A teacher's open class lists its own tabs underneath. */}
                                                {sub.classId && on && (
                                                    <ul className="ml-2.5 pl-2.5 border-l border-gray-200 dark:border-gray-800 my-0.5">
                                                        {CLASS_SUBTABS.map(([tab, label]) => {
                                                            const to = `/teacher/${sub.classId}/${tab}`;
                                                            const tabOn = pathname === to || pathname.startsWith(`${to}/`);
                                                            return (
                                                                <li key={tab}>
                                                                    <Link to={to} onClick={onNavigated} aria-current={tabOn ? 'page' : undefined}
                                                                        className={`no-hover block rounded-md px-2 py-0.5 text-[0.8125rem] ${tabOn ? 'text-cyan-700 dark:text-cyan-400' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}>
                                                                        {label}
                                                                    </Link>
                                                                </li>
                                                            );
                                                        })}
                                                    </ul>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </li>
                    );
                })}
            </ul>

            <div className="flex-1" />

            <div className="flex flex-col gap-0.5 pt-3 border-t border-gray-200 dark:border-gray-800">
                {FEEDBACK_FORM_URL && (
                    <a
                        href={FEEDBACK_FORM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={onNavigated}
                        className={row(false)}
                        aria-label="Send feedback (opens a Google Form in a new tab)"
                    >
                        <span className="flex-1 truncate">Send feedback</span>
                        <span className="text-xs text-gray-400" aria-hidden="true">↗</span>
                    </a>
                )}

                <div ref={menuRef} className="relative">
                    <button
                        onClick={() => setMenuOpen(v => !v)}
                        className="no-hover w-full flex items-center gap-2.5 rounded-md px-2 py-2 hover:bg-gray-100 dark:hover:bg-gray-800 text-left"
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        aria-label="Account menu"
                    >
                        {user.avatar
                            ? <img src={user.avatar} alt="" className="w-7 h-7 rounded-full object-cover flex-shrink-0" />
                            : <span className="w-7 h-7 rounded-full bg-gray-200 dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-xs font-semibold flex items-center justify-center flex-shrink-0" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>}
                        <span className="min-w-0 flex-1 text-sm font-medium text-gray-900 dark:text-white truncate">{user.name}</span>
                    </button>
                    {menuOpen && (
                        <div role="menu" className={`absolute bottom-full mb-2 left-0 right-0 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-1 z-50`}>
                            {([
                                ['/profile', 'Profile and stats'],
                                ['/profile?tab=settings', 'Settings'],
                                ['/about', 'About Code2Coder'],
                            ] as const).map(([to, label]) => (
                                <Link key={to} role="menuitem" to={to} onClick={() => { setMenuOpen(false); onNavigated?.(); }} className="no-hover block px-3 py-2 rounded-md text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800">
                                    {label}
                                </Link>
                            ))}
                            <div className="my-1 border-t border-gray-100 dark:border-gray-800" />
                            <button role="menuitem" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="no-hover w-full text-left px-3 py-2 rounded-md text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800">
                                {theme === 'dark' ? 'Light mode' : 'Dark mode'}
                            </button>
                            <button role="menuitem" onClick={async () => { setMenuOpen(false); await logout(); }} className="no-hover w-full text-left px-3 py-2 rounded-md text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20">
                                Sign out
                            </button>
                        </div>
                    )}
                </div>

                {!hideCollapse && (
                <button
                    onClick={onToggleCollapsed}
                    className="no-hover hidden md:block text-left rounded-md px-2.5 py-1.5 text-sm text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                    aria-label="Collapse sidebar"
                >
                    Collapse
                </button>
                )}
            </div>
        </nav>
    );
};
