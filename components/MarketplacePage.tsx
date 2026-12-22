import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { PageHeader, Spinner } from './ui';
import { useAuth } from '../contexts/AuthContext';
import { CollectionPage } from './CollectionPage';
import {
    getMarketplaceData,
    purchasePack,
    claimDailyPrize,
    isDailyPrizeAvailable,
    getTimeUntilDailyPrize,
    claimChallengeReward
} from '../services/marketplaceService';
import { PACKS_DATA, type PackData } from '../data/packsData';
import { COLLECTIBLES } from '../data/collectiblesData';
import type { UserStars, DailyChallenge, Collectible } from '../types';
import { ViewState } from './Header';
import { PackOpeningModal } from './PackOpeningModal';
import { PACK_HEX, RARITY_HEX, RARITY_ORDER, prefersReducedMotion } from './rewards/rarity';

interface MarketplacePageProps {
    onNavigate: (view: ViewState) => void;
    onOpenAuth: () => void;
    starBalance?: number;
}

/** Counts up (or down) to a number instead of jumping to it. */
const useCountUp = (target: number, ms = 700) => {
    const [shown, setShown] = useState(target);
    const from = useRef(target);
    useEffect(() => {
        if (prefersReducedMotion() || from.current === target) { setShown(target); from.current = target; return; }
        const start = performance.now();
        const a = from.current;
        let raf = 0;
        const step = (t: number) => {
            const k = Math.min(1, (t - start) / ms);
            const eased = 1 - Math.pow(1 - k, 3);
            setShown(Math.round(a + (target - a) * eased));
            if (k < 1) raf = requestAnimationFrame(step); else from.current = target;
        };
        raf = requestAnimationFrame(step);
        return () => { cancelAnimationFrame(raf); from.current = target; };
    }, [target, ms]);
    return shown;
};

