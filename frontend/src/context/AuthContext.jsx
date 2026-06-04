import { createContext, useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../config';
import { getGuestImage } from '../utils/guestStorage';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => {
    if (localStorage.getItem('dobby_guest') === 'true') {
      return 'guest_token';
    }
    return localStorage.getItem('dobby_token');
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(() => {
    const isGuest = localStorage.getItem('dobby_guest') === 'true';
    const hasToken = !!localStorage.getItem('dobby_token');
    return (hasToken || isGuest) ? 'dashboard' : 'landing';
  });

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
      if (user?.isGuest) {
        localStorage.removeItem('dobby_guest');
        localStorage.removeItem('dobby_guest_name');
        localStorage.removeItem('dobby_guest_username');
        localStorage.removeItem('dobby_guest_has_avatar');
        setUser(null);
        setToken(null);
        setCurrentPage('landing');
        return;
      }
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
      localStorage.removeItem('dobby_guest');
      localStorage.removeItem('dobby_guest_name');
      localStorage.removeItem('dobby_guest_username');
      localStorage.removeItem('dobby_guest_has_avatar');
      setToken(null);
      setUser(null);
      setCurrentPage('landing');
    }
  }, [token, user]);

  useEffect(() => {
    const loadUser = async () => {
      const isGuest = localStorage.getItem('dobby_guest') === 'true';
      if (isGuest) {
        const guestName = localStorage.getItem('dobby_guest_name') || 'Guest User';
        const guestUsername = localStorage.getItem('dobby_guest_username') || 'guest';
        setUser({
          id: 'guest',
          name: guestName,
          username: guestUsername,
          email: 'guest@dobby.com',
          isGuest: true,
          hasProfilePicture: localStorage.getItem('dobby_guest_has_avatar') === 'true',
          createdAt: new Date().toISOString()
        });
        setLoading(false);
        return;
      }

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

  const enterGuestMode = useCallback(() => {
    localStorage.setItem('dobby_guest', 'true');
    const guestName = localStorage.getItem('dobby_guest_name') || 'Guest User';
    const guestUsername = localStorage.getItem('dobby_guest_username') || 'guest';
    setUser({
      id: 'guest',
      name: guestName,
      username: guestUsername,
      email: 'guest@dobby.com',
      isGuest: true,
      hasProfilePicture: localStorage.getItem('dobby_guest_has_avatar') === 'true',
      createdAt: new Date().toISOString()
    });
    setToken('guest_token');
    setCurrentPage('dashboard');
  }, []);

  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarTrigger, setAvatarTrigger] = useState(0);

  const refreshAvatar = useCallback(() => {
    setAvatarTrigger(prev => prev + 1);
  }, []);

  useEffect(() => {
    let active = true;
    let objectUrl = '';

    const loadAvatar = async () => {
      if (user?.isGuest) {
        if (!user.hasProfilePicture) {
          setAvatarUrl('');
          return;
        }
        try {
          const blob = await getGuestImage('guest_avatar');
          if (blob && active) {
            const url = URL.createObjectURL(blob);
            objectUrl = url;
            setAvatarUrl(url);
          } else {
            setAvatarUrl('');
          }
        } catch (err) {
          console.error('Failed to load guest avatar:', err);
          setAvatarUrl('');
        }
        return;
      }

      if (!user?.hasProfilePicture || !token) {
        setAvatarUrl('');
        return;
      }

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
  }, [user?.hasProfilePicture, user?.isGuest, token, avatarTrigger]);

  return (
    <AuthContext.Provider value={{
      user, setUser, token, loading, error,
      login, signup, logout, apiFetch,
      currentPage, setCurrentPage,
      avatarUrl, refreshAvatar, enterGuestMode
    }}>
      {children}
    </AuthContext.Provider>
  );
};
