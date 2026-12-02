import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function FeatureCard({ icon, title, description }) {
  const { isDark } = useTheme();

  return (
    <div className="feature-card flex flex-col items-center text-center group cursor-default">
      <div
        className={`w-14 h-14 rounded-2xl border flex items-center justify-center text-xl mb-4 surface-card transition-transform duration-200 ease-ui-out group-hover:scale-105 group-hover:-translate-y-0.5 ${
          isDark
            ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
            : 'bg-pink-50 border-pink-200 text-[#E11D48]'
        }`}
      >
        <i className={`fas ${icon}`} />
      </div>
      <h3 className={`text-lg sm:text-xl font-bold font-poppins mb-2 ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
        {title}
      </h3>
      <p className={`text-xs sm:text-sm leading-relaxed ${isDark ? 'text-rose-200/80' : 'text-[#614A56]'}`}>
        {description}
      </p>
    </div>
  );
}
