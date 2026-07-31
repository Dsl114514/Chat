// 消息类型
export interface Message {
  id: string;
  roomId: string;
  userId: string;
  username: string;
  content: string;
  timestamp: number;
  type: 'text' | 'system';
}

// 用户类型
export interface User {
  id: string;
  username: string;
  joinedAt: number;
}

// 房间类型
export interface Room {
  id: string;
  name: string;
  createdAt: number;
  createdBy: string;
  userCount?: number;
}

// 用户设置
export interface UserSettings {
  username: string;
  background?: string;
  opacity: number;
}

// WebSocket 消息类型
export type WebSocketMessageType = 
  | 'connected'
  | 'message'
  | 'user_joined'
  | 'user_left'
  | 'user_list'
  | 'user_typing';

export interface WebSocketMessage {
  type: WebSocketMessageType;
  message?: Message;
  user?: User;
  users?: User[];
  room?: Room;
  userId?: string;
  username?: string;
}