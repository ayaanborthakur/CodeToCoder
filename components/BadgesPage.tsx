import React, { useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { PageHeader } from './ui';
import { BADGE_CATEGORIES, getAllBadges, getBadgesByType, getEarnedBadges } from '../services/achievementService';
import type { Badge, BadgeType, UserAchievements } from '../types';
import { BadgeMedal, TIER_METAL } from './rewards/BadgeMedal';

/** Counts that badges are measured against, where we know them. */
export interface BadgeCounts {
    lesson?: number;
    streak?: number;
    totalLessons?: number;
}

type Filter = 'all' | 'earned' | 'locked';

const requirementOf = (b: Badge, counts: BadgeCounts) =>
    b.id === 'lesson_platinum' ? counts.totalLessons ?? b.requirement : b.requirement;

const UNIT: Partial<Record<BadgeType, string>> = { lesson: 'lessons', practice: 'problems', quiz: 'quizzes', project: 'projects', streak: 'days', collection: 'stars' };

const BadgeTile: React.FC<{ badge: Badge; earned: boolean; counts: BadgeCounts; index: number }> = ({ badge, earned, counts, index }) => {
    const required = requirementOf(badge, counts);
    const current = counts[badge.type as 'lesson' | 'streak'];
    const pct = !earned && current !== undefined ? Math.min(100, (current / required) * 100) : null;
    const [, mid] = TIER_METAL[badge.tier];
    return (
        <div className="rw-pop group relative flex flex-col items-center text-center rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-3 pt-5 pb-4 transition-[transform,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-gray-300 dark:hover:border-gray-700"
            style={{ animationDelay: `${Math.min(index, 20) * 30}ms` }}>
            <div className={`relative rounded-full transition-transform duration-500 [transition-timing-function:cubic-bezier(.3,1.4,.5,1)] ${earned ? 'rw-sheen group-hover:-rotate-[8deg] group-hover:scale-[1.06]' : ''}`}>
                <BadgeMedal type={badge.type} tier={badge.tier} earned={earned} size={68} />
            </div>
            <div className={`mt-3 text-sm font-medium leading-tight ${earned ? 'text-gray-900 dark:text-white' : 'text-gray-600 dark:text-gray-400'}`}>{badge.name}</div>
            <div className="mt-1 text-xs text-gray-500 leading-snug min-h-[2rem]">
                {badge.id === 'lesson_platinum' ? 'Complete every lesson' : badge.description}
            </div>
            <div className="mt-3 w-full">
                {earned ? (
                    <span className="font-mono text-[0.6875rem]" style={{ color: mid }}>{badge.tier} · earned</span>
                ) : pct !== null ? (
                    <div>
                        <div className="h-1 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
                            <div className="rw-fill h-full rounded-full bg-green-600" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="mt-1 font-mono text-[0.6875rem] text-gray-500 tabular-nums">{Math.min(current!, required)}/{required} {UNIT[badge.type] ?? ''}</div>
                    </div>
                ) : (
                    <span className="font-mono text-[0.6875rem] text-gray-500">{badge.tier} · locked</span>
                )}
            </div>
        </div>
    );
};

/** Every badge, grouped by kind, with the ones you have in colour. */
export const BadgeGrid: React.FC<{ achievements?: UserAchievements; counts?: BadgeCounts; filter?: Filter }> = ({ achievements, counts = {}, filter = 'all' }) => {
    const earnedIds = useMemo(() => new Set(getEarnedBadges(achievements).map(b => b.id)), [achievements]);
    let index = 0;
    return (
        <div className="space-y-8">
            {(Object.entries(getBadgesByType()) as [BadgeType, Badge[]][]).map(([type, badges]) => {
                const shown = badges.filter(b => filter === 'all' || (filter === 'earned') === earnedIds.has(b.id));
                if (!BADGE_CATEGORIES[type] || shown.length === 0) return null;
                const got = badges.filter(b => earnedIds.has(b.id)).length;
                return (
                    <section key={type}>
                        <div className="flex items-baseline gap-2 mb-3">
                            <h2 className="text-sm font-semibold text-gray-900 dark:text-white">{BADGE_CATEGORIES[type].label}</h2>
                            <span className="font-mono text-xs text-gray-500">{got}/{badges.length}</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                            {shown.map(b => <BadgeTile key={b.id} badge={b} earned={earnedIds.has(b.id)} counts={counts} index={index++} />)}
                        </div>
                    </section>
                );
            })}
        </div>
    );
};

export const BadgesPage: React.FC<{ achievements?: UserAchievements; counts: BadgeCounts }> = ({ achievements, counts }) => {
    const [filter, setFilter] = useState<Filter>('all');
    const all = getAllBadges();
    const earned = getEarnedBadges(achievements);
    const pct = all.length ? (earned.length / all.length) * 100 : 0;

    // The locked badge you're closest to, among the ones we can measure.
    const next = useMemo(() => {
        const ids = new Set(earned.map(b => b.id));
        return all
            .filter(b => !ids.has(b.id) && counts[b.type as 'lesson' | 'streak'] !== undefined)
            .map(b => ({ b, k: (counts[b.type as 'lesson' | 'streak'] ?? 0) / requirementOf(b, counts) }))
            .sort((x, y) => y.k - x.k)[0];
    }, [all, earned, counts]);

    return (
        <div className="h-full w-full overflow-y-auto">
            <Helmet><title>Badges</title></Helmet>
            <div className="px-4 sm:px-8 py-6 sm:py-8">
                <PageHeader eyebrow="Rewards" title="Badges" meta={`${earned.length} of ${all.length} earned`} />

                <div className="mb-8 grid gap-4 md:grid-cols-[1fr_auto] items-center">
                    <div>
                        <div className="h-2 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
                            <div className="rw-fill h-full rounded-full bg-green-600" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="mt-2 text-sm text-gray-500">
                            {next
                                ? <>Next up: <span className="text-gray-900 dark:text-white font-medium">{next.b.name}</span> <span className="font-mono text-xs">{Math.round(next.k * 100)}%</span></>
                                : earned.length === all.length ? 'Every badge earned.' : 'Finish lessons and keep your streak going to earn more.'}
                        </div>
                    </div>
                    <div className="flex gap-5 text-sm" role="tablist">
                        {(['all', 'earned', 'locked'] as const).map(f => (
                            <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
                                className={`no-hover pb-1 border-b-2 capitalize ${filter === f ? 'border-green-500 text-gray-900 dark:text-white font-medium' : 'border-transparent text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}>
                                {f}
                            </button>
                        ))}
                    </div>
                </div>

                <BadgeGrid key={filter} achievements={achievements} counts={counts} filter={filter} />
            </div>
        </div>
    );
};
