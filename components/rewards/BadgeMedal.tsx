import React, { useId } from 'react';
import type { BadgeTier, BadgeType } from '../../types';

/** Metal colours: [light, mid, dark]. */
export const TIER_METAL: Record<BadgeTier, [string, string, string]> = {
    bronze: ['#e8a774', '#b87333', '#7a4a1f'],
    silver: ['#f1f3f6', '#b9bec7', '#7d838d'],
    gold: ['#fde68a', '#e5b53a', '#a87a12'],
    platinum: ['#e0f2fe', '#a7d3e0', '#5f8f9e'],
};

/** One simple line glyph per badge type, drawn on a 24-unit grid. */
const GLYPH: Record<BadgeType, React.ReactNode> = {
    lesson: <path d="M4 5.5c2.5-1 5-1 8 .8 3-1.8 5.5-1.8 8-.8V18c-2.5-1-5-1-8 .8-3-1.8-5.5-1.8-8-.8zM12 6.3v12.5" />,
    practice: <path d="M8 9l-3 3 3 3M16 9l3 3-3 3M13.5 6.5l-3 11" />,
    quiz: <path d="M5 12.5l4.5 4.5L19 7.5" />,
    project: <path d="M4 19h16M6 19V9l6-4 6 4v10M10 19v-5h4v5" />,
    streak: <path d="M12 3.5c.5 3 4.5 5 4.5 9.5a4.5 4.5 0 01-9 0c0-2 1-3.3 2-4.3.2 1.6 1 2.6 2 2.8-.6-2.6.1-5.6.5-8z" />,
    collection: <path d="M12 4l2.4 5 5.4.7-4 3.7 1 5.4L12 16.2 7.2 18.8l1-5.4-4-3.7 5.4-.7z" />,
    special: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6" />,
};

interface BadgeMedalProps {
    type: BadgeType;
    tier: BadgeTier;
    earned: boolean;
    size?: number;
    className?: string;
}

/**
 * A round medal: a metal rim in the tier's colour around a dark face with a
 * line glyph. Locked medals are a flat grey outline of the same shape.
 */
export const BadgeMedal: React.FC<BadgeMedalProps> = ({ type, tier, earned, size = 64, className = '' }) => {
    const id = useId().replace(/:/g, '');
    const [light, mid, dark] = TIER_METAL[tier];
    return (
        <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
            <defs>
                <linearGradient id={`rim-${id}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor={light} />
                    <stop offset=".55" stopColor={mid} />
                    <stop offset="1" stopColor={dark} />
                </linearGradient>
            </defs>
            {earned ? (
                <>
                    <circle cx="32" cy="32" r="30" fill={`url(#rim-${id})`} />
                    <circle cx="32" cy="32" r="24.5" fill="#18181b" />
                    <circle cx="32" cy="32" r="24.5" fill="none" stroke={dark} strokeWidth="1" />
                    {/* Notches around the rim, like a struck coin. */}
                    {Array.from({ length: 24 }, (_, i) => {
                        const a = (i / 24) * Math.PI * 2;
                        return <line key={i} x1={32 + Math.cos(a) * 27.2} y1={32 + Math.sin(a) * 27.2} x2={32 + Math.cos(a) * 29} y2={32 + Math.sin(a) * 29} stroke={dark} strokeOpacity=".35" strokeWidth="1" />;
                    })}
                    <g transform="translate(20 20)" fill="none" stroke={light} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        {GLYPH[type]}
                    </g>
                </>
            ) : (
                <>
                    <circle cx="32" cy="32" r="29" fill="none" className="stroke-gray-300 dark:stroke-gray-700" strokeWidth="2" strokeDasharray="3 3.2" />
                    <circle cx="32" cy="32" r="24.5" className="fill-gray-100 dark:fill-gray-800/60" />
                    <g transform="translate(20 20)" fill="none" className="stroke-gray-400 dark:stroke-gray-600" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        {GLYPH[type]}
                    </g>
                </>
            )}
        </svg>
    );
};
