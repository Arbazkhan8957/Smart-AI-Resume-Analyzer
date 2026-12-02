import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Plotly from 'plotly.js-dist-min';
import createPlotlyComponent from 'react-plotly.js/factory';
import { apiClient, get, post, getBlob, endpoints } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import DarkDropdown from '../components/ui/DarkDropdown';
import EmptyState from '../components/ui/EmptyState';
import JobApplicationTracker from '../components/jobs/JobApplicationTracker';

const Plot = createPlotlyComponent(Plotly);

const PERIOD_KEYS = ['Today', 'This Week', 'This Month', 'All Time'];
const ATS_FILTER_OPTIONS = ['All Scores', 'High (75%+)', 'Medium (50-74%)', 'Needs Work (<50%)'];
const SOURCE_FILTER_OPTIONS = ['All Sources', 'Resume Builder', 'Analyzer Upload'];
const SORT_OPTIONS = ['Newest First', 'Highest ATS Score', 'Lowest ATS Score', 'Candidate (A-Z)'];

function formatDateTime(value) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function normalizeSkillList(skillsData) {
  if (!skillsData) return [];
  if (Array.isArray(skillsData)) {
    return [...new Set(skillsData.map((s) => String(s).trim()).filter(Boolean))];
  }
  if (typeof skillsData === 'object') {
    const out = [];
    Object.values(skillsData).forEach((val) => {
      if (Array.isArray(val)) out.push(...val.map((s) => String(s).trim()));
      else if (typeof val === 'string') out.push(...val.split(/[,•|\n]/).map((s) => s.trim()));
    });
    return [...new Set(out.filter(Boolean))];
  }
  if (typeof skillsData === 'string') {
    const trimmed = skillsData.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        return normalizeSkillList(JSON.parse(trimmed));
      } catch {
        // fallback split below
      }
    }
    return [...new Set(trimmed.split(/[,•|\n]/).map((s) => s.trim()).filter(Boolean))];
  }
  return [];
}

function safeJsonOrText(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        return [trimmed];
      }
    }
    return trimmed.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
  }
  if (typeof val === 'object') return [val];
  return [String(val)];
}

function hasPopulatedListField(val) {
  return safeJsonOrText(val).length > 0;
}

function buildResumeSummaryText(row) {
  const skills = normalizeSkillList(row.skills).join(', ');
  const expText = safeJsonOrText(row.experience)
    .map((e) => (typeof e === 'object' ? [e.position, e.company, e.description, ...(Array.isArray(e.responsibilities) ? e.responsibilities : [])].filter(Boolean).join(' ') : String(e)))
    .join('. ');
  return [row.target_role, row.summary, expText, skills].filter(Boolean).join('. ');
}

function formatPctMetric(val) {
  if (val === null || val === undefined) return '—';
  const num = Number(val);
  const pct = num <= 1 ? num * 100 : num;
  return `${pct.toFixed(1)}%`;
}

function getScoreBadgeClasses(score, isDark) {
  const numeric = Number(score) || 0;
  if (numeric >= 75) {
    return isDark
      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
      : 'bg-emerald-50 border-emerald-200 text-emerald-800';
  }
  if (numeric >= 55) {
    return isDark
      ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
      : 'bg-rose-50 border-rose-200 text-[#BE185D]';
  }
  return isDark
    ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
    : 'bg-amber-50 border-amber-200 text-amber-800';
}

function getScoreBarColor(score) {
  const n = Number(score) || 0;
  if (n >= 75) return '#059669';
  if (n >= 55) return '#E11D48';
  return '#D97706';
}

