import { supabase } from '@/integrations/supabase/client';

// 预定义的管理员凭据（在实际部署中应使用更安全的方式）
const ADMIN_CREDENTIALS = {
  username: 'admin',
  password: 'Mind@2026'
};

/**
 * 简化的管理员认证方法
 * 注意：这只是为了演示目的，在生产环境中应该使用更安全的认证方式
 */
export async function authenticateAdmin(username: string, password: string): Promise<boolean> {
  // 检查是否是预设的管理员凭据
  if (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) {
    // 在本地存储中标记用户为已认证
    localStorage.setItem('admin_authenticated', 'true');
    return true;
  }
  
  return false;
}

/**
 * 检查用户是否已认证
 */
export function isAdminAuthenticated(): boolean {
  return localStorage.getItem('admin_authenticated') === 'true';
}

/**
 * 清除认证状态
 */
export function clearAdminAuth(): void {
  localStorage.removeItem('admin_authenticated');
}