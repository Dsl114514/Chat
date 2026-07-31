<template>
  <div class="modal" @click.self="$emit('close')">
    <div class="modal-content">
      <h3>设置</h3>
      <div class="setting-item">
        <label class="setting-label">用户名</label>
        <input 
          v-model="localUsername"
          type="text" 
          class="modal-input"
        >
      </div>
      <div class="setting-item">
        <label class="setting-label">背景图片 URL</label>
        <input 
          v-model="localBackground"
          type="text" 
          class="modal-input" 
          placeholder="https://example.com/image.jpg"
        >
      </div>
      <div class="setting-item">
        <label class="setting-label">不透明度</label>
        <input 
          v-model="localOpacity"
          type="range" 
          min="0" 
          max="100" 
          class="setting-slider"
        >
      </div>
      <div class="modal-actions">
        <button class="btn-secondary" @click="$emit('close')">取消</button>
        <button class="btn-primary" @click="handleSave">保存</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { UserSettings } from '../types';

const props = defineProps<{
  username: string;
  background?: string;
  opacity: number;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'save', settings: UserSettings): void;
}>();

const localUsername = ref(props.username);
const localBackground = ref(props.background || '');
const localOpacity = ref(props.opacity);

function handleSave() {
  emit('save', {
    username: localUsername.value,
    background: localBackground.value || undefined,
    opacity: localOpacity.value
  });
}
</script>

<style scoped>
.modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background-color: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  padding: 24px;
  width: 400px;
  max-width: 90%;
}

.modal-content h3 {
  margin-bottom: 20px;
  font-size: 18px;
}

.setting-item {
  margin-bottom: 16px;
}

.setting-label {
  display: block;
  margin-bottom: 8px;
  font-size: 14px;
  color: var(--text-secondary);
}

.modal-input {
  width: 100%;
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
  font-size: 14px;
  outline: none;
}

.modal-input:focus {
  border-color: var(--border-light);
}

.setting-slider {
  width: 100%;
  height: 4px;
  background: var(--bg-tertiary);
  border-radius: 2px;
  outline: none;
}

.modal-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
  margin-top: 24px;
}

.btn-primary {
  padding: 10px 20px;
  border-radius: 6px;
  border: none;
  background-color: #fff;
  color: #000;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-secondary {
  padding: 10px 20px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  background-color: transparent;
  color: var(--text-primary);
  cursor: pointer;
  transition: all 0.2s;
}

.btn-primary:hover,
.btn-secondary:hover {
  opacity: 0.9;
}
</style>