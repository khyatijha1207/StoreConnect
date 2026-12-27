/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F0FDF4',
          100: '#DCFCE7',
          200: '#BBF7D0',
          300: '#86EFAC',
          400: '#4ADE80',
          500: '#22C55E',
          600: '#16A34A',
          700: '#15803D',
          800: '#14532D',
          900: '#0F4023',
          950: '#082614',
        },
        limeaccent: {
          400: '#A3E635',
          500: '#84CC16',
          600: '#65A30D',
        },
        harvest: {
          100: '#FEF9C3',
          200: '#FEF08A',
          400: '#FACC15',
          500: '#EAB308',
          600: '#CA8A04',
        },
        cream: {
          50: '#FDFBF7',
          100: '#FAF7F0',
          200: '#F2ECE0',
          300: '#E6DCC8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 4px 24px -6px rgba(15, 64, 35, 0.08)',
        card: '0 10px 30px -12px rgba(15, 64, 35, 0.12)',
        glow: '0 10px 35px -10px rgba(34, 197, 94, 0.35)',
      },
    },
  },
  plugins: [],
};
