import { defineConfig } from 'vite';

// Menulis isi content.js langsung ke HTML, supaya mesin pencari dan mesin AI yang tidak menjalankan JavaScript tetap membacanya
function staticPage() {
  let server;
  const load = async () => {
    const [{ content }, sections, head] = server
      ? await Promise.all(['/src/content.js', '/src/ui/sections.js', '/src/ui/head.js'].map((file) => server.ssrLoadModule(file)))
      : await Promise.all([import('./src/content.js'), import('./src/ui/sections.js'), import('./src/ui/head.js')]);
    return { content, ...sections, ...head };
  };
  return {
    name: 'halaman-statis',
    configureServer: (s) => void (server = s),
    transformIndexHtml: {
      order: 'pre',
      async handler(html) {
        const { content, renderNav, renderSections, renderLoading, renderHead } = await load();
        const page = html.replace('<!--menu-->', renderNav).replace('<!--isi-->', () => renderSections(content)).replace('<!--loading-->', renderLoading);
        return { html: page, tags: renderHead(content) };
      },
    },
    async generateBundle() {
      const { content, renderSitemap } = await load();
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: renderSitemap(content) });
    },
  };
}

// base './' membuat hasil build bisa ditaruh di folder/hosting mana pun.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 900 }, plugins: [staticPage()] });
