import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function EmptyState({ icon = 'fa-cloud-upload-alt', text }) {
  const { isDark } = useTheme();

  return (
    <div
      className={`border border-dashed rounded-2xl p-8 sm:p-10 text-center flex flex-col items-center justify-center surface-card surface-hover ${
        isDark
          ? 'border-rose-900/55 bg-[#120910]/65 text-rose-100/85'
          : 'border-rose-200 bg-[#FFF8FA] text-[#5E3A4A]'
      }`}
    >
      <div
        className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl mb-3 surface-card ${
          isDark ? 'bg-[#21121C] border border-rose-900/50 text-rose-400' : 'bg-white border border-pink-200 text-[#E11D48]'
        }`}
      >
        <i className={`fas ${icon}`} />
      </div>
      <p className="text-xs sm:text-sm max-w-md font-medium">{text}</p>
    </div>
  );
}
