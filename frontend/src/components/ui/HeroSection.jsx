import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function HeroSection({ title, subtitle, badge }) {
  const { isDark } = useTheme();

  return (
    <div className="bezel-shell mb-10 animate-panel-deal surface-hover">
      <div
        className={`bezel-core relative overflow-hidden p-8 md:p-14 text-center border ${
          isDark
            ? 'bg-gradient-to-br from-[#1C0E18] via-[#241120] to-[#140A12] border-rose-900/45'
            : 'bg-gradient-to-br from-white via-[#FFF5F8] to-[#FFE4E6]/70 border-pink-200/80'
        }`}
      >
        {badge && (
          <span
            className={`inline-flex items-center gap-2 text-xs px-4 py-1.5 rounded-full uppercase tracking-wider font-bold mb-4 surface-card ${
              isDark
                ? 'bg-rose-950/80 text-rose-300 border border-rose-800/60'
                : 'bg-white text-[#BE185D] border border-pink-200'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {badge}
          </span>
        )}
        <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight mb-4 bg-gradient-to-r from-[#BE185D] via-[#E11D48] to-[#FB7185] bg-clip-text text-transparent font-poppins pb-1 leading-[1.12]">
          {title}
        </h1>
        {subtitle && (
          <p
            className={`text-base md:text-xl max-w-3xl mx-auto leading-relaxed font-normal ${
              isDark ? 'text-rose-200/80' : 'text-[#614A56]'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
