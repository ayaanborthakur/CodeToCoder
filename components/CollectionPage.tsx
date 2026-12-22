import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getOwnedCollectibles, sellCollectible, sellAllDuplicates } from '../services/marketplaceService';
import { COLLECTIBLES, COLLECTIBLE_SELL_RATES } from '../data/collectiblesData';
import type { Collectible, Rarity } from '../types';
import { ViewState } from './Header';
import { Spinner } from './ui';
import { RARITY_HEX, RARITY_ORDER, rarityRank } from './rewards/rarity';

interface CollectionPageProps {
    onNavigate: (view: ViewState) => void;
    onOpenAuth: () => void;
    isEmbedded?: boolean;
}

type Owned = Collectible & { count: number };

/** One card in the grid: owned cards show their face, missing ones a dashed outline. */
const CollectibleCard: React.FC<{ item: Collectible; count: number; onOpen?: () => void; index: number }> = ({ item, count, onOpen, index }) => {
    const color = RARITY_HEX[item.rarity];
    const rank = rarityRank(item.rarity);
    const delay = { animationDelay: `${Math.min(index, 24) * 18}ms` };
    if (count === 0) {
        return (
            <div className="rw-pop relative aspect-[3/4] rounded-lg border border-dashed border-gray-300 dark:border-gray-700 flex flex-col items-center justify-center gap-1 p-2" style={delay}
                title={`Not collected yet · ${item.rarity}`}>
                <span className="font-mono text-2xl" style={{ color, opacity: 0.35 }}>?</span>
                <span className="font-mono text-[0.625rem]" style={{ color, opacity: 0.6 }}>{item.rarity}</span>
            </div>
        );
    }
    return (
        <button onClick={onOpen} style={{ ...delay, borderColor: color, boxShadow: rank >= 3 ? `0 0 24px -10px ${color}` : undefined }}
            className={`no-hover rw-pop rw-sheen group relative aspect-[3/4] rounded-lg border-2 bg-white dark:bg-[#131316] flex flex-col p-2.5 text-left transition-transform duration-300 ease-out hover:-translate-y-1 ${rank >= 4 ? 'rw-sheen-auto' : ''}`}>
            <span className="flex items-center justify-between">
                <span className="font-mono text-[0.625rem]" style={{ color }}>{item.rarity}</span>
                {count > 1 && <span className="font-mono text-[0.625rem] text-gray-500">×{count}</span>}
            </span>
            <span className="flex-1 flex items-center justify-center text-4xl select-none transition-transform duration-300 group-hover:scale-110">{item.image}</span>
            <span className="text-xs font-medium text-gray-900 dark:text-white leading-tight line-clamp-2">{item.name}</span>
        </button>
    );
};

