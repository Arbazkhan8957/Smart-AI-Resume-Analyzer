import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Plotly from 'plotly.js-dist-min';
import createPlotlyComponent from 'react-plotly.js/factory';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { get } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import HeroSection from '../components/ui/HeroSection';
import { Button } from '../components/ui/FormElements';

const Plot = createPlotlyComponent(Plotly);

const PIPELINE_STAGES = [
  {
    id: 'ingest',
    step: '01',
    title: 'Document Ingestion & Security Fence',
    icon: 'fa-shield-halved',
    accent: 'from-[#E11D48] to-[#9E1438]',
    summary: 'Validates PDF/DOCX magic bytes (max 5 MB), extracts plaintext cleanly, strips PII URLs/emails for ML hashing, and fences untrusted CV content inside passive <RESUME_TEXT> delimiters.',
    files: ['backend/resume/views.py', 'backend/resume/services/resume_analyzer.py', 'backend/resume/ml/research_service.py'],
    route: '/analyzer',
    cta: 'Test in Analyzer',
  },
  {
    id: 'audit',
    step: '02',
    title: 'Dual-Engine ATS & Semantic Audit',
    icon: 'fa-magnifying-glass-chart',
    accent: 'from-emerald-500 to-teal-700',
    summary: 'Evaluates resumes using deterministic weighted rubrics (30% role keywords, 20% experience, 20% format, 10% contact, 10% summary, 10% education) paired with Gemini AI or Local Semantic Engine critique.',
    files: ['backend/resume/services/resume_analyzer.py', 'backend/resume/services/ai_resume_analyzer.py'],
    route: '/analyzer?tab=standard',
    cta: 'Open Rule & AI Scanners',
  },
  {
    id: 'build',
    step: '03',
    title: 'Resume Synthesis & Unified Dashboard',
    icon: 'fa-file-signature',
    accent: 'from-amber-500 to-orange-600',
    summary: 'Generates ATS-clean PDFs (ReportLab) and editable DOCX (python-docx), stores submissions with pre-computed ATS scores in Django models, clears builder state cleanly on submit/refresh, and supports side-by-side comparison.',
    files: ['backend/resume/services/resume_builder.py', 'backend/resume/services/dashboard_service.py', 'backend/resume/services/export_service.py'],
    route: '/builder',
    cta: 'Open Resume Builder',
  },
  {
    id: 'career',
    step: '04',
    title: 'Prep Labs, 10-Portal Matching & SkillMatch-FL',
    icon: 'fa-network-wired',
    accent: 'from-[#BE185D] to-amber-600',
    summary: 'Unifies coding MCQs, sandboxes, STAR interview evaluation, 10 job portals with JD Fit Scoring & X-Ray queries, plus privacy-preserving Federated Averaging (Differential Privacy + Byzantine defenses).',
    files: ['backend/resume/services/career_suite.py', 'backend/resume/services/job_portals.py', 'backend/resume/ml/federated.py'],
    route: '/fl-lab',
    cta: 'Launch SkillMatch-FL',
  },
];

const ENDPOINT_PROBES = [
  { label: 'System Health', endpoint: API_ENDPOINTS.HEALTH },
  { label: 'Role Taxonomy', endpoint: API_ENDPOINTS.JOB_ROLES },
  { label: 'Dashboard Telemetry', endpoint: API_ENDPOINTS.DASHBOARD_OVERVIEW },
  { label: 'Feedback Analytics', endpoint: API_ENDPOINTS.FEEDBACK_STATS },
  { label: 'FL Research Context', endpoint: API_ENDPOINTS.FL_RESEARCH_CONTEXT },
  { label: 'Job Search Hub', endpoint: API_ENDPOINTS.JOBS_HUB },
];

const INITIAL_ATS_WEIGHTS = {
  skills: 88,
  experience: 82,
  format: 90,
  contact: 95,
  summary: 80,
  education: 90,
};

