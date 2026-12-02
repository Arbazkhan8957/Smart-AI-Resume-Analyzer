import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Footer from './Footer';
import Toast from './Toast';
import Snow from './Snow';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';

export default function PageShell({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    return localStorage.getItem('smart_resume_sidebar_collapsed') === 'true';
  });

  const location = useLocation();
  const { snowActive, setSnowActive } = useToast();
  const { isDark, toggleTheme } = useTheme();

  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('smart_resume_sidebar_collapsed', String(next));
      return next;
    });
  };

  return (
    <div className={`min-h-[100dvh] flex flex-col md:flex-row transition-colors duration-200 relative ${
      isDark 
        ? 'bg-[#0F070E] text-white dark-theme' 
        : 'bg-gradient-to-br from-[#FFF5F8] via-[#FFF0F4] to-[#FDF2F5] text-[#1F101A] light-theme'
    }`}>

      {/* Mobile Top Header */}
      <div className={`md:hidden flex items-center justify-between px-4 py-3 border-b sticky top-0 z-30 backdrop-blur-xl transition-colors duration-150 ${
        isDark
          ? 'bg-[#160B14]/92 border-rose-900/45 text-white shadow-[0_8px_24px_rgba(0,0,0,0.45)]'
          : 'bg-white/92 border-pink-200 text-[#1F101A] shadow-[0_6px_22px_rgba(225,29,72,0.08)]'
      }`}>
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className={`w-9 h-9 rounded-xl text-base interactive-pill flex items-center justify-center cursor-pointer border ${
            isDark ? 'border-rose-900/45 hover:bg-[#21121C] text-white' : 'border-pink-200/80 hover:bg-pink-50 text-[#BE185D]'
          }`}
          aria-label="Open Sidebar"
        >
          <i className="fas fa-bars" />
        </button>
        <span className="font-poppins font-bold text-sm tracking-wide flex items-center gap-2">
          <i className="fas fa-file-waveform text-[#E11D48]" />
          <span className={isDark ? 'text-white' : 'text-[#1F101A]'}>
            Smart Resume AI
          </span>
        </span>
        <button
          type="button"
          onClick={toggleTheme}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold border interactive-pill cursor-pointer shadow-xs flex items-center gap-1.5 ${
            isDark
              ? 'bg-[#21121C] text-rose-200 border-rose-900/50 hover:bg-rose-950/70'
              : 'bg-white text-[#BE185D] border-pink-200 hover:bg-pink-50'
          }`}
          title="Toggle Dark / Light Theme"
        >
          <i className={`fas ${isDark ? 'fa-moon text-rose-300' : 'fa-sun text-amber-500'}`} />
          <span>{isDark ? 'Dark' : 'Light'}</span>
        </button>
      </div>

      {/* Sidebar (Responsive fixed/collapsible on desktop, Drawer on mobile) */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapse}
      />

      {/* Main Content Area */}
      <main className={`flex-1 transition-[margin-left] duration-200 ease-ui-drawer flex flex-col min-h-[100dvh] overflow-x-hidden ${
        isSidebarCollapsed ? 'md:ml-0' : 'md:ml-64 lg:ml-72'
      }`}>
        {/* Desktop Expand Sidebar Floating Bar */}
        {isSidebarCollapsed && (
          <div className="hidden md:flex items-center gap-3 px-6 pt-4 pb-0 animate-fade-in">
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold interactive-pill flex items-center gap-2 cursor-pointer surface-card ${
                isDark
                  ? 'bg-[#180D15] border-rose-900/50 text-rose-300 hover:bg-[#20111D]'
                  : 'bg-white border-pink-200 text-[#BE185D] hover:bg-pink-50'
              }`}
              title="Expand Sidebar"
            >
              <i className="fas fa-angles-right text-xs" />
              <span>Expand Navigation</span>
            </button>
            <span className="text-xs opacity-65">Full-Width Immersive Mode Active</span>
          </div>
        )}

        <div
          key={location.pathname}
          className={`flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 animate-panel-deal ${
            ['/coding-lab', '/interview-lab', '/fl-lab', '/builder', '/dashboard', '/jobs', '/analyzer'].includes(location.pathname)
              ? 'max-w-[1480px]'
              : 'max-w-[1260px]'
          }`}
        >
          {children}
        </div>
      </main>

      {/* Global Toast System */}
      <Toast />

      {/* Snowfall Effect */}
      {snowActive && <Snow onComplete={() => setSnowActive(false)} />}
    </div>
  );
}
