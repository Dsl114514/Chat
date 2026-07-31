<template>
  <div class="rooms-section">
    <h3 class="section-title">房间列表</h3>
    <div class="rooms-list">
      <div 
        v-for="room in rooms" 
        :key="room.id"
        :class="['room-item', { active: currentRoom?.id === room.id }]"
        @click="$emit('join-room', room)"
      >
        <div class="room-item-name">{{ room.name }}</div>
        <div class="room-item-users">{{ room.userCount || 0 }} 人在线</div>
      </div>
    </div>
    
    <button class="create-room-btn" @click="$emit('create-room')">+ 创建房间</button>
  </div>
</template>

<script setup lang="ts">
import type { Room } from '../types';

defineProps<{
  rooms: Room[];
  currentRoom: Room | null;
}>();

defineEmits<{
  (e: 'join-room', room: Room): void;
  (e: 'create-room'): void;
}>();
</script>

<style scoped>
.rooms-section {
  margin-bottom: 30px;
}

.section-title {
  font-size: 14px;
  color: var(--text-secondary);
  margin-bottom: 16px;
  font-weight: 500;
}

.rooms-list {
  margin-bottom: 16px;
}

.room-item {
  padding: 12px;
  border-radius: 6px;
  margin-bottom: 8px;
  background-color: var(--bg-tertiary);
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}

.room-item:hover {
  background-color: var(--bg-primary);
  border-color: var(--border-color);
}

.room-item.active {
  background-color: var(--bg-primary);
  border-color: var(--border-light);
}

.room-item-name {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 4px;
}

.room-item-users {
  font-size: 12px;
  color: var(--text-secondary);
}

.create-room-btn {
  width: 100%;
  padding: 10px;
  border-radius: 6px;
  border: 1px dashed var(--border-color);
  background-color: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s;
}

.create-room-btn:hover {
  border-color: var(--border-light);
  color: var(--text-primary);
}
</style>