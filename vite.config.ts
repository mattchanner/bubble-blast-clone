/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { offline } from './offline-plugin.js';

export default defineConfig({
  // Relative asset paths, so the build works from any folder (e.g. GitHub Pages' /bubble-blast-clone/).
  base: './',
  plugins: [react(), offline()],
  build: { outDir: 'build' },
  test: { include: ['src/**/*.test.ts'] },
});
