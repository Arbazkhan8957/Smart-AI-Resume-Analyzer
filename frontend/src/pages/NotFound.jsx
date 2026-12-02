import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/FormElements';
import { useTheme } from '../context/ThemeContext';

export default function NotFound() {
  const navigate = useNavigate();
  const { isDark } = useTheme();

  return (
    <div className="py-16 px-4 flex items-center justify-center animate-modal-in">
      <div className="bezel-shell w-full max-w-lg surface-hover">
        <div
          className={`bezel-core p-8 sm:p-10 text-center space-y-5 border ${
            isDark
              ? 'bg-[#170D14] border-rose-900/45 text-white'
              : 'bg-white border-pink-200/80 text-[#2E0F1D]'
          }`}
        >
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#E11D48] to-[#BE185D] text-white text-2xl font-extrabold font-poppins shadow-lg shadow-rose-500/25">
            404
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold font-poppins tracking-tight">
              Page Not Found
            </h1>
            <p className={`text-xs sm:text-sm max-w-md mx-auto leading-relaxed ${isDark ? 'text-rose-200/75' : 'text-[#5E3A4A]'}`}>
              The route you requested does not exist or has moved inside Smart AI Resume Analyzer.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button variant="primary" onClick={() => navigate('/')}>
              <i className="fas fa-house text-xs" />
              <span>Go to Home</span>
            </Button>
            <Button variant="secondary" onClick={() => navigate('/dashboard')}>
              <i className="fas fa-table-columns text-xs" />
              <span>Open Dashboard</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
