import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    const saved = localStorage.getItem('smart_resume_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    // Default to dark or light (light is pink-white default)
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark', 'dark-theme');
      root.classList.remove('light', 'light-theme', 'pink-white-theme', 'crt-theme');
      document.body.style.backgroundColor = '#0F070E';
      document.body.style.color = '#FCE7F3';
      document.body.classList.add('dark', 'dark-theme');
      document.body.classList.remove('light', 'light-theme', 'pink-white-theme', 'crt-theme');
    } else {
      root.classList.remove('dark', 'dark-theme', 'crt-theme');
      root.classList.add('light', 'light-theme', 'pink-white-theme');
      document.body.style.backgroundColor = '#FFF5F8';
      document.body.style.color = '#1F101A';
      document.body.classList.remove('dark', 'dark-theme', 'crt-theme');
      document.body.classList.add('light', 'light-theme', 'pink-white-theme');
    }
    localStorage.setItem('smart_resume_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const setTheme = (newTheme) => {
    if (newTheme === 'dark' || newTheme === 'light') {
      setThemeState(newTheme);
    }
  };

  const isDark = theme === 'dark';
  const isLight = theme === 'light';
  const isCRT = false; // Completely removed CRT mode
  const isPinkWhite = isLight;

  return (
    <ThemeContext.Provider value={{
      theme,
      isCRT,
      isDark,
      isLight,
      isPinkWhite,
      toggleTheme,
      setTheme
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);

