import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function MetricCard({ label, value, subtext, statusColor }) {
  const { isDark } = useTheme();

  return (
    <div
      className={`border rounded-2xl p-5 flex flex-col justify-between surface-card surface-hover interactive-lift ${
        isDark
          ? 'bg-[#170D14] border-rose-900/45 text-white hover:border-rose-500/50'
          : 'bg-white border-pink-200/90 text-[#2E0F1D] hover:border-rose-400'
      }`}
    >
      <div className={`text-xs uppercase tracking-wider font-semibold mb-1 ${
        isDark ? 'text-rose-200/75' : 'text-[#614A56]'
      }`}>
        {label}
      </div>
      <div className="text-3xl md:text-4xl font-extrabold font-poppins tabular-nums" style={{ color: statusColor || '#E11D48' }}>
        {value}
      </div>
      {subtext && (
        <div className={`text-xs mt-2 font-medium ${isDark ? 'text-rose-200/70' : 'text-[#614A56]'}`}>
          {subtext}
        </div>
      )}
    </div>
  );
}
