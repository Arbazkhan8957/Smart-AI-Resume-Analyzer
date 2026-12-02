import React, { useState, useEffect } from 'react';
import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../api/endpoints';
import { useTheme } from '../../context/ThemeContext';

/**
 * Shared real GitHub Stack Verifier card for StandardAnalyzer & AIAnalyzer.
 * Queries public GitHub repositories via /api/resume/github-verify/ and compares
 * actual repo languages/topics against the candidate's claimed resume skills.
 */
export default function GitHubVerifierCard({ initialUrl = '', claimedSkills = [] }) {
  const { isDark } = useTheme();
  const [githubInput, setGithubInput] = useState(initialUrl || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [proof, setProof] = useState(null);

  useEffect(() => {
    if (initialUrl && initialUrl !== githubInput) {
      setGithubInput(initialUrl);
      setProof(null);
      setError('');
    }
  }, [initialUrl]);

  const handleVerify = async (e) => {
    if (e) e.preventDefault();
    const clean = (githubInput || '').trim();
    if (!clean) {
      setError('Enter a GitHub profile URL or username to verify real repositories.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await apiClient(API_ENDPOINTS.RESUME_GITHUB_VERIFY, {
        body: { github_url: clean, claimed_skills: claimedSkills },
      });
      setProof(res);
    } catch (err) {
      setProof(null);
      setError(err?.message || 'Unable to verify GitHub profile right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`rounded-3xl border p-6 shadow-xs space-y-4 ${
        isDark ? 'bg-[#180D15] border-rose-900/50 text-white' : 'bg-white border-pink-200/80 text-[#2E0F1D]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm sm:text-base font-bold font-poppins flex items-center gap-2">
            <i className="fab fa-github text-[#E11D48]" />
            <span>Live GitHub Portfolio &amp; Stack Verifier</span>
          </h4>
          <p className={`text-xs mt-0.5 ${isDark ? 'text-rose-200/80' : 'text-[#5E3A4A]'}`}>
            Cross-check claimed resume skills against public GitHub repositories, primary languages, and stars.
          </p>
        </div>

        {proof?.verified && (
          <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-extrabold tabular-nums">
            {proof.verification_score}% Stack Verified
          </span>
        )}
      </div>

      <form onSubmit={handleVerify} className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={githubInput}
          onChange={(e) => setGithubInput(e.target.value)}
          placeholder="https://github.com/username or username"
          className={`flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#E11D48]/40 ${
            isDark ? 'bg-[#120910] border-rose-900/50 text-white' : 'bg-[#FFFDFD] border-rose-200 text-[#2E0F1D]'
          }`}
        />
        <button
          type="submit"
          disabled={loading}
          className="interactive-press min-h-[42px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
        >
          <i className={`fas ${loading ? 'fa-spinner fa-spin' : 'fa-shield-check'}`} />
          <span>{loading ? 'Checking Repos...' : 'Verify GitHub Stack'}</span>
        </button>
      </form>

      {error && (
        <div className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold ${
          isDark ? 'bg-red-950/40 border-red-500/40 text-red-300' : 'bg-red-50 border-red-200 text-red-700'
        }`}>
          {error}
        </div>
      )}

      {proof?.verified && (
        <div className="space-y-4 pt-1">
          <div className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
            isDark ? 'bg-[#120910] border-rose-900/45' : 'bg-[#FFF5F7] border-pink-200'
          }`}>
            <div className="flex items-center gap-3">
              {proof.avatar_url && (
                <img src={proof.avatar_url} alt={proof.username} className="w-10 h-10 rounded-full border border-rose-500/40" />
              )}
              <div>
                <a
                  href={proof.profile_url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-extrabold text-sm hover:underline inline-flex items-center gap-1.5"
                >
                  <span>{proof.name} (@{proof.username})</span>
                  <i className="fas fa-arrow-up-right-from-square text-[10px] text-[#E11D48]" />
                </a>
                {proof.bio && <p className={`text-[11px] line-clamp-1 ${isDark ? 'text-rose-200/80' : 'text-[#5E3A4A]'}`}>{proof.bio}</p>}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold tabular-nums">
              <span>{proof.public_repos} Repos</span>
              <span className="text-amber-500">★ {proof.total_stars} Stars</span>
              <span>{proof.followers} Followers</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className={`p-3.5 rounded-2xl border space-y-2 ${isDark ? 'bg-[#120910] border-rose-900/45' : 'bg-[#FFFDFD] border-rose-200'}`}>
              <div className="font-bold text-emerald-500 flex items-center gap-1.5">
                <i className="fas fa-circle-check" />
                <span>Verified in Public Repos ({proof.verified_skills?.length || 0})</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {proof.verified_skills?.length > 0 ? proof.verified_skills.map((sk) => (
                  <span key={sk} className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${
                    isDark ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}>
                    ✓ {sk}
                  </span>
                )) : (
                  <span className="text-[11px] opacity-75">Top languages: {(proof.top_languages || []).map((l) => l.language).join(', ') || 'None detected'}</span>
                )}
              </div>
              {proof.unverified_skills?.length > 0 && (
                <div className="pt-1">
                  <div className="text-[10px] font-bold uppercase text-amber-500 mb-1">Not visible in recent public repos:</div>
                  <div className="flex flex-wrap gap-1">
                    {proof.unverified_skills.slice(0, 6).map((sk) => (
                      <span key={sk} className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${
                        isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}>
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className={`p-3.5 rounded-2xl border space-y-2 ${isDark ? 'bg-[#120910] border-rose-900/45' : 'bg-[#FFFDFD] border-rose-200'}`}>
              <div className="font-bold text-[#E11D48] flex items-center gap-1.5">
                <i className="fas fa-code-branch" />
                <span>Top Active Repositories</span>
              </div>
              <div className="space-y-1.5">
                {(proof.top_repos || []).slice(0, 3).map((repo) => (
                  <a
                    key={repo.name}
                    href={repo.url}
                    target="_blank"
                    rel="noreferrer"
                    className={`block p-2 rounded-xl border transition hover:border-[#E11D48] ${
                      isDark ? 'bg-[#170D14] border-rose-900/40' : 'bg-white border-rose-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-bold text-[11px]">
                      <span className="truncate">{repo.name}</span>
                      <span className="shrink-0 text-[10px] opacity-80">{repo.language} • ★ {repo.stars}</span>
                    </div>
                    {repo.description && <p className="text-[10px] opacity-75 truncate mt-0.5">{repo.description}</p>}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
