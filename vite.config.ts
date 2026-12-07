import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vitest/config';
import { DAILY, EASY, MONUMENT, START } from './src/data/schedule';
import { shapePreloadScript } from './src/lib/preload';

/** Starts the download of today's silhouette from index.html, before the app's JS runs. */
function preloadTodaysShape(): Plugin {
  let base = '/';
  return {
    name: 'zilla-preload-shape',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml() {
      const [y, m, d] = START.split('-').map(Number);
      const startDay = Date.UTC(y, m - 1, d) / 86_400_000;
      return [{ tag: 'script', children: shapePreloadScript({ daily: DAILY, easy: EASY, monument: MONUMENT, startDay, base }), injectTo: 'head' }];
    },
  };
}

export default defineConfig({
  plugins: [react(), preloadTodaysShape()],
  build: {
    target: 'es2019',
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
