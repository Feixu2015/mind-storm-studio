# 设置说明

本项目包含一个管理员用户，需要正确设置数据库和函数才能使用。

## 必需的环境变量

在运行应用之前，您需要设置以下环境变量：

```bash
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
LOVABLE_API_KEY=your_lovable_api_key
```

## 数据库迁移

要创建用户表和管理员用户，您需要运行数据库迁移：

1. 安装 Supabase CLI：
   ```bash
   # For macOS/Linux
   brew install supabase/tap/supabase
   
   # For Windows
   winget install supabase
   ```

2. 登录 Supabase 项目：
   ```bash
   supabase login
   ```

3. 运行数据库迁移：
   ```bash
   supabase db push
   ```

这将在您的 Supabase 项目中创建 `users` 表并插入管理员用户。

## 部署函数

要部署认证函数，请运行：

```bash
supabase functions deploy auth
```

## 默认管理员凭据

- **用户名**: `admin`
- **密码**: `Mind@2026`

密码已使用 bcrypt 进行哈希处理。

## 验证设置

如果一切设置正确，您应该能够使用上面的凭据登录。

如果遇到问题，请检查：
1. 环境变量是否正确设置
2. 数据库迁移是否成功运行
3. 函数是否已成功部署
4. Supabase 项目是否正常运行