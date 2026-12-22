import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PACKS_DATA } from '../data/packsData';
import type { Collectible } from '../types';
import { PACK_HEX, RARITY_HEX, prefersReducedMotion, rarityRank } from './rewards/rarity';

interface PackOpeningModalProps {
    packId: string;
    /** What the pack holds. The purchase has already gone through. */
    collectibles: Collectible[];
    /** Closes the modal. Called from Done, Escape or Skip. */
    onDone: () => void;
}

type Phase = 'sealed' | 'tearing' | 'reveal';

/** Bits of light that fly out when a good card turns over. */
const Sparks: React.FC<{ color: string; count: number }> = ({ color, count }) => {
    const sparks = useMemo(() => Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        const dist = 90 + Math.random() * 90;
        return { dx: `${Math.cos(angle) * dist}px`, dy: `${Math.sin(angle) * dist}px`, size: 3 + Math.random() * 4, delay: Math.random() * 120 };
    }), [count]);
    return (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center" aria-hidden="true">
            <span className="rw-burst absolute w-40 h-40 rounded-full border-2" style={{ borderColor: color }} />
            {sparks.map((s, i) => (
                <span key={i} className="rw-spark absolute rounded-full"
                    style={{ width: s.size, height: s.size, background: color, ['--dx' as string]: s.dx, ['--dy' as string]: s.dy, animationDelay: `${s.delay}ms` }} />
            ))}
        </div>
    );
};

const CardBack: React.FC<{ hint?: string }> = ({ hint }) => (
    <div className="rw-face rounded-xl bg-[#131316] border border-zinc-700 flex flex-col items-center justify-center gap-2 overflow-hidden"
        style={hint ? { borderColor: hint, boxShadow: `0 0 24px -6px ${hint}` } : undefined}>
        <div className="absolute inset-2 rounded-lg border border-dashed border-zinc-700/80" />
        <span className="font-mono text-zinc-500 text-sm tracking-tight">c2c</span>
        <span className="text-zinc-600 text-xs">Click to flip</span>
        {hint && <span className="rw-sheen rw-sheen-auto absolute inset-0" />}
    </div>
);

const CardFront: React.FC<{ item: Collectible }> = ({ item }) => {
    const color = RARITY_HEX[item.rarity];
    const rank = rarityRank(item.rarity);
    return (
        <div className={`rw-face rw-face-front rounded-xl bg-[#131316] border-2 flex flex-col p-3 text-left ${rank >= 4 ? 'rw-sheen rw-sheen-auto' : ''}`}
            style={{ borderColor: color, boxShadow: rank >= 3 ? `0 0 40px -10px ${color}` : undefined }}>
            <span className="font-mono text-[0.6875rem]" style={{ color }}>{item.rarity}</span>
            <div className="flex-1 flex items-center justify-center text-5xl select-none">{item.image}</div>
            <div className="font-semibold text-sm text-white leading-tight">{item.name}</div>
            <div className="mt-1 text-[0.6875rem] text-zinc-400 leading-snug line-clamp-2">{item.description}</div>
        </div>
    );
};

/**
 * Opening a pack, in three steps: the sealed pack floats and tilts toward the
 * pointer; a click tears off the top and the cards rise out face down; each
 * card flips on click, and better cards burst brighter.
 */