export const CollectionPage: React.FC<CollectionPageProps> = () => {
    const { user } = useAuth();
    const [owned, setOwned] = useState<Owned[]>([]);
    const [loading, setLoading] = useState(true);
    const [rarity, setRarity] = useState<Rarity | 'all'>('all');
    const [showMissing, setShowMissing] = useState(true);
    const [open, setOpen] = useState<Owned | null>(null);
    const [sellAmount, setSellAmount] = useState(1);
    const [busy, setBusy] = useState(false);
    const [note, setNote] = useState<string | null>(null);

    const load = async () => {
        if (!user) return;
        setLoading(true);
        try { setOwned(await getOwnedCollectibles(user.id)); }
        catch (e) { console.error('Failed to load collection:', e); }
        finally { setLoading(false); }
    };
    useEffect(() => { load(); }, [user]);

    const countOf = useMemo(() => new Map(owned.map(o => [o.id, o.count])), [owned]);
    const byRarity = useMemo(() => RARITY_ORDER.map(r => ({
        r, total: COLLECTIBLES.filter(c => c.rarity === r).length, got: owned.filter(o => o.rarity === r).length,
    })), [owned]);
    const dupes = owned.reduce((n, o) => n + Math.max(0, o.count - 1), 0);
    const dupeValue = owned.reduce((n, o) => n + Math.max(0, o.count - 1) * (COLLECTIBLE_SELL_RATES[o.rarity] ?? 0), 0);

    // Owned first (rarest first), then the ones still to find.
    const shown = useMemo(() => {
        const list = COLLECTIBLES.filter(c => (rarity === 'all' || c.rarity === rarity) && (showMissing || countOf.has(c.id)));
        return [...list].sort((a, b) => Number(countOf.has(b.id)) - Number(countOf.has(a.id)) || rarityRank(b.rarity) - rarityRank(a.rarity));
    }, [rarity, showMissing, countOf]);

    const flash = (msg: string) => { setNote(msg); window.setTimeout(() => setNote(null), 3000); };

    const sell = async () => {
        if (!user || !open || busy) return;
        if (!window.confirm(`Sell ${sellAmount} × ${open.name} for ${sellAmount * (COLLECTIBLE_SELL_RATES[open.rarity] ?? 0)} ★?`)) return;
        setBusy(true);
        try {
            await sellCollectible(user.id, open.id, sellAmount);
            await load();
            flash(`Sold ${sellAmount} × ${open.name}.`);
            setOpen(null);
            setSellAmount(1);
        } catch (e) {
            console.error('Failed to sell item:', e);
            flash(e instanceof Error && e.message === 'Not enough items to sell' ? "You don't have that many to sell." : "Couldn't sell it. Check your connection and try again.");
        } finally { setBusy(false); }
    };

    const sellDupes = async () => {
        if (!user || busy || dupes === 0) return;
        if (!window.confirm(`Sell ${dupes} duplicate${dupes === 1 ? '' : 's'} for ${dupeValue} ★? You keep one of each.`)) return;
        setBusy(true);
        try {
            const r = await sellAllDuplicates(user.id);
            await load();
            flash(`Sold ${r.totalSold} duplicate${r.totalSold === 1 ? '' : 's'} for ${r.totalEarned} ★.`);
        } catch (e) {
            console.error('Failed to sell duplicates:', e);
            flash("Couldn't sell duplicates. Check your connection and try again.");
        } finally { setBusy(false); }
    };

    if (loading) return <div className="py-24 flex justify-center"><Spinner label="Loading your collection" /></div>;

    const total = COLLECTIBLES.length;

    return (
        <div>
            {/* Progress by rarity; each column is also a filter. */}
            <div className="mb-6 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 grid grid-cols-4 sm:grid-cols-8 divide-x divide-gray-200 dark:divide-gray-800 overflow-hidden">
                {[{ r: 'all' as const, got: owned.length, total }, ...byRarity].map(({ r, got, total: t }, i) => {
                    const on = rarity === r;
                    const color = r === 'all' ? undefined : RARITY_HEX[r];
                    return (
                        <button key={r} onClick={() => setRarity(r)} aria-pressed={on}
                            className={`no-hover relative text-left px-3 py-3 transition-colors ${i >= 4 ? 'border-t sm:border-t-0 border-gray-200 dark:border-gray-800' : ''} ${on ? 'bg-gray-50 dark:bg-gray-800/60' : 'hover:bg-gray-50 dark:hover:bg-gray-800/30'}`}>
                            <span className="block font-mono text-[0.6875rem]" style={{ color: color ?? undefined }}>{r === 'all' ? <span className="text-gray-500">all</span> : r}</span>
                            <span className="block mt-0.5 font-mono text-sm text-gray-900 dark:text-white tabular-nums">{got}<span className="text-gray-400 dark:text-gray-600">/{t}</span></span>
                            <span className="mt-2 block h-1 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                                <span className="rw-fill block h-full rounded-full" style={{ width: `${t ? (got / t) * 100 : 0}%`, background: color ?? '#16a34a', animationDelay: `${i * 50}ms` }} />
                            </span>
                            {on && <span className="absolute inset-x-0 bottom-0 h-0.5" style={{ background: color ?? '#16a34a' }} />}
                        </button>
                    );
                })}
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <span className="font-mono text-xs text-gray-500">{shown.length} shown</span>
                <label className="flex items-center gap-2 text-gray-600 dark:text-gray-400 cursor-pointer select-none">
                    <input type="checkbox" checked={showMissing} onChange={e => setShowMissing(e.target.checked)} className="accent-green-600" />
                    Show ones I don't have
                </label>
                <span className="flex-1" />
                {note && <span className="rw-fade text-gray-600 dark:text-gray-300">{note}</span>}
                {dupes > 0 && (
                    <button onClick={sellDupes} disabled={busy}
                        className="no-hover h-8 px-3 rounded-md border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-60">
                        Sell {dupes} duplicate{dupes === 1 ? '' : 's'} <span className="font-mono text-xs text-gray-500">+{dupeValue} ★</span>
                    </button>
                )}
            </div>

            {shown.length === 0 ? (
                <div className="py-16 text-center text-sm text-gray-500">Nothing here yet. Open a pack in the Star Market to start collecting.</div>
            ) : (
                <div key={`${rarity}-${showMissing}`} className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-3">
                    {shown.map((c, i) => {
                        const n = countOf.get(c.id) ?? 0;
                        return <CollectibleCard key={c.id} item={c} count={n} index={i} onOpen={() => { setOpen({ ...c, count: n }); setSellAmount(1); }} />;
                    })}
                </div>
            )}

            {open && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 rw-fade" onClick={() => setOpen(null)} role="dialog" aria-modal="true" aria-label={open.name}>
                    <div className="rw-pop w-full max-w-sm rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-center mb-5">
                            <div className={`rw-sheen relative w-40 aspect-[3/4] rounded-xl border-2 bg-white dark:bg-[#131316] flex flex-col p-3 ${rarityRank(open.rarity) >= 4 ? 'rw-sheen-auto' : ''}`}
                                style={{ borderColor: RARITY_HEX[open.rarity], boxShadow: `0 0 40px -14px ${RARITY_HEX[open.rarity]}` }}>
                                <span className="font-mono text-[0.6875rem]" style={{ color: RARITY_HEX[open.rarity] }}>{open.rarity}</span>
                                <span className="flex-1 flex items-center justify-center text-6xl select-none">{open.image}</span>
                            </div>
                        </div>
                        <h3 className="font-semibold text-gray-900 dark:text-white">{open.name}</h3>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{open.description}</p>
                        <div className="mt-4 flex items-center gap-4 text-sm">
                            <span className="text-gray-500">You have <span className="font-mono text-gray-900 dark:text-white">{open.count}</span></span>
                            <span className="text-gray-500">Sells for <span className="font-mono text-gray-900 dark:text-white">{COLLECTIBLE_SELL_RATES[open.rarity]} ★</span> each</span>
                        </div>
                        <div className="mt-6 flex items-center gap-3">
                            <div className="flex items-center rounded-md border border-gray-200 dark:border-gray-800">
                                <button onClick={() => setSellAmount(a => Math.max(1, a - 1))} className="no-hover w-8 h-9 text-gray-500 hover:text-gray-900 dark:hover:text-white" aria-label="Sell fewer">−</button>
                                <span className="w-8 text-center font-mono text-sm text-gray-900 dark:text-white tabular-nums">{sellAmount}</span>
                                <button onClick={() => setSellAmount(a => Math.min(open.count, a + 1))} className="no-hover w-8 h-9 text-gray-500 hover:text-gray-900 dark:hover:text-white" aria-label="Sell more">+</button>
                            </div>
                            <button onClick={sell} disabled={busy}
                                className="no-hover flex-1 h-9 rounded-md border border-gray-200 dark:border-gray-800 text-sm text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-60">
                                {busy ? 'Selling…' : <>Sell for <span className="font-mono">{sellAmount * (COLLECTIBLE_SELL_RATES[open.rarity] ?? 0)} ★</span></>}
                            </button>
                            <button onClick={() => setOpen(null)} className="no-hover h-9 px-4 rounded-md bg-green-600 hover:bg-green-500 text-white text-sm font-semibold">Keep</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
