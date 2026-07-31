<template>
  <div class="user-info">
    <div class="avatar">{{ username.charAt(0).toUpperCase() }}</div>
    <div class="username">{{ username }}</div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  username: string;
}>();
</script>

<style scoped>
.user-info {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 30px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border-color);
}

.avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: linear-gradient(135deg, #666 0%, #999 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  color: var(--text-primary);
}

.username {
  font-size: 16px;
  font-weight: 500;
}
</style>