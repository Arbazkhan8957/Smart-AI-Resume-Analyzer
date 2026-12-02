import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { get } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useJobRoles } from '../hooks/useJobRoles';

const FAQS = [
  {
    q: 'How does ATS scoring calculate match readiness?',
    a: 'Every resume is parsed into structured sections and compared against live target-role skill profiles. When Gemini AI is enabled, you receive both deterministic keyword diagnostics and deep AI critique.',
  },
  {
    q: 'What makes SkillMatch-FL different from standard ML demos?',
    a: 'SkillMatch-FL runs pure NumPy Federated Averaging and FedProx across simulated Non-IID campus nodes on Django, supporting Central and Local Differential Privacy (with Mironov RDP accounting), Bonawitz Pairwise Secure Aggregation, Membership Inference (MIA) audits, Coordinate Median & Trimmed Mean Byzantine defenses, and live 1,200-record dataset exploration.',
  },
  {
    q: 'Are Resume Builder drafts private across page refreshes?',
    a: 'Yes. Completed builds submitted via Submit & Save Resume persist cleanly in Django and Admin, while form inputs reset cleanly after submission or refresh so your next draft starts fresh.',
  },
  {
    q: 'How does the Job Search Hub work across 10 portals?',
    a: 'Select your role, Indian or global location, salary tier, and experience level to launch direct search links across 10 portals, generate Boolean X-Ray strings, and test live JD Fit against your saved resumes.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Build or Upload CV',
    desc: 'Create an ATS-clean PDF/DOCX in Resume Builder or upload an existing resume in the Analyzer.',
    icon: 'fa-file-arrow-up',
    path: '/builder',
    cta: 'Open Builder',
  },
  {
    step: '02',
    title: 'Audit Score & Gaps',
    desc: 'Benchmark ATS keywords, formatting, and missing technical skills against live role definitions.',
    icon: 'fa-magnifying-glass-chart',
    path: '/analyzer',
    cta: 'Run ATS Scan',
  },
  {
    step: '03',
    title: 'Practice Code & STAR',
    desc: 'Drill curated MCQs, live coding sandboxes, debugging exercises, and structured STAR interviews.',
    icon: 'fa-laptop-code',
    path: '/coding-lab',
    cta: 'Enter Coding Lab',
  },
  {
    step: '04',
    title: 'Match Roles & Apply',
    desc: 'Compare resumes in Dashboard, verify JD Fit scores, and launch targeted searches across 10 portals.',
    icon: 'fa-briefcase',
    path: '/jobs',
    cta: 'Search Jobs',
  },
];

