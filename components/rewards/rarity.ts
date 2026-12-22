import type { Rarity } from '../../types';

/**
 * Rarity colours as hex, not Tailwind classes: the Workbench palette maps
 * blue and purple onto the green accent, so rare and epic need their own
 * values to stay distinct.
 */
export const RARITY_HEX: Record<Rarity, string> = {
    common: '#a1a1aa',
    uncommon: '#4ade80',
    rare: '#60a5fa',
    epic: '#c084fc',
    legendary: '#facc15',
    mythic: '#f87171',
    divine: '#67e8f9',
};

export const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'divine'];

/** How much ceremony a reveal gets: 0 for common up to 6 for divine. */
export const rarityRank = (r: Rarity) => RARITY_ORDER.indexOf(r);

/** Pack face colours, one per tier. */
export const PACK_HEX: Record<string, { face: string; edge: string; ink: string }> = {
    starter: { face: '#27272a', edge: '#3f3f46', ink: '#e4e4e7' },
    premium: { face: '#1e3a5f', edge: '#2f5b8f', ink: '#dbeafe' },
    developer: { face: '#14532d', edge: '#1f7a43', ink: '#dcfce7' },
    elite: { face: '#3b1d5c', edge: '#5b2f8a', ink: '#f3e8ff' },
    designer: { face: '#5a4207', edge: '#8a6a12', ink: '#fef9c3' },
};

export const prefersReducedMotion = () =>
    typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
