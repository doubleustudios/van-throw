import { defineConfig } from 'vite';
import { gameConfig } from './src/game.config.ts';
import { theme } from './src/theme.ts';
import { pwa } from './tools/pwa.ts';

export default defineConfig({
  // Relative addresses, so the game works at any GitHub Pages address.
  base: './',
  plugins: [pwa({ id: gameConfig.id, title: gameConfig.title, backgroundColor: theme.colors.background })],
  build: {
    target: 'es2022',
    // Phaser alone is larger than the usual warning limit.
    chunkSizeWarningLimit: 2000,
  },
});