export default function Home() {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const { user, isAdmin } = useAuth();

  const { categories: roleCategories } = useJobRoles();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  const [heroPanelMode, setHeroPanelMode] = useState('workspace');
  const [featuredRoleIdx, setFeaturedRoleIdx] = useState(0);

  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedRoleName, setSelectedRoleName] = useState('');
  const [roleSearch, setRoleSearch] = useState('');
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    const firstCat = Object.keys(roleCategories)[0] || '';
    if (firstCat) {
      setSelectedCategory((prev) => (prev && roleCategories[prev] ? prev : firstCat));
    }
  }, [roleCategories]);

  const loadHomeData = useCallback(async () => {
    setLoading(true);
    try {
      const overviewRes = await get(API_ENDPOINTS.DASHBOARD_OVERVIEW);
      if (overviewRes) setOverview(overviewRes);
    } catch {
      // keep silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHomeData();
  }, [loadHomeData]);

  const categoryNames = useMemo(() => Object.keys(roleCategories), [roleCategories]);

  const allRoles = useMemo(() => {
    const list = [];
    Object.entries(roleCategories).forEach(([category, rolesObj]) => {
      Object.entries(rolesObj || {}).forEach(([name, details]) => {
        list.push({ name, category, ...details });
      });
    });
    return list;
  }, [roleCategories]);

  const featuredRoles = useMemo(() => allRoles.slice(0, 5), [allRoles]);
  const activeHeroRole = featuredRoles[featuredRoleIdx] || featuredRoles[0] || null;

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    if (q) {
      return allRoles.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          (r.required_skills || []).some((sk) => sk.toLowerCase().includes(q)),
      );
    }
    const inCat = roleCategories[selectedCategory] || {};
    return Object.entries(inCat).map(([name, details]) => ({
      name,
      category: selectedCategory,
      ...details,
    }));
  }, [allRoles, roleCategories, selectedCategory, roleSearch]);

  useEffect(() => {
    if (filteredRoles.length > 0 && !filteredRoles.some((r) => r.name === selectedRoleName)) {
      setSelectedRoleName(filteredRoles[0].name);
    }
  }, [filteredRoles, selectedRoleName]);

  const activeExplorerRole =
    filteredRoles.find((r) => r.name === selectedRoleName) || filteredRoles[0] || null;

  const metrics = overview?.metrics || {};
  const catalog = overview?.platform_catalog || {};
  const flSummary = overview?.fl_summary || {};
  const feedbackSummary = overview?.feedback_summary || {};
  const topMissingSkills = overview?.charts?.top_missing_skills || [];
  const topInsight = Array.isArray(overview?.insights) ? overview.insights[0] : null;
  const trendingSkills = Array.isArray(catalog.trending_skills) ? catalog.trending_skills : [];

  const cardBase = isDark
    ? 'bg-[#170D14]/95 border-rose-900/45 text-white surface-card'
    : 'bg-white border-pink-200/80 text-[#2E0F1D] surface-card';
  const subtleBox = isDark
    ? 'bg-[#21121C] border-rose-900/40 text-rose-100'
    : 'bg-[#FFF7FA] border-pink-200/70 text-[#2E0F1D]';
  const mutedText = isDark ? 'text-rose-200/75' : 'text-[#614A56]';

  const moduleCards = [
    {
      title: 'AI & ATS Analyzer',
      path: '/analyzer',
      icon: 'fa-magnifying-glass-chart',
      gradient: 'from-[#E11D48] to-[#9E1438]',
      hoverBorder: isDark ? 'hover:border-rose-500' : 'hover:border-[#E11D48]',
      badge: loading ? '...' : `${metrics.analyzer_count ?? 0} Scanned`,
      desc: 'Upload PDF/DOCX resumes for rule-based ATS audits, section checks, and Gemini AI rewrites.',
    },
    {
      title: 'ATS Resume Builder',
      path: '/builder',
      icon: 'fa-file-signature',
      gradient: 'from-emerald-500 to-teal-700',
      hoverBorder: 'hover:border-emerald-500',
      badge: loading ? '...' : `${metrics.builder_count ?? 0} Built`,
      desc: 'Generate clean ReportLab PDF & Word DOCX resumes with live ATS validation and fresh-form submit.',
    },
    {
      title: 'Unified Dashboard',
      path: '/dashboard',
      icon: 'fa-table-columns',
      gradient: 'from-amber-500 to-orange-600',
      hoverBorder: 'hover:border-amber-500',
      badge: loading ? '...' : `${metrics.total_resumes ?? 0} Total CVs`,
      desc: 'Compare saved resumes side-by-side, inspect charts, export CSV/JSON, and manage records.',
    },
    {
      title: '10-Portal Job Search',
      path: '/jobs',
      icon: 'fa-briefcase',
      gradient: 'from-rose-600 to-amber-600',
      hoverBorder: 'hover:border-rose-500',
      badge: loading ? '...' : `${catalog.job_portals ?? '--'} Portals`,
      desc: 'Match roles, explore India & global tech cities, run JD Fit Checks, and build X-Ray queries.',
    },
    {
      title: 'Coding Lab',
      path: '/coding-lab',
      icon: 'fa-terminal',
      gradient: 'from-emerald-600 to-emerald-800',
      hoverBorder: 'hover:border-emerald-500',
      badge: loading ? '...' : `${catalog.coding_mcqs ?? '--'} MCQs`,
      desc: `Practice timed MCQs, ${catalog.coding_sandboxes ?? '--'} coding sandboxes, debugging, and complexity drills.`,
    },
    {
      title: 'Interview Ready',
      path: '/interview-lab',
      icon: 'fa-comments',
      gradient: 'from-amber-600 to-rose-600',
      hoverBorder: 'hover:border-amber-500',
      badge: loading ? '...' : `${catalog.interview_questions ?? '--'} Prompts`,
      desc: 'Rehearse STAR behavioral, system design, and role-specific technical answers with rubric feedback.',
    },
    {
      title: 'SkillMatch-FL',
      path: '/fl-lab',
      icon: 'fa-network-wired',
      gradient: 'from-[#BE185D] to-[#E11D48]',
      hoverBorder: 'hover:border-rose-500',
      badge: loading ? '...' : `${flSummary.total_runs ?? 0} FL Runs`,
      desc: 'Simulate FedAvg training with Differential Privacy and Byzantine defenses plus Profile Bridge.',
    },
    {
      title: 'Feedback & Pulse',
      path: '/feedback',
      icon: 'fa-chart-pie',
      gradient: 'from-teal-600 to-emerald-700',
      hoverBorder: 'hover:border-emerald-500',
      badge: loading ? '...' : `${feedbackSummary.avg_rating ?? '--'} / 5`,
      desc: `Submit feature feedback and filter ${feedbackSummary.total_responses ?? 0} live community reviews and metrics.`,
    },
  ];

  const firstName = user?.first_name || (user?.username ? user.username.split('@')[0] : 'Candidate');

  return (
    <div className="space-y-12 pb-16 animate-fade-in">
      {/* ========================================================
          SECTION 1: DYNAMIC HERO + DUAL-MODE LIVE WORKSPACE CARD
          ======================================================== */}
      <div className="bezel-shell surface-hover">
        <section
          className={`bezel-core relative border p-6 sm:p-10 lg:p-12 overflow-hidden ${
            isDark
              ? 'bg-gradient-to-br from-[#1B0D17] via-[#130A11] to-[#1F0F1C] border-rose-900/50'
              : 'bg-gradient-to-br from-[#FFF9FB] via-white to-[#FFF1F5] border-pink-200/80'
          }`}
        >
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Column */}
            <div className="lg:col-span-6 space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-bold border surface-card ${
                    isDark
                      ? 'bg-rose-950/70 text-rose-200 border-rose-800/60'
                      : 'bg-white text-[#9E1438] border-pink-200'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Welcome back, {firstName}</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
                    isAdmin
                      ? 'bg-amber-500/15 text-amber-500 border-amber-500/30'
                      : isDark
                        ? 'bg-[#21121C] text-rose-300 border-rose-900/50'
                        : 'bg-pink-50 text-[#BE185D] border-pink-200'
                  }`}
                >
                  <i className={`fas ${isAdmin ? 'fa-shield-halved' : 'fa-user-check'} text-[10px]`} />
                  <span>{isAdmin ? 'Admin Global Telemetry' : 'Personal Workspace Scope'}</span>
                </span>
              </div>

              <div className="space-y-3.5">
                <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold font-poppins leading-[1.15] tracking-tight">
                  Audit, Build &amp; Match{' '}
                  <span className="bg-gradient-to-r from-[#E11D48] via-[#FB7185] to-amber-500 bg-clip-text text-transparent">
                    ATS-Ready Resumes
                  </span>
                </h1>
                <p className={`text-sm sm:text-base leading-relaxed max-w-xl ${mutedText}`}>
                  Combine local PDF/DOCX parsing, Gemini AI diagnostics, structured resume generation,{' '}
                  {catalog.job_portals ? `${catalog.job_portals}-portal` : 'multi-portal'} job matching, coding labs, and PyTorch Federated Learning inside one fast workspace.
                </p>
              </div>

              {/* Primary CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/analyzer')}
                  className="group px-6 py-3 rounded-2xl bg-gradient-to-r from-[#E11D48] to-[#9E1438] hover:from-[#BE185D] hover:to-[#881337] interactive-lift text-white font-bold text-sm shadow-lg shadow-rose-600/25 flex items-center gap-2 cursor-pointer"
                >
                  <i className="fas fa-wand-magic-sparkles" />
                  <span>Analyze Resume</span>
                  <i className="fas fa-arrow-right text-xs icon-nudge" />
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/builder')}
                  className={`px-5 py-3 rounded-2xl font-bold text-sm border flex items-center gap-2 interactive-lift cursor-pointer surface-card ${
                    isDark
                      ? 'bg-[#21121C] border-rose-800/60 text-rose-100 hover:bg-[#2A1723] hover:border-rose-500/60'
                      : 'bg-white border-pink-200 text-[#9E1438] hover:bg-pink-50 hover:border-[#E11D48]/50'
                  }`}
                >
                  <i className="fas fa-file-signature text-emerald-500" />
                  <span>Build ATS CV</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className={`px-5 py-3 rounded-2xl font-bold text-sm border flex items-center gap-2 interactive-lift cursor-pointer ${
                    isDark
                      ? 'bg-emerald-950/35 border-emerald-800/50 text-emerald-300 hover:bg-emerald-950/60 hover:border-emerald-500/50'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  <i className="fas fa-table-columns" />
                  <span>Dashboard</span>
                </button>
              </div>

              {/* Live Proof Metrics */}
              <div className={`flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-semibold ${mutedText}`}>
                <div className="flex items-center gap-1.5">
                  <i className="fas fa-bullseye text-emerald-500" />
                  <span>
                    {catalog.target_roles ?? '--'} Roles ({catalog.role_categories ?? '--'} Domains)
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <i className="fas fa-globe text-amber-500" />
                  <span>{catalog.job_portals ?? '--'} Job Portals + JD Fit</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <i className="fas fa-shield-halved text-[#E11D48]" />
                  <span>
                    FL Best Acc: {flSummary.best_accuracy ? `${flSummary.best_accuracy}%` : 'PyTorch Ready'}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Live Dual-Mode Interactive Panel + Role Slider */}
            <div className={`lg:col-span-6 rounded-3xl border p-5 sm:p-6 space-y-4 surface-hover ${cardBase}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-pink-200/20">
                <div className={`flex items-center gap-1.5 p-1 rounded-xl ${isDark ? 'bg-black/30' : 'bg-pink-50'}`}>
                  {[
                    { key: 'workspace', label: 'Your Live Pulse', icon: 'fa-chart-line' },
                    { key: 'blueprint', label: 'Role Slider', icon: 'fa-sliders' },
                  ].map((tab) => {
                    const active = heroPanelMode === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setHeroPanelMode(tab.key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 interactive-pill cursor-pointer ${
                          active
                            ? 'bg-[#E11D48] text-white shadow-xs'
                            : `${mutedText} hover:text-[#E11D48]`
                        }`}
                      >
                        <i className={`fas ${tab.icon} text-[11px]`} />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={loadHomeData}
                  disabled={loading}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 interactive-pill cursor-pointer ${subtleBox}`}
                >
                  <i className={`fas fa-arrows-rotate ${loading ? 'animate-spin' : ''}`} />
                  <span>{loading ? 'Syncing' : 'Live Sync'}</span>
                </button>
              </div>

              {heroPanelMode === 'workspace' ? (
                <div key="pulse-pane" className="space-y-4 animate-panel-deal">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                      {
                        label: 'Resumes',
                        val: loading ? '...' : metrics.total_resumes ?? 0,
                        color: 'text-[#E11D48]',
                      },
                      {
                        label: 'Avg ATS',
                        val: loading ? '...' : `${metrics.avg_ats_score ?? 0}%`,
                        color: 'text-emerald-500',
                      },
                      {
                        label: 'High Score',
                        val: loading ? '...' : `${metrics.success_rate ?? 0}%`,
                        color: 'text-amber-500',
                      },
                      {
                        label: 'Reviews',
                        val: loading ? '...' : feedbackSummary.total_responses ? `${feedbackSummary.avg_rating}/5` : '--',
                        color: 'text-[#E11D48]',
                      },
                    ].map((kpi) => (
                      <div key={kpi.label} className={`p-3 rounded-xl border surface-hover ${subtleBox}`}>
                        <div className={`text-[10px] font-bold uppercase ${mutedText}`}>{kpi.label}</div>
                        <div className={`text-lg font-extrabold font-poppins tabular-nums mt-0.5 ${kpi.color}`}>
                          {kpi.val}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Live Skill Gaps from DB */}
                  <div className={`p-3.5 rounded-xl border space-y-2 surface-hover ${subtleBox}`}>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-1.5">
                        <i className="fas fa-bolt text-amber-500" />
                        <span>Top Recurring Skill Gaps</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate('/coding-lab')}
                        className="text-[11px] text-[#E11D48] hover:underline cursor-pointer"
                      >
                        Practice Gaps &rarr;
                      </button>
                    </div>
                    {topMissingSkills.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {topMissingSkills.slice(0, 6).map((item) => (
                          <button
                            key={item.skill}
                            type="button"
                            onClick={() => navigate('/jobs')}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border interactive-pill cursor-pointer ${
                              isDark
                                ? 'bg-[#170D14] border-rose-800/60 text-rose-200 hover:border-rose-500'
                                : 'bg-white border-pink-200 text-[#9E1438] hover:border-[#E11D48]'
                            }`}
                          >
                            {item.skill} ({item.count})
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className={`text-xs ${mutedText}`}>
                        Analyze your first resume in the ATS Analyzer to populate live recurring skill-gap telemetry.
                      </p>
                    )}
                  </div>

                  {/* Live Diagnostic Insight */}
                  <div className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 surface-hover ${subtleBox}`}>
                    <div className="space-y-0.5">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-500">
                        {topInsight?.title || 'Ready for Analysis'}
                      </div>
                      <p className={`text-xs ${mutedText}`}>
                        {topInsight?.description ||
                          'Upload a PDF or DOCX resume to unlock personalized ATS trends and role benchmarks.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/analyzer')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer interactive-pill"
                    >
                      Scan CV
                    </button>
                  </div>
                </div>
              ) : (
                <div key="blueprint-slider" className="space-y-4 animate-panel-deal">
                  {featuredRoles.length > 0 && activeHeroRole ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5 flex-1">
                          {featuredRoles.map((r, idx) => (
                            <button
                              key={r.name}
                              type="button"
                              onClick={() => setFeaturedRoleIdx(idx)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border interactive-pill cursor-pointer ${
                                idx === featuredRoleIdx
                                  ? 'bg-[#E11D48] border-[#E11D48] text-white shadow-xs'
                                  : `${subtleBox} hover:border-rose-400`
                              }`}
                            >
                              {r.name}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label="Previous role slide"
                            onClick={() => setFeaturedRoleIdx((prev) => (prev - 1 + featuredRoles.length) % featuredRoles.length)}
                            className={`w-7 h-7 rounded-lg border flex items-center justify-center text-[11px] interactive-pill cursor-pointer ${subtleBox}`}
                          >
                            <i className="fas fa-chevron-left" />
                          </button>
                          <button
                            type="button"
                            aria-label="Next role slide"
                            onClick={() => setFeaturedRoleIdx((prev) => (prev + 1) % featuredRoles.length)}
                            className={`w-7 h-7 rounded-lg border flex items-center justify-center text-[11px] interactive-pill cursor-pointer ${subtleBox}`}
                          >
                            <i className="fas fa-chevron-right" />
                          </button>
                        </div>
                      </div>

                      <div key={activeHeroRole.name} className={`p-4 rounded-2xl border space-y-3 animate-panel-deal surface-hover ${subtleBox}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-500">
                              {activeHeroRole.category} • Slide {featuredRoleIdx + 1}/{featuredRoles.length}
                            </div>
                            <h3 className="text-base font-extrabold font-poppins">{activeHeroRole.name}</h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('/jobs')}
                            className="text-xs font-bold text-[#E11D48] hover:underline cursor-pointer shrink-0"
                          >
                            Find Jobs &rarr;
                          </button>
                        </div>

                        <p className={`text-xs ${mutedText}`}>{activeHeroRole.description}</p>

                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider mb-1.5 text-[#E11D48]">
                            Benchmark Required Skills
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {(activeHeroRole.required_skills || []).map((sk) => (
                              <span
                                key={sk}
                                className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                  isDark
                                    ? 'bg-[#170D14] border-rose-900/40 text-rose-200'
                                    : 'bg-white border-pink-200 text-[#9E1438]'
                                }`}
                              >
                                {sk}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className={`text-xs py-6 text-center ${mutedText}`}>
                      Loading live benchmark role definitions...
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* ========================================================
          SECTION 2: ALL 8 CONNECTED WORKSPACE MODULES
          ======================================================== */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-widest text-[#E11D48]">
              Unified Career Studio
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-poppins mt-0.5">
              Every Platform Module Connected
            </h2>
          </div>
          <p className={`text-xs sm:text-sm ${mutedText}`}>
            Live counts fetched directly from Django services &amp; databases
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 stagger-children">
          {moduleCards.map((mod) => (
            <button
              key={mod.path}
              type="button"
              onClick={() => navigate(mod.path)}
              className={`group p-5 rounded-2xl border text-left interactive-lift surface-hover flex flex-col justify-between space-y-4 cursor-pointer ${cardBase} ${mod.hoverBorder}`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-xl bg-gradient-to-br ${mod.gradient} text-white flex items-center justify-center text-sm shadow-sm transition-transform duration-200 ease-ui-out group-hover:scale-105`}
                  >
                    <i className={`fas ${mod.icon}`} />
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border tabular-nums ${subtleBox}`}
                  >
                    {mod.badge}
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-extrabold font-poppins">{mod.title}</h3>
                <p className={`text-xs leading-relaxed ${mutedText}`}>{mod.desc}</p>
              </div>
              <div className="text-xs font-bold text-[#E11D48] flex items-center gap-1.5">
                <span>Open Module</span>
                <i className="fas fa-arrow-right text-[10px] icon-nudge" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ========================================================
          SECTION 3: 4-STEP END-TO-END WORKFLOW
          ======================================================== */}
      <section className="space-y-5">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold font-poppins">
            Four Steps From Draft to Interview
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 stagger-children">
          {WORKFLOW_STEPS.map((w) => (
            <div key={w.step} className={`group p-5 rounded-2xl border flex flex-col justify-between space-y-4 interactive-lift surface-hover ${cardBase}`}>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black tracking-widest text-[#E11D48] font-mono">STEP {w.step}</span>
                  <i className={`fas ${w.icon} text-emerald-500`} />
                </div>
                <h3 className="text-base font-extrabold font-poppins">{w.title}</h3>
                <p className={`text-xs leading-relaxed ${mutedText}`}>{w.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate(w.path)}
                className={`w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 interactive-pill cursor-pointer ${subtleBox} hover:border-[#E11D48]`}
              >
                <span>{w.cta}</span>
                <i className="fas fa-arrow-right text-[10px] icon-nudge" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ========================================================
          SECTION 4: DYNAMIC ROLE & SKILL EXPLORER (/api/job-roles/)
          ======================================================== */}
      <section className={`rounded-3xl border p-6 sm:p-8 space-y-6 surface-hover ${cardBase}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold font-poppins">
              Inspect Skills &amp; Sections Across All {allRoles.length || '--'} Roles
            </h2>
          </div>

          <div className="relative w-full lg:w-72">
            <i className={`fas fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-xs ${mutedText}`} />
            <input
              type="text"
              value={roleSearch}
              onChange={(e) => setRoleSearch(e.target.value)}
              placeholder="Search role or skill (e.g. React, ML, AWS)"
              className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
                isDark
                  ? 'bg-[#120910] border-rose-900/45 text-rose-100 placeholder:text-rose-200/75 focus:border-rose-500'
                  : 'bg-white border-pink-200 text-[#2E0F1D] placeholder:text-[#614A56]/80 focus:border-[#E11D48]'
              }`}
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        {!roleSearch.trim() && categoryNames.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {categoryNames.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border interactive-pill cursor-pointer ${
                    active
                      ? 'bg-[#E11D48] border-[#E11D48] text-white shadow-sm shadow-rose-500/20'
                      : `${subtleBox} hover:border-rose-400`
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {/* Role Selector + Role Blueprint Detail */}
        {filteredRoles.length > 0 && activeExplorerRole ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4 space-y-2">
              {filteredRoles.map((r) => {
                const active = activeExplorerRole.name === r.name;
                return (
                  <button
                    key={`${r.category}-${r.name}`}
                    type="button"
                    onClick={() => setSelectedRoleName(r.name)}
                    className={`w-full p-3.5 rounded-xl border text-left interactive-pill cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-[#E11D48] to-[#9E1438] border-[#E11D48] text-white shadow-md shadow-rose-500/20'
                        : `${subtleBox} hover:border-rose-400`
                    }`}
                  >
                    <div className="text-xs font-extrabold">{r.name}</div>
                    <div className={`text-[10px] mt-0.5 ${active ? 'text-white/80' : mutedText}`}>
                      {r.category} • {(r.required_skills || []).length} core skills
                    </div>
                  </button>
                );
              })}
            </div>

            <div key={activeExplorerRole.name} className={`lg:col-span-8 p-5 sm:p-6 rounded-2xl border space-y-5 animate-panel-deal surface-hover ${subtleBox}`}>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-500">
                    {activeExplorerRole.category}
                  </span>
                  <h3 className="text-xl font-extrabold font-poppins mt-0.5">{activeExplorerRole.name}</h3>
                  <p className={`text-xs sm:text-sm mt-1 ${mutedText}`}>{activeExplorerRole.description}</p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate('/analyzer')}
                    className="px-3.5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold cursor-pointer interactive-pill shadow-sm shadow-rose-500/20"
                  >
                    Scan CV for Role
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/jobs')}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer interactive-pill shadow-sm shadow-emerald-600/20"
                  >
                    Search Jobs
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="text-xs font-extrabold flex items-center gap-1.5">
                    <i className="fas fa-check-double text-[#E11D48]" />
                    <span>Required Skills Checked by ATS</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(activeExplorerRole.required_skills || []).map((sk) => (
                      <span
                        key={sk}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                          isDark ? 'bg-[#170D14] border-rose-900/50 text-rose-200' : 'bg-white border-pink-200 text-[#9E1438]'
                        }`}
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-extrabold flex items-center gap-1.5">
                    <i className="fas fa-list-check text-emerald-500" />
                    <span>Recommended Resume Sections</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(activeExplorerRole.sections || []).map((sec) => (
                      <span
                        key={sec}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                          isDark ? 'bg-[#170D14] border-emerald-900/50 text-emerald-300' : 'bg-white border-emerald-200 text-emerald-800'
                        }`}
                      >
                        {sec}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {activeExplorerRole.recommended_skills && (
                <div className={`pt-3 border-t text-xs grid grid-cols-1 sm:grid-cols-2 gap-3 ${isDark ? 'border-rose-900/30' : 'border-pink-200/70'}`}>
                  <div>
                    <span className="font-extrabold">Technical Focus: </span>
                    <span className={mutedText}>
                      {(activeExplorerRole.recommended_skills.technical || []).join(', ')}
                    </span>
                  </div>
                  <div>
                    <span className="font-extrabold">Soft Skills: </span>
                    <span className={mutedText}>
                      {(activeExplorerRole.recommended_skills.soft || []).join(', ')}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className={`p-6 rounded-2xl border text-center text-xs ${subtleBox}`}>
            {loading ? 'Loading role benchmark definitions from API...' : 'No roles matched that search query.'}
          </div>
        )}
      </section>

      {/* ========================================================
          SECTION 5: LIVE TRENDING SKILLS & INTERACTIVE FAQ
          ======================================================== */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={`lg:col-span-5 p-6 rounded-3xl border space-y-4 surface-hover ${cardBase}`}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold font-poppins flex items-center gap-2">
              <i className="fas fa-arrow-trend-up text-emerald-500" />
              <span>Trending Market Skills</span>
            </h2>
            <button
              type="button"
              onClick={() => navigate('/about')}
              className="text-xs font-bold text-[#E11D48] hover:underline cursor-pointer"
            >
              Architecture &rarr;
            </button>
          </div>
          {trendingSkills.length > 0 ? (
            <div className="space-y-2.5">
              {trendingSkills.map((sk) => (
                <div
                  key={sk.name}
                  className={`p-3 rounded-xl border flex items-center justify-between text-xs surface-hover ${subtleBox}`}
                >
                  <span className="font-bold">{sk.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-500 font-extrabold tabular-nums">{sk.growth}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${isDark ? 'bg-rose-950/70 text-rose-200' : 'bg-pink-100 text-[#9E1438]'}`}>
                      {sk.demand}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className={`text-xs ${mutedText}`}>Loading live market skills...</p>
          )}
        </div>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-lg sm:text-xl font-extrabold font-poppins px-1">Frequently Asked Questions</h2>
          {FAQS.map((faq, idx) => {
            const open = openFaq === idx;
            return (
              <div key={faq.q} className={`rounded-2xl border overflow-hidden surface-hover ${cardBase}`}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? -1 : idx)}
                  className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 cursor-pointer interactive-press"
                >
                  <span className="text-xs sm:text-sm font-bold font-poppins">{faq.q}</span>
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs transition-transform duration-200 ease-ui-out ${
                      open ? 'rotate-180 bg-[#E11D48] text-white' : `${subtleBox}`
                    }`}
                  >
                    <i className="fas fa-chevron-down" />
                  </span>
                </button>
                {open && (
                  <div className={`px-4 sm:px-5 pb-4 pt-2 border-t text-xs leading-relaxed animate-panel-deal ${isDark ? 'border-rose-900/30' : 'border-pink-100'} ${mutedText}`}>
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ========================================================
          SECTION 6: FINAL CTA & COMPLETE NAVIGATION FOOTER
          ======================================================== */}
      <section
        className={`rounded-3xl border p-8 sm:p-10 text-center space-y-4 surface-card surface-hover ${
          isDark
            ? 'bg-gradient-to-br from-[#1E101A] via-[#120A10] to-[#1E101A] border-rose-800/60'
            : 'bg-gradient-to-br from-[#E11D48] via-rose-600 to-[#BE185D] text-white border-rose-600'
        }`}
      >
        <h2 className="text-2xl sm:text-3xl font-extrabold font-poppins text-white">
          Ready to Benchmark Your Resume?
        </h2>
        <p className="text-xs sm:text-sm max-w-2xl mx-auto text-white/90">
          Run an instant ATS audit, build a structured PDF/DOCX CV, track metrics in your unified dashboard, and launch targeted applications across {catalog.job_portals ? `${catalog.job_portals} portals` : 'live job portals'}.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/analyzer')}
            className="group px-6 py-3 rounded-2xl bg-white hover:bg-gray-50 text-[#9E1438] font-extrabold text-sm shadow-lg interactive-lift flex items-center gap-2 cursor-pointer"
          >
            <i className="fas fa-wand-magic-sparkles text-amber-500" />
            <span>Open Resume Analyzer</span>
            <i className="fas fa-arrow-right text-xs icon-nudge" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/builder')}
            className="px-6 py-3 rounded-2xl bg-black/25 hover:bg-black/35 text-white border border-white/30 font-bold text-sm interactive-lift flex items-center gap-2 cursor-pointer"
          >
            <i className="fas fa-file-signature" />
            <span>Open Resume Builder</span>
          </button>
        </div>
      </section>

      <footer className="pt-6 border-t border-pink-200/30 text-center space-y-2.5">
        <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs font-bold text-[#E11D48]">
          {[
            ['Analyzer', '/analyzer'],
            ['Builder', '/builder'],
            ['Dashboard', '/dashboard'],
            ['Job Search', '/jobs'],
            ['Coding Lab', '/coding-lab'],
            ['Interview Lab', '/interview-lab'],
            ['SkillMatch-FL', '/fl-lab'],
            ['Feedback', '/feedback'],
            ['About', '/about'],
          ].map(([label, path]) => (
            <button
              key={path}
              type="button"
              onClick={() => navigate(path)}
              className={`px-2.5 py-1 rounded-lg interactive-pill cursor-pointer ${
                isDark ? 'hover:bg-[#21121C] hover:text-white' : 'hover:bg-pink-50 hover:text-[#BE185D]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className={`text-xs font-bold font-poppins ${isDark ? 'text-rose-300' : 'text-[#BE185D]'}`}>
          Smart AI Resume Analyzer • React 18 · Django REST · Gemini AI · PyTorch
        </p>
      </footer>
    </div>
  );
}
