import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        opeflux: {
          indigo: {
            950: '#0f0a2e',
            900: '#1a1154',
            800: '#251a7a',
            700: '#3525a0',
            600: '#4a35c4',
            500: '#6452d6',
            400: '#8a7ee3',
            100: '#e8e6f8',
            50:  '#f3f2fc',
          },
          amber: {
            600: '#d97706',
            500: '#f59e0b',
            400: '#fbbf24',
            100: '#fef3c7',
            50:  '#fffbeb',
          },
          slate: {
            900: '#0f172a',
            700: '#334155',
            500: '#64748b',
            200: '#e2e8f0',
            100: '#f1f5f9',
            50:  '#f8fafc',
          },
          green: {
            600: '#16a34a',
            100: '#dcfce7',
          },
          red: {
            600: '#dc2626',
            100: '#fee2e2',
          },
        },
      },
    },
  },
  plugins: [],
}

export default config
