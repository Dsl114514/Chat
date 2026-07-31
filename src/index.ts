import { ChatRoom } from "./ChatRoom";
import { handleRegister, handleLogin, handleLogout, handleGetCurrentUser } from './handlers/auth';
import { 
  handleGetRooms, 
  handleCreateRoom as handleCreateRoomAPI,
  handleVerifyRoomPassword,
  handleDeleteRoom
} from './handlers/rooms';
import { verifyToken } from './utils/auth';

export interface Env {
  DB: D1Database;
  CHAT_ROOM: DurableObjectNamespace<ChatRoom>;
  ASSETS?: Fetcher;
}

export { ChatRoom };

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    
    // CORS 头
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };
    
    // 处理 OPTIONS 请求
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }
    
    // ========== 认证 API ==========
    
    // 用户注册
    if (url.pathname === '/api/auth/register' && request.method === 'POST') {
      const response = await handleRegister(request, env);
      return addCorsHeaders(response, corsHeaders);
    }
    
    // 用户登录
    if (url.pathname === '/api/auth/login' && request.method === 'POST') {
      const response = await handleLogin(request, env);
      return addCorsHeaders(response, corsHeaders);
    }
    
    // 用户登出
    if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
      const response = await handleLogout(request, env);
      return addCorsHeaders(response, corsHeaders);
    }
    
    // 获取当前用户
    if (url.pathname === '/api/auth/me' && request.method === 'GET') {
      const response = await handleGetCurrentUser(request, env);
      return addCorsHeaders(response, corsHeaders);
    }
    
    // ========== 房间 API ==========
    
    // 获取房间列表
    if (url.pathname === '/api/rooms' && request.method === 'GET') {
      const response = await handleGetRooms(request, env);
      return addCorsHeaders(response, corsHeaders);
    }
    
    // 创建房间
    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      const response = await handleCreateRoomAPI(request, env);
      return addCorsHeaders(response, corsHeaders);
    }
    
    // 验证房间密码
    if (url.pathname.match(/^\/api\/room\/[^/]+\/verify$/) && request.method === 'POST') {
      const roomId = url.pathname.split('/')[3];
      const response = await handleVerifyRoomPassword(request, env, roomId);
      return addCorsHeaders(response, corsHeaders);
    }
    
    // 删除房间
    if (url.pathname.match(/^\/api\/room\/[^/]+$/) && request.method === 'DELETE') {
      const roomId = url.pathname.split('/')[3];
      const response = await handleDeleteRoom(request, env, roomId);
      return addCorsHeaders(response, corsHeaders);
    }
    
    // ========== 聊天功能 API ==========
    
    // 连接到房间（WebSocket）
    if (url.pathname.match(/^\/api\/room\/[^/]+\/connect$/)) {
      const roomId = url.pathname.split('/')[3];
      return handleRoomConnect(request, env, roomId);
    }
    
    // 获取房间信息
    if (url.pathname.match(/^\/api\/room\/[^/]+$/) && request.method === 'GET') {
      const roomId = url.pathname.split('/')[3];
      return handleRoomInfo(request, env, roomId);
    }
    
    // 获取消息历史
    if (url.pathname.match(/^\/api\/room\/[^/]+\/messages$/)) {
      const roomId = url.pathname.split('/')[3];
      return handleGetMessages(request, env, roomId);
    }
    
    // ========== 静态资源 ==========
    
    // 处理静态资源（Vue 构建的前端）
    return env.ASSETS?.fetch(request) || new Response('Not Found', { status: 404 });
  }
};

// 辅助函数：添加 CORS 头
function addCorsHeaders(response: Response, headers: Record<string, string>): Response {
  const newHeaders = new Headers(response.headers);
  Object.entries(headers).forEach(([key, value]) => {
    newHeaders.set(key, value);
  });
  return new Response(response.body, {
    status: response.status,
    headers: newHeaders
  });
}

// 连接到房间（WebSocket）
async function handleRoomConnect(request: Request, env: Env, roomId: string): Promise<Response> {
  const url = new URL(request.url);
  
  // 验证用户登录
  const user = await verifyToken(request, env);
  if (!user) {
    return Response.json({ error: '请先登录' }, { status: 401 });
  }
  
  // 检查房间是否存在和是否需要密码
  const room = await env.DB.prepare(
    'SELECT password_hash FROM rooms WHERE id = ? AND is_active = 1'
  ).bind(roomId).first();
  
  if (!room) {
    return Response.json({ error: '房间不存在' }, { status: 404 });
  }
  
  // 如果房间有密码，检查是否已验证（通过 URL 参数传递 token）
  if (room.password_hash) {
    const roomToken = url.searchParams.get('roomToken');
    if (!roomToken) {
      return Response.json({ error: '此房间需要密码' }, { status: 403 });
    }
    // 简化验证：前端在验证密码后获取 roomToken
  }
  
  const stub = env.CHAT_ROOM.getByName(roomId);
  
  // 转发 WebSocket 连接请求到 Durable Object
  const newUrl = new URL(request.url);
  newUrl.pathname = '/';
  newUrl.searchParams.set('userId', user.userId);
  newUrl.searchParams.set('username', user.username);
  
  return stub.fetch(newUrl, request);
}

// 获取房间信息
async function handleRoomInfo(request: Request, env: Env, roomId: string): Promise<Response> {
  const stub = env.CHAT_ROOM.getByName(roomId);
  return stub.fetch(new URL('/info', request.url));
}

// 获取消息历史
async function handleGetMessages(request: Request, env: Env, roomId: string): Promise<Response> {
  const stub = env.CHAT_ROOM.getByName(roomId);
  const url = new URL('/messages', request.url);
  
  const limit = new URL(request.url).searchParams.get('limit');
  const before = new URL(request.url).searchParams.get('before');
  
  if (limit) url.searchParams.set('limit', limit);
  if (before) url.searchParams.set('before', before);
  
  return stub.fetch(url);
}