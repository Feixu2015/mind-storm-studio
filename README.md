# Mind Storm Studio 🧠

> 思考者深入探索想法，并将其转化为真正完成的行动。

一个以「思维」为中心的工作台：AI 分支对话 + 多维审视 + 行动蓝图 + 知识图谱。它不只回答提问，而是把一次思考沉淀成可回顾、可剖析、可执行的结构。

---

## 三大工作模式

顶部导航在三个模式间切换（`src/pages/Index.tsx` 中的 `AppMode`）：

| 模式 | 图标 | 目标 | 产出 |
|------|------|------|------|
| **思考** Think | Brain | 分支对话，把问题想清楚 | 对话树 + 自动提取的知识主题 |
| **审视** Review | Microscope | 对已探明的结论做多维、多层次剖析 | 可独立运行的 HTML 可视化页面（多视图 / 爆炸图 / 原理演示） |
| **行动** Action | Zap | 把思考转成可执行蓝图 | 带依赖与阶段的任务清单 |

---

## 功能特性

### 🗨️ 对话系统（思考）
- **流式 AI 回复**：逐字渲染，实时显示生成内容
- **分支对话树**：从任意消息节点分叉，探索不同思路；分支继承父节点历史
- **会话管理**：新建 / 重命名 / 软删除（回收站），完整历史持久化
- **Markdown 增强**：GFM 表格、任务列表、删除线；代码块带语言标签、`oneDark` 高亮与悬停复制
- **全局搜索高亮**：跨会话检索消息与节点标题
- **面包屑导航**：在分支路径上回溯当前所处位置
- **上下文窗口**：1M tokens（状态条按 1,000,000 计算占用）

### 🤖 Agent 能力
- **联网检索**：内置 `web_search` 工具（DuckDuckGo Instant Answer + HTML 抓取），无需外部 API Key
- **多轮工具循环**：最多 10 轮「调用工具 → 读结果 → 继续推理」，最后一轮强制收敛为最终回答
- **过程可见**：检索时向用户流式推送 `🔍 正在搜索：…` 状态提示
- **克制使用**：系统提示词要求优先用内部知识，仅在实时性/不确定性场景才检索

### 🪞 话题背面 · 多维观察者
- **自动触发**：新会话第一条消息后，后台生成该话题的「背面」数据
- **翻转查看**：聊天面板头部的六边形按钮翻转展开
- **归纳总结**：120 字内的意图与核心议题概括
- **关联召回**：关键词检索 + AI 重排，找出相关历史对话
- **下一步建议**：给出可执行的推进方向
- **六维雷达**：广度 / 深度 / 交集 / 规律 / 涌现 / 升华 的 0–10 评分及依据，SVG 雷达图呈现
- **维度可配置**：六个维度名称与含义可在设置中自定义

### 🔬 审视（Review）
- **来源选择**：引用整段对话或指定节点作为剖析素材
- **维度编辑**：为每个分析角度编写提示词，支持内置预设（多视图、爆炸图等）
- **HTML 生成**：调用 AI 产出深色科技风、CSS/JS 全内联、无外部依赖的单文件页面
- **沙箱预览**：在隔离 iframe 中直接观察剖析结果

### ⚡ 行动面板
- **蓝图系统**：预设模板快速起念，或从对话/审视结果生成执行蓝图
- **任务依赖**：严格的前置依赖与阶段（phase）划分
- **AI 复核**：蓝图生成后经模型审阅再确认
- **状态流转**：草稿 → 确认 → 进行中 → 完成

### 🌳 知识管理
- **知识图谱**：2D 力导向图（D3）与 3D 球体（Three.js）双视图
- **自动主题提取**：从对话内容中抽取知识主题并建边
- **时间筛选**：默认展示全部主题，可切换到最近 30 天
- **节点排布**：全部节点收敛在可视范围内，均匀分布

### ⚙️ 设置
- **系统提示词模板**：可搜索、可增删改；可将单个模板设为全局生效，也可取消全局（允许不设置任何系统提示词）
- **新会话选择模板**：新建对话时可选模板覆盖全局（非必须）
- **六维配置**：自定义话题背面的六个评估维度

### 🎨 界面
- **响应式**：桌面与移动端自适应
- **深色/浅色主题**：`next-themes`
- **动画**：Framer Motion，克制使用
- **可折叠侧边栏**：对话列表、分支树、回收站

---

## 技术栈

