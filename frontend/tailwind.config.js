/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'dark-bg': '#0F070E',
        'card-bg': '#170D14',
        'card-light': '#21121C',
        'border-dark': '#4C1D33',
        'brand-rose': '#E11D48',
        'brand-rose-deep': '#BE185D',
        'success-green': '#10B981',
        'warning-orange': '#F59E0B',
        'danger-red': '#EF4444',
      },
      fontFamily: {
        poppins: ['Poppins', 'Outfit', 'sans-serif'],
        inter: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        xs: '0 1px 3px rgba(43, 15, 28, 0.05), 0 4px 12px -4px rgba(225, 29, 72, 0.10)',
        'surface-light': '0 2px 6px rgba(43, 15, 28, 0.04), 0 14px 32px -10px rgba(225, 29, 72, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
        'surface-dark': '0 2px 8px rgba(0, 0, 0, 0.44), 0 16px 38px -12px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.07)',
        'hover-light': '0 8px 18px rgba(43, 15, 28, 0.07), 0 20px 42px -10px rgba(225, 29, 72, 0.20), inset 0 1px 0 rgba(255, 255, 255, 0.96)',
        'hover-dark': '0 10px 24px rgba(0, 0, 0, 0.56), 0 22px 46px -12px rgba(225, 29, 72, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.11)',
      },
      transitionTimingFunction: {
        'ui-out': 'cubic-bezier(0.23, 1, 0.32, 1)',
        'ui-drawer': 'cubic-bezier(0.32, 0.72, 0, 1)',
        'ui-hover': 'cubic-bezier(0.25, 1, 0.5, 1)',
      },
      animation: {
        'pulse-slow': 'pulse 2.2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'spin-slow': 'spin 3s linear infinite',
      },
    },
  },
  plugins: [],
};
