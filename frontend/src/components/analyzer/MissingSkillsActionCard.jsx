import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';

/**
 * Shared missing-skills action cloud used by both StandardAnalyzer and AIAnalyzer
 * to avoid duplicated JSX and keep Coding Lab / Mock Interview routing identical.
 */
export default function MissingSkillsActionCard({
  title = 'Missing ATS Keywords (click any skill to practice):',
  missingSkills = [],
  claimedSkills = [],
  targetRole = '',
  resumeText = '',
  copied = false,
  onCopy,
}) {
  const { isDark } = useTheme();
  const navigate = useNavigate();

  if (!Array.isArray(missingSkills) || missingSkills.length === 0) return null;

  return (
    <div
      className={`rounded-3xl border p-6 shadow-xs ${
        isDark ? 'bg-[#180D15] border-rose-900/50' : 'bg-white border-pink-200/80 shadow-rose-500/5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <i className="fas fa-triangle-exclamation text-amber-500" />
          <h4 className={`text-sm sm:text-base font-bold font-poppins ${isDark ? 'text-white' : 'text-[#2B0F1C]'}`}>
            {title}
          </h4>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              navigate('/coding-lab', {
                state: {
                  targetRole,
                  missingSkills,
                  claimedSkills,
                  focusSkill: missingSkills[0] || '',
                },
              })
            }
            className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition inline-flex items-center gap-1.5 cursor-pointer ${
              isDark
                ? 'bg-amber-500/15 border-amber-500/35 text-amber-300 hover:bg-amber-500/25'
                : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
            }`}
          >
            <i className="fas fa-code text-[11px]" />
            <span>Practice Gaps in Coding Lab</span>
          </button>
          <button
            type="button"
            onClick={() =>
              navigate('/interview-lab', {
                state: {
                  targetRole,
                  resumeText,
                  missingSkills,
                  claimedSkills,
                },
              })
            }
            className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition inline-flex items-center gap-1.5 cursor-pointer ${
              isDark
                ? 'bg-rose-500/15 border-rose-500/35 text-rose-300 hover:bg-rose-500/25'
                : 'bg-rose-50 border-rose-200 text-[#BE185D] hover:bg-rose-100'
            }`}
          >
            <i className="fas fa-microphone-lines text-[11px]" />
            <span>Mock Interview on Gaps</span>
          </button>
          {onCopy && (
            <button
              type="button"
              onClick={onCopy}
              className="text-xs font-semibold text-rose-500 hover:underline cursor-pointer px-1.5"
            >
              {copied ? 'Copied!' : 'Copy All'}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {missingSkills.map((sk) => (
          <button
            key={sk}
            type="button"
            onClick={() =>
              navigate('/coding-lab', {
                state: {
                  targetRole,
                  focusSkill: sk,
                  missingSkills: [sk, ...missingSkills.filter((x) => x !== sk)],
                  claimedSkills,
                },
              })
            }
            title={`Practice "${sk}" in Coding Lab`}
            className={`text-xs font-semibold px-3 py-1.5 rounded-xl border surface-hover flex items-center gap-1.5 cursor-pointer transition hover:scale-[1.03] ${
              isDark
                ? 'bg-red-950/55 border-red-500/40 text-red-200 hover:border-amber-400'
                : 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
            }`}
          >
            <i className="fas fa-code text-[10px]" />
            <span>{sk}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
