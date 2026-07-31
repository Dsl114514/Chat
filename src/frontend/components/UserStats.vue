<template>
  <div class="stats-section">
    <div class="stat-item">
      <span class="stat-label">积分</span>
      <span class="stat-value">{{ points }}</span>
    </div>
    <div class="stat-item">
      <span class="stat-label">消息数</span>
      <span class="stat-value">{{ messageCount }}</span>
    </div>
    <div class="stat-item">
      <span class="stat-label">在线时长</span>
      <span class="stat-value">{{ formattedOnlineTime }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  points: number;
  messageCount: number;
  onlineTime: number;
}>();

const formattedOnlineTime = computed(() => {
  const hours = Math.floor(props.onlineTime / 60);
  const minutes = props.onlineTime % 60;
  return hours > 0 ? `${hours}小时${minutes}分钟` : `${minutes}分钟`;
});
</script>

<style scoped>
.stats-section {
  margin-bottom: 30px;
}

.stat-item {
  display: flex;
  justify-content: space-between;
  margin-bottom: 12px;
}

.stat-label {
  color: var(--text-secondary);
  font-size: 14px;
}

.stat-value {
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 500;
}
</style>