export const PackOpeningModal: React.FC<PackOpeningModalProps> = ({ packId, collectibles, onDone }) => {
    const pack = PACKS_DATA.find(p => p.id === packId);
    const colors = PACK_HEX[pack?.tier ?? 'starter'] ?? PACK_HEX.starter;
    const reduced = useMemo(prefersReducedMotion, []);
    const [phase, setPhase] = useState<Phase>('sealed');
    const [shaking, setShaking] = useState(false);
    const [flipped, setFlipped] = useState<boolean[]>(() => collectibles.map(() => false));
    const [tilt, setTilt] = useState({ x: 0, y: 0, lx: 50, ly: 30 });
    const doneRef = useRef<HTMLButtonElement>(null);
    // Best card first in the summary line, e.g. "1 epic, 2 rare".
    const best = useMemo(() => [...collectibles].sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity))[0], [collectibles]);

    const tear = useCallback(() => {
        if (phase !== 'sealed') return;
        if (reduced) { setPhase('reveal'); return; }
        setShaking(true);
        window.setTimeout(() => { setShaking(false); setPhase('tearing'); }, 350);
        window.setTimeout(() => setPhase('reveal'), 1000);
    }, [phase, reduced]);

    const flip = (i: number) => setFlipped(f => f.map((v, j) => (j === i ? true : v)));
    const allFlipped = flipped.every(Boolean);
    // Turn the rest over one after another rather than all at once.
    const revealAll = () => {
        if (reduced) { setFlipped(collectibles.map(() => true)); return; }
        flipped.map((v, i) => (v ? -1 : i)).filter(i => i >= 0)
            .forEach((i, n) => window.setTimeout(() => flip(i), n * 220));
    };

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onDone();
            if ((e.key === 'Enter' || e.key === ' ') && phase === 'sealed') { e.preventDefault(); tear(); }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onDone, phase, tear]);

    useEffect(() => { if (allFlipped && phase === 'reveal') doneRef.current?.focus(); }, [allFlipped, phase]);

    if (!pack) return null;

    const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (reduced) return;
        const r = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        setTilt({ x: (0.5 - py) * 18, y: (px - 0.5) * 22, lx: px * 100, ly: py * 100 });
    };

    return (
        <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-black/85 backdrop-blur-md rw-fade text-white select-none"
            role="dialog" aria-modal="true" aria-label={`Opening ${pack.name}`}>
            <div className="absolute top-5 left-6 right-6 flex items-center gap-3 text-sm">
                <span className="font-mono text-zinc-400">{pack.name}</span>
                <span className="font-mono text-zinc-600">{collectibles.length} card{collectibles.length === 1 ? '' : 's'}</span>
                <span className="flex-1" />
                {phase === 'reveal' && !allFlipped && (
                    <button onClick={revealAll} className="no-hover text-zinc-400 hover:text-white">Reveal all</button>
                )}
                <button onClick={onDone} className="no-hover text-zinc-500 hover:text-white">{phase === 'reveal' ? 'Close' : 'Skip'}</button>
            </div>

            {phase !== 'reveal' && (
                <div className="flex flex-col items-center">
                    <div className="rw-enter" style={{ perspective: 900 }}>
                        <div className={reduced || phase !== 'sealed' ? '' : 'rw-float'}>
                            <div
                                role="button"
                                tabIndex={0}
                                aria-label={`Tear open the ${pack.name}`}
                                onClick={tear}
                                onMouseMove={onMove}
                                onMouseLeave={() => setTilt({ x: 0, y: 0, lx: 50, ly: 30 })}
                                className={`relative w-56 h-80 cursor-pointer ${shaking ? 'rw-shake' : ''}`}
                                style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`, transition: 'transform .15s ease-out', transformStyle: 'preserve-3d' }}
                            >
                                {/* Body */}
                                <div className={`absolute inset-x-0 bottom-0 top-[13%] rounded-b-xl border-x-2 border-b-2 overflow-hidden ${phase === 'tearing' ? 'rw-drop' : ''}`}
                                    style={{ background: colors.face, borderColor: colors.edge }}>
                                    <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(circle at ${tilt.lx}% ${tilt.ly}%, rgba(255,255,255,.22), transparent 55%)` }} />
                                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-5 text-center" style={{ color: colors.ink }}>
                                        <span className="text-6xl leading-none">★</span>
                                        <span className="font-mono text-lg font-semibold tracking-tight">{pack.name}</span>
                                        <span className="font-mono text-[0.6875rem] opacity-60">code2coder</span>
                                    </div>
                                </div>
                                {/* Top strip: what tears off */}
                                <div className={`absolute inset-x-0 top-0 h-[13%] rounded-t-xl border-x-2 border-t-2 flex items-center justify-center ${phase === 'tearing' ? 'rw-tear' : ''}`}
                                    style={{ background: colors.edge, borderColor: colors.edge, transformOrigin: 'left bottom' }}>
                                    <span className="w-[80%] border-t-2 border-dashed opacity-50" style={{ borderColor: colors.ink }} />
                                    {/* Zig-zag tear line */}
                                    <svg className="absolute -bottom-[5px] left-0 w-full h-[6px]" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true">
                                        <path d="M0 0 L5 6 L10 0 L15 6 L20 0 L25 6 L30 0 L35 6 L40 0 L45 6 L50 0 L55 6 L60 0 L65 6 L70 0 L75 6 L80 0 L85 6 L90 0 L95 6 L100 0 Z" fill={colors.edge} />
                                    </svg>
                                </div>
                                <div className="absolute inset-0 rounded-xl rw-sheen rw-sheen-auto pointer-events-none" />
                            </div>
                        </div>
                    </div>
                    <p className={`mt-10 text-sm text-zinc-400 transition-opacity ${phase === 'sealed' ? 'opacity-100' : 'opacity-0'}`}>
                        Click the pack to tear it open
                    </p>
                </div>
            )}

            {phase === 'reveal' && (
                <div className="w-full max-w-5xl px-6 flex flex-col items-center">
                    <div className="flex flex-wrap justify-center gap-5">
                        {collectibles.map((item, i) => {
                            const rank = rarityRank(item.rarity);
                            const color = RARITY_HEX[item.rarity];
                            const offset = (i - (collectibles.length - 1) / 2) * -60;
                            return (
                                <div key={`${item.id}-${i}`} className="rw-rise relative" style={{ animationDelay: `${i * 140}ms`, ['--from-x' as string]: `${offset}px` }}>
                                    <button
                                        onClick={() => flip(i)}
                                        disabled={flipped[i]}
                                        aria-label={flipped[i] ? `${item.name}, ${item.rarity}` : `Flip card ${i + 1}`}
                                        className={`no-hover rw-card block w-40 h-56 ${flipped[i] ? 'cursor-default' : 'hover:-translate-y-1.5 transition-transform'}`}
                                    >
                                        <div className={`rw-card-inner ${flipped[i] ? 'is-flipped' : ''}`}>
                                            {/* Rare cards hint at what's coming before they flip. */}
                                            <CardBack hint={rank >= 4 ? color : undefined} />
                                            <CardFront item={item} />
                                        </div>
                                    </button>
                                    {flipped[i] && rank >= 2 && !reduced && <Sparks color={color} count={6 + rank * 3} />}
                                </div>
                            );
                        })}
                    </div>

                    <div className={`mt-12 h-11 flex items-center gap-4 transition-opacity duration-300 ${allFlipped ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
                        {best && (
                            <span className="text-sm text-zinc-400">
                                Best pull: <span className="font-mono" style={{ color: RARITY_HEX[best.rarity] }}>{best.name}</span>
                            </span>
                        )}
                        <button ref={doneRef} onClick={onDone}
                            className="no-hover h-10 px-5 rounded-md bg-green-600 hover:bg-green-500 text-white text-sm font-semibold">
                            Add to collection
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
