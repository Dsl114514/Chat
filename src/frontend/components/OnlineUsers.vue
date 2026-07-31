<template>
  <div class="online-users-section">
    <h3 class="section-title">在线用户</h3>
    <div class="users-list">
      <div 
        v-for="user in users" 
        :key="user.id"
        class="user-item"
      >
        <div class="user-avatar-small">{{ user.username.charAt(0).toUpperCase() }}</div>
        <span>{{ user.username }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { User } from '../types';

defineProps<{
  users: User[];
}>();
</script>

<style scoped>
.online-users-section {
  flex: 1;
  overflow-y: auto;
}

.section-title {
  font-size: 14px;
  color: var(--text-secondary);
  margin-bottom: 16px;
  font-weight: 500;
}

.users-list {
  max-height: 300px;
  overflow-y: auto;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  margin-bottom: 8px;
  border-radius: 6px;
  background-color: var(--bg-tertiary);
  font-size: 13px;
}

.user-avatar-small {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: linear-gradient(135deg, #666 0%, #999 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
}
</style>