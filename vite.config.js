import { defineConfig } from 'vite';

function classicScriptPlugin() {
  return {
    name: 'classic-script-for-webview',
    transformIndexHtml(html) {
      return html
        .replace(/<script type="module" crossorigin src="(\.\/assets\/game\.js)"><\/script>/, '<script defer src="$1"></script>')
        .replace(/ crossorigin /g, ' ');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [classicScriptPlugin()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    minify: true,
    target: 'es2020',
    rollupOptions: {
      output: {
        format: 'iife',
        entryFileNames: 'assets/game.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name].[ext]',
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
});
