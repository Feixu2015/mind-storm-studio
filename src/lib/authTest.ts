import { supabase } from '@/integrations/supabase/client';

/**
 * 测试数据库中是否存在用户表和admin用户
 */
export async function testAdminUserExists() {
  try {
    // 首先检查表是否存在
    const { data: tableCheck, error: tableError } = await supabase
      .from('users')
      .select('username')
      .limit(1);

    if (tableError) {
      console.error('Error accessing users table:', tableError);
      return { tableExists: false, adminExists: false, error: tableError.message };
    }

    console.log('Users table exists');

    // 检查admin用户是否存在
    const { data: adminUser, error: userError } = await supabase
      .from('users')
      .select('username, role')
      .eq('username', 'admin')
      .single();

    if (userError) {
      console.error('Admin user does not exist:', userError);
      return { tableExists: true, adminExists: false, error: userError.message };
    }

    console.log('Admin user exists:', adminUser);
    return { tableExists: true, adminExists: true, userData: adminUser };
  } catch (error) {
    console.error('Unexpected error in testAdminUserExists:', error);
    return { tableExists: false, adminExists: false, error: (error as Error).message };
  }
}

/**
 * 测试认证函数是否可用
 */
export async function testAuthFunction(username: string, password: string) {
  try {
    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/auth`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify({
        username,
        password,
        action: 'login'
      }),
    });

    const data = await response.json();
    console.log('Auth function response:', data);
    
    return { success: response.ok, data, status: response.status };
  } catch (error) {
    console.error('Error calling auth function:', error);
    return { success: false, error: (error as Error).message };
  }
}