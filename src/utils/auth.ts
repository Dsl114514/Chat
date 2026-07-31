/**
 * 用户认证中间件
 */

export interface UserSession {
  userId: string;
  username: string;
  token: string;
  expiresAt: number;
}

// Session 存储（使用 Durable Objects 或 KV）
// 这里简化为内存存储，实际应使用 Durable Objects

// 验证请求中的 token
export async function verifyToken(
  request: Request,
  env: any
): Promise<{ userId: string; username: string } | null> {
  const authHeader = request.headers.get('Authorization');
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    // 尝试从 Cookie 获取
    const cookie = request.headers.get('Cookie');
    if (!cookie) return null;
    
    const tokenMatch = cookie.match(/token=([^;]+)/);
    if (!tokenMatch) return null;
    
    const token = tokenMatch[1];
    return await validateToken(token, env);
  }
  
  const token = authHeader.substring(7);
  return await validateToken(token, env);
}

// 验证 token 是否有效
async function validateToken(
  token: string,
  env: any
): Promise<{ userId: string; username: string } | null> {
  try {
    // 从 D1 查询 token（实际应该使用 Durable Objects 存储 session）
    const result = await env.DB.prepare(
      'SELECT user_id, username FROM sessions WHERE token = ? AND expires_at > ?'
    )
      .bind(token, Date.now())
      .first();
    
    return result ? { userId: result.user_id, username: result.username } : null;
  } catch (error) {
    return null;
  }
}

// 创建 session（存储到数据库）
export async function createSession(
  userId: string,
  username: string,
  env: any
): Promise<string> {
  const token = generateToken();
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7天过期
  
  await env.DB.prepare(
    'INSERT INTO sessions (token, user_id, username, expires_at) VALUES (?, ?, ?, ?)'
  )
    .bind(token, userId, username, expiresAt)
    .run();
  
  return token;
}

// 生成 token
function generateToken(): string {
  const buffer = new Uint8Array(32);
  crypto.getRandomValues(buffer);
  return Array.from(buffer, byte => byte.toString(16).padStart(2, '0')).join('');
}