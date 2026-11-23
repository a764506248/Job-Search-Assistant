<template>
  <main class="not-found">
    <p>404 · Job Search Assistant</p>
    <h1>这个页面不存在</h1>
    <p>地址可能有误，或者页面已经移动。</p>
    <RouterLink to="/">返回首页 →</RouterLink>
  </main>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<style scoped>
.not-found { max-width: 650px; margin: 18vh auto; padding: 32px; color: #10261f; }
.not-found p { color: #637169; line-height: 1.8; }
.not-found a { color: #0d674f; }
</style>
