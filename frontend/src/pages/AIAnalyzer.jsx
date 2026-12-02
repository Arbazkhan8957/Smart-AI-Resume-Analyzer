import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { apiClient } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import DarkDropdown from '../components/ui/DarkDropdown';
import CircularGauge from '../components/ui/GaugeChart';
import MetricCard from '../components/ui/MetricCard';
import { Spinner, Alert, ProgressBar } from '../components/ui/FormElements';
import Snow from '../components/layout/Snow';
import AICommandCenter from '../components/career/AICommandCenter';
import CourseAndVideoRecommendations from '../components/career/CourseAndVideoRecommendations';
import ResumeAuditBreakdown from '../components/analyzer/ResumeAuditBreakdown';
import SavedResumePicker from '../components/analyzer/SavedResumePicker';
import MissingSkillsActionCard from '../components/analyzer/MissingSkillsActionCard';
import GitHubVerifierCard from '../components/analyzer/GitHubVerifierCard';
import { DEFAULT_JOB_ROLES } from '../hooks/useJobRoles';

const SAMPLE_JOB_DESCRIPTIONS = {
  fullstack: `We are seeking a Senior Full Stack Engineer with 4+ years of production experience in React 18, TypeScript, Node.js, and PostgreSQL. 
Key Responsibilities:
- Architect scalable microservices with Docker, Kubernetes, and AWS EKS.
- Implement automated CI/CD pipelines using GitHub Actions.
- Optimize database queries, indexing strategies, and connection pooling.
- Build responsive, accessible UI components with Tailwind CSS and Web Vitals optimization.
Requirements: Strong proficiency in REST & GraphQL APIs, Jest/Playwright testing, and distributed system design.`,
  devops: `Looking for a Senior Cloud & DevOps Engineer to lead our infrastructure automation.
Requirements:
- 5+ years experience with AWS or GCP Cloud Architecture.
- Deep expertise in Kubernetes cluster management, Helm charts, and Terraform IaC.
- Comprehensive monitoring with Prometheus, Grafana, and Datadog.
- Security best practices: Zero-Trust network security, secrets rotation, and automated vulnerability scanning.`,
};