| 类别 | 技术 |
|------|------|
| **框架** | React 18 + TypeScript 5 |
| **构建工具** | Vite 5（`@vitejs/plugin-react-swc`） |
| **路由** | React Router 6 |
| **UI 组件** | Radix UI + shadcn/ui |
| **样式** | Tailwind CSS 3（HSL 语义化设计令牌） |
| **动画** | Framer Motion |
| **数据可视化** | D3.js + Three.js + Recharts + 自绘 SVG 雷达图 |
| **Markdown** | react-markdown + remark-gfm + react-syntax-highlighter |
| **后端服务** | Lovable Cloud（Supabase：数据库 + Edge Functions） |
| **AI 接入** | Lovable AI Gateway |
| **状态管理** | React Context + Custom Hooks |
| **测试** | Vitest + React Testing Library |
| **代码质量** | ESLint 9 |

### AI 模型

所有 Edge Function 统一使用 **`google/gemini-4-hydrogen`**（唯一配置来源：`supabase/functions/_shared/model.ts`，可通过环境变量 `AI_MODEL` 覆盖）：

| Function | 用途 |
|----------|------|
| `chat` | 对话主回复 + Agent 工具循环 |
| `blueprint` | 行动蓝图生成与复核 |
| `extract-topics` | 知识主题抽取 |
| `conversation-insights` | 话题背面：归纳 / 关联 / 建议 / 六维评分 |
| `review-generate` | 审视维度的 HTML 可视化生成 |
| `compress-context` | 长对话上下文压缩 |
| `auth` | 认证辅助 |

---

## 项目结构

```
mind-storm-studio/
├── src/
│   ├── components/
│   │   ├── action/          # 行动面板（蓝图）组件
│   │   ├── chat/            # 对话相关组件
│   │   │   ├── ChatPanel.tsx             # 主聊天面板（含翻转入口）
│   │   │   ├── ChatMessage.tsx           # 消息渲染（Markdown / GFM）
│   │   │   ├── MarkdownCodeBlock.tsx     # 代码块：高亮 + 语言标签 + 复制
│   │   │   ├── ChatInput.tsx             # 输入组件
│   │   │   ├── NewConversationDialog.tsx # 新建对话（提示词优先，模板次要）
│   │   │   ├── ConversationBackPanel.tsx # 话题背面：雷达图 + 洞察
│   │   │   ├── ConversationList.tsx      # 会话列表
│   │   │   ├── TreeView.tsx              # 分支树视图
│   │   │   └── TrashPanel.tsx            # 回收站
│   │   ├── review/          # 审视工作台
│   │   │   ├── ReviewPanel.tsx           # 审视主面板
│   │   │   ├── SourcePicker.tsx          # 对话/节点来源选择
│   │   │   └── DimensionEditor.tsx       # 维度编辑 + HTML 生成与预览
│   │   ├── settings/
│   │   │   ├── SystemPromptSettings.tsx      # 系统提示词模板管理
│   │   │   └── HexagonDimensionSettings.tsx  # 六维配置
│   │   ├── knowledge/       # 知识图谱（2D / 3D）
│   │   ├── ui/              # 通用 UI 组件 (shadcn/ui)
│   │   ├── NavLink.tsx
│   │   └── ProtectedRoute.tsx
│   ├── contexts/
│   │   └── AuthContext.tsx  # 认证上下文
│   ├── hooks/
│   │   ├── useChatTree.ts   # 聊天树核心逻辑（含首条消息与洞察触发）
│   │   ├── use-mobile.tsx
│   │   └── use-toast.ts
│   ├── lib/
│   │   ├── adminAuth.ts     # 管理员认证
│   │   ├── chatDb.ts        # 对话/节点/消息数据操作
│   │   ├── knowledgeDb.ts   # 知识主题数据操作
│   │   ├── blueprintDb.ts   # 蓝图与任务数据操作
│   │   ├── reviewDb.ts      # 审视会话、维度、预设数据操作
│   │   ├── insightsDb.ts    # 话题背面洞察数据操作
│   │   ├── systemPromptDb.ts# 系统提示词模板 CRUD 与全局标记
│   │   └── utils.ts
│   ├── pages/
│   │   ├── Index.tsx        # 主页面（模式切换、设置入口）
│   │   └── NotFound.tsx
│   ├── types/chat.ts        # 类型定义
│   ├── integrations/        # 自动生成的后端客户端（勿手改）
│   ├── App.tsx
│   └── main.tsx
├── supabase/
│   ├── functions/           # Edge Functions（见上表）
│   └── migrations/          # 数据库迁移
├── docs/setup-instructions.md
├── memory/                  # 项目记忆
├── public/                  # 静态资源
└── scripts/                 # 脚本文件
```

### 数据表（public schema）