function ReadinessRing({ score, isDark, label = 'Avg ATS' }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clamped / 100);
  const strokeColor = clamped >= 75 ? '#059669' : clamped >= 55 ? '#E11D48' : '#D97706';

  return (
    <div
      className={`px-4 py-3 rounded-2xl border flex items-center gap-3.5 shrink-0 ${
        isDark ? 'bg-[#120910]/90 border-rose-900/45' : 'bg-[#FFF5F7] border-rose-200'
      }`}
    >
      <div className="relative w-20 h-20 flex items-center justify-center">
        <svg className="w-20 h-20 -rotate-90" viewBox="0 0 84 84" aria-hidden="true">
          <circle
            cx="42"
            cy="42"
            r={radius}
            fill="none"
            stroke={isDark ? '#1E293B' : '#FFE4E6'}
            strokeWidth="7"
          />
          <circle
            cx="42"
            cy="42"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            style={{ transition: 'stroke-dashoffset 0.5s ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-sm font-black tabular-nums">{clamped.toFixed(0)}%</span>
        </div>
      </div>
      <div className="space-y-0.5">
        <div className={`text-[10px] font-extrabold uppercase tracking-wider ${isDark ? 'text-rose-200/85' : 'text-[#7A4B60]'}`}>
          {label}
        </div>
        <div className="text-xs font-extrabold">
          {clamped >= 75 ? 'Interview Ready' : clamped >= 50 ? 'Optimization Track' : 'Needs Calibration'}
        </div>
        <div className={`text-[11px] font-medium ${isDark ? 'text-rose-100/85' : 'text-[#5E3A4A]'}`}>
          Target benchmark: 75%+
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { isAdmin, userEmail, openDjangoAdmin } = useAuth();
  const { isDark } = useTheme();
  const { showSuccess, showError, showInfo } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [overview, setOverview] = useState(null);
  const [filters, setFilters] = useState({ roles: [], categories: [] });
  const [resumes, setResumes] = useState([]);

  // Interactive Filters & Sorting
  const [activePeriod, setActivePeriod] = useState('All Time');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [atsFilter, setAtsFilter] = useState('All Scores');
  const [sourceFilter, setSourceFilter] = useState('All Sources');
  const [sortBy, setSortBy] = useState('Newest First');

  // Compare, Inspect & Mutations
  const [compareIds, setCompareIds] = useState([]);
  const [serverCompare, setServerCompare] = useState(null);
  const [inspectedResume, setInspectedResume] = useState(null);
  const [inspectLoadingId, setInspectLoadingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmFeedbackDeleteId, setConfirmFeedbackDeleteId] = useState(null);
  const [confirmResetAi, setConfirmResetAi] = useState(false);
  const [resettingAi, setResettingAi] = useState(false);
  const [exportingFmt, setExportingFmt] = useState(null);
  const [exportingLogs, setExportingLogs] = useState(false);

  // Live Cross-Page FL Neural Classifier, Structural Profile Score & Role Matcher
  const [matchResumeId, setMatchResumeId] = useState('');
  const [roleMatches, setRoleMatches] = useState([]);
  const [flPrediction, setFlPrediction] = useState(null);
  const [profileEval, setProfileEval] = useState(null);
  const [matchLoading, setMatchLoading] = useState(false);

  const fetchDashboardData = useCallback(async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true);
    else setLoading(true);

    try {
      const settled = await Promise.allSettled([
        get(endpoints.dashboardOverview),
        get(endpoints.dashboardFilters),
        get(endpoints.dashboardResumes),
      ]);
      const [overviewRes, filtersRes, resumesRes] = settled;

      if (overviewRes.status === 'fulfilled' && overviewRes.value) {
        setOverview(overviewRes.value);
      }
      if (filtersRes.status === 'fulfilled' && filtersRes.value) {
        setFilters({
          roles: filtersRes.value.roles || [],
          categories: filtersRes.value.categories || [],
        });
      }
      if (resumesRes.status === 'fulfilled' && resumesRes.value) {
        const list = resumesRes.value.resumes || resumesRes.value.results || [];
        setResumes(list);
        setMatchResumeId((prev) => {
          if (prev && list.some((r) => String(r.id) === String(prev))) return prev;
          return list[0]?.id ? String(list[0].id) : '';
        });
      }
    } catch (err) {
      showError(err?.message || 'Unable to synchronize platform dashboard telemetry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showError]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Live FL Neural Classification + Structural Profile Score + Cosine Job Match on Selected Resume
  const runLiveIntelligenceBridge = useCallback(
    async (targetId) => {
      const targetRow = resumes.find((r) => String(r.id) === String(targetId));
      if (!targetRow) {
        setRoleMatches([]);
        setFlPrediction(null);
        setProfileEval(null);
        return;
      }

      const combinedText = buildResumeSummaryText(targetRow) || `${targetRow.name || 'Candidate'} ${targetRow.target_role || ''}`;
      setMatchLoading(true);
      try {
        const settled = await Promise.allSettled([
          get(`${endpoints.jobsRecommend}?resume_id=${encodeURIComponent(targetId)}`),
          post(endpoints.flPredict, { resume_text: combinedText, top_k: 4 }),
          post(endpoints.profileScore, { resume_text: combinedText }),
        ]);

        const [recRes, flRes, profRes] = settled;
        setRoleMatches(recRes.status === 'fulfilled' ? recRes.value?.recommendations || [] : []);
        setFlPrediction(flRes.status === 'fulfilled' ? flRes.value : null);
        setProfileEval(profRes.status === 'fulfilled' ? profRes.value : null);
      } finally {
        setMatchLoading(false);
      }
    },
    [resumes]
  );

  useEffect(() => {
    if (activeTab === 'fl_engine' && matchResumeId) {
      runLiveIntelligenceBridge(matchResumeId);
    }
  }, [activeTab, matchResumeId, runLiveIntelligenceBridge]);

  const handleInspectResume = async (row) => {
    if (inspectedResume?.id === row.id) {
      setInspectedResume(null);
      return;
    }
    setInspectLoadingId(row.id);
    try {
      const res = await apiClient(API_ENDPOINTS.DASHBOARD_RESUME_DETAIL(row.id));
      if (res?.resume) {
        const analysis = res.resume.analysis || {};
        setInspectedResume({
          ...row,
          ...res.resume,
          ats_score: analysis.ats_score ?? row.ats_score ?? 0,
          keyword_match_score: analysis.keyword_match_score ?? row.keyword_match_score ?? 0,
          format_score: analysis.format_score ?? row.format_score ?? 0,
          section_score: analysis.section_score ?? row.section_score ?? 0,
          missing_skills: analysis.missing_skills ?? row.missing_skills ?? '',
          recommendations: analysis.recommendations ?? row.recommendations ?? '',
        });
      } else {
        setInspectedResume(row);
      }
    } catch {
      setInspectedResume(row);
    } finally {
      setInspectLoadingId(null);
    }
  };

  const toggleCompareResume = (id) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleDownloadSingleRecord = (row) => {
    const blob = new Blob([JSON.stringify(row, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resume_${row.id}_audit.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
    showSuccess(`Downloaded Resume #${row.id} audit JSON.`);
  };

  const handleDeleteResume = async (id) => {
    setDeletingId(id);
    try {
      await apiClient(API_ENDPOINTS.DASHBOARD_RESUME_DETAIL(id), { method: 'DELETE' });
      setResumes((prev) => prev.filter((item) => item.id !== id));
      setCompareIds((prev) => prev.filter((x) => x !== id));
      if (inspectedResume?.id === id) setInspectedResume(null);
      setConfirmDeleteId(null);
      showSuccess(`Resume #${id} deleted cleanly.`);
      fetchDashboardData({ silent: true });
    } catch (err) {
      showError(err?.message || `Failed to delete resume #${id}.`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteFeedback = async (id) => {
    try {
      await apiClient(API_ENDPOINTS.DASHBOARD_FEEDBACK_DETAIL(id), { method: 'DELETE' });
      setConfirmFeedbackDeleteId(null);
      showSuccess(`Feedback #${id} removed.`);
      fetchDashboardData({ silent: true });
    } catch (err) {
      showError(err?.message || `Failed to delete feedback #${id}.`);
    }
  };

  const handleResetAIStats = async () => {
    setResettingAi(true);
    try {
      await post(endpoints.aiStatsReset, {});
      setConfirmResetAi(false);
      showSuccess('AI Analyzer telemetry reset.');
      fetchDashboardData({ silent: true });
    } catch (err) {
      showError(err?.message || 'Unable to reset AI statistics.');
    } finally {
      setResettingAi(false);
    }
  };

  const handleExportResumes = async (fmt) => {
    setExportingFmt(fmt);
    try {
      const params = new URLSearchParams({ format: fmt });
      if (selectedRole && selectedRole !== 'All') params.append('role', selectedRole);
      if (selectedCategory && selectedCategory !== 'All') params.append('category', selectedCategory);
      const blob = await getBlob(`${endpoints.dashboardExport}?${params.toString()}`);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `resume_submissions_${new Date().toISOString().slice(0, 10)}.${fmt}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showSuccess(`Exported submissions as ${fmt.toUpperCase()}.`);
    } catch (err) {
      showError(err?.message || `Export failed for ${fmt.toUpperCase()}.`);
    } finally {
      setExportingFmt(null);
    }
  };

  const handleExportAdminLogs = async () => {
    setExportingLogs(true);
    try {
      const blob = await getBlob(endpoints.adminLogsExport);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `admin_activity_logs_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showSuccess('Exported Admin Activity Logs (.xlsx).');
    } catch (err) {
      showError(err?.message || 'Unable to export Admin Activity Logs.');
    } finally {
      setExportingLogs(false);
    }
  };

  const resetSubmissionFilters = () => {
    setSearchQuery('');
    setSelectedRole('All');
    setSelectedCategory('All');
    setAtsFilter('All Scores');
    setSourceFilter('All Sources');
    setSortBy('Newest First');
  };

  const activeFilterCount = [
    searchQuery.trim() !== '',
    selectedRole !== 'All',
    selectedCategory !== 'All',
    atsFilter !== 'All Scores',
    sourceFilter !== 'All Sources',
    sortBy !== 'Newest First',
  ].filter(Boolean).length;

  const filteredResumes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = resumes.filter((item) => {
      if (selectedRole !== 'All' && (item.target_role || '') !== selectedRole) return false;
      if (selectedCategory !== 'All' && (item.target_category || '') !== selectedCategory) return false;
      const itemSource = item.source || ((item.template || '').trim() ? 'Resume Builder' : 'Analyzer Upload');
      if (sourceFilter !== 'All Sources' && itemSource !== sourceFilter) return false;

      const score = Number(item.ats_score || 0);
      if (atsFilter === 'High (75%+)' && score < 75) return false;
      if (atsFilter === 'Medium (50-74%)' && (score < 50 || score >= 75)) return false;
      if (atsFilter === 'Needs Work (<50%)' && score >= 50) return false;

      if (!q) return true;
      return [`#${item.id}`, item.name, item.email, item.target_role, item.target_category, item.template, itemSource]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    const sorted = [...list];
    if (sortBy === 'Highest ATS Score') {
      sorted.sort((a, b) => Number(b.ats_score || 0) - Number(a.ats_score || 0));
    } else if (sortBy === 'Lowest ATS Score') {
      sorted.sort((a, b) => Number(a.ats_score || 0) - Number(b.ats_score || 0));
    } else if (sortBy === 'Candidate (A-Z)') {
      sorted.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    } else {
      sorted.sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
    }
    return sorted;
  }, [resumes, searchQuery, selectedRole, selectedCategory, atsFilter, sourceFilter, sortBy]);

  const comparePair = useMemo(() => {
    if (compareIds.length !== 2) return null;
    const first = resumes.find((r) => r.id === compareIds[0]);
    const second = resumes.find((r) => r.id === compareIds[1]);
    if (!first || !second) return null;
    const skillsA = normalizeSkillList(first.skills);
    const skillsB = normalizeSkillList(second.skills);
    const setA = new Set(skillsA.map((s) => s.toLowerCase()));
    const setB = new Set(skillsB.map((s) => s.toLowerCase()));
    return {
      a: first,
      b: second,
      atsDelta: Number(second.ats_score || 0) - Number(first.ats_score || 0),
      kwDelta: Number(second.keyword_match_score || 0) - Number(first.keyword_match_score || 0),
      addedSkills: skillsB.filter((s) => !setA.has(s.toLowerCase())),
      sharedSkills: skillsB.filter((s) => setA.has(s.toLowerCase())),
      removedSkills: skillsA.filter((s) => !setB.has(s.toLowerCase())),
    };
  }, [compareIds, resumes]);

  useEffect(() => {
    if (compareIds.length !== 2) {
      setServerCompare(null);
      return;
    }
    let active = true;
    apiClient(`${API_ENDPOINTS.DASHBOARD_RESUMES_COMPARE}?base_id=${compareIds[0]}&target_id=${compareIds[1]}`)
      .then((res) => {
        if (active && res?.diff) setServerCompare(res);
      })
      .catch(() => {
        if (active) setServerCompare(null);
      });
    return () => {
      active = false;
    };
  }, [compareIds]);

  const metrics = overview?.metrics || null;
  const charts = overview?.charts || null;
  const insights = overview?.insights || [];
  const aiStats = overview?.ai_stats || null;
  const flSummary = overview?.fl_summary || null;
  const readinessSummary = overview?.readiness_summary || null;
  const feedbackSummary = overview?.feedback_summary || null;
  const catalog = overview?.platform_catalog || null;
  const adminSummary = overview?.admin_summary || null;

  // Dynamic Portfolio Completeness + Action Roadmap derived strictly from live DB rows
  const readinessDiagnostics = useMemo(() => {
    const total = resumes.length;
    const pct = (count) => (total > 0 ? Math.round((count / total) * 100) : 0);
    const withSummary = resumes.filter((r) => String(r.summary || '').trim().length > 25).length;
    const withExperience = resumes.filter((r) => hasPopulatedListField(r.experience)).length;
    const withProjects = resumes.filter((r) => hasPopulatedListField(r.projects)).length;
    const withProfiles = resumes.filter((r) => Boolean((r.github || '').trim() || (r.linkedin || '').trim())).length;
    const highScoring = resumes.filter((r) => Number(r.ats_score || 0) >= 75).length;

    const checks = [
      { label: 'Summary Coverage', value: pct(withSummary), color: '#E11D48' },
      { label: 'Work Experience Structured', value: pct(withExperience), color: '#059669' },
      { label: 'Project Portfolio Included', value: pct(withProjects), color: '#D97706' },
      { label: 'LinkedIn / GitHub Links', value: pct(withProfiles), color: '#BE185D' },
      { label: '75%+ ATS Pass Share', value: pct(highScoring), color: '#059669' },
    ];

    const actions = [];
    if (total === 0) {
      actions.push({
        label: 'Build or upload your first resume to activate live ATS benchmarking',
        cta: 'Open Builder',
        onClick: () => navigate('/builder'),
      });
    } else {
      const missingProfiles = total - withProfiles;
      if (missingProfiles > 0) {
        actions.push({
          label: `${missingProfiles} resume(s) lack GitHub or LinkedIn URLs — clone into Builder to boost contact completeness`,
          cta: 'View Resumes',
          onClick: () => setActiveTab('submissions'),
        });
      }
      const lowScoreRow = resumes.find((r) => Number(r.ats_score || 0) < 75);
      if (lowScoreRow) {
        actions.push({
          label: `Resume #${lowScoreRow.id} (${lowScoreRow.name}) is at ${Number(lowScoreRow.ats_score || 0).toFixed(0)}% ATS — target missing keywords`,
          cta: 'Clone to Builder',
          onClick: () => navigate('/builder', { state: { cloneResume: lowScoreRow } }),
        });
      }
    }
    const topGap = charts?.top_missing_skills?.[0];
    if (topGap) {
      actions.push({
        label: `Most frequent skill gap is "${topGap.skill}" (${topGap.count} resumes) — practice interactive problems now`,
        cta: 'Practice in Coding Lab',
        onClick: () => navigate('/coding-lab', { state: { missingSkills: [topGap.skill] } }),
      });
    }
    if ((aiStats?.total_analyses ?? 0) === 0) {
      actions.push({
        label: 'No AI Semantic scans recorded yet — run an AI review for STAR bullet feedback',
        cta: 'Open AI Analyzer',
        onClick: () => navigate('/analyzer'),
      });
    }

    return { checks, actions: actions.slice(0, 4) };
  }, [resumes, charts, aiStats, navigate]);

  // Explicit Light & Dark Palette Classes
  const cardBase = isDark
    ? 'bg-[#170D14]/95 border-rose-900/45 text-white surface-card surface-hover'
    : 'bg-white/95 border-rose-200/85 text-[#2E0F1D] surface-card surface-hover';
  const subtleBox = isDark
    ? 'bg-[#120910]/85 border-rose-900/45 text-rose-100'
    : 'bg-[#FFF8FA] border-rose-200/80 text-[#2E0F1D]';
  const mutedStyle = isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]';
  const headingStyle = `text-base sm:text-lg font-extrabold font-poppins flex items-center gap-2 ${
    isDark ? 'text-white' : 'text-[#2E0F1D]'
  }`;

  const plotlyFontColor = isDark ? '#E2E8F0' : '#2E0F1D';
  const plotlyGridColor = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(225,29,72,0.10)';
  const plotlyBaseLayout = useMemo(
    () => ({
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      font: { family: 'Poppins, Inter, sans-serif', color: plotlyFontColor, size: 11 },
      margin: { t: 20, r: 16, b: 36, l: 42 },
      autosize: true,
    }),
    [plotlyFontColor]
  );

  const periodStats = metrics?.periods?.[activePeriod] || null;
  const totalSkillCount = (charts?.skill_distribution?.counts || []).reduce((acc, n) => acc + Number(n || 0), 0);
  const totalWeeklyCount = (charts?.weekly_trend?.counts || []).reduce((acc, n) => acc + Number(n || 0), 0);
  const templateCount = (charts?.template_breakdown || []).length;
  const jobCatCount = (charts?.job_category_success?.categories || []).length;
  const totalAiScans = aiStats?.total_analyses ?? 0;
  const totalFeedback = feedbackSummary?.total_responses ?? 0;
  const flRunsList = flSummary?.recent_runs || [];
  const maxMissingCount = Math.max(1, ...(charts?.top_missing_skills || []).map((x) => Number(x.count || 0)));

  const workspaceTabs = useMemo(() => {
    const base = [
      { id: 'overview', label: 'Unified Overview', icon: 'fas fa-compass' },
      { id: 'submissions', label: `Submissions (${resumes.length})`, icon: 'fas fa-database' },
      { id: 'ai_analytics', label: `AI Analyzer (${totalAiScans})`, icon: 'fas fa-wand-magic-sparkles' },
      { id: 'fl_engine', label: `SkillMatch-FL & Jobs (${flSummary?.total_runs ?? 0})`, icon: 'fas fa-network-wired' },
      { id: 'feedback_market', label: `Feedback & Market (${totalFeedback})`, icon: 'fas fa-comments' },
    ];
    if (isAdmin) {
      base.push({
        id: 'admin_control',
        label: `Admin & Users (${adminSummary?.total_users ?? 0})`,
        icon: 'fas fa-user-shield',
      });
    }
    return base;
  }, [resumes.length, totalAiScans, flSummary?.total_runs, totalFeedback, isAdmin, adminSummary?.total_users]);

  const totalPracticeItems =
    (catalog?.coding_mcqs ?? 0) +
    (catalog?.coding_sandboxes ?? 0) +
    (catalog?.coding_drills ?? 0) +
    (catalog?.interview_questions ?? 0);

  const topKpiCards = [
    {
      label: isAdmin ? 'Platform Resumes' : 'My Resumes',
      value: metrics?.total_resumes ?? 0,
      sub: `Builder: ${metrics?.builder_count ?? 0} • Upload: ${metrics?.analyzer_count ?? 0}`,
      badge: metrics?.trends?.resumes?.value || '0.0%',
      icon: 'fa-file-invoice',
      accent: '#E11D48',
      bar: 'from-[#E11D48] to-pink-500',
      onClick: () => setActiveTab('submissions'),
    },
    {
      label: 'Avg ATS Readiness',
      value: `${Number(metrics?.avg_ats_score || 0).toFixed(1)}%`,
      sub: `Pass Rate (75%+): ${Number(metrics?.success_rate || 0).toFixed(1)}%`,
      badge: metrics?.trends?.ats?.value || '0.0%',
      icon: 'fa-shield-halved',
      accent: '#059669',
      bar: 'from-emerald-500 to-teal-500',
      onClick: () => setActiveTab('overview'),
    },
    {
      label: 'AI Analyzer Scans',
      value: totalAiScans,
      sub: `Avg Score: ${Number(aiStats?.average_score || 0).toFixed(1)} / 100`,
      badge: `${aiStats?.model_usage?.length || 0} model(s)`,
      icon: 'fa-wand-magic-sparkles',
      accent: '#BE185D',
      bar: 'from-rose-500 to-[#BE185D]',
      onClick: () => setActiveTab('ai_analytics'),
    },
    {
      label: 'SkillMatch-FL Best Acc',
      value: `${Number(flSummary?.best_accuracy || 0).toFixed(1)}%`,
      sub: `${flSummary?.completed_runs ?? 0} runs • ε=${flSummary?.min_epsilon ?? '--'}`,
      badge: `${flSummary?.total_runs ?? 0} total`,
      icon: 'fa-network-wired',
      accent: '#059669',
      bar: 'from-emerald-500 to-emerald-700',
      onClick: () => setActiveTab('fl_engine'),
    },
    {
      label: 'Community Feedback',
      value: `${Number(feedbackSummary?.avg_rating || 0).toFixed(1)} / 5`,
      sub: `UX: ${Number(feedbackSummary?.avg_usability || 0).toFixed(1)} • Sat: ${Number(feedbackSummary?.avg_satisfaction || 0).toFixed(1)}`,
      badge: `${totalFeedback} reviews`,
      icon: 'fa-star-half-stroke',
      accent: '#D97706',
      bar: 'from-amber-500 to-orange-500',
      onClick: () => setActiveTab('feedback_market'),
    },
    {
      label: 'Live Career Suite',
      value: catalog?.target_roles ?? 0,
      sub: `${totalPracticeItems} practice items • ${catalog?.job_portals ?? 0} portals`,
      badge: `${catalog?.role_categories ?? 0} sectors`,
      icon: 'fa-layer-group',
      accent: '#E11D48',
      bar: 'from-[#E11D48] to-amber-500',
      onClick: () => navigate('/coding-lab'),
    },
  ];

  const modulePortalCards = [
    {
      title: 'AI Resume Analyzer',
      route: '/analyzer',
      icon: 'fa-wand-magic-sparkles',
      metric: `${totalAiScans} AI Scans`,
      detail: `Avg ${Number(aiStats?.average_score || 0).toFixed(1)}/100 semantic score`,
      cta: 'Open AI Scanner',
    },
    {
      title: 'Standard ATS Scanner',
      route: '/analyzer?tab=standard',
      icon: 'fa-file-waveform',
      metric: `${metrics?.analyzer_count ?? 0} Uploads`,
      detail: `${catalog?.target_roles ?? 0} live job role benchmarks`,
      cta: 'Run ATS Check',
    },
    {
      title: 'ATS Resume Builder',
      route: '/builder',
      icon: 'fa-file-signature',
      metric: `${metrics?.builder_count ?? 0} Created`,
      detail: 'Single-column ATS PDF & DOCX export',
      cta: 'Build Resume',
    },
    {
      title: 'SkillMatch-FL Lab',
      route: '/fl-lab',
      icon: 'fa-network-wired',
      metric: `${flSummary?.total_runs ?? 0} FL Runs`,
      detail: `Best ${Number(flSummary?.best_accuracy || 0).toFixed(1)}% acc • F1 ${Number(flSummary?.best_macro_f1 || 0).toFixed(1)}%`,
      cta: 'Open FL Studio',
    },
    {
      title: 'Coding Lab',
      route: '/coding-lab',
      icon: 'fa-code',
      metric: `${(catalog?.coding_mcqs ?? 0) + (catalog?.coding_sandboxes ?? 0)} Challenges`,
      detail: `${catalog?.coding_drills ?? 0} debug/Big-O drills & ${catalog?.coding_blueprints ?? 0} blueprints`,
      cta: 'Practice Coding',
    },
    {
      title: 'Interview Ready Lab',
      route: '/interview-lab',
      icon: 'fa-headset',
      metric: `${catalog?.interview_questions ?? 0} Prompts`,
      detail: 'STAR evaluator & live mock interview chat',
      cta: 'Start Interview',
    },
    {
      title: 'Job Search & Companies',
      route: '/jobs',
      icon: 'fa-briefcase',
      metric: `${catalog?.featured_companies ?? 0} Companies`,
      detail: `${catalog?.job_portals ?? 0} live integrated job portals`,
      cta: 'Explore Jobs',
    },
    {
      title: 'Feedback & Diagnostics',
      route: '/feedback',
      icon: 'fa-comments',
      metric: `${Number(feedbackSummary?.avg_rating || 0).toFixed(1)} / 5 Rating`,
      detail: `${totalFeedback} community evaluations logged`,
      cta: 'Submit Feedback',
    },
  ];

  const selectedMatchResume = resumes.find((r) => String(r.id) === String(matchResumeId)) || resumes[0] || null;

  if (loading && !overview) {
    return (
      <div className={`p-10 rounded-2xl border text-center space-y-3 ${cardBase}`}>
        <div className="w-11 h-11 border-4 border-rose-200 border-t-[#E11D48] rounded-full animate-spin mx-auto" />
        <p className={`text-sm font-semibold ${mutedStyle}`}>
          Aggregating live cross-page telemetry &amp; database metrics...
        </p>
      </div>
    );
  }

  return (
    <div className="relative space-y-6">
      {/* Subtle Ambient SaaS Glow */}
      <div
        className={`absolute -top-16 -left-16 w-80 h-80 rounded-full blur-3xl pointer-events-none -z-10 ${
          isDark ? 'bg-rose-950/25' : 'bg-rose-200/35'
        }`}
      />
      <div
        className={`absolute top-28 -right-12 w-72 h-72 rounded-full blur-3xl pointer-events-none -z-10 ${
          isDark ? 'bg-emerald-950/20' : 'bg-emerald-100/45'
        }`}
      />

      {/* Unified Command Center Header */}
      <header className={`p-5 sm:p-6 rounded-2xl border space-y-5 ${cardBase}`}>
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="space-y-2 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-2 text-xs font-extrabold px-3 py-1 rounded-full border ${
                  isAdmin
                    ? isDark
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : isDark
                    ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                    : 'bg-rose-50 border-rose-200 text-[#BE185D]'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                {isAdmin ? 'Unified Admin Command Center' : 'Unified Personal Workspace Hub'}
              </span>
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${subtleBox}`}>
                {userEmail || 'Authenticated'}
              </span>
              {overview?.generated_at && (
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${subtleBox}`}>
                  Synced: {formatDateTime(overview.generated_at)}
                </span>
              )}
            </div>

            <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight font-poppins ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
              Platform Command &amp; Cross-Page Analytics
            </h1>
            <p className={`text-xs sm:text-sm max-w-3xl leading-relaxed ${mutedStyle}`}>
              {isAdmin
                ? 'Unified telemetry across Resume Builder, AI & Standard Analyzers, SkillMatch-FL models, Coding & Interview Labs, Job Portals, Feedback Inbox, User accounts, and Django Admin.'
                : 'Track built & scanned resumes, run side-by-side ATS comparisons, invoke live SkillMatch-FL role predictions, and launch tailored Coding or Interview drills.'}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={refreshing}
                onClick={() => fetchDashboardData({ silent: true })}
                className={`min-h-[38px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer interactive-pill surface-card ${
                  isDark
                    ? 'bg-[#120910] border-rose-900/45 text-slate-200 hover:border-rose-500/50'
                    : 'bg-[#FFF5F7] border-rose-200 text-[#BE185D] hover:bg-white'
                }`}
              >
                <i className={`fas fa-arrows-rotate ${refreshing ? 'fa-spin' : ''}`} />
                <span>{refreshing ? 'Syncing...' : 'Refresh All'}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/analyzer')}
                className={`min-h-[38px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer interactive-pill surface-card ${
                  isDark
                    ? 'bg-[#120910] border-rose-900/45 text-rose-300 hover:border-rose-500/50'
                    : 'bg-rose-50 border-rose-200 text-[#BE185D] hover:bg-white'
                }`}
              >
                <i className="fas fa-file-waveform" />
                <span>Analyze Resume</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/builder')}
                className="interactive-lift min-h-[38px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#E11D48] to-[#BE185D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-md shadow-rose-500/20"
              >
                <i className="fas fa-file-signature" />
                <span>Resume Builder</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={openDjangoAdmin}
                  className="interactive-lift min-h-[38px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-md shadow-emerald-600/20"
                >
                  <i className="fas fa-arrow-up-right-from-square" />
                  <span>Django Admin</span>
                </button>
              )}
            </div>
          </div>

          <ReadinessRing
            score={metrics?.avg_ats_score ?? 0}
            isDark={isDark}
            label={isAdmin ? 'Platform ATS' : 'Account ATS'}
          />
        </div>

        {/* Workspace Tab Navigation Strip */}
        <nav
          className={`p-1.5 rounded-xl border flex items-center gap-1.5 overflow-x-auto ${subtleBox}`}
          aria-label="Dashboard Workspaces"
        >
          {workspaceTabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap interactive-pill ${
                  active
                    ? 'bg-gradient-to-r from-[#E11D48] to-[#BE185D] text-white shadow-sm shadow-rose-500/20'
                    : isDark
                    ? 'text-slate-300 hover:bg-[#21121C] hover:text-white'
                    : 'text-[#5E3A4A] hover:bg-white hover:text-[#2E0F1D]'
                }`}
              >
                <i className={tab.icon} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {!isAdmin && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex flex-wrap items-center justify-between gap-2 ${
            isDark
              ? 'bg-amber-950/25 border-amber-500/35 text-amber-200'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <i className="fas fa-circle-info text-amber-500" />
            <span>
              Your Resume &amp; AI Analytics KPIs are scoped dynamically to your own account submissions, merged with live platform-wide SkillMatch-FL benchmarks, Career Suite catalogs, and Job Market data.
            </span>
          </span>
          <button
            type="button"
            onClick={() => showInfo('Staff/Admin accounts unlock multi-user submissions, account directory, feedback inbox moderation, AI stats reset, and Admin Activity Logs.')}
            className="font-bold underline cursor-pointer"
          >
            Role Details
          </button>
        </div>
      )}

      {/* 6 Dynamic Cross-Page KPI Bento Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5 stagger-children">
        {topKpiCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.onClick}
            className={`group relative overflow-hidden text-left p-4 rounded-2xl border space-y-2.5 interactive-lift surface-hover cursor-pointer hover:border-[#E11D48]/60 ${cardBase}`}
          >
            <div className={`absolute top-0 inset-x-0 h-1 bg-gradient-to-r ${card.bar}`} />
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className={`text-[11px] font-bold uppercase tracking-wider leading-tight ${mutedStyle}`}>
                {card.label}
              </span>
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs shrink-0 transition-transform group-hover:scale-105 ${
                  isDark ? 'bg-slate-800 text-slate-200' : 'bg-rose-50 text-[#E11D48]'
                }`}
              >
                <i className={`fas ${card.icon}`} />
              </span>
            </div>
            <div className="text-2xl font-black tabular-nums font-poppins" style={{ color: card.accent }}>
              {card.value}
            </div>
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span className={`truncate font-medium ${mutedStyle}`} title={card.sub}>
                {card.sub}
              </span>
              <span
                className={`px-2 py-0.5 rounded-md font-bold shrink-0 ${
                  isDark ? 'bg-slate-800 text-slate-200' : 'bg-rose-50 text-[#BE185D]'
                }`}
              >
                {card.badge}
              </span>
            </div>
          </button>
        ))}
      </section>

      {/* ===================================================================== */}
      {/* TAB 1: UNIFIED OVERVIEW                                               */}
      {/* ===================================================================== */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Period Telemetry Bar */}
          {metrics?.periods && (
            <section className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${cardBase}`}>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`text-[11px] font-bold uppercase tracking-wider mr-1 ${mutedStyle}`}>
                  Submission Window:
                </span>
                {PERIOD_KEYS.map((periodKey) => (
                  <button
                    key={periodKey}
                    type="button"
                    onClick={() => setActivePeriod(periodKey)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer transition ${
                      activePeriod === periodKey
                        ? 'bg-[#E11D48] border-[#E11D48] text-white'
                        : isDark
                        ? 'bg-[#120910] border-rose-900/45 text-slate-300 hover:border-rose-900/55'
                        : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A] hover:bg-rose-100'
                    }`}
                  >
                    {periodKey}
                  </button>
                ))}
              </div>
              {periodStats && (
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                  <span>Resumes: <strong>{periodStats.total}</strong></span>
                  <span>Avg ATS: <strong className="text-[#E11D48]">{periodStats.ats_score}%</strong></span>
                  <span>Keywords: <strong>{periodStats.keyword_score}%</strong></span>
                  <span>High Scoring: <strong className="text-emerald-500">{periodStats.high_scoring}</strong></span>
                </div>
              )}
            </section>
          )}

          {/* Dynamic Portfolio Readiness + Personalized Action Roadmap */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className={`lg:col-span-6 p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
              <h2 className={headingStyle}>
                <i className="fas fa-list-check text-emerald-500" />
                <span>Portfolio Structural Health ({resumes.length} Resumes)</span>
              </h2>
              <div className="space-y-3">
                {readinessDiagnostics.checks.map((chk) => (
                  <div key={chk.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{chk.label}</span>
                      <span className="tabular-nums" style={{ color: chk.color }}>{chk.value}%</span>
                    </div>
                    <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-rose-100'}`}>
                      <div
                        className="h-full rounded-full transition-[width,transform,background-color,opacity] duration-300 ease-ui-out"
                        style={{ width: `${chk.value}%`, backgroundColor: chk.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={`lg:col-span-6 p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
              <h2 className={headingStyle}>
                <i className="fas fa-bolt text-[#E11D48]" />
                <span>Dynamic Next-Best Actions</span>
              </h2>
              {readinessDiagnostics.actions.length === 0 ? (
                <div className={`p-4 rounded-xl border text-xs font-semibold ${subtleBox}`}>
                  All active resumes include complete sections, profile links, AI scans, and strong ATS coverage.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {readinessDiagnostics.actions.map((act, idx) => (
                    <div
                      key={idx}
                      className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${subtleBox}`}
                    >
                      <span className="text-xs font-medium leading-relaxed">{act.label}</span>
                      <button
                        type="button"
                        onClick={act.onClick}
                        className="px-3 py-1.5 rounded-lg bg-[#E11D48] hover:bg-[#BE185D] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                      >
                        {act.cta}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Connected Pages & Live Module Health */}
          <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className={headingStyle}>
                  <i className="fas fa-sitemap text-[#E11D48]" />
                  <span>Connected Pages &amp; Live Module Health</span>
                </h2>
                <p className={`text-xs mt-0.5 ${mutedStyle}`}>
                  Direct access and live telemetry across every module in Smart Resume AI.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/about')}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${subtleBox}`}
              >
                Architecture &amp; About
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 stagger-children">
              {modulePortalCards.map((mod) => (
                <div
                  key={mod.title}
                  className={`p-4 rounded-xl border flex flex-col justify-between gap-3 transition hover:border-[#E11D48]/50 ${subtleBox}`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold">{mod.title}</span>
                      <i className={`fas ${mod.icon} text-[#E11D48] text-sm`} />
                    </div>
                    <div className="text-base font-black text-[#E11D48] tabular-nums">{mod.metric}</div>
                    <p className={`text-[11px] leading-snug ${mutedStyle}`}>{mod.detail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(mod.route)}
                    className={`w-full py-2 px-3 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                      isDark
                        ? 'bg-[#170D14] border-rose-900/55 text-slate-100 hover:border-[#E11D48]'
                        : 'bg-white border-rose-200 text-[#BE185D] hover:bg-rose-50'
                    }`}
                  >
                    <span>{mod.cta}</span>
                    <i className="fas fa-arrow-right text-[10px]" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Proportional Missing Skill Gap Heat-Bars */}
          {charts?.top_missing_skills?.length > 0 && (
            <section className={`p-5 sm:p-6 rounded-2xl border space-y-3.5 ${cardBase}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className={headingStyle}>
                  <i className="fas fa-fire text-amber-500" />
                  <span>Recurring Skill Gaps Across Submissions</span>
                </h2>
                <span className={`text-xs ${mutedStyle}`}>
                  Click any skill gap to practice targeted drills in Coding Lab
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {charts.top_missing_skills.map((item) => {
                  const pct = Math.round((Number(item.count || 0) / maxMissingCount) * 100);
                  return (
                    <button
                      key={item.skill}
                      type="button"
                      onClick={() =>
                        navigate('/coding-lab', {
                          state: {
                            targetRole: selectedMatchResume?.target_role || 'Full Stack Developer',
                            missingSkills: [item.skill],
                          },
                        })
                      }
                      className={`relative overflow-hidden p-3 rounded-xl border text-left cursor-pointer transition hover:border-amber-500 ${subtleBox}`}
                    >
                      <div
                        className="absolute inset-y-0 left-0 bg-amber-500/15 pointer-events-none"
                        style={{ width: `${pct}%` }}
                      />
                      <div className="relative flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold truncate">{item.skill}</span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[10px] font-black tabular-nums shrink-0">
                          {item.count}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Dynamic AI Platform Insights */}
          {insights.length > 0 && (
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {insights.map((ins) => (
                <div key={ins.key || ins.title} className={`p-4 sm:p-5 rounded-2xl border space-y-2 ${cardBase}`}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold font-poppins">{ins.title}</h3>
                    {ins.trend_value && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          ins.trend_direction === 'down'
                            ? isDark
                              ? 'bg-red-500/15 text-red-300'
                              : 'bg-red-50 text-red-700'
                            : isDark
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {ins.trend_value}
                      </span>
                    )}
                  </div>
                  <p className={`text-xs leading-relaxed ${mutedStyle}`}>{ins.description}</p>
                </div>
              ))}
            </section>
          )}

          {/* Live Career Readiness Index & Practice Activity Telemetry */}
          {readinessSummary && (
            <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className={headingStyle}>
                    <i className="fas fa-award text-emerald-500" />
                    <span>Unified Career Readiness &amp; Practice Telemetry</span>
                  </h2>
                  <p className={`text-xs mt-0.5 ${mutedStyle}`}>
                    Weighted live score combining Latest ATS (35%), Coding Practice (25%), Mock Interviews (25%), and Application Pipeline (15%).
                  </p>
                </div>
                <div className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-center shrink-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider opacity-90">Readiness Index</div>
                  <div className="text-xl font-black tabular-nums">{readinessSummary.readiness_score ?? 0}%</div>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className={`p-3.5 rounded-xl border ${subtleBox}`}>
                  <div className={`text-[10px] font-bold uppercase ${mutedStyle}`}>Latest ATS Score</div>
                  <div className="text-lg font-black text-[#E11D48] tabular-nums">{readinessSummary.latest_ats_score ?? 0}%</div>
                  <div className={`text-[11px] ${mutedStyle}`}>{readinessSummary.improved_resumes?.length || 0} rebuilt delta(s)</div>
                </div>
                <div className={`p-3.5 rounded-xl border ${subtleBox}`}>
                  <div className={`text-[10px] font-bold uppercase ${mutedStyle}`}>Coding Lab Drills</div>
                  <div className="text-lg font-black text-amber-500 tabular-nums">{readinessSummary.coding_completed_count ?? 0}</div>
                  <div className={`text-[11px] ${mutedStyle}`}>Avg score: {readinessSummary.coding_avg_score ?? 0}%</div>
                </div>
                <div className={`p-3.5 rounded-xl border ${subtleBox}`}>
                  <div className={`text-[10px] font-bold uppercase ${mutedStyle}`}>Mock Interviews</div>
                  <div className="text-lg font-black text-emerald-500 tabular-nums">{readinessSummary.interview_completed_count ?? 0}</div>
                  <div className={`text-[11px] ${mutedStyle}`}>Avg STAR: {readinessSummary.interview_avg_score ?? 0}%</div>
                </div>
                <div className={`p-3.5 rounded-xl border ${subtleBox}`}>
                  <div className={`text-[10px] font-bold uppercase ${mutedStyle}`}>Tracked Applications</div>
                  <div className="text-lg font-black tabular-nums">{readinessSummary.applications?.total ?? 0}</div>
                  <div className={`text-[11px] ${mutedStyle}`}>
                    {readinessSummary.applications?.interviewing ?? 0} interviewing • {readinessSummary.applications?.offer ?? 0} offers
                  </div>
                </div>
              </div>

              {readinessSummary.recent_activities?.length > 0 && (
                <div className={`p-3.5 rounded-xl border space-y-2 ${subtleBox}`}>
                  <div className={`text-[11px] font-extrabold uppercase ${mutedStyle}`}>
                    Recent Coding &amp; Interview Practice Logs
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                    {readinessSummary.recent_activities.slice(0, 4).map((act) => (
                      <div key={act.id} className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${cardBase}`}>
                        <div className="min-w-0">
                          <div className="font-bold truncate">{act.item_title}</div>
                          <div className={`text-[10px] ${mutedStyle}`}>
                            {act.activity_type.replace('_', ' ')} • {act.target_role || 'General'} • {act.date}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-extrabold text-[11px] tabular-nums shrink-0">
                          {Math.round(act.score)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Shared Personal Job Application Pipeline */}
          <JobApplicationTracker
            onChanged={() => fetchDashboardData({ silent: true })}
            defaultResumeId={selectedMatchResume?.id || ''}
          />

          {/* Dynamic Analytics Charts */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className={`p-5 rounded-2xl border space-y-2 ${cardBase}`}>
              <h3 className={headingStyle}>
                <i className="fas fa-gauge-high text-[#E11D48]" />
                <span>Overall ATS Readiness Gauge</span>
              </h3>
              {(metrics?.total_resumes ?? 0) > 0 ? (
                <Plot
                  data={[
                    {
                      type: 'indicator',
                      mode: 'gauge+number',
                      value: Number(charts?.ats_gauge?.value ?? metrics?.avg_ats_score ?? 0),
                      number: { suffix: '%', font: { size: 32, color: plotlyFontColor } },
                      gauge: {
                        axis: { range: [0, 100], tickcolor: plotlyFontColor },
                        bar: { color: '#E11D48' },
                        bgcolor: isDark ? '#0F172A' : '#FFF1F2',
                        steps: [
                          { range: [0, 50], color: 'rgba(245,158,11,0.18)' },
                          { range: [50, 75], color: 'rgba(225,29,72,0.16)' },
                          { range: [75, 100], color: 'rgba(5,150,105,0.20)' },
                        ],
                      },
                    },
                  ]}
                  layout={{ ...plotlyBaseLayout, height: 260, margin: { t: 20, r: 24, b: 12, l: 24 } }}
                  config={{ displayModeBar: false, responsive: true }}
                  className="w-full"
                />
              ) : (
                <EmptyState icon="fa-gauge-high" text="Submit or analyze a resume to plot live ATS readiness." />
              )}
            </div>

            <div className={`p-5 rounded-2xl border space-y-2 ${cardBase}`}>
              <h3 className={headingStyle}>
                <i className="fas fa-palette text-emerald-500" />
                <span>Builder Templates &amp; Analyzer Performance</span>
              </h3>
              {templateCount > 0 ? (
                <Plot
                  data={[
                    {
                      type: 'bar',
                      name: 'Count',
                      x: charts.template_breakdown.map((t) => t.label),
                      y: charts.template_breakdown.map((t) => t.count),
                      marker: { color: '#E11D48' },
                    },
                    {
                      type: 'bar',
                      name: 'Avg ATS (%)',
                      x: charts.template_breakdown.map((t) => t.label),
                      y: charts.template_breakdown.map((t) => t.avg_ats),
                      marker: { color: '#059669' },
                    },
                  ]}
                  layout={{
                    ...plotlyBaseLayout,
                    barmode: 'group',
                    height: 260,
                    legend: { orientation: 'h', y: 1.15 },
                    xaxis: { gridcolor: plotlyGridColor },
                    yaxis: { gridcolor: plotlyGridColor },
                  }}
                  config={{ displayModeBar: false, responsive: true }}
                  className="w-full"
                />
              ) : (
                <EmptyState icon="fa-palette" text="Template analytics appear automatically after Builder submissions or uploads." />
              )}
            </div>

            <div className={`p-5 rounded-2xl border space-y-2 ${cardBase}`}>
              <h3 className={headingStyle}>
                <i className="fas fa-layer-group text-[#E11D48]" />
                <span>Extracted Skill Category Distribution</span>
              </h3>
              {totalSkillCount > 0 ? (
                <Plot
                  data={[
                    {
                      type: 'bar',
                      x: charts?.skill_distribution?.categories || [],
                      y: charts?.skill_distribution?.counts || [],
                      marker: {
                        color: ['#E11D48', '#059669', '#D97706', '#BE185D', '#64748B'],
                      },
                    },
                  ]}
                  layout={{
                    ...plotlyBaseLayout,
                    height: 260,
                    xaxis: { gridcolor: plotlyGridColor },
                    yaxis: { title: 'Skill Occurrences', gridcolor: plotlyGridColor },
                  }}
                  config={{ displayModeBar: false, responsive: true }}
                  className="w-full"
                />
              ) : (
                <EmptyState icon="fa-layer-group" text="No extracted skill telemetry recorded yet." />
              )}
            </div>

            <div className={`p-5 rounded-2xl border space-y-2 ${cardBase}`}>
              <h3 className={headingStyle}>
                <i className="fas fa-calendar-week text-emerald-500" />
                <span>Weekly Submission Velocity (7 Days)</span>
              </h3>
              {totalWeeklyCount > 0 || jobCatCount > 0 ? (
                <Plot
                  data={[
                    {
                      type: 'scatter',
                      mode: 'lines+markers',
                      fill: 'tozeroy',
                      name: 'Daily Submissions',
                      x: charts?.weekly_trend?.labels || [],
                      y: charts?.weekly_trend?.counts || [],
                      line: { color: '#E11D48', width: 3, shape: 'spline' },
                      marker: { color: '#059669', size: 7 },
                      fillcolor: 'rgba(225,29,72,0.14)',
                    },
                  ]}
                  layout={{
                    ...plotlyBaseLayout,
                    height: 260,
                    xaxis: { gridcolor: plotlyGridColor },
                    yaxis: { title: 'Submissions', gridcolor: plotlyGridColor, dtick: 1 },
                  }}
                  config={{ displayModeBar: false, responsive: true }}
                  className="w-full"
                />
              ) : (
                <EmptyState icon="fa-calendar-week" text="No submission activity in the last 7 days." />
              )}
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: SUBMISSIONS REGISTRY, SIDE-BY-SIDE COMPARE & LAUNCHER          */}
      {/* ===================================================================== */}
      {activeTab === 'submissions' && (
        <section className={`p-5 sm:p-6 rounded-2xl border space-y-5 ${cardBase}`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className={headingStyle}>
                <i className="fas fa-database text-[#E11D48]" />
                <span>
                  {isAdmin ? 'All Resume Submissions Registry' : 'My Submitted & Scanned Resumes'} ({filteredResumes.length}
                  {filteredResumes.length !== resumes.length ? ` / ${resumes.length}` : ''})
                </span>
              </h2>
              <p className={`text-xs mt-0.5 ${mutedStyle}`}>
                Sort, compare any 2 versions side-by-side, inspect full ATS audits, or launch directly into Coding, Interview, Jobs, or Builder.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {compareIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${subtleBox}`}
                >
                  Clear Compare ({compareIds.length}/2)
                </button>
              )}
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetSubmissionFilters}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl border border-amber-500/40 text-amber-500 text-xs font-bold cursor-pointer"
                >
                  Reset Filters ({activeFilterCount})
                </button>
              )}
              {['csv', 'xlsx', 'json'].map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  disabled={exportingFmt !== null}
                  onClick={() => handleExportResumes(fmt)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                    isDark
                      ? 'bg-[#120910] border-rose-900/45 text-slate-200 hover:border-emerald-500/40'
                      : 'bg-[#FFF5F7] border-rose-200 text-[#BE185D] hover:bg-rose-100'
                  }`}
                >
                  <i className={`fas ${exportingFmt === fmt ? 'fa-spinner fa-spin' : 'fa-download'}`} />
                  <span>{fmt.toUpperCase()}</span>
                </button>
              ))}
            </div>
          </div>

          <div className={`p-4 rounded-xl border grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3 items-end ${subtleBox}`}>
            <div className="mb-4 xl:mb-0 xl:col-span-2">
              <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
                Search Name / Email / Role / ID
              </label>
              <div className="relative">
                <i className={`fas fa-magnifying-glass text-xs absolute left-3.5 top-1/2 -translate-y-1/2 ${mutedStyle}`} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter rows..."
                  className={`w-full rounded-xl border pl-9 pr-3 py-2.5 text-xs sm:text-sm outline-none ${
                    isDark
                      ? 'bg-[#170D14] border-white/15 text-white placeholder-rose-200/75 focus:border-rose-400'
                      : 'bg-white border-pink-200 text-[#2B0F1C] placeholder-[#7D5A6C]/80 focus:border-[#E11D48]'
                  }`}
                />
              </div>
            </div>

            <div className="xl:mb-0">
              <DarkDropdown label="Source" value={sourceFilter} onChange={setSourceFilter} options={SOURCE_FILTER_OPTIONS} />
            </div>

            <div className="xl:mb-0">
              <DarkDropdown
                label="Industry"
                value={selectedCategory}
                onChange={setSelectedCategory}
                options={['All', ...(filters.categories || [])]}
              />
            </div>

            <div className="xl:mb-0">
              <DarkDropdown label="ATS Band" value={atsFilter} onChange={setAtsFilter} options={ATS_FILTER_OPTIONS} />
            </div>

            <div className="xl:mb-0">
              <DarkDropdown label="Sort By" value={sortBy} onChange={setSortBy} options={SORT_OPTIONS} />
            </div>
          </div>

          {/* Side-by-Side Comparison Studio */}
          {comparePair && (
            <div className={`p-5 rounded-2xl border space-y-4 ${subtleBox}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 border-rose-500/20">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E11D48] text-white text-[11px] font-extrabold">
                    Side-by-Side Comparison
                  </span>
                  <span className="text-xs font-bold">
                    #{comparePair.a.id} ({comparePair.a.name}) vs #{comparePair.b.id} ({comparePair.b.name})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className={`px-3 py-1 rounded-lg border text-xs font-bold cursor-pointer ${cardBase}`}
                >
                  Close Comparison
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <div className={`p-3.5 rounded-xl border ${cardBase}`}>
                  <div className={`text-[10px] font-bold uppercase ${mutedStyle}`}>ATS Delta (B - A)</div>
                  <div className={`text-xl font-black tabular-nums ${comparePair.atsDelta >= 0 ? 'text-emerald-500' : 'text-[#E11D48]'}`}>
                    {comparePair.atsDelta >= 0 ? '+' : ''}
                    {comparePair.atsDelta.toFixed(1)}%
                  </div>
                  <div className={`text-[11px] ${mutedStyle}`}>
                    {Number(comparePair.a.ats_score || 0).toFixed(1)}% → {Number(comparePair.b.ats_score || 0).toFixed(1)}%
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border ${cardBase}`}>
                  <div className={`text-[10px] font-bold uppercase ${mutedStyle}`}>Keyword Delta</div>
                  <div className={`text-xl font-black tabular-nums ${comparePair.kwDelta >= 0 ? 'text-emerald-500' : 'text-[#E11D48]'}`}>
                    {comparePair.kwDelta >= 0 ? '+' : ''}
                    {comparePair.kwDelta.toFixed(1)}%
                  </div>
                  <div className={`text-[11px] ${mutedStyle}`}>
                    {Number(comparePair.a.keyword_match_score || 0).toFixed(1)}% → {Number(comparePair.b.keyword_match_score || 0).toFixed(1)}%
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border space-y-1 ${cardBase}`}>
                  <div className="text-[10px] font-bold uppercase text-emerald-500">Skills Added in #{comparePair.b.id}</div>
                  <div className="flex flex-wrap gap-1">
                    {comparePair.addedSkills.length > 0 ? (
                      comparePair.addedSkills.slice(0, 6).map((s) => (
                        <span key={s} className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 text-[10px] font-bold">
                          +{s}
                        </span>
                      ))
                    ) : (
                      <span className={mutedStyle}>None new</span>
                    )}
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border space-y-1 ${cardBase}`}>
                  <div className="text-[10px] font-bold uppercase text-[#E11D48]">Templates Compared</div>
                  <div className="font-bold">
                    {serverCompare?.base?.version_label || comparePair.a.version_label || comparePair.a.template || 'Upload'} vs{' '}
                    {serverCompare?.target?.version_label || comparePair.b.version_label || comparePair.b.template || 'Upload'}
                  </div>
                  <div className={`text-[11px] ${mutedStyle}`}>
                    {comparePair.sharedSkills.length} shared
                    {comparePair.removedSkills.length > 0 ? ` • ${comparePair.removedSkills.length} removed` : ''}
                    {serverCompare?.diff?.summary_changed ? ' • Summary updated' : ''}
                    {serverCompare?.diff ? ` • Exp ${serverCompare.diff.experience_count_delta >= 0 ? '+' : ''}${serverCompare.diff.experience_count_delta}` : ''}
                  </div>
                </div>
              </div>
              {comparePair.removedSkills.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-bold text-amber-500">Removed from #{comparePair.b.id}:</span>
                  {comparePair.removedSkills.slice(0, 6).map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-500 font-semibold">
                      -{s}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {filteredResumes.length === 0 ? (
            <EmptyState
              icon="fa-file-circle-plus"
              text={
                resumes.length === 0
                  ? 'No resumes submitted or analyzed yet. Create one in Resume Builder or scan a PDF/DOCX in Analyzer.'
                  : 'No submissions match your active filter criteria.'
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-rose-500/15">
              <table className="w-full text-left border-collapse min-w-[1040px]">
                <thead>
                  <tr
                    className={`text-[11px] uppercase tracking-wider font-extrabold border-b ${
                      isDark
                        ? 'bg-[#120910] border-rose-900/45 text-slate-300'
                        : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'
                    }`}
                  >
                    <th className="py-3 px-3">Compare</th>
                    <th className="py-3 px-3">ID</th>
                    <th className="py-3 px-3">Candidate</th>
                    <th className="py-3 px-3">Target Role</th>
                    <th className="py-3 px-3">Source / Template</th>
                    <th className="py-3 px-3">ATS &amp; Keywords</th>
                    <th className="py-3 px-3">Submitted</th>
                    <th className="py-3 px-3 text-right">Cross-Page Launch &amp; Manage</th>
                  </tr>
                </thead>
                <tbody className={`divide-y text-xs ${isDark ? 'divide-slate-800' : 'divide-rose-100'}`}>
                  {filteredResumes.map((row) => {
                    const isExpanded = inspectedResume?.id === row.id;
                    const isSelectedCompare = compareIds.includes(row.id);
                    const claimedSkills = normalizeSkillList(row.skills);
                    const missingList = safeJsonOrText(row.missing_skills);
                    const itemSource = row.source || ((row.template || '').trim() ? 'Resume Builder' : 'Analyzer Upload');
                    const scoreVal = Number(row.ats_score || 0);

                    return (
                      <tr
                        key={row.id}
                        className={`transition-colors ${
                          isExpanded
                            ? isDark
                              ? 'bg-rose-950/25'
                              : 'bg-rose-50/70'
                            : isDark
                            ? 'hover:bg-slate-800/40'
                            : 'hover:bg-[#FFF9FA]'
                        }`}
                      >
                        <td className="py-3.5 px-3">
                          <button
                            type="button"
                            onClick={() => toggleCompareResume(row.id)}
                            className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                              isSelectedCompare
                                ? 'bg-[#E11D48] border-[#E11D48] text-white'
                                : isDark
                                ? 'bg-[#120910] border-rose-900/55 text-slate-300'
                                : 'bg-white border-rose-200 text-[#5E3A4A]'
                            }`}
                          >
                            {isSelectedCompare ? `Picked #${compareIds.indexOf(row.id) + 1}` : 'Compare'}
                          </button>
                        </td>
                        <td className="py-3.5 px-3 font-extrabold tabular-nums text-[#E11D48]">#{row.id}</td>
                        <td className="py-3.5 px-3">
                          <div className="font-bold text-sm">{row.name || 'Unnamed Candidate'}</div>
                          <div className={`text-[11px] ${mutedStyle}`}>{row.email || 'No email'}</div>
                          {claimedSkills.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {claimedSkills.slice(0, 3).map((sk) => (
                                <span
                                  key={sk}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                    isDark ? 'bg-slate-800 text-slate-300' : 'bg-rose-50 text-[#5E3A4A]'
                                  }`}
                                >
                                  {sk}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-bold">{row.target_role || 'General'}</div>
                          <div className={`text-[11px] ${mutedStyle}`}>{row.target_category || 'Uncategorized'}</div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-bold text-[11px]">{itemSource}</div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold ${
                                isDark
                                  ? 'bg-[#120910] border-rose-900/55 text-slate-200'
                                  : 'bg-[#FFF5F7] border-rose-200 text-[#BE185D]'
                              }`}
                            >
                              {row.template || 'PDF / DOCX Scan'}
                            </span>
                            {row.version_label && (
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold ${
                                  isDark
                                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                }`}
                              >
                                {row.version_label}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="space-y-1.5">
                            <span
                              className={`px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold tabular-nums ${getScoreBadgeClasses(
                                scoreVal,
                                isDark
                              )}`}
                            >
                              ATS {scoreVal.toFixed(1)}%
                            </span>
                            <div className={`w-24 h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-rose-100'}`}>
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${Math.min(100, Math.max(0, scoreVal))}%`, backgroundColor: getScoreBarColor(scoreVal) }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className={`py-3.5 px-3 text-[11px] whitespace-nowrap ${mutedStyle}`}>
                          {formatDateTime(row.created_at)}
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex flex-wrap justify-end items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleInspectResume(row)}
                              disabled={inspectLoadingId === row.id}
                              className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                                isExpanded
                                  ? 'bg-[#E11D48] border-[#E11D48] text-white'
                                  : isDark
                                  ? 'bg-[#120910] border-rose-900/55 text-slate-200 hover:border-rose-500/50'
                                  : 'bg-white border-rose-200 text-[#2E0F1D] hover:bg-rose-50'
                              }`}
                            >
                              <i className={`fas ${inspectLoadingId === row.id ? 'fa-spinner fa-spin' : 'fa-eye'}`} />
                              <span>{isExpanded ? 'Hide' : 'Audit'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                navigate('/coding-lab', {
                                  state: {
                                    targetRole: row.target_role || 'Frontend Developer',
                                    missingSkills: missingList,
                                    claimedSkills,
                                  },
                                })
                              }
                              className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                                isDark
                                  ? 'bg-[#120910] border-rose-900/55 text-slate-200 hover:border-emerald-500/50'
                                  : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                              }`}
                            >
                              <i className="fas fa-code" />
                              <span>Code</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                navigate('/interview-lab', {
                                  state: {
                                    targetRole: row.target_role || 'Software Engineer',
                                    resumeText: buildResumeSummaryText(row),
                                    claimedSkills,
                                  },
                                })
                              }
                              className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                                isDark
                                  ? 'bg-[#120910] border-rose-900/55 text-slate-200 hover:border-rose-500/50'
                                  : 'bg-rose-50 border-rose-200 text-[#BE185D] hover:bg-rose-100'
                              }`}
                            >
                              <i className="fas fa-headset" />
                              <span>Interview</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                navigate('/jobs', {
                                  state: { jobTitle: row.target_role || 'Software Engineer', location: 'India' },
                                })
                              }
                              className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                                isDark
                                  ? 'bg-[#120910] border-rose-900/55 text-slate-200 hover:border-amber-500/50'
                                  : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                              }`}
                            >
                              <i className="fas fa-briefcase" />
                              <span>Jobs</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => navigate('/builder', { state: { cloneResume: row } })}
                              className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                                isDark
                                  ? 'bg-[#120910] border-rose-900/55 text-slate-200 hover:border-rose-500/50'
                                  : 'bg-white border-rose-200 text-[#2E0F1D] hover:bg-rose-50'
                              }`}
                            >
                              <i className="fas fa-copy" />
                              <span>Clone</span>
                            </button>

                            {confirmDeleteId === row.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingId === row.id}
                                  onClick={() => handleDeleteResume(row.id)}
                                  className="px-2 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  {deletingId === row.id ? '...' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                    isDark ? 'border-rose-900/55 text-slate-300' : 'border-slate-300 text-slate-700'
                                  }`}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(row.id)}
                                className="px-2 py-1.5 rounded-lg border border-red-500/30 text-red-500 hover:bg-red-500/10 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <i className="fas fa-trash-can" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Inline Audit Inspector Drawer */}
          {inspectedResume && (
            <div className={`p-5 rounded-2xl border space-y-4 ${subtleBox}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 border-rose-500/20">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#E11D48] text-white text-[11px] font-extrabold">
                      Resume #{inspectedResume.id}
                    </span>
                    <h3 className="text-base font-extrabold">{inspectedResume.name}</h3>
                    <span className={`text-xs ${mutedStyle}`}>({inspectedResume.email})</span>
                  </div>
                  <p className={`text-xs mt-1 ${mutedStyle}`}>
                    {inspectedResume.target_role || 'General'} • {inspectedResume.target_category || 'All Industries'} •{' '}
                    Template: <strong>{inspectedResume.template || 'PDF / DOCX Upload'}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadSingleRecord(inspectedResume)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${cardBase}`}
                  >
                    Download JSON
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate('/fl-lab', {
                        state: { tab: 'inference', resumeText: buildResumeSummaryText(inspectedResume) },
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Run SkillMatch-FL Predictor
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectedResume(null)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${cardBase}`}
                  >
                    Close
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                {[
                  { label: 'Overall ATS Score', val: `${Number(inspectedResume.ats_score || 0).toFixed(1)}%` },
                  { label: 'Keyword Match', val: `${Number(inspectedResume.keyword_match_score || 0).toFixed(1)}%` },
                  { label: 'Format Score', val: `${Number(inspectedResume.format_score || 0).toFixed(1)}%` },
                  { label: 'Section Score', val: `${Number(inspectedResume.section_score || 0).toFixed(1)}%` },
                ].map((stat) => (
                  <div key={stat.label} className={`p-3 rounded-xl border ${cardBase}`}>
                    <div className={`text-[10px] font-bold uppercase ${mutedStyle}`}>{stat.label}</div>
                    <div className="text-lg font-black tabular-nums text-[#E11D48]">{stat.val}</div>
                  </div>
                ))}
              </div>

              {inspectedResume.summary && (
                <div className="space-y-1">
                  <div className="text-xs font-extrabold uppercase tracking-wide text-[#E11D48]">Summary</div>
                  <p className={`text-xs leading-relaxed ${mutedStyle}`}>{inspectedResume.summary}</p>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                <div className={`p-3.5 rounded-xl border space-y-2 ${cardBase}`}>
                  <div className="font-extrabold uppercase tracking-wide text-[#E11D48]">Parsed Skills</div>
                  <div className="flex flex-wrap gap-1.5">
                    {normalizeSkillList(inspectedResume.skills).length > 0 ? (
                      normalizeSkillList(inspectedResume.skills).map((sk) => (
                        <span
                          key={sk}
                          className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${
                            isDark ? 'bg-[#120910] border-rose-900/45 text-slate-200' : 'bg-[#FFF5F7] border-rose-200 text-[#2E0F1D]'
                          }`}
                        >
                          {sk}
                        </span>
                      ))
                    ) : (
                      <span className={mutedStyle}>No structured skills stored.</span>
                    )}
                  </div>
                </div>

                <div className={`p-3.5 rounded-xl border space-y-2 ${cardBase}`}>
                  <div className="font-extrabold uppercase tracking-wide text-amber-500">Missing Skills &amp; Recommendations</div>
                  {safeJsonOrText(inspectedResume.missing_skills).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {safeJsonOrText(inspectedResume.missing_skills).map((ms, i) => (
                        <span
                          key={i}
                          className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${
                            isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
                          }`}
                        >
                          {typeof ms === 'object' ? JSON.stringify(ms) : ms}
                        </span>
                      ))}
                    </div>
                  )}
                  {safeJsonOrText(inspectedResume.recommendations).length > 0 ? (
                    <ul className={`list-disc pl-4 space-y-1 ${mutedStyle}`}>
                      {safeJsonOrText(inspectedResume.recommendations).map((rec, i) => (
                        <li key={i}>{typeof rec === 'object' ? JSON.stringify(rec) : rec}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className={mutedStyle}>No additional recommendations recorded.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: AI RESUME ANALYZER ANALYTICS                                   */}
      {/* ===================================================================== */}
      {activeTab === 'ai_analytics' && (
        <div className="space-y-6">
          <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className={headingStyle}>
                  <i className="fas fa-wand-magic-sparkles text-[#E11D48]" />
                  <span>AI Semantic Resume Analyzer Telemetry</span>
                </h2>
                <p className={`text-xs mt-0.5 ${mutedStyle}`}>
                  Live usage, score distribution, model breakdown (Google Gemini vs local rule fallback), and recent scans.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/analyzer')}
                  className="min-h-[38px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <i className="fas fa-plus" />
                  <span>New AI Resume Scan</span>
                </button>
                {isAdmin && totalAiScans > 0 && (
                  confirmResetAi ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={resettingAi}
                        onClick={handleResetAIStats}
                        className="min-h-[38px] px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                      >
                        {resettingAi ? 'Resetting...' : 'Confirm Reset AI Stats'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetAi(false)}
                        className={`min-h-[38px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${subtleBox}`}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmResetAi(true)}
                      className="min-h-[38px] px-3.5 py-2 rounded-xl border border-red-500/35 text-red-500 hover:bg-red-500/10 text-xs font-bold cursor-pointer"
                    >
                      Reset AI Telemetry
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className={`p-4 rounded-xl border ${subtleBox}`}>
                <div className={`text-xs font-bold uppercase ${mutedStyle}`}>Total AI Scans</div>
                <div className="text-2xl font-black text-[#E11D48] tabular-nums">{totalAiScans}</div>
              </div>
              <div className={`p-4 rounded-xl border ${subtleBox}`}>
                <div className={`text-xs font-bold uppercase ${mutedStyle}`}>Average AI Score</div>
                <div className="text-2xl font-black text-emerald-500 tabular-nums">
                  {Number(aiStats?.average_score || 0).toFixed(1)} / 100
                </div>
              </div>
              <div className={`p-4 rounded-xl border ${subtleBox}`}>
                <div className={`text-xs font-bold uppercase ${mutedStyle}`}>Top Evaluated Role</div>
                <div className="text-lg font-extrabold truncate">
                  {aiStats?.top_job_roles?.[0]?.role || 'No scans yet'}
                </div>
              </div>
            </div>
          </section>

          {totalAiScans === 0 ? (
            <EmptyState
              icon="fa-wand-magic-sparkles"
              text="No AI Resume Analyzer scans recorded in this scope yet. Run a scan in the Resume Analyzer page to populate live charts."
            />
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className={`p-5 rounded-2xl border space-y-2 ${cardBase}`}>
                  <h3 className={headingStyle}>
                    <i className="fas fa-chart-bar text-[#E11D48]" />
                    <span>AI Score Distribution (0-100)</span>
                  </h3>
                  <Plot
                    data={[
                      {
                        type: 'bar',
                        x: (aiStats?.score_distribution || []).map((b) => b.range),
                        y: (aiStats?.score_distribution || []).map((b) => b.count),
                        marker: { color: ['#94A3B8', '#D97706', '#E11D48', '#BE185D', '#059669'] },
                      },
                    ]}
                    layout={{ ...plotlyBaseLayout, height: 260, xaxis: { gridcolor: plotlyGridColor }, yaxis: { gridcolor: plotlyGridColor, dtick: 1 } }}
                    config={{ displayModeBar: false, responsive: true }}
                    className="w-full"
                  />
                </div>

                <div className={`p-5 rounded-2xl border space-y-2 ${cardBase}`}>
                  <h3 className={headingStyle}>
                    <i className="fas fa-chart-area text-emerald-500" />
                    <span>Daily AI Analysis Velocity (7 Days)</span>
                  </h3>
                  <Plot
                    data={[
                      {
                        type: 'scatter',
                        mode: 'lines+markers',
                        fill: 'tozeroy',
                        x: (aiStats?.daily_trend || []).map((d) => d.date),
                        y: (aiStats?.daily_trend || []).map((d) => d.count),
                        line: { color: '#059669', width: 3, shape: 'spline' },
                        fillcolor: 'rgba(5,150,105,0.14)',
                      },
                    ]}
                    layout={{ ...plotlyBaseLayout, height: 260, xaxis: { gridcolor: plotlyGridColor }, yaxis: { gridcolor: plotlyGridColor, dtick: 1 } }}
                    config={{ displayModeBar: false, responsive: true }}
                    className="w-full"
                  />
                </div>
              </div>

              <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
                <h3 className={headingStyle}>
                  <i className="fas fa-list-ul text-[#E11D48]" />
                  <span>Recent AI Analyzer Scans ({aiStats?.recent_analyses?.length || 0})</span>
                </h3>
                <div className="overflow-x-auto rounded-xl border border-rose-500/15">
                  <table className="w-full text-left border-collapse min-w-[540px]">
                    <thead>
                      <tr className={`text-[11px] uppercase font-extrabold border-b ${isDark ? 'bg-[#120910] border-rose-900/45 text-slate-300' : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'}`}>
                        <th className="py-3 px-4">Target Role</th>
                        <th className="py-3 px-4">Engine / Model</th>
                        <th className="py-3 px-4">Score</th>
                        <th className="py-3 px-4">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y text-xs ${isDark ? 'divide-slate-800' : 'divide-rose-100'}`}>
                      {(aiStats?.recent_analyses || []).map((rec, i) => (
                        <tr key={rec.id || i} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#FFF9FA]'}>
                          <td className="py-3 px-4 font-bold">{rec.job_role}</td>
                          <td className="py-3 px-4">{rec.model}</td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded-full border font-bold ${getScoreBadgeClasses(rec.score, isDark)}`}>
                              {rec.score} / 100
                            </span>
                          </td>
                          <td className={`py-3 px-4 ${mutedStyle}`}>{rec.date}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: SKILLMATCH-FL, LIVE NEURAL PREDICTOR & COSINE ROLE MATCHING    */}
      {/* ===================================================================== */}
      {activeTab === 'fl_engine' && (
        <div className="space-y-6">
          <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className={headingStyle}>
                  <i className="fas fa-network-wired text-[#E11D48]" />
                  <span>SkillMatch-FL Federated Training Telemetry</span>
                </h2>
                <p className={`text-xs mt-0.5 ${mutedStyle}`}>
                  Real database training runs (Centralized, FedAvg, FedAvg + DP, Byzantine defenses) synced with FL Research Lab.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/fl-lab')}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <i className="fas fa-flask" />
                <span>Open Full SkillMatch-FL Lab</span>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className={`p-4 rounded-xl border ${subtleBox}`}>
                <div className={`text-[11px] font-bold uppercase ${mutedStyle}`}>Total FL Runs</div>
                <div className="text-2xl font-black text-[#E11D48] tabular-nums">{flSummary?.total_runs ?? 0}</div>
              </div>
              <div className={`p-4 rounded-xl border ${subtleBox}`}>
                <div className={`text-[11px] font-bold uppercase ${mutedStyle}`}>Best Accuracy</div>
                <div className="text-2xl font-black text-emerald-500 tabular-nums">
                  {Number(flSummary?.best_accuracy || 0).toFixed(1)}%
                </div>
              </div>
              <div className={`p-4 rounded-xl border ${subtleBox}`}>
                <div className={`text-[11px] font-bold uppercase ${mutedStyle}`}>Best Macro F1</div>
                <div className="text-2xl font-black text-[#E11D48] tabular-nums">
                  {Number(flSummary?.best_macro_f1 || 0).toFixed(1)}%
                </div>
              </div>
              <div className={`p-4 rounded-xl border ${subtleBox}`}>
                <div className={`text-[11px] font-bold uppercase ${mutedStyle}`}>Strongest DP Budget (ε)</div>
                <div className="text-2xl font-black text-amber-500 tabular-nums">
                  {flSummary?.min_epsilon !== null && flSummary?.min_epsilon !== undefined ? flSummary.min_epsilon : 'Non-DP'}
                </div>
              </div>
            </div>
          </section>

          {flRunsList.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className={`lg:col-span-5 p-5 rounded-2xl border space-y-2 ${cardBase}`}>
                <h3 className={headingStyle}>
                  <i className="fas fa-chart-column text-emerald-500" />
                  <span>Accuracy vs Macro F1 Across Runs</span>
                </h3>
                <Plot
                  data={[
                    {
                      type: 'bar',
                      name: 'Accuracy (%)',
                      x: flRunsList.slice(0, 6).map((r) => `Run #${r.id}`),
                      y: flRunsList.slice(0, 6).map((r) => {
                        const v = Number(r.final_accuracy || 0);
                        return v <= 1 ? v * 100 : v;
                      }),
                      marker: { color: '#E11D48' },
                    },
                    {
                      type: 'bar',
                      name: 'Macro F1 (%)',
                      x: flRunsList.slice(0, 6).map((r) => `Run #${r.id}`),
                      y: flRunsList.slice(0, 6).map((r) => {
                        const v = Number(r.final_macro_f1 || 0);
                        return v <= 1 ? v * 100 : v;
                      }),
                      marker: { color: '#059669' },
                    },
                  ]}
                  layout={{
                    ...plotlyBaseLayout,
                    barmode: 'group',
                    height: 270,
                    legend: { orientation: 'h', y: 1.15 },
                    xaxis: { gridcolor: plotlyGridColor },
                    yaxis: { range: [0, 100], gridcolor: plotlyGridColor },
                  }}
                  config={{ displayModeBar: false, responsive: true }}
                  className="w-full"
                />
              </div>

              <div className={`lg:col-span-7 p-5 rounded-2xl border space-y-3 ${cardBase}`}>
                <h3 className={headingStyle}>
                  <i className="fas fa-server text-[#E11D48]" />
                  <span>Persisted FL Training Runs ({flRunsList.length})</span>
                </h3>
                <div className="overflow-x-auto rounded-xl border border-rose-500/15">
                  <table className="w-full text-left border-collapse min-w-[560px]">
                    <thead>
                      <tr className={`text-[11px] uppercase font-extrabold border-b ${isDark ? 'bg-[#120910] border-rose-900/45 text-slate-300' : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'}`}>
                        <th className="py-2.5 px-3">Run</th>
                        <th className="py-2.5 px-3">Mode / Defense</th>
                        <th className="py-2.5 px-3">Acc / F1</th>
                        <th className="py-2.5 px-3">DP ε</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y text-xs ${isDark ? 'divide-slate-800' : 'divide-rose-100'}`}>
                      {flRunsList.map((run) => (
                        <tr key={run.id} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#FFF9FA]'}>
                          <td className="py-2.5 px-3">
                            <div className="font-bold">#{run.id} {run.name || run.mode}</div>
                            <div className={`text-[10px] ${mutedStyle}`}>
                              R={run.rounds} • K={run.num_clients} • α={run.dirichlet_alpha}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-semibold uppercase text-[11px]">{run.mode}</span>
                            <div className={`text-[10px] ${mutedStyle}`}>
                              {run.defense}{run.is_poisoned ? ' (Poisoned)' : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-extrabold tabular-nums">
                            <span className="text-emerald-500">{formatPctMetric(run.final_accuracy)}</span>
                            <span className={`mx-1 ${mutedStyle}`}>/</span>
                            <span>{formatPctMetric(run.final_macro_f1)}</span>
                          </td>
                          <td className="py-2.5 px-3 tabular-nums">
                            {run.epsilon !== null && run.epsilon !== undefined ? Number(run.epsilon).toFixed(2) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => navigate('/fl-lab', { state: { inspectRunId: run.id } })}
                              className="px-2.5 py-1 rounded-lg bg-[#E11D48] hover:bg-[#BE185D] text-white text-[11px] font-bold cursor-pointer"
                            >
                              Inspect Run
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState icon="fa-network-wired" text="No FL training runs stored yet. Open SkillMatch-FL Lab to run or persist an experiment." />
          )}

          {/* Unified Live Resume Intelligence: FL Neural Prediction + Structural Profile Score + Cosine Matches */}
          <section className={`p-5 sm:p-6 rounded-2xl border space-y-5 ${cardBase}`}>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
              <div>
                <h3 className={headingStyle}>
                  <i className="fas fa-crosshairs text-emerald-500" />
                  <span>Live Resume Intelligence (SkillMatch-FL Classifier + Profile Audit + Role Match)</span>
                </h3>
                <p className={`text-xs mt-0.5 ${mutedStyle}`}>
                  Evaluates any saved resume across the federated PyTorch classifier, NLP profile scorer, and TF-IDF job recommender simultaneously.
                </p>
              </div>
              {resumes.length > 0 && (
                <div className="w-full md:w-80">
                  <DarkDropdown
                    label="Select Submitted Resume"
                    value={selectedMatchResume ? `#${selectedMatchResume.id} — ${selectedMatchResume.name} (${selectedMatchResume.target_role || 'General'})` : ''}
                    onChange={(label) => {
                      const matchId = label.match(/^#(\d+)/)?.[1];
                      if (matchId) setMatchResumeId(matchId);
                    }}
                    options={resumes.map((r) => `#${r.id} — ${r.name} (${r.target_role || 'General'})`)}
                  />
                </div>
              )}
            </div>

            {resumes.length === 0 ? (
              <EmptyState icon="fa-user-check" text="Submit or upload a resume first to run live SkillMatch-FL prediction & role recommendations." />
            ) : matchLoading ? (
              <div className={`text-xs font-semibold py-4 ${mutedStyle}`}>Running live FL neural inference, profile audit &amp; cosine matches...</div>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Live FL Neural Classifier Box */}
                  <div className={`lg:col-span-6 p-4 rounded-xl border space-y-3 ${subtleBox}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold uppercase text-[#E11D48]">
                        SkillMatch-FL Predicted Domains
                      </span>
                      {flPrediction?.diagnostics?.model_source && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${cardBase}`}>
                          Model: {flPrediction.diagnostics.model_source}
                        </span>
                      )}
                    </div>
                    {flPrediction?.predictions?.length > 0 ? (
                      <div className="space-y-2.5">
                        {flPrediction.predictions.map((pred) => (
                          <div key={pred.role} className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-bold">
                              <span>{pred.role}</span>
                              <span className="text-emerald-500 tabular-nums">{pred.confidence}%</span>
                            </div>
                            <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-rose-100'}`}>
                              <div
                                className="h-full rounded-full bg-emerald-500"
                                style={{ width: `${Math.min(100, Math.max(0, Number(pred.confidence || 0)))}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className={`text-xs ${mutedStyle}`}>Insufficient text on selected resume for FL classification.</div>
                    )}
                  </div>

                  {/* Live Structural Profile Score Box */}
                  <div className={`lg:col-span-6 p-4 rounded-xl border space-y-3 ${subtleBox}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold uppercase text-emerald-500">
                        NLP Profile Density Score
                      </span>
                      <span className="text-lg font-black text-[#E11D48] tabular-nums">
                        {profileEval?.profile_score ?? '--'} / 100
                      </span>
                    </div>
                    {profileEval && (
                      <>
                        <div className="grid grid-cols-3 gap-2 text-center text-xs">
                          <div className={`p-2 rounded-lg border ${cardBase}`}>
                            <div className={`text-[10px] uppercase font-bold ${mutedStyle}`}>Words</div>
                            <div className="font-black tabular-nums">{profileEval.word_count}</div>
                          </div>
                          <div className={`p-2 rounded-lg border ${cardBase}`}>
                            <div className={`text-[10px] uppercase font-bold ${mutedStyle}`}>Tech Hits</div>
                            <div className="font-black tabular-nums text-emerald-500">{profileEval.skills_count}</div>
                          </div>
                          <div className={`p-2 rounded-lg border ${cardBase}`}>
                            <div className={`text-[10px] uppercase font-bold ${mutedStyle}`}>Exp Years</div>
                            <div className="font-black tabular-nums">{profileEval.experience_years}y</div>
                          </div>
                        </div>
                        {profileEval.suggestions?.length > 0 && (
                          <ul className={`text-[11px] space-y-1 list-disc pl-4 ${mutedStyle}`}>
                            {profileEval.suggestions.slice(0, 3).map((sg, i) => (
                              <li key={i}>{sg.text}</li>
                            ))}
                          </ul>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* TF-IDF Cosine Job Role Recommendations */}
                {roleMatches.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {roleMatches.map((rec, i) => (
                      <div key={rec.role || i} className={`p-4 rounded-xl border space-y-2.5 flex flex-col justify-between ${subtleBox}`}>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-extrabold text-sm">{rec.role}</span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold tabular-nums">
                              {Number(rec.similarity_pct ?? (rec.similarity * 100) ?? 0).toFixed(1)}% match
                            </span>
                          </div>
                          <div className={`text-[11px] ${mutedStyle}`}>{rec.category}</div>
                          {rec.matched_keywords?.length > 0 && (
                            <div className="text-[11px]">
                              <span className="font-bold text-emerald-500">Matched: </span>
                              <span className={mutedStyle}>{rec.matched_keywords.slice(0, 5).join(', ')}</span>
                            </div>
                          )}
                          {rec.missing_keywords?.length > 0 && (
                            <div className="text-[11px]">
                              <span className="font-bold text-amber-500">Missing: </span>
                              <span className={mutedStyle}>{rec.missing_keywords.slice(0, 4).join(', ')}</span>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('/jobs', { state: { jobTitle: rec.role, location: 'India' } })}
                          className="w-full py-2 px-3 rounded-lg bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold cursor-pointer"
                        >
                          Search {rec.role} Jobs
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: COMMUNITY FEEDBACK & LIVE JOB MARKET PULSE                     */}
      {/* ===================================================================== */}
      {activeTab === 'feedback_market' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className={`lg:col-span-5 p-5 rounded-2xl border space-y-4 ${cardBase}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className={headingStyle}>
                  <i className="fas fa-comments text-[#E11D48]" />
                  <span>Feedback Sentiment</span>
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('/feedback')}
                  className="px-3 py-1.5 rounded-lg bg-[#E11D48] text-white text-xs font-bold cursor-pointer"
                >
                  Give Feedback
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Responses', val: totalFeedback },
                  { label: 'Avg Rating', val: `${Number(feedbackSummary?.avg_rating || 0).toFixed(1)} / 5` },
                  { label: 'Usability', val: `${Number(feedbackSummary?.avg_usability || 0).toFixed(1)} / 5` },
                  { label: 'Satisfaction', val: `${Number(feedbackSummary?.avg_satisfaction || 0).toFixed(1)} / 5` },
                ].map((k) => (
                  <div key={k.label} className={`p-3 rounded-xl border ${subtleBox}`}>
                    <div className={`text-[10px] font-bold uppercase ${mutedStyle}`}>{k.label}</div>
                    <div className="text-xl font-black text-[#E11D48] tabular-nums">{k.val}</div>
                  </div>
                ))}
              </div>

              {totalFeedback > 0 ? (
                <Plot
                  data={[
                    {
                      type: 'bar',
                      orientation: 'h',
                      y: (feedbackSummary?.rating_distribution || []).map((r) => `${r.rating} Stars`),
                      x: (feedbackSummary?.rating_distribution || []).map((r) => r.count),
                      marker: { color: '#E11D48' },
                    },
                  ]}
                  layout={{ ...plotlyBaseLayout, height: 210, margin: { t: 10, r: 16, b: 28, l: 64 }, xaxis: { dtick: 1, gridcolor: plotlyGridColor } }}
                  config={{ displayModeBar: false, responsive: true }}
                  className="w-full"
                />
              ) : (
                <EmptyState icon="fa-star" text="No feedback ratings recorded yet." />
              )}
            </section>

            <section className={`lg:col-span-7 p-5 rounded-2xl border space-y-4 ${cardBase}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className={headingStyle}>
                  <i className="fas fa-briefcase text-emerald-500" />
                  <span>Live Job Market Benchmarks</span>
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('/jobs')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  Open Job Search
                </button>
              </div>

              {catalog?.trending_skills?.length > 0 && (
                <div className="space-y-2">
                  <div className={`text-xs font-bold uppercase ${mutedStyle}`}>Trending Industry Demand</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {catalog.trending_skills.map((sk) => (
                      <button
                        key={sk.name}
                        type="button"
                        onClick={() => navigate('/jobs', { state: { jobTitle: sk.name, location: 'India' } })}
                        className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer hover:border-[#E11D48]/50 ${subtleBox}`}
                      >
                        <span className="text-xs font-bold truncate">{sk.name}</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500 text-[11px] font-black">
                          {sk.growth}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {catalog?.salary_insights?.length > 0 && (
                <div className="space-y-2">
                  <div className={`text-xs font-bold uppercase ${mutedStyle}`}>Role Compensation Benchmarks</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {catalog.salary_insights.map((sal) => (
                      <div key={sal.role} className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${subtleBox}`}>
                        <div>
                          <div className="font-bold">{sal.role}</div>
                          <div className={`text-[11px] ${mutedStyle}`}>{sal.experience}</div>
                        </div>
                        <span className="font-black text-[#E11D48]">{sal.salary}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>

          {isAdmin && (
            <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
              <h3 className={headingStyle}>
                <i className="fas fa-inbox text-[#E11D48]" />
                <span>Admin Feedback Moderation Inbox ({feedbackSummary?.recent_entries?.length || 0})</span>
              </h3>
              {(feedbackSummary?.recent_entries || []).length === 0 ? (
                <EmptyState icon="fa-inbox" text="No feedback submissions found." />
              ) : (
                <div className="overflow-x-auto rounded-xl border border-rose-500/15">
                  <table className="w-full text-left border-collapse min-w-[700px]">
                    <thead>
                      <tr className={`text-[11px] uppercase font-extrabold border-b ${isDark ? 'bg-[#120910] border-rose-900/45 text-slate-300' : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'}`}>
                        <th className="py-3 px-3.5">Scores</th>
                        <th className="py-3 px-3.5">Experience</th>
                        <th className="py-3 px-3.5">Missing Features / Suggestions</th>
                        <th className="py-3 px-3.5">Timestamp</th>
                        <th className="py-3 px-3.5 text-right">Manage</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y text-xs ${isDark ? 'divide-slate-800' : 'divide-rose-100'}`}>
                      {feedbackSummary.recent_entries.map((fb) => (
                        <tr key={fb.id} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#FFF9FA]'}>
                          <td className="py-3 px-3.5 font-bold whitespace-nowrap">
                            <div>Rating: <span className="text-[#E11D48]">{fb.rating}/5</span></div>
                            <div className={`text-[10px] ${mutedStyle}`}>
                              UX: {fb.usability_score}/5 • Sat: {fb.feature_satisfaction}/5
                            </div>
                          </td>
                          <td className="py-3 px-3.5 max-w-xs">{fb.user_experience || '—'}</td>
                          <td className={`py-3 px-3.5 max-w-sm ${mutedStyle}`}>
                            {[fb.missing_features, fb.improvement_suggestions].filter(Boolean).join(' | ') || '—'}
                          </td>
                          <td className={`py-3 px-3.5 whitespace-nowrap ${mutedStyle}`}>{formatDateTime(fb.timestamp)}</td>
                          <td className="py-3 px-3.5 text-right whitespace-nowrap">
                            {confirmFeedbackDeleteId === fb.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteFeedback(fb.id)}
                                  className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmFeedbackDeleteId(null)}
                                  className={`px-2 py-1 rounded border text-[11px] font-bold cursor-pointer ${subtleBox}`}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmFeedbackDeleteId(fb.id)}
                                className="px-2.5 py-1 rounded-lg border border-red-500/30 text-red-500 hover:bg-red-500/10 text-[11px] font-bold cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 6: ADMIN CONTROL, USER ACCOUNTS & ACTIVITY LOGS                   */}
      {/* ===================================================================== */}
      {activeTab === 'admin_control' && isAdmin && (
        <div className="space-y-6">
          <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className={headingStyle}>
                  <i className="fas fa-user-shield text-emerald-500" />
                  <span>System Administration &amp; User Directory</span>
                </h2>
                <p className={`text-xs mt-0.5 ${mutedStyle}`}>
                  Monitor active user accounts, submission counts, security audit logs, exports, and Django Admin backend.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={exportingLogs}
                  onClick={handleExportAdminLogs}
                  className={`min-h-[38px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${subtleBox}`}
                >
                  <i className={`fas ${exportingLogs ? 'fa-spinner fa-spin' : 'fa-file-excel'}`} />
                  <span>Export Admin Logs (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={openDjangoAdmin}
                  className="min-h-[38px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <i className="fas fa-arrow-up-right-from-square" />
                  <span>Open Django Admin</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className={`p-4 rounded-xl border ${subtleBox}`}>
                <div className={`text-[11px] font-bold uppercase ${mutedStyle}`}>Registered Accounts</div>
                <div className="text-2xl font-black text-[#E11D48] tabular-nums">{adminSummary?.total_users ?? 0}</div>
              </div>
              <div className={`p-4 rounded-xl border ${subtleBox}`}>
                <div className={`text-[11px] font-bold uppercase ${mutedStyle}`}>Staff / Admins</div>
                <div className="text-2xl font-black text-emerald-500 tabular-nums">{adminSummary?.staff_users ?? 0}</div>
              </div>
              <div className={`p-4 rounded-xl border ${subtleBox}`}>
                <div className={`text-[11px] font-bold uppercase ${mutedStyle}`}>Active Submitters</div>
                <div className="text-2xl font-black text-[#E11D48] tabular-nums">{adminSummary?.active_submitters ?? 0}</div>
              </div>
              <div className={`p-4 rounded-xl border ${subtleBox}`}>
                <div className={`text-[11px] font-bold uppercase ${mutedStyle}`}>Audit Log Events</div>
                <div className="text-2xl font-black text-amber-500 tabular-nums">{adminSummary?.admin_logs_count ?? 0}</div>
              </div>
            </div>
          </section>

          <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
            <h3 className={headingStyle}>
              <i className="fas fa-users text-[#E11D48]" />
              <span>User Accounts &amp; Usage ({adminSummary?.recent_users?.length || 0})</span>
            </h3>
            <div className="overflow-x-auto rounded-xl border border-rose-500/15">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className={`text-[11px] uppercase font-extrabold border-b ${isDark ? 'bg-[#120910] border-rose-900/45 text-slate-300' : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'}`}>
                    <th className="py-3 px-4">ID / Account</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Resumes</th>
                    <th className="py-3 px-4">AI Scans</th>
                    <th className="py-3 px-4">Joined / Last Login</th>
                  </tr>
                </thead>
                <tbody className={`divide-y text-xs ${isDark ? 'divide-slate-800' : 'divide-rose-100'}`}>
                  {(adminSummary?.recent_users || []).map((u) => (
                    <tr key={u.id} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#FFF9FA]'}>
                      <td className="py-3 px-4">
                        <div className="font-bold">#{u.id} — {u.email}</div>
                        <div className={`text-[11px] ${mutedStyle}`}>@{u.username}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                            u.is_staff
                              ? isDark
                                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : isDark
                              ? 'bg-slate-800 border-rose-900/55 text-slate-300'
                              : 'bg-rose-50 border-rose-200 text-[#BE185D]'
                          }`}
                        >
                          {u.is_staff ? 'Staff Admin' : 'Candidate'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-extrabold tabular-nums">{u.resume_count}</td>
                      <td className="py-3 px-4 font-extrabold tabular-nums">{u.ai_count}</td>
                      <td className={`py-3 px-4 text-[11px] ${mutedStyle}`}>
                        <div>Joined: {formatDateTime(u.date_joined)}</div>
                        <div>Login: {formatDateTime(u.last_login)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
            <h3 className={headingStyle}>
              <i className="fas fa-clock-rotate-left text-[#E11D48]" />
              <span>Admin Activity Audit Logs ({adminSummary?.recent_logs?.length || 0})</span>
            </h3>
            {(adminSummary?.recent_logs || []).length === 0 ? (
              <EmptyState icon="fa-clipboard-list" text="No admin audit events recorded yet." />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-rose-500/15">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className={`text-[11px] uppercase font-extrabold border-b ${isDark ? 'bg-[#120910] border-rose-900/45 text-slate-300' : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'}`}>
                      <th className="py-3 px-4">Admin User</th>
                      <th className="py-3 px-4">Recorded Action</th>
                      <th className="py-3 px-4">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y text-xs ${isDark ? 'divide-slate-800' : 'divide-rose-100'}`}>
                    {adminSummary.recent_logs.map((log, idx) => (
                      <tr key={log.id || idx} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-[#FFF9FA]'}>
                        <td className="py-3 px-4 font-bold">{log.admin_email || 'admin'}</td>
                        <td className="py-3 px-4">{log.action}</td>
                        <td className={`py-3 px-4 whitespace-nowrap ${mutedStyle}`}>{formatDateTime(log.timestamp)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
