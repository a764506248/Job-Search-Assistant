import { mkdir, readFile, readdir, writeFile, rm } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'
import { build } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const dist = path.join(root, 'dist')
const temporaryBuild = path.join(dist, '.prerender')
const html = await readFile(path.join(dist, 'index.html'), 'utf8')

// Private routes get their own empty app shell, never the indexable homepage.
const appShell = html
  .replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex, follow" />')
  .replace(/<meta name="description"[^>]*>/, '<meta name="description" content="登录 Job Search Assistant，管理你的求职资料与投递计划。" />')
  .replace(/\s*<link rel="canonical"[^>]*>/g, '')
  .replace(/\s*<meta (?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>/g, '')
  .replace(/\s*<script type="application\/ld\+json"[\s\S]*?<\/script>/g, '')
  .replace(/<title>[\s\S]*?<\/title>/, '<title>登录使用 · Job Search Assistant</title>')
await writeFile(path.join(dist, 'app.html'), appShell)

try {
  await build({
    root,
    mode: 'production',
    build: { ssr: 'src/entry-prerender.ts', outDir: temporaryBuild, emptyOutDir: true, copyPublicDir: false },
  })
  const { pageMetadata, publicPaths, render } = await import(pathToFileURL(path.join(temporaryBuild, 'entry-prerender.js')).href)
  const css = []
  for (const match of html.matchAll(/<link rel="stylesheet"[^>]*href="([^"]+)"/g)) {
    css.push(await readFile(path.join(dist, match[1].replace(/^\//, '')), 'utf8'))
  }
  // Landing CSS is lazy-loaded by the client. Include it for JS-free visitors too.
  const publicCss = (await readdir(path.join(dist, 'assets'))).filter(name => /^(LandingView|KeywordLandingView)-.*\.css$/.test(name))
  if (publicCss.length < 2) throw new Error('Missing public page stylesheets')
  const links = publicCss.map(name => `    <link rel="stylesheet" href="/assets/${name}" />`).join('\n')
  // Fail the build if Vue's production CSS scope IDs differ between renders.
  const allCss = css.join('\n') + (await Promise.all(publicCss.map(name => readFile(path.join(dist, 'assets', name), 'utf8')))).join('\n')

  function replaceMeta(source, selector, content) {
    const escaped = content.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    const pattern = selector.startsWith('property:')
      ? new RegExp(`<meta property="${selector.slice(9)}"[^>]*>`)
      : new RegExp(`<meta name="${selector}"[^>]*>`)
    return source.replace(pattern, match => match.replace(/content="[^"]*"/, `content="${escaped}"`))
  }

  for (const publicPath of publicPaths) {
    const body = await render(publicPath)
    if (!body.includes('<h1') || !body.includes('常见问题')) throw new Error(`Public prerender is incomplete: ${publicPath}`)
    let result = html.replace('  </head>', `${links}\n  </head>`).replace('<div id="app"></div>', `<div id="app">${body}</div>`)
    const metadata = pageMetadata(publicPath)
    if (metadata) {
      result = result
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${metadata.title}</title>`)
        .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${metadata.canonical}">`)
      result = replaceMeta(result, 'description', metadata.description)
      result = replaceMeta(result, 'property:og:title', metadata.title)
      result = replaceMeta(result, 'property:og:description', metadata.description)
      result = replaceMeta(result, 'property:og:url', metadata.canonical)
      result = replaceMeta(result, 'twitter:title', metadata.title)
      result = replaceMeta(result, 'twitter:description', metadata.description)
      const schema = JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebPage', name: metadata.title, description: metadata.description, url: metadata.canonical, inLanguage: 'zh-CN', isPartOf: { '@id': 'https://jsazhushou.cn/#website' } })
      result = result.replace(/<script type="application\/ld\+json" id="site-schema">[\s\S]*?<\/script>/, `<script type="application/ld+json" id="site-schema">${schema}</script>`)
    }
    for (const [, scope] of body.matchAll(/\b(data-v-[a-f\d]+)(?:[\s=>])/g)) {
      if (!allCss.includes(scope)) throw new Error(`Missing prerender styles for ${scope}`)
    }
    const output = publicPath === '/' ? path.join(dist, 'index.html') : path.join(dist, publicPath.slice(1), 'index.html')
    await mkdir(path.dirname(output), { recursive: true })
    await writeFile(output, result)
  }
  console.log(`Prerendered ${publicPaths.length} public pages; generated noindex app shell.`)
} finally {
  await rm(temporaryBuild, { recursive: true, force: true })
}
