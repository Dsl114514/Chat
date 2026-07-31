<template>
  <div class="messages-container">
    <div 
      v-for="msg in messages" 
      :key="msg.id"
      :class="['message', { own: msg.userId === currentUserId, system: msg.type === 'system' }]"
    >
      <div v-if="msg.type !== 'system'" class="message-header">
        <span class="message-username">{{ msg.username }}</span>
        <span class="message-time">{{ formatTime(msg.timestamp) }}</span>
      </div>
      <div class="message-content">{{ msg.content }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Message } from '../types';

defineProps<{
  messages: Message[];
  currentUserId: string;
}>();

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit'
  });
}
</script>

<style scoped>
.messages-container {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.message {
  margin-bottom: 16px;
  display: flex;
  flex-direction: column;
}

.message.system {
  text-align: center;
  color: var(--text-secondary);
  font-size: 12px;
  margin: 8px 0;
}

.message-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.message-username {
  font-weight: 500;
  font-size: 14px;
}

.message-time {
  color: var(--text-secondary);
  font-size: 12px;
}

.message-content {
  padding: 8px 12px;
  border-radius: 6px;
  background-color: var(--bg-secondary);
  max-width: 70%;
  word-wrap: break-word;
  font-size: 14px;
  line-height: 1.5;
}

.message.own .message-content {
  background-color: var(--bg-tertiary);
  align-self: flex-end;
}
</style>