-- 创建 users 表
CREATE TABLE IF NOT EXISTS public.users (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  username VARCHAR(255) NOT NULL UNIQUE,
  email VARCHAR(255) UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 启用 RLS
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- 创建策略：只允许用户查看自己的信息
CREATE POLICY "Users can view own profile" ON public.users FOR SELECT USING (auth.uid() = id);

-- 创建策略：只允许用户更新自己的信息
CREATE POLICY "Users can update own profile" ON public.users FOR UPDATE USING (auth.uid() = id);

-- 创建策略：管理员可以管理所有用户
CREATE POLICY "Admin can manage all users" ON public.users FOR ALL TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role = 'admin'
  )
);

-- 插入管理员用户 (密码 Mind@2026 已使用 bcrypt 加密)
INSERT INTO public.users (username, email, password_hash, role) VALUES (
  'admin',
  'admin@example.com',
  '$2b$10$xUf4Gyi4fievqs9xgoo31.ASkRs3pxyLC8aNWg0FjQocjFuZlO4g2',
  'admin'
) ON CONFLICT (username) DO NOTHING;

-- 创建更新时间戳的触发器函数
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 为 users 表添加更新触发器
CREATE TRIGGER handle_users_updated_at 
  BEFORE UPDATE ON public.users 
  FOR EACH ROW 
  EXECUTE FUNCTION public.handle_updated_at();