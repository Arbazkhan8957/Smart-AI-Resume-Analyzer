import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { apiClient } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useJobRoles } from '../hooks/useJobRoles';
import DarkDropdown from '../components/ui/DarkDropdown';
import CodingFundamentalsLab from '../components/career/CodingFundamentalsLab';
import { ALL_TARGET_ROLES } from '../data/codingChallenges';

const DIFFICULTY_OPTIONS = [
  { id: 'all', label: 'All Levels' },
  { id: 'Easy', label: 'Easy' },
  { id: 'Intermediate', label: 'Medium' },
  { id: 'Advanced', label: 'Hard' },
];

const SECTION_VIEWS = [
  { id: 'all', label: 'All Modules', icon: 'fas fa-layer-group' },
  { id: 'playground', label: 'Code Sandbox', icon: 'fas fa-code' },
  { id: 'review', label: 'Bug & Output Lab', icon: 'fas fa-bug' },
  { id: 'quiz', label: 'Quiz Arena', icon: 'fas fa-list-check' },
  { id: 'blueprints', label: 'Blueprints & Big-O', icon: 'fas fa-diagram-project' },
];

const ROLE_ALIASES = {
  'Cybersecurity Analyst': 'Security Analyst',
  'UI/UX Designer': 'UI Designer',
};

function readInitialResumeContext(locationState) {
  let role = locationState?.targetRole || '';
  let missing = locationState?.missingSkills || [];
  let claimed = locationState?.claimedSkills || [];
  let focusSkill = locationState?.focusSkill || '';
  let synced = Boolean(locationState?.targetRole);

  if (!role) {
    try {
      const cached = localStorage.getItem('smart_resume_latest_analysis');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.role) {
          role = parsed.role;
          synced = true;
        }
        if (Array.isArray(parsed.analysis?.keyword_match?.missing_skills)) {
          missing = parsed.analysis.keyword_match.missing_skills;
        }
        if (Array.isArray(parsed.analysis?.skills)) {
          claimed = parsed.analysis.skills;
        }
      }
    } catch {
      // Ignore malformed cached analysis
    }
  }

  return {
    role: ROLE_ALIASES[role] || role || 'Frontend Developer',
    missing: Array.isArray(missing) ? missing : [],
    claimed: Array.isArray(claimed) ? claimed : [],
    focusSkill: focusSkill || '',
    synced,
  };
}

