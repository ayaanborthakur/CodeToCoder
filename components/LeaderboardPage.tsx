import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { getLeaderboardData, getClassLeaderboardData, getSchoolLeaderboardData, LeaderboardEntry } from '../services/leaderboardService';
import { useAuth } from '../contexts/AuthContext';
import { PageHeader, Spinner, inputClass } from './ui';
import { TIER_METAL } from './rewards/BadgeMedal';

type LeaderboardScope = 'global' | 'class' | 'school';

/** Gold, silver, bronze for places 1–3. */
const PLACE_METAL = [TIER_METAL.gold, TIER_METAL.silver, TIER_METAL.bronze];

const Avatar: React.FC<{ entry: LeaderboardEntry; size: number; ring?: string }> = ({ entry, size, ring }) => (
    <span className="rounded-full overflow-hidden flex items-center justify-center bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-200 font-semibold flex-shrink-0"
        style={{ width: size, height: size, boxShadow: ring ? `0 0 0 2px ${ring}` : undefined, fontSize: size * 0.38 }}>
        {entry.avatar ? <img src={entry.avatar} alt="" className="w-full h-full object-cover" /> : entry.username.charAt(0).toUpperCase()}
    </span>
);

const memberSince = (timestamp?: number) => {
    if (!timestamp) return '—';
    const days = Math.ceil(Math.abs(Date.now() - timestamp) / 86400000);
    if (days < 30) return `${days}d`;
    return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
};

