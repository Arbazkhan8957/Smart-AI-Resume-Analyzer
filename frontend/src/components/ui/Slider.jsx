import React from 'react';
import { useTheme } from '../../context/ThemeContext';

const SCORE_LABELS = {
  1: 'Needs Work',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Outstanding',
};

export default function Slider({ label, value, onChange, min = 1, max = 5, help, helpText }) {
  const { isDark } = useTheme();
  const options = [];
  for (let i = min; i <= max; i += 1) {
    options.push(i);
  }
  const pct = max > min ? Math.min(100, Math.max(0, ((Number(value) - min) / (max - min)) * 100)) : 0;

  return (
    <div
      className={`p-5 sm:p-6 rounded-2xl border surface-card surface-hover ${
        isDark
          ? 'bg-[#170D14]/95 border-rose-900/50 text-white'
          : 'bg-white border-rose-200/90 text-[#2E0F1D]'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
        <label className={`text-xs sm:text-sm font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
          {label}
        </label>
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1" aria-label={`${value} out of ${max} stars`}>
            {options.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onChange(n)}
                title={`${n} - ${SCORE_LABELS[n] || ''}`}
                className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer interactive-pill ${
                  n <= value
                    ? 'bg-gradient-to-br from-[#E11D48] to-[#BE185D] text-white shadow-md shadow-rose-500/30 border border-rose-400/40'
                    : isDark
                    ? 'bg-[#21121C] border border-rose-800/55 text-rose-200/80 hover:text-white hover:border-rose-400'
                    : 'bg-[#FFF5F8] border border-rose-200 text-[#9E1438]/70 hover:text-[#E11D48] hover:border-[#E11D48]/60'
                }`}
              >
                <i className="fas fa-star text-[11px]" />
              </button>
            ))}
          </div>
          <span
            className={`px-3 py-1 rounded-xl border text-xs font-extrabold tabular-nums shadow-sm ${
              isDark
                ? 'bg-[#23121E] border-emerald-500/45 text-emerald-300'
                : 'bg-gradient-to-r from-rose-50 to-pink-50 border-rose-200 text-[#BE185D]'
            }`}
          >
            {value}/{max} • {SCORE_LABELS[value] || ''}
          </span>
        </div>
      </div>

      <div
        className={`px-3 py-2.5 rounded-xl border ${
          isDark ? 'bg-[#120910] border-rose-900/40' : 'bg-[#FFF8FA] border-pink-100'
        }`}
      >
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(parseInt(e.target.value, 10))}
          style={{ '--range-pct': `${pct}%` }}
          className="w-full cursor-pointer"
        />
      </div>

      <div className={`flex justify-between items-center text-[11px] font-bold mt-2.5 ${isDark ? 'text-rose-100/85' : 'text-[#5E3A4A]'}`}>
        <span>{min} · {SCORE_LABELS[min] || 'Low'}</span>
        <div className="flex items-center gap-2 sm:gap-3">
          {options.map((n) => (
            <button
              key={`tick-${n}`}
              type="button"
              onClick={() => onChange(n)}
              className={`tabular-nums cursor-pointer px-2 py-0.5 rounded-md transition-colors duration-150 ${
                Number(value) === n
                  ? isDark
                    ? 'bg-rose-500/20 text-rose-300 font-black'
                    : 'bg-rose-100 text-[#BE185D] font-black'
                  : isDark
                    ? 'text-rose-200/80 hover:text-white hover:bg-[#21121C]'
                    : 'text-[#5E3A4A] hover:text-[#BE185D] hover:bg-rose-50'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
        <span>{max} · {SCORE_LABELS[max] || 'High'}</span>
      </div>

      {(help || helpText) && (
        <p className={`text-xs mt-2.5 leading-relaxed ${isDark ? 'text-rose-100/85' : 'text-[#4E2D3D]'}`}>
          {help || helpText}
        </p>
      )}
    </div>
  );
}
