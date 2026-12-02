import React, { createContext, useContext, useState, useCallback } from 'react';
import { triggerBalloons as confettiBalloons } from '../components/layout/Balloons';

const ToastContext = createContext();

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [snowActive, setSnowActive] = useState(false);

  const addToast = useCallback((toast) => {
    const id = Date.now() + Math.random();
    const newToast = typeof toast === 'string' ? { id, message: toast, type: 'info' } : { id, ...toast };
    setToasts((prev) => [...prev, newToast]);

    const duration = newToast.duration || 5000;
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const showSuccess = useCallback(
    (message, duration = 4500) => addToast({ message, type: 'success', duration }),
    [addToast]
  );

  const showError = useCallback(
    (message, duration = 6000) => addToast({ message, type: 'error', duration }),
    [addToast]
  );

  const showInfo = useCallback(
    (message, duration = 5000) => addToast({ message, type: 'info', duration }),
    [addToast]
  );

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showRepoToast = useCallback(() => {
    // Disabled per user request: no repository popups
  }, []);

  const triggerBalloons = useCallback(() => {
    confettiBalloons();
  }, []);

  const triggerSnow = useCallback((duration = 5000) => {
    setSnowActive(true);
    setTimeout(() => {
      setSnowActive(false);
    }, duration);
  }, []);

  return (
    <ToastContext.Provider
      value={{
        toasts,
        addToast,
        showSuccess,
        showError,
        showInfo,
        removeToast,
        showRepoToast,
        triggerBalloons,
        triggerSnow,
        snowActive,
        setSnowActive,
      }}
    >
      {children}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
