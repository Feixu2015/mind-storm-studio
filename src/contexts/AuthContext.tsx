import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { authenticateAdmin, isAdminAuthenticated, clearAdminAuth } from '@/lib/adminAuth';

interface User {
  id: string;
  username: string;
  role: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  checkAuthStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // 检查用户登录状态
  useEffect(() => {
    checkAuthStatus();
    
    // 监听 Supabase 认证状态变化
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          // 当前项目不使用 Supabase 内置认证，所以这里不需要处理
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
        }
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const checkAuthStatus = async () => {
    setLoading(true);
    try {
      // 检查本地存储中是否有管理员认证状态
      if (isAdminAuthenticated()) {
        // 设置模拟的管理员用户
        setUser({
          id: 'admin-123',
          username: 'admin',
          role: 'admin'
        });
      }
    } catch (error) {
      console.error('Error checking auth status:', error);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (username: string, password: string): Promise<boolean> => {
    try {
      // 尝试使用简化认证
      const isAuthenticated = await authenticateAdmin(username, password);
      
      if (isAuthenticated) {
        // 设置模拟的管理员用户
        const mockUser = {
          id: 'admin-123',
          username: 'admin',
          role: 'admin'
        };
        
        setUser(mockUser);
        localStorage.setItem('currentUser', JSON.stringify(mockUser));
        return true;
      } else {
        console.error('Login failed: Invalid credentials');
        return false;
      }
    } catch (error) {
      console.error('Login error:', error);
      return false;
    }
  };

  const logout = async () => {
    setUser(null);
    localStorage.removeItem('currentUser');
    clearAdminAuth(); // 清除管理员认证状态
  };

  const value = {
    user,
    loading,
    login,
    logout,
    checkAuthStatus
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}