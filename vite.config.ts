import { configDefaults, defineConfig } from 'vitest/config';
import pyodideAssets from 'crypto-lab-hidden-bit/vite-pyodide';
import pythonKit from 'crypto-lab-hidden-bit/vite-python-kit';

export default defineConfig({
  base: '/crypto-lab-dp-noise/',
  plugins: [
    pyodideAssets(),
    pythonKit({
      fileName: 'dp-noise-python-kit.zip',
      prefix: 'dp-noise-python-kit',
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: true,
    rollupOptions: { input: { index: 'index.html' } },
  },
  test: {
    // Keep the Playwright accessibility specs out of the Vitest run — they are
    // driven by `npm run test:a11y`, not by the unit suite.
    include: ['src/**/*.test.ts'],
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
});