/** The odds of each rarity in a pack, as one thin stacked bar. */
const OddsBar: React.FC<{ pack: PackData }> = ({ pack }) => {
    const rows = RARITY_ORDER.filter(r => pack.dropRates[r] > 0);
    const top = rows[rows.length - 1];
    return (
        <div>
            <div className="flex h-1.5 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-800" role="img"
                aria-label={rows.map(r => `${r} ${Math.round(pack.dropRates[r] * 100)}%`).join(', ')}>
                {rows.map(r => (
                    <span key={r} title={`${r} ${(pack.dropRates[r] * 100).toFixed(pack.dropRates[r] < 0.01 ? 1 : 0)}%`}
                        className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${pack.dropRates[r] * 100}%`, background: RARITY_HEX[r] }} />
                ))}
            </div>
            <div className="mt-1.5 flex justify-between font-mono text-[0.6875rem] text-gray-500">
                <span>{pack.collectibleCount.min === pack.collectibleCount.max ? pack.collectibleCount.min : `${pack.collectibleCount.min}–${pack.collectibleCount.max}`} cards</span>
                <span>up to <span style={{ color: RARITY_HEX[top] }}>{top}</span></span>
            </div>
        </div>
    );
};

/** One pack for sale: a small pack that tilts toward the pointer. */
const PackCard: React.FC<{ pack: PackData; balance: number; busy: boolean; onBuy: () => void; index: number }> = ({ pack, balance, busy, onBuy, index }) => {
    const [tilt, setTilt] = useState({ x: 0, y: 0, lx: 50, ly: 30 });
    const c = PACK_HEX[pack.tier] ?? PACK_HEX.starter;
    const canAfford = balance >= pack.cost;
    const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (prefersReducedMotion()) return;
        const r = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        setTilt({ x: (0.5 - py) * 16, y: (px - 0.5) * 20, lx: px * 100, ly: py * 100 });
    };
    return (
        <div className="rw-row flex flex-col rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4" style={{ animationDelay: `${index * 60}ms` }}>
            <div className="flex justify-center py-3" style={{ perspective: 700 }} onMouseMove={onMove} onMouseLeave={() => setTilt({ x: 0, y: 0, lx: 50, ly: 30 })}>
                <div className="rw-sheen relative w-28 h-40 rounded-lg border-2 shadow-lg"
                    style={{ background: c.face, borderColor: c.edge, transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`, transition: 'transform .15s ease-out' }}>
                    <div className="absolute inset-x-0 top-0 h-5 border-b-2 border-dashed opacity-60" style={{ background: c.edge, borderColor: c.ink }} />
                    <div className="absolute inset-0 pointer-events-none rounded-md" style={{ background: `radial-gradient(circle at ${tilt.lx}% ${tilt.ly}%, rgba(255,255,255,.2), transparent 60%)` }} />
                    <div className="absolute inset-0 pt-4 flex flex-col items-center justify-center gap-1.5 text-center px-2" style={{ color: c.ink }}>
                        <span className="text-3xl leading-none">★</span>
                        <span className="font-mono text-[0.6875rem] font-semibold leading-tight">{pack.name.replace(/ Pack$/, '')}</span>
                    </div>
                </div>
            </div>
            <div className="mt-2 font-semibold text-gray-900 dark:text-white">{pack.name}</div>
            <p className="mt-0.5 mb-4 text-sm text-gray-500 dark:text-gray-400 leading-snug flex-1">{pack.description}</p>
            <OddsBar pack={pack} />
            <button onClick={onBuy} disabled={!canAfford || busy}
                className={`no-hover mt-4 h-9 rounded-md text-sm font-semibold ${canAfford
                    ? 'bg-green-600 hover:bg-green-500 text-white disabled:opacity-60'
                    : 'border border-gray-200 dark:border-gray-800 text-gray-500 cursor-not-allowed'}`}>
                {busy ? 'Buying…' : canAfford ? <>Buy <span className="font-mono">· {pack.cost} ★</span></> : <span className="font-mono">need {pack.cost - balance} more ★</span>}
            </button>
        </div>
    );
};

export const MarketplacePage: React.FC<MarketplacePageProps> = ({ onNavigate, onOpenAuth, starBalance }) => {
    const { user } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab: 'market' | 'collection' = searchParams.get('tab') === 'collection' ? 'collection' : 'market';
    const setTab = (t: 'market' | 'collection') => setSearchParams(t === 'collection' ? { tab: 'collection' } : {}, { replace: true });
    const [stars, setStars] = useState<UserStars | null>(null);
    const [dailyChallenges, setDailyChallenges] = useState<DailyChallenge[]>([]);
    const [dailyPrizeAvailable, setDailyPrizeAvailable] = useState(false);
    const [hoursUntilPrize, setHoursUntilPrize] = useState(0);
    const [purchasingPack, setPurchasingPack] = useState<string | null>(null);
    const [claimingPrize, setClaimingPrize] = useState(false);
    const [claimingChallengeId, setClaimingChallengeId] = useState<string | null>(null);
    const [gain, setGain] = useState<{ n: number; key: number } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [opening, setOpening] = useState<{ packId: string; items: Collectible[] } | null>(null);

    const loadData = async () => {
        if (!user) return;
        const data = await getMarketplaceData(user.id);
        setStars(data.stars);
        setDailyChallenges(data.dailyChallenges);
        setDailyPrizeAvailable(isDailyPrizeAvailable(user.id, data));
        setHoursUntilPrize(getTimeUntilDailyPrize(user.id, data));
    };

    useEffect(() => { loadData(); }, [user]);

    // Local dev only: /marketplace?demo=pack plays the opening with sample
    // cards (one of each rarity from common up), without spending stars.
    useEffect(() => {
        if (!import.meta.env.DEV || searchParams.get('demo') !== 'pack') return;
        const pick = (r: Collectible['rarity']) => COLLECTIBLES.find(c => c.rarity === r);
        const items = (['common', 'rare', 'epic', 'legendary', 'divine'] as const).map(pick).filter(Boolean) as Collectible[];
        setOpening({ packId: 'designer_pack', items });
    }, [searchParams]);

    // Keep the balance in step with stars earned elsewhere.
    useEffect(() => {
        const onUpdate = (event: Event) => {
            const detail = (event as CustomEvent).detail;
            if (detail && typeof detail.balance === 'number') setStars(prev => prev ? { ...prev, balance: detail.balance } : null);
        };
        window.addEventListener('starUpdate', onUpdate);
        return () => window.removeEventListener('starUpdate', onUpdate);
    }, []);

    const balance = starBalance ?? stars?.balance ?? 0;
    const shownBalance = useCountUp(balance);

    const showGain = (n: number) => {
        setGain({ n, key: Date.now() });
        window.setTimeout(() => setGain(null), 1600);
    };

    const handlePurchasePack = async (packId: string) => {
        if (!user) return;
        setPurchasingPack(packId);
        setError(null);
        try {
            const result = await purchasePack(user.id, packId);
            await loadData();
            const items = result.collectibles ?? (result.collectible ? [result.collectible] : []);
            if (items.length > 0) setOpening({ packId, items });
        } catch (e) {
            console.error('Failed to purchase pack:', e);
            setError(e instanceof Error && e.message === 'Insufficient stars'
                ? "You don't have enough stars for this pack yet."
                : "Couldn't buy the pack. Check your connection and try again.");
        } finally {
            setPurchasingPack(null);
        }
    };

    const handleClaimDailyPrize = async () => {
        if (!user) return;
        setClaimingPrize(true);
        try {
            const n = await claimDailyPrize(user.id);
            showGain(n);
            await loadData();
        } catch (e) {
            console.error('Failed to claim prize:', e);
        } finally {
            setClaimingPrize(false);
        }
    };

    const handleClaimChallenge = async (challengeId: string) => {
        if (!user) return;
        setClaimingChallengeId(challengeId);
        try {
            const n = await claimChallengeReward(user.id, challengeId);
            if (n) showGain(n);
            await loadData();
        } catch (e) {
            console.error('Failed to claim challenge reward:', e);
        } finally {
            setClaimingChallengeId(null);
        }
    };

    if (!user) {
        return (
            <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
                <h2 className="font-semibold text-gray-900 dark:text-white mb-2">Sign in to use the Star Market</h2>
                <button onClick={() => onNavigate('home')} className="no-hover mt-3 h-10 px-5 rounded-md bg-green-600 hover:bg-green-500 text-white text-sm font-semibold">Go home</button>
            </div>
        );
    }

    if (!stars) return <div className="h-full w-full flex items-center justify-center"><Spinner label="Loading the market" /></div>;

    const doneToday = dailyChallenges.filter(c => c.completed).length;

    return (
        <div className="h-full w-full overflow-y-auto">
            <Helmet><title>Star Market</title></Helmet>

            {opening && (
                <PackOpeningModal packId={opening.packId} collectibles={opening.items} onDone={() => setOpening(null)} />
            )}

            <div className="px-4 sm:px-8 py-6 sm:py-8">
                <PageHeader
                    eyebrow="Rewards"
                    title={activeTab === 'market' ? 'Star Market' : 'Collection'}
                    actions={
                        <div className="flex items-center gap-4">
                            <div className="relative font-mono text-sm text-gray-900 dark:text-white tabular-nums" aria-live="polite">
                                <span className="text-amber-500">★</span> {shownBalance.toLocaleString()}
                                {gain && (
                                    <span key={gain.key} className="rw-pop absolute -top-5 right-0 text-xs text-green-600 dark:text-green-400 whitespace-nowrap">+{gain.n}</span>
                                )}
                            </div>
                            {dailyPrizeAvailable ? (
                                <button onClick={handleClaimDailyPrize} disabled={claimingPrize}
                                    className="no-hover rw-sheen relative h-9 px-4 rounded-md bg-green-600 hover:bg-green-500 text-white text-sm font-semibold disabled:opacity-60">
                                    {claimingPrize ? 'Claiming…' : 'Claim daily prize'}
                                </button>
                            ) : (
                                <span className="text-xs text-gray-500">next prize in <span className="font-mono text-gray-900 dark:text-white">{hoursUntilPrize}h</span></span>
                            )}
                        </div>
                    }
                />

                <div className="-mt-3 mb-6 flex gap-6 border-b border-gray-200 dark:border-gray-800 text-sm" role="tablist">
                    {([['market', 'Market'], ['collection', 'Collection']] as const).map(([id, label]) => (
                        <button key={id} role="tab" aria-selected={activeTab === id} onClick={() => setTab(id)}
                            className={`no-hover -mb-px py-2.5 border-b-2 ${activeTab === id
                                ? 'border-green-500 text-gray-900 dark:text-white font-medium'
                                : 'border-transparent text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}>
                            {label}
                        </button>
                    ))}
                </div>

                {activeTab === 'collection' ? (
                    <CollectionPage onNavigate={onNavigate} onOpenAuth={onOpenAuth} isEmbedded={true} />
                ) : (
                    <>
                        {error && (
                            <div className="mb-6 flex items-center gap-3 text-sm text-red-600 dark:text-red-400">
                                {error}<button onClick={() => setError(null)} className="no-hover text-gray-500 hover:text-gray-900 dark:hover:text-white">Dismiss</button>
                            </div>
                        )}

                        <section className="mb-10">
                            <div className="flex items-baseline gap-2 mb-3">
                                <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Packs</h2>
                                <span className="font-mono text-xs text-gray-500">{PACKS_DATA.length}</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                                {PACKS_DATA.map((pack, i) => (
                                    <PackCard key={pack.id} pack={pack} index={i} balance={balance}
                                        busy={purchasingPack === pack.id} onBuy={() => handlePurchasePack(pack.id)} />
                                ))}
                            </div>
                        </section>

                        <section>
                            <div className="flex items-baseline gap-2 mb-3">
                                <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Daily challenges</h2>
                                <span className="font-mono text-xs text-gray-500">{doneToday}/{dailyChallenges.length} done</span>
                            </div>
                            <div className="rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-800">
                                {dailyChallenges.length === 0 && <div className="px-4 py-6 text-sm text-gray-500">New challenges arrive tomorrow.</div>}
                                {dailyChallenges.map((c, i) => {
                                    const pct = Math.min(100, (c.progress / c.requirement.count) * 100);
                                    return (
                                        <div key={c.id} className="rw-row grid grid-cols-[1fr_auto] md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_5rem_7rem] items-center gap-x-6 gap-y-2 px-4 py-3.5" style={{ animationDelay: `${i * 60}ms` }}>
                                            <div className="min-w-0">
                                                <div className="text-sm font-medium text-gray-900 dark:text-white">{c.title}</div>
                                                <div className="text-xs text-gray-500 truncate">{c.description}</div>
                                            </div>
                                            <div className="hidden md:flex items-center gap-3">
                                                <div className="flex-1 h-1.5 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
                                                    <div className="rw-fill h-full rounded-full bg-green-600" style={{ width: `${pct}%`, animationDelay: `${200 + i * 80}ms` }} />
                                                </div>
                                                <span className="font-mono text-xs text-gray-500 tabular-nums">{c.progress}/{c.requirement.count}</span>
                                            </div>
                                            <span className="hidden md:block font-mono text-xs text-gray-900 dark:text-white">+{c.reward} <span className="text-amber-500">★</span></span>
                                            <div className="text-right">
                                                {c.claimed ? <span className="font-mono text-xs text-gray-500">claimed</span>
                                                    : c.completed ? (
                                                        <button onClick={() => handleClaimChallenge(c.id)} disabled={claimingChallengeId === c.id}
                                                            className="no-hover h-8 px-3 rounded-md bg-green-600 hover:bg-green-500 text-white text-xs font-semibold disabled:opacity-60">
                                                            {claimingChallengeId === c.id ? 'Claiming…' : `Claim ${c.reward} ★`}
                                                        </button>
                                                    ) : <span className="font-mono text-xs text-gray-500 md:hidden">{c.progress}/{c.requirement.count}</span>}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    </>
                )}
            </div>
        </div>
    );
};
