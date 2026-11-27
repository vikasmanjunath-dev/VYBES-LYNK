/** @type {import('tailwindcss').Config} */
const c = (name) => `rgb(var(--${name}) / <alpha-value>)`;
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['-apple-system', 'BlinkMacSystemFont', '"Inter Variable"', '"SF Pro Text"', '"SF Pro Display"', 'system-ui', 'sans-serif'] },
      fontSize: {
        largetitle: ['2.125rem', { lineHeight: '2.5625rem', letterSpacing: '-0.4px', fontWeight: '700' }],
        title1: ['1.75rem', { lineHeight: '2.125rem', letterSpacing: '-0.3px', fontWeight: '700' }],
        title2: ['1.375rem', { lineHeight: '1.75rem', letterSpacing: '-0.26px', fontWeight: '600' }],
        title3: ['1.25rem', { lineHeight: '1.5625rem', fontWeight: '600' }],
        headline: ['1.0625rem', { lineHeight: '1.375rem', fontWeight: '600' }],
        body: ['1.0625rem', { lineHeight: '1.375rem', fontWeight: '400' }],
        callout: ['1rem', { lineHeight: '1.3125rem' }],
        subhead: ['0.9375rem', { lineHeight: '1.25rem' }],
        footnote: ['0.8125rem', { lineHeight: '1.125rem' }],
        caption: ['0.75rem', { lineHeight: '1rem' }],
        tab: ['0.625rem', { lineHeight: '0.75rem', fontWeight: '500' }],
      },
      borderRadius: { control: '12px', button: '14px', card: '20px', sheet: '28px' },
      colors: {
        sysblue: c('blue'), sysgreen: c('green'), sysred: c('red'), sysorange: c('orange'), syspurple: c('purple'), syspink: c('sys-pink'),
        bg: c('bg'),
        surface: c('surface'),
        'surface-2': c('surface-2'),
        ink: c('ink'),
        muted: c('muted'),
        line: c('line'),
        accent: c('accent'),
        pink: c('pink'),
        ok: c('ok'),
        danger: c('danger'),
        warn: c('warn'),
      },
      backgroundImage: {
        'grad': 'linear-gradient(135deg, rgb(var(--g1)), rgb(var(--g2)) 60%, rgb(var(--g3)))',
      },
      boxShadow: {
        card: '0 1px 2px rgb(0 0 0 / 0.04), 0 8px 24px rgb(0 0 0 / 0.06)',
        floating: '0 12px 32px rgb(0 0 0 / 0.14)',
        glow: '0 1px 2px rgb(0 0 0 / 0.12)',
        sheet: '0 -8px 40px rgb(0 0 0 / 0.18)',
      },
      keyframes: {
        'sheet-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'pop': { '0%': { transform: 'scale(.92)', opacity: '0' }, '100%': { transform: 'scale(1)', opacity: '1' } },
        'toast-in': { from: { transform: 'translateY(-12px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        'pulse-ring': { '0%': { transform: 'scale(.8)', opacity: '.7' }, '100%': { transform: 'scale(2.2)', opacity: '0' } },
      },
      animation: {
        'sheet-up': 'sheet-up .42s cubic-bezier(.32,.72,0,1)',
        'fade-in': 'fade-in .25s ease-out',
        pop: 'pop .3s cubic-bezier(.34,1.4,.64,1)',
        'toast-in': 'toast-in .4s cubic-bezier(.34,1.3,.64,1)',
        'pulse-ring': 'pulse-ring 2s ease-out infinite',
      },
    },
  },
  plugins: [],
};
