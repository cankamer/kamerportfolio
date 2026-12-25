import { defineConfig } from 'vite';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const attr = (s) => esc(s).replace(/"/g, '&quot;');

/** Writes the English text into the HTML, so the page reads fine before (or without) JavaScript. */
function prerender() {
  return {
    name: 'prerender-text',
    transformIndexHtml: {
      order: 'pre',
      async handler(html) {
        const file = pathToFileURL(resolve('src/content.js')).href;
        const { TEXT } = await import(`${file}?v=${Date.now()}`);
        const t = TEXT.en;
        return html
          .replace(/(<[^>]*\sdata-t="([^"]+)"[^>]*>)(<\/)/g, (_, tag, key, end) => tag + esc(t[key] ?? '') + end)
          .replace(/data-c="([^"]+)" content=""/g, (_, key) => `data-c="${key}" content="${attr(t[key])}"`)
          .replace(/data-alt="([^"]+)" alt=""/g, (_, key) => `data-alt="${key}" alt="${attr(t[key])}"`)
          .replace(/data-label="([^"]+)" aria-label="[^"]*"/g, (_, key) => `data-label="${key}" aria-label="${attr(t[key])}"`);
      },
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [prerender()],
  server: { watch: { ignored: ['**/lab/**'] } },
  build: { target: 'es2022', assetsInlineLimit: 0 },
});
