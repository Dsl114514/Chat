<template>
  <div class="tasks-section">
    <h3 class="section-title">任务</h3>
    <div 
      v-for="task in tasks" 
      :key="task.id"
      :class="['task-item', { completed: task.completed }]"
    >
      <span class="task-check">{{ task.completed ? '✓' : '○' }}</span>
      <span class="task-text">{{ task.text }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
interface Task {
  id: number;
  text: string;
  completed: boolean;
}

defineProps<{
  tasks: Task[];
}>();
</script>

<style scoped>
.tasks-section {
  flex: 1;
}

.section-title {
  font-size: 14px;
  color: var(--text-secondary);
  margin-bottom: 16px;
  font-weight: 500;
}

.task-item {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  padding: 8px;
  border-radius: 6px;
  background-color: var(--bg-tertiary);
  font-size: 14px;
}

.task-item.completed {
  background-color: var(--bg-secondary);
  color: var(--text-secondary);
}

.task-check {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
}

.task-text {
  flex: 1;
}
</style>