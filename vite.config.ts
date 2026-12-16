/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative asset paths, so the build works from any folder (e.g. GitHub Pages' /bubble-blast-clone/).
  base: './',
  plugins: [react()],
  build: { outDir: 'build' },
  test: { include: ['src/**/*.test.ts'] },
});
