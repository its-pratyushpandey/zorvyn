import { defineConfig } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('recharts')) return 'charts'
          if (id.includes('@tanstack/react-query') || id.includes('zustand')) return 'query'
          if (id.includes('react-router-dom') || id.includes('react-dom') || id.includes('react')) return 'react'
          if (id.includes('axios')) return 'network'
          return undefined
        },
      },
    },
  },
})
