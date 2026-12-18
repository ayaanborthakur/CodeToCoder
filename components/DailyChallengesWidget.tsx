import React from 'react';
import type { DailyChallenge } from '../types';

interface DailyChallengesWidgetProps {
    challenges: DailyChallenge[];
    onClaimReward: (challengeId: string) => void;
    isLoading?: boolean;
}

/**
 * DailyChallengesWidget - Compact widget for HomePage sidebar showing today's challenges
 */
export const DailyChallengesWidget: React.FC<DailyChallengesWidgetProps> = ({
    challenges,
    onClaimReward,
    isLoading = false
}) => {
    // Calculate time until midnight for countdown
    const getTimeUntilReset = () => {
        const now = new Date();
        const midnight = new Date(now);
        midnight.setDate(midnight.getDate() + 1);
        midnight.setHours(0, 0, 0, 0);
        const diff = midnight.getTime() - now.getTime();
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        return `${hours}h ${minutes}m`;
    };

    if (isLoading) {
        return (
            <section aria-busy="true" className="animate-pulse">
                <div className="h-4 w-1/2 bg-gray-200 dark:bg-gray-800 mb-3" />
                <div className="h-10 border-t border-gray-900 dark:border-gray-200" />
            </section>
        );
    }

    return (
        <section aria-labelledby="challenges-title">
            <div className="flex items-baseline justify-between pb-2 border-b border-gray-900 dark:border-gray-200">
                <h2 id="challenges-title" className="text-[13px] font-semibold uppercase tracking-[0.08em] text-gray-900 dark:text-white">Today's challenges</h2>
                <span className="font-mono text-xs text-gray-500 dark:text-gray-400">resets in {getTimeUntilReset()}</span>
            </div>
            {challenges.length === 0 ? (
                <p className="py-3 text-[15px] text-gray-600 dark:text-gray-400">No challenges today.</p>
            ) : (
                <ul>
                    {challenges.slice(0, 3).map((challenge) => (
                        <li key={challenge.id} className="flex items-center gap-3 py-3 border-b border-gray-200 dark:border-gray-800 text-[15px]">
                            <span aria-hidden="true" className="font-mono text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap shrink-0">{challenge.completed ? '[x]' : '[ ]'}</span>
                            <span className={`flex-1 min-w-0 truncate ${challenge.completed ? 'text-gray-500 dark:text-gray-400 line-through' : 'text-gray-900 dark:text-white'}`}>
                                {challenge.title}
                            </span>
                            {challenge.completed && !challenge.claimed ? (
                                <button
                                    onClick={() => onClaimReward(challenge.id)}
                                    className="no-hover ink-mark font-mono text-xs text-gray-900 border border-gray-900 py-0.5 hover:bg-gray-900 hover:text-white"
                                >
                                    claim +{challenge.reward} stars
                                </button>
                            ) : (
                                <span className="font-mono text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                                    {challenge.claimed ? 'claimed' : `${challenge.progress}/${challenge.requirement.count} · +${challenge.reward}`}
                                </span>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
};

export default DailyChallengesWidget;
