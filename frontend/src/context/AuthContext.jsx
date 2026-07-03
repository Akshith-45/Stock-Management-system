import React, { createContext, useState, useEffect } from 'react';
import axiosInstance from '../utils/axiosInstance';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isDbConnected, setIsDbConnected] = useState(true);
  const [dbConfig, setDbConfig] = useState(null);

  const checkDbStatus = async () => {
    try {
      const response = await axiosInstance.get('/auth/db-status');
      setIsDbConnected(response.data.isConnected);
      setDbConfig(response.data.config);
      return response.data.isConnected;
    } catch (error) {
      console.error('Failed to fetch DB status:', error);
      setIsDbConnected(false);
      return false;
    }
  };

  const checkAuth = async () => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');

    // Always check DB status first
    const dbOk = await checkDbStatus();

    if (savedToken && savedUser && dbOk) {
      try {
        setToken(savedToken);
        const response = await axiosInstance.get('/auth/me');
        setUser(response.data.user);
        localStorage.setItem('user', JSON.stringify(response.data.user));
      } catch (error) {
        console.error('Session verification failed, logging out:', error);
        logout();
      }
    } else if (!dbOk) {
      // If DB is disconnected, clear current session to force credentials validation
      setUser(null);
      setToken(null);
    } else {
      setUser(null);
      setToken(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const login = async (email, password) => {
    try {
      const response = await axiosInstance.post('/auth/login', { email, password });
      if (response.data.success) {
        const { token: jwtToken, user: userData } = response.data;
        localStorage.setItem('token', jwtToken);
        localStorage.setItem('user', JSON.stringify(userData));
        setToken(jwtToken);
        setUser(userData);
        return { success: true };
      }
    } catch (error) {
      return { 
        success: false, 
        message: error.response?.data?.message || 'Login failed. Please check network.' 
      };
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  const setupDatabase = async (config) => {
    try {
      const response = await axiosInstance.post('/auth/setup', config);
      if (response.data.success) {
        // Re-check status
        await checkDbStatus();
        return { success: true };
      }
    } catch (error) {
      return { 
        success: false, 
        message: error.response?.data?.message || 'Database setup failed.' 
      };
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      loading,
      isDbConnected,
      dbConfig,
      login,
      logout,
      setupDatabase,
      checkDbStatus,
      checkAuth
    }}>
      {children}
    </AuthContext.Provider>
  );
};