export default function About() {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const { isAdmin } = useAuth();

  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [researchCtx, setResearchCtx] = useState(null);
  const [healthData, setHealthData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [apiLatencyMs, setApiLatencyMs] = useState(null);

  const [activeStageId, setActiveStageId] = useState('ingest');
  const [probeResults, setProbeResults] = useState([]);
  const [probing, setProbing] = useState(false);

  // Interactive ATS Scoring Simulator matching ResumeAnalyzer.analyze_resume weights verbatim
  const [simScores, setSimScores] = useState(INITIAL_ATS_WEIGHTS);

  const loadTelemetry = useCallback(async () => {
    setLoading(true);
    const t0 = performance.now();
    const [ovRes, flRes, hlRes] = await Promise.allSettled([
      get(API_ENDPOINTS.DASHBOARD_OVERVIEW),
      get(API_ENDPOINTS.FL_RESEARCH_CONTEXT),
      get(`${API_ENDPOINTS.HEALTH}?detailed=1`),
    ]);
    const elapsed = Math.round(performance.now() - t0);
    setApiLatencyMs(elapsed);

    if (ovRes.status === 'fulfilled') setOverview(ovRes.value);
    if (flRes.status === 'fulfilled') setResearchCtx(flRes.value);
    if (hlRes.status === 'fulfilled') setHealthData(hlRes.value);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadTelemetry();
  }, [loadTelemetry]);

  const runLiveEndpointSweep = useCallback(async () => {
    setProbing(true);
    const checks = await Promise.all(
      ENDPOINT_PROBES.map(async (item) => {
        const start = performance.now();
        try {
          await get(item.endpoint);
          return {
            ...item,
            ok: true,
            statusLabel: '200 OK',
            ms: Math.max(1, Math.round(performance.now() - start)),
          };
        } catch (err) {
          return {
            ...item,
            ok: false,
            statusLabel: err?.status ? `${err.status} ERR` : 'ERROR',
            ms: Math.max(1, Math.round(performance.now() - start)),
          };
        }
      }),
    );
    setProbeResults(checks);
    setProbing(false);
  }, []);

  useEffect(() => {
    if (activeTab === 'health' && probeResults.length === 0 && !probing) {
      runLiveEndpointSweep();
    }
  }, [activeTab, probeResults.length, probing, runLiveEndpointSweep]);

  const metrics = overview?.metrics || {};
  const catalog = overview?.platform_catalog || {};
  const fl = overview?.fl_summary || {};
  const fb = overview?.feedback_summary || {};
  const templateBreakdown = overview?.charts?.template_breakdown || [];
  const datasetClasses = researchCtx?.dataset?.class_counts || {};
  const researchEndpoints = researchCtx?.endpoints || [];
  const trendingSkills = Array.isArray(catalog.trending_skills) ? catalog.trending_skills : [];
  const topLocations = Array.isArray(catalog.top_locations) ? catalog.top_locations : [];
  const salaryInsights = Array.isArray(catalog.salary_insights) ? catalog.salary_insights : [];

  // Exact integer weighted ATS score calculation mirroring ResumeAnalyzer.analyze_resume
  const simulatedAtsTotal = useMemo(() => {
    const total =
      Math.round(simScores.contact * 0.1) +
      Math.round(simScores.summary * 0.1) +
      Math.round(simScores.skills * 0.3) +
      Math.round(simScores.experience * 0.2) +
      Math.round(simScores.education * 0.1) +
      Math.round(simScores.format * 0.2);
    return Math.max(0, Math.min(100, total));
  }, [simScores]);

  const cardSurface = isDark
    ? 'bg-[#170D14]/95 border-rose-900/45 text-white surface-card'
    : 'bg-white border-pink-200/80 text-[#2E0F1D] surface-card';
  const subtleCard = isDark
    ? 'bg-[#21121C] border-rose-900/40 text-rose-100'
    : 'bg-[#FFF7FA] border-pink-200/70 text-[#2E0F1D]';
  const mutedText = isDark ? 'text-rose-200/75' : 'text-[#614A56]';

  const modules = [
    {
      icon: 'fa-magnifying-glass-chart',
      accent: 'from-[#E11D48] to-[#9E1438]',
      title: 'ATS & AI Resume Analyzer',
      engine: healthData?.gemini_configured ? 'Gemini + Heuristic Engine' : 'Local Semantic + Heuristic Engine',
      countLabel: loading ? '...' : `${metrics.analyzer_count ?? 0} scanned`,
      desc: `Parses PDF, DOCX, saved DB resumes, or text against ${catalog.target_roles ?? '--'} role benchmarks across ${catalog.role_categories ?? '--'} tracks.`,
      path: '/analyzer',
    },
    {
      icon: 'fa-file-signature',
      accent: 'from-emerald-500 to-teal-700',
      title: 'ATS Resume Builder & Export',
      engine: 'ReportLab + python-docx',
      countLabel: loading ? '...' : `${metrics.builder_count ?? 0} built`,
      desc: 'Synthesizes structured resumes across multiple ATS layouts with persistent cloud saves and fresh-session auto-clear.',
      path: '/builder',
    },
    {
      icon: 'fa-table-columns',
      accent: 'from-amber-500 to-orange-600',
      title: 'Unified Career Dashboard',
      engine: overview?.scope === 'global' ? 'Global Admin Telemetry' : 'Personal User Telemetry',
      countLabel: loading ? '...' : `${metrics.total_resumes ?? 0} resumes`,
      desc: '6-tab workspace with side-by-side CV comparison, Plotly trends, FL summary, feedback overview, and CSV/JSON exports.',
      path: '/dashboard',
    },
    {
      icon: 'fa-briefcase',
      accent: 'from-rose-600 to-amber-600',
      title: 'Multi-Portal Job Search Hub',
      engine: 'JD Fit + X-Ray Search',
      countLabel: loading ? '...' : `${catalog.job_portals ?? '--'} live portals`,
      desc: `Aggregates ${catalog.featured_companies ?? '--'} featured hiring companies, State/City explorer, AI role matching, and Boolean strings.`,
      path: '/jobs',
    },
    {
      icon: 'fa-terminal',
      accent: 'from-emerald-600 to-emerald-800',
      title: 'Interactive Coding Lab',
      engine: 'Randomized Drills + Sandbox',
      countLabel: loading ? '...' : `${catalog.coding_mcqs ?? '--'} MCQs • ${catalog.coding_sandboxes ?? '--'} Labs`,
      desc: 'Timed MCQs, live code sandboxes, output prediction, debugging drills, and Big-O complexity challenges.',
      path: '/coding-lab',
    },
    {
      icon: 'fa-comments',
      accent: 'from-amber-600 to-rose-600',
      title: 'Interview Ready Studio',
      engine: 'STAR Rubric Evaluator',
      countLabel: loading ? '...' : `${catalog.interview_questions ?? '--'} prompts`,
      desc: 'Rehearse technical, scenario, and behavioral STAR answers with instant feedback and follow-up coaching.',
      path: '/interview-lab',
    },
    {
      icon: 'fa-network-wired',
      accent: 'from-[#BE185D] to-[#E11D48]',
      title: 'SkillMatch-FL Privacy Lab',
      engine: 'FedAvg + DP + Byzantine',
      countLabel: loading ? '...' : `${fl.total_runs ?? 0} FL runs`,
      desc: 'Zero-vocab 1,024-d HashingVectorizer federated learning across campus silos with live Profile Bridge scoring.',
      path: '/fl-lab',
    },
    {
      icon: 'fa-chart-pie',
      accent: 'from-teal-600 to-emerald-700',
      title: 'Community Feedback Pulse',
      engine: 'Verified Rating Analytics',
      countLabel: loading ? '...' : `${fb.total_responses ?? 0} reviews`,
      desc: 'Collects 1-5 UX and feature ratings with automatic module topic detection and interactive review filtering.',
      path: '/feedback',
    },
  ];

  const liveStats = [
    {
      label: 'Tracked Resumes',
      value: loading ? '...' : metrics.total_resumes ?? 0,
      sub: `Avg ATS: ${metrics.avg_ats_score ?? 0}% • ${metrics.success_rate ?? 0}% >=75%`,
      icon: 'fa-file-lines',
      accent: 'text-[#E11D48]',
    },
    {
      label: 'Roles & Portals',
      value: loading ? '...' : catalog.target_roles ?? '--',
      sub: `${catalog.role_categories ?? '--'} domains • ${catalog.job_portals ?? '--'} job portals`,
      icon: 'fa-layer-group',
      accent: 'text-emerald-500',
    },
    {
      label: 'SkillMatch-FL Best',
      value: loading ? '...' : fl.best_accuracy ? `${fl.best_accuracy}%` : 'Ready',
      sub: `${fl.completed_runs ?? 0} completed runs • eps ${fl.min_epsilon ?? 'unbounded'}`,
      icon: 'fa-shield-halved',
      accent: 'text-amber-500',
    },
    {
      label: 'API Health & Rating',
      value: loading ? '...' : apiLatencyMs !== null ? `${apiLatencyMs} ms` : 'Online',
      sub: fb.total_responses ? `${fb.avg_rating}/5 across ${fb.total_responses} reviews` : 'Django REST Ready',
      icon: 'fa-heart-pulse',
      accent: 'text-emerald-500',
    },
  ];

  const activeStage = PIPELINE_STAGES.find((s) => s.id === activeStageId) || PIPELINE_STAGES[0];

  const plotFontColor = isDark ? '#FDE7F0' : '#2E0F1D';
  const plotGridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(190,24,93,0.1)';

  return (
    <div className="space-y-8 animate-fade-in pb-14 max-w-6xl mx-auto">
      <HeroSection
        title="Platform Architecture & About"
        subtitle="Full-stack React 18, Django REST, ReportLab, Gemini AI, and PyTorch Federated Learning studio engineered for transparent ATS diagnostics and privacy-first career matching."
        badge={isAdmin ? 'Global Admin Diagnostics Active' : 'Live Workspace Architecture'}
      />

      {/* Live Status Bar & Refresh Action */}
      <div className={`rounded-2xl border px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 surface-hover ${cardSurface}`}>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span
            className={`px-3 py-1 rounded-full border inline-flex items-center gap-2 ${
              healthData?.database_ok !== false
                ? isDark
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-500/15 border-rose-500/35 text-rose-400'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Backend {healthData?.status === 'ok' ? 'Healthy' : 'Connected'} • {apiLatencyMs ?? '--'} ms</span>
          </span>

          <span className={`px-3 py-1 rounded-full border ${subtleCard}`}>
            {healthData?.gemini_configured ? 'Gemini AI Key Configured' : 'Local Semantic Engine Active'}
          </span>

          {healthData?.django_version && (
            <span className={`px-3 py-1 rounded-full border tabular-nums ${subtleCard}`}>
              Django {healthData.django_version} · Python {healthData.python_version}
            </span>
          )}
        </div>

        <Button variant="secondary" onClick={loadTelemetry} disabled={loading}>
          <i className={`fas fa-arrows-rotate ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Refreshing...' : 'Refresh Live Telemetry'}</span>
        </Button>
      </div>

      {/* 4 Live KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 stagger-children">
        {liveStats.map((stat) => (
          <div key={stat.label} className={`p-5 rounded-2xl border space-y-2 interactive-lift surface-hover ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>{stat.label}</span>
              <i className={`fas ${stat.icon} text-base ${stat.accent}`} />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold font-poppins tabular-nums">
              {stat.value}
            </div>
            <p className={`text-xs font-medium ${mutedText}`}>{stat.sub}</p>
          </div>
        ))}
      </div>

      {/* Studio Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview', label: 'Modules & Market Pulse', icon: 'fa-cubes' },
          { id: 'pipeline', label: 'Architecture & Live Charts', icon: 'fa-sitemap' },
          { id: 'scoring', label: 'ATS Weight Simulator & Feedback', icon: 'fa-sliders' },
          { id: 'health', label: 'System Health & API Probes', icon: 'fa-server' },
        ].map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center gap-2 interactive-pill cursor-pointer ${
                active ? 'bg-gradient-to-r from-[#E11D48] to-[#BE185D] border-[#E11D48] text-white shadow-md shadow-rose-500/20' : `${cardSurface} hover:border-rose-400`
              }`}
            >
              <i className={`fas ${t.icon} text-xs`} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ========================================================
          TAB 1: MODULES & LIVE MARKET INTELLIGENCE
          ======================================================== */}
      {activeTab === 'overview' && (
        <div className="space-y-6 animate-panel-deal">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 stagger-children">
            {modules.map((mod) => (
              <button
                key={mod.title}
                type="button"
                onClick={() => navigate(mod.path)}
                className={`group p-5 rounded-2xl border text-left flex flex-col justify-between space-y-4 interactive-lift surface-hover cursor-pointer ${cardSurface} hover:border-[#E11D48]`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${mod.accent} text-white flex items-center justify-center text-sm shadow-sm transition-transform duration-200 ease-ui-out group-hover:scale-105`}>
                      <i className={`fas ${mod.icon}`} />
                    </div>
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold tabular-nums ${subtleCard}`}>
                      {mod.countLabel}
                    </span>
                  </div>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-500">{mod.engine}</div>
                  <h3 className="text-sm sm:text-base font-extrabold font-poppins">{mod.title}</h3>
                  <p className={`text-xs leading-relaxed ${mutedText}`}>{mod.desc}</p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#E11D48]">
                  <span>Open Module</span>
                  <i className="fas fa-arrow-right text-[10px] icon-nudge" />
                </div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className={`p-6 rounded-3xl border space-y-4 ${cardSurface}`}>
              <h3 className="text-base font-extrabold font-poppins flex items-center gap-2">
                <i className="fas fa-database text-emerald-500" />
                <span>Live Practice &amp; Taxonomy Bank</span>
              </h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {[
                  ['Curated Courses', catalog.curated_courses ?? '--'],
                  ['Coding MCQs', catalog.coding_mcqs ?? '--'],
                  ['Coding Sandboxes', catalog.coding_sandboxes ?? '--'],
                  ['Debug & Complexity', catalog.coding_drills ?? '--'],
                  ['Career Blueprints', catalog.coding_blueprints ?? '--'],
                  ['Interview Prompts', catalog.interview_questions ?? '--'],
                  ['Featured Companies', catalog.featured_companies ?? '--'],
                  ['Tracked Skills', researchCtx?.taxonomy?.unique_tracked_skills ?? '--'],
                ].map(([lbl, val]) => (
                  <div key={lbl} className={`p-3 rounded-xl border ${subtleCard}`}>
                    <div className={`text-[10px] font-bold uppercase ${mutedText}`}>{lbl}</div>
                    <div className="text-lg font-extrabold font-poppins tabular-nums mt-0.5">{val}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className={`p-6 rounded-3xl border space-y-4 ${cardSurface}`}>
              <h3 className="text-base font-extrabold font-poppins flex items-center gap-2">
                <i className="fas fa-arrow-trend-up text-[#E11D48]" />
                <span>Live Trending Market Skills</span>
              </h3>
              {trendingSkills.length > 0 ? (
                <div className="space-y-2.5">
                  {trendingSkills.map((item) => (
                    <div key={item.name} className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${subtleCard}`}>
                      <span className="font-bold">{item.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-emerald-500 font-extrabold tabular-nums">{item.growth}</span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${isDark ? 'bg-rose-950/70 text-rose-200' : 'bg-pink-100 text-[#9E1438]'}`}>
                          {item.demand}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className={`text-xs ${mutedText}`}>Loading market skill telemetry...</p>
              )}
            </div>

            <div className={`p-6 rounded-3xl border space-y-4 ${cardSurface}`}>
              <h3 className="text-base font-extrabold font-poppins flex items-center gap-2">
                <i className="fas fa-city text-amber-500" />
                <span>Tech Hubs &amp; Salary Benchmarks</span>
              </h3>
              {topLocations.length > 0 ? (
                <div className="space-y-2.5">
                  {topLocations.slice(0, 4).map((loc) => (
                    <div key={loc.city} className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${subtleCard}`}>
                      <span className="font-bold">{loc.city}</span>
                      <span className={`font-semibold tabular-nums ${mutedText}`}>
                        {loc.jobs} • Avg {loc.avg_salary}
                      </span>
                    </div>
                  ))}
                  {salaryInsights.slice(0, 2).map((sal) => (
                    <div key={sal.role} className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${subtleCard}`}>
                      <span className={`font-bold ${mutedText}`}>{sal.role}</span>
                      <span className="font-extrabold text-emerald-500 tabular-nums">{sal.range}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className={`text-xs ${mutedText}`}>Loading tech hub benchmarks...</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 2: END-TO-END ARCHITECTURE & LIVE PLOTLY CHARTS
          ======================================================== */}
      {activeTab === 'pipeline' && (
        <div className="space-y-6 animate-fade-in">
          <div className={`p-6 rounded-3xl border space-y-5 ${cardSurface}`}>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold font-poppins flex items-center gap-2">
                <i className="fas fa-sitemap text-[#E11D48]" />
                <span>4-Stage System Data Pipeline</span>
              </h2>
              <p className={`text-xs sm:text-sm mt-1 ${mutedText}`}>
                Select any engineering stage below to inspect exact backend modules and jump straight to the feature.
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {PIPELINE_STAGES.map((stage) => {
                const active = activeStage.id === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setActiveStageId(stage.id)}
                    className={`p-4 rounded-2xl border text-left transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-ui-out cursor-pointer space-y-2 ${
                      active
                        ? 'bg-[#E11D48] border-[#E11D48] text-white shadow-md'
                        : `${subtleCard} hover:border-rose-400`
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-mono font-bold">
                      <span>STAGE {stage.step}</span>
                      <i className={`fas ${stage.icon}`} />
                    </div>
                    <div className="text-xs sm:text-sm font-extrabold font-poppins leading-snug">{stage.title}</div>
                  </button>
                );
              })}
            </div>

            <div className={`p-5 rounded-2xl border space-y-4 ${subtleCard}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${activeStage.accent} text-white flex items-center justify-center text-base shadow-sm shrink-0`}>
                    <i className={`fas ${activeStage.icon}`} />
                  </div>
                  <div>
                    <div className="text-[11px] font-mono font-bold text-[#E11D48]">STAGE {activeStage.step} ARCHITECTURE</div>
                    <h3 className="text-base sm:text-lg font-extrabold font-poppins">{activeStage.title}</h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(activeStage.route)}
                  className="px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shrink-0"
                >
                  <span>{activeStage.cta}</span>
                  <i className="fas fa-arrow-right text-[10px]" />
                </button>
              </div>
              <p className={`text-xs sm:text-sm leading-relaxed ${mutedText}`}>{activeStage.summary}</p>
              <div className="flex flex-wrap gap-2">
                {activeStage.files.map((fp) => (
                  <span
                    key={fp}
                    className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] font-semibold ${
                      isDark ? 'bg-[#120910] border-rose-900/45 text-emerald-300' : 'bg-white border-pink-200 text-[#9E1438]'
                    }`}
                  >
                    {fp}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Live Plotly Charts backed directly by Django data */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className={`p-5 sm:p-6 rounded-3xl border space-y-3 ${cardSurface}`}>
              <h3 className="text-base font-extrabold font-poppins flex items-center gap-2">
                <i className="fas fa-layer-group text-emerald-500" />
                <span>Saved Resume Sources &amp; Avg ATS Score</span>
              </h3>
              {templateBreakdown.length > 0 ? (
                <Plot
                  data={[
                    {
                      type: 'bar',
                      name: 'Resumes',
                      x: templateBreakdown.map((t) => t.label),
                      y: templateBreakdown.map((t) => t.count),
                      marker: { color: '#E11D48' },
                    },
                    {
                      type: 'bar',
                      name: 'Avg ATS (%)',
                      x: templateBreakdown.map((t) => t.label),
                      y: templateBreakdown.map((t) => t.avg_ats),
                      marker: { color: '#10B981' },
                    },
                  ]}
                  layout={{
                    barmode: 'group',
                    height: 270,
                    margin: { l: 40, r: 16, t: 24, b: 48 },
                    paper_bgcolor: 'transparent',
                    plot_bgcolor: 'transparent',
                    font: { color: plotFontColor, size: 11 },
                    xaxis: { gridcolor: plotGridColor },
                    yaxis: { gridcolor: plotGridColor },
                    legend: { orientation: 'h', y: 1.15 },
                  }}
                  config={{ responsive: true, displayModeBar: false }}
                  style={{ width: '100%' }}
                />
              ) : (
                <p className={`text-xs py-12 text-center ${mutedText}`}>
                  Upload or build a resume to populate template vs uploaded ATS comparison charts.
                </p>
              )}
            </div>

            <div className={`p-5 sm:p-6 rounded-3xl border space-y-3 ${cardSurface}`}>
              <h3 className="text-base font-extrabold font-poppins flex items-center gap-2">
                <i className="fas fa-chart-bar text-amber-500" />
                <span>SkillMatch-FL Dataset Class Distribution ({researchCtx?.dataset?.source_file || 'Dataset'})</span>
              </h3>
              {Object.keys(datasetClasses).length > 0 ? (
                <Plot
                  data={[
                    {
                      type: 'bar',
                      x: Object.keys(datasetClasses),
                      y: Object.values(datasetClasses),
                      marker: { color: '#F59E0B' },
                    },
                  ]}
                  layout={{
                    height: 270,
                    margin: { l: 40, r: 16, t: 24, b: 64 },
                    paper_bgcolor: 'transparent',
                    plot_bgcolor: 'transparent',
                    font: { color: plotFontColor, size: 11 },
                    xaxis: { tickangle: -16, gridcolor: plotGridColor },
                    yaxis: { gridcolor: plotGridColor, title: 'Samples' },
                  }}
                  config={{ responsive: true, displayModeBar: false }}
                  style={{ width: '100%' }}
                />
              ) : (
                <p className={`text-xs py-12 text-center ${mutedText}`}>
                  Loading federated dataset distribution...
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 3: TRANSPARENT ATS WEIGHT SIMULATOR & COMMUNITY PULSE
          ======================================================== */}
      {activeTab === 'scoring' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-fade-in">
          <div className={`lg:col-span-7 p-6 rounded-3xl border space-y-4 ${cardSurface}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold font-poppins flex items-center gap-2">
                  <i className="fas fa-calculator text-[#E11D48]" />
                  <span>ATS Score Formula Simulator (Exact Engine Weights)</span>
                </h2>
                <p className={`text-xs mt-0.5 ${mutedText}`}>
                  Mirrors backend/resume/services/resume_analyzer.py weights: 30% Keywords, 20% Experience, 20% Format, 10% Contact, 10% Summary, 10% Education.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSimScores(INITIAL_ATS_WEIGHTS)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${subtleCard}`}
              >
                Reset Defaults
              </button>
            </div>

            <div className={`p-4 rounded-2xl border flex items-center justify-between gap-4 ${subtleCard}`}>
              <div>
                <div className={`text-xs font-bold uppercase ${mutedText}`}>Simulated Composite ATS Score</div>
                <div className={`text-xs mt-0.5 ${mutedText}`}>
                  Your workspace live average: <strong className="text-emerald-500">{metrics.avg_ats_score ?? 0}%</strong>
                </div>
              </div>
              <div className="text-4xl font-black font-poppins tabular-nums text-[#E11D48]">
                {simulatedAtsTotal}%
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              {[
                { key: 'skills', label: 'Role Keyword Match (30%)', emerald: false },
                { key: 'experience', label: 'Work Experience & Verbs (20%)', emerald: true },
                { key: 'format', label: 'Formatting & Headers (20%)', emerald: false },
                { key: 'contact', label: 'Contact Details (10%)', emerald: false },
                { key: 'summary', label: 'Professional Summary (10%)', emerald: true },
                { key: 'education', label: 'Education & Degree (10%)', emerald: false },
              ].map((item) => (
                <div key={item.key} className={`p-4 rounded-xl border space-y-2.5 surface-card surface-hover ${subtleCard}`}>
                  <div className="flex justify-between items-center font-bold gap-2">
                    <span>{item.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-md border tabular-nums font-extrabold ${
                        item.emerald
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-500'
                          : 'bg-rose-500/15 border-rose-500/30 text-[#E11D48]'
                      }`}
                    >
                      {simScores[item.key]}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={simScores[item.key]}
                    onChange={(e) => setSimScores((prev) => ({ ...prev, [item.key]: Number(e.target.value) }))}
                    style={{ '--range-pct': `${simScores[item.key]}%` }}
                    className={`w-full cursor-pointer ${item.emerald ? 'range-emerald' : ''}`}
                  />
                  <div className={`flex justify-between text-[10px] font-semibold tabular-nums ${mutedText}`}>
                    <span>0%</span>
                    <span>50%</span>
                    <span>100%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={`lg:col-span-5 p-6 rounded-3xl border space-y-4 ${cardSurface}`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold font-poppins flex items-center gap-2">
                <i className="fas fa-comments text-emerald-500" />
                <span>Community Quality Pulse</span>
              </h2>
              <button
                type="button"
                onClick={() => navigate('/feedback')}
                className="text-xs font-bold text-[#E11D48] hover:underline cursor-pointer"
              >
                Feedback Hub →
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
              {[
                ['Overall', fb.total_responses ? `${fb.avg_rating}/5` : '--'],
                ['Usability', fb.total_responses ? `${fb.avg_usability}/5` : '--'],
                ['Positive', `${fb.positive_share_pct ?? 0}%`],
              ].map(([lbl, val]) => (
                <div key={lbl} className={`p-3 rounded-xl border ${subtleCard}`}>
                  <div className={`text-[10px] font-bold uppercase ${mutedText}`}>{lbl}</div>
                  <div className="text-lg font-extrabold tabular-nums mt-0.5">{val}</div>
                </div>
              ))}
            </div>

            {Array.isArray(fb.rating_distribution) && fb.rating_distribution.length > 0 && (
              <div className="space-y-2">
                {fb.rating_distribution.map((row) => (
                  <div key={row.rating} className="space-y-1 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span>{row.rating} / 5 Stars</span>
                      <span className={`tabular-nums ${mutedText}`}>{row.count} ({row.pct}%)</span>
                    </div>
                    <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-[#120910]' : 'bg-pink-100'}`}>
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${row.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {Array.isArray(fb.module_mentions) && fb.module_mentions.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="text-xs font-extrabold">Top Mentioned Modules</div>
                <div className="flex flex-wrap gap-1.5">
                  {fb.module_mentions.map((m) => (
                    <span key={m.topic} className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${subtleCard}`}>
                      {m.topic} ({m.count})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 4: LIVE SYSTEM HEALTH & API ENDPOINT PROBE
          ======================================================== */}
      {activeTab === 'health' && (
        <div className="space-y-5 animate-fade-in">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className={`p-6 rounded-3xl border space-y-4 ${cardSurface}`}>
              <h2 className="text-base sm:text-lg font-extrabold font-poppins flex items-center gap-2">
                <i className="fas fa-microchip text-[#E11D48]" />
                <span>Installed Backend Runtime &amp; Libraries</span>
              </h2>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {[
                  ['Database Engine', healthData?.database_vendor?.toUpperCase() || '--', healthData?.database_ok !== false],
                  ['Gemini AI Key', healthData?.gemini_configured ? 'Configured' : 'Fallback Mode', true],
                  ...Object.values(healthData?.libraries || {}).map((lib) => [
                    lib.label,
                    lib.installed ? 'Installed' : 'Not Installed',
                    lib.installed,
                  ]),
                ].map(([label, stateText, ok]) => (
                  <div key={label} className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${subtleCard}`}>
                    <span className="font-semibold truncate">{label}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${ok ? 'bg-emerald-500/20 text-emerald-500' : 'bg-rose-500/20 text-rose-500'}`}>
                      {stateText}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className={`p-6 rounded-3xl border space-y-4 ${cardSurface}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-extrabold font-poppins flex items-center gap-2">
                  <i className="fas fa-bolt text-amber-500" />
                  <span>Live API Latency Probe</span>
                </h2>
                <button
                  type="button"
                  onClick={runLiveEndpointSweep}
                  disabled={probing}
                  className="px-3.5 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <i className={`fas ${probing ? 'fa-spinner fa-spin' : 'fa-play'}`} />
                  <span>{probing ? 'Probing...' : 'Ping All Live APIs'}</span>
                </button>
              </div>

              <div className="space-y-2 text-xs">
                {probeResults.map((p) => (
                  <div key={p.endpoint} className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${subtleCard}`}>
                    <div className="min-w-0">
                      <div className="font-bold">{p.label}</div>
                      <div className={`font-mono text-[11px] truncate ${mutedText}`}>{p.endpoint}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold tabular-nums">{p.ms} ms</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-black ${p.ok ? 'bg-emerald-600 text-white' : 'bg-[#E11D48] text-white'}`}>
                        {p.statusLabel}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {researchEndpoints.length > 0 && (
            <div className={`p-6 rounded-3xl border space-y-3 ${cardSurface}`}>
              <h3 className="text-base font-extrabold font-poppins flex items-center gap-2">
                <i className="fas fa-code-branch text-emerald-500" />
                <span>Core Intelligence &amp; ML Endpoint Registry</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                {researchEndpoints.map((ep) => (
                  <div key={`${ep.method}-${ep.path}`} className={`p-3 rounded-xl border space-y-1 ${subtleCard}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-extrabold text-[#E11D48]">{ep.method} {ep.path}</span>
                      <span className={`text-[10px] font-mono ${mutedText}`}>{ep.module}</span>
                    </div>
                    <p className={mutedText}>{ep.purpose}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quick Navigation Strip */}
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Button onClick={() => navigate('/analyzer')} className="px-6 py-3">
          <i className="fas fa-magnifying-glass-chart" />
          <span>Analyze Your Resume</span>
        </Button>
        <Button variant="action" onClick={() => navigate('/builder')} className="px-6 py-3">
          <i className="fas fa-file-pen" />
          <span>Build ATS Resume</span>
        </Button>
        <Button variant="secondary" onClick={() => navigate('/dashboard')} className="px-6 py-3">
          <i className="fas fa-table-columns" />
          <span>Open Dashboard</span>
        </Button>
        <Button variant="secondary" onClick={() => navigate('/jobs')} className="px-6 py-3">
          <i className="fas fa-briefcase" />
          <span>Explore Job Search</span>
        </Button>
      </div>
    </div>
  );
}
