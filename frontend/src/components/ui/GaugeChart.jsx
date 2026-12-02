import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function CircularGauge({ score, size = 150, title, statusLabel }) {
  const { isDark } = useTheme();
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, Number(score) || 0));
  const offset = circumference - (clamped / 100) * circumference;

  let color = '#EF4444';
  let status = 'Needs Improvement';
  if (clamped >= 80) {
    color = '#10B981';
    status = 'Excellent';
  } else if (clamped >= 60) {
    color = '#F59E0B';
    status = 'Good';
  }

  const finalStatus = statusLabel || status;

  return (
    <div className="flex flex-col items-center justify-center p-3 select-none">
      {title && (
        <h3 className={`text-base sm:text-lg font-bold font-poppins mb-2 ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
          {title}
        </h3>
      )}
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 150 150">
          <circle
            cx="75"
            cy="75"
            r={radius}
            stroke={isDark ? '#2B1421' : '#FCE7ED'}
            strokeWidth="12"
            fill="transparent"
          />
          <circle
            cx="75"
            cy="75"
            r={radius}
            stroke={color}
            strokeWidth="12"
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-[stroke-dashoffset,stroke] duration-500 ease-ui-out"
          />
        </svg>
        <div className="absolute flex flex-col items-center justify-center">
          <span className={`text-3xl font-extrabold font-poppins leading-none tabular-nums ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
            {Math.round(clamped)}
          </span>
          <span className={`text-[10px] font-bold tabular-nums mt-0.5 ${isDark ? 'text-rose-100/90' : 'text-[#5E3A4A]'}`}>/100</span>
        </div>
      </div>
      <div className="mt-3 text-center">
        <span
          className="text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider inline-block"
          style={{
            backgroundColor: `${color}18`,
            color: color,
            border: `1px solid ${color}40`,
          }}
        >
          {finalStatus}
        </span>
      </div>
    </div>
  );
}
