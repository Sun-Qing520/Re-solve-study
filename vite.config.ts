import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import pkg from './package.json' with { type: 'json' }
import { reSolvePwaPlugin } from './src/lib/pwaBuild.ts'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), reSolvePwaPlugin(pkg.version)],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('katex')) {
              return 'katex'
            }
            if (id.includes('react-router') || id.includes('@remix-run')) {
              return 'router'
            }
            if (id.includes('react') || id.includes('scheduler')) {
              return 'react'
            }
            return 'vendor'
          }
          if (id.includes('/src/lib/variants/')) {
            return 'variants'
          }
          return undefined
        },
      },
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx'],
          setupFiles: ['src/test/setupDom.ts'],
        },
      },
    ],
  },
})
