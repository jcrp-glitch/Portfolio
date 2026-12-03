/**
 * Tailwind configuration: monochrome design system.
 *
 * Semantic colours come from CSS variables (see src/styles/input.css), in a token
 * format shared by the public site and admin. The portfolio uses one theme-aware accent.
 *
 * TYPE SCALE (one source of truth for the font hierarchy)
 *   text-display  hero name (h1 on the public site)
 *   text-section  section titles (h2)
 *   text-subhead  large secondary line under the hero name
 *   text-title    card / item titles (h3)
 *   text-lead     intro paragraphs
 *   text-base     body copy (default)
 *   text-sm       secondary text, form labels
 *   text-overline small uppercase labels (eyebrows, badges)
 */
const token = (name) => `hsl(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./views/**/*.ejs', './public/js/**/*.js', './src/utils/icons.js'],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: '1rem', sm: '1.5rem', lg: '2rem' },
      screens: { sm: '640px', md: '768px', lg: '1024px', xl: '1200px' },
    },
    extend: {
      colors: {
        border: token('border'),
        input: token('input'),
        ring: token('ring'),
        background: token('background'),
        foreground: token('foreground'),
        primary: { DEFAULT: token('primary'), foreground: token('primary-foreground') },
        secondary: { DEFAULT: token('secondary'), foreground: token('secondary-foreground') },
        muted: { DEFAULT: token('muted'), foreground: token('muted-foreground') },
        accent: { DEFAULT: token('accent'), foreground: token('accent-foreground') },
        card: { DEFAULT: token('card'), foreground: token('card-foreground') },
      },
      fontFamily: {
        sans: ['"Montserrat Variable"', 'Montserrat', 'ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'Arial', 'sans-serif'],
        mono: ['ui-monospace', '"SF Mono"', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        display: ['clamp(2.8rem, 1.6rem + 5.8vw, 5.8rem)', { lineHeight: '0.96', letterSpacing: '0.02em', fontWeight: '400' }],
        section: ['clamp(2rem, 1.45rem + 2.3vw, 3.4rem)', { lineHeight: '0.98', letterSpacing: '0.025em', fontWeight: '400' }],
        subhead: ['clamp(1rem, 0.92rem + 0.55vw, 1.35rem)', { lineHeight: '1.4', letterSpacing: '0', fontWeight: '400' }],
        title: ['clamp(1rem, 0.95rem + 0.35vw, 1.25rem)', { lineHeight: '1.35', letterSpacing: '0', fontWeight: '600' }],
        lead: ['clamp(0.95rem, 0.9rem + 0.35vw, 1.125rem)', { lineHeight: '1.7', letterSpacing: '0' }],
        overline: ['clamp(0.6875rem, 0.66rem + 0.1vw, 0.75rem)', { lineHeight: '1.25', letterSpacing: '0.14em', fontWeight: '500' }],
      },
      maxWidth: { prose: '65ch' },
      borderRadius: { lg: 'var(--radius)', md: 'calc(var(--radius) - 2px)', sm: 'calc(var(--radius) - 4px)' },
      transitionTimingFunction: { out: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      keyframes: {
        marquee: { to: { transform: 'translateX(-50%)' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-14px)' } },
        'float-slow': { '0%,100%': { transform: 'translateY(0) scale(1)' }, '50%': { transform: 'translateY(-34px) scale(1.06)' } },
        ping2: { '70%,100%': { transform: 'scale(2.4)', opacity: '0' } },
        pop: { from: { opacity: '0', transform: 'translateY(12px) scale(0.97)' }, to: { opacity: '1', transform: 'none' } },
        wheel: { '0%': { opacity: '1', transform: 'translateY(0)' }, '100%': { opacity: '0', transform: 'translateY(14px)' } },
        blink: { '50%': { opacity: '0' } },
        spin2: { to: { transform: 'rotate(360deg)' } },
      },
      animation: {
        marquee: 'marquee 45s linear infinite',
        float: 'float 6s ease-in-out infinite',
        'float-slow': 'float-slow 12s ease-in-out infinite',
        ping2: 'ping2 2s cubic-bezier(0, 0, 0.2, 1) infinite',
        pop: 'pop 0.36s cubic-bezier(0.22, 1, 0.36, 1) both',
        wheel: 'wheel 1.8s infinite',
        blink: 'blink 1s steps(1) infinite',
        'spin-slow': 'spin2 40s linear infinite',
      },
    },
  },
  plugins: [],
};
