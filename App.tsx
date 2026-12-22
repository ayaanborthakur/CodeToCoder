import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Lock, Menu } from 'lucide-react';
import { Routes, Route, Navigate, useNavigate, useLocation, useMatch, useSearchParams } from 'react-router-dom';
import { NavigationPanel } from './components/NavigationPanel';
import { CoursesCatalog } from './components/CoursesCatalog';
import { CoursePage } from './components/CoursePage';
import { COURSES, findCourseIdForModule, resolveCourseModuleIds } from './data/coursesData';
import { BottomPanel } from './components/BottomPanel';
import { SearchPalette } from './components/SearchPalette';
import { LessonSidePanel, type SideTab } from './components/LessonSidePanel';
import { LessonTopBar } from './components/LessonTopBar';
import { LessonCompleteCard, type LessonCompleteInfo } from './components/LessonCompleteCard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AssignmentBar } from './components/AssignmentBar';
import { useClassAssignments } from './hooks/useClassAssignments';
import { isClosed } from './hooks/useClassAssignments';
import { useTeacherClasses } from './hooks/useTeacherClasses';
import { AppSidebar } from './components/AppSidebar';
import { IdePanel } from './components/IdePanel';
import { QuizPanel } from './components/QuizPanel';
import { LearnPanel } from './components/LearnPanel';
import { ChatPanel } from './components/ChatPanel';
import { Resizer } from './components/Resizer';
import { HamburgerIcon } from './components/HamburgerIcon';
import { CompletionModal } from './components/CompletionModal';
import { ModuleCompletionBanner } from './components/ModuleCompletionBanner';
import { ConfirmationModal } from './components/ConfirmationModal';
import { HomePage } from './components/HomePage';
import { LandingPage } from './components/LandingPage';
import { PlaygroundDashboard } from './components/PlaygroundDashboard';
import { PracticeDashboard } from './components/PracticeDashboard';
import { ReferencePanel } from './components/ReferencePanel';
import { FlowchartBuilder } from './components/FlowchartBuilder';
import { Helmet } from 'react-helmet-async';

import { Header, ViewState } from './components/Header';
import { FlyingStar } from './components/FlyingStar';
import { ProfilePage } from './components/ProfilePage';
import { AuthModal } from './components/AuthModal';
import { AboutTeam } from './components/AboutTeam';
import { BadgeNotification } from './components/BadgeNotification';
import { MarketplacePage } from './components/MarketplacePage';
import { LoadingScreen } from './components/LoadingScreen';
import { LeaderboardPage } from './components/LeaderboardPage';
import { UsernameModal } from './components/UsernameModal';
import { AssignDialog } from './components/AssignDialog';
import { SignupPage } from './components/SignupPage';
import { TeacherDashboard } from './components/TeacherDashboard';
import { ClassroomHub } from './components/ClassroomHub';
import { CalendarPage } from './components/CalendarPage';
import { PrivacyPage, TermsPage } from './components/LegalPages';
import { CertificatePage } from './components/CertificatePage';
import { GradingQueue } from './components/classroom/GradingQueue';
import { isAssignmentDone } from './services/classroomProgressService';
import { SchoolsPage } from './components/SchoolsPage';
import { SchoolPromptModal } from './components/SchoolPromptModal';

import { StarNotification } from './components/StarNotification';
import { TutorialOverlay } from './components/TutorialOverlay';
// PRACTICE_ITEMS removed - loaded dynamically
import type { Module, Lesson, ChatMessage, LintIssue, PracticeItem, PracticeType, FlowchartData, UserActivity } from './types';
import { contentService } from './services/contentService';
import { generateCodeFromFlowchart, getChatResponse } from './services/geminiService';
import { useProgress } from './hooks/useProgress';
import { useTheme } from './hooks/useTheme';
import { usePlaygroundFiles } from './hooks/usePlaygroundFiles';
import { useCustomQuizzes } from './hooks/useCustomQuizzes';
import { useAuth } from './contexts/AuthContext';
import { hasTutorialCompleted } from './services/tutorialService';
// userSettingsService is now imported lazily where needed (one-shot read on
// login, write on user change), so we no longer eagerly pull it at module load.
import { getMarketplaceData, recalculateNetWorth, getDailyChallenges, claimChallengeReward } from './services/marketplaceService';
import { getStreakInfo } from './services/streakService';
import type { DailyChallenge } from './types';


declare global {
    interface Window {
        confetti: any;
    }
}



const triggerConfetti = () => {
    if (typeof window !== 'undefined' && typeof window.confetti !== 'function') return;

    const duration = 3 * 1000;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 100 };

    function randomInRange(min: number, max: number) {
        return Math.random() * (max - min) + min;
    }

    const interval = window.setInterval(function () {
        const timeLeft = animationEnd - Date.now();

        if (timeLeft <= 0) {
            return clearInterval(interval);
        }

        const particleCount = 50 * (timeLeft / duration);
        if (typeof window.confetti === 'function') {
            window.confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } });
            window.confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } });
        }
    }, 250);
};


