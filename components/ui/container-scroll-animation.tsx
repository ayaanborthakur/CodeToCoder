import React, { useEffect, useRef, useState } from 'react';
import { motion, MotionValue, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';

/**
 * Adapted from "Container Scroll Animation" by Manu Arora on 21st.dev
 * (https://21st.dev/@manuarora700/components/container-scroll-animation).
 *
 * The card starts tilted back and settles flat as the page scrolls. Changes
 * from the original: it follows the app's own scroll container instead of the
 * window, it stays still for people who ask for reduced motion, and the frame
 * uses this site's colors.
 */
export const ContainerScroll: React.FC<{
    titleComponent: React.ReactNode;
    children: React.ReactNode;
    /** The element that scrolls. Defaults to the nearest scrolling ancestor. */
    scrollContainer?: React.RefObject<HTMLElement>;
}> = ({ titleComponent, children, scrollContainer }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const scrollYProgress = useMotionValue(0);
    const [isMobile, setIsMobile] = useState(false);
    const reduceMotion = useReducedMotion();

    // Progress runs from 0 when the section's top meets the top of the
    // scroll area to 1 when its bottom meets the bottom. The landing page
    // scrolls inside a div, not the window, so listen to that element.
    useEffect(() => {
        const target = containerRef.current;
        if (!target) return;
        let scroller: HTMLElement | null = scrollContainer?.current ?? target.parentElement;
        while (!scrollContainer && scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
        const source: HTMLElement | Window = scroller ?? window;
        const update = () => {
            const viewTop = scroller ? scroller.getBoundingClientRect().top : 0;
            const viewHeight = scroller ? scroller.clientHeight : window.innerHeight;
            const rect = target.getBoundingClientRect();
            const range = rect.height - viewHeight;
            const p = range > 0 ? (viewTop - rect.top) / range : 0;
            scrollYProgress.set(Math.min(1, Math.max(0, p)));
        };
        update();
        source.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        return () => {
            source.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
        };
    }, [scrollContainer, scrollYProgress]);

    useEffect(() => {
        const check = () => setIsMobile(window.innerWidth <= 768);
        check();
        window.addEventListener('resize', check);
        return () => window.removeEventListener('resize', check);
    }, []);

    // Phones get a flat card: the title wraps too tall to leave room for the tilt.
    const still = !!reduceMotion || isMobile;
    const rotate = useTransform(scrollYProgress, [0, 0.6], still ? [0, 0] : [20, 0]);
    const scale = useTransform(scrollYProgress, [0, 0.6], still ? [1, 1] : [1.04, 1]);
    const translate = useTransform(scrollYProgress, [0, 0.6], still ? [0, 0] : [0, -80]);

    return (
        <div ref={containerRef} className="relative flex items-start justify-center pb-16 md:pb-0 md:h-[74rem] px-3 md:px-12">
            <div className="w-full pt-14 md:pt-20" style={{ perspective: '1000px' }}>
                <motion.div style={{ translateY: translate }} className="max-w-4xl mx-auto text-center">
                    {titleComponent}
                </motion.div>
                <Card rotate={rotate} scale={scale}>{children}</Card>
            </div>
        </div>
    );
};

const Card: React.FC<{ rotate: MotionValue<number>; scale: MotionValue<number>; children: React.ReactNode }> = ({ rotate, scale, children }) => (
    <motion.div
        style={{
            rotateX: rotate,
            scale,
            boxShadow: '0 0 #0000004d, 0 9px 20px #0000004a, 0 37px 37px #00000042, 0 84px 50px #00000026, 0 149px 60px #0000000a, 0 233px 65px #00000003',
        }}
        className="max-w-5xl mt-10 md:mt-14 mx-auto h-[28rem] md:h-[38rem] w-full border-4 border-stone-400 dark:border-gray-500 p-2 md:p-4 bg-stone-800 dark:bg-gray-800 rounded-[28px]"
    >
        <div className="h-full w-full overflow-hidden rounded-2xl bg-white dark:bg-gray-900">{children}</div>
    </motion.div>
);
