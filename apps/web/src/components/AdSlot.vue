<template>
  <div style="width:min(1180px,calc(100% - 48px));margin:0 auto;padding:24px 0">
    <!-- 广告 -->
    <ins class="adsbygoogle"
         style="display:block"
         :data-ad-client="client"
         :data-ad-slot="slot"
         data-ad-format="auto"
         data-full-width-responsive="true"></ins>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'

withDefaults(defineProps<{ client?: string; slot?: string }>(), {
  client: 'ca-pub-6953560177820951',
  slot: '9336451348',
})

onMounted(() => {
  const queue = (window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle ||= []
  queue.push({})
})
</script>
