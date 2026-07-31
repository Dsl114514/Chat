<template>
  <!-- 未登录时显示认证表单 -->
  <AuthForm v-if="!isAuthenticated" @success="handleAuthSuccess" />
  
  <!-- 已登录时显示主界面 -->
  <div v-else class="app-container" :style="containerStyle">
    <!-- 左侧边栏 -->
    <div class="sidebar-left">
      <UserInfo 
        :username="username"
        :points="userPoints"
        :messageCount="messageCount"
        :onlineTime="onlineTime"
      />
      <UserStats 
        :points="userPoints"
        :messageCount="messageCount"
        :onlineTime="onlineTime"
      />
      <TaskList :tasks="tasks" />
    </div>
    
    <!-- 主聊天区域 -->
    <div class="main-chat-area">
      <TopBar 
        :roomName="currentRoom?.name || '选择一个房间开始聊天'"
        :userCount="onlineUsers.length"
        @open-settings="showSettingsModal = true"
      />
      
      <MessageList 
        v-if="currentRoom"
        :messages="messages"
        :currentUserId="userId"
      />
      <div v-else class="empty-state">
        <div class="empty-icon">💬</div>
        <p>选择右侧房间开始聊天</p>
      </div>
      
      <div v-if="currentRoom" class="input-area">
        <input
          v-model="messageInput"
          type="text"
          class="message-input"
          placeholder="输入消息..."
          @keypress.enter="sendMessage"
        >
        <button class="send-btn" @click="sendMessage">发送</button>
      </div>
    </div>
    
    <!-- 右侧边栏 -->
    <div class="sidebar-right">
      <RoomList 
        :rooms="rooms"
        :currentRoom="currentRoom"
        @join-room="handleJoinRoom"
        @create-room="showCreateRoomModal = true"
      />
      <OnlineUsers :users="onlineUsers" />
    </div>
    
    <!-- 创建房间对话框 -->
    <CreateRoomModal
      v-if="showCreateRoomModal"
      @close="showCreateRoomModal = false"
      @create="handleCreateRoom"
    />
    
    <!-- 房间密码输入对话框 -->
    <RoomPasswordModal
      v-if="showPasswordModal"
      :roomId="passwordModalRoomId"
      @close="showPasswordModal = false"
      @success="handlePasswordSuccess"
    />
    
    <!-- 设置对话框 -->
    <SettingsModal
      v-if="showSettingsModal"
      :username="username"
      :background="settings.background"
      :opacity="settings.opacity"
      @close="showSettingsModal = false"
      @save="handleSaveSettings"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import type { Message, User, Room, UserSettings } from './types';
import AuthForm from './components/AuthForm.vue';
import UserInfo from './components/UserInfo.vue';
import UserStats from './components/UserStats.vue';
import TaskList from './components/TaskList.vue';
import TopBar from './components/TopBar.vue';
import MessageList from './components/MessageList.vue';
import RoomList from './components/RoomList.vue';
import OnlineUsers from './components/OnlineUsers.vue';
import CreateRoomModal from './components/CreateRoomModal.vue';
import RoomPasswordModal from './components/RoomPasswordModal.vue';
import SettingsModal from './components/SettingsModal.vue';

// 认证状态
const isAuthenticated = ref(false);
const userId = ref('');
const username = ref('');
const token = ref('');

// 用户状态
const userPoints = ref(0);
const messageCount = ref(0);
const onlineTime = ref(0);

// 房间状态
const rooms = ref<Room[]>([]);
const currentRoom = ref<Room | null>(null);
const messages = ref<Message[]>([]);
const onlineUsers = ref<User[]>([]);

// WebSocket
const ws = ref<WebSocket | null>(null);
const messageInput = ref('');

// 模态框
const showCreateRoomModal = ref(false);
const showSettingsModal = ref(false);
const showPasswordModal = ref(false);
const passwordModalRoomId = ref('');

// 用户设置
const settings = ref<UserSettings>({
  username: '',
  opacity: 100
});

