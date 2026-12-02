import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function Tabs({ tabs = [], activeTab, onChange }) {
  const { isDark } = useTheme();

  return (
    <div
      className={`flex gap-1.5 border-b mb-6 pb-1.5 overflow-x-auto scrollbar-none transition-colors duration-150 ${
        isDark ? 'border-rose-900/50' : 'border-pink-200/80'
      }`}
    >
      {tabs.map((tab, idx) => {
        const isObj = typeof tab === 'object' && tab !== null;
        const tabId = isObj ? tab.id : tab;
        const tabLabel = isObj ? tab.label || tab.name || tab.title || tab.id : tab;
        const tabIcon = isObj ? tab.icon : null;
        const isActive = activeTab === tabId || activeTab === idx || activeTab === tab;

        const handleClick = () => {
          if (onChange) {
            if (isObj) {
              onChange(tab.id);
            } else if (typeof activeTab === 'number') {
              onChange(idx);
            } else {
              onChange(tab);
            }
          }
        };

        return (
          <button
            key={isObj ? tab.id || idx : `${tab}-${idx}`}
            type="button"
            onClick={handleClick}
            className={`
              px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap interactive-pill cursor-pointer flex items-center gap-2 border
              ${
                isActive
                  ? 'bg-gradient-to-r from-[#E11D48] to-[#BE185D] border-[#FB7185]/40 text-white shadow-md shadow-rose-500/20'
                  : isDark
                    ? 'border-transparent text-rose-200/65 hover:text-white hover:bg-[#21121C] hover:border-rose-900/45'
                    : 'border-transparent text-[#614A56] hover:text-[#BE185D] hover:bg-white hover:border-pink-200'
              }
            `}
          >
            {tabIcon && <span>{tabIcon}</span>}
            <span>{tabLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
