import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userEmail, setUserEmail] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialize CSRF and Check Auth on Mount (Enforcing Tab-Scoped Session)
  const checkAuth = async () => {
    try {
      await apiClient(API_ENDPOINTS.CSRF);

      // Check if this specific tab has an active login session
      const hasTabSession = sessionStorage.getItem('smart_resume_tab_session');
      if (!hasTabSession) {
        // Tab was closed or opened as a new tab -> force re-login
        try {
          await apiClient(API_ENDPOINTS.AUTH_LOGOUT, { body: {} });
        } catch (_) {}
        setUser(null);
        setIsAdmin(false);
        setUserEmail(null);
        setLoading(false);
        return;
      }

      const me = await apiClient(API_ENDPOINTS.AUTH_ME);
      if (me.email || me.username) {
        setUser(me);
        setIsAdmin(Boolean(me.is_admin));
        setUserEmail(me.email || me.username);
      } else {
        sessionStorage.removeItem('smart_resume_tab_session');
        setUser(null);
        setIsAdmin(false);
        setUserEmail(null);
      }
    } catch (err) {
      sessionStorage.removeItem('smart_resume_tab_session');
      setUser(null);
      setIsAdmin(false);
      setUserEmail(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const login = async (email, password) => {
    const res = await apiClient(API_ENDPOINTS.AUTH_LOGIN, {
      body: { email, password }
    });
    // Mark session as active for this browser tab
    sessionStorage.setItem('smart_resume_tab_session', res.email || 'active');
    setUser(res);
    setIsAdmin(Boolean(res.is_admin));
    setUserEmail(res.email || res.username);
    return res;
  };

  const register = async (userData) => {
    const res = await apiClient(API_ENDPOINTS.AUTH_REGISTER, {
      body: userData
    });
    // User must sign in with credentials after registering
    return res;
  };

  const logout = async () => {
    sessionStorage.removeItem('smart_resume_tab_session');
    const res = await apiClient(API_ENDPOINTS.AUTH_LOGOUT, {
      body: {}
    });
    setUser(null);
    setIsAdmin(false);
    setUserEmail(null);
    return res;
  };

  const forgotPassword = async (email) => {
    return await apiClient(API_ENDPOINTS.AUTH_FORGOT_PASSWORD, {
      body: { email }
    });
  };

  const verifyResetCode = async (email, code) => {
    return await apiClient(API_ENDPOINTS.AUTH_VERIFY_RESET_CODE, {
      body: { email, code }
    });
  };

  const resetPassword = async (email, code, newPassword) => {
    return await apiClient(API_ENDPOINTS.AUTH_RESET_PASSWORD, {
      body: { email, code, new_password: newPassword }
    });
  };

  const openDjangoAdmin = () => {
    window.open('http://localhost:8000/admin/', '_blank', 'noopener,noreferrer');
  };

  return (
    <AuthContext.Provider value={{
      user,
      isAdmin,
      userEmail,
      loading,
      login,
      register,
      logout,
      forgotPassword,
      verifyResetCode,
      resetPassword,
      openDjangoAdmin,
      refreshAuth: checkAuth
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
