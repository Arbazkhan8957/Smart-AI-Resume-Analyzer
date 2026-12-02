import React from 'react';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';

const VARIANT_STYLES = {
  success: {
    icon: 'fa-circle-check',
    accent: 'text-emerald-500',
    borderDark: 'border-emerald-500/50',
    borderLight: 'border-emerald-300',
  },
  error: {
    icon: 'fa-circle-exclamation',
    accent: 'text-red-500',
    borderDark: 'border-red-500/50',
    borderLight: 'border-red-300',
  },
  info: {
    icon: 'fa-circle-info',
    accent: 'text-[#E11D48]',
    borderDark: 'border-rose-500/45',
    borderLight: 'border-rose-200',
  },
};

export default function Toast() {
  const { toasts, removeToast } = useToast();
  const { isDark } = useTheme();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
      {toasts.map((toast) => {
        const style = VARIANT_STYLES[toast.type] || VARIANT_STYLES.info;
        return (
          <div
            key={toast.id}
            className={`toast-enter pointer-events-auto rounded-2xl p-3.5 border surface-card flex items-start gap-3 backdrop-blur-md ${
              isDark
                ? `bg-[#170D14]/95 text-white ${style.borderDark}`
                : `bg-white/95 text-[#2E0F1D] ${style.borderLight}`
            }`}
          >
            <i className={`fas ${style.icon} text-base mt-0.5 ${style.accent}`} />
            <div className="flex-1 text-xs font-medium leading-relaxed">
              <span>{toast.message}</span>
              {toast.link && (
                <a
                  href={toast.link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#E11D48] font-bold ml-1.5 hover:underline inline-block"
                >
                  [{toast.link.name}]
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              className={`text-xs cursor-pointer transition-colors duration-150 ${
                isDark ? 'text-rose-200/70 hover:text-white' : 'text-[#5E3A4A] hover:text-[#2E0F1D]'
              }`}
            >
              <i className="fas fa-xmark" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
