import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { formatCompactNumber } from '../utils/formatters';
import { FEEDBACK_FORM_URL } from '../utils/feedback';

export interface TopNavProps {
    theme: 'light' | 'dark';
    setTheme: (theme: 'light' | 'dark') => void;
    starTargetRef?: React.RefObject<HTMLDivElement | null>;
    starBalance?: number;
    /** Student: assignments still to hand in. */
    todoCount: number;
    /** Teacher: submissions waiting for a grade. */
    toGradeCount: number;
}

interface NavItem { to: string; label: string; count?: number; match: (path: string) => boolean }

const useDismiss = (open: boolean, close: () => void, ref: React.RefObject<HTMLElement | null>) => {
    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
    }, [open, close, ref]);
};

/**
 * The app's main navigation, a ruled bar across the top: the code2coder
 * wordmark, plain text links underlined when active, and the account menu.
 */
export const TopNav: React.FC<TopNavProps> = ({ theme, setTheme, starTargetRef, starBalance, todoCount, toGradeCount }) => {
    const { user, logout } = useAuth();
    const { pathname } = useLocation();
    // The editor screens use the whole window; everywhere else the bar lines up with the page column.
    const fullWidth = /^\/(lessons|practice\/|playground|ide|chat)/.test(pathname);
    const [menuOpen, setMenuOpen] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const mobileRef = useRef<HTMLDivElement>(null);
    const closeMenu = React.useCallback(() => setMenuOpen(false), []);
    const closeMobile = React.useCallback(() => setMobileOpen(false), []);
    useDismiss(menuOpen, closeMenu, menuRef);
    useDismiss(mobileOpen, closeMobile, mobileRef);
    useEffect(() => { setMenuOpen(false); setMobileOpen(false); }, [pathname]);

    if (!user) return null;
    const isTeacher = user.role === 'teacher';

    const items: NavItem[] = isTeacher
        ? [
            { to: '/dashboard', label: 'Home', match: p => p === '/dashboard' },
            { to: '/teacher', label: 'Classes', match: p => p === '/teacher' || (p.startsWith('/teacher/') && !p.startsWith('/teacher/grading')) },
            { to: '/grading', label: 'To grade', count: toGradeCount, match: p => p.startsWith('/grading') },
            { to: '/lessons', label: 'Curriculum', match: p => p.startsWith('/lessons') || p.startsWith('/courses') },
            { to: '/practice', label: 'Practice', match: p => p.startsWith('/practice') },
            { to: '/playground', label: 'Playground', match: p => p.startsWith('/playground') },
            { to: '/calendar', label: 'Calendar', match: p => p.startsWith('/calendar') },
        ]
        : [
            { to: '/dashboard', label: 'Home', match: p => p === '/dashboard' },
            { to: '/lessons', label: 'Courses', match: p => p.startsWith('/lessons') || p.startsWith('/courses') },
            { to: '/practice', label: 'Practice', match: p => p.startsWith('/practice') },
            { to: '/playground', label: 'Playground', match: p => p.startsWith('/playground') },
            { to: '/classroom', label: 'My class', count: todoCount, match: p => p.startsWith('/classroom') },
            { to: '/calendar', label: 'Calendar', match: p => p.startsWith('/calendar') },
        ];

    const Count: React.FC<{ n?: number; label: string }> = ({ n, label }) => (n && n > 0
        ? <span className="ink-mark ml-1.5 font-mono text-xs text-gray-900 dark:text-white" aria-label={`${n} ${label}`}>{n > 99 ? '99+' : n}</span>
        : null);

    const accountLinks = [
        ['/profile', 'Profile'],
        ['/marketplace', 'Star Market'],
        ['/leaderboard', 'Leaderboard'],
        ['/reference', 'Python reference'],
        ['/about', 'About Code2Coder'],
    ] as const;
    const menuItem = 'no-hover block w-full text-left px-4 py-2.5 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800';

    return (
        <header data-tour="sidebar" className="flex-shrink-0 bg-white dark:bg-gray-950 border-b border-gray-900 dark:border-gray-200 relative z-40">
            <div className={`px-4 sm:px-6 flex items-center gap-6 lg:gap-8 h-[60px] ${fullWidth ? 'lg:px-8' : 'max-w-[1120px] mx-auto'}`}>
                <Link to="/dashboard" className="no-hover font-mono text-[17px] font-medium text-gray-900 dark:text-white" aria-label="code2coder home">
                    code2coder
                </Link>

                <nav aria-label="Main" className="hidden md:flex items-stretch self-stretch gap-6 flex-1 min-w-0 overflow-x-auto [scrollbar-width:none]">
                    {items.map(item => {
                        const active = item.match(pathname);
                        return (
                            <Link
                                key={item.to}
                                to={item.to}
                                aria-current={active ? 'page' : undefined}
                                className={`no-hover inline-flex items-center whitespace-nowrap text-[15px] border-b-[3px] pt-[3px] ${active
                                    ? 'border-gray-900 dark:border-white text-gray-900 dark:text-white font-medium'
                                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                            >
                                {item.label}<Count n={item.count} label={isTeacher ? 'to grade' : 'to do'} />
                            </Link>
                        );
                    })}
                </nav>
                <span className="flex-1 md:hidden" />

                <div className="hidden md:flex items-center gap-5 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                    {starBalance !== undefined && (
                        <Link to="/marketplace" className="no-hover hover:text-gray-900 dark:hover:text-white">
                            <div ref={starTargetRef as React.RefObject<HTMLDivElement>} className="inline">
                                <span className="font-mono text-gray-900 dark:text-white">{formatCompactNumber(starBalance)}</span> stars
                            </div>
                        </Link>
                    )}
                    {FEEDBACK_FORM_URL && (
                        <a href={FEEDBACK_FORM_URL} target="_blank" rel="noopener noreferrer" className="no-hover hover:text-gray-900 dark:hover:text-white" aria-label="Send feedback (opens a Google Form in a new tab)">
                            Feedback
                        </a>
                    )}
                    <div ref={menuRef} className="relative">
                        <button
                            onClick={() => setMenuOpen(v => !v)}
                            className="no-hover inline-flex items-center gap-1.5 py-2 text-gray-900 dark:text-white"
                            aria-haspopup="menu"
                            aria-expanded={menuOpen}
                        >
                            {user.name}
                            <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        </button>
                        {menuOpen && (
                            <div role="menu" className="absolute right-0 top-full mt-2 w-60 bg-white dark:bg-gray-900 border border-gray-900 dark:border-gray-200 py-1 text-[15px]">
                                <div className="px-4 py-2.5 border-b border-gray-200 dark:border-gray-800 text-xs text-gray-500 dark:text-gray-400 capitalize">{user.role ?? 'Student'}{user.username ? ` · @${user.username}` : ''}</div>
                                {accountLinks.map(([to, label]) => (
                                    <Link key={to} role="menuitem" to={to} className={menuItem}>{label}</Link>
                                ))}
                                <div className="my-1 border-t border-gray-200 dark:border-gray-800" />
                                <button role="menuitem" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className={menuItem}>
                                    {theme === 'dark' ? 'Light mode' : 'Dark mode'}
                                </button>
                                <button role="menuitem" onClick={async () => { setMenuOpen(false); await logout(); }} className={`${menuItem} !text-red-700 dark:!text-red-400`}>
                                    Sign out
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                <div ref={mobileRef} className="md:hidden">
                    <button
                        onClick={() => setMobileOpen(v => !v)}
                        className="no-hover p-2 -mr-2 text-gray-900 dark:text-white"
                        aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
                        aria-expanded={mobileOpen}
                    >
                        {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                    </button>
                    {mobileOpen && (
                        <div className="absolute left-0 right-0 top-full bg-white dark:bg-gray-950 border-b border-gray-900 dark:border-gray-200 max-h-[80vh] overflow-y-auto">
                            <nav aria-label="Main">
                                {items.map(item => (
                                    <Link key={item.to} to={item.to} aria-current={item.match(pathname) ? 'page' : undefined}
                                        className={`no-hover flex items-center px-5 py-3.5 border-b border-gray-200 dark:border-gray-800 ${item.match(pathname) ? 'font-medium text-gray-900 dark:text-white' : 'text-gray-600 dark:text-gray-300'}`}>
                                        {item.match(pathname) && <span className="w-1 h-4 bg-gray-900 dark:bg-white mr-3" aria-hidden="true" />}
                                        {item.label}<Count n={item.count} label={isTeacher ? 'to grade' : 'to do'} />
                                    </Link>
                                ))}
                            </nav>
                            {accountLinks.map(([to, label]) => (
                                <Link key={to} to={to} className="no-hover block px-5 py-3 text-sm text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-800">{label}</Link>
                            ))}
                            <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="no-hover block w-full text-left px-5 py-3 text-sm text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-800">
                                {theme === 'dark' ? 'Light mode' : 'Dark mode'}
                            </button>
                            <button onClick={async () => { setMobileOpen(false); await logout(); }} className="no-hover block w-full text-left px-5 py-3 text-sm text-red-700 dark:text-red-400">
                                Sign out · {user.name}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
};
