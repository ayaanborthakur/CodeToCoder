import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from './ui';
import { Helmet } from 'react-helmet-async';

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
import { PACKS_DATA } from '../data/packsData';
import { RARITY_COLORS, RARITY_BG_COLORS } from '../data/collectiblesData';
import type { UserStars, DailyChallenge, Collectible } from '../types';

import { ViewState } from './Header';
import { PackOpeningModal } from './PackOpeningModal';
import { formatCompactNumber } from '../utils/formatters';

interface MarketplacePageProps {
    onNavigate: (view: ViewState) => void;
    onOpenAuth: () => void;
    starBalance?: number;
}

export const MarketplacePage: React.FC<MarketplacePageProps> = ({ onNavigate, onOpenAuth, starBalance }) => {
    const { user } = useAuth();
    const [searchParams] = useSearchParams();
    const tabParam = searchParams.get('tab');
    const [activeTab, setActiveTab] = useState<'market' | 'collection'>(tabParam === 'collection' ? 'collection' : 'market');
    useEffect(() => { setActiveTab(tabParam === 'collection' ? 'collection' : 'market'); }, [tabParam]);
    const [stars, setStars] = useState<UserStars | null>(null);
    const [dailyChallenges, setDailyChallenges] = useState<DailyChallenge[]>([]);
    const [dailyPrizeAvailable, setDailyPrizeAvailable] = useState(false);
    const [hoursUntilPrize, setHoursUntilPrize] = useState(0);
    const [purchasingPack, setPurchasingPack] = useState<string | null>(null);
    const [claimingPrize, setClaimingPrize] = useState(false);
    const [claimingChallengeId, setClaimingChallengeId] = useState<string | null>(null);
    const [showPackDropRates, setShowPackDropRates] = useState<string | null>(null);

    // New Collectible Modal State
    const [newCollectibles, setNewCollectibles] = useState<Collectible[]>([]);
    const [openingPackId, setOpeningPackId] = useState<string | null>(null);
    const [pendingCollectibles, setPendingCollectibles] = useState<Collectible[]>([]);


    const loadData = async () => {
        if (!user) return;
        const data = await getMarketplaceData(user.id);
        setStars(data.stars);
        setDailyChallenges(data.dailyChallenges);

        setDailyPrizeAvailable(isDailyPrizeAvailable(user.id, data));
        setHoursUntilPrize(getTimeUntilDailyPrize(user.id, data));
    };

    useEffect(() => {
        loadData();
    }, [user]);

    // Add starUpdate listener to keep balance in sync immediately
    useEffect(() => {
        const handleStarUpdate = (event: Event) => {
            const customEvent = event as CustomEvent;
            if (customEvent.detail && typeof customEvent.detail.balance === 'number') {
                setStars(prev => prev ? { ...prev, balance: customEvent.detail.balance } : null);
            }
        };

        window.addEventListener('starUpdate', handleStarUpdate);
        return () => window.removeEventListener('starUpdate', handleStarUpdate);
    }, []);

    const handlePurchasePack = async (packId: string) => {
        if (!user) return;

        setPurchasingPack(packId);
        try {
            const result = await purchasePack(user.id, packId);
            await loadData(); // Refresh data

            if (result.collectibles && result.collectibles.length > 0) {
                setPendingCollectibles(result.collectibles);
                setOpeningPackId(packId);
            }
        } catch (error) {
            console.error('Failed to purchase pack:', error);
            alert(error instanceof Error && error.message === 'Insufficient stars'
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
            await claimDailyPrize(user.id);
            await loadData(); // Refresh data
        } catch (error) {
            console.error('Failed to claim prize:', error);
        } finally {
            setClaimingPrize(false);
        }
    };

    const handleClaimChallenge = async (challengeId: string) => {
        if (!user) return;
        setClaimingChallengeId(challengeId);
        try {
            await claimChallengeReward(user.id, challengeId);
            await loadData();
        } catch (error) {
            console.error('Failed to claim challenge reward:', error);
        } finally {
            setClaimingChallengeId(null);
        }
    };

    if (!user) {
        return (

            <div className="h-full w-full flex flex-col items-center justify-center bg-background text-text-primary p-6">
                <div className="max-w-md text-center">
                    
                    <h2 className="text-3xl font-bold text-text-primary mb-4">Sign In Required</h2>
                    <p className="text-text-secondary mb-8">
                        You need to create an account to access the Star Market, purchase packs, and claim daily prizes.
                    </p>
                    <button
                        onClick={() => onNavigate('home')}
                        className="bg-amber-500 hover:bg-amber-400 text-[#1A1206] font-bold py-3 px-8 rounded-xl transition-colors"
                    >
                        Go to Home
                    </button>
                </div>
            </div>
        );

    }

    if (!stars) {
        return <div className="h-full w-full flex items-center justify-center bg-background text-text-secondary">Loading Market...</div>;
    }

    return (
        <div className="h-full w-full overflow-y-auto bg-background text-text-primary relative">
            <Helmet>
                <title>Star Market</title>
            </Helmet>
            {/* Pack Opening Animation */}
            {openingPackId && (
                <PackOpeningModal
                    packId={openingPackId}
                    onComplete={() => {
                        setOpeningPackId(null);
                        setNewCollectibles(pendingCollectibles);
                        setPendingCollectibles([]);
                    }}
                    onClose={() => {
                        // If closed prematurely, still give rewards but skip animation
                        setOpeningPackId(null);
                        setNewCollectibles(pendingCollectibles);
                        setPendingCollectibles([]);
                    }}
                />
            )}

            {/* Pack-Specific Drop Rates Modal */}
            {showPackDropRates && (() => {
                const pack = PACKS_DATA.find(p => p.id === showPackDropRates);
                if (!pack) return null;

                const getPackDropRates = () => {
                    // Convert pack.dropRates to display format, filtering out 0% rates
                    const rarityOrder: Array<keyof typeof pack.dropRates> = ['divine', 'mythic', 'legendary', 'epic', 'rare', 'uncommon', 'common'];
                    const rarityColors = {
                        common: { color: 'text-slate-400', border: 'border-slate-800' },
                        uncommon: { color: 'text-green-400', border: 'border-green-900/30' },
                        rare: { color: 'text-[#60a5fa]', border: 'border-[#1e3a8a]/30' },
                        epic: { color: 'text-[#c084fc]', border: 'border-[#581c87]/30' },
                        legendary: { color: 'text-yellow-400', border: 'border-yellow-900/30' },
                        mythic: { color: 'text-red-500', border: 'border-red-900/30' },
                        divine: { color: 'text-[#67e8f9]', border: 'border-[#164e63]/30' }
                    };

                    return rarityOrder
                        .filter(rarity => pack.dropRates[rarity] > 0)
                        .map(rarity => ({
                            rarity: rarity.charAt(0).toUpperCase() + rarity.slice(1),
                            rate: `${(pack.dropRates[rarity] * 100).toFixed(pack.dropRates[rarity] < 0.01 ? 1 : 0)}%`,
                            ...rarityColors[rarity]
                        }));
                };

                const rates = getPackDropRates();

                return (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200" onClick={() => setShowPackDropRates(null)}>
                        <div className="bg-surface border border-border-default rounded-lg p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-xl font-bold text-text-primary">{pack.name} Drop Rates</h3>
                                <button onClick={() => setShowPackDropRates(null)} className="text-text-secondary hover:text-text-primary">
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                            <div className="space-y-3">
                                {rates.map(({ rarity, rate, color, border }) => (
                                    <div key={rarity} className={`flex items-center justify-between p-3 bg-surface-highlight rounded-lg border ${border}`}>
                                        <span className={`font-bold ${color} ${(rarity === 'Mythic' || rarity === 'Divine') ? 'animate-pulse' : ''}`}>{rarity}</span>
                                        <span className="font-mono text-text-primary">{rate}</span>
                                    </div>
                                ))}
                            </div>
                            <p className="mt-4 text-xs text-text-secondary text-center">
                                {pack.id === 'designer_pack' ? 'Guaranteed premium collectibles!' : `${pack.name} specific drop rates`}
                            </p>
                        </div>
                    </div>
                );
            })()}

            {/* New Collectible Modal */}
            {newCollectibles.length > 0 && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-300">
                    <div className="bg-surface border-2 border-border-default rounded-lg p-8 max-w-4xl w-full text-center relative overflow-hidden shadow-2xl animate-in zoom-in-50 duration-300 max-h-[90vh] overflow-y-auto">
                        <div className="relative z-10">
                            <h3 className="text-3xl font-bold text-text-primary mb-8">Pack Opened!</h3>

                            <div className="flex flex-wrap justify-center gap-6 mb-8">
                                {newCollectibles.map((collectible, index) => (
                                    <div key={`${collectible.id}-${index}`} className="bg-surface-highlight rounded-xl p-4 border border-border-default w-64 relative overflow-hidden group hover:scale-105 transition-transform">
                                        <div className={`absolute inset-0 opacity-20 ${RARITY_BG_COLORS[collectible.rarity]}`} />
                                        <div className="relative z-10">
                                            <div className="text-6xl mb-4 animate-bounce" style={{ animationDelay: `${index * 100}ms` }}>{collectible.image}</div>
                                            <div className={`text-sm font-bold mb-2 ${RARITY_COLORS[collectible.rarity]}`}>
                                                {collectible.rarity}
                                            </div>
                                            <h4 className="text-xl font-bold text-text-primary mb-2">{collectible.name}</h4>
                                            <p className="text-text-secondary text-sm">{collectible.description}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <button
                                onClick={() => setNewCollectibles([])}
                                className="bg-text-primary text-background font-bold py-3 px-12 rounded-xl hover:scale-105 transition-transform text-lg"
                            >
                                Awesome!
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
                <PageHeader
                    title={activeTab === 'market' ? 'Star Market' : 'My collection'}
                    description={activeTab === 'market'
                        ? 'Spend the stars you earn on packs, and claim your daily prize.'
                        : 'Everything you have collected so far.'}
                />
                <div className="inline-flex p-1 mb-8 rounded-lg bg-gray-100 dark:bg-gray-800" role="tablist">
                    {([['market', 'Market'], ['collection', 'Collection']] as const).map(([id, label]) => (
                        <button
                            key={id}
                            role="tab"
                            aria-selected={activeTab === id}
                            onClick={() => setActiveTab(id)}
                            className={`no-hover px-4 py-1.5 rounded-md text-sm font-semibold ${activeTab === id
                                ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {/* Conditional Rendering */}
                {activeTab === 'collection' ? (
                    <CollectionPage onNavigate={onNavigate} onOpenAuth={onOpenAuth} isEmbedded={true} />
                ) : (
                    <>
                        {/* Balance and daily prize: one strip */}
                        <div className="mb-10 flex flex-wrap items-center gap-x-8 gap-y-3 py-4 border-y border-gray-200 dark:border-gray-800">
                            <div>
                                <div className="text-xs text-gray-500">Balance</div>
                                <div className="font-mono text-2xl text-gray-900 dark:text-white"><span className="text-amber-500">★</span> {formatCompactNumber(starBalance ?? stars?.balance ?? 0)}</div>
                            </div>
                            <div className="flex-1" />
                            {dailyPrizeAvailable ? (
                                <button onClick={handleClaimDailyPrize} disabled={claimingPrize}
                                    className="no-hover h-10 px-4 rounded-md bg-amber-500 hover:bg-amber-400 text-[#1A1206] text-sm font-semibold disabled:opacity-50">
                                    {claimingPrize ? 'Claiming…' : 'Claim daily prize'}
                                </button>
                            ) : (
                                <span className="text-sm text-gray-500">Next daily prize in <span className="font-mono text-gray-900 dark:text-white">{hoursUntilPrize}h</span></span>
                            )}
                        </div>

                        {/* Daily Challenges */}
                        <div className="mb-10">
                            <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Daily challenges</h2>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {dailyChallenges.map(challenge => (
                                    <div
                                        key={challenge.id}
                                        className={`relative bg-surface rounded-lg border ${challenge.completed
                                            ? 'border-green-500/50 hover:border-green-400'
                                            : 'border-border-default hover:border-gray-500'
                                            } p-6 transition-all duration-300 hover:shadow-xl hover:-translate-y-1 group overflow-hidden`}
                                    >
                                        <div className={`absolute inset-0 ${challenge.completed ? 'bg-green-500/10' : 'bg-transparent'
                                            } opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

                                        <div className="relative z-10">
                                            <div className="flex items-start justify-between mb-4">
                                                <h3 className="text-lg font-bold text-text-primary group-hover:text-white transition-colors">{challenge.title}</h3>
                                                {challenge.completed && (
                                                    <div className="bg-green-500/20 text-green-400 p-1 rounded-full">
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                                        </svg>
                                                    </div>
                                                )}
                                            </div>
                                            <p className="text-text-secondary text-sm mb-6 min-h-[40px]">{challenge.description}</p>

                                            {/* Progress Bar */}
                                            <div className="mb-4">
                                                <div className="flex justify-between text-xs text-text-secondary mb-1 font-mono">
                                                    <span>Progress</span>
                                                    <span>{challenge.progress}/{challenge.requirement.count}</span>
                                                </div>
                                                <div className="h-2 bg-surface-highlight rounded-full overflow-hidden">
                                                    <div
                                                        className={`h-full ${challenge.completed
                                                            ? 'bg-green-500'
                                                            : 'bg-amber-500'
                                                            } transition-all duration-500 relative`}
                                                        style={{ width: `${Math.min(100, (challenge.progress / challenge.requirement.count) * 100)}%` }}
                                                    >
                                                        <div className="absolute inset-0 bg-white/20 animate-pulse" />
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2 text-yellow-400 font-bold bg-surface-highlight/50 py-2 px-3 rounded-lg border border-border-default w-fit">
                                                    <span>★</span>
                                                    <span>{challenge.reward} stars</span>
                                                </div>

                                                {challenge.completed && !challenge.claimed && (
                                                    <button
                                                        onClick={() => handleClaimChallenge(challenge.id)}
                                                        disabled={claimingChallengeId === challenge.id}
                                                        className="bg-green-600 hover:bg-green-500 text-white text-xs font-bold py-2 px-4 rounded-lg transition-colors shadow-green-900/20"
                                                    >
                                                        {claimingChallengeId === challenge.id ? '...' : 'CLAIM'}
                                                    </button>
                                                )}
                                                {challenge.claimed && (
                                                    <span className="text-xs font-bold text-text-secondary">Claimed</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Packs */}
                        <div>
                            <div className="flex items-center gap-4 mb-3">
                                <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Star packs</h2>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {PACKS_DATA.map(pack => {
                                    const canAfford = stars.balance >= pack.cost;
                                    const isPurchasing = purchasingPack === pack.id;

                                    return (
                                        <div
                                            key={pack.id}
                                            className={`relative bg-surface rounded-lg border ${pack.tier === 'designer' ? 'border-yellow-500/50 hover:border-yellow-400 hover:shadow-yellow-500/20' :
                                                pack.tier === 'elite' ? 'border-purple-500/50 hover:border-purple-400' :
                                                    pack.tier === 'developer' ? 'border-green-500/50 hover:border-green-400 hover:shadow-green-500/20' :
                                                        pack.tier === 'premium' ? 'border-blue-500/50 hover:border-blue-400' :
                                                            'border-border-default hover:border-gray-500'
                                                } p-8 transition-all duration-300 hover:shadow-2xl hover:-translate-y-2 group overflow-hidden`}
                                        >
                                            <div className={`absolute inset-0 ${pack.tier === 'designer' ? 'bg-yellow-500/10' :
                                                pack.tier === 'elite' ? 'bg-transparent' :
                                                    pack.tier === 'developer' ? 'bg-green-500/10' :
                                                        pack.tier === 'premium' ? 'bg-transparent' :
                                                            'bg-transparent'
                                                } opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

                                            <div className="relative z-10">
                                                <div className="flex justify-between items-start mb-3">
                                                    <h3 className="text-2xl font-bold text-text-primary tracking-tight flex-1">{pack.name}</h3>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setShowPackDropRates(pack.id);
                                                        }}
                                                        className="w-6 h-6 rounded-full bg-surface-highlight/70 text-text-secondary flex items-center justify-center hover:bg-border-default hover:text-text-primary transition-colors border border-border-default flex-shrink-0 ml-2"
                                                        title="View Drop Rates"
                                                    >
                                                        <span className="font-serif font-bold italic text-xs">i</span>
                                                    </button>
                                                </div>
                                                <p className="text-text-secondary text-sm mb-8 text-center min-h-[40px] leading-relaxed">{pack.description}</p>

                                                <div className="space-y-3 mb-8">
                                                    {pack.rewards.collectibles && (
                                                        <div className={`flex items-center gap-3 bg-surface-highlight/50 rounded-xl p-4 border border-border-default transition-colors ${pack.tier === 'designer' ? 'text-yellow-300 group-hover:border-yellow-500/30' :
                                                            pack.tier === 'elite' ? 'text-purple-300 group-hover:border-purple-500/30' :
                                                                pack.tier === 'developer' ? 'text-green-300 group-hover:border-green-500/30' :
                                                                    pack.tier === 'premium' ? 'text-blue-300 group-hover:border-blue-500/30' :
                                                                        'text-text-secondary group-hover:border-border-default/30'
                                                            }`}>
                                                            <span className="text-xl">💎</span>
                                                            <span className="font-bold">
                                                                {pack.tier === 'designer' ? 'Guaranteed Legendary+' :
                                                                    pack.tier === 'elite' ? 'Guaranteed Epic+' :
                                                                        pack.tier === 'developer' ? 'Balanced Mix' :
                                                                            pack.tier === 'premium' ? 'High Rare Chance' :
                                                                                'Common Collectibles'}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>

                                                <button
                                                    onClick={() => handlePurchasePack(pack.id)}
                                                    disabled={!canAfford || isPurchasing}
                                                    className={`w-full font-bold py-4 px-6 rounded-xl transition-all duration-300 flex items-center justify-center gap-2 ${canAfford
                                                        ? 'bg-amber-500 dark:bg-text-primary text-[#1A1206] dark:text-background hover:bg-amber-400 dark:hover:bg-gray-200'
                                                        : 'bg-surface-highlight text-text-secondary cursor-not-allowed border border-border-default'
                                                        }`}
                                                >
                                                    {isPurchasing ? (
                                                        <>
                                                            <svg className="animate-spin h-5 w-5 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                            </svg>
                                                            <span>Processing...</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <span>{pack.cost}</span>
                                                            <span className="text-xl text-yellow-500">★</span>
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};
