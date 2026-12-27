import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('sc_token'));
  const [user, setUser] = useState(null);
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedLocation, setSelectedLocation] = useState(
    () => localStorage.getItem('sc_location') || 'Indiranagar, Bengaluru'
  );

  const updateLocation = (area) => {
    setSelectedLocation(area);
    localStorage.setItem('sc_location', area);
  };

  const loadSession = useCallback(async (activeToken) => {
    if (!activeToken) {
      setUser(null);
      setShop(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setShop(data.shop || null);
      if (!data.user.mustChangePassword) {
        connectSocket(activeToken);
      }
    } catch {
      localStorage.removeItem('sc_token');
      setToken(null);
      setUser(null);
      setShop(null);
      disconnectSocket();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession(token);
  }, [token, loadSession]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('sc_token', data.token);
    setToken(data.token);
    setUser(data.user);
    setShop(data.shop || null);
    if (!data.mustChangePassword) {
      connectSocket(data.token);
    }
    return data;
  };

  const completePasswordChange = (freshToken, updatedUser) => {
    localStorage.setItem('sc_token', freshToken);
    setToken(freshToken);
    setUser(updatedUser);
    connectSocket(freshToken);
  };

  const logout = async () => {
    try {
      if (token) await api.post('/auth/logout');
    } catch {
      // ignore network errors during logout
    }
    localStorage.removeItem('sc_token');
    setToken(null);
    setUser(null);
    setShop(null);
    disconnectSocket();
  };

  const refreshMe = async () => {
    if (token) await loadSession(token);
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        shop,
        loading,
        isAuthenticated: Boolean(user),
        mustChangePassword: Boolean(user?.mustChangePassword),
        selectedLocation,
        updateLocation,
        login,
        logout,
        completePasswordChange,
        refreshMe,
        setShop,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
