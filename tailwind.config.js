/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        surface: {
          light: '#ffffff',
          dark: '#0d1117',
        },
        panel: {
          light: '#f5f7fa',
          dark: '#161b22',
        },
        border: {
          light: '#e2e8f0',
          dark: '#30363d',
        },
        accent: {
          primary: '#0ea5e9',
          success: '#16c784',
          danger: '#ea3943',
          warning: '#f59e0b',
        },
        gain: {
          DEFAULT: '#16c784',
          dark: '#0e9f5e',
        },
        loss: {
          DEFAULT: '#ea3943',
          dark: '#c02630',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
