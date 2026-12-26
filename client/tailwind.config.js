/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
          950: '#042f2e',
        },
        warm: {
          50: '#fafaf9',
          100: '#f5f5f4',
          200: '#e7e5e4',
          800: '#292524',
          900: '#1c1917',
        },
        verified: {
          bg: '#ecfdf5',
          text: '#065f46',
          border: '#a7f3d0',
        },
        pending: {
          bg: '#fff7ed',
          text: '#9a3412',
          border: '#fed7aa',
        },
        critical: {
          bg: '#fef2f2',
          text: '#991b1b',
          border: '#fecaca',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans Devanagari', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 12px -2px rgba(15, 118, 110, 0.08), 0 1px 3px rgba(0, 0, 0, 0.05)',
        elevated: '0 10px 28px -6px rgba(15, 118, 110, 0.14), 0 4px 10px rgba(0, 0, 0, 0.06)',
      },
    },
  },
  plugins: [],
};
