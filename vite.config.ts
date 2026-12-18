import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// base relativa: funciona bajo el subdirectorio de GitHub Pages (usuario.github.io/repositorio/)
// salida en docs/ para publicar desde main /docs
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: 'docs', emptyOutDir: true, chunkSizeWarningLimit: 4000 },
  test: { include: ['tests/**/*.test.ts'] },
})
