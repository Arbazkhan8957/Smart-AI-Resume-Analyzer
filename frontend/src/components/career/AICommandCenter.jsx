import React, { useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import ResumeGapAnalysis from './ResumeGapAnalysis';
import CodingFundamentalsLab from './CodingFundamentalsLab';
import InterviewReadyLab from './InterviewReadyLab';

export default function AICommandCenter({
  resumeText,
  targetRole,
  requiredSkills = [],
  atsScore,
}) {
  const { isDark } = useTheme();
  const [activeModule, setActiveModule] = useState('gaps'); // 'gaps' | 'coding' | 'interview'

  const effectiveAtsScore = atsScore || 78;
  const matchedSkillCount = Array.isArray(requiredSkills) && resumeText
    ? requiredSkills.filter((sk) => resumeText.toLowerCase().includes(sk.toLowerCase())).length
    : 0;
  const totalRequired = Array.isArray(requiredSkills) ? requiredSkills.length : 0;

  return (
    <div className="w-full space-y-6 my-8 animate-fade-in">
      {/* ========================================================
          ACTION CENTER HEADER
          ======================================================== */}
      <div className={`rounded-3xl border p-6 sm:p-8 surface-card surface-hover relative overflow-hidden ${
        isDark
          ? 'bg-gradient-to-br from-[#1F0D1A] via-[#170D14] to-[#120910] border-rose-900/55 text-white'
          : 'bg-gradient-to-br from-white via-[#FFF5F8] to-[#FFEBF2] border-pink-200/90 text-[#2E0F1D]'
      }`}>
        <div className="absolute top-0 right-0 w-80 h-80 rounded-full bg-rose-500/10 blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-black/10 dark:border-white/10 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider mb-2 border bg-rose-500/10 text-rose-500 border-rose-500/30">
              <span>NEXT STEPS WORKSPACE</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold font-poppins tracking-tight">
              Improve Your Fit for {targetRole || 'This Role'}
            </h2>
            <p className={`text-xs sm:text-sm mt-1 max-w-2xl ${isDark ? 'text-rose-100/90' : 'text-[#5E3A4A]'}`}>
              Switch between detailed resume gap diagnostics, hands-on coding practice for missing skills, and role-based interview preparation.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className={`px-4 py-2.5 rounded-2xl border text-center surface-card ${
              isDark ? 'bg-[#120910]/85 border-rose-900/45' : 'bg-white/95 border-pink-200'
            }`}>
              <span className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
                ATS Score
              </span>
              <div className="text-xl font-black font-poppins text-emerald-500 tabular-nums">
                {effectiveAtsScore}%
              </div>
            </div>

            {totalRequired > 0 && (
              <div className={`px-4 py-2.5 rounded-2xl border text-center surface-card ${
                isDark ? 'bg-[#120910]/85 border-rose-900/45' : 'bg-white/95 border-pink-200'
              }`}>
                <span className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
                  Role Keywords
                </span>
                <div className="text-xl font-black font-poppins text-rose-500 tabular-nums">
                  {matchedSkillCount}/{totalRequired}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Workspace Mode Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 mt-5 relative z-10">
          <button
            type="button"
            onClick={() => setActiveModule('gaps')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold interactive-lift flex items-center gap-2 cursor-pointer ${
              activeModule === 'gaps'
                ? 'bg-[#E11D48] text-white shadow-md shadow-rose-500/25'
                : (isDark ? 'bg-[#120910] border border-rose-900/45 text-rose-100 hover:bg-[#21121C]' : 'bg-white border border-pink-200 text-[#2E0F1D] hover:bg-pink-50/70')
            }`}
          >
            <i className="fas fa-magnifying-glass-chart" />
            <span>1. Detailed Skill Gap Breakdown</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule('coding')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold interactive-lift flex items-center gap-2 cursor-pointer ${
              activeModule === 'coding'
                ? 'bg-[#E11D48] text-white shadow-md shadow-rose-500/25'
                : (isDark ? 'bg-[#120910] border border-rose-900/45 text-rose-100 hover:bg-[#21121C]' : 'bg-white border border-pink-200 text-[#2E0F1D] hover:bg-pink-50/70')
            }`}
          >
            <i className="fas fa-code" />
            <span>2. Coding Practice for Missing Skills</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule('interview')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold interactive-lift flex items-center gap-2 cursor-pointer ${
              activeModule === 'interview'
                ? 'bg-[#E11D48] text-white shadow-md shadow-rose-500/25'
                : (isDark ? 'bg-[#120910] border border-rose-900/45 text-rose-100 hover:bg-[#21121C]' : 'bg-white border border-pink-200 text-[#2E0F1D] hover:bg-pink-50/70')
            }`}
          >
            <i className="fas fa-microphone-lines" />
            <span>3. Mock Interview Practice</span>
          </button>
        </div>
      </div>

      {/* ========================================================
          ACTIVE WORKSPACE MODULE
          ======================================================== */}
      <div>
        {activeModule === 'gaps' && (
          <ResumeGapAnalysis
            resumeText={resumeText}
            targetRole={targetRole}
            requiredSkills={requiredSkills}
            onBridgeGaps={() => setActiveModule('coding')}
          />
        )}

        {activeModule === 'coding' && (
          <CodingFundamentalsLab
            targetRole={targetRole}
            missingSkills={requiredSkills}
          />
        )}

        {activeModule === 'interview' && (
          <InterviewReadyLab
            targetRole={targetRole}
            resumeText={resumeText}
            claimedSkills={requiredSkills}
          />
        )}
      </div>
    </div>
  );
}