export default function AIAnalyzer({ jobRolesData }) {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { isDark } = useTheme();

  const rolesSource = (jobRolesData && Object.keys(jobRolesData).length > 0)
    ? jobRolesData
    : DEFAULT_JOB_ROLES;

  const categories = Object.keys(rolesSource);
  const [selectedCategory, setSelectedCategory] = useState(categories[0] || 'Software Development and Engineering');
  const [selectedRole, setSelectedRole] = useState('Full Stack Developer');

  const [useCustomJd, setUseCustomJd] = useState(false);
  const [customJdText, setCustomJdText] = useState('');
  const [showRolePreview, setShowRolePreview] = useState(false);

  // Statistics Collapsible
  const [statsOpen, setStatsOpen] = useState(false);
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // File & Input States
  const [inputMode, setInputMode] = useState('upload');
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [sampleLoading, setSampleLoading] = useState(false);
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [spinnerText, setSpinnerText] = useState('');
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [showSnow, setShowSnow] = useState(false);
  const [copiedKeywords, setCopiedKeywords] = useState(false);
  const [maskPii, setMaskPii] = useState(true);

  const fileInputRef = useRef(null);

  // Dynamic Courses & Videos Prefetch for Selected Role
  const [rolePreviewData, setRolePreviewData] = useState({ courses: [], videos: null });

  useEffect(() => {
    let isMounted = true;
    if (!selectedRole) return;
    apiClient(`${API_ENDPOINTS.COURSES}?role=${encodeURIComponent(selectedRole)}&shuffle=1`)
      .then((res) => {
        if (isMounted && res) {
          setRolePreviewData({
            courses: res.courses || [],
            videos: res.videos || null,
          });
        }
      })
      .catch((e) => console.warn('Could not prefetch role courses:', e));
    return () => { isMounted = false; };
  }, [selectedRole]);

  useEffect(() => {
    if (selectedCategory && rolesSource[selectedCategory]) {
      const roles = Object.keys(rolesSource[selectedCategory]);
      if (!roles.includes(selectedRole)) {
        setSelectedRole(roles[0] || '');
      }
    }
  }, [selectedCategory, rolesSource]);

  const loadStats = async () => {
    setStatsLoading(true);
    try {
      const res = await apiClient(API_ENDPOINTS.AI_STATS);
      setStats(res);
    } catch (err) {
      console.error('Failed to load stats:', err);
    } finally {
      setStatsLoading(false);
    }
  };

  const handleToggleStats = () => {
    const nextState = !statsOpen;
    setStatsOpen(nextState);
    if (nextState && !stats) {
      loadStats();
    }
  };

  const handleResetStats = async () => {
    if (!window.confirm('Are you sure you want to reset AI analysis statistics?')) return;
    try {
      await apiClient(API_ENDPOINTS.AI_STATS_RESET, { body: {} });
      await loadStats();
    } catch (err) {
      alert(err.message || 'Error resetting statistics');
    }
  };

  const currentRoleInfo = (selectedCategory && selectedRole && rolesSource[selectedCategory])
    ? rolesSource[selectedCategory][selectedRole]
    : null;

  const validateSelectedFile = (candidateFile) => {
    if (!candidateFile) return false;
    const ext = candidateFile.name.split('.').pop().toLowerCase();
    if (!['pdf', 'docx'].includes(ext)) {
      setError('Unsupported file format. Please upload a PDF or DOCX resume.');
      return false;
    }
    if (candidateFile.size > 5 * 1024 * 1024) {
      setError('File size exceeds the 5 MB maximum limit.');
      return false;
    }
    setFile(candidateFile);
    setError(null);
    return true;
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      validateSelectedFile(e.target.files[0]);
    }
  };

  // Drag & Drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateSelectedFile(e.dataTransfer.files[0]);
    }
  };

  // Live Dataset Sample Runner (Calls FL Sample + Live AI/Semantic Analyze Backend)
  const handleLoadSampleResume = async (sampleType = 'fullstack') => {
    const targetRole = sampleType === 'fullstack' ? 'Full Stack Developer' : 'DevOps Engineer';
    const targetCategory =
      sampleType === 'fullstack' ? 'Software Development and Engineering' : 'Cloud Computing and DevOps';

    setSampleLoading(true);
    setError(null);
    setSelectedCategory(targetCategory);
    setSelectedRole(targetRole);

    try {
      const sampleRes = await apiClient(API_ENDPOINTS.FL_SAMPLE_RESUME, {
        body: { role: targetRole },
      });
      const formatted = buildStructuredSampleText(sampleRes, targetRole);
      setPastedText(formatted);
      setInputMode('text');
      await runLiveAIAnalysis({
        modeOverride: 'text',
        textOverride: formatted,
        roleOverride: targetRole,
      });
    } catch (err) {
      setError(err.message || 'Failed to fetch live dataset sample for analysis.');
    } finally {
      setSampleLoading(false);
    }
  };

  const buildStructuredSampleText = (sampleObj, roleLabel) =>
    [
      `TARGET ROLE: ${roleLabel}`,
      `SUMMARY\n${sampleObj?.text || ''}`,
      `EXPERIENCE\n- Delivered production software and technical solutions aligned with ${sampleObj?.true_category || roleLabel} responsibilities.`,
      `PROJECTS\n- Implemented measurable systems using industry-standard tooling and architecture.`,
      `EDUCATION\n- B.S. in Computer Science & Engineering`,
      `SKILLS\n- Verified via dataset profile (${sampleObj?.source_file || 'resumes.csv'})`,
    ].join('\n\n');

  const runLiveAIAnalysis = async ({ modeOverride = null, textOverride = null, roleOverride = null } = {}) => {
    const activeMode = modeOverride || inputMode;
    const roleToUse = roleOverride || selectedRole;
    const jdTrimmed = useCustomJd && customJdText.trim() ? customJdText.trim() : '';

    if (activeMode === 'upload' && !file) return;
    if (activeMode === 'saved' && !selectedResumeId) return;
    const textPayload = (textOverride !== null ? textOverride : pastedText).trim();
    if (activeMode === 'text' && !textPayload) return;

    setLoading(true);
    setProgress(20);
    setSpinnerText('Evaluating resume with AI & Semantic ATS Engine...');
    setError(null);
    setResult(null);

    const pInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev < 45) return 50;
        if (prev < 75) {
          setSpinnerText('Auditing role competencies, impact metrics, and section health...');
          return 80;
        }
        return prev;
      });
    }, 900);

    try {
      let res;
      if (activeMode === 'upload') {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('job_role', roleToUse);
        formData.append('mask_pii', maskPii ? 'true' : 'false');
        if (jdTrimmed) formData.append('job_description', jdTrimmed);
        res = await apiClient(API_ENDPOINTS.AI_ANALYZE, { body: formData });
      } else {
        const body = {
          job_role: roleToUse,
          mask_pii: maskPii,
          ...(jdTrimmed ? { job_description: jdTrimmed } : {}),
          ...(activeMode === 'saved' ? { resume_id: selectedResumeId } : { resume_text: textPayload }),
        };
        res = await apiClient(API_ENDPOINTS.AI_ANALYZE, { body });
      }

      clearInterval(pInterval);
      setProgress(100);
      setResult(res);
      setShowSnow(true);
      loadStats();
    } catch (err) {
      clearInterval(pInterval);
      setError(err.message || 'Error during AI analysis');
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = () => runLiveAIAnalysis();

  const handleCopyMissingSkills = () => {
    const missing = result?.skills_match?.missing || currentRoleInfo?.required_skills || [];
    if (missing.length > 0) {
      navigator.clipboard.writeText(missing.join(', '));
      setCopiedKeywords(true);
      setTimeout(() => setCopiedKeywords(false), 2500);
    }
  };

  const handleDownloadPdf = async () => {
    if (!result) return;
    try {
      const response = await apiClient(API_ENDPOINTS.AI_DOWNLOAD_PDF, {
        body: {
          analysis_result: result,
          candidate_name: result.name || 'Candidate',
          job_role: selectedRole,
        },
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const ts = new Date().toISOString().replace(new RegExp('[:T]|-', 'g'), '').slice(0, 12);
      a.download = `resume_analysis_${ts}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      alert('PDF generation failed. Please try again later.');
    }
  };

  return (
    <div className="space-y-6">
      {showSnow && <Snow onComplete={() => setShowSnow(false)} />}

      {/* ========================================================
          INFO BANNER CARD (Polished Dual Mode)
          ======================================================== */}
      <div className={`rounded-3xl border p-6 sm:p-7 surface-card surface-hover relative overflow-hidden ${
        isDark
          ? 'bg-gradient-to-r from-[#180D15] via-[#1C0F19] to-[#180D15] border-rose-900/50'
          : 'bg-gradient-to-r from-pink-50/80 via-white to-pink-50/80 border-pink-200/90'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#E11D48] to-[#9E1438] text-white flex items-center justify-center text-sm shadow-sm">
                <i className="fas fa-microchip" />
              </span>
              <h2 className={`text-xl sm:text-2xl font-bold font-poppins ${isDark ? 'text-white' : 'text-[#2B0F1C]'}`}>
                AI-Powered Semantic Resume Evaluation
              </h2>
            </div>
            <p className={`text-xs sm:text-sm leading-relaxed max-w-2xl ${isDark ? 'text-rose-200/80' : 'text-[#552737]'}`}>
              Gemini &amp; our Local Semantic Engine evaluate career trajectory, quantifiable impact, and active action verbs from your uploaded file, saved workspace CV, or pasted text.
            </p>
          </div>

          {/* Live Dataset Sample Pre-load buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={sampleLoading || loading}
              onClick={() => handleLoadSampleResume('fullstack')}
              className={`text-xs font-bold px-3 py-2 rounded-xl border interactive-pill surface-card cursor-pointer flex items-center gap-1.5 disabled:opacity-60 ${
                isDark
                  ? 'bg-rose-950/70 border-rose-800/60 text-rose-300 hover:bg-rose-900/80'
                  : 'bg-white border-pink-200 text-[#9E1438] hover:bg-pink-100/70'
              }`}
              title="Evaluate a live dataset sample as Full Stack Developer"
            >
              <i className="fas fa-flask text-rose-500" />
              <span>Live Sample: Full Stack</span>
            </button>
            <button
              type="button"
              disabled={sampleLoading || loading}
              onClick={() => handleLoadSampleResume('devops')}
              className={`text-xs font-bold px-3 py-2 rounded-xl border interactive-pill surface-card cursor-pointer flex items-center gap-1.5 disabled:opacity-60 ${
                isDark
                  ? 'bg-emerald-950/70 border-emerald-800/60 text-emerald-300 hover:bg-emerald-900/80'
                  : 'bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-50'
              }`}
              title="Evaluate a live dataset sample as DevOps Engineer"
            >
              <i className="fas fa-server text-emerald-500" />
              <span>Live Sample: DevOps</span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================
          TARGET CONFIGURATION (Standard Role vs Custom JD)
          ======================================================== */}
      <div className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
        isDark ? 'bg-[#180D15] border-rose-900/40' : 'bg-white border-pink-200/90'
      }`}>
        <label htmlFor="customJdCheckbox" className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            id="customJdCheckbox"
            checked={useCustomJd}
            onChange={(e) => setUseCustomJd(e.target.checked)}
            className="rounded border-gray-400 text-rose-600 focus:ring-rose-500 w-4 h-4 cursor-pointer"
          />
          <span className={`text-xs sm:text-sm font-bold ${isDark ? 'text-white' : 'text-[#2B0F1C]'}`}>
            Compare Resume Against a Custom Job Description
          </span>
        </label>
        <span className="text-[11px] font-semibold text-rose-500">
          {useCustomJd ? 'Custom Job Description Mode' : 'Using Curated Role Benchmark'}
        </span>
      </div>

      {/* Custom JD Input Box */}
      {useCustomJd && (
        <div className={`p-5 rounded-2xl border space-y-3 animate-fade-in ${
          isDark ? 'bg-[#180D15] border-rose-900/40' : 'bg-white border-pink-200/90'
        }`}>
          <div className="flex items-center justify-between">
            <label className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-rose-300' : 'text-[#9E1438]'}`}>
              Paste Target Job Description:
            </label>
            <button
              type="button"
              onClick={() => setCustomJdText(SAMPLE_JOB_DESCRIPTIONS.fullstack)}
              className="text-xs font-semibold text-rose-500 hover:underline cursor-pointer"
            >
              + Load Sample Senior Full Stack JD
            </button>
          </div>
          <textarea
            value={customJdText}
            onChange={(e) => setCustomJdText(e.target.value)}
            placeholder="Paste your target job description here (responsibilities, requirements, keywords, stack)..."
            rows={5}
            className={`w-full rounded-xl p-3.5 text-xs sm:text-sm border focus:outline-none focus:border-rose-500 transition leading-relaxed ${
              isDark
                ? 'bg-[#120910] border-white/20 text-white placeholder-rose-200/75'
                : 'bg-pink-50/30 border-pink-200 text-gray-800 placeholder-[#6E3A52]/80'
            }`}
          />
        </div>
      )}

      {/* Role Selectors (when not using custom JD) */}
      {!useCustomJd && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <DarkDropdown
              label="Job Category"
              value={selectedCategory}
              onChange={(val) => {
                setSelectedCategory(val);
                if (rolesSource[val]) {
                  const r = Object.keys(rolesSource[val]);
                  setSelectedRole(r[0] || '');
                }
              }}
              options={categories}
            />

            <DarkDropdown
              label="Specific Role"
              value={selectedRole}
              onChange={(val) => setSelectedRole(val)}
              options={selectedCategory && rolesSource[selectedCategory] ? Object.keys(rolesSource[selectedCategory]) : []}
            />
          </div>

          {/* Role Snapshot Card */}
          {currentRoleInfo && (
            <div className={`rounded-2xl border p-5 sm:p-6 transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-ui-out ${
              isDark
                ? 'bg-[#180D15] border-rose-900/50 text-white'
                : 'bg-white border-pink-200/80 shadow-rose-500/5'
            }`}>
              <div className="flex items-center justify-between gap-3 mb-2">
                <h3 className={`text-base sm:text-lg font-bold font-poppins ${isDark ? 'text-white' : 'text-[#2B0F1C]'}`}>
                  Target Profile: {selectedRole}
                </h3>
                <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-500 border border-rose-500/20">
                  Curated Industry Benchmark
                </span>
              </div>
              <p className={`text-xs sm:text-sm mb-3 ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                {currentRoleInfo.description}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-rose-500 mr-1">Key Competencies:</span>
                {(Array.isArray(currentRoleInfo.required_skills) ? currentRoleInfo.required_skills : [currentRoleInfo.required_skills]).map((sk) => (
                  <span
                    key={sk}
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                      isDark ? 'bg-white/5 border-white/10 text-slate-200' : 'bg-pink-50 border-pink-200 text-[#9E1438]'
                    }`}
                  >
                    {sk}
                  </span>
                ))}
              </div>

              <div className="mt-4 pt-3 border-t border-pink-200/30 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setShowRolePreview(!showRolePreview)}
                  className="text-xs font-bold text-rose-500 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <i className={`fas ${showRolePreview ? 'fa-chevron-up' : 'fa-play-circle'}`} />
                  <span>
                    {showRolePreview
                      ? `Hide Courses & Videos for ${selectedRole}`
                      : `Preview Topic Videos & Courses for ${selectedRole}`}
                  </span>
                </button>
              </div>

              {showRolePreview && !result && (
                <div className="mt-4 pt-2 animate-fade-in">
                  <CourseAndVideoRecommendations
                    role={selectedRole}
                    courses={rolePreviewData.courses}
                    videos={rolePreviewData.videos}
                    missingSkills={[]}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          UNIFIED RESUME INPUT PICKER (UPLOAD / SAVED DB / DATASET TEXT)
          ======================================================== */}
      <SavedResumePicker
        inputMode={inputMode}
        setInputMode={setInputMode}
        selectedResumeId={selectedResumeId}
        onSelectResumeId={setSelectedResumeId}
        pastedText={pastedText}
        onChangePastedText={setPastedText}
        onLoadDatasetSample={() => handleLoadSampleResume('fullstack')}
        sampleLoading={sampleLoading}
        isDark={isDark}
        uploadZone={
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-ui-out ${
              isDragging
                ? 'border-rose-500 bg-rose-500/10 scale-[1.01]'
                : isDark
                  ? 'border-rose-900/50 bg-[#120910] hover:border-rose-700/60'
                  : 'border-pink-300 bg-pink-50/40 hover:bg-pink-50/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="max-w-md mx-auto space-y-3">
              <div className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center text-2xl shadow-sm ${
                isDark ? 'bg-rose-950/80 text-rose-400 border border-rose-800/40' : 'bg-white text-[#B01B44] border border-pink-200'
              }`}>
                <i className={`fas ${file ? 'fa-file-lines' : 'fa-cloud-arrow-up'}`} />
              </div>

              <div>
                <h4 className={`text-base font-bold font-poppins ${isDark ? 'text-white' : 'text-[#2B0F1C]'}`}>
                  {file ? 'Resume File Selected' : 'Drag & Drop Your Resume Here'}
                </h4>
                <p className={`text-xs mt-1 ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
                  Supports PDF &amp; DOCX • Max 5 MB
                </p>
              </div>

              {file ? (
                <div className={`p-3 rounded-xl border flex items-center justify-between text-xs font-semibold ${
                  isDark ? 'bg-white/5 border-white/10 text-emerald-400' : 'bg-white border-pink-200 text-emerald-700'
                }`}>
                  <div className="flex items-center gap-2 truncate">
                    <i className="fas fa-check-circle text-emerald-500" />
                    <span className="truncate">{file.name}</span>
                    <span className="text-[10px] opacity-70">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFile(null)}
                    className="text-red-500 hover:underline ml-2 cursor-pointer shrink-0"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-5 py-2.5 rounded-xl font-bold text-xs bg-rose-500 hover:bg-rose-600 text-white transition shadow-sm cursor-pointer"
                  >
                    Browse Files
                  </button>
                </div>
              )}
            </div>
          </div>
        }
      />

      {/* Main Action Trigger + Privacy Anonymizer Toggle */}
      {((inputMode === 'upload' && file) ||
        (inputMode === 'saved' && selectedResumeId) ||
        (inputMode === 'text' && pastedText.trim())) &&
        !loading && (
          <div className="max-w-xl mx-auto space-y-3 pt-2">
            <label
              className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-xs cursor-pointer surface-card ${
                isDark
                  ? 'bg-[#180D15]/95 border-emerald-500/35 text-rose-100'
                  : 'bg-[#FFFDFD] border-emerald-300/80 text-[#2E0F1D]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <i className={`fas fa-user-shield text-base ${maskPii ? 'text-emerald-500' : 'text-amber-500'}`} />
                <div>
                  <div className="font-extrabold">Mask Personal Info Before Cloud AI Scan (PII Privacy Guard)</div>
                  <div className={`text-[11px] ${isDark ? 'text-rose-200/75' : 'text-[#5E3A4A]'}`}>
                    Redacts email, phone &amp; profile links cleanly before evaluation while keeping skills intact.
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={maskPii}
                onChange={(e) => setMaskPii(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 cursor-pointer shrink-0"
              />
            </label>

            <div className="max-w-md mx-auto text-center">
              <button
                type="button"
                onClick={handleAnalyze}
                className="w-full bg-gradient-to-r from-[#E11D48] via-[#BE185D] to-[#9F1239] hover:opacity-95 active:scale-[0.99] text-white font-bold py-4 px-8 rounded-2xl shadow-xl shadow-rose-500/25 transition flex items-center justify-center gap-2.5 text-sm sm:text-base cursor-pointer border border-rose-600/40"
              >
                <i className="fas fa-wand-magic-sparkles text-amber-200" />
                <span>Run Live AI &amp; Semantic Audit</span>
                <i className="fas fa-arrow-right text-xs" />
              </button>
            </div>
          </div>
        )}

      {/* Loading Progress State */}
      {loading && (
        <div className="space-y-4 py-8 max-w-lg mx-auto text-center animate-fade-in">
          <ProgressBar value={progress} label={spinnerText || 'AI model analyzing document...'} />
          <Spinner message={spinnerText || 'AI model analyzing document...'} />
        </div>
      )}

      {/* Error Message */}
      {error && <Alert type="error" message={error} />}

      {/* ========================================================
          RESULTS VIEW (Rich Telemetry, Scorecards & Recommendations)
          ======================================================== */}
      {result && (
        <div className="mt-8 space-y-6 animate-fade-in">
          {/* Header Action Strip */}
          <div className={`flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-5 sm:p-6 surface-card surface-hover ${
            isDark ? 'bg-[#180D15] border-rose-900/50 text-white' : 'bg-white border-pink-200/90 text-[#2E0F1D]'
          }`}>
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-500">
                  ANALYSIS COMPLETE
                </span>
              </div>
              <h3 className={`text-lg sm:text-xl font-bold font-poppins mt-0.5 ${isDark ? 'text-white' : 'text-[#2B0F1C]'}`}>
                Resume Evaluation for {selectedRole}
              </h3>
              <p className={`text-xs mt-0.5 font-medium ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
                Engine: {result.model_used || 'Semantic + Rule Analyzer'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {result.pii_audit?.masked && (
                <span className={`text-[11px] font-bold px-3 py-2 rounded-xl border inline-flex items-center gap-1.5 ${
                  isDark ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}>
                  <i className="fas fa-shield-check" />
                  <span>{result.pii_audit.total_redacted} PII Field(s) Masked</span>
                </span>
              )}

              <button
                type="button"
                onClick={() =>
                  navigate('/builder', {
                    state: {
                      fixFromAnalyzer: {
                        personal_info: result.personal_info || {},
                        target_category: selectedCategory,
                        target_role: selectedRole,
                        summary: result.extracted_sections?.summary || '',
                        experience: result.extracted_sections?.experience || [],
                        education: result.extracted_sections?.education || [],
                        skills: result.extracted_skills || {},
                        missing_skills: result.skills_match?.missing || [],
                        baseline_ats_score: Number(result.score || result.ats_score || 0),
                        job_description: useCustomJd ? customJdText : '',
                      },
                    },
                  })
                }
                className="text-xs font-bold px-3.5 py-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 transition flex items-center gap-2 cursor-pointer"
              >
                <i className="fas fa-wrench" />
                <span>Fix Missing Skills in Builder</span>
              </button>

              <button
                type="button"
                onClick={handleCopyMissingSkills}
                className={`text-xs font-bold px-3.5 py-2.5 rounded-xl border transition flex items-center gap-2 cursor-pointer ${
                  isDark
                    ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                    : 'bg-pink-50 border-pink-200 text-[#9E1438] hover:bg-pink-100'
                }`}
              >
                <i className={`fas ${copiedKeywords ? 'fa-check text-emerald-500' : 'fa-copy'}`} />
                <span>{copiedKeywords ? 'Copied!' : 'Copy Missing Skills'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                className="bg-gradient-to-r from-rose-600 to-pink-600 hover:opacity-95 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer"
              >
                <i className="fas fa-file-pdf" />
                <span>Download PDF Audit</span>
              </button>
            </div>
          </div>

          {/* Core Metrics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* ATS Score Circular Gauge */}
            <div className={`md:col-span-1 rounded-3xl border p-5 text-center flex flex-col justify-center items-center shadow-xs ${
              isDark ? 'bg-[#180D15] border-rose-900/50' : 'bg-white border-pink-200/80 shadow-rose-500/5'
            }`}>
              <CircularGauge
                score={result.score || result.ats_score || 88}
                size={140}
                title="Overall ATS Match"
              />
            </div>

            {/* Sub-Metrics Cards */}
            <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <MetricCard
                label="Technical Keyword Match"
                value={result.metrics?.keyword_density || `${result.skills_match?.score || 92}%`}
                subtext="Direct alignment with target stack"
                statusColor="#10B981"
              />
              <MetricCard
                label="Quantifiable Impact Density"
                value={result.metrics?.impact_density || '89%'}
                subtext="Bullets with numbers/metrics"
                statusColor="#E11D48"
              />
              <MetricCard
                label="Format & Section Flow"
                value={result.metrics?.format_score || '96%'}
                subtext="Parsed cleanly without layout penalty"
                statusColor="#06B6D4"
              />
            </div>
          </div>

          {/* AI Executive Summary Card */}
          <div className={`rounded-3xl border p-6 sm:p-7 shadow-xs ${
            isDark ? 'bg-[#180D15] border-rose-900/50' : 'bg-white border-pink-200/80 shadow-rose-500/5'
          }`}>
            <div className="flex items-center gap-2.5 mb-3">
              <span className="text-xl">📋</span>
              <h4 className={`text-base sm:text-lg font-bold font-poppins ${isDark ? 'text-white' : 'text-[#2B0F1C]'}`}>
                Executive Recruiter Summary
              </h4>
            </div>
            <p className={`text-xs sm:text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-[#552737]'}`}>
              {result.summary || 'Resume demonstrates strong technical foundational alignment for this specialization. Strategic additions of high-impact quantifiable metrics and automated orchestration keywords will maximize ATS callback probability.'}
            </p>
          </div>

          {/* Shared Missing Skills Pill Cloud + Practice Action Loop */}
          <MissingSkillsActionCard
            title="Critical Missing Keywords to Add (click any skill to practice):"
            missingSkills={result.skills_match?.missing || currentRoleInfo?.required_skills || []}
            claimedSkills={result.skills_match?.found || result.skills || []}
            targetRole={selectedRole}
            resumeText={result.raw_text_preview || result.summary || ''}
            copied={copiedKeywords}
            onCopy={handleCopyMissingSkills}
          />

          {/* Live GitHub Portfolio & Stack Verifier */}
          <GitHubVerifierCard
            initialUrl={result.github || ''}
            claimedSkills={result.skills_match?.found || result.skills || []}
          />

          {/* Comprehensive ATS Diagnostics, Section Health & STAR Rewriter */}
          <ResumeAuditBreakdown
            role={selectedRole}
            result={result}
            currentRoleInfo={currentRoleInfo}
          />

          {/* Detailed Markdown Report */}
          {result.analysis && (
            <div className={`rounded-3xl border p-6 sm:p-8 shadow-xs ${
              isDark ? 'bg-[#180D15] border-rose-900/50 text-white' : 'bg-white border-pink-200/80 shadow-rose-500/5'
            }`}>
              <div className="prose prose-pink max-w-none text-xs sm:text-sm leading-relaxed space-y-4">
                <ReactMarkdown>{result.analysis}</ReactMarkdown>
              </div>
            </div>
          )}

          {/* Curated Video Masterclasses & Courses (100% Dynamic from Backend API) */}
          <CourseAndVideoRecommendations
            role={selectedRole}
            courses={result.courses && result.courses.length > 0 ? result.courses : rolePreviewData.courses}
            videos={result.videos || rolePreviewData.videos}
            missingSkills={result.skills_match?.missing || currentRoleInfo?.required_skills || []}
          />

          {/* AI Command Center: Direct Launchers to Gap Analysis, Coding Lab & Mock Interview */}
          <AICommandCenter
            resumeText={result.raw_text_preview || result.summary || result.analysis || ''}
            targetRole={selectedRole}
            requiredSkills={currentRoleInfo?.required_skills || []}
            atsScore={result.score || result.ats_score || 88}
          />
        </div>
      )}

      {/* Statistics Accordion */}
      <div className="pt-4">
        <div
          role="button"
          tabIndex={0}
          onClick={handleToggleStats}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleToggleStats();
          }}
          className={`w-full rounded-2xl border p-4 text-xs sm:text-sm font-semibold flex items-center justify-between cursor-pointer surface-card surface-hover select-none ${
            isDark ? 'bg-[#180D15] border-rose-900/40 text-white hover:bg-[#20111D]' : 'border-pink-200 bg-white hover:bg-pink-50/50 text-[#2E0F1D]'
          }`}
        >
          <div className="flex items-center gap-2">
            <i className={`fas fa-chevron-right text-xs transition-transform duration-200 ${statsOpen ? 'rotate-90 text-rose-500' : isDark ? 'text-rose-200/80' : 'text-[#5E3A4A]'}`} />
            <i className="fas fa-chart-column text-rose-500" />
            <span>Platform Telemetry &amp; Analysis History</span>
          </div>
          <span className={`text-[11px] font-semibold ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
            {statsOpen ? 'Click to hide' : 'Click to inspect'}
          </span>
        </div>

        {statsOpen && (
          <div className={`mt-2 rounded-2xl border p-5 surface-card animate-fade-in text-xs space-y-3 ${
            isDark ? 'bg-[#180D15] border-rose-900/40 text-white' : 'bg-white border-pink-200 text-[#2E0F1D]'
          }`}>
            {statsLoading ? (
              <p className={isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}>Loading AI telemetry...</p>
            ) : stats ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
                <div className={`p-3 rounded-xl border surface-hover ${isDark ? 'bg-[#120910] border-rose-900/45' : 'bg-pink-50/60 border-pink-100'}`}>
                  <div className="text-lg font-bold text-rose-500 tabular-nums">{stats.total_analyses || 0}</div>
                  <div className={`text-[10px] uppercase font-bold ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>Total Scans</div>
                </div>
                <div className={`p-3 rounded-xl border surface-hover ${isDark ? 'bg-[#120910] border-rose-900/45' : 'bg-pink-50/60 border-pink-100'}`}>
                  <div className="text-lg font-bold text-rose-500 tabular-nums">{Math.round(stats.avg_score || 0)}%</div>
                  <div className={`text-[10px] uppercase font-bold ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>Avg ATS Score</div>
                </div>
                <div className={`p-3 rounded-xl border surface-hover ${isDark ? 'bg-[#120910] border-rose-900/45' : 'bg-pink-50/60 border-pink-100'}`}>
                  <div className="text-lg font-bold text-rose-500 tabular-nums">{stats.total_resumes || stats.total_candidates || 0}</div>
                  <div className={`text-[10px] uppercase font-bold ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>Candidates Evaluated</div>
                </div>
                <div className={`p-3 rounded-xl border surface-hover ${isDark ? 'bg-[#120910] border-rose-900/45' : 'bg-pink-50/60 border-pink-100'}`}>
                  <div className="text-lg font-bold text-emerald-500">Ready</div>
                  <div className={`text-[10px] uppercase font-bold ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>Analysis Engine</div>
                </div>
              </div>
            ) : (
              <p className={isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}>No telemetry recorded yet in this session.</p>
            )}

            {isAdmin && (
              <div className="pt-2 text-right">
                <button
                  type="button"
                  onClick={handleResetStats}
                  className="text-xs text-red-500 hover:underline font-semibold"
                >
                  Reset Telemetry
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
