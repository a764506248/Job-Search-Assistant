// Build-time rendering of the public landing page only. No server is shipped.
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import LandingView from './views/landing/LandingView.vue'
import KeywordLandingView from './views/landing/KeywordLandingView.vue'
import { seoTopicPages } from './seo/pages'

export const publicPaths = ['/', ...seoTopicPages.map(page => page.path)]

export function pageMetadata(path: string) {
  const page = seoTopicPages.find(item => item.path === path)
  return page ? { title: page.title, description: page.description, canonical: `https://jsazhushou.cn${page.path}` } : null
}

export async function render(path = '/') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: LandingView },
      ...seoTopicPages.map(page => ({ path: page.path, component: KeywordLandingView })),
    ],
  })
  const app = createSSRApp({ render: () => h(RouterView) }).use(router)
  await router.push(path)
  await router.isReady()
  return renderToString(app)
}
