import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { RegisterSchoolForm } from './RegisterSchoolDialog';
import { ViewState } from './Header';
import { SiteFooter } from './MissionPage';

interface LandingPageProps {
    signedIn: boolean;
    /** Start learning: the class page when signed in, else sign up. */
    onStart: () => void;
    onSignIn: () => void;
    onNavigate: (view: ViewState) => void;
}

const scrollToSection = (id: string) =>
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

const TOPICS = ['print()', 'variables', 'input()', 'if / elif / else', 'while', 'for i in range()', 'functions', 'return', 'lists', 'dictionaries', 'strings', 'debugging', 'files', 'classes'];

const Ln: React.FC<{ n: number }> = ({ n }) => (
    <span className="inline-block w-12 pr-5 text-right text-zinc-600 select-none">{n}</span>
);

/** A typed-out line: width in ch, so the monospace text reveals letter by letter. */
const Typed: React.FC<{ ch: number; delay: number; children: React.ReactNode }> = ({ ch, delay, children }) => (
    <span className="lp-type" style={{ width: `${ch}ch`, animationDelay: `${delay}s`, animationTimingFunction: `steps(${ch})` }}>{children}</span>
);

const Str: React.FC<{ children: React.ReactNode }> = ({ children }) => <span className="text-[#9FCB98]">{children}</span>;
const Num: React.FC<{ children: React.ReactNode }> = ({ children }) => <span className="text-[#FDBA74]">{children}</span>;
const Kw: React.FC<{ children: React.ReactNode }> = ({ children }) => <span className="text-[#E5C07B]">{children}</span>;

const STUDENTS: [string, string, number, boolean][] = [
    ['Maya Chen', 'Loops · lesson 5', 72, false],
    ['Jonah Ortiz', 'Loops · lesson 3', 55, false],
    ['Priya Nair', 'Stuck on lesson 2 · 3 tries', 38, true],
    ['Sam Lee', 'Conditionals · quiz', 30, false],
];

