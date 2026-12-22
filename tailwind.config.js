/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./index.tsx",
        "./components/**/*.{js,ts,jsx,tsx}",
        "./data/**/*.{js,ts}",
        "./App.tsx",
    ],
    safelist: [
        // AnimatedCodeBlock syntax highlighting classes
        'text-purple-500',
        'text-purple-400',
        'text-green-500',
        'text-green-400',
        'text-green-600',
        'text-gray-400',
        'text-gray-500',
        'text-orange-500',
        'text-orange-400',
        'text-cyan-600',
        'text-cyan-400',
        'italic',
        'dark:text-purple-400',
        'dark:text-green-400',
        'dark:text-gray-500',
        'dark:text-orange-400',
        'dark:text-cyan-400',
    ],
    darkMode: 'class',
    theme: {
        extend: {
            borderRadius: {
                DEFAULT: '6px',
                sm: '4px',
                md: '6px',
                lg: '8px',
                xl: '10px',
                '2xl': '12px',
                '3xl': '14px',
            },
            // Workbench palette: neutral zinc greys and one green accent. The
            // old cyan/blue/purple accents all map onto the green scale so
            // every screen picks up the new look without touching each class.
            colors: {
                gray: { 50: '#fafafa', 100: '#f4f4f5', 200: '#e4e4e7', 300: '#d4d4d8', 400: '#a1a1aa', 500: '#71717a', 600: '#52525b', 700: '#2e2e34', 800: '#1d1d21', 900: '#131316', 950: '#0e0e10' },
                slate: { 50: '#fafafa', 100: '#f4f4f5', 200: '#e4e4e7', 300: '#d4d4d8', 400: '#a1a1aa', 500: '#71717a', 600: '#52525b', 700: '#2e2e34', 800: '#1d1d21', 900: '#131316', 950: '#0e0e10' },
                cyan: { 50: '#f0fdf4', 100: '#dcfce7', 200: '#bbf7d0', 300: '#86efac', 400: '#4ade80', 500: '#16a34a', 600: '#15803d', 700: '#166534', 800: '#14532d', 900: '#0f3d22', 950: '#052e16' },
                sky: { 50: '#f0fdf4', 100: '#dcfce7', 200: '#bbf7d0', 300: '#86efac', 400: '#4ade80', 500: '#16a34a', 600: '#15803d', 700: '#166534', 800: '#14532d', 900: '#0f3d22', 950: '#052e16' },
                blue: { 50: '#f0fdf4', 100: '#dcfce7', 200: '#bbf7d0', 300: '#86efac', 400: '#4ade80', 500: '#16a34a', 600: '#15803d', 700: '#166534', 800: '#14532d', 900: '#0f3d22', 950: '#052e16' },
                indigo: { 50: '#f0fdf4', 100: '#dcfce7', 200: '#bbf7d0', 300: '#86efac', 400: '#4ade80', 500: '#16a34a', 600: '#15803d', 700: '#166534', 800: '#14532d', 900: '#0f3d22', 950: '#052e16' },
                purple: { 50: '#f0fdf4', 100: '#dcfce7', 200: '#bbf7d0', 300: '#86efac', 400: '#4ade80', 500: '#16a34a', 600: '#15803d', 700: '#166534', 800: '#14532d', 900: '#0f3d22', 950: '#052e16' },
                // Editor palette (see index.css): text-syn-blue etc.
                syn: { blue: 'var(--syn-blue)', purple: 'var(--syn-purple)', orange: 'var(--syn-orange)', cyan: 'var(--syn-cyan)', red: 'var(--syn-red)', yellow: 'var(--syn-yellow)' },
                background: 'var(--background)',
                surface: 'var(--surface)',
                'surface-highlight': 'var(--surface-highlight)',
                'text-primary': 'var(--text-primary)',
                'text-secondary': 'var(--text-secondary)',
                'border-default': 'var(--border-default)',
            },
            // Small sizes are nudged up so labels and body copy stay readable;
            // with the 18px root, xs ≈ 14.6px and sm ≈ 16.9px.
            fontSize: {
                xs: ['0.8125rem', { lineHeight: '1.25rem' }],
                sm: ['0.9375rem', { lineHeight: '1.5rem' }],
            },
            fontFamily: {
                sans: ['"Hanken Grotesk"', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif'],
                display: ['"Azeret Mono"', 'ui-monospace', 'monospace'],
                mono: ['"Azeret Mono"', '"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', '"Liberation Mono"', '"Courier New"', 'monospace'],
            },
            animation: {
                'slide-up': 'slideUp 0.4s ease-out forwards',
                'fade-in': 'fadeIn 0.4s ease-out forwards',
            },
        },
    },
    plugins: [],
}
