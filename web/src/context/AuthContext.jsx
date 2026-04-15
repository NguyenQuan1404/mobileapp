import React, { createContext, useContext, useState, useEffect } from 'react';
import { getMeAPI, loginAPI, registerAPI } from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('auth_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadUser = async () => {
      if (token) {
        try {
          const data = await getMeAPI();
          setUser(data.user);
          connectSocket(token);
        } catch (error) {
          logout();
        }
      }
      setLoading(false);
    };
    loadUser();
  }, [token]);

  const login = async (username, password) => {
    const data = await loginAPI(username, password);
    handleAuthSuccess(data);
    return data;
  };

  const register = async (username, email, password, displayName) => {
    const data = await registerAPI(username, email, password, displayName);
    handleAuthSuccess(data);
    return data;
  };

  const handleAuthSuccess = (data) => {
    localStorage.setItem('auth_token', data.token);
    setToken(data.token);
    setUser(data.user);
    connectSocket(data.token);
  };

  const logout = () => {
    localStorage.removeItem('auth_token');
    setToken(null);
    setUser(null);
    disconnectSocket();
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
