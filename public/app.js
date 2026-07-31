class ChatApp {
  constructor() {
    this.ws = null;
    this.currentRoom = null;
    this.userId = this.getUserId();
    this.username = this.getUsername();
    this.messageCount = 0;
    this.joinStartTime = null;
    
    this.init();
  }
  
  init() {
    this.loadUserSettings();
    this.loadRooms();
    this.setupEventListeners();
    this.startOnlineTimeTracker();
  }
  
  // 用户 ID 管理
  getUserId() {
    let userId = localStorage.getItem('userId');
    if (!userId) {
      userId = this.generateUUID();
      localStorage.setItem('userId', userId);
    }
    return userId;
  }
  
  getUsername() {
    let username = localStorage.getItem('username');
    if (!username) {
      username = `用户${Math.floor(Math.random() * 10000)}`;
      localStorage.setItem('username', username);
    }
    return username;
  }
  
  generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }
  
  // 加载用户设置
  loadUserSettings() {
    document.getElementById('userName').textContent = this.username;
    document.getElementById('userAvatar').textContent = this.username.charAt(0).toUpperCase();
    
    const background = localStorage.getItem('background');
    const opacity = localStorage.getItem('opacity') || 100;
    
    if (background) {
      document.body.style.backgroundImage = `url(${background})`;
      document.body.style.backgroundSize = 'cover';
      document.body.style.backgroundPosition = 'center';
    }
    
    document.querySelector('.app-container').style.opacity = opacity / 100;
  }
  
  // 加载房间列表
  async loadRooms() {
    try {
      const response = await fetch('/api/rooms');
      const rooms = await response.json();
      
      this.renderRooms(rooms);
    } catch (error) {
      console.error('加载房间失败:', error);
    }
  }
  
  renderRooms(rooms) {
    const roomsList = document.getElementById('roomsList');
    roomsList.innerHTML = '';
    
    rooms.forEach(room => {
      const roomEl = document.createElement('div');
      roomEl.className = 'room-item';
      roomEl.dataset.roomId = room.id;
      roomEl.innerHTML = `
        <div class="room-item-name">${room.name}</div>
        <div class="room-item-users">${room.userCount} 人在线</div>
      `;
      
      roomEl.addEventListener('click', () => this.joinRoom(room.id, room.name));
      roomsList.appendChild(roomEl);
    });
  }
  
  // 加入房间
  async joinRoom(roomId, roomName) {
    if (this.currentRoom === roomId) return;
    
    // 断开之前的连接
    if (this.ws) {
      this.ws.close();
    }
    
    this.currentRoom = roomId;
    
    // 更新 UI
    document.querySelectorAll('.room-item').forEach(el => {
      el.classList.remove('active');
      if (el.dataset.roomId === roomId) {
        el.classList.add('active');
      }
    });
    
    document.getElementById('currentRoomName').textContent = roomName;
    document.getElementById('inputArea').style.display = 'flex';
    
    // 创建房间（如果不存在）
    try {
      await fetch(`/api/room/${roomId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: roomName,
          userId: this.userId
        })
      });
    } catch (error) {
      console.error('创建房间失败:', error);
    }
    
    // 加载历史消息
    await this.loadMessages(roomId);
    
    // 建立 WebSocket 连接
    this.connectWebSocket(roomId);
    
    // 记录加入时间
    this.joinStartTime = Date.now();
  }
  
  // 加载历史消息
  async loadMessages(roomId) {
    try {
      const response = await fetch(`/api/room/${roomId}/messages?limit=50`);
      const messages = await response.json();
      
      const container = document.getElementById('messagesContainer');
      container.innerHTML = '';
      
      messages.forEach(msg => this.displayMessage(msg));
      
      this.scrollToBottom();
    } catch (error) {
      console.error('加载消息失败:', error);
    }
  }
  
  // 连接 WebSocket
  connectWebSocket(roomId) {
    const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/api/room/${roomId}/connect?userId=${this.userId}&username=${encodeURIComponent(this.username)}`;
    
    this.ws = new WebSocket(wsUrl);
    
    this.ws.onopen = () => {
      console.log('WebSocket 已连接');
    };
    
    this.ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      this.handleWebSocketMessage(data);
    };
    
    this.ws.onerror = (error) => {
      console.error('WebSocket 错误:', error);
    };
    
    this.ws.onclose = () => {
      console.log('WebSocket 已断开');
    };
  }
  
  // 处理 WebSocket 消息
  handleWebSocketMessage(data) {
    switch (data.type) {
      case 'connected':
        this.updateRoomInfo(data.room);
        break;
        
      case 'message':
        this.displayMessage(data.message);
        this.messageCount++;
        this.updateMessageCount();
        this.scrollToBottom();
        break;
        
      case 'user_joined':
        this.displaySystemMessage(`${data.user.username} 加入了房间`);
        this.updateOnlineUsers();
        break;
        
      case 'user_left':
        this.displaySystemMessage(`${data.user.username} 离开了房间`);
        this.updateOnlineUsers();
        break;
        
      case 'user_list':
        this.renderOnlineUsers(data.users);
        break;
        
      case 'user_typing':
        // 显示正在输入提示
        break;
    }
  }
  
  // 显示消息
  displayMessage(msg) {
    const container = document.getElementById('messagesContainer');
    
    const messageEl = document.createElement('div');
    messageEl.className = `message ${msg.userId === this.userId ? 'own' : ''}`;
    
    const time = new Date(msg.timestamp).toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit'
    });
    
    messageEl.innerHTML = `
      <div class="message-header">
        <span class="message-username">${msg.username}</span>
        <span class="message-time">${time}</span>
      </div>
      <div class="message-content">${this.escapeHtml(msg.content)}</div>
    `;
    
    container.appendChild(messageEl);
  }
  
  // 显示系统消息
  displaySystemMessage(text) {
    const container = document.getElementById('messagesContainer');
    
    const messageEl = document.createElement('div');
    messageEl.className = 'system-message';
    messageEl.textContent = text;
    
    container.appendChild(messageEl);
    this.scrollToBottom();
  }
  
  // 更新房间信息
  updateRoomInfo(room) {
    if (!room) return;
    
    document.getElementById('currentRoomName').textContent = room.name;
  }
  
  // 更新在线用户
  async updateOnlineUsers() {
    if (!this.currentRoom) return;
    
    try {
      const response = await fetch(`/api/room/${this.currentRoom}/users`);
      const users = await response.json();
      this.renderOnlineUsers(users);
      
      document.getElementById('currentRoomUsers').textContent = `${users.length} 人在线`;
    } catch (error) {
      console.error('获取在线用户失败:', error);
    }
  }
  
  // 渲染在线用户列表
  renderOnlineUsers(users) {
    const usersList = document.getElementById('usersList');
    usersList.innerHTML = '';
    
    users.forEach(user => {
      const userEl = document.createElement('div');
      userEl.className = 'user-item';
      userEl.innerHTML = `
        <div class="user-avatar-small">${user.username.charAt(0).toUpperCase()}</div>
        <span>${user.username}</span>
      `;
      usersList.appendChild(userEl);
    });
    
    document.getElementById('currentRoomUsers').textContent = `${users.length} 人在线`;
  }
  
  // 发送消息
  sendMessage() {
    const input = document.getElementById('messageInput');
    const content = input.value.trim();
    
    if (!content || !this.ws) return;
    
    this.ws.send(JSON.stringify({
      type: 'message',
      content
    }));
    
    input.value = '';
  }
  
  // 设置事件监听器
  setupEventListeners() {
    // 发送消息
    document.getElementById('sendBtn').addEventListener('click', () => this.sendMessage());
    
    document.getElementById('messageInput').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.sendMessage();
      }
    });
    
    // 创建房间
    document.getElementById('createRoomBtn').addEventListener('click', () => {
      document.getElementById('createRoomModal').style.display = 'flex';
    });
    
    document.getElementById('cancelCreateRoom').addEventListener('click', () => {
      document.getElementById('createRoomModal').style.display = 'none';
    });
    
    document.getElementById('confirmCreateRoom').addEventListener('click', () => {
      const roomName = document.getElementById('newRoomName').value.trim();
      if (roomName) {
        this.createNewRoom(roomName);
        document.getElementById('createRoomModal').style.display = 'none';
        document.getElementById('newRoomName').value = '';
      }
    });
    
    // 设置
    document.getElementById('settingsBtn').addEventListener('click', () => {
      document.getElementById('settingsUsername').value = this.username;
      document.getElementById('settingsBackground').value = localStorage.getItem('background') || '';
      document.getElementById('settingsOpacity').value = localStorage.getItem('opacity') || 100;
      document.getElementById('settingsModal').style.display = 'flex';
    });
    
    document.getElementById('cancelSettings').addEventListener('click', () => {
      document.getElementById('settingsModal').style.display = 'none';
    });
    
    document.getElementById('saveSettings').addEventListener('click', () => {
      this.saveSettings();
      document.getElementById('settingsModal').style.display = 'none';
    });
  }
  
  // 创建新房间
  async createNewRoom(roomName) {
    const roomId = roomName.toLowerCase().replace(/\s+/g, '-');
    
    try {
      const response = await fetch(`/api/room/${roomId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: roomName,
          userId: this.userId
        })
      });
      
      if (response.ok) {
        await this.loadRooms();
        this.joinRoom(roomId, roomName);
      }
    } catch (error) {
      console.error('创建房间失败:', error);
    }
  }
  
  // 保存设置
  saveSettings() {
    const username = document.getElementById('settingsUsername').value.trim();
    const background = document.getElementById('settingsBackground').value.trim();
    const opacity = document.getElementById('settingsOpacity').value;
    
    if (username && username !== this.username) {
      this.username = username;
      localStorage.setItem('username', username);
      document.getElementById('userName').textContent = username;
      document.getElementById('userAvatar').textContent = username.charAt(0).toUpperCase();
    }
    
    if (background) {
      localStorage.setItem('background', background);
      document.body.style.backgroundImage = `url(${background})`;
      document.body.style.backgroundSize = 'cover';
      document.body.style.backgroundPosition = 'center';
    } else {
      localStorage.removeItem('background');
      document.body.style.backgroundImage = '';
    }
    
    localStorage.setItem('opacity', opacity);
    document.querySelector('.app-container').style.opacity = opacity / 100;
  }
  
  // 更新消息计数
  updateMessageCount() {
    const storedCount = parseInt(localStorage.getItem('totalMessages') || 0);
    const newCount = storedCount + 1;
    localStorage.setItem('totalMessages', newCount.toString());
    document.getElementById('messageCount').textContent = newCount;
    
    // 更新任务状态
    if (newCount >= 10) {
      const taskEl = document.getElementById('taskSend10');
      taskEl.classList.add('completed');
      taskEl.querySelector('.task-check').textContent = '✓';
    }
  }
  
  // 在线时长追踪
  startOnlineTimeTracker() {
    setInterval(() => {
      const storedMinutes = parseInt(localStorage.getItem('onlineMinutes') || 0);
      const newMinutes = storedMinutes + 1;
      localStorage.setItem('onlineMinutes', newMinutes.toString());
      
      const hours = Math.floor(newMinutes / 60);
      const minutes = newMinutes % 60;
      
      document.getElementById('onlineTime').textContent = hours > 0 
        ? `${hours}小时${minutes}分钟` 
        : `${minutes}分钟`;
    }, 60000); // 每分钟更新一次
  }
  
  // 滚动到底部
  scrollToBottom() {
    const container = document.getElementById('messagesContainer');
    container.scrollTop = container.scrollHeight;
  }
  
  // HTML 转义
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// 初始化应用
document.addEventListener('DOMContentLoaded', () => {
  new ChatApp();
});