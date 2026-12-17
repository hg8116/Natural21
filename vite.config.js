import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The build is one HTML file with everything inside, so it opens with a double-click and works offline.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
});
