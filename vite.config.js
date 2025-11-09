import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: "./src/tests/setupTests.js",
    globals: true,
    css: true,
    // ⬇️ AGREGAR ESTA SECCIÓN
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      include: ['src/**/*.{js,jsx,ts,tsx}'],
      exclude: [
        'src/**/*.test.{js,jsx}',
        'src/**/*.spec.{js,jsx}',
        'src/tests/**',
        'src/main.jsx',
        'src/**/*.config.{js,ts}',
      ],
      // Opcional: definir umbrales mínimos
      statements: 70,
      branches: 70,
      functions: 70,
      lines: 70,
    }
  },
})
