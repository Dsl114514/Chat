import { DurableObject } from "cloudflare:workers";

interface Message {
  id: string;
  roomId: string;
  userId: string;
  username: string;
  content: string;
  timestamp: number;
  type: 'text' | 'system';
}

interface User {
  id: string;
  username: string;
  joinedAt: number;
}

interface RoomState {
  id: string;
  name: string;
  createdAt: number;
  createdBy: string;
}

export class ChatRoom extends DurableObject<Env> {
  private sessions: Map<WebSocket, User> = new Map();
  private roomState: RoomState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    
    // 初始化数据库表
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS messages (
          id TEXT PRIMARY KEY,
          roomId TEXT NOT NULL,
          userId TEXT NOT NULL,
          username TEXT NOT NULL,
          content TEXT NOT NULL,
          timestamp INTEGER NOT NULL,
          type TEXT DEFAULT 'text'
        )
      `);
      
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room_info (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          createdAt INTEGER NOT NULL,
          createdBy TEXT NOT NULL
        )
      `);
      
      // 加载房间状态
      const roomData = this.ctx.storage.sql.exec<RoomState>(
        "SELECT * FROM room_info LIMIT 1"
      ).toArray();
      
      if (roomData.length > 0) {
        this.roomState = roomData[0];
      }
    });
  }

  // 处理 WebSocket 连接
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    
    // 处理 WebSocket 升级请求
    if (request.headers.get("Upgrade") === "websocket") {
      const { userId, username } = await this.parseUserInfo(request);
      
      // 创建 WebSocket 对
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      
      // 接受连接
      this.handleSession(server, userId, username);
      
      return new Response(null, { status: 101, webSocket: client });
    }
    
    // REST API 端点
    if (url.pathname === "/create") {
      return this.handleCreateRoom(request);
    }
    
    if (url.pathname === "/info") {
      return this.handleGetRoomInfo();
    }
    
    if (url.pathname === "/messages") {
      return this.handleGetMessages(url);
    }
    
    if (url.pathname === "/users") {
      return this.handleGetUsers();
    }
    
    return new Response("Not Found", { status: 404 });
  }

  // 创建房间
  private async handleCreateRoom(request: Request): Promise<Response> {
    const { name, userId } = await request.json() as { name: string; userId: string };
    
    if (this.roomState) {
      return Response.json({ 
        success: true, 
        room: this.roomState 
      });
    }
    
    const roomId = this.ctx.id.name || "default";
    const roomInfo: RoomState = {
      id: roomId,
      name,
      createdAt: Date.now(),
      createdBy: userId
    };
    
    this.ctx.storage.sql.exec(
      "INSERT INTO room_info (id, name, createdAt, createdBy) VALUES (?, ?, ?, ?)",
      roomInfo.id,
      roomInfo.name,
      roomInfo.createdAt,
      roomInfo.createdBy
    );
    
    this.roomState = roomInfo;
    
    return Response.json({ success: true, room: roomInfo });
  }

  // 获取房间信息
  private async handleGetRoomInfo(): Promise<Response> {
    if (!this.roomState) {
      return Response.json({ error: "房间不存在" }, { status: 404 });
    }
    
    const userCount = this.sessions.size;
    
    return Response.json({
      ...this.roomState,
      userCount
    });
  }

  // 获取消息历史
  private async handleGetMessages(url: URL): Promise<Response> {
    const limit = parseInt(url.searchParams.get("limit") || "50");
    const before = url.searchParams.get("before");
    
    let query = "SELECT * FROM messages ORDER BY timestamp DESC LIMIT ?";
    const params: (string | number)[] = [limit];
    
    if (before) {
      query = "SELECT * FROM messages WHERE timestamp < ? ORDER BY timestamp DESC LIMIT ?";
      params.unshift(parseInt(before), limit);
    }
    
    const messages = this.ctx.storage.sql.exec<Message>(query, ...params).toArray();
    
    return Response.json(messages.reverse());
  }

  // 获取在线用户列表
  private async handleGetUsers(): Promise<Response> {
    const users = Array.from(this.sessions.values());
    return Response.json(users);
  }

  // 处理 WebSocket 会话
  private handleSession(ws: WebSocket, userId: string, username: string) {
    // 接受连接
    ws.accept();
    
    const user: User = {
      id: userId,
      username,
      joinedAt: Date.now()
    };
    
    this.sessions.set(ws, user);
    
    // 发送欢迎消息
    this.sendToSocket(ws, {
      type: "connected",
      user,
      room: this.roomState
    });
    
    // 广播用户加入
    this.broadcast({
      type: "user_joined",
      user
    }, ws);
    
    // 发送在线用户列表
    this.sendToSocket(ws, {
      type: "user_list",
      users: Array.from(this.sessions.values())
    });
    
    // 处理消息
    ws.addEventListener("message", async (event) => {
      try {
        const data = JSON.parse(event.data as string);
        await this.handleMessage(ws, data);
      } catch (error) {
        console.error("消息处理错误:", error);
      }
    });
    
    // 处理关闭
    ws.addEventListener("close", () => {
      this.sessions.delete(ws);
      this.broadcast({
        type: "user_left",
        user
      });
    });
    
    // 处理错误
    ws.addEventListener("error", (error) => {
      console.error("WebSocket 错误:", error);
      this.sessions.delete(ws);
    });
  }

  // 处理收到的消息
  private async handleMessage(ws: WebSocket, data: any) {
    const user = this.sessions.get(ws);
    if (!user) return;
    
    switch (data.type) {
      case "message":
        await this.handleChatMessage(ws, data.content);
        break;
        
      case "typing":
        this.broadcast({
          type: "user_typing",
          userId: user.id,
          username: user.username
        }, ws);
        break;
    }
  }

  // 处理聊天消息
  private async handleChatMessage(ws: WebSocket, content: string) {
    const user = this.sessions.get(ws);
    if (!user || !this.roomState) return;
    
    const message: Message = {
      id: crypto.randomUUID(),
      roomId: this.roomState.id,
      userId: user.id,
      username: user.username,
      content,
      timestamp: Date.now(),
      type: 'text'
    };
    
    // 保存消息到数据库
    this.ctx.storage.sql.exec(
      "INSERT INTO messages (id, roomId, userId, username, content, timestamp, type) VALUES (?, ?, ?, ?, ?, ?, ?)",
      message.id,
      message.roomId,
      message.userId,
      message.username,
      message.content,
      message.timestamp,
      message.type
    );
    
    // 广播消息
    this.broadcast({
      type: "message",
      message
    });
  }

  // 广播消息给所有用户
  private broadcast(message: any, exclude?: WebSocket) {
    for (const [ws] of this.sessions) {
      if (ws !== exclude) {
        this.sendToSocket(ws, message);
      }
    }
  }

  // 发送消息到单个 WebSocket
  private sendToSocket(ws: WebSocket, message: any) {
    try {
      ws.send(JSON.stringify(message));
    } catch (error) {
      console.error("发送消息失败:", error);
    }
  }

  // 解析用户信息
  private async parseUserInfo(request: Request): Promise<{ userId: string; username: string }> {
    const url = new URL(request.url);
    const userId = url.searchParams.get("userId") || crypto.randomUUID();
    const username = url.searchParams.get("username") || `用户${Math.floor(Math.random() * 10000)}`;
    
    return { userId, username };
  }
}

export interface Env {
  CHAT_ROOM: DurableObjectNamespace<ChatRoom>;
}