// 任务列表
const tasks = ref([
  { id: 1, text: '完成注册', completed: true },
  { id: 2, text: '发送10条消息', completed: false },
  { id: 3, text: '加入5个房间', completed: false }
]);

// 计算样式
const containerStyle = computed(() => ({
  opacity: settings.value.opacity / 100,
  backgroundImage: settings.value.background ? `url(${settings.value.background})` : undefined,
  backgroundSize: 'cover',
  backgroundPosition: 'center'
}));

// 认证成功处理
function handleAuthSuccess(user: { id: string; username: string; token: string }) {
  userId.value = user.id;
  username.value = user.username;
  token.value = user.token;
  isAuthenticated.value = true;
  
  // 加载房间列表
  loadRooms();
  
  // 加载用户统计
  loadUserStats();
}

// 加载房间列表
async function loadRooms() {
  try {
    const response = await fetch('/api/rooms');
    rooms.value = await response.json();
  } catch (error) {
    console.error('加载房间失败:', error);
  }
}

// 加载用户统计
async function loadUserStats() {
  try {
    const response = await fetch('/api/auth/me', {
      headers: {
        'Authorization': `Bearer ${token.value}`
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      if (data.user) {
        userPoints.value = data.user.points || 0;
        messageCount.value = data.user.message_count || 0;
        onlineTime.value = data.user.online_minutes || 0;
      }
    }
  } catch (error) {
    console.error('加载用户统计失败:', error);
  }
}

// 处理加入房间
async function handleJoinRoom(room: Room) {
  // 检查房间是否需要密码
  const roomData = rooms.value.find(r => r.id === room.id);
  
  if (roomData && (roomData as any).hasPassword) {
    // 显示密码输入框
    passwordModalRoomId.value = room.id;
    showPasswordModal.value = true;
  } else {
    // 直接加入房间
    await joinRoom(room.id, room.name);
  }
}

// 密码验证成功
async function handlePasswordSuccess(roomToken: string) {
  showPasswordModal.value = false;
  
  // 使用 roomToken 加入房间
  const room = rooms.value.find(r => r.id === passwordModalRoomId.value);
  if (room) {
    await joinRoom(room.id, room.name, roomToken);
  }
}

// 加入房间
async function joinRoom(roomId: string, roomName: string, roomToken?: string) {
  if (currentRoom.value?.id === roomId) return;
  
  // 断开之前的连接
  if (ws.value) {
    ws.value.close();
  }
  
  currentRoom.value = { id: roomId, name: roomName, createdAt: Date.now(), createdBy: userId.value };
  messages.value = [];
  
  // 加载历史消息
  try {
    const response = await fetch(`/api/room/${roomId}/messages?limit=50`, {
      headers: {
        'Authorization': `Bearer ${token.value}`
      }
    });
    
    if (response.ok) {
      messages.value = await response.json();
    }
  } catch (error) {
    console.error('加载消息失败:', error);
  }
  
  // 建立 WebSocket 连接
  connectWebSocket(roomId, roomToken);
}

// 连接 WebSocket
function connectWebSocket(roomId: string, roomToken?: string) {
  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  let wsUrl = `${wsProtocol}//${window.location.host}/api/room/${roomId}/connect?token=${token.value}`;
  
  if (roomToken) {
    wsUrl += `&roomToken=${roomToken}`;
  }
  
  ws.value = new WebSocket(wsUrl);
  
  ws.value.onopen = () => {
    console.log('WebSocket 已连接');
  };
  
  ws.value.onmessage = (event) => {
    const data = JSON.parse(event.data);
    handleWebSocketMessage(data);
  };
  
  ws.value.onerror = (error) => {
    console.error('WebSocket 错误:', error);
  };
  
  ws.value.onclose = () => {
    console.log('WebSocket 已断开');
  };
}

// 处理 WebSocket 消息
function handleWebSocketMessage(data: any) {
  switch (data.type) {
    case 'connected':
      if (data.room) {
        currentRoom.value = data.room;
      }
      break;
      
    case 'message':
      if (data.message) {
        messages.value.push(data.message);
        messageCount.value++;
        updateMessageCount();
        scrollToBottom();
      }
      break;
      
    case 'user_joined':
      if (data.user) {
        messages.value.push({
          id: Date.now().toString(),
          roomId: currentRoom.value?.id || '',
          userId: 'system',
          username: '系统',
          content: `${data.user.username} 加入了房间`,
          timestamp: Date.now(),
          type: 'system'
        });
      }
      break;
      
    case 'user_left':
      if (data.user) {
        messages.value.push({
          id: Date.now().toString(),
          roomId: currentRoom.value?.id || '',
          userId: 'system',
          username: '系统',
          content: `${data.user.username} 离开了房间`,
          timestamp: Date.now(),
          type: 'system'
        });
      }
      break;
      
    case 'user_list':
      if (data.users) {
        onlineUsers.value = data.users;
      }
      break;
  }
}

// 发送消息
function sendMessage() {
  const content = messageInput.value.trim();
  if (!content || !ws.value) return;
  
  ws.value.send(JSON.stringify({
    type: 'message',
    content
  }));
  
  messageInput.value = '';
}

// 创建房间
async function handleCreateRoom(data: { name: string; password?: string }) {
  try {
    const response = await fetch('/api/rooms', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token.value}`
      },
      body: JSON.stringify(data)
    });
    
    if (response.ok) {
      await loadRooms();
      const room = await response.json();
      if (room.room) {
        await joinRoom(room.room.id, room.room.name);
      }
    }
  } catch (error) {
    console.error('创建房间失败:', error);
  }
  
  showCreateRoomModal.value = false;
}

// 保存设置
function handleSaveSettings(newSettings: UserSettings) {
  settings.value = newSettings;
  username.value = newSettings.username;
  localStorage.setItem('username', newSettings.username);
  
  if (newSettings.background) {
    localStorage.setItem('background', newSettings.background);
  } else {
    localStorage.removeItem('background');
  }
  
  localStorage.setItem('opacity', newSettings.opacity.toString());
}

// 更新消息计数
function updateMessageCount() {
  const storedCount = parseInt(localStorage.getItem('totalMessages') || '0');
  const newCount = storedCount + 1;
  localStorage.setItem('totalMessages', newCount.toString());
  
  if (newCount >= 10) {
    const task = tasks.value.find(t => t.id === 2);
    if (task) task.completed = true;
  }
}

// 滚动到底部
function scrollToBottom() {
  const container = document.querySelector('.messages-container');
  if (container) {
    container.scrollTop = container.scrollHeight;
  }
}

// 在线时长追踪
let onlineTimeInterval: number;

function startOnlineTimeTracker() {
  onlineTimeInterval = setInterval(() => {
    const storedMinutes = parseInt(localStorage.getItem('onlineMinutes') || '0');
    const newMinutes = storedMinutes + 1;
    localStorage.setItem('onlineMinutes', newMinutes.toString());
    onlineTime.value = newMinutes;
  }, 60000);
}

// 生命周期
onMounted(() => {
  // 检查本地存储的 token
  const storedToken = localStorage.getItem('token');
  const storedUserId = localStorage.getItem('userId');
  const storedUsername = localStorage.getItem('username');
  
  if (storedToken && storedUserId && storedUsername) {
    token.value = storedToken;
    userId.value = storedUserId;
    username.value = storedUsername;
    isAuthenticated.value = true;
    
    loadRooms();
    loadUserStats();
  }
  
  // 加载用户设置
  const background = localStorage.getItem('background');
  const opacity = localStorage.getItem('opacity');
  
  if (background) settings.value.background = background;
  if (opacity) settings.value.opacity = parseInt(opacity);
  
  // 启动在线时长追踪
  startOnlineTimeTracker();
});

onUnmounted(() => {
  if (ws.value) {
    ws.value.close();
  }
  clearInterval(onlineTimeInterval);
});
</script>

<style scoped>
/* 全局样式在 style.css 中 */
</style>