import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function PageHeader({ title, subtitle, badge, action }) {
  const { isDark } = useTheme();

  return (
    <div className="bezel-shell mb-8 animate-panel-deal surface-hover">
      <div
        className={`bezel-core relative overflow-hidden p-6 md:p-8 text-center border ${
          isDark
            ? 'bg-gradient-to-br from-[#1C0E18] via-[#241120] to-[#140A12] border-rose-900/45'
            : 'bg-gradient-to-br from-white via-[#FFF5F8] to-[#FFE4E6]/60 border-pink-200/80'
        }`}
      >
        {/* Ambient Background Glow Orbs */}
        <div
          className={`absolute -top-12 -right-12 w-48 h-48 rounded-full blur-3xl pointer-events-none ${
            isDark ? 'bg-rose-500/10' : 'bg-pink-300/25'
          }`}
        />
        <div
          className={`absolute -bottom-12 -left-12 w-48 h-48 rounded-full blur-3xl pointer-events-none ${
            isDark ? 'bg-pink-600/10' : 'bg-rose-200/30'
          }`}
        />

        <div className="relative z-10">
          {badge && (
            <span
              className={`inline-flex items-center gap-1.5 text-xs px-3.5 py-1.5 rounded-full uppercase tracking-wider font-bold mb-3 surface-card ${
                isDark
                  ? 'bg-rose-950/80 text-rose-300 border border-rose-800/60'
                  : 'bg-white text-[#BE185D] border border-pink-200'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]" />
              {badge}
            </span>
          )}
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-3 bg-gradient-to-r from-[#BE185D] via-[#E11D48] to-[#FB7185] bg-clip-text text-transparent font-poppins pb-1 leading-[1.12]">
            {title}
          </h1>
          {subtitle && (
            <p
              className={`text-sm md:text-base max-w-2xl mx-auto leading-relaxed font-normal ${
                isDark ? 'text-rose-200/80' : 'text-[#614A56]'
              }`}
            >
              {subtitle}
            </p>
          )}
          {action && <div className="mt-5 flex items-center justify-center gap-3">{action}</div>}
        </div>
      </div>
    </div>
  );
}
