/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070D19',
          900: '#0B1220',
          850: '#101A2D',
          800: '#162238',
          700: '#1F304D',
          600: '#2E4366',
          500: '#455D82',
        },
        ivory: {
          50: '#FDFCF9',
          100: '#FAF8F3', // Base warm ivory background
          200: '#F3EFE6',
          300: '#E8E1D3',
          400: '#D9CEB8',
        },
        dark: {
          950: '#070D19',
          900: '#0B1220',
          850: '#101A2D',
          800: '#162238',
          700: '#1F2937',
          600: '#334155',
          500: '#475569',
        },
        gold: {
          50: '#FBF7EE',
          100: '#F4EAD2',
          200: '#E8D5A5',
          300: '#D9BC7E',
          400: '#CEAE6A',
          500: '#C6A15B', // refined muted gold accent
          600: '#B08A42',
          700: '#8F6C2C',
          800: '#70531F',
          900: '#553E17',
        },
        brand: {
          50: '#FBF7EE',
          100: '#F4EAD2',
          200: '#E8D5A5',
          300: '#D9BC7E',
          400: '#CEAE6A',
          500: '#C6A15B',
          600: '#B08A42',
          700: '#8F6C2C',
          800: '#162238',
          900: '#0B1220',
          accent: '#C6A15B',
        }
      },
      fontFamily: {
        script: ['"Playfair Display"', 'Georgia', 'serif'],
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'card': '0 2px 12px -2px rgba(11, 18, 32, 0.06), 0 1px 3px rgba(11, 18, 32, 0.04)',
        'card-hover': '0 12px 28px -8px rgba(11, 18, 32, 0.12), 0 4px 10px -4px rgba(198, 161, 91, 0.15)',
        'luxury': '0 8px 28px -6px rgba(11, 18, 32, 0.16)',
        'luxury-hover': '0 14px 36px -8px rgba(11, 18, 32, 0.22)',
        'gold-glow': '0 8px 24px -6px rgba(198, 161, 91, 0.35)',
        'gold-border': '0 0 0 1px rgba(198, 161, 91, 0.35)',
      }
    },
  },
  plugins: [],
}
