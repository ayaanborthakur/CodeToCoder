import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * The rotating headline word from "Animated hero" by Tommy Jepsen on 21st.dev
 * (https://21st.dev/@tommyjepsen/components/animated-hero), pulled out so it
 * can sit inside any sentence. Reduced-motion users see the first word only.
 */
export const RotatingWord: React.FC<{ words: string[]; className?: string; interval?: number }> = ({ words, className = '', interval = 2200 }) => {
    const [index, setIndex] = useState(0);
    const reduceMotion = useReducedMotion();

    useEffect(() => {
        if (reduceMotion) return;
        const id = window.setTimeout(() => setIndex(i => (i + 1) % words.length), interval);
        return () => window.clearTimeout(id);
    }, [index, words.length, interval, reduceMotion]);

    // The widest word reserves the space, so the line never shifts.
    const widest = words.reduce((a, b) => (b.length > a.length ? b : a), '');

    return (
        <>
        <span className="sr-only">{words[0]}</span>
        <span aria-hidden="true" className={`relative inline-flex justify-center overflow-hidden align-bottom pb-[0.12em] ${className}`}>
            <span className="invisible">{widest}</span>
            {words.map((word, i) => (
                <motion.span
                    key={word}
                    className="absolute"
                    initial={{ opacity: 0, y: '-100%' }}
                    transition={{ type: 'spring', stiffness: 50 }}
                    animate={index === i ? { y: 0, opacity: 1 } : { y: index > i ? '-150%' : '150%', opacity: 0 }}
                >
                    {word}
                </motion.span>
            ))}
        </span>
        </>
    );
};
