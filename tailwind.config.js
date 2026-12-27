/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        crimson: {
          50: '#FDF2F3',
          100: '#FCEAEC',
          200: '#F7CFD4',
          300: '#EE9FA8',
          400: '#E06473',
          500: '#D43F4F',
          600: '#C62838',
          700: '#A41F2D',
          800: '#821C2C',
          900: '#641724',
        },
        surface: {
          DEFAULT: '#F8F9FB',
          card: '#FFFFFF',
          muted: '#F1F3F6',
          border: '#E6E8EC',
        },
        ink: {
          DEFAULT: '#202124',
          secondary: '#525866',
          muted: '#7B8190',
          subtle: '#9AA1AE',
        },
        sage: {
          50: '#EDF7F1',
          100: '#D3EDE0',
          600: '#1F7A52',
          700: '#186342',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        inter: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 24, 40, 0.04), 0 1px 3px rgba(16, 24, 40, 0.05)',
        'card-hover': '0 4px 12px rgba(16, 24, 40, 0.07), 0 2px 4px rgba(16, 24, 40, 0.04)',
        modal: '0 20px 50px rgba(16, 24, 40, 0.16), 0 4px 12px rgba(16, 24, 40, 0.08)',
        focus: '0 0 0 3px rgba(198, 40, 56, 0.14)',
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1rem',
      },
    },
  },
  plugins: [],
};
