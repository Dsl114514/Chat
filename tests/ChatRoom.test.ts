import { env, createExecutionContext } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import { ChatRoom } from '../src/ChatRoom';

describe('ChatRoom Durable Object', () => {
  it('应该能创建房间', async () => {
    const stub = env.CHAT_ROOM.getByName('test-room');
    
    const response = await stub.fetch(new URL('/create', 'http://test'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '测试房间',
        userId: 'test-user'
      })
    });
    
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.room.name).toBe('测试房间');
  });
  
  it('应该能获取房间信息', async () => {
    const stub = env.CHAT_ROOM.getByName('test-room-2');
    
    // 先创建房间
    await stub.fetch(new URL('/create', 'http://test'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '测试房间2',
        userId: 'test-user'
      })
    });
    
    // 获取房间信息
    const response = await stub.fetch(new URL('/info', 'http://test'));
    expect(response.status).toBe(200);
    
    const data = await response.json();
    expect(data.name).toBe('测试房间2');
  });
});