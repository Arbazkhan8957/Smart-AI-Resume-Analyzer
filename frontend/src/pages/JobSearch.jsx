import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Plotly from 'plotly.js-dist-min';
import createPlotlyComponent from 'react-plotly.js/factory';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { get, post, endpoints } from '../api/client';
import DarkDropdown from '../components/ui/DarkDropdown';
import EmptyState from '../components/ui/EmptyState';
import { Alert, ProgressBar } from '../components/ui/FormElements';
import JobApplicationTracker from '../components/jobs/JobApplicationTracker';

const Plot = createPlotlyComponent(Plotly);

function parseSalaryRangeNumbers(rangeStr) {
  const nums = String(rangeStr || '').match(/\d+/g);
  if (!nums || nums.length === 0) return { min: 0, max: 0 };
  if (nums.length === 1) return { min: Number(nums[0]), max: Number(nums[0]) };
  return { min: Number(nums[0]), max: Number(nums[1]) };
}

export default function JobSearch() {
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const { showSuccess, showError } = useToast();
  const { isDark } = useTheme();
  const resultsAnchorRef = useRef(null);

  // Unified Live Backend Hub State (100% Dynamic)
  const [hubLoading, setHubLoading] = useState(true);
  const [suggestions, setSuggestions] = useState([]);
  const [locationsCatalog, setLocationsCatalog] = useState([]);
  const [filterOptions, setFilterOptions] = useState({
    experience_levels: [],
    salary_ranges: [],
    job_types: [],
  });
  const [insights, setInsights] = useState({ trending_skills: [], top_locations: [], salary_insights: [] });
  const [companies, setCompanies] = useState([]);
  const [companyGroups, setCompanyGroups] = useState(['All Companies']);
  const [portalsCount, setPortalsCount] = useState(0);
  const [savedResumes, setSavedResumes] = useState([]);
  const [statesList, setStatesList] = useState([]);
  const [citiesByState, setCitiesByState] = useState({});
  const [roleProfiles, setRoleProfiles] = useState({});
  const [selectedState, setSelectedState] = useState('');

  // Pre-Apply Job Description (JD) Fit Checker State
  const [jdPanelOpen, setJdPanelOpen] = useState(false);
  const [jdText, setJdText] = useState('');
  const [jdFitResult, setJdFitResult] = useState(null);
  const [jdFitLoading, setJdFitLoading] = useState(false);
  const [jdFitError, setJdFitError] = useState('');

  // Live Open Job Feed State (Remotive + Arbeitnow + Auto Resume Fit)
  const [liveJobs, setLiveJobs] = useState([]);
  const [liveJobsLoading, setLiveJobsLoading] = useState(false);
  const [liveJobsQuery, setLiveJobsQuery] = useState('');
  const [liveJobsRemoteOnly, setLiveJobsRemoteOnly] = useState(false);
  const [liveJobsSources, setLiveJobsSources] = useState([]);
  const [liveJobsWarnings, setLiveJobsWarnings] = useState([]);
  const [trackingJobId, setTrackingJobId] = useState('');
  const [tailoringId, setTailoringId] = useState('');
  const [trackerRefreshKey, setTrackerRefreshKey] = useState(0);

  // AI Resume-to-Job Matchmaker State
  const [matchOpen, setMatchOpen] = useState(true);
  const [matchMode, setMatchMode] = useState('resume'); // 'resume' | 'custom'
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [customResumeText, setCustomResumeText] = useState('');
  const [recommendations, setRecommendations] = useState([]);
  const [flDomains, setFlDomains] = useState(null);
  const [matchingLoading, setMatchingLoading] = useState(false);

  // Portal Search Controls & Autocomplete
  const [searchMethod, setSearchMethod] = useState('portal'); // 'portal' | 'linkedin'
  const [jobTitle, setJobTitle] = useState(() => routeLocation.state?.jobTitle || '');
  const [location, setLocation] = useState(() => routeLocation.state?.location || '');
  const [titleFocused, setTitleFocused] = useState(false);
  const [locFocused, setLocFocused] = useState(false);

  const [showAdvancedFilters, setShowAdvancedFilters] = useState(true);
  const [experienceLevel, setExperienceLevel] = useState('All Levels');
  const [salaryRange, setSalaryRange] = useState('All Ranges');
  const [jobType, setJobType] = useState('All Types');

  // Portal Results, Search History & Session Bookmarks
  const [portalResults, setPortalResults] = useState(null);
  const [querySummary, setQuerySummary] = useState(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalWarning, setPortalWarning] = useState(null);
  const [recentSearches, setRecentSearches] = useState([]);
  const [bookmarkedPortals, setBookmarkedPortals] = useState([]);

  // LinkedIn Scraper State
  const [linkedInTitle, setLinkedInTitle] = useState('');
  const [linkedInLocation, setLinkedInLocation] = useState('India');
  const [linkedInCount, setLinkedInCount] = useState(5);
  const [linkedInStatus, setLinkedInStatus] = useState(null);
  const [linkedInPolling, setLinkedInPolling] = useState(false);
  const [linkedInError, setLinkedInError] = useState(null);
  const [linkedInDemoBlocked, setLinkedInDemoBlocked] = useState(false);

  // Market Insights & Featured Companies Tabs
  const [insightsTab, setInsightsTab] = useState('trending'); // 'trending' | 'locations' | 'salary'
  const [companyCategory, setCompanyCategory] = useState('All Companies');
  const [companySearch, setCompanySearch] = useState('');

  // Load 100% Dynamic Bootstrap Hub on Mount
  const loadJobHub = useCallback(async () => {
    setHubLoading(true);
    try {
      const hub = await get(endpoints.jobHub);
      if (hub) {
        setSuggestions(hub.suggestions || []);
        setLocationsCatalog(hub.locations || []);
        setFilterOptions(hub.filters || { experience_levels: [], salary_ranges: [], job_types: [] });
        setInsights(hub.insights || { trending_skills: [], top_locations: [], salary_insights: [] });
        setCompanies(hub.companies || []);
        setCompanyGroups(hub.company_groups || ['All Companies']);
        setPortalsCount(hub.portals_count || 0);
        const stList = hub.states || [];
        setStatesList(stList);
        setCitiesByState(hub.cities_by_state || {});
        setRoleProfiles(hub.role_profiles || {});
        if (stList.length > 0) {
          setSelectedState((prev) => prev || stList[0]);
        }
        const rList = hub.resumes || [];
        setSavedResumes(rList);
        if (rList.length > 0) {
          setSelectedResumeId((prev) => prev || String(rList[0].id));
        } else {
          setMatchMode('custom');
        }
      }
    } catch (err) {
      showError(err?.message || 'Unable to load job market catalog.');
    } finally {
      setHubLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    loadJobHub();
  }, [loadJobHub]);

  // Execute live multi-portal search
  const executePortalSearch = useCallback(
    async ({ titleOverride, locationOverride, expOverride, salOverride, typeOverride, scrollToResults = false } = {}) => {
      const targetTitle = (titleOverride ?? jobTitle).trim();
      const targetLoc = (locationOverride ?? location).trim() || 'India';
      const targetExp = expOverride ?? experienceLevel;
      const targetSal = salOverride ?? salaryRange;
      const targetType = typeOverride ?? jobType;

      setPortalWarning(null);
      if (!targetTitle) {
        setPortalWarning('Please enter a job title or skills to search across portals.');
        return;
      }

      if (titleOverride !== undefined) setJobTitle(targetTitle);
      if (locationOverride !== undefined) setLocation(targetLoc);

      setPortalLoading(true);
      setSearchMethod('portal');
      try {
        const res = await post(endpoints.jobPortalSearch, {
          job_title: targetTitle,
          location: targetLoc,
          experience_id: targetExp,
          salary_range: targetSal,
          job_type: targetType,
        });
        const list = res?.results || [];
        setPortalResults(list);
        setQuerySummary(
          res?.query_summary || {
            job_title: targetTitle,
            location: targetLoc,
            experience_level: targetExp,
            salary_range: targetSal,
            job_type: targetType,
          }
        );

        setRecentSearches((prev) => {
          const entry = { title: targetTitle, location: targetLoc, experience: targetExp, salary: targetSal, type: targetType };
          const filtered = prev.filter(
            (x) => !(x.title.toLowerCase() === entry.title.toLowerCase() && x.location.toLowerCase() === entry.location.toLowerCase())
          );
          return [entry, ...filtered].slice(0, 6);
        });

        if (list.length === 0) {
          setPortalWarning('No portal links matched. Adjust search keywords or filters.');
        } else if (scrollToResults && resultsAnchorRef.current) {
          setTimeout(() => resultsAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
        }
      } catch (err) {
        setPortalWarning(err?.message || 'Error querying job portals.');
      } finally {
        setPortalLoading(false);
      }
    },
    [jobTitle, location, experienceLevel, salaryRange, jobType]
  );

  // Auto-trigger search when deep-linked from Dashboard / Analyzer
  useEffect(() => {
    const incomingTitle = (routeLocation.state?.jobTitle || '').trim();
    if (!incomingTitle) return;
    executePortalSearch({
      titleOverride: incomingTitle,
      locationOverride: routeLocation.state?.location || 'India',
      scrollToResults: true,
    });
  }, [routeLocation.state]);

  // Run Live Hybrid SkillMatch-FL + TF-IDF Resume Matchmaker
  const runResumeMatchmaker = useCallback(async () => {
    setMatchingLoading(true);
    try {
      if (matchMode === 'resume' && selectedResumeId) {
        const recRes = await get(`${endpoints.jobsRecommend}?resume_id=${encodeURIComponent(selectedResumeId)}`);
        setRecommendations(recRes?.recommendations || []);
        if (recRes?.fl_prediction) {
          setFlDomains(recRes.fl_prediction);
        } else {
          setFlDomains(null);
        }
      } else {
        const cleanText = customResumeText.trim();
        if (!cleanText) {
          setRecommendations([]);
          setFlDomains(null);
          return;
        }
        const recRes = await post(endpoints.jobsRecommend, { resume_text: cleanText });
        setRecommendations(recRes?.recommendations || []);
        setFlDomains(recRes?.fl_prediction || null);
      }
    } catch (err) {
      showError(err?.message || 'Unable to compute role matches right now.');
    } finally {
      setMatchingLoading(false);
    }
  }, [matchMode, selectedResumeId, customResumeText, showError]);

  useEffect(() => {
    if (matchMode === 'resume' && selectedResumeId) {
      runResumeMatchmaker();
    }
  }, [matchMode, selectedResumeId]);

  const handleLinkedInSearch = async (e) => {
    if (e) e.preventDefault();
    setLinkedInError(null);
    setLinkedInDemoBlocked(false);

    if (!linkedInTitle.trim()) {
      setLinkedInError('Please enter a job title to search.');
      return;
    }

    setLinkedInPolling(true);
    setLinkedInStatus({ step: 'Initializing LinkedIn Scraper...', progress: 20 });

    try {
      const res = await post(endpoints.jobLinkedInStart, {
        job_titles: linkedInTitle.trim(),
        location: linkedInLocation.trim() || 'India',
        job_count: parseInt(linkedInCount, 10) || 5,
      });

      if (res?.task_id) {
        const taskId = res.task_id;
        const pollInterval = setInterval(async () => {
          try {
            const statusRes = await get(endpoints.jobLinkedInStatus(taskId));
            setLinkedInStatus(statusRes);
            if (statusRes.status === 'completed' || statusRes.status === 'failed') {
              clearInterval(pollInterval);
              setLinkedInPolling(false);
              if (statusRes.status === 'failed') {
                setLinkedInError(statusRes.error || 'LinkedIn search could not complete.');
              }
            }
          } catch (pollErr) {
            clearInterval(pollInterval);
            setLinkedInPolling(false);
            setLinkedInError('Polling failed: ' + pollErr.message);
          }
        }, 1500);
      } else {
        setLinkedInPolling(false);
        setLinkedInError('Failed to initiate scraper task.');
      }
    } catch (err) {
      setLinkedInPolling(false);
      if (String(err?.message || '').toLowerCase().includes('disabled') || String(err?.message || '').toLowerCase().includes('demo')) {
        setLinkedInDemoBlocked(true);
      }
      setLinkedInError(err.message || 'LinkedIn live scraper is disabled in production.');
    }
  };

  const toggleBookmarkPortal = (portalItem) => {
    setBookmarkedPortals((prev) => {
      const exists = prev.some((b) => b.url === portalItem.url);
      if (exists) {
        return prev.filter((b) => b.url !== portalItem.url);
      }
      showSuccess(`Saved ${portalItem.portal} search for "${portalItem.title}".`);
      return [{ ...portalItem, savedAt: new Date().toLocaleTimeString() }, ...prev];
    });
  };

  const handleCopyText = async (textVal, successMsg) => {
    try {
      await navigator.clipboard.writeText(textVal);
      showSuccess(successMsg);
    } catch {
      showError('Clipboard permission unavailable in browser.');
    }
  };

  const handleEvaluateJdFit = async () => {
    setJdFitError('');
    if (!jdText.trim() || jdText.trim().length < 20) {
      setJdFitError('Paste the target job description (at least 20 characters) to evaluate fit.');
      return;
    }

    const body = {
      job_description: jdText.trim(),
      target_role: jobTitle.trim(),
    };
    if (matchMode === 'resume' && selectedResumeId) {
      body.resume_id = selectedResumeId;
    } else if (customResumeText.trim()) {
      body.resume_text = customResumeText.trim();
    } else if (savedResumes.length > 0) {
      body.resume_id = String(savedResumes[0].id);
    } else {
      setJdFitError('Select a saved resume or paste your resume/skills text in the Matchmaker section above.');
      return;
    }

      setJdFitLoading(true);
    try {
      const res = await post(endpoints.jobJdFit, body);
      setJdFitResult(res);
    } catch (err) {
      setJdFitError(err?.message || 'Unable to compute JD fit right now.');
    } finally {
      setJdFitLoading(false);
    }
  };

  // Shared 1-Click "Tailor Resume in Builder" helper (reused by both Live Job cards & JD Fit Checker)
  const handleTailorInBuilder = async ({
    itemId = 'jd',
    role = '',
    company = '',
    description = '',
    missingSkills = [],
  }) => {
    setTailoringId(String(itemId));
    try {
      let resumeObj = null;
      const targetResumeId = (matchMode === 'resume' && selectedResumeId)
        ? selectedResumeId
        : (savedResumes[0]?.id ? String(savedResumes[0].id) : '');

      if (targetResumeId) {
        const detail = await get(endpoints.DASHBOARD_RESUME_DETAIL(targetResumeId)).catch(() => null);
        resumeObj = detail?.resume || null;
      }

      const parseArr = (v) => {
        if (Array.isArray(v)) return v;
        if (typeof v === 'string' && v.trim().startsWith('[')) {
          try { return JSON.parse(v); } catch { return []; }
        }
        return [];
      };
      const parseSkills = (v) => {
        if (v && typeof v === 'object' && !Array.isArray(v)) return v;
        if (typeof v === 'string' && v.trim().startsWith('{')) {
          try { return JSON.parse(v); } catch {}
        }
        return { technical: Array.isArray(v) ? v : [] };
      };

      const roleTitle = (role || resumeObj?.target_role || jobTitle || 'Software Engineer').trim();
      const versionTag = company
        ? `Tailored: ${company} - ${roleTitle}`.slice(0, 110)
        : `Tailored: ${roleTitle}`.slice(0, 110);

      navigate('/builder', {
        state: {
          fixFromAnalyzer: {
            personal_info: {
              full_name: resumeObj?.name || '',
              email: resumeObj?.email || '',
              phone: resumeObj?.phone || '',
              linkedin: resumeObj?.linkedin || '',
              github: resumeObj?.github || '',
              portfolio: resumeObj?.portfolio || '',
            },
            target_category: resumeObj?.target_category || '',
            target_role: roleTitle,
            summary: resumeObj?.summary || customResumeText.trim() || '',
            experience: parseArr(resumeObj?.experience),
            education: parseArr(resumeObj?.education),
            projects: parseArr(resumeObj?.projects),
            skills: parseSkills(resumeObj?.skills),
            job_description: description || '',
            missing_skills: missingSkills || [],
            baseline_ats_score: Number(resumeObj?.analysis?.ats_score || 0),
            version_label: versionTag,
          },
        },
      });
    } catch (err) {
      showError(err?.message || 'Could not launch tailored Builder session.');
    } finally {
      setTailoringId('');
    }
  };

  // Fetch Real Open Jobs (Remotive + Arbeitnow) & score live against saved resume
  const fetchLiveOpenJobs = useCallback(async (queryOverride = null) => {
    setLiveJobsLoading(true);
    try {
      const activeQ = (queryOverride !== null ? queryOverride : liveJobsQuery || jobTitle || '').trim();
      const body = {
        query: activeQ,
        location: location.trim(),
        remote_only: liveJobsRemoteOnly,
      };
      if (matchMode === 'resume' && selectedResumeId) {
        body.resume_id = selectedResumeId;
      } else if (customResumeText.trim()) {
        body.resume_text = customResumeText.trim();
      } else if (savedResumes[0]?.id) {
        body.resume_id = String(savedResumes[0].id);
      }

      const res = await post(endpoints.JOBS_LIVE_FEED, body);
      setLiveJobs(res?.jobs || []);
      setLiveJobsSources(res?.sources || []);
      setLiveJobsWarnings(res?.warnings || []);
    } catch (err) {
      showError(err?.message || 'Unable to fetch live job openings.');
    } finally {
      setLiveJobsLoading(false);
    }
  }, [liveJobsQuery, jobTitle, location, liveJobsRemoteOnly, matchMode, selectedResumeId, customResumeText, savedResumes, showError]);

  const handleTrackLiveJob = async (job) => {
    setTrackingJobId(job.id);
    try {
      const activeResumeId = (matchMode === 'resume' && selectedResumeId)
        ? Number(selectedResumeId)
        : (savedResumes[0]?.id ? Number(savedResumes[0].id) : null);
      const body = {
        company_name: job.company || 'Company',
        role_title: job.title || 'Role',
        portal_source: job.source || 'Live Feed',
        location: job.location || 'Remote',
        job_url: job.url || '',
        status: 'saved',
        jd_fit_score: job.match_score,
        notes: job.missing_skills?.length ? `Gaps: ${job.missing_skills.join(', ')}` : 'Matched from Live Feed',
      };
      if (activeResumeId) body.resume_id = activeResumeId;
      await post(endpoints.JOBS_APPLICATIONS, body);
      setTrackerRefreshKey((n) => n + 1);
      showSuccess(`Saved "${job.title}" @ ${job.company} to Application Tracker!`);
    } catch (err) {
      showError(err?.message || 'Could not save job to Application Tracker.');
    } finally {
      setTrackingJobId('');
    }
  };

  const activeRoleProfile = useMemo(() => {
    const q = jobTitle.trim().toLowerCase();
    if (!q || !roleProfiles || Object.keys(roleProfiles).length === 0) return null;
    for (const [roleName, info] of Object.entries(roleProfiles)) {
      const rLow = roleName.toLowerCase();
      if (rLow === q || q.includes(rLow) || rLow.includes(q)) {
        return { role: roleName, ...info };
      }
    }
    return null;
  }, [jobTitle, roleProfiles]);

  const booleanSearchQuery = useMemo(() => {
    const roleTerm = `"${(jobTitle.trim() || activeRoleProfile?.role || 'Software Engineer')}"`;
    const coreSkills = (activeRoleProfile?.required_skills || []).slice(0, 4);
    const skillClause = coreSkills.length ? ` (${coreSkills.map((s) => `"${s}"`).join(' OR ')})` : '';
    const locTerm = location.trim() ? ` "${location.trim()}"` : '';
    return `${roleTerm}${skillClause}${locTerm}`;
  }, [jobTitle, location, activeRoleProfile]);

  // Filtered Live Autocomplete Pools
  const filteredTitleSuggestions = useMemo(() => {
    const q = jobTitle.trim().toLowerCase();
    const list = q ? suggestions.filter((s) => s.text.toLowerCase().includes(q)) : suggestions;
    return list.slice(0, 8);
  }, [suggestions, jobTitle]);

  const filteredLocationSuggestions = useMemo(() => {
    const q = location.trim().toLowerCase();
    const list = q ? locationsCatalog.filter((l) => l.text.toLowerCase().includes(q)) : locationsCatalog;
    return list.slice(0, 10);
  }, [locationsCatalog, location]);

  const filteredCompanies = useMemo(() => {
    const q = companySearch.trim().toLowerCase();
    return companies.filter((c) => {
      if (companyCategory !== 'All Companies' && c.group !== companyCategory) return false;
      if (!q) return true;
      const hay = [c.name, c.description, c.group, ...(c.categories || [])].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [companies, companyCategory, companySearch]);

  // Explicit Light & Dark Styling Tokens
  const cardBase = isDark
    ? 'bg-[#170D14]/95 border-rose-900/45 text-white surface-card surface-hover'
    : 'bg-white/95 border-rose-200/85 text-[#2E0F1D] surface-card surface-hover';
  const subtleBox = isDark
    ? 'bg-[#120910]/85 border-rose-900/45 text-rose-100'
    : 'bg-[#FFF8FA] border-rose-200/80 text-[#2E0F1D]';
  const mutedStyle = isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]';
  const inputStyle = `w-full rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm outline-none transition-[border-color,box-shadow,background-color] duration-150 ${
    isDark
      ? 'bg-[#120910] border-rose-900/45 text-white placeholder-rose-200/75 focus:border-[#E11D48]'
      : 'bg-white border-pink-200 text-[#2E0F1D] placeholder-[#7D5A6C]/80 focus:border-[#E11D48]'
  }`;
  const headingStyle = `text-lg sm:text-xl font-extrabold font-poppins flex items-center gap-2.5 ${
    isDark ? 'text-white' : 'text-[#2E0F1D]'
  }`;

  const plotlyFontColor = isDark ? '#E2E8F0' : '#2E0F1D';
  const plotlyGridColor = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(225,29,72,0.10)';
  const plotlyBaseLayout = useMemo(
    () => ({
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      font: { family: 'Poppins, Inter, sans-serif', color: plotlyFontColor, size: 11 },
      margin: { t: 16, r: 20, b: 36, l: 155 },
      autosize: true,
    }),
    [plotlyFontColor]
  );

  const experienceOptions = filterOptions.experience_levels?.length
    ? filterOptions.experience_levels
    : ['All Levels'];
  const salaryOptions = filterOptions.salary_ranges?.length
    ? filterOptions.salary_ranges
    : ['All Ranges'];
  const jobTypeOptions = filterOptions.job_types?.length
    ? filterOptions.job_types
    : ['All Types'];

  const quickRoleChips = useMemo(() => suggestions.slice(0, 6).map((s) => s.text), [suggestions]);
  const quickLocChips = useMemo(() => locationsCatalog.slice(0, 6).map((l) => l.text), [locationsCatalog]);

  if (hubLoading && companies.length === 0) {
    return (
      <div className={`p-10 rounded-2xl border text-center space-y-3 ${cardBase}`}>
        <div className="w-10 h-10 border-4 border-rose-200 border-t-[#E11D48] rounded-full animate-spin mx-auto" />
        <p className={`text-sm font-semibold ${mutedStyle}`}>
          Loading live job portals, market benchmarks, and career directories...
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full pb-12 font-inter selection:bg-[#FAD0DA] selection:text-[#9E1438] space-y-7 ${
        isDark ? 'text-white' : 'text-[#2E0F1D]'
      }`}
    >
      {/* Ambient Background Aura */}
      <div
        className={`absolute -top-20 -left-20 w-80 h-80 rounded-full blur-3xl pointer-events-none -z-10 ${
          isDark ? 'bg-rose-950/25' : 'bg-pink-200/40'
        }`}
      />
      <div
        className={`absolute top-28 -right-20 w-80 h-80 rounded-full blur-3xl pointer-events-none -z-10 ${
          isDark ? 'bg-emerald-950/20' : 'bg-emerald-100/45'
        }`}
      />

      {/* ===================================================================== */}
      {/* HERO COMMAND HEADER WITH LIVE PLATFORM COUNTERS                       */}
      {/* ===================================================================== */}
      <header className={`p-6 sm:p-8 rounded-3xl border space-y-5 ${cardBase}`}>
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-2 text-xs font-extrabold px-3 py-1 rounded-full border ${
                  isDark
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Multi-Portal Career Intelligence
              </span>
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${subtleBox}`}>
                {portalsCount} Active Portals • {companies.length} Companies
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight font-poppins bg-gradient-to-r from-[#BE185D] via-[#E11D48] to-[#FB7185] bg-clip-text text-transparent">
              Smart Job Search &amp; Role Matchmaker
            </h1>
            <p className={`text-xs sm:text-sm max-w-3xl leading-relaxed ${mutedStyle}`}>
              Match your resume against role taxonomy with TF-IDF cosine similarity &amp; SkillMatch-FL predictions, search {portalsCount || 'multiple'} top job boards simultaneously with custom filters, and explore live hiring trends &amp; salary ranges.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMatchOpen((v) => !v)}
              className={`min-h-[40px] px-4 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                matchOpen
                  ? 'bg-[#E11D48] border-[#E11D48] text-white'
                  : subtleBox
              }`}
            >
              <i className="fas fa-crosshairs" />
              <span>{matchOpen ? 'Hide Resume Matchmaker' : 'Match My Resume'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/builder')}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${subtleBox}`}
            >
              <i className="fas fa-file-signature text-[#E11D48]" />
              <span>Resume Builder</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${subtleBox}`}
            >
              <i className="fas fa-chart-pie text-emerald-500" />
              <span>Dashboard</span>
            </button>
          </div>
        </div>

        {/* 4 Live Dynamic Stats Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 stagger-children">
          {[
            { label: 'Integrated Portals', value: portalsCount, sub: 'Live multi-board query routing', icon: 'fa-globe', color: '#E11D48' },
            { label: 'Role & Skill Suggestions', value: suggestions.length, sub: `${locationsCatalog.length} cities, states & remote hubs`, icon: 'fa-wand-magic-sparkles', color: '#059669' },
            { label: 'Salary & Market Feeds', value: insights.salary_insights?.length || 0, sub: `${insights.trending_skills?.length || 0} high-growth tech domains`, icon: 'fa-chart-line', color: '#BE185D' },
            { label: 'Featured Companies', value: companies.length, sub: `${savedResumes.length} resume(s) ready for matching`, icon: 'fa-building', color: '#D97706' },
          ].map((stat) => (
            <div key={stat.label} className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${subtleBox}`}>
              <div className="min-w-0">
                <div className={`text-[10px] font-bold uppercase tracking-wider ${mutedStyle}`}>{stat.label}</div>
                <div className="text-xl font-black tabular-nums font-poppins" style={{ color: stat.color }}>{stat.value}</div>
                <div className={`text-[10px] truncate ${mutedStyle}`}>{stat.sub}</div>
              </div>
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm shrink-0 ${
                  isDark ? 'bg-[#170D14] text-slate-200' : 'bg-rose-50 text-[#E11D48]'
                }`}
              >
                <i className={`fas ${stat.icon}`} />
              </span>
            </div>
          ))}
        </div>
      </header>

      {/* ===================================================================== */}
      {/* SECTION 1: AI RESUME-TO-JOB ROLE MATCHMAKER                           */}
      {/* ===================================================================== */}
      {matchOpen && (
        <section className={`p-5 sm:p-7 rounded-2xl border space-y-5 ${cardBase}`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className={headingStyle}>
                <i className="fas fa-crosshairs text-emerald-500" />
                <span>Personalized Resume-to-Role Matchmaker</span>
              </h2>
              <p className={`text-xs mt-1 ${mutedStyle}`}>
                Discover best-fitting job roles from your saved resume or custom skills via live TF-IDF cosine similarity &amp; SkillMatch-FL prediction.
              </p>
            </div>

            <div className={`p-1 rounded-xl border inline-flex gap-1 shrink-0 ${subtleBox}`}>
              <button
                type="button"
                disabled={savedResumes.length === 0}
                onClick={() => setMatchMode('resume')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-45 transition ${
                  matchMode === 'resume' ? 'bg-[#E11D48] text-white' : mutedStyle
                }`}
              >
                Saved Resumes ({savedResumes.length})
              </button>
              <button
                type="button"
                onClick={() => setMatchMode('custom')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                  matchMode === 'custom' ? 'bg-[#E11D48] text-white' : mutedStyle
                }`}
              >
                Custom Text / Skills
              </button>
            </div>
          </div>

          {matchMode === 'resume' && savedResumes.length > 0 ? (
            <div className="flex flex-col md:flex-row md:items-end gap-3">
              <div className="flex-1">
                <DarkDropdown
                  label="Select Your Saved Resume"
                  value={
                    (() => {
                      const found = savedResumes.find((r) => String(r.id) === String(selectedResumeId));
                      return found ? `#${found.id} — ${found.name} (${found.target_role || 'General'} • ATS ${Number(found.ats_score || 0).toFixed(0)}%)` : '';
                    })()
                  }
                  onChange={(lbl) => {
                    const idMatch = lbl.match(/^#(\d+)/)?.[1];
                    if (idMatch) setSelectedResumeId(idMatch);
                  }}
                  options={savedResumes.map(
                    (r) => `#${r.id} — ${r.name} (${r.target_role || 'General'} • ATS ${Number(r.ats_score || 0).toFixed(0)}%)`
                  )}
                />
              </div>
              <button
                type="button"
                disabled={matchingLoading}
                onClick={runResumeMatchmaker}
                className="min-h-[44px] mb-4 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <i className={`fas ${matchingLoading ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} />
                <span>{matchingLoading ? 'Matching...' : 'Re-Compute Role Fit'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={3}
                value={customResumeText}
                onChange={(e) => setCustomResumeText(e.target.value)}
                placeholder="Paste your key skills, experience summary, or stack (e.g., Python, Django, React, TypeScript, Docker, AWS, SQL)..."
                className={inputStyle}
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={matchingLoading || !customResumeText.trim()}
                  onClick={runResumeMatchmaker}
                  className="px-5 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <i className={`fas ${matchingLoading ? 'fa-spinner fa-spin' : 'fa-bolt'}`} />
                  <span>{matchingLoading ? 'Analyzing...' : 'Find Matching Roles'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCustomResumeText(
                      'Full Stack Developer experienced with React, TypeScript, Python, Django REST Framework, PostgreSQL, Docker, CI/CD, and AWS cloud deployments.'
                    )
                  }
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${subtleBox}`}
                >
                  Try Sample Stack
                </button>
              </div>
            </div>
          )}

          {flDomains?.predictions?.length > 0 && (
            <div className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${subtleBox}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-emerald-500 inline-flex items-center gap-1.5 mr-1">
                  <i className="fas fa-network-wired" />
                  Trained SkillMatch-FL Tracks:
                </span>
                {flDomains.predictions.map((p) => (
                  <button
                    key={p.role}
                    type="button"
                    onClick={() => executePortalSearch({ titleOverride: p.role, scrollToResults: true })}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition hover:scale-[1.02] ${
                      isDark ? 'bg-[#170D14] border-rose-900/55 text-slate-200 hover:border-[#E11D48]' : 'bg-white border-rose-200 text-[#2E0F1D] hover:bg-rose-50'
                    }`}
                  >
                    {p.role} ({p.confidence}%)
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => navigate('/fl-lab', { state: { tab: 'experiments' } })}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                  isDark ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/20' : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                <i className="fas fa-rotate text-[10px]" />
                <span>Retrain FL Model</span>
              </button>
            </div>
          )}

          {recommendations.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {recommendations.map((rec, idx) => (
                <div key={rec.role || idx} className={`p-4 rounded-xl border flex flex-col justify-between gap-3 interactive-lift surface-card surface-hover ${subtleBox}`}>
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-extrabold text-sm font-poppins">{rec.role}</h3>
                        <p className={`text-[11px] ${mutedStyle}`}>{rec.category}</p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold tabular-nums shrink-0">
                        {Number(rec.match_score ?? 0).toFixed(1)}% fit
                      </span>
                    </div>

                    <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-rose-100'}`}>
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(5, Number(rec.match_score || 0)))}%` }}
                      />
                    </div>

                    {rec.fl_confidence !== null && rec.fl_confidence !== undefined && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                        <span className={`px-2 py-0.5 rounded-md border tabular-nums ${
                          isDark ? 'bg-rose-500/10 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-[#BE185D]'
                        }`}>
                          FL {rec.fl_track}: {rec.fl_confidence}%
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border tabular-nums ${
                          isDark ? 'bg-[#170D14] border-rose-900/45 text-slate-300' : 'bg-white border-rose-200 text-[#5E3A4A]'
                        }`}>
                          TF-IDF Skills: {rec.tfidf_score ?? rec.match_score}%
                        </span>
                      </div>
                    )}

                    {rec.matching_keywords?.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {rec.matching_keywords.slice(0, 5).map((kw) => (
                          <span
                            key={kw}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              isDark ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    )}

                    {rec.missing_keywords?.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase text-amber-500">Gap Skills (click to practice):</span>
                        <div className="flex flex-wrap gap-1">
                          {rec.missing_keywords.slice(0, 4).map((mk) => (
                            <button
                              key={mk}
                              type="button"
                              onClick={() => navigate('/coding-lab', {
                                state: {
                                  targetRole: rec.role,
                                  focusSkill: mk,
                                  missingSkills: [mk, ...(rec.missing_keywords || []).filter((x) => x !== mk)],
                                  claimedSkills: rec.matching_keywords || [],
                                },
                              })}
                              className={`px-1.5 py-0.5 rounded border text-[10px] font-bold cursor-pointer transition hover:scale-105 ${
                                isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20' : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                              }`}
                            >
                              + {mk}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => executePortalSearch({ titleOverride: rec.role, scrollToResults: true })}
                      className="col-span-1 py-2 px-2 rounded-lg bg-[#E11D48] hover:bg-[#BE185D] text-white text-[11px] font-bold cursor-pointer transition"
                    >
                      Jobs
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/coding-lab', {
                        state: {
                          targetRole: rec.role,
                          missingSkills: rec.missing_keywords || [],
                          claimedSkills: rec.matching_keywords || [],
                          focusSkill: rec.missing_keywords?.[0] || '',
                        },
                      })}
                      className={`col-span-1 py-2 px-2 rounded-lg border text-[11px] font-bold cursor-pointer transition ${
                        isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20' : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      Coding
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/interview-lab', {
                        state: {
                          targetRole: rec.role,
                          missingSkills: rec.missing_keywords || [],
                          claimedSkills: rec.matching_keywords || [],
                        },
                      })}
                      className={`col-span-1 py-2 px-2 rounded-lg border text-[11px] font-bold cursor-pointer transition ${cardBase}`}
                    >
                      Interview
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* SECTION 2: MULTI-PORTAL SEARCH ENGINE WITH LIVE AUTOCOMPLETE          */}
      {/* ===================================================================== */}
      <section className={`p-6 sm:p-8 rounded-2xl border space-y-6 ${cardBase}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className={headingStyle}>
              <i className="fas fa-magnifying-glass text-[#E11D48]" />
              <span>Search Across {portalsCount || 'Multiple'} Live Job Platforms</span>
            </h2>
            <p className={`text-xs sm:text-sm mt-1 ${mutedStyle}`}>
              Instant filtered queries across all integrated global, startup, and Indian tech job boards.
            </p>
          </div>

          <div className={`flex gap-1.5 p-1 rounded-xl border w-fit ${subtleBox}`}>
            <button
              type="button"
              onClick={() => setSearchMethod('portal')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                searchMethod === 'portal'
                  ? 'bg-[#E11D48] text-white shadow-xs'
                  : mutedStyle
              }`}
            >
              <i className="fas fa-globe" />
              <span>Multi-Portal Search</span>
            </button>
            <button
              type="button"
              onClick={() => setSearchMethod('linkedin')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                searchMethod === 'linkedin'
                  ? 'bg-[#E11D48] text-white shadow-xs'
                  : mutedStyle
              }`}
            >
              <i className="fab fa-linkedin" />
              <span>Direct Scraper</span>
              <span
                className={`text-[10px] uppercase font-extrabold px-1.5 py-0.5 rounded ${
                  isDark ? 'bg-amber-900/60 text-amber-200' : 'bg-amber-100 text-amber-900'
                }`}
              >
                Flagged
              </span>
            </button>
          </div>
        </div>

        {/* Portal Search Mode */}
        {searchMethod === 'portal' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Role Input + Dynamic Suggestions Dropdown */}
              <div className="relative space-y-1.5">
                <label className="text-xs font-bold block">Job Title, Stack, or Keyword</label>
                <input
                  type="text"
                  placeholder="Type role or skill (e.g. Full Stack Developer, React, Python)..."
                  value={jobTitle}
                  onFocus={() => setTitleFocused(true)}
                  onBlur={() => setTimeout(() => setTitleFocused(false), 160)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') executePortalSearch();
                  }}
                  onChange={(e) => setJobTitle(e.target.value)}
                  className={inputStyle}
                />
                {titleFocused && filteredTitleSuggestions.length > 0 && (
                  <div
                    className={`absolute left-0 right-0 top-full mt-1 z-30 rounded-xl border p-1.5 max-h-56 overflow-y-auto shadow-xl ${
                      isDark ? 'bg-[#170D14] border-rose-900/55' : 'bg-white border-rose-200'
                    }`}
                  >
                    {filteredTitleSuggestions.map((item) => (
                      <button
                        key={item.text}
                        type="button"
                        onMouseDown={() => {
                          setJobTitle(item.text);
                          setTitleFocused(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between cursor-pointer ${
                          isDark ? 'hover:bg-[#2C1826] text-slate-100' : 'hover:bg-rose-50 text-[#2E0F1D]'
                        }`}
                      >
                        <span>{item.text}</span>
                        <span className="text-[10px] text-[#E11D48] font-bold">Select</span>
                      </button>
                    ))}
                  </div>
                )}

                {quickRoleChips.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {quickRoleChips.map((roleTxt) => (
                      <button
                        key={roleTxt}
                        type="button"
                        onClick={() => executePortalSearch({ titleOverride: roleTxt })}
                        className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition ${
                          jobTitle.toLowerCase() === roleTxt.toLowerCase()
                            ? 'bg-[#E11D48] border-[#E11D48] text-white'
                            : subtleBox
                        }`}
                      >
                        {roleTxt}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Location Input + Dynamic Cities/States/Modes Dropdown */}
              <div className="relative space-y-1.5">
                <label className="text-xs font-bold block">Target Location or Work Mode</label>
                <input
                  type="text"
                  placeholder="Type city, state, or Remote / Hybrid..."
                  value={location}
                  onFocus={() => setLocFocused(true)}
                  onBlur={() => setTimeout(() => setLocFocused(false), 160)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') executePortalSearch();
                  }}
                  onChange={(e) => setLocation(e.target.value)}
                  className={inputStyle}
                />
                {locFocused && filteredLocationSuggestions.length > 0 && (
                  <div
                    className={`absolute left-0 right-0 top-full mt-1 z-30 rounded-xl border p-1.5 max-h-56 overflow-y-auto shadow-xl ${
                      isDark ? 'bg-[#170D14] border-rose-900/55' : 'bg-white border-rose-200'
                    }`}
                  >
                    {filteredLocationSuggestions.map((locItem, i) => (
                      <button
                        key={`${locItem.text}-${i}`}
                        type="button"
                        onMouseDown={() => {
                          setLocation(locItem.text);
                          setLocFocused(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between cursor-pointer ${
                          isDark ? 'hover:bg-[#2C1826] text-slate-100' : 'hover:bg-rose-50 text-[#2E0F1D]'
                        }`}
                      >
                        <span>{locItem.text}</span>
                        <span className={`text-[10px] uppercase font-bold ${mutedStyle}`}>
                          {locItem.state ? `${locItem.state}` : locItem.type}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {quickLocChips.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {quickLocChips.map((locTxt) => (
                      <button
                        key={locTxt}
                        type="button"
                        onClick={() => setLocation(locTxt)}
                        className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition ${
                          location.toLowerCase() === locTxt.toLowerCase()
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : subtleBox
                        }`}
                      >
                        {locTxt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Dynamic Collapsible Filters */}
            <div>
              <button
                type="button"
                onClick={() => setShowAdvancedFilters((prev) => !prev)}
                className={`w-full rounded-xl border p-3.5 text-xs sm:text-sm font-bold flex items-center justify-between cursor-pointer transition select-none ${subtleBox}`}
              >
                <span className="inline-flex items-center gap-2">
                  <i
                    className={`fas fa-chevron-right text-xs transition-transform duration-200 ${
                      showAdvancedFilters ? 'rotate-90 text-[#E11D48]' : mutedStyle
                    }`}
                  />
                  <span>Advanced Experience, Salary &amp; Work-Type Filters</span>
                </span>
                <span className={`text-[11px] font-semibold ${mutedStyle}`}>
                  {experienceLevel} • {salaryRange} • {jobType}
                </span>
              </button>

              {showAdvancedFilters && (
                <div className={`grid grid-cols-1 sm:grid-cols-3 gap-4 mt-3 p-4 rounded-xl border ${subtleBox}`}>
                  <DarkDropdown
                    label="Experience Level"
                    value={experienceLevel}
                    onChange={setExperienceLevel}
                    options={experienceOptions}
                  />
                  <DarkDropdown
                    label="Salary Expectations"
                    value={salaryRange}
                    onChange={setSalaryRange}
                    options={salaryOptions}
                  />
                  <DarkDropdown
                    label="Employment / Work Type"
                    value={jobType}
                    onChange={setJobType}
                    options={jobTypeOptions}
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => executePortalSearch()}
                disabled={portalLoading}
                className="flex-1 min-w-[220px] interactive-press bg-[#E11D48] hover:bg-[#BE185D] text-white font-extrabold py-3.5 px-6 rounded-xl shadow-md transition flex items-center justify-center gap-2 text-sm cursor-pointer disabled:opacity-60"
              >
                <i className={`fas ${portalLoading ? 'fa-spinner fa-spin' : 'fa-magnifying-glass'}`} />
                <span>{portalLoading ? 'Searching Portals...' : `Search All ${portalsCount} Job Portals`}</span>
              </button>
              {(jobTitle || location || experienceLevel !== 'All Levels' || salaryRange !== 'All Ranges' || jobType !== 'All Types') && (
                <button
                  type="button"
                  onClick={() => {
                    setJobTitle('');
                    setLocation('');
                    setExperienceLevel('All Levels');
                    setSalaryRange('All Ranges');
                    setJobType('All Types');
                    setPortalResults(null);
                    setPortalWarning(null);
                  }}
                  className={`py-3.5 px-4 rounded-xl border text-xs font-bold cursor-pointer ${subtleBox}`}
                >
                  Clear Query
                </button>
              )}
            </div>

            {/* Recent Search History Strip */}
            {recentSearches.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={`font-bold ${mutedStyle}`}>Recent Searches:</span>
                {recentSearches.map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() =>
                      executePortalSearch({
                        titleOverride: h.title,
                        locationOverride: h.location,
                        expOverride: h.experience,
                        salOverride: h.salary,
                        typeOverride: h.type,
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${subtleBox}`}
                  >
                    {h.title} • {h.location}
                  </button>
                ))}
              </div>
            )}

            {portalWarning && <Alert type="warning" message={portalWarning} />}

            {/* Dynamic Portal Results */}
            <div ref={resultsAnchorRef} />
            {portalResults && portalResults.length > 0 && (
              <div className={`space-y-4 pt-5 border-t ${isDark ? 'border-rose-900/45' : 'border-rose-200/70'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold font-poppins">
                      Live Portal Results ({portalResults.length} Platforms)
                    </h3>
                    {querySummary && (
                      <p className={`text-xs ${mutedStyle}`}>
                        Query: <strong>{querySummary.job_title}</strong> in <strong>{querySummary.location}</strong>
                        {querySummary.experience_level && ` • ${querySummary.experience_level}`}
                        {querySummary.job_type && ` • ${querySummary.job_type}`}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyText(booleanSearchQuery, 'Copied Boolean X-Ray query to clipboard.')}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${subtleBox}`}
                      title={booleanSearchQuery}
                    >
                      <i className="fas fa-code" />
                      <span>Copy Boolean Query</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setJdPanelOpen((v) => !v)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Check JD Fit
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/coding-lab', { state: { targetRole: querySummary?.job_title || jobTitle } })}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${subtleBox}`}
                    >
                      Prep Coding
                    </button>
                  </div>
                </div>

                {activeRoleProfile && (
                  <div className={`p-4 rounded-xl border space-y-2.5 ${subtleBox}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-extrabold text-[#E11D48] uppercase tracking-wide">
                          Role Benchmark: {activeRoleProfile.role}
                        </span>
                        <span className={`text-xs ml-2 ${mutedStyle}`}>• {activeRoleProfile.category}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => navigate('/interview-lab', { state: { targetRole: activeRoleProfile.role } })}
                          className="text-xs font-bold text-[#E11D48] hover:underline cursor-pointer"
                        >
                          Practice Interview Questions →
                        </button>
                      </div>
                    </div>
                    {activeRoleProfile.required_skills?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {activeRoleProfile.required_skills.map((sk) => (
                          <button
                            key={sk}
                            type="button"
                            onClick={() => navigate('/coding-lab', { state: { targetRole: activeRoleProfile.role, missingSkills: [sk] } })}
                            className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer ${cardBase}`}
                          >
                            {sk}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {portalResults.map((portal, idx) => {
                    const isSaved = bookmarkedPortals.some((b) => b.url === portal.url);
                    return (
                      <div
                        key={portal.portal || idx}
                        className={`relative overflow-hidden rounded-2xl p-5 border flex flex-col justify-between gap-4 interactive-lift surface-card surface-hover ${subtleBox}`}
                      >
                        <div className="absolute top-0 inset-x-0 h-1" style={{ backgroundColor: portal.color || '#E11D48' }} />
                        <div className="space-y-2 pt-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <i className={`${portal.icon} text-xl`} style={{ color: portal.color || '#E11D48' }} />
                              <span className="font-extrabold text-base font-poppins">{portal.portal}</span>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                                isDark ? 'bg-[#170D14] border-rose-900/55 text-slate-300' : 'bg-white border-rose-200 text-[#BE185D]'
                              }`}
                            >
                              {portal.tag || 'Portal'}
                            </span>
                          </div>
                          <p className={`text-xs font-medium ${mutedStyle}`}>{portal.title}</p>
                          {portal.filters_applied?.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {portal.filters_applied.map((f) => (
                                <span
                                  key={f}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    isDark ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-800'
                                  }`}
                                >
                                  {f}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <a
                            href={portal.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-2 bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold rounded-xl shadow-xs inline-flex items-center gap-1.5 transition"
                          >
                            <span>Open {portal.portal} Jobs</span>
                            <i className="fas fa-arrow-up-right-from-square text-[10px]" />
                          </a>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopyText(portal.url, `Copied ${portal.portal} job link to clipboard.`)}
                              className={`px-2.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${cardBase}`}
                              title="Copy search URL"
                            >
                              <i className="fas fa-copy" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleBookmarkPortal(portal)}
                              className={`px-2.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                                isSaved ? 'bg-emerald-600 border-emerald-600 text-white' : cardBase
                              }`}
                              title={isSaved ? 'Bookmarked' : 'Bookmark portal search'}
                            >
                              <i className={`fas ${isSaved ? 'fa-bookmark' : 'fa-bookmark'}`} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Bookmarked Searches Queue */}
            {bookmarkedPortals.length > 0 && (
              <div className={`p-4 rounded-2xl border space-y-3 ${subtleBox}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase text-emerald-500">
                    Saved Portal Searches ({bookmarkedPortals.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setBookmarkedPortals([])}
                    className="text-xs font-bold text-red-500 hover:underline cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {bookmarkedPortals.map((bk, i) => (
                    <div key={bk.url || i} className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${cardBase}`}>
                      <div className="min-w-0">
                        <div className="font-bold truncate">{bk.portal}</div>
                        <div className={`text-[11px] truncate ${mutedStyle}`}>{bk.title}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={bk.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-[#E11D48] text-white text-[11px] font-bold"
                        >
                          Open
                        </a>
                        <button
                          type="button"
                          onClick={() => toggleBookmarkPortal(bk)}
                          className="px-2 py-1 rounded-lg border border-red-500/30 text-red-500 text-[11px] font-bold cursor-pointer"
                        >
                          <i className="fas fa-xmark" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* LinkedIn Scraper Subtab (Fixed Payload + Clean Feature-Flag Handling) */}
        {searchMethod === 'linkedin' && (
          <div className="space-y-4">
            <div
              className={`p-4 rounded-xl border text-xs sm:text-sm flex items-start gap-3 ${
                isDark
                  ? 'border-amber-500/35 bg-amber-950/30 text-amber-200'
                  : 'border-amber-300 bg-amber-50 text-amber-900'
              }`}
            >
              <i className="fas fa-circle-info text-base mt-0.5 text-amber-500" />
              <div className="space-y-1">
                <p className="font-bold">Direct Browser Scraper (Environment Feature-Flagged)</p>
                <p className="text-xs opacity-90">
                  Direct headless LinkedIn scraping requires <code>ENABLE_LINKEDIN_SCRAPER=True</code> and Selenium Chrome. Multi-Portal Search works instantly in all environments.
                </p>
              </div>
            </div>

            <form onSubmit={handleLinkedInSearch} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-1">
                  <label className="text-xs font-bold mb-1.5 block">Job Titles</label>
                  <input
                    type="text"
                    placeholder="e.g. Data Scientist, React Developer"
                    value={linkedInTitle}
                    onChange={(e) => setLinkedInTitle(e.target.value)}
                    className={inputStyle}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold mb-1.5 block">Location</label>
                  <input
                    type="text"
                    placeholder="e.g. Bangalore, India, Remote"
                    value={linkedInLocation}
                    onChange={(e) => setLinkedInLocation(e.target.value)}
                    className={inputStyle}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold mb-1.5 block">Max Results (1-10)</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={linkedInCount}
                    onChange={(e) => setLinkedInCount(e.target.value)}
                    className={inputStyle}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={linkedInPolling}
                className="w-full bg-[#0A66C2] hover:bg-[#084e96] text-white font-bold py-3 px-6 rounded-xl shadow-md transition flex items-center justify-center gap-2 text-sm cursor-pointer disabled:opacity-60"
              >
                <i className="fab fa-linkedin" />
                <span>{linkedInPolling ? 'Scraping LinkedIn Live...' : 'Run Direct LinkedIn Scraper'}</span>
              </button>
            </form>

            {linkedInPolling && linkedInStatus && (
              <div className={`p-4 rounded-xl border space-y-2 ${subtleBox}`}>
                <div className="flex justify-between items-center text-xs font-bold">
                  <span className="text-[#E11D48]">{linkedInStatus.step}</span>
                  <span>{linkedInStatus.progress}%</span>
                </div>
                <ProgressBar progress={linkedInStatus.progress} />
              </div>
            )}

            {linkedInError && (
              <div className="space-y-3">
                <Alert type="error" message={linkedInError} />
                {linkedInDemoBlocked && (
                  <button
                    type="button"
                    onClick={() =>
                      executePortalSearch({
                        titleOverride: linkedInTitle || jobTitle || 'Software Engineer',
                        locationOverride: linkedInLocation || 'India',
                        scrollToResults: true,
                      })
                    }
                    className="px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold cursor-pointer"
                  >
                    Switch to {portalsCount}-Portal Search for &ldquo;{linkedInTitle || jobTitle || 'Software Engineer'}&rdquo;
                  </button>
                )}
              </div>
            )}

            {linkedInStatus?.result?.jobs && (
              <div className="space-y-3 pt-4 border-t border-rose-500/20">
                <div className="text-xs font-bold text-emerald-500">
                  Found {linkedInStatus.result.count} LinkedIn listings
                </div>
                {linkedInStatus.result.jobs.map((job, idx) => (
                  <div key={idx} className={`rounded-xl p-4 border space-y-2 ${subtleBox}`}>
                    <div className="font-bold text-sm">{job.title} — {job.company}</div>
                    <div className={`text-xs ${mutedStyle}`}>{job.location}</div>
                    {job.description && <p className={`text-xs line-clamp-3 ${mutedStyle}`}>{job.description}</p>}
                    <a
                      href={job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block px-3.5 py-1.5 bg-[#0A66C2] text-white text-xs font-bold rounded-lg"
                    >
                      Apply on LinkedIn
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* PRE-APPLY JOB DESCRIPTION (JD) FIT CHECKER                            */}
      {/* ===================================================================== */}
      <section className={`p-6 sm:p-8 rounded-2xl border space-y-4 ${cardBase}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className={headingStyle}>
              <i className="fas fa-clipboard-check text-emerald-500" />
              <span>Pre-Apply Job Description (JD) Fit Checker</span>
            </h2>
            <p className={`text-xs mt-0.5 ${mutedStyle}`}>
              Paste any job listing description before applying to verify your exact keyword match against the active resume.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setJdPanelOpen((v) => !v)}
            className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer shrink-0 ${
              jdPanelOpen ? 'bg-[#E11D48] border-[#E11D48] text-white' : subtleBox
            }`}
          >
            {jdPanelOpen ? 'Collapse Checker' : 'Open JD Fit Checker'}
          </button>
        </div>

        {jdPanelOpen && (
          <div className="space-y-4 pt-2">
            <textarea
              rows={4}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste full job description requirements (e.g., Looking for a Backend Developer with Python, Django, PostgreSQL, Docker, AWS, REST APIs, Redis)..."
              className={inputStyle}
            />
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={jdFitLoading}
                onClick={handleEvaluateJdFit}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <i className={`fas ${jdFitLoading ? 'fa-spinner fa-spin' : 'fa-bolt'}`} />
                <span>{jdFitLoading ? 'Scoring JD Fit...' : 'Evaluate Pre-Apply Fit'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setJdText(
                    `Role: ${jobTitle.trim() || 'Full Stack Developer'}. Requirements: 2+ years building production web apps with React, TypeScript, Python, Django REST Framework, PostgreSQL, Docker, CI/CD pipelines, and AWS cloud services.`
                  )
                }
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${subtleBox}`}
              >
                Insert Sample JD
              </button>
            </div>

            {jdFitError && <Alert type="warning" message={jdFitError} />}

            {jdFitResult && (
              <div className={`p-5 rounded-2xl border space-y-4 ${subtleBox}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase text-emerald-500">{jdFitResult.verdict}</div>
                    <div className="text-sm font-extrabold">
                      Comparing {jdFitResult.resume_name} against {jdFitResult.target_role}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-black text-[#E11D48] tabular-nums">{jdFitResult.match_score}%</span>
                    <div className={`text-[10px] font-bold uppercase ${mutedStyle}`}>JD Keyword Coverage</div>
                  </div>
                </div>

                <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-rose-100'}`}>
                  <div
                    className="h-full rounded-full transition-[width,transform,background-color,opacity] duration-300 ease-ui-out"
                    style={{
                      width: `${Math.min(100, Math.max(4, Number(jdFitResult.match_score || 0)))}%`,
                      backgroundColor: jdFitResult.match_score >= 75 ? '#059669' : jdFitResult.match_score >= 50 ? '#E11D48' : '#D97706',
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className={`p-3.5 rounded-xl border space-y-2 ${cardBase}`}>
                    <div className="font-extrabold text-emerald-500 uppercase text-[11px]">
                      Matched JD Keywords ({jdFitResult.matched_skills?.length || 0})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {jdFitResult.matched_skills?.length > 0 ? (
                        jdFitResult.matched_skills.map((s) => (
                          <span
                            key={s}
                            className={`px-2 py-0.5 rounded font-bold ${
                              isDark ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            {s}
                          </span>
                        ))
                      ) : (
                        <span className={mutedStyle}>No overlapping keywords detected yet.</span>
                      )}
                    </div>
                  </div>

                  <div className={`p-3.5 rounded-xl border space-y-2 ${cardBase}`}>
                    <div className="font-extrabold text-amber-500 uppercase text-[11px]">
                      Missing JD Keywords ({jdFitResult.missing_skills?.length || 0})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {jdFitResult.missing_skills?.length > 0 ? (
                        jdFitResult.missing_skills.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => navigate('/coding-lab', { state: { targetRole: jdFitResult.target_role, missingSkills: [s] } })}
                            className={`px-2 py-0.5 rounded border font-bold cursor-pointer ${
                              isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
                            }`}
                          >
                            + {s}
                          </button>
                        ))
                      ) : (
                        <span className="text-emerald-500 font-bold">All detected JD keywords covered!</span>
                      )}
                    </div>
                  </div>
                </div>

                {jdFitResult.action_tips?.length > 0 && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <ul className={`text-xs list-disc pl-4 space-y-1 ${mutedStyle}`}>
                      {jdFitResult.action_tips.map((tip, i) => (
                        <li key={i}>{tip}</li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      disabled={tailoringId === 'jd'}
                      onClick={() =>
                        handleTailorInBuilder({
                          itemId: 'jd',
                          role: jdFitResult.target_role,
                          description: jdText.trim(),
                          missingSkills: jdFitResult.missing_skills || [],
                        })
                      }
                      className="px-3.5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
                    >
                      <i className={`fas ${tailoringId === 'jd' ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} />
                      <span>{tailoringId === 'jd' ? 'Loading...' : 'Auto-Tailor Resume in Builder'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* SECTION 2B: REAL LIVE OPEN JOB LISTINGS + AUTO RESUME FIT %           */}
      {/* ===================================================================== */}
      <section className={`p-6 sm:p-8 rounded-2xl border space-y-5 ${cardBase}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Public Job Feeds (Remotive + Arbeitnow)
              </span>
              {liveJobsSources.length > 0 && (
                <span className={`text-[11px] font-semibold ${mutedStyle}`}>
                  Active: {liveJobsSources.join(' • ')}
                </span>
              )}
            </div>
            <h2 className={headingStyle}>
              <i className="fas fa-bolt text-emerald-500" />
              <span>Real Open Job Listings &amp; Auto Resume Match</span>
            </h2>
            <p className={`text-xs sm:text-sm mt-1 ${mutedStyle}`}>
              Fetch real company job openings, inspect your live resume JD fit %, save to Application Tracker, or auto-tailor a resume version for any role.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={liveJobsQuery}
              onChange={(e) => setLiveJobsQuery(e.target.value)}
              placeholder="e.g. React, Python, DevOps, Data..."
              className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold w-52 sm:w-60 ${
                isDark ? 'bg-[#120910] border-rose-900/50 text-white' : 'bg-white border-rose-200 text-[#2E0F1D]'
              }`}
            />
            <label className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 cursor-pointer ${subtleBox}`}>
              <input
                type="checkbox"
                checked={liveJobsRemoteOnly}
                onChange={(e) => setLiveJobsRemoteOnly(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#E11D48]"
              />
              <span>Remote Only</span>
            </label>
            <button
              type="button"
              disabled={liveJobsLoading}
              onClick={() => fetchLiveOpenJobs()}
              className="interactive-press min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <i className={`fas ${liveJobsLoading ? 'fa-spinner fa-spin' : 'fa-satellite-dish'}`} />
              <span>{liveJobsLoading ? 'Fetching Live Jobs...' : 'Fetch Live Openings'}</span>
            </button>
          </div>
        </div>

        {liveJobsWarnings.length > 0 && (
          <div className={`px-3.5 py-2 rounded-xl border text-[11px] font-semibold ${
            isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}>
            Feed notice: {liveJobsWarnings.join(' | ')}
          </div>
        )}

        {liveJobs.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {liveJobs.map((job) => (
              <div key={job.id} className={`p-4 rounded-xl border flex flex-col justify-between gap-3 surface-card surface-hover ${subtleBox}`}>
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-sm font-poppins line-clamp-1">{job.title}</h3>
                      <p className={`text-xs font-semibold truncate ${mutedStyle}`}>
                        {job.company} • {job.location}
                      </p>
                    </div>
                    {job.match_score !== null && job.match_score !== undefined ? (
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums shrink-0 text-white ${
                        job.match_score >= 70 ? 'bg-emerald-600' : job.match_score >= 45 ? 'bg-[#E11D48]' : 'bg-amber-600'
                      }`}>
                        {job.match_score}% fit
                      </span>
                    ) : (
                      <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${cardBase}`}>
                        {job.source}
                      </span>
                    )}
                  </div>

                  <p className={`text-[11px] leading-relaxed line-clamp-2 ${mutedStyle}`}>{job.snippet}</p>

                  {job.matched_skills?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {job.matched_skills.slice(0, 4).map((sk) => (
                        <span key={sk} className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          isDark ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-800'
                        }`}>
                          ✓ {sk}
                        </span>
                      ))}
                    </div>
                  )}

                  {job.missing_skills?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {job.missing_skills.slice(0, 4).map((mk) => (
                        <button
                          key={mk}
                          type="button"
                          onClick={() => navigate('/coding-lab', {
                            state: { targetRole: job.title, focusSkill: mk, missingSkills: job.missing_skills },
                          })}
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold cursor-pointer ${
                            isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
                          }`}
                        >
                          + {mk}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  <button
                    type="button"
                    disabled={tailoringId === job.id}
                    onClick={() =>
                      handleTailorInBuilder({
                        itemId: job.id,
                        role: job.title,
                        company: job.company,
                        description: job.description || job.snippet,
                        missingSkills: job.missing_skills || [],
                      })
                    }
                    className="py-1.5 px-2 rounded-lg bg-[#E11D48] hover:bg-[#BE185D] text-white text-[10px] font-bold cursor-pointer truncate"
                  >
                    {tailoringId === job.id ? '...' : 'Tailor Resume'}
                  </button>
                  <button
                    type="button"
                    disabled={trackingJobId === job.id}
                    onClick={() => handleTrackLiveJob(job)}
                    className={`py-1.5 px-2 rounded-lg border text-[10px] font-bold cursor-pointer truncate ${
                      isDark ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    {trackingJobId === job.id ? 'Saving...' : 'Track Job'}
                  </button>
                  <a
                    href={job.url || '#'}
                    target="_blank"
                    rel="noreferrer"
                    className={`py-1.5 px-2 rounded-lg border text-[10px] font-bold text-center inline-flex items-center justify-center gap-1 ${cardBase}`}
                  >
                    <span>Apply</span>
                    <i className="fas fa-arrow-up-right-from-square text-[9px]" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className={`p-6 rounded-2xl border border-dashed text-center space-y-2 ${subtleBox}`}>
            <p className={`text-xs ${mutedStyle}`}>
              Click <strong>Fetch Live Openings</strong> above to pull real remote &amp; hybrid roles from Remotive &amp; Arbeitnow scored directly against your resume.
            </p>
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* SECTION 2C: PERSONAL JOB APPLICATION PIPELINE TRACKER                 */}
      {/* ===================================================================== */}
      <JobApplicationTracker
        refreshKey={trackerRefreshKey}
        defaultResumeId={selectedResumeId || savedResumes[0]?.id || ''}
        onTailorApplication={(app) =>
          handleTailorInBuilder({
            itemId: `app_${app.id}`,
            role: app.role_title,
            company: app.company_name,
            description: app.notes || `${app.role_title} at ${app.company_name}`,
            missingSkills: [],
          })
        }
      />

      {/* ===================================================================== */}
      {/* SECTION 3: LIVE JOB MARKET INSIGHTS & INTERACTIVE SALARY CHARTS       */}
      {/* ===================================================================== */}
      <section className={`p-6 sm:p-8 rounded-2xl border space-y-6 ${cardBase}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className={headingStyle}>
              <i className="fas fa-chart-line text-emerald-500" />
              <span>Live Job Market Intelligence</span>
            </h2>
            <p className={`text-xs mt-0.5 ${mutedStyle}`}>
              Click any skill, hiring hub, or salary role below to search live portals immediately.
            </p>
          </div>

          <div className={`p-1 rounded-xl border inline-flex gap-1 ${subtleBox}`}>
            {[
              { id: 'trending', label: `Trending Skills (${insights.trending_skills?.length || 0})` },
              { id: 'locations', label: `Hiring Hubs (${insights.top_locations?.length || 0})` },
              { id: 'salary', label: `Salary Benchmarks (${insights.salary_insights?.length || 0})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInsightsTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                  insightsTab === tab.id ? 'bg-[#E11D48] text-white' : mutedStyle
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Subtab 1: Trending Skills + Plotly Demand Growth */}
        {insightsTab === 'trending' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              {(insights.trending_skills || []).map((skill, idx) => (
                <button
                  key={skill.name || idx}
                  type="button"
                  onClick={() => executePortalSearch({ titleOverride: skill.name, scrollToResults: true })}
                  className={`p-4 rounded-xl border text-left hover:-translate-y-0.5 hover:border-[#E11D48]/60 transition cursor-pointer space-y-2 ${subtleBox}`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm ${
                        isDark ? 'bg-[#170D14] text-[#E11D48]' : 'bg-rose-100 text-[#BE185D]'
                      }`}
                    >
                      <i className={skill.icon || 'fas fa-bolt'} />
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[11px] font-black">
                      {skill.growth}
                    </span>
                  </div>
                  <div className="font-extrabold text-sm font-poppins">{skill.name}</div>
                  <div className="text-[10px] font-bold text-[#E11D48]">Click to Search Portals →</div>
                </button>
              ))}
            </div>

            <div className={`lg:col-span-5 p-4 rounded-xl border ${subtleBox}`}>
              <div className="text-xs font-extrabold uppercase tracking-wide mb-2 text-[#E11D48]">
                Demand Growth Comparison (%)
              </div>
              {insights.trending_skills?.length > 0 ? (
                <Plot
                  data={[
                    {
                      type: 'bar',
                      orientation: 'h',
                      y: [...insights.trending_skills].reverse().map((s) => s.name),
                      x: [...insights.trending_skills].reverse().map((s) => Number(String(s.growth).replace(/[^\d.]/g, '')) || 0),
                      marker: { color: '#E11D48' },
                    },
                  ]}
                  layout={{ ...plotlyBaseLayout, height: 320, xaxis: { title: 'Growth (%)', gridcolor: plotlyGridColor } }}
                  config={{ displayModeBar: false, responsive: true }}
                  className="w-full"
                />
              ) : (
                <EmptyState icon="fa-chart-bar" text="No market insight records available." />
              )}
            </div>
          </div>
        )}

        {/* Subtab 2: Top Locations + Interactive State-to-City Explorer */}
        {insightsTab === 'locations' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 stagger-children">
              {(insights.top_locations || []).map((loc, idx) => (
                <button
                  key={loc.name || idx}
                  type="button"
                  onClick={() =>
                    executePortalSearch({
                      titleOverride: jobTitle.trim() || 'Software Engineer',
                      locationOverride: loc.name,
                      scrollToResults: true,
                    })
                  }
                  className={`p-4 rounded-xl border text-center hover:-translate-y-0.5 hover:border-emerald-500/60 transition cursor-pointer space-y-2 ${subtleBox}`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center text-base mx-auto ${
                      isDark ? 'bg-[#170D14] text-emerald-400' : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    <i className={loc.icon || 'fas fa-city'} />
                  </div>
                  <div className="font-extrabold text-sm">{loc.name}</div>
                  <div className={`text-xs font-semibold ${mutedStyle}`}>{loc.jobs} jobs</div>
                </button>
              ))}
            </div>

            {statesList.length > 0 && (
              <div className={`p-5 rounded-xl border space-y-3.5 ${subtleBox}`}>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wide text-[#E11D48]">
                      Browse Regional Hiring Cities by State ({statesList.length} States)
                    </div>
                    <p className={`text-xs ${mutedStyle}`}>
                      Select any state to search regional tech and corporate hubs across all job portals.
                    </p>
                  </div>
                  <div className="w-full sm:w-64">
                    <DarkDropdown
                      label="Select State"
                      value={selectedState}
                      onChange={setSelectedState}
                      options={statesList}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(citiesByState[selectedState] || []).map((cityName) => (
                    <button
                      key={cityName}
                      type="button"
                      onClick={() =>
                        executePortalSearch({
                          titleOverride: jobTitle.trim() || 'Software Engineer',
                          locationOverride: cityName,
                          scrollToResults: true,
                        })
                      }
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition hover:border-emerald-500 ${cardBase}`}
                    >
                      Search in {cityName}
                    </button>
                  ))}
                  {selectedState && (
                    <button
                      type="button"
                      onClick={() =>
                        executePortalSearch({
                          titleOverride: jobTitle.trim() || 'Software Engineer',
                          locationOverride: selectedState,
                          scrollToResults: true,
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold cursor-pointer"
                    >
                      Search Statewide ({selectedState})
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Subtab 3: All 12 Salary Benchmarks + Plotly LPA Range Chart */}
        {insightsTab === 'salary' && (
          <div className="space-y-5">
            {insights.salary_insights?.length > 0 && (
              <div className={`p-4 rounded-xl border ${subtleBox}`}>
                <div className="text-xs font-extrabold uppercase tracking-wide mb-2 text-emerald-500">
                  Compensation Floor vs Ceiling (LPA)
                </div>
                <Plot
                  data={[
                    {
                      type: 'bar',
                      name: 'Min LPA',
                      x: insights.salary_insights.map((s) => s.role),
                      y: insights.salary_insights.map((s) => parseSalaryRangeNumbers(s.range || s.salary).min),
                      marker: { color: '#E11D48' },
                    },
                    {
                      type: 'bar',
                      name: 'Max LPA',
                      x: insights.salary_insights.map((s) => s.role),
                      y: insights.salary_insights.map((s) => parseSalaryRangeNumbers(s.range || s.salary).max),
                      marker: { color: '#059669' },
                    },
                  ]}
                  layout={{
                    ...plotlyBaseLayout,
                    barmode: 'group',
                    margin: { t: 16, r: 16, b: 95, l: 42 },
                    height: 290,
                    legend: { orientation: 'h', y: 1.15 },
                    xaxis: { tickangle: -25, gridcolor: plotlyGridColor },
                    yaxis: { title: 'LPA (₹ Lakhs/yr)', gridcolor: plotlyGridColor },
                  }}
                  config={{ displayModeBar: false, responsive: true }}
                  className="w-full"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 stagger-children">
              {(insights.salary_insights || []).map((sal, idx) => (
                <button
                  key={sal.role || idx}
                  type="button"
                  onClick={() => executePortalSearch({ titleOverride: sal.role, scrollToResults: true })}
                  className={`p-4 rounded-xl border text-left hover:translate-x-0.5 hover:border-[#E11D48]/60 transition cursor-pointer space-y-2 ${subtleBox}`}
                  style={{ borderLeftWidth: '4px', borderLeftColor: '#E11D48' }}
                >
                  <div className="font-extrabold text-sm font-poppins leading-snug">{sal.role}</div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#E11D48] text-white text-xs font-extrabold">
                      ₹ {sal.range || sal.salary}
                    </span>
                    <span className={`text-[11px] font-semibold ${mutedStyle}`}>{sal.experience}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* SECTION 4: DYNAMIC FEATURED COMPANIES EXPLORER                        */}
      {/* ===================================================================== */}
      <section className={`p-6 sm:p-8 rounded-2xl border space-y-6 ${cardBase}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className={headingStyle}>
              <i className="fas fa-building text-[#E11D48]" />
              <span>Featured Hiring Companies ({filteredCompanies.length})</span>
            </h2>
            <p className={`text-xs mt-0.5 ${mutedStyle}`}>
              Jump straight to verified official career portals or run targeted role searches for any organization.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-64">
              <i className={`fas fa-magnifying-glass text-xs absolute left-3.5 top-1/2 -translate-y-1/2 ${mutedStyle}`} />
              <input
                type="text"
                value={companySearch}
                onChange={(e) => setCompanySearch(e.target.value)}
                placeholder="Filter by name, AI/ML, Cloud..."
                className={`${inputStyle} pl-9`}
              />
            </div>
          </div>
        </div>

        {/* Company Category Tabs */}
        <div className={`flex flex-wrap border-b gap-5 text-xs sm:text-sm font-bold ${isDark ? 'border-rose-900/45' : 'border-rose-200/70'}`}>
          {companyGroups.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCompanyCategory(cat)}
              className={`pb-2.5 transition-colors cursor-pointer ${
                companyCategory === cat
                  ? 'text-[#E11D48] border-b-2 border-[#E11D48]'
                  : `${mutedStyle} border-b-2 border-transparent`
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {filteredCompanies.length === 0 ? (
          <EmptyState icon="fa-building" text="No companies matched your current search or category filter." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredCompanies.map((c, idx) => (
              <div
                key={c.name || idx}
                className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 interactive-lift surface-card surface-hover hover:border-[#E11D48]/50 ${subtleBox}`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <i className={`${c.icon} text-2xl`} style={{ color: c.color }} />
                      <h3 className="text-base font-extrabold font-poppins">{c.name}</h3>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${cardBase}`}>
                      {c.group}
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed line-clamp-3 ${mutedStyle}`}>{c.description}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(c.categories || []).map((tag) => (
                      <span
                        key={tag}
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          isDark ? 'bg-[#170D14] text-rose-300 border border-rose-900/55' : 'bg-rose-50 text-[#BE185D] border border-rose-200'
                        }`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={c.careers_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 px-3 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold text-center inline-flex items-center justify-center gap-1.5"
                  >
                    <span>Careers</span>
                    <i className="fas fa-arrow-up-right-from-square text-[10px]" />
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      executePortalSearch({
                        titleOverride: `${jobTitle.trim() || c.categories?.[0] || 'Software Engineer'} ${c.name}`,
                        scrollToResults: true,
                      })
                    }
                    className={`py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer ${cardBase}`}
                  >
                    Find Roles
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Clean Footer */}
      <footer className="text-center pt-4 pb-2 space-y-1 select-none">
        <p className={`text-xs sm:text-sm font-bold tracking-tight font-poppins ${isDark ? 'text-slate-200' : 'text-[#2E0F1D]'}`}>
          Smart AI Resume Analyzer &amp; Career Architect • React, Django &amp; SkillMatch-FL
        </p>
        <p className={`text-[11px] sm:text-xs font-medium ${mutedStyle}`}>
          Real-Time Multi-Portal Job Intelligence • Resume-Matched Discovery
        </p>
      </footer>
    </div>
  );
}
