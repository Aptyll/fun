import { defineConfig } from 'vite';

// Relative base so the build also works from a sub-folder or a static host.
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1200 } });
