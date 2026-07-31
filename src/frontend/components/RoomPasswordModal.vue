<template>
  <div class="modal" @click.self="$emit('close')">
    <div class="modal-content">
      <h3>输入房间密码</h3>
      <p class="modal-description">此房间需要密码才能进入</p>
      
      <input 
        v-model="password"
        type="password" 
        class="modal-input" 
        placeholder="请输入房间密码"
        @keypress.enter="handleVerify"
      >
      
      <div v-if="error" class="error-message">{{ error }}</div>
      
      <div class="modal-actions">
        <button class="btn-secondary" @click="$emit('close')">取消</button>
        <button class="btn-primary" @click="handleVerify" :disabled="loading">
          {{ loading ? '验证中...' : '确认' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';

const props = defineProps<{
  roomId: string;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'success', roomToken: string): void;
}>();

const password = ref('');
const error = ref('');
const loading = ref(false);

async function handleVerify() {
  if (!password.value.trim()) {
    error.value = '请输入密码';
    return;
  }
  
  loading.value = true;
  error.value = '';
  
  try {
    const token = localStorage.getItem('token');
    
    const response = await fetch(`/api/room/${props.roomId}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        password: password.value
      })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      error.value = data.error || '密码错误';
      return;
    }
    
    // 生成一个临时的 roomToken（简化处理）
    const roomToken = btoa(`${props.roomId}:${Date.now()}`);
    
    emit('success', roomToken);
    
  } catch (err) {
    error.value = '验证失败，请稍后重试';
    console.error('验证房间密码失败:', err);
  } finally {
    loading.value = false;
  }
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
  margin-bottom: 8px;
  font-size: 18px;
}

.modal-description {
  color: var(--text-secondary);
  font-size: 14px;
  margin-bottom: 20px;
}

.modal-input {
  width: 100%;
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
  font-size: 14px;
  margin-bottom: 16px;
  outline: none;
}

.modal-input:focus {
  border-color: var(--border-light);
}

.error-message {
  color: #ff6b6b;
  font-size: 13px;
  margin-bottom: 16px;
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

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-primary:hover,
.btn-secondary:hover {
  opacity: 0.9;
}
</style>