/** Places 1–3 standing on bars that grow in, second and third either side. */
const Podium: React.FC<{ top: LeaderboardEntry[]; meId?: string }> = ({ top, meId }) => {
    const order = [1, 0, 2].filter(i => top[i]);
    const heights = [148, 108, 80];
    return (
        <div className="flex items-end justify-center gap-3 sm:gap-6 pt-4">
            {order.map(i => {
                const e = top[i];
                const [, mid, dark] = PLACE_METAL[i];
                return (
                    <div key={e.userId} className="flex flex-col items-center w-28 sm:w-40">
                        <div className="rw-pop flex flex-col items-center mb-3" style={{ animationDelay: `${500 + (2 - i) * 120}ms` }}>
                            <Avatar entry={e} size={i === 0 ? 64 : 52} ring={mid} />
                            <div className={`mt-2 text-sm font-medium truncate max-w-full ${e.userId === meId ? 'text-green-600 dark:text-green-400' : 'text-gray-900 dark:text-white'}`}>@{e.username}</div>
                            <div className="font-mono text-xs text-gray-500 tabular-nums"><span className="text-amber-500">★</span> {e.net_value.toLocaleString()}</div>
                        </div>
                        <div className="rw-grow w-full rounded-t-lg border-x border-t flex items-start justify-center pt-3"
                            style={{ height: heights[i], animationDelay: `${(2 - i) * 120}ms`, background: `linear-gradient(to bottom, ${mid}26, transparent)`, borderColor: `${mid}55` }}>
                            <span className="font-mono text-2xl font-semibold" style={{ color: i === 1 ? dark : mid }}>{i + 1}</span>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export const LeaderboardPage: React.FC = () => {
    const { user } = useAuth();
    const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [scope, setScope] = useState<LeaderboardScope>('global');

    const hasClass = !!user?.classId;
    // Only approved members (not pending) count as "in" a school.
    const hasSchool = !!user?.schoolId && !user?.schoolJoinPending;

    useEffect(() => {
        let live = true;
        (async () => {
            setLoading(true);
            setFailed(false);
            try {
                const data = scope === 'class' && user?.classId ? await getClassLeaderboardData(user.classId)
                    : scope === 'school' && user?.schoolId ? await getSchoolLeaderboardData(user.schoolId)
                        // Top 100 is plenty for the podium and list.
                        : await getLeaderboardData(100);
                if (live) setEntries(data);
            } catch (error) {
                console.error('Failed to load leaderboard:', error);
                if (live) setFailed(true);
            } finally {
                if (live) setLoading(false);
            }
        })();
        return () => { live = false; };
    }, [scope, user?.classId, user?.schoolId]);

    const q = searchQuery.trim().toLowerCase();
    const rows = q ? entries.filter(e => e.username.toLowerCase().includes(q)) : entries;
    const topValue = Math.max(1, entries[0]?.net_value ?? 1);
    const me = entries.find(e => e.userId === user?.id);
    const ahead = me && me.rank > 1 ? entries.find(e => e.rank === me.rank - 1) : undefined;

    const scopes: [LeaderboardScope, string, boolean, string][] = [
        ['global', 'Everyone', true, ''],
        ['class', 'My class', hasClass, 'Join a class to see class rankings'],
        ['school', 'My school', hasSchool, 'Join a school to see school rankings'],
    ];

    return (
        <div className="h-full w-full overflow-y-auto">
            <Helmet><title>Leaderboard</title></Helmet>
            <div className="px-4 sm:px-8 py-6 sm:py-8">
                <PageHeader
                    eyebrow="Rewards"
                    title="Leaderboard"
                    meta={loading ? '' : `${entries.length} coders · by net worth`}
                    actions={
                        <input type="search" placeholder="Find a username" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                            className={`${inputClass} !h-9 !py-1 w-48 text-sm`} aria-label="Find a username" />
                    }
                />

                <div className="-mt-3 mb-6 flex gap-6 border-b border-gray-200 dark:border-gray-800 text-sm" role="tablist">
                    {scopes.map(([id, label, ok, why]) => (
                        <button key={id} role="tab" aria-selected={scope === id} disabled={!ok} title={ok ? undefined : why} onClick={() => setScope(id)}
                            className={`no-hover -mb-px py-2.5 border-b-2 ${scope === id
                                ? 'border-green-500 text-gray-900 dark:text-white font-medium'
                                : ok ? 'border-transparent text-gray-500 hover:text-gray-900 dark:hover:text-white' : 'border-transparent text-gray-400 dark:text-gray-700 cursor-not-allowed'}`}>
                            {label}
                        </button>
                    ))}
                </div>

                {loading ? (
                    <div className="py-24 flex justify-center"><Spinner label="Loading rankings" /></div>
                ) : failed ? (
                    <div className="py-16 text-center text-sm text-gray-500">Couldn't load the rankings. Check your connection and try again.</div>
                ) : entries.length === 0 ? (
                    <div className="py-16 text-center text-sm text-gray-500">No one is ranked here yet.</div>
                ) : (
                    <>
                        {!q && <Podium top={entries.slice(0, 3)} meId={user?.id} />}

                        {me && !q && (
                            <div className="rw-row mt-6 mb-4 flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border border-green-600/40 bg-green-600/[0.06] px-4 py-3 text-sm" style={{ animationDelay: '700ms' }}>
                                <span className="text-gray-500">Your rank</span>
                                <span className="font-mono text-lg font-semibold text-gray-900 dark:text-white">#{me.rank}</span>
                                <span className="font-mono text-gray-500"><span className="text-amber-500">★</span> {me.net_value.toLocaleString()}</span>
                                <span className="flex-1" />
                                <span className="text-gray-500">
                                    {ahead ? <><span className="font-mono text-gray-900 dark:text-white">{(ahead.net_value - me.net_value + 1).toLocaleString()} ★</span> to pass @{ahead.username}</> : 'You are in first place.'}
                                </span>
                            </div>
                        )}

                        <div className={`${me && !q ? '' : 'mt-6'} rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden`}>
                            <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_7rem] md:grid-cols-[4rem_minmax(0,1fr)_7rem_minmax(0,14rem)] gap-x-4 px-4 py-2.5 border-b border-gray-200 dark:border-gray-800 text-xs text-gray-500">
                                <span>Rank</span><span>Coder</span><span className="hidden md:block">Joined</span><span className="text-right md:text-left">Net worth</span>
                            </div>
                            {rows.length === 0 && <div className="px-4 py-10 text-center text-sm text-gray-500">No one called “{searchQuery}”.</div>}
                            {rows.map((e, i) => {
                                const mine = e.userId === user?.id;
                                const metal = e.rank <= 3 ? PLACE_METAL[e.rank - 1][1] : undefined;
                                return (
                                    <div key={e.userId}
                                        className={`rw-row grid grid-cols-[3.5rem_minmax(0,1fr)_7rem] md:grid-cols-[4rem_minmax(0,1fr)_7rem_minmax(0,14rem)] gap-x-4 items-center px-4 py-2.5 border-b last:border-b-0 border-gray-100 dark:border-gray-800/70 transition-colors ${mine ? 'bg-green-600/[0.07]' : 'hover:bg-gray-50 dark:hover:bg-gray-800/40'}`}
                                        style={{ animationDelay: `${Math.min(i, 15) * 35}ms`, boxShadow: mine ? 'inset 2px 0 0 #16a34a' : undefined }}>
                                        <span className="font-mono text-sm tabular-nums" style={{ color: metal }}>{metal ? '' : '#'}{e.rank}</span>
                                        <span className="flex items-center gap-3 min-w-0">
                                            <Avatar entry={e} size={30} ring={metal} />
                                            <span className={`truncate text-sm ${mine ? 'text-green-700 dark:text-green-400 font-medium' : 'text-gray-900 dark:text-white'}`}>@{e.username}{mine && <span className="ml-1.5 font-mono text-xs text-gray-500">you</span>}</span>
                                        </span>
                                        <span className="hidden md:block font-mono text-xs text-gray-500">{memberSince(e.joinedAt)}</span>
                                        <span className="flex items-center gap-3 justify-end md:justify-start">
                                            <span className="hidden md:block flex-1 h-1 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                                                <span className="rw-fill block h-full rounded-full" style={{ width: `${(e.net_value / topValue) * 100}%`, background: metal ?? (mine ? '#16a34a' : '#71717a'), animationDelay: `${200 + Math.min(i, 15) * 35}ms` }} />
                                            </span>
                                            <span className="font-mono text-sm text-gray-900 dark:text-white tabular-nums w-16 text-right">{e.net_value.toLocaleString()}</span>
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};
