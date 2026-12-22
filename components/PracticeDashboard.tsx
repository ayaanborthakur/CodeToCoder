import React, { useState, useMemo } from 'react';
import type { PracticeItem, PracticeType, Difficulty } from '../types';
import { GenerateQuizModal } from './GenerateQuizModal';
import { generatePracticeQuiz } from '../services/geminiService';
import { Helmet } from 'react-helmet-async';
import { formatCompactNumber } from '../utils/formatters';



interface PracticeDashboardProps {
    practiceItems: PracticeItem[]; // Built-in items from GCS or fallback
    onSelectItem: (item: PracticeItem) => void;
    completedItems: Set<string>;
    currentType: PracticeType | null;
    onSelectType: (type: PracticeType | null) => void;
    customItems?: PracticeItem[]; // User-generated items from Firestore
    onAddCustomItem?: (item: PracticeItem) => void;
    onNavigate?: (path: string) => void;
    activities?: UserActivity[];
    /** Teachers: when provided, each practice card gets an Assign button. */
    onAssignItem?: (item: PracticeItem) => void;
}


import { BookOpen, Sparkles } from 'lucide-react';
import { Page, PageHeader, Button, List, ProgressBar, kindColor } from './ui';
import type { UserActivity } from '../types';


const DifficultyBadge: React.FC<{ difficulty: Difficulty }> = ({ difficulty }) => {
    let colorClass = "";
    switch (difficulty) {
        case 'Easy': colorClass = "text-green-700 dark:text-green-400"; break;
        case 'Medium': colorClass = "text-amber-700 dark:text-amber-400"; break;
        case 'Hard': colorClass = "text-red-700 dark:text-red-400"; break;
    }
    return (
        <span className={`font-mono text-xs w-14 ${colorClass}`}>
            {difficulty}
        </span>
    );
};