export const LandingPage: React.FC<LandingPageProps> = ({ signedIn, onStart, onSignIn, onNavigate }) => {
    const [teacherTab, setTeacherTab] = useState<'class' | 'grading'>('class');
    const [showRegister, setShowRegister] = useState(false);

    // Links like /#teachers from other pages.
    useEffect(() => {
        const go = () => {
            const id = window.location.hash.slice(1);
            if (id === 'register-school') setShowRegister(true);
            if (id) window.setTimeout(() => scrollToSection(id), 50);
        };
        go();
        window.addEventListener('hashchange', go);
        return () => window.removeEventListener('hashchange', go);
    }, []);

    const primary = 'no-hover inline-flex items-center h-11 px-5 rounded-md bg-amber-500 hover:bg-amber-400 text-[#1A1206] font-semibold';
    const secondary = 'no-hover inline-flex items-center h-11 px-5 rounded-md border border-zinc-700 hover:border-zinc-500 text-zinc-100 font-medium';
    const h2 = 'font-mono text-[2.125rem] leading-tight font-medium tracking-[-0.04em] text-zinc-50';

    return (
        <div className="min-h-full bg-[#0E0E10] text-zinc-100 font-sans antialiased overflow-x-clip">
            <Helmet>
                <title>Code2Coder: learn Python by writing it</title>
                <meta name="description" content="A free Python course in a real browser editor, with a tutor that asks questions instead of handing over answers, and classroom tools for teachers." />
                <meta property="og:title" content="Code2Coder: learn Python by writing it" />
                <meta property="og:description" content="A free Python course in a real browser editor, with a tutor and teacher tools." />
                <meta property="og:type" content="website" />
                <link rel="canonical" href="https://code2coder.org" />
            </Helmet>

            <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#0E0E10]/90 backdrop-blur">
                <div className="max-w-6xl mx-auto px-6 h-16 flex items-center gap-7">
                    <Link to="/" className="no-hover font-semibold text-[1.0625rem] text-zinc-50">code2coder</Link>
                    <nav aria-label="Main" className="hidden sm:flex gap-6 flex-1 text-sm">
                        <button onClick={() => scrollToSection('tour')} className="no-hover text-zinc-400 hover:text-zinc-100">How it works</button>
                        <button onClick={() => scrollToSection('teachers')} className="no-hover text-zinc-400 hover:text-zinc-100">For teachers</button>
                        <button onClick={() => onNavigate('about')} className="no-hover text-zinc-400 hover:text-zinc-100">About us</button>
                    </nav>
                    <div className="flex-1 sm:hidden" />
                    {signedIn ? (
                        <Link to="/dashboard" className="no-hover inline-flex items-center h-9 px-4 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 text-sm font-semibold">Open app</Link>
                    ) : (
                        <>
                            <button onClick={onSignIn} className="no-hover text-sm text-zinc-100">Sign in</button>
                            <button onClick={onStart} className="no-hover inline-flex items-center h-9 px-4 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 text-sm font-semibold">Start coding</button>
                        </>
                    )}
                </div>
            </header>

            {/* Hero: the editor types a program, runs it, then the tutor replies. */}
            <section className="max-w-6xl mx-auto px-6 pt-20 pb-16 md:pt-24 md:pb-20 flex flex-wrap gap-14 items-center">
                <div className="flex-[1_1_460px] min-w-0">
                    <p className="lp-rise font-mono text-[0.8125rem] text-zinc-400">Free Python course · runs in the browser</p>
                    <h1 className="lp-rise mt-4 font-mono text-5xl md:text-[3.375rem] leading-[1.05] font-medium tracking-[-0.05em] text-zinc-50" style={{ animationDelay: '.08s' }}>
                        Learn Python<br />by writing it.
                    </h1>
                    <p className="lp-rise mt-5 max-w-md text-lg text-zinc-400" style={{ animationDelay: '.16s' }}>
                        A free course in a real editor, with a tutor that won&apos;t just hand you the answer. Runs on any Chromebook.
                    </p>
                    <div className="lp-rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: '.24s' }}>
                        <button onClick={onStart} className={primary}>Start lesson 1</button>
                        <button onClick={() => scrollToSection('teachers')} className={secondary}>Set up a class</button>
                    </div>
                </div>

                <figure className="lp-rise flex-[1_1_480px] min-w-0 m-0 rounded-[10px] border border-zinc-800 bg-[#0B0B0D] overflow-hidden" style={{ animationDelay: '.2s' }} aria-label="A short program being typed, run, and answered by the tutor">
                    <div className="flex items-center h-10 border-b border-zinc-800/70 font-mono text-[0.8125rem]">
                        <span className="h-full flex items-center px-4 border-r border-zinc-800/70 bg-[#0E0E10] shadow-[inset_0_2px_0_#F59E0B]">liftoff.py</span>
                        <span className="flex-1" />
                        <span className="lp-show mr-3 px-3 py-0.5 rounded bg-amber-500 text-[#1A1206] font-sans text-xs font-semibold" style={{ animationDelay: '5.2s' }}>Running</span>
                    </div>
                    <pre className="m-0 py-4 font-mono text-[0.9375rem] leading-[1.85] text-zinc-200 min-h-[13rem] overflow-x-auto">
                        <Ln n={1} /><Typed ch={27} delay={0.6}>name = input(<Str>&quot;Your name: &quot;</Str>)</Typed>{'\n'}
                        <Ln n={2} /><Typed ch={9} delay={1.5}>count = <Num>3</Num></Typed>{'\n'}
                        <Ln n={3} /><Typed ch={16} delay={2.2}><Kw>while</Kw> count &gt; <Num>0</Num>:</Typed>{'\n'}
                        <Ln n={4} /><Typed ch={16} delay={3}>{'    '}print(count)</Typed>{'\n'}
                        <Ln n={5} /><Typed ch={14} delay={3.8}>{'    '}count -= <Num>1</Num></Typed>{'\n'}
                        <Ln n={6} /><Typed ch={23} delay={4.5}>print(<Str>&quot;Liftoff,&quot;</Str>, name)</Typed><span className="lp-cursor inline-block w-2 h-[1.1rem] ml-0.5 align-[-3px] bg-amber-500" />
                    </pre>
                    <div className="border-t border-zinc-800/70 flex flex-wrap">
                        <pre className="flex-[1_1_200px] m-0 px-4 py-3 font-mono text-[0.8125rem] leading-[1.75] text-zinc-400">
                            <span className="lp-show block text-zinc-600" style={{ animationDelay: '5.4s' }}>$ python liftoff.py</span>
                            <span className="lp-show block" style={{ animationDelay: '5.7s' }}>Your name: Maya</span>
                            <span className="lp-show block" style={{ animationDelay: '6s' }}>3</span>
                            <span className="lp-show block" style={{ animationDelay: '6.2s' }}>2</span>
                            <span className="lp-show block" style={{ animationDelay: '6.4s' }}>1</span>
                            <span className="lp-show block text-zinc-100" style={{ animationDelay: '6.6s' }}>Liftoff, Maya</span>
                        </pre>
                        <div className="lp-rise flex-[1_1_220px] px-4 py-3 border-l border-zinc-800/70 text-sm" style={{ animationDelay: '7.2s' }}>
                            <p className="m-0 mb-1 font-mono text-xs text-zinc-500">Tutor</p>
                            <p className="m-0 text-zinc-300">It works. What happens if you delete line 5?</p>
                        </div>
                    </div>
                </figure>
            </section>

            <div aria-hidden="true" className="border-y border-zinc-800/70 py-4 overflow-hidden">
                <div className="lp-marquee flex gap-12 w-max font-mono text-sm text-zinc-600 whitespace-nowrap">
                    {[...TOPICS, ...TOPICS].map((t, i) => <span key={i}>{t}</span>)}
                </div>
            </div>

            {/* Tour: the lesson screen stays put while three steps scroll past. */}
            <section id="tour" aria-labelledby="tour-h" className="scroll-mt-16 lp-tour">
                <div className="max-w-6xl mx-auto px-6 pt-24 pb-10 flex flex-wrap gap-16">
                    <div className="flex-[1.2_1_520px] min-w-0">
                        <div className="sticky top-24 rounded-[10px] border border-zinc-800 bg-[#0B0B0D] overflow-hidden" aria-hidden="true">
                            <div className="flex items-center gap-2.5 h-9 px-3.5 border-b border-zinc-800/70 font-mono text-xs text-zinc-500">
                                Loops / while loops<span className="flex-1" />
                                <span className="lp-t2 px-2.5 py-px rounded bg-amber-500 text-[#1A1206]">Run</span>
                            </div>
                            <div className="flex h-[23.75rem]">
                                <div className="basis-[42%] shrink-0 relative p-4 border-r border-zinc-800/70">
                                    <p className="m-0 font-mono text-xs text-zinc-500">03 / 05</p>
                                    <p className="mt-1 mb-2.5 text-xl font-semibold text-zinc-100">Write a countdown</p>
                                    <p className="m-0 text-[0.8125rem] leading-relaxed text-zinc-400">Start count at 3. While it&apos;s above 0, print it and lower it by one. Then print Liftoff!</p>
                                    <div className="lp-t3 absolute left-3.5 right-3.5 bottom-3.5 border-t border-zinc-800 pt-2.5 text-[0.8125rem]">
                                        <p className="m-0 mb-0.5 font-mono text-xs text-zinc-500">Tutor</p>
                                        <p className="m-0 text-zinc-300">When count reaches 0, is 0 &gt; 0 true?</p>
                                    </div>
                                    <span className="lp-r1 absolute inset-x-2 top-2 bottom-[6.875rem] border border-amber-500 rounded-md opacity-0" />
                                </div>
                                <div className="flex-1 flex flex-col relative">
                                    <pre className="flex-1 m-0 p-4 font-mono text-[0.8125rem] leading-[1.8] text-zinc-200">count = <Num>3</Num>{'\n'}<Kw>while</Kw> count &gt; <Num>0</Num>:{'\n'}{'    '}print(count){'\n'}{'    '}count -= <Num>1</Num>{'\n'}print(<Str>&quot;Liftoff!&quot;</Str>)</pre>
                                    <pre className="lp-t2 basis-[7.5rem] shrink-0 m-0 px-4 py-2.5 border-t border-zinc-800/70 font-mono text-xs leading-[1.7] text-zinc-400">3{'\n'}2{'\n'}1{'\n'}Liftoff!</pre>
                                    <span className="lp-r2 absolute inset-2 border border-amber-500 rounded-md opacity-0" />
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="flex-[1_1_320px] min-w-0">
                        <h2 id="tour-h" className={h2}>Inside a lesson</h2>
                        <div className="lp-s1 min-h-[30rem] pt-16">
                            <p className="m-0 font-mono text-xs text-amber-500">Read</p>
                            <p className="mt-2 text-[1.0625rem] text-zinc-300 max-w-sm">A short idea and a clear task, next to the editor.</p>
                        </div>
                        <div className="lp-s2 min-h-[30rem]">
                            <p className="m-0 font-mono text-xs text-amber-500">Write and run</p>
                            <p className="mt-2 text-[1.0625rem] text-zinc-300 max-w-sm">Real Python, run in the browser. Output shows up instantly.</p>
                        </div>
                        <div className="lp-s3 min-h-[30rem]">
                            <p className="m-0 font-mono text-xs text-amber-500">Ask</p>
                            <p className="mt-2 text-[1.0625rem] text-zinc-300 max-w-sm">The tutor points at the line and asks a question back.</p>
                        </div>
                    </div>
                </div>
            </section>

            <section id="teachers" className="lp-reveal scroll-mt-16 border-t border-zinc-800/70 bg-[#0B0B0D]">
                <div className="max-w-6xl mx-auto px-6 py-24 flex flex-wrap gap-16 items-center">
                    <div className="flex-[1_1_340px]">
                        <h2 className={h2}>For teachers who aren&apos;t CS teachers.</h2>
                        <p className="mt-3.5 mb-6 text-zinc-400 max-w-sm">Make a class, assign lessons, and see who&apos;s stuck. Code is checked for you.</p>
                        <div role="tablist" aria-label="Teacher view" className="inline-flex p-[3px] border border-zinc-800 rounded-lg gap-0.5">
                            {([['class', 'Class view'], ['grading', 'Grading']] as const).map(([id, label]) => (
                                <button key={id} role="tab" aria-selected={teacherTab === id} onClick={() => setTeacherTab(id)}
                                    className={`no-hover h-8 px-3.5 rounded-md text-[0.8125rem] font-medium ${teacherTab === id ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-100'}`}>
                                    {label}
                                </button>
                            ))}
                        </div>
                        <p className="mt-6 text-sm">
                            <button onClick={() => { setShowRegister(v => !v); window.setTimeout(() => scrollToSection('register-school'), 50); }} className="no-hover text-amber-400 hover:text-amber-300">
                                {showRegister ? 'Hide the school form' : 'Register your school'}
                            </button>
                        </p>
                    </div>
                    <div className="flex-[1.3_1_500px] min-w-0 border border-zinc-800 rounded-[10px] bg-[#131316] overflow-hidden" role="tabpanel">
                        {teacherTab === 'class' ? (
                            <>
                                <div className="flex justify-between px-4 py-3.5 border-b border-zinc-800 text-sm">
                                    <span className="font-semibold">Period 3 · Intro to Python</span>
                                    <span className="font-mono text-zinc-400">code K7Q-2PM</span>
                                </div>
                                <table className="w-full border-collapse text-sm">
                                    <tbody>
                                        {STUDENTS.map(([name, where, pct, stuck], i) => (
                                            <tr key={name} className={i < STUDENTS.length - 1 ? 'border-b border-zinc-800/70' : ''}>
                                                <td className="px-4 py-3">{name}</td>
                                                <td className={stuck ? 'text-amber-400' : 'text-zinc-400'}>{where}</td>
                                                <td className="px-4 w-40">
                                                    <div className="h-1 rounded-full bg-zinc-800">
                                                        <div className={`lp-bar h-1 rounded-full ${stuck ? 'bg-amber-500' : 'bg-zinc-100'}`} style={{ width: `${pct}%`, animationDelay: `${i * 0.1}s` }} />
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </>
                        ) : (
                            <>
                                <div className="flex justify-between px-4 py-3.5 border-b border-zinc-800 text-sm">
                                    <span className="font-semibold">Countdown timer project</span>
                                    <span className="text-zinc-400">3 to grade</span>
                                </div>
                                <table className="w-full border-collapse text-sm">
                                    <tbody>
                                        {([['Maya Chen', '4/4'], ['Jonah Ortiz', '3/4'], ['Sam Lee', '4/4']] as const).map(([name, checks], i) => (
                                            <tr key={name} className={i < 2 ? 'border-b border-zinc-800/70' : ''}>
                                                <td className="px-4 py-3">{name}</td>
                                                <td className="text-zinc-400">Checks {checks}</td>
                                                <td className="px-4 text-right text-amber-400">Grade</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </>
                        )}
                    </div>
                </div>
                {showRegister && (
                    <div id="register-school" className="scroll-mt-20 max-w-2xl mx-auto px-6 pb-24">
                        <RegisterSchoolForm compact />
                    </div>
                )}
            </section>

            <section className="border-t border-zinc-800/70">
                <div className="lp-reveal max-w-6xl mx-auto px-6 py-28 text-center">
                    <h2 className="font-mono text-4xl md:text-[2.75rem] leading-tight font-medium tracking-[-0.03em] text-zinc-50">print(&quot;Hello, world&quot;)</h2>
                    <p className="mt-4 mb-7 text-zinc-400">Lesson 1 takes five minutes.</p>
                    <button onClick={onStart} className={primary}>Start lesson 1</button>
                </div>
            </section>

            <SiteFooter onNavigate={onNavigate} />
        </div>
    );
};
