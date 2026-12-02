import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function Footer() {
  const { isDark } = useTheme();

  return (
    <footer className="w-full text-center mt-12 mb-6 px-4">
      <div
        className={`max-w-5xl mx-auto rounded-2xl border px-6 py-4 surface-card surface-hover space-y-1.5 ${
          isDark
            ? 'bg-[#170D14]/90 border-rose-900/40'
            : 'bg-white/95 border-pink-200/80'
        }`}
      >
        <p className={`text-xs sm:text-sm font-semibold transition-colors duration-150 ${
          isDark ? 'text-rose-200' : 'text-[#2E0F1D]'
        }`}>
          Smart AI Resume Analyzer • Built with React 18, Django REST Framework, Google Gemini AI &amp; PyTorch
        </p>
        <p className={`text-[11px] transition-colors duration-150 ${
          isDark ? 'text-rose-300/65' : 'text-[#7A4B60]'
        }`}>
          ATS Optimization, Role Benchmarking &amp; Federated Skill Intelligence • &copy; {new Date().getFullYear()}
        </p>
      </div>
    </footer>
  );
}
