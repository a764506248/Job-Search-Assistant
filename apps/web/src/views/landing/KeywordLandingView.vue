<template>
  <main v-if="page" class="seo-page">
    <header class="seo-nav">
      <RouterLink class="seo-brand" to="/" aria-label="返回 JSA 求职助手首页"><span>J</span><strong>JSA 求职助手</strong></RouterLink>
      <nav aria-label="专题页导航">
        <RouterLink to="/boss-auto-apply">自动投递</RouterLink>
        <RouterLink to="/resume-job-match">职位匹配</RouterLink>
        <RouterLink to="/self-hosted">自行部署</RouterLink>
      </nav>
      <RouterLink class="home-link" to="/">返回首页</RouterLink>
    </header>

    <article>
      <header class="seo-hero">
        <p>{{ page.eyebrow }}</p>
        <h1>{{ page.heading }}</h1>
        <div class="lead">{{ page.lead }}</div>
        <div class="hero-actions">
          <RouterLink class="primary" to="/login">登录使用</RouterLink>
          <a href="https://github.com/a764506248/Job-Search-Assistant" target="_blank" rel="noreferrer">查看 GitHub 源代码</a>
        </div>
      </header>

      <section v-for="section in page.sections" :key="section.title" class="content-section">
        <h2>{{ section.title }}</h2>
        <p v-for="paragraph in section.paragraphs" :key="paragraph">{{ paragraph }}</p>
        <ul v-if="section.bullets">
          <li v-for="item in section.bullets" :key="item">{{ item }}</li>
        </ul>
      </section>

      <section class="faq" aria-labelledby="faq-title">
        <p class="eyebrow">FAQ</p>
        <h2 id="faq-title">常见问题</h2>
        <details v-for="item in page.faqs" :key="item.question">
          <summary>{{ item.question }}</summary>
          <p>{{ item.answer }}</p>
        </details>
      </section>

      <aside class="next-topics" aria-label="更多主题">
        <h2>继续了解 JSA 求职助手</h2>
        <div>
          <RouterLink v-for="topic in relatedPages" :key="topic.path" :to="topic.path">{{ topic.heading }} →</RouterLink>
        </div>
      </aside>
    </article>

    <AdSlot />

    <footer>
      <RouterLink to="/">JSA 求职助手</RouterLink>
      <span>代码公开 · 支持自行部署 · 投递前保留人工确认</span>
    </footer>
  </main>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { seoTopicPages, seoTopicPagesByPath } from '../../seo/pages'
import AdSlot from '../../components/AdSlot.vue'

const route = useRoute()
const page = computed(() => seoTopicPagesByPath[route.path])
const relatedPages = computed(() => seoTopicPages.filter(item => item.path !== route.path).slice(0, 3))
</script>

<style scoped>
.seo-page { min-height: 100vh; background: #fbfdfb; color: #13211c; }
.seo-nav { width: min(1120px, calc(100% - 40px)); height: 76px; margin: 0 auto; display: flex; align-items: center; gap: 32px; border-bottom: 1px solid #e1ebe6; }
.seo-brand { display: flex; align-items: center; gap: 10px; color: #10261f; text-decoration: none; }
.seo-brand span { display: grid; width: 34px; height: 34px; place-items: center; border-radius: 10px; background: #0d674f; color: #fff; font-weight: 800; }
.seo-nav nav { display: flex; gap: 24px; margin-left: auto; }
.seo-nav nav a, .home-link { color: #53665d; text-decoration: none; font-size: 14px; }
.home-link { padding: 9px 14px; border: 1px solid #cbdcd4; border-radius: 999px; }
article { width: min(880px, calc(100% - 40px)); margin: 0 auto; }
.seo-hero { padding: 92px 0 70px; border-bottom: 1px solid #dfeae5; }
.seo-hero > p, .eyebrow { margin: 0 0 16px; color: #0d674f; font-size: 12px; font-weight: 800; letter-spacing: .12em; }
h1 { max-width: 850px; margin: 0; font-size: clamp(38px, 6vw, 64px); line-height: 1.12; letter-spacing: -.045em; }
.lead { max-width: 780px; margin-top: 26px; color: #57675f; font-size: 19px; line-height: 1.9; }
.hero-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 34px; }
.hero-actions a { padding: 12px 18px; border: 1px solid #bfd3c9; border-radius: 10px; color: #0d674f; text-decoration: none; font-weight: 700; }
.hero-actions .primary { border-color: #0d674f; background: #0d674f; color: #fff; }
.content-section { padding: 54px 0; border-bottom: 1px solid #dfeae5; }
h2 { margin: 0 0 22px; font-size: clamp(26px, 4vw, 36px); letter-spacing: -.025em; }
.content-section p, .faq details p { color: #5b6a62; font-size: 16px; line-height: 2; }
.content-section ul { display: grid; gap: 12px; margin: 26px 0 0; padding: 0; list-style: none; }
.content-section li { padding: 15px 18px 15px 46px; border: 1px solid #dfeae5; border-radius: 12px; background: #fff; position: relative; }
.content-section li::before { content: '✓'; position: absolute; left: 18px; color: #0d674f; font-weight: 800; }
.faq { padding: 60px 0; }
.faq details { padding: 20px 0; border-bottom: 1px solid #dfeae5; }
.faq summary { cursor: pointer; font-size: 17px; font-weight: 750; }
.next-topics { margin: 20px 0 70px; padding: 34px; border-radius: 18px; background: #0c211b; color: #fff; }
.next-topics h2 { font-size: 25px; }
.next-topics div { display: grid; gap: 12px; }
.next-topics a { color: #bdebd7; line-height: 1.6; text-decoration: none; }
footer { display: flex; justify-content: space-between; gap: 20px; width: min(1120px, calc(100% - 40px)); margin: 0 auto; padding: 30px 0 45px; border-top: 1px solid #dfeae5; color: #637169; font-size: 13px; }
footer a { color: #0d674f; font-weight: 800; text-decoration: none; }
@media (max-width: 720px) { .seo-nav nav { display: none; } .seo-hero { padding-top: 60px; } footer { flex-direction: column; } }
</style>
