import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import StandardAnalyzer from './StandardAnalyzer';
import AIAnalyzer from './AIAnalyzer';
import BatchRanker from '../components/analyzer/BatchRanker';
import { apiClient } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useTheme } from '../context/ThemeContext';
import { useJobRoles } from '../hooks/useJobRoles';
import AcademicResearchSuite from '../components/academic/AcademicResearchSuite';

export default function Analyzer() {
  const { isDark } = useTheme();
  const { categories: jobRolesData } = useJobRoles();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const initialTab = tabParam === 'standard' ? 1 : tabParam === 'batch' ? 2 : 0;
  const [activeTab, setActiveTab] = useState(initialTab);
  const [liveOverview, setLiveOverview] = useState(null);
  const [aiResearchLabOpen, setAiResearchLabOpen] = useState(false);
  const [showAtsGuide, setShowAtsGuide] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient(API_ENDPOINTS.DASHBOARD_OVERVIEW)
      .then((overviewRes) => {
        if (active && overviewRes) setLiveOverview(overviewRes);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const domainCount = Object.keys(jobRolesData).length;
  const roleCount = Object.values(jobRolesData).reduce(
    (sum, grp) => sum + Object.keys(grp || {}).length,
    0,
  );
  const totalTrackedResumes = liveOverview?.metrics?.total_resumes ?? null;
  const avgAtsScore = liveOverview?.metrics?.avg_ats_score ?? null;

  const handleTabChange = (idx) => {
    setActiveTab(idx);
    if (idx === 1) {
      setSearchParams({ tab: 'standard' });
    } else if (idx === 2) {
      setSearchParams({ tab: 'batch' });
    } else {
      setSearchParams({});
    }
  };

  return (
    <div className={`relative w-full pb-16 font-inter selection:bg-[#FAD0DA] selection:text-[#9E1438] animate-fade-in ${
      isDark ? 'text-white' : 'text-[#2E0F1D]'
    }`}>
      {/* Background Ambient Glow Orbs */}
      <div className={`absolute -top-24 -left-20 w-[500px] h-[500px] rounded-full blur-[120px] pointer-events-none -z-10 ${
        isDark ? 'bg-rose-950/25' : 'bg-pink-200/40'
      }`} />
      <div className={`absolute top-28 -right-24 w-[450px] h-[450px] rounded-full blur-[130px] pointer-events-none -z-10 ${
        isDark ? 'bg-pink-950/20' : 'bg-rose-100/50'
      }`} />

      {/* ========================================================
          HERO HEADER
          ======================================================== */}
      <div className="bezel-shell mb-6 animate-panel-deal surface-hover">
        <div
          className={`bezel-core relative w-full border p-6 sm:p-9 text-center overflow-hidden ${
            isDark
              ? 'bg-[#170D14] border-rose-900/45'
              : 'bg-white border-pink-200/90'
          }`}
        >
          <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-[10px] sm:text-xs font-bold tracking-wider uppercase mb-4 surface-card select-none ${
            isDark
              ? 'border-rose-800/60 bg-rose-950/80 text-rose-300'
              : 'border-[#EAA2B2] bg-[#FCE5EB]/90 text-[#9E1438]'
          }`}>
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            <span>ATS COMPATIBILITY &amp; SKILL GAP SCANNER</span>
          </div>

          <h1 className={`text-3xl sm:text-4xl font-extrabold tracking-tight font-poppins mb-3 leading-tight ${
            isDark ? 'text-white' : 'text-[#2B0F1C]'
          }`}>
            Resume Analyzer
          </h1>

          <p className={`text-xs sm:text-sm md:text-base max-w-2xl mx-auto leading-relaxed font-normal ${
            isDark ? 'text-rose-200/80' : 'text-[#614A56]'
          }`}>
            Upload your PDF or DOCX resume to evaluate your ATS score, detect missing job keywords, rewrite weak bullet points, and watch tailored video tutorials for every skill gap.
          </p>

          {/* Quick Info & Research Lab Access */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-5 text-xs font-semibold">
            <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 surface-card ${
              isDark ? 'bg-white/5 border-white/10 text-slate-200' : 'bg-pink-50/70 border-pink-200 text-[#9E1438]'
            }`}>
              <i className="fas fa-bullseye text-emerald-500" />
              <span>
                {roleCount > 0 ? `${roleCount} Target Roles (${domainCount} Domains)` : 'Loading Role Benchmarks...'}
              </span>
            </div>
            <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 surface-card ${
              isDark ? 'bg-white/5 border-white/10 text-slate-200' : 'bg-pink-50/70 border-pink-200 text-[#9E1438]'
            }`}>
              <i className="fas fa-file-pdf text-rose-500" />
              <span>PDF, DOCX, Saved CV or Text</span>
            </div>
            {totalTrackedResumes !== null && (
              <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 tabular-nums surface-card ${
                isDark ? 'bg-white/5 border-white/10 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}>
                <i className="fas fa-chart-simple text-emerald-500" />
                <span>{totalTrackedResumes} Tracked • Avg {avgAtsScore ?? 0}% ATS</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setAiResearchLabOpen(true)}
              className="group px-3.5 py-1.5 rounded-xl border border-rose-500/40 bg-gradient-to-r from-rose-500/15 to-pink-500/15 hover:from-rose-500/25 hover:to-pink-500/25 text-rose-500 font-bold flex items-center gap-2 cursor-pointer interactive-pill surface-card"
            >
              <i className="fas fa-chart-line text-rose-500" />
              <span>AI Research &amp; Benchmark Lab</span>
              <i className="fas fa-arrow-right text-[10px] icon-nudge" />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================
          HOW SCORING WORKS ACCORDION (Concise & Useful)
          ======================================================== */}
      <div className="mb-6">
        <button
          type="button"
          onClick={() => setShowAtsGuide(!showAtsGuide)}
          className={`w-full p-4 rounded-2xl border text-xs sm:text-sm font-bold flex items-center justify-between interactive-lift surface-card cursor-pointer select-none ${
            isDark
              ? 'bg-[#180D15]/90 hover:bg-[#20111D] border-rose-900/40 text-slate-200'
              : 'bg-white hover:bg-pink-50/50 border-pink-200/90 text-[#2E0F1D]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <i className="fas fa-circle-info text-rose-500" />
            <span>How Your Resume Is Scored (4-Stage Pipeline)</span>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-500">
            <span>{showAtsGuide ? 'Hide' : 'Show Details'}</span>
            <i className={`fas fa-chevron-down transition-transform duration-200 ${showAtsGuide ? 'rotate-180' : ''}`} />
          </div>
        </button>

        {showAtsGuide && (
          <div className={`mt-2 p-5 rounded-2xl border animate-fade-in text-xs ${
            isDark ? 'bg-[#170D14] border-white/10 text-slate-200' : 'bg-white border-pink-200 text-[#3B1927]'
          }`}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className={`p-3.5 rounded-xl border space-y-1 ${isDark ? 'bg-white/5 border-white/10' : 'bg-pink-50/50 border-pink-200/70'}`}>
                <div className="font-bold text-rose-500 text-[11px] uppercase tracking-wider">1. Text Extraction</div>
                <p className="opacity-80 leading-relaxed text-[11px]">
                  Reads clean plaintext from your PDF or DOCX document and extracts contact, education, and work blocks.
                </p>
              </div>
              <div className={`p-3.5 rounded-xl border space-y-1 ${isDark ? 'bg-white/5 border-white/10' : 'bg-pink-50/50 border-pink-200/70'}`}>
                <div className="font-bold text-amber-500 text-[11px] uppercase tracking-wider">2. Keyword Match</div>
                <p className="opacity-80 leading-relaxed text-[11px]">
                  Checks your skills against your selected role&apos;s required stack or custom Job Description.
                </p>
              </div>
              <div className={`p-3.5 rounded-xl border space-y-1 ${isDark ? 'bg-white/5 border-white/10' : 'bg-pink-50/50 border-pink-200/70'}`}>
                <div className="font-bold text-[#E11D48] text-[11px] uppercase tracking-wider">3. AI / Context Audit</div>
                <p className="opacity-80 leading-relaxed text-[11px]">
                  Evaluates measurable impact, clear action verbs, formatting structure, and missing resume sections.
                </p>
              </div>
              <div className={`p-3.5 rounded-xl border space-y-1 ${isDark ? 'bg-white/5 border-white/10' : 'bg-pink-50/50 border-pink-200/70'}`}>
                <div className="font-bold text-emerald-500 text-[11px] uppercase tracking-wider">4. Skill Remediation</div>
                <p className="opacity-80 leading-relaxed text-[11px]">
                  Generates missing-skill video courses, STAR bullet examples, and coding/interview practice tasks.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================
          ANALYZER MODE TABS
          ======================================================== */}
      <div className={`flex flex-wrap items-center gap-3 border-b mb-8 pb-3 select-none ${
        isDark ? 'border-rose-900/40' : 'border-pink-200/80'
      }`}>
        <button
          type="button"
          onClick={() => handleTabChange(0)}
          className={`px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2.5 transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-ui-out cursor-pointer ${
            activeTab === 0
              ? 'bg-gradient-to-r from-rose-500 via-pink-600 to-rose-600 text-white shadow-md shadow-rose-500/25'
              : isDark
                ? 'bg-[#180D15] hover:bg-[#20111D] text-slate-300 border border-white/10'
                : 'bg-white hover:bg-pink-50/70 text-[#552737] border border-pink-200 shadow-xs'
          }`}
        >
          <i className="fas fa-robot text-sm" />
          <span>AI Semantic Analyzer</span>
          <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-md ${
            activeTab === 0 ? 'bg-white/20 text-white' : 'bg-rose-500/10 text-rose-500'
          }`}>
            RECOMMENDED
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange(1)}
          className={`px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2.5 transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-ui-out cursor-pointer ${
            activeTab === 1
              ? 'bg-gradient-to-r from-rose-500 via-pink-600 to-rose-600 text-white shadow-md shadow-rose-500/25'
              : isDark
                ? 'bg-[#180D15] hover:bg-[#20111D] text-slate-300 border border-white/10'
                : 'bg-white hover:bg-pink-50/70 text-[#552737] border border-pink-200 shadow-xs'
          }`}
        >
          <i className="fas fa-microchip text-sm" />
          <span>Standard ATS Scanner</span>
          <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-md ${
            activeTab === 1 ? 'bg-white/20 text-white' : isDark ? 'bg-white/10 text-slate-300' : 'bg-gray-100 text-gray-600'
          }`}>
            RULE ENGINE
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange(2)}
          className={`px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2.5 transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-ui-out cursor-pointer ${
            activeTab === 2
              ? 'bg-gradient-to-r from-rose-500 via-pink-600 to-rose-600 text-white shadow-md shadow-rose-500/25'
              : isDark
                ? 'bg-[#180D15] hover:bg-[#20111D] text-slate-300 border border-white/10'
                : 'bg-white hover:bg-pink-50/70 text-[#552737] border border-pink-200 shadow-xs'
          }`}
        >
          <i className="fas fa-ranking-star text-sm" />
          <span>Batch Ranker (HR)</span>
          <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-md ${
            activeTab === 2 ? 'bg-white/20 text-white' : 'bg-emerald-500/15 text-emerald-500'
          }`}>
            MULTI-CV
          </span>
        </button>
      </div>

      {/* Active Mode Content */}
      {activeTab === 0 ? (
        <AIAnalyzer jobRolesData={jobRolesData} />
      ) : activeTab === 1 ? (
        <StandardAnalyzer jobRolesData={jobRolesData} />
      ) : (
        <BatchRanker jobRolesData={jobRolesData} />
      )}

      {/* AI Research & Benchmark Lab Modal */}
      <AcademicResearchSuite
        isOpen={aiResearchLabOpen}
        onClose={() => setAiResearchLabOpen(false)}
      />

      {/* Footer */}
      <footer className="text-center mt-14 pt-6 border-t border-pink-200/40 max-w-3xl mx-auto space-y-1.5 select-none">
        <p className={`text-xs sm:text-sm font-bold tracking-tight font-poppins ${
          isDark ? 'text-rose-300/90' : 'text-[#BE185D]'
        }`}>
          Smart AI Resume Analyzer
        </p>
        <p className={`text-[11px] font-medium ${
          isDark ? 'text-rose-400/60' : 'text-[#7D5A6C]'
        }`}>
          AI Semantic Evaluation • Standard Rule-Based ATS Audit • PDF Report Export
        </p>
      </footer>
    </div>
  );
}
