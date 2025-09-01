import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import toast from 'react-hot-toast';

import { User, LoginForm, RegisterForm } from '../types';
import { authApi } from '../services/api';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (credentials: LoginForm) => Promise<void>;
  register: (userData: RegisterForm) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const token = localStorage.getItem('access_token');
      if (!token) {
        setLoading(false);
        return;
      }

      const response = await authApi.getProfile();
      setUser(response.data);
    } catch (error) {
      console.error('检查认证状态失败:', error);
      localStorage.removeItem('access_token');
    } finally {
      setLoading(false);
    }
  };

  const login = async (credentials: LoginForm) => {
    try {
      const response = await authApi.login(credentials);
      const { user, access_token } = response.data;
      
      localStorage.setItem('access_token', access_token);
      setUser(user);
      
      toast.success('登录成功！');
    } catch (error: any) {
      const message = error.response?.data?.message || '登录失败';
      toast.error(message);
      throw error;
    }
  };

  const register = async (userData: RegisterForm) => {
    try {
      const response = await authApi.register(userData);
      const { user, access_token } = response.data;
      
      localStorage.setItem('access_token', access_token);
      setUser(user);
      
      toast.success('注册成功！欢迎加入AI视频创作平台！');
    } catch (error: any) {
      const message = error.response?.data?.message || '注册失败';
      toast.error(message);
      throw error;
    }
  };

  const logout = () => {
    localStorage.removeItem('access_token');
    setUser(null);
    toast.success('已退出登录');
  };

  const refreshToken = async () => {
    try {
      const response = await authApi.refreshToken();
      const { access_token } = response.data;
      
      localStorage.setItem('access_token', access_token);
    } catch (error) {
      console.error('刷新token失败:', error);
      logout();
    }
  };

  const updateProfile = async (data: Partial<User>) => {
    try {
      const response = await authApi.updateProfile(data);
      setUser(response.data);
      toast.success('个人信息更新成功！');
    } catch (error: any) {
      const message = error.response?.data?.message || '更新失败';
      toast.error(message);
      throw error;
    }
  };

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    refreshToken,
    updateProfile,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};