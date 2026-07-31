import { Env } from '../index';
import { generateSalt, hashPassword, verifyPassword } from '../utils/crypto';
import { verifyToken } from '../utils/auth';

/**
 * 获取房间列表
 */
export async function handleGetRooms(request: Request, env: Env): Promise<Response> {
  try {
    const rooms = await env.DB.prepare(
      'SELECT id, name, created_by, created_at FROM rooms WHERE is_active = 1 ORDER BY created_at DESC'
    ).all();
    
    // 获取每个房间的在线人数（从 Durable Objects）
    const roomsWithCount = await Promise.all(
      rooms.results.map(async (room: any) => {
        try {
          const stub = env.CHAT_ROOM.getByName(room.id);
          const infoResponse = await stub.fetch(new URL('/info', request.url));
          const info = await infoResponse.json() as { userCount?: number };
          
          return {
            ...room,
            userCount: info.userCount || 0,
            hasPassword: !!room.password_hash
          };
        } catch (error) {
          return {
            ...room,
            userCount: 0,
            hasPassword: !!room.password_hash
          };
        }
      })
    );
    
    return Response.json(roomsWithCount);
    
  } catch (error) {
    console.error('获取房间列表失败:', error);
    return Response.json({ error: '获取房间列表失败' }, { status: 500 });
  }
}

/**
 * 创建房间
 */
export async function handleCreateRoom(request: Request, env: Env): Promise<Response> {
  try {
    // 验证用户登录
    const user = await verifyToken(request, env);
    if (!user) {
      return Response.json({ error: '请先登录' }, { status: 401 });
    }
    
    const { name, password } = await request.json() as { name: string; password?: string };
    
    if (!name || name.trim().length === 0) {
      return Response.json({ error: '房间名称不能为空' }, { status: 400 });
    }
    
    // 生成房间 ID
    const roomId = name.toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
      .substring(0, 50);
    
    // 检查房间是否已存在
    const existingRoom = await env.DB.prepare(
      'SELECT id FROM rooms WHERE id = ? OR name = ?'
    ).bind(roomId, name).first();
    
    if (existingRoom) {
      return Response.json({ error: '房间名称已存在' }, { status: 409 });
    }
    
    let passwordHash = null;
    let passwordSalt = null;
    
    // 如果设置了密码，进行哈希
    if (password && password.trim().length > 0) {
      passwordSalt = await generateSalt();
      passwordHash = await hashPassword(password, passwordSalt);
    }
    
    const createdAt = Date.now();
    
    // 插入房间数据
    await env.DB.prepare(
      'INSERT INTO rooms (id, name, password_hash, password_salt, created_by, created_at, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)'
    ).bind(roomId, name, passwordHash, passwordSalt, user.userId, createdAt).run();
    
    // 初始化 Durable Object
    const stub = env.CHAT_ROOM.getByName(roomId);
    await stub.fetch(new URL('/create', request.url), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        userId: user.userId
      })
    });
    
    return Response.json({
      success: true,
      room: {
        id: roomId,
        name,
        hasPassword: !!passwordHash
      }
    });
    
  } catch (error) {
    console.error('创建房间失败:', error);
    return Response.json({ error: '创建房间失败' }, { status: 500 });
  }
}

/**
 * 验证房间密码
 */
export async function handleVerifyRoomPassword(
  request: Request,
  env: Env,
  roomId: string
): Promise<Response> {
  try {
    // 验证用户登录
    const user = await verifyToken(request, env);
    if (!user) {
      return Response.json({ error: '请先登录' }, { status: 401 });
    }
    
    const { password } = await request.json() as { password: string };
    
    // 查询房间
    const room = await env.DB.prepare(
      'SELECT password_hash, password_salt FROM rooms WHERE id = ? AND is_active = 1'
    ).bind(roomId).first();
    
    if (!room) {
      return Response.json({ error: '房间不存在' }, { status: 404 });
    }
    
    // 如果房间没有密码，直接返回成功
    if (!room.password_hash) {
      return Response.json({ success: true });
    }
    
    // 验证密码
    const isValid = await verifyPassword(password, room.password_salt as string, room.password_hash as string);
    
    if (!isValid) {
      return Response.json({ error: '房间密码错误' }, { status: 403 });
    }
    
    return Response.json({ success: true });
    
  } catch (error) {
    console.error('验证房间密码失败:', error);
    return Response.json({ error: '验证失败' }, { status: 500 });
  }
}

/**
 * 删除房间（仅创建者可删除）
 */
export async function handleDeleteRoom(
  request: Request,
  env: Env,
  roomId: string
): Promise<Response> {
  try {
    // 验证用户登录
    const user = await verifyToken(request, env);
    if (!user) {
      return Response.json({ error: '请先登录' }, { status: 401 });
    }
    
    // 查询房间
    const room = await env.DB.prepare(
      'SELECT created_by FROM rooms WHERE id = ?'
    ).bind(roomId).first();
    
    if (!room) {
      return Response.json({ error: '房间不存在' }, { status: 404 });
    }
    
    // 验证权限（仅创建者可删除）
    if (room.created_by !== user.userId) {
      return Response.json({ error: '无权限删除此房间' }, { status: 403 });
    }
    
    // 标记房间为已删除
    await env.DB.prepare(
      'UPDATE rooms SET is_active = 0 WHERE id = ?'
    ).bind(roomId).run();
    
    return Response.json({ success: true });
    
  } catch (error) {
    console.error('删除房间失败:', error);
    return Response.json({ error: '删除房间失败' }, { status: 500 });
  }
}