export const PracticeDashboard: React.FC<PracticeDashboardProps> = ({
    practiceItems, // From GCS/fallback
    onSelectItem,
    completedItems,
    currentType,
    onSelectType,
    customItems = [], // From Firestore per-user
    onAddCustomItem,
    onNavigate,
    activities = [],
    onAssignItem,
}) => {

    const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);

    // Combine built-in items (from GCS) with custom items (from Firestore)
    const allItems = useMemo(() => {
        return [...customItems, ...practiceItems];
    }, [customItems, practiceItems]);

    const filteredItems = useMemo(() => {
        if (!currentType) return [];

        const items = allItems.filter(item => item.type === currentType);

        // Sort order: Easy -> Medium -> Hard
        const difficultyOrder: Record<string, number> = { 'Easy': 1, 'Medium': 2, 'Hard': 3 };

        return items.sort((a, b) => {
            const diffA = difficultyOrder[a.difficulty] || 99;
            const diffB = difficultyOrder[b.difficulty] || 99;
            if (diffA !== diffB) return diffA - diffB;

            // Secondary sort by title
            return a.title.localeCompare(b.title);
        });
    }, [currentType, allItems]);

    const handleBack = () => onSelectType(null);

    const handleGenerateQuiz = async (topic: string, difficulty: Difficulty) => {
        if (!onAddCustomItem) return;

        const newQuiz = await generatePracticeQuiz(topic, difficulty);
        if (newQuiz) {
            onAddCustomItem(newQuiz);
        } else {
            alert("Failed to generate quiz. Please try again.");
        }
    };

    if (currentType) {
        const typeLabel = currentType === 'quiz' ? 'Quizzes' : `${currentType}s`;

        return (
            <div className="px-4 sm:px-8 py-6 sm:py-8 max-w-7xl mx-auto h-full overflow-y-auto w-full">
            <Helmet>
              <title>Practice {typeLabel} - Code2Coder</title>
              <meta name="description" content={`Practice your Python skills with interactive ${typeLabel.toLowerCase()}. Get instant feedback and track your progress.`} />
            </Helmet>
                <GenerateQuizModal
                    isOpen={isGenerateModalOpen}
                    onClose={() => setIsGenerateModalOpen(false)}
                    onGenerate={handleGenerateQuiz}
                />

                <div className="mb-6 min-h-[3rem] pb-3 flex flex-wrap items-center gap-x-2 gap-y-2 border-b border-gray-200 dark:border-gray-800 text-[0.9375rem]">
                    <button onClick={handleBack} className="no-hover text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white">Practice</button>
                    <span className="text-gray-300 dark:text-gray-700" aria-hidden="true">/</span>
                    <h1 className="font-semibold text-gray-900 dark:text-white capitalize">{typeLabel}</h1>
                    <span className="ml-1 font-mono text-xs text-gray-500">{filteredItems.filter(i => completedItems.has(i.id)).length} / {filteredItems.length} done</span>
                    <span className="flex-1" />
                    {currentType === 'quiz' && onAddCustomItem && (
                        <button onClick={() => setIsGenerateModalOpen(true)} className="no-hover h-9 px-4 rounded-md bg-green-600 hover:bg-green-500 text-white text-sm font-semibold">Make a quiz on any topic</button>
                    )}
                </div>

                <div className="grid gap-3">
                    {(() => {
                        const completedList = filteredItems.filter(i => 
                            completedItems.has(i.id) || 
                            activities.some(a => a.itemId === i.id)
                        );
                        const availableList = filteredItems.filter(i => 
                            !completedItems.has(i.id) && 
                            !activities.some(a => a.itemId === i.id)
                        );
                        
                        const renderItem = (item: PracticeItem, index: number) => {
                            const isCompleted = completedItems.has(item.id);
                            const isCustom = item.id.startsWith('custom-');
                            
                            // Calculate attempts and last score from activities
                            const itemActivities = activities.filter(a => a.itemId === item.id);
                            const attempts = itemActivities.length;
                            const lastAttempt = itemActivities.length > 0 
                                ? itemActivities.reduce((prev, curr) => prev.timestamp > curr.timestamp ? prev : curr)
                                : null;
                            const lastScore = lastAttempt?.score;

                            return (
                                <div
                                    key={item.id}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => onSelectItem(item)}
                                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectItem(item); } }}
                                    className="flex items-center gap-4 px-4 py-3 text-left cursor-pointer border-t first:border-t-0 border-gray-100 dark:border-gray-800/80 hover:bg-gray-50 dark:hover:bg-gray-800/40"
                                >
                                    <span className="font-mono text-xs text-gray-400 w-6">{String(index + 1).padStart(2, '0')}</span>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center flex-wrap gap-2">
                                            <span className="font-medium text-gray-900 dark:text-white truncate">{item.title}</span>
                                            {isCustom && <span className="font-mono text-xs text-gray-500">made by you</span>}
                                        </div>
                                        <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-1">{item.description}</p>
                                    </div>
                                    <DifficultyBadge difficulty={item.difficulty} />
                                    <span className="font-mono text-xs text-gray-500 w-28 text-right hidden sm:inline">
                                        {lastScore !== undefined ? `${Math.round(lastScore)}% · ${attempts} ${attempts === 1 ? 'try' : 'tries'}` : ''}
                                    </span>
                                    {onAssignItem && (
                                        <button onClick={(e) => { e.stopPropagation(); onAssignItem(item); }}
                                            className="no-hover h-8 px-3 rounded-md border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800" title="Assign to a class">
                                            Assign
                                        </button>
                                    )}
                                    <span className={`font-mono text-xs w-10 text-right ${isCompleted ? 'text-green-600 dark:text-green-400' : 'text-gray-400'}`}>{isCompleted ? 'done' : 'open'}</span>
                                </div>
                            );
                        };

                        return (
                            <div className="space-y-10">
                                {availableList.length > 0 && (
                                    <div className="space-y-3">
                                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Not started <span className="font-mono font-normal text-gray-500">{availableList.length}</span></h3>
                                        <div className="rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden">
                                            {availableList.map((item, idx) => renderItem(item, idx))}
                                        </div>
                                    </div>
                                )}


                                {completedList.length > 0 && (
                                    <div className="space-y-3">
                                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Tried <span className="font-mono font-normal text-gray-500">{completedList.length}</span></h3>
                                        <div className="rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden">
                                            {completedList.map((item, idx) => renderItem(item, idx + availableList.length))}
                                        </div>
                                    </div>
                                )}

                                
                                {filteredItems.length === 0 && (
                                    <div className="py-20 text-center animate-fade-in">
                                        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">No {typeLabel} found</h3>
                                        <p className="text-gray-500 dark:text-gray-400 max-w-xs mx-auto">
                                            Feel free to generate a new quiz or check back later for more content.
                                        </p>
                                    </div>
                                )}
                            </div>
                        );
                    })()}
                </div>

            </div>
        );
    }

    const modes: { type: PracticeType; title: string; blurb: string; icon: React.ReactNode }[] = [
        { type: 'quiz', title: 'Quizzes', blurb: 'Check you understand the ideas with short multiple-choice questions.', icon: null },
        { type: 'problem', title: 'Coding problems', blurb: 'Write small programs and get feedback on your solution.', icon: null },
        { type: 'project', title: 'Mini projects', blurb: 'Build something bigger that uses everything so far.', icon: null },
    ];
    const completedCount = allItems.filter(i => completedItems.has(i.id)).length;

    return (
        <Page width="default">
            <Helmet>
                <title>Practice Dashboard</title>
                <meta name="description" content="Choose your practice mode: Quizzes, Problems, or Projects. Hone your Python skills." />
            </Helmet>
            <PageHeader
                title="Practice"
                meta={`${formatCompactNumber(completedCount)} / ${formatCompactNumber(allItems.length)} done`}
                actions={
                    <>
                        <Button icon={<BookOpen className="w-4 h-4" />} onClick={() => onNavigate?.('/reference')}>Reference</Button>
                        {onAddCustomItem && (
                            <Button variant="primary" icon={<Sparkles className="w-4 h-4" />} onClick={() => { onSelectType('quiz'); setIsGenerateModalOpen(true); }}>
                                Make a quiz with AI
                            </Button>
                        )}
                    </>
                }
            />
            <List>
                {modes.map((mode, index) => {
                    const items = allItems.filter(i => i.type === mode.type);
                    const done = items.filter(i => completedItems.has(i.id)).length;
                    return (
                        <li key={mode.type}>
                            <button
                                onClick={() => onSelectType(mode.type)}
                                className="no-hover w-full flex items-center gap-4 sm:gap-5 px-5 sm:px-6 py-5 text-left hover:bg-gray-50 dark:hover:bg-gray-800/40 group"
                            >
                                <span className={`flex-shrink-0 font-mono text-sm ${kindColor(mode.type)}`} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                                <span className="flex-1 min-w-0">
                                    <span className="block font-medium text-gray-900 dark:text-white">{mode.title}</span>
                                    <span className="block text-sm text-gray-500 dark:text-gray-400">{mode.blurb}</span>
                                    <span className="mt-3 flex items-center gap-3 max-w-sm">
                                        <ProgressBar value={done} max={items.length} className="flex-1" label={`${mode.title} completed`} />
                                        <span className="font-mono text-xs text-gray-500">{done} / {items.length}</span>
                                    </span>
                                </span>
                                <span className="text-sm text-gray-500 group-hover:text-gray-900 dark:group-hover:text-white">Open</span>
                            </button>
                        </li>
                    );
                })}
            </List>
        </Page>
    );
};
