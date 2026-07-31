<template>
  <div class="top-bar">
    <div class="room-info">
      <h2 class="room-name">{{ roomName }}</h2>
      <span class="room-users">{{ userCount }} 人在线</span>
    </div>
    <div class="top-actions">
      <button class="btn-icon" title="设置" @click="$emit('open-settings')">⚙</button>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  roomName: string;
  userCount: number;
}>();

defineEmits<{
  (e: 'open-settings'): void;
}>();
</script>

<style scoped>
.top-bar {
  height: 60px;
  background-color: var(--bg-secondary);
  border-bottom: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
}

.room-info {
  display: flex;
  align-items: center;
  gap: 16px;
}

.room-name {
  font-size: 18px;
  font-weight: 500;
}

.room-users {
  color: var(--text-secondary);
  font-size: 14px;
}

.btn-icon {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.btn-icon:hover {
  background-color: var(--bg-secondary);
  border-color: var(--border-light);
}
</style>