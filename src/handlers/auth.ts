import { Env } from '../index';
import { generateSalt, hashPassword, verifyPassword, generateToken } from '../utils/crypto';

/**
 * 用户注册
 */
export async function handleRegister(request: Request, env: Env): Promise<Response> {
  try {
    const { username, password } = await request.json() as { username: string; password: string };
    
    // 验证输入
    if (!username || !password) {
      return Response.json({ error: '用户名和密码不能为空' }, { status: 400 });
    }
    
    if (username.length < 3 || username.length > 20) {
      return Response.json({ error: '用户名长度必须在3-20个字符之间' }, { status: 400 });
    }
    
    if (password.length < 6) {
      return Response.json({ error: '密码长度至少6个字符' }, { status: 400 });
    }
    
    // 检查用户名是否已存在
    const existingUser = await env.DB.prepare(
      'SELECT id FROM users WHERE username = ?'
    ).bind(username).first();
    
    if (existingUser) {
      return Response.json({ error: '用户名已存在' }, { status: 409 });
    }
    
    // 哈希密码
    const salt = await generateSalt();
    const passwordHash = await hashPassword(password, salt);
    
    // 生成用户 ID
    const userId = crypto.randomUUID();
    const createdAt = Date.now();
    
    // 插入用户数据
    await env.DB.prepare(
      'INSERT INTO users (id, username, password_hash, password_salt, created_at, points, message_count, online_minutes) VALUES (?, ?, ?, ?, ?, 0, 0, 0)'
    ).bind(userId, username, passwordHash, salt, createdAt).run();
    
    // 创建 session
    const token = generateToken();
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7天
    
    await env.DB.prepare(
      'INSERT INTO sessions (token, user_id, username, created_at, expires_at) VALUES (?, ?, ?, ?, ?)'
    ).bind(token, userId, username, createdAt, expiresAt).run();
    
    return Response.json({
      success: true,
      user: {
        id: userId,
        username,
        token
      }
    });
    
  } catch (error) {
    console.error('注册失败:', error);
    return Response.json({ error: '注册失败，请稍后重试' }, { status: 500 });
  }
}

/**
 * 用户登录
 */
export async function handleLogin(request: Request, env: Env): Promise<Response> {
  try {
    const { username, password } = await request.json() as { username: string; password: string };
    
    if (!username || !password) {
      return Response.json({ error: '用户名和密码不能为空' }, { status: 400 });
    }
    
    // 查询用户
    const user = await env.DB.prepare(
      'SELECT id, username, password_hash, password_salt FROM users WHERE username = ?'
    ).bind(username).first();
    
    if (!user) {
      return Response.json({ error: '用户名或密码错误' }, { status: 401 });
    }
    
    // 验证密码
    const isValid = await verifyPassword(password, user.password_salt, user.password_hash);
    
    if (!isValid) {
      return Response.json({ error: '用户名或密码错误' }, { status: 401 });
    }
    
    // 删除旧的 session
    await env.DB.prepare(
      'DELETE FROM sessions WHERE user_id = ?'
    ).bind(user.id).run();
    
    // 创建新 session
    const token = generateToken();
    const createdAt = Date.now();
    const expiresAt = createdAt + 7 * 24 * 60 * 60 * 1000; // 7天
    
    await env.DB.prepare(
      'INSERT INTO sessions (token, user_id, username, created_at, expires_at) VALUES (?, ?, ?, ?, ?)'
    ).bind(token, user.id, user.username, createdAt, expiresAt).run();
    
    // 更新最后登录时间
    await env.DB.prepare(
      'UPDATE users SET last_login = ? WHERE id = ?'
    ).bind(createdAt, user.id).run();
    
    return Response.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        token
      }
    });
    
  } catch (error) {
    console.error('登录失败:', error);
    return Response.json({ error: '登录失败，请稍后重试' }, { status: 500 });
  }
}

/**
 * 用户登出
 */
export async function handleLogout(request: Request, env: Env): Promise<Response> {
  try {
    const authHeader = request.headers.get('Authorization');
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
    }
    
    return Response.json({ success: true });
    
  } catch (error) {
    console.error('登出失败:', error);
    return Response.json({ error: '登出失败' }, { status: 500 });
  }
}

/**
 * 获取当前用户信息
 */
export async function handleGetCurrentUser(request: Request, env: Env): Promise<Response> {
  try {
    const authHeader = request.headers.get('Authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return Response.json({ error: '未登录' }, { status: 401 });
    }
    
    const token = authHeader.substring(7);
    
    // 查询 session
    const session = await env.DB.prepare(
      'SELECT user_id, username FROM sessions WHERE token = ? AND expires_at > ?'
    ).bind(token, Date.now()).first();
    
    if (!session) {
      return Response.json({ error: '登录已过期' }, { status: 401 });
    }
    
    // 获取用户详细信息
    const user = await env.DB.prepare(
      'SELECT id, username, points, message_count, online_minutes FROM users WHERE id = ?'
    ).bind(session.user_id).first();
    
    return Response.json({
      success: true,
      user
    });
    
  } catch (error) {
    console.error('获取用户信息失败:', error);
    return Response.json({ error: '获取用户信息失败' }, { status: 500 });
  }
}