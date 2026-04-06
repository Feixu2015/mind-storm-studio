# mind-storm-studio

这是一个思维风暴工作室的应用，结合了聊天界面、知识图谱可视化和动作面板，帮助用户整理思路、管理对话历史并可视化知识结构。

## 功能特性

- **聊天交互**: 支持输入消息、查看历史消息、管理会话列表
- **知识管理**: 知识图谱可视化（2D 和 3D 球体展示）和知识库持久化存储
- **动作面板**: 提供额外的操作入口或工具集
- **数据持久化**: 集成 Supabase 进行后端数据存储和服务调用
- **主题切换**: 支持深色/浅色模式（通过 `next-themes`）

## 管理员用户

项目中已预设了一个管理员用户：

- **用户名**: `admin`
- **密码**: `Mind@2026`
- **角色**: `admin`

要使用管理员用户，请运行应用后访问登录页面，使用上述凭据登录。

## 环境设置

要运行此项目，您需要设置以下环境变量：

```
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_key
LOVABLE_API_KEY=your_lovable_api_key
```

## 部署说明

> **注意**: 当前的认证功能需要部署 Supabase 函数才能完整工作。作为临时解决方案，系统现在使用简化的客户端认证。
> 
> 如果您希望使用完整的后端认证，请：
> 1. 部署 Supabase 函数: `supabase functions deploy auth`
> 2. 运行数据库迁移: `supabase db push`

## 安装和运行

1. 克隆仓库: `git clone <YOUR_GIT_URL>`
2. 进入目录: `cd mind-storm-studio`
3. 安装依赖: `npm i`
4. 启动开发服务器: `npm run dev`
