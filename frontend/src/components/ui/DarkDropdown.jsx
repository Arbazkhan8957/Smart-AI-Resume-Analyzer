import React, { useState, useRef, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function DarkDropdown({
  label,
  value,
  onChange,
  options = [],
  placeholder = 'Select an option',
  infoTooltip,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const { isDark } = useTheme();

  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSelect = (option) => {
    onChange(option);
    setIsOpen(false);
  };

  return (
    <div className="relative w-full mb-4" ref={containerRef}>
      {label && (
        <div className="flex items-center justify-between mb-1.5">
          <label className={`text-xs font-bold block ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
            {label}
          </label>
          {infoTooltip && (
            <span
              className={`text-xs cursor-help select-none transition-colors duration-150 ${
                isDark ? 'text-rose-400 hover:text-rose-300' : 'text-rose-500 hover:text-[#BE185D]'
              }`}
              title={infoTooltip}
            >
              <i className="fas fa-circle-info" />
            </span>
          )}
        </div>
      )}

      {/* Trigger */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen((prev) => !prev);
          } else if (e.key === 'Escape') {
            setIsOpen(false);
          }
        }}
        className={`w-full rounded-xl px-4 py-3 text-xs sm:text-sm flex items-center justify-between cursor-pointer select-none border interactive-pill surface-card ${
          isDark
            ? 'bg-[#120910] hover:bg-[#21121C] border-rose-900/50 hover:border-rose-500/55 text-white focus:border-rose-400'
            : 'bg-white hover:bg-[#FFF8FA] border-pink-200 hover:border-[#E11D48]/55 text-[#2B0F1C] focus:border-[#E11D48]'
        }`}
      >
        <span className="truncate font-semibold">{value || placeholder}</span>
        <i
          className={`fas fa-chevron-down text-xs transition-transform duration-200 ease-ui-out ${
            isOpen ? 'rotate-180' : ''
          } ${isDark ? 'text-rose-400' : 'text-[#BE185D]'}`}
        />
      </div>

      {/* Origin-Anchored Dropdown Menu */}
      {isOpen && (
        <div
          className={`animate-popover-in absolute left-0 right-0 top-full mt-2 z-50 rounded-2xl border p-2 max-h-72 overflow-y-auto space-y-1 shadow-2xl ${
            isDark
              ? 'bg-[#170D14] border-rose-900/60 shadow-[0_22px_50px_rgba(0,0,0,0.85)]'
              : 'bg-white border-pink-200 shadow-[0_18px_44px_rgba(225,29,72,0.18)]'
          }`}
        >
          {options.map((opt) => {
            const isSelected = opt === value;
            return (
              <div
                key={opt}
                role="button"
                tabIndex={0}
                onClick={() => handleSelect(opt)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelect(opt);
                  }
                }}
                className={`px-4 py-2.5 text-xs sm:text-sm rounded-xl cursor-pointer interactive-pill font-medium ${
                  isSelected
                    ? isDark
                      ? 'bg-rose-500/20 text-rose-200 font-bold border border-rose-500/40'
                      : 'bg-pink-100/90 text-[#BE185D] font-bold border border-pink-300'
                    : isDark
                      ? 'text-rose-100/85 hover:bg-[#21121C] hover:text-white'
                      : 'text-[#2E0F1D] hover:bg-pink-50 hover:text-[#BE185D]'
                }`}
              >
                {opt}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
