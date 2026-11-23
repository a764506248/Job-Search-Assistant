import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import site from './src/seo/site.json'

export default defineConfig({
  plugins: [vue(), {
    name: 'public-site-metadata',
    transformIndexHtml(html) {
      return {
        html: html.replace(/<title>.*?<\/title>/, `<title>${site.title}</title>`),
        tags: [
          ...site.meta.map(attrs => ({ tag: 'meta', attrs, injectTo: 'head' as const })),
          { tag: 'link', attrs: { rel: 'canonical', href: site.url }, injectTo: 'head' },
          { tag: 'script', attrs: { type: 'application/ld+json', id: 'site-schema' }, children: JSON.stringify(site.schema), injectTo: 'head' },
        ],
      }
    },
  }],
  server: {
    // Local verification can point the UI at an isolated Docker API, while
    // keeping the existing 8765 default for normal development.
    proxy: {
      '/v1': process.env.JSA_WEB_API || 'http://127.0.0.1:8765',
      '/docs': process.env.JSA_WEB_API || 'http://127.0.0.1:8765',
      '/openapi.json': process.env.JSA_WEB_API || 'http://127.0.0.1:8765',
    },
  },
})
