import site from './site.json'
import { seoTopicPagesByPath } from './pages'

// Keep client navigation consistent with the metadata in the initial HTML.
export function updatePageSeo(path: string, indexable: boolean, fallbackTitle = '登录使用') {
  const topicPage = seoTopicPagesByPath[path]
  const home = path === '/'
  const page = home ? { title: site.title, description: site.meta.find(item => item.name === 'description')!.content, url: site.url } : topicPage

  for (const attributes of site.meta) {
    const key = attributes.property ? 'property' : 'name'
    const value = attributes.property || attributes.name
    let element = document.querySelector<HTMLMetaElement>(`meta[${key}="${value}"]`)
    if (!indexable && value !== 'robots' && value !== 'description') {
      element?.remove()
      continue
    }
    if (!element) {
      element = document.createElement('meta')
      element.setAttribute(key, value!)
      document.head.append(element)
    }
    if (!indexable) {
      element.content = value === 'robots' ? 'noindex, follow' : '登录 Job Search Assistant，管理你的求职资料与投递计划。'
    } else if (topicPage) {
      element.content = value === 'robots' ? 'index, follow'
        : value === 'description' || value === 'og:description' || value === 'twitter:description' ? topicPage.description
          : value === 'og:title' || value === 'twitter:title' ? topicPage.title
            : value === 'og:url' ? `https://jsazhushou.cn${topicPage.path}`
              : attributes.content
    } else {
      element.content = attributes.content
    }
  }
  let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  let schema = document.querySelector<HTMLScriptElement>('#site-schema')
  if (indexable && page) {
    document.title = page.title
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.append(canonical)
    }
    canonical.href = home ? site.url : `https://jsazhushou.cn${topicPage!.path}`
    if (!schema) {
      schema = document.createElement('script')
      schema.type = 'application/ld+json'
      schema.id = 'site-schema'
      document.head.append(schema)
    }
    schema.textContent = JSON.stringify(home ? site.schema : {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: topicPage!.title,
      description: topicPage!.description,
      url: `https://jsazhushou.cn${topicPage!.path}`,
      inLanguage: 'zh-CN',
      isPartOf: { '@id': 'https://jsazhushou.cn/#website' },
    })
  } else {
    document.title = `${fallbackTitle} · Job Search Assistant`
    canonical?.remove()
    schema?.remove()
  }
}
