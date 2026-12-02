import React, { useState } from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function Expander({ title, children, defaultOpen = false, onToggle, icon }) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const { isDark } = useTheme();

  const toggle = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (onToggle) onToggle(next);
  };

  return (
    <div
      className={`rounded-2xl border overflow-hidden mb-4 surface-card surface-hover ${
        isDark
          ? 'bg-[#170D14] border-rose-900/45 text-white'
          : 'bg-white border-pink-200/80 text-[#2B0F1C]'
      }`}
    >
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        className={`w-full px-5 py-3.5 text-left text-sm font-bold flex items-center justify-between interactive-press cursor-pointer ${
          isDark
            ? 'bg-[#21121C] hover:bg-[#2A1624] text-white border-b border-rose-900/40'
            : 'bg-gradient-to-r from-pink-50/85 to-white hover:from-pink-100/70 hover:to-pink-50/30 text-[#2B0F1C] border-b border-pink-100'
        }`}
      >
        <span className="flex items-center gap-2.5">
          {icon && <span className="text-base">{icon}</span>}
          <span>{title}</span>
        </span>
        <i
          className={`fas fa-chevron-down text-xs transition-transform duration-200 ease-ui-out ${
            isOpen ? 'rotate-180' : ''
          } ${isDark ? 'text-rose-400' : 'text-[#BE185D]'}`}
        />
      </button>
      {isOpen && (
        <div className={`p-5 animate-panel-deal ${isDark ? 'text-rose-100/90' : 'text-gray-800'}`}>
          {children}
        </div>
      )}
    </div>
  );
}
