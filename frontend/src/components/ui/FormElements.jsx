import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export function SelectField({ label, value, onChange, options, help }) {
  const { isDark } = useTheme();

  return (
    <div className="mb-4">
      {label && (
        <label className={`block text-xs sm:text-sm font-bold mb-1.5 ${
          isDark ? 'text-rose-200' : 'text-[#2E0F1D]'
        }`}>
          {label}
        </label>
      )}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium border outline-none transition-colors duration-150 cursor-pointer ${
          isDark
            ? 'bg-[#120910] border-rose-900/60 text-white focus:border-rose-400'
            : 'bg-[#FFF8FA] border-pink-200 text-gray-900 focus:border-[#E11D48] focus:bg-white'
        }`}
      >
        {options.map((opt) => {
          const val = typeof opt === 'object' ? opt.value : opt;
          const lbl = typeof opt === 'object' ? opt.label : opt;
          return (
            <option
              key={val}
              value={val}
              className={isDark ? 'bg-[#170D14] text-white' : 'bg-white text-gray-900'}
            >
              {lbl}
            </option>
          );
        })}
      </select>
      {help && (
        <p className={`text-xs mt-1 ${isDark ? 'text-rose-300/65' : 'text-[#7D5A6C]'}`}>
          {help}
        </p>
      )}
    </div>
  );
}

export function TextField({ label, value, onChange, placeholder, type = 'text', help, tooltip, required }) {
  const { isDark } = useTheme();

  return (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-1.5">
        {label && (
          <label className={`text-xs sm:text-sm font-bold ${
            isDark ? 'text-rose-200' : 'text-[#2E0F1D]'
          }`}>
            {label} {required && <span className="text-rose-500">*</span>}
          </label>
        )}
        {tooltip && <i className="fas fa-circle-info text-xs text-rose-400 cursor-help" title={tooltip} />}
      </div>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className={`w-full rounded-xl px-3.5 py-2.5 text-xs sm:text-sm border outline-none transition-colors duration-150 ${
          isDark
            ? 'bg-[#120910] border-rose-900/60 text-white placeholder-rose-200/75 focus:border-rose-400'
            : 'bg-[#FFF8FA] border-pink-200 text-gray-900 placeholder-[#7D5A6C]/80 focus:border-[#E11D48] focus:bg-white'
        }`}
      />
      {help && (
        <p className={`text-xs mt-1 ${isDark ? 'text-rose-200/80' : 'text-[#5E3A4A]'}`}>
          {help}
        </p>
      )}
    </div>
  );
}

export function TextAreaField({ label, value, onChange, placeholder, rows = 4, tooltip, help }) {
  const { isDark } = useTheme();

  return (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-1.5">
        {label && (
          <label className={`text-xs sm:text-sm font-bold ${
            isDark ? 'text-rose-200' : 'text-[#2E0F1D]'
          }`}>
            {label}
          </label>
        )}
        {tooltip && <i className="fas fa-circle-info text-xs text-rose-400 cursor-help" title={tooltip} />}
      </div>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full rounded-xl p-3.5 text-xs sm:text-sm border outline-none transition-colors duration-150 resize-y ${
          isDark
            ? 'bg-[#120910] border-rose-900/60 text-white placeholder-rose-200/75 focus:border-rose-400'
            : 'bg-[#FFF8FA] border-pink-200 text-gray-900 placeholder-[#7D5A6C]/80 focus:border-[#E11D48] focus:bg-white'
        }`}
      />
      {help && (
        <p className={`text-xs mt-1 ${isDark ? 'text-rose-200/80' : 'text-[#5E3A4A]'}`}>
          {help}
        </p>
      )}
    </div>
  );
}

export function Button({ children, onClick, disabled, variant = 'primary', fullWidth, type = 'button', className = '' }) {
  const { isDark } = useTheme();
  const base = 'font-bold text-xs sm:text-sm interactive-lift flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed rounded-xl whitespace-nowrap';

  let styles = '';
  if (variant === 'primary') {
    styles = 'bg-gradient-to-r from-[#E11D48] to-[#BE185D] hover:from-[#BE185D] hover:to-[#9F1239] text-white shadow-lg shadow-rose-500/25 px-5 py-2.5';
  } else if (variant === 'action') {
    styles = 'bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white shadow-lg shadow-emerald-500/25 px-5 py-2.5';
  } else if (variant === 'secondary') {
    styles = isDark
      ? 'border border-rose-800/80 text-rose-200 bg-[#21121C]/80 hover:bg-rose-950/75 hover:border-rose-500/60 px-4 py-2.5 surface-card'
      : 'border-2 border-pink-200 text-[#BE185D] bg-white hover:bg-pink-50/90 hover:border-[#E11D48]/55 px-4 py-2.5 surface-card';
  } else if (variant === 'danger') {
    styles = 'bg-rose-600 hover:bg-rose-700 text-white px-4 py-2.5 shadow-md shadow-rose-600/25';
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${styles} ${fullWidth ? 'w-full' : ''} ${className}`}
    >
      {children}
    </button>
  );
}

export function Spinner({ message }) {
  const { isDark } = useTheme();

  return (
    <div className="flex flex-col items-center justify-center p-8 space-y-4">
      <div
        className={`w-10 h-10 border-4 rounded-full animate-spin ${
          isDark ? 'border-rose-950 border-t-rose-400' : 'border-pink-200 border-t-[#E11D48]'
        }`}
        style={{ animationDuration: '650ms' }}
      />
      {message && (
        <p className={`text-xs sm:text-sm font-semibold ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
          {message}
        </p>
      )}
    </div>
  );
}

export function Alert({ type = 'info', message, title }) {
  const { isDark } = useTheme();

  const styles = isDark ? {
    info: 'bg-rose-950/40 border-rose-800/60 text-rose-300',
    success: 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300',
    warning: 'bg-amber-950/40 border-amber-800/60 text-amber-300',
    error: 'bg-rose-950/50 border-rose-800/70 text-rose-300',
  } : {
    info: 'bg-pink-50 border-pink-200 text-[#BE185D]',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    warning: 'bg-amber-50 border-amber-200 text-amber-800',
    error: 'bg-rose-50 border-rose-200 text-rose-800',
  };

  return (
    <div className={`p-4 rounded-2xl border ${styles[type]} mb-4 animate-panel-deal shadow-xs`}>
      {title && <h4 className="font-bold text-sm mb-1">{title}</h4>}
      <p className="text-xs sm:text-sm font-medium">{message}</p>
    </div>
  );
}

export function ProgressBar({ value = 0, label }) {
  const { isDark } = useTheme();
  const clamped = Math.min(100, Math.max(0, Number(value) || 0));

  return (
    <div className="w-full mb-4">
      {label && (
        <div className={`flex justify-between text-xs font-semibold mb-1.5 ${
          isDark ? 'text-rose-200/80' : 'text-[#614A56]'
        }`}>
          <span>{label}</span>
          <span className="font-mono tabular-nums">{Math.round(clamped)}%</span>
        </div>
      )}
      <div className={`w-full h-2.5 rounded-full overflow-hidden p-0.5 ${
        isDark ? 'bg-rose-950/60 border border-rose-900/40' : 'bg-pink-100/70 border border-pink-200/60'
      }`}>
        <div
          className="h-full w-full bg-gradient-to-r from-[#E11D48] via-[#F43F5E] to-[#FB7185] transition-transform duration-300 ease-ui-out rounded-full shadow-xs origin-left"
          style={{ transform: `scaleX(${clamped / 100})` }}
        />
      </div>
    </div>
  );
}
