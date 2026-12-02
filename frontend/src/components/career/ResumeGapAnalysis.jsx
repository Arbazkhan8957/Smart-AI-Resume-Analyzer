import React, { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../api/endpoints';

export default function ResumeGapAnalysis({ resumeText, targetRole, requiredSkills, onBridgeGaps }) {
  const { isDark } = useTheme();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchGapAnalysis();
  }, [resumeText, targetRole]);

  const fetchGapAnalysis = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient(API_ENDPOINTS.CAREER_GAP_ANALYSIS, {
        body: {
          resume_text: resumeText || '',
          target_role: targetRole || 'Frontend Developer',
          required_skills: requiredSkills || []
        }
      });
      setData(res);
    } catch (err) {
      console.error('Gap analysis error:', err);
      setError('Could not run automated gap analysis.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className={`rounded-2xl p-6 sm:p-8 border animate-pulse my-4 text-center ${
        isDark ? 'bg-[#170D14] border-white/10' : 'bg-white border-pink-100'
      }`}>
        <div className="w-10 h-10 border-3 border-rose-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
          Auditing resume for missing skills, metrics, and ATS gaps...
        </p>
      </div>
    );
  }

  if (!data) return null;

  const {
    health_score,
    missing_skills,
    quantifiable_metrics,
    section_audit,
    missing_sections,
    red_flags
  } = data;

  return (
    <div className={`rounded-2xl border p-6 sm:p-7 my-6 surface-card surface-hover ${
      isDark 
        ? 'bg-[#170D14] border-rose-900/50 text-white' 
        : 'bg-white border-pink-200/90 text-[#2E0F1D]'
    }`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-pink-100 dark:border-white/10 gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-xl shadow-sm shrink-0 ${
            isDark ? 'bg-[#21121C] text-rose-400 border border-rose-900/45' : 'bg-pink-50 text-[#E11D48] border border-pink-100'
          }`}>
            <i className="fas fa-magnifying-glass-chart" />
          </div>
          <div>
            <h3 className={`text-lg sm:text-xl font-bold font-poppins leading-tight ${
              isDark ? 'text-white' : 'text-[#2E0F1D]'
            }`}>
              Deep Resume Gap &amp; Missing Elements Audit
            </h3>
            <p className={`text-xs mt-0.5 font-medium ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
              Automated scan for missing skills, quantifiable metrics, sections, and ATS flags
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className={`px-3 py-1.5 rounded-xl border text-center ${
            health_score >= 80 
              ? (isDark ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-400' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
              : health_score >= 60
              ? (isDark ? 'bg-amber-950/40 border-amber-500/30 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-700')
              : (isDark ? 'bg-rose-950/40 border-rose-500/30 text-rose-400' : 'bg-rose-50 border-rose-200 text-rose-700')
          }`}>
            <span className="text-[10px] font-bold block uppercase tracking-wider">Gap Health Score</span>
            <span className="text-base sm:text-lg font-black font-poppins">{health_score}%</span>
          </div>
        </div>
      </div>

      {/* 4-Card Analysis Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 my-5">
        {/* 1. Missing Critical Skills */}
        <div className={`rounded-xl p-4 border flex flex-col justify-between surface-hover ${
          isDark ? 'bg-[#21121C] border-rose-900/45' : 'bg-pink-50/40 border-pink-100'
        }`}>
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-bold font-poppins uppercase tracking-wider ${
                isDark ? 'text-rose-300' : 'text-[#A2143D]'
              }`}>
                🎯 Missing Skills
              </span>
              <span className="text-xs font-black text-rose-500">
                {missing_skills.total_missing}
              </span>
            </div>
            {missing_skills.high_priority.length > 0 ? (
              <div className="space-y-1.5 mt-2">
                <span className="text-[11px] font-semibold text-rose-500 block">High Priority:</span>
                <div className="flex flex-wrap gap-1.5">
                  {missing_skills.high_priority.map((sk, idx) => (
                    <span key={idx} className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                      isDark ? 'bg-rose-950/80 text-rose-200 border-rose-500/35' : 'bg-rose-100 text-rose-800 border-rose-200'
                    }`}>
                      + {sk}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-emerald-500 font-semibold mt-2">✓ All core skills detected!</p>
            )}
          </div>
          {missing_skills.medium_priority.length > 0 && (
            <div className="mt-3 pt-2 border-t border-black/5 dark:border-white/10">
              <span className={`text-[10px] font-semibold ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
                Secondary: {missing_skills.medium_priority.join(', ')}
              </span>
            </div>
          )}
        </div>

        {/* 2. Quantifiable Impact Audit */}
        <div className={`rounded-xl p-4 border flex flex-col justify-between surface-hover ${
          isDark ? 'bg-[#21121C] border-rose-900/45' : 'bg-pink-50/40 border-pink-100'
        }`}>
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-bold font-poppins uppercase tracking-wider ${
                isDark ? 'text-rose-300' : 'text-[#A2143D]'
              }`}>
                📊 Quantifiable Metrics
              </span>
              <span className={`text-xs font-black ${
                quantifiable_metrics.score >= 60 ? 'text-emerald-500' : 'text-amber-500'
              }`}>
                {quantifiable_metrics.score}%
              </span>
            </div>
            <p className={`text-xs mt-1 leading-relaxed ${isDark ? 'text-rose-100/90' : 'text-[#4E2D3D]'}`}>
              Found <strong>{quantifiable_metrics.bullets_with_metrics_count}</strong> metric bullets with numbers/%. 
              <strong> {quantifiable_metrics.bullets_lacking_metrics_count}</strong> bullets lack measurable outcomes.
            </p>
          </div>
          <div className="mt-3 pt-2 border-t border-black/5 dark:border-white/10">
            <span className="text-[10px] font-semibold text-amber-500">
              Tip: Add % latency, $ saved, or user scale
            </span>
          </div>
        </div>

        {/* 3. Section Completeness */}
        <div className={`rounded-xl p-4 border flex flex-col justify-between surface-hover ${
          isDark ? 'bg-[#21121C] border-rose-900/45' : 'bg-pink-50/40 border-pink-100'
        }`}>
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-bold font-poppins uppercase tracking-wider ${
                isDark ? 'text-rose-300' : 'text-[#A2143D]'
              }`}>
                📑 Section Health
              </span>
              <span className={`text-xs font-black ${
                missing_sections.length === 0 ? 'text-emerald-500' : 'text-rose-500'
              }`}>
                {missing_sections.length === 0 ? 'Complete' : `${missing_sections.length} Missing`}
              </span>
            </div>
            {missing_sections.length > 0 ? (
              <ul className="text-xs space-y-1 mt-1 text-rose-500">
                {missing_sections.slice(0, 3).map((sec, idx) => (
                  <li key={idx} className="flex items-center gap-1.5">
                    <span className="text-xs">⚠️</span>
                    <span>{sec}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-emerald-500 font-semibold mt-2">
                ✓ All vital sections present
              </p>
            )}
          </div>
          <div className="mt-3 pt-2 border-t border-black/5 dark:border-white/10">
            <span className={`text-[10px] font-semibold ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
              Summary, Experience, Skills, Education
            </span>
          </div>
        </div>

        {/* 4. ATS Formatting Red Flags */}
        <div className={`rounded-xl p-4 border flex flex-col justify-between surface-hover ${
          isDark ? 'bg-[#21121C] border-rose-900/45' : 'bg-pink-50/40 border-pink-100'
        }`}>
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-bold font-poppins uppercase tracking-wider ${
                isDark ? 'text-rose-300' : 'text-[#A2143D]'
              }`}>
                🛡️ ATS Format Flags
              </span>
              <span className={`text-xs font-black ${
                red_flags.length === 0 ? 'text-emerald-500' : 'text-amber-500'
              }`}>
                {red_flags.length} Flags
              </span>
            </div>
            {red_flags.length > 0 ? (
              <ul className={`text-xs space-y-1 mt-1 ${isDark ? 'text-rose-100' : 'text-[#2E0F1D]'}`}>
                {red_flags.slice(0, 2).map((flag, idx) => (
                  <li key={idx} className="truncate">
                    • {flag.message}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-emerald-500 font-semibold mt-2">
                ✓ 0 formatting red flags detected
              </p>
            )}
          </div>
          <div className="mt-3 pt-2 border-t border-black/5 dark:border-white/10">
            <span className={`text-[10px] font-semibold ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
              Clean single-column standard parser
            </span>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      {missing_skills.high_priority.length > 0 && onBridgeGaps && (
        <div className={`mt-4 pt-4 border-t flex flex-col sm:flex-row items-center justify-between gap-3 ${
          isDark ? 'border-white/10' : 'border-pink-100'
        }`}>
          <div className={`text-xs font-medium ${isDark ? 'text-rose-100/90' : 'text-[#5E3A4A]'}`}>
            ⚡ Ready to close these gaps? Enhance your resume bullet points and practice dynamic fundamentals.
          </div>
          <button
            type="button"
            onClick={onBridgeGaps}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[#E11D48] hover:bg-[#BE185D] text-white shadow-md shadow-rose-500/25 interactive-lift flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <i className="fas fa-wand-magic-sparkles" />
            <span>Bridge Gaps Now</span>
          </button>
        </div>
      )}
    </div>
  );
}