export default function CodingLab() {
  const { isDark } = useTheme();
  const location = useLocation();
  const initialCtx = readInitialResumeContext(location.state);

  const { flatRoles: fetchedRoles } = useJobRoles();
  const roleOptions = fetchedRoles.length > 0 ? fetchedRoles : ALL_TARGET_ROLES;
  const [selectedRole, setSelectedRole] = useState(initialCtx.role);
  const [difficulty, setDifficulty] = useState('all');
  const [activeView, setActiveView] = useState('all');
  const [missingSkills, setMissingSkills] = useState(initialCtx.missing);
  const [claimedSkills, setClaimedSkills] = useState(initialCtx.claimed);
  const [focusSkill, setFocusSkill] = useState(initialCtx.focusSkill);
  const [resumeContextFound, setResumeContextFound] = useState(initialCtx.synced);
  const [shuffleNonce, setShuffleNonce] = useState(0);

  // Sync if navigated here with fresh location state
  useEffect(() => {
    if (!location.state?.targetRole && !location.state?.missingSkills?.length && !location.state?.focusSkill) return;
    const ctx = readInitialResumeContext(location.state);
    setSelectedRole(ctx.role);
    setMissingSkills(ctx.missing);
    setClaimedSkills(ctx.claimed);
    setFocusSkill(ctx.focusSkill);
    setResumeContextFound(true);
  }, [location.state]);

  const handleRandomRole = useCallback(() => {
    const candidates = roleOptions.filter((r) => r !== selectedRole);
    const pool = candidates.length > 0 ? candidates : roleOptions;
    setSelectedRole(pool[Math.floor(Math.random() * pool.length)]);
  }, [roleOptions, selectedRole]);

  return (
    <div className="space-y-6 animate-panel-deal w-full">
      {/* Single Compact Command Header */}
      <section
        className={`rounded-2xl border p-5 sm:p-6 surface-card surface-hover ${
          isDark
            ? 'bg-[#170D14]/95 border-rose-900/45 text-white'
            : 'bg-white border-pink-200/80 text-[#2E0F1D]'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold font-poppins tracking-tight flex items-center gap-2.5">
                <i className="fas fa-code text-[#E11D48]" aria-hidden="true" />
                <span>Coding Lab</span>
              </h1>
              {resumeContextFound && (
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-lg border ${
                    isDark
                      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                      : 'bg-pink-50 text-[#BE185D] border-pink-200'
                  }`}
                >
                  <i className="fas fa-link text-[10px]" aria-hidden="true" />
                  <span>Resume Synced</span>
                </span>
              )}
            </div>
            <p className={`text-xs sm:text-sm ${isDark ? 'text-rose-100/85' : 'text-[#5E3A4A]'}`}>
              Practice code execution, bug diagnosis, output prediction, interview quizzes, architecture patterns, and Big-O drills for <strong>{selectedRole}</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full md:w-auto">
            <button
              type="button"
              onClick={handleRandomRole}
              className={`flex-1 sm:flex-initial justify-center px-3.5 py-2.5 min-h-[38px] rounded-xl text-xs font-bold border interactive-pill surface-card whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                isDark
                  ? 'bg-[#21121C] hover:bg-[#2C1826] text-rose-100 border-rose-900/50 hover:border-rose-500/55'
                  : 'bg-[#FFF5F8] hover:bg-white text-[#BE185D] border-pink-200 hover:border-[#E11D48]/50'
              }`}
            >
              <i className="fas fa-shuffle" aria-hidden="true" />
              <span>Random Role</span>
            </button>

            <button
              type="button"
              onClick={() => setShuffleNonce((n) => n + 1)}
              className="flex-1 sm:flex-initial justify-center px-4 py-2.5 min-h-[38px] rounded-xl text-xs font-bold bg-gradient-to-r from-[#E11D48] to-[#BE185D] text-white interactive-lift shadow-md shadow-rose-500/20 whitespace-nowrap flex items-center gap-2 cursor-pointer"
            >
              <i className="fas fa-dice" aria-hidden="true" />
              <span>Shuffle Entire Lab</span>
            </button>
          </div>
        </div>

        {/* Single Row Controls: Role, Difficulty & Module Filter */}
        <div
          className={`mt-5 pt-4 border-t grid grid-cols-1 lg:grid-cols-12 gap-4 items-end ${
            isDark ? 'border-rose-900/35' : 'border-pink-100'
          }`}
        >
          <div className="lg:col-span-4 [&>div]:mb-0">
            <DarkDropdown
              label="Target Role"
              value={selectedRole}
              onChange={(val) => setSelectedRole(val)}
              options={roleOptions}
            />
          </div>

          <div className="lg:col-span-3">
            <span className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
              Difficulty
            </span>
            <div
              className={`grid grid-cols-4 gap-1 p-1 rounded-xl border ${
                isDark ? 'bg-[#120910] border-rose-900/45' : 'bg-[#FFF5F8] border-pink-200'
              }`}
              role="group"
              aria-label="Difficulty filter"
            >
              {DIFFICULTY_OPTIONS.map((opt) => {
                const active = difficulty === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDifficulty(opt.id)}
                    className={`min-h-[36px] py-1.5 px-1.5 rounded-lg text-[11px] font-bold interactive-press cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#E11D48] text-white'
                        : isDark
                          ? 'text-rose-200/75 hover:bg-white/5'
                          : 'text-[#5E3A4A] hover:bg-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5">
            <span className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
              Active View
            </span>
            <div
              className={`grid grid-cols-2 sm:flex sm:flex-wrap gap-1 p-1 rounded-xl border ${
                isDark ? 'bg-[#120910] border-rose-900/45' : 'bg-[#FFF5F8] border-pink-200'
              }`}
              role="tablist"
              aria-label="Coding Lab sections"
            >
              {SECTION_VIEWS.map((view, idx) => {
                const active = activeView === view.id;
                return (
                  <button
                    key={view.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveView(view.id)}
                    className={`${idx === 0 ? 'col-span-2 sm:col-span-1' : ''} sm:flex-1 min-h-[36px] py-1.5 px-2.5 rounded-lg text-[11px] font-bold interactive-press cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      active
                        ? 'bg-[#BE185D] text-white'
                        : isDark
                          ? 'text-rose-200/75 hover:bg-white/5'
                          : 'text-[#5E3A4A] hover:bg-white'
                    }`}
                  >
                    <i className={`${view.icon} text-[10px]`} aria-hidden="true" />
                    <span>{view.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Resume Gap Skills Chips (Interactive: click a skill to prioritize its drills) */}
        {missingSkills.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className={`font-semibold ${isDark ? 'text-rose-300' : 'text-[#BE185D]'}`}>
              Prioritizing Gaps (click to focus):
            </span>
            {missingSkills.slice(0, 8).map((sk) => {
              const isFocused = focusSkill && focusSkill.toLowerCase() === sk.toLowerCase();
              return (
                <button
                  key={sk}
                  type="button"
                  onClick={() => {
                    setFocusSkill(sk);
                    setMissingSkills((prev) => [sk, ...prev.filter((item) => item !== sk)]);
                    setShuffleNonce((n) => n + 1);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer transition ${
                    isFocused
                      ? 'bg-[#E11D48] text-white border-[#E11D48] shadow-sm'
                      : isDark
                        ? 'bg-[#120910] text-rose-200 border-rose-500/30 hover:border-rose-400'
                        : 'bg-[#FFF5F8] text-[#9D174D] border-pink-200 hover:bg-pink-100'
                  }`}
                >
                  {isFocused ? `★ ${sk}` : sk}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <CodingFundamentalsLab
        targetRole={selectedRole}
        missingSkills={missingSkills}
        claimedSkills={claimedSkills}
        difficulty={difficulty}
        activeView={activeView}
        setActiveView={setActiveView}
        shuffleNonce={shuffleNonce}
      />
    </div>
  );
}
