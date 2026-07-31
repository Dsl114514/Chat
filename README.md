# Cloudflare IRC Chat

基于 Cloudflare Workers + Durable Objects 的实时聊天平台

## 功能特性

- ✅ 用户注册/登录系统（使用 D1 数据库）
- ✅ 实时聊天（WebSocket + Durable Objects）
- ✅ 房间管理（创建、加入、删除）
- ✅ 房间密码保护
- ✅ 消息历史存储
- ✅ 在线用户统计
- ✅ 用户积分系统
- ✅ 任务系统
- ✅ 个性化设置（背景、不透明度）

## 技术栈

### 后端
- **Cloudflare Workers**: 无服务器边缘计算
- **Durable Objects**: 状态管理和 WebSocket
- **D1 Database**: SQLite 数据库（用户、房间）
- **TypeScript**: 类型安全

### 前端
- **Vue 3**: 响应式框架
- **TypeScript**: 类型安全
- **Vite**: 构建工具
- **Composition API**: 现代 Vue 语法

## 快速开始

### 1. 安装依赖

\`\`\`bash
npm install
\`\`\`

### 2. 创建 D1 数据库

\`\`\`bash
# 创建数据库
npx wrangler d1 create irc-chat-db

# 记录返回的 database_id，更新到 wrangler.jsonc
\`\`\`

### 3. 初始化数据库 Schema

\`\`\`bash
npx wrangler d1 execute irc-chat-db --file=./schema.sql
\`\`\`

### 4. 本地开发

需要两个终端：

**终端 1 - 前端开发服务器**
\`\`\`bash
npm run dev
\`\`\`

**终端 2 - Workers 开发服务器**
\`\`\`bash
npm run dev:worker
\`\`\`

访问 `http://localhost:3000`

### 5. 构建前端

\`\`\`bash
npm run build
\`\`\`

### 6. 部署到 Cloudflare

\`\`\`bash
npx wrangler deploy
\`\`\`

## API 端点

### 认证 API

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/auth/register` | POST | 用户注册 |
| `/api/auth/login` | POST | 用户登录 |
| `/api/auth/logout` | POST | 用户登出 |
| `/api/auth/me` | GET | 获取当前用户信息 |

### 房间 API

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/rooms` | GET | 获取房间列表 |
| `/api/rooms` | POST | 创建房间 |
| `/api/room/:id` | GET | 获取房间信息 |
| `/api/room/:id` | DELETE | 删除房间（仅创建者） |
| `/api/room/:id/verify` | POST | 验证房间密码 |
| `/api/room/:id/messages` | GET | 获取消息历史 |
| `/api/room/:id/connect` | GET | WebSocket 连接 |

## 数据库结构

### users 表
\`\`\`sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  points INTEGER DEFAULT 0,
  message_count INTEGER DEFAULT 0,
  online_minutes INTEGER DEFAULT 0
);
\`\`\`

### sessions 表
\`\`\`sql
CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
\`\`\`

### rooms 表
\`\`\`sql
CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  password_hash TEXT,
  password_salt TEXT,
  created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  is_active INTEGER DEFAULT 1
);
\`\`\`

## 安全特性

- **密码哈希**: 使用 PBKDF2 + 盐值
- **Session 管理**: Token 7天过期
- **CORS 保护**: 严格的跨域策略
- **权限验证**: 仅创建者可删除房间

## 项目结构

\`\`\`
f:\Project\javascript\Chat/
├── src/
│   ├── frontend/              # Vue 3 前端
│   │   ├── components/        # 组件
│   │   ├── types/            # TypeScript 类型
│   │   ├── App.vue           # 主应用
│   │   └── main.ts           # 入口
│   ├── handlers/             # API 处理器
│   │   ├── auth.ts           # 认证 API
│   │   └── rooms.ts          # 房间 API
│   ├── utils/                # 工具函数
│   │   ├── crypto.ts         # 加密工具
│   │   └── auth.ts           # 认证中间件
│   ├── ChatRoom.ts           # Durable Object
│   └── index.ts              # Worker 入口
├── public/                   # 前端构建产物
├── tests/                    # 测试文件
├── wrangler.jsonc            # Workers 配置
├── vite.config.ts            # Vite 配置
├── schema.sql                # 数据库 Schema
└── package.json
\`\`\`

## 使用说明

1. **注册账号**: 首次使用需要注册用户名和密码
2. **登录**: 使用注册的账号登录
3. **加入房间**: 点击右侧房间列表加入聊天
4. **创建房间**: 点击"创建房间"按钮，可设置密码保护
5. **发送消息**: 在底部输入框输入消息，按 Enter 发送
6. **个性化设置**: 点击右上角设置按钮，可修改用户名、背景图片、不透明度

## 成本说明

- **Cloudflare Workers**: 免费额度（每日 100,000 请求）
- **Durable Objects**: 按使用量计费（免费额度足够个人使用）
- **D1 数据库**: 免费额度（5GB 存储，500万行读/天）
- **静态资源**: Cloudflare Pages 免费托管

完全免费运行个人聊天室！

## 许可证

MIT