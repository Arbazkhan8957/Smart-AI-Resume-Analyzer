import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from '../../config/navigation';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import AuthModal from '../auth/AuthModal';

export default function Sidebar({ isOpen, onClose, isCollapsed, onToggleCollapse }) {
  const { user, isAdmin, userEmail, logout, openDjangoAdmin } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState('login');

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/65 z-40 md:hidden backdrop-blur-sm animate-fade-in"
          onClick={onClose}
        />
      )}

      <aside className={`
        fixed top-0 bottom-0 left-0 z-40 w-64 lg:w-72 overflow-y-auto
        border-r p-4 flex flex-col justify-between drawer-slide
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        ${isCollapsed ? 'md:-translate-x-full' : 'md:translate-x-0'}
        ${isDark ? 'bg-[#140A12]/95 backdrop-blur-xl border-r border-rose-900/45 text-white shadow-[10px_0_44px_-8px_rgba(0,0,0,0.78),inset_-1px_0_0_rgba(255,255,255,0.05)]' : 'bg-white/95 backdrop-blur-xl border-r border-pink-200/90 text-[#1F101A] shadow-[8px_0_40px_-10px_rgba(225,29,72,0.13),inset_-1px_0_0_rgba(255,255,255,0.9)]'}
      `}>
        {/* Upper Portion: Header + Theme Switcher + Nav */}
        <div className="space-y-4 relative">
          {/* Desktop Collapse Arrow Button */}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className={`hidden md:flex items-center justify-center w-8 h-8 rounded-xl interactive-pill cursor-pointer absolute top-0.5 right-0.5 border ${
                isDark
                  ? 'border-rose-900/40 bg-[#21121C]/70 hover:bg-rose-950/80 text-rose-200/75 hover:text-white'
                  : 'border-pink-200/80 bg-pink-50/70 hover:bg-pink-100 text-[#7A4B60] hover:text-[#BE185D]'
              }`}
              title="Collapse Navigation Drawer"
              aria-label="Collapse Navigation Drawer"
            >
              <i className="fas fa-angles-left text-xs" />
            </button>
          )}

          {/* Top Brand & Emblem */}
          <div className="flex flex-col items-center text-center pt-2">
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl mb-2 border surface-card interactive-lift ${
              isDark
                ? 'bg-[#21121C] text-rose-400 border-rose-900/50'
                : 'bg-gradient-to-br from-pink-100 to-rose-50 text-[#E11D48] border-pink-200'
            }`}>
              <i className="fas fa-file-waveform" />
            </div>
            <h1 className={`text-xl font-extrabold tracking-tight transition-colors duration-150 ${
              isDark ? 'text-white font-poppins' : 'text-[#1F101A] font-poppins'
            }`}>
              Smart Resume AI
            </h1>
            <p className={`text-xs font-medium mt-0.5 transition-colors duration-150 ${
              isDark ? 'text-rose-200/75' : 'text-[#7A4B60]'
            }`}>
              Career Architect &amp; ATS Engine
            </p>
          </div>

          {/* Theme Toggle Card */}
          <div className={`p-2.5 rounded-2xl border surface-card ${
            isDark
              ? 'bg-[#21121C] border-rose-900/45'
              : 'bg-pink-50/75 border-pink-200/75'
          }`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-bold flex items-center gap-1.5 ${
                isDark ? 'text-white font-poppins' : 'text-[#1F101A] font-poppins'
              }`}>
                <i className={`fas ${isDark ? 'fa-moon text-rose-300' : 'fa-sun text-amber-500'}`} />
                <span>{isDark ? 'Dark Mode' : 'Light Mode'}</span>
              </span>
              <button
                type="button"
                onClick={toggleTheme}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold interactive-pill cursor-pointer border ${
                  isDark
                    ? 'bg-[#120910] text-rose-200 hover:bg-rose-950/80 border-rose-900/55 hover:border-rose-500/50'
                    : 'bg-white text-[#BE185D] hover:bg-pink-50 border-pink-200 hover:border-[#E11D48]/50'
                }`}
                title="Toggle Dark / Light Theme"
              >
                <span className={`w-2 h-2 rounded-full ${isDark ? 'bg-rose-400' : 'bg-amber-400'}`} />
                <span>{isDark ? 'Dark' : 'Light'}</span>
              </button>
            </div>
          </div>

          <div className={`h-[1px] w-full ${isDark ? 'bg-rose-500/20' : 'bg-pink-200/70'}`} />

          {/* Navigation Links */}
          <nav className="flex flex-col space-y-1.5">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) => `
                  group w-full text-left px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold
                  transition-[transform,background-color,border-color,color,box-shadow] duration-200 ease-ui-out
                  flex items-center justify-between select-none border
                  ${
                    isActive
                      ? 'bg-gradient-to-r from-[#E11D48] via-[#BE185D] to-[#E11D48] border-[#FB7185]/40 text-white shadow-[0_8px_22px_-4px_rgba(225,29,72,0.45),inset_0_1px_0_rgba(255,255,255,0.22)] font-bold'
                      : isDark
                        ? 'border-transparent text-rose-100/80 hover:bg-[#21121C] hover:border-rose-900/50 hover:text-white hover:translate-x-1 hover:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5)]'
                        : 'border-transparent text-[#552737] hover:bg-pink-50/90 hover:border-pink-200/80 hover:text-[#BE185D] hover:translate-x-1 hover:shadow-[0_6px_16px_-4px_rgba(225,29,72,0.12)]'
                  }
                `}
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-3">
                      <i className={`${item.icon} text-sm w-4 text-center icon-nudge`} />
                      <span>{item.label}</span>
                    </div>
                    {item.badge ? (
                      <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-md border tracking-wider ${
                        isActive
                          ? 'bg-black/25 text-white border-white/25'
                          : isDark
                            ? 'bg-[#120910] text-rose-300 border-rose-900/50'
                            : 'bg-pink-100/80 text-[#BE185D] border-pink-200'
                      }`}>
                        {item.badge}
                      </span>
                    ) : (
                      isActive && <span className="w-1.5 h-1.5 rounded-full bg-white/90" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Django Admin Portal Direct Link */}
          <div className="pt-1">
            <button
              type="button"
              onClick={openDjangoAdmin}
              className={`group w-full py-2.5 px-3.5 rounded-xl text-xs font-bold flex items-center justify-between border interactive-pill cursor-pointer surface-card ${
                isDark
                  ? 'border-rose-900/45 text-rose-200 bg-[#21121C] hover:bg-rose-950/70 hover:border-rose-500/50'
                  : 'border-pink-200 text-[#BE185D] bg-pink-50/80 hover:bg-white hover:border-[#E11D48]/50'
              }`}
            >
              <span className="flex items-center gap-2">
                <i className="fas fa-user-shield text-xs" />
                <span>Django Admin Panel</span>
              </span>
              <i className="fas fa-external-link-alt text-[10px] icon-nudge" />
            </button>
          </div>
        </div>

        {/* Lower Portion: User Profile Card & Logout */}
        <div className={`pt-4 border-t mt-4 ${isDark ? 'border-rose-900/40' : 'border-pink-200/60'}`}>
          {user ? (
            <div className={`p-3.5 rounded-2xl border text-center space-y-2.5 surface-card surface-hover ${
              isDark
                ? 'bg-[#21121C] border-rose-900/45 text-white'
                : 'bg-white border-pink-200'
            }`}>
              <div className="flex items-center gap-2.5 text-left">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm surface-card ${
                  isDark
                    ? 'bg-rose-600/30 text-rose-300 border border-rose-500/40'
                    : 'bg-pink-100 text-[#BE185D] border border-pink-200'
                }`}>
                  {user.email ? user.email.charAt(0).toUpperCase() : 'U'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-bold truncate ${
                    isDark ? 'text-white' : 'text-[#1F101A]'
                  }`}>
                    {user.first_name || user.name || user.email?.split('@')[0]}
                  </p>
                  <p className={`text-[10px] truncate ${
                    isDark ? 'text-rose-200/70' : 'text-[#7A4B60]'
                  }`}>
                    {user.email}
                  </p>
                </div>
              </div>

              {isAdmin && (
                <div className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase inline-flex items-center gap-1.5 ${
                  isDark
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}>
                  <i className="fas fa-shield-halved text-[9px]" />
                  <span>Administrator</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className={`w-full py-2 px-3 rounded-xl text-xs font-bold interactive-pill flex items-center justify-center gap-2 cursor-pointer border ${
                  isDark
                    ? 'bg-[#120910] text-rose-300 border-rose-900/50 hover:bg-rose-950/75 hover:border-rose-500/55 hover:text-white'
                    : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                }`}
              >
                <i className="fas fa-right-from-bracket text-xs" />
                <span>Logout Session</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAuthModalTab('login');
                setAuthModalOpen(true);
              }}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider interactive-lift shadow-md shadow-rose-500/25 bg-gradient-to-r from-[#E11D48] via-[#BE185D] to-[#E11D48] text-white cursor-pointer"
            >
              Sign In / Register
            </button>
          )}
        </div>
      </aside>


      {/* Global Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialTab={authModalTab}
      />
    </>
  );
}
