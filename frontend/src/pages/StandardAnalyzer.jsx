import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import DarkDropdown from '../components/ui/DarkDropdown';
import CircularGauge from '../components/ui/GaugeChart';
import MetricCard from '../components/ui/MetricCard';
import { Spinner, Alert } from '../components/ui/FormElements';
import Snow from '../components/layout/Snow';
import { useTheme } from '../context/ThemeContext';
import AICommandCenter from '../components/career/AICommandCenter';
import CourseAndVideoRecommendations from '../components/career/CourseAndVideoRecommendations';
import ResumeAuditBreakdown from '../components/analyzer/ResumeAuditBreakdown';
import SavedResumePicker from '../components/analyzer/SavedResumePicker';
import MissingSkillsActionCard from '../components/analyzer/MissingSkillsActionCard';
import GitHubVerifierCard from '../components/analyzer/GitHubVerifierCard';
import { DEFAULT_JOB_ROLES } from '../hooks/useJobRoles';

export default function StandardAnalyzer({ jobRolesData }) {
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const rolesSource = (jobRolesData && Object.keys(jobRolesData).length > 0)
    ? jobRolesData
    : DEFAULT_JOB_ROLES;

  const categories = Object.keys(rolesSource);
  const [selectedCategory, setSelectedCategory] = useState(categories[0] || 'Software Development and Engineering');
  const [selectedRole, setSelectedRole] = useState('Full Stack Developer');

  const [inputMode, setInputMode] = useState('upload');
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [sampleLoading, setSampleLoading] = useState(false);
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [warning, setWarning] = useState(null);
  const [result, setResult] = useState(null);
  const [showSnow, setShowSnow] = useState(false);
  const [showRolePreview, setShowRolePreview] = useState(false);
  const [rolePreviewData, setRolePreviewData] = useState({ courses: [], videos: null });
  const [copiedSkills, setCopiedSkills] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (selectedCategory && rolesSource[selectedCategory]) {
      const roles = Object.keys(rolesSource[selectedCategory]);
      if (!roles.includes(selectedRole)) {
        setSelectedRole(roles[0] || '');
      }
    }
  }, [selectedCategory, rolesSource]);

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
    setWarning(null);
    return true;
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      validateSelectedFile(e.target.files[0]);
    }
  };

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

  const buildStructuredSampleText = (sampleObj, roleLabel) =>
    [
      `TARGET ROLE: ${roleLabel}`,
      `SUMMARY\n${sampleObj?.text || ''}`,
      `EXPERIENCE\n- Delivered ${sampleObj?.true_category || roleLabel} systems and engineering workflows in production.`,
      `PROJECTS\n- Architected scalable features aligned with ${roleLabel} industry benchmarks.`,
      `EDUCATION\n- Bachelor of Science in Computer Science (2022)`,
      `SKILLS\n- Verified via dataset record (${sampleObj?.source_file || 'resumes.csv'})`,
    ].join('\n\n');

  const runLiveStandardAnalysis = async ({ modeOverride = null, textOverride = null } = {}) => {
    const activeMode = modeOverride || inputMode;
    if (activeMode === 'upload' && !file) return;
    if (activeMode === 'saved' && !selectedResumeId) return;
    const textPayload = (textOverride !== null ? textOverride : pastedText).trim();
    if (activeMode === 'text' && !textPayload) return;

    setLoading(true);
    setError(null);
    setWarning(null);
    setResult(null);

    try {
      let res;
      if (activeMode === 'upload') {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('job_role_category', selectedCategory);
        formData.append('job_role', selectedRole);
        res = await apiClient(API_ENDPOINTS.RESUME_ANALYZE, { body: formData });
      } else {
        const body = {
          job_role_category: selectedCategory,
          job_role: selectedRole,
          ...(activeMode === 'saved' ? { resume_id: selectedResumeId } : { resume_text: textPayload }),
        };
        res = await apiClient(API_ENDPOINTS.RESUME_ANALYZE, { body });
      }

      setResult(res);
      setShowSnow(true);
      try {
        localStorage.setItem(
          'smart_resume_latest_analysis',
          JSON.stringify({
            role: selectedRole,
            category: selectedCategory,
            analysis: res.analysis,
            courses: res.courses,
          }),
        );
      } catch (e) {
        console.warn('Could not cache analysis:', e);
      }
    } catch (err) {
      if (err.data && err.data.document_type) {
        setError(err.data.error || `This appears to be a ${err.data.document_type} document, not a resume.`);
        setWarning(err.data.warning || 'Please provide a structured resume with Skills, Experience, and Education.');
      } else {
        setError(err.message || 'Error scanning resume');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSample = async () => {
    setSampleLoading(true);
    setError(null);
    try {
      const sampleRes = await apiClient(API_ENDPOINTS.FL_SAMPLE_RESUME, {
        body: { role: selectedRole },
      });
      const formatted = buildStructuredSampleText(sampleRes, selectedRole);
      setPastedText(formatted);
      setInputMode('text');
      await runLiveStandardAnalysis({
        modeOverride: 'text',
        textOverride: formatted,
      });
    } catch (err) {
      setError(err.message || 'Could not load live dataset sample.');
    } finally {
      setSampleLoading(false);
    }
  };

  const handleAnalyze = () => runLiveStandardAnalysis();

  const handleCopyMissing = () => {
    const missing = result?.analysis?.keyword_match?.missing_skills || currentRoleInfo?.required_skills || [];
    if (missing.length > 0) {
      navigator.clipboard.writeText(missing.join(', '));
      setCopiedSkills(true);
      setTimeout(() => setCopiedSkills(false), 2500);
    }
  };

  const handleDownloadPdf = async () => {
    if (!result) return;
    try {
      const response = await apiClient(API_ENDPOINTS.AI_DOWNLOAD_PDF, {
        body: {
          analysis_result: result,
          candidate_name: result.analysis?.name || 'Candidate',
          job_role: selectedRole,
        },
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const ts = new Date().toISOString().replace(new RegExp('[:T]|-', 'g'), '').slice(0, 12);
      a.download = `standard_resume_analysis_${ts}.pdf`;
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

      {/* Role Selection Dropdowns */}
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

      {/* Role Detail Card */}
      {currentRoleInfo && (
        <div className={`rounded-3xl border p-6 surface-card surface-hover ${
          isDark
            ? 'bg-[#180D15] border-rose-900/50 text-white'
            : 'bg-white border-pink-200/90 text-[#2B0F1C]'
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
            <h2 className={`text-xl font-bold font-poppins ${isDark ? 'text-white' : 'text-[#2B0F1C]'}`}>
              {selectedRole}
            </h2>
            <button
              type="button"
              disabled={sampleLoading || loading}
              onClick={handleLoadSample}
              className={`text-xs font-bold px-3 py-1.5 rounded-xl border interactive-pill surface-card flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                isDark
                  ? 'bg-rose-950/70 border-rose-800/60 text-rose-300 hover:bg-rose-900'
                  : 'bg-pink-50 border-pink-200 text-[#9E1438] hover:bg-pink-100'
              }`}
            >
              <i className="fas fa-flask text-rose-500" />
              <span>Run Live Dataset Sample</span>
            </button>
          </div>

          <p className={`text-xs sm:text-sm mb-4 leading-relaxed ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
            {currentRoleInfo.description}
          </p>

          <h3 className={`text-xs font-bold uppercase tracking-wider mb-2 ${isDark ? 'text-rose-300' : 'text-[#9E1438]'}`}>
            Required ATS Keywords:
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {(Array.isArray(currentRoleInfo.required_skills) ? currentRoleInfo.required_skills : [currentRoleInfo.required_skills]).map((sk) => (
              <span
                key={sk}
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                  isDark ? 'bg-white/5 border-white/10 text-slate-200' : 'bg-pink-50 border-pink-200 text-[#9E1438]'
                }`}
              >
                {sk}
              </span>
            ))}
          </div>

          <div className="mt-4 pt-4 border-t border-pink-200/30 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowRolePreview(!showRolePreview)}
              className="text-xs font-bold text-rose-500 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              <i className={`fas ${showRolePreview ? 'fa-chevron-up' : 'fa-graduation-cap'}`} />
              <span>
                {showRolePreview
                  ? `Hide Courses for ${selectedRole}`
                  : `Preview Recommended Courses & Videos for ${selectedRole}`}
              </span>
            </button>
            <span className={`text-[11px] font-semibold ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
              Deterministic ATS Heuristics (Regex & Token Density)
            </span>
          </div>

          {showRolePreview && (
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

      {/* Unified Input Source Picker */}
      <SavedResumePicker
        inputMode={inputMode}
        setInputMode={setInputMode}
        selectedResumeId={selectedResumeId}
        onSelectResumeId={setSelectedResumeId}
        pastedText={pastedText}
        onChangePastedText={setPastedText}
        onLoadDatasetSample={handleLoadSample}
        sampleLoading={sampleLoading}
        isDark={isDark}
        uploadZone={
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-ui-out ${
              isDragging
                ? 'border-rose-500 bg-rose-500/10'
                : isDark
                  ? 'border-rose-900/50 bg-[#120910]'
                  : 'border-pink-300 bg-pink-50/40'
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
                  {file ? 'Document Ready for Scanning' : 'Upload Resume for Heuristic ATS Check'}
                </h4>
                <p className={`text-xs mt-1 font-medium ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
                  Supported formats: PDF &amp; DOCX • Max 5 MB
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
                    Select Resume File
                  </button>
                </div>
              )}
            </div>
          </div>
        }
      />

      {/* Main Analyze Button */}
      {((inputMode === 'upload' && file) ||
        (inputMode === 'saved' && selectedResumeId) ||
        (inputMode === 'text' && pastedText.trim())) &&
        !loading && (
          <div className="max-w-md mx-auto text-center pt-2">
            <button
              type="button"
              onClick={handleAnalyze}
              className="group w-full bg-gradient-to-r from-[#E11D48] via-[#BE185D] to-[#9F1239] interactive-lift text-white font-bold py-4 px-8 rounded-2xl shadow-xl shadow-rose-500/25 flex items-center justify-center gap-2.5 text-sm sm:text-base cursor-pointer"
            >
              <i className="fas fa-wand-magic-sparkles text-amber-200" />
              <span>Scan With Standard ATS Engine</span>
              <i className="fas fa-arrow-right text-xs icon-nudge" />
            </button>
          </div>
        )}

      {/* Loading state */}
      {loading && (
        <div className="text-center py-8">
          <Spinner message="Analyzing document with standard ATS heuristics..." />
        </div>
      )}

      {/* Error & Warning banners */}
      {error && <Alert type="error" message={error} />}
      {warning && <Alert type="warning" message={warning} />}

      {/* Results View */}
      {result && result.analysis && (
        <div className="mt-8 space-y-6 animate-fade-in">
          {/* Header Action Strip */}
          <div className={`flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-5 sm:p-6 shadow-sm ${
            isDark ? 'bg-[#180D15] border-rose-900/50 text-white' : 'bg-white border-pink-200/90'
          }`}>
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-500">
                  ATS HEURISTIC SCAN COMPLETE
                </span>
              </div>
              <h3 className={`text-lg sm:text-xl font-bold font-poppins mt-0.5 ${isDark ? 'text-white' : 'text-[#2B0F1C]'}`}>
                Standard ATS Audit for {selectedRole}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  navigate('/builder', {
                    state: {
                      fixFromAnalyzer: {
                        personal_info: {
                          full_name: result.analysis.name || '',
                          email: result.analysis.email || '',
                          phone: result.analysis.phone || '',
                          linkedin: result.analysis.linkedin || '',
                          github: result.analysis.github || '',
                          portfolio: result.analysis.portfolio || '',
                        },
                        target_category: selectedCategory,
                        target_role: selectedRole,
                        summary: result.analysis.summary || '',
                        experience: result.analysis.experience || [],
                        education: result.analysis.education || [],
                        projects: result.analysis.projects || [],
                        skills: result.analysis.skills || {},
                        missing_skills: result.analysis.keyword_match?.missing_skills || [],
                        baseline_ats_score: Number(result.analysis.ats_score || 0),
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
                onClick={handleCopyMissing}
                className={`text-xs font-bold px-3.5 py-2.5 rounded-xl border transition flex items-center gap-2 cursor-pointer ${
                  isDark
                    ? 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                    : 'bg-pink-50 border-pink-200 text-[#9E1438] hover:bg-pink-100'
                }`}
              >
                <i className={`fas ${copiedSkills ? 'fa-check text-emerald-500' : 'fa-copy'}`} />
                <span>{copiedSkills ? 'Copied!' : 'Copy Missing Skills'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                className="bg-gradient-to-r from-rose-600 to-pink-600 hover:opacity-95 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer"
              >
                <i className="fas fa-file-pdf" />
                <span>Download Report</span>
              </button>
            </div>
          </div>

          {/* Metric Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className={`md:col-span-1 rounded-3xl border p-5 text-center flex flex-col justify-center items-center shadow-xs ${
              isDark ? 'bg-[#180D15] border-rose-900/50' : 'bg-white border-pink-200/80 shadow-rose-500/5'
            }`}>
              <CircularGauge
                score={result.analysis.ats_score || result.analysis.resume_score || 85}
                size={140}
                title="ATS Score"
              />
            </div>

            <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <MetricCard
                label="Keyword Match"
                value={`${Math.round(result.analysis.keyword_match?.score || 0)}%`}
                subtext="Exact role keyword density"
                statusColor="#10B981"
              />
              <MetricCard
                label="Format Score"
                value={`${Math.round(result.analysis.format_score || 90)}%`}
                subtext="Layout, headers & font parsing"
                statusColor="#E11D48"
              />
              <MetricCard
                label="Section Completeness"
                value={`${Math.round(result.analysis.section_score || 88)}%`}
                subtext="Contact, Experience, Skills & Edu"
                statusColor="#06B6D4"
              />
            </div>
          </div>

          {/* Shared Missing Skills Pill Cloud + Practice Action Loop */}
          <MissingSkillsActionCard
            title="Missing ATS Keywords (click any skill to practice):"
            missingSkills={result.analysis.keyword_match?.missing_skills || []}
            claimedSkills={result.analysis.skills || []}
            targetRole={selectedRole}
            resumeText={result.analysis.summary || ''}
            copied={copiedSkills}
            onCopy={handleCopyMissing}
          />

          {/* Live GitHub Portfolio & Stack Verifier */}
          <GitHubVerifierCard
            initialUrl={result.analysis.github || ''}
            claimedSkills={result.analysis.skills || []}
          />

          {/* Comprehensive ATS Diagnostics, Section Health & STAR Rewriter */}
          <ResumeAuditBreakdown
            role={selectedRole}
            result={result}
            currentRoleInfo={currentRoleInfo}
          />

          {/* Suggestions Breakdown */}
          <div className={`rounded-3xl border p-6 shadow-xs ${
            isDark ? 'bg-[#180D15] border-rose-900/50' : 'bg-white border-pink-200/80 shadow-rose-500/5'
          }`}>
            <h3 className={`text-base sm:text-lg font-bold font-poppins mb-4 flex items-center gap-2 ${isDark ? 'text-white' : 'text-[#2B0F1C]'}`}>
              <i className="fas fa-list-check text-rose-500" />
              <span>ATS Diagnostic Recommendations</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.analysis.contact_suggestions?.length > 0 && (
                <div className={`p-4 rounded-2xl border ${isDark ? 'bg-white/5 border-white/10' : 'bg-pink-50/60 border-pink-100'}`}>
                  <h4 className="text-xs font-bold text-rose-500 mb-1.5 flex items-center gap-1.5">
                    <i className="fas fa-address-card" />
                    <span>Contact Information</span>
                  </h4>
                  <ul className="text-xs space-y-1 opacity-90">
                    {result.analysis.contact_suggestions.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.analysis.summary_suggestions?.length > 0 && (
                <div className={`p-4 rounded-2xl border ${isDark ? 'bg-white/5 border-white/10' : 'bg-pink-50/60 border-pink-100'}`}>
                  <h4 className="text-xs font-bold text-rose-500 mb-1.5 flex items-center gap-1.5">
                    <i className="fas fa-file-lines" />
                    <span>Professional Summary</span>
                  </h4>
                  <ul className="text-xs space-y-1 opacity-90">
                    {result.analysis.summary_suggestions.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.analysis.skills_suggestions?.length > 0 && (
                <div className={`p-4 rounded-2xl border ${isDark ? 'bg-white/5 border-white/10' : 'bg-pink-50/60 border-pink-100'}`}>
                  <h4 className="text-xs font-bold text-rose-500 mb-1.5 flex items-center gap-1.5">
                    <i className="fas fa-bullseye" />
                    <span>Skills Organization</span>
                  </h4>
                  <ul className="text-xs space-y-1 opacity-90">
                    {result.analysis.skills_suggestions.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.analysis.experience_suggestions?.length > 0 && (
                <div className={`p-4 rounded-2xl border ${isDark ? 'bg-white/5 border-white/10' : 'bg-pink-50/60 border-pink-100'}`}>
                  <h4 className="text-xs font-bold text-rose-500 mb-1.5 flex items-center gap-1.5">
                    <i className="fas fa-briefcase" />
                    <span>Work Experience &amp; Action Verbs</span>
                  </h4>
                  <ul className="text-xs space-y-1 opacity-90">
                    {result.analysis.experience_suggestions.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Curated Courses & Videos */}
          <CourseAndVideoRecommendations
            role={selectedRole}
            courses={result.courses && result.courses.length > 0 ? result.courses : rolePreviewData.courses}
            videos={result.videos || rolePreviewData.videos}
            missingSkills={result?.analysis?.keyword_match?.missing_skills || []}
          />

          {/* AI Command Center */}
          <AICommandCenter
            resumeText={[result?.analysis?.summary, ...(result?.analysis?.skills || [])].filter(Boolean).join('\n') || ''}
            targetRole={selectedRole}
            requiredSkills={currentRoleInfo?.required_skills || []}
            atsScore={result?.analysis?.ats_score || result?.analysis?.resume_score || 85}
          />
        </div>
      )}
    </div>
  );
}
