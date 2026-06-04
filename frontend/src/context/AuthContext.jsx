import { createContext, useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../config';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('dobby_token'));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState('dashboard');

  const apiFetch = useCallback(async (endpoint, options = {}) => {
    const headers = {
      ...options.headers,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    return response;
  }, [token]);

  const logout = useCallback(async () => {
    try {
      if (token) {
        await fetch(`${API_BASE_URL}/auth/logout`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });
      }
    } catch (err) {
      console.error('Logout API error:', err);
    } finally {
      localStorage.removeItem('dobby_token');
      setToken(null);
      setUser(null);
      setCurrentPage('dashboard');
    }
  }, [token]);

  useEffect(() => {
    const loadUser = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const userData = await response.json();
          setUser(userData);
        } else {
          await logout();
        }
      } catch (err) {
        console.error('Failed to load user:', err);
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, [token, logout]);

  const login = useCallback(async (email, password) => {
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Login failed');
      }

      localStorage.setItem('dobby_token', data.token);
      setToken(data.token);
      setUser(data.user);
      return data.user;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  }, []);

  const signup = useCallback(async (name, email, password) => {
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/auth/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Registration failed');
      }

      localStorage.setItem('dobby_token', data.token);
      setToken(data.token);
      setUser(data.user);
      return data.user;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  }, []);

  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarTrigger, setAvatarTrigger] = useState(0);

  const refreshAvatar = useCallback(() => {
    setAvatarTrigger(prev => prev + 1);
  }, []);

  useEffect(() => {
    if (!user?.hasProfilePicture || !token) {
      setAvatarUrl('');
      return;
    }

    let active = true;
    let objectUrl = '';

    const loadAvatar = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/auth/profile-picture`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok && active) {
          const blob = await response.blob();
          const url = URL.createObjectURL(blob);
          objectUrl = url;
          setAvatarUrl(url);
        }
      } catch (err) {
        console.error('Failed to load profile picture:', err);
      }
    };

    loadAvatar();

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [user?.hasProfilePicture, token, avatarTrigger]);

  return (
    <AuthContext.Provider value={{
      user, setUser, token, loading, error,
      login, signup, logout, apiFetch,
      currentPage, setCurrentPage,
      avatarUrl, refreshAvatar
    }}>
      {children}
    </AuthContext.Provider>
  );
};