const App: React.FC = () => {
    const [modules, setModules] = useState<Module[]>([]);
    const [practiceItems, setPracticeItems] = useState<PracticeItem[]>([]);

    useEffect(() => {
        const loadContent = async () => {
            try {
                const [loadedModules, loadedPractice] = await Promise.all([
                    contentService.getAllModules(),
                    contentService.getPracticeItems()
                ]);
                setModules(loadedModules);
                setPracticeItems(loadedPractice);
            } catch (error) {
                console.error("Failed to load content:", error);
            }
        };
        loadContent();
    }, []);

    const totalLessons = useMemo(() => modules.reduce((sum, module) => sum + module.lessons.length, 0), [modules]);

    const { user, isLoading: isAuthLoading, refreshUser } = useAuth();
    const classAssignments = useClassAssignments(user);
    const teacherData = useTeacherClasses(user);
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const [editorNavOpen, setEditorNavOpen] = useState(false);
    const [navCollapsed, setNavCollapsed] = useState(() => {
        try { return localStorage.getItem('code2coder_nav_collapsed') === 'true'; } catch { return false; }
    });
    const { completedLessons, markLessonAsCompleted, markLessonAsIncomplete, isProgressLoaded, completedPracticeItems, markPracticeAsCompleted, achievements, newlyEarnedBadges, clearNewBadges } = useProgress();
    const { files: playgroundFiles, isLoaded: isPlaygroundLoaded, createFile, updateFile, deleteFile } = usePlaygroundFiles();
    const { customQuizzes, addCustomQuiz, isLoaded: isQuizzesLoaded } = useCustomQuizzes();
    const [theme, setTheme] = useTheme();

    const handleThemeChange = useCallback((newTheme: 'light' | 'dark') => {
        setTheme(newTheme);
        try { localStorage.setItem('theme_picked', '1'); } catch { /* storage unavailable */ }
        if (user) {
            import('./services/userSettingsService').then(({ updateUserSettings }) => {
                updateUserSettings(user.id, { theme: newTheme, themePicked: true });
            });
        }
    }, [user, setTheme]);


    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();

    const currentView = useMemo(() => {
        const path = location.pathname;
        if (path === '/') return 'mission';
        if (path === '/dashboard') return 'home';
        if (path === '/signup') return 'signup';
        if (path.startsWith('/lessons')) return 'classroom';
        if (path.startsWith('/courses')) return 'classroom';
        if (path.startsWith('/classroom')) return 'classhub';
        if (path.startsWith('/playground')) return 'playground';
        if (path.startsWith('/practice')) return 'practice';
        if (path.startsWith('/profile')) return 'profile';
        if (path.startsWith('/marketplace')) return 'marketplace';
        if (path.startsWith('/leaderboard')) return 'leaderboard';
        if (path.startsWith('/about')) return 'about';
        if (path.startsWith('/reference')) return 'reference';
        if (path.startsWith('/teacher')) return 'teacher';
        if (path.startsWith('/grading')) return 'grading';
        if (path.startsWith('/calendar')) return 'calendar';
        if (path.startsWith('/privacy') || path.startsWith('/terms')) return 'legal';
        if (path.startsWith('/certificate')) return 'certificate';
        return 'mission';
    }, [location.pathname]);

    // Grades and assignments change inside the teacher pages; refresh the
    // sidebar count, grading queue and calendar when the teacher moves on.
    const reloadTeacherData = teacherData.reload;
    useEffect(() => {
        if (user?.role === 'teacher' && ['home', 'grading', 'calendar', 'teacher'].includes(currentView)) reloadTeacherData();
    }, [currentView, location.pathname, user?.role, reloadTeacherData]);

    const [, setPlaygroundView] = useState<'dashboard' | 'editor'>('dashboard');
    const [practiceCategory, setPracticeCategory] = useState<PracticeType | null>(null);


    const [starBalance, setStarBalance] = useState(0);
    const [netWorth, setNetWorth] = useState<number | undefined>(undefined);
    const [currentStreak, setCurrentStreak] = useState(0);
    const [dailyChallenges, setDailyChallenges] = useState<DailyChallenge[]>([]);
    const [starNotification, setStarNotification] = useState<{ amount: number; reason: string } | null>(null);
    const [userActivities, setUserActivities] = useState<UserActivity[]>([]);




    // Initialize Pyodide & Check Environment
    useEffect(() => {
        console.warn("[Environment] Cross-Origin Isolated:", window.crossOriginIsolated);
        import('./services/pyodideService').then(({ initializePyodide }) => {
            initializePyodide().catch(console.error);
        });
    }, []);

    const [currentModuleId, setCurrentModuleId] = useState<string | null>(null);
    const [currentLessonId, setCurrentLessonId] = useState<string | null>(null);
    const [currentLesson, setCurrentLesson] = useState<Lesson | null>(null);
    const [code, setCode] = useState<string>('');
    const loadedCodeRef = useRef<string | null>(null);
    const [terminalOutput, setTerminalOutput] = useState<string>('> Welcome to the Code2Coder Terminal!\nClick "Run Code" to see your output here.');
    const [chatHistory, setChatHistory] = useState<ChatMessage[]>([
        { role: 'model', content: "Hello! I'm your AI assistant. I'm here to help you learn Python. What's your first question?" }
    ]);
    const [showCompletionModal, setShowCompletionModal] = useState(false);
    const [hasCelebrated, setHasCelebrated] = useState(false);
    const [completedModuleBannerInfo, setCompletedModuleBannerInfo] = useState<{ title: string } | null>(null);

    const [activePracticeItem, setActivePracticeItem] = useState<PracticeItem | null>(null);



    const [activePlaygroundFileId, setActivePlaygroundFileId] = useState<string | null>(null);
    const [playgroundEditorCode, setPlaygroundEditorCode] = useState<string>('');

    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
    const [isUsernameModalOpen, setIsUsernameModalOpen] = useState(false);
    // Dismiss flag for the one-time "Are you part of a school?" prompt so it
    // closes immediately on choose/skip (before refreshUser resolves).
    const [schoolPromptDismissed, setSchoolPromptDismissed] = useState(false);
    const [practiceAssignTarget, setPracticeAssignTarget] = useState<PracticeItem | null>(null);

    const [aiAssistanceLevel, setAiAssistanceLevel] = useState(7);
    const [isResetModalOpen, setIsResetModalOpen] = useState(false);
    const [isChatLoading, setIsChatLoading] = useState<boolean>(false);
    const [isTerminalLoading, setIsTerminalLoading] = useState<boolean>(false);
    const [isNavOpen, setIsNavOpen] = useState<boolean>(false);
    const [showTutorial, setShowTutorial] = useState<boolean>(false);
    const [isFlowchartMode, setIsFlowchartMode] = useState(false);

    const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
    const [lintIssues, setLintIssues] = useState<LintIssue[]>([]);


    const [isPlaygroundAutocompleteEnabled, setIsPlaygroundAutocompleteEnabled] = useState(() => {
        if (typeof window !== 'undefined' && window.localStorage) {
            const saved = window.localStorage.getItem('playgroundAutocomplete');
            return saved !== null ? saved === 'true' : true; // Default to true
        }
        return true;
    });

    const [isWaitingForInput, setIsWaitingForInput] = useState(false);
    const [inputPromiseResolve, setInputPromiseResolve] = useState<((val: string) => void) | null>(null);

    // ── Hint Button State ─────────────────────────────────────────────────────
    const [isHintLoading, setIsHintLoading] = useState(false);
    // Stores the last run's context so the hint button can reference it without re-running
    const lastRunContextRef = useRef<{ code: string; output: string; objective?: string; lessonId?: string } | null>(null);

    // ── AI Credits (driven by ChatPanel's Firestore subscription via callback) ──
    // ChatPanel already subscribes to users/{uid}/stats/aiUsage. Rather than a
    // second subscription here, ChatPanel calls onCreditsChange whenever the
    // count changes so the hint button counter stays in sync automatically.
    // Seeded from localStorage so the counter is correct immediately on reload
    // (before the first Firestore snapshot arrives). Firestore always wins once
    // the snapshot fires and overwrites the cached value.
    const [aiCreditsLeft, setAiCreditsLeft] = useState<number>(() => {
        try {
            const stored = localStorage.getItem('ai_credits_left');
            return stored !== null ? parseInt(stored, 10) : 5;
        } catch {
            return 5;
        }
    });

    // Keep localStorage in sync so the value survives page reloads
    useEffect(() => {
        try {
            localStorage.setItem('ai_credits_left', String(aiCreditsLeft));
        } catch {
            // localStorage unavailable (e.g. private-browsing with strict settings)
        }
    }, [aiCreditsLeft]);
    // ─────────────────────────────────────────────────────────────────────────

    // Analytics: Track attempts/runs per session
    const [sessionRunCount, setSessionRunCount] = useState(0);
    const [lessonStartTime, setLessonStartTime] = useState(Date.now());

    const handleInputSubmit = useCallback((value: string) => {
        // Optimistically update output to show what user typed
        setTerminalOutput(prev => prev + value + '\n');
        setIsWaitingForInput(false);
        if (inputPromiseResolve) {
            inputPromiseResolve(value);
            setInputPromiseResolve(null);
        }
    }, [inputPromiseResolve]);

    // Persist autocomplete preference
    useEffect(() => {
        if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem('playgroundAutocomplete', String(isPlaygroundAutocompleteEnabled));
        }
    }, [isPlaygroundAutocompleteEnabled]);

    // Mobile Detection
    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        // Initial check
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const [isMobile, setIsMobile] = useState(false);
    // Curriculum sidebar starts closed on every viewport — user must explicitly open it
    // via the hamburger trigger. AI help starts as a rail on phones and laptops,
    // open on wide screens.
    useEffect(() => {
        setIsNavOpen(false);
        setPanelsCollapsed(prev => ({ ...prev, chat: isMobile || window.innerWidth < 1500 }));
    }, [isMobile]);

    useEffect(() => {
        if (user) {
            import('./services/analyticsDataService').then(({ getRecentActivity }) => {
                getRecentActivity(user.id).then(setUserActivities);
            });
        } else {
            setUserActivities([]);
        }
        // Intentionally NOT depending on currentView or location.pathname. The
        // previous version re-ran this on every route change (which fired
        // getRecentActivity — a 50-doc collection query — every single nav).
        // We now load once per user. Newly-logged activities show up on the
        // next user state change, or via explicit refresh in the surfaces that
        // need fresh data.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the id so a profile refresh doesn't re-run it
    }, [user?.id]);

    const isTerminalLoadingRef = useRef(isTerminalLoading);
    useEffect(() => { isTerminalLoadingRef.current = isTerminalLoading; }, [isTerminalLoading]);

    const [displayedStars, setDisplayedStars] = useState(0);
    const [flyingStar, setFlyingStar] = useState<{ start: { x: number, y: number }, end: { x: number, y: number } } | null>(null);
    const starTargetRef = useRef<HTMLDivElement>(null);

    const [panelSizes, setPanelSizes] = useState({
        nav: 20,
        chat: 25,
        ide: 65,
    });

    const [panelsCollapsed, setPanelsCollapsed] = useState({
        ide: false,
        bottom: false,
        // On laptop-size screens the editor needs the room; AI help opens
        // from its rail when wanted.
        chat: typeof window !== 'undefined' && window.innerWidth < 1500,
    });

    const [activeBottomTab, setActiveBottomTab] = useState<'lesson' | 'terminal' | 'reference'>('lesson');
    // Left column of a coding screen: Instructions / Tutor / Hints / Reference.
    const [sideTab, setSideTab] = useState<SideTab>('instructions');

    const centerColumnRef = useRef<HTMLDivElement>(null);
    const prevCompletedLessonsRef = useRef<Set<string> | undefined>(undefined);
    const prevCompletedPracticeRef = useRef<Set<string> | undefined>(undefined);

    const totalStars = completedLessons.size + completedPracticeItems.size;

    useEffect(() => {
        prevCompletedLessonsRef.current = completedLessons;
        prevCompletedPracticeRef.current = completedPracticeItems;
    });


    const getStorageKey = useCallback((type: 'lesson' | 'practice', id: string) => {
        return user ? `code2coder_autosave_${type}_${id}_${user.id} ` : `code2coder_autosave_${type}_${id} `;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the id so a profile refresh doesn't re-run it
    }, [user?.id]);

    // Reset/Reload state when user context changes (Login/Logout)
    useEffect(() => {
        setCurrentLessonId(null);
        setCurrentModuleId(null);

        setChatHistory([{ role: 'model', content: "Hello! I'm your AI assistant. I'm here to help you learn Python. What's your first question?" }]);
        setActivePlaygroundFileId(null);
        setPlaygroundView('dashboard');
    }, [user?.id]);


    // Load user settings from Firebase.
    // One-shot read on login — previously this was an onSnapshot listener that
    // held an open connection for the whole session. Settings only change when
    // the user edits them in ProfilePage, and ProfilePage now pushes the new
    // value back through setAiAssistanceLevel/handleThemeChange props, so a
    // live listener was pure overhead.
    useEffect(() => {
        if (!user) return;
        let cancelled = false;
        import('./services/userSettingsService').then(({ getUserSettings }) => {
            getUserSettings(user.id).then(settings => {
                if (cancelled) return;
                setTheme(settings.theme);
                setAiAssistanceLevel(settings.aiAssistanceLevel);
            });
        });
        return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the id so a profile refresh doesn't re-run it
    }, [user?.id, setTheme, setAiAssistanceLevel]);

    const loadStarBalance = useCallback(async () => {
        if (!user) {
            setStarBalance(0);
            setCurrentStreak(0);
            return;
        }
        // getMarketplaceData already returns stars, challenges, AND collectibles
        // in one call. Use what it returns instead of refetching the same docs
        // inside recalculateNetWorth. Saves 2 Firestore reads per login.
        const data = await getMarketplaceData(user.id);
        setStarBalance(data.stars.balance);
        setDailyChallenges(data.dailyChallenges);

        // getStreakInfo lives outside the marketplace doc so it's still a
        // separate read.
        const streakInfo = await getStreakInfo(user.id);
        setCurrentStreak(streakInfo.currentStreak);

        const net = await recalculateNetWorth(user.id, {
            balance: data.stars.balance,
            ownedCollectibleIds: data.ownedCollectibles ?? [],
        });
        setNetWorth(net);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the id so a profile refresh doesn't re-run it
    }, [user?.id]);

    // Load star balance
    useEffect(() => {
        loadStarBalance();

        // Listen for star updates
        const handleStarUpdate = (event: CustomEvent) => {
            setStarBalance(event.detail.balance);
            if (event.detail.amount > 0) {
                setStarNotification({ amount: event.detail.amount, reason: event.detail.reason });
            }
        };

        window.addEventListener('starUpdate' as any, handleStarUpdate);
        return () => window.removeEventListener('starUpdate' as any, handleStarUpdate);
    }, [user?.id, loadStarBalance]);

    // Auth-based Routing Logic

    // 1. Protect Dashboard from Guests
    useEffect(() => {
        if (isAuthLoading) return;
        if (!user && currentView === 'home') {
            navigate('/');
        }
    }, [user, isAuthLoading, currentView, navigate]);

    // 2. Redirect to Dashboard on Login (Only trigger on user change)
    useEffect(() => {
        if (isAuthLoading) return;
        if (user && currentView === 'mission') {
            navigate('/dashboard');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user, isAuthLoading]);

    // Onboarding is still in progress whenever one of the post-signup modals
    // still needs the user's attention. A Google user (popup) lands straight on
    // /dashboard, sets their username in the UsernameModal, and is then asked the
    // one-time "are you part of a school?" question — all on /dashboard. The
    // tutorial must wait until BOTH of those are done, otherwise it fires "right
    // after the username" and buries the role/school choice. This is the real
    // cause of the "tutorial interrupts signup" bug: signup doesn't only live on
    // /signup — for Google sign-ups it finishes via these modals on /dashboard.
    const isOnboardingInProgress = !!user && (
        // username not chosen yet (UsernameModal is/will be open)
        !user.username
        || isUsernameModalOpen
        // school question not yet answered (SchoolPromptModal is/will be shown)
        || (
            user.role !== 'teacher'
            && !user.schoolId
            && !user.schoolJoinPending
            && !user.schoolPromptSeen
            && !schoolPromptDismissed
        )
    );

    // 3. Check if tutorial should be shown for first-time users.
    //
    // The tour starts on the dashboard (TUTORIAL_STEPS[0].route === '/dashboard')
    // and *every* new user lands there once signup is fully complete — so we
    // auto-start the tour ONLY on the dashboard view, AND only once every
    // onboarding modal has been dismissed. Whitelisting the destination (rather
    // than blacklisting /signup) plus deferring to the onboarding modals is what
    // guarantees the overlay can never bury a signup step — on /signup OR on the
    // /dashboard modals that finish a Google sign-up.
    useEffect(() => {
        if (isAuthLoading || !isProgressLoaded) return;
        if (currentView !== 'home') return;

        // Only show tutorial for logged-in users who have completed signup (have
        // a username) and finished every onboarding modal.
        if (!(user && user.username)) return;
        if (isOnboardingInProgress) return;

        let cancelled = false;
        let timeoutId: ReturnType<typeof setTimeout> | undefined;
        const checkTutorial = async () => {
            const tutorialCompleted = await hasTutorialCompleted(user.id);
            if (cancelled || tutorialCompleted) return;
            // Small delay to ensure the page has loaded.
            timeoutId = setTimeout(() => {
                // Re-check live path: if a navigation moved us off the dashboard
                // during the delay, don't surface the tour on the wrong screen.
                if (window.location.pathname !== '/dashboard') return;
                setShowTutorial(true);
            }, 1000);
        };
        checkTutorial();

        // Cancel any pending tutorial if deps change (e.g. user navigates) before
        // it fires — prevents a stray overlay landing on the wrong screen.
        return () => { cancelled = true; if (timeoutId) clearTimeout(timeoutId); };
    }, [user, isAuthLoading, isProgressLoaded, currentView, isOnboardingInProgress]);

    // 4. Check if user needs to set a username (but not on signup page which handles this inline)
    useEffect(() => {
        if (isAuthLoading || !user) return;
        
        // Skip on signup page - it has its own inline username UI
        if (location.pathname === '/signup') return;
        
        // If user has no username, show the modal
        if (!user.username) {
            setIsUsernameModalOpen(true);
        }
    }, [user, isAuthLoading, location.pathname]);

    const handleOpenAuth = useCallback(() => {
        setIsAuthModalOpen(true);
    }, []);

    // Open auth modal when ?login=1 is in the URL (e.g. redirected from SignupPage)
    useEffect(() => {
        if (searchParams.get('login') === '1') {
            setIsAuthModalOpen(true);
            setSearchParams(prev => { prev.delete('login'); return prev; }, { replace: true });
        }
    }, [searchParams, setSearchParams]);

    const prevCompletedLessons = prevCompletedLessonsRef.current;
    const prevCompletedPractice = prevCompletedPracticeRef.current;

    const activePlaygroundFile = useMemo(() => 
        playgroundFiles.find(f => f.id === activePlaygroundFileId),
        [playgroundFiles, activePlaygroundFileId]
    );

    const mostRecentPlaygroundFile = useMemo(() => {
        if (playgroundFiles.length === 0) return null;
        return [...playgroundFiles].sort((a, b) => b.lastModified - a.lastModified)[0];
    }, [playgroundFiles]);

    useEffect(() => {
        if (currentView !== 'playground') {
            setPlaygroundView('dashboard');
            setActivePlaygroundFileId(null);
        }
        if (currentView !== 'practice') {
            setActivePracticeItem(null);
            setPracticeCategory(null);
        }
    }, [currentView]);

    // Load a file's code into the editor only when a different file opens. The
    // file object also changes when its output or a save is written back, and
    // reloading then would throw away edits that haven't been saved yet.
    const loadedPlaygroundFileIdRef = useRef<string | null>(null);
    useEffect(() => {
        if (activePlaygroundFile) {
            if (loadedPlaygroundFileIdRef.current === activePlaygroundFile.id) return;
            loadedPlaygroundFileIdRef.current = activePlaygroundFile.id;
            setPlaygroundEditorCode(activePlaygroundFile.content);
            setSaveStatus('saved');
        } else {
            loadedPlaygroundFileIdRef.current = null;
            setPlaygroundEditorCode('');
        }
    }, [activePlaygroundFile]);

    // Load Practice Code or Reload Lesson Code on View Change
    useEffect(() => {
        if (currentView === 'practice' && activePracticeItem) {
            if (activePracticeItem.type !== 'quiz') {
                const key = getStorageKey('practice', activePracticeItem.id);
                const saved = localStorage.getItem(key);
                setCode(saved !== null ? saved : (activePracticeItem.startingCode || ''));
                setTerminalOutput('> Ready for practice.');
                setChatHistory([{ role: 'model', content: "I'm ready to help you with this practice problem!" }]);
            }
            setLintIssues([]);
        } else if (currentView === 'classroom' && currentLesson) {
            // Ensure lesson code is restored when navigating back to classroom
            const key = getStorageKey('lesson', currentLesson.id);
            const saved = localStorage.getItem(key);
            const codeToLoad = saved !== null ? saved : currentLesson.startingCode;
            setCode(codeToLoad);
            setLintIssues([]);
        }
    }, [activePracticeItem, currentView, user, getStorageKey, currentLesson]);

    // Unified Autosave for Classroom and Practice
    useEffect(() => {
        const isClassroom = currentView === 'classroom' && currentLessonId;
        const isPractice = currentView === 'practice' && activePracticeItem && activePracticeItem.type !== 'quiz';

        if (!isClassroom && !isPractice) return;

        setSaveStatus('unsaved');
        const timer = setTimeout(() => {
            setSaveStatus('saving');
            try {
                if (typeof window !== 'undefined' && window.localStorage) {
                    const id = isClassroom ? currentLessonId! : activePracticeItem!.id;
                    const type = isClassroom ? 'lesson' : 'practice';
                    const key = getStorageKey(type, id);
                    window.localStorage.setItem(key, code);
                }
            } catch (e) {
                console.warn('Failed to autosave', e);
            }
            setTimeout(() => setSaveStatus('saved'), 600);
        }, 1000);

        return () => clearTimeout(timer);
    }, [code, currentLessonId, currentView, user, activePracticeItem, getStorageKey]);

    useEffect(() => {
        if (currentView !== 'playground' || !activePlaygroundFileId || playgroundEditorCode === activePlaygroundFile?.content) return;

        setSaveStatus('unsaved');
        const timer = setTimeout(() => {
            setSaveStatus('saving');
            updateFile(activePlaygroundFileId, { content: playgroundEditorCode });
            setTimeout(() => setSaveStatus('saved'), 600);
        }, 1000);

        return () => clearTimeout(timer);
    }, [playgroundEditorCode, activePlaygroundFileId, currentView, updateFile, activePlaygroundFile?.content]);

    const activeCode = currentView === 'playground' ? playgroundEditorCode : code;

    const handleCodeGenerated = useCallback((generatedCode: string | null) => {
        if (!generatedCode || typeof generatedCode !== 'string') {
            console.error('Code generation failed or returned invalid data');
            setIsFlowchartMode(false);
            return;
        }

        if (currentView === 'playground') {
            setPlaygroundEditorCode(generatedCode);
            if (activePlaygroundFile) {
                updateFile(activePlaygroundFile.id, { content: generatedCode });
            }
        } else {
            setCode(generatedCode);
        }
        setIsFlowchartMode(false);
    }, [currentView, activePlaygroundFile, updateFile]);

    const handleFlowchartGenerate = useCallback(async (flowchartData: FlowchartData) => {
        try {
            const generatedCode = await generateCodeFromFlowchart(flowchartData);
            handleCodeGenerated(generatedCode);
        } catch (error) {
            console.error('Error generating code from flowchart:', error);
            handleCodeGenerated(null);
        }
    }, [handleCodeGenerated]);

    const handleOpenFlowchart = useCallback(() => {
        setIsFlowchartMode(true);
    }, []);

    const handleCloseFlowchart = useCallback(() => {
        setIsFlowchartMode(false);
    }, []);

    // ── AI Lint removed from background polling ──────────────────────────────
    // The automatic 15-second debounce lint was triggering 5-15 Gemini API
    // calls per session silently. Pyodide already surfaces all runtime errors
    // the moment the student clicks Run, so the background lint was redundant.
    // Lint results are now cleared when the view/lesson changes (below) and
    // lintCodeWithAI can still be called explicitly if needed in the future.
    // ─────────────────────────────────────────────────────────────────────────

    useEffect(() => { setLintIssues([]); }, [currentView, currentLessonId, activePlaygroundFileId]);

    useEffect(() => {
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            if (currentView === 'classroom' && loadedCodeRef.current !== null && code !== loadedCodeRef.current) {
                e.preventDefault();
                e.returnValue = '';
            }
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [code, currentView]);

    useEffect(() => {
        if (!isProgressLoaded) return;

        if (displayedStars === 0 && totalStars > 0 && !flyingStar) {
            setDisplayedStars(totalStars);
            return;
        }

        const prevTotal = (prevCompletedLessons?.size || 0) + (prevCompletedPractice?.size || 0);

        if (completedLessons.size === totalLessons && completedLessons.size > (prevCompletedLessons?.size || 0) && !hasCelebrated) {
            setShowCompletionModal(true);
            triggerConfetti();
            setHasCelebrated(true);
        }

        // Module Completion Logic (Updated for Skip-Ahead Support)
        if (prevCompletedLessons && completedLessons.size > prevCompletedLessons.size) {
            const currentModule = modules.find(m => m.id === currentModuleId);

            if (currentModule && currentModule.lessons.length > 0) {
                // Check if the FINAL lesson of the module (the gatekeeper) was just completed
                // This allows the banner to show even if the user skipped earlier lessons
                const finalLesson = currentModule.lessons[currentModule.lessons.length - 1];
                const isModuleUnlockedNow = completedLessons.has(finalLesson.id);
                const wasModuleUnlockedBefore = prevCompletedLessons.has(finalLesson.id);

                if (isModuleUnlockedNow && !wasModuleUnlockedBefore) {
                    triggerConfetti();
                    setCompletedModuleBannerInfo({ title: currentModule.title });
                }
            }
        }

        if (totalStars > prevTotal) {
            let sourceId = '';
            if (currentView === 'classroom' && currentLessonId) {
                sourceId = `nav - lesson - ${currentLessonId} `;
            }

            const sourceElement = sourceId ? document.getElementById(sourceId) : null;

            if (sourceElement && starTargetRef.current && totalStars === displayedStars + 1) {
                const startRect = sourceElement.getBoundingClientRect();
                const endRect = starTargetRef.current.getBoundingClientRect();

                if (startRect.width > 0 && startRect.height > 0) {
                    setFlyingStar({
                        start: { x: startRect.left + (startRect.width / 2), y: startRect.top + (startRect.height / 2) },
                        end: { x: endRect.left + (endRect.width / 2), y: endRect.top + (endRect.height / 2) }
                    });
                } else {
                    setDisplayedStars(totalStars);
                    triggerConfetti();
                }
            } else {
                setDisplayedStars(totalStars);
                if (currentView === 'practice') triggerConfetti();
            }
        } else {
            setDisplayedStars(totalStars);
        }

    }, [completedLessons, completedPracticeItems, isProgressLoaded, hasCelebrated, prevCompletedLessons, prevCompletedPractice, currentModuleId, currentLessonId, displayedStars, flyingStar, totalStars, currentView, totalLessons, modules]);

    // A module the teacher locked for the class stays closed to students,
    // except lessons the teacher assigned from it.
    useEffect(() => {
        if (user?.role === 'teacher' || currentView !== 'classroom' || !currentModuleId || !currentLessonId) return;
        if (!classAssignments.lockedModuleIds.includes(currentModuleId)) return;
        if (classAssignments.assignmentFor('lesson', currentLessonId)) return;
        navigate(`/courses/${findCourseIdForModule(currentModuleId, modules.map(m => m.id))}`, { replace: true });
    }, [user?.role, currentView, currentModuleId, currentLessonId, classAssignments, modules, navigate]);

    useEffect(() => {
        if (!currentModuleId || !currentLessonId) return;
        const module = modules.find(m => m.id === currentModuleId);
        const lesson = module?.lessons.find(l => l.id === currentLessonId);
        if (lesson) {
            setCurrentLesson(lesson);
            if (lesson.id !== currentLesson?.id) {
                setTerminalOutput(`> Terminal ready for Lesson: ${lesson.title} `);
                setLintIssues([]);
            }
        }
    }, [currentLessonId, currentModuleId, currentLesson?.id, modules]);

    useEffect(() => {
        if (currentView === 'playground') setActiveBottomTab('terminal');
        else if (currentView === 'classroom') setActiveBottomTab('lesson');
        else if (currentView === 'practice' && activePracticeItem) setActiveBottomTab('lesson');
    }, [currentView, activePracticeItem]);

    // URL Matchers
    const classroomMatch = useMatch('/lessons/:moduleId/:lessonId');
    const coursePageMatch = useMatch('/courses/:courseId');
    const playgroundMatch = useMatch('/playground/:fileId');
    const practiceMatch = useMatch('/practice/:category/:itemId');
    const practiceAssignmentMatch = useMatch('/practice/assignment/:classId/:assignmentId');

    // Course currently selected in the Lessons tab (catalog → drill-in).
    // Derived from URL: either /courses/:courseId, or computed from /lessons/:moduleId/:lessonId.
    const allModuleIdsList = useMemo(() => modules.map(m => m.id), [modules]);
    const selectedCourseId = useMemo<string | null>(() => {
        if (coursePageMatch?.params.courseId) return coursePageMatch.params.courseId;
        if (classroomMatch?.params.moduleId && allModuleIdsList.length > 0) {
            return findCourseIdForModule(classroomMatch.params.moduleId, allModuleIdsList);
        }
        return null;
    }, [coursePageMatch, classroomMatch, allModuleIdsList]);

    // Modules belonging to the currently selected course (for the sidebar in IDE view).
    const courseModules = useMemo(() => {
        if (!selectedCourseId) return modules;
        const courseModuleIds = resolveCourseModuleIds(selectedCourseId, allModuleIdsList);
        const idSet = new Set(courseModuleIds);
        return modules.filter(m => idSet.has(m.id));
    }, [selectedCourseId, modules, allModuleIdsList]);

    // Sync Playground URL
    useEffect(() => {
        if (playgroundMatch) {
            const { fileId } = playgroundMatch.params;
            if (fileId && fileId !== activePlaygroundFileId) {
                setActivePlaygroundFileId(fileId);
                setPlaygroundView('editor');
            }
        } else if (location.pathname === '/playground') {
            setPlaygroundView('dashboard');
            setActivePlaygroundFileId(null);
        }
    }, [playgroundMatch, location.pathname, activePlaygroundFileId]);

    // The bottom panel always shows `terminalOutput`, so when a playground file
    // opens, load that file's last saved output into it.
    const playgroundFileLoaded = !!activePlaygroundFile;
    useEffect(() => {
        if (currentView !== 'playground' || !activePlaygroundFileId || !playgroundFileLoaded) return;
        setTerminalOutput(activePlaygroundFile?.terminalOutput || '> Welcome to the Code2Coder Terminal!\nClick "Run Code" to see your output here.');
        // Only when a different file opens, not on every save of this one.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentView, activePlaygroundFileId, playgroundFileLoaded]);

    // Sync Practice URL
    useEffect(() => {
        // Assignment-scoped practice has its own match handled below — skip here
        // so the assignment effect can take over and load the inline PracticeItem.
        if (practiceAssignmentMatch) return;
        if (practiceMatch) {
            const { category, itemId } = practiceMatch.params;
            if (category && itemId) {
                if (activePracticeItem?.id === itemId) return;
                const item = practiceItems.find((i: PracticeItem) => i.id === itemId) || customQuizzes.find((i: PracticeItem) => i.id === itemId);
                if (item) {
                    setActivePracticeItem(item);
                    setPracticeCategory(category as PracticeType);
                }
            }
        } else if (location.pathname === '/practice') {
            setActivePracticeItem(null);
        }
    }, [practiceMatch, practiceAssignmentMatch, location.pathname, activePracticeItem, customQuizzes, practiceItems]);

    // Sync an assignment-scoped practice URL: load the assignment doc, pipe the
    // inlined PracticeItem into the existing practice render pipeline.
    useEffect(() => {
        if (!practiceAssignmentMatch) return;
        const { classId, assignmentId } = practiceAssignmentMatch.params;
        if (!classId || !assignmentId) return;
        if (activePracticeItem && activePracticeItem.id.startsWith(`assignment:${assignmentId}`)) return;
        let cancelled = false;
        import('./services/assignmentsService').then(({ getAssignment }) => {
            return getAssignment(classId, assignmentId);
        }).then(a => {
            if (cancelled || !a || a.kind !== 'practice' || !a.practiceItem) return;
            // Prefix the id so we don't collide with a same-id item in the user's library
            // and so the practice match effect doesn't overwrite it.
            const item: PracticeItem = { ...a.practiceItem, id: `assignment:${assignmentId}:${a.practiceItem.id}` };
            setActivePracticeItem(item);
            setPracticeCategory(a.practiceItem.type);
        }).catch(err => console.error('Failed to load assignment practice item:', err));
        return () => { cancelled = true; };
    }, [practiceAssignmentMatch, activePracticeItem]);

    const loadLesson = useCallback((moduleId: string, lessonId: string) => {
        const module = modules.find(m => m.id === moduleId);
        const lesson = module?.lessons.find(l => l.id === lessonId);
        if (lesson) {
            let savedCode: string | null = null;
            try {
                if (typeof window !== 'undefined' && window.localStorage) {
                    const autosaveKey = user ? `code2coder_autosave_lesson_${lessonId}_${user.id} ` : `code2coder_autosave_lesson_${lessonId} `;
                    savedCode = window.localStorage.getItem(autosaveKey);
                }
            } catch (e) {
                console.warn('Failed to load saved lesson', e);
            }
            const finalCode = savedCode !== null ? savedCode : lesson.startingCode;
            setCode(finalCode);
            loadedCodeRef.current = finalCode;
            setLintIssues([]);
            setSaveStatus('saved');

            setCurrentModuleId(moduleId);
            setCurrentLessonId(lessonId);
            setSessionRunCount(0); // Reset run count for new lesson
            setChatHistory([
                { role: 'model', content: `Hello! I'm your AI assistant for "${lesson.title}". How can I help you with this topic?` }
            ]);
            setLessonStartTime(Date.now());
        }
    }, [user, modules]);

    // Sync URL to State
    useEffect(() => {
        if (classroomMatch) {
            const { moduleId, lessonId } = classroomMatch.params;
            if (moduleId && lessonId && (moduleId !== currentModuleId || lessonId !== currentLessonId)) {
                loadLesson(moduleId, lessonId);
            }
        }
    }, [classroomMatch, currentModuleId, currentLessonId, loadLesson]);

    // The URL decides whether a lesson is open: the course list and course
    // pages (reached by Back, a link or the header) close whatever lesson was
    // open instead of showing it under the wrong address.
    useEffect(() => {
        if ((location.pathname === '/lessons' || coursePageMatch) && currentLessonId) {
            setCurrentLessonId(null);
            setCurrentLesson(null);
        }
    }, [location.pathname, coursePageMatch, currentLessonId]);

    // Update Document Title
    useEffect(() => {
        if (currentView === 'playground' && activePlaygroundFile) {
            document.title = `${activePlaygroundFile.name} - Code2Coder`;
        } else if (currentView === 'classroom' && currentLesson) {
            document.title = `${currentLesson.title} - Code2Coder`;
        } else if (currentView === 'practice' && activePracticeItem) {
            document.title = `${activePracticeItem.title} - Code2Coder`;
        } else {
            document.title = 'Code2Coder - Learn Python with AI';
        }
    }, [currentView, activePlaygroundFile, currentLesson, activePracticeItem]);

    const changeLesson = useCallback((moduleId: string, lessonId: string, force: boolean = false) => {
        if (!force && currentLessonId && loadedCodeRef.current !== null && code !== loadedCodeRef.current) {
            if (!window.confirm("You have unsaved changes. Do you want to save them and switch lessons?")) return;
        }

        // Save current lesson before switching
        if (currentLessonId) {
            try {
                if (typeof window !== 'undefined' && window.localStorage) {
                    const autosaveKey = getStorageKey('lesson', currentLessonId);
                    window.localStorage.setItem(autosaveKey, code);
                }
            } catch (e) {
                console.warn('Failed to save lesson progress', e);
            }
        }

        // Navigate to the new URL - the useEffect above will handle loading the data
        navigate(`/lessons/${moduleId}/${lessonId}`);

        // On mobile, close nav after selection
        if (isMobile) {
            setIsNavOpen(false);
        }
    }, [code, currentLessonId, isMobile, getStorageKey, navigate]);

    const handleNavigate = useCallback((view: ViewState) => {
        if (view === 'classroom') {
            // 'classroom' view = the lessons/curriculum IDE (URL: /lessons).
            // Reset to landing page state
            setCurrentLessonId(null);
            setCurrentLesson(null);
            navigate('/lessons');
            return;
        }

        if (view === 'classhub') {
            // 'classhub' view = the classroom management tab (join/create a class).
            navigate('/classroom');
            return;
        }

        // Only reset practice category when leaving practice entirely
        if (currentView === 'practice' && view !== 'practice') {
            setPracticeCategory(null);
        }

        if (view === 'home') navigate('/dashboard');
        else if (view === 'mission') navigate('/');
        else if (view === 'schools') navigate('/schools');
        else navigate(`/${view}`);

        // Log page view analytics
        import('./services/analyticsService').then(({ logPageView }) => {
            logPageView(view);
        });
    }, [currentView, navigate]);

    const handleClaimChallengeReward = useCallback(async (challengeId: string) => {
        if (!user) return;
        try {
            await claimChallengeReward(user.id, challengeId);
            // Refresh challenges and star balance
            const [challenges] = await Promise.all([
                getDailyChallenges(user.id),
                loadStarBalance()
            ]);
            setDailyChallenges(challenges);
        } catch (error) {
            console.error('Failed to claim challenge reward:', error);
        }
    }, [user, loadStarBalance]);

    const handleSelectLesson = useCallback((moduleId: string, lessonId: string) => {
        if (!user) {
            handleOpenAuth();
            return;
        }
        changeLesson(moduleId, lessonId, false);
    }, [changeLesson, user, handleOpenAuth]);

    // Previous/next lesson in course order. Crosses module boundaries, so the
    // last lesson of a module leads into the first lesson of the next one.
    const navigationState = useMemo(() => {
        const empty = { hasPrevious: false, hasNext: false, prevId: null as string | null, nextId: null as string | null, prevModuleId: null as string | null, nextModuleId: null as string | null };
        if (!currentModuleId || !currentLessonId || !modules.length) return empty;
        const order = (courseModules.some(m => m.id === currentModuleId) ? courseModules : modules)
            .flatMap(m => m.lessons.map(l => ({ moduleId: m.id, lessonId: l.id })));
        const index = order.findIndex(x => x.moduleId === currentModuleId && x.lessonId === currentLessonId);
        if (index === -1) return empty;
        const prev = order[index - 1];
        const next = order[index + 1];
        return {
            hasPrevious: !!prev,
            hasNext: !!next,
            prevId: prev?.lessonId ?? null,
            nextId: next?.lessonId ?? null,
            prevModuleId: prev?.moduleId ?? null,
            nextModuleId: next?.moduleId ?? null,
        };
    }, [currentModuleId, currentLessonId, modules, courseModules]);

    const advanceToNextLesson = useCallback(() => {
        if (navigationState.nextId && navigationState.nextModuleId) {
            changeLesson(navigationState.nextModuleId, navigationState.nextId, true);
            setActiveBottomTab('lesson');
        } else {
            // End of the course: back to the course overview.
            navigate(selectedCourseId ? `/courses/${selectedCourseId}` : '/lessons');
        }
    }, [navigationState, changeLesson, navigate, selectedCourseId]);

    // Shown over the editor when a coding lesson is passed: what's next, and a
    // short countdown before moving on (cancellable).
    const [lessonComplete, setLessonComplete] = useState<LessonCompleteInfo | null>(null);
    useEffect(() => { setLessonComplete(null); }, [currentLessonId]);

    const handlePreviousLessonNav = useCallback(() => {
        if (navigationState.prevId && navigationState.prevModuleId) {
            changeLesson(navigationState.prevModuleId, navigationState.prevId);
        }
    }, [navigationState, changeLesson]);

    const handleNextLessonNav = useCallback(() => {
        if (navigationState.nextId && navigationState.nextModuleId) {
            // For text-based lessons, mark as completed immediately when clicking Next
            if (currentLesson && (currentLesson.type === 'learn' || !currentLesson.type)) {
                if (!completedLessons.has(currentLesson.id)) {
                    markLessonAsCompleted(currentLesson.id);
                    if (user) {
                        import('./services/starService').then(({ awardStarsForActivity }) => {
                            awardStarsForActivity(user.id, 'lesson', currentLesson.id).then(result => {
                                if (result.awarded) {
                                    setStarNotification({
                                        amount: result.amount,
                                        reason: `Completed ${currentLesson.title}`
                                    });
                                }
                            });
                        });
                    }
                    // Log analytics event
                    import('./services/analyticsService').then(({ logLessonComplete }) => {
                        logLessonComplete(currentLesson.id, currentLesson.title);
                    });
                }
            }
            changeLesson(navigationState.nextModuleId, navigationState.nextId);
        }
    }, [navigationState, changeLesson, currentLesson, completedLessons, markLessonAsCompleted, user]);

    const handleQuizComplete = useCallback(() => {
        if (currentView === 'practice' && activePracticeItem) {
            if (!completedPracticeItems.has(activePracticeItem.id)) {
                markPracticeAsCompleted(activePracticeItem.id);
                // Award stars (one-time only)
                if (user) {
                    import('./services/starService').then(({ awardStarsForActivity }) => {
                        awardStarsForActivity(user.id, 'practice', activePracticeItem.id).then(result => {
                            if (result.awarded) {
                                setStarNotification({
                                    amount: result.amount,
                                    reason: `Completed ${activePracticeItem.title}`
                                });
                            }
                        });
                    });
                }
                // Log analytics event
                import('./services/analyticsService').then(({ logPracticeComplete }) => {
                    logPracticeComplete(activePracticeItem.id, activePracticeItem.title, activePracticeItem.type);
                });
            }
            // Don't auto-clear - let user review results and manually navigate back
        } else if (currentLesson) {
            if (!completedLessons.has(currentLesson.id)) {
                markLessonAsCompleted(currentLesson.id);
                // Award stars (one-time only)
                if (user) {
                    import('./services/starService').then(({ awardStarsForActivity }) => {
                        awardStarsForActivity(user.id, 'lesson', currentLesson.id).then(result => {
                            if (result.awarded) {
                                setStarNotification({
                                    amount: result.amount,
                                    reason: `Completed ${currentLesson.title}`
                                });
                            }
                        });
                    });
                }
                // Log analytics event
                import('./services/analyticsService').then(({ logLessonComplete }) => {
                    logLessonComplete(currentLesson.id, currentLesson.title);
                });
            }
            advanceToNextLesson();
        }
    }, [currentLesson, markLessonAsCompleted, advanceToNextLesson, currentView, activePracticeItem, markPracticeAsCompleted, user, completedLessons, completedPracticeItems]);


    const handleRunCode = useCallback(async () => {
        if (isTerminalLoading) return;

        // Track attempt/run
        setSessionRunCount(prev => prev + 1);

        const contextItem = currentView === 'practice' ? activePracticeItem : currentLesson;
        if (!contextItem && currentView !== 'practice') return;

        setIsTerminalLoading(true);
        setTerminalOutput('Running code...\n');
        setActiveBottomTab('terminal');
        setLintIssues([]);

        try {
            // 1. Run Code Locally (Pyodide)
            const { runPythonCode } = await import('./services/pyodideService');

            // We use callbacks to stream output and handle input
            const result = await runPythonCode(code, {
                onOutput: (text) => setTerminalOutput(prev => prev + text),
                onError: (err) => setTerminalOutput(prev => prev + '\nError: ' + err),
                onInput: (prompt, callback) => {
                    setTerminalOutput(prev => prev + prompt);
                    setIsWaitingForInput(true);
                    setInputPromiseResolve(() => callback);
                }
            });

            // 2. Store context for the Hint button (no auto AI call — student requests hints explicitly)
            {
                const objective = (contextItem as any)?.objective;
                lastRunContextRef.current = {
                    code,
                    output: result.output,
                    objective,
                    lessonId: (contextItem as any)?.id,
                };
            }

            // 3. Check Success (Simple check based on stderr for now, can be enhanced)
            // pyodideService wraps errors, but we can assume success if no 'Error:' string or similar, but simplified for now
            // Actually result.success is available if we use standard runPythonCode wrapper, 
            // but we might need to adjust logic since we stream output now.
            // But wait, runPythonCode DOES return a final object too.

            if (result.success && contextItem) {
                if (currentView === 'practice') {
                    if (!completedPracticeItems.has(contextItem.id) && 'difficulty' in contextItem) {
                        // A clean run isn't a correct one: check the work
                        // against the problem before marking it done.
                        setTerminalOutput(prev => prev + '\n\nChecking your solution…');
                        const { validatePracticeItem } = await import('./services/lessonValidationService');
                        const durationSeconds = Math.round((Date.now() - lessonStartTime) / 1000);
                        const check = await validatePracticeItem(code, result.output, contextItem, durationSeconds);
                        if (!check.passed) {
                            setTerminalOutput(prev => prev + `\n\n❌ ${check.reason || "This doesn't solve the problem yet. Re-read the task and try again."}`);
                            return;
                        }
                        setTerminalOutput(prev => prev + '\n\n✓ Solved!');
                        triggerConfetti();
                        markPracticeAsCompleted(contextItem.id);
                        const assigned = classAssignments.assignmentFor('practice', contextItem.id);
                        if (assigned) {
                            classAssignments.submit(assigned, { code, output: result.output, passed: true })
                                .catch(err => console.error('[App] Auto-submit failed:', err));
                        }
                        if (user) {
                            import('./services/starService').then(({ awardStarsForActivity }) => {
                                awardStarsForActivity(user.id, 'practice', contextItem.id).then(result => {
                                    if (result.awarded) {
                                        setStarNotification({
                                            amount: result.amount,
                                            reason: `Completed ${contextItem.title}`
                                        });
                                    }
                                });
                            });
                        }
                    }
                } else {
                    // Validate lesson completion with dual check (output + methodology)
                    if (!completedLessons.has(contextItem.id)) {

                        // Type guard: Only validate if it's a Lesson (not PracticeItem)
                        // PracticeItems don't have 'goal' property required by validation
                        if ('goal' in contextItem) {
                            // Import validation service
                            const { validateLessonCompletion } = await import('./services/lessonValidationService');

                            const durationSeconds = Math.round((Date.now() - lessonStartTime) / 1000);

                            // Perform validation
                            const validation = await validateLessonCompletion(
                                code,
                                result.output,
                                contextItem,
                                durationSeconds,
                                sessionRunCount
                            );

                            if (validation.passed) {
                                triggerConfetti();
                                await markLessonAsCompleted(contextItem.id);
                                const assigned = classAssignments.assignmentFor('lesson', contextItem.id);
                                if (assigned) {
                                    classAssignments.submit(assigned, { code, output: result.output, passed: true })
                                        .catch(err => console.error('[App] Auto-submit failed:', err));
                                }

                                if (user) {
                                    import('./services/starService').then(({ awardStarsForActivity }) => {
                                        awardStarsForActivity(user.id, 'lesson', contextItem.id).then(result => {
                                            if (result.awarded) {
                                                setStarNotification({
                                                    amount: result.amount,
                                                    reason: `Completed ${contextItem.title}`
                                                });
                                            }
                                        });
                                    });
                                }

                                // Log activity for analytics when validation passes
                                try {
                                    const { logUserActivity } = await import('./services/analyticsDataService');
                                    await logUserActivity(user!.id, {
                                        type: activePracticeItem ? (activePracticeItem.type === 'quiz' ? 'quiz' : 'practice') : 'lesson',
                                        itemId: contextItem.id,
                                        itemTitle: contextItem.title,
                                        moduleId: currentView === 'classroom' ? currentModuleId ?? undefined : undefined,
                                        category: activePracticeItem?.type,
                                        timestamp: Date.now(),
                                        durationSeconds,
                                        completed: true,
                                        score: 100,
                                        attempts: sessionRunCount,
                                        skillRatings: validation.skillRatings
                                    });
                                } catch (err) {
                                    console.error('[App] Failed to log analytics:', err);
                                }

                                setTerminalOutput(prev => prev + `\n\n✓ Lesson passed!`);
                                setLessonStartTime(Date.now());
                                const nextModule = modules.find(m => m.id === navigationState.nextModuleId);
                                const nextLesson = nextModule?.lessons.find(l => l.id === navigationState.nextId);
                                setLessonComplete({
                                    lessonTitle: contextItem.title,
                                    runs: sessionRunCount + 1,
                                    seconds: durationSeconds,
                                    next: nextModule && nextLesson ? { title: nextLesson.title, moduleTitle: nextModule.title } : null,
                                    finishedModule: !!nextModule && nextModule.id !== currentModuleId
                                        ? modules.find(m => m.id === currentModuleId)?.title ?? null
                                        : null,
                                });
                            } else {
                                setTerminalOutput(prev => prev + `\n\n❌ ${validation.reason || "Lesson requirements not met. Please check your code and try again."}`);
                            }
                        } else {
                            // This shouldn't happen in classroom view (usually only for quiz/lesson), but handle gracefully
                            markLessonAsCompleted(contextItem.id);
                            setLessonStartTime(Date.now());
                            advanceToNextLesson();
                        }
                    } else {
                        // Already completed, just advance
                        // Log activity anyway since they redid it
                        if (user) {
                             import('./services/analyticsDataService').then(({ logUserActivity }) => {
                                const durationSeconds = Math.round((Date.now() - lessonStartTime) / 1000);
                                logUserActivity(user.id, {
                                    type: activePracticeItem ? (activePracticeItem.type === 'quiz' ? 'quiz' : 'practice') : 'lesson',
                                    itemId: contextItem.id,
                                    itemTitle: contextItem.title,
                                    moduleId: currentView === 'classroom' ? currentModuleId ?? undefined : undefined,
                                    category: activePracticeItem?.type,
                                    timestamp: Date.now(),
                                    durationSeconds,
                                    completed: true,
                                    score: 100,
                                    attempts: sessionRunCount
                                });
                            });
                        }
                        // Re-running a finished lesson is experimenting, not
                        // submitting — stay put. "Next lesson" moves on.
                        setTerminalOutput(prev => prev + `\n\n✓ You've already completed this lesson. Use "Next lesson" when you're ready to move on.`);
                    }
                }
            }
        } catch (error) {
            console.error("Error running code:", error);
            setTerminalOutput("An error occurred while running the code.");
        } finally {
            setIsTerminalLoading(false);
        }
    }, [code, sessionRunCount, lessonStartTime, currentLesson, isTerminalLoading, markLessonAsCompleted, aiAssistanceLevel, advanceToNextLesson, currentView, currentModuleId, activePracticeItem, markPracticeAsCompleted, isMobile, user, completedPracticeItems, completedLessons, navigationState, modules, classAssignments]);

    const handleRunPlaygroundCode = useCallback(async () => {
        if (isTerminalLoading || !activePlaygroundFileId) return;

        setIsTerminalLoading(true);
        setTerminalOutput('Running code...\n');
        setActiveBottomTab('terminal');
        setLintIssues([]);

        // Log analytics event
        import('./services/analyticsService').then(({ logPlaygroundRun }) => {
            logPlaygroundRun();
        });

        try {
            // 1. Run Code Locally, streaming output into the terminal (same as lessons,
            // so input() works here too)
            const { runPythonCode } = await import('./services/pyodideService');
            const result = await runPythonCode(playgroundEditorCode, {
                onOutput: (text) => setTerminalOutput(prev => prev + text),
                onError: (err) => setTerminalOutput(prev => prev + '\nError: ' + err),
                onInput: (prompt, callback) => {
                    setTerminalOutput(prev => prev + prompt);
                    setIsWaitingForInput(true);
                    setInputPromiseResolve(() => callback);
                }
            });

            // 2. Keep the output with the file so it shows next time it opens
            updateFile(activePlaygroundFileId, { terminalOutput: result.output });

            // 3. Store context for Hint button (student requests hints explicitly — no auto AI call)
            lastRunContextRef.current = { code: playgroundEditorCode, output: result.output };
        } catch {
            const message = "An error occurred while running the playground code.";
            setTerminalOutput(message);
            updateFile(activePlaygroundFileId, { terminalOutput: message });
        } finally {
            setIsTerminalLoading(false);
        }
    }, [playgroundEditorCode, isTerminalLoading, activePlaygroundFileId, updateFile]);

    // ── Hint Button Handler ────────────────────────────────────────────────────
    // Routes through aiChat (not aiFeedback) so the existing deployed rate-limit
    // logic fires and the credit counter stays in sync with the chat panel.
    const handleRequestHint = useCallback(async () => {
        if (!lastRunContextRef.current || isHintLoading || aiCreditsLeft <= 0) return;
        setSideTab('tutor');
        setIsHintLoading(true);

        // Optimistic decrement — update the counter immediately without waiting for
        // the Firestore round-trip. onCreditsChange will correct it once the server
        // responds (usually ~1-2s later).
        setAiCreditsLeft(prev => Math.max(0, prev - 1));

        // Open the chat panel immediately so the student sees the response arrive
        if (!isMobile) {
            setPanelsCollapsed(prev => ({ ...prev, chat: false }));
        }

        const { code: hCode, output: hOutput } = lastRunContextRef.current;
        try {
            const { getChatResponse } = await import('./services/geminiService');

            // Phrase as a question so aiChat's Socratic tutor system prompt applies
            const hintPrompt = `I ran my code and got this error:\n\`\`\`\n${hOutput}\n\`\`\`\n\nCan you give me a brief hint about what's causing this? Please don't give me the full solution.`;

            const response = await getChatResponse(
                [{ role: 'user', content: hintPrompt }],
                currentLesson,  // lesson context feeds the tutor system prompt
                hCode,
                false           // never hard-mode for hints
            );

            setChatHistory(prev => [
                ...prev,
                { role: 'model', content: `💡 **Hint**\n\n${response}` }
            ]);
        } catch (err: any) {
            const msg: string = err?.message ?? '';
            const errorContent = (msg.includes('resource-exhausted') || msg.includes('hourly'))
                ? '⏳ You\'ve used all 5 AI credits for this hour. Try again later!'
                : 'Could not load hint — please check your connection and try again.';
            setChatHistory(prev => [...prev, { role: 'model', content: errorContent }]);
        } finally {
            setIsHintLoading(false);
        }
    }, [isHintLoading, aiCreditsLeft, isMobile, currentLesson]);
    // ─────────────────────────────────────────────────────────────────────────


    const handleSendMessage = useCallback(async (message: string) => {
        if (isChatLoading) return;

        const isPlayground = currentView === 'playground';
        let historyForAI: ChatMessage[] = [];

        // Optimistically update UI and local state with user message
        if (isPlayground) {
            if (!activePlaygroundFile) return;
            historyForAI = [...activePlaygroundFile.chatHistory, { role: 'user', content: message }];
            updateFile(activePlaygroundFile.id, { chatHistory: historyForAI });
        } else {
            historyForAI = [...chatHistory, { role: 'user', content: message }];
            setChatHistory(historyForAI);
        }

        setIsChatLoading(true);

        try {
            let lessonContext: Lesson | null = null;
            if (currentView === 'classroom') lessonContext = currentLesson;
            else if (currentView === 'practice' && activePracticeItem) {
                lessonContext = {
                    id: activePracticeItem.id,
                    title: activePracticeItem.title,
                    content: activePracticeItem.content || activePracticeItem.description,
                    objective: activePracticeItem.objective || '',
                    startingCode: activePracticeItem.startingCode || '',
                    goal: activePracticeItem.description,
                    commonMistakes: ''
                };
            }

            // Pass the *updated* history (local variable) to the AI service
            const response = await getChatResponse(historyForAI, isPlayground ? null : lessonContext, activeCode, aiAssistanceLevel <= 5);

            if (isPlayground && activePlaygroundFileId) {
                // Append model response to history
                updateFile(activePlaygroundFileId, { chatHistory: [...historyForAI, { role: 'model', content: response }] });
            } else {
                setChatHistory(prev => [...prev, { role: 'model', content: response }]);
            }
        } catch (error) {
            console.error("Error getting chat response:", error);
            const errorMsg = "Sorry, I encountered an error. Please try again.";
            if (isPlayground && activePlaygroundFileId) {
                updateFile(activePlaygroundFileId, { chatHistory: [...historyForAI, { role: 'model', content: errorMsg }] });
            } else {
                setChatHistory(prev => [...prev, { role: 'model', content: errorMsg }]);
            }
        } finally {
            setIsChatLoading(false);
        }
    }, [chatHistory, activePlaygroundFile, currentLesson, isChatLoading, aiAssistanceLevel, currentView, updateFile, activePracticeItem, activePlaygroundFileId, activeCode]);

    const handleResetCode = useCallback(() => {
        setIsResetModalOpen(true);
    }, []);

    const handleConfirmReset = useCallback(() => {
        if (currentView === 'playground' && activePlaygroundFileId) {
            setPlaygroundEditorCode('');
            updateFile(activePlaygroundFileId, { content: '', terminalOutput: '> Playground cleared.' });
            setTerminalOutput('> Playground cleared.');
        } else if (currentView === 'classroom' && currentLesson) {
            const resetCode = currentLesson.startingCode;
            setCode(resetCode);
            setTerminalOutput(`> Code has been reset for Lesson: ${currentLesson.title}`);
            markLessonAsIncomplete(currentLesson.id);
            try {
                if (typeof window !== 'undefined' && window.localStorage) {
                    const autosaveKey = getStorageKey('lesson', currentLesson.id);
                    window.localStorage.setItem(autosaveKey, resetCode);
                }
            } catch (e) {
                console.warn('Failed to save reset code', e);
            }
            loadedCodeRef.current = resetCode;
        } else if (currentView === 'practice' && activePracticeItem) {
            const resetCode = activePracticeItem.startingCode || '';
            setCode(resetCode);
            setTerminalOutput(`> Code has been reset for Practice: ${activePracticeItem.title}`);
            try {
                if (typeof window !== 'undefined' && window.localStorage) {
                    const autosaveKey = getStorageKey('practice', activePracticeItem.id);
                    window.localStorage.setItem(autosaveKey, resetCode);
                }
            } catch (e) { console.warn(e) }
        }
        setLintIssues([]);
        setSaveStatus('saved');
        setIsResetModalOpen(false);
    }, [currentLesson, markLessonAsIncomplete, currentView, activePlaygroundFileId, updateFile, activePracticeItem, getStorageKey]);

    const handlePlaygroundNew = useCallback((name: string) => {
        if (!user) {
            handleOpenAuth();
            return;
        }
        const newFile = createFile(name);
        setActivePlaygroundFileId(newFile.id);
        setPlaygroundView('editor');
    }, [createFile, user, handleOpenAuth]);

    const handlePlaygroundOpen = useCallback((fileId: string) => {
        setActivePlaygroundFileId(fileId);
        setPlaygroundView('editor');
        navigate(`/playground/${fileId}`);
    }, [navigate]);

    const handlePlaygroundRename = useCallback((fileId: string, newName: string) => {
        updateFile(fileId, { name: newName });
    }, [updateFile]);

    const handlePlaygroundDelete = useCallback((fileId: string) => {
        deleteFile(fileId);
        if (activePlaygroundFileId === fileId) {
            setActivePlaygroundFileId(null);
            setPlaygroundView('dashboard');
        }
    }, [deleteFile, activePlaygroundFileId]);

    const handlePlaygroundResume = useCallback((fileId: string) => {
        setActivePlaygroundFileId(fileId);
        setPlaygroundView('editor');
        navigate(`/playground/${fileId}`);
    }, [navigate]);

    const handleExportCode = useCallback(() => {
        const codeToSave = (currentView === 'classroom' || currentView === 'practice') ? code : playgroundEditorCode;
        const blob = new Blob([codeToSave], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);

        let filename = 'code.py';
        if (currentView === 'classroom' && currentLesson) {
            filename = `${currentLesson.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.py`;
        } else if (currentView === 'practice' && activePracticeItem) {
            filename = `${activePracticeItem.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.py`;
        } else if (activePlaygroundFile) {
            filename = activePlaygroundFile.name;
        }

        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        const message = `\n> Exported to ${filename}`;
        setTerminalOutput(prev => prev + message);
        if (currentView === 'playground' && activePlaygroundFileId) updateFile(activePlaygroundFileId, { terminalOutput: (activePlaygroundFile?.terminalOutput ?? '') + message });

    }, [code, playgroundEditorCode, currentView, currentLesson, activePlaygroundFile, activePlaygroundFileId, updateFile, activePracticeItem]);

    const handleImportCode = useCallback(() => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.py,.txt';

        input.onchange = (e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                const content = event.target?.result as string;
                if (content) {
                    if ((currentView === 'classroom' && currentLessonId) || (currentView === 'practice' && activePracticeItem)) {
                        setCode(content);
                        setTerminalOutput(prev => prev + `\n> Loaded ${file.name}`);
                        if (currentView === 'classroom' && currentLessonId) {
                            try {
                                if (typeof window !== 'undefined' && window.localStorage) {
                                    const autosaveKey = getStorageKey('lesson', currentLessonId);
                                    window.localStorage.setItem(autosaveKey, content);
                                }
                            } catch (e) {
                                console.warn('Failed to save imported code', e);
                            }
                        } else if (currentView === 'practice' && activePracticeItem) {
                            try {
                                if (typeof window !== 'undefined' && window.localStorage) {
                                    const autosaveKey = getStorageKey('practice', activePracticeItem.id);
                                    window.localStorage.setItem(autosaveKey, content);
                                }
                            } catch (e) { console.warn(e) }
                        }
                    } else {
                        const newFile = createFile(file.name, content);
                        setActivePlaygroundFileId(newFile.id);
                        setPlaygroundView('editor');
                    }
                    setLintIssues([]);
                    setSaveStatus('saved');
                }
            };
            reader.readAsText(file);
        };

        input.click();
    }, [currentView, currentLessonId, createFile, activePracticeItem, user, getStorageKey]);

    const handleGetHelp = useCallback(async () => {
        const helpMessage = `I'm stuck. My current code is:\n\n\`\`\`python\n${activeCode}\n\`\`\`\n\nCan you give me a hint?`;
        // On mobile, ensure chat is open
        if (isMobile) setPanelsCollapsed(prev => ({ ...prev, chat: false }));
        setSideTab('tutor');
        handleSendMessage(helpMessage);
    }, [activeCode, handleSendMessage, isMobile]);




    const handleToggleCollapse = (panel: keyof typeof panelsCollapsed) => {
        setPanelsCollapsed(prev => ({ ...prev, [panel]: !prev[panel] }));
    };

    const handleMouseDown = useCallback((type: 'nav' | 'chat' | 'ide', e: React.MouseEvent) => {
        if (isMobile) return; // Disable resizing on mobile

        e.preventDefault();
        const startPos = (type === 'ide') ? e.clientY : e.clientX;
        const startSizes = { ...panelSizes };

        const handleMouseMove = (moveEvent: MouseEvent) => {
            const currentPos = (type === 'ide') ? moveEvent.clientY : moveEvent.clientX;
            const delta = currentPos - startPos;

            setPanelSizes(prevSizes => {
                const newSizes = { ...prevSizes };
                switch (type) {
                    case 'nav': {
                        const dWidth = (delta / window.innerWidth) * 100;
                        newSizes.nav = Math.max(15, Math.min(startSizes.nav + dWidth, 40));
                        break;
                    }
                    case 'chat': {
                        const dWidth = (delta / window.innerWidth) * 100;
                        newSizes.chat = Math.max(15, Math.min(startSizes.chat - dWidth, 50));
                        break;
                    }
                    case 'ide': {
                        const containerHeight = centerColumnRef.current?.clientHeight ?? window.innerHeight;
                        const dHeight = (delta / containerHeight) * 100;
                        newSizes.ide = Math.max(20, Math.min(startSizes.ide + dHeight, 85));
                        break;
                    }
                }
                return newSizes;
            });
        };

        const handleMouseUp = () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
    }, [panelSizes, isMobile]);

    // A new task opens on its instructions, not wherever the last one was left.
    useEffect(() => { setSideTab('instructions'); }, [currentLessonId, activePracticeItem?.id]);

    // --- APP SHELL ---
    // Signed-in pages sit beside the sidebar; the landing page and signup
    // keep their own full-width layout.
    const useShell = !!user && currentView !== 'signup' && currentView !== 'mission';
    const inEditor = (currentView === 'classroom' && !!currentLessonId)
        || (currentView === 'practice' && !!activePracticeItem)
        || (currentView === 'playground' && !!activePlaygroundFileId);
    const sidebarCollapsed = inEditor ? !editorNavOpen : navCollapsed;
    const toggleSidebar = () => {
        if (inEditor) { setEditorNavOpen(v => !v); return; }
        setNavCollapsed(v => {
            try { localStorage.setItem('code2coder_nav_collapsed', String(!v)); } catch { /* preference only */ }
            return !v;
        });
    };
    const studentTodo = classAssignments.assignments.filter(a => {
        const sub = classAssignments.submissions.get(a.id);
        const finished = a.kind === 'practice'
            ? !!a.practiceItem && (completedPracticeItems.has(a.practiceItem.id) || completedPracticeItems.has(`assignment:${a.id}:${a.practiceItem.id}`))
            : !!a.lessonId && completedLessons.has(a.lessonId);
        return !finished && !(sub && sub.submittedAt > 0);
    }).length;
    const sidebarProps = {
        theme,
        setTheme: handleThemeChange,
        starTargetRef,
        starBalance,
        todoCount: studentTodo,
        teacherClasses: teacherData.classes.map(c => c.classroom),
        toGradeCount: teacherData.toGrade,
    };

    // --- LOADING STATE ---
    // No timeout-triggered "connection trouble" fallback. If hydration is
    // slow we just keep showing the regular loading screen rather than
    // telling the user the app might be broken — most slow loads finish
    // fine and a doom prompt only causes panic-reloads.
    if (currentView !== 'signup' && (!isProgressLoaded || !isPlaygroundLoaded || !isQuizzesLoaded || isAuthLoading || (currentView === 'classroom' && currentLessonId && !currentLesson))) {

        return (
            <LoadingScreen
                status={{
                    auth: !isAuthLoading,
                    progress: isProgressLoaded,
                    playground: isPlaygroundLoaded,
                    quizzes: isQuizzesLoaded,
                    lesson: !((currentView === 'classroom' && currentLessonId && !currentLesson))
                }}
            />
        );
    }

    const isClassroom = currentView === 'classroom';
    const isPlayground = currentView === 'playground';
    const isPractice = currentView === 'practice';
    // Only the actual lesson IDE (a specific lesson selected) gets the optional sidebar.
    // The course catalog and course pages have no sidebar/hamburger at all.
    const isLessonIDE = isClassroom && !!currentLessonId;


    const activeSetCode = (isClassroom || isPractice) ? setCode : setPlaygroundEditorCode;
    const activeRunCode = (isClassroom || isPractice) ? handleRunCode : handleRunPlaygroundCode;
    const activeChatHistory = (isClassroom || isPractice) ? chatHistory : activePlaygroundFile?.chatHistory ?? [];
    const activeLesson = isClassroom ? currentLesson : null;

    let practiceLessonLike: Lesson | null = null;
    if (isPractice && activePracticeItem) {
        practiceLessonLike = {
            id: activePracticeItem.id,
            title: activePracticeItem.title,
            content: activePracticeItem.content || activePracticeItem.description,
            startingCode: activePracticeItem.startingCode || '',
            objective: activePracticeItem.objective || '',
            goal: activePracticeItem.description,
            quizQuestions: activePracticeItem.quizQuestions
        };
    }

    const activeContentItem = isClassroom ? activeLesson : practiceLessonLike;
    // The task a coding screen is about. On desktop it gets its own reading
    // column beside the editor so students read the task before they type.
    const briefLesson = isClassroom ? currentLesson : (isPractice ? practiceLessonLike : null);
    const showBriefColumn = !!briefLesson && !isMobile;

    // If what's open is assigned to this student, the editor shows its due date,
    // status and grade, and can hand the work in.
    const openAssignment = isClassroom
        ? classAssignments.assignmentFor('lesson', currentLesson?.id)
        : isPractice ? classAssignments.assignmentFor('practice', activePracticeItem?.id) : undefined;
    const openItemFinished = isClassroom
        ? !!currentLesson && completedLessons.has(currentLesson.id)
        : !!activePracticeItem && completedPracticeItems.has(activePracticeItem.id);
    const assignmentBar = openAssignment && (
        <AssignmentBar
            assignment={openAssignment}
            submission={classAssignments.submissions.get(openAssignment.id)}
            finished={openItemFinished}
            closed={isClosed(openAssignment, classAssignments.classroom)}
            onSubmit={() => classAssignments.submit(openAssignment, {
                code,
                // Only the last run of this item counts as its output.
                output: lastRunContextRef.current?.lessonId === (isClassroom ? currentLesson?.id : activePracticeItem?.id)
                    ? lastRunContextRef.current?.output ?? ''
                    : '',
                passed: openItemFinished,
            })}
        />
    );

    // Sidebar visibility logic for mobile vs desktop
    // Sidebar (with hamburger) only exists in the actual lesson IDE — never on catalog/course pages.
    const showSidebar = isLessonIDE && isNavOpen;

    const isQuizMode = (isClassroom && activeLesson?.type === 'quiz') || (isPractice && activePracticeItem?.type === 'quiz');
    const isLearnMode = isClassroom && activeLesson?.type === 'learn';
    const isClassroomQuiz = isClassroom && activeLesson?.type === 'quiz';

    const isPracticeQuiz = isPractice && activePracticeItem?.type === 'quiz';


    const showChatPanel = !isPracticeQuiz && !(isClassroom && !currentLessonId) && currentView !== 'home';



    const renderIdeView = () => (
        <main className="flex flex-col md:flex-row h-full w-full bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 overflow-hidden relative">
            {isResetModalOpen && (
                <ConfirmationModal
                    isOpen={isResetModalOpen}
                    onClose={() => setIsResetModalOpen(false)}
                    onConfirm={handleConfirmReset}
                    title={currentView === 'playground' ? "Clear Code?" : "Are you sure you want to reset?"}
                    message={currentView === 'playground' ? "Your current code will be cleared." : "Your code will be lost. This will also remove your star for this lesson."}
                />
            )}
            {/* The completion card already celebrates finishing a module. */}
            {completedModuleBannerInfo && !lessonComplete && (
                <ModuleCompletionBanner
                    moduleTitle={completedModuleBannerInfo.title}
                    onClose={() => setCompletedModuleBannerInfo(null)}
                />
            )}
            {showCompletionModal && <CompletionModal onClose={() => setShowCompletionModal(false)} />}

            {isFlowchartMode ? (
                <div className="flex-1 flex flex-col overflow-hidden">
                    <FlowchartBuilder 
                        onGenerateCode={handleFlowchartGenerate}
                        onClose={handleCloseFlowchart}
                    />
                </div>
            ) : (
                <>
                    {(isClassroom) && (
                        <>
                            {/* Mobile Navigation Overlay */}
                            {isMobile && isNavOpen && (
                                <div
                                    className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm md:hidden"
                                    onClick={() => setIsNavOpen(false)}
                                />
                            )}

                            <aside
                                style={{
                                    width: isMobile ? '80%' : (showSidebar ? `${panelSizes.nav}%` : 'auto'),
                                    maxWidth: isMobile ? '300px' : 'none',
                                    // Update height and top to match new header height (5rem/80px)
                                    height: isMobile ? 'calc(100% - 5rem)' : '100%',
                                    top: isMobile ? '5rem' : '0'
                                }}
                                className={`
            bg-gray-50 dark:bg-gray-900 flex flex-col 
            transition-all duration-300 ease-in-out border-r border-gray-200 dark:border-gray-800
            ${isMobile
                                    ? `fixed left-0 z-40 transform ${isNavOpen ? 'translate-x-0' : '-translate-x-full'}`
                                    : 'relative h-full flex-shrink-0'
                                }
            ${!showSidebar && !isMobile ? 'hidden' : ''}
        `}
                            >
                                <div className={`h-12 px-4 flex items-center justify-between flex-shrink-0 border-b border-gray-200 dark:border-gray-800`}>
                                    <div className="flex items-center gap-2">
                                        <HamburgerIcon onClick={() => setIsNavOpen(!isNavOpen)} isOpen={isNavOpen} />
                                        {showSidebar && (
                                            <h2 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider animate-fade-in">Curriculum</h2>
                                        )}
                                    </div>
                                </div>
                                {showSidebar && (
                                    <div className="flex-1 relative min-w-[200px] overflow-hidden flex flex-col">
                                        <div className="flex-1 overflow-y-auto">
                                            <NavigationPanel
                                                modules={courseModules}
                                                currentLessonId={currentLessonId || ''}
                                                onSelectLesson={handleSelectLesson}
                                                completedLessons={completedLessons}
                                            />
                                        </div>
                                    </div>
                                )}
                            </aside>
                        </>
                    )}

                    {showSidebar && !isMobile && <Resizer direction="horizontal" onMouseDown={(e) => handleMouseDown('nav', e)} />}

                    <div ref={centerColumnRef} className="flex-1 flex flex-col min-w-0 bg-white dark:bg-gray-900 transition-all duration-300 ease-in-out relative">
                        {isLessonIDE && currentLesson && (() => {
                            const module = modules.find(m => m.id === currentModuleId);
                            if (!module) return null;
                            const course = COURSES.find(c => c.id === selectedCourseId);
                            return (
                                <LessonTopBar
                                    courseTitle={course?.title ?? 'Courses'}
                                    courseHref={selectedCourseId ? `/courses/${selectedCourseId}` : '/lessons'}
                                    module={module}
                                    lessonId={currentLesson.id}
                                    completedLessons={completedLessons}
                                    hasPrevious={navigationState.hasPrevious}
                                    hasNext={navigationState.hasNext}
                                    onPrevious={handlePreviousLessonNav}
                                    onNext={handleNextLessonNav}
                                    onToggleOutline={() => setIsNavOpen(v => !v)}
                                    outlineOpen={isNavOpen}
                                />
                            );
                        })()}
                        {/* Curriculum Trigger (When Nav is hidden) - works on both mobile and desktop */}
                        {false && isLessonIDE && !isNavOpen && !showBriefColumn && isLearnMode && (
                            <button
                                onClick={() => setIsNavOpen(true)}
                                className="absolute top-2 left-0 z-20 bg-amber-500 text-[#1A1206] p-2 rounded-r-md shadow-lg opacity-90 hover:opacity-100 transition-opacity"
                                aria-label="Open Curriculum"
                                title="Open Curriculum"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                                </svg>
                            </button>
                        )}

                        {(isClassroom && !currentLessonId && !coursePageMatch) ? (
                            <CoursesCatalog
                                modules={modules}
                                completedLessons={completedLessons}
                                onSelectCourse={(courseId) => navigate(`/courses/${courseId}`)}
                                unlockedCourseIds={user?.unlockedCourseIds ?? null}
                                isTeacher={user?.role === 'teacher'}
                            />
                        ) : (isClassroom && !currentLessonId && coursePageMatch) ? (
                            <CoursePage
                                courseId={coursePageMatch.params.courseId!}
                                modules={modules}
                                completedLessons={completedLessons}
                                onBackToCatalog={() => navigate('/lessons')}
                                teacherId={user?.role === 'teacher' ? user.id : undefined}
                                unlockedCourseIds={user?.unlockedCourseIds ?? null}
                                isTeacher={user?.role === 'teacher'}
                                lockedModuleIds={classAssignments.lockedModuleIds}
                                assignments={classAssignments.assignments}
                                submissions={classAssignments.submissions}
                            />
                        ) : isLearnMode && activeLesson ? (
                            <ErrorBoundary resetKey={activeLesson.id}>
                            <LearnPanel
                                lesson={activeLesson}
                                onComplete={() => {
                                    if (!completedLessons.has(activeLesson.id)) {
                                        markLessonAsCompleted(activeLesson.id);
                                        if (user) {
                                            import('./services/starService').then(({ awardStarsForActivity }) => {
                                                awardStarsForActivity(user.id, 'lesson', activeLesson.id).then(result => {
                                                    if (result.awarded) {
                                                        setStarNotification({
                                                            amount: result.amount,
                                                            reason: `Completed ${activeLesson.title}`
                                                        });
                                                    }
                                                });
                                            });
                                        }
                                    }
                                    advanceToNextLesson();
                                }}
                                isCompleted={completedLessons.has(activeLesson.id)}
                                onPreviousLesson={handlePreviousLessonNav}
                                onNextLesson={handleNextLessonNav}
                                hasNextLesson={navigationState.hasNext}
                                runCount={sessionRunCount}
                                onBackToCourse={selectedCourseId ? () => navigate(`/courses/${selectedCourseId}`) : undefined}
                            />
                            </ErrorBoundary>
                        ) : isQuizMode && activeContentItem ? (
                            <div className="h-full flex flex-col">
                                {isPracticeQuiz && (
                                    <div className="h-14 flex-shrink-0 border-b border-gray-200 dark:border-gray-800 flex items-center px-4 bg-white dark:bg-gray-900 justify-between relative z-10">
                                        <button
                                            onClick={() => {
                                                setActivePracticeItem(null);
                                                navigate('/practice');
                                            }}
                                            className="flex items-center gap-2 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-gray-500 hover:text-cyan-600 dark:text-gray-400 dark:hover:text-cyan-400 transition-colors border border-transparent hover:border-gray-200 dark:hover:border-gray-700 rounded-md"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
                                            </svg>
                                            Back
                                        </button>
                                        <h2 className="font-bold text-gray-800 dark:text-gray-200 text-sm mr-4">{activeContentItem.title}</h2>
                                    </div>
                                )}
                                {assignmentBar}
                                <QuizPanel
                                    questions={activeContentItem.quizQuestions || []}
                                    onComplete={handleQuizComplete}
                                    onScored={openAssignment ? (correct, total) => {
                                        classAssignments.submit(openAssignment, {
                                            code: '',
                                            output: `Quiz: ${correct} of ${total} correct`,
                                            passed: correct === total,
                                        }).catch(err => console.error('[App] Quiz submit failed:', err));
                                    } : undefined}
                                    isCollapsed={panelsCollapsed.ide}
                                    onToggleCollapse={() => setPanelsCollapsed(prev => ({ ...prev, ide: !prev.ide }))}
                                    id={activeContentItem.id}
                                    title={activeContentItem.title}
                                />
                            </div>
                        ) : (
                            <div className="flex-1 flex min-h-0">
                            {showBriefColumn && briefLesson && (
                                <section
                                    aria-label="Task"
                                    className="w-[34%] min-w-[360px] max-w-[480px] flex-shrink-0 min-h-0 border-r border-gray-200 dark:border-gray-800"
                                >
                                    <ErrorBoundary resetKey={briefLesson.id}>
                                        <LessonSidePanel
                                            lesson={briefLesson}
                                            isCompleted={isClassroom ? completedLessons.has(briefLesson.id) : completedPracticeItems.has(briefLesson.id)}
                                            tab={sideTab}
                                            onTabChange={setSideTab}
                                            onAskForHint={handleGetHelp}
                                            hintDisabled={isChatLoading}
                                            tutor={
                                                <ChatPanel
                                                    messages={activeChatHistory}
                                                    onSendMessage={handleSendMessage}
                                                    isLoading={isChatLoading}
                                                    isCollapsed={false}
                                                    onToggleCollapse={() => setSideTab('instructions')}
                                                    onOpenFlowchart={handleOpenFlowchart}
                                                    onCreditsChange={setAiCreditsLeft}
                                                    optimisticCredits={aiCreditsLeft}
                                                />
                                            }
                                        />
                                    </ErrorBoundary>
                                </section>
                            )}
                            <div className="flex-1 flex flex-col min-w-0 relative">
                                {assignmentBar}
                                {lessonComplete && isClassroom && (
                                    <LessonCompleteCard
                                        info={lessonComplete}
                                        onNext={() => { setLessonComplete(null); setCompletedModuleBannerInfo(null); advanceToNextLesson(); }}
                                        onStay={() => { setLessonComplete(null); setCompletedModuleBannerInfo(null); }}
                                    />
                                )}
                                <div
                                    style={{ height: isMobile ? '55%' : (panelsCollapsed.ide ? 'auto' : `${panelSizes.ide}%`) }}
                                    className={`flex flex-col overflow-hidden transition-all duration-300 ease-in-out ${!panelsCollapsed.ide && panelsCollapsed.bottom ? 'flex-1' : 'flex-shrink-0'}`}
                                >
                                    <IdePanel
                                        code={activeCode}
                                        setCode={activeSetCode}
                                        onRunCode={activeRunCode}
                                        isLoading={isTerminalLoading}
                                        onResetCode={handleResetCode}
                                        onGetHelp={handleGetHelp}
                                        isCollapsed={panelsCollapsed.ide}
                                        onToggleCollapse={() => handleToggleCollapse('ide')}
                                        onExportCode={(isPlayground || isPractice) ? handleExportCode : undefined}
                                        onImportCode={(isPlayground || isPractice) ? handleImportCode : undefined}
                                        resetButtonLabel={isPlayground ? "Clear" : "Reset"}
                                        lintIssues={lintIssues}
                                        saveStatus={saveStatus}
                                        fileName={isPlayground ? activePlaygroundFile?.name : (isPractice ? activePracticeItem?.title : undefined)}
                                        onFileNameChange={isPlayground && activePlaygroundFileId ? (newName) => updateFile(activePlaygroundFileId, { name: newName }) : undefined}
                                        onBackToDashboard={isPlayground ? () => {
                                            setPlaygroundView('dashboard');
                                            navigate('/playground');
                                        } : isPractice ? () => {
                                            setActivePracticeItem(null);
                                            navigate('/practice');
                                        } : undefined}
                                        backButtonLabel={isPlayground ? "Files" : (isPractice ? "Back" : undefined)}
                                        enableAutocomplete={isPlayground && isPlaygroundAutocompleteEnabled}
                                        onToggleAutocomplete={isPlayground ? () => setIsPlaygroundAutocompleteEnabled(prev => !prev) : undefined}
                                    />
                                </div>

                                {!panelsCollapsed.ide && !panelsCollapsed.bottom && !isMobile && <Resizer direction="vertical" onMouseDown={(e) => handleMouseDown('ide', e)} />}

                                <div className={`flex flex-col min-h-0 transition-all duration-300 ease-in-out ${panelsCollapsed.bottom ? 'flex-shrink-0' : 'flex-1'}`}>
                                    <BottomPanel
                                        lesson={showBriefColumn ? null : briefLesson}
                                        isCompleted={currentView === 'classroom' && currentLesson ? completedLessons.has(currentLesson.id) : (currentView === 'practice' && activePracticeItem ? completedPracticeItems.has(activePracticeItem.id) : false)}
                                        terminalOutput={terminalOutput}
                                        isTerminalLoading={isTerminalLoading}
                                        isCollapsed={panelsCollapsed.bottom}
                                        onToggleCollapse={() => setPanelsCollapsed(prev => ({ ...prev, bottom: !prev.bottom }))}
                                        activeTab={activeBottomTab}
                                        onTabChange={setActiveBottomTab}
                                        showReference={!showBriefColumn}
                                        isWaitingForInput={isWaitingForInput}
                                        onInputSubmit={handleInputSubmit}
                                        onRequestHint={handleRequestHint}
                                        isHintLoading={isHintLoading}
                                        aiCreditsLeft={aiCreditsLeft}
                                    />
                                </div>
                            </div>
                            </div>
                        )}
                    </div>

                    {showChatPanel && !(showBriefColumn && !isQuizMode && !isLearnMode) && (
                        <>
                            {!panelsCollapsed.chat && !isMobile && <Resizer direction="horizontal" onMouseDown={(e) => handleMouseDown('chat', e)} />}

                            {/* Mobile Chat Overlay */}
                            {isMobile && !panelsCollapsed.chat && (
                                <div
                                    className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm md:hidden"
                                    onClick={() => handleToggleCollapse('chat')}
                                />
                            )}

                            {/* Mobile chat toggle: kept outside the drawer — a transformed parent
                        would carry this fixed button off-screen with it. */}
                            {isMobile && panelsCollapsed.chat && !isQuizMode && (
                                <button
                                    onClick={() => handleToggleCollapse('chat')}
                                    className="fixed bottom-20 right-4 z-20 bg-amber-500 text-[#1A1206] p-3 rounded-full shadow-lg hover:bg-amber-400 transition-colors"
                                    aria-label="Open AI Chat"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456Z" />
                                    </svg>
                                </button>
                            )}

                            <aside
                                style={{
                                    width: isMobile ? '85%' : (panelsCollapsed.chat ? 'auto' : `${panelSizes.chat}%`),
                                    maxWidth: isMobile ? '350px' : 'none',
                                    // Update height and top to match new header height (5rem/80px)
                                    height: isMobile ? 'calc(100% - 5rem)' : '100%',
                                    top: isMobile ? '5rem' : '0'
                                }}
                                className={`
            bg-gray-50 dark:bg-gray-900 flex flex-col 
            transition-all duration-300 ease-in-out border-l border-gray-200 dark:border-gray-800
            ${!panelsCollapsed.chat ? 'min-w-[250px]' : ''}
            ${isMobile
                                    ? `fixed right-0 z-40 transform ${!panelsCollapsed.chat ? 'translate-x-0' : 'translate-x-full'}`
                                    : 'relative h-full flex-shrink-0'
                                }
        `}
                            >
                                {isClassroomQuiz ? (
                                    <div className="absolute inset-0 bg-slate-900/10 backdrop-blur-[1px] flex items-center justify-center rounded-lg z-10">
                                        <div className="bg-slate-900/90 text-white text-xs font-bold px-3 py-1.5 rounded-full flex items-center gap-2 shadow-xl border border-slate-700">
                                            <Lock className="w-3 h-3 text-slate-400" />
                                            <span>Locked</span>
                                        </div>
                                    </div>
                                ) : (
                                    <ChatPanel
                                        messages={activeChatHistory}
                                        onSendMessage={handleSendMessage}
                                        isLoading={isChatLoading}
                                        isCollapsed={isMobile ? false : panelsCollapsed.chat}
                                        onToggleCollapse={() => handleToggleCollapse('chat')}
                                        onOpenFlowchart={handleOpenFlowchart}
                                        onCreditsChange={setAiCreditsLeft}
                                        optimisticCredits={aiCreditsLeft}
                                    />
                                )}
                            </aside>
                        </>
                    )}
                </>
            )}
        </main>
    );



    return (
        <>
            <Helmet titleTemplate="Code2Coder | %s" defaultTitle="Code2Coder: Learn Python with AI">
                <title>Code2Coder: Learn Python with AI</title>
                <meta name="description" content="Master Python programming with our free AI-powered coding tutor. Run Python instantly in your browser with Pyodide." />
                <meta name="theme-color" content={theme === 'dark' ? '#0e0e10' : '#ffffff'} />
            </Helmet>
            <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
            {practiceAssignTarget && user?.role === 'teacher' && (
                <AssignDialog
                    teacherId={user.id}
                    target={{ kind: 'practice', practiceItem: practiceAssignTarget }}
                    onClose={() => setPracticeAssignTarget(null)}
                    onAssigned={() => { /* nothing to refresh on this view */ }}
                />
            )}
            {user && !user.username && user.email && (
                <UsernameModal
                    isOpen={isUsernameModalOpen}
                    userId={user.id}
                    isNewUser={true}
                    onClose={() => setIsUsernameModalOpen(false)}
                    onSuccess={async () => {
                        setIsUsernameModalOpen(false);
                        await refreshUser();
                    }}
                />
            )}
            {/* One-time "Are you part of a school?" prompt for existing students.
                Shows only after they have a username (so it never stacks with the
                username modal), only for non-teachers without a school, and only
                until they answer it once (schoolPromptSeen). */}
            {user
                && user.username
                && user.role !== 'teacher'
                && !user.schoolId
                && !user.schoolJoinPending
                && !user.schoolPromptSeen
                && !schoolPromptDismissed
                && currentView !== 'signup'
                && (
                <SchoolPromptModal
                    user={user}
                    onDone={async () => {
                        setSchoolPromptDismissed(true);
                        await refreshUser();
                    }}
                />
            )}
            <div className={`h-screen flex flex-col bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 font-sans relative overflow-hidden ${location.pathname === '/' ? 'landing-warm' : ''}`}>
                {flyingStar && (
                    <FlyingStar
                        start={flyingStar.start}
                        end={flyingStar.end}
                        onComplete={() => {
                            setDisplayedStars(totalStars);
                            setFlyingStar(null);
                        }}
                    />
                )}

                {!useShell && currentView !== 'signup' && currentView !== 'mission' && (
                    <Header
                        currentView={currentView}
                        onNavigate={handleNavigate}
                        theme={theme}
                        setTheme={handleThemeChange}

                        starTargetRef={starTargetRef}
                        onOpenAuth={handleOpenAuth}
                        starBalance={starBalance}
                    />
                )}

                {/* Badge Notifications */}
                {newlyEarnedBadges.length > 0 && (
                    <BadgeNotification
                        badge={newlyEarnedBadges[0]}
                        onClose={() => {
                            clearNewBadges();
                        }}
                    />
                )}

                {/* Star Notifications */}
                {starNotification && (
                    <StarNotification
                        amount={starNotification.amount}
                        reason={starNotification.reason}
                        onClose={() => setStarNotification(null)}
                    />
                )}

                {/* Tutorial Overlay for first-time users. Hard guard: never render
                    over the signup flow, even if something flips showTutorial early.
                    (The tour itself only ever visits /dashboard + /lessons routes,
                    so this guard never clips a step mid-tour.) */}
                {showTutorial && currentView !== 'signup' && (
                    <TutorialOverlay
                        userId={user?.id}
                        onComplete={() => setShowTutorial(false)}
                        onSkip={() => setShowTutorial(false)}
                    />
                )}

                {useShell && <SearchPalette modules={modules} isTeacher={user?.role === 'teacher'} classes={teacherData.classes.map(c => c.classroom)} />}
                <div className="flex-1 flex min-h-0">
                {useShell && !inEditor && (
                    <div className="hidden md:flex">
                        <AppSidebar {...sidebarProps} collapsed={sidebarCollapsed} onToggleCollapsed={toggleSidebar} />
                    </div>
                )}
                {useShell && mobileNavOpen && (
                    <div className="md:hidden fixed inset-0 z-[60] flex" role="dialog" aria-modal="true" aria-label="Navigation">
                        <div className="absolute inset-0 bg-black/40" onClick={() => setMobileNavOpen(false)} />
                        <div className="relative h-full shadow-2xl">
                            <AppSidebar {...sidebarProps} collapsed={false} onToggleCollapsed={() => setMobileNavOpen(false)} onNavigated={() => setMobileNavOpen(false)} />
                        </div>
                    </div>
                )}
                <div className="flex-1 flex flex-col min-w-0">
                {useShell && (
                    <div className="md:hidden h-14 flex-shrink-0 flex items-center gap-3 px-3 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
                        <button onClick={() => setMobileNavOpen(true)} className="no-hover p-2.5 -ml-1 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800" aria-label="Open navigation">
                            <Menu className="w-6 h-6" />
                        </button>
                        <span className="font-bold text-lg text-gray-900 dark:text-white">Code2Coder</span>
                    </div>
                )}
                <div className="flex-1 flex overflow-hidden relative">
                    {(() => {
                        // School-focused product: all learning content is for
                        // signed-in users. Direct URL navigation to protected
                        // routes bounces to the landing page instead of leaking
                        // any UI. Public routes: /, /about, /signup.
                        const gate = (el: React.ReactElement): React.ReactElement =>
                            user ? el : <Navigate to="/" replace />;
                        return (
                    <Routes>
                        <Route path="/" element={
                            <div className="h-full w-full overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-gray-600">
                                <LandingPage
                                    signedIn={!!user}
                                    onStart={() => { if (user) handleNavigate('home'); else handleOpenAuth(); }}
                                    onSignIn={handleOpenAuth}
                                    onNavigate={handleNavigate}
                                />
                            </div>
                        } />

                        <Route path="/dashboard" element={gate(
                            <div className="h-full w-full overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-gray-600">
                                <HomePage
                                    modules={modules} // Pass loaded modules
                                    onNavigate={handleNavigate}
                                    onSelectLesson={handleSelectLesson}
                                    completedLessons={completedLessons}
                                    completedPracticeItems={completedPracticeItems}
                                    practiceItems={practiceItems}
                                    playgroundFiles={playgroundFiles}
                                    mostRecentPlaygroundFile={mostRecentPlaygroundFile}
                                    onPlaygroundResume={handlePlaygroundResume}
                                    assignments={classAssignments.assignments}
                                    submissions={classAssignments.submissions}
                                    teacherClasses={teacherData.classes}
                                    starBalance={starBalance}
                                    className={classAssignments.classroom?.className}
                                    currentStreak={currentStreak}
                                    dailyChallenges={dailyChallenges}
                                    onClaimChallengeReward={handleClaimChallengeReward}
                                />
                            </div>
                        )} />

                        <Route path="/certificate/:courseId" element={gate(<div className="h-full w-full overflow-y-auto"><CertificatePage modules={modules} completedLessons={completedLessons} /></div>)} />
                        <Route path="/privacy" element={<div className="h-full w-full overflow-y-auto"><PrivacyPage onNavigate={handleNavigate} /></div>} />
                        <Route path="/terms" element={<div className="h-full w-full overflow-y-auto"><TermsPage onNavigate={handleNavigate} /></div>} />
                        <Route path="/about" element={<AboutTeam onBack={() => handleNavigate('home')} />} />

                        {/* Public list of schools registered on Code2Coder.
                            Wrap in a full-width scroll container (same as / and
                            /dashboard) so the page's max-w-5xl mx-auto block can
                            actually center — without w-full the flex parent shrinks
                            it to content width and it sticks to the left. */}
                        <Route path="/schools" element={
                            <div className="h-full w-full overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-gray-600">
                                <SchoolsPage onBack={() => handleNavigate(user ? 'home' : 'mission')} />
                            </div>
                        } />

                        <Route path="/profile" element={gate(
                            <ProfilePage
                                stats={{ lessons: completedLessons.size, practice: completedPracticeItems.size }}
                                achievements={achievements}
                                onNavigate={handleNavigate}
                                theme={theme}
                                setTheme={handleThemeChange}
                                onAssistanceLevelChange={setAiAssistanceLevel}
                                netWorth={netWorth}
                                starBalance={starBalance}
                            />
                        )} />

                        <Route path="/marketplace" element={gate(<MarketplacePage onNavigate={handleNavigate} onOpenAuth={handleOpenAuth} starBalance={starBalance} />)} />

                        <Route path="/signup" element={<SignupPage />} />

                        <Route path="/leaderboard" element={gate(<LeaderboardPage />)} />


                        <Route path="/playground" element={gate(
                            <PlaygroundDashboard
                                files={playgroundFiles}
                                onNewFile={handlePlaygroundNew}
                                onOpenFile={handlePlaygroundOpen}
                                onDeleteFile={handlePlaygroundDelete}
                                onRenameFile={handlePlaygroundRename}
                                onImportFile={handleImportCode}
                                lastActiveFileId={mostRecentPlaygroundFile?.id}
                                onResume={handlePlaygroundResume}
                            />
                        )} />

                        <Route path="/practice" element={gate(
                            <PracticeDashboard
                                practiceItems={practiceItems}
                                onSelectItem={(item) => {
                                    if (!user) {
                                        handleOpenAuth();
                                        return;
                                    }
                                    setActivePracticeItem(item);
                                    navigate(`/practice/${item.type}/${item.id}`);
                                }}
                                completedItems={completedPracticeItems}
                                currentType={practiceCategory}
                                onSelectType={setPracticeCategory}
                                customItems={customQuizzes}
                                onAddCustomItem={addCustomQuiz}
                                activities={userActivities}
                                onNavigate={(path) => navigate(path)}
                                onAssignItem={user?.role === 'teacher' ? (item) => setPracticeAssignTarget(item) : undefined}
                            />
                        )} />

                        {/* IDE Views — lessons/curriculum live under /lessons */}
                        <Route path="/lessons/*" element={gate(renderIdeView())} />
                        <Route path="/courses/*" element={gate(renderIdeView())} />
                        <Route path="/playground/:fileId" element={gate(renderIdeView())} />
                        {/* Assignment-scoped practice route must be before the more general practice route */}
                        <Route path="/practice/assignment/:classId/:assignmentId" element={gate(renderIdeView())} />
                        <Route path="/practice/:category/:itemId" element={gate(renderIdeView())} />
                        <Route path="/reference" element={gate(<ReferencePanel />)} />
                        <Route path="/reference/:itemId" element={gate(<ReferencePanel />)} />

                        {/* Classroom hub — join/create a classroom, pick a role */}
                        {['/classroom', '/classroom/:tab'].map(path => (
                            <Route key={path} path={path} element={gate(
                                <ClassroomHub
                                    onNavigate={handleNavigate}
                                    completedLessons={completedLessons}
                                    completedPracticeItems={completedPracticeItems}
                                    assignments={classAssignments.assignments}
                                    submissions={classAssignments.submissions}
                                    onReloadAssignments={classAssignments.reload}
                                />
                            )} />
                        ))}

                        {/* Teacher dashboard — only shown to teachers */}
                        {['/teacher', '/teacher/:classId/:tab?/:sub?'].map(path => (
                            <Route key={path} path={path} element={
                                user?.role === 'teacher'
                                    ? <TeacherDashboard modules={modules} />
                                    : <Navigate to="/" replace />
                            } />
                        ))}

                        <Route path="/grading" element={
                            user?.role === 'teacher'
                                ? <GradingQueue classes={teacherData.classes} loaded={teacherData.loaded} />
                                : <Navigate to="/" replace />
                        } />
                        <Route path="/calendar" element={gate(
                            <CalendarPage
                                isTeacher={user?.role === 'teacher'}
                                entries={user?.role === 'teacher'
                                    ? teacherData.classes.flatMap(c => c.assignments.map(assignment => ({ assignment, classroom: c.classroom })))
                                    : classAssignments.assignments.map(assignment => ({
                                        assignment,
                                        done: (() => { const sub = classAssignments.submissions.get(assignment.id); return !!sub && sub.submittedAt > 0; })()
                                            || isAssignmentDone(assignment, completedLessons, completedPracticeItems),
                                    }))}
                            />
                        )} />

                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                        );
                    })()}
                </div>
                </div>
                </div>
            </div>
        </>
    );
};
export default App;
