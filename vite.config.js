import { defineConfig } from 'vite';

// base './' membuat hasil build bisa ditaruh di folder/hosting mana pun.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 900 } });
