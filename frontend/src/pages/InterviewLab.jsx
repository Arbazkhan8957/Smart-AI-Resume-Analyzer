import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { apiClient } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useJobRoles } from '../hooks/useJobRoles';
import DarkDropdown from '../components/ui/DarkDropdown';
import InterviewReadyLab from '../components/career/InterviewReadyLab';
import { ALL_TARGET_ROLES } from '../data/codingChallenges';

const DIFFICULTY_OPTIONS = [
  { id: 'all', label: 'All Levels' },
  { id: 'Easy', label: 'Easy' },
  { id: 'Intermediate', label: 'Medium' },
  { id: 'Advanced', label: 'Hard' },
];

const ROLE_ALIASES = {
  'Cybersecurity Analyst': 'Security Analyst',
  'UI/UX Designer': 'UI Designer',
};

function readInitialInterviewContext(locationState) {
  let role = locationState?.targetRole || '';
  let text = locationState?.resumeText || '';
  let skills = locationState?.claimedSkills || [];
  let missing = locationState?.missingSkills || [];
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
        if (parsed.analysis?.summary) text = parsed.analysis.summary;
        if (Array.isArray(parsed.analysis?.skills)) skills = parsed.analysis.skills;
        if (Array.isArray(parsed.analysis?.keyword_match?.missing_skills)) {
          missing = parsed.analysis.keyword_match.missing_skills;
        }
      }
    } catch {
      // Ignore malformed cached resume context
    }
  }

  return {
    role: ROLE_ALIASES[role] || role || 'Frontend Developer',
    resumeText: text || '',
    claimedSkills: Array.isArray(skills) ? skills : [],
    missingSkills: Array.isArray(missing) ? missing : [],
    synced,
  };
}

export default function InterviewLab() {
  const { isDark } = useTheme();
  const location = useLocation();
  const initialCtx = readInitialInterviewContext(location.state);

  const { flatRoles: fetchedRoles } = useJobRoles();
  const roleOptions = fetchedRoles.length > 0 ? fetchedRoles : ALL_TARGET_ROLES;
  const [selectedRole, setSelectedRole] = useState(initialCtx.role);
  const [difficulty, setDifficulty] = useState('all');
  const [resumeText, setResumeText] = useState(initialCtx.resumeText);
  const [claimedSkills, setClaimedSkills] = useState(initialCtx.claimedSkills);
  const [missingSkills, setMissingSkills] = useState(initialCtx.missingSkills);
  const [resumeContextFound, setResumeContextFound] = useState(initialCtx.synced);
  const [shuffleNonce, setShuffleNonce] = useState(0);

  // Update when navigated with explicit state
  useEffect(() => {
    if (!location.state?.targetRole && !location.state?.missingSkills?.length) return;
    const ctx = readInitialInterviewContext(location.state);
    setSelectedRole(ctx.role);
    setResumeText(ctx.resumeText);
    setClaimedSkills(ctx.claimedSkills);
    setMissingSkills(ctx.missingSkills);
    setResumeContextFound(true);
  }, [location.state]);

  const handleRandomRole = useCallback(() => {
    const candidates = roleOptions.filter((r) => r !== selectedRole);
    const pool = candidates.length > 0 ? candidates : roleOptions;
    setSelectedRole(pool[Math.floor(Math.random() * pool.length)]);
  }, [roleOptions, selectedRole]);

  return (
    <div className="space-y-6 animate-panel-deal w-full">
      {/* Unified Command Header (Matches Coding Lab geometry and color hierarchy) */}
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
                <i className="fas fa-microphone-lines text-[#E11D48]" aria-hidden="true" />
                <span>Interview Ready Studio</span>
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
              Randomized behavioral STAR questions, system design inquiries, crisis scenarios, and instant evaluation tailored for <strong>{selectedRole}</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full md:w-auto">
            <button
              type="button"
              onClick={handleRandomRole}
              className={`flex-1 sm:flex-initial justify-center min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-bold border interactive-pill surface-card whitespace-nowrap flex items-center gap-2 cursor-pointer ${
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
              className="flex-1 sm:flex-initial justify-center min-h-[38px] px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#E11D48] to-[#BE185D] text-white interactive-lift shadow-md shadow-rose-500/20 whitespace-nowrap flex items-center gap-2 cursor-pointer"
            >
              <i className="fas fa-dice" aria-hidden="true" />
              <span>Shuffle Questions</span>
            </button>
          </div>
        </div>

        {/* Filter Row: Role + Difficulty */}
        <div
          className={`mt-5 pt-4 border-t grid grid-cols-1 lg:grid-cols-12 gap-4 items-end ${
            isDark ? 'border-rose-900/35' : 'border-pink-100'
          }`}
        >
          <div className="lg:col-span-6 [&>div]:mb-0">
            <DarkDropdown
              label="Target Role"
              value={selectedRole}
              onChange={(val) => setSelectedRole(val)}
              options={roleOptions}
            />
          </div>

          <div className="lg:col-span-6">
            <span className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`}>
              Difficulty Focus
            </span>
            <div
              className={`grid grid-cols-4 gap-1 p-1 rounded-xl border ${
                isDark ? 'bg-[#120910] border-rose-900/45' : 'bg-[#FFF5F8] border-pink-200'
              }`}
              role="group"
              aria-label="Filter interview difficulty"
            >
              {DIFFICULTY_OPTIONS.map((opt) => {
                const active = difficulty === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDifficulty(opt.id)}
                    className={`min-h-[36px] py-1.5 px-2 rounded-lg text-[11px] font-bold interactive-press cursor-pointer whitespace-nowrap ${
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
        </div>

        {/* Dynamic Resume Skills & Missing Gaps Injected Into Probes */}
        {(claimedSkills.length > 0 || missingSkills.length > 0) && (
          <div className="mt-4 space-y-2 text-xs">
            {claimedSkills.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className={`font-semibold ${isDark ? 'text-rose-300' : 'text-[#BE185D]'}`}>
                  Probing Your Skills:
                </span>
                {claimedSkills.slice(0, 7).map((sk) => (
                  <span
                    key={sk}
                    className={`px-2.5 py-0.5 rounded-lg text-[11px] font-mono border ${
                      isDark
                        ? 'bg-[#120910] text-rose-200 border-rose-500/30'
                        : 'bg-[#FFF5F8] text-[#9D174D] border-pink-200'
                    }`}
                  >
                    {sk}
                  </span>
                ))}
              </div>
            )}
            {missingSkills.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-amber-500">
                  Gap Skills Under Review:
                </span>
                {missingSkills.slice(0, 7).map((sk) => (
                  <span
                    key={sk}
                    className={`px-2.5 py-0.5 rounded-lg text-[11px] font-mono border ${
                      isDark
                        ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {sk}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <InterviewReadyLab
        targetRole={selectedRole}
        resumeText={resumeText}
        claimedSkills={[...new Set([...(missingSkills || []), ...(claimedSkills || [])])]}
        difficulty={difficulty}
        shuffleNonce={shuffleNonce}
      />
    </div>
  );
}
