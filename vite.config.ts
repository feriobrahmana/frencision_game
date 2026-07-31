import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base: GitHub Pages serves this from a project subpath
  // (/frencision_game/), so absolute /assets/... URLs would 404.
  base: './',
});