| 表 | 作用 |
|----|------|
| `users` | 应用内账号 |
| `conversations` / `conversation_nodes` / `messages` | 对话、分支节点、消息 |
| `knowledge_topics` / `conversation_topics` | 知识主题及其与对话的关联 |
| `blueprints` / `blueprint_tasks` / `blueprint_sources` / `blueprint_conversations` | 行动蓝图与任务依赖 |
| `reviews` / `review_sources` / `review_dimensions` / `review_dimension_presets` | 审视会话、来源、维度与内置预设 |
| `conversation_insights` | 话题背面的归纳、关联、建议与六维评分 |
| `hexagon_dimension_config` | 六维维度的自定义配置 |
| `system_prompt_templates` | 系统提示词模板与全局生效标记 |

---

## 快速开始

### 环境要求
- Node.js 18+（或 bun）
- 一个 Lovable Cloud（Supabase）后端实例

### 安装

```bash
git clone <YOUR_GIT_URL>
cd mind-storm-studio
npm install      # 或 bun install
```

### 环境变量

`.env`：

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_key
LOVABLE_API_KEY=your_lovable_api_key
```

> `VITE_SUPABASE_*` 由平台自动生成，请勿手工编辑 `src/integrations/supabase/client.ts`。

### 开发 / 构建 / 测试

```bash
npm run dev        # http://localhost:8080
npm run build      # 类型检查 + 生产构建
npm run test       # Vitest
```

## 可用脚本

| 命令 | 描述 |
|------|------|
| `npm run dev` | 启动开发服务器（端口 8080） |
| `npm run build` | TypeScript 类型检查 + 生产构建 |
| `npm run build:dev` | 开发模式构建 |
| `npm run lint` | 运行 ESLint |
| `npm run preview` | 预览生产构建 |
| `npm run test` | 运行测试 |
| `npm run test:watch` | 运行测试（监视模式） |

---

## 管理员账户

应用内置一个演示管理员账号（`src/lib/adminAuth.ts`）：

| 字段 | 值 |
|------|-----|
| 用户名 | `admin` |
| 密码 | `Mind@2026` |
| 角色 | `admin` |

> ⚠️ **安全提示**：该账号的校验发生在浏览器端，凭据写在应用代码里；数据库侧对所有访问者一律视为匿名。因此当前数据表尚未按用户隔离（无 `user_id` + RLS），所有对话、蓝图、审视与洞察属于「单管理员」共享。上线给多人使用前，需先切换到内置登录体系（邮箱 / Google），再为数据表加归属与行级安全策略。

## 部署说明

```bash
# 部署 / 更新 Edge Functions
supabase functions deploy chat
supabase functions deploy review-generate
supabase functions deploy conversation-insights
supabase functions deploy blueprint
supabase functions deploy extract-topics
supabase functions deploy compress-context

# 应用数据库迁移
supabase db push
```

函数默认墙钟超时约 150 秒；`review-generate` 生成整页 HTML 通常需要 10–40 秒。

---

## 核心架构

### 对话树

```
根节点 (主对话)
├── 消息1 (用户)
├── 消息2 (AI)
└── 分支节点1
    ├── 消息3 (用户)
    └── 消息4 (AI)
```

- 每个会话是一棵独立树；可从任意消息节点分叉
- 分支继承父节点历史消息
- 支持软删除（移入回收站）

### 一次对话的数据流

```
用户输入 → useChatTree.sendMessage()
         → 立即更新本地状态（即时 UI）
         → 调用 chat Edge Function
              → Agent 循环：需要时 web_search（DuckDuckGo）→ 回灌结果 → 继续推理
              → 流式返回最终回答
         → 消息落库
         → extract-topics 自动抽取知识主题
         → 首条消息触发 conversation-insights（话题背面）
```

### 话题背面的生成时机

新会话的第一条消息发出后自动触发后台任务；面板打开时若结果尚未就绪，会轮询重试直至生成完成（通常 10–30 秒）。

### 思考 → 审视 → 行动 闭环

```
思考（对话树）──引用来源──▶ 审视（多维剖析 → HTML）──提炼提示词──▶ 行动（蓝图任务）
        ▲                                                            │
        └──────────────────── 执行中的新发现回流对话 ◀────────────────┘
```

---

## 已知限制

- 登录为浏览器端管理员校验，尚未接入内置认证体系，数据未按用户隔离
- `review-generate` 生成大页面 HTML 耗时较长，前端目前未做主动超时与取消
- 知识图谱主题量增大后（当前 140 个）2D 布局仍在持续优化排布稳定性

## 许可证

**All Rights Reserved** — 版权所有，保留所有权利。

完整条款见仓库根目录的 [LICENSE](./LICENSE) 文件。

- 版权持有人：Feixu（mailofgod@126.com）
- 未经书面许可，不得复制、修改、分发或用于商业用途
- 项目所依赖的第三方开源库仍各自遵循其原有许可证
