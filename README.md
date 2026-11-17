# Mind Storm Studio 🧠

一个思维风暴工作室应用，结合 AI 聊天、知识图谱可视化和动作面板，帮助用户整理思路、管理对话历史并可视化知识结构。思考者深入探索想法，并将其转化为真正完成的行动

## 功能特性

### 🗨️ 对话系统
- **AI 聊天交互**: 支持流式 AI 回复，实时显示生成内容
- **分支对话树**: 从任意消息节点创建分支，探索不同思路
- **会话管理**: 创建、重命名、删除对话会话
- **消息历史**: 完整的对话历史持久化存储

### 🌳 知识管理
- **知识图谱可视化**: 2D 图谱和 3D 球体展示知识结构
- **自动主题提取**: 从对话中自动提取知识主题
- **知识库持久化**: 集成 Supabase 进行数据存储

### ⚡ 动作面板
- **蓝图系统**: 提供预设模板快速开始思考
- **模式切换**: 在"思考"和"行动"模式间自由切换

### 🎨 界面特性
- **响应式设计**: 支持桌面端和移动端
- **深色/浅色主题**: 通过 `next-themes` 支持主题切换
- **流畅动画**: 使用 Framer Motion 实现平滑过渡效果
- **侧边栏导航**: 可折叠的侧边栏，包含对话列表、分支树和回收站

## 技术栈

| 类别 | 技术 |
|------|------|
| **框架** | React 18 + TypeScript |
| **构建工具** | Vite 5 |
| **路由** | React Router 6 |
| **UI 组件** | Radix UI + shadcn/ui |
| **样式** | Tailwind CSS |
| **动画** | Framer Motion |
| **数据可视化** | D3.js + Three.js + Recharts |
| **后端服务** | Supabase (Edge Functions + Database) |
| **状态管理** | React Context + Custom Hooks |
| **测试** | Vitest + React Testing Library |
| **代码质量** | ESLint |

## 项目结构

```
mind-storm-studio/
├── src/
│   ├── components/
│   │   ├── action/          # 动作面板组件
│   │   ├── chat/            # 聊天相关组件
│   │   │   ├── ChatPanel.tsx      # 主聊天面板
│   │   │   ├── ChatMessage.tsx    # 消息组件
│   │   │   ├── ChatInput.tsx      # 输入组件
│   │   │   ├── ConversationList.tsx # 会话列表
│   │   │   ├── TreeView.tsx       # 分支树视图
│   │   │   └── TrashPanel.tsx     # 回收站
│   │   ├── knowledge/       # 知识图谱组件
│   │   │   ├── KnowledgeGraphPanel.tsx
│   │   │   ├── KnowledgeGraph2D.tsx
│   │   │   └── KnowledgeSphere.tsx
│   │   ├── ui/              # 通用 UI 组件 (shadcn/ui)
│   │   ├── NavLink.tsx
│   │   └── ProtectedRoute.tsx
│   ├── contexts/
│   │   └── AuthContext.tsx  # 认证上下文
│   ├── hooks/
│   │   ├── useChatTree.ts   # 聊天树核心逻辑
│   │   ├── use-mobile.tsx
│   │   └── use-toast.ts
│   ├── lib/
│   │   ├── adminAuth.ts     # 管理员认证
│   │   ├── blueprintDb.ts   # 蓝图数据库
│   │   ├── chatDb.ts        # 聊天数据库操作
│   │   ├── knowledgeDb.ts   # 知识数据库操作
│   │   └── utils.ts
│   ├── pages/
│   │   ├── Index.tsx        # 主页面
│   │   └── NotFound.tsx
│   ├── types/
│   │   └── chat.ts          # 类型定义
│   ├── integrations/        # 第三方集成
│   ├── App.tsx              # 应用入口
│   └── main.tsx             # 渲染入口
├── supabase/
│   ├── functions/           # Supabase Edge Functions
│   └── migrations/          # 数据库迁移
├── public/                  # 静态资源
├── scripts/                 # 脚本文件
└── docs/                    # 文档
```

## 快速开始

### 环境要求

- Node.js 18+
- npm 或 bun

### 安装

```bash
# 克隆仓库
git clone <YOUR_GIT_URL>
cd mind-storm-studio

# 安装依赖
npm install
# 或使用 bun
bun install
```

### 环境变量

创建 `.env` 文件并配置以下变量：

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_key
LOVABLE_API_KEY=your_lovable_api_key
```

### 运行开发服务器

```bash
npm run dev
# 或
bun run dev
```

访问 `http://localhost:8080`

### 构建生产版本

```bash
npm run build
```

### 运行测试

```bash
npm run test
# 或监视模式
npm run test:watch
```

## 管理员账户

项目预设了一个管理员账户：

| 字段 | 值 |
|------|-----|
| 用户名 | `admin` |
| 密码 | `Mind@2026` |
| 角色 | `admin` |

## 可用脚本

| 命令 | 描述 |
|------|------|
| `npm run dev` | 启动开发服务器 (端口 8080) |
| `npm run build` | TypeScript 类型检查 + 生产构建 |
| `npm run build:dev` | 开发模式构建 |
| `npm run lint` | 运行 ESLint |
| `npm run preview` | 预览生产构建 |
| `npm run test` | 运行测试 |
| `npm run test:watch` | 运行测试 (监视模式) |

## 部署说明

> **注意**: 当前的认证功能需要部署 Supabase 函数才能完整工作。作为临时解决方案，系统使用简化的客户端认证。

如需完整后端认证：

```bash
# 部署 Supabase 函数
supabase functions deploy auth

# 运行数据库迁移
supabase db push
```

## 核心架构

### 聊天树系统

应用使用树形结构管理对话：

```
根节点 (主对话)
├── 消息1 (用户)
├── 消息2 (AI)
└── 分支节点1
    ├── 消息3 (用户)
    └── 消息4 (AI)
```

- 每个对话会话是一个独立的树
- 可以从任意消息节点创建分支
- 分支继承父节点的历史消息
- 支持软删除（移入回收站）

### 数据流

```
用户输入 → useChatTree.sendMessage() 
         → 更新本地状态 (即时 UI)
         → 调用 Supabase Edge Function (流式 AI 回复)
         → 保存消息到 IndexedDB
         → 自动提取知识主题
```

## 许可证

Private - All rights